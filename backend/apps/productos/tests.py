from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import Mock, patch

from django.test import SimpleTestCase
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.test import APIRequestFactory, force_authenticate

from .permissions import PuedeRegistrarProducto
from .serializers import ProductoEntrada
from .services import negocio_aprobado, registrar_producto
from .views import productos


class PruebasProducto(SimpleTestCase):
    def entrada(self, **cambios):
        datos = dict(id_categoria=1, nombre_producto='Prueba',
                     descripcion_producto='Demo', precio_producto='1.00')
        datos.update(cambios)
        return datos

    def invalido(self, campo, valor):
        s = ProductoEntrada(data=self.entrada(**{campo: valor}))
        self.assertFalse(s.is_valid())
        self.assertIn(campo, s.errors)

    def test_entrada_valida(self):
        s = ProductoEntrada(data=self.entrada())
        self.assertTrue(s.is_valid(), s.errors)
        self.assertEqual(s.validated_data['precio_producto'], Decimal('1.00'))

    def test_nombre_vacio(self): self.invalido('nombre_producto', '   ')
    def test_nombre_largo(self): self.invalido('nombre_producto', 'X'*101)
    def test_descripcion_vacia(self): self.invalido('descripcion_producto', '   ')
    def test_descripcion_larga(self): self.invalido('descripcion_producto', 'X'*10001)
    def test_precio_negativo(self): self.invalido('precio_producto', '-1.00')
    def test_precio_cero(self): self.invalido('precio_producto', '0.00')
    def test_precio_tres_decimales(self): self.invalido('precio_producto', '1.001')
    def test_precio_excesivo(self): self.invalido('precio_producto', '100000000.00')
    def test_precio_no_numerico(self): self.invalido('precio_producto', 'abc')
    def test_precio_nan(self): self.invalido('precio_producto', 'NaN')
    def test_categoria_cero(self): self.invalido('id_categoria', 0)
    def test_categoria_no_numerica(self): self.invalido('id_categoria', 'abc')

    def test_campos_obligatorios(self):
        for campo in self.entrada():
            with self.subTest(campo=campo):
                datos = self.entrada()
                del datos[campo]
                s = ProductoEntrada(data=datos)
                self.assertFalse(s.is_valid())
                self.assertIn(campo, s.errors)

    def test_negocio_enviado_no_se_acepta_como_dato_validado(self):
        s = ProductoEntrada(data=self.entrada(id_negocio=999, estado_producto=False))
        self.assertTrue(s.is_valid(), s.errors)
        self.assertNotIn('id_negocio', s.validated_data)
        self.assertNotIn('estado_producto', s.validated_data)

    def test_sin_token(self):
        r = productos(APIRequestFactory().post('/api/emprendedor/productos/', self.entrada(), format='json'))
        self.assertEqual(r.status_code, 401)

    def test_comprador_sin_rol(self):
        r = APIRequestFactory().post('/api/emprendedor/productos/', self.entrada(), format='json')
        force_authenticate(r, user=SimpleNamespace(is_authenticated=True, roles=['Comprador']))
        self.assertEqual(productos(r).status_code, 403)

    @patch('apps.productos.permissions.RolesPermisos.objects.filter')
    @patch('apps.productos.permissions.UsuariosRoles.objects.filter')
    def test_emprendedor_sin_permiso(self, roles, permisos):
        roles.return_value.values_list.return_value = [2]
        permisos.return_value.exists.return_value = False
        u = SimpleNamespace(is_authenticated=True, roles=['Emprendedor'], usuario=object())
        self.assertFalse(PuedeRegistrarProducto().has_permission(SimpleNamespace(user=u), None))
        self.assertEqual(permisos.call_args.kwargs['id_permiso__codigo_permiso'], 'CREAR_PRODUCTO')

    @patch('apps.productos.permissions.RolesPermisos.objects.filter')
    @patch('apps.productos.permissions.UsuariosRoles.objects.filter')
    def test_emprendedor_con_permiso(self, roles, permisos):
        roles.return_value.values_list.return_value = [2]
        permisos.return_value.exists.return_value = True
        u = SimpleNamespace(is_authenticated=True, roles=['Emprendedor'], usuario=object())
        self.assertTrue(PuedeRegistrarProducto().has_permission(SimpleNamespace(user=u), None))

    @patch('apps.productos.services.Negocios.objects.filter')
    def test_negocio_no_aprobado(self, filtro):
        filtro.return_value.first.return_value = None
        with self.assertRaises(PermissionDenied):
            negocio_aprobado(object())
        self.assertEqual(filtro.call_args.kwargs['id_estado_negocio__nombre_estado_negocio'], 'Aprobado')

    @patch('apps.productos.services.Productos.objects.create')
    @patch('apps.productos.services.Categorias.objects.select_for_update')
    @patch('apps.productos.services.negocio_aprobado')
    def test_categoria_inexistente_o_inactiva(self, negocio, categorias, crear):
        categorias.return_value.filter.return_value.first.return_value = None
        with self.assertRaises(ValidationError):
            registrar_producto.__wrapped__(object(), self.entrada())
        self.assertTrue(categorias.return_value.filter.call_args.kwargs['estado_categoria'])
        crear.assert_not_called()

    @patch('apps.productos.services.datos_producto')
    @patch('apps.productos.services.Productos.objects.create')
    @patch('apps.productos.services.Categorias.objects.select_for_update')
    @patch('apps.productos.services.negocio_aprobado')
    def test_registro_asociado_al_negocio_autenticado(self, negocio, categorias, crear, salida):
        usuario = object()
        datos = self.entrada(id_negocio=999)
        registrar_producto.__wrapped__(usuario, datos)
        negocio.assert_called_once_with(usuario, bloquear=True)
        self.assertIs(crear.call_args.kwargs['id_negocio'], negocio.return_value)
        self.assertTrue(crear.call_args.kwargs['estado_producto'])

    @patch('apps.productos.views.registrar_producto')
    @patch.object(PuedeRegistrarProducto, 'has_permission', return_value=True)
    def test_api_rechaza_precio_sin_insertar(self, permiso, crear):
        r = APIRequestFactory().post('/api/emprendedor/productos/', self.entrada(precio_producto='0'), format='json')
        force_authenticate(r, user=SimpleNamespace(is_authenticated=True, usuario=object()))
        self.assertEqual(productos(r).status_code, 400)
        crear.assert_not_called()

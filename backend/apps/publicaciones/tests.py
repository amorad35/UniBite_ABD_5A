from datetime import timedelta
from types import SimpleNamespace
from unittest.mock import patch
from django.test import SimpleTestCase
from django.utils import timezone
from rest_framework.test import APIRequestFactory, force_authenticate
from .serializers import PublicacionEntrada
from .permissions import PuedeCrearPublicacion
from .views import mis_publicaciones


class PruebasPublicacion(SimpleTestCase):
    def entrada(self, **cambios):
        ahora = timezone.now()
        d = dict(id_producto=1, id_lugar_entrega=1, id_tipo_disponibilidad=1,
                 titulo_publicacion='Oferta prueba', cantidad_limite_publicacion=20,
                 fecha_limite_solicitud_publicacion=(ahora+timedelta(hours=1)).isoformat(),
                 fecha_limite_resolucion_publicacion=(ahora+timedelta(hours=2)).isoformat(),
                 fecha_entrega_publicacion=(ahora+timedelta(hours=3)).isoformat(),
                 fecha_limite_retiro_publicacion=(ahora+timedelta(hours=4)).isoformat())
        return {**d, **cambios}

    def invalido(self, **cambios):
        s=PublicacionEntrada(data=self.entrada(**cambios))
        self.assertFalse(s.is_valid())

    def test_valida(self):
        s=PublicacionEntrada(data=self.entrada())
        self.assertTrue(s.is_valid(), s.errors)

    def test_cantidad_cero(self): self.invalido(cantidad_limite_publicacion=0)
    def test_cantidad_negativa(self): self.invalido(cantidad_limite_publicacion=-1)
    def test_cantidad_decimal(self): self.invalido(cantidad_limite_publicacion='1.5')
    def test_cantidad_excesiva(self): self.invalido(cantidad_limite_publicacion=2147483648)
    def test_titulo_vacio(self): self.invalido(titulo_publicacion='   ')
    def test_titulo_largo(self): self.invalido(titulo_publicacion='x'*151)
    def test_producto_invalido(self): self.invalido(id_producto=0)
    def test_lugar_invalido(self): self.invalido(id_lugar_entrega=0)
    def test_tipo_invalido(self): self.invalido(id_tipo_disponibilidad=0)
    def test_fecha_vencida(self): self.invalido(fecha_limite_solicitud_publicacion=(timezone.now()-timedelta(hours=1)).isoformat())
    def test_fechas_desordenadas(self): self.invalido(fecha_entrega_publicacion=(timezone.now()+timedelta(hours=5)).isoformat())
    def test_campos_requeridos(self):
        for k in self.entrada():
            with self.subTest(campo=k):
                d=self.entrada(); del d[k]
                s=PublicacionEntrada(data=d); self.assertFalse(s.is_valid()); self.assertIn(k,s.errors)
    def test_sin_token(self):
        r=APIRequestFactory().post('/api/emprendedor/publicaciones/',self.entrada(),format='json')
        self.assertEqual(mis_publicaciones(r).status_code,401)
    def test_comprador(self):
        r=APIRequestFactory().post('/api/emprendedor/publicaciones/',self.entrada(),format='json')
        force_authenticate(r,user=SimpleNamespace(is_authenticated=True,roles=['Comprador']))
        self.assertEqual(mis_publicaciones(r).status_code,403)
    @patch('apps.publicaciones.permissions.RolesPermisos.objects.filter')
    @patch('apps.publicaciones.permissions.UsuariosRoles.objects.filter')
    def test_permiso(self,roles,permisos):
        roles.return_value.values_list.return_value=[2]
        permisos.return_value.exists.return_value=False
        req=SimpleNamespace(user=SimpleNamespace(is_authenticated=True,roles=['Emprendedor'],usuario=object()))
        self.assertFalse(PuedeCrearPublicacion().has_permission(req,None))
        self.assertEqual(permisos.call_args.kwargs['id_permiso__codigo_permiso'],'CREAR_PUBLICACION')
        permisos.return_value.exists.return_value=True
        self.assertTrue(PuedeCrearPublicacion().has_permission(req,None))

    def test_horarios_consecutivos_iguales_o_invertidos(self):
        campos = ('fecha_limite_solicitud_publicacion', 'fecha_limite_resolucion_publicacion',
                  'fecha_entrega_publicacion', 'fecha_limite_retiro_publicacion')
        base = self.entrada()
        for a, b in zip(campos, campos[1:]):
            with self.subTest(caso='iguales', campos=(a,b)):
                datos = dict(base)
                datos[b] = datos[a]
                s = PublicacionEntrada(data=datos)
                self.assertFalse(s.is_valid(), s.errors)
            with self.subTest(caso='invertidos', campos=(a,b)):
                datos = dict(base)
                datos[b], datos[a] = datos[a], datos[b]
                s = PublicacionEntrada(data=datos)
                self.assertFalse(s.is_valid(), s.errors)

    def test_horarios_en_dias_distintos(self):
        inicio = timezone.now() + timedelta(days=1)
        datos = self.entrada(
            fecha_limite_solicitud_publicacion=inicio.isoformat(),
            fecha_limite_resolucion_publicacion=(inicio+timedelta(days=1)).isoformat(),
            fecha_entrega_publicacion=(inicio+timedelta(days=2)).isoformat(),
            fecha_limite_retiro_publicacion=(inicio+timedelta(days=3)).isoformat(),
        )
        s = PublicacionEntrada(data=datos)
        self.assertTrue(s.is_valid(), s.errors)

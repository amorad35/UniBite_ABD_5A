from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase, override_settings
from django.urls import resolve, Resolver404, clear_url_caches
from django.utils.datastructures import MultiValueDict
from PIL import Image
from rest_framework.exceptions import ValidationError
from rest_framework.test import APIRequestFactory, force_authenticate

from .fotos import procesar_foto, validar_fotos, almacenar_fotos, producto_propio, asociar_fotos, MAX_BYTES
from .permissions import PuedeRegistrarProducto, PuedeEditarProducto
from .views import productos, imagenes


def foto(formato='PNG', nombre='prueba.png'):
    b = BytesIO()
    Image.new('RGB', (64, 64), 'green').save(b, format=formato)
    return SimpleUploadedFile(nombre, b.getvalue(), content_type='image/png')


class PruebasFotos(SimpleTestCase):
    def test_foto_real_convertida(self):
        with Image.open(BytesIO(procesar_foto(foto()))) as im:
            self.assertEqual(im.format, 'JPEG')
            self.assertEqual(im.size, (64, 64))

    def test_archivo_disfrazado(self):
        with self.assertRaises(ValidationError):
            procesar_foto(SimpleUploadedFile('falsa.jpg', b'<html>falso</html>', content_type='image/jpeg'))

    def test_formato_no_permitido(self):
        with self.assertRaises(ValidationError):
            procesar_foto(foto('GIF', 'x.gif'))

    def test_tamano_excesivo(self):
        with self.assertRaises(ValidationError):
            procesar_foto(SimpleUploadedFile('x.jpg', b'x'*(MAX_BYTES+1)))

    def test_fotos_adicionales_sin_principal(self):
        with self.assertRaises(ValidationError):
            validar_fotos(MultiValueDict({'fotos_adicionales':[foto()]}))

    def test_mas_de_tres_adicionales(self):
        with self.assertRaises(ValidationError):
            validar_fotos(MultiValueDict({'imagen':[foto()], 'fotos_adicionales':[foto() for _ in range(4)]}))

    def test_cuatro_fotos(self):
        self.assertEqual(len(validar_fotos(MultiValueDict({'imagen':[foto()], 'fotos_adicionales':[foto() for _ in range(3)]}))), 4)

    def test_archivos_guardados_y_limpieza_si_falla(self):
        with TemporaryDirectory() as tmp, patch('apps.productos.fotos.DIRECTORIO', Path(tmp)):
            with self.assertRaises(RuntimeError):
                with almacenar_fotos([procesar_foto(foto())]) as rutas:
                    self.assertTrue((Path(tmp)/rutas[0].split('/')[-1]).exists())
                    raise RuntimeError('fallo simulado')
            self.assertEqual(list(Path(tmp).iterdir()), [])
            with almacenar_fotos([procesar_foto(foto())]) as rutas:
                self.assertRegex(rutas[0], r'^/media/productos/[0-9a-f]{32}\.jpg$')
            self.assertEqual(len(list(Path(tmp).iterdir())), 1)

    @patch('apps.productos.fotos.Productos.objects.select_for_update')
    @patch('apps.productos.fotos.negocio_aprobado')
    def test_rechaza_producto_ajeno(self, negocio, productos_mock):
        productos_mock.return_value.filter.return_value.first.return_value = None
        with self.assertRaises(ValidationError):
            producto_propio(object(), 99)
        self.assertEqual(productos_mock.return_value.filter.call_args.kwargs['id_negocio'], negocio.return_value)

    @patch('apps.productos.fotos.ImagenesProductos.objects.create')
    @patch('apps.productos.fotos.ImagenesProductos.objects.filter')
    def test_asociacion_principal_unica(self, filtro, crear):
        producto=object()
        asociar_fotos(producto, ['/media/a.jpg','/media/b.jpg'])
        filtro.return_value.update.assert_called_once_with(estado_imagen_producto=False)
        self.assertEqual([x.kwargs['principal_imagen_producto'] for x in crear.call_args_list], [True,False])
        self.assertEqual([x.kwargs['orden_imagen_producto'] for x in crear.call_args_list], [1,2])

    def test_sin_token(self):
        r=APIRequestFactory().post('/api/emprendedor/productos/1/imagenes/', {'imagen':foto()}, format='multipart')
        self.assertEqual(imagenes(r,1).status_code,401)

    def test_comprador(self):
        r=APIRequestFactory().post('/api/emprendedor/productos/1/imagenes/', {'imagen':foto()}, format='multipart')
        force_authenticate(r,user=SimpleNamespace(is_authenticated=True,roles=['Comprador']))
        self.assertEqual(imagenes(r,1).status_code,403)

    @patch('apps.productos.views.registrar_con_fotos')
    @patch.object(PuedeRegistrarProducto,'has_permission',return_value=True)
    def test_creacion_multipart(self, permiso, registrar):
        registrar.return_value={'id_producto':1}
        r=APIRequestFactory().post('/api/emprendedor/productos/', dict(id_categoria=1,nombre_producto='Foto',descripcion_producto='Demo',precio_producto='1.00',imagen=foto()),format='multipart')
        force_authenticate(r,user=SimpleNamespace(is_authenticated=True,usuario=object()))
        self.assertEqual(productos(r).status_code,201)
        self.assertEqual(len(registrar.call_args.args[2]),1)

    @patch('apps.productos.views.actualizar_fotos')
    @patch.object(PuedeEditarProducto,'has_permission',return_value=True)
    def test_rechaza_multipart_invalido_sin_escribir(self, permiso, actualizar):
        r=APIRequestFactory().post('/api/emprendedor/productos/1/imagenes/', {'imagen':SimpleUploadedFile('x.jpg',b'no es imagen')}, format='multipart')
        force_authenticate(r,user=SimpleNamespace(is_authenticated=True,usuario=object()))
        self.assertEqual(imagenes(r,1).status_code,400)
        actualizar.assert_not_called()

    def test_ruta_media_restringida(self):
        from importlib import reload
        from config import urls
        try:
            with override_settings(DEBUG=True):
                reload(urls)
                clear_url_caches()
                self.assertEqual(resolve('/media/productos/'+'a'*32+'.jpg').kwargs['path'],'a'*32+'.jpg')
                for ruta in ['/media/productos/../.env','/media/productos/archivo.svg','/media/productos/']:
                    with self.assertRaises(Resolver404): resolve(ruta)
        finally:
            reload(urls)
            clear_url_caches()

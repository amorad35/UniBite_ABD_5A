"""Fotos reales de productos; se conserva el esquema SQL existente."""
from contextlib import contextmanager
from io import BytesIO
from pathlib import Path
from uuid import uuid4
import warnings

from django.conf import settings
from django.db import transaction
from PIL import Image, ImageOps, UnidentifiedImageError
from rest_framework.exceptions import ValidationError
from .models import ImagenesProductos, Productos
from .services import negocio_aprobado, registrar_producto

DIRECTORIO = Path(settings.BASE_DIR).parent / 'uploads' / 'productos'
MAX_BYTES = 3 * 1024 * 1024
MAX_PIXELES = 20_000_000


def procesar_foto(archivo):
    if not 0 < archivo.size <= MAX_BYTES:
        raise ValidationError({'imagen': 'Cada foto debe pesar entre 1 byte y 3 MB.'})
    try:
        archivo.seek(0)
        with warnings.catch_warnings():
            warnings.simplefilter('error', Image.DecompressionBombWarning)
            with Image.open(archivo) as img:
                if img.format not in ('JPEG', 'PNG', 'WEBP') or getattr(img, 'is_animated', False):
                    raise ValueError('Formato no permitido')
                if img.width * img.height > MAX_PIXELES:
                    raise ValueError('Resolución excesiva')
                img.load()
                img = ImageOps.exif_transpose(img).convert('RGBA')
                img.thumbnail((1600, 1600))
                fondo = Image.new('RGB', img.size, 'white')
                fondo.paste(img, mask=img.getchannel('A'))
                salida = BytesIO()
                fondo.save(salida, format='JPEG', quality=85, optimize=True)
                return salida.getvalue()
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError, Image.DecompressionBombWarning) as exc:
        raise ValidationError({'imagen': 'Foto inválida. Usa JPG, PNG o WEBP estático de hasta 20 megapíxeles.'}) from exc


def validar_fotos(archivos, obligatoria=False):
    principal = archivos.getlist('imagen')
    adicionales = archivos.getlist('fotos_adicionales')
    if len(principal) > 1 or len(adicionales) > 3 or ((adicionales or obligatoria) and not principal):
        raise ValidationError({'imagen': 'Selecciona una foto principal y hasta tres adicionales.'})
    return [procesar_foto(f) for f in principal + adicionales]


@contextmanager
def almacenar_fotos(contenidos):
    rutas = []
    try:
        if contenidos:
            DIRECTORIO.mkdir(parents=True, exist_ok=True)
        for contenido in contenidos:
            nombre = uuid4().hex + '.jpg'
            archivo = DIRECTORIO / nombre
            rutas.append(archivo)
            with archivo.open('xb') as f:
                f.write(contenido)
        yield ['/media/productos/' + r.name for r in rutas]
    except BaseException:
        for ruta in rutas:
            ruta.unlink(missing_ok=True)
        raise


def asociar_fotos(producto, rutas):
    # El producto debe estar bloqueado por la transacción llamante.
    ImagenesProductos.objects.filter(id_producto=producto, estado_imagen_producto=True).update(estado_imagen_producto=False)
    for orden, ruta in enumerate(rutas, 1):
        ImagenesProductos.objects.create(id_producto=producto, ruta_imagen_producto=ruta,
            orden_imagen_producto=orden, principal_imagen_producto=orden == 1, estado_imagen_producto=True)


def producto_propio(usuario, id_producto):
    negocio = negocio_aprobado(usuario, bloquear=True)
    producto = Productos.objects.select_for_update().filter(pk=id_producto, id_negocio=negocio).first()
    if producto is None:
        raise ValidationError({'id_producto': 'El producto no pertenece a tu emprendimiento.'})
    return producto


def actualizar_fotos(usuario, id_producto, contenidos):
    with almacenar_fotos(contenidos) as rutas:
        with transaction.atomic():
            producto = producto_propio(usuario, id_producto)
            asociar_fotos(producto, rutas)
    return {'imagen': rutas[0], 'imagenes': rutas, 'mensaje': 'Fotos guardadas en PostgreSQL.'}


def registrar_con_fotos(usuario, datos, contenidos):
    with almacenar_fotos(contenidos) as rutas:
        with transaction.atomic():
            resultado = registrar_producto(usuario, datos)
            producto = producto_propio(usuario, resultado['id_producto'])
            asociar_fotos(producto, rutas)
            resultado.update(imagen=rutas[0], imagenes=rutas)
    return resultado


def editar_con_fotos(usuario, id_producto, datos, contenidos):
    from .services import editar_producto
    with almacenar_fotos(contenidos) as rutas:
        with transaction.atomic():
            resultado = editar_producto(usuario, id_producto, datos)
            if rutas:
                asociar_fotos(producto_propio(usuario, id_producto), rutas)
                resultado.update(imagen=rutas[0], imagenes=rutas)
    return resultado

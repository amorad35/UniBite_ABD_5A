from django.db import transaction
from rest_framework.exceptions import PermissionDenied, ValidationError
from apps.emprendimientos.models import Negocios
from .models import Categorias, Productos, ImagenesProductos


def negocio_aprobado(usuario, bloquear=False):
    qs = Negocios.objects.filter(id_usuario=usuario, id_estado_negocio__nombre_estado_negocio='Aprobado',
                                id_estado_negocio__estado_estado_negocio=True)
    if bloquear:
        qs = qs.select_for_update()
    negocio = qs.first()
    if negocio is None:
        raise PermissionDenied('No tienes un emprendimiento aprobado.')
    return negocio


def datos_producto(p):
    imagenes = list(ImagenesProductos.objects.filter(id_producto=p, estado_imagen_producto=True).order_by('-principal_imagen_producto', 'orden_imagen_producto', 'pk').values_list('ruta_imagen_producto', flat=True))
    return {'imagen': imagenes[0] if imagenes else None, 'imagenes': imagenes, 'id_producto': p.pk, 'nombre_producto': p.nombre_producto,
            'descripcion_producto': p.descripcion_producto, 'precio_producto': str(p.precio_producto),
            'nombre_categoria': p.id_categoria.nombre_categoria, 'estado_producto': p.estado_producto}


def listar_productos(usuario):
    negocio = negocio_aprobado(usuario)
    productos = Productos.objects.filter(id_negocio=negocio).select_related('id_categoria').order_by('-id_producto')
    categorias = Categorias.objects.filter(estado_categoria=True).order_by('nombre_categoria').values('id_categoria','nombre_categoria')
    return {'negocio': negocio.nombre_negocio, 'categorias': list(categorias),
            'resultados': [datos_producto(p) for p in productos]}


@transaction.atomic
def registrar_producto(usuario, datos):
    negocio = negocio_aprobado(usuario, bloquear=True)
    categoria = Categorias.objects.select_for_update().filter(pk=datos['id_categoria'], estado_categoria=True).first()
    if categoria is None:
        raise ValidationError({'id_categoria': 'Selecciona una categoría activa.'})
    # El negocio se obtiene del token: no se permite asignarlo desde el navegador.
    producto = Productos.objects.create(id_negocio=negocio, id_categoria=categoria,
        nombre_producto=datos['nombre_producto'], descripcion_producto=datos['descripcion_producto'],
        precio_producto=datos['precio_producto'], estado_producto=True)
    return datos_producto(producto)

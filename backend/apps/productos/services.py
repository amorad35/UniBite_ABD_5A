from django.db import transaction, DatabaseError
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError, NotFound
from apps.emprendimientos.models import Negocios
from .models import Categorias, Productos, ImagenesProductos, VariantesProducto


def negocio_aprobado(usuario, bloquear=False):
    qs = Negocios.objects.filter(id_usuario=usuario, id_estado_negocio__nombre_estado_negocio='Aprobado',
                                id_estado_negocio__estado_estado_negocio=True)
    if bloquear:
        qs = qs.select_for_update()
    negocio = qs.first()
    if negocio is None:
        raise PermissionDenied('No tienes un emprendimiento aprobado.')
    return negocio


CAMPOS_ALIMENTOS = ('presentacion_venta_producto', 'ingredientes_producto', 'alergenos_producto', 'conservacion_producto')


def datos_producto(p):
    imagenes = list(ImagenesProductos.objects.filter(id_producto=p, estado_imagen_producto=True).order_by('-principal_imagen_producto', 'orden_imagen_producto', 'pk').values_list('ruta_imagen_producto', flat=True))
    variantes = list(VariantesProducto.objects.filter(id_producto=p).order_by('pk').values(
        'id_variante_producto', 'nombre_variante_producto', 'descripcion_variante_producto',
        'precio_variante_producto', 'estado_variante_producto'))
    for v in variantes:
        v['precio_variante_producto'] = str(v['precio_variante_producto'])
    return {**{campo: getattr(p, campo) for campo in CAMPOS_ALIMENTOS}, 'variantes': variantes, 'id_categoria': p.id_categoria_id, 'imagen': imagenes[0] if imagenes else None, 'imagenes': imagenes, 'id_producto': p.pk, 'nombre_producto': p.nombre_producto,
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
        precio_producto=datos['precio_producto'], estado_producto=True,
        **{campo: datos[campo] for campo in CAMPOS_ALIMENTOS if campo in datos})
    if datos.get('variantes'):
        sincronizar_variantes(producto, datos['variantes'], nuevo=True)
    return datos_producto(producto)


def sincronizar_variantes(producto, entradas, nuevo=False):
    """Las variedades omitidas conservan su identidad y pasan a inactivas.
    Los detalles de publicaciones mantienen su precio y nombre histórico.
    """
    from apps.publicaciones.models import DetallePublicacion
    existentes = {v.pk: v for v in VariantesProducto.objects.select_for_update().filter(id_producto=producto)}
    referidas = set(DetallePublicacion.objects.filter(id_variante_producto_id__in=existentes)
                    .values_list('id_variante_producto_id', flat=True))
    usados = set()
    # No se permite reutilizar el nombre de una variedad con otro ID.
    nombres = {v.nombre_variante_producto.casefold(): v.pk for v in existentes.values()}
    for entrada in entradas:
        datos = dict(entrada)
        id_variante = datos.pop('id_variante_producto', None)
        nombre = datos['nombre_variante_producto']
        if id_variante is not None and (nuevo or id_variante not in existentes):
            raise ValidationError({'variantes': 'La variedad no pertenece al producto.'})
        if nombre.casefold() in nombres and nombres[nombre.casefold()] != id_variante:
            raise ValidationError({'variantes': 'Ese nombre ya existe. Edita o reactiva la variedad original.'})
        if id_variante in referidas and nombre != existentes[id_variante].nombre_variante_producto:
            raise ValidationError({'variantes': 'Una variedad publicada no puede cambiar de nombre; desactívala y crea otra.'})
        if id_variante is None:
            v = VariantesProducto.objects.create(id_producto=producto, **datos)
            usados.add(v.pk)
        else:
            v = existentes[id_variante]
            for clave, valor in datos.items():
                setattr(v, clave, valor)
            v.fecha_actualizacion_variante_producto = timezone.now()
            v.save(update_fields=[*datos, 'fecha_actualizacion_variante_producto'])
            usados.add(v.pk)
    VariantesProducto.objects.filter(id_producto=producto).exclude(pk__in=usados).update(
        estado_variante_producto=False, fecha_actualizacion_variante_producto=timezone.now())


def consultar_producto(usuario, id_producto):
    negocio = negocio_aprobado(usuario)
    p = Productos.objects.filter(id_negocio=negocio, pk=id_producto).select_related('id_categoria').first()
    if p is None:
        raise NotFound('Producto no encontrado.')
    return datos_producto(p)


@transaction.atomic
def editar_producto(usuario, id_producto, datos):
    negocio = negocio_aprobado(usuario, bloquear=True)
    p = Productos.objects.select_for_update().filter(id_negocio=negocio, pk=id_producto).first()
    if p is None:
        raise NotFound('Producto no encontrado.')
    cambios = dict(datos)
    variantes = cambios.pop('variantes', None)
    if 'id_categoria' in cambios:
        categoria = Categorias.objects.select_for_update().filter(pk=cambios.pop('id_categoria'), estado_categoria=True).first()
        if categoria is None:
            raise ValidationError({'id_categoria': 'Selecciona una categoría activa.'})
        cambios['id_categoria'] = categoria
    for clave, valor in cambios.items():
        setattr(p, clave, valor)
    # Captura rechazos de restricciones/triggers sin dejar la transacción rota.
    try:
        with transaction.atomic():
            if cambios:
                p.save(update_fields=list(cambios))
            if variantes is not None:
                sincronizar_variantes(p, variantes)
    except DatabaseError as exc:
        if getattr(exc.__cause__, 'sqlstate', '') in ('P0001', '23505', '23514', '23503'):
            raise ValidationError('No se puede guardar: revisa nombres duplicados o pedidos pendientes.') from exc
        raise
    return datos_producto(p)

"""Catálogo público de solo lectura; esquema UniBite V3.1 (40 tablas)."""
from django.db import connection


def filas(sql, params=()):
    with connection.cursor() as cursor:
        cursor.execute(sql, params)
        cols = [c[0] for c in cursor.description]
        return [dict(zip(cols, row)) for row in cursor.fetchall()]


def inicio_publico():
    return {
        'categorias': filas('SELECT id_categoria, nombre_categoria FROM unibite.categorias WHERE estado_categoria ORDER BY nombre_categoria'),
        'lugares': filas('SELECT id_lugar_entrega, nombre_lugar_entrega, descripcion_lugar_entrega, ruta_imagen_lugar_entrega FROM unibite.lugares_entrega WHERE estado_lugar_entrega ORDER BY nombre_lugar_entrega'),
        'emprendimientos': filas('SELECT id_negocio, nombre_negocio FROM unibite.vw_emprendimientos_activos ORDER BY nombre_negocio'),
        'facultades': filas('SELECT id_facultad, nombre_facultad FROM unibite.facultades WHERE estado_facultad ORDER BY nombre_facultad'),
        'carreras': filas('SELECT c.id_carrera, c.nombre_carrera, c.id_facultad FROM unibite.carreras c JOIN unibite.facultades f USING(id_facultad) WHERE c.estado_carrera AND f.estado_facultad ORDER BY c.nombre_carrera'),
    }


BASE = '''
    FROM unibite.vw_publicaciones_disponibles v
    JOIN unibite.vw_productos_por_categoria p USING (id_producto)
    JOIN unibite.publicaciones pub USING (id_publicacion)
    JOIN unibite.productos alimento ON alimento.id_producto = v.id_producto
    JOIN unibite.negocios n ON n.id_negocio = v.id_negocio
    JOIN unibite.usuarios u ON u.id_usuario = n.id_usuario
    JOIN unibite.personas per ON per.id_persona = u.id_persona
    LEFT JOIN unibite.carreras ca ON ca.id_carrera = per.id_carrera
    JOIN unibite.lugares_entrega le ON le.id_lugar_entrega = pub.id_lugar_entrega
'''
CAMPOS = '''v.*, p.id_categoria, p.nombre_categoria, p.descripcion_producto,
    pub.descripcion_publicacion, pub.fecha_limite_resolucion_publicacion,
    alimento.presentacion_venta_producto, alimento.ingredientes_producto,
    alimento.alergenos_producto, alimento.conservacion_producto,
    le.descripcion_lugar_entrega, le.ruta_imagen_lugar_entrega,
    (SELECT i.ruta_imagen_producto FROM unibite.imagenes_productos i
     WHERE i.id_producto = v.id_producto AND i.estado_imagen_producto
     ORDER BY i.principal_imagen_producto DESC, i.orden_imagen_producto, i.id_imagen_producto LIMIT 1) AS imagen'''
ORDENES = {
    'relevancia': 'v.fecha_limite_solicitud_publicacion ASC',
    'pronto': 'v.fecha_limite_solicitud_publicacion ASC',
    'precio': 'v.precio_desde ASC NULLS LAST',
    'precio_desc': 'v.precio_desde DESC NULLS LAST',
    'nuevo': 'pub.fecha_creacion_publicacion DESC',
    'vendidos': 'unibite.fn_calcular_unidades_vendidas(v.id_producto) DESC NULLS LAST',
}


def listar_publicaciones(filtros):
    condiciones, params = [], []
    if filtros.get('q'):
        condiciones.append("strpos(lower(concat_ws(' ', v.titulo_publicacion, v.nombre_producto, v.nombre_negocio, p.nombre_categoria, p.descripcion_producto)), lower(%s)) > 0")
        params.append(filtros['q'])
    for key, col in [('categoria', 'p.id_categoria'), ('negocio', 'v.id_negocio'), ('carrera', 'per.id_carrera'), ('facultad', 'ca.id_facultad'), ('lugar', 'v.nombre_lugar_entrega')]:
        if filtros.get(key):
            condiciones.append(col + ' = %s')
            params.append(filtros[key])
    where = (' WHERE ' + ' AND '.join(condiciones)) if condiciones else ''
    total = filas('SELECT count(*) AS total ' + BASE + where, params)[0]['total']
    pagina, tam = filtros['pagina'], filtros['tam']
    orden = ORDENES[filtros['orden']]
    resultados = filas('SELECT ' + CAMPOS + BASE + where + ' ORDER BY ' + orden + ', v.id_publicacion LIMIT %s OFFSET %s', [*params, tam, (pagina - 1) * tam])
    return {'total': total, 'pagina': pagina, 'paginas': (total + tam - 1) // tam, 'resultados': resultados}


def detalle_publicacion(id_publicacion):
    registros = filas('SELECT ' + CAMPOS + BASE + ' WHERE v.id_publicacion = %s', [id_publicacion])
    if not registros:
        return None
    p = registros[0]
    p['imagenes'] = [r['ruta_imagen_producto'] for r in filas('''SELECT ruta_imagen_producto FROM unibite.imagenes_productos WHERE id_producto=%s AND estado_imagen_producto ORDER BY principal_imagen_producto DESC, orden_imagen_producto, id_imagen_producto''', [p['id_producto']])]
    p['opciones'] = filas('''SELECT d.id_detalle_publicacion,
        COALESCE(v.nombre_variante_producto, %s) AS nombre,
        d.precio_detalle_publicacion AS precio, v.descripcion_variante_producto AS descripcion
        FROM unibite.detalle_publicacion d
        LEFT JOIN unibite.variantes_producto v ON v.id_variante_producto = d.id_variante_producto
        WHERE d.id_publicacion = %s AND d.estado_detalle_publicacion
        ORDER BY d.id_detalle_publicacion''', [p['nombre_producto'], id_publicacion])
    p['modalidades_pago'] = filas('''SELECT m.nombre_modalidad_pago
        FROM unibite.negocios_modalidades_pago nm
        JOIN unibite.modalidades_pago m USING (id_modalidad_pago)
        WHERE nm.id_negocio = %s AND nm.estado_negocio_modalidad_pago AND m.estado_modalidad_pago
        ORDER BY m.nombre_modalidad_pago''', [p['id_negocio']])
    from apps.resenas.models import ResenasProductos
    from django.db.models import Avg, Count
    resenas=ResenasProductos.objects.filter(id_pedido__id_publicacion__id_producto_id=p['id_producto'],
        id_pedido__id_estado_pedido__nombre_estado_pedido='Entregado',estado_resena_producto=True)
    p['calificaciones']=resenas.aggregate(promedio=Avg('calificacion_resena_producto'),total=Count('pk'))
    p['resenas']=list(resenas.order_by('-pk').values('calificacion_resena_producto','comentario_resena_producto')[:10])
    return p


# Gestión del emprendedor. Conserva las consultas públicas anteriores.
from django.db import transaction, IntegrityError
from django.utils import timezone
from rest_framework.exceptions import ValidationError, NotFound
from apps.productos.services import negocio_aprobado, datos_producto
from apps.productos.models import Productos, VariantesProducto, Categorias
from .models import Publicaciones, DetallePublicacion, LugaresEntrega, TiposDisponibilidad


def publicaciones_propias(usuario):
    negocio = negocio_aprobado(usuario)
    return {
        'negocio': negocio.nombre_negocio,
        'productos': [datos_producto(p) for p in Productos.objects.filter(id_negocio=negocio, estado_producto=True,
            id_categoria__estado_categoria=True).select_related('id_categoria').order_by('nombre_producto')],
        'lugares': list(LugaresEntrega.objects.filter(estado_lugar_entrega=True).order_by('nombre_lugar_entrega').values('id_lugar_entrega','nombre_lugar_entrega','descripcion_lugar_entrega','ruta_imagen_lugar_entrega')),
        'tipos_disponibilidad': list(TiposDisponibilidad.objects.filter(estado_tipo_disponibilidad=True).order_by('permite_exceder_tipo_disponibilidad').values('id_tipo_disponibilidad','nombre_tipo_disponibilidad','descripcion_tipo_disponibilidad')),
        'resultados': filas('''SELECT p.id_publicacion, p.titulo_publicacion, pr.nombre_producto,
            l.nombre_lugar_entrega, t.nombre_tipo_disponibilidad, p.estado_publicacion, p.descripcion_publicacion, p.mostrar_disponibilidad_publicacion,
            p.cantidad_limite_publicacion, p.fecha_limite_solicitud_publicacion,
            unibite.fn_calcular_stock_disponible(p.id_publicacion) AS disponibles,
            unibite.fn_validar_horario_pedido(p.id_publicacion) AS recibe_solicitudes
            FROM unibite.publicaciones p JOIN unibite.productos pr USING(id_producto)
            JOIN unibite.lugares_entrega l USING(id_lugar_entrega)
            JOIN unibite.tipos_disponibilidad t USING(id_tipo_disponibilidad)
            WHERE pr.id_negocio=%s ORDER BY p.id_publicacion DESC''', [negocio.pk]),
    }


@transaction.atomic
def crear_publicacion(usuario, datos):
    negocio = negocio_aprobado(usuario, bloquear=True)
    producto = Productos.objects.select_for_update().filter(pk=datos['id_producto'], id_negocio=negocio, estado_producto=True).first()
    if producto is None:
        raise ValidationError({'id_producto': 'Selecciona un producto activo de tu negocio.'})
    if not Categorias.objects.select_for_update().filter(pk=producto.id_categoria_id, estado_categoria=True).exists():
        raise ValidationError({'id_producto': 'La categoría del producto está inactiva.'})
    lugar = LugaresEntrega.objects.select_for_update().filter(pk=datos['id_lugar_entrega'], estado_lugar_entrega=True).first()
    tipo = TiposDisponibilidad.objects.select_for_update().filter(pk=datos['id_tipo_disponibilidad'], estado_tipo_disponibilidad=True).first()
    if lugar is None:
        raise ValidationError({'id_lugar_entrega': 'Selecciona un punto de entrega activo.'})
    if tipo is None:
        raise ValidationError({'id_tipo_disponibilidad': 'Selecciona un tipo de disponibilidad activo.'})
    if datos['fecha_limite_solicitud_publicacion'] <= timezone.now():
        raise ValidationError({'fecha_limite_solicitud_publicacion': 'El plazo de solicitudes debe ser futuro.'})
    # Oferta básica: incorpora todas las variantes activas a sus precios actuales.
    variantes = list(VariantesProducto.objects.select_for_update().filter(id_producto=producto).order_by('pk'))
    activas = [v for v in variantes if v.estado_variante_producto]
    if variantes and not activas:
        raise ValidationError({'id_producto': 'El producto no tiene variantes activas.'})
    seleccion = datos.get('variantes')
    if seleccion is not None:
        if not set(seleccion).issubset({v.pk for v in activas}):
            raise ValidationError({'variantes': 'Selecciona variedades activas del producto.'})
        activas = [v for v in activas if v.pk in seleccion]
    campos = {k:v for k,v in datos.items() if k not in ('id_producto','id_lugar_entrega','id_tipo_disponibilidad','variantes')}
    try:
        with transaction.atomic():
            p = Publicaciones.objects.create(id_producto=producto, id_lugar_entrega=lugar,
                id_tipo_disponibilidad=tipo, estado_publicacion='activa', **campos)
            for variante in activas or [None]:
                DetallePublicacion.objects.create(id_publicacion=p, id_variante_producto=variante,
                    precio_detalle_publicacion=variante.precio_variante_producto if variante else producto.precio_producto,
                    estado_detalle_publicacion=True)
            disponible = filas('SELECT id_publicacion FROM unibite.vw_publicaciones_disponibles WHERE id_publicacion=%s', [p.pk])
            if not disponible:
                raise ValidationError('La publicación no cumple las condiciones del catálogo. No se guardó.')
    except IntegrityError as exc:
        raise ValidationError('PostgreSQL rechazó la publicación por una restricción de integridad.') from exc
    return {'id_publicacion': p.pk, 'titulo_publicacion': p.titulo_publicacion,
            'estado_publicacion': p.estado_publicacion, 'mensaje': 'Publicación guardada en PostgreSQL.'}


@transaction.atomic
def editar_publicacion(usuario, id_publicacion, datos):
    negocio = negocio_aprobado(usuario, bloquear=True)
    p = Publicaciones.objects.select_for_update(of=('self',)).filter(
        pk=id_publicacion, id_producto__id_negocio=negocio).first()
    if p is None:
        raise NotFound('Publicación no encontrada.')
    if p.estado_publicacion not in ('activa', 'borrador'):
        raise ValidationError('La publicación ya no puede modificarse.')
    cambios = dict(datos)
    if cambios.pop('cerrar', False):
        p.estado_publicacion = 'cerrada'
        cambios['estado_publicacion'] = 'cerrada'
    for k, v in cambios.items():
        setattr(p, k, v)
    if cambios:
        p.fecha_actualizacion_publicacion = timezone.now()
        p.save(update_fields=[*cambios, 'fecha_actualizacion_publicacion'])
    return {'id_publicacion': p.pk, 'estado_publicacion': p.estado_publicacion,
            'mensaje': 'Publicación actualizada en PostgreSQL.'}

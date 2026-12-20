"""Lectura pública de la landing sobre el esquema V2 de 37 tablas."""
from collections import Counter

from django.db import connection

from .models import ConfiguracionLanding, SeccionesLanding, RecomendacionesLanding
from django.utils import timezone
from rest_framework.exceptions import ValidationError


def filas(sql, params=None):
    with connection.cursor() as cursor:
        cursor.execute(sql, params or [])
        columnas = [col[0] for col in cursor.description]
        return [dict(zip(columnas, fila)) for fila in cursor.fetchall()]


CAMPOS_S={'etiqueta':'etiqueta_seccion_landing','titulo':'titulo_seccion_landing','subtitulo':'subtitulo_seccion_landing',
    'texto_boton':'texto_boton_seccion_landing','enlace_boton':'enlace_boton_seccion_landing','imagen_url':'imagen_seccion_landing',
    'imagen_secundaria_url':'imagen_secundaria_seccion_landing','orden':'orden_seccion_landing','visible':'visible_seccion_landing'}
CAMPOS_R={'titulo':'titulo_recomendacion_landing','texto':'texto_recomendacion_landing','autor':'autor_recomendacion_landing',
    'icono':'icono_recomendacion_landing','orden':'orden_recomendacion_landing','visible':'visible_recomendacion_landing'}

def leer_campos(obj,campos):
    return {k: getattr(obj,v) if getattr(obj,v) is not None else '' for k,v in campos.items()}

def publicada(cfg):
    return {'dias':cfg.dias_destacados,'cantidad':cfg.cantidad_destacados,'anuncio':cfg.anuncio or '',
            'mostrar_anuncio':cfg.mostrar_anuncio,'correo_contacto':cfg.correo_contacto or '',
            'secciones':[{'clave':s.clave_seccion_landing,**leer_campos(s,CAMPOS_S)} for s in SeccionesLanding.objects.order_by('orden_seccion_landing','pk')],
            'recomendaciones':[{'id':r.pk,**leer_campos(r,CAMPOS_R)} for r in RecomendacionesLanding.objects.order_by('orden_recomendacion_landing','pk')]}

def editor(cfg):
    return {'revision':cfg.revision_borrador,'version':cfg.version_publicada,'borrador':cfg.borrador_landing is not None,
            'contenido':cfg.borrador_landing if cfg.borrador_landing is not None else publicada(cfg)}

def publicar(cfg,usuario):
    d=cfg.borrador_landing
    if d is None:
        raise ValidationError('No hay borrador para publicar.')
    ahora=timezone.now()
    for s in d['secciones']:
        SeccionesLanding.objects.filter(clave_seccion_landing=s['clave']).update(
            **{campo:s[k] for k,campo in CAMPOS_S.items()},id_usuario_actualiza=usuario,
            fecha_actualizacion_seccion_landing=ahora)
    existentes=set(RecomendacionesLanding.objects.values_list('pk',flat=True))
    ids={r['id'] for r in d['recomendaciones'] if r.get('id')}
    if not ids<=existentes:
        raise ValidationError('Una recomendación ya no existe.')
    # Las omitidas se retiran de la portada sin perder el registro.
    RecomendacionesLanding.objects.exclude(pk__in=ids).update(visible_recomendacion_landing=False)
    for r in d['recomendaciones']:
        campos={campo:r[k] for k,campo in CAMPOS_R.items()}
        campos.update(id_usuario_registra=usuario,fecha_actualizacion_recomendacion_landing=ahora)
        if r.get('id'):
            RecomendacionesLanding.objects.filter(pk=r['id']).update(**campos)
        else:
            RecomendacionesLanding.objects.create(**campos,fecha_creacion_recomendacion_landing=ahora)
    h=next(s for s in d['secciones'] if s['clave']=='heroe')
    cfg.titulo_principal=h['titulo']; cfg.subtitulo_principal=h['etiqueta']; cfg.descripcion=h['subtitulo']
    cfg.dias_destacados=d['dias']; cfg.cantidad_destacados=d['cantidad']
    cfg.anuncio=d['anuncio']; cfg.mostrar_anuncio=d['mostrar_anuncio']; cfg.correo_contacto=d['correo_contacto']
    cfg.id_usuario=usuario; cfg.fecha_actualizacion=cfg.fecha_publicacion_landing=ahora
    cfg.version_publicada+=1; cfg.revision_borrador+=1; cfg.borrador_landing=None
    cfg.save()

def obtener_landing(contenido=None):
    cfg = ConfiguracionLanding.objects.get(pk=1)
    d=contenido if contenido is not None else publicada(cfg)
    publicaciones = filas("""
        SELECT v.id_publicacion, v.id_producto, v.nombre_producto,
               v.titulo_publicacion AS titulo_mostrado,
               v.id_negocio, v.nombre_negocio, p.id_categoria,
               p.nombre_categoria, v.precio_desde, v.cantidad_disponible,
               v.nombre_lugar_entrega, v.fecha_entrega_publicacion,
               v.fecha_limite_solicitud_publicacion,
               (SELECT i.ruta_imagen_producto FROM unibite.imagenes_productos i
                WHERE i.id_producto=v.id_producto AND i.estado_imagen_producto
                ORDER BY i.principal_imagen_producto DESC, i.orden_imagen_producto, i.id_imagen_producto LIMIT 1) AS imagen_url
        FROM unibite.vw_publicaciones_disponibles v
        JOIN unibite.vw_productos_por_categoria p USING (id_producto)
        ORDER BY v.fecha_limite_solicitud_publicacion, v.id_publicacion
    """)
    por_categoria = Counter(p['id_categoria'] for p in publicaciones)
    por_negocio = Counter(p['id_negocio'] for p in publicaciones)
    categorias = filas("""
        SELECT id_categoria, nombre_categoria FROM unibite.categorias
        WHERE estado_categoria ORDER BY nombre_categoria
    """)
    for categoria in categorias:
        categoria['disponibles'] = por_categoria[categoria['id_categoria']]
    negocios = filas("""
        SELECT id_negocio, nombre_negocio, descripcion_negocio
        FROM unibite.vw_emprendimientos_activos ORDER BY nombre_negocio
    """)
    for negocio in negocios:
        negocio['publicaciones_activas'] = por_negocio[negocio['id_negocio']]
    lugares = filas("""
        SELECT id_lugar_entrega, nombre_lugar_entrega, descripcion_lugar_entrega, ruta_imagen_lugar_entrega AS foto_lugar_entrega
        FROM unibite.lugares_entrega WHERE estado_lugar_entrega
        ORDER BY nombre_lugar_entrega
    """)
    documentos = filas("""
        SELECT id_documento_legal, titulo_documento_legal, version_documento_legal
        FROM unibite.vw_documentos_legales_vigentes ORDER BY titulo_documento_legal
    """)

    ventas=filas("""
        SELECT p.id_producto, sum(dp.cantidad_confirmada_detalle_pedido) AS unidades
        FROM unibite.pedidos pe
        JOIN unibite.estados_pedido ep USING (id_estado_pedido)
        JOIN unibite.confirmaciones_entrega ce USING (id_pedido)
        JOIN unibite.detalle_pedido dp USING (id_pedido)
        JOIN unibite.publicaciones p ON p.id_publicacion=pe.id_publicacion
        WHERE ep.nombre_estado_pedido='Entregado'
          AND ce.fecha_validacion_confirmacion_entrega >= CURRENT_TIMESTAMP - (%s * interval '1 day')
        GROUP BY p.id_producto
    """,[d['dias']])
    ranking={v['id_producto']:v['unidades'] for v in ventas}
    unicos={}
    for p in publicaciones:
        unicos.setdefault(p['id_producto'],p)
    ofertas=list(unicos.values())
    destacados=sorted(ofertas,key=lambda p:-ranking.get(p['id_producto'],0))
    vendidos=[p for p in destacados if ranking.get(p['id_producto'],0)>0]
    destacados=(vendidos or destacados)[:d['cantidad']]
    secciones={s['clave']:dict(s) for s in d['secciones'] if s['visible']}
    if 'destacados' in secciones:
        s=secciones['destacados']
        if vendidos:
            s['subtitulo']=(s['subtitulo']+' ' if s['subtitulo'] else '')+f"Según unidades de pedidos entregados en los últimos {d['dias']} días."
        else:
            s.update(etiqueta='Para descubrir',titulo='Descubre estos productos',
                subtitulo='Aún no hay ventas entregadas de estas ofertas en el período seleccionado.')
    return {
        'orden': [s['clave'] for s in sorted(secciones.values(),key=lambda s:s['orden'])],
        'secciones': secciones,
        'anuncio': d['anuncio'] if d['mostrar_anuncio'] else None,
        'correo_contacto': d['correo_contacto'],
        'destacados': destacados,
        'ofertas': ofertas[:d['cantidad']],
        'recomendaciones': sorted([r for r in d['recomendaciones'] if r['visible']],key=lambda r:r['orden']),
        'estadisticas': {
            'publicaciones': len(publicaciones), 'emprendimientos': len(negocios),
            'lugares': len(lugares), 'categorias': len(categorias),
        },
        'categorias': categorias, 'lugares': lugares,
        'emprendimientos': negocios, 'documentos': documentos,
    }


def obtener_documento_publico(id_documento):
    documentos = filas("""
        SELECT id_documento_legal, titulo_documento_legal,
               version_documento_legal, contenido_documento_legal,
               fecha_vigencia_documento_legal
        FROM unibite.vw_documentos_legales_vigentes
        WHERE id_documento_legal = %s
    """, [id_documento])
    return documentos[0] if documentos else None

"""Lectura pública de la landing sobre el esquema V2 de 37 tablas."""
from collections import Counter

from django.db import connection

from .models import ConfiguracionLanding


def filas(sql, params=None):
    with connection.cursor() as cursor:
        cursor.execute(sql, params or [])
        columnas = [col[0] for col in cursor.description]
        return [dict(zip(columnas, fila)) for fila in cursor.fetchall()]


def obtener_landing():
    cfg = ConfiguracionLanding.objects.get(pk=1)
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
        SELECT id_lugar_entrega, nombre_lugar_entrega, descripcion_lugar_entrega
        FROM unibite.lugares_entrega WHERE estado_lugar_entrega
        ORDER BY nombre_lugar_entrega
    """)
    documentos = filas("""
        SELECT id_documento_legal, titulo_documento_legal, version_documento_legal
        FROM unibite.vw_documentos_legales_vigentes ORDER BY titulo_documento_legal
    """)

    # Las secciones, imágenes y botones se mantienen fijos en este avance.
    # Solo los seis campos acordados proceden de configuracion_landing.
    secciones = {
        'heroe': {
            'etiqueta': cfg.subtitulo_principal or '',
            'titulo': cfg.titulo_principal,
            'subtitulo': cfg.descripcion,
            'texto_boton': 'Buscar', 'enlace_boton': 'catalogo.html',
            'imagen_url': 'assets/fotos/mesa.jpg',
            'imagen_secundaria_url': 'assets/fotos/empanadas.jpg',
        },
        'destacados': {
            'etiqueta': 'Para descubrir', 'titulo': 'Ofertas disponibles',
            'subtitulo': 'Publicaciones que admiten solicitudes en este momento.',
            'texto_boton': 'Ver todo el catálogo', 'enlace_boton': 'catalogo.html',
        },
        'recomendaciones': {
            'etiqueta': 'Consejos', 'titulo': 'Aprovecha UniBite',
        },
        'emprendimientos': {
            'etiqueta': 'Emprendimientos', 'titulo': 'Las cocinas detrás de UniBite',
        },
        'puntos_entrega': {
            'etiqueta': 'Puntos de entrega', 'titulo': 'Retira sin salir del campus',
            'subtitulo': 'Consulta los puntos de entrega habilitados.',
        },
        'emprende': {
            'etiqueta': '¿Cocinas algo rico?',
            'titulo': 'Convierte tu receta en emprendimiento',
            'subtitulo': 'Forma parte de la comunidad de emprendedores universitarios.',
            'texto_boton': 'Crear mi cuenta',
            'enlace_boton': 'acceso.html?modo=registro',
            'imagen_url': 'assets/fotos/batidos.jpg',
        },
        'pie': {'titulo': 'Plataforma de emprendimientos gastronómicos estudiantiles.'},
    }
    return {
        'orden': list(secciones), 'secciones': secciones,
        'anuncio': cfg.anuncio if cfg.mostrar_anuncio else None,
        'correo_contacto': cfg.correo_contacto,
        'destacados': publicaciones[:4],
        'ofertas': publicaciones[:4],
        # Consejos editoriales fijos, no testimonios ni registros simulados.
        'recomendaciones': [
            {'icono': '⏰', 'titulo': 'Pide antes del receso',
             'texto': 'Revisa la hora límite de solicitud de cada publicación.'},
            {'icono': '📍', 'titulo': 'Consulta el punto de entrega',
             'texto': 'Comprueba el lugar acordado antes de retirar tu pedido.'},
        ],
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

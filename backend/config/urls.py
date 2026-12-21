from pathlib import Path
from django.conf import settings
from django.urls import include, path, re_path
from django.views.static import serve
from django.views.static import serve
from django.views.decorators.clickjacking import xframe_options_sameorigin

FRONTEND_DIR = Path(__file__).resolve().parents[2] / 'frontend' / 'v2_8'

urlpatterns = [
    path('api/', include('apps.landing.urls')),
    path('api/', include('apps.usuarios.urls')),
    path('api/', include('apps.publicaciones.urls')),
    path('api/', include('apps.productos.urls')),
    path('api/', include('apps.pedidos.urls')),
    path('api/', include('apps.emprendimientos.urls')),
    path('api/', include('apps.notificaciones.urls')),
    path('api/', include('apps.resenas.urls')),
    path('api/', include('apps.auditoria.urls')),
]

# Solo para el servidor de desarrollo local.
if settings.DEBUG:
    urlpatterns += [
        re_path(r'^media/productos/(?P<path>[0-9a-f]{32}\.jpg)$', serve,
                {'document_root': FRONTEND_DIR.parents[1] / 'uploads' / 'productos'}),
        re_path(r'^media/lugares/(?P<path>[0-9a-f]{32}\.jpg)$', serve,
                {'document_root': FRONTEND_DIR.parents[1] / 'uploads' / 'lugares'}),
        path('', serve, {'document_root': FRONTEND_DIR, 'path': 'index.html'}),
        *[
            path(
                page,
                xframe_options_sameorigin(serve) if page == 'index.html' else serve,
                {'document_root': FRONTEND_DIR, 'path': page},
            )
            for page in ('index.html', 'acceso.html', 'catalogo.html', 'panel.html')
        ],
        re_path(r'^(?P<path>(?:css|js|assets)/.+)$', serve,
                {'document_root': FRONTEND_DIR}),
    ]


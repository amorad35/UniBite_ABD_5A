from django.urls import path
from . import views

urlpatterns = [
    path('publico/inicio/', views.inicio, name='catalogo_inicio'),
    path('publico/publicaciones/', views.publicaciones, name='catalogo_publicaciones'),
    path('publico/publicaciones/<int:id_publicacion>/', views.detalle, name='catalogo_detalle'),
]

urlpatterns += [path('emprendedor/publicaciones/', views.mis_publicaciones, name='emprendedor_publicaciones')]

urlpatterns += [path('emprendedor/publicaciones/<int:id_publicacion>/', views.editar, name='editar-publicacion')]

from . import admin_lugares
urlpatterns += [
    path('admin/lugares/',admin_lugares.lugares),
    path('admin/lugares/<int:pk>/',admin_lugares.lugar),
]

from django.urls import path
from .views import productos, imagenes

urlpatterns = [path('emprendedor/productos/', productos, name='productos-emprendedor')]

urlpatterns += [path('emprendedor/productos/<int:id_producto>/imagenes/', imagenes, name='producto-imagenes')]

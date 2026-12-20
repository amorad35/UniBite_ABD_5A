from django.urls import path
from .views import productos, imagenes, detalle_producto

urlpatterns = [path('emprendedor/productos/', productos, name='productos-emprendedor')]

urlpatterns += [path('emprendedor/productos/<int:id_producto>/imagenes/', imagenes, name='producto-imagenes')]

urlpatterns += [path('emprendedor/productos/<int:id_producto>/', detalle_producto, name='producto-detalle')]

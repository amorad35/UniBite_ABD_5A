from django.urls import path
from . import views

urlpatterns = [
    path('comprador/pedidos/', views.comprador),
    path('comprador/pedidos/<int:id_pedido>/', views.detalle_comprador),
    path('emprendedor/pedidos/', views.vendedor),
    path('emprendedor/pedidos/<int:id_pedido>/', views.detalle_vendedor),
]

urlpatterns += [
    path('comprador/pedidos/<int:id_pedido>/accion/', views.accion_comprador),
    path('emprendedor/pedidos/<int:id_pedido>/accion/', views.accion_vendedor),
]

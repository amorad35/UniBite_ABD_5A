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

urlpatterns += [
    path('emprendedor/pagos/modalidades/', views.modalidades_pago),
    path('emprendedor/pedidos/<int:id_pedido>/pago/', views.pago),
    path('comprador/pedidos/<int:id_pedido>/credenciales/', views.credenciales_pedido),
    path('emprendedor/entregas/verificar/', views.verificar_entrega),
    path('emprendedor/entregas/confirmar/', views.confirmar_entrega),
    path('emprendedor/pedidos/<int:id_pedido>/no-retirado/', views.no_retirado),
]

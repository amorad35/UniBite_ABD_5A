from django.urls import path
from .views import resena
urlpatterns=[path('comprador/pedidos/<int:id_pedido>/resena/',resena)]
from .views import moderacion,moderar
urlpatterns += [path('admin/resenas/',moderacion),path('admin/resenas/<int:pk>/',moderar)]

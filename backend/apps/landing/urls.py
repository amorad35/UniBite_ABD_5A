from django.urls import path
from . import views

urlpatterns = [
    path('admin/landing/', views.landing_admin, name='landing_admin'),
    path('publico/landing/', views.landing_publica, name='landing_publica'),
    path('publico/documentos/<int:id_documento>/', views.documento_publico, name='documento_publico'),
]

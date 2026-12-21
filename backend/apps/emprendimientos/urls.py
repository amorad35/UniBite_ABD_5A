from django.urls import path
from . import views
urlpatterns=[
    path('auth/negocio/',views.solicitud),
    path('auth/institucional/enviar/',views.correo),
    path('auth/institucional/verificar/',views.verificar),
    path('admin/solicitudes-negocio/',views.solicitudes),
    path('admin/solicitudes-negocio/<int:sid>/resolver/',views.resolver),
]

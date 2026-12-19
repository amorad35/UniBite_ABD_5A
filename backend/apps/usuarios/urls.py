from django.urls import path
from . import views

urlpatterns = [
    path('auth/acceso/', views.acceso, name='unibite_acceso'),
    path('auth/yo/', views.yo, name='unibite_yo'),
]
from . import cuentas

urlpatterns.append(path('publico/registro/opciones/', cuentas.opciones))
for accion in ('registro', 'verificar-correo', 'reenviar-codigo'):
    urlpatterns.append(path(f'auth/{accion}/', cuentas.cuenta, {'accion': accion}))
for accion in ('solicitar', 'verificar', 'restablecer'):
    urlpatterns.append(path(f'auth/recuperacion/{accion}/', cuentas.cuenta, {'accion': accion}))

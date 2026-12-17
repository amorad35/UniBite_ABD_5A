from django.urls import path
from . import views

urlpatterns = [
    path('auth/acceso/', views.acceso, name='unibite_acceso'),
    path('auth/yo/', views.yo, name='unibite_yo'),
]

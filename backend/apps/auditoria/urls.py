from django.urls import path
from .views import historial
urlpatterns=[path('admin/auditoria/',historial)]

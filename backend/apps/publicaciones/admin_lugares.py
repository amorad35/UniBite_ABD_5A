"""Un punto de entrega conserva una sola ruta activa de foto."""
from pathlib import Path
from uuid import uuid4
from django.conf import settings
from django.db import transaction, IntegrityError
from rest_framework import serializers
from rest_framework.decorators import api_view,authentication_classes,permission_classes
from rest_framework.response import Response
from rest_framework.exceptions import NotFound,ValidationError
from apps.usuarios.authentication import TokenUniBite
from apps.usuarios.permissions import EsAdministrador
from apps.productos.fotos import procesar_foto
from .models import LugaresEntrega

DIRECTORIO=Path(settings.BASE_DIR).parent/'uploads'/'lugares'
CAMPOS=('id_lugar_entrega','nombre_lugar_entrega','descripcion_lugar_entrega','ruta_imagen_lugar_entrega','estado_lugar_entrega')

class Entrada(serializers.Serializer):
    nombre=serializers.CharField(max_length=100)
    descripcion=serializers.CharField(max_length=250,allow_blank=True)
    activo=serializers.BooleanField()

@api_view(['GET','POST'])
@authentication_classes([TokenUniBite])
@permission_classes([EsAdministrador])
def lugares(request):
    if request.method=='GET':
        return Response({'resultados':list(LugaresEntrega.objects.order_by('nombre_lugar_entrega').values(*CAMPOS))})
    return guardar(request)

@api_view(['PATCH'])
@authentication_classes([TokenUniBite])
@permission_classes([EsAdministrador])
def lugar(request,pk):
    return guardar(request,pk)

def guardar(request,pk=None):
    entrada=Entrada(data=request.data); entrada.is_valid(raise_exception=True)
    d=entrada.validated_data
    fotos=request.FILES.getlist('imagen')
    if len(fotos)>1:
        raise ValidationError('Selecciona una sola foto.')
    archivo=None
    if fotos:
        contenido=procesar_foto(fotos[0])
        DIRECTORIO.mkdir(parents=True,exist_ok=True)
        archivo=DIRECTORIO/(uuid4().hex+'.jpg')
    try:
        with transaction.atomic():
            l=LugaresEntrega.objects.select_for_update().filter(pk=pk).first() if pk else LugaresEntrega()
            if l is None:
                raise NotFound('Punto de entrega no encontrado.')
            if archivo:
                with archivo.open('xb') as f:
                    f.write(contenido)
                l.ruta_imagen_lugar_entrega='/media/lugares/'+archivo.name
            l.nombre_lugar_entrega=d['nombre']; l.descripcion_lugar_entrega=d['descripcion']
            l.estado_lugar_entrega=d['activo']
            l.save()
        return Response({'id_lugar_entrega':l.pk},status=200 if pk else 201)
    except IntegrityError:
        if archivo: archivo.unlink(missing_ok=True)
        raise ValidationError('Nombre no disponible o restricción de base de datos.')
    except BaseException:
        if archivo: archivo.unlink(missing_ok=True)
        raise

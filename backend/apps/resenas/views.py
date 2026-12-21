from django.db import transaction
from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import api_view,authentication_classes,permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import NotFound,ValidationError
from rest_framework.response import Response
from apps.usuarios.authentication import TokenUniBite
from apps.pedidos.permissions import PuedeComprar
from apps.pedidos.models import Pedidos
from .models import ResenasProductos

class Entrada(serializers.Serializer):
    calificacion=serializers.IntegerField(min_value=1,max_value=5)
    comentario=serializers.CharField(max_length=1000,allow_blank=True,default='')

@api_view(['GET','PUT'])
@authentication_classes([TokenUniBite])
@permission_classes([IsAuthenticated,PuedeComprar])
def resena(request,id_pedido):
    with transaction.atomic():
        p=Pedidos.objects.select_for_update().filter(pk=id_pedido,id_usuario=request.user.usuario).first()
        if not p:
            raise NotFound('Pedido no encontrado.')
        if p.id_estado_pedido.nombre_estado_pedido!='Entregado':
            raise ValidationError('Solo puedes reseñar un pedido entregado.')
        r=ResenasProductos.objects.filter(id_pedido=p).first()
        if request.method=='PUT':
            entrada=Entrada(data=request.data); entrada.is_valid(raise_exception=True)
            if r and not r.estado_resena_producto:
                raise ValidationError('Esta reseña está moderada.')
            d=entrada.validated_data
            ahora=timezone.now()
            if not r:
                r=ResenasProductos(id_pedido=p,fecha_creacion_resena_producto=ahora)
            r.calificacion_resena_producto=d['calificacion']; r.comentario_resena_producto=d['comentario']
            r.fecha_actualizacion_resena_producto=ahora
            r.save()
        return Response({'resena':{'calificacion':r.calificacion_resena_producto,'comentario':r.comentario_resena_producto,
            'visible':r.estado_resena_producto} if r else None})

from apps.usuarios.permissions import EsAdministrador

@api_view(['GET'])
@authentication_classes([TokenUniBite])
@permission_classes([EsAdministrador])
def moderacion(request):
    return Response({'resultados':list(ResenasProductos.objects.order_by('-pk').values(
        'id_resena_producto','id_pedido__codigo_pedido','calificacion_resena_producto','comentario_resena_producto','estado_resena_producto')[:100])})

@api_view(['PATCH'])
@authentication_classes([TokenUniBite])
@permission_classes([EsAdministrador])
def moderar(request,pk):
    visible=serializers.BooleanField().run_validation(request.data.get('visible'))
    if not ResenasProductos.objects.filter(pk=pk).update(estado_resena_producto=visible,fecha_actualizacion_resena_producto=timezone.now()):
        raise NotFound('Reseña no encontrada.')
    return Response({'visible':visible})

from django.db.models import Q
from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import api_view,authentication_classes,permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from apps.usuarios.authentication import TokenUniBite
from apps.productos.services import negocio_aprobado
from .models import Notificaciones

def avisos(identidad,modo):
    u=identidad.usuario
    if modo not in identidad.roles or modo not in ('Comprador','Emprendedor','Administrador'):
        raise PermissionDenied('Modo no autorizado.')
    base=Notificaciones.objects.filter(id_usuario=u,estado_notificacion=True)
    general=Q(id_pedido__isnull=True,id_solicitud_negocio__isnull=True,id_publicacion__isnull=True)
    if modo=='Comprador':
        filtro=Q(id_pedido__id_usuario=u)|Q(id_solicitud_negocio__id_negocio__id_usuario=u)
    elif modo=='Emprendedor':
        negocio_aprobado(u)
        filtro=Q(id_pedido__id_publicacion__id_producto__id_negocio__id_usuario=u)|Q(id_publicacion__id_producto__id_negocio__id_usuario=u)
    else:
        filtro=Q(id_solicitud_negocio__isnull=False)&~Q(id_solicitud_negocio__id_negocio__id_usuario=u)
    return base.filter(filtro|general)

@api_view(['GET','POST'])
@authentication_classes([TokenUniBite])
@permission_classes([IsAuthenticated])
def bandeja(request):
    modo=request.query_params.get('modo') if request.method=='GET' else request.data.get('modo')
    qs=avisos(request.user,modo)
    pendientes=qs.filter(fecha_lectura_notificacion__isnull=True)
    if request.method=='POST':
        entrada=serializers.IntegerField(min_value=1,required=False,allow_null=True)
        pk=entrada.run_validation(request.data.get('id'))
        if pk is not None:
            if not qs.filter(pk=pk).exists():
                return Response({'detail':'Aviso no encontrado.'},status=404)
            pendientes=pendientes.filter(pk=pk)
        pendientes.update(fecha_lectura_notificacion=timezone.now())
        pendientes=qs.filter(fecha_lectura_notificacion__isnull=True)
    return Response({'no_leidas':pendientes.count(),'resultados':[{'id':n.pk,'titulo':n.titulo_notificacion,
        'mensaje':n.mensaje_notificacion,'fecha':n.fecha_creacion_notificacion,'leida':n.fecha_lectura_notificacion is not None,
        'id_pedido':n.id_pedido_id,'id_solicitud':n.id_solicitud_negocio_id} for n in qs.order_by('-pk')[:50]]})

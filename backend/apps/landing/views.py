from django.db import transaction
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError
from apps.usuarios.authentication import TokenUniBite
from apps.usuarios.permissions import EsAdministrador
from .models import ConfiguracionLanding, RecomendacionesLanding
from .services import obtener_landing, obtener_documento_publico, editor, publicar
from .serializers import ConfiguracionSerializer

@api_view(['GET'])
@authentication_classes([])
@permission_classes([AllowAny])
def landing_publica(request):
    if request.query_params.get('vista')=='previa':
        return Response({'detail':'La vista previa requiere acceso administrativo.'},status=403)
    try:
        with transaction.atomic():
            ConfiguracionLanding.objects.select_for_update().get(pk=1)
            return Response(obtener_landing())
    except ConfiguracionLanding.DoesNotExist:
        return Response({'detail':'Falta la configuración inicial.'},status=503)

@api_view(['GET'])
@authentication_classes([])
@permission_classes([AllowAny])
def documento_publico(request,id_documento):
    d=obtener_documento_publico(id_documento)
    return Response(d) if d else Response({'detail':'Documento vigente no encontrado.'},status=404)

@api_view(['GET','PUT'])
@authentication_classes([TokenUniBite])
@permission_classes([EsAdministrador])
def landing_admin(request):
    with transaction.atomic():
        cfg=ConfiguracionLanding.objects.select_for_update().get(pk=1)
        if request.method=='PUT':
            if request.data.get('revision') != cfg.revision_borrador:
                return Response({'detail':'El borrador cambió. Recarga antes de editar.'},status=409)
            entrada=ConfiguracionSerializer(data=request.data.get('contenido'))
            entrada.is_valid(raise_exception=True)
            d=entrada.validated_data
            ids={r['id'] for r in d['recomendaciones'] if r.get('id')}
            if RecomendacionesLanding.objects.count()+sum(not r.get('id') for r in d['recomendaciones'])>12:
                raise ValidationError('Máximo 12 recomendaciones registradas; reutiliza las existentes.')
            if not ids<=set(RecomendacionesLanding.objects.values_list('pk',flat=True)):
                raise ValidationError('Recomendación desconocida.')
            cfg.borrador_landing=d
            cfg.revision_borrador+=1
            cfg.save(update_fields=['borrador_landing','revision_borrador'])
        return Response(editor(cfg),headers={'Cache-Control':'no-store'})

@api_view(['POST'])
@authentication_classes([TokenUniBite])
@permission_classes([EsAdministrador])
def publicar_admin(request):
    with transaction.atomic():
        cfg=ConfiguracionLanding.objects.select_for_update().get(pk=1)
        if request.data.get('revision') != cfg.revision_borrador:
            return Response({'detail':'El borrador cambió. Recarga antes de publicar.'},status=409)
        publicar(cfg,request.user.usuario)
        return Response(editor(cfg))

@api_view(['POST'])
@authentication_classes([TokenUniBite])
@permission_classes([EsAdministrador])
def descartar_admin(request):
    with transaction.atomic():
        cfg=ConfiguracionLanding.objects.select_for_update().get(pk=1)
        if request.data.get('revision') != cfg.revision_borrador:
            return Response({'detail':'El borrador cambió. Recarga.'},status=409)
        cfg.borrador_landing=None
        cfg.revision_borrador+=1
        cfg.save(update_fields=['borrador_landing','revision_borrador'])
        return Response(editor(cfg))

@api_view(['GET'])
@authentication_classes([TokenUniBite])
@permission_classes([EsAdministrador])
def previa_admin(request):
    cfg=ConfiguracionLanding.objects.get(pk=1)
    return Response(obtener_landing(cfg.borrador_landing),headers={'Cache-Control':'no-store'})

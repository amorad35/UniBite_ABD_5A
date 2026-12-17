"""Endpoints de lectura pública. Sin autenticación ni escrituras."""
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import ConfiguracionLanding
from .services import obtener_landing, obtener_documento_publico


@api_view(['GET'])
@authentication_classes([])
@permission_classes([AllowAny])
def landing_publica(request):
    if request.query_params.get('vista') == 'previa':
        return Response({'detail': 'Vista previa administrativa aún no implementada.'}, status=400)
    try:
        respuesta = obtener_landing()
    except ConfiguracionLanding.DoesNotExist:
        return Response({'detail': 'Falta la configuración inicial de la landing.'}, status=503)
    return Response(respuesta)


@api_view(['GET'])
@authentication_classes([])
@permission_classes([AllowAny])
def documento_publico(request, id_documento):
    documento = obtener_documento_publico(id_documento)
    if documento is None:
        return Response({'detail': 'Documento vigente no encontrado.'}, status=404)
    return Response(documento)


from django.db import transaction
from django.utils import timezone
from apps.usuarios.authentication import TokenUniBite
from apps.usuarios.permissions import EsAdministrador
from .serializers import ConfiguracionSerializer


@api_view(['GET', 'PUT'])
@authentication_classes([TokenUniBite])
@permission_classes([EsAdministrador])
def landing_admin(request):
    try:
        with transaction.atomic():
            consulta = ConfiguracionLanding.objects
            if request.method == 'PUT':
                consulta = consulta.select_for_update()
            cfg = consulta.get(pk=1)
            if request.method == 'PUT':
                entrada = ConfiguracionSerializer(data=request.data)
                entrada.is_valid(raise_exception=True)
                for campo, valor in entrada.validated_data.items():
                    setattr(cfg, campo, valor)
                cfg.id_usuario_id = request.user.usuario.pk
                cfg.fecha_actualizacion = timezone.now()
                cfg.save(update_fields=[*entrada.validated_data, 'id_usuario', 'fecha_actualizacion'])
            respuesta = dict(ConfiguracionSerializer(cfg).data)
            respuesta['fecha_actualizacion'] = cfg.fecha_actualizacion
            return Response(respuesta)
    except ConfiguracionLanding.DoesNotExist:
        return Response({'detail': 'Falta la configuración inicial.'}, status=503)

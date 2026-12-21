from smtplib import SMTPException
from django.db import IntegrityError
from rest_framework import serializers
from rest_framework.decorators import api_view,authentication_classes,permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from apps.usuarios.authentication import TokenUniBite
from apps.usuarios.permissions import EsAdministrador
from apps.pedidos.permissions import exigir_permiso
from .models import SolicitudesNegocio
from . import services

@api_view(['GET','POST'])
@authentication_classes([TokenUniBite])
@permission_classes([IsAuthenticated])
def solicitud(request):
    u=request.user.usuario
    if request.method=='GET':
        return Response(services.propio(u))
    s=services.SolicitudEntrada(data=request.data)
    s.is_valid(raise_exception=True)
    try:
        return Response(services.solicitar(u.pk,s.validated_data),status=201)
    except IntegrityError:
        return Response({'detail':'Datos no disponibles o solicitud ya existente.'},status=400)

@api_view(['POST'])
@authentication_classes([TokenUniBite])
@permission_classes([IsAuthenticated])
def correo(request):
    c=serializers.EmailField(max_length=254).run_validation(request.data.get('correo')).lower()
    try:
        services.enviar_codigo(request.user.usuario.pk,c)
    except (OSError,SMTPException):
        return Response({'detail':'No se pudo enviar el correo.'},status=503)
    return Response({'mensaje':'Código enviado. Revisa tu correo institucional.'})

@api_view(['POST'])
@authentication_classes([TokenUniBite])
@permission_classes([IsAuthenticated])
def verificar(request):
    c=serializers.RegexField(r'^[0-9]{6}$').run_validation(request.data.get('codigo'))
    try:
        ok=services.verificar_codigo(request.user.usuario.pk,c)
    except IntegrityError:
        ok=False
    return Response({'verificado':True}) if ok else Response({'detail':'Código incorrecto, vencido o no disponible.'},status=400)

@api_view(['GET'])
@authentication_classes([TokenUniBite])
@permission_classes([EsAdministrador])
def solicitudes(request):
    exigir_permiso(request.user,'Administrador','APROBAR_NEGOCIO')
    qs=SolicitudesNegocio.objects.select_related('id_negocio__id_usuario__id_persona').order_by('-pk')
    return Response({'resultados':[services.resumen(s,True) for s in qs[:100]]})

@api_view(['POST'])
@authentication_classes([TokenUniBite])
@permission_classes([EsAdministrador])
def resolver(request,sid):
    exigir_permiso(request.user,'Administrador','APROBAR_NEGOCIO')
    decision=serializers.ChoiceField(choices=['aprobar','rechazar']).run_validation(request.data.get('decision'))
    observacion=serializers.CharField(max_length=1000,allow_blank=True).run_validation(request.data.get('observacion',''))
    if decision=='rechazar' and not observacion:
        raise serializers.ValidationError('Indica el motivo del rechazo.')
    try:
        return Response(services.resolver(request.user.usuario,sid,decision,observacion))
    except IntegrityError:
        return Response({'detail':'La solicitud no cumple las restricciones de la base.'},status=400)

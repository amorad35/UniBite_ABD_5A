"""Registro y recuperación para la estructura V3.1 de UniBite."""
import secrets
from datetime import timedelta
from smtplib import SMTPException

from django.contrib.auth.hashers import check_password, make_password
from django.contrib.auth.password_validation import validate_password
from django.core import signing
from django.core.exceptions import ValidationError as PasswordError
from django.core.mail import send_mail
from django.db import connection, transaction, IntegrityError
from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import api_view, authentication_classes, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.legal.models import RegistrosLegales
from .authentication import emitir_token, huella
from .models import (Usuarios, Personas, TiposPersona, Carreras, Facultades,
                     TiposVerificacion, CodigosVerificacion)
from .views import LimiteAcceso

REGISTRO = 'Registro'
RECUPERAR = 'Recuperación de contraseña'
SALT = 'unibite.registro.pendiente'


def documentos():
    with connection.cursor() as cur:
        cur.execute("""SELECT id_documento_legal, tipo_documento_legal,
            titulo_documento_legal, version_documento_legal
            FROM unibite.vw_documentos_legales_vigentes""")
        return [dict(zip([c[0] for c in cur.description], row)) for row in cur.fetchall()]


@api_view(['GET'])
@authentication_classes([])
@permission_classes([AllowAny])
def opciones(request):
    return Response({
        'tipos_persona': list(TiposPersona.objects.filter(estado_tipo_persona=True)
                              .values('id_tipo_persona', 'nombre_tipo_persona')),
        'facultades': list(Facultades.objects.filter(estado_facultad=True)
                           .values('id_facultad', 'nombre_facultad')),
        'carreras': list(Carreras.objects.filter(estado_carrera=True, id_facultad__estado_facultad=True)
                         .values('id_carrera', 'id_facultad', 'nombre_carrera')),
        'documentos': documentos(),
    })


def clave(valor):
    try:
        validate_password(valor)
    except PasswordError as exc:
        raise serializers.ValidationError(exc.messages) from exc


class Registro(serializers.Serializer):
    correo = serializers.EmailField(max_length=254)
    contrasena = serializers.CharField(trim_whitespace=False, max_length=256, validators=[clave])
    nombres = serializers.CharField(max_length=100)
    apellidos = serializers.CharField(max_length=100)
    telefono = serializers.CharField(max_length=20, allow_null=True, required=False)
    id_tipo_persona = serializers.PrimaryKeyRelatedField(queryset=TiposPersona.objects.filter(estado_tipo_persona=True))
    id_facultad = serializers.IntegerField(allow_null=True, required=False)
    id_carrera = serializers.PrimaryKeyRelatedField(
        queryset=Carreras.objects.filter(estado_carrera=True, id_facultad__estado_facultad=True),
        allow_null=True, required=False)
    documentos_aceptados = serializers.ListField(child=serializers.IntegerField(), default=list)

    def validate(self, data):
        estudiante = data['id_tipo_persona'].nombre_tipo_persona == 'Estudiante'
        carrera = data.get('id_carrera')
        if estudiante and (not carrera or carrera.id_facultad_id != data.get('id_facultad')):
            raise serializers.ValidationError('Selecciona una carrera válida de la facultad.')
        if not estudiante and (carrera or data.get('id_facultad')):
            raise serializers.ValidationError('La carrera corresponde al registro de estudiantes.')
        return data


def enviar(usuario, motivo):
    tipo = TiposVerificacion.objects.get(nombre_tipo_verificacion=motivo, estado_tipo_verificacion=True)
    activos = CodigosVerificacion.objects.filter(id_usuario=usuario, id_tipo_verificacion=tipo,
                                                 estado_codigo_verificacion=True)
    ahora = timezone.now()
    if activos.filter(fecha_generacion_codigo_verificacion__gt=ahora-timedelta(seconds=60)).exists():
        return
    activos.update(estado_codigo_verificacion=False)
    codigo = f'{secrets.randbelow(1000000):06d}'
    minutos = tipo.vigencia_minutos_tipo_verificacion
    CodigosVerificacion.objects.create(
        id_usuario=usuario, id_tipo_verificacion=tipo,
        correo_codigo_verificacion=usuario.correo_principal_usuario,
        hash_codigo_verificacion=make_password(codigo),
        fecha_generacion_codigo_verificacion=ahora,
        fecha_expiracion_codigo_verificacion=ahora+timedelta(minutes=minutos))
    if not send_mail('UniBite - '+motivo, f'Código: {codigo}. Vigencia: {minutos} minutos.',
                     None, [usuario.correo_principal_usuario]):
        raise OSError('Envío fallido')


def pendiente(u):
    return signing.dumps([u.pk, huella(u)], salt=SALT)


def registrar(datos):
    entrada = Registro(data=datos)
    entrada.is_valid(raise_exception=True)
    d = entrada.validated_data
    correo = d['correo'].lower()
    u = Usuarios.objects.select_for_update().filter(correo_principal_usuario=correo).first()
    if u:
        if not u.estado_usuario or u.correo_principal_verificado_usuario or not check_password(
                d['contrasena'], u.contrasena_hash_usuario):
            return Response({'detail': 'Correo no disponible.'}, status=400)
    else:
        docs = documentos()
        aceptados = set(d['documentos_aceptados'])
        if not aceptados.issubset({x['id_documento_legal'] for x in docs}) or any(
                x['tipo_documento_legal']=='terminos_condiciones' and x['id_documento_legal'] not in aceptados
                for x in docs):
            return Response({'detail': 'Revisa los términos vigentes.'}, status=400)
        persona = Personas.objects.create(id_tipo_persona=d['id_tipo_persona'], id_carrera=d.get('id_carrera'),
            nombres_persona=d['nombres'], apellidos_persona=d['apellidos'], telefono_persona=d.get('telefono'))
        u = Usuarios.objects.create(id_persona=persona, correo_principal_usuario=correo,
                                    contrasena_hash_usuario=make_password(d['contrasena']))
        for doc in docs:
            pk = doc['id_documento_legal']
            if doc['tipo_documento_legal']=='politica_privacidad' or pk in aceptados:
                RegistrosLegales.objects.create(id_usuario=u, id_documento_legal_id=pk,
                    accion_registro_legal='informado' if doc['tipo_documento_legal']=='politica_privacidad' else 'aceptado')
    enviar(u, REGISTRO)
    return Response({'pendiente': pendiente(u)}, status=201)


def procesar(datos, accion):
    if accion == 'registro':
        return registrar(datos)
    registro = accion in ('verificar-correo', 'reenviar-codigo')
    usuarios = Usuarios.objects.select_for_update().filter(estado_usuario=True,
                                                           correo_principal_verificado_usuario=not registro)
    if registro:
        uid, firma = signing.loads(serializers.CharField(max_length=512).run_validation(datos.get('pendiente')),
                                   salt=SALT, max_age=1800)
        u = usuarios.filter(pk=uid).first()
        if not u or firma != huella(u):
            raise signing.BadSignature()
        if accion == 'reenviar-codigo':
            enviar(u, REGISTRO)
            return Response({'mensaje': 'Revisa el correo. Espera un minuto entre envíos.'})
    else:
        correo = serializers.EmailField(max_length=254).run_validation(datos.get('correo')).lower()
        u = usuarios.filter(correo_principal_usuario=correo).first()
        if accion == 'solicitar':
            if u:
                enviar(u, RECUPERAR)
            return Response({'mensaje': 'Si la cuenta está habilitada, recibirás un código.'})
    error = Response({'detail': 'Código incorrecto, vencido o utilizado.'}, status=400)
    if not u:
        return error
    codigo = serializers.RegexField(r'^[0-9]{6}$').run_validation(datos.get('codigo'))
    c = CodigosVerificacion.objects.select_for_update().filter(
        id_usuario=u, correo_codigo_verificacion=u.correo_principal_usuario,
        id_tipo_verificacion__nombre_tipo_verificacion=REGISTRO if registro else RECUPERAR,
        estado_codigo_verificacion=True, fecha_consumo_codigo_verificacion__isnull=True
    ).order_by('-pk').first()
    if not c or c.fecha_expiracion_codigo_verificacion <= timezone.now():
        return error
    if not check_password(codigo, c.hash_codigo_verificacion):
        c.intentos_codigo_verificacion += 1
        if c.intentos_codigo_verificacion >= c.id_tipo_verificacion.maximo_intentos_tipo_verificacion:
            c.estado_codigo_verificacion = False
        c.save()
        return error
    if accion == 'restablecer':
        nueva = serializers.CharField(max_length=256, trim_whitespace=False, validators=[clave]).run_validation(datos.get('nueva'))
        u.contrasena_hash_usuario = make_password(nueva)
    ahora = timezone.now()
    if ahora >= c.fecha_expiracion_codigo_verificacion:
        return error
    c.fecha_validacion_codigo_verificacion = ahora
    if accion == 'verificar':
        c.save()
        return Response({'verificado': True})
    c.fecha_consumo_codigo_verificacion = ahora
    c.estado_codigo_verificacion = False
    c.save()
    if registro:
        u.correo_principal_verificado_usuario = True
        u.save(update_fields=['correo_principal_verificado_usuario'])
        return Response({'token': emitir_token(u)})
    u.save(update_fields=['contrasena_hash_usuario'])
    return Response({'mensaje': 'Contraseña actualizada.'})


@api_view(['POST'])
@authentication_classes([])
@permission_classes([AllowAny])
@throttle_classes([LimiteAcceso])
def cuenta(request, accion):
    if not isinstance(request.data, dict):
        return Response({'detail': 'Formato incorrecto.'}, status=400)
    try:
        with transaction.atomic():
            return procesar(request.data, accion)
    except signing.BadSignature:
        return Response({'detail': 'Repite el registro con tu correo y contraseña original.'}, status=400)
    except IntegrityError:
        return Response({'detail': 'Revisa los datos o el correo registrado.'}, status=400)
    except (OSError, SMTPException):
        return Response({'detail': 'No se pudo enviar el correo.'}, status=503)

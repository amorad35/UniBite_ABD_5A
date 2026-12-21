"""Solicitud de negocio: los permisos se conceden solo después de aprobación."""
import os
import secrets
from datetime import timedelta
from django.contrib.auth.hashers import make_password, check_password
from django.core.mail import send_mail
from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework import serializers
from rest_framework.exceptions import ValidationError, PermissionDenied, NotFound
from apps.usuarios.models import Usuarios, Roles, UsuariosRoles, TiposVerificacion, CodigosVerificacion
from apps.notificaciones.models import Notificaciones
from apps.auditoria.models import Auditoria, TiposAccionAuditoria
from .models import Negocios, EstadosNegocio, SolicitudesNegocio

TIPO = 'Correo institucional'

def estado(nombre):
    return EstadosNegocio.objects.get(nombre_estado_negocio=nombre, estado_estado_negocio=True)

def dominios():
    return {d.strip().lower() for d in os.getenv('UNIBITE_DOMINIOS_INSTITUCIONALES','uteq.edu.ec').split(',') if d.strip()}

def usuario_bloqueado(uid):
    return Usuarios.objects.select_for_update().get(pk=uid, estado_usuario=True, correo_principal_verificado_usuario=True)

def disponible(u, correo):
    return not Usuarios.objects.exclude(pk=u.pk).filter(Q(correo_principal_usuario__iexact=correo)|Q(correo_institucional_usuario__iexact=correo)).exists()

@transaction.atomic
def enviar_codigo(uid, correo):
    u = usuario_bloqueado(uid)
    if u.correo_institucional_verificado_usuario:
        raise ValidationError('Ya tienes un correo institucional verificado.')
    if correo.rsplit('@',1)[-1] not in dominios() or not disponible(u,correo):
        raise ValidationError('Correo institucional no permitido o no disponible.')
    tipo = TiposVerificacion.objects.get(nombre_tipo_verificacion=TIPO, estado_tipo_verificacion=True)
    ahora = timezone.now()
    codigos = CodigosVerificacion.objects.filter(id_usuario=u,id_tipo_verificacion=tipo)
    if codigos.filter(fecha_generacion_codigo_verificacion__gt=ahora-timedelta(seconds=60)).exists():
        raise ValidationError('Espera un minuto entre envíos.')
    codigos.filter(estado_codigo_verificacion=True).update(estado_codigo_verificacion=False)
    codigo = f'{secrets.randbelow(1000000):06d}'
    CodigosVerificacion.objects.create(id_usuario=u,id_tipo_verificacion=tipo,correo_codigo_verificacion=correo,
        hash_codigo_verificacion=make_password(codigo),fecha_generacion_codigo_verificacion=ahora,
        fecha_expiracion_codigo_verificacion=ahora+timedelta(minutes=tipo.vigencia_minutos_tipo_verificacion))
    if not send_mail('UniBite - Correo institucional',f'Código: {codigo}. No lo compartas.',None,[correo]):
        raise OSError('No se pudo enviar el código')

@transaction.atomic
def verificar_codigo(uid,codigo):
    u=usuario_bloqueado(uid)
    c=CodigosVerificacion.objects.select_for_update().filter(id_usuario=u,id_tipo_verificacion__nombre_tipo_verificacion=TIPO,
        estado_codigo_verificacion=True,fecha_consumo_codigo_verificacion__isnull=True).order_by('-pk').first()
    ahora=timezone.now()
    if u.correo_institucional_verificado_usuario or not c or c.fecha_expiracion_codigo_verificacion<=ahora:
        return False
    if not check_password(codigo,c.hash_codigo_verificacion):
        c.intentos_codigo_verificacion+=1
        c.estado_codigo_verificacion=c.intentos_codigo_verificacion<c.id_tipo_verificacion.maximo_intentos_tipo_verificacion
        c.save()
        return False
    correo=c.correo_codigo_verificacion
    if correo.rsplit('@',1)[-1] not in dominios() or not disponible(u,correo):
        return False
    u.correo_institucional_usuario=correo
    u.save(update_fields=['correo_institucional_usuario'])  # El trigger invalida al cambiar la dirección.
    u.correo_institucional_verificado_usuario=True
    u.save(update_fields=['correo_institucional_verificado_usuario'])
    c.fecha_validacion_codigo_verificacion=c.fecha_consumo_codigo_verificacion=ahora
    c.estado_codigo_verificacion=False
    c.save()
    return True

class SolicitudEntrada(serializers.Serializer):
    nombre = serializers.CharField(max_length=100)
    descripcion = serializers.CharField(max_length=2000)
    telefono = serializers.CharField(max_length=20)
    cedula = serializers.RegexField(r'^[0-9]{10}$')

def resumen(s, administrativo=False):
    n=s.id_negocio
    d={'id_solicitud_negocio':s.pk,'nombre':n.nombre_negocio,'descripcion':n.descripcion_negocio,
       'telefono':n.telefono_negocio,'estado':s.estado_solicitud_negocio,'observacion':s.observacion_solicitud_negocio,
       'fecha':s.fecha_envio_solicitud_negocio,'resolucion':s.fecha_resolucion_solicitud_negocio}
    if administrativo:
        u=n.id_usuario
        d.update(solicitante=u.id_persona.nombres_persona+' '+u.id_persona.apellidos_persona,
                 correo_institucional=u.correo_institucional_usuario)
    return d

def propio(u):
    n=Negocios.objects.filter(id_usuario=u).first()
    s=SolicitudesNegocio.objects.filter(id_negocio=n).order_by('-pk').first() if n else None
    return {'correo_institucional':u.correo_institucional_usuario,'verificado':u.correo_institucional_verificado_usuario,
            'dominios':sorted(dominios()),'negocio':n.id_estado_negocio.nombre_estado_negocio if n else None,
            'solicitud':resumen(s) if s else None}

@transaction.atomic
def solicitar(uid,d):
    u=usuario_bloqueado(uid)
    if not u.correo_institucional_verificado_usuario:
        raise ValidationError('Verifica primero tu correo institucional.')
    n=Negocios.objects.select_for_update().filter(id_usuario=u).first()
    if n and n.id_estado_negocio.nombre_estado_negocio not in ('Borrador','Rechazado'):
        raise ValidationError('Ya existe un negocio activo o en revisión.')
    persona=u.id_persona
    persona.cedula_persona=d['cedula']
    persona.save(update_fields=['cedula_persona'])
    if not n:
        n=Negocios(id_usuario=u)
    n.nombre_negocio=d['nombre']; n.descripcion_negocio=d['descripcion']; n.telefono_negocio=d['telefono']
    n.id_estado_negocio=estado('Pendiente')
    n.save()
    s=SolicitudesNegocio.objects.filter(id_negocio=n,estado_solicitud_negocio='borrador').first()
    if not s:
        s=SolicitudesNegocio(id_negocio=n)
    ahora=timezone.now()
    if not s.pk:
        s.fecha_creacion_solicitud_negocio=ahora
    s.estado_solicitud_negocio='pendiente'
    s.fecha_envio_solicitud_negocio=ahora
    s.datos_solicitud_negocio={k:d[k] for k in ('nombre','descripcion','telefono')}
    s.save()
    admins=Usuarios.objects.filter(usuariosroles__id_rol__nombre_rol='Administrador',
        usuariosroles__id_rol__estado_rol=True,usuariosroles__estado_usuario_rol=True,estado_usuario=True,
        correo_principal_verificado_usuario=True).exclude(pk=uid).distinct()
    Notificaciones.objects.bulk_create([Notificaciones(id_usuario=a,id_solicitud_negocio=s,
        titulo_notificacion='Solicitud de negocio',mensaje_notificacion='Hay una nueva solicitud por revisar.') for a in admins])
    return resumen(s)

@transaction.atomic
def resolver(actor,sid,decision,observacion):
    ref=SolicitudesNegocio.objects.filter(pk=sid).values_list('id_negocio__id_usuario_id','id_negocio_id').first()
    if not ref:
        raise NotFound('Solicitud no encontrada.')
    if actor.pk==ref[0]:
        raise PermissionDenied('No puedes resolver tu propia solicitud.')
    u=usuario_bloqueado(ref[0])
    n=Negocios.objects.select_for_update().get(pk=ref[1])
    s=SolicitudesNegocio.objects.select_for_update().get(pk=sid)
    if s.estado_solicitud_negocio!='pendiente' or n.id_estado_negocio.nombre_estado_negocio!='Pendiente':
        raise ValidationError('La solicitud ya fue resuelta.')
    aprobada=decision=='aprobar'
    n.id_estado_negocio=estado('Aprobado' if aprobada else 'Rechazado')
    n.save(update_fields=['id_estado_negocio'])
    s.id_usuario_administrador=actor
    s.estado_solicitud_negocio='aprobada' if aprobada else 'rechazada'
    s.observacion_solicitud_negocio=observacion
    s.fecha_resolucion_solicitud_negocio=timezone.now()
    s.save()
    if aprobada:
        rol=Roles.objects.get(nombre_rol='Emprendedor',estado_rol=True)
        UsuariosRoles.objects.update_or_create(id_usuario=u,id_rol=rol,defaults={'estado_usuario_rol':True})
    Notificaciones.objects.create(id_usuario=u,id_solicitud_negocio=s,
        titulo_notificacion='Solicitud '+s.estado_solicitud_negocio,mensaje_notificacion=observacion or 'Consulta el estado de tu emprendimiento.')
    Auditoria.objects.create(id_usuario=actor,id_tipo_accion_auditoria=TiposAccionAuditoria.objects.get(
        codigo_tipo_accion_auditoria='APROBAR_NEGOCIO' if aprobada else 'RECHAZAR_NEGOCIO'),
        tabla_auditoria='solicitudes_negocio',registro_auditoria={'id_solicitud_negocio':s.pk},
        datos_nuevos_auditoria={'estado':s.estado_solicitud_negocio},origen_auditoria='usuario')
    return resumen(s,True)

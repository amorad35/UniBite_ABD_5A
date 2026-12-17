"""Autenticación de cuentas existentes de UniBite."""
from django.contrib.auth.hashers import check_password
from .models import Usuarios, UsuariosRoles


def roles_activos(usuario):
    return list(UsuariosRoles.objects.filter(
        id_usuario=usuario, estado_usuario_rol=True,
        id_rol__estado_rol=True,
    ).values_list('id_rol__nombre_rol', flat=True).order_by('id_rol__nombre_rol'))


def validar_acceso(correo, contrasena):
    usuario = Usuarios.objects.select_related('id_persona').filter(
        correo_principal_usuario__iexact=correo.strip(), estado_usuario=True,
        correo_principal_verificado_usuario=True,
    ).first()
    if usuario is None or not check_password(contrasena, usuario.contrasena_hash_usuario):
        return None
    return usuario


def datos_usuario(usuario):
    from apps.emprendimientos.models import Negocios
    persona = usuario.id_persona
    negocio = Negocios.objects.filter(id_usuario=usuario).select_related('id_estado_negocio').first()
    return {
        'id_usuario': usuario.pk,
        'nombres': persona.nombres_persona,
        'apellidos': persona.apellidos_persona,
        'correo': usuario.correo_principal_usuario,
        'correo_verificado': usuario.correo_principal_verificado_usuario,
        'roles': roles_activos(usuario),
        # Contrato mínimo de navegación; módulos aún no integrados.
        'negocio': ({'id_negocio': negocio.pk, 'nombre': negocio.nombre_negocio,
                     'estado': negocio.id_estado_negocio.nombre_estado_negocio} if negocio else None),
        'notificaciones': [],
    }

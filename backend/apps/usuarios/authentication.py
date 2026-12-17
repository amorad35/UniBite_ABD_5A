"""Tokens firmados de corta duración para el entorno local."""
from dataclasses import dataclass
from django.core import signing
from django.utils.crypto import salted_hmac, constant_time_compare
from rest_framework.authentication import BaseAuthentication, get_authorization_header
from rest_framework.exceptions import AuthenticationFailed
from .models import Usuarios
from .services import roles_activos

SALT = 'unibite.auth.v1'
MAX_AGE = 3600


def huella(usuario):
    return salted_hmac('unibite.auth.password.v1', usuario.contrasena_hash_usuario,
                       algorithm='sha256').hexdigest()


def emitir_token(usuario):
    return signing.dumps({'uid': usuario.pk, 'h': huella(usuario)}, salt=SALT)


@dataclass
class Identidad:
    usuario: Usuarios
    roles: list
    is_authenticated: bool = True


class TokenUniBite(BaseAuthentication):
    def authenticate_header(self, request):
        return 'Bearer'

    def authenticate(self, request):
        partes = get_authorization_header(request).split()
        if not partes:
            return None
        if len(partes) != 2 or partes[0].lower() != b'bearer':
            raise AuthenticationFailed('Token no válido.')
        try:
            datos = signing.loads(partes[1].decode('ascii'), salt=SALT, max_age=MAX_AGE)
            uid = int(datos['uid'])
            firma = datos['h']
            if not isinstance(firma, str):
                raise ValueError
        except (signing.BadSignature, UnicodeError, KeyError, TypeError, ValueError):
            raise AuthenticationFailed('Sesión inválida o caducada. Inicia sesión nuevamente.')
        usuario = Usuarios.objects.select_related('id_persona').filter(
            pk=uid, estado_usuario=True, correo_principal_verificado_usuario=True,
        ).first()
        if usuario is None or not constant_time_compare(firma, huella(usuario)):
            raise AuthenticationFailed('Sesión inválida o caducada.')
        return Identidad(usuario, roles_activos(usuario)), None

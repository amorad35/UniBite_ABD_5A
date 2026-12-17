"""Habilita únicamente la cuenta ficticia de administrador existente, sin migrar."""
import os
import sys
from pathlib import Path
from getpass import getpass

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'backend'))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
import django
django.setup()
from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.db import transaction
from apps.usuarios.models import Usuarios
from apps.usuarios.services import roles_activos

CORREO = 'unibite.demo6@example.invalid'
if not settings.DEBUG or settings.DATABASES['default']['HOST'] not in ('127.0.0.1', 'localhost', '::1'):
    raise SystemExit('Este script solo está permitido en desarrollo local.')
usuario = Usuarios.objects.filter(correo_principal_usuario__iexact=CORREO,
    estado_usuario=True, correo_principal_verificado_usuario=True).first()
if usuario is None or 'Administrador' not in roles_activos(usuario):
    raise SystemExit('No se encontró la cuenta demo de administrador activa.')
print('Cuenta ficticia:', CORREO)
clave = getpass('Elige una contraseña de desarrollo (mínimo 12 caracteres): ')
if len(clave) < 12 or len(clave) > 256 or not clave.strip():
    raise SystemExit('Contraseña no válida.')
if clave != getpass('Repite la contraseña: '):
    raise SystemExit('Las contraseñas no coinciden.')
with transaction.atomic():
    Usuarios.objects.filter(pk=usuario.pk).update(contrasena_hash_usuario=make_password(clave))
print('Cuenta ficticia habilitada. No se crearon tablas ni migraciones.')

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from apps.usuarios.models import Usuarios, Roles, UsuariosRoles

class Command(BaseCommand):
    help='Concede el rol administrador a una cuenta local ya registrada y verificada.'
    def add_arguments(self, parser):
        parser.add_argument('--correo',required=True)
        parser.add_argument('--confirmar',action='store_true')
    @transaction.atomic
    def handle(self,*args,**options):
        if not options['confirmar']:
            raise CommandError('Confirma explícitamente con --confirmar en tu BD local.')
        usuario=Usuarios.objects.select_for_update().filter(correo_principal_usuario__iexact=options['correo'],
            estado_usuario=True,correo_principal_verificado_usuario=True).first()
        if not usuario:
            raise CommandError('Cuenta activa y verificada no encontrada.')
        rol=Roles.objects.get(nombre_rol='Administrador',estado_rol=True)
        UsuariosRoles.objects.update_or_create(id_usuario=usuario,id_rol=rol,defaults={'estado_usuario_rol':True})
        self.stdout.write(self.style.SUCCESS('Rol administrador habilitado. Accede con tu cuenta habitual.'))

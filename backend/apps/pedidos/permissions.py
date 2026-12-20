from rest_framework.permissions import BasePermission
from rest_framework.exceptions import PermissionDenied
from apps.usuarios.models import RolesPermisos, UsuariosRoles
from apps.productos.services import negocio_aprobado


def exigir_permiso(identidad, rol, codigo):
    if rol not in identidad.roles:
        raise PermissionDenied('No tienes el rol requerido.')
    roles = UsuariosRoles.objects.filter(id_usuario=identidad.usuario, estado_usuario_rol=True,
        id_rol__nombre_rol=rol, id_rol__estado_rol=True).values_list('id_rol_id', flat=True)
    if not RolesPermisos.objects.filter(id_rol_id__in=roles, estado_rol_permiso=True,
            id_permiso__estado_permiso=True, id_permiso__codigo_permiso=codigo).exists():
        raise PermissionDenied('No tienes permiso para esta operación.')
    if rol == 'Emprendedor':
        negocio_aprobado(identidad.usuario)


class PuedeComprar(BasePermission):
    def has_permission(self, request, view):
        exigir_permiso(request.user, 'Comprador', 'CREAR_PEDIDO')
        return True


class PuedeGestionarPedidos(BasePermission):
    def has_permission(self, request, view):
        exigir_permiso(request.user, 'Emprendedor', 'GESTIONAR_PEDIDO')
        return True

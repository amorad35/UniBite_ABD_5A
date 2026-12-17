from rest_framework.permissions import BasePermission
from apps.usuarios.models import UsuariosRoles, RolesPermisos

class PuedeRegistrarProducto(BasePermission):
    message = 'Se requiere un emprendimiento autorizado y permiso de creación de productos.'
    codigo = 'CREAR_PRODUCTO'

    def has_permission(self, request, view):
        identidad = request.user
        if not identidad or not identidad.is_authenticated or 'Emprendedor' not in identidad.roles:
            return False
        roles = UsuariosRoles.objects.filter(id_usuario=identidad.usuario, estado_usuario_rol=True,
            id_rol__estado_rol=True, id_rol__nombre_rol='Emprendedor').values_list('id_rol_id', flat=True)
        return RolesPermisos.objects.filter(id_rol_id__in=roles, estado_rol_permiso=True,
            id_permiso__estado_permiso=True, id_permiso__codigo_permiso=self.codigo).exists()


class PuedeEditarProducto(PuedeRegistrarProducto):
    message = 'Se requiere permiso EDITAR_PRODUCTO.'
    codigo = 'EDITAR_PRODUCTO'

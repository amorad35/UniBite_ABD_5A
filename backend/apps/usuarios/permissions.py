from rest_framework.permissions import BasePermission


class EsAdministrador(BasePermission):
    message = 'Esta operación requiere el rol Administrador activo.'

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated
                    and 'Administrador' in getattr(request.user, 'roles', []))

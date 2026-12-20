from rest_framework.decorators import api_view,authentication_classes,permission_classes
from rest_framework.response import Response
from apps.usuarios.authentication import TokenUniBite
from apps.usuarios.permissions import EsAdministrador
from apps.pedidos.permissions import exigir_permiso
from .models import Auditoria

@api_view(['GET'])
@authentication_classes([TokenUniBite])
@permission_classes([EsAdministrador])
def historial(request):
    exigir_permiso(request.user,'Administrador','CONSULTAR_AUDITORIA')
    # No retornar snapshots, credenciales ni datos personales.
    return Response({'resultados':list(Auditoria.objects.order_by('-pk').values('id_auditoria','fecha_auditoria',
        'tabla_auditoria','origen_auditoria','id_tipo_accion_auditoria__nombre_tipo_accion_auditoria')[:100])})

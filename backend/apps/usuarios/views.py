from rest_framework.decorators import api_view, authentication_classes, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from .authentication import TokenUniBite, emitir_token
from .serializers import AccesoSerializer
from .services import validar_acceso, datos_usuario


class LimiteAcceso(AnonRateThrottle):
    rate = '15/min'


@api_view(['POST'])
@authentication_classes([])
@permission_classes([AllowAny])
@throttle_classes([LimiteAcceso])
def acceso(request):
    entrada = AccesoSerializer(data=request.data)
    entrada.is_valid(raise_exception=True)
    usuario = validar_acceso(**entrada.validated_data)
    if usuario is None:
        return Response({'detail': 'Credenciales incorrectas o cuenta no habilitada.'}, status=401)
    return Response({'token': emitir_token(usuario), 'usuario': datos_usuario(usuario)})


@api_view(['GET'])
@authentication_classes([TokenUniBite])
@permission_classes([IsAuthenticated])
def yo(request):
    return Response(datos_usuario(request.user.usuario))

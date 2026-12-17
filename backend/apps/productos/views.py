from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.response import Response
from apps.usuarios.authentication import TokenUniBite
from .permissions import PuedeRegistrarProducto, PuedeEditarProducto
from .fotos import validar_fotos, actualizar_fotos, registrar_con_fotos
from .serializers import ProductoEntrada
from .services import listar_productos, registrar_producto


@api_view(['GET', 'POST'])
@authentication_classes([TokenUniBite])
@permission_classes([PuedeRegistrarProducto])
def productos(request):
    if request.method == 'GET':
        return Response(listar_productos(request.user.usuario))
    entrada = ProductoEntrada(data=request.data)
    entrada.is_valid(raise_exception=True)
    fotos = validar_fotos(request.FILES)
    if fotos:
        return Response(registrar_con_fotos(request.user.usuario, entrada.validated_data, fotos), status=201)
    return Response(registrar_producto(request.user.usuario, entrada.validated_data), status=201)


@api_view(['POST'])
@authentication_classes([TokenUniBite])
@permission_classes([PuedeEditarProducto])
def imagenes(request, id_producto):
    if not 1 <= id_producto <= 9223372036854775807:
        return Response({'detail': 'Producto inválido.'}, status=400)
    fotos = validar_fotos(request.FILES, obligatoria=True)
    return Response(actualizar_fotos(request.user.usuario, id_producto, fotos))

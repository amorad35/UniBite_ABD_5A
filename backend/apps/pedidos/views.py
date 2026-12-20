from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from apps.usuarios.authentication import TokenUniBite
from .permissions import PuedeComprar, PuedeGestionarPedidos
from .serializers import PedidoEntrada, FiltroPedidos
from .services import crear_pedido, consultar_pedido, detalle, listado


@api_view(['GET','POST'])
@authentication_classes([TokenUniBite])
@permission_classes([IsAuthenticated, PuedeComprar])
def comprador(request):
    if request.method == 'POST':
        entrada = PedidoEntrada(data=request.data)
        entrada.is_valid(raise_exception=True)
        return Response(crear_pedido(request.user.usuario,entrada.validated_data), status=201)
    filtro = FiltroPedidos(data=request.query_params)
    filtro.is_valid(raise_exception=True)
    return Response(listado(request.user.usuario,False,filtro.validated_data['pagina']))


@api_view(['GET'])
@authentication_classes([TokenUniBite])
@permission_classes([IsAuthenticated, PuedeComprar])
def detalle_comprador(request,id_pedido):
    return Response(detalle(consultar_pedido(request.user.usuario,id_pedido)))


@api_view(['GET'])
@authentication_classes([TokenUniBite])
@permission_classes([IsAuthenticated, PuedeGestionarPedidos])
def vendedor(request):
    filtro = FiltroPedidos(data=request.query_params)
    filtro.is_valid(raise_exception=True)
    return Response(listado(request.user.usuario,True,filtro.validated_data['pagina']))


@api_view(['GET'])
@authentication_classes([TokenUniBite])
@permission_classes([IsAuthenticated, PuedeGestionarPedidos])
def detalle_vendedor(request,id_pedido):
    return Response(detalle(consultar_pedido(request.user.usuario,id_pedido,True), True))


@api_view(['POST'])
@authentication_classes([TokenUniBite])
@permission_classes([IsAuthenticated, PuedeComprar])
def accion_comprador(request,id_pedido):
    from .serializers import AccionComprador
    from .services import realizar_accion
    from .permissions import exigir_permiso
    entrada = AccionComprador(data=request.data)
    entrada.is_valid(raise_exception=True)
    if entrada.validated_data['accion']=='cancelar':
        exigir_permiso(request.user,'Comprador','CANCELAR_PEDIDO')
    return Response(realizar_accion(request.user.usuario,id_pedido,entrada.validated_data))


@api_view(['POST'])
@authentication_classes([TokenUniBite])
@permission_classes([IsAuthenticated, PuedeGestionarPedidos])
def accion_vendedor(request,id_pedido):
    from .serializers import AccionVendedor
    from .services import realizar_accion
    entrada = AccionVendedor(data=request.data)
    entrada.is_valid(raise_exception=True)
    return Response(realizar_accion(request.user.usuario,id_pedido,entrada.validated_data,True))

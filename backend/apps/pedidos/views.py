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
    return Response(listado(request.user.usuario,False,**filtro.validated_data))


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
    return Response(listado(request.user.usuario,True,**filtro.validated_data))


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


# Fase 5. Los endpoints de entrega no devuelven secretos en las respuestas de vendedor.
def _sin_cache(datos, status=200):
    respuesta = Response(datos,status=status)
    respuesta['Cache-Control'] = 'no-store'
    return respuesta


@api_view(['GET','PUT'])
@authentication_classes([TokenUniBite])
@permission_classes([IsAuthenticated, PuedeGestionarPedidos])
def modalidades_pago(request):
    from .serializers import ModalidadesEntrada
    from .entregas import configuracion_pago, guardar_modalidades
    from .permissions import exigir_permiso
    exigir_permiso(request.user,'Emprendedor','CONFIRMAR_PAGO')
    if request.method=='GET':
        return Response(configuracion_pago(request.user.usuario))
    entrada=ModalidadesEntrada(data=request.data)
    entrada.is_valid(raise_exception=True)
    return Response(guardar_modalidades(request.user.usuario,entrada.validated_data['modalidades']))


@api_view(['POST'])
@authentication_classes([TokenUniBite])
@permission_classes([IsAuthenticated, PuedeGestionarPedidos])
def pago(request,id_pedido):
    from .permissions import exigir_permiso
    from .serializers import PagoEntrada
    from .entregas import confirmar_pago
    exigir_permiso(request.user,'Emprendedor','CONFIRMAR_PAGO')
    entrada=PagoEntrada(data=request.data)
    entrada.is_valid(raise_exception=True)
    return Response(confirmar_pago(request.user.usuario,id_pedido,entrada.validated_data['id_modalidad_pago']))


@api_view(['GET','POST'])
@authentication_classes([TokenUniBite])
@permission_classes([IsAuthenticated, PuedeComprar])
def credenciales_pedido(request,id_pedido):
    from .entregas import credencial_comprador, regenerar
    datos=credencial_comprador(request.user.usuario,id_pedido) if request.method=='GET' else regenerar(request.user.usuario,id_pedido)
    return _sin_cache(datos)


def _entrega(request, confirmar):
    from .permissions import exigir_permiso
    from .serializers import VerificacionEntrega
    from .entregas import entrega
    exigir_permiso(request.user,'Emprendedor','CONFIRMAR_ENTREGA')
    entrada=VerificacionEntrega(data=request.data)
    entrada.is_valid(raise_exception=True)
    datos=entrega(request.user.usuario,entrada.validated_data,confirmar)
    # El servicio ya terminó su transacción, por eso 400/429 no revierte el intento.
    status={'incorrecto':400,'bloqueado':429}.get(datos['resultado'],200)
    return _sin_cache(datos,status)


@api_view(['POST'])
@authentication_classes([TokenUniBite])
@permission_classes([IsAuthenticated, PuedeGestionarPedidos])
def verificar_entrega(request):
    return _entrega(request,False)


@api_view(['POST'])
@authentication_classes([TokenUniBite])
@permission_classes([IsAuthenticated, PuedeGestionarPedidos])
def confirmar_entrega(request):
    return _entrega(request,True)


@api_view(['POST'])
@authentication_classes([TokenUniBite])
@permission_classes([IsAuthenticated, PuedeGestionarPedidos])
def no_retirado(request,id_pedido):
    from .permissions import exigir_permiso
    from .entregas import marcar_no_retirado
    exigir_permiso(request.user,'Emprendedor','CONFIRMAR_ENTREGA')
    return Response(marcar_no_retirado(request.user.usuario,id_pedido))

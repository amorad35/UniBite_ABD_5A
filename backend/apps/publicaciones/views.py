from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from .serializers import FiltrosCatalogoSerializer
from .services import inicio_publico, listar_publicaciones, detalle_publicacion


@api_view(['GET'])
@authentication_classes([])
@permission_classes([AllowAny])
def inicio(request):
    return Response(inicio_publico())


@api_view(['GET'])
@authentication_classes([])
@permission_classes([AllowAny])
def publicaciones(request):
    entrada = FiltrosCatalogoSerializer(data=request.query_params)
    entrada.is_valid(raise_exception=True)
    return Response(listar_publicaciones(entrada.validated_data))


@api_view(['GET'])
@authentication_classes([])
@permission_classes([AllowAny])
def detalle(request, id_publicacion):
    if not 1 <= id_publicacion <= 9223372036854775807:
        return Response({'detail': 'Publicación no disponible.'}, status=404)
    p = detalle_publicacion(id_publicacion)
    if p is None:
        return Response({'detail': 'Publicación no disponible.'}, status=404)
    return Response(p)


from apps.usuarios.authentication import TokenUniBite
from .permissions import PuedeCrearPublicacion
from .serializers import PublicacionEntrada
from .services import publicaciones_propias, crear_publicacion
from django.db import transaction
from rest_framework.exceptions import PermissionDenied
from apps.productos.permissions import PuedeEditarProducto
from apps.productos.fotos import validar_fotos, almacenar_fotos, producto_propio, asociar_fotos


@api_view(['GET', 'POST'])
@authentication_classes([TokenUniBite])
@permission_classes([PuedeCrearPublicacion])
def mis_publicaciones(request):
    if request.method == 'GET':
        return Response(publicaciones_propias(request.user.usuario))
    entrada = PublicacionEntrada(data=request.data)
    entrada.is_valid(raise_exception=True)
    fotos = validar_fotos(request.FILES)
    if fotos:
        if not PuedeEditarProducto().has_permission(request, None):
            raise PermissionDenied('No tienes permiso para actualizar fotos del producto.')
        with almacenar_fotos(fotos) as rutas:
            with transaction.atomic():
                resultado = crear_publicacion(request.user.usuario, entrada.validated_data)
                producto = producto_propio(request.user.usuario, entrada.validated_data['id_producto'])
                asociar_fotos(producto, rutas)
        return Response(resultado, status=201)
    return Response(crear_publicacion(request.user.usuario, entrada.validated_data), status=201)


@api_view(['PATCH'])
@authentication_classes([TokenUniBite])
@permission_classes([PuedeCrearPublicacion])
def editar(request, id_publicacion):
    from .serializers import PublicacionEdicion
    from .services import editar_publicacion
    if not 1 <= id_publicacion <= 9223372036854775807:
        return Response({'detail': 'Publicación no encontrada.'}, status=404)
    entrada = PublicacionEdicion(data=request.data)
    entrada.is_valid(raise_exception=True)
    return Response(editar_publicacion(request.user.usuario, id_publicacion, entrada.validated_data))

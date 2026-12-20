from rest_framework import serializers

MAX_ID = 9223372036854775807
MAX_CANTIDAD = 500


class CantidadEntrada(serializers.Serializer):
    id_detalle_publicacion = serializers.IntegerField(min_value=1, max_value=MAX_ID)
    cantidad = serializers.IntegerField(min_value=1, max_value=MAX_CANTIDAD)


def validar_cantidades(items):
    ids = [i['id_detalle_publicacion'] for i in items]
    if len(ids) != len(set(ids)):
        raise serializers.ValidationError('No repitas opciones del producto.')
    return items


class PedidoEntrada(serializers.Serializer):
    id_publicacion = serializers.IntegerField(min_value=1, max_value=MAX_ID)
    cantidades = CantidadEntrada(many=True, allow_empty=False, max_length=50)
    observacion = serializers.CharField(max_length=500, allow_blank=True, required=False, default='')

    def validate_cantidades(self, items):
        return validar_cantidades(items)


class FiltroPedidos(serializers.Serializer):
    pagina = serializers.IntegerField(min_value=1, max_value=100000, default=1)

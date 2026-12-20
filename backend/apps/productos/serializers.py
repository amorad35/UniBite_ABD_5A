from decimal import Decimal
from rest_framework import serializers

class ProductoEntrada(serializers.Serializer):
    id_categoria = serializers.IntegerField(min_value=1, max_value=9223372036854775807)
    nombre_producto = serializers.CharField(max_length=100, trim_whitespace=True)
    descripcion_producto = serializers.CharField(max_length=10000, trim_whitespace=True)
    precio_producto = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=Decimal('0.01'))

    presentacion_venta_producto = serializers.ChoiceField(choices=['unidad', 'porción', 'vaso', 'paquete'], allow_blank=True, required=False)
    ingredientes_producto = serializers.CharField(max_length=2000, allow_blank=True, required=False)
    alergenos_producto = serializers.CharField(max_length=2000, allow_blank=True, required=False)
    conservacion_producto = serializers.CharField(max_length=500, allow_blank=True, required=False)


class VarianteEntrada(serializers.Serializer):
    id_variante_producto = serializers.IntegerField(min_value=1, max_value=9223372036854775807, required=False)
    nombre_variante_producto = serializers.CharField(max_length=100)
    descripcion_variante_producto = serializers.CharField(max_length=250, required=False, allow_blank=True, default='')
    precio_variante_producto = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=Decimal('0.01'))
    estado_variante_producto = serializers.BooleanField(default=True)


class ProductoConVariantes(ProductoEntrada):
    # JSONField también admite la lista JSON enviada como texto en multipart.
    variantes = serializers.JSONField(required=False)

    def validate_variantes(self, valor):
        if not isinstance(valor, list) or len(valor) > 50:
            raise serializers.ValidationError('Envía una lista de hasta 50 variedades.')
        entrada = VarianteEntrada(data=valor, many=True)
        entrada.is_valid(raise_exception=True)
        filas = entrada.validated_data
        ids = [v['id_variante_producto'] for v in filas if 'id_variante_producto' in v]
        nombres = [v['nombre_variante_producto'].casefold() for v in filas]
        if len(ids) != len(set(ids)) or len(nombres) != len(set(nombres)):
            raise serializers.ValidationError('No repitas identificadores ni nombres de variedades.')
        return filas


class ProductoEdicion(ProductoConVariantes):
    estado_producto = serializers.BooleanField(required=False)

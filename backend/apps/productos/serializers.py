from decimal import Decimal
from rest_framework import serializers

class ProductoEntrada(serializers.Serializer):
    id_categoria = serializers.IntegerField(min_value=1)
    nombre_producto = serializers.CharField(max_length=100, trim_whitespace=True)
    descripcion_producto = serializers.CharField(max_length=10000, trim_whitespace=True)
    precio_producto = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=Decimal('0.01'))

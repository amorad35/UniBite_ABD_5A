from rest_framework import serializers


class AccesoSerializer(serializers.Serializer):
    correo = serializers.EmailField(max_length=254)
    contrasena = serializers.CharField(max_length=256, trim_whitespace=False, write_only=True)

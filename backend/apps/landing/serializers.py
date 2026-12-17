from rest_framework import serializers


class ConfiguracionSerializer(serializers.Serializer):
    titulo_principal = serializers.CharField(max_length=150)
    subtitulo_principal = serializers.CharField(max_length=150, allow_blank=True, allow_null=True)
    descripcion = serializers.CharField(max_length=10000)
    anuncio = serializers.CharField(max_length=10000, allow_blank=True, allow_null=True)
    mostrar_anuncio = serializers.BooleanField()
    correo_contacto = serializers.EmailField(max_length=254, allow_blank=True, allow_null=True)

    def validate(self, attrs):
        if attrs['mostrar_anuncio'] and not (attrs['anuncio'] or '').strip():
            raise serializers.ValidationError({'anuncio': 'Escribe el anuncio antes de mostrarlo.'})
        return attrs

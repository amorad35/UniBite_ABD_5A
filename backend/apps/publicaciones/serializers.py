from rest_framework import serializers


class FiltrosCatalogoSerializer(serializers.Serializer):
    q = serializers.CharField(max_length=200, required=False, allow_blank=True)
    categoria = serializers.IntegerField(min_value=1, max_value=9223372036854775807, required=False)
    negocio = serializers.IntegerField(min_value=1, max_value=9223372036854775807, required=False)
    facultad = serializers.IntegerField(min_value=1, max_value=9223372036854775807, required=False)
    carrera = serializers.IntegerField(min_value=1, max_value=9223372036854775807, required=False)
    lugar = serializers.CharField(max_length=100, required=False, allow_blank=True)
    orden = serializers.ChoiceField(choices=['relevancia','pronto','precio','precio_desc','nuevo','vendidos'], default='relevancia')
    pagina = serializers.IntegerField(min_value=1, max_value=100000, default=1)
    tam = serializers.IntegerField(min_value=1, max_value=50, default=18)

from django.utils import timezone


class PublicacionEntrada(serializers.Serializer):
    variantes = serializers.JSONField(required=False)
    id_producto = serializers.IntegerField(min_value=1, max_value=9223372036854775807)
    id_lugar_entrega = serializers.IntegerField(min_value=1, max_value=9223372036854775807)
    id_tipo_disponibilidad = serializers.IntegerField(min_value=1, max_value=9223372036854775807)
    titulo_publicacion = serializers.CharField(max_length=150)
    descripcion_publicacion = serializers.CharField(max_length=10000, allow_blank=True, required=False, default='')
    cantidad_limite_publicacion = serializers.IntegerField(min_value=1, max_value=2147483647)
    mostrar_disponibilidad_publicacion = serializers.BooleanField(default=True)
    indicaciones_entrega_publicacion = serializers.CharField(max_length=10000, allow_blank=True, required=False, default='')
    fecha_limite_solicitud_publicacion = serializers.DateTimeField()
    fecha_limite_resolucion_publicacion = serializers.DateTimeField()
    fecha_entrega_publicacion = serializers.DateTimeField()
    fecha_limite_retiro_publicacion = serializers.DateTimeField()

    def validate_variantes(self, valor):
        entrada = serializers.ListField(child=serializers.IntegerField(min_value=1, max_value=9223372036854775807), max_length=50, allow_empty=False)
        ids = entrada.run_validation(valor)
        if len(ids) != len(set(ids)):
            raise serializers.ValidationError('No repitas variedades.')
        return ids

    def validate(self, datos):
        fechas = [datos[k] for k in ('fecha_limite_solicitud_publicacion', 'fecha_limite_resolucion_publicacion', 'fecha_entrega_publicacion', 'fecha_limite_retiro_publicacion')]
        if fechas[0] <= timezone.now():
            raise serializers.ValidationError({'fecha_limite_solicitud_publicacion': 'El plazo de solicitudes debe ser futuro.'})
        if any(anterior >= siguiente for anterior, siguiente in zip(fechas, fechas[1:])):
            raise serializers.ValidationError('Cada fecha y hora debe ser posterior a la etapa anterior: solicitudes, respuesta, entrega y retiro.')
        return datos


class PublicacionEdicion(serializers.Serializer):
    titulo_publicacion = serializers.CharField(max_length=150, required=False)
    descripcion_publicacion = serializers.CharField(max_length=10000, allow_blank=True, required=False)
    mostrar_disponibilidad_publicacion = serializers.BooleanField(required=False)
    # Cerrar deja de recibir solicitudes; no cancela los pedidos ya existentes.
    cerrar = serializers.BooleanField(required=False)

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
    q = serializers.CharField(max_length=150, allow_blank=True, required=False, default='')
    estado = serializers.ChoiceField(choices=['curso', 'Pendiente', 'Contrapropuesta pendiente',
        'Confirmado', 'Cancelación solicitada', 'Cancelado', 'Rechazado', 'Expirado', 'Entregado',
        'No retirado'], allow_blank=True, default='', required=False)


class AccionVendedor(serializers.Serializer):
    accion = serializers.ChoiceField(choices=['confirmar','rechazar','contrapropuesta','resolver_cancelacion','expirar'])
    cantidades = CantidadEntrada(many=True, allow_empty=False, max_length=50, required=False)
    observacion = serializers.CharField(max_length=500, allow_blank=True, required=False, default='')
    aceptar = serializers.BooleanField(required=False)
    liberar = serializers.BooleanField(required=False, default=False)

    def validate_cantidades(self, items):
        return validar_cantidades(items)

    def validate(self, datos):
        if datos['accion']=='contrapropuesta' and 'cantidades' not in datos:
            raise serializers.ValidationError('Selecciona las cantidades ofrecidas.')
        if datos['accion']=='resolver_cancelacion' and 'aceptar' not in datos:
            raise serializers.ValidationError('Indica si aceptas la cancelación.')
        if datos.get('liberar') and datos.get('aceptar') is not True:
            raise serializers.ValidationError('Solo puedes liberar unidades al aceptar la cancelación.')
        return datos


class AccionComprador(serializers.Serializer):
    accion = serializers.ChoiceField(choices=['cancelar','aceptar_contrapropuesta','rechazar_contrapropuesta','expirar'])
    cantidades = CantidadEntrada(many=True, allow_empty=False, max_length=50, required=False)
    observacion = serializers.CharField(max_length=500, allow_blank=True, required=False, default='')

    def validate_cantidades(self, items):
        return validar_cantidades(items)

    def validate(self, datos):
        if datos['accion']=='aceptar_contrapropuesta' and 'cantidades' not in datos:
            raise serializers.ValidationError('Indica las cantidades que aceptas.')
        return datos


class PagoEntrada(serializers.Serializer):
    id_modalidad_pago = serializers.IntegerField(min_value=1, max_value=MAX_ID)


class ModalidadesEntrada(serializers.Serializer):
    modalidades = serializers.ListField(child=serializers.IntegerField(min_value=1, max_value=MAX_ID),
        allow_empty=True, max_length=2)

    def validate_modalidades(self, valor):
        if len(valor) != len(set(valor)):
            raise serializers.ValidationError('No repitas modalidades.')
        return valor


class VerificacionEntrega(serializers.Serializer):
    metodo = serializers.ChoiceField(choices=['manual','qr'])
    codigo_pedido = serializers.RegexField(r'^UB-[A-Z0-9]{6}$', required=False, max_length=9)
    pin = serializers.RegexField(r'^[0-9]{6}$', required=False, max_length=6, trim_whitespace=False)
    qr = serializers.RegexField(r'^UNIBITE:UB-[A-Z0-9]{6}:[0-9a-f]{64}$', required=False, max_length=82, trim_whitespace=True)

    def validate(self, datos):
        if datos['metodo']=='manual':
            if 'codigo_pedido' not in datos or 'pin' not in datos:
                raise serializers.ValidationError('Ingresa el código de pedido y el PIN de 6 dígitos.')
            return dict(metodo='manual', codigo_pedido=datos['codigo_pedido'], valor=datos['pin'])
        if 'qr' not in datos:
            raise serializers.ValidationError('Escanea o pega un QR de UniBite válido.')
        _, codigo, token = datos['qr'].split(':')
        return dict(metodo='qr', codigo_pedido=codigo, valor=token)

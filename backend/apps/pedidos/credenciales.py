"""Preparación de credenciales para la fase de entrega.
La BD guarda solo HMAC; no se exponen los valores en esta fase.
La clave estable de Django permite reconstruir las credenciales en fase 5
usando el instante UTC exacto de generación guardado por PostgreSQL.
"""
from datetime import timezone
from django.utils.crypto import salted_hmac


def _firma(contexto, mensaje):
    return salted_hmac('unibite.entrega.v1.'+contexto, mensaje, algorithm='sha256').hexdigest()


def credenciales(id_pedido, instante):
    semilla = f'{id_pedido}:{instante.astimezone(timezone.utc).isoformat(timespec="microseconds")}'
    pin = f'{int(_firma("generar.pin", semilla),16)%1000000:06d}'
    qr = _firma('generar.qr', semilla)
    return pin, qr


def hash_credencial(id_pedido, metodo, valor):
    if metodo not in ('manual','qr'):
        raise ValueError('Método inválido.')
    return _firma('verificar.'+metodo, f'{id_pedido}:{valor}')


def hashes_generacion(id_pedido, instante):
    pin, qr = credenciales(id_pedido, instante)
    return hash_credencial(id_pedido,'manual',pin), hash_credencial(id_pedido,'qr',qr)

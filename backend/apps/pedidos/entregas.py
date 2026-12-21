"""Fase 5: pagos externos y entrega real. No procesa dinero ni usa Supabase."""
from django.db import connection, transaction, DatabaseError
from django.utils import timezone
from django.utils.crypto import constant_time_compare
from rest_framework.exceptions import ValidationError, NotFound
from apps.emprendimientos.models import ModalidadesPago, NegociosModalidadesPago
from apps.productos.services import negocio_aprobado
from .models import ConfirmacionesEntrega
from .credenciales import credenciales, hash_credencial
from .services import consultar_pedido, detalle, pedidos_de, _pedido_bloqueado, _hashes, error_bd, actor_historial


MODOS_EXTERNOS = ('Efectivo','Transferencia')


def modalidades_negocio(id_negocio):
    activas = NegociosModalidadesPago.objects.filter(id_negocio_id=id_negocio,
        estado_negocio_modalidad_pago=True).values_list('id_modalidad_pago_id',flat=True)
    return list(ModalidadesPago.objects.filter(estado_modalidad_pago=True,
        nombre_modalidad_pago__in=MODOS_EXTERNOS,pk__in=activas).order_by('nombre_modalidad_pago')
        .values('id_modalidad_pago','nombre_modalidad_pago'))


def configuracion_pago(usuario):
    negocio = negocio_aprobado(usuario)
    habilitadas = {m['id_modalidad_pago'] for m in modalidades_negocio(negocio.pk)}
    return [dict(m, habilitada=m['id_modalidad_pago'] in habilitadas) for m in ModalidadesPago.objects.filter(
        estado_modalidad_pago=True,nombre_modalidad_pago__in=MODOS_EXTERNOS).order_by('nombre_modalidad_pago')
        .values('id_modalidad_pago','nombre_modalidad_pago')]


@transaction.atomic
def guardar_modalidades(usuario, ids):
    negocio = negocio_aprobado(usuario,bloquear=True)
    disponibles = set(ModalidadesPago.objects.filter(estado_modalidad_pago=True,
        nombre_modalidad_pago__in=MODOS_EXTERNOS).values_list('pk',flat=True))
    if not set(ids).issubset(disponibles):
        raise ValidationError('Modalidad de pago no disponible.')
    # Conserva las relaciones históricas y las instrucciones que ya existían.
    NegociosModalidadesPago.objects.filter(id_negocio=negocio,id_modalidad_pago_id__in=disponibles
        ).exclude(id_modalidad_pago_id__in=ids).update(estado_negocio_modalidad_pago=False)
    for id_modalidad in ids:
        NegociosModalidadesPago.objects.update_or_create(id_negocio=negocio,id_modalidad_pago_id=id_modalidad,
            defaults={'estado_negocio_modalidad_pago':True})
    return configuracion_pago(usuario)


@transaction.atomic
def confirmar_pago(usuario,id_pedido,id_modalidad):
    try:
        p = _pedido_bloqueado(usuario,id_pedido,True)
        if id_modalidad not in {m['id_modalidad_pago'] for m in modalidades_negocio(p.id_publicacion.id_producto.id_negocio_id)}:
            raise ValidationError('Habilita una modalidad externa de tu negocio antes de registrar el pago.')
        with connection.cursor() as c:
            c.execute('CALL unibite.sp_confirmar_pago(%s,%s,%s)',[p.pk,usuario.pk,id_modalidad])
        return detalle(consultar_pedido(usuario,p.pk,True),True)
    except DatabaseError as exc:
        error_bd(exc)


def credencial_comprador(usuario,id_pedido):
    # No se exponen hashes, ni siquiera al comprador; un código visible no autentica.
    p = consultar_pedido(usuario,id_pedido)
    c = ConfirmacionesEntrega.objects.filter(id_pedido=p,estado_confirmacion_entrega=True,
        fecha_validacion_confirmacion_entrega__isnull=True).first()
    if p.id_estado_pedido.nombre_estado_pedido!='Confirmado' or c is None:
        raise ValidationError('El pedido no tiene una credencial activa.')
    pin,token = credenciales(p.pk,c.fecha_generacion_confirmacion_entrega)
    if not (constant_time_compare(hash_credencial(p.pk,'manual',pin),c.hash_codigo_confirmacion_entrega)
            and constant_time_compare(hash_credencial(p.pk,'qr',token),c.hash_token_qr_confirmacion_entrega)):
        raise ValidationError('La credencial necesita regenerarse; puede haberse cambiado la clave de Django.')
    ahora=timezone.now()
    bloqueo=c.fecha_bloqueo_hasta_confirmacion_entrega
    return dict(codigo_pedido=p.codigo_pedido,pin=pin,qr=f'UNIBITE:{p.codigo_pedido}:{token}',
        fecha_generacion=c.fecha_generacion_confirmacion_entrega,
        bloqueado_hasta=bloqueo if bloqueo and bloqueo>ahora else None,
        puede_regenerar=(not bloqueo or bloqueo<=ahora) and (ahora-c.fecha_generacion_confirmacion_entrega).total_seconds()>=60)


@transaction.atomic
def regenerar(usuario,id_pedido):
    try:
        p = _pedido_bloqueado(usuario,id_pedido,False)
        with connection.cursor() as c:
            c.execute('CALL unibite.sp_regenerar_codigos_entrega(%s,%s,%s,%s)',[p.pk,usuario.pk,*_hashes(p)])
        return credencial_comprador(usuario,p.pk)
    except DatabaseError as exc:
        error_bd(exc)


@transaction.atomic
def entrega(usuario,datos,confirmar=False):
    try:
        p = pedidos_de(usuario,True).filter(codigo_pedido=datos['codigo_pedido']).first()
        if p is None:
            raise NotFound('Pedido no encontrado.')
        p = _pedido_bloqueado(usuario,p.pk,True)
        hash_verificado = hash_credencial(p.pk,datos['metodo'],datos['valor'])
        # Ambas rutinas registran los intentos. Error NO significa excepción dentro de atomic:
        # al salir normalmente se conservan los intentos y bloqueo.
        with connection.cursor() as c:
            if confirmar:
                c.execute('CALL unibite.sp_confirmar_entrega(%s,%s,%s,%s,NULL)',[p.pk,usuario.pk,datos['metodo'],hash_verificado])
            else:
                c.execute('CALL unibite.sp_verificar_entrega(%s,%s,%s,%s,NULL)',[p.pk,usuario.pk,datos['metodo'],hash_verificado])
            resultado = c.fetchone()[0]
        if resultado in ('incorrecto','bloqueado'):
            cred = ConfirmacionesEntrega.objects.get(id_pedido=p)
            return {'resultado':resultado,'detail':'Credencial incorrecta.' if resultado=='incorrecto' else 'Credencial bloqueada durante cinco minutos.',
                    'bloqueado_hasta':cred.fecha_bloqueo_hasta_confirmacion_entrega}
        if resultado not in ('verificado','entregado'):
            raise ValidationError('No se pudo verificar la entrega.')
        if resultado=='entregado':
            actor_historial(p,usuario)
        return {'resultado':resultado,'pedido':detalle(consultar_pedido(usuario,p.pk,True),True)}
    except DatabaseError as exc:
        error_bd(exc)


@transaction.atomic
def marcar_no_retirado(usuario,id_pedido):
    try:
        p = _pedido_bloqueado(usuario,id_pedido,True)
        with connection.cursor() as c:
            c.execute('CALL unibite.sp_marcar_no_retirado(%s,%s)',[p.pk,usuario.pk])
        actor_historial(p,usuario)
        return detalle(consultar_pedido(usuario,p.pk,True),True)
    except DatabaseError as exc:
        error_bd(exc)

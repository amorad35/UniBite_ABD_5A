"""Solicitudes reales: ORM, precios de la publicación y transacciones PostgreSQL."""
from django.db import connection, transaction, DatabaseError
from django.utils import timezone
from django.db.models import Q
from rest_framework.exceptions import ValidationError, NotFound
from apps.publicaciones.models import Publicaciones, DetallePublicacion
from .models import Pedidos, DetallePedido, EstadosPedido, Contrapropuestas, DetalleContrapropuesta, HistorialEstadosPedido

PENDIENTES = ('Pendiente', 'Contrapropuesta pendiente')
TAM_PAGINA = 30


def consultar_pedido(usuario, id_pedido, vendedor=False):
    if not 1 <= id_pedido <= 9223372036854775807:
        raise NotFound('Pedido no encontrado.')
    p = pedidos_de(usuario, vendedor).filter(pk=id_pedido).first()
    if not p:
        raise NotFound('Pedido no encontrado.')
    return p


def pedidos_de(usuario, vendedor=False):
    qs = Pedidos.objects.select_related('id_estado_pedido','id_publicacion__id_producto__id_negocio',
        'id_publicacion__id_lugar_entrega','id_usuario__id_persona')
    campo = 'id_publicacion__id_producto__id_negocio__id_usuario' if vendedor else 'id_usuario'
    return qs.filter(**{campo:usuario})


def resumen(p):
    pub = p.id_publicacion
    persona = p.id_usuario.id_persona
    return dict(id_pedido=p.pk, codigo_pedido=p.codigo_pedido, estado=p.id_estado_pedido.nombre_estado_pedido,
        id_publicacion=pub.pk, titulo=pub.titulo_publicacion, negocio=pub.id_producto.id_negocio.nombre_negocio,
        comprador=f'{persona.nombres_persona} {persona.apellidos_persona}',
        lugar=pub.id_lugar_entrega.nombre_lugar_entrega, fecha_creacion=p.fecha_creacion_pedido,
        fecha_resolucion=pub.fecha_limite_resolucion_publicacion, fecha_entrega=pub.fecha_entrega_publicacion,
        fecha_retiro=pub.fecha_limite_retiro_publicacion, fecha_confirmacion=p.fecha_confirmacion_pedido,
        fuera_plazo=timezone.now() >= pub.fecha_limite_resolucion_publicacion,
        pagado=p.fecha_pago_pedido is not None)


def nombre_opcion(d):
    return d.id_variante_producto.nombre_variante_producto if d.id_variante_producto_id else d.id_publicacion.id_producto.nombre_producto


def detalle(p, vendedor=False):
    resultado = resumen(p)
    from .entregas import modalidades_negocio
    resultado['observacion'] = p.observacion_pedido or ''
    resultado['fecha_pago'] = p.fecha_pago_pedido
    resultado['modalidad_pago'] = p.id_modalidad_pago.nombre_modalidad_pago if p.id_modalidad_pago_id else None
    resultado['modalidades_pago'] = modalidades_negocio(p.id_publicacion.id_producto.id_negocio_id)
    resultado['plazo_retiro_vencido'] = timezone.now() >= p.id_publicacion.fecha_limite_retiro_publicacion
    detalles = list(DetallePedido.objects.filter(id_pedido=p).select_related(
        'id_detalle_publicacion__id_variante_producto','id_detalle_publicacion__id_publicacion__id_producto').order_by('pk'))
    resultado['detalles'] = [dict(id_detalle_publicacion=d.id_detalle_publicacion_id,
        nombre=nombre_opcion(d.id_detalle_publicacion), solicitada=d.cantidad_solicitada_detalle_pedido,
        confirmada=d.cantidad_confirmada_detalle_pedido, precio=str(d.precio_unitario_detalle_pedido)) for d in detalles]
    # No se devuelven hashes ni secretos.
    resultado['total'] = str(sum((d.precio_unitario_detalle_pedido *
        (d.cantidad_confirmada_detalle_pedido if p.fecha_confirmacion_pedido else d.cantidad_solicitada_detalle_pedido)
        for d in detalles), start=0))
    c = Contrapropuestas.objects.filter(id_pedido=p).first()
    resultado['contrapropuesta'] = None
    if c:
        filas = DetalleContrapropuesta.objects.filter(id_contrapropuesta=c).select_related(
            'id_detalle_publicacion__id_variante_producto','id_detalle_publicacion__id_publicacion__id_producto').order_by('pk')
        resultado['contrapropuesta'] = dict(estado=c.estado_contrapropuesta, observacion=c.observacion_contrapropuesta or '',
            respuesta=c.respuesta_contrapropuesta or '', detalles=[dict(id_detalle_publicacion=d.id_detalle_publicacion_id,
                nombre=nombre_opcion(d.id_detalle_publicacion), cantidad=d.cantidad_autorizada_detalle_contrapropuesta,
                precio=str(d.id_detalle_publicacion.precio_detalle_publicacion)) for d in filas])
    resultado['historial'] = list(HistorialEstadosPedido.objects.filter(id_pedido=p).order_by('pk').values(
        'id_estado_pedido_nuevo__nombre_estado_pedido','fecha_historial_estado_pedido'))
    if vendedor and resultado['estado'] == 'Pendiente':
        opciones = DetallePublicacion.objects.filter(id_publicacion=p.id_publicacion,estado_detalle_publicacion=True).select_related(
            'id_variante_producto','id_publicacion__id_producto').order_by('pk')
        resultado['opciones'] = [dict(id_detalle_publicacion=d.pk,nombre=nombre_opcion(d),
            precio=str(d.precio_detalle_publicacion)) for d in opciones]
    return resultado


def listado(usuario, vendedor, pagina, q='', estado=''):
    qs = pedidos_de(usuario, vendedor).order_by('-pk')
    if estado == 'curso':
        qs = qs.filter(id_estado_pedido__estado_final_estado_pedido=False)
    elif estado:
        qs = qs.filter(id_estado_pedido__nombre_estado_pedido=estado)
    if q:
        campos = (Q(codigo_pedido__icontains=q) | Q(id_publicacion__titulo_publicacion__icontains=q)
                  | Q(id_publicacion__id_producto__nombre_producto__icontains=q)
                  | Q(id_publicacion__id_producto__id_negocio__nombre_negocio__icontains=q))
        if vendedor:
            campos |= (Q(id_usuario__id_persona__nombres_persona__icontains=q) |
                       Q(id_usuario__id_persona__apellidos_persona__icontains=q))
        qs = qs.filter(campos)
    total = qs.count()
    pagina = min(pagina, max(1, (total + TAM_PAGINA - 1) // TAM_PAGINA))
    pedidos = list(qs[(pagina-1)*TAM_PAGINA:pagina*TAM_PAGINA])
    por_id = {p.pk: p for p in pedidos}
    totales = {p.pk: 0 for p in pedidos}
    for d in DetallePedido.objects.filter(id_pedido_id__in=por_id):
        p = por_id[d.id_pedido_id]
        cantidad = d.cantidad_confirmada_detalle_pedido if p.fecha_confirmacion_pedido else d.cantidad_solicitada_detalle_pedido
        totales[p.pk] += cantidad * d.precio_unitario_detalle_pedido
    return {'total': total, 'pagina': pagina, 'tam': TAM_PAGINA,
        'resultados': [dict(resumen(p), total=str(totales[p.pk])) for p in pedidos]}


def actor_historial(pedido, usuario):
    h = HistorialEstadosPedido.objects.filter(id_pedido=pedido).order_by('-pk').first()
    if h and h.id_usuario_id is None:
        HistorialEstadosPedido.objects.filter(pk=h.pk).update(id_usuario=usuario)


def estado(nombre):
    return EstadosPedido.objects.get(nombre_estado_pedido=nombre,estado_estado_pedido=True)


def error_bd(exc):
    # No entregar SQL, detalles internos ni secretos al navegador.
    codigo = getattr(exc.__cause__, 'sqlstate', '')
    if codigo in ('P0001','23505','23514','23503','22003','40001','40P01'):
        raise ValidationError('Operación no permitida: revisa el estado, las cantidades y los plazos del pedido.') from exc
    raise exc


@transaction.atomic
def crear_pedido(usuario, datos):
    try:
        # Mismo orden de bloqueo que los procedimientos: publicación antes de pedido.
        pub = Publicaciones.objects.select_for_update().filter(pk=datos['id_publicacion']).first()
        if not pub:
            raise NotFound('Publicación no encontrada.')
        if pub.id_producto.id_negocio.id_usuario_id == usuario.pk:
            raise ValidationError('No puedes comprar en tu propio negocio.')
        cantidades = {i['id_detalle_publicacion']:i['cantidad'] for i in datos['cantidades']}
        filas = list(DetallePublicacion.objects.filter(id_publicacion=pub,
            pk__in=cantidades,estado_detalle_publicacion=True))
        if len(filas) != len(cantidades):
            raise ValidationError('Las opciones no corresponden a esta publicación o ya no están activas.')
        with connection.cursor() as cursor:
            cursor.execute('SELECT unibite.fn_validar_cantidad_pedido(%s,%s)',[pub.pk,sum(cantidades.values())])
            if not cursor.fetchone()[0]:
                raise ValidationError('El plazo venció o la cantidad supera la disponibilidad.')
        p = Pedidos.objects.create(id_usuario=usuario,id_publicacion=pub,id_estado_pedido=estado('Pendiente'),
            observacion_pedido=datos['observacion'])
        DetallePedido.objects.bulk_create([DetallePedido(id_pedido=p,id_detalle_publicacion=f,
            cantidad_solicitada_detalle_pedido=cantidades[f.pk],precio_unitario_detalle_pedido=f.precio_detalle_publicacion)
            for f in filas])
        actor_historial(p,usuario)
        return detalle(p)
    except DatabaseError as exc:
        error_bd(exc)


def _pedido_bloqueado(usuario,id_pedido,vendedor):
    p = consultar_pedido(usuario,id_pedido,vendedor)
    Publicaciones.objects.select_for_update().get(pk=p.id_publicacion_id)
    # Relee después de tomar los bloqueos, pues otro actor pudo resolver el pedido.
    return pedidos_de(usuario,vendedor).select_for_update(of=('self',)).get(pk=p.pk)


def _cantidades_json(datos):
    import json
    return json.dumps({str(i['id_detalle_publicacion']):i['cantidad'] for i in datos['cantidades']})


def _hashes(p):
    from .credenciales import hashes_generacion
    with connection.cursor() as c:
        c.execute('SELECT current_timestamp')
        instante = c.fetchone()[0]
    return hashes_generacion(p.pk,instante)


@transaction.atomic
def realizar_accion(usuario,id_pedido,datos,vendedor=False):
    """Usa procedimientos ya instalados en Fase 1.
    Las lecturas de estado y el cambio suceden bajo los mismos bloqueos.
    """
    try:
        p = _pedido_bloqueado(usuario,id_pedido,vendedor)
        accion = datos['accion']
        actual = p.id_estado_pedido.nombre_estado_pedido
        if accion == 'expirar':
            with connection.cursor() as c:
                c.execute('CALL unibite.sp_expirar_pedido(%s)',[p.pk])
        elif vendedor and accion=='rechazar':
            if actual != 'Pendiente' or timezone.now() >= p.id_publicacion.fecha_limite_resolucion_publicacion:
                raise ValidationError('El pedido ya no puede rechazarse; revisa su estado y plazo.')
            p.id_estado_pedido = estado('Rechazado')
            p.save(update_fields=['id_estado_pedido'])
        elif vendedor and accion=='confirmar':
            with connection.cursor() as c:
                c.execute('CALL unibite.sp_confirmar_pedido(%s,%s,%s,%s)',[p.pk,usuario.pk,*_hashes(p)])
        elif vendedor and accion=='contrapropuesta':
            with connection.cursor() as c:
                c.execute('CALL unibite.sp_enviar_contrapropuesta(%s,%s,%s::jsonb,%s)',
                          [p.pk,usuario.pk,_cantidades_json(datos),datos['observacion']])
        elif vendedor and accion=='resolver_cancelacion':
            with connection.cursor() as c:
                c.execute('CALL unibite.sp_resolver_cancelacion(%s,%s,%s,%s)',
                          [p.pk,usuario.pk,datos['aceptar'],datos['liberar']])
        elif not vendedor and accion=='cancelar':
            with connection.cursor() as c:
                c.execute('CALL unibite.sp_solicitar_cancelacion(%s,%s)',[p.pk,usuario.pk])
        elif not vendedor and accion in ('aceptar_contrapropuesta','rechazar_contrapropuesta'):
            acepta = accion=='aceptar_contrapropuesta'
            hashes = _hashes(p) if acepta else (None,None)
            with connection.cursor() as c:
                c.execute('CALL unibite.sp_responder_contrapropuesta(%s,%s,%s::jsonb,%s,%s,%s)',
                    [p.pk,usuario.pk,_cantidades_json(datos) if acepta else None,*hashes,datos['observacion']])
        else:
            raise ValidationError('Acción no disponible.')
        actor_historial(p,usuario)
        return detalle(consultar_pedido(usuario,p.pk,vendedor),vendedor)
    except DatabaseError as exc:
        error_bd(exc)

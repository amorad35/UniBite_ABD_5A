# Modelos de UniBite. El DDL inicial nativo se instala mediante apps.infraestructura_bd.
from django.db import models
from django.db.models.functions import Lower
from django.contrib.postgres.functions import TransactionNow


class ConfirmacionesEntrega(models.Model):
    id_confirmacion_entrega = models.BigAutoField(primary_key=True)
    id_pedido = models.OneToOneField('pedidos.Pedidos', models.DO_NOTHING, db_column='id_pedido')
    id_usuario = models.ForeignKey('usuarios.Usuarios', models.DO_NOTHING, db_column='id_usuario', blank=True, null=True)
    hash_codigo_confirmacion_entrega = models.TextField()
    hash_token_qr_confirmacion_entrega = models.TextField(unique=True)
    intentos_confirmacion_entrega = models.IntegerField(db_default=0)
    metodo_confirmacion_entrega = models.CharField(max_length=20, blank=True, null=True)
    fecha_generacion_confirmacion_entrega = models.DateTimeField(db_default=TransactionNow())
    fecha_validacion_confirmacion_entrega = models.DateTimeField(blank=True, null=True)
    fecha_bloqueo_hasta_confirmacion_entrega = models.DateTimeField(blank=True, null=True)
    estado_confirmacion_entrega = models.BooleanField(db_default=True)

    class Meta:
        managed = True
        db_table = 'confirmaciones_entrega'


class Contrapropuestas(models.Model):
    id_contrapropuesta = models.BigAutoField(primary_key=True)
    id_pedido = models.OneToOneField('pedidos.Pedidos', models.DO_NOTHING, db_column='id_pedido')
    observacion_contrapropuesta = models.TextField(blank=True, null=True)
    respuesta_contrapropuesta = models.TextField(blank=True, null=True)
    estado_contrapropuesta = models.CharField(max_length=20, db_default='pendiente')
    fecha_creacion_contrapropuesta = models.DateTimeField(db_default=TransactionNow())
    fecha_respuesta_contrapropuesta = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = True
        db_table = 'contrapropuestas'


class DetalleContrapropuesta(models.Model):
    id_detalle_contrapropuesta = models.BigAutoField(primary_key=True)
    id_contrapropuesta = models.ForeignKey('pedidos.Contrapropuestas', models.DO_NOTHING, db_column='id_contrapropuesta')
    id_detalle_publicacion = models.ForeignKey('publicaciones.DetallePublicacion', models.DO_NOTHING, db_column='id_detalle_publicacion')
    cantidad_autorizada_detalle_contrapropuesta = models.IntegerField()

    class Meta:
        managed = True
        db_table = 'detalle_contrapropuesta'
        unique_together = (('id_contrapropuesta', 'id_detalle_publicacion'),)


class DetallePedido(models.Model):
    id_detalle_pedido = models.BigAutoField(primary_key=True)
    id_pedido = models.ForeignKey('pedidos.Pedidos', models.DO_NOTHING, db_column='id_pedido')
    id_detalle_publicacion = models.ForeignKey('publicaciones.DetallePublicacion', models.DO_NOTHING, db_column='id_detalle_publicacion')
    cantidad_solicitada_detalle_pedido = models.IntegerField()
    cantidad_confirmada_detalle_pedido = models.IntegerField(db_default=0)
    precio_unitario_detalle_pedido = models.DecimalField(max_digits=10, decimal_places=2)

    class Meta:
        managed = True
        db_table = 'detalle_pedido'
        unique_together = (('id_pedido', 'id_detalle_publicacion'),)


class EstadosPedido(models.Model):
    id_estado_pedido = models.BigAutoField(primary_key=True)
    nombre_estado_pedido = models.CharField(unique=True, max_length=50)
    descripcion_estado_pedido = models.CharField(max_length=250)
    estado_final_estado_pedido = models.BooleanField(db_default=False)
    estado_estado_pedido = models.BooleanField(db_default=True)

    class Meta:
        managed = True
        db_table = 'estados_pedido'


class HistorialEstadosPedido(models.Model):
    id_historial_estado_pedido = models.BigAutoField(primary_key=True)
    id_pedido = models.ForeignKey('pedidos.Pedidos', models.DO_NOTHING, db_column='id_pedido')
    id_estado_pedido_anterior = models.ForeignKey('pedidos.EstadosPedido', models.DO_NOTHING, db_column='id_estado_pedido_anterior', blank=True, null=True)
    id_estado_pedido_nuevo = models.ForeignKey('pedidos.EstadosPedido', models.DO_NOTHING, db_column='id_estado_pedido_nuevo', related_name='historialestadospedido_id_estado_pedido_nuevo_set')
    id_usuario = models.ForeignKey('usuarios.Usuarios', models.DO_NOTHING, db_column='id_usuario', blank=True, null=True)
    observacion_historial_estado_pedido = models.TextField(blank=True, null=True)
    fecha_historial_estado_pedido = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = True
        db_table = 'historial_estados_pedido'


class Pedidos(models.Model):
    id_pedido = models.BigAutoField(primary_key=True)
    codigo_pedido = models.CharField(max_length=20, unique=True, db_default=models.Func(function="unibite.fn_generar_codigo_pedido", output_field=models.CharField(max_length=20)))
    id_usuario = models.ForeignKey('usuarios.Usuarios', models.DO_NOTHING, db_column='id_usuario')
    id_publicacion = models.ForeignKey('publicaciones.Publicaciones', models.DO_NOTHING, db_column='id_publicacion')
    id_estado_pedido = models.ForeignKey('pedidos.EstadosPedido', models.DO_NOTHING, db_column='id_estado_pedido')
    id_modalidad_pago = models.ForeignKey('emprendimientos.ModalidadesPago', models.DO_NOTHING, db_column='id_modalidad_pago', blank=True, null=True)
    observacion_pedido = models.TextField(blank=True, null=True)
    fecha_pago_pedido = models.DateTimeField(blank=True, null=True)
    fecha_creacion_pedido = models.DateTimeField(db_default=TransactionNow())
    fecha_confirmacion_pedido = models.DateTimeField(blank=True, null=True)
    fecha_actualizacion_pedido = models.DateTimeField(db_default=TransactionNow())
    liberar_unidades_pedido = models.BooleanField(db_default=False)

    class Meta:
        managed = True
        db_table = 'pedidos'

# Modelos de UniBite. El DDL inicial nativo se instala mediante apps.infraestructura_bd.
from django.db import models
from django.db.models.functions import Lower
from django.contrib.postgres.functions import TransactionNow


class ResenasProductos(models.Model):
    id_resena_producto = models.BigAutoField(primary_key=True)
    id_pedido = models.OneToOneField('pedidos.Pedidos', models.DO_NOTHING, db_column='id_pedido')
    calificacion_resena_producto = models.IntegerField()
    comentario_resena_producto = models.TextField(blank=True, null=True)
    estado_resena_producto = models.BooleanField(db_default=True)
    fecha_creacion_resena_producto = models.DateTimeField(db_default=TransactionNow())
    fecha_actualizacion_resena_producto = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = True
        db_table = 'resenas_productos'

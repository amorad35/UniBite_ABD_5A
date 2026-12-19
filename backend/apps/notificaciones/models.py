# Modelos de UniBite. El DDL inicial nativo se instala mediante apps.infraestructura_bd.
from django.db import models
from django.db.models.functions import Lower
from django.contrib.postgres.functions import TransactionNow


class Notificaciones(models.Model):
    id_notificacion = models.BigAutoField(primary_key=True)
    id_usuario = models.ForeignKey('usuarios.Usuarios', models.DO_NOTHING, db_column='id_usuario')
    id_pedido = models.ForeignKey('pedidos.Pedidos', models.DO_NOTHING, db_column='id_pedido', blank=True, null=True)
    id_solicitud_negocio = models.ForeignKey('emprendimientos.SolicitudesNegocio', models.DO_NOTHING, db_column='id_solicitud_negocio', blank=True, null=True)
    id_publicacion = models.ForeignKey('publicaciones.Publicaciones', models.DO_NOTHING, db_column='id_publicacion', blank=True, null=True)
    titulo_notificacion = models.CharField(max_length=150)
    mensaje_notificacion = models.TextField()
    estado_notificacion = models.BooleanField(db_default=True)
    fecha_creacion_notificacion = models.DateTimeField(db_default=TransactionNow())
    fecha_lectura_notificacion = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = True
        db_table = 'notificaciones'

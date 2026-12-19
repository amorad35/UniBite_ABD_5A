# Modelos de UniBite. El DDL inicial nativo se instala mediante apps.infraestructura_bd.
from django.db import models
from django.db.models.functions import Lower
from django.contrib.postgres.functions import TransactionNow


class EstadosNegocio(models.Model):
    id_estado_negocio = models.BigAutoField(primary_key=True)
    nombre_estado_negocio = models.CharField(unique=True, max_length=50)
    descripcion_estado_negocio = models.CharField(max_length=250, blank=True, null=True)
    estado_estado_negocio = models.BooleanField(db_default=True)

    class Meta:
        managed = True
        db_table = 'estados_negocio'


class ModalidadesPago(models.Model):
    id_modalidad_pago = models.BigAutoField(primary_key=True)
    nombre_modalidad_pago = models.CharField(unique=True, max_length=50)
    descripcion_modalidad_pago = models.CharField(max_length=250, blank=True, null=True)
    estado_modalidad_pago = models.BooleanField(db_default=True)

    class Meta:
        managed = True
        db_table = 'modalidades_pago'


class Negocios(models.Model):
    id_negocio = models.BigAutoField(primary_key=True)
    id_usuario = models.OneToOneField('usuarios.Usuarios', models.DO_NOTHING, db_column='id_usuario')
    id_estado_negocio = models.ForeignKey('emprendimientos.EstadosNegocio', models.DO_NOTHING, db_column='id_estado_negocio')
    nombre_negocio = models.CharField(max_length=100)
    descripcion_negocio = models.TextField()
    logo_negocio = models.TextField(blank=True, null=True)
    portada_negocio = models.TextField(blank=True, null=True)
    telefono_negocio = models.CharField(max_length=20)
    fecha_creacion_negocio = models.DateTimeField(db_default=TransactionNow())
    fecha_actualizacion_negocio = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = True
        db_table = 'negocios'


class NegociosModalidadesPago(models.Model):
    pk = models.CompositePrimaryKey('id_negocio', 'id_modalidad_pago')
    id_negocio = models.ForeignKey('emprendimientos.Negocios', models.DO_NOTHING, db_column='id_negocio')
    id_modalidad_pago = models.ForeignKey('emprendimientos.ModalidadesPago', models.DO_NOTHING, db_column='id_modalidad_pago')
    instrucciones_negocio_modalidad_pago = models.TextField(blank=True, null=True)
    estado_negocio_modalidad_pago = models.BooleanField(db_default=True)
    fecha_registro_negocio_modalidad_pago = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = True
        db_table = 'negocios_modalidades_pago'


class SolicitudesNegocio(models.Model):
    id_solicitud_negocio = models.BigAutoField(primary_key=True)
    id_negocio = models.ForeignKey('emprendimientos.Negocios', models.DO_NOTHING, db_column='id_negocio')
    id_usuario_administrador = models.ForeignKey('usuarios.Usuarios', models.DO_NOTHING, db_column='id_usuario_administrador', blank=True, null=True)
    estado_solicitud_negocio = models.CharField(max_length=20, db_default='borrador')
    datos_solicitud_negocio = models.JSONField()
    observacion_solicitud_negocio = models.TextField(blank=True, null=True)
    fecha_envio_solicitud_negocio = models.DateTimeField(blank=True, null=True)
    fecha_resolucion_solicitud_negocio = models.DateTimeField(blank=True, null=True)
    fecha_creacion_solicitud_negocio = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = True
        db_table = 'solicitudes_negocio'
        constraints = [
            models.UniqueConstraint(fields=['id_negocio'], condition=models.Q(estado_solicitud_negocio__in=['borrador', 'pendiente']), name='uq_solicitud_negocio_activa'),
        ]

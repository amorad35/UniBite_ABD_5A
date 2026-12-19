# Modelos de UniBite. El DDL inicial nativo se instala mediante apps.infraestructura_bd.
from django.db import models
from django.db.models.functions import Lower
from django.contrib.postgres.functions import TransactionNow


class Auditoria(models.Model):
    id_auditoria = models.BigAutoField(primary_key=True)
    id_usuario = models.ForeignKey('usuarios.Usuarios', models.DO_NOTHING, db_column='id_usuario', blank=True, null=True)
    id_tipo_accion_auditoria = models.ForeignKey('auditoria.TiposAccionAuditoria', models.DO_NOTHING, db_column='id_tipo_accion_auditoria')
    tabla_auditoria = models.CharField(max_length=63)
    registro_auditoria = models.JSONField()
    datos_anteriores_auditoria = models.JSONField(blank=True, null=True)
    datos_nuevos_auditoria = models.JSONField(blank=True, null=True)
    descripcion_auditoria = models.TextField(blank=True, null=True)
    origen_auditoria = models.CharField(max_length=20)
    fecha_auditoria = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = True
        db_table = 'auditoria'


class TiposAccionAuditoria(models.Model):
    id_tipo_accion_auditoria = models.BigAutoField(primary_key=True)
    codigo_tipo_accion_auditoria = models.CharField(unique=True, max_length=80)
    nombre_tipo_accion_auditoria = models.CharField(max_length=100)
    descripcion_tipo_accion_auditoria = models.CharField(max_length=250, blank=True, null=True)
    estado_tipo_accion_auditoria = models.BooleanField(db_default=True)

    class Meta:
        managed = True
        db_table = 'tipos_accion_auditoria'

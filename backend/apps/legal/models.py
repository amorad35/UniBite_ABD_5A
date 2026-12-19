# Modelos de UniBite. El DDL inicial nativo se instala mediante apps.infraestructura_bd.
from django.db import models
from django.db.models.functions import Lower
from django.contrib.postgres.functions import TransactionNow


class DocumentosLegales(models.Model):
    id_documento_legal = models.BigAutoField(primary_key=True)
    tipo_documento_legal = models.CharField(max_length=40)
    codigo_documento_legal = models.CharField(max_length=80)
    titulo_documento_legal = models.CharField(max_length=150)
    version_documento_legal = models.CharField(max_length=30)
    contenido_documento_legal = models.TextField()
    fecha_publicacion_documento_legal = models.DateTimeField(db_default=TransactionNow())
    fecha_vigencia_documento_legal = models.DateTimeField()
    activo_documento_legal = models.BooleanField(db_default=True)

    class Meta:
        managed = True
        db_table = 'documentos_legales'
        unique_together = (('tipo_documento_legal', 'codigo_documento_legal', 'fecha_vigencia_documento_legal'), ('tipo_documento_legal', 'codigo_documento_legal', 'version_documento_legal'),)


class RegistrosLegales(models.Model):
    id_registro_legal = models.BigAutoField(primary_key=True)
    id_usuario = models.ForeignKey('usuarios.Usuarios', models.DO_NOTHING, db_column='id_usuario')
    id_documento_legal = models.ForeignKey('legal.DocumentosLegales', models.DO_NOTHING, db_column='id_documento_legal')
    accion_registro_legal = models.CharField(max_length=20)
    fecha_registro_legal = models.DateTimeField(db_default=models.Func(function='clock_timestamp', output_field=models.DateTimeField()))

    class Meta:
        managed = True
        db_table = 'registros_legales'

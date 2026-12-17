# Modelos existentes en PostgreSQL. No ejecutar migraciones de creacion.
from django.db import models
from django.db.models.functions import Lower
from django.contrib.postgres.functions import TransactionNow


class ConfiguracionLanding(models.Model):
    id_configuracion_landing = models.BigIntegerField(primary_key=True, db_default=1)
    titulo_principal = models.CharField(max_length=150)
    subtitulo_principal = models.CharField(max_length=150, blank=True, null=True)
    descripcion = models.TextField()
    anuncio = models.TextField(blank=True, null=True)
    mostrar_anuncio = models.BooleanField(db_default=False)
    correo_contacto = models.CharField(max_length=254, blank=True, null=True)
    id_usuario = models.ForeignKey('usuarios.Usuarios', models.DO_NOTHING, db_column='id_usuario', blank=True, null=True)
    fecha_actualizacion = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = False
        db_table = 'configuracion_landing'

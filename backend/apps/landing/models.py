# Modelos de UniBite. El DDL inicial nativo se instala mediante apps.infraestructura_bd.
from django.db import models
from django.db.models.functions import Lower
from django.contrib.postgres.functions import TransactionNow


class ConfiguracionLanding(models.Model):
    id_configuracion_landing = models.BigIntegerField(primary_key=True, db_default=1)
    dias_destacados = models.IntegerField(db_default=30)
    cantidad_destacados = models.IntegerField(db_default=4)
    borrador_landing = models.JSONField(blank=True, null=True)
    version_publicada = models.BigIntegerField(db_default=1)
    revision_borrador = models.BigIntegerField(db_default=0)
    fecha_publicacion_landing = models.DateTimeField(blank=True, null=True)
    titulo_principal = models.CharField(max_length=150)
    subtitulo_principal = models.CharField(max_length=150, blank=True, null=True)
    descripcion = models.TextField()
    anuncio = models.TextField(blank=True, null=True)
    mostrar_anuncio = models.BooleanField(db_default=False)
    correo_contacto = models.CharField(max_length=254, blank=True, null=True)
    id_usuario = models.ForeignKey('usuarios.Usuarios', models.DO_NOTHING, db_column='id_usuario', blank=True, null=True)
    fecha_actualizacion = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = True
        db_table = 'configuracion_landing'


class SeccionesLanding(models.Model):
    id_seccion_landing = models.BigAutoField(primary_key=True)
    clave_seccion_landing = models.CharField(max_length=30, unique=True)
    etiqueta_seccion_landing = models.CharField(max_length=80, blank=True, null=True)
    titulo_seccion_landing = models.CharField(max_length=150)
    subtitulo_seccion_landing = models.CharField(max_length=500, blank=True, null=True)
    texto_boton_seccion_landing = models.CharField(max_length=60, blank=True, null=True)
    enlace_boton_seccion_landing = models.CharField(max_length=250, blank=True, null=True)
    imagen_seccion_landing = models.TextField(blank=True, null=True)
    imagen_secundaria_seccion_landing = models.TextField(blank=True, null=True)
    orden_seccion_landing = models.IntegerField()
    visible_seccion_landing = models.BooleanField(db_default=True)
    id_usuario_actualiza = models.ForeignKey('usuarios.Usuarios', models.DO_NOTHING, db_column='id_usuario_actualiza', blank=True, null=True)
    fecha_actualizacion_seccion_landing = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = True
        db_table = 'secciones_landing'


class RecomendacionesLanding(models.Model):
    id_recomendacion_landing = models.BigAutoField(primary_key=True)
    titulo_recomendacion_landing = models.CharField(max_length=120)
    texto_recomendacion_landing = models.CharField(max_length=400)
    autor_recomendacion_landing = models.CharField(max_length=100, blank=True, null=True)
    icono_recomendacion_landing = models.CharField(max_length=8, blank=True, null=True)
    id_producto = models.ForeignKey('productos.Productos', models.DO_NOTHING, db_column='id_producto', blank=True, null=True)
    orden_recomendacion_landing = models.IntegerField()
    visible_recomendacion_landing = models.BooleanField(db_default=True)
    id_usuario_registra = models.ForeignKey('usuarios.Usuarios', models.DO_NOTHING, db_column='id_usuario_registra', blank=True, null=True)
    fecha_creacion_recomendacion_landing = models.DateTimeField(db_default=TransactionNow())
    fecha_actualizacion_recomendacion_landing = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = True
        db_table = 'recomendaciones_landing'

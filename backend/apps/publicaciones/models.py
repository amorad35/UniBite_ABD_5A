# Modelos de UniBite. El DDL inicial nativo se instala mediante apps.infraestructura_bd.
from django.db import models
from django.db.models.functions import Lower
from django.contrib.postgres.functions import TransactionNow


class DetallePublicacion(models.Model):
    id_detalle_publicacion = models.BigAutoField(primary_key=True)
    id_publicacion = models.ForeignKey('publicaciones.Publicaciones', models.DO_NOTHING, db_column='id_publicacion')
    id_variante_producto = models.ForeignKey('productos.VariantesProducto', models.DO_NOTHING, db_column='id_variante_producto', blank=True, null=True)
    precio_detalle_publicacion = models.DecimalField(max_digits=10, decimal_places=2)
    estado_detalle_publicacion = models.BooleanField(db_default=True)

    class Meta:
        managed = True
        db_table = 'detalle_publicacion'
        constraints = [
            models.UniqueConstraint(fields=['id_publicacion', 'id_variante_producto'], nulls_distinct=False, name='detalle_publicacion_id_publicacion_id_variante_producto_key'),
        ]


class LugaresEntrega(models.Model):
    id_lugar_entrega = models.BigAutoField(primary_key=True)
    ruta_imagen_lugar_entrega = models.TextField(blank=True, null=True)
    nombre_lugar_entrega = models.CharField(unique=True, max_length=100)
    descripcion_lugar_entrega = models.CharField(max_length=250, blank=True, null=True)
    estado_lugar_entrega = models.BooleanField(db_default=True)

    class Meta:
        managed = True
        db_table = 'lugares_entrega'


class Publicaciones(models.Model):
    id_publicacion = models.BigAutoField(primary_key=True)
    id_producto = models.ForeignKey('productos.Productos', models.DO_NOTHING, db_column='id_producto')
    id_lugar_entrega = models.ForeignKey('publicaciones.LugaresEntrega', models.DO_NOTHING, db_column='id_lugar_entrega')
    id_tipo_disponibilidad = models.ForeignKey('publicaciones.TiposDisponibilidad', models.DO_NOTHING, db_column='id_tipo_disponibilidad')
    titulo_publicacion = models.CharField(max_length=150)
    descripcion_publicacion = models.TextField(blank=True, null=True)
    cantidad_limite_publicacion = models.IntegerField()
    mostrar_disponibilidad_publicacion = models.BooleanField(db_default=False)
    indicaciones_entrega_publicacion = models.TextField(blank=True, null=True)
    fecha_limite_solicitud_publicacion = models.DateTimeField()
    fecha_limite_resolucion_publicacion = models.DateTimeField()
    fecha_entrega_publicacion = models.DateTimeField()
    fecha_limite_retiro_publicacion = models.DateTimeField()
    estado_publicacion = models.CharField(max_length=20, db_default='borrador')
    fecha_creacion_publicacion = models.DateTimeField(db_default=TransactionNow())
    fecha_actualizacion_publicacion = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = True
        db_table = 'publicaciones'
        constraints = [
            models.CheckConstraint(
                condition=models.Q(
                    fecha_limite_solicitud_publicacion__lt=models.F('fecha_limite_resolucion_publicacion'),
                    fecha_limite_resolucion_publicacion__lt=models.F('fecha_entrega_publicacion'),
                    fecha_entrega_publicacion__lt=models.F('fecha_limite_retiro_publicacion'),
                ),
                name='ck_publicaciones_horarios_estrictos',
            ),
        ]


class TiposDisponibilidad(models.Model):
    id_tipo_disponibilidad = models.BigAutoField(primary_key=True)
    nombre_tipo_disponibilidad = models.CharField(unique=True, max_length=50)
    descripcion_tipo_disponibilidad = models.CharField(max_length=250)
    permite_exceder_tipo_disponibilidad = models.BooleanField()
    estado_tipo_disponibilidad = models.BooleanField(db_default=True)

    class Meta:
        managed = True
        db_table = 'tipos_disponibilidad'

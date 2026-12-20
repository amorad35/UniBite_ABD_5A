# Modelos de UniBite. El DDL inicial nativo se instala mediante apps.infraestructura_bd.
from django.db import models
from django.db.models.functions import Lower
from django.contrib.postgres.functions import TransactionNow


class Categorias(models.Model):
    id_categoria = models.BigAutoField(primary_key=True)
    nombre_categoria = models.CharField(unique=True, max_length=80)
    descripcion_categoria = models.CharField(max_length=250, blank=True, null=True)
    estado_categoria = models.BooleanField(db_default=True)

    class Meta:
        managed = True
        db_table = 'categorias'


class ImagenesProductos(models.Model):
    id_imagen_producto = models.BigAutoField(primary_key=True)
    id_producto = models.ForeignKey('productos.Productos', models.DO_NOTHING, db_column='id_producto')
    ruta_imagen_producto = models.TextField()
    orden_imagen_producto = models.IntegerField()
    principal_imagen_producto = models.BooleanField(db_default=False)
    estado_imagen_producto = models.BooleanField(db_default=True)
    fecha_registro_imagen_producto = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = True
        db_table = 'imagenes_productos'
        constraints = [
            models.UniqueConstraint(fields=['id_producto'], condition=models.Q(principal_imagen_producto=True, estado_imagen_producto=True), name='uq_imagen_principal_activa'),
        ]


class Productos(models.Model):
    id_producto = models.BigAutoField(primary_key=True)
    id_negocio = models.ForeignKey('emprendimientos.Negocios', models.DO_NOTHING, db_column='id_negocio')
    id_categoria = models.ForeignKey('productos.Categorias', models.DO_NOTHING, db_column='id_categoria')
    nombre_producto = models.CharField(max_length=100)
    descripcion_producto = models.TextField()
    presentacion_venta_producto = models.CharField(max_length=10, choices=[('unidad', 'Unidad'), ('porción', 'Porción'), ('vaso', 'Vaso'), ('paquete', 'Paquete')], blank=True, default='', db_default='')
    ingredientes_producto = models.TextField(blank=True, default='', db_default='')
    alergenos_producto = models.TextField(blank=True, default='', db_default='')
    conservacion_producto = models.TextField(blank=True, default='', db_default='')
    precio_producto = models.DecimalField(max_digits=10, decimal_places=2)
    estado_producto = models.BooleanField(db_default=True)
    fecha_creacion_producto = models.DateTimeField(db_default=TransactionNow())
    fecha_actualizacion_producto = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = True
        db_table = 'productos'


class VariantesProducto(models.Model):
    id_variante_producto = models.BigAutoField(primary_key=True)
    id_producto = models.ForeignKey('productos.Productos', models.DO_NOTHING, db_column='id_producto')
    nombre_variante_producto = models.CharField(max_length=100)
    descripcion_variante_producto = models.CharField(max_length=250, blank=True, null=True)
    precio_variante_producto = models.DecimalField(max_digits=10, decimal_places=2)
    estado_variante_producto = models.BooleanField(db_default=True)
    fecha_creacion_variante_producto = models.DateTimeField(db_default=TransactionNow())
    fecha_actualizacion_variante_producto = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = True
        db_table = 'variantes_producto'
        unique_together = (('id_producto', 'nombre_variante_producto'),)

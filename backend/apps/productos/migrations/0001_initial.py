import django.contrib.postgres.functions
import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ("infraestructura_bd", "0001_base_v31"),
        ('emprendimientos', '0001_initial'),
    ]

    operations = [migrations.SeparateDatabaseAndState(database_operations=[], state_operations=[
        migrations.CreateModel(
            name='Categorias',
            fields=[
                ('id_categoria', models.BigAutoField(primary_key=True, serialize=False)),
                ('nombre_categoria', models.CharField(max_length=80, unique=True)),
                ('descripcion_categoria', models.CharField(blank=True, max_length=250, null=True)),
                ('estado_categoria', models.BooleanField(db_default=True)),
            ],
            options={
                'db_table': 'categorias',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='Productos',
            fields=[
                ('id_producto', models.BigAutoField(primary_key=True, serialize=False)),
                ('nombre_producto', models.CharField(max_length=100)),
                ('descripcion_producto', models.TextField()),
                ('precio_producto', models.DecimalField(decimal_places=2, max_digits=10)),
                ('estado_producto', models.BooleanField(db_default=True)),
                ('fecha_creacion_producto', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('fecha_actualizacion_producto', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('id_categoria', models.ForeignKey(db_column='id_categoria', on_delete=django.db.models.deletion.DO_NOTHING, to='productos.categorias')),
                ('id_negocio', models.ForeignKey(db_column='id_negocio', on_delete=django.db.models.deletion.DO_NOTHING, to='emprendimientos.negocios')),
            ],
            options={
                'db_table': 'productos',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='ImagenesProductos',
            fields=[
                ('id_imagen_producto', models.BigAutoField(primary_key=True, serialize=False)),
                ('ruta_imagen_producto', models.TextField()),
                ('orden_imagen_producto', models.IntegerField()),
                ('principal_imagen_producto', models.BooleanField(db_default=False)),
                ('estado_imagen_producto', models.BooleanField(db_default=True)),
                ('fecha_registro_imagen_producto', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('id_producto', models.ForeignKey(db_column='id_producto', on_delete=django.db.models.deletion.DO_NOTHING, to='productos.productos')),
            ],
            options={
                'db_table': 'imagenes_productos',
                'managed': True,
                'constraints': [models.UniqueConstraint(condition=models.Q(('estado_imagen_producto', True), ('principal_imagen_producto', True)), fields=('id_producto',), name='uq_imagen_principal_activa')],
            },
        ),
        migrations.CreateModel(
            name='VariantesProducto',
            fields=[
                ('id_variante_producto', models.BigAutoField(primary_key=True, serialize=False)),
                ('nombre_variante_producto', models.CharField(max_length=100)),
                ('descripcion_variante_producto', models.CharField(blank=True, max_length=250, null=True)),
                ('precio_variante_producto', models.DecimalField(decimal_places=2, max_digits=10)),
                ('estado_variante_producto', models.BooleanField(db_default=True)),
                ('fecha_creacion_variante_producto', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('fecha_actualizacion_variante_producto', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('id_producto', models.ForeignKey(db_column='id_producto', on_delete=django.db.models.deletion.DO_NOTHING, to='productos.productos')),
            ],
            options={
                'db_table': 'variantes_producto',
                'managed': True,
                'unique_together': {('id_producto', 'nombre_variante_producto')},
            },
        ),
    ])]

import django.contrib.postgres.functions
import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ("infraestructura_bd", "0001_base_v31"),
        ('productos', '0001_initial'),
    ]

    operations = [migrations.SeparateDatabaseAndState(database_operations=[], state_operations=[
        migrations.CreateModel(
            name='LugaresEntrega',
            fields=[
                ('id_lugar_entrega', models.BigAutoField(primary_key=True, serialize=False)),
                ('ruta_imagen_lugar_entrega', models.TextField(blank=True, null=True)),
                ('nombre_lugar_entrega', models.CharField(max_length=100, unique=True)),
                ('descripcion_lugar_entrega', models.CharField(blank=True, max_length=250, null=True)),
                ('estado_lugar_entrega', models.BooleanField(db_default=True)),
            ],
            options={
                'db_table': 'lugares_entrega',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='TiposDisponibilidad',
            fields=[
                ('id_tipo_disponibilidad', models.BigAutoField(primary_key=True, serialize=False)),
                ('nombre_tipo_disponibilidad', models.CharField(max_length=50, unique=True)),
                ('descripcion_tipo_disponibilidad', models.CharField(max_length=250)),
                ('permite_exceder_tipo_disponibilidad', models.BooleanField()),
                ('estado_tipo_disponibilidad', models.BooleanField(db_default=True)),
            ],
            options={
                'db_table': 'tipos_disponibilidad',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='Publicaciones',
            fields=[
                ('id_publicacion', models.BigAutoField(primary_key=True, serialize=False)),
                ('titulo_publicacion', models.CharField(max_length=150)),
                ('descripcion_publicacion', models.TextField(blank=True, null=True)),
                ('cantidad_limite_publicacion', models.IntegerField()),
                ('mostrar_disponibilidad_publicacion', models.BooleanField(db_default=False)),
                ('indicaciones_entrega_publicacion', models.TextField(blank=True, null=True)),
                ('fecha_limite_solicitud_publicacion', models.DateTimeField()),
                ('fecha_limite_resolucion_publicacion', models.DateTimeField()),
                ('fecha_entrega_publicacion', models.DateTimeField()),
                ('fecha_limite_retiro_publicacion', models.DateTimeField()),
                ('estado_publicacion', models.CharField(db_default='borrador', max_length=20)),
                ('fecha_creacion_publicacion', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('fecha_actualizacion_publicacion', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('id_lugar_entrega', models.ForeignKey(db_column='id_lugar_entrega', on_delete=django.db.models.deletion.DO_NOTHING, to='publicaciones.lugaresentrega')),
                ('id_producto', models.ForeignKey(db_column='id_producto', on_delete=django.db.models.deletion.DO_NOTHING, to='productos.productos')),
                ('id_tipo_disponibilidad', models.ForeignKey(db_column='id_tipo_disponibilidad', on_delete=django.db.models.deletion.DO_NOTHING, to='publicaciones.tiposdisponibilidad')),
            ],
            options={
                'db_table': 'publicaciones',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='DetallePublicacion',
            fields=[
                ('id_detalle_publicacion', models.BigAutoField(primary_key=True, serialize=False)),
                ('precio_detalle_publicacion', models.DecimalField(decimal_places=2, max_digits=10)),
                ('estado_detalle_publicacion', models.BooleanField(db_default=True)),
                ('id_variante_producto', models.ForeignKey(blank=True, db_column='id_variante_producto', null=True, on_delete=django.db.models.deletion.DO_NOTHING, to='productos.variantesproducto')),
                ('id_publicacion', models.ForeignKey(db_column='id_publicacion', on_delete=django.db.models.deletion.DO_NOTHING, to='publicaciones.publicaciones')),
            ],
            options={
                'db_table': 'detalle_publicacion',
                'managed': True,
                'constraints': [models.UniqueConstraint(fields=('id_publicacion', 'id_variante_producto'), name='detalle_publicacion_id_publicacion_id_variante_producto_key', nulls_distinct=False)],
            },
        ),
    ])]

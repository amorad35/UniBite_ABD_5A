import django.contrib.postgres.functions
import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ("infraestructura_bd", "0001_base_v31"),
    ]

    operations = [migrations.SeparateDatabaseAndState(database_operations=[], state_operations=[
        migrations.CreateModel(
            name='EstadosNegocio',
            fields=[
                ('id_estado_negocio', models.BigAutoField(primary_key=True, serialize=False)),
                ('nombre_estado_negocio', models.CharField(max_length=50, unique=True)),
                ('descripcion_estado_negocio', models.CharField(blank=True, max_length=250, null=True)),
                ('estado_estado_negocio', models.BooleanField(db_default=True)),
            ],
            options={
                'db_table': 'estados_negocio',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='ModalidadesPago',
            fields=[
                ('id_modalidad_pago', models.BigAutoField(primary_key=True, serialize=False)),
                ('nombre_modalidad_pago', models.CharField(max_length=50, unique=True)),
                ('descripcion_modalidad_pago', models.CharField(blank=True, max_length=250, null=True)),
                ('estado_modalidad_pago', models.BooleanField(db_default=True)),
            ],
            options={
                'db_table': 'modalidades_pago',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='NegociosModalidadesPago',
            fields=[
                ('pk', models.CompositePrimaryKey('id_negocio', 'id_modalidad_pago', blank=True, editable=False, primary_key=True, serialize=False)),
                ('instrucciones_negocio_modalidad_pago', models.TextField(blank=True, null=True)),
                ('estado_negocio_modalidad_pago', models.BooleanField(db_default=True)),
                ('fecha_registro_negocio_modalidad_pago', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
            ],
            options={
                'db_table': 'negocios_modalidades_pago',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='SolicitudesNegocio',
            fields=[
                ('id_solicitud_negocio', models.BigAutoField(primary_key=True, serialize=False)),
                ('estado_solicitud_negocio', models.CharField(db_default='borrador', max_length=20)),
                ('datos_solicitud_negocio', models.JSONField()),
                ('observacion_solicitud_negocio', models.TextField(blank=True, null=True)),
                ('fecha_envio_solicitud_negocio', models.DateTimeField(blank=True, null=True)),
                ('fecha_resolucion_solicitud_negocio', models.DateTimeField(blank=True, null=True)),
                ('fecha_creacion_solicitud_negocio', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
            ],
            options={
                'db_table': 'solicitudes_negocio',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='Negocios',
            fields=[
                ('id_negocio', models.BigAutoField(primary_key=True, serialize=False)),
                ('nombre_negocio', models.CharField(max_length=100)),
                ('descripcion_negocio', models.TextField()),
                ('logo_negocio', models.TextField(blank=True, null=True)),
                ('portada_negocio', models.TextField(blank=True, null=True)),
                ('telefono_negocio', models.CharField(max_length=20)),
                ('fecha_creacion_negocio', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('fecha_actualizacion_negocio', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('id_estado_negocio', models.ForeignKey(db_column='id_estado_negocio', on_delete=django.db.models.deletion.DO_NOTHING, to='emprendimientos.estadosnegocio')),
            ],
            options={
                'db_table': 'negocios',
                'managed': True,
            },
        ),
    ])]

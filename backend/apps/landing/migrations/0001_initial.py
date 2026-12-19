import django.contrib.postgres.functions
import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ("infraestructura_bd", "0001_base_v31"),
        ('productos', '0001_initial'),
        ('usuarios', '0001_initial'),
    ]

    operations = [migrations.SeparateDatabaseAndState(database_operations=[], state_operations=[
        migrations.CreateModel(
            name='ConfiguracionLanding',
            fields=[
                ('id_configuracion_landing', models.BigIntegerField(db_default=1, primary_key=True, serialize=False)),
                ('dias_destacados', models.IntegerField(db_default=30)),
                ('cantidad_destacados', models.IntegerField(db_default=4)),
                ('borrador_landing', models.JSONField(blank=True, null=True)),
                ('version_publicada', models.BigIntegerField(db_default=1)),
                ('revision_borrador', models.BigIntegerField(db_default=0)),
                ('fecha_publicacion_landing', models.DateTimeField(blank=True, null=True)),
                ('titulo_principal', models.CharField(max_length=150)),
                ('subtitulo_principal', models.CharField(blank=True, max_length=150, null=True)),
                ('descripcion', models.TextField()),
                ('anuncio', models.TextField(blank=True, null=True)),
                ('mostrar_anuncio', models.BooleanField(db_default=False)),
                ('correo_contacto', models.CharField(blank=True, max_length=254, null=True)),
                ('fecha_actualizacion', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('id_usuario', models.ForeignKey(blank=True, db_column='id_usuario', null=True, on_delete=django.db.models.deletion.DO_NOTHING, to='usuarios.usuarios')),
            ],
            options={
                'db_table': 'configuracion_landing',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='RecomendacionesLanding',
            fields=[
                ('id_recomendacion_landing', models.BigAutoField(primary_key=True, serialize=False)),
                ('titulo_recomendacion_landing', models.CharField(max_length=120)),
                ('texto_recomendacion_landing', models.CharField(max_length=400)),
                ('autor_recomendacion_landing', models.CharField(blank=True, max_length=100, null=True)),
                ('icono_recomendacion_landing', models.CharField(blank=True, max_length=8, null=True)),
                ('orden_recomendacion_landing', models.IntegerField()),
                ('visible_recomendacion_landing', models.BooleanField(db_default=True)),
                ('fecha_creacion_recomendacion_landing', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('fecha_actualizacion_recomendacion_landing', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('id_producto', models.ForeignKey(blank=True, db_column='id_producto', null=True, on_delete=django.db.models.deletion.DO_NOTHING, to='productos.productos')),
                ('id_usuario_registra', models.ForeignKey(blank=True, db_column='id_usuario_registra', null=True, on_delete=django.db.models.deletion.DO_NOTHING, to='usuarios.usuarios')),
            ],
            options={
                'db_table': 'recomendaciones_landing',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='SeccionesLanding',
            fields=[
                ('id_seccion_landing', models.BigAutoField(primary_key=True, serialize=False)),
                ('clave_seccion_landing', models.CharField(max_length=30, unique=True)),
                ('etiqueta_seccion_landing', models.CharField(blank=True, max_length=80, null=True)),
                ('titulo_seccion_landing', models.CharField(max_length=150)),
                ('subtitulo_seccion_landing', models.CharField(blank=True, max_length=500, null=True)),
                ('texto_boton_seccion_landing', models.CharField(blank=True, max_length=60, null=True)),
                ('enlace_boton_seccion_landing', models.CharField(blank=True, max_length=250, null=True)),
                ('imagen_seccion_landing', models.TextField(blank=True, null=True)),
                ('imagen_secundaria_seccion_landing', models.TextField(blank=True, null=True)),
                ('orden_seccion_landing', models.IntegerField()),
                ('visible_seccion_landing', models.BooleanField(db_default=True)),
                ('fecha_actualizacion_seccion_landing', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('id_usuario_actualiza', models.ForeignKey(blank=True, db_column='id_usuario_actualiza', null=True, on_delete=django.db.models.deletion.DO_NOTHING, to='usuarios.usuarios')),
            ],
            options={
                'db_table': 'secciones_landing',
                'managed': True,
            },
        ),
    ])]

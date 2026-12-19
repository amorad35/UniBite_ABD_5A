import django.contrib.postgres.functions
import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ("infraestructura_bd", "0001_base_v31"),
        ('usuarios', '0001_initial'),
    ]

    operations = [migrations.SeparateDatabaseAndState(database_operations=[], state_operations=[
        migrations.CreateModel(
            name='DocumentosLegales',
            fields=[
                ('id_documento_legal', models.BigAutoField(primary_key=True, serialize=False)),
                ('tipo_documento_legal', models.CharField(max_length=40)),
                ('codigo_documento_legal', models.CharField(max_length=80)),
                ('titulo_documento_legal', models.CharField(max_length=150)),
                ('version_documento_legal', models.CharField(max_length=30)),
                ('contenido_documento_legal', models.TextField()),
                ('fecha_publicacion_documento_legal', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('fecha_vigencia_documento_legal', models.DateTimeField()),
                ('activo_documento_legal', models.BooleanField(db_default=True)),
            ],
            options={
                'db_table': 'documentos_legales',
                'managed': True,
                'unique_together': {('tipo_documento_legal', 'codigo_documento_legal', 'fecha_vigencia_documento_legal'), ('tipo_documento_legal', 'codigo_documento_legal', 'version_documento_legal')},
            },
        ),
        migrations.CreateModel(
            name='RegistrosLegales',
            fields=[
                ('id_registro_legal', models.BigAutoField(primary_key=True, serialize=False)),
                ('accion_registro_legal', models.CharField(max_length=20)),
                ('fecha_registro_legal', models.DateTimeField(db_default=models.Func(function='clock_timestamp', output_field=models.DateTimeField()))),
                ('id_documento_legal', models.ForeignKey(db_column='id_documento_legal', on_delete=django.db.models.deletion.DO_NOTHING, to='legal.documentoslegales')),
                ('id_usuario', models.ForeignKey(db_column='id_usuario', on_delete=django.db.models.deletion.DO_NOTHING, to='usuarios.usuarios')),
            ],
            options={
                'db_table': 'registros_legales',
                'managed': True,
            },
        ),
    ])]

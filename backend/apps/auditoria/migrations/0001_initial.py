import django.contrib.postgres.functions
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ("infraestructura_bd", "0001_base_v31"),
    ]

    operations = [migrations.SeparateDatabaseAndState(database_operations=[], state_operations=[
        migrations.CreateModel(
            name='Auditoria',
            fields=[
                ('id_auditoria', models.BigAutoField(primary_key=True, serialize=False)),
                ('tabla_auditoria', models.CharField(max_length=63)),
                ('registro_auditoria', models.JSONField()),
                ('datos_anteriores_auditoria', models.JSONField(blank=True, null=True)),
                ('datos_nuevos_auditoria', models.JSONField(blank=True, null=True)),
                ('descripcion_auditoria', models.TextField(blank=True, null=True)),
                ('origen_auditoria', models.CharField(max_length=20)),
                ('fecha_auditoria', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
            ],
            options={
                'db_table': 'auditoria',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='TiposAccionAuditoria',
            fields=[
                ('id_tipo_accion_auditoria', models.BigAutoField(primary_key=True, serialize=False)),
                ('codigo_tipo_accion_auditoria', models.CharField(max_length=80, unique=True)),
                ('nombre_tipo_accion_auditoria', models.CharField(max_length=100)),
                ('descripcion_tipo_accion_auditoria', models.CharField(blank=True, max_length=250, null=True)),
                ('estado_tipo_accion_auditoria', models.BooleanField(db_default=True)),
            ],
            options={
                'db_table': 'tipos_accion_auditoria',
                'managed': True,
            },
        ),
    ])]

import django.contrib.postgres.functions
import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ("infraestructura_bd", "0001_base_v31"),
        ('emprendimientos', '0002_initial'),
        ('pedidos', '0001_initial'),
        ('publicaciones', '0001_initial'),
        ('usuarios', '0001_initial'),
    ]

    operations = [migrations.SeparateDatabaseAndState(database_operations=[], state_operations=[
        migrations.CreateModel(
            name='Notificaciones',
            fields=[
                ('id_notificacion', models.BigAutoField(primary_key=True, serialize=False)),
                ('titulo_notificacion', models.CharField(max_length=150)),
                ('mensaje_notificacion', models.TextField()),
                ('estado_notificacion', models.BooleanField(db_default=True)),
                ('fecha_creacion_notificacion', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('fecha_lectura_notificacion', models.DateTimeField(blank=True, null=True)),
                ('id_pedido', models.ForeignKey(blank=True, db_column='id_pedido', null=True, on_delete=django.db.models.deletion.DO_NOTHING, to='pedidos.pedidos')),
                ('id_publicacion', models.ForeignKey(blank=True, db_column='id_publicacion', null=True, on_delete=django.db.models.deletion.DO_NOTHING, to='publicaciones.publicaciones')),
                ('id_solicitud_negocio', models.ForeignKey(blank=True, db_column='id_solicitud_negocio', null=True, on_delete=django.db.models.deletion.DO_NOTHING, to='emprendimientos.solicitudesnegocio')),
                ('id_usuario', models.ForeignKey(db_column='id_usuario', on_delete=django.db.models.deletion.DO_NOTHING, to='usuarios.usuarios')),
            ],
            options={
                'db_table': 'notificaciones',
                'managed': True,
            },
        ),
    ])]

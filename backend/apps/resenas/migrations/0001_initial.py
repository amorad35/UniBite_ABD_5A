import django.contrib.postgres.functions
import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ("infraestructura_bd", "0001_base_v31"),
        ('pedidos', '0001_initial'),
    ]

    operations = [migrations.SeparateDatabaseAndState(database_operations=[], state_operations=[
        migrations.CreateModel(
            name='ResenasProductos',
            fields=[
                ('id_resena_producto', models.BigAutoField(primary_key=True, serialize=False)),
                ('calificacion_resena_producto', models.IntegerField()),
                ('comentario_resena_producto', models.TextField(blank=True, null=True)),
                ('estado_resena_producto', models.BooleanField(db_default=True)),
                ('fecha_creacion_resena_producto', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('fecha_actualizacion_resena_producto', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('id_pedido', models.OneToOneField(db_column='id_pedido', on_delete=django.db.models.deletion.DO_NOTHING, to='pedidos.pedidos')),
            ],
            options={
                'db_table': 'resenas_productos',
                'managed': True,
            },
        ),
    ])]

import django.contrib.postgres.functions
import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ("infraestructura_bd", "0001_base_v31"),
        ('emprendimientos', '0002_initial'),
        ('publicaciones', '0001_initial'),
        ('usuarios', '0001_initial'),
    ]

    operations = [migrations.SeparateDatabaseAndState(database_operations=[], state_operations=[
        migrations.CreateModel(
            name='EstadosPedido',
            fields=[
                ('id_estado_pedido', models.BigAutoField(primary_key=True, serialize=False)),
                ('nombre_estado_pedido', models.CharField(max_length=50, unique=True)),
                ('descripcion_estado_pedido', models.CharField(max_length=250)),
                ('estado_final_estado_pedido', models.BooleanField(db_default=False)),
                ('estado_estado_pedido', models.BooleanField(db_default=True)),
            ],
            options={
                'db_table': 'estados_pedido',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='Pedidos',
            fields=[
                ('id_pedido', models.BigAutoField(primary_key=True, serialize=False)),
                ('codigo_pedido', models.CharField(db_default=models.Func(function='unibite.fn_generar_codigo_pedido', output_field=models.CharField(max_length=20)), max_length=20, unique=True)),
                ('observacion_pedido', models.TextField(blank=True, null=True)),
                ('fecha_pago_pedido', models.DateTimeField(blank=True, null=True)),
                ('fecha_creacion_pedido', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('fecha_confirmacion_pedido', models.DateTimeField(blank=True, null=True)),
                ('fecha_actualizacion_pedido', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('liberar_unidades_pedido', models.BooleanField(db_default=False)),
                ('id_estado_pedido', models.ForeignKey(db_column='id_estado_pedido', on_delete=django.db.models.deletion.DO_NOTHING, to='pedidos.estadospedido')),
                ('id_modalidad_pago', models.ForeignKey(blank=True, db_column='id_modalidad_pago', null=True, on_delete=django.db.models.deletion.DO_NOTHING, to='emprendimientos.modalidadespago')),
                ('id_publicacion', models.ForeignKey(db_column='id_publicacion', on_delete=django.db.models.deletion.DO_NOTHING, to='publicaciones.publicaciones')),
                ('id_usuario', models.ForeignKey(db_column='id_usuario', on_delete=django.db.models.deletion.DO_NOTHING, to='usuarios.usuarios')),
            ],
            options={
                'db_table': 'pedidos',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='HistorialEstadosPedido',
            fields=[
                ('id_historial_estado_pedido', models.BigAutoField(primary_key=True, serialize=False)),
                ('observacion_historial_estado_pedido', models.TextField(blank=True, null=True)),
                ('fecha_historial_estado_pedido', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('id_estado_pedido_anterior', models.ForeignKey(blank=True, db_column='id_estado_pedido_anterior', null=True, on_delete=django.db.models.deletion.DO_NOTHING, to='pedidos.estadospedido')),
                ('id_estado_pedido_nuevo', models.ForeignKey(db_column='id_estado_pedido_nuevo', on_delete=django.db.models.deletion.DO_NOTHING, related_name='historialestadospedido_id_estado_pedido_nuevo_set', to='pedidos.estadospedido')),
                ('id_usuario', models.ForeignKey(blank=True, db_column='id_usuario', null=True, on_delete=django.db.models.deletion.DO_NOTHING, to='usuarios.usuarios')),
                ('id_pedido', models.ForeignKey(db_column='id_pedido', on_delete=django.db.models.deletion.DO_NOTHING, to='pedidos.pedidos')),
            ],
            options={
                'db_table': 'historial_estados_pedido',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='Contrapropuestas',
            fields=[
                ('id_contrapropuesta', models.BigAutoField(primary_key=True, serialize=False)),
                ('observacion_contrapropuesta', models.TextField(blank=True, null=True)),
                ('respuesta_contrapropuesta', models.TextField(blank=True, null=True)),
                ('estado_contrapropuesta', models.CharField(db_default='pendiente', max_length=20)),
                ('fecha_creacion_contrapropuesta', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('fecha_respuesta_contrapropuesta', models.DateTimeField(blank=True, null=True)),
                ('id_pedido', models.OneToOneField(db_column='id_pedido', on_delete=django.db.models.deletion.DO_NOTHING, to='pedidos.pedidos')),
            ],
            options={
                'db_table': 'contrapropuestas',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='ConfirmacionesEntrega',
            fields=[
                ('id_confirmacion_entrega', models.BigAutoField(primary_key=True, serialize=False)),
                ('hash_codigo_confirmacion_entrega', models.TextField()),
                ('hash_token_qr_confirmacion_entrega', models.TextField(unique=True)),
                ('intentos_confirmacion_entrega', models.IntegerField(db_default=0)),
                ('metodo_confirmacion_entrega', models.CharField(blank=True, max_length=20, null=True)),
                ('fecha_generacion_confirmacion_entrega', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('fecha_validacion_confirmacion_entrega', models.DateTimeField(blank=True, null=True)),
                ('fecha_bloqueo_hasta_confirmacion_entrega', models.DateTimeField(blank=True, null=True)),
                ('estado_confirmacion_entrega', models.BooleanField(db_default=True)),
                ('id_usuario', models.ForeignKey(blank=True, db_column='id_usuario', null=True, on_delete=django.db.models.deletion.DO_NOTHING, to='usuarios.usuarios')),
                ('id_pedido', models.OneToOneField(db_column='id_pedido', on_delete=django.db.models.deletion.DO_NOTHING, to='pedidos.pedidos')),
            ],
            options={
                'db_table': 'confirmaciones_entrega',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='DetalleContrapropuesta',
            fields=[
                ('id_detalle_contrapropuesta', models.BigAutoField(primary_key=True, serialize=False)),
                ('cantidad_autorizada_detalle_contrapropuesta', models.IntegerField()),
                ('id_contrapropuesta', models.ForeignKey(db_column='id_contrapropuesta', on_delete=django.db.models.deletion.DO_NOTHING, to='pedidos.contrapropuestas')),
                ('id_detalle_publicacion', models.ForeignKey(db_column='id_detalle_publicacion', on_delete=django.db.models.deletion.DO_NOTHING, to='publicaciones.detallepublicacion')),
            ],
            options={
                'db_table': 'detalle_contrapropuesta',
                'managed': True,
                'unique_together': {('id_contrapropuesta', 'id_detalle_publicacion')},
            },
        ),
        migrations.CreateModel(
            name='DetallePedido',
            fields=[
                ('id_detalle_pedido', models.BigAutoField(primary_key=True, serialize=False)),
                ('cantidad_solicitada_detalle_pedido', models.IntegerField()),
                ('cantidad_confirmada_detalle_pedido', models.IntegerField(db_default=0)),
                ('precio_unitario_detalle_pedido', models.DecimalField(decimal_places=2, max_digits=10)),
                ('id_detalle_publicacion', models.ForeignKey(db_column='id_detalle_publicacion', on_delete=django.db.models.deletion.DO_NOTHING, to='publicaciones.detallepublicacion')),
                ('id_pedido', models.ForeignKey(db_column='id_pedido', on_delete=django.db.models.deletion.DO_NOTHING, to='pedidos.pedidos')),
            ],
            options={
                'db_table': 'detalle_pedido',
                'managed': True,
                'unique_together': {('id_pedido', 'id_detalle_publicacion')},
            },
        ),
    ])]

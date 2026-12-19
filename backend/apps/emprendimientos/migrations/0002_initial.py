import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ("infraestructura_bd", "0001_base_v31"),
        ('emprendimientos', '0001_initial'),
        ('usuarios', '0001_initial'),
    ]

    operations = [migrations.SeparateDatabaseAndState(database_operations=[], state_operations=[
        migrations.AddField(
            model_name='negocios',
            name='id_usuario',
            field=models.OneToOneField(db_column='id_usuario', on_delete=django.db.models.deletion.DO_NOTHING, to='usuarios.usuarios'),
        ),
        migrations.AddField(
            model_name='negociosmodalidadespago',
            name='id_modalidad_pago',
            field=models.ForeignKey(db_column='id_modalidad_pago', on_delete=django.db.models.deletion.DO_NOTHING, to='emprendimientos.modalidadespago'),
        ),
        migrations.AddField(
            model_name='negociosmodalidadespago',
            name='id_negocio',
            field=models.ForeignKey(db_column='id_negocio', on_delete=django.db.models.deletion.DO_NOTHING, to='emprendimientos.negocios'),
        ),
        migrations.AddField(
            model_name='solicitudesnegocio',
            name='id_negocio',
            field=models.ForeignKey(db_column='id_negocio', on_delete=django.db.models.deletion.DO_NOTHING, to='emprendimientos.negocios'),
        ),
        migrations.AddField(
            model_name='solicitudesnegocio',
            name='id_usuario_administrador',
            field=models.ForeignKey(blank=True, db_column='id_usuario_administrador', null=True, on_delete=django.db.models.deletion.DO_NOTHING, to='usuarios.usuarios'),
        ),
        migrations.AddConstraint(
            model_name='solicitudesnegocio',
            constraint=models.UniqueConstraint(condition=models.Q(('estado_solicitud_negocio__in', ['borrador', 'pendiente'])), fields=('id_negocio',), name='uq_solicitud_negocio_activa'),
        ),
    ])]

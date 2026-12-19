import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ("infraestructura_bd", "0001_base_v31"),
        ('auditoria', '0001_initial'),
        ('usuarios', '0001_initial'),
    ]

    operations = [migrations.SeparateDatabaseAndState(database_operations=[], state_operations=[
        migrations.AddField(
            model_name='auditoria',
            name='id_usuario',
            field=models.ForeignKey(blank=True, db_column='id_usuario', null=True, on_delete=django.db.models.deletion.DO_NOTHING, to='usuarios.usuarios'),
        ),
        migrations.AddField(
            model_name='auditoria',
            name='id_tipo_accion_auditoria',
            field=models.ForeignKey(db_column='id_tipo_accion_auditoria', on_delete=django.db.models.deletion.DO_NOTHING, to='auditoria.tiposaccionauditoria'),
        ),
    ])]

from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('publicaciones', '0001_initial')]

    operations = [
        migrations.AddConstraint(
            model_name='publicaciones',
            constraint=models.CheckConstraint(
                condition=models.Q(
                    fecha_limite_solicitud_publicacion__lt=models.F('fecha_limite_resolucion_publicacion'),
                    fecha_limite_resolucion_publicacion__lt=models.F('fecha_entrega_publicacion'),
                    fecha_entrega_publicacion__lt=models.F('fecha_limite_retiro_publicacion'),
                ),
                name='ck_publicaciones_horarios_estrictos',
            ),
        ),
    ]

from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('productos', '0001_initial')]
    operations = [
        migrations.AddField(
            model_name='productos', name='presentacion_venta_producto',
            field=models.CharField(max_length=10, choices=[('unidad', 'Unidad'), ('porción', 'Porción'), ('vaso', 'Vaso'), ('paquete', 'Paquete')], blank=True, default='', db_default=''),
        ),
        migrations.AddField(model_name='productos', name='ingredientes_producto', field=models.TextField(blank=True, default='', db_default='')),
        migrations.AddField(model_name='productos', name='alergenos_producto', field=models.TextField(blank=True, default='', db_default='')),
        migrations.AddField(model_name='productos', name='conservacion_producto', field=models.TextField(blank=True, default='', db_default='')),
    ]

from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ("infraestructura_bd", "0001_base_v31"),
    ]

    operations = [
        migrations.RunSQL(
            sql="""
                UPDATE unibite.facultades
                SET nombre_facultad = 'Facultad de Ciencias de la Computación'
                WHERE nombre_facultad =
                    'Facultad de Ciencias de la Computación y Diseño Digital';
            """,
        ),
    ]
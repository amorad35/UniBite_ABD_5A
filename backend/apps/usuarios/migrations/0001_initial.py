import django.contrib.postgres.functions
import django.db.models.deletion
import django.db.models.functions.text
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ("infraestructura_bd", "0001_base_v31"),
        ('emprendimientos', '0001_initial'),
    ]

    operations = [migrations.SeparateDatabaseAndState(database_operations=[], state_operations=[
        migrations.CreateModel(
            name='Facultades',
            fields=[
                ('id_facultad', models.BigAutoField(primary_key=True, serialize=False)),
                ('nombre_facultad', models.CharField(max_length=150, unique=True)),
                ('estado_facultad', models.BooleanField(db_default=True)),
            ],
            options={
                'db_table': 'facultades',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='Permisos',
            fields=[
                ('id_permiso', models.BigAutoField(primary_key=True, serialize=False)),
                ('codigo_permiso', models.CharField(max_length=80, unique=True)),
                ('nombre_permiso', models.CharField(max_length=100)),
                ('descripcion_permiso', models.CharField(blank=True, max_length=250, null=True)),
                ('estado_permiso', models.BooleanField(db_default=True)),
            ],
            options={
                'db_table': 'permisos',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='Roles',
            fields=[
                ('id_rol', models.BigAutoField(primary_key=True, serialize=False)),
                ('nombre_rol', models.CharField(max_length=50, unique=True)),
                ('descripcion_rol', models.CharField(blank=True, max_length=250, null=True)),
                ('estado_rol', models.BooleanField(db_default=True)),
            ],
            options={
                'db_table': 'roles',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='TiposPersona',
            fields=[
                ('id_tipo_persona', models.BigAutoField(primary_key=True, serialize=False)),
                ('nombre_tipo_persona', models.CharField(max_length=50, unique=True)),
                ('descripcion_tipo_persona', models.CharField(blank=True, max_length=250, null=True)),
                ('estado_tipo_persona', models.BooleanField(db_default=True)),
            ],
            options={
                'db_table': 'tipos_persona',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='TiposVerificacion',
            fields=[
                ('id_tipo_verificacion', models.BigAutoField(primary_key=True, serialize=False)),
                ('nombre_tipo_verificacion', models.CharField(max_length=80, unique=True)),
                ('descripcion_tipo_verificacion', models.CharField(blank=True, max_length=250, null=True)),
                ('vigencia_minutos_tipo_verificacion', models.IntegerField()),
                ('maximo_intentos_tipo_verificacion', models.IntegerField()),
                ('estado_tipo_verificacion', models.BooleanField(db_default=True)),
            ],
            options={
                'db_table': 'tipos_verificacion',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='Carreras',
            fields=[
                ('id_carrera', models.BigAutoField(primary_key=True, serialize=False)),
                ('nombre_carrera', models.CharField(max_length=150, unique=True)),
                ('estado_carrera', models.BooleanField(db_default=True)),
                ('id_facultad', models.ForeignKey(db_column='id_facultad', on_delete=django.db.models.deletion.DO_NOTHING, to='usuarios.facultades')),
            ],
            options={
                'db_table': 'carreras',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='RolesPermisos',
            fields=[
                ('pk', models.CompositePrimaryKey('id_rol', 'id_permiso', blank=True, editable=False, primary_key=True, serialize=False)),
                ('fecha_asignacion_rol_permiso', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('estado_rol_permiso', models.BooleanField(db_default=True)),
                ('id_permiso', models.ForeignKey(db_column='id_permiso', on_delete=django.db.models.deletion.DO_NOTHING, to='usuarios.permisos')),
                ('id_rol', models.ForeignKey(db_column='id_rol', on_delete=django.db.models.deletion.DO_NOTHING, to='usuarios.roles')),
            ],
            options={
                'db_table': 'roles_permisos',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='Personas',
            fields=[
                ('id_persona', models.BigAutoField(primary_key=True, serialize=False)),
                ('nombres_persona', models.CharField(max_length=100)),
                ('apellidos_persona', models.CharField(max_length=100)),
                ('cedula_persona', models.CharField(blank=True, max_length=10, null=True, unique=True)),
                ('telefono_persona', models.CharField(blank=True, max_length=20, null=True)),
                ('fecha_registro_persona', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('id_carrera', models.ForeignKey(blank=True, db_column='id_carrera', null=True, on_delete=django.db.models.deletion.DO_NOTHING, to='usuarios.carreras')),
                ('id_tipo_persona', models.ForeignKey(db_column='id_tipo_persona', on_delete=django.db.models.deletion.DO_NOTHING, to='usuarios.tipospersona')),
            ],
            options={
                'db_table': 'personas',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='Usuarios',
            fields=[
                ('id_usuario', models.BigAutoField(primary_key=True, serialize=False)),
                ('correo_principal_usuario', models.CharField(max_length=254)),
                ('correo_institucional_usuario', models.CharField(blank=True, max_length=254, null=True)),
                ('contrasena_hash_usuario', models.TextField()),
                ('correo_principal_verificado_usuario', models.BooleanField(db_default=False)),
                ('correo_institucional_verificado_usuario', models.BooleanField(db_default=False)),
                ('imagen_perfil_usuario', models.TextField(blank=True, null=True)),
                ('estado_usuario', models.BooleanField(db_default=True)),
                ('fecha_creacion_usuario', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('ultimo_acceso_usuario', models.DateTimeField(blank=True, null=True)),
                ('id_persona', models.OneToOneField(db_column='id_persona', on_delete=django.db.models.deletion.DO_NOTHING, to='usuarios.personas')),
            ],
            options={
                'db_table': 'usuarios',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='CodigosVerificacion',
            fields=[
                ('id_codigo_verificacion', models.BigAutoField(primary_key=True, serialize=False)),
                ('correo_codigo_verificacion', models.CharField(max_length=254)),
                ('hash_codigo_verificacion', models.TextField()),
                ('intentos_codigo_verificacion', models.IntegerField(db_default=0)),
                ('fecha_generacion_codigo_verificacion', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('fecha_expiracion_codigo_verificacion', models.DateTimeField()),
                ('fecha_validacion_codigo_verificacion', models.DateTimeField(blank=True, null=True)),
                ('fecha_consumo_codigo_verificacion', models.DateTimeField(blank=True, null=True)),
                ('estado_codigo_verificacion', models.BooleanField(db_default=True)),
                ('id_solicitud_negocio', models.ForeignKey(blank=True, db_column='id_solicitud_negocio', null=True, on_delete=django.db.models.deletion.DO_NOTHING, to='emprendimientos.solicitudesnegocio')),
                ('id_tipo_verificacion', models.ForeignKey(db_column='id_tipo_verificacion', on_delete=django.db.models.deletion.DO_NOTHING, to='usuarios.tiposverificacion')),
                ('id_usuario', models.ForeignKey(blank=True, db_column='id_usuario', null=True, on_delete=django.db.models.deletion.DO_NOTHING, to='usuarios.usuarios')),
            ],
            options={
                'db_table': 'codigos_verificacion',
                'managed': True,
            },
        ),
        migrations.CreateModel(
            name='UsuariosRoles',
            fields=[
                ('pk', models.CompositePrimaryKey('id_usuario', 'id_rol', blank=True, editable=False, primary_key=True, serialize=False)),
                ('fecha_asignacion_usuario_rol', models.DateTimeField(db_default=django.contrib.postgres.functions.TransactionNow())),
                ('estado_usuario_rol', models.BooleanField(db_default=True)),
                ('id_rol', models.ForeignKey(db_column='id_rol', on_delete=django.db.models.deletion.DO_NOTHING, to='usuarios.roles')),
                ('id_usuario', models.ForeignKey(db_column='id_usuario', on_delete=django.db.models.deletion.DO_NOTHING, to='usuarios.usuarios')),
            ],
            options={
                'db_table': 'usuarios_roles',
                'managed': True,
            },
        ),
        migrations.AddConstraint(
            model_name='usuarios',
            constraint=models.UniqueConstraint(django.db.models.functions.text.Lower('correo_principal_usuario'), name='uq_usuario_correo_principal'),
        ),
        migrations.AddConstraint(
            model_name='usuarios',
            constraint=models.UniqueConstraint(django.db.models.functions.text.Lower('correo_institucional_usuario'), name='uq_usuario_correo_institucional'),
        ),
    ])]

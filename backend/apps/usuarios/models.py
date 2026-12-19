# Modelos de UniBite. El DDL inicial nativo se instala mediante apps.infraestructura_bd.
from django.db import models
from django.db.models.functions import Lower
from django.contrib.postgres.functions import TransactionNow


class Facultades(models.Model):
    id_facultad = models.BigAutoField(primary_key=True)
    nombre_facultad = models.CharField(unique=True, max_length=150)
    estado_facultad = models.BooleanField(db_default=True)

    class Meta:
        managed = True
        db_table = 'facultades'


class Carreras(models.Model):
    id_carrera = models.BigAutoField(primary_key=True)
    id_facultad = models.ForeignKey("usuarios.Facultades", models.DO_NOTHING, db_column="id_facultad")
    nombre_carrera = models.CharField(unique=True, max_length=150)
    estado_carrera = models.BooleanField(db_default=True)

    class Meta:
        managed = True
        db_table = 'carreras'


class CodigosVerificacion(models.Model):
    id_codigo_verificacion = models.BigAutoField(primary_key=True)
    id_tipo_verificacion = models.ForeignKey('usuarios.TiposVerificacion', models.DO_NOTHING, db_column='id_tipo_verificacion')
    id_usuario = models.ForeignKey('usuarios.Usuarios', models.DO_NOTHING, db_column='id_usuario', blank=True, null=True)
    id_solicitud_negocio = models.ForeignKey('emprendimientos.SolicitudesNegocio', models.DO_NOTHING, db_column='id_solicitud_negocio', blank=True, null=True)
    correo_codigo_verificacion = models.CharField(max_length=254)
    hash_codigo_verificacion = models.TextField()
    intentos_codigo_verificacion = models.IntegerField(db_default=0)
    fecha_generacion_codigo_verificacion = models.DateTimeField(db_default=TransactionNow())
    fecha_expiracion_codigo_verificacion = models.DateTimeField()
    fecha_validacion_codigo_verificacion = models.DateTimeField(blank=True, null=True)
    fecha_consumo_codigo_verificacion = models.DateTimeField(blank=True, null=True)
    estado_codigo_verificacion = models.BooleanField(db_default=True)

    class Meta:
        managed = True
        db_table = 'codigos_verificacion'


class Permisos(models.Model):
    id_permiso = models.BigAutoField(primary_key=True)
    codigo_permiso = models.CharField(unique=True, max_length=80)
    nombre_permiso = models.CharField(max_length=100)
    descripcion_permiso = models.CharField(max_length=250, blank=True, null=True)
    estado_permiso = models.BooleanField(db_default=True)

    class Meta:
        managed = True
        db_table = 'permisos'


class Personas(models.Model):
    id_persona = models.BigAutoField(primary_key=True)
    id_tipo_persona = models.ForeignKey('usuarios.TiposPersona', models.DO_NOTHING, db_column='id_tipo_persona')
    id_carrera = models.ForeignKey('usuarios.Carreras', models.DO_NOTHING, db_column='id_carrera', blank=True, null=True)
    nombres_persona = models.CharField(max_length=100)
    apellidos_persona = models.CharField(max_length=100)
    cedula_persona = models.CharField(unique=True, max_length=10, blank=True, null=True)
    telefono_persona = models.CharField(max_length=20, blank=True, null=True)
    fecha_registro_persona = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = True
        db_table = 'personas'


class Roles(models.Model):
    id_rol = models.BigAutoField(primary_key=True)
    nombre_rol = models.CharField(unique=True, max_length=50)
    descripcion_rol = models.CharField(max_length=250, blank=True, null=True)
    estado_rol = models.BooleanField(db_default=True)

    class Meta:
        managed = True
        db_table = 'roles'


class RolesPermisos(models.Model):
    pk = models.CompositePrimaryKey('id_rol', 'id_permiso')
    id_rol = models.ForeignKey('usuarios.Roles', models.DO_NOTHING, db_column='id_rol')
    id_permiso = models.ForeignKey('usuarios.Permisos', models.DO_NOTHING, db_column='id_permiso')
    fecha_asignacion_rol_permiso = models.DateTimeField(db_default=TransactionNow())
    estado_rol_permiso = models.BooleanField(db_default=True)

    class Meta:
        managed = True
        db_table = 'roles_permisos'


class TiposPersona(models.Model):
    id_tipo_persona = models.BigAutoField(primary_key=True)
    nombre_tipo_persona = models.CharField(unique=True, max_length=50)
    descripcion_tipo_persona = models.CharField(max_length=250, blank=True, null=True)
    estado_tipo_persona = models.BooleanField(db_default=True)

    class Meta:
        managed = True
        db_table = 'tipos_persona'


class TiposVerificacion(models.Model):
    id_tipo_verificacion = models.BigAutoField(primary_key=True)
    nombre_tipo_verificacion = models.CharField(unique=True, max_length=80)
    descripcion_tipo_verificacion = models.CharField(max_length=250, blank=True, null=True)
    vigencia_minutos_tipo_verificacion = models.IntegerField()
    maximo_intentos_tipo_verificacion = models.IntegerField()
    estado_tipo_verificacion = models.BooleanField(db_default=True)

    class Meta:
        managed = True
        db_table = 'tipos_verificacion'


class Usuarios(models.Model):
    id_usuario = models.BigAutoField(primary_key=True)
    id_persona = models.OneToOneField('usuarios.Personas', models.DO_NOTHING, db_column='id_persona')
    correo_principal_usuario = models.CharField(max_length=254)
    correo_institucional_usuario = models.CharField(max_length=254, blank=True, null=True)
    contrasena_hash_usuario = models.TextField()
    correo_principal_verificado_usuario = models.BooleanField(db_default=False)
    correo_institucional_verificado_usuario = models.BooleanField(db_default=False)
    imagen_perfil_usuario = models.TextField(blank=True, null=True)
    estado_usuario = models.BooleanField(db_default=True)
    fecha_creacion_usuario = models.DateTimeField(db_default=TransactionNow())
    ultimo_acceso_usuario = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = True
        db_table = 'usuarios'
        constraints = [
            models.UniqueConstraint(Lower('correo_principal_usuario'), name='uq_usuario_correo_principal'),
            models.UniqueConstraint(Lower('correo_institucional_usuario'), name='uq_usuario_correo_institucional'),
        ]


class UsuariosRoles(models.Model):
    pk = models.CompositePrimaryKey('id_usuario', 'id_rol')
    id_usuario = models.ForeignKey('usuarios.Usuarios', models.DO_NOTHING, db_column='id_usuario')
    id_rol = models.ForeignKey('usuarios.Roles', models.DO_NOTHING, db_column='id_rol')
    fecha_asignacion_usuario_rol = models.DateTimeField(db_default=TransactionNow())
    estado_usuario_rol = models.BooleanField(db_default=True)

    class Meta:
        managed = True
        db_table = 'usuarios_roles'

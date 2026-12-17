# UniBite V2 — modelos ORM revisados a partir de inspectdb y el SQL consolidado.
# Etapa de integración: managed=False; las tablas existentes son la fuente de verdad.
# Requiere search_path=unibite,public y Django 5.2.
# Conserva nombres de modelos/campos/columnas y PK compuestas.
# Se corrigen dos FK inferidas como OneToOne, valores DEFAULT y unicidad especial.
# Los CHECK, índices restantes, RLS, FK físicas y rutinas siguen en el SQL original.
# No ejecutar migrate para crear las tablas ni considerar este archivo una migración.
# Las escrituras de negocio requieren servicios, permisos y validaciones acordados.

from django.db import models
from django.db.models.functions import Lower
from django.contrib.postgres.functions import TransactionNow


class Auditoria(models.Model):
    id_auditoria = models.BigAutoField(primary_key=True)
    id_usuario = models.ForeignKey('Usuarios', models.DO_NOTHING, db_column='id_usuario', blank=True, null=True)
    id_tipo_accion_auditoria = models.ForeignKey('TiposAccionAuditoria', models.DO_NOTHING, db_column='id_tipo_accion_auditoria')
    tabla_auditoria = models.CharField(max_length=63)
    registro_auditoria = models.JSONField()
    datos_anteriores_auditoria = models.JSONField(blank=True, null=True)
    datos_nuevos_auditoria = models.JSONField(blank=True, null=True)
    descripcion_auditoria = models.TextField(blank=True, null=True)
    origen_auditoria = models.CharField(max_length=20)
    fecha_auditoria = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = False
        db_table = 'auditoria'


class Carreras(models.Model):
    id_carrera = models.BigAutoField(primary_key=True)
    nombre_carrera = models.CharField(unique=True, max_length=150)
    estado_carrera = models.BooleanField(db_default=True)

    class Meta:
        managed = False
        db_table = 'carreras'


class Categorias(models.Model):
    id_categoria = models.BigAutoField(primary_key=True)
    nombre_categoria = models.CharField(unique=True, max_length=80)
    descripcion_categoria = models.CharField(max_length=250, blank=True, null=True)
    estado_categoria = models.BooleanField(db_default=True)

    class Meta:
        managed = False
        db_table = 'categorias'


class CodigosVerificacion(models.Model):
    id_codigo_verificacion = models.BigAutoField(primary_key=True)
    id_tipo_verificacion = models.ForeignKey('TiposVerificacion', models.DO_NOTHING, db_column='id_tipo_verificacion')
    id_usuario = models.ForeignKey('Usuarios', models.DO_NOTHING, db_column='id_usuario', blank=True, null=True)
    id_solicitud_negocio = models.ForeignKey('SolicitudesNegocio', models.DO_NOTHING, db_column='id_solicitud_negocio', blank=True, null=True)
    correo_codigo_verificacion = models.CharField(max_length=254)
    hash_codigo_verificacion = models.TextField()
    intentos_codigo_verificacion = models.IntegerField(db_default=0)
    fecha_generacion_codigo_verificacion = models.DateTimeField(db_default=TransactionNow())
    fecha_expiracion_codigo_verificacion = models.DateTimeField()
    fecha_validacion_codigo_verificacion = models.DateTimeField(blank=True, null=True)
    fecha_consumo_codigo_verificacion = models.DateTimeField(blank=True, null=True)
    estado_codigo_verificacion = models.BooleanField(db_default=True)

    class Meta:
        managed = False
        db_table = 'codigos_verificacion'


class ConfirmacionesEntrega(models.Model):
    id_confirmacion_entrega = models.BigAutoField(primary_key=True)
    id_pedido = models.OneToOneField('Pedidos', models.DO_NOTHING, db_column='id_pedido')
    id_usuario = models.ForeignKey('Usuarios', models.DO_NOTHING, db_column='id_usuario', blank=True, null=True)
    hash_codigo_confirmacion_entrega = models.TextField()
    hash_token_qr_confirmacion_entrega = models.TextField(unique=True)
    intentos_confirmacion_entrega = models.IntegerField(db_default=0)
    metodo_confirmacion_entrega = models.CharField(max_length=20, blank=True, null=True)
    fecha_generacion_confirmacion_entrega = models.DateTimeField(db_default=TransactionNow())
    fecha_validacion_confirmacion_entrega = models.DateTimeField(blank=True, null=True)
    fecha_bloqueo_hasta_confirmacion_entrega = models.DateTimeField(blank=True, null=True)
    estado_confirmacion_entrega = models.BooleanField(db_default=True)

    class Meta:
        managed = False
        db_table = 'confirmaciones_entrega'


class Contrapropuestas(models.Model):
    id_contrapropuesta = models.BigAutoField(primary_key=True)
    id_pedido = models.OneToOneField('Pedidos', models.DO_NOTHING, db_column='id_pedido')
    observacion_contrapropuesta = models.TextField(blank=True, null=True)
    respuesta_contrapropuesta = models.TextField(blank=True, null=True)
    estado_contrapropuesta = models.CharField(max_length=20, db_default='pendiente')
    fecha_creacion_contrapropuesta = models.DateTimeField(db_default=TransactionNow())
    fecha_respuesta_contrapropuesta = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'contrapropuestas'


class DetalleContrapropuesta(models.Model):
    id_detalle_contrapropuesta = models.BigAutoField(primary_key=True)
    id_contrapropuesta = models.ForeignKey(Contrapropuestas, models.DO_NOTHING, db_column='id_contrapropuesta')
    id_detalle_publicacion = models.ForeignKey('DetallePublicacion', models.DO_NOTHING, db_column='id_detalle_publicacion')
    cantidad_autorizada_detalle_contrapropuesta = models.IntegerField()

    class Meta:
        managed = False
        db_table = 'detalle_contrapropuesta'
        unique_together = (('id_contrapropuesta', 'id_detalle_publicacion'),)


class DetallePedido(models.Model):
    id_detalle_pedido = models.BigAutoField(primary_key=True)
    id_pedido = models.ForeignKey('Pedidos', models.DO_NOTHING, db_column='id_pedido')
    id_detalle_publicacion = models.ForeignKey('DetallePublicacion', models.DO_NOTHING, db_column='id_detalle_publicacion')
    cantidad_solicitada_detalle_pedido = models.IntegerField()
    cantidad_confirmada_detalle_pedido = models.IntegerField(db_default=0)
    precio_unitario_detalle_pedido = models.DecimalField(max_digits=10, decimal_places=2)

    class Meta:
        managed = False
        db_table = 'detalle_pedido'
        unique_together = (('id_pedido', 'id_detalle_publicacion'),)


class DetallePublicacion(models.Model):
    id_detalle_publicacion = models.BigAutoField(primary_key=True)
    id_publicacion = models.ForeignKey('Publicaciones', models.DO_NOTHING, db_column='id_publicacion')
    id_variante_producto = models.ForeignKey('VariantesProducto', models.DO_NOTHING, db_column='id_variante_producto', blank=True, null=True)
    precio_detalle_publicacion = models.DecimalField(max_digits=10, decimal_places=2)
    estado_detalle_publicacion = models.BooleanField(db_default=True)

    class Meta:
        managed = False
        db_table = 'detalle_publicacion'
        constraints = [
            models.UniqueConstraint(fields=['id_publicacion', 'id_variante_producto'], nulls_distinct=False, name='detalle_publicacion_id_publicacion_id_variante_producto_key'),
        ]


class DocumentosLegales(models.Model):
    id_documento_legal = models.BigAutoField(primary_key=True)
    tipo_documento_legal = models.CharField(max_length=40)
    codigo_documento_legal = models.CharField(max_length=80)
    titulo_documento_legal = models.CharField(max_length=150)
    version_documento_legal = models.CharField(max_length=30)
    contenido_documento_legal = models.TextField()
    fecha_publicacion_documento_legal = models.DateTimeField(db_default=TransactionNow())
    fecha_vigencia_documento_legal = models.DateTimeField()
    activo_documento_legal = models.BooleanField(db_default=True)

    class Meta:
        managed = False
        db_table = 'documentos_legales'
        unique_together = (('tipo_documento_legal', 'codigo_documento_legal', 'fecha_vigencia_documento_legal'), ('tipo_documento_legal', 'codigo_documento_legal', 'version_documento_legal'),)


class EstadosNegocio(models.Model):
    id_estado_negocio = models.BigAutoField(primary_key=True)
    nombre_estado_negocio = models.CharField(unique=True, max_length=50)
    descripcion_estado_negocio = models.CharField(max_length=250, blank=True, null=True)
    estado_estado_negocio = models.BooleanField(db_default=True)

    class Meta:
        managed = False
        db_table = 'estados_negocio'


class EstadosPedido(models.Model):
    id_estado_pedido = models.BigAutoField(primary_key=True)
    nombre_estado_pedido = models.CharField(unique=True, max_length=50)
    descripcion_estado_pedido = models.CharField(max_length=250)
    estado_final_estado_pedido = models.BooleanField(db_default=False)
    estado_estado_pedido = models.BooleanField(db_default=True)

    class Meta:
        managed = False
        db_table = 'estados_pedido'


class HistorialEstadosPedido(models.Model):
    id_historial_estado_pedido = models.BigAutoField(primary_key=True)
    id_pedido = models.ForeignKey('Pedidos', models.DO_NOTHING, db_column='id_pedido')
    id_estado_pedido_anterior = models.ForeignKey(EstadosPedido, models.DO_NOTHING, db_column='id_estado_pedido_anterior', blank=True, null=True)
    id_estado_pedido_nuevo = models.ForeignKey(EstadosPedido, models.DO_NOTHING, db_column='id_estado_pedido_nuevo', related_name='historialestadospedido_id_estado_pedido_nuevo_set')
    id_usuario = models.ForeignKey('Usuarios', models.DO_NOTHING, db_column='id_usuario', blank=True, null=True)
    observacion_historial_estado_pedido = models.TextField(blank=True, null=True)
    fecha_historial_estado_pedido = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = False
        db_table = 'historial_estados_pedido'


class ImagenesProductos(models.Model):
    id_imagen_producto = models.BigAutoField(primary_key=True)
    id_producto = models.ForeignKey('Productos', models.DO_NOTHING, db_column='id_producto')
    ruta_imagen_producto = models.TextField()
    orden_imagen_producto = models.IntegerField()
    principal_imagen_producto = models.BooleanField(db_default=False)
    estado_imagen_producto = models.BooleanField(db_default=True)
    fecha_registro_imagen_producto = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = False
        db_table = 'imagenes_productos'
        constraints = [
            models.UniqueConstraint(fields=['id_producto'], condition=models.Q(principal_imagen_producto=True, estado_imagen_producto=True), name='uq_imagen_principal_activa'),
        ]


class LugaresEntrega(models.Model):
    id_lugar_entrega = models.BigAutoField(primary_key=True)
    nombre_lugar_entrega = models.CharField(unique=True, max_length=100)
    descripcion_lugar_entrega = models.CharField(max_length=250, blank=True, null=True)
    estado_lugar_entrega = models.BooleanField(db_default=True)

    class Meta:
        managed = False
        db_table = 'lugares_entrega'


class ModalidadesPago(models.Model):
    id_modalidad_pago = models.BigAutoField(primary_key=True)
    nombre_modalidad_pago = models.CharField(unique=True, max_length=50)
    descripcion_modalidad_pago = models.CharField(max_length=250, blank=True, null=True)
    estado_modalidad_pago = models.BooleanField(db_default=True)

    class Meta:
        managed = False
        db_table = 'modalidades_pago'


class Negocios(models.Model):
    id_negocio = models.BigAutoField(primary_key=True)
    id_usuario = models.OneToOneField('Usuarios', models.DO_NOTHING, db_column='id_usuario')
    id_estado_negocio = models.ForeignKey(EstadosNegocio, models.DO_NOTHING, db_column='id_estado_negocio')
    nombre_negocio = models.CharField(max_length=100)
    descripcion_negocio = models.TextField()
    logo_negocio = models.TextField(blank=True, null=True)
    portada_negocio = models.TextField(blank=True, null=True)
    telefono_negocio = models.CharField(max_length=20)
    fecha_creacion_negocio = models.DateTimeField(db_default=TransactionNow())
    fecha_actualizacion_negocio = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = False
        db_table = 'negocios'


class NegociosModalidadesPago(models.Model):
    pk = models.CompositePrimaryKey('id_negocio', 'id_modalidad_pago')
    id_negocio = models.ForeignKey(Negocios, models.DO_NOTHING, db_column='id_negocio')
    id_modalidad_pago = models.ForeignKey(ModalidadesPago, models.DO_NOTHING, db_column='id_modalidad_pago')
    instrucciones_negocio_modalidad_pago = models.TextField(blank=True, null=True)
    estado_negocio_modalidad_pago = models.BooleanField(db_default=True)
    fecha_registro_negocio_modalidad_pago = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = False
        db_table = 'negocios_modalidades_pago'


class Notificaciones(models.Model):
    id_notificacion = models.BigAutoField(primary_key=True)
    id_usuario = models.ForeignKey('Usuarios', models.DO_NOTHING, db_column='id_usuario')
    id_pedido = models.ForeignKey('Pedidos', models.DO_NOTHING, db_column='id_pedido', blank=True, null=True)
    id_solicitud_negocio = models.ForeignKey('SolicitudesNegocio', models.DO_NOTHING, db_column='id_solicitud_negocio', blank=True, null=True)
    id_publicacion = models.ForeignKey('Publicaciones', models.DO_NOTHING, db_column='id_publicacion', blank=True, null=True)
    titulo_notificacion = models.CharField(max_length=150)
    mensaje_notificacion = models.TextField()
    estado_notificacion = models.BooleanField(db_default=True)
    fecha_creacion_notificacion = models.DateTimeField(db_default=TransactionNow())
    fecha_lectura_notificacion = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'notificaciones'


class Pedidos(models.Model):
    id_pedido = models.BigAutoField(primary_key=True)
    id_usuario = models.ForeignKey('Usuarios', models.DO_NOTHING, db_column='id_usuario')
    id_publicacion = models.ForeignKey('Publicaciones', models.DO_NOTHING, db_column='id_publicacion')
    id_estado_pedido = models.ForeignKey(EstadosPedido, models.DO_NOTHING, db_column='id_estado_pedido')
    id_modalidad_pago = models.ForeignKey(ModalidadesPago, models.DO_NOTHING, db_column='id_modalidad_pago', blank=True, null=True)
    observacion_pedido = models.TextField(blank=True, null=True)
    fecha_pago_pedido = models.DateTimeField(blank=True, null=True)
    fecha_creacion_pedido = models.DateTimeField(db_default=TransactionNow())
    fecha_confirmacion_pedido = models.DateTimeField(blank=True, null=True)
    fecha_actualizacion_pedido = models.DateTimeField(db_default=TransactionNow())
    liberar_unidades_pedido = models.BooleanField(db_default=False)

    class Meta:
        managed = False
        db_table = 'pedidos'


class Permisos(models.Model):
    id_permiso = models.BigAutoField(primary_key=True)
    codigo_permiso = models.CharField(unique=True, max_length=80)
    nombre_permiso = models.CharField(max_length=100)
    descripcion_permiso = models.CharField(max_length=250, blank=True, null=True)
    estado_permiso = models.BooleanField(db_default=True)

    class Meta:
        managed = False
        db_table = 'permisos'


class Personas(models.Model):
    id_persona = models.BigAutoField(primary_key=True)
    id_tipo_persona = models.ForeignKey('TiposPersona', models.DO_NOTHING, db_column='id_tipo_persona')
    id_carrera = models.ForeignKey(Carreras, models.DO_NOTHING, db_column='id_carrera', blank=True, null=True)
    nombres_persona = models.CharField(max_length=100)
    apellidos_persona = models.CharField(max_length=100)
    cedula_persona = models.CharField(unique=True, max_length=10, blank=True, null=True)
    telefono_persona = models.CharField(max_length=20, blank=True, null=True)
    fecha_registro_persona = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = False
        db_table = 'personas'


class Productos(models.Model):
    id_producto = models.BigAutoField(primary_key=True)
    id_negocio = models.ForeignKey(Negocios, models.DO_NOTHING, db_column='id_negocio')
    id_categoria = models.ForeignKey(Categorias, models.DO_NOTHING, db_column='id_categoria')
    nombre_producto = models.CharField(max_length=100)
    descripcion_producto = models.TextField()
    precio_producto = models.DecimalField(max_digits=10, decimal_places=2)
    estado_producto = models.BooleanField(db_default=True)
    fecha_creacion_producto = models.DateTimeField(db_default=TransactionNow())
    fecha_actualizacion_producto = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = False
        db_table = 'productos'


class Publicaciones(models.Model):
    id_publicacion = models.BigAutoField(primary_key=True)
    id_producto = models.ForeignKey(Productos, models.DO_NOTHING, db_column='id_producto')
    id_lugar_entrega = models.ForeignKey(LugaresEntrega, models.DO_NOTHING, db_column='id_lugar_entrega')
    id_tipo_disponibilidad = models.ForeignKey('TiposDisponibilidad', models.DO_NOTHING, db_column='id_tipo_disponibilidad')
    titulo_publicacion = models.CharField(max_length=150)
    descripcion_publicacion = models.TextField(blank=True, null=True)
    cantidad_limite_publicacion = models.IntegerField()
    mostrar_disponibilidad_publicacion = models.BooleanField(db_default=False)
    indicaciones_entrega_publicacion = models.TextField(blank=True, null=True)
    fecha_limite_solicitud_publicacion = models.DateTimeField()
    fecha_limite_resolucion_publicacion = models.DateTimeField()
    fecha_entrega_publicacion = models.DateTimeField()
    fecha_limite_retiro_publicacion = models.DateTimeField()
    estado_publicacion = models.CharField(max_length=20, db_default='borrador')
    fecha_creacion_publicacion = models.DateTimeField(db_default=TransactionNow())
    fecha_actualizacion_publicacion = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = False
        db_table = 'publicaciones'


class RegistrosLegales(models.Model):
    id_registro_legal = models.BigAutoField(primary_key=True)
    id_usuario = models.ForeignKey('Usuarios', models.DO_NOTHING, db_column='id_usuario')
    id_documento_legal = models.ForeignKey(DocumentosLegales, models.DO_NOTHING, db_column='id_documento_legal')
    accion_registro_legal = models.CharField(max_length=20)
    fecha_registro_legal = models.DateTimeField(db_default=models.Func(function='clock_timestamp', output_field=models.DateTimeField()))

    class Meta:
        managed = False
        db_table = 'registros_legales'


class ResenasProductos(models.Model):
    id_resena_producto = models.BigAutoField(primary_key=True)
    id_pedido = models.OneToOneField(Pedidos, models.DO_NOTHING, db_column='id_pedido')
    calificacion_resena_producto = models.IntegerField()
    comentario_resena_producto = models.TextField(blank=True, null=True)
    estado_resena_producto = models.BooleanField(db_default=True)
    fecha_creacion_resena_producto = models.DateTimeField(db_default=TransactionNow())
    fecha_actualizacion_resena_producto = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = False
        db_table = 'resenas_productos'


class Roles(models.Model):
    id_rol = models.BigAutoField(primary_key=True)
    nombre_rol = models.CharField(unique=True, max_length=50)
    descripcion_rol = models.CharField(max_length=250, blank=True, null=True)
    estado_rol = models.BooleanField(db_default=True)

    class Meta:
        managed = False
        db_table = 'roles'


class RolesPermisos(models.Model):
    pk = models.CompositePrimaryKey('id_rol', 'id_permiso')
    id_rol = models.ForeignKey(Roles, models.DO_NOTHING, db_column='id_rol')
    id_permiso = models.ForeignKey(Permisos, models.DO_NOTHING, db_column='id_permiso')
    fecha_asignacion_rol_permiso = models.DateTimeField(db_default=TransactionNow())
    estado_rol_permiso = models.BooleanField(db_default=True)

    class Meta:
        managed = False
        db_table = 'roles_permisos'


class SolicitudesNegocio(models.Model):
    id_solicitud_negocio = models.BigAutoField(primary_key=True)
    id_negocio = models.ForeignKey(Negocios, models.DO_NOTHING, db_column='id_negocio')
    id_usuario_administrador = models.ForeignKey('Usuarios', models.DO_NOTHING, db_column='id_usuario_administrador', blank=True, null=True)
    estado_solicitud_negocio = models.CharField(max_length=20, db_default='borrador')
    datos_solicitud_negocio = models.JSONField()
    observacion_solicitud_negocio = models.TextField(blank=True, null=True)
    fecha_envio_solicitud_negocio = models.DateTimeField(blank=True, null=True)
    fecha_resolucion_solicitud_negocio = models.DateTimeField(blank=True, null=True)
    fecha_creacion_solicitud_negocio = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = False
        db_table = 'solicitudes_negocio'
        constraints = [
            models.UniqueConstraint(fields=['id_negocio'], condition=models.Q(estado_solicitud_negocio__in=['borrador', 'pendiente']), name='uq_solicitud_negocio_activa'),
        ]


class TiposAccionAuditoria(models.Model):
    id_tipo_accion_auditoria = models.BigAutoField(primary_key=True)
    codigo_tipo_accion_auditoria = models.CharField(unique=True, max_length=80)
    nombre_tipo_accion_auditoria = models.CharField(max_length=100)
    descripcion_tipo_accion_auditoria = models.CharField(max_length=250, blank=True, null=True)
    estado_tipo_accion_auditoria = models.BooleanField(db_default=True)

    class Meta:
        managed = False
        db_table = 'tipos_accion_auditoria'


class TiposDisponibilidad(models.Model):
    id_tipo_disponibilidad = models.BigAutoField(primary_key=True)
    nombre_tipo_disponibilidad = models.CharField(unique=True, max_length=50)
    descripcion_tipo_disponibilidad = models.CharField(max_length=250)
    permite_exceder_tipo_disponibilidad = models.BooleanField()
    estado_tipo_disponibilidad = models.BooleanField(db_default=True)

    class Meta:
        managed = False
        db_table = 'tipos_disponibilidad'


class TiposPersona(models.Model):
    id_tipo_persona = models.BigAutoField(primary_key=True)
    nombre_tipo_persona = models.CharField(unique=True, max_length=50)
    descripcion_tipo_persona = models.CharField(max_length=250, blank=True, null=True)
    estado_tipo_persona = models.BooleanField(db_default=True)

    class Meta:
        managed = False
        db_table = 'tipos_persona'


class TiposVerificacion(models.Model):
    id_tipo_verificacion = models.BigAutoField(primary_key=True)
    nombre_tipo_verificacion = models.CharField(unique=True, max_length=80)
    descripcion_tipo_verificacion = models.CharField(max_length=250, blank=True, null=True)
    vigencia_minutos_tipo_verificacion = models.IntegerField()
    maximo_intentos_tipo_verificacion = models.IntegerField()
    estado_tipo_verificacion = models.BooleanField(db_default=True)

    class Meta:
        managed = False
        db_table = 'tipos_verificacion'


class Usuarios(models.Model):
    id_usuario = models.BigAutoField(primary_key=True)
    id_persona = models.OneToOneField(Personas, models.DO_NOTHING, db_column='id_persona')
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
        managed = False
        db_table = 'usuarios'
        constraints = [
            models.UniqueConstraint(Lower('correo_principal_usuario'), name='uq_usuario_correo_principal'),
            models.UniqueConstraint(Lower('correo_institucional_usuario'), name='uq_usuario_correo_institucional'),
        ]


class UsuariosRoles(models.Model):
    pk = models.CompositePrimaryKey('id_usuario', 'id_rol')
    id_usuario = models.ForeignKey(Usuarios, models.DO_NOTHING, db_column='id_usuario')
    id_rol = models.ForeignKey(Roles, models.DO_NOTHING, db_column='id_rol')
    fecha_asignacion_usuario_rol = models.DateTimeField(db_default=TransactionNow())
    estado_usuario_rol = models.BooleanField(db_default=True)

    class Meta:
        managed = False
        db_table = 'usuarios_roles'


class VariantesProducto(models.Model):
    id_variante_producto = models.BigAutoField(primary_key=True)
    id_producto = models.ForeignKey(Productos, models.DO_NOTHING, db_column='id_producto')
    nombre_variante_producto = models.CharField(max_length=100)
    descripcion_variante_producto = models.CharField(max_length=250, blank=True, null=True)
    precio_variante_producto = models.DecimalField(max_digits=10, decimal_places=2)
    estado_variante_producto = models.BooleanField(db_default=True)
    fecha_creacion_variante_producto = models.DateTimeField(db_default=TransactionNow())
    fecha_actualizacion_variante_producto = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = False
        db_table = 'variantes_producto'
        unique_together = (('id_producto', 'nombre_variante_producto'),)


class ConfiguracionLanding(models.Model):
    id_configuracion_landing = models.BigIntegerField(primary_key=True, db_default=1)
    titulo_principal = models.CharField(max_length=150)
    subtitulo_principal = models.CharField(max_length=150, blank=True, null=True)
    descripcion = models.TextField()
    anuncio = models.TextField(blank=True, null=True)
    mostrar_anuncio = models.BooleanField(db_default=False)
    correo_contacto = models.CharField(max_length=254, blank=True, null=True)
    id_usuario = models.ForeignKey('Usuarios', models.DO_NOTHING, db_column='id_usuario', blank=True, null=True)
    fecha_actualizacion = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = False
        db_table = 'configuracion_landing'

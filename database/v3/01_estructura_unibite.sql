-- UniBite | Base V3.1 consolidada para frontend V3.3 (40 tablas).
-- UniBite | ABD 5A | 01: estructura relacional
-- PostgreSQL 18 / Docker. Instalación consolidada V3.1 en una BD nueva.
-- Instalación inicial: no elimina ni sobrescribe objetos existentes.
-- Esquema dedicado unibite; no usa auth.users ni dependencias de Supabase.
-- Las reglas entre filas/tablas y flujos comerciales se completan en los
-- scripts programables; no habilitar escrituras de la aplicación antes.
BEGIN;
CREATE SCHEMA unibite;
REVOKE ALL ON SCHEMA unibite FROM PUBLIC;

-- 1. Personas, usuarios y seguridad

CREATE TABLE unibite.tipos_persona (
    id_tipo_persona BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre_tipo_persona VARCHAR(50) NOT NULL UNIQUE CHECK (btrim(nombre_tipo_persona) <> ''),
    descripcion_tipo_persona VARCHAR(250),
    estado_tipo_persona BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE unibite.facultades (
    id_facultad BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre_facultad VARCHAR(150) NOT NULL UNIQUE CHECK (btrim(nombre_facultad) <> ''),
    estado_facultad BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE unibite.carreras (
    id_facultad BIGINT NOT NULL REFERENCES unibite.facultades(id_facultad) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_carrera BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre_carrera VARCHAR(150) NOT NULL UNIQUE CHECK (btrim(nombre_carrera) <> ''),
    estado_carrera BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE unibite.personas (
    id_persona BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_tipo_persona BIGINT NOT NULL REFERENCES unibite.tipos_persona(id_tipo_persona) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_carrera BIGINT REFERENCES unibite.carreras(id_carrera) ON DELETE RESTRICT ON UPDATE NO ACTION,
    nombres_persona VARCHAR(100) NOT NULL CHECK (btrim(nombres_persona) <> ''),
    apellidos_persona VARCHAR(100) NOT NULL CHECK (btrim(apellidos_persona) <> ''),
    cedula_persona VARCHAR(10) UNIQUE CHECK (cedula_persona ~ '^[0-9]{10}$'),
    telefono_persona VARCHAR(20),
    fecha_registro_persona TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE unibite.usuarios (
    id_usuario BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_persona BIGINT NOT NULL UNIQUE REFERENCES unibite.personas(id_persona) ON DELETE RESTRICT ON UPDATE NO ACTION,
    correo_principal_usuario VARCHAR(254) NOT NULL CHECK (btrim(correo_principal_usuario) <> ''),
    correo_institucional_usuario VARCHAR(254),
    contrasena_hash_usuario TEXT NOT NULL CHECK (btrim(contrasena_hash_usuario) <> ''),
    correo_principal_verificado_usuario BOOLEAN NOT NULL DEFAULT FALSE,
    correo_institucional_verificado_usuario BOOLEAN NOT NULL DEFAULT FALSE,
    imagen_perfil_usuario TEXT,
    estado_usuario BOOLEAN NOT NULL DEFAULT TRUE,
    fecha_creacion_usuario TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ultimo_acceso_usuario TIMESTAMPTZ,
    CHECK (correo_principal_usuario = lower(btrim(correo_principal_usuario))),
    CONSTRAINT ck_usuario_correo_institucional_formato CHECK (correo_institucional_usuario IS NULL OR (correo_institucional_usuario = lower(btrim(correo_institucional_usuario)) AND correo_institucional_usuario <> '')),
    CHECK (NOT correo_institucional_verificado_usuario OR correo_institucional_usuario IS NOT NULL)
);

CREATE TABLE unibite.roles (
    id_rol BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre_rol VARCHAR(50) NOT NULL UNIQUE CHECK (btrim(nombre_rol) <> ''),
    descripcion_rol VARCHAR(250),
    estado_rol BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE unibite.usuarios_roles (
    id_usuario BIGINT NOT NULL REFERENCES unibite.usuarios(id_usuario) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_rol BIGINT NOT NULL REFERENCES unibite.roles(id_rol) ON DELETE RESTRICT ON UPDATE NO ACTION,
    fecha_asignacion_usuario_rol TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    estado_usuario_rol BOOLEAN NOT NULL DEFAULT TRUE,
    PRIMARY KEY (id_usuario, id_rol)
);

CREATE TABLE unibite.permisos (
    id_permiso BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    codigo_permiso VARCHAR(80) NOT NULL UNIQUE CHECK (btrim(codigo_permiso) <> ''),
    nombre_permiso VARCHAR(100) NOT NULL CHECK (btrim(nombre_permiso) <> ''),
    descripcion_permiso VARCHAR(250),
    estado_permiso BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE unibite.roles_permisos (
    id_rol BIGINT NOT NULL REFERENCES unibite.roles(id_rol) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_permiso BIGINT NOT NULL REFERENCES unibite.permisos(id_permiso) ON DELETE RESTRICT ON UPDATE NO ACTION,
    fecha_asignacion_rol_permiso TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    estado_rol_permiso BOOLEAN NOT NULL DEFAULT TRUE,
    PRIMARY KEY (id_rol, id_permiso)
);

CREATE TABLE unibite.tipos_verificacion (
    id_tipo_verificacion BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre_tipo_verificacion VARCHAR(80) NOT NULL UNIQUE CHECK (btrim(nombre_tipo_verificacion) <> ''),
    descripcion_tipo_verificacion VARCHAR(250),
    vigencia_minutos_tipo_verificacion INTEGER NOT NULL CHECK (vigencia_minutos_tipo_verificacion > 0),
    maximo_intentos_tipo_verificacion INTEGER NOT NULL CHECK (maximo_intentos_tipo_verificacion > 0),
    estado_tipo_verificacion BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE unibite.codigos_verificacion (
    id_codigo_verificacion BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_tipo_verificacion BIGINT NOT NULL REFERENCES unibite.tipos_verificacion(id_tipo_verificacion) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_usuario BIGINT REFERENCES unibite.usuarios(id_usuario) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_solicitud_negocio BIGINT,
    correo_codigo_verificacion VARCHAR(254) NOT NULL CHECK (btrim(correo_codigo_verificacion) <> ''),
    hash_codigo_verificacion TEXT NOT NULL CHECK (btrim(hash_codigo_verificacion) <> ''),
    intentos_codigo_verificacion INTEGER NOT NULL DEFAULT 0 CHECK (intentos_codigo_verificacion >= 0),
    fecha_generacion_codigo_verificacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_expiracion_codigo_verificacion TIMESTAMPTZ NOT NULL,
    fecha_validacion_codigo_verificacion TIMESTAMPTZ,
    fecha_consumo_codigo_verificacion TIMESTAMPTZ,
    estado_codigo_verificacion BOOLEAN NOT NULL DEFAULT TRUE,
    CHECK (fecha_expiracion_codigo_verificacion > fecha_generacion_codigo_verificacion),
    CHECK (fecha_validacion_codigo_verificacion IS NULL OR fecha_validacion_codigo_verificacion BETWEEN fecha_generacion_codigo_verificacion AND fecha_expiracion_codigo_verificacion),
    CHECK (fecha_consumo_codigo_verificacion IS NULL OR (fecha_validacion_codigo_verificacion IS NOT NULL AND fecha_consumo_codigo_verificacion BETWEEN fecha_validacion_codigo_verificacion AND fecha_expiracion_codigo_verificacion))
);

-- 2. Negocios

CREATE TABLE unibite.estados_negocio (
    id_estado_negocio BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre_estado_negocio VARCHAR(50) NOT NULL UNIQUE CHECK (btrim(nombre_estado_negocio) <> ''),
    descripcion_estado_negocio VARCHAR(250),
    estado_estado_negocio BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE unibite.negocios (
    id_negocio BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_usuario BIGINT NOT NULL UNIQUE REFERENCES unibite.usuarios(id_usuario) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_estado_negocio BIGINT NOT NULL REFERENCES unibite.estados_negocio(id_estado_negocio) ON DELETE RESTRICT ON UPDATE NO ACTION,
    nombre_negocio VARCHAR(100) NOT NULL CHECK (btrim(nombre_negocio) <> ''),
    descripcion_negocio TEXT NOT NULL CHECK (btrim(descripcion_negocio) <> ''),
    logo_negocio TEXT,
    portada_negocio TEXT,
    telefono_negocio VARCHAR(20) NOT NULL CHECK (btrim(telefono_negocio) <> ''),
    fecha_creacion_negocio TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion_negocio TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (fecha_actualizacion_negocio >= fecha_creacion_negocio)
);

CREATE TABLE unibite.solicitudes_negocio (
    id_solicitud_negocio BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_negocio BIGINT NOT NULL REFERENCES unibite.negocios(id_negocio) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_usuario_administrador BIGINT REFERENCES unibite.usuarios(id_usuario) ON DELETE RESTRICT ON UPDATE NO ACTION,
    estado_solicitud_negocio VARCHAR(20) NOT NULL DEFAULT 'borrador' CHECK (estado_solicitud_negocio IN ('borrador','pendiente','aprobada','rechazada')),
    datos_solicitud_negocio JSONB NOT NULL CHECK (jsonb_typeof(datos_solicitud_negocio) = 'object'),
    observacion_solicitud_negocio TEXT,
    fecha_envio_solicitud_negocio TIMESTAMPTZ,
    fecha_resolucion_solicitud_negocio TIMESTAMPTZ,
    fecha_creacion_solicitud_negocio TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (fecha_envio_solicitud_negocio IS NULL OR fecha_envio_solicitud_negocio >= fecha_creacion_solicitud_negocio),
    CHECK (fecha_resolucion_solicitud_negocio IS NULL OR (fecha_envio_solicitud_negocio IS NOT NULL AND fecha_resolucion_solicitud_negocio >= fecha_envio_solicitud_negocio)),
    CHECK (estado_solicitud_negocio = 'borrador' OR fecha_envio_solicitud_negocio IS NOT NULL),
    CHECK ((estado_solicitud_negocio IN ('aprobada','rechazada')) = (fecha_resolucion_solicitud_negocio IS NOT NULL)),
    CHECK (fecha_resolucion_solicitud_negocio IS NULL OR id_usuario_administrador IS NOT NULL)
);

ALTER TABLE unibite.codigos_verificacion ADD CONSTRAINT fk_codigo_solicitud_negocio FOREIGN KEY (id_solicitud_negocio) REFERENCES unibite.solicitudes_negocio(id_solicitud_negocio) ON DELETE RESTRICT ON UPDATE NO ACTION;

CREATE TABLE unibite.modalidades_pago (
    id_modalidad_pago BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre_modalidad_pago VARCHAR(50) NOT NULL UNIQUE CHECK (btrim(nombre_modalidad_pago) <> ''),
    descripcion_modalidad_pago VARCHAR(250),
    estado_modalidad_pago BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE unibite.negocios_modalidades_pago (
    id_negocio BIGINT NOT NULL REFERENCES unibite.negocios(id_negocio) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_modalidad_pago BIGINT NOT NULL REFERENCES unibite.modalidades_pago(id_modalidad_pago) ON DELETE RESTRICT ON UPDATE NO ACTION,
    instrucciones_negocio_modalidad_pago TEXT,
    estado_negocio_modalidad_pago BOOLEAN NOT NULL DEFAULT TRUE,
    fecha_registro_negocio_modalidad_pago TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_negocio, id_modalidad_pago)
);

-- 3. Productos y catálogo

CREATE TABLE unibite.categorias (
    id_categoria BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre_categoria VARCHAR(80) NOT NULL UNIQUE CHECK (btrim(nombre_categoria) <> ''),
    descripcion_categoria VARCHAR(250),
    estado_categoria BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE unibite.productos (
    id_producto BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_negocio BIGINT NOT NULL REFERENCES unibite.negocios(id_negocio) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_categoria BIGINT NOT NULL REFERENCES unibite.categorias(id_categoria) ON DELETE RESTRICT ON UPDATE NO ACTION,
    nombre_producto VARCHAR(100) NOT NULL CHECK (btrim(nombre_producto) <> ''),
    descripcion_producto TEXT NOT NULL CHECK (btrim(descripcion_producto) <> ''),
    precio_producto NUMERIC(10,2) NOT NULL CHECK (precio_producto > 0 AND precio_producto <> 'NaN'::numeric),
    estado_producto BOOLEAN NOT NULL DEFAULT TRUE,
    fecha_creacion_producto TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion_producto TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (fecha_actualizacion_producto >= fecha_creacion_producto)
);

CREATE TABLE unibite.variantes_producto (
    id_variante_producto BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_producto BIGINT NOT NULL REFERENCES unibite.productos(id_producto) ON DELETE RESTRICT ON UPDATE NO ACTION,
    nombre_variante_producto VARCHAR(100) NOT NULL CHECK (btrim(nombre_variante_producto) <> ''),
    descripcion_variante_producto VARCHAR(250),
    precio_variante_producto NUMERIC(10,2) NOT NULL CHECK (precio_variante_producto > 0 AND precio_variante_producto <> 'NaN'::numeric),
    estado_variante_producto BOOLEAN NOT NULL DEFAULT TRUE,
    fecha_creacion_variante_producto TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion_variante_producto TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (id_producto, nombre_variante_producto),
    CHECK (fecha_actualizacion_variante_producto >= fecha_creacion_variante_producto)
);

CREATE TABLE unibite.imagenes_productos (
    id_imagen_producto BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_producto BIGINT NOT NULL REFERENCES unibite.productos(id_producto) ON DELETE RESTRICT ON UPDATE NO ACTION,
    ruta_imagen_producto TEXT NOT NULL CHECK (btrim(ruta_imagen_producto) <> ''),
    orden_imagen_producto INTEGER NOT NULL CHECK (orden_imagen_producto > 0),
    principal_imagen_producto BOOLEAN NOT NULL DEFAULT FALSE,
    estado_imagen_producto BOOLEAN NOT NULL DEFAULT TRUE,
    fecha_registro_imagen_producto TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 4. Publicaciones

CREATE TABLE unibite.lugares_entrega (
    ruta_imagen_lugar_entrega TEXT CHECK (ruta_imagen_lugar_entrega IS NULL OR btrim(ruta_imagen_lugar_entrega) <> ''),
    id_lugar_entrega BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre_lugar_entrega VARCHAR(100) NOT NULL UNIQUE CHECK (btrim(nombre_lugar_entrega) <> ''),
    descripcion_lugar_entrega VARCHAR(250),
    estado_lugar_entrega BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE unibite.tipos_disponibilidad (
    id_tipo_disponibilidad BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre_tipo_disponibilidad VARCHAR(50) NOT NULL UNIQUE CHECK (btrim(nombre_tipo_disponibilidad) <> ''),
    descripcion_tipo_disponibilidad VARCHAR(250) NOT NULL,
    permite_exceder_tipo_disponibilidad BOOLEAN NOT NULL,
    estado_tipo_disponibilidad BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE unibite.publicaciones (
    id_publicacion BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_producto BIGINT NOT NULL REFERENCES unibite.productos(id_producto) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_lugar_entrega BIGINT NOT NULL REFERENCES unibite.lugares_entrega(id_lugar_entrega) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_tipo_disponibilidad BIGINT NOT NULL REFERENCES unibite.tipos_disponibilidad(id_tipo_disponibilidad) ON DELETE RESTRICT ON UPDATE NO ACTION,
    titulo_publicacion VARCHAR(150) NOT NULL CHECK (btrim(titulo_publicacion) <> ''),
    descripcion_publicacion TEXT,
    cantidad_limite_publicacion INTEGER NOT NULL CHECK (cantidad_limite_publicacion > 0),
    mostrar_disponibilidad_publicacion BOOLEAN NOT NULL DEFAULT FALSE,
    indicaciones_entrega_publicacion TEXT,
    fecha_limite_solicitud_publicacion TIMESTAMPTZ NOT NULL,
    fecha_limite_resolucion_publicacion TIMESTAMPTZ NOT NULL,
    fecha_entrega_publicacion TIMESTAMPTZ NOT NULL,
    fecha_limite_retiro_publicacion TIMESTAMPTZ NOT NULL,
    estado_publicacion VARCHAR(20) NOT NULL DEFAULT 'borrador' CHECK (estado_publicacion IN ('borrador','activa','cerrada','finalizada','cancelada')),
    fecha_creacion_publicacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion_publicacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (fecha_limite_solicitud_publicacion <= fecha_limite_resolucion_publicacion AND fecha_limite_resolucion_publicacion <= fecha_entrega_publicacion AND fecha_entrega_publicacion <= fecha_limite_retiro_publicacion),
    CHECK (fecha_actualizacion_publicacion >= fecha_creacion_publicacion)
);

CREATE TABLE unibite.detalle_publicacion (
    id_detalle_publicacion BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_publicacion BIGINT NOT NULL REFERENCES unibite.publicaciones(id_publicacion) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_variante_producto BIGINT REFERENCES unibite.variantes_producto(id_variante_producto) ON DELETE RESTRICT ON UPDATE NO ACTION,
    precio_detalle_publicacion NUMERIC(10,2) NOT NULL CHECK (precio_detalle_publicacion > 0 AND precio_detalle_publicacion <> 'NaN'::numeric),
    estado_detalle_publicacion BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE NULLS NOT DISTINCT (id_publicacion, id_variante_producto)
);

-- 5. Pedidos y entregas

CREATE TABLE unibite.estados_pedido (
    id_estado_pedido BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre_estado_pedido VARCHAR(50) NOT NULL UNIQUE CHECK (btrim(nombre_estado_pedido) <> ''),
    descripcion_estado_pedido VARCHAR(250) NOT NULL,
    estado_final_estado_pedido BOOLEAN NOT NULL DEFAULT FALSE,
    estado_estado_pedido BOOLEAN NOT NULL DEFAULT TRUE
);

-- Código público independiente de la PK. Permutación de una secuencia base 36;
-- sin colisiones antes de agotar 36^6 valores; no es una credencial ni un secreto.
CREATE SEQUENCE unibite.seq_codigo_pedido AS BIGINT MINVALUE 0 MAXVALUE 2176782335 START 0 NO CYCLE;
CREATE FUNCTION unibite.fn_generar_codigo_pedido() RETURNS VARCHAR(20)
LANGUAGE plpgsql VOLATILE SET search_path=pg_catalog,unibite AS $$
DECLARE n bigint; s text := ''; alfabeto constant text := '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
BEGIN
    n := (nextval('unibite.seq_codigo_pedido') * 65537 + 987654321) % 2176782336;
    FOR i IN 1..6 LOOP
        s := substr(alfabeto,(n % 36)::integer+1,1) || s;
        n := n / 36;
    END LOOP;
    RETURN 'UB-' || s;
END $$;
REVOKE ALL ON SEQUENCE unibite.seq_codigo_pedido FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION unibite.fn_generar_codigo_pedido() FROM PUBLIC;

CREATE TABLE unibite.pedidos (
    codigo_pedido VARCHAR(20) NOT NULL DEFAULT unibite.fn_generar_codigo_pedido() UNIQUE CHECK (codigo_pedido ~ '^UB-[A-Z0-9]{6}$'),
    id_pedido BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_usuario BIGINT NOT NULL REFERENCES unibite.usuarios(id_usuario) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_publicacion BIGINT NOT NULL REFERENCES unibite.publicaciones(id_publicacion) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_estado_pedido BIGINT NOT NULL REFERENCES unibite.estados_pedido(id_estado_pedido) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_modalidad_pago BIGINT REFERENCES unibite.modalidades_pago(id_modalidad_pago) ON DELETE RESTRICT ON UPDATE NO ACTION,
    observacion_pedido TEXT,
    fecha_pago_pedido TIMESTAMPTZ,
    fecha_creacion_pedido TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_confirmacion_pedido TIMESTAMPTZ,
    fecha_actualizacion_pedido TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    liberar_unidades_pedido BOOLEAN NOT NULL DEFAULT FALSE,
    CHECK (fecha_confirmacion_pedido IS NULL OR fecha_confirmacion_pedido >= fecha_creacion_pedido),
    CHECK (fecha_pago_pedido IS NULL OR (id_modalidad_pago IS NOT NULL AND fecha_pago_pedido >= fecha_creacion_pedido)),
    CHECK (fecha_actualizacion_pedido >= fecha_creacion_pedido),
    CHECK (NOT liberar_unidades_pedido OR fecha_confirmacion_pedido IS NOT NULL)
);

CREATE TABLE unibite.detalle_pedido (
    id_detalle_pedido BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_pedido BIGINT NOT NULL REFERENCES unibite.pedidos(id_pedido) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_detalle_publicacion BIGINT NOT NULL REFERENCES unibite.detalle_publicacion(id_detalle_publicacion) ON DELETE RESTRICT ON UPDATE NO ACTION,
    cantidad_solicitada_detalle_pedido INTEGER NOT NULL CHECK (cantidad_solicitada_detalle_pedido >= 0),
    cantidad_confirmada_detalle_pedido INTEGER NOT NULL DEFAULT 0 CHECK (cantidad_confirmada_detalle_pedido >= 0),
    precio_unitario_detalle_pedido NUMERIC(10,2) NOT NULL CHECK (precio_unitario_detalle_pedido > 0 AND precio_unitario_detalle_pedido <> 'NaN'::numeric),
    UNIQUE (id_pedido, id_detalle_publicacion),
    CHECK (cantidad_solicitada_detalle_pedido > 0 OR cantidad_confirmada_detalle_pedido > 0)
);

CREATE TABLE unibite.historial_estados_pedido (
    id_historial_estado_pedido BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_pedido BIGINT NOT NULL REFERENCES unibite.pedidos(id_pedido) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_estado_pedido_anterior BIGINT REFERENCES unibite.estados_pedido(id_estado_pedido) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_estado_pedido_nuevo BIGINT NOT NULL REFERENCES unibite.estados_pedido(id_estado_pedido) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_usuario BIGINT REFERENCES unibite.usuarios(id_usuario) ON DELETE RESTRICT ON UPDATE NO ACTION,
    observacion_historial_estado_pedido TEXT,
    fecha_historial_estado_pedido TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (id_estado_pedido_anterior IS DISTINCT FROM id_estado_pedido_nuevo)
);

CREATE TABLE unibite.contrapropuestas (
    id_contrapropuesta BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_pedido BIGINT NOT NULL UNIQUE REFERENCES unibite.pedidos(id_pedido) ON DELETE RESTRICT ON UPDATE NO ACTION,
    observacion_contrapropuesta TEXT,
    respuesta_contrapropuesta TEXT,
    estado_contrapropuesta VARCHAR(20) NOT NULL DEFAULT 'pendiente' CHECK (estado_contrapropuesta IN ('pendiente','aceptada','rechazada','expirada','cancelada')),
    fecha_creacion_contrapropuesta TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_respuesta_contrapropuesta TIMESTAMPTZ,
    CHECK (fecha_respuesta_contrapropuesta IS NULL OR fecha_respuesta_contrapropuesta >= fecha_creacion_contrapropuesta),
    CHECK ((estado_contrapropuesta = 'pendiente') = (fecha_respuesta_contrapropuesta IS NULL))
);

CREATE TABLE unibite.detalle_contrapropuesta (
    id_detalle_contrapropuesta BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_contrapropuesta BIGINT NOT NULL REFERENCES unibite.contrapropuestas(id_contrapropuesta) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_detalle_publicacion BIGINT NOT NULL REFERENCES unibite.detalle_publicacion(id_detalle_publicacion) ON DELETE RESTRICT ON UPDATE NO ACTION,
    cantidad_autorizada_detalle_contrapropuesta INTEGER NOT NULL CHECK (cantidad_autorizada_detalle_contrapropuesta > 0),
    UNIQUE (id_contrapropuesta, id_detalle_publicacion)
);

CREATE TABLE unibite.confirmaciones_entrega (
    id_confirmacion_entrega BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_pedido BIGINT NOT NULL UNIQUE REFERENCES unibite.pedidos(id_pedido) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_usuario BIGINT REFERENCES unibite.usuarios(id_usuario) ON DELETE RESTRICT ON UPDATE NO ACTION,
    hash_codigo_confirmacion_entrega TEXT NOT NULL CHECK (btrim(hash_codigo_confirmacion_entrega) <> ''),
    hash_token_qr_confirmacion_entrega TEXT NOT NULL UNIQUE CHECK (btrim(hash_token_qr_confirmacion_entrega) <> ''),
    intentos_confirmacion_entrega INTEGER NOT NULL DEFAULT 0 CHECK (intentos_confirmacion_entrega >= 0),
    metodo_confirmacion_entrega VARCHAR(20) CHECK (metodo_confirmacion_entrega IN ('manual','qr')),
    fecha_generacion_confirmacion_entrega TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_validacion_confirmacion_entrega TIMESTAMPTZ,
    fecha_bloqueo_hasta_confirmacion_entrega TIMESTAMPTZ,
    estado_confirmacion_entrega BOOLEAN NOT NULL DEFAULT TRUE,
    CHECK (fecha_validacion_confirmacion_entrega IS NULL OR (fecha_validacion_confirmacion_entrega >= fecha_generacion_confirmacion_entrega AND id_usuario IS NOT NULL AND metodo_confirmacion_entrega IS NOT NULL AND NOT estado_confirmacion_entrega)),
    CHECK (fecha_validacion_confirmacion_entrega IS NOT NULL OR (id_usuario IS NULL AND metodo_confirmacion_entrega IS NULL))
);

-- 6. Seguimiento y administración

CREATE TABLE unibite.notificaciones (
    id_notificacion BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_usuario BIGINT NOT NULL REFERENCES unibite.usuarios(id_usuario) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_pedido BIGINT REFERENCES unibite.pedidos(id_pedido) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_solicitud_negocio BIGINT REFERENCES unibite.solicitudes_negocio(id_solicitud_negocio) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_publicacion BIGINT REFERENCES unibite.publicaciones(id_publicacion) ON DELETE RESTRICT ON UPDATE NO ACTION,
    titulo_notificacion VARCHAR(150) NOT NULL CHECK (btrim(titulo_notificacion) <> ''),
    mensaje_notificacion TEXT NOT NULL CHECK (btrim(mensaje_notificacion) <> ''),
    estado_notificacion BOOLEAN NOT NULL DEFAULT TRUE,
    fecha_creacion_notificacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_lectura_notificacion TIMESTAMPTZ,
    CHECK (fecha_lectura_notificacion IS NULL OR fecha_lectura_notificacion >= fecha_creacion_notificacion),
    CHECK (num_nonnulls(id_pedido, id_solicitud_negocio, id_publicacion) <= 1)
);

CREATE TABLE unibite.tipos_accion_auditoria (
    id_tipo_accion_auditoria BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    codigo_tipo_accion_auditoria VARCHAR(80) NOT NULL UNIQUE CHECK (btrim(codigo_tipo_accion_auditoria) <> ''),
    nombre_tipo_accion_auditoria VARCHAR(100) NOT NULL CHECK (btrim(nombre_tipo_accion_auditoria) <> ''),
    descripcion_tipo_accion_auditoria VARCHAR(250),
    estado_tipo_accion_auditoria BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE unibite.auditoria (
    id_auditoria BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_usuario BIGINT REFERENCES unibite.usuarios(id_usuario) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_tipo_accion_auditoria BIGINT NOT NULL REFERENCES unibite.tipos_accion_auditoria(id_tipo_accion_auditoria) ON DELETE RESTRICT ON UPDATE NO ACTION,
    tabla_auditoria VARCHAR(63) NOT NULL CHECK (btrim(tabla_auditoria) <> ''),
    registro_auditoria JSONB NOT NULL CHECK (jsonb_typeof(registro_auditoria) = 'object' AND registro_auditoria <> '{}'::jsonb),
    datos_anteriores_auditoria JSONB CHECK (jsonb_typeof(datos_anteriores_auditoria) = 'object'),
    datos_nuevos_auditoria JSONB CHECK (jsonb_typeof(datos_nuevos_auditoria) = 'object'),
    descripcion_auditoria TEXT,
    origen_auditoria VARCHAR(20) NOT NULL CHECK (origen_auditoria IN ('usuario','sistema','base_datos')),
    fecha_auditoria TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (datos_anteriores_auditoria IS NOT NULL OR datos_nuevos_auditoria IS NOT NULL),
    CHECK (origen_auditoria <> 'usuario' OR id_usuario IS NOT NULL)
);

-- 7. Reseñas futuras: estructura reservada, sin habilitar operaciones.

CREATE TABLE unibite.resenas_productos (
    id_resena_producto BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_pedido BIGINT NOT NULL UNIQUE REFERENCES unibite.pedidos(id_pedido) ON DELETE RESTRICT ON UPDATE NO ACTION,
    calificacion_resena_producto INTEGER NOT NULL CHECK (calificacion_resena_producto BETWEEN 1 AND 5),
    comentario_resena_producto TEXT,
    estado_resena_producto BOOLEAN NOT NULL DEFAULT TRUE,
    fecha_creacion_resena_producto TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion_resena_producto TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (fecha_actualizacion_resena_producto >= fecha_creacion_resena_producto)
);

-- Índices únicos especiales (la PK/UNIQUE ya genera su propio índice).

CREATE UNIQUE INDEX uq_usuario_correo_principal ON unibite.usuarios (lower(correo_principal_usuario));
CREATE UNIQUE INDEX uq_usuario_correo_institucional ON unibite.usuarios (lower(correo_institucional_usuario));
CREATE UNIQUE INDEX uq_solicitud_negocio_activa ON unibite.solicitudes_negocio (id_negocio) WHERE estado_solicitud_negocio IN ('borrador','pendiente');
CREATE UNIQUE INDEX uq_imagen_principal_activa ON unibite.imagenes_productos (id_producto) WHERE principal_imagen_producto AND estado_imagen_producto;

-- Índices de consulta: 24 iniciales + referencias FK no cubiertas.

CREATE INDEX ix_personas_01 ON unibite.personas (id_tipo_persona);

CREATE INDEX ix_personas_02 ON unibite.personas (id_carrera);

CREATE INDEX ix_usuarios_roles_03 ON unibite.usuarios_roles (id_rol);

CREATE INDEX ix_roles_permisos_04 ON unibite.roles_permisos (id_permiso);

CREATE INDEX ix_codigos_verificacion_05 ON unibite.codigos_verificacion (correo_codigo_verificacion, id_tipo_verificacion, fecha_generacion_codigo_verificacion DESC);

CREATE INDEX ix_negocios_06 ON unibite.negocios (id_estado_negocio);

CREATE INDEX ix_solicitudes_negocio_07 ON unibite.solicitudes_negocio (id_negocio, fecha_creacion_solicitud_negocio DESC);

CREATE INDEX ix_negocios_modalidades_pago_08 ON unibite.negocios_modalidades_pago (id_modalidad_pago);

CREATE INDEX ix_productos_09 ON unibite.productos (id_negocio, estado_producto);

CREATE INDEX ix_productos_10 ON unibite.productos (id_categoria, estado_producto);

CREATE INDEX ix_imagenes_productos_11 ON unibite.imagenes_productos (id_producto, orden_imagen_producto);

CREATE INDEX ix_publicaciones_12 ON unibite.publicaciones (id_producto, estado_publicacion);

CREATE INDEX ix_publicaciones_13 ON unibite.publicaciones (estado_publicacion, fecha_limite_solicitud_publicacion);

CREATE INDEX ix_publicaciones_14 ON unibite.publicaciones (estado_publicacion, fecha_limite_resolucion_publicacion);

CREATE INDEX ix_pedidos_15 ON unibite.pedidos (id_usuario, fecha_creacion_pedido DESC);

CREATE INDEX ix_pedidos_16 ON unibite.pedidos (id_publicacion, id_estado_pedido);

CREATE INDEX ix_detalle_pedido_17 ON unibite.detalle_pedido (id_detalle_publicacion);

CREATE INDEX ix_historial_estados_pedido_18 ON unibite.historial_estados_pedido (id_pedido, fecha_historial_estado_pedido DESC);

CREATE INDEX ix_contrapropuestas_19 ON unibite.contrapropuestas (estado_contrapropuesta);

CREATE INDEX ix_detalle_contrapropuesta_20 ON unibite.detalle_contrapropuesta (id_detalle_publicacion);

CREATE INDEX ix_notificaciones_21 ON unibite.notificaciones (id_usuario, fecha_creacion_notificacion DESC);

CREATE INDEX ix_auditoria_22 ON unibite.auditoria (id_usuario, fecha_auditoria DESC);

CREATE INDEX ix_auditoria_23 ON unibite.auditoria (tabla_auditoria, fecha_auditoria DESC);

CREATE INDEX ix_auditoria_24 ON unibite.auditoria (id_tipo_accion_auditoria, fecha_auditoria DESC);

CREATE INDEX ix_codigos_verificacion_25 ON unibite.codigos_verificacion (id_tipo_verificacion);

CREATE INDEX ix_codigos_verificacion_26 ON unibite.codigos_verificacion (id_usuario);

CREATE INDEX ix_codigos_verificacion_27 ON unibite.codigos_verificacion (id_solicitud_negocio);

CREATE INDEX ix_solicitudes_negocio_28 ON unibite.solicitudes_negocio (id_usuario_administrador);

CREATE INDEX ix_publicaciones_29 ON unibite.publicaciones (id_lugar_entrega);

CREATE INDEX ix_publicaciones_30 ON unibite.publicaciones (id_tipo_disponibilidad);

CREATE INDEX ix_detalle_publicacion_31 ON unibite.detalle_publicacion (id_variante_producto);

CREATE INDEX ix_pedidos_32 ON unibite.pedidos (id_estado_pedido);

CREATE INDEX ix_pedidos_33 ON unibite.pedidos (id_modalidad_pago);

CREATE INDEX ix_historial_estados_pedido_34 ON unibite.historial_estados_pedido (id_estado_pedido_anterior);

CREATE INDEX ix_historial_estados_pedido_35 ON unibite.historial_estados_pedido (id_estado_pedido_nuevo);

CREATE INDEX ix_historial_estados_pedido_36 ON unibite.historial_estados_pedido (id_usuario);

CREATE INDEX ix_confirmaciones_entrega_37 ON unibite.confirmaciones_entrega (id_usuario);

CREATE INDEX ix_notificaciones_38 ON unibite.notificaciones (id_pedido);

CREATE INDEX ix_notificaciones_39 ON unibite.notificaciones (id_solicitud_negocio);

CREATE INDEX ix_notificaciones_40 ON unibite.notificaciones (id_publicacion);

-- 8. Documentos y registros legales (V2).
CREATE TABLE unibite.documentos_legales (
    id_documento_legal BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tipo_documento_legal VARCHAR(40) NOT NULL CHECK (tipo_documento_legal IN
        ('terminos_condiciones','politica_privacidad','consentimiento')),
    -- Distingue consentimientos por finalidad; ej. comunicaciones_promocionales.
    codigo_documento_legal VARCHAR(80) NOT NULL CHECK (btrim(codigo_documento_legal)<>''),
    titulo_documento_legal VARCHAR(150) NOT NULL CHECK (btrim(titulo_documento_legal)<>''),
    version_documento_legal VARCHAR(30) NOT NULL CHECK (btrim(version_documento_legal)<>''),
    contenido_documento_legal TEXT NOT NULL CHECK (btrim(contenido_documento_legal)<>''),
    fecha_publicacion_documento_legal TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_vigencia_documento_legal TIMESTAMPTZ NOT NULL,
    activo_documento_legal BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE(tipo_documento_legal,codigo_documento_legal,version_documento_legal),
    UNIQUE(tipo_documento_legal,codigo_documento_legal,fecha_vigencia_documento_legal),
    CHECK (fecha_vigencia_documento_legal>=fecha_publicacion_documento_legal)
);
CREATE TABLE unibite.registros_legales (
    id_registro_legal BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_usuario BIGINT NOT NULL REFERENCES unibite.usuarios(id_usuario) ON DELETE RESTRICT ON UPDATE NO ACTION,
    id_documento_legal BIGINT NOT NULL REFERENCES unibite.documentos_legales(id_documento_legal) ON DELETE RESTRICT ON UPDATE NO ACTION,
    accion_registro_legal VARCHAR(20) NOT NULL CHECK (accion_registro_legal IN
        ('informado','aceptado','rechazado','revocado')),
    fecha_registro_legal TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX ix_registros_legales_usuario_documento ON unibite.registros_legales
    (id_usuario,id_documento_legal,fecha_registro_legal DESC,id_registro_legal DESC);
CREATE INDEX ix_registros_legales_documento ON unibite.registros_legales(id_documento_legal);

CREATE TABLE unibite.configuracion_landing (
    dias_destacados INTEGER NOT NULL DEFAULT 30 CHECK (dias_destacados > 0),
    cantidad_destacados INTEGER NOT NULL DEFAULT 4 CHECK (cantidad_destacados > 0),
    borrador_landing JSONB CHECK (borrador_landing IS NULL OR jsonb_typeof(borrador_landing)='object'),
    version_publicada BIGINT NOT NULL DEFAULT 1 CHECK (version_publicada >= 1),
    revision_borrador BIGINT NOT NULL DEFAULT 0 CHECK (revision_borrador >= 0),
    fecha_publicacion_landing TIMESTAMPTZ,

    id_configuracion_landing BIGINT PRIMARY KEY DEFAULT 1,

    titulo_principal VARCHAR(150) NOT NULL,

    subtitulo_principal VARCHAR(150),

    descripcion TEXT NOT NULL,

    anuncio TEXT,

    mostrar_anuncio BOOLEAN NOT NULL DEFAULT FALSE,

    correo_contacto VARCHAR(254),

    id_usuario BIGINT,

    fecha_actualizacion TIMESTAMPTZ NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT ck_landing_registro_unico
        CHECK (id_configuracion_landing = 1),

    CONSTRAINT ck_landing_titulo
        CHECK (btrim(titulo_principal) <> ''),

    CONSTRAINT ck_landing_descripcion
        CHECK (btrim(descripcion) <> ''),

    CONSTRAINT ck_landing_anuncio_visible
        CHECK (
            NOT mostrar_anuncio
            OR (
                anuncio IS NOT NULL
                AND btrim(anuncio) <> ''
            )
        ),

    CONSTRAINT fk_landing_usuario
        FOREIGN KEY (id_usuario)
        REFERENCES unibite.usuarios(id_usuario)
        ON DELETE RESTRICT
        ON UPDATE NO ACTION
);

CREATE TABLE unibite.secciones_landing (
    id_seccion_landing BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    clave_seccion_landing VARCHAR(30) NOT NULL UNIQUE CHECK (clave_seccion_landing IN ('heroe','destacados','recomendaciones','emprendimientos','puntos_entrega','emprende','pie')),
    etiqueta_seccion_landing VARCHAR(80),
    titulo_seccion_landing VARCHAR(150) NOT NULL CHECK (btrim(titulo_seccion_landing) <> ''),
    subtitulo_seccion_landing VARCHAR(500),
    texto_boton_seccion_landing VARCHAR(60),
    enlace_boton_seccion_landing VARCHAR(250),
    imagen_seccion_landing TEXT,
    imagen_secundaria_seccion_landing TEXT,
    orden_seccion_landing INTEGER NOT NULL CHECK (orden_seccion_landing >= 0),
    visible_seccion_landing BOOLEAN NOT NULL DEFAULT TRUE,
    id_usuario_actualiza BIGINT REFERENCES unibite.usuarios(id_usuario) ON DELETE RESTRICT ON UPDATE NO ACTION,
    fecha_actualizacion_seccion_landing TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE unibite.recomendaciones_landing (
    id_recomendacion_landing BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    titulo_recomendacion_landing VARCHAR(120) NOT NULL CHECK (btrim(titulo_recomendacion_landing) <> ''),
    texto_recomendacion_landing VARCHAR(400) NOT NULL CHECK (btrim(texto_recomendacion_landing) <> ''),
    autor_recomendacion_landing VARCHAR(100),
    icono_recomendacion_landing VARCHAR(8),
    id_producto BIGINT REFERENCES unibite.productos(id_producto) ON DELETE RESTRICT ON UPDATE NO ACTION,
    orden_recomendacion_landing INTEGER NOT NULL CHECK (orden_recomendacion_landing >= 0),
    visible_recomendacion_landing BOOLEAN NOT NULL DEFAULT TRUE,
    id_usuario_registra BIGINT REFERENCES unibite.usuarios(id_usuario) ON DELETE RESTRICT ON UPDATE NO ACTION,
    fecha_creacion_recomendacion_landing TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion_recomendacion_landing TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (fecha_actualizacion_recomendacion_landing >= fecha_creacion_recomendacion_landing)
);
CREATE INDEX ix_carreras_facultad ON unibite.carreras(id_facultad);
CREATE INDEX ix_secciones_landing_usuario ON unibite.secciones_landing(id_usuario_actualiza);
CREATE INDEX ix_recomendaciones_landing_usuario ON unibite.recomendaciones_landing(id_usuario_registra);
CREATE INDEX ix_recomendaciones_landing_producto ON unibite.recomendaciones_landing(id_producto);

-- Seguridad inicial: los roles de aplicación no reciben acceso directo.
REVOKE ALL ON ALL TABLES IN SCHEMA unibite FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA unibite FROM PUBLIC;
-- Supabase: si existen estos roles, retirar permisos explícitos y activar RLS.
-- No se crean políticas públicas; el backend deberá usar un rol autorizado.
DO $$
DECLARE r TEXT; t RECORD;
BEGIN
    FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE format('REVOKE ALL ON SCHEMA unibite FROM %I', r);
            EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA unibite FROM %I', r);
            EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA unibite FROM %I', r);
        END IF;
    END LOOP;
    FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'unibite' LOOP
        EXECUTE format('ALTER TABLE unibite.%I ENABLE ROW LEVEL SECURITY', t.tablename);
    END LOOP;
END;
$$;
COMMIT;

-- Comprobación de instalación: deben aparecer 40 tablas.
SELECT count(*) AS total_tablas FROM information_schema.tables
WHERE table_schema = 'unibite' AND table_type = 'BASE TABLE';

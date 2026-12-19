-- UniBite | Base V3.1 consolidada para frontend V3.3 (40 tablas).
-- UniBite | ABD 5A | 06: quince disparadores (10 originales + 5 V2)
-- Ejecutar después de 01 a 05. No modifica los datos iniciales.
-- Operaciones reservadas al backend/administrador; no habilita acceso público.
BEGIN ISOLATION LEVEL READ COMMITTED;
SET LOCAL search_path=pg_catalog, unibite;

-- 01. Unicidad cruzada de correos. Serializa las escrituras de correo.
CREATE OR REPLACE FUNCTION unibite.tg_validar_correos_usuario()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, unibite AS $$
BEGIN
    IF current_setting('transaction_isolation') <> 'read committed' THEN
        RAISE EXCEPTION 'Las escrituras de correo requieren READ COMMITTED';
    END IF;
    PERFORM pg_advisory_xact_lock(584501, 1);
    IF EXISTS (SELECT 1 FROM usuarios u WHERE u.id_usuario IS DISTINCT FROM NEW.id_usuario
        AND (u.correo_principal_usuario IN (NEW.correo_principal_usuario, NEW.correo_institucional_usuario)
          OR u.correo_institucional_usuario IN (NEW.correo_principal_usuario, NEW.correo_institucional_usuario))) THEN
        RAISE EXCEPTION 'Correo asociado a otra cuenta' USING ERRCODE = '23505';
    END IF;
    IF TG_OP = 'UPDATE' THEN
        IF NEW.correo_principal_usuario IS DISTINCT FROM OLD.correo_principal_usuario THEN
            NEW.correo_principal_verificado_usuario := FALSE;
        END IF;
        IF NEW.correo_institucional_usuario IS DISTINCT FROM OLD.correo_institucional_usuario THEN
            NEW.correo_institucional_verificado_usuario := FALSE;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;
CREATE OR REPLACE TRIGGER trg_validar_correos_usuario
BEFORE INSERT OR UPDATE OF correo_principal_usuario, correo_institucional_usuario ON unibite.usuarios
FOR EACH ROW EXECUTE FUNCTION unibite.tg_validar_correos_usuario();

-- 02. Asignación inicial del rol comprador.
CREATE OR REPLACE FUNCTION unibite.tg_asignar_rol_comprador()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, unibite AS $$
DECLARE v_rol bigint;
BEGIN
    SELECT id_rol INTO STRICT v_rol FROM roles WHERE nombre_rol='Comprador' AND estado_rol;
    INSERT INTO usuarios_roles(id_usuario,id_rol) VALUES (NEW.id_usuario,v_rol)
    ON CONFLICT (id_usuario,id_rol) DO NOTHING;
    RETURN NEW;
END;
$$;
CREATE OR REPLACE TRIGGER trg_asignar_rol_comprador
AFTER INSERT ON unibite.usuarios FOR EACH ROW EXECUTE FUNCTION unibite.tg_asignar_rol_comprador();

-- 03. Variante correspondiente al producto de la publicación.
-- También evita modificar detalles con solicitudes o propuestas vigentes.
CREATE OR REPLACE FUNCTION unibite.tg_validar_detalle_publicacion()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, unibite AS $$
DECLARE v_producto bigint;
BEGIN
    IF TG_OP='UPDATE' THEN
        IF NEW.id_publicacion <> OLD.id_publicacion OR NEW.id_variante_producto IS DISTINCT FROM OLD.id_variante_producto THEN
            RAISE EXCEPTION 'No se permite cambiar la identidad del detalle';
        END IF;
        IF NEW.precio_detalle_publicacion IS DISTINCT FROM OLD.precio_detalle_publicacion OR
           NEW.estado_detalle_publicacion IS DISTINCT FROM OLD.estado_detalle_publicacion THEN
            IF EXISTS (SELECT 1 FROM pedidos p JOIN estados_pedido e USING(id_estado_pedido)
                       WHERE p.id_publicacion=OLD.id_publicacion AND NOT e.estado_final_estado_pedido) THEN
                RAISE EXCEPTION 'La publicación tiene operaciones pendientes';
            END IF;
        END IF;
    END IF;
    SELECT id_producto INTO STRICT v_producto FROM publicaciones WHERE id_publicacion=NEW.id_publicacion FOR UPDATE;
    IF NEW.id_variante_producto IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM variantes_producto WHERE id_variante_producto=NEW.id_variante_producto AND id_producto=v_producto) THEN
        RAISE EXCEPTION 'La variante no pertenece al producto publicado';
    END IF;
    IF EXISTS (SELECT 1 FROM detalle_publicacion d WHERE d.id_publicacion=NEW.id_publicacion
        AND d.id_detalle_publicacion IS DISTINCT FROM NEW.id_detalle_publicacion
        AND (d.id_variante_producto IS NULL) <> (NEW.id_variante_producto IS NULL)) THEN
        RAISE EXCEPTION 'No se pueden mezclar detalles con y sin variante';
    END IF;
    RETURN NEW;
END;
$$;
CREATE OR REPLACE TRIGGER trg_validar_detalle_publicacion
BEFORE INSERT OR UPDATE ON unibite.detalle_publicacion FOR EACH ROW EXECUTE FUNCTION unibite.tg_validar_detalle_publicacion();

-- 04. El detalle solicitado debe pertenecer a la publicación del pedido.
CREATE OR REPLACE FUNCTION unibite.tg_validar_detalle_pedido()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, unibite AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pedidos p JOIN detalle_publicacion d ON d.id_publicacion=p.id_publicacion
       WHERE p.id_pedido=NEW.id_pedido AND d.id_detalle_publicacion=NEW.id_detalle_publicacion) THEN
        RAISE EXCEPTION 'El detalle no corresponde a la publicación del pedido';
    END IF;
    IF TG_OP='UPDATE' AND (NEW.id_pedido <> OLD.id_pedido OR NEW.id_detalle_publicacion <> OLD.id_detalle_publicacion OR
        NEW.cantidad_solicitada_detalle_pedido <> OLD.cantidad_solicitada_detalle_pedido OR NEW.precio_unitario_detalle_pedido <> OLD.precio_unitario_detalle_pedido) THEN
        RAISE EXCEPTION 'No se puede alterar la solicitud original ni su precio';
    END IF;
    RETURN NEW;
END;
$$;
CREATE OR REPLACE TRIGGER trg_validar_detalle_pedido
BEFORE INSERT OR UPDATE ON unibite.detalle_pedido FOR EACH ROW EXECUTE FUNCTION unibite.tg_validar_detalle_pedido();

-- 05. Transiciones de estado y plazos del pedido.
CREATE OR REPLACE FUNCTION unibite.tg_validar_estado_pedido()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, unibite AS $$
DECLARE anterior text; nuevo text; pub publicaciones%ROWTYPE;
BEGIN
    SELECT nombre_estado_pedido INTO STRICT nuevo FROM estados_pedido WHERE id_estado_pedido=NEW.id_estado_pedido AND estado_estado_pedido;
    SELECT * INTO STRICT pub FROM publicaciones WHERE id_publicacion=NEW.id_publicacion FOR UPDATE;
    IF TG_OP='INSERT' THEN
        IF EXISTS (
            SELECT 1 FROM productos pr JOIN negocios n USING (id_negocio)
            WHERE pr.id_producto=pub.id_producto AND n.id_usuario=NEW.id_usuario
        ) THEN
            RAISE EXCEPTION 'No puedes solicitar productos de tu propio negocio';
        END IF;
        IF nuevo <> 'Pendiente' OR NOT fn_validar_horario_pedido(NEW.id_publicacion) THEN
            RAISE EXCEPTION 'El pedido debe comenzar pendiente y dentro del plazo';
        END IF;
        IF NEW.fecha_confirmacion_pedido IS NOT NULL THEN RAISE EXCEPTION 'Pedido inicial no confirmado'; END IF;
    ELSE
        IF NEW.codigo_pedido IS DISTINCT FROM OLD.codigo_pedido THEN RAISE EXCEPTION 'No se permite cambiar el código del pedido'; END IF;
        IF NEW.id_publicacion <> OLD.id_publicacion OR NEW.id_usuario <> OLD.id_usuario THEN
            RAISE EXCEPTION 'No se permite cambiar comprador ni publicación';
        END IF;
        SELECT nombre_estado_pedido INTO STRICT anterior FROM estados_pedido WHERE id_estado_pedido=OLD.id_estado_pedido;
        IF anterior <> nuevo THEN
            IF NOT ((anterior='Pendiente' AND nuevo IN ('Contrapropuesta pendiente','Confirmado','Rechazado','Cancelado','Expirado')) OR
                    (anterior='Contrapropuesta pendiente' AND nuevo IN ('Confirmado','Rechazado','Cancelado','Expirado')) OR
                    (anterior='Confirmado' AND nuevo IN ('Cancelación solicitada','Entregado','No retirado')) OR
                    (anterior='Cancelación solicitada' AND nuevo IN ('Confirmado','Cancelado'))) THEN
                RAISE EXCEPTION 'Transición no permitida: % -> %', anterior,nuevo;
            END IF;
            IF anterior IN ('Pendiente','Contrapropuesta pendiente') AND nuevo IN ('Confirmado','Contrapropuesta pendiente') AND current_timestamp >= pub.fecha_limite_resolucion_publicacion THEN
                RAISE EXCEPTION 'Plazo de resolución vencido';
            END IF;
            IF nuevo='Expirado' AND current_timestamp < pub.fecha_limite_resolucion_publicacion THEN RAISE EXCEPTION 'Plazo aún vigente'; END IF;
            IF nuevo='No retirado' AND current_timestamp < pub.fecha_limite_retiro_publicacion THEN RAISE EXCEPTION 'Plazo de retiro aún vigente'; END IF;
            IF nuevo='Confirmado' AND anterior <> 'Cancelación solicitada' THEN
                IF NOT EXISTS (SELECT 1 FROM detalle_pedido WHERE id_pedido=NEW.id_pedido AND cantidad_confirmada_detalle_pedido>0) THEN RAISE EXCEPTION 'Pedido sin cantidades confirmadas'; END IF;
                NEW.fecha_confirmacion_pedido := current_timestamp;
            END IF;
            IF nuevo='Entregado' AND NOT EXISTS (SELECT 1 FROM confirmaciones_entrega WHERE id_pedido=NEW.id_pedido AND fecha_validacion_confirmacion_entrega IS NOT NULL AND NOT estado_confirmacion_entrega) THEN
                RAISE EXCEPTION 'Falta confirmación de entrega';
            END IF;
        END IF;
        NEW.fecha_actualizacion_pedido := current_timestamp;
    END IF;
    IF nuevo='Entregado' AND (NEW.fecha_pago_pedido IS NULL OR NEW.id_modalidad_pago IS NULL) THEN RAISE EXCEPTION 'El pedido debe estar pagado antes de entregarse'; END IF;
    IF NEW.liberar_unidades_pedido AND nuevo <> 'Cancelado' THEN RAISE EXCEPTION 'Solo se recuperan unidades de pedidos cancelados'; END IF;
    RETURN NEW;
END;
$$;
CREATE OR REPLACE TRIGGER trg_validar_estado_pedido
BEFORE INSERT OR UPDATE ON unibite.pedidos FOR EACH ROW EXECUTE FUNCTION unibite.tg_validar_estado_pedido();

-- 06. Historial automático. El actor real se incorporará desde el backend.
CREATE OR REPLACE FUNCTION unibite.tg_registrar_historial_pedido()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, unibite AS $$
BEGIN
    IF TG_OP='INSERT' THEN
        INSERT INTO historial_estados_pedido(id_pedido,id_estado_pedido_nuevo) VALUES (NEW.id_pedido,NEW.id_estado_pedido);
    ELSIF NEW.id_estado_pedido IS DISTINCT FROM OLD.id_estado_pedido THEN
        INSERT INTO historial_estados_pedido(id_pedido,id_estado_pedido_anterior,id_estado_pedido_nuevo)
        VALUES (NEW.id_pedido,OLD.id_estado_pedido,NEW.id_estado_pedido);
    END IF;
    RETURN NEW;
END;
$$;
CREATE OR REPLACE TRIGGER trg_registrar_historial_pedido
AFTER INSERT OR UPDATE OF id_estado_pedido ON unibite.pedidos FOR EACH ROW EXECUTE FUNCTION unibite.tg_registrar_historial_pedido();

-- 07. Notifica al destinatario pertinente al crear/cambiar un pedido.
CREATE OR REPLACE FUNCTION unibite.tg_notificar_estado_pedido()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, unibite AS $$
DECLARE vendedor bigint; nuevo text;
BEGIN
    IF TG_OP='UPDATE' THEN IF NEW.id_estado_pedido=OLD.id_estado_pedido THEN RETURN NEW; END IF; END IF;
    SELECT nombre_estado_pedido INTO STRICT nuevo FROM estados_pedido WHERE id_estado_pedido=NEW.id_estado_pedido;
    SELECT n.id_usuario INTO STRICT vendedor FROM publicaciones p JOIN productos pr USING(id_producto) JOIN negocios n USING(id_negocio) WHERE p.id_publicacion=NEW.id_publicacion;
    INSERT INTO notificaciones(id_usuario,id_pedido,titulo_notificacion,mensaje_notificacion)
    SELECT DISTINCT destinatario,NEW.id_pedido,'Pedido: '||nuevo,format('El pedido #%s se encuentra en estado %s.',NEW.id_pedido,nuevo)
    FROM unnest(CASE WHEN nuevo IN ('Pendiente','Cancelación solicitada') THEN ARRAY[vendedor]
         WHEN nuevo IN ('Confirmado','Cancelado','Expirado','Entregado','No retirado','Rechazado') THEN ARRAY[NEW.id_usuario,vendedor]
         ELSE ARRAY[NEW.id_usuario] END) AS x(destinatario);
    RETURN NEW;
END;
$$;
CREATE OR REPLACE TRIGGER trg_notificar_estado_pedido
AFTER INSERT OR UPDATE OF id_estado_pedido ON unibite.pedidos FOR EACH ROW EXECUTE FUNCTION unibite.tg_notificar_estado_pedido();

-- 08. Impide desactivar productos con operaciones pendientes.
CREATE OR REPLACE FUNCTION unibite.tg_validar_desactivacion_producto()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, unibite AS $$
BEGIN
    IF OLD.estado_producto AND NOT NEW.estado_producto THEN
        PERFORM id_publicacion FROM publicaciones WHERE id_producto=OLD.id_producto ORDER BY id_publicacion FOR UPDATE;
        IF EXISTS (SELECT 1 FROM publicaciones pu JOIN pedidos p USING(id_publicacion) JOIN estados_pedido e USING(id_estado_pedido)
            WHERE pu.id_producto=OLD.id_producto AND NOT e.estado_final_estado_pedido) THEN
            RAISE EXCEPTION 'El producto tiene operaciones pendientes';
        END IF;
        UPDATE publicaciones SET estado_publicacion='cerrada',fecha_actualizacion_publicacion=current_timestamp
        WHERE id_producto=OLD.id_producto AND estado_publicacion='activa';
    END IF;
    NEW.fecha_actualizacion_producto := current_timestamp;
    RETURN NEW;
END;
$$;
CREATE OR REPLACE TRIGGER trg_validar_desactivacion_producto
BEFORE UPDATE ON unibite.productos FOR EACH ROW EXECUTE FUNCTION unibite.tg_validar_desactivacion_producto();

-- 09 y 10. Auditoría de productos y pedidos mediante una función reutilizable.
-- Lista explícita de campos de negocio: no copia observaciones ni credenciales.
CREATE OR REPLACE FUNCTION unibite.tg_auditar_operacion()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, unibite AS $$
DECLARE anterior jsonb; nuevo jsonb; registro jsonb; accion text; tipo bigint; clave text;
BEGIN
    clave := CASE TG_TABLE_NAME WHEN 'productos' THEN 'id_producto' ELSE 'id_pedido' END;
    IF TG_OP <> 'INSERT' THEN anterior := to_jsonb(OLD) - ARRAY['descripcion_producto','observacion_pedido']; END IF;
    IF TG_OP <> 'DELETE' THEN nuevo := to_jsonb(NEW) - ARRAY['descripcion_producto','observacion_pedido']; END IF;
    IF TG_OP='UPDATE' AND anterior=nuevo THEN RETURN NEW; END IF;
    registro := jsonb_build_object(clave,COALESCE(nuevo->clave,anterior->clave));
    accion := CASE TG_OP WHEN 'INSERT' THEN 'INSERTAR' WHEN 'DELETE' THEN 'ELIMINAR' ELSE 'ACTUALIZAR' END;
    IF TG_TABLE_NAME='productos' AND TG_OP='UPDATE' THEN
        IF anterior->'estado_producto' IS DISTINCT FROM nuevo->'estado_producto' THEN
            accion := CASE WHEN (nuevo->>'estado_producto')::boolean THEN 'REACTIVAR' ELSE 'DESACTIVAR' END;
        ELSIF anterior->'precio_producto' IS DISTINCT FROM nuevo->'precio_producto' THEN accion := 'CAMBIAR_PRECIO'; END IF;
    END IF;
    SELECT id_tipo_accion_auditoria INTO STRICT tipo FROM tipos_accion_auditoria WHERE codigo_tipo_accion_auditoria=accion;
    INSERT INTO auditoria(id_tipo_accion_auditoria,tabla_auditoria,registro_auditoria,datos_anteriores_auditoria,datos_nuevos_auditoria,origen_auditoria)
    VALUES(tipo,TG_TABLE_NAME,registro,anterior,nuevo,'base_datos');
    IF TG_OP='DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
END;
$$;
CREATE OR REPLACE TRIGGER trg_auditar_producto
AFTER INSERT OR UPDATE OR DELETE ON unibite.productos FOR EACH ROW EXECUTE FUNCTION unibite.tg_auditar_operacion();
CREATE OR REPLACE TRIGGER trg_auditar_pedido
AFTER INSERT OR UPDATE OR DELETE ON unibite.pedidos FOR EACH ROW EXECUTE FUNCTION unibite.tg_auditar_operacion();

-- V2. Prevalidar las filas cargadas antes de activar las cinco reglas adicionales.
DO $$
BEGIN
    IF (SELECT count(*) FROM information_schema.tables
        WHERE table_schema='unibite' AND table_type='BASE TABLE') <> 40 THEN
        RAISE EXCEPTION 'Se esperaba el esquema V3 de 40 tablas';
    END IF;
    IF EXISTS (SELECT 1 FROM personas p JOIN tipos_persona t USING(id_tipo_persona)
        WHERE lower(t.nombre_tipo_persona)='estudiante' AND p.id_carrera IS NULL) THEN
        RAISE EXCEPTION 'Hay estudiantes sin carrera: corregir antes de migrar';
    END IF;
    IF EXISTS (SELECT 1 FROM negocios n JOIN estados_negocio e USING(id_estado_negocio)
        JOIN usuarios u USING(id_usuario) JOIN personas p USING(id_persona)
        WHERE e.nombre_estado_negocio IN ('Pendiente','Aprobado')
          AND (NOT u.estado_usuario OR NOT u.correo_principal_verificado_usuario
            OR NOT u.correo_institucional_verificado_usuario OR p.cedula_persona IS NULL)) THEN
        RAISE EXCEPTION 'Hay negocios pendientes/aprobados sin correo institucional verificado o cédula';
    END IF;
END $$;

CREATE FUNCTION unibite.tg_exigir_carrera_estudiante()
RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog, unibite AS $$
BEGIN
    IF NEW.id_carrera IS NULL AND EXISTS (SELECT 1 FROM tipos_persona t
        WHERE t.id_tipo_persona=NEW.id_tipo_persona AND lower(t.nombre_tipo_persona)='estudiante') THEN
        RAISE EXCEPTION 'La carrera es obligatoria para estudiantes' USING ERRCODE='23514';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER trg_exigir_carrera_estudiante
BEFORE INSERT OR UPDATE OF id_tipo_persona,id_carrera ON unibite.personas
FOR EACH ROW EXECUTE FUNCTION unibite.tg_exigir_carrera_estudiante();

-- Evitar que una modificación del catálogo eluda la regla anterior.
CREATE FUNCTION unibite.tg_proteger_tipo_estudiante()
RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog, unibite AS $$
BEGIN
    IF (lower(OLD.nombre_tipo_persona)='estudiante') IS DISTINCT FROM
       (lower(NEW.nombre_tipo_persona)='estudiante') THEN
        RAISE EXCEPTION 'No se permite convertir o renombrar el tipo Estudiante';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER trg_proteger_tipo_estudiante
BEFORE UPDATE OF nombre_tipo_persona ON unibite.tipos_persona
FOR EACH ROW EXECUTE FUNCTION unibite.tg_proteger_tipo_estudiante();

CREATE FUNCTION unibite.tg_validar_requisitos_negocio()
RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog, unibite AS $$
BEGIN
    IF EXISTS (SELECT 1 FROM estados_negocio e WHERE e.id_estado_negocio=NEW.id_estado_negocio
               AND e.nombre_estado_negocio IN ('Pendiente','Aprobado')) THEN
        IF NOT EXISTS (SELECT 1 FROM usuarios u JOIN personas p USING(id_persona)
            WHERE u.id_usuario=NEW.id_usuario AND u.estado_usuario
              AND u.correo_principal_verificado_usuario AND u.correo_institucional_verificado_usuario
              AND p.cedula_persona IS NOT NULL) THEN
            RAISE EXCEPTION 'El negocio requiere cuenta activa, correos verificados y cédula' USING ERRCODE='23514';
        END IF;
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER trg_validar_requisitos_negocio
BEFORE INSERT OR UPDATE OF id_usuario,id_estado_negocio ON unibite.negocios
FOR EACH ROW EXECUTE FUNCTION unibite.tg_validar_requisitos_negocio();

-- Evita reescribir el contenido y la identidad de las versiones ya publicadas.
-- activo solo indica elegibilidad; la vista calcula la última versión vigente.
CREATE FUNCTION unibite.tg_proteger_documento_legal()
RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog, unibite AS $$
BEGIN
    IF TG_OP='DELETE' THEN RAISE EXCEPTION 'No eliminar versiones legales mediante el flujo ordinario'; END IF;
    IF (to_jsonb(NEW)-'activo_documento_legal') IS DISTINCT FROM
       (to_jsonb(OLD)-'activo_documento_legal') THEN
        RAISE EXCEPTION 'Crear una nueva versión en lugar de editar el documento';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER trg_proteger_documento_legal BEFORE UPDATE OR DELETE ON unibite.documentos_legales
FOR EACH ROW EXECUTE FUNCTION unibite.tg_proteger_documento_legal();

-- Validar clase de evento; el registro ordinario es de solo inserción.
-- Una revocación es del consentimiento, no de la política de privacidad.
CREATE FUNCTION unibite.tg_validar_registro_legal()
RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog, unibite AS $$
DECLARE d documentos_legales%ROWTYPE; anterior text;
BEGIN
    IF TG_OP<>'INSERT' THEN RAISE EXCEPTION 'Registrar una nueva acción; no alterar el historial'; END IF;
    SELECT * INTO STRICT d FROM documentos_legales WHERE id_documento_legal=NEW.id_documento_legal;
    IF (d.tipo_documento_legal='politica_privacidad' AND NEW.accion_registro_legal<>'informado') OR
       (d.tipo_documento_legal='terminos_condiciones' AND NEW.accion_registro_legal NOT IN ('aceptado','rechazado')) OR
       (d.tipo_documento_legal='consentimiento' AND NEW.accion_registro_legal NOT IN ('aceptado','rechazado','revocado')) THEN
        RAISE EXCEPTION 'Acción incompatible con el documento legal' USING ERRCODE='23514';
    END IF;
    -- Serializar acciones por usuario antes de asignar fecha y consultar historial.
    PERFORM id_usuario FROM usuarios WHERE id_usuario=NEW.id_usuario FOR UPDATE;
    NEW.fecha_registro_legal := clock_timestamp();
    IF NEW.fecha_registro_legal < d.fecha_publicacion_documento_legal THEN
        RAISE EXCEPTION 'El documento aún no ha sido publicado';
    END IF;
    -- Se permite información/aceptación anticipada de una versión ya publicada.
    -- Revocar una versión anterior sigue siendo posible.
    IF NEW.accion_registro_legal<>'revocado' AND NOT d.activo_documento_legal THEN
        RAISE EXCEPTION 'El documento no está habilitado';
    END IF;
    IF NEW.accion_registro_legal='revocado' THEN
        SELECT accion_registro_legal INTO anterior FROM registros_legales
        WHERE id_usuario=NEW.id_usuario AND id_documento_legal=NEW.id_documento_legal
        ORDER BY fecha_registro_legal DESC,id_registro_legal DESC LIMIT 1;
        IF anterior IS DISTINCT FROM 'aceptado' THEN
            RAISE EXCEPTION 'No existe consentimiento vigente en esta versión para revocar';
        END IF;
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER trg_validar_registro_legal BEFORE INSERT OR UPDATE OR DELETE ON unibite.registros_legales
FOR EACH ROW EXECUTE FUNCTION unibite.tg_validar_registro_legal();

-- Retirar ejecución pública de las funciones auxiliares recién creadas.
DO $$
DECLARE f record; r text;
BEGIN
    FOR f IN SELECT p.oid::regprocedure AS firma FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
        WHERE n.nspname='unibite' AND left(p.proname,3)='tg_' LOOP
        EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC',f.firma);
        FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=r) THEN
                EXECUTE format('REVOKE ALL ON FUNCTION %s FROM %I',f.firma,r);
            END IF;
        END LOOP;
    END LOOP;
END;
$$;
COMMIT;

-- Comprobación de creación: 15 disparadores, no incluye los internos de FK.
SELECT t.tgname AS trigger_academico,c.relname AS tabla
FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='unibite' AND NOT t.tgisinternal
AND t.tgname IN ('trg_validar_correos_usuario','trg_asignar_rol_comprador','trg_validar_detalle_publicacion',
 'trg_validar_detalle_pedido','trg_validar_estado_pedido','trg_registrar_historial_pedido','trg_notificar_estado_pedido',
 'trg_validar_desactivacion_producto','trg_auditar_producto','trg_auditar_pedido',
 'trg_exigir_carrera_estudiante','trg_proteger_tipo_estudiante','trg_validar_requisitos_negocio',
 'trg_proteger_documento_legal','trg_validar_registro_legal')
ORDER BY t.tgname;

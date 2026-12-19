-- UniBite | Base V3.1 consolidada para frontend V3.3 (40 tablas).
-- UniBite | ABD 5A | 07: diez procedimientos almacenados académicos
-- Ejecutar después de 01 a 06. Solo instala rutinas; no altera datos de prueba.
-- Uso exclusivo de administrador/backend confiable: los IDs de actor deben
-- proceder de la sesión autenticada, no de un cliente sin verificar.
-- Las escrituras comerciales deben pasar por estas rutinas (READ COMMITTED).
-- El backend genera PIN de 6 dígitos y QR aleatorio, calcula HMAC SHA-256
-- con secreto externo y entrega las credenciales únicamente al comprador.
BEGIN;

-- 01. Aceptación completa y generación de credenciales.
CREATE OR REPLACE PROCEDURE unibite.sp_confirmar_pedido(p_id_pedido bigint, p_id_actor bigint, p_hash_codigo text, p_hash_qr text)
LANGUAGE plpgsql SET search_path = pg_catalog, unibite AS $$
DECLARE
    p pedidos%ROWTYPE;
    pub publicaciones%ROWTYPE;
    vendedor bigint;
    estado text;
    cantidad bigint;
BEGIN
    IF current_setting('transaction_isolation') <> 'read committed' THEN
        RAISE EXCEPTION 'Se requiere READ COMMITTED';
    END IF;
    SELECT pu.* INTO STRICT pub FROM publicaciones pu JOIN pedidos pe
        ON pe.id_publicacion=pu.id_publicacion WHERE pe.id_pedido=p_id_pedido FOR UPDATE OF pu;
    SELECT * INTO STRICT p FROM pedidos WHERE id_pedido=p_id_pedido FOR UPDATE;
    SELECT n.id_usuario INTO STRICT vendedor FROM productos pr JOIN negocios n USING(id_negocio)
        WHERE pr.id_producto=pub.id_producto;
    SELECT nombre_estado_pedido INTO STRICT estado FROM estados_pedido WHERE id_estado_pedido=p.id_estado_pedido;
    IF p_id_actor IS DISTINCT FROM vendedor OR NOT EXISTS (
        SELECT 1 FROM usuarios WHERE id_usuario=p_id_actor AND estado_usuario) THEN
        RAISE EXCEPTION 'Actor no autorizado';
    END IF;
    IF (estado='Pendiente' AND current_timestamp < pub.fecha_limite_resolucion_publicacion) IS NOT TRUE THEN RAISE EXCEPTION 'Pedido no confirmable'; END IF;
    IF EXISTS (SELECT 1 FROM detalle_pedido d JOIN detalle_publicacion dp USING(id_detalle_publicacion)
        WHERE d.id_pedido=p_id_pedido AND NOT dp.estado_detalle_publicacion) THEN
        RAISE EXCEPTION 'Detalle no disponible';
    END IF;
    SELECT COALESCE(sum(cantidad_solicitada_detalle_pedido),0) INTO cantidad FROM detalle_pedido WHERE id_pedido=p_id_pedido;
    IF (cantidad>0) IS NOT TRUE THEN RAISE EXCEPTION 'Pedido vacío'; END IF;
    IF NOT (SELECT permite_exceder_tipo_disponibilidad FROM tipos_disponibilidad WHERE id_tipo_disponibilidad=pub.id_tipo_disponibilidad)
        AND cantidad > fn_calcular_stock_disponible(pub.id_publicacion) THEN
        RAISE EXCEPTION 'Disponibilidad estricta insuficiente';
    END IF;
    UPDATE detalle_pedido SET cantidad_confirmada_detalle_pedido=cantidad_solicitada_detalle_pedido WHERE id_pedido=p_id_pedido;
    IF (p_hash_codigo ~ '^[0-9a-f]{64}$' AND p_hash_qr ~ '^[0-9a-f]{64}$' AND p_hash_codigo <> p_hash_qr) IS NOT TRUE THEN RAISE EXCEPTION 'Credenciales inválidas'; END IF;
    INSERT INTO confirmaciones_entrega(id_pedido,hash_codigo_confirmacion_entrega,hash_token_qr_confirmacion_entrega)
    VALUES(p_id_pedido,p_hash_codigo,p_hash_qr);
    UPDATE pedidos SET id_estado_pedido=(SELECT id_estado_pedido FROM estados_pedido WHERE nombre_estado_pedido='Confirmado')
    WHERE id_pedido=p_id_pedido;
END;
$$;

-- 02. Reserva global de cantidades alternativas (JSON: ID detalle -> cantidad).
CREATE OR REPLACE PROCEDURE unibite.sp_enviar_contrapropuesta(p_id_pedido bigint, p_id_actor bigint, p_cantidades jsonb, p_observacion text)
LANGUAGE plpgsql SET search_path = pg_catalog, unibite AS $$
DECLARE
    p pedidos%ROWTYPE;
    pub publicaciones%ROWTYPE;
    vendedor bigint;
    estado text;
    cantidad bigint;
    propuesta bigint;
BEGIN
    IF current_setting('transaction_isolation') <> 'read committed' THEN
        RAISE EXCEPTION 'Se requiere READ COMMITTED';
    END IF;
    SELECT pu.* INTO STRICT pub FROM publicaciones pu JOIN pedidos pe
        ON pe.id_publicacion=pu.id_publicacion WHERE pe.id_pedido=p_id_pedido FOR UPDATE OF pu;
    SELECT * INTO STRICT p FROM pedidos WHERE id_pedido=p_id_pedido FOR UPDATE;
    SELECT n.id_usuario INTO STRICT vendedor FROM productos pr JOIN negocios n USING(id_negocio)
        WHERE pr.id_producto=pub.id_producto;
    SELECT nombre_estado_pedido INTO STRICT estado FROM estados_pedido WHERE id_estado_pedido=p.id_estado_pedido;
    IF p_id_actor IS DISTINCT FROM vendedor OR NOT EXISTS (
        SELECT 1 FROM usuarios WHERE id_usuario=p_id_actor AND estado_usuario) THEN
        RAISE EXCEPTION 'Actor no autorizado';
    END IF;
    IF (estado='Pendiente' AND current_timestamp < pub.fecha_limite_resolucion_publicacion) IS NOT TRUE THEN RAISE EXCEPTION 'Pedido no admite contrapropuesta'; END IF;
    IF jsonb_typeof(p_cantidades) IS DISTINCT FROM 'object' OR p_cantidades='{}'::jsonb THEN
        RAISE EXCEPTION 'Se requiere un objeto JSON con cantidades';
    END IF;
    IF EXISTS (SELECT 1 FROM jsonb_each(p_cantidades) j WHERE j.key !~ '^[1-9][0-9]*$'
        OR jsonb_typeof(j.value)<>'number' OR j.value::text !~ '^[1-9][0-9]*$') THEN
        RAISE EXCEPTION 'Identificadores y cantidades deben ser enteros positivos';
    END IF;
    IF EXISTS (SELECT 1 FROM jsonb_each_text(p_cantidades) j LEFT JOIN detalle_publicacion dp
        ON dp.id_detalle_publicacion=j.key::bigint WHERE dp.id_detalle_publicacion IS NULL
        OR dp.id_publicacion<>pub.id_publicacion OR NOT dp.estado_detalle_publicacion) THEN
        RAISE EXCEPTION 'Detalle de publicación inválido';
    END IF;
    SELECT sum(j.value::integer) INTO cantidad FROM jsonb_each_text(p_cantidades) j;
    IF NOT (SELECT permite_exceder_tipo_disponibilidad FROM tipos_disponibilidad WHERE id_tipo_disponibilidad=pub.id_tipo_disponibilidad)
        AND cantidad > fn_calcular_stock_disponible(pub.id_publicacion) THEN
        RAISE EXCEPTION 'Disponibilidad estricta insuficiente';
    END IF;
    INSERT INTO contrapropuestas(id_pedido,observacion_contrapropuesta) VALUES(p_id_pedido,p_observacion)
    RETURNING id_contrapropuesta INTO propuesta;
    INSERT INTO detalle_contrapropuesta(id_contrapropuesta,id_detalle_publicacion,cantidad_autorizada_detalle_contrapropuesta)
    SELECT propuesta,j.key::bigint,j.value::integer FROM jsonb_each_text(p_cantidades) j;
    UPDATE pedidos SET id_estado_pedido=(SELECT id_estado_pedido FROM estados_pedido WHERE nombre_estado_pedido='Contrapropuesta pendiente')
    WHERE id_pedido=p_id_pedido;
END;
$$;

-- 03. Acepta cantidades menores o iguales; NULL rechaza la propuesta.
CREATE OR REPLACE PROCEDURE unibite.sp_responder_contrapropuesta(p_id_pedido bigint, p_id_actor bigint, p_cantidades jsonb, p_hash_codigo text, p_hash_qr text, p_respuesta text)
LANGUAGE plpgsql SET search_path = pg_catalog, unibite AS $$
DECLARE
    p pedidos%ROWTYPE;
    pub publicaciones%ROWTYPE;
    vendedor bigint;
    estado text;
    propuesta bigint;
BEGIN
    IF current_setting('transaction_isolation') <> 'read committed' THEN
        RAISE EXCEPTION 'Se requiere READ COMMITTED';
    END IF;
    SELECT pu.* INTO STRICT pub FROM publicaciones pu JOIN pedidos pe
        ON pe.id_publicacion=pu.id_publicacion WHERE pe.id_pedido=p_id_pedido FOR UPDATE OF pu;
    SELECT * INTO STRICT p FROM pedidos WHERE id_pedido=p_id_pedido FOR UPDATE;
    SELECT n.id_usuario INTO STRICT vendedor FROM productos pr JOIN negocios n USING(id_negocio)
        WHERE pr.id_producto=pub.id_producto;
    SELECT nombre_estado_pedido INTO STRICT estado FROM estados_pedido WHERE id_estado_pedido=p.id_estado_pedido;
    IF p_id_actor IS DISTINCT FROM p.id_usuario OR NOT EXISTS (
        SELECT 1 FROM usuarios WHERE id_usuario=p_id_actor AND estado_usuario) THEN
        RAISE EXCEPTION 'Actor no autorizado';
    END IF;
    IF (estado='Contrapropuesta pendiente' AND current_timestamp < pub.fecha_limite_resolucion_publicacion) IS NOT TRUE THEN RAISE EXCEPTION 'Contrapropuesta no vigente'; END IF;
    SELECT id_contrapropuesta INTO STRICT propuesta FROM contrapropuestas WHERE id_pedido=p_id_pedido AND estado_contrapropuesta='pendiente' FOR UPDATE;
    IF p_cantidades IS NULL THEN
        UPDATE contrapropuestas SET estado_contrapropuesta='rechazada',fecha_respuesta_contrapropuesta=current_timestamp,respuesta_contrapropuesta=p_respuesta WHERE id_contrapropuesta=propuesta;
    UPDATE pedidos SET id_estado_pedido=(SELECT id_estado_pedido FROM estados_pedido WHERE nombre_estado_pedido='Rechazado')
    WHERE id_pedido=p_id_pedido;
        RETURN;
    END IF;
    IF jsonb_typeof(p_cantidades) IS DISTINCT FROM 'object' OR p_cantidades='{}'::jsonb THEN
        RAISE EXCEPTION 'Se requiere un objeto JSON con cantidades';
    END IF;
    IF EXISTS (SELECT 1 FROM jsonb_each(p_cantidades) j WHERE j.key !~ '^[1-9][0-9]*$'
        OR jsonb_typeof(j.value)<>'number' OR j.value::text !~ '^[1-9][0-9]*$') THEN
        RAISE EXCEPTION 'Identificadores y cantidades deben ser enteros positivos';
    END IF;
    IF EXISTS (SELECT 1 FROM jsonb_each_text(p_cantidades) j LEFT JOIN detalle_contrapropuesta dc
        ON dc.id_contrapropuesta=propuesta AND dc.id_detalle_publicacion=j.key::bigint
        WHERE dc.id_detalle_contrapropuesta IS NULL OR j.value::integer>dc.cantidad_autorizada_detalle_contrapropuesta) THEN
        RAISE EXCEPTION 'Cantidad superior a la autorizada o variante no ofrecida';
    END IF;
    UPDATE detalle_pedido SET cantidad_confirmada_detalle_pedido=0 WHERE id_pedido=p_id_pedido;
    INSERT INTO detalle_pedido(id_pedido,id_detalle_publicacion,cantidad_solicitada_detalle_pedido,cantidad_confirmada_detalle_pedido,precio_unitario_detalle_pedido)
    SELECT p_id_pedido,dp.id_detalle_publicacion,0,j.value::integer,dp.precio_detalle_publicacion
    FROM jsonb_each_text(p_cantidades) j JOIN detalle_publicacion dp ON dp.id_detalle_publicacion=j.key::bigint
    ON CONFLICT(id_pedido,id_detalle_publicacion) DO UPDATE SET cantidad_confirmada_detalle_pedido=EXCLUDED.cantidad_confirmada_detalle_pedido;
    UPDATE contrapropuestas SET estado_contrapropuesta='aceptada',fecha_respuesta_contrapropuesta=current_timestamp,respuesta_contrapropuesta=p_respuesta WHERE id_contrapropuesta=propuesta;
    IF (p_hash_codigo ~ '^[0-9a-f]{64}$' AND p_hash_qr ~ '^[0-9a-f]{64}$' AND p_hash_codigo <> p_hash_qr) IS NOT TRUE THEN RAISE EXCEPTION 'Credenciales inválidas'; END IF;
    INSERT INTO confirmaciones_entrega(id_pedido,hash_codigo_confirmacion_entrega,hash_token_qr_confirmacion_entrega)
    VALUES(p_id_pedido,p_hash_codigo,p_hash_qr);
    UPDATE pedidos SET id_estado_pedido=(SELECT id_estado_pedido FROM estados_pedido WHERE nombre_estado_pedido='Confirmado')
    WHERE id_pedido=p_id_pedido;
END;
$$;

-- 04. Cancela solicitudes pendientes o solicita cancelar un pedido confirmado.
CREATE OR REPLACE PROCEDURE unibite.sp_solicitar_cancelacion(p_id_pedido bigint, p_id_actor bigint)
LANGUAGE plpgsql SET search_path = pg_catalog, unibite AS $$
DECLARE
    p pedidos%ROWTYPE;
    pub publicaciones%ROWTYPE;
    vendedor bigint;
    estado text;
BEGIN
    IF current_setting('transaction_isolation') <> 'read committed' THEN
        RAISE EXCEPTION 'Se requiere READ COMMITTED';
    END IF;
    SELECT pu.* INTO STRICT pub FROM publicaciones pu JOIN pedidos pe
        ON pe.id_publicacion=pu.id_publicacion WHERE pe.id_pedido=p_id_pedido FOR UPDATE OF pu;
    SELECT * INTO STRICT p FROM pedidos WHERE id_pedido=p_id_pedido FOR UPDATE;
    SELECT n.id_usuario INTO STRICT vendedor FROM productos pr JOIN negocios n USING(id_negocio)
        WHERE pr.id_producto=pub.id_producto;
    SELECT nombre_estado_pedido INTO STRICT estado FROM estados_pedido WHERE id_estado_pedido=p.id_estado_pedido;
    IF p_id_actor IS DISTINCT FROM p.id_usuario OR NOT EXISTS (
        SELECT 1 FROM usuarios WHERE id_usuario=p_id_actor AND estado_usuario) THEN
        RAISE EXCEPTION 'Actor no autorizado';
    END IF;
    IF estado IN ('Pendiente','Contrapropuesta pendiente') THEN
        UPDATE contrapropuestas SET estado_contrapropuesta='cancelada',fecha_respuesta_contrapropuesta=current_timestamp WHERE id_pedido=p_id_pedido AND estado_contrapropuesta='pendiente';
    UPDATE pedidos SET id_estado_pedido=(SELECT id_estado_pedido FROM estados_pedido WHERE nombre_estado_pedido='Cancelado')
    WHERE id_pedido=p_id_pedido;
    ELSIF estado='Confirmado' THEN
    UPDATE pedidos SET id_estado_pedido=(SELECT id_estado_pedido FROM estados_pedido WHERE nombre_estado_pedido='Cancelación solicitada')
    WHERE id_pedido=p_id_pedido;
    ELSE RAISE EXCEPTION 'Pedido no cancelable'; END IF;
END;
$$;

-- 05. El vendedor acepta o rechaza; recuperación total o ninguna.
CREATE OR REPLACE PROCEDURE unibite.sp_resolver_cancelacion(p_id_pedido bigint, p_id_actor bigint, p_aceptar boolean, p_liberar boolean)
LANGUAGE plpgsql SET search_path = pg_catalog, unibite AS $$
DECLARE
    p pedidos%ROWTYPE;
    pub publicaciones%ROWTYPE;
    vendedor bigint;
    estado text;
BEGIN
    IF current_setting('transaction_isolation') <> 'read committed' THEN
        RAISE EXCEPTION 'Se requiere READ COMMITTED';
    END IF;
    SELECT pu.* INTO STRICT pub FROM publicaciones pu JOIN pedidos pe
        ON pe.id_publicacion=pu.id_publicacion WHERE pe.id_pedido=p_id_pedido FOR UPDATE OF pu;
    SELECT * INTO STRICT p FROM pedidos WHERE id_pedido=p_id_pedido FOR UPDATE;
    SELECT n.id_usuario INTO STRICT vendedor FROM productos pr JOIN negocios n USING(id_negocio)
        WHERE pr.id_producto=pub.id_producto;
    SELECT nombre_estado_pedido INTO STRICT estado FROM estados_pedido WHERE id_estado_pedido=p.id_estado_pedido;
    IF p_id_actor IS DISTINCT FROM vendedor OR NOT EXISTS (
        SELECT 1 FROM usuarios WHERE id_usuario=p_id_actor AND estado_usuario) THEN
        RAISE EXCEPTION 'Actor no autorizado';
    END IF;
    IF (estado='Cancelación solicitada' AND p_aceptar IS NOT NULL AND p_liberar IS NOT NULL AND (p_aceptar OR NOT p_liberar)) IS NOT TRUE THEN RAISE EXCEPTION 'Resolución inválida'; END IF;
    IF p_aceptar THEN
        UPDATE confirmaciones_entrega SET estado_confirmacion_entrega=false WHERE id_pedido=p_id_pedido;
    UPDATE pedidos SET id_estado_pedido=(SELECT id_estado_pedido FROM estados_pedido WHERE nombre_estado_pedido='Cancelado') , liberar_unidades_pedido=p_liberar
    WHERE id_pedido=p_id_pedido;
    ELSE
    UPDATE pedidos SET id_estado_pedido=(SELECT id_estado_pedido FROM estados_pedido WHERE nombre_estado_pedido='Confirmado')
    WHERE id_pedido=p_id_pedido;
    END IF;
END;
$$;

-- 06. Expira un pedido pendiente vencido; invocable desde una tarea programada.
CREATE OR REPLACE PROCEDURE unibite.sp_expirar_pedido(p_id_pedido bigint)
LANGUAGE plpgsql SET search_path = pg_catalog, unibite AS $$
DECLARE
    p pedidos%ROWTYPE;
    pub publicaciones%ROWTYPE;
    vendedor bigint;
    estado text;
BEGIN
    IF current_setting('transaction_isolation') <> 'read committed' THEN
        RAISE EXCEPTION 'Se requiere READ COMMITTED';
    END IF;
    SELECT pu.* INTO STRICT pub FROM publicaciones pu JOIN pedidos pe
        ON pe.id_publicacion=pu.id_publicacion WHERE pe.id_pedido=p_id_pedido FOR UPDATE OF pu;
    SELECT * INTO STRICT p FROM pedidos WHERE id_pedido=p_id_pedido FOR UPDATE;
    SELECT n.id_usuario INTO STRICT vendedor FROM productos pr JOIN negocios n USING(id_negocio)
        WHERE pr.id_producto=pub.id_producto;
    SELECT nombre_estado_pedido INTO STRICT estado FROM estados_pedido WHERE id_estado_pedido=p.id_estado_pedido;
    IF (estado IN ('Pendiente','Contrapropuesta pendiente') AND current_timestamp>=pub.fecha_limite_resolucion_publicacion) IS NOT TRUE THEN RAISE EXCEPTION 'Pedido no expirado o ya resuelto'; END IF;
    UPDATE contrapropuestas SET estado_contrapropuesta='expirada',fecha_respuesta_contrapropuesta=current_timestamp WHERE id_pedido=p_id_pedido AND estado_contrapropuesta='pendiente';
    UPDATE pedidos SET id_estado_pedido=(SELECT id_estado_pedido FROM estados_pedido WHERE nombre_estado_pedido='Expirado')
    WHERE id_pedido=p_id_pedido;
END;
$$;

-- 07. Registra manualmente el pago externo, sin procesar dinero.
CREATE OR REPLACE PROCEDURE unibite.sp_confirmar_pago(p_id_pedido bigint, p_id_actor bigint, p_id_modalidad_pago bigint)
LANGUAGE plpgsql SET search_path = pg_catalog, unibite AS $$
DECLARE
    p pedidos%ROWTYPE;
    pub publicaciones%ROWTYPE;
    vendedor bigint;
    estado text;
BEGIN
    IF current_setting('transaction_isolation') <> 'read committed' THEN
        RAISE EXCEPTION 'Se requiere READ COMMITTED';
    END IF;
    SELECT pu.* INTO STRICT pub FROM publicaciones pu JOIN pedidos pe
        ON pe.id_publicacion=pu.id_publicacion WHERE pe.id_pedido=p_id_pedido FOR UPDATE OF pu;
    SELECT * INTO STRICT p FROM pedidos WHERE id_pedido=p_id_pedido FOR UPDATE;
    SELECT n.id_usuario INTO STRICT vendedor FROM productos pr JOIN negocios n USING(id_negocio)
        WHERE pr.id_producto=pub.id_producto;
    SELECT nombre_estado_pedido INTO STRICT estado FROM estados_pedido WHERE id_estado_pedido=p.id_estado_pedido;
    IF p_id_actor IS DISTINCT FROM vendedor OR NOT EXISTS (
        SELECT 1 FROM usuarios WHERE id_usuario=p_id_actor AND estado_usuario) THEN
        RAISE EXCEPTION 'Actor no autorizado';
    END IF;
    IF (estado IN ('Confirmado','Entregado','No retirado') AND p.fecha_pago_pedido IS NULL) IS NOT TRUE THEN RAISE EXCEPTION 'Pago no confirmable'; END IF;
    IF NOT EXISTS (SELECT 1 FROM productos pr JOIN negocios_modalidades_pago nm USING(id_negocio)
        JOIN modalidades_pago m USING(id_modalidad_pago) WHERE pr.id_producto=pub.id_producto AND nm.id_modalidad_pago=p_id_modalidad_pago
        AND nm.estado_negocio_modalidad_pago AND m.estado_modalidad_pago) THEN RAISE EXCEPTION 'Modalidad no admitida'; END IF;
    UPDATE pedidos SET id_modalidad_pago=p_id_modalidad_pago,fecha_pago_pedido=current_timestamp WHERE id_pedido=p_id_pedido;
END;
$$;

-- 08. Valida credencial, registra intentos y consume ambos métodos en una transacción.
CREATE OR REPLACE PROCEDURE unibite.sp_confirmar_entrega(p_id_pedido bigint, p_id_actor bigint, p_metodo text, p_hash_verificado text, INOUT resultado text DEFAULT NULL)
LANGUAGE plpgsql SET search_path = pg_catalog, unibite AS $$
DECLARE
    p pedidos%ROWTYPE;
    pub publicaciones%ROWTYPE;
    vendedor bigint;
    estado text;
    c confirmaciones_entrega%ROWTYPE;
    intentos integer;
BEGIN
    IF current_setting('transaction_isolation') <> 'read committed' THEN
        RAISE EXCEPTION 'Se requiere READ COMMITTED';
    END IF;
    SELECT pu.* INTO STRICT pub FROM publicaciones pu JOIN pedidos pe
        ON pe.id_publicacion=pu.id_publicacion WHERE pe.id_pedido=p_id_pedido FOR UPDATE OF pu;
    SELECT * INTO STRICT p FROM pedidos WHERE id_pedido=p_id_pedido FOR UPDATE;
    SELECT n.id_usuario INTO STRICT vendedor FROM productos pr JOIN negocios n USING(id_negocio)
        WHERE pr.id_producto=pub.id_producto;
    SELECT nombre_estado_pedido INTO STRICT estado FROM estados_pedido WHERE id_estado_pedido=p.id_estado_pedido;
    IF p_id_actor IS DISTINCT FROM vendedor OR NOT EXISTS (
        SELECT 1 FROM usuarios WHERE id_usuario=p_id_actor AND estado_usuario) THEN
        RAISE EXCEPTION 'Actor no autorizado';
    END IF;
    IF (estado='Confirmado' AND p_metodo IN ('manual','qr')) IS NOT TRUE THEN RAISE EXCEPTION 'Entrega no permitida'; END IF;
    SELECT * INTO STRICT c FROM confirmaciones_entrega WHERE id_pedido=p_id_pedido FOR UPDATE;
    IF NOT c.estado_confirmacion_entrega OR c.fecha_validacion_confirmacion_entrega IS NOT NULL THEN RAISE EXCEPTION 'Credencial inhabilitada'; END IF;
    IF c.fecha_bloqueo_hasta_confirmacion_entrega>current_timestamp THEN resultado:='bloqueado'; RETURN; END IF;
    intentos:=CASE WHEN c.fecha_bloqueo_hasta_confirmacion_entrega IS NOT NULL THEN 0 ELSE c.intentos_confirmacion_entrega END;
    IF (p_hash_verificado ~ '^[0-9a-f]{64}$' AND p_hash_verificado=CASE p_metodo WHEN 'manual' THEN c.hash_codigo_confirmacion_entrega ELSE c.hash_token_qr_confirmacion_entrega END) IS NOT TRUE THEN
        intentos:=intentos+1;
        UPDATE confirmaciones_entrega SET intentos_confirmacion_entrega=intentos,fecha_bloqueo_hasta_confirmacion_entrega=CASE WHEN intentos>=5 THEN current_timestamp+interval '5 minutes' ELSE NULL END WHERE id_pedido=p_id_pedido;
        resultado:=CASE WHEN intentos>=5 THEN 'bloqueado' ELSE 'incorrecto' END;
        RETURN; -- no lanzar excepción: conservar el intento fallido al confirmar la transacción
    END IF;
    IF p.fecha_pago_pedido IS NULL OR p.id_modalidad_pago IS NULL THEN RAISE EXCEPTION 'El pedido debe estar pagado antes de entregarse'; END IF;
    UPDATE confirmaciones_entrega SET id_usuario=p_id_actor,metodo_confirmacion_entrega=p_metodo,fecha_validacion_confirmacion_entrega=current_timestamp,estado_confirmacion_entrega=false,fecha_bloqueo_hasta_confirmacion_entrega=NULL WHERE id_pedido=p_id_pedido;
    UPDATE pedidos SET id_estado_pedido=(SELECT id_estado_pedido FROM estados_pedido WHERE nombre_estado_pedido='Entregado')
    WHERE id_pedido=p_id_pedido;
    resultado:='entregado';
END;
$$;

-- Verificación previa: conserva intentos de error, no consume credencial ni registra entrega/pago.
CREATE OR REPLACE PROCEDURE unibite.sp_verificar_entrega(p_id_pedido bigint, p_id_actor bigint, p_metodo text, p_hash_verificado text, INOUT resultado text DEFAULT NULL)
LANGUAGE plpgsql SET search_path = pg_catalog, unibite AS $$
DECLARE
    p pedidos%ROWTYPE;
    pub publicaciones%ROWTYPE;
    vendedor bigint;
    estado text;
    c confirmaciones_entrega%ROWTYPE;
    intentos integer;
BEGIN
    IF current_setting('transaction_isolation') <> 'read committed' THEN
        RAISE EXCEPTION 'Se requiere READ COMMITTED';
    END IF;
    SELECT pu.* INTO STRICT pub FROM publicaciones pu JOIN pedidos pe
        ON pe.id_publicacion=pu.id_publicacion WHERE pe.id_pedido=p_id_pedido FOR UPDATE OF pu;
    SELECT * INTO STRICT p FROM pedidos WHERE id_pedido=p_id_pedido FOR UPDATE;
    SELECT n.id_usuario INTO STRICT vendedor FROM productos pr JOIN negocios n USING(id_negocio)
        WHERE pr.id_producto=pub.id_producto;
    SELECT nombre_estado_pedido INTO STRICT estado FROM estados_pedido WHERE id_estado_pedido=p.id_estado_pedido;
    IF p_id_actor IS DISTINCT FROM vendedor OR NOT EXISTS (
        SELECT 1 FROM usuarios WHERE id_usuario=p_id_actor AND estado_usuario) THEN
        RAISE EXCEPTION 'Actor no autorizado';
    END IF;
    IF (estado='Confirmado' AND p_metodo IN ('manual','qr')) IS NOT TRUE THEN RAISE EXCEPTION 'Entrega no permitida'; END IF;
    SELECT * INTO STRICT c FROM confirmaciones_entrega WHERE id_pedido=p_id_pedido FOR UPDATE;
    IF NOT c.estado_confirmacion_entrega OR c.fecha_validacion_confirmacion_entrega IS NOT NULL THEN RAISE EXCEPTION 'Credencial inhabilitada'; END IF;
    IF c.fecha_bloqueo_hasta_confirmacion_entrega>current_timestamp THEN resultado:='bloqueado'; RETURN; END IF;
    intentos:=CASE WHEN c.fecha_bloqueo_hasta_confirmacion_entrega IS NOT NULL THEN 0 ELSE c.intentos_confirmacion_entrega END;
    IF (p_hash_verificado ~ '^[0-9a-f]{64}$' AND p_hash_verificado=CASE p_metodo WHEN 'manual' THEN c.hash_codigo_confirmacion_entrega ELSE c.hash_token_qr_confirmacion_entrega END) IS NOT TRUE THEN
        intentos:=intentos+1;
        UPDATE confirmaciones_entrega SET intentos_confirmacion_entrega=intentos,fecha_bloqueo_hasta_confirmacion_entrega=CASE WHEN intentos>=5 THEN current_timestamp+interval '5 minutes' ELSE NULL END WHERE id_pedido=p_id_pedido;
        resultado:=CASE WHEN intentos>=5 THEN 'bloqueado' ELSE 'incorrecto' END;
        RETURN; -- no lanzar excepción: conservar el intento fallido al confirmar la transacción
    END IF;
    resultado:='verificado'; -- no consumir el PIN/QR ni cambiar estado
END;
$$;
REVOKE EXECUTE ON PROCEDURE unibite.sp_verificar_entrega(bigint,bigint,text,text,text) FROM PUBLIC;

-- 09. Regenera credenciales por el comprador, con intervalo de 60 segundos.
CREATE OR REPLACE PROCEDURE unibite.sp_regenerar_codigos_entrega(p_id_pedido bigint, p_id_actor bigint, p_hash_codigo text, p_hash_qr text)
LANGUAGE plpgsql SET search_path = pg_catalog, unibite AS $$
DECLARE
    p pedidos%ROWTYPE;
    pub publicaciones%ROWTYPE;
    vendedor bigint;
    estado text;
BEGIN
    IF current_setting('transaction_isolation') <> 'read committed' THEN
        RAISE EXCEPTION 'Se requiere READ COMMITTED';
    END IF;
    SELECT pu.* INTO STRICT pub FROM publicaciones pu JOIN pedidos pe
        ON pe.id_publicacion=pu.id_publicacion WHERE pe.id_pedido=p_id_pedido FOR UPDATE OF pu;
    SELECT * INTO STRICT p FROM pedidos WHERE id_pedido=p_id_pedido FOR UPDATE;
    SELECT n.id_usuario INTO STRICT vendedor FROM productos pr JOIN negocios n USING(id_negocio)
        WHERE pr.id_producto=pub.id_producto;
    SELECT nombre_estado_pedido INTO STRICT estado FROM estados_pedido WHERE id_estado_pedido=p.id_estado_pedido;
    IF p_id_actor IS DISTINCT FROM p.id_usuario OR NOT EXISTS (
        SELECT 1 FROM usuarios WHERE id_usuario=p_id_actor AND estado_usuario) THEN
        RAISE EXCEPTION 'Actor no autorizado';
    END IF;
    IF (estado='Confirmado') IS NOT TRUE THEN RAISE EXCEPTION 'Pedido no admite regeneración'; END IF;
    IF (p_hash_codigo ~ '^[0-9a-f]{64}$' AND p_hash_qr ~ '^[0-9a-f]{64}$' AND p_hash_codigo <> p_hash_qr) IS NOT TRUE THEN RAISE EXCEPTION 'Credenciales inválidas'; END IF;
    UPDATE confirmaciones_entrega SET hash_codigo_confirmacion_entrega=p_hash_codigo,hash_token_qr_confirmacion_entrega=p_hash_qr,
        fecha_generacion_confirmacion_entrega=current_timestamp
    WHERE id_pedido=p_id_pedido AND estado_confirmacion_entrega AND fecha_validacion_confirmacion_entrega IS NULL
        AND fecha_generacion_confirmacion_entrega<=current_timestamp-interval '60 seconds'
        AND (fecha_bloqueo_hasta_confirmacion_entrega IS NULL OR fecha_bloqueo_hasta_confirmacion_entrega<=current_timestamp)
        AND hash_codigo_confirmacion_entrega<>p_hash_codigo AND hash_token_qr_confirmacion_entrega<>p_hash_qr;
    IF NOT FOUND THEN RAISE EXCEPTION 'Regeneración no permitida todavía o credenciales repetidas'; END IF;
END;
$$;

-- 10. Marca pedido no retirado después del plazo, sin recuperar unidades.
CREATE OR REPLACE PROCEDURE unibite.sp_marcar_no_retirado(p_id_pedido bigint, p_id_actor bigint)
LANGUAGE plpgsql SET search_path = pg_catalog, unibite AS $$
DECLARE
    p pedidos%ROWTYPE;
    pub publicaciones%ROWTYPE;
    vendedor bigint;
    estado text;
BEGIN
    IF current_setting('transaction_isolation') <> 'read committed' THEN
        RAISE EXCEPTION 'Se requiere READ COMMITTED';
    END IF;
    SELECT pu.* INTO STRICT pub FROM publicaciones pu JOIN pedidos pe
        ON pe.id_publicacion=pu.id_publicacion WHERE pe.id_pedido=p_id_pedido FOR UPDATE OF pu;
    SELECT * INTO STRICT p FROM pedidos WHERE id_pedido=p_id_pedido FOR UPDATE;
    SELECT n.id_usuario INTO STRICT vendedor FROM productos pr JOIN negocios n USING(id_negocio)
        WHERE pr.id_producto=pub.id_producto;
    SELECT nombre_estado_pedido INTO STRICT estado FROM estados_pedido WHERE id_estado_pedido=p.id_estado_pedido;
    IF p_id_actor IS DISTINCT FROM vendedor OR NOT EXISTS (
        SELECT 1 FROM usuarios WHERE id_usuario=p_id_actor AND estado_usuario) THEN
        RAISE EXCEPTION 'Actor no autorizado';
    END IF;
    IF (estado='Confirmado' AND current_timestamp>=pub.fecha_limite_retiro_publicacion) IS NOT TRUE THEN RAISE EXCEPTION 'No se puede marcar como no retirado'; END IF;
    UPDATE confirmaciones_entrega SET estado_confirmacion_entrega=false WHERE id_pedido=p_id_pedido;
    UPDATE pedidos SET id_estado_pedido=(SELECT id_estado_pedido FROM estados_pedido WHERE nombre_estado_pedido='No retirado')
    WHERE id_pedido=p_id_pedido;
END;
$$;

-- Restringir las diez rutinas a roles administrativos/backend autorizados.
DO $$
DECLARE f record; r text;
BEGIN
    FOR f IN SELECT p.oid::regprocedure AS firma FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
      WHERE n.nspname='unibite' AND p.prokind='p' AND p.proname IN ('sp_confirmar_pedido',
    'sp_enviar_contrapropuesta',
    'sp_responder_contrapropuesta',
    'sp_solicitar_cancelacion',
    'sp_resolver_cancelacion',
    'sp_expirar_pedido',
    'sp_confirmar_pago',
    'sp_confirmar_entrega',
    'sp_regenerar_codigos_entrega',
    'sp_marcar_no_retirado') LOOP
        EXECUTE format('REVOKE ALL ON PROCEDURE %s FROM PUBLIC',f.firma);
        FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=r) THEN
                EXECUTE format('REVOKE ALL ON PROCEDURE %s FROM %I',f.firma,r);
            END IF;
        END LOOP;
    END LOOP;
END $$;
COMMIT;

-- Comprobación de creación (10 filas).
SELECT p.proname AS procedimiento, pg_get_function_identity_arguments(p.oid) AS parametros
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='unibite' AND p.prokind='p' AND p.proname IN ('sp_confirmar_pedido',
    'sp_enviar_contrapropuesta',
    'sp_responder_contrapropuesta',
    'sp_solicitar_cancelacion',
    'sp_resolver_cancelacion',
    'sp_expirar_pedido',
    'sp_confirmar_pago',
    'sp_confirmar_entrega',
    'sp_regenerar_codigos_entrega',
    'sp_marcar_no_retirado')
ORDER BY p.proname;

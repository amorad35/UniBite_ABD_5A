-- UniBite | Base V3.1 consolidada para frontend V3.3 (40 tablas).
-- UniBite | ABD 5A | 03: diez funciones académicas
-- Ejecutar después de 01 y 02. No modifica datos.
-- Las validaciones de lectura no sustituyen las transacciones de escritura.
BEGIN;

-- 01. Total del pedido: solicitado antes de confirmar, definitivo después.
CREATE OR REPLACE FUNCTION unibite.fn_calcular_total_pedido(p_id_pedido bigint)
RETURNS numeric LANGUAGE sql STABLE SET search_path = pg_catalog, unibite AS $$
 SELECT COALESCE(sum(CASE WHEN p.fecha_confirmacion_pedido IS NULL
     THEN d.cantidad_solicitada_detalle_pedido ELSE d.cantidad_confirmada_detalle_pedido END
     * d.precio_unitario_detalle_pedido),0)
 FROM pedidos p LEFT JOIN detalle_pedido d USING (id_pedido)
 WHERE p.id_pedido=p_id_pedido GROUP BY p.id_pedido;
$$;

-- 02. Disponibilidad global: reservas pendientes + unidades consumidas.
-- Una reserva se conserva hasta que la contrapropuesta se resuelva realmente.
CREATE OR REPLACE FUNCTION unibite.fn_calcular_stock_disponible(p_id_publicacion bigint)
RETURNS bigint LANGUAGE sql STABLE SET search_path = pg_catalog, unibite AS $$
 SELECT GREATEST(0, pub.cantidad_limite_publicacion::bigint
   - COALESCE((SELECT sum(d.cantidad_confirmada_detalle_pedido)
     FROM pedidos p JOIN estados_pedido e USING(id_estado_pedido)
     JOIN detalle_pedido d USING(id_pedido)
     WHERE p.id_publicacion=pub.id_publicacion
       AND (e.nombre_estado_pedido IN ('Confirmado','Cancelación solicitada','Entregado','No retirado')
         OR (e.nombre_estado_pedido='Cancelado' AND p.fecha_confirmacion_pedido IS NOT NULL
             AND NOT p.liberar_unidades_pedido))),0)
   - COALESCE((SELECT sum(d.cantidad_autorizada_detalle_contrapropuesta)
     FROM pedidos p JOIN estados_pedido e USING(id_estado_pedido)
     JOIN contrapropuestas c USING(id_pedido)
     JOIN detalle_contrapropuesta d USING(id_contrapropuesta)
     WHERE p.id_publicacion=pub.id_publicacion AND e.nombre_estado_pedido='Contrapropuesta pendiente'
       AND c.estado_contrapropuesta='pendiente'),0))
 FROM publicaciones pub WHERE pub.id_publicacion=p_id_publicacion;
$$;

-- 03. Horario y habilitación de una publicación para nuevas solicitudes.
CREATE OR REPLACE FUNCTION unibite.fn_validar_horario_pedido(p_id_publicacion bigint)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, unibite AS $$
 SELECT EXISTS(SELECT 1 FROM publicaciones pu JOIN productos pr USING(id_producto)
 JOIN negocios n USING(id_negocio) JOIN estados_negocio en USING(id_estado_negocio)
 JOIN usuarios u ON u.id_usuario=n.id_usuario
 JOIN tipos_disponibilidad td USING(id_tipo_disponibilidad)
 JOIN lugares_entrega l USING(id_lugar_entrega)
 WHERE pu.id_publicacion=p_id_publicacion AND pu.estado_publicacion='activa'
 AND current_timestamp < pu.fecha_limite_solicitud_publicacion
 AND pr.estado_producto AND u.estado_usuario AND en.nombre_estado_negocio='Aprobado'
 AND en.estado_estado_negocio AND td.estado_tipo_disponibilidad AND l.estado_lugar_entrega
 AND EXISTS(SELECT 1 FROM detalle_publicacion d WHERE d.id_publicacion=pu.id_publicacion AND d.estado_detalle_publicacion));
$$;

-- 04. Número de pedidos históricos de un comprador.
CREATE OR REPLACE FUNCTION unibite.fn_contar_pedidos_usuario(p_id_usuario bigint)
RETURNS bigint LANGUAGE sql STABLE SET search_path = pg_catalog, unibite AS $$
 SELECT count(*) FROM pedidos WHERE id_usuario=p_id_usuario;
$$;

-- 05. Importe comercial de pedidos entregados del emprendedor (no es flujo de caja).
CREATE OR REPLACE FUNCTION unibite.fn_calcular_ventas_emprendedor(p_id_usuario bigint)
RETURNS numeric LANGUAGE sql STABLE SET search_path = pg_catalog, unibite AS $$
 SELECT COALESCE(sum(d.cantidad_confirmada_detalle_pedido*d.precio_unitario_detalle_pedido),0)
 FROM negocios n JOIN productos pr USING(id_negocio) JOIN publicaciones pu USING(id_producto)
 JOIN pedidos p USING(id_publicacion) JOIN estados_pedido e USING(id_estado_pedido)
 JOIN detalle_pedido d USING(id_pedido)
 WHERE n.id_usuario=p_id_usuario AND e.nombre_estado_pedido='Entregado';
$$;

-- 06. Validación preliminar de la cantidad global solicitada.
-- Flexible admite exceder el límite; estricta no. No realiza ninguna reserva.
CREATE OR REPLACE FUNCTION unibite.fn_validar_cantidad_pedido(p_id_publicacion bigint,p_cantidad integer)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, unibite AS $$
 SELECT COALESCE(p_cantidad>0 AND fn_validar_horario_pedido(p_id_publicacion)
   AND EXISTS(SELECT 1 FROM publicaciones p JOIN tipos_disponibilidad t USING(id_tipo_disponibilidad)
     WHERE p.id_publicacion=p_id_publicacion AND (t.permite_exceder_tipo_disponibilidad
        OR p_cantidad<=fn_calcular_stock_disponible(p_id_publicacion))),false);
$$;

-- 07. Total máximo autorizado en la contrapropuesta.
-- El precio ofertado debe permanecer protegido hasta la resolución.
CREATE OR REPLACE FUNCTION unibite.fn_calcular_total_contrapropuesta(p_id_contrapropuesta bigint)
RETURNS numeric LANGUAGE sql STABLE SET search_path = pg_catalog, unibite AS $$
 SELECT COALESCE(sum(d.cantidad_autorizada_detalle_contrapropuesta*dp.precio_detalle_publicacion),0)
 FROM contrapropuestas c LEFT JOIN detalle_contrapropuesta d USING(id_contrapropuesta)
 LEFT JOIN detalle_publicacion dp USING(id_detalle_publicacion)
 WHERE c.id_contrapropuesta=p_id_contrapropuesta GROUP BY c.id_contrapropuesta;
$$;

-- 08. Publicaciones de un negocio que admiten solicitudes por horario y estado.
CREATE OR REPLACE FUNCTION unibite.fn_contar_publicaciones_activas(p_id_negocio bigint)
RETURNS bigint LANGUAGE sql STABLE SET search_path = pg_catalog, unibite AS $$
 SELECT count(*) FROM publicaciones p JOIN productos pr USING(id_producto)
 JOIN tipos_disponibilidad t USING(id_tipo_disponibilidad)
 WHERE pr.id_negocio=p_id_negocio AND fn_validar_horario_pedido(p.id_publicacion)
 AND (t.permite_exceder_tipo_disponibilidad OR fn_calcular_stock_disponible(p.id_publicacion)>0);
$$;

-- 09. Unidades efectivamente entregadas de un producto.
CREATE OR REPLACE FUNCTION unibite.fn_calcular_unidades_vendidas(p_id_producto bigint)
RETURNS bigint LANGUAGE sql STABLE SET search_path = pg_catalog, unibite AS $$
 SELECT COALESCE(sum(d.cantidad_confirmada_detalle_pedido),0)
 FROM publicaciones pu JOIN pedidos p USING(id_publicacion) JOIN estados_pedido e USING(id_estado_pedido)
 JOIN detalle_pedido d USING(id_pedido)
 WHERE pu.id_producto=p_id_producto AND e.nombre_estado_pedido='Entregado';
$$;

-- 10. Comprobación preliminar de entrega desde un backend de confianza.
-- p_hash_verificado: HMAC SHA-256 (hexadecimal) calculado por el backend
-- a partir del código de seis dígitos y una clave secreta (no se recibe el PIN).
-- No incrementa intentos, no consume la credencial ni marca entregado:
-- estas operaciones deberán hacerse atómicamente en un procedimiento.
CREATE OR REPLACE FUNCTION unibite.fn_validar_codigo_entrega(p_id_pedido bigint,p_id_vendedor bigint,p_hash_verificado text)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, unibite AS $$
 SELECT EXISTS(SELECT 1 FROM confirmaciones_entrega c JOIN pedidos p USING(id_pedido)
 JOIN estados_pedido e USING(id_estado_pedido) JOIN publicaciones pu USING(id_publicacion)
 JOIN productos pr USING(id_producto) JOIN negocios n USING(id_negocio)
 JOIN usuarios u ON u.id_usuario=n.id_usuario
 WHERE p.id_pedido=p_id_pedido AND n.id_usuario=p_id_vendedor AND u.estado_usuario
 AND e.nombre_estado_pedido='Confirmado' AND c.estado_confirmacion_entrega
 AND c.fecha_validacion_confirmacion_entrega IS NULL
 AND current_timestamp>=c.fecha_generacion_confirmacion_entrega
 AND (c.fecha_bloqueo_hasta_confirmacion_entrega IS NULL OR c.fecha_bloqueo_hasta_confirmacion_entrega<=current_timestamp)
 AND (c.intentos_confirmacion_entrega<5 OR c.fecha_bloqueo_hasta_confirmacion_entrega<=current_timestamp)
 AND p_hash_verificado ~ '^[0-9a-f]{64}$'
 AND c.hash_codigo_confirmacion_entrega=p_hash_verificado);
$$;

-- No exponer las funciones académicas a clientes públicos.
REVOKE EXECUTE ON FUNCTION unibite.fn_calcular_total_pedido(bigint),
 unibite.fn_calcular_stock_disponible(bigint), unibite.fn_validar_horario_pedido(bigint),
 unibite.fn_contar_pedidos_usuario(bigint), unibite.fn_calcular_ventas_emprendedor(bigint),
 unibite.fn_validar_cantidad_pedido(bigint,integer), unibite.fn_calcular_total_contrapropuesta(bigint),
 unibite.fn_contar_publicaciones_activas(bigint), unibite.fn_calcular_unidades_vendidas(bigint),
 unibite.fn_validar_codigo_entrega(bigint,bigint,text) FROM PUBLIC;
DO $$
DECLARE r text; f record;
BEGIN
 FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') LOOP
  FOR f IN SELECT p.oid::regprocedure AS firma FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='unibite' AND p.proname IN ('fn_calcular_total_pedido','fn_calcular_stock_disponible','fn_validar_horario_pedido','fn_contar_pedidos_usuario','fn_calcular_ventas_emprendedor','fn_validar_cantidad_pedido','fn_calcular_total_contrapropuesta','fn_contar_publicaciones_activas','fn_calcular_unidades_vendidas','fn_validar_codigo_entrega') LOOP
   EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM %I', f.firma,r);
  END LOOP;
 END LOOP;
END $$;
COMMIT;

-- Comprobación: deben aparecer las diez funciones.
SELECT p.proname AS funcion, pg_catalog.pg_get_function_identity_arguments(p.oid) AS parametros
FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='unibite' AND p.prokind='f' AND p.proname IN (
 'fn_calcular_total_pedido','fn_calcular_stock_disponible','fn_validar_horario_pedido',
 'fn_contar_pedidos_usuario','fn_calcular_ventas_emprendedor','fn_validar_cantidad_pedido',
 'fn_calcular_total_contrapropuesta','fn_contar_publicaciones_activas','fn_calcular_unidades_vendidas','fn_validar_codigo_entrega')
ORDER BY p.proname;

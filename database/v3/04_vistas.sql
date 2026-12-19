-- UniBite | Base V3.1 consolidada para frontend V3.3 (40 tablas).
-- UniBite | ABD 5A | 04: trece vistas (10 originales + 3 V2)
-- Ejecutar después de 01, 02 y 03. No modifica los datos.
-- Vistas administrativas/de backend; no se exponen a clientes públicos.
BEGIN;
SET LOCAL search_path = pg_catalog, unibite;

-- 01. Negocios aprobados con propietario activo.
CREATE OR REPLACE VIEW unibite.vw_emprendimientos_activos AS
SELECT n.id_negocio, n.nombre_negocio, n.descripcion_negocio, n.logo_negocio,
       n.telefono_negocio, n.id_usuario, n.fecha_creacion_negocio
FROM negocios n JOIN estados_negocio e USING (id_estado_negocio)
JOIN usuarios u ON u.id_usuario = n.id_usuario
WHERE e.nombre_estado_negocio = 'Aprobado' AND e.estado_estado_negocio
  AND u.estado_usuario;

-- 02. Catálogo activo, clasificado por categoría.
CREATE OR REPLACE VIEW unibite.vw_productos_por_categoria AS
SELECT p.id_producto, p.nombre_producto, p.descripcion_producto,
       p.precio_producto, c.id_categoria, c.nombre_categoria,
       n.id_negocio, n.nombre_negocio
FROM productos p JOIN categorias c USING (id_categoria)
JOIN vw_emprendimientos_activos n USING (id_negocio)
WHERE p.estado_producto AND c.estado_categoria;

-- 03. Publicaciones que admiten nuevas solicitudes.
-- No mostrar al comprador el stock cuando el vendedor lo haya ocultado.
CREATE OR REPLACE VIEW unibite.vw_publicaciones_disponibles AS
SELECT p.id_publicacion, p.titulo_publicacion, p.id_producto,
       pr.nombre_producto, pr.id_negocio, pr.nombre_negocio,
       l.nombre_lugar_entrega, p.indicaciones_entrega_publicacion,
       t.nombre_tipo_disponibilidad, p.fecha_limite_solicitud_publicacion,
       p.fecha_entrega_publicacion, p.fecha_limite_retiro_publicacion,
       CASE WHEN p.mostrar_disponibilidad_publicacion THEN s.disponibles END AS cantidad_disponible,
       precios.precio_desde
FROM publicaciones p JOIN vw_productos_por_categoria pr USING (id_producto)
JOIN lugares_entrega l USING (id_lugar_entrega)
JOIN tipos_disponibilidad t USING (id_tipo_disponibilidad)
CROSS JOIN LATERAL (SELECT fn_calcular_stock_disponible(p.id_publicacion) AS disponibles) s
CROSS JOIN LATERAL (SELECT min(d.precio_detalle_publicacion) AS precio_desde
    FROM detalle_publicacion d WHERE d.id_publicacion = p.id_publicacion
    AND d.estado_detalle_publicacion) precios
WHERE fn_validar_horario_pedido(p.id_publicacion)
  AND (t.permite_exceder_tipo_disponibilidad OR s.disponibles > 0);

-- 04. Solicitudes de pedido pendientes (una fila por pedido).
CREATE OR REPLACE VIEW unibite.vw_pedidos_pendientes AS
SELECT p.id_pedido, p.id_usuario AS id_comprador, pu.id_publicacion,
       pu.titulo_publicacion, pr.id_negocio, p.fecha_creacion_pedido,
       pu.fecha_limite_resolucion_publicacion,
       current_timestamp >= pu.fecha_limite_resolucion_publicacion AS fuera_de_plazo,
       fn_calcular_total_pedido(p.id_pedido) AS total_solicitado
FROM pedidos p JOIN estados_pedido e USING (id_estado_pedido)
JOIN publicaciones pu USING (id_publicacion) JOIN productos pr USING (id_producto)
WHERE e.nombre_estado_pedido = 'Pendiente';

-- 05. Pedidos confirmados, con importe y situación de pago.
CREATE OR REPLACE VIEW unibite.vw_pedidos_confirmados AS
SELECT p.id_pedido, p.id_usuario AS id_comprador, pu.id_publicacion,
       pu.titulo_publicacion, pr.id_negocio, p.fecha_confirmacion_pedido,
       pu.fecha_entrega_publicacion, pu.fecha_limite_retiro_publicacion,
       m.nombre_modalidad_pago, p.fecha_pago_pedido IS NOT NULL AS pagado_pedido,
       fn_calcular_total_pedido(p.id_pedido) AS total_pedido
FROM pedidos p JOIN estados_pedido e USING (id_estado_pedido)
JOIN publicaciones pu USING (id_publicacion) JOIN productos pr USING (id_producto)
LEFT JOIN modalidades_pago m USING (id_modalidad_pago)
WHERE e.nombre_estado_pedido = 'Confirmado';

-- 06. Historial de ventas entregadas; no implica que estén pagadas.
CREATE OR REPLACE VIEW unibite.vw_pedidos_entregados AS
SELECT p.id_pedido, p.id_usuario AS id_comprador, n.id_negocio,
       n.id_usuario AS id_vendedor, n.nombre_negocio, pr.id_producto,
       pr.nombre_producto, c.fecha_validacion_confirmacion_entrega AS fecha_entrega,
       p.fecha_pago_pedido IS NOT NULL AS pagado_pedido,
       fn_calcular_total_pedido(p.id_pedido) AS total_pedido
FROM pedidos p JOIN estados_pedido e USING (id_estado_pedido)
JOIN publicaciones pu USING (id_publicacion) JOIN productos pr USING (id_producto)
JOIN negocios n USING (id_negocio)
LEFT JOIN confirmaciones_entrega c USING (id_pedido)
WHERE e.nombre_estado_pedido = 'Entregado';

-- 07. Contrapropuestas pendientes y cantidades reservadas.
CREATE OR REPLACE VIEW unibite.vw_contrapropuestas_pendientes AS
SELECT c.id_contrapropuesta, p.id_pedido, p.id_usuario AS id_comprador,
       pu.id_publicacion, pr.id_negocio, c.fecha_creacion_contrapropuesta,
       pu.fecha_limite_resolucion_publicacion,
       current_timestamp >= pu.fecha_limite_resolucion_publicacion AS fuera_de_plazo,
       COALESCE((SELECT sum(d.cantidad_autorizada_detalle_contrapropuesta)
          FROM detalle_contrapropuesta d WHERE d.id_contrapropuesta=c.id_contrapropuesta),0) AS unidades_reservadas,
       fn_calcular_total_contrapropuesta(c.id_contrapropuesta) AS total_autorizado
FROM contrapropuestas c JOIN pedidos p USING (id_pedido)
JOIN estados_pedido e USING (id_estado_pedido)
JOIN publicaciones pu USING (id_publicacion) JOIN productos pr USING (id_producto)
WHERE c.estado_contrapropuesta = 'pendiente'
  AND e.nombre_estado_pedido = 'Contrapropuesta pendiente';

-- 08. Solicitudes de negocio pendientes de revisión administrativa.
CREATE OR REPLACE VIEW unibite.vw_solicitudes_negocio_pendientes AS
SELECT s.id_solicitud_negocio, n.id_negocio, n.nombre_negocio,
       n.id_usuario AS id_solicitante, s.fecha_envio_solicitud_negocio,
       s.estado_solicitud_negocio
FROM solicitudes_negocio s JOIN negocios n USING (id_negocio)
WHERE s.estado_solicitud_negocio = 'pendiente';

-- 09. Notificaciones activas que aún no se han leído.
CREATE OR REPLACE VIEW unibite.vw_notificaciones_pendientes AS
SELECT id_notificacion, id_usuario, id_pedido, id_solicitud_negocio,
       id_publicacion, titulo_notificacion, mensaje_notificacion,
       fecha_creacion_notificacion
FROM notificaciones
WHERE estado_notificacion AND fecha_lectura_notificacion IS NULL;

-- 10. Auditoría administrativa: metadatos, sin exponer documentos JSONB.
CREATE OR REPLACE VIEW unibite.vw_auditoria_general AS
SELECT a.id_auditoria, a.id_usuario, t.codigo_tipo_accion_auditoria,
       t.nombre_tipo_accion_auditoria, a.tabla_auditoria,
       a.registro_auditoria, a.descripcion_auditoria,
       a.origen_auditoria, a.fecha_auditoria
FROM auditoria a JOIN tipos_accion_auditoria t USING (id_tipo_accion_auditoria);

-- 11–13. Vistas adicionales V2.
CREATE VIEW unibite.vw_documentos_legales_vigentes AS
SELECT DISTINCT ON (tipo_documento_legal,codigo_documento_legal) d.*
FROM unibite.documentos_legales d
WHERE activo_documento_legal AND fecha_publicacion_documento_legal<=current_timestamp
  AND fecha_vigencia_documento_legal<=current_timestamp
ORDER BY tipo_documento_legal,codigo_documento_legal,fecha_vigencia_documento_legal DESC;

CREATE VIEW unibite.vw_ultima_accion_legal_usuario AS
SELECT DISTINCT ON (id_usuario,id_documento_legal) r.*
FROM unibite.registros_legales r
ORDER BY id_usuario,id_documento_legal,fecha_registro_legal DESC,id_registro_legal DESC;

-- Vista interna para filtrar/recomendar por carrera sin publicar datos privados.
CREATE VIEW unibite.vw_publicaciones_por_carrera AS
SELECT v.*, p.id_carrera, c.nombre_carrera, f.id_facultad, f.nombre_facultad
FROM unibite.vw_publicaciones_disponibles v
JOIN unibite.negocios n USING(id_negocio)
JOIN unibite.usuarios u ON u.id_usuario=n.id_usuario
JOIN unibite.personas p USING(id_persona)
LEFT JOIN unibite.carreras c USING(id_carrera)
LEFT JOIN unibite.facultades f USING(id_facultad);

REVOKE ALL ON unibite.vw_documentos_legales_vigentes, unibite.vw_ultima_accion_legal_usuario, unibite.vw_publicaciones_por_carrera FROM PUBLIC;
DO $$
DECLARE r text;
BEGIN
 FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') LOOP
  EXECUTE format('REVOKE ALL ON unibite.vw_documentos_legales_vigentes, unibite.vw_ultima_accion_legal_usuario, unibite.vw_publicaciones_por_carrera FROM %I',r);
 END LOOP;
END $$;

-- Mantener las vistas restringidas al administrador/backend autorizado.
REVOKE ALL ON unibite.vw_emprendimientos_activos, unibite.vw_productos_por_categoria,
 unibite.vw_publicaciones_disponibles, unibite.vw_pedidos_pendientes,
 unibite.vw_pedidos_confirmados, unibite.vw_pedidos_entregados,
 unibite.vw_contrapropuestas_pendientes, unibite.vw_solicitudes_negocio_pendientes,
 unibite.vw_notificaciones_pendientes, unibite.vw_auditoria_general FROM PUBLIC;
DO $$
DECLARE r text;
BEGIN
 FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') LOOP
  EXECUTE format('REVOKE ALL ON unibite.vw_emprendimientos_activos, unibite.vw_productos_por_categoria, unibite.vw_publicaciones_disponibles, unibite.vw_pedidos_pendientes, unibite.vw_pedidos_confirmados, unibite.vw_pedidos_entregados, unibite.vw_contrapropuestas_pendientes, unibite.vw_solicitudes_negocio_pendientes, unibite.vw_notificaciones_pendientes, unibite.vw_auditoria_general FROM %I',r);
 END LOOP;
END $$;
-- Ranking automático V2.8: no persiste selección manual; unidades entregadas, publicación reciente por producto.
CREATE FUNCTION unibite.fn_destacados_landing(p_dias integer,p_max integer)
RETURNS TABLE (id_publicacion bigint,id_producto bigint,unidades_vendidas bigint,hay_ventas boolean)
LANGUAGE plpgsql STABLE SET search_path=pg_catalog,unibite AS $$
#variable_conflict use_column
BEGIN
 IF p_dias IS NULL OR p_max IS NULL OR p_dias<1 OR p_max<1 THEN RAISE EXCEPTION 'Parámetros de ranking inválidos'; END IF;
 RETURN QUERY WITH disponibles AS (
   SELECT DISTINCT ON (v.id_producto) v.id_publicacion,v.id_producto,pu.fecha_creacion_publicacion
   FROM unibite.vw_publicaciones_disponibles v JOIN unibite.publicaciones pu USING(id_publicacion)
   ORDER BY v.id_producto,pu.fecha_creacion_publicacion DESC,v.id_publicacion DESC
 ), ventas AS (
   SELECT pu.id_producto,sum(d.cantidad_confirmada_detalle_pedido)::bigint AS unidades
   FROM unibite.pedidos p JOIN unibite.estados_pedido e USING(id_estado_pedido)
   JOIN unibite.confirmaciones_entrega c USING(id_pedido)
   JOIN unibite.detalle_pedido d USING(id_pedido)
   JOIN unibite.publicaciones pu USING(id_publicacion)
   WHERE e.nombre_estado_pedido='Entregado' AND c.fecha_validacion_confirmacion_entrega BETWEEN current_timestamp-make_interval(days=>p_dias) AND current_timestamp
   GROUP BY pu.id_producto
 ), candidatos AS (
   SELECT a.*,coalesce(v.unidades,0::bigint) AS unidades FROM disponibles a LEFT JOIN ventas v ON v.id_producto=a.id_producto
 ), indicador AS (SELECT EXISTS(SELECT 1 FROM candidatos a WHERE a.unidades>0) AS hay)
 SELECT a.id_publicacion,a.id_producto,a.unidades,i.hay FROM candidatos a CROSS JOIN indicador i
 WHERE NOT i.hay OR a.unidades>0
 ORDER BY a.unidades DESC,CASE WHEN NOT i.hay THEN a.fecha_creacion_publicacion END DESC,a.id_publicacion DESC LIMIT p_max;
END $$;
REVOKE EXECUTE ON FUNCTION unibite.fn_destacados_landing(integer,integer) FROM PUBLIC;

COMMIT;

-- Comprobación de creación: deben aparecer trece filas.
SELECT table_name AS vista FROM information_schema.views
WHERE table_schema='unibite' AND table_name IN (
 'vw_emprendimientos_activos','vw_productos_por_categoria','vw_publicaciones_disponibles',
 'vw_pedidos_pendientes','vw_pedidos_confirmados','vw_pedidos_entregados',
 'vw_contrapropuestas_pendientes','vw_solicitudes_negocio_pendientes',
 'vw_notificaciones_pendientes','vw_auditoria_general','vw_documentos_legales_vigentes',
 'vw_ultima_accion_legal_usuario','vw_publicaciones_por_carrera')
ORDER BY table_name;

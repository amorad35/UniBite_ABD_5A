-- UniBite | Base V3.1 consolidada para frontend V3.3 (40 tablas).
-- UniBite | ABD 5A | 05: diez cursores explícitos académicos
-- Ejecutar después de 01, 02, 03 y 04. No modifica datos comerciales.
-- Cada rutina contiene un cursor local: OPEN, FETCH, LOOP y CLOSE.
-- Las rutinas devuelven resultados al SQL Editor sin depender de una sesión abierta.
BEGIN;

-- Contar cuentas activas según el tipo de persona.
CREATE OR REPLACE FUNCTION unibite.cur_contar_usuario_tipo_persona(p_id_tipo_persona bigint)
RETURNS bigint LANGUAGE plpgsql STABLE
SET search_path = pg_catalog, unibite AS $$
DECLARE
    contador bigint := 0;
    fila record;
    cur CURSOR FOR
        SELECT u.id_usuario
        FROM usuarios u
        JOIN personas p USING (id_persona)
        WHERE p.id_tipo_persona = p_id_tipo_persona
        AND u.estado_usuario
        ORDER BY u.id_usuario;
BEGIN
    OPEN cur;
    LOOP
        FETCH NEXT FROM cur INTO fila;
        EXIT WHEN NOT FOUND;
        contador := contador + 1;
    END LOOP;
    CLOSE cur;
    RETURN contador;
END;
$$;

-- Contar usuarios activos con un rol habilitado.
CREATE OR REPLACE FUNCTION unibite.cur_contar_usuario_rol(p_id_rol bigint)
RETURNS bigint LANGUAGE plpgsql STABLE
SET search_path = pg_catalog, unibite AS $$
DECLARE
    contador bigint := 0;
    fila record;
    cur CURSOR FOR
        SELECT ur.id_usuario
        FROM usuarios_roles ur
        JOIN usuarios u USING (id_usuario)
        JOIN roles r USING (id_rol)
        WHERE ur.id_rol = p_id_rol
        AND ur.estado_usuario_rol
        AND u.estado_usuario
        AND r.estado_rol
        ORDER BY ur.id_usuario;
BEGIN
    OPEN cur;
    LOOP
        FETCH NEXT FROM cur INTO fila;
        EXIT WHEN NOT FOUND;
        contador := contador + 1;
    END LOOP;
    CLOSE cur;
    RETURN contador;
END;
$$;

-- Recorrer solicitudes de negocio pendientes.
CREATE OR REPLACE FUNCTION unibite.cur_solicitudes_negocio_pendientes()
RETURNS SETOF unibite.vw_solicitudes_negocio_pendientes LANGUAGE plpgsql STABLE
SET search_path = pg_catalog, unibite AS $$
DECLARE
    fila unibite.vw_solicitudes_negocio_pendientes%ROWTYPE;
    cur CURSOR FOR
        SELECT v.*
        FROM vw_solicitudes_negocio_pendientes v
        ORDER BY v.fecha_envio_solicitud_negocio, v.id_solicitud_negocio;
BEGIN
    OPEN cur;
    LOOP
        FETCH NEXT FROM cur INTO fila;
        EXIT WHEN NOT FOUND;
        RETURN NEXT fila;
    END LOOP;
    CLOSE cur;
    RETURN;
END;
$$;

-- Contar negocios según su estado.
CREATE OR REPLACE FUNCTION unibite.cur_negocios_estado(p_id_estado_negocio bigint)
RETURNS bigint LANGUAGE plpgsql STABLE
SET search_path = pg_catalog, unibite AS $$
DECLARE
    contador bigint := 0;
    fila record;
    cur CURSOR FOR
        SELECT n.id_negocio FROM negocios n WHERE n.id_estado_negocio = p_id_estado_negocio ORDER BY n.id_negocio;
BEGIN
    OPEN cur;
    LOOP
        FETCH NEXT FROM cur INTO fila;
        EXIT WHEN NOT FOUND;
        contador := contador + 1;
    END LOOP;
    CLOSE cur;
    RETURN contador;
END;
$$;

-- Contar productos activos de una categoría.
CREATE OR REPLACE FUNCTION unibite.cur_productos_por_categoria(p_id_categoria bigint)
RETURNS bigint LANGUAGE plpgsql STABLE
SET search_path = pg_catalog, unibite AS $$
DECLARE
    contador bigint := 0;
    fila record;
    cur CURSOR FOR
        SELECT v.id_producto
        FROM vw_productos_por_categoria v
        WHERE v.id_categoria = p_id_categoria
        ORDER BY v.id_producto;
BEGIN
    OPEN cur;
    LOOP
        FETCH NEXT FROM cur INTO fila;
        EXIT WHEN NOT FOUND;
        contador := contador + 1;
    END LOOP;
    CLOSE cur;
    RETURN contador;
END;
$$;

-- Recorrer el catálogo activo de un negocio.
CREATE OR REPLACE FUNCTION unibite.cur_productos_por_negocio(p_id_negocio bigint)
RETURNS SETOF unibite.vw_productos_por_categoria LANGUAGE plpgsql STABLE
SET search_path = pg_catalog, unibite AS $$
DECLARE
    fila unibite.vw_productos_por_categoria%ROWTYPE;
    cur CURSOR FOR
        SELECT v.* FROM vw_productos_por_categoria v WHERE v.id_negocio = p_id_negocio ORDER BY v.id_producto;
BEGIN
    OPEN cur;
    LOOP
        FETCH NEXT FROM cur INTO fila;
        EXIT WHEN NOT FOUND;
        RETURN NEXT fila;
    END LOOP;
    CLOSE cur;
    RETURN;
END;
$$;

-- Recorrer publicaciones cuyo plazo de resolución venció.
CREATE OR REPLACE FUNCTION unibite.cur_publicaciones_vencidas()
RETURNS SETOF unibite.publicaciones LANGUAGE plpgsql STABLE
SET search_path = pg_catalog, unibite AS $$
DECLARE
    fila unibite.publicaciones%ROWTYPE;
    cur CURSOR FOR
        SELECT p.*
        FROM publicaciones p
        WHERE p.estado_publicacion IN ('activa','cerrada')
        AND p.fecha_limite_resolucion_publicacion <= current_timestamp
        ORDER BY p.fecha_limite_resolucion_publicacion, p.id_publicacion;
BEGIN
    OPEN cur;
    LOOP
        FETCH NEXT FROM cur INTO fila;
        EXIT WHEN NOT FOUND;
        RETURN NEXT fila;
    END LOOP;
    CLOSE cur;
    RETURN;
END;
$$;

-- Recorrer pedidos entregados y acumular sus importes por negocio.
CREATE OR REPLACE FUNCTION unibite.cur_pedidos_entregados(p_id_negocio bigint)
RETURNS TABLE(cantidad_pedidos bigint, total_ventas numeric)
LANGUAGE plpgsql STABLE SET search_path = pg_catalog, unibite AS $$
DECLARE
    fila record;
    cur CURSOR FOR
        SELECT v.id_pedido, v.total_pedido
        FROM vw_pedidos_entregados v
        WHERE v.id_negocio = p_id_negocio
        ORDER BY v.id_pedido;
BEGIN
    cantidad_pedidos := 0;
    total_ventas := 0;
    OPEN cur;
    LOOP
        FETCH NEXT FROM cur INTO fila;
        EXIT WHEN NOT FOUND;
        cantidad_pedidos := cantidad_pedidos + 1;
        total_ventas := total_ventas + COALESCE(fila.total_pedido, 0);
    END LOOP;
    CLOSE cur;
    RETURN NEXT;
END;
$$;

-- Identificar pedidos sin resolver fuera del plazo.
CREATE OR REPLACE FUNCTION unibite.cur_pedidos_no_resueltos()
RETURNS SETOF unibite.pedidos LANGUAGE plpgsql STABLE
SET search_path = pg_catalog, unibite AS $$
DECLARE
    fila unibite.pedidos%ROWTYPE;
    cur CURSOR FOR
        SELECT p.*
        FROM pedidos p
        JOIN estados_pedido e USING (id_estado_pedido)
        JOIN publicaciones pu USING (id_publicacion)
        WHERE e.nombre_estado_pedido IN ('Pendiente','Contrapropuesta pendiente')
        AND pu.fecha_limite_resolucion_publicacion <= current_timestamp
        ORDER BY p.id_pedido;
BEGIN
    OPEN cur;
    LOOP
        FETCH NEXT FROM cur INTO fila;
        EXIT WHEN NOT FOUND;
        RETURN NEXT fila;
    END LOOP;
    CLOSE cur;
    RETURN;
END;
$$;

-- Recorrer contrapropuestas pendientes y sus reservas.
CREATE OR REPLACE FUNCTION unibite.cur_contrapropuestas_pendientes()
RETURNS SETOF unibite.vw_contrapropuestas_pendientes LANGUAGE plpgsql STABLE
SET search_path = pg_catalog, unibite AS $$
DECLARE
    fila unibite.vw_contrapropuestas_pendientes%ROWTYPE;
    cur CURSOR FOR
        SELECT v.* FROM vw_contrapropuestas_pendientes v ORDER BY v.id_contrapropuesta;
BEGIN
    OPEN cur;
    LOOP
        FETCH NEXT FROM cur INTO fila;
        EXIT WHEN NOT FOUND;
        RETURN NEXT fila;
    END LOOP;
    CLOSE cur;
    RETURN;
END;
$$;

-- Restringir ejecución al administrador/backend autorizado.
DO $$
DECLARE
    f record;
    r text;
BEGIN
    FOR f IN SELECT p.oid::regprocedure AS firma
        FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'unibite' AND p.prokind = 'f'
        AND p.proname IN ('cur_contar_usuario_tipo_persona',
        'cur_contar_usuario_rol',
        'cur_negocios_estado',
        'cur_productos_por_categoria',
        'cur_solicitudes_negocio_pendientes',
        'cur_productos_por_negocio',
        'cur_publicaciones_vencidas',
        'cur_pedidos_no_resueltos',
        'cur_contrapropuestas_pendientes',
        'cur_pedidos_entregados')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC', f.firma);
        FOR r IN SELECT rolname FROM pg_roles
            WHERE rolname IN ('anon', 'authenticated')
        LOOP
            EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM %I', f.firma, r);
        END LOOP;
    END LOOP;
END;
$$;
COMMIT;

-- Comprobación de creación: diez rutinas con cursores explícitos.
SELECT p.proname AS cursor_academico,
       pg_get_function_identity_arguments(p.oid) AS parametros
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'unibite' AND p.prokind = 'f'
AND p.proname IN ('cur_contar_usuario_tipo_persona',
        'cur_contar_usuario_rol',
        'cur_negocios_estado',
        'cur_productos_por_categoria',
        'cur_solicitudes_negocio_pendientes',
        'cur_productos_por_negocio',
        'cur_publicaciones_vencidas',
        'cur_pedidos_no_resueltos',
        'cur_contrapropuestas_pendientes',
        'cur_pedidos_entregados')
ORDER BY p.proname;

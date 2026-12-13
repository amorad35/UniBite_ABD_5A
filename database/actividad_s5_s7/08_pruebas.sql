-- UniBite | ABD 5A | 08: pruebas funcionales de los 50 elementos
-- Ejecutar completo después de 01 a 07, con los datos originales de 02.
-- Cada caso revierte sus cambios por subtransacción; las secuencias pueden avanzar.
-- Las fechas de prueba se ajustan temporalmente para evitar depender del día de ejecución.
-- Las credenciales son valores ficticios, no PIN ni HMAC de producción.
BEGIN ISOLATION LEVEL READ COMMITTED;
SET LOCAL search_path = pg_catalog, unibite;
CREATE TEMP TABLE IF NOT EXISTS resultados_pruebas_unibite (
    numero integer PRIMARY KEY, tipo text, elemento text, esperado text, resultado text, detalle text
) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.resultados_pruebas_unibite;
DO $$
DECLARE
    us bigint[]; negs bigint[]; prods bigint[]; pubs bigint[]; dets bigint[]; peds bigint[]; cps bigint[];
    x bigint; y bigint; i integer; rechazo boolean; resultado text;
    h1 text := repeat('a',64); h2 text := repeat('b',64);
BEGIN
    SELECT array_agg(id_usuario ORDER BY correo_principal_usuario) INTO us FROM usuarios WHERE correo_principal_usuario LIKE 'unibite.demo%@example.invalid';
    SELECT array_agg(id_negocio ORDER BY id_negocio) INTO negs FROM negocios;
    SELECT array_agg(id_producto ORDER BY id_producto) INTO prods FROM productos;
    SELECT array_agg(id_publicacion ORDER BY id_publicacion) INTO pubs FROM publicaciones;
    SELECT array_agg(id_detalle_publicacion ORDER BY id_detalle_publicacion) INTO dets FROM detalle_publicacion;
    SELECT array_agg(id_pedido ORDER BY id_pedido) INTO peds FROM pedidos;
    SELECT array_agg(id_contrapropuesta ORDER BY id_contrapropuesta) INTO cps FROM contrapropuestas;
    IF ARRAY[cardinality(us),cardinality(negs),cardinality(prods),cardinality(pubs),cardinality(dets),cardinality(peds),cardinality(cps)] IS DISTINCT FROM ARRAY[6,3,4,5,9,10,2] THEN
        RAISE EXCEPTION 'Se requieren los datos iniciales sin modificaciones de 02_datos_iniciales.sql';
    END IF;

    -- 01. fn_calcular_total_pedido
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF (fn_calcular_total_pedido(peds[1])=3.75 AND fn_calcular_total_pedido(peds[10])=3.50) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (1,'Funciones','fn_calcular_total_pedido','Solicitud 3.75; confirmado 3.50','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (1,'Funciones','fn_calcular_total_pedido','Solicitud 3.75; confirmado 3.50','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 02. fn_calcular_stock_disponible
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF (fn_calcular_stock_disponible(pubs[1])=40 AND fn_calcular_stock_disponible(pubs[2])=26 AND fn_calcular_stock_disponible(pubs[3])=17 AND fn_calcular_stock_disponible(pubs[5])=44) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (2,'Funciones','fn_calcular_stock_disponible','Stock 40, 26, 17 y 44','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (2,'Funciones','fn_calcular_stock_disponible','Stock 40, 26, 17 y 44','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 03. fn_validar_horario_pedido
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF (fn_validar_horario_pedido(pubs[1]) AND NOT fn_validar_horario_pedido(pubs[5])) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (3,'Funciones','fn_validar_horario_pedido','Activa válida; histórica no válida','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (3,'Funciones','fn_validar_horario_pedido','Activa válida; histórica no válida','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 04. fn_contar_pedidos_usuario
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF (fn_contar_pedidos_usuario(us[4])=6 AND fn_contar_pedidos_usuario(us[5])=4) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (4,'Funciones','fn_contar_pedidos_usuario','Compradores: 6 y 4 pedidos','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (4,'Funciones','fn_contar_pedidos_usuario','Compradores: 6 y 4 pedidos','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 05. fn_calcular_ventas_emprendedor
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF (fn_calcular_ventas_emprendedor(us[1])=4 AND fn_calcular_ventas_emprendedor(us[2])=0) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (5,'Funciones','fn_calcular_ventas_emprendedor','Ventas entregadas: 4 y 0','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (5,'Funciones','fn_calcular_ventas_emprendedor','Ventas entregadas: 4 y 0','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 06. fn_validar_cantidad_pedido
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF (fn_validar_cantidad_pedido(pubs[1],100) AND fn_validar_cantidad_pedido(pubs[2],26) AND NOT fn_validar_cantidad_pedido(pubs[2],27) AND NOT fn_validar_cantidad_pedido(pubs[1],0)) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (6,'Funciones','fn_validar_cantidad_pedido','Flexible admite 100; estricta admite 26, no 27; cero inválido','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (6,'Funciones','fn_validar_cantidad_pedido','Flexible admite 100; estricta admite 26, no 27; cero inválido','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 07. fn_calcular_total_contrapropuesta
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF (fn_calcular_total_contrapropuesta(cps[1])=6.50) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (7,'Funciones','fn_calcular_total_contrapropuesta','4 de pollo y 2 de carne: 6.50','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (7,'Funciones','fn_calcular_total_contrapropuesta','4 de pollo y 2 de carne: 6.50','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 08. fn_contar_publicaciones_activas
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF (fn_contar_publicaciones_activas(negs[1])=2 AND fn_contar_publicaciones_activas(negs[2])=2) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (8,'Funciones','fn_contar_publicaciones_activas','Dos publicaciones por negocio aprobado','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (8,'Funciones','fn_contar_publicaciones_activas','Dos publicaciones por negocio aprobado','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 09. fn_calcular_unidades_vendidas
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF (fn_calcular_unidades_vendidas(prods[1])=4 AND fn_calcular_unidades_vendidas(prods[2])=0) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (9,'Funciones','fn_calcular_unidades_vendidas','Empanadas: 4; brownies: 0','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (9,'Funciones','fn_calcular_unidades_vendidas','Empanadas: 4; brownies: 0','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 10. fn_validar_codigo_entrega
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        UPDATE confirmaciones_entrega SET hash_codigo_confirmacion_entrega=h1 WHERE id_pedido=peds[3];
        IF (fn_validar_codigo_entrega(peds[3],us[1],h1) AND NOT fn_validar_codigo_entrega(peds[3],us[2],h1) AND NOT fn_validar_codigo_entrega(peds[3],us[1],h2)) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (10,'Funciones','fn_validar_codigo_entrega','Credencial válida; actor y hash incorrectos rechazados','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (10,'Funciones','fn_validar_codigo_entrega','Credencial válida; actor y hash incorrectos rechazados','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 11. vw_emprendimientos_activos
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF ((SELECT count(*) FROM vw_emprendimientos_activos)=2) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (11,'Vistas','vw_emprendimientos_activos','2 registros esperados','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (11,'Vistas','vw_emprendimientos_activos','2 registros esperados','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 12. vw_productos_por_categoria
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF ((SELECT count(*) FROM vw_productos_por_categoria)=4) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (12,'Vistas','vw_productos_por_categoria','4 registros esperados','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (12,'Vistas','vw_productos_por_categoria','4 registros esperados','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 13. vw_publicaciones_disponibles
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF ((SELECT count(*) FROM vw_publicaciones_disponibles)=4) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (13,'Vistas','vw_publicaciones_disponibles','4 registros esperados','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (13,'Vistas','vw_publicaciones_disponibles','4 registros esperados','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 14. vw_pedidos_pendientes
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF ((SELECT count(*) FROM vw_pedidos_pendientes)=1 AND EXISTS (SELECT 1 FROM vw_pedidos_pendientes WHERE id_pedido=peds[1] AND total_solicitado=3.75)) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (14,'Vistas','vw_pedidos_pendientes','1 registros esperados','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (14,'Vistas','vw_pedidos_pendientes','1 registros esperados','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 15. vw_pedidos_confirmados
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF ((SELECT count(*) FROM vw_pedidos_confirmados)=2 AND EXISTS (SELECT 1 FROM vw_pedidos_confirmados WHERE id_pedido=peds[3] AND pagado_pedido)) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (15,'Vistas','vw_pedidos_confirmados','2 registros esperados','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (15,'Vistas','vw_pedidos_confirmados','2 registros esperados','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 16. vw_pedidos_entregados
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF ((SELECT count(*) FROM vw_pedidos_entregados)=1 AND EXISTS (SELECT 1 FROM vw_pedidos_entregados WHERE id_pedido=peds[8] AND total_pedido=4)) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (16,'Vistas','vw_pedidos_entregados','1 registros esperados','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (16,'Vistas','vw_pedidos_entregados','1 registros esperados','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 17. vw_contrapropuestas_pendientes
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF ((SELECT count(*) FROM vw_contrapropuestas_pendientes)=1 AND EXISTS (SELECT 1 FROM vw_contrapropuestas_pendientes WHERE unidades_reservadas=6)) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (17,'Vistas','vw_contrapropuestas_pendientes','1 registros esperados','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (17,'Vistas','vw_contrapropuestas_pendientes','1 registros esperados','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 18. vw_solicitudes_negocio_pendientes
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF ((SELECT count(*) FROM vw_solicitudes_negocio_pendientes)=1) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (18,'Vistas','vw_solicitudes_negocio_pendientes','1 registros esperados','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (18,'Vistas','vw_solicitudes_negocio_pendientes','1 registros esperados','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 19. vw_notificaciones_pendientes
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF ((SELECT count(*) FROM vw_notificaciones_pendientes)=5) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (19,'Vistas','vw_notificaciones_pendientes','5 registros esperados','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (19,'Vistas','vw_notificaciones_pendientes','5 registros esperados','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 20. vw_auditoria_general
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF ((SELECT count(*) FROM vw_auditoria_general)=1) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (20,'Vistas','vw_auditoria_general','1 registros esperados','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (20,'Vistas','vw_auditoria_general','1 registros esperados','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 21. cur_contar_usuario_tipo_persona
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF (cur_contar_usuario_tipo_persona((SELECT id_tipo_persona FROM tipos_persona WHERE nombre_tipo_persona='Estudiante'))=4) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (21,'Cursores','cur_contar_usuario_tipo_persona','4 estudiantes activos','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (21,'Cursores','cur_contar_usuario_tipo_persona','4 estudiantes activos','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 22. cur_contar_usuario_rol
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF (cur_contar_usuario_rol((SELECT id_rol FROM roles WHERE nombre_rol='Comprador'))=6) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (22,'Cursores','cur_contar_usuario_rol','6 compradores activos','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (22,'Cursores','cur_contar_usuario_rol','6 compradores activos','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 23. cur_solicitudes_negocio_pendientes
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF ((SELECT count(*) FROM cur_solicitudes_negocio_pendientes())=1) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (23,'Cursores','cur_solicitudes_negocio_pendientes','1 solicitud pendiente','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (23,'Cursores','cur_solicitudes_negocio_pendientes','1 solicitud pendiente','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 24. cur_negocios_estado
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF (cur_negocios_estado((SELECT id_estado_negocio FROM estados_negocio WHERE nombre_estado_negocio='Aprobado'))=2) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (24,'Cursores','cur_negocios_estado','2 negocios aprobados','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (24,'Cursores','cur_negocios_estado','2 negocios aprobados','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 25. cur_productos_por_categoria
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF (cur_productos_por_categoria((SELECT id_categoria FROM categorias WHERE nombre_categoria='Bebidas'))=2) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (25,'Cursores','cur_productos_por_categoria','2 bebidas','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (25,'Cursores','cur_productos_por_categoria','2 bebidas','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 26. cur_productos_por_negocio
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF ((SELECT count(*) FROM cur_productos_por_negocio(negs[1]))=2) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (26,'Cursores','cur_productos_por_negocio','2 productos','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (26,'Cursores','cur_productos_por_negocio','2 productos','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 27. cur_publicaciones_vencidas
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp-interval '4 hours', fecha_limite_resolucion_publicacion=current_timestamp-interval '3 hours', fecha_entrega_publicacion=current_timestamp-interval '2 hours', fecha_limite_retiro_publicacion=current_timestamp-interval '1 hour' WHERE id_publicacion=pubs[1];
        IF ((SELECT count(*) FROM cur_publicaciones_vencidas())=1 AND EXISTS (SELECT 1 FROM cur_publicaciones_vencidas() WHERE id_publicacion=pubs[1])) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (27,'Cursores','cur_publicaciones_vencidas','1 publicación vencida simulada','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (27,'Cursores','cur_publicaciones_vencidas','1 publicación vencida simulada','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 28. cur_pedidos_entregados
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF (EXISTS (SELECT 1 FROM cur_pedidos_entregados(negs[1]) WHERE cantidad_pedidos=1 AND total_ventas=4)) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (28,'Cursores','cur_pedidos_entregados','1 pedido, ventas 4.00','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (28,'Cursores','cur_pedidos_entregados','1 pedido, ventas 4.00','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 29. cur_pedidos_no_resueltos
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp-interval '4 hours', fecha_limite_resolucion_publicacion=current_timestamp-interval '3 hours', fecha_entrega_publicacion=current_timestamp-interval '2 hours', fecha_limite_retiro_publicacion=current_timestamp-interval '1 hour' WHERE id_publicacion=pubs[1];
        IF ((SELECT count(*) FROM cur_pedidos_no_resueltos())=2) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (29,'Cursores','cur_pedidos_no_resueltos','2 pedidos vencidos simulados','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (29,'Cursores','cur_pedidos_no_resueltos','2 pedidos vencidos simulados','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 30. cur_contrapropuestas_pendientes
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        IF ((SELECT count(*) FROM cur_contrapropuestas_pendientes())=1) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (30,'Cursores','cur_contrapropuestas_pendientes','1 contrapropuesta pendiente','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (30,'Cursores','cur_contrapropuestas_pendientes','1 contrapropuesta pendiente','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 31. trg_validar_correos_usuario
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        rechazo := false;
        BEGIN
            UPDATE usuarios SET correo_principal_usuario=(SELECT correo_institucional_usuario FROM usuarios WHERE id_usuario=us[1]) WHERE id_usuario=us[4];
        EXCEPTION WHEN OTHERS THEN
            IF SQLERRM LIKE 'Correo asociado a otra cuenta' THEN rechazo := true; ELSE RAISE; END IF;
        END;
        IF (rechazo) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (31,'Triggers','trg_validar_correos_usuario','Operación inválida rechazada','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (31,'Triggers','trg_validar_correos_usuario','Operación inválida rechazada','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 32. trg_asignar_rol_comprador
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        INSERT INTO personas(id_tipo_persona,nombres_persona,apellidos_persona) SELECT id_tipo_persona,'Prueba','Temporal' FROM tipos_persona WHERE nombre_tipo_persona='Docente' RETURNING id_persona INTO y;
        INSERT INTO usuarios(id_persona,correo_principal_usuario,contrasena_hash_usuario) VALUES(y,'prueba.temporal@example.invalid','!PRUEBA!') RETURNING id_usuario INTO x;
        IF (EXISTS (SELECT 1 FROM usuarios_roles ur JOIN roles r USING(id_rol) WHERE ur.id_usuario=x AND r.nombre_rol='Comprador' AND ur.estado_usuario_rol)) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (32,'Triggers','trg_asignar_rol_comprador','Rol comprador asignado','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (32,'Triggers','trg_asignar_rol_comprador','Rol comprador asignado','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 33. trg_validar_detalle_publicacion
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        rechazo := false;
        BEGIN
            UPDATE detalle_publicacion SET precio_detalle_publicacion=precio_detalle_publicacion+1 WHERE id_detalle_publicacion=dets[1];
        EXCEPTION WHEN OTHERS THEN
            IF SQLERRM LIKE 'La publicación tiene operaciones pendientes' THEN rechazo := true; ELSE RAISE; END IF;
        END;
        IF (rechazo) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (33,'Triggers','trg_validar_detalle_publicacion','Operación inválida rechazada','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (33,'Triggers','trg_validar_detalle_publicacion','Operación inválida rechazada','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 34. trg_validar_detalle_pedido
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        rechazo := false;
        BEGIN
            UPDATE detalle_pedido SET id_detalle_publicacion=dets[4] WHERE id_pedido=peds[1];
        EXCEPTION WHEN OTHERS THEN
            IF SQLERRM LIKE 'El detalle no corresponde a la publicación del pedido' THEN rechazo := true; ELSE RAISE; END IF;
        END;
        IF (rechazo) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (34,'Triggers','trg_validar_detalle_pedido','Operación inválida rechazada','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (34,'Triggers','trg_validar_detalle_pedido','Operación inválida rechazada','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 35. trg_validar_estado_pedido
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        rechazo := false;
        BEGIN
            UPDATE pedidos SET id_estado_pedido=(SELECT id_estado_pedido FROM estados_pedido WHERE nombre_estado_pedido='Entregado') WHERE id_pedido=peds[1];
        EXCEPTION WHEN OTHERS THEN
            IF SQLERRM LIKE 'Transición no permitida:%' THEN rechazo := true; ELSE RAISE; END IF;
        END;
        IF (rechazo) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (35,'Triggers','trg_validar_estado_pedido','Operación inválida rechazada','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (35,'Triggers','trg_validar_estado_pedido','Operación inválida rechazada','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 36. trg_registrar_historial_pedido
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        UPDATE pedidos SET id_estado_pedido=(SELECT id_estado_pedido FROM estados_pedido WHERE nombre_estado_pedido='Rechazado') WHERE id_pedido=peds[1];
        IF (EXISTS (SELECT 1 FROM historial_estados_pedido h JOIN estados_pedido e ON e.id_estado_pedido=h.id_estado_pedido_nuevo WHERE h.id_pedido=peds[1] AND e.nombre_estado_pedido='Rechazado')) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (36,'Triggers','trg_registrar_historial_pedido','Historial de rechazo creado','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (36,'Triggers','trg_registrar_historial_pedido','Historial de rechazo creado','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 37. trg_notificar_estado_pedido
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        UPDATE pedidos SET id_estado_pedido=(SELECT id_estado_pedido FROM estados_pedido WHERE nombre_estado_pedido='Rechazado') WHERE id_pedido=peds[1];
        IF (EXISTS (SELECT 1 FROM notificaciones WHERE id_pedido=peds[1] AND id_usuario=us[4] AND titulo_notificacion='Pedido: Rechazado')) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (37,'Triggers','trg_notificar_estado_pedido','Notificación al comprador creada','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (37,'Triggers','trg_notificar_estado_pedido','Notificación al comprador creada','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 38. trg_validar_desactivacion_producto
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        rechazo := false;
        BEGIN
            UPDATE productos SET estado_producto=false WHERE id_producto=prods[1];
        EXCEPTION WHEN OTHERS THEN
            IF SQLERRM LIKE 'El producto tiene operaciones pendientes' THEN rechazo := true; ELSE RAISE; END IF;
        END;
        IF (rechazo) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (38,'Triggers','trg_validar_desactivacion_producto','Operación inválida rechazada','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (38,'Triggers','trg_validar_desactivacion_producto','Operación inválida rechazada','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 39. trg_auditar_producto
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        UPDATE productos SET precio_producto=1.75 WHERE id_producto=prods[1];
        IF (EXISTS (SELECT 1 FROM auditoria a JOIN tipos_accion_auditoria t USING(id_tipo_accion_auditoria) WHERE a.tabla_auditoria='productos' AND a.registro_auditoria=jsonb_build_object('id_producto',prods[1]) AND t.codigo_tipo_accion_auditoria='CAMBIAR_PRECIO' AND (a.datos_nuevos_auditoria->>'precio_producto')::numeric=1.75)) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (39,'Triggers','trg_auditar_producto','Auditoría de cambio de precio creada','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (39,'Triggers','trg_auditar_producto','Auditoría de cambio de precio creada','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 40. trg_auditar_pedido
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        UPDATE pedidos SET id_estado_pedido=(SELECT id_estado_pedido FROM estados_pedido WHERE nombre_estado_pedido='Rechazado') WHERE id_pedido=peds[1];
        IF (EXISTS (SELECT 1 FROM auditoria WHERE tabla_auditoria='pedidos' AND registro_auditoria=jsonb_build_object('id_pedido',peds[1]) AND datos_anteriores_auditoria IS NOT NULL AND datos_nuevos_auditoria IS NOT NULL)) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (40,'Triggers','trg_auditar_pedido','Auditoría de pedido creada','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (40,'Triggers','trg_auditar_pedido','Auditoría de pedido creada','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 41. sp_confirmar_pedido
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        CALL sp_confirmar_pedido(peds[1],us[1],h1,h2);
        IF (EXISTS (SELECT 1 FROM pedidos p JOIN estados_pedido e USING(id_estado_pedido) WHERE p.id_pedido=peds[1] AND e.nombre_estado_pedido='Confirmado') AND fn_calcular_stock_disponible(pubs[1])=35 AND EXISTS (SELECT 1 FROM confirmaciones_entrega WHERE id_pedido=peds[1] AND hash_codigo_confirmacion_entrega=h1)) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (41,'Procedimientos','sp_confirmar_pedido','Confirmado; stock baja de 40 a 35','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (41,'Procedimientos','sp_confirmar_pedido','Confirmado; stock baja de 40 a 35','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 42. sp_enviar_contrapropuesta
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        CALL sp_enviar_contrapropuesta(peds[1],us[1],jsonb_build_object(dets[1]::text,3),'Prueba');
        IF (EXISTS (SELECT 1 FROM pedidos p JOIN estados_pedido e USING(id_estado_pedido) WHERE p.id_pedido=peds[1] AND e.nombre_estado_pedido='Contrapropuesta pendiente') AND fn_calcular_stock_disponible(pubs[1])=37) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (42,'Procedimientos','sp_enviar_contrapropuesta','Reserva de 3 unidades','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (42,'Procedimientos','sp_enviar_contrapropuesta','Reserva de 3 unidades','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 43. sp_responder_contrapropuesta
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        CALL sp_responder_contrapropuesta(peds[2],us[5],jsonb_build_object(dets[2]::text,2,dets[3]::text,1),h1,h2,'Aceptada');
        IF (EXISTS (SELECT 1 FROM pedidos p JOIN estados_pedido e USING(id_estado_pedido) WHERE p.id_pedido=peds[2] AND e.nombre_estado_pedido='Confirmado') AND fn_calcular_stock_disponible(pubs[1])=43 AND fn_calcular_total_pedido(peds[2])=3.25) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (43,'Procedimientos','sp_responder_contrapropuesta','Acepta 3 de 6 reservadas, libera 3','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (43,'Procedimientos','sp_responder_contrapropuesta','Acepta 3 de 6 reservadas, libera 3','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 44. sp_solicitar_cancelacion
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        CALL sp_solicitar_cancelacion(peds[10],us[4]);
        IF (EXISTS (SELECT 1 FROM pedidos p JOIN estados_pedido e USING(id_estado_pedido) WHERE p.id_pedido=peds[10] AND e.nombre_estado_pedido='Cancelación solicitada') AND fn_calcular_stock_disponible(pubs[1])=40) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (44,'Procedimientos','sp_solicitar_cancelacion','Solicitud sin liberar unidades','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (44,'Procedimientos','sp_solicitar_cancelacion','Solicitud sin liberar unidades','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 45. sp_resolver_cancelacion
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        CALL sp_resolver_cancelacion(peds[4],us[2],true,true);
        IF (EXISTS (SELECT 1 FROM pedidos p JOIN estados_pedido e USING(id_estado_pedido) WHERE p.id_pedido=peds[4] AND e.nombre_estado_pedido='Cancelado') AND fn_calcular_stock_disponible(pubs[3])=20 AND EXISTS (SELECT 1 FROM pedidos WHERE id_pedido=peds[4] AND liberar_unidades_pedido)) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (45,'Procedimientos','sp_resolver_cancelacion','Cancelación aceptada; recupera 3 unidades','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (45,'Procedimientos','sp_resolver_cancelacion','Cancelación aceptada; recupera 3 unidades','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 46. sp_expirar_pedido
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp-interval '4 hours', fecha_limite_resolucion_publicacion=current_timestamp-interval '3 hours', fecha_entrega_publicacion=current_timestamp-interval '2 hours', fecha_limite_retiro_publicacion=current_timestamp-interval '1 hour' WHERE id_publicacion=pubs[1];
        CALL sp_expirar_pedido(peds[2]);
        IF (EXISTS (SELECT 1 FROM pedidos p JOIN estados_pedido e USING(id_estado_pedido) WHERE p.id_pedido=peds[2] AND e.nombre_estado_pedido='Expirado') AND fn_calcular_stock_disponible(pubs[1])=46) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (46,'Procedimientos','sp_expirar_pedido','Expira contrapropuesta; libera 6','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (46,'Procedimientos','sp_expirar_pedido','Expira contrapropuesta; libera 6','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 47. sp_confirmar_pago
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        SELECT id_modalidad_pago INTO x FROM modalidades_pago WHERE nombre_modalidad_pago='Efectivo';
        CALL sp_confirmar_pago(peds[10],us[1],x);
        IF (EXISTS (SELECT 1 FROM pedidos WHERE id_pedido=peds[10] AND fecha_pago_pedido IS NOT NULL AND id_modalidad_pago=(SELECT id_modalidad_pago FROM modalidades_pago WHERE nombre_modalidad_pago='Efectivo'))) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (47,'Procedimientos','sp_confirmar_pago','Pago manual registrado','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (47,'Procedimientos','sp_confirmar_pago','Pago manual registrado','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 48. sp_confirmar_entrega
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        UPDATE confirmaciones_entrega SET hash_codigo_confirmacion_entrega=h1, intentos_confirmacion_entrega=0, fecha_bloqueo_hasta_confirmacion_entrega=NULL WHERE id_pedido=peds[3];
        FOR i IN 1..5 LOOP CALL sp_confirmar_entrega(peds[3],us[1],'manual',h2,resultado); END LOOP;
        IF resultado IS DISTINCT FROM 'bloqueado' OR NOT EXISTS (SELECT 1 FROM confirmaciones_entrega WHERE id_pedido=peds[3] AND intentos_confirmacion_entrega=5 AND fecha_bloqueo_hasta_confirmacion_entrega=current_timestamp+interval '5 minutes') THEN RAISE EXCEPTION 'Bloqueo incorrecto'; END IF;
        CALL sp_confirmar_entrega(peds[3],us[1],'manual',h1,resultado);
        IF resultado IS DISTINCT FROM 'bloqueado' THEN RAISE EXCEPTION 'Bloqueo no respetado'; END IF;
        UPDATE confirmaciones_entrega SET fecha_bloqueo_hasta_confirmacion_entrega=current_timestamp-interval '1 second' WHERE id_pedido=peds[3];
        CALL sp_confirmar_entrega(peds[3],us[1],'manual',h1,resultado);
        IF (EXISTS (SELECT 1 FROM pedidos p JOIN estados_pedido e USING(id_estado_pedido) WHERE p.id_pedido=peds[3] AND e.nombre_estado_pedido='Entregado') AND resultado='entregado' AND EXISTS (SELECT 1 FROM confirmaciones_entrega WHERE id_pedido=peds[3] AND NOT estado_confirmacion_entrega AND fecha_validacion_confirmacion_entrega IS NOT NULL)) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (48,'Procedimientos','sp_confirmar_entrega','Cinco errores bloquean; tras simular fin de bloqueo, entrega válida','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (48,'Procedimientos','sp_confirmar_entrega','Cinco errores bloquean; tras simular fin de bloqueo, entrega válida','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 49. sp_regenerar_codigos_entrega
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        UPDATE confirmaciones_entrega SET fecha_generacion_confirmacion_entrega=current_timestamp-interval '2 minutes' WHERE id_pedido=peds[3];
        CALL sp_regenerar_codigos_entrega(peds[3],us[4],h1,h2);
        IF (EXISTS (SELECT 1 FROM confirmaciones_entrega WHERE id_pedido=peds[3] AND hash_codigo_confirmacion_entrega=h1 AND hash_token_qr_confirmacion_entrega=h2) AND fn_validar_codigo_entrega(peds[3],us[1],h1)) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (49,'Procedimientos','sp_regenerar_codigos_entrega','Nuevas credenciales registradas','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (49,'Procedimientos','sp_regenerar_codigos_entrega','Nuevas credenciales registradas','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;

    -- 50. sp_marcar_no_retirado
    BEGIN
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=ANY(pubs[1:4]);
        UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp-interval '4 hours', fecha_limite_resolucion_publicacion=current_timestamp-interval '3 hours', fecha_entrega_publicacion=current_timestamp-interval '2 hours', fecha_limite_retiro_publicacion=current_timestamp-interval '1 hour' WHERE id_publicacion=pubs[1];
        CALL sp_marcar_no_retirado(peds[10],us[1]);
        IF (EXISTS (SELECT 1 FROM pedidos p JOIN estados_pedido e USING(id_estado_pedido) WHERE p.id_pedido=peds[10] AND e.nombre_estado_pedido='No retirado') AND fn_calcular_stock_disponible(pubs[1])=40 AND EXISTS (SELECT 1 FROM confirmaciones_entrega WHERE id_pedido=peds[10] AND NOT estado_confirmacion_entrega)) IS NOT TRUE THEN
            RAISE EXCEPTION 'Resultado distinto del esperado';
        END IF;
        RAISE SQLSTATE 'UB001' USING MESSAGE = 'Revertir caso satisfactorio';
    EXCEPTION
        WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (50,'Procedimientos','sp_marcar_no_retirado','No retirado sin recuperar unidades','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES (50,'Procedimientos','sp_marcar_no_retirado','No retirado sin recuperar unidades','ERROR',SQLSTATE || ': ' || SQLERRM);
    END;
END $$;
COMMIT;
-- Resultado final: 50 filas, con estado y diagnóstico por elemento.
SELECT numero, tipo, elemento, esperado, resultado, detalle,
       count(*) FILTER (WHERE resultado='OK') OVER () AS total_ok,
       count(*) FILTER (WHERE resultado='ERROR') OVER () AS total_error
FROM pg_temp.resultados_pruebas_unibite
ORDER BY numero;

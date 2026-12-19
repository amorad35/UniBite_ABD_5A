-- UniBite | Base V3.1 consolidada para frontend V3.3 (40 tablas).
-- UniBite V2 | 08: 50 casos originales + 8 regresiones de las nuevas reglas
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

-- UniBite V2: regresiones de los cambios de 34 a 36 tablas.
-- Continuación dentro de la misma transacción de las 50 pruebas originales.
-- Cada caso se revierte por subtransacción. Las secuencias pueden avanzar.
DO $$
DECLARE
    u1 bigint; u4 bigint; p1 bigint; tipo_est bigint; tipo_doc bigint;
    n3 bigint; estado_pend bigint; c1 bigint; c2 bigint; d1 bigint; d2 bigint; d3 bigint;
    evento bigint; codigo text; rechazo boolean; i int; titulo text;
BEGIN
    SELECT id_usuario,id_persona INTO STRICT u1,p1 FROM usuarios
        WHERE correo_principal_usuario='unibite.demo1@example.invalid';
    SELECT id_usuario INTO STRICT u4 FROM usuarios WHERE correo_principal_usuario='unibite.demo4@example.invalid';
    SELECT id_tipo_persona INTO STRICT tipo_est FROM tipos_persona WHERE nombre_tipo_persona='Estudiante';
    SELECT id_tipo_persona INTO STRICT tipo_doc FROM tipos_persona WHERE nombre_tipo_persona='Docente';
    SELECT id_estado_negocio INTO STRICT estado_pend FROM estados_negocio WHERE nombre_estado_negocio='Pendiente';
    SELECT id_negocio INTO STRICT n3 FROM negocios WHERE nombre_negocio='Snacks Demo';
    FOR i IN 51..58 LOOP
        titulo := CASE i
            WHEN 51 THEN 'Estructura y cardinalidades'
            WHEN 52 THEN 'Carrera condicional y catálogo'
            WHEN 53 THEN 'Correos en una cuenta y unicidad cruzada'
            WHEN 54 THEN 'Requisitos para negocios'
            WHEN 55 THEN 'Versiones y vigencia legal'
            WHEN 56 THEN 'Acciones por tipo de documento'
            WHEN 57 THEN 'Revocación e historial inmutable'
            WHEN 58 THEN 'Publicaciones por carrera' END;
        BEGIN
            CASE i
            WHEN 51 THEN
                IF (SELECT count(*) FROM information_schema.tables WHERE table_schema='unibite' AND table_type='BASE TABLE') <> 40
                   OR (SELECT count(*) FROM information_schema.views WHERE table_schema='unibite') <> 13
                   OR (SELECT count(*) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='unibite' AND NOT t.tgisinternal) <> 15
                   OR (SELECT is_nullable FROM information_schema.columns WHERE table_schema='unibite' AND table_name='personas' AND column_name='id_carrera') IS DISTINCT FROM 'YES'
                   OR (SELECT count(*) FROM information_schema.columns WHERE table_schema='unibite' AND table_name='registros_legales' AND column_name IN ('id_usuario','id_documento_legal') AND is_nullable='NO') <> 2
                   OR (SELECT count(*) FROM pg_constraint WHERE conrelid='unibite.registros_legales'::regclass AND contype='f') <> 2
                   OR (SELECT count(*) FROM pg_constraint f JOIN pg_class c ON c.oid=f.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='unibite' AND f.contype='f') <> 54
                   OR (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='unibite' AND c.relname IN ('documentos_legales','registros_legales') AND c.relrowsecurity) <> 2 THEN
                    RAISE EXCEPTION 'Estructura V3 incompleta o diferente';
                END IF;
            WHEN 52 THEN
                rechazo := false;
                BEGIN
                    INSERT INTO personas(id_tipo_persona,nombres_persona,apellidos_persona) VALUES(tipo_est,'Prueba','Temporal');
                EXCEPTION WHEN check_violation THEN
                    IF SQLERRM='La carrera es obligatoria para estudiantes' THEN rechazo:=true; ELSE RAISE; END IF;
                END;
                IF NOT rechazo THEN RAISE EXCEPTION 'Aceptó estudiante sin carrera'; END IF;
                rechazo := false;
                BEGIN
                    UPDATE personas SET id_carrera=NULL WHERE id_persona=p1;
                EXCEPTION WHEN check_violation THEN
                    IF SQLERRM='La carrera es obligatoria para estudiantes' THEN rechazo:=true; ELSE RAISE; END IF;
                END;
                IF NOT rechazo THEN RAISE EXCEPTION 'Permitió quitar la carrera a estudiante'; END IF;
                INSERT INTO personas(id_tipo_persona,nombres_persona,apellidos_persona) VALUES(tipo_doc,'Prueba','Docente') RETURNING id_persona INTO c1;
                IF NOT EXISTS(SELECT 1 FROM personas WHERE id_persona=c1 AND id_carrera IS NULL) THEN RAISE EXCEPTION 'No permitió docente sin carrera'; END IF;
                rechazo:=false;
                BEGIN
                    UPDATE tipos_persona SET nombre_tipo_persona='Estudiante temporal' WHERE id_tipo_persona=tipo_est;
                EXCEPTION WHEN raise_exception THEN
                    IF SQLERRM='No se permite convertir o renombrar el tipo Estudiante' THEN rechazo:=true; ELSE RAISE; END IF;
                END;
                IF NOT rechazo THEN RAISE EXCEPTION 'Permitió eludir la regla renombrando el tipo'; END IF;
            WHEN 53 THEN
                -- Se usa una cuenta compradora sin negocio para no alterar sus requisitos.
                UPDATE usuarios SET correo_institucional_usuario=correo_principal_usuario WHERE id_usuario=u4;
                IF NOT EXISTS(SELECT 1 FROM usuarios WHERE id_usuario=u4 AND correo_principal_usuario=correo_institucional_usuario AND NOT correo_institucional_verificado_usuario) THEN RAISE EXCEPTION 'No permitió correo coincidente o marcó verificación sin prueba'; END IF;
                rechazo:=false;
                BEGIN
                    UPDATE usuarios SET correo_institucional_usuario=(SELECT correo_principal_usuario FROM usuarios WHERE id_usuario=u1) WHERE id_usuario=u4;
                EXCEPTION WHEN unique_violation THEN
                    IF SQLERRM='Correo asociado a otra cuenta' THEN rechazo:=true; ELSE RAISE; END IF;
                END;
                IF NOT rechazo THEN RAISE EXCEPTION 'Aceptó correo de otra cuenta'; END IF;
            WHEN 54 THEN
                -- Reaplicar el estado de un negocio válido sí debe funcionar.
                UPDATE negocios SET id_estado_negocio=estado_pend WHERE id_negocio=n3;
                UPDATE usuarios SET correo_institucional_verificado_usuario=FALSE
                    WHERE id_usuario=(SELECT id_usuario FROM negocios WHERE id_negocio=n3);
                rechazo:=false;
                BEGIN
                    UPDATE negocios SET id_estado_negocio=estado_pend WHERE id_negocio=n3;
                EXCEPTION WHEN check_violation THEN
                    IF SQLERRM='El negocio requiere cuenta activa, correos verificados y cédula' THEN rechazo:=true; ELSE RAISE; END IF;
                END;
                IF NOT rechazo THEN RAISE EXCEPTION 'Aceptó negocio sin verificación institucional'; END IF;
                UPDATE usuarios SET correo_institucional_verificado_usuario=TRUE WHERE id_usuario=(SELECT id_usuario FROM negocios WHERE id_negocio=n3);
                UPDATE personas SET cedula_persona=NULL WHERE id_persona=(SELECT u.id_persona FROM usuarios u JOIN negocios n USING(id_usuario) WHERE n.id_negocio=n3);
                rechazo:=false;
                BEGIN
                    UPDATE negocios SET id_estado_negocio=estado_pend WHERE id_negocio=n3;
                EXCEPTION WHEN check_violation THEN
                    IF SQLERRM='El negocio requiere cuenta activa, correos verificados y cédula' THEN rechazo:=true; ELSE RAISE; END IF;
                END;
                IF NOT rechazo THEN RAISE EXCEPTION 'Aceptó negocio sin cédula'; END IF;
            WHEN 55 THEN
                INSERT INTO documentos_legales(tipo_documento_legal,codigo_documento_legal,titulo_documento_legal,version_documento_legal,contenido_documento_legal,fecha_publicacion_documento_legal,fecha_vigencia_documento_legal)
                VALUES('terminos_condiciones','__prueba_v2__','Prueba temporal','1','Texto ficticio',current_timestamp-interval '3 days',current_timestamp-interval '2 days') RETURNING id_documento_legal INTO d1;
                INSERT INTO documentos_legales(tipo_documento_legal,codigo_documento_legal,titulo_documento_legal,version_documento_legal,contenido_documento_legal,fecha_publicacion_documento_legal,fecha_vigencia_documento_legal)
                VALUES('terminos_condiciones','__prueba_v2__','Prueba temporal','2','Texto ficticio',current_timestamp-interval '2 days',current_timestamp-interval '1 day') RETURNING id_documento_legal INTO d2;
                INSERT INTO documentos_legales(tipo_documento_legal,codigo_documento_legal,titulo_documento_legal,version_documento_legal,contenido_documento_legal,fecha_publicacion_documento_legal,fecha_vigencia_documento_legal)
                VALUES('terminos_condiciones','__prueba_v2__','Prueba temporal','3','Texto ficticio',current_timestamp-interval '1 hour',current_timestamp+interval '1 day') RETURNING id_documento_legal INTO d3;
                IF (SELECT id_documento_legal FROM vw_documentos_legales_vigentes WHERE codigo_documento_legal='__prueba_v2__') IS DISTINCT FROM d2 THEN RAISE EXCEPTION 'La vista no seleccionó la última versión vigente'; END IF;
                rechazo:=false;
                BEGIN
                    UPDATE documentos_legales SET contenido_documento_legal='Cambio no permitido' WHERE id_documento_legal=d1;
                EXCEPTION WHEN raise_exception THEN
                    IF SQLERRM='Crear una nueva versión en lugar de editar el documento' THEN rechazo:=true; ELSE RAISE; END IF;
                END;
                IF NOT rechazo THEN RAISE EXCEPTION 'Permitió alterar el documento publicado'; END IF;
                rechazo:=false;
                BEGIN
                    DELETE FROM documentos_legales WHERE id_documento_legal=d3;
                EXCEPTION WHEN raise_exception THEN
                    IF SQLERRM='No eliminar versiones legales mediante el flujo ordinario' THEN rechazo:=true; ELSE RAISE; END IF;
                END;
                IF NOT rechazo THEN RAISE EXCEPTION 'Permitió borrar una versión'; END IF;
            WHEN 56 THEN
                INSERT INTO documentos_legales(tipo_documento_legal,codigo_documento_legal,titulo_documento_legal,version_documento_legal,contenido_documento_legal,fecha_vigencia_documento_legal)
                VALUES('politica_privacidad','__prueba_p__','Prueba temporal','1','Texto ficticio',current_timestamp) RETURNING id_documento_legal INTO d1;
                INSERT INTO documentos_legales(tipo_documento_legal,codigo_documento_legal,titulo_documento_legal,version_documento_legal,contenido_documento_legal,fecha_vigencia_documento_legal)
                VALUES('terminos_condiciones','__prueba_t__','Prueba temporal','1','Texto ficticio',current_timestamp) RETURNING id_documento_legal INTO d2;
                INSERT INTO registros_legales(id_usuario,id_documento_legal,accion_registro_legal,fecha_registro_legal)
                VALUES(u4,d1,'informado','2000-01-01 00:00:00+00') RETURNING id_registro_legal INTO evento;
                IF NOT EXISTS(SELECT 1 FROM registros_legales WHERE id_registro_legal=evento AND fecha_registro_legal>=current_timestamp) THEN RAISE EXCEPTION 'La fecha no se asignó en servidor'; END IF;
                INSERT INTO registros_legales(id_usuario,id_documento_legal,accion_registro_legal) VALUES(u4,d2,'aceptado');
                rechazo:=false;
                BEGIN
                    INSERT INTO registros_legales(id_usuario,id_documento_legal,accion_registro_legal) VALUES(u4,d1,'aceptado');
                EXCEPTION WHEN check_violation THEN
                    IF SQLERRM='Acción incompatible con el documento legal' THEN rechazo:=true; ELSE RAISE; END IF;
                END;
                IF NOT rechazo THEN RAISE EXCEPTION 'Confundió información de privacidad con consentimiento'; END IF;
            WHEN 57 THEN
                INSERT INTO documentos_legales(tipo_documento_legal,codigo_documento_legal,titulo_documento_legal,version_documento_legal,contenido_documento_legal,fecha_vigencia_documento_legal)
                VALUES('consentimiento','__prueba_c__','Prueba temporal','1','Texto ficticio',current_timestamp) RETURNING id_documento_legal INTO d1;
                INSERT INTO registros_legales(id_usuario,id_documento_legal,accion_registro_legal) VALUES(u4,d1,'aceptado') RETURNING id_registro_legal INTO evento;
                INSERT INTO registros_legales(id_usuario,id_documento_legal,accion_registro_legal) VALUES(u4,d1,'revocado');
                IF (SELECT accion_registro_legal FROM vw_ultima_accion_legal_usuario WHERE id_usuario=u4 AND id_documento_legal=d1) IS DISTINCT FROM 'revocado'
                    OR (SELECT count(*) FROM registros_legales WHERE id_usuario=u4 AND id_documento_legal=d1)<>2 THEN RAISE EXCEPTION 'No conservó el historial o la última acción'; END IF;
                rechazo:=false;
                BEGIN
                    INSERT INTO registros_legales(id_usuario,id_documento_legal,accion_registro_legal) VALUES(u4,d1,'revocado');
                EXCEPTION WHEN raise_exception THEN
                    IF SQLERRM='No existe consentimiento vigente en esta versión para revocar' THEN rechazo:=true; ELSE RAISE; END IF;
                END;
                IF NOT rechazo THEN RAISE EXCEPTION 'Permitió revocar dos veces sin nueva aceptación'; END IF;
                rechazo:=false;
                BEGIN
                    UPDATE registros_legales SET accion_registro_legal='rechazado' WHERE id_registro_legal=evento;
                EXCEPTION WHEN raise_exception THEN
                    IF SQLERRM='Registrar una nueva acción; no alterar el historial' THEN rechazo:=true; ELSE RAISE; END IF;
                END;
                IF NOT rechazo THEN RAISE EXCEPTION 'Permitió reescribir una acción'; END IF;
                rechazo:=false;
                BEGIN
                    DELETE FROM registros_legales WHERE id_registro_legal=evento;
                EXCEPTION WHEN raise_exception THEN
                    IF SQLERRM='Registrar una nueva acción; no alterar el historial' THEN rechazo:=true; ELSE RAISE; END IF;
                END;
                IF NOT rechazo THEN RAISE EXCEPTION 'Permitió borrar una acción'; END IF;
            WHEN 58 THEN
                UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day',fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours',fecha_entrega_publicacion=current_timestamp+interval '27 hours',fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours'
                WHERE id_publicacion IN (SELECT id_publicacion FROM publicaciones ORDER BY id_publicacion LIMIT 4);
                IF NOT EXISTS(SELECT 1 FROM vw_publicaciones_por_carrera WHERE nombre_carrera='Ingeniería de Software')
                    OR (SELECT count(*) FROM vw_publicaciones_por_carrera) <> (SELECT count(*) FROM vw_publicaciones_disponibles)
                    OR EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='unibite' AND table_name='vw_publicaciones_por_carrera' AND column_name IN ('cedula_persona','correo_principal_usuario','correo_institucional_usuario','contrasena_hash_usuario','telefono_persona')) THEN
                    RAISE EXCEPTION 'La vista por carrera no coincide con disponibilidad o expone columnas privadas';
                END IF;
            END CASE;
            RAISE SQLSTATE 'UB001' USING MESSAGE='Revertir caso satisfactorio';
        EXCEPTION
            WHEN SQLSTATE 'UB001' THEN
                INSERT INTO pg_temp.resultados_pruebas_unibite VALUES(i,'Regresión V2',titulo,'Regla V2 válida','OK','Comprobado; cambios revertidos');
            WHEN OTHERS THEN
                INSERT INTO pg_temp.resultados_pruebas_unibite VALUES(i,'Regresión V2',titulo,'Regla V2 válida','ERROR',SQLSTATE||': '||SQLERRM);
        END;
    END LOOP;
END $$;

-- ============================================================
-- UniBite: pruebas de configuracion de la landing page.
-- Casos adicionales 59 al 63.
-- ============================================================

DO $$
DECLARE
    i INTEGER;
    titulo TEXT;
    rechazo BOOLEAN;
    restriccion TEXT;
BEGIN
    FOR i IN 59..63 LOOP

        titulo := CASE i
            WHEN 59 THEN 'Configuracion inicial de landing'
            WHEN 60 THEN 'Actualizacion de contenido'
            WHEN 61 THEN 'Configuracion global unica'
            WHEN 62 THEN 'Rechazo de titulo vacio'
            WHEN 63 THEN 'Rechazo de anuncio visible sin contenido'
        END;

        BEGIN
            CASE i

            -- PRUEBA 59: Configuracion inicial.
            WHEN 59 THEN

                IF (
                    SELECT COUNT(*)
                    FROM unibite.configuracion_landing
                ) <> 1 OR NOT EXISTS (
                    SELECT 1
                    FROM unibite.configuracion_landing
                    WHERE id_configuracion_landing = 1
                      AND btrim(titulo_principal) <> ''
                      AND btrim(descripcion) <> ''
                ) THEN
                    RAISE EXCEPTION
                        'Configuracion inicial incorrecta';
                END IF;

            -- PRUEBA 60: Actualizacion de contenido.
            WHEN 60 THEN

                UPDATE unibite.configuracion_landing
                SET titulo_principal = 'Titulo temporal de prueba',
                    anuncio = 'Anuncio temporal de prueba',
                    mostrar_anuncio = TRUE,
                    fecha_actualizacion = clock_timestamp()
                WHERE id_configuracion_landing = 1;

                IF NOT EXISTS (
                    SELECT 1
                    FROM unibite.configuracion_landing
                    WHERE id_configuracion_landing = 1
                      AND titulo_principal = 'Titulo temporal de prueba'
                      AND anuncio = 'Anuncio temporal de prueba'
                      AND mostrar_anuncio = TRUE
                ) THEN
                    RAISE EXCEPTION
                        'No se guardaron los cambios';
                END IF;

            -- PRUEBA 61: Registro global unico.
            WHEN 61 THEN

                rechazo := FALSE;

                BEGIN
                    INSERT INTO unibite.configuracion_landing (
                        id_configuracion_landing,
                        titulo_principal,
                        descripcion
                    )
                    VALUES (
                        1,
                        'Configuracion duplicada',
                        'Registro temporal'
                    );

                EXCEPTION WHEN unique_violation THEN
                    rechazo := TRUE;
                END;

                IF NOT rechazo THEN
                    RAISE EXCEPTION
                        'Permitio duplicar la configuracion';
                END IF;

                rechazo := FALSE;

                BEGIN
                    INSERT INTO unibite.configuracion_landing (
                        id_configuracion_landing,
                        titulo_principal,
                        descripcion
                    )
                    VALUES (
                        2,
                        'Segunda configuracion',
                        'Registro temporal'
                    );

                EXCEPTION WHEN check_violation THEN
                    GET STACKED DIAGNOSTICS
                        restriccion = CONSTRAINT_NAME;

                    IF restriccion = 'ck_landing_registro_unico' THEN
                        rechazo := TRUE;
                    ELSE
                        RAISE;
                    END IF;
                END;

                IF NOT rechazo THEN
                    RAISE EXCEPTION
                        'Permitio una segunda configuracion';
                END IF;

            -- PRUEBA 62: Titulo vacio.
            WHEN 62 THEN

                rechazo := FALSE;

                BEGIN
                    UPDATE unibite.configuracion_landing
                    SET titulo_principal = '   '
                    WHERE id_configuracion_landing = 1;

                EXCEPTION WHEN check_violation THEN
                    GET STACKED DIAGNOSTICS
                        restriccion = CONSTRAINT_NAME;

                    IF restriccion = 'ck_landing_titulo' THEN
                        rechazo := TRUE;
                    ELSE
                        RAISE;
                    END IF;
                END;

                IF NOT rechazo THEN
                    RAISE EXCEPTION
                        'Permitio guardar un titulo vacio';
                END IF;

            -- PRUEBA 63: Anuncio visible sin contenido.
            WHEN 63 THEN

                rechazo := FALSE;

                BEGIN
                    UPDATE unibite.configuracion_landing
                    SET anuncio = NULL,
                        mostrar_anuncio = TRUE
                    WHERE id_configuracion_landing = 1;

                EXCEPTION WHEN check_violation THEN
                    GET STACKED DIAGNOSTICS
                        restriccion = CONSTRAINT_NAME;

                    IF restriccion = 'ck_landing_anuncio_visible' THEN
                        rechazo := TRUE;
                    ELSE
                        RAISE;
                    END IF;
                END;

                IF NOT rechazo THEN
                    RAISE EXCEPTION
                        'Permitio mostrar un anuncio sin contenido';
                END IF;

            END CASE;

            -- Revertir los cambios temporales del caso.
            RAISE SQLSTATE 'UB001'
                USING MESSAGE = 'Revertir caso satisfactorio';

        EXCEPTION

            WHEN SQLSTATE 'UB001' THEN

                INSERT INTO pg_temp.resultados_pruebas_unibite
                VALUES (
                    i,
                    'Landing page',
                    titulo,
                    'Regla de configuracion valida',
                    'OK',
                    'Comprobado; cambios revertidos'
                );

            WHEN OTHERS THEN

                INSERT INTO pg_temp.resultados_pruebas_unibite
                VALUES (
                    i,
                    'Landing page',
                    titulo,
                    'Regla de configuracion valida',
                    'ERROR',
                    SQLSTATE || ': ' || SQLERRM
                );

        END;

    END LOOP;
END $$;


-- V3: pruebas adicionales. Cada caso revierte los cambios; las secuencias pueden avanzar.
DO $$
DECLARE i integer; titulo text; rechazo boolean; a bigint; b bigint; vendedor bigint; pub bigint;
        h text := repeat('a',64); q text := repeat('b',64); resultado text; codigo text; otro text;
BEGIN
 SELECT p.id_pedido,n.id_usuario,pu.id_publicacion INTO a,vendedor,pub
 FROM pedidos p JOIN publicaciones pu USING(id_publicacion) JOIN productos pr USING(id_producto)
 JOIN negocios n USING(id_negocio) JOIN estados_pedido e USING(id_estado_pedido)
 WHERE e.nombre_estado_pedido='Confirmado' AND p.fecha_pago_pedido IS NULL ORDER BY p.id_pedido LIMIT 1;
 IF a IS NULL THEN RAISE EXCEPTION 'Falta pedido demo confirmado sin pago'; END IF;
 FOR i IN 64..73 LOOP
   titulo:=CASE i WHEN 64 THEN 'Facultades y carreras' WHEN 65 THEN 'Fotografía del lugar' WHEN 66 THEN 'Código público único'
     WHEN 67 THEN 'Configuración y secciones' WHEN 68 THEN 'Recomendaciones' WHEN 69 THEN 'Ranking automático'
     WHEN 70 THEN 'Verificación sin entrega' WHEN 71 THEN 'Entrega requiere pago'
     WHEN 72 THEN 'Pago y confirmación QR' WHEN 73 THEN 'Recuperación reutiliza códigos' END;
   BEGIN
     CASE i
     WHEN 64 THEN
       IF EXISTS(SELECT 1 FROM carreras c LEFT JOIN facultades f USING(id_facultad) WHERE f.id_facultad IS NULL) OR (SELECT count(*) FROM facultades)<3 THEN RAISE EXCEPTION 'Facultades incompletas'; END IF;
       rechazo:=false;
       BEGIN INSERT INTO carreras(nombre_carrera,id_facultad) VALUES('Prueba sin facultad',NULL); EXCEPTION WHEN not_null_violation THEN rechazo:=true; END;
       IF NOT rechazo THEN RAISE EXCEPTION 'Aceptó carrera sin facultad'; END IF;
     WHEN 65 THEN
       SELECT min(id_lugar_entrega) INTO b FROM lugares_entrega;
       UPDATE lugares_entrega SET ruta_imagen_lugar_entrega='uploads/lugares/prueba.webp' WHERE id_lugar_entrega=b;
       IF NOT EXISTS(SELECT 1 FROM lugares_entrega WHERE id_lugar_entrega=b AND ruta_imagen_lugar_entrega='uploads/lugares/prueba.webp') THEN RAISE EXCEPTION 'No guardó foto'; END IF;
       rechazo:=false;
       BEGIN UPDATE lugares_entrega SET ruta_imagen_lugar_entrega=' ' WHERE id_lugar_entrega=b; EXCEPTION WHEN check_violation THEN rechazo:=true; END;
       IF NOT rechazo THEN RAISE EXCEPTION 'Aceptó ruta vacía'; END IF;
     WHEN 66 THEN
       IF EXISTS(SELECT 1 FROM pedidos WHERE codigo_pedido IS NULL OR codigo_pedido !~ '^UB-[A-Z0-9]{6}$') OR (SELECT count(DISTINCT codigo_pedido) FROM pedidos)<>(SELECT count(*) FROM pedidos) THEN RAISE EXCEPTION 'Códigos incorrectos'; END IF;
       SELECT fn_generar_codigo_pedido(),fn_generar_codigo_pedido() INTO codigo,otro;
       IF codigo=otro OR codigo !~ '^UB-[A-Z0-9]{6}$' THEN RAISE EXCEPTION 'Generador incorrecto'; END IF;
       rechazo:=false;
       BEGIN UPDATE pedidos SET codigo_pedido=codigo WHERE id_pedido=a; EXCEPTION WHEN raise_exception THEN IF SQLERRM='No se permite cambiar el código del pedido' THEN rechazo:=true; ELSE RAISE; END IF; END;
       IF NOT rechazo THEN RAISE EXCEPTION 'Código público mutable'; END IF;
     WHEN 67 THEN
       IF (SELECT count(*) FROM secciones_landing)<>7 OR NOT EXISTS(SELECT 1 FROM configuracion_landing WHERE id_configuracion_landing=1 AND dias_destacados=30 AND cantidad_destacados=4) THEN RAISE EXCEPTION 'Configuración inicial incorrecta'; END IF;
       rechazo:=false;
       BEGIN UPDATE configuracion_landing SET dias_destacados=0 WHERE id_configuracion_landing=1; EXCEPTION WHEN check_violation THEN rechazo:=true; END;
       IF NOT rechazo THEN RAISE EXCEPTION 'Aceptó período cero'; END IF;
     WHEN 68 THEN
       INSERT INTO recomendaciones_landing(titulo_recomendacion_landing,texto_recomendacion_landing,orden_recomendacion_landing) VALUES('Prueba','Temporal',10) RETURNING id_recomendacion_landing INTO b;
       UPDATE recomendaciones_landing SET visible_recomendacion_landing=false WHERE id_recomendacion_landing=b;
       IF NOT EXISTS(SELECT 1 FROM recomendaciones_landing WHERE id_recomendacion_landing=b AND NOT visible_recomendacion_landing) THEN RAISE EXCEPTION 'No ocultó recomendación'; END IF;
     WHEN 69 THEN
       UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE estado_publicacion='activa';
       IF NOT EXISTS(SELECT 1 FROM fn_destacados_landing(30,4) WHERE hay_ventas AND unidades_vendidas>0) THEN RAISE EXCEPTION 'No calculó ventas demo'; END IF;
       IF (SELECT count(*) FROM fn_destacados_landing(30,1))<>1 OR EXISTS(SELECT 1 FROM fn_destacados_landing(1,4) WHERE hay_ventas OR unidades_vendidas<>0) OR NOT EXISTS(SELECT 1 FROM fn_destacados_landing(1,4)) THEN RAISE EXCEPTION 'Límite o alternativa sin ventas incorrectos'; END IF;
     WHEN 70,71,72 THEN
       UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day', fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours', fecha_entrega_publicacion=current_timestamp+interval '27 hours', fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=pub;
       UPDATE confirmaciones_entrega SET hash_codigo_confirmacion_entrega=h,hash_token_qr_confirmacion_entrega=q,intentos_confirmacion_entrega=0,fecha_bloqueo_hasta_confirmacion_entrega=NULL WHERE id_pedido=a;
       IF i=70 THEN
         CALL sp_verificar_entrega(a,vendedor,'manual',q,resultado);
         IF resultado IS DISTINCT FROM 'incorrecto' OR NOT EXISTS(SELECT 1 FROM confirmaciones_entrega WHERE id_pedido=a AND intentos_confirmacion_entrega=1) THEN RAISE EXCEPTION 'No registró intento fallido'; END IF;
         CALL sp_verificar_entrega(a,vendedor,'manual',h,resultado);
         IF resultado IS DISTINCT FROM 'verificado' THEN RAISE EXCEPTION 'PIN válido no verificado'; END IF;
         CALL sp_verificar_entrega(a,vendedor,'qr',q,resultado);
         IF resultado IS DISTINCT FROM 'verificado' OR NOT EXISTS(SELECT 1 FROM confirmaciones_entrega WHERE id_pedido=a AND estado_confirmacion_entrega AND fecha_validacion_confirmacion_entrega IS NULL) OR NOT EXISTS(SELECT 1 FROM pedidos p JOIN estados_pedido e USING(id_estado_pedido) WHERE p.id_pedido=a AND e.nombre_estado_pedido='Confirmado') THEN RAISE EXCEPTION 'Verificación consumió credencial o entregó'; END IF;
       ELSIF i=71 THEN
         rechazo:=false;
         BEGIN CALL sp_confirmar_entrega(a,vendedor,'manual',h,resultado); EXCEPTION WHEN raise_exception THEN IF SQLERRM='El pedido debe estar pagado antes de entregarse' THEN rechazo:=true; ELSE RAISE; END IF; END;
         IF NOT rechazo OR NOT EXISTS(SELECT 1 FROM confirmaciones_entrega WHERE id_pedido=a AND estado_confirmacion_entrega) THEN RAISE EXCEPTION 'Entregó sin pago o consumió credencial'; END IF;
       ELSE
         SELECT id_modalidad_pago INTO b FROM modalidades_pago WHERE nombre_modalidad_pago='Efectivo';
         CALL sp_confirmar_pago(a,vendedor,b);
         CALL sp_confirmar_entrega(a,vendedor,'qr',q,resultado);
         IF resultado IS DISTINCT FROM 'entregado' OR NOT EXISTS(SELECT 1 FROM pedidos p JOIN estados_pedido e USING(id_estado_pedido) WHERE p.id_pedido=a AND e.nombre_estado_pedido='Entregado' AND p.fecha_pago_pedido IS NOT NULL) THEN RAISE EXCEPTION 'No confirmó entrega pagada'; END IF;
       END IF;
     WHEN 73 THEN
       IF NOT EXISTS(SELECT 1 FROM tipos_verificacion WHERE nombre_tipo_verificacion='Recuperación de contraseña' AND vigencia_minutos_tipo_verificacion=10 AND maximo_intentos_tipo_verificacion=5) THEN RAISE EXCEPTION 'Tipo recuperación ausente'; END IF;
     END CASE;
     RAISE SQLSTATE 'UB001' USING MESSAGE='Revertir caso satisfactorio';
   EXCEPTION WHEN SQLSTATE 'UB001' THEN
     INSERT INTO pg_temp.resultados_pruebas_unibite VALUES(i,'V3',titulo,'Regla válida','OK','Comprobado; cambios revertidos');
   WHEN OTHERS THEN
     INSERT INTO pg_temp.resultados_pruebas_unibite VALUES(i,'V3',titulo,'Regla válida','ERROR',SQLSTATE||': '||SQLERRM);
   END;
 END LOOP;
END $$;

-- V3.1: casos para entrega tardía, cierre definitivo y compra propia.
DO $$
DECLARE
    i integer; titulo text; pedido bigint; vendedor bigint; comprador bigint; publicacion bigint;
    modalidad bigint; pendiente bigint; resultado text; rechazo boolean;
    pin text := repeat('c',64); qr text := repeat('d',64);
    pin_nuevo text := repeat('e',64); qr_nuevo text := repeat('f',64);
BEGIN
    SELECT p.id_pedido, p.id_usuario, n.id_usuario, pu.id_publicacion
      INTO STRICT pedido, comprador, vendedor, publicacion
    FROM pedidos p JOIN publicaciones pu USING (id_publicacion)
      JOIN productos pr USING (id_producto) JOIN negocios n USING (id_negocio)
      JOIN estados_pedido e USING (id_estado_pedido)
    WHERE e.nombre_estado_pedido='Confirmado' AND p.fecha_pago_pedido IS NULL
    ORDER BY p.id_pedido LIMIT 1;
    SELECT id_modalidad_pago INTO STRICT modalidad FROM modalidades_pago WHERE nombre_modalidad_pago='Efectivo';
    SELECT id_estado_pedido INTO STRICT pendiente FROM estados_pedido WHERE nombre_estado_pedido='Pendiente';

    FOR i IN 74..78 LOOP
        titulo := CASE i
          WHEN 74 THEN 'PIN y QR después del plazo'
          WHEN 75 THEN 'Entrega tardía requiere pago'
          WHEN 76 THEN 'Regeneración tardía por comprador'
          WHEN 77 THEN 'No retirado cierra credenciales'
          WHEN 78 THEN 'Compra propia rechazada'
        END;
        BEGIN
            UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp-interval '4 hours',
              fecha_limite_resolucion_publicacion=current_timestamp-interval '3 hours',
              fecha_entrega_publicacion=current_timestamp-interval '2 hours',
              fecha_limite_retiro_publicacion=current_timestamp-interval '1 hour'
            WHERE id_publicacion=publicacion;
            UPDATE confirmaciones_entrega SET hash_codigo_confirmacion_entrega=pin,
              hash_token_qr_confirmacion_entrega=qr,
              fecha_generacion_confirmacion_entrega=current_timestamp-interval '2 minutes',
              intentos_confirmacion_entrega=0,fecha_bloqueo_hasta_confirmacion_entrega=NULL
            WHERE id_pedido=pedido;
            CASE i
            WHEN 74 THEN
                IF fn_validar_codigo_entrega(pedido,vendedor,pin) IS NOT TRUE THEN
                    RAISE EXCEPTION 'PIN tardío no válido';
                END IF;
                CALL sp_verificar_entrega(pedido,vendedor,'manual',pin,resultado);
                IF resultado IS DISTINCT FROM 'verificado' THEN RAISE EXCEPTION 'PIN tardío no verificado'; END IF;
                CALL sp_verificar_entrega(pedido,vendedor,'qr',qr,resultado);
                IF resultado IS DISTINCT FROM 'verificado' OR NOT EXISTS (
                    SELECT 1 FROM confirmaciones_entrega WHERE id_pedido=pedido AND estado_confirmacion_entrega AND fecha_validacion_confirmacion_entrega IS NULL
                ) THEN RAISE EXCEPTION 'QR tardío no verificado sin consumo'; END IF;
            WHEN 75 THEN
                rechazo:=false;
                BEGIN
                    CALL sp_confirmar_entrega(pedido,vendedor,'qr',qr,resultado);
                EXCEPTION WHEN raise_exception THEN
                    IF SQLERRM='El pedido debe estar pagado antes de entregarse' THEN rechazo:=true; ELSE RAISE; END IF;
                END;
                IF NOT rechazo THEN RAISE EXCEPTION 'Entrega tardía sin pago admitida'; END IF;
                CALL sp_confirmar_pago(pedido,vendedor,modalidad);
                CALL sp_confirmar_entrega(pedido,vendedor,'qr',qr,resultado);
                IF resultado IS DISTINCT FROM 'entregado' OR NOT EXISTS (
                    SELECT 1 FROM pedidos p JOIN estados_pedido e USING(id_estado_pedido)
                    WHERE p.id_pedido=pedido AND e.nombre_estado_pedido='Entregado' AND p.fecha_pago_pedido IS NOT NULL
                ) THEN RAISE EXCEPTION 'Entrega tardía pagada no confirmada'; END IF;
            WHEN 76 THEN
                rechazo:=false;
                BEGIN CALL sp_regenerar_codigos_entrega(pedido,vendedor,pin_nuevo,qr_nuevo);
                EXCEPTION WHEN raise_exception THEN
                    IF SQLERRM='Actor no autorizado' THEN rechazo:=true; ELSE RAISE; END IF;
                END;
                IF NOT rechazo THEN RAISE EXCEPTION 'Vendedor regeneró credenciales'; END IF;
                CALL sp_regenerar_codigos_entrega(pedido,comprador,pin_nuevo,qr_nuevo);
                IF fn_validar_codigo_entrega(pedido,vendedor,pin_nuevo) IS NOT TRUE OR
                   fn_validar_codigo_entrega(pedido,vendedor,pin) IS NOT FALSE THEN
                    RAISE EXCEPTION 'Regeneración tardía incorrecta';
                END IF;
            WHEN 77 THEN
                CALL sp_marcar_no_retirado(pedido,vendedor);
                IF fn_validar_codigo_entrega(pedido,vendedor,pin) IS NOT FALSE OR NOT EXISTS (
                    SELECT 1 FROM confirmaciones_entrega WHERE id_pedido=pedido AND NOT estado_confirmacion_entrega
                ) THEN RAISE EXCEPTION 'Credencial activa después de cierre'; END IF;
                rechazo:=false;
                BEGIN CALL sp_verificar_entrega(pedido,vendedor,'qr',qr,resultado);
                EXCEPTION WHEN raise_exception THEN
                    IF SQLERRM='Entrega no permitida' THEN rechazo:=true; ELSE RAISE; END IF;
                END;
                IF NOT rechazo THEN RAISE EXCEPTION 'QR reutilizable tras cierre'; END IF;
            WHEN 78 THEN
                UPDATE publicaciones SET fecha_limite_solicitud_publicacion=current_timestamp+interval '1 day',
                  fecha_limite_resolucion_publicacion=current_timestamp+interval '25 hours',
                  fecha_entrega_publicacion=current_timestamp+interval '27 hours',
                  fecha_limite_retiro_publicacion=current_timestamp+interval '28 hours' WHERE id_publicacion=publicacion;
                rechazo:=false;
                BEGIN
                    INSERT INTO pedidos(id_usuario,id_publicacion,id_estado_pedido) VALUES(vendedor,publicacion,pendiente);
                EXCEPTION WHEN raise_exception THEN
                    IF SQLERRM='No puedes solicitar productos de tu propio negocio' THEN rechazo:=true; ELSE RAISE; END IF;
                END;
                IF NOT rechazo THEN RAISE EXCEPTION 'Compra propia admitida'; END IF;
            END CASE;
            RAISE SQLSTATE 'UB001' USING MESSAGE='Revertir caso satisfactorio';
        EXCEPTION WHEN SQLSTATE 'UB001' THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES(i,'V3.1',titulo,'Regla válida','OK','Comprobado; cambios revertidos');
        WHEN OTHERS THEN
            INSERT INTO pg_temp.resultados_pruebas_unibite VALUES(i,'V3.1',titulo,'Regla válida','ERROR',SQLSTATE||': '||SQLERRM);
        END;
    END LOOP;
END $$;

COMMIT;
SELECT numero,tipo,elemento,esperado,resultado,detalle,
       count(*) FILTER(WHERE resultado='OK') OVER() AS total_ok,
       count(*) FILTER(WHERE resultado='ERROR') OVER() AS total_error
FROM pg_temp.resultados_pruebas_unibite ORDER BY numero;

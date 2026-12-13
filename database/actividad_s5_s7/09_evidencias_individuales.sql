-- UniBite | ABD 5A | 09: evidencias individuales
-- Consolidación de los 50 casos comprobados en la conversación (CP-01 a CP-50).
-- Los bloques se organizaron por categoría del informe y conservan escenarios y columnas;
-- se compactó la redacción SQL repetitiva. Esta versión consolidada no se ejecutó nuevamente.
-- Ejecutar UN caso completo por Run en Supabase sobre los datos iniciales de UniBite.
-- No reinstala objetos ni modifica 08_pruebas.sql. Las escrituras de prueba se revierten
-- mediante subtransacciones. Las secuencias pueden avanzar; las tablas temporales son de sesión.
-- Si ocurre un error inesperado en un bloque con BEGIN, ejecutar ROLLBACK si la sesión lo requiere.

-- ========================================================================
-- 01_Funciones
-- ========================================================================
-- CP-01. fn_calcular_total_pedido
-- Identifica los pedidos en el mismo orden que 08_pruebas.sql.
-- Esperado: solicitud 3.75; confirmado 3.50.
WITH pedidos_ordenados AS (
    SELECT p.*,
           ROW_NUMBER() OVER (ORDER BY id_pedido) AS posicion,
           COUNT(*) OVER () AS total_pedidos
    FROM unibite.pedidos p
)
SELECT
    p.id_pedido,
    e.nombre_estado_pedido AS estado,
    CASE WHEN p.fecha_confirmacion_pedido IS NULL
         THEN 'Solicitado' ELSE 'Confirmado' END AS tipo_total,
    CASE WHEN p.posicion = 1 THEN 3.75 ELSE 3.50 END AS total_esperado,
    unibite.fn_calcular_total_pedido(p.id_pedido) AS total_obtenido
FROM pedidos_ordenados p
JOIN unibite.estados_pedido e USING (id_estado_pedido)
WHERE p.total_pedidos = 10
  AND p.posicion IN (1, 10)
ORDER BY p.posicion;

-- CP-02. fn_calcular_stock_disponible
-- Esperado: 40, 26, 17 y 44 unidades.
WITH publicaciones_ordenadas AS (
    SELECT p.*,
           ROW_NUMBER() OVER (ORDER BY id_publicacion) AS posicion,
           COUNT(*) OVER () AS total_publicaciones
    FROM unibite.publicaciones p
)
SELECT
    id_publicacion,
    titulo_publicacion,
    cantidad_limite_publicacion AS limite,
    CASE posicion
        WHEN 1 THEN 40
        WHEN 2 THEN 26
        WHEN 3 THEN 17
        WHEN 5 THEN 44
    END AS stock_esperado,
    unibite.fn_calcular_stock_disponible(id_publicacion)
        AS stock_obtenido
FROM publicaciones_ordenadas
WHERE total_publicaciones = 5
  AND posicion IN (1, 2, 3, 5)
ORDER BY posicion;

-- CP-03. fn_validar_horario_pedido
-- Ejecutar todo el bloque en un solo Run.
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp03 (
    id_publicacion bigint, escenario text,
    esperado boolean, obtenido boolean
) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp03;

DO $$
DECLARE
    pubs bigint[];
    vigente boolean;
    historica boolean;
BEGIN
    SELECT array_agg(id_publicacion ORDER BY id_publicacion)
    INTO pubs FROM unibite.publicaciones;

    IF cardinality(pubs) IS DISTINCT FROM 5 THEN
        RAISE EXCEPTION 'Se requieren las 5 publicaciones iniciales';
    END IF;

    BEGIN
        UPDATE unibite.publicaciones SET
            fecha_limite_solicitud_publicacion = now() + interval '1 day',
            fecha_limite_resolucion_publicacion = now() + interval '25 hours',
            fecha_entrega_publicacion = now() + interval '27 hours',
            fecha_limite_retiro_publicacion = now() + interval '28 hours'
        WHERE id_publicacion = ANY(pubs[1:4]);

        vigente := unibite.fn_validar_horario_pedido(pubs[1]);
        historica := unibite.fn_validar_horario_pedido(pubs[5]);
        RAISE SQLSTATE 'UB001';
    EXCEPTION WHEN SQLSTATE 'UB001' THEN
        NULL; -- Revierte los cambios de fechas.
    END;

    INSERT INTO pg_temp.evidencia_cp03 VALUES
        (pubs[1], 'Vigente simulada', true, vigente),
        (pubs[5], 'Historica', false, historica);
END $$;

SELECT * FROM pg_temp.evidencia_cp03
ORDER BY id_publicacion;

-- CP-04. fn_contar_pedidos_usuario
-- Esperado: 6 y 4 pedidos de los compradores de prueba.
WITH usuarios_ordenados AS (
    SELECT id_usuario, correo_principal_usuario,
           ROW_NUMBER() OVER (ORDER BY correo_principal_usuario) AS posicion,
           COUNT(*) OVER () AS total_usuarios
    FROM unibite.usuarios
    WHERE correo_principal_usuario LIKE 'unibite.demo%@example.invalid'
)
SELECT id_usuario,
       correo_principal_usuario AS correo,
       CASE posicion WHEN 4 THEN 6 WHEN 5 THEN 4 END AS esperado,
       unibite.fn_contar_pedidos_usuario(id_usuario) AS obtenido
FROM usuarios_ordenados
WHERE total_usuarios = 6
  AND posicion IN (4, 5)
ORDER BY posicion;

-- CP-05. fn_calcular_ventas_emprendedor
WITH u AS (SELECT *, row_number() OVER (ORDER BY correo_principal_usuario) AS posicion, count(*) OVER () AS total FROM unibite.usuarios WHERE correo_principal_usuario LIKE 'unibite.demo%@example.invalid')
SELECT u.id_usuario, n.nombre_negocio, CASE u.posicion WHEN 1 THEN 4.00 WHEN 2 THEN 0.00 END AS esperado,
       unibite.fn_calcular_ventas_emprendedor(u.id_usuario) AS obtenido
FROM u JOIN unibite.negocios n USING (id_usuario)
WHERE u.total=6 AND u.posicion IN (1,2) ORDER BY u.posicion;

-- CP-06. fn_validar_cantidad_pedido
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp06 (id_publicacion bigint, escenario text, cantidad integer, esperado boolean, obtenido boolean) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp06;
DO $$
DECLARE
pubs bigint[]; resultados boolean[];
BEGIN
SELECT array_agg(id_publicacion ORDER BY id_publicacion) INTO pubs FROM unibite.publicaciones;
IF cardinality(pubs) IS DISTINCT FROM 5 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
BEGIN
UPDATE unibite.publicaciones SET
    fecha_limite_solicitud_publicacion = now() + interval '1 day',
    fecha_limite_resolucion_publicacion = now() + interval '25 hours',
    fecha_entrega_publicacion = now() + interval '27 hours',
    fecha_limite_retiro_publicacion = now() + interval '28 hours'
WHERE id_publicacion = ANY(pubs[1:4]);
resultados := ARRAY[
    unibite.fn_validar_cantidad_pedido(pubs[1],100),
    unibite.fn_validar_cantidad_pedido(pubs[2],26),
    unibite.fn_validar_cantidad_pedido(pubs[2],27),
    unibite.fn_validar_cantidad_pedido(pubs[1],0)];
    RAISE SQLSTATE 'UB001';
EXCEPTION WHEN SQLSTATE 'UB001' THEN NULL; -- Reversión de la subtransacción.
END;
INSERT INTO pg_temp.evidencia_cp06 VALUES
(pubs[1],'Flexible',100,true,resultados[1]),
(pubs[2],'Estricta',26,true,resultados[2]),
(pubs[2],'Estricta',27,false,resultados[3]),
(pubs[1],'Cantidad cero',0,false,resultados[4]);
END $$;
COMMIT;
SELECT * FROM pg_temp.evidencia_cp06 ORDER BY CASE escenario WHEN 'Flexible' THEN 1 WHEN 'Estricta' THEN 2 ELSE 3 END, cantidad;

-- CP-07. fn_calcular_total_contrapropuesta
WITH c AS (SELECT *, row_number() OVER (ORDER BY id_contrapropuesta) AS posicion, count(*) OVER () AS total FROM unibite.contrapropuestas)
SELECT id_contrapropuesta,id_pedido,estado_contrapropuesta AS estado,6.50 AS esperado,
       unibite.fn_calcular_total_contrapropuesta(id_contrapropuesta) AS obtenido
FROM c WHERE total=2 AND posicion=1;

-- CP-08. fn_contar_publicaciones_activas
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp08 (id_negocio bigint, negocio text, esperado bigint, obtenido bigint) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp08;
DO $$
DECLARE
pubs bigint[]; negs bigint[]; resultados bigint[];
BEGIN
SELECT array_agg(id_publicacion ORDER BY id_publicacion) INTO pubs FROM unibite.publicaciones;
SELECT array_agg(id_negocio ORDER BY id_negocio) INTO negs FROM unibite.negocios;
IF cardinality(pubs) IS DISTINCT FROM 5 OR cardinality(negs) IS DISTINCT FROM 3 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
BEGIN
UPDATE unibite.publicaciones SET
    fecha_limite_solicitud_publicacion = now() + interval '1 day',
    fecha_limite_resolucion_publicacion = now() + interval '25 hours',
    fecha_entrega_publicacion = now() + interval '27 hours',
    fecha_limite_retiro_publicacion = now() + interval '28 hours'
WHERE id_publicacion = ANY(pubs[1:4]);
resultados:=ARRAY[unibite.fn_contar_publicaciones_activas(negs[1]),unibite.fn_contar_publicaciones_activas(negs[2])];
    RAISE SQLSTATE 'UB001';
EXCEPTION WHEN SQLSTATE 'UB001' THEN NULL; -- Reversión de la subtransacción.
END;
INSERT INTO pg_temp.evidencia_cp08 SELECT id_negocio,nombre_negocio,2,CASE WHEN id_negocio=negs[1] THEN resultados[1] ELSE resultados[2] END
FROM unibite.negocios WHERE id_negocio=ANY(negs[1:2]);
END $$;
COMMIT;
SELECT * FROM pg_temp.evidencia_cp08 ORDER BY id_negocio;

-- CP-09. fn_calcular_unidades_vendidas
WITH p AS (SELECT *, row_number() OVER (ORDER BY id_producto) AS posicion, count(*) OVER () AS total FROM unibite.productos)
SELECT id_producto,nombre_producto,CASE posicion WHEN 1 THEN 4 WHEN 2 THEN 0 END AS esperado,
       unibite.fn_calcular_unidades_vendidas(id_producto) AS obtenido
FROM p WHERE total=4 AND posicion IN (1,2) ORDER BY posicion;

-- CP-10. fn_validar_codigo_entrega
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp10 (id_pedido bigint,id_vendedor bigint,escenario text,esperado boolean,obtenido boolean) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp10;
DO $$
DECLARE
pubs bigint[]; peds bigint[]; us bigint[]; resultados boolean[]; h1 text:=repeat('a',64); h2 text:=repeat('b',64);
BEGIN
SELECT array_agg(id_publicacion ORDER BY id_publicacion) INTO pubs FROM unibite.publicaciones;
SELECT array_agg(id_pedido ORDER BY id_pedido) INTO peds FROM unibite.pedidos;
SELECT array_agg(id_usuario ORDER BY correo_principal_usuario) INTO us FROM unibite.usuarios WHERE correo_principal_usuario LIKE 'unibite.demo%@example.invalid';
IF cardinality(pubs) IS DISTINCT FROM 5 OR cardinality(peds) IS DISTINCT FROM 10 OR cardinality(us) IS DISTINCT FROM 6 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
BEGIN
UPDATE unibite.publicaciones SET
    fecha_limite_solicitud_publicacion = now() + interval '1 day',
    fecha_limite_resolucion_publicacion = now() + interval '25 hours',
    fecha_entrega_publicacion = now() + interval '27 hours',
    fecha_limite_retiro_publicacion = now() + interval '28 hours'
WHERE id_publicacion = ANY(pubs[1:4]);
UPDATE unibite.confirmaciones_entrega SET hash_codigo_confirmacion_entrega=h1 WHERE id_pedido=peds[3];
resultados:=ARRAY[unibite.fn_validar_codigo_entrega(peds[3],us[1],h1),unibite.fn_validar_codigo_entrega(peds[3],us[2],h1),unibite.fn_validar_codigo_entrega(peds[3],us[1],h2)];
    RAISE SQLSTATE 'UB001';
EXCEPTION WHEN SQLSTATE 'UB001' THEN NULL; -- Reversión de la subtransacción.
END;
INSERT INTO pg_temp.evidencia_cp10 VALUES (peds[3],us[1],'Credencial valida',true,resultados[1]),(peds[3],us[2],'Vendedor no autorizado',false,resultados[2]),(peds[3],us[1],'Credencial incorrecta',false,resultados[3]);
END $$;
COMMIT;
SELECT * FROM pg_temp.evidencia_cp10 ORDER BY CASE escenario WHEN 'Credencial valida' THEN 1 WHEN 'Vendedor no autorizado' THEN 2 ELSE 3 END;


-- ========================================================================
-- 02_Disparadores
-- ========================================================================
-- CP-31. trg_validar_correos_usuario
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp31 (id_usuario bigint,correo_antes text,correo_intentado text,correo_despues text,rechazado boolean,mensaje text) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp31;
DO $$
DECLARE
us bigint[]; anterior text; intentado text; posterior text; rechazo boolean:=false; mensaje_error text;
BEGIN
SELECT array_agg(id_usuario ORDER BY correo_principal_usuario) INTO us FROM unibite.usuarios WHERE correo_principal_usuario LIKE 'unibite.demo%@example.invalid';
IF cardinality(us) IS DISTINCT FROM 6 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
SELECT correo_principal_usuario INTO STRICT anterior FROM unibite.usuarios WHERE id_usuario=us[4];
SELECT correo_institucional_usuario INTO STRICT intentado FROM unibite.usuarios WHERE id_usuario=us[1];
IF intentado IS NULL OR intentado=anterior THEN RAISE EXCEPTION 'Correo de prueba no disponible'; END IF;
BEGIN
UPDATE unibite.usuarios SET correo_principal_usuario=intentado WHERE id_usuario=us[4];
    RAISE SQLSTATE 'UB001';
EXCEPTION WHEN unique_violation THEN
    IF SQLERRM <> 'Correo asociado a otra cuenta' THEN RAISE; END IF;
    rechazo:=true; mensaje_error:=SQLERRM;
WHEN SQLSTATE 'UB001' THEN
    mensaje_error:='Cambio permitido indebidamente; revertido';
END;
SELECT correo_principal_usuario INTO STRICT posterior FROM unibite.usuarios WHERE id_usuario=us[4];
INSERT INTO pg_temp.evidencia_cp31 VALUES (us[4],anterior,intentado,posterior,rechazo,mensaje_error);
END $$;
COMMIT;
SELECT * FROM pg_temp.evidencia_cp31;

-- CP-32. trg_asignar_rol_comprador
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp32 (id_usuario bigint,existia_antes boolean,rol_asignado text,comprador_activo boolean,cambios_revertidos boolean) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp32;
DO $$
DECLARE
x bigint; y bigint; correo text:='prueba.temporal@example.invalid'; anterior boolean; rol text; activo boolean;
BEGIN
SELECT EXISTS(SELECT 1 FROM unibite.usuarios WHERE correo_principal_usuario=correo OR correo_institucional_usuario=correo) INTO anterior;
IF anterior THEN RAISE EXCEPTION 'El correo temporal ya existe'; END IF;
BEGIN
INSERT INTO unibite.personas(id_tipo_persona,nombres_persona,apellidos_persona)
SELECT id_tipo_persona,'Prueba','Temporal' FROM unibite.tipos_persona WHERE nombre_tipo_persona='Docente' RETURNING id_persona INTO STRICT y;
INSERT INTO unibite.usuarios(id_persona,correo_principal_usuario,contrasena_hash_usuario) VALUES(y,correo,'!PRUEBA!') RETURNING id_usuario INTO x;
SELECT string_agg(r.nombre_rol,', ' ORDER BY r.nombre_rol),COALESCE(bool_or(r.nombre_rol='Comprador' AND ur.estado_usuario_rol),false) INTO rol,activo FROM unibite.usuarios_roles ur JOIN unibite.roles r USING(id_rol) WHERE ur.id_usuario=x;
    RAISE SQLSTATE 'UB001';
EXCEPTION WHEN SQLSTATE 'UB001' THEN NULL; -- Reversión de la subtransacción.
END;
INSERT INTO pg_temp.evidencia_cp32 VALUES(x,anterior,rol,activo,
NOT EXISTS(SELECT 1 FROM unibite.personas WHERE id_persona=y) AND NOT EXISTS(SELECT 1 FROM unibite.usuarios WHERE id_usuario=x) AND NOT EXISTS(SELECT 1 FROM unibite.usuarios_roles WHERE id_usuario=x));
END $$;
COMMIT;
SELECT * FROM pg_temp.evidencia_cp32;

-- CP-33. trg_validar_detalle_publicacion
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp33 (id_detalle_publicacion bigint,precio_antes numeric,precio_intentado numeric,precio_despues numeric,rechazado boolean,mensaje text) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp33;
DO $$
DECLARE
dets bigint[]; anterior numeric; posterior numeric; rechazo boolean:=false; mensaje_error text;
BEGIN
SELECT array_agg(id_detalle_publicacion ORDER BY id_detalle_publicacion) INTO dets FROM unibite.detalle_publicacion;
IF cardinality(dets) IS DISTINCT FROM 9 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
SELECT precio_detalle_publicacion INTO STRICT anterior FROM unibite.detalle_publicacion WHERE id_detalle_publicacion=dets[1];
BEGIN
UPDATE unibite.detalle_publicacion SET precio_detalle_publicacion=anterior+1 WHERE id_detalle_publicacion=dets[1];
    RAISE SQLSTATE 'UB001';
EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'La publicación tiene operaciones pendientes' THEN RAISE; END IF;
    rechazo:=true; mensaje_error:=SQLERRM;
WHEN SQLSTATE 'UB001' THEN
    mensaje_error:='Cambio permitido indebidamente; revertido';
END;
SELECT precio_detalle_publicacion INTO STRICT posterior FROM unibite.detalle_publicacion WHERE id_detalle_publicacion=dets[1];
INSERT INTO pg_temp.evidencia_cp33 VALUES (dets[1],anterior,anterior+1,posterior,rechazo,mensaje_error);
END $$;
COMMIT;
SELECT * FROM pg_temp.evidencia_cp33;

-- CP-34. trg_validar_detalle_pedido
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp34 (id_pedido bigint,detalle_antes bigint,detalle_intentado bigint,detalle_despues bigint,rechazado boolean,mensaje text) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp34;
DO $$
DECLARE
peds bigint[]; dets bigint[]; anterior bigint; posterior bigint; rechazo boolean:=false; mensaje_error text;
BEGIN
SELECT array_agg(id_pedido ORDER BY id_pedido) INTO peds FROM unibite.pedidos;
SELECT array_agg(id_detalle_publicacion ORDER BY id_detalle_publicacion) INTO dets FROM unibite.detalle_publicacion;
IF cardinality(peds) IS DISTINCT FROM 10 OR cardinality(dets) IS DISTINCT FROM 9 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
SELECT id_detalle_publicacion INTO STRICT anterior FROM unibite.detalle_pedido WHERE id_pedido=peds[1];
BEGIN
UPDATE unibite.detalle_pedido SET id_detalle_publicacion=dets[4] WHERE id_pedido=peds[1];
    RAISE SQLSTATE 'UB001';
EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'El detalle no corresponde a la publicación del pedido' THEN RAISE; END IF;
    rechazo:=true; mensaje_error:=SQLERRM;
WHEN SQLSTATE 'UB001' THEN
    mensaje_error:='Cambio permitido indebidamente; revertido';
END;
SELECT id_detalle_publicacion INTO STRICT posterior FROM unibite.detalle_pedido WHERE id_pedido=peds[1];
INSERT INTO pg_temp.evidencia_cp34 VALUES (peds[1],anterior,dets[4],posterior,rechazo,mensaje_error);
END $$;
COMMIT;
SELECT * FROM pg_temp.evidencia_cp34;

-- CP-35. trg_validar_estado_pedido
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp35 (id_pedido bigint,estado_antes text,estado_intentado text,estado_despues text,rechazado boolean,mensaje text) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp35;
DO $$
DECLARE
peds bigint[]; id_entregado bigint; anterior text; posterior text; rechazo boolean:=false; mensaje_error text;
BEGIN
SELECT array_agg(id_pedido ORDER BY id_pedido) INTO peds FROM unibite.pedidos;
IF cardinality(peds) IS DISTINCT FROM 10 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
SELECT e.nombre_estado_pedido INTO STRICT anterior FROM unibite.pedidos p JOIN unibite.estados_pedido e USING(id_estado_pedido) WHERE p.id_pedido=peds[1];
IF anterior <> 'Pendiente' THEN RAISE EXCEPTION 'El pedido debe estar pendiente'; END IF;
SELECT id_estado_pedido INTO STRICT id_entregado FROM unibite.estados_pedido WHERE nombre_estado_pedido='Entregado';
BEGIN
UPDATE unibite.pedidos SET id_estado_pedido=id_entregado WHERE id_pedido=peds[1];
    RAISE SQLSTATE 'UB001';
EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Transición no permitida: Pendiente -> Entregado' THEN RAISE; END IF;
    rechazo:=true; mensaje_error:=SQLERRM;
WHEN SQLSTATE 'UB001' THEN
    mensaje_error:='Cambio permitido indebidamente; revertido';
END;
SELECT e.nombre_estado_pedido INTO STRICT posterior FROM unibite.pedidos p JOIN unibite.estados_pedido e USING(id_estado_pedido) WHERE p.id_pedido=peds[1];
INSERT INTO pg_temp.evidencia_cp35 VALUES (peds[1],anterior,'Entregado',posterior,rechazo,mensaje_error);
END $$;
COMMIT;
SELECT * FROM pg_temp.evidencia_cp35;

-- CP-36. trg_registrar_historial_pedido
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp36 (id_pedido bigint,estado_antes text,estado_despues text,historial_antes bigint,historial_despues bigint,transicion_registrada boolean,cambios_revertidos boolean) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp36;
DO $$
DECLARE
peds bigint[]; id_pendiente bigint; id_rechazado bigint; anterior text; posterior text; n_antes bigint; n_despues bigint; t_antes bigint; t_despues bigint;
BEGIN
SELECT array_agg(id_pedido ORDER BY id_pedido) INTO peds FROM unibite.pedidos;
IF cardinality(peds) IS DISTINCT FROM 10 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
SELECT id_estado_pedido INTO STRICT id_pendiente FROM unibite.estados_pedido WHERE nombre_estado_pedido='Pendiente';
SELECT id_estado_pedido INTO STRICT id_rechazado FROM unibite.estados_pedido WHERE nombre_estado_pedido='Rechazado';
SELECT e.nombre_estado_pedido INTO STRICT anterior FROM unibite.pedidos p JOIN unibite.estados_pedido e USING(id_estado_pedido) WHERE p.id_pedido=peds[1];
IF anterior <> 'Pendiente' THEN RAISE EXCEPTION 'El pedido debe estar pendiente'; END IF;
SELECT count(*),count(*) FILTER(WHERE id_estado_pedido_anterior=id_pendiente AND id_estado_pedido_nuevo=id_rechazado) INTO n_antes,t_antes FROM unibite.historial_estados_pedido WHERE id_pedido=peds[1];
BEGIN
UPDATE unibite.pedidos SET id_estado_pedido=id_rechazado WHERE id_pedido=peds[1];
SELECT e.nombre_estado_pedido INTO STRICT posterior FROM unibite.pedidos p JOIN unibite.estados_pedido e USING(id_estado_pedido) WHERE p.id_pedido=peds[1];
SELECT count(*),count(*) FILTER(WHERE id_estado_pedido_anterior=id_pendiente AND id_estado_pedido_nuevo=id_rechazado) INTO n_despues,t_despues FROM unibite.historial_estados_pedido WHERE id_pedido=peds[1];
    RAISE SQLSTATE 'UB001';
EXCEPTION WHEN SQLSTATE 'UB001' THEN NULL; -- Reversión de la subtransacción.
END;

INSERT INTO pg_temp.evidencia_cp36 VALUES(peds[1],anterior,posterior,n_antes,n_despues,t_despues=t_antes+1,
EXISTS(SELECT 1 FROM unibite.pedidos WHERE id_pedido=peds[1] AND id_estado_pedido=id_pendiente) AND (SELECT count(*) FROM unibite.historial_estados_pedido WHERE id_pedido=peds[1])=n_antes);
END $$;
COMMIT;
SELECT * FROM pg_temp.evidencia_cp36;

-- CP-37. trg_notificar_estado_pedido
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp37 (id_pedido bigint,id_destinatario bigint,destinatario text,avisos_antes bigint,avisos_despues bigint,titulo text,cambios_revertidos boolean) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp37;
DO $$
DECLARE
peds bigint[]; comprador bigint; vendedor bigint; id_rechazado bigint; id_anterior bigint; antes bigint[]; despues bigint[]; titulos text[]; total_antes bigint; revertido boolean;
BEGIN
SELECT array_agg(id_pedido ORDER BY id_pedido) INTO peds FROM unibite.pedidos;
IF cardinality(peds) IS DISTINCT FROM 10 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
SELECT p.id_usuario,n.id_usuario,p.id_estado_pedido INTO STRICT comprador,vendedor,id_anterior FROM unibite.pedidos p JOIN unibite.publicaciones pu USING(id_publicacion) JOIN unibite.productos pr USING(id_producto) JOIN unibite.negocios n USING(id_negocio) WHERE p.id_pedido=peds[1];
IF NOT EXISTS(SELECT 1 FROM unibite.estados_pedido WHERE id_estado_pedido=id_anterior AND nombre_estado_pedido='Pendiente') THEN RAISE EXCEPTION 'El pedido debe estar pendiente'; END IF;
SELECT id_estado_pedido INTO STRICT id_rechazado FROM unibite.estados_pedido WHERE nombre_estado_pedido='Rechazado';
SELECT count(*),ARRAY[count(*) FILTER(WHERE id_usuario=comprador AND titulo_notificacion='Pedido: Rechazado'),count(*) FILTER(WHERE id_usuario=vendedor AND titulo_notificacion='Pedido: Rechazado')] INTO total_antes,antes FROM unibite.notificaciones WHERE id_pedido=peds[1];
BEGIN
UPDATE unibite.pedidos SET id_estado_pedido=id_rechazado WHERE id_pedido=peds[1];
SELECT ARRAY[count(*) FILTER(WHERE id_usuario=comprador),count(*) FILTER(WHERE id_usuario=vendedor)],ARRAY[max(titulo_notificacion) FILTER(WHERE id_usuario=comprador),max(titulo_notificacion) FILTER(WHERE id_usuario=vendedor)] INTO despues,titulos FROM unibite.notificaciones WHERE id_pedido=peds[1] AND titulo_notificacion='Pedido: Rechazado';
    RAISE SQLSTATE 'UB001';
EXCEPTION WHEN SQLSTATE 'UB001' THEN NULL; -- Reversión de la subtransacción.
END;
revertido:=EXISTS(SELECT 1 FROM unibite.pedidos WHERE id_pedido=peds[1] AND id_estado_pedido=id_anterior) AND (SELECT count(*) FROM unibite.notificaciones WHERE id_pedido=peds[1])=total_antes;
INSERT INTO pg_temp.evidencia_cp37 VALUES(peds[1],comprador,'Comprador',antes[1],despues[1],titulos[1],revertido),(peds[1],vendedor,'Vendedor',antes[2],despues[2],titulos[2],revertido);
END $$;
COMMIT;
SELECT * FROM pg_temp.evidencia_cp37 ORDER BY destinatario;

-- CP-38. trg_validar_desactivacion_producto
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp38 (id_producto bigint,producto text,activo_antes boolean,activo_intentado boolean,activo_despues boolean,rechazado boolean,mensaje text) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp38;
DO $$
DECLARE
prods bigint[]; nombre text; anterior boolean; posterior boolean; rechazo boolean:=false; mensaje_error text;
BEGIN
SELECT array_agg(id_producto ORDER BY id_producto) INTO prods FROM unibite.productos;
IF cardinality(prods) IS DISTINCT FROM 4 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
SELECT nombre_producto,estado_producto INTO STRICT nombre,anterior FROM unibite.productos WHERE id_producto=prods[1];
IF anterior IS NOT TRUE THEN RAISE EXCEPTION 'El producto debe estar activo'; END IF;
BEGIN
UPDATE unibite.productos SET estado_producto=false WHERE id_producto=prods[1];
    RAISE SQLSTATE 'UB001';
EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'El producto tiene operaciones pendientes' THEN RAISE; END IF;
    rechazo:=true; mensaje_error:=SQLERRM;
WHEN SQLSTATE 'UB001' THEN
    mensaje_error:='Cambio permitido indebidamente; revertido';
END;
SELECT estado_producto INTO STRICT posterior FROM unibite.productos WHERE id_producto=prods[1];
INSERT INTO pg_temp.evidencia_cp38 VALUES (prods[1],nombre,anterior,false,posterior,rechazo,mensaje_error);
END $$;
COMMIT;
SELECT * FROM pg_temp.evidencia_cp38;

-- CP-39. trg_auditar_producto
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp39 (id_producto bigint,producto text,id_auditoria bigint,accion text,precio_anterior numeric,precio_nuevo numeric,precio_restaurado numeric,cambios_revertidos boolean) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp39;
DO $$
DECLARE
prods bigint[]; nombre text; precio_original numeric; ultimo_id bigint; nuevo_id bigint; accion_registrada text; anterior numeric; nuevo numeric; restaurado numeric;
BEGIN
SELECT array_agg(id_producto ORDER BY id_producto) INTO prods FROM unibite.productos;
IF cardinality(prods) IS DISTINCT FROM 4 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
SELECT nombre_producto,precio_producto INTO STRICT nombre,precio_original FROM unibite.productos WHERE id_producto=prods[1];
SELECT COALESCE(max(id_auditoria),0) INTO ultimo_id FROM unibite.auditoria;
BEGIN
UPDATE unibite.productos SET precio_producto=1.75 WHERE id_producto=prods[1];
SELECT a.id_auditoria,t.codigo_tipo_accion_auditoria,(a.datos_anteriores_auditoria->>'precio_producto')::numeric,(a.datos_nuevos_auditoria->>'precio_producto')::numeric INTO nuevo_id,accion_registrada,anterior,nuevo FROM unibite.auditoria a JOIN unibite.tipos_accion_auditoria t USING(id_tipo_accion_auditoria) WHERE a.tabla_auditoria='productos' AND a.registro_auditoria=jsonb_build_object('id_producto',prods[1]) AND a.id_auditoria>ultimo_id ORDER BY a.id_auditoria DESC LIMIT 1;
    RAISE SQLSTATE 'UB001';
EXCEPTION WHEN SQLSTATE 'UB001' THEN NULL; -- Reversión de la subtransacción.
END;
SELECT precio_producto INTO STRICT restaurado FROM unibite.productos WHERE id_producto=prods[1];
INSERT INTO pg_temp.evidencia_cp39 VALUES(prods[1],nombre,nuevo_id,accion_registrada,anterior,nuevo,restaurado,restaurado=precio_original AND NOT EXISTS(SELECT 1 FROM unibite.auditoria a WHERE a.tabla_auditoria='productos' AND a.registro_auditoria=jsonb_build_object('id_producto',prods[1]) AND a.id_auditoria>ultimo_id));
END $$;
COMMIT;
SELECT * FROM pg_temp.evidencia_cp39;

-- CP-40. trg_auditar_pedido
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp40 (id_pedido bigint,id_auditoria bigint,accion text,estado_anterior text,estado_nuevo text,estado_restaurado text,cambios_revertidos boolean) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp40;
DO $$
DECLARE
peds bigint[]; id_rechazado bigint; estado_original text; ultimo_id bigint; nuevo_id bigint; accion_registrada text; anterior text; nuevo text; restaurado text;
BEGIN
SELECT array_agg(id_pedido ORDER BY id_pedido) INTO peds FROM unibite.pedidos;
IF cardinality(peds) IS DISTINCT FROM 10 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
SELECT e.nombre_estado_pedido INTO STRICT estado_original FROM unibite.pedidos p JOIN unibite.estados_pedido e USING(id_estado_pedido) WHERE p.id_pedido=peds[1];
IF estado_original <> 'Pendiente' THEN RAISE EXCEPTION 'El pedido debe estar pendiente'; END IF;
SELECT id_estado_pedido INTO STRICT id_rechazado FROM unibite.estados_pedido WHERE nombre_estado_pedido='Rechazado';
SELECT COALESCE(max(id_auditoria),0) INTO ultimo_id FROM unibite.auditoria;
BEGIN
UPDATE unibite.pedidos SET id_estado_pedido=id_rechazado WHERE id_pedido=peds[1];
SELECT a.id_auditoria,t.codigo_tipo_accion_auditoria,ea.nombre_estado_pedido,en.nombre_estado_pedido INTO nuevo_id,accion_registrada,anterior,nuevo FROM unibite.auditoria a JOIN unibite.tipos_accion_auditoria t USING(id_tipo_accion_auditoria) LEFT JOIN unibite.estados_pedido ea ON ea.id_estado_pedido=(a.datos_anteriores_auditoria->>'id_estado_pedido')::bigint LEFT JOIN unibite.estados_pedido en ON en.id_estado_pedido=(a.datos_nuevos_auditoria->>'id_estado_pedido')::bigint WHERE a.tabla_auditoria='pedidos' AND a.registro_auditoria=jsonb_build_object('id_pedido',peds[1]) AND a.id_auditoria>ultimo_id ORDER BY a.id_auditoria DESC LIMIT 1;
    RAISE SQLSTATE 'UB001';
EXCEPTION WHEN SQLSTATE 'UB001' THEN NULL; -- Reversión de la subtransacción.
END;
SELECT e.nombre_estado_pedido INTO STRICT restaurado FROM unibite.pedidos p JOIN unibite.estados_pedido e USING(id_estado_pedido) WHERE p.id_pedido=peds[1];
INSERT INTO pg_temp.evidencia_cp40 VALUES(peds[1],nuevo_id,accion_registrada,anterior,nuevo,restaurado,restaurado=estado_original AND NOT EXISTS(SELECT 1 FROM unibite.auditoria a WHERE a.tabla_auditoria='pedidos' AND a.registro_auditoria=jsonb_build_object('id_pedido',peds[1]) AND a.id_auditoria>ultimo_id));
END $$;
COMMIT;
SELECT * FROM pg_temp.evidencia_cp40;


-- ========================================================================
-- 03_Cursores
-- ========================================================================
-- CP-21. cur_contar_usuario_tipo_persona
SELECT id_tipo_persona,nombre_tipo_persona AS tipo_persona,4 AS esperado,unibite.cur_contar_usuario_tipo_persona(id_tipo_persona) AS obtenido FROM unibite.tipos_persona WHERE nombre_tipo_persona='Estudiante';

-- CP-22. cur_contar_usuario_rol
SELECT id_rol,nombre_rol AS rol,6 AS esperado,unibite.cur_contar_usuario_rol(id_rol) AS obtenido FROM unibite.roles WHERE nombre_rol='Comprador';

-- CP-23. cur_solicitudes_negocio_pendientes
SELECT id_solicitud_negocio,id_negocio,nombre_negocio,id_solicitante,estado_solicitud_negocio AS estado,1 AS esperado,count(*) OVER () AS obtenido FROM unibite.cur_solicitudes_negocio_pendientes() ORDER BY fecha_envio_solicitud_negocio,id_solicitud_negocio;

-- CP-24. cur_negocios_estado
SELECT id_estado_negocio,nombre_estado_negocio AS estado,2 AS esperado,unibite.cur_negocios_estado(id_estado_negocio) AS obtenido FROM unibite.estados_negocio WHERE nombre_estado_negocio='Aprobado';

-- CP-25. cur_productos_por_categoria
SELECT id_categoria,nombre_categoria AS categoria,2 AS esperado,unibite.cur_productos_por_categoria(id_categoria) AS obtenido FROM unibite.categorias WHERE nombre_categoria='Bebidas';

-- CP-26. cur_productos_por_negocio
WITH n AS (SELECT *, row_number() OVER (ORDER BY id_negocio) AS posicion, count(*) OVER () AS total FROM unibite.negocios)
SELECT c.id_negocio,c.nombre_negocio,c.id_producto,c.nombre_producto,c.precio_producto,2 AS esperado,count(*) OVER () AS obtenido FROM n CROSS JOIN LATERAL unibite.cur_productos_por_negocio(n.id_negocio) c WHERE n.total=3 AND n.posicion=1 ORDER BY c.id_producto;

-- CP-27. cur_publicaciones_vencidas
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp27 (id_publicacion bigint,titulo text,estado text,limite_resolucion timestamptz,fecha_evaluacion timestamptz,vencida boolean,esperado bigint,obtenido bigint) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp27;
DO $$
DECLARE
pubs bigint[]; resultados jsonb;
BEGIN
SELECT array_agg(id_publicacion ORDER BY id_publicacion) INTO pubs FROM unibite.publicaciones;
IF cardinality(pubs) IS DISTINCT FROM 5 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
BEGIN
UPDATE unibite.publicaciones SET
    fecha_limite_solicitud_publicacion = now() + interval '1 day',
    fecha_limite_resolucion_publicacion = now() + interval '25 hours',
    fecha_entrega_publicacion = now() + interval '27 hours',
    fecha_limite_retiro_publicacion = now() + interval '28 hours'
WHERE id_publicacion = ANY(pubs[1:4]);
UPDATE unibite.publicaciones SET
    fecha_limite_solicitud_publicacion = now() - interval '4 hours',
    fecha_limite_resolucion_publicacion = now() - interval '3 hours',
    fecha_entrega_publicacion = now() - interval '2 hours',
    fecha_limite_retiro_publicacion = now() - interval '1 hour'
WHERE id_publicacion = pubs[1];
SELECT jsonb_agg(to_jsonb(c)) INTO resultados FROM unibite.cur_publicaciones_vencidas() c;
    RAISE SQLSTATE 'UB001';
EXCEPTION WHEN SQLSTATE 'UB001' THEN NULL; -- Reversión de la subtransacción.
END;
INSERT INTO pg_temp.evidencia_cp27 SELECT v.id_publicacion,v.titulo_publicacion,v.estado_publicacion,v.fecha_limite_resolucion_publicacion,now(),v.fecha_limite_resolucion_publicacion<=now(),1,count(*) OVER () FROM jsonb_to_recordset(resultados) AS v (id_publicacion bigint,titulo_publicacion text,estado_publicacion text,fecha_limite_resolucion_publicacion timestamptz);
END $$;
COMMIT;
SELECT * FROM pg_temp.evidencia_cp27;

-- CP-28. cur_pedidos_entregados
WITH n AS (SELECT *, row_number() OVER (ORDER BY id_negocio) AS posicion, count(*) OVER () AS total FROM unibite.negocios)
SELECT n.id_negocio,n.nombre_negocio,1 AS pedidos_esperados,c.cantidad_pedidos AS pedidos_obtenidos,4.00 AS ventas_esperadas,c.total_ventas AS ventas_obtenidas FROM n CROSS JOIN LATERAL unibite.cur_pedidos_entregados(n.id_negocio) c WHERE n.total=3 AND n.posicion=1;

-- CP-29. cur_pedidos_no_resueltos
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp29 (id_pedido bigint,id_publicacion bigint,estado text,limite_resolucion timestamptz,vencido boolean,esperado bigint,obtenido bigint) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp29;
DO $$
DECLARE
pubs bigint[]; resultados jsonb;
BEGIN
SELECT array_agg(id_publicacion ORDER BY id_publicacion) INTO pubs FROM unibite.publicaciones;
IF cardinality(pubs) IS DISTINCT FROM 5 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
BEGIN
UPDATE unibite.publicaciones SET
    fecha_limite_solicitud_publicacion = now() + interval '1 day',
    fecha_limite_resolucion_publicacion = now() + interval '25 hours',
    fecha_entrega_publicacion = now() + interval '27 hours',
    fecha_limite_retiro_publicacion = now() + interval '28 hours'
WHERE id_publicacion = ANY(pubs[1:4]);
UPDATE unibite.publicaciones SET
    fecha_limite_solicitud_publicacion = now() - interval '4 hours',
    fecha_limite_resolucion_publicacion = now() - interval '3 hours',
    fecha_entrega_publicacion = now() - interval '2 hours',
    fecha_limite_retiro_publicacion = now() - interval '1 hour'
WHERE id_publicacion = pubs[1];
SELECT jsonb_agg(jsonb_build_object('id_pedido',c.id_pedido,'id_publicacion',c.id_publicacion,'estado',e.nombre_estado_pedido,'limite_resolucion',p.fecha_limite_resolucion_publicacion)) INTO resultados FROM unibite.cur_pedidos_no_resueltos() c JOIN unibite.estados_pedido e USING(id_estado_pedido) JOIN unibite.publicaciones p USING(id_publicacion);
    RAISE SQLSTATE 'UB001';
EXCEPTION WHEN SQLSTATE 'UB001' THEN NULL; -- Reversión de la subtransacción.
END;
INSERT INTO pg_temp.evidencia_cp29 SELECT v.id_pedido,v.id_publicacion,v.estado,v.limite_resolucion,v.limite_resolucion<=now(),2,count(*) OVER () FROM jsonb_to_recordset(resultados) AS v (id_pedido bigint,id_publicacion bigint,estado text,limite_resolucion timestamptz);
END $$;
COMMIT;
SELECT * FROM pg_temp.evidencia_cp29 ORDER BY id_pedido;

-- CP-30. cur_contrapropuestas_pendientes
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp30 (id_contrapropuesta bigint,id_pedido bigint,unidades_reservadas bigint,total_autorizado numeric,fuera_de_plazo boolean,esperado bigint,obtenido bigint) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp30;
DO $$
DECLARE
pubs bigint[]; resultados jsonb;
BEGIN
SELECT array_agg(id_publicacion ORDER BY id_publicacion) INTO pubs FROM unibite.publicaciones;
IF cardinality(pubs) IS DISTINCT FROM 5 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
BEGIN
UPDATE unibite.publicaciones SET
    fecha_limite_solicitud_publicacion = now() + interval '1 day',
    fecha_limite_resolucion_publicacion = now() + interval '25 hours',
    fecha_entrega_publicacion = now() + interval '27 hours',
    fecha_limite_retiro_publicacion = now() + interval '28 hours'
WHERE id_publicacion = ANY(pubs[1:4]);
SELECT jsonb_agg(to_jsonb(c)) INTO resultados FROM unibite.cur_contrapropuestas_pendientes() c;
    RAISE SQLSTATE 'UB001';
EXCEPTION WHEN SQLSTATE 'UB001' THEN NULL; -- Reversión de la subtransacción.
END;
INSERT INTO pg_temp.evidencia_cp30 SELECT v.id_contrapropuesta,v.id_pedido,v.unidades_reservadas,v.total_autorizado,v.fuera_de_plazo,1,count(*) OVER () FROM jsonb_to_recordset(resultados) AS v (id_contrapropuesta bigint,id_pedido bigint,unidades_reservadas bigint,total_autorizado numeric,fuera_de_plazo boolean);
END $$;
COMMIT;
SELECT * FROM pg_temp.evidencia_cp30 ORDER BY id_contrapropuesta;


-- ========================================================================
-- 04_Vistas
-- ========================================================================
-- CP-11. vw_emprendimientos_activos
SELECT id_negocio,nombre_negocio,id_usuario AS id_propietario,2 AS esperado,count(*) OVER () AS obtenido FROM unibite.vw_emprendimientos_activos ORDER BY id_negocio;

-- CP-12. vw_productos_por_categoria
SELECT id_producto,nombre_producto,nombre_categoria,precio_producto,nombre_negocio,4 AS esperado,count(*) OVER () AS obtenido FROM unibite.vw_productos_por_categoria ORDER BY id_producto;

-- CP-13. vw_publicaciones_disponibles
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp13 (id_publicacion bigint,titulo text,producto text,disponibilidad text,stock bigint,precio_desde numeric,esperado bigint,obtenido bigint) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp13;
DO $$
DECLARE
pubs bigint[]; resultados jsonb;
BEGIN
SELECT array_agg(id_publicacion ORDER BY id_publicacion) INTO pubs FROM unibite.publicaciones;
IF cardinality(pubs) IS DISTINCT FROM 5 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
BEGIN
UPDATE unibite.publicaciones SET
    fecha_limite_solicitud_publicacion = now() + interval '1 day',
    fecha_limite_resolucion_publicacion = now() + interval '25 hours',
    fecha_entrega_publicacion = now() + interval '27 hours',
    fecha_limite_retiro_publicacion = now() + interval '28 hours'
WHERE id_publicacion = ANY(pubs[1:4]);
SELECT jsonb_agg(to_jsonb(v)) INTO resultados FROM unibite.vw_publicaciones_disponibles v;
    RAISE SQLSTATE 'UB001';
EXCEPTION WHEN SQLSTATE 'UB001' THEN NULL; -- Reversión de la subtransacción.
END;
INSERT INTO pg_temp.evidencia_cp13 SELECT v.id_publicacion,v.titulo_publicacion,v.nombre_producto,v.nombre_tipo_disponibilidad,v.cantidad_disponible,v.precio_desde,4,count(*) OVER () FROM jsonb_to_recordset(resultados) AS v (id_publicacion bigint,titulo_publicacion text,nombre_producto text,nombre_tipo_disponibilidad text,cantidad_disponible bigint,precio_desde numeric);
END $$;
COMMIT;
SELECT * FROM pg_temp.evidencia_cp13 ORDER BY id_publicacion;

-- CP-14. vw_pedidos_pendientes
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp14 (id_pedido bigint,id_comprador bigint,publicacion text,fuera_de_plazo boolean,total_solicitado numeric,esperado bigint,obtenido bigint) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp14;
DO $$
DECLARE
pubs bigint[]; resultados jsonb;
BEGIN
SELECT array_agg(id_publicacion ORDER BY id_publicacion) INTO pubs FROM unibite.publicaciones;
IF cardinality(pubs) IS DISTINCT FROM 5 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
BEGIN
UPDATE unibite.publicaciones SET
    fecha_limite_solicitud_publicacion = now() + interval '1 day',
    fecha_limite_resolucion_publicacion = now() + interval '25 hours',
    fecha_entrega_publicacion = now() + interval '27 hours',
    fecha_limite_retiro_publicacion = now() + interval '28 hours'
WHERE id_publicacion = ANY(pubs[1:4]);
SELECT jsonb_agg(to_jsonb(v)) INTO resultados FROM unibite.vw_pedidos_pendientes v;
    RAISE SQLSTATE 'UB001';
EXCEPTION WHEN SQLSTATE 'UB001' THEN NULL; -- Reversión de la subtransacción.
END;
INSERT INTO pg_temp.evidencia_cp14 SELECT v.id_pedido,v.id_comprador,v.titulo_publicacion,v.fuera_de_plazo,v.total_solicitado,1,count(*) OVER () FROM jsonb_to_recordset(resultados) AS v (id_pedido bigint,id_comprador bigint,titulo_publicacion text,fuera_de_plazo boolean,total_solicitado numeric);
END $$;
COMMIT;
SELECT * FROM pg_temp.evidencia_cp14 ORDER BY id_pedido;

-- CP-15. vw_pedidos_confirmados
SELECT id_pedido,id_comprador,titulo_publicacion AS publicacion,nombre_modalidad_pago AS modalidad_pago,pagado_pedido AS pagado,total_pedido,2 AS esperado,count(*) OVER () AS obtenido FROM unibite.vw_pedidos_confirmados ORDER BY id_pedido;

-- CP-16. vw_pedidos_entregados
SELECT id_pedido,nombre_negocio,nombre_producto,fecha_entrega,pagado_pedido AS pagado,total_pedido,1 AS esperado,count(*) OVER () AS obtenido FROM unibite.vw_pedidos_entregados ORDER BY id_pedido;

-- CP-17. vw_contrapropuestas_pendientes
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp17 (id_contrapropuesta bigint,id_pedido bigint,id_comprador bigint,unidades_reservadas bigint,total_autorizado numeric,fuera_de_plazo boolean,esperado bigint,obtenido bigint) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp17;
DO $$
DECLARE
pubs bigint[]; resultados jsonb;
BEGIN
SELECT array_agg(id_publicacion ORDER BY id_publicacion) INTO pubs FROM unibite.publicaciones;
IF cardinality(pubs) IS DISTINCT FROM 5 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
BEGIN
UPDATE unibite.publicaciones SET
    fecha_limite_solicitud_publicacion = now() + interval '1 day',
    fecha_limite_resolucion_publicacion = now() + interval '25 hours',
    fecha_entrega_publicacion = now() + interval '27 hours',
    fecha_limite_retiro_publicacion = now() + interval '28 hours'
WHERE id_publicacion = ANY(pubs[1:4]);
SELECT jsonb_agg(to_jsonb(v)) INTO resultados FROM unibite.vw_contrapropuestas_pendientes v;
    RAISE SQLSTATE 'UB001';
EXCEPTION WHEN SQLSTATE 'UB001' THEN NULL; -- Reversión de la subtransacción.
END;
INSERT INTO pg_temp.evidencia_cp17 SELECT v.id_contrapropuesta,v.id_pedido,v.id_comprador,v.unidades_reservadas,v.total_autorizado,v.fuera_de_plazo,1,count(*) OVER () FROM jsonb_to_recordset(resultados) AS v (id_contrapropuesta bigint,id_pedido bigint,id_comprador bigint,unidades_reservadas bigint,total_autorizado numeric,fuera_de_plazo boolean);
END $$;
COMMIT;
SELECT * FROM pg_temp.evidencia_cp17 ORDER BY id_contrapropuesta;

-- CP-18. vw_solicitudes_negocio_pendientes
SELECT id_solicitud_negocio,id_negocio,nombre_negocio,id_solicitante,estado_solicitud_negocio AS estado,1 AS esperado,count(*) OVER () AS obtenido FROM unibite.vw_solicitudes_negocio_pendientes ORDER BY id_solicitud_negocio;

-- CP-19. vw_notificaciones_pendientes
SELECT id_notificacion,id_usuario,id_pedido,titulo_notificacion AS titulo,mensaje_notificacion AS mensaje,5 AS esperado,count(*) OVER () AS obtenido FROM unibite.vw_notificaciones_pendientes ORDER BY id_notificacion;

-- CP-20. vw_auditoria_general
SELECT id_auditoria,codigo_tipo_accion_auditoria AS accion,tabla_auditoria AS tabla,registro_auditoria AS registro,descripcion_auditoria AS descripcion,origen_auditoria AS origen,1 AS esperado,count(*) OVER () AS obtenido FROM unibite.vw_auditoria_general ORDER BY id_auditoria;


-- ========================================================================
-- 05_Procedimientos
-- ========================================================================
-- CP-41. sp_confirmar_pedido
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp41 (fase integer,momento text,id_pedido bigint,estado text,unidades_solicitadas bigint,unidades_confirmadas bigint,stock bigint,credenciales boolean,hashes_correctos boolean) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp41;
DO $$
DECLARE
pubs bigint[]; peds bigint[]; i integer;  vendedor bigint; publicacion bigint; estado_actual text; solicitadas bigint; confirmadas bigint; stock_actual bigint; credencial boolean; hashes_validos boolean; h1 text:=repeat('a',64); h2 text:=repeat('b',64);
BEGIN
SELECT array_agg(id_publicacion ORDER BY id_publicacion) INTO pubs FROM unibite.publicaciones;
SELECT array_agg(id_pedido ORDER BY id_pedido) INTO peds FROM unibite.pedidos;

IF cardinality(pubs) IS DISTINCT FROM 5 OR cardinality(peds) IS DISTINCT FROM 10 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
SELECT n.id_usuario,p.id_publicacion INTO STRICT vendedor,publicacion FROM unibite.pedidos p JOIN unibite.publicaciones pu USING(id_publicacion) JOIN unibite.productos pr USING(id_producto) JOIN unibite.negocios n USING(id_negocio) WHERE p.id_pedido=peds[1];
FOR i IN 1..3 LOOP
    BEGIN
        IF i=2 THEN
            UPDATE unibite.publicaciones SET
    fecha_limite_solicitud_publicacion = now() + interval '1 day',
    fecha_limite_resolucion_publicacion = now() + interval '25 hours',
    fecha_entrega_publicacion = now() + interval '27 hours',
    fecha_limite_retiro_publicacion = now() + interval '28 hours'
WHERE id_publicacion = ANY(pubs[1:4]);
            CALL unibite.sp_confirmar_pedido(peds[1],vendedor,h1,h2);
        END IF;
        SELECT e.nombre_estado_pedido INTO STRICT estado_actual FROM unibite.pedidos p JOIN unibite.estados_pedido e USING(id_estado_pedido) WHERE p.id_pedido=peds[1];
SELECT COALESCE(sum(cantidad_solicitada_detalle_pedido),0),COALESCE(sum(cantidad_confirmada_detalle_pedido),0) INTO solicitadas,confirmadas FROM unibite.detalle_pedido WHERE id_pedido=peds[1];
stock_actual:=unibite.fn_calcular_stock_disponible(publicacion);
SELECT EXISTS(SELECT 1 FROM unibite.confirmaciones_entrega WHERE id_pedido=peds[1]),EXISTS(SELECT 1 FROM unibite.confirmaciones_entrega WHERE id_pedido=peds[1] AND hash_codigo_confirmacion_entrega=h1 AND hash_token_qr_confirmacion_entrega=h2) INTO credencial,hashes_validos;
        IF i=2 THEN RAISE SQLSTATE 'UB001'; END IF;
    EXCEPTION WHEN SQLSTATE 'UB001' THEN NULL; -- Revierte todos los cambios del procedimiento.
    END;
    INSERT INTO pg_temp.evidencia_cp41 VALUES(i,CASE i WHEN 1 THEN 'Antes' WHEN 2 THEN 'Despues' ELSE 'Restaurado' END,peds[1],estado_actual,solicitadas,confirmadas,stock_actual,credencial,hashes_validos);
END LOOP;
END $$;
COMMIT;
SELECT momento,id_pedido,estado,unidades_solicitadas,unidades_confirmadas,stock,credenciales,hashes_correctos FROM pg_temp.evidencia_cp41 ORDER BY fase;

-- CP-42. sp_enviar_contrapropuesta
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp42 (fase integer,momento text,id_pedido bigint,estado_pedido text,contrapropuestas bigint,estado_contrapropuesta text,unidades_reservadas bigint,stock bigint) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp42;
DO $$
DECLARE
pubs bigint[]; peds bigint[]; i integer;  vendedor bigint; publicacion bigint; detalle bigint; estado_actual text; cantidad_propuestas bigint; estado_propuesta text; reservadas bigint; stock_actual bigint;
BEGIN
SELECT array_agg(id_publicacion ORDER BY id_publicacion) INTO pubs FROM unibite.publicaciones;
SELECT array_agg(id_pedido ORDER BY id_pedido) INTO peds FROM unibite.pedidos;

IF cardinality(pubs) IS DISTINCT FROM 5 OR cardinality(peds) IS DISTINCT FROM 10 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
SELECT n.id_usuario,p.id_publicacion INTO STRICT vendedor,publicacion FROM unibite.pedidos p JOIN unibite.publicaciones pu USING(id_publicacion) JOIN unibite.productos pr USING(id_producto) JOIN unibite.negocios n USING(id_negocio) WHERE p.id_pedido=peds[1];
SELECT id_detalle_publicacion INTO STRICT detalle FROM unibite.detalle_pedido WHERE id_pedido=peds[1];
FOR i IN 1..3 LOOP
    BEGIN
        IF i=2 THEN
            UPDATE unibite.publicaciones SET
    fecha_limite_solicitud_publicacion = now() + interval '1 day',
    fecha_limite_resolucion_publicacion = now() + interval '25 hours',
    fecha_entrega_publicacion = now() + interval '27 hours',
    fecha_limite_retiro_publicacion = now() + interval '28 hours'
WHERE id_publicacion = ANY(pubs[1:4]);
            CALL unibite.sp_enviar_contrapropuesta(peds[1],vendedor,jsonb_build_object(detalle::text,3),'Prueba');
        END IF;
        SELECT e.nombre_estado_pedido INTO STRICT estado_actual FROM unibite.pedidos p JOIN unibite.estados_pedido e USING(id_estado_pedido) WHERE p.id_pedido=peds[1];
SELECT count(DISTINCT c.id_contrapropuesta),max(c.estado_contrapropuesta),COALESCE(sum(d.cantidad_autorizada_detalle_contrapropuesta) FILTER(WHERE c.estado_contrapropuesta='pendiente'),0) INTO cantidad_propuestas,estado_propuesta,reservadas FROM unibite.contrapropuestas c LEFT JOIN unibite.detalle_contrapropuesta d USING(id_contrapropuesta) WHERE c.id_pedido=peds[1];
stock_actual:=unibite.fn_calcular_stock_disponible(publicacion);
        IF i=2 THEN RAISE SQLSTATE 'UB001'; END IF;
    EXCEPTION WHEN SQLSTATE 'UB001' THEN NULL; -- Revierte todos los cambios del procedimiento.
    END;
    INSERT INTO pg_temp.evidencia_cp42 VALUES(i,CASE i WHEN 1 THEN 'Antes' WHEN 2 THEN 'Despues' ELSE 'Restaurado' END,peds[1],estado_actual,cantidad_propuestas,estado_propuesta,reservadas,stock_actual);
END LOOP;
END $$;
COMMIT;
SELECT momento,id_pedido,estado_pedido,contrapropuestas,estado_contrapropuesta,unidades_reservadas,stock FROM pg_temp.evidencia_cp42 ORDER BY fase;

-- CP-43. sp_responder_contrapropuesta
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp43 (fase integer,momento text,id_pedido bigint,estado_pedido text,estado_contrapropuesta text,unidades_reservadas bigint,unidades_confirmadas bigint,total_pedido numeric,stock bigint) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp43;
DO $$
DECLARE
pubs bigint[]; peds bigint[]; i integer; dets bigint[]; comprador bigint; publicacion bigint; estado_actual text; estado_propuesta text; reservadas bigint; confirmadas bigint; total_actual numeric; stock_actual bigint; h1 text:=repeat('a',64); h2 text:=repeat('b',64);
BEGIN
SELECT array_agg(id_publicacion ORDER BY id_publicacion) INTO pubs FROM unibite.publicaciones;
SELECT array_agg(id_pedido ORDER BY id_pedido) INTO peds FROM unibite.pedidos;
SELECT array_agg(id_detalle_publicacion ORDER BY id_detalle_publicacion) INTO dets FROM unibite.detalle_publicacion;
IF cardinality(pubs) IS DISTINCT FROM 5 OR cardinality(peds) IS DISTINCT FROM 10 OR cardinality(dets) IS DISTINCT FROM 9 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
SELECT id_usuario,id_publicacion INTO STRICT comprador,publicacion FROM unibite.pedidos WHERE id_pedido=peds[2];
FOR i IN 1..3 LOOP
    BEGIN
        IF i=2 THEN
            UPDATE unibite.publicaciones SET
    fecha_limite_solicitud_publicacion = now() + interval '1 day',
    fecha_limite_resolucion_publicacion = now() + interval '25 hours',
    fecha_entrega_publicacion = now() + interval '27 hours',
    fecha_limite_retiro_publicacion = now() + interval '28 hours'
WHERE id_publicacion = ANY(pubs[1:4]);
            CALL unibite.sp_responder_contrapropuesta(peds[2],comprador,jsonb_build_object(dets[2]::text,2,dets[3]::text,1),h1,h2,'Aceptada');
        END IF;
        SELECT e.nombre_estado_pedido INTO STRICT estado_actual FROM unibite.pedidos p JOIN unibite.estados_pedido e USING(id_estado_pedido) WHERE p.id_pedido=peds[2];
SELECT max(c.estado_contrapropuesta),COALESCE(sum(d.cantidad_autorizada_detalle_contrapropuesta) FILTER(WHERE c.estado_contrapropuesta='pendiente'),0) INTO estado_propuesta,reservadas FROM unibite.contrapropuestas c JOIN unibite.detalle_contrapropuesta d USING(id_contrapropuesta) WHERE c.id_pedido=peds[2];
SELECT COALESCE(sum(cantidad_confirmada_detalle_pedido),0) INTO confirmadas FROM unibite.detalle_pedido WHERE id_pedido=peds[2];
total_actual:=unibite.fn_calcular_total_pedido(peds[2]);
stock_actual:=unibite.fn_calcular_stock_disponible(publicacion);
        IF i=2 THEN RAISE SQLSTATE 'UB001'; END IF;
    EXCEPTION WHEN SQLSTATE 'UB001' THEN NULL; -- Revierte todos los cambios del procedimiento.
    END;
    INSERT INTO pg_temp.evidencia_cp43 VALUES(i,CASE i WHEN 1 THEN 'Antes' WHEN 2 THEN 'Despues' ELSE 'Restaurado' END,peds[2],estado_actual,estado_propuesta,reservadas,confirmadas,total_actual,stock_actual);
END LOOP;
END $$;
COMMIT;
SELECT momento,id_pedido,estado_pedido,estado_contrapropuesta,unidades_reservadas,unidades_confirmadas,total_pedido,stock FROM pg_temp.evidencia_cp43 ORDER BY fase;

-- CP-44. sp_solicitar_cancelacion
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp44 (fase integer,momento text,id_pedido bigint,estado text,unidades_confirmadas bigint,liberar_unidades boolean,stock bigint) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp44;
DO $$
DECLARE
pubs bigint[]; peds bigint[]; i integer;  comprador bigint; publicacion bigint; estado_actual text; confirmadas bigint; liberar boolean; stock_actual bigint;
BEGIN
SELECT array_agg(id_publicacion ORDER BY id_publicacion) INTO pubs FROM unibite.publicaciones;
SELECT array_agg(id_pedido ORDER BY id_pedido) INTO peds FROM unibite.pedidos;

IF cardinality(pubs) IS DISTINCT FROM 5 OR cardinality(peds) IS DISTINCT FROM 10 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
SELECT id_usuario,id_publicacion INTO STRICT comprador,publicacion FROM unibite.pedidos WHERE id_pedido=peds[10];
FOR i IN 1..3 LOOP
    BEGIN
        IF i=2 THEN
            UPDATE unibite.publicaciones SET
    fecha_limite_solicitud_publicacion = now() + interval '1 day',
    fecha_limite_resolucion_publicacion = now() + interval '25 hours',
    fecha_entrega_publicacion = now() + interval '27 hours',
    fecha_limite_retiro_publicacion = now() + interval '28 hours'
WHERE id_publicacion = ANY(pubs[1:4]);
            CALL unibite.sp_solicitar_cancelacion(peds[10],comprador);
        END IF;
        SELECT e.nombre_estado_pedido,p.liberar_unidades_pedido INTO STRICT estado_actual,liberar FROM unibite.pedidos p JOIN unibite.estados_pedido e USING(id_estado_pedido) WHERE p.id_pedido=peds[10];
SELECT COALESCE(sum(cantidad_confirmada_detalle_pedido),0) INTO confirmadas FROM unibite.detalle_pedido WHERE id_pedido=peds[10];
stock_actual:=unibite.fn_calcular_stock_disponible(publicacion);
        IF i=2 THEN RAISE SQLSTATE 'UB001'; END IF;
    EXCEPTION WHEN SQLSTATE 'UB001' THEN NULL; -- Revierte todos los cambios del procedimiento.
    END;
    INSERT INTO pg_temp.evidencia_cp44 VALUES(i,CASE i WHEN 1 THEN 'Antes' WHEN 2 THEN 'Despues' ELSE 'Restaurado' END,peds[10],estado_actual,confirmadas,liberar,stock_actual);
END LOOP;
END $$;
COMMIT;
SELECT momento,id_pedido,estado,unidades_confirmadas,liberar_unidades,stock FROM pg_temp.evidencia_cp44 ORDER BY fase;

-- CP-45. sp_resolver_cancelacion
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp45 (fase integer,momento text,id_pedido bigint,estado text,unidades_confirmadas bigint,liberar_unidades boolean,stock bigint) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp45;
DO $$
DECLARE
pubs bigint[]; peds bigint[]; i integer;  vendedor bigint; publicacion bigint; estado_actual text; confirmadas bigint; liberar boolean; stock_actual bigint;
BEGIN
SELECT array_agg(id_publicacion ORDER BY id_publicacion) INTO pubs FROM unibite.publicaciones;
SELECT array_agg(id_pedido ORDER BY id_pedido) INTO peds FROM unibite.pedidos;

IF cardinality(pubs) IS DISTINCT FROM 5 OR cardinality(peds) IS DISTINCT FROM 10 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
SELECT n.id_usuario,p.id_publicacion INTO STRICT vendedor,publicacion FROM unibite.pedidos p JOIN unibite.publicaciones pu USING(id_publicacion) JOIN unibite.productos pr USING(id_producto) JOIN unibite.negocios n USING(id_negocio) WHERE p.id_pedido=peds[4];
FOR i IN 1..3 LOOP
    BEGIN
        IF i=2 THEN
            UPDATE unibite.publicaciones SET
    fecha_limite_solicitud_publicacion = now() + interval '1 day',
    fecha_limite_resolucion_publicacion = now() + interval '25 hours',
    fecha_entrega_publicacion = now() + interval '27 hours',
    fecha_limite_retiro_publicacion = now() + interval '28 hours'
WHERE id_publicacion = ANY(pubs[1:4]);
            CALL unibite.sp_resolver_cancelacion(peds[4],vendedor,true,true);
        END IF;
        SELECT e.nombre_estado_pedido,p.liberar_unidades_pedido INTO STRICT estado_actual,liberar FROM unibite.pedidos p JOIN unibite.estados_pedido e USING(id_estado_pedido) WHERE p.id_pedido=peds[4];
SELECT COALESCE(sum(cantidad_confirmada_detalle_pedido),0) INTO confirmadas FROM unibite.detalle_pedido WHERE id_pedido=peds[4];
stock_actual:=unibite.fn_calcular_stock_disponible(publicacion);
        IF i=2 THEN RAISE SQLSTATE 'UB001'; END IF;
    EXCEPTION WHEN SQLSTATE 'UB001' THEN NULL; -- Revierte todos los cambios del procedimiento.
    END;
    INSERT INTO pg_temp.evidencia_cp45 VALUES(i,CASE i WHEN 1 THEN 'Antes' WHEN 2 THEN 'Despues' ELSE 'Restaurado' END,peds[4],estado_actual,confirmadas,liberar,stock_actual);
END LOOP;
END $$;
COMMIT;
SELECT momento,id_pedido,estado,unidades_confirmadas,liberar_unidades,stock FROM pg_temp.evidencia_cp45 ORDER BY fase;

-- CP-46. sp_expirar_pedido
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp46 (fase integer,momento text,id_pedido bigint,estado_pedido text,estado_contrapropuesta text,unidades_reservadas bigint,stock bigint) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp46;
DO $$
DECLARE
pubs bigint[]; peds bigint[]; i integer;  publicacion bigint; estado_actual text; estado_propuesta text; reservadas bigint; stock_actual bigint;
BEGIN
SELECT array_agg(id_publicacion ORDER BY id_publicacion) INTO pubs FROM unibite.publicaciones;
SELECT array_agg(id_pedido ORDER BY id_pedido) INTO peds FROM unibite.pedidos;

IF cardinality(pubs) IS DISTINCT FROM 5 OR cardinality(peds) IS DISTINCT FROM 10 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
SELECT id_publicacion INTO STRICT publicacion FROM unibite.pedidos WHERE id_pedido=peds[2];
FOR i IN 1..3 LOOP
    BEGIN
        IF i=2 THEN
            UPDATE unibite.publicaciones SET
    fecha_limite_solicitud_publicacion = now() + interval '1 day',
    fecha_limite_resolucion_publicacion = now() + interval '25 hours',
    fecha_entrega_publicacion = now() + interval '27 hours',
    fecha_limite_retiro_publicacion = now() + interval '28 hours'
WHERE id_publicacion = ANY(pubs[1:4]);
            UPDATE unibite.publicaciones SET
    fecha_limite_solicitud_publicacion = now() - interval '4 hours',
    fecha_limite_resolucion_publicacion = now() - interval '3 hours',
    fecha_entrega_publicacion = now() - interval '2 hours',
    fecha_limite_retiro_publicacion = now() - interval '1 hour'
WHERE id_publicacion = publicacion;
CALL unibite.sp_expirar_pedido(peds[2]);
        END IF;
        SELECT e.nombre_estado_pedido INTO STRICT estado_actual FROM unibite.pedidos p JOIN unibite.estados_pedido e USING(id_estado_pedido) WHERE p.id_pedido=peds[2];
SELECT max(c.estado_contrapropuesta),COALESCE(sum(d.cantidad_autorizada_detalle_contrapropuesta) FILTER(WHERE c.estado_contrapropuesta='pendiente'),0) INTO estado_propuesta,reservadas FROM unibite.contrapropuestas c JOIN unibite.detalle_contrapropuesta d USING(id_contrapropuesta) WHERE c.id_pedido=peds[2];
stock_actual:=unibite.fn_calcular_stock_disponible(publicacion);
        IF i=2 THEN RAISE SQLSTATE 'UB001'; END IF;
    EXCEPTION WHEN SQLSTATE 'UB001' THEN NULL; -- Revierte todos los cambios del procedimiento.
    END;
    INSERT INTO pg_temp.evidencia_cp46 VALUES(i,CASE i WHEN 1 THEN 'Antes' WHEN 2 THEN 'Despues' ELSE 'Restaurado' END,peds[2],estado_actual,estado_propuesta,reservadas,stock_actual);
END LOOP;
END $$;
COMMIT;
SELECT momento,id_pedido,estado_pedido,estado_contrapropuesta,unidades_reservadas,stock FROM pg_temp.evidencia_cp46 ORDER BY fase;

-- CP-47. sp_confirmar_pago
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp47 (fase integer,momento text,id_pedido bigint,estado text,modalidad_pago text,pagado boolean,fecha_pago timestamptz,total_pedido numeric) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp47;
DO $$
DECLARE
pubs bigint[]; peds bigint[]; i integer;  vendedor bigint; modalidad bigint; estado_actual text; modalidad_actual text; fecha_pago_actual timestamptz; total_actual numeric;
BEGIN
SELECT array_agg(id_publicacion ORDER BY id_publicacion) INTO pubs FROM unibite.publicaciones;
SELECT array_agg(id_pedido ORDER BY id_pedido) INTO peds FROM unibite.pedidos;

IF cardinality(pubs) IS DISTINCT FROM 5 OR cardinality(peds) IS DISTINCT FROM 10 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
SELECT n.id_usuario INTO STRICT vendedor FROM unibite.pedidos p JOIN unibite.publicaciones pu USING(id_publicacion) JOIN unibite.productos pr USING(id_producto) JOIN unibite.negocios n USING(id_negocio) WHERE p.id_pedido=peds[10];
SELECT id_modalidad_pago INTO STRICT modalidad FROM unibite.modalidades_pago WHERE nombre_modalidad_pago='Efectivo';
FOR i IN 1..3 LOOP
    BEGIN
        IF i=2 THEN
            UPDATE unibite.publicaciones SET
    fecha_limite_solicitud_publicacion = now() + interval '1 day',
    fecha_limite_resolucion_publicacion = now() + interval '25 hours',
    fecha_entrega_publicacion = now() + interval '27 hours',
    fecha_limite_retiro_publicacion = now() + interval '28 hours'
WHERE id_publicacion = ANY(pubs[1:4]);
            CALL unibite.sp_confirmar_pago(peds[10],vendedor,modalidad);
        END IF;
        SELECT e.nombre_estado_pedido,m.nombre_modalidad_pago,p.fecha_pago_pedido INTO STRICT estado_actual,modalidad_actual,fecha_pago_actual FROM unibite.pedidos p JOIN unibite.estados_pedido e USING(id_estado_pedido) JOIN unibite.modalidades_pago m USING(id_modalidad_pago) WHERE p.id_pedido=peds[10];
total_actual:=unibite.fn_calcular_total_pedido(peds[10]);
        IF i=2 THEN RAISE SQLSTATE 'UB001'; END IF;
    EXCEPTION WHEN SQLSTATE 'UB001' THEN NULL; -- Revierte todos los cambios del procedimiento.
    END;
    INSERT INTO pg_temp.evidencia_cp47 VALUES(i,CASE i WHEN 1 THEN 'Antes' WHEN 2 THEN 'Despues' ELSE 'Restaurado' END,peds[10],estado_actual,modalidad_actual,fecha_pago_actual IS NOT NULL,fecha_pago_actual,total_actual);
END LOOP;
END $$;
COMMIT;
SELECT momento,id_pedido,estado,modalidad_pago,pagado,fecha_pago,total_pedido FROM pg_temp.evidencia_cp47 ORDER BY fase;

-- CP-48. sp_confirmar_entrega
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp48 (fase integer,escenario text,id_pedido bigint,resultado text,intentos integer,bloqueo_activo boolean,minutos_bloqueo numeric,estado_pedido text,credencial_activa boolean,entrega_validada boolean) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp48;
DO $$
DECLARE
pubs bigint[]; peds bigint[]; vendedor bigint; v_resultado text; resultados jsonb; i integer; h1 text:=repeat('a',64); h2 text:=repeat('b',64);
BEGIN
SELECT array_agg(id_publicacion ORDER BY id_publicacion) INTO pubs FROM unibite.publicaciones;
SELECT array_agg(id_pedido ORDER BY id_pedido) INTO peds FROM unibite.pedidos;
IF cardinality(pubs) IS DISTINCT FROM 5 OR cardinality(peds) IS DISTINCT FROM 10 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
SELECT n.id_usuario INTO STRICT vendedor FROM unibite.pedidos p JOIN unibite.publicaciones pu USING(id_publicacion) JOIN unibite.productos pr USING(id_producto) JOIN unibite.negocios n USING(id_negocio) WHERE p.id_pedido=peds[3];
INSERT INTO pg_temp.evidencia_cp48 SELECT 0,'Antes',p.id_pedido,NULL,c.intentos_confirmacion_entrega,COALESCE(c.fecha_bloqueo_hasta_confirmacion_entrega>now(),false),0,e.nombre_estado_pedido,c.estado_confirmacion_entrega,c.fecha_validacion_confirmacion_entrega IS NOT NULL FROM unibite.pedidos p JOIN unibite.estados_pedido e USING(id_estado_pedido) JOIN unibite.confirmaciones_entrega c USING(id_pedido) WHERE p.id_pedido=peds[3];
BEGIN
UPDATE unibite.publicaciones SET
    fecha_limite_solicitud_publicacion = now() + interval '1 day',
    fecha_limite_resolucion_publicacion = now() + interval '25 hours',
    fecha_entrega_publicacion = now() + interval '27 hours',
    fecha_limite_retiro_publicacion = now() + interval '28 hours'
WHERE id_publicacion = ANY(pubs[1:4]);
UPDATE unibite.confirmaciones_entrega SET hash_codigo_confirmacion_entrega=h1,intentos_confirmacion_entrega=0,fecha_bloqueo_hasta_confirmacion_entrega=NULL WHERE id_pedido=peds[3];
FOR i IN 1..7 LOOP
    IF i<=5 THEN
        CALL unibite.sp_confirmar_entrega(peds[3],vendedor,'manual',h2,v_resultado);
    ELSIF i=6 THEN
        CALL unibite.sp_confirmar_entrega(peds[3],vendedor,'manual',h1,v_resultado);
    ELSE
        UPDATE unibite.confirmaciones_entrega SET fecha_bloqueo_hasta_confirmacion_entrega=now()-interval '1 second' WHERE id_pedido=peds[3];
        CALL unibite.sp_confirmar_entrega(peds[3],vendedor,'manual',h1,v_resultado);
    END IF;
    INSERT INTO pg_temp.evidencia_cp48
    SELECT i,CASE WHEN i<=5 THEN 'Intento incorrecto '||i WHEN i=6 THEN 'Codigo correcto bloqueado' ELSE 'Codigo correcto tras bloqueo' END,p.id_pedido,v_resultado,c.intentos_confirmacion_entrega,COALESCE(c.fecha_bloqueo_hasta_confirmacion_entrega>now(),false),
           CASE WHEN c.fecha_bloqueo_hasta_confirmacion_entrega>now() THEN EXTRACT(EPOCH FROM (c.fecha_bloqueo_hasta_confirmacion_entrega-now()))/60 ELSE 0 END,e.nombre_estado_pedido,c.estado_confirmacion_entrega,c.fecha_validacion_confirmacion_entrega IS NOT NULL
    FROM unibite.pedidos p JOIN unibite.estados_pedido e USING(id_estado_pedido) JOIN unibite.confirmaciones_entrega c USING(id_pedido) WHERE p.id_pedido=peds[3];
END LOOP;
SELECT jsonb_agg(to_jsonb(t)) INTO resultados FROM pg_temp.evidencia_cp48 t WHERE fase BETWEEN 1 AND 7;
    RAISE SQLSTATE 'UB001';
EXCEPTION WHEN SQLSTATE 'UB001' THEN NULL; -- Reversión de la subtransacción.
END;
INSERT INTO pg_temp.evidencia_cp48 SELECT * FROM jsonb_populate_recordset(NULL::pg_temp.evidencia_cp48,resultados);
INSERT INTO pg_temp.evidencia_cp48 SELECT 8,'Restaurado',p.id_pedido,NULL,c.intentos_confirmacion_entrega,COALESCE(c.fecha_bloqueo_hasta_confirmacion_entrega>now(),false),0,e.nombre_estado_pedido,c.estado_confirmacion_entrega,c.fecha_validacion_confirmacion_entrega IS NOT NULL FROM unibite.pedidos p JOIN unibite.estados_pedido e USING(id_estado_pedido) JOIN unibite.confirmaciones_entrega c USING(id_pedido) WHERE p.id_pedido=peds[3];
END $$;
COMMIT;
SELECT escenario,id_pedido,resultado,intentos,bloqueo_activo,round(minutos_bloqueo,2) AS minutos_bloqueo,estado_pedido,credencial_activa,entrega_validada FROM pg_temp.evidencia_cp48 ORDER BY fase;

-- CP-49. sp_regenerar_codigos_entrega
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp49 (fase integer,momento text,id_pedido bigint,hashes_originales boolean,codigo_nuevo boolean,qr_nuevo boolean,codigo_valido boolean,fecha_generacion timestamptz) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp49;
DO $$
DECLARE
pubs bigint[]; peds bigint[]; i integer;  comprador bigint; vendedor bigint; codigo_original text; qr_original text; codigo_actual text; qr_actual text; fecha_actual timestamptz; valido boolean; h1 text:=repeat('a',64); h2 text:=repeat('b',64);
BEGIN
SELECT array_agg(id_publicacion ORDER BY id_publicacion) INTO pubs FROM unibite.publicaciones;
SELECT array_agg(id_pedido ORDER BY id_pedido) INTO peds FROM unibite.pedidos;

IF cardinality(pubs) IS DISTINCT FROM 5 OR cardinality(peds) IS DISTINCT FROM 10 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
SELECT p.id_usuario,n.id_usuario INTO STRICT comprador,vendedor FROM unibite.pedidos p JOIN unibite.publicaciones pu USING(id_publicacion) JOIN unibite.productos pr USING(id_producto) JOIN unibite.negocios n USING(id_negocio) WHERE p.id_pedido=peds[3];
SELECT hash_codigo_confirmacion_entrega,hash_token_qr_confirmacion_entrega INTO STRICT codigo_original,qr_original FROM unibite.confirmaciones_entrega WHERE id_pedido=peds[3];
FOR i IN 1..3 LOOP
    BEGIN
        IF i=2 THEN
            UPDATE unibite.publicaciones SET
    fecha_limite_solicitud_publicacion = now() + interval '1 day',
    fecha_limite_resolucion_publicacion = now() + interval '25 hours',
    fecha_entrega_publicacion = now() + interval '27 hours',
    fecha_limite_retiro_publicacion = now() + interval '28 hours'
WHERE id_publicacion = ANY(pubs[1:4]);
            UPDATE unibite.confirmaciones_entrega SET fecha_generacion_confirmacion_entrega=now()-interval '2 minutes' WHERE id_pedido=peds[3];
CALL unibite.sp_regenerar_codigos_entrega(peds[3],comprador,h1,h2);
        END IF;
        SELECT hash_codigo_confirmacion_entrega,hash_token_qr_confirmacion_entrega,fecha_generacion_confirmacion_entrega INTO STRICT codigo_actual,qr_actual,fecha_actual FROM unibite.confirmaciones_entrega WHERE id_pedido=peds[3];
valido:=unibite.fn_validar_codigo_entrega(peds[3],vendedor,h1);
        IF i=2 THEN RAISE SQLSTATE 'UB001'; END IF;
    EXCEPTION WHEN SQLSTATE 'UB001' THEN NULL; -- Revierte todos los cambios del procedimiento.
    END;
    INSERT INTO pg_temp.evidencia_cp49 VALUES(i,CASE i WHEN 1 THEN 'Antes' WHEN 2 THEN 'Despues' ELSE 'Restaurado' END,peds[3],codigo_actual=codigo_original AND qr_actual=qr_original,codigo_actual=h1,qr_actual=h2,valido,fecha_actual);
END LOOP;
END $$;
COMMIT;
SELECT momento,id_pedido,hashes_originales,codigo_nuevo,qr_nuevo,codigo_valido,fecha_generacion FROM pg_temp.evidencia_cp49 ORDER BY fase;

-- CP-50. sp_marcar_no_retirado
BEGIN ISOLATION LEVEL READ COMMITTED;
CREATE TEMP TABLE IF NOT EXISTS evidencia_cp50 (fase integer,momento text,id_pedido bigint,estado text,unidades_confirmadas bigint,liberar_unidades boolean,credencial_activa boolean,stock bigint) ON COMMIT PRESERVE ROWS;
TRUNCATE pg_temp.evidencia_cp50;
DO $$
DECLARE
pubs bigint[]; peds bigint[]; i integer;  vendedor bigint; publicacion bigint; estado_actual text; confirmadas bigint; liberar boolean; credencial boolean; stock_actual bigint;
BEGIN
SELECT array_agg(id_publicacion ORDER BY id_publicacion) INTO pubs FROM unibite.publicaciones;
SELECT array_agg(id_pedido ORDER BY id_pedido) INTO peds FROM unibite.pedidos;

IF cardinality(pubs) IS DISTINCT FROM 5 OR cardinality(peds) IS DISTINCT FROM 10 THEN RAISE EXCEPTION 'Se requieren los datos iniciales'; END IF;
SELECT n.id_usuario,p.id_publicacion INTO STRICT vendedor,publicacion FROM unibite.pedidos p JOIN unibite.publicaciones pu USING(id_publicacion) JOIN unibite.productos pr USING(id_producto) JOIN unibite.negocios n USING(id_negocio) WHERE p.id_pedido=peds[10];
FOR i IN 1..3 LOOP
    BEGIN
        IF i=2 THEN
            UPDATE unibite.publicaciones SET
    fecha_limite_solicitud_publicacion = now() + interval '1 day',
    fecha_limite_resolucion_publicacion = now() + interval '25 hours',
    fecha_entrega_publicacion = now() + interval '27 hours',
    fecha_limite_retiro_publicacion = now() + interval '28 hours'
WHERE id_publicacion = ANY(pubs[1:4]);
            UPDATE unibite.publicaciones SET
    fecha_limite_solicitud_publicacion = now() - interval '4 hours',
    fecha_limite_resolucion_publicacion = now() - interval '3 hours',
    fecha_entrega_publicacion = now() - interval '2 hours',
    fecha_limite_retiro_publicacion = now() - interval '1 hour'
WHERE id_publicacion = publicacion;
CALL unibite.sp_marcar_no_retirado(peds[10],vendedor);
        END IF;
        SELECT e.nombre_estado_pedido,p.liberar_unidades_pedido,c.estado_confirmacion_entrega INTO STRICT estado_actual,liberar,credencial FROM unibite.pedidos p JOIN unibite.estados_pedido e USING(id_estado_pedido) JOIN unibite.confirmaciones_entrega c USING(id_pedido) WHERE p.id_pedido=peds[10];
SELECT COALESCE(sum(cantidad_confirmada_detalle_pedido),0) INTO confirmadas FROM unibite.detalle_pedido WHERE id_pedido=peds[10];
stock_actual:=unibite.fn_calcular_stock_disponible(publicacion);
        IF i=2 THEN RAISE SQLSTATE 'UB001'; END IF;
    EXCEPTION WHEN SQLSTATE 'UB001' THEN NULL; -- Revierte todos los cambios del procedimiento.
    END;
    INSERT INTO pg_temp.evidencia_cp50 VALUES(i,CASE i WHEN 1 THEN 'Antes' WHEN 2 THEN 'Despues' ELSE 'Restaurado' END,peds[10],estado_actual,confirmadas,liberar,credencial,stock_actual);
END LOOP;
END $$;
COMMIT;
SELECT momento,id_pedido,estado,unidades_confirmadas,liberar_unidades,credencial_activa,stock FROM pg_temp.evidencia_cp50 ORDER BY fase;


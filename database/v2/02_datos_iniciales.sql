-- UniBite | ABD 5A | 02: datos iniciales y de prueba
-- Ejecutar una sola vez después de 01_estructura_unibite.sql.
-- Datos ficticios; no habilitan autenticación real ni envían mensajes.
-- V2: datos demo originales conservados, aptos para las 58 pruebas; las tablas legales permanecen vacías.
BEGIN;
SET LOCAL search_path TO unibite, pg_catalog;
DO $$
DECLARE t record; n bigint;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'unibite' LOOP
    EXECUTE format('SELECT count(*) FROM unibite.%I', t.tablename) INTO n;
    IF n > 0 THEN RAISE EXCEPTION 'La tabla % ya contiene datos; no se insertará la carga inicial.', t.tablename; END IF;
  END LOOP;
END $$;

INSERT INTO tipos_persona (nombre_tipo_persona) VALUES
('Estudiante'),('Docente'),('Administrativo'),('Externo');
INSERT INTO carreras (nombre_carrera) VALUES
('Ingeniería de Software'),('Ingeniería Agroindustrial'),('Administración de Empresas');
INSERT INTO roles (nombre_rol, descripcion_rol) VALUES
('Comprador','Realiza pedidos'),('Emprendedor','Gestiona su negocio'),('Administrador','Administra la plataforma');
INSERT INTO permisos (codigo_permiso,nombre_permiso) VALUES
('CREAR_PEDIDO','Crear pedido'),('CANCELAR_PEDIDO','Cancelar pedido'),
('CREAR_PRODUCTO','Crear producto'),('EDITAR_PRODUCTO','Editar producto'),
('CREAR_PUBLICACION','Crear publicación'),('CONFIRMAR_ENTREGA','Confirmar entrega'),
('APROBAR_NEGOCIO','Aprobar negocio'),('CONSULTAR_AUDITORIA','Consultar auditoría'),
('GESTIONAR_PEDIDO','Gestionar pedido'),('CONFIRMAR_PAGO','Confirmar pago');
INSERT INTO roles_permisos (id_rol,id_permiso)
SELECT r.id_rol,p.id_permiso FROM roles r CROSS JOIN permisos p
WHERE (r.nombre_rol='Comprador' AND p.codigo_permiso IN ('CREAR_PEDIDO','CANCELAR_PEDIDO'))
OR (r.nombre_rol='Emprendedor' AND p.codigo_permiso IN ('CREAR_PRODUCTO','EDITAR_PRODUCTO','CREAR_PUBLICACION','CONFIRMAR_ENTREGA','GESTIONAR_PEDIDO','CONFIRMAR_PAGO'))
OR (r.nombre_rol='Administrador' AND p.codigo_permiso IN ('APROBAR_NEGOCIO','CONSULTAR_AUDITORIA'));
INSERT INTO tipos_verificacion (nombre_tipo_verificacion,vigencia_minutos_tipo_verificacion,maximo_intentos_tipo_verificacion) VALUES
('Registro',10,5),('Correo institucional',10,5),('Solicitud de negocio',10,5),('Recuperación de contraseña',10,5),('Cambio de correo',10,5);
INSERT INTO estados_negocio (nombre_estado_negocio) VALUES
('Borrador'),('Pendiente'),('Aprobado'),('Rechazado'),('Suspendido'),('Inactivo');
INSERT INTO modalidades_pago (nombre_modalidad_pago) VALUES ('Efectivo'),('Transferencia');
INSERT INTO categorias (nombre_categoria) VALUES
('Comida rápida'),('Bebidas'),('Postres'),('Repostería'),('Snacks'),('Comida tradicional'),('Frutas y ensaladas');
INSERT INTO lugares_entrega (nombre_lugar_entrega) VALUES
('Entrada principal'),('Biblioteca'),('Canchas deportivas'),('Bloque de Software'),('Patio central');
INSERT INTO tipos_disponibilidad (nombre_tipo_disponibilidad,descripcion_tipo_disponibilidad,permite_exceder_tipo_disponibilidad) VALUES
('Flexible','Capacidad referencial; el vendedor puede autorizar más unidades',TRUE),
('Estricta','No permite comprometer más unidades que el límite',FALSE);
INSERT INTO estados_pedido (nombre_estado_pedido,descripcion_estado_pedido,estado_final_estado_pedido) VALUES
('Pendiente','Solicitud por resolver',FALSE),('Contrapropuesta pendiente','Alternativa por responder',FALSE),
('Confirmado','Compra aceptada',FALSE),('Cancelación solicitada','Cancelación por resolver',FALSE),
('Cancelado','Compra cancelada',TRUE),('Rechazado','Solicitud rechazada',TRUE),
('Expirado','Plazo agotado',TRUE),('Entregado','Entrega confirmada',TRUE),('No retirado','Retiro no realizado',TRUE);
INSERT INTO tipos_accion_auditoria (codigo_tipo_accion_auditoria,nombre_tipo_accion_auditoria) VALUES
('INSERTAR','Creación de registro'),('ACTUALIZAR','Modificación de registro'),('ELIMINAR','Eliminación física'),
('DESACTIVAR','Eliminación lógica'),('REACTIVAR','Reactivación'),('CAMBIAR_PRECIO','Cambio de precio'),
('APROBAR_NEGOCIO','Aprobación de negocio'),('RECHAZAR_NEGOCIO','Rechazo de negocio'),('CAMBIAR_ROL','Cambio de rol'),
('SOLICITAR_PEDIDO','Solicitud de pedido'),('CONFIRMAR_PEDIDO','Confirmación de pedido'),('CANCELAR_PEDIDO','Cancelación de pedido'),
('EXPIRAR_PEDIDO','Expiración de pedido'),('CONFIRMAR_PAGO','Confirmación de pago'),('CONFIRMAR_ENTREGA','Confirmación de entrega');

-- Los identificadores se recuperan por sus valores reales; no se asumen IDs.
DO $$
DECLARE
  ahora timestamptz := current_timestamp;
  base timestamptz := current_timestamp - interval '10 days';
  u bigint[] := ARRAY[]::bigint[]; b bigint[] := ARRAY[]::bigint[];
  pr bigint[] := ARRAY[]::bigint[]; pu bigint[] := ARRAY[]::bigint[];
  v bigint[] := ARRAY[]::bigint[]; dp bigint[] := ARRAY[]::bigint[];
  pe bigint[] := ARRAY[]::bigint[]; sol bigint[] := ARRAY[]::bigint[];
  x bigint; y bigint; z bigint; i integer; r record; cp bigint;
  ini bigint; fin bigint; inter bigint; momento timestamptz; conf timestamptz;
BEGIN
  -- Personas y cuentas: 3 vendedores potenciales, 2 compradores y 1 administrador.
  FOR r IN SELECT * FROM (VALUES
    (1,'Ana','Demo','Estudiante','Ingeniería de Software','9000000001'),
    (2,'Luis','Demo','Estudiante','Administración de Empresas','9000000002'),
    (3,'Marta','Demo','Estudiante','Ingeniería Agroindustrial','9000000003'),
    (4,'Diego','Demo','Estudiante','Ingeniería de Software',NULL),
    (5,'Elena','Demo','Docente',NULL,NULL),
    (6,'Admin','Demo','Administrativo',NULL,NULL)
  ) AS d(k,nombres,apellidos,tipo,carrera,cedula) ORDER BY k LOOP
    INSERT INTO personas (id_tipo_persona,id_carrera,nombres_persona,apellidos_persona,cedula_persona,fecha_registro_persona)
    VALUES ((SELECT id_tipo_persona FROM tipos_persona WHERE nombre_tipo_persona=r.tipo),
      (SELECT id_carrera FROM carreras WHERE nombre_carrera=r.carrera),r.nombres,r.apellidos,r.cedula,base) RETURNING id_persona INTO x;
    INSERT INTO usuarios (id_persona,correo_principal_usuario,correo_institucional_usuario,contrasena_hash_usuario,
      correo_principal_verificado_usuario,correo_institucional_verificado_usuario,fecha_creacion_usuario)
    VALUES (x,'unibite.demo'||r.k||'@example.invalid',CASE WHEN r.k<=3 THEN 'estudiante'||r.k||'@campus.example.invalid' END,
      '!CUENTA_DE_PRUEBA_SIN_CREDENCIAL!',TRUE,r.k<=3,base) RETURNING id_usuario INTO y;
    u:=array_append(u,y);
    INSERT INTO usuarios_roles (id_usuario,id_rol,fecha_asignacion_usuario_rol)
    SELECT y,id_rol,base FROM roles WHERE nombre_rol='Comprador' OR (r.k<=2 AND nombre_rol='Emprendedor') OR (r.k=6 AND nombre_rol='Administrador');
  END LOOP;
  -- Dos negocios aprobados y uno pendiente.
  FOR r IN SELECT * FROM (VALUES (1,'Delicias Universitarias','Empanadas y brownies','Aprobado'),(2,'Bebidas Campus','Agua y jugos','Aprobado'),(3,'Snacks Demo','Negocio en revisión','Pendiente')) AS d(k,nombre,descripcion,estado) ORDER BY k LOOP
    INSERT INTO negocios (id_usuario,id_estado_negocio,nombre_negocio,descripcion_negocio,telefono_negocio,fecha_creacion_negocio,fecha_actualizacion_negocio)
    VALUES (u[r.k],(SELECT id_estado_negocio FROM estados_negocio WHERE nombre_estado_negocio=r.estado),r.nombre,r.descripcion,'000000000'||r.k,base,base+interval '1 day') RETURNING id_negocio INTO x;
    b:=array_append(b,x);
    INSERT INTO solicitudes_negocio (id_negocio,id_usuario_administrador,estado_solicitud_negocio,datos_solicitud_negocio,fecha_creacion_solicitud_negocio,fecha_envio_solicitud_negocio,fecha_resolucion_solicitud_negocio)
    VALUES (x,CASE WHEN r.k<=2 THEN u[6] END,CASE WHEN r.k<=2 THEN 'aprobada' ELSE 'pendiente' END,
      jsonb_build_object('nombre_negocio',r.nombre,'descripcion_negocio',r.descripcion),base,base+interval '1 hour',CASE WHEN r.k<=2 THEN base+interval '1 day' END) RETURNING id_solicitud_negocio INTO y;
    sol:=array_append(sol,y);
    INSERT INTO negocios_modalidades_pago (id_negocio,id_modalidad_pago,fecha_registro_negocio_modalidad_pago)
    SELECT x,id_modalidad_pago,base FROM modalidades_pago WHERE nombre_modalidad_pago='Efectivo' OR r.k=1;
    INSERT INTO codigos_verificacion (id_tipo_verificacion,id_usuario,id_solicitud_negocio,correo_codigo_verificacion,hash_codigo_verificacion,fecha_generacion_codigo_verificacion,fecha_expiracion_codigo_verificacion,fecha_validacion_codigo_verificacion,fecha_consumo_codigo_verificacion,estado_codigo_verificacion)
    SELECT id_tipo_verificacion,u[r.k],y,'estudiante'||r.k||'@campus.example.invalid','!SIMULADO_NO_VALIDABLE!',base+interval '50 minutes',base+interval '60 minutes',base+interval '55 minutes',base+interval '56 minutes',FALSE FROM tipos_verificacion WHERE nombre_tipo_verificacion='Solicitud de negocio';
  END LOOP;
  -- Catálogo.
  FOR r IN SELECT * FROM (VALUES (1,1,'Empanadas','Comida rápida',0.75),(2,1,'Brownie','Postres',1.50),(3,2,'Agua','Bebidas',0.50),(4,2,'Jugo natural','Bebidas',1.25)) AS d(k,neg,nombre,cat,precio) ORDER BY k LOOP
    INSERT INTO productos (id_negocio,id_categoria,nombre_producto,descripcion_producto,precio_producto,fecha_creacion_producto,fecha_actualizacion_producto)
    VALUES (b[r.neg],(SELECT id_categoria FROM categorias WHERE nombre_categoria=r.cat),r.nombre,'Producto ficticio para pruebas',r.precio,base+interval '2 days',base+interval '2 days') RETURNING id_producto INTO x;
    pr:=array_append(pr,x);
    INSERT INTO imagenes_productos (id_producto,ruta_imagen_producto,orden_imagen_producto,principal_imagen_producto,fecha_registro_imagen_producto)
    VALUES (x,'demo/'||r.k||'.jpg',1,TRUE,base+interval '2 days');
  END LOOP;
  FOR r IN SELECT * FROM (VALUES (1,'Queso',0.75),(2,'Pollo',1.00),(3,'Carne',1.25)) AS d(k,nombre,precio) ORDER BY k LOOP
    INSERT INTO variantes_producto (id_producto,nombre_variante_producto,precio_variante_producto,fecha_creacion_variante_producto,fecha_actualizacion_variante_producto)
    VALUES (pr[1],r.nombre,r.precio,base+interval '2 days',base+interval '2 days') RETURNING id_variante_producto INTO x;
    v:=array_append(v,x);
  END LOOP;
  -- Publicaciones futuras (1-4) y una histórica (5).
  FOR r IN SELECT * FROM (VALUES (1,1,'Empanadas de mañana','Flexible',50,FALSE),(2,2,'Brownies de mañana','Estricta',30,FALSE),(3,3,'Agua de mañana','Estricta',20,FALSE),(4,4,'Jugos de mañana','Flexible',25,FALSE),(5,1,'Empanadas jornada anterior','Flexible',50,TRUE)) AS d(k,prod,titulo,tipo,limite,historica) ORDER BY k LOOP
    momento:=CASE WHEN r.historica THEN ahora-interval '2 days' ELSE ahora+interval '1 day' END;
    INSERT INTO publicaciones (id_producto,id_lugar_entrega,id_tipo_disponibilidad,titulo_publicacion,cantidad_limite_publicacion,mostrar_disponibilidad_publicacion,fecha_limite_solicitud_publicacion,fecha_limite_resolucion_publicacion,fecha_entrega_publicacion,fecha_limite_retiro_publicacion,estado_publicacion,fecha_creacion_publicacion,fecha_actualizacion_publicacion)
    VALUES (pr[r.prod],(SELECT id_lugar_entrega FROM lugares_entrega WHERE nombre_lugar_entrega='Biblioteca'),(SELECT id_tipo_disponibilidad FROM tipos_disponibilidad WHERE nombre_tipo_disponibilidad=r.tipo),r.titulo,r.limite,TRUE,momento,momento+interval '1 hour',momento+interval '3 hours',momento+interval '4 hours',CASE WHEN r.historica THEN 'finalizada' ELSE 'activa' END,ahora-interval '4 days',ahora-interval '4 days') RETURNING id_publicacion INTO x;
    pu:=array_append(pu,x);
    IF r.prod=1 THEN
      FOR i IN 1..3 LOOP
        INSERT INTO detalle_publicacion (id_publicacion,id_variante_producto,precio_detalle_publicacion) SELECT x,v[i],precio_variante_producto FROM variantes_producto WHERE id_variante_producto=v[i] RETURNING id_detalle_publicacion INTO y;
        dp:=array_append(dp,y);
      END LOOP;
    ELSE
      INSERT INTO detalle_publicacion (id_publicacion,precio_detalle_publicacion) SELECT x,precio_producto FROM productos WHERE id_producto=pr[r.prod] RETURNING id_detalle_publicacion INTO y;
      dp:=array_append(dp,y);
    END IF;
  END LOOP;
  -- dp: 1..3 empanadas actuales; 4 brownie; 5 agua; 6 jugo; 7..9 empanadas históricas.
  FOR r IN SELECT * FROM (VALUES
    (1,4,1,1,'Pendiente',5,0,FALSE,FALSE),
    (2,5,1,2,'Contrapropuesta pendiente',6,0,FALSE,FALSE),
    (3,4,2,4,'Confirmado',4,4,TRUE,FALSE),
    (4,5,3,5,'Cancelación solicitada',3,3,FALSE,FALSE),
    (5,4,3,5,'Cancelado',2,2,FALSE,TRUE),
    (6,5,5,7,'Rechazado',2,0,FALSE,FALSE),
    (7,4,5,7,'Expirado',3,0,FALSE,FALSE),
    (8,4,5,8,'Entregado',4,4,TRUE,FALSE),
    (9,5,5,9,'No retirado',2,2,FALSE,FALSE),
    (10,4,1,1,'Confirmado',5,3,FALSE,FALSE)
  ) AS d(k,comprador,pub,det,estado,solicitadas,confirmadas,pagado,liberar) ORDER BY k LOOP
    momento:=CASE WHEN r.pub=5 THEN ahora-interval '3 days' ELSE ahora-interval '2 hours' END;
    conf:=CASE WHEN r.confirmadas>0 THEN momento+interval '10 minutes' END;
    SELECT id_estado_pedido INTO fin FROM estados_pedido WHERE nombre_estado_pedido=r.estado;
    SELECT id_estado_pedido INTO ini FROM estados_pedido WHERE nombre_estado_pedido='Pendiente';
    INSERT INTO pedidos (id_usuario,id_publicacion,id_estado_pedido,id_modalidad_pago,fecha_creacion_pedido,fecha_confirmacion_pedido,fecha_pago_pedido,fecha_actualizacion_pedido,liberar_unidades_pedido)
    VALUES (u[r.comprador],pu[r.pub],fin,(SELECT id_modalidad_pago FROM modalidades_pago WHERE nombre_modalidad_pago='Efectivo'),momento,conf,CASE WHEN r.pagado THEN conf+interval '5 minutes' END,ahora,r.liberar) RETURNING id_pedido INTO x;
    pe:=array_append(pe,x);
    INSERT INTO detalle_pedido (id_pedido,id_detalle_publicacion,cantidad_solicitada_detalle_pedido,cantidad_confirmada_detalle_pedido,precio_unitario_detalle_pedido)
    SELECT x,dp[r.det],r.solicitadas,r.confirmadas,precio_detalle_publicacion FROM detalle_publicacion WHERE id_detalle_publicacion=dp[r.det];
    INSERT INTO historial_estados_pedido (id_pedido,id_estado_pedido_nuevo,id_usuario,fecha_historial_estado_pedido) VALUES (x,ini,u[r.comprador],momento);
    IF r.k IN (2,10) THEN
      SELECT id_estado_pedido INTO inter FROM estados_pedido WHERE nombre_estado_pedido='Contrapropuesta pendiente';
      INSERT INTO contrapropuestas (id_pedido,observacion_contrapropuesta,estado_contrapropuesta,fecha_creacion_contrapropuesta,fecha_respuesta_contrapropuesta)
      VALUES (x,'Alternativa de cantidades',CASE WHEN r.k=2 THEN 'pendiente' ELSE 'aceptada' END,momento+interval '5 minutes',CASE WHEN r.k=10 THEN conf END) RETURNING id_contrapropuesta INTO cp;
      INSERT INTO detalle_contrapropuesta (id_contrapropuesta,id_detalle_publicacion,cantidad_autorizada_detalle_contrapropuesta) VALUES (cp,dp[r.det],CASE WHEN r.k=2 THEN 4 ELSE 4 END),(cp,dp[3],2);
      INSERT INTO historial_estados_pedido (id_pedido,id_estado_pedido_anterior,id_estado_pedido_nuevo,id_usuario,fecha_historial_estado_pedido) VALUES (x,ini,inter,u[1],momento+interval '5 minutes');
      ini:=inter;
      IF r.k=10 THEN
        INSERT INTO detalle_pedido (id_pedido,id_detalle_publicacion,cantidad_solicitada_detalle_pedido,cantidad_confirmada_detalle_pedido,precio_unitario_detalle_pedido) SELECT x,dp[3],0,1,precio_detalle_publicacion FROM detalle_publicacion WHERE id_detalle_publicacion=dp[3];
      END IF;
    END IF;
    IF r.k IN (4,5,8,9) THEN
      SELECT id_estado_pedido INTO inter FROM estados_pedido WHERE nombre_estado_pedido='Confirmado';
      INSERT INTO historial_estados_pedido (id_pedido,id_estado_pedido_anterior,id_estado_pedido_nuevo,id_usuario,fecha_historial_estado_pedido) VALUES (x,ini,inter,CASE WHEN r.pub=3 THEN u[2] ELSE u[1] END,conf);
      ini:=inter;
    END IF;
    IF r.k=5 THEN
      SELECT id_estado_pedido INTO inter FROM estados_pedido WHERE nombre_estado_pedido='Cancelación solicitada';
      INSERT INTO historial_estados_pedido (id_pedido,id_estado_pedido_anterior,id_estado_pedido_nuevo,id_usuario,fecha_historial_estado_pedido) VALUES (x,ini,inter,u[r.comprador],conf+interval '5 minutes'); ini:=inter;
    END IF;
    IF ini<>fin THEN
      INSERT INTO historial_estados_pedido (id_pedido,id_estado_pedido_anterior,id_estado_pedido_nuevo,id_usuario,fecha_historial_estado_pedido)
      VALUES (x,ini,fin,CASE WHEN r.k=7 THEN NULL WHEN r.k IN (4,10) THEN u[r.comprador] WHEN r.pub=3 THEN u[2] ELSE u[1] END,
      CASE WHEN r.k=7 THEN ahora-interval '2 days'+interval '1 hour' WHEN r.k=8 THEN ahora-interval '2 days'+interval '3 hours' WHEN r.k=9 THEN ahora-interval '2 days'+interval '4 hours 1 minute' WHEN r.k=5 THEN conf+interval '10 minutes' WHEN r.k=4 THEN conf+interval '5 minutes' ELSE momento+interval '10 minutes' END);
    END IF;
    IF r.confirmadas>0 THEN
      INSERT INTO confirmaciones_entrega (id_pedido,id_usuario,hash_codigo_confirmacion_entrega,hash_token_qr_confirmacion_entrega,metodo_confirmacion_entrega,fecha_generacion_confirmacion_entrega,fecha_validacion_confirmacion_entrega,estado_confirmacion_entrega)
      VALUES (x,CASE WHEN r.k=8 THEN u[1] END,'!SIMULADO_NO_VALIDABLE!','!QR_SIMULADO_'||r.k||'!',CASE WHEN r.k=8 THEN 'manual' END,conf,CASE WHEN r.k=8 THEN ahora-interval '2 days'+interval '3 hours' END,r.k IN (3,10));
    END IF;
    INSERT INTO notificaciones (id_usuario,id_pedido,titulo_notificacion,mensaje_notificacion,fecha_creacion_notificacion,fecha_lectura_notificacion)
    VALUES (u[r.comprador],x,'Estado de pedido: '||r.estado,'Notificación ficticia para pruebas',ahora,CASE WHEN r.k%2=0 THEN ahora END);
  END LOOP;
  -- Ejemplo de auditoría de carga; no contiene credenciales.
  INSERT INTO auditoria (id_tipo_accion_auditoria,tabla_auditoria,registro_auditoria,datos_nuevos_auditoria,descripcion_auditoria,origen_auditoria)
  SELECT id_tipo_accion_auditoria,'productos',jsonb_build_object('id_producto',pr[1]),jsonb_build_object('nombre_producto','Empanadas','precio_producto',0.75),'Carga inicial de prueba','base_datos' FROM tipos_accion_auditoria WHERE codigo_tipo_accion_auditoria='INSERTAR';
  -- resenas_productos se mantiene vacía: ampliación futura.
END $$;

-- Configuracion inicial de la landing page.

INSERT INTO unibite.configuracion_landing (
    id_configuracion_landing,
    titulo_principal,
    subtitulo_principal,
    descripcion,
    anuncio,
    mostrar_anuncio,
    correo_contacto,
    id_usuario
)
VALUES (
    1,
    'Un buen antojo empieza cerca.',
    'El marketplace de tu campus',
    'Descubre los emprendimientos gastronomicos de tu comunidad universitaria.',
    NULL,
    FALSE,
    NULL,
    NULL
);


COMMIT;
-- Resumen esperado de la carga.
SELECT (SELECT count(*) FROM unibite.usuarios) AS usuarios,
       (SELECT count(*) FROM unibite.negocios) AS negocios,
       (SELECT count(*) FROM unibite.productos) AS productos,
       (SELECT count(*) FROM unibite.publicaciones) AS publicaciones,
       (SELECT count(*) FROM unibite.pedidos) AS pedidos,
       (SELECT count(*) FROM unibite.contrapropuestas) AS contrapropuestas;

-- UniBite V3.1 | Catálogos y configuración inicial. Solo base nueva.
-- UniBite | ABD 5A | 02: catálogos y configuración inicial
-- Ejecutar una sola vez después de 01_estructura_unibite.sql.
-- No crea usuarios, negocios, productos ni pedidos de demostración.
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
-- Catálogo inicial: facultades de las tres carreras ya existentes en la V2.
INSERT INTO unibite.facultades (nombre_facultad) VALUES
('Facultad de Ciencias de la Computación y Diseño Digital'),
('Facultad de Ciencias de la Industria y Producción'),
('Facultad de Ciencias Empresariales');
INSERT INTO carreras (nombre_carrera,id_facultad) SELECT m.carrera,f.id_facultad FROM (VALUES
('Ingeniería de Software','Facultad de Ciencias de la Computación y Diseño Digital'),
('Ingeniería Agroindustrial','Facultad de Ciencias de la Industria y Producción'),
('Administración de Empresas','Facultad de Ciencias Empresariales')) AS m(carrera,facultad) JOIN facultades f ON f.nombre_facultad=m.facultad;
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


-- No truncar contenido existente de la portada durante la migración.
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM unibite.configuracion_landing WHERE length(subtitulo_principal)>80 OR length(descripcion)>500) THEN
   RAISE EXCEPTION 'Ajustar textos de portada a 80/500 caracteres antes de actualizar';
 END IF;
END $$;
INSERT INTO unibite.secciones_landing (clave_seccion_landing,etiqueta_seccion_landing,titulo_seccion_landing,subtitulo_seccion_landing,texto_boton_seccion_landing,enlace_boton_seccion_landing,imagen_seccion_landing,imagen_secundaria_seccion_landing,orden_seccion_landing,id_usuario_actualiza)
SELECT 'heroe',subtitulo_principal,titulo_principal,descripcion,'Buscar','catalogo.html','assets/fotos/mesa.jpg','assets/fotos/empanadas.jpg',1,id_usuario FROM unibite.configuracion_landing WHERE id_configuracion_landing=1;
INSERT INTO unibite.secciones_landing (clave_seccion_landing,etiqueta_seccion_landing,titulo_seccion_landing,subtitulo_seccion_landing,texto_boton_seccion_landing,enlace_boton_seccion_landing,imagen_seccion_landing,orden_seccion_landing) VALUES
('destacados','Más vendidos','Productos más vendidos',NULL,'Ver todo el catálogo','catalogo.html',NULL,2),
('recomendaciones','Consejos','Aprovecha UniBite',NULL,NULL,NULL,NULL,3),
('emprendimientos','Emprendimientos','Las cocinas detrás de UniBite',NULL,NULL,NULL,NULL,4),
('puntos_entrega','Puntos de entrega','Retira sin salir del campus','Consulta los puntos de entrega habilitados.',NULL,NULL,NULL,5),
('emprende','¿Cocinas algo rico?','Convierte tu receta en emprendimiento','Forma parte de la comunidad de emprendedores universitarios.','Crear mi cuenta','acceso.html?modo=registro','assets/fotos/batidos.jpg',6),
('pie',NULL,'Plataforma de emprendimientos gastronómicos estudiantiles.',NULL,NULL,NULL,NULL,7);
INSERT INTO unibite.recomendaciones_landing (titulo_recomendacion_landing,texto_recomendacion_landing,icono_recomendacion_landing,orden_recomendacion_landing) VALUES
('Pide antes del receso','Revisa la hora límite de solicitud de cada publicación.','⏰',1),
('Consulta el punto de entrega','Comprueba el lugar acordado antes de retirar tu pedido.','📍',2);
UPDATE unibite.configuracion_landing SET fecha_publicacion_landing=fecha_actualizacion WHERE id_configuracion_landing=1;

COMMIT;

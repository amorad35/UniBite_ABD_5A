# UniBite — Cardinalidades del modelo propuesto (36 tablas)

Base: `01_estructura_unibite.sql` del ZIP original entregado por el equipo. Las modificaciones de la V2 ya están integradas en `01`, `04` y `06`. Las 49 FK y sus cardinalidades físicas se contrastaron con el DDL consolidado. No cambia el modelo académico histórico. La lista describe claves foráneas, no todas las restricciones de negocio. Las cardinalidades se deducen de NULL/NOT NULL y UNIQUE/PK de las FK.

**Lectura:** A (x) — (y) B significa que cada fila B tiene x filas A, y cada fila A tiene y filas B. `0..N` permite cero o muchas. `1` significa exactamente una.

## Cambios definidos

- `carreras (0..1) — (0..N) personas`: la FK original ya admite NULL. Si el tipo es Estudiante, el mínimo efectivo del lado carrera es 1. Para docentes, administrativos y externos se permite NULL.
- `usuarios (1) — (0..N) registros_legales`: cada evento identifica exactamente un usuario.
- `documentos_legales (1) — (0..N) registros_legales`: cada evento identifica exactamente una versión de un documento.
- No cambia ninguna otra FK original. No se añade horario semanal de negocio. Repetir una venta significa insertar una nueva publicación, no reabrir un registro histórico.

```mermaid
erDiagram
    CARRERAS |o--o{ PERSONAS : pertenece
    TIPOS_PERSONA ||--o{ PERSONAS : clasifica
    PERSONAS ||--o| USUARIOS : tiene
    USUARIOS ||--o| NEGOCIOS : posee
    NEGOCIOS ||--o{ PRODUCTOS : ofrece
    PRODUCTOS ||--o{ IMAGENES_PRODUCTOS : conserva
    PRODUCTOS ||--o{ VARIANTES_PRODUCTO : define
    PRODUCTOS ||--o{ PUBLICACIONES : reutiliza
    PUBLICACIONES ||--o{ DETALLE_PUBLICACION : incluye
    VARIANTES_PRODUCTO |o--o{ DETALLE_PUBLICACION : habilita
    USUARIOS ||--o{ REGISTROS_LEGALES : realiza
    DOCUMENTOS_LEGALES ||--o{ REGISTROS_LEGALES : version
```

## Relaciones físicas: inventario

| Tabla A (referenciada) | FK en tabla B (dependiente) | A por B | B por A |
|---|---|---|---|
| tipos_persona | personas.id_tipo_persona | 1 | 0..N |
| carreras | personas.id_carrera | 0..1 | 0..N |
| personas | usuarios.id_persona | 1 | 0..1 |
| usuarios | usuarios_roles.id_usuario | 1 | 0..N |
| roles | usuarios_roles.id_rol | 1 | 0..N |
| roles | roles_permisos.id_rol | 1 | 0..N |
| permisos | roles_permisos.id_permiso | 1 | 0..N |
| tipos_verificacion | codigos_verificacion.id_tipo_verificacion | 1 | 0..N |
| usuarios | codigos_verificacion.id_usuario | 0..1 | 0..N |
| solicitudes_negocio | codigos_verificacion.id_solicitud_negocio | 0..1 | 0..N |
| usuarios | negocios.id_usuario | 1 | 0..1 |
| estados_negocio | negocios.id_estado_negocio | 1 | 0..N |
| negocios | solicitudes_negocio.id_negocio | 1 | 0..N |
| usuarios | solicitudes_negocio.id_usuario_administrador | 0..1 | 0..N |
| negocios | negocios_modalidades_pago.id_negocio | 1 | 0..N |
| modalidades_pago | negocios_modalidades_pago.id_modalidad_pago | 1 | 0..N |
| negocios | productos.id_negocio | 1 | 0..N |
| categorias | productos.id_categoria | 1 | 0..N |
| productos | variantes_producto.id_producto | 1 | 0..N |
| productos | imagenes_productos.id_producto | 1 | 0..N |
| productos | publicaciones.id_producto | 1 | 0..N |
| lugares_entrega | publicaciones.id_lugar_entrega | 1 | 0..N |
| tipos_disponibilidad | publicaciones.id_tipo_disponibilidad | 1 | 0..N |
| publicaciones | detalle_publicacion.id_publicacion | 1 | 0..N |
| variantes_producto | detalle_publicacion.id_variante_producto | 0..1 | 0..N |
| usuarios | pedidos.id_usuario | 1 | 0..N |
| publicaciones | pedidos.id_publicacion | 1 | 0..N |
| estados_pedido | pedidos.id_estado_pedido | 1 | 0..N |
| modalidades_pago | pedidos.id_modalidad_pago | 0..1 | 0..N |
| pedidos | detalle_pedido.id_pedido | 1 | 0..N |
| detalle_publicacion | detalle_pedido.id_detalle_publicacion | 1 | 0..N |
| pedidos | historial_estados_pedido.id_pedido | 1 | 0..N |
| estados_pedido | historial_estados_pedido.id_estado_pedido_anterior | 0..1 | 0..N |
| estados_pedido | historial_estados_pedido.id_estado_pedido_nuevo | 1 | 0..N |
| usuarios | historial_estados_pedido.id_usuario | 0..1 | 0..N |
| pedidos | contrapropuestas.id_pedido | 1 | 0..1 |
| contrapropuestas | detalle_contrapropuesta.id_contrapropuesta | 1 | 0..N |
| detalle_publicacion | detalle_contrapropuesta.id_detalle_publicacion | 1 | 0..N |
| pedidos | confirmaciones_entrega.id_pedido | 1 | 0..1 |
| usuarios | confirmaciones_entrega.id_usuario | 0..1 | 0..N |
| usuarios | notificaciones.id_usuario | 1 | 0..N |
| pedidos | notificaciones.id_pedido | 0..1 | 0..N |
| solicitudes_negocio | notificaciones.id_solicitud_negocio | 0..1 | 0..N |
| publicaciones | notificaciones.id_publicacion | 0..1 | 0..N |
| usuarios | auditoria.id_usuario | 0..1 | 0..N |
| tipos_accion_auditoria | auditoria.id_tipo_accion_auditoria | 1 | 0..N |
| pedidos | resenas_productos.id_pedido | 1 | 0..1 |
| usuarios | registros_legales.id_usuario | 1 | 0..N |
| documentos_legales | registros_legales.id_documento_legal | 1 | 0..N |

## Reglas adicionales que no aparecen en una cardinalidad física

- Una publicación activa debe tener al menos un detalle habilitado para recibir solicitudes. Puede existir sin detalles mientras se prepara un borrador.
- Un pedido confirmado debe contener cantidades confirmadas; la FK de detalle por sí sola no impone ese mínimo.
- Un detalle puede tener una variante o no; no se mezclan las dos modalidades en una publicación según el disparador original.
- Una solicitud de negocio resuelta debe indicar el administrador responsable. Solo puede existir una solicitud en borrador o pendiente por negocio.
- Una notificación referencia como máximo uno entre pedido, solicitud de negocio y publicación.
- La verificación de correo institucional y la cédula se exigen al pasar un negocio a pendiente/aprobado. El backend debe controlar su pérdida posterior y validar el dominio institucional real.
- Un mismo documento y usuario pueden tener múltiples eventos (aceptar, revocar, volver a aceptar según proceda). Por eso no se define UNIQUE(id_usuario,id_documento_legal).
- Cada finalidad de consentimiento tiene un código propio; cada versión tiene un ID. El contenido y la identidad se conservan en el flujo ordinario; las políticas de conservación y supresión se definen antes del despliegue.
- Se conserva la modalidad Flexible/Estricta original. Flexible puede admitir pedidos al superar el límite referencial; ESTRICTA se oculta cuando se agota. Si el equipo decide ocultar ambas, debe revisar las funciones/vistas y sus pruebas conjuntamente.

## Uso y limitaciones

El ZIP consolidado crea 36 tablas directamente mediante 01; las vistas adicionales se integran en 04 y los triggers en 06. Ejecutar 01–08 en una base nueva de desarrollo (08 requiere datos demo de 02). No ejecutar el script incremental después de instalar V2 ni modificar los scripts históricos. El entorno de elaboración no dispone de un servidor PostgreSQL; falta ejecutar las pruebas originales y las ocho nuevas en Docker. No se han insertado textos legales definitivos ni fabricado aceptaciones. La integración con las migraciones de Django sigue pendiente. Django Admin no forma parte del alcance acordado.

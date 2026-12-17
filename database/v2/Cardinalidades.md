# UniBite — Cardinalidades del modelo actualizado (37 tablas)

**Actualización: 16 de diciembre de 2026.** Base: DDL consolidado `01_estructura_unibite.sql` y actualización incremental `11_configuracion_landing.sql`. Se mantienen las 49 FK del modelo anterior y se incorpora una FK de configuración de landing, para un total de 50. Las relaciones describen el modelo físico; las reglas comerciales adicionales pueden restringir sus cardinalidades efectivas.

**Lectura:** A (x) — (y) B significa que cada fila B tiene x filas A, y cada fila A tiene y filas B. `0..N` permite cero o muchas, `0..1` permite cero o una y `1` significa exactamente una.

## Cambios definidos

- `carreras (0..1) — (0..N) personas`: la FK admite NULL. Si el tipo es Estudiante, el mínimo efectivo del lado carrera es 1. Para docentes, administrativos y externos se permite NULL.
- `usuarios (1) — (0..N) registros_legales`: cada evento identifica exactamente un usuario.
- `documentos_legales (1) — (0..N) registros_legales`: cada evento identifica exactamente una versión.
- `usuarios (0..1) — (0..1) configuracion_landing`: cada configuración referencia opcionalmente al último editor; existe como máximo una configuración global (PK fija 1). La cardinalidad máxima del lado configuración se deriva de esa restricción global, no de un UNIQUE en la FK. El registro inicial no identifica a un administrador.
- No cambia ninguna de las 49 FK anteriores. No se añade horario semanal de negocio. Repetir una venta significa insertar una nueva publicación, no reabrir un registro histórico.

## Diagrama resumido de relaciones principales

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
    USUARIOS |o--o| CONFIGURACION_LANDING : actualiza
```

El diagrama anterior es un resumen, no sustituye el DER completo.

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
| usuarios | configuracion_landing.id_usuario | 0..1 | 0..1 |

**Total: 50 claves foráneas.**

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

### Configuración de landing

- La configuración global admite como máximo una fila, con PK igual a 1. La carga inicial garantiza una fila al instalar; la restricción no impide su eliminación posterior.
- Título principal y descripción obligatorios y no vacíos.
- Un anuncio visible debe tener contenido no vacío.
- El backend deberá permitir lectura pública del contenido autorizado sin iniciar sesión, pero únicamente administradores autorizados podrán modificarlo.
- El backend debe obtener el usuario responsable de la autenticación y actualizar la fecha de modificación. El editor inicial puede ser NULL.
- Las reglas de acceso y actualización de metadatos siguen pendientes de implementación en la API.

## Uso y limitaciones

Para una base vacía, ejecutar los archivos consolidados 01–08; para una V2 de 36 tablas y 49 FK, utilizar el incremental 11 una sola vez. No repetir 11 en la base actualizada ni modificar los scripts históricos. El archivo 08 requiere datos demo compatibles. Se confirmaron 37 tablas y 50 FK en la base local mediante consultas de catálogo. El DER completo se actualizará por separado. No se han incorporado documentos legales definitivos ni aceptaciones ficticias permanentes. Django Admin no forma parte del alcance acordado; las migraciones de creación siguen pendientes de definición.

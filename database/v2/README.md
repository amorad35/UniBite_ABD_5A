# UniBite — Base de datos V2 actualizada (37 tablas)

**16 de diciembre de 2026 · PostgreSQL 18**

Esta versión amplía la V2 de 36 tablas con una configuración global de la landing page. Conserva las tablas comerciales, legales y los elementos programables anteriores.

## 1. Elegir el procedimiento correcto

| Estado de la base | Procedimiento |
|---|---|
| Base vacía | Ejecutar 01–08 en orden. No ejecutar 11. |
| V2 anterior: 36 tablas y 49 FK | Respaldar y ejecutar `11_configuracion_landing.sql` una sola vez. No repetir 01 ni 02. |
| V2 actualizada: 37 tablas y 50 FK | No ejecutar 01, 02 ni 11 de nuevo. Verificar estructura y datos. |
| Modelo de 34 tablas u otra versión | No ejecutar 11 directamente; coordinar una actualización compatible. |

En pgAdmin, seleccionar la base correcta en el servidor local y abrir Query Tool. En VS Code se guardan los archivos; en pgAdmin se ejecutan. Ejecutar cada SQL completo (F5 sin selección), revisando los mensajes antes de pasar al siguiente. No eliminar bases ni volúmenes para actualizar. Realizar respaldo antes del incremental.

## 2. Instalación consolidada en una base vacía

| Orden | Archivo | Contenido esperado |
|---|---|---|
| 1 | `01_estructura_unibite.sql` | Esquema `unibite`, 37 tablas, 50 FK, restricciones e índices. |
| 2 | `02_datos_iniciales.sql` | Catálogos y datos demo: 6 usuarios, 3 negocios, 4 productos, 5 publicaciones, 10 pedidos, 2 contrapropuestas y 1 configuración de landing. |
| 3 | `03_funciones.sql` | 10 funciones originales. |
| 4 | `04_vistas.sql` | 13 vistas (10 originales + 3 adicionales V2). |
| 5 | `05_cursores.sql` | 10 rutinas de cursores originales. |
| 6 | `06_triggers.sql` | 15 triggers (10 originales + 5 adicionales V2) y funciones auxiliares. |
| 7 | `07_procedimientos.sql` | 10 procedimientos originales. |
| 8 | `08_pruebas.sql` | 63 casos de prueba (50 originales + 8 V2 + 5 landing). |

Los archivos Markdown son documentación, no SQL. El script 09 de evidencias individuales se conserva en la actividad académica anterior. El antiguo incremental 10 no se aplica sobre la V2 consolidada. El 11 es una ruta de actualización alternativa, no un noveno paso de instalación limpia. El incremental crea la tabla y su fila inicial; en la instalación nueva, 01 crea la tabla y 02 carga la fila.

## 3. Cambios históricos de 34 a 36 tablas

- Se agregaron `documentos_legales` y `registros_legales`, con versiones, acciones e historial. No se cargan documentos legales ni aceptaciones permanentes ficticias.
- `personas.id_carrera` admite NULL, pero un trigger exige carrera para estudiantes; docentes y personal administrativo no están obligados.
- Se admite el mismo correo principal e institucional en una cuenta, manteniendo la unicidad cruzada entre cuentas. No se marca automáticamente la verificación.
- Se exige cuenta activa, correos verificados y cédula al crear o pasar un negocio a pendiente/aprobado. El backend debe controlar la pérdida posterior de estos requisitos.
- Se incorporaron `vw_documentos_legales_vigentes`, `vw_ultima_accion_legal_usuario` y `vw_publicaciones_por_carrera`.
- Se mantienen modalidades Flexible/Estricta, pagos externos, entrega y reutilización de productos. No se agregan horarios semanales ni se altera la estructura comercial. No se depende de Supabase Auth.

## 4. Cambio de 36 a 37 tablas: landing configurable

`unibite.configuracion_landing` contiene nueve columnas:

| Columna | Tipo | Regla |
|---|---|---|
| `id_configuracion_landing` | BIGINT | PK, DEFAULT 1, CHECK = 1. |
| `titulo_principal` | VARCHAR(150) | NOT NULL, no vacío. |
| `subtitulo_principal` | VARCHAR(150) | Nullable. |
| `descripcion` | TEXT | NOT NULL, no vacía. |
| `anuncio` | TEXT | Nullable; obligatorio si se muestra. |
| `mostrar_anuncio` | BOOLEAN | NOT NULL, DEFAULT FALSE. |
| `correo_contacto` | VARCHAR(254) | Nullable; validar formato en backend si se informa. |
| `id_usuario` | BIGINT | FK nullable a `usuarios.id_usuario`; ON DELETE RESTRICT, ON UPDATE NO ACTION. |
| `fecha_actualizacion` | TIMESTAMPTZ | NOT NULL, DEFAULT CURRENT_TIMESTAMP. |

La PK fija permite como máximo una fila. La fila inicial es creada por 02 o por 11; el CHECK no impide por sí solo eliminarla. No exponer operaciones ordinarias de creación o eliminación al administrador. La FK identifica al último editor, no demuestra que tenga permisos administrativos; la aplicación deberá validarlos. El usuario es NULL en la inicialización. La fecha se asigna al insertar y el backend debe actualizarla en cada modificación. Se mantiene RLS habilitado y se retira acceso a PUBLIC. Antes de desplegar, definir los permisos del rol de aplicación; no confundir RLS con autorización de usuarios de UniBite.

## 5. Pruebas y conservación de datos

`08_pruebas.sql` requiere los datos demo de 02 sin cambios externos incompatibles. No ejecutarlo en una base con información real. Cada caso revierte sus cambios mediante subtransacción; las secuencias pueden avanzar. La prueba 51 comprueba ahora 37 tablas, 50 FK, 13 vistas y 15 triggers. Los casos 59–63 comprueban configuración inicial, actualización de contenido, registro único, título no vacío y anuncio visible con contenido.

Al finalizar 08, consultar **en la misma sesión de Query Tool**:

```sql
SELECT COUNT(*) AS total_pruebas,
       COUNT(*) FILTER (WHERE resultado = 'OK') AS aprobadas,
       COUNT(*) FILTER (WHERE resultado = 'ERROR') AS errores
FROM pg_temp.resultados_pruebas_unibite;
```

Resultado esperado: 63, 63, 0. Si hay errores:

```sql
SELECT numero, elemento, detalle
FROM pg_temp.resultados_pruebas_unibite
WHERE resultado <> 'OK'
ORDER BY numero;
```

## 6. Comprobación de objetos

```sql
SELECT count(*) AS tablas FROM information_schema.tables
WHERE table_schema='unibite' AND table_type='BASE TABLE';
SELECT count(*) AS vistas FROM information_schema.views WHERE table_schema='unibite';
SELECT count(*) AS claves_foraneas FROM pg_constraint f JOIN pg_class c ON c.oid=f.conrelid
JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='unibite' AND f.contype='f';
SELECT count(*) AS disparadores FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='unibite' AND NOT t.tgisinternal;
SELECT * FROM unibite.configuracion_landing WHERE id_configuracion_landing=1;
```

Esperado: 37 tablas, 13 vistas, 50 FK, 15 triggers y 1 fila de configuración. El inventario académico de 58 elementos programables se conserva: 10 funciones + 13 vistas + 10 cursores + 15 triggers + 10 procedimientos. Los 63 casos de prueba no equivalen a 63 elementos programables.

## 7. Evidencias y límites

El equipo de preparación comprobó el 16/12/2026 en `unibite_db` las 37 tablas, 50 FK y una fila de configuración. La ejecución de 08 devolvió 63 filas; falta confirmar el total de estados OK/ERROR con la consulta de resumen. La instalación consolidada desde cero de esta actualización no se ha repetido. Véase [Verificacion.md](Verificacion.md).

Django tiene 37 modelos registrados por módulos, con `managed=False`. Se comprobó una lectura ORM de la landing; esto no certifica todas las escrituras ni la autorización. No ejecutar migraciones de creación hasta acordar la estrategia. Antes del uso real, configurar roles, RLS, autenticación, autorización, dominio institucional, documentos legales, retención y catálogos definitivos. Mantener la evidencia S5-S7 intacta.

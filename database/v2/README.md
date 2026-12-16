# UniBite — Base de datos V2 (36 tablas)

## Ejecutar en pgAdmin

**Este ZIP contiene los SQL completos, ya consolidados. No necesita Python, un generador, un BAT, GitHub ni el script 10.**

1. Extrae el ZIP.
2. Inicia tu contenedor PostgreSQL (Docker) y conéctate desde pgAdmin.
3. Crea una base de datos nueva, por ejemplo `unibite_v2_pruebas`. No uses la BD de 34 tablas ni una BD con datos reales.
4. En la nueva base, abre Query Tool. Abre el archivo 01 y ejecuta **todo el archivo** (F5, sin seleccionar un fragmento). Repite con 02, 03, 04, 05, 06, 07 y 08, en ese orden. Usa la misma conexión a la base nueva; 08 debe ejecutarse completo en una sola sesión.
5. Si aparece un error de instalación, detente; no continúes con el siguiente archivo. Cada archivo tiene su propia transacción. Para reiniciar desde cero, utiliza otra base nueva, sin borrar la anterior.
6. Al terminar 08, revisa la columna `resultado` y los totales. Se esperan 58 OK y 0 ERROR. Si hay un ERROR, revisa `detalle` y no consideres la V2 aprobada.

| Orden | Archivo | Resultado esperado |
|---|---|---|
| 1 | `01_estructura_unibite.sql` | Esquema `unibite`, 36 tablas, 49 FK, restricciones e índices. |
| 2 | `02_datos_iniciales.sql` | Catálogos y datos demo originales: 6 usuarios, 3 negocios, 4 productos, 5 publicaciones, 10 pedidos y 2 contrapropuestas. |
| 3 | `03_funciones.sql` | 10 funciones originales. |
| 4 | `04_vistas.sql` | 13 vistas (10 originales + 3 nuevas). |
| 5 | `05_cursores.sql` | 10 rutinas de cursores originales. |
| 6 | `06_triggers.sql` | 15 disparadores (10 originales + 5 nuevos) y sus funciones auxiliares. |
| 7 | `07_procedimientos.sql` | 10 procedimientos originales. |
| 8 | `08_pruebas.sql` | Una tabla de resultados de 58 casos (50 originales + 8 adicionales). |

Los archivos Markdown son documentación, no SQL. No existe un paso 09 o 10 para la instalación. El 09 de evidencias individuales no venía en el ZIP original aportado y no es necesario para instalar ni probar la V2; se conserva en el repositorio académico.

## Cambios respecto a la base de 34 tablas

- Nuevas entidades `documentos_legales` y `registros_legales`, con PK BIGINT, dos FK, índices, versiones, acciones e historial. No se insertan documentos o aceptaciones reales o ficticios permanentes.
- Se conserva `personas.id_carrera` nullable y se exige carrera para estudiantes mediante trigger. Docentes y personal administrativo no están obligados.
- Se permite el mismo correo principal e institucional para la misma cuenta, conservando la unicidad cruzada entre cuentas. No se marca automáticamente la verificación.
- Se exige cuenta activa, correos verificados y cédula al crear un negocio pendiente/aprobado o cambiarlo a esos estados. El backend deberá controlar la pérdida posterior de estos requisitos.
- Se añaden vistas `vw_documentos_legales_vigentes`, `vw_ultima_accion_legal_usuario` y `vw_publicaciones_por_carrera`.
- Se mantienen las modalidades Flexible/Estricta y las reglas de pedidos, pagos externos, entrega y reutilización de productos. No se agregan horarios semanales ni se altera la estructura comercial original.
- Se mantienen las 34 tablas anteriores. No se incorpora Django Admin. El esquema no depende de Supabase Auth.

## Pruebas y conservación

El 08 requiere los datos demo de 02 sin modificaciones externas. Cada caso revierte sus cambios por subtransacción; las secuencias de identidad pueden avanzar. La prueba final muestra los 58 resultados juntos. No ejecutar 08 en una base con datos reales. Los casos adicionales comprueban estructura, carrera, correos, requisitos de negocio, versiones legales, eventos legales, revocaciones y recomendaciones por carrera.

## Verificación realizada y límites

Se verificó estáticamente el contenido de los ocho SQL originales mediante sus SHA Git, los puntos de integración, el recuento de objetos y las 49 relaciones del documento de cardinalidades contra las declaraciones de FK. Las funciones, cursores y procedimientos originales se conservan byte por byte. Los 50 cuerpos de prueba originales se conservaron y se añadieron ocho pruebas, con una única transacción de pruebas y una consulta final. Los datos demo de 02 fueron conservados porque cumplen las nuevas condiciones; no se ha cambiado su carga.

**No se ha ejecutado el SQL consolidado en PostgreSQL**: este entorno no dispone del servidor ni de Docker. Los 58 OK son el resultado esperado, no un resultado certificado. Tampoco se ha certificado la sintaxis/semántica mediante el motor ni la seguridad de producción. La primera ejecución se debe hacer en la base de pruebas indicada.

## Comprobación opcional de objetos

```sql
SELECT count(*) AS tablas FROM information_schema.tables
WHERE table_schema='unibite' AND table_type='BASE TABLE';
SELECT count(*) AS vistas FROM information_schema.views WHERE table_schema='unibite';
SELECT count(*) AS claves_foraneas FROM pg_constraint f JOIN pg_class c ON c.oid=f.conrelid
JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='unibite' AND f.contype='f';
SELECT count(*) AS disparadores FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='unibite' AND NOT t.tgisinternal;
```

Se esperan 36 tablas, 13 vistas, 49 FK y 15 triggers. Los 58 elementos programables siguen el criterio académico: 10 funciones + 13 vistas + 10 cursores + 15 triggers + 10 procedimientos; no cuenta aparte las funciones auxiliares de disparadores.

## Siguiente etapa del proyecto (no forma parte de esta instalación)

Python + Django + Django REST Framework + Django ORM + PostgreSQL en Docker, sin Django Admin. Integrar modelos y migraciones para reconstruir el esquema, incluyendo SQL personalizado. No ejecutar simultáneamente las migraciones de creación y los SQL de instalación sobre el mismo esquema. Mantener la evidencia S5-S7 en GitHub sin cambios. Antes del uso real, configurar permisos y RLS del rol backend, validar el dominio institucional, gestionar pérdida de requisitos, verificar autenticación/autorización, definir reglas de consentimiento por finalidad y retención/supresión, redactar los documentos legales reales y preparar catálogos reales. La carga 02 incluye datos ficticios y no es una carga de producción.

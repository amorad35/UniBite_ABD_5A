# Base de datos de UniBite

Proyecto académico de Administración de Bases de Datos — 5A. UniBite conecta emprendimientos estudiantiles de alimentos y bebidas con compradores universitarios para la publicación de productos y gestión de pedidos.

## Requisitos

- PostgreSQL 15 o superior; para la actividad se utilizó el SQL Editor de Supabase.
- Base de datos de pruebas y permisos para crear esquemas, tablas y rutinas.
- Esquema independiente `unibite`, sin dependencia de Supabase Auth.

## Orden de ejecución

En una instalación nueva, ejecutar los archivos 01 al 07 completos y en el orden indicado. Los archivos 01 y 02 son de instalación inicial; no repetirlos sobre una base ya poblada. El archivo 08 se ejecuta completo para la evaluación automatizada y el archivo 09 se ejecuta por casos individuales.

| Archivo | Contenido |
| --- | --- |
| `01_estructura_unibite.sql` | 34 tablas, claves, restricciones e índices. |
| `02_datos_iniciales.sql` | Catálogos y datos ficticios de prueba. |
| `03_funciones.sql` | 10 funciones de cálculo y validación. |
| `04_vistas.sql` | 10 vistas de consulta. |
| `05_cursores.sql` | 10 rutinas PL/pgSQL con cursores explícitos. |
| `06_triggers.sql` | 10 disparadores y sus funciones auxiliares. |
| `07_procedimientos.sql` | 10 procedimientos almacenados. |
| `08_pruebas.sql` | Suite automatizada de 50 casos de prueba funcionales. |
| `09_evidencias_individuales.sql` | 50 bloques complementarios de comprobación individual y obtención de evidencias. |

En Supabase, utilizar **SQL Editor > New query > Run**. Para las pruebas se requieren los datos originales del archivo 02. Las pruebas revierten sus cambios comerciales; las secuencias de identidad pueden avanzar.

## Evidencias individuales

El archivo `09_evidencias_individuales.sql` complementa la suite automatizada sin sustituir ni modificar el archivo 08. Conserva la numeración original de los casos y sigue el orden de presentación del informe académico.

| Categoría | Casos de prueba |
| --- | --- |
| Funciones | CP-01 al CP-10 |
| Disparadores | CP-31 al CP-40 |
| Cursores | CP-21 al CP-30 |
| Vistas | CP-11 al CP-20 |
| Procedimientos almacenados | CP-41 al CP-50 |

Para reproducir una evidencia, copiar un bloque completo del caso correspondiente y ejecutarlo en un solo Run. No ejecutar el archivo 09 completo de una sola vez para obtener las capturas. Las consultas muestran valores y registros concretos; las pruebas de escritura utilizan subtransacciones para revertir los cambios y, cuando corresponde, muestran los estados anterior, posterior y restaurado. Las fechas se ajustan temporalmente en los casos que lo requieren. Las tablas de evidencia son temporales y pertenecen a la sesión. Ante un error inesperado en un bloque con `BEGIN`, ejecutar `ROLLBACK` si la sesión lo requiere.

Los 50 casos individuales se comprobaron en Supabase. El archivo 09 reúne una versión consolidada de los bloques utilizados; esta versión no se ha vuelto a ejecutar íntegramente ni se ha validado nuevamente caso por caso.

## Resultados de la actividad

Según las evidencias de ejecución en Supabase:

| Elemento | Creados | Pruebas exitosas en la suite | Casos individuales comprobados |
| --- | ---: | ---: | ---: |
| Funciones | 10 | 10 | 10 |
| Vistas | 10 | 10 | 10 |
| Cursores | 10 | 10 | 10 |
| Disparadores | 10 | 10 | 10 |
| Procedimientos almacenados | 10 | 10 | 10 |
| **Total** | **50** | **50** | **50** |

Resultado de la suite: `total_ok = 50`, `total_error = 0`. La creación de la estructura devolvió 34 tablas; la carga inicial devolvió 6 usuarios, 3 negocios, 4 productos, 5 publicaciones, 10 pedidos y 2 contrapropuestas. Las 50 evidencias individuales y sus interpretaciones se documentan en el informe académico del Grupo 5.

## Alcance y seguridad

Los datos y credenciales de prueba son ficticios. No publicar contraseñas, claves de API, secretos ni cadenas de conexión reales. En Supabase se eligió habilitar RLS al crear las tablas; esa opción del panel no sustituye la configuración de permisos y políticas necesaria para un despliegue real. Las rutinas comerciales se destinan a un administrador o backend confiable. La autenticación, la generación y custodia de credenciales de entrega y la programación automática de expiraciones requieren integración adicional. Las 50 pruebas verifican los casos previstos, no certifican preparación para producción. La entidad de reseñas se reserva para una ampliación futura.

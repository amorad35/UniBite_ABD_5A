# Base de datos de UniBite

Proyecto académico de Administración de Bases de Datos — 5A. UniBite conecta emprendimientos estudiantiles de alimentos y bebidas con compradores universitarios para la publicación de productos y gestión de pedidos.

## Requisitos

- PostgreSQL 15 o superior; para la actividad se utilizó el SQL Editor de Supabase.
- Base de datos de pruebas y permisos para crear esquemas, tablas y rutinas.
- Esquema independiente `unibite`, sin dependencia de Supabase Auth.

## Orden de ejecución

Ejecutar cada archivo completo en el orden indicado, en una instalación nueva. Los archivos 01 y 02 son de instalación inicial; no repetirlos sobre una base ya poblada.

| Archivo | Contenido |
| --- | --- |
| `01_estructura_unibite.sql` | 34 tablas, claves, restricciones e índices. |
| `02_datos_iniciales.sql` | Catálogos y datos ficticios de prueba. |
| `03_funciones.sql` | 10 funciones de cálculo y validación. |
| `04_vistas.sql` | 10 vistas de consulta. |
| `05_cursores.sql` | 10 rutinas PL/pgSQL con cursores explícitos. |
| `06_triggers.sql` | 10 disparadores y sus funciones auxiliares. |
| `07_procedimientos.sql` | 10 procedimientos almacenados. |
| `08_pruebas.sql` | 50 casos de prueba funcionales. |

En Supabase, utilizar **SQL Editor > New query > Run**. Para las pruebas se requieren los datos originales del archivo 02. Las pruebas revierten sus cambios comerciales; las secuencias de identidad pueden avanzar.

## Resultados de la actividad

Según las evidencias de ejecución en Supabase del 12 de diciembre de 2026:

| Elemento | Creados | Pruebas exitosas |
| --- | ---: | ---: |
| Funciones | 10 | 10 |
| Vistas | 10 | 10 |
| Cursores | 10 | 10 |
| Triggers | 10 | 10 |
| Procedimientos almacenados | 10 | 10 |
| **Total** | **50** | **50** |

Resultado de la suite: `total_ok = 50`, `total_error = 0`. La creación de la estructura devolvió 34 tablas; la carga inicial devolvió 6 usuarios, 3 negocios, 4 productos, 5 publicaciones, 10 pedidos y 2 contrapropuestas.

## Alcance y seguridad

Los datos y credenciales de prueba son ficticios. No publicar contraseñas, claves de API, secretos ni cadenas de conexión reales. En Supabase se eligió habilitar RLS al crear las tablas; esa opción del panel no sustituye la configuración de permisos y políticas necesaria para un despliegue real. Las rutinas comerciales se destinan a un administrador o backend confiable. La autenticación, la generación y custodia de credenciales de entrega y la programación automática de expiraciones requieren integración adicional. Las 50 pruebas verifican los casos previstos, no certifican preparación para producción. La entidad de reseñas se reserva para una ampliación futura.

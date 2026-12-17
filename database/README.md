# Base de datos — UniBite

PostgreSQL 18 en Docker Compose, esquema dedicado `unibite`. La referencia vigente para desarrollo es `v2/`, con 37 tablas y 50 claves foráneas tras incorporar la configuración de la landing page.

## Carpetas

- `v2/`: SQL consolidados 01–08, actualización incremental 11, cardinalidades y verificación.
- `actividad_s5_s7/`: scripts y evidencias de la actividad académica anterior; conservar sin cambios.
- `migrations/`: scripts versionados históricos o de apoyo; no mezclar con la instalación V2 sin revisar su alcance.
- `seeds/`: registros ficticios de prueba de etapas anteriores o de apoyo.
- `scripts/`: consultas y SQL auxiliares.

Consultar [Base de datos V2](v2/README.md) antes de ejecutar SQL. Para una base vacía, usar 01–08 de V2. Para una instalación V2 de 36 tablas y 49 FK, respaldar y ejecutar 11 una sola vez. No repetir el incremental en una base de 37 tablas ni instalar 01 y 02 sobre una base existente. No aplicar 11 sobre el modelo histórico de 34 tablas.

Los archivos SQL se versionan en Git. Los datos de PostgreSQL permanecen en los volúmenes locales de Docker; no se sincronizan con GitHub. Docker no ejecuta automáticamente los scripts del repositorio. No eliminar volúmenes para actualizar el esquema ni incluir datos personales reales en pruebas. Los modelos de Django utilizan `managed = False` durante esta etapa; no ejecutar migraciones de creación sobre el esquema instalado.

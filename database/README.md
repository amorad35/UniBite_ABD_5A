# Base de datos — UniBite

PostgreSQL 18 en Docker Compose; esquema `unibite`.

- [`v3/`](v3/README.md): instalación inicial V3.1 (40 tablas, 54 FK) mediante migraciones para el objetivo frontend V3.3.
- [`v2/`](v2/README.md): instalación histórica de 37 tablas y 50 FK.
- `actividad_s5_s7/`: evidencia académica anterior; conservar intacta.
- `migrations/`, `seeds/`, `scripts/`: archivos históricos o auxiliares.

La instalación nueva se hace con Django, que ejecuta los SQL consolidados y
registra los modelos. No ejecutar los SQL manualmente además de migrar.
Los scripts de prueba requieren una BD aislada (ver V3).
Las BD preexistentes necesitan una revisión y una ruta de actualización
separada. Git comparte archivos; los datos siguen en Docker. No eliminar
volúmenes ni versionar datos personales o credenciales.

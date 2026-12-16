# UniBite — Administración de Bases de Datos, 5.º A

**UTEQ · Ingeniería de Software · Grupo 5**

UniBite es una plataforma web en desarrollo para que estudiantes universitarios descubran y soliciten alimentos publicados por otros estudiantes emprendedores.

## Arquitectura y tecnologías

Arquitectura cliente-servidor organizada en capas: frontend, backend y base de datos. El frontend se comunica con el backend mediante una API REST con JSON; no accede directamente a PostgreSQL.

| Componente | Tecnología |
|---|---|
| Backend | Python 3.14.7 y Django 5.2.20 |
| API REST | Django REST Framework 3.18.3 |
| Acceso a datos | Django ORM, Psycopg 3.3.10 y SQL/PLpgSQL |
| Base de datos | PostgreSQL 18 |
| Entorno local | Docker Compose y pgAdmin 4 |
| Control de versiones | Git y GitHub |

Las versiones de las dependencias Python están registradas en `backend/requirements.txt`. No se utilizará Django Admin. Las interfaces administrativas serán propias del proyecto. La tecnología definitiva del frontend no se ratifica en este README; se conserva el frontend anterior como referencia reutilizable.

## Organización

- `frontend/`: interfaces web, vistas, componentes y comunicación con la API.
- `backend/`: proyecto Django, configuración, dependencias y modelos de referencia. El código C# anterior permanece durante la transición, pero no constituye el backend vigente.
- `database/`: scripts SQL, migraciones y datos de prueba. `database/v2/` contiene la versión consolidada; `database/actividad_s5_s7/` conserva el trabajo académico anterior.
- `docs/`: requisitos, diagramas, pruebas, evidencias, entregas y documentación del equipo.
- `infra/`: archivos complementarios de infraestructura y Docker.
- `tests/`: pruebas generales y de integración.
- `scripts/`: tareas auxiliares del equipo.
- `compose.yaml`: entorno local de PostgreSQL.
- `.env.example`: plantilla de configuración sin credenciales reales.

## Estado al 15 de diciembre de 2026

- Base de datos V2 instalada localmente: 36 tablas, 49 relaciones mediante claves foráneas documentadas y 58 elementos programables conforme al inventario académico.
- Suite SQL local ejecutada: 58 pruebas OK y 0 errores registrados.
- Entorno virtual Python, dependencias y proyecto Django base configurados. Conexión real a PostgreSQL y comprobación inicial de Django verificadas en el equipo de preparación.
- Modelos ORM generados mediante `inspectdb` y revisados; todavía no registrados como modelos activos ni probados en ejecución como ORM.
- Pendientes: reproducir el entorno en los equipos de los integrantes, acordar la distribución de módulos, integración ORM, estrategia de migraciones, API, autenticación, interfaces y pruebas de la aplicación Python.

Supabase se conserva únicamente como referencia de las actividades académicas previas. El desarrollo definitivo utiliza PostgreSQL directamente.

## Instalación local

Seguir la guía completa: [Preparación del entorno de desarrollo](docs/ENTORNO_DESARROLLO.md). Incluye instrucciones para Windows, macOS y Linux, instalación de dependencias, variables privadas, carga de SQL y comprobaciones.

El archivo `compose.yaml` inicia únicamente PostgreSQL 18. Para una instalación nueva, configurar primero `.env` a partir de `.env.example` y ejecutar `docker compose up -d db`. Si ya existe un contenedor de UniBite, comprobar su estado y configuración antes de recrearlo. El puerto predeterminado es 5433; se puede configurar otro puerto libre (5434 en el equipo de preparación). Cada integrante mantiene su propia base de datos local.

Instalar `database/v2/01_estructura_unibite.sql` a `08_pruebas.sql` en orden, sobre una base inicialmente vacía, siguiendo [el README de la base de datos](database/v2/README.md). No aplicar el script incremental 10 sobre esta versión consolidada ni volver a cargar estructura o datos iniciales sobre una instalación existente. No ejecutar `makemigrations` ni `migrate` hasta acordar la estrategia de integración.

Para detener el contenedor, usar `docker compose stop db`. No eliminar volúmenes ni ejecutar `docker compose down -v`, porque podría perderse la información local.

## Trabajo en equipo

1. Integrar la rama de preparación `feature/base-python-v2` a `main` mediante un Pull Request revisado.
2. Actualizar `main` y reproducir el entorno en cada computadora siguiendo la guía.
3. Crear ramas por funcionalidad asignada desde `main` actualizada.
4. Realizar commits, publicar los cambios y abrir Pull Requests para revisión.

No trabajar directamente en `main`. No subir `.env`, `.venv/`, contraseñas, tokens, respaldos privados ni datos personales reales. Compartir código, scripts, dependencias y documentación, no las bases locales.

## Documentación

- [Guía de entorno de desarrollo](docs/ENTORNO_DESARROLLO.md).
- [Backend](backend/README.md).
- [Base de datos V2](database/v2/README.md).
- [Cardinalidades V2](database/v2/Cardinalidades.md).
- Documentación inicial: `docs/02-requisitos/alcance.md` y `docs/02-requisitos/reglas-negocio.md`. Para decisiones vigentes, consultar la especificación integral V2 acordada por el equipo y el SQL consolidado; los documentos iniciales pueden contener decisiones superadas.

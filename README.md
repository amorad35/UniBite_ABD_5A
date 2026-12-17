# UniBite — Administración de Bases de Datos, 5.º A

**UTEQ · Ingeniería de Software · Grupo 5**
**Actualización del 16 de diciembre de 2026**

UniBite es una plataforma web en desarrollo para que estudiantes universitarios descubran y soliciten alimentos publicados por emprendimientos de su comunidad.

## Arquitectura y tecnologías

Arquitectura cliente-servidor por capas. El frontend consume una API REST con JSON; no accede directamente a PostgreSQL.

| Componente | Tecnología |
|---|---|
| Backend | Python 3.14.7 y Django 5.2.20 |
| API REST | Django REST Framework 3.18.3 |
| Acceso a datos | Django ORM, Psycopg 3.3.10 y SQL/PLpgSQL |
| Base de datos | PostgreSQL 18 |
| Entorno local | Docker Compose y pgAdmin 4 |
| Control de versiones | Git y GitHub |

Las dependencias se encuentran en `backend/requirements.txt`. No se utilizará Django Admin: las interfaces administrativas serán propias. El frontend anterior permanece como referencia; el prototipo V2.3 en HTML, CSS y JavaScript es un insumo para la integración futura, que todavía no se considera realizada.

## Organización

- `backend/config/`: configuración y rutas principales de Django.
- `backend/apps/`: diez aplicaciones Django por dominio y un paquete de utilidades de infraestructura de base de datos. Los modelos activos se encuentran en los `models.py` de cada aplicación.
- `backend/modelos_inspeccion.py` y `backend/modelos_unibite_revisados.py`: referencias de inspección y revisión; no registrar como modelos activos adicionales.
- `backend/src/`: código C# anterior conservado como referencia histórica; no es el backend activo.
- `frontend/`: interfaces y futura comunicación con la API.
- `database/v2/`: esquema consolidado vigente, datos demo, elementos programables y pruebas SQL.
- `database/actividad_s5_s7/`: evidencia académica histórica, que no debe modificarse para esta actualización.
- `docs/`: requisitos, diseño, evidencias y guía del entorno.
- `infra/`, `scripts/`, `tests/`: infraestructura, herramientas auxiliares y pruebas generales.
- `compose.yaml`, `.env.example`: contenedor PostgreSQL y plantilla de variables privadas.

## Estado al 16 de diciembre de 2026

En el equipo de preparación y en la rama `landing-configurable` se ha comprobado:

- 37 tablas físicas y 50 claves foráneas en `unibite_db`, esquema `unibite`.
- Una fila inicial de `configuracion_landing`, destinada a contenidos públicos editables desde el futuro panel administrativo.
- Se conservan los 58 elementos programables del inventario académico V2 (10 funciones, 13 vistas, 10 rutinas de cursores, 15 triggers y 10 procedimientos).
- La suite ampliada devolvió 63 filas de resultados en pgAdmin. La aprobación de las 63 requiere confirmar el resumen de estados; no se da por comprobado el total de errores con la captura disponible.
- Django registra 37 modelos propios en diez aplicaciones. `manage.py check` no reportó problemas y la lectura ORM de la configuración de la landing devolvió `Un buen antojo empieza cerca.`

Pendientes: revisión de los cambios y Pull Request, reproducción de la instalación por el grupo, actualización del DER, definición de autenticación y autorización, API, integración de frontend y pruebas de aplicación. La existencia de los modelos no implica que los módulos estén programados. La landing todavía no es configurable desde una interfaz funcional.

Supabase se conserva como referencia de las actividades académicas anteriores. El desarrollo vigente utiliza PostgreSQL directamente.

## Instalación y actualización local

Consultar la [guía de entorno](docs/ENTORNO_DESARROLLO.md) y el [README de la base de datos](database/v2/README.md).

- **Base vacía:** ejecutar los SQL consolidados 01–08 en orden. No ejecutar después el incremental 11.
- **Base V2 de 36 tablas y 49 FK:** respaldar los datos y ejecutar una sola vez `database/v2/11_configuracion_landing.sql`. No repetir 01 ni 02. Ejecutar 08 únicamente sobre datos demo compatibles.
- **Base ya actualizada a 37 tablas y 50 FK:** no repetir 01, 02 ni 11; verificar estructura y conexión.
- **Base antigua de 34 tablas u otra estructura:** no aplicar 11 directamente. Coordinar una actualización compatible con el responsable de BD.

El puerto predeterminado de PostgreSQL es 5433; el equipo de preparación utiliza 5434. Conservar la configuración local funcional. Docker no ejecuta los SQL automáticamente. No ejecutar `makemigrations` ni `migrate` hasta definir la estrategia de migraciones y autenticación. No eliminar volúmenes con `docker compose down -v`.

## Trabajo en equipo

1. Revisar e integrar `landing-configurable` a `main` mediante Pull Request; no darlo por fusionado antes de comprobarlo.
2. Actualizar `main` y reproducir el entorno local según la guía.
3. Crear ramas por funcionalidad desde `main` actualizada y acordar los contratos API y cambios de BD.
4. Hacer commits pequeños, pruebas positivas y negativas, publicar los cambios y abrir Pull Requests revisados.

No trabajar directamente en `main`. No subir `.env`, `.venv/`, `__pycache__/`, contraseñas, tokens, respaldos privados o datos personales reales. Cada compañero conserva su propia base local. Git comparte código y documentación, no los datos del contenedor.

## Documentación

- [Guía de entorno](docs/ENTORNO_DESARROLLO.md).
- [Backend modular](backend/README.md).
- [Base de datos](database/README.md) y [SQL V2](database/v2/README.md).
- [Cardinalidades](database/v2/Cardinalidades.md) y [verificación](database/v2/Verificacion.md).
- Los documentos iniciales `docs/02-requisitos/alcance.md` y `docs/02-requisitos/reglas-negocio.md` pueden contener decisiones históricas; consultar la especificación integral V2 y los cambios acordados posteriormente.

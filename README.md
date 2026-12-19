# UniBite — Administración de Bases de Datos, 5.º A

**UTEQ · Ingeniería de Software · Grupo 5**
**Transición de V2.8 a V3.3 · Fase 1: base de datos**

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

Las dependencias se encuentran en `backend/requirements.txt`. No se utilizará Django Admin. La interfaz integrada V2.8 continúa activa durante el desarrollo progresivo de V3.3.

## Organización

- `backend/config/`: configuración y rutas principales de Django.
- `backend/apps/`: diez aplicaciones Django por dominio y un paquete de utilidades de infraestructura de base de datos. Los modelos activos se encuentran en los `models.py` de cada aplicación.
- `backend/modelos_inspeccion.py` y `backend/modelos_unibite_revisados.py`: referencias de inspección y revisión; no registrar como modelos activos adicionales.
- `backend/src/`: código C# anterior conservado como referencia histórica; no es el backend activo.
- `frontend/`: interfaces; `v2_8/` continúa activa.
- `database/v2/`: esquema histórico de 37 tablas.
- `database/v3/`: esquema consolidado V3.1 para el frontend objetivo V3.3; 40 tablas, 54 FK y migraciones.
- `database/actividad_s5_s7/`: evidencia académica histórica, que no debe modificarse para esta actualización.
- `docs/`: requisitos, diseño, evidencias y guía del entorno.
- `infra/`, `scripts/`, `tests/`: infraestructura, herramientas auxiliares y pruebas generales.
- `compose.yaml`, `.env.example`: contenedor PostgreSQL y plantilla de variables privadas.

## Estado de la transición

La V2.8 tiene servicios de acceso, landing, catálogo, productos y publicaciones.
La fase 1 prepara una base de 40 tablas y 54 claves foráneas mediante migraciones
Django y SQL/PLpgSQL. No integra por sí sola las nuevas funcionalidades de V3.3.
Pedidos, pagos, verificación de entrega, administración ampliada y otros módulos
se incorporarán con sus pruebas y Pull Requests independientes.

Supabase se conserva como evidencia de las actividades académicas anteriores.

## Instalación local

Seguir la [guía de entorno](docs/ENTORNO_DESARROLLO.md). Para una BD nueva sin
esquema `unibite`, ejecutar `manage.py migrate` una vez con Docker activo.
Los SQL V3.1 se instalan desde la migración, no desde pgAdmin adicionalmente.
Una base con esquema previo necesita una ruta de actualización específica;
no usar `--fake` ni borrar volúmenes para adaptar los datos.
El puerto local predeterminado sigue siendo 5433.

## Trabajo en equipo

1. Revisar e integrar la rama de BD a `main` mediante Pull Request.
2. Actualizar `main` y reproducir el entorno local según la guía.
3. Crear ramas por funcionalidad desde `main` actualizada y acordar los contratos API y cambios de BD.
4. Hacer commits pequeños, pruebas positivas y negativas, publicar los cambios y abrir Pull Requests revisados.

No trabajar directamente en `main`. No subir `.env`, `.venv/`, `__pycache__/`, contraseñas, tokens, respaldos privados o datos personales reales. Cada compañero conserva su propia base local. Git comparte código y documentación, no los datos del contenedor.

## Documentación

- [Guía de entorno](docs/ENTORNO_DESARROLLO.md).
- [Backend modular](backend/README.md).
- [Base de datos](database/README.md) y [SQL V3.1](database/v3/README.md).
- [Cardinalidades](database/v2/Cardinalidades.md) y [verificación](database/v2/Verificacion.md).
- Los documentos iniciales `docs/02-requisitos/alcance.md` y `docs/02-requisitos/reglas-negocio.md` pueden contener decisiones históricas; consultar la especificación integral V2 y los cambios acordados posteriormente.

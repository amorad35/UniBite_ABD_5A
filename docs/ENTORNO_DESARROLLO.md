# UniBite V2 — Preparación y actualización del entorno de desarrollo

**UTEQ · Ingeniería de Software · Grupo 5**
**16 de diciembre de 2026 · 37 tablas y backend modular**

La guía permite reproducir el entorno compartido. Se ha comprobado en el equipo inicial la conexión a PostgreSQL, los 37 modelos registrados y la consulta ORM de la landing. La API y la integración de interfaz aún están pendientes.

## 1. Herramientas necesarias

- Git y GitHub Desktop (o Git desde terminal).
- Visual Studio Code con Python y Pylance.
- Python 3.14, preferiblemente 3.14.7 como en el entorno base.
- Docker Desktop con Docker Compose.
- pgAdmin 4.

Tecnologías: Django 5.2.20, Django REST Framework 3.18.3, Django ORM, Psycopg 3.3.10, PostgreSQL 18 y SQL/PLpgSQL. No se utilizará Django Admin; el código C# previo no es el backend activo.

## 2. Obtener o actualizar el repositorio

En GitHub Desktop, clonar `UniBite_ABD_5A` si no existe una copia local. Si ya existe, guardar los cambios propios, seleccionar `main`, ejecutar Fetch origin y Pull origin si corresponde. La actualización de 37 tablas estará en `main` cuando se revise y fusione el Pull Request de `landing-configurable`. No asumir que ya fue integrado ni desarrollar sobre `main` directamente.

Abrir la carpeta raíz del repositorio en VS Code. Ejecutar allí los comandos de terminal de esta guía; utilizar pgAdmin para los SQL.

## 3. Preparar Python (solo si hace falta)

Windows, PowerShell:

```powershell
# Crear únicamente si no existe .venv
py -3.14 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.\.venv\Scripts\python.exe -m pip check
```

macOS/Linux:

```bash
# Crear únicamente si no existe .venv
python3.14 -m venv .venv
./.venv/bin/python -m pip install -r backend/requirements.txt
./.venv/bin/python -m pip check
```

Si el entorno ya funciona y las dependencias no cambiaron, no es necesario recrearlo. Seleccionar el intérprete de `.venv` en VS Code. Comunicar incompatibilidades de versiones antes de cambiar las dependencias compartidas.

## 4. Configuración privada

Copiar `.env.example` a `.env` únicamente si no existe. Conservar las credenciales y el puerto local que ya funcionan.

```dotenv
POSTGRES_DB=unibite_db
POSTGRES_USER=unibite_user
POSTGRES_PASSWORD=reemplazar_por_una_clave_segura
POSTGRES_PORT=5433
POSTGRES_HOST=127.0.0.1
DJANGO_SECRET_KEY=reemplazar_por_una_clave_propia
```

El puerto predeterminado es 5433; el equipo inicial utiliza 5434. La contraseña debe corresponder al servidor PostgreSQL ya inicializado; editar `.env` no cambia por sí solo la contraseña del servidor. Generar una clave propia únicamente si aún no se dispone de ella (no rotar una clave funcional innecesariamente):

```powershell
.\.venv\Scripts\python.exe -c "import secrets; from dotenv import set_key; set_key('.env', 'DJANGO_SECRET_KEY', secrets.token_urlsafe(48))"
```

En macOS/Linux, usar `./.venv/bin/python`. Nunca subir `.env`, contraseñas ni claves a GitHub.

## 5. PostgreSQL: elegir instalación o actualización

Iniciar Docker Desktop. Desde VS Code, verificar el contenedor:

```text
docker compose ps
```

Si el servicio está detenido, ejecutar `docker compose up -d db`. No recrear innecesariamente un contenedor funcional ni eliminar sus volúmenes. Conectar pgAdmin al host y puerto indicados en `.env`.

En pgAdmin, abrir Query Tool sobre la base local que utilizará Django. Comprobar:

```sql
SELECT current_database(), current_user;
SELECT COUNT(*) AS total_tablas
FROM information_schema.tables
WHERE table_schema='unibite' AND table_type='BASE TABLE';
SELECT COUNT(*) AS total_fk
FROM pg_constraint f JOIN pg_class c ON c.oid=f.conrelid
JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='unibite' AND f.contype='f';
```

### A. Ya tiene la V2 de 36 tablas y 49 FK

Respaldar la base local. En pgAdmin, abrir el archivo `database/v2/11_configuracion_landing.sql` con el icono de carpeta de Query Tool (o copiar todo el SQL desde VS Code). Ejecutar el archivo completo con F5. No ejecutar 01 o 02 sobre esa base. Comprobar los nuevos recuentos y la fila inicial. El incremental es de una sola aplicación.

### B. Ya tiene 37 tablas y 50 FK

No ejecutar 01, 02 ni 11. Comprobar los recuentos y el registro de landing. Continuar con Django.

### C. Instalación nueva en una base vacía

Utilizar los SQL consolidados de `database/v2/`, en este orden. No aplicar el incremental 11 al finalizar.

| Orden | Archivo | Contenido |
|---|---|---|
| 1 | `01_estructura_unibite.sql` | 37 tablas, 50 FK |
| 2 | `02_datos_iniciales.sql` | Catálogos, datos demo y configuración inicial |
| 3 | `03_funciones.sql` | Funciones |
| 4 | `04_vistas.sql` | Vistas |
| 5 | `05_cursores.sql` | Cursores |
| 6 | `06_triggers.sql` | Triggers |
| 7 | `07_procedimientos.sql` | Procedimientos |
| 8 | `08_pruebas.sql` | 63 casos SQL |

Ejecutar cada archivo completo, uno a uno, en pgAdmin. Si hay un error, detenerse y revisar el detalle. Si una instalación contiene 34 tablas u otra versión, coordinar con el equipo: el incremental 11 está destinado únicamente a la V2 de 36 tablas.

### Comprobaciones de la base actualizada

Los recuentos anteriores deben devolver 37 tablas y 50 FK. Verificar además:

```sql
SELECT * FROM unibite.configuracion_landing WHERE id_configuracion_landing=1;
```

Se espera una fila con el contenido inicial (o vigente). Ejecutar 08 solo sobre una base de desarrollo con datos demo originales compatibles, nunca con datos reales. Las secuencias de identidad pueden avanzar aunque los cambios de los casos se reviertan. Después de ejecutar 08, consultar en la misma sesión de Query Tool:

```sql
SELECT COUNT(*) AS total_pruebas,
       COUNT(*) FILTER (WHERE resultado='OK') AS aprobadas,
       COUNT(*) FILTER (WHERE resultado='ERROR') AS errores
FROM pg_temp.resultados_pruebas_unibite;
```

Resultado esperado: 63, 63, 0. Si hay errores, revisar `detalle` y comunicarlo al equipo. No volver a ejecutar la carga inicial para corregirlos. Los 58 elementos programables no deben confundirse con los 63 casos de prueba. Más información en [Base de datos V2](../database/v2/README.md).

## 6. Comprobar Django y ORM

En la terminal de VS Code (PowerShell), desde la raíz:

```powershell
.\.venv\Scripts\python.exe backend/manage.py check
.\.venv\Scripts\python.exe backend/manage.py shell -c "from django.db import connection; c=connection.cursor(); c.execute('SELECT current_database(), current_user, current_schema()'); print(c.fetchone()); c.close()"
.\.venv\Scripts\python.exe backend/manage.py shell -c "from django.apps import apps; print(sum(len(list(a.get_models())) for a in apps.get_app_configs() if a.name.startswith('apps.')))"
.\.venv\Scripts\python.exe backend/manage.py shell -c "from apps.landing.models import ConfiguracionLanding; print(ConfiguracionLanding.objects.get(pk=1).titulo_principal)"
```

En macOS/Linux, sustituir la ruta al intérprete por `./.venv/bin/python`. Resultados esperados: check sin incidencias, conexión a la base configurada y esquema `unibite`, 37 modelos propios y título `Un buen antojo empieza cerca.` o el título vigente. Django puede anunciar más objetos importados en shell debido a sus aplicaciones internas; el conteo específico es el de 37.

## 7. Backend modular y alcance de esta etapa

- `backend/apps/`: usuarios, emprendimientos, productos, publicaciones, pedidos, notificaciones, auditoria, resenas, legal y landing; diez aplicaciones registradas en `backend/config/settings.py`.
- `backend/apps/infraestructura_bd/`: paquete auxiliar no registrado como aplicación Django.
- Los modelos activos están en `backend/apps/<modulo>/models.py`. Conservan `managed=False` y referencias entre aplicaciones por nombre de app y clase.
- Los archivos `backend/modelos_inspeccion.py` y `backend/modelos_unibite_revisados.py` quedan como referencia. No registrarlos o importarlos como modelos activos adicionales.
- Los archivos de servicios, serializers, views, permisos, rutas y pruebas están preparados como estructura base. Todavía falta desarrollar la lógica e integrar las API.

No volver a ejecutar el organizador si `backend/apps/` ya existe. No ejecutar `makemigrations` ni `migrate` hasta definir conjuntamente la estrategia de integración y autenticación. No modificar el esquema ni duplicar modelos por iniciativa individual. Consultar el [README del backend](../backend/README.md).

## 8. Trabajo en equipo

Después de revisar e integrar la rama de actualización, cada integrante actualiza `main`, comprueba su base local y ejecuta los comandos de verificación. Crear ramas por funcionalidad desde la versión actualizada; realizar commits pequeños, pruebas y Pull Requests revisados. No subir `.env`, `.venv`, `__pycache__`, contraseñas, respaldos privados ni datos personales reales.

El entorno se considera reproducido cuando PostgreSQL está activo, existen 37 tablas y 50 FK, se verifica la configuración inicial, `pip check` y Django no presentan problemas, se registran 37 modelos y el ORM consulta la landing. Para datos demo, confirmar también 63 OK y 0 errores. No equivale a una aplicación terminada ni a una certificación de seguridad.

Para detener PostgreSQL cuando no se use: `docker compose stop db`. No ejecutar `docker compose down -v`.

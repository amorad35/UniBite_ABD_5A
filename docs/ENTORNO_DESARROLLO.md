# UniBite V2 — Preparación del entorno de desarrollo

**UTEQ · Ingeniería de Software · Grupo 5**

Esta guía permite reproducir el entorno común de desarrollo de UniBite. La configuración inicial fue comprobada en Windows con Python 3.14.7, Django 5.2.20 y PostgreSQL 18. La aplicación todavía no está implementada en Python.

## 1. Herramientas necesarias

- Git y GitHub Desktop (o Git desde terminal).
- Visual Studio Code con las extensiones Python y Pylance.
- Python 3.14, preferiblemente la misma versión utilizada en el entorno base.
- Docker Desktop con Docker Compose.
- pgAdmin 4.

Tecnologías del proyecto: Python, Django, Django REST Framework, Django ORM, Psycopg, PostgreSQL y SQL/PLpgSQL. No se utilizará Django Admin. El código C# anterior se conserva como referencia histórica durante la transición, no como backend activo.

## 2. Obtener el repositorio

En GitHub Desktop, clonar `UniBite_ABD_5A` si aún no se tiene. Si ya existe una copia local, comprobar que no haya cambios pendientes y actualizar `main` mediante Fetch origin y Pull origin. Estas instrucciones aplican una vez integrado el Pull Request de la rama `feature/base-python-v2` en `main`.

Abrir el repositorio en VS Code. Ejecutar los comandos desde su carpeta raíz.

## 3. Preparar Python

En Windows (PowerShell):

```powershell
py -3.14 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.\.venv\Scripts\python.exe -m pip check
```

En macOS o Linux, si Python 3.14 está instalado:

```bash
python3.14 -m venv .venv
./.venv/bin/python -m pip install -r backend/requirements.txt
./.venv/bin/python -m pip check
```

En VS Code, seleccionar el intérprete Python del entorno `.venv`. Si una dependencia fijada no dispone de una distribución compatible con el sistema operativo, comunicarlo al equipo antes de cambiar sus versiones.

## 4. Configuración privada

Si no existe un archivo `.env`, copiar `.env.example` a `.env`. Si ya existe, revisar sus variables sin sobrescribir las credenciales locales.

Variables requeridas:

```dotenv
POSTGRES_DB=unibite_db
POSTGRES_USER=unibite_user
POSTGRES_PASSWORD=reemplazar_por_una_clave_segura
POSTGRES_PORT=5433
POSTGRES_HOST=127.0.0.1
DJANGO_SECRET_KEY=reemplazar_por_una_clave_propia
```

Sustituir los valores de ejemplo únicamente en `.env`. El puerto 5433 es el valor predeterminado del repositorio; el entorno local de Erick utiliza 5434. Si un contenedor existente usa otro puerto, conservar ese puerto. En un contenedor ya inicializado, usar la contraseña real de PostgreSQL; modificar `.env` no cambia por sí solo la contraseña del servidor.

Generar una clave secreta individual, sin imprimirla, desde PowerShell:

```powershell
.\.venv\Scripts\python.exe -c "import secrets; from dotenv import set_key; set_key('.env', 'DJANGO_SECRET_KEY', secrets.token_urlsafe(48))"
```

En macOS/Linux, sustituir `.\.venv\Scripts\python.exe` por `./.venv/bin/python`.

Nunca subir `.env`, `.venv`, contraseñas ni claves secretas a GitHub.

## 5. Preparar PostgreSQL 18

Iniciar Docker Desktop. Consultar los contenedores existentes:

```text
docker ps -a
```

Para una instalación nueva, con `.env` configurado y el puerto libre, ejecutar desde la raíz:

```text
docker compose up -d db
docker compose ps
```

Si ya existe un contenedor funcional de UniBite, no es necesario recrearlo. No eliminar volúmenes ni bases de datos anteriores. Conectar pgAdmin al host y puerto configurados en `.env`, utilizando el usuario y la contraseña locales.

En una base vacía, instalar los scripts de `database/v2/` siguiendo su README, en orden del 01 al 08. Docker puede haber creado automáticamente la base `unibite_db`; comprobar su contenido antes de instalar. Si contiene tablas o datos anteriores, realizar un respaldo y utilizar una base vacía independiente, coordinando su nombre en `.env`. No repetir los scripts de estructura o datos iniciales sobre una base ya instalada. No aplicar el script incremental 10 a esta versión consolidada.

| Archivo | Contenido |
|---|---|
| `01_estructura_unibite.sql` | Estructura de 36 tablas |
| `02_datos_iniciales.sql` | Datos iniciales y ficticios |
| `03_funciones.sql` | Funciones |
| `04_vistas.sql` | Vistas |
| `05_cursores.sql` | Cursores |
| `06_triggers.sql` | Triggers |
| `07_procedimientos.sql` | Procedimientos |
| `08_pruebas.sql` | Suite de 58 pruebas |

Ejecutar los archivos completos, uno a uno, revisando los mensajes. Si hay un error, detenerse y comunicarlo al equipo.

Comprobar las tablas:

```sql
SELECT COUNT(*) AS total_tablas
FROM information_schema.tables
WHERE table_schema = 'unibite'
  AND table_type = 'BASE TABLE';
```

Resultado esperado: 36. Tras ejecutar el script 08, en la misma sesión de Query Tool:

```sql
SELECT resultado, COUNT(*) AS cantidad
FROM pg_temp.resultados_pruebas_unibite
GROUP BY resultado;
```

Resultado esperado: OK, 58; sin otros estados. Los datos son ficticios y no constituyen cuentas de autenticación real.

## 6. Comprobar Django

En Windows:

```powershell
.\.venv\Scripts\python.exe backend/manage.py check
.\.venv\Scripts\python.exe backend/manage.py shell -c "from django.db import connection; c=connection.cursor(); c.execute('SELECT current_database(), current_user, current_schema()'); print(c.fetchone()); c.close()"
```

En macOS/Linux, usar `./.venv/bin/python` en ambos comandos.

Para la configuración estándar, se espera `System check identified no issues (0 silenced).` y `('unibite_db', 'unibite_user', 'unibite')`. Si se usa una base local con otro nombre, el primer valor de la tupla será distinto.

## 7. Archivos de modelos y alcance de esta etapa

- `backend/modelos_inspeccion.py`: salida original de `inspectdb`, conservada como referencia.
- `backend/modelos_unibite_revisados.py`: borrador revisado de los 36 modelos, que corrige dos relaciones y representa defaults y restricciones específicas. Todavía no está registrado como aplicación Django ni validado en ejecución como ORM.
- `backend/config/` y `backend/manage.py`: proyecto Django base y configuración de acceso a PostgreSQL.
- `database/v2/`: scripts consolidados, fuente de referencia para el esquema físico.

No ejecutar `makemigrations` ni `migrate` todavía. No crear aplicaciones Django independientes ni duplicar modelos antes de acordar la distribución de módulos, autenticación y estrategia de migraciones. No cambiar las 36 tablas ni sus cardinalidades por iniciativa individual.

## 8. Trabajo en equipo

Cuando el proyecto base esté integrado en `main` y cada integrante haya comprobado su entorno local, crear una rama por funcionalidad asignada desde `main` actualizada. Realizar commits pequeños, publicar la rama y abrir un Pull Request para revisión. No programar directamente en `main`.

Cada integrante mantiene su propia base de datos local. GitHub comparte código, scripts, documentación y dependencias, no las contraseñas ni los datos locales.

La preparación inicial se considera reproducida cuando Docker funciona, las 36 tablas están instaladas, las 58 pruebas SQL aprueban, `pip check` no informa conflictos y Django se conecta al esquema `unibite`. Esto no equivale a haber terminado la aplicación ni sus pruebas de integración.

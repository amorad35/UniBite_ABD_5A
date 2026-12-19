# UniBite — Preparación del entorno durante la transición V2.8 → V3.3

**UTEQ · Ingeniería de Software · Grupo 5**
**Fase 1 · 40 tablas y migraciones**

Esta guía permite reproducir una base de desarrollo nueva mediante Django.
Se conservan Docker PostgreSQL, los archivos privados de entorno y la V2.8
activa; las funcionalidades de V3.3 se integran por módulos.

## 1. Herramientas necesarias

- Git y GitHub Desktop (o Git desde terminal).
- Visual Studio Code con Python y Pylance.
- Python 3.14, preferiblemente 3.14.7 como en el entorno base.
- Docker Desktop con Docker Compose.
- pgAdmin 4.

Tecnologías: Django 5.2.20, Django REST Framework 3.18.3, Django ORM, Psycopg 3.3.10, PostgreSQL 18 y SQL/PLpgSQL. No se utilizará Django Admin; el código C# previo no es el backend activo.

## 2. Obtener o actualizar el repositorio

En GitHub Desktop, clonar `UniBite_ABD_5A` si no existe una copia local. Si ya existe, guardar los cambios propios, seleccionar `main`, ejecutar Fetch origin y Pull origin si corresponde. Trabajar desde la rama de actualización revisada; no desarrollar sobre `main` directamente.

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

## 5. Comprobar PostgreSQL y Django

En VS Code (PowerShell), desde la raíz del repositorio, iniciar Docker Desktop:

```powershell
docker compose up -d db
docker compose ps
.\.venv\Scripts\python.exe backend/manage.py check
.\.venv\Scripts\python.exe backend/manage.py shell -c "from django.db import connection; connection.ensure_connection(); print('Conexion correcta')"
docker compose exec db psql -U unibite_user -d unibite_db -c "SELECT to_regnamespace('unibite') AS esquema;"
```

Ajustar el usuario y la base en el último comando si difieren de la plantilla.
La consulta es de lectura. Si devuelve un nombre de esquema, detenerse:
una instalación anterior o un esquema preparado requieren revisar sus objetos.
No borrar datos ni ejecutar `--fake`. Si devuelve nulo, se puede revisar
el plan de instalación limpia. Mantener el puerto externo 5433 y el volumen.

## 6. Instalación nueva mediante Django

Solo después de revisar los cambios y confirmar que la base es nueva:

```powershell
.\.venv\Scripts\python.exe backend/manage.py migrate --plan
.\.venv\Scripts\python.exe backend/manage.py migrate
.\.venv\Scripts\python.exe backend/manage.py makemigrations --check --dry-run
.\.venv\Scripts\python.exe scripts/verificar_bd_v31.py
.\.venv\Scripts\python.exe backend/manage.py showmigrations
```

El comando `migrate --plan` muestra operaciones sin crear tablas.
`migrate` crea el esquema mediante la migración inicial, no requiere
importar SQL en pgAdmin. Solo carga catálogos indispensables, no usuarios
ni pedidos ficticios. La tabla técnica `django_migrations` se registra
en el esquema `public` en una base nueva; no se suma a las 40 de negocio.
`makemigrations --check --dry-run` consulta si se necesitan cambios y
no escribe archivos; no es una comparación física completa de PostgreSQL.

Resultado esperado de la verificación: 40 tablas, 54 FK, 40 modelos
consultables y sin migraciones pendientes. Repetir `migrate` no debe
recrear ni duplicar registros. Las pruebas SQL académicas con datos ficticios
requieren una BD separada; ver [pruebas V3.1](../database/v3/pruebas/README.md).

## 7. Backend y frontend

```powershell
.\.venv\Scripts\python.exe backend/manage.py test apps.productos.tests apps.publicaciones.tests apps.productos.tests_fotos
.\.venv\Scripts\python.exe backend/manage.py runserver
```

Abrir http://127.0.0.1:8000/. Se mantiene `frontend/v2_8`; todavía no se ha
integrado V3.3. La landing y el catálogo pueden aparecer sin productos
porque la migración no crea cuentas ni registros ficticios. Los servicios
de V2.8 se conservan. Para pruebas de servicios posteriores se prepararán
datos de desarrollo controlados. El alias `config.settings_sin_migraciones`
se conserva para comandos antiguos, ahora con la configuración activa.
El servidor de desarrollo no es un despliegue de producción.

## 8. Trabajo en equipo

Cada integrante mantiene su .env y su volumen local. Crear ramas desde
la base compartida actualizada. Probar, publicar y abrir Pull Request para
revisión. No subir secretos, .venv, datos personales, respaldos o archivos
de caché. No editar los SQL históricos usados por migraciones publicadas.
Detener con `docker compose stop db` si hace falta. No usar `down -v`.

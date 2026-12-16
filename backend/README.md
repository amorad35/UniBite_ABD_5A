# Backend — UniBite V2

El backend de UniBite se desarrollará en Python con Django y Django REST Framework. Gestionará la API, la autenticación, los permisos, las validaciones y las reglas de negocio establecidas en la especificación integral V2.

El frontend se comunicará con el backend mediante la API REST, nunca directamente con PostgreSQL. Django ORM y SQL/PLpgSQL se utilizarán de manera complementaria. No se utilizará Django Admin.

## Estructura actual

| Archivo o carpeta | Propósito |
|---|---|
| `config/` | Configuración general del proyecto Django, rutas y puntos de entrada ASGI/WSGI. |
| `manage.py` | Comandos de administración del proyecto Django. |
| `requirements.txt` | Versiones de las dependencias compartidas. |
| `modelos_inspeccion.py` | Modelos originales generados mediante `inspectdb`. |
| `modelos_unibite_revisados.py` | Borrador revisado de los 36 modelos, aún no registrado en Django ni validado como ORM en ejecución. |
| `src/` | Estructura previa y código C# conservado durante la transición; no es el backend activo de Python. |
| `tests/` | Espacio para pruebas del backend. |

No ejecutar directamente los archivos de modelos ni importar ambos como modelos activos. Su integración y organización se acordarán antes de programar los módulos.

## Configuración y comprobación

Consultar [la guía de entorno](../docs/ENTORNO_DESARROLLO.md) para instalar PostgreSQL, configurar `.env` y cargar los scripts SQL V2. Los siguientes comandos se ejecutan desde la raíz del repositorio en Windows (PowerShell):

```powershell
# Solo si el entorno virtual todavía no existe
py -3.14 -m venv .venv

# Instalar dependencias y comprobarlas
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.\.venv\Scripts\python.exe -m pip check

# Comprobar Django y la conexión real a PostgreSQL
.\.venv\Scripts\python.exe backend/manage.py check
.\.venv\Scripts\python.exe backend/manage.py shell -c "from django.db import connection; c=connection.cursor(); c.execute('SELECT current_database(), current_user, current_schema()'); print(c.fetchone()); c.close()"
```

En macOS o Linux, crear el entorno con `python3.14 -m venv .venv` y utilizar `./.venv/bin/python` en lugar de la ruta de Python para Windows.

Resultado esperado para la configuración estándar:

```text
No broken requirements found.
System check identified no issues (0 silenced).
('unibite_db', 'unibite_user', 'unibite')
```

Si se utiliza otro nombre de base local, el primer valor de la tupla será diferente. Las credenciales se leen desde `.env` en la raíz del repositorio. No incluirlas en `settings.py` ni subirlas a GitHub.

## Desarrollo posterior

La organización inicial proponía dominios como autenticación, usuarios, emprendimientos, publicaciones, solicitudes, pedidos, entregas y administración. La distribución definitiva de módulos y ramas se realizará conforme a la especificación V2 y a las responsabilidades acordadas por los cinco integrantes.

El esquema físico se encuentra en `../database/v2/`. Los 36 modelos revisados conservan `managed = False` como medida de integración inicial; eso no impide escribir registros mediante ORM una vez registrados. Los triggers, vistas, cursores, funciones, procedimientos y restricciones físicas permanecen en PostgreSQL.

No ejecutar `makemigrations` ni `migrate` todavía. Antes se debe decidir cómo registrar los modelos, integrar la autenticación existente y reproducir el esquema mediante migraciones sin duplicar tablas o perder restricciones.

**Estado:** proyecto base y conexión comprobados en el equipo inicial. Las funcionalidades de negocio, la API Python, las pruebas de integración y la configuración de los demás integrantes aún están pendientes.

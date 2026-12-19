# Backend modular — UniBite (transición a V3.3)

El backend utiliza Python, Django y Django REST Framework. Django ORM y SQL/PLpgSQL se complementan. El frontend accede mediante API REST, nunca directamente a PostgreSQL. No se utilizará Django Admin.

## Estructura vigente

| Archivo o carpeta | Propósito |
|---|---|
| `config/` | Configuración, rutas principales, ASGI y WSGI. |
| `apps/` | Aplicaciones Django organizadas por dominio. |
| `manage.py` | Comandos de administración del proyecto. |
| `requirements.txt` | Dependencias compartidas. |
| `modelos_inspeccion.py` | Referencia de la estructura inspeccionada con `inspectdb`. |
| `modelos_unibite_revisados.py` | Referencia consolidada de los 37 modelos revisados. |
| `src/` | Código C# anterior, conservado como referencia histórica. |
| `tests/` | Pruebas generales del backend. |

## Aplicaciones y modelos

Las diez aplicaciones de dominio y la infraestructura se registran en `config/settings.py`. Los nombres de las clases se conservan para mantener el mapeo con las tablas físicas.

| Aplicación | Modelos | Cantidad |
|---|---|---:|
| `apps.usuarios` | Facultades, Carreras, CodigosVerificacion, Permisos, Personas, Roles, RolesPermisos, TiposPersona, TiposVerificacion, Usuarios, UsuariosRoles | 11 |
| `apps.emprendimientos` | EstadosNegocio, ModalidadesPago, Negocios, NegociosModalidadesPago, SolicitudesNegocio | 5 |
| `apps.productos` | Categorias, ImagenesProductos, Productos, VariantesProducto | 4 |
| `apps.publicaciones` | DetallePublicacion, LugaresEntrega, Publicaciones, TiposDisponibilidad | 4 |
| `apps.pedidos` | ConfirmacionesEntrega, Contrapropuestas, DetalleContrapropuesta, DetallePedido, EstadosPedido, HistorialEstadosPedido, Pedidos | 7 |
| `apps.notificaciones` | Notificaciones | 1 |
| `apps.auditoria` | Auditoria, TiposAccionAuditoria | 2 |
| `apps.resenas` | ResenasProductos | 1 |
| `apps.legal` | DocumentosLegales, RegistrosLegales | 2 |
| `apps.landing` | ConfiguracionLanding, SeccionesLanding, RecomendacionesLanding | 3 |
| **Total** | | **40** |

`apps/infraestructura_bd/` es la aplicación de infraestructura que instala las rutinas SQL mediante migraciones. No contiene modelos propios.

## Organización interna

```text
apps/<modulo>/
├── __init__.py
├── apps.py
├── migrations/
├── models.py
├── services.py
├── serializers.py
├── views.py
├── urls.py
├── permissions.py
└── tests.py
```

`models.py` contiene los modelos activos. `services.py` contendrá lógica de negocio; `serializers.py`, validación y transformación de datos; `views.py` y `urls.py`, endpoints; `permissions.py`, autorización; y `tests.py`, pruebas del módulo. Los módulos de usuarios, publicaciones, productos y landing tienen servicios y rutas implementados parcialmente en V2.8; otros aún son iniciales.

Los modelos usan `managed = True`. La migración física inicial reside en
`infraestructura_bd` y registra las tablas y rutinas nativas; las migraciones
de dominio registran el estado de modelos con `SeparateDatabaseAndState`
sin duplicar el DDL. En cambios posteriores revisar SQL, restricciones,
triggers y estado ORM antes de aplicar migraciones. Las FK entre aplicaciones se expresan mediante referencias como `'usuarios.Usuarios'`. No duplicar modelos entre aplicaciones ni importar los archivos consolidados de referencia como modelos activos. Las restricciones, RLS y rutinas físicas siguen en SQL. Las tres PK compuestas se conservan; su uso en API y autenticación requiere revisión específica. El modelo `Usuarios` existente no es automáticamente el usuario autenticable de Django.

## Configuración y comprobación

Seguir [la guía de entorno](../docs/ENTORNO_DESARROLLO.md). Desde la raíz del repositorio (PowerShell):

```powershell
.\.venv\Scripts\python.exe -m pip check
.\.venv\Scripts\python.exe backend/manage.py check
.\.venv\Scripts\python.exe backend/manage.py shell -c "from django.db import connection; c=connection.cursor(); c.execute('SELECT current_database(), current_user, current_schema()'); print(c.fetchone()); c.close()"
.\.venv\Scripts\python.exe backend/manage.py shell -c "from django.apps import apps; print(sum(len(list(a.get_models())) for a in apps.get_app_configs() if a.name.startswith('apps.')))"
.\.venv\Scripts\python.exe backend/manage.py shell -c "from apps.landing.models import ConfiguracionLanding; print(ConfiguracionLanding.objects.get(pk=1).titulo_principal)"
```

En macOS/Linux, sustituir `.\.venv\Scripts\python.exe` por `./.venv/bin/python`.

Resultados esperados: dependencias sin conflictos, check sin problemas, conexión al esquema `unibite`, 40 modelos propios y título inicial `Un buen antojo empieza cerca.` (o el título vigente si se modificó legítimamente).

## Landing configurable

La tabla `unibite.configuracion_landing` mantiene como máximo una fila, con PK fija 1. La FK opcional identifica al último usuario que editó el contenido. La API pública deberá exponer únicamente el contenido permitido, sin identificadores internos ni metadatos innecesarios. La API de escritura deberá comprobar autenticación y permisos de administración, validar datos, tomar el usuario desde la sesión/token validado y actualizar la fecha. No aceptar del cliente un identificador de administrador como prueba de autorización. RLS habilitado por sí solo no sustituye esta autorización, y el propietario o superusuario puede omitir RLS.

## Desarrollo posterior

La integración de V3.3 continúa por módulos. Consultar
[la guía de entorno](../docs/ENTORNO_DESARROLLO.md) para migrar una base
nueva. No ejecutar el organizador inicial sobre las aplicaciones existentes.
No editar migraciones publicadas ni crear tablas duplicadas.
No se requiere Django Admin.

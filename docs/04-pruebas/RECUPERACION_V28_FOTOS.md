# UniBite V2.8: recuperación de interfaces y fotos reales

Aplicar sobre la rama integracion-frontend-v28 después de UniBite_Publicaciones_Cierre.zip.
No sustituye el frontend completo ni altera las 37 tablas. Conserva el panel administrativo y la versión simulada del ZIP original. Recupera el patrón de tarjetas, búsqueda y cajones por etapas del original para las operaciones integradas. No habilita controles sin API: variantes seleccionables, edición de datos, eliminación, archivo, ingredientes, pedidos y administración avanzada siguen pendientes.

## Instalación (PowerShell en raíz)
1. Detener Django. Extraer en la raíz, aceptar reemplazo.
2. `.\.venv\Scripts\python.exe -m pip install "Pillow>=12.0,<13"`
3. `.\.venv\Scripts\python.exe backend/manage.py check --settings=config.settings_sin_migraciones`
4. `.\.venv\Scripts\python.exe backend/manage.py test apps.productos.tests apps.publicaciones.tests apps.productos.tests_fotos --settings=config.settings_sin_migraciones`
5. `.\.venv\Scripts\python.exe backend/manage.py shell --settings=config.settings_sin_migraciones -c "exec(open('scripts/verificar_fotos_demo.py', encoding='utf-8').read())"`
6. `.\.venv\Scripts\python.exe backend/manage.py runserver --noreload --settings=config.settings_sin_migraciones`

## Prueba manual
Ana > Mis productos > Sandwich de pollo > Editar fotos > seleccionar foto principal y hasta 3 adicionales > Guardar fotos. Abrir catálogo y Ctrl+F5. No repetir la publicación. También se pueden cargar fotos opcionales al crear un producto o una publicación. Al publicar con una foto nueva, se reemplaza la galería activa de ese producto (todas sus ofertas comparten foto). Las imágenes anteriores quedan inactivas para conservar registros; sus archivos no se eliminan automáticamente.

## Almacenamiento
Archivos JPEG procesados localmente bajo uploads/productos/ (ignorado por Git); rutas en imagenes_productos. No subir fotos personales a GitHub. Para compartir la demo, los archivos y registros locales deben trasladarse por separado o cargarse en cada equipo. Las fotos se sirven solo en desarrollo DEBUG. El almacenamiento productivo y la limpieza de archivos históricos quedan pendientes. No usar en producción.

## Evidencias
39 pruebas previas y 15 pruebas nuevas aprobaron en entorno aislado con SQLite de configuración (sin acceso a BD local, pruebas unitarias con mocks). Validación de sintaxis JS con Node. No se logró completar una prueba de navegador en el entorno remoto; ejecutar comprobación local de 5 casos y prueba manual. No se ejecutaron migraciones ni se hicieron cambios en GitHub.

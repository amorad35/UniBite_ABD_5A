# UniBite — cierre del flujo productos, publicaciones y catálogo

## Instalación

En la rama actual de integración, detener Django (Ctrl+C) y extraer el ZIP en la raíz del repositorio. Aceptar reemplazar los archivos indicados. No contiene configuración, modelos, SQL DDL ni credenciales. Conservar las 37 tablas y los módulos de administración y productos. Ejecutar desde la raíz en PowerShell:

```powershell
.\.venv\Scripts\python.exe backend/manage.py check --settings=config.settings_sin_migraciones
.\.venv\Scripts\python.exe backend/manage.py test apps.publicaciones.tests apps.productos.tests --settings=config.settings_sin_migraciones --verbosity 2
.\.venv\Scripts\python.exe backend/manage.py shell --settings=config.settings_sin_migraciones -c "exec(open('scripts/verificar_publicaciones_demo.py', encoding='utf-8').read())"
.\.venv\Scripts\python.exe backend/manage.py runserver --noreload --settings=config.settings_sin_migraciones
```

Pruebas unitarias: 39 (16 nuevas + 23 de productos), ejecutadas en un entorno aislado con configuración SQLite en memoria, sin acceso a la BD. El script de integración contiene 15 comprobaciones pendientes de ejecutar en PostgreSQL local; requiere los datos ficticios existentes. Revierte la publicación y su detalle al terminar, aunque las secuencias de identificadores pueden avanzar.

## Demostración

Entrar con la cuenta de Ana (`unibite.demo1@example.invalid`) y contraseña previamente configurada. Seleccionar Publicaciones en el menú lateral. Elegir Sandwich de pollo, título `Sandwich de pollo para el campus`, disponibilidad Estricta, cantidad 20 y Biblioteca. Conservar los cuatro plazos propuestos (futuros y ordenados), marcar mostrar unidades y publicar. El precio se toma del producto; si existen variantes, se incorporan todas las activas con su precio. El módulo incluye creación y consulta, no edición, cierre, borradores, eliminación ni selección individual de variantes. El catálogo público debe mostrar la nueva oferta con 20 unidades y precio desde $2,50, si se conservó el precio original. Un producto sin foto propia muestra un marcador genérico. Las cuatro rutas ficticias de imágenes se traducen a los recursos originales de V2.8.

## Tres elementos programables

En pgAdmin, sobre `unibite_db`, ejecutar (consulta de solo lectura):

```sql
-- 1. Auditoría automática de productos
SELECT a.id_auditoria, t.codigo_tipo_accion_auditoria AS accion,
       a.registro_auditoria, a.datos_nuevos_auditoria, a.fecha_auditoria
FROM unibite.auditoria a
JOIN unibite.tipos_accion_auditoria t USING (id_tipo_accion_auditoria)
WHERE a.tabla_auditoria='productos'
  AND a.datos_nuevos_auditoria->>'nombre_producto'='Sandwich de pollo'
ORDER BY a.id_auditoria DESC;

-- 2. Función de disponibilidad
SELECT id_publicacion, titulo_publicacion,
       unibite.fn_calcular_stock_disponible(id_publicacion) AS disponibles
FROM unibite.publicaciones
WHERE titulo_publicacion='Sandwich de pollo para el campus';

-- 3. Vista del catálogo público
SELECT * FROM unibite.vw_publicaciones_disponibles
WHERE titulo_publicacion='Sandwich de pollo para el campus';
```

El trigger `trg_auditar_producto` se activa con el registro del producto; la función calcula las unidades disponibles y la vista determina si la oferta puede mostrarse. Las tres consultas permiten preparar evidencias de la presentación. No insertar pedidos ficticios ni modificar las reglas SQL para la demostración.

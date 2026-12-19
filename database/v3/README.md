# UniBite — BD V3.1 consolidada (objetivo frontend V3.3)

Base nueva: 40 tablas de negocio, 54 claves foráneas, esquema `unibite`.
No hay una modificación de esquema exclusiva de V3.3: las reglas V3.1
se incorporan a los archivos iniciales. Se conserva `database/v2` y la
actividad S5–S7 como evidencia histórica.

La instalación del proyecto será por Django (ver guía de Fase 1).
Los SQL 01, 02a, 03–07 son la fuente histórica de la migración
`infraestructura_bd.0001_base_v31`. **No ejecutarlos manualmente además
de migrate. No editarlos tras publicar la migración; crear una nueva
migración para cada ajuste.** El instalador verifica su huella SHA-256
(normalizando CRLF de Windows). El 02a no crea usuarios ficticios.

| Archivo | Responsabilidad |
| --- | --- |
| 01 | Esquema, tablas, restricciones, índices y generador de código público |
| 02a | Catálogos indispensables, roles/permisos, configuración y secciones de Inicio |
| 03 | Funciones, incluyendo validación de credenciales de entrega |
| 04 | Vistas, incluyendo facultades y carreras |
| 05 | Rutinas de cursores |
| 06 | Disparadores y funciones auxiliares |
| 07 | Procedimientos, incluido pago, verificación, confirmación y regeneración de códigos |

La versión 37→40 y el ajuste V3.1 incremental se reservan para bases
preexistentes; **no se necesitan en una base vacía**, y no forman parte
de esta ruta. Si algún integrante ya tiene registros en una base V2,
V3 o un esquema `unibite` existente, no debe seguir la instalación
limpia sin revisar su caso. No se borran datos ni volúmenes.

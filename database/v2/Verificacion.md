# Control de integridad y verificación — UniBite V2

## 1. Actualización del 16 de diciembre de 2026

Rama de trabajo: `landing-configurable`. La actualización incorpora una tabla de configuración global de la landing y organiza los modelos Django por aplicaciones. No altera las 36 tablas anteriores ni añade elementos programables al inventario académico.

| Indicador | V2 anterior | V2 actualizada | Evidencia / estado |
|---|---:|---:|---|
| Tablas físicas | 36 | 37 | Confirmado en pgAdmin. |
| Claves foráneas | 49 | 50 | Confirmado en pgAdmin. |
| Columnas totales del modelo | 248 | 257 | Recuento previsto: 248 + 9; confirmar en catálogo. |
| Elementos programables | 58 | 58 | Inventario conservado; 03–07 no se debían modificar. |
| Casos SQL | 58 | 63 | Se observaron 63 filas de resultados en pgAdmin; falta confirmar resumen OK/ERROR. |
| Modelos propios registrados en Django | 0 | 37 | Confirmado mediante conteo de aplicaciones `apps.*`. |
| Aplicaciones propias previstas | — | 10 | Organización del script modular. |

Comprobaciones adicionales observadas: una fila inicial con PK 1; `manage.py check` sin incidencias; consulta ORM de `ConfiguracionLanding.objects.get(pk=1).titulo_principal` con resultado `Un buen antojo empieza cerca.` Estas evidencias corresponden al equipo local, no a los cinco equipos ni al despliegue.

## 2. Alcance y controles pendientes

- Verificar el total de los 63 casos en la sesión de pgAdmin en la que se ejecutó 08; si la sesión se cerró, volver a ejecutar 08 únicamente en una base con datos demo compatibles.
- Confirmar que la instalación consolidada 01–08 y el incremental 11 son rutas alternativas que reproducen el mismo esquema. La instalación limpia ampliada no se ha ejecutado nuevamente; la ruta incremental sí se comprobó localmente.
- Revisar el DER y los archivos del Pull Request. No afirmar que se fusionó con `main` hasta comprobarlo.
- La lectura ORM no certifica las escrituras, autenticación, autorización ni integración de frontend. La FK del editor y RLS no garantizan por sí solos que solo los administradores de UniBite puedan actualizar la landing.

```sql
SELECT COUNT(*) AS total_pruebas,
       COUNT(*) FILTER (WHERE resultado='OK') AS aprobadas,
       COUNT(*) FILTER (WHERE resultado='ERROR') AS errores
FROM pg_temp.resultados_pruebas_unibite;
```

Meta: 63, 63, 0. Registrar los resultados efectivamente obtenidos, no solo la meta.

```sql
SELECT COUNT(*) AS columnas
FROM information_schema.columns c
JOIN information_schema.tables t
  ON t.table_catalog=c.table_catalog
 AND t.table_schema=c.table_schema
 AND t.table_name=c.table_name
WHERE c.table_schema='unibite' AND t.table_type='BASE TABLE';
```

## 3. Huellas SHA-256 de la versión actualizada

Los hashes de 01, 02, 08 y 11 dependen del contenido exacto guardado localmente, incluyendo codificación y saltos de línea. No se dispone de los archivos locales modificados para certificarlos aquí. Generarlos desde la raíz del repositorio en PowerShell, después de guardar los archivos y antes de publicar:

```powershell
Get-ChildItem database/v2 -Filter '*.sql' | Sort-Object Name | ForEach-Object {
    $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $_.FullName).Hash.ToLowerInvariant()
    "| ``$($_.Name)`` | ``$hash`` |"
}
```

En macOS/Linux, utilizar `shasum -a 256 database/v2/*.sql`. Conservar la salida para actualizar el registro de verificación si el equipo requiere hashes actuales. No presentar las huellas históricas siguientes como las de los archivos nuevos.

## 4. Historial: control de integridad previo (36 tablas)

Fuente histórica: ZIP `UniBite_database (1).zip` y `Verificacion.md` anterior de la rama `main`. Se preservan las huellas previamente documentadas, sin recalcularlas ni atribuirlas a la versión de 37 tablas.

| Archivo original | SHA Git histórico |
|---|---|
| `01_estructura_unibite.sql` | `8b5aed0628db4858d06fed50d317d7974865f2ef` |
| `02_datos_iniciales.sql` | `b7eb7737925fb801c5089236773e536eb725ea7f` |
| `03_funciones.sql` | `dc8d01c88a81a01195da0987c1b0436fefdfeb3d` |
| `04_vistas.sql` | `065c100e57f9a931109354b19cd84e170473de2b` |
| `05_cursores.sql` | `d91c791b95e51655d00c6a7eef08fc95aef3e896` |
| `06_triggers.sql` | `6ce42c053cfe779f8bd82915793eb0b87905c81d` |
| `07_procedimientos.sql` | `45d34ca7a633d5e08b892709fdfe174c9057bcf0` |
| `08_pruebas.sql` | `d821c85b05c237074756d0c11f67a2bff455f757` |

La comprobación estática histórica documentó 36 CREATE TABLE, 49 REFERENCES, 13 vistas, 15 disparadores, 10 funciones, 10 rutinas de cursores y 10 procedimientos. Se conservaron 03, 05 y 07 byte por byte respecto a los originales, y se añadieron los casos 51–58 a los 50 originales. La actualización de landing conserva esas rutinas y añade los casos 59–63; el caso 51 se ajusta a los recuentos actuales.

| Archivo consolidado anterior | SHA-256 histórico |
|---|---|
| `01_estructura_unibite.sql` | `50c8d3be17b9771d049b53b483555f50f7b829623ed1a16660ac2cc7e822f5ed` |
| `02_datos_iniciales.sql` | `e2f19c912e5189bfe08321995ca1a8d3332f88d01065ca91e8cb002e93849235` |
| `03_funciones.sql` | `4b2dcc6f8c52571766d6a8a05d358a9ddc3336392473c2ae476b10423188352e` |
| `04_vistas.sql` | `34df3a607cfbad5be001226453941d25194b2546ff0c119529aab47f6df78fc1` |
| `05_cursores.sql` | `e4e26a400988d0f7c30cfedb77df142f1e70e2c05b70a96813fcafd20d5b5c37` |
| `06_triggers.sql` | `cdb0e91a94f0909082114e2d0ffe8917ebc3b22b2cc017020e596b29fecb0626` |
| `07_procedimientos.sql` | `d2847e2395f8b5530b8249b857e46ef9ac29973fcdf150640e322dd570861aec` |
| `08_pruebas.sql` | `d788e50848aa003a83c3b12751f8ff122e2e09a1dfed1089e8eaadbec3956b96` |

# Control de integridad de la entrega

Fuente: ZIP original aportado, `UniBite_database (1).zip`.

| Archivo original | SHA Git |
|---|---|
| `01_estructura_unibite.sql` | `8b5aed0628db4858d06fed50d317d7974865f2ef` |
| `02_datos_iniciales.sql` | `b7eb7737925fb801c5089236773e536eb725ea7f` |
| `03_funciones.sql` | `dc8d01c88a81a01195da0987c1b0436fefdfeb3d` |
| `04_vistas.sql` | `065c100e57f9a931109354b19cd84e170473de2b` |
| `05_cursores.sql` | `d91c791b95e51655d00c6a7eef08fc95aef3e896` |
| `06_triggers.sql` | `6ce42c053cfe779f8bd82915793eb0b87905c81d` |
| `07_procedimientos.sql` | `45d34ca7a633d5e08b892709fdfe174c9057bcf0` |
| `08_pruebas.sql` | `d821c85b05c237074756d0c11f67a2bff455f757` |

## Comprobaciones estáticas

- 36 CREATE TABLE; 49 declaraciones REFERENCES; 13 vistas; 15 disparadores; 10 funciones de cálculo; 10 rutinas de cursor; 10 procedimientos.
- Las 49 filas de Cardinalidades.md coinciden con las FK, nulabilidad y unicidad de las declaraciones SQL.
- Los archivos 03, 05 y 07 coinciden byte a byte con los originales.
- Cada SQL contiene una transacción de nivel superior con BEGIN y COMMIT; delimitadores $$ emparejados.
- 08 conserva los 50 cuerpos de casos originales y añade los casos 51–58.
- No se ha comprobado la ejecución mediante PostgreSQL ni se afirma que las pruebas hayan aprobado.

## SHA-256 de los SQL consolidados

| Archivo | SHA-256 |
|---|---|
| `01_estructura_unibite.sql` | `50c8d3be17b9771d049b53b483555f50f7b829623ed1a16660ac2cc7e822f5ed` |
| `02_datos_iniciales.sql` | `e2f19c912e5189bfe08321995ca1a8d3332f88d01065ca91e8cb002e93849235` |
| `03_funciones.sql` | `4b2dcc6f8c52571766d6a8a05d358a9ddc3336392473c2ae476b10423188352e` |
| `04_vistas.sql` | `34df3a607cfbad5be001226453941d25194b2546ff0c119529aab47f6df78fc1` |
| `05_cursores.sql` | `e4e26a400988d0f7c30cfedb77df142f1e70e2c05b70a96813fcafd20d5b5c37` |
| `06_triggers.sql` | `cdb0e91a94f0909082114e2d0ffe8917ebc3b22b2cc017020e596b29fecb0626` |
| `07_procedimientos.sql` | `d2847e2395f8b5530b8249b857e46ef9ac29973fcdf150640e322dd570861aec` |
| `08_pruebas.sql` | `d788e50848aa003a83c3b12751f8ff122e2e09a1dfed1089e8eaadbec3956b96` |

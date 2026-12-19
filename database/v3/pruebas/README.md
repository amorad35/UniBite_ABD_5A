# Pruebas SQL académicas V3.1

La suite SQL de 78 casos requiere un conjunto específico de registros ficticios.
No debe ejecutarse sobre la BD de uso diario ni después de `migrate` con esta
carga demo. La fixture histórica inserta estados ya cerrados y requiere que
aún no estén instalados los triggers; por eso se mantiene separada.

Crear una **base de pruebas aislada y vacía**, distinta de `unibite_db`.
En pgAdmin seleccionar esa base e instalar 01, 02a, luego
`pruebas/02b_demo.sql`, 03, 04, 05, 06 y 07; finalmente 08.
No ejecutar `manage.py migrate` sobre esa base SQL de pruebas.
La suite usa subtransacciones; las secuencias pueden avanzar.

Resultado esperado, en la misma sesión de pgAdmin:

```sql
SELECT resultado, count(*)
FROM pg_temp.resultados_pruebas_unibite GROUP BY resultado;
SELECT numero, elemento, detalle
FROM pg_temp.resultados_pruebas_unibite WHERE resultado <> 'OK';
```

Esperado: 78 OK, 0 ERROR. Las pruebas del backend habitual son independientes.

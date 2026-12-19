# Infraestructura de base de datos

Paquete existente, ahora registrado como aplicación Django para gestionar
los cambios SQL de PostgreSQL: esquema, restricciones, funciones, vistas,
cursores, disparadores y procedimientos. No define tablas adicionales.

`0001_base_v31.py` instala los siete SQL de `database/v3` en una sola
transacción. Cada migración inicial de dominio registra el estado ORM,
sin intentar crear por segunda vez las tablas físicas. Los scripts
históricos tienen huellas para evitar modificaciones inadvertidas.
Las siguientes migraciones de esquema deben incorporar los cambios nuevos
y sincronizar el estado ORM cuando corresponda.

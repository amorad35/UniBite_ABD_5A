"""Verifica una instalación V3.1 de UniBite; solo consultas de lectura."""
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
import django

django.setup()

from django.apps import apps
from django.db import connection
from django.db.migrations.executor import MigrationExecutor


def comprobar(condicion, mensaje):
    if not condicion:
        raise SystemExit("ERROR: " + mensaje)


with connection.cursor() as cursor:
    cursor.execute("SELECT current_database(), current_user, version()")
    print(*cursor.fetchone(), sep=" | ")
    cursor.execute("""
        SELECT table_name, column_name FROM information_schema.columns
        WHERE table_schema='unibite'
    """)
    columnas = {}
    for tabla, columna in cursor.fetchall():
        columnas.setdefault(tabla, set()).add(columna)
    cursor.execute("""
        SELECT table_name FROM information_schema.tables
        WHERE table_schema='unibite' AND table_type='BASE TABLE'
    """)
    tablas = {r[0] for r in cursor.fetchall()}
    cursor.execute("""
        SELECT count(*) FROM pg_constraint c
        JOIN pg_namespace n ON n.oid=c.connamespace
        WHERE n.nspname='unibite' AND c.contype='f'
    """)
    fk = cursor.fetchone()[0]

modelos = [m for m in apps.get_models() if m.__module__.startswith("apps.")]
comprobar(len(tablas) == 40 and fk == 54, f"{len(tablas)} tablas y {fk} FK; se esperaban 40/54")
comprobar(len(modelos) == 40 and {m._meta.db_table for m in modelos} == tablas,
          "Los modelos no corresponden con las tablas")
for modelo in modelos:
    tabla = modelo._meta.db_table
    campos = {f.column for f in modelo._meta.local_fields if f.column is not None}
    comprobar(campos == columnas[tabla], f"Columnas distintas en {tabla}")
    comprobar(modelo._meta.managed, f"Modelo no gestionado: {tabla}")
    list(modelo.objects.all()[:1])
executor = MigrationExecutor(connection)
comprobar(not executor.migration_plan(executor.loader.graph.leaf_nodes()), "Migraciones pendientes")
from apps.landing.models import ConfiguracionLanding
comprobar(ConfiguracionLanding.objects.filter(pk=1).exists(), "Falta configuración inicial")
print(f"OK: {len(tablas)} tablas, {fk} FK, {len(modelos)} modelos ORM; sin migraciones pendientes.")

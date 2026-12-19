"""Instalación inicial del esquema nativo PostgreSQL.

Los SQL de database/v3 son la versión histórica de esta migración.
No cambiar sus contenidos: las instalaciones nuevas y existentes deben
tener la misma historia. No cargar usuarios ni pedidos ficticios.
"""
from hashlib import sha256
from pathlib import Path
import re

from django.db import migrations

SQL_DIR = Path(__file__).resolve().parents[4] / "database" / "v3"
ARCHIVOS = {
    "01_estructura_unibite.sql": "cd0d28b9050a03262bed3e0de26a19949b5129439aad3fcb645bdd5ef1e4b9ed",
    "02a_catalogos.sql": "f796ec83c2336eaf5df7d00c6d5dfb88c732c6c3053c89f4e4157d0a7f637adf",
    "03_funciones.sql": "afb16154438415076ef99832c19e5e825b41184a9b95b6491c141316aea55cbf",
    "04_vistas.sql": "25f7d7ac105fbc81efa71c89cff45bfc3d7c562f93a495a1461d862b1d7a8119",
    "05_cursores.sql": "72465738cbcebbf2a8cdec99848ce40a3724cddbedee875dc540d9e100945714",
    "06_triggers.sql": "21659db6a8e705a2227a291acbd68da81b00e08e5bd070011b3be59a07462532",
    "07_procedimientos.sql": "c4efe03a27e0ff40658668321c86b16c82700091ab59a565adaad50421d4c7ea",
}


def sql_transaccional(nombre, huella):
    # read_text normaliza los finales CRLF de un checkout de Windows.
    texto = (SQL_DIR / nombre).read_text(encoding="utf-8")
    if sha256(texto.encode("utf-8")).hexdigest() != huella:
        raise ValueError(f"SQL histórico modificado: {nombre}. Cree otra migración.")
    inicio = re.search(r"(?m)^BEGIN(?: ISOLATION LEVEL READ COMMITTED)?;[ \t]*$", texto)
    fin = re.search(r"(?m)^COMMIT;[ \t]*$", texto)
    if not inicio or not fin or inicio.end() >= fin.start():
        raise ValueError(f"Transacción SQL inesperada en {nombre}")
    # Django administra la transacción. Se conservan las funciones PL/pgSQL.
    return texto[inicio.end():fin.start()] + "\nSET LOCAL search_path = unibite, public;\n"


def comprobar_base_nueva(apps, schema_editor):
    with schema_editor.connection.cursor() as cursor:
        cursor.execute("SELECT to_regnamespace('unibite') IS NOT NULL")
        if cursor.fetchone()[0]:
            raise RuntimeError(
                "El esquema unibite ya existe. No instalar encima de una BD anterior. "
                "Revise su contenido y coordine la ruta de actualización."
            )


class Migration(migrations.Migration):
    initial = True
    atomic = True
    dependencies = []
    # Sin reversa automática: revertir el esquema implicaría destruir datos.
    operations = [
        migrations.RunPython(comprobar_base_nueva),
        *[migrations.RunSQL(sql=sql_transaccional(nombre, huella))
          for nombre, huella in ARCHIVOS.items()],
    ]

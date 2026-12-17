"""Organiza los modelos revisados de UniBite por aplicaciones Django.
Ejecutar una sola vez desde la raíz del repositorio con el Python del .venv.
No ejecuta migraciones, SQL de escritura, commits ni cambios de configuración.
"""
import ast
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path.cwd()
BACKEND = ROOT / 'backend'
APPS = BACKEND / 'apps'
REVIEWED = BACKEND / 'modelos_unibite_revisados.py'
RAW = BACKEND / 'modelos_inspeccion.py'
GROUPS = {
    'usuarios': ('Carreras', 'CodigosVerificacion', 'Permisos', 'Personas', 'Roles', 'RolesPermisos', 'TiposPersona', 'TiposVerificacion', 'Usuarios', 'UsuariosRoles'),
    'emprendimientos': ('EstadosNegocio', 'ModalidadesPago', 'Negocios', 'NegociosModalidadesPago', 'SolicitudesNegocio'),
    'productos': ('Categorias', 'ImagenesProductos', 'Productos', 'VariantesProducto'),
    'publicaciones': ('DetallePublicacion', 'LugaresEntrega', 'Publicaciones', 'TiposDisponibilidad'),
    'pedidos': ('ConfirmacionesEntrega', 'Contrapropuestas', 'DetalleContrapropuesta', 'DetallePedido', 'EstadosPedido', 'HistorialEstadosPedido', 'Pedidos'),
    'notificaciones': ('Notificaciones',),
    'auditoria': ('Auditoria', 'TiposAccionAuditoria'),
    'resenas': ('ResenasProductos',),
    'legal': ('DocumentosLegales', 'RegistrosLegales'),
    'landing': ('ConfiguracionLanding',),
}
OWNER = {name: app for app, names in GROUPS.items() for name in names}
LANDING = '''class ConfiguracionLanding(models.Model):
    id_configuracion_landing = models.BigIntegerField(primary_key=True, db_default=1)
    titulo_principal = models.CharField(max_length=150)
    subtitulo_principal = models.CharField(max_length=150, blank=True, null=True)
    descripcion = models.TextField()
    anuncio = models.TextField(blank=True, null=True)
    mostrar_anuncio = models.BooleanField(db_default=False)
    correo_contacto = models.CharField(max_length=254, blank=True, null=True)
    id_usuario = models.ForeignKey('Usuarios', models.DO_NOTHING, db_column='id_usuario', blank=True, null=True)
    fecha_actualizacion = models.DateTimeField(db_default=TransactionNow())

    class Meta:
        managed = False
        db_table = 'configuracion_landing'
'''

def model_nodes(source):
    return {node.name: node for node in ast.parse(source).body
            if isinstance(node, ast.ClassDef) and any(
                isinstance(base, ast.Attribute) and base.attr == 'Model'
                for base in node.bases)}


def table_fields(nodes):
    result = {}
    for name, node in nodes.items():
        meta = next(n for n in node.body if isinstance(n, ast.ClassDef) and n.name == 'Meta')
        attrs = {t.id: a.value for a in meta.body if isinstance(a, ast.Assign)
                 for t in a.targets if isinstance(t, ast.Name)}
        assert ast.literal_eval(attrs['managed']) is False, f'{name}: managed debe ser False'
        table = ast.literal_eval(attrs['db_table'])
        fields = {a.targets[0].id for a in node.body if isinstance(a, ast.Assign)
                  and isinstance(a.targets[0], ast.Name) and isinstance(a.value, ast.Call)}
        result[name] = (table, fields)
    return result


def main():
    if not (BACKEND / 'manage.py').is_file() or not REVIEWED.is_file() or not RAW.is_file():
        raise SystemExit('Ejecuta desde la raiz de UniBite_ABD_5A, con los dos modelos de referencia presentes.')
    if APPS.exists():
        raise SystemExit('backend/apps ya existe. No se sobrescribira. Revisa su contenido antes de continuar.')
    if sys.prefix == sys.base_prefix:
        raise SystemExit('Usa el Python del entorno .venv del proyecto.')
    reviewed = REVIEWED.read_text(encoding='utf-8-sig')
    nodes = model_nodes(reviewed)
    if 'ConfiguracionLanding' not in nodes:
        reviewed = reviewed.rstrip() + '\n\n\n' + LANDING
        nodes = model_nodes(reviewed)
    if set(nodes) != set(OWNER) or len(OWNER) != 37:
        raise SystemExit(f'Modelos revisados inesperados. Faltantes: {sorted(set(OWNER)-set(nodes))}; adicionales: {sorted(set(nodes)-set(OWNER))}. No se escribio nada.')

    # inspectdb consulta la estructura; no crea ni modifica tablas.
    proc = subprocess.run([sys.executable, str(BACKEND / 'manage.py'), 'inspectdb'],
                          capture_output=True, encoding='utf-8',
                          env={**__import__('os').environ, 'PYTHONIOENCODING': 'utf-8'})
    if proc.returncode:
        raise SystemExit('inspectdb fallo:\n' + proc.stderr)
    raw = proc.stdout
    actual = model_nodes(raw)
    if set(actual) != set(OWNER) or table_fields(actual) != table_fields(nodes):
        raise SystemExit('inspectdb y los modelos revisados no coinciden en nombres de modelos, tablas o campos. No se escribio nada.')

    imports = 'from django.db import models\nfrom django.db.models.functions import Lower\nfrom django.contrib.postgres.functions import TransactionNow\n'
    # Normalizar relaciones perezosas: Usuarios -> usuarios.Usuarios, etc.
    pattern = re.compile(r"(models\.(?:ForeignKey|OneToOneField|ManyToManyField)\(\s*)(?:'([A-Za-z_]\w*)'|\"([A-Za-z_]\w*)\"|([A-Za-z_]\w*))(?=\s*,)")
    blocks = {}
    for name, node in nodes.items():
        block = ast.get_source_segment(reviewed, node)
        expected = sum(1 for item in ast.walk(node) if isinstance(item, ast.Call)
                       and isinstance(item.func, ast.Attribute)
                       and item.func.attr in ('ForeignKey', 'OneToOneField', 'ManyToManyField'))
        def qualify(m):
            target = next(t for t in m.groups()[1:] if t is not None)
            if target not in OWNER:
                raise ValueError(f'Relacion desconocida: {name} -> {target}')
            return m.group(1) + repr(OWNER[target] + '.' + target)
        block, count = pattern.subn(qualify, block)
        if count != expected:
            raise SystemExit(f'Relaciones no reconocidas en {name}. No se escribio nada.')
        blocks[name] = block

    outputs = {APPS / '__init__.py': ''}
    for app, names in GROUPS.items():
        folder = APPS / app
        config_name = ''.join(word.capitalize() for word in app.split('_')) + 'Config'
        outputs[folder / '__init__.py'] = ''
        outputs[folder / 'apps.py'] = (f'from django.apps import AppConfig\n\n\nclass {config_name}(AppConfig):\n'
            f'    default_auto_field = "django.db.models.BigAutoField"\n    name = "apps.{app}"\n')
        outputs[folder / 'models.py'] = ('# Modelos existentes en PostgreSQL. No ejecutar migraciones de creacion.\n'
            + imports + '\n\n' + '\n\n\n'.join(blocks[name] for name in names) + '\n')
        for file, description in {'services.py':'Logica de negocio pendiente.', 'serializers.py':'Serializadores y validaciones pendientes.',
             'views.py':'Controladores API pendientes.', 'permissions.py':'Autorizacion pendiente.', 'tests.py':'Pruebas del modulo pendientes.'}.items():
            outputs[folder / file] = f'"""{description}"""\n'
        outputs[folder / 'urls.py'] = '"""Rutas API pendientes; no conectadas a config.urls."""\n\nurlpatterns = []\n'
    outputs[APPS / 'infraestructura_bd' / '__init__.py'] = '"""Utilidades compartidas de PostgreSQL; no es una app Django registrada."""\n'
    outputs[APPS / 'infraestructura_bd' / 'README.md'] = '# Infraestructura de base de datos\n\nEspacio para utilidades compartidas de SQL/PLpgSQL. Las rutinas fisicas permanecen en database/v2/.\n'
    outputs[REVIEWED] = reviewed
    outputs[RAW] = raw
    for path, source in outputs.items():
        if path.suffix == '.py':
            compile(source, str(path), 'exec')
    for path, source in outputs.items():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(source, encoding='utf-8')
    print('OK: 37 modelos de referencia y 37 modelos distribuidos en 10 apps.')
    for app, names in GROUPS.items():
        print(f'  apps.{app}: {len(names)} modelos')
    print('No se ejecutaron migraciones ni se modifico PostgreSQL.')
    print('Siguiente paso: registrar las 10 apps en backend/config/settings.py y ejecutar manage.py check.')


if __name__ == '__main__':
    main()

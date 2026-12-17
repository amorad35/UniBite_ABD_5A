"""Comprobación de integración local; ejecutar con manage.py shell.
No crea tablas ni conserva filas de prueba. Las secuencias pueden avanzar.
"""
from uuid import uuid4
from django.db import connection, transaction
from django.test.utils import override_settings
from rest_framework.test import APIClient
from apps.usuarios.authentication import emitir_token
from apps.usuarios.models import Usuarios
from apps.usuarios.services import roles_activos
from apps.emprendimientos.models import Negocios
from apps.productos.models import Categorias, Productos

RUTA = '/api/emprendedor/productos/'


def comprobar(condicion, mensaje):
    if not condicion:
        raise AssertionError(mensaje)


def cuenta(n):
    return Usuarios.objects.get(correo_principal_usuario=f'unibite.demo{n}@example.invalid',
                               estado_usuario=True, correo_principal_verificado_usuario=True)


def cliente(usuario=None):
    c = APIClient()
    if usuario is not None:
        c.credentials(HTTP_AUTHORIZATION='Bearer ' + emitir_token(usuario))
    return c


def verificar():
    comprobar(connection.vendor == 'postgresql', 'Se requiere PostgreSQL local.')
    with connection.cursor() as cur:
        cur.execute('SELECT current_database(), current_schema()')
        comprobar(cur.fetchone() == ('unibite_db', 'unibite'), 'Solo ejecutar en unibite_db, esquema unibite.')
    with override_settings(ALLOWED_HOSTS=['testserver']), transaction.atomic():
        ana, comprador = cuenta(1), cuenta(4)
        comprobar('Emprendedor' in roles_activos(ana), 'Ana debe tener rol Emprendedor.')
        comprobar('Emprendedor' not in roles_activos(comprador), 'La cuenta demo4 no debe ser emprendedora.')
        negocio = Negocios.objects.get(id_usuario=ana, nombre_negocio='Delicias Universitarias',
                                      id_estado_negocio__nombre_estado_negocio='Aprobado')
        categoria = Categorias.objects.filter(estado_categoria=True).first()
        comprobar(categoria is not None, 'No hay categorías activas.')
        inexistente = 9223372036854775807
        comprobar(not Categorias.objects.filter(pk=inexistente).exists(), 'El ID reservado para la prueba existe.')
        base = dict(id_categoria=categoria.pk, nombre_producto='PRUEBA_ABD_' + uuid4().hex,
                    descripcion_producto='Producto temporal para verificar el backend', precio_producto='2.50')
        autorizado = cliente(ana)
        casos = [
            ('Sin token', cliente(), {}, 401),
            ('Comprador sin rol', cliente(comprador), {}, 403),
            ('Nombre vacío', autorizado, {'nombre_producto': '   '}, 400),
            ('Descripción vacía', autorizado, {'descripcion_producto': ''}, 400),
            ('Precio cero', autorizado, {'precio_producto': '0'}, 400),
            ('Precio negativo', autorizado, {'precio_producto': '-1.00'}, 400),
            ('Tres decimales', autorizado, {'precio_producto': '1.001'}, 400),
            ('Categoría inexistente', autorizado, {'id_categoria': inexistente}, 400),
        ]
        cantidad = Productos.objects.count()
        for nombre, c, cambios, esperado in casos:
            r = c.post(RUTA, {**base, **cambios}, format='json')
            comprobar(r.status_code == esperado, f'{nombre}: HTTP {r.status_code}, esperado {esperado}; {r.data}')
            comprobar(Productos.objects.count() == cantidad, f'{nombre}: se modificó la cantidad de productos.')
            print(f'OK | {nombre} | HTTP {r.status_code} | sin inserción')
        r = autorizado.post(RUTA, base, format='json')
        comprobar(r.status_code == 201, f'Registro válido: HTTP {r.status_code}; {r.data}')
        pk = r.data['id_producto']
        p = Productos.objects.get(pk=pk)
        comprobar(p.id_negocio_id == negocio.pk and p.nombre_producto == base['nombre_producto'],
                  'El producto no corresponde al negocio autenticado.')
        comprobar(Productos.objects.count() == cantidad + 1, 'No se insertó exactamente un producto.')
        print('OK | Registro válido | HTTP 201 | producto persistido dentro de la transacción')
        with connection.cursor() as cur:
            cur.execute('''SELECT count(*) FROM unibite.auditoria a
                JOIN unibite.tipos_accion_auditoria t USING (id_tipo_accion_auditoria)
                WHERE a.tabla_auditoria = 'productos'
                  AND t.codigo_tipo_accion_auditoria = 'INSERTAR'
                  AND a.registro_auditoria->>'id_producto' = %s
                  AND a.datos_nuevos_auditoria->>'nombre_producto' = %s''',
                [str(pk), base['nombre_producto']])
            comprobar(cur.fetchone()[0] >= 1, 'No se encontró la auditoría del producto de prueba.')
        print('OK | Trigger trg_auditar_producto | auditoría encontrada')
        transaction.set_rollback(True)
    comprobar(not Productos.objects.filter(pk=pk).exists(), 'El producto temporal no se revirtió.')
    print('RESULTADO: 10 comprobaciones OK. Producto y auditoría temporal revertidos.')
    print('Nota: las secuencias de IDs pueden avanzar; no se modificó la estructura.')


verificar()

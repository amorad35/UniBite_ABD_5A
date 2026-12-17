"""Pruebas locales con rollback. No crea tablas ni modifica la estructura."""
from datetime import timedelta
from uuid import uuid4
from django.db import connection, transaction
from django.test.utils import override_settings
from django.utils import timezone
from rest_framework.test import APIClient
from apps.usuarios.authentication import emitir_token
from apps.usuarios.models import Usuarios
from apps.productos.models import Productos, VariantesProducto
from apps.productos.services import negocio_aprobado
from apps.publicaciones.models import Publicaciones, DetallePublicacion, LugaresEntrega, TiposDisponibilidad

RUTA='/api/emprendedor/publicaciones/'
def comprobar(condicion,mensaje):
    if not condicion: raise AssertionError(mensaje)
def cuenta(n):
    return Usuarios.objects.get(correo_principal_usuario=f'unibite.demo{n}@example.invalid', estado_usuario=True, correo_principal_verificado_usuario=True)
def cliente(u=None):
    c=APIClient()
    if u: c.credentials(HTTP_AUTHORIZATION='Bearer '+emitir_token(u))
    return c

def verificar():
    with connection.cursor() as cur:
        cur.execute('SELECT current_database(), current_schema()')
        comprobar(cur.fetchone()==('unibite_db','unibite'),'Solo ejecutar en la base local unibite_db, esquema unibite.')
    with override_settings(ALLOWED_HOSTS=['testserver']), transaction.atomic():
        ana, comprador=cuenta(1),cuenta(4)
        negocio=negocio_aprobado(ana)
        candidatos=Productos.objects.filter(id_negocio=negocio,estado_producto=True,id_categoria__estado_categoria=True)
        producto=next((p for p in candidatos if not VariantesProducto.objects.filter(id_producto=p).exists()),None)
        ajeno=Productos.objects.filter(estado_producto=True).exclude(id_negocio=negocio).first()
        lugar=LugaresEntrega.objects.filter(estado_lugar_entrega=True).first()
        tipo=TiposDisponibilidad.objects.filter(estado_tipo_disponibilidad=True,permite_exceder_tipo_disponibilidad=False).first()
        comprobar(all([producto,ajeno,lugar,tipo]),'Faltan datos de prueba iniciales.')
        ahora=timezone.now()
        base=dict(id_producto=producto.pk,id_lugar_entrega=lugar.pk,id_tipo_disponibilidad=tipo.pk,
            titulo_publicacion='PRUEBA_PUBLICACION_'+uuid4().hex,cantidad_limite_publicacion=20,
            mostrar_disponibilidad_publicacion=True,
            fecha_limite_solicitud_publicacion=(ahora+timedelta(hours=1)).isoformat(),
            fecha_limite_resolucion_publicacion=(ahora+timedelta(hours=2)).isoformat(),
            fecha_entrega_publicacion=(ahora+timedelta(hours=3)).isoformat(),
            fecha_limite_retiro_publicacion=(ahora+timedelta(hours=4)).isoformat())
        c=cliente(ana); n=Publicaciones.objects.count(); nd=DetallePublicacion.objects.count()
        casos=[('Sin token',cliente(),{},401),('Comprador',cliente(comprador),{},403),
               ('Producto ajeno',c,{'id_producto':ajeno.pk},400),('Cantidad cero',c,{'cantidad_limite_publicacion':0},400),
               ('Cantidad negativa',c,{'cantidad_limite_publicacion':-1},400),('Titulo vacio',c,{'titulo_publicacion':' '},400),
               ('Lugar inexistente',c,{'id_lugar_entrega':9223372036854775807},400),
               ('Tipo inexistente',c,{'id_tipo_disponibilidad':9223372036854775807},400),
               ('Plazo vencido',c,{'fecha_limite_solicitud_publicacion':(ahora-timedelta(hours=1)).isoformat()},400),
               ('Fechas desordenadas',c,{'fecha_entrega_publicacion':(ahora+timedelta(hours=5)).isoformat()},400)]
        for nombre,cli,cambios,esperado in casos:
            r=cli.post(RUTA,{**base,**cambios},format='json')
            comprobar(r.status_code==esperado,f'{nombre}: HTTP {r.status_code}, esperado {esperado}; {r.data}')
            comprobar(Publicaciones.objects.count()==n and DetallePublicacion.objects.count()==nd,nombre+': insercion indebida')
            print(f'OK | {nombre} | HTTP {esperado} | sin insercion')
        r=c.post(RUTA,base,format='json'); comprobar(r.status_code==201,f'Creacion: {r.status_code}; {r.data}')
        pk=r.data['id_publicacion']; p=Publicaciones.objects.get(pk=pk)
        comprobar(p.id_producto_id==producto.pk and p.estado_publicacion=='activa','Publicacion incorrecta')
        comprobar(Publicaciones.objects.count()==n+1 and DetallePublicacion.objects.count()==nd+1,'Insercion incompleta')
        print('OK | Publicacion valida | HTTP 201')
        detalle=DetallePublicacion.objects.get(id_publicacion=p)
        comprobar(detalle.precio_detalle_publicacion==producto.precio_producto and detalle.id_variante_producto_id is None,'Detalle o precio incorrecto')
        print('OK | Detalle de publicacion y precio')
        with connection.cursor() as cur:
            cur.execute('SELECT unibite.fn_calcular_stock_disponible(%s)',[pk]); comprobar(cur.fetchone()[0]==20,'Stock incorrecto')
            print('OK | Funcion de stock | 20 unidades')
            cur.execute('SELECT count(*) FROM unibite.vw_publicaciones_disponibles WHERE id_publicacion=%s',[pk]); comprobar(cur.fetchone()[0]==1,'No visible en vista')
            print('OK | Vista de publicaciones disponibles')
        r=cliente().get(f'/api/publico/publicaciones/{pk}/'); comprobar(r.status_code==200 and r.data['id_publicacion']==pk,'Detalle publico no disponible')
        print('OK | API publica | HTTP 200')
        transaction.set_rollback(True)
    comprobar(not Publicaciones.objects.filter(pk=pk).exists() and not DetallePublicacion.objects.filter(id_publicacion_id=pk).exists(),'Rollback incompleto')
    print('RESULTADO: 15 comprobaciones OK. Publicacion y detalle temporales revertidos. Las secuencias pueden avanzar.')
verificar()

"""Integración local: archivos en directorio temporal y datos revertidos."""
from datetime import timedelta
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from uuid import uuid4
from PIL import Image
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import connection, transaction
from django.test.utils import override_settings
from django.utils import timezone
from rest_framework.test import APIClient
from apps.usuarios.authentication import emitir_token
from apps.usuarios.models import Usuarios
from apps.productos.models import Categorias, Productos, ImagenesProductos
from apps.productos.services import negocio_aprobado
from apps.publicaciones.models import Publicaciones, LugaresEntrega, TiposDisponibilidad


def comprobar(condicion, mensaje):
    if not condicion:
        raise AssertionError(mensaje)


def foto():
    b=BytesIO()
    Image.new('RGB',(64,64),'green').save(b,format='PNG')
    return SimpleUploadedFile('prueba.png', b.getvalue(), content_type='image/png')


def verificar():
    with connection.cursor() as cur:
        cur.execute('SELECT current_database(), current_schema()')
        comprobar(cur.fetchone()==('unibite_db','unibite'),'Ejecuta solo en la base local de demostración unibite_db.')
    with TemporaryDirectory() as tmp, patch('apps.productos.fotos.DIRECTORIO', Path(tmp)), override_settings(ALLOWED_HOSTS=['testserver']):
        with transaction.atomic():
            ana=Usuarios.objects.get(correo_principal_usuario='unibite.demo1@example.invalid')
            negocio=negocio_aprobado(ana)
            c=APIClient();c.credentials(HTTP_AUTHORIZATION='Bearer '+emitir_token(ana))
            cat=Categorias.objects.filter(estado_categoria=True).first()
            lugar=LugaresEntrega.objects.filter(estado_lugar_entrega=True).first()
            tipo=TiposDisponibilidad.objects.filter(estado_tipo_disponibilidad=True,permite_exceder_tipo_disponibilidad=False).first()
            comprobar(all([cat,lugar,tipo]),'Faltan datos iniciales.')
            datos=dict(id_categoria=cat.pk,nombre_producto='PRUEBA_FOTO_'+uuid4().hex,descripcion_producto='Temporal',precio_producto='2.50')
            n=Productos.objects.count()
            r=c.post('/api/emprendedor/productos/',{**datos,'imagen':SimpleUploadedFile('falsa.jpg',b'no es foto')},format='multipart')
            comprobar(r.status_code==400 and Productos.objects.count()==n,'Se aceptó un archivo inválido.')
            print('OK | Foto inválida rechazada | sin inserción')
            r=c.post('/api/emprendedor/productos/',{**datos,'imagen':foto(),'fotos_adicionales':[foto()]},format='multipart')
            comprobar(r.status_code==201,f'Producto con fotos: {r.status_code} {r.data}')
            pk=r.data['id_producto']; rutas=r.data['imagenes']
            comprobar(len(rutas)==2 and all((Path(tmp)/x.split('/')[-1]).is_file() for x in rutas),'Faltan archivos físicos.')
            comprobar(ImagenesProductos.objects.filter(id_producto_id=pk,estado_imagen_producto=True).count()==2,'Faltan filas de imágenes.')
            print('OK | Producto con dos fotos | PostgreSQL y archivos')
            ajeno=Productos.objects.exclude(id_negocio=negocio).first()
            comprobar(ajeno is not None,'Falta producto ajeno de prueba.')
            r=c.post(f'/api/emprendedor/productos/{ajeno.pk}/imagenes/',{'imagen':foto()},format='multipart')
            comprobar(r.status_code==400,f'Producto ajeno: {r.status_code} {r.data}')
            comprobar(len(list(Path(tmp).iterdir()))==2,'Archivo indebido después del rechazo.')
            print('OK | Edición de producto ajeno rechazada')
            r=c.post(f'/api/emprendedor/productos/{pk}/imagenes/',{'imagen':foto()},format='multipart')
            comprobar(r.status_code==200,f'Edición: {r.status_code} {r.data}')
            comprobar(ImagenesProductos.objects.filter(id_producto_id=pk,estado_imagen_producto=True,principal_imagen_producto=True).count()==1,'Principal duplicada.')
            print('OK | Reemplazo de galería | una principal activa')
            ahora=timezone.now()
            datos_pub=dict(id_producto=pk,id_lugar_entrega=lugar.pk,id_tipo_disponibilidad=tipo.pk,titulo_publicacion='Prueba foto '+uuid4().hex,
                cantidad_limite_publicacion=20,mostrar_disponibilidad_publicacion='true',
                fecha_limite_solicitud_publicacion=(ahora+timedelta(hours=1)).isoformat(),fecha_limite_resolucion_publicacion=(ahora+timedelta(hours=2)).isoformat(),
                fecha_entrega_publicacion=(ahora+timedelta(hours=3)).isoformat(),fecha_limite_retiro_publicacion=(ahora+timedelta(hours=4)).isoformat())
            r=c.post('/api/emprendedor/publicaciones/',{**datos_pub,'imagen':foto(),'fotos_adicionales':[foto()]},format='multipart')
            comprobar(r.status_code==201,f'Publicación con fotos: {r.status_code} {r.data}')
            pub=r.data['id_publicacion']
            r=APIClient().get(f'/api/publico/publicaciones/{pub}/')
            comprobar(r.status_code==200 and len(r.data['imagenes'])==2 and r.data['imagen']==r.data['imagenes'][0],'Detalle público sin galería.')
            comprobar(all((Path(tmp)/x.split('/')[-1]).is_file() for x in r.data['imagenes']),'Archivo de catálogo inexistente.')
            print('OK | Publicación con fotos y detalle público | HTTP 201/200')
            transaction.set_rollback(True)
        comprobar(not Productos.objects.filter(pk=pk).exists() and not Publicaciones.objects.filter(pk=pub).exists() and not ImagenesProductos.objects.filter(id_producto_id=pk).exists(),'Rollback incompleto.')
    print('RESULTADO: 5 comprobaciones de fotos OK. Datos y archivos temporales eliminados; secuencias pueden avanzar.')

verificar()

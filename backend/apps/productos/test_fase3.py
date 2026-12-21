"""Pruebas HTTP y ORM sobre PostgreSQL temporal creado por Django, no unibite_db."""
from datetime import timedelta
from django.test import TestCase
from django.utils import timezone
from apps.usuarios.models import Usuarios, Personas, Carreras, TiposPersona, Roles, UsuariosRoles
from apps.usuarios.authentication import emitir_token
from apps.emprendimientos.models import Negocios, EstadosNegocio
from apps.productos.models import Categorias, Productos, VariantesProducto
from apps.publicaciones.models import LugaresEntrega, TiposDisponibilidad, DetallePublicacion


class Fase3Test(TestCase):
    def vendedor(self, nombre, carrera):
        persona = Personas.objects.create(id_tipo_persona=TiposPersona.objects.get(nombre_tipo_persona='Estudiante'),
            id_carrera=carrera, nombres_persona=nombre, apellidos_persona='Prueba', cedula_persona='000000000'+('1' if nombre=='TiendaA' else '2'))
        u = Usuarios.objects.create(id_persona=persona, correo_principal_usuario=nombre.lower()+'@example.org',
            contrasena_hash_usuario='prueba-temporal', correo_principal_verificado_usuario=True, correo_institucional_usuario=nombre.lower()+'@uteq.edu.ec', correo_institucional_verificado_usuario=True)
        UsuariosRoles.objects.create(id_usuario=u, id_rol=Roles.objects.get(nombre_rol='Emprendedor'))
        Negocios.objects.create(id_usuario=u, id_estado_negocio=EstadosNegocio.objects.get(nombre_estado_negocio='Aprobado'),
            nombre_negocio=nombre, descripcion_negocio='Prueba', telefono_negocio='0990000000')
        return 'Bearer '+emitir_token(u)

    def setUp(self):
        c = list(Carreras.objects.order_by('pk'))
        self.carrera = c[0]
        self.token = self.vendedor('TiendaA', c[0])
        self.otro = self.vendedor('TiendaB', c[1])
        self.categoria = Categorias.objects.first().pk
        self.lugar = LugaresEntrega.objects.first()
        self.tipo = TiposDisponibilidad.objects.get(nombre_tipo_disponibilidad='Estricta')
        self.producto = {'id_categoria':self.categoria,'nombre_producto':'Empanada','descripcion_producto':'Ingredientes de prueba','precio_producto':'1.00'}
        self.variantes = [
            {'nombre_variante_producto':'Queso','precio_variante_producto':'1.20'},
            {'nombre_variante_producto':'Pollo','precio_variante_producto':'1.50'}]

    def req(self, metodo, ruta, datos=None, token=None, **kw):
        cab = {'HTTP_AUTHORIZATION':token or self.token}
        if metodo == 'get':
            return self.client.get('/api/'+ruta, datos or {}, **cab)
        return getattr(self.client, metodo)('/api/'+ruta, datos or {}, content_type='application/json', **cab, **kw)

    def crear(self):
        r = self.req('post','emprendedor/productos/',{**self.producto,'variantes':self.variantes})
        self.assertEqual(r.status_code,201,r.content)
        return r.json()

    def publicar(self, p, **cambios):
        ahora = timezone.now()
        datos = dict(id_producto=p['id_producto'], id_lugar_entrega=self.lugar.pk, id_tipo_disponibilidad=self.tipo.pk,
            titulo_publicacion='Oferta', cantidad_limite_publicacion=20,
            fecha_limite_solicitud_publicacion=(ahora+timedelta(hours=1)).isoformat(),
            fecha_limite_resolucion_publicacion=(ahora+timedelta(hours=2)).isoformat(),
            fecha_entrega_publicacion=(ahora+timedelta(hours=3)).isoformat(),
            fecha_limite_retiro_publicacion=(ahora+timedelta(hours=4)).isoformat(), **cambios)
        return self.req('post','emprendedor/publicaciones/',datos)

    def test_crear_editar_y_preservar_historial(self):
        p=self.crear()
        ids=[v['id_variante_producto'] for v in p['variantes']]
        r=self.publicar(p,variantes=[ids[0]])
        self.assertEqual(r.status_code,201,r.content)
        pid=r.json()['id_publicacion']
        ruta='emprendedor/productos/'+str(p['id_producto'])+'/'
        filas=p['variantes']
        filas[0]['precio_variante_producto']='2.00'
        filas[1]['estado_variante_producto']=False
        r=self.req('patch',ruta,{'variantes':filas})
        self.assertEqual(r.status_code,200,r.content)
        self.assertEqual(str(DetallePublicacion.objects.get(id_publicacion_id=pid).precio_detalle_publicacion),'1.20')
        self.assertFalse(VariantesProducto.objects.get(pk=ids[1]).estado_variante_producto)
        filas[0]['nombre_variante_producto']='Renombrada'
        r=self.req('patch',ruta,{'nombre_producto':'No debe guardarse','variantes':filas})
        self.assertEqual(r.status_code,400,r.content)
        self.assertEqual(Productos.objects.get(pk=p['id_producto']).nombre_producto,'Empanada')
        r=self.publicar(p,variantes=[ids[1]])
        self.assertEqual(r.status_code,400,r.content)
        self.assertEqual(self.req('patch',ruta,{'precio_producto':'2.00'},token=self.otro).status_code,404)

    def test_validaciones_y_multipart(self):
        r=self.req('post','emprendedor/productos/',{**self.producto,'variantes':[self.variantes[0],self.variantes[0]]})
        self.assertEqual(r.status_code,400,r.content)
        self.assertFalse(Productos.objects.exists())
        import json
        r=self.client.post('/api/emprendedor/productos/',{**self.producto,'variantes':json.dumps(self.variantes)},HTTP_AUTHORIZATION=self.token)
        self.assertEqual(r.status_code,201,r.content)
        self.assertEqual(len(r.json()['variantes']),2)
        a=r.json(); b=self.crear()
        ruta='emprendedor/productos/'+str(b['id_producto'])+'/'
        self.assertEqual(self.req('patch',ruta,{'variantes':a['variantes']}).status_code,400)

    def test_catalogo_facultad_y_cierre(self):
        p=self.crear()
        r=self.publicar(p)
        self.assertEqual(r.status_code,201,r.content)
        pid=r.json()['id_publicacion']
        op=self.client.get('/api/publico/inicio/').json()
        self.assertTrue(op['facultades'])
        r=self.client.get('/api/publico/publicaciones/',{'facultad':self.carrera.id_facultad_id,'tam':30})
        self.assertEqual(r.status_code,200,r.content)
        self.assertEqual(r.json()['total'],1)
        otro=Carreras.objects.exclude(id_facultad=self.carrera.id_facultad).first()
        self.assertEqual(self.client.get('/api/publico/publicaciones/',{'facultad':otro.id_facultad_id}).json()['total'],0)
        det=self.client.get(f'/api/publico/publicaciones/{pid}/').json()
        self.assertIn('ruta_imagen_lugar_entrega',det)
        self.assertEqual(len(det['opciones']),2)
        ruta=f'emprendedor/publicaciones/{pid}/'
        self.assertEqual(self.req('patch',ruta,{'cerrar':True},token=self.otro).status_code,404)
        self.assertEqual(self.req('patch',ruta,{'titulo_publicacion':'Nuevo'}).status_code,200)
        self.assertEqual(self.req('patch',ruta,{'cerrar':True}).status_code,200)
        self.assertEqual(self.client.get(f'/api/publico/publicaciones/{pid}/').status_code,404)
        self.assertEqual(DetallePublicacion.objects.filter(id_publicacion_id=pid).count(),2)

    def test_edicion_multipart_con_foto(self):
        from rest_framework.test import APIClient
        from apps.productos.tests_fotos import foto
        from tempfile import TemporaryDirectory
        from pathlib import Path
        from unittest.mock import patch
        import json
        p = self.crear()
        cliente = APIClient()
        cliente.credentials(HTTP_AUTHORIZATION=self.token)
        v = p['variantes']
        v[0]['precio_variante_producto'] = '3.00'
        with TemporaryDirectory() as tmp, patch('apps.productos.fotos.DIRECTORIO', Path(tmp)):
            r = cliente.patch(f"/api/emprendedor/productos/{p['id_producto']}/",
                {'nombre_producto':'Edición multipart','variantes':json.dumps(v),'imagen':foto()},format='multipart')
            self.assertEqual(r.status_code,200,r.content)
            self.assertEqual(r.json()['variantes'][0]['precio_variante_producto'],'3.00')
            self.assertEqual(len(list(Path(tmp).iterdir())),1)
            self.assertTrue(r.json()['imagen'].startswith('/media/productos/'))

    def test_informacion_alimentaria(self):
        datos = dict(presentacion_venta_producto='porción', ingredientes_producto='Harina y queso',
                     alergenos_producto='Leche; gluten', conservacion_producto='Refrigerado')
        r = self.req('post', 'emprendedor/productos/', {**self.producto, **datos, 'variantes': self.variantes})
        self.assertEqual(r.status_code, 201, r.content)
        p = r.json()
        for campo, valor in datos.items():
            self.assertEqual(p[campo], valor)
        ruta = f"emprendedor/productos/{p['id_producto']}/"
        self.assertEqual(self.req('patch', ruta, {'presentacion_venta_producto': 'litro'}).status_code, 400)
        r = self.req('patch', ruta, {'conservacion_producto': 'Consumir hoy'})
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['alergenos_producto'], datos['alergenos_producto'])
        self.assertEqual(r.json()['conservacion_producto'], 'Consumir hoy')
        pub = self.publicar(p)
        self.assertEqual(pub.status_code, 201, pub.content)
        detalle = self.client.get(f"/api/publico/publicaciones/{pub.json()['id_publicacion']}/").json()
        self.assertEqual(detalle['ingredientes_producto'], datos['ingredientes_producto'])
        self.assertEqual(detalle['conservacion_producto'], 'Consumir hoy')
        self.assertEqual(self.crear()['alergenos_producto'], '')

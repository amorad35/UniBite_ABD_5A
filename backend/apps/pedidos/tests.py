"""Pruebas sobre PostgreSQL temporal: se usan las rutinas de Fase 1."""
from datetime import timedelta
from django.test import TestCase
from django.utils import timezone
from django.db import connection
from apps.productos import test_fase3
from apps.usuarios.models import Usuarios, Personas, TiposPersona
from apps.usuarios.authentication import emitir_token
from apps.publicaciones.models import Publicaciones
from .models import Pedidos, ConfirmacionesEntrega, HistorialEstadosPedido
from .credenciales import credenciales, hash_credencial


class PedidosTest(TestCase):
    def setUp(self):
        # Reutilizar la preparación de emprendedores aprobados de fase 3.
        f = test_fase3.Fase3Test()
        f.client = self.client
        f.setUp()
        p = f.crear()
        r = f.publicar(p)
        self.assertEqual(r.status_code,201,r.content)
        self.pub = r.json()['id_publicacion']
        self.vendedor = f.token
        self.otro_vendedor = f.otro
        self.comprador = self.crear_comprador('comprador')
        self.ajeno = self.crear_comprador('ajeno')
        self.opciones = self.client.get(f'/api/publico/publicaciones/{self.pub}/').json()['opciones']
        self.id1 = self.opciones[0]['id_detalle_publicacion']
        self.id2 = self.opciones[1]['id_detalle_publicacion']

    def crear_comprador(self, nombre):
        p = Personas.objects.create(id_tipo_persona=TiposPersona.objects.get(nombre_tipo_persona='Externo'),
                                    nombres_persona=nombre,apellidos_persona='Prueba')
        u = Usuarios.objects.create(id_persona=p,correo_principal_usuario=nombre+'@example.org',
            contrasena_hash_usuario='prueba-temporal',correo_principal_verificado_usuario=True)
        return 'Bearer '+emitir_token(u)

    def post(self,ruta,datos,token):
        return self.client.post('/api/'+ruta,datos,content_type='application/json',HTTP_AUTHORIZATION=token)

    def get(self,ruta,token):
        return self.client.get('/api/'+ruta,HTTP_AUTHORIZATION=token)

    def cantidades(self, n=2, id_opcion=None):
        return [{'id_detalle_publicacion':id_opcion or self.id1,'cantidad':n}]

    def solicitud(self,cantidades=None,token=None):
        return self.post('comprador/pedidos/',{'id_publicacion':self.pub,
            'cantidades':cantidades if cantidades is not None else self.cantidades(),
            'observacion':'Prueba','precio':'0.01'},token or self.comprador)

    def crear(self,n=2):
        r=self.solicitud(self.cantidades(n))
        self.assertEqual(r.status_code,201,r.content)
        return r.json()

    def accion(self,p,accion,vendedor=False,token=None,**datos):
        rol='emprendedor' if vendedor else 'comprador'
        return self.post(f'{rol}/pedidos/{p["id_pedido"]}/accion/',{'accion':accion,**datos},
                         token or (self.vendedor if vendedor else self.comprador))

    def stock(self):
        with connection.cursor() as c:
            c.execute('SELECT unibite.fn_calcular_stock_disponible(%s)',[self.pub])
            return c.fetchone()[0]

    def test_solicitud_confirmacion_credenciales_y_cupo(self):
        d=self.crear()
        self.assertRegex(d['codigo_pedido'],r'^UB-[A-Z0-9]{6}$')
        self.assertEqual(d['total'],'2.40')
        self.assertEqual(self.stock(),20)
        self.assertEqual(self.get('comprador/pedidos/',self.comprador).json()['total'],1)
        self.assertEqual(self.get('emprendedor/pedidos/',self.vendedor).json()['total'],1)
        r=self.accion(d,'confirmar',True)
        self.assertEqual(r.status_code,200,r.content)
        self.assertEqual(r.json()['estado'],'Confirmado')
        self.assertEqual(self.stock(),18)
        self.assertEqual(self.accion(d,'confirmar',True).status_code,400)
        c=ConfirmacionesEntrega.objects.get(id_pedido_id=d['id_pedido'])
        pin,qr=credenciales(d['id_pedido'],c.fecha_generacion_confirmacion_entrega)
        self.assertRegex(pin,r'^\d{6}$')
        self.assertEqual(c.hash_codigo_confirmacion_entrega,hash_credencial(d['id_pedido'],'manual',pin))
        self.assertEqual(c.hash_token_qr_confirmacion_entrega,hash_credencial(d['id_pedido'],'qr',qr))
        self.assertNotIn('hash_codigo',str(r.json()))
        self.assertFalse(HistorialEstadosPedido.objects.filter(id_pedido_id=d['id_pedido'],id_usuario__isnull=True).exists())

    def test_rechazos_propiedad_y_validacion(self):
        self.assertEqual(self.solicitud(token=self.vendedor).status_code,400)
        self.assertEqual(self.solicitud(self.cantidades(21)).status_code,400)
        self.assertEqual(self.solicitud(self.cantidades(0)).status_code,400)
        self.assertEqual(self.solicitud(self.cantidades(2,999999)).status_code,400)
        self.assertEqual(self.solicitud(self.cantidades()+self.cantidades()).status_code,400)
        self.assertEqual(Pedidos.objects.count(),0)
        d=self.crear()
        self.assertEqual(self.get(f'comprador/pedidos/{d["id_pedido"]}/',self.ajeno).status_code,404)
        self.assertEqual(self.accion(d,'confirmar',True,self.otro_vendedor).status_code,404)
        self.assertEqual(self.accion(d,'cancelar',False,self.ajeno).status_code,404)
        self.assertEqual(self.accion(d,'rechazar',True).json()['estado'],'Rechazado')

    def test_contrapropuesta_reserva_y_aceptacion_parcial(self):
        d=self.crear()
        r=self.accion(d,'contrapropuesta',True,cantidades=self.cantidades(4,self.id2))
        self.assertEqual(r.status_code,200,r.content)
        self.assertEqual(self.stock(),16)
        self.assertEqual(self.accion(d,'aceptar_contrapropuesta',cantidades=self.cantidades(5,self.id2)).status_code,400)
        r=self.accion(d,'aceptar_contrapropuesta',cantidades=self.cantidades(2,self.id2))
        self.assertEqual(r.status_code,200,r.content)
        self.assertEqual(r.json()['total'],'3.00')
        self.assertEqual(self.stock(),18)
        self.assertEqual(r.json()['estado'],'Confirmado')

    def test_cancelacion_confirmado_y_recuperacion(self):
        d=self.crear()
        self.assertEqual(self.accion(d,'confirmar',True).status_code,200)
        self.assertEqual(self.accion(d,'cancelar').json()['estado'],'Cancelación solicitada')
        self.assertEqual(self.accion(d,'resolver_cancelacion',True,aceptar=False).json()['estado'],'Confirmado')
        self.assertEqual(self.accion(d,'cancelar').json()['estado'],'Cancelación solicitada')
        self.assertEqual(self.accion(d,'resolver_cancelacion',True,aceptar=True,liberar=True).json()['estado'],'Cancelado')
        self.assertEqual(self.stock(),20)
        self.assertFalse(ConfirmacionesEntrega.objects.get(id_pedido_id=d['id_pedido']).estado_confirmacion_entrega)

    def test_cancelar_pendiente_rechazar_propuesta_y_vencimiento(self):
        d=self.crear()
        self.assertEqual(self.accion(d,'cancelar').json()['estado'],'Cancelado')
        d=self.crear()
        self.assertEqual(self.accion(d,'contrapropuesta',True,cantidades=self.cantidades(4)).status_code,200)
        self.assertEqual(self.accion(d,'rechazar_contrapropuesta').json()['estado'],'Rechazado')
        self.assertEqual(self.stock(),20)
        d=self.crear()
        self.assertEqual(self.accion(d,'contrapropuesta',True,cantidades=self.cantidades(4)).status_code,200)
        pasado=timezone.now()-timedelta(hours=2)
        Publicaciones.objects.filter(pk=self.pub).update(fecha_limite_solicitud_publicacion=pasado,
            fecha_limite_resolucion_publicacion=pasado+timedelta(hours=1))
        self.assertEqual(self.accion(d,'aceptar_contrapropuesta',cantidades=self.cantidades()).status_code,400)
        self.assertEqual(self.accion(d,'expirar').json()['estado'],'Expirado')
        self.assertEqual(self.stock(),20)
        self.assertEqual(self.solicitud().status_code,400)

    def test_cupo_estricto_al_confirmar_y_reservar(self):
        a=self.crear(12)
        b=self.crear(10)
        self.assertEqual(self.stock(),20) # solicitudes no descuentan
        self.assertEqual(self.accion(a,'confirmar',True).status_code,200)
        self.assertEqual(self.stock(),8)
        self.assertEqual(self.accion(b,'confirmar',True).status_code,400)
        self.assertEqual(self.accion(b,'contrapropuesta',True,cantidades=self.cantidades(9)).status_code,400)
        self.assertEqual(self.accion(b,'contrapropuesta',True,cantidades=self.cantidades(8)).status_code,200)
        self.assertEqual(self.stock(),0)
        self.assertEqual(self.accion(b,'cancelar').status_code,200)
        self.assertEqual(self.stock(),8)

    def test_rol_y_sesion_requeridos(self):
        self.assertEqual(self.client.get('/api/comprador/pedidos/').status_code,401)
        self.assertEqual(self.get('emprendedor/pedidos/',self.comprador).status_code,403)

    def test_filtro_busqueda_y_paginacion(self):
        from unittest.mock import patch
        a = self.crear()
        b = self.crear(3)
        self.assertEqual(self.accion(b, 'rechazar', True).status_code, 200)
        ruta = 'comprador/pedidos/'
        with patch('apps.pedidos.services.TAM_PAGINA', 1):
            r = self.get(ruta + '?pagina=2', self.comprador).json()
            self.assertEqual(r['resultados'][0]['id_pedido'], a['id_pedido'])
            filtro = self.get(ruta + '?q=' + a['codigo_pedido'] + '&estado=curso', self.comprador).json()
            self.assertEqual(filtro['total'], 1)
            self.assertEqual(filtro['resultados'][0]['total'], '2.40')
        self.assertEqual(self.get(ruta + '?estado=Rechazado', self.comprador).json()['total'], 1)
        self.assertEqual(self.get(ruta + '?q=' + a['codigo_pedido'], self.ajeno).json()['total'], 0)
        self.assertEqual(self.get('emprendedor/pedidos/?q=' + a['codigo_pedido'], self.otro_vendedor).json()['total'], 0)
        self.assertEqual(self.get(ruta + '?estado=incorrecto', self.comprador).status_code, 400)

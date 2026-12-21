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

    # Fase 5: pruebas sobre las rutinas reales, no una simulación del navegador.
    def confirmado(self):
        d=self.crear()
        self.assertEqual(self.accion(d,'confirmar',True).status_code,200)
        return d

    def leer_credencial(self,d,token=None):
        return self.get(f'comprador/pedidos/{d["id_pedido"]}/credenciales/',token or self.comprador)

    def registrar_pago(self,d,habilitar=True,token=None):
        from apps.emprendimientos.models import ModalidadesPago
        modo=ModalidadesPago.objects.get(nombre_modalidad_pago='Efectivo').pk
        if habilitar:
            r=self.client.put('/api/emprendedor/pagos/modalidades/',{'modalidades':[modo]},
                content_type='application/json',HTTP_AUTHORIZATION=self.vendedor)
            self.assertEqual(r.status_code,200,r.content)
        return self.post(f'emprendedor/pedidos/{d["id_pedido"]}/pago/',{'id_modalidad_pago':modo},token or self.vendedor)

    def comprobar_entrega(self,datos,confirmar=False,token=None):
        return self.post('emprendedor/entregas/'+('confirmar/' if confirmar else 'verificar/'),datos,token or self.vendedor)

    def test_credencial_privada_y_pedido_ajeno(self):
        d=self.crear()
        self.assertEqual(self.leer_credencial(d).status_code,400)
        self.assertEqual(self.accion(d,'confirmar',True).status_code,200)
        r=self.leer_credencial(d)
        self.assertEqual(r.status_code,200,r.content)
        self.assertEqual(r['Cache-Control'],'no-store')
        self.assertRegex(r.json()['pin'],r'^[0-9]{6}$')
        self.assertRegex(r.json()['qr'],r'^UNIBITE:UB-[A-Z0-9]{6}:[0-9a-f]{64}$')
        for token in (self.vendedor,self.ajeno):
            self.assertEqual(self.leer_credencial(d,token).status_code,404)
        datos={'metodo':'qr','qr':r.json()['qr']}
        self.assertEqual(self.comprobar_entrega(datos,token=self.otro_vendedor).status_code,404)
        self.assertEqual(self.comprobar_entrega(datos,token=self.comprador).status_code,403)
        self.assertNotIn('pin',self.get(f'emprendedor/pedidos/{d["id_pedido"]}/',self.vendedor).json())

    def test_pago_externo_y_entrega_por_pin(self):
        d=self.confirmado()
        cred=self.leer_credencial(d).json()
        datos={'metodo':'manual','codigo_pedido':cred['codigo_pedido'],'pin':cred['pin']}
        self.assertEqual(self.registrar_pago(d,habilitar=False).status_code,400)
        r=self.comprobar_entrega(datos)
        self.assertEqual(r.status_code,200,r.content)
        self.assertEqual(r.json()['resultado'],'verificado')
        self.assertFalse(r.json()['pedido']['pagado'])
        self.assertEqual(self.comprobar_entrega(datos,True).status_code,400)
        self.assertEqual(self.registrar_pago(d).status_code,200)
        self.assertEqual(self.registrar_pago(d,habilitar=False).status_code,400)
        r=self.comprobar_entrega(datos,True)
        self.assertEqual(r.status_code,200,r.content)
        self.assertEqual(r.json()['pedido']['estado'],'Entregado')
        self.assertEqual(r.json()['pedido']['modalidad_pago'],'Efectivo')
        self.assertEqual(self.leer_credencial(d).status_code,400)
        self.assertEqual(self.comprobar_entrega(datos,True).status_code,400)
        self.assertFalse(ConfirmacionesEntrega.objects.get(id_pedido_id=d['id_pedido']).estado_confirmacion_entrega)

    def test_qr_bloqueo_y_desbloqueo(self):
        d=self.confirmado()
        cred=self.leer_credencial(d).json()
        datos={'metodo':'manual','codigo_pedido':cred['codigo_pedido'],'pin':str((int(cred['pin'])+1)%1000000).zfill(6)}
        for i in range(5):
            r=self.comprobar_entrega(datos)
            self.assertEqual(r.status_code,429 if i==4 else 400,r.content)
        c=ConfirmacionesEntrega.objects.get(id_pedido_id=d['id_pedido'])
        self.assertEqual(c.intentos_confirmacion_entrega,5)
        self.assertIsNotNone(c.fecha_bloqueo_hasta_confirmacion_entrega)
        verdadero={'metodo':'qr','qr':cred['qr']}
        self.assertEqual(self.comprobar_entrega(verdadero).status_code,429)
        ConfirmacionesEntrega.objects.filter(pk=c.pk).update(fecha_bloqueo_hasta_confirmacion_entrega=timezone.now()-timedelta(minutes=10))
        self.assertEqual(self.registrar_pago(d).status_code,200)
        r=self.comprobar_entrega(verdadero,True)
        self.assertEqual(r.status_code,200,r.content)
        self.assertEqual(r.json()['pedido']['estado'],'Entregado')

    def test_regeneracion_restringida_y_qr_anterior(self):
        from .credenciales import hashes_generacion
        d=self.confirmado()
        ruta=f'comprador/pedidos/{d["id_pedido"]}/credenciales/'
        self.assertEqual(self.post(ruta,{},self.comprador).status_code,400)
        self.assertEqual(self.post(ruta,{},self.ajeno).status_code,404)
        anterior=timezone.now()-timedelta(minutes=10)
        pin_hash,qr_hash=hashes_generacion(d['id_pedido'],anterior)
        ConfirmacionesEntrega.objects.filter(id_pedido_id=d['id_pedido']).update(
            fecha_generacion_confirmacion_entrega=anterior,hash_codigo_confirmacion_entrega=pin_hash,hash_token_qr_confirmacion_entrega=qr_hash)
        viejo=self.leer_credencial(d).json()
        r=self.post(ruta,{},self.comprador)
        self.assertEqual(r.status_code,200,r.content)
        self.assertNotEqual(viejo['qr'],r.json()['qr'])
        self.assertEqual(self.comprobar_entrega({'metodo':'qr','qr':viejo['qr']}).status_code,400)
        self.assertEqual(self.comprobar_entrega({'metodo':'qr','qr':r.json()['qr']}).status_code,200)

    def atrasar(self):
        pasado=timezone.now()-timedelta(hours=10)
        Publicaciones.objects.filter(pk=self.pub).update(fecha_limite_solicitud_publicacion=pasado,
            fecha_limite_resolucion_publicacion=pasado+timedelta(hours=1),
            fecha_entrega_publicacion=pasado+timedelta(hours=2),fecha_limite_retiro_publicacion=pasado+timedelta(hours=3))

    def test_retiro_tardio_o_no_retirado(self):
        a=self.confirmado()
        b=self.confirmado()
        ruta=f'emprendedor/pedidos/{b["id_pedido"]}/no-retirado/'
        self.assertEqual(self.post(ruta,{},self.vendedor).status_code,400)
        self.atrasar()
        self.assertEqual(self.leer_credencial(a).status_code,200)
        cred=self.leer_credencial(a).json()
        datos={'metodo':'qr','qr':cred['qr']}
        self.assertEqual(self.comprobar_entrega(datos).status_code,200)
        self.assertEqual(self.registrar_pago(a).status_code,200)
        self.assertEqual(self.comprobar_entrega(datos,True).json()['pedido']['estado'],'Entregado')
        self.assertEqual(self.post(ruta,{},self.otro_vendedor).status_code,404)
        r=self.post(ruta,{},self.vendedor)
        self.assertEqual(r.status_code,200,r.content)
        self.assertEqual(r.json()['estado'],'No retirado')
        self.assertEqual(self.leer_credencial(b).status_code,400)
        self.assertEqual(self.stock(),16)

    def test_configuracion_modalidades_por_negocio(self):
        from apps.emprendimientos.models import ModalidadesPago
        modo=ModalidadesPago.objects.get(nombre_modalidad_pago='Transferencia').pk
        url='/api/emprendedor/pagos/modalidades/'
        r=self.client.put(url,{'modalidades':[modo]},content_type='application/json',HTTP_AUTHORIZATION=self.vendedor)
        self.assertEqual(r.status_code,200,r.content)
        self.assertEqual(sum(m['habilitada'] for m in r.json()),1)
        self.assertFalse(any(m['habilitada'] for m in self.client.get(url,HTTP_AUTHORIZATION=self.otro_vendedor).json()))
        self.assertEqual(self.client.put(url,{'modalidades':[modo]},content_type='application/json',HTTP_AUTHORIZATION=self.comprador).status_code,403)
        d=self.confirmado()
        r=self.post(f'emprendedor/pedidos/{d["id_pedido"]}/pago/',{'id_modalidad_pago':modo},self.vendedor)
        self.assertEqual(r.status_code,200,r.content)
        self.assertEqual(r.json()['modalidad_pago'],'Transferencia')
        self.assertEqual(self.client.put(url,{'modalidades':[]},content_type='application/json',HTTP_AUTHORIZATION=self.vendedor).status_code,200)
        self.assertEqual(self.get(f'comprador/pedidos/{d["id_pedido"]}/',self.comprador).json()['modalidad_pago'],'Transferencia')

    def test_verificacion_y_pago_exigen_permisos_especificos(self):
        from apps.usuarios.models import RolesPermisos
        d=self.confirmado()
        cred=self.leer_credencial(d).json()
        # El rol conserva GESTIONAR_PEDIDO pero pierde la autorización específica.
        RolesPermisos.objects.filter(id_rol__nombre_rol='Emprendedor',id_permiso__codigo_permiso='CONFIRMAR_ENTREGA').update(estado_rol_permiso=False)
        self.assertEqual(self.comprobar_entrega({'metodo':'qr','qr':cred['qr']}).status_code,403)
        RolesPermisos.objects.filter(id_rol__nombre_rol='Emprendedor',id_permiso__codigo_permiso='CONFIRMAR_PAGO').update(estado_rol_permiso=False)
        self.assertEqual(self.get('emprendedor/pagos/modalidades/',self.vendedor).status_code,403)
        self.assertEqual(self.registrar_pago(d,habilitar=False).status_code,403)

    def test_intento_incorrecto_en_confirmacion_no_se_revierte(self):
        d=self.confirmado()
        cred=self.leer_credencial(d).json()
        self.assertEqual(self.registrar_pago(d).status_code,200)
        # QR sintácticamente correcto pero con token alterado.
        otro=cred['qr'][:-1]+('1' if cred['qr'][-1]=='0' else '0')
        r=self.comprobar_entrega({'metodo':'qr','qr':otro},True)
        self.assertEqual(r.status_code,400,r.content)
        self.assertEqual(ConfirmacionesEntrega.objects.get(id_pedido_id=d['id_pedido']).intentos_confirmacion_entrega,1)
        self.assertEqual(self.get(f'comprador/pedidos/{d["id_pedido"]}/',self.comprador).json()['estado'],'Confirmado')
        self.assertEqual(self.comprobar_entrega({'metodo':'qr','qr':cred['qr']},True).status_code,200)

    def test_resena_solo_entregado_y_destacado(self):
        d=self.confirmado()
        ruta=f'/api/comprador/pedidos/{d["id_pedido"]}/resena/'
        def reseñar(token,nota=5):
            return self.client.put(ruta,{'calificacion':nota,'comentario':'Muy bueno'},content_type='application/json',HTTP_AUTHORIZATION=token)
        self.assertEqual(reseñar(self.comprador).status_code,400)
        self.assertEqual(reseñar(self.ajeno).status_code,404)
        cred=self.leer_credencial(d).json()
        self.assertEqual(self.registrar_pago(d).status_code,200)
        self.assertEqual(self.comprobar_entrega({'metodo':'qr','qr':cred['qr']},True).status_code,200)
        self.assertEqual(reseñar(self.comprador,6).status_code,400)
        self.assertEqual(reseñar(self.comprador).status_code,200)
        self.assertEqual(reseñar(self.comprador,4).status_code,200)
        p=self.client.get(f'/api/publico/publicaciones/{self.pub}/').json()
        self.assertEqual(p['calificaciones']['total'],1)
        self.assertEqual(p['calificaciones']['promedio'],4)
        l=self.client.get('/api/publico/landing/').json()
        self.assertEqual(l['destacados'][0]['id_publicacion'],self.pub)

    def test_avisos_modo_propietario(self):
        d=self.crear()
        r=self.get('auth/avisos/?modo=Emprendedor',self.vendedor)
        self.assertEqual(r.status_code,200,r.content)
        self.assertGreater(r.json()['no_leidas'],0)
        item=r.json()['resultados'][0]
        self.assertEqual(self.post('auth/avisos/',{'modo':'Comprador','id':item['id']},self.ajeno).status_code,404)
        self.assertEqual(self.post('auth/avisos/',{'modo':'Emprendedor','id':item['id']},self.vendedor).status_code,200)
        self.assertEqual(self.get('auth/avisos/?modo=Emprendedor',self.comprador).status_code,403)

    def test_comando_expirar_libera_reserva_no_cierra_confirmado(self):
        from django.core.management import call_command
        d=self.confirmado()
        otro=self.crear()
        self.assertEqual(self.accion(otro,'contrapropuesta',True,cantidades=self.cantidades(4)).status_code,200)
        pasado=timezone.now()-timedelta(hours=2)
        Publicaciones.objects.filter(pk=self.pub).update(fecha_limite_solicitud_publicacion=pasado,
            fecha_limite_resolucion_publicacion=pasado+timedelta(hours=1))
        call_command('expirar_pedidos')
        self.assertEqual(self.get(f'comprador/pedidos/{otro["id_pedido"]}/',self.comprador).json()['estado'],'Expirado')
        self.assertEqual(self.get(f'comprador/pedidos/{d["id_pedido"]}/',self.comprador).json()['estado'],'Confirmado')
        self.assertEqual(self.stock(),18)
        call_command('expirar_pedidos')

from django.test import TestCase, override_settings
from django.core import mail
from django.core.management import call_command
from apps.usuarios.models import Personas,TiposPersona,Usuarios
from apps.usuarios.authentication import emitir_token
from apps.usuarios.services import roles_activos
from apps.emprendimientos.models import Negocios,SolicitudesNegocio
from apps.usuarios.models import CodigosVerificacion
import re

@override_settings(EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend')
class NegociosTest(TestCase):
    def cuenta(self,n):
        p=Personas.objects.create(id_tipo_persona=TiposPersona.objects.get(nombre_tipo_persona='Externo'),nombres_persona=n,apellidos_persona='Test')
        return Usuarios.objects.create(id_persona=p,correo_principal_usuario=n+'@example.org',contrasena_hash_usuario='test',correo_principal_verificado_usuario=True)
    def setUp(self):
        self.u=self.cuenta('solicitante'); self.a=self.cuenta('admin')
        call_command('habilitar_admin_local',correo=self.a.correo_principal_usuario,confirmar=True)
    def post(self,path,d,u=None,metodo='post'):
        return getattr(self.client,metodo)('/api/'+path,d,content_type='application/json',HTTP_AUTHORIZATION='Bearer '+emitir_token(u or self.u))
    def get(self,path,u=None):
        return self.client.get('/api/'+path,HTTP_AUTHORIZATION='Bearer '+emitir_token(u or self.u))
    def verificar(self):
        self.assertEqual(self.post('auth/institucional/enviar/',{'correo':'alumno@uteq.edu.ec.evil.org'}).status_code,400)
        self.assertEqual(self.post('auth/institucional/enviar/',{'correo':'alumno@uteq.edu.ec'}).status_code,200)
        self.assertEqual(self.post('auth/institucional/enviar/',{'correo':'alumno@uteq.edu.ec'}).status_code,400)
        codigo=re.search(r'Código: (\d{6})',mail.outbox[-1].body).group(1)
        falso='000000' if codigo!='000000' else '111111'
        self.assertEqual(self.post('auth/institucional/verificar/',{'codigo':falso}).status_code,400)
        self.assertEqual(CodigosVerificacion.objects.get(id_usuario=self.u).intentos_codigo_verificacion,1)
        self.assertEqual(self.post('auth/institucional/verificar/',{'codigo':codigo}).status_code,200)
        self.assertEqual(self.post('auth/institucional/verificar/',{'codigo':codigo}).status_code,400)
    def solicitud(self):
        d={'nombre':'Cocina','descripcion':'Alimentos','telefono':'0991112222','cedula':'0123456789'}
        self.assertEqual(self.post('auth/negocio/',d).status_code,400)
        self.verificar()
        r=self.post('auth/negocio/',d); self.assertEqual(r.status_code,201,r.content)
        self.assertEqual(self.post('auth/negocio/',d).status_code,400)
        return r.json()['id_solicitud_negocio']
    def test_aprobacion_y_avisos(self):
        pk=self.solicitud()
        self.assertNotIn('Emprendedor',roles_activos(self.u))
        ruta=f'admin/solicitudes-negocio/{pk}/resolver/'
        self.assertEqual(self.post(ruta,{'decision':'aprobar'}).status_code,403)
        self.assertEqual(self.get('admin/solicitudes-negocio/',self.a).status_code,200)
        r=self.post(ruta,{'decision':'aprobar'},self.a); self.assertEqual(r.status_code,200,r.content)
        self.assertIn('Emprendedor',roles_activos(self.u))
        self.assertEqual(self.post(ruta,{'decision':'aprobar'},self.a).status_code,400)
        a=self.get('auth/avisos/?modo=Comprador').json(); self.assertGreater(a['no_leidas'],0)
        self.assertEqual(self.post('auth/avisos/',{'modo':'Comprador','id':a['resultados'][0]['id']}).status_code,200)
        self.assertEqual(self.get('auth/avisos/?modo=Administrador').status_code,403)
    def test_rechazo_sin_rol(self):
        pk=self.solicitud(); ruta=f'admin/solicitudes-negocio/{pk}/resolver/'
        self.assertEqual(self.post(ruta,{'decision':'rechazar'},self.a).status_code,400)
        self.assertEqual(self.post(ruta,{'decision':'rechazar','observacion':'Revisar datos'},self.a).status_code,200)
        self.assertNotIn('Emprendedor',roles_activos(self.u))

    def test_admin_lugar_con_foto_y_auditoria(self):
        from io import BytesIO
        from pathlib import Path
        from tempfile import TemporaryDirectory
        from unittest.mock import patch
        from PIL import Image
        from django.core.files.uploadedfile import SimpleUploadedFile
        from apps.publicaciones.models import LugaresEntrega
        from apps.publicaciones import admin_lugares
        self.assertEqual(self.get('admin/auditoria/').status_code,403)
        self.assertEqual(self.get('admin/auditoria/',self.a).status_code,200)
        self.assertEqual(self.get('admin/lugares/').status_code,403)
        ruta='/api/admin/lugares/'
        buff=BytesIO(); Image.new('RGB',(30,30),'blue').save(buff,format='PNG')
        with TemporaryDirectory() as tmp, patch.object(admin_lugares,'DIRECTORIO',Path(tmp)):
            r=self.client.post(ruta,{'nombre':'Punto test','descripcion':'Entrada','activo':'true',
                'imagen':SimpleUploadedFile('foto.png',buff.getvalue(),content_type='image/png')},
                HTTP_AUTHORIZATION='Bearer '+emitir_token(self.a))
            self.assertEqual(r.status_code,201,r.content)
            l=LugaresEntrega.objects.get(pk=r.json()['id_lugar_entrega'])
            self.assertTrue(l.ruta_imagen_lugar_entrega.startswith('/media/lugares/'))
            self.assertEqual(len(list(Path(tmp).glob('*.jpg'))),1)
            # El punto existente se desactiva sin eliminarlo.
            r=self.post('admin/lugares/'+str(l.pk)+'/',{'nombre':'Punto test','descripcion':'Cambio','activo':False},self.a,metodo='patch')
            self.assertEqual(r.status_code,200,r.content)
            l.refresh_from_db(); self.assertFalse(l.estado_lugar_entrega)

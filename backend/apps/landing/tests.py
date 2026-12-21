from django.test import TestCase
from django.core.management import call_command
from apps.usuarios.models import Personas,TiposPersona,Usuarios
from apps.usuarios.authentication import emitir_token
from .models import ConfiguracionLanding

class LandingTest(TestCase):
    def setUp(self):
        p=Personas.objects.create(id_tipo_persona=TiposPersona.objects.get(nombre_tipo_persona='Externo'),nombres_persona='Admin',apellidos_persona='Test')
        self.u=Usuarios.objects.create(id_persona=p,correo_principal_usuario='admin@example.org',contrasena_hash_usuario='test',correo_principal_verificado_usuario=True)
        self.auth={'HTTP_AUTHORIZATION':'Bearer '+emitir_token(self.u)}
        call_command('habilitar_admin_local',correo=self.u.correo_principal_usuario,confirmar=True)
    def test_borrador_publicacion_y_revision(self):
        base='/api/admin/landing/'
        d=self.client.get(base,**self.auth).json()
        d['contenido']['secciones'][0]['titulo']='Nueva portada'
        publico=self.client.get('/api/publico/landing/').json()
        r=self.client.put(base,{'revision':d['revision'],'contenido':d['contenido']},content_type='application/json',**self.auth)
        self.assertEqual(r.status_code,200,r.content)
        self.assertEqual(self.client.get('/api/publico/landing/').json()['secciones']['heroe']['titulo'],publico['secciones']['heroe']['titulo'])
        self.assertEqual(self.client.get(base+'previa/',**self.auth).json()['secciones']['heroe']['titulo'],'Nueva portada')
        self.assertEqual(self.client.get(base+'previa/').status_code,401)
        self.assertEqual(self.client.post(base+'publicar/',{'revision':d['revision']},content_type='application/json',**self.auth).status_code,409)
        self.assertEqual(self.client.post(base+'publicar/',{'revision':r.json()['revision']},content_type='application/json',**self.auth).status_code,200)
        self.assertEqual(self.client.get('/api/publico/landing/').json()['secciones']['heroe']['titulo'],'Nueva portada')
        self.assertEqual(ConfiguracionLanding.objects.get(pk=1).version_publicada,d['version']+1)
    def test_valida_rutas_y_orden(self):
        base='/api/admin/landing/'
        d=self.client.get(base,**self.auth).json()
        d['contenido']['secciones'][0]['imagen_url']='//malicioso.test/a.jpg'
        self.assertEqual(self.client.put(base,d,content_type='application/json',**self.auth).status_code,400)

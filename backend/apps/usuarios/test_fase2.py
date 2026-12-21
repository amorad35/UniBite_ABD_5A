import re
from django.core import mail
from django.test import TestCase, override_settings
from django.core.cache import cache
from apps.usuarios.models import Usuarios


@override_settings(EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend')
class CuentasTest(TestCase):
    def post(self, ruta, datos):
        return self.client.post('/api/auth/'+ruta+'/', datos, content_type='application/json')

    def test_ciclo(self):
        cache.clear()
        op = self.client.get('/api/publico/registro/opciones/').json()
        c = op['carreras'][0]
        correo = 'cuenta@example.org'
        tipo = next(t for t in op['tipos_persona'] if t['nombre_tipo_persona']=='Estudiante')
        d = dict(nombres='Test', apellidos='Ejemplo', correo=correo, contrasena='Ejemplo.Prueba!732',
                 id_tipo_persona=tipo['id_tipo_persona'], id_carrera=c['id_carrera'], id_facultad=-1)
        self.assertEqual(self.post('registro', d).status_code, 400)
        d['id_facultad'] = c['id_facultad']
        r = self.post('registro', d)
        self.assertEqual(r.status_code, 201, r.content)
        pendiente = r.json()['pendiente']
        self.assertFalse(Usuarios.objects.get().correo_principal_verificado_usuario)
        def ultimo():
            return re.search(r'[0-9]{6}', mail.outbox[-1].body)[0]
        v = dict(pendiente=pendiente, codigo=ultimo())
        token = self.post('verificar-correo', v).json()['token']
        self.assertEqual(self.post('verificar-correo', v).status_code, 400)
        def yo():
            return self.client.get('/api/auth/yo/', HTTP_AUTHORIZATION='Bearer '+token)
        self.assertIn('Comprador', yo().json()['roles'])
        self.assertEqual(self.post('acceso', d).status_code, 200)
        self.post('recuperacion/solicitar', dict(correo=correo))
        rec = dict(correo=correo, codigo=ultimo(), nueva='Otra.Prueba!62127')
        self.assertEqual(self.post('recuperacion/verificar', rec).status_code, 200)
        self.assertEqual(self.post('recuperacion/restablecer', rec).status_code, 200)
        self.assertEqual(self.post('recuperacion/restablecer', rec).status_code, 400)
        self.assertEqual(yo().status_code, 401)
        self.assertEqual(self.post('acceso', d).status_code, 401)
        self.assertEqual(self.post('acceso', dict(d, contrasena=rec['nueva'])).status_code, 200)

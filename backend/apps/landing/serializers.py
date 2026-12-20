import re
from rest_framework import serializers

CLAVES=('heroe','destacados','recomendaciones','emprendimientos','puntos_entrega','emprende','pie')
ENLACES={'','index.html','catalogo.html','acceso.html?modo=registro','panel.html#/emprender','#destacados'}
IMAGEN=re.compile(r'^(?:assets/fotos/[a-zA-Z0-9_-]+\.(?:jpg|jpeg|png|webp)|/media/(?:productos|lugares)/[a-f0-9]{32}\.jpg)$')

def imagen(v):
    if v and not IMAGEN.fullmatch(v):
        raise serializers.ValidationError('Usa una ruta de imagen local permitida.')
    return v

class Seccion(serializers.Serializer):
    clave=serializers.ChoiceField(choices=CLAVES)
    etiqueta=serializers.CharField(max_length=80,allow_blank=True)
    titulo=serializers.CharField(max_length=150)
    subtitulo=serializers.CharField(max_length=500,allow_blank=True)
    texto_boton=serializers.CharField(max_length=60,allow_blank=True)
    enlace_boton=serializers.ChoiceField(choices=sorted(ENLACES),allow_blank=True)
    imagen_url=serializers.CharField(max_length=250,allow_blank=True,validators=[imagen])
    imagen_secundaria_url=serializers.CharField(max_length=250,allow_blank=True,validators=[imagen])
    orden=serializers.IntegerField(min_value=1,max_value=7)
    visible=serializers.BooleanField()

class Recomendacion(serializers.Serializer):
    id=serializers.IntegerField(min_value=1,required=False,allow_null=True)
    titulo=serializers.CharField(max_length=120)
    texto=serializers.CharField(max_length=400)
    autor=serializers.CharField(max_length=100,allow_blank=True)
    icono=serializers.CharField(max_length=8,allow_blank=True)
    orden=serializers.IntegerField(min_value=1,max_value=99)
    visible=serializers.BooleanField()

class ConfiguracionSerializer(serializers.Serializer):
    dias=serializers.IntegerField(min_value=1,max_value=365)
    cantidad=serializers.IntegerField(min_value=1,max_value=24)
    anuncio=serializers.CharField(max_length=1000,allow_blank=True)
    mostrar_anuncio=serializers.BooleanField()
    correo_contacto=serializers.EmailField(max_length=254,allow_blank=True)
    secciones=Seccion(many=True)
    recomendaciones=Recomendacion(many=True,max_length=12)

    def validate(self,d):
        s=d['secciones']
        if sorted(x['clave'] for x in s)!=sorted(CLAVES) or sorted(x['orden'] for x in s)!=list(range(1,8)):
            raise serializers.ValidationError('Las siete secciones requieren claves y órdenes únicos.')
        pie=next(x for x in s if x['clave']=='pie')
        heroe=next(x for x in s if x['clave']=='heroe')
        if not heroe['subtitulo'] or not pie['visible'] or pie['orden']!=7 or heroe['enlace_boton'] not in ('','catalogo.html'):
            raise serializers.ValidationError('El pie permanece visible y último; la búsqueda conduce al catálogo.')
        ids=[r['id'] for r in d['recomendaciones'] if r.get('id')]
        if len(ids)!=len(set(ids)):
            raise serializers.ValidationError('Recomendaciones duplicadas.')
        if d['mostrar_anuncio'] and not d['anuncio']:
            raise serializers.ValidationError('Escribe el anuncio antes de mostrarlo.')
        return d

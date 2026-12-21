"""Ejecutar periódicamente desde un proceso autorizado; no cierra confirmados."""
from django.core.management.base import BaseCommand, CommandError
from django.db import connection, transaction, DatabaseError
from django.utils import timezone
from apps.pedidos.models import Pedidos
from apps.publicaciones.models import Publicaciones

class Command(BaseCommand):
    help='Expira solicitudes pendientes cuyo plazo de resolución ya terminó.'
    def add_arguments(self,parser):
        parser.add_argument('--limite',type=int,default=100)

    def handle(self,*args,**options):
        limite=options['limite']
        if not 1<=limite<=1000:
            raise CommandError('El límite debe estar entre 1 y 1000.')
        estados=['Pendiente','Contrapropuesta pendiente']
        ids=list(Pedidos.objects.filter(id_estado_pedido__nombre_estado_pedido__in=estados,
            id_publicacion__fecha_limite_resolucion_publicacion__lte=timezone.now()).order_by('pk').values_list('pk','id_publicacion_id')[:limite])
        total=0
        for pk,pub in ids:
            # El mismo orden de bloqueos que usa sp_expirar_pedido.
            with transaction.atomic():
                Publicaciones.objects.select_for_update().get(pk=pub)
                p=Pedidos.objects.select_for_update().get(pk=pk)
                if p.id_estado_pedido.nombre_estado_pedido not in estados:
                    continue
                if p.id_publicacion.fecha_limite_resolucion_publicacion>timezone.now():
                    continue
                with connection.cursor() as c:
                    c.execute('CALL unibite.sp_expirar_pedido(%s)',[pk])
                total+=1
        self.stdout.write(f'Pedidos expirados: {total}')

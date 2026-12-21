/* Pedidos reales V3.3: componentes reutilizados en catálogo y panel. */
const PedidosReal = (() => {
  const E = UB.esc;
  const contador = (o, valor=0, max=500) => `<div class="opcion"><span><b>${E(o.nombre)}</b><small class="texto-suave">${UB.dinero(o.precio)}</small></span>
    <span class="contador"><button type="button" data-menos aria-label="Quitar ${E(o.nombre)}">−</button><input type="number" min="0" max="${max}" step="1" value="${valor}" data-cantidad="${E(o.id_detalle_publicacion)}" data-precio="${E(o.precio)}" aria-label="Cantidad de ${E(o.nombre)}"><button type="button" data-mas aria-label="Agregar ${E(o.nombre)}">+</button></span></div>`;
  function conectarContadores(el, actualizar) {
    el.querySelectorAll('[data-menos],[data-mas]').forEach(b=>b.onclick=()=>{
      const i=b.closest('.contador').querySelector('input');
      i.value=Math.max(0,Math.min(Number(i.max),(Number(i.value)||0)+(b.hasAttribute('data-mas')?1:-1)));
      actualizar();
    });
    el.querySelectorAll('[data-cantidad]').forEach(i=>i.oninput=actualizar);
    actualizar();
  }
  function leer(el) {
    const inputs=[...el.querySelectorAll('[data-cantidad]')];
    if(inputs.some(i=>!i.checkValidity() || i.value===''))throw Error('Revisa las cantidades.');
    const items=inputs.filter(i=>Number(i.value)>0).map(i=>({id_detalle_publicacion:i.dataset.cantidad,cantidad:Number(i.value)}));
    if(!items.length)throw Error('Selecciona al menos una unidad.');
    return items;
  }
  function calcular(el) {
    const inputs=[...el.querySelectorAll('[data-cantidad]')];
    return {valido:inputs.every(i=>i.checkValidity()&&i.value!==''),unidades:inputs.reduce((s,i)=>s+(Number(i.value)||0),0),
      total:inputs.reduce((s,i)=>s+Math.round(Number(i.dataset.precio)*100)*(Number(i.value)||0),0)/100};
  }
  function cantidadesFormulario(titulo,opciones,observacion,alGuardar,volver) {
    const {el}=UB.cajon({titulo,html:`<div class="cantidades">${opciones.map(o=>contador(o,o.inicial||0,o.maximo||500)).join('')}</div>
      <label class="campo"><span>Observación opcional</span><textarea id="nota-pedido" maxlength="500">${E(observacion||'')}</textarea></label><p id="pedido-error" class="error-campo" role="alert"></p>`,
      pie:'<div class="compra-pie"><small>Total estimado</small><b id="pedido-total"></b></div><button type="button" class="btn btn-borde" id="pedido-volver">Volver</button><button type="button" class="btn btn-accion" id="pedido-guardar">Enviar</button>'});
    const b=el.querySelector('#pedido-guardar');
    const actualizar=()=>{const c=calcular(el);el.querySelector('#pedido-total').textContent=UB.dinero(c.total);b.disabled=!c.valido||c.unidades<=0;};
    conectarContadores(el,actualizar);
    el.querySelector('#pedido-volver').onclick=volver;
    b.onclick=async()=>{
      b.disabled=true;
      try{await alGuardar(leer(el),el.querySelector('#nota-pedido').value);}
      catch(e){el.querySelector('#pedido-error').textContent=e.message;actualizar();}
    };
  }

  function mostrar(d,vendedor,alCambiar=()=>{}) {
    const base=vendedor?'/emprendedor/pedidos/':'/comprador/pedidos/';
    const estado=d.estado, vencido=d.fuera_plazo;
    const pendientes=['Pendiente','Contrapropuesta pendiente'].includes(estado);
    const acciones=[];
    if(pendientes&&vencido)acciones.push(['expirar','Registrar vencimiento']);
    else if(vendedor&&estado==='Pendiente')acciones.push(['confirmar','Confirmar pedido'],['contrapropuesta','Proponer cambios'],['rechazar','Rechazar']);
    else if(!vendedor&&estado==='Contrapropuesta pendiente')acciones.push(['aceptar_contrapropuesta','Elegir cantidades'],['rechazar_contrapropuesta','Rechazar propuesta']);
    if(!vendedor&&((pendientes&&!vencido)||estado==='Confirmado'))acciones.push(['cancelar',estado==='Confirmado'?'Solicitar cancelación':'Cancelar solicitud']);
    if(vendedor&&estado==='Cancelación solicitada')acciones.push(['aceptar_cancelacion','Aceptar cancelación'],['rechazar_cancelacion','Rechazar cancelación']);
    if(!vendedor&&estado==='Entregado')acciones.push(['resena','Escribir o editar reseña']);
    if(!vendedor&&estado==='Confirmado')acciones.push(['ver_credencial','Ver PIN / QR']);
    if(vendedor&&!d.pagado&&['Confirmado','No retirado','Entregado'].includes(estado))acciones.push(['registrar_pago','Registrar pago']);
    if(vendedor&&estado==='Confirmado'){
      acciones.push(['validar_entrega','Validar entrega']);
      if(d.plazo_retiro_vencido)acciones.push(['no_retirado','Marcar no retirado']);
    }
    const confirmado=estado==='Confirmado';
    const filas=d.detalles.map(x=>`<li><b>${E(x.nombre)}</b> · ${UB.dinero(x.precio)}<small> Solicitadas: ${x.solicitada} · Confirmadas: ${x.confirmada}</small></li>`).join('');
    const tablaConfirmada=`<div class="pedido-tabla"><table class="tabla"><thead><tr><th>Opción</th><th>Cantidad</th><th>Precio unitario</th></tr></thead><tbody>${d.detalles.filter(x=>x.confirmada>0).map(x=>`<tr><td>${E(x.nombre)}</td><td>${E(x.confirmada)}</td><td>${UB.dinero(x.precio)}</td></tr>`).join('')}</tbody></table></div>`;
    const c=d.contrapropuesta;
    const propuesta=c?`<h3>Contrapropuesta · ${E(c.estado)}</h3><p>${E(c.observacion)}</p><ul>${c.detalles.map(x=>`<li>${E(x.nombre)} · ${x.cantidad} × ${UB.dinero(x.precio)}</li>`).join('')}</ul>${c.respuesta?`<p>${E(c.respuesta)}</p>`:''}`:'';
    const html=`<p>${UB.estado(estado)}</p><h3>${E(d.titulo)}</h3><p>${vendedor?'Comprador: '+E(d.comprador):'Negocio: '+E(d.negocio)}</p>
      <p>📍 ${E(d.lugar)} · ${UB.fecha(d.fecha_entrega)}<br>${confirmado?'':`Resolver hasta ${UB.fecha(d.fecha_resolucion)}<br>`}Retiro hasta ${UB.fecha(d.fecha_retiro)}</p>
      ${confirmado?`<h3>Productos a entregar</h3>${tablaConfirmada}`:`<ul class="lista-simple">${filas}</ul>`}<p><b>${confirmado?'Total confirmado':'Total'}: ${UB.dinero(d.total)}</b></p>${d.observacion?`<p>Nota: ${E(d.observacion)}</p>`:''}
      ${confirmado?'':propuesta}
      ${pendientes&&vencido?'<p class="texto-suave">El plazo terminó. Registra el vencimiento para liberar reservas de contrapropuestas.</p>':''}
      ${['Confirmado','Entregado','No retirado','Cancelación solicitada','Cancelado'].includes(estado)?`<p><b>${EntregasReal.textoPago(d)}</b></p>`:''}
      ${estado==='Confirmado'&&d.plazo_retiro_vencido?'<p class="texto-suave">El plazo de retiro terminó. El PIN y QR siguen activos mientras el pedido continúe confirmado.</p>':''}
      <details class="mas"><summary>Historial del pedido</summary><ul class="linea-tiempo">${d.historial.map(h=>`<li><b>${E(h.id_estado_pedido_nuevo__nombre_estado_pedido)}</b><br><small class="texto-suave">${UB.fecha(h.fecha_historial_estado_pedido)}</small></li>`).join('')}</ul></details><p id="pedido-error" class="error-campo" role="alert"></p>`;
    const {el}=UB.cajon({titulo:E(d.codigo_pedido),html,pie:acciones.map(([a,t])=>`<button type="button" data-accion-pedido="${a}" class="btn ${['confirmar','aceptar_contrapropuesta'].includes(a)?'btn-accion':'btn-borde'}">${E(t)}</button>`).join('')});
    async function enviar(datos){
      const nuevo=await UB.api(base+d.id_pedido+'/accion/',{metodo:'POST',datos});
      UB.aviso('Pedido actualizado.');alCambiar();mostrar(nuevo,vendedor,alCambiar);
    }
    el.querySelectorAll('[data-accion-pedido]').forEach(b=>b.onclick=async()=>{
      const a=b.dataset.accionPedido;
      const volver=()=>mostrar(d,vendedor,alCambiar);
      const actualiza=nuevo=>{alCambiar();mostrar(nuevo,vendedor,alCambiar);};
      if(a==='resena'){
        try{
          const ruta=base+d.id_pedido+'/resena/';
          const r=(await UB.api(ruta)).resena;
          const caja=UB.cajon({titulo:'Reseña del pedido',html:`<form><label class="campo"><span>Calificación</span><select name="calificacion">${[5,4,3,2,1].map(n=>`<option value="${n}" ${n===(r?.calificacion||5)?'selected':''}>${n}/5</option>`).join('')}</select></label><label class="campo"><span>Comentario</span><textarea name="comentario" maxlength="1000">${E(r?.comentario||'')}</textarea></label>${r?.visible===false?'<p>Esta reseña está moderada.</p>':'<button class="btn btn-accion" type="submit">Guardar reseña</button>'}</form>`,pie:'<button class="btn btn-borde" id="volver-resena">Volver</button>'});
          caja.el.querySelector('#volver-resena').onclick=volver;
          const f=caja.el.querySelector('form');
          f.onsubmit=async e=>{e.preventDefault();if(r?.visible===false)return;const b=f.querySelector('button');b.disabled=true;try{await UB.api(ruta,{metodo:'PUT',datos:{calificacion:Number(f.elements.calificacion.value),comentario:f.elements.comentario.value}});UB.aviso('Reseña guardada.');volver();}catch(e){UB.aviso(e.message,'mal');b.disabled=false;}};
        }catch(e){UB.aviso(e.message,'mal');}
        return;
      }
      if(a==='ver_credencial'){EntregasReal.comprador(d,volver);return;}
      if(a==='registrar_pago'){EntregasReal.pago(d,actualiza,volver);return;}
      if(a==='validar_entrega'){
        EntregasReal.abrir(d,alCambiar,()=>abrir(d.id_pedido,vendedor,alCambiar));return;
      }
      if(a==='no_retirado'){
        if(!window.confirm('¿Marcar '+d.codigo_pedido+' como no retirado? El PIN y QR se desactivarán. No se recuperan unidades ni se realiza devolución automática.'))return;
        b.disabled=true;
        try{actualiza(await UB.api(base+d.id_pedido+'/no-retirado/',{metodo:'POST',datos:{}}));UB.aviso('Pedido marcado como no retirado.');}
        catch(e){el.querySelector('#pedido-error').textContent=e.message;b.disabled=false;}
        return;
      }
      if(a==='contrapropuesta'||a==='aceptar_contrapropuesta'){
        const opciones=a==='contrapropuesta'?d.opciones.map(o=>({...o,inicial:d.detalles.find(x=>x.id_detalle_publicacion===o.id_detalle_publicacion)?.solicitada||0})):c.detalles.map(o=>({...o,inicial:o.cantidad,maximo:o.cantidad}));
        cantidadesFormulario(a==='contrapropuesta'?'Proponer cantidades':'Aceptar contrapropuesta',opciones,'',
          (cantidades,observacion)=>enviar({accion:a,cantidades,observacion}),()=>mostrar(d,vendedor,alCambiar));
        return;
      }
      if(a==='aceptar_cancelacion'){
        const caja=UB.cajon({titulo:'Aceptar cancelación',html:'<p>El pedido quedará cancelado.</p><label class="casilla"><input type="checkbox" id="liberar"> Recuperar unidades disponibles</label><p id="pedido-error" class="error-campo" role="alert"></p>',pie:'<button class="btn btn-borde" id="volver-pedido">Volver</button><button class="btn btn-accion" id="resolver-pedido">Aceptar</button>'});
        caja.el.querySelector('#volver-pedido').onclick=()=>mostrar(d,vendedor,alCambiar);
        const guardar=caja.el.querySelector('#resolver-pedido');
        guardar.onclick=async()=>{guardar.disabled=true;try{await enviar({accion:'resolver_cancelacion',aceptar:true,liberar:caja.el.querySelector('#liberar').checked});}catch(e){caja.el.querySelector('#pedido-error').textContent=e.message;guardar.disabled=false;}};
        return;
      }
      if(!window.confirm(b.textContent+' · '+d.codigo_pedido+'?'))return;
      el.querySelectorAll('[data-accion-pedido]').forEach(x=>x.disabled=true);
      try{await enviar(a==='rechazar_cancelacion'?{accion:'resolver_cancelacion',aceptar:false,liberar:false}:{accion:a});}
      catch(e){el.querySelector('#pedido-error').textContent=e.message;el.querySelectorAll('[data-accion-pedido]').forEach(x=>x.disabled=false);}
    });
  }

  async function abrir(id,vendedor,alCambiar){
    const base=vendedor?'/emprendedor/pedidos/':'/comprador/pedidos/';
    try{mostrar(await UB.api(base+id+'/'),vendedor,alCambiar);}
    catch(e){UB.aviso(e.message,'mal');}
  }

  function panel(vista,vendedor){
    const base=vendedor?'/emprendedor/pedidos/':'/comprador/pedidos/';
    const ruta=vendedor?'#/pedidos':'#/mis-pedidos';
    let pagina=1,version=0;
    const estados=['Pendiente','Contrapropuesta pendiente','Confirmado','Cancelación solicitada','Cancelado','Rechazado','Expirado','Entregado','No retirado'];
    vista.classList.add('vista-pedidos-real');
    vista.innerHTML=`<div class="vista-cab"><div><h1>${vendedor?'Pedidos recibidos':'Mis pedidos'}</h1><p id="resumen-pedidos" aria-live="polite"></p></div><div class="herramientas">${vendedor?'<button class="btn btn-borde" id="configurar-pagos">Modalidades de pago</button>':''}<button class="btn btn-borde" id="actualizar-pedidos">Actualizar</button></div></div>
      <form class="herramientas" id="filtros-pedidos"><input type="search" class="control" maxlength="150" id="buscar-pedidos" aria-label="Buscar pedidos" placeholder="Buscar código o publicación"><select class="control ${vendedor?'filtro-estado-vendedor':''}" id="estado-pedidos" aria-label="Filtrar por estado"><option value="curso" selected>En curso</option>${estados.map(e=>`<option>${E(e)}</option>`).join('')}<option value="">Todos los pedidos</option></select><button class="btn btn-borde" type="submit">Buscar</button></form>
      ${vendedor?`<button type="button" class="btn btn-borde filtros-abrir" id="alternar-filtros" aria-expanded="false" aria-controls="lista-filtros">Filtros · En curso</button><div id="lista-filtros" class="pedidos-filtros" role="group" aria-label="Filtrar por estado">${[['curso','En curso'],...estados.map(e=>[e,e]),['','Todos']].map(([valor,texto])=>`<button type="button" class="chip ${valor==='curso'?'activo':''}" data-filtro-estado="${E(valor)}" aria-pressed="${valor==='curso'}">${E(texto)}</button>`).join('')}</div>`:''}
      <div id="resultados-pedidos" aria-live="polite"></div><div class="paginacion-pedidos" id="paginacion-pedidos" hidden><button class="btn btn-borde" id="prev-pedidos">Anterior</button><span id="pagina-pedidos"></span><button class="btn btn-borde" id="next-pedidos">Siguiente</button></div>`;
    const $=sel=>vista.querySelector(sel);
    const raiz=$('#resultados-pedidos');
    let q='',estado=$('#estado-pedidos').value;
    const render=async()=>{
      if(!raiz.isConnected)return;
      const turno=++version;
      try{
        const d=await UB.api(base+'?'+new URLSearchParams({pagina,q,estado}));
        if(turno!==version||location.hash!==ruta||!raiz.isConnected)return;
        pagina=d.pagina;
        const paginas=Math.max(1,Math.ceil(d.total/d.tam));
        $('#resumen-pedidos').textContent=d.total+' pedido(s)';
        const tarjetas=`<div class="pedidos-tarjetas">${d.resultados.map(p=>`<article class="pedido-tarjeta"><div class="pedido-tarjeta-cab"><b>${E(p.codigo_pedido)}</b>${UB.estado(p.estado)}</div><p>👤 ${E(p.comprador)}</p><p>🧾 ${E(p.titulo)}</p><p>📍 ${E(p.lugar)} · ${UB.fecha(p.fecha_entrega)}</p><div class="pedido-tarjeta-pie"><strong>${UB.dinero(p.total)}</strong><button type="button" class="btn btn-sm" data-pedido-real="${E(p.id_pedido)}">Ver detalle</button></div></article>`).join('')}</div>`;
        const tabla=`<div class="tabla-caja"><table class="tabla gestion"><thead><tr><th>N.º</th><th>Publicación</th><th>Entrega</th><th>Estado</th><th>Total</th><th>Acciones</th></tr></thead><tbody>${d.resultados.map(p=>`<tr><td data-etiqueta="N.º"><b>${E(p.codigo_pedido)}</b></td><td data-etiqueta="Publicación">${E(p.titulo)}<br><small>${E(p.negocio)}</small></td><td data-etiqueta="Entrega">${UB.fecha(p.fecha_entrega)}<br><small>${E(p.lugar)}</small></td><td data-etiqueta="Estado">${UB.estado(p.estado)}</td><td data-etiqueta="Total">${UB.dinero(p.total)}</td><td data-etiqueta="Acciones"><button class="btn btn-sm" data-pedido-real="${E(p.id_pedido)}">Ver detalle</button></td></tr>`).join('')}</tbody></table></div>`;
        $('#resultados-pedidos').innerHTML=d.resultados.length?(vendedor?tarjetas:tabla):'<p class="vacio">No hay pedidos que coincidan.</p>';
        $('#paginacion-pedidos').hidden=paginas<=1;
        $('#pagina-pedidos').textContent='Página '+pagina+' de '+paginas;
        $('#prev-pedidos').disabled=pagina<=1;
        $('#next-pedidos').disabled=pagina>=paginas;
        vista.querySelectorAll('[data-pedido-real]').forEach(b=>b.onclick=()=>abrir(b.dataset.pedidoReal,vendedor,render));
      }catch(e){if(turno===version&&location.hash===ruta&&raiz.isConnected){$('#resultados-pedidos').innerHTML=`<p class="vacio">${E(e.message)}</p>`;$('#paginacion-pedidos').hidden=true;}}
    };
    function filtrar(){q=$('#buscar-pedidos').value.trim();estado=$('#estado-pedidos').value;pagina=1;render();}
    $('#filtros-pedidos').onsubmit=e=>{e.preventDefault();filtrar();};
    $('#estado-pedidos').onchange=()=>{const valor=$('#estado-pedidos').value;vista.querySelectorAll('[data-filtro-estado]').forEach(x=>{const activo=x.dataset.filtroEstado===valor;x.classList.toggle('activo',activo);x.setAttribute('aria-pressed',String(activo));});filtrar();};
    const alternarFiltros=$('#alternar-filtros');
    if(alternarFiltros) alternarFiltros.onclick=()=>{const abierto=alternarFiltros.getAttribute('aria-expanded')!=='true';alternarFiltros.setAttribute('aria-expanded',String(abierto));$('#lista-filtros').classList.toggle('desplegados',abierto);};
    vista.querySelectorAll('[data-filtro-estado]').forEach(b=>b.onclick=()=>{ if(alternarFiltros) alternarFiltros.textContent='Filtros · '+b.textContent; $('#estado-pedidos').value=b.dataset.filtroEstado; vista.querySelectorAll('[data-filtro-estado]').forEach(x=>{const activo=x===b;x.classList.toggle('activo',activo);x.setAttribute('aria-pressed',String(activo));}); filtrar(); });
    $('#actualizar-pedidos').onclick=render;
    const configurar=$('#configurar-pagos');
    if(configurar)configurar.onclick=()=>EntregasReal.configuracion(()=>{document.querySelector('.cajon [data-cerrar]')?.click();render();});
    $('#prev-pedidos').onclick=()=>{if(pagina>1){pagina--;render();}};
    $('#next-pedidos').onclick=()=>{pagina++;render();};
    return render().then(()=>{
      if(location.hash!==ruta||!raiz.isConnected)return;
      const id=sessionStorage.getItem('unibite.abrirPedido');
      if(id){sessionStorage.removeItem('unibite.abrirPedido');abrir(id,vendedor,render);}
    });
  }
  return {contador,conectarContadores,leer,calcular,mostrar,panel};
})();

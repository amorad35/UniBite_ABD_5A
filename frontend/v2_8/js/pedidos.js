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
    const filas=d.detalles.map(x=>`<li><b>${E(x.nombre)}</b> · ${UB.dinero(x.precio)}<small> Solicitadas: ${x.solicitada} · Confirmadas: ${x.confirmada}</small></li>`).join('');
    const c=d.contrapropuesta;
    const html=`<p>${UB.estado(estado)}</p><h3>${E(d.titulo)}</h3><p>${vendedor?'Comprador: '+E(d.comprador):'Negocio: '+E(d.negocio)}</p>
      <p>📍 ${E(d.lugar)} · ${UB.fecha(d.fecha_entrega)}<br>Resolver hasta ${UB.fecha(d.fecha_resolucion)}<br>Retiro hasta ${UB.fecha(d.fecha_retiro)}</p>
      <ul class="lista-simple">${filas}</ul><p><b>Total: ${UB.dinero(d.total)}</b></p>${d.observacion?`<p>Nota: ${E(d.observacion)}</p>`:''}
      ${c?`<h3>Contrapropuesta · ${E(c.estado)}</h3><p>${E(c.observacion)}</p><ul>${c.detalles.map(x=>`<li>${E(x.nombre)} · ${x.cantidad} × ${UB.dinero(x.precio)}</li>`).join('')}</ul>${c.respuesta?`<p>${E(c.respuesta)}</p>`:''}`:''}
      ${pendientes&&vencido?'<p class="texto-suave">El plazo terminó. Registra el vencimiento para liberar reservas de contrapropuestas.</p>':''}
      ${estado==='Confirmado'?'<p class="texto-suave">Pago y validación de entrega se habilitan en la Fase 5.</p>':''}
      <details class="mas"><summary>Historial del pedido</summary><ul>${d.historial.map(h=>`<li>${E(h.id_estado_pedido_nuevo__nombre_estado_pedido)} · ${UB.fecha(h.fecha_historial_estado_pedido)}</li>`).join('')}</ul></details><p id="pedido-error" class="error-campo" role="alert"></p>`;
    const {el}=UB.cajon({titulo:E(d.codigo_pedido),html,pie:acciones.map(([a,t])=>`<button type="button" data-accion-pedido="${a}" class="btn ${['confirmar','aceptar_contrapropuesta'].includes(a)?'btn-accion':'btn-borde'}">${E(t)}</button>`).join('')});
    async function enviar(datos){
      const nuevo=await UB.api(base+d.id_pedido+'/accion/',{metodo:'POST',datos});
      UB.aviso('Pedido actualizado.');alCambiar();mostrar(nuevo,vendedor,alCambiar);
    }
    el.querySelectorAll('[data-accion-pedido]').forEach(b=>b.onclick=async()=>{
      const a=b.dataset.accionPedido;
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
    const render=async()=>{
      const turno=++version;
      try{
        const d=await UB.api(base+'?pagina='+pagina);
        if(turno!==version||location.hash!==ruta)return;
        vista.innerHTML=`<div class="vista-cab"><div><h1>${vendedor?'Pedidos recibidos':'Mis pedidos'}</h1><p>${d.total} pedido(s) · Página ${pagina}</p></div><button class="btn btn-borde" id="actualizar-pedidos">Actualizar</button></div><div class="tabla-caja"><table class="tabla gestion"><thead><tr><th>Pedido</th><th>Estado</th><th>Entrega</th><th></th></tr></thead><tbody>${d.resultados.map(p=>`<tr><td data-etiqueta="Pedido"><b>${E(p.codigo_pedido)}</b><br>${E(p.titulo)}<small> · ${E(vendedor?p.comprador:p.negocio)}</small></td><td data-etiqueta="Estado">${UB.estado(p.estado)}</td><td data-etiqueta="Entrega">${UB.fecha(p.fecha_entrega)}</td><td><button class="btn btn-sm" data-pedido-real="${E(p.id_pedido)}">Ver detalle</button></td></tr>`).join('')}</tbody></table></div>${d.resultados.length?'':'<p class="vacio">Todavía no hay pedidos.</p>'}<div class="herramientas"><button class="btn btn-borde" id="prev-pedidos" ${pagina===1?'disabled':''}>Anterior</button><button class="btn btn-borde" id="next-pedidos" ${pagina*d.tam>=d.total?'disabled':''}>Siguiente</button></div>`;
        vista.querySelector('#actualizar-pedidos').onclick=render;
        vista.querySelector('#prev-pedidos').onclick=()=>{pagina--;render();};
        vista.querySelector('#next-pedidos').onclick=()=>{pagina++;render();};
        vista.querySelectorAll('[data-pedido-real]').forEach(b=>b.onclick=()=>abrir(b.dataset.pedidoReal,vendedor,render));
      }catch(e){if(location.hash===ruta)vista.innerHTML=`<p class="vacio">${E(e.message)}</p>`;}
    };
    return render();
  }
  return {contador,conectarContadores,leer,calcular,mostrar,panel};
})();

/* Fase 5: pagos externos, credenciales privadas y validación real de entregas. */
const EntregasReal = (() => {
  const E=UB.esc, $=(s,r)=>r.querySelector(s);
  const MODOS='/emprendedor/pagos/modalidades/';
  const pagoRuta=d=>'/emprendedor/pedidos/'+d.id_pedido+'/pago/';
  const credRuta=d=>'/comprador/pedidos/'+d.id_pedido+'/credenciales/';
  const textoPago=d=>d.pagado?'Pago registrado · '+E(d.modalidad_pago):'Pago pendiente';
  const opcionesPago=d=>d.modalidades_pago.map(m=>`<button type="button" class="chip" aria-pressed="false" data-modo-pago="${E(m.id_modalidad_pago)}">${E(m.nombre_modalidad_pago)}</button>`).join('');

  function confirmarPago(d) {
    return new Promise(resolve=>{
      const dialogo=document.createElement('dialog');
      dialogo.className='confirmar-pago';
      dialogo.setAttribute('aria-labelledby','titulo-confirmar-pago');
      dialogo.innerHTML=`<h2 id="titulo-confirmar-pago">Confirmar pago recibido</h2><p>¿Ya recibiste el pago externo de <b>${UB.dinero(d.total)}</b>?</p><p class="texto-suave">Regístralo únicamente después de recibirlo.</p><div class="confirmar-pago-acciones"><button type="button" class="btn btn-borde" data-cancelar>Cancelar</button><button type="button" class="btn btn-accion" data-confirmar>Confirmar pago</button></div>`;
      dialogo.querySelector('[data-cancelar]').onclick=()=>dialogo.close('cancelar');
      dialogo.querySelector('[data-confirmar]').onclick=()=>dialogo.close('confirmar');
      dialogo.addEventListener('close',()=>{const aceptado=dialogo.returnValue==='confirmar';dialogo.remove();resolve(aceptado);},{once:true});
      document.body.appendChild(dialogo);dialogo.showModal();dialogo.querySelector('[data-cancelar]').focus();
    });
  }

  function controlesPago(raiz,d,actualizar) {
    let modo=null, ocupado=false;
    const guardar=$('[data-guardar-pago]',raiz);
    const botones=[...raiz.querySelectorAll('[data-modo-pago]')];
    if(!guardar)return;
    botones.forEach(b=>b.onclick=()=>{
      modo=b.dataset.modoPago;
      botones.forEach(x=>{x.classList.toggle('activo',x===b);x.setAttribute('aria-pressed',String(x===b));});
      guardar.disabled=ocupado;
    });
    guardar.onclick=async()=>{
      if(!modo||ocupado)return;
      ocupado=true;guardar.disabled=true;botones.forEach(b=>b.disabled=true);
      const confirmado=await confirmarPago(d);
      if(!confirmado||!raiz.isConnected){ocupado=false;guardar.disabled=false;botones.forEach(b=>b.disabled=false);return;}
      try {
        const nuevo=await UB.api(pagoRuta(d),{metodo:'POST',datos:{id_modalidad_pago:modo}});
        UB.aviso('Pago registrado.');actualizar(nuevo);
      } catch(e){$('[data-error-pago]',raiz).textContent=e.message;ocupado=false;guardar.disabled=false;botones.forEach(b=>b.disabled=false);}
    };
  }
  const bloquePago=d=>d.pagado?`<p><b>${textoPago(d)}</b></p>`:
    `<h3>Registrar pago externo</h3><p>Confirma únicamente cuando hayas recibido ${UB.dinero(d.total)}. UniBite no procesa dinero.</p>
    <div class="ub-tabs">${opcionesPago(d)}</div>${d.modalidades_pago.length?'':'<p class="texto-suave">No hay modalidades habilitadas. Configúralas en Mi negocio.</p>'}
    <p class="error-campo" data-error-pago role="alert"></p><button type="button" data-guardar-pago class="btn btn-accion" disabled>Registrar pago recibido</button>`;

  function pago(d,actualizar,volver){
    const {el}=UB.cajon({titulo:E(d.codigo_pedido),html:bloquePago(d),pie:'<button class="btn btn-borde" data-volver-pago>Volver</button>'});
    controlesPago(el,d,actualizar);
    $('[data-volver-pago]',el).onclick=volver;
  }

  async function configuracion(volver,alGuardar=()=>{}) {
    try {
      const modos=await UB.api(MODOS);
      const {el}=UB.cajon({titulo:'Modalidades de pago',html:`<p>Selecciona cómo recibes pagos fuera de UniBite.</p><form id="f-modalidades">${modos.map(m=>`<label class="casilla"><input type="checkbox" name="modalidad" value="${m.id_modalidad_pago}" ${m.habilitada?'checked':''}> ${E(m.nombre_modalidad_pago)}</label>`).join('')}<p id="error-modalidades" class="error-campo" role="alert"></p></form>`,pie:'<button type="button" class="btn btn-borde" data-volver-modalidades>Volver</button><button class="btn btn-accion" form="f-modalidades">Guardar</button>'});
      $('[data-volver-modalidades]',el).onclick=volver;
      $('#f-modalidades',el).onsubmit=async e=>{
        e.preventDefault();const b=$('button[form=f-modalidades]',el);b.disabled=true;
        try{await UB.api(MODOS,{metodo:'PUT',datos:{modalidades:[...el.querySelectorAll('input:checked')].map(i=>i.value)}});UB.aviso('Modalidades guardadas.');alGuardar();volver();}
        catch(err){$('#error-modalidades',el).textContent=err.message;b.disabled=false;}
      };
    }catch(e){UB.aviso(e.message,'mal');}
  }

  async function comprador(d,volver){
    const {el}=UB.cajon({titulo:'Credencial · '+E(d.codigo_pedido),html:'<p id="estado-credencial" role="status">Consultando…</p><div id="credencial-contenido"></div>',
      pie:'<button class="btn btn-borde" data-volver-credencial>Volver</button><button type="button" class="btn btn-borde" id="regenerar-real" disabled>Regenerar PIN y QR</button>'});
    const contenido=$('#credencial-contenido',el), estado=$('#estado-credencial',el), regenerar=$('#regenerar-real',el);
    let turno=0;
    const limpiar=()=>{turno++;contenido.replaceChildren();estado.textContent='';};
    // No mantener secretos en el cajón oculto; tampoco se guardan en storage.
    const obs=new MutationObserver(()=>{
      if(!contenido.isConnected||!el.classList.contains('abierto')){limpiar();obs.disconnect();}
    });
    obs.observe(el,{attributes:true,attributeFilter:['class'],childList:true,subtree:true});
    $('[data-volver-credencial]',el).onclick=()=>{limpiar();obs.disconnect();volver();};
    async function cargar(metodo='GET'){
      const t=++turno;regenerar.disabled=true;contenido.replaceChildren();estado.textContent='Consultando…';
      try{
        const c=await UB.api(credRuta(d),{metodo});
        if(t!==turno||!contenido.isConnected||!el.classList.contains('abierto'))return;
        estado.textContent=c.bloqueado_hasta?'Bloqueado hasta '+UB.fecha(c.bloqueado_hasta)+'.':'Muestra el PIN o QR al vendedor solo al retirar el pedido.';
        contenido.innerHTML=`<div class="entrega-credencial"><h3>Tu código de entrega</h3><div class="credencial-codigos"><div><span>PIN de entrega</span><b class="pin-real">${E(c.pin)}</b></div><div class="qr-real" id="matriz-qr-real"></div></div><small>El código sigue disponible mientras el pedido esté confirmado, incluso después del plazo de retiro. El código no confirma el pago.</small><details><summary>Texto del QR (alternativa al lector)</summary><textarea readonly aria-label="Texto del QR">${E(c.qr)}</textarea></details></div>`;
        const qr=$('#matriz-qr-real',contenido);
        try{if(window.UniQR?.svg)qr.innerHTML=window.UniQR.svg(c.qr,260);else qr.textContent='No se pudo dibujar el QR. Usa el PIN.';}catch{qr.textContent='No se pudo dibujar el QR. Usa el PIN.';}
        regenerar.disabled=!c.puede_regenerar;
        if(!c.puede_regenerar&&!c.bloqueado_hasta)estado.textContent+=' Regeneración disponible tras 60 segundos; vuelve a abrir el detalle para actualizar.';
      }catch(e){
        if(t!==turno||!contenido.isConnected)return;
        estado.textContent=e.message;
        // Permite intentar recuperar credenciales derivadas de una clave anterior.
        regenerar.disabled=false;
      }
    }
    regenerar.onclick=()=>{if(window.confirm('¿Invalidar el PIN y QR anteriores y generar otros?'))cargar('POST');};
    await cargar();
  }

  function resumen(raiz,d,datos,volver,alCambiar){
    raiz.innerHTML=`<div class="tarjeta"><h3>Pedido verificado</h3><p><b>${E(d.codigo_pedido)} · ${E(d.comprador)}</b></p><p>${E(d.titulo)} · ${E(d.lugar)}</p><ul class="lista-simple">${d.detalles.filter(x=>x.confirmada>0).map(x=>`<li>${x.confirmada} × ${E(x.nombre)}</li>`).join('')}</ul>
      <p><b>Total: ${UB.dinero(d.total)}</b></p><p>${UB.estado(d.estado)} · ${textoPago(d)}</p>
      ${d.plazo_retiro_vencido?'<p class="texto-suave">El plazo terminó; todavía puede entregarse mientras siga confirmado.</p>':''}
      ${d.pagado?'':bloquePago(d)}<p id="error-confirmar-real" class="error-campo" role="alert"></p>
      <div class="herramientas"><button type="button" class="btn btn-borde" data-volver-verificar>Volver</button><button type="button" class="btn btn-accion" data-confirmar-entrega ${d.pagado?'':'disabled'}>Confirmar entrega</button></div></div>`;
    $('[data-volver-verificar]',raiz).onclick=volver;
    controlesPago(raiz,d,nuevo=>{alCambiar?.();resumen(raiz,nuevo,datos,volver,alCambiar);});
    const b=$('[data-confirmar-entrega]',raiz);
    b.onclick=async()=>{
      b.disabled=true;
      try{
        const r=await UB.api('/emprendedor/entregas/confirmar/',{metodo:'POST',datos});
        UB.aviso('Entrega confirmada.');alCambiar?.();
        raiz.innerHTML=`<div class="tarjeta"><h3>Entrega confirmada</h3><p>${E(r.pedido.codigo_pedido)} · ${UB.estado(r.pedido.estado)}</p><button class="btn btn-borde" data-volver-verificar>Volver</button></div>`;
        $('[data-volver-verificar]',raiz).onclick=volver;
      }catch(e){$('#error-confirmar-real',raiz).textContent=e.message;b.disabled=false;}
    };
  }

  /* Cámara solamente tras el clic del usuario. Se detiene al cerrar, navegar,
     elegir PIN o terminar la lectura; no se envían imágenes al servidor. */
  function verificador(raiz,codigo='',alCambiar=()=>{},volverExterno=null){
    raiz.innerHTML=`<div class="tarjeta"><div class="ub-tabs" role="group" aria-label="Método de verificación"><button class="chip activo" type="button" data-metodo="qr" aria-pressed="true">Escanear QR</button><button class="chip" type="button" data-metodo="manual" aria-pressed="false">Ingresar PIN</button></div>
      <form id="f-entrega-real"><div data-panel-real="qr"><label class="campo"><span>Texto del QR</span><input name="qr" autocomplete="off" placeholder="UNIBITE:UB-…"></label><button type="button" id="camara-real" class="btn btn-sm btn-borde">Escanear con cámara</button> <label class="btn btn-sm btn-borde">Leer foto<input type="file" id="foto-qr-real" accept="image/*" hidden></label><video id="visor-real" playsinline muted hidden></video><p id="estado-camara-real" class="texto-suave" role="status">Enfoca el QR del comprador.</p></div>
      <div data-panel-real="manual" hidden><label class="campo"><span>Código del pedido</span><input name="codigo_pedido" maxlength="9" value="${E(codigo)}" placeholder="UB-XXXXXX" autocomplete="off"></label><label class="campo"><span>PIN de 6 dígitos</span><input name="pin" maxlength="6" inputmode="numeric" autocomplete="off"></label></div>
      <p id="error-verificar-real" class="error-campo" role="alert"></p><div class="herramientas">${volverExterno?'<button class="btn btn-borde" type="button" data-volver-forma>Volver</button>':''}<button class="btn btn-accion" id="verificar-real">Verificar QR</button></div></form></div>`;
    const f=$('#f-entrega-real',raiz),video=$('#visor-real',raiz),cam=$('#camara-real',raiz),info=$('#estado-camara-real',raiz),error=$('#error-verificar-real',raiz);
    let metodo='qr',stream=null,ciclo=0,timer=null,ocupado=false,obs;
    const cajon=raiz.closest('.cajon');
    const activo=()=>f.isConnected&&(!cajon||cajon.classList.contains('abierto'));
    function detener(){
      ciclo++;clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;video.hidden=true;cam.textContent='Escanear con cámara';cam.disabled=false;
    }
    function cerrar(){
      detener();obs?.disconnect();window.removeEventListener('pagehide',cerrar);window.removeEventListener('hashchange',cerrar);
    }
    obs=new MutationObserver(()=>{if(!activo())cerrar();});
    obs.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
    window.addEventListener('pagehide',cerrar);window.addEventListener('hashchange',cerrar);
    if(volverExterno)$('[data-volver-forma]',raiz).onclick=()=>{cerrar();volverExterno();};
    const patron=/^UNIBITE:UB-[A-Z0-9]{6}:[0-9a-f]{64}$/;
    function leer(codigos){
      const qr=codigos.find(c=>patron.test(c.rawValue));
      if(qr){f.elements.qr.value=qr.rawValue;detener();f.requestSubmit();return true;}
      return false;
    }
    raiz.querySelectorAll('[data-metodo]').forEach(b=>b.onclick=()=>{
      if(ocupado)return;
      detener();metodo=b.dataset.metodo;error.textContent='';
      raiz.querySelectorAll('[data-metodo]').forEach(x=>{x.classList.toggle('activo',x===b);x.setAttribute('aria-pressed',String(x===b));});
      raiz.querySelectorAll('[data-panel-real]').forEach(x=>x.hidden=x.dataset.panelReal!==metodo);
      $('#verificar-real',raiz).textContent=metodo==='qr'?'Verificar QR':'Verificar PIN';
    });
    cam.onclick=async()=>{
      if(stream){detener();info.textContent='Escaneo detenido.';return;}
      if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia||!window.BarcodeDetector){info.textContent='Cámara o lector QR no disponible. Usa HTTPS o localhost con un navegador compatible, pega el texto QR o utiliza el PIN.';return;}
      const t=++ciclo;cam.disabled=true;
      try{
        const detector=new BarcodeDetector({formats:['qr_code']});
        const nuevo=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
        if(t!==ciclo||!activo()){nuevo.getTracks().forEach(x=>x.stop());return;}
        stream=nuevo;video.srcObject=stream;video.hidden=false;await video.play();
        if(t!==ciclo)return;if(!activo()){detener();return;}
        cam.textContent='Detener cámara';cam.disabled=false;info.textContent='Enfoca el código QR.';
        async function capturar(){
          if(t!==ciclo)return;if(!activo()){detener();return;}
          try{const codes=await detector.detect(video);if(t!==ciclo||!activo())return;if(!leer(codes))timer=setTimeout(capturar,250);}
          catch{if(t===ciclo){detener();info.textContent='No se pudo leer con la cámara. Prueba con PIN o texto QR.';}}
        }
        capturar();
      }catch{if(t===ciclo){detener();info.textContent='No se pudo abrir la cámara. Revisa los permisos o utiliza el PIN.';}}
    };
    $('#foto-qr-real',raiz).onchange=async e=>{
      if(!e.target.files[0]||ocupado)return;
      if(e.target.files[0].size>10*1024*1024){info.textContent='La imagen supera los 10 MB.';e.target.value='';return;}
      if(!window.BarcodeDetector){info.textContent='Este navegador no lee QR desde imágenes. Usa el PIN o pega el texto.';e.target.value='';return;}
      detener();const t=ciclo;let imagen;
      try{imagen=await createImageBitmap(e.target.files[0]);const codigos=await new BarcodeDetector({formats:['qr_code']}).detect(imagen);if(t===ciclo&&activo()&&!leer(codigos))info.textContent='No se encontró un QR de UniBite en la imagen.';}
      catch{if(t===ciclo)info.textContent='No se pudo leer la imagen.';}
      finally{imagen?.close();e.target.value='';}
    };
    f.onsubmit=async e=>{
      e.preventDefault();if(ocupado)return;detener();error.textContent='';
      let datos;
      if(metodo==='qr'){
        const qr=f.elements.qr.value.trim();if(!patron.test(qr)){error.textContent='Escanea o pega un QR de UniBite válido.';return;}
        if(codigo&&qr.split(':')[1]!==codigo){error.textContent='El QR corresponde a otro pedido. Revisa el código visible.';return;}
        datos={metodo:'qr',qr};
      }else{
        const codigo_pedido=f.elements.codigo_pedido.value.trim().toUpperCase(),pin=f.elements.pin.value;
        if(!/^UB-[A-Z0-9]{6}$/.test(codigo_pedido)||!/^\d{6}$/.test(pin)){error.textContent='Ingresa el código de pedido y un PIN de 6 dígitos.';return;}
        if(codigo&&codigo_pedido!==codigo){error.textContent='El código no corresponde al pedido seleccionado.';return;}
        datos={metodo:'manual',codigo_pedido,pin};
      }
      const b=$('#verificar-real',raiz);ocupado=true;b.disabled=true;
      try{
        const r=await UB.api('/emprendedor/entregas/verificar/',{metodo:'POST',datos});
        if(!activo())return;
        cerrar();resumen(raiz,r.pedido,datos,()=>verificador(raiz,codigo,alCambiar,volverExterno),alCambiar);
      }catch(e){if(activo()){error.textContent=e.message;ocupado=false;b.disabled=false;}}
    };
  }

  function pantalla(vista){
    vista.innerHTML='<div class="vista-cab"><div><h1>Validar entrega</h1><p>Verifica el PIN o QR y revisa el pedido antes de entregarlo.</p></div></div><div id="verificador-real"></div>';
    verificador($('#verificador-real',vista));
  }

  function abrir(d,alCambiar,volver){
    const {el}=UB.cajon({titulo:'Validar · '+E(d.codigo_pedido),html:'<div id="verificador-real"></div>'});
    verificador($('#verificador-real',el),d.codigo_pedido,alCambiar,volver);
  }
  return {comprador,configuracion,pago,pantalla,abrir,textoPago};
})();

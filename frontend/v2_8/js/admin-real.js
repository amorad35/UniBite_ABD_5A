/* Fase 6: las pantallas reales utilizan la API; no escriben datos simulados. */
const AdminReal=(()=>{
  const E=UB.esc;
  const input=(nombre,etiqueta,v='',tipo='text',extras='')=>`<label class="campo"><span>${E(etiqueta)}</span><input name="${nombre}" type="${tipo}" value="${E(v??'')}" ${extras}></label>`;
  const area=(nombre,etiqueta,v='',max=500,req='')=>`<label class="campo"><span>${E(etiqueta)}</span><textarea name="${nombre}" maxlength="${max}" ${req}>${E(v??'')}</textarea></label>`;
  const check=(n,t,v)=>`<label class="casilla"><input type="checkbox" name="${n}" ${v?'checked':''}> ${E(t)}</label>`;
  const cab=(t,p)=>`<div class="vista-cab"><div><h1>${E(t)}</h1><p>${E(p)}</p></div></div>`;
  const error=(v,e)=>{v.innerHTML=`<p class="vacio">${E(e.message)}</p>`;};
  function form(f,fn){
    f.onsubmit=async e=>{
      e.preventDefault();
      const b=f.querySelector('button[type=submit]')||f.querySelector('button');
      b.disabled=true;
      try{await fn(f);}catch(err){UB.aviso(err.message,'mal');}
      finally{b.disabled=false;}
    };
  }
  async function emprender(v){
    try{
      const d=await UB.api('/auth/negocio/');
      if(location.hash!=='#/emprender')return;
      const s=d.solicitud;
      const habilitado=d.verificado&&(!d.negocio||['Borrador','Rechazado'].includes(d.negocio));
      v.innerHTML=cab('Mi emprendimiento','Verifica tu correo institucional y envía la solicitud a Administración.')+
        (s?`<div class="tarjeta"><h3>${E(s.nombre)}</h3><p>${UB.estado(d.negocio||s.estado)}</p><p>${E(s.observacion||'')}</p></div>`:'')+
        (d.verificado?`<p>Correo institucional verificado: <b>${E(d.correo_institucional)}</b></p>`:
        `<div class="tarjeta"><h3>Correo institucional</h3><p>Dominios permitidos: ${E(d.dominios.join(', '))}</p><form id="inst-enviar">${input('correo','Correo institucional','','email','required maxlength="254"')}<button class="btn btn-borde" type="submit">Enviar código</button></form><form id="inst-verificar">${input('codigo','Código de seis dígitos','','text','required pattern="[0-9]{6}" inputmode="numeric" maxlength="6"')}<button class="btn" type="submit">Verificar</button></form></div>`)+
        (habilitado?`<form class="tarjeta" id="solicitud-real"><h3>Datos del negocio</h3>${input('nombre','Nombre',s?.nombre,'text','required maxlength="100"')}${area('descripcion','Descripción',s?.descripcion,2000,'required')}${input('telefono','Teléfono',s?.telefono,'tel','required maxlength="20"')}${input('cedula','Cédula (10 dígitos)','','text','required pattern="[0-9]{10}" inputmode="numeric" maxlength="10"')}<button class="btn btn-accion" type="submit">Enviar solicitud</button></form>`:'')+
        (d.negocio==='Aprobado'?'<p>Tu negocio fue aprobado. Selecciona el modo Emprendedor desde el perfil. <button class="btn btn-borde" id="recargar-roles">Actualizar sesión</button></p>':'');
      const f=v.querySelector('#inst-enviar');if(f)form(f,async f=>{const r=await UB.api('/auth/institucional/enviar/',{metodo:'POST',datos:{correo:f.elements.correo.value}});UB.aviso(r.mensaje);});
      const c=v.querySelector('#inst-verificar');if(c)form(c,async f=>{await UB.api('/auth/institucional/verificar/',{metodo:'POST',datos:{codigo:f.elements.codigo.value}});UB.aviso('Correo verificado.');emprender(v);});
      const n=v.querySelector('#solicitud-real');if(n)form(n,async f=>{await UB.api('/auth/negocio/',{metodo:'POST',datos:Object.fromEntries(new FormData(f))});UB.aviso('Solicitud enviada.');emprender(v);});
      const rec=v.querySelector('#recargar-roles');if(rec)rec.onclick=()=>location.reload();
    }catch(e){error(v,e);}
  }
  async function solicitudes(v){
    try{
      const d=await UB.api('/admin/solicitudes-negocio/');
      if(location.hash!=='#/solicitudes')return;
      v.innerHTML=cab('Solicitudes de negocio','Revisa los datos y registra la decisión.')+
        `<div class="tabla-caja"><table class="tabla gestion"><thead><tr><th>Negocio</th><th>Solicitante</th><th>Estado</th><th></th></tr></thead><tbody>${d.resultados.map(s=>`<tr><td>${E(s.nombre)}</td><td>${E(s.solicitante)}</td><td>${UB.estado(s.estado)}</td><td><button class="btn btn-sm" data-s="${s.id_solicitud_negocio}">Revisar</button></td></tr>`).join('')}</tbody></table></div>${d.resultados.length?'':'<p class="vacio">No hay solicitudes.</p>'}`;
      v.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{
        const s=d.resultados.find(x=>String(x.id_solicitud_negocio)===b.dataset.s);
        const caja=UB.cajon({titulo:E(s.nombre),html:`<p>${E(s.descripcion)}</p><p>${E(s.solicitante)} · ${E(s.correo_institucional)}<br>${E(s.telefono)}</p><p>${UB.estado(s.estado)} · ${UB.fecha(s.fecha)}</p><p>${E(s.observacion||'')}</p>${s.estado==='pendiente'?'<form id="resolver-real"><label class="campo"><span>Decisión</span><select name="decision"><option value="aprobar">Aprobar</option><option value="rechazar">Rechazar</option></select></label>'+area('observacion','Observación (obligatoria si rechazas)','',1000)+'<button class="btn btn-accion" type="submit">Confirmar decisión</button></form>':''}`});
        const f=caja.el.querySelector('form');if(f)form(f,async f=>{if(!confirm('¿Registrar esta decisión?'))return;await UB.api('/admin/solicitudes-negocio/'+s.id_solicitud_negocio+'/resolver/',{metodo:'POST',datos:Object.fromEntries(new FormData(f))});caja.cerrar();UB.aviso('Decisión registrada.');solicitudes(v);});
      });
    }catch(e){error(v,e);}
  }
  async function landing(v){
    try{
      const d=await UB.api('/admin/landing/'), c=d.contenido;
      if(!['#/landing','#/admin',''].includes(location.hash))return;
      const links=['','index.html','catalogo.html','acceso.html?modo=registro','panel.html#/emprender','#destacados'];
      v.innerHTML=cab('Configurar página principal','Versión pública '+d.version+(d.borrador?' · Borrador pendiente':' · Sin cambios pendientes'))+
        `<div class="herramientas"><a class="btn btn-borde" href="index.html?vista=previa">Vista previa guardada</a><a class="btn btn-borde" href="index.html" target="_blank" rel="noopener">Ver publicación</a><button id="publicar-real" class="btn btn-accion" ${d.borrador?'':'disabled'}>Publicar borrador</button><button id="descartar-real" class="btn btn-borde" ${d.borrador?'':'disabled'}>Descartar</button></div>
        <form id="landing-editor"><div class="tarjeta"><h3>Configuración general</h3>${input('dias','Días para destacados',c.dias,'number','required min="1" max="365"')}${input('cantidad','Cantidad máxima',c.cantidad,'number','required min="1" max="24"')}${input('correo_contacto','Correo de contacto',c.correo_contacto,'email')}${area('anuncio','Anuncio',c.anuncio,1000)}${check('mostrar_anuncio','Mostrar anuncio',c.mostrar_anuncio)}</div>
        <h2>Secciones</h2>${c.secciones.map(s=>`<details class="tarjeta" data-seccion-real="${E(s.clave)}"><summary><b>${E(s.clave)} · ${E(s.titulo)}</b></summary>${input('titulo','Título',s.titulo,'text','required maxlength="150"')}${input('etiqueta','Etiqueta',s.etiqueta,'text','maxlength="80"')}${area('subtitulo','Subtítulo',s.subtitulo,500,s.clave==='heroe'?'required':'')}${input('texto_boton','Texto del botón',s.texto_boton,'text','maxlength="60"')}<label class="campo"><span>Enlace interno</span><select name="enlace_boton">${links.map(l=>`<option value="${E(l)}" ${l===s.enlace_boton?'selected':''}>${E(l||'Sin enlace')}</option>`).join('')}</select></label>${input('imagen_url','Ruta imagen local',s.imagen_url)}${input('imagen_secundaria_url','Ruta imagen secundaria',s.imagen_secundaria_url)}${input('orden','Orden (único)',s.orden,'number','required min="1" max="7"')}${check('visible','Visible',s.visible)}</details>`).join('')}
        <h2>Recomendaciones</h2><div id="recos-real"></div><button type="button" class="btn btn-borde" id="agregar-reco">+ Agregar recomendación</button><p class="texto-suave">Guarda primero el borrador. El botón Publicar utiliza exclusivamente el último borrador guardado.</p><button class="btn btn-accion" type="submit">Guardar borrador</button></form>`;
      const f=v.querySelector('#landing-editor'), lista=v.querySelector('#recos-real');
      function agregar(r={}){
        if(lista.children.length>=12){UB.aviso('Máximo 12 recomendaciones.','mal');return;}
        const el=document.createElement('div');el.className='tarjeta';el.dataset.rec=r.id||'';
        el.innerHTML=input('titulo','Título',r.titulo,'text','required maxlength="120"')+area('texto','Texto',r.texto,400,'required')+input('autor','Autor',r.autor,'text','maxlength="100"')+input('icono','Icono',r.icono,'text','maxlength="8"')+input('orden','Orden',r.orden||lista.children.length+1,'number','required min="1" max="99"')+check('visible','Visible',r.visible!==false)+(r.id?'':'<button type="button" class="btn btn-borde">Quitar nueva</button>');
        el.querySelector('button')?.addEventListener('click',()=>el.remove());lista.append(el);
      }
      c.recomendaciones.forEach(agregar);v.querySelector('#agregar-reco').onclick=()=>agregar();
      const leer=(el,n)=>el.querySelector('[name='+n+']').value;
      const campos=(el,nombres)=>Object.fromEntries(nombres.map(n=>[n,leer(el,n)]));
      form(f,async()=>{
        const contenido={...campos(f,['anuncio','correo_contacto']),dias:Number(f.elements.dias.value),cantidad:Number(f.elements.cantidad.value),mostrar_anuncio:f.elements.mostrar_anuncio.checked,
          secciones:[...f.querySelectorAll('[data-seccion-real]')].map(el=>({clave:el.dataset.seccionReal,...campos(el,['titulo','etiqueta','subtitulo','texto_boton','enlace_boton','imagen_url','imagen_secundaria_url']),orden:Number(leer(el,'orden')),visible:el.querySelector('[name=visible]').checked})),
          recomendaciones:[...lista.children].map(el=>({id:el.dataset.rec?Number(el.dataset.rec):null,...campos(el,['titulo','texto','autor','icono']),orden:Number(leer(el,'orden')),visible:el.querySelector('[name=visible]').checked}))};
        await UB.api('/admin/landing/',{metodo:'PUT',datos:{revision:d.revision,contenido}});UB.aviso('Borrador guardado.');landing(v);
      });
      let sucio=false;f.addEventListener('input',()=>{sucio=true;});
      for(const [id,ruta] of [['publicar-real','publicar'],['descartar-real','descartar']]){
        const b=v.querySelector('#'+id);b.onclick=async()=>{if(sucio){UB.aviso('Guarda o recarga los cambios del formulario primero.','mal');return;}if(!confirm('¿'+b.textContent+'?'))return;b.disabled=true;try{await UB.api('/admin/landing/'+ruta+'/',{metodo:'POST',datos:{revision:d.revision}});UB.aviso('Operación completada.');landing(v);}catch(e){UB.aviso(e.message,'mal');b.disabled=false;}};
      }
    }catch(e){error(v,e);}
  }
  async function lugares(v){
    try{
      const d=await UB.api('/admin/lugares/');
      if(location.hash!=='#/lugares')return;
      v.innerHTML=cab('Puntos de entrega','Una foto por lugar. Desactiva sin borrar el historial.')+
        '<button class="btn btn-accion" id="nuevo-lugar">Nuevo punto</button>'+
        `<div class="rejilla">${d.resultados.map(l=>`<article class="tarjeta">${l.ruta_imagen_lugar_entrega?UB.foto(l.ruta_imagen_lugar_entrega,'',l.nombre_lugar_entrega):''}<h3>${E(l.nombre_lugar_entrega)}</h3><p>${E(l.descripcion_lugar_entrega||'')}</p><p>${l.estado_lugar_entrega?'Activo':'Inactivo'}</p><button class="btn btn-borde" data-lugar="${l.id_lugar_entrega}">Editar</button></article>`).join('')}</div>`;
      function editar(l={}){
        const caja=UB.cajon({titulo:l.id_lugar_entrega?'Editar punto':'Nuevo punto',html:`<form>${input('nombre','Nombre',l.nombre_lugar_entrega,'text','required maxlength="100"')}${area('descripcion','Descripción',l.descripcion_lugar_entrega,250)}${check('activo','Activo',l.estado_lugar_entrega!==false)}<label class="campo"><span>Foto (JPG, PNG o WEBP, hasta 3 MB)</span><input type="file" name="imagen" accept="image/jpeg,image/png,image/webp"></label><button class="btn btn-accion" type="submit">Guardar</button></form>`});
        form(caja.el.querySelector('form'),async f=>{const fd=new FormData(f);fd.set('activo',String(f.elements.activo.checked));if(!f.elements.imagen.files.length)fd.delete('imagen');await UB.api('/admin/lugares/'+(l.id_lugar_entrega?l.id_lugar_entrega+'/':''),{metodo:l.id_lugar_entrega?'PATCH':'POST',formulario:fd});caja.cerrar();lugares(v);});
      }
      v.querySelector('#nuevo-lugar').onclick=()=>editar();v.querySelectorAll('[data-lugar]').forEach(b=>b.onclick=()=>editar(d.resultados.find(x=>String(x.id_lugar_entrega)===b.dataset.lugar)));
    }catch(e){error(v,e);}
  }
  async function resenas(v){
    try{
      const d=await UB.api('/admin/resenas/');
      if(location.hash!=='#/resenas-admin')return;
      v.innerHTML=cab('Moderación de reseñas','Oculta o vuelve a mostrar una reseña sin eliminarla.')+
        `<div class="tabla-caja"><table class="tabla gestion"><thead><tr><th>Pedido</th><th>Calificación</th><th>Comentario</th><th></th></tr></thead><tbody>${d.resultados.map(r=>`<tr><td>${E(r.id_pedido__codigo_pedido)}</td><td>${E(r.calificacion_resena_producto)}/5</td><td>${E(r.comentario_resena_producto||'')}</td><td><button class="btn btn-borde" data-r="${r.id_resena_producto}">${r.estado_resena_producto?'Ocultar':'Mostrar'}</button></td></tr>`).join('')}</tbody></table></div>`;
      v.querySelectorAll('[data-r]').forEach(b=>b.onclick=async()=>{const r=d.resultados.find(x=>String(x.id_resena_producto)===b.dataset.r);if(!confirm('¿'+b.textContent+' reseña?'))return;b.disabled=true;try{await UB.api('/admin/resenas/'+r.id_resena_producto+'/',{metodo:'PATCH',datos:{visible:!r.estado_resena_producto}});resenas(v);}catch(e){UB.aviso(e.message,'mal');b.disabled=false;}});
    }catch(e){error(v,e);}
  }
  async function auditoria(v){
    try{
      const d=await UB.api('/admin/auditoria/');
      if(location.hash!=='#/auditoria')return;
      v.innerHTML=cab('Auditoría','Últimos 100 eventos registrados. Sin secretos ni datos personales.')+
        `<div class="tabla-caja"><table class="tabla gestion"><thead><tr><th>Fecha</th><th>Acción</th><th>Tabla</th><th>Origen</th></tr></thead><tbody>${d.resultados.map(r=>`<tr><td>${UB.fecha(r.fecha_auditoria)}</td><td>${E(r.id_tipo_accion_auditoria__nombre_tipo_accion_auditoria)}</td><td>${E(r.tabla_auditoria)}</td><td>${E(r.origen_auditoria)}</td></tr>`).join('')}</tbody></table></div>`;
    }catch(e){error(v,e);}
  }
  return {emprender,solicitudes,landing,lugares,resenas,auditoria};
})();

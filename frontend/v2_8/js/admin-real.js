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
  async function emprender(v,cedulaPrevia=''){
    try{
      const [d,cuenta]=await Promise.all([UB.api('/auth/negocio/'),UB.sesionActual()]);
      if(location.hash!=='#/emprender')return;
      const s=d.solicitud, habilitado=d.verificado&&(!d.negocio||['Borrador','Rechazado'].includes(d.negocio));
      const puedeIniciar=!d.negocio||['Borrador','Rechazado'].includes(d.negocio);
      const principal=cuenta?.correo_verificado===true;
      const estadoSolicitud=s?`<div class="tarjeta"><h3>${E(s.nombre)}</h3><p>Estado de la solicitud: ${UB.estado(d.negocio||s.estado)}</p>${s.observacion?`<p><b>Observación:</b> ${E(s.observacion)}</p>`:''}${d.negocio==='Pendiente'?'<p>Administración está revisando tu solicitud.</p>':''}</div>`:'';
      v.innerHTML=cab('Quiero emprender','Confirma tus datos y envía tu solicitud para revisión.')+estadoSolicitud+
        `<div class="pasos-emprender">
          <section class="paso-emp ${principal?'hecho':'actual'}"><h3>1. Correo principal</h3><p>${E(cuenta?.correo||'No disponible')}</p><p>${principal?'✅ Verificado.':'Revisa la verificación de tu cuenta.'}</p></section>
          <section class="paso-emp ${d.verificado?'hecho':'actual'}"><h3>2. Cédula y correo institucional</h3>
          ${puedeIniciar?`<label class="campo"><span>Cédula</span><input id="cedula-emprender" type="text" value="${E(cedulaPrevia)}" pattern="[0-9]{10}" inputmode="numeric" maxlength="10" autocomplete="off"></label><p class="texto-suave">La cédula se guarda al enviar la solicitud del negocio.</p>`:''}
          ${d.verificado?`<p>${E(d.correo_institucional||'Correo institucional')} · Verificado</p>`:
          `<p class="texto-suave">Dominios permitidos: ${E((d.dominios||[]).join(', '))}</p><form id="inst-enviar" class="fila-campos">${input('correo','Correo institucional','','email','required maxlength="254"')}<div class="campo"><span>&nbsp;</span><button class="btn" type="submit">Enviar código</button></div></form><details id="tengo-codigo"><summary>Ya tengo un código</summary><form id="inst-verificar" class="fila-campos">${input('codigo','Código de seis dígitos','','text','required pattern="[0-9]{6}" inputmode="numeric" maxlength="6"')}<div class="campo"><span>&nbsp;</span><button class="btn btn-accion" type="submit">Verificar</button></div></form></details>`}</section>
          <section class="paso-emp ${habilitado?'actual':''}"><h3>3. Datos de tu negocio</h3>
          ${habilitado?`<form id="solicitud-real">${input('nombre','Nombre del negocio',s?.nombre,'text','required maxlength="100"')}${area('descripcion','Descripción',s?.descripcion,2000,'required')}${input('telefono','Teléfono del negocio',s?.telefono,'tel','required maxlength="20"')}<button class="btn btn-accion" type="submit">Enviar solicitud</button></form>`:
          d.negocio==='Pendiente'?'<p>Tu solicitud está pendiente de revisión.</p>':d.negocio==='Aprobado'?'<p>Tu negocio fue aprobado. Cambia al modo Emprendedor desde tu perfil.</p><button type="button" class="btn btn-borde" id="recargar-roles">Actualizar sesión</button>':d.negocio?'<p>Consulta el estado de tu solicitud.</p>':'<p class="texto-suave">Completa la verificación del correo institucional para continuar.</p>'}</section>
        </div>`;
      const f=v.querySelector('#inst-enviar');if(f)form(f,async f=>{const r=await UB.api('/auth/institucional/enviar/',{metodo:'POST',datos:{correo:f.elements.correo.value}});UB.aviso(r.mensaje);v.querySelector('#tengo-codigo').open=true;});
      const c=v.querySelector('#inst-verificar');if(c)form(c,async f=>{const cedula=v.querySelector('#cedula-emprender')?.value||'';await UB.api('/auth/institucional/verificar/',{metodo:'POST',datos:{codigo:f.elements.codigo.value}});UB.aviso('Correo verificado.');await emprender(v,cedula);});
      const n=v.querySelector('#solicitud-real');if(n)form(n,async f=>{
        const cedula=v.querySelector('#cedula-emprender');
        if(!cedula||!/^[0-9]{10}$/.test(cedula.value)){cedula?.focus();throw Error('Ingresa una cédula de 10 dígitos.');}
        await UB.api('/auth/negocio/',{metodo:'POST',datos:{...Object.fromEntries(new FormData(f)),cedula:cedula.value}});UB.aviso('Solicitud enviada.');await emprender(v);
      });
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
  async function inicio(v){
    const [publica, solicitudes, auditoria] = await Promise.allSettled([
      UB.api('/publico/landing/'), UB.api('/admin/solicitudes-negocio/'), UB.api('/admin/auditoria/')
    ]);
    if(location.hash!=='#/admin' && location.hash!=='') return;
    const datos = publica.status==='fulfilled' ? publica.value.estadisticas : null;
    const sol = solicitudes.status==='fulfilled' ? solicitudes.value.resultados : null;
    const eventos = auditoria.status==='fulfilled' ? auditoria.value.resultados : null;
    const cifra = n => Number.isFinite(Number(n)) && n!==null && n!==undefined ? E(n) : '—';
    const tarjetas = [
      ['Ofertas disponibles',datos?.publicaciones], ['Emprendimientos activos',datos?.emprendimientos],
      ['Puntos de entrega',datos?.lugares], ['Categorías',datos?.categorias],
      ['Solicitudes por revisar (últimas 100)',sol?.filter(s=>s.estado==='pendiente').length]
    ];
    v.innerHTML=cab('Panel general','Resumen de la actividad y accesos de administración.')+
      `<div class="admin-resumen">${tarjetas.map(([t,n])=>`<div class="tarjeta admin-indicador"><small>${E(t)}</small><strong>${cifra(n)}</strong></div>`).join('')}</div>
      <div class="admin-columnas"><section class="tarjeta"><h2>Últimas acciones registradas</h2>${eventos===null?'<p>No se pudo cargar la auditoría.</p>':eventos.length?eventos.slice(0,6).map(a=>`<div class="admin-accion"><b>${E(a.id_tipo_accion_auditoria__nombre_tipo_accion_auditoria||'Acción')}</b> en ${E(a.tabla_auditoria||'—')}<br><small>${E(a.origen_auditoria||'')} · ${E(UB.fecha(a.fecha_auditoria))}</small></div>`).join(''):'<p>Aún no hay acciones registradas.</p>'}<a href="#/auditoria">Ver auditoría →</a></section>
      <section class="tarjeta"><h2>Administración</h2><p>Accede a las funciones disponibles.</p><div class="admin-enlaces"><a href="#/landing">Configurar página principal</a><a href="#/solicitudes">Revisar solicitudes de negocio</a><a href="#/lugares">Gestionar puntos de entrega</a><a href="#/resenas-admin">Moderar reseñas</a></div></section></div>`;
  }
  async function landing(v,pestana='secciones'){
    try{
      let d=await UB.api('/admin/landing/');
      if(location.hash!=='#/landing')return;
      let c=JSON.parse(JSON.stringify(d.contenido)), sucio=false, guardando=false;
      const nombres={heroe:'Portada (héroe)',destacados:'Platos destacados',recomendaciones:'Recomendaciones',emprendimientos:'Emprendimientos',puntos_entrega:'Puntos de entrega',emprende:'Invitación a emprender',pie:'Pie de página'};
      const camposSeccion=['titulo','etiqueta','subtitulo','texto_boton','enlace_boton','imagen_url','imagen_secundaria_url'];
      const enlaces=['','index.html','catalogo.html','acceso.html?modo=registro','panel.html#/emprender','#destacados'];
      const fotos=['agua','almuerzo','batidos','bowl','brownies','donas','empanadas','ensalada','galletas','jugo','mesa','parrilla','postre-vaso','tostada'];
      const seccion=clave=>c.secciones.find(s=>s.clave===clave);
      v.innerHTML=cab('Página principal','Configura los textos, destacados y recomendaciones que ve el público.')+
        `<p id="estado-landing" class="texto-suave"></p><div class="herramientas">
        <button class="btn btn-borde" id="descartar-real" type="button">Descartar borrador</button>
        <button class="btn btn-accion" id="publicar-real" type="button">Publicar cambios</button>
        <a class="btn btn-borde" href="index.html" target="_blank" rel="noopener">Abrir página pública ↗</a></div>
        <div class="pestanas-estado" role="group" aria-label="Editor de página principal">
        <button type="button" class="chip" data-pest="secciones">🧩 Secciones y textos</button>
        <button type="button" class="chip" data-pest="destacados">🍽️ Platos destacados</button>
        <button type="button" class="chip" data-pest="recomendaciones">💡 Recomendaciones</button>
        <button type="button" class="chip" data-pest="vista">👀 Vista previa</button></div>
        <div id="contenido-landing"></div><div class="herramientas admin-guardar"><button type="button" class="btn btn-accion" id="guardar-landing">Guardar borrador</button><span class="texto-suave">La vista previa y la publicación usan el último borrador guardado.</span></div>`;
      const caja=v.querySelector('#contenido-landing'), guardar=v.querySelector('#guardar-landing');
      const publicar=v.querySelector('#publicar-real'), descartar=v.querySelector('#descartar-real');
      function estado(){
        v.querySelector('#estado-landing').textContent=`Versión pública ${d.version} · ${sucio?'Cambios sin guardar':d.borrador?'Borrador guardado sin publicar':'Sin cambios pendientes'}`;
        guardar.disabled=!sucio||guardando;
        publicar.disabled=!d.borrador||sucio||guardando;
        descartar.disabled=!d.borrador||sucio||guardando;
      }
      function cambio(){sucio=true;estado();}
      function leer(formulario,nombre){return formulario.elements.namedItem(nombre).value;}
      function elegirImagen(nombre,etiqueta,valor){
        return `<div class="selector-imagen" data-selector="${nombre}">${input(nombre,etiqueta,valor,'text','maxlength="250"')}
          <details><summary>Elegir imagen incluida</summary><div class="fotos-incluidas">${fotos.map(f=>`<button type="button" class="foto-op" data-foto="assets/fotos/${f}.jpg" title="${E(f)}"><img src="assets/fotos/${f}.jpg" alt="${E(f)}"></button>`).join('')}</div></details></div>`;
      }
      function editarSeccion(s){
        const cajaEd=UB.cajon({titulo:'Editar '+E(nombres[s.clave]||s.clave),html:`<form>
          ${input('titulo','Título',s.titulo,'text','required maxlength="150"')}
          ${input('etiqueta','Etiqueta',s.etiqueta,'text','maxlength="80"')}
          ${area('subtitulo','Subtítulo',s.subtitulo,500,s.clave==='heroe'?'required':'')}
          ${input('texto_boton','Texto del botón',s.texto_boton,'text','maxlength="60"')}
          <label class="campo"><span>Enlace interno</span><select name="enlace_boton">${enlaces.filter(l=>s.clave!=='heroe'||['','catalogo.html'].includes(l)).map(l=>`<option value="${E(l)}" ${l===s.enlace_boton?'selected':''}>${E(l||'Sin enlace')}</option>`).join('')}</select></label>
          ${elegirImagen('imagen_url','Imagen principal',s.imagen_url)}
          ${elegirImagen('imagen_secundaria_url','Imagen secundaria',s.imagen_secundaria_url)}
          <p class="texto-suave">Elige una imagen incluida o usa una ruta local admitida por el proyecto.</p><button class="btn btn-accion" type="submit">Aplicar al borrador</button></form>`});
        cajaEd.el.querySelectorAll('[data-selector]').forEach(selector=>selector.querySelectorAll('[data-foto]').forEach(b=>b.onclick=()=>{
          selector.querySelector('input').value=b.dataset.foto;
          selector.querySelectorAll('[data-foto]').forEach(f=>f.classList.toggle('activa',f===b));
        }));
        form(cajaEd.el.querySelector('form'),async f=>{
          camposSeccion.forEach(n=>s[n]=leer(f,n));
          cajaEd.cerrar();cambio();pintar();
        });
      }
      function editarReco(r=null){
        if(!r&&c.recomendaciones.length>=12){UB.aviso('Máximo 12 recomendaciones.','mal');return;}
        const nueva=!r, original=r||{id:null,titulo:'',texto:'',autor:'',icono:'💡',orden:c.recomendaciones.length+1,visible:true};
        const cajaEd=UB.cajon({titulo:nueva?'Nueva recomendación':'Editar recomendación',html:`<form>
          ${input('titulo','Título',original.titulo,'text','required maxlength="120"')}
          ${area('texto','Texto',original.texto,400,'required')}
          ${input('autor','Autor',original.autor,'text','maxlength="100"')}
          ${input('icono','Icono',original.icono,'text','maxlength="8"')}
          ${input('orden','Orden',original.orden,'number','required min="1" max="99"')}
          ${check('visible','Visible en la página principal',original.visible)}
          <button class="btn btn-accion" type="submit">Aplicar al borrador</button></form>`});
        form(cajaEd.el.querySelector('form'),async f=>{
          const datos={id:original.id||null,titulo:leer(f,'titulo'),texto:leer(f,'texto'),autor:leer(f,'autor'),icono:leer(f,'icono'),orden:Number(leer(f,'orden')),visible:f.elements.namedItem('visible').checked};
          if(nueva)c.recomendaciones.push(datos);else Object.assign(r,datos);
          cajaEd.cerrar();cambio();pintar();
        });
      }
      function pintar(){
        v.querySelectorAll('[data-pest]').forEach(b=>{const activo=b.dataset.pest===pestana;b.classList.toggle('activo',activo);b.setAttribute('aria-pressed',String(activo));});
        if(pestana==='secciones'){
          c.secciones.sort((a,b)=>a.orden-b.orden);
          caja.innerHTML=`<p class="texto-suave">Guarda los cambios en borrador y publícalos cuando estén listos.</p>
            <div class="tabla-caja"><table class="tabla gestion"><thead><tr><th>Orden</th><th>Sección</th><th>Título que se muestra</th><th>Visible</th><th>Acciones</th></tr></thead><tbody>${c.secciones.map((s,i)=>`<tr><td>${E(s.orden)}</td><td><b>${E(nombres[s.clave]||s.clave)}</b></td><td>${E(s.titulo)}</td><td><label class="interruptor"><input type="checkbox" data-visible="${E(s.clave)}" aria-label="Mostrar ${E(nombres[s.clave]||s.clave)}" ${s.visible?'checked':''} ${s.clave==='pie'?'disabled':''}></label></td><td><div class="fila-acciones"><button type="button" class="btn btn-sm btn-fantasma" data-arriba="${E(s.clave)}" aria-label="Subir ${E(nombres[s.clave]||s.clave)}" ${i===0||s.clave==='pie'?'disabled':''}>↑</button><button type="button" class="btn btn-sm btn-fantasma" data-abajo="${E(s.clave)}" aria-label="Bajar ${E(nombres[s.clave]||s.clave)}" ${i>=c.secciones.length-2?'disabled':''}>↓</button><button type="button" class="btn btn-sm btn-borde" data-editar-seccion="${E(s.clave)}">Editar</button></div></td></tr>`).join('')}</tbody></table></div>
            <details class="tarjeta admin-config"><summary><b>Configuración general</b></summary><div class="admin-config-campos">${input('correo_contacto','Correo de contacto',c.correo_contacto,'email','maxlength="254"')}${area('anuncio','Anuncio',c.anuncio,1000)}${check('mostrar_anuncio','Mostrar anuncio',c.mostrar_anuncio)}</div></details>`;
          caja.querySelectorAll('[data-visible]').forEach(b=>b.onchange=()=>{seccion(b.dataset.visible).visible=b.checked;cambio();});
          caja.querySelectorAll('[data-editar-seccion]').forEach(b=>b.onclick=()=>editarSeccion(seccion(b.dataset.editarSeccion)));
          for(const [atr,delta] of [['arriba',-1],['abajo',1]])caja.querySelectorAll('[data-'+atr+']').forEach(b=>b.onclick=()=>{
            const i=c.secciones.findIndex(s=>s.clave===b.dataset[atr]), otro=i+delta;
            if(i<0||otro<0||otro>=c.secciones.length||c.secciones[otro].clave==='pie')return;
            [c.secciones[i],c.secciones[otro]]=[c.secciones[otro],c.secciones[i]];
            c.secciones.forEach((s,j)=>s.orden=j+1);cambio();pintar();
          });
          ['correo_contacto','anuncio','mostrar_anuncio'].forEach(n=>{const el=caja.querySelector(`[name="${n}"]`);el.addEventListener(el.type==='checkbox'?'change':'input',()=>{c[n]=el.type==='checkbox'?el.checked:el.value;cambio();});});
        }else if(pestana==='destacados'){
          const s=seccion('destacados');
          caja.innerHTML=`<section class="tarjeta"><h3>Productos destacados automáticos</h3><p>Se ordenan por unidades de pedidos entregados en el período elegido. Solo se muestran publicaciones disponibles.</p>
            ${input('titulo_destacados','Título cuando hay ventas',s.titulo,'text','required maxlength="150"')}
            <div class="fila-campos">${input('dias','Período en días',c.dias,'number','required min="1" max="365"')}${input('cantidad','Cantidad máxima de productos',c.cantidad,'number','required min="1" max="24"')}</div>
            <div class="pestanas-estado">${[7,15,30].map(n=>`<button type="button" class="chip ${Number(c.dias)===n?'activo':''}" data-dias="${n}">${n} días</button>`).join('')}</div>
            ${check('visible_destacados','Mostrar la sección en inicio',s.visible)}<p>Sin ventas en ese período, se muestran publicaciones disponibles para descubrir.</p></section>`;
          const titulo=caja.querySelector('[name=titulo_destacados]'), dias=caja.querySelector('[name=dias]'), cantidad=caja.querySelector('[name=cantidad]'),visible=caja.querySelector('[name=visible_destacados]');
          titulo.oninput=()=>{s.titulo=titulo.value;cambio();};
          dias.oninput=()=>{c.dias=dias.value;caja.querySelectorAll('[data-dias]').forEach(b=>b.classList.toggle('activo',Number(b.dataset.dias)===Number(dias.value)));cambio();};
          cantidad.oninput=()=>{c.cantidad=cantidad.value;cambio();};
          visible.onchange=()=>{s.visible=visible.checked;cambio();};
          caja.querySelectorAll('[data-dias]').forEach(b=>b.onclick=()=>{c.dias=Number(b.dataset.dias);cambio();pintar();});
        }else if(pestana==='recomendaciones'){
          c.recomendaciones.sort((a,b)=>a.orden-b.orden);
          caja.innerHTML=`<div class="herramientas"><p>Consejos y recomendaciones de la página principal.</p><button type="button" class="btn btn-accion" id="nueva-reco">+ Nueva recomendación</button></div>
            <div class="tabla-caja"><table class="tabla gestion"><thead><tr><th>Orden</th><th>Recomendación</th><th>Autor</th><th>Visible</th><th>Acciones</th></tr></thead><tbody>${c.recomendaciones.map((r,i)=>`<tr><td>${E(r.orden)}</td><td><b>${E(r.icono)} ${E(r.titulo)}</b><br><small>${E(r.texto)}</small></td><td>${E(r.autor||'—')}</td><td><label class="interruptor"><input type="checkbox" data-reco-visible="${i}" aria-label="Mostrar recomendación ${E(r.titulo)}" ${r.visible?'checked':''}></label></td><td><div class="fila-acciones"><button type="button" class="btn btn-sm btn-borde" data-reco-editar="${i}">Editar</button>${r.id?'':`<button type="button" class="btn btn-sm btn-fantasma" data-reco-quitar="${i}">Quitar nueva</button>`}</div></td></tr>`).join('')}</tbody></table></div>${c.recomendaciones.length?'':'<p>No hay recomendaciones.</p>'}<p class="texto-suave">Las recomendaciones existentes pueden ocultarse sin borrar su historial.</p>`;
          caja.querySelector('#nueva-reco').onclick=()=>editarReco();
          caja.querySelectorAll('[data-reco-editar]').forEach(b=>b.onclick=()=>editarReco(c.recomendaciones[Number(b.dataset.recoEditar)]));
          caja.querySelectorAll('[data-reco-visible]').forEach(b=>b.onchange=()=>{c.recomendaciones[Number(b.dataset.recoVisible)].visible=b.checked;cambio();});
          caja.querySelectorAll('[data-reco-quitar]').forEach(b=>b.onclick=()=>{c.recomendaciones.splice(Number(b.dataset.recoQuitar),1);cambio();pintar();});
        }else{
          caja.innerHTML=`<p class="texto-suave">La vista previa muestra el último borrador guardado. Guarda los cambios antes de revisarlos aquí.</p>
            <div class="tarjeta admin-vista"><div class="vista-previa-barra"><code>Página principal · vista previa</code><button type="button" class="btn btn-fantasma btn-sm" id="recargar-vista">↻ Recargar</button></div><iframe id="vista-borrador" class="vista-previa" src="index.html?vista=previa" title="Vista previa del borrador de la página principal"></iframe></div>`;
          caja.querySelector('#recargar-vista').onclick=()=>{caja.querySelector('#vista-borrador').src='index.html?vista=previa&t='+Date.now();};
        }
      }
      v.querySelectorAll('[data-pest]').forEach(b=>b.onclick=()=>{pestana=b.dataset.pest;pintar();});
      async function ejecutar(fn){
        if(guardando)return;
        guardando=true;estado();v.inert=true;
        try{await fn();}catch(e){UB.aviso(e.message,'mal');}finally{v.inert=false;guardando=false;if(v.querySelector('#guardar-landing')===guardar)estado();}
      }
      guardar.onclick=()=>ejecutar(async()=>{
        const dias=Number(c.dias), cantidad=Number(c.cantidad);
        if(!Number.isInteger(dias)||dias<1||dias>365||!Number.isInteger(cantidad)||cantidad<1||cantidad>24)throw Error('Revisa el período y la cantidad de destacados.');
        if(!seccion('destacados').titulo.trim())throw Error('Escribe el título de los productos destacados.');
        c.dias=dias;c.cantidad=cantidad;
        await UB.api('/admin/landing/',{metodo:'PUT',datos:{revision:d.revision,contenido:c}});
        UB.aviso('Borrador guardado.');await landing(v,pestana);
      });
      for(const [boton,ruta] of [[publicar,'publicar'],[descartar,'descartar']])boton.onclick=()=>ejecutar(async()=>{
        if(sucio)throw Error('Guarda primero los cambios del formulario.');
        if(!confirm(ruta==='publicar'?'¿Publicar el borrador guardado?':'¿Descartar el borrador guardado?'))return;
        await UB.api('/admin/landing/'+ruta+'/',{metodo:'POST',datos:{revision:d.revision}});
        UB.aviso(ruta==='publicar'?'Cambios publicados.':'Borrador descartado.');await landing(v,pestana);
      });
      pintar();estado();
    }catch(e){error(v,e);}
  }
  async function lugares(v){
    try{
      const d=await UB.api('/admin/lugares/');
      if(location.hash!=='#/lugares')return;
      v.innerHTML=`<div class="vista-cab"><div><h1>Puntos de entrega</h1><p>Lugares del campus donde se entregan los pedidos.</p></div><button type="button" class="btn btn-accion" id="nuevo-lugar">+ Agregar</button></div>
        <div class="herramientas"><label class="buscador"><span aria-hidden="true">🔍</span><input id="buscar-lugar" type="search" placeholder="Buscar..." aria-label="Buscar puntos de entrega"></label></div>
        <div class="tabla-caja"><table class="tabla gestion"><thead><tr><th>Nombre</th><th>En uso</th><th>Estado</th><th class="acciones">Acciones</th></tr></thead><tbody id="filas-lugares"></tbody></table></div>
        <p class="texto-suave">El contador de uso aún no está disponible. Desactivar conserva el historial.</p>`;
      const filas=v.querySelector('#filas-lugares'), buscar=v.querySelector('#buscar-lugar');
      const normalizar=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
      function pintar(){
        const termino=normalizar(buscar.value.trim());
        const lista=d.resultados.filter(l=>normalizar(l.nombre_lugar_entrega+' '+(l.descripcion_lugar_entrega||'')).includes(termino));
        filas.innerHTML=lista.length?lista.map(l=>`<tr><td><b>${E(l.nombre_lugar_entrega)}</b>${l.descripcion_lugar_entrega?`<br><small class="texto-suave">${E(l.descripcion_lugar_entrega)}</small>`:''}</td><td>—</td><td><span class="estado ${l.estado_lugar_entrega?'ok':'mal'}">${l.estado_lugar_entrega?'Activo':'Inactivo'}</span></td><td class="acciones"><div class="fila-acciones"><button type="button" class="btn btn-sm btn-borde" data-lugar="${E(l.id_lugar_entrega)}">Modificar</button><button type="button" class="btn btn-sm btn-fantasma" data-estado-lugar="${E(l.id_lugar_entrega)}">${l.estado_lugar_entrega?'Desactivar':'Activar'}</button></div></td></tr>`).join(''):'<tr><td colspan="4">No se encontraron puntos de entrega.</td></tr>';
        filas.querySelectorAll('[data-lugar]').forEach(b=>b.onclick=()=>editar(d.resultados.find(x=>String(x.id_lugar_entrega)===b.dataset.lugar)));
        filas.querySelectorAll('[data-estado-lugar]').forEach(b=>b.onclick=async()=>{
          const l=d.resultados.find(x=>String(x.id_lugar_entrega)===b.dataset.estadoLugar);
          if(!l||!confirm(`¿${l.estado_lugar_entrega?'Desactivar':'Activar'} el punto «${l.nombre_lugar_entrega}»?`))return;
          b.disabled=true;
          try{
            await UB.api('/admin/lugares/'+l.id_lugar_entrega+'/',{metodo:'PATCH',datos:{nombre:l.nombre_lugar_entrega,descripcion:l.descripcion_lugar_entrega||'',activo:!l.estado_lugar_entrega}});
            l.estado_lugar_entrega=!l.estado_lugar_entrega;UB.aviso('Estado actualizado.');pintar();
          }catch(e){UB.aviso(e.message,'mal');b.disabled=false;}
        });
      }
      function editar(l={}){
        const caja=UB.cajon({titulo:l.id_lugar_entrega?'Modificar punto':'Nuevo punto de entrega',html:`<form>${input('nombre','Nombre',l.nombre_lugar_entrega,'text','required maxlength="100"')}${area('descripcion','Descripción',l.descripcion_lugar_entrega,250)}${check('activo','Activo',l.estado_lugar_entrega!==false)}${l.ruta_imagen_lugar_entrega?`<p>Foto actual</p><div style="max-width:220px">${UB.foto(l.ruta_imagen_lugar_entrega,'',l.nombre_lugar_entrega)}</div>`:''}<label class="campo"><span>Foto (JPG, PNG o WEBP, hasta 3 MB)</span><input type="file" name="imagen" accept="image/jpeg,image/png,image/webp"></label><button class="btn btn-accion" type="submit">Guardar</button></form>`});
        form(caja.el.querySelector('form'),async f=>{const fd=new FormData(f);fd.set('activo',String(f.elements.activo.checked));if(!f.elements.imagen.files.length)fd.delete('imagen');await UB.api('/admin/lugares/'+(l.id_lugar_entrega?l.id_lugar_entrega+'/':''),{metodo:l.id_lugar_entrega?'PATCH':'POST',formulario:fd});caja.cerrar();UB.aviso('Punto guardado.');await lugares(v);});
      }
      v.querySelector('#nuevo-lugar').onclick=()=>editar();buscar.oninput=pintar;pintar();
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
  return {emprender,inicio,solicitudes,landing,lugares,resenas,auditoria};
})();

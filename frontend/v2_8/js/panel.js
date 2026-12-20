/* Panel de UniBite: navegación por menú lateral y pantallas según el rol.
   Todas las pantallas de administración de datos usan el mismo componente (tablaGestion)
   y el mismo cajón lateral para agregar/modificar, para mantener un diseño uniforme. */
(async () => {
  const $ = (s, el = document) => el.querySelector(s);
  let vista = $('#vista');
  const cabeceraPanel = $('#ub-head');
  const ajustarCabecera = () => document.documentElement.style.setProperty('--cabecera-real', `${cabeceraPanel.getBoundingClientRect().height}px`);
  if (window.ResizeObserver) new ResizeObserver(ajustarCabecera).observe(cabeceraPanel);
  window.addEventListener('resize', ajustarCabecera);
  ajustarCabecera();
  const menuLateral = $('#lateral'), veloLateral = $('#velo-menu'), botonMenu = $('#hamburguesa');
  const cerrarLateral = () => { menuLateral.classList.remove('abierto'); veloLateral.classList.remove('abierto'); botonMenu.setAttribute('aria-expanded', 'false'); };
  const abrirLateral = () => { menuLateral.classList.add('abierto'); veloLateral.classList.add('abierto'); botonMenu.setAttribute('aria-expanded', 'true'); };
  botonMenu.setAttribute('aria-expanded', 'false');
  $('#cerrar-menu').addEventListener('click', cerrarLateral);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') cerrarLateral(); });
  const yo = await UB.sesionActual();
  if (!yo) {
    location.href = 'acceso.html?volver=panel.html';
    return;
  }
  if (!UB.sinServidor) {
    // Panel real limitado a las operaciones efectivamente integradas.
    const admin = modoCuenta(yo) === 'Administrador';
    $('#menu').innerHTML = admin ? `<div class="grupo-menu"><h4>Página principal</h4><a class="lateral-link activo" href="#/landing">🖼️ Configurar página principal</a></div>` : '';
    $('#hamburguesa').onclick = abrirLateral;
    $('#velo-menu').onclick = cerrarLateral;
    $('#migas').textContent = 'UniBite / Configuración';
    if (!admin) {
      const emp = modoCuenta(yo) === 'Emprendedor';
      if (!emp) {
        document.body.classList.add('personal');
        $('#menu').innerHTML = '<div class="grupo-menu"><h4>Comprador</h4><a href="#/mis-pedidos" class="lateral-link activo">Mis pedidos</a></div>';
        if(location.hash!=='#/mis-pedidos')history.replaceState(null,'','#/mis-pedidos');
        $('#migas').textContent='UniBite / Mis pedidos';
        await PedidosReal.panel(vista,false);
        return;
      }
      $('#menu').innerHTML = '<div class="grupo-menu"><h4>Mi negocio</h4><a class="lateral-link activo" href="#/productos" data-real="productos">🥟 Mis productos</a><a class="lateral-link" href="#/publicaciones" data-real="publicaciones">📣 Publicaciones</a><a class="lateral-link" href="#/pedidos" data-real="pedidos">Pedidos recibidos</a><a class="lateral-link" href="#/validar" data-real="validar">Validar entrega</a></div>';
      $('#migas').textContent = 'UniBite / Mis productos';
      const fotosCampos = `<section><label class="campo"><span>Foto principal</span><input type="file" name="imagen" accept="image/jpeg,image/png,image/webp"><small>JPG, PNG o WEBP de hasta 3 MB.</small></label><label class="campo"><span>Fotos adicionales (hasta 3)</span><input type="file" name="fotos_adicionales" accept="image/jpeg,image/png,image/webp" multiple></label><p class="texto-suave">Las fotos pertenecen al producto y se muestran en todas sus publicaciones. Si subes una nueva principal, reemplazarás la galería activa.</p></section>`;
      const archivos = (f) => {
        const fd = new FormData(f);
        const principal = f.elements.imagen.files;
        const extras = f.elements.fotos_adicionales.files;
        if(extras.length > 3 || (extras.length && !principal.length)) throw Error('Elige una foto principal y hasta tres adicionales.');
        for(const foto of [...principal,...extras]) if(foto.size > 3*1024*1024) throw Error('Cada foto debe pesar hasta 3 MB.');
        if(!principal.length) fd.delete('imagen');
        if(!extras.length) fd.delete('fotos_adicionales');
        return fd;
      };
      const editarFotos = (p, recargar) => formularioCajon({titulo:'Fotos de '+UB.esc(p.nombre_producto),textoBoton:'Guardar fotos',campos:`<div class="detalle-foto">${UB.foto(p.imagen,p.nombre_categoria,p.nombre_producto)}</div>${fotosCampos}`,alGuardar:async f=>{
        if(!f.elements.imagen.files.length) throw Error('Selecciona una foto principal.');
        const r=await UB.api(`/emprendedor/productos/${p.id_producto}/imagenes/`,{metodo:'POST',formulario:archivos(f)});UB.aviso(r.mensaje);recargar();
      }});
      function editarProducto(p,d,recargar) {
        const caja=formularioCajon({
          titulo:p?'Editar producto':'Nuevo producto',
          textoBoton:p?'Guardar cambios':'Crear producto',
          campos:`<section><label class="campo"><span>Nombre</span><input name="nombre_producto" maxlength="100" value="${UB.esc(p?.nombre_producto||'')}" required></label>
          <label class="campo"><span>Descripción</span><textarea name="descripcion_producto" required maxlength="10000">${UB.esc(p?.descripcion_producto||'')}</textarea></label>
          <label class="campo"><span>Categoría</span><select name="id_categoria" required>${d.categorias.map(c=>`<option value="${c.id_categoria}" ${c.id_categoria===p?.id_categoria?'selected':''}>${UB.esc(c.nombre_categoria)}</option>`).join('')}</select></label>
          <label class="campo"><span>Precio base ($)</span><input name="precio_producto" type="number" step="0.01" min="0.01" max="99999999.99" value="${UB.esc(p?.precio_producto||'')}" required></label>
          ${p?`<label class="casilla"><input type="checkbox" name="estado_producto" ${p.estado_producto?'checked':''}> Producto activo</label>`:''}</section>
          <section><h3>Variedades</h3><p class="texto-suave">Opcional. Si ya se publicó una variedad, su nombre se conserva: desactívala y crea otra si necesitas cambiarlo. Los precios de publicaciones anteriores no se actualizan. Si dejas el precio vacío, se copiará el precio base al guardar.</p><div id="variantes-real"></div><div id="editor-var-real"></div><button class="btn btn-borde" type="button" id="agregar-var">+ Agregar variedad</button></section>
          <section><label class="campo"><span>Se vende por</span><select name="presentacion_venta_producto">${['','unidad','porción','vaso','paquete'].map(x=>`<option value="${x}" ${x===(p?p.presentacion_venta_producto||'':'unidad')?'selected':''}>${x||'No especificado'}</option>`).join('')}</select></label>
          <label class="campo"><span>Ingredientes</span><textarea name="ingredientes_producto" maxlength="2000">${UB.esc(p?.ingredientes_producto||'')}</textarea></label>
          <label class="campo"><span>Alérgenos</span><textarea name="alergenos_producto" maxlength="2000">${UB.esc(p?.alergenos_producto||'')}</textarea></label>
          <small>Detalla las diferencias entre variedades. Si no conoces los alérgenos, deja el campo sin especificar.</small>
          <label class="campo"><span>Conservación</span><textarea name="conservacion_producto" maxlength="500">${UB.esc(p?.conservacion_producto||'')}</textarea></label></section>
          ${p?.imagen?`<div class="detalle-foto">${UB.foto(p.imagen,p.nombre_categoria,p.nombre_producto)}</div>`:''}
          ${fotosCampos}`,
          alGuardar:async f=>{
            const fd=archivos(f);
            if(editando)throw Error('Guarda o cancela la variedad antes de continuar.');
            const filas=variantes.map(v=>({...v,precio_variante_producto:v.precio_variante_producto||f.elements.precio_producto.value}));
            fd.set('variantes',JSON.stringify(filas));
            if(p)fd.set('estado_producto',String(f.elements.estado_producto.checked));
            await UB.api(p?`/emprendedor/productos/${p.id_producto}/`:'/emprendedor/productos/',{metodo:p?'PATCH':'POST',formulario:fd});
            UB.aviso(p?'Cambios guardados.':'Producto registrado en PostgreSQL.');recargar();
          }
        });
        const variantes=(p?.variantes||[]).map(v=>({...v}));
        let editando=false;
        const lista=$('#variantes-real',caja.f), editor=$('#editor-var-real',caja.f), agregar=$('#agregar-var',caja.f);
        function pintar(){
          lista.innerHTML=variantes.length?variantes.map((v,i)=>`<div class="variedad-resumen"><span><b>${UB.esc(v.nombre_variante_producto)}</b> ${v.estado_variante_producto?'':'<small>Inactiva</small>'}</span><b>${v.precio_variante_producto?UB.dinero(v.precio_variante_producto):'Precio base'}</b><button type="button" class="btn btn-fantasma btn-sm" data-editar="${i}" ${editando?'disabled':''}>Editar</button><button type="button" class="btn btn-fantasma btn-sm" data-quitar="${i}" ${editando?'disabled':''}>${v.id_variante_producto?(v.estado_variante_producto?'Desactivar':'Activar'):'Quitar'}</button></div>`).join(''):'<p class="texto-suave">Sin variedades: se vende a precio base.</p>';
          lista.querySelectorAll('[data-editar]').forEach(b=>b.onclick=()=>abrir(Number(b.dataset.editar)));
          lista.querySelectorAll('[data-quitar]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.quitar);if(variantes[i].id_variante_producto)variantes[i].estado_variante_producto=!variantes[i].estado_variante_producto;else variantes.splice(i,1);pintar();});
          agregar.hidden=editando;
          for(const id of ['#prev','#next']){const b=$(id,caja.el);if(b)b.disabled=editando;}
        }
        function cerrar(){editando=false;editor.replaceChildren();pintar();}
        function abrir(i){
          if(editando)return;
          if(i===null&&variantes.length>=50){UB.aviso('Máximo 50 variedades.','mal');return;}
          const v=i===null?{}:variantes[i];editando=true;pintar();
          editor.innerHTML=`<div class="tarjeta"><h3>${i===null?'Nueva variedad':'Editar variedad'}</h3>
            <label class="campo"><span>Nombre</span><input data-nombre required maxlength="100" value="${UB.esc(v.nombre_variante_producto||'')}"></label>
            <label class="campo"><span>Descripción (opcional)</span><textarea data-desc maxlength="250">${UB.esc(v.descripcion_variante_producto||'')}</textarea></label>
            <label class="campo"><span>Precio propio ($)</span><input data-precio type="number" min="0.01" max="99999999.99" step="0.01" placeholder="Precio base" value="${UB.esc(v.precio_variante_producto||'')}"></label>
            <label class="casilla"><input data-activa type="checkbox" ${v.estado_variante_producto===false?'':'checked'}> Variedad activa</label>
            <button type="button" class="btn btn-fantasma" data-cancelar>Cancelar</button> <button type="button" class="btn btn-borde" data-guardar>${i===null?'Agregar':'Guardar variedad'}</button></div>`;
          $('[data-cancelar]',editor).onclick=cerrar;
          $('[data-guardar]',editor).onclick=()=>{
            const n=$('[data-nombre]',editor), precio=$('[data-precio]',editor), nombre=n.value.trim();
            if(!n.reportValidity()||!precio.reportValidity())return;
            if(!nombre||variantes.some((x,j)=>j!==i&&x.nombre_variante_producto.toLowerCase()===nombre.toLowerCase())){UB.aviso('Escribe un nombre distinto para la variedad.','mal');return;}
            const datos={...v,nombre_variante_producto:nombre,descripcion_variante_producto:$('[data-desc]',editor).value.trim(),precio_variante_producto:precio.value,estado_variante_producto:$('[data-activa]',editor).checked};
            if(i===null)variantes.push(datos);else variantes[i]=datos;
            cerrar();
          };
          $('[data-nombre]',editor).focus();
        }
        agregar.onclick=()=>abrir(null);
        pasos(caja,[['Producto',0,1],['Variedades',1,2],['Alimentos',2,3],['Fotos',3]]);
        pintar();
      }
      const renderProductos = async () => {
        try {
          const d=await UB.api('/emprendedor/productos/');
          if(['#/publicaciones','#/pedidos','#/validar'].includes(location.hash))return;
          vista.innerHTML=`<div class="vista-cab"><div><h1>Mis productos</h1><p>${UB.esc(d.negocio)} · Crea una publicación a partir de tu catálogo.</p></div><button class="btn btn-accion" id="nuevo">+ Nuevo producto</button></div><div class="herramientas"><input type="search" class="control" placeholder="Buscar producto o categoría" id="buscar-carta"><div class="ub-tabs"></div></div><div class="rejilla" id="carta"></div>`;
          let filtro='Activos';
          const pintar=()=>{
            const q=$('#buscar-carta').value.trim().toLowerCase();
            const lista=t=>d.resultados.filter(p=>[p.nombre_producto,p.nombre_categoria].join(' ').toLowerCase().includes(q)&&(t==='Todos'||(p.estado_producto?'Activos':'Inactivos')===t));
            $('.ub-tabs',vista).innerHTML=['Activos','Inactivos','Todos'].map(t=>`<button class="chip ${filtro===t?'activo':''}" data-grupo="${t}">${t} · ${lista(t).length}</button>`).join('');
            vista.querySelectorAll('[data-grupo]').forEach(b=>b.onclick=()=>{filtro=b.dataset.grupo;pintar();});
            $('#carta').innerHTML=lista(filtro).map(p=>`<article class="comanda propia" data-p="${p.id_producto}"><div class="comanda-foto">${UB.foto(p.imagen,p.nombre_categoria,p.nombre_producto)}</div><div class="comanda-cuerpo"><span class="comanda-negocio">${UB.esc(p.nombre_categoria)} · ${p.estado_producto?'Activo':'Inactivo'}</span><h3>${UB.esc(p.nombre_producto)}</h3><small>${UB.dinero(p.precio_producto)} · ${p.variantes.filter(v=>v.estado_variante_producto).length} variedades activas</small><div class="acciones-carta">${p.estado_producto?'<button class="btn btn-sm" data-a="publicar">Nueva publicación</button>':''}<button class="btn btn-borde btn-sm" data-a="editar">Editar producto</button><button class="btn btn-borde btn-sm" data-a="foto">Editar fotos</button></div></div></article>`).join('')||'<p class="vacio">No hay productos en esta sección.</p>';
          };
          $('#buscar-carta').oninput=pintar;pintar();
          $('#nuevo').onclick=()=>editarProducto(null,d,renderProductos);
          $('#carta').onclick=e=>{
            const b=e.target.closest('[data-a]');if(!b)return;
            const p=d.resultados.find(x=>String(x.id_producto)===b.closest('[data-p]').dataset.p);
            if(b.dataset.a==='foto')editarFotos(p,renderProductos);
            else if(b.dataset.a==='editar')editarProducto(p,d,renderProductos);
            else abrirPublicacion(p.id_producto,()=>{location.hash='#/publicaciones';});
          };
        }catch(err){if(!['#/publicaciones','#/pedidos','#/validar'].includes(location.hash))vista.innerHTML=`<div class="vacio">${UB.esc(err.message)}</div>`;}
      };
      const abrirPublicacion=async (preseleccion,recargar)=>{
        try {
          const d=await UB.api('/emprendedor/publicaciones/');
          if(!d.productos.length){UB.aviso('Activa o crea un producto primero.','mal');return;}
          const opciones=(items,id,nombre)=>items.map(x=>`<option value="${x[id]}">${UB.esc(x[nombre])}</option>`).join('');
          const camposHorario=[
            ['solicitud','Recibir solicitudes hasta'], ['resolucion','Responder hasta'],
            ['entrega','Entrega'], ['retiro','Retiro hasta']
          ];
          const caja=formularioCajon({
            titulo:'Nueva publicación', textoBoton:'Publicar',
            campos:`<label class="campo"><span>Producto</span><select name="id_producto" required><option value="">Seleccionar producto</option>${d.productos.map(p=>`<option value="${p.id_producto}">${UB.esc(p.nombre_producto)} · ${UB.dinero(p.precio_producto)}</option>`).join('')}</select></label>
              <label class="campo"><span>Título</span><input name="titulo_publicacion" maxlength="150" required></label>
              <label class="campo"><span>Descripción (opcional)</span><textarea name="descripcion_publicacion" maxlength="10000"></textarea></label><div id="opciones-publicacion"></div>
              <div class="fila-campos"><label class="campo"><span>Punto de entrega</span><select name="id_lugar_entrega" required><option value="">Seleccionar punto de entrega</option>${opciones(d.lugares,'id_lugar_entrega','nombre_lugar_entrega')}</select><span id="detalle-lugar"></span></label>
              <label class="campo"><span>Disponibilidad</span><select name="id_tipo_disponibilidad" required><option value="">Seleccionar disponibilidad</option>${opciones(d.tipos_disponibilidad,'id_tipo_disponibilidad','nombre_tipo_disponibilidad')}</select></label></div>
              <div class="fila-campos"><label class="campo"><span>Cantidad límite</span><input type="number" name="cantidad_limite_publicacion" min="1" max="2147483647" value="20" required></label><label class="casilla"><input type="checkbox" name="mostrar_disponibilidad_publicacion" checked> Mostrar unidades disponibles</label></div>
              <label class="campo"><span>Indicaciones de entrega</span><input name="indicaciones_entrega_publicacion" maxlength="10000" placeholder="Ej.: junto a la puerta de la biblioteca"></label>
              <div><p class="texto-suave">Horarios sugeridos</p><div class="ub-tabs"><button type="button" class="chip" data-turno="0">Próximas horas</button><button type="button" class="chip" data-turno="1">Mañana</button><button type="button" class="chip" data-turno="2">Pasado mañana</button></div></div>
              <div>${camposHorario.map(([clave,titulo])=>`<div class="campo"><span>${titulo}</span><div class="fila-campos"><input type="date" name="fecha_${clave}" aria-label="Fecha: ${titulo}" required><div class="hora-entrada"><input type="text" name="hora_${clave}" aria-label="Hora: ${titulo}" placeholder="HH:MM" autocomplete="off" pattern="([01][0-9]|2[0-3]):[0-5][0-9]" maxlength="5" title="Escribe la hora en formato 24 horas, por ejemplo 14:30" required><button type="button" class="btn btn-borde hora-abrir" data-seleccionar-hora="${clave}" aria-label="Seleccionar hora: ${titulo}">Elegir hora</button></div></div></div>`).join('')}</div>`,
            alGuardar:async f=>{
              const fd=new FormData(f);
              const nombres=['fecha_limite_solicitud_publicacion','fecha_limite_resolucion_publicacion','fecha_entrega_publicacion','fecha_limite_retiro_publicacion'];
              camposHorario.forEach(([clave],i)=>{
                const fecha=f.elements['fecha_'+clave].value,hora=f.elements['hora_'+clave].value;
                const instante=new Date(fecha+'T'+hora+':00');
                if(Number.isNaN(instante.getTime()))throw Error('Revisa las fechas y horas.');
                fd.set(nombres[i],instante.toISOString());
                fd.delete('fecha_'+clave);fd.delete('hora_'+clave);
              });
              fd.set('mostrar_disponibilidad_publicacion',String(f.elements.mostrar_disponibilidad_publicacion.checked));
              const checks=[...f.querySelectorAll('[data-var-pub]')];
              if(checks.length){const ids=checks.filter(x=>x.checked).map(x=>Number(x.value));if(!ids.length)throw Error('Selecciona al menos una variedad.');fd.set('variantes',JSON.stringify(ids));}
              const r=await UB.api('/emprendedor/publicaciones/',{metodo:'POST',formulario:fd});UB.aviso(r.mensaje);recargar();
            }
          });
          const {f}=caja;
          if(preseleccion)f.elements.id_producto.value=String(preseleccion);
          const completar=()=>{
            const p=d.productos.find(x=>String(x.id_producto)===f.elements.id_producto.value);
            if(!p){$('#opciones-publicacion',f).replaceChildren();return;}
            f.elements.titulo_publicacion.value=p.nombre_producto;
            const activas=p.variantes.filter(v=>v.estado_variante_producto);
            $('#opciones-publicacion',f).innerHTML=activas.length?'<h3>Variedades de la oferta</h3>'+activas.map(v=>`<label class="casilla"><input type="checkbox" data-var-pub value="${v.id_variante_producto}" checked> ${UB.esc(v.nombre_variante_producto)} · ${UB.dinero(v.precio_variante_producto)}</label>`).join(''):`<p class="texto-suave">${p.variantes.length?'Este producto no tiene variedades activas.':'Precio base: '+UB.dinero(p.precio_producto)}</p>`;
          };
          const verLugar=()=>{const l=d.lugares.find(x=>String(x.id_lugar_entrega)===f.elements.id_lugar_entrega.value);$('#detalle-lugar',f).innerHTML=l?`<small>${UB.esc(l.descripcion_lugar_entrega||'')}</small>${l.ruta_imagen_lugar_entrega?`<div class="detalle-foto">${UB.foto(l.ruta_imagen_lugar_entrega,'',l.nombre_lugar_entrega)}</div>`:''}`:'';};
          f.elements.id_lugar_entrega.onchange=verLugar;
          f.elements.id_producto.onchange=completar;
          completar();verLugar();
          f.querySelectorAll('[data-seleccionar-hora]').forEach(b=>b.onclick=()=>{
            const campo=f.elements['hora_'+b.dataset.seleccionarHora];
            const actual=/^([01][0-9]|2[0-3]):([0-5][0-9])$/.exec(campo.value);
            let hora=actual?actual[1]:null, minuto=actual?actual[2]:null;
            const dialogo=document.createElement('dialog');
            dialogo.className='selector-hora';
            dialogo.setAttribute('aria-labelledby','selector-hora-titulo');
            dialogo.innerHTML=`<h2 id="selector-hora-titulo">Seleccionar hora</h2>
              <p>Formato de 24 horas</p>
              <div class="selector-hora-columnas">
                <div><b id="selector-etiqueta-horas">Hora</b><div class="selector-hora-lista" role="group" aria-labelledby="selector-etiqueta-horas" data-lista-hora></div></div>
                <div><b id="selector-etiqueta-minutos">Minutos</b><div class="selector-hora-lista" role="group" aria-labelledby="selector-etiqueta-minutos" data-lista-minuto></div></div>
              </div>
              <p class="selector-hora-valor" aria-live="polite"></p>
              <div class="selector-hora-acciones"><button type="button" class="btn btn-borde" data-cancelar-hora>Cancelar</button><button type="button" class="btn btn-accion" data-aceptar-hora disabled>Aceptar</button></div>`;
            const listaHora=dialogo.querySelector('[data-lista-hora]');
            const listaMinuto=dialogo.querySelector('[data-lista-minuto]');
            const botonAceptar=dialogo.querySelector('[data-aceptar-hora]');
            function actualizar(){
              dialogo.querySelector('.selector-hora-valor').textContent='Selección: '+(hora??'--')+':'+(minuto??'--');
              botonAceptar.disabled=hora===null||minuto===null;
              dialogo.querySelectorAll('[data-hora]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.hora===hora)));
              dialogo.querySelectorAll('[data-minuto]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.minuto===minuto)));
            }
            function llenar(lista,cantidad,tipo){
              for(let i=0;i<cantidad;i++){
                const valor=String(i).padStart(2,'0');
                const opcion=document.createElement('button');
                opcion.type='button';opcion.className='selector-hora-opcion';opcion.textContent=valor;
                opcion.dataset[tipo]=valor;
                opcion.setAttribute('aria-label',(tipo==='hora'?'Hora ':'Minutos ')+valor);
                opcion.onclick=()=>{if(tipo==='hora')hora=valor;else minuto=valor;actualizar();};
                lista.appendChild(opcion);
              }
            }
            llenar(listaHora,24,'hora');llenar(listaMinuto,60,'minuto');actualizar();
            dialogo.querySelector('[data-cancelar-hora]').onclick=()=>dialogo.close('cancelar');
            botonAceptar.onclick=()=>dialogo.close('aceptar');
            dialogo.addEventListener('close',()=>{
              if(dialogo.returnValue==='aceptar'&&campo.isConnected){
                campo.value=hora+':'+minuto;
                campo.dispatchEvent(new Event('input',{bubbles:true}));
                campo.dispatchEvent(new Event('change',{bubbles:true}));
              }
              dialogo.remove();
              if(b.isConnected)b.focus();
            },{once:true});
            document.body.appendChild(dialogo);dialogo.showModal();
            if(hora!==null)listaHora.querySelector('[data-hora="'+hora+'"]')?.scrollIntoView({block:'nearest'});
            if(minuto!==null)listaMinuto.querySelector('[data-minuto="'+minuto+'"]')?.scrollIntoView({block:'nearest'});
            dialogo.querySelector('[data-cancelar-hora]').focus();
          });
          f.querySelectorAll('[data-turno]').forEach(b=>b.onclick=()=>{
            const dia=Number(b.dataset.turno);
            camposHorario.forEach(([clave],i)=>{
              const x=new Date();
              if(dia){x.setDate(x.getDate()+dia);x.setHours(10+i,0,0,0);}else x.setHours(x.getHours()+i+1,0,0,0);
              const local=new Date(+x-x.getTimezoneOffset()*60000).toISOString();
              f.elements['fecha_'+clave].value=local.slice(0,10);
              f.elements['hora_'+clave].value=local.slice(11,16);
            });
          });
          pasos(caja,[['Producto',0,4],['Entrega y cupo',4,7],['Horarios',7,9]]);
        } catch(err){UB.aviso(err.message,'mal');}
      };
      const renderPublicaciones=async()=>{
        try{
          const d=await UB.api('/emprendedor/publicaciones/');if(location.hash!=='#/publicaciones')return;
          vista.innerHTML=`<div class="vista-cab"><div><h1>Publicaciones</h1><p>${UB.esc(d.negocio)} · Gestiona las ofertas de tu catálogo.</p></div><button class="btn btn-accion" id="nuevo">+ Nueva publicación</button></div><div class="herramientas"><label class="buscador"><span>🔍</span><input type="search" id="buscar-pub" placeholder="Buscar…"></label><a class="btn btn-borde" href="catalogo.html">Ver catálogo</a></div><div class="tabla-caja" id="tabla-pub"></div>`;
          const pintar=()=>{const q=$('#buscar-pub').value.toLowerCase();const lista=d.resultados.filter(p=>[p.titulo_publicacion,p.nombre_producto,p.nombre_lugar_entrega].join(' ').toLowerCase().includes(q));$('#tabla-pub').innerHTML=`<table class="tabla gestion"><thead><tr><th>Publicación</th><th>Solicitudes hasta</th><th>Disponibles</th><th>Estado</th></tr></thead><tbody>${lista.map(p=>`<tr><td data-etiqueta="Publicación"><b>${UB.esc(p.titulo_publicacion)}</b><br><small>${UB.esc(p.nombre_producto)} · 📍 ${UB.esc(p.nombre_lugar_entrega)}</small></td><td data-etiqueta="Solicitudes hasta">${UB.fecha(p.fecha_limite_solicitud_publicacion)}<br><small>${p.recibe_solicitudes?'Recibiendo solicitudes':'No recibe'}</small></td><td data-etiqueta="Disponibles"><b>${UB.esc(p.disponibles)}</b> / ${UB.esc(p.cantidad_limite_publicacion)}<br><small>${UB.esc(p.nombre_tipo_disponibilidad)}</small></td><td data-etiqueta="Estado">${UB.estado(p.estado_publicacion)} ${['activa','borrador'].includes(p.estado_publicacion)?`<button type="button" class="btn btn-borde btn-sm" data-editar-pub="${p.id_publicacion}">Editar</button>`:''}</td></tr>`).join('')}</tbody></table>`;};
          $('#buscar-pub').oninput=pintar;pintar();$('#nuevo').onclick=()=>abrirPublicacion(null,renderPublicaciones);
          $('#tabla-pub').onclick=e=>{const b=e.target.closest('[data-editar-pub]');if(!b)return;const p=d.resultados.find(x=>String(x.id_publicacion)===b.dataset.editarPub);
            formularioCajon({titulo:'Editar publicación',campos:`<label class="campo"><span>Título</span><input name="titulo" required maxlength="150" value="${UB.esc(p.titulo_publicacion)}"></label><label class="campo"><span>Descripción</span><textarea name="descripcion" maxlength="10000">${UB.esc(p.descripcion_publicacion||'')}</textarea></label><label class="casilla"><input type="checkbox" name="mostrar" ${p.mostrar_disponibilidad_publicacion?'checked':''}> Mostrar unidades disponibles</label><label class="casilla"><input type="checkbox" name="cerrar"> Cerrar publicación (no recibirá nuevas solicitudes)</label><p class="texto-suave">Los pedidos existentes se conservan. Para cambiar condiciones, horarios o precios, crea una publicación nueva.</p>`,
            alGuardar:async f=>{const r=await UB.api(`/emprendedor/publicaciones/${p.id_publicacion}/`,{metodo:'PATCH',datos:{titulo_publicacion:f.elements.titulo.value,descripcion_publicacion:f.elements.descripcion.value,mostrar_disponibilidad_publicacion:f.elements.mostrar.checked,cerrar:f.elements.cerrar.checked}});UB.aviso(r.mensaje);renderPublicaciones();}});
          };
        }catch(err){if(location.hash==='#/publicaciones')vista.innerHTML=`<div class="vacio">${UB.esc(err.message)}</div>`;}
      };
      const navegarReal=async()=>{
        const ruta=location.hash==='#/validar'?'validar':location.hash==='#/pedidos'?'pedidos':location.hash==='#/publicaciones'?'publicaciones':'productos';
        vista.classList.remove('vista-pedidos-real');
        $('#menu').querySelectorAll('[data-real]').forEach(a=>a.classList.toggle('activo',a.dataset.real===ruta));
        $('#migas').textContent='UniBite / '+(ruta==='productos'?'Mis productos':ruta==='pedidos'?'Pedidos recibidos':ruta==='validar'?'Validar entrega':'Publicaciones');
        cerrarLateral();
        vista.innerHTML='<div class="cargando">Cargando…</div>';
        if(ruta==='validar')EntregasReal.pantalla(vista);else if(ruta==='pedidos')await PedidosReal.panel(vista,true);else if(ruta==='publicaciones')await renderPublicaciones();else await renderProductos();
      };
      window.addEventListener('hashchange',navegarReal);
      await navegarReal();
      return;
    }
    const render = async () => {
      try {
        const d = await UB.api('/admin/landing/');
        vista.innerHTML = `<div class="vista-cab"><div><h1>Configurar página principal</h1><p>Los cambios se publican directamente en PostgreSQL. Borradores e imágenes editables quedan para otro avance.</p></div><a class="btn btn-borde" target="_blank" rel="noopener" href="index.html">Ver página pública</a></div>
          <div class="tarjeta"><form id="landing-real">
          <label class="campo"><span>Título principal</span><input name="titulo_principal" required maxlength="150" value="${UB.esc(d.titulo_principal)}"></label>
          <label class="campo"><span>Subtítulo</span><input name="subtitulo_principal" maxlength="150" value="${UB.esc(d.subtitulo_principal)}"></label>
          <label class="campo"><span>Descripción</span><textarea name="descripcion" required maxlength="10000">${UB.esc(d.descripcion)}</textarea></label>
          <label class="campo"><span>Anuncio público</span><textarea name="anuncio" maxlength="10000">${UB.esc(d.anuncio)}</textarea></label>
          <label class="casilla"><input type="checkbox" name="mostrar_anuncio" ${d.mostrar_anuncio?'checked':''}> Mostrar anuncio</label>
          <label class="campo"><span>Correo de contacto</span><input type="email" name="correo_contacto" maxlength="254" value="${UB.esc(d.correo_contacto)}"></label>
          <p class="texto-suave">Última actualización: ${UB.fecha(d.fecha_actualizacion)}</p>
          <p id="landing-estado" role="status"></p><button class="btn btn-accion">Guardar y publicar</button></form></div>`;
        $('#landing-real').onsubmit = async e => {
          e.preventDefault(); const f=e.target; if(!f.reportValidity()) return;
          const datos=Object.fromEntries(new FormData(f)); datos.mostrar_anuncio=f.elements.mostrar_anuncio.checked;
          const b=f.querySelector('button'); b.disabled=true;
          try { await UB.api('/admin/landing/',{metodo:'PUT',datos}); await render(); $('#landing-estado').textContent='Cambios guardados y publicados.'; }
          catch(err) { $('#landing-estado').textContent=err.message; b.disabled=false; }
        };
      } catch(err) { vista.innerHTML=`<div class="vacio">${UB.esc(err.message)}</div>`; }
    };
    await render();
    return;
  }
  const es = (rol) => yo.roles.includes(rol);
  const esEmprendedor = es('Emprendedor') && yo.negocio && yo.negocio.estado === 'Aprobado';

  /* ---------------- Menú lateral según el rol ---------------- */
  const MENU = [
    !esEmprendedor &&
      !es('Administrador') && {
        grupo: 'Mi cuenta',
        items: [
          ['mis-pedidos', '🧾', 'Mis pedidos'],
          ['emprender', '🏪', 'Emprender'],
          ['perfil', '👤', 'Mi perfil'],
        ],
      },

    esEmprendedor && {
      grupo: 'Gestión principal',
      items: [
        ['pedidos', '🛎️', 'Pedidos recibidos'],
        ['validar', '🔐', 'Validar entrega'],
        ['productos', '🥟', 'Mis productos'],
        ['publicaciones', '📣', 'Publicaciones'],
        ['negocio', '📊', 'Resumen'],
      ],
    },
    esEmprendedor && {
      grupo: 'Más herramientas',
      items: [
        ['analisis', '📈', 'Análisis de ventas'],
        ['datos-negocio', '🏪', 'Mi emprendimiento'],
        ['resenas', '⭐', 'Reseñas'],
      ],
    },
    es('Administrador') && {
      grupo: 'Resumen y solicitudes',
      items: [
        ['admin', '📈', 'Panel general'],
        ['solicitudes', '✅', 'Solicitudes de negocio'],
      ],
    },
    es('Administrador') && {
      grupo: 'Página principal',
      items: [['landing', '🖼️', 'Configurar página principal']],
    },
    es('Administrador') && {
      grupo: 'Gestión',
      items: [
        ['casos', '⚑', 'Reportes de publicaciones'],
        ['usuarios', '👥', 'Usuarios y roles'],
        ['negocios', '🏪', 'Negocios'],
        ['pedidos-admin', '🧾', 'Pedidos'],
        ['resenas-admin', '⭐', 'Moderación de reseñas'],
      ],
    },
    es('Administrador') && {
      grupo: 'Catálogos',
      items: [
        ['categorias', '🏷️', 'Categorías'],
        ['modalidades', '💳', 'Modalidades de pago'],
        ['lugares', '📍', 'Puntos de entrega'],
        ['carreras', '🎓', 'Carreras'],
        ['documentos', '📜', 'Documentos legales'],
      ],
    },
    es('Administrador') && {
      grupo: 'Control',
      items: [
        ['permisos', '🛡️', 'Permisos'],
        ['reportes', '📑', 'Reportes'],
        ['auditoria', '🕵️', 'Auditoría'],
      ],
    },
  ].filter(Boolean);
  $('#menu').innerHTML = MENU.map(
    (g) =>
      `<div class="grupo-menu"><h4>${g.grupo}</h4>${g.items
        .map(
          ([r, ic, t]) =>
            `<a class="lateral-link" href="#/${r}" data-ruta="${r}"><span aria-hidden="true">${ic}</span>${t}</a>`,
        )
        .join('')}</div>`,
  ).join('');

  const lateral = $('#lateral'),
    veloMenu = $('#velo-menu');
  const cerrarMenu = cerrarLateral;
  $('#hamburguesa').onclick = abrirLateral;
  veloMenu.onclick = cerrarMenu;

  /* ---------------- Componentes compartidos ---------------- */
  const cabecera = (titulo, desc, boton = '') =>
    `<div class="vista-cab"><div><h1>${titulo}</h1><p>${desc}</p></div>${boton}</div>`;

  /** Tabla de gestión reutilizable: búsqueda en servidor, filtros, paginación y acciones por fila. */
  function tablaGestion({
    cont,
    ruta,
    columnas,
    filtros = '',
    alClicFila,
    acciones,
    vacio = 'No hay registros.',
  }) {
    cont.insertAdjacentHTML(
      'beforeend',
      `<div class="herramientas"><label class="buscador"><span aria-hidden="true">🔍</span>
      <span class="oculto">Buscar</span><input type="search" placeholder="Buscar…" data-q></label>${filtros}</div>
      <div class="tabla-caja"><div data-cuerpo><div class="cargando">Cargando…</div></div></div>`,
    );
    const estado = { pagina: 1 };
    async function cargar() {
      const p = new URLSearchParams({ pagina: estado.pagina });
      const q = $('[data-q]', cont).value.trim();
      if (q) p.set('q', q);
      cont.querySelectorAll('[data-filtro]').forEach((f) => {
        if (f.value) p.set(f.dataset.filtro, f.value);
      });
      const caja = $('[data-cuerpo]', cont);
      let d;
      try {
        d = await UB.api(`${ruta}${ruta.includes('?') ? '&' : '?'}${p}`);
      } catch (e) {
        caja.innerHTML = `<p class="vacio">${UB.esc(e.message)}</p>`;
        return;
      }
      if (!d.resultados.length) {
        caja.innerHTML = `<div class="vacio"><img src="assets/img/vacio.svg" alt="">${vacio}</div>`;
        return;
      }
      caja.innerHTML = `<table class="tabla gestion"><thead><tr>${columnas.map((c) => `<th class="${c.clase || ''}">${c.titulo}</th>`).join('')}${acciones ? '<th class="acciones">Acciones</th>' : ''}</tr></thead>
        <tbody>${d.resultados
          .map(
            (
              r,
              i,
            ) => `<tr data-i="${i}" ${alClicFila ? 'style="cursor:pointer" tabindex="0"' : ''}>${columnas.map((c) => `<td data-etiqueta="${UB.esc(c.titulo)}" class="${c.clase || ''}">${c.valor(r)}</td>`).join('')}
        ${acciones ? `<td class="acciones">${acciones(r)}</td>` : ''}</tr>`,
          )
          .join('')}</tbody></table>`;
      if (d.paginas > 1)
        caja.append(
          UB.paginacion(d, (n) => {
            estado.pagina = n;
            cargar();
          }),
        );
      caja.querySelectorAll('tbody tr').forEach((tr) => {
        const fila = d.resultados[tr.dataset.i];
        if (alClicFila)
          tr.onkeydown = (e) => {
            if (e.target === tr && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              alClicFila(fila);
            }
          };
        if (alClicFila)
          tr.addEventListener('click', (e) => {
            if (!e.target.closest('button')) alClicFila(fila);
          });
        tr.querySelectorAll('[data-accion]').forEach((b) => b.addEventListener('click', () => b.onAccion?.(fila)));
      });
      cont.dispatchEvent(new CustomEvent('cargado', { detail: { datos: d, caja } }));
    }
    $('[data-q]', cont).addEventListener(
      'input',
      UB.demorar(() => {
        estado.pagina = 1;
        cargar();
      }),
    );
    cont.querySelectorAll('[data-filtro]').forEach((f) =>
      f.addEventListener('change', () => {
        estado.pagina = 1;
        cargar();
      }),
    );
    cargar();
    return { recargar: cargar };
  }

  /** Ejecuta una acción de la API con aviso de éxito/error y recarga opcional. */
  async function ejecutar(fn, alTerminar) {
    try {
      const r = await fn();
      if (r?.mensaje) UB.aviso(r.mensaje);
      alTerminar?.(r);
      return r;
    } catch (e) {
      UB.aviso(e.message, 'mal');
      throw e;
    }
  }

  function formularioCajon({ titulo, campos, alGuardar, textoBoton = 'Guardar' }) {
    const { el, cerrar } = UB.cajon({
      titulo,
      html: `<form id="f-cajon" novalidate>${campos}<p class="error-campo" id="f-error" role="alert"></p></form>`,
      pie: `<button class="btn btn-fantasma" data-cerrar>Cancelar</button><button class="btn btn-accion" form="f-cajon">${textoBoton}</button>`,
    });
    const f = $('#f-cajon', el);
    f.onsubmit = async (e) => {
      e.preventDefault();
      if (!f.reportValidity()) return;
      const boton = el.querySelector('.cajon-pie .btn-accion');
      boton.disabled = true;
      try {
        await alGuardar(f);
        cerrar();
      } catch (err) {
        $('#f-error', el).textContent = err.message;
        boton.disabled = false;
      }
    };
    return { el, f, cerrar };
  }

  /** Confirmación antes de una acción destructiva: muestra qué se elimina y que no se puede deshacer. */
  function confirmar({ titulo, texto, textoBoton = 'Eliminar', alAceptar }) {
    const { el, cerrar } = UB.cajon({
      titulo,
      html: `<div class="banner rojo"><span>⚠️ ${texto}</span></div>
      <p class="texto-suave">${textoBoton === 'Continuar' ? 'Puedes volver a activar el producto desde Mis productos.' : 'La eliminación es definitiva y solo está disponible para registros sin historial.'}</p>`,
      pie: `<button class="btn btn-fantasma" data-cerrar>Cancelar</button><button class="btn btn-peligro" id="si-eliminar">${textoBoton}</button>`,
    });
    $('#si-eliminar', el).onclick = async (e) => {
      e.target.disabled = true;
      try {
        await ejecutar(alAceptar);
        cerrar();
      } catch {
        e.target.disabled = false;
      }
    };
  }

  const ESTADOS_PEDIDO = [
    'Pendiente',
    'Contrapropuesta pendiente',
    'Confirmado',
    'Cancelación solicitada',
    'Entregado',
    'Rechazado',
    'Cancelado',
    'Expirado',
    'No retirado',
  ];
  const estrellas = (n) =>
    `<span class="estrellas" aria-label="${n} de 5">${'★'.repeat(n)}<span>${'★'.repeat(5 - n)}</span></span>`;

  /* ================= COMPRADOR ================= */
  async function vInicio() {
    const pedidos = await UB.api('/comprador/pedidos/?tam=5');
    vista.innerHTML =
      cabecera(
        `¡Hola, ${UB.esc(yo.nombres)}!`,
        'Esto es lo que pasa con tus antojos.',
        '<a class="btn btn-accion" href="catalogo.html">Explorar catálogo</a>',
      ) +
      (!yo.correo_verificado
        ? `<div class="banner"><span>⚠️ Verifica tu correo <b>${UB.esc(yo.correo)}</b> para poder solicitar pedidos.</span><a class="btn btn-sm" href="acceso.html">Verificar ahora</a></div>`
        : '') +
      `<div class="kpis"><div class="kpi"><span>Pedidos realizados</span><b>${pedidos.total}</b><small>fn_contar_pedidos_usuario</small></div>
         <div class="kpi"><span>Tu carrera</span><b style="font-size:1.2rem">${UB.esc(yo.carrera || yo.tipo_persona)}</b></div>
         <div class="kpi"><span>Tus roles</span><b style="font-size:1.2rem">${yo.roles.join(', ')}</b></div></div>
       <div class="dos-col"><div class="tarjeta"><h3>Tus últimos pedidos</h3>${
         pedidos.resultados.length
           ? `<ul class="lista-simple">${pedidos.resultados
               .map(
                 (p) =>
                   `<li><span><b>#${p.id_pedido} · ${UB.esc(p.titulo_publicacion)}</b><br><span class="texto-suave">${UB.esc(p.nombre_negocio)} · ${UB.fecha(p.fecha_entrega_publicacion)}</span></span>${UB.estado(p.estado)}</li>`,
               )
               .join('')}</ul>
         <a href="#/mis-pedidos">Ver todos →</a>`
           : '<div class="vacio">Aún no has pedido nada. ¡El catálogo te espera!</div>'
       }</div>
       <div class="tarjeta" style="background:var(--bosque);color:#e3eee8"><h3 style="color:#fff">${esEmprendedor ? UB.esc(yo.negocio.nombre) : '¿Tienes un emprendimiento?'}</h3>
         <p>${esEmprendedor ? 'Gestiona tus productos, publicaciones y pedidos desde el menú “Mi negocio”.' : 'Solicita habilitar tu negocio y empieza a vender en el campus.'}</p>
         <a class="btn btn-claro" href="#/${esEmprendedor ? 'negocio' : 'emprender'}">${esEmprendedor ? 'Ir a mi negocio' : 'Quiero emprender'}</a></div></div>`;
  }

  async function vMisPedidos() {
    vista.innerHTML = cabecera('Mis pedidos', 'Consulta el estado de tus solicitudes y tu código de entrega.');
    tablaGestion({
      cont: vista,
      ruta: '/comprador/pedidos/',
      filtros: `<select class="control" data-filtro="estado"><option value="curso">En curso</option>${ESTADOS_PEDIDO.map((e) => `<option>${e}</option>`).join('')}<option value="">Todos los pedidos</option></select>`,
      columnas: [
        { titulo: 'N.º', valor: (p) => `<b>#${p.id_pedido}</b>` },
        {
          titulo: 'Publicación',
          valor: (p) =>
            `${UB.esc(p.titulo_publicacion)}<br><small class="texto-suave">${UB.esc(p.nombre_negocio)}</small>`,
        },
        {
          titulo: 'Entrega',
          valor: (p) =>
            `${UB.fecha(p.fecha_entrega_publicacion)}<br><small class="texto-suave">📍 ${UB.esc(p.nombre_lugar_entrega)}</small>`,
        },
        { titulo: 'Estado', valor: (p) => UB.estado(p.estado) },
        { titulo: 'Total', clase: 'num', valor: (p) => UB.dinero(p.total) },
      ],
      acciones: (p) => (p.estado === 'Confirmado' ? '<button class="btn btn-sm" data-pin>PIN y QR</button>' : ''),
      alClicFila: (p) => detallePedidoComprador(p.id_pedido),
      vacio: 'No hay pedidos que coincidan. Prueba con «Todos los pedidos».',
    });
    vista.addEventListener('cargado', (e) =>
      e.detail.caja
        .querySelectorAll('[data-pin]')
        .forEach(
          (b) =>
            (b.onclick = () =>
              detallePedidoComprador(e.detail.datos.resultados[b.closest('tr').dataset.i].id_pedido)),
        ),
    );
  }

  function htmlLineas(p) {
    const fase = p.fecha_confirmacion_pedido
      ? 'Confirmado'
      : p.estado === 'Contrapropuesta pendiente'
        ? 'Ofrecido'
        : 'Solicitado';
    const oferta = p.contrapropuesta;
    const ofrecido = oferta?.lineas.reduce((s, l) => s + Math.round(l.precio * 100) * l.autorizada, 0) / 100;
    return `<div class="importes"><span>Solicitado <b>${UB.dinero(p.total_original)}</b></span>${oferta ? `<span>Ofrecido <b>${UB.dinero(ofrecido)}</b></span>` : ''}${p.fecha_confirmacion_pedido ? `<span>Confirmado <b>${UB.dinero(p.total)}</b></span>` : ''}</div>${p.motivo ? `<p>Motivo · ${UB.esc(p.motivo)}</p>` : ''}${oferta?.respuesta ? `<p>Respuesta · ${UB.esc(oferta.respuesta)}</p>` : ''}
    <table class="lineas"><thead><tr><th>Opción</th><th class="num">${p.fecha_confirmacion_pedido ? 'Confirmadas' : 'Solicitadas'}</th><th class="num">Precio</th></tr></thead><tbody>
      ${p.lineas.map((l) => `<tr><td>${UB.esc(l.opcion)}</td><td class="num">${p.fecha_confirmacion_pedido ? l.confirmada || 0 : l.solicitada}</td><td class="num">${UB.dinero(l.precio)}</td></tr>`).join('')}
      </tbody></table><div class="total-linea" style="display:flex;justify-content:space-between"><span>${fase}</span><b class="precio">${UB.dinero(p.total)}</b></div>
      <details class="mas"><summary>Historial del pedido</summary><ul class="linea-tiempo">${p.historial.map((h) => `<li><b>${UB.esc(h.nuevo)}</b><br><small class="texto-suave">${UB.fecha(h.fecha)}</small></li>`).join('')}</ul></details>`;
  }

  async function detallePedidoComprador(id) {
    const p = await UB.api(`/comprador/pedidos/${id}/`);
    const puedeCodigo = p.estado === 'Confirmado';
    const cp = p.contrapropuesta;
    const cpPendiente = p.estado === 'Contrapropuesta pendiente' && cp && cp.estado === 'pendiente';
    const bloqueContra = cpPendiente
      ? `<div class="tarjeta contra"><h3>El emprendedor te propone otras cantidades</h3>
        ${cp.observacion ? `<p class="texto-suave">“${UB.esc(cp.observacion)}”</p>` : ''}
        <p class="texto-suave">Puedes reducir las cantidades o aceptar toda la oferta.</p>
        ${cp.lineas
          .map(
            (
              l,
            ) => `<label class="campo campo-linea"><span>${UB.esc(l.opcion)} · ${UB.dinero(l.precio)} <small>(máx. ${l.autorizada})</small></span>
          <span class="contador"><button type="button" data-ajuste="-1" aria-label="Reducir ${UB.esc(l.opcion)}">−</button><input type="number" min="0" max="${l.autorizada}" value="${l.autorizada}" data-dp="${l.id_detalle_publicacion}"><button type="button" data-ajuste="1" aria-label="Aumentar ${UB.esc(l.opcion)}">+</button></span></label>`,
          )
          .join('')}
        <label class="campo"><span>Mensaje (opcional)</span><input class="control" id="cp-resp" maxlength="300"></label></div>`
      : cp
        ? `<p class="texto-suave">Contrapropuesta ${UB.esc(cp.estado)}${cp.respuesta ? `: “${UB.esc(cp.respuesta)}”` : ''}</p>`
        : '';
    const r = p.resena;
    const bloqueResena =
      p.estado === 'Entregado'
        ? `<div class="tarjeta"><h3>${r ? 'Tu reseña' : '¿Qué tal estuvo?'}</h3>
        <div class="selector-estrellas" role="radiogroup" aria-label="Calificación">${[1, 2, 3, 4, 5]
          .map(
            (n) =>
              `<button type="button" role="radio" aria-checked="${r && r.calificacion === n}" data-est="${n}" class="${r && n <= r.calificacion ? 'on' : ''}" aria-label="${n} estrella(s)">★</button>`,
          )
          .join('')}</div>
        <label class="campo"><span>Comentario</span><textarea id="res-com" maxlength="500">${UB.esc(r?.comentario || '')}</textarea></label>
        <button class="btn btn-accion btn-sm" id="res-guardar">${r ? 'Actualizar reseña' : 'Publicar reseña'}</button></div>`
        : '';
    let pieC = '<button class="btn" data-cerrar>Cerrar</button>';
    if (puedeCodigo)
      pieC =
        '<button class="btn btn-borde" id="cancelar">Solicitar cancelación</button><button class="btn btn-accion" id="ver-codigo">Ver PIN y QR</button>';
    else if (p.estado === 'Pendiente')
      pieC =
        '<button class="btn" data-cerrar>Cerrar</button><button class="btn btn-borde" id="cancelar">Cancelar pedido</button>';
    else if (cpPendiente)
      pieC =
        '<button class="btn btn-fantasma" id="cp-rechazar">Rechazar</button><button class="btn btn-accion" id="cp-aceptar">Aceptar contrapropuesta</button>';
    const { el } = UB.cajon({
      titulo: `Pedido #${p.id_pedido}`,
      html: `<p>${UB.estado(p.estado)} · ${UB.esc(p.nombre_negocio)}</p><p><b>${UB.esc(p.titulo_publicacion)}</b><br>
        📍 ${UB.esc(p.nombre_lugar_entrega)} · 🕒 ${UB.fecha(p.fecha_entrega_publicacion)}</p>
        ${puedeCodigo ? `<div class="banner verde"><span>Muestra el PIN o el QR al retirar tu pedido. Generar uno nuevo invalida el anterior.</span></div>` : ''}
        ${contacto(p)}${p.indicaciones ? `<p>${UB.esc(p.indicaciones)}</p>` : ''}${p.observacion_pedido ? `<p>Tu nota · ${UB.esc(p.observacion_pedido)}</p>` : ''}
        <div id="caja-pin"></div>${bloqueContra}${bloqueResena}
        ${htmlLineas(p)}
        <div class="acciones-carta">${p.disponible ? `<a class="btn btn-sm btn-borde" id="repetir" href="catalogo.html?ver=${Number(p.disponible)}">Volver a pedir</a>` : `<a class="btn btn-sm btn-borde" href="catalogo.html?categoria=${Number(p.categoria) || ''}">Ver productos similares</a>`}
        <a class="btn btn-sm btn-fantasma" href="catalogo.html?negocio=${Number(p.id_negocio)}">Ver tienda</a></div>`,
      pie: pieC,
    });
    if (puedeCodigo) {
      const pintarCodigo = (r) => {
        $('#caja-pin', el).innerHTML =
          `<div class="credencial"><h3>Tu código de entrega</h3><p>Muéstralo al vendedor al recibir tu pedido.</p><div class="pin">${UB.esc(r.pin)}</div><div class="qr-caja">${UniQR.svg(r.qr, 200)}</div><small>Válido hasta ${UB.fecha(r.vence || p.fecha_limite_retiro_publicacion)} · El código no confirma el pago.</small><br><button class="btn btn-borde btn-sm" id="regenerar">Regenerar PIN y QR</button></div>`;
        $('#regenerar', el).onclick = () => {
          if (confirm('¿Regenerar el código? El anterior dejará de funcionar.'))
            ejecutar(() => UB.api(`/comprador/pedidos/${id}/codigo-entrega/`, { metodo: 'POST' }), pintarCodigo);
        };
      };
      const mostrar = async () => {
        try {
          pintarCodigo(await UB.api(`/comprador/pedidos/${id}/codigo-entrega/`));
        } catch (e) {
          $('#caja-pin', el).textContent = e.message;
        }
      };
      $('#ver-codigo', el).onclick = mostrar;
      mostrar();
    }
    if (cpPendiente) calcularOferta(el, cp.lineas);
    let calif = r?.calificacion || 0;
    el.querySelectorAll('[data-est]').forEach(
      (b) =>
        (b.onclick = () => {
          calif = Number(b.dataset.est);
          el.querySelectorAll('[data-est]').forEach((x) => {
            x.classList.toggle('on', Number(x.dataset.est) <= calif);
            x.setAttribute('aria-checked', Number(x.dataset.est) === calif);
          });
        }),
    );
    $('#res-guardar', el)?.addEventListener('click', () => {
      if (!calif) {
        UB.aviso('Elige de 1 a 5 estrellas.', 'mal');
        return;
      }
      ejecutar(() =>
        UB.api(`/comprador/pedidos/${id}/resena/`, {
          metodo: 'POST',
          datos: { calificacion: calif, comentario: $('#res-com', el).value },
        }),
      );
    });
    $('#cp-aceptar', el)?.addEventListener('click', () => {
      const cantidades = {};
      el.querySelectorAll('[data-dp]').forEach((i) => {
        if (Number(i.value) > 0) cantidades[i.dataset.dp] = Number(i.value);
      });
      ejecutar(
        () =>
          UB.api(`/comprador/pedidos/${id}/contrapropuesta/`, {
            metodo: 'POST',
            datos: { aceptar: true, cantidades, respuesta: $('#cp-resp', el).value },
          }),
        async (res) => {
          await navegar();
          await detallePedidoComprador(id);
        },
      );
    });
    $('#cp-rechazar', el)?.addEventListener('click', () =>
      ejecutar(
        () =>
          UB.api(`/comprador/pedidos/${id}/contrapropuesta/`, {
            metodo: 'POST',
            datos: { aceptar: false, respuesta: $('#cp-resp', el).value },
          }),
        async () => {
          await navegar();
          detallePedidoComprador(id);
        },
      ),
    );
    $('#cancelar', el)?.addEventListener('click', () =>
      motivo(
        puedeCodigo ? 'Solicitar cancelación' : 'Cancelar pedido',
        '/comprador/pedidos/' + id + '/cancelar/',
        () => detallePedidoComprador(id),
        navegar,
      ),
    );
  }

  async function vEmprender() {
    const datos = await UB.api('/auth/yo/');
    Object.assign(yo, datos);
    if (yo.negocio) {
      const devuelta = await UB.api('/comprador/solicitud-observada/');
      if (devuelta) {
        const n = devuelta.negocio;
        vista.innerHTML =
          cabecera('Corregir solicitud', 'Administración devolvió la solicitud con observaciones.') +
          `<div class="tarjeta"><p><b>Observación</b> · ${UB.esc(devuelta.observacion_solicitud_negocio)}</p><form id="corregir"><label class="campo">Nombre<input name="nombre_negocio" required value="${UB.esc(n.nombre_negocio)}"></label><label class="campo">Descripción<textarea name="descripcion_negocio" required>${UB.esc(n.descripcion_negocio)}</textarea></label><label class="campo">Teléfono<input name="telefono_negocio" required value="${UB.esc(n.telefono_negocio)}"></label><button class="btn">Reenviar solicitud</button></form></div>`;
        $('#corregir').onsubmit = async (e) => {
          e.preventDefault();
          await ejecutar(
            () =>
              UB.api('/comprador/solicitud-observada/', {
                metodo: 'POST',
                datos: Object.fromEntries(new FormData(e.target)),
              }),
            () => vEmprender(),
          );
        };
        return;
      }
      vista.innerHTML =
        cabecera(UB.esc(yo.negocio.nombre), 'Estado de tu emprendimiento en UniBite.') +
        `<div class="tarjeta"><p>Estado actual: ${UB.estado(yo.negocio.estado)}</p><p class="texto-suave">${
          yo.negocio.estado === 'Pendiente'
            ? 'La administración está revisando tu solicitud. Te avisaremos en tus notificaciones.'
            : yo.negocio.estado === 'Aprobado'
              ? 'Tu negocio está activo. Usa el menú “Mi negocio”.'
              : 'Revisa tus notificaciones para conocer el motivo.'
        }</p></div>`;
      return;
    }
    const paso1 = yo.correo_verificado,
      paso2 = yo.correo_institucional_verificado && yo.tiene_cedula;
    vista.innerHTML =
      cabecera('Quiero emprender', 'Confirma tus datos de contacto y envía tu solicitud para revisión.') +
      `<div class="pasos-emprender">
        <div class="paso-emp ${paso1 ? 'hecho' : 'actual'}"><h3>1. Correo principal</h3><p>${UB.esc(yo.correo)}</p><p>${paso1 ? '✅ Listo.' : `<a class="btn btn-sm" href="acceso.html">Verificar ${UB.esc(yo.correo)}</a>`}</p></div>
        <div class="paso-emp ${paso2 ? 'hecho' : paso1 ? 'actual' : ''}"><h3>2. Cédula y correo institucional</h3>
          ${
            paso2
              ? `<p>${UB.esc(yo.correo_institucional)} · Verificado</p>`
              : `<form id="f-inst" class="fila-campos">
            ${yo.tiene_cedula ? '' : '<label class="campo"><span>Cédula</span><input name="cedula" pattern="[0-9]{10}" maxlength="10" required></label>'}
            <label class="campo"><span>Correo institucional</span><input type="email" name="correo_institucional" value="${UB.esc(yo.correo_institucional || '')}" required></label>
            <div class="campo" style="align-self:end"><button class="btn">Enviar código</button></div></form>
            <form id="f-cod-inst" class="fila-campos" ${yo.correo_institucional ? '' : 'hidden'}><label class="campo"><span>Código de prueba · 123456</span><input name="codigo" maxlength="6" inputmode="numeric" required></label>
            <div class="campo" style="align-self:end"><button class="btn btn-accion">Verificar</button></div></form>`
          }</div>
        <div class="paso-emp ${paso1 && paso2 ? 'actual' : ''}"><h3>3. Datos de tu negocio</h3>
          ${
            paso1 && paso2
              ? `<form id="f-neg"><label class="campo"><span>Nombre del negocio</span><input name="nombre_negocio" maxlength="100" required></label>
            <label class="campo"><span>Descripción</span><textarea name="descripcion_negocio" required placeholder="¿Qué vendes? ¿Qué te hace especial?"></textarea></label>
            <label class="campo"><span>Teléfono del negocio</span><input name="telefono_negocio" maxlength="20" required></label>
            <div class="campo"><span>Modalidades de pago</span><div id="modalidades"></div></div>
            <button class="btn btn-accion">Enviar solicitud</button></form>`
              : '<p class="texto-suave">Completa los pasos anteriores.</p>'
          }</div></div>`;
    $('#f-inst')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!e.target.reportValidity()) return;
      await ejecutar(
        () =>
          UB.api('/auth/correo-institucional/', {
            metodo: 'POST',
            datos: Object.fromEntries(new FormData(e.target)),
          }),
        () => {
          $('#f-cod-inst').hidden = false;
        },
      );
    });
    $('#f-cod-inst')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      await ejecutar(
        () =>
          UB.api('/auth/verificar-correo/', {
            metodo: 'POST',
            datos: { codigo: new FormData(e.target).get('codigo'), tipo: 'institucional' },
          }),
        () => vEmprender(),
      );
    });
    if ($('#f-neg')) {
      const mods = await UB.api('/comprador/modalidades-pago/');
      $('#modalidades').innerHTML = mods
        .map(
          (m) =>
            `<label class="casilla"><input type="checkbox" name="mp" value="${m.id_modalidad_pago}" checked> ${UB.esc(m.nombre_modalidad_pago)}</label>`,
        )
        .join('');
      $('#f-neg').onsubmit = async (e) => {
        e.preventDefault();
        if (!e.target.reportValidity()) return;
        const d = Object.fromEntries(new FormData(e.target));
        d.modalidades_pago = [...e.target.querySelectorAll('[name=mp]:checked')].map((c) => c.value);
        await ejecutar(
          () => UB.api('/comprador/solicitud-negocio/', { metodo: 'POST', datos: d }),
          () => vEmprender(),
        );
      };
    }
  }

  /* ================= EMPRENDEDOR ================= */
  async function vNegocio() {
    const r = await UB.api('/emprendedor/resumen/');
    vista.innerHTML =
      cabecera(
        UB.esc(r.negocio.nombre_negocio),
        'Resumen de tu emprendimiento, calculado por las funciones de PostgreSQL.',
        '<a class="btn btn-accion" href="#/publicaciones">Nueva publicación</a>',
      ) +
      `<div class="kpis">
        <div class="kpi"><span>Ventas entregadas</span><b>${UB.dinero(r.ventas_entregadas)}</b><small>fn_calcular_ventas_emprendedor</small></div>
        <div class="kpi"><span>Pedidos por resolver</span><b>${r.pedidos_pendientes}</b></div>
        <div class="kpi"><span>Publicaciones abiertas</span><b>${r.publicaciones_activas}</b><small>fn_contar_publicaciones_activas</small></div>
        <div class="kpi"><span>Por entregar</span><b>${r.pedidos_confirmados}</b></div></div>
      <div class="dos-col"><div class="tarjeta"><h3>Pedidos que vencen pronto</h3>${
        r.proximos.length
          ? `<ul class="lista-simple">${r.proximos
              .map(
                (p) =>
                  `<li><span><b>#${p.id_pedido}</b> · ${UB.esc(p.titulo_publicacion)}<br><small class="texto-suave">resolver ${UB.relativo(p.fecha_limite_resolucion_publicacion)}</small></span>
        <span>${UB.dinero(p.total_solicitado)} <a class="btn btn-sm" href="#/pedidos">Atender</a></span></li>`,
              )
              .join('')}</ul>`
          : '<div class="vacio">No tienes pedidos pendientes. 🎉</div>'
      }</div>
      <div class="tarjeta"><h3>Tu negocio</h3><p>${UB.esc(r.negocio.descripcion_negocio)}</p><p>📞 ${UB.esc(r.negocio.telefono_negocio)}</p><p>${UB.estado(r.negocio.estado)} · ${r.productos} producto(s) activo(s)</p></div></div>`;
  }

  let opciones;
  const cargarOpciones = async () => (opciones ??= await UB.api('/emprendedor/opciones/'));

  function pasos(caja, grupos) {
    const { el, f } = caja,
      pie = el.querySelector('.cajon-pie'),
      guardar = pie.querySelector('.btn-accion');
    const nodos = [...f.children].filter((n) => n.id !== 'f-error');
    const pasos = grupos.map(([titulo, inicio, fin]) => {
      const seccion = document.createElement('section');
      seccion.className = 'form-paso';
      seccion.append(...nodos.slice(inicio, fin));
      f.insertBefore(seccion, f.querySelector('#f-error'));
      return { titulo, seccion };
    });
    f.insertAdjacentHTML('afterbegin', '<div class="avance"></div>');
    guardar.insertAdjacentHTML(
      'beforebegin',
      '<button type="button" class="btn btn-borde" id="prev">Atrás</button><button type="button" class="btn btn-accion" id="next">Siguiente →</button>',
    );
    let i = 0;
    function pintar() {
      $('.avance', f).innerHTML = pasos
        .map((x, j) => `<span class="${j === i ? 'actual' : ''}">${j + 1}. ${x.titulo}</span>`)
        .join('');
      pasos.forEach((x, j) => (x.seccion.hidden = j !== i));
      $('#prev', el).hidden = i === 0;
      $('#next', el).hidden = i === pasos.length - 1;
      guardar.hidden = i !== pasos.length - 1;
      $('.cajon-cuerpo', el).scrollTop = 0;
      $('#f-error', f).textContent = '';
    }
    $('#prev', el).onclick = () => {
      i--;
      pintar();
    };
    $('#next', el).onclick = () => {
      for (const campo of pasos[i].seccion.querySelectorAll('input,textarea,select'))
        if (!campo.reportValidity()) return;
      if (i === 0 && $('#pvars [name=var]', f) && !$('#pvars [name=var]:checked', f)) {
        $('#f-error', f).textContent = 'Elige al menos una opción.';
        return;
      }

      if (pasos[i].titulo === 'Alimentos') {
        const campos = [
          ['ingredientes_producto', 'ingredientes'],
          ['alergenos_producto', 'alérgenos'],
          ['conservacion_producto', 'conservación'],
        ];
        const faltantes = campos.filter(
          ([nombre]) => !f.elements[nombre].value.trim()
        );

        if (faltantes.length) {
          const dialogo = document.createElement('dialog');
          dialogo.className = 'dialogo-alimentos';
          dialogo.setAttribute('aria-labelledby', 'titulo-alimentos');

          dialogo.innerHTML = `
            <h2 id="titulo-alimentos">Información pendiente</h2>
            <p id="mensaje-alimentos"></p>
            <div class="acciones-alimentos">
              <button type="button" class="btn btn-borde" data-completar>
                Completar datos
              </button>
              <button type="button" class="btn btn-accion" data-continuar>
                Continuar
              </button>
            </div>
          `;

          dialogo.querySelector('#mensaje-alimentos').textContent =
            `No añadiste: ${faltantes.map(([, etiqueta]) => etiqueta).join(', ')}. ¿Deseas continuar?`;

          dialogo.querySelector('[data-completar]').onclick = () => {
            dialogo.close('completar');
          };

          dialogo.querySelector('[data-continuar]').onclick = () => {
            dialogo.close('continuar');
          };

          dialogo.addEventListener('close', () => {
            const continuar = dialogo.returnValue === 'continuar';
            dialogo.remove();

            if (continuar) {
              i++;
              pintar();
            } else {
              f.elements[faltantes[0][0]].focus();
            }
          }, { once: true });

          document.body.appendChild(dialogo);
          dialogo.showModal();
          dialogo.querySelector('[data-completar]').focus();
          return;
        }
      }

      i++;
      pintar();
    };
    f.addEventListener(
      'submit',
      (e) => {
        if (i < pasos.length - 1) {
          e.preventDefault();
          e.stopImmediatePropagation();
          $('#next', el).click();
        }
      },
      true,
    );
    pintar();
  }

  async function listaCompleta(ruta) {
    const filas = [];
    let pagina = 1;
    while (true) {
      const d = await UB.api(ruta + (ruta.includes('?') ? '&' : '?') + 'tam=50&pagina=' + pagina);
      filas.push(...d.resultados);
      if (pagina >= d.paginas) return filas;
      pagina++;
    }
  }
  async function vProductos(filtro = 'Activos') {
    await cargarOpciones();
    const productos = await listaCompleta('/emprendedor/productos/');
    const estado = (p) => (p.archivado ? 'Archivados' : p.estado_producto ? 'Activos' : 'Inactivos');
    vista.innerHTML =
      cabecera(
        'Mis productos',
        'Crea una publicación a partir de tu catálogo. Cada fecha conserva su propio cupo y sus pedidos.',
        '<button class="btn btn-accion" id="nuevo">+ Nuevo producto</button>',
      ) +
      `<div class="herramientas"><input type="search" class="control" placeholder="Buscar producto o categoría" id="buscar-carta"><div class="ub-tabs"></div></div><div class="rejilla" id="carta"></div>`;
    const recargar = () => vProductos(filtro);
    function pintar() {
      const q = $('#buscar-carta').value.trim().toLowerCase();
      const coincide = (p) => [p.nombre_producto, p.nombre_categoria].join(' ').toLowerCase().includes(q);
      const lista = (t) => productos.filter((p) => coincide(p) && (t === 'Todos' || estado(p) === t));
      $('.ub-tabs', vista).innerHTML = ['Activos', 'Inactivos', 'Archivados', 'Todos']
        .map(
          (t) =>
            `<button class="chip ${filtro === t ? 'activo' : ''}" data-grupo="${t}">${t} · ${lista(t).length}</button>`,
        )
        .join('');
      vista.querySelectorAll('[data-grupo]').forEach(
        (b) =>
          (b.onclick = () => {
            filtro = b.dataset.grupo;
            pintar();
          }),
      );
      $('#carta').innerHTML =
        lista(filtro)
          .map(
            (
              p,
            ) => `<article class="comanda propia" data-p="${p.id_producto}"><div class="comanda-foto">${UB.foto(p.imagen, p.nombre_categoria, p.nombre_producto)}</div>
        <div class="comanda-cuerpo"><span class="comanda-negocio">${UB.esc(p.nombre_categoria)} · ${p.archivado ? 'Archivado' : p.estado_producto ? 'Activo' : 'Inactivo'}</span>
        <h3>${UB.esc(p.nombre_producto)}</h3><small>${UB.dinero(p.precio_producto)} · ${p.variantes > 1 ? p.variantes + ' opciones' : '1 opción'} · ${p.unidades_vendidas} ud. vendidas</small>
        <div class="acciones-carta">${p.estado_producto ? '<button class="btn btn-sm" data-a="publicar">Nueva publicación</button>' : ''}
        <button class="btn btn-borde btn-sm" data-a="editar">Editar</button>
        <button class="btn btn-fantasma btn-sm" data-a="estado">${p.estado_producto ? 'Desactivar' : 'Activar'}</button>
        ${!p.archivado ? '<button class="btn btn-fantasma btn-sm" data-a="archivo">Archivar</button>' : '<button class="btn btn-fantasma btn-sm" data-a="eliminar">Eliminar</button>'}</div></div></article>`,
          )
          .join('') || '<p class="vacio">No hay productos en esta sección.</p>';
    }
    $('#buscar-carta').oninput = pintar;
    pintar();
    $('#nuevo').onclick = () => formProducto(null, () => vProductos('Activos'));
    $('#carta').onclick = (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (!a) return;
      const id = +e.target.closest('[data-p]').dataset.p,
        p = productos.find((x) => x.id_producto === id);
      if (a === 'publicar')
        return formPublicacion(() => {
          location.hash = '/publicaciones';
        }, id);
      if (a === 'editar') return formProducto(id, recargar);
      if (a === 'eliminar')
        return confirmar({
          titulo: 'Eliminar producto',
          texto: 'Solo se puede eliminar si nunca se publicó.',
          alAceptar: async () => {
            const r = await UB.api('/emprendedor/productos/' + id + '/eliminar/', { metodo: 'DELETE' });
            recargar();
            return r;
          },
        });
      const activo = a === 'estado' && !p.estado_producto;
      const cambiar = async () => {
        const r = await UB.api('/emprendedor/productos/' + id + '/estado/', {
          metodo: 'POST',
          datos: { activo, archivar: a === 'archivo' },
        });
        recargar();
        return a === 'archivo' ? { mensaje: 'Producto archivado.' } : r;
      };
      if (!activo)
        return confirmar({
          titulo: a === 'archivo' ? 'Archivar producto' : 'Desactivar producto',
          texto: 'Se ocultarán las ofertas de ' + UB.esc(p.nombre_producto) + '. Se conservará el historial.',
          textoBoton: 'Continuar',
          alAceptar: cambiar,
        });
      ejecutar(cambiar);
    };
  }
  async function vCasos() {
    const lista = await UB.api('/admin/casos/');
    vista.innerHTML =
      cabecera(
        'Reportes de publicaciones',
        'Revisa el motivo, responde al comprador y decide si debes avisar a la tienda.',
      ) +
      `<div class="ub-tabs"><button class="chip activo" id="abiertos">Pendientes</button><button class="chip" id="resueltos">Resueltos</button></div><div id="casos"></div>`;
    const filtros = document.createElement('div');
    filtros.className = 'herramientas';
    filtros.innerHTML = `<label class="campo">Negocio<select class="control" id="caso-negocio"><option value="">Todos</option>${[...new Map(lista.map((x) => [x.id_negocio, x.negocio])).entries()].map(([id, n]) => `<option value="${id}">${UB.esc(n)}</option>`).join('')}</select></label><label class="campo">Categoría<select class="control" id="caso-categoria"><option value="">Todas</option>${[...new Map(lista.map((x) => [x.id_categoria, x.categoria])).entries()].map(([id, n]) => `<option value="${id}">${UB.esc(n)}</option>`).join('')}</select></label>`;
    $('#casos').before(filtros);
    let actual = false;
    filtros.onchange = () => pintar(actual);
    function pintar(hechos) {
      actual = hechos;
      $('#abiertos').classList.toggle('activo', !hechos);
      $('#resueltos').classList.toggle('activo', hechos);
      $('#casos').innerHTML =
        lista
          .filter(
            (x) =>
              !!x.resuelto === hechos &&
              (!$('#caso-negocio').value || String(x.id_negocio) === $('#caso-negocio').value) &&
              (!$('#caso-categoria').value || String(x.id_categoria) === $('#caso-categoria').value),
          )
          .map(
            (x) =>
              `<article class="tarjeta"><small>Reporte #${x.id} · ${UB.fecha(x.fecha)} · ${UB.esc(x.autor)}</small><h3>${UB.esc(x.producto)} · ${UB.esc(x.negocio)}</h3><p>${UB.esc(x.categoria)} · ${UB.esc(x.titulo)}</p><a href="catalogo.html?ver=${x.pub}">Ver publicación</a><p>${UB.esc(x.motivo)}</p>${x.resuelto ? '<b>Respuesta</b> ' + UB.esc(x.resuelto) : `<button class="btn btn-sm" data-caso="${x.id}">Resolver</button>`}</article>`,
          )
          .join('') || '<p class="vacio">Sin reportes en esta sección.</p>';
      vista.querySelectorAll('[data-caso]').forEach(
        (b) =>
          (b.onclick = () =>
            formularioCajon({
              titulo: 'Resolver reporte #' + b.dataset.caso,
              campos:
                '<label class="campo"><span>Respuesta para quien reportó</span><textarea name="texto" required maxlength="500"></textarea></label><label class="casilla"><input type="checkbox" name="avisar"> Compartir también esta respuesta con la tienda</label>',
              textoBoton: 'Resolver',
              alGuardar: async (f) => {
                const r = await UB.api('/admin/casos/', {
                  metodo: 'POST',
                  datos: { caso: b.dataset.caso, texto: f.texto.value, avisar: f.avisar.checked },
                });
                UB.aviso(r.mensaje);
                vCasos();
              },
            })),
      );
    }
    $('#abiertos').onclick = () => pintar(false);
    $('#resueltos').onclick = () => pintar(true);
    pintar(false);
  }
  function contacto(p) {
    if (!['Pendiente', 'Contrapropuesta pendiente', 'Confirmado', 'Cancelación solicitada'].includes(p.estado))
      return '';
    let tel = String(p.contacto || '').replace(/\D/g, '');
    if (tel.startsWith('0')) tel = '593' + tel.slice(1);
    if (!tel) return '<small>Sin teléfono de contacto.</small>';
    const msg = 'Hola, quisiera coordinar el pedido #' + p.id_pedido + ' de ' + p.titulo_publicacion;
    return `<a class="btn btn-borde btn-sm" target="_blank" rel="noopener noreferrer" href="https://wa.me/${tel}?text=${encodeURIComponent(msg)}">WhatsApp ↗</a> <small>${UB.esc(p.contacto)}${String(p.contacto).startsWith('000') ? ' · Número ficticio' : ''}</small>`;
  }
  function calcularOferta(el, lineas) {
    const inputs = [...el.querySelectorAll('[data-dp]')];
    if (!inputs.length) return;
    const salida = document.createElement('p');
    salida.className = 'suma';
    salida.setAttribute('aria-live', 'polite');
    inputs.at(-1).closest('label').after(salida);
    function calcular() {
      const centavos = inputs.reduce(
        (s, i) =>
          s +
          Math.round(lineas.find((l) => l.id_detalle_publicacion === +i.dataset.dp).precio * 100) *
            Number(i.value),
        0,
      );
      const ok = inputs.every((i) => i.value !== '' && i.checkValidity()) && centavos > 0;
      salida.textContent = ok
        ? 'Total de la oferta · ' + UB.dinero(centavos / 100)
        : 'Revisa las cantidades. Elige al menos una unidad sin superar el máximo.';
      el.querySelector('#cp-aceptar,.cajon-pie .btn-accion').disabled = !ok;
    }
    inputs.forEach((i) => (i.oninput = calcular));
    el.querySelectorAll('[data-ajuste]').forEach(
      (b) =>
        (b.onclick = () => {
          const i = b.parentElement.querySelector('input');
          i.value = Math.max(0, Math.min(Number(i.max), Number(i.value || 0) + Number(b.dataset.ajuste)));
          i.dispatchEvent(new Event('input', { bubbles: true }));
        }),
    );
    calcular();
  }
  function motivo(titulo, ruta, regresar, hecho) {
    const { el } = formularioCajon({
      titulo,
      campos:
        '<label class="campo"><span>Motivo (opcional)</span><textarea name="motivo" maxlength="500"></textarea></label>',
      textoBoton: titulo,
      alGuardar: async (f) => {
        const r = await UB.api(ruta, { metodo: 'POST', datos: { motivo: f.motivo.value } });
        UB.aviso(r.mensaje);
        hecho();
      },
    });
    volver(el, regresar);
  }
  function volver(el, fn) {
    const boton = document.createElement('button');
    boton.className = 'btn btn-borde';
    boton.textContent = '← Volver';
    boton.onclick = fn;
    el.querySelector('.cajon-pie [data-cerrar]').replaceWith(boton);
  }

  async function crearProducto(recargar) {
    const caja = formularioCajon({
      titulo: 'Nuevo producto',
      textoBoton: 'Crear producto',
      campos: `
      <label class="campo"><span>Nombre</span><input name="nombre_producto" maxlength="100" required></label>
      <label class="campo"><span>Descripción</span><textarea name="descripcion_producto" required></textarea></label>
      <div class="fila-campos"><label class="campo"><span>Precio base ($)</span><input name="precio_producto" type="number" step="0.01" min="0.01" required></label><label class="campo"><span>Categoría</span><select name="id_categoria">${opciones.categorias.map((c) => `<option value="${c.id_categoria}">${UB.esc(c.nombre_categoria)}</option>`).join('')}</select></label><label class="campo"><span>Se vende por</span><select name="unidad"><option value="unidad">Unidad</option><option value="porción">Porción</option><option value="vaso">Vaso</option><option value="paquete">Paquete</option></select></label></div>
      <section><h3>Variedades opcionales</h3><p>Agrega sabores u opciones. Si dejas el precio vacío se usará el precio base.</p><div id="variantes-nuevas"></div><button type="button" class="btn btn-borde btn-sm" id="agregar-nueva">+ Agregar variedad</button></section>
      <section><h3>Información alimentaria opcional</h3><label class="campo"><span>Ingredientes</span><textarea name="ingredientes" maxlength="500"></textarea></label><label class="campo"><span>Alérgenos</span><input name="alergenos" maxlength="500"></label><label class="campo"><span>Conservación</span><input name="conservacion" maxlength="500"></label></section>
      <section><label class="campo"><span>Foto principal</span><input type="file" name="imagen" accept="image/jpeg,image/png,image/webp"><small>JPG, PNG o WEBP de hasta 3 MB.</small></label><label class="campo"><span>Fotos adicionales (hasta 3)</span><input type="file" name="fotos_adicionales" accept="image/jpeg,image/png,image/webp" multiple></label><p>La disponibilidad, fecha y punto de entrega se configuran al crear una publicación.</p></section>`,
      alGuardar: async (f) => {
        const fd = new FormData(f);
        const variedades = [...f.querySelectorAll('[data-var-nueva]')].map((row) => ({
          nombre: row.querySelector('[data-nombre]').value.trim(),
          precio: row.querySelector('[data-precio]').value,
        }));
        if (variedades.some((v) => !v.nombre)) throw Error('Completa el nombre de cada variedad o elimínala.');
        fd.set('variantes', JSON.stringify(variedades));
        const r = await UB.api('/emprendedor/productos/', { metodo: 'POST', formulario: fd });
        UB.aviso(r.mensaje);
        recargar();
      },
    });
    pasos(caja, [
      ['Producto', 0, 3],
      ['Variedades', 3, 4],
      ['Alimentos', 4, 5],
      ['Foto', 5],
    ]);
    $('#agregar-nueva', caja.el).onclick = () => {
      $('#variantes-nuevas', caja.el).insertAdjacentHTML(
        'beforeend',
        `<div class="fila-campos" data-var-nueva><label class="campo"><span>Nombre</span><input data-nombre maxlength="100" placeholder="Ej. Chocolate"></label><label class="campo"><span>Precio propio ($)</span><input data-precio type="number" min="0.01" step="0.01" placeholder="Precio base"></label><button type="button" class="btn btn-fantasma" data-quitar-var>Quitar</button></div>`,
      );
    };
    $('#variantes-nuevas', caja.el).onclick = (e) =>
      e.target.closest('[data-quitar-var]')?.closest('[data-var-nueva]').remove();
  }

  async function formProducto(id, recargar) {
    if (!id) return crearProducto(recargar);
    const p = id ? await UB.api(`/emprendedor/productos/${id}/`) : {};
    const caja = formularioCajon({
      titulo: id ? 'Modificar producto' : 'Nuevo producto',
      campos: `<label class="campo"><span>Nombre</span><input name="nombre_producto" maxlength="100" required value="${UB.esc(p.nombre_producto || '')}"></label>
        <label class="campo"><span>Descripción</span><textarea name="descripcion_producto" required>${UB.esc(p.descripcion_producto || '')}</textarea></label>
        <div class="fila-campos"><label class="campo"><span>Precio base ($)</span><input name="precio_producto" type="number" step="0.01" min="0.01" required value="${p.precio_producto ?? ''}"></label>
        <label class="campo"><span>Categoría</span><select name="id_categoria" required>${opciones.categorias.map((c) => `<option value="${c.id_categoria}" ${c.id_categoria === p.id_categoria ? 'selected' : ''}>${UB.esc(c.nombre_categoria)}</option>`).join('')}</select></label></div>
        <section><label class="campo"><span>Se vende por</span><select name="unidad">${['unidad', 'porción', 'vaso', 'paquete'].map((x) => `<option ${x === p.unidad ? 'selected' : ''}>${x}</option>`).join('')}</select></label><label class="campo"><span>Ingredientes</span><textarea name="ingredientes">${UB.esc(p.ingredientes || '')}</textarea></label><label class="campo"><span>Alérgenos</span><input name="alergenos" value="${UB.esc(p.alergenos || '')}"></label><label class="campo"><span>Conservación</span><input name="conservacion" value="${UB.esc(p.conservacion || '')}"></label></section>
        <label class="campo"><span>Foto del producto</span><input type="file" name="imagen" accept="image/jpeg,image/png,image/webp"><small>JPG, PNG o WEBP de hasta 3 MB. Usa fotos reales de tu negocio.</small><span>Fotos adicionales (hasta 3)</span><input type="file" name="fotos_adicionales" accept="image/jpeg,image/png,image/webp" multiple></label>
        ${
          id
            ? `<h3 style="margin-top:1.2rem">Opciones / variantes</h3><ul class="lista-simple">${
                p.lista_variantes
                  .map(
                    (v) => `<li data-var="${v.id_variante_producto}">
            <span>${UB.esc(v.nombre_variante_producto)} ${v.estado_variante_producto ? '' : '<span class="estado mal">Inactiva</span>'}</span>
            <span class="fila-acciones"><b>${UB.dinero(v.precio_variante_producto)}</b>
            <button type="button" class="btn btn-fantasma btn-sm" data-var-editar>Editar</button>
            <button type="button" class="btn btn-fantasma btn-sm peligro" data-var-eliminar title="Eliminar">🗑</button></span></li>`,
                  )
                  .join('') || '<li class="texto-suave">Sin variantes: se vende a precio base.</li>'
              }</ul>
          <div class="fila-campos" id="nueva-var"><label class="campo"><span>Nueva opción</span><input id="var-nombre" placeholder="Ej.: Queso"></label>
          <label class="campo"><span>Precio</span><input id="var-precio" type="number" step="0.01" min="0.01"></label>
          <div class="campo" style="align-self:end"><button type="button" class="btn btn-borde" id="agregar-var">Agregar</button></div></div>`
            : ''
        }`,
      alGuardar: async (f) => {
        const r = await UB.api(id ? `/emprendedor/productos/${id}/` : '/emprendedor/productos/', {
          metodo: id ? 'PUT' : 'POST',
          formulario: new FormData(f),
        });
        UB.aviso(r.mensaje);
        recargar();
      },
    });
    const { el } = caja;
    pasos(
      caja,
      id
        ? [
            ['Producto', 0, 3],
            ['Alimentos', 3, 4],
            ['Foto', 4, 5],
            ['Opciones', 5],
          ]
        : [
            ['Producto', 0, 3],
            ['Foto', 3],
          ],
    );
    el.querySelectorAll('[data-var]').forEach((li) => {
      const v = p.lista_variantes.find((x) => String(x.id_variante_producto) === li.dataset.var);
      li.querySelector('[data-var-editar]').onclick = () =>
        formularioCajon({
          titulo: 'Editar opción',
          campos: `<label class="campo"><span>Nombre</span><input name="nombre" required maxlength="100" value="${UB.esc(v.nombre_variante_producto)}"></label>
          <label class="campo"><span>Descripción</span><input name="descripcion" maxlength="255" value="${UB.esc(v.descripcion_variante_producto || '')}"></label>
          <label class="campo"><span>Precio ($)</span><input name="precio" type="number" step="0.01" min="0.01" required value="${v.precio_variante_producto}"></label>
          <label class="casilla"><input type="checkbox" name="activo" ${v.estado_variante_producto ? 'checked' : ''}> Opción activa</label>`,
          alGuardar: async (f) => {
            const r = await UB.api(`/emprendedor/variantes/${v.id_variante_producto}/`, {
              metodo: 'PUT',
              datos: {
                nombre: f.nombre.value,
                descripcion: f.descripcion.value,
                precio: f.precio.value,
                activo: f.activo.checked,
              },
            });
            UB.aviso(r.mensaje);
            recargar();
            setTimeout(() => formProducto(id, recargar), 350);
          },
        });
      li.querySelector('[data-var-eliminar]').onclick = () =>
        confirmar({
          titulo: 'Eliminar opción',
          texto: `Se eliminará la opción <b>${UB.esc(v.nombre_variante_producto)}</b>.`,
          alAceptar: async () => {
            const r = await UB.api(`/emprendedor/variantes/${v.id_variante_producto}/`, { metodo: 'DELETE' });
            recargar();
            setTimeout(() => formProducto(id, recargar), 350);
            return r;
          },
        });
    });
    $('#agregar-var', el)?.addEventListener('click', () =>
      ejecutar(
        () =>
          UB.api(`/emprendedor/productos/${id}/variantes/`, {
            metodo: 'POST',
            datos: { nombre: $('#var-nombre', el).value, precio: $('#var-precio', el).value },
          }),
        () => {
          formProducto(id, recargar);
          recargar();
        },
      ),
    );
  }

  async function vPublicaciones() {
    await cargarOpciones();
    vista.innerHTML = cabecera(
      'Publicaciones',
      'Ofertas con fecha, cantidad y punto de entrega. Lo disponible lo calcula fn_calcular_stock_disponible.',
      '<button class="btn btn-accion" id="nuevo">+ Nueva publicación</button>',
    );
    const t = tablaGestion({
      cont: vista,
      ruta: '/emprendedor/publicaciones/',
      filtros: `<select class="control" data-filtro="estado"><option value="">Todos los estados</option>${['activa', 'borrador', 'cerrada', 'finalizada', 'cancelada'].map((e) => `<option>${e}</option>`).join('')}</select>`,
      columnas: [
        {
          titulo: 'Publicación',
          valor: (p) =>
            `<b>${UB.esc(p.titulo_publicacion)}</b><br><small class="texto-suave">${UB.esc(p.nombre_producto)} · 📍 ${UB.esc(p.nombre_lugar_entrega)}</small>`,
        },
        {
          titulo: 'Cierra',
          valor: (p) =>
            `${UB.fecha(p.fecha_limite_solicitud_publicacion)}<br><small class="texto-suave">${p.recibe_solicitudes ? '🟢 recibiendo' : '⚪ no recibe'}</small>`,
        },
        {
          titulo: 'Disponibles',
          clase: 'num',
          valor: (p) =>
            `<b>${p.disponibles}</b> / ${p.cantidad_limite_publicacion}<br><small class="texto-suave">${UB.esc(p.nombre_tipo_disponibilidad)}</small>`,
        },
        { titulo: 'Pedidos', clase: 'num', valor: (p) => p.pedidos },
        { titulo: 'Estado', valor: (p) => UB.estado(p.estado_publicacion) },
      ],
      acciones: (p) =>
        `<button class="btn btn-borde btn-sm" data-editar>Editar</button>` +
        (p.estado_publicacion === 'activa'
          ? '<button class="btn btn-fantasma btn-sm" data-accion="cerrada">Cerrar</button>'
          : p.estado_publicacion === 'borrador'
            ? '<button class="btn btn-borde btn-sm" data-accion="activa">Publicar</button>'
            : '') +
        (Number(p.pedidos) === 0
          ? '<button class="btn btn-fantasma btn-sm peligro" data-eliminar title="Eliminar">🗑</button>'
          : ''),
      vacio: 'No tienes publicaciones.',
    });
    vista.addEventListener('cargado', (e) =>
      e.detail.caja.querySelectorAll('tbody tr').forEach((tr) => {
        const p = e.detail.datos.resultados[tr.dataset.i];
        tr.querySelectorAll('[data-accion]').forEach(
          (b) =>
            (b.onclick = () =>
              ejecutar(
                () =>
                  UB.api(`/emprendedor/publicaciones/${p.id_publicacion}/estado/`, {
                    metodo: 'POST',
                    datos: { estado: b.dataset.accion },
                  }),
                t.recargar,
              )),
        );
        tr.querySelector('[data-editar]').onclick = () => editarPublicacion(p.id_publicacion, t.recargar);
        const del = tr.querySelector('[data-eliminar]');
        if (del)
          del.onclick = () =>
            confirmar({
              titulo: 'Eliminar publicación',
              texto: `Se eliminará <b>${UB.esc(p.titulo_publicacion)}</b>. Solo es posible porque aún no tiene pedidos.`,
              alAceptar: async () => {
                const r = await UB.api(`/emprendedor/publicaciones/${p.id_publicacion}/`, { metodo: 'DELETE' });
                t.recargar();
                return r;
              },
            });
      }),
    );
    $('#nuevo').onclick = () => formPublicacion(t.recargar);
  }

  async function formPublicacion(recargar, preseleccion) {
    await cargarOpciones();
    const prods = { resultados: await listaCompleta('/emprendedor/productos/?estado=activo') };
    if (!prods.resultados.length) {
      UB.aviso('Activa o crea un producto primero.', 'mal');
      return;
    }
    const local = (h) => {
      const d = new Date(Date.now() + h * 3600e3);
      d.setMinutes(0, 0, 0);
      return new Date(d - d.getTimezoneOffset() * 60e3).toISOString().slice(0, 16);
    };
    const caja = formularioCajon({
      titulo: 'Nueva publicación',
      textoBoton: 'Publicar',
      campos: `<label class="campo"><span>Producto</span><select name="id_producto" id="pp" required>${prods.resultados.map((p) => `<option value="${p.id_producto}">${UB.esc(p.nombre_producto)} · ${UB.dinero(p.precio_producto)}</option>`).join('')}</select></label>
        <div id="pvars"></div>
        <label class="campo"><span>Título</span><input name="titulo_publicacion" maxlength="150" required placeholder="Ej.: Empanadas para el receso del jueves"></label>
        <label class="campo"><span>Descripción (opcional)</span><textarea name="descripcion_publicacion"></textarea></label>
        <div class="fila-campos"><label class="campo"><span>Punto de entrega</span><select name="id_lugar_entrega">${opciones.lugares.map((l) => `<option value="${l.id_lugar_entrega}">${UB.esc(l.nombre_lugar_entrega)}</option>`).join('')}</select></label>
        <label class="campo"><span>Disponibilidad</span><select name="id_tipo_disponibilidad">${opciones.tipos_disponibilidad.map((t) => `<option value="${t.id_tipo_disponibilidad}" title="${UB.esc(t.descripcion_tipo_disponibilidad)}">${UB.esc(t.nombre_tipo_disponibilidad)}</option>`).join('')}</select></label></div>
        <div class="fila-campos"><label class="campo"><span>Cantidad límite</span><input type="number" name="cantidad_limite_publicacion" min="1" value="20" required></label>
        <label class="casilla" style="align-self:center"><input type="checkbox" name="mostrar_disponibilidad_publicacion" checked> Mostrar unidades disponibles</label></div>
        <div class="fila-campos"><label class="campo"><span>Recibir solicitudes hasta</span><input type="datetime-local" name="fecha_limite_solicitud_publicacion" value="${local(24)}" required></label>
        <label class="campo"><span>Responder hasta</span><input type="datetime-local" name="fecha_limite_resolucion_publicacion" value="${local(26)}" required></label></div>
        <div class="fila-campos"><label class="campo"><span>Entrega</span><input type="datetime-local" name="fecha_entrega_publicacion" value="${local(40)}" required></label>
        <label class="campo"><span>Retiro hasta</span><input type="datetime-local" name="fecha_limite_retiro_publicacion" value="${local(42)}" required></label></div>
        <label class="campo"><span>Indicaciones de entrega</span><input name="indicaciones_entrega_publicacion" placeholder="Ej.: junto a la puerta de la biblioteca"></label>`,
      alGuardar: async (f) => {
        const d = Object.fromEntries(new FormData(f));
        for (const k of Object.keys(d)) if (k.startsWith('fecha_')) d[k] = new Date(d[k]).toISOString();
        d.mostrar_disponibilidad_publicacion = f.mostrar_disponibilidad_publicacion.checked;
        d.variantes = [...f.querySelectorAll('[name=var]:checked')].map((c) => Number(c.value));
        const r = await UB.api('/emprendedor/publicaciones/', { metodo: 'POST', datos: d });
        UB.aviso(r.mensaje);
        recargar();
      },
    });
    const { el, f } = caja;
    const calendario = document.createElement('div');
    calendario.innerHTML =
      '<p class="texto-suave">Elige la fecha de cada etapa o usa un horario sugerido y ajústalo.</p><div class="ub-tabs"><button type="button" class="chip" data-turno="0">Próximas horas</button><button type="button" class="chip" data-turno="1">Mañana</button><button type="button" class="chip" data-turno="2">Pasado mañana</button></div>';
    const fechas = [...f.querySelectorAll('[type=datetime-local]')];
    fechas[0].closest('.fila-campos').before(calendario);
    const campos = fechas.map((input) => {
      const [dia, hora] = input.value.split('T'),
        label = input.parentElement;
      input.type = 'hidden';
      input.insertAdjacentHTML(
        'beforebegin',
        `<span class="elegir-hora"><input type="date" aria-label="Fecha de ${label.textContent}" value="${dia}" required><input type="time" aria-label="Hora de ${label.textContent}" value="${hora}" required></span>`,
      );
      const [d, t] = label.querySelectorAll('.elegir-hora input');
      d.oninput = t.oninput = () => {
        input.value = d.value + 'T' + t.value;
      };
      return { d, t, input };
    });
    calendario.querySelectorAll('button').forEach(
      (b) =>
        (b.onclick = () => {
          const dia = +b.dataset.turno;
          campos.forEach(({ d, t, input }, i) => {
            const x = new Date();
            if (dia) {
              x.setDate(x.getDate() + dia);
              x.setHours([10, 11, 12, 13][i], 0, 0, 0);
            } else x.setHours(x.getHours() + i + 1, 0, 0, 0);
            input.value = new Date(+x - x.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
            [d.value, t.value] = input.value.split('T');
          });
        }),
    );
    pasos(caja, [
      ['Producto', 0, 4],
      ['Entrega y cupo', 4, 6],
      ['Horarios', 6],
    ]);
    const entrega = f.querySelectorAll('.form-paso')[1];
    entrega.append(f.indicaciones_entrega_publicacion.closest('label'));
    if (preseleccion) $('#pp', el).value = preseleccion;
    const pintarVars = async () => {
      const id = $('#pp', el).value;
      if (!id) return;
      const p = await UB.api(`/emprendedor/productos/${id}/`);
      if ($('#pp', el).value !== id) return;
      f.titulo_publicacion.value = p.nombre_producto;
      f.descripcion_publicacion.value = p.descripcion_producto || '';
      p.lista_variantes = p.lista_variantes.filter((v) => v.estado_variante_producto);
      $('#pvars', el).innerHTML = p.lista_variantes.length
        ? `<div class="campo"><span>Opciones que ofrecerás</span>${p.lista_variantes
            .map(
              (v) =>
                `<label class="casilla"><input type="checkbox" name="var" value="${v.id_variante_producto}" checked> ${UB.esc(v.nombre_variante_producto)} · ${UB.dinero(v.precio_variante_producto)}</label>`,
            )
            .join('')}</div>`
        : '';
    };
    $('#pp', el).onchange = pintarVars;
    await pintarVars();
  }

  async function editarPublicacion(id, recargar) {
    const p = await UB.api(`/emprendedor/publicaciones/${id}/`);
    const bloqueado = Number(p.pedidos) > 0;
    const local = (iso) => {
      const d = new Date(iso);
      return new Date(d - d.getTimezoneOffset() * 60e3).toISOString().slice(0, 16);
    };
    const dis = bloqueado ? 'disabled' : '';
    formularioCajon({
      titulo: `Editar publicación #${id}`,
      campos: `${bloqueado ? `<div class="banner"><span>Ya tiene ${p.pedidos} pedido(s): el cupo, el lugar y las fechas quedan bloqueados para no cambiar las reglas a mitad de la venta.</span></div>` : ''}
        <label class="campo"><span>Título</span><input name="titulo_publicacion" maxlength="150" required value="${UB.esc(p.titulo_publicacion)}"></label>
        <label class="campo"><span>Descripción</span><textarea name="descripcion_publicacion">${UB.esc(p.descripcion_publicacion || '')}</textarea></label>
        <label class="campo"><span>Indicaciones de entrega</span><input name="indicaciones_entrega_publicacion" value="${UB.esc(p.indicaciones_entrega_publicacion || '')}"></label>
        <div class="fila-campos"><label class="campo"><span>Punto de entrega</span><select name="id_lugar_entrega" ${dis}>${opciones.lugares.map((l) => `<option value="${l.id_lugar_entrega}" ${l.id_lugar_entrega === p.id_lugar_entrega ? 'selected' : ''}>${UB.esc(l.nombre_lugar_entrega)}</option>`).join('')}</select></label>
        <label class="campo"><span>Cantidad límite</span><input type="number" name="cantidad_limite_publicacion" min="1" value="${p.cantidad_limite_publicacion}" ${dis}></label></div>
        <div class="fila-campos"><label class="campo"><span>Recibir solicitudes hasta</span><input type="datetime-local" name="fecha_limite_solicitud_publicacion" value="${local(p.fecha_limite_solicitud_publicacion)}" ${dis}></label>
        <label class="campo"><span>Responder hasta</span><input type="datetime-local" name="fecha_limite_resolucion_publicacion" value="${local(p.fecha_limite_resolucion_publicacion)}" ${dis}></label></div>
        <div class="fila-campos"><label class="campo"><span>Entrega</span><input type="datetime-local" name="fecha_entrega_publicacion" value="${local(p.fecha_entrega_publicacion)}" ${dis}></label>
        <label class="campo"><span>Retiro hasta</span><input type="datetime-local" name="fecha_limite_retiro_publicacion" value="${local(p.fecha_limite_retiro_publicacion)}" ${dis}></label></div>
        <label class="casilla"><input type="checkbox" name="mostrar_disponibilidad_publicacion" ${p.mostrar_disponibilidad_publicacion ? 'checked' : ''}> Mostrar unidades disponibles</label>`,
      alGuardar: async (f) => {
        const d = Object.fromEntries(new FormData(f));
        for (const k of Object.keys(d)) if (k.startsWith('fecha_')) d[k] = new Date(d[k]).toISOString();
        d.mostrar_disponibilidad_publicacion = f.mostrar_disponibilidad_publicacion.checked;
        const r = await UB.api(`/emprendedor/publicaciones/${id}/`, { metodo: 'PUT', datos: d });
        UB.aviso(r.mensaje);
        recargar();
      },
    });
  }

  /* Pedidos recibidos: "mostrador" pensado para atender rápido (diseño diferente a propósito). */
  async function vPedidos(estado = 'curso') {
    vista.innerHTML =
      cabecera(
        'Pedidos recibidos',
        'Atiende rápido: confirma, registra el pago y entrega con el código del comprador.',
      ) +
      `<div class="herramientas"><label class="buscador"><span aria-hidden="true">🔍</span><input type="search" id="qp" placeholder="N.º de pedido o comprador"></label></div>
      <div class="pestanas-estado">${['curso', ...ESTADOS_PEDIDO, '']
        .map(
          (e) =>
            `<button class="chip ${e === estado ? 'activo' : ''}" data-est="${e}">${e === 'curso' ? 'En curso' : e || 'Todos'}</button>`,
        )
        .join('')}</div><div id="mostrador"></div>`;
    const cargar = async (pagina = 1) => {
      const p = new URLSearchParams({ pagina, tam: 12 });
      if (estado) p.set('estado', estado);
      const q = $('#qp').value.trim();
      if (q) p.set('q', q);
      const d = await UB.api('/emprendedor/pedidos/?' + p);
      $('#mostrador').innerHTML = d.resultados.length
        ? `<div class="mostrador">${d.resultados
            .map(
              (x) => `
        <article class="ticket-pedido ${x.estado}" data-id="${x.id_pedido}" tabindex="0">
          <header><b>#${x.id_pedido}</b>${UB.estado(x.estado)}</header>
          <p>👤 ${UB.esc(x.comprador)}</p><p>🧾 ${UB.esc(x.titulo_publicacion)}</p>
          <p>⏳ ${x.estado === 'Pendiente' ? 'responder ' + UB.relativo(x.fecha_limite_resolucion_publicacion) : 'entrega ' + UB.fecha(x.fecha_entrega_publicacion)}</p>
          <p class="total">${UB.dinero(x.total)}</p></article>`,
            )
            .join('')}</div>`
        : '<div class="vacio"><img src="assets/img/vacio.svg" alt="">No hay pedidos en este estado.</div>';
      if (d.paginas > 1) $('#mostrador').append(UB.paginacion(d, cargar));
      document.querySelectorAll('.ticket-pedido').forEach((t) => {
        t.onclick = () => detallePedidoVendedor(t.dataset.id, () => cargar(pagina));
        t.onkeydown = (e) => e.key === 'Enter' && t.click();
      });
    };
    document.querySelectorAll('[data-est]').forEach((b) => (b.onclick = () => vPedidos(b.dataset.est)));
    $('#qp').oninput = UB.demorar(() => cargar());
    cargar();
  }

  async function detallePedidoVendedor(id, recargar) {
    const p = await UB.api(`/emprendedor/pedidos/${id}/`);
    let pie = '<button class="btn" data-cerrar>Cerrar</button>';
    let extra = '';
    if (p.estado === 'Pendiente') {
      pie =
        '<button class="btn btn-fantasma" id="rechazar" style="color:var(--error)">Rechazar</button><button class="btn btn-borde" id="contra">Proponer cantidades</button><button class="btn btn-accion" id="confirmar">Confirmar pedido</button>';
      extra = `<div class="banner verde"><span>Disponibles ahora en la publicación: <b>${p.disponibles}</b></span></div>`;
    } else if (p.estado === 'Contrapropuesta pendiente') {
      extra = `<div class="banner"><span>Esperando respuesta del comprador a tu contrapropuesta.</span></div>
        ${p.contrapropuesta ? `<ul class="lista-simple">${p.contrapropuesta.lineas.map((l) => `<li><span>${UB.esc(l.opcion)}</span><b>${l.autorizada} u.</b></li>`).join('')}</ul>` : ''}`;
    } else if (p.estado === 'Cancelación solicitada') {
      pie =
        '<button class="btn btn-borde" id="cancel-no">Mantener pedido</button><button class="btn btn-accion" id="cancel-si">Aceptar cancelación</button>';
      extra = `<div class="banner"><span>El comprador pidió cancelar este pedido confirmado.</span></div>
        <label class="casilla"><input type="checkbox" id="liberar" checked> Devolver las unidades a la publicación</label>`;
    } else if (p.estado === 'Entregado' && p.resena) {
      extra = `<div class="tarjeta"><h3>Reseña del comprador</h3><p>${estrellas(p.resena.calificacion)}</p>${p.resena.comentario ? `<p>“${UB.esc(p.resena.comentario)}”</p>` : ''}</div>`;
    } else if (p.estado === 'Confirmado') {
      if (p.retiro_vencido)
        pie = '<button class="btn btn-borde" id="no-retirado">Marcar como no retirado</button>';
      extra = `${
        !p.fecha_pago_pedido
          ? `<div class="tarjeta" style="margin-bottom:1rem"><h3>Registrar pago</h3><div class="fila-campos"><select class="control" id="mp">${p.modalidades_pago.map((m) => `<option value="${m.id_modalidad_pago}">${UB.esc(m.nombre_modalidad_pago)}</option>`).join('')}</select>
        <button class="btn btn-borde" id="pagar">Pago recibido</button></div></div>`
          : `<p>💵 Pagado (${UB.esc(p.nombre_modalidad_pago)}) · ${UB.fecha(p.fecha_pago_pedido)}</p>`
      }
        <div class="tarjeta"><h3>Entregar pedido</h3><p class="texto-suave">Pide al comprador su código de 6 dígitos.</p>
        <input class="control pin" id="pin" inputmode="numeric" maxlength="6" placeholder="••••••" aria-label="Código de entrega">
        <button class="btn btn-accion" id="entregar" style="width:100%">Confirmar entrega</button></div>`;
    }
    const { el, cerrar } = UB.cajon({
      titulo: `Pedido #${p.id_pedido}`,
      html: `<p>${UB.estado(p.estado)}</p><p><b>${UB.esc(p.comprador)}</b> pidió <b>${UB.esc(p.titulo_publicacion)}</b><br>
        📍 ${UB.esc(p.nombre_lugar_entrega)} · 🕒 ${UB.fecha(p.fecha_entrega_publicacion)}</p>
        ${p.observacion_pedido ? `<p class="banner">📝 ${UB.esc(p.observacion_pedido)}</p>` : ''}${contacto(p)}${extra}${htmlLineas(p)}`,
      pie,
    });
    $('#confirmar', el)?.addEventListener('click', async (e) => {
      e.target.disabled = true;
      try {
        const r = await ejecutar(() => UB.api(`/emprendedor/pedidos/${id}/confirmar/`, { metodo: 'POST' }));
        UB.aviso('Pedido confirmado.');
        cerrar();
        recargar();
      } catch {
        e.target.disabled = false;
      }
    });
    $('#contra', el)?.addEventListener('click', () => {
      const caja = formularioCajon({
        titulo: `Contrapropuesta · pedido #${id}`,
        textoBoton: 'Enviar contrapropuesta',
        campos: `<p class="texto-suave">Indica cuántas unidades puedes entregar de cada opción. El comprador podrá aceptar hasta esas cantidades.</p>
        ${p.opciones_publicacion
          .filter((o) =>
            p.lineas.some((l) => l.id_detalle_publicacion === o.id_detalle_publicacion && l.solicitada),
          )
          .map((o) => {
            const pedida = p.lineas.find((l) => l.id_detalle_publicacion === o.id_detalle_publicacion);
            return `<label class="campo campo-linea"><span>${UB.esc(o.opcion)} · ${UB.dinero(o.precio)}${pedida ? ` <small>(pidió ${pedida.solicitada})</small>` : ''}</span>
          <span class="contador"><button type="button" data-ajuste="-1" aria-label="Reducir ${UB.esc(o.opcion)}">−</button><input type="number" min="0" max="${pedida.solicitada}" required value="${pedida ? pedida.solicitada : 0}" data-dp="${o.id_detalle_publicacion}"><button type="button" data-ajuste="1" aria-label="Aumentar ${UB.esc(o.opcion)}">+</button></span></label>`;
          })
          .join('')}
        <label class="campo"><span>Mensaje para el comprador</span><textarea name="observacion" maxlength="500" placeholder="Solo me quedan 3, ¿te sirven?"></textarea></label>`,
        alGuardar: async (f) => {
          const cantidades = {};
          f.querySelectorAll('[data-dp]').forEach((i) => {
            if (Number(i.value) > 0) cantidades[i.dataset.dp] = Number(i.value);
          });
          const res = await UB.api(`/emprendedor/pedidos/${id}/contrapropuesta/`, {
            metodo: 'POST',
            datos: { cantidades, observacion: f.observacion.value },
          });
          UB.aviso(res.mensaje);
          cerrar();
          recargar();
        },
      });
      volver(caja.el, () => detallePedidoVendedor(id, recargar));
      calcularOferta(caja.el, p.lineas);
    });
    $('#cancel-si', el)?.addEventListener('click', () =>
      ejecutar(
        () =>
          UB.api(`/emprendedor/pedidos/${id}/cancelacion/`, {
            metodo: 'POST',
            datos: { aceptar: true, liberar: $('#liberar', el).checked },
          }),
        () => {
          cerrar();
          recargar();
        },
      ),
    );
    $('#cancel-no', el)?.addEventListener('click', () =>
      ejecutar(
        () => UB.api(`/emprendedor/pedidos/${id}/cancelacion/`, { metodo: 'POST', datos: { aceptar: false } }),
        () => {
          cerrar();
          recargar();
        },
      ),
    );
    $('#no-retirado', el)?.addEventListener('click', () =>
      ejecutar(
        () => UB.api(`/emprendedor/pedidos/${id}/no-retirado/`, { metodo: 'POST' }),
        () => {
          cerrar();
          recargar();
        },
      ),
    );
    $('#rechazar', el)?.addEventListener('click', () =>
      motivo(
        'Rechazar pedido',
        '/emprendedor/pedidos/' + id + '/rechazar/',
        () => detallePedidoVendedor(id, recargar),
        recargar,
      ),
    );
    $('#pagar', el)?.addEventListener('click', () =>
      ejecutar(
        () =>
          UB.api(`/emprendedor/pedidos/${id}/pago/`, {
            metodo: 'POST',
            datos: { id_modalidad_pago: Number($('#mp', el).value) },
          }),
        () => detallePedidoVendedor(id, recargar),
      ),
    );
    $('#entregar', el)?.addEventListener('click', async () => {
      try {
        await ejecutar(() =>
          UB.api(`/emprendedor/pedidos/${id}/entrega/`, { metodo: 'POST', datos: { pin: $('#pin', el).value } }),
        );
        cerrar();
        recargar();
      } catch {
        /* aviso mostrado */
      }
    });
  }

  /* ================= ADMINISTRACIÓN ================= */
  async function vAdmin() {
    const r = await UB.api('/admin/resumen/');
    vista.innerHTML =
      cabecera('Panel general', 'Actividad de compradores, tiendas y publicaciones.') +
      `<div class="kpis"><div class="kpi"><span>Usuarios</span><b>${r.usuarios}</b></div><div class="kpi"><span>Solicitudes por revisar</span><b>${r.solicitudes_pendientes}</b></div>
        <div class="kpi"><span>Emprendimientos activos</span><b>${r.emprendimientos_activos}</b></div><div class="kpi"><span>Ofertas disponibles</span><b>${r.publicaciones_disponibles}</b></div>
        <div class="kpi"><span>Pedidos pendientes</span><b>${r.pedidos_pendientes}</b></div><div class="kpi"><span>Pedidos entregados</span><b>${r.pedidos_entregados}</b></div></div>
      <div class="dos-col"><div class="tarjeta"><h3>Últimas acciones registradas</h3><ul class="lista-simple">${r.ultimas_acciones
        .map(
          (a) =>
            `<li><span><b>${UB.esc(a.nombre_tipo_accion_auditoria)}</b> en ${UB.esc(a.tabla_auditoria)}<br><small class="texto-suave">origen: ${UB.esc(a.origen_auditoria)}</small></span><small>${UB.relativo(a.fecha_auditoria)}</small></li>`,
        )
        .join('')}</ul><a href="#/auditoria">Ver auditoría →</a></div>
      <div class="tarjeta"><h3>Página de inicio</h3><p class="texto-suave">Lo que cambies aquí se ve al instante en la página pública, sin iniciar sesión.</p>
        <ul class="lista-simple"><li>Textos, platos destacados y recomendaciones <a href="#/landing">Configurar</a></li><li>Categorías del catálogo <a href="#/categorias">Gestionar</a></li><li>Puntos de entrega <a href="#/lugares">Gestionar</a></li>
        <li>Documentos legales (${r.documentos_vigentes} vigentes) <a href="#/documentos">Gestionar</a></li><li>Emprendimientos aprobados <a href="#/solicitudes">Revisar</a></li></ul></div></div>`;
  }

  async function vSolicitudes() {
    vista.innerHTML = cabecera(
      'Solicitudes de negocio',
      'Revisa los datos y el historial antes de tomar una decisión.',
    );
    const t = tablaGestion({
      cont: vista,
      ruta: '/admin/solicitudes-negocio/',
      filtros:
        '<select class="control" data-filtro="estado"><option value="pendiente">Pendientes</option><option value="observada">Devueltas</option><option value="aprobada">Aprobadas</option><option value="rechazada">Rechazadas</option><option value="">Todas</option></select>',
      columnas: [
        {
          titulo: 'Negocio',
          valor: (s) =>
            `<b>${UB.esc(s.nombre_negocio)}</b><br><small>${UB.esc(s.datos_solicitud_negocio.descripcion_negocio || '')}</small>`,
        },
        { titulo: 'Solicitante', valor: (s) => UB.esc(s.solicitante) },
        { titulo: 'Estado', valor: (s) => UB.esc(s.estado) },
        { titulo: 'Enviada', valor: (s) => UB.fecha(s.fecha_envio_solicitud_negocio) },
      ],
      acciones: () => '<button class="btn btn-borde btn-sm" data-revisar>Revisar ficha</button>',
      vacio: 'No hay solicitudes en este estado.',
    });
    vista.addEventListener('cargado', (e) =>
      e.detail.caja.querySelectorAll('[data-revisar]').forEach((b) => {
        const x = e.detail.datos.resultados[b.closest('tr').dataset.i];
        b.onclick = () => ficha(x);
      }),
    );
    function ficha(x) {
      const d = x.datos_solicitud_negocio || {};
      const { el } = UB.cajon({
        titulo: 'Revisión del emprendimiento',
        html: `<div class="ficha-titulo"><h3>${UB.esc(x.nombre_negocio)}</h3><span class="estado info">${UB.esc(x.estado)}</span></div><p>${UB.esc(d.descripcion_negocio || 'Sin descripción')}</p><dl class="datos-lista ficha-datos"><dt>Estado</dt><dd>${UB.esc(x.estado)}</dd><dt>Responsable</dt><dd>${UB.esc(x.solicitante)}</dd><dt>Carrera</dt><dd>${UB.esc(x.nombre_carrera || 'No indicada')}</dd><dt>Correo institucional</dt><dd>${UB.esc(x.correo_institucional_usuario || 'No indicado')}</dd><dt>Correo principal</dt><dd>${UB.esc(x.correo || 'No indicado')}</dd><dt>Teléfono</dt><dd>${UB.esc(x.telefono || 'No indicado')}</dd><dt>Pagos</dt><dd>${UB.esc(x.pagos.join(', ') || 'No indicados')}</dd><dt>Observaciones</dt><dd>${UB.esc(x.observacion || 'Sin observaciones')}</dd></dl><h3>Historial de decisiones</h3>${x.historia.length ? '<ul class="lista-simple">' + x.historia.map((h) => `<li><span><b>${UB.esc(h.decision)}</b> · ${UB.esc(h.administrador || 'Administración')}<br>${UB.esc(h.observacion || '')}</span><small>${UB.fecha(h.fecha)}</small></li>`).join('') + '</ul>' : '<p>Sin decisiones registradas.</p>'}`,
        pie:
          x.estado === 'pendiente'
            ? '<button class="btn btn-fantasma" id="rechazar-s">Rechazar</button><button class="btn btn-borde" id="devolver-s">Devolver con observaciones</button><button class="btn" id="aprobar-s">Aprobar</button>'
            : '<button class="btn" data-cerrar>Cerrar</button>',
      });
      async function resolver(decision, observacion = '') {
        await UB.api(`/admin/solicitudes-negocio/${x.id_solicitud_negocio}/resolver/`, {
          metodo: 'POST',
          datos: { aprobar: decision === 'aprobar', decision, observacion },
        });
        UB.aviso('Decisión registrada.');
        el.querySelector('[data-cerrar]').click();
        t.recargar();
      }
      $('#aprobar-s', el)?.addEventListener('click', () => resolver('aprobar'));
      for (const [id, decision, titulo] of [
        ['rechazar-s', 'rechazar', 'Motivo del rechazo'],
        ['devolver-s', 'devolver', 'Observaciones para corregir'],
      ])
        $('#' + id, el)?.addEventListener('click', () => {
          const f = formularioCajon({
            titulo,
            campos:
              '<label class="campo"><span>Observación</span><textarea name="observacion" required maxlength="500"></textarea></label>',
            textoBoton: 'Enviar',
            alGuardar: async (form) => resolver(decision, form.observacion.value),
          });
          volver(f.el, () => ficha(x));
        });
    }
  }

  /* Catálogos simples con la MISMA pantalla: categorías, lugares de entrega y carreras. */
  const CATALOGOS = {
    categorias: {
      titulo: 'Categorías',
      desc: 'Clasifican el catálogo público. Desactivar oculta la categoría sin borrar historial.',
      conDesc: true,
    },
    lugares: {
      titulo: 'Puntos de entrega',
      desc: 'Lugares del campus donde se entregan los pedidos (se muestran en la landing).',
      conDesc: true,
    },
    carreras: { titulo: 'Carreras', desc: 'Catálogo para el registro de estudiantes.', conDesc: false },
    modalidades: {
      titulo: 'Modalidades de pago',
      desc: 'Formas de pago que cada negocio puede activar (no se procesan pagos en línea).',
      conDesc: true,
    },
  };
  function vCatalogo(nombre) {
    const c = CATALOGOS[nombre];
    vista.innerHTML = cabecera(c.titulo, c.desc, '<button class="btn btn-accion" id="nuevo">+ Agregar</button>');
    const t = tablaGestion({
      cont: vista,
      ruta: `/admin/catalogos/${nombre}/`,
      columnas: [
        {
          titulo: 'Nombre',
          valor: (r) =>
            `<b>${UB.esc(r.nombre)}</b>${c.conDesc && r.descripcion ? `<br><small class="texto-suave">${UB.esc(r.descripcion)}</small>` : ''}`,
        },
        { titulo: 'En uso', clase: 'num', valor: (r) => r.en_uso },
        {
          titulo: 'Estado',
          valor: (r) =>
            `<span class="estado ${r.activo ? 'ok' : 'mal'}">${r.activo ? 'Activo' : 'Inactivo'}</span>`,
        },
      ],
      acciones: (
        r,
      ) => `<button class="btn btn-borde btn-sm" data-accion="editar">Modificar</button><button class="btn btn-fantasma btn-sm" data-accion="estado">${r.activo ? 'Desactivar' : 'Activar'}</button>
        <button class="btn btn-fantasma btn-sm peligro" data-accion="eliminar" title="${r.en_uso ? 'En uso: solo se puede desactivar' : 'Eliminar'}" ${r.en_uso ? 'disabled' : ''}>🗑</button>`,
    });
    const form = (r = {}) =>
      formularioCajon({
        titulo: r.id ? `Modificar ${c.titulo.toLowerCase()}` : `Agregar ${c.titulo.toLowerCase()}`,
        campos: `<label class="campo"><span>Nombre</span><input name="nombre" required maxlength="150" value="${UB.esc(r.nombre || '')}"></label>
        ${c.conDesc ? `<label class="campo"><span>Descripción</span><textarea name="descripcion" maxlength="250">${UB.esc(r.descripcion || '')}</textarea></label>` : ''}`,
        alGuardar: async (f) => {
          const datos = Object.fromEntries(new FormData(f));
          const res = await UB.api(r.id ? `/admin/catalogos/${nombre}/${r.id}/` : `/admin/catalogos/${nombre}/`, {
            metodo: r.id ? 'PUT' : 'POST',
            datos,
          });
          UB.aviso(res.mensaje);
          t.recargar();
        },
      });
    vista.addEventListener('cargado', (e) =>
      e.detail.caja.querySelectorAll('tbody tr').forEach((tr) => {
        const r = e.detail.datos.resultados[tr.dataset.i];
        tr.querySelector('[data-accion=editar]').onclick = () => form(r);
        tr.querySelector('[data-accion=estado]').onclick = () =>
          ejecutar(
            () => UB.api(`/admin/catalogos/${nombre}/${r.id}/`, { metodo: 'PUT', datos: { activo: !r.activo } }),
            t.recargar,
          );
        tr.querySelector('[data-accion=eliminar]').onclick = () =>
          confirmar({
            titulo: `Eliminar ${c.titulo.toLowerCase()}`,
            texto: `Se eliminará <b>${UB.esc(r.nombre)}</b>.`,
            alAceptar: async () => {
              const res = await UB.api(`/admin/catalogos/${nombre}/${r.id}/eliminar/`, { metodo: 'DELETE' });
              t.recargar();
              return res;
            },
          });
      }),
    );
    $('#nuevo').onclick = () => form();
  }

  const TIPOS_DOC = {
    terminos_condiciones: 'Términos y condiciones',
    politica_privacidad: 'Política de privacidad',
    consentimiento: 'Consentimiento',
  };
  function vDocumentos() {
    vista.innerHTML = cabecera(
      'Documentos legales',
      'Se publican por versiones: el contenido no se edita (trg_proteger_documento_legal), se crea una versión nueva.',
      '<button class="btn btn-accion" id="nuevo">+ Nueva versión</button>',
    );
    const t = tablaGestion({
      cont: vista,
      ruta: '/admin/documentos/',
      columnas: [
        {
          titulo: 'Documento',
          valor: (d) =>
            `<b>${UB.esc(d.titulo_documento_legal)}</b><br><small class="texto-suave">${TIPOS_DOC[d.tipo_documento_legal]} · ${UB.esc(d.codigo_documento_legal)}</small>`,
        },
        { titulo: 'Versión', valor: (d) => `v${UB.esc(d.version_documento_legal)}` },
        { titulo: 'Vigencia', valor: (d) => UB.fecha(d.fecha_vigencia_documento_legal, false) },
        { titulo: 'Aceptaciones', clase: 'num', valor: (d) => d.registros },
        {
          titulo: 'Estado',
          valor: (d) =>
            d.vigente
              ? '<span class="estado ok">Vigente</span>'
              : d.activo_documento_legal
                ? '<span class="estado info">Habilitado</span>'
                : '<span class="estado mal">Inhabilitado</span>',
        },
      ],
      acciones: (d) =>
        `<button class="btn btn-fantasma btn-sm" data-accion="estado">${d.activo_documento_legal ? 'Inhabilitar' : 'Habilitar'}</button>`,
    });
    vista.addEventListener('cargado', (e) =>
      e.detail.caja.querySelectorAll('tbody tr').forEach((tr) => {
        const d = e.detail.datos.resultados[tr.dataset.i];
        tr.querySelector('[data-accion=estado]').onclick = () =>
          ejecutar(
            () =>
              UB.api(`/admin/documentos/${d.id_documento_legal}/`, {
                metodo: 'POST',
                datos: { activo: !d.activo_documento_legal },
              }),
            t.recargar,
          );
      }),
    );
    $('#nuevo').onclick = () =>
      formularioCajon({
        titulo: 'Nueva versión de documento',
        textoBoton: 'Publicar versión',
        campos: `<label class="campo"><span>Tipo</span><select name="tipo_documento_legal">${Object.entries(
          TIPOS_DOC,
        )
          .map(([k, v]) => `<option value="${k}">${v}</option>`)
          .join('')}</select></label>
        <div class="fila-campos"><label class="campo"><span>Código</span><input name="codigo_documento_legal" required placeholder="terminos_generales"></label>
        <label class="campo"><span>Versión</span><input name="version_documento_legal" required placeholder="1.1"></label></div>
        <label class="campo"><span>Título</span><input name="titulo_documento_legal" required></label>
        <label class="campo"><span>Contenido</span><textarea name="contenido_documento_legal" required style="min-height:180px"></textarea></label>
        <label class="campo"><span>Vigente desde (vacío = ahora)</span><input type="datetime-local" name="fecha_vigencia"></label>`,
        alGuardar: async (f) => {
          const d = Object.fromEntries(new FormData(f));
          d.fecha_vigencia = d.fecha_vigencia ? new Date(d.fecha_vigencia).toISOString() : '';
          const r = await UB.api('/admin/documentos/', { metodo: 'POST', datos: d });
          UB.aviso(r.mensaje);
          t.recargar();
        },
      });
  }

  function vUsuarios() {
    vista.innerHTML = cabecera(
      'Usuarios y roles',
      'Administra los accesos y las suspensiones. Para vender se necesita un negocio aprobado.',
    );
    const t = tablaGestion({
      cont: vista,
      ruta: '/admin/usuarios/',
      columnas: [
        {
          titulo: 'Nombre',
          valor: (u) => `<b>${UB.esc(u.nombre)}</b><br><small class="texto-suave">${UB.esc(u.correo)}</small>`,
        },
        { titulo: 'Tipo', valor: (u) => UB.esc(u.tipo) },
        { titulo: 'Roles', valor: (u) => UB.esc(u.roles || '—') },
        { titulo: 'Pedidos', clase: 'num', valor: (u) => u.pedidos },
        {
          titulo: 'Correo',
          valor: (u) =>
            `<span class="estado ${u.verificado ? 'ok' : 'alerta'}">${u.verificado ? 'Verificado' : 'Sin verificar'}</span>`,
        },
        {
          titulo: 'Cuenta',
          valor: (u) =>
            `<span class="estado ${u.activo ? 'ok' : 'mal'}">${u.activo ? 'Activa' : 'Suspendida'}</span>`,
        },
      ],
      acciones: (u) =>
        `<button class="btn btn-borde btn-sm" data-accion="editar">Editar y roles</button>` +
        (u.id_usuario === yo.id_usuario
          ? ''
          : `<button class="btn btn-fantasma btn-sm" data-accion="estado">${u.activo ? 'Suspender' : 'Reactivar'}</button>`),
    });
    vista.addEventListener('cargado', (e) =>
      e.detail.caja.querySelectorAll('tbody tr').forEach((tr) => {
        const u = e.detail.datos.resultados[tr.dataset.i];
        const b = tr.querySelector('[data-accion=estado]');
        if (b)
          b.onclick = () =>
            u.activo
              ? formularioCajon({
                  titulo: 'Suspender cuenta',
                  campos: `<p>${UB.esc(u.nombre)}</p><label class="campo">Duración<select name="dias"><option value="1">24 horas</option><option value="3">3 días</option><option value="7">7 días</option><option value="30">30 días</option><option value="0">Hasta reactivación manual</option></select></label><label class="campo">Motivo<textarea name="motivo" required maxlength="400"></textarea></label>`,
                  textoBoton: 'Suspender',
                  alGuardar: async (f) => {
                    await UB.api('/admin/usuarios/' + u.id_usuario + '/estado/', {
                      metodo: 'POST',
                      datos: { activo: false, ...Object.fromEntries(new FormData(f)) },
                    });
                    t.recargar();
                  },
                })
              : ejecutar(
                  () =>
                    UB.api('/admin/usuarios/' + u.id_usuario + '/estado/', {
                      metodo: 'POST',
                      datos: { activo: true },
                    }),
                  t.recargar,
                );
        tr.querySelector('[data-accion=editar]').onclick = () => fichaUsuario(u.id_usuario, t.recargar);
      }),
    );
    vista
      .querySelector('.herramientas')
      .insertAdjacentHTML(
        'beforeend',
        '<span class="texto-suave" style="font-size:.85rem">Las cuentas no se borran: se suspenden para conservar pedidos y auditoría.</span>',
      );
  }

  function vAuditoria() {
    vista.innerHTML = cabecera('Auditoría', 'Busca por acción, responsable o registro y filtra por fecha.');
    tablaGestion({
      cont: vista,
      ruta: '/admin/auditoria/',
      filtros:
        '<label>Desde <input class="control" type="date" data-filtro="desde"></label><label>Hasta <input class="control" type="date" data-filtro="hasta"></label><select class="control" data-filtro="tabla"><option value="">Todas las tablas</option><option>productos</option><option>pedidos</option><option>negocios</option><option>usuarios</option><option>reportes</option><option>personas</option><option>usuarios_roles</option></select>',
      columnas: [
        { titulo: 'Fecha', valor: (a) => UB.fecha(a.fecha_auditoria) },
        { titulo: 'Acción', valor: (a) => `<b>${UB.esc(a.nombre_tipo_accion_auditoria)}</b>` },
        { titulo: 'Tabla', valor: (a) => UB.esc(a.tabla_auditoria) },
        {
          titulo: 'Registro',
          valor: (a) =>
            `${UB.esc(
              Object.values(a.registro_auditoria || {})
                .map((x) => '#' + x)
                .join(' · ') || '—',
            )}`,
        },
        { titulo: 'Responsable', valor: (a) => UB.esc(a.autor) },
        { titulo: 'Detalle', valor: (a) => UB.esc(a.descripcion_auditoria || '—') },
      ],
    });
  }

  /* ================= PERFIL (todos los roles) ================= */
  async function vPerfil() {
    const d = await UB.api('/auth/perfil/');
    vista.innerHTML =
      cabecera('Mi perfil', 'Consulta y actualiza tus datos personales.') +
      `<div class="dos-col"><form class="tarjeta" id="f-perfil" novalidate><h3>Datos personales</h3>
        <div class="fila-campos"><label class="campo"><span>Nombres</span><input name="nombres" required maxlength="100" value="${UB.esc(d.nombres)}"></label>
        <label class="campo"><span>Apellidos</span><input name="apellidos" required maxlength="100" value="${UB.esc(d.apellidos)}"></label></div>
        <label class="campo"><span>Teléfono</span><input name="telefono" required inputmode="tel" pattern="[0-9+ ]{7,20}" value="${UB.esc(d.telefono || '')}"><small>Se utiliza para coordinar tus pedidos.</small></label>
        ${d.tipo_persona === 'Estudiante' ? `<label class="campo"><span>Carrera</span><select name="id_carrera">${d.carreras.map((c) => `<option value="${c.id_carrera}" ${c.id_carrera === d.id_carrera ? 'selected' : ''}>${UB.esc(c.nombre_carrera)}</option>`).join('')}</select></label>` : ''}
        <p class="error-campo" id="e-perfil" role="alert"></p><button class="btn btn-accion">Guardar cambios</button></form>
        <div><div class="tarjeta" style="margin-bottom:1.2rem"><h3>Tu cuenta</h3><ul class="lista-simple">
          <li><span>Correo principal</span><b>${UB.esc(d.correo)}</b></li><li><span>Correo institucional</span><b>${UB.esc(d.correo_institucional || '—')}</b></li>
          <li><span>Tipo</span><b>${UB.esc(d.tipo_persona)}</b></li><li><span>Roles</span><b>${yo.roles.join(', ')}</b></li>
          <li><span>Miembro desde</span><b>${UB.fecha(d.miembro_desde, false)}</b></li></ul></div>
        <form class="tarjeta" id="f-clave" novalidate><h3>Cambiar contraseña</h3>
          <label class="campo"><span>Contraseña actual</span><input type="password" name="actual" required autocomplete="current-password"></label>
          <label class="campo"><span>Nueva contraseña</span><input type="password" name="nueva" required minlength="8" autocomplete="new-password"><small>Mínimo 8 caracteres, con letras y números.</small></label>
          <p class="error-campo" id="e-clave" role="alert"></p><button class="btn btn-borde">Actualizar contraseña</button></form></div></div>`;
    $('#f-perfil').onsubmit = async (e) => {
      e.preventDefault();
      if (!e.target.reportValidity()) return;
      const datos = Object.fromEntries(new FormData(e.target));
      if (datos.id_carrera) datos.id_carrera = Number(datos.id_carrera);
      try {
        const r = await UB.api('/auth/perfil/', { metodo: 'PUT', datos });
        UB.aviso(r.mensaje);
        yo.nombres = r.perfil.nombres;
        yo.apellidos = r.perfil.apellidos;
        $('#e-perfil').textContent = '';
      } catch (err) {
        $('#e-perfil').textContent = err.message;
      }
    };
    $('#f-clave').onsubmit = async (e) => {
      e.preventDefault();
      if (!e.target.reportValidity()) return;
      try {
        const r = await UB.api('/auth/contrasena/', {
          metodo: 'POST',
          datos: Object.fromEntries(new FormData(e.target)),
        });
        UB.aviso(r.mensaje);
        e.target.reset();
        $('#e-clave').textContent = '';
      } catch (err) {
        $('#e-clave').textContent = err.message;
      }
    };
  }

  /* ================= EMPRENDEDOR: datos del negocio y reseñas ================= */
  async function vDatosNegocio() {
    const n = await UB.api('/emprendedor/negocio/');
    vista.innerHTML =
      cabecera('Mi emprendimiento', 'Lo que ves aquí es lo que el público ve en el catálogo y en la landing.') +
      `<form class="tarjeta" id="f-negocio" novalidate><div class="dos-col" style="margin:0">
        <div><label class="campo"><span>Nombre del negocio</span><input name="nombre_negocio" required maxlength="100" value="${UB.esc(n.nombre_negocio)}"></label>
        <label class="campo"><span>Descripción</span><textarea name="descripcion_negocio" required maxlength="1000">${UB.esc(n.descripcion_negocio)}</textarea></label>
        <label class="campo"><span>Teléfono de contacto</span><input name="telefono_negocio" required inputmode="tel" pattern="[0-9+ ]{7,20}" value="${UB.esc(n.telefono_negocio)}"></label>
        <label class="campo"><span>Logo (JPG, PNG o WEBP, máx. 3 MB)</span><input type="file" name="logo" accept="image/jpeg,image/png,image/webp"></label></div>
        <div><p class="campo"><span>Estado</span></p><p>${UB.estado(n.estado)}</p>
        ${n.logo ? `<img src="${n.logo}" alt="Logo actual" class="miniatura" style="width:96px;height:96px;border-radius:18px;margin-bottom:1rem">` : ''}
        <h3>Modalidades de pago</h3><p class="texto-suave">Activa las que aceptas al entregar.</p>
        ${n.modalidades
          .map(
            (
              m,
            ) => `<div class="modalidad"><label class="casilla"><input type="checkbox" data-mod="${m.id_modalidad_pago}" ${m.activa ? 'checked' : ''}> ${UB.esc(m.nombre_modalidad_pago)}</label>
          <input class="control" data-inst="${m.id_modalidad_pago}" maxlength="300" placeholder="Instrucciones (ej. número de cuenta)" value="${UB.esc(m.instrucciones || '')}"></div>`,
          )
          .join('')}</div></div>
        <p class="error-campo" id="e-negocio" role="alert"></p><div style="display:flex;justify-content:flex-end"><button class="btn btn-accion">Guardar cambios</button></div></form>`;
    $('#f-negocio').onsubmit = async (e) => {
      e.preventDefault();
      if (!e.target.reportValidity()) return;
      const fd = new FormData(e.target);
      const mods = n.modalidades.map((m) => ({
        id_modalidad_pago: m.id_modalidad_pago,
        activa: $(`[data-mod="${m.id_modalidad_pago}"]`).checked,
        instrucciones: $(`[data-inst="${m.id_modalidad_pago}"]`).value,
      }));
      fd.set('modalidades', JSON.stringify(mods));
      if (!fd.get('logo')?.size) fd.delete('logo');
      try {
        const r = await UB.api('/emprendedor/negocio/', { metodo: 'PUT', formulario: fd });
        UB.aviso(r.mensaje);
        $('#e-negocio').textContent = '';
      } catch (err) {
        $('#e-negocio').textContent = err.message;
      }
    };
  }

  function vResenas() {
    vista.innerHTML =
      cabecera('Reseñas', 'Lo que opinan tus compradores de pedidos entregados.') + '<div id="prom"></div>';
    tablaGestion({
      cont: vista,
      ruta: '/emprendedor/resenas/',
      columnas: [
        { titulo: 'Calificación', valor: (r) => estrellas(r.calificacion) },
        {
          titulo: 'Comentario',
          valor: (r) =>
            r.comentario ? `“${UB.esc(r.comentario)}”` : '<span class="texto-suave">Sin comentario</span>',
        },
        {
          titulo: 'Producto',
          valor: (r) =>
            `${UB.esc(r.nombre_producto)}<br><small class="texto-suave">Pedido #${r.id_pedido} · ${UB.esc(r.comprador)}</small>`,
        },
        { titulo: 'Fecha', valor: (r) => UB.fecha(r.fecha, false) },
        {
          titulo: 'Visible',
          valor: (r) =>
            `<span class="estado ${r.visible ? 'ok' : 'mal'}">${r.visible ? 'Pública' : 'Oculta'}</span>`,
        },
      ],
      vacio: 'Aún no tienes reseñas.',
    });
    vista.addEventListener('cargado', (e) => {
      const p = e.detail.datos.promedio;
      $('#prom').innerHTML = p
        ? `<div class="kpis"><div class="kpi"><span>Calificación promedio</span><b>${p} / 5</b></div><div class="kpi"><span>Reseñas</span><b>${e.detail.datos.total}</b></div></div>`
        : '';
    });
  }

  /* ================= ADMINISTRACIÓN: negocios, pedidos y reseñas ================= */
  function vNegocios() {
    vista.innerHTML = cabecera(
      'Negocios',
      'Consulta todos los emprendimientos y suspende o reactiva su operación.',
    );
    const t = tablaGestion({
      cont: vista,
      ruta: '/admin/negocios/',
      filtros: `<select class="control" data-filtro="estado"><option value="">Todos los estados</option>${['Pendiente', 'Aprobado', 'Rechazado', 'Suspendido', 'Inactivo'].map((e) => `<option>${e}</option>`).join('')}</select>`,
      columnas: [
        {
          titulo: 'Negocio',
          valor: (n) =>
            `<b>${UB.esc(n.nombre_negocio)}</b><br><small class="texto-suave">📞 ${UB.esc(n.telefono_negocio)}</small>`,
        },
        {
          titulo: 'Propietario',
          valor: (n) => `${UB.esc(n.propietario)}<br><small class="texto-suave">${UB.esc(n.correo)}</small>`,
        },
        { titulo: 'Productos', clase: 'num', valor: (n) => n.productos },
        { titulo: 'Ofertas abiertas', clase: 'num', valor: (n) => n.publicaciones_activas },
        { titulo: 'Ventas', clase: 'num', valor: (n) => UB.dinero(n.ventas) },
        { titulo: 'Estado', valor: (n) => UB.estado(n.estado) },
      ],
      acciones: (n) =>
        '<button class="btn btn-borde btn-sm" data-editar>Editar</button>' +
        (n.estado === 'Aprobado'
          ? '<button class="btn btn-fantasma btn-sm" data-accion="Suspendido">Suspender</button>'
          : ['Suspendido', 'Inactivo'].includes(n.estado)
            ? '<button class="btn btn-borde btn-sm" data-accion="Aprobado">Reactivar</button>'
            : ''),
    });
    vista.addEventListener('cargado', (e) =>
      e.detail.caja.querySelectorAll('tbody tr').forEach((tr) => {
        const n = e.detail.datos.resultados[tr.dataset.i];
        tr.querySelectorAll('[data-accion]').forEach(
          (b) =>
            (b.onclick = () =>
              ejecutar(
                () =>
                  UB.api(`/admin/negocios/${n.id_negocio}/estado/`, {
                    metodo: 'POST',
                    datos: { estado: b.dataset.accion },
                  }),
                t.recargar,
              )),
        );
        tr.querySelector('[data-editar]').onclick = () =>
          formularioCajon({
            titulo: `Editar ${UB.esc(n.nombre_negocio)}`,
            campos: `<label class="campo"><span>Nombre del negocio</span><input name="nombre_negocio" required maxlength="100" value="${UB.esc(n.nombre_negocio)}"></label>
          <label class="campo"><span>Descripción</span><textarea name="descripcion_negocio" maxlength="1000">${UB.esc(n.descripcion_negocio || '')}</textarea></label>
          <label class="campo"><span>Teléfono</span><input name="telefono_negocio" maxlength="20" value="${UB.esc(n.telefono_negocio || '')}"></label>
          <p class="texto-suave">Queda registrado en la auditoría con los datos anteriores y los nuevos.</p>`,
            alGuardar: async (f) => {
              const r = await UB.api(`/admin/negocios/${n.id_negocio}/`, {
                metodo: 'PUT',
                datos: Object.fromEntries(new FormData(f)),
              });
              UB.aviso(r.mensaje);
              t.recargar();
            },
          });
      }),
    );
  }

  function vPedidosAdmin() {
    vista.innerHTML = cabecera(
      'Pedidos',
      'Consulta general de pedidos de toda la plataforma, con búsqueda y filtros.',
    );
    tablaGestion({
      cont: vista,
      ruta: '/admin/pedidos/',
      filtros: `<select class="control" data-filtro="estado"><option value="">Todos los estados</option>${ESTADOS_PEDIDO.map((e) => `<option>${e}</option>`).join('')}</select>`,
      columnas: [
        { titulo: 'N.º', valor: (p) => `<b>#${p.id_pedido}</b>` },
        {
          titulo: 'Publicación',
          valor: (p) =>
            `${UB.esc(p.titulo_publicacion)}<br><small class="texto-suave">${UB.esc(p.nombre_negocio)}</small>`,
        },
        { titulo: 'Comprador', valor: (p) => UB.esc(p.comprador) },
        { titulo: 'Creado', valor: (p) => UB.fecha(p.fecha_creacion_pedido) },
        { titulo: 'Estado', valor: (p) => UB.estado(p.estado) },
        { titulo: 'Total', clase: 'num', valor: (p) => UB.dinero(p.total) },
      ],
      vacio: 'No hay pedidos con esos filtros.',
    });
  }

  async function vResenasAdmin() {
    const inicio = await UB.api('/publico/inicio/');
    vista.innerHTML = cabecera(
      'Moderación de reseñas',
      'Modera lo que se publica en el detalle de cada producto. Ocultar no borra la reseña.',
    );
    const t = tablaGestion({
      cont: vista,
      ruta: '/admin/resenas/',
      filtros: `<select class="control" data-filtro="negocio"><option value="">Todos los negocios</option>${inicio.emprendimientos.map((n) => `<option value="${n.id_negocio}">${UB.esc(n.nombre_negocio)}</option>`).join('')}</select><select class="control" data-filtro="categoria"><option value="">Todas las categorías</option>${inicio.categorias.map((c) => `<option value="${c.id_categoria}">${UB.esc(c.nombre_categoria)}</option>`).join('')}</select><select class="control" data-filtro="visible"><option value="">Todos los estados</option><option value="si">Públicas</option><option value="no">Ocultas</option></select>`,
      columnas: [
        { titulo: 'Calificación', valor: (r) => estrellas(r.calificacion) },
        {
          titulo: 'Comentario',
          valor: (r) =>
            r.comentario ? `“${UB.esc(r.comentario)}”` : '<span class="texto-suave">Sin comentario</span>',
        },
        {
          titulo: 'Producto',
          valor: (r) =>
            `${UB.esc(r.nombre_producto)}<br><small class="texto-suave">${UB.esc(r.nombre_negocio)} · ${UB.esc(r.categoria)}</small><br><a href="catalogo.html?ver=${r.id_publicacion}">Ver publicación</a>`,
        },
        { titulo: 'Comprador', valor: (r) => UB.esc(r.comprador) },
        {
          titulo: 'Estado',
          valor: (r) =>
            `<span class="estado ${r.visible ? 'ok' : 'mal'}">${r.visible ? 'Pública' : 'Oculta'}</span>`,
        },
      ],
      acciones: (
        r,
      ) => `<button class="btn btn-fantasma btn-sm" data-accion="estado">${r.visible ? 'Ocultar' : 'Publicar'}</button>
        <button class="btn btn-fantasma btn-sm peligro" data-accion="eliminar" title="Eliminar">🗑</button>`,
      vacio: 'Todavía no hay reseñas.',
    });
    vista.addEventListener('cargado', (e) =>
      e.detail.caja.querySelectorAll('tbody tr').forEach((tr) => {
        const r = e.detail.datos.resultados[tr.dataset.i];
        tr.querySelector('[data-accion=estado]').onclick = () =>
          ejecutar(
            () => UB.api(`/admin/resenas/${r.id}/estado/`, { metodo: 'POST', datos: { visible: !r.visible } }),
            t.recargar,
          );
        tr.querySelector('[data-accion=eliminar]').onclick = () =>
          confirmar({
            titulo: 'Eliminar reseña',
            texto: `Se eliminará la reseña de <b>${UB.esc(r.comprador)}</b> sobre ${UB.esc(r.nombre_producto)}. Si solo quieres esconderla, usa “Ocultar”.`,
            alAceptar: async () => {
              const res = await UB.api(`/admin/resenas/${r.id}/`, { metodo: 'DELETE' });
              t.recargar();
              return res;
            },
          });
      }),
    );
  }

  /* ================= ADMINISTRACIÓN: ficha de usuario con roles ================= */
  async function fichaUsuario(id, recargar) {
    const u = await UB.api(`/admin/usuarios/${id}/`);
    const { el, f } = formularioCajon({
      titulo: `Usuario #${u.id_usuario}`,
      campos: `<p><b>${UB.esc(u.correo)}</b><br><small class="texto-suave">${UB.esc(u.tipo)} · ${u.verificado ? 'correo verificado' : 'correo sin verificar'} · cuenta ${u.activo ? 'activa' : 'suspendida'}</small></p>
        <div class="fila-campos"><label class="campo"><span>Nombres</span><input name="nombres_persona" required maxlength="100" value="${UB.esc(u.nombres_persona)}"></label>
        <label class="campo"><span>Apellidos</span><input name="apellidos_persona" required maxlength="100" value="${UB.esc(u.apellidos_persona)}"></label></div>
        <label class="campo"><span>Teléfono</span><input name="telefono_persona" maxlength="20" value="${UB.esc(u.telefono_persona || '')}"></label>
        <h3 style="margin-top:1.2rem">Roles de la cuenta</h3>
        <p class="texto-suave">Cada cambio se guarda al momento y queda en auditoría como CAMBIAR_ROL. El rol Emprendedor se otorga al aprobar un negocio.</p>
        <div class="roles-lista">${u.roles
          .map(
            (
              r,
            ) => `<label class="interruptor"><input type="checkbox" data-rol="${r.id_rol}" ${r.asignado ? 'checked' : ''}
          ${(r.nombre_rol === 'Emprendedor' && !u.tiene_negocio_aprobado && !r.asignado) || (u.id_usuario === yo.id_usuario && r.nombre_rol === 'Administrador') ? 'disabled' : ''}>
          <span>${UB.esc(r.nombre_rol)}</span></label>`,
          )
          .join('')}</div>
        <p class="texto-suave" style="margin-top:1rem">La contraseña nunca se muestra (solo existe su hash en la BD).</p>`,
      alGuardar: async (form) => {
        const r = await UB.api(`/admin/usuarios/${id}/`, {
          metodo: 'PUT',
          datos: Object.fromEntries(new FormData(form)),
        });
        UB.aviso(r.mensaje);
        recargar();
      },
    });
    el.querySelectorAll('[data-rol]').forEach(
      (c) =>
        (c.onchange = async () => {
          try {
            await ejecutar(() =>
              UB.api(`/admin/usuarios/${id}/roles/`, {
                metodo: 'POST',
                datos: { id_rol: Number(c.dataset.rol), activo: c.checked },
              }),
            );
            recargar();
          } catch {
            c.checked = !c.checked;
          }
        }),
    );
    return f;
  }

  /* ================= ADMINISTRACIÓN: permisos (roles × permisos) ================= */
  async function vPermisos() {
    const d = await UB.api('/admin/permisos/');
    const tiene = (r, p) => d.matriz.some((m) => m.id_rol === r && m.id_permiso === p && m.activo);
    vista.innerHTML =
      cabecera(
        'Permisos',
        'Marca una casilla para asignar un permiso a un rol. Desmárcala para retirarlo.',
        '<button class="btn btn-accion" id="nuevo">+ Nuevo permiso</button>',
      ) +
      `<div class="tabla-caja"><table class="tabla matriz"><thead><tr><th>Permiso</th>${d.roles.map((r) => `<th class="centro">${UB.esc(r.nombre_rol)}</th>`).join('')}<th>Estado</th><th class="acciones">Acciones</th></tr></thead>
        <tbody>${d.permisos
          .map(
            (
              p,
            ) => `<tr data-p="${p.id_permiso}"><td><b>${UB.esc(p.nombre_permiso)}</b><br><code>${UB.esc(p.codigo_permiso)}</code>
          ${p.descripcion_permiso ? `<br><small class="texto-suave">${UB.esc(p.descripcion_permiso)}</small>` : ''}</td>
          ${d.roles.map((r) => `<td class="centro"><input type="checkbox" class="check-grande" aria-label="${UB.esc(p.codigo_permiso)} para ${UB.esc(r.nombre_rol)}" data-rol="${r.id_rol}" ${tiene(r.id_rol, p.id_permiso) ? 'checked' : ''}></td>`).join('')}
          <td><span class="estado ${p.activo ? 'ok' : 'mal'}">${p.activo ? 'Activo' : 'Inactivo'}</span></td>
          <td class="acciones"><button class="btn btn-borde btn-sm" data-editar>Editar</button><button class="btn btn-fantasma btn-sm peligro" data-eliminar title="Eliminar" ${p.asignaciones ? 'disabled' : ''}>🗑</button></td></tr>`,
          )
          .join('')}</tbody></table></div>`;
    const form = (p = {}) =>
      formularioCajon({
        titulo: p.id_permiso ? 'Editar permiso' : 'Nuevo permiso',
        campos: `<label class="campo"><span>Código</span><input name="codigo_permiso" required maxlength="60" placeholder="EXPORTAR_REPORTES" value="${UB.esc(p.codigo_permiso || '')}" ${p.id_permiso ? 'disabled' : ''}>
          <small>${p.id_permiso ? 'El código no cambia porque identifica al permiso en el sistema.' : 'En mayúsculas y con guion bajo.'}</small></label>
        <label class="campo"><span>Nombre</span><input name="nombre_permiso" required maxlength="100" value="${UB.esc(p.nombre_permiso || '')}"></label>
        <label class="campo"><span>Descripción</span><input name="descripcion_permiso" maxlength="255" value="${UB.esc(p.descripcion_permiso || '')}"></label>
        ${p.id_permiso ? `<label class="casilla"><input type="checkbox" name="activo" ${p.activo ? 'checked' : ''}> Permiso activo</label>` : ''}`,
        alGuardar: async (f) => {
          const datos = Object.fromEntries(new FormData(f));
          if (p.id_permiso) datos.activo = f.activo.checked;
          const r = await UB.api(p.id_permiso ? `/admin/permisos/${p.id_permiso}/` : '/admin/permisos/', {
            metodo: p.id_permiso ? 'PUT' : 'POST',
            datos,
          });
          UB.aviso(r.mensaje);
          vPermisos();
        },
      });
    $('#nuevo').onclick = () => form();
    vista.querySelectorAll('tbody tr').forEach((tr) => {
      const p = d.permisos.find((x) => String(x.id_permiso) === tr.dataset.p);
      tr.querySelectorAll('[data-rol]').forEach(
        (c) =>
          (c.onchange = async () => {
            try {
              await ejecutar(() =>
                UB.api('/admin/permisos/asignar/', {
                  metodo: 'POST',
                  datos: { id_rol: Number(c.dataset.rol), id_permiso: p.id_permiso, activo: c.checked },
                }),
              );
            } catch {
              c.checked = !c.checked;
            }
          }),
      );
      tr.querySelector('[data-editar]').onclick = () => form(p);
      tr.querySelector('[data-eliminar]').onclick = () =>
        confirmar({
          titulo: 'Eliminar permiso',
          texto: `Se eliminará <b>${UB.esc(p.codigo_permiso)}</b>.`,
          alAceptar: async () => {
            const r = await UB.api(`/admin/permisos/${p.id_permiso}/`, { metodo: 'DELETE' });
            vPermisos();
            return r;
          },
        });
    });
  }

  /* ================= ADMINISTRACIÓN: reportes ================= */
  async function vReportes(tipo = 'pedidos') {
    const d = await UB.api(`/admin/reportes/?tipo=${tipo}`);
    const cols = d.filas.length ? Object.keys(d.filas[0]) : [];
    const esDinero = (k) => ['monto', 'ventas'].includes(k);
    const max = Math.max(1, ...d.filas.map((f) => Number(f[cols[cols.length - 1]]) || 0));
    vista.innerHTML =
      cabecera(
        'Reportes',
        'Consultas agregadas sobre la base de datos. Descarga en CSV para abrirlas en Excel.',
        '<button class="btn btn-accion" id="csv">⬇ Descargar CSV</button>',
      ) +
      `<div class="pestanas-estado">${Object.entries(d.tipos)
        .map(
          ([k, v]) => `<button class="chip ${k === tipo ? 'activo' : ''}" data-tipo="${k}">${UB.esc(v)}</button>`,
        )
        .join('')}</div>
      <div class="tarjeta"><h3>${UB.esc(d.titulo)}</h3>${
        d.filas.length
          ? `<table class="tabla"><thead><tr>${cols.map((c) => `<th>${UB.esc(c.replace(/_/g, ' '))}</th>`).join('')}<th></th></tr></thead>
        <tbody>${d.filas
          .map(
            (
              f,
            ) => `<tr>${cols.map((c) => `<td class="${typeof f[c] === 'number' || esDinero(c) ? 'num' : ''}">${esDinero(c) ? UB.dinero(f[c]) : UB.esc(f[c] ?? '—')}</td>`).join('')}
          <td style="width:28%"><span class="barra-dato" style="width:${Math.round((100 * (Number(f[cols[cols.length - 1]]) || 0)) / max)}%"></span></td></tr>`,
          )
          .join('')}</tbody></table>`
          : '<div class="vacio">Sin datos todavía.</div>'
      }</div>`;
    vista.querySelectorAll('[data-tipo]').forEach((b) => (b.onclick = () => vReportes(b.dataset.tipo)));
    $('#csv').onclick = async () => {
      try {
        await UB.descargar(`/admin/reportes/?tipo=${tipo}&formato=csv`, `unibite_reporte_${tipo}.csv`);
      } catch (e) {
        UB.aviso(e.message, 'mal');
      }
    };
  }

  /* ================= EMPRENDEDOR: validar entrega (PIN o QR) ================= */
  function vValidar() {
    vista.innerHTML =
      cabecera(
        'Validar entrega',
        'Escanea o pega el texto del QR del comprador, o escribe el número de pedido y su PIN. El código confirma la entrega y el pago se registra por separado.',
      ) +
      `<div class="dos-col"><div class="tarjeta">
          <div class="pestanas-estado"><button class="chip activo" data-modo="qr">Código QR</button><button class="chip" data-modo="pin">Pedido + PIN</button></div>
          <form id="f-validar" novalidate>
            <div data-panel="qr"><label class="campo"><span>Texto del QR</span><input class="control" name="qr" placeholder="UNIBITE:123:…" autocomplete="off"></label>
              <button type="button" id="lector" class="btn btn-sm btn-borde">Escanear con cámara</button> <label class="btn btn-sm btn-borde" id="cargar-qr">Leer foto de QR<input type="file" accept="image/*" capture="environment" hidden></label>
              <video muted playsinline hidden id="visor"></video>
              <p class="texto-suave" role="status" id="info-lector">También puedes pegar el texto de un lector externo o seleccionar Pedido + PIN.</p></div>
            <div data-panel="pin" hidden><div class="fila-campos"><label class="campo"><span>N.º de pedido</span><input class="control" name="id_pedido" inputmode="numeric" placeholder="#25"></label>
              <label class="campo"><span>PIN de 6 dígitos</span><input class="control pin" name="pin" inputmode="numeric" maxlength="6" placeholder="••••••"></label></div></div>
            <button class="btn btn-accion" id="validar-accion" style="width:100%">Revisar código QR</button>
          </form><div id="res-validar"></div></div>
        <div class="tarjeta"><h3>Entregas pendientes</h3><div id="por-entregar"><div class="cargando">Cargando…</div></div></div></div>`;
    let modo = 'qr';
    const boton = $('#lector'),
      visor = $('#visor'),
      info = $('#info-lector'),
      formulario = $('#f-validar');
    let camara,
      captura,
      sesionCamara = 0;
    function parar() {
      sesionCamara++;
      clearTimeout(captura);
      camara?.getTracks().forEach((t) => t.stop());
      camara = null;
      visor.srcObject = null;
      visor.hidden = true;
      boton.textContent = 'Escanear con cámara';
      window.removeEventListener('pagehide', parar);
      window.removeEventListener('hashchange', parar);
    }
    const foto = $('#cargar-qr input');
    foto.onchange = async () => {
      if (!foto.files[0]) return;
      if (!window.BarcodeDetector) {
        info.textContent = 'Este navegador no dispone de lectura de imágenes QR. Usa el PIN o un lector externo.';
        return;
      }
      try {
        const imagen = await createImageBitmap(foto.files[0]);
        const codigos = await new BarcodeDetector({ formats: ['qr_code'] }).detect(imagen);
        imagen.close();
        const qr = codigos.find((x) => /^UNIBITE:\d+:[^:\s]+$/.test(x.rawValue));
        if (!qr) throw Error();
        formulario.qr.value = qr.rawValue;
        info.textContent = 'QR leído. Revisa el pedido antes de confirmar.'; formulario.requestSubmit();
      } catch {
        info.textContent = 'No se pudo leer la imagen. Intenta otra foto o usa el PIN.';
      } finally {
        foto.value = '';
      }
    };
    if (!(window.BarcodeDetector && navigator.mediaDevices?.getUserMedia)) {
      boton.onclick = () => {
        info.textContent =
          'La cámara o el lector QR no están disponibles aquí. Para escanear se necesita un navegador compatible y acceso a la cámara. Usa el PIN o un lector externo.';
      };
    }
    if (window.BarcodeDetector && navigator.mediaDevices?.getUserMedia) {
      boton.hidden = false;
      boton.onclick = async () => {
        if (camara) {
          parar();
          info.textContent = 'Escaneo detenido.';
          return;
        }
        const ciclo = ++sesionCamara;
        boton.disabled = true;
        const fallo = () => {
          if (ciclo === sesionCamara) {
            parar();
            info.textContent = 'No se pudo usar la cámara. Pega el texto del QR o usa el PIN.';
          }
        };
        try {
          const detector = new BarcodeDetector({ formats: ['qr_code'] });
          window.addEventListener('pagehide', parar);
          window.addEventListener('hashchange', parar);
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: 'environment' } },
            audio: false,
          });
          if (ciclo !== sesionCamara || !visor.isConnected) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          camara = stream;
          visor.srcObject = camara;
          visor.hidden = false;
          await visor.play();
          if (ciclo !== sesionCamara) return;
          boton.textContent = 'Detener cámara';
          info.textContent = 'Enfoca el código del comprador.';
          async function leer() {
            if (ciclo !== sesionCamara) return;
            const codigos = await detector.detect(visor);
            if (ciclo !== sesionCamara) return;
            const qr = codigos.find((x) => /^UNIBITE:\d+:[^:\s]+$/.test(x.rawValue));
            if (qr) {
              formulario.qr.value = qr.rawValue;
              parar();
              info.textContent = 'QR leído. Revisa el pedido antes de confirmar.'; formulario.requestSubmit();
            } else captura = setTimeout(() => leer().catch(fallo), 260);
          }
          await leer();
        } catch {
          fallo();
        } finally {
          boton.disabled = false;
        }
      };
    }
    vista.querySelectorAll('[data-modo]').forEach(
      (b) =>
        (b.onclick = () => {
          parar();
          modo = b.dataset.modo; $('#res-validar').innerHTML=''; $('#validar-accion').textContent=modo==='qr'?'Revisar código QR':'Validar PIN y entregar';
          vista.querySelectorAll('[data-modo]').forEach((x) => x.classList.toggle('activo', x === b));
          vista.querySelectorAll('[data-panel]').forEach((p) => {
            p.hidden = p.dataset.panel !== modo;
          });
        }),
    );
    const pendientes = async () => {
      const d = await UB.api('/emprendedor/pedidos/?estado=Confirmado&tam=8');
      $('#por-entregar').innerHTML = d.resultados.length
        ? `<ul class="lista-simple">${d.resultados
            .map(
              (p) => `<li><span><b>#${p.id_pedido}</b> · ${UB.esc(p.comprador)}<br>
        <small class="texto-suave">${UB.esc(p.titulo_publicacion)} · ${UB.fecha(p.fecha_entrega_publicacion)}</small></span><button class="btn btn-sm btn-borde" data-usar="${p.id_pedido}">Usar</button></li>`,
            )
            .join('')}</ul>`
        : '<div class="vacio">No hay pedidos confirmados por entregar.</div>';
      vista.querySelectorAll('[data-usar]').forEach(
        (b) =>
          (b.onclick = () => {
            vista.querySelector('[data-modo=pin]').click();
            $('#f-validar').id_pedido.value = b.dataset.usar;
            $('#f-validar').pin.focus();
          }),
      );
    };
    $('#f-validar').onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target;
      parar();
      const datos =
        modo === 'qr'
          ? { codigo: f.qr.value.trim() }
          : { id_pedido: f.id_pedido.value.trim(), codigo: f.pin.value.trim() };
      if(modo==='qr'){
        if(!/^UNIBITE:\d+:[^:\s]+$/.test(datos.codigo)){ $('#res-validar').innerHTML='<div class="banner rojo">Escanea un QR válido para continuar.</div>'; return; }
        try{
          const id=datos.codigo.split(':')[1];
          const pedido=await UB.api(`/emprendedor/pedidos/${id}/`);
          $('#res-validar').innerHTML=`<div class="tarjeta revision-qr"><h3>Pedido identificado</h3><p><b>#${pedido.id_pedido} · ${UB.esc(pedido.comprador)}</b></p><p>${UB.esc(pedido.titulo_publicacion)}</p><p>${UB.estado(pedido.estado)}</p><small>El código se comprobará al confirmar.</small><p><button type="button" class="btn btn-accion" id="confirmar-qr">Confirmar entrega</button></p></div>`;
          $('#confirmar-qr').onclick=async()=>{try{const r=await UB.api('/emprendedor/entregas/validar/',{metodo:'POST',datos});$('#res-validar').innerHTML=`<div class="banner verde">${UB.esc(r.mensaje)}</div>`;f.reset();pendientes()}catch(err){$('#res-validar').innerHTML=`<div class="banner rojo">${UB.esc(err.message)}</div>`}};
        }catch(err){$('#res-validar').innerHTML=`<div class="banner rojo">${UB.esc(err.message)}</div>`}return;
      }
      try {
        const r = await UB.api('/emprendedor/entregas/validar/', { metodo: 'POST', datos });
        $('#res-validar').innerHTML = `<div class="banner verde"><span>✅ ${UB.esc(r.mensaje)}</span></div>`;
        f.reset();
        info.textContent = 'Listo para la siguiente entrega.';
        pendientes();
      } catch (err) {
        $('#res-validar').innerHTML = `<div class="banner rojo"><span>❌ ${UB.esc(err.message)}</span></div>`;
      }
    };
    pendientes();
  }

  /* ================= EMPRENDEDOR: análisis de ventas ================= */
  async function vAnalisis() {
    const d = await UB.api('/emprendedor/analisis/');
    const maxDia = Math.max(1, ...d.por_dia.map((x) => Number(x.ventas)));
    const maxProd = Math.max(1, ...d.por_producto.map((x) => Number(x.ventas)));
    vista.innerHTML =
      cabecera(
        'Análisis de ventas',
        'Calculado con pedidos entregados reales (vista vw_pedidos_entregados y fn_calcular_ventas_emprendedor).',
      ) +
      `<div class="kpis"><div class="kpi"><span>Ventas entregadas (total)</span><b>${UB.dinero(d.ventas_totales)}</b><small>fn_calcular_ventas_emprendedor</small></div>
        <div class="kpi"><span>Últimos 14 días</span><b>${UB.dinero(d.por_dia.reduce((a, x) => a + Number(x.ventas), 0))}</b><small>${d.por_dia.reduce((a, x) => a + Number(x.pedidos), 0)} pedido(s)</small></div>
        <div class="kpi estimacion"><span>Estimación próxima semana</span><b>${UB.dinero(d.estimacion.ventas_semana)}</b><small>≈ ${d.estimacion.pedidos_semana} pedido(s) · referencia</small></div></div>
      <div class="tarjeta" style="margin-bottom:1.2rem"><h3>Ventas por día (14 días)</h3>
        <div class="grafico-barras" role="img" aria-label="Ventas por día">${d.por_dia
          .map(
            (x) => `<div class="gb-col" title="${UB.fecha(x.dia, false)}: ${UB.dinero(x.ventas)}">
          <span class="gb-valor">${Number(x.ventas) ? UB.dinero(x.ventas) : ''}</span><span class="gb-barra" style="height:${Math.round((100 * Number(x.ventas)) / maxDia)}%"></span>
          <span class="gb-eje">${new Date(x.dia + 'T12:00').toLocaleDateString('es-EC', { day: 'numeric', month: 'short' })}</span></div>`,
          )
          .join('')}</div>
        <p class="texto-suave" style="margin-top:.8rem">ℹ️ ${UB.esc(d.estimacion.metodo)}</p></div>
      <div class="dos-col"><div class="tarjeta"><h3>Productos que más venden</h3>${
        d.por_producto.length
          ? d.por_producto
              .map(
                (p) => `
          <div class="barra-fila"><span>${UB.esc(p.producto)} <small class="texto-suave">· ${p.unidades} u.</small></span><b>${UB.dinero(p.ventas)}</b>
          <span class="barra-dato" style="width:${Math.round((100 * Number(p.ventas)) / maxProd)}%"></span></div>`,
              )
              .join('')
          : '<div class="vacio">Aún no hay ventas entregadas.</div>'
      }</div>
        <div class="tarjeta"><h3>Pedidos por estado</h3><ul class="lista-simple">${d.por_estado.map((e) => `<li>${UB.estado(e.estado)}<b>${e.pedidos}</b></li>`).join('') || '<li>Sin pedidos</li>'}</ul></div></div>`;
  }

  /* ================= ADMINISTRACIÓN: configurar la página principal ================= */
  const NOMBRE_SECCION = {
    heroe: 'Portada (héroe)',
    destacados: 'Platos destacados',
    recomendaciones: 'Recomendaciones',
    emprendimientos: 'Emprendimientos',
    puntos_entrega: 'Puntos de entrega',
    emprende: 'Invitación a emprender',
    pie: 'Pie de página',
  };
  const USA_IMAGEN = { heroe: 2, emprende: 1 };
  const USA_BOTON = ['heroe', 'destacados', 'emprende'];

  async function vLanding(pestana = 'secciones') {
    const d = await UB.api('/admin/landing/');
    vista.innerHTML =
      cabecera(
        'Página principal',
        'Configura lo que ve el público en index.html: textos, imágenes, platos y recomendaciones. ' +
          (UB.sinServidor
            ? 'Sin servidor se guarda en este navegador; con servidor, en PostgreSQL (migración 002).'
            : 'Se guarda en PostgreSQL (migración 002).'),
        `<span>${d.borrador ? '<span class="estado alerta">Cambios sin publicar</span>' : ''} <button class="btn btn-borde" id="descartar-landing" ${d.borrador ? '' : 'disabled'}>Descartar borrador</button> <button class="btn" id="publicar-landing" ${d.borrador ? '' : 'disabled'}>Publicar cambios</button> <a class="btn btn-borde" href="index.html" target="_blank" rel="noopener">Abrir página pública ↗</a></span>`,
      ) +
      `<div class="pestanas-estado">${[
        ['secciones', '🧩 Secciones y textos'],
        ['destacados', '🍽️ Platos destacados'],
        ['recomendaciones', '💡 Recomendaciones'],
        ['vista', '👀 Vista previa'],
      ]
        .map(([k, t]) => `<button class="chip ${k === pestana ? 'activo' : ''}" data-pest="${k}">${t}</button>`)
        .join('')}</div><div id="pest"></div>`;
    $('#publicar-landing').onclick = () =>
      ejecutar(
        () => UB.api('/admin/landing/publicar/', { metodo: 'POST' }),
        () => vLanding(pestana),
      );
    $('#descartar-landing').onclick = () => {
      if (confirm('¿Descartar todos los cambios guardados en borrador?'))
        ejecutar(
          () => UB.api('/admin/landing/descartar/', { metodo: 'POST' }),
          () => vLanding(pestana),
        );
    };
    vista.querySelectorAll('[data-pest]').forEach((b) => (b.onclick = () => vLanding(b.dataset.pest)));
    const caja = $('#pest');

    const selectorImagen = (nombre, valor) => `<div class="campo selector-imagen" data-img="${nombre}">
        <span>${nombre === 'imagen_secundaria' ? 'Imagen secundaria' : 'Imagen'}</span>
        <div class="img-actual">${valor ? `<img src="${UB.esc(valor.startsWith('assets/') || valor.startsWith('/') ? valor : '/media/' + valor)}" alt="">` : '<span class="texto-suave">Sin imagen</span>'}</div>
        <input type="hidden" name="${nombre}" value="${UB.esc(valor || '')}">
        <div class="fotos-incluidas">${d.fotos_incluidas.map((f) => `<button type="button" class="foto-op ${f === valor ? 'activa' : ''}" data-foto="${UB.esc(f)}" title="${UB.esc(f)}"><img src="${UB.esc(f)}" alt=""></button>`).join('')}</div>
        <div class="fila-acciones"><label class="btn btn-borde btn-sm">Subir imagen<input type="file" accept="image/jpeg,image/png,image/webp" hidden data-subir></label>
          <button type="button" class="btn btn-fantasma btn-sm" data-quitar>Quitar</button></div></div>`;
    const activarSelectores = (el) =>
      el.querySelectorAll('[data-img]').forEach((sel) => {
        const input = sel.querySelector('input[type=hidden]');
        const pintar = (ruta, url) => {
          input.value = ruta;
          sel.querySelector('.img-actual').innerHTML = ruta
            ? `<img src="${UB.esc(url || ruta)}" alt="">`
            : '<span class="texto-suave">Sin imagen</span>';
          sel.querySelectorAll('.foto-op').forEach((b) => b.classList.toggle('activa', b.dataset.foto === ruta));
        };
        sel.querySelectorAll('[data-foto]').forEach((b) => (b.onclick = () => pintar(b.dataset.foto)));
        sel.querySelector('[data-quitar]').onclick = () => pintar('');
        sel.querySelector('[data-subir]').onchange = async (e) => {
          const fd = new FormData();
          fd.append('imagen', e.target.files[0]);
          try {
            const r = await UB.api('/admin/landing/imagen/', { metodo: 'POST', formulario: fd });
            pintar(r.ruta, r.url);
            UB.aviso('Imagen subida. Guarda para aplicarla.');
          } catch (err) {
            UB.aviso(err.message, 'mal');
          }
        };
      });

    if (pestana === 'secciones') {
      caja.innerHTML = `<p class="texto-suave">Guarda los cambios en borrador y pulsa Publicar cambios para mostrarlos al público.</p>
        <div class="tabla-caja"><table class="tabla"><thead><tr><th>Orden</th><th>Sección</th><th>Título que se muestra</th><th>Visible</th><th>Última edición</th><th class="acciones">Acciones</th></tr></thead>
        <tbody>${d.secciones
          .map(
            (
              s,
              i,
            ) => `<tr data-i="${i}"><td class="num">${s.orden}</td><td><b>${NOMBRE_SECCION[s.clave] || s.clave}</b><br><code>${s.clave}</code></td>
          <td>${UB.esc(s.titulo)}${s.imagen_url ? '<br><small class="texto-suave">🖼️ con imagen</small>' : ''}</td>
          <td><label class="interruptor"><input type="checkbox" data-visible ${s.visible ? 'checked' : ''}><span></span></label></td>
          <td><small>${UB.relativo(s.actualizado)}</small></td>
          <td class="acciones"><button class="btn btn-sm btn-fantasma" data-subir-orden ${i === 0 ? 'disabled' : ''} title="Subir">↑</button><button class="btn btn-sm btn-fantasma" data-bajar ${i === d.secciones.length - 1 ? 'disabled' : ''} title="Bajar">↓</button>
            <button class="btn btn-borde btn-sm" data-editar>Editar</button></td></tr>`,
          )
          .join('')}</tbody></table></div>`;
      const guardar = (s, cambios) =>
        UB.api(`/admin/landing/secciones/${s.id}/`, { metodo: 'PUT', datos: { ...s, ...cambios } });
      caja.querySelectorAll('tbody tr').forEach((tr) => {
        const i = Number(tr.dataset.i),
          s = d.secciones[i];
        tr.querySelector('[data-visible]').onchange = (e) =>
          ejecutar(
            () => guardar(s, { visible: e.target.checked }),
            () => vLanding('secciones'),
          ).catch(() => {
            e.target.checked = !e.target.checked;
          });
        const mover = async (j) => {
          const o = d.secciones[j];
          await guardar(s, { orden: o.orden });
          await ejecutar(
            () => guardar(o, { orden: s.orden }),
            () => vLanding('secciones'),
          );
        };
        tr.querySelector('[data-subir-orden]').onclick = () => mover(i - 1);
        tr.querySelector('[data-bajar]').onclick = () => mover(i + 1);
        tr.querySelector('[data-editar]').onclick = () => {
          const { el } = formularioCajon({
            titulo: `Editar: ${NOMBRE_SECCION[s.clave]}`,
            textoBoton: 'Guardar borrador',
            campos: `<label class="campo"><span>Etiqueta (texto pequeño sobre el título)</span><input name="etiqueta" maxlength="80" value="${UB.esc(s.etiqueta || '')}"></label>
              <label class="campo"><span>Título</span><input name="titulo" required maxlength="150" value="${UB.esc(s.titulo)}">${s.clave === 'heroe' ? '<small>Lo que va después de la última coma se resalta, como en el diseño.</small>' : ''}</label>
              <label class="campo"><span>${s.clave === 'pie' ? 'Texto legal' : 'Subtítulo / texto'}</span><textarea name="subtitulo" maxlength="500">${UB.esc(s.subtitulo || '')}</textarea></label>
              ${
                USA_BOTON.includes(s.clave)
                  ? `<div class="fila-campos"><label class="campo"><span>Texto del botón</span><input name="texto_boton" maxlength="60" value="${UB.esc(s.texto_boton || '')}"></label>
                <label class="campo"><span>Enlace del botón</span><input name="enlace_boton" maxlength="250" placeholder="catalogo.html" value="${UB.esc(s.enlace_boton || '')}"></label></div>`
                  : ''
              }
              ${USA_IMAGEN[s.clave] ? selectorImagen('imagen', s.imagen) : ''}${USA_IMAGEN[s.clave] === 2 ? selectorImagen('imagen_secundaria', s.imagen_secundaria) : ''}
              <label class="casilla"><input type="checkbox" name="visible" ${s.visible ? 'checked' : ''}> Mostrar esta sección</label>`,
            alGuardar: async (f) => {
              const datos = { ...s, ...Object.fromEntries(new FormData(f)), visible: f.visible.checked };
              const r = await UB.api(`/admin/landing/secciones/${s.id}/`, { metodo: 'PUT', datos });
              UB.aviso(r.mensaje);
              vLanding('secciones');
            },
          });
          activarSelectores(el);
          const form = el.querySelector('#f-cajon');
          let modificado = false;
          const marcar = () => {
            modificado = true;
          };
          form.addEventListener('input', marcar);
          form.addEventListener('change', marcar);
          el.querySelectorAll('[data-foto],[data-quitar]').forEach((b) => b.addEventListener('click', marcar));
          const salir = (e) => {
            if (!el.isConnected || !el.classList.contains('abierto')) {
              limpiar();
              return;
            }
            const objetivo = e.target.closest('[data-cerrar],a[href],.velo,[data-pest]');
            if (!objetivo || !modificado) return;
            if (!confirm('Hay cambios sin guardar. ¿Deseas descartarlos?')) {
              e.preventDefault();
              e.stopImmediatePropagation();
            } else limpiar();
          };
          const alSalir = (e) => {
            if (modificado && form.isConnected && el.classList.contains('abierto')) {
              e.preventDefault();
              e.returnValue = '';
            }
          };
          function limpiar() {
            document.removeEventListener('click', salir, true);
            document.removeEventListener('keydown', tecla, true);
            window.removeEventListener('beforeunload', alSalir);
          }
          document.addEventListener('click', salir, true);
          window.addEventListener('beforeunload', alSalir);
          const tecla = (e) => {
            if (!form.isConnected || !el.classList.contains('abierto')) {
              limpiar();
              return;
            }
            if (e.key === 'Escape' && modificado && !confirm('Hay cambios sin guardar. ¿Deseas descartarlos?')) {
              e.preventDefault();
              e.stopImmediatePropagation();
            } else if (e.key === 'Escape') document.removeEventListener('keydown', tecla, true);
          };
          document.addEventListener('keydown', tecla, true);
        };
      });
    }

    if(pestana==='destacados'){
      const {config,filas,hayVentas}=d.automaticos;
      caja.innerHTML=`<div class="tarjeta"><h3>Productos destacados automáticos</h3><p>Se ordenan por unidades de pedidos entregados en el período elegido. Solo se muestran publicaciones disponibles.</p>
      <form id="config-destacados"><label class="campo"><span>Título cuando hay ventas</span><input name="titulo" maxlength="150" required value="${UB.esc(config.titulo)}"></label>
      <div class="fila-campos"><label class="campo"><span>Período en días</span><input type="number" name="dias" min="1" step="1" required value="${config.dias}"></label><label class="campo"><span>Cantidad máxima de productos</span><input type="number" name="cantidad" min="1" step="1" required value="${config.cantidad}"></label></div>
      <div class="pestanas-estado" aria-label="Períodos rápidos">${[7,15,30].map(n=>`<button type="button" class="chip ${config.dias===n?'activo':''}" data-dias="${n}">${n} días</button>`).join('')}</div>
      <label class="casilla"><input type="checkbox" name="visible" ${config.visible?'checked':''}> Mostrar la sección en inicio</label>
      <p>Sin ventas en ese período, se muestran publicaciones recientes bajo el título «Descubre estos productos».</p><button class="btn btn-accion">Guardar borrador</button></form></div>
      <div class="tarjeta" style="margin-top:16px"><h3>Selección actual del borrador</h3><p>${hayVentas?'Productos con ventas en el período':'Sin ventas en el período · se muestran publicaciones recientes'}</p>${filas.length?'<ul class="lista-simple">'+filas.map(x=>`<li><span><b>${UB.esc(x.nombre_producto)}</b> · ${UB.esc(x.nombre_negocio)}</span><span>${hayVentas?x.unidades+' unidades vendidas':'Disponible'}</span></li>`).join('')+'</ul>':'<p>No hay publicaciones disponibles.</p>'}</div>`;
      const form=$('#config-destacados');caja.querySelectorAll('[data-dias]').forEach(b=>b.onclick=()=>{form.dias.value=b.dataset.dias;caja.querySelectorAll('[data-dias]').forEach(x=>x.classList.toggle('activo',x===b));});
      form.dias.oninput=()=>caja.querySelectorAll('[data-dias]').forEach(x=>x.classList.toggle('activo',x.dataset.dias===form.dias.value));
      form.onsubmit=async e=>{e.preventDefault();if(!form.reportValidity())return;try{const r=await UB.api('/admin/landing/config-destacados/',{metodo:'PUT',datos:{dias:form.dias.value,cantidad:form.cantidad.value,titulo:form.titulo.value,visible:form.visible.checked}});UB.aviso(r.mensaje);vLanding('destacados');}catch(err){UB.aviso(err.message,'mal')}};
    }

    if (pestana === 'recomendaciones') {
      caja.innerHTML = `<div class="herramientas"><span class="texto-suave">Consejos o reseñas destacadas que aparecen en la página principal.</span>
          <button class="btn btn-accion" id="nueva-reco" style="margin-left:auto">+ Nueva recomendación</button></div>
        <div class="tabla-caja"><table class="tabla"><thead><tr><th>Orden</th><th></th><th>Recomendación</th><th>Autor</th><th>Producto</th><th>Visible</th><th class="acciones">Acciones</th></tr></thead>
        <tbody>${
          d.recomendaciones
            .map(
              (
                r,
                i,
              ) => `<tr data-i="${i}"><td class="num">${r.orden}</td><td style="font-size:1.5rem">${UB.esc(r.icono || '💬')}</td>
          <td><b>${UB.esc(r.titulo)}</b><br><small class="texto-suave">${UB.esc(r.texto)}</small></td><td>${UB.esc(r.autor || '—')}</td><td>${UB.esc(r.nombre_producto || '—')}</td>
          <td><label class="interruptor"><input type="checkbox" data-visible ${r.visible ? 'checked' : ''}><span></span></label></td>
          <td class="acciones"><button class="btn btn-borde btn-sm" data-editar>Editar</button><button class="btn btn-fantasma btn-sm peligro" data-eliminar title="Eliminar">🗑</button></td></tr>`,
            )
            .join('') ||
          '<tr><td colspan="7"><div class="vacio">Sin recomendaciones: la sección no se mostrará.</div></td></tr>'
        }</tbody></table></div>`;
      const form = (r = {}) =>
        formularioCajon({
          titulo: r.id ? 'Editar recomendación' : 'Nueva recomendación',
          campos: `<div class="fila-campos"><label class="campo" style="max-width:110px"><span>Ícono</span><input name="icono" maxlength="8" value="${UB.esc(r.icono || '💡')}"></label>
          <label class="campo"><span>Título</span><input name="titulo" required maxlength="120" value="${UB.esc(r.titulo || '')}"></label></div>
          <label class="campo"><span>Texto</span><textarea name="texto" required maxlength="400">${UB.esc(r.texto || '')}</textarea></label>
          <div class="fila-campos"><label class="campo"><span>Autor (opcional)</span><input name="autor" maxlength="100" value="${UB.esc(r.autor || '')}"></label>
          <label class="campo"><span>Producto relacionado (opcional)</span><select name="id_producto"><option value="">Ninguno</option>${d.productos.map((p) => `<option value="${p.id_producto}" ${p.id_producto === r.id_producto ? 'selected' : ''}>${UB.esc(p.nombre_producto)} · ${UB.esc(p.nombre_negocio)}</option>`).join('')}</select></label></div>
          <div class="fila-campos"><label class="campo"><span>Orden</span><input type="number" name="orden" min="0" value="${r.orden ?? d.recomendaciones.length + 1}"></label>
          <label class="casilla" style="align-self:center"><input type="checkbox" name="visible" ${r.visible !== false ? 'checked' : ''}> Visible</label></div>`,
          alGuardar: async (f) => {
            const datos = { ...Object.fromEntries(new FormData(f)), visible: f.visible.checked };
            const res = await UB.api(
              r.id ? `/admin/landing/recomendaciones/${r.id}/` : '/admin/landing/recomendaciones/',
              { metodo: r.id ? 'PUT' : 'POST', datos },
            );
            UB.aviso(res.mensaje);
            vLanding('recomendaciones');
          },
        });
      $('#nueva-reco').onclick = () => form();
      caja.querySelectorAll('tbody tr[data-i]').forEach((tr) => {
        const r = d.recomendaciones[tr.dataset.i];
        tr.querySelector('[data-visible]').onchange = (e) =>
          ejecutar(
            () =>
              UB.api(`/admin/landing/recomendaciones/${r.id}/`, {
                metodo: 'PUT',
                datos: { visible: e.target.checked },
              }),
            () => vLanding('recomendaciones'),
          );
        tr.querySelector('[data-editar]').onclick = () => form(r);
        tr.querySelector('[data-eliminar]').onclick = () =>
          confirmar({
            titulo: 'Eliminar recomendación',
            texto: `Se eliminará <b>${UB.esc(r.titulo)}</b>.`,
            alAceptar: async () => {
              const res = await UB.api(`/admin/landing/recomendaciones/${r.id}/`, { metodo: 'DELETE' });
              vLanding('recomendaciones');
              return res;
            },
          });
      });
    }

    if (pestana === 'vista') {
      caja.innerHTML = `<div class="tarjeta" style="padding:0;overflow:hidden"><div class="vista-previa-barra"><span>●</span><span>●</span><span>●</span><code>index.html</code>
          <button class="btn btn-fantasma btn-sm" id="recargar-vp" style="margin-left:auto">↻ Recargar</button></div>
        <iframe id="vp" src="index.html?vista=previa" title="Vista previa de la página principal" class="vista-previa"></iframe></div>`;
      $('#recargar-vp').onclick = () => {
        $('#vp').src = 'index.html?t=' + Date.now();
      };
    }
  }

  /* ---------------- Enrutador ---------------- */
  const RUTAS = {
    inicio: ['Inicio', vInicio],
    'mis-pedidos': ['Mis pedidos', vMisPedidos],
    emprender: ['Emprender', vEmprender],
    perfil: ['Mi perfil', vPerfil],
    ...(esEmprendedor
      ? {
          negocio: ['Mi negocio', vNegocio],
          productos: ['Productos', vProductos],
          publicaciones: ['Publicaciones', vPublicaciones],
          pedidos: ['Pedidos recibidos', () => vPedidos()],
          'datos-negocio': ['Mi emprendimiento', vDatosNegocio],
          resenas: ['Reseñas', vResenas],
          validar: ['Validar entrega', vValidar],
          analisis: ['Análisis de ventas', vAnalisis],
        }
      : {}),
    ...(es('Administrador')
      ? {
          casos: ['Reportes de publicaciones', vCasos],
          admin: ['Panel general', vAdmin],
          solicitudes: ['Solicitudes', vSolicitudes],
          negocios: ['Negocios', vNegocios],
          'pedidos-admin': ['Pedidos', vPedidosAdmin],
          'resenas-admin': ['Reseñas', vResenasAdmin],
          modalidades: ['Modalidades de pago', () => vCatalogo('modalidades')],
          categorias: ['Categorías', () => vCatalogo('categorias')],
          lugares: ['Puntos de entrega', () => vCatalogo('lugares')],
          carreras: ['Carreras', () => vCatalogo('carreras')],
          documentos: ['Documentos legales', vDocumentos],
          usuarios: ['Usuarios y roles', vUsuarios],
          auditoria: ['Auditoría', vAuditoria],
          landing: ['Página principal', vLanding],
          permisos: ['Permisos', vPermisos],
          reportes: ['Reportes', vReportes],
        }
      : {}),
  };
  async function navegar() {
    const ruta =
      location.hash.replace('#/', '') ||
      (es('Administrador') ? 'admin' : esEmprendedor ? 'pedidos' : 'mis-pedidos');
    if (ruta === 'inicio') {
      location.href = 'index.html';
      return;
    }
    document.body.dataset.ruta = ruta;
    document.body.classList.toggle('personal', ['mis-pedidos', 'perfil', 'emprender'].includes(ruta));
    document.querySelector('.cajon.abierto [data-cerrar]')?.click();
    const [titulo, fn] = RUTAS[ruta] || RUTAS.inicio;
    document.querySelectorAll('[data-ruta]').forEach((a) => a.classList.toggle('activo', a.dataset.ruta === ruta));
    $('#migas').innerHTML = `UniBite / <b>${titulo}</b>`;
    document.title = `${titulo} · UniBite`;
    cerrarMenu();
    // Se reemplaza el contenedor para descartar los eventos de la pantalla anterior.
    window.scrollTo(0, 0);
    const nueva = vista.cloneNode(false);
    vista.replaceWith(nueva);
    vista = nueva;
    vista.innerHTML = '<div class="cargando">Cargando…</div>';
    try {
      await fn();
    } catch (e) {
      vista.innerHTML = `<div class="vacio">${UB.esc(e.message)}</div>`;
    }
    vista.focus({ preventScroll: true });
  }
  window.addEventListener('hashchange', navegar);
  Campus.pedido = (id, venta) => (venta ? detallePedidoVendedor(id, navegar) : detallePedidoComprador(id));
  navegar().then(() => {
    const id = Number(sessionStorage.getItem('unibite.abrirPedido'));
    sessionStorage.removeItem('unibite.abrirPedido');
    if (id && ['#/mis-pedidos', '#/pedidos'].includes(location.hash))
      Campus.pedido(id, location.hash === '#/pedidos').catch((e) => UB.aviso(e.message, 'mal'));
  });
})();

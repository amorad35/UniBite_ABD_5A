/* Catálogo público: búsqueda, filtros y paginación en el servidor (escala a miles de publicaciones). */
(async () => {
  const $ = (s) => document.querySelector(s);
  const url = new URLSearchParams(location.search);
  const estado = {
    q: url.get('q') || '',
    categoria: url.get('categoria') || '',
    lugar: url.get('lugar') || '',
    negocio: url.get('negocio') || '',
    carrera: url.get('carrera') || '',
    facultad: UB.sinServidor?'':url.get('facultad') || '',
    tam: 18,
    favoritos: url.get('favoritos') || '',
    orden: 'relevancia',
    pagina: 1,
  };
  $('#q').value = estado.q;
  const sesion = await UB.sesionActual();
  if (!sesion || !UB.sinServidor) estado.favoritos = '';
  $('#f-toggle').onclick = () =>
    $('#f-toggle').setAttribute('aria-expanded', String($('.filtros').classList.toggle('ver')));
  let inicio;
  try { inicio = await UB.api('/publico/inicio/'); }
  catch (err) {
    $('#resultados').innerHTML = `<p class="vacio">No se pudo cargar el catálogo: ${UB.esc(err.message)}</p>`;
    $('#pag').textContent = '';
    return;
  }
  function pintarFiltros() {
    $('#f-categorias').innerHTML = [
      `<button class="chip ${!estado.categoria ? 'activo' : ''}" data-cat="">Todas</button>`,
      ...inicio.categorias.map(
        (c) =>
          `<button class="chip ${String(c.id_categoria) === estado.categoria ? 'activo' : ''}" data-cat="${c.id_categoria}">${UB.esc(c.nombre_categoria)}</button>`,
      ),
    ].join('');
    $('#f-lugares').innerHTML = [
      `<button class="chip ${!estado.lugar ? 'activo' : ''}" data-lugar="">Todos</button>`,
      ...inicio.lugares.map(
        (l) =>
          `<button class="chip ${l.nombre_lugar_entrega === estado.lugar ? 'activo' : ''}" data-lugar="${UB.esc(l.nombre_lugar_entrega)}">${UB.esc(l.nombre_lugar_entrega)}</button>`,
      ),
    ].join('');
    document.querySelectorAll('[data-cat]').forEach(
      (b) =>
        (b.onclick = () => {
          estado.categoria = b.dataset.cat;
          estado.pagina = 1;
          pintarFiltros();
          cargar();
        }),
    );
    document.querySelectorAll('[data-lugar]').forEach(
      (b) =>
        (b.onclick = () => {
          estado.lugar = b.dataset.lugar;
          estado.pagina = 1;
          pintarFiltros();
          cargar();
        }),
    );
    const neg = inicio.emprendimientos.find((n) => String(n.id_negocio) === estado.negocio);
    $('#titulo-catalogo').textContent = estado.favoritos
      ? 'Favoritos'
      : neg
        ? neg.nombre_negocio
        : '¿Qué se te antoja?';
  }

  let version = 0,
    ocupado = false,
    mas = false;
  const observador =
    window.IntersectionObserver &&
    new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && mas && !ocupado) cargar(true);
      },
      { rootMargin: '280px' },
    );
  async function cargar(anexar = false) {
    if (anexar && (!mas || ocupado)) return;
    if (!anexar) {
      version++;
      estado.pagina = 1;
      $('#resultados').replaceChildren();
    }
    const actual = version;
    ocupado = true;
    observador?.disconnect();
    const p = new URLSearchParams({ pagina: estado.pagina, orden: estado.orden, tam: estado.tam });
    for (const k of ['q', 'categoria', 'lugar', 'negocio', 'carrera', 'facultad', 'favoritos'])
      if (estado[k]) p.set(k, estado[k]);
    $('#pag').textContent = 'Cargando…';
    try {
      const d = await UB.api('/publico/publicaciones/?' + p);
      if (actual !== version) return;
      $('#resumen').textContent = d.total + ' ' + (d.total === 1 ? 'oferta disponible' : 'ofertas disponibles');
      $('#resultados').insertAdjacentHTML(
        'beforeend',
        d.resultados.map(tarjeta).join('') || '<p class="vacio">No hay ofertas que coincidan.</p>',
      );
      mas = d.pagina < d.paginas;
      estado.pagina++;
      $('#pag').innerHTML = mas
        ? '<button class="btn btn-borde btn-sm">Cargar más</button>'
        : d.total > estado.tam
          ? 'Ya viste todas las ofertas.'
          : '';
      if (mas) {
        $('#pag button').onclick = () => cargar(true);
        observador?.observe($('#pag'));
      }
    } catch (err) {
      if (actual === version) {
        $('#pag').textContent = err.message;
        mas = false;
      }
    } finally {
      if (actual === version) ocupado = false;
    }
  }
  $('#resultados').onclick = async (e) => {
    const card = e.target.closest('[data-pub]');
    if (!card) return;
    const fav = e.target.closest('.guardar');
    if (!fav) return verPublicacion(card.dataset.pub);
    const r = await UB.api('/comprador/favoritos/', { metodo: 'POST', datos: { id: card.dataset.pub } });
    sesion.favoritos = r.favoritos;
    fav.setAttribute('aria-pressed', String(r.favoritos.includes(+card.dataset.pub)));
    if (estado.favoritos) cargar();
  };
  $('#resultados').onkeydown = (e) => {
    if (e.key === 'Enter' && e.target.matches('[data-pub]')) verPublicacion(e.target.dataset.pub);
  };
  function tarjeta(p) {
    const disp = p.cantidad_disponible;
    const sello = disp != null && disp <= 10 ? `<span class="sello">¡Quedan ${disp}!</span>` : '';
    return `<article class="comanda" tabindex="0" data-pub="${p.id_publicacion}" aria-label="${UB.esc(p.titulo_publicacion)}">
      ${sesion && UB.sinServidor ? `<button class="guardar" title="Guardar en favoritos" aria-label="Guardar en favoritos" aria-pressed="${sesion.favoritos?.includes(p.id_publicacion)}">${Campus.icono('fav')}</button>` : ''}${sello}<div class="comanda-foto">${UB.foto(p.imagen, p.nombre_categoria, p.nombre_producto)}</div>
      <div class="comanda-cuerpo"><span class="comanda-negocio">${UB.esc(p.nombre_negocio)}</span>
        <span class="comanda-titulo">${UB.esc(p.titulo_publicacion)}</span>
        <span class="comanda-datos"><span>📍 ${UB.esc(p.nombre_lugar_entrega)}</span><span>⏳ cierra ${UB.relativo(p.fecha_limite_solicitud_publicacion)}</span></span>
        <span class="comanda-pie"><span class="precio"><small>desde</small>${UB.dinero(p.precio_desde)}</span>
        <span class="estado ${p.nombre_tipo_disponibilidad === 'Estricta' ? 'alerta' : 'info'}">${disp != null ? disp + ' disp.' : p.nombre_tipo_disponibilidad}</span></span>
      </div></article>`;
  }

  async function verPublicacion(id) {
    let p;
    try {
      p = await UB.api(`/publico/publicaciones/${id}/`);
    } catch (e) {
      UB.aviso(e.message, 'mal');
      return;
    }
    if (!UB.sinServidor) {
      const propia=String(sesion?.negocio?.id_negocio)===String(p.id_negocio);
      const autorizado=!sesion||modoCuenta(sesion)==='Comprador';
      const puede=autorizado&&!propia;
      let prev=null;
      try{prev=JSON.parse(sessionStorage.getItem('unibite.seleccion.real')||'null');}catch{}
      const recupera=prev&&String(prev.id)===String(id)&&puede;
      const opciones=p.opciones.map(o=>PedidosReal.contador(o,recupera?Number(prev.cantidades.find(x=>String(x.id_detalle_publicacion)===String(o.id_detalle_publicacion))?.cantidad||0):0)).join('');
      const html = `<div class="resumen-plato"><div class="detalle-foto">${UB.foto(p.imagen,p.nombre_categoria,p.nombre_producto)}</div>
        <div><b>${UB.esc(p.nombre_negocio)}</b><p>${UB.esc(p.descripcion_publicacion || p.descripcion_producto)}</p></div></div>
        <div class="lugar"><b>${UB.esc(p.nombre_lugar_entrega)} · ${UB.fecha(p.fecha_entrega_publicacion)}</b><p>${UB.esc(p.descripcion_lugar_entrega||'')}</p><p>${UB.esc(p.indicaciones_entrega_publicacion||'')}</p>${p.ruta_imagen_lugar_entrega?`<div class="detalle-foto">${UB.foto(p.ruta_imagen_lugar_entrega,'',p.nombre_lugar_entrega)}</div>`:''}</div>
        <p>Solicitudes hasta ${UB.fecha(p.fecha_limite_solicitud_publicacion)}</p>
        <p>Disponibilidad: ${p.cantidad_disponible == null ? 'Consultar al vendedor' : UB.esc(p.cantidad_disponible)}</p>
        ${p.imagenes?.length > 1 ? `<details class="mas"><summary>Más fotos (${p.imagenes.length})</summary><div class="galeria-producto">${p.imagenes.map((img,i)=>UB.foto(img,p.nombre_categoria,'Foto '+(i+1))).join('')}</div></details>` : ''}
        <details class="mas" open><summary>Información alimentaria</summary><dl class="datos-lista">
        <dt>Presentación</dt><dd>${UB.esc(p.presentacion_venta_producto || 'No especificada')}</dd>
        <dt>Ingredientes</dt><dd>${UB.esc(p.ingredientes_producto || 'No especificados')}</dd>
        <dt>Alérgenos</dt><dd>${UB.esc(p.alergenos_producto || 'No especificados; consulta al vendedor')}</dd>
        <dt>Conservación</dt><dd>${UB.esc(p.conservacion_producto || 'No especificada')}</dd></dl></details>
        <details class="mas"><summary>Reseñas (${p.calificaciones?.total||0}) ${p.calificaciones?.total?' · '+Number(p.calificaciones.promedio).toFixed(1)+'/5':''}</summary>${(p.resenas||[]).map(r=>`<p><b>${UB.esc(r.calificacion_resena_producto)}/5</b> · ${UB.esc(r.comentario_resena_producto||'')}</p>`).join('')||'<p>Sin reseñas todavía.</p>'}</details>
        <h3>Opciones y precios</h3><div class="cantidades">${opciones}</div><label class="campo"><span>Observaciones para la tienda (opcional)</span><textarea id="obs-real" maxlength="500">${UB.esc(recupera?prev.observacion||'':'')}</textarea></label><p class="error-campo" id="error-solicitud" role="alert"></p>
        <p>Pagos: ${p.modalidades_pago.map(m=>UB.esc(m.nombre_modalidad_pago)).join(', ') || 'Consultar'}</p>
        ${propia?'<p>No puedes solicitar tu propio producto.</p>':!autorizado?'<p>Cambia al modo Comprador para solicitar.</p>':''}`;
      const {el}=UB.cajon({titulo:UB.esc(p.titulo_publicacion),html,pie:puede?`<div class="compra-pie"><small>Total estimado</small><b id="total-real"></b></div><button class="btn btn-accion" id="enviar-real">${sesion?'Enviar solicitud':'Ingresar para pedir'}</button>`:''});
      const boton=el.querySelector('#enviar-real');
      let enviando=false;
      const actualizar=()=>{const c=PedidosReal.calcular(el);const excede=p.nombre_tipo_disponibilidad==='Estricta'&&p.cantidad_disponible!=null&&c.unidades>p.cantidad_disponible;
        if(boton){el.querySelector('#total-real').textContent=UB.dinero(c.total);boton.disabled=enviando||!c.valido||c.unidades<=0||excede;}
      };
      PedidosReal.conectarContadores(el,actualizar);
      if(!puede)el.querySelectorAll('[data-cantidad],[data-mas],[data-menos],#obs-real').forEach(x=>x.disabled=true);
      if(boton)boton.onclick=async()=>{
        try{
          const cantidades=PedidosReal.leer(el),observacion=el.querySelector('#obs-real').value;
          if(!sesion){sessionStorage.setItem('unibite.seleccion.real',JSON.stringify({id,cantidades,observacion}));Campus.acceso('catalogo.html?ver='+encodeURIComponent(id));return;}
          enviando=true;actualizar();
          const d=await UB.api('/comprador/pedidos/',{metodo:'POST',datos:{id_publicacion:id,cantidades,observacion}});
          sessionStorage.removeItem('unibite.seleccion.real');UB.aviso('Solicitud enviada.');PedidosReal.mostrar(d,false);
        }catch(e){el.querySelector('#error-solicitud').textContent=e.message;enviando=false;actualizar();}
      };
      return;
    }
    const opciones = p.opciones
      .map(
        (o) => `
      <div class="opcion"><span><b>${UB.esc(o.nombre)}</b><span class="texto-suave">${UB.dinero(o.precio)}</span></span>
        <span class="contador"><button type="button" data-menos="${o.id_detalle_publicacion}" aria-label="Quitar">−</button>
        <input type="number" min="0" max="500" value="0" data-cant="${o.id_detalle_publicacion}" data-precio="${o.precio}" aria-label="Cantidad de ${UB.esc(o.nombre)}">
        <button type="button" data-mas="${o.id_detalle_publicacion}" aria-label="Agregar">+</button></span></div>`,
      )
      .join('');
    const html = `
      <div class="resumen-plato"><div class="detalle-foto">${UB.foto(p.imagen, p.nombre_categoria, p.nombre_producto)}</div>
      <div><a class="comanda-negocio" href="catalogo.html?negocio=${p.id_negocio}">${UB.esc(p.nombre_negocio)} ↗</a>
      <p>${UB.esc(p.descripcion_publicacion || p.descripcion_producto)}</p></div></div>
      ${p.imagenes?.length > 1 ? `<details class="mas"><summary>Más fotos (${p.imagenes.length})</summary><div class="galeria-producto">${p.imagenes.map((img, i) => `<img src="${UB.esc(img)}" alt="Foto ${i + 1} de ${UB.esc(p.nombre_producto)}" loading="lazy">`).join('')}</div></details>` : ''}
      <div class="lugar"><b>${UB.esc(p.nombre_lugar_entrega)} · ${UB.fecha(p.fecha_entrega_publicacion)}</b><br>${p.indicaciones_entrega_publicacion ? UB.esc(p.indicaciones_entrega_publicacion) + ' · ' : ''}Retiro hasta ${UB.fecha(p.fecha_limite_retiro_publicacion)}</div>
      <div class="cantidades">${opciones}</div>
      <label class="campo"><span>Observaciones para la tienda (opcional)</span><textarea id="obs" rows="2" maxlength="500" placeholder="Ej. Sin ají. ¿Pueden usar leche sin lactosa?"></textarea></label>
      <small>Consulta las alergias o intolerancias con la tienda antes de consumir.</small>
      <details class="mas"><summary>Información alimentaria</summary><dl class="datos-lista"><dt>Presentación</dt><dd>${UB.esc(p.unidad || 'unidad')}</dd><dt>Ingredientes</dt><dd>${UB.esc(p.ingredientes || 'Consultar al vendedor')}</dd><dt>Alérgenos</dt><dd>${UB.esc(p.alergenos || 'Consultar al vendedor')}</dd><dt>Conservación</dt><dd>${UB.esc(p.conservacion || 'Consultar al vendedor')}</dd></dl></details>
      <details class="mas"><summary>Horarios, disponibilidad y pagos</summary><dl class="datos-lista">
        <dt>Respuesta hasta</dt><dd>${UB.fecha(p.fecha_limite_resolucion_publicacion)}</dd>
        <dt>Entrega</dt><dd>${UB.fecha(p.fecha_entrega_publicacion)} · ${UB.esc(p.nombre_lugar_entrega)}</dd>
        <dt>Pide hasta</dt><dd>${UB.fecha(p.fecha_limite_solicitud_publicacion)}</dd>
        <dt>Disponibilidad</dt><dd>${p.cantidad_disponible != null ? p.cantidad_disponible + ' unidades' : 'Consultar'} · ${UB.esc(p.nombre_tipo_disponibilidad)}</dd>
        <dt>Pagos</dt><dd>${p.modalidades_pago.map((m) => UB.esc(m.nombre_modalidad_pago)).join(', ') || '—'}</dd>
      </dl></details>
      <details class="mas"><summary>Reseñas (${p.resenas.length}) ${p.resenas.length ? ' · ★ ' + p.calificacion + ' / 5' : ''}</summary>
        <ul class="lista-simple">${
          p.resenas
            .map(
              (
                r,
              ) => `<li><span><span class="estrellas">${'★'.repeat(r.calificacion)}<span>${'★'.repeat(5 - r.calificacion)}</span></span><br>
        ${r.comentario ? `“${UB.esc(r.comentario)}”` : ''} <small class="texto-suave">— ${UB.esc(r.comprador)}</small></span><small>${UB.relativo(r.fecha)}</small></li>`,
            )
            .join('') || '<li>Aún no hay reseñas.</li>'
        }</ul></details>
      ${sesion ? `<button class="btn btn-fantasma btn-sm" id="reportar">${sesion.roles.includes('Administrador') ? 'Enviar observación al vendedor' : 'Reportar publicación'}</button>` : ''}`;
    const propio = sesion?.negocio?.id_negocio === p.id_negocio;
    const pie =
      `<div class="compra-pie"><small>Total estimado</small><b id="total">${UB.dinero(0)}</b></div>` +
      (propio
        ? '<a class="btn" href="panel.html#/publicaciones">Mis publicaciones</a>'
        : sesion
          ? '<button class="btn btn-accion" id="solicitar" disabled>Enviar solicitud</button>'
          : '<button id="pedir-login" class="btn btn-accion">Ingresar para pedir</button>');
    const { el, cerrar } = UB.cajon({ titulo: UB.esc(p.titulo_publicacion), html, pie });
    $('#reportar')?.addEventListener('click', () => {
      const admin = sesion.roles.includes('Administrador');
      const box = UB.cajon({
        titulo: admin ? 'Observación para la tienda' : 'Reportar publicación',
        html: `<b>${UB.esc(p.titulo_publicacion)}</b><label class="campo"><span>${admin ? 'Mensaje para el vendedor' : 'Motivo para administración'}</span><textarea maxlength="500" required></textarea></label>`,
        pie: '<button class="btn btn-fantasma" id="atras">Volver</button><button class="btn" id="mandar">Enviar</button>',
      });
      $('#atras').onclick = () => verPublicacion(id);
      $('#mandar').onclick = async () => {
        try {
          const texto = box.el.querySelector('textarea').value;
          const r = await UB.api(admin ? '/admin/casos/' : '/comprador/casos/', {
            metodo: 'POST',
            datos: { id, pub: id, motivo: texto, texto },
          });
          box.cerrar();
          UB.aviso(r.mensaje);
        } catch (e) {
          UB.aviso(e.message, 'mal');
        }
      };
    });
    const inputs = [...el.querySelectorAll('[data-cant]')];
    const recalcular = () => {
      const total =
        inputs.reduce((s, i) => s + Math.max(0, +i.value || 0) * Math.round(+i.dataset.precio * 100), 0) / 100;
      const excede =
        !p.flexible &&
        p.cantidad_disponible != null &&
        inputs.reduce((s, i) => s + Number(i.value), 0) > p.cantidad_disponible;
      el.querySelector('.compra-pie small').textContent = excede ? 'Cupo insuficiente' : 'Total estimado';
      el.querySelector('#total').textContent = UB.dinero(total);
      const b = el.querySelector('#solicitar');
      if (b) b.disabled = excede || total <= 0 || inputs.some((i) => !i.checkValidity());
    };
    el.querySelectorAll('[data-mas],[data-menos]').forEach(
      (b) =>
        (b.onclick = () => {
          const i = el.querySelector(`[data-cant="${b.dataset.mas || b.dataset.menos}"]`);
          i.value = Math.min(500, Math.max(0, Number(i.value) + (b.dataset.mas ? 1 : -1)));
          recalcular();
        }),
    );
    inputs.forEach((i) => (i.oninput = recalcular));
    $('#pedir-login')?.addEventListener('click', () => {
      sessionStorage.setItem(
        'seleccion',
        JSON.stringify({ id, cant: inputs.map((i) => i.value), nota: $('#obs').value }),
      );
      Campus.acceso('catalogo.html?ver=' + id);
    });
    if (inputs.length === 1) {
      inputs[0].value = 1;
      recalcular();
    }
    if (sesion && sessionStorage.getItem('seleccion')) {
      const prev = JSON.parse(sessionStorage.getItem('seleccion'));
      sessionStorage.removeItem('seleccion');
      if (prev.id == id) {
        inputs.forEach((i, j) => (i.value = prev.cant[j] || 0));
        $('#obs').value = prev.nota;
        recalcular();
      }
    }
    el.querySelector('#solicitar')?.addEventListener('click', async (ev) => {
      ev.target.disabled = true;
      const lineas = inputs
        .filter((i) => Number(i.value) > 0)
        .map((i) => ({ id_detalle_publicacion: Number(i.dataset.cant), cantidad: Number(i.value) }));
      try {
        const r = await UB.api('/comprador/pedidos/', {
          metodo: 'POST',
          datos: { id_publicacion: Number(id), lineas, observacion: el.querySelector('#obs').value },
        });
        cerrar();
        UB.aviso(`Pedido #${r.id_pedido} enviado · total ${UB.dinero(r.total)}`);
        Campus.abrirPedido(r.id_pedido);
      } catch (e) {
        UB.aviso(e.message, 'mal');
        ev.target.disabled = false;
      }
    });
  }

  $('#form-buscar').onsubmit = (e) => e.preventDefault();
  $('#q').oninput = UB.demorar(() => {
    estado.q = $('#q').value.trim();
    estado.pagina = 1;
    cargar();
  });
  const facultades=inicio.facultades||[];
  $('#f-facultad-grupo').hidden=facultades.length===0;
  $('#f-facultad').innerHTML='<option value="">Todas las facultades</option>'+facultades.map(f=>`<option value="${f.id_facultad}">${UB.esc(f.nombre_facultad)}</option>`).join('');
  if(!facultades.some(f=>String(f.id_facultad)===estado.facultad))estado.facultad='';
  $('#f-facultad').value=estado.facultad;
  function carreras(){
    const lista=(inicio.carreras||[]).filter(c=>!estado.facultad||String(c.id_facultad)===estado.facultad);
    if(!lista.some(c=>String(c.id_carrera)===estado.carrera))estado.carrera='';
    $('#f-carrera').innerHTML='<option value="">Todas las carreras</option>'+lista.map(c=>`<option value="${c.id_carrera}">${UB.esc(c.nombre_carrera)}</option>`).join('');
    $('#f-carrera').value=estado.carrera;
  }
  carreras();
  $('#f-facultad').onchange=()=>{estado.facultad=$('#f-facultad').value;estado.carrera='';carreras();cargar();};
  $('#f-carrera').onchange = () => {
    estado.carrera = $('#f-carrera').value;
    estado.pagina = 1;
    cargar();
  };
  $('#f-orden').onchange = () => {
    estado.orden = $('#f-orden').value;
    estado.pagina = 1;
    cargar();
  };
  $('#limpiar').onclick = () => {
    Object.assign(estado, {
      q: '',
      categoria: '',
      lugar: '',
      negocio: '',
      carrera: '',
      facultad: '',
      tam: 18,
      favoritos: '',
      orden: 'relevancia',
      pagina: 1,
    });
    $('#f-orden').value = 'relevancia';
    if (location.search) location.href = 'catalogo.html';
    $('#q').value = '';
    $('#f-facultad').value = '';
    carreras();
    pintarFiltros();
    cargar();
  };
  pintarFiltros();
  await cargar();
  if (url.get('ver')) verPublicacion(url.get('ver'));
})();

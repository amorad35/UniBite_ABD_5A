/* Landing V2.8: configuración básica y datos públicos desde PostgreSQL.
   Las secciones, imágenes y consejos fijos se conservan para este avance. */
(async () => {
  const $ = (s) => document.querySelector(s);
  const esc = UB.esc;

  const c = UB_CONTACTO;
  $('#contacto').innerHTML = !UB.sinServidor ? `<li>📍 ${esc(c.lugar)}</li>` :
    `<li>📍 ${esc(c.lugar)}</li><li>✉️ <a href="mailto:${esc(c.correo)}">${esc(c.correo)}</a></li>
    <li>📞 ${esc(c.telefono)}</li><li>🕘 ${esc(c.horario)}</li>`;

  // Vista previa desde el panel: ?vista=previa permite ver también secciones ocultas marcadas.
  let d;
  try {
    d = await UB.api(
      new URLSearchParams(location.search).get('vista') === 'previa' ? (UB.sinServidor?'/publico/landing/?vista=previa':'/admin/landing/previa/') : '/publico/landing/',
    );
  } catch (e) {
    // Sin servidor (por ejemplo, index.html abierto con doble clic): se usa la copia de respaldo solo para ver el diseño.
    if (!UB.sinServidor || !window.UB_LANDING_DEMO) {
      $('#cargando-landing').outerHTML =
        `<p class="vacio contenedor">No se pudo conectar con el servidor. ${esc(e.message)}</p>`;
      return;
    }
    d = window.UB_LANDING_DEMO;
  }
  const S = d.secciones;
  if (!UB.sinServidor) {
    // El correo editable procede de PostgreSQL; no mostramos teléfono u horario ficticios.
    $('#contacto').innerHTML = `<li>📍 ${esc(c.lugar)}</li>` +
      (d.correo_contacto ? `<li>✉️ ${esc(d.correo_contacto)}</li>` : '');
  }

  // Enlaces seguros: solo rutas internas, anclas o http(s).
  const enlace = (u) => (u && /^(https?:\/\/|[a-z0-9_-]+\.html|#|\/)/i.test(u) ? u : '#');
  const img = (u, alt = '', cls = '') => (u ? `<img class="${cls}" src="${esc(u)}" alt="${esc(alt)}">` : '');
  // Resalta la última frase del título (después de la última coma), como en el diseño de Figma.
  function tituloHeroe(t) {
    const i = t.lastIndexOf(',');
    if (i < 0) return esc(t);
    const fin = t
      .slice(i + 1)
      .trim()
      .replace(/\.$/, '');
    return `${esc(t.slice(0, i + 1))} <span class="subrayado">${esc(fin)}</span>.`;
  }
  const cabecera = (s, extra = '') => `<div class="seccion-cab"><div>
      ${s.etiqueta ? `<span class="etiqueta">${esc(s.etiqueta)}</span>` : ''}<h2>${esc(s.titulo)}</h2>
      ${s.subtitulo ? `<p class="texto-suave" style="max-width:40rem">${esc(s.subtitulo)}</p>` : ''}</div>${extra}</div>`;

  const e = d.estadisticas;
  const plantillas = {
    heroe: (s) => `<section class="hero" data-seccion="heroe">
      <div class="contenedor hero-rejilla">
        <div class="hero-texto">
          ${s.etiqueta ? `<span class="etiqueta">${esc(s.etiqueta)}</span>` : ''}
          <h1>${tituloHeroe(s.titulo)}</h1>
          ${s.subtitulo ? `<p class="hero-lead">${esc(s.subtitulo)}</p>` : ''}
          <form class="buscador hero-buscador" action="${esc(enlace(s.enlace_boton || 'catalogo.html'))}" role="search">
            <span aria-hidden="true">🔍</span>
            <label class="oculto" for="q">Buscar en el catálogo</label>
            <input id="q" name="q" placeholder="¿Qué se te antoja hoy?" autocomplete="off">
            <button class="btn btn-accion">${esc(s.texto_boton || 'Buscar')}</button>
          </form>
          <div class="chips" aria-label="Categorías">${d.categorias
            .map(
              (cat) =>
                `<a class="chip" href="catalogo.html?categoria=${cat.id_categoria}">${esc(cat.nombre_categoria)}
              ${cat.disponibles ? `<span class="n">${cat.disponibles}</span>` : ''}</a>`,
            )
            .join('')}</div>
        </div>
        <div class="hero-visual" aria-hidden="true">
          ${img(s.imagen_url, '', 'hero-foto principal')}
          ${img(s.imagen_secundaria_url, '', 'hero-foto secundaria')}
          <span class="hero-pastilla">🌱 Hecho en el campus</span>
          <div class="ticket">
            <div class="ticket-cab"><b>Hoy en UniBite</b><span>${new Date().toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' })}</span></div>
            <div class="ticket-linea"><span>Ofertas disponibles hoy</span><b>${e.publicaciones}</b></div>
            <div class="ticket-linea"><span>Emprendimientos activos</span><b>${e.emprendimientos}</b></div>
            <div class="ticket-linea"><span>Puntos de entrega</span><b>${e.lugares}</b></div>
            <div class="ticket-linea"><span>Categorías</span><b>${e.categorias}</b></div>
            <div class="ticket-total"><span>Pago</span><b>con la tienda</b></div>
            <div class="ticket-pie">${UB.sinServidor ? 'Datos de prueba' : 'Datos en vivo'}</div>
          </div>
        </div>
      </div></section>`,

    destacados: (s) => {
      // Si la administración no eligió platos, se muestran las ofertas que cierran más pronto.
      const lista = d.destacados.map(platoDestacado);
      const boton = s.texto_boton
        ? `<a class="btn btn-borde" href="${esc(enlace(s.enlace_boton))}">${esc(s.texto_boton)}</a>`
        : '';
      return `<section class="seccion" id="destacados" data-seccion="destacados"><div class="contenedor">
        ${cabecera(s, boton)}
        <div class="rejilla">${lista.join('') || `<div class="vacio"><img src="assets/img/vacio.svg" alt="">Hoy aún no hay ofertas abiertas. ¡Vuelve pronto!</div>`}</div>
      </div></section>`;
    },

    recomendaciones: (s) =>
      d.recomendaciones.length
        ? `<section class="seccion recos" data-seccion="recomendaciones"><div class="contenedor">
        ${cabecera(s)}
        <div class="recos-lista">${d.recomendaciones
          .map(
            (r) => `
          <article class="reco"><span class="reco-icono" aria-hidden="true">${esc(r.icono || '💬')}</span>
            <h3>${esc(r.titulo)}</h3><p>${esc(r.texto)}</p>
            <footer>${r.autor ? `<b>${esc(r.autor)}</b>` : ''}
              ${r.id_producto ? `<a href="catalogo.html?q=${encodeURIComponent(r.nombre_producto)}">Ver ${esc(r.nombre_producto)} →</a>` : ''}</footer>
          </article>`,
          )
          .join('')}</div>
      </div></section>`
        : '',

    emprendimientos: (
      s,
    ) => `<section class="seccion" id="emprendimientos" data-seccion="emprendimientos"><div class="contenedor">
        ${cabecera(s)}
        <div class="negocios">${
          d.emprendimientos
            .map(
              (n) => `
          <a class="negocio" href="catalogo.html?negocio=${n.id_negocio}">
            <span class="negocio-logo">${esc(n.nombre_negocio[0])}</span>
            <span><h3>${esc(n.nombre_negocio)}</h3><p>${esc(n.descripcion_negocio || '')}</p>
            <p><b style="color:var(--tomate)">${n.publicaciones_activas}</b> oferta(s) abierta(s)</p></span>
          </a>`,
            )
            .join('') || '<p class="texto-suave">Pronto verás aquí los emprendimientos aprobados.</p>'
        }</div>
      </div></section>`,

    puntos_entrega: (
      s,
    ) => `<section class="seccion" data-seccion="puntos_entrega"><div class="contenedor lugares-caja">
        <div>${s.etiqueta ? `<span class="etiqueta">${esc(s.etiqueta)}</span>` : ''}<h2>${esc(s.titulo)}</h2>
          ${s.subtitulo ? `<p class="texto-suave">${esc(s.subtitulo)}</p>` : ''}</div>
        <ul class="lugares">${d.lugares.map((l) => `<li title="${esc(l.descripcion_lugar_entrega || '')}">${l.foto_lugar_entrega?UB.foto(l.foto_lugar_entrega,'',l.nombre_lugar_entrega):''}${esc(l.nombre_lugar_entrega)}</li>`).join('')}</ul>
      </div></section>`,

    emprende: (
      s,
    ) => `<section class="seccion" id="emprende" data-seccion="emprende"><div class="contenedor"><div class="cta">
        <div>${s.etiqueta ? `<span class="etiqueta" style="color:var(--mostaza)">${esc(s.etiqueta)}</span>` : ''}
          <h2>${esc(s.titulo)}</h2>${s.subtitulo ? `<p>${esc(s.subtitulo)}</p>` : ''}
          ${s.texto_boton ? `<a class="btn btn-accion" href="${esc(enlace(s.enlace_boton))}">${esc(s.texto_boton)}</a>` : ''}</div>
        ${img(s.imagen_url, s.titulo)}
      </div></div></section>`,
  };

  function platoDestacado(p) {
    const precio = p.precio_desde ?? p.precio_producto;
    const sello = p.etiqueta
      ? `<span class="sello">${esc(p.etiqueta)}</span>`
      : p.cantidad_disponible != null && p.cantidad_disponible <= 10
        ? `<span class="sello">¡Quedan ${p.cantidad_disponible}!</span>`
        : '';
    const destino = p.id_publicacion
      ? `catalogo.html?ver=${p.id_publicacion}`
      : `catalogo.html?q=${encodeURIComponent(p.nombre_producto)}`;
    return `<a class="comanda" href="${destino}" style="text-decoration:none;color:inherit">
      ${sello}<div class="comanda-foto">${UB.foto(p.imagen_url, p.nombre_categoria, p.titulo_mostrado)}</div>
      <div class="comanda-cuerpo"><span class="comanda-negocio">${esc(p.nombre_negocio)}</span>
        <span class="comanda-titulo">${esc(p.titulo_mostrado)}</span>
        ${p.descripcion_mostrada ? `<span class="texto-suave" style="font-size:.88rem">${esc(p.descripcion_mostrada)}</span>` : ''}
        <span class="comanda-datos">${
          p.id_publicacion
            ? `<span>📍 ${esc(p.nombre_lugar_entrega)}</span><span>🕒 ${UB.fecha(p.fecha_entrega_publicacion)}</span>`
            : '<span>Sin oferta abierta hoy</span>'
        }</span>
        <span class="comanda-pie"><span class="precio"><small>${p.id_publicacion ? 'desde' : 'precio base'}</small>${UB.dinero(precio)}</span>
          <span class="chip">${p.id_publicacion ? 'Pedir' : 'Ver'}</span></span>
      </div></a>`;
  }

  function oferta(p) {
    const sello =
      p.cantidad_disponible != null && p.cantidad_disponible <= 10
        ? `<span class="sello">¡Quedan ${p.cantidad_disponible}!</span>`
        : `<span class="sello mostaza">Cierra ${UB.relativo(p.fecha_limite_solicitud_publicacion)}</span>`;
    return `<a class="comanda" href="catalogo.html?ver=${p.id_publicacion}" style="text-decoration:none;color:inherit">
      ${sello}<div class="comanda-foto">${UB.foto(p.imagen, p.nombre_categoria, p.nombre_producto)}</div>
      <div class="comanda-cuerpo"><span class="comanda-negocio">${esc(p.nombre_negocio)}</span>
        <span class="comanda-titulo">${esc(p.titulo_publicacion)}</span>
        <span class="comanda-datos"><span>📍 ${esc(p.nombre_lugar_entrega)}</span><span>🕒 ${UB.fecha(p.fecha_entrega_publicacion)}</span></span>
        <span class="comanda-pie"><span class="precio"><small>desde</small>${UB.dinero(p.precio_desde)}</span><span class="chip">Ver</span></span>
      </div></a>`;
  }

  $('#contenido').innerHTML = d.orden
    .filter((k) => plantillas[k] && S[k])
    .map((k) => plantillas[k](S[k]))
    .join('');

  if (!UB.sinServidor && new URLSearchParams(location.search).get('vista') === 'previa') {
    const aviso=document.createElement('aside');aviso.className='contenedor';aviso.innerHTML='<p><b>Vista previa administrativa (sin publicar).</b> <a href="panel.html#/landing">Volver al editor</a></p>';document.querySelector('#contenido').prepend(aviso);
  }
  if (d.anuncio) {
    const aviso = document.createElement('aside');
    aviso.className = 'contenedor';
    aviso.style.cssText = 'padding:1rem;color:var(--bosque);font-weight:600;text-align:center;background:var(--mostaza);border-radius:12px;margin-top:1rem';
    aviso.textContent = d.anuncio;
    $('#contenido').prepend(aviso);
  }

  const sesion = await UB.sesionActual();
  if (sesion) {
    const acceso = $('.pie a[href="acceso.html"]');
    if (acceso) {
      acceso.href = UB.sinServidor?'panel.html#/perfil':modoCuenta(sesion)==='Administrador'?'panel.html#/landing':modoCuenta(sesion)==='Emprendedor'?'panel.html#/productos':'panel.html#/mis-pedidos';
      acceso.textContent = UB.sinServidor?'Mi perfil':'Mi cuenta';
    }
    const cta = $('#emprende a[href="acceso.html?modo=registro"]');
    if (cta) {
      const vendedor = sesion.negocio?.estado === 'Aprobado' && sesion.roles.includes('Emprendedor');
      cta.href = 'panel.html#/' + (UB.sinServidor?(vendedor?'pedidos':'emprender'):(modoCuenta(sesion)==='Administrador'?'landing':modoCuenta(sesion)==='Emprendedor'?'productos':'emprender'));
      cta.textContent = vendedor ? 'Ir a mi negocio' : sesion.negocio ? 'Mi solicitud' : 'Emprender';
    }
  }
  if (S.pie) {
    $('#pie-texto').textContent = S.pie.titulo;
    if (S.pie.subtitulo) $('#pie-legal').textContent = '© 2026 · ' + S.pie.subtitulo;
  }
  // Oculta del menú los enlaces a secciones que la administración apagó.
  document.querySelectorAll('.nav-publica a[href^="#"], .pie a[href^="#"]').forEach((a) => {
    if (!document.querySelector(a.getAttribute('href'))) a.closest('li') ? a.closest('li').remove() : a.remove();
  });

  $('#documentos').innerHTML =
    d.documentos
      .map(
        (doc) =>
          `<li><a href="#" data-doc="${doc.id_documento_legal}">${esc(doc.titulo_documento_legal)}</a> <small>v${esc(doc.version_documento_legal)}</small></li>`,
      )
      .join('') || '<li>Sin documentos publicados</li>';
  document.querySelectorAll('[data-doc]').forEach((a) =>
    a.addEventListener('click', (ev) => {
      ev.preventDefault();
      verDocumento(a.dataset.doc);
    }),
  );

  async function verDocumento(id) {
    const doc = await UB.api(`/publico/documentos/${id}/`);
    const m = $('#modal-doc'),
      velo = $('.velo');
    m.innerHTML = `<span class="etiqueta">Versión ${esc(doc.version_documento_legal)}</span><h2>${esc(doc.titulo_documento_legal)}</h2>
      <p style="white-space:pre-line">${esc(doc.contenido_documento_legal)}</p>
      <p class="texto-suave">Vigente desde ${UB.fecha(doc.fecha_vigencia_documento_legal, false)}</p>
      <button class="btn" id="cerrar-doc">Entendido</button>`;
    m.classList.add('abierto');
    velo.classList.add('abierto');
    const cerrar = () => {
      m.classList.remove('abierto');
      velo.classList.remove('abierto');
    };
    $('#cerrar-doc').onclick = cerrar;
    velo.onclick = cerrar;
  }
})();

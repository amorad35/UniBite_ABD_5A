/* Cabecera común. El acceso rápido solo existe en la demostración local. */
function modosCuenta(u) {
  return u.roles.filter(r => ['Comprador', 'Administrador'].includes(r) ||
    (r === 'Emprendedor' && u.negocio?.estado === 'Aprobado'));
}

function modoCuenta(u) {
  if (!u) return '';
  const modos = modosCuenta(u);
  const guardado = localStorage.getItem('unibite.modo.' + u.id_usuario);
  return modos.includes(guardado) ? guardado : modos[0] || '';
}

const Campus = (() => {
  const $ = (s) => document.querySelector(s),
    E = UB.esc;
  const dibujos = {
    fav: '<path d="M20.8 5.3a5.4 5.4 0 0 0-7.6 0L12 6.6l-1.3-1.3a5.4 5.4 0 0 0-7.6 7.6L12 21l8.8-8.1a5.4 5.4 0 0 0 0-7.6Z"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21q2 2 4 0"/>',
    bag: '<path d="M4 7h16l1 14H3ZM9 10V6a3 3 0 0 1 6 0v4"/>',
    store: '<path d="M4 10v11h16V10M2 9l3-6h14l3 6q-2 4-5 1-3 3-5 0-3 3-5 0-3 3-5-1M9 21v-6h6v6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    check: '<path d="m5 13 5 5L20 6"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 4v-1"/>',
    swap: '<path d="M3 7h18l-4-4M21 17H3l4 4"/>',
  };
  const icono = (k) =>
    `<svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${dibujos[k]}</svg>`;
  const perfiles = [
    [4, 'Diego', 'Comprador'],
    [1, 'Ana', 'Delicias Universitarias'],
    [2, 'Luis', 'Bebidas Campus'],
    [6, 'Admin', 'Administración'],
    [5, 'Elena', 'Compradora'],
    [3, 'Marta', 'Negocio en revisión'],
  ];
  const opciones = () =>
    UB.sinServidor
      ? `<div class="demo-perfiles"><strong>Perfiles de prueba</strong><small>Entra con un clic. Los datos son ficticios.</small><div>${perfiles.map(([id, n, rol]) => `<button type="button" data-demo="${id}"><b>${n}</b><small>${rol}</small></button>`).join('')}</div></div>`
      : '';
  function destino(u) {
    if (u.roles.includes('Administrador')) return 'panel.html#/admin';
    if (u.roles.includes('Emprendedor') && u.negocio?.estado === 'Aprobado') return UB.sinServidor ? 'panel.html#/pedidos' : 'panel.html#/productos';
    return 'panel.html#/mis-pedidos';
  }
  async function acceder(datos, volver) {
    const r = await UB.api('/auth/acceso/', { metodo: 'POST', datos });
    UB.guardarSesion(r.token);
    const u = r.usuario || (await UB.sesionActual());
    const ruta = u.correo_verificado ? volver || destino(u) : 'acceso.html?volver=' + encodeURIComponent(volver);
    if (location.pathname.endsWith('panel.html'))
      location.replace(ruta.replace('panel.html#', 'panel.html?perfil=' + Date.now() + '#'));
    else location.href = ruta;
  }
  function conectar(el, volver) {
    el.querySelectorAll('[data-demo]').forEach(
      (b) =>
        (b.onclick = async () => {
          b.disabled = true;
          try {
            await acceder(
              { correo: 'unibite.demo' + b.dataset.demo + '@example.invalid', contrasena: 'UniBite2026!' },
              volver,
            );
          } catch (err) {
            UB.aviso(err.message, 'mal');
            b.disabled = false;
          }
        }),
    );
  }
  function acceso(continuar = '') {
    if (!UB.sinServidor) {
      location.href = 'acceso.html' + (continuar ? '?volver=' + encodeURIComponent(continuar) : '');
      return;
    }
    const { el } = UB.cajon({
      titulo: 'Ingresar a UniBite',
      html:
        opciones() +
        `<form id="ingreso-directo"><h3>Usar mi cuenta</h3><label class="campo"><span>Correo</span><input type="email" name="correo" required autocomplete="username"></label><label class="campo"><span>Contraseña</span><input type="password" name="contrasena" required autocomplete="current-password"></label><p role="alert" class="error-campo"></p><button class="btn">Ingresar</button> <a class="btn btn-fantasma" href="acceso.html?modo=registro&volver=${encodeURIComponent(continuar)}">Crear cuenta</a></form>`,
    });
    conectar(el, continuar);
    const f = el.querySelector('form');
    f.onsubmit = async (e) => {
      e.preventDefault();
      try {
        await acceder(Object.fromEntries(new FormData(f)), continuar);
      } catch (err) {
        f.querySelector('p').textContent = err.message;
      }
    };
  }
  function marcar() {
    const ruta = location.hash.slice(2) || document.body.dataset.ruta;
    const activo = location.pathname.endsWith('panel.html')
      ? ruta === 'mis-pedidos'
        ? 'mis'
        : ruta === 'validar'
          ? 'qr'
          : [
                'pedidos',
                'negocio',
                'datos-negocio',
                'resenas',
                'productos',
                'publicaciones',
                'analisis',
                'emprender',
              ].includes(ruta)
            ? 'tienda'
            : ruta === 'perfil'
              ? 'perfil'
              : 'admin'
      : location.pathname.endsWith('catalogo.html')
        ? 'catalogo'
        : 'inicio';
    document
      .querySelectorAll('[data-seccion]')
      .forEach((a) => a.classList.toggle('actual', a.dataset.seccion === activo));
  }
  async function montar() {
    const u = await UB.sesionActual(),
      emp = u?.roles.includes('Emprendedor') && u.negocio?.estado === 'Aprobado',
      admin = u?.roles.includes('Administrador');
    const nav = [['inicio', 'Inicio', 'index.html']];
    // El menú sigue el modo activo, no solo los roles disponibles de la cuenta.
    if (!u || modoCuenta(u) !== 'Administrador') nav.push(['catalogo', 'Catálogo', 'catalogo.html']);
    if (u && UB.sinServidor) {
      nav.push(['mis', 'Mis pedidos', 'panel.html#/mis-pedidos']);
      if (emp)
        nav.push(['tienda', 'Mi negocio', 'panel.html#/pedidos'], ['qr', 'Validar QR', 'panel.html#/validar']);
      else if (!admin) nav.push(['tienda', u.negocio ? 'Mi solicitud' : 'Emprender', 'panel.html#/emprender']);
      if (admin) nav.push(['admin', 'Administración', 'panel.html#/admin']);
    }
    if (u && !UB.sinServidor && modoCuenta(u) === 'Comprador') nav.push(['mis', 'Mis pedidos', 'panel.html#/mis-pedidos'],['tienda',u.negocio?'Mi solicitud':'Emprender','panel.html#/emprender']);
    if (u && !UB.sinServidor && modoCuenta(u) === 'Emprendedor') nav.push(['tienda', 'Emprendimiento', 'panel.html#/productos'], ['qr', 'Validar QR', 'panel.html#/validar']);
    if (u && !UB.sinServidor && modoCuenta(u) === 'Administrador') nav.push(['admin', 'Administración', 'panel.html#/admin']);
    const head = $('#ub-head');
    head.innerHTML = `<div class="ub-top"><a href="index.html" class="marca"><img src="assets/img/logo.svg" alt=""><b>Uni<i>Bite</i></b>${UB.sinServidor ? '<small class="demo-version">Demo 2.8</small>' : ''}</a>
  <nav aria-label="Principal">${nav.map(([id, t, url]) => `<a data-seccion="${id}" href="${url}">${t}</a>`).join('')}</nav>
  <div class="ub-controls">${
    u
      ? `<a href="catalogo.html?favoritos=1" class="ub-icon" title="Favoritos" aria-label="Favoritos">${icono('fav')}</a><button class="ub-icon" id="avisos" aria-label="Notificaciones" title="Notificaciones">${icono('bell')}<b id="n-avisos" ${u.notificaciones.length ? '' : 'hidden'}>${u.notificaciones.length}</b></button>
  <details class="cuenta"><summary aria-label="Mi cuenta"><b>${E(u.nombres[0])}</b><span>${E(u.nombres.split(' ')[0])}</span>⌄</summary><div><a href="panel.html#/perfil">Mi perfil</a>${UB.sinServidor ? '<button id="cambiar">Cambiar perfil</button>' : ''}<button id="cerrar-sesion">Cerrar sesión</button></div></details>`
      : '<button class="btn btn-sm" id="ingresar">Ingresar</button>'
  }</div></div>`;
    if (u) {
      if (!UB.sinServidor) {
        const cuenta = $('.cuenta');
        const resumen = cuenta.querySelector('summary');
        const etiqueta = resumen.querySelector('span');
        const modoActivo = modoCuenta(u);
        const modos = modosCuenta(u);
        cuenta.classList.add('cuenta-real');
        etiqueta.classList.add('cuenta-nombre');

        const nombre = document.createElement('strong');
        nombre.textContent = etiqueta.textContent;
        const modoVisible = document.createElement('small');
        modoVisible.textContent = modoActivo ? 'Modo ' + modoActivo.toLowerCase() : 'Sin modo asignado';
        etiqueta.replaceChildren(nombre, modoVisible);

        // Conservar el indicador de apertura separado del nombre.
        const flecha = document.createElement('i');
        flecha.setAttribute('aria-hidden', 'true');
        flecha.textContent = '⌄';
        resumen.replaceChildren(resumen.querySelector('b'), etiqueta, flecha);

        // Si solo hay un modo autorizado, no se necesita un selector.
        if (modos.length > 1) {
          const titulo = document.createElement('small');
          titulo.className = 'modo-etiqueta';
          titulo.textContent = 'Modo de uso';
          const grupo = document.createElement('div');
          grupo.setAttribute('role', 'group');
          grupo.setAttribute('aria-label', 'Modo activo');
          const destinos = {
            Comprador: 'catalogo.html',
            Emprendedor: 'panel.html#/productos',
            Administrador: 'panel.html#/admin',
          };
          for (const modo of modos) {
            const boton = document.createElement('button');
            boton.type = 'button';
            boton.className = 'opcion-modo';
            boton.setAttribute('aria-pressed', String(modo === modoActivo));
            const circulo = document.createElement('span');
            circulo.className = 'circulo-modo';
            circulo.setAttribute('aria-hidden', 'true');
            boton.append(circulo, document.createTextNode('Modo ' + modo.toLowerCase()));
            boton.onclick = () => {
              if (modo === modoActivo) return;
              localStorage.setItem('unibite.modo.' + u.id_usuario, modo);
              const destino = new URL(destinos[modo], location.href);
              // Una navegación completa vuelve a montar el panel aunque solo cambie el hash.
              if (destino.pathname === location.pathname && destino.hash) {
                destino.searchParams.set('modoActivo', Date.now());
              }
              location.assign(destino.href);
            };
            grupo.appendChild(boton);
          }
          $('#cerrar-sesion').before(titulo, grupo);
        }
        document.addEventListener('keydown', (e) => {
          if (e.key === 'Escape' && cuenta.open) {
            cuenta.open = false;
            resumen.focus();
          }
        });
      }
      $('#cerrar-sesion').onclick = UB.cerrarSesion;
      if (UB.sinServidor) $('#avisos').onclick = avisos;
      else { head.querySelector('a[title=Favoritos]')?.remove(); head.querySelector('a[href="panel.html#/perfil"]')?.remove(); const modo=modoCuenta(u); $('#avisos').onclick=()=>avisosReales(modo); actualizarAvisos(modo); }
      if ($('#cambiar')) $('#cambiar').onclick = () => acceso();
      document.addEventListener('click', (e) => {
        if (!e.target.closest('.cuenta') || e.target.closest('.cuenta a,.cuenta button'))
          $('.cuenta').open = false;
      });
    } else
      $('#ingresar').onclick = () =>
        acceso(location.pathname.endsWith('catalogo.html') ? 'catalogo.html' + location.search : '');
    marcar();
    window.addEventListener('hashchange', marcar);
    window.addEventListener('pageshow', (e) => {
      if (e.persisted) location.reload();
    });
  }
  function abrirPedido(id, venta = false) {
    sessionStorage.setItem('unibite.abrirPedido', String(id));
    const ruta='#/'+(venta?'pedidos':'mis-pedidos');
    if(location.pathname.endsWith('panel.html')&&location.hash===ruta)location.reload();
    else location.href='panel.html'+ruta;
  }
  function contadorAvisos(d){
    const b=$('#n-avisos');if(b){b.hidden=!d.no_leidas;b.textContent=d.no_leidas||'';}
  }
  async function actualizarAvisos(modo){
    try{contadorAvisos(await UB.api('/auth/avisos/?modo='+encodeURIComponent(modo)));}catch(e){console.warn('No se pudo cargar el contador de avisos.');}
  }
  async function avisosReales(modo){
    let d;
    try{d=await UB.api('/auth/avisos/?modo='+encodeURIComponent(modo));}catch(e){UB.aviso(e.message,'mal');return;}
    const caja=UB.cajon({titulo:'Notificaciones · '+modo,html:'<div id="avisos-real"></div>',pie:'<button type="button" class="btn btn-borde" id="leer-todos-real">Marcar todas como leídas</button>'});
    const lista=caja.el.querySelector('#avisos-real');
    function pintar(){
      contadorAvisos(d);
      lista.innerHTML=d.resultados.map(n=>`<article class="tarjeta"><b>${E(n.titulo)}</b>${n.leida?'':' · Nuevo'}<p>${E(n.mensaje)}</p><small>${UB.fecha(n.fecha)}</small><div class="herramientas">${n.leida?'':`<button class="btn btn-borde btn-sm" data-leer="${n.id}">Marcar leída</button>`}${n.id_pedido||n.id_solicitud?`<button class="btn btn-sm" data-ir="${n.id}">Ver</button>`:''}</div></article>`).join('')||'<p class="vacio">Sin avisos en este modo.</p>';
      lista.querySelectorAll('[data-leer]').forEach(b=>b.onclick=()=>leer(Number(b.dataset.leer)));
      lista.querySelectorAll('[data-ir]').forEach(b=>b.onclick=async()=>{
        const n=d.resultados.find(x=>String(x.id)===b.dataset.ir);
        try{d=await UB.api('/auth/avisos/',{metodo:'POST',datos:{modo,id:n.id}});contadorAvisos(d);}catch(e){UB.aviso(e.message,'mal');return;}
        caja.cerrar();
        if(n.id_pedido)abrirPedido(n.id_pedido,modo==='Emprendedor');
        else location.href='panel.html#/'+(modo==='Administrador'?'solicitudes':'emprender');
      });
    }
    async function leer(id){try{d=await UB.api('/auth/avisos/',{metodo:'POST',datos:{modo,id}});pintar();}catch(e){UB.aviso(e.message,'mal');}}
    caja.el.querySelector('#leer-todos-real').onclick=()=>leer(null);
    pintar();
  }
  async function avisos() {
    const items = await UB.api('/auth/avisos/');
    const { el, cerrar } = UB.cajon({
      titulo: 'Notificaciones',
      html: `<div class="ub-tabs"></div><div id="lista-avisos"></div>`,
      pie: '<button class="btn btn-borde" id="leer-todos">Marcar todas como leídas</button>',
    });
    function contador() {
      const c = $('#n-avisos');
      c.textContent = items.filter((n) => !n.leida).length;
      c.hidden = +c.textContent === 0;
    }
    const grupos = ['Todas', 'Sin leer', 'Compras', 'Ventas', 'Cuenta'];
    function pintar(filtro = 'Todas') {
      const lista = items.filter(
        (x) =>
          filtro === 'Todas' ||
          (filtro === 'Sin leer' && !x.leida) ||
          filtro === (x.pedido ? (x.venta ? 'Ventas' : 'Compras') : 'Cuenta'),
      );
      el.querySelector('.ub-tabs').innerHTML = grupos
        .map((t) => `<button class="chip ${filtro === t ? 'activo' : ''}">${t}</button>`)
        .join('');
      el.querySelectorAll('.chip').forEach((b) => (b.onclick = () => pintar(b.textContent)));
      $('#lista-avisos').innerHTML =
        lista
          .map((n, i) => {
            const p = n.pedido,
              estado = n.titulo.split(': ').at(-1),
              tipo = p ? (n.venta ? 'Venta' : 'Compra') : 'Cuenta';
            const accion = p
              ? n.venta && p.estado === 'Pendiente'
                ? 'Revisar solicitud'
                : !n.venta && p.estado === 'Contrapropuesta pendiente'
                  ? 'Responder oferta'
                  : 'Ver pedido'
              : n.titulo.startsWith('Reporte de publicación')
                ? 'Revisar caso'
                : n.solicitud
                  ? 'Ver solicitud'
                  : n.leida
                    ? 'Leída'
                    : 'Marcar leída';
            return `<button class="ub-aviso ${n.leida ? '' : 'nuevo'}" data-i="${i}">${icono(estado.includes('Contrapropuesta') ? 'swap' : estado === 'Confirmado' ? 'check' : n.venta ? 'store' : p ? 'bag' : 'alert')}<span><small>${tipo} · ${UB.relativo(n.fecha)} ${n.leida ? '' : ' · Sin leer'}</small><b>${p ? '#' + p.id_pedido + ' · ' + E(p.titulo_publicacion) : E(n.titulo)}</b>${p ? E(n.venta ? p.comprador : p.nombre_negocio) + ' · ' + E(estado) : E(n.mensaje)}<em>${accion}</em></span></button>`;
          })
          .join('') || '<p class="vacio">Sin avisos en esta sección.</p>';
      el.querySelectorAll('.ub-aviso').forEach(
        (b) =>
          (b.onclick = async () => {
            const n = lista[b.dataset.i];
            await UB.api('/auth/notificaciones/leidas/', { metodo: 'POST', datos: { id: n.id } });
            n.leida = true;
            contador();
            if (n.pedido) {
              cerrar();
              if (Campus.pedido) Campus.pedido(n.pedido.id_pedido, n.venta);
              else abrirPedido(n.pedido.id_pedido, n.venta);
            } else if (n.titulo.startsWith('Reporte de publicación') || n.solicitud) {
              cerrar();
              location.href = 'panel.html#/' + (n.solicitud ? 'emprender' : 'casos');
            } else pintar(filtro);
          }),
      );
    }
    pintar();
    $('#leer-todos').onclick = async () => {
      await UB.api('/auth/notificaciones/leidas/', { metodo: 'POST', datos: {} });
      items.forEach((x) => (x.leida = true));
      contador();
      pintar();
    };
  }
  montar();
  return { icono, opciones, conectar, acceso, destino, abrirPedido };
})();

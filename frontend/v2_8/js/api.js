/* UniBite · utilidades compartidas del frontend.
   Con servidor, el navegador solo habla con la API REST de Django (/api/...) y nunca recibe
   credenciales de PostgreSQL; la sesión se guarda como token firmado en sessionStorage.
   Sin servidor (doble clic en index.html), las mismas rutas las responde js/demo-api.js. */

const UB = (() => {
  const BASE = '/api';
  const CLAVE = 'unibite.token';

  const token = () => sessionStorage.getItem(CLAVE);
  const guardarSesion = (t) => sessionStorage.setItem(CLAVE, t);
  const cerrarSesion = () => {
    sessionStorage.removeItem(CLAVE);
    sessionStorage.removeItem('seleccion');
    location.href = 'index.html';
  };

  /* Abierto con doble clic (file://): no hay servidor, responde el motor local js/demo-api.js
     con la copia de la base de datos guardada en este navegador. */
  const SIN_SERVIDOR = location.protocol === 'file:' && Boolean(window.UBLocal);

  async function api(ruta, { metodo = 'GET', datos, formulario } = {}) {
    if (SIN_SERVIDOR) {
      try {
        return await window.UBLocal.manejar(ruta, { metodo, datos, formulario });
      } catch (e) {
        if (e.estado === 401 && token() && !ruta.startsWith('/auth/acceso')) sessionStorage.removeItem(CLAVE);
        const error = new Error(mensajeError(e.datos) || e.message || 'Error');
        error.estado = e.estado || 500;
        error.datos = e.datos;
        throw error;
      }
    }
    const cabeceras = { Accept: 'application/json' };
    if (token()) cabeceras.Authorization = 'Bearer ' + token();
    let cuerpo;
    if (formulario) cuerpo = formulario;
    else if (datos !== undefined) {
      cabeceras['Content-Type'] = 'application/json';
      cuerpo = JSON.stringify(datos);
    }
    const r = await fetch(BASE + ruta, { method: metodo, headers: cabeceras, body: cuerpo });
    let json = null;
    try {
      json = await r.json();
    } catch {
      /* respuesta vacía */
    }
    if (r.status === 401 && token()) {
      sessionStorage.removeItem(CLAVE);
    }
    if (!r.ok) {
      const error = new Error(mensajeError(json) || `Error ${r.status}`);
      error.estado = r.status;
      error.datos = json;
      throw error;
    }
    return json;
  }

  function mensajeError(json) {
    if (!json) return '';
    if (typeof json === 'string') return json;
    if (json.detail) return json.detail;
    const primero = Object.entries(json)[0];
    if (!primero) return '';
    const [campo, val] = primero;
    const texto = Array.isArray(val) ? val[0] : typeof val === 'object' ? mensajeError(val) : val;
    return campo === 'non_field_errors' ? texto : texto;
  }

  /* ---------- Formato ---------- */
  const dinero = (n) => (n == null ? '—' : '$' + Number(n).toFixed(2));
  const fecha = (iso, conHora = true) => {
    if (!iso) return '—';
    const d = new Date(iso);
    return d.toLocaleString(
      'es-EC',
      conHora
        ? { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }
        : { day: 'numeric', month: 'short', year: 'numeric' },
    );
  };
  const relativo = (iso) => {
    const min = Math.round((new Date(iso) - Date.now()) / 60000);
    const abs = Math.abs(min);
    const t = abs < 60 ? `${abs} min` : abs < 1440 ? `${Math.round(abs / 60)} h` : `${Math.round(abs / 1440)} d`;
    if (!min) return 'ahora';
    return min >= 0 ? `en ${t}` : `hace ${t}`;
  };
  const esc = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );

  /* Foto de referencia por categoría cuando el producto aún no tiene foto propia. */
  const FOTOS = {
    'Comida rápida': 'empanadas',
    Bebidas: 'jugo',
    Postres: 'brownies',
    Repostería: 'donas',
    Snacks: 'galletas',
    'Comida tradicional': 'almuerzo',
    'Frutas y ensaladas': 'ensalada',
  };
  const ilustracion = (categoria, nombre = '') => {
    const n = nombre.toLowerCase();
    const porNombre = n.includes('agua')
      ? 'agua'
      : n.includes('brownie')
        ? 'brownies'
        : n.includes('empanada')
          ? 'empanadas'
          : n.includes('jugo')
            ? 'jugo'
            : n.includes('batido')
              ? 'batidos'
              : n.includes('galleta')
                ? 'galletas'
                : null;
    return `assets/fotos/${porNombre || FOTOS[categoria] || 'bowl'}.jpg`;
  };
  function foto(url, categoria, alt = '') {
    const fotosDemo = {'demo/1.jpg':'empanadas','demo/2.jpg':'brownies','demo/3.jpg':'agua','demo/4.jpg':'jugo'};
    const clave = String(url || '').replace(/^\//, '');
    if (Object.prototype.hasOwnProperty.call(fotosDemo, clave)) url = 'assets/fotos/' + fotosDemo[clave] + '.jpg';
    const respaldo = SIN_SERVIDOR ? ilustracion(categoria, alt) : 'assets/img/vacio.svg';
    if (!url) return `<img src="${respaldo}" alt="${esc(alt)}" loading="lazy">`;
    return `<img src="${esc(url)}" alt="${esc(alt)}" loading="lazy" onerror="this.onerror=null;this.src='${respaldo}'">`;
  }

  const CLASE_ESTADO = {
    Pendiente: 'alerta',
    'Contrapropuesta pendiente': 'alerta',
    'Cancelación solicitada': 'alerta',
    Confirmado: 'info',
    Entregado: 'ok',
    Cancelado: 'mal',
    Rechazado: 'mal',
    Expirado: 'mal',
    'No retirado': 'mal',
    Aprobado: 'ok',
    Suspendido: 'mal',
    Inactivo: 'mal',
    'Pendiente de revisión': 'alerta',
    activa: 'ok',
    borrador: '',
    cerrada: 'alerta',
    finalizada: 'info',
    cancelada: 'mal',
  };
  const estado = (e) => `<span class="estado ${CLASE_ESTADO[e] ?? ''}">${esc(e)}</span>`;

  /* ---------- Avisos ---------- */
  function aviso(texto, tipo = 'ok') {
    let caja = document.querySelector('.avisos');
    if (!caja) {
      caja = document.createElement('div');
      caja.className = 'avisos';
      caja.setAttribute('role', 'status');
      document.body.append(caja);
    }
    const el = document.createElement('div');
    el.className = 'aviso ' + tipo;
    el.textContent = texto;
    caja.replaceChildren(el);
    setTimeout(() => el.remove(), 4200);
  }

  /* ---------- Cajón lateral reutilizable (formularios y detalles) ---------- */
  function cajon({ titulo, html, pie = '' }) {
    let velo = document.querySelector('.velo');
    if (!velo) {
      velo = document.createElement('div');
      velo.className = 'velo';
      document.body.append(velo);
    }
    let c = document.querySelector('.cajon');
    if (!c) {
      c = document.createElement('aside');
      c.className = 'cajon';
      c.setAttribute('role', 'dialog');
      c.setAttribute('aria-modal', 'true');
      document.body.append(c);
    }
    if (!c.classList.contains('abierto')) c.origen = document.activeElement;
    c.setAttribute('aria-labelledby', 'ub-titulo-cajon');
    c.inert = false;
    c.scrollTop = 0;
    document.body.classList.add('viendo');
    c.innerHTML = `<div class="cajon-cab"><h3 id="ub-titulo-cajon">${titulo}</h3>
      <button class="btn btn-fantasma btn-icono" data-cerrar aria-label="Cerrar">✕</button></div>
      <div class="cajon-cuerpo">${html}</div>${pie ? `<div class="cajon-pie">${pie}</div>` : ''}`;
    const cerrar = () => {
      c.inert = true;
      document.body.classList.remove('viendo');
      c.classList.remove('abierto');
      velo.classList.remove('abierto');
      document.onkeydown = null;
      c.origen?.focus({ preventScroll: true });
    };
    c.querySelectorAll('[data-cerrar]').forEach((b) => b.addEventListener('click', cerrar));
    velo.onclick = cerrar;
    document.onkeydown = (e) => {
      if (e.key === 'Escape') cerrar();
      if (e.key === 'Tab') {
        const opts = [...c.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex="0"]')].filter(
          (x) => !x.disabled && x.getClientRects().length,
        );
        const fin = opts.at(-1);
        if (e.shiftKey && document.activeElement === opts[0]) {
          e.preventDefault();
          fin?.focus();
        } else if (!e.shiftKey && document.activeElement === fin) {
          e.preventDefault();
          opts[0]?.focus();
        }
      }
    };
    requestAnimationFrame(() => {
      velo.classList.add('abierto');
      c.classList.add('abierto');
      c.querySelector('input,select,textarea,button')?.focus({ preventScroll: true });
    });
    return { el: c, cerrar };
  }

  /* ---------- Paginación compartida ---------- */
  function paginacion(datos, alCambiar) {
    const div = document.createElement('div');
    div.className = 'paginacion';
    div.innerHTML = `<span>${datos.total} registro(s) · página ${datos.pagina} de ${datos.paginas}</span>
      <span class="botones"><button class="btn btn-borde btn-sm" ${datos.pagina <= 1 ? 'disabled' : ''} data-p="${datos.pagina - 1}">← Anterior</button>
      <button class="btn btn-borde btn-sm" ${datos.pagina >= datos.paginas ? 'disabled' : ''} data-p="${datos.pagina + 1}">Siguiente →</button></span>`;
    div
      .querySelectorAll('[data-p]')
      .forEach((b) => b.addEventListener('click', () => alCambiar(Number(b.dataset.p))));
    return div;
  }

  const demorar = (fn, ms = 300) => {
    let t;
    return (...a) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...a), ms);
    };
  };

  function menuMovil() {
    const b = document.querySelector('.menu-movil');
    const nav = document.querySelector('.nav-publica');
    b?.addEventListener('click', () => {
      nav.classList.toggle('abierta');
      b.setAttribute('aria-expanded', nav.classList.contains('abierta'));
    });
  }

  async function sesionActual() {
    if (!token()) return null;
    try {
      return await api('/auth/yo/');
    } catch {
      return null;
    }
  }

  /** Descarga un archivo generado por la API (por ejemplo, reportes CSV). */
  async function descargar(ruta, nombre) {
    let blob;
    if (SIN_SERVIDOR) blob = await api(ruta);
    else {
      const r = await fetch(BASE + ruta, { headers: { Authorization: 'Bearer ' + token() } });
      if (!r.ok) throw new Error(`Error ${r.status}`);
      blob = await r.blob();
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nombre;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  /* Franja discreta que indica que se está usando la versión sin servidor. */
  if (location.protocol === 'file:')
    document.addEventListener('DOMContentLoaded', () => {
      const b = document.createElement('div');
      b.className = 'franja-sin-servidor';
      if (SIN_SERVIDOR) {
        b.innerHTML =
          'Demo local · Datos ficticios. ' +
          '<button type="button" style="margin-left:.5rem;background:none;border:0;color:inherit;font:inherit;text-decoration:underline;cursor:pointer">Restablecer datos de demostración</button>';
        b.querySelector('button').onclick = () => {
          if (!b.dataset.confirmar) {
            b.dataset.confirmar = '1';
            b.querySelector('button').textContent =
              '¿Seguro? Se borran los cambios hechos aquí. Clic para confirmar';
            return;
          }
          window.UBLocal.restablecer();
          sessionStorage.removeItem(CLAVE);
          location.href = 'index.html';
        };
      } else b.textContent = 'Faltan archivos de la carpeta js/. Vuelve a extraer el zip completo.';
      document.body.append(b);
    });

  return {
    api,
    descargar,
    sinServidor: SIN_SERVIDOR,
    token,
    guardarSesion,
    cerrarSesion,
    sesionActual,
    dinero,
    fecha,
    relativo,
    esc,
    foto,
    ilustracion,
    estado,
    aviso,
    cajon,
    paginacion,
    demorar,
    menuMovil,
  };
})();

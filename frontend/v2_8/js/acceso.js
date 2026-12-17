/* Inicio de sesión, registro (trigger trg_asignar_rol_comprador) y verificación de correo. */
(async () => {
  const $ = (s) => document.querySelector(s);
  const url = new URLSearchParams(location.search);
  const ruta = url.get('volver') || '';
  const volver = /^(?:catalogo|panel|index)\.html(?:[?#].*)?$/.test(ruta) ? ruta : '';
  if (!UB.sinServidor) {
    // Alcance de esta entrega: acceso real de cuentas existentes.
    $('#tab-registro').disabled = true;
    $('#tab-registro').title = 'Registro pendiente de integración';
    $('#form-ingresar .texto-suave').textContent = 'Acceso con cuenta de desarrollo habilitada en PostgreSQL. El registro todavía está pendiente.';
    document.querySelectorAll('.ver-clave').forEach(b => b.onclick = () => {
      const i = b.previousElementSibling;
      i.type = i.type === 'password' ? 'text' : 'password';
    });
    const sesionReal = await UB.sesionActual();
    if (sesionReal) { location.href = volver || Campus.destino(sesionReal); return; }
    $('#form-ingresar').onsubmit = async e => {
      e.preventDefault();
      const f = e.target;
      if (!f.reportValidity()) return;
      const b = f.querySelector('button.btn');
      const d = new FormData(f);
      b.disabled = true;
      $('#error-ingresar').textContent = '';
      try {
        const r = await UB.api('/auth/acceso/', {metodo:'POST', datos:{correo:d.get('correo'), contrasena:d.get('contrasena')}});
        UB.guardarSesion(r.token);
        location.href = volver || Campus.destino(r.usuario);
      } catch (err) { $('#error-ingresar').textContent = err.message; b.disabled = false; }
    };
    return;
  }
  if (UB.sinServidor) {
    $('#form-ingresar').insertAdjacentHTML('beforeend', Campus.opciones());
    Campus.conectar($('#form-ingresar'), volver);
  }
  const formularios = {
    ingresar: $('#form-ingresar'),
    registro: $('#form-registro'),
    verificar: $('#form-verificar'),
  };

  function mostrar(cual) {
    Object.entries(formularios).forEach(([k, f]) => {
      f.hidden = k !== cual;
    });
    $('#tab-ingresar').setAttribute('aria-selected', cual === 'ingresar');
    $('#tab-registro').setAttribute('aria-selected', cual === 'registro');
    $('.pestanas').hidden = cual === 'verificar';
    formularios[cual].querySelector('input')?.focus();
  }
  $('#tab-ingresar').onclick = () => mostrar('ingresar');
  $('#tab-registro').onclick = () => mostrar('registro');
  document.querySelectorAll('.ver-clave').forEach(
    (b) =>
      (b.onclick = () => {
        const i = b.previousElementSibling;
        i.type = i.type === 'password' ? 'text' : 'password';
      }),
  );

  // Si ya hay sesión y el correo está verificado, ir directo al panel.
  const sesion = await UB.sesionActual();
  if (sesion && sesion.correo_verificado) {
    location.href = volver || Campus.destino(sesion);
    return;
  }
  if (sesion) {
    mostrar('verificar');
    $('#verificar-texto').textContent = `Código de prueba para ${sesion.correo} · 123456`;
  } else mostrar(url.get('modo') === 'registro' ? 'registro' : 'ingresar');

  // Opciones del registro desde la BD: tipos de persona, carreras y documentos legales vigentes.
  const op = await UB.api('/publico/registro/opciones/');
  $('#tipo-persona').innerHTML = op.tipos_persona
    .map((t) => `<option value="${t.id_tipo_persona}">${UB.esc(t.nombre_tipo_persona)}</option>`)
    .join('');
  $('#carrera').innerHTML =
    '<option value="">Elige tu carrera</option>' +
    op.carreras.map((c) => `<option value="${c.id_carrera}">${UB.esc(c.nombre_carrera)}</option>`).join('');
  const actualizarCarrera = () => {
    const esEst = $('#tipo-persona').selectedOptions[0]?.text === 'Estudiante';
    $('#campo-carrera').hidden = !esEst;
    $('#carrera').required = esEst;
  };
  $('#tipo-persona').onchange = actualizarCarrera;
  actualizarCarrera();
  $('#legales').innerHTML =
    op.documentos
      .filter((d) => d.tipo_documento_legal !== 'politica_privacidad')
      .map(
        (d) => `
    <label class="casilla"><input type="checkbox" name="doc" value="${d.id_documento_legal}" ${d.tipo_documento_legal === 'terminos_condiciones' ? 'required' : ''}>
    <span>Acepto los <a href="#" data-doc="${d.id_documento_legal}">${UB.esc(d.titulo_documento_legal)}</a> (v${UB.esc(d.version_documento_legal)})</span></label>`,
      )
      .join('') +
    op.documentos
      .filter((d) => d.tipo_documento_legal === 'politica_privacidad')
      .map(
        (d) =>
          `<p class="texto-suave" style="font-size:.85rem">Al registrarte declaras haber leído la <a href="#" data-doc="${d.id_documento_legal}">${UB.esc(d.titulo_documento_legal)}</a>.</p>`,
      )
      .join('');
  document.querySelectorAll('[data-doc]').forEach(
    (a) =>
      (a.onclick = async (e) => {
        e.preventDefault();
        const doc = await UB.api(`/publico/documentos/${a.dataset.doc}/`);
        const m = $('#modal-doc'),
          velo = $('.velo');
        m.innerHTML = `<h2>${UB.esc(doc.titulo_documento_legal)}</h2><p style="white-space:pre-line">${UB.esc(doc.contenido_documento_legal)}</p><button class="btn" id="ok-doc">Cerrar</button>`;
        m.classList.add('abierto');
        velo.classList.add('abierto');
        $('#ok-doc').onclick = velo.onclick = () => {
          m.classList.remove('abierto');
          velo.classList.remove('abierto');
        };
      }),
  );

  formularios.ingresar.onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target),
      b = e.target.querySelector('button.btn');
    b.disabled = true;
    $('#error-ingresar').textContent = '';
    try {
      const r = await UB.api('/auth/acceso/', {
        metodo: 'POST',
        datos: { correo: f.get('correo'), contrasena: f.get('contrasena') },
      });
      UB.guardarSesion(r.token);
      if (r.usuario.correo_verificado) location.href = volver || Campus.destino(r.usuario);
      else location.reload();
    } catch (err) {
      $('#error-ingresar').textContent = err.message;
      b.disabled = false;
    }
  };

  formularios.registro.onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target,
      b = f.querySelector('button.btn');
    if (!f.reportValidity()) return;
    const d = Object.fromEntries(new FormData(f));
    const datos = {
      nombres: d.nombres,
      apellidos: d.apellidos,
      id_tipo_persona: Number(d.id_tipo_persona),
      id_carrera: $('#campo-carrera').hidden ? null : Number(d.id_carrera) || null,
      correo: d.correo,
      contrasena: d.contrasena,
      telefono: d.telefono || null,
      documentos_aceptados: [...f.querySelectorAll('[name=doc]:checked')].map((c) => Number(c.value)),
    };
    b.disabled = true;
    $('#error-registro').textContent = '';
    try {
      const r = await UB.api('/auth/registro/', { metodo: 'POST', datos });
      UB.guardarSesion(r.token);
      $('#roles-trigger').innerHTML =
        `✅ Cuenta creada. La demo te asignó el rol <b>${r.roles_asignados_por_trigger.map((x) => UB.esc(x.nombre_rol)).join(', ')}</b> automáticamente.`;
      $('#verificar-texto').textContent = `Código de prueba para ${datos.correo} · 123456`;
      mostrar('verificar');
    } catch (err) {
      $('#error-registro').textContent = err.message;
      b.disabled = false;
    }
  };

  formularios.verificar.onsubmit = async (e) => {
    e.preventDefault();
    const codigo = new FormData(e.target).get('codigo');
    $('#error-verificar').textContent = '';
    try {
      await UB.api('/auth/verificar-correo/', { metodo: 'POST', datos: { codigo } });
      UB.aviso('¡Correo verificado!');
      setTimeout(() => (location.href = volver || 'panel.html#/perfil'), 700);
    } catch (err) {
      $('#error-verificar').textContent = err.message;
    }
  };
  $('#reenviar').onclick = async () => {
    try {
      const r = await UB.api('/auth/reenviar-codigo/', { metodo: 'POST' });
      UB.aviso(r.mensaje);
    } catch (err) {
      UB.aviso(err.message, 'mal');
    }
  };
})();

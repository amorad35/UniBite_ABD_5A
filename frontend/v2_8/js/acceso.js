/* Inicio de sesión, registro (trigger trg_asignar_rol_comprador) y verificación de correo. */
(async () => {
  const $ = (s) => document.querySelector(s);
  // Evitar envíos HTML por defecto mientras se carga la API.
  document.querySelectorAll('form').forEach(f => f.addEventListener('submit', e => e.preventDefault()));
  const url = new URLSearchParams(location.search);
  const ruta = url.get('volver') || '';
  const volver = /^(?:catalogo|panel|index)\.html(?:[?#].*)?$/.test(ruta) ? ruta : '';
  let pendiente = '';
  const formularios = {
    ingresar: $('#form-ingresar'),
    registro: $('#form-registro'),
    verificar: $('#form-verificar'), recuperar:$('#form-recuperar'),
  };

  function mostrar(cual) {
    Object.entries(formularios).forEach(([k, f]) => {
      f.hidden = k !== cual;
    });
    $('#tab-ingresar').setAttribute('aria-selected', cual === 'ingresar');
    $('#tab-registro').setAttribute('aria-selected', cual === 'registro');
    $('.pestanas').hidden = ['verificar','recuperar'].includes(cual);
    formularios[cual].querySelector('input')?.focus();
  }
  $('#tab-ingresar').onclick = () => mostrar('ingresar');
  $('#abrir-recuperar').onclick=()=>mostrar('recuperar');
  $('#volver-ingreso').onclick=()=>{resetRec();mostrar('ingresar');};
  const rec=formularios.recuperar;let paso=0;
  function resetRec(){paso=0;rec.reset();rec.correo.readOnly=false;rec.codigo.readOnly=false;$('#paso-codigo').hidden=true;$('#paso-clave').hidden=true;$('#info-recuperar').textContent='';$('#error-recuperar').textContent='';$('#accion-recuperar').textContent='Enviar código';}
  async function solicitar(){const r=await UB.api('/auth/recuperacion/solicitar/',{metodo:'POST',datos:{correo:rec.correo.value}});paso=1;rec.correo.readOnly=true;rec.codigo.readOnly=false;rec.codigo.value='';$('#paso-codigo').hidden=false;$('#paso-clave').hidden=true;$('#info-recuperar').textContent=r.mensaje;$('#accion-recuperar').textContent='Verificar código';}
  $('#reenvio-rec').onclick=async()=>{try{await solicitar();$('#error-recuperar').textContent='';}catch(e){$('#error-recuperar').textContent=e.message;}};
  rec.onsubmit=async e=>{e.preventDefault();const boton=$('#accion-recuperar');boton.disabled=true;$('#error-recuperar').textContent='';try{
    if(paso===0)await solicitar();
    else if(paso===1){await UB.api('/auth/recuperacion/verificar/',{metodo:'POST',datos:{correo:rec.correo.value,codigo:rec.codigo.value}});paso=2;rec.codigo.readOnly=true;$('#paso-clave').hidden=false;boton.textContent='Guardar contraseña';}
    else {if(rec.nueva.value!==rec.repetir.value)throw Error('Las contraseñas no coinciden.');await UB.api('/auth/recuperacion/restablecer/',{metodo:'POST',datos:{correo:rec.correo.value,codigo:rec.codigo.value,nueva:rec.nueva.value}});resetRec();mostrar('ingresar');UB.aviso('Contraseña actualizada.');}
  }catch(err){$('#error-recuperar').textContent=err.message;}finally{boton.disabled=false;}};
  $('#tab-registro').onclick = () => mostrar('registro');
  document.querySelectorAll('.ver-clave').forEach(
    (b) =>
      (b.onclick = () => {
        const i = b.previousElementSibling;
        i.type = i.type === 'password' ? 'text' : 'password';
        b.setAttribute('aria-label', i.type === 'password' ? 'Mostrar contraseña' : 'Ocultar contraseña');
      }),
  );

  // Si ya hay sesión y el correo está verificado, ir directo al panel.
  const sesion = await UB.sesionActual();
  if (sesion && sesion.correo_verificado) {
    location.href = volver || 'index.html';
    return;
  }
  mostrar(url.get('modo') === 'registro' ? 'registro' : 'ingresar');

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
      if (r.usuario.correo_verificado) location.href = volver || 'index.html';
      else location.reload();
    } catch (err) {
      $('#error-ingresar').textContent = err.message;
      b.disabled = false;
    }
  };

  // Opciones del registro desde la BD: tipos de persona, carreras y documentos legales vigentes.
  let op;
  try {
    op = await UB.api('/publico/registro/opciones/');
  } catch {
    $('#error-registro').textContent = 'No se pudieron cargar las opciones. Comprueba la base y vuelve a cargar.';
    formularios.registro.querySelector('button.btn').disabled = true;
    formularios.registro.onsubmit = e => e.preventDefault();
    return;
  }
  $('#tipo-persona').innerHTML = op.tipos_persona
    .map((t) => `<option value="${t.id_tipo_persona}">${UB.esc(t.nombre_tipo_persona)}</option>`)
    .join('');
  $('#facultad').innerHTML='<option value="">Elige tu facultad</option>'+(op.facultades||[]).map(f=>`<option value="${f.id_facultad}">${UB.esc(f.nombre_facultad)}</option>`).join('');
  function carreras(){const id=Number($('#facultad').value);$('#carrera').innerHTML='<option value="">Elige tu carrera</option>'+op.carreras.filter(c=>c.id_facultad===id).map(c=>`<option value="${c.id_carrera}">${UB.esc(c.nombre_carrera)}</option>`).join('');$('#carrera').disabled=!id;}
  $('#facultad').onchange=carreras;carreras();
  const actualizarCarrera=()=>{const esEst=$('#tipo-persona').selectedOptions[0]?.text==='Estudiante';$('#campo-carrera').hidden=!esEst;$('#campo-facultad').hidden=!esEst;$('#carrera').required=esEst;$('#facultad').required=esEst;};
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

  formularios.registro.onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target,
      b = f.querySelector('button.btn');
    if (!f.reportValidity()) return;
    const d = Object.fromEntries(new FormData(f));
    if(d.contrasena!==d.repetir){$('#error-registro').textContent='Las contraseñas no coinciden.';return;}
        const tipo = $('#tipo-persona').selectedOptions[0]?.textContent || '';
    const facultad = $('#campo-facultad').hidden
      ? 'No aplica'
      : $('#facultad').selectedOptions[0]?.textContent || '';
    const carrera = $('#campo-carrera').hidden
      ? 'No aplica'
      : $('#carrera').selectedOptions[0]?.textContent || '';

    const resumen = [
      'Revisa tus datos antes de crear la cuenta:',
      '',
      `Nombres: ${d.nombres}`,
      `Apellidos: ${d.apellidos}`,
      `Soy: ${tipo}`,
      `Facultad: ${facultad}`,
      `Carrera: ${carrera}`,
      `Correo: ${d.correo}`,
      `Teléfono: ${d.telefono || 'No indicado'}`,
      '',
      'Pulsa Aceptar para crear la cuenta o Cancelar para corregir los datos.',
    ].join('\n');

    const confirmado = await new Promise((resolve) => {
      const dialogo = document.createElement('dialog');
      dialogo.className = 'revision-cuenta';
      dialogo.setAttribute('aria-labelledby', 'revision-titulo');

      dialogo.innerHTML = `
                <div class="revision-marca">
          <img src="assets/img/logo.svg" alt="">
          <span>UNIBITE · TU CUENTA</span>
        </div>
        <h2 id="revision-titulo">¡Ya casi estás!</h2>
        <p>Revisa tus datos para comenzar en UniBite.</p>
        <dl class="revision-datos"></dl>
        <div class="revision-acciones">
          <button type="button" class="btn btn-borde" data-accion="editar">
            Volver a editar
          </button>
          <button type="button" class="btn btn-accion" data-accion="confirmar">
            Confirmar y crear cuenta
          </button>
        </div>
      `;

            const campos = [
        ['Nombres', d.nombres],
        ['Apellidos', d.apellidos],
        ['Soy', tipo],
        ['Facultad', facultad],
        ['Carrera', carrera],
        ['Correo', d.correo],
        ['Teléfono', d.telefono || 'No indicado'],
      ];

      const lista = dialogo.querySelector('.revision-datos');

      campos.forEach(([etiqueta, valor]) => {
        const fila = document.createElement('div');
        fila.className = 'revision-fila';

        const titulo = document.createElement('dt');
        titulo.textContent = etiqueta;

        const dato = document.createElement('dd');
        dato.textContent = valor;

        fila.append(titulo, dato);
        lista.appendChild(fila);
      });

      dialogo.querySelector('[data-accion="editar"]').onclick = () => dialogo.close('editar');
      dialogo.querySelector('[data-accion="confirmar"]').onclick = () => dialogo.close('confirmar');
      dialogo.addEventListener('close', () => {
        const aceptado = dialogo.returnValue === 'confirmar';
        dialogo.remove();
        resolve(aceptado);
      }, { once: true });

      document.body.appendChild(dialogo);
      dialogo.showModal();
      dialogo.querySelector('[data-accion="editar"]').focus();
    });

    if (!confirmado) return;

    const datos = {
      nombres: d.nombres,
      apellidos: d.apellidos,
      id_tipo_persona: Number(d.id_tipo_persona),
      id_facultad: $('#campo-facultad').hidden ? null : Number($('#facultad').value),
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
      pendiente = r.pendiente;
      $('#verificar-texto').textContent = 'Escribe el código enviado a ' + datos.correo;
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
      const r = await UB.api('/auth/verificar-correo/', { metodo: 'POST', datos: { codigo, pendiente } });
      UB.guardarSesion(r.token);
      UB.aviso('¡Correo verificado!');
      setTimeout(() => (location.href = volver || 'index.html'), 700);
    } catch (err) {
      $('#error-verificar').textContent = err.message;
    }
  };
  $('#reenviar').onclick = async () => {
    try {
      const r = await UB.api('/auth/reenviar-codigo/', { metodo: 'POST', datos: { pendiente } });
      UB.aviso(r.mensaje);
    } catch (err) {
      UB.aviso(err.message, 'mal');
    }
  };
})();

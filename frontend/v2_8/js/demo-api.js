/* UniBite · modo sin servidor.
   Cuando las páginas se abren con doble clic (file://), no hay Django ni PostgreSQL.
   Este archivo responde a las mismas rutas /api/... que el backend real, usando en el navegador
   una copia de las 39 tablas del esquema unibite (js/demo-datos.js) y repitiendo en JavaScript
   las reglas de las funciones, vistas, triggers y procedimientos almacenados (fn_calcular_stock_disponible,
   vw_publicaciones_disponibles, sp_confirmar_pedido, sp_confirmar_entrega, etc.).
   Los cambios se guardan en el almacenamiento local del navegador (localStorage): crear, editar y
   eliminar funcionan y se mantienen al recargar. "Restablecer datos" vuelve a la copia original.
   No se guarda ninguna contraseña real: solo existen las cuentas de demostración. */
window.UBLocal = (() => {
  const CLAVE = 'unibite.sin_servidor.v1';
  const CLAVE_DEMO = 'UniBite2026!';
  let bd = null;

  /* ---------------------------------------------------------------- utilidades */
  const ahora = () => new Date().toISOString();
  const ms = (iso) => (iso ? Date.parse(iso) : NaN);
  const clon = (x) => JSON.parse(JSON.stringify(x));
  const num = (x) => Math.round(Number(x || 0) * 100) / 100;
  const txt = (v) => (v === undefined || v === null ? '' : String(v).trim());
  const bool = (v, def = false) => (v === undefined ? def : typeof v === 'string' ? ['1', 'true', 'on', 'si', 'sí'].includes(v.toLowerCase()) : Boolean(v));
  const tabla = (t) => bd[t];
  const uno = (t, campo, valor) => bd[t].find((r) => r[campo] == valor) || null;
  const donde = (t, f) => bd[t].filter(f);
  const nuevoId = (t, campo) => bd[t].reduce((m, r) => Math.max(m, r[campo] || 0), 0) + 1;
  const ilike = (texto, q) => String(texto ?? '').toLowerCase().includes(q.toLowerCase());
  const ordenar = (lista, clave, desc = false) => lista.sort((a, b) => {
    const x = clave(a), y = clave(b);
    return (x > y ? 1 : x < y ? -1 : 0) * (desc ? -1 : 1);
  });

  class ErrorApi extends Error {
    constructor(estado, detalle) { super(detalle); this.estado = estado; this.datos = { detail: detalle }; }
  }
  const regla = (m) => { throw new ErrorApi(409, m); };
  const noExiste = (m) => { throw new ErrorApi(404, m); };
  const prohibido = () => { throw new ErrorApi(403, 'No tienes permiso para esta acción.'); };

  function hashDemo(texto) {   // FNV-1a: solo para comparar en el navegador, no es seguridad real
    let h = 0x811c9dc5;
    for (const c of 'unibite:' + texto) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(16).padStart(8, '0');
  }

  /* Las fechas de la copia se desplazan para que la demostración siempre esté "al día":
     una publicación que cerraba en 20 h sigue cerrando en 20 h desde ahora. */
  function desplazarFechas(delta) {
    for (const [t, filas] of Object.entries(bd)) {
      if (!Array.isArray(filas)) continue;
      for (const f of filas) for (const k of Object.keys(f)) {
        if ((k.startsWith('fecha_') || k === 'ultimo_acceso_usuario') && typeof f[k] === 'string' && /^\d{4}-\d\d-\d\dT/.test(f[k])) {
          f[k] = new Date(Date.parse(f[k]) + delta).toISOString();
        }
      }
    }
  }

  function cargar() {
    if (bd) return;
    try { bd = JSON.parse(localStorage.getItem(CLAVE) || 'null'); } catch { bd = null; }
    if (!bd) {
      bd = clon(window.UB_DEMO_DATOS);
      bd._referencia = bd._capturado;
      bd._claves = {};
      for (const u of bd.usuarios) bd._claves[u.id_usuario] = hashDemo(CLAVE_DEMO);
      bd._credenciales = {};
    }
    const delta = Date.now() - Date.parse(bd._referencia);
    if (!bd._fechasLocales) { desplazarFechas(delta); bd._referencia = ahora(); }
    bd._fechasLocales = true;
    bd._casos ||= [];
    bd._favoritos ||= {};
    for (const u of bd.usuarios.slice(0,6)) {
      const p = persona(u);
      if(!p.telefono_persona) p.telefono_persona = '000000000'+u.id_usuario;
    }
    guardar();
  }
  function guardar() {
    try { localStorage.setItem(CLAVE, JSON.stringify(bd)); } catch { /* almacenamiento lleno: sigue en memoria */ }
  }
  function restablecer() { localStorage.removeItem(CLAVE); bd = null; }

  /* ---------------------------------------------------------------- sesión */
  const TOKEN = 'unibite.token';
  function usuarioSesion() {
    const t = sessionStorage.getItem(TOKEN) || '';
    const id = Number(t.startsWith('local.') ? t.slice(6) : NaN);
    const u = uno('usuarios', 'id_usuario', id);
    return u && u.estado_usuario ? u : null;
  }
  const persona = (u) => uno('personas', 'id_persona', u.id_persona);
  const nombreCompleto = (u) => { const p = persona(u); return `${p.nombres_persona} ${p.apellidos_persona}`; };
  const rol = (nombre) => uno('roles', 'nombre_rol', nombre);
  const rolesDe = (idU) => donde('usuarios_roles', (r) => r.id_usuario === idU && r.estado_usuario_rol)
    .map((r) => uno('roles', 'id_rol', r.id_rol).nombre_rol);
  const estadoNegocio = (n) => uno('estados_negocio', 'id_estado_negocio', n.id_estado_negocio).nombre_estado_negocio;
  const negocioDeUsuario = (idU) => uno('negocios', 'id_usuario', idU);
  function contexto() {
    const u = usuarioSesion();
    if (!u) return null;
    const n = negocioDeUsuario(u.id_usuario);
    const roles = rolesDe(u.id_usuario);
    return { u, id: u.id_usuario, roles, negocio: n,
      emprendedor: roles.includes('Emprendedor') && n && estadoNegocio(n) === 'Aprobado' ? n.id_negocio : null,
      admin: roles.includes('Administrador') };
  }
  const exigir = (c) => { if (!c) throw new ErrorApi(401, 'Inicia sesión para continuar.'); return c; };
  const exigirEmp = (c) => { exigir(c); if (!c.emprendedor) prohibido(); return c; };
  const exigirAdmin = (c) => { exigir(c); if (!c.admin) prohibido(); return c; };

  /* ---------------------------------------------------------------- funciones y vistas SQL */
  const estadoPedido = (p) => uno('estados_pedido', 'id_estado_pedido', p.id_estado_pedido).nombre_estado_pedido;
  const idEstadoPedido = (nombre) => uno('estados_pedido', 'nombre_estado_pedido', nombre).id_estado_pedido;
  const publicacion = (id) => uno('publicaciones', 'id_publicacion', id);
  const producto = (id) => uno('productos', 'id_producto', id);
  const negocio = (id) => uno('negocios', 'id_negocio', id);
  const usuario = (id) => uno('usuarios', 'id_usuario', id);
  const negocioDePub = (pu) => negocio(producto(pu.id_producto).id_negocio);
  const detallesPub = (idPub) => donde('detalle_publicacion', (d) => d.id_publicacion === idPub);
  const detallesPedido = (idPed) => donde('detalle_pedido', (d) => d.id_pedido === idPed);
  const tipoDisp = (pu) => uno('tipos_disponibilidad', 'id_tipo_disponibilidad', pu.id_tipo_disponibilidad);
  const lugar = (id) => uno('lugares_entrega', 'id_lugar_entrega', id);
  const categoria = (id) => uno('categorias', 'id_categoria', id);
  const imagenProducto = (idP) => {
    const i = bd.imagenes_productos.find((x) => x.id_producto === idP && x.principal_imagen_producto && x.estado_imagen_producto);
    return i ? i.ruta_imagen_producto : null;
  };

  function emprendimientoActivo(n) {
    const e = uno('estados_negocio', 'id_estado_negocio', n.id_estado_negocio);
    return e.nombre_estado_negocio === 'Aprobado' && e.estado_estado_negocio && usuario(n.id_usuario).estado_usuario;
  }
  function totalPedido(p) {   // fn_calcular_total_pedido
    return num(detallesPedido(p.id_pedido).reduce((s, d) => s + (p.fecha_confirmacion_pedido ? d.cantidad_confirmada_detalle_pedido : d.cantidad_solicitada_detalle_pedido) * d.precio_unitario_detalle_pedido, 0));
  }
  function stock(pu) {        // fn_calcular_stock_disponible
    let usado = 0;
    for (const p of donde('pedidos', (x) => x.id_publicacion === pu.id_publicacion)) {
      const e = estadoPedido(p);
      if (['Confirmado', 'Cancelación solicitada', 'Entregado', 'No retirado'].includes(e)
        || (e === 'Cancelado' && p.fecha_confirmacion_pedido && !p.liberar_unidades_pedido)) {
        usado += detallesPedido(p.id_pedido).reduce((s, d) => s + (d.cantidad_confirmada_detalle_pedido || 0), 0);
      }
      if (e === 'Contrapropuesta pendiente') {
        const c = bd.contrapropuestas.find((x) => x.id_pedido === p.id_pedido && x.estado_contrapropuesta === 'pendiente');
        if (c) usado += donde('detalle_contrapropuesta', (d) => d.id_contrapropuesta === c.id_contrapropuesta)
          .reduce((s, d) => s + d.cantidad_autorizada_detalle_contrapropuesta, 0);
      }
    }
    return Math.max(0, pu.cantidad_limite_publicacion - usado);
  }
  function horarioValido(pu) { // fn_validar_horario_pedido
    const pr = producto(pu.id_producto), n = negocio(pr.id_negocio);
    return pu.estado_publicacion === 'activa' && Date.now() < ms(pu.fecha_limite_solicitud_publicacion) && pr.estado_producto
      && emprendimientoActivo(n) && tipoDisp(pu).estado_tipo_disponibilidad && lugar(pu.id_lugar_entrega).estado_lugar_entrega
      && detallesPub(pu.id_publicacion).some((d) => d.estado_detalle_publicacion);
  }
  function disponible(pu) {    // vw_publicaciones_disponibles
    const pr = producto(pu.id_producto);
    return horarioValido(pu) && categoria(pr.id_categoria).estado_categoria
      && (tipoDisp(pu).permite_exceder_tipo_disponibilidad || stock(pu) > 0);
  }
  const precioDesde = (pu) => {
    const p = detallesPub(pu.id_publicacion).filter((d) => d.estado_detalle_publicacion).map((d) => Number(d.precio_detalle_publicacion));
    return p.length ? Math.min(...p) : null;
  };
  const publicacionesActivas = (idN) => bd.publicaciones.filter((pu) => producto(pu.id_producto).id_negocio === idN
    && horarioValido(pu) && (tipoDisp(pu).permite_exceder_tipo_disponibilidad || stock(pu) > 0)).length;
  const pedidosDeNegocio = (idN) => bd.pedidos.filter((p) => negocioDePub(publicacion(p.id_publicacion)).id_negocio === idN);
  const ventasNegocio = (idN) => num(pedidosDeNegocio(idN).filter((p) => estadoPedido(p) === 'Entregado')
    .reduce((s, p) => s + detallesPedido(p.id_pedido).reduce((t, d) => t + d.cantidad_confirmada_detalle_pedido * d.precio_unitario_detalle_pedido, 0), 0));
  const unidadesVendidas = (idP) => bd.pedidos.filter((p) => publicacion(p.id_publicacion).id_producto === idP && estadoPedido(p) === 'Entregado')
    .reduce((s, p) => s + detallesPedido(p.id_pedido).reduce((t, d) => t + d.cantidad_confirmada_detalle_pedido, 0), 0);
  const documentosVigentes = () => {
    const vig = bd.documentos_legales.filter((d) => d.activo_documento_legal && ms(d.fecha_publicacion_documento_legal) <= Date.now() && ms(d.fecha_vigencia_documento_legal) <= Date.now());
    const porClave = {};
    for (const d of ordenar(vig, (x) => ms(x.fecha_vigencia_documento_legal), true)) {
      const k = d.tipo_documento_legal + '|' + d.codigo_documento_legal;
      if (!porClave[k]) porClave[k] = d;
    }
    return ordenar(Object.values(porClave), (d) => d.tipo_documento_legal + d.codigo_documento_legal);
  };

  function filaCatalogo(pu) {  // SQL_CATALOGO
    const pr = producto(pu.id_producto), n = negocio(pr.id_negocio), c = categoria(pr.id_categoria);
    return {
      id_publicacion: pu.id_publicacion, titulo_publicacion: pu.titulo_publicacion, id_producto: pr.id_producto,
      nombre_producto: pr.nombre_producto, id_negocio: n.id_negocio, nombre_negocio: n.nombre_negocio,
      nombre_lugar_entrega: lugar(pu.id_lugar_entrega).nombre_lugar_entrega, nombre_tipo_disponibilidad: tipoDisp(pu).nombre_tipo_disponibilidad,
      fecha_limite_solicitud_publicacion: pu.fecha_limite_solicitud_publicacion, fecha_entrega_publicacion: pu.fecha_entrega_publicacion,
      cantidad_disponible: pu.mostrar_disponibilidad_publicacion ? stock(pu) : null, precio_desde: precioDesde(pu),
      id_categoria: c.id_categoria, nombre_categoria: c.nombre_categoria, imagen: imagenProducto(pr.id_producto),
    };
  }
  const catalogo = () => bd.publicaciones.filter(disponible).map(filaCatalogo);

  function filaPedido(p) {     // SQL_PEDIDOS
    const pu = publicacion(p.id_publicacion), n = negocioDePub(pu), mp = uno('modalidades_pago', 'id_modalidad_pago', p.id_modalidad_pago);
    return {
      id_pedido: p.id_pedido, id_usuario: p.id_usuario, estado: estadoPedido(p), id_publicacion: pu.id_publicacion,
      titulo_publicacion: pu.titulo_publicacion, id_negocio: n.id_negocio, nombre_negocio: n.nombre_negocio,
      nombre_lugar_entrega: lugar(pu.id_lugar_entrega).nombre_lugar_entrega, fecha_entrega_publicacion: pu.fecha_entrega_publicacion,
      fecha_limite_retiro_publicacion: pu.fecha_limite_retiro_publicacion, fecha_limite_resolucion_publicacion: pu.fecha_limite_resolucion_publicacion,
      fecha_creacion_pedido: p.fecha_creacion_pedido, fecha_confirmacion_pedido: p.fecha_confirmacion_pedido, fecha_pago_pedido: p.fecha_pago_pedido,
      nombre_modalidad_pago: mp ? mp.nombre_modalidad_pago : null, observacion_pedido: p.observacion_pedido,
      indicaciones:pu.indicaciones_entrega_publicacion,motivo:p._motivo,
      total_original:num(detallesPedido(p.id_pedido).reduce((s,l)=>s+l.cantidad_solicitada_detalle_pedido*l.precio_unitario_detalle_pedido,0)),
      total:estadoPedido(p)==='Contrapropuesta pendiente'?num(contrapropuesta(p.id_pedido).lineas.reduce((s,l)=>s+l.precio*l.autorizada,0)):totalPedido(p), comprador: nombreCompleto(usuario(p.id_usuario)),
    };
  }
  const nombreOpcion = (dp) => {
    const v = uno('variantes_producto', 'id_variante_producto', dp.id_variante_producto);
    return v ? v.nombre_variante_producto : producto(publicacion(dp.id_publicacion).id_producto).nombre_producto;
  };
  const lineas = (idPed) => ordenar(detallesPedido(idPed), (d) => d.id_detalle_pedido).map((d) => ({
    id_detalle_pedido: d.id_detalle_pedido, id_detalle_publicacion: d.id_detalle_publicacion,
    opcion: nombreOpcion(uno('detalle_publicacion', 'id_detalle_publicacion', d.id_detalle_publicacion)),
    solicitada: d.cantidad_solicitada_detalle_pedido, confirmada: d.cantidad_confirmada_detalle_pedido, precio: Number(d.precio_unitario_detalle_pedido),
  }));
  const historial = (idPed) => ordenar(donde('historial_estados_pedido', (h) => h.id_pedido === idPed), (h) => h.fecha_historial_estado_pedido + String(h.id_historial_estado_pedido).padStart(6, '0'))
    .map((h) => ({ fecha: h.fecha_historial_estado_pedido,
      anterior: h.id_estado_pedido_anterior ? uno('estados_pedido', 'id_estado_pedido', h.id_estado_pedido_anterior).nombre_estado_pedido : null,
      nuevo: uno('estados_pedido', 'id_estado_pedido', h.id_estado_pedido_nuevo).nombre_estado_pedido }));
  function contrapropuesta(idPed) {
    const c = uno('contrapropuestas', 'id_pedido', idPed);
    if (!c) return null;
    return { id_contrapropuesta: c.id_contrapropuesta, estado: c.estado_contrapropuesta, observacion: c.observacion_contrapropuesta,
      respuesta: c.respuesta_contrapropuesta, fecha: c.fecha_creacion_contrapropuesta,
      lineas: ordenar(donde('detalle_contrapropuesta', (d) => d.id_contrapropuesta === c.id_contrapropuesta), (d) => d.id_detalle_contrapropuesta).map((d) => {
        const dp = uno('detalle_publicacion', 'id_detalle_publicacion', d.id_detalle_publicacion);
        return { id_detalle_publicacion: d.id_detalle_publicacion, opcion: nombreOpcion(dp), autorizada: d.cantidad_autorizada_detalle_contrapropuesta, precio: Number(dp.precio_detalle_publicacion) };
      }) };
  }
  function resena(idPed) {
    const r = uno('resenas_productos', 'id_pedido', idPed);
    return r && { id_resena_producto: r.id_resena_producto, calificacion: r.calificacion_resena_producto,
      comentario: r.comentario_resena_producto, visible: r.estado_resena_producto, fecha: r.fecha_creacion_resena_producto };
  }

  /* ---------------------------------------------------------------- triggers */
  function auditar(idU, codigo, tablaA, registro, anteriores, nuevos, descripcion, origen = 'usuario') {
    const t = uno('tipos_accion_auditoria', 'codigo_tipo_accion_auditoria', codigo);
    bd.auditoria.push({ id_auditoria: nuevoId('auditoria', 'id_auditoria'), id_usuario: idU, id_tipo_accion_auditoria: t.id_tipo_accion_auditoria,
      tabla_auditoria: tablaA, registro_auditoria: registro, datos_anteriores_auditoria: anteriores, datos_nuevos_auditoria: nuevos,
      descripcion_auditoria: descripcion, origen_auditoria: origen, fecha_auditoria: ahora() });
  }
  function notificar(idU, titulo, mensaje, extra = {}) {
    bd.notificaciones.push({ id_notificacion: nuevoId('notificaciones', 'id_notificacion'), id_usuario: idU, id_pedido: null,
      id_solicitud_negocio: null, id_publicacion: null, titulo_notificacion: titulo, mensaje_notificacion: mensaje,
      estado_notificacion: true, fecha_creacion_notificacion: ahora(), fecha_lectura_notificacion: null, ...extra });
  }
  /* tg_registrar_historial_pedido + tg_notificar_estado_pedido + tg_auditar_operacion */
  function cambiarEstado(p, nuevo, actor) {
    const antes = clon(p), anterior = p.id_estado_pedido;
    p.id_estado_pedido = idEstadoPedido(nuevo);
    p.fecha_actualizacion_pedido = ahora();
    if (nuevo === 'Confirmado' && !p.fecha_confirmacion_pedido) p.fecha_confirmacion_pedido = ahora();
    registrarCambio(p, anterior, actor, antes);
  }
  function registrarCambio(p, anterior, actor, antes) {
    const nuevo = estadoPedido(p);
    bd.historial_estados_pedido.push({ id_historial_estado_pedido: nuevoId('historial_estados_pedido', 'id_historial_estado_pedido'),
      id_pedido: p.id_pedido, id_estado_pedido_anterior: anterior, id_estado_pedido_nuevo: p.id_estado_pedido, id_usuario: actor,
      observacion_historial_estado_pedido: null, fecha_historial_estado_pedido: ahora() });
    const vendedor = negocioDePub(publicacion(p.id_publicacion)).id_usuario;
    const destinos = ['Pendiente', 'Cancelación solicitada'].includes(nuevo) ? [vendedor]
      : ['Confirmado', 'Cancelado', 'Expirado', 'Entregado', 'No retirado', 'Rechazado'].includes(nuevo) ? [p.id_usuario, vendedor] : [p.id_usuario];
    for (const d of new Set(destinos)) notificar(d, 'Pedido: ' + nuevo, `El pedido #${p.id_pedido} se encuentra en estado ${nuevo}.`, { id_pedido: p.id_pedido });
    auditar(null, antes ? 'ACTUALIZAR' : 'INSERTAR', 'pedidos', { id_pedido: p.id_pedido }, antes, clon(p), null, 'base_datos');
  }
  /* sp_expirar_pedido: se aplica al consultar, como lo haría la tarea programada del servidor. */
  function expirarVencidos() {
    for (const p of bd.pedidos) {
      const e = estadoPedido(p), pu = publicacion(p.id_publicacion);
      if (['Pendiente', 'Contrapropuesta pendiente'].includes(e) && Date.now() >= ms(pu.fecha_limite_resolucion_publicacion)) {
        for (const c of bd.contrapropuestas) if (c.id_pedido === p.id_pedido && c.estado_contrapropuesta === 'pendiente') { c.estado_contrapropuesta = 'expirada'; c.fecha_respuesta_contrapropuesta = ahora(); }
        cambiarEstado(p, 'Expirado', null);
      }
    }
  }

  /* ---------------------------------------------------------------- paginación (sql.paginar) */
  function paginar(lista, q, porPagina, extra = {}) {
    const pagina = Math.max(1, parseInt(q.get('pagina') || '1', 10) || 1);
    const tam = Math.min(50, Math.max(1, parseInt(q.get('tam') || porPagina, 10) || porPagina));
    return { total: lista.length, pagina, paginas: Math.max(1, Math.ceil(lista.length / tam)), resultados: lista.slice((pagina - 1) * tam, pagina * tam), ...extra };
  }

  /* ---------------------------------------------------------------- credenciales de entrega */
  function generarCredenciales(idPed) {
    const pin = String(Math.floor(Math.random() * 1e6)).padStart(6, '0');
    const token = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
    bd._credenciales[idPed] = { pin: hashDemo('pin:' + pin), qr: hashDemo('qr:' + token), mostrado: false, demoPin:pin, demoQr:`UNIBITE:${idPed}:${token}` };
    return { pin, qr: `UNIBITE:${idPed}:${token}` };
  }
  function crearConfirmacion(idPed) {
    generarCredenciales(idPed);
    const previo = uno('confirmaciones_entrega', 'id_pedido', idPed);
    const datos = { id_pedido: idPed, id_usuario: null, intentos_confirmacion_entrega: 0, metodo_confirmacion_entrega: null,
      fecha_generacion_confirmacion_entrega: ahora(), fecha_validacion_confirmacion_entrega: null, fecha_bloqueo_hasta_confirmacion_entrega: null, estado_confirmacion_entrega: true };
    if (previo) Object.assign(previo, datos);
    else bd.confirmaciones_entrega.push({ id_confirmacion_entrega: nuevoId('confirmaciones_entrega', 'id_confirmacion_entrega'), ...datos });
  }
  /* sp_confirmar_entrega */
  function confirmarEntrega(p, actor, metodo, valor) {
    const pu = publicacion(p.id_publicacion);
    if (negocioDePub(pu).id_usuario !== actor) regla('Actor no autorizado');
    if (!(estadoPedido(p) === 'Confirmado' && Date.now() <= ms(pu.fecha_limite_retiro_publicacion))) regla('Entrega no permitida en el estado o plazo actual');
    const c = uno('confirmaciones_entrega', 'id_pedido', p.id_pedido);
    if (!c || !c.estado_confirmacion_entrega || c.fecha_validacion_confirmacion_entrega) regla('Credencial inhabilitada');
    if (c.fecha_bloqueo_hasta_confirmacion_entrega && ms(c.fecha_bloqueo_hasta_confirmacion_entrega) > Date.now()) return 'bloqueado';
    let intentos = c.fecha_bloqueo_hasta_confirmacion_entrega ? 0 : c.intentos_confirmacion_entrega;
    const cred = bd._credenciales[p.id_pedido] || {};
    const correcto = metodo === 'manual' ? cred.pin === hashDemo('pin:' + valor) : cred.qr === hashDemo('qr:' + valor);
    if (!correcto) {
      intentos += 1;
      c.intentos_confirmacion_entrega = intentos;
      c.fecha_bloqueo_hasta_confirmacion_entrega = intentos >= 5 ? new Date(Date.now() + 5 * 60e3).toISOString() : null;
      return intentos >= 5 ? 'bloqueado' : 'incorrecto';
    }
    Object.assign(c, { id_usuario: actor, metodo_confirmacion_entrega: metodo, fecha_validacion_confirmacion_entrega: ahora(), estado_confirmacion_entrega: false });
    delete bd._credenciales[p.id_pedido];
    cambiarEstado(p, 'Entregado', actor);
    return 'entregado';
  }

  /* ---------------------------------------------------------------- lectura de formularios e imágenes */
  async function cuerpo(datos, formulario) {
    if (!formulario) return datos || {};
    const d = {};
    for (const [k, v] of formulario.entries()) d[k] = v;
    d.fotos_adicionales=formulario.getAll('fotos_adicionales').filter(f=>f instanceof File && f.size);
    return d;
  }
  const leerImagen = (archivo) => new Promise((ok, mal) => {
    if (!archivo || !archivo.size) return ok(null);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(archivo.type) || archivo.size > 3 * 1024 * 1024) return mal(new ErrorApi(409, 'La imagen debe ser JPG, PNG o WEBP de hasta 3 MB.'));
    // Se reduce a 1000 px y JPEG para que quepa en el almacenamiento del navegador.
    const url = URL.createObjectURL(archivo), img = new Image();
    img.onload = () => {
      const escala = Math.min(1, 1000 / Math.max(img.width, img.height));
      const lienzo = document.createElement('canvas');
      lienzo.width = Math.round(img.width * escala); lienzo.height = Math.round(img.height * escala);
      lienzo.getContext('2d').drawImage(img, 0, 0, lienzo.width, lienzo.height);
      URL.revokeObjectURL(url);
      ok(lienzo.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); mal(new ErrorApi(409, 'No se pudo leer la imagen.')); };
    img.src = url;
  });

  /* ---------------------------------------------------------------- perfil (views_auth.perfil) */
  function perfil(u) {
    const p = persona(u), n = negocioDeUsuario(u.id_usuario), c = uno('carreras', 'id_carrera', p.id_carrera);
    return { id_usuario: u.id_usuario, nombres: p.nombres_persona, apellidos: p.apellidos_persona, correo: u.correo_principal_usuario,
      correo_verificado: u.correo_principal_verificado_usuario, correo_institucional: u.correo_institucional_usuario,
      correo_institucional_verificado: u.correo_institucional_verificado_usuario,
      tipo_persona: uno('tipos_persona', 'id_tipo_persona', p.id_tipo_persona).nombre_tipo_persona, tiene_cedula: p.tiene_cedula,
      carrera: c ? c.nombre_carrera : null, roles: rolesDe(u.id_usuario).sort(),
      negocio: n ? { id_negocio: n.id_negocio, nombre: n.nombre_negocio, estado: estadoNegocio(n) } : null };
  }
  function datosPerfil(u) {
    const p = persona(u), c = uno('carreras', 'id_carrera', p.id_carrera);
    return { nombres: p.nombres_persona, apellidos: p.apellidos_persona, telefono: p.telefono_persona, id_carrera: p.id_carrera,
      carrera: c ? c.nombre_carrera : null, tipo_persona: uno('tipos_persona', 'id_tipo_persona', p.id_tipo_persona).nombre_tipo_persona,
      correo: u.correo_principal_usuario, correo_institucional: u.correo_institucional_usuario,
      miembro_desde: u.fecha_creacion_usuario, ultimo_acceso: u.ultimo_acceso_usuario };
  }
  const carrerasActivas = () => ordenar(donde('carreras', (c) => c.estado_carrera), (c) => c.nombre_carrera).map((c) => ({ id_carrera: c.id_carrera, nombre_carrera: c.nombre_carrera }));
  const SIN_CORREO = 'Verificación simulada. Usa el código 123456 en esta demo.';

  /* ---------------------------------------------------------------- landing */
  const imagenLanding = (r) => r || null;
  function filaDestacado(d) {
    const p = producto(d.id_producto), n = negocio(p.id_negocio), c = categoria(p.id_categoria);
    const pub = ordenar(bd.publicaciones.filter((x) => x.id_producto === p.id_producto && disponible(x)), (x) => x.fecha_limite_solicitud_publicacion)[0];
    const fc = pub ? filaCatalogo(pub) : null;
    const f = { id: d.id_destacado_landing, id_producto: p.id_producto, nombre_producto: p.nombre_producto, descripcion_producto: p.descripcion_producto,
      precio_producto: Number(p.precio_producto), estado_producto: p.estado_producto, nombre_negocio: n.nombre_negocio, nombre_categoria: c.nombre_categoria,
      titulo: d.titulo_destacado_landing, etiqueta: d.etiqueta_destacado_landing, descripcion: d.descripcion_destacado_landing, imagen: d.imagen_destacado_landing,
      orden: d.orden_destacado_landing, visible: d.visible_destacado_landing, fecha_inicio: d.fecha_inicio_destacado_landing, fecha_fin: d.fecha_fin_destacado_landing,
      imagen_producto: imagenProducto(p.id_producto), id_publicacion: fc?.id_publicacion ?? null, precio_desde: fc?.precio_desde ?? null,
      cantidad_disponible: fc?.cantidad_disponible ?? null, fecha_entrega_publicacion: fc?.fecha_entrega_publicacion ?? null,
      nombre_lugar_entrega: fc?.nombre_lugar_entrega ?? null, fecha_limite_solicitud_publicacion: fc?.fecha_limite_solicitud_publicacion ?? null };
    f.imagen_url = imagenLanding(f.imagen) || f.imagen_producto;
    f.titulo_mostrado = f.titulo || f.nombre_producto;
    f.descripcion_mostrada = f.descripcion || f.descripcion_producto;
    return f;
  }
  const filaSeccion = (s) => ({ id: s.id_seccion_landing, clave: s.clave_seccion_landing, etiqueta: s.etiqueta_seccion_landing, titulo: s.clave_seccion_landing==='destacados'?(s._titulo_destacados||'Productos más vendidos'):s.titulo_seccion_landing,
    subtitulo: s.subtitulo_seccion_landing, texto_boton: s.texto_boton_seccion_landing, enlace_boton: s.enlace_boton_seccion_landing,
    imagen: s.imagen_seccion_landing, imagen_secundaria: s.imagen_secundaria_seccion_landing, orden: s.orden_seccion_landing,
    visible: s.visible_seccion_landing, actualizado: s.fecha_actualizacion_seccion_landing,
    imagen_url: imagenLanding(s.imagen_seccion_landing), imagen_secundaria_url: imagenLanding(s.imagen_secundaria_seccion_landing) });
  const filaRecomendacion = (r) => ({ id: r.id_recomendacion_landing, titulo: r.titulo_recomendacion_landing, texto: r.texto_recomendacion_landing,
    autor: r.autor_recomendacion_landing, icono: r.icono_recomendacion_landing, id_producto: r.id_producto,
    nombre_producto: r.id_producto ? producto(r.id_producto)?.nombre_producto ?? null : null, orden: r.orden_recomendacion_landing, visible: r.visible_recomendacion_landing });
  const ordenLanding = (campoOrden, campoId) => (a, b) => (a[campoOrden] - b[campoOrden]) || (a[campoId] - b[campoId]);
  function estadisticas() {
    return { emprendimientos: bd.negocios.filter(emprendimientoActivo).length, publicaciones: catalogo().length,
      categorias: donde('categorias', (c) => c.estado_categoria).length, lugares: donde('lugares_entrega', (l) => l.estado_lugar_entrega).length };
  }
  const categoriasConConteo = (conDesc) => {
    const cat = catalogo();
    return ordenar(donde('categorias', (c) => c.estado_categoria), (c) => c.nombre_categoria).map((c) => ({ id_categoria: c.id_categoria, nombre_categoria: c.nombre_categoria,
      ...(conDesc ? { descripcion_categoria: c.descripcion_categoria } : {}), disponibles: cat.filter((x) => x.id_categoria === c.id_categoria).length }));
  };
  const lugaresActivos = () => ordenar(donde('lugares_entrega', (l) => l.estado_lugar_entrega), (l) => l.nombre_lugar_entrega)
    .map((l) => ({ id_lugar_entrega: l.id_lugar_entrega, nombre_lugar_entrega: l.nombre_lugar_entrega, descripcion_lugar_entrega: l.descripcion_lugar_entrega }));
  const emprendimientos = (conLogo) => ordenar(bd.negocios.filter(emprendimientoActivo), (n) => n.nombre_negocio).slice(0, 8).map((n) => ({
    id_negocio: n.id_negocio, nombre_negocio: n.nombre_negocio, descripcion_negocio: n.descripcion_negocio,
    ...(conLogo ? { logo_negocio: n.logo_negocio } : {}), publicaciones_activas: publicacionesActivas(n.id_negocio) }));
  const docsPublicos = () => documentosVigentes().map((d) => ({ id_documento_legal: d.id_documento_legal, tipo_documento_legal: d.tipo_documento_legal,
    codigo_documento_legal: d.codigo_documento_legal, titulo_documento_legal: d.titulo_documento_legal, version_documento_legal: d.version_documento_legal,
    fecha_vigencia_documento_legal: d.fecha_vigencia_documento_legal }));
  const productoLandingValido = (id) => {
    const p = producto(Number(id));
    return p && p.estado_producto && emprendimientoActivo(negocio(p.id_negocio));
  };

  /* ---------------------------------------------------------------- catálogos de administración */
  const CATALOGOS = {
    categorias: { t: 'categorias', id: 'id_categoria', nombre: 'nombre_categoria', desc: 'descripcion_categoria', estado: 'estado_categoria',
      uso: (id) => bd.productos.filter((p) => p.id_categoria === id).length },
    lugares: { t: 'lugares_entrega', id: 'id_lugar_entrega', nombre: 'nombre_lugar_entrega', desc: 'descripcion_lugar_entrega', estado: 'estado_lugar_entrega',
      uso: (id) => bd.publicaciones.filter((p) => p.id_lugar_entrega === id).length },
    carreras: { t: 'carreras', id: 'id_carrera', nombre: 'nombre_carrera', desc: null, estado: 'estado_carrera',
      uso: (id) => bd.personas.filter((p) => p.id_carrera === id).length },
    modalidades: { t: 'modalidades_pago', id: 'id_modalidad_pago', nombre: 'nombre_modalidad_pago', desc: 'descripcion_modalidad_pago', estado: 'estado_modalidad_pago',
      uso: (id) => bd.negocios_modalidades_pago.filter((m) => m.id_modalidad_pago === id).length },
  };
  const cfg = (n) => CATALOGOS[n] || noExiste('Catálogo no válido.');

  /* ---------------------------------------------------------------- emprendedor */
  function filaProducto(p) {
    return { id_producto: p.id_producto, nombre_producto: p.nombre_producto, descripcion_producto: p.descripcion_producto, precio_producto: Number(p.precio_producto),
      archivado:!!p._archivado,estado_producto: p.estado_producto, id_categoria: p.id_categoria, nombre_categoria: categoria(p.id_categoria).nombre_categoria,
      fecha_actualizacion_producto: p.fecha_actualizacion_producto, unidades_vendidas: unidadesVendidas(p.id_producto),
      unidad:p._unidad||'unidad', ingredientes:p._ingredientes||'', alergenos:p._alergenos||'', conservacion:p._conservacion||'', variantes: bd.variantes_producto.filter((v) => v.id_producto === p.id_producto && v.estado_variante_producto).length, imagen: imagenProducto(p.id_producto) };
  }
  function filaPublicacionEmp(pu) {
    const pr = producto(pu.id_producto);
    return { id_publicacion: pu.id_publicacion, titulo_publicacion: pu.titulo_publicacion, estado_publicacion: pu.estado_publicacion, nombre_producto: pr.nombre_producto,
      id_producto: pr.id_producto, nombre_lugar_entrega: lugar(pu.id_lugar_entrega).nombre_lugar_entrega, nombre_tipo_disponibilidad: tipoDisp(pu).nombre_tipo_disponibilidad,
      cantidad_limite_publicacion: pu.cantidad_limite_publicacion, disponibles: stock(pu), recibe_solicitudes: horarioValido(pu),
      fecha_limite_solicitud_publicacion: pu.fecha_limite_solicitud_publicacion, fecha_entrega_publicacion: pu.fecha_entrega_publicacion,
      pedidos: bd.pedidos.filter((p) => p.id_publicacion === pu.id_publicacion).length };
  }
  function productoPropio(c, id) {
    const p = producto(Number(id));
    if (!p || p.id_negocio !== c.emprendedor) noExiste('Producto no encontrado.');
    return p;
  }
  function publicacionPropia(c, id) {
    const pu = publicacion(Number(id));
    if (!pu || producto(pu.id_producto).id_negocio !== c.emprendedor) noExiste('Publicación no encontrada.');
    return pu;
  }
  function pedidoRecibido(c, id) {
    const p = uno('pedidos', 'id_pedido', Number(id));
    if (!p || negocioDePub(publicacion(p.id_publicacion)).id_negocio !== c.emprendedor) noExiste('Pedido no encontrado.');
    return p;
  }
  function pedidoPropio(c, id) {
    const p = uno('pedidos', 'id_pedido', Number(id));
    if (!p || p.id_usuario !== c.id) noExiste('Pedido no encontrado.');
    return p;
  }
  function guardarImagenProducto(p, dataUrl) {
    if (!dataUrl) return;
    for (const i of bd.imagenes_productos) if (i.id_producto === p.id_producto) i.principal_imagen_producto = false;
    const orden = bd.imagenes_productos.filter((i) => i.id_producto === p.id_producto).reduce((m, i) => Math.max(m, i.orden_imagen_producto), 0) + 1;
    bd.imagenes_productos.push({ id_imagen_producto: nuevoId('imagenes_productos', 'id_imagen_producto'), id_producto: p.id_producto, ruta_imagen_producto: dataUrl,
      orden_imagen_producto: orden, principal_imagen_producto: true, estado_imagen_producto: true, fecha_registro_imagen_producto: ahora() });
  }
  async function prepararFotos(d){const archivos=d.fotos_adicionales||[];if(archivos.length>3)regla('Puedes agregar hasta tres fotos adicionales por vez.');return Promise.all(archivos.map(leerImagen));}
  function guardarFotosAdicionales(p,imagenes){for(const ruta of imagenes){if(!ruta)continue;const existe=bd.imagenes_productos.some(i=>i.id_producto===p.id_producto&&i.principal_imagen_producto&&i.estado_imagen_producto);bd.imagenes_productos.push({id_imagen_producto:nuevoId('imagenes_productos','id_imagen_producto'),id_producto:p.id_producto,ruta_imagen_producto:ruta,orden_imagen_producto:bd.imagenes_productos.filter(i=>i.id_producto===p.id_producto).length+1,principal_imagen_producto:!existe,estado_imagen_producto:true,fecha_registro_imagen_producto:ahora()});}}
  function validarProducto(d) {
    const nombre = txt(d.nombre_producto), desc = txt(d.descripcion_producto), precio = Number(d.precio_producto), cat = Number(d.id_categoria);
    if (!nombre || !desc) regla('Completa nombre y descripción.');
    if (!(precio >= 0.01)) regla('El precio debe ser mayor que cero.');
    const c = categoria(cat);
    if (!c || !c.estado_categoria) regla('Categoría no disponible.');
    return { nombre_producto: nombre.slice(0, 100), descripcion_producto: desc, precio_producto: num(precio), id_categoria: cat, _unidad:txt(d.unidad)||'unidad', _ingredientes:txt(d.ingredientes).slice(0,500), _alergenos:txt(d.alergenos).slice(0,500), _conservacion:txt(d.conservacion).slice(0,500) };
  }
  const CAMPOS_FECHA = ['fecha_limite_solicitud_publicacion', 'fecha_limite_resolucion_publicacion', 'fecha_entrega_publicacion', 'fecha_limite_retiro_publicacion'];
  const fechasEnOrden = (f) => f.every((x, i) => i === 0 || ms(f[i - 1]) <= ms(x));

  function modalidadesNegocio(idN) {
    return ordenar(donde('modalidades_pago', (m) => m.estado_modalidad_pago), (m) => m.id_modalidad_pago).map((m) => {
      const nm = bd.negocios_modalidades_pago.find((x) => x.id_negocio === idN && x.id_modalidad_pago === m.id_modalidad_pago);
      return { id_modalidad_pago: m.id_modalidad_pago, nombre_modalidad_pago: m.nombre_modalidad_pago, instrucciones: nm ? nm.instrucciones_negocio_modalidad_pago : null, activa: nm ? nm.estado_negocio_modalidad_pago : false };
    });
  }
  function datosNegocio(idN) {
    const n = negocio(idN);
    return { id_negocio: n.id_negocio, nombre_negocio: n.nombre_negocio, descripcion_negocio: n.descripcion_negocio, telefono_negocio: n.telefono_negocio,
      estado: estadoNegocio(n), fecha_creacion_negocio: n.fecha_creacion_negocio, fecha_actualizacion_negocio: n.fecha_actualizacion_negocio,
      logo: n.logo_negocio && n.logo_negocio.startsWith('data:') ? n.logo_negocio : null, modalidades: modalidadesNegocio(idN) };
  }
  function filaResenaNegocio(r) {
    const p = uno('pedidos', 'id_pedido', r.id_pedido), pu = publicacion(p.id_publicacion), pr = producto(pu.id_producto);
    return { r, p, pu, pr, n: negocio(pr.id_negocio), comprador: usuario(p.id_usuario) };
  }

  /* ---------------------------------------------------------------- reportes */
  function reporte(tipo) {
    if (tipo === 'pedidos') return ordenar(clon(bd.estados_pedido), (e) => e.id_estado_pedido).map((e) => {
      const ps = bd.pedidos.filter((p) => p.id_estado_pedido === e.id_estado_pedido);
      return { estado: e.nombre_estado_pedido, pedidos: ps.length,
        monto: num(ps.reduce((s, p) => s + detallesPedido(p.id_pedido).reduce((t, d) => t + (d.cantidad_confirmada_detalle_pedido || 0) * d.precio_unitario_detalle_pedido, 0), 0)) };
    });
    if (tipo === 'ventas') return ordenar(bd.negocios.map((n) => ({ emprendimiento: n.nombre_negocio, estado: estadoNegocio(n),
      pedidos_entregados: pedidosDeNegocio(n.id_negocio).filter((p) => estadoPedido(p) === 'Entregado').length, ventas: ventasNegocio(n.id_negocio) })),
    (r) => -r.ventas * 1e6 + 0).sort((a, b) => (b.ventas - a.ventas) || a.emprendimiento.localeCompare(b.emprendimiento));
    if (tipo === 'usuarios') {
      const grupos = {};
      for (const u of bd.usuarios) {
        const tipoP = uno('tipos_persona', 'id_tipo_persona', persona(u).id_tipo_persona).nombre_tipo_persona;
        const roles = rolesDe(u.id_usuario);
        for (const r of roles.length ? roles : ['Sin rol']) {
          const k = tipoP + '|' + r;
          grupos[k] = grupos[k] || { tipo: tipoP, rol: r, usuarios: 0, activos: 0 };
          grupos[k].usuarios += 1; if (u.estado_usuario) grupos[k].activos += 1;
        }
      }
      return Object.values(grupos).sort((a, b) => a.tipo.localeCompare(b.tipo) || a.rol.localeCompare(b.rol));
    }
    if (tipo === 'productos') return bd.productos.map((pr) => {
      const ps = bd.pedidos.filter((p) => publicacion(p.id_publicacion).id_producto === pr.id_producto);
      return { producto: pr.nombre_producto, emprendimiento: negocio(pr.id_negocio).nombre_negocio, pedidos: ps.length,
        unidades: ps.reduce((s, p) => s + detallesPedido(p.id_pedido).reduce((t, d) => t + (d.cantidad_confirmada_detalle_pedido || 0), 0), 0) };
    }).sort((a, b) => (b.pedidos - a.pedidos) || (b.unidades - a.unidades) || a.producto.localeCompare(b.producto)).slice(0, 50);
    noExiste('Reporte no válido.');
  }
  const TITULOS_REPORTES = { pedidos: 'Pedidos por estado', ventas: 'Ventas por emprendimiento', usuarios: 'Usuarios por tipo y rol', productos: 'Productos más pedidos' };

  /* ================================================================ RUTAS ================================================================ */
  const R = [];
  const ruta = (metodo, patron, fn) => R.push([metodo, new RegExp('^' + patron.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '/?$'), fn]);

  /* ---------- público ---------- */
  ruta('GET', '/publico/inicio', () => ({
    estadisticas: estadisticas(), categorias: categoriasConConteo(true), lugares: lugaresActivos(),
    carreras: (() => {
      const ids = new Set(bd.negocios.filter(emprendimientoActivo).map((n) => persona(usuario(n.id_usuario)).id_carrera).filter(Boolean));
      return ordenar(bd.carreras.filter((c) => ids.has(c.id_carrera)), (c) => c.nombre_carrera).map((c) => ({ id_carrera: c.id_carrera, nombre_carrera: c.nombre_carrera }));
    })(),
    emprendimientos: emprendimientos(true), destacados: ordenar(catalogo(), (x) => x.fecha_limite_solicitud_publicacion).slice(0, 6), documentos: docsPublicos(),
  }));
  function configDestacados(){const sec=bd.secciones_landing.find(x=>x.clave_seccion_landing==='destacados');return {dias:sec?._dias_destacados||30,cantidad:sec?._cantidad_destacados||4,titulo:sec?._titulo_destacados||'Productos más vendidos',visible:!!sec?.visible_seccion_landing};}
  function destacadosAutomaticos(){
    const cfg=configDestacados(), conteo=new Map(), limite=Date.now()-cfg.dias*86400000;
    for(const pedido of bd.pedidos){
      if(estadoPedido(pedido)!=='Entregado')continue;
      const conf=uno('confirmaciones_entrega','id_pedido',pedido.id_pedido), fecha=conf?.fecha_validacion_confirmacion_entrega;
      if(!fecha||ms(fecha)<limite||ms(fecha)>Date.now())continue;
      const id=publicacion(pedido.id_publicacion).id_producto;
      const cantidad=detallesPedido(pedido.id_pedido).reduce((n,x)=>n+(Number(x.cantidad_confirmada_detalle_pedido)||0),0);
      conteo.set(id,(conteo.get(id)||0)+cantidad);
    }
    const pubs=bd.publicaciones.filter(disponible).sort((a,b)=>(ms(b.fecha_creacion_publicacion)||0)-(ms(a.fecha_creacion_publicacion)||0)||b.id_publicacion-a.id_publicacion), unicos=new Map();
    for(const pub of pubs)if(!unicos.has(pub.id_producto))unicos.set(pub.id_producto,pub);
    let resultados=[...unicos.values()].filter(p=>(conteo.get(p.id_producto)||0)>0).sort((a,b)=>(conteo.get(b.id_producto)||0)-(conteo.get(a.id_producto)||0)||b.id_publicacion-a.id_publicacion);
    const hayVentas=resultados.length>0;if(!hayVentas)resultados=[...unicos.values()];
    const filas=resultados.slice(0,cfg.cantidad).map((pub,i)=>{const f=filaDestacado({id_producto:pub.id_producto,orden_destacado_landing:i+1,visible_destacado_landing:true});const c=filaCatalogo(pub);return {...f,id_publicacion:pub.id_publicacion,precio_desde:c.precio_desde,nombre_lugar_entrega:c.nombre_lugar_entrega,fecha_entrega_publicacion:c.fecha_entrega_publicacion,unidades:conteo.get(pub.id_producto)||0};});
    return {config:cfg,filas,hayVentas};
  }
  ruta('GET', '/publico/landing', () => {
    const secciones = {};
    for (const s of bd.secciones_landing.filter((s) => s.visible_seccion_landing).sort(ordenLanding('orden_seccion_landing', 'id_seccion_landing'))) secciones[s.clave_seccion_landing] = filaSeccion(s);
    const automaticos=destacadosAutomaticos();
    const destacados=automaticos.filas;
    if(secciones.destacados){secciones.destacados.etiqueta=automaticos.hayVentas?'MÁS VENDIDOS':'PARA DESCUBRIR';secciones.destacados.titulo=automaticos.hayVentas?automaticos.config.titulo:'Descubre estos productos';secciones.destacados.subtitulo=automaticos.hayVentas?`Los más vendidos en los últimos ${automaticos.config.dias} días.`:'Publicaciones recientes disponibles en el campus.';}
    return { orden: Object.keys(secciones), secciones, destacados, ofertas: ordenar(catalogo(), (x) => x.fecha_limite_solicitud_publicacion).slice(0, 4),
      recomendaciones: bd.recomendaciones_landing.filter((r) => r.visible_recomendacion_landing).sort(ordenLanding('orden_recomendacion_landing', 'id_recomendacion_landing')).map(filaRecomendacion),
      estadisticas: estadisticas(), carreras:carrerasActivas(), categorias: categoriasConConteo(false), lugares: lugaresActivos(), emprendimientos: emprendimientos(false), documentos: docsPublicos() };
  });
  const ORDENES = {
    pronto: (a, b) => a.fecha_limite_solicitud_publicacion.localeCompare(b.fecha_limite_solicitud_publicacion) || a.id_publicacion - b.id_publicacion,
    precio: (a, b) => (a.precio_desde - b.precio_desde) || a.id_publicacion - b.id_publicacion,
    precio_desc: (a, b) => (b.precio_desde - a.precio_desde) || a.id_publicacion - b.id_publicacion,
    nuevo: (a, b) => b.id_publicacion - a.id_publicacion,
    vendidos: (a, b) => (unidadesVendidas(b.id_producto) - unidadesVendidas(a.id_producto)) || a.id_publicacion - b.id_publicacion,
  };
  ruta('GET', '/publico/publicaciones', (_, { q,c }) => {
    let l = catalogo();
    const t = txt(q.get('q'));
    if(q.get('favoritos')) {exigir(c);l=l.filter(x=>bd._favoritos[c.id]?.includes(x.id_publicacion));}
    const normal = v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    if(t) l=l.filter(x=>{
      const palabras=normal([x.titulo_publicacion,x.nombre_producto,x.nombre_negocio,...detallesPub(x.id_publicacion).filter(d=>d.estado_detalle_publicacion).map(nombreOpcion)].join(' '));
      return normal(t).split(/\s+/).every(k=>palabras.includes(k));
    });
    if (/^\d+$/.test(q.get('categoria') || '')) l = l.filter((x) => x.id_categoria === Number(q.get('categoria')));
    if (/^\d+$/.test(q.get('negocio') || '')) l = l.filter((x) => x.id_negocio === Number(q.get('negocio')));
    if (/^\d+$/.test(q.get('carrera') || '')) l = l.filter((x) => persona(usuario(negocio(x.id_negocio).id_usuario)).id_carrera === Number(q.get('carrera')));
    if (q.get('lugar')) l = l.filter((x) => x.nombre_lugar_entrega === q.get('lugar'));
    if(q.get('orden')==='relevancia'){
      const carrera=c&&persona(c.u).id_carrera;
      const score=x=>Math.log2(1+unidadesVendidas(x.id_producto))+(carrera&&persona(usuario(negocio(x.id_negocio).id_usuario)).id_carrera===carrera?1.1:0);
      return paginar(l.sort((a,b)=>score(b)-score(a)||ORDENES.pronto(a,b)),q,12);
    }
    return paginar(l.sort(ORDENES[q.get('orden')] || ORDENES.pronto), q, 12);
  });
  ruta('GET', '/publico/publicaciones/:id', ({ id }) => {
    const pu = publicacion(Number(id));
    if (!pu || !disponible(pu)) noExiste('La publicación no existe o ya no recibe solicitudes.');
    const base = filaCatalogo(pu), pr = producto(pu.id_producto), n = negocio(pr.id_negocio);
    const resenasProd = bd.resenas_productos.filter((r) => r.estado_resena_producto && publicacion(uno('pedidos', 'id_pedido', r.id_pedido).id_publicacion).id_producto === pr.id_producto);
    return { ...base, descripcion_publicacion: pu.descripcion_publicacion, indicaciones_entrega_publicacion: pu.indicaciones_entrega_publicacion,
      fecha_limite_resolucion_publicacion: pu.fecha_limite_resolucion_publicacion, fecha_limite_retiro_publicacion: pu.fecha_limite_retiro_publicacion,
      imagenes:bd.imagenes_productos.filter(i=>i.id_producto===pr.id_producto&&i.estado_imagen_producto).sort((a,b)=>a.orden_imagen_producto-b.orden_imagen_producto).map(i=>i.ruta_imagen_producto), descripcion_producto: pr.descripcion_producto, unidad:pr._unidad||'unidad', ingredientes:pr._ingredientes||'', alergenos:pr._alergenos||'', conservacion:pr._conservacion||'', flexible: tipoDisp(pu).permite_exceder_tipo_disponibilidad, descripcion_negocio: n.descripcion_negocio,
      opciones: detallesPub(pu.id_publicacion).filter((d) => d.estado_detalle_publicacion)
        .sort((a, b) => (a.precio_detalle_publicacion - b.precio_detalle_publicacion) || a.id_detalle_publicacion - b.id_detalle_publicacion)
        .map((d) => { const v = uno('variantes_producto', 'id_variante_producto', d.id_variante_producto);
          return { id_detalle_publicacion: d.id_detalle_publicacion, precio: Number(d.precio_detalle_publicacion), nombre: v ? v.nombre_variante_producto : 'Única', descripcion: v ? v.descripcion_variante_producto : null }; }),
      modalidades_pago: bd.negocios_modalidades_pago.filter((nm) => nm.id_negocio === n.id_negocio && nm.estado_negocio_modalidad_pago)
        .map((nm) => ({ nm, m: uno('modalidades_pago', 'id_modalidad_pago', nm.id_modalidad_pago) })).filter((x) => x.m.estado_modalidad_pago)
        .map(({ nm, m }) => ({ id_modalidad_pago: m.id_modalidad_pago, nombre_modalidad_pago: m.nombre_modalidad_pago, instrucciones_negocio_modalidad_pago: nm.instrucciones_negocio_modalidad_pago })),
      resenas: ordenar(resenasProd.slice(), (r) => r.fecha_creacion_resena_producto, true).slice(0, 3).map((r) => ({ calificacion: r.calificacion_resena_producto,
        comentario: r.comentario_resena_producto, fecha: r.fecha_creacion_resena_producto, comprador: persona(usuario(uno('pedidos', 'id_pedido', r.id_pedido).id_usuario)).nombres_persona })),
      calificacion: resenasProd.length ? Math.round(resenasProd.reduce((s, r) => s + r.calificacion_resena_producto, 0) / resenasProd.length * 10) / 10 : null };
  });
  ruta('GET', '/publico/emprendimientos/:id', ({ id }) => {
    const n = negocio(Number(id));
    if (!n || !emprendimientoActivo(n)) noExiste('Emprendimiento no disponible.');
    return { id_negocio: n.id_negocio, nombre_negocio: n.nombre_negocio, descripcion_negocio: n.descripcion_negocio, logo_negocio: n.logo_negocio,
      telefono_negocio: n.telefono_negocio, portada_negocio: n.portada_negocio, publicaciones_activas: publicacionesActivas(n.id_negocio),
      productos: ordenar(bd.productos.filter((p) => p.id_negocio === n.id_negocio && p.estado_producto && categoria(p.id_categoria).estado_categoria), (p) => p.nombre_producto)
        .map((p) => ({ id_producto: p.id_producto, nombre_producto: p.nombre_producto, descripcion_producto: p.descripcion_producto, precio_producto: Number(p.precio_producto), nombre_categoria: categoria(p.id_categoria).nombre_categoria })) };
  });
  ruta('GET', '/publico/registro/opciones', () => ({
    tipos_persona: ordenar(donde('tipos_persona', (t) => t.estado_tipo_persona), (t) => t.id_tipo_persona).map((t) => ({ id_tipo_persona: t.id_tipo_persona, nombre_tipo_persona: t.nombre_tipo_persona })),
    carreras: carrerasActivas(), documentos: docsPublicos(),
  }));
  ruta('GET', '/publico/documentos/:id', ({ id }) => {
    const d = documentosVigentes().find((x) => x.id_documento_legal === Number(id));
    if (!d) noExiste('Documento no vigente.');
    return { id_documento_legal: d.id_documento_legal, tipo_documento_legal: d.tipo_documento_legal, titulo_documento_legal: d.titulo_documento_legal,
      version_documento_legal: d.version_documento_legal, contenido_documento_legal: d.contenido_documento_legal, fecha_vigencia_documento_legal: d.fecha_vigencia_documento_legal };
  });

  /* ---------- autenticación ---------- */
  ruta('POST', '/auth/acceso', (_, { d }) => {
    const correo = txt(d.correo).toLowerCase();
    const u = bd.usuarios.find(u=>u.correo_principal_usuario===correo || (u.correo_institucional_verificado_usuario && u.correo_institucional_usuario===correo));
    if (!u || !u.estado_usuario || bd._claves[u.id_usuario] !== hashDemo(String(d.contrasena || ''))) throw new ErrorApi(401, 'Correo o contraseña incorrectos.');
    u.ultimo_acceso_usuario = ahora();
    return { token: 'local.' + u.id_usuario, usuario: perfil(u) };
  });
  ruta('POST', '/auth/registro', (_, { d }) => {
    const correo = txt(d.correo).toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) throw new ErrorApi(400, 'Correo no válido.');
    if(!/^\+?\d{7,15}$/.test(txt(d.telefono).replace(/\s/g,''))) regla('Ingresa un teléfono de contacto válido.');
    if (String(d.contrasena || '').length < 8) throw new ErrorApi(400, 'La contraseña debe tener al menos 8 caracteres.');
    if (!txt(d.nombres) || !txt(d.apellidos)) throw new ErrorApi(400, 'Completa nombres y apellidos.');
    const tipo = uno('tipos_persona', 'id_tipo_persona', Number(d.id_tipo_persona));
    if (!tipo || !tipo.estado_tipo_persona) throw new ErrorApi(400, 'Tipo de persona no válido.');
    if (tipo.nombre_tipo_persona === 'Estudiante' && !d.id_carrera) throw new ErrorApi(400, 'Los estudiantes deben elegir su carrera.');
    const terminos = documentosVigentes().filter((x) => x.tipo_documento_legal === 'terminos_condiciones').map((x) => x.id_documento_legal);
    if (terminos.some((t) => !(d.documentos_aceptados || []).includes(t))) throw new ErrorApi(400, 'Debes aceptar los términos y condiciones.');
    if (uno('usuarios', 'correo_principal_usuario', correo)) regla('Ese correo ya está registrado en UniBite.');
    const idP = nuevoId('personas', 'id_persona'), idU = nuevoId('usuarios', 'id_usuario');
    bd.personas.push({ id_persona: idP, id_tipo_persona: tipo.id_tipo_persona, id_carrera: d.id_carrera || null, nombres_persona: txt(d.nombres).slice(0, 100),
      apellidos_persona: txt(d.apellidos).slice(0, 100), tiene_cedula: false, telefono_persona: txt(d.telefono) || null, fecha_registro_persona: ahora() });
    bd.usuarios.push({ id_usuario: idU, id_persona: idP, correo_principal_usuario: correo, correo_institucional_usuario: null, correo_principal_verificado_usuario: false,
      correo_institucional_verificado_usuario: false, imagen_perfil_usuario: null, estado_usuario: true, fecha_creacion_usuario: ahora(), ultimo_acceso_usuario: ahora() });
    bd._claves[idU] = hashDemo(String(d.contrasena));
    // trg_asignar_rol_comprador
    bd.usuarios_roles.push({ id_usuario: idU, id_rol: rol('Comprador').id_rol, fecha_asignacion_usuario_rol: ahora(), estado_usuario_rol: true });
    for (const doc of documentosVigentes()) {
      let accion = { terminos_condiciones: 'aceptado', politica_privacidad: 'informado' }[doc.tipo_documento_legal];
      if (doc.tipo_documento_legal === 'consentimiento' && (d.documentos_aceptados || []).includes(doc.id_documento_legal)) accion = 'aceptado';
      if (accion) bd.registros_legales.push({ id_registro_legal: nuevoId('registros_legales', 'id_registro_legal'), id_usuario: idU, id_documento_legal: doc.id_documento_legal, accion_registro_legal: accion, fecha_registro_legal: ahora() });
    }
    const u = usuario(idU);
    return { token: 'local.' + idU, usuario: perfil(u), roles_asignados_por_trigger: [{ nombre_rol: 'Comprador', fecha_asignacion_usuario_rol: ahora() }],
      mensaje: 'Cuenta creada. ' + SIN_CORREO };
  });
  ruta('GET', '/auth/yo', (_, { c }) => {
    exigir(c);
    return { ...perfil(c.u), favoritos:bd._favoritos[c.id]||[], notificaciones: ordenar(bd.notificaciones.filter((n) => n.id_usuario === c.id && n.estado_notificacion && !n.fecha_lectura_notificacion),
      (n) => n.fecha_creacion_notificacion, true).map((n) => ({ id_notificacion: n.id_notificacion, titulo_notificacion: n.titulo_notificacion,
      mensaje_notificacion: n.mensaje_notificacion, fecha_creacion_notificacion: n.fecha_creacion_notificacion })) };
  });
  ruta('POST', '/auth/notificaciones/leidas', (_, { c,d }) => {
    exigir(c);
    for (const n of bd.notificaciones) if (n.id_usuario === c.id && (!d.id||n.id_notificacion===Number(d.id)) && !n.fecha_lectura_notificacion) n.fecha_lectura_notificacion = ahora();
    return { ok: true };
  });
  ruta('POST','/auth/verificar-correo',(_, {c,d})=>{
    exigir(c);if(txt(d.codigo)!=='123456')regla('El código de prueba es 123456.');
    if(d.tipo==='institucional'){
      if(!c.u.correo_institucional_usuario)regla('Falta el correo institucional.');
      c.u.correo_institucional_verificado_usuario=true;
    } else c.u.correo_principal_verificado_usuario=true;
    return {mensaje:'Correo verificado en la demo.'};
  });
  ruta('POST','/auth/reenviar-codigo',(_, {c})=>{exigir(c);return {mensaje:SIN_CORREO};});
  ruta('POST', '/auth/correo-institucional', (_, { c, d }) => {
    exigir(c);
    const correo = txt(d.correo_institucional).toLowerCase(), cedula = txt(d.cedula);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) regla('Correo institucional no válido.');
    if (cedula && !/^\d{10}$/.test(cedula)) regla('La cédula debe tener 10 dígitos.');
    if (cedula) persona(c.u).tiene_cedula = true;
    if(bd.usuarios.some(u=>u.id_usuario!==c.id&&[u.correo_principal_usuario,u.correo_institucional_usuario].includes(correo))) regla('El correo ya se usa en otra cuenta.');
    c.u.correo_institucional_verificado_usuario=false;
    c.u.correo_institucional_usuario = correo;
    return { mensaje: 'Correo institucional guardado. ' + SIN_CORREO };
  });
  ruta('GET', '/auth/perfil', (_, { c }) => { exigir(c); return { ...datosPerfil(c.u), carreras: carrerasActivas() }; });
  ruta('PUT', '/auth/perfil', (_, { c, d }) => {
    exigir(c);
    if (!txt(d.nombres) || !txt(d.apellidos)) regla('Completa nombres y apellidos.');
    if (txt(d.telefono) && !/^[0-9+ ]{7,20}$/.test(txt(d.telefono))) regla('Teléfono no válido.');
    const p = persona(c.u);
    if (uno('tipos_persona', 'id_tipo_persona', p.id_tipo_persona).nombre_tipo_persona === 'Estudiante' && d.id_carrera === null) regla('Los estudiantes deben tener una carrera.');
    if(!/^\+?\d{7,15}$/.test(txt(d.telefono).replace(/\s/g,''))) regla('Revisa tu teléfono de contacto.');
    Object.assign(p, { nombres_persona: txt(d.nombres), apellidos_persona: txt(d.apellidos), telefono_persona: txt(d.telefono) || null,
      id_carrera: d.id_carrera !== undefined ? (Number(d.id_carrera) || null) : p.id_carrera });
    return { mensaje: 'Tus datos se actualizaron.', perfil: datosPerfil(c.u) };
  });
  ruta('POST', '/auth/contrasena', (_, { c, d }) => {
    exigir(c);
    const actual = String(d.actual || ''), nueva = String(d.nueva || '');
    if (bd._claves[c.id] !== hashDemo(actual)) regla('La contraseña actual no coincide.');
    if (nueva.length < 8 || !/[A-Za-z]/.test(nueva) || !/\d/.test(nueva)) regla('La nueva contraseña necesita al menos 8 caracteres, letras y números.');
    if (nueva === actual) regla('La nueva contraseña debe ser distinta de la actual.');
    bd._claves[c.id] = hashDemo(nueva);
    return { mensaje: 'Contraseña actualizada.' };
  });

  /* ---------- comprador ---------- */
  ruta('GET', '/comprador/pedidos', (_, { c, q }) => {
    exigir(c);
    let l = bd.pedidos.filter((p) => p.id_usuario === c.id).map(filaPedido);
    if(q.get('estado')==='curso')l=l.filter(p=>['Pendiente','Contrapropuesta pendiente','Confirmado','Cancelación solicitada'].includes(p.estado));
    else if (q.get('estado')) l = l.filter((p) => p.estado === q.get('estado'));
    const t = txt(q.get('q'));
    if (t) l = l.filter((p) => ilike(p.titulo_publicacion, t) || ilike(p.nombre_negocio, t)|| String(p.id_pedido)===t.replace(/^#/,''));
    return paginar(ordenar(l, (p) => p.fecha_creacion_pedido, true), q, 10);
  });
  ruta('POST', '/comprador/pedidos', (_, { c, d }) => {
    exigir(c);
    if (!c.u.correo_principal_verificado_usuario) regla('Verifica tu correo antes de solicitar pedidos.');
    const pu = publicacion(Number(d.id_publicacion));
    if (!pu) noExiste('Publicación no encontrada.');
    if (negocioDePub(pu).id_usuario === c.id) regla('No puedes solicitar productos de tu propio negocio.');
    if (!disponible(pu)) regla('La publicación ya no está disponible.');
    if(!Array.isArray(d.lineas)||new Set(d.lineas.map(x=>Number(x.id_detalle_publicacion))).size!==d.lineas.length||d.lineas.some(x=>!Number.isInteger(Number(x.cantidad))||x.cantidad<1)) regla('Revisa las cantidades.');
    const ls = (d.lineas || []).filter((x) => Number(x.cantidad) > 0);
    if (!ls.length) throw new ErrorApi(400, 'Elige al menos una cantidad.');
    const total = ls.reduce((s, x) => s + Number(x.cantidad), 0);
    // fn_validar_cantidad_pedido
    if (!(horarioValido(pu) && (tipoDisp(pu).permite_exceder_tipo_disponibilidad || total <= stock(pu)))) regla('La publicación ya no recibe solicitudes o no hay disponibilidad para esa cantidad.');
    const p = { id_pedido: nuevoId('pedidos', 'id_pedido'), id_usuario: c.id, id_publicacion: pu.id_publicacion, id_estado_pedido: idEstadoPedido('Pendiente'),
      id_modalidad_pago: null, observacion_pedido: txt(d.observacion) || null, fecha_pago_pedido: null, fecha_creacion_pedido: ahora(),
      fecha_confirmacion_pedido: null, fecha_actualizacion_pedido: ahora(), liberar_unidades_pedido: false };
    for (const x of ls) {
      const det = bd.detalle_publicacion.find((dp) => dp.id_detalle_publicacion === Number(x.id_detalle_publicacion) && dp.id_publicacion === pu.id_publicacion && dp.estado_detalle_publicacion);
      if (!det) regla('Una de las opciones elegidas no pertenece a la publicación.');
    }
    bd.pedidos.push(p);
    for (const x of ls) {
      const det = uno('detalle_publicacion', 'id_detalle_publicacion', Number(x.id_detalle_publicacion));
      bd.detalle_pedido.push({ id_detalle_pedido: nuevoId('detalle_pedido', 'id_detalle_pedido'), id_pedido: p.id_pedido, id_detalle_publicacion: det.id_detalle_publicacion,
        cantidad_solicitada_detalle_pedido: Number(x.cantidad), cantidad_confirmada_detalle_pedido: 0, precio_unitario_detalle_pedido: Number(det.precio_detalle_publicacion) });
    }
    registrarCambio(p, null, c.id, null);
    return { id_pedido: p.id_pedido, total: totalPedido(p), mensaje: 'Solicitud enviada. El emprendedor la revisará.' };
  });
  ruta('GET', '/comprador/pedidos/:id', ({ id }, { c }) => {
    exigir(c);
    const p = pedidoPropio(c, id);
    const conf = uno('confirmaciones_entrega', 'id_pedido', p.id_pedido);
    const original=publicacion(p.id_publicacion);
    const vigente=disponible(original)?original:bd.publicaciones.find(pub=>pub.id_producto===original.id_producto&&disponible(pub));
    return { ...filaPedido(p), disponible:vigente?.id_publicacion,categoria:producto(original.id_producto).id_categoria,contacto:negocioDePub(original).telefono_negocio, lineas: lineas(p.id_pedido), historial: historial(p.id_pedido), tiene_credencial: Boolean(conf && conf.estado_confirmacion_entrega),
      contrapropuesta: contrapropuesta(p.id_pedido), resena: resena(p.id_pedido) };
  });
  ruta('GET', '/comprador/pedidos/:id/codigo-entrega', ({ id }, { c }) => {
    exigir(c);
    const p=pedidoPropio(c,id), pu=publicacion(p.id_publicacion), conf=uno('confirmaciones_entrega','id_pedido',p.id_pedido);
    if(estadoPedido(p)!=='Confirmado'||Date.now()>=ms(pu.fecha_limite_retiro_publicacion)||!conf||!conf.estado_confirmacion_entrega||conf.fecha_validacion_confirmacion_entrega) regla('El código ya no está disponible.');
    let cred=bd._credenciales[p.id_pedido];
    if(!cred?.demoPin || !cred?.demoQr) { generarCredenciales(p.id_pedido); cred=bd._credenciales[p.id_pedido]; guardar(); }
    return {pin:cred.demoPin,qr:cred.demoQr,vence:pu.fecha_limite_retiro_publicacion};
  });
  ruta('POST', '/comprador/pedidos/:id/codigo-entrega', ({ id }, { c }) => {
    exigir(c);
    const p = pedidoPropio(c, id), pu = publicacion(p.id_publicacion);
    // sp_regenerar_codigos_entrega
    if (!(estadoPedido(p) === 'Confirmado' && Date.now() < ms(pu.fecha_limite_retiro_publicacion))) regla('Pedido no admite regeneración');
    const conf = uno('confirmaciones_entrega', 'id_pedido', p.id_pedido);
    if (!conf || !conf.estado_confirmacion_entrega || conf.fecha_validacion_confirmacion_entrega
      // Con servidor, el PIN inicial llega por correo. Sin servidor no hay correo: el primer código se entrega aquí sin esperar.
      || (bd._credenciales[p.id_pedido]?.mostrado && Date.now() - ms(conf.fecha_generacion_confirmacion_entrega) < 60e3)
      || (conf.fecha_bloqueo_hasta_confirmacion_entrega && ms(conf.fecha_bloqueo_hasta_confirmacion_entrega) > Date.now())) regla('Regeneración no permitida todavía o credenciales repetidas');
    const cred = generarCredenciales(p.id_pedido);
    bd._credenciales[p.id_pedido].mostrado = true;
    conf.fecha_generacion_confirmacion_entrega = ahora();
    return { ...cred, mensaje: 'Muestra este código al emprendedor al retirar tu pedido.' };
  });
  ruta('POST', '/comprador/pedidos/:id/cancelar', ({ id }, { c,d }) => {
    exigir(c);
    const p = pedidoPropio(c, id), e = estadoPedido(p);   // sp_solicitar_cancelacion
    p._motivo=txt(d.motivo).slice(0,500);
    if (['Pendiente', 'Contrapropuesta pendiente'].includes(e)) {
      for (const k of bd.contrapropuestas) if (k.id_pedido === p.id_pedido && k.estado_contrapropuesta === 'pendiente') { k.estado_contrapropuesta = 'cancelada'; k.fecha_respuesta_contrapropuesta = ahora(); }
      cambiarEstado(p, 'Cancelado', c.id);
    } else if (e === 'Confirmado') cambiarEstado(p, 'Cancelación solicitada', c.id);
    else regla('Pedido no cancelable');
    return { mensaje: 'Solicitud de cancelación registrada.' };
  });
  ruta('POST', '/comprador/pedidos/:id/contrapropuesta', ({ id }, { c, d }) => {
    exigir(c);
    const p = pedidoPropio(c, id), pu = publicacion(p.id_publicacion);   // sp_responder_contrapropuesta
    if (!(estadoPedido(p) === 'Contrapropuesta pendiente' && Date.now() < ms(pu.fecha_limite_resolucion_publicacion))) regla('Contrapropuesta no vigente');
    const k = bd.contrapropuestas.find((x) => x.id_pedido === p.id_pedido && x.estado_contrapropuesta === 'pendiente');
    if (!k) regla('Contrapropuesta no vigente');
    const respuesta = txt(d.respuesta).slice(0, 500) || null;
    if (!d.aceptar) {
      Object.assign(k, { estado_contrapropuesta: 'rechazada', fecha_respuesta_contrapropuesta: ahora(), respuesta_contrapropuesta: respuesta });
      cambiarEstado(p, 'Rechazado', c.id);
      return { mensaje: 'Rechazaste la contrapropuesta. El pedido quedó rechazado.' };
    }
    if(Object.entries(d.cantidades||{}).some(([id,n])=>!(/^[1-9][0-9]*$/.test(id))||!Number.isSafeInteger(+n)||+n<0))regla('Usa cantidades enteras válidas.');
    const cant = Object.entries(d.cantidades || {}).map(([a, b]) => [Number(a), Number(b)]).filter(([, b]) => b > 0);
    if (!cant.length) regla('Indica al menos una cantidad.');
    for (const [idDp, n] of cant) {
      const dc = bd.detalle_contrapropuesta.find((x) => x.id_contrapropuesta === k.id_contrapropuesta && x.id_detalle_publicacion === idDp);
      if (!dc || n > dc.cantidad_autorizada_detalle_contrapropuesta) regla('Cantidad superior a la autorizada o variante no ofrecida');
    }
    for (const dp of detallesPedido(p.id_pedido)) dp.cantidad_confirmada_detalle_pedido = 0;
    for (const [idDp, n] of cant) {
      const existe = bd.detalle_pedido.find((x) => x.id_pedido === p.id_pedido && x.id_detalle_publicacion === idDp);
      if (existe) existe.cantidad_confirmada_detalle_pedido = n;
      else bd.detalle_pedido.push({ id_detalle_pedido: nuevoId('detalle_pedido', 'id_detalle_pedido'), id_pedido: p.id_pedido, id_detalle_publicacion: idDp,
        cantidad_solicitada_detalle_pedido: 0, cantidad_confirmada_detalle_pedido: n, precio_unitario_detalle_pedido: Number(uno('detalle_publicacion', 'id_detalle_publicacion', idDp).precio_detalle_publicacion) });
    }
    Object.assign(k, { estado_contrapropuesta: 'aceptada', fecha_respuesta_contrapropuesta: ahora(), respuesta_contrapropuesta: respuesta });
    crearConfirmacion(p.id_pedido);
    const cred = {pin:bd._credenciales[p.id_pedido].demoPin,qr:bd._credenciales[p.id_pedido].demoQr};
    cambiarEstado(p, 'Confirmado', c.id);
    return { mensaje: 'Contrapropuesta aceptada. Tu pedido quedó confirmado.', ...cred };
  });
  ruta('POST', '/comprador/pedidos/:id/resena', ({ id }, { c, d }) => {
    exigir(c);
    const p = pedidoPropio(c, id);
    if (estadoPedido(p) !== 'Entregado') regla('Solo puedes reseñar pedidos entregados.');
    const cal = Number(d.calificacion);
    if (!(cal >= 1 && cal <= 5)) throw new ErrorApi(400, 'Elige una calificación de 1 a 5.');
    const r = uno('resenas_productos', 'id_pedido', p.id_pedido);
    if (r) Object.assign(r, { calificacion_resena_producto: cal, comentario_resena_producto: txt(d.comentario).slice(0, 500) || null, fecha_actualizacion_resena_producto: ahora() });
    else bd.resenas_productos.push({ id_resena_producto: nuevoId('resenas_productos', 'id_resena_producto'), id_pedido: p.id_pedido, calificacion_resena_producto: cal,
      comentario_resena_producto: txt(d.comentario).slice(0, 500) || null, estado_resena_producto: true, fecha_creacion_resena_producto: ahora(), fecha_actualizacion_resena_producto: ahora() });
    return { mensaje: '¡Gracias por tu reseña!', resena: resena(p.id_pedido) };
  });
  ruta('POST', '/comprador/solicitud-negocio', (_, { c, d }) => {
    exigir(c);
    if (c.negocio) regla('Ya tienes un emprendimiento registrado.');
    const nombre = txt(d.nombre_negocio), desc = txt(d.descripcion_negocio), tel = txt(d.telefono_negocio);
    const mods = (d.modalidades_pago || []).map(Number).filter(Boolean);
    if (!(nombre && desc && tel)) regla('Completa nombre, descripción y teléfono del negocio.');
    if (!mods.length) regla('Elige al menos una modalidad de pago.');
    // trg_validar_requisitos_negocio
    if (!c.u.correo_principal_verificado_usuario || !c.u.correo_institucional_verificado_usuario || !persona(c.u).tiene_cedula) regla('Para registrar un negocio necesitas correo principal e institucional verificados y cédula.');
    const idN = nuevoId('negocios', 'id_negocio');
    bd.negocios.push({ id_negocio: idN, id_usuario: c.id, id_estado_negocio: uno('estados_negocio', 'nombre_estado_negocio', 'Pendiente').id_estado_negocio,
      nombre_negocio: nombre.slice(0, 100), descripcion_negocio: desc, logo_negocio: null, portada_negocio: null, telefono_negocio: tel.slice(0, 20), fecha_creacion_negocio: ahora(), fecha_actualizacion_negocio: ahora() });
    for (const m of mods) bd.negocios_modalidades_pago.push({ id_negocio: idN, id_modalidad_pago: m, instrucciones_negocio_modalidad_pago: null, estado_negocio_modalidad_pago: true, fecha_registro_negocio_modalidad_pago: ahora() });
    bd.solicitudes_negocio.push({ id_solicitud_negocio: nuevoId('solicitudes_negocio', 'id_solicitud_negocio'), id_negocio: idN, id_usuario_administrador: null, estado_solicitud_negocio: 'pendiente',
      datos_solicitud_negocio: { nombre_negocio: nombre, descripcion_negocio: desc, telefono_negocio: tel }, observacion_solicitud_negocio: null,
      fecha_envio_solicitud_negocio: ahora(), fecha_resolucion_solicitud_negocio: null, fecha_creacion_solicitud_negocio: ahora() });
    return { mensaje: 'Solicitud enviada. Un administrador la revisará.' };
  });
  ruta('GET','/comprador/solicitud-observada',(_, {c})=>{exigir(c);if(!c.negocio)return null;const s=bd.solicitudes_negocio.find(x=>x.id_negocio===c.negocio.id_negocio&&x.estado_solicitud_negocio==='observada');return s?{...s,negocio:negocio(s.id_negocio)}:null;});
  ruta('POST','/comprador/solicitud-observada',(_, {c,d})=>{
    exigir(c);const s=c.negocio&&bd.solicitudes_negocio.find(x=>x.id_negocio===c.negocio.id_negocio&&x.estado_solicitud_negocio==='observada');if(!s)regla('No tienes una solicitud devuelta.');
    const nombre=txt(d.nombre_negocio),descripcion=txt(d.descripcion_negocio),telefono=txt(d.telefono_negocio);if(!nombre||!descripcion||!telefono)regla('Completa los datos del negocio.');
    Object.assign(negocio(s.id_negocio),{nombre_negocio:nombre,descripcion_negocio:descripcion,telefono_negocio:telefono});
    Object.assign(s,{estado_solicitud_negocio:'pendiente',datos_solicitud_negocio:{nombre_negocio:nombre,descripcion_negocio:descripcion,telefono_negocio:telefono},fecha_envio_solicitud_negocio:ahora()});
    (s._historial ||= []).push({fecha:ahora(),decision:'Corregida y reenviada',administrador:nombreCompleto(c.u)});
    for(const u of bd.usuarios)if(rolesDe(u.id_usuario).includes('Administrador'))notificar(u.id_usuario,'Solicitud de negocio reenviada',nombre,{id_solicitud_negocio:s.id_solicitud_negocio});
    return {mensaje:'Solicitud corregida y reenviada.'};
  });
  ruta('GET', '/comprador/modalidades-pago', (_, { c }) => {
    exigir(c);
    return ordenar(donde('modalidades_pago', (m) => m.estado_modalidad_pago), (m) => m.nombre_modalidad_pago).map((m) => ({ id_modalidad_pago: m.id_modalidad_pago, nombre_modalidad_pago: m.nombre_modalidad_pago }));
  });

  /* ---------- emprendedor ---------- */
  ruta('GET', '/emprendedor/resumen', (_, { c }) => {
    exigirEmp(c);
    const n = negocio(c.emprendedor), peds = pedidosDeNegocio(n.id_negocio);
    const pendientes = peds.filter((p) => estadoPedido(p) === 'Pendiente');
    return { negocio: { id_negocio: n.id_negocio, nombre_negocio: n.nombre_negocio, descripcion_negocio: n.descripcion_negocio, telefono_negocio: n.telefono_negocio, estado: estadoNegocio(n) },
      ventas_entregadas: ventasNegocio(n.id_negocio), publicaciones_activas: publicacionesActivas(n.id_negocio), pedidos_pendientes: pendientes.length,
      pedidos_confirmados: peds.filter((p) => estadoPedido(p) === 'Confirmado').length, productos: bd.productos.filter((p) => p.id_negocio === n.id_negocio && p.estado_producto).length,
      proximos: ordenar(pendientes.map((p) => { const pu = publicacion(p.id_publicacion);
        return { id_pedido: p.id_pedido, titulo_publicacion: pu.titulo_publicacion, total_solicitado: totalPedido(p), fecha_limite_resolucion_publicacion: pu.fecha_limite_resolucion_publicacion,
          fuera_de_plazo: Date.now() >= ms(pu.fecha_limite_resolucion_publicacion) }; }), (x) => x.fecha_limite_resolucion_publicacion).slice(0, 5) };
  });
  ruta('GET', '/emprendedor/negocio', (_, { c }) => datosNegocio(exigirEmp(c).emprendedor));
  ruta('PUT', '/emprendedor/negocio', async (_, { c, d }) => {
    exigirEmp(c);
    const n = negocio(c.emprendedor);
    const mods = typeof d.modalidades === 'string' ? JSON.parse(d.modalidades || '[]') : (d.modalidades || []);
    if (!txt(d.nombre_negocio) || !txt(d.descripcion_negocio)) regla('Completa nombre y descripción.');
    if (!/^[0-9+ ]{7,20}$/.test(txt(d.telefono_negocio))) regla('Teléfono no válido (7 a 20 dígitos).');
    if (mods.length && !mods.some((m) => m.activa)) regla('Activa al menos una modalidad de pago.');
    const logo = await leerImagen(d.logo instanceof File ? d.logo : null);
    Object.assign(n, { nombre_negocio: txt(d.nombre_negocio).slice(0, 100), descripcion_negocio: txt(d.descripcion_negocio), telefono_negocio: txt(d.telefono_negocio), fecha_actualizacion_negocio: ahora() });
    for (const m of mods) {
      const existe = bd.negocios_modalidades_pago.find((x) => x.id_negocio === n.id_negocio && x.id_modalidad_pago === Number(m.id_modalidad_pago));
      const datos = { instrucciones_negocio_modalidad_pago: txt(m.instrucciones).slice(0, 300) || null, estado_negocio_modalidad_pago: Boolean(m.activa) };
      if (existe) Object.assign(existe, datos);
      else bd.negocios_modalidades_pago.push({ id_negocio: n.id_negocio, id_modalidad_pago: Number(m.id_modalidad_pago), ...datos, fecha_registro_negocio_modalidad_pago: ahora() });
    }
    if (logo) n.logo_negocio = logo;
    return { mensaje: 'Datos del negocio actualizados.', negocio: datosNegocio(n.id_negocio) };
  });
  ruta('GET', '/emprendedor/resenas', (_, { c, q }) => {
    exigirEmp(c);
    const filas = bd.resenas_productos.map(filaResenaNegocio).filter((x) => x.n.id_negocio === c.emprendedor);
    const visibles = filas.filter((x) => x.r.estado_resena_producto);
    return paginar(ordenar(filas.map(({ r, p, pu, pr, comprador }) => ({ id_resena_producto: r.id_resena_producto, calificacion: r.calificacion_resena_producto,
      comentario: r.comentario_resena_producto, fecha: r.fecha_creacion_resena_producto, visible: r.estado_resena_producto, id_pedido: p.id_pedido,
      titulo_publicacion: pu.titulo_publicacion, nombre_producto: pr.nombre_producto, comprador: persona(comprador).nombres_persona })), (x) => x.fecha, true), q, 10,
    { promedio: visibles.length ? Math.round(visibles.reduce((s, x) => s + x.r.calificacion_resena_producto, 0) / visibles.length * 10) / 10 : null });
  });
  ruta('GET', '/emprendedor/opciones', (_, { c }) => {
    exigirEmp(c);
    return { categorias: ordenar(donde('categorias', (x) => x.estado_categoria), (x) => x.nombre_categoria).map((x) => ({ id_categoria: x.id_categoria, nombre_categoria: x.nombre_categoria })),
      lugares: ordenar(donde('lugares_entrega', (x) => x.estado_lugar_entrega), (x) => x.nombre_lugar_entrega).map((x) => ({ id_lugar_entrega: x.id_lugar_entrega, nombre_lugar_entrega: x.nombre_lugar_entrega })),
      tipos_disponibilidad: ordenar(donde('tipos_disponibilidad', (x) => x.estado_tipo_disponibilidad), (x) => x.id_tipo_disponibilidad).map((x) => ({ id_tipo_disponibilidad: x.id_tipo_disponibilidad,
        nombre_tipo_disponibilidad: x.nombre_tipo_disponibilidad, descripcion_tipo_disponibilidad: x.descripcion_tipo_disponibilidad })) };
  });
  ruta('GET', '/emprendedor/productos', (_, { c, q }) => {
    exigirEmp(c);
    let l = bd.productos.filter((p) => p.id_negocio === c.emprendedor);
    const t = txt(q.get('q'));
    if (t) l = l.filter((p) => ilike(p.nombre_producto, t));
    if (['activo', 'inactivo'].includes(q.get('estado'))) l = l.filter((p) => p.estado_producto === (q.get('estado') === 'activo'));
    return paginar(ordenar(l.map(filaProducto), (p) => p.nombre_producto), q, 10);
  });
  ruta('POST', '/emprendedor/productos', async (_, { c, d }) => {
    exigirEmp(c);
    const v = validarProducto(d);
    const img = await leerImagen(d.imagen instanceof File ? d.imagen : null);
    const fotos=await prepararFotos(d);
    let variantes=[];
    try { variantes=JSON.parse(d.variantes||'[]'); } catch { regla('Revisa las variedades.'); }
    if(!Array.isArray(variantes)||variantes.length>30) regla('Revisa las variedades.');
    const nombres=new Set();
    for(const x of variantes){const nombre=txt(x.nombre), precio=x.precio===''?v.precio_producto:Number(x.precio);if(!nombre||!Number.isFinite(precio)||precio<0.01||nombres.has(nombre.toLowerCase()))regla('Cada variedad necesita un nombre único y precio válido.');nombres.add(nombre.toLowerCase());x.nombre=nombre;x.precio=num(precio);}
    const p = { id_producto: nuevoId('productos', 'id_producto'), id_negocio: c.emprendedor, ...v, estado_producto: true, fecha_creacion_producto: ahora(), fecha_actualizacion_producto: ahora() };
    bd.productos.push(p);
    for(const x of variantes) bd.variantes_producto.push({id_variante_producto:nuevoId('variantes_producto','id_variante_producto'),id_producto:p.id_producto,nombre_variante_producto:x.nombre.slice(0,100),descripcion_variante_producto:txt(x.descripcion).slice(0,255)||null,precio_variante_producto:x.precio,estado_variante_producto:true,fecha_creacion_variante_producto:ahora(),fecha_actualizacion_variante_producto:ahora()});
    guardarImagenProducto(p, img);
    guardarFotosAdicionales(p,fotos);
    auditar(c.id, 'INSERTAR', 'productos', { id_producto: p.id_producto }, null, clon(p), null, 'base_datos');
    return { id_producto: p.id_producto, mensaje: 'Producto creado.' };
  });
  ruta('GET', '/emprendedor/productos/:id', ({ id }, { c }) => {
    exigirEmp(c);
    const p = productoPropio(c, id);
    return { ...filaProducto(p), lista_variantes: ordenar(bd.variantes_producto.filter((v) => v.id_producto === p.id_producto), (v) => v.nombre_variante_producto)
      .map((v) => ({ id_variante_producto: v.id_variante_producto, nombre_variante_producto: v.nombre_variante_producto, descripcion_variante_producto: v.descripcion_variante_producto,
        precio_variante_producto: Number(v.precio_variante_producto), estado_variante_producto: v.estado_variante_producto })) };
  });
  ruta('PUT', '/emprendedor/productos/:id', async ({ id }, { c, d }) => {
    exigirEmp(c);
    const p = productoPropio(c, id), v = validarProducto(d);
    const img = await leerImagen(d.imagen instanceof File ? d.imagen : null);
    const fotos=await prepararFotos(d);
    const antes = clon(p);
    Object.assign(p, v, { fecha_actualizacion_producto: ahora() });
    guardarImagenProducto(p, img);
    guardarFotosAdicionales(p,fotos);
    auditar(c.id, Number(antes.precio_producto) !== v.precio_producto ? 'CAMBIAR_PRECIO' : 'ACTUALIZAR', 'productos', { id_producto: p.id_producto }, antes, clon(p), null, 'base_datos');
    return { mensaje: 'Producto actualizado.' };
  });
  ruta('POST', '/emprendedor/productos/:id/estado', ({ id }, { c, d }) => {
    exigirEmp(c);
    const p = productoPropio(c, id), activo = Boolean(d.activo);
    if (!activo) {   // tg_validar_desactivacion_producto
      const pendientes = bd.pedidos.filter((x) => publicacion(x.id_publicacion).id_producto === p.id_producto
        && ['Pendiente', 'Contrapropuesta pendiente', 'Confirmado', 'Cancelación solicitada'].includes(estadoPedido(x)));
      if (pendientes.length) regla('No se puede desactivar: el producto tiene pedidos en curso.');
    }
    const antes = clon(p);
    p._archivado=!activo&&!!d.archivar; p.estado_producto = activo; p.fecha_actualizacion_producto = ahora();
    auditar(c.id, activo ? 'REACTIVAR' : 'DESACTIVAR', 'productos', { id_producto: p.id_producto }, antes, clon(p), null, 'base_datos');
    return { mensaje: activo ? 'Producto activado.' : 'Producto desactivado.' };
  });
  ruta('DELETE', '/emprendedor/productos/:id/eliminar', ({ id }, { c }) => {
    exigirEmp(c);
    const p = productoPropio(c, id);
    if (bd.publicaciones.some((x) => x.id_producto === p.id_producto)) regla('El producto ya tiene publicaciones (historial de ventas). Desactívalo en lugar de eliminarlo.');
    if (bd.recomendaciones_landing.some((x) => x.id_producto === p.id_producto))
      regla('El producto aparece en la página principal. Pide a administración que lo quite primero.');
    bd.imagenes_productos = bd.imagenes_productos.filter((x) => x.id_producto !== p.id_producto);
    bd.variantes_producto = bd.variantes_producto.filter((x) => x.id_producto !== p.id_producto);
    bd.productos = bd.productos.filter((x) => x !== p);
    auditar(c.id, 'ELIMINAR', 'productos', { id_producto: p.id_producto }, clon(p), null, null, 'base_datos');
    return { mensaje: `Producto «${p.nombre_producto}» eliminado.` };
  });
  ruta('POST', '/emprendedor/productos/:id/variantes', ({ id }, { c, d }) => {
    exigirEmp(c);
    const p = productoPropio(c, id), nombre = txt(d.nombre), precio = Number(d.precio);
    if (!nombre || !(precio > 0)) regla('Indica el nombre y un precio mayor que cero.');
    if (bd.variantes_producto.some((v) => v.id_producto === p.id_producto && v.nombre_variante_producto.toLowerCase() === nombre.toLowerCase())) regla('Ya existe una opción con ese nombre.');
    bd.variantes_producto.push({ id_variante_producto: nuevoId('variantes_producto', 'id_variante_producto'), id_producto: p.id_producto, nombre_variante_producto: nombre.slice(0, 100),
      descripcion_variante_producto: txt(d.descripcion) || null, precio_variante_producto: num(precio), estado_variante_producto: true, fecha_creacion_variante_producto: ahora(), fecha_actualizacion_variante_producto: ahora() });
    return { mensaje: 'Opción agregada.' };
  });
  ruta('PUT', '/emprendedor/variantes/:id', ({ id }, { c, d }) => {
    exigirEmp(c);
    const v = uno('variantes_producto', 'id_variante_producto', Number(id));
    if (!v || producto(v.id_producto).id_negocio !== c.emprendedor) noExiste('Opción no encontrada.');
    const nombre = txt(d.nombre), precio = Number(d.precio);
    if (!nombre) regla('El campo «nombre» es obligatorio.');
    if (!(precio > 0)) regla('El precio debe ser mayor que cero.');
    Object.assign(v, { nombre_variante_producto: nombre, descripcion_variante_producto: txt(d.descripcion) || null, precio_variante_producto: num(precio),
      estado_variante_producto: d.activo === undefined ? true : Boolean(d.activo), fecha_actualizacion_variante_producto: ahora() });
    return { mensaje: 'Opción actualizada.' };
  });
  ruta('DELETE', '/emprendedor/variantes/:id', ({ id }, { c }) => {
    exigirEmp(c);
    const v = uno('variantes_producto', 'id_variante_producto', Number(id));
    if (!v || producto(v.id_producto).id_negocio !== c.emprendedor) noExiste('Opción no encontrada.');
    if (bd.detalle_publicacion.some((x) => x.id_variante_producto === v.id_variante_producto)) regla('La opción ya se usó en una publicación. Desactívala en lugar de eliminarla.');
    bd.variantes_producto = bd.variantes_producto.filter((x) => x !== v);
    return { mensaje: 'Opción eliminada.' };
  });
  ruta('GET', '/emprendedor/publicaciones', (_, { c, q }) => {
    exigirEmp(c);
    let l = bd.publicaciones.filter((pu) => producto(pu.id_producto).id_negocio === c.emprendedor);
    const t = txt(q.get('q'));
    if (t) l = l.filter((pu) => ilike(pu.titulo_publicacion, t));
    if (q.get('estado')) l = l.filter((pu) => pu.estado_publicacion === q.get('estado'));
    return paginar(ordenar(l.map(filaPublicacionEmp), (x) => x.fecha_limite_solicitud_publicacion, true), q, 10);
  });
  ruta('POST', '/emprendedor/publicaciones', (_, { c, d }) => {
    exigirEmp(c);
    const pr = productoPropio(c, d.id_producto);
    if (!pr.estado_producto) regla('El producto está desactivado.');
    if (!txt(d.titulo_publicacion)) throw new ErrorApi(400, 'Escribe un título.');
    const cupo = parseInt(d.cantidad_limite_publicacion, 10);
    if (!(cupo >= 1 && cupo <= 10000)) throw new ErrorApi(400, 'El cupo debe estar entre 1 y 10000.');
    const fechas = CAMPOS_FECHA.map((k) => d[k]);
    if (fechas.some((f) => !f || isNaN(ms(f)))) throw new ErrorApi(400, 'Completa todas las fechas.');
    if (!fechasEnOrden(fechas)) throw new ErrorApi(400, 'Las fechas deben ir en orden: solicitudes ≤ resolución ≤ entrega ≤ retiro.');
    if (ms(fechas[0]) <= Date.now()) throw new ErrorApi(400, 'El cierre de solicitudes debe ser una fecha futura.');
    const pu = { id_publicacion: nuevoId('publicaciones', 'id_publicacion'), id_producto: pr.id_producto, id_lugar_entrega: Number(d.id_lugar_entrega), id_tipo_disponibilidad: Number(d.id_tipo_disponibilidad),
      titulo_publicacion: txt(d.titulo_publicacion).slice(0, 150), descripcion_publicacion: txt(d.descripcion_publicacion) || null, cantidad_limite_publicacion: cupo,
      mostrar_disponibilidad_publicacion: bool(d.mostrar_disponibilidad_publicacion, true), indicaciones_entrega_publicacion: txt(d.indicaciones_entrega_publicacion) || null,
      estado_publicacion: bool(d.publicar, true) ? 'activa' : 'borrador', fecha_creacion_publicacion: ahora(), fecha_actualizacion_publicacion: ahora() };
    CAMPOS_FECHA.forEach((k, i) => { pu[k] = new Date(fechas[i]).toISOString(); });
    if (!lugar(pu.id_lugar_entrega) || !uno('tipos_disponibilidad', 'id_tipo_disponibilidad', pu.id_tipo_disponibilidad)) throw new ErrorApi(400, 'Elige lugar y tipo de disponibilidad.');
    bd.publicaciones.push(pu);
    const ids = (d.variantes || []).map(Number);
    const elegidas = bd.variantes_producto.filter((v) => v.id_producto === pr.id_producto && v.estado_variante_producto && ids.includes(v.id_variante_producto));
    const filas = elegidas.length ? elegidas.map((v) => ({ id_variante_producto: v.id_variante_producto, precio_detalle_publicacion: Number(v.precio_variante_producto) }))
      : [{ id_variante_producto: null, precio_detalle_publicacion: Number(pr.precio_producto) }];
    for (const f of filas) bd.detalle_publicacion.push({ id_detalle_publicacion: nuevoId('detalle_publicacion', 'id_detalle_publicacion'), id_publicacion: pu.id_publicacion, ...f, estado_detalle_publicacion: true });
    return { id_publicacion: pu.id_publicacion, mensaje: 'Publicación creada.' };
  });
  ruta('GET', '/emprendedor/publicaciones/:id', ({ id }, { c }) => {
    exigirEmp(c);
    const pu = publicacionPropia(c, id);
    return { ...clon(pu), pedidos: bd.pedidos.filter((p) => p.id_publicacion === pu.id_publicacion).length,
      variantes: detallesPub(pu.id_publicacion).map((d) => ({ id_detalle_publicacion: d.id_detalle_publicacion, id_variante_producto: d.id_variante_producto,
        nombre_variante_producto: d.id_variante_producto ? uno('variantes_producto', 'id_variante_producto', d.id_variante_producto)?.nombre_variante_producto ?? null : null,
        precio_detalle_publicacion: Number(d.precio_detalle_publicacion) })), disponibles: stock(pu) };
  });
  ruta('PUT', '/emprendedor/publicaciones/:id', ({ id }, { c, d }) => {
    exigirEmp(c);
    const pu = publicacionPropia(c, id), conPedidos = bd.pedidos.some((p) => p.id_publicacion === pu.id_publicacion);
    if (!txt(d.titulo_publicacion)) regla('El campo «titulo publicacion» es obligatorio.');
    const cambios = { titulo_publicacion: txt(d.titulo_publicacion).slice(0, 150), descripcion_publicacion: txt(d.descripcion_publicacion) || null,
      indicaciones_entrega_publicacion: txt(d.indicaciones_entrega_publicacion) || null };
    if ('mostrar_disponibilidad_publicacion' in d) cambios.mostrar_disponibilidad_publicacion = bool(d.mostrar_disponibilidad_publicacion);
    if (!conPedidos) {
      for (const k of ['id_lugar_entrega', 'id_tipo_disponibilidad', 'cantidad_limite_publicacion']) if (d[k] !== undefined && d[k] !== '') cambios[k] = parseInt(d[k], 10);
      if ((cambios.cantidad_limite_publicacion ?? 1) < 1) regla('El cupo debe ser al menos 1.');
      const fechas = CAMPOS_FECHA.map((k) => (d[k] ? new Date(d[k]).toISOString() : pu[k]));
      if (!fechasEnOrden(fechas)) regla('Las fechas deben ir en orden: solicitudes ≤ resolución ≤ entrega ≤ retiro.');
      CAMPOS_FECHA.forEach((k, i) => { cambios[k] = fechas[i]; });
    }
    Object.assign(pu, cambios, { fecha_actualizacion_publicacion: ahora() });
    return { mensaje: 'Publicación actualizada' + (conPedidos ? ' (cupo y fechas bloqueados porque ya hay pedidos)' : '') + '.' };
  });
  ruta('DELETE', '/emprendedor/publicaciones/:id', ({ id }, { c }) => {
    exigirEmp(c);
    const pu = publicacionPropia(c, id);
    if (bd.pedidos.some((p) => p.id_publicacion === pu.id_publicacion)) regla('La publicación ya recibió pedidos. Ciérrala o cancélala en lugar de eliminarla.');
    bd.notificaciones = bd.notificaciones.filter((n) => n.id_publicacion !== pu.id_publicacion);
    bd.detalle_publicacion = bd.detalle_publicacion.filter((x) => x.id_publicacion !== pu.id_publicacion);
    bd.publicaciones = bd.publicaciones.filter((x) => x !== pu);
    return { mensaje: 'Publicación eliminada.' };
  });
  ruta('POST', '/emprendedor/publicaciones/:id/estado', ({ id }, { c, d }) => {
    exigirEmp(c);
    if (!['activa', 'cerrada', 'cancelada', 'finalizada'].includes(d.estado)) regla('Estado no válido.');
    const pu = publicacionPropia(c, id);
    pu.estado_publicacion = d.estado; pu.fecha_actualizacion_publicacion = ahora();
    return { mensaje: `Publicación ${d.estado}.` };
  });
  ruta('GET', '/emprendedor/pedidos', (_, { c, q }) => {
    exigirEmp(c);
    let l = pedidosDeNegocio(c.emprendedor).map(filaPedido);
    if(q.get('estado')==='curso')l=l.filter(p=>['Pendiente','Contrapropuesta pendiente','Confirmado','Cancelación solicitada'].includes(p.estado));
    else if (q.get('estado')) l = l.filter((p) => p.estado === q.get('estado'));
    const t = txt(q.get('q'));
    if (t) l = l.filter((p) => ilike(p.titulo_publicacion, t) || ilike(p.comprador, t) || String(p.id_pedido) === t.replace(/^#/, ''));
    return paginar(ordenar(l, (p) => p.fecha_creacion_pedido, true), q, 10);
  });
  ruta('GET', '/emprendedor/pedidos/:id', ({ id }, { c }) => {
    exigirEmp(c);
    const p = pedidoRecibido(c, id), pu = publicacion(p.id_publicacion);
    return { ...filaPedido(p), contacto:persona(usuario(p.id_usuario)).telefono_persona, lineas: lineas(p.id_pedido), historial: historial(p.id_pedido), disponibles: stock(pu), contrapropuesta: contrapropuesta(p.id_pedido), resena: resena(p.id_pedido),
      opciones_publicacion: detallesPub(pu.id_publicacion).filter((d) => d.estado_detalle_publicacion).sort((a, b) => a.id_detalle_publicacion - b.id_detalle_publicacion)
        .map((d) => ({ id_detalle_publicacion: d.id_detalle_publicacion, opcion: nombreOpcion(d), precio: Number(d.precio_detalle_publicacion) })),
      retiro_vencido: Date.now() >= ms(pu.fecha_limite_retiro_publicacion),
      modalidades_pago: modalidadesNegocio(c.emprendedor).filter((m) => m.activa).map((m) => ({ id_modalidad_pago: m.id_modalidad_pago, nombre_modalidad_pago: m.nombre_modalidad_pago })) };
  });
  ruta('POST', '/emprendedor/pedidos/:id/confirmar', ({ id }, { c }) => {
    exigirEmp(c);
    const p = pedidoRecibido(c, id), pu = publicacion(p.id_publicacion), antesStock = stock(pu);   // sp_confirmar_pedido
    if (!(estadoPedido(p) === 'Pendiente' && Date.now() < ms(pu.fecha_limite_resolucion_publicacion))) regla('Pedido no confirmable');
    const cantidad = detallesPedido(p.id_pedido).reduce((s, d) => s + d.cantidad_solicitada_detalle_pedido, 0);
    if (!tipoDisp(pu).permite_exceder_tipo_disponibilidad && cantidad > stock(pu)) regla('Disponibilidad estricta insuficiente');
    for (const d of detallesPedido(p.id_pedido)) d.cantidad_confirmada_detalle_pedido = d.cantidad_solicitada_detalle_pedido;
    crearConfirmacion(p.id_pedido);
    cambiarEstado(p, 'Confirmado', c.id);
    return { mensaje: 'Pedido confirmado. El comprador ya puede ver su código de entrega.', disponibles_antes: antesStock, disponibles_despues: stock(pu), estado: estadoPedido(p) };
  });
  ruta('POST', '/emprendedor/pedidos/:id/rechazar', ({ id }, { c,d }) => {
    exigirEmp(c);
    const p = pedidoRecibido(c, id);   // tg_validar_estado_pedido
    if (!['Pendiente', 'Contrapropuesta pendiente'].includes(estadoPedido(p))) regla('Transición de estado no permitida.');
    p._motivo=txt(d.motivo).slice(0,500);
    cambiarEstado(p, 'Rechazado', c.id);
    return { mensaje: 'Pedido rechazado.' };
  });
  ruta('POST', '/emprendedor/pedidos/:id/contrapropuesta', ({ id }, { c, d }) => {
    exigirEmp(c);
    const p = pedidoRecibido(c, id), pu = publicacion(p.id_publicacion);   // sp_enviar_contrapropuesta
    if(Object.entries(d.cantidades||{}).some(([id,n])=>!(/^[1-9][0-9]*$/.test(id))||!Number.isSafeInteger(+n)||+n<0))regla('Usa cantidades enteras válidas.');
    const cant = Object.entries(d.cantidades || {}).map(([a, b]) => [Number(a), Number(b)]).filter(([, b]) => b > 0);
    if (!cant.length) regla('Indica al menos una cantidad mayor a cero.');
    if (!(estadoPedido(p) === 'Pendiente' && Date.now() < ms(pu.fecha_limite_resolucion_publicacion))) regla('Pedido no admite contrapropuesta');
    if(contrapropuesta(p.id_pedido)) regla('Ya se hizo una contrapropuesta.');
    for (const [idDp,n] of cant) {
      const original=detallesPedido(p.id_pedido).find(l=>l.id_detalle_publicacion===idDp);
      if(!original||n>original.cantidad_solicitada_detalle_pedido) regla('Solo puedes mantener o reducir lo solicitado por opción.');
      const dp = uno('detalle_publicacion', 'id_detalle_publicacion', idDp);
      if (!dp || dp.id_publicacion !== pu.id_publicacion || !dp.estado_detalle_publicacion) regla('Detalle de publicación inválido');
    }
    const total = cant.reduce((s, [, b]) => s + b, 0);
    if (!tipoDisp(pu).permite_exceder_tipo_disponibilidad && total > stock(pu)) regla('Disponibilidad estricta insuficiente');
    bd.contrapropuestas = bd.contrapropuestas.filter((x) => x.id_pedido !== p.id_pedido || x.estado_contrapropuesta === 'pendiente');
    const k = { id_contrapropuesta: nuevoId('contrapropuestas', 'id_contrapropuesta'), id_pedido: p.id_pedido, observacion_contrapropuesta: txt(d.observacion).slice(0, 500) || null,
      respuesta_contrapropuesta: null, estado_contrapropuesta: 'pendiente', fecha_creacion_contrapropuesta: ahora(), fecha_respuesta_contrapropuesta: null };
    bd.contrapropuestas.push(k);
    for (const [idDp, n] of cant) bd.detalle_contrapropuesta.push({ id_detalle_contrapropuesta: nuevoId('detalle_contrapropuesta', 'id_detalle_contrapropuesta'), id_contrapropuesta: k.id_contrapropuesta, id_detalle_publicacion: idDp, cantidad_autorizada_detalle_contrapropuesta: n });
    cambiarEstado(p, 'Contrapropuesta pendiente', c.id);
    return { mensaje: 'Contrapropuesta enviada. El comprador debe responderla.' };
  });
  ruta('POST', '/emprendedor/pedidos/:id/cancelacion', ({ id }, { c, d }) => {
    exigirEmp(c);
    const p = pedidoRecibido(c, id), aceptar = Boolean(d.aceptar), liberar = aceptar ? Boolean(d.liberar) : false;   // sp_resolver_cancelacion
    if (estadoPedido(p) !== 'Cancelación solicitada') regla('Resolución de cancelación no permitida');
    if (aceptar) {
      for (const x of bd.confirmaciones_entrega) if (x.id_pedido === p.id_pedido) x.estado_confirmacion_entrega = false;
      p.liberar_unidades_pedido = liberar;
      cambiarEstado(p, 'Cancelado', c.id);
    } else cambiarEstado(p, 'Confirmado', c.id);
    return { mensaje: aceptar ? 'Cancelación aceptada.' : 'Cancelación rechazada; el pedido sigue confirmado.' };
  });
  ruta('POST', '/emprendedor/pedidos/:id/no-retirado', ({ id }, { c }) => {
    exigirEmp(c);
    const p = pedidoRecibido(c, id), pu = publicacion(p.id_publicacion);   // sp_marcar_no_retirado
    if (!(estadoPedido(p) === 'Confirmado' && Date.now() >= ms(pu.fecha_limite_retiro_publicacion))) regla('No se puede marcar como no retirado');
    for (const x of bd.confirmaciones_entrega) if (x.id_pedido === p.id_pedido) x.estado_confirmacion_entrega = false;
    cambiarEstado(p, 'No retirado', c.id);
    return { mensaje: 'Pedido marcado como no retirado.' };
  });
  ruta('POST', '/emprendedor/pedidos/:id/pago', ({ id }, { c, d }) => {
    exigirEmp(c);
    const p = pedidoRecibido(c, id), mod = Number(d.id_modalidad_pago);   // sp_confirmar_pago
    if (!(['Confirmado', 'Entregado', 'No retirado'].includes(estadoPedido(p)) && !p.fecha_pago_pedido)) regla('Pago no confirmable');
    if (!modalidadesNegocio(c.emprendedor).some((m) => m.activa && m.id_modalidad_pago === mod)) regla('Modalidad no admitida');
    p.id_modalidad_pago = mod; p.fecha_pago_pedido = ahora();
    return { mensaje: 'Pago registrado.' };
  });
  const MENSAJES_ENTREGA = { entregado: 'Entrega confirmada.', incorrecto: 'Código incorrecto.', bloqueado: 'Demasiados intentos. Espera 5 minutos.' };
  ruta('POST', '/emprendedor/pedidos/:id/entrega', ({ id }, { c, d }) => {
    exigirEmp(c);
    const p = pedidoRecibido(c, id), pin = txt(d.pin);
    if (!/^\d{6}$/.test(pin)) regla('El código de entrega tiene 6 dígitos.');
    const r = confirmarEntrega(p, c.id, 'manual', pin);
    if (r !== 'entregado') { guardar(); throw new ErrorApi(400, MENSAJES_ENTREGA[r]); }
    return { resultado: r, mensaje: MENSAJES_ENTREGA[r] };
  });
  ruta('POST', '/emprendedor/entregas/validar', ({}, { c, d }) => {
    exigirEmp(c);
    const codigo = txt(d.codigo);
    let idPed, metodo, valor;
    if (codigo.toUpperCase().startsWith('UNIBITE:')) {
      const partes = codigo.split(':');
      if (partes.length !== 3 || !/^\d+$/.test(partes[1]) || !partes[2]) regla('El código QR no tiene el formato de UniBite.');
      [idPed, metodo, valor] = [Number(partes[1]), 'qr', partes[2]];
    } else {
      idPed = Number(String(d.id_pedido || '').replace(/^#/, ''));
      if (!idPed) regla('Indica el número de pedido.');
      if (!/^\d{6}$/.test(codigo)) regla('El PIN de entrega tiene 6 dígitos.');
      [metodo, valor] = ['manual', codigo];
    }
    const p = uno('pedidos', 'id_pedido', idPed);
    if (!p || negocioDePub(publicacion(p.id_publicacion)).id_negocio !== c.emprendedor) noExiste('Ese pedido no pertenece a tu emprendimiento.');
    const comprador = nombreCompleto(usuario(p.id_usuario));
    const r = confirmarEntrega(p, c.id, metodo, valor);
    const pedido = { id_pedido: p.id_pedido, estado: estadoPedido(p), nombre_producto: producto(publicacion(p.id_publicacion).id_producto).nombre_producto, comprador };
    const mensaje = r === 'entregado' ? `Entrega confirmada: pedido #${idPed} de ${comprador}.` : MENSAJES_ENTREGA[r];
    if (r !== 'entregado') { guardar(); const e = new ErrorApi(400, mensaje); e.datos = { resultado: r, pedido, metodo, mensaje, detail: mensaje }; throw e; }
    return { resultado: r, pedido, metodo, mensaje };
  });
  ruta('GET', '/emprendedor/analisis', (_, { c }) => {
    exigirEmp(c);
    const n = c.emprendedor, peds = pedidosDeNegocio(n);
    const entregados = peds.filter((p) => estadoPedido(p) === 'Entregado');
    const fechaEntrega = (p) => uno('confirmaciones_entrega', 'id_pedido', p.id_pedido)?.fecha_validacion_confirmacion_entrega;
    const diaLocal = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    const porDia = [];
    for (let i = 13; i >= 0; i--) {
      const dia = diaLocal(Date.now() - i * 864e5);
      const del = entregados.filter((p) => fechaEntrega(p) && diaLocal(fechaEntrega(p)) === dia);
      porDia.push({ dia, ventas: num(del.reduce((s, p) => s + totalPedido(p), 0)), pedidos: del.length });
    }
    const porProd = {};
    for (const p of entregados) {
      const pr = producto(publicacion(p.id_publicacion).id_producto);
      const x = porProd[pr.nombre_producto] = porProd[pr.nombre_producto] || { producto: pr.nombre_producto, pedidos: 0, unidades: 0, ventas: 0 };
      x.pedidos += 1;
      for (const d of detallesPedido(p.id_pedido)) { x.unidades += d.cantidad_confirmada_detalle_pedido; x.ventas = num(x.ventas + d.cantidad_confirmada_detalle_pedido * d.precio_unitario_detalle_pedido); }
    }
    const porEstado = ordenar(bd.estados_pedido.slice(), (e) => e.id_estado_pedido).map((e) => ({ estado: e.nombre_estado_pedido, pedidos: peds.filter((p) => p.id_estado_pedido === e.id_estado_pedido).length })).filter((x) => x.pedidos);
    const total14 = porDia.reduce((s, x) => s + x.ventas, 0), pedidos14 = porDia.reduce((s, x) => s + x.pedidos, 0);
    return { ventas_totales: ventasNegocio(n), por_dia: porDia, por_producto: Object.values(porProd).sort((a, b) => b.ventas - a.ventas).slice(0, 8), por_estado: porEstado,
      estimacion: { pedidos_semana: Math.round(pedidos14 / 2), ventas_semana: num(total14 / 2),
        metodo: 'Promedio de las ventas entregadas de los últimos 14 días proyectado a 7 días. Es una referencia simple, no una predicción garantizada.' } };
  });

  /* ---------- administración ---------- */
  ruta('GET', '/admin/resumen', (_, { c }) => {
    exigirAdmin(c);
    return { usuarios: bd.usuarios.length, emprendimientos_activos: bd.negocios.filter(emprendimientoActivo).length,
      solicitudes_pendientes: bd.solicitudes_negocio.filter((s) => s.estado_solicitud_negocio === 'pendiente').length, publicaciones_disponibles: catalogo().length,
      pedidos_pendientes: bd.pedidos.filter((p) => estadoPedido(p) === 'Pendiente').length, pedidos_entregados: bd.pedidos.filter((p) => estadoPedido(p) === 'Entregado').length,
      documentos_vigentes: documentosVigentes().length,
      ultimas_acciones: ordenar(bd.auditoria.slice(), (a) => a.fecha_auditoria, true).slice(0, 6).map((a) => ({ nombre_tipo_accion_auditoria: uno('tipos_accion_auditoria', 'id_tipo_accion_auditoria', a.id_tipo_accion_auditoria).nombre_tipo_accion_auditoria,
        tabla_auditoria: a.tabla_auditoria, origen_auditoria: a.origen_auditoria, fecha_auditoria: a.fecha_auditoria })) };
  });
  ruta('GET', '/admin/catalogos/:nombre', ({ nombre }, { c, q }) => {
    exigirAdmin(c);
    const k = cfg(nombre);
    let l = bd[k.t].map((r) => ({ id: r[k.id], nombre: r[k.nombre], descripcion: k.desc ? r[k.desc] : null, activo: r[k.estado], en_uso: k.uso(r[k.id]) }));
    const t = txt(q.get('q'));
    if (t) l = l.filter((r) => ilike(r.nombre, t));
    return paginar(ordenar(l, (r) => r.nombre), q, 15);
  });
  ruta('POST', '/admin/catalogos/:nombre', ({ nombre }, { c, d }) => {
    exigirAdmin(c);
    const k = cfg(nombre), n = txt(d.nombre);
    if (!n) regla('El nombre es obligatorio.');
    if (bd[k.t].some((r) => r[k.nombre].toLowerCase() === n.toLowerCase())) regla('Ya existe un registro con ese nombre.');
    const fila = { [k.id]: nuevoId(k.t, k.id), [k.nombre]: n, [k.estado]: true };
    if (k.desc) fila[k.desc] = txt(d.descripcion) || null;
    bd[k.t].push(fila);
    auditar(c.id, 'INSERTAR', k.t, { [k.id]: fila[k.id] }, null, clon(fila), `Agregado a ${nombre}: ${n}`);
    return { id: fila[k.id], mensaje: 'Registro creado.' };
  });
  ruta('PUT', '/admin/catalogos/:nombre/:id', ({ nombre, id }, { c, d }) => {
    exigirAdmin(c);
    const k = cfg(nombre), r = uno(k.t, k.id, Number(id));
    if (!r) noExiste('Registro no encontrado.');
    const antes = clon(r);
    if ('nombre' in d) { if (!txt(d.nombre)) regla('El nombre es obligatorio.'); r[k.nombre] = txt(d.nombre); }
    if (k.desc && 'descripcion' in d) r[k.desc] = txt(d.descripcion) || null;
    if ('activo' in d) r[k.estado] = Boolean(d.activo);
    auditar(c.id, 'activo' in d && Object.keys(d).length === 1 ? (d.activo ? 'REACTIVAR' : 'DESACTIVAR') : 'ACTUALIZAR', k.t, { [k.id]: r[k.id] }, antes, clon(r), `Modificado en ${nombre}: ${r[k.nombre]}`);
    return { mensaje: 'Cambios guardados.' };
  });
  ruta('DELETE', '/admin/catalogos/:nombre/:id/eliminar', ({ nombre, id }, { c }) => {
    exigirAdmin(c);
    const k = cfg(nombre), r = uno(k.t, k.id, Number(id));
    if (!r) noExiste('Registro no encontrado.');
    const uso = k.uso(r[k.id]);
    if (uso) regla(`«${r[k.nombre]}» está en uso (${uso} registros). Desactívalo en lugar de eliminarlo.`);
    bd[k.t] = bd[k.t].filter((x) => x !== r);
    auditar(c.id, 'ELIMINAR', k.t, { [k.id]: r[k.id] }, { nombre: r[k.nombre], en_uso: 0 }, null, `Eliminado de ${nombre}: ${r[k.nombre]}`);
    return { mensaje: 'Registro eliminado.' };
  });
  ruta('GET', '/admin/documentos', (_, { c, q }) => {
    exigirAdmin(c);
    const vig = new Set(documentosVigentes().map((d) => d.id_documento_legal));
    const l = bd.documentos_legales.map((d) => ({ id_documento_legal: d.id_documento_legal, tipo_documento_legal: d.tipo_documento_legal, codigo_documento_legal: d.codigo_documento_legal,
      titulo_documento_legal: d.titulo_documento_legal, version_documento_legal: d.version_documento_legal, fecha_publicacion_documento_legal: d.fecha_publicacion_documento_legal,
      fecha_vigencia_documento_legal: d.fecha_vigencia_documento_legal, activo_documento_legal: d.activo_documento_legal, vigente: vig.has(d.id_documento_legal),
      registros: bd.registros_legales.filter((r) => r.id_documento_legal === d.id_documento_legal).length }));
    l.sort((a, b) => a.tipo_documento_legal.localeCompare(b.tipo_documento_legal) || a.codigo_documento_legal.localeCompare(b.codigo_documento_legal) || b.fecha_vigencia_documento_legal.localeCompare(a.fecha_vigencia_documento_legal));
    return paginar(l, q, 20);
  });
  ruta('POST', '/admin/documentos', (_, { c, d }) => {
    exigirAdmin(c);
    if (!['terminos_condiciones', 'politica_privacidad', 'consentimiento'].includes(d.tipo_documento_legal)) regla('Tipo de documento no válido.');
    const campos = ['codigo_documento_legal', 'titulo_documento_legal', 'version_documento_legal', 'contenido_documento_legal'].map((k) => txt(d[k]));
    if (!campos.every(Boolean)) regla('Completa código, título, versión y contenido.');
    if (bd.documentos_legales.some((x) => x.codigo_documento_legal === campos[0] && x.version_documento_legal === campos[2])) regla('Ya existe esa versión del documento.');
    const vig = d.fecha_vigencia ? new Date(d.fecha_vigencia).toISOString() : new Date(Date.now() + 1000).toISOString();
    const doc = { id_documento_legal: nuevoId('documentos_legales', 'id_documento_legal'), tipo_documento_legal: d.tipo_documento_legal, codigo_documento_legal: campos[0],
      titulo_documento_legal: campos[1], version_documento_legal: campos[2], contenido_documento_legal: campos[3], fecha_publicacion_documento_legal: ahora(),
      fecha_vigencia_documento_legal: ms(vig) > Date.now() ? vig : ahora(), activo_documento_legal: true };
    bd.documentos_legales.push(doc);
    return { id_documento_legal: doc.id_documento_legal, mensaje: 'Versión publicada.' };
  });
  ruta('GET', '/admin/documentos/:id', ({ id }, { c }) => {
    exigirAdmin(c);
    return clon(uno('documentos_legales', 'id_documento_legal', Number(id)) || noExiste('Documento no encontrado.'));
  });
  ruta('POST', '/admin/documentos/:id', ({ id }, { c, d }) => {
    exigirAdmin(c);
    const doc = uno('documentos_legales', 'id_documento_legal', Number(id)) || noExiste('Documento no encontrado.');
    doc.activo_documento_legal = Boolean(d.activo);   // trg_proteger_documento_legal: el contenido no se edita
    return { mensaje: 'Documento actualizado.' };
  });
  ruta('GET', '/admin/solicitudes-negocio', (_, { c, q }) => {
    exigirAdmin(c);
    let l = bd.solicitudes_negocio.map((s) => {
      const n = negocio(s.id_negocio), u = usuario(n.id_usuario), carrera = uno('carreras', 'id_carrera', persona(u).id_carrera);
      return { id_solicitud_negocio: s.id_solicitud_negocio, id_negocio: n.id_negocio, nombre_negocio: n.nombre_negocio, fecha_envio_solicitud_negocio: s.fecha_envio_solicitud_negocio,
        datos_solicitud_negocio: s.datos_solicitud_negocio, estado:s.estado_solicitud_negocio, observacion:s.observacion_solicitud_negocio, telefono:n.telefono_negocio, correo:u.correo_principal_usuario, pagos:modalidadesNegocio(n.id_negocio).filter(x=>x.activa).map(x=>x.nombre_modalidad_pago), historia:s._historial||[], solicitante: nombreCompleto(u), nombre_carrera: carrera ? carrera.nombre_carrera : null, correo_institucional_usuario: u.correo_institucional_usuario };
    });
    if(q.get('estado'))l=l.filter(s=>s.estado===q.get('estado'));
    const texto=txt(q.get('q'));if(texto)l=l.filter(s=>ilike(s.nombre_negocio,texto)||ilike(s.solicitante,texto));
    return paginar(ordenar(l, (s) => s.fecha_envio_solicitud_negocio,true), q, 10);
  });
  ruta('POST', '/admin/solicitudes-negocio/:id/resolver', ({ id }, { c, d }) => {
    exigirAdmin(c);
    const devolver=d.decision==='devolver', aprobar = !devolver && Boolean(d.aprobar), obs = txt(d.observacion) || null;
    if (!aprobar && !obs) regla('Indica el motivo del rechazo.');
    const s = bd.solicitudes_negocio.find((x) => x.id_solicitud_negocio === Number(id) && x.estado_solicitud_negocio === 'pendiente');
    if (!s) noExiste('La solicitud ya fue resuelta o no existe.');
    (s._historial ||= []).push({fecha:ahora(),decision:devolver?'Devuelta con observaciones':aprobar?'Aprobada':'Rechazada',observacion:obs,administrador:nombreCompleto(c.u)});
    Object.assign(s, { estado_solicitud_negocio: devolver?'observada':aprobar ? 'aprobada' : 'rechazada', id_usuario_administrador: c.id, observacion_solicitud_negocio: obs, fecha_resolucion_solicitud_negocio: ahora() });
    const n = negocio(s.id_negocio), estado = uno('estados_negocio', 'nombre_estado_negocio', aprobar ? 'Aprobado' : devolver?'Pendiente':'Rechazado');
    n.id_estado_negocio = estado.id_estado_negocio;
    if (aprobar) {
      const ur = bd.usuarios_roles.find((x) => x.id_usuario === n.id_usuario && x.id_rol === rol('Emprendedor').id_rol);
      if (ur) ur.estado_usuario_rol = true; else bd.usuarios_roles.push({ id_usuario: n.id_usuario, id_rol: rol('Emprendedor').id_rol, fecha_asignacion_usuario_rol: ahora(), estado_usuario_rol: true });
    }
    auditar(c.id, aprobar ? 'APROBAR_NEGOCIO' : 'RECHAZAR_NEGOCIO', 'negocios', { id_negocio: n.id_negocio }, null, { estado_negocio: estado.nombre_estado_negocio }, `Solicitud #${id} ${aprobar ? 'aprobada' : 'rechazada'}`);
    notificar(n.id_usuario, 'Solicitud de negocio ' + (aprobar ? 'aprobada' : devolver?'devuelta':'rechazada'), aprobar ? '¡Tu emprendimiento ya está activo en UniBite!' : `${devolver?'Corrige tu solicitud':'Tu solicitud fue rechazada'}: ${obs}`, { id_solicitud_negocio: s.id_solicitud_negocio });
    return { mensaje: aprobar ? 'Solicitud aprobada.' : devolver?'Solicitud devuelta con observaciones.':'Solicitud rechazada.' };
  });
  ruta('GET', '/admin/usuarios', (_, { c, q }) => {
    exigirAdmin(c);
    let l = bd.usuarios.map((u) => ({ id_usuario: u.id_usuario, nombre: nombreCompleto(u), correo: u.correo_principal_usuario,
      tipo: uno('tipos_persona', 'id_tipo_persona', persona(u).id_tipo_persona).nombre_tipo_persona, activo: u.estado_usuario, verificado: u.correo_principal_verificado_usuario,
      fecha_creacion_usuario: u.fecha_creacion_usuario, pedidos: bd.pedidos.filter((p) => p.id_usuario === u.id_usuario).length,
      roles: ordenar(donde('usuarios_roles', (r) => r.id_usuario === u.id_usuario && r.estado_usuario_rol), (r) => r.id_rol).map((r) => uno('roles', 'id_rol', r.id_rol).nombre_rol).join(', ') || null }));
    const t = txt(q.get('q'));
    if (t) l = l.filter((u) => ilike(u.nombre, t) || ilike(u.correo, t));
    return paginar(ordenar(l, (u) => u.fecha_creacion_usuario, true), q, 15);
  });
  ruta('POST', '/admin/usuarios/:id/estado', ({ id }, { c, d }) => {
    exigirAdmin(c);
    if (Number(id) === c.id) regla('No puedes desactivar tu propia cuenta.');
    const u = usuario(Number(id)) || noExiste('Usuario no encontrado.');
    u.estado_usuario = Boolean(d.activo);
    u._hasta=!d.activo&&[1,3,7,30].includes(+d.dias)?Date.now()+d.dias*86400000:null;
    if(!d.activo)notificar(u.id_usuario,'Suspensión de cuenta',txt(d.motivo)||'Comunícate con administración.');
    auditar(c.id, d.activo ? 'REACTIVAR' : 'DESACTIVAR', 'usuarios', { id_usuario: u.id_usuario }, null, { estado_usuario: u.estado_usuario }, `Cuenta #${u.id_usuario} ${d.activo ? 'activada' : 'desactivada'}`);
    return { mensaje: 'Cuenta actualizada.' };
  });
  ruta('GET', '/admin/usuarios/:id', ({ id }, { c }) => {
    exigirAdmin(c);
    const u = usuario(Number(id)) || noExiste('Usuario no encontrado.'), p = persona(u), n = negocioDeUsuario(u.id_usuario);
    return { id_usuario: u.id_usuario, correo: u.correo_principal_usuario, correo_institucional: u.correo_institucional_usuario, activo: u.estado_usuario,
      verificado: u.correo_principal_verificado_usuario, id_persona: p.id_persona, nombres_persona: p.nombres_persona, apellidos_persona: p.apellidos_persona,
      telefono_persona: p.telefono_persona, id_carrera: p.id_carrera, tipo: uno('tipos_persona', 'id_tipo_persona', p.id_tipo_persona).nombre_tipo_persona,
      roles: ordenar(bd.roles.slice(), (r) => r.id_rol).map((r) => ({ id_rol: r.id_rol, nombre_rol: r.nombre_rol,
        asignado: Boolean(bd.usuarios_roles.find((x) => x.id_usuario === u.id_usuario && x.id_rol === r.id_rol)?.estado_usuario_rol) })),
      tiene_negocio_aprobado: Boolean(n && estadoNegocio(n) === 'Aprobado') };
  });
  ruta('PUT', '/admin/usuarios/:id', ({ id }, { c, d }) => {
    exigirAdmin(c);
    const u = usuario(Number(id)) || noExiste('Usuario no encontrado.'), p = persona(u);
    if (!txt(d.nombres_persona) || !txt(d.apellidos_persona)) regla('Nombres y apellidos son obligatorios.');
    const antes = { nombres_persona: p.nombres_persona, apellidos_persona: p.apellidos_persona, telefono_persona: p.telefono_persona };
    Object.assign(p, { nombres_persona: txt(d.nombres_persona).slice(0, 100), apellidos_persona: txt(d.apellidos_persona).slice(0, 100), telefono_persona: txt(d.telefono_persona).slice(0, 20) || null });
    auditar(c.id, 'ACTUALIZAR', 'personas', { id_persona: p.id_persona }, antes, { nombres_persona: p.nombres_persona, apellidos_persona: p.apellidos_persona, telefono_persona: p.telefono_persona },
      `Datos personales del usuario #${u.id_usuario} editados`);
    return { mensaje: 'Datos del usuario actualizados.' };
  });
  ruta('POST', '/admin/usuarios/:id/roles', ({ id }, { c, d }) => {
    exigirAdmin(c);
    const r = uno('roles', 'id_rol', Number(d.id_rol)) || noExiste('Rol no encontrado.');
    const u = usuario(Number(id)) || noExiste('Usuario no encontrado.');
    const activo = Boolean(d.activo);
    if (u.id_usuario === c.id && r.nombre_rol === 'Administrador' && !activo) regla('No puedes quitarte tu propio rol de administrador.');
    const n = negocioDeUsuario(u.id_usuario);
    if (r.nombre_rol === 'Emprendedor' && activo && !(n && estadoNegocio(n) === 'Aprobado')) regla('El rol Emprendedor se otorga al aprobar la solicitud de negocio.');
    const ur = bd.usuarios_roles.find((x) => x.id_usuario === u.id_usuario && x.id_rol === r.id_rol);
    if (ur) ur.estado_usuario_rol = activo; else bd.usuarios_roles.push({ id_usuario: u.id_usuario, id_rol: r.id_rol, fecha_asignacion_usuario_rol: ahora(), estado_usuario_rol: activo });
    auditar(c.id, 'CAMBIAR_ROL', 'usuarios_roles', { id_usuario: u.id_usuario, id_rol: r.id_rol }, null, { rol: r.nombre_rol, activo },
      `Rol ${r.nombre_rol} ${activo ? 'asignado a' : 'retirado de'} usuario #${u.id_usuario}`);
    return { mensaje: `Rol ${r.nombre_rol} ${activo ? 'asignado' : 'retirado'}.` };
  });
  ruta('GET', '/admin/auditoria', (_, { c, q }) => {
    exigirAdmin(c);
    let l = bd.auditoria.slice();
    if(q.get('desde'))l=l.filter(a=>ms(a.fecha_auditoria)>=ms(q.get('desde')+'T00:00:00'));
    if(q.get('hasta'))l=l.filter(a=>ms(a.fecha_auditoria)<=ms(q.get('hasta')+'T23:59:59.999'));
    if(q.get('q'))l=l.filter(a=>ilike([a.tabla_auditoria,a.descripcion_auditoria,a.id_usuario?nombreCompleto(usuario(a.id_usuario)):'Sistema',JSON.stringify(a.registro_auditoria),uno('tipos_accion_auditoria','id_tipo_accion_auditoria',a.id_tipo_accion_auditoria)?.nombre_tipo_accion_auditoria].join(' '),q.get('q')));
    if (q.get('tabla')) l = l.filter((a) => a.tabla_auditoria === q.get('tabla'));
    l.sort((a, b) => b.fecha_auditoria.localeCompare(a.fecha_auditoria) || b.id_auditoria - a.id_auditoria);
    return paginar(l.map((a) => { const t = uno('tipos_accion_auditoria', 'id_tipo_accion_auditoria', a.id_tipo_accion_auditoria);
      return { autor:a.id_usuario?nombreCompleto(usuario(a.id_usuario)):"Sistema",id_auditoria: a.id_auditoria, id_usuario: a.id_usuario, codigo_tipo_accion_auditoria: t.codigo_tipo_accion_auditoria, nombre_tipo_accion_auditoria: t.nombre_tipo_accion_auditoria,
        tabla_auditoria: a.tabla_auditoria, registro_auditoria: a.registro_auditoria, descripcion_auditoria: a.descripcion_auditoria, origen_auditoria: a.origen_auditoria, fecha_auditoria: a.fecha_auditoria }; }), q, 15);
  });
  ruta('GET', '/admin/negocios', (_, { c, q }) => {
    exigirAdmin(c);
    let l = bd.negocios.map((n) => { const u = usuario(n.id_usuario);
      return { id_negocio: n.id_negocio, nombre_negocio: n.nombre_negocio, descripcion_negocio: n.descripcion_negocio, telefono_negocio: n.telefono_negocio, estado: estadoNegocio(n),
        propietario: nombreCompleto(u), correo: u.correo_principal_usuario, fecha_creacion_negocio: n.fecha_creacion_negocio,
        productos: bd.productos.filter((p) => p.id_negocio === n.id_negocio).length, publicaciones_activas: publicacionesActivas(n.id_negocio), ventas: ventasNegocio(n.id_negocio) }; });
    const t = txt(q.get('q'));
    if (t) l = l.filter((n) => ilike(n.nombre_negocio, t) || ilike(n.propietario, t));
    if (q.get('estado')) l = l.filter((n) => n.estado === q.get('estado'));
    return paginar(ordenar(l, (n) => n.fecha_creacion_negocio, true), q, 15,
      { estados: ordenar(donde('estados_negocio', (e) => e.estado_estado_negocio), (e) => e.id_estado_negocio).map((e) => e.nombre_estado_negocio) });
  });
  ruta('POST', '/admin/negocios/:id/estado', ({ id }, { c, d }) => {
    exigirAdmin(c);
    const nuevo = txt(d.estado);
    if (!['Aprobado', 'Suspendido', 'Inactivo'].includes(nuevo)) regla('Estado no permitido desde esta pantalla.');
    const n = negocio(Number(id)) || noExiste('Negocio no encontrado.'), anterior = estadoNegocio(n);
    n.id_estado_negocio = uno('estados_negocio', 'nombre_estado_negocio', nuevo).id_estado_negocio; n.fecha_actualizacion_negocio = ahora();
    auditar(c.id, nuevo !== 'Aprobado' ? 'DESACTIVAR' : 'REACTIVAR', 'negocios', { id_negocio: n.id_negocio }, { estado: anterior }, { estado: nuevo }, `Cambio de estado del negocio a ${nuevo}`);
    return { mensaje: nuevo === 'Aprobado' ? 'Negocio reactivado.' : `Negocio ${nuevo.toLowerCase()}.` };
  });
  ruta('GET', '/admin/negocios/:id', ({ id }, { c }) => {
    exigirAdmin(c);
    const n = negocio(Number(id)) || noExiste('Negocio no encontrado.');
    return { id_negocio: n.id_negocio, nombre_negocio: n.nombre_negocio, descripcion_negocio: n.descripcion_negocio, telefono_negocio: n.telefono_negocio };
  });
  ruta('PUT', '/admin/negocios/:id', ({ id }, { c, d }) => {
    exigirAdmin(c);
    const n = negocio(Number(id)) || noExiste('Negocio no encontrado.');
    if (!txt(d.nombre_negocio)) regla('El campo «nombre negocio» es obligatorio.');
    const antes = { nombre_negocio: n.nombre_negocio, descripcion_negocio: n.descripcion_negocio, telefono_negocio: n.telefono_negocio };
    Object.assign(n, { nombre_negocio: txt(d.nombre_negocio).slice(0, 120), descripcion_negocio: txt(d.descripcion_negocio) || null, telefono_negocio: txt(d.telefono_negocio).slice(0, 20) || null, fecha_actualizacion_negocio: ahora() });
    auditar(c.id, 'ACTUALIZAR', 'negocios', { id_negocio: n.id_negocio }, antes, { nombre_negocio: n.nombre_negocio, descripcion_negocio: n.descripcion_negocio, telefono_negocio: n.telefono_negocio }, 'Datos del negocio editados por administración');
    return { mensaje: 'Negocio actualizado.' };
  });
  ruta('GET', '/admin/pedidos', (_, { c, q }) => {
    exigirAdmin(c);
    let l = bd.pedidos.map(filaPedido);
    if(q.get('estado')==='curso')l=l.filter(p=>['Pendiente','Contrapropuesta pendiente','Confirmado','Cancelación solicitada'].includes(p.estado));
    else if (q.get('estado')) l = l.filter((p) => p.estado === q.get('estado'));
    const t = txt(q.get('q'));
    if (t) l = l.filter((p) => ilike(p.titulo_publicacion, t) || ilike(p.nombre_negocio, t) || ilike(p.comprador, t) || String(p.id_pedido) === t.replace(/^#/, ''));
    return paginar(ordenar(l, (p) => p.fecha_creacion_pedido, true), q, 15,
      { estados: ordenar(donde('estados_pedido', (e) => e.estado_estado_pedido), (e) => e.id_estado_pedido).map((e) => e.nombre_estado_pedido) });
  });
  ruta('GET', '/admin/resenas', (_, { c, q }) => {
    exigirAdmin(c);
    let l = bd.resenas_productos.map(filaResenaNegocio).map(({ r, p, pr, n, comprador }) => ({ id: r.id_resena_producto, calificacion: r.calificacion_resena_producto,
      comentario: r.comentario_resena_producto, visible: r.estado_resena_producto, fecha: r.fecha_creacion_resena_producto, nombre_producto: pr.nombre_producto,
      nombre_negocio: n.nombre_negocio, id_negocio:n.id_negocio, id_categoria:pr.id_categoria, categoria:categoria(pr.id_categoria).nombre_categoria, id_publicacion:p.id_publicacion, comprador: nombreCompleto(comprador), id_pedido: p.id_pedido }));
    const t = txt(q.get('q'));
    if (t) l = l.filter((r) => ilike(r.nombre_producto, t) || ilike(r.nombre_negocio, t) || ilike(r.comentario, t));
    if(q.get('negocio'))l=l.filter(r=>r.id_negocio===Number(q.get('negocio')));
    if(q.get('categoria'))l=l.filter(r=>r.id_categoria===Number(q.get('categoria')));
    if(q.get('visible'))l=l.filter(r=>r.visible===(q.get('visible')==='si'));
    return paginar(ordenar(l, (r) => r.fecha, true), q, 15);
  });
  ruta('POST', '/admin/resenas/:id/estado', ({ id }, { c, d }) => {
    exigirAdmin(c);
    const r = uno('resenas_productos', 'id_resena_producto', Number(id)) || noExiste('Reseña no encontrada.');
    r.estado_resena_producto = Boolean(d.visible); r.fecha_actualizacion_resena_producto = ahora();
    return { mensaje: d.visible ? 'Reseña visible.' : 'Reseña ocultada.' };
  });
  ruta('DELETE', '/admin/resenas/:id', ({ id }, { c }) => {
    exigirAdmin(c);
    const r = uno('resenas_productos', 'id_resena_producto', Number(id)) || noExiste('Reseña no encontrada.');
    bd.resenas_productos = bd.resenas_productos.filter((x) => x !== r);
    auditar(c.id, 'ELIMINAR', 'resenas_productos', { id_resena_producto: r.id_resena_producto }, { calificacion_resena_producto: r.calificacion_resena_producto, comentario_resena_producto: r.comentario_resena_producto }, null, `Reseña #${r.id_resena_producto} eliminada por moderación`);
    return { mensaje: 'Reseña eliminada.' };
  });
  ruta('GET', '/admin/permisos', (_, { c }) => {
    exigirAdmin(c);
    return { roles: ordenar(bd.roles.slice(), (r) => r.id_rol).map((r) => ({ id_rol: r.id_rol, nombre_rol: r.nombre_rol })),
      permisos: ordenar(bd.permisos.slice(), (p) => p.id_permiso).map((p) => ({ id_permiso: p.id_permiso, codigo_permiso: p.codigo_permiso, nombre_permiso: p.nombre_permiso,
        descripcion_permiso: p.descripcion_permiso, activo: p.estado_permiso, asignaciones: bd.roles_permisos.filter((rp) => rp.id_permiso === p.id_permiso && rp.estado_rol_permiso).length })),
      matriz: bd.roles_permisos.map((rp) => ({ id_rol: rp.id_rol, id_permiso: rp.id_permiso, activo: rp.estado_rol_permiso })) };
  });
  ruta('POST', '/admin/permisos', (_, { c, d }) => {
    exigirAdmin(c);
    const codigo = txt(d.codigo_permiso).toUpperCase().replace(/ /g, '_');
    if (!codigo || !txt(d.nombre_permiso)) regla('Completa código y nombre del permiso.');
    if (bd.permisos.some((p) => p.codigo_permiso === codigo)) regla('Ya existe un permiso con ese código.');
    const p = { id_permiso: nuevoId('permisos', 'id_permiso'), codigo_permiso: codigo.slice(0, 60), nombre_permiso: txt(d.nombre_permiso).slice(0, 100), descripcion_permiso: txt(d.descripcion_permiso).slice(0, 255) || null, estado_permiso: true };
    bd.permisos.push(p);
    auditar(c.id, 'INSERTAR', 'permisos', { id_permiso: p.id_permiso }, null, { codigo_permiso: codigo }, `Permiso ${codigo} creado`);
    return { id_permiso: p.id_permiso, mensaje: 'Permiso creado.' };
  });
  ruta('PUT', '/admin/permisos/:id', ({ id }, { c, d }) => {
    exigirAdmin(c);
    const p = uno('permisos', 'id_permiso', Number(id)) || noExiste('Permiso no encontrado.');
    if (!txt(d.nombre_permiso)) regla('El campo «nombre permiso» es obligatorio.');
    const antes = clon(p);
    Object.assign(p, { nombre_permiso: txt(d.nombre_permiso).slice(0, 100), descripcion_permiso: txt(d.descripcion_permiso).slice(0, 255) || null, estado_permiso: d.activo === undefined ? p.estado_permiso : Boolean(d.activo) });
    auditar(c.id, 'ACTUALIZAR', 'permisos', { id_permiso: p.id_permiso }, antes, clon(p), `Permiso ${p.codigo_permiso} editado`);
    return { mensaje: 'Permiso actualizado.' };
  });
  ruta('DELETE', '/admin/permisos/:id', ({ id }, { c }) => {
    exigirAdmin(c);
    const p = uno('permisos', 'id_permiso', Number(id)) || noExiste('Permiso no encontrado.');
    const usos = bd.roles_permisos.filter((rp) => rp.id_permiso === p.id_permiso && rp.estado_rol_permiso).length;
    if (usos) regla(`El permiso está asignado a ${usos} rol(es). Quita las asignaciones o desactívalo.`);
    bd.roles_permisos = bd.roles_permisos.filter((rp) => rp.id_permiso !== p.id_permiso);
    bd.permisos = bd.permisos.filter((x) => x !== p);
    auditar(c.id, 'ELIMINAR', 'permisos', { id_permiso: p.id_permiso }, clon(p), null, `Permiso ${p.codigo_permiso} eliminado`);
    return { mensaje: 'Permiso eliminado.' };
  });
  ruta('POST', '/admin/permisos/asignar', (_, { c, d }) => {
    exigirAdmin(c);
    const r = uno('roles', 'id_rol', Number(d.id_rol)), p = uno('permisos', 'id_permiso', Number(d.id_permiso));
    if (!r || !p) noExiste('Rol o permiso no encontrado.');
    const activo = Boolean(d.activo);
    if (r.nombre_rol === 'Administrador' && p.codigo_permiso === 'GESTIONAR_LANDING' && !activo) regla('El administrador debe conservar GESTIONAR_LANDING para editar la página principal.');
    const rp = bd.roles_permisos.find((x) => x.id_rol === r.id_rol && x.id_permiso === p.id_permiso);
    if (rp) rp.estado_rol_permiso = activo; else bd.roles_permisos.push({ id_rol: r.id_rol, id_permiso: p.id_permiso, fecha_asignacion_rol_permiso: ahora(), estado_rol_permiso: activo });
    auditar(c.id, 'ACTUALIZAR', 'roles_permisos', { id_rol: r.id_rol, id_permiso: p.id_permiso }, null, { activo }, `${p.codigo_permiso} ${activo ? 'otorgado a' : 'retirado de'} ${r.nombre_rol}`);
    return { mensaje: `${p.codigo_permiso} ${activo ? 'otorgado a' : 'retirado de'} ${r.nombre_rol}.` };
  });
  ruta('GET', '/admin/reportes', (_, { c, q }) => {
    exigirAdmin(c);
    const tipo = q.get('tipo') || 'pedidos', filas = reporte(tipo);
    if (q.get('formato') === 'csv') {
      const celda = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
      const lineasCsv = filas.length ? [Object.keys(filas[0]).join(','), ...filas.map((f) => Object.values(f).map(celda).join(','))] : [];
      return new Blob(['\ufeff' + lineasCsv.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
    }
    return { tipo, titulo: TITULOS_REPORTES[tipo], tipos: TITULOS_REPORTES, filas };
  });

  /* ---------- configuración de la página principal ---------- */
  ruta('GET', '/admin/landing', (_, { c }) => {
    exigirAdmin(c);
    return { automaticos:destacadosAutomaticos(), borrador:!!bd._landingBorrador, secciones: bd.secciones_landing.slice().sort(ordenLanding('orden_seccion_landing', 'id_seccion_landing')).map(filaSeccion),
      destacados: destacadosAutomaticos().filas,
      recomendaciones: bd.recomendaciones_landing.slice().sort(ordenLanding('orden_recomendacion_landing', 'id_recomendacion_landing')).map(filaRecomendacion),
      productos: bd.productos.filter((p) => p.estado_producto && emprendimientoActivo(negocio(p.id_negocio)))
        .sort((a, b) => negocio(a.id_negocio).nombre_negocio.localeCompare(negocio(b.id_negocio).nombre_negocio) || a.nombre_producto.localeCompare(b.nombre_producto))
        .map((p) => ({ id_producto: p.id_producto, nombre_producto: p.nombre_producto, nombre_negocio: negocio(p.id_negocio).nombre_negocio, disponible: bd.publicaciones.some((x) => x.id_producto === p.id_producto && disponible(x)) })),
      fotos_incluidas: ['agua', 'almuerzo', 'batidos', 'bowl', 'brownies', 'donas', 'empanadas', 'ensalada', 'galletas', 'jugo', 'mesa', 'parrilla', 'postre-vaso', 'tostada'].map((f) => `assets/fotos/${f}.jpg`) };
  });
  const textoL = (d, k, largo, oblig = false) => {
    const v = txt(d[k]);
    if (oblig && !v) regla('Completa los campos obligatorios.');
    if (v.length > largo) regla(`El campo es demasiado largo (máximo ${largo} caracteres).`);
    return v || null;
  };
  const entero = (d, k, def = 0) => { const v = d[k] === undefined || d[k] === '' ? def : Number(d[k]); if (isNaN(v)) regla('El orden debe ser un número.'); return Math.max(0, Math.trunc(v)); };
  ruta('PUT', '/admin/landing/secciones/:id', ({ id }, { c, d }) => {
    exigirAdmin(c);
    const s = uno('secciones_landing', 'id_seccion_landing', Number(id)) || noExiste('Sección no encontrada.');
    const antes = filaSeccion(s);
    const enlace = textoL(d, 'enlace_boton', 250);
    if (enlace && enlace.toLowerCase().startsWith('javascript')) regla('Enlace no permitido.');
    Object.assign(s, { etiqueta_seccion_landing: textoL(d, 'etiqueta', 80), titulo_seccion_landing: textoL(d, 'titulo', 150, true), subtitulo_seccion_landing: textoL(d, 'subtitulo', 500),
      texto_boton_seccion_landing: textoL(d, 'texto_boton', 60), enlace_boton_seccion_landing: enlace, imagen_seccion_landing: d.imagen ? String(d.imagen) : null,
      imagen_secundaria_seccion_landing: d.imagen_secundaria ? String(d.imagen_secundaria) : null, orden_seccion_landing: entero(d, 'orden', s.orden_seccion_landing),
      visible_seccion_landing: bool(d.visible, s.visible_seccion_landing), id_usuario_actualiza: c.id, fecha_actualizacion_seccion_landing: ahora() });
    if(s.clave_seccion_landing==='destacados')s._titulo_destacados=s.titulo_seccion_landing;
    auditar(c.id, 'ACTUALIZAR', 'secciones_landing', { id: s.id_seccion_landing }, { titulo: antes.titulo }, { titulo: s.titulo_seccion_landing }, `Sección '${antes.clave}' de la página principal modificada`);
    return { mensaje: 'Cambios guardados en borrador. Publica para aplicarlos.' };
  });
  function datosDestacado(d) {
    if (!productoLandingValido(d.id_producto)) regla('Elige un producto activo de un emprendimiento aprobado.');
    const ini = d.fecha_inicio ? new Date(d.fecha_inicio).toISOString() : null, fin = d.fecha_fin ? new Date(d.fecha_fin).toISOString() : null;
    if (ini && fin && ms(fin) <= ms(ini)) regla('La fecha de fin debe ser posterior a la de inicio.');
    return { id_producto: Number(d.id_producto), titulo_destacado_landing: textoL(d, 'titulo', 120), etiqueta_destacado_landing: textoL(d, 'etiqueta', 40),
      descripcion_destacado_landing: textoL(d, 'descripcion', 250), imagen_destacado_landing: d.imagen ? String(d.imagen) : null, orden_destacado_landing: entero(d, 'orden'),
      visible_destacado_landing: bool(d.visible, true), fecha_inicio_destacado_landing: ini, fecha_fin_destacado_landing: fin };
  }
  ruta('PUT','/admin/landing/config-destacados',(_, {c,d})=>{
    exigirAdmin(c);const dias=Number(d.dias),cantidad=Number(d.cantidad),titulo=txt(d.titulo);
    if(!Number.isSafeInteger(dias)||dias<1||!Number.isSafeInteger(cantidad)||cantidad<1||!titulo||titulo.length>150)regla('Indica días y cantidad enteros mayores que cero, y un título.');
    const sec=bd.secciones_landing.find(x=>x.clave_seccion_landing==='destacados');if(!sec)noExiste('Sección no encontrada.');
    sec._dias_destacados=dias;sec._cantidad_destacados=cantidad;sec._titulo_destacados=titulo;sec.visible_seccion_landing=Boolean(d.visible);
    return {mensaje:'Configuración guardada en borrador. Publica los cambios para aplicarlos.'};
  });
  ruta('POST', '/admin/landing/destacados', (_, { c, d }) => {
    exigirAdmin(c); regla('Los destacados se calculan automáticamente por ventas.');
    const v = datosDestacado(d);
    if (bd.destacados_landing.some((x) => x.id_producto === v.id_producto)) regla('Ese producto ya está destacado.');
    const fila = { id_destacado_landing: nuevoId('destacados_landing', 'id_destacado_landing'), ...v, id_usuario_registra: c.id, fecha_creacion_destacado_landing: ahora(), fecha_actualizacion_destacado_landing: ahora() };
    bd.destacados_landing.push(fila);
    auditar(c.id, 'INSERTAR', 'destacados_landing', { id: fila.id_destacado_landing }, null, { id_producto: v.id_producto }, 'Plato destacado agregado a la página principal');
    return { mensaje: 'Plato destacado agregado.', id: fila.id_destacado_landing };
  });
  ruta('PUT', '/admin/landing/destacados/:id', ({ id }, { c, d }) => {
    exigirAdmin(c); regla('Los destacados se calculan automáticamente por ventas.');
    const x = uno('destacados_landing', 'id_destacado_landing', Number(id)) || noExiste('Destacado no encontrado.');
    const antes = { id_producto: x.id_producto, visible: x.visible_destacado_landing };
    if (Object.keys(d).every((k) => ['visible', 'orden'].includes(k))) {
      x.visible_destacado_landing = bool(d.visible, x.visible_destacado_landing); x.orden_destacado_landing = entero(d, 'orden', x.orden_destacado_landing);
    } else {
      const v = datosDestacado(d);
      if (v.id_producto !== x.id_producto && bd.destacados_landing.some((y) => y.id_producto === v.id_producto)) regla('Ese producto ya está destacado.');
      Object.assign(x, v);
    }
    x.fecha_actualizacion_destacado_landing = ahora();
    auditar(c.id, 'ACTUALIZAR', 'destacados_landing', { id: x.id_destacado_landing }, antes, clon(d), 'Plato destacado modificado');
    return { mensaje: 'Plato destacado actualizado.' };
  });
  ruta('DELETE', '/admin/landing/destacados/:id', ({ id }, { c }) => {
    exigirAdmin(c); regla('Los destacados se calculan automáticamente por ventas.');
    const x = uno('destacados_landing', 'id_destacado_landing', Number(id)) || noExiste('Destacado no encontrado.');
    bd.destacados_landing = bd.destacados_landing.filter((y) => y !== x);
    auditar(c.id, 'ELIMINAR', 'destacados_landing', { id: x.id_destacado_landing }, { id_producto: x.id_producto }, null, 'Plato destacado quitado de la página principal');
    return { mensaje: 'Plato quitado de la página principal.' };
  });
  function datosRecomendacion(d) {
    let prod = d.id_producto || null;
    if (prod !== null) { if (!producto(Number(prod))) regla('Producto no válido.'); prod = Number(prod); }
    return { titulo_recomendacion_landing: textoL(d, 'titulo', 120, true), texto_recomendacion_landing: textoL(d, 'texto', 400, true), autor_recomendacion_landing: textoL(d, 'autor', 100),
      icono_recomendacion_landing: textoL(d, 'icono', 8), id_producto: prod, orden_recomendacion_landing: entero(d, 'orden'), visible_recomendacion_landing: bool(d.visible, true) };
  }
  ruta('POST', '/admin/landing/recomendaciones', (_, { c, d }) => {
    exigirAdmin(c);
    const fila = { id_recomendacion_landing: nuevoId('recomendaciones_landing', 'id_recomendacion_landing'), ...datosRecomendacion(d), id_usuario_registra: c.id,
      fecha_creacion_recomendacion_landing: ahora(), fecha_actualizacion_recomendacion_landing: ahora() };
    bd.recomendaciones_landing.push(fila);
    auditar(c.id, 'INSERTAR', 'recomendaciones_landing', { id: fila.id_recomendacion_landing }, null, { titulo: fila.titulo_recomendacion_landing }, 'Recomendación agregada a la página principal');
    return { mensaje: 'Recomendación agregada.', id: fila.id_recomendacion_landing };
  });
  ruta('PUT', '/admin/landing/recomendaciones/:id', ({ id }, { c, d }) => {
    exigirAdmin(c);
    const r = uno('recomendaciones_landing', 'id_recomendacion_landing', Number(id)) || noExiste('Recomendación no encontrada.');
    const antes = { titulo: r.titulo_recomendacion_landing };
    if (Object.keys(d).every((k) => ['visible', 'orden'].includes(k))) {
      r.visible_recomendacion_landing = bool(d.visible, r.visible_recomendacion_landing); r.orden_recomendacion_landing = entero(d, 'orden', r.orden_recomendacion_landing);
    } else Object.assign(r, datosRecomendacion(d));
    r.fecha_actualizacion_recomendacion_landing = ahora();
    auditar(c.id, 'ACTUALIZAR', 'recomendaciones_landing', { id: r.id_recomendacion_landing }, antes, clon(d), 'Recomendación modificada');
    return { mensaje: 'Recomendación actualizada.' };
  });
  ruta('DELETE', '/admin/landing/recomendaciones/:id', ({ id }, { c }) => {
    exigirAdmin(c);
    const r = uno('recomendaciones_landing', 'id_recomendacion_landing', Number(id)) || noExiste('Recomendación no encontrada.');
    bd.recomendaciones_landing = bd.recomendaciones_landing.filter((x) => x !== r);
    auditar(c.id, 'ELIMINAR', 'recomendaciones_landing', { id: r.id_recomendacion_landing }, { titulo: r.titulo_recomendacion_landing }, null, 'Recomendación eliminada');
    return { mensaje: 'Recomendación eliminada.' };
  });
  ruta('POST', '/admin/landing/imagen', async (_, { c, d }) => {
    exigirAdmin(c);
    if (!(d.imagen instanceof File)) regla('Elige una imagen.');
    const url = await leerImagen(d.imagen);
    return { ruta: url, url, mensaje: 'Imagen subida (se guarda en este navegador).' };
  });

  /* ================================================================ despacho ================================================================ */
  ruta('POST','/comprador/favoritos',(_, {c,d})=>{
    exigir(c);
    const id=Number(d.id),lista=new Set(bd._favoritos[c.id]||[]);
    if(lista.has(id))lista.delete(id);else if(publicacion(id))lista.add(id);
    bd._favoritos[c.id]=[...lista];return {favoritos:[...lista]};
  });
  ruta('GET','/auth/avisos',(_, {c})=>{
    exigir(c);
    return bd.notificaciones.filter(n=>n.id_usuario===c.id&&n.estado_notificacion).sort((a,b)=>b.id_notificacion-a.id_notificacion).map(n=>{
      const p=n.id_pedido&&uno('pedidos','id_pedido',n.id_pedido);
      const venta=p&&negocioDePub(publicacion(p.id_publicacion)).id_usuario===c.id;
      const pedido=p&&(venta||p.id_usuario===c.id)?filaPedido(p):null;
      return {id:n.id_notificacion,leida:!!n.fecha_lectura_notificacion,fecha:n.fecha_creacion_notificacion,
        titulo:n.titulo_notificacion,mensaje:n.mensaje_notificacion,venta:!!venta,pedido,
        solicitud:n.id_solicitud_negocio,pub:n.id_publicacion};
    });
  });
  ruta('POST','/comprador/casos',(_, {c,d})=>{
    exigir(c);const pu=publicacion(Number(d.id)),motivo=txt(d.motivo).slice(0,500);
    if(!pu||!motivo)regla('Escribe el motivo del reporte.');
    const id=bd._casos.length+1;
    bd._casos.push({id,fecha:ahora(),usuario:c.id,autor:nombreCompleto(c.u),pub:pu.id_publicacion,titulo:pu.titulo_publicacion,negocio:negocioDePub(pu).nombre_negocio,motivo});
    auditar(c.id,'INSERTAR','reportes',{id},null,null,'Reporte de publicación');
    for(const u of bd.usuarios)if(rolesDe(u.id_usuario).includes('Administrador'))notificar(u.id_usuario,'Reporte de publicación #'+id,pu.titulo_publicacion);
    return {mensaje:'Reporte enviado.'};
  });
  ruta('GET','/admin/casos',(_,{c})=>{exigirAdmin(c);return bd._casos.slice().reverse().map(x=>{const pu=publicacion(x.pub),pr=producto(pu.id_producto);return {...x,producto:pr.nombre_producto,categoria:categoria(pr.id_categoria).nombre_categoria,id_categoria:pr.id_categoria,id_negocio:pr.id_negocio};});});
  ruta('POST','/admin/casos',(_,{c,d})=>{
    exigirAdmin(c);
    const caso=bd._casos.find(x=>x.id===Number(d.caso));
    const pu=publicacion(Number(caso?.pub||d.pub)),texto=txt(d.texto).slice(0,500);
    if(!pu||!texto||caso?.resuelto)regla('Comprueba la publicación y la respuesta.');
    if(d.avisar||!caso)notificar(negocioDePub(pu).id_usuario,'Observación de administración',pu.titulo_publicacion+' · '+texto,{id_publicacion:pu.id_publicacion});
    if(caso){caso.resuelto=texto;notificar(caso.usuario,'Respuesta a tu reporte #'+caso.id,caso.titulo+' · '+texto);}
    auditar(c.id,'ACTUALIZAR','reportes',{id_publicacion:pu.id_publicacion},null,null,caso?'Reporte resuelto #'+caso.id:'Observación al vendedor');
    return {mensaje:caso?'Reporte resuelto.':'Observación enviada.'};
  });

  ruta('POST','/admin/landing/publicar',(_, {c})=>{exigirAdmin(c);if(!bd._landingBorrador)return {mensaje:'No hay cambios pendientes.'};for(const k of ['secciones_landing','destacados_landing','recomendaciones_landing'])bd[k]=clon(bd._landingBorrador[k]);delete bd._landingBorrador;return {mensaje:'Página principal publicada.'};});
  ruta('POST','/admin/landing/descartar',(_, {c})=>{exigirAdmin(c);delete bd._landingBorrador;return {mensaje:'Cambios descartados.'};});
  async function manejar(rutaCompleta, { metodo = 'GET', datos, formulario } = {}) {
    cargar();
    for (const u of bd.usuarios) if(u._hasta && Date.now()>=u._hasta) {
      u.estado_usuario=true;delete u._hasta;auditar(null,'REACTIVAR','usuarios',{id_usuario:u.id_usuario},null,null,'Finalizó la suspensión','base_datos');guardar();
    }
    expirarVencidos();
    const [camino, busqueda = ''] = rutaCompleta.split('?');
    const q = new URLSearchParams(busqueda);
    const d = await cuerpo(datos, formulario);
    for (const [m, re, fn] of R) {
      if (m !== metodo) continue;
      const coincide = camino.match(re);
      if (!coincide) continue;
      const params = coincide.groups || {};
      for (const k of Object.keys(params)) params[k] = decodeURIComponent(params[k]);
      let original=null;
      const vistaBorrador=camino.startsWith('/publico/landing')&&q.get('vista')==='previa'&&contexto()?.admin;
      const editable=(camino.startsWith('/admin/landing')&&!/\/(publicar|descartar|imagen)\/?$/.test(camino))||vistaBorrador;
      if(editable){
        exigirAdmin(contexto());
        const claves=['secciones_landing','destacados_landing','recomendaciones_landing'];
        if(metodo!=='GET'&&!bd._landingBorrador)bd._landingBorrador=Object.fromEntries(claves.map(k=>[k,clon(bd[k])]));
        if(bd._landingBorrador){original=Object.fromEntries(claves.map(k=>[k,bd[k]]));for(const k of claves)bd[k]=bd._landingBorrador[k];}
      }
      try {
        const r = await fn(params, { q, d, c: contexto() });
        if(original){for(const k of Object.keys(original)){bd._landingBorrador[k]=bd[k];bd[k]=original[k];}original=null;}
        if (metodo !== 'GET' || rutaCompleta.startsWith('/auth/acceso')) guardar();
        return clon(r instanceof Blob ? null : r) ?? r;
      } catch (e) {
        if(original)for(const k of Object.keys(original))bd[k]=original[k];
        if (e instanceof ErrorApi) throw e;
        console.error(e);
        throw new ErrorApi(500, 'Error interno del modo sin servidor: ' + e.message);
      }
    }
    throw new ErrorApi(404, 'Ruta no disponible sin servidor.');
  }

  return { manejar, restablecer, activo: () => true };
})();

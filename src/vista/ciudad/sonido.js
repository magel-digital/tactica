// Sonido de la ciudad con Web Audio: efectos sintetizados (una sola vez, como AudioBuffer) y música de fondo con fundidos.
// Para quién: quien juega. Módulo: Conquista · ciudad (sonido, parte del navegador). Nada de esto se carga en las partidas sin pantalla (pruebas, máquina contra máquina).
// Reglas: el audio no empieza hasta el primer toque; se pausa con la pestaña oculta; nunca lanza una excepción hacia el juego; sin Web Audio no hace nada.
import {
  CATALOGO, crearLimitador, pistaDeMusica, cargarAjustes, guardarAjustes, normalizarAjustes, siguienteModo, nombreDeModo,
  gananciaDeSonido, gananciaDeMusica, sonidoDeSuceso, sonidosDePulso, sonidoDeError, FUNDIDO_MUSICA_S,
  PISTA_COMBATE, FUNDIDO_COMBATE_S, SOLAPE_BUCLE_S, pistaSegunEstado, tocaEmpalmar, curvaDeFundido, esAtaqueAlJugador,
} from './sonido-puro.js';
import { generarMuestras, FRECUENCIA, SONIDOS_SINTETICOS } from './sonido-sintesis.js';
import { MUSICA_DISPONIBLE, archivoDeMusica } from './musica-datos.js';

const seguro = (f) => (...a) => { try { return f(...a); } catch (e) { try { (window.__sonido ??= {}).ultimoError = String(e?.message ?? e); } catch { /* nada */ } return undefined; } };

export function crearSonido({ almacen = null } = {}) {
  const Contexto = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
  let ajustes = cargarAjustes(almacen);
  let ctx = null, maestro = null, bus = null, desbloqueado = false, oculto = false, enPausa = false, visiblePantalla = true;
  const buffers = new Map();
  const limitador = crearLimitador();
  const m = { lanzados: 0, porNombre: {}, rechazados: 0 };
  let musica = null; // musica = { id, ganancia, medios:[{el,g,fuente}×2], activo, ... }
  const noDisponibles = new Set();

  const ahora = () => performance.now();
  const estadoMusica = () => ({ pista: musica?.id ?? null, base: pistaBase, enCombate: musica?.id === PISTA_COMBATE, cargando, empalmes: musica?.empalmes ?? 0, activo: musica?.activo ?? null, tiempos: musica ? musica.medios.map((m) => +m.el.currentTime.toFixed(2)) : null, gananciasEl: musica ? musica.medios.map((m) => +m.g.gain.value.toFixed(2)) : null, mp3Pedidos: [...pedidas], sinArchivo: [...noDisponibles], hace_ataque_s: ultimoAtaque == null ? null : Math.round((ahora() - ultimoAtaque) / 100) / 10 });
  const exponer = () => { try { window.__sonido = { ...(window.__sonido ?? {}), lanzados: m.lanzados, porNombre: m.porNombre, rechazados: m.rechazados, estado: ctx?.state ?? 'sin-contexto', desbloqueado, ajustes: { ...ajustes }, musica: musica?.id ?? null, pista: musica?.id ?? null, musicaEstado: estadoMusica(), leerMusica: estadoMusica, buffers: buffers.size, simularAtaque: ataqueRecibido, saltarAlFinal: () => { const c = musica?.medios[musica.activo].el; if (c) c.currentTime = Math.max(0, c.duration - 2.2); }, musicaPara: (e, J) => api.musicaPara(e, J) }; } catch { /* nada */ } };

  // --- contexto y desbloqueo (primer toque) ---
  function crearContexto() {
    if (ctx || !Contexto) return;
    ctx = new Contexto({ latencyHint: 'interactive' });
    maestro = ctx.createGain(); maestro.gain.value = gananciaDeSonido(ajustes); maestro.connect(ctx.destination);
    bus = ctx.createGain(); bus.gain.value = gananciaDeMusica(ajustes, enPausa); bus.connect(ctx.destination);
    setTimeout(prepararBuffers, 300);
  }
  const desbloquear = seguro(() => {
    if (!Contexto || desbloqueado) return;
    crearContexto();
    const listo = () => { desbloqueado = ctx.state === 'running'; if (desbloqueado) { quitarOyentes(); aplicarMusica(); if (!temporizador) temporizador = setInterval(latidoMusica, 250); } exponer(); };
    const p = ctx.resume(); if (p?.then) p.then(listo, listo); else listo();
  });
  const EVENTOS_TOQUE = ['pointerdown', 'touchend', 'keydown'];
  const quitarOyentes = () => { for (const e of EVENTOS_TOQUE) document.removeEventListener(e, desbloquear, true); };
  if (Contexto && typeof document !== 'undefined') for (const e of EVENTOS_TOQUE) document.addEventListener(e, desbloquear, true);

  // --- efectos: cada uno se calcula una vez (en ratos libres tras el desbloqueo) y se reutiliza ---
  const buffer = seguro((nombre) => {
    if (buffers.has(nombre)) return buffers.get(nombre);
    const mu = generarMuestras(nombre); if (!mu) return null;
    const b = ctx.createBuffer(1, mu.length, FRECUENCIA); b.getChannelData(0).set(mu);
    buffers.set(nombre, b); return b;
  });
  function prepararBuffers() {
    const pend = SONIDOS_SINTETICOS.filter((n) => !buffers.has(n));
    if (!pend.length || !ctx) return;
    buffer(pend[0]); exponer();
    setTimeout(prepararBuffers, 60); // uno por vez para no hacer un parón
  }
  const reproducir = seguro((nombre, { variacion = 0.05 } = {}) => {
    if (!desbloqueado || oculto || !ctx || ctx.state !== 'running' || !CATALOGO[nombre]) return false;
    if (ajustes.modo === 'apagado') return false;
    if (!limitador.intentar(nombre, ahora(), ajustes.modo)) { m.rechazados += 1; return false; }
    const b = buffer(nombre); if (!b) return false;
    const fuente = ctx.createBufferSource(), g = ctx.createGain();
    fuente.buffer = b; fuente.playbackRate.value = 1 + (Math.random() * 2 - 1) * variacion; // variación ligera de tono
    g.gain.value = CATALOGO[nombre].vol;
    fuente.connect(g); g.connect(maestro);
    fuente.onended = () => { try { fuente.disconnect(); g.disconnect(); } catch { /* nada */ } };
    fuente.start();
    m.lanzados += 1; m.porNombre[nombre] = (m.porNombre[nombre] ?? 0) + 1; exponer();
    return true;
  });

  // --- música ---
  // Cada pista son dos <audio> alternados con el mismo mp3: el segundo empieza SOLAPE_BUCLE_S antes del final del primero y se funden (bucle sin hueco).
  // El mp3 se baja entero una sola vez (fetch → blob, 420 KB: así el service worker lo guarda en caché y no hay peticiones por rangos) y solo cuando esa pista toca.
  // Nada se decodifica a memoria: lo reproduce el propio <audio>. Música silenciada o a volumen 0: no se pide ningún mp3.
  let pistaBase = null, ultimoAtaque = null, solicitud = 0, temporizador = null, cargando = null;
  const descargas = new Map(); // id -> promesa del URL de objeto
  const pedidas = []; // ids cuyo mp3 se ha pedido a la red (para comprobar que solo se baja lo que toca)
  const CURVA_SUBE = curvaDeFundido(32, true), CURVA_BAJA = curvaDeFundido(32, false);
  const fundirCurva = (g, curva, seg) => { try { const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueCurveAtTime(curva, t, seg); } catch { /* nada */ } };
  const fijar = (g, v) => { try { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.value = v; } catch { /* nada */ } };
  function bajar(id) {
    if (!descargas.has(id)) {
      pedidas.push(id);
      descargas.set(id, fetch(archivoDeMusica(id)).then((r) => { if (!r.ok) throw new Error(`música ${id}: ${r.status}`); return r.blob(); }).then((b) => URL.createObjectURL(b)));
      descargas.get(id).catch(() => { descargas.delete(id); noDisponibles.add(id); });
    }
    return descargas.get(id);
  }
  function podarDescargas(mantener) { for (const [id, pr] of [...descargas]) if (!mantener.includes(id)) { descargas.delete(id); pr.then((u) => URL.revokeObjectURL(u), () => {}); } }
  function crearPista(id, url) {
    const ganancia = ctx.createGain(); ganancia.gain.value = 0; ganancia.connect(bus);
    const medios = [0, 1].map(() => {
      const el = new Audio(); el.loop = false; el.preload = 'auto'; el.src = url;
      const g = ctx.createGain(); g.gain.value = 0;
      const fuente = ctx.createMediaElementSource(el); fuente.connect(g); g.connect(ganancia);
      return { el, g, fuente };
    });
    const p = { id, ganancia, medios, activo: 0, empalmando: false, muerta: false, empalmes: 0 };
    for (const m of medios) m.el.addEventListener('ended', () => { if (!p.muerta && p.medios[p.activo] === m) { try { m.el.currentTime = 0; m.el.play().catch?.(() => {}); } catch { /* nada */ } } }); // red de seguridad: si el empalme no llegó a tiempo, el bucle sigue
    medios[0].el.addEventListener('error', () => { noDisponibles.add(id); if (musica === p) { soltar(p, 0.3); musica = null; exponer(); } });
    return p;
  }
  function soltar(p, seg = FUNDIDO_MUSICA_S) {
    if (!p || p.muerta) return; p.muerta = true;
    fundirCurva(p.ganancia, curvaDeFundido(32, false).map((v) => v * (p.ganancia.gain.value || 0)), Math.max(0.05, seg));
    setTimeout(() => { try { for (const m of p.medios) { m.el.pause(); m.el.removeAttribute('src'); m.el.load(); m.fuente.disconnect(); m.g.disconnect(); } p.ganancia.disconnect(); } catch { /* nada */ } }, seg * 1000 + 200);
  }
  function empalmar() {
    const p = musica; if (!p || p.muerta || p.empalmando || oculto) return;
    const cur = p.medios[p.activo];
    if (cur.el.paused || !tocaEmpalmar(cur.el.currentTime, cur.el.duration)) return;
    const sig = p.medios[1 - p.activo];
    p.empalmando = true; p.empalmes += 1;
    try { sig.el.currentTime = 0; } catch { /* nada */ }
    const r = sig.el.play(); if (r?.catch) r.catch(() => {});
    fundirCurva(sig.g, CURVA_SUBE, SOLAPE_BUCLE_S); fundirCurva(cur.g, CURVA_BAJA, SOLAPE_BUCLE_S);
    p.activo = 1 - p.activo;
    setTimeout(() => { try { cur.el.pause(); cur.el.currentTime = 0; fijar(cur.g, 0); } catch { /* nada */ } p.empalmando = false; }, SOLAPE_BUCLE_S * 1000 + 150);
  }
  const cambiarMusica = seguro((id) => {
    if (!desbloqueado || !ctx) return;
    if (id && (!MUSICA_DISPONIBLE.includes(id) || noDisponibles.has(id))) id = null; // nunca se pide un archivo que no existe
    if (!id && !musica) { solicitud += 1; return; }
    if ((musica?.id ?? null) === id) return;
    const vieja = musica, mio = ++solicitud;
    const seg = id === PISTA_COMBATE || vieja?.id === PISTA_COMBATE ? FUNDIDO_COMBATE_S : FUNDIDO_MUSICA_S;
    if (!id) { soltar(vieja, 0.6); musica = null; podarDescargas([]); exponer(); return; }
    cargando = id; exponer();
    bajar(id).then((url) => {
      if (mio !== solicitud || !desbloqueado) return; // mientras bajaba cambió la decisión
      cargando = null;
      const p = crearPista(id, url);
      const r = p.medios[0].el.play(); if (r?.catch) r.catch(() => { noDisponibles.add(id); });
      fijar(p.medios[0].g, 1); fundirCurva(p.ganancia, CURVA_SUBE, seg);
      if (vieja) soltar(vieja, seg);
      musica = p; podarDescargas([id, PISTA_COMBATE, pistaBase]); exponer();
    }).catch(() => { cargando = null; if (mio === solicitud) { noDisponibles.add(id); aplicarMusica(); } exponer(); });
  });
  const decidirPista = () => pistaSegunEstado({ base: pistaBase, ahora: ahora(), ultimoAtaque, disponibles: MUSICA_DISPONIBLE, ajustes });
  const aplicarMusica = () => cambiarMusica(visiblePantalla && !oculto ? decidirPista() : null);
  const latidoMusica = seguro(() => { empalmar(); aplicarMusica(); }); // cada 250 ms: bucle y regreso a la pista normal tras el plazo de combate
  const ataqueRecibido = seguro(() => { ultimoAtaque = ahora(); aplicarMusica(); exponer(); });
  const aplicarVolumenes = seguro(() => {
    if (!ctx) return;
    maestro.gain.setTargetAtTime(gananciaDeSonido(ajustes), ctx.currentTime, 0.05);
    bus.gain.setTargetAtTime(gananciaDeMusica(ajustes, enPausa), ctx.currentTime, enPausa ? 0.4 : 0.15);
    aplicarMusica(); // silenciada o a 0: se suelta la pista y no se descarga nada; al volver a sonar, se baja la que toca
  });

  // --- pestaña en segundo plano ---
  const alVisibilidad = seguro(() => {
    oculto = document.hidden;
    if (!ctx) return;
    if (oculto) { ctx.suspend?.(); for (const m of musica?.medios ?? []) m.el.pause(); }
    else if (desbloqueado) { ctx.resume?.(); if (musica) musica.medios[musica.activo].el.play?.().catch?.(() => {}); }
    setTimeout(exponer, 150);
  });
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', alVisibilidad);

  // --- ajustes en el menú ☰ ---
  const htmlAjustes = () => {
    const fila = 'display:flex;align-items:center;gap:.6rem;font-size:.85rem;margin:.1rem 0';
    return `<div class="ci-sonido" style="display:flex;flex-direction:column;gap:.35rem;margin:.2rem 0">
      <button type="button" class="ci-btn ci-btn--sec" data-son="modo">Sonido: <b data-son-t="modo">${nombreDeModo(ajustes.modo)}</b></button>
      <label style="${fila}"><span style="min-width:6.5rem">Volumen sonido</span><input type="range" min="0" max="100" step="5" value="${ajustes.vSonido}" data-son="vs" aria-label="Volumen del sonido" style="flex:1"><b data-son-t="vs" style="min-width:2.6rem;text-align:right">${ajustes.vSonido} %</b></label>
      <button type="button" class="ci-btn ci-btn--sec" data-son="musica">Música: <b data-son-t="musica">${ajustes.musicaOn ? 'sí' : 'silenciada'}</b></button>
      <label style="${fila}"><span style="min-width:6.5rem">Volumen música</span><input type="range" min="0" max="100" step="5" value="${ajustes.vMusica}" data-son="vm" aria-label="Volumen de la música" style="flex:1"><b data-son-t="vm" style="min-width:2.6rem;text-align:right">${ajustes.vMusica} %</b></label></div>`;
  };
  const pintarAjuste = (clave, texto) => { for (const e of document.querySelectorAll(`[data-son-t="${clave}"]`)) e.textContent = texto; };
  const cambiar = (nuevos) => { ajustes = normalizarAjustes({ ...ajustes, ...nuevos }); guardarAjustes(almacen, ajustes); aplicarVolumenes(); exponer(); };
  const alClicAjuste = seguro((ev) => {
    const b = ev.target.closest?.('button[data-son]'); if (!b) return;
    if (b.dataset.son === 'modo') { cambiar({ modo: siguienteModo(ajustes.modo) }); pintarAjuste('modo', nombreDeModo(ajustes.modo)); if (ajustes.modo !== 'apagado') reproducir('clic'); }
    else if (b.dataset.son === 'musica') { cambiar({ musicaOn: !ajustes.musicaOn }); pintarAjuste('musica', ajustes.musicaOn ? 'sí' : 'silenciada'); }
  });
  const alMoverAjuste = seguro((ev) => {
    const i = ev.target; if (!i?.matches?.('input[data-son]')) return;
    if (i.dataset.son === 'vs') { cambiar({ vSonido: Number(i.value) }); pintarAjuste('vs', `${ajustes.vSonido} %`); }
    else if (i.dataset.son === 'vm') { cambiar({ vMusica: Number(i.value) }); pintarAjuste('vm', `${ajustes.vMusica} %`); }
  });
  const alSoltarVolumen = seguro((ev) => { if (ev.target?.matches?.('input[data-son="vs"]')) reproducir('obraLista'); }); // una muestra al soltar el deslizador
  if (typeof document !== 'undefined') { document.addEventListener('click', alClicAjuste); document.addEventListener('input', alMoverAjuste); document.addEventListener('change', alSoltarVolumen); }

  // --- clic de interfaz: un solo oyente delegado en la raíz de la pantalla ---
  const enlazar = (raiz) => raiz?.addEventListener('click', seguro((ev) => { if (ev.target.closest?.('button, [data-acc]') && !ev.target.closest('[data-son]')) reproducir('clic'); }), true);

  const api = {
    enlazar, htmlAjustes, reproducir,
    // Sucesos de una orden (o de un pulso suelto): un sonido por suceso, filtrado por visible(f,c).
    suceso: seguro((s, estado, J, visible = () => true) => { if (s.fila != null && s.bando !== J && !visible(s.fila, s.columna)) return; if (esAtaqueAlJugador(s, estado, J)) ataqueRecibido(); reproducir(sonidoDeSuceso(s, estado, J)); }),
    sucesos: seguro((lista, estado, J, visible) => { for (const s of lista ?? []) api.suceso(s, estado, J, visible); }),
    pulso: seguro((r, estado, J, antes, visible) => { for (const n of sonidosDePulso(r, estado, J, antes, visible)) { if (n === 'aviso') ataqueRecibido(); reproducir(n); } }),
    error: seguro((mensaje) => reproducir(sonidoDeError(mensaje))),
    musicaPara: seguro((estado, J) => { pistaBase = estado ? pistaDeMusica(estado, J, MUSICA_DISPONIBLE) : null; aplicarMusica(); exponer(); }),
    ataqueRecibido,
    // El latido avisa de si la partida está en pausa y si la pantalla de la ciudad se ve; solo se hace algo si cambia.
    marcha: (pausa, visible) => { if (pausa !== enPausa) { enPausa = pausa; aplicarVolumenes(); } if (visible !== visiblePantalla) { visiblePantalla = visible; aplicarMusica(); } },
    ajustes: () => ({ ...ajustes }),
  };
  exponer();
  return api;
}

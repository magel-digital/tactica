// Interfaz de Conquista: barra de recursos, menús junto a la unidad o el edificio, minimapa, siguiente unidad, terminar turno con aviso,
// resumen de turno, turno de la máquina animado, pantalla final y guardado. Para quién: quien juega (móvil vertical primero).
// Módulo: Conquista (pantalla). Las reglas viven en src/conquista/; aquí solo se decide qué se enseña y qué orden se da con cada toque.
// Flujo: tocar una unidad la elige y marca en azul adónde llega y en rojo a quién puede atacar; tocar una casilla azul la mueve; el menú de
// al lado ofrece lo demás (construir, ayudar, esperar). Tocar un edificio propio abre su menú (reclutar, avanzar de edad, seguir reclutando).

import * as R from '../../conquista/index.js';
import { crearMapaVista, crearMinimapa } from './mapa-vista.js';
import { iconoRecurso, spriteEdificio, spriteAldeano, COLOR_BANDO } from './arte-conquista.js';
import { elegirPosicion, puntaDelMenu } from '../colocacion.js';

const { UNIDADES, EDIFICIOS, PRODUCCION, ORDEN_CONSTRUIBLES, TROPA_POR_EDAD, AVANCE_EDAD, TURNO_LIMITE, CIVILIZACIONES } = R;

// ---------------------------------------------------------------
// Utilidades de DOM
// ---------------------------------------------------------------
function el(tag, clase, hijos = [], attrs = {}) {
  const n = document.createElement(tag);
  if (clase) n.className = clase;
  for (const [k, v] of Object.entries(attrs)) { if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? '' : v); }
  for (const h of [].concat(hijos)) if (h !== null && h !== undefined && h !== false) n.append(h.nodeType ? h : document.createTextNode(String(h)));
  return n;
}
const urlsIconos = new Map();
function icono(tipo, clase = 'cq-ico') {
  if (!urlsIconos.has(tipo)) urlsIconos.set(tipo, iconoRecurso(tipo).toDataURL());
  return el('img', clase, [], { src: urlsIconos.get(tipo), alt: '', width: 12, height: 12 });
}
const imgSprite = (lienzo, tam = 28) => el('img', 'cq-sprite', [], { src: lienzo.toDataURL(), alt: '', width: tam, height: tam });
// Coste como «30 [icono] 10 [icono]».
function costeNodos(coste) {
  const nodos = Object.entries(coste).map(([r, n]) => el('span', 'cq-coste', [String(n), icono(r)], { 'aria-label': `${n} de ${r}` }));
  return nodos.length ? nodos : [el('span', 'cq-coste', ['gratis'])];
}
const nombreU = (u) => UNIDADES[u.tipo].nombre;
const nombreE = (e) => EDIFICIOS[e.tipo].nombre;

// ---------------------------------------------------------------
// La interfaz
// ---------------------------------------------------------------
export function crearInterfaz(raiz, { almacen = null, velocidad = 1, reducirMovimiento = false, alSalir = () => {} } = {}) {
  // ---- Esqueleto de la pantalla ----
  const cont = el('div', 'cq', [], { id: 'cq', 'data-fase': 'portada', hidden: true });
  const escenario = el('div', 'cq-escenario');
  const barra = el('header', 'cq-barra');
  const chips = {};
  const filaRec = el('div', 'cq-recursos');
  for (const r of ['comida', 'madera', 'piedra', 'poblacion']) {
    const num = el('strong', 'cq-num', ['0']), mas = el('small', 'cq-mas', ['']);
    chips[r] = { num, mas, caja: el('div', `cq-chip cq-chip--${r}`, [icono(r, 'cq-ico cq-ico--grande'), num, mas]) };
    filaRec.append(chips[r].caja);
  }
  const botMenu = el('button', 'btn-redondo cq-redondo', [el('span', '', ['☰'])], { type: 'button', 'aria-label': 'Menú de la partida', title: 'Menú de la partida', 'data-cq': 'menu' });
  const botAyuda = el('button', 'btn-redondo cq-redondo', [el('span', '', ['?'])], { type: 'button', 'aria-label': 'Ayuda: cómo se juega', title: 'Ayuda', 'data-cq': 'ayuda' });
  const sub = el('div', 'cq-sub', [], { role: 'status', 'aria-live': 'polite' });
  barra.append(filaRec, el('div', 'cq-botones', [botMenu, botAyuda]), sub);
  const pista = el('div', 'cq-pista', [], { role: 'status' });
  const miniCaja = el('div', 'cq-mini');
  const miniCanvas = el('canvas', 'cq-mini__canvas', [], { width: 128, height: 176, 'aria-label': 'Minimapa: toca para ir a un sitio' });
  miniCaja.append(miniCanvas);
  const botSiguiente = el('button', 'btn btn--sec cq-siguiente', [el('span', '', ['Siguiente']), el('span', 'cq-insignia', ['0'])], { type: 'button', 'data-cq': 'siguiente', 'aria-label': 'Siguiente unidad sin actuar' });
  const botTerminar = el('button', 'btn btn--turno cq-terminar', ['Terminar turno'], { type: 'button', 'data-cq': 'terminar' });
  const pie = el('div', 'cq-pie', [botSiguiente, botTerminar]);
  const flota = el('div', 'cq-flota');
  const modal = el('div', 'cq-modales');
  const portada = el('div', 'pantalla previa cq-portada');
  const banner = el('div', 'cq-banner', [], { 'aria-live': 'assertive' });
  const botRapido = el('button', 'btn cq-rapido', ['Rápido ×2'], { type: 'button', 'data-cq': 'rapido', 'aria-pressed': 'false', hidden: true });
  cont.append(escenario, barra, pista, miniCaja, pie, flota, banner, botRapido, modal, portada);
  raiz.append(cont);

  let notaPortada = '';
  const guardado = R.crearGuardado(almacen, { alAvisar: (t) => { notaPortada = t; } });
  const vista = crearMapaVista(escenario, { reducirMovimiento, velocidad });
  const mini = crearMinimapa(miniCanvas, vista, () => ui.estado);
  vista.alPintar(() => mini.dibujar());

  // ---- Estado de la interfaz ----
  const ui = { estado: null, fase: 'portada', sel: null, edificioSel: null, construir: null, objetivoPrevio: null, repetir: false, ocupado: false, saltar: false, rapido: false, siguienteIdx: -1, ordenes: 0, abierto: false };
  const humano = () => ui.estado.bandoJugador;
  const esMiTurno = () => !!ui.estado && !ui.estado.ganador && ui.estado.bandoActivo === ui.estado.bandoJugador;
  const fase = (f) => { ui.fase = f; cont.dataset.fase = f; };

  // ---------------------------------------------------------------
  // Pista pasajera
  // ---------------------------------------------------------------
  let tPista = 0;
  function decir(texto, ms = 3200) {
    pista.textContent = texto; pista.classList.remove('cq-pista--boton'); pista.classList.add('cq-pista--ver');
    clearTimeout(tPista); if (ms) tPista = setTimeout(() => pista.classList.remove('cq-pista--ver'), ms);
  }
  const callar = () => { clearTimeout(tPista); pista.classList.remove('cq-pista--ver', 'cq-pista--boton'); };
  // Pista fija con un botón «Cancelar» (al elegir solar u obra): así el menú no tapa las casillas verdes.
  function pedirElegir(texto, alCancelar) {
    decir(texto, 0);
    const b = el('button', 'btn btn--sec cq-cancelar', ['Cancelar'], { type: 'button', 'data-cq-accion': 'cancelar-obra' });
    b.addEventListener('click', (ev) => { ev.stopPropagation(); alCancelar(); });
    pista.append(b); pista.classList.add('cq-pista--boton');
  }

  // ---------------------------------------------------------------
  // Barra de recursos y de turno
  // ---------------------------------------------------------------
  function ingresos(bando) {
    const e = ui.estado;
    const inc = { comida: 0, madera: 0, piedra: 0 };
    for (const u of R.unidadesDe(e, bando)) { const x = R.recursoQueRecoge(e, u); if (x) inc[x.recurso] += Math.min(PRODUCCION[x.recurso], x.nodo.cantidad); }
    inc.comida += R.edificiosDe(e, bando, 'granja').filter((g) => g.terminado).length * PRODUCCION.granja;
    return inc;
  }
  function pintarBarra() {
    const e = ui.estado;
    if (!e) return;
    const b = humano();
    const rec = R.recursosDe(e, b), inc = ingresos(b);
    for (const r of ['comida', 'madera', 'piedra']) {
      chips[r].num.textContent = rec[r]; chips[r].mas.textContent = inc[r] ? `+${inc[r]}` : '';
      chips[r].caja.setAttribute('aria-label', `${r}: ${rec[r]}, entran ${inc[r]} por turno`);
    }
    const pob = R.poblacion(e, b), tope = R.topePoblacion(e, b);
    chips.poblacion.num.textContent = `${pob}/${tope}`;
    chips.poblacion.caja.classList.toggle('cq-chip--tope', pob >= tope);
    chips.poblacion.caja.setAttribute('aria-label', `población ${pob} de ${tope}`);
    const j = e.jugadores[b];
    sub.textContent = '';
    sub.append(el('span', '', [`Turno ${Math.min(e.turno, TURNO_LIMITE)} de ${TURNO_LIMITE}`]), el('span', 'cq-sub__sep', ['·']), el('span', '', [CIVILIZACIONES[b].edades[j.edad - 1]]));
    if (j.avance) sub.append(el('span', 'cq-sub__sep', ['·']), el('span', 'cq-sub__aviso', [`avanzando: ${j.avance.restante} ${j.avance.restante === 1 ? 'turno' : 'turnos'}`]));
    cont.dataset.bando = b;
  }

  // ---------------------------------------------------------------
  // Qué falta por decidir y el botón «Siguiente»
  // ---------------------------------------------------------------
  function listaPendiente() {
    const p = R.pendientesDe(ui.estado, humano());
    return [...p.aldeanosLibres, ...p.tropa].map((u) => ({ clase: 'unidad', id: u.id, fila: u.fila, columna: u.columna }))
      .concat(p.edificios.map((x) => ({ clase: 'edificio', id: x.id, fila: x.fila, columna: x.columna })));
  }
  function pintarPie() {
    const activo = esMiTurno() && !ui.ocupado && ui.fase !== 'maquina' && ui.fase !== 'resumen';
    const n = activo ? listaPendiente().length : 0;
    botSiguiente.querySelector('.cq-insignia').textContent = String(n);
    botSiguiente.classList.toggle('cq-siguiente--hay', n > 0);
    botSiguiente.disabled = !activo || n === 0;
    botTerminar.disabled = !activo;
  }
  function siguiente() {
    if (!esMiTurno() || ui.ocupado) return;
    const lista = listaPendiente();
    if (!lista.length) { decir('No queda nadie por darle órdenes.'); return; }
    ui.siguienteIdx = (ui.siguienteIdx + 1) % lista.length;
    const t = lista[ui.siguienteIdx];
    vista.centrarEn(t.fila, t.columna, Math.max(vista.tamCasilla(), 52));
    if (t.clase === 'unidad') elegirUnidad(R.unidadPorId(ui.estado, t.id)); else elegirEdificio(R.edificioPorId(ui.estado, t.id));
  }

  // ---------------------------------------------------------------
  // Refrescar todo lo que depende del estado
  // ---------------------------------------------------------------
  function refrescar() {
    vista.sincronizar(ui.estado);
    pintarBarra(); pintarPie();
    mini.dibujar();
  }
  function guardar() { if (ui.estado && !ui.estado.ganador) guardado.guardar(ui.estado); }

  // ---------------------------------------------------------------
  // Colocar menús y tarjetas junto a su unidad (colocacion.js decide el sitio)
  // ---------------------------------------------------------------
  let flotante = null; // { el, ancla: () => [x, y], op }
  function quitarFlotante() { if (flotante) { flotante.el.remove(); flotante = null; } }
  function colocar() {
    if (!flotante) return;
    const { el: nodo, ancla, op } = flotante;
    const p = ancla();
    if (!p) return;
    const W = window.innerWidth, H = window.innerHeight;
    const cs = getComputedStyle(cont);
    const num = (v) => parseFloat(cs.getPropertyValue(v)) || 0;
    const m = { arriba: barra.getBoundingClientRect().bottom + 4, abajo: 74 + num('--seg-abajo'), izq: 8, der: 8 };
    const fijos = [barra, miniCaja, ...pie.children].map((n) => n.getBoundingClientRect()).filter((q) => q.width > 0).map((q) => ({ x0: q.left, x1: q.right, y0: q.top, y1: q.bottom }));
    const medir = (disp) => { nodo.dataset.disp = disp; return [Math.max(nodo.offsetWidth, nodo.scrollWidth), Math.max(nodo.offsetHeight, nodo.scrollHeight)]; };
    const unidades = ui.estado.unidades.map((u) => vista.aPantalla(u.fila, u.columna, 0.1)).filter((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 2);
    const marcas = casillasMarcadas.map(([f, c]) => vista.aPantalla(f, c, 0.1));
    const sel = elegirPosicion({ W, H, margen: m, celda: vista.tamCasilla(), puntos: [p], medir, fijos, menu: true, tarjeta: true, marcas, unidades, protegidos: op.protegidos?.() ?? [] });
    nodo.dataset.disp = sel.disp;
    nodo.style.left = `${Math.round(sel.x)}px`; nodo.style.top = `${Math.round(sel.y)}px`;
    const punta = puntaDelMenu(sel, p, { W, H, margenArriba: m.arriba });
    nodo.dataset.lado = punta.lado; nodo.style.setProperty('--punta', `${punta.pos}px`);
  }
  function mostrarFlotante(contenido, ancla, op = {}) {
    quitarFlotante();
    const nodo = el('div', 'cq-menu entra', [el('span', 'cq-punta'), contenido]);
    flotante = { el: nodo, ancla, op };
    flota.append(nodo);
    colocar();
  }
  vista.alMoverCamara(() => { colocar(); mini.dibujar(); });
  window.addEventListener('resize', () => requestAnimationFrame(() => colocar()));
  const anclaUnidad = (id) => () => { const q = R.unidadPorId(ui.estado, id); return q ? vista.aPantalla(q.fila, q.columna, 0.1) : null; };

  const boton = (texto, onClick, { clase = '', deshabilitado = false, motivo = '', iconos = [], datos = '' } = {}) => {
    const b = el('button', `btn btn--sec cq-accion ${clase}`, [el('span', 'cq-accion__fila', [el('span', 'cq-accion__texto', [texto]), ...iconos]), deshabilitado && motivo ? el('small', 'cq-razon', [motivo]) : null], { type: 'button', 'aria-disabled': deshabilitado ? 'true' : null, 'data-cq-accion': datos || texto });
    b.addEventListener('click', (ev) => { ev.stopPropagation(); if (deshabilitado) { decir(motivo || 'Ahora no se puede.'); return; } onClick(); });
    if (deshabilitado) b.classList.add('cq-accion--off');
    return b;
  };
  function cabecera(titulo, subtitulo, pv, pvMax, imagen) {
    const vida = pvMax ? el('span', 'cq-cab__vida', [el('span', 'cq-vida', [el('span', 'cq-vida__relleno', [], { style: `width:${Math.round(100 * pv / pvMax)}%` })]), el('small', '', [`${pv}/${pvMax}`])]) : null;
    return el('div', 'cq-cab', [imagen ?? null, el('div', 'cq-cab__textos', [el('strong', '', [titulo]), subtitulo ? el('small', '', [subtitulo]) : null, vida])]);
  }

  // ---------------------------------------------------------------
  // Selección de una unidad: casillas azules (mover), rojas (atacar), amarillas (recogida)
  // ---------------------------------------------------------------
  function limpiarSeleccion() {
    ui.sel = null; ui.edificioSel = null; ui.construir = null; ui.objetivoPrevio = null;
    quitarFlotante(); marcarEstados(); callar();
  }
  function iconosDeAldeanos() {
    const e = ui.estado, m = new Map();
    if (!e) return m;
    for (const u of R.unidadesDe(e, humano())) {
      if (u.obra) m.set(u.id, 'obra'); else { const r = R.recursoQueRecoge(e, u); if (r) m.set(u.id, r.recurso); }
    }
    return m;
  }
  // Casillas marcadas ahora en el mapa ([f, c]); el menú flotante las esquiva (colocacion.js, modo tarjeta).
  let casillasMarcadas = [];
  function marcarEstados(extra = {}) {
    casillasMarcadas = ['mover', 'atacar', 'obra', 'ayuda', 'recolecta'].flatMap((k) => extra[k] ?? []);
    vista.marcar({ iconos: iconosDeAldeanos(), ...extra });
    colocar();
  }

  function calcularMarcas(u) {
    const e = ui.estado;
    const m = { mover: [], atacar: [], recolecta: [], seleccion: [u.fila, u.columna] };
    if (esMiTurno() && u.bando === humano()) {
      if (!u.movido && !u.actuado) {
        const { coste } = R.alcanzables(e, u);
        for (const k of coste.keys()) { const [f, c] = k.split(',').map(Number); if (f !== u.fila || c !== u.columna) m.mover.push([f, c]); }
        if (R.esAldeano(u)) {
          for (const [f, c] of m.mover) {
            const n = R.nodoEn(e, f, c);
            if ((n && n.tipo !== 'piedra') || R.vecinos4(f, c).some(([a, b]) => R.nodoEn(e, a, b)?.tipo === 'piedra')) m.recolecta.push([f, c]);
          }
        }
      }
      m.atacar = R.objetivosDe(e, u).map((o) => [o.fila, o.columna]);
    }
    return m;
  }

  function elegirUnidad(u) {
    if (!u) { limpiarSeleccion(); fase('libre'); return; }
    quitarFlotante(); callar(); ui.construir = null; ui.objetivoPrevio = null;
    ui.sel = u.id; ui.edificioSel = null;
    fase('unidad');
    marcarEstados(calcularMarcas(u));
    menuUnidad(u);
  }

  function estadoTexto(u) {
    const e = ui.estado;
    if (u.obra) { const o = R.edificioPorId(e, u.obra); return o ? `Construyendo ${nombreE(o).toLowerCase()} (${o.progreso}/${EDIFICIOS[o.tipo].trabajo})` : 'Libre'; }
    const r = R.recursoQueRecoge(e, u);
    if (r) return `Recogiendo ${r.recurso} (+${Math.min(PRODUCCION[r.recurso], r.nodo.cantidad)} por turno)`;
    if (R.esAldeano(u)) return 'Libre: dale algo que hacer';
    return u.actuado ? 'Ya ha actuado' : '';
  }
  function unidadMini(u) {
    if (R.esAldeano(u)) return imgSprite(spriteAldeano(u.bando), 32);
    const fig = R.figuraDe(u);
    return fig ? el('img', 'cq-sprite cq-sprite--fig', [], { src: `assets/figuras/${fig[0]}-${fig[1]}.png`, alt: '', width: 36, height: 36 }) : null;
  }

  function menuUnidad(u) {
    const e = ui.estado;
    const mia = u.bando === humano();
    const arma = R.armaDe(u);
    const st = R.statsDe(u);
    const sub = R.esAldeano(u) ? (mia ? estadoTexto(u) : 'Aldeano rival') : `${arma.nombre} · alcance ${st.alcance}${mia ? '' : ' · rival'}`;
    const cuerpo = el('div', 'cq-cuerpo', [cabecera(nombreU(u), sub, u.pv, u.pvMax, unidadMini(u))]);
    const acciones = el('div', 'cq-acciones');
    if (mia && esMiTurno()) {
      if (R.esAldeano(u)) {
        acciones.append(boton('Construir', () => menuConstruir(u), { clase: 'cq-accion--prim', deshabilitado: u.actuado, motivo: 'Este aldeano ya ha actuado.', datos: 'construir' }));
        const ayudas = R.obrasParaAyudar(e, u);
        if (ayudas.length) acciones.append(boton('Ayudar en obra', () => elegirObra(u, ayudas), { datos: 'ayudar' }));
      } else if (R.objetivosDe(e, u).length) {
        cuerpo.append(el('p', 'cq-nota', ['Toca un enemigo marcado en rojo para atacar.']));
      }
      // Deshacer el movimiento: vuelve a su casilla mientras no haya hecho otra cosa (construir, atacar, esperar).
      if (u.origen && u.movido && !u.actuado) acciones.append(boton('Deshacer movimiento', async () => { const s = await ejecutar({ tipo: 'deshacer', unidad: u.id }); if (s) elegirUnidad(R.unidadPorId(ui.estado, u.id)); }, { datos: 'deshacer' }));
      const hecho = u.actuado && u.movido;
      acciones.append(boton(hecho ? 'Hecho' : 'Esperar', async () => { await ejecutar({ tipo: 'esperar', unidad: u.id }); limpiarSeleccion(); fase('libre'); }, { deshabilitado: hecho, datos: 'esperar' }));
    }
    cuerpo.append(acciones);
    const rivales = mia && esMiTurno() ? R.objetivosDe(e, u).map((o) => vista.aPantalla(o.fila, o.columna, 0.1)) : [];
    mostrarFlotante(cuerpo, anclaUnidad(u.id), { protegidos: () => rivales });
  }

  // ---- Construir: elegir el edificio y luego el solar ----
  function menuConstruir(u) {
    const e = ui.estado;
    const b = humano();
    const edad = R.edadDe(e, b);
    const lista = el('div', 'cq-acciones cq-acciones--construir');
    for (const tipo of ORDEN_CONSTRUIBLES) {
      const def = EDIFICIOS[tipo];
      const motivo = R.motivoNoConstruir(e, b, tipo);
      const sinSitio = !motivo && !R.sitiosDeObra(e, u, tipo).length;
      const razonSitio = u.movido ? 'Este aldeano ya se ha movido y queda lejos de tus edificios: deshaz el movimiento.' : 'No hay ninguna casilla libre válida (a 4 casillas o menos de un edificio tuyo).';
      lista.append(boton(def.nombre, () => elegirSolar(u, tipo), { iconos: costeNodos(def.coste), deshabilitado: !!motivo || sinSitio, motivo: motivo || razonSitio, datos: `edificio-${tipo}`, clase: def.edad > edad ? 'cq-accion--bloq' : '' }));
    }
    const volver = boton('‹ Atrás', () => elegirUnidad(R.unidadPorId(e, u.id)), { datos: 'atras', clase: 'cq-accion--atras' });
    mostrarFlotante(el('div', 'cq-cuerpo', [el('div', 'cq-cab', [el('strong', '', ['Construir'])]), lista, volver]), anclaUnidad(u.id));
  }
  function elegirSolar(u, tipo) {
    const sitios = R.sitiosDeObra(ui.estado, u, tipo);
    ui.construir = { unidad: u.id, tipo, modo: 'construir', sitios };
    quitarFlotante(); fase('construir');
    marcarEstados({ obra: sitios.map((s) => [s.fila, s.columna]), seleccion: [u.fila, u.columna] });
    pedirElegir(`Elige dónde levantar ${EDIFICIOS[tipo].nombre.toLowerCase()} (zona verde). Si queda lejos, el aldeano irá andando y empezará al llegar.`, () => { callar(); elegirUnidad(R.unidadPorId(ui.estado, u.id)); });
  }
  function elegirObra(u, ayudas) {
    ui.construir = { unidad: u.id, modo: 'ayudar', ayudas };
    quitarFlotante(); fase('construir');
    marcarEstados({ ayuda: ayudas.map((a) => [a.edificio.fila, a.edificio.columna]), seleccion: [u.fila, u.columna] });
    pedirElegir('Toca la obra que quieres ayudar a terminar (casilla amarilla).', () => { callar(); elegirUnidad(R.unidadPorId(ui.estado, u.id)); });
  }

  // ---------------------------------------------------------------
  // Selección de un edificio y su menú
  // ---------------------------------------------------------------
  function elegirEdificio(b) {
    if (!b) { limpiarSeleccion(); fase('libre'); return; }
    quitarFlotante(); callar(); ui.sel = null; ui.edificioSel = b.id; ui.construir = null; ui.objetivoPrevio = null;
    fase('edificio');
    marcarEstados({ seleccion: [b.fila, b.columna] });
    menuEdificio(b);
  }
  function menuEdificio(b) {
    const e = ui.estado;
    const mio = b.bando === humano();
    const def = EDIFICIOS[b.tipo];
    const neutral = b.tipo === 'vigia';
    const sub = !b.terminado ? `En obra: ${b.progreso}/${def.trabajo}` : (neutral ? 'Neutral: quien la ocupa gana +2 de alcance y defensa' : (mio ? '' : 'Rival'));
    const cuerpo = el('div', 'cq-cuerpo', [cabecera(def.nombre, sub, neutral ? 0 : b.pv, neutral ? 0 : b.pvMax, imgSprite(spriteEdificio(b.tipo, b.bando ? R.edadDe(e, b.bando) : 1, b.bando), 32))]);
    const acciones = el('div', 'cq-acciones');
    if (mio && esMiTurno() && b.terminado) {
      const j = e.jugadores[humano()];
      if (b.tipo === 'poblado' || b.tipo === 'cuartel') {
        const lista = b.tipo === 'poblado' ? ['aldeano'] : TROPA_POR_EDAD[j.edad];
        if (b.produccion) cuerpo.append(el('p', 'cq-nota', [`Reclutando ${UNIDADES[b.produccion.tipo].nombre.toLowerCase()}${b.repetir ? ' y seguirá con más' : ''}.`]));
        for (const tipo of lista) {
          const motivo = R.motivoNoReclutar(e, b, tipo);
          acciones.append(boton(UNIDADES[tipo].nombre, async () => { const s = await ejecutar({ tipo: 'reclutar', edificio: b.id, unidad: tipo, repetir: ui.repetir }); if (s) elegirEdificio(R.edificioPorId(ui.estado, b.id)); }, { iconos: costeNodos(UNIDADES[tipo].coste), deshabilitado: !!motivo, motivo, datos: `reclutar-${tipo}` }));
        }
        const sw = boton(`Seguir reclutando: ${ui.repetir ? 'sí' : 'no'}`, () => { ui.repetir = !ui.repetir; menuEdificio(b); }, { clase: ui.repetir ? 'cq-accion--on' : '', datos: 'repetir' });
        sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', String(ui.repetir));
        acciones.append(sw);
        if (b.produccion || b.repetir) acciones.append(boton('Cancelar cola', async () => { await ejecutar({ tipo: 'cancelar', edificio: b.id }); elegirEdificio(R.edificioPorId(ui.estado, b.id)); }, { datos: 'cancelar-cola' }));
      }
      if (b.tipo === 'poblado' && j.edad === 1 && !j.avance) {
        const motivo = R.motivoNoAvanzar(e, humano());
        const nombreEdad = CIVILIZACIONES[humano()].edades[1].replace('Edad del ', '').replace('Edad de ', '');
        acciones.append(boton(`Avanzar: ${nombreEdad}`, async () => { await ejecutar({ tipo: 'avanzar' }); elegirEdificio(R.edificioPorId(ui.estado, b.id)); }, { iconos: costeNodos(AVANCE_EDAD.coste), deshabilitado: !!motivo, motivo, clase: 'cq-accion--prim', datos: 'avanzar' }));
        cuerpo.append(el('p', 'cq-nota', [`Pide ${AVANCE_EDAD.requisitos.map((t) => EDIFICIOS[t].nombre).join(' y ')} terminados y tarda ${AVANCE_EDAD.turnos} turnos.`]));
      }
      if (b.tipo === 'poblado' && j.avance) cuerpo.append(el('p', 'cq-nota', [`Avanzando de edad: faltan ${j.avance.restante} turnos. El Poblado no recluta.`]));
    }
    if (!acciones.children.length && !cuerpo.querySelector('.cq-nota') && mio) cuerpo.append(el('p', 'cq-nota', [b.terminado ? 'No tiene órdenes.' : 'Los aldeanos de al lado la van terminando.']));
    cuerpo.append(acciones);
    mostrarFlotante(cuerpo, () => vista.aPantalla(b.fila, b.columna, 0.1));
  }

  // ---------------------------------------------------------------
  // Ataque: previsión junto al objetivo y confirmar
  // ---------------------------------------------------------------
  function previsualizarAtaque(u, objetivo) {
    const e = ui.estado;
    const o = R.objetivosDe(e, u).find((x) => x.clase === objetivo.clase && x.id === objetivo.id);
    if (!o) return;
    ui.objetivoPrevio = { unidad: u.id, objetivo: { clase: o.clase, id: o.id }, desde: o.desde };
    fase('ataque');
    // La previsión se calcula como si ya estuviera en la casilla desde la que atacará.
    const copia = { ...e, unidades: e.unidades.map((x) => (x.id === u.id ? { ...x, fila: o.desde[0], columna: o.desde[1] } : x)) };
    const p = R.preverAtaque(copia, u.id, { clase: o.clase, id: o.id });
    const rival = o.clase === 'edificio' ? R.edificioPorId(e, o.id) : R.unidadPorId(e, o.id);
    const nombreR = `${o.clase === 'edificio' ? nombreE(rival) : nombreU(rival)} rival`;
    const lineas = [el('p', 'cq-prev', [`${nombreU(u)} → ${nombreR}`]),
      el('p', 'cq-prev__dato', ['Le quita ', el('strong', 'cq-bueno', [String(p.danoHecho)]), ` de vida${p.derribaObjetivo ? ' y lo derriba' : ` (le quedan ${p.pvObjetivoFinal})`}.`])];
    if (p.contraataca) lineas.push(el('p', 'cq-prev__dato', ['Recibe ', el('strong', p.danoRecibido ? 'cq-malo' : '', [String(p.danoRecibido)]), ` de vida${p.derribaAtacante ? ' y cae' : ` (le quedan ${p.pvAtacanteFinal})`}.`]));
    else if (o.clase === 'unidad' && R.esAldeano(rival)) lineas.push(el('p', 'cq-nota', ['Los aldeanos no contraatacan.']));
    else if (o.clase === 'edificio') lineas.push(el('p', 'cq-nota', ['Los edificios no contraatacan.']));
    if (!o.desdeAqui) lineas.push(el('p', 'cq-nota', ['Antes se acerca a la casilla marcada.']));
    const motivos = (p.motivos ?? []).filter((t) => !/^Mínimo/.test(t)).slice(0, 3);
    if (motivos.length) lineas.push(el('ul', 'cq-motivos', motivos.map((t) => el('li', '', [t]))));
    const acciones = el('div', 'cq-acciones cq-acciones--fila', [
      boton('Atacar', async () => { const prev = ui.objetivoPrevio; if (!prev) return; limpiarSeleccion(); fase('libre'); await ejecutar({ tipo: 'atacar', unidad: prev.unidad, objetivo: prev.objetivo, desde: prev.desde }); }, { clase: 'cq-accion--prim', datos: 'atacar' }),
      boton('Cancelar', () => elegirUnidad(R.unidadPorId(ui.estado, u.id)), { datos: 'cancelar-ataque' }),
    ]);
    marcarEstados({ atacar: [[o.fila, o.columna]], mover: o.desdeAqui ? [] : [o.desde], seleccion: [u.fila, u.columna] });
    mostrarFlotante(el('div', 'cq-cuerpo', [...lineas, acciones]), () => vista.aPantalla(o.fila, o.columna, 0.1), { protegidos: () => [vista.aPantalla(u.fila, u.columna, 0.1)] });
  }

  // Tarjeta de información de algo que no es tuyo (o que no puedes mandar ahora).
  function infoDe(clase, id) {
    quitarFlotante();
    const x = clase === 'edificio' ? R.edificioPorId(ui.estado, id) : R.unidadPorId(ui.estado, id);
    if (!x) return;
    marcarEstados({ seleccion: [x.fila, x.columna] });
    if (clase === 'edificio') menuEdificio(x); else menuUnidad(x);
  }

  // ---------------------------------------------------------------
  // Toques sobre el mapa
  // ---------------------------------------------------------------
  async function tocar(f, c) {
    if (!ui.estado || ui.ocupado) { if (ui.fase === 'maquina') ui.saltar = true; return; }
    if (['maquina', 'fin', 'portada', 'resumen'].includes(ui.fase)) { if (ui.fase === 'maquina') ui.saltar = true; return; }
    if (f === null) { limpiarSeleccion(); fase('libre'); return; }
    const e = ui.estado;
    // Elegir dónde construir / qué obra ayudar
    if (ui.fase === 'construir' && ui.construir) {
      const cs = ui.construir;
      const bAqui = R.edificioEn(e, f, c);
      if (cs.modo === 'construir' && cs.sitios.some((s) => s.fila === f && s.columna === c)) { callar(); limpiarSeleccion(); fase('libre'); const hecho = await ejecutar({ tipo: 'construir', unidad: cs.unidad, edificio: cs.tipo, fila: f, columna: c }); if (hecho?.some((x) => x.lejos)) decir('El aldeano va andando hasta allí y empezará la obra al llegar.', 4200); return; }
      if (cs.modo === 'ayudar' && bAqui && cs.ayudas.some((a) => a.edificio.id === bAqui.id)) { callar(); limpiarSeleccion(); fase('libre'); await ejecutar({ tipo: 'ayudar', unidad: cs.unidad, edificio: bAqui.id }); return; }
      callar(); elegirUnidad(R.unidadPorId(e, cs.unidad)); return;
    }
    await tocarLibre(f, c);
  }

  async function tocarLibre(f, c) {
    const e = ui.estado;
    const uAqui = R.unidadEn(e, f, c), bAqui = R.edificioEn(e, f, c);
    const sel = ui.sel ? R.unidadPorId(e, ui.sel) : null;
    const miSel = !!sel && sel.bando === humano() && esMiTurno();
    const alcanzable = miSel && !sel.movido && !sel.actuado ? R.alcanzables(e, sel).coste : new Map();
    // Con una unidad propia elegida: atacar, mover o cambiar de elección
    if (miSel && !(uAqui && uAqui.bando === humano())) {
      const enemigo = uAqui ? { clase: 'unidad', id: uAqui.id } : (bAqui && bAqui.bando && bAqui.bando !== humano() ? { clase: 'edificio', id: bAqui.id } : null);
      if (enemigo) {
        if (R.objetivosDe(e, sel).some((o) => o.clase === enemigo.clase && o.id === enemigo.id)) { previsualizarAtaque(sel, enemigo); return; }
        infoDe(enemigo.clase, enemigo.id); return;
      }
      if (alcanzable.has(`${f},${c}`) && !(f === sel.fila && c === sel.columna) && (!bAqui || R.esTorre(bAqui))) {
        await ejecutar({ tipo: 'mover', unidad: sel.id, fila: f, columna: c });
        const despues = R.unidadPorId(ui.estado, sel.id);
        if (despues && ui.estado && !ui.estado.ganador) elegirUnidad(despues);
        return;
      }
    }
    if (uAqui) { if (uAqui.bando === humano() && esMiTurno()) { if (ui.sel === uAqui.id && ui.fase === 'unidad') { limpiarSeleccion(); fase('libre'); } else elegirUnidad(uAqui); } else { fase('libre'); infoDe('unidad', uAqui.id); } return; }
    if (bAqui) {
      if (bAqui.bando === humano() && esMiTurno()) { elegirEdificio(bAqui); return; }
      fase('libre'); infoDe('edificio', bAqui.id); return;
    }
    limpiarSeleccion(); fase('libre');
  }
  vista.alTocar((f, c) => { tocar(f, c); });

  // ---------------------------------------------------------------
  // Ejecutar una orden y animar lo que pasa
  // ---------------------------------------------------------------
  const visible = (f, c) => { const p = vista.aPantalla(f, c, 0); const r = vista.canvas.getBoundingClientRect(); return p[0] > r.left - 10 && p[0] < r.right + 10 && p[1] > r.top && p[1] < r.bottom; };
  const pausa = (ms) => (ui.saltar ? Promise.resolve() : vista.esperar(ms));

  async function animar(sucesos, { maquina = false } = {}) {
    for (const s of sucesos) {
      if (s.tipo === 'mover') {
        const ve = visible(s.desde[0], s.desde[1]) || visible(s.hasta[0], s.hasta[1]);
        if (ve && !ui.saltar) { if (!maquina) vista.seguir(s.hasta[0], s.hasta[1]); await vista.caminar(s.unidad, s.desde, s.camino); }
      } else if (s.tipo === 'ataque') {
        if (ui.saltar) continue;
        if (maquina) {
          vista.seguir(s.hacia[0], s.hacia[1]);
          // Aviso claro: la máquina solo ataca a lo tuyo.
          banner.textContent = '¡Te atacan!'; banner.classList.add('cq-banner--ver', 'cq-banner--alerta');
          setTimeout(() => { banner.textContent = `Turno de ${CIVILIZACIONES[ui.estado.bandoMaquina].nombre}…`; banner.classList.remove('cq-banner--alerta'); }, 900);
        }
        await vista.embestir(s.atacante, s.desde, s.hacia);
        vista.destello(s.hacia[0], s.hacia[1]);
        const hecho = s.pvAntes.objetivo - s.pvDespues.objetivo;
        vista.texto(s.hacia[0], s.hacia[1], hecho > 0 ? `-${hecho}` : '0', '#ff6a5e');
        const recibido = s.pvAntes.atacante - s.pvDespues.atacante;
        if (recibido > 0) vista.texto(s.desde[0], s.desde[1], `-${recibido}`, '#ffb36a');
        await pausa(320);
      } else if (s.tipo === 'cae') {
        if (!ui.saltar) { vista.texto(s.fila, s.columna, s.clase === 'edificio' ? '¡Derribado!' : '✖', '#fff'); vista.destello(s.fila, s.columna); await pausa(260); }
      } else if (s.tipo === 'construir' && maquina && !ui.saltar && visible(s.fila, s.columna)) {
        await pausa(140);
      }
    }
  }

  // Da una orden del jugador: la aplica, la anima, guarda y refresca. Devuelve los sucesos o null si no se pudo.
  async function ejecutar(orden) {
    if (ui.ocupado) return null;
    let sucesos;
    try { sucesos = R.aplicar(ui.estado, orden); } catch (err) { decir(err.message); return null; }
    ui.ordenes += 1;
    ui.ocupado = true;
    refrescar(); marcarEstados();
    try { await animar(sucesos); } finally { ui.ocupado = false; }
    guardar(); refrescar(); marcarEstados();
    if (ui.estado.ganador) mostrarFin();
    return sucesos;
  }

  // ---------------------------------------------------------------
  // Terminar turno: aviso si queda gente sin órdenes
  // ---------------------------------------------------------------
  function resumenPendientes() {
    const p = R.pendientesDe(ui.estado, humano());
    const partes = [];
    if (p.aldeanosLibres.length) partes.push(`${p.aldeanosLibres.length} ${p.aldeanosLibres.length === 1 ? 'aldeano parado' : 'aldeanos parados'}`);
    if (p.tropa.length) partes.push(`${p.tropa.length} ${p.tropa.length === 1 ? 'soldado sin órdenes' : 'soldados sin órdenes'}`);
    for (const b of p.edificios) partes.push(`${nombreE(b)} sin reclutar`);
    return partes;
  }
  function pedirTerminar() {
    if (!esMiTurno() || ui.ocupado || modalAbierto) return;
    limpiarSeleccion(); fase('libre');
    const partes = resumenPendientes();
    if (!partes.length) { terminarTurno(); return; }
    abrirModal('Aún no han actuado', [el('p', 'cq-texto', [`Todavía hay ${partes.join(', ')}.`]), el('p', 'cq-nota', ['Los aldeanos que recogen o construyen no cuentan: siguen solos.'])], [
      ['Seguir con mi turno', () => { cerrarModal(); siguiente(); }, 'btn btn--ancho'],
      ['Terminar turno igualmente', () => { cerrarModal(); terminarTurno(); }, 'btn btn--sec btn--ancho'],
    ], 'terminar-aviso');
  }

  async function terminarTurno() {
    if (!esMiTurno() || ui.ocupado) return;
    limpiarSeleccion();
    const rival = ui.estado.bandoMaquina;
    try { R.aplicar(ui.estado, { tipo: 'terminar' }); } catch (err) { decir(err.message); return; }
    guardar();
    if (ui.estado.ganador) { refrescar(); mostrarFin(); return; }
    await turnoMaquina(rival);
  }

  async function turnoMaquina(rival) {
    fase('maquina'); ui.saltar = false; ui.ocupado = false; botRapido.hidden = false;
    refrescar();
    banner.textContent = `Turno de ${CIVILIZACIONES[rival].nombre}…`; banner.classList.add('cq-banner--ver');
    decir('Toca la pantalla para ir más rápido.', 2400);
    await vista.esperar(250);
    let n = 0;
    while (ui.abierto && !ui.estado.ganador && ui.estado.bandoActivo === rival && n < 300) {
      n += 1;
      const orden = R.decidirOrden(ui.estado);
      let sucesos;
      try { sucesos = R.aplicar(ui.estado, orden); } catch {
        const u = orden.unidad ? R.unidadPorId(ui.estado, orden.unidad) : null;
        if (u) { u.actuado = true; u.movido = true; continue; }
        sucesos = R.aplicar(ui.estado, { tipo: 'terminar' });
      }
      refrescar();
      await animar(sucesos, { maquina: true });
      if (n % 12 === 0) await new Promise((ok) => setTimeout(ok, 0)); // deja respirar a la pantalla
    }
    banner.classList.remove('cq-banner--ver', 'cq-banner--alerta'); callar(); botRapido.hidden = true;
    ui.saltar = false;
    if (!ui.abierto || !ui.estado) return;
    guardar();
    fase('libre'); refrescar(); marcarEstados();
    if (ui.estado.ganador) { mostrarFin(); return; }
    mostrarResumen(); // empieza el turno del jugador
  }

  // ---------------------------------------------------------------
  // Ventanas: resumen de turno, terminar con aviso, menú, ayuda y final
  // ---------------------------------------------------------------
  let modalAbierto = null;
  function abrirModal(titulo, contenido, botones, id = '') {
    cerrarModal();
    const caja = el('div', 'hoja__caja marco cq-caja', [el('h2', 'titulo-pergamino', [titulo]), ...contenido, ...botones.map(([t, fn, clase]) => { const b = el('button', clase, [t], { type: 'button', 'data-cq-modal': t }); b.addEventListener('click', fn); return b; })]);
    const hoja = el('div', 'hoja cq-hoja', [caja], { role: 'dialog', 'aria-modal': 'true', 'data-modal': id });
    modal.append(hoja);
    modalAbierto = hoja;
    caja.querySelector('button')?.focus();
  }
  function cerrarModal() { modalAbierto?.remove(); modalAbierto = null; }

  function mostrarResumen() {
    const r = ui.estado.resumen;
    if (!r || r.bando !== humano()) return;
    const e = ui.estado;
    const entra = el('p', 'cq-entra', ['comida', 'madera', 'piedra'].map((x) => el('span', 'cq-entra__item', [`+${r.entra[x]}`, icono(x)])));
    const cuerpo = [el('p', 'cq-nota', [`Turno ${e.turno} de ${TURNO_LIMITE}. Esto ha entrado:`]), entra];
    if (r.lineas.length) cuerpo.push(el('ul', 'cq-lista', r.lineas.map((t) => el('li', '', [t]))));
    if (r.atacado.length) cuerpo.push(el('p', 'cq-nota cq-nota--malo', ['Te han atacado:']), el('ul', 'cq-lista cq-lista--malo', r.atacado.slice(0, 6).map((t) => el('li', '', [t]))));
    if (!r.lineas.length && !r.atacado.length) cuerpo.push(el('p', 'cq-nota', ['Sin novedades.']));
    fase('resumen'); pintarPie();
    abrirModal(r.atacado.length ? `¡Te han atacado! Turno ${e.turno}` : `Empieza tu turno ${e.turno}`, cuerpo, [['Seguir', () => { cerrarModal(); fase('libre'); pintarPie(); const p = R.poblado(ui.estado, humano()); if (ui.abierto && p) vista.seguir(p.fila, p.columna); }, 'btn btn--ancho']], 'resumen');
  }

  function ayudaHoja() {
    abrirModal('Cómo se juega Conquista', [el('ul', 'cq-lista cq-lista--ayuda', [
      `Gana quien destruya el Poblado rival. Si se llega al turno ${TURNO_LIMITE}, gana quien tenga más puntos (edad, edificios y tropa).`,
      'Toca un aldeano y luego una casilla azul (puedes «Deshacer movimiento»). Si lo dejas sobre un árbol, una reserva de comida o junto a una cantera, recoge solo cada turno hasta que lo muevas.',
      'Con un aldeano elegido, «Construir» marca en verde dónde puedes levantar: a 4 casillas o menos de un edificio tuyo (torres y empalizadas, también donde llegue el aldeano). Si queda lejos, va andando solo. Más aldeanos juntos terminan antes.',
      'Toca tu Poblado para reclutar aldeanos o avanzar de edad; el Cuartel recluta tropa. «Seguir reclutando» repite la orden solo.',
      'Los aldeanos no atacan ni se defienden: escóltalos. Las torres, la de vigía del centro incluida, dan alcance y defensa a quien las ocupa.',
      'Arrastra el mapa con el dedo, pellizca para acercar y toca el minimapa para saltar. «Siguiente» te lleva a quien aún no ha actuado.',
    ].map((t) => el('li', '', [t])))], [['Entendido', () => cerrarModal(), 'btn btn--ancho']], 'ayuda');
  }
  function menuHoja() {
    abrirModal('Menú de Conquista', [], [
      ['Seguir jugando', () => cerrarModal(), 'btn btn--ancho'],
      ['Volver a la portada', () => { cerrarModal(); salir(); }, 'btn btn--sec btn--ancho'],
      ['Abandonar partida', () => abrirModal('¿Abandonar?', [el('p', 'cq-texto', ['Se borra la partida guardada y no se puede recuperar.'])], [['Sí, abandonar', () => { guardado.borrar(); cerrarModal(); salir(); }, 'btn btn--peligro btn--ancho'], ['No, seguir jugando', () => cerrarModal(), 'btn btn--sec btn--ancho']], 'abandonar'), 'btn btn--peligro btn--ancho'],
    ], 'menu');
  }

  function mostrarFin() {
    const e = ui.estado;
    fase('fin'); quitarFlotante(); callar();
    guardado.borrar();
    const gana = e.ganador === humano();
    const titulo = e.ganador === 'empate' ? 'Empate' : gana ? '¡Victoria!' : 'Derrota';
    const motivo = e.motivoFin === 'poblado'
      ? (gana ? 'Has destruido el Poblado rival.' : 'Han destruido tu Poblado.')
      : `Se ha llegado al turno ${TURNO_LIMITE}. Puntos: tú ${R.puntos(e, humano())}, rival ${R.puntos(e, e.bandoMaquina)}.`;
    const mios = R.unidadesDe(e, humano()), suyos = R.unidadesDe(e, e.bandoMaquina);
    const datos = el('ul', 'cq-lista', [
      `Duración: ${Math.min(e.turno, TURNO_LIMITE)} ${e.turno === 1 ? 'turno' : 'turnos'}.`,
      `Tú: ${CIVILIZACIONES[humano()].edades[R.edadDe(e, humano()) - 1]} · tropa viva ${mios.filter(R.esSoldado).length} · aldeanos ${mios.filter(R.esAldeano).length}.`,
      `Rival: ${CIVILIZACIONES[e.bandoMaquina].edades[R.edadDe(e, e.bandoMaquina) - 1]} · tropa viva ${suyos.filter(R.esSoldado).length} · aldeanos ${suyos.filter(R.esAldeano).length}.`,
    ].map((t) => el('li', '', [t])));
    abrirModal(titulo, [el('p', 'cq-texto', [motivo]), datos], [['Jugar otra vez', () => { cerrarModal(); mostrarPortada(); }, 'btn btn--ancho'], ['Volver al inicio', () => { cerrarModal(); salir(); }, 'btn btn--sec btn--ancho']], 'final');
    refrescar();
  }

  // ---------------------------------------------------------------
  // Portada de Conquista y arranque de partidas
  // ---------------------------------------------------------------
  function mostrarPortada() {
    cerrarModal(); quitarFlotante(); fase('portada');
    portada.hidden = false; portada.textContent = '';
    const guardada = guardado.leer();
    const caja = el('div', 'previa__caja cq-portada__caja', [
      el('div', 'previa__titulo', [el('h1', '', ['Conquista']), el('p', 'previa__lema', ['Prototipo: recoge, construye y avanza de edad por turnos'])]),
    ]);
    if (guardada) {
      const d = R.descripcionPartida(guardada);
      caja.append(el('button', 'btn btn--ancho', ['Continuar partida'], { type: 'button', 'data-cq': 'continuar' }), el('p', 'previa__ayuda', [`${d.bando} · turno ${d.turno} · ${d.turnoDe}`]));
    }
    caja.append(
      el('p', 'previa__sub', [guardada ? 'O empieza otra (borra la guardada):' : 'Elige tu bando. Empiezas tú.']),
      el('button', 'btn btn--ancho', ['Jugar con Roma'], { type: 'button', 'data-cq': 'nueva-romanos' }),
      el('button', 'btn btn--ancho', ['Jugar con los mexicas'], { type: 'button', 'data-cq': 'nueva-mexicas' }),
      el('button', 'btn btn--sec btn--ancho', ['Volver'], { type: 'button', 'data-cq': 'salir' }),
    );
    if (notaPortada) { caja.append(el('p', 'previa__nota', [notaPortada], { role: 'status' })); notaPortada = ''; }
    portada.append(caja);
  }
  function empezar(estado) {
    ui.estado = estado; ui.repetir = false; ui.siguienteIdx = -1; ui.ocupado = false; ui.saltar = false; ui.ordenes = 0;
    portada.hidden = true; cerrarModal(); limpiarSeleccion();
    vista.soltarAnimaciones();
    vista.fijarGiro(estado.bandoJugador === 'mexicas');
    fase('libre');
    vista.ajustar();
    refrescar(); marcarEstados();
    const p = R.poblado(estado, humano());
    vista.centrarEn(p.fila, p.columna, 48);
    guardar();
    if (estado.bandoActivo !== estado.bandoJugador) turnoMaquina(estado.bandoActivo);
    else decir('Toca un aldeano y luego una casilla azul, o toca tu Poblado.', 4200);
  }
  const semillaNueva = () => ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 1;
  function nueva(bando, semilla = semillaNueva()) { guardado.borrar(); empezar(R.crearPartida({ bandoJugador: bando, semilla })); }
  // Si hay una partida guardada, empezar otra la borraría: se pregunta antes (un toque sin querer no debe costar la partida).
  function pedirNueva(bando) {
    if (!guardado.leer()) { nueva(bando); return; }
    abrirModal('¿Empezar otra partida?', [el('p', 'cq-texto', ['Tienes una partida guardada. Si empiezas otra, se borra y no se puede recuperar.'])], [
      ['No, volver', () => cerrarModal(), 'btn btn--ancho'],
      ['Sí, empezar otra', () => { cerrarModal(); nueva(bando); }, 'btn btn--sec btn--ancho'],
    ], 'confirmar-nueva');
  }
  function continuar() { const e = guardado.leer(); if (!e) { mostrarPortada(); return; } empezar(e); }
  function salir() { ui.abierto = false; limpiarSeleccion(); cont.hidden = true; alSalir(); }

  // ---------------------------------------------------------------
  // Botones y teclado
  // ---------------------------------------------------------------
  cont.addEventListener('click', (ev) => {
    const b = ev.target instanceof Element ? ev.target.closest('[data-cq]') : null;
    if (!b) return;
    switch (b.dataset.cq) {
      case 'menu': if (ui.fase === 'portada') break; if (ui.ocupado) { decir('Espera a que termine la jugada.'); break; } menuHoja(); break;
      case 'ayuda': ayudaHoja(); break;
      case 'rapido': ui.rapido = !ui.rapido; vista.fijarVelocidad(ui.rapido ? 2.5 : 1); botRapido.setAttribute('aria-pressed', String(ui.rapido)); botRapido.textContent = ui.rapido ? 'Rápido ×2 (sí)' : 'Rápido ×2'; break;
      case 'siguiente': siguiente(); break;
      case 'terminar': pedirTerminar(); break;
      case 'continuar': continuar(); break;
      case 'nueva-romanos': pedirNueva('romanos'); break;
      case 'nueva-mexicas': pedirNueva('mexicas'); break;
      case 'salir': salir(); break;
      default: break;
    }
  });
  // Va en la fase de captura y corta las teclas que usa, para que el modo batalla (que escucha las mismas) no las reciba mientras se juega a Conquista.
  window.addEventListener('keydown', (ev) => {
    if (!ui.abierto || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    if (['Escape', 'Enter', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 't', '0'].includes(ev.key)) ev.stopPropagation();
    if (ev.key === 'Escape') {
      if (modalAbierto) { if (!['final', 'resumen'].includes(modalAbierto.dataset.modal)) cerrarModal(); ev.preventDefault(); return; }
      if (['construir', 'ataque', 'unidad', 'edificio'].includes(ui.fase)) { limpiarSeleccion(); fase('libre'); ev.preventDefault(); }
    } else if (ev.key === 'Enter' && !(ev.target instanceof HTMLElement && ev.target.closest('button')) && !modalAbierto && esMiTurno() && !ui.ocupado && ui.fase !== 'resumen') {
      siguiente(); ev.preventDefault();
    } else if (ev.key === 't' && !modalAbierto && esMiTurno()) { pedirTerminar(); }
  }, true);

  // ---------------------------------------------------------------
  // Entrada y atajos de depuración (los usan las pruebas en el navegador)
  // ---------------------------------------------------------------
  return {
    abrir({ empezarYa = null, semilla } = {}) {
      cont.hidden = false; ui.abierto = true;
      // El foco del teclado pasa a esta pantalla (si no, se queda en un botón de la portada de debajo y Enter lo pulsaría a él).
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      cont.tabIndex = -1; cont.focus({ preventScroll: true });
      vista.ajustar();
      if (empezarYa === 'romanos' || empezarYa === 'mexicas') { nueva(empezarYa, semilla); return; }
      mostrarPortada();
    },
    cerrar: salir,
    get estado() { return ui.estado; },
    ui, vista, refrescar, ejecutar, tocar, elegirUnidad, elegirEdificio, empezar, mostrarFin, mostrarResumen, terminarTurno, pedirTerminar, COLOR_BANDO,
  };
}

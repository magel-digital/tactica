// Interfaz de texto y botones (HTML) que flota sobre el tablero: indicador de turno, tarjeta corta junto a la unidad,
// menú de acciones junto a ella, previsión de combate entre los dos contendientes, ficha completa (solo si se pide),
// pista breve, carteles pasajeros, avisos, ayuda ilustrada, pantalla de inicio, menú de la partida y pantalla final.
// Para quién: la persona que juega (táctil primero: botones de al menos 44 px). Módulo: vista.
// Solo pinta lo que le dice el controlador (no calcula reglas). Las tarjetas se anclan a la posición en pantalla de la
// unidad (lo da `conAnclas`, que se rellena desde main.js con la escena) y se recolocan cuando la cámara se mueve.

import { dibujarFigura } from './pixel.js';
import { elegirPosicion, puntaDelMenu, cruzan } from './colocacion.js';
import { urlMiniatura, urlRetrato, urlUi, urlIconoArma, urlIconoEstado } from './arte.js';
import { nombreBando, datosAyuda, datosComoSeJuegaNuevo, MARCA_MOTIVO, idRetrato } from './fichas.js';
import { NOMBRE_JUEGO, LEMA_JUEGO } from './nombre.js';
import { iconoObjeto } from './iconos-objeto.js';
import { opcionesDePartidaNueva } from './partida-nueva.js';
import { NIVELES } from '../reglas/datos.js';

const NIVEL_TALENTO = NIVELES.nivelTalento;

// Escapa texto para meterlo en HTML sin sorpresas.
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------------------------------------------------------------
// Piezas de dibujo: retratos, iconos, barra de vida
// ---------------------------------------------------------------
// Dibujo de código de una figura como imagen (el de reserva si la imagen no carga; se guarda para no dibujarlo cada vez).
const iconos = new Map();
function iconoDeCodigo(u) {
  const k = `${u.tipo}:${u.rango}`;
  if (!iconos.has(k)) iconos.set(k, dibujarFigura(u).toDataURL());
  return iconos.get(k);
}

// Miniatura cuadrada (cara) o retrato entero de una unidad. Llevan sus datos para que, si no cargan, el listener de
// «error» de crearHud ponga el dibujo de código de la figura.
function retrato(u, { grande = false, lado = 56 } = {}) {
  const id = u.retrato ?? idRetrato(u.tipo, u.rango);
  const datos = `data-tipo="${esc(u.tipo)}" data-bando="${esc(u.bando)}" data-rango="${esc(u.rango)}"`;
  return grande
    ? `<img class="retrato retrato--grande" src="${urlRetrato(id)}" alt="" width="${lado}" height="${Math.round((lado * 4) / 3)}" ${datos}>`
    : `<img class="retrato" src="${urlMiniatura(id)}" alt="" width="${lado}" height="${lado}" ${datos}>`;
}
const iconoArma = (armaId, lado = 26) => `<img class="icono" src="${urlIconoArma(armaId)}" alt="" height="${lado}">`;
const iconoEstado = (nombre, lado = 26) => `<img class="icono" src="${urlIconoEstado(nombre)}" alt="" height="${lado}">`;
const FORMA_ICONO = { pie: 'a-pie', acorazado: 'acorazado', montado: 'montado', volador: 'volador' };

// Barra de vida con marco, relleno que cambia de color y la cifra al lado (nunca solo color).
function barraPv(pv, pvMax) {
  const f = Math.max(0, Math.min(1, pv / pvMax));
  const nivel = f > 0.5 ? 'alto' : f > 0.25 ? 'medio' : 'bajo';
  return `<span class="barra-vida"><span class="barra" role="img" aria-label="Vida ${pv} de ${pvMax}"><span class="barra__relleno barra__relleno--${nivel}" style="width:${Math.round(f * 100)}%"></span></span><span class="barra__num">${pv}/${pvMax}</span></span>`;
}

// Iconos de los botones de acción (las acciones de verdad; las facultades NO son botones).
const ICONO_ACCION = { capturar: 'fuerza', orden: 'rango', esperar: 'espera' };
function iconoDeAccion(id, ficha, icono = null) {
  if (icono) return icono.tipo === 'objeto' ? iconoObjeto(icono.id) : iconoArma(icono.id);
  if (id === 'atacar' || id === 'equipar') return iconoArma(ficha?.arma?.id ?? 'gladius');
  if (id === 'objeto') return iconoObjeto('bolsa');
  if (id === 'intercambiar') return iconoObjeto('intercambio');
  if (id === 'curar') return `<img class="icono" src="${urlUi('arma-incensario')}" alt="" height="26">`;
  if (ICONO_ACCION[id]) return iconoEstado(ICONO_ACCION[id]);
  return '';
}

// Los seis números clave con su icono y una palabra clara debajo (sin siglas).
function chipsDe(f) {
  // Con el reglamento «con niveles y azar» la fuerza, la defensa, etc. salen en el bloque de las nueve estadísticas.
  const lista = f.campana ? [[FORMA_ICONO[f.seMueve] ?? 'a-pie', 'Movimiento', f.mov], ['alcance', 'Alcance', f.alcanceTexto]] : [
    ['fuerza', 'Fuerza', f.fue], ['defensa', 'Defensa', f.def], ['resistencia', 'Res. mágica', f.res],
    ['velocidad', 'Velocidad', f.vel], [FORMA_ICONO[f.seMueve] ?? 'a-pie', 'Movimiento', f.mov], ['alcance', 'Alcance', f.alcanceTexto],
  ];
  return `<ul class="chips">${lista.map(([ic, et, v]) => `<li class="chip" aria-label="${et} ${esc(v)}">${iconoEstado(ic, 28)}<b>${esc(v)}</b><span>${et}</span></li>`).join('')}</ul>`;
}

// ---------------------------------------------------------------
// Crear el HUD sobre los elementos de index.html
// ---------------------------------------------------------------
export function crearHud(raiz, { velocidad = 1, reducirMovimiento = false } = {}) {
  const $ = (id) => raiz.querySelector(id);
  const cabecera = $('#turno');
  const botonTurno = $('#btn-terminar');
  const panel = $('#panel');
  const cartelEl = $('#cartel');
  const avisoEl = $('#aviso');
  const previaEl = $('#previa');
  const finalEl = $('#final');
  let alPulsar = () => {};
  let usaTeclado = false;
  let temporizadorAviso = 0;
  let anclas = null;
  if (reducirMovimiento) raiz.classList.add('quieto');

  // El nombre del juego sale de un solo sitio (nombre.js).
  document.title = NOMBRE_JUEGO;
  for (const e of raiz.querySelectorAll('[data-nombre]')) e.textContent = NOMBRE_JUEGO;
  $('#lema-previa').textContent = LEMA_JUEGO;
  document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute('content', NOMBRE_JUEGO);

  // Todos los botones llevan data-accion; un único escuchador los recoge. Las acciones propias de la ficha se resuelven aquí.
  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('[data-accion]');
    if (!b || b.disabled) return;
    if (b.dataset.accion === 'verFicha') { abrirFicha(); return; }
    if (b.dataset.accion === 'cerrarFicha') { cerrarFicha(); return; }
    if (b.dataset.accion === 'cerrarTarjeta') { cerrarTarjeta(); return; }
    if (b.dataset.accion === 'nivelInicial') { elegirNivelInicial(Number(b.dataset.valor)); return; }
    alPulsar(b.dataset.accion, b.dataset);
  });
  window.addEventListener('keydown', () => { usaTeclado = true; });
  window.addEventListener('pointerdown', () => { usaTeclado = false; });

  // ---------------------------------------------------------------
  // Cabecera flotante: emblema y de quién es el turno
  // ---------------------------------------------------------------
  const emblema = (bando) => urlUi(bando === 'mexicas' ? 'emblema-mexica' : 'emblema-roma');
  function pintarCabecera(info) {
    cabecera.className = `turno turno--${info.bando}`;
    cabecera.innerHTML = info.ganador
      ? `<span class="turno__texto"><strong>Partida terminada</strong></span>`
      : `<img class="turno__emblema" src="${emblema(info.bando)}" alt="" height="34"><span class="turno__texto"><span class="turno__num">Turno ${info.numero}</span><strong>${info.maquina ? `Turno de ${esc(info.bandoNombre)}` : `Tu turno · ${esc(info.bandoNombre)}`}</strong></span>${info.maquina && !info.ganador ? '<span class="giro" aria-hidden="true"></span>' : ''}`;
    botonTurno.disabled = info.maquina || !!info.ganador;
  }
  // Cabecera de la pantalla previa: sin turno todavía.
  function cabeceraNeutra() {
    cabecera.className = 'turno turno--vacio';
    cabecera.innerHTML = '';
    botonTurno.disabled = true;
  }

  // ---------------------------------------------------------------
  // Colocar tarjetas flotantes junto a su unidad sin tapar sus casillas
  // ---------------------------------------------------------------
  let flotantes = []; // { el, anclas: () => [[x, y]...] }
  const margen = () => {
    const cs = getComputedStyle(raiz);
    const num = (v) => parseFloat(cs.getPropertyValue(v)) || 0;
    return { arriba: 62 + num('--seg-arriba'), abajo: 66 + num('--seg-abajo'), izq: 8 + num('--seg-izq'), der: 8 + num('--seg-der') };
  };
  // Coloca una tarjeta flotante junto a su unidad (la decisión la toma colocacion.js; aquí solo se miden y se aplican los estilos).
  function colocar(el, puntos, op = {}) {
    const W = window.innerWidth, H = window.innerHeight, m = margen();
    const fijos = [...raiz.querySelectorAll('#cabecera > *, .flota--abajo > *')]
      .filter((n) => getComputedStyle(n).visibility !== 'hidden')
      .map((n) => n.getBoundingClientRect()).filter((q) => q.width > 0)
      .map((q) => ({ x0: q.left, x1: q.right, y0: q.top, y1: q.bottom }));
    const medir = (disp) => { if (op.menu || op.tarjeta) el.dataset.disp = disp; return [Math.max(el.offsetWidth, el.scrollWidth), Math.max(el.offsetHeight, el.scrollHeight)]; }; // scroll*: cuenta también lo que desborda la placa
    const sel = elegirPosicion({
      W, H, margen: m, celda: anclas?.tam?.() ?? 48, puntos, medir, fijos, menu: !!op.menu,
      tarjeta: !!op.tarjeta, marcas: anclas?.marcas?.() ?? [], unidades: anclas?.unidades?.() ?? [], protegidos: op.objetivos?.() ?? [],
    });
    if (op.menu || op.tarjeta) el.dataset.disp = sel.disp;
    el.style.left = `${Math.round(sel.x)}px`;
    el.style.top = `${Math.round(sel.y)}px`;
    // El globo de ayuda cede su sitio mientras la tarjeta esté encima de él.
    if (op.tarjeta) { const q = pistaEl.getBoundingClientRect(); pistaEl.classList.toggle('cede', q.width > 0 && cruzan({ x0: sel.x, x1: sel.x + sel.w, y0: sel.y, y1: sel.y + sel.h }, { x0: q.left, x1: q.right, y0: q.top, y1: q.bottom }, 4)); }
    // Punta hacia la unidad (solo en el menú).
    if (op.menu) {
      const p = puntaDelMenu(sel, puntos[0], { W, H, margenArriba: m.arriba });
      el.dataset.lado = p.lado;
      el.style.setProperty('--punta', `${p.pos}px`);
    }
  }
  function colocarTodo() {
    for (const f of flotantes) {
      if (!f.el || !f.el.isConnected) continue;
      const pts = f.anclas();
      if (pts && pts.length) colocar(f.el, pts, f.op);
    }
  }
  // Cierra solo la tarjeta de datos de la unidad elegida: la selección y las casillas marcadas siguen.
  function cerrarTarjeta() {
    const el = panel.querySelector('.flotante[data-tipo="tarjeta"]');
    if (el) { flotantes = flotantes.filter((f) => f.el !== el); el.remove(); }
    pistaEl.classList.remove('visible');
  }
  const conAnclas = (a) => { anclas = a; };
  const reposicionar = () => { if (flotantes.length) colocarTodo(); };

  // ---------------------------------------------------------------
  // Tarjetas del panel flotante
  // ---------------------------------------------------------------
  let ultimaFicha = null;
  let idTarjeta = null; // para no repetir la animación de entrada si es la misma unidad

  // Usos que le quedan al arma: «37/40 usos», con aviso claro si quedan pocos o si está mellada (nunca solo con color).
  function insigniaUsos(a) {
    if (a.estado === 'sin-desgaste') return '';
    const texto = a.mellada ? 'Mellada: −3 de daño' : a.pocos ? `¡Pocos usos! ${a.usos}/${a.usosMax}` : `${a.usos}/${a.usosMax} usos`;
    return `<span class="usos usos--${a.estado}" aria-label="${esc(a.textoUsos)}">${a.mellada || a.pocos ? '<b class="alerta" aria-hidden="true">!</b>' : ''}${esc(texto)}</span>`;
  }

  // Marca de la obsidiana mexica (+1 de poder y menos usos): texto y no solo color, con la explicación en el título.
  const marcaObsidiana = (a) => (a.obsidiana ? `<span class="obsidiana" title="${esc(a.textoObsidiana)}" aria-label="${esc(a.textoObsidiana)}">Obsidiana +${a.obsidianaPoder}</span>` : '');

  // Los cuatro huecos en miniatura: el arma empuñada, lo que lleva y los huecos libres.
  function mochilaMini(eq) {
    if (!eq) return '';
    const celdas = [`<span class="hueco hueco--arma" title="${esc(eq.arma.nombre)}">${iconoArma(eq.arma.id, 16)}</span>`];
    for (const it of eq.mochila) celdas.push(`<span class="hueco" title="${esc(it.nombre)}">${it.tipo === 'arma' ? iconoArma(it.id, 16) : iconoObjeto(it.id, 16)}</span>`);
    for (let i = 0; i < eq.libres; i++) celdas.push('<span class="hueco hueco--libre" aria-hidden="true"></span>');
    return `<span class="mochila-mini" role="img" aria-label="Equipo: ${esc([eq.arma.nombre, ...eq.mochila.map((i) => i.nombre)].join(', '))}; ${eq.libres} huecos libres">${celdas.join('')}</span>`;
  }

  // Tarjeta corta: retrato pequeño, nombre, vida, arma con sus usos y equipo. Tocarla abre la ficha completa.
  function tarjetaCorta(f, { cerrar = null } = {}) {
    return `<div class="tarjeta tarjeta--${f.bando}">
      <button type="button" class="tarjeta__abrir" data-accion="verFicha" aria-label="Ver la ficha completa de ${esc(f.nombre)}">
        ${retrato(f, { lado: 52 })}
        <span class="tarjeta__datos">
          <span class="tarjeta__titulo"><strong>${esc(f.nombre)}</strong><span class="rango rango--${f.rango}">Rango ${f.rango}</span>${f.campana ? `<span class="nivel" aria-label="Nivel ${f.campana.nivel}">Nv ${f.campana.nivel}</span>` : ''}</span>
          ${barraPv(f.pv, f.pvMax)}
          <span class="tarjeta__equipo"><span class="tarjeta__arma">${iconoArma(f.arma.id, 22)}<span>${esc(f.arma.nombre)}</span></span>${insigniaUsos(f.arma)}${marcaObsidiana(f.arma)}</span>
          ${mochilaMini(f.equipo)}
        </span>
      </button>
      ${cerrar ? `<button type="button" class="tarjeta__cerrar" data-accion="${esc(cerrar.id)}" aria-label="${esc(cerrar.texto)} la unidad" title="${esc(cerrar.texto)}"><span aria-hidden="true">✕</span></button>` : ''}
    </div>`;
  }

  // Solo las acciones de verdad son botones (Atacar, Capturar, Orden, Curar, Esperar, Cancelar).
  function botonesAccion(lista, ficha) {
    return `<div class="acciones" role="group" aria-label="Acciones de ${esc(ficha?.nombre ?? 'la unidad')}">${lista.map((b) => `<button type="button" class="btn accion${b.secundario ? ' btn--sec' : ''}" data-accion="${esc(b.id)}">${iconoDeAccion(b.id, ficha, b.icono)}<span>${esc(b.texto)}${b.detalle ? ` <small>${esc(b.detalle)}</small>` : ''}${b.n > 1 ? ` <small>(${b.n})</small>` : ''}</span></button>`).join('')}</div>`;
  }

  // Facultad del arma: siempre etiquetada como pasiva (no es una acción).
  function bloqueFacultad(f) {
    const fac = f.facultad;
    if (!fac.texto) return '';
    return `<div class="pasiva"><span class="pasiva__etiqueta">${fac.nombre ? 'Facultad del arma · pasiva' : 'Cómo ataca'}</span><p>${fac.nombre ? `<b>${esc(fac.nombre)}.</b> ` : ''}${esc(fac.texto)}</p></div>`;
  }

  // Barra de usos del arma con su texto y, si hace falta, el aviso (nunca solo color).
  function barraUsos(a) {
    if (a.estado === 'sin-desgaste') return '<p class="ficha__linea ficha__linea--suave">La magia no se desgasta.</p>';
    const nota = a.obsidiana ? `<p class="ficha__linea ficha__linea--suave">${esc(a.textoObsidiana)}</p>` : '';
    const f = Math.max(0, Math.min(1, a.usos / a.usosMax));
    const aviso = a.mellada ? '<p class="aviso-usos aviso-usos--mellada"><b class="alerta" aria-hidden="true">!</b> Arma mellada: hace 3 menos de daño y no tiene su facultad.</p>'
      : a.pocos ? `<p class="aviso-usos aviso-usos--pocos"><b class="alerta" aria-hidden="true">!</b> Le quedan pocos usos (${a.usos}): se mellará pronto.</p>` : '';
    return `<div class="usos-barra usos-barra--${a.estado}"><span class="barra" role="img" aria-label="${esc(a.textoUsos)}"><span class="barra__relleno" style="width:${Math.round(f * 100)}%"></span></span><span class="barra__num">${a.mellada ? 'Mellada' : `${a.usos}/${a.usosMax} usos`}</span></div>${aviso}${nota}`;
  }

  // Los cuatro huecos del equipo: el arma empuñada, lo que lleva y los huecos libres, con lo que hace cada cosa.
  function inventarioCompleto(eq) {
    if (!eq) return '';
    const hueco = (icono, nombre, detalle, extra = '') => `<li class="casilla-equipo${extra}">${icono}<span><b>${esc(nombre)}</b><small>${esc(detalle)}</small></span></li>`;
    const filas = [hueco(iconoArma(eq.arma.id, 28), eq.arma.nombre, `Empuñada · ${eq.arma.textoUsos || 'No se desgasta'}`, ' casilla-equipo--arma')];
    for (const it of eq.mochila) filas.push(hueco(it.tipo === 'arma' ? iconoArma(it.id, 28) : iconoObjeto(it.id, 28), it.nombre, it.texto));
    for (let i = 0; i < eq.libres; i++) filas.push('<li class="casilla-equipo casilla-equipo--libre"><span class="hueco-vacio" aria-hidden="true"></span><span><small>Hueco libre</small></span></li>');
    return `<h3 class="ficha__subtitulo">Equipo · ${eq.ocupados} de ${eq.huecos} huecos</h3><ul class="equipo">${filas.join('')}</ul>`;
  }

  // Reglamento «con niveles y azar»: nivel, barra de experiencia, las nueve estadísticas con su nombre, talento y evolución.
  function bloqueCampana(f) {
    const c = f.campana;
    const pct = c.nivelMaximo ? 100 : Math.max(0, Math.min(100, Math.round((c.xp / c.xpMax) * 100)));
    const nueve = c.estadisticas.map((e) => `<li class="est"><span class="est__sigla">${esc(e.sigla)}</span><b>${esc(e.valor)}</b><small>${esc(e.nombre)}</small></li>`).join('');
    const talento = c.talento ? `<p class="ficha__linea"><span><b>Talento: ${esc(c.talento.nombre)}.</b> ${esc(c.talento.texto)}</span></p>`
      : c.talentoPendiente ? '<p class="ficha__linea ficha__linea--oro">Tiene un talento por elegir: se te ofrece tras tu próxima acción.</p>'
        : `<p class="ficha__linea ficha__linea--suave">Sin talento todavía (se elige en el nivel ${NIVEL_TALENTO}).</p>`;
    const evo = c.textoEvolucion ? `<p class="ficha__linea ${c.evolucion?.puede ? 'ficha__linea--oro' : 'ficha__linea--suave'}">${esc(c.textoEvolucion)}</p>` : '';
    return `<div class="nivelbloque"><p class="nivelbloque__linea"><strong>Nivel ${c.nivel}</strong><span>${c.nivelMaximo ? 'Nivel máximo' : `Experiencia ${c.xp} de ${c.xpMax}`}</span></p>
      <span class="barra" role="img" aria-label="Experiencia ${c.xp} de ${c.xpMax}"><span class="barra__relleno barra__relleno--xp" style="width:${pct}%"></span></span></div>
      <ul class="nueve" aria-label="Estadísticas">${nueve}</ul>${talento}${evo}`;
  }

  // Ficha completa (solo si se pide): retrato grande, números con iconos, arma, facultad pasiva y forma de moverse.
  function fichaCompleta(f) {
    const prog = f.progreso;
    return `<div class="ficha ficha--${f.bando}">
      <div class="ficha__cabeza">
        ${retrato(f, { grande: true, lado: 108 })}
        <div class="ficha__titulos">
          <h2>${esc(f.nombre)}</h2>
          <p class="ficha__rangos"><span class="rango rango--${f.rango}">Rango ${f.rango}</span><span class="bando bando--${f.bando}"><img src="${emblema(f.bando)}" alt="" height="16"> ${esc(f.bandoNombre)}</span><span class="papel">${esc(f.papel)}</span></p>
          ${barraPv(f.pv, f.pvMax)}
        </div>
      </div>
      ${f.campana ? bloqueCampana(f) : ''}
      ${chipsDe(f)}
      <div class="ficha__arma">${iconoArma(f.arma.id, 34)}<div><b>${esc(f.arma.nombre)}</b><span> · ${esc(f.arma.categoriaNombre)}${f.arma.estado !== 'sin-desgaste' ? ` · ${esc(f.arma.calidadNombre)}${f.arma.poder - f.arma.obsidianaPoder ? ` (+${f.arma.poder - f.arma.obsidianaPoder})` : ''}${f.arma.obsidiana ? ` · Obsidiana (+${f.arma.obsidianaPoder})` : ''}` : ''}</span></div></div>
      ${barraUsos(f.arma)}
      ${bloqueFacultad(f)}
      ${inventarioCompleto(f.equipo)}
      <div class="ficha__arma">${iconoEstado(FORMA_ICONO[f.seMueve] ?? 'a-pie', 30)}<div><b>${esc(f.seMueveNombre)}</b><span> · ${esc(f.costes)}</span></div></div>
      ${f.campana ? '' : `<p class="ficha__linea">${iconoEstado('rango', 20)} ${esc(prog.etiqueta)}: ${esc(prog.texto)}</p>`}
      ${f.situacion && f.situacion !== 'Lista para actuar' ? `<p class="ficha__linea ficha__linea--suave">${esc(f.situacion)}</p>` : ''}
      ${f.gemelo ? `<p class="ficha__linea ficha__linea--oro">${esc(f.gemelo)}</p>` : ''}
    </div>
    <button type="button" class="btn btn--ancho" data-accion="cerrarFicha">Cerrar</button>`;
  }
  const fichaEl = $('#ficha-completa');
  let focoFicha = null;
  function abrirFicha() {
    if (!ultimaFicha) return;
    $('#ficha-contenido').innerHTML = fichaCompleta(ultimaFicha);
    focoFicha = document.activeElement;
    fichaEl.hidden = false;
    fichaEl.querySelector('button').focus({ preventScroll: true });
  }
  function cerrarFicha() {
    fichaEl.hidden = true;
    if (focoFicha?.focus && focoFicha.isConnected) focoFicha.focus({ preventScroll: true });
    focoFicha = null;
  }
  fichaEl.addEventListener('click', (e) => { if (e.target === fichaEl) cerrarFicha(); });
  fichaEl.addEventListener('keydown', (e) => { if (e.key === 'Tab') { e.preventDefault(); fichaEl.querySelector('button').focus(); } });

  // Previsión de combate: retrato de cada uno, daño que hace, vida resultante, triángulo, facultades pasivas y motivos.
  function motivo(m) {
    const marca = MARCA_MOTIVO[m.clase];
    return `<li class="motivo motivo--${m.clase}"><span class="motivo__marca" aria-hidden="true">${marca.simbolo}</span>${marca.texto ? `<span class="sr">${marca.texto}: </span>` : ''}${esc(m.texto)}</li>`;
  }
  // Lo que le pasa al arma de ese lado en el combate: usos antes y después, si ya está mellada o se mellará.
  function usosDeLado(x) {
    if (x.usosAntes === null || x.usosAntes === undefined) return '';
    if (x.melladaAntes) return '<span class="lado__usos lado__usos--mellada"><b class="alerta" aria-hidden="true">!</b> Arma mellada: −3 de daño</span>';
    const resto = x.melladaTras ? '<span class="lado__usos lado__usos--mellada"><b class="alerta" aria-hidden="true">!</b> Se mellará</span>' : '';
    return `<span class="lado__usos">Usos ${x.usosAntes} → <b>${x.usosFinal}</b></span>${resto}`;
  }
  // Reglamento «con niveles y azar»: acierto, crítico y daño medio esperado de ese lado (con la palabra, nunca solo color).
  function probabilidades(x) {
    if (x.acierto === undefined) return '';
    const esp = x.esperado === undefined ? '' : `<span class="lado__prob">Daño medio <b>${String(Math.round(x.esperado * 10) / 10).replace('.', ',')}</b></span>`;
    return `<span class="lado__prob">Acierto <b>${x.acierto}\u00a0%</b> · Crítico <b>${x.critico}\u00a0%</b></span>${esp}`;
  }
  function ladoDuelo(x, rol) {
    const tri = x.triangulo === 'ventaja' ? '<span class="insignia insignia--bueno">▲ Ventaja de arma</span>' : x.triangulo === 'desventaja' ? '<span class="insignia insignia--malo">▼ Desventaja de arma</span>' : '';
    return `<div class="lado lado--${x.bando}">
      <span class="lado__rol">${rol}</span>
      ${retrato(x, { lado: 60 })}
      <strong>${esc(x.nombre)}</strong>
      ${barraPv(x.pvFinal, x.pvMax)}
      <span class="lado__pv">Vida ${x.pvAntes} → <b class="${x.pvFinal < x.pvAntes ? 'baja' : ''}">${x.pvFinal}</b></span>
      ${probabilidades(x)}
      <span class="lado__dano">${iconoEstado('fuerza', 20)} Hace <b>${x.hace}</b>${x.acierto !== undefined && x.danoCritico !== undefined && x.danoCritico !== x.hace ? ` <small>(crítico ${x.danoCritico})</small>` : ''}</span>
      ${usosDeLado(x)}
      ${x.cae ? `<em class="cae">${x.capturado ? 'Queda capturado' : 'Cae'}</em>` : ''}
      ${tri}
    </div>`;
  }
  function prevision(p) {
    const golpes = p.golpes.map((g) => `<li class="golpe golpe--${g.bandoQuien}">
        <div class="golpe__linea"><span class="golpe__rotulo">${esc(g.rotulo)}</span> <b>${esc(g.quien)}</b> hace <b class="golpe__dano">${g.dano}</b>${g.acierto !== undefined ? ` <small>(acierta el ${g.acierto} %, crítico ${g.critico} %)</small>` : ''}${g.gemelo ? ' <em class="oro">(Gemelo inmortal)</em>' : ''}${g.captura ? ' <em class="oro">(captura)</em>' : g.derriba ? ' <em class="cae">(derriba)</em>' : ''}</div>
        ${g.facultades.length ? `<ul class="motivos">${g.facultades.map((f) => `<li class="motivo motivo--pasiva${f.aplica ? ' motivo--aplica' : ''}"><span class="motivo__marca" aria-hidden="true">${f.aplica ? '✓' : '–'}</span><span class="pasiva__tag">Pasiva</span> ${esc(f.texto)}${f.aplica ? '' : ' <span class="sr">(no se aplica)</span>'}</li>`).join('')}</ul>` : ''}
        ${g.motivos.length ? `<ul class="motivos">${g.motivos.map(motivo).join('')}</ul>` : ''}
      </li>`).join('');
    // Facultades pasivas de quien ataca, a la vista sin abrir el detalle (aplica o no y por qué).
    const resumenPasivas = (p.golpes[0]?.facultades ?? []).map((f) => `<p class="motivo motivo--pasiva${f.aplica ? ' motivo--aplica' : ''}"><span class="motivo__marca" aria-hidden="true">${f.aplica ? '✓' : '–'}</span><span class="pasiva__tag">Pasiva</span> ${esc(f.texto)}</p>`).join('');
    return `<div class="duelo">${ladoDuelo(p.atacante, 'Atacas')}<span class="duelo__vs" aria-hidden="true">⚔</span>${ladoDuelo(p.defensor, 'Defiende')}</div>
      ${resumenPasivas}
      <details class="golpes-detalle"><summary>Detalle de los golpes</summary><ol class="golpes">${golpes}</ol></details>
      ${p.contraataco ? '' : '<p class="ficha__linea ficha__linea--suave">No hay contraataque.</p>'}`;
  }

  // Una pista breve que se desvanece (no es un panel fijo).
  const pistaEl = document.createElement('div');
  pistaEl.id = 'pista'; pistaEl.className = 'pista'; pistaEl.setAttribute('role', 'status');
  $('#escenario').appendChild(pistaEl);
  let temporizadorPista = 0;
  function pista(texto) {
    clearTimeout(temporizadorPista);
    pistaEl.textContent = texto;
    pistaEl.classList.toggle('visible', !!texto);
    if (texto) temporizadorPista = setTimeout(() => pistaEl.classList.remove('visible'), 3800);
  }

  function pintarPanel(c) {
    raiz.dataset.fase = c.tipo;
    flotantes = [];
    const entradaDe = (clave) => { const a = clave === idTarjeta ? '' : ' entra'; idTarjeta = clave; return a; };
    const unidadAncla = (id) => () => { const p = anclas?.unidad?.(id); return p ? [p] : null; };
    let html = '';
    switch (c.tipo) {
      case 'ayuda': pista(c.texto); idTarjeta = null; break;
      case 'ocupado': pista(''); idTarjeta = null; break;
      case 'unidad': {
        ultimaFicha = c.ficha;
        // La X cierra solo la tarjeta (la unidad sigue elegida y sus casillas a la vista); deseleccionar es tocar fuera o «Cancelar».
        const cerrar = (c.botones ?? [])[0] ? { id: 'cerrarTarjeta', texto: 'Cerrar' } : null;
        html = `<div class="flotante${entradaDe(`u${c.ficha.id}`)}" data-tipo="tarjeta">${tarjetaCorta(c.ficha, { cerrar })}</div>`;
        flotantes.push({ anclas: unidadAncla(c.ficha.id), op: { tarjeta: true } });
        pista(c.ayuda ?? '');
        break;
      }
      case 'terreno': {
        const t = c.terreno;
        const bots = (c.botones ?? []).map((b) => `<button type="button" class="btn btn--sec accion" data-accion="${esc(b.id)}"><span>${esc(b.texto)}</span></button>`).join('');
        html = `<div class="flotante${entradaDe(`t${t.fila},${t.columna}`)}" data-tipo="terreno"><div class="tarjeta tarjeta--terreno"><strong class="terreno__nombre">${esc(t.nombre)}</strong><p>${esc(t.efecto)}</p>${t.extra ? `<p class="suave">${esc(t.extra)}</p>` : ''}${bots}</div></div>`;
        flotantes.push({ anclas: () => { const p = anclas?.casilla?.(t.fila, t.columna); return p ? [p] : null; }, op: { tarjeta: true } });
        pista('');
        break;
      }
      case 'menu':
        // Solo las acciones, pegadas a la unidad y con una punta hacia ella (la tarjeta de datos ya no hace falta: la unidad se ve).
        ultimaFicha = c.ficha;
        html = `<div class="flotante flotante--menu${entradaDe(`m${c.ficha.id}${c.titulo ? `:${c.titulo}` : ''}`)}" data-tipo="menu" data-disp="col" data-lado="">${c.titulo ? `<p class="menu__titulo">${esc(c.titulo)}</p>` : ''}${botonesAccion(c.botones ?? [], c.ficha)}<span class="punta" aria-hidden="true"></span></div>`;
        flotantes.push({ anclas: unidadAncla(c.ficha.id), op: { menu: true, objetivos: () => (c.objetivos ?? []).map((id) => anclas?.unidad?.(id)) } });
        pista('');
        break;
      case 'objetivo':
        html = `<div class="barra-objetivo entra" data-tipo="objetivo"><p>${esc(c.texto)}</p>${(c.botones ?? []).map((b) => `<button type="button" class="btn btn--sec" data-accion="${esc(b.id)}">${esc(b.texto)}</button>`).join('')}</div>`;
        idTarjeta = null; pista('');
        break;
      case 'prevision': {
        const botones = (c.botones ?? []).map((b) => `<button type="button" class="btn${b.secundario ? ' btn--sec' : ''}" data-accion="${esc(b.id)}">${esc(b.texto)}</button>`).join('');
        html = `<div class="flotante flotante--duelo${entradaDe('prev')}" data-tipo="prevision"><div class="duelo-card"><h2 class="duelo-card__titulo">Previsión del combate</h2>${prevision(c.prevision)}<div class="duelo-card__botones">${botones}</div></div></div>`;
        flotantes.push({ anclas: () => { const d = anclas?.duelo?.(); return d ? [d.atacante, d.defensor] : null; } });
        pista('');
        break;
      }
      case 'confirmar':
        html = `<div class="dialogo entra" data-tipo="confirmar" role="alertdialog" aria-label="Terminar turno"><p>${esc(c.texto)}</p><div class="dialogo__botones">${(c.botones ?? []).map((b) => `<button type="button" class="btn${b.secundario ? ' btn--sec' : ''}" data-accion="${esc(b.id)}">${esc(b.texto)}</button>`).join('')}</div></div>`;
        idTarjeta = null; pista('');
        break;
      default: idTarjeta = null;
    }
    panel.innerHTML = html;
    panel.dataset.tipo = c.tipo;
    const els = [...panel.querySelectorAll('.flotante')];
    flotantes.forEach((f, i) => { f.el = els[i]; });
    colocarTodo();
    if (usaTeclado) {
      // Solo los paneles que piden una decisión toman el foco. La tarjeta de datos (.tarjeta__abrir) NO: si lo tomara, con el teclado «Enter»
      // abriría la ficha en vez de elegir la unidad que está bajo el cursor y no habría forma de elegirla (hallazgo 1 de la ronda 1).
      const primero = panel.querySelector('.acciones button, .dialogo button, .duelo-card__botones button, .barra-objetivo button');
      if (primero) primero.focus({ preventScroll: true });
    }
  }

  // ---------------------------------------------------------------
  // Carteles pasajeros (cambio de turno, subida de rango, mítico) y avisos breves
  // ---------------------------------------------------------------
  let numeroCartel = 0;
  let ritmoCartel = 1;             // al acelerar tocando la pantalla, los carteles duran menos (o se quitan ya)
  const cartelesPendientes = new Set();
  function fijarRitmoCarteles(factor) {
    ritmoCartel = Math.max(1, factor || 1);
    if (ritmoCartel >= 3) for (const fin of [...cartelesPendientes]) fin();
  }
  function cartel({ titulo, subtitulo = '', tipo = 'normal', duracion = 1000, unidad = null }) {
    const mio = ++numeroCartel;
    cartelEl.className = `cartel cartel--${tipo}`;
    const adorno = tipo === 'romanos' || tipo === 'mexicas'
      ? `<img class="cartel__emblema" src="${emblema(tipo)}" alt="" height="72">`
      : unidad ? retrato(unidad, { lado: 72 }) : '';
    cartelEl.innerHTML = `${adorno}<strong>${esc(titulo)}</strong>${subtitulo ? `<span>${esc(subtitulo)}</span>` : ''}`;
    void cartelEl.offsetWidth; // reinicia la animación de CSS
    cartelEl.classList.add('visible');
    return new Promise((resolver) => {
      let temporizador;
      const fin = () => {
        clearTimeout(temporizador);
        cartelesPendientes.delete(fin);
        if (mio === numeroCartel) cartelEl.classList.remove('visible');
        resolver();
      };
      cartelesPendientes.add(fin);
      temporizador = setTimeout(fin, duracion / (velocidad * ritmoCartel));
    });
  }
  // El aviso y la pista del globo de ayuda ocupan el mismo sitio: mientras el aviso se ve, la pista se
  // aparta (clase `tapada`) y vuelve cuando el aviso se va, para que nunca se lean los dos textos mezclados.
  function aviso(texto) {
    avisoEl.textContent = texto;
    avisoEl.classList.add('visible');
    pistaEl.classList.add('tapada');
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(() => { avisoEl.classList.remove('visible'); pistaEl.classList.remove('tapada'); }, 2200);
  }
  // Aviso que no se apaga solo (p. ej. «se ha perdido el dibujo»); con texto vacío se quita.
  function avisoFijo(texto) {
    clearTimeout(temporizadorAviso);
    avisoEl.textContent = texto;
    avisoEl.classList.toggle('visible', !!texto);
    pistaEl.classList.toggle('tapada', !!texto);
  }

  // ---------------------------------------------------------------
  // Hoja «Cómo se juega»: lo básico, triángulo de armas, formas de moverse y terrenos (todo de datos.js)
  // ---------------------------------------------------------------
  const hojaEl = $('#hoja');
  let focoAntes = null;
  const COLOR_TERRENO = { '.': '#7fae52', B: '#2f6b3a', C: '#c0a064', A: '#3a7fc4', R: '#8a8a93', V: '#7ed3c9', P: '#9a6a3a' };
  const ARMA_DE_CATEGORIA = { espada: 'gladius', lanza: 'hasta', hacha: 'dolabra', distancia: 'arco', magia: 'rayo_jupiter' };
  function abrirAyuda() {
    const d = datosAyuda();
    $('#hoja-contenido').innerHTML = `
      <h3 class="hoja__seccion">Lo básico</h3>
      <ol class="basico">${datosComoSeJuegaNuevo().map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
      <h3 class="hoja__seccion">Triángulo de armas</h3>
      <ul class="triangulo">${d.triangulo.map((t) => `<li>${iconoArma(ARMA_DE_CATEGORIA[t.gana], 34)}<b>${esc(t.ganaNombre)}</b><span class="vence">vence a</span>${iconoArma(ARMA_DE_CATEGORIA[t.pierde], 34)}<b>${esc(t.pierdeNombre)}</b></li>`).join('')}</ul>
      <p class="ayuda">${esc(d.nota)}</p>
      <ul class="extras">${d.extras.map((x) => `<li>${iconoArma(ARMA_DE_CATEGORIA[x.icono], 30)}<span>${esc(x.texto)}</span></li>`).join('')}</ul>
      <h3 class="hoja__seccion">Formas de moverse</h3>
      <ul class="extras">${d.formas.map((x) => `<li>${iconoEstado(FORMA_ICONO[x.id], 30)}<span><b>${esc(x.nombre)}.</b> ${esc(x.texto)}</span></li>`).join('')}</ul>
      <h3 class="hoja__seccion">Terrenos</h3>
      <ul class="terrenos">${d.terrenos.map((t) => `<li><span class="muestra" style="background:${COLOR_TERRENO[t.letra]}" aria-hidden="true"></span><span><b>${esc(t.nombre)}.</b> ${t.coste === null ? 'No se cruza a pie.' : `Cuesta ${t.coste}.`}${t.defensa > 0 ? ` +${t.defensa} de defensa.` : t.defensa < 0 ? ` −${-t.defensa} de defensa.` : ''}${t.nota ? ` ${esc(t.nota)}` : ''}</span></li>`).join('')}</ul>
      <p class="ayuda">${esc(d.pasivas)}</p>
      <h3 class="hoja__seccion">Armas que se gastan y objetos</h3>
      <ul class="extras">${d.equipo.map((x) => `<li>${x.icono ? iconoObjeto(x.icono, 30) : iconoArma('gladius', 30)}<span>${esc(x.texto)}</span></li>`).join('')}</ul>
      <p class="ayuda">${esc(d.marcas)}</p>
      <h3 class="hoja__seccion">Estadísticas, niveles y probabilidades</h3>
      <ul class="extras extras--campana">${d.campana.map((x) => `<li><span><b>${esc(x.titulo)}.</b> ${esc(x.texto)}</span></li>`).join('')}</ul>`;
    focoAntes = document.activeElement;
    hojaEl.hidden = false;
    hojaEl.querySelector('button').focus({ preventScroll: true });
  }
  function cerrarAyuda() {
    hojaEl.hidden = true;
    if (focoAntes && focoAntes.focus) focoAntes.focus({ preventScroll: true });
    focoAntes = null;
  }
  // La ficha completa cuenta como «hoja abierta» para que Escape la cierre desde main.js.
  const ayudaAbierta = () => !hojaEl.hidden || !fichaEl.hidden;
  const cerrarHojas = () => { if (!fichaEl.hidden) cerrarFicha(); else cerrarAyuda(); };
  hojaEl.addEventListener('click', (e) => { if (e.target === hojaEl) cerrarAyuda(); });
  hojaEl.addEventListener('keydown', (e) => { if (e.key === 'Tab') { e.preventDefault(); hojaEl.querySelector('button').focus(); } });

  // ---------------------------------------------------------------
  // Pantalla de inicio (portada): tres vistas (inicio, confirmar y elegir bando)
  // ---------------------------------------------------------------
  const VISTAS_PREVIA = ['inicio', 'confirmar', 'bandos'];
  const btnContinuar = $('#btn-continuar');
  const continuarInfo = $('#continuar-info');
  const previaNota = $('#previa-nota');
  function mostrarVistaPrevia(nombre) {
    for (const v of VISTAS_PREVIA) $(`#vista-${v}`).hidden = v !== nombre;
    previaEl.dataset.vista = nombre;
    $(`#vista-${nombre}`).querySelector('button:not([hidden])')?.focus({ preventScroll: true });
  }
  function mostrarPrevia(vista = 'inicio', { guardada = null, nota = '' } = {}) {
    finalEl.hidden = true;
    previaEl.hidden = false;
    btnContinuar.hidden = !guardada;
    continuarInfo.hidden = !guardada;
    continuarInfo.textContent = guardada ? `${guardada.bando} · turno ${guardada.turno} · ${guardada.turnoDe}` : '';
    // Con partida guardada, «Continuar» es el botón dorado y «Nueva partida» pasa a ser de piedra.
    $('#btn-nueva').classList.toggle('btn--sec', !!guardada);
    previaNota.hidden = !nota;
    previaNota.textContent = nota;
    mostrarVistaPrevia(vista);
  }
  const ocultarPrevia = () => { previaEl.hidden = true; };

  // Elección del nivel de salida en «Nueva partida» (1, 15 o 35, para probar). No hay elección de reglamento: las probabilidades,
  // las estadísticas y los niveles están siempre (ver partida-nueva.js).
  let nivelElegido = 1;
  function pintarNivelInicial() {
    for (const b of previaEl.querySelectorAll('[data-accion="nivelInicial"]')) {
      const on = Number(b.dataset.valor) === nivelElegido;
      b.setAttribute('aria-checked', String(on));
      b.classList.toggle('reg-btn--on', on);
    }
  }
  function elegirNivelInicial(n) { nivelElegido = opcionesDePartidaNueva(n).nivelInicial; pintarNivelInicial(); }
  pintarNivelInicial();
  function preguntarNueva(guardada) {
    $('#confirmar-texto').textContent = `Tienes una partida guardada (${guardada.bando}, turno ${guardada.turno}). Si empiezas una nueva, se borra.`;
    mostrarVistaPrevia('confirmar');
  }

  // ---------------------------------------------------------------
  // Menú de la partida (botón ☰): seguir, volver al inicio o abandonar con confirmación
  // ---------------------------------------------------------------
  const menuEl = $('#menu-partida');
  let focoMenu = null;
  function abrirMenu() {
    focoMenu = document.activeElement;
    $('#menu-principal').hidden = false;
    $('#menu-abandonar').hidden = true;
    menuEl.hidden = false;
    menuEl.querySelector('#menu-principal button').focus({ preventScroll: true });
  }
  function cerrarMenu() {
    menuEl.hidden = true;
    if (focoMenu && focoMenu.focus) focoMenu.focus({ preventScroll: true });
    focoMenu = null;
  }
  function pedirAbandono(preguntar) {
    $('#menu-principal').hidden = preguntar;
    $('#menu-abandonar').hidden = !preguntar;
    $(preguntar ? '#menu-abandonar button' : '#menu-principal button').focus({ preventScroll: true });
  }
  const menuAbierto = () => !menuEl.hidden;
  menuEl.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const botones = [...menuEl.querySelectorAll('button')].filter((b) => !b.closest('[hidden]'));
    const i = botones.indexOf(document.activeElement);
    botones[(i + (e.shiftKey ? -1 : 1) + botones.length) % botones.length].focus();
    e.preventDefault();
  });

  // ---------------------------------------------------------------
  // Pantalla final: victoria o derrota con su adorno y el resumen de la partida
  // ---------------------------------------------------------------
  const resumenEl = $('#final-resumen');
  function mostrarFin({ ganadorNombre, jugador, resumen }) {
    finalEl.hidden = false;
    finalEl.querySelector('.final__titulo').textContent = jugador ? '¡Victoria!' : 'Derrota';
    $('#final-adorno').src = urlUi(jugador ? 'victoria' : 'derrota');
    finalEl.querySelector('.final__texto').textContent = `Ganan ${ganadorNombre === 'Roma' ? 'los romanos' : 'los mexicas'}.`;
    finalEl.className = `pantalla final ${jugador ? 'final--gana' : 'final--pierde'}`;
    const en = resumen.sobreviven.length ? resumen.sobreviven.map(esc).join(', ') : 'ninguna';
    const evo = resumen.evoluciones.length ? resumen.evoluciones.map(esc).join(', ') : 'ninguna';
    resumenEl.innerHTML = `
      <li>${iconoEstado('espera', 24)}<span>Turnos jugados: <b>${resumen.turnos}</b></span></li>
      <li>${iconoEstado('vida', 24)}<span>Tus unidades en pie: <b>${resumen.sobreviven.length} de ${resumen.total}</b> (${en})</span></li>
      <li>${iconoEstado('rango', 24)}<span>Subidas de rango: ${evo}</span></li>`;
    finalEl.querySelector('.btn').focus({ preventScroll: true });
  }
  const ocultarFin = () => { finalEl.hidden = true; };

  // Imagen de unidad que no carga: se pone el dibujo de código. El evento «error» no sube por el árbol, se escucha en captura.
  raiz.addEventListener('error', (e) => {
    const img = e.target;
    if (!img || img.tagName !== 'IMG' || !img.dataset?.tipo) return;
    const u = { tipo: img.dataset.tipo, bando: img.dataset.bando, rango: Number(img.dataset.rango) || 1 };
    delete img.dataset.tipo; // así, si el dibujo de código fallase, no se repite sin fin
    img.src = iconoDeCodigo(u);
    img.classList.add('retrato--respaldo');
  }, true);

  // Elección de bando: emblema y retrato de cada facción.
  $('#retrato-romanos').innerHTML = retrato({ tipo: 'centurion', bando: 'romanos', rango: 1 }, { grande: true, lado: 120 });
  $('#retrato-mexicas').innerHTML = retrato({ tipo: 'guerrero', bando: 'mexicas', rango: 1 }, { grande: true, lado: 120 });
  $('#emblema-romanos').src = emblema('romanos');
  $('#emblema-mexicas').src = emblema('mexicas');

  return {
    cabecera: pintarCabecera, cabeceraNeutra, panel: pintarPanel, cartel, fijarRitmoCarteles, aviso, avisoFijo, abrirAyuda, cerrarAyuda: cerrarHojas, ayudaAbierta,
    mostrarPrevia, ocultarPrevia, preguntarNueva, mostrarVistaPrevia,
    opcionesDePartida: () => opcionesDePartidaNueva(nivelElegido),
    abrirMenu, cerrarMenu, menuAbierto, pedirAbandono,
    mostrarFin, ocultarFin,
    conAnclas, reposicionar,
    alPulsar: (fn) => { alPulsar = fn; },
    nombreBando,
  };
}

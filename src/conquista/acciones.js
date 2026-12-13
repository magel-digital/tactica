// Órdenes de Conquista: mover, atacar, construir, ayudar a construir, reclutar, cancelar, avanzar de edad, esperar y terminar turno.
// Para quién: la pantalla (el jugador), la máquina y las pruebas. Módulo: Conquista (reglas puras, sin pantalla).
// `aplicar(estado, orden)` CAMBIA el estado, devuelve la lista de sucesos (para animar y para el resumen) o lanza un Error con una frase en castellano
// si la orden no se puede dar. Las consultas (`sitiosDeObra`, `objetivosDe`…) no cambian nada: son lo que la pantalla enseña antes de ordenar.

import { alcanceValido } from '../reglas/index.js';
import {
  EDIFICIOS, UNIDADES, ORDEN_CONSTRUIBLES, AVANCE_EDAD, TURNO_LIMITE, DANO_AL_CAER_TORRE, TOPE_EDIFICIOS, OBRA,
} from './datos.js';
import {
  alcanzables, unidadPorId, edificioPorId, unidadEn, edificioEn, nodoEn, vecinos4, terrenoEn, enMapa, esAldeano, esSoldado, esTorre,
  recursosDe, puedePagar, edadDe, otroBando, edificiosDe, unidadesDe, nuevoEdificio, poblado, distancia, caminoHasta, pasoHaciaMetas,
} from './estado.js';
import { partidaDeBatalla, aUnidadDeBatalla, preverAtaque, enAlcance, esObjetivoValido } from './combate.js';
import { iniciarTurno, motivoNoReclutar, empezarReclutar, puntos, faltaTexto } from './economia.js';

const falla = (texto) => { throw new Error(texto); };
const nombreU = (u) => UNIDADES[u.tipo].nombre;

// Comprueba que es el turno de quien manda y que la partida sigue; devuelve la unidad.
function propia(estado, id) {
  if (estado.ganador) falla('La partida ya ha terminado.');
  const u = unidadPorId(estado, id);
  if (!u) falla('Esa unidad ya no existe.');
  if (u.bando !== estado.bandoActivo) falla('Esa unidad no es del bando que juega ahora.');
  return u;
}

// ---------------------------------------------------------------
// Consultas: dónde se puede construir y a quién se puede atacar
// ---------------------------------------------------------------

// ¿Se puede levantar algo en esta casilla? Llano o colina, vacía y sin edificio enemigo a 2 casillas o menos.
function casillaLibreParaObra(estado, bando, f, c) {
  if (!enMapa(f, c) || !['.', 'C'].includes(terrenoEn(estado, f, c))) return false;
  if (unidadEn(estado, f, c) || edificioEn(estado, f, c) || nodoEn(estado, f, c)) return false;
  return !estado.edificios.some((e) => e.bando && e.bando !== bando && Math.abs(e.fila - f) + Math.abs(e.columna - c) <= OBRA.distanciaEnemigo);
}
// ¿Está a 4 casillas o menos de un edificio propio terminado? (la zona normal para construir)
const enZonaPropia = (estado, bando, f, c) => estado.edificios.some((e) => e.bando === bando && e.terminado && Math.abs(e.fila - f) + Math.abs(e.columna - c) <= OBRA.radio);

// Solares donde este aldeano puede levantar ese edificio ahora: [{ fila, columna, desde, lejos }].
//  - Cualquier edificio: casilla libre a 4 casillas o menos de un edificio propio terminado. Si el aldeano llega este turno junto a ella, «desde» es dónde
//    se pondrá a trabajar; si está lejos (y aún no se ha movido), «lejos» es true, «desde» es null y el aldeano caminará solo hasta allí en los turnos siguientes.
//  - Torre y Empalizada: además, cualquier casilla libre que tenga contigua una casilla a la que el aldeano llegue este turno, esté donde esté.
export function sitiosDeObra(estado, u, tipo) {
  if (!esAldeano(u) || u.actuado) return [];
  const { coste } = u.movido ? { coste: new Map([[`${u.fila},${u.columna}`, 0]]) } : alcanzables(estado, u);
  const puedeCaminar = !u.movido;
  const lejano = puedeCaminar ? alcanzables(estado, u, 60).coste : null;
  const libres = OBRA.libres.includes(tipo);
  const sitios = [];
  for (let f = 0; f < estado.mapa.length; f += 1) {
    for (let c = 0; c < estado.mapa[0].length; c += 1) {
      if (!casillaLibreParaObra(estado, u.bando, f, c)) continue;
      let mejor = null;
      for (const [vf, vc] of vecinos4(f, c)) {
        const k = `${vf},${vc}`;
        if (coste.has(k) && (mejor === null || coste.get(k) < mejor.g)) mejor = { g: coste.get(k), d: [vf, vc] };
      }
      const zona = enZonaPropia(estado, u.bando, f, c);
      if (mejor && (zona || libres)) sitios.push({ fila: f, columna: c, desde: mejor.d, lejos: false });
      else if (zona && lejano && vecinos4(f, c).some(([a, b]) => lejano.has(`${a},${b}`) || unidadEn(estado, a, b)?.bando === u.bando)) sitios.push({ fila: f, columna: c, desde: null, lejos: true });
    }
  }
  return sitios;
}

// Motivo por el que este bando no puede construir ese edificio ahora (null si puede).
export function motivoNoConstruir(estado, bando, tipo) {
  const def = EDIFICIOS[tipo];
  if (!def || !ORDEN_CONSTRUIBLES.includes(tipo)) return 'Eso no se puede construir.';
  if (def.edad > edadDe(estado, bando)) return 'Hay que avanzar de edad para poder construirlo.';
  if (!puedePagar(estado, bando, def.coste)) return faltaTexto(estado, bando, def.coste);
  if (edificiosDe(estado, bando).length >= TOPE_EDIFICIOS) return `Ya hay ${TOPE_EDIFICIOS} edificios: es el máximo.`;
  return null;
}

// Obras a medias propias a las que este aldeano puede ir a ayudar: [{ edificio, desde, lejos }]. Si está lejos (y no se ha movido), caminará solo.
export function obrasParaAyudar(estado, u) {
  if (!esAldeano(u) || u.actuado) return [];
  const { coste } = u.movido ? { coste: new Map([[`${u.fila},${u.columna}`, 0]]) } : alcanzables(estado, u);
  const lejano = u.movido ? null : alcanzables(estado, u, 60).coste;
  const lista = [];
  for (const e of edificiosDe(estado, u.bando).filter((x) => !x.terminado)) {
    if (u.obra === e.id) continue;
    let mejor = null;
    for (const [vf, vc] of vecinos4(e.fila, e.columna)) {
      const k = `${vf},${vc}`;
      if (coste.has(k) && (mejor === null || coste.get(k) < mejor.g)) mejor = { g: coste.get(k), d: [vf, vc] };
    }
    if (mejor) lista.push({ edificio: e, desde: mejor.d, lejos: false });
    else if (lejano && vecinos4(e.fila, e.columna).some(([a, b]) => lejano.has(`${a},${b}`))) lista.push({ edificio: e, desde: null, lejos: true });
  }
  return lista;
}

// A quién puede atacar un soldado: [{ clase, id, fila, columna, desdeAqui, desde }] donde «desde» es la casilla desde la que atacaría
// (la suya si ya llega; si no, la mejor casilla a la que pueda moverse y desde la que llegue).
export function objetivosDe(estado, u) {
  if (!esSoldado(u) || u.actuado) return [];
  const candidatos = [
    ...unidadesDe(estado, otroBando(u.bando)).map((x) => ({ clase: 'unidad', id: x.id, fila: x.fila, columna: x.columna })),
    ...estado.edificios.filter((e) => e.bando === otroBando(u.bando)).map((e) => ({ clase: 'edificio', id: e.id, fila: e.fila, columna: e.columna })),
  ];
  const alcance = u.movido ? null : alcanzables(estado, u).coste;
  const salida = [];
  for (const o of candidatos) {
    if (enAlcance(estado, u, o)) { salida.push({ ...o, desdeAqui: true, desde: [u.fila, u.columna] }); continue; }
    if (!alcance) continue;
    const desde = mejorCasillaDeAtaque(estado, u, o, alcance);
    if (desde) salida.push({ ...o, desdeAqui: false, desde });
  }
  return salida;
}

// La mejor casilla (alcanzable) desde la que la unidad llega a ese objetivo: más defensa de terreno y menos movimiento; los de distancia, lo más lejos posible.
function mejorCasillaDeAtaque(estado, u, objetivo, alcance) {
  const edificio = objetivo.clase === 'edificio' ? edificioPorId(estado, objetivo.id) : null;
  const pb = partidaDeBatalla(estado, edificio);
  const d = pb.unidades.find((x) => x.id === objetivo.id);
  const objetivoPos = { fila: d.fila, columna: d.columna };
  let mejor = null;
  for (const [k, g] of alcance) {
    const [f, c] = k.split(',').map(Number);
    if (distancia({ fila: f, columna: c }, objetivoPos) > 3) continue;
    if (k !== `${u.fila},${u.columna}` && unidadEn(estado, f, c)) continue;
    const proxy = aUnidadDeBatalla(estado, { ...u, fila: f, columna: c });
    if (!alcanceValido(pb, proxy, d)) continue;
    const terreno = esTorre(edificioEn(estado, f, c)) ? 3 : ({ B: 2, C: 1 }[terrenoEn(estado, f, c)] ?? 0);
    const lejos = proxy.alcance > 1 ? distancia({ fila: f, columna: c }, objetivoPos) : 0;
    const puntosCasilla = terreno * 3 + lejos * 2 - g;
    if (!mejor || puntosCasilla > mejor.p) mejor = { p: puntosCasilla, d: [f, c] };
  }
  return mejor ? mejor.d : null;
}

// ---------------------------------------------------------------
// Aplicar una orden
// ---------------------------------------------------------------

// Mueve la unidad (sin comprobar el turno): comprueba que llega y la deja marcada como movida.
function moverA(estado, u, f, c) {
  if (f === u.fila && c === u.columna) return [];
  if (u.movido) falla(`${nombreU(u)} ya se ha movido este turno.`);
  if (u.actuado) falla(`${nombreU(u)} ya ha actuado este turno.`);
  const { coste } = alcanzables(estado, u);
  const k = `${f},${c}`;
  if (!coste.has(k)) falla('Esa casilla no está a su alcance.');
  const camino = caminoHasta(estado, u, f, c);
  const desde = [u.fila, u.columna];
  u.origen = [u.fila, u.columna]; u.obraAntes = u.obra; // para poder deshacer el movimiento mientras no haya actuado
  u.fila = f; u.columna = c; u.movido = true; u.casillasMovidas = coste.get(k); u.obra = null;
  return [{ tipo: 'mover', unidad: u.id, bando: u.bando, desde, camino, hasta: [f, c] }];
}

// Quita de la partida una unidad derribada y apunta el suceso.
function retirarUnidad(estado, u, sucesos) {
  estado.unidades = estado.unidades.filter((x) => x.id !== u.id);
  sucesos.push({ tipo: 'cae', clase: 'unidad', id: u.id, nombre: nombreU(u), bando: u.bando, fila: u.fila, columna: u.columna });
}

function derribarEdificio(estado, e, sucesos) {
  estado.edificios = estado.edificios.filter((x) => x.id !== e.id);
  sucesos.push({ tipo: 'cae', clase: 'edificio', id: e.id, nombre: EDIFICIOS[e.tipo].nombre, bando: e.bando, fila: e.fila, columna: e.columna, edificio: e.tipo });
  // Quien estaba dentro de una torre derribada cae al suelo con daño.
  if (esTorre(e)) {
    const dentro = unidadEn(estado, e.fila, e.columna);
    if (dentro) { dentro.pv = Math.max(1, dentro.pv - DANO_AL_CAER_TORRE); }
  }
  for (const u of estado.unidades) if (u.obra === e.id) u.obra = null;
  if (e.tipo === 'poblado') { estado.ganador = otroBando(e.bando); estado.motivoFin = 'poblado'; }
}

function atacar(estado, u, orden) {
  if (!esSoldado(u)) falla('Los aldeanos no atacan.');
  if (u.actuado) falla(`${nombreU(u)} ya ha actuado este turno.`);
  const objetivo = orden.objetivo;
  if (!objetivo || !esObjetivoValido(estado, u, objetivo)) falla('Ese objetivo no se puede atacar.');
  const sucesos = [];
  if (orden.desde && (orden.desde[0] !== u.fila || orden.desde[1] !== u.columna)) sucesos.push(...moverA(estado, u, orden.desde[0], orden.desde[1]));
  if (!enAlcance(estado, u, objetivo)) falla('El objetivo está fuera de su alcance.');
  const edificio = objetivo.clase === 'edificio' ? edificioPorId(estado, objetivo.id) : null;
  const rival = edificio ?? unidadPorId(estado, objetivo.id);
  const prev = preverAtaque(estado, u.id, objetivo);
  const antes = { atacante: u.pv, objetivo: rival.pv };
  u.actuado = true; u.movido = true;
  rival.pv = prev.pvObjetivoFinal;
  u.pv = prev.pvAtacanteFinal;
  const duenoRival = rival.bando;
  estado.registro[duenoRival].push(`${edificio ? EDIFICIOS[edificio.tipo].nombre : nombreU(rival)} ${rival.pv > 0 ? `recibió ${antes.objetivo - rival.pv} de daño de ${nombreU(u).toLowerCase()} enemigo` : 'fue derribado'}.`);
  sucesos.push({
    tipo: 'ataque', atacante: u.id, bando: u.bando, objetivo, golpes: prev.golpes, desde: [u.fila, u.columna], hacia: [rival.fila, rival.columna],
    pvAntes: antes, pvDespues: { atacante: u.pv, objetivo: rival.pv }, contraataca: prev.contraataca,
  });
  if (rival.pv <= 0) { if (edificio) derribarEdificio(estado, edificio, sucesos); else { retirarUnidad(estado, rival, sucesos); } }
  if (u.pv <= 0) retirarUnidad(estado, u, sucesos);
  return sucesos;
}

function construir(estado, u, orden) {
  if (!esAldeano(u)) falla('Solo los aldeanos construyen.');
  if (u.actuado) falla('Ese aldeano ya ha actuado este turno.');
  const tipo = orden.edificio;
  const motivo = motivoNoConstruir(estado, u.bando, tipo);
  if (motivo) falla(motivo);
  const sitio = sitiosDeObra(estado, u, tipo).find((s) => s.fila === orden.fila && s.columna === orden.columna);
  if (!sitio) falla('Ahí no se puede construir: tiene que ser una casilla libre a 4 casillas o menos de un edificio tuyo (la torre y la empalizada, también cualquiera que el aldeano alcance) y sin edificios enemigos a 2 casillas.');
  let sucesos;
  if (sitio.desde) sucesos = moverA(estado, u, sitio.desde[0], sitio.desde[1]);
  else sucesos = caminarHacia(estado, u, orden.fila, orden.columna);
  for (const [r, n] of Object.entries(EDIFICIOS[tipo].coste)) recursosDe(estado, u.bando)[r] -= n;
  const e = nuevoEdificio(estado, tipo, u.bando, [orden.fila, orden.columna], { terminado: false });
  u.obra = e.id; u.actuado = true; u.movido = true;
  sucesos.push({ tipo: 'construir', unidad: u.id, bando: u.bando, edificio: e.id, clase: tipo, fila: e.fila, columna: e.columna, lejos: !!sitio.lejos });
  return sucesos;
}

// El aldeano da el paso de este turno hacia un solar lejano (seguirá solo en los turnos siguientes). Falla si no hay camino.
function caminarHacia(estado, u, f, c) {
  const paso = pasoHaciaMetas(estado, u, vecinos4(f, c));
  if (!paso) falla('No hay camino hasta ahí.');
  return moverA(estado, u, paso[0], paso[1]);
}

function ayudar(estado, u, orden) {
  if (!esAldeano(u)) falla('Solo los aldeanos construyen.');
  if (u.actuado) falla('Ese aldeano ya ha actuado este turno.');
  const obra = obrasParaAyudar(estado, u).find((o) => o.edificio.id === orden.edificio);
  if (!obra) falla('No puede ir a ayudar en esa obra.');
  const sucesos = obra.desde ? moverA(estado, u, obra.desde[0], obra.desde[1]) : caminarHacia(estado, u, obra.edificio.fila, obra.edificio.columna);
  u.obra = obra.edificio.id; u.actuado = true; u.movido = true;
  sucesos.push({ tipo: 'ayudar', unidad: u.id, bando: u.bando, edificio: obra.edificio.id, lejos: !obra.desde });
  return sucesos;
}

// Deshacer el movimiento: la unidad vuelve a su casilla mientras no haya hecho nada más (recoger sí cuenta como «nada»: sale de la casilla).
function deshacer(estado, u) {
  if (!u.origen || !u.movido || u.actuado) falla('Ya no se puede deshacer: esa unidad ha actuado o no se ha movido.');
  if (unidadEn(estado, u.origen[0], u.origen[1])) falla('Su casilla de antes está ocupada.');
  const desde = [u.fila, u.columna];
  u.fila = u.origen[0]; u.columna = u.origen[1];
  u.obra = u.obraAntes && estado.edificios.some((e) => e.id === u.obraAntes && !e.terminado) ? u.obraAntes : null;
  u.movido = false; u.casillasMovidas = 0; u.origen = null; u.obraAntes = null;
  return [{ tipo: 'deshacer', unidad: u.id, bando: u.bando, desde, hasta: [u.fila, u.columna] }];
}

function reclutar(estado, orden) {
  if (estado.ganador) falla('La partida ya ha terminado.');
  const e = edificioPorId(estado, orden.edificio);
  if (!e || e.bando !== estado.bandoActivo) falla('Ese edificio no es tuyo.');
  const motivo = motivoNoReclutar(estado, e, orden.unidad);
  if (motivo) falla(motivo);
  empezarReclutar(estado, e, orden.unidad, !!orden.repetir);
  return [{ tipo: 'reclutar', edificio: e.id, bando: e.bando, unidad: orden.unidad }];
}

function cancelar(estado, orden) {
  const e = edificioPorId(estado, orden.edificio);
  if (!e || e.bando !== estado.bandoActivo) falla('Ese edificio no es tuyo.');
  if (!e.produccion && !e.repetir) falla('No hay nada que cancelar.');
  if (e.produccion) { // se devuelve lo pagado
    for (const [r, n] of Object.entries(UNIDADES[e.produccion.tipo].coste)) recursosDe(estado, e.bando)[r] += n;
  }
  e.produccion = null; e.repetir = null;
  return [{ tipo: 'cancelar', edificio: e.id, bando: e.bando }];
}

// Motivo por el que el bando no puede avanzar de edad ahora (null si puede).
export function motivoNoAvanzar(estado, bando) {
  const j = estado.jugadores[bando];
  const pob = poblado(estado, bando);
  if (j.edad >= 2) return 'Ya estáis en la última edad del prototipo.';
  if (j.avance) return 'Ya se está avanzando de edad.';
  if (pob.produccion) return 'El Poblado está reclutando: espera o cancela.';
  const faltan = AVANCE_EDAD.requisitos.filter((t) => !edificiosDe(estado, bando, t).some((e) => e.terminado));
  if (faltan.length) return `Hacen falta una ${EDIFICIOS.casa.nombre} y un ${EDIFICIOS.cuartel.nombre} terminados (falta: ${faltan.map((t) => EDIFICIOS[t].nombre).join(' y ')}).`;
  if (!puedePagar(estado, bando, AVANCE_EDAD.coste)) return faltaTexto(estado, bando, AVANCE_EDAD.coste);
  return null;
}

function avanzar(estado) {
  if (estado.ganador) falla('La partida ya ha terminado.');
  const bando = estado.bandoActivo;
  const motivo = motivoNoAvanzar(estado, bando);
  if (motivo) falla(motivo);
  for (const [r, n] of Object.entries(AVANCE_EDAD.coste)) recursosDe(estado, bando)[r] -= n;
  estado.jugadores[bando].avance = { restante: AVANCE_EDAD.turnos };
  return [{ tipo: 'avanzar', bando }];
}

// ---------------------------------------------------------------
// Terminar turno
// ---------------------------------------------------------------

// Al final de la ronda 50 gana quien más puntos tenga (en empate, quien tenga más tropa y, si no, «empate»).
function cerrarPorPuntos(estado) {
  const [a, b] = ['romanos', 'mexicas'];
  const pa = puntos(estado, a), pb = puntos(estado, b);
  estado.motivoFin = 'puntos';
  estado.puntosFinales = { romanos: pa, mexicas: pb };
  if (pa !== pb) estado.ganador = pa > pb ? a : b;
  else {
    const ta = unidadesDe(estado, a).length, tb = unidadesDe(estado, b).length;
    estado.ganador = ta === tb ? 'empate' : (ta > tb ? a : b);
  }
}

function terminarTurno(estado) {
  if (estado.ganador) falla('La partida ya ha terminado.');
  const sucesos = [{ tipo: 'fin-de-turno', bando: estado.bandoActivo }];
  const siguiente = otroBando(estado.bandoActivo);
  if (siguiente === estado.primero) {
    if (estado.turno >= TURNO_LIMITE) { cerrarPorPuntos(estado); sucesos.push({ tipo: 'fin-de-partida', motivo: 'puntos' }); return sucesos; }
    estado.turno += 1;
  }
  estado.bandoActivo = siguiente;
  estado.resumen = iniciarTurno(estado, siguiente);
  sucesos.push({ tipo: 'inicio-de-turno', bando: siguiente, resumen: estado.resumen });
  return sucesos;
}

// ---------------------------------------------------------------
// Puerta única
// ---------------------------------------------------------------

// orden: { tipo: 'mover', unidad, fila, columna } · { tipo: 'atacar', unidad, objetivo: { clase, id }, desde?: [f, c] } ·
//        { tipo: 'construir', unidad, edificio, fila, columna } · { tipo: 'ayudar', unidad, edificio } ·
//        { tipo: 'reclutar', edificio, unidad, repetir? } · { tipo: 'cancelar', edificio } · { tipo: 'avanzar' } ·
//        { tipo: 'esperar', unidad } · { tipo: 'deshacer', unidad } · { tipo: 'terminar' }
export function aplicar(estado, orden) {
  if (!orden || typeof orden !== 'object') falla('Orden vacía.');
  switch (orden.tipo) {
    case 'mover': {
      const u = propia(estado, orden.unidad);
      if (!enMapa(orden.fila, orden.columna)) falla('Esa casilla no existe.');
      if (edificioEn(estado, orden.fila, orden.columna) && !esTorre(edificioEn(estado, orden.fila, orden.columna))) falla('Ahí hay un edificio.');
      return moverA(estado, u, orden.fila, orden.columna);
    }
    case 'deshacer': return deshacer(estado, propia(estado, orden.unidad));
    case 'atacar': return atacar(estado, propia(estado, orden.unidad), orden);
    case 'construir': return construir(estado, propia(estado, orden.unidad), orden);
    case 'ayudar': return ayudar(estado, propia(estado, orden.unidad), orden);
    case 'reclutar': return reclutar(estado, orden);
    case 'cancelar': return cancelar(estado, orden);
    case 'avanzar': return avanzar(estado);
    case 'esperar': { const u = propia(estado, orden.unidad); u.actuado = true; u.movido = true; return [{ tipo: 'esperar', unidad: u.id }]; }
    case 'terminar': return terminarTurno(estado);
    default: return falla(`No se entiende esa orden${typeof orden.tipo === 'string' ? `: ${orden.tipo}` : ''}.`);
  }
}

// Cosas que el jugador aún no ha decidido este turno (para el aviso al terminar): aldeanos parados, tropa sin orden y edificios sin hacer nada.
export function pendientesDe(estado, bando) {
  const aldeanosLibres = [], tropa = [], edificios = [];
  for (const u of unidadesDe(estado, bando)) {
    if (u.actuado || u.movido) continue;
    if (esAldeano(u)) { if (!u.obra && !nodoEnSuCasilla(estado, u)) aldeanosLibres.push(u); } else tropa.push(u);
  }
  for (const e of edificiosDe(estado, bando)) {
    if (!e.terminado || e.produccion || e.repetir) continue;
    if (e.tipo === 'poblado' && estado.jugadores[bando].avance) continue;
    if (e.tipo === 'poblado' || e.tipo === 'cuartel') edificios.push(e);
  }
  return { aldeanosLibres, tropa, edificios };
}
function nodoEnSuCasilla(estado, u) {
  if (nodoEn(estado, u.fila, u.columna)?.tipo !== undefined && nodoEn(estado, u.fila, u.columna).tipo !== 'piedra') return true;
  return vecinos4(u.fila, u.columna).some(([f, c]) => nodoEn(estado, f, c)?.tipo === 'piedra');
}


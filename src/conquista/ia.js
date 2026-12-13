// La máquina de Conquista: juega un turno entero como lo haría una persona sencilla. Pone a los aldeanos a recoger, construye casas,
// cuartel y granjas en un orden razonable, avanza de edad, recluta y ataca cuando tiene ventaja; si le atacan, defiende su Poblado.
// Para quién: la pantalla (turno del rival), las pruebas y la simulación máquina contra máquina. Módulo: Conquista (reglas puras, sin pantalla).
// No es buena: tiene que acabar las partidas sin atascarse. Cada llamada a `decidirOrden` devuelve UNA orden (o «terminar»), y cada orden
// gasta algo del turno (el movimiento o la acción de una unidad, un recurso, una cola), así que el turno siempre acaba.

import { IA, TROPA_POR_EDAD } from './datos.js';
import {
  unidadesDe, edificiosDe, poblado, otroBando, esAldeano, esSoldado, esTorre, distancia, alcanzables, unidadEn, edificioEn, vecinos4,
  recursosDe, poblacion, topePoblacion, edadDe, azar, armaDe, statsDe, terrenoEn, enMapa,
} from './estado.js';
import { aplicar, sitiosDeObra, motivoNoConstruir, motivoNoAvanzar, objetivosDe, obrasParaAyudar } from './acciones.js';
import { preverAtaque } from './combate.js';
import { motivoNoReclutar, recursoQueRecoge } from './economia.js';

// ---------------------------------------------------------------
// Personalidad de cada máquina (sale de la semilla de la partida; varía un poco entre partidas)
// ---------------------------------------------------------------
function perfil(estado, bando) {
  estado.ia ??= {};
  if (!estado.ia[bando]) {
    const [a, b] = IA.umbralAtaque;
    estado.ia[bando] = {
      umbral: a + Math.floor(azar(estado) * (b - a + 1)), arqueros: 0.25 + azar(estado) * 0.3, prisa: Math.floor(azar(estado) * 9),
      // Más variedad entre partidas (si no, todas se parecen): aldeanos de más o de menos, y si le gusta adelantar torres.
      extraAldeanos: Math.floor(azar(estado) * 3) - 1, torreAdelantada: azar(estado) < 0.6, ruido: azar(estado) * 3,
    };
  }
  return estado.ia[bando];
}

// ---------------------------------------------------------------
// Lecturas
// ---------------------------------------------------------------
const ley = {
  soldados: (estado, bando) => unidadesDe(estado, bando).filter(esSoldado),
  aldeanos: (estado, bando) => unidadesDe(estado, bando).filter(esAldeano),
};

// Mapa de costes desde la unidad hasta cualquier casilla (sin tope práctico) y el camino de vuelta.
const campo = (estado, u) => alcanzables(estado, u, 60);

// Mejor casilla a la que llegar este turno para acercarse a un conjunto de casillas meta: devuelve [f, c] o null si no hay avance.
function pasoHacia(estado, u, metas) {
  const { coste, previo } = campo(estado, u);
  let mejor = null;
  for (const [f, c] of metas) {
    const k = `${f},${c}`;
    if (!coste.has(k)) continue;
    if (!mejor || coste.get(k) < mejor.g) mejor = { g: coste.get(k), k };
  }
  if (!mejor) return null;
  // Se camina por el camino de vuelta hasta la última casilla libre que llegue con el movimiento de este turno.
  const ruta = [];
  for (let k = mejor.k; k; k = previo.get(k)) ruta.unshift(k);
  const mov = statsDe(u).mov;
  let destino = null;
  for (const k of ruta) {
    if (coste.get(k) !== undefined && coste.get(k) <= mov) {
      const [f, c] = k.split(',').map(Number);
      if (!unidadEn(estado, f, c) || (f === u.fila && c === u.columna)) destino = [f, c];
    }
  }
  if (!destino || (destino[0] === u.fila && destino[1] === u.columna)) return null;
  return destino;
}

// Casillas libres y pisables junto a una casilla (para plantarse al lado de un edificio o de un recurso).
function libresJunto(estado, [f, c]) {
  return vecinos4(f, c).filter(([a, b]) => !unidadEn(estado, a, b) && !edificioEn(estado, a, b) && ['.', 'C', 'B', 'P', 'V'].includes(terrenoEn(estado, a, b)));
}

// ---------------------------------------------------------------
// Economía: reclutar, avanzar y construir
// ---------------------------------------------------------------
function decidirEconomia(estado, bando) {
  const rec = recursosDe(estado, bando);
  const pob = poblado(estado, bando);
  const cuarteles = edificiosDe(estado, bando, 'cuartel');
  const edad = edadDe(estado, bando);
  const aldeanos = ley.aldeanos(estado, bando);
  const soldados = ley.soldados(estado, bando);
  const casas = edificiosDe(estado, bando, 'casa');
  const hayCasaTerminada = casas.some((e) => e.terminado);
  const hayCuartelTerminado = cuarteles.some((e) => e.terminado);
  const queremosAvanzar = edad === 1 && !estado.jugadores[bando].avance && hayCasaTerminada && hayCuartelTerminado;

  // Avanzar de edad en cuanto se pueda.
  if (queremosAvanzar && !motivoNoAvanzar(estado, bando)) return { tipo: 'avanzar' };

  // Aldeanos: hasta el objetivo (algo más en Bronce).
  const objetivoAldeanos = IA.aldeanosObjetivo + (edad === 2 ? 1 : 0) + perfil(estado, bando).extraAldeanos;
  if (pob && aldeanos.length < objetivoAldeanos && !motivoNoReclutar(estado, pob, 'aldeano')) {
    // Si ya está todo para avanzar de edad y falta poco, se guarda para el avance antes que otro aldeano.
    if (!(queremosAvanzar && aldeanos.length >= 5)) return { tipo: 'reclutar', edificio: pob.id, unidad: 'aldeano' };
  }

  // Construir: casa si se acaba la población; cuartel pronto; granjas en Bronce; una torre cuando sobra.
  const obras = edificiosDe(estado, bando).filter((e) => !e.terminado);
  const enObra = (tipo) => obras.some((e) => e.tipo === tipo);
  const pedir = (tipo) => (!motivoNoConstruir(estado, bando, tipo) ? tipo : null);
  const apretado = poblacion(estado, bando) >= topePoblacion(estado, bando) - 1 && topePoblacion(estado, bando) < 16;
  let quiere = null;
  if (apretado && !enObra('casa')) quiere = pedir('casa');
  if (!quiere && !cuarteles.length && hayCasaTerminada) quiere = pedir('cuartel');
  if (!quiere && !casas.length) quiere = pedir('casa');
  if (!quiere && edad === 2 && edificiosDe(estado, bando, 'torre').length < (perfil(estado, bando).torreAdelantada ? 2 : 1) && !enObra('torre') && rec.madera >= 50 && rec.piedra >= 45) quiere = pedir('torre');
  if (!quiere && edad === 2 && edificiosDe(estado, bando, 'granja').length < 3 && !enObra('granja')) quiere = pedir('granja');
  if (!quiere && !enObra('casa') && casas.length < 5 && poblacion(estado, bando) >= topePoblacion(estado, bando) - 2 && topePoblacion(estado, bando) < 16) quiere = pedir('casa');
  if (quiere && obras.length < 2) {
    const orden = ordenDeObra(estado, bando, quiere);
    if (orden) return orden;
  }

  // Ayudar en las obras a medias (dos aldeanos por obra como mucho).
  for (const e of obras) {
    const obreros = aldeanos.filter((u) => u.obra === e.id).length;
    if (obreros >= 2) continue;
    for (const u of aldeanos.filter((x) => !x.actuado && !x.obra)) {
      if (obrasParaAyudar(estado, u).some((o) => o.edificio.id === e.id)) return { tipo: 'ayudar', unidad: u.id, edificio: e.id };
    }
  }

  // Tropa en el Cuartel (se guarda para avanzar de edad si ya está todo listo, salvo si hay peligro).
  const peligro = enemigosCerca(estado, bando, IA.radioDefensa).length > 0;
  const ahorrando = queremosAvanzar && !peligro;
  for (const cu of cuarteles.filter((e) => e.terminado && !e.produccion)) {
    if (ahorrando) break;
    const tipo = elegirTropa(estado, bando, soldados);
    if (tipo && !motivoNoReclutar(estado, cu, tipo)) return { tipo: 'reclutar', edificio: cu.id, unidad: tipo };
    // Sin dinero para lo elegido: se prueba con lo más barato.
    for (const t of TROPA_POR_EDAD[edad]) if (!motivoNoReclutar(estado, cu, t)) return { tipo: 'reclutar', edificio: cu.id, unidad: t };
  }
  return null;
}

// Qué tropa reclutar: una mezcla (arqueros según la personalidad) que cambia según lo que tiene el rival.
function elegirTropa(estado, bando, soldados) {
  const edad = edadDe(estado, bando);
  const lista = TROPA_POR_EDAD[edad];
  const [melee1, melee2, dist] = lista;
  const p = perfil(estado, bando);
  const nDist = soldados.filter((s) => armaDe(s).categoria === 'distancia').length;
  if (soldados.length >= 2 && nDist / Math.max(1, soldados.length) < p.arqueros) return dist;
  // Contra lo que tiene el rival: lancero contra espadas, hacha/espada... aquí sencillo: alterna.
  const rivales = ley.soldados(estado, otroBando(bando));
  const conEspada = rivales.filter((s) => armaDe(s).categoria === 'espada').length;
  const conLanza = rivales.filter((s) => armaDe(s).categoria === 'lanza').length;
  if (conEspada > conLanza) return melee1 === 'guerrero_p' || melee1 === 'espada_b' ? melee2 : melee1; // lanza vence a espada
  return melee1;
}

// Orden de construir ese edificio con el aldeano al que le sale más barato.
function ordenDeObra(estado, bando, tipo) {
  const pob = poblado(estado, bando);
  const enemigo = poblado(estado, otroBando(bando));
  let mejor = null;
  for (const u of ley.aldeanos(estado, bando).filter((x) => !x.actuado)) {
    for (const s of sitiosDeObra(estado, u, tipo)) {
      // Cerca del Poblado; el cuartel, mirando al rival; las casas y granjas, por detrás. La torre, si le gusta adelantarla, a medio camino
      // entre su Poblado y el del rival (y siempre dentro de lo que se puede construir: junto a un aldeano o a 4 casillas de un edificio propio).
      const alRival = enemigo ? distancia(s, enemigo) : 0;
      const sentido = tipo === 'cuartel' ? alRival : -alRival;
      let p;
      if (tipo === 'torre' && perfil(estado, bando).torreAdelantada && enemigo) {
        const frente = { fila: Math.round(pob.fila + (enemigo.fila - pob.fila) * 0.45), columna: Math.round(pob.columna + (enemigo.columna - pob.columna) * 0.45) };
        p = distancia(s, frente) * 3 + distancia(s, u) * 0.3 + (s.lejos ? 4 : 0);
      } else p = distancia(s, pob) * 4 + sentido * 0.5 + distancia(s, u) * 0.3 + (u.obra ? 6 : 0) + (recursoQueRecoge(estado, u) ? 2 : 0) + (s.lejos ? 3 : 0);
      if (!mejor || p < mejor.p) mejor = { p, orden: { tipo: 'construir', unidad: u.id, edificio: tipo, fila: s.fila, columna: s.columna } };
    }
  }
  return mejor ? mejor.orden : null;
}

// ---------------------------------------------------------------
// Aldeanos: recoger
// ---------------------------------------------------------------
function enemigosCerca(estado, bando, radio) {
  const pob = poblado(estado, bando);
  if (!pob) return [];
  return ley.soldados(estado, otroBando(bando)).filter((e) => distancia(e, pob) <= radio);
}

function decidirAldeano(estado, bando, u) {
  const rec = recursosDe(estado, bando);
  const aldeanos = ley.aldeanos(estado, bando);
  const edad = edadDe(estado, bando);
  const trabajando = { comida: 0, madera: 0, piedra: 0 };
  for (const a of aldeanos) { const r = recursoQueRecoge(estado, a); if (r) trabajando[r.recurso] += 1; }
  const granjas = edificiosDe(estado, bando, 'granja').filter((e) => e.terminado).length;
  const hayAvance = estado.jugadores[bando].avance || (edad === 1);
  const necesidad = {
    comida: Math.max(0, 160 - rec.comida) - 40 * trabajando.comida - 15 * granjas,
    madera: Math.max(0, 140 - rec.madera) - 45 * trabajando.madera,
    piedra: Math.max(0, (hayAvance ? 110 : 70) - rec.piedra) - 45 * trabajando.piedra,
  };
  const orden = Object.keys(necesidad).sort((a, b) => necesidad[b] - necesidad[a]);
  const enemigos = ley.soldados(estado, otroBando(bando));
  const { coste, previo } = campo(estado, u);
  const pob = poblado(estado, bando);
  const rival = poblado(estado, otroBando(bando));
  for (const recurso of orden) {
    // Destinos: casillas de comida/madera con reserva, o casillas libres junto a una cantera con piedra; no demasiado cerca del rival.
    let mejor = null;
    for (const n of estado.nodos.filter((x) => x.tipo === recurso && x.cantidad > 0)) {
      if (rival && pob && distancia(n, rival) < distancia(n, pob) - 1) continue; // más del rival que mío
      if (enemigos.some((e) => distancia(e, n) <= 3)) continue;
      const sitios = recurso === 'piedra' ? libresJunto(estado, [n.fila, n.columna]) : [[n.fila, n.columna]];
      for (const [f, c] of sitios) {
        if (unidadEn(estado, f, c) && !(f === u.fila && c === u.columna)) continue;
        const k = `${f},${c}`;
        if (!coste.has(k)) continue;
        const ya = estado.unidades.filter((x) => esAldeano(x) && x.bando === bando && x.id !== u.id && x.fila === f && x.columna === c).length;
        const g = coste.get(k) + ya * 2;
        if (!mejor || g < mejor.g) mejor = { g, f, c, k };
      }
    }
    if (!mejor) continue;
    if (mejor.f === u.fila && mejor.c === u.columna) return { tipo: 'esperar', unidad: u.id };
    // Camino al destino y paso hasta donde llegue este turno.
    const ruta = [];
    for (let k = mejor.k; k; k = previo.get(k)) ruta.unshift(k);
    let destino = null;
    for (const k of ruta) { const [f, c] = k.split(',').map(Number); if (coste.get(k) <= statsDe(u).mov && !unidadEn(estado, f, c)) destino = [f, c]; }
    if (destino && !(destino[0] === u.fila && destino[1] === u.columna)) return { tipo: 'mover', unidad: u.id, fila: destino[0], columna: destino[1] };
    // Si no puede avanzar (camino ocupado), espera.
    return { tipo: 'esperar', unidad: u.id };
  }
  return { tipo: 'esperar', unidad: u.id };
}

// ---------------------------------------------------------------
// Soldados: atacar, defender o acercarse
// ---------------------------------------------------------------
function puntuarAtaque(estado, u, o, modoAtaque, enCasa) {
  const base = { ...estado, unidades: estado.unidades.map((x) => (x.id === u.id ? { ...x, fila: o.desde[0], columna: o.desde[1] } : x)) };
  const copia = { ...u, fila: o.desde[0], columna: o.desde[1] };
  let prev;
  try { prev = preverAtaque(base, copia.id, { clase: o.clase, id: o.id }); } catch { return null; }
  if (prev.derribaAtacante && !prev.derribaObjetivo) return null;
  let p = prev.danoHecho - 0.8 * prev.danoRecibido;
  if (prev.derribaObjetivo) p += 8;
  if (o.clase === 'unidad') {
    const objetivo = estado.unidades.find((x) => x.id === o.id);
    if (esAldeano(objetivo)) p += 5;
  } else {
    const e = estado.edificios.find((x) => x.id === o.id);
    if (e.tipo === 'poblado') p += 4;
    else p -= 3; // los edificios sueltos valen menos que las unidades
  }
  // Sin ventaja y sin estar en modo ataque ni defendiendo, no se busca pelea.
  if (!modoAtaque && !enCasa && prev.danoRecibido > prev.danoHecho) return null;
  return p;
}

function decidirSoldado(estado, bando, u) {
  const p = perfil(estado, bando);
  const soldados = ley.soldados(estado, bando);
  const rivales = ley.soldados(estado, otroBando(bando));
  const rivalPob = poblado(estado, otroBando(bando));
  const miPob = poblado(estado, bando);
  const amenazas = enemigosCerca(estado, bando, IA.radioDefensa);
  const modoAtaque = soldados.length >= p.umbral || (estado.turno >= IA.turnoAtaqueForzado + p.prisa && soldados.length >= 2) || (rivales.length === 0 && soldados.length >= 2 && estado.turno > 8);
  const enCasa = amenazas.length > 0;

  // 1. Atacar lo mejor que haya al alcance.
  let mejor = null;
  for (const o of objetivosDe(estado, u)) {
    const pun = puntuarAtaque(estado, u, o, modoAtaque, enCasa);
    if (pun !== null && pun > 0 && (!mejor || pun > mejor.p)) mejor = { p: pun, o };
  }
  if (mejor) return { tipo: 'atacar', unidad: u.id, objetivo: { clase: mejor.o.clase, id: mejor.o.id }, desde: mejor.o.desde };

  // 2. Moverse: defender, atacar o esperar en el sitio.
  let metas = null;
  if (enCasa || modoAtaque) {
    // Hacia el enemigo más cercano si hay amenaza en casa; si no, hacia su Poblado (o su tropa si la tiene cerca).
    const cercano = (enCasa ? amenazas : rivales).slice().sort((a, b) => distancia(a, u) - distancia(b, u))[0];
    if (enCasa && cercano) metas = [[cercano.fila, cercano.columna]].flatMap(([f, c]) => libresJunto(estado, [f, c]));
    else if (rivalPob) {
      const cercanoPob = cercano && distancia(cercano, u) < distancia(rivalPob, u) - 3 ? cercano : null;
      metas = libresJunto(estado, cercanoPob ? [cercanoPob.fila, cercanoPob.columna] : [rivalPob.fila, rivalPob.columna]);
      // Los de distancia se plantan a 2 casillas, no pegados.
      if (armaDe(u).categoria === 'distancia') {
        const objetivo = cercanoPob ?? rivalPob;
        metas = [];
        for (const [f, c] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, 1], [1, 1], [-1, -1], [1, -1]]) { const a = objetivo.fila + f, b = objetivo.columna + c; if (enMapa(a, b) && !unidadEn(estado, a, b) && !edificioEn(estado, a, b) && ['.', 'C', 'B', 'P'].includes(terrenoEn(estado, a, b))) metas.push([a, b]); }
      }
    }
  } else if (miPob) {
    // En paz: tomar una torre libre si es de distancia y está cerca; si no, plantarse delante del Poblado.
    if (armaDe(u).categoria === 'distancia') {
      const torre = estado.edificios.find((e) => esTorre(e) && e.terminado && (!e.bando || e.bando === bando) && !unidadEn(estado, e.fila, e.columna) && distancia(e, miPob) <= 9);
      if (torre) { const d = pasoHacia(estado, u, [[torre.fila, torre.columna]]); if (d) return { tipo: 'mover', unidad: u.id, fila: d[0], columna: d[1] }; }
    }
    if (distancia(u, miPob) > 4) metas = libresJunto(estado, [miPob.fila, miPob.columna]);
  }
  // Para llegar juntos: quien va muy por delante del grupo, lejos aún del rival, espera a los demás.
  if (modoAtaque && !enCasa && rivalPob && soldados.length > 1) {
    const ds = soldados.map((x) => distancia(x, rivalPob)).sort((a, b) => a - b);
    const mediana = ds[Math.floor(ds.length / 2)];
    if (distancia(u, rivalPob) > 7 && distancia(u, rivalPob) < mediana - 1) metas = null;
  }
  if (metas && metas.length) {
    const d = pasoHacia(estado, u, metas);
    if (d) return { tipo: 'mover', unidad: u.id, fila: d[0], columna: d[1] };
  }
  return { tipo: 'esperar', unidad: u.id };
}

// ---------------------------------------------------------------
// Una orden cada vez
// ---------------------------------------------------------------

// Siguiente orden de la máquina que juega ahora. Termina el turno cuando no queda nada que hacer.
export function decidirOrden(estado) {
  const bando = estado.bandoActivo;
  if (estado.ganador) return { tipo: 'terminar' };
  // 1. Los soldados primero (atacar antes de que el movimiento de los demás estorbe), luego la economía y los aldeanos.
  const soldados = ley.soldados(estado, bando).filter((u) => !u.actuado);
  // Los que ya pueden atacar, delante; luego los más cercanos al rival.
  const rival = poblado(estado, otroBando(bando));
  soldados.sort((a, b) => (rival ? distancia(a, rival) - distancia(b, rival) : 0));
  for (const u of soldados) { const o = decidirSoldado(estado, bando, u); if (o) return o; }
  const eco = decidirEconomia(estado, bando);
  if (eco) return eco;
  for (const u of ley.aldeanos(estado, bando).filter((x) => !x.actuado && !x.movido)) {
    const trabajando = u.obra || recursoQueRecoge(estado, u);
    if (trabajando) continue; // ya produce o construye: no se toca
    return decidirAldeano(estado, bando, u);
  }
  return { tipo: 'terminar' };
}

// Juega el turno completo de la máquina (sin pausas). Devuelve todos los sucesos. Tope de órdenes por si algo fallara.
export function jugarTurno(estado, { tope = 250 } = {}) {
  const sucesos = [];
  const bando = estado.bandoActivo;
  for (let i = 0; i < tope; i += 1) {
    const orden = decidirOrden(estado);
    try {
      sucesos.push(...aplicar(estado, orden));
    } catch (e) {
      // Una orden imposible no debe atascar a la máquina: se descarta la unidad (si la hay) y sigue.
      const u = orden.unidad ? estado.unidades.find((x) => x.id === orden.unidad) : null;
      if (u) { u.actuado = true; u.movido = true; } else { sucesos.push(...aplicar(estado, { tipo: 'terminar' })); return sucesos; }
    }
    if (orden.tipo === 'terminar' || estado.bandoActivo !== bando || estado.ganador) return sucesos;
  }
  if (estado.bandoActivo === bando && !estado.ganador) sucesos.push(...aplicar(estado, { tipo: 'terminar' }));
  return sucesos;
}


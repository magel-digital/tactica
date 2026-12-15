// Órdenes de la ciudad mexica: mover, atacar, construir, ayudar a construir, reclutar obreros, entrenar tropa (un obrero entra en la casa de guerreros), rendirse, mejorar tropa, cancelar, avanzar de edad, esperar y terminar turno.
// Para quién: la pantalla (el jugador), la máquina y las pruebas. Módulo: Conquista · ciudad mexica (reglas puras, sin pantalla).
// Fase 5: nueva orden `ir` (destino lejano: la unidad camina sola cada turno), cola de entrenamiento por edificio y «cancelar» que saca primero al último de la cola.
// Fase 6: órdenes `reunion`, `perseguir`, `atacar y avanzar` (`amover`), `defender` y `grupo`; `construir` sin obrero elegido; los soldados con orden larga la cumplen al empezar su turno.
// `aplicar(estado, orden)` CAMBIA el estado, devuelve la lista de sucesos (para animar y para el resumen) o lanza un Error con una frase en castellano
// si la orden no se puede dar. Las consultas (`sitiosDeObra`, `objetivosDe`…) no cambian nada: son lo que la pantalla enseña antes de ordenar.
// Fase 7: después de cada orden se pone al día lo que ve y recuerda cada bando; un edificio rival que no se ve no se puede atacar ni perseguir.
// Fase 9: orden `investigar` (comprar una mejora en un edificio) y `motivoNoInvestigar`; los tiradores buscan su casilla de tiro hasta 6 casillas del blanco.
// Fase 12 (tiempo real): con `estado.vivo` las órdenes de moverse y atacar solo fijan un destino (los pulsos lo cumplen); `pasoDeSoldados` y `resolverGolpes` resuelven los golpes de los dos bandos a la vez (ver pulso.js).
// Fase 10: entre dos edificios queda siempre una casilla libre (salvo empalizadas y campos) y la zona de obra sube a 4 casillas.
// Fase 15: orden `comerciar` (mercado), `muro` (muro seguido, ver muro.js), avance de edad por pasos (`avanceDe`), minas sobre yacimientos de cobre desde la 3.ª edad y el sacerdote, que no pelea.
// Fase 14: la torre se construye desde la 1.ª edad en tiempo real; granero, leñera y cantería (solo tiempo real) se plantan lejos como la mina; coste y trabajo por edad.
// Fase 8: `motivoNoSolar` (por qué no se puede construir ahí) y la regla de construir a 3 casillas de un edificio propio (excepciones en `OBRA.libres`).

import { alcanceValido } from '../../reglas/index.js';
import {
  ORDENES, DEFENSA_CIUDAD, GUARNICION, GRUPOS, SIGILO, SEGUNDA_BASE, EDIFICIOS, UNIDADES, ENTRENAMIENTO, ORDEN_CONSTRUIBLES, EDADES_JUGABLES, EDADES, BENDICION, DANO_AL_CAER_ATALAYA, OBRA, BANDOS, CORRAL, MEJORAS, TIEMPO_REAL, FUENTES_YACIMIENTO, EDAD_MINA_FUENTE, MERCADO, RECURSOS, NOMBRE_RECURSO, REPARACION, DESMANTELAR,
  CULTOS, RITUAL,
} from './datos.js';
import {
  alcanzables, unidadPorId, edificioPorId, unidadEn, edificioEn, nodoEn, vecinos4, terrenoEn, enMapa, esAldeano, esSoldado, combatiente, esAtalaya,
  recursosDe, puedePagar, edadDe, otroBando, edificiosDe, unidadesDe, nuevoEdificio, principal, distancia, caminoHasta, pasoHaciaMetas,
  esVisiblePara, nombreEdificio, actualizarVision, casillaExplorada, edificiosRivalesConocidos, edificioVisiblePara, edadMinimaDe, costeDeEdificio, costeDeMejora, costeDeAvance, principales, avanceDe, recibeDelMercado, bonoDe, movDe,
} from './estado.js';
import { partidaDeBatalla, aUnidadDeBatalla, preverAtaque, enAlcance, esObjetivoValido, mapaDeBatalla, defensorDeBatalla } from './combate.js';
import { iniciarTurno, motivoNoReclutar, empezarReclutar, motivoNoEncolar, encolarReclutar, motivoNoEntrenar, obrerosParaEntrenar, costeDeEntrenar, turnosDeEntrenar, entrarAEntrenar, crearEnEdificio, costePagadoDe, motivoNoCrear, metasDe, rebrotar, faltaTexto, recursoQueRecoge, motivoNoReparar, golpeadoHace } from './economia.js';
import { casillaLibreCerca, crearUnidad } from './estado.js';
import { cancelarTrabajos } from './cola.js';
import { puedeExplotar, YACIMIENTOS_CULTO } from './yacimientos-culto.js';
import { aplicarMuro, aplicarMejoraMuro } from './muro.js';
import { marcarZonaDelPacto, motivoZonaDelPacto, convertirObreroDelPacto, ascenderEnElAltar, tributoDeEdificio, motivoTributoDeEdificio, saleDelPacto, puedeAyudarEnObra, danoExtraDelPacto, anularDanoDelPacto } from './pacto.js';
import { repartirDestinos } from './grupo.js';
import { elegirBendicion } from './bendiciones.js';
import { elegirCulto, seguirComun } from './cultos.js';
import { elegirBonif } from './bonif-civ.js';
import { empezarRitual, cancelarRitual } from './ritual.js';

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

// ¿Se puede levantar algo en esta casilla? Llano, vacía, sin recurso y sin edificio enemigo a 2 casillas o menos.
// Fase 10: entre dos edificios tiene que quedar al menos una casilla libre (tampoco en diagonal) para que el pueblo respire. Excepciones: la
// empalizada (va en fila, con lo que sea) y los campos (pueden ir juntos entre sí, como un sembrado). Devuelve el edificio que molesta o null.
function edificioPegado(estado, tipo, f, c) {
  return estado.edificios.find((e) => Math.max(Math.abs(e.fila - f), Math.abs(e.columna - c)) <= 1 && !(tipo === 'empalizada' || e.tipo === 'empalizada' || tipo === 'puerta' || e.tipo === 'puerta' || (tipo === 'milpa' && e.tipo === 'milpa'))) ?? null;
}
// Fase 16: un tramo de empalizada/muralla propio y terminado se puede sustituir por una torre o por una puerta.
export const tramoSustituible = (estado, bando, f, c, tipo) => {
  if (tipo !== 'atalaya' && tipo !== 'puerta') return null;
  const e = edificioEn(estado, f, c);
  return e && e.tipo === 'empalizada' && e.bando === bando && e.terminado && !e.sobreMuro ? e : null;
};
function casillaLibreParaObra(estado, bando, f, c, tipo = 'casa') {
  const tramo = tramoSustituible(estado, bando, f, c, tipo);
  if (!tramo && edificioPegado(estado, tipo, f, c)) return false;
  if (!enMapa(f, c) || terrenoEn(estado, f, c) !== '.') return false;
  if (unidadEn(estado, f, c) || (edificioEn(estado, f, c) && !tramo) || nodoEn(estado, f, c)) return false;
  return !estado.edificios.some((e) => e.bando && e.bando !== bando && Math.abs(e.fila - f) + Math.abs(e.columna - c) <= OBRA.distanciaEnemigo);
}
// ¿Se puede levantar una mina aquí? Sobre un yacimiento con reservas, sin nada encima y sin edificios enemigos a 2 casillas.
export const yacimientoDisponible = (estado, bando, n) => !!n && FUENTES_YACIMIENTO.includes(n.fuente) && puedeExplotar(estado, bando, n.fuente) && edadDe(estado, bando) >= (EDAD_MINA_FUENTE[n.fuente] ?? 1); // el cobre, desde la 3.ª edad; el oro, desde la 4.ª
function casillaDeMina(estado, bando, f, c) {
  const n = nodoEn(estado, f, c);
  if (edificioPegado(estado, 'mina', f, c)) return false;
  if (!yacimientoDisponible(estado, bando, n) || unidadEn(estado, f, c) || edificioEn(estado, f, c)) return false;
  return !estado.edificios.some((e) => e.bando && e.bando !== bando && Math.abs(e.fila - f) + Math.abs(e.columna - c) <= OBRA.distanciaEnemigo);
}
// Edificios que se pueden plantar lejos (en terreno explorado): la atalaya y la mina; en tiempo real, además, los de entrega (granero, leñera, cantería).
export const libresDe = (estado) => (estado?.vivo ? [...OBRA.libres, ...OBRA.libresVivo] : OBRA.libres);
// ¿Está a 4 casillas o menos de un edificio propio terminado? (la zona normal para construir)
const enZonaPropia = (estado, bando, f, c) => estado.edificios.some((e) => e.bando === bando && e.terminado && Math.abs(e.fila - f) + Math.abs(e.columna - c) <= OBRA.radio);

// Solares donde este aldeano puede levantar ese edificio ahora: [{ fila, columna, desde, lejos }].
//  - Cualquier edificio: casilla libre a 4 casillas o menos de un edificio propio terminado. Si el aldeano llega este turno junto a ella, «desde» es dónde
//    se pondrá a trabajar; si está lejos (y aún no se ha movido), «lejos» es true, «desde» es null y el aldeano caminará solo hasta allí en los turnos siguientes.
//  - Empalizada y atalaya: además, cualquier casilla libre que tenga contigua una casilla a la que el aldeano llegue este turno, esté donde esté.
export function sitiosDeObra(estado, u, tipo) {
  if (!esAldeano(u) || u.actuado) return [];
  // Fase 20 (lag): una sola búsqueda (hasta 60); lo que llega «este turno» es lo mismo con el coste dentro del movimiento (el tope solo poda lo que cuesta más).
  const lejano = u.movido ? null : alcanzables(estado, u, 60).coste;
  const topeMov = u.movido ? 0 : movDe(estado, u);
  const coste = u.movido ? new Map([[`${u.fila},${u.columna}`, 0]]) : { has: (k) => { const g = lejano.get(k); return g !== undefined && g <= topeMov; }, get: (k) => { const g = lejano.get(k); return g !== undefined && g <= topeMov ? g : undefined; } };
  const libres = libresDe(estado).includes(tipo) || tipo === 'principal'; // la segunda base también se planta lejos (en terreno explorado); los puestos avanzados (atalaya, mina) se plantan lejos, pero solo en terreno explorado
  const sitios = [];
  // Fase 20 (lag): antes de preguntar casilla a casilla (cada pregunta recorre todos los edificios, unidades y recursos) se marcan una vez las casillas que ya se sabe que no valen.
  // Solo descartan lo que la regla de después también descartaría; el resultado es el mismo.
  const filasN = estado.mapa.length, colsN = estado.mapa[0].length;
  const ocupada = new Uint8Array(filasN * colsN), hayNodo = new Uint8Array(filasN * colsN), pegada = new Uint8Array(filasN * colsN), cercaEnemigo = new Uint8Array(filasN * colsN);
  const sinPegado = tipo === 'empalizada' || tipo === 'puerta'; // estas no guardan hueco con nada
  const dist = OBRA.distanciaEnemigo;
  const marca = (arr, x, r, manhattan) => { for (let df = -r; df <= r; df += 1) for (let dc = -r; dc <= r; dc += 1) { if (manhattan && Math.abs(df) + Math.abs(dc) > r) continue; const ff = x.fila + df, cc = x.columna + dc; if (ff >= 0 && cc >= 0 && ff < filasN && cc < colsN) arr[ff * colsN + cc] = 1; } };
  for (const x of estado.unidades) if (x.fila >= 0 && x.columna >= 0 && x.fila < filasN && x.columna < colsN) ocupada[x.fila * colsN + x.columna] = 1;
  for (const x of estado.edificios) {
    if (x.fila >= 0 && x.columna >= 0 && x.fila < filasN && x.columna < colsN) ocupada[x.fila * colsN + x.columna] = 1;
    if (!sinPegado && x.tipo !== 'empalizada' && x.tipo !== 'puerta' && !(tipo === 'milpa' && x.tipo === 'milpa')) marca(pegada, x, 1, false);
    if (x.bando && x.bando !== u.bando) marca(cercaEnemigo, x, dist, true);
  }
  for (const x of estado.nodos) if (x.cantidad > 0 && x.fila >= 0 && x.columna >= 0 && x.fila < filasN && x.columna < colsN) hayNodo[x.fila * colsN + x.columna] = 1;
  const zonaPropia = new Uint8Array(filasN * colsN);
  for (const x of estado.edificios) if (x.bando === u.bando && x.terminado) marca(zonaPropia, x, OBRA.radio, true);
  const zonaPacto = new Uint8Array(filasN * colsN), bloqueaPacto = !u.pacto && marcarZonaDelPacto(estado, u.bando, zonaPacto, filasN, colsN); // fase 3 (pactos): en el suelo del pacto no crecen los edificios de siempre
  const sustituye = tipo === 'atalaya' || tipo === 'puerta';
  // ¿Vale la casilla como solar de obra (no mina)? Mismas condiciones que casillaLibreParaObra, con las consultas ya marcadas; lo raro (tramos que se sustituyen) va por la regla de siempre.
  const solarLibre = (f, c, ix) => {
    if (estado.mapa[f][c] !== '.') return false;
    if (ocupada[ix] || hayNodo[ix]) return sustituye ? casillaLibreParaObra(estado, u.bando, f, c, tipo) : false;
    return !pegada[ix] && !cercaEnemigo[ix];
  };
  for (let f = 0; f < estado.mapa.length; f += 1) {
    for (let c = 0; c < estado.mapa[0].length; c += 1) {
      const ix = f * colsN + c;
      if (tipo === 'mina' ? (!hayNodo[ix] || !casillaDeMina(estado, u.bando, f, c)) : !solarLibre(f, c, ix)) continue;
      if (tipo === 'principal' && principales(estado, u.bando).some((p) => Math.abs(p.fila - f) + Math.abs(p.columna - c) < SEGUNDA_BASE.distancia)) continue;
      if (bloqueaPacto && zonaPacto[ix] === 1) continue;
      const zona = zonaPropia[ix] === 1; // = enZonaPropia(estado, bando, f, c), marcada una vez
      if (!zona && !(libres && casillaExplorada(estado, u.bando, f, c))) continue;
      let mejor = null;
      for (const [vf, vc] of vecinos4(f, c)) {
        const k = `${vf},${vc}`;
        if (coste.has(k) && (mejor === null || coste.get(k) < mejor.g)) mejor = { g: coste.get(k), d: [vf, vc] };
      }
      if (mejor && (zona || libres)) sitios.push({ fila: f, columna: c, desde: mejor.d, lejos: false });
      else if ((zona || libres) && lejano && vecinos4(f, c).some(([a, b]) => lejano.has(`${a},${b}`) || unidadEn(estado, a, b)?.bando === u.bando)) sitios.push({ fila: f, columna: c, desde: null, lejos: true });
    }
  }
  return sitios;
}

// Por qué no se puede levantar ESE edificio en ESA casilla (frase para quien juega); null si el solar vale.
export function motivoNoSolar(estado, bando, tipo, f, c, obrero = null) {
  if (!enMapa(f, c)) return 'Esa casilla no existe.';
  if (obrero && tipo !== 'mina') { const zp = motivoZonaDelPacto(estado, obrero, f, c); if (zp) return zp; } // fase 3 (pactos)
  if (tipo === 'mina') {
    if (!casillaDeMina(estado, bando, f, c)) {
      const n = nodoEn(estado, f, c);
      if (n?.fuente === 'cobre' && !yacimientoDisponible(estado, bando, n)) return `El cobre solo se explota desde la ${EDADES[2]}.`;
      if (n?.fuente === 'oro' && !yacimientoDisponible(estado, bando, n)) return `El oro solo se explota desde la ${EDADES[3]}.`;
      if (n && !puedeExplotar(estado, bando, n.fuente)) return `Ese yacimiento (${YACIMIENTOS_CULTO[n.fuente].nombre}) es de un culto: solo lo explota quien se ha transformado a ${YACIMIENTOS_CULTO[n.fuente].cultos.map((id) => CULTOS[id]?.nombre ?? id).join(' o ')}.`;
      return edificioPegado(estado, 'mina', f, c) && n && FUENTES_YACIMIENTO.includes(n.fuente) ? 'Deja al menos una casilla libre entre dos edificios (solo las empalizadas y los campos pueden ir pegados).' : n && FUENTES_YACIMIENTO.includes(n.fuente) ? 'Ese yacimiento está ocupado o hay un enemigo muy cerca.' : 'La mina va sobre un yacimiento libre (de obsidiana o, desde la 3.ª edad, de cobre).';
    }
  } else if (!casillaLibreParaObra(estado, bando, f, c, tipo)) {
    if (edificioPegado(estado, tipo, f, c) && terrenoEn(estado, f, c) === '.' && !unidadEn(estado, f, c) && !edificioEn(estado, f, c) && !nodoEn(estado, f, c)) return 'Deja al menos una casilla libre entre dos edificios (solo las empalizadas y los campos pueden ir pegados).';
    if (terrenoEn(estado, f, c) !== '.') return 'Ahí no hay llano: se construye sobre la hierba, no en el bosque, el agua ni la roca.';
    if (unidadEn(estado, f, c) || edificioEn(estado, f, c) || nodoEn(estado, f, c)) return 'Esa casilla está ocupada.';
    return 'Hay un edificio enemigo demasiado cerca.';
  }
  if (tipo === 'principal' && principales(estado, bando).some((p) => Math.abs(p.fila - f) + Math.abs(p.columna - c) < SEGUNDA_BASE.distancia)) return `Una segunda base tiene que quedar lejos de la primera (a ${SEGUNDA_BASE.distancia} casillas o más).`;
  if (enZonaPropia(estado, bando, f, c)) return null;
  if (!libresDe(estado).includes(tipo) && tipo !== 'principal') {
    const con = libresDe(estado).map((x) => `${x === 'granero' ? 'el' : 'la'} ${EDIFICIOS[x].etiqueta.toLowerCase()}`);
    return `Tiene que estar a ${OBRA.radio} casillas o menos de uno de tus edificios. Solo ${con.length > 1 ? `${con.slice(0, -1).join(', ')} y ${con[con.length - 1]}` : con[0]} se pueden poner lejos.`;
  }
  if (!casillaExplorada(estado, bando, f, c)) return 'Todavía no has explorado esa zona.';
  return null;
}

// Motivo por el que este bando no puede construir ese edificio ahora (null si puede).
export function motivoNoConstruir(estado, bando, tipo, sobreMuro = false, obrero = null) {
  const def = EDIFICIOS[tipo];
  if (!def || !ORDEN_CONSTRUIBLES.includes(tipo)) return 'Eso no se puede construir.';
  if (def.soloVivo && !estado.vivo) return 'Ese edificio solo se construye en el modo en tiempo real.';
  if (def.culto && estado.jugadores[bando].culto !== def.culto) return 'Ese edificio es de otro culto: el tuyo no puede construirlo.'; // los edificios de cada culto
  if (edadMinimaDe(estado, tipo) > edadDe(estado, bando)) return 'Hay que avanzar de edad para poder construirlo.';
  const coste = costeDeEdificio(estado, bando, tipo, sobreMuro);
  if (!puedePagar(estado, bando, coste)) return faltaTexto(estado, bando, coste);
  if (tipo === 'principal' && principales(estado, bando).length >= 1 + SEGUNDA_BASE.max) return `Ya tienes ${SEGUNDA_BASE.max === 1 ? 'una segunda base' : `${SEGUNDA_BASE.max} bases extra`}: es el máximo por ahora.`;
  if (tipo === 'maravilla' && edificiosDe(estado, bando, 'maravilla').length) return 'Ya tienes una Maravilla: solo se puede levantar una.';
  if (tipo === 'corral' && edificiosDe(estado, bando, 'corral').length >= CORRAL.maxPorCiudad) return `Ya tienes ${CORRAL.maxPorCiudad} corrales: es el máximo.`;
  if (tipo === 'mina' && !estado.nodos.some((n) => yacimientoDisponible(estado, bando, n) && n.cantidad > 0 && !edificioEn(estado, n.fila, n.columna))) return 'No queda ningún yacimiento libre.';
  if (obrero) { const tr = motivoTributoDeEdificio(estado, bando, obrero, tipo); if (tr) return tr; } // fase 3 (pactos): el primer edificio del pacto exige un tributo
  return null;
}

// Obras a medias propias a las que este aldeano puede ir a ayudar: [{ edificio, desde, lejos }].
export function obrasParaAyudar(estado, u) {
  if (!esAldeano(u) || u.actuado) return [];
  const { coste } = u.movido ? { coste: new Map([[`${u.fila},${u.columna}`, 0]]) } : alcanzables(estado, u);
  const lejano = u.movido ? null : alcanzables(estado, u, 60).coste;
  const lista = [];
  for (const e of edificiosDe(estado, u.bando).filter((x) => !x.terminado)) {
    if (u.obra === e.id || !puedeAyudarEnObra(u, e)) continue;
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

// A quién puede atacar un soldado: [{ clase, id, fila, columna, desdeAqui, desde }] donde «desde» es la casilla desde la que atacaría.
// Solo cuentan las unidades rivales que se ven (una escondida en el bosque no se puede atacar hasta que alguien se pegue a ella) y los edificios rivales.
export function objetivosDe(estado, u) {
  if (!combatiente(u) || noPelea(u) || u.actuado) return [];
  const candidatos = [
    ...unidadesDe(estado, otroBando(u.bando)).filter((x) => esVisiblePara(estado, x, u.bando)).map((x) => ({ clase: 'unidad', id: x.id, fila: x.fila, columna: x.columna })),
    ...estado.edificios.filter((e) => e.bando === otroBando(u.bando) && edificioVisiblePara(estado, e, u.bando)).map((e) => ({ clase: 'edificio', id: e.id, fila: e.fila, columna: e.columna })),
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
  const pb = { mapa: mapaDeBatalla(estado) }; // fase 20: alcanceValido solo mira el mapa y las dos piezas, no hace falta montar toda la partida
  const d = defensorDeBatalla(estado, objetivo);
  const objetivoPos = { fila: d.fila, columna: d.columna };
  let mejor = null;
  for (const [f, c, g] of alcance.celdas()) { // sin pasar por claves de texto
    if (Math.abs(f - objetivoPos.fila) + Math.abs(c - objetivoPos.columna) > 6) continue;
    if (!(f === u.fila && c === u.columna) && unidadEn(estado, f, c)) continue;
    const proxy = aUnidadDeBatalla(estado, { ...u, fila: f, columna: c });
    if (!alcanceValido(pb, proxy, d)) continue;
    const terreno = esAtalaya(edificioEn(estado, f, c)) ? 3 : ({ B: 2 }[terrenoEn(estado, f, c)] ?? 0);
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
  u.destino = null; u.tarea = null; u.postura = null;
  u.origen = [u.fila, u.columna]; u.obraAntes = u.obra; // para poder deshacer el movimiento mientras no haya actuado
  u.fila = f; u.columna = c; u.movido = true; u.casillasMovidas = coste.get(k); u.obra = null; if (u.cadena) u.cadena = null;
  return [{ tipo: 'mover', unidad: u.id, bando: u.bando, desde, camino, hasta: [f, c] }];
}

export function retirarUnidad(estado, u, sucesos) {
  if (estado.vivo && !u.revivio && esSoldado(u) && ((bonoDe(estado, u.bando, 'resurreccion') && estado.edificios.some((e) => e.bando === u.bando && e.terminado && distancia(e, u) <= BENDICION.radioCiudad)) || UNIDADES[u.tipo]?.renace)) { // renace: los esqueletos del Pacto mexica se recomponen una vez // fase 25: Mictlantecuhtli
    u.revivio = true; u.pv = Math.max(1, Math.round(u.pvMax * BENDICION.mictlanFraccion)); u.destino = null;
    sucesos.push({ tipo: 'revive', clase: 'unidad', id: u.id, nombre: nombreU(u), bando: u.bando, fila: u.fila, columna: u.columna });
    return;
  }
  if (UNIDADES[u.tipo]?.heroe && estado.jugadores[u.bando]) estado.jugadores[u.bando].heroesCaidos = (estado.jugadores[u.bando].heroesCaidos ?? 0) + 1; // si cae, se recupera pagando más cada vez (+25 %)
  estado.unidades = estado.unidades.filter((x) => x.id !== u.id);
  sucesos.push({ tipo: 'cae', clase: 'unidad', id: u.id, nombre: nombreU(u), bando: u.bando, fila: u.fila, columna: u.columna });
}

// `desmontar` (v 13-21): lo desmonta su dueño (no lo derriba nadie): suceso propio, sin daño a quien estuviera dentro de una atalaya y sin dejar a nadie trabajando en él.
function derribarEdificio(estado, e, sucesos, { desmontar = false } = {}) {
  const nombre = nombreEdificio(estado, e);
  estado.edificios = estado.edificios.filter((x) => x.id !== e.id);
  sucesos.push({ tipo: desmontar ? 'desmantela' : 'cae', clase: 'edificio', id: e.id, nombre, bando: e.bando, fila: e.fila, columna: e.columna, edificio: e.tipo });
  if (desmontar) for (const u of estado.unidades) { if (u.repara === e.id) u.repara = null; if (u.campo === e.id) u.campo = null; }
  if (esAtalaya(e) && !desmontar) { // quien estaba dentro de una atalaya derribada cae al suelo con daño
    const dentro = unidadEn(estado, e.fila, e.columna);
    if (dentro) dentro.pv = Math.max(1, dentro.pv - DANO_AL_CAER_ATALAYA);
  }
  for (const u of estado.unidades) if (u.obra === e.id) u.obra = null;
  if (e.guarnicion?.length) for (const u of e.guarnicion.splice(0)) { // v 13-25: los refugiados salen con daño, como quien cae de una atalaya
    const sitio = casillaLibreCerca(estado, e); if (!sitio) continue;
    u.fila = sitio[0]; u.columna = sitio[1]; u.pv = Math.max(1, u.pv - DANO_AL_CAER_ATALAYA); estado.unidades.push(u);
  }
  if (e.tipo === 'principal' && !estado.ganador && !principales(estado, e.bando).some((x) => x.terminado)) { estado.ganador = otroBando(e.bando); estado.motivoFin = 'principal'; } // fase 19: se pierde al caer TODOS los principales // si caen los dos principales a la vez, vale el primero que se procesa
}

const noPelea = (u) => !!UNIDADES[u.tipo].noPelea;
// Fase 15: el rayo del Sacerdote de Tláloc (`area`) también daña a los enemigos pegados al blanco (una fracción del daño hecho). `sucesos`: si se da, las bajas se retiran ya (por turnos);
// en tiempo real (null) las retira el barrido de bajas del pulso.
function salpicar(estado, u, rival, hecho, sucesos) {
  const a = UNIDADES[u.tipo].area;
  if (!a || !(hecho > 0)) return;
  const radio = a.radio + bonoDe(estado, u.bando, 'areaTlaloc');
  const dano = Math.max(1, Math.round(hecho * a.fraccion));
  for (const x of estado.unidades.filter((y) => y.bando !== u.bando && y.id !== rival.id && distancia(y, rival) <= radio)) {
    x.pv -= dano;
    estado.registro[x.bando].push(`${nombreU(x)} recibió ${dano} de daño del ataque de área de ${UNIDADES.sacerdote_tlaloc.nombre.toLowerCase()} enemigo.`);
    if (sucesos && x.pv <= 0) retirarUnidad(estado, x, sucesos);
  }
}
function atacar(estado, u, orden) {
  if (!esSoldado(u)) falla('Los obreros no atacan.');
  if (noPelea(u)) falla('El sacerdote no pelea: cura a quien tiene cerca.');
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
  if (UNIDADES[u.tipo].sigilo) u.descubierto = SIGILO.pulsosDescubierto; // fase 28: al atacar, el ninja queda a la vista
  if (UNIDADES[u.tipo].encanta && !edificio && prev.pvObjetivoFinal > 0) rival.encantado = UNIDADES[u.tipo].encanta; // la hechicera de Circe: la poción debilita un rato
  rival.pv = prev.pvObjetivoFinal;
  if (!edificio) salpicar(estado, u, rival, antes.objetivo - rival.pv, sucesos);
  u.pv = prev.pvAtacanteFinal;
  estado.registro[rival.bando].push(`${edificio ? nombreEdificio(estado, edificio) : nombreU(rival)} ${rival.pv > 0 ? `recibió ${antes.objetivo - rival.pv} de daño de ${nombreU(u).toLowerCase()} enemigo` : 'fue derribado'}.`);
  sucesos.push({
    tipo: 'ataque', atacante: u.id, bando: u.bando, objetivo, golpes: prev.golpes, desde: [u.fila, u.columna], hacia: [rival.fila, rival.columna],
    pvAntes: antes, pvDespues: { atacante: u.pv, objetivo: rival.pv }, contraataca: prev.contraataca,
  });
  if (rival.pv <= 0) { if (edificio) derribarEdificio(estado, edificio, sucesos); else retirarUnidad(estado, rival, sucesos); }
  if (u.pv <= 0) retirarUnidad(estado, u, sucesos);
  return sucesos;
}

// El obrero libre más cercano a una casilla (o, si no hay libres, el disponible más cercano) que puede levantar ahí ese edificio.
export function obreroParaObra(estado, bando, tipo, f, c) {
  const candidatos = unidadesDe(estado, bando).filter((x) => esAldeano(x) && !x.actuado && !x.movido && !x.obra)
    .sort((a, b) => (!!recursoQueRecoge(estado, a) - !!recursoQueRecoge(estado, b)) || (distancia(a, { fila: f, columna: c }) - distancia(b, { fila: f, columna: c })));
  return candidatos.find((x) => sitiosDeObra(estado, x, tipo).some((s) => s.fila === f && s.columna === c)) ?? null;
}

// Apunta dónde recogía el obrero antes de irse a construir, para volver solo cuando la obra acabe.
function recordarTarea(estado, u) {
  if (u.volverA) return;
  if (recursoQueRecoge(estado, u) || u.tarea) u.volverA = [u.fila, u.columna];
}

function construir(estado, u, orden) {
  if (!u) { // sin obrero elegido: va el libre más cercano al solar
    u = obreroParaObra(estado, estado.bandoActivo, orden.edificio, orden.fila, orden.columna);
    if (!u) falla('No hay ningún obrero libre que pueda llegar a ese solar.');
  }
  if (!esAldeano(u)) falla('Solo los obreros construyen.');
  if (u.actuado) falla('Ese obrero ya ha actuado este turno.');
  const tipo = orden.edificio;
  const sobreMuro = !!tramoSustituible(estado, u.bando, orden.fila, orden.columna, tipo) && tipo === 'atalaya'; // fase 16: la torre sobre un tramo propio cuesta menos
  const motivo = motivoNoConstruir(estado, u.bando, tipo, sobreMuro, u);
  if (motivo) falla(motivo);
  const zp = tipo === 'mina' ? null : motivoZonaDelPacto(estado, u, orden.fila, orden.columna);
  if (zp) falla(zp);
  const sitio = sitiosDeObra(estado, u, tipo).find((s) => s.fila === orden.fila && s.columna === orden.columna);
  if (!sitio && tipo === 'mina') falla(motivoNoSolar(estado, u.bando, tipo, orden.fila, orden.columna) ?? 'La mina va sobre un yacimiento libre.');
  if (!sitio) falla(motivoNoSolar(estado, u.bando, tipo, orden.fila, orden.columna, u) ?? 'Ahí no puede llegar ese obrero.');
  recordarTarea(estado, u);
  let sucesos;
  if (estado.vivo) { u.destino = null; u.tarea = null; u.postura = null; sucesos = []; } // tiempo real: nadie se mueve al dar la orden; camina el pulso siguiente
  else if (sitio.desde) sucesos = moverA(estado, u, sitio.desde[0], sitio.desde[1]);
  else sucesos = caminarHacia(estado, u, orden.fila, orden.columna);
  for (const [r, n] of Object.entries(costeDeEdificio(estado, u.bando, tipo, sobreMuro))) recursosDe(estado, u.bando)[r] -= n;
  for (const [r, n] of Object.entries(tributoDeEdificio(estado, u.bando, u, tipo))) recursosDe(estado, u.bando)[r] -= n; // fase 3: tributo de entrada del pacto
  const delPacto = saleDelPacto(estado, u, tipo);
  const viejo = tramoSustituible(estado, u.bando, orden.fila, orden.columna, tipo);
  if (viejo) estado.edificios.splice(estado.edificios.indexOf(viejo), 1); // el tramo se cambia por la torre o la puerta (se paga entera: el tramo no se devuelve)
  const e = nuevoEdificio(estado, tipo, u.bando, [orden.fila, orden.columna], { terminado: false });
  if (delPacto) e.pacto = true; // lo levanta un obrero del pacto: es un edificio del pacto (con su zona)
  if (viejo && tipo === 'atalaya') e.sobreMuro = true;
  if (viejo && tipo === 'puerta') e.progreso = 0; // la torre sobre el muro sigue cerrando el paso, también a los tuyos
  u.obra = e.id; u.repara = null; if (u.cadena) u.cadena = null; u.actuado = true; u.movido = true;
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
  if (!esAldeano(u)) falla('Solo los obreros construyen.');
  if (u.actuado) falla('Ese obrero ya ha actuado este turno.');
  const obra = obrasParaAyudar(estado, u).find((o) => o.edificio.id === orden.edificio);
  if (!obra) falla('No puede ir a ayudar en esa obra.');
  recordarTarea(estado, u);
  if (estado.vivo) { u.destino = null; u.tarea = null; u.postura = null; }
  const sucesos = estado.vivo ? [] : (obra.desde ? moverA(estado, u, obra.desde[0], obra.desde[1]) : caminarHacia(estado, u, obra.edificio.fila, obra.edificio.columna));
  u.obra = obra.edificio.id; u.repara = null; if (u.cadena) u.cadena = null; u.actuado = true; u.movido = true;
  sucesos.push({ tipo: 'ayudar', unidad: u.id, bando: u.bando, edificio: obra.edificio.id, lejos: !obra.desde });
  return sucesos;
}

// Deshacer el movimiento: la unidad vuelve a su casilla mientras no haya hecho nada más.
function deshacer(estado, u) {
  if (!u.origen || !u.movido || u.actuado) falla('Ya no se puede deshacer: esa unidad ha actuado o no se ha movido.');
  if (unidadEn(estado, u.origen[0], u.origen[1])) falla('Su casilla de antes está ocupada.');
  const desde = [u.fila, u.columna];
  u.fila = u.origen[0]; u.columna = u.origen[1];
  u.obra = u.obraAntes && estado.edificios.some((e) => e.id === u.obraAntes && !e.terminado) ? u.obraAntes : null;
  u.movido = false; u.casillasMovidas = 0; u.origen = null; u.obraAntes = null; u.destino = null;
  return [{ tipo: 'deshacer', unidad: u.id, bando: u.bando, desde, hasta: [u.fila, u.columna] }];
}

function reclutar(estado, orden) {
  if (estado.ganador) falla('La partida ya ha terminado.');
  const e = edificioPorId(estado, orden.edificio);
  if (!e || e.bando !== estado.bandoActivo) falla('Ese edificio no es tuyo.');
  if (e.produccion && e.terminado) { // v 13-33: ya está creando: cada toque añade uno a la cola (se paga ya)
    const motivoCola = motivoNoEncolar(estado, e, orden.unidad);
    if (motivoCola) falla(motivoCola);
    const pide = Math.min(Math.max(1, Math.floor(Number(orden.cantidad) || 1)), ORDENES.obrerosSeguidosMax);
    for (let i = 0; i < pide && !motivoNoEncolar(estado, e, orden.unidad); i += 1) encolarReclutar(estado, e, orden.unidad); // lo que quepa y se pueda pagar
    return [{ tipo: 'reclutar', edificio: e.id, bando: e.bando, unidad: orden.unidad, encolado: true }];
  }
  const motivo = motivoNoReclutar(estado, e, orden.unidad);
  if (motivo) falla(motivo);
  const mas = orden.repetir ? true : Math.min(Math.max(0, Math.floor(Number(orden.cantidad) || 1) - 1), ORDENES.obrerosSeguidosMax - 1);
  empezarReclutar(estado, e, orden.unidad, mas);
  return [{ tipo: 'reclutar', edificio: e.id, bando: e.bando, unidad: orden.unidad }];
}

// Entrenar: un obrero entra en el edificio de entrenamiento (si no está pegado, antes se acerca), paga el coste y desaparece del mapa hasta que sale convertido.
function entrenar(estado, orden) {
  if (estado.ganador) falla('La partida ya ha terminado.');
  const e = edificioPorId(estado, orden.edificio);
  if (!e || e.bando !== estado.bandoActivo) falla('Ese edificio no es tuyo.');
  const u = unidadPorId(estado, orden.unidad);
  if (!u || u.bando !== e.bando) falla('Hace falta un obrero tuyo.');
  const motivo = motivoNoEntrenar(estado, e, orden.unidadTipo, !esAldeano(u));
  if (motivo) falla(motivo);
  const opcion = obrerosParaEntrenar(estado, e, orden.unidadTipo, true).find((o) => o.obrero.id === u.id);
  if (!opcion) falla('Esa unidad no puede ir a entrenar ahí.');
  if (estado.vivo && distancia(u, e) !== 1) { // tiempo real: camina sola hacia la casa y entra al llegar (paga entonces)
    u.destino = { tipo: 'entrenar', edificio: e.id, unidadTipo: orden.unidadTipo, metas: [] }; u.tarea = null; u.postura = null; u.obra = null; u.repara = null; if (u.cadena) u.cadena = null; u.volverA = null;
    return [{ tipo: 'destino', unidad: u.id, bando: u.bando }];
  }
  if (opcion.lejos) { // está lejos: camina sola cada turno y entra al llegar (paga entonces)
    const paso = pasoHaciaMetas(estado, u, vecinos4(e.fila, e.columna));
    const sucesos = moverA(estado, u, paso[0], paso[1]);
    u.destino = { tipo: 'entrenar', edificio: e.id, unidadTipo: orden.unidadTipo, metas: [] };
    sucesos.push({ tipo: 'destino', unidad: u.id, bando: u.bando });
    return sucesos;
  }
  const sucesos = opcion.desde && !estado.vivo ? moverA(estado, u, opcion.desde[0], opcion.desde[1]) : [];
  entrarAEntrenar(estado, e, u, orden.unidadTipo);
  sucesos.push({ tipo: 'entrenar', unidad: u.id, bando: e.bando, edificio: e.id, unidadTipo: orden.unidadTipo, fila: e.fila, columna: e.columna });
  return sucesos;
}

// Ir: toca una casilla lejana y la unidad camina sola cada turno hasta llegar (se cancela con otra orden o si aparece un enemigo a la vista).
function ir(estado, u, orden) {
  if (u.actuado || u.movido) falla(`${nombreU(u)} ya ha actuado este turno.`);
  if (!enMapa(orden.fila, orden.columna)) falla('Esa casilla no existe.');
  const metas = metasDe(estado, orden.fila, orden.columna);
  if (!metas.length) falla('Ahí no se puede ir.');
  // Fase 16 (tiempo real): ir a un campo o corral propio terminado = quedarse trabajándolo (uno por campo). Cualquier otro destino suelta el campo.
  let campoNuevo = null;
  if (estado.vivo && esAldeano(u)) {
    const ed = edificioEn(estado, orden.fila, orden.columna);
    if (ed && ed.bando === u.bando && ed.terminado && (ed.tipo === 'milpa' || ed.tipo === 'corral')) {
      if (estado.unidades.some((x) => x.id !== u.id && x.bando === u.bando && x.campo === ed.id)) falla(`${ed.tipo === 'milpa' ? 'Ese campo' : 'Ese corral'} ya tiene un obrero.`);
      campoNuevo = ed.id;
    }
    u.campo = campoNuevo;
  }
  const { coste } = alcanzables(estado, u);
  u.volverA = null; u.repara = null;
  recordarReunion(estado, u, orden.fila, orden.columna, orden);
  if (estado.vivo) { // tiempo real: solo se fija el destino; el paso lo da el pulso siguiente (para los dos bandos a la vez)
    if (metas.some(([f, c]) => f === u.fila && c === u.columna)) { u.destino = null; u.tarea = null; u.postura = null; return [{ tipo: 'destino', unidad: u.id, bando: u.bando }]; }
    if (!pasoHaciaMetas(estado, u, metas)) falla('No hay camino hasta ahí.');
    u.destino = { tipo: 'ir', fila: orden.fila, columna: orden.columna, metas }; u.tarea = null; u.postura = null; u.obra = null; if (u.cadena) u.cadena = null;
    return [{ tipo: 'destino', unidad: u.id, bando: u.bando }];
  }
  const cerca = metas.find(([f, c]) => coste.has(`${f},${c}`) && !(f === u.fila && c === u.columna));
  if (cerca) return moverA(estado, u, cerca[0], cerca[1]);
  const paso = pasoHaciaMetas(estado, u, metas);
  if (!paso) falla('No hay camino hasta ahí.');
  const sucesos = moverA(estado, u, paso[0], paso[1]);
  u.destino = { tipo: 'ir', fila: orden.fila, columna: orden.columna, metas };
  sucesos.push({ tipo: 'destino', unidad: u.id, bando: u.bando });
  return sucesos;
}

// ---------------------------------------------------------------
// Órdenes que duran (fase 6): punto de reunión de los obreros nuevos y órdenes de los soldados que se repiten cada turno
// ---------------------------------------------------------------

// Cuando se manda a un obrero a una reserva, ese tipo de recurso pasa a ser el punto de reunión por defecto (a menos que el jugador haya fijado uno).
function recordarReunion(estado, u, f, c, orden) {
  if (orden?.ia) return; // la máquina reparte a sus obreros según lo que necesita: no usa el punto de reunión
  const j = estado.jugadores[u.bando];
  if (!esAldeano(u) || (j.reunion && j.reunion.fijada)) return;
  const nodo = nodoEn(estado, f, c) ?? recursoQueRecoge(estado, { ...u, fila: f, columna: c })?.nodo;
  if (nodo) j.reunion = { fila: nodo.fila, columna: nodo.columna, fijada: false };
}

// Fija (o quita, con `quitar: true`) el punto de reunión del edificio principal. No gasta el turno de nadie.
function fijarReunion(estado, orden) {
  if (estado.ganador) falla('La partida ya ha terminado.');
  const ed = orden.edificio ? edificioPorId(estado, orden.edificio) : null;
  if (ed && ed.tipo !== 'principal') return fijarReunionDeEdificio(estado, orden, ed); // v 13-29: cada edificio militar tiene su propio punto
  const j = estado.jugadores[estado.bandoActivo];
  if (orden.quitar) { j.reunion = null; return [{ tipo: 'reunion', bando: estado.bandoActivo, fila: null, columna: null }]; }
  if (!enMapa(orden.fila, orden.columna)) falla('Esa casilla no existe.');
  const nodo = nodoEn(estado, orden.fila, orden.columna);
  if (!nodo && !metasDe(estado, orden.fila, orden.columna).length) falla('Ahí no se puede reunir a los obreros.');
  j.reunion = { fila: orden.fila, columna: orden.columna, fijada: true };
  return [{ tipo: 'reunion', bando: estado.bandoActivo, fila: orden.fila, columna: orden.columna }];
}

// v 13-29: punto de reunión de un edificio militar (solo para la tropa recién creada en él). `quitar: true` lo borra. No gasta el turno de nadie.
function fijarReunionDeEdificio(estado, orden, e) {
  if (e.bando !== estado.bandoActivo) falla('Ese edificio no es tuyo.');
  if (!e.terminado || !ENTRENAMIENTO[e.tipo]) falla('Ese edificio no crea tropa.');
  if (orden.quitar) { delete e.reunion; return [{ tipo: 'reunion', bando: e.bando, edificio: e.id, fila: null, columna: null }]; }
  if (!enMapa(orden.fila, orden.columna)) falla('Esa casilla no existe.');
  if (!metasDe(estado, orden.fila, orden.columna).length) falla('Ahí no se puede reunir a la tropa.');
  e.reunion = { fila: orden.fila, columna: orden.columna };
  return [{ tipo: 'reunion', bando: e.bando, edificio: e.id, fila: orden.fila, columna: orden.columna }];
}

// Crear tropa directamente en un edificio militar: paga el coste completo y entra en la cola del edificio (ver crearEnEdificio).
function crear(estado, orden) {
  if (estado.ganador) falla('La partida ya ha terminado.');
  const e = edificioPorId(estado, orden.edificio);
  if (!e || e.bando !== estado.bandoActivo) falla('Ese edificio no es tuyo.');
  const motivo = motivoNoCrear(estado, e, orden.unidadTipo);
  if (motivo) falla(motivo);
  crearEnEdificio(estado, e, orden.unidadTipo);
  return [{ tipo: 'crear', bando: e.bando, edificio: e.id, unidadTipo: orden.unidadTipo, fila: e.fila, columna: e.columna }];
}

// Lo que ve el soldado `u` del objetivo `o` ({clase, id}) o null si ya no existe o se ha escondido.
function objetivoVivo(estado, u, o) {
  if (o.clase === 'edificio') { const e = edificioPorId(estado, o.id); return e && e.bando !== u.bando && edificiosRivalesConocidos(estado, u.bando).some((x) => x.id === e.id) ? { fila: e.fila, columna: e.columna } : null; }
  const x = unidadPorId(estado, o.id);
  return x && x.bando !== u.bando && esVisiblePara(estado, x, u.bando) ? { fila: x.fila, columna: x.columna } : null;
}

// Un paso hacia una casilla (el soldado camina todo lo que le deja su movimiento). false si no hay camino.
function acercarse(estado, u, metas) {
  if (u.movido) return [];
  const paso = pasoHaciaMetas(estado, u, metas);
  if (!paso || (paso[0] === u.fila && paso[1] === u.columna)) return null;
  return moverA(estado, u, paso[0], paso[1]);
}

// ---------------------------------------------------------------
// v 13-23: aldeanos que defienden la ciudad. `u.lucha` = { ultimo (pulso con enemigos a la vista), ciudad (sale de «¡A las armas!»), vuelta (lo que hacía) }.
// ---------------------------------------------------------------
const pulsoDe = (estado) => estado.vivo?.pulso ?? 0;
export const enCiudad = (estado, bando, o, radio = DEFENSA_CIUDAD.radioCiudad) => estado.edificios.some((e) => e.bando === bando && e.terminado && distancia(e, o) <= radio);
// Enemigos (unidades que se ven) dentro de la ciudad de `bando`, el más cercano al edificio principal primero.
export function enemigosEnCiudad(estado, bando) {
  const p = estado.edificios.find((e) => e.bando === bando && e.tipo === 'principal');
  return estado.unidades.filter((x) => x.bando !== bando && esVisiblePara(estado, x, bando) && enCiudad(estado, bando, x))
    .sort((a, b) => (p ? distancia(a, p) - distancia(b, p) : 0) || a.pv - b.pv || a.id.localeCompare(b.id));
}
function armarse(estado, u, ciudad) {
  if (u.lucha) { if (ciudad) u.lucha.ciudad = true; u.lucha.ultimo = pulsoDe(estado); return; }
  const trabaja = !!(recursoQueRecoge(estado, u) || u.tarea || u.campo);
  u.lucha = { ultimo: pulsoDe(estado), ciudad, vuelta: { puesto: trabaja ? [u.fila, u.columna] : null, tarea: u.tarea ?? null, obra: u.obra ?? null, repara: u.repara ?? null } };
  u.obra = null; u.repara = null; u.postura = null; u.volverA = null; if (u.cadena) u.cadena = null;
}
// Termina la pelea de un aldeano: se acuerda de su tarea y vuelve a ella.
export function desarmar(estado, u) {
  const v = u.lucha?.vuelta; u.lucha = null;
  u.destino = null; u.postura = null;
  if (!v) return;
  if (v.obra && estado.edificios.some((e) => e.id === v.obra && !e.terminado)) u.obra = v.obra;
  else if (v.repara && edificioPorId(estado, v.repara)) u.repara = v.repara;
  else if (v.puesto) { u.tarea = v.tarea ?? u.tarea; if (u.fila !== v.puesto[0] || u.columna !== v.puesto[1]) u.destino = { tipo: 'ir', fila: v.puesto[0], columna: v.puesto[1], metas: [[v.puesto[0], v.puesto[1]]] }; }
}
// Un paso por pulso de los aldeanos en pelea: los de «¡A las armas!» eligen enemigo dentro de la ciudad, no salen de ella, y todos vuelven a lo suyo tras `esperaPulsos` sin enemigos.
export function pasoDeDefensaCiudad(estado, bando) {
  const ahora = pulsoDe(estado);
  const enemigos = enemigosEnCiudad(estado, bando);
  for (const u of unidadesDe(estado, bando).filter((x) => esAldeano(x) && x.lucha)) {
    const l = u.lucha;
    if (l.ciudad) {
      const d = u.destino?.tipo === 'perseguir' ? u.destino.objetivo : null;
      const vivo = d && d.clase === 'unidad' && enemigos.some((x) => x.id === d.id);
      if (!vivo) { // su enemigo cayó o salió de la ciudad: otro de dentro, el más cercano a él
        u.destino = null;
        const otro = enemigos.slice().sort((a, b) => distancia(a, u) - distancia(b, u))[0];
        if (otro) u.destino = { tipo: 'perseguir', objetivo: { clase: 'unidad', id: otro.id }, metas: [] };
      }
      if (!enCiudad(estado, bando, u, DEFENSA_CIUDAD.radioCiudad + 1)) { desarmar(estado, u); continue; } // no persigue fuera
    }
    if (enemigos.length || u.destino?.tipo === 'perseguir') l.ultimo = ahora;
    else if (ahora - l.ultimo >= DEFENSA_CIUDAD.esperaPulsos) desarmar(estado, u);
  }
}
// v 13-25: Guarnición. Refugiar mete (al instante) a los obreros más cercanos de dentro de la ciudad hasta el tope; salir los saca junto al edificio, libres.
function refugiar(estado, orden) {
  const bando = estado.bandoActivo, e = edificioPorId(estado, orden.edificio);
  if (!estado.vivo) falla('Esto solo vale en tiempo real.');
  if (!e || e.bando !== bando || e.tipo !== 'principal' || !e.terminado) falla('Ese edificio no es tu edificio principal.');
  if (!bonoDe(estado, bando, 'guarnicionPrincipal')) falla('Hace falta la mejora Guarnición.');
  e.guarnicion ??= [];
  const sitios = GUARNICION.max - e.guarnicion.length;
  if (sitios <= 0) falla('Ya está lleno.');
  const gente = unidadesDe(estado, bando).filter((u) => esAldeano(u) && enCiudad(estado, bando, u)).sort((a, b) => distancia(a, e) - distancia(b, e) || a.id.localeCompare(b.id)).slice(0, sitios);
  if (!gente.length) falla('No hay obreros dentro de la ciudad.');
  for (const u of gente) {
    u.destino = null; u.postura = null; u.obra = null; u.repara = null; u.lucha = null; u.volverA = null; u.actuado = true; u.movido = true;
    estado.unidades = estado.unidades.filter((x) => x.id !== u.id); e.guarnicion.push(u);
  }
  return gente.map((u) => ({ tipo: 'destino', unidad: u.id, bando }));
}
function sacarGuarnicion(estado, orden) {
  const bando = estado.bandoActivo, e = edificioPorId(estado, orden.edificio);
  if (!e || e.bando !== bando || !e.guarnicion?.length) falla('No hay nadie dentro.');
  const fuera = [];
  for (const u of e.guarnicion.slice()) {
    const sitio = casillaLibreCerca(estado, e); if (!sitio) break;
    e.guarnicion.splice(e.guarnicion.indexOf(u), 1); u.fila = sitio[0]; u.columna = sitio[1]; u.actuado = false; u.movido = false; estado.unidades.push(u); fuera.push(u);
  }
  if (!fuera.length) falla('No hay sitio para salir.');
  return fuera.map((u) => ({ tipo: 'destino', unidad: u.id, bando }));
}
function alasArmas(estado) {
  const bando = estado.bandoActivo;
  if (!estado.vivo) falla('Esto solo vale en tiempo real.');
  if (!enemigosEnCiudad(estado, bando).length) falla('No hay enemigos dentro de la ciudad.');
  const gente = unidadesDe(estado, bando).filter((u) => esAldeano(u) && enCiudad(estado, bando, u));
  if (!gente.length) falla('No hay obreros dentro de la ciudad.');
  for (const u of gente) armarse(estado, u, true);
  pasoDeDefensaCiudad(estado, bando);
  return gente.map((u) => ({ tipo: 'destino', unidad: u.id, bando }));
}
function volverAlTrabajo(estado) {
  const bando = estado.bandoActivo;
  const gente = unidadesDe(estado, bando).filter((u) => u.lucha);
  if (!gente.length) falla('Nadie está peleando.');
  for (const u of gente) desarmar(estado, u);
  return gente.map((u) => ({ tipo: 'destino', unidad: u.id, bando }));
}

// Atacar a un objetivo y seguir persiguiéndolo cada turno hasta que caiga o se dé otra orden.
function perseguir(estado, u, orden) {
  if (!esSoldado(u) && !estado.vivo) falla('Los obreros no atacan.');
  if (noPelea(u)) falla('El sacerdote no pelea: cura a quien tiene cerca.');
  if (u.actuado) falla(`${nombreU(u)} ya ha actuado este turno.`);
  const o = orden.objetivo;
  if (!o || !objetivoVivo(estado, u, o)) falla('Ese objetivo no se puede atacar.');
  if (!esSoldado(u)) armarse(estado, u, false); // v 13-23: un obrero al que mandas atacar pelea con lo suyo (poco) y luego vuelve a lo que hacía
  return ejecutarLarga(estado, u, { tipo: 'perseguir', objetivo: { clase: o.clase, id: o.id }, metas: [] });
}

// Caminar a una casilla peleando con lo que se encuentre por el camino.
function atacarMover(estado, u, orden) {
  if (!esSoldado(u)) falla('Los obreros no atacan.');
  if (noPelea(u)) return ir(estado, u, orden); // el sacerdote solo acompaña: camina hasta la casilla sin pelear
  if (u.actuado) falla(`${nombreU(u)} ya ha actuado este turno.`);
  if (!enMapa(orden.fila, orden.columna)) falla('Esa casilla no existe.');
  return ejecutarLarga(estado, u, { tipo: 'amover', fila: orden.fila, columna: orden.columna, metas: [] });
}

// Defender aquí: se queda quieto y ataca a quien entre en su alcance, cada turno.
function defender(estado, u) {
  if (!esSoldado(u)) falla('Los obreros no defienden.');
  if (noPelea(u)) falla('El sacerdote no pelea: se queda y cura a quien tiene cerca.');
  u.destino = null; u.postura = 'defender'; u.volverA = null;
  if (estado.vivo) return [{ tipo: 'esperar', unidad: u.id }]; // tiempo real: se queda y pega a lo que entre a su alcance en los pulsos siguientes
  const sucesos = [];
  hacerLaLarga(estado, u, sucesos, []);
  u.actuado = true; u.movido = true;
  return [...sucesos, { tipo: 'esperar', unidad: u.id }];
}

// Pone la orden larga en la unidad y da ya el primer paso de este turno.
function ejecutarLarga(estado, u, destino) {
  u.postura = null; u.volverA = null;
  if (estado.vivo) { u.destino = destino; return [{ tipo: 'destino', unidad: u.id, bando: u.bando }]; } // tiempo real: la orden se cumple en los pulsos
  const sucesos = [], lineas = [];
  u.destino = destino;
  hacerLaLarga(estado, u, sucesos, lineas);
  if (unidadPorId(estado, u.id) && u.destino) sucesos.push({ tipo: 'destino', unidad: u.id, bando: u.bando });
  return sucesos;
}

// Lo que hace un soldado con orden larga o postura en un turno: atacar lo que pueda y, si no, acercarse. Quita la orden cuando se cumple o ya no se puede.
function hacerLaLarga(estado, u, sucesos, lineas, intentos = null) {
  const d = u.destino, postura = u.postura;
  if (!d && postura !== 'defender') return;
  const nombre = nombreU(u).toLowerCase();
  const terminar = (texto) => { u.destino = null; if (texto) lineas.push(texto); };
  const golpear = (o) => {
    if (intentos) { // tiempo real (fase 12): no se pega aquí; se apunta el golpe y se resuelve después, a la vez que el de todos (ver resolverGolpes)
      if (!o.desdeAqui && !u.movido && o.desde) { // los tiradores y quien aún no llega se colocan antes (hasta `pasos` casillas)
        try { sucesos.push(...moverA(estado, u, o.desde[0], o.desde[1])); } catch { return false; }
        u.destino = d; u.postura = postura;
      }
      if (!enAlcance(estado, u, o)) return true;       // se ha acercado: pegará en un pulso próximo
      if ((u.espera ?? 0) <= 0) intentos.push({ unidad: u.id, objetivo: { clase: o.clase, id: o.id } }); // si está recargando, espera su turno
      return true;
    }
    try { sucesos.push(...atacar(estado, u, { objetivo: { clase: o.clase, id: o.id }, desde: o.desdeAqui ? null : o.desde })); } catch { return false; }
    if (unidadPorId(estado, u.id)) { u.destino = d; u.postura = postura; if (d?.tipo === 'perseguir' && !objetivoVivo(estado, u, d.objetivo)) u.destino = null; }
    return true;
  };
  if (d?.tipo === 'perseguir') {
    const pos = objetivoVivo(estado, u, d.objetivo);
    if (!pos) return terminar(`Un ${nombre} ya no tiene a quién perseguir.`);
    const o = objetivosDe(estado, u).find((x) => x.id === d.objetivo.id);
    if (o) { golpear(o); return; }
    const edificio = d.objetivo.clase === 'edificio' ? edificioPorId(estado, d.objetivo.id) : null;
    const metas = edificio ? vecinos4(edificio.fila, edificio.columna) : vecinos4(pos.fila, pos.columna);
    try { if (acercarse(estado, u, metas) === null) terminar(`Un ${nombre} no encuentra camino hasta su objetivo.`); else u.destino = d; } catch { terminar(); }
  } else if (d?.tipo === 'amover') {
    const opciones = objetivosDe(estado, u).sort((a, b) => ((a.clase === 'unidad' ? 0 : 1) - (b.clase === 'unidad' ? 0 : 1)) || (distancia(u, a) - distancia(u, b)));
    if (opciones.length) { golpear(opciones[0]); return; }
    if (u.fila === d.fila && u.columna === d.columna) return terminar();
    const metas = metasDe(estado, d.fila, d.columna);
    try { if (acercarse(estado, u, metas) === null) terminar(`Un ${nombre} no encuentra camino hasta la casilla.`); else { u.destino = d; if (metas.some(([f, c]) => f === u.fila && c === u.columna)) terminar(); } } catch { terminar(); }
  } else if (postura === 'defender') {
    const enReach = objetivosDe(estado, u).filter((o) => o.desdeAqui && o.clase === 'unidad').sort((a, b) => unidadPorId(estado, a.id).pv - unidadPorId(estado, b.id).pv);
    if (enReach.length) golpear(enReach[0]);
  }
}

// Al empezar el turno de `bando`: sus soldados con orden larga o en postura de defensa hacen lo suyo. Devuelve los sucesos (para animar).
function ordenesLargas(estado, bando) {
  const sucesos = [], lineas = [];
  for (const u of unidadesDe(estado, bando).filter((x) => combatiente(x) && ((x.destino && ['perseguir', 'amover'].includes(x.destino.tipo)) || x.postura))) {
    if (estado.ganador) break;
    if (!unidadPorId(estado, u.id)) continue;
    const antes = sucesos.length;
    hacerLaLarga(estado, u, sucesos, lineas);
    if (sucesos.length === antes && u.destino && !u.actuado) { /* anda sin sucesos: no pasa nada */ }
  }
  if (estado.resumen) estado.resumen.lineas.push(...lineas);
  return sucesos;
}

// ---------------------------------------------------------------
// Tiempo real (fase 12): lo que hacen los soldados en un pulso y cómo se resuelven los golpes a la vez
// ---------------------------------------------------------------

// Los soldados de `bando` con orden larga, o quietos (que se defienden solos de lo que les llegue a tiro) dan su paso y apuntan los golpes que pueden dar.
// Entre soldados del mismo bando va primero el de número más bajo. `intentos` recoge los golpes: { unidad, objetivo }.
export function pasoDeSoldados(estado, bando, intentos, sucesos, lineas = []) {
  const soldados = unidadesDe(estado, bando).filter((x) => combatiente(x)).sort((a, b) => (Number(a.id.slice(1)) - Number(b.id.slice(1))));
  for (const u of soldados) { // la recarga baja un pulso; el primer golpe de cada unidad se reparte por su número para que no peguen todos a la vez
    if (u.espera === undefined) u.espera = Number(u.id.slice(1)) % TIEMPO_REAL.cadenciaGolpe;
    else if (u.espera > 0) u.espera -= 1;
  }
  for (const u of soldados) {
    if (estado.ganador) break;
    if (!unidadPorId(estado, u.id) || u.aturdido > 0) continue; // fase 25: el aturdido por el trueno ni anda ni golpea
    const quieta = !u.destino && !u.postura; // sin orden: se defiende sola
    if (quieta) u.postura = 'defender';
    else if (!(u.destino && ['perseguir', 'amover'].includes(u.destino.tipo)) && u.postura !== 'defender') continue; // anda con un destino simple: ya lo ha dado el paso del turno
    hacerLaLarga(estado, u, sucesos, lineas, intentos);
    if (quieta) u.postura = null;
  }
}

// Resuelve todos los golpes del pulso A LA VEZ, sin ventaja para nadie: el daño de cada golpe y de su contragolpe se calcula con las vidas de antes del
// pulso, se aplica todo junto y solo entonces caen los que se quedan sin vida (dos que se matan entre sí caen los dos).
// Dos soldados que se apuntan el uno al otro cuentan como UN cruce (golpe y respuesta): vale el golpe del bando que «va primero» este pulso (cambia cada pulso).
export function resolverGolpes(estado, intentos, primero) {
  const sucesos = [];
  const porUnidad = new Map(intentos.map((i) => [i.unidad, i]));
  const validos = [];
  for (const i of intentos) {
    const u = unidadPorId(estado, i.unidad);
    if (!u) continue;
    const otro = i.objetivo.clase === 'unidad' ? porUnidad.get(i.objetivo.id) : null;
    if (otro && otro.objetivo.clase === 'unidad' && otro.objetivo.id === i.unidad && u.bando !== primero) { u.espera = TIEMPO_REAL.cadenciaGolpe; continue; } // su golpe fue la respuesta al del otro
    validos.push(i);
  }
  validos.sort((a, b) => ((unidadPorId(estado, a.unidad).bando === primero ? 0 : 1) - (unidadPorId(estado, b.unidad).bando === primero ? 0 : 1)) || (Number(a.unidad.slice(1)) - Number(b.unidad.slice(1))));
  const previstos = validos.map((i) => {
    const u = unidadPorId(estado, i.unidad);
    const edificio = i.objetivo.clase === 'edificio' ? edificioPorId(estado, i.objetivo.id) : null;
    const rival = edificio ?? unidadPorId(estado, i.objetivo.id);
    if (!rival || !esObjetivoValido(estado, u, i.objetivo) || !enAlcance(estado, u, i.objetivo)) return null;
    return { i, u, edificio, rival, prev: preverAtaque(estado, i.unidad, i.objetivo) };
  }).filter(Boolean);
  for (const p of previstos) { // ahora sí se aplica todo, con las cifras ya calculadas
    const { i, u, edificio, rival, prev } = p;
    const antes = { atacante: u.pv, objetivo: rival.pv };
    rival.pv -= antes.objetivo - prev.pvObjetivoFinal;
    const pct = bonoDe(estado, u.bando, 'danoPct'); // fase 25: Tezcatlipoca, Vulcano, Susanoo: más daño, con el resto guardado en la unidad para que no se pierda (sin azar)
    if (pct > 0 && antes.objetivo - prev.pvObjetivoFinal > 0) { u.restoDano = (u.restoDano ?? 0) + (antes.objetivo - prev.pvObjetivoFinal) * pct; const extra = Math.floor(u.restoDano + 1e-9); if (extra > 0) { u.restoDano -= extra; rival.pv -= extra; } }
    if (!edificio) salpicar(estado, u, rival, antes.objetivo - prev.pvObjetivoFinal, null);
    const xp = danoExtraDelPacto(estado, u); // fase 3 (pactos): +daño de las unidades del pacto dentro de su zona
    if (xp > 0 && antes.objetivo - prev.pvObjetivoFinal > 0) { u.restoPacto = (u.restoPacto ?? 0) + (antes.objetivo - prev.pvObjetivoFinal) * xp; const ex = Math.floor(u.restoPacto + 1e-9); if (ex > 0) { u.restoPacto -= ex; rival.pv -= ex; } }
    if (!edificio) rival.pv += anularDanoDelPacto(estado, rival, antes.objetivo - prev.pvObjetivoFinal); // y +vida efectiva: parte del golpe recibido se anula
    u.pv -= antes.atacante - prev.pvAtacanteFinal;
    u.pv += anularDanoDelPacto(estado, u, antes.atacante - prev.pvAtacanteFinal);
    if (!edificio && rival.pv <= 0 && u.pv > 0 && esSoldado(rival)) { // botín (Saqueo, Triunfo) y favor en los Pactos: matar a un soldado enemigo
      const bt = bonoDe(estado, u.bando, 'botin'); if (bt) { const rc = recursosDe(estado, u.bando); rc.comida += bt; rc.madera += bt; }
      const jk = estado.jugadores[u.bando]; if (jk.culto && CULTOS[jk.culto]?.via === 'pacto') jk.recursos.favor = (jk.recursos.favor ?? 0) + (CULTOS[jk.culto].favorPorBaja ?? RITUAL.favorPorBaja);
    }
    if (edificio && rival.pv <= 0 && u.pv > 0) { const jk = estado.jugadores[u.bando], saqueo = jk.culto ? CULTOS[jk.culto].favorPorDerribo : 0; if (saqueo) jk.recursos.favor = (jk.recursos.favor ?? 0) + saqueo; } // el saqueo: derribar un edificio da favor a quien lo pide (Japón · Pacto)
    if (!edificio && rival.pv <= 0 && u.pv > 0) { const cura = bonoDe(estado, u.bando, 'curaAlMatar'); if (cura) u.pv = Math.min(u.pvMax, u.pv + Math.max(1, Math.round(u.pvMax * cura))); } // fase 25: Victoria
    u.actuado = true; u.movido = true; u.espera = TIEMPO_REAL.cadenciaGolpe;
    if (UNIDADES[u.tipo].encanta && !edificio && rival.pv > 0) rival.encantado = UNIDADES[u.tipo].encanta; // la hechicera de Circe: la poción debilita un rato
    if (UNIDADES[u.tipo].sigilo) u.descubierto = SIGILO.pulsosDescubierto; // fase 28: al atacar, el ninja queda a la vista
    estado.registro[rival.bando].push(`${edificio ? nombreEdificio(estado, edificio) : nombreU(rival)} ${rival.pv > 0 ? `recibió ${antes.objetivo - Math.max(0, rival.pv)} de daño de ${nombreU(u).toLowerCase()} enemigo` : 'fue derribado'}.`);
    sucesos.push({
      tipo: 'ataque', atacante: u.id, bando: u.bando, objetivo: i.objetivo, golpes: prev.golpes, desde: [u.fila, u.columna], hacia: [rival.fila, rival.columna],
      pvAntes: antes, pvDespues: { atacante: Math.max(0, u.pv), objetivo: Math.max(0, rival.pv) }, contraataca: prev.contraataca,
    });
  }
  // Las bajas, todas juntas y siempre en el mismo orden (primero las unidades por número, luego los edificios).
  for (const u of estado.unidades.filter((x) => x.pv <= 0).sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)))) retirarUnidad(estado, u, sucesos);
  for (const e of estado.edificios.filter((x) => x.pv <= 0).sort((a, b) => a.id.localeCompare(b.id))) derribarEdificio(estado, e, sucesos);
  return sucesos;
}

// v 13-30: en un grupo apretado (todo el mundo pegado a los demás) quien está rodeado no tiene hueco por donde salir en el momento de la orden y «ir» falla con «No hay camino».
// En tiempo real, ese soldado se queda con el destino y espera unos pulsos a que los de delante se muevan (`espera`); si pasan y sigue sin hueco, se para como siempre.
// Solo vale para la orden «ir» de un grupo; la orden de un soldado suelto y la máquina no pasan por aquí.
function esperarHueco(estado, id, o) {
  const u = estado.unidades.find((x) => x.id === id);
  if (!estado.vivo || o.tipo !== 'ir' || !u || u.bando !== estado.bandoActivo || esAldeano(u) || u.actuado || u.movido || o.fila == null) return false;
  const metas = metasDe(estado, o.fila, o.columna);
  if (!metas.length || metas.some(([f, c]) => f === u.fila && c === u.columna)) return false;
  const { coste } = alcanzables(estado, u, 60, metas);
  if (!metas.some(([f, c]) => coste.has(`${f},${c}`))) return false; // sin camino de verdad (isla, muro…): se queda el aviso de siempre
  u.volverA = null; u.repara = null; u.tarea = null; u.postura = null; u.obra = null; if (u.cadena) u.cadena = null;
  u.destino = { tipo: 'ir', fila: o.fila, columna: o.columna, metas, espera: GRUPOS.esperaPulsos };
  return true;
}

// Una orden para varios soldados a la vez (selección de grupo): cada uno la cumple por su cuenta; si ninguno puede, falla con el motivo del primero.
function darAlGrupo(estado, orden) {
  const ids = Array.isArray(orden.unidades) ? orden.unidades.slice(0, GRUPOS.maxUnidades) : [];
  if (!ids.length || !orden.orden || orden.orden.tipo === 'grupo') falla('Orden de grupo vacía.');
  // Fase 16: si la orden es ir a una casilla, cada uno recibe una casilla libre distinta junto al destino (nadie se amontona ni se queda atascado en una ocupada).
  const destinos = ids.length > 1 && ['mover', 'ir', 'amover'].includes(orden.orden.tipo) && orden.orden.fila != null ? repartirDestinos(estado, ids, orden.orden.fila, orden.orden.columna) : null;
  const sucesos = []; let primerError = null, algunoOk = false;
  for (const id of ids) {
    const o = destinos?.[id] ? { ...orden.orden, unidad: id, fila: destinos[id][0], columna: destinos[id][1] } : { ...orden.orden, unidad: id };
    try { sucesos.push(...aplicar(estado, o)); algunoOk = true; }
    catch (e) { if (esperarHueco(estado, id, o)) { sucesos.push({ tipo: 'destino', unidad: id, bando: estado.bandoActivo }); algunoOk = true; } else primerError ??= e; }
  }
  if (!algunoOk) throw primerError;
  return sucesos;
}

// Los soldados propios a `ORDENES.radioGrupo` casillas o menos de uno (incluido él), para darles una orden de un toque.
export function soldadosCercanos(estado, u) {
  return unidadesDe(estado, u.bando).filter((x) => esSoldado(x) && !x.actuado && distancia(x, u) <= ORDENES.radioGrupo);
}

// Rendirse: gana el otro bando (vale para el jugador; la máquina no se rinde).
function rendirse(estado) {
  if (estado.ganador) falla('La partida ya ha terminado.');
  estado.ganador = otroBando(estado.bandoActivo); estado.motivoFin = 'rendicion';
  return [{ tipo: 'fin-de-partida', motivo: 'rendicion', bando: estado.bandoActivo }];
}

// Reparar (v 13-21, tiempo real): el obrero va hasta el edificio propio dañado y lo repara poco a poco (ver pasoDeReparacion en economia.js).
function reparar(estado, u, orden) {
  const e = edificioPorId(estado, orden.edificio);
  const motivo = motivoNoReparar(estado, u, e);
  if (motivo) falla(motivo);
  if (distancia(u, e) !== 1 && !pasoHaciaMetas(estado, u, vecinos4(e.fila, e.columna))) falla('No hay camino hasta ese edificio.');
  u.repara = e.id; u.destino = null; u.tarea = null; u.postura = null; u.campo = null; u.obra = null; u.volverA = null; if (u.cadena) u.cadena = null;
  return [{ tipo: 'destino', unidad: u.id, bando: u.bando }];
}

// Desmantelar (v 13-21): lo que devuelve un edificio propio terminado: la mitad de lo que costó, por la fracción de vida que le queda (cada recurso, hacia abajo).
export function devolucionDeDesmantelar(estado, e) {
  const salida = {};
  for (const [r, n] of Object.entries(costeDeEdificio(estado, e.bando, e.tipo, !!e.sobreMuro))) { const v = Math.floor(n * DESMANTELAR.fraccion * Math.max(0, e.pv) / e.pvMax + 1e-9); if (v > 0) salida[r] = v; }
  return salida;
}
export function motivoNoDesmantelar(estado, bando, e) {
  if (!e || e.bando !== bando) return 'Solo puedes desmantelar edificios tuyos.';
  if (!e.terminado) return 'Una obra sin terminar se cancela, no se desmantela.';
  if (e.tipo === 'principal') return 'El edificio principal no se puede desmantelar.';
  if (e.tipo === 'maravilla') return 'La Maravilla no se puede desmantelar.';
  if (golpeadoHace(estado, e, REPARACION.golpeadoPulsos)) return 'Lo están golpeando: no se puede desmantelar ahora.';
  return null;
}
function desmantelar(estado, orden) {
  if (estado.ganador) falla('La partida ya ha terminado.');
  const e = edificioPorId(estado, orden.edificio);
  const motivo = motivoNoDesmantelar(estado, estado.bandoActivo, e);
  if (motivo) falla(motivo);
  const rec = recursosDe(estado, e.bando), devuelve = devolucionDeDesmantelar(estado, e);
  const sueltos = []; // lo que estaba en cola o entrenando se cancela como una cancelación de hoy: vuelve lo pagado y el obrero sale
  for (const it of e.cola ?? []) { for (const [r, n] of Object.entries(costePagadoDe(it))) rec[r] += n; if (!it.directo) sueltos.push(it.de ?? 'aldeano'); } // v 13-29: lo creado en el edificio no tiene obrero que salga
  if (e.entrena) { for (const [r, n] of Object.entries(costePagadoDe(e.entrena))) rec[r] += n; if (!e.entrena.directo) sueltos.push(e.entrena.de ?? 'aldeano'); }
  if (e.produccion) for (const [r, n] of Object.entries(UNIDADES[e.produccion.tipo].coste)) rec[r] += n;
  for (const t of e.colaObreros ?? []) for (const [r, n] of Object.entries(UNIDADES[t].coste)) rec[r] += n; // v 13-33
  for (const [r, n] of Object.entries(devuelve)) rec[r] += n;
  const sucesos = [];
  derribarEdificio(estado, e, sucesos, { desmontar: true });
  for (const de of sueltos) { const sitio = casillaLibreCerca(estado, e); if (sitio) { const o = crearUnidad(estado, de, e.bando, sitio); o.movido = true; o.actuado = true; } }
  sucesos[0].devuelve = devuelve;
  return sucesos;
}

function cancelar(estado, orden) {
  const e = edificioPorId(estado, orden.edificio);
  if (!e || e.bando !== estado.bandoActivo) falla('Ese edificio no es tuyo.');
  if (orden.todo === true || orden.indice !== undefined) { // v 13-34: cancelar un trabajo concreto (0 = el que se hace ahora, 1… = los que esperan) o todos; sin esto, el último de la cola como siempre
    if (orden.ia) falla('La máquina no cancela trabajos.');
    cancelarTrabajos(estado, e, orden.todo === true ? null : [orden.indice], typeof orden.unidadTipo === 'string' ? orden.unidadTipo : null);
    return [{ tipo: 'cancelar', edificio: e.id, bando: e.bando }];
  }
  if (e.cola?.length && e.cola.at(-1).directo) { // v 13-29: lo creado en el edificio: se devuelve todo lo pagado y no sale nadie
    const it = e.cola.pop();
    for (const [r, n] of Object.entries(costePagadoDe(it))) recursosDe(estado, e.bando)[r] += n;
    return [{ tipo: 'cancelar', edificio: e.id, bando: e.bando }];
  }
  if (!e.cola?.length && e.entrena?.directo) {
    for (const [r, n] of Object.entries(costePagadoDe(e.entrena))) recursosDe(estado, e.bando)[r] += n;
    e.entrena = null;
    return [{ tipo: 'cancelar', edificio: e.id, bando: e.bando }];
  }
  if (e.cola?.length) { // se cancela el último de la cola: sale el obrero y se devuelve lo pagado
    const sitio = casillaLibreCerca(estado, e);
    if (!sitio) falla('No hay sitio libre junto al edificio para que salga el obrero.');
    const it = e.cola.pop();
    for (const [r, n] of Object.entries(costePagadoDe(it))) recursosDe(estado, e.bando)[r] += n;
    const o = crearUnidad(estado, it.de ?? 'aldeano', e.bando, sitio); o.movido = true; o.actuado = true;
    return [{ tipo: 'cancelar', edificio: e.id, bando: e.bando }];
  }
  if (e.entrena) { // el obrero vuelve a salir y se devuelve lo pagado
    const sitio = casillaLibreCerca(estado, e);
    if (!sitio) falla('No hay sitio libre junto al edificio para que salga el obrero.');
    for (const [r, n] of Object.entries(costePagadoDe(e.entrena))) recursosDe(estado, e.bando)[r] += n;
    const de = e.entrena.de ?? 'aldeano';
    e.entrena = null;
    const o = crearUnidad(estado, de, e.bando, sitio); o.movido = true; o.actuado = true;
    return [{ tipo: 'cancelar', edificio: e.id, bando: e.bando }];
  }
  if (e.colaObreros?.length) { // v 13-33: se quita el último de la cola de obreros y se devuelve lo pagado; el que está en marcha es el último en cancelarse
    const t = e.colaObreros.pop();
    if (!e.colaObreros.length) delete e.colaObreros;
    for (const [r, n] of Object.entries(UNIDADES[t].coste)) recursosDe(estado, e.bando)[r] += n;
    return [{ tipo: 'cancelar', edificio: e.id, bando: e.bando }];
  }
  if (!e.produccion && !e.repetir) falla('No hay nada que cancelar.');
  if (e.produccion) for (const [r, n] of Object.entries(UNIDADES[e.produccion.tipo].coste)) recursosDe(estado, e.bando)[r] += n; // se devuelve lo pagado
  e.produccion = null; e.repetir = null; e.cuantos = 0;
  return [{ tipo: 'cancelar', edificio: e.id, bando: e.bando }];
}

// ---------------------------------------------------------------
// Mejoras de edificios (fase 9)
// ---------------------------------------------------------------

// Motivo por el que ese edificio no puede investigar esa mejora ahora (null si puede).
export function motivoNoInvestigar(estado, e, id) {
  const m = MEJORAS[id];
  if (!m || !e || !e.bando) return 'Esa mejora no existe.';
  const j = estado.jugadores[e.bando];
  if (m.en !== e.tipo && !m.tambienEn?.includes(e.tipo)) return 'Esa mejora no se compra en este edificio.';
  if (!e.terminado) return 'La obra aún no está terminada.';
  if (j.mejoras.includes(id)) return 'Ya la tienes.';
  if (estado.edificios.some((x) => x.bando === e.bando && x.investiga?.id === id)) return 'Ya se está investigando.';
  if (e.investiga) return `Este edificio ya investiga «${MEJORAS[e.investiga.id].nombre}».`;
  if (m.edad > j.edad) return `Hace falta la ${EDADES[m.edad - 1]}.`;
  if (m.requiere && !j.mejoras.includes(m.requiere)) return `Antes: ${MEJORAS[m.requiere].nombre}.`; // v 13-24: la básica va primero
  if (!puedePagar(estado, e.bando, costeDeMejora(estado, e.bando, id))) return faltaTexto(estado, e.bando, costeDeMejora(estado, e.bando, id));
  return null;
}

// Fase 25: elegir una de las dos bendiciones que se ofrecen al llegar a la 2.ª, 3.ª o 4.ª edad.
function bendecir(estado, orden) {
  const suceso = (() => { try { return elegirBendicion(estado, estado.bandoActivo, orden.id); } catch (e) { return falla(e.message); } })();
  return [suceso];
}

// Los cultos: elegir uno de los tres que se ofrecen desde la 3.ª edad (una sola vez), o dejar la oferta y seguir con la civilización común (se puede elegir más tarde).
function elegirculto(estado, orden) {
  const suceso = (() => { try { return elegirCulto(estado, estado.bandoActivo, orden.id); } catch (e) { return falla(e.message); } })();
  return [suceso];
}

function investigar(estado, orden) {
  if (estado.ganador) falla('La partida ya ha terminado.');
  const e = edificioPorId(estado, orden.edificio);
  if (!e || e.bando !== estado.bandoActivo) falla('Ese edificio no es tuyo.');
  const motivo = motivoNoInvestigar(estado, e, orden.mejora);
  if (motivo) falla(motivo);
  const m = MEJORAS[orden.mejora];
  for (const [r, n] of Object.entries(costeDeMejora(estado, e.bando, orden.mejora))) recursosDe(estado, e.bando)[r] -= n;
  e.investiga = { id: orden.mejora, restante: m.turnos };
  return [{ tipo: 'investigar', edificio: e.id, bando: e.bando, mejora: orden.mejora, fila: e.fila, columna: e.columna }];
}

// ---------------------------------------------------------------
// Mercado (fase 15): cambiar un recurso por otro
// ---------------------------------------------------------------
// Motivo por el que ese mercado no puede cambiar `da` por `recibe` ahora (null si puede).
export function motivoNoComerciar(estado, e, da, recibe) {
  if (!e || e.tipo !== 'mercado' || !e.bando) return 'Eso no es un mercado.';
  if (!e.terminado) return 'La obra aún no está terminada.';
  if (!RECURSOS.includes(da) || !RECURSOS.includes(recibe) || da === recibe) return 'Elige dos recursos distintos.';
  if (recursosDe(estado, e.bando)[da] < MERCADO.lote) return `Te faltan ${MERCADO.lote - recursosDe(estado, e.bando)[da]} de ${NOMBRE_RECURSO[da]} para cambiar ${MERCADO.lote}.`;
  return null;
}
// Cambia `veces` lotes (1 por defecto, hasta 10): se pagan `lote` del recurso que das y se reciben menos del otro. No lleva tiempo ni obrero.
function comerciar(estado, orden) {
  if (estado.ganador) falla('La partida ya ha terminado.');
  const e = edificioPorId(estado, orden.edificio);
  if (!e || e.bando !== estado.bandoActivo) falla('Ese mercado no es tuyo.');
  const veces = Math.min(10, Math.max(1, Math.floor(Number(orden.veces) || 1)));
  const rec = recursosDe(estado, e.bando);
  const motivo = motivoNoComerciar(estado, e, orden.da, orden.recibe);
  if (motivo) falla(motivo);
  const hechas = Math.min(veces, Math.floor(rec[orden.da] / MERCADO.lote));
  const recibido = hechas * recibeDelMercado(estado, e.bando);
  rec[orden.da] -= hechas * MERCADO.lote; rec[orden.recibe] += recibido;
  return [{ tipo: 'comerciar', edificio: e.id, bando: e.bando, da: orden.da, recibe: orden.recibe, entregado: hechas * MERCADO.lote, recibido, fila: e.fila, columna: e.columna }];
}

// ---------------------------------------------------------------
// Avanzar de edad
// ---------------------------------------------------------------

// Motivo por el que el bando no puede avanzar de edad ahora (null si puede).
export function motivoNoAvanzar(estado, bando) {
  const j = estado.jugadores[bando];
  const pob = principal(estado, bando);
  if (j.edad >= EDADES_JUGABLES) return 'Ya estáis en la última edad de la prueba.';
  if (j.avance) return 'Ya se está avanzando de edad.';
  if (pob.produccion) return 'El edificio principal está reclutando: espera o cancela.';
  const paso = avanceDe(j.edad);
  const faltan = paso.requisitos.filter((t) => !edificiosDe(estado, bando, t).some((e) => e.terminado));
  if (faltan.length) return `Para subir de edad hacen falta terminados: ${paso.requisitos.map((t) => EDIFICIOS[t].etiqueta).join(' y ')} (falta: ${faltan.map((t) => EDIFICIOS[t].etiqueta).join(' y ')}).`;
  if (!puedePagar(estado, bando, costeDeAvance(estado, bando))) return faltaTexto(estado, bando, costeDeAvance(estado, bando));
  return null;
}

function avanzar(estado) {
  if (estado.ganador) falla('La partida ya ha terminado.');
  const bando = estado.bandoActivo;
  const motivo = motivoNoAvanzar(estado, bando);
  if (motivo) falla(motivo);
  const paso = avanceDe(edadDe(estado, bando));
  for (const [r, n] of Object.entries(costeDeAvance(estado, bando))) recursosDe(estado, bando)[r] -= n;
  estado.jugadores[bando].avance = { restante: paso.turnos };
  return [{ tipo: 'avanzar', bando }];
}

// ---------------------------------------------------------------
// Terminar turno
// ---------------------------------------------------------------

function terminarTurno(estado) {
  if (estado.ganador) falla('La partida ya ha terminado.');
  const sucesos = [{ tipo: 'fin-de-turno', bando: estado.bandoActivo }];
  const siguiente = otroBando(estado.bandoActivo);
  if (siguiente === estado.primero) {
    estado.turno += 1;
    rebrotar(estado);
  }
  estado.bandoActivo = siguiente;
  estado.resumen = iniciarTurno(estado, siguiente);
  sucesos.push({ tipo: 'inicio-de-turno', bando: siguiente, resumen: estado.resumen });
  sucesos.push(...ordenesLargas(estado, siguiente));
  return sucesos;
}

// ---------------------------------------------------------------
// Puerta única
// ---------------------------------------------------------------

// orden: { tipo: 'mover', unidad, fila, columna } · { tipo: 'atacar', unidad, objetivo: { clase, id }, desde?: [f, c] } ·
//        { tipo: 'construir', unidad, edificio, fila, columna } · { tipo: 'muro', desde: [f, c], hasta: [f, c], unidad? } (fase 15) · { tipo: 'ayudar', unidad, edificio } ·
//        { tipo: 'reclutar', edificio, unidad, repetir? } · { tipo: 'mejorar', edificio, unidadTipo: 'guerrero' | 'cazador', unidad? }
//        { tipo: 'cancelar', edificio } · { tipo: 'avanzar' } · { tipo: 'esperar', unidad } · { tipo: 'deshacer', unidad } · { tipo: 'terminar' }
// Tiempo real (fase 12): las órdenes de moverse y atacar del modo por turnos pasan a ser destinos que se cumplen pulso a pulso.
function traducirVivo(orden) {
  switch (orden.tipo) {
    case 'mover': return { ...orden, tipo: 'ir' };
    case 'atacar': return { tipo: 'perseguir', unidad: orden.unidad, objetivo: orden.objetivo, ia: orden.ia };
    case 'deshacer': return falla('En tiempo real no se deshace: da otra orden.');
    case 'terminar': return falla('En tiempo real no hay turnos que terminar.');
    default: return orden;
  }
}
export function aplicar(estado, orden) {
  const sucesos = aplicarOrden(estado, orden);
  if (estado.niebla) for (const b of BANDOS) actualizarVision(estado, b); // lo que se ve cambia con cada movimiento, derribo o edificio nuevo
  return sucesos;
}
function aplicarOrden(estado, orden) {
  if (!orden || typeof orden !== 'object') falla('Orden vacía.');
  if (estado.vivo) orden = traducirVivo(orden);
  switch (orden.tipo) {
    case 'mover': {
      const u = propia(estado, orden.unidad);
      if (!enMapa(orden.fila, orden.columna)) falla('Esa casilla no existe.');
      if (edificioEn(estado, orden.fila, orden.columna) && !esAtalaya(edificioEn(estado, orden.fila, orden.columna))) falla('Ahí hay un edificio.');
      u.volverA = null;
      const s = moverA(estado, u, orden.fila, orden.columna);
      recordarReunion(estado, u, orden.fila, orden.columna, orden);
      return s;
    }
    case 'deshacer': return deshacer(estado, propia(estado, orden.unidad));
    case 'atacar': return atacar(estado, propia(estado, orden.unidad), orden);
    case 'construir': return construir(estado, orden.unidad ? propia(estado, orden.unidad) : null, orden);
    case 'ayudar': return ayudar(estado, propia(estado, orden.unidad), orden);
    case 'mejorarMuro': return aplicarMejoraMuro(estado, orden, falla); // fase 16: mejorar un tramo (o toda la muralla) al nivel de la edad
    case 'muro': return aplicarMuro(estado, orden, orden.unidad ? propia(estado, orden.unidad) : null, falla); // fase 15: muro seguido
    case 'obrerodelpacto': { const u = propia(estado, orden.unidad); try { return [convertirObreroDelPacto(estado, u)]; } catch (e) { return falla(e.message); } } // fase 3 (pactos): un obrero común se sacrifica y pasa a ser del pacto
    case 'ascenso': { const u = propia(estado, orden.unidad); try { return [ascenderEnElAltar(estado, u)]; } catch (e) { return falla(e.message); } } // fase 3 (mexica · pacto): un soldado antiguo se sacrifica en el altar del cenote y vuelve como esqueleto
    case 'reclutar': return reclutar(estado, orden);
    case 'cancelar': return cancelar(estado, orden);
    case 'reparar': return reparar(estado, propia(estado, orden.unidad), orden); // v 13-21
    case 'desmantelar': return desmantelar(estado, orden); // v 13-21
    case 'entrenar': return entrenar(estado, orden);
    case 'crear': return crear(estado, orden); // v 13-29
    case 'ir': return ir(estado, propia(estado, orden.unidad), orden);
    case 'reunion': return fijarReunion(estado, orden);
    case 'perseguir': return perseguir(estado, propia(estado, orden.unidad), orden);
    case 'amover': return atacarMover(estado, propia(estado, orden.unidad), orden);
    case 'defender': return defender(estado, propia(estado, orden.unidad));
    case 'refugiar': return refugiar(estado, orden); // v 13-25
    case 'salir': return sacarGuarnicion(estado, orden); // v 13-25
    case 'armas': return alasArmas(estado); // v 13-23
    case 'trabajo': return volverAlTrabajo(estado); // v 13-23
    case 'grupo': return darAlGrupo(estado, orden);
    case 'rendirse': return rendirse(estado);
    case 'avanzar': return avanzar(estado);
    case 'comerciar': return comerciar(estado, orden); // fase 15
    case 'investigar': return investigar(estado, orden);
    case 'bendecir': return bendecir(estado, orden); // fase 25
    case 'elegirculto': return elegirculto(estado, orden); // los cultos
    case 'seguircomun': { try { return [seguirComun(estado, estado.bandoActivo)]; } catch (e) { return falla(e.message); } } // los cultos: cerrar la oferta sin elegir
    case 'elegirbonif': { try { return [elegirBonif(estado, estado.bandoActivo, orden.id)]; } catch (e) { return falla(e.message); } } // bonificaciones de civilización
    case 'ritual': { try { return [empezarRitual(estado, estado.bandoActivo)]; } catch (e) { return falla(e.message); } } // el ritual de conversión del culto
    case 'cancelarritual': { if (orden.ia) return falla('La máquina no cancela rituales.'); try { return [cancelarRitual(estado, estado.bandoActivo)]; } catch (e) { return falla(e.message); } } // cortar a mano el ritual en marcha (la máquina no la usa)
    case 'esperar': { const u = propia(estado, orden.unidad); u.destino = null; u.postura = null; u.volverA = null; u.actuado = true; u.movido = true; return [{ tipo: 'esperar', unidad: u.id }]; }
    case 'terminar': return terminarTurno(estado);
    default: return falla(`No se entiende esa orden${typeof orden.tipo === 'string' ? `: ${orden.tipo}` : ''}.`);
  }
}

// Cosas que el jugador aún no ha decidido este turno (para el aviso al terminar): aldeanos parados, tropa sin orden y edificios sin hacer nada.
export function pendientesDe(estado, bando) {
  const aldeanosLibres = [], tropa = [], edificios = [];
  for (const u of unidadesDe(estado, bando)) {
    if (u.actuado || u.movido || u.destino || u.postura) continue;
    if (esAldeano(u)) { if (!u.obra && !u.repara && !trabajaDondeEsta(estado, u)) aldeanosLibres.push(u); } else tropa.push(u);
  }
  for (const e of edificiosDe(estado, bando)) {
    if (!e.terminado || e.produccion || e.repetir || e.entrena) continue;
    if (e.tipo === 'principal' && estado.jugadores[bando].avance) continue;
    if (e.tipo === 'principal') edificios.push(e); // los de entrenamiento no molestan: no hace falta entrenar todos los turnos
  }
  return { aldeanosLibres, tropa, edificios };
}
// ¿Recoge algo donde está? (entonces no cuenta como «parado»)
const trabajaDondeEsta = (estado, u) => !!recursoQueRecoge(estado, u);

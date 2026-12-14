// Reloj de la ciudad mexica en tiempo real (fase 12): el juego avanza por «pulsos»; un pulso es un turno de LOS DOS bandos resuelto a la vez.
// Para quién: la pantalla (reloj de la partida), la máquina contra la máquina de las mediciones y las pruebas. Módulo: Conquista · ciudad mexica (reglas puras, sin pantalla).
//
// Cómo se resuelve un pulso (siempre en este orden, igual para los dos bandos):
//  1. La máquina decide (solo cada pocos pulsos y con un máximo de órdenes por decisión: no va más rápido que una persona). Las órdenes del jugador ya
//     están dadas: se aceptan en cualquier momento, valen desde este pulso (dar una orden no mueve a nadie) y se aplican en el orden en que llegaron.
//  2. Economía y marcha de los dos bandos: obras, recogida, entrenos, mejoras, edad, atalayas y quien camina hacia un destino da su paso.
//  3. Los soldados dan su paso (perseguir, atacar y avanzar, defender, o defenderse solos si están quietos) y apuntan el golpe que pueden dar.
//  4. Todos los golpes del pulso se resuelven A LA VEZ con las vidas de antes del pulso (ver `resolverGolpes` en acciones.js) y después caen los que se quedan sin vida.
//  5. Se cierra el pulso: todas las unidades quedan libres para recibir órdenes y se cuenta el turno de economía.
//
// Quién «va primero» y por qué es justo: en los pasos 2 y 3 los bandos se resuelven uno detrás de otro. Quien va primero ocupa antes una casilla disputada y, si
// dos golpes se cruzan, vale el suyo. Para que nadie gane por eso, el bando que va primero CAMBIA en cada pulso (pulso par: turquesa; impar: granate).
// Dos unidades que quieren la misma casilla: se queda quien se resuelve antes; la otra no se mueve (busca otra casilla vecina o espera) y lo reintenta en el pulso siguiente.
// Dos soldados que se golpean entre sí: cuenta un solo cruce (golpe y contragolpe, como en el modo por turnos) y el golpe que vale es el del bando que va primero.
// Dos que se matan a la vez caen los dos. Si caen a la vez los dos edificios principales, gana quien ya estaba procesado primero (caso casi imposible).
// Mismo estado + mismas órdenes en los mismos pulsos = mismo resultado: no se usa ningún azar fuera de la semilla guardada en el estado.

import { BANDOS, TIEMPO_REAL } from './datos.js';
import { edificioEn, terrenoEn, actualizarVision, unidadPorId, esSoldado } from './estado.js';
import { aplicar, pasoDeSoldados, resolverGolpes, retirarUnidad, pasoDeDefensaCiudad } from './acciones.js';
import { pasoDeBendiciones } from './bendiciones.js';
import { pasoDeCultos } from './cultos.js';
import { pasoDeBonif } from './bonif-civ.js';
import { pasoDeRitual } from './ritual.js';
import { iniciarTurno, rebrotar } from './economia.js';
import { decidirOrden } from './ia.js';

// El bando que va primero en este pulso (alterna: así la ventaja de ir primero se reparte a partes iguales).
export const primeroEnPulso = (pulso) => BANDOS[pulso % 2];

// La máquina decide en nombre de `bando`: da como mucho `ordenesIA` órdenes de economía y otras `ordenesIA` de tropa (mover, perseguir, ir). Las órdenes imposibles se descartan sin gastar el cupo.
// Fase 14: los cupos van SEPARADOS. Con uno solo, un ejército que se mueve cada decisión (dos soldados que van y vienen) se comía las dos órdenes de siempre y los obreros parados,
// la tropa y las obras no recibían ninguna durante media hora (partidas que no acababan nunca con 8000 de comida en el almacén).
const ORDENES_DE_TROPA = ['mover', 'perseguir', 'ir', 'amover', 'grupo'];
function decidirMaquina(estado, bando, sucesos) {
  const anterior = estado.bandoActivo;
  estado.bandoActivo = bando;
  let dadas = 0, dadasTropa = 0, fallos = 0;
  // Fase 13: «esperar» (un soldado que se queda quieto) no cuenta como orden: antes los soldados parados se comían las dos órdenes de cada decisión y la
  // economía (entrenar tropa, construir) se quedaba sin turno durante minutos.
  for (let intento = 0; intento < TIEMPO_REAL.ordenesIA * 12 && fallos < 4 && (dadas < TIEMPO_REAL.ordenesIA || dadasTropa < TIEMPO_REAL.ordenesIA) && !estado.ganador; intento += 1) {
    const orden = decidirOrden(estado);
    if (orden.tipo === 'terminar') break;
    const u0 = orden.unidad ? unidadPorId(estado, orden.unidad) : null;
    const deTropa = !!u0 && ORDENES_DE_TROPA.includes(orden.tipo) && esSoldado(u0);
    if (deTropa ? dadasTropa >= TIEMPO_REAL.ordenesIA : (orden.tipo !== 'esperar' && dadas >= TIEMPO_REAL.ordenesIA)) { if (!u0) break; u0.actuado = true; u0.movido = true; continue; } // cupo lleno: esta unidad ya no recibe orden en esta decisión (y una orden de economía sin unidad cierra la decisión)
    try { sucesos.push(...aplicar(estado, { ...orden, ia: true })); if (orden.tipo !== 'esperar') { if (deTropa) dadasTropa += 1; else dadas += 1; } } catch {
      fallos += 1; // fase 14: cada orden imposible cuesta búsquedas de camino; con cuatro en una misma decisión se deja para la siguiente (era lo que más estiraba algunos pulsos)
      if (u0) { u0.actuado = true; u0.movido = true; } else break; // sin unidad a la que descartar: no se insiste
    }
  }
  estado.bandoActivo = anterior;
}

// Las casillas por las que pasa una unidad que se mueve (de una casilla a otra a como mucho `pasos` de distancia): para dibujar el deslizamiento.
function caminoEntre(estado, desde, hasta) {
  const [f0, c0] = desde, [f1, c1] = hasta;
  if (Math.abs(f1 - f0) + Math.abs(c1 - c0) <= 1) return [hasta];
  const opciones = (f0 === f1 || c0 === c1) ? [[(f0 + f1) / 2, (c0 + c1) / 2]] : [[f1, c0], [f0, c1]]; // en línea recta, la del medio; en esquina, una de las dos esquinas
  const medio = opciones.find(([f, c]) => Number.isInteger(f) && Number.isInteger(c) && !['A', 'R'].includes(terrenoEn(estado, f, c)) && !edificioEn(estado, f, c));
  return medio ? [medio, hasta] : [hasta];
}

// Juega un pulso. `ia`: los bandos que decide la máquina (por defecto, el rival del jugador). Devuelve lo que hay que enseñar:
// { pulso, sucesos, resumenes: { bando: resumen de iniciarTurno }, movimientos: [{ unidad, desde, hasta, camino }], bajas }
export function avanzarPulso(estado, { ia = [estado.bandoMaquina] } = {}) {
  if (!estado.vivo) throw new Error('Esta partida no es en tiempo real.');
  const v = estado.vivo;
  const sucesos = [], resumenes = {};
  if (estado.ganador) return { pulso: v.pulso, sucesos, resumenes, movimientos: [], bajas: 0 };
  v.pulso += 1;
  v.ia = [...ia]; // v 13-23: qué bandos mueve la máquina (los demás son de un jugador: sus obreros no se van lejos solos)
  for (const u of estado.unidades) { if (u.encantado > 0) u.encantado -= 1; if (u.descubierto > 0) u.descubierto -= 1; } // fase 28: el sigilo del ninja que atacó vuelve poco a poco
  const primero = primeroEnPulso(v.pulso);
  v.primeroDe = primero;
  const orden = primero === BANDOS[0] ? [...BANDOS] : [BANDOS[1], BANDOS[0]];
  const antes = new Map(estado.unidades.map((u) => [u.id, [u.fila, u.columna]]));
  const unidadesAntes = estado.unidades.length;

  // 1. La máquina decide (cada `cadaIA` pulsos, escalonada por bando para que no decidan en el mismo pulso).
  for (const b of ia) if ((v.pulso + BANDOS.indexOf(b)) % TIEMPO_REAL.cadaIA === 0) decidirMaquina(estado, b, sucesos);

  // 1b. Fase 25: bendiciones (la máquina elige, se curan y reparan, rayo y trueno, aturdidos quietos).
  sucesos.push(...pasoDeBendiciones(estado, v.pulso, ia, retirarUnidad));
  sucesos.push(...pasoDeCultos(estado, ia), ...pasoDeBonif(estado, ia), ...pasoDeRitual(estado, ia)); // los cultos: la máquina elige el suyo al llegar a la 2.ª edad

  // 2. Economía y marcha.
  for (const b of orden) { if (estado.ganador) break; estado.bandoActivo = b; resumenes[b] = iniciarTurno(estado, b); }

  // 2b. v 13-23: los aldeanos mandados a defender la ciudad eligen enemigo, no salen de ella y vuelven a lo suyo cuando acaba.
  for (const b of orden) pasoDeDefensaCiudad(estado, b);

  // 3. Soldados y 4. golpes a la vez.
  const intentos = [];
  const lineas = [];
  for (const b of orden) { if (estado.ganador) break; estado.bandoActivo = b; pasoDeSoldados(estado, b, intentos, sucesos, lineas); }
  if (!estado.ganador) sucesos.push(...resolverGolpes(estado, intentos, primero));

  // 4b. v 13-21: se apunta quién ha dado o recibido golpes en este pulso (`golpe` = nº de pulso): sirve para no curar ni reparar a medias en pleno combate. Se nota por la vida que baja.
  for (const x of estado.unidades) { if (x.pvVisto !== undefined && x.pv < x.pvVisto) x.golpe = v.pulso; x.pvVisto = x.pv; }
  for (const x of estado.edificios) { if (x.pvVisto !== undefined && x.pv < x.pvVisto) x.golpe = v.pulso; x.pvVisto = x.pv; }
  for (const s of sucesos) if (s.tipo === 'ataque') { const a = unidadPorId(estado, s.atacante); if (a) a.golpe = v.pulso; }

  // 5. Cierre del pulso.
  for (const u of estado.unidades) { u.movido = false; u.actuado = false; u.casillasMovidas = 0; u.origen = null; }
  estado.bandoActivo = estado.bandoJugador;
  const turno = 1 + Math.floor(v.pulso / TIEMPO_REAL.pulsosPorTurno);
  if (turno > estado.turno) { estado.turno = turno; rebrotar(estado); }
  if (estado.niebla) for (const b of BANDOS) actualizarVision(estado, b);

  const movimientos = [];
  for (const u of estado.unidades) {
    const a = antes.get(u.id);
    if (a && (a[0] !== u.fila || a[1] !== u.columna)) movimientos.push({ unidad: u.id, desde: a, hasta: [u.fila, u.columna], camino: caminoEntre(estado, a, [u.fila, u.columna]) });
  }
  return { pulso: v.pulso, sucesos, resumenes, movimientos, bajas: Math.max(0, unidadesAntes - estado.unidades.length) };
}

// Cuántos pulsos hay que jugar ahora si han pasado `msTranscurridos` desde el último y cada pulso dura `msPorPulso`.
// Si la pestaña estuvo oculta (o el móvil se durmió) se juegan como mucho `maxRecuperacion` pulsos de golpe: el resto del tiempo se pierde (no se «salta» media partida).
export function pulsosQueToca(msTranscurridos, msPorPulso, maxRecuperacion = TIEMPO_REAL.maxRecuperacion) {
  if (!(msPorPulso > 0) || !(msTranscurridos > 0)) return { pulsos: 0, resto: Math.max(0, msTranscurridos || 0) };
  const enteros = Math.floor(msTranscurridos / msPorPulso);
  if (enteros > maxRecuperacion) return { pulsos: maxRecuperacion, resto: 0 };
  return { pulsos: enteros, resto: msTranscurridos - enteros * msPorPulso };
}

// Duración de un pulso en milisegundos para una velocidad ('lenta' | 'normal' | 'rapida').
export const msDePulso = (velocidad) => Math.round((TIEMPO_REAL.segundosPorPulso[velocidad] ?? TIEMPO_REAL.segundosPorPulso.normal) * 1000);

// Segundos que tardan en pasar `turnos` turnos de economía a la velocidad normal (para enseñar «faltan 40 s» en vez de «faltan 2 turnos»).
export const segundosDeTurnos = (turnos, velocidad = 'normal') => Math.ceil(turnos * TIEMPO_REAL.pulsosPorTurno * (TIEMPO_REAL.segundosPorPulso[velocidad] ?? 1.5));

// Estado de una partida de Conquista y utilidades para leerlo: crear la partida, buscar unidades y edificios, población,
// casillas por las que se puede andar y caminos. Para quién: el resto de reglas de Conquista, la máquina, la pantalla (solo lee) y las pruebas.
// Módulo: Conquista (reglas puras, sin pantalla). El estado es un objeto de datos planos: se guarda como JSON tal cual.

import { MOVIMIENTO } from '../reglas/datos.js';
import {
  FILAS, COLUMNAS, BANDOS, RECURSOS_INICIALES, POBLACION, UNIDADES, EDIFICIOS, INICIO, BONO_TORRE,
} from './datos.js';
import { construirMapa } from './mapa.js';

// ---------------------------------------------------------------
// Números con semilla (para que la máquina varíe de una partida a otra y se pueda repetir una partida)
// ---------------------------------------------------------------

// Siguiente número entre 0 y 1; avanza la semilla guardada en el estado.
export function azar(estado) {
  estado.semilla = (estado.semilla + 0x6d2b79f5) >>> 0;
  let t = estado.semilla;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const azarEntre = (estado, a, b) => a + Math.floor(azar(estado) * (b - a + 1));

// ---------------------------------------------------------------
// Crear la partida
// ---------------------------------------------------------------
export const otroBando = (bando) => (bando === 'romanos' ? 'mexicas' : 'romanos');

function nuevaUnidad(estado, tipo, bando, [fila, columna]) {
  const st = statsDe({ tipo, bando });
  const u = { id: `u${estado.contador}`, tipo, bando, fila, columna, pv: st.pv, pvMax: st.pv, movido: false, actuado: false, casillasMovidas: 0, obra: null };
  estado.contador += 1;
  estado.unidades.push(u);
  return u;
}
export const crearUnidad = nuevaUnidad;

export function nuevoEdificio(estado, tipo, bando, [fila, columna], { terminado = true } = {}) {
  const e = { id: `e${estado.contador}`, tipo, bando, fila, columna, pv: 0, pvMax: 0, terminado, progreso: 0, produccion: null, repetir: null };
  estado.contador += 1;
  const edad = bando ? estado.jugadores[bando].edad : 1;
  e.pvMax = EDIFICIOS[tipo].pv[edad - 1];
  e.pv = terminado ? e.pvMax : Math.ceil(e.pvMax / 4); // una obra a medias es frágil
  estado.edificios.push(e);
  return e;
}

// Crea la partida. bandoJugador: 'romanos' o 'mexicas'; el otro lo lleva la máquina. Empieza el jugador.
export function crearPartida({ bandoJugador, semilla = 1 } = {}) {
  if (!BANDOS.includes(bandoJugador)) throw new Error(`Bando no válido: "${bandoJugador}". Debe ser "romanos" o "mexicas".`);
  const { mapa, nodos, inicio, vigia } = construirMapa();
  const estado = {
    version: 1, bandoJugador, bandoMaquina: otroBando(bandoJugador), bandoActivo: bandoJugador, primero: bandoJugador,
    turno: 1, ganador: null, motivoFin: null,
    mapa, nodos,
    jugadores: Object.fromEntries(BANDOS.map((b) => [b, { recursos: { ...RECURSOS_INICIALES }, edad: 1, avance: null }])),
    unidades: [], edificios: [], contador: 1,
    semilla: (Number(semilla) >>> 0) || 1,
    // Lo que le ha pasado a cada bando desde que empezó su último turno (ataques, derribos) y el resumen que se le enseña al empezar el siguiente.
    registro: { romanos: [], mexicas: [] }, resumen: null,
  };
  nuevoEdificio(estado, 'vigia', null, vigia);
  for (const bando of BANDOS) {
    const ini = inicio[bando];
    nuevoEdificio(estado, 'poblado', bando, ini.poblado);
    ini.aldeanos.slice(0, INICIO.aldeanos).forEach((p) => nuevaUnidad(estado, 'aldeano', bando, p));
    INICIO.tropa.forEach((t, i) => nuevaUnidad(estado, t, bando, ini.tropa[i]));
  }
  return estado;
}

export const clonarEstado = (estado) => JSON.parse(JSON.stringify(estado));

// ---------------------------------------------------------------
// Datos de las unidades según su bando
// ---------------------------------------------------------------
const porBando = (valor, bando) => (valor && typeof valor === 'object' && !Array.isArray(valor) && (valor.romanos || valor.mexicas) ? valor[bando] : valor);
export const statsDe = (u) => UNIDADES[u.tipo].stats[u.bando];
export const armaDe = (u) => porBando(UNIDADES[u.tipo].arma, u.bando);
export const tipoReglasDe = (u) => porBando(UNIDADES[u.tipo].reglas, u.bando);
export const figuraDe = (u) => porBando(UNIDADES[u.tipo].figura, u.bando);
export const esAldeano = (u) => !!UNIDADES[u.tipo].esAldeano;
export const esSoldado = (u) => !UNIDADES[u.tipo].esAldeano;

// ---------------------------------------------------------------
// Lecturas
// ---------------------------------------------------------------
export const enMapa = (f, c) => Number.isInteger(f) && Number.isInteger(c) && f >= 0 && f < FILAS && c >= 0 && c < COLUMNAS;
export const terrenoEn = (estado, f, c) => estado.mapa[f][c];
export const distancia = (a, b) => Math.abs(a.fila - b.fila) + Math.abs(a.columna - b.columna);
export const vecinos4 = (f, c) => [[f - 1, c], [f + 1, c], [f, c - 1], [f, c + 1]].filter(([a, b]) => enMapa(a, b));

export const unidadPorId = (estado, id) => estado.unidades.find((u) => u.id === id) ?? null;
export const edificioPorId = (estado, id) => estado.edificios.find((e) => e.id === id) ?? null;
export const unidadEn = (estado, f, c) => estado.unidades.find((u) => u.fila === f && u.columna === c) ?? null;
export const edificioEn = (estado, f, c) => estado.edificios.find((e) => e.fila === f && e.columna === c) ?? null;
export const nodoEn = (estado, f, c) => estado.nodos.find((n) => n.fila === f && n.columna === c && n.cantidad > 0) ?? null;
export const unidadesDe = (estado, bando) => estado.unidades.filter((u) => u.bando === bando);
export const edificiosDe = (estado, bando, tipo) => estado.edificios.filter((e) => e.bando === bando && (!tipo || e.tipo === tipo));
export const poblado = (estado, bando) => estado.edificios.find((e) => e.bando === bando && e.tipo === 'poblado') ?? null;
export const esTorre = (e) => !!e && (e.tipo === 'torre' || e.tipo === 'vigia');

// Población: unidades vivas más las que se están reclutando. El tope sube con cada Casa terminada (máximo 16).
export function poblacion(estado, bando) {
  const enCola = estado.edificios.filter((e) => e.bando === bando && e.produccion).length;
  return unidadesDe(estado, bando).length + enCola;
}
export function topePoblacion(estado, bando) {
  const casas = estado.edificios.filter((e) => e.bando === bando && e.tipo === 'casa' && e.terminado).length;
  return Math.min(POBLACION.tope, POBLACION.inicial + casas * POBLACION.porCasa);
}
export const edadDe = (estado, bando) => estado.jugadores[bando].edad;
export const recursosDe = (estado, bando) => estado.jugadores[bando].recursos;

// ¿Puede pagar este coste?
export const puedePagar = (estado, bando, coste) => Object.entries(coste).every(([r, n]) => recursosDe(estado, bando)[r] >= n);

// Pone un código de terreno en una casilla (el bosque talado pasa a llano).
export function ponerTerreno(estado, f, c, codigo) {
  const fila = estado.mapa[f];
  estado.mapa[f] = fila.slice(0, c) + codigo + fila.slice(c + 1);
}

// ---------------------------------------------------------------
// Movimiento a pie: casillas a las que llega una unidad y por qué camino
// ---------------------------------------------------------------

// Coste de entrar en una casilla: null si no se puede. Las torres propias (y la de vigía, si está libre) se pueden pisar; el resto de edificios cierra el paso.
function costeDeEntrar(estado, u, f, c) {
  const e = edificioEn(estado, f, c);
  if (e) {
    if (!esTorre(e) || !e.terminado) return null;
    if (e.bando && e.bando !== u.bando) return null;
    return BONO_TORRE.coste;
  }
  return MOVIMIENTO.pie[terrenoEn(estado, f, c)];
}

// Búsqueda del camino más barato con tope de movimiento (cubos por coste, que son números enteros pequeños). Se puede pasar por casillas de
// aliados, pero no acabar en ellas ni cruzar enemigos. Devuelve { coste: Map('f,c' → coste), previo: Map('f,c' → 'f,c') } con solo las casillas donde puede ACABAR.
export function alcanzables(estado, u, tope = statsDe(u).mov) {
  const clave = (f, c) => `${f},${c}`;
  const coste = new Map([[clave(u.fila, u.columna), 0]]);
  const previo = new Map();
  const cubos = [[[u.fila, u.columna]]];
  for (let g = 0; g < cubos.length && g <= tope; g += 1) {
    for (const [f, c] of cubos[g] ?? []) {
      if (g > coste.get(clave(f, c))) continue;
      for (const [nf, nc] of vecinos4(f, c)) {
        const paso = costeDeEntrar(estado, u, nf, nc);
        if (paso === null) continue;
        const otra = unidadEn(estado, nf, nc);
        if (otra && otra.bando !== u.bando) continue;
        const total = g + paso;
        if (total > tope) continue;
        const k = clave(nf, nc);
        if (!coste.has(k) || total < coste.get(k)) { coste.set(k, total); previo.set(k, clave(f, c)); (cubos[total] ??= []).push([nf, nc]); }
      }
    }
  }
  // Fuera las casillas ocupadas por un aliado (se puede pasar, no parar).
  for (const k of [...coste.keys()]) {
    if (k === clave(u.fila, u.columna)) continue;
    const [f, c] = k.split(',').map(Number);
    if (unidadEn(estado, f, c)) coste.delete(k);
  }
  return { coste, previo };
}

// Hacia dónde dar el paso de este turno para acercarse a la meta más cercana (lista de casillas [f, c]): la última casilla libre del camino
// que llega con el movimiento de la unidad. null si no hay camino o no se puede avanzar nada.
export function pasoHaciaMetas(estado, u, metas) {
  const { coste, previo } = alcanzables(estado, u, 60);
  let mejor = null;
  for (const [f, c] of metas) {
    const k = `${f},${c}`;
    if (!coste.has(k)) continue;
    if (!mejor || coste.get(k) < mejor.g) mejor = { g: coste.get(k), k };
  }
  if (!mejor) return null;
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

// Camino casilla a casilla (de la salida al destino, sin contar la salida) para animar un movimiento.
export function caminoHasta(estado, u, f, c) {
  const { coste, previo } = alcanzables(estado, u);
  const clave = (a, b) => `${a},${b}`;
  if (!coste.has(clave(f, c))) return null;
  const ruta = [];
  let k = clave(f, c);
  while (k && k !== clave(u.fila, u.columna)) { ruta.unshift(k.split(',').map(Number)); k = previo.get(k); }
  return ruta;
}

// Casilla libre más cercana a un edificio (para que salga la tropa recién reclutada): llano, colina o bosque sin nadie ni nada.
export function casillaLibreCerca(estado, edificio) {
  const rivalPoblado = poblado(estado, otroBando(edificio.bando ?? 'romanos'));
  const mejor = [];
  for (let d = 1; d <= 3; d += 1) {
    for (let f = edificio.fila - d; f <= edificio.fila + d; f += 1) {
      for (let c = edificio.columna - d; c <= edificio.columna + d; c += 1) {
        if (!enMapa(f, c) || Math.abs(f - edificio.fila) + Math.abs(c - edificio.columna) !== d) continue;
        if (MOVIMIENTO.pie[terrenoEn(estado, f, c)] === null || unidadEn(estado, f, c) || edificioEn(estado, f, c)) continue;
        mejor.push({ f, c, d, ref: rivalPoblado ? Math.abs(f - rivalPoblado.fila) + Math.abs(c - rivalPoblado.columna) : 0 });
      }
    }
    if (mejor.length) break;
  }
  mejor.sort((a, b) => a.d - b.d || a.ref - b.ref || a.f - b.f || a.c - b.c);
  return mejor.length ? [mejor[0].f, mejor[0].c] : null;
}

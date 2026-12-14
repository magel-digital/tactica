// Movimiento de los animales del mapa (venados, guajolotes) SOLO a la vista: no toca la partida, ni la caza, ni el guardado.
// Para quién: mapa-vista.js y las pruebas. Módulo: Conquista · ciudad (pantalla, sin DOM).
// Cada manada pace dentro de su casilla: pasta un rato quieta y, de vez en cuando, da un paseo corto a otro punto de la casilla.
// Es una función del tiempo y de la casilla (sin estado): misma hora y misma casilla, misma postura. No hay nada que guardar ni sincronizar, y cuesta O(1).

export const RADIO_X = 0.3;   // cuánto se aleja del centro de su casilla a lo ancho (en casillas)
export const RADIO_Y = 0.1;   // y a lo hondo: poco, para no taparse con lo de delante
const PERFIL = {
  venado: { pasto: [3.5, 7], paseo: [1.8, 3], paso: 1 },
  guajolote: { pasto: [1.2, 3], paseo: [0.9, 1.6], paso: 1.6 }, // picotea más a menudo y va a saltitos
};

const hash = (f, c, k = 0) => { let h = (f * 73856093) ^ (c * 19349663) ^ (k * 83492791); h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const entre = ([a, b], r) => a + (b - a) * r;
const suave = (k) => k * k * (3 - 2 * k);

// Punto de reposo número `i` de una manada (siempre dentro del radio).
function punto(f, c, i) { return { x: (hash(f, c, 100 + (i % 97) * 2) * 2 - 1) * RADIO_X, y: (hash(f, c, 101 + (i % 97) * 2) * 2 - 1) * RADIO_Y }; }

// Postura de la manada a los `tSeg` segundos:
// { dx, dy: desplazamiento en casillas desde el centro, caminando: bool, mirada: -1 | 1 (hacia dónde va; 1 = derecha), paso: 0..1 }
// Cada ciclo = un pasto (quieta en un punto) + un paseo (al punto siguiente). La duración sale de la casilla, así dos manadas no andan a la vez.
export function posturaDeManada(fuente, fila, columna, tSeg, { reducirMovimiento = false } = {}) {
  const quieta = { dx: 0, dy: 0, caminando: false, mirada: hash(fila, columna, 7) < 0.5 ? -1 : 1, paso: 0 };
  if (reducirMovimiento || !Number.isFinite(tSeg)) return quieta;
  const p = PERFIL[fuente] ?? PERFIL.venado;
  const pasto = entre(p.pasto, hash(fila, columna, 3)), paseo = entre(p.paseo, hash(fila, columna, 4)), ciclo = pasto + paseo;
  const t = Math.max(0, tSeg) + hash(fila, columna, 5) * ciclo;
  const i = Math.floor(t / ciclo), r = t - i * ciclo;
  const a = punto(fila, columna, i), b = punto(fila, columna, i + 1);
  if (r < pasto) return { dx: a.x, dy: a.y, caminando: false, mirada: b.x >= a.x ? 1 : -1, paso: 0 };
  const k = suave((r - pasto) / paseo);
  return { dx: a.x + (b.x - a.x) * k, dy: a.y + (b.y - a.y) * k, caminando: true, mirada: b.x >= a.x ? 1 : -1, paso: ((r - pasto) * p.paso) % 1 };
}

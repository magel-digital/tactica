// Coloca en el mapa los yacimientos del culto de un bando cuando su civilización se transforma (cifras y casillas en yacimientos-culto.js). Reglas puras, sin pantalla.
// Para quién: transformacion.js (al transformarse) y las pruebas. NO toca el mapa de arranque: los nodos nuevos se añaden al final de `estado.nodos`, así que las partidas y las semillas de antes no cambian.
// Justo para los dos bandos: cada uno recibe el mismo lote en las mismas casillas RELATIVAS a su base, orientadas hacia el centro del mapa (como el lote de arranque de mapa.js).
// Si una casilla no vale (agua, roca, bosque, ocupada o sin camino por tierra) se toma la libre más cercana a ella. Determinista: depende solo del mapa y de las bases.
import { caminoPorTierra } from './mapa.js';
import { YACIMIENTOS_CULTO, FUENTES_DE_CULTO } from './yacimientos-culto.js';

const manh = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]);

// La base «de casa» de un bando: su primer edificio principal (null si no tiene).
const baseDe = (estado, bando) => { const e = estado.edificios.find((x) => x.bando === bando && x.tipo === 'principal'); return e ? [e.fila, e.columna] : null; };

// Pone (si no estaban ya) los yacimientos del culto de `bando`. Devuelve los nodos añadidos ([] si no hay culto transformado o ya estaban).
export function asegurarYacimientosCulto(estado, bando) {
  const forma = estado.jugadores?.[bando]?.forma;
  const fuentes = FUENTES_DE_CULTO[forma] ?? [];
  const P = baseDe(estado, bando);
  if (!fuentes.length || !P) return [];
  const N = estado.mapa.length, M = estado.mapa[0].length;
  const centro = [(N - 1) / 2, (M - 1) / 2];
  const sr = Math.sign(centro[0] - P[0]) || 1, sc = Math.sign(centro[1] - P[1]) || 1;
  const otras = estado.edificios.filter((e) => e.tipo === 'principal' && e.bando !== bando).map((e) => [e.fila, e.columna]);
  const alcanza = caminoPorTierra(estado.mapa, P);
  const llegable = (f, c) => [[f, c], [f - 1, c], [f + 1, c], [f, c - 1], [f, c + 1]].some(([a, b]) => a >= 0 && b >= 0 && a < N && b < M && alcanza[a * M + b]);
  const libre = (f, c) => f >= 2 && c >= 2 && f < N - 2 && c < M - 2 && estado.mapa[f][c] === '.'
    && !estado.nodos.some((n) => manh([n.fila, n.columna], [f, c]) <= 1)
    && !estado.edificios.some((e) => manh([e.fila, e.columna], [f, c]) <= 1)
    && !estado.unidades.some((u) => u.fila === f && u.columna === c)
    && llegable(f, c)
    && otras.every((o) => manh(o, [f, c]) >= manh(P, [f, c]) + 4); // en su lado del mapa
  const cercana = (f, c) => { // la casilla libre más cercana a (f, c), por anillos (empates: el orden fijo de la búsqueda)
    for (let r = 0; r <= 6; r += 1) for (let a = -r; a <= r; a += 1) for (let b = -r; b <= r; b += 1) if (Math.max(Math.abs(a), Math.abs(b)) === r && libre(f + a, c + b)) return [f + a, c + b];
    return null;
  };
  const nuevos = [];
  for (const fuente of fuentes) {
    if (estado.nodos.some((n) => n.fuente === fuente && n.lote === bando)) continue; // ya tiene su lote (el carbón lo comparten cuatro cultos: se pone una vez)
    const def = YACIMIENTOS_CULTO[fuente];
    const vetas = def.vetasPorCulto?.[forma] ?? def.vetas;
    for (const [dr, dc] of def.slots.slice(0, vetas)) {
      const p = cercana(P[0] + sr * dr, P[1] + sc * dc);
      if (!p) continue;
      const n = { tipo: 'favor', fuente, fila: p[0], columna: p[1], cantidad: def.cantidad, max: def.cantidad, lote: bando };
      estado.nodos.push(n); nuevos.push(n);
    }
  }
  return nuevos;
}

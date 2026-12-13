// El mapa del prototipo de Conquista: 16 columnas por 22 filas, simétrico de arriba abajo (justo para los dos bandos).
// Para quién: las reglas de Conquista (estado.js) y las pruebas. Módulo: Conquista (reglas puras, sin pantalla).
// Códigos de terreno (los mismos del juego de batalla): '.' llano, 'B' bosque, 'C' colina, 'A' agua, 'R' roca (cantera),
// 'V' vado, 'P' puente. Las casillas de caza o bayas son llanos con una reserva de comida aparte (la lista de nodos).

import { FILAS, COLUMNAS, CANTIDAD_NODO } from './datos.js';

// ---------------------------------------------------------------
// La mitad de arriba (filas 0 a 10). La de abajo es su reflejo. La fila 10 es el río: un puente (columna 4), un vado
// (columna 11) y un islote con la torre de vigía en el centro (columna 7). Las filas 10 y 11 son iguales.
// ---------------------------------------------------------------
const MITAD = [
  '................',
  '.BB...........R.',
  '.BBB.........RR.',
  '.BB..........R..',
  '..B.............',
  '...........B....',
  '..CC........BB..',
  'BB.....R....CC..',
  'BB.....R........',
  'B..C............',
  'AAAAPAA.AAAVAAAA',
];

// Reservas de comida (caza y bayas) de la mitad de arriba: [fila, columna].
const COMIDA = [[2, 4], [3, 10], [5, 3], [5, 12], [8, 5], [8, 10]];

// Dónde empieza cada bando (mexicas arriba, romanos abajo, que es el reflejo): Poblado, aldeanos y tropa.
const INICIO_ARRIBA = { poblado: [2, 7], aldeanos: [[3, 6], [3, 7], [3, 8]], tropa: [[4, 6], [4, 8]] };
const reflejo = ([f, c]) => [FILAS - 1 - f, c];

// Fila de la torre de vigía neutral: el islote del río (el centro del mapa).
export const VIGIA = [10, 7];

// ---------------------------------------------------------------
// Construye el mapa completo: terreno, reservas y puntos de salida
// ---------------------------------------------------------------
export function construirMapa() {
  const mapa = [...MITAD, ...[...MITAD].reverse()]; // fila 10 arriba, fila 11 es su reflejo (la misma)
  const nodos = [];
  for (let f = 0; f < FILAS; f += 1) {
    for (let c = 0; c < COLUMNAS; c += 1) {
      const t = mapa[f][c];
      if (t === 'B') nodos.push({ fila: f, columna: c, tipo: 'madera', cantidad: CANTIDAD_NODO.madera });
      if (t === 'R') nodos.push({ fila: f, columna: c, tipo: 'piedra', cantidad: CANTIDAD_NODO.piedra });
    }
  }
  for (const p of COMIDA) for (const [f, c] of [p, reflejo(p)]) nodos.push({ fila: f, columna: c, tipo: 'comida', cantidad: CANTIDAD_NODO.comida });
  const inicio = {
    mexicas: INICIO_ARRIBA,
    romanos: { poblado: reflejo(INICIO_ARRIBA.poblado), aldeanos: INICIO_ARRIBA.aldeanos.map(reflejo), tropa: INICIO_ARRIBA.tropa.map(reflejo) },
  };
  return { mapa, nodos, inicio, vigia: VIGIA };
}

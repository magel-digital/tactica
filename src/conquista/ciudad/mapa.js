// El mapa de la prueba de ciudad mexica: 32 columnas por 60 filas, simétrico de arriba abajo (justo para los dos bandos).
// Para quién: las reglas (estado.js), la pantalla (minimapa) y las pruebas. Módulo: Conquista · ciudad mexica (reglas puras, sin pantalla).
// Códigos de terreno: '.' llano, 'B' bosque (casilla entera: da madera y esconde), 'A' agua (el lago), 'R' roca (cantera).
// Las manadas, la pesca y el maíz silvestre no son terreno: son «nodos» (una lista aparte) puestos sobre casillas de llano o de agua.
// Fase 13: el mapa pasa de 16×30 a 32×60 (el doble a lo ancho y a lo largo). La mitad de arriba son 30 filas y la de abajo es su espejo exacto
// (todo lo que hay arriba está igual abajo: justo para los dos bandos). Más bosques, canteras, yacimientos, manadas y agua, y SEIS sitios por los
// que pelear (tres tipos, cada uno repetido en espejo). El lago de la ciudad está en la esquina; hay una charca de flanco.
// Fase 7: los recursos básicos siguen junto a cada ciudad y la caza buena y los yacimientos de obsidiana quedan hacia el medio, a disputar.
// Fase 9: `SITIOS`. Fase 8: más canteras (100 de piedra cada una), más bosque y manadas.

import { FILAS, COLUMNAS, CANTIDAD_NODO } from './datos.js';

// ---------------------------------------------------------------
// La mitad de arriba (filas 0 a 29). La de abajo es su reflejo (la fila 30 repite la 29). La ciudad de arriba está hacia (4, 15): a su alrededor
// queda llano libre; el lago de la esquina queda a unos 8 pasos (ahí caben las chinampas y la pesca); el bosque y la cantera cercanos dan la
// primera madera y piedra; los bosques de los flancos y del centro sirven para esconderse.
// ---------------------------------------------------------------
const MITAD = [
  'AAAAAAAAA.......................',
  'AAAAAAAAA..........RR...........',
  'AAAAAAAAA...........R..BBB......',
  'AAAAAA..A.B...........BBBB......',
  'AAAAA.A..BB............BBB......',
  'AAAA.....BB.....................',
  '.........BB..............RRR....',
  '....R.....B..........BBB.RRR....',
  '...RR...BB...........BBB..R.....',
  '....R..BBB...........BBB........',
  '.......BB.......................',
  '...............BB...............',
  '...BB........BBBBB....RR........',
  '..BBB.........BBB....RRR.AAA....',
  '..BBB.................RR.AAAAA..',
  '..BBB..R................AAAAAAA.',
  '...B..RRR...B............AAAAAA.',
  '.......R...BBB.....BBBB...AA.A..',
  '.........B..B......BBBB.........',
  '........BBB........BBB..........',
  '.......BBBB.............RR......',
  '........BBB....B........RRR.....',
  '..RR.....B....BBB........R..B...',
  '..RR...........B...........BBB..',
  '...BBB.....................BBB..',
  '...BBB..............R......BBB..',
  '...BBB........BBBB.RRR..........',
  '....B....RR..BBBB...R...........',
  '........RRR...BBB...............',
  '.........RR.....................',
];

// Manadas de la mitad de arriba: [fila, columna, animal, cantidad]. Finitas. Las primeras (filas 4-7) son del flanco propio; las de las filas 12-20 quedan a
// mitad de camino; las de las filas 26-29 están pegadas al centro, donde su reflejo queda a un paso: ahí se choca con el rival.
const MANADAS = [
  [7, 5, 'venado', 90],
  [4, 28, 'guajolote', 70],
  [13, 9, 'venado', 90],
  [12, 26, 'guajolote', 60],
  [20, 16, 'venado', 110],
  [27, 8, 'venado', 125],
  [26, 25, 'guajolote', 110],
  [29, 16, 'venado', 125],
];
// Maíz silvestre de la mitad de arriba (para empezar, antes de tener milpas) y orillas con peces.
const SILVESTRE = [[3, 12], [5, 19]];
const PESCA = [[2, 8], [5, 3], [3, 5], [4, 4], [13, 27], [16, 26]];
// Yacimientos de obsidiana: pocos y lejos. Los de las filas 15-18 quedan en el flanco; los de las filas 27-28 casi en el centro, y se disputan.
const YACIMIENTOS = [[10, 19], [15, 20], [18, 4], [27, 12], [28, 24]];

// Fase 15: yacimientos de cobre (3.ª edad): [fila, columna] de la mitad de arriba (cada uno se repite en espejo abajo). Más ricos que la obsidiana (CANTIDAD_NODO.cobre) y mucho más lejos
// de cada ciudad (a unas 30-36 casillas del edificio principal), hacia el flanco de la mitad. Se añaden AL FINAL de la lista de nodos: nada de lo anterior cambia de sitio ni de orden.
const COBRE = [[27, 2], [24, 25]];
// Fase 15 (4.ª edad): oro, los yacimientos más ricos, justo en el centro del mapa (cada uno a un paso del reflejo del otro): hay que pelear por ellos. Van detrás del cobre en `nodos`.
const ORO = [[29, 20]];

// Sitios por los que pelear (fase 9, ampliados en la fase 13): [tipo, fila, columna] de la mitad de arriba; cada uno se repite en espejo abajo
// (mismo tipo, misma columna, fila reflejada), así que los dos bandos tienen exactamente los mismos a la misma distancia. Ocultos por la niebla.
const SITIOS_MAPA = [['manantial', 19, 5], ['mirador', 20, 26], ['templo', 25, 16]];

// Dónde empieza cada bando (el rival arriba, tú abajo, que es el reflejo): edificio principal, aldeanos y tropa.
const INICIO_ARRIBA = { principal: [4, 15], aldeanos: [[5, 14], [5, 15], [5, 16]], tropa: [[6, 14], [6, 16]] };
const reflejo = ([f, c]) => [FILAS - 1 - f, c];

// ---------------------------------------------------------------
// Construye el mapa completo: terreno, nodos (recursos) y puntos de salida
// ---------------------------------------------------------------
export function construirMapa() {
  const mapa = [...MITAD, ...[...MITAD].reverse()];
  const nodos = [];
  const nodo = (tipo, fuente, fila, columna, cantidad) => nodos.push({ tipo, fuente, fila, columna, cantidad, max: cantidad });
  for (let f = 0; f < FILAS; f += 1) {
    for (let c = 0; c < COLUMNAS; c += 1) {
      if (mapa[f][c] === 'B') nodo('madera', 'bosque', f, c, CANTIDAD_NODO.bosque);
      if (mapa[f][c] === 'R') nodo('piedra', 'cantera', f, c, CANTIDAD_NODO.cantera);
    }
  }
  for (const [f, c, animal, n] of MANADAS) for (const [a, b] of [[f, c], reflejo([f, c])]) nodo('comida', animal, a, b, n);
  for (const [f, c] of SILVESTRE) for (const [a, b] of [[f, c], reflejo([f, c])]) nodo('comida', 'silvestre', a, b, CANTIDAD_NODO.silvestre);
  for (const [f, c] of PESCA) for (const [a, b] of [[f, c], reflejo([f, c])]) nodo('comida', 'pesca', a, b, CANTIDAD_NODO.pesca);
  for (const [f, c] of YACIMIENTOS) for (const [a, b] of [[f, c], reflejo([f, c])]) nodo('mineral', 'yacimiento', a, b, CANTIDAD_NODO.yacimiento);
  for (const [f, c] of COBRE) for (const [a, b] of [[f, c], reflejo([f, c])]) nodo('mineral', 'cobre', a, b, CANTIDAD_NODO.cobre);
  for (const [f, c] of ORO) for (const [a, b] of [[f, c], reflejo([f, c])]) nodo('mineral', 'oro', a, b, CANTIDAD_NODO.oro);
  const inicio = {
    granate: INICIO_ARRIBA,
    turquesa: { principal: reflejo(INICIO_ARRIBA.principal), aldeanos: INICIO_ARRIBA.aldeanos.map(reflejo), tropa: INICIO_ARRIBA.tropa.map(reflejo) },
  };
  const sitios = SITIOS_MAPA.flatMap(([tipo, fila, columna]) => [[tipo, fila, columna], [tipo, ...reflejo([fila, columna])]]).map(([tipo, fila, columna], i) => ({ id: `s${i + 1}`, tipo, fila, columna, dueno: null }));
  return { mapa, nodos, inicio, sitios };
}

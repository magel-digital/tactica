// El mapa de la prueba de ciudad mexica. Desde la fase 19 es CUADRADO (`construirMapa(semilla)`, más abajo); el vertical de 32 × 60 (`construirMapaVertical`) queda para las partidas guardadas y las comparaciones.
// Para quién: las reglas (estado.js), la pantalla (minimapa) y las pruebas. Módulo: Conquista · ciudad mexica (reglas puras, sin pantalla).
// Códigos de terreno: '.' llano, 'B' bosque (casilla entera: da madera y esconde), 'A' agua (el lago), 'R' roca (cantera).
// Las manadas, la pesca y el maíz silvestre no son terreno: son «nodos» (una lista aparte) puestos sobre casillas de llano o de agua.
// Fase 13: el mapa pasa de 16×30 a 32×60 (el doble a lo ancho y a lo largo). La mitad de arriba son 30 filas y la de abajo es su espejo exacto
// (todo lo que hay arriba está igual abajo: justo para los dos bandos). Más bosques, canteras, yacimientos, manadas y agua, y SEIS sitios por los
// que pelear (tres tipos, cada uno repetido en espejo). El lago de la ciudad está en la esquina; hay una charca de flanco.
// Fase 7: los recursos básicos siguen junto a cada ciudad y la caza buena y los yacimientos de obsidiana quedan hacia el medio, a disputar.
// Fase 9: `SITIOS`. Fase 8: más canteras (100 de piedra cada una), más bosque y manadas.

import { CANTIDAD_NODO, LADOS, MAPA_VERTICAL, MARGEN_BASE, distanciaMinBases } from './datos.js';
const FILAS = MAPA_VERTICAL.filas, COLUMNAS = MAPA_VERTICAL.columnas; // el mapa vertical de antes (fase 13): ya no es el de las partidas nuevas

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
export function construirMapaVertical() {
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


// ===============================================================
// Fase 19: mapa CUADRADO (LADOS[n] × LADOS[n]) para 2, 3 o 4 bases. Las bases salen en sitios que cambian con la semilla, con estas reglas: margen con el borde, distancia
// mínima entre cualquier pareja (`distanciaMinBases`), terreno despejado alrededor y camino por tierra entre todas. El mapa NO es simétrico: lo justo se consigue colocando
// ALREDEDOR DE CADA BASE el mismo lote de arranque (mismas reservas a las mismas distancias, orientado hacia el centro). Las zonas de expansión, el oro y los sitios quedan
// lejos de todas las bases y a distancia parecida de las más cercanas. Si una semilla no cumple las reglas se reintenta con la misma semilla y el intento siguiente (mismo mapa siempre).
// ===============================================================
function mulberry(semilla) {
  let a = (semilla >>> 0) || 1;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Lo que rodea a cada base, medido desde ella: [dr, dc] con dr y dc POSITIVOS hacia el centro del mapa (así cabe siempre dentro del mapa, y las demás bases lo tienen girado).
const ARRANQUE = {
  lago: { f: [-5, -3], c: [-5, -2] },                      // el lago de la esquina: ahí hay pesca (y arrozales o chinampas)
  pesca: [[-3, -3], [-3, -4], [-4, -2]],
  bosque: [[0, -5], [0, -4], [1, -5], [1, -4], [2, -5], [2, -4], [3, -5], [3, -4], [6, 3], [6, 4], [6, 5], [7, 3], [7, 4], [8, 4], [-2, 7], [-1, 7], [0, 7], [-2, 8], [-1, 8], [0, 8], [10, -6], [10, -5], [11, -6], [11, -5], [3, -7], [4, -7], [3, -8]],
  cantera: [[-3, 4], [-3, 5], [-2, 5], [6, -7], [6, -8], [7, -8], [11, 4], [11, 5]],
  silvestre: [[-1, -2], [1, 4]],
  manadas: [[5, -4, 'venado', 90], [1, 9, 'guajolote', 70]],
  yacimientos: [[6, 7], [9, -3]],
  aldeanos: [[1, -1], [1, 0], [1, 1]],
  tropa: [[2, -1], [2, 1]],
};
// Una zona para expandirse, medida desde su centro (llano despejado de 9 × 9): madera, piedra, dos yacimientos, una manada y maíz silvestre.
const ZONA = {
  bosque: [[-3, -3], [-3, -2], [-3, -1], [-2, -3], [-2, -2], [-4, -2]],
  cantera: [[3, 2], [3, 3], [2, 3], [-4, 3], [-4, 4], [-3, 4]],
  yacimientos: [[-1, 3], [1, 3]],
  manadas: [[3, -2, 'venado', 120]],
  silvestre: [[0, -3]],
};


// Segunda corona de cada base (a unas 12 casillas hacia el centro): lo que hace falta para llegar a la 3.ª edad sin salir a buscarlo lejos.
const CORONA = { yacimientos: [[10, 2]], cobre: [[12, -3]], manadas: [[9, 7, 'venado', 110]] };

function intentoMapa(semilla, intento, nBases, lado = null) {
  const N = lado ?? LADOS[nBases], D = lado ? Math.round(lado * 1.02) : distanciaMinBases(nBases); // `lado`: solo para generar el mapa de 50 de la fase 19 (pruebas de partidas guardadas viejas)
  const rnd = mulberry((semilla * 2654435761 + intento * 40503 + 12345) >>> 0);
  const ent = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const g = Array.from({ length: N }, () => new Array(N).fill('.'));
  const dentro = (f, c) => f >= 0 && c >= 0 && f < N && c < N;
  const pon = (f, c, ch) => { if (dentro(f, c)) g[f][c] = ch; };
  const manh = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]);
  const centro = (N - 1) / 2;
  // 1. Dónde salen las bases.
  // La primera base es la casilla número «semilla» entre las que aún tienen sitio para otra a la distancia mínima: semillas distintas dan primeras bases distintas (hasta agotar el
  // tablero) y las demás se sacan de entre las que cumplen las reglas. Si no caben, se prueba con la casilla siguiente.
  const lo = MARGEN_BASE, hi = N - 1 - MARGEN_BASE;
  const primeras = [];
  for (let f = lo; f <= hi; f += 1) for (let c = lo; c <= hi; c += 1) if (Math.max(f - lo, hi - f) + Math.max(c - lo, hi - c) >= D) primeras.push([f, c]);
  const bases = [];
  for (let vuelta = 0; vuelta < 40 && bases.length < nBases; vuelta += 1) {
    bases.length = 0;
    bases.push(primeras[(semilla * 7919 + vuelta * 104729) % primeras.length]);
    for (let t = 0; t < 600 && bases.length < nBases; t += 1) {
      const p = [ent(lo, hi), ent(lo, hi)];
      if (bases.every((q) => manh(p, q) >= D)) bases.push(p);
    }
  }
  if (bases.length < nBases) return null;
  // 2. Terreno suelto: bosques, canteras y lagos.
  const manchas = (ch, cuantas, tam) => {
    for (let i = 0; i < cuantas; i += 1) {
      let f = ent(2, N - 3), c = ent(2, N - 3);
      for (let k = 0; k < tam; k += 1) { pon(f, c, ch); f += ent(-1, 1); c += ent(-1, 1); f = Math.max(1, Math.min(N - 2, f)); c = Math.max(1, Math.min(N - 2, c)); }
    }
  };
  const k = (N * N) / 2116;
  manchas('B', Math.round(24 * k), 8); manchas('R', Math.round(8 * k), 3); manchas('A', Math.round(3 * k), 14);
  // 3. Alrededor de cada base: despejar, y poner el lote de arranque (igual en todas, orientado hacia el centro) y la segunda corona.
  const resto = []; // [tipo, fuente, [f, c], cantidad]
  let valido = true;
  const orient = (P) => ({ sr: Math.sign(centro - P[0]) || 1, sc: Math.sign(centro - P[1]) || 1 });
  const unidades = [];
  for (const P of bases) {
    const { sr, sc } = orient(P);
    const d = (dr, dc) => [P[0] + sr * dr, P[1] + sc * dc];
    for (let f = -13; f <= 13; f += 1) for (let c = -13; c <= 13; c += 1) { const q = d(f, c); pon(q[0], q[1], '.'); }
    const lago = ARRANQUE.lago;
    for (let f = lago.f[0]; f <= lago.f[1]; f += 1) for (let c = lago.c[0]; c <= lago.c[1]; c += 1) { const q = d(f, c); pon(q[0], q[1], 'A'); }
    for (const [f, c] of ARRANQUE.bosque) { const q = d(f, c); pon(q[0], q[1], 'B'); }
    for (const [f, c] of ARRANQUE.cantera) { const q = d(f, c); pon(q[0], q[1], 'R'); }
    for (const [f, c] of ARRANQUE.pesca) resto.push(['comida', 'pesca', d(f, c), CANTIDAD_NODO.pesca]);
    for (const [f, c] of ARRANQUE.silvestre) resto.push(['comida', 'silvestre', d(f, c), CANTIDAD_NODO.silvestre]);
    for (const [f, c, an, n] of ARRANQUE.manadas) resto.push(['comida', an, d(f, c), n]);
    for (const [f, c] of ARRANQUE.yacimientos) resto.push(['mineral', 'yacimiento', d(f, c), CANTIDAD_NODO.yacimiento]);
    for (const [f, c] of CORONA.yacimientos) { const q = d(f, c); for (let a = -1; a <= 1; a += 1) for (let b = -1; b <= 1; b += 1) pon(q[0] + a, q[1] + b, '.'); resto.push(['mineral', 'yacimiento', q, CANTIDAD_NODO.yacimiento]); }
    for (const [f, c] of CORONA.cobre) { const q = d(f, c); for (let a = -1; a <= 1; a += 1) for (let b = -1; b <= 1; b += 1) pon(q[0] + a, q[1] + b, '.'); resto.push(['mineral', 'cobre', q, CANTIDAD_NODO.cobre]); }
    for (const [f, c, an, n] of CORONA.manadas) { const q = d(f, c); for (let a = -1; a <= 1; a += 1) for (let b = -1; b <= 1; b += 1) pon(q[0] + a, q[1] + b, '.'); resto.push(['comida', an, q, n]); }
    unidades.push({ principal: P, aldeanos: ARRANQUE.aldeanos.map(([f, c]) => d(f, c)), tropa: ARRANQUE.tropa.map(([f, c]) => d(f, c)) });
  }
  // 4. Zonas para expandirse, el oro y los sitios: lejos de todas las bases y a distancia parecida de las dos más cercanas.
  const dos = (p) => bases.map((b) => manh(p, b)).sort((x, y) => x - y);
  const parecida = (p, dif) => { const v = dos(p); return v.length < 2 || v[1] - v[0] <= dif; };
  const lejos = (p, m) => dos(p)[0] >= m;
  const zonas = [];
  const candidatos = [];
  for (let f = 7; f < N - 7; f += 1) for (let c = 7; c < N - 7; c += 1) if (lejos([f, c], 22) && parecida([f, c], 5)) candidatos.push([f, c]);
  const nZonas = Math.max(2, Math.round(N * N / 1250 / 1.5)); // fase 21: más zonas de expansión cuanto más grande es el mapa (2 bandos: 4)
  for (let i = 0; i < nZonas; i += 1) {
    const ok = candidatos.filter((p) => zonas.every((z) => manh(p, z) >= 14));
    if (!ok.length) break;
    zonas.push(ok[ent(0, ok.length - 1)]);
  }
  if (zonas.length < 2) valido = false;
  for (const z of zonas) {
    for (let f = -4; f <= 4; f += 1) for (let c = -4; c <= 4; c += 1) pon(z[0] + f, z[1] + c, '.');
    for (const [f, c] of ZONA.bosque) pon(z[0] + f, z[1] + c, 'B');
    for (const [f, c] of ZONA.cantera) pon(z[0] + f, z[1] + c, 'R');
    for (const [f, c] of ZONA.yacimientos) resto.push(['mineral', 'yacimiento', [z[0] + f, z[1] + c], CANTIDAD_NODO.yacimiento]);
    for (const [f, c, an, n] of ZONA.manadas) resto.push(['comida', an, [z[0] + f, z[1] + c], n]);
    for (const [f, c] of ZONA.silvestre) resto.push(['comida', 'silvestre', [z[0] + f, z[1] + c], CANTIDAD_NODO.silvestre]);
  }
  const libre = (p) => dentro(p[0], p[1]) && g[p[0]][p[1]] === '.' && !resto.some(([, , q]) => manh(q, p) <= 1) && !zonas.some((z) => manh(z, p) <= 5);
  const buscar = (cond) => { for (let i = 0; i < 600; i += 1) { const p = [ent(3, N - 4), ent(3, N - 4)]; if (libre(p) && cond(p)) return p; } return null; };
  const sitios = [];
  for (const [tipo, m] of [['manantial', 15], ['mirador', 15], ['templo', 14]]) { const p = buscar((q) => lejos(q, m) && parecida(q, 5) && !sitios.some(([, w]) => manh(w, q) < 6)); if (p) sitios.push([tipo, p]); else valido = false; }
  for (let i = 0; i < nBases; i += 1) { const p = buscar((q) => lejos(q, 14) && parecida(q, 6)); if (p) resto.push(['comida', i % 2 ? 'guajolote' : 'venado', p, i % 2 ? 100 : 120]); }
  const oros = Math.max(1, Math.round(nBases / 2));
  for (let i = 0; i < oros; i += 1) { // el oro, lo más disputado: donde las distancias a las bases se parecen más y no queda pegado a ninguna
    const p = buscar((q) => lejos(q, 14) && parecida(q, 3)) ?? buscar((q) => lejos(q, 14) && parecida(q, 7));
    if (p) resto.push(['mineral', 'oro', p, CANTIDAD_NODO.oro]); else valido = false;
  }
  if (!valido) return null;
  // 5. Nodos: primero madera y piedra (una por casilla de bosque y de roca), luego lo demás en el orden de siempre.
  const final = [];
  for (let f = 0; f < N; f += 1) for (let c = 0; c < N; c += 1) {
    if (g[f][c] === 'B') final.push({ tipo: 'madera', fuente: 'bosque', fila: f, columna: c, cantidad: CANTIDAD_NODO.bosque, max: CANTIDAD_NODO.bosque });
    if (g[f][c] === 'R') final.push({ tipo: 'piedra', fuente: 'cantera', fila: f, columna: c, cantidad: CANTIDAD_NODO.cantera, max: CANTIDAD_NODO.cantera });
  }
  const ordenFuente = ['venado', 'guajolote', 'silvestre', 'pesca', 'yacimiento', 'cobre', 'oro'];
  resto.sort((a, b) => ordenFuente.indexOf(a[1]) - ordenFuente.indexOf(b[1]));
  const nodos = [], ocupado = new Set();
  for (const [tipo, fuente, p, cant] of resto) {
    const kk = `${p[0]},${p[1]}`;
    if (!dentro(p[0], p[1]) || ocupado.has(kk) || g[p[0]][p[1]] !== (fuente === 'pesca' ? 'A' : '.')) return null;
    ocupado.add(kk); nodos.push({ tipo, fuente, fila: p[0], columna: p[1], cantidad: cant, max: cant });
  }
  const mapa = g.map((fila) => fila.join(''));
  const inicio = { granate: unidades[0], turquesa: unidades[1], salidas: unidades };
  const sitiosMapa = sitios.map(([tipo, p], i) => ({ id: `s${i + 1}`, tipo, fila: p[0], columna: p[1], dueno: null }));
  return { mapa, nodos: [...final, ...nodos], inicio, sitios: sitiosMapa, bases: null, distMinBases: D, forma: 'cuadrado' };
}

// Hay camino por tierra entre las dos bases (y hasta cada reserva): bosque y llano se pisan; agua y roca no.
export function caminoPorTierra(mapa, desde, hasta) {
  const n = mapa.length, m = mapa[0].length;
  const paso = (f, c) => f >= 0 && c >= 0 && f < n && c < m && mapa[f][c] !== 'A' && mapa[f][c] !== 'R';
  const vistos = new Uint8Array(n * m); const cola = [desde[0] * m + desde[1]]; vistos[cola[0]] = 1;
  for (let i = 0; i < cola.length; i += 1) {
    const f = Math.floor(cola[i] / m), c = cola[i] % m;
    for (const [a, b] of [[f - 1, c], [f + 1, c], [f, c - 1], [f, c + 1]]) if (paso(a, b) && !vistos[a * m + b]) { vistos[a * m + b] = 1; cola.push(a * m + b); }
  }
  return hasta ? vistos[hasta[0] * m + hasta[1]] === 1 : vistos;
}

export function construirMapa(semilla = 1, nBases = 2, lado = null) {
  if (!LADOS[nBases]) throw new Error(`Número de bases no válido: ${nBases}.`);
  const N = lado ?? LADOS[nBases];
  for (let intento = 0; intento < 200; intento += 1) {
    const r = intentoMapa(semilla, intento, nBases, lado);
    if (!r) continue;
    const vistos = caminoPorTierra(r.mapa, r.inicio.salidas[0].principal);
    const alcanza = (f, c) => f >= 0 && c >= 0 && f < N && c < N && vistos[f * N + c];
    const alcanzaNodo = (n) => [[n.fila - 1, n.columna], [n.fila + 1, n.columna], [n.fila, n.columna - 1], [n.fila, n.columna + 1], [n.fila, n.columna]].some(([f, c]) => alcanza(f, c));
    if (r.inicio.salidas.every((x) => alcanza(...x.principal) && x.aldeanos.every((a) => r.mapa[a[0]][a[1]] === '.')) && r.nodos.every(alcanzaNodo) && r.sitios.every(alcanzaNodo)) return r;
  }
  throw new Error(`No se pudo generar un mapa válido para la semilla ${semilla}.`);
}

// Terreno natural: de la cuadrícula de las reglas saca un «campo» continuo (suelo sin cuadrados) y todo lo que lo
// adorna (árboles, rocas, sendas, parches, entorno). Para quién: la escena 3D (escena.js) y las pruebas.
// Módulo: vista. Lógica pura: sin three.js ni DOM, se prueba con node.
//
// Regla de oro: lo decorativo SALE del terreno real y nunca lo contradice. Cada casilla sigue siendo lo que dicen las
// reglas (agua, bosque, colina, roca, vado, puente o llano): en el centro de cada casilla el campo vale exactamente su terreno, y
// los árboles solo nacen en bosque, las rocas en roca, los nenúfares en agua y la senda de tierra solo en llano.
// Además, lo que se VE de cada terreno nunca invade una casilla de otro: el agua (con su orilla) solo cubre casillas de agua
// y sus curvas se redondean hacia DENTRO de ellas; en una casilla pisable, el centro y la zona donde se apoya la figura
// (ZONA_FIGURA) son tierra firme. Bosque, colina y roca se recortan igual (ver `limitarAlTerreno`).
// Fuera del tablero (el «entorno») sí hay vegetación y rocas libres, pero no se parecen a una casilla jugable porque
// están más allá del borde irregular del terreno jugable.
//
// Cómo se hace el suelo continuo: para cada punto del mundo se promedian varias muestras alrededor (con un
// pequeño desplazamiento de ruido) de «qué terreno hay en la casilla de esa muestra». El resultado son manchas de
// bordes curvos; las muestras nunca salen de la casilla en su centro, así que ahí el valor es el del terreno real.

import { FILAS, COLUMNAS } from '../reglas/datos.js';

// ---------------------------------------------------------------
// Medidas del campo
// ---------------------------------------------------------------
export const MARGEN = 3.5;                 // cuánto se extiende el terreno por fuera del tablero (en casillas)
export const RES = 10;                     // texeles del campo por casilla
export const ALTURA_LLANO = 0.5;           // altura del suelo llano (la misma que tenía el bloque de llano)
export const ALTURA_COLINA = 1.15;          // altura del centro de una colina
export const NIVEL_AGUA = 0.4;             // superficie del agua
const FONDO_AGUA = 0.45;                   // cuánto se hunde el lecho en el centro de un río
const HUNDIDO_BORDE = -1.9;                // altura a la que cae el borde de la isla
const HUNDIDO_VADO = 0.05;                 // cuánto se hunde el lecho de un vado (poco: es agua poco profunda y se pisa)
export const ALTO_PUENTE = 0.1;            // lo que sube la tablazón del puente sobre el suelo de su casilla (donde pisa la figura)

// Mitad del lado de la zona central de cada casilla donde se apoya la figura: ahí el terreno dibujado es exactamente
// el de la casilla (las pruebas muestrean toda esa zona, no solo el centro).
export const ZONA_FIGURA = 0.32;

// Lo más que se ensancha una roca respecto a su radio (deformación máxima 1,2 × estirón en profundidad 1,15): una roca
// nunca sobresale de su casilla, así una casilla de roca no se confunde con la de al lado.
export const EXTENSION_ROCA = 1.2 * 1.15;
export const FORMA_ROCA_MAX = 1.2;

export const mitadX = COLUMNAS / 2;        // 4
export const mitadZ = FILAS / 2;           // 5

// ---------------------------------------------------------------
// Azar repetible y ruido suave (el mismo mapa da siempre el mismo escenario)
// ---------------------------------------------------------------
export function hash2(ix, iz, semilla = 0) {
  let h = Math.imul(ix | 0, 374761393) + Math.imul(iz | 0, 668265263) + Math.imul(semilla | 0, 362437);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function ruido(x, z, semilla = 0) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz, semilla), b = hash2(ix + 1, iz, semilla), c = hash2(ix, iz + 1, semilla), d = hash2(ix + 1, iz + 1, semilla);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function semillaDe(mapa) {
  let h = 7;
  for (const fila of mapa) for (const ch of fila) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0;
  return h;
}

// Generador de números pseudoaleatorios con semilla (mulberry32).
export function azar(semilla) {
  let a = semilla | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const S = (v) => v * v * (3 - 2 * v);

// ---------------------------------------------------------------
// Casilla de un punto del mundo (x = columna - 3,5; z = fila - 4,5, como posicionCelda de la escena)
// ---------------------------------------------------------------
export const casillaDe = (x, z) => [Math.floor(z + mitadZ), Math.floor(x + mitadX)];
export const dentroDelTablero = (f, c) => f >= 0 && f < FILAS && c >= 0 && c < COLUMNAS;
export const centroDe = (f, c) => ({ x: c - (COLUMNAS - 1) / 2, z: f - (FILAS - 1) / 2 });

// Distancia de un punto al rectángulo del tablero (0 dentro).
export function distanciaAlTablero(x, z) {
  const dx = Math.max(Math.abs(x) - mitadX, 0), dz = Math.max(Math.abs(z) - mitadZ, 0);
  return Math.hypot(dx, dz);
}

// Cuánto sobresale el terreno de la isla por cada lado: borde irregular, entre 1 y 2,2 casillas del tablero (más la caída del borde, siempre dentro del terreno).
export function limiteDeIsla(x, z, semilla) {
  const ang = Math.atan2(z, x);
  return 1.0 + 1.2 * ruido(Math.cos(ang) * 1.6 + 7, Math.sin(ang) * 1.6 + 3, semilla + 11);
}
// Negativo dentro de la isla, positivo fuera (en casillas).
export const bordeDeIsla = (x, z, semilla) => distanciaAlTablero(x, z) - limiteDeIsla(x, z, semilla);

// Distancia de un punto al rectángulo de la casilla (f, c): 0 si está dentro.
function distanciaACasilla(x, z, f, c) {
  const c0 = centroDe(f, c);
  const dx = Math.max(Math.abs(x - c0.x) - 0.5, 0), dz = Math.max(Math.abs(z - c0.z) - 0.5, 0);
  return Math.hypot(dx, dz);
}
// Distancia de un punto (dentro del tablero) a la casilla más cercana, de las vecinas o la suya, que cumpla `cuenta`
// (las casillas fuera del tablero se pasan a `cuenta` como null). Infinity si ninguna cercana cumple.
function distanciaACasillaQue(x, z, cuenta) {
  const [f, c] = casillaDe(x, z);
  let mejor = Infinity;
  for (let df = -1; df <= 1; df++) for (let dc = -1; dc <= 1; dc++) {
    const nf = f + df, nc = c + dc;
    if (cuenta(dentroDelTablero(nf, nc) ? mapa_(nf, nc) : null, nf, nc)) mejor = Math.min(mejor, distanciaACasilla(x, z, nf, nc));
  }
  return mejor;
}
let mapa_ = () => null; // el mapa de la llamada en curso (lo fija crearCampo; evita pasarlo por cada función)

// Bosque del entorno (fuera del tablero): manchas grandes de árboles alrededor, más espesas lejos del tablero.
function bosqueFuera(x, z, semilla) {
  const d = distanciaAlTablero(x, z);
  if (d <= 0) return 0;
  return suave(0.45, 0.62, ruido(x * 0.55 + 20, z * 0.55 + 5, semilla + 3)) * suave(0.15, 0.9, d);
}

// ---------------------------------------------------------------
// Campo continuo: pesos de cada terreno por texel, alturas y senda
// ---------------------------------------------------------------
const CANALES = ['agua', 'bosque', 'colina', 'roca', 'vado', 'puente'];
const LETRA = { A: 'agua', B: 'bosque', C: 'colina', R: 'roca', V: 'vado', P: 'puente' };

export function crearCampo(mapa) {
  const semilla = semillaDe(mapa);
  const x0 = -mitadX - MARGEN, z0 = -mitadZ - MARGEN;
  const ancho = 2 * (mitadX + MARGEN), alto = 2 * (mitadZ + MARGEN);
  const w = Math.round(ancho * RES), h = Math.round(alto * RES);
  const n = w * h;
  const campo = { semilla, x0, z0, ancho, alto, w, h, mapa: mapa.slice() };
  for (const k of CANALES) campo[k] = new Float32Array(n);
  campo.senda = new Float32Array(n);
  campo.borde = new Float32Array(n);   // 0 dentro de la isla, 1 en el borde que cae
  campo.alturas = new Float32Array(n);

  // Indicador de un canal en un punto: terreno de su casilla (dentro del tablero) o bosque del entorno (fuera).
  const indicador = (canal, x, z) => {
    const [f, c] = casillaDe(x, z);
    if (dentroDelTablero(f, c)) return LETRA[mapa[f][c]] === canal ? 1 : 0;
    return canal === 'bosque' ? bosqueFuera(x, z, semilla) : 0;
  };

  // Muestras alrededor del punto: el centro (con más peso) y 12 en un círculo de 0,33 casillas.
  const OFS = [[0, 0, 2]];
  for (let i = 0; i < 12; i++) OFS.push([Math.cos((i / 12) * Math.PI * 2) * 0.33, Math.sin((i / 12) * Math.PI * 2) * 0.33, 1]);
  const pesoTotal = OFS.reduce((a, o) => a + o[2], 0);

  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = x0 + (i + 0.5) / RES, z = z0 + (j + 0.5) / RES;
      // Desplazamiento suave (máx. ±0,1) para que los bordes no sigan la rejilla.
      const wx = (ruido(x * 1.7, z * 1.7, semilla + 1) - 0.5) * 0.2;
      const wz = (ruido(x * 1.7 + 50, z * 1.7 + 50, semilla + 2) - 0.5) * 0.2;
      const idx = j * w + i;
      for (const canal of CANALES) {
        let suma = 0;
        for (const [ox, oz, p] of OFS) suma += p * indicador(canal, x + wx + ox, z + wz + oz);
        campo[canal][idx] = suma / pesoTotal;
      }
      const e = bordeDeIsla(x, z, semilla);
      campo.borde[idx] = suave(0, 0.8, e);
    }
  }

  // Ondulación de los bordes (no toca el centro de las casillas: el factor v·(1-v) vale 0 en 0 y en 1) y un
  // suavizado final para que las pendientes sean blandas.
  for (const canal of CANALES) {
    const a = campo[canal];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = x0 + (i + 0.5) / RES, z = z0 + (j + 0.5) / RES;
      const v = a[j * w + i];
      const nz = ruido(x * 2.6 + 9, z * 2.6 + 9, semilla + 5 + CANALES.indexOf(canal)) - 0.5;
      a[j * w + i] = Math.min(1, Math.max(0, v + nz * 0.5 * 4 * v * (1 - v)));
    }
    desenfocar(a, w, h);
  }
  desenfocar(campo.borde, w, h);
  limitarAlTerreno(campo);

  // Senda de tierra (solo por casillas de llano) y alturas.
  campo.ruta = rutaDeSenda(mapa, semilla);
  pintarSenda(campo);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const idx = j * w + i;
    const x = x0 + (i + 0.5) / RES, z = z0 + (j + 0.5) / RES;
    let alturaSuelo = ALTURA_LLANO + (ALTURA_COLINA - ALTURA_LLANO) * S(suave(0.18, 0.82, campo.colina[idx])) - FONDO_AGUA * S(campo.agua[idx]) + 0.03 * campo.roca[idx]
      - HUNDIDO_VADO * S(suave(0.18, 0.82, campo.vado[idx]));
    const fuera = Math.max(0, distanciaAlTablero(x, z) - 0.3);
    alturaSuelo += (ruido(x * 0.9, z * 0.9, semilla + 8) - 0.5) * 0.22 * suave(0, 1.2, fuera) * (1 - campo.borde[idx]);
    campo.alturas[idx] = alturaSuelo + (HUNDIDO_BORDE - alturaSuelo) * S(campo.borde[idx]);
  }

  // Lecturas puntuales (interpolación bilineal).
  const muestra = (a, x, z) => {
    const fx = (x - x0) * RES - 0.5, fz = (z - z0) * RES - 0.5;
    const i = Math.min(w - 2, Math.max(0, Math.floor(fx))), j = Math.min(h - 2, Math.max(0, Math.floor(fz)));
    const u = Math.min(1, Math.max(0, fx - i)), v = Math.min(1, Math.max(0, fz - j));
    const p = j * w + i;
    return a[p] * (1 - u) * (1 - v) + a[p + 1] * u * (1 - v) + a[p + w] * (1 - u) * v + a[p + w + 1] * u * v;
  };
  campo.muestra = muestra;
  campo.alturaEn = (x, z) => muestra(campo.alturas, x, z);
  campo.pesoEn = (canal, x, z) => muestra(campo[canal], x, z);
  // Terreno que domina en un punto: el canal de mayor peso, o llano si ninguno pasa de la mitad.
  campo.tipoEn = (x, z) => {
    let mejor = 'llano', mejorP = 0.5;
    for (const canal of CANALES) { const p = muestra(campo[canal], x, z); if (p > mejorP) { mejorP = p; mejor = canal; } }
    return mejor;
  };
  campo.decoracion = decorar(campo);
  return campo;
}

// Recorta lo dibujado al terreno real (es lo que garantiza que ninguna casilla parezca de otro terreno):
// - Agua: se recalcula desde la distancia al borde del agua (ver abajo): la orilla visible queda siempre dentro de las casillas
//   de agua, con las esquinas redondeadas hacia dentro, sin comerse las casillas vecinas.
// - Bosque, colina, roca, vado y puente: dentro de una casilla de otro terreno su peso se apaga antes de llegar a la zona de la figura (fuera del tablero, el bosque del entorno no se toca).
function limitarAlTerreno(campo) {
  const { w, h, x0, z0, mapa, semilla } = campo;
  mapa_ = (f, c) => mapa[f][c];
  const esAgua = (t) => t === 'A';
  const distancia = new Float32Array(w * h).fill(-0.6);   // distancia con signo al borde del agua
  const margenMax = 0.5 - ZONA_FIGURA - 0.02;      // hasta aquí (desde el borde de la casilla vecina) puede asomar un terreno
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = x0 + (i + 0.5) / RES, z = z0 + (j + 0.5) / RES;
    const [f, c] = casillaDe(x, z);
    const idx = j * w + i;
    if (!dentroDelTablero(f, c)) { campo.agua[idx] = 0; continue; }
    // Agua, paso 1: distancia con signo al borde del agua (en casillas): positiva dentro de una casilla de agua (lo que falta
    // para tocar tierra), negativa en tierra (menos lo que falta para tocar agua) y -0,5 fuera del tablero.
    if (mapa[f][c] === 'A') { const d = distanciaACasillaQue(x, z, (u) => !esAgua(u)); distancia[idx] = Math.min(0.6, d); }
    else { const d = distanciaACasillaQue(x, z, esAgua); distancia[idx] = d === Infinity ? -0.6 : -Math.min(0.6, d); }
    const t = mapa[f][c];
    for (const canal of ['bosque', 'colina', 'roca', 'vado', 'puente']) {
      if (LETRA[t] === canal) continue;
      const d = distanciaACasillaQue(x, z, (u) => LETRA[u] === canal);
      if (d !== Infinity) campo[canal][idx] *= 1 - suave(0.04, margenMax, d);
    }
  }

  // Agua, paso 2: se difumina esa distancia (redondea las esquinas del agua hacia DENTRO de sus casillas sin mover la orilla
  // recta) y se convierte en peso con una rampa: ~0,06 justo en el borde de la casilla (transición suave), 0,29 (donde
  // empieza a verse el agua) a 0,12 casillas dentro de ella (más o menos según la onda) y 1 a 0,34. Tierra adentro vale 0 desde 0,14 casillas.
  desenfocar(distancia, w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const idx = j * w + i;
    const x = x0 + (i + 0.5) / RES, z = z0 + (j + 0.5) / RES;
    let d = distancia[idx];
    if (d > 0) d *= 1 + (ruido(x * 2.0 + 9, z * 2.0 + 9, semilla + 5) - 0.5) * 0.8;   // orilla ondulada, solo hacia dentro
    campo.agua[idx] = d <= -0.14 ? 0 : d < 0 ? 0.06 * suave(-0.14, 0, d) : d < 0.12 ? 0.06 + 0.22 * (d / 0.12) : 0.28 + 0.72 * suave(0.12, 0.34, d);
  }
}

// Suavizado simple (caja 3×3, dos pasadas) de una matriz w×h.
function desenfocar(a, w, h) {
  const t = new Float32Array(a.length);
  for (let pasada = 0; pasada < 2; pasada++) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      let s = 0, k = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = i + di, jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= w || jj >= h) continue;
        s += a[jj * w + ii]; k++;
      }
      t[j * w + i] = s / k;
    }
    a.set(t);
  }
}

// ---------------------------------------------------------------
// Senda: camino de tierra de arriba a abajo que solo pisa llano (Dijkstra con algo de ruido para que no sea recto)
// ---------------------------------------------------------------
export function rutaDeSenda(mapa, semilla = 0) {
  const llano = (f, c) => dentroDelTablero(f, c) && mapa[f][c] === '.';
  const elegir = (fila0, paso, colDeseada) => {
    for (let f = fila0; f >= 0 && f < FILAS; f += paso) {
      let mejor = null;
      for (let c = 0; c < COLUMNAS; c++) if (llano(f, c) && (!mejor || Math.abs(c - colDeseada) < Math.abs(mejor - colDeseada))) mejor = c;
      if (mejor !== null) return [f, mejor];
    }
    return null;
  };
  const ini = elegir(1, 1, 3), fin = elegir(FILAS - 2, -1, 4);
  if (!ini || !fin) return [];
  const clave = (f, c) => f * COLUMNAS + c;
  const coste = new Map([[clave(...ini), 0]]);
  const previa = new Map();
  const cola = [ini];
  while (cola.length) {
    cola.sort((a, b) => coste.get(clave(...a)) - coste.get(clave(...b)));
    const [f, c] = cola.shift();
    if (f === fin[0] && c === fin[1]) break;
    for (const [df, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nf = f + df, nc = c + dc;
      if (!llano(nf, nc)) continue;
      const total = coste.get(clave(f, c)) + 1 + hash2(nf, nc, semilla + 40) * 0.8;
      if (!coste.has(clave(nf, nc)) || total < coste.get(clave(nf, nc))) { coste.set(clave(nf, nc), total); previa.set(clave(nf, nc), [f, c]); cola.push([nf, nc]); }
    }
  }
  if (!previa.has(clave(...fin))) return [];
  const celdas = [];
  for (let a = fin; a; a = previa.get(clave(...a))) celdas.unshift(a);
  return celdas;
}

// Pinta la senda en el campo: distancia a la línea de centros (con ondulación), solo donde el terreno es llano
// y con huecos (un camino gastado, no una cinta continua).
function pintarSenda(campo) {
  const { w, h, x0, z0, semilla } = campo;
  const puntos = campo.ruta.map(([f, c]) => centroDe(f, c));
  if (puntos.length < 2) return;
  const linea = [];
  for (let i = 0; i < puntos.length - 1; i++) {
    for (let t = 0; t < 1; t += 0.1) linea.push([puntos[i].x + (puntos[i + 1].x - puntos[i].x) * t, puntos[i].z + (puntos[i + 1].z - puntos[i].z) * t]);
  }
  linea.push([puntos.at(-1).x, puntos.at(-1).z]);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = x0 + (i + 0.5) / RES, z = z0 + (j + 0.5) / RES;
    let d = Infinity;
    for (const [px, pz] of linea) { const dd = Math.hypot(x - px, z - pz); if (dd < d) d = dd; }
    if (d > 0.5) continue;
    const idx = j * w + i;
    const borde = (ruido(x * 3.1, z * 3.1, semilla + 60) - 0.5) * 0.14;
    const gastado = suave(0.28, 0.45, ruido(x * 1.3 + 4, z * 1.3 + 4, semilla + 61));
    const ocupado = Math.max(campo.agua[idx], campo.bosque[idx], campo.colina[idx], campo.roca[idx], campo.vado[idx], campo.puente[idx]);
    campo.senda[idx] = (1 - suave(0.1, 0.2, d + borde)) * gastado * (1 - suave(0.02, 0.2, ocupado));
  }
}

// Eje por el que corre un puente: 'h' (de izquierda a derecha, une las casillas de los lados) o 'v' (de arriba abajo).
// Corre por el eje que tiene más vecinas pisables (no agua ni roca); en empate, de izquierda a derecha.
export function ejeDePuente(mapa, f, c) {
  const pisable = (nf, nc) => dentroDelTablero(nf, nc) && !'AR'.includes(mapa[nf][nc]);
  const h = (pisable(f, c - 1) ? 1 : 0) + (pisable(f, c + 1) ? 1 : 0);
  const v = (pisable(f - 1, c) ? 1 : 0) + (pisable(f + 1, c) ? 1 : 0);
  return v > h ? 'v' : 'h';
}

// ---------------------------------------------------------------
// Decoración: dónde va cada árbol, roca, parche y mata (sale del terreno real)
// ---------------------------------------------------------------
function decorar(campo) {
  const { mapa, semilla } = campo;
  const rnd = azar(semilla + 99);
  const deco = { arboles: [], arbustos: [], rocas: [], piedras: [], guijas: [], puentes: [], parches: [], hierbas: [], flores: [], entorno: { arboles: [], arbustos: [], rocas: [], hierbas: [] }, motas: [] };
  for (let f = 0; f < FILAS; f++) {
    for (let c = 0; c < COLUMNAS; c++) {
      const t = mapa[f][c];
      const { x, z } = centroDe(f, c);
      if (t === 'B') {
        // Bosque: tres árboles por casilla (más hacia delante: la copa se dibuja hacia atrás en pantalla) con desplazamiento;
        // con las casillas vecinas se juntan en masa y las copas se solapan por encima de los límites.
        for (const [sx, sz] of [[-0.26, 0.0], [0.26, -0.04], [0.0, 0.3]]) {
          deco.arboles.push({ x: x + sx + (rnd() - 0.5) * 0.18, z: z + sz + (rnd() - 0.5) * 0.18, variante: Math.floor(rnd() * 3), escala: 0.8 + rnd() * 0.35, volteo: rnd() < 0.5 });
        }
        if (rnd() < 0.6) deco.arbustos.push({ x: x + (rnd() - 0.5) * 0.7, z: z + 0.3 + rnd() * 0.1, variante: rnd() < 0.5 ? 0 : 1, escala: 0.8 + rnd() * 0.3 });
        deco.parches.push({ tipo: 'bosque', x, z, escala: 1.3 + rnd() * 0.3, giro: rnd() * 6.28 });
      } else if (t === 'R') {
        // Roca: una piedra grande en el centro y dos o tres más pequeñas pegadas, todas DENTRO de la casilla (con su
        // deformación máxima, EXTENSION_ROCA): la roca no se sale a la casilla vecina.
        const dentro = (v, radio) => Math.max(-(0.5 - EXTENSION_ROCA * radio), Math.min(0.5 - EXTENSION_ROCA * radio, v));
        const rg = 0.3 + rnd() * 0.05;
        deco.rocas.push({ x: x + dentro((rnd() - 0.5) * 0.06, rg), z: z + dentro((rnd() - 0.5) * 0.06, rg), radio: rg, altura: 0.7 + rnd() * 0.25, semilla: Math.floor(rnd() * 1e6) });
        const extra = 2 + Math.floor(rnd() * 2);
        for (let k = 0; k < extra; k++) {
          const a = rnd() * 6.28, d = 0.3 + rnd() * 0.08, rc = 0.12 + rnd() * 0.07;
          deco.rocas.push({ x: x + dentro(Math.cos(a) * d, rc), z: z + dentro(Math.sin(a) * d, rc), radio: rc, altura: 0.25 + rnd() * 0.25, semilla: Math.floor(rnd() * 1e6) });
        }
        deco.parches.push({ tipo: 'guijarros', x, z, escala: 1.4, giro: rnd() * 6.28 });
      } else if (t === 'C') {
        // Colina: unas piedras pequeñas en la ladera (dentro de su casilla) que ayudan a leerla como elevación.
        const n = 3 + Math.floor(rnd() * 2);
        for (let k = 0; k < n; k++) {
          const a = (k / n) * 6.28 + rnd() * 1.2, d = 0.3 + rnd() * 0.06, rc = 0.09 + rnd() * 0.05;
          const dentro = (v) => Math.max(-(0.5 - EXTENSION_ROCA * rc), Math.min(0.5 - EXTENSION_ROCA * rc, v));
          deco.piedras.push({ x: x + dentro(Math.cos(a) * d), z: z + dentro(Math.sin(a) * d), radio: rc, altura: 0.26 + rnd() * 0.14, brillo: 2.2, semilla: Math.floor(rnd() * 1e6) });
        }
      } else if (t === 'V') {
        // Vado: cuatro o cinco piedras bajas de paso en el lecho, siempre dentro de su casilla.
        const n = 4 + Math.floor(rnd() * 2);
        for (let k = 0; k < n; k++) {
          const rc = 0.07 + rnd() * 0.05;
          const dentro = (v) => Math.max(-(0.5 - EXTENSION_ROCA * rc), Math.min(0.5 - EXTENSION_ROCA * rc, v));
          deco.guijas.push({ x: x + dentro((rnd() - 0.5) * 0.7), z: z + dentro((rnd() - 0.5) * 0.7), radio: rc, altura: 0.1 + rnd() * 0.06, brillo: 1.9, semilla: Math.floor(rnd() * 1e6) });
        }
      } else if (t === 'P') {
        // Puente: una tablazón que cruza la casilla por su eje (la dibuja suelo.js), con barandilla a los lados.
        deco.puentes.push({ x, z, fila: f, columna: c, eje: ejeDePuente(mapa, f, c) });
      } else if (t === 'A') {
        if (hash2(f, c, semilla + 70) < 0.35) deco.parches.push({ tipo: 'nenufares', x: x + (rnd() - 0.5) * 0.3, z: z + (rnd() - 0.5) * 0.3, escala: 0.9 + rnd() * 0.3, giro: 0 });
        if (hash2(f, c, semilla + 71) < 0.18) deco.hierbas.push({ x: x + 0.3, z: z - 0.25, tipo: 'juncos', escala: 1 });
      } else if (t === '.') {
        // Llano: manchas de flores y matas bajas sueltas, y arena en la orilla del agua. Nada alto.
        if (hash2(f, c, semilla + 72) < 0.22) deco.flores.push({ x: x + (rnd() - 0.5) * 0.6, z: z + (rnd() - 0.5) * 0.6, escala: 0.8 + rnd() * 0.3, giro: 0 });
        if (hash2(f, c, semilla + 73) < 0.2) deco.hierbas.push({ x: x + (rnd() < 0.5 ? -0.32 : 0.32), z: z + (rnd() < 0.5 ? -0.3 : 0.3), tipo: 'hierba', escala: 0.55 + rnd() * 0.25 });
        const vecinoAgua = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([df, dc]) => dentroDelTablero(f + df, c + dc) && mapa[f + df][c + dc] === 'A');
        if (vecinoAgua && rnd() < 0.3) deco.parches.push({ tipo: 'arena', x: x + (rnd() - 0.5) * 0.3, z: z + (rnd() - 0.5) * 0.3, escala: 0.9, giro: rnd() * 6.28 });
      }
    }
  }
  // Parches de tierra sobre las casillas de la senda (solo llano).
  campo.ruta.forEach(([f, c], i) => {
    if (i % 2 === 0) { const { x, z } = centroDe(f, c); deco.parches.push({ tipo: 'tierra', x: x + (rnd() - 0.5) * 0.2, z: z + (rnd() - 0.5) * 0.2, escala: 1.0, giro: rnd() * 6.28 }); }
  });
  // Entorno: en la franja de fuera del tablero y dentro del borde irregular de la isla.
  for (let k = 0; k < 900; k++) {
    const x = (rnd() * 2 - 1) * (mitadX + MARGEN), z = (rnd() * 2 - 1) * (mitadZ + MARGEN);
    const d = distanciaAlTablero(x, z);
    const e = bordeDeIsla(x, z, semilla);
    if (d < 0.35 || e > -0.25) continue;
    const bosque = campo.pesoEn('bosque', x, z);
    const tipo = rnd();
    if (bosque > 0.5 && tipo < 0.7) { if (d >= 1.1) deco.entorno.arboles.push({ x, z, variante: Math.floor(rnd() * 3), escala: 0.9 + rnd() * 0.35 + d * 0.05, volteo: rnd() < 0.5 }); } // los árboles altos no se pegan al borde: taparían la primera fila
    else if (tipo < 0.78) deco.entorno.arbustos.push({ x, z, variante: rnd() < 0.5 ? 0 : 1, escala: 0.8 + rnd() * 0.4 });
    else if (tipo < 0.86 && d > 0.7) deco.entorno.rocas.push({ x, z, radio: 0.2 + rnd() * 0.3, altura: 0.25 + rnd() * 0.5, semilla: Math.floor(rnd() * 1e6) });
    else if (tipo < 0.97) deco.entorno.hierbas.push({ x, z, tipo: rnd() < 0.5 ? 'hierbaAlta' : 'hierba', escala: 0.6 + rnd() * 0.5 });
  }
  // Motas que flotan (polen, luciérnagas, hojas): solo sobre el tablero y su entorno cercano.
  for (let k = 0; k < 36; k++) deco.motas.push({ x: (rnd() * 2 - 1) * (mitadX + 1), z: (rnd() * 2 - 1) * (mitadZ + 1), y: 0.7 + rnd() * 1.4, fase: rnd() * 6.28 });
  return deco;
}

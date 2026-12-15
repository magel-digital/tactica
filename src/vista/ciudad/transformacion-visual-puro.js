// Lo que se ve al transformarse la civilización: paleta del suelo y de la animación de cada uno de los 12 cultos, tiempos de la onda, destello, temblor y viñeta,
// y las partículas. Para quién: quien juega (solo aspecto: no cambia ninguna regla ni el guardado). Módulo: Conquista · ciudad (pantalla, parte pura, sin navegador).
// El suelo nuevo NO se guarda: sale siempre de `estado.jugadores[bando].forma` (formaDe), así al recargar o cargar la partida se ve igual.
// Los dibujos de este suelo y de la onda los hacen suelo-transformado.js y onda-transformacion.js; mapa-vista.js los coloca.
import { formaDe } from '../../conquista/ciudad/transformacion.js';

// Duración de la animación completa (ms). Con «reducir movimiento» es la corta y sin temblor.
export const DURACION_MS = 5200;
export const DURACION_REDUCIDA_MS = 1800;
export const duracionDe = (reducido) => (reducido ? DURACION_REDUCIDA_MS : DURACION_MS);

// Motivos de suelo que sabe pintar suelo-transformado.js, y clases de partícula que sabe pintar onda-transformacion.js.
export const MOTIVOS = ['planchas', 'engranajes', 'remaches', 'hojas', 'lianas', 'musgo', 'grietas-brasa', 'huesos', 'obsidiana', 'tablones', 'farolillos', 'niebla', 'runas', 'hielo', 'aurora', 'nieve', 'cristales', 'losas', 'vetas', 'hierbas', 'luz', 'roca', 'grietas-lava', 'brasas', 'ceniza'];
export const CLASES_PARTICULA = ['brasa', 'ceniza', 'hoja', 'copo', 'engranaje', 'vapor', 'luz', 'petalo', 'runa', 'humo', 'chispa'];

// Paleta de cada forma. oscuro/medio/claro: tonos del suelo (el suelo es una capa semitransparente `cubre` sobre la hierba, con borde que se desvanece);
// acento: lo que brilla (grietas, runas, brasas); halo: color de la onda y del destello; velo: tinte de pantalla (r,g,b); motivos: lo que decora el suelo;
// particulas: [[clase, peso, color]…] de lo que sube durante la animación.
export const PALETAS = {
  'mexica-saber': { nombre: 'Lago', oscuro: '#4a3a2a', medio: '#6e5234', claro: '#b8814a', acento: '#e8a860', halo: '#ffc88a', velo: '255,170,90', cubre: 0.84, motivos: ['planchas', 'engranajes', 'remaches', 'vetas'], particulas: [['engranaje', 0.35, '#d9965a'], ['vapor', 0.65, '#e8f0f0']] },
  'mexica-misterio': { nombre: 'Nahual', oscuro: '#0f3324', medio: '#1b5a3a', claro: '#52c47e', acento: '#f0b640', halo: '#d6f08a', velo: '90,210,120', cubre: 0.9, motivos: ['hojas', 'lianas', 'musgo', 'hierbas'], particulas: [['hoja', 0.6, '#9ad65a'], ['humo', 0.4, '#f0c870']] },
  'mexica-pacto': { nombre: 'Mictlán', oscuro: '#2c2928', medio: '#47423f', claro: '#857d74', acento: '#ff6a2a', halo: '#ff9a50', velo: '90,70,60', cubre: 0.88, motivos: ['ceniza', 'grietas-brasa', 'huesos', 'obsidiana'], particulas: [['brasa', 0.55, '#ff7a30'], ['ceniza', 0.45, '#b0a89c']] },
  'japon-saber': { nombre: 'Karakuri', oscuro: '#47291a', medio: '#6c3f24', claro: '#b27a48', acento: '#5aa6e0', halo: '#9cd2ff', velo: '110,170,230', cubre: 0.85, motivos: ['tablones', 'engranajes', 'remaches', 'vetas'], particulas: [['engranaje', 0.45, '#8fb4d8'], ['chispa', 0.55, '#8fd0ff']] },
  'japon-misterio': { nombre: 'Onmyōdō', oscuro: '#161f33', medio: '#2a4252', claro: '#78a8a0', acento: '#c79bff', halo: '#dcc0ff', velo: '170,130,230', cubre: 0.9, motivos: ['musgo', 'farolillos', 'niebla', 'hierbas'], particulas: [['luz', 0.45, '#d4b0ff'], ['petalo', 0.55, '#f6c8e0']] },
  'japon-pacto': { nombre: 'Oni', oscuro: '#3d1b18', medio: '#5e2923', claro: '#9a3d33', acento: '#ff4a3a', halo: '#ff7a5a', velo: '200,50,40', cubre: 0.87, motivos: ['ceniza', 'grietas-brasa', 'remaches', 'roca'], particulas: [['brasa', 0.6, '#ff5030'], ['ceniza', 0.4, '#a89a96']] },
  'nordicos-saber': { nombre: 'Fragua', oscuro: '#2c2f35', medio: '#454951', claro: '#7d828c', acento: '#ff8a30', halo: '#ffb060', velo: '255,130,50', cubre: 0.88, motivos: ['planchas', 'grietas-brasa', 'remaches', 'ceniza'], particulas: [['brasa', 0.6, '#ff8a30'], ['humo', 0.4, '#8a8d94']] },
  'nordicos-misterio': { nombre: 'Völvas', oscuro: '#0e2a38', medio: '#1c4c5c', claro: '#66d2cc', acento: '#6dffd0', halo: '#9affe0', velo: '90,230,200', cubre: 0.92, motivos: ['runas', 'hielo', 'aurora', 'vetas'], particulas: [['runa', 0.5, '#7dffd8'], ['luz', 0.5, '#b8a8ff']] },
  'nordicos-pacto': { nombre: 'Invierno', oscuro: '#9ab2ca', medio: '#cddceb', claro: '#f8fcff', acento: '#7fc4ff', halo: '#d8eeff', velo: '190,220,255', cubre: 0.95, motivos: ['nieve', 'cristales', 'hielo', 'vetas'], particulas: [['copo', 0.85, '#ffffff'], ['luz', 0.15, '#bfe4ff']] },
  'roma-saber': { nombre: 'Acueducto', oscuro: '#8c8676', medio: '#b5af9d', claro: '#e8e2d0', acento: '#c9964a', halo: '#ffe0a0', velo: '230,200,140', cubre: 0.86, motivos: ['losas', 'vetas', 'remaches', 'engranajes'], particulas: [['vapor', 0.55, '#f2f2ee'], ['engranaje', 0.45, '#c9964a']] },
  'roma-misterio': { nombre: 'Circe', oscuro: '#123f3c', medio: '#237a68', claro: '#86e6b8', acento: '#ffe08a', halo: '#fff0b0', velo: '255,224,130', cubre: 0.9, motivos: ['hojas', 'hierbas', 'luz', 'musgo'], particulas: [['luz', 0.55, '#ffe58a'], ['hoja', 0.45, '#a8da6a']] },
  'roma-pacto': { nombre: 'Volcán', oscuro: '#231c1a', medio: '#3a2d29', claro: '#62493e', acento: '#ff6a1a', halo: '#ff9440', velo: '255,100,30', cubre: 0.9, motivos: ['roca', 'grietas-lava', 'brasas', 'ceniza'], particulas: [['brasa', 0.65, '#ff7a20'], ['ceniza', 0.35, '#9a8a80']] },
};
export const FORMAS = Object.keys(PALETAS);
export const paletaDe = (forma) => PALETAS[forma] ?? null;
// La forma que se ve en el suelo del bando (o null si aún es la civilización común o no hay paleta).
export const formaVisible = (estado, bando) => { const f = estado ? formaDe(estado, bando) : null; return f && PALETAS[f] ? f : null; };

// ---------------------------------------------------------------------------------------------------------------------------------------------
// Territorio: de dónde sale la onda y hasta dónde llega el suelo nuevo. Todo sale de los edificios del bando (nada que guardar).
// ---------------------------------------------------------------------------------------------------------------------------------------------
export const RADIO_INTERIOR = 4.6, RADIO_EXTERIOR = 9.6; // casillas: dentro del interior el suelo cubre del todo; hasta el exterior se desvanece
export const edificiosDelBando = (estado, bando) => (estado?.edificios ?? []).filter((e) => e.bando === bando && !e.recuerdo);
export function centroDeOnda(estado, bando) {
  const lista = edificiosDelBando(estado, bando);
  const p = lista.find((e) => e.tipo === 'principal') ?? lista[0];
  return p ? { fila: p.fila + 0.5, columna: p.columna + 0.5 } : { fila: (estado?.mapa?.length ?? 60) / 2, columna: (estado?.mapa?.[0]?.length ?? 32) / 2 };
}
// Radio al que debe llegar la onda para cubrir todo el territorio (con un mínimo para que se note aunque la ciudad sea pequeña).
export function radioMaximoDeOnda(estado, bando) {
  const c = centroDeOnda(estado, bando);
  let d = 0; for (const e of edificiosDelBando(estado, bando)) d = Math.max(d, Math.hypot(e.fila + 0.5 - c.fila, e.columna + 0.5 - c.columna));
  return Math.min(48, Math.max(14, d + RADIO_EXTERIOR));
}
// Clave barata del territorio (cambia al construir, derribar o mover edificios del bando): sirve para rehacer el suelo solo cuando hace falta.
export function claveDeTerritorio(estado, bando) {
  let h = 17, n = 0;
  for (const e of estado?.edificios ?? []) if (e.bando === bando && !e.recuerdo) { h = (Math.imul(h, 31) + e.fila * 64 + e.columna + 1) | 0; n += 1; }
  return `${bando}:${n}:${h}`;
}

// ---------------------------------------------------------------------------------------------------------------------------------------------
// Tiempos de la animación (t = 0..1 sobre la duración total).
// ---------------------------------------------------------------------------------------------------------------------------------------------
export const T_ONDA_0 = 0.06, T_ONDA_1 = 0.66;
const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const suavizar = (x) => { const k = lim(x); return k * k * (3 - 2 * k); };
// Radio de la onda en casillas: arranca rápido y frena al llegar al borde.
export function radioDeOnda(t, rMax, reducido = false) {
  const k = lim((t - T_ONDA_0) / (reducido ? 0.5 : T_ONDA_1 - T_ONDA_0));
  return rMax * (1 - Math.pow(1 - k, 2.2));
}
// Destello blanco de color del halo: sube casi de golpe al soltarse la onda y se apaga.
export function intensidadDeDestello(t, reducido = false) {
  const a = T_ONDA_0 - 0.03; if (t < a) return 0;
  const k = (t - a) / (reducido ? 0.25 : 0.2);
  return (k < 0.12 ? k / 0.12 : Math.exp(-(k - 0.12) * 3.2)) * (reducido ? 0.35 : 0.8);
}
// Tinte de pantalla: se oscurece un poco al empezar (anticipación), se llena del color del culto con la onda y se disuelve hacia el final.
export function intensidadDeVelo(t) {
  if (t < 0.05) return suavizar(t / 0.05) * 0.5;
  if (t < 0.55) return 0.5 + 0.5 * suavizar((t - 0.05) / 0.2);
  return 1 - suavizar((t - 0.55) / 0.4);
}
// Temblor de cámara (píxeles) en el instante t; 0 con «reducir movimiento». Pequeño: amplitud máxima ~ 3 px.
export function temblor(t, zoom = 44, reducido = false) {
  if (reducido || t < T_ONDA_0 - 0.02 || t > 0.62) return { x: 0, y: 0 };
  const k = lim((t - T_ONDA_0 + 0.02) / 0.58), amp = Math.pow(1 - k, 1.6) * 3 * Math.min(1.5, zoom / 44);
  return { x: Math.sin(t * 190) * amp, y: Math.cos(t * 233 + 1) * amp * 0.8 };
}
// Cuánto del edificio/soldado a distancia d del centro ya ha cambiado (0 = aún antiguo, 1 = ya nuevo): se funde mientras pasa la onda.
export const avanceDeCambio = (d, radio, ancho = 2.6) => suavizar((radio - d) / ancho + 0.0001);

// ---------------------------------------------------------------------------------------------------------------------------------------------
// Partículas: lista fija (siempre las mismas para el mismo culto), con su momento de nacer, su vida y su recorrido. Sin navegador.
// ---------------------------------------------------------------------------------------------------------------------------------------------
export function hash1(a, b = 0, c = 0) { let h = (Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663) ^ Math.imul(c | 0, 83492791)); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function crearParticulas(forma, n = 64, rMax = 20) {
  const p = PALETAS[forma]; if (!p) return [];
  const semilla = FORMAS.indexOf(forma) + 1, total = p.particulas.reduce((s, x) => s + x[1], 0), res = [];
  for (let i = 0; i < n; i += 1) {
    let a = hash1(i, semilla, 5) * total, tipo = p.particulas[0];
    for (const x of p.particulas) { a -= x[1]; if (a <= 0) { tipo = x; break; } }
    const ang = hash1(i, semilla, 1) * Math.PI * 2, dist = Math.sqrt(hash1(i, semilla, 2)) * rMax;
    res.push({ clase: tipo[0], color: tipo[2], ang, dist, nace: T_ONDA_0 + hash1(i, semilla, 3) * 0.5, vida: 0.2 + hash1(i, semilla, 4) * 0.2, sube: 1.6 + hash1(i, semilla, 6) * 2.4, fase: hash1(i, semilla, 7) * 6.28, tam: 0.5 + hash1(i, semilla, 8) * 0.8, giro: (hash1(i, semilla, 9) - 0.5) * 6 });
  }
  return res;
}
// Dónde está una partícula en el instante t y cuánto se ve (alfa 0..1): null si aún no ha nacido o ya se apagó. `centro` en casillas.
export function estadoDeParticula(q, t, centro, radio) {
  const k = (t - q.nace) / q.vida;
  if (k < 0 || k > 1) return null;
  const x = centro.columna + Math.cos(q.ang) * q.dist, y = centro.fila + Math.sin(q.ang) * q.dist;
  if (Math.hypot(x - centro.columna, y - centro.fila) > radio + 0.5) return null; // solo nacen donde la onda ya ha pasado
  const alfa = Math.min(1, k * 6) * (1 - k * k);
  return { c: x + Math.sin(q.fase + k * 5) * 0.35, f: y - k * q.sube, alfa, k };
}

// Síntesis de los efectos de sonido: cada uno es una tabla de muestras (Float32Array) calculada una sola vez por código, sin archivos ni Web Audio.
// Para quién: quien mantiene el juego. Módulo: Conquista · ciudad (sonido). Lo que se hace aquí: tonos con armónicos, campanas, ruido filtrado y un eco corto cocido en la propia muestra.
// El navegador las convierte en AudioBuffer una vez (sonido.js) y las reutiliza; en pruebas se puede mirar el resultado sin audio.

export const FRECUENCIA = 22050; // ligero: 22 kHz sobra para sonidos suaves
const SR = FRECUENCIA, TAU = Math.PI * 2;
const hacer = (seg) => new Float32Array(Math.ceil(seg * SR));
const azar = (semilla) => { let a = semilla >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const env = (t, a, d) => (t < a ? t / a : 1) * Math.exp(-(t - Math.min(t, a)) / d); // subida corta y caída suave (sin clics)
function pon(buf, t0, dur, fn, g = 1) {
  const i0 = Math.floor(t0 * SR), n = Math.min(Math.floor(dur * SR), buf.length - i0);
  for (let i = 0; i < n; i += 1) buf[i0 + i] += g * fn(i / SR);
}
// Una nota con armónicos: arm = amplitud de cada armónico; glis = frecuencia final (deslizamiento).
function nota(buf, t0, f, { dur = 0.3, a = 0.01, d = 0.1, arm = [1], g = 0.5, glis = f, vib = 0 } = {}) {
  pon(buf, t0, dur, (t) => {
    const fi = f + (glis - f) * (t / dur) + (vib ? Math.sin(TAU * 5.5 * t) * vib : 0);
    let s = 0; for (let k = 0; k < arm.length; k += 1) s += arm[k] * Math.sin(TAU * fi * (k + 1) * t);
    return s * env(t, a, d) * Math.min(1, (dur - t) / 0.02); // y se apaga al final
  }, g);
}
// Campana: parciales no armónicos que se apagan antes cuanto más agudos.
function campana(buf, t0, f, g = 0.4, d = 0.5) {
  const P = [[1, 1, 1], [2.76, 0.45, 0.55], [5.4, 0.22, 0.3], [8.93, 0.1, 0.18]];
  for (const [r, a, k] of P) nota(buf, t0, f * r, { dur: d * 3, a: 0.002, d: d * k, arm: [1], g: g * a });
}
// Ruido filtrado: modo 'bp' (banda) o 'lp' (graves). El filtro es un SVF de un polo doble; fc puede deslizar de f a f2.
function ruido(buf, t0, dur, { f = 1000, f2 = f, q = 1.5, a = 0.003, d = 0.05, g = 1, semilla = 1, modo = 'bp' } = {}) {
  const r = azar(semilla); let lo = 0, bp = 0;
  pon(buf, t0, dur, (t) => {
    const fc = Math.min(f + (f2 - f) * (t / dur), SR / 8), k = 2 * Math.sin(Math.PI * fc / SR);
    const hi = (r() * 2 - 1) - lo - bp / q; bp += k * hi; lo += k * bp;
    return (modo === 'lp' ? lo : bp) * env(t, a, d) * Math.min(1, (dur - t) / 0.02);
  }, g);
}
// Eco corto: copias retrasadas y apagadas (sustituye a una reverb; no cuesta nada en tiempo real).
function eco(buf, taps) {
  const copia = buf.slice();
  for (const [ms, g] of taps) { const n = Math.floor(ms * SR / 1000); for (let i = n; i < buf.length; i += 1) buf[i] += copia[i - n] * g; }
}
// Suaviza el filo de la muestra y la normaliza a un pico de 0.85: así el volumen lo decide solo el catálogo.
function cerrar(buf, pico = 0.85) {
  let m = 0; for (let i = 0; i < buf.length; i += 1) m = Math.max(m, Math.abs(buf[i]));
  const k = m > 0 ? pico / m : 1, fin = Math.min(buf.length, Math.floor(0.012 * SR));
  for (let i = 0; i < buf.length; i += 1) { let v = buf[i] * k; if (i < 64) v *= i / 64; const resta = buf.length - 1 - i; if (resta < fin) v *= resta / fin; buf[i] = v; }
  return buf;
}
const SUAVE = [1, 0.35, 0.12], CALIDO = [1, 0.5, 0.25, 0.1];

const RECETAS = {
  clic: () => { const b = hacer(0.08); nota(b, 0, 1000, { dur: 0.07, a: 0.002, d: 0.014, arm: [1, 0.25] }); ruido(b, 0, 0.03, { f: 3500, d: 0.005, g: 0.12, semilla: 2 }); return b; },
  seleccionar: () => { const b = hacer(0.14); nota(b, 0, 520, { dur: 0.12, a: 0.004, d: 0.03, arm: SUAVE, g: 0.5 }); nota(b, 0.045, 780, { dur: 0.09, a: 0.004, d: 0.03, arm: SUAVE, g: 0.4 }); return b; },
  orden: () => { const b = hacer(0.12); nota(b, 0, 330, { dur: 0.1, a: 0.005, d: 0.03, arm: SUAVE, glis: 440 }); return b; },
  obra: () => { // tres martillazos sobre madera, cada uno un poco distinto
    const b = hacer(0.55);
    [[0, 150, 1], [0.17, 140, 0.8], [0.34, 160, 0.9]].forEach(([t, f, g], i) => {
      nota(b, t, f, { dur: 0.12, a: 0.002, d: 0.03, arm: [1, 0.4], g: 0.7 * g, glis: f * 0.8 }); ruido(b, t, 0.08, { f: 900 + i * 150, q: 2, d: 0.015, g: 0.9 * g, semilla: 10 + i });
    });
    return b;
  },
  obraLista: () => { const b = hacer(0.9); [523, 659, 784].forEach((f, i) => campana(b, i * 0.1, f, 0.45, 0.28)); eco(b, [[110, 0.25]]); return b; },
  hacha: () => { const b = hacer(0.3); nota(b, 0, 130, { dur: 0.15, a: 0.002, d: 0.04, arm: [1, 0.5], g: 0.8, glis: 95 }); ruido(b, 0, 0.1, { f: 1500, q: 1.2, d: 0.02, g: 0.9, semilla: 21 }); ruido(b, 0.09, 0.18, { f: 700, f2: 400, d: 0.05, g: 0.3, semilla: 22 }); return b; },
  picar: () => { const b = hacer(0.25); ruido(b, 0, 0.04, { f: 3200, q: 3, d: 0.008, g: 1, semilla: 31 }); nota(b, 0, 1900, { dur: 0.2, a: 0.001, d: 0.035, g: 0.3 }); nota(b, 0, 2630, { dur: 0.15, a: 0.001, d: 0.025, g: 0.15 }); nota(b, 0, 180, { dur: 0.08, a: 0.002, d: 0.02, g: 0.5 }); return b; },
  cosecha: () => { const b = hacer(0.35); ruido(b, 0, 0.3, { f: 2500, f2: 5000, q: 1, a: 0.08, d: 0.1, g: 0.6, semilla: 41 }); nota(b, 0.1, 660, { dur: 0.22, a: 0.01, d: 0.07, arm: SUAVE, g: 0.35 }); return b; },
  mina: () => { const b = hacer(0.35); [1, 1.52, 2.1, 3.3].forEach((r, i) => nota(b, 0, 1150 * r, { dur: 0.3, a: 0.001, d: 0.06 / (1 + i * 0.5), g: 0.45 / (1 + i * 0.4) })); nota(b, 0, 120, { dur: 0.1, a: 0.002, d: 0.03, g: 0.5 }); return b; },
  lista: () => { const b = hacer(1); campana(b, 0, 880, 0.5, 0.45); campana(b, 0.13, 1320, 0.35, 0.4); eco(b, [[130, 0.22], [260, 0.1]]); return b; },
  espada: () => { const b = hacer(0.3); ruido(b, 0, 0.14, { f: 2500, f2: 6000, q: 1.2, a: 0.01, d: 0.05, g: 0.7, semilla: 51 }); [1480, 2210, 3300].forEach((f, i) => nota(b, 0.05, f, { dur: 0.22, a: 0.001, d: 0.06 / (1 + i * 0.6), g: 0.25 / (1 + i) })); return b; },
  flecha: () => { const b = hacer(0.35); ruido(b, 0, 0.2, { f: 5000, f2: 1200, q: 1.5, a: 0.015, d: 0.08, g: 0.8, semilla: 61 }); nota(b, 0.17, 200, { dur: 0.1, a: 0.002, d: 0.03, g: 0.4 }); return b; },
  impacto: () => { const b = hacer(0.25); nota(b, 0, 115, { dur: 0.2, a: 0.002, d: 0.05, arm: [1, 0.4], g: 0.9, glis: 70 }); ruido(b, 0, 0.1, { f: 600, modo: 'lp', d: 0.03, g: 0.8, semilla: 71 }); return b; },
  destruido: () => { const b = hacer(1); ruido(b, 0, 0.9, { f: 500, f2: 200, modo: 'lp', a: 0.01, d: 0.25, g: 1, semilla: 81 }); nota(b, 0, 80, { dur: 0.6, a: 0.005, d: 0.18, arm: [1, 0.5], g: 0.7, glis: 45 }); ruido(b, 0.1, 0.4, { f: 1800, q: 0.8, d: 0.1, g: 0.25, semilla: 82 }); return b; },
  edad: () => { // fanfarria corta: do - mi - sol - do agudo, con un acorde final y un eco amplio
    const b = hacer(1.9); [[0, 262], [0.22, 330], [0.44, 392], [0.7, 523]].forEach(([t, f], i) => nota(b, t, f, { dur: i === 3 ? 1.0 : 0.3, a: 0.03, d: i === 3 ? 0.6 : 0.16, arm: CALIDO, g: 0.5, vib: i === 3 ? 2 : 0 }));
    [392, 523, 659].forEach((f) => nota(b, 0.7, f, { dur: 1.0, a: 0.04, d: 0.5, arm: SUAVE, g: 0.22 })); eco(b, [[160, 0.3], [330, 0.16]]); return b;
  },
  aviso: () => { const b = hacer(0.8); nota(b, 0, 392, { dur: 0.3, a: 0.03, d: 0.2, arm: CALIDO, g: 0.6 }); nota(b, 0.28, 294, { dur: 0.45, a: 0.03, d: 0.25, arm: CALIDO, g: 0.6 }); eco(b, [[120, 0.2]]); return b; },
  error: () => { const b = hacer(0.28); nota(b, 0, 170, { dur: 0.22, a: 0.006, d: 0.07, arm: [1, 0.5, 0.2], g: 0.7, glis: 115 }); return b; },
  insuficiente: () => { const b = hacer(0.35); nota(b, 0, 260, { dur: 0.1, a: 0.004, d: 0.035, arm: SUAVE, g: 0.6, glis: 230 }); nota(b, 0.13, 220, { dur: 0.14, a: 0.004, d: 0.05, arm: SUAVE, g: 0.6, glis: 180 }); return b; },
  ritual: () => { const b = hacer(2.2); nota(b, 0, 110, { dur: 2.0, a: 0.5, d: 1.2, arm: SUAVE, g: 0.6 }); nota(b, 0, 165, { dur: 2.0, a: 0.7, d: 1.0, arm: [1, 0.2], g: 0.35 }); campana(b, 0.9, 440, 0.3, 0.6); ruido(b, 0.2, 1.6, { f: 300, f2: 900, q: 2, a: 0.7, d: 0.6, g: 0.15, semilla: 91 }); eco(b, [[200, 0.25]]); return b; },
  ritualCancelado: () => { const b = hacer(0.8); [[0, 440], [0.16, 370], [0.32, 294]].forEach(([t, f]) => nota(b, t, f, { dur: 0.3, a: 0.01, d: 0.12, arm: SUAVE, g: 0.4 })); eco(b, [[130, 0.2]]); return b; },
  transformacion: () => { // el más grande: un zumbido grave que crece, un arpegio de campanas ascendente, un destello de ruido y un acorde final con eco largo
    const b = hacer(3.2);
    nota(b, 0, 98, { dur: 2.2, a: 0.9, d: 1.2, arm: CALIDO, g: 0.55 }); nota(b, 0, 147, { dur: 2.2, a: 1.1, d: 1.0, arm: SUAVE, g: 0.3 });
    ruido(b, 0.8, 1.4, { f: 1200, f2: 6000, q: 1.2, a: 0.9, d: 0.35, g: 0.18, semilla: 101 });
    [262, 330, 392, 523, 659, 784].forEach((f, i) => campana(b, 0.5 + i * 0.17, f, 0.3, 0.45));
    [262, 392, 523, 659].forEach((f) => nota(b, 1.6, f, { dur: 1.4, a: 0.06, d: 0.7, arm: CALIDO, g: 0.2 }));
    campana(b, 1.6, 1046, 0.35, 0.9); eco(b, [[180, 0.32], [370, 0.2], [600, 0.1]]); return b;
  },
  onda: () => { // la onda de la transformación: un grave que crece y sube, un soplo que barre de oscuro a brillante y un centelleo suave al final (discreta, sin melodía)
    const b = hacer(3.3);
    nota(b, 0, 55, { dur: 2.8, a: 1.1, d: 1.3, arm: SUAVE, g: 0.6, glis: 82 }); nota(b, 0.1, 110, { dur: 2.6, a: 1.2, d: 1.1, arm: [1, 0.15], g: 0.22, glis: 165 });
    ruido(b, 0.15, 2.4, { f: 180, f2: 4200, q: 1.1, a: 1.1, d: 0.7, g: 0.3, semilla: 111 });
    [1320, 1760, 2349].forEach((f, i) => campana(b, 1.5 + i * 0.22, f, 0.1, 0.35)); eco(b, [[170, 0.28], [340, 0.14]]); return b;
  },
};

// Lista de nombres y generador. Siempre devuelve una tabla de muestras (o null si el nombre no existe). Es determinista: dos llamadas dan lo mismo.
export const SONIDOS_SINTETICOS = Object.keys(RECETAS);
export function generarMuestras(nombre) {
  const r = RECETAS[nombre];
  return r ? cerrar(r()) : null;
}

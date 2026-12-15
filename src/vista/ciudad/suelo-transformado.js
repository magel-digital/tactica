// El suelo de la civilización transformada: una capa semitransparente que tiñe y decora el terreno de tu territorio según el culto (cobre y vapor, selva viva, ceniza y huesos, nieve…).
// Para quién: quien juega (solo aspecto; no cambia reglas ni guardado). Módulo: Conquista · ciudad (pantalla, con lienzos).
// Cómo: la decoración de cada culto se pinta UNA vez en un lienzo del mapa entero (RES píxeles por casilla) y se guarda; el borde (que se desvanece, nunca cuadrado) se saca de los edificios
// del bando y se recompone solo cuando cambian. mapa-vista.js dibuja el resultado en una sola llamada por cuadro, recortada a lo que se ve. Las paletas están en transformacion-visual-puro.js.
import { FILAS, COLUMNAS } from '../../conquista/ciudad/index.js';
import { PALETAS, FORMAS, RADIO_INTERIOR, RADIO_EXTERIOR, edificiosDelBando, hash1 } from './transformacion-visual-puro.js';

export const RES = 20;       // píxeles por casilla del lienzo del suelo nuevo (se estira al zoom del mapa: es una capa suave, no de detalle fino)
const MASC = 4;              // píxeles por casilla de la máscara del borde

const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

// Azar repetible por culto: el mismo suelo cada vez que se abre la misma partida.
function azarDe(forma) { let a = (FORMAS.indexOf(forma) + 1) * 2654435761 >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- motivos: cada uno pinta sobre el lienzo entero (g, p = paleta, r = azar, W×H en píxeles, n = casillas)
const U = RES;
function blot(g, x, y, rad, col, a) { const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, rgba(col, a)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
function grieta(g, r, x, y, largo, col, ancho, glow, desvio = 0.9) {
  let ang = r() * 6.28; const pts = [[x, y]];
  for (let i = 0; i < largo; i += 1) { ang += (r() - 0.5) * desvio * 2; x += Math.cos(ang) * U * (0.3 + r() * 0.35); y += Math.sin(ang) * U * (0.3 + r() * 0.35); pts.push([x, y]); }
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [w, a] of glow ? [[ancho * 3.2, 0.2], [ancho, 0.95]] : [[ancho, 0.7]]) { g.strokeStyle = rgba(col, a); g.lineWidth = w; g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.stroke(); }
}
function engranaje(g, x, y, rad, col, a, dientes = 8) {
  const camino = () => { g.beginPath(); for (let i = 0; i < dientes * 4; i += 1) { const ang = i * Math.PI / (dientes * 2), rr = (i % 4 === 0 || i % 4 === 1) ? rad : rad * 0.8; const px = x + Math.cos(ang) * rr, py = y + Math.sin(ang) * rr; if (i) g.lineTo(px, py); else g.moveTo(px, py); } g.closePath(); };
  g.lineJoin = 'round'; camino(); g.fillStyle = 'rgba(0,0,0,0.16)'; g.fill(); // la sombra del diente y un dibujo de dos trazos: oscuro debajo, del color del metal encima
  g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = Math.max(2.4, rad * 0.2); g.stroke();
  g.strokeStyle = rgba(col, a); g.lineWidth = Math.max(1.4, rad * 0.1); g.stroke();
  g.beginPath(); g.arc(x, y, rad * 0.34, 0, 6.28); g.stroke(); g.beginPath(); g.arc(x, y, rad * 0.1, 0, 6.28); g.fillStyle = rgba(col, a); g.fill();
  for (let k = 0; k < 3; k += 1) { const ang = k * 2.094; g.beginPath(); g.moveTo(x + Math.cos(ang) * rad * 0.34, y + Math.sin(ang) * rad * 0.34); g.lineTo(x + Math.cos(ang) * rad * 0.78, y + Math.sin(ang) * rad * 0.78); g.stroke(); }
}
const MOTIVO = {
  planchas(g, p, r, W, H) { // placas de metal atornilladas: rejilla de 2×1,5 casillas con juntas y brillo en el borde
    g.lineWidth = 1.2; for (let y = 0; y < H; y += U * 1.5) for (let x = (Math.floor(y / (U * 1.5)) % 2) * U; x < W; x += U * 2) {
      g.strokeStyle = 'rgba(0,0,0,0.30)'; g.strokeRect(x + 0.5, y + 0.5, U * 2, U * 1.5); g.strokeStyle = rgba(p.claro, 0.16); g.strokeRect(x + 2.5, y + 2.5, U * 2 - 4, U * 1.5 - 4);
    }
  },
  remaches(g, p, r, W, H, n) { for (let i = 0; i < n * 3; i += 1) { const x = r() * W, y = r() * H; g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(x + 0.7, y + 0.7, 1.7, 0, 6.28); g.fill(); g.fillStyle = rgba(p.claro, 0.55); g.beginPath(); g.arc(x, y, 1.4, 0, 6.28); g.fill(); } },
  engranajes(g, p, r, W, H, n) { for (let i = 0; i < n / 14; i += 1) engranaje(g, r() * W, r() * H, U * (0.4 + r() * 0.85), r() < 0.55 ? p.acento : p.claro, 0.6 + r() * 0.25, 6 + Math.floor(r() * 4)); },
  hojas(g, p, r, W, H, n) { for (let i = 0; i < n * 1.4; i += 1) { const x = r() * W, y = r() * H, a = r() * 6.28; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = rgba(r() < 0.25 ? p.acento : r() < 0.5 ? p.claro : p.medio, 0.34 + r() * 0.3); g.beginPath(); g.ellipse(0, 0, U * (0.18 + r() * 0.22), U * (0.07 + r() * 0.07), 0, 0, 6.28); g.fill(); g.restore(); } },
  lianas(g, p, r, W, H, n) { for (let i = 0; i < n / 14; i += 1) { let x = r() * W, y = r() * H, a = r() * 6.28; g.strokeStyle = rgba(p.claro, 0.38); g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k += 1) { a += (r() - 0.5) * 1.1; x += Math.cos(a) * U * 0.5; y += Math.sin(a) * U * 0.5; g.lineTo(x, y); } g.stroke(); } },
  musgo(g, p, r, W, H, n) { for (let i = 0; i < n / 5; i += 1) { const x = r() * W, y = r() * H; for (let k = 0; k < 9; k += 1) { g.fillStyle = rgba(r() < 0.5 ? p.claro : p.medio, 0.34); g.beginPath(); g.arc(x + (r() - 0.5) * U * 1.1, y + (r() - 0.5) * U * 0.8, U * (0.1 + r() * 0.14), 0, 6.28); g.fill(); } } },
  'grietas-brasa'(g, p, r, W, H, n) { for (let i = 0; i < n / 11; i += 1) grieta(g, r, r() * W, r() * H, 4 + Math.floor(r() * 6), p.acento, 1.3, true); },
  'grietas-lava'(g, p, r, W, H, n) { for (let i = 0; i < n / 8; i += 1) grieta(g, r, r() * W, r() * H, 6 + Math.floor(r() * 9), r() < 0.3 ? '#ffd060' : p.acento, 1.7, true, 0.7); },
  huesos(g, p, r, W, H, n) { for (let i = 0; i < n / 13; i += 1) { const x = r() * W, y = r() * H, a = r() * 6.28, L = U * (0.28 + r() * 0.2); g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(-L, 0.8); g.lineTo(L, 0.8); g.stroke(); g.strokeStyle = 'rgba(224,216,196,0.78)'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-L, 0); g.lineTo(L, 0); g.stroke(); g.fillStyle = 'rgba(224,216,196,0.8)'; for (const s of [-1, 1]) for (const d of [-1.6, 1.6]) { g.beginPath(); g.arc(s * L, d, 1.9, 0, 6.28); g.fill(); } g.restore(); } },
  obsidiana(g, p, r, W, H, n) { for (let i = 0; i < n / 15; i += 1) { const x = r() * W, y = r() * H, s = U * (0.22 + r() * 0.3), a = r() * 6.28; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(16,14,24,0.82)'; g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.55, s * 0.6); g.lineTo(-s * 0.5, s * 0.5); g.closePath(); g.fill(); g.strokeStyle = 'rgba(150,130,220,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.55, s * 0.6); g.stroke(); g.restore(); } },
  tablones(g, p, r, W, H) { for (let x = 0; x < W; x += U * 0.55) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.13)' : rgba(p.claro, 0.07); g.fillRect(x, 0, U * 0.55, H); g.fillStyle = 'rgba(0,0,0,0.30)'; g.fillRect(x, 0, 1, H); } for (let i = 0; i < W / 3; i += 1) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(Math.floor(r() * W / (U * 0.55)) * U * 0.55, r() * H, 1, U * (0.8 + r() * 1.4)); } g.fillStyle = rgba(p.acento, 0.07); g.fillRect(0, 0, W, H); }, // maderas con vetas verticales y un brillo de laca azulada
  farolillos(g, p, r, W, H, n) { for (let i = 0; i < n / 26; i += 1) { const x = r() * W, y = r() * H; blot(g, x, y, U * 1.05, '#ffc870', 0.5); g.fillStyle = 'rgba(255,214,140,0.9)'; g.beginPath(); g.ellipse(x, y, 2.6, 3.4, 0, 0, 6.28); g.fill(); g.strokeStyle = 'rgba(70,30,20,0.6)'; g.lineWidth = 1; g.stroke(); } },
  niebla(g, p, r, W, H, n) { for (let i = 0; i < n / 8; i += 1) blot(g, r() * W, r() * H, U * (1.4 + r() * 1.8), p.acento, 0.3); },
  runas(g, p, r, W, H, n) { for (let i = 0; i < n / 26; i += 1) { const x = r() * W, y = r() * H, s = U * (0.28 + r() * 0.2); blot(g, x, y, s * 2, p.acento, 0.2); g.save(); g.translate(x, y); g.rotate((r() - 0.5) * 0.5); g.lineCap = 'round'; for (const [w, a] of [[3.6, 0.22], [1.4, 0.95]]) { g.strokeStyle = rgba(p.acento, a); g.lineWidth = w; g.beginPath(); g.moveTo(0, -s); g.lineTo(0, s); const k = Math.floor(r() * 3); if (k === 0) { g.moveTo(0, -s); g.lineTo(s * 0.7, -s * 0.2); g.moveTo(0, 0); g.lineTo(s * 0.7, s * 0.5); } else if (k === 1) { g.moveTo(-s * 0.6, -s * 0.5); g.lineTo(0, 0); g.lineTo(s * 0.6, -s * 0.5); } else { g.moveTo(-s * 0.6, s * 0.6); g.lineTo(0, -s * 0.1); g.lineTo(s * 0.6, s * 0.6); } g.stroke(); } g.restore(); } },
  hielo(g, p, r, W, H, n) { for (let i = 0; i < n / 10; i += 1) { const x = r() * W, y = r() * H, a = r() * 6.28, s = U * (0.4 + r() * 0.8); g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = rgba(p.claro, 0.2 + r() * 0.12); g.beginPath(); g.moveTo(-s, 0); g.lineTo(-s * 0.2, -s * 0.35); g.lineTo(s, -s * 0.1); g.lineTo(s * 0.3, s * 0.4); g.closePath(); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 1; g.stroke(); g.restore(); } },
  aurora(g, p, r, W, H) { for (let i = 0; i < 5; i += 1) { const x0 = r() * W, y0 = r() * H; const gr = g.createLinearGradient(x0, y0, x0 + U * 14, y0 + U * 7); gr.addColorStop(0, rgba(p.acento, 0)); gr.addColorStop(0.5, rgba(i % 2 ? '#a090ff' : p.acento, 0.13)); gr.addColorStop(1, rgba(p.acento, 0)); g.fillStyle = gr; g.fillRect(x0 - U * 4, y0 - U * 4, U * 22, U * 14); } },
  nieve(g, p, r, W, H, n) { for (let i = 0; i < n / 4; i += 1) blot(g, r() * W, r() * H, U * (0.8 + r() * 1.6), '#ffffff', 0.4); for (let i = 0; i < n * 3; i += 1) { g.fillStyle = `rgba(255,255,255,${0.4 + r() * 0.5})`; g.fillRect(r() * W, r() * H, 1.4, 1.4); } },
  cristales(g, p, r, W, H, n) { for (let i = 0; i < n / 18; i += 1) { const x = r() * W, y = r() * H, s = U * (0.16 + r() * 0.2); g.strokeStyle = rgba(r() < 0.5 ? p.acento : '#ffffff', 0.7); g.lineWidth = 1.2; g.beginPath(); for (let k = 0; k < 3; k += 1) { const a = k * Math.PI / 3; g.moveTo(x - Math.cos(a) * s, y - Math.sin(a) * s); g.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); } g.stroke(); } },
  losas(g, p, r, W, H) { let y = 0; while (y < H) { const h = U * (0.9 + r() * 0.5); let x = -r() * U; while (x < W) { const w = U * (1.2 + r() * 1.4); g.fillStyle = r() < 0.5 ? rgba(p.claro, 0.16) : 'rgba(0,0,0,0.07)'; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(70,60,45,0.34)'; g.lineWidth = 1.2; g.strokeRect(x + 0.5, y + 0.5, w, h); x += w; } y += h; } },
  vetas(g, p, r, W, H, n) { g.lineCap = 'round'; for (let i = 0; i < n / 7; i += 1) { let x = r() * W, y = r() * H, a = r() * 6.28; g.strokeStyle = r() < 0.7 ? 'rgba(255,255,255,0.22)' : 'rgba(40,40,50,0.2)'; g.lineWidth = 0.8 + r() * 0.8; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k += 1) { a += (r() - 0.5) * 1.2; x += Math.cos(a) * U * 0.45; y += Math.sin(a) * U * 0.45; g.lineTo(x, y); } g.stroke(); } },
  hierbas(g, p, r, W, H, n) { g.lineCap = 'round'; for (let i = 0; i < n / 2.2; i += 1) { const x = r() * W, y = r() * H; g.strokeStyle = rgba(r() < 0.5 ? p.claro : p.medio, 0.7); g.lineWidth = 1.2; for (let k = -1; k <= 1; k += 1) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + k * 2, y - 4, x + k * 4.2, y - 6.5 - r() * 2); g.stroke(); } if (r() < 0.18) { g.fillStyle = rgba(r() < 0.5 ? p.acento : '#f4f0e0', 0.9); g.beginPath(); g.arc(x, y - 7, 1.7, 0, 6.28); g.fill(); } } },
  luz(g, p, r, W, H, n) { for (let i = 0; i < n / 9; i += 1) blot(g, r() * W, r() * H, U * (0.9 + r() * 1.5), p.acento, 0.2); for (let i = 0; i < n * 1.2; i += 1) { g.fillStyle = rgba(p.acento, 0.5 + r() * 0.4); g.fillRect(r() * W, r() * H, 1.4, 1.4); } },
  roca(g, p, r, W, H, n) { for (let i = 0; i < n / 3; i += 1) { const x = r() * W, y = r() * H, s = U * (0.35 + r() * 0.7); g.fillStyle = r() < 0.5 ? rgba(p.claro, 0.2) : 'rgba(0,0,0,0.2)'; g.beginPath(); for (let k = 0; k < 6; k += 1) { const a = k * 1.047 + r() * 0.5, rr = s * (0.7 + r() * 0.4); const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr; if (k) g.lineTo(px, py); else g.moveTo(px, py); } g.closePath(); g.fill(); } },
  brasas(g, p, r, W, H, n) { for (let i = 0; i < n * 1.1; i += 1) { const x = r() * W, y = r() * H; blot(g, x, y, 4.5, p.acento, 0.45); g.fillStyle = rgba(r() < 0.3 ? '#ffe090' : p.acento, 0.95); g.fillRect(x - 0.8, y - 0.8, 1.7, 1.7); } },
  ceniza(g, p, r, W, H, n) { for (let i = 0; i < n / 3; i += 1) blot(g, r() * W, r() * H, U * (0.7 + r() * 1.4), r() < 0.5 ? '#bdb5aa' : '#1c1a19', 0.2); for (let i = 0; i < n * 2.4; i += 1) { g.fillStyle = r() < 0.5 ? 'rgba(200,192,182,0.4)' : 'rgba(0,0,0,0.35)'; g.fillRect(r() * W, r() * H, 1.5, 1.5); } },
};

// El lienzo entero de decoración de un culto (sin borde): una base semitransparente, manchas de tono, grano y los motivos propios.
const hechos = new Map(); // forma → lienzo (solo se guarda la última: cambiar de culto es raro)
export function lienzoDeDecoracion(forma) {
  if (hechos.has(forma)) return hechos.get(forma);
  const p = PALETAS[forma]; if (!p) return null;
  const W = COLUMNAS * RES, H = FILAS * RES, n = COLUMNAS * FILAS, c = lienzo(W, H), g = c.getContext('2d'), r = azarDe(forma);
  g.globalAlpha = p.cubre; g.fillStyle = p.medio; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
  for (let i = 0; i < n / 5; i += 1) blot(g, r() * W, r() * H, U * (1.2 + r() * 2.6), r() < 0.5 ? p.oscuro : p.claro, 0.28 + r() * 0.22); // manchas grandes de tono (nada de color plano)
  for (let i = 0; i < n * 5; i += 1) { g.fillStyle = r() < 0.5 ? rgba(p.oscuro, 0.3) : rgba(p.claro, 0.26); g.fillRect(r() * W, r() * H, 1 + r(), 1 + r()); } // grano fino
  for (const m of p.motivos) MOTIVO[m]?.(g, p, r, W, H, n);
  hechos.clear(); hechos.set(forma, c);
  return c;
}

// Máscara del borde: una mancha ovalada y suave alrededor de cada edificio (más ancha la del edificio principal), con un contorno un poco irregular por edificio. 1 = suelo nuevo, 0 = suelo de siempre.
function pintarMascara(m, estado, bando) {
  const g = m.getContext('2d'); g.clearRect(0, 0, m.width, m.height);
  for (const e of edificiosDelBando(estado, bando)) {
    const grande = e.tipo === 'principal', k = (grande ? 1.35 : e.tipo === 'empalizada' || e.tipo === 'puerta' ? 0.72 : 1) * (0.9 + hash1(e.fila, e.columna, 31) * 0.25);
    const x = (e.columna + 0.5) * MASC, y = (e.fila + 0.6) * MASC, ri = RADIO_INTERIOR * k * MASC, re = RADIO_EXTERIOR * k * MASC;
    const gr = g.createRadialGradient(x, y, ri, x, y, re); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(x - re, y - re, re * 2, re * 2);
  }
}

// Lienzo del territorio ya recortado: decoración × máscara, sin el agua. Se rehace solo cuando cambia el culto, los edificios o el mapa.
export function crearSueloTransformado() {
  let comp = null, mascara = null, clave = '';
  return {
    // Devuelve el lienzo listo (RES píxeles por casilla, mapa entero) o null si no hay paleta. `claveTerritorio` cambia al construir o derribar.
    obtener(estado, bando, forma, claveTerritorio, tirasAgua) {
      const k = `${forma}|${claveTerritorio}|${estado.mapa.length}`;
      if (comp && k === clave) return comp;
      const dec = lienzoDeDecoracion(forma); if (!dec) return null;
      const W = dec.width, H = dec.height;
      if (!comp || comp.width !== W || comp.height !== H) comp = lienzo(W, H);
      if (!mascara || mascara.width !== COLUMNAS * MASC) mascara = lienzo(COLUMNAS * MASC, FILAS * MASC);
      pintarMascara(mascara, estado, bando);
      const g = comp.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.drawImage(dec, 0, 0);
      g.globalCompositeOperation = 'destination-in'; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(mascara, 0, 0, W, H);
      g.globalCompositeOperation = 'destination-out'; for (const [f, c0, c1] of tirasAgua) g.fillRect(c0 * RES, f * RES, (c1 - c0) * RES, RES); // el agua queda como está
      g.globalCompositeOperation = 'source-over';
      clave = k;
      return comp;
    },
    soltar() { comp = null; mascara = null; clave = ''; hechos.clear(); },
  };
}

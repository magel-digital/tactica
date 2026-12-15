// La onda de la transformación: lo que se pinta ENCIMA del mapa durante 4-6 s al acabar el ritual de tu culto (anillo de luz que sale del edificio principal, destello, viñeta de color y
// partículas propias del culto que suben). El suelo nuevo, los edificios que se funden y el temblor los coloca mapa-vista.js con las funciones de aquí.
// Para quién: quien juega (solo aspecto). Módulo: Conquista · ciudad (pantalla). Cuesta poco por cuadro: unos pocos arcos, dos degradados y ~60 puntos; no repinta el suelo.
import {
  PALETAS, duracionDe, radioDeOnda, intensidadDeDestello, intensidadDeVelo, temblor, crearParticulas, estadoDeParticula, centroDeOnda, radioMaximoDeOnda,
  avanceDeCambio, T_ONDA_1,
} from './transformacion-visual-puro.js';

const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const suave = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

// Una animación nueva: de dónde sale, hasta dónde llega, cuándo empezó y qué partículas lleva.
export function nuevaOnda(estado, bando, forma, ahora, reducido = false) {
  if (!PALETAS[forma]) return null;
  const centro = centroDeOnda(estado, bando), rMax = radioMaximoDeOnda(estado, bando);
  return { forma, p: PALETAS[forma], centro, rMax, t0: ahora, dur: duracionDe(reducido), reducido, parts: reducido ? [] : crearParticulas(forma, 64, rMax * 0.9) };
}
export const progresoDe = (a, ahora, vel = 1) => (ahora - a.t0) * vel / a.dur;
export const radioActual = (a, t) => (t >= T_ONDA_1 + 0.02 ? Infinity : radioDeOnda(t, a.rMax, a.reducido)); // pasada la onda, todo lo cambiado se da por cambiado
// Cuánto ha cambiado lo que está en (fila, columna) (0 = aún antiguo … 1 = ya nuevo). Sin animación (a = null) todo está ya cambiado.
export function cambioEn(a, t, fila, columna) {
  if (!a) return 1;
  const R = radioActual(a, t); if (R === Infinity) return 1;
  return avanceDeCambio(Math.hypot(fila + 0.5 - a.centro.fila, columna + 0.5 - a.centro.columna), R);
}
// Cuánto brilla lo que la onda acaba de cruzar (0..1): para el saltito de los soldados al cambiar. Dura ~0.6 s tras el paso de la onda.
export function pasoEn(a, t, fila, columna) {
  const R = radioActual(a, t); if (R === Infinity) return 0;
  const d = Math.hypot(fila + 0.5 - a.centro.fila, columna + 0.5 - a.centro.columna), k = (R - d) / 3.2;
  return k <= 0 || k >= 1 ? 0 : Math.sin(Math.PI * Math.sqrt(k));
}
export const temblorDe = (a, t, zoom) => temblor(t, zoom, a.reducido);

// ---------------------------------------------------------------------------------------------------------------------------------------------
// Partículas: cada clase se dibuja con unos pocos trazos. s = tamaño en píxeles, q = la partícula, e = su estado (alfa y avance k).
// ---------------------------------------------------------------------------------------------------------------------------------------------
function particula(ctx, q, e, x, y, s) {
  ctx.globalAlpha = e.alfa;
  switch (q.clase) {
    case 'brasa': ctx.fillStyle = rgba(q.color, 0.28); ctx.beginPath(); ctx.arc(x, y, s * 1.6, 0, 6.3); ctx.fill(); ctx.fillStyle = '#ffd890'; ctx.beginPath(); ctx.arc(x, y, s * 0.55, 0, 6.3); ctx.fill(); ctx.fillStyle = q.color; ctx.globalAlpha = e.alfa * 0.8; ctx.beginPath(); ctx.arc(x, y, s * 0.95, 0, 6.3); ctx.fill(); break;
    case 'ceniza': ctx.fillStyle = q.color; ctx.save(); ctx.translate(x, y); ctx.rotate(q.fase + e.k * q.giro); ctx.fillRect(-s * 0.5, -s * 0.35, s, s * 0.7); ctx.restore(); break;
    case 'hoja': case 'petalo': ctx.fillStyle = q.color; ctx.save(); ctx.translate(x, y); ctx.rotate(q.fase + e.k * q.giro); ctx.beginPath(); ctx.ellipse(0, 0, s * 1.1, s * 0.5, 0, 0, 6.3); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1; ctx.stroke(); ctx.restore(); break;
    case 'copo': ctx.fillStyle = q.color; ctx.beginPath(); ctx.arc(x, y, s * 0.7, 0, 6.3); ctx.fill(); ctx.strokeStyle = q.color; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - s * 1.2, y); ctx.lineTo(x + s * 1.2, y); ctx.moveTo(x, y - s * 1.2); ctx.lineTo(x, y + s * 1.2); ctx.stroke(); break;
    case 'engranaje': { ctx.strokeStyle = q.color; ctx.lineWidth = Math.max(1.5, s * 0.35); ctx.save(); ctx.translate(x, y); ctx.rotate(q.fase + e.k * q.giro * 2); ctx.beginPath(); for (let i = 0; i < 12; i += 1) { const a = i * Math.PI / 6, r = i % 2 ? s * 1.1 : s * 1.6; if (i) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.moveTo(r, 0); } ctx.closePath(); ctx.stroke(); ctx.restore(); break; }
    case 'vapor': case 'humo': ctx.globalAlpha = e.alfa * 0.32; ctx.fillStyle = q.color; ctx.beginPath(); ctx.arc(x, y, s * (1.6 + e.k * 2.2), 0, 6.3); ctx.fill(); break;
    case 'luz': ctx.fillStyle = rgba(q.color, 0.3); ctx.beginPath(); ctx.arc(x, y, s * 1.7, 0, 6.3); ctx.fill(); ctx.fillStyle = q.color; ctx.beginPath(); ctx.arc(x, y, s * 0.6, 0, 6.3); ctx.fill(); break;
    case 'runa': ctx.strokeStyle = q.color; ctx.lineWidth = Math.max(1.5, s * 0.3); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y - s * 1.3); ctx.lineTo(x, y + s * 1.3); ctx.moveTo(x, y - s * 1.3); ctx.lineTo(x + s * 0.9, y - s * 0.3); ctx.moveTo(x, y); ctx.lineTo(x + s * 0.9, y + s * 0.8); ctx.stroke(); break;
    case 'chispa': ctx.strokeStyle = q.color; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x - s * 1.3, y); ctx.lineTo(x + s * 1.3, y); ctx.moveTo(x, y - s * 1.3); ctx.lineTo(x, y + s * 1.3); ctx.stroke(); break;
    default: break;
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------------------------------------------------------------------------------------
// Dibuja la onda, las partículas, el destello y la viñeta (todo en coordenadas de pantalla). v = { W, H, zoom, px(columna), py(fila) }; el contexto va sin sacudida.
// ---------------------------------------------------------------------------------------------------------------------------------------------
export function dibujarOnda(ctx, a, t, v) {
  const { W, H, zoom: z } = v, p = a.p, cx = v.px(a.centro.columna), cy = v.py(a.centro.fila), red = a.reducido;
  const R = radioDeOnda(t, a.rMax, red), Rp = R * z;
  // viñeta de color del culto (y un poco de oscuridad) que se disuelve al final
  const iv = intensidadDeVelo(t);
  if (iv > 0.01) {
    const gr = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.62);
    gr.addColorStop(0, `rgba(${p.velo},0)`); gr.addColorStop(1, `rgba(${p.velo},${(0.34 * iv).toFixed(3)})`);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = `rgba(0,0,0,${(0.1 * iv * (t < 0.1 ? 1 : 0.6)).toFixed(3)})`; ctx.fillRect(0, 0, W, H);
  }
  // el anillo: brillo interior, halo ancho, línea y filo blanco; se apaga al llegar al borde
  const fade = 1 - suave((t - (T_ONDA_1 - 0.1)) / 0.22);
  if (t > 0.04 && fade > 0.01 && Rp > 2) {
    const r0 = Math.max(0, Rp - 3.4 * z), r1 = Rp + 0.5 * z;
    const gi = ctx.createRadialGradient(cx, cy, r0, cx, cy, r1);
    gi.addColorStop(0, rgba(p.halo, 0)); gi.addColorStop(0.8, rgba(p.halo, 0.2 * fade)); gi.addColorStop(0.95, rgba(p.halo, 0.5 * fade)); gi.addColorStop(1, rgba(p.halo, 0));
    ctx.fillStyle = gi; ctx.fillRect(0, 0, W, H);
    ctx.lineCap = 'round';
    for (const [w, c, al, dr] of [[z * 1.3, p.halo, 0.2, 0], [z * 0.45, p.halo, 0.6, 0], [Math.max(2, z * 0.07), '#ffffff', 0.95, 0.12], [Math.max(1.5, z * 0.05), p.acento, 0.8, -0.8]]) {
      ctx.strokeStyle = rgba(c, al * fade); ctx.lineWidth = w; ctx.beginPath(); ctx.arc(cx, cy, Math.max(1, Rp + dr * z), 0, 6.283); ctx.stroke();
    }
  }
  // partículas que suben donde la onda ya ha pasado
  if (a.parts.length) for (const q of a.parts) { const e = estadoDeParticula(q, t, a.centro, R); if (e) particula(ctx, q, e, v.px(e.c), v.py(e.f), Math.max(2.2, z * 0.1 * q.tam)); }
  // destello del arranque
  const d = intensidadDeDestello(t, red);
  if (d > 0.01) {
    const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(W, H) * 0.75);
    gr.addColorStop(0, `rgba(255,255,255,${Math.min(1, d).toFixed(3)})`); gr.addColorStop(0.25, rgba(p.halo, d * 0.6)); gr.addColorStop(1, rgba(p.halo, 0));
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  }
}

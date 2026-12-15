// Arte de la ciudad mexica en pantalla: carga las texturas y los recortes del catálogo, dibuja los provisionales con código (vista frontal alta,
// contorno oscuro y color plano), el aldeano en píxeles y los iconitos de los cuatro recursos. Para quién: el mapa y la interfaz de la ciudad.
// Módulo: Conquista · ciudad mexica (pantalla). No contiene reglas. Cuando llegue un dibujo definitivo basta con poner su ruta en catalogo-dibujos.js.

import { cargarImagen } from '../arte.js';
import { CIUDADES } from '../../conquista/ciudad/datos.js';
import { DIBUJOS, TEXTURAS, PIXELES_POR_CASILLA } from './catalogo-dibujos.js';

const TINTA = '#24160f';        // contorno común a todos los dibujos provisionales
const BASE = 128;                // píxeles por casilla de ancho en los provisionales (medidas con las que se piensa cada dibujo)
const ESCALA = 2;                // se pintan al doble de tamaño

// Paleta común (la misma tinta cálida para el suelo, las piezas y las figuras)
const C = {
  paja: '#d9a441', pajaOsc: '#a8782a', adobe: '#e9dcbc', adobeOsc: '#c9b88e', piedra: '#a79d8d', piedraOsc: '#7e7566', piedraClara: '#c9c0b0',
  madera: '#8a5a32', maderaOsc: '#5e3a1e', maderaClara: '#b07a45', rojo: '#b5452f', verde: '#5f9a3a', verdeOsc: '#3f7228', tierra: '#7a5230',
  fuego: '#f08a24', fuegoClaro: '#ffd25a', agua: '#4f9fc9', aguaClara: '#a9dcef', venado: '#a0683a', venadoOsc: '#6e4322', pavo: '#4a3426', cara: '#d9965b',
};

// ---------------------------------------------------------------
// Utilidades de dibujo con contorno
// ---------------------------------------------------------------
function lienzo(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w)); c.height = Math.max(2, Math.round(h));
  const g = c.getContext('2d');
  g.lineJoin = 'round'; g.lineCap = 'round';
  return [c, g];
}
function poli(g, pts, relleno, trazo = 4) {
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
  g.fillStyle = relleno; g.fill(); g.lineWidth = trazo; g.strokeStyle = TINTA; g.stroke();
}
const rect = (g, x, y, w, h, relleno, trazo = 4) => poli(g, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], relleno, trazo);
function elipse(g, cx, cy, rx, ry, relleno, trazo = 4) {
  g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fillStyle = relleno; g.fill(); g.lineWidth = trazo; g.strokeStyle = TINTA; g.stroke();
}
function linea(g, x0, y0, x1, y1, color = TINTA, ancho = 3) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineWidth = ancho; g.strokeStyle = color; g.stroke(); }
function llama(g, x, y, k = 1) {
  poli(g, [[x - 9 * k, y], [x - 6 * k, y - 14 * k], [x - 1 * k, y - 8 * k], [x + 2 * k, y - 22 * k], [x + 8 * k, y - 8 * k], [x + 10 * k, y]], C.fuego, 3);
  poli(g, [[x - 4 * k, y], [x, y - 10 * k], [x + 5 * k, y]], C.fuegoClaro, 2);
}

// Ayudas para que los provisionales se acerquen al Calpulli dibujado: tinta de grosor variable (más fina arriba y a la luz, más gruesa abajo),
// tres tonos por pieza (luz, color base y sombra violeta) y materiales reconocibles: carrizo, paja, adobe y piedra.
const VIOLETA = 'rgba(72,42,112,0.34)';
function caja(pts) { const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; }
// cuerpo: un polígono con luz a la izquierda, sombra violeta a la derecha y abajo, un detalle de material y el contorno de grosor variable.
function cuerpo(g, pts, base, luz, detalle = null, trazo = 5) {
  const [x0, y0, x1, y1] = caja(pts), w = x1 - x0, h = y1 - y0;
  g.save();
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
  g.fillStyle = base; g.fill(); g.clip();
  g.fillStyle = luz; g.fillRect(x0, y0, w * 0.2, h);
  detalle?.(g, x0, y0, x1, y1);
  g.fillStyle = VIOLETA; g.fillRect(x0 + w * 0.74, y0, w * 0.26, h); g.fillRect(x0, y1 - h * 0.16, w, h * 0.16);
  g.restore();
  const cy = (y0 + y1) / 2;
  for (let i = 0; i < pts.length; i += 1) { // cada lado con su grosor: los de abajo, más gruesos
    const a = pts[i], b = pts[(i + 1) % pts.length];
    g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]);
    g.lineWidth = (a[1] + b[1]) / 2 > cy + h * 0.15 ? trazo * 1.5 : trazo * 0.85; g.strokeStyle = TINTA; g.stroke();
  }
}
const carrizo = (x0, y0, x1, y1) => (g) => { // varas verticales de carrizo atadas con cuerdas
  for (let x = x0 + 3, i = 0; x < x1; x += 6, i += 1) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.lineWidth = 3; g.strokeStyle = i % 2 ? '#a8854f' : '#c9a96d'; g.stroke(); }
  for (const f of [0.35, 0.72]) { g.beginPath(); g.moveTo(x0, y0 + (y1 - y0) * f); g.lineTo(x1, y0 + (y1 - y0) * f); g.lineWidth = 3; g.strokeStyle = '#6b4a2a'; g.stroke(); }
};
const adobe = () => (g, x0, y0, x1, y1) => { // adobe encalado con manchas de barro, grietas y zócalo rojizo
  g.fillStyle = 'rgba(160,120,70,0.22)';
  for (let i = 0; i < 9; i += 1) { g.beginPath(); g.ellipse(x0 + ((i * 37) % 100) / 100 * (x1 - x0), y0 + ((i * 53) % 100) / 100 * (y1 - y0), 9, 5, 0, 0, 6.3); g.fill(); }
  g.strokeStyle = 'rgba(90,60,35,0.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0 + (x1 - x0) * 0.2, y0 + 4); g.lineTo(x0 + (x1 - x0) * 0.26, y0 + 18); g.lineTo(x0 + (x1 - x0) * 0.22, y0 + 28); g.stroke();
  g.fillStyle = 'rgba(176,84,56,0.85)'; g.fillRect(x0, y1 - (y1 - y0) * 0.22, x1 - x0, (y1 - y0) * 0.22);
};
const sillares = (alto = 14) => (g, x0, y0, x1, y1) => { // piedra: hiladas de sillares con juntas desencajadas
  g.strokeStyle = 'rgba(60,50,40,0.75)'; g.lineWidth = 2;
  for (let y = y0 + alto, k = 0; y < y1; y += alto, k += 1) {
    g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
    for (let x = x0 + (k % 2 ? 9 : 19); x < x1; x += 20) { g.beginPath(); g.moveTo(x, y - alto); g.lineTo(x, y); g.stroke(); }
  }
};
const paja = () => (g, x0, y0, x1, y1) => { // paja: hileras de mechones con puntas oscuras y claras
  for (let y = y0 + 8, k = 0; y < y1 + 8; y += 9, k += 1) {
    for (let x = x0 + (k % 2 ? 3 : 7); x < x1; x += 9) {
      g.beginPath(); g.moveTo(x, y - 8); g.lineTo(x - 2, y + 2); g.lineWidth = 3; g.strokeStyle = (x + k) % 3 ? '#a8782a' : '#f2c765'; g.stroke();
    }
    g.beginPath(); g.moveTo(x0, y + 2); g.lineTo(x1, y + 2); g.lineWidth = 1.5; g.strokeStyle = 'rgba(90,55,20,0.55)'; g.stroke();
  }
};
const puerta = (g, cx, b, ancho, alto) => { // vano oscuro con dintel de madera
  poli(g, [[cx - ancho / 2, b], [cx - ancho / 2, b - alto + 6], [cx, b - alto], [cx + ancho / 2, b - alto + 6], [cx + ancho / 2, b]], '#2a1a12', 3);
  g.beginPath(); g.moveTo(cx - ancho / 2 - 3, b - alto + 5); g.lineTo(cx + ancho / 2 + 3, b - alto + 5); g.lineWidth = 4; g.strokeStyle = C.maderaOsc; g.stroke();
};
function sombraSuelo(g, W, b, ancho = 0.9) { g.fillStyle = VIOLETA; g.beginPath(); g.ellipse(W / 2, b + 1, W * ancho / 2, 6, 0, 0, 6.3); g.fill(); }

// ---------------------------------------------------------------
// Dibujos provisionales (vista frontal alta; la base descansa en el borde de abajo). Cada generador recibe (g, ancho, alto, n).
// ---------------------------------------------------------------
const GENERADORES = {
  'principal-1'(g, W, H) { // Calpulli: casa grande de carrizo con tejado de paja y hoguera
    const b = H - 6;
    rect(g, W * 0.17, b - 70, W * 0.66, 70, '#d9bb8c');
    for (let x = W * 0.22; x < W * 0.8; x += 13) linea(g, x, b - 66, x, b - 4, '#b0905f', 2);
    poli(g, [[W * 0.05, b - 62], [W * 0.95, b - 62], [W * 0.78, b - 150], [W * 0.22, b - 150]], C.paja);
    for (let i = 1; i < 5; i += 1) linea(g, W * (0.07 + 0.016 * i), b - 62 - i * 18, W * (0.93 - 0.016 * i), b - 62 - i * 18, C.pajaOsc, 3);
    linea(g, W * 0.44, b - 150, W * 0.38, b - 168); linea(g, W * 0.56, b - 150, W * 0.62, b - 168);
    poli(g, [[W * 0.43, b - 4], [W * 0.43, b - 42], [W * 0.5, b - 52], [W * 0.57, b - 42], [W * 0.57, b - 4]], '#2d1b12');
    rect(g, W * 0.8, b - 10, 22, 8, C.madera, 3); llama(g, W * 0.8 + 11, b - 12, 1.1);
  },
  'principal-2'(g, W, H) { // Teocalli: plataforma escalonada, escalera y templo con braseros
    const b = H - 6;
    rect(g, W * 0.05, b - 62, W * 0.9, 62, C.piedra);
    rect(g, W * 0.17, b - 110, W * 0.66, 48, C.piedraClara);
    rect(g, W * 0.29, b - 150, W * 0.42, 40, C.piedra);
    poli(g, [[W * 0.44, b], [W * 0.56, b], [W * 0.53, b - 150], [W * 0.47, b - 150]], '#d8cfbf', 3);
    for (let y = b - 12; y > b - 148; y -= 14) linea(g, W * (0.46 + (b - y) / 3000), y, W * (0.54 - (b - y) / 3000), y, C.piedraOsc, 2);
    rect(g, W * 0.38, b - 188, W * 0.24, 38, C.adobe);
    poli(g, [[W * 0.33, b - 186], [W * 0.67, b - 186], [W * 0.6, b - 214], [W * 0.4, b - 214]], C.rojo);
    rect(g, W * 0.46, b - 176, W * 0.08, 26, '#2d1b12', 3);
    for (const x of [W * 0.12, W * 0.88]) { rect(g, x - 5, b - 90, 10, 28, C.maderaOsc, 3); llama(g, x, b - 92, 1.2); }
    for (const x of [W * 0.3, W * 0.7]) { rect(g, x - 4, b - 130, 8, 22, C.maderaOsc, 3); llama(g, x, b - 132, 0.9); }
  },
  'casa-1'(g, W, H) { // choza de carrizo con tejado de paja a dos aguas
    const b = H - 6; sombraSuelo(g, W, b);
    cuerpo(g, [[W * 0.2, b], [W * 0.8, b], [W * 0.8, b - 42], [W * 0.2, b - 42]], '#d2b27a', '#e6cc96', carrizo(W * 0.2, b - 42, W * 0.8, b));
    puerta(g, W * 0.5, b, 20, 30);
    cuerpo(g, [[W * 0.04, b - 36], [W * 0.96, b - 36], [W * 0.74, b - 92], [W * 0.26, b - 92]], C.paja, '#f1c765', paja(), 5);
    g.beginPath(); g.moveTo(W * 0.26, b - 92); g.lineTo(W * 0.74, b - 92); g.lineWidth = 7; g.strokeStyle = C.maderaOsc; g.stroke();
    poli(g, [[W * 0.84, b], [W * 0.84, b - 12], [W * 0.94, b - 12], [W * 0.94, b]], '#c9a14c', 3); // un cesto junto a la puerta
  },
  'casa-2'(g, W, H) { // casa de adobe encalada con techo plano de vigas, puerta y ventana
    const b = H - 6; sombraSuelo(g, W, b);
    cuerpo(g, [[W * 0.1, b], [W * 0.9, b], [W * 0.9, b - 66], [W * 0.1, b - 66]], '#efe3c6', '#faf1da', adobe());
    cuerpo(g, [[W * 0.06, b - 62], [W * 0.94, b - 62], [W * 0.94, b - 80], [W * 0.06, b - 80]], '#c9a06a', '#dcb77f', paja(), 4);
    for (let x = W * 0.12; x < W * 0.9; x += 16) { g.beginPath(); g.arc(x, b - 62, 4, 0, 6.3); g.fillStyle = C.maderaClara; g.fill(); g.lineWidth = 2.5; g.strokeStyle = TINTA; g.stroke(); }
    puerta(g, W * 0.5, b, 20, 36);
    rect(g, W * 0.17, b - 52, 16, 16, '#3a281c', 3); rect(g, W * 0.75, b - 52, 16, 16, '#3a281c', 3);
  },
  'campo-1'(g, W, H) { campoMaiz(g, W, H, 0.55, false); },
  'campo-2'(g, W, H) { campoMaiz(g, W, H, 0.85, true); },
  'campo-3'(g, W, H) { // chinampa: huerto sobre un islote entre dos canales de agua
    const b = H - 6; sombraSuelo(g, W, b, 1.0);
    cuerpo(g, [[W * 0.02, b], [W * 0.98, b], [W * 0.92, b - 14], [W * 0.08, b - 14]], '#4f9fc9', '#a9dcef', (gg, x0, y0, x1) => { gg.strokeStyle = 'rgba(255,255,255,0.7)'; gg.lineWidth = 2; for (let x = x0 + 8; x < x1; x += 22) { gg.beginPath(); gg.moveTo(x, y0 + 6); gg.lineTo(x + 10, y0 + 6); gg.stroke(); } }, 4);
    campoMaiz(g, W * 0.86, H - 10, 0.85, true, W * 0.07, true);
  },
  'puesto-1'(g, W, H) { // cobertizo de varas con pieles y cerbatanas apoyadas (provisional)
    const b = H - 6; sombraSuelo(g, W, b);
    cuerpo(g, [[W * 0.16, b], [W * 0.84, b], [W * 0.84, b - 46], [W * 0.16, b - 46]], '#b98a54', '#d3a569', carrizo(W * 0.16, b - 46, W * 0.84, b));
    cuerpo(g, [[W * 0.08, b - 40], [W * 0.92, b - 40], [W * 0.72, b - 84], [W * 0.28, b - 84]], C.paja, '#f1c765', paja(), 5);
    puerta(g, W * 0.5, b, 20, 30);
    for (const x of [W * 0.24, W * 0.76]) { g.beginPath(); g.moveTo(x, b); g.lineTo(x + (x < W / 2 ? -8 : 8), b - 56); g.lineWidth = 3.5; g.strokeStyle = C.maderaOsc; g.stroke(); } // cerbatanas
    poli(g, [[W * 0.3, b - 40], [W * 0.38, b - 40], [W * 0.36, b - 22], [W * 0.32, b - 22]], '#a1683a', 3); // piel colgada
  },
  'dardos-2'(g, W, H) { // casa de adobe con diana de paja y estante de dardos (provisional)
    const b = H - 6; sombraSuelo(g, W, b);
    cuerpo(g, [[W * 0.1, b], [W * 0.9, b], [W * 0.9, b - 64], [W * 0.1, b - 64]], '#e6d3ad', '#f4e6c4', adobe());
    cuerpo(g, [[W * 0.06, b - 60], [W * 0.94, b - 60], [W * 0.94, b - 78], [W * 0.06, b - 78]], '#b9885a', '#d2a572', paja(), 4);
    puerta(g, W * 0.3, b, 18, 34);
    g.beginPath(); g.arc(W * 0.7, b - 34, 14, 0, 6.3); g.fillStyle = '#e9c46a'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#8a3b2a'; g.stroke();
    g.beginPath(); g.arc(W * 0.7, b - 34, 6, 0, 6.3); g.fillStyle = '#8a3b2a'; g.fill();
  },
  'guerreros-1'(g, W, H) { // cercado de estacas afiladas con armero (mazas y escudo)
    const b = H - 6; sombraSuelo(g, W, b);
    cuerpo(g, [[W * 0.05, b], [W * 0.95, b], [W * 0.95, b - 24], [W * 0.05, b - 24]], '#9b6a3a', '#b98450', (gg, x0, y0, x1, y1) => { gg.strokeStyle = 'rgba(40,22,10,0.6)'; gg.lineWidth = 2; for (let x = x0 + 12; x < x1; x += 12) { gg.beginPath(); gg.moveTo(x, y0); gg.lineTo(x, y1); gg.stroke(); } }, 4);
    for (let x = W * 0.06; x < W * 0.92; x += 12) cuerpo(g, [[x, b - 20], [x, b - 62], [x + 6, b - 78], [x + 12, b - 62], [x + 12, b - 20]], '#b07a45', '#cf9b5f', null, 3);
    g.beginPath(); g.moveTo(W * 0.04, b - 40); g.lineTo(W * 0.96, b - 40); g.lineWidth = 6; g.strokeStyle = C.maderaOsc; g.stroke();
    for (const x of [0.3, 0.42, 0.54]) { linea(g, W * x, b - 52, W * x + 5, b - 12, C.madera, 8); elipse(g, W * x + 5, b - 12, 8, 9, C.maderaClara, 3); }
    elipse(g, W * 0.8, b - 30, 15, 15, '#b04a38', 4); elipse(g, W * 0.8, b - 30, 6, 6, C.paja, 3);
  },
  'guerreros-2'(g, W, H) { // telpochcalli de piedra con almenas, estandartes y macuahuitl cruzados sobre la puerta
    const b = H - 6; sombraSuelo(g, W, b);
    cuerpo(g, [[W * 0.14, b], [W * 0.86, b], [W * 0.86, b - 84], [W * 0.14, b - 84]], C.piedra, '#c4baa8', sillares(16));
    cuerpo(g, [[W * 0.1, b - 80], [W * 0.9, b - 80], [W * 0.9, b - 98], [W * 0.1, b - 98]], C.piedraClara, '#ddd5c5', sillares(18), 4);
    for (let x = W * 0.11; x < W * 0.86; x += 21) cuerpo(g, [[x, b - 98], [x + 13, b - 98], [x + 13, b - 110], [x, b - 110]], C.piedraClara, '#ddd5c5', null, 3);
    puerta(g, W * 0.5, b, 22, 44);
    linea(g, W * 0.37, b - 86, W * 0.63, b - 60, C.maderaClara, 7); linea(g, W * 0.63, b - 86, W * 0.37, b - 60, C.maderaClara, 7);
    for (const [x, d] of [[W * 0.05, 1], [W * 0.95, -1]]) { rect(g, x - 3, b - 124, 6, 120, C.maderaOsc, 3); poli(g, [[x + 3 * d, b - 122], [x + 26 * d, b - 112], [x + 3 * d, b - 92]], '#b04a38', 3); }
  },
  'defensa-1'(g, W, H) { // tramo de empalizada: estacas afiladas atadas con travesaños
    const b = H - 6; sombraSuelo(g, W, b);
    for (let x = W * 0.04; x < W * 0.94; x += 15) cuerpo(g, [[x, b], [x, b - 42], [x + 7.5, b - 60], [x + 15, b - 42], [x + 15, b]], '#b07a45', '#d09b5e', null, 3);
    g.beginPath(); g.moveTo(W * 0.03, b - 24); g.lineTo(W * 0.97, b - 24); g.lineWidth = 6; g.strokeStyle = C.maderaOsc; g.stroke();
    g.beginPath(); g.moveTo(W * 0.03, b - 24); g.lineTo(W * 0.97, b - 24); g.lineWidth = 2; g.strokeStyle = '#d9bd8a'; g.stroke();
  },
  'defensa-2'(g, W, H) { // tramo de muro bajo de piedra con almenas
    const b = H - 6; sombraSuelo(g, W, b);
    cuerpo(g, [[W * 0.04, b], [W * 0.96, b], [W * 0.96, b - 42], [W * 0.04, b - 42]], C.piedra, '#c4baa8', sillares(14));
    for (let x = W * 0.05; x < W * 0.94; x += 21) cuerpo(g, [[x, b - 42], [x + 14, b - 42], [x + 14, b - 54], [x, b - 54]], C.piedraClara, '#ddd5c5', null, 3);
  },
  'atalaya-1'(g, W, H) { // torre de vigía de madera: cuatro palos atados con travesaños, plataforma con barandilla y escalera (provisional)
    const b = H - 6; sombraSuelo(g, W, b, 0.7);
    for (const [x0, x1] of [[0.28, 0.34], [0.66, 0.72]]) cuerpo(g, [[W * x0, b], [W * x1, b], [W * (x1 - 0.06), b - 150], [W * (x0 + 0.06), b - 150]], '#b07a45', '#d09b5e', null, 4);
    for (const y of [b - 40, b - 85, b - 125]) linea(g, W * 0.3, y, W * 0.7, y, C.maderaOsc, 5);
    linea(g, W * 0.31, b - 8, W * 0.67, b - 82, C.maderaOsc, 4); linea(g, W * 0.69, b - 8, W * 0.33, b - 82, C.maderaOsc, 4);
    cuerpo(g, [[W * 0.14, b - 150], [W * 0.86, b - 150], [W * 0.86, b - 162], [W * 0.14, b - 162]], '#8a5a32', '#b07a45', null, 4);
    for (let x = W * 0.16; x < W * 0.86; x += 14) linea(g, x, b - 162, x, b - 190, C.madera, 4);
    linea(g, W * 0.14, b - 186, W * 0.86, b - 186, C.maderaOsc, 5);
    linea(g, W * 0.66, b - 4, W * 0.5, b - 146, C.maderaClara, 3); linea(g, W * 0.58, b - 4, W * 0.42, b - 146, C.maderaClara, 3); // escalera de mano
  },
  'granero-1'(g, W, H) { // cuezcomate: depósito redondo de barro y paja sobre piedras
    const b = H - 6; sombraSuelo(g, W, b);
    for (const x of [0.22, 0.4, 0.58, 0.76]) elipse(g, W * x, b - 6, 12, 9, C.piedra, 3);
    cuerpo(g, [[W * 0.2, b - 10], [W * 0.8, b - 10], [W * 0.84, b - 62], [W * 0.76, b - 84], [W * 0.24, b - 84], [W * 0.16, b - 62]], '#c79b6a', '#e0b988', (gg, x0, y0, x1, y1) => { gg.strokeStyle = 'rgba(80,45,20,0.45)'; gg.lineWidth = 2; for (let y = y0 + 14; y < y1; y += 14) { gg.beginPath(); gg.moveTo(x0, y); gg.lineTo(x1, y); gg.stroke(); } });
    cuerpo(g, [[W * 0.1, b - 80], [W * 0.9, b - 80], [W * 0.5, b - 124]], C.paja, '#f1c765', paja(), 5);
    puerta(g, W * 0.5, b - 10, 14, 22);
  },
  'granero-2'(g, W, H) { // granero de adobe encalado con tejadillo de paja
    const b = H - 6; sombraSuelo(g, W, b);
    cuerpo(g, [[W * 0.18, b], [W * 0.82, b], [W * 0.82, b - 76], [W * 0.18, b - 76]], '#e6d3ad', '#f4e6c4', adobe());
    cuerpo(g, [[W * 0.1, b - 70], [W * 0.9, b - 70], [W * 0.7, b - 110], [W * 0.3, b - 110]], C.paja, '#f1c765', paja(), 5);
    puerta(g, W * 0.5, b, 20, 34);
  },
  'lenera-1'(g, W, H) { // cobertizo abierto de varas con troncos apilados y un hacha en un tocón
    const b = H - 6; sombraSuelo(g, W, b);
    for (const x of [0.1, 0.9]) cuerpo(g, [[W * x - 4, b], [W * x + 4, b], [W * x + 4, b - 70], [W * x - 4, b - 70]], '#b07a45', '#d09b5e', null, 3);
    cuerpo(g, [[W * 0.04, b - 62], [W * 0.96, b - 62], [W * 0.8, b - 92], [W * 0.2, b - 92]], C.paja, '#f1c765', paja(), 5);
    for (let fila = 0; fila < 3; fila += 1) for (let i = 0; i < 5 - fila; i += 1) elipse(g, W * (0.22 + i * 0.12 + fila * 0.06), b - 12 - fila * 15, 9, 8, '#c08a52', 3);
    rect(g, W * 0.78, b - 20, 18, 18, '#a1683a', 3); linea(g, W * 0.82, b - 20, W * 0.88, b - 44, C.maderaOsc, 4);
  },
  'lenera-2'(g, W, H) { // leñera de adobe con tablones y troncos
    const b = H - 6; sombraSuelo(g, W, b);
    cuerpo(g, [[W * 0.08, b], [W * 0.92, b], [W * 0.92, b - 56], [W * 0.08, b - 56]], '#e6d3ad', '#f4e6c4', adobe());
    cuerpo(g, [[W * 0.04, b - 52], [W * 0.96, b - 52], [W * 0.82, b - 86], [W * 0.18, b - 86]], C.paja, '#f1c765', paja(), 5);
    for (let i = 0; i < 4; i += 1) elipse(g, W * (0.22 + i * 0.14), b - 12, 10, 9, '#c08a52', 3);
    for (let i = 0; i < 3; i += 1) rect(g, W * 0.62, b - 38 + i * 8, W * 0.26, 6, '#b07a45', 2);
  },
  'canteria-1'(g, W, H) { // cobertizo con bloques de piedra a medio labrar, mazo y cuña
    const b = H - 6; sombraSuelo(g, W, b);
    for (const x of [0.1, 0.9]) cuerpo(g, [[W * x - 4, b], [W * x + 4, b], [W * x + 4, b - 66], [W * x - 4, b - 66]], '#b07a45', '#d09b5e', null, 3);
    cuerpo(g, [[W * 0.04, b - 60], [W * 0.96, b - 60], [W * 0.8, b - 88], [W * 0.2, b - 88]], C.paja, '#f1c765', paja(), 5);
    cuerpo(g, [[W * 0.18, b], [W * 0.5, b], [W * 0.5, b - 26], [W * 0.18, b - 26]], C.piedra, '#c4baa8', sillares(13), 4);
    cuerpo(g, [[W * 0.5, b], [W * 0.78, b], [W * 0.78, b - 18], [W * 0.5, b - 18]], C.piedraClara, '#ddd5c5', null, 4);
    linea(g, W * 0.3, b - 30, W * 0.38, b - 52, C.maderaOsc, 4); rect(g, W * 0.33, b - 58, 16, 9, C.piedra, 3);
  },
  'canteria-2'(g, W, H) { // taller de adobe con losas apiladas
    const b = H - 6; sombraSuelo(g, W, b);
    cuerpo(g, [[W * 0.08, b], [W * 0.92, b], [W * 0.92, b - 58], [W * 0.08, b - 58]], '#e6d3ad', '#f4e6c4', adobe());
    cuerpo(g, [[W * 0.04, b - 54], [W * 0.96, b - 54], [W * 0.82, b - 86], [W * 0.18, b - 86]], C.piedra, '#c4baa8', sillares(12), 5);
    for (let i = 0; i < 4; i += 1) cuerpo(g, [[W * 0.16, b - 4 - i * 9], [W * 0.5, b - 4 - i * 9], [W * 0.5, b - 13 - i * 9], [W * 0.16, b - 13 - i * 9]], C.piedraClara, '#ddd5c5', null, 3);
    puerta(g, W * 0.72, b, 16, 30);
  },
  'atalaya-2'(g, W, H) { // torre alta de piedra con plataforma, almenas y brasero encendido
    const b = H - 6; sombraSuelo(g, W, b, 0.8);
    cuerpo(g, [[W * 0.24, b], [W * 0.76, b], [W * 0.7, b - 132], [W * 0.3, b - 132]], C.piedra, '#c4baa8', sillares(17));
    cuerpo(g, [[W * 0.14, b - 128], [W * 0.86, b - 128], [W * 0.86, b - 156], [W * 0.14, b - 156]], C.piedraClara, '#ddd5c5', sillares(14), 4);
    for (let x = W * 0.15; x < W * 0.84; x += 22) cuerpo(g, [[x, b - 156], [x + 14, b - 156], [x + 14, b - 168], [x, b - 168]], C.piedraClara, '#ddd5c5', null, 3);
    puerta(g, W * 0.5, b, 18, 28);
    rect(g, W * 0.42, b - 182, W * 0.16, 16, C.maderaOsc, 3); llama(g, W * 0.5, b - 184, 1.5);
  },
  'obra'(g, W, H) { // andamio de palos y tablones con una pila de madera
    const b = H - 6; sombraSuelo(g, W, b);
    for (const x of [W * 0.12, W * 0.38, W * 0.62, W * 0.88]) cuerpo(g, [[x - 4, b], [x + 4, b], [x + 4, b - 78], [x - 4, b - 78]], '#b07a45', '#d09b5e', null, 3);
    for (const y of [b - 30, b - 62]) cuerpo(g, [[W * 0.08, y - 5], [W * 0.92, y - 5], [W * 0.92, y + 5], [W * 0.08, y + 5]], '#8a5a32', '#b07a45', null, 3);
    linea(g, W * 0.14, b - 4, W * 0.62, b - 60, C.maderaOsc, 4);
    for (let i = 0; i < 3; i += 1) cuerpo(g, [[W * (0.62 + i * 0.1), b - 14 - (i % 2) * 9], [W * (0.62 + i * 0.1) + 24, b - 14 - (i % 2) * 9], [W * (0.62 + i * 0.1) + 24, b - 4 - (i % 2) * 9], [W * (0.62 + i * 0.1), b - 4 - (i % 2) * 9]], '#8a5a32', '#b07a45', null, 3);
  },
  'venado'(g, W, H, n = 3) { for (let i = 0; i < n; i += 1) venado(g, W * (n === 1 ? 0.5 : 0.24 + i * 0.26), H - 8 - (i % 2) * 7, n === 1 ? 1.15 : 0.9); },
  'venado-pocos'(g, W, H) { venado(g, W * 0.5, H - 8, 1.15); },
  'guajolote'(g, W, H, n = 3) { for (let i = 0; i < n; i += 1) guajolote(g, W * (n === 1 ? 0.5 : 0.22 + i * 0.28), H - 8 - (i % 2) * 6, n === 1 ? 1.2 : 0.95); },
  'guajolote-pocos'(g, W, H) { guajolote(g, W * 0.5, H - 8, 1.2); },
  'maiz-silvestre'(g, W, H) {
    const b = H - 6;
    for (const [x, a] of [[0.3, 0.7], [0.5, 1], [0.7, 0.8], [0.4, 0.55], [0.62, 0.6]]) {
      linea(g, W * x, b, W * x, b - 60 * a, C.verdeOsc, 5); linea(g, W * x, b - 20 * a, W * x - 16, b - 40 * a, C.verde, 4); linea(g, W * x, b - 28 * a, W * x + 16, b - 48 * a, C.verde, 4);
      elipse(g, W * x + 5, b - 46 * a, 5, 9, C.paja, 3);
    }
  },
  'pesca'(g, W, H) {
    const y = H / 2;
    g.lineWidth = 4; g.strokeStyle = C.aguaClara;
    for (const [dx, dy, r] of [[0.35, 0, 20], [0.62, 0.12, 15]]) { g.beginPath(); g.ellipse(W * dx, y + H * dy, r * 1.6, r * 0.6, 0, 0, Math.PI * 2); g.stroke(); }
    poli(g, [[W * 0.5, y - 10], [W * 0.58, y - 22], [W * 0.66, y - 10], [W * 0.74, y - 18], [W * 0.72, y - 4], [W * 0.74, y + 8], [W * 0.66, y], [W * 0.58, y + 2]], '#d6e6ee', 3);
  },
};

function campoMaiz(g, W, H, alto, estacas, x0 = 0, sobreAgua = false) { // milpa: bancal de tierra con matas de maíz de varios tamaños
  const b = H - 6;
  g.save(); g.translate(x0, 0);
  cuerpo(g, [[W * 0.04, b - 2], [W * 0.1, b - 30], [W * 0.9, b - 30], [W * 0.96, b - 2]], '#7a5230', '#94683f', (gg, a0, b0, a1, b1) => {
    gg.strokeStyle = 'rgba(50,28,12,0.55)'; gg.lineWidth = 2.5;
    for (let i = 1; i < 5; i += 1) { gg.beginPath(); gg.moveTo(a0 + (a1 - a0) * i / 5, b0); gg.lineTo(a0 + (a1 - a0) * i / 5 - 6, b1); gg.stroke(); }
  }, 4);
  for (let i = 0; i < 6; i += 1) {
    const x = W * (0.15 + i * 0.14), a = alto * (0.8 + ((i * 7) % 3) * 0.12), yb = b - 18 - (i % 2) * 5;
    linea(g, x, yb, x, yb - 66 * a, TINTA, 8); linea(g, x, yb, x, yb - 66 * a, '#4e8a30', 4);
    for (const [dy, dx] of [[0.35, -1], [0.5, 1], [0.7, -1]]) { const yy = yb - 66 * a * dy; linea(g, x, yy, x + dx * 18, yy - 18 * a, TINTA, 7); linea(g, x, yy, x + dx * 18, yy - 18 * a, '#78b140', 3.5); }
    elipse(g, x + 3, yb - 66 * a * 0.62, 4.5, 8, C.paja, 3);
    elipse(g, x, yb - 66 * a - 2, 3.5, 6, '#b04a38', 2.5); // la borla de la espiga
  }
  if (estacas) for (const x of [W * 0.03, W * 0.97]) cuerpo(g, [[x - 4, b - 2], [x + 4, b - 2], [x + 4, b - 44], [x - 4, b - 44]], '#b07a45', '#d09b5e', null, 3);
  g.restore();
  void sobreAgua;
}
function venado(g, x, y, k) {
  const s = k * 0.9;
  for (const dx of [-16, -8, 10, 18]) linea(g, x + dx * s, y - 16 * s, x + dx * s - 1, y, TINTA, 5 * s);
  elipse(g, x, y - 24 * s, 24 * s, 12 * s, C.venado, 3);
  poli(g, [[x + 16 * s, y - 28 * s], [x + 30 * s, y - 46 * s], [x + 38 * s, y - 42 * s], [x + 26 * s, y - 24 * s]], C.venado, 3);
  elipse(g, x + 35 * s, y - 44 * s, 7 * s, 5 * s, C.venadoOsc, 3);
  linea(g, x + 32 * s, y - 50 * s, x + 28 * s, y - 64 * s, TINTA, 3); linea(g, x + 36 * s, y - 50 * s, x + 42 * s, y - 62 * s, TINTA, 3);
  poli(g, [[x - 24 * s, y - 28 * s], [x - 32 * s, y - 34 * s], [x - 26 * s, y - 20 * s]], C.adobe, 3);
}
function guajolote(g, x, y, k) {
  const s = k * 0.9;
  for (const dx of [-3, 5]) linea(g, x + dx * s, y - 12 * s, x + dx * s, y, '#c28a3a', 4 * s);
  g.beginPath(); g.arc(x - 6 * s, y - 28 * s, 22 * s, Math.PI * 1.05, Math.PI * 1.95); g.lineTo(x - 6 * s, y - 28 * s); g.closePath();
  g.fillStyle = C.rojo; g.fill(); g.lineWidth = 3; g.strokeStyle = TINTA; g.stroke();
  elipse(g, x, y - 18 * s, 14 * s, 11 * s, C.pavo, 3);
  linea(g, x + 8 * s, y - 24 * s, x + 14 * s, y - 38 * s, C.pavo, 6 * s);
  elipse(g, x + 15 * s, y - 40 * s, 5 * s, 5 * s, '#4d8fd1', 3); poli(g, [[x + 19 * s, y - 40 * s], [x + 26 * s, y - 38 * s], [x + 19 * s, y - 36 * s]], C.paja, 2);
  elipse(g, x + 17 * s, y - 33 * s, 3 * s, 4 * s, C.rojo, 2);
}

// ---------------------------------------------------------------
// Carga y consulta de dibujos
// ---------------------------------------------------------------
const texturas = {};         // nombre → imagen
const recortes = {};         // clave → imagen cargada del catálogo
const provisionales = new Map(); // clave|n → lienzo
let cargado = false;

// Carga las texturas del suelo y los recortes del catálogo que tengan imagen. Se llama una vez; devuelve una promesa.
// `civs`: civilizaciones de la partida; los dibujos de una civilización que no sea la mexicana (los que llevan `civ` en el catálogo) solo se piden si juega alguna ciudad de esa civilización
// (y solo una vez), así una partida mexica no descarga nada de Japón. Se puede volver a llamar con otras civilizaciones (al empezar o cargar otra partida).
const pedidos = new Set();
export async function cargarArte(civs = ['mexica']) {
  const tareas = [];
  if (!cargado) { cargado = true; for (const [nombre, ruta] of Object.entries(TEXTURAS)) tareas.push(cargarImagen(ruta).then((im) => { texturas[nombre] = im; })); }
  for (const [clave, d] of Object.entries(DIBUJOS)) {
    if (!d.imagen || pedidos.has(clave) || d.culto || (d.civ && !civs.includes(d.civ))) continue; // los dibujos de culto (`culto`) se piden aparte, al transformarse la civilización
    pedidos.add(clave);
    tareas.push(cargarImagen(d.imagen).then((im) => { if (im) recortes[clave] = im; }));
  }
  await Promise.all(tareas);
}
// Pide (una vez) los dibujos de la civilización transformada en ese culto (catálogo: claves `transformado/<culto>/…`). Devuelve una promesa.
export function pedirTransformado(culto) {
  const tareas = [];
  for (const [clave, d] of Object.entries(DIBUJOS)) {
    if (d.culto !== culto || !d.imagen || pedidos.has(clave)) continue;
    pedidos.add(clave);
    tareas.push(cargarImagen(d.imagen).then((im) => { if (im) recortes[clave] = im; }));
  }
  return Promise.all(tareas);
}
// ¿Ya cargó el dibujo de esa clave? (para no pintar el provisional de código mientras llega la imagen)
export const dibujoCargado = (clave) => !!recortes[clave];
export const textura = (nombre) => texturas[nombre] ?? null;
// Imagen del obrero: se alternan obrero y obrera según el número de la unidad (u12 → obrera, u13 → obrero…). Si aún no cargó, null (se dibuja el provisional de código).
export const imagenObrero = (id) => recortes[(parseInt(String(id).replace(/\D/g, ''), 10) || 0) % 2 ? 'aldeano' : 'aldeana'] ?? null;

// Dibujo de una pieza: { img, ancho, alto, ancla } con ancho y alto en casillas. n sirve para las manadas (cuántos animales se ven).
// Si el catálogo trae imagen y ya cargó, se usa; si no, se pinta el provisional con código (y se guarda para no repetirlo).
export function dibujoDe(clave, n) {
  const d = DIBUJOS[clave];
  if (!d) return null;
  const im = recortes[clave];
  const fot = d.fotogramas > 1 ? d.fotogramas : 1; // tira de fotogramas: una fila de imágenes iguales; el mapa elige cuál enseñar según el reloj
  if (im) return { img: im, ancho: d.ancho, alto: d.ancho * (im.height / (im.width / fot)), ancla: d.ancla, fotogramas: fot, fps: d.fps ?? 6, nitido: !!d.nitido };
  const gen = GENERADORES[clave];
  if (!gen) return null;
  const k = `${clave}|${n ?? ''}`;
  if (!provisionales.has(k)) {
    const [c, g] = lienzo(d.ancho * BASE * ESCALA, d.ancho * BASE * d.proporcion * ESCALA);
    g.scale(ESCALA, ESCALA); // se piensa en 128 px por casilla y se pinta al doble para que no salga borroso junto a los dibujos definitivos
    gen(g, c.width / ESCALA, c.height / ESCALA, n);
    provisionales.set(k, c);
  }
  const c = provisionales.get(k);
  return { img: c, ancho: d.ancho, alto: d.ancho * d.proporcion, ancla: [0.5, 1 - 6 * ESCALA / c.height] };
}
// Medida (en píxeles) que se recomienda para el dibujo definitivo de una pieza: [ancho, alto].
export const medidaRecomendada = (clave) => { const d = DIBUJOS[clave]; return [Math.round(d.ancho * PIXELES_POR_CASILLA), Math.round(d.ancho * PIXELES_POR_CASILLA * d.proporcion)]; };

// ---------------------------------------------------------------
// Aldeano: una figura en píxeles dibujada con código, con la misma proporción (cabeza grande, cuerpo corto), el mismo contorno oscuro y la misma
// paleta que las figuras mexicas (pelo negro, piel tostada, manta crema, sandalias claras y el color de la ciudad en la cinta y el ribete).
// Lleva una coa (palo de cavar) para que se lea como gente de trabajo. La tropa usa las figuras de assets/figuras.
// ---------------------------------------------------------------
const ANCHO_ALDEANO = 32, ALTO_ALDEANO = 48;
function mapaAldeano() {
  const m = Array.from({ length: ALTO_ALDEANO }, () => Array(ANCHO_ALDEANO).fill('.'));
  const pon = (y, x0, x1, ch) => { for (let x = x0; x <= x1; x += 1) m[y][x] = ch; };
  const sim = (y, x0, x1, ch) => { pon(y, x0, x1, ch); pon(y, ANCHO_ALDEANO - 1 - x1, ANCHO_ALDEANO - 1 - x0, ch); }; // lo mismo en el lado contrario
  const filas = (y0, y1, x0, x1, ch) => { for (let y = y0; y <= y1; y += 1) sim(y, x0, x1, ch); };
  // Cabeza: pelo negro con flequillo, cinta del color de la ciudad, cara con ojos, nariz y boca
  sim(0, 11, 15, 'o'); sim(1, 9, 15, 'o'); filas(2, 3, 8, 15, 'o');
  filas(4, 5, 10, 15, 'b'); filas(4, 5, 8, 9, 'o');
  filas(6, 11, 8, 8, 'o'); filas(6, 16, 9, 15, 's');
  filas(6, 6, 9, 15, 'o'); // flequillo sobre la frente
  filas(9, 10, 12, 13, 'k'); filas(11, 11, 12, 13, 'd');
  filas(7, 8, 9, 10, 's'); pon(12, 15, 16, 'd');
  filas(16, 16, 11, 15, 'd'); filas(17, 17, 13, 15, 'd');
  // Manta crema anudada al hombro (nudo del color de la ciudad), brazos de piel tostada
  filas(18, 19, 7, 15, 'c'); filas(20, 31, 9, 15, 'c');
  pon(19, 20, 24, 'x'); pon(20, 20, 23, 'x'); pon(21, 21, 22, 'x');
  filas(21, 30, 5, 8, 's'); filas(21, 30, 5, 5, 'd'); filas(29, 31, 5, 8, 's');
  for (let y = 21; y <= 31; y += 5) { pon(y, 15, 16, 'e'); pon(y + 1, 15, 16, 'e'); }
  filas(32, 33, 9, 15, 'x'); // cinto con el ribete de la ciudad
  // Maxtlatl (paño) y piernas
  filas(34, 38, 12, 15, 'c'); pon(34, 15, 16, 'e'); filas(39, 40, 12, 15, 'x');
  filas(34, 43, 11, 14, 's'); filas(34, 43, 14, 14, 'd');
  filas(34, 38, 15, 16, 'c');
  // Sandalias claras con suela oscura
  filas(44, 46, 9, 14, 'r'); filas(47, 47, 9, 14, 't'); filas(44, 44, 9, 10, 't');
  // Coa: palo de cavar con la punta afilada, sujeto con la mano derecha
  for (let y = 12; y <= 44; y += 1) { m[y][27] = 'w'; m[y][28] = 'W'; }
  for (let x = 25; x <= 28; x += 1) { m[28][x] = 's'; m[29][x] = 's'; m[30][x] = 'd'; }
  m[11][27] = 'W'; m[10][27] = 'W'; m[44][27] = 'w'; m[45][27] = 'w';
  return m.map((f) => f.join(''));
}
const spritesAldeano = {};
export function spriteAldeano(bando) {
  if (spritesAldeano[bando]) return spritesAldeano[bando];
  const mapa = mapaAldeano();
  const colores = {
    o: '#1b1512', b: CIUDADES[bando].color, x: CIUDADES[bando].color, s: '#e2a468', d: '#b57a42', k: '#24160f',
    c: '#efe2c2', e: '#cbb88e', r: '#eadcb8', t: '#7a4a26', w: '#8a5a32', W: '#b07a45',
  };
  const w = mapa[0].length, h = mapa.length;
  const [c, g] = lienzo(w + 2, h + 2);
  const lleno = (x, y) => x >= 0 && y >= 0 && x < w && y < h && mapa[y][x] !== '.';
  g.fillStyle = TINTA; // contorno de un píxel alrededor de toda la figura
  for (let y = -1; y <= h; y += 1) for (let x = -1; x <= w; x += 1) if (!lleno(x, y) && (lleno(x - 1, y) || lleno(x + 1, y) || lleno(x, y - 1) || lleno(x, y + 1))) g.fillRect(x + 1, y + 1, 1, 1);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const ch = mapa[y][x]; if (ch !== '.') { g.fillStyle = colores[ch]; g.fillRect(x + 1, y + 1, 1, 1); } }
  spritesAldeano[bando] = c;
  return c;
}

// ---------------------------------------------------------------
// Iconos de los recursos (SVG sencillos para la barra de arriba y los botones)
// ---------------------------------------------------------------
const trazo = 'stroke="#24160f" stroke-width="1.6" stroke-linejoin="round"';
export const ICONOS = {
  comida: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 14c-1-5 3-9 8-8 4 1 5 5 3 8-2 3-9 5-11 0z" fill="#d9674e" ${trazo}/><circle cx="10" cy="11" r="2.2" fill="#f6d3c4" ${trazo}/><path d="M16 15l4 4" stroke="#24160f" stroke-width="3.4" stroke-linecap="round"/><path d="M16 15l4 4" stroke="#efe4cc" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  madera: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="8" width="18" height="9" rx="2" fill="#a8723e" ${trazo}/><ellipse cx="19" cy="12.5" rx="2.4" ry="4.5" fill="#e0b97c" ${trazo}/><path d="M6 11h8M6 14h6" stroke="#6e4322" stroke-width="1.2"/></svg>`,
  mineral: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19l3-9 4-6 3 5 6-2-2 12z" fill="#2b2433" ${trazo}/><path d="M7 10l4-6 1 7M14 9l6-2M11 11l-1 8" stroke="#8d6fd1" stroke-width="1.3" fill="none"/><path d="M8 12l2-3" stroke="#d9c8ff" stroke-width="1.4"/></svg>`,
  piedra: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18l3-8 6-4 6 3 3 9z" fill="#a5a09a" ${trazo}/><path d="M6 10l6 2 6-3M12 12l-1 6" stroke="#6f6a63" stroke-width="1.2" fill="none"/></svg>`,
  poblacion: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="#d9965b" ${trazo}/><path d="M4 21c0-5 3-8 8-8s8 3 8 8z" fill="#c2a05a" ${trazo}/></svg>`,
};

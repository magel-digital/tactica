// Dibujos de píxel generados en código (provisionales): texturas del terreno, árboles,
// figuras de las unidades, sombras, barras de vida y marcas. Para quién: la escena 3D y los paneles.
// Módulo: vista. No contiene reglas: solo dibuja lo que se le pide.

// ---------------------------------------------------------------
// Utilidades: lienzo de píxeles con contorno automático y números al azar repetibles
// ---------------------------------------------------------------

// Números al azar con semilla: el mismo dibujo sale igual cada vez.
function azar(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Rejilla de píxeles: cada celda es un color CSS o null (transparente).
class Lienzo {
  constructor(ancho, alto) {
    this.w = ancho;
    this.h = alto;
    this.p = Array.from({ length: alto }, () => Array(ancho).fill(null));
  }
  px(x, y, c) {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.p[y][x] = c;
  }
  rect(x, y, w, h, c) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c);
  }
  linea(x0, y0, x1, y1, c) {
    const pasos = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= pasos; i++) {
      this.px(Math.round(x0 + ((x1 - x0) * i) / pasos), Math.round(y0 + ((y1 - y0) * i) / pasos), c);
    }
  }
  circulo(cx, cy, r, c) {
    for (let y = -r; y <= r; y++) {
      for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.4) this.px(cx + x, cy + y, c);
    }
  }
  // Rellena un polígono (lista de [x, y]) línea a línea: sirve para alas y colas.
  poligono(pts, c) {
    const ys = pts.map((q) => q[1]);
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [xa, ya] = pts[i], [xb, yb] = pts[(i + 1) % pts.length];
        if ((ya <= y && yb > y) || (yb <= y && ya > y)) xs.push(xa + ((y - ya) * (xb - xa)) / (yb - ya));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) this.rect(Math.round(xs[k]), y, Math.round(xs[k + 1]) - Math.round(xs[k]) + 1, 1, c);
    }
  }
  // Rodea la figura con una línea oscura de 1 píxel (misma línea de dibujo para todas).
  contorno(c) {
    const salida = this.p.map((fila) => fila.slice());
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.p[y][x]) continue;
        const vecino = (this.p[y - 1] && this.p[y - 1][x]) || (this.p[y + 1] && this.p[y + 1][x]) || this.p[y][x - 1] || this.p[y][x + 1];
        if (vecino) salida[y][x] = c;
      }
    }
    this.p = salida;
  }
  aCanvas() {
    const lienzo = document.createElement('canvas');
    lienzo.width = this.w;
    lienzo.height = this.h;
    const ctx = lienzo.getContext('2d');
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.p[y][x]) {
          ctx.fillStyle = this.p[y][x];
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    return lienzo;
  }
}

// ---------------------------------------------------------------
// Texturas del terreno (16×16): cara de arriba y cara lateral de cada bloque
// ---------------------------------------------------------------

const PALETA_SUELO = {
  '.': ['#6fae4a', '#62a043', '#7fbd57', '#58933c'],
  B: ['#3f8040', '#366f37', '#4a9048', '#2e5f31'],
  C: ['#c2a24f', '#b39342', '#d1b25f', '#9c7e35'],
  R: ['#8d939c', '#7b818a', '#a0a6af', '#686e77'],
  A: ['#2f6fb5', '#3a7cc4', '#4a8fd6', '#245c9e'],
};

// Cara de arriba del bloque. variante (0, 1, 2) cambia el ruido para que no se vea repetido.
export function texturaSuperior(tipo, variante = 0) {
  const pal = PALETA_SUELO[tipo];
  const L = new Lienzo(16, 16);
  const r = azar(1000 + variante * 77 + tipo.charCodeAt(0));
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const n = r();
      L.px(x, y, n < 0.5 ? pal[0] : n < 0.8 ? pal[1] : n < 0.92 ? pal[2] : pal[3]);
    }
  }
  if (tipo === 'R') {
    // Bloques de piedra: juntas más oscuras.
    for (let x = 0; x < 16; x++) { L.px(x, 5, pal[3]); L.px(x, 11, pal[3]); }
    for (let y = 0; y < 5; y++) L.px(8, y, pal[3]);
    for (let y = 6; y < 11; y++) L.px(3, y, pal[3]);
    for (let y = 12; y < 16; y++) L.px(10, y, pal[3]);
  } else if (tipo === 'C') {
    // Terrazas: borde claro arriba y oscuro abajo.
    for (let x = 0; x < 16; x++) { L.px(x, 0, pal[2]); L.px(x, 15, pal[3]); }
  } else if (tipo === 'A') {
    // Fondo del agua con rayas de ola.
    for (let i = 0; i < 5; i++) {
      const y = 2 + i * 3, x = Math.floor(r() * 10);
      L.rect(x, y, 4, 1, pal[2]);
    }
  } else if (tipo === 'B') {
    for (let i = 0; i < 6; i++) L.rect(Math.floor(r() * 13), Math.floor(r() * 13), 3, 2, pal[3]);
  } else {
    for (let i = 0; i < 4; i++) L.px(Math.floor(r() * 16), Math.floor(r() * 16), '#8ccf62');
  }
  return L.aCanvas();
}

// Cara lateral del bloque: hierba arriba y tierra (o piedra) debajo.
export function texturaLateral(tipo) {
  const L = new Lienzo(16, 16);
  const r = azar(5000 + tipo.charCodeAt(0));
  const piedra = tipo === 'R';
  const agua = tipo === 'A';
  const base = piedra ? ['#7b818a', '#8d939c', '#686e77'] : agua ? ['#c9b27a', '#b89a62', '#9e8450'] : ['#7a5232', '#8a6040', '#5f3f26'];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const n = r();
      L.px(x, y, n < 0.6 ? base[0] : n < 0.85 ? base[1] : base[2]);
    }
  }
  if (piedra) {
    for (let x = 0; x < 16; x++) { L.px(x, 5, base[2]); L.px(x, 11, base[2]); }
    for (let y = 0; y < 5; y++) L.px(5, y, base[2]);
    for (let y = 6; y < 11; y++) L.px(11, y, base[2]);
  } else if (!agua) {
    const pal = PALETA_SUELO[tipo === 'C' ? 'C' : tipo === 'B' ? 'B' : '.'];
    for (let x = 0; x < 16; x++) {
      const hondo = 2 + (r() < 0.4 ? 1 : 0);
      for (let y = 0; y < hondo; y++) L.px(x, y, y === 0 ? pal[2] : pal[0]);
    }
  }
  return L.aCanvas();
}

// Superficie del agua (translúcida): se dibuja con transparencia y se desplaza para que parezca moverse.
export function texturaAgua() {
  const L = new Lienzo(16, 16);
  const r = azar(777);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) L.px(x, y, r() < 0.6 ? 'rgba(90,160,230,0.55)' : 'rgba(70,140,220,0.5)');
  for (let i = 0; i < 6; i++) {
    const y = 1 + i * 3, x = Math.floor(r() * 10);
    L.rect(x, y, 5, 1, 'rgba(235,248,255,0.85)');
    L.rect(x + 2, y + 1, 3, 1, 'rgba(235,248,255,0.5)');
  }
  return L.aCanvas();
}

// Casilla resaltada: borde claro y relleno suave. Se tiñe con el color del material.
export function texturaMarca() {
  const L = new Lienzo(16, 16);
  L.rect(0, 0, 16, 16, 'rgba(255,255,255,0.38)');
  for (let i = 0; i < 16; i++) {
    for (const [x, y] of [[i, 0], [i, 15], [0, i], [15, i]]) L.px(x, y, 'rgba(255,255,255,0.95)');
  }
  for (const [x, y] of [[1, 1], [14, 1], [1, 14], [14, 14]]) L.px(x, y, 'rgba(255,255,255,0.95)');
  return L.aCanvas();
}

// ---------------------------------------------------------------
// Árboles (16×24), sombra, aro de bando y aura
// ---------------------------------------------------------------

// Árbol de píxel para el bosque. variante 0 = pino, 1 = roble.
export function dibujarArbol(variante = 0) {
  const L = new Lienzo(16, 24);
  const verde = ['#2e6b34', '#3f8040', '#58a050', '#7cc36a'];
  L.rect(7, 17, 2, 6, '#6b4423');
  L.px(7, 18, '#4f3018');
  if (variante === 0) {
    for (let i = 0; i < 4; i++) {
      const y = 2 + i * 4, ancho = 3 + i * 2;
      L.rect(8 - Math.floor(ancho / 2), y, ancho, 4, verde[i % 2 ? 1 : 0]);
      L.rect(8 - Math.floor(ancho / 2), y, 1, 3, verde[2]);
    }
  } else {
    L.circulo(8, 9, 6, verde[1]);
    L.circulo(6, 7, 3, verde[2]);
    L.circulo(11, 12, 3, verde[0]);
    L.px(5, 6, verde[3]);
  }
  L.contorno('#17301b');
  return L.aCanvas();
}

// Sombra blanda en el suelo bajo cada figura.
export function dibujarSombra() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 2, 16, 16, 15);
  g.addColorStop(0, 'rgba(0,0,0,0.55)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  return c;
}

const COLOR_BANDO = { romanos: ['#f0bd3c', '#a52a2a'], mexicas: ['#2ee6d0', '#0d6b70'] };

// Aro bajo la figura con los colores de su bando (se ve de qué bando es sin tocarla).
export function dibujarAro(bando) {
  const L = new Lienzo(16, 16);
  const [claro, oscuro] = COLOR_BANDO[bando];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x - 7.5, y - 7.5);
      if (d > 7.6) continue;
      if (d > 6.2) L.px(x, y, claro);
      else if (d > 5.2) L.px(x, y, oscuro);
      else L.px(x, y, bando === 'romanos' ? 'rgba(200,40,40,0.35)' : 'rgba(20,200,190,0.35)');
    }
  }
  return L.aCanvas();
}

// Aura del mítico (rango 3): brillo redondo que late detrás de la figura.
export function dibujarAura(color) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 31);
  g.addColorStop(0, color + 'cc');
  g.addColorStop(0.6, color + '55');
  g.addColorStop(1, color + '00');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return c;
}

// ---------------------------------------------------------------
// Barra de vida (con marcas de rango) y números flotantes
// ---------------------------------------------------------------

// Dibuja la barra de vida sobre el lienzo `c` (36×7). Los rombos dorados indican el rango (2 → uno, 3 → dos).
export function pintarBarra(c, pv, pvMax, rango) {
  c.width = 36;
  c.height = 7;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 36, 7);
  ctx.fillStyle = '#10121a';
  ctx.fillRect(0, 0, 28, 7);
  ctx.fillStyle = '#4a1d22';
  ctx.fillRect(1, 1, 26, 5);
  const f = Math.max(0, Math.min(1, pv / pvMax));
  ctx.fillStyle = f > 0.5 ? '#4cd964' : f > 0.25 ? '#f2c230' : '#e8483c';
  ctx.fillRect(1, 1, Math.round(26 * f), 5);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(1, 1, Math.round(26 * f), 1);
  for (let i = 0; i < rango - 1; i++) {
    const x = 30 + i * 3;
    ctx.fillStyle = '#10121a';
    ctx.fillRect(x - 1, 2, 4, 4);
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(x, 3, 2, 2);
  }
}

// Texto flotante (daño, curación, avisos cortos) con borde oscuro.
export function dibujarTexto(texto, color = '#ffffff') {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  const fuente = 'bold 30px ui-monospace, Consolas, monospace';
  ctx.font = fuente;
  const ancho = Math.ceil(ctx.measureText(texto).width) + 12;
  c.width = ancho;
  c.height = 44;
  const ctx2 = c.getContext('2d');
  ctx2.font = fuente;
  ctx2.textAlign = 'center';
  ctx2.textBaseline = 'middle';
  ctx2.lineWidth = 6;
  ctx2.strokeStyle = '#10121a';
  ctx2.lineJoin = 'round';
  ctx2.strokeText(texto, ancho / 2, 23);
  ctx2.fillStyle = color;
  ctx2.fillText(texto, ancho / 2, 23);
  return c;
}

// ---------------------------------------------------------------
// Figuras de las unidades (24×32). Misma anatomía para todas; cambian arma, ropa y colores.
// ---------------------------------------------------------------

const PALETA = {
  romanos: { prim: '#b8282f', primOsc: '#80181e', sec: '#f0bd3c', secOsc: '#b0801c', metal: '#cfd6dd', metalOsc: '#808b97', piel: '#efbb92', pielOsc: '#c8906a', pelo: '#4b2b17', cuero: '#6e4624', claro: '#fff3d6' },
  mexicas: { prim: '#18a5a2', primOsc: '#0d6b70', sec: '#4cc96e', secOsc: '#26803f', metal: '#2b2b35', metalOsc: '#15151b', piel: '#d09566', pielOsc: '#a06c42', pelo: '#111118', cuero: '#7a4a26', claro: '#e9f7ef', rojo: '#d6462e' },
};
const GALON = '#ffd23f';
const TINTA = '#1a1420';

// Cuerpo base común: piernas, torso, brazos y cabeza. dy desplaza todo (el jinete va más alto).
function cuerpo(L, P, { dy = 0, piernas = true, tunica = P.prim, sombra = P.primOsc } = {}) {
  if (piernas) {
    L.rect(8, 21 + dy, 3, 6, P.piel);
    L.rect(13, 21 + dy, 3, 6, P.piel);
    L.rect(8, 27 + dy, 3, 3, P.cuero);
    L.rect(13, 27 + dy, 3, 3, P.cuero);
  }
  L.rect(8, 13 + dy, 8, 8, tunica);
  L.rect(8, 13 + dy, 1, 8, sombra);
  L.rect(8, 19 + dy, 8, 1, P.cuero);
  L.rect(6, 14 + dy, 2, 6, tunica);
  L.rect(16, 14 + dy, 2, 6, tunica);
  L.rect(6, 20 + dy, 2, 2, P.piel);
  L.rect(16, 20 + dy, 2, 2, P.piel);
  L.rect(9, 7 + dy, 6, 6, P.piel);
  L.rect(9, 12 + dy, 6, 1, P.pielOsc);
  L.px(10, 10 + dy, TINTA);
  L.px(13, 10 + dy, TINTA);
  L.rect(9, 6 + dy, 6, 2, P.pelo);
}

// Casco de metal con cimera de color.
function casco(L, P, cimera, dy = 0) {
  L.rect(8, 5 + dy, 8, 3, P.metal);
  L.rect(8, 8 + dy, 1, 2, P.metalOsc);
  L.rect(15, 8 + dy, 1, 2, P.metalOsc);
  L.rect(8, 5 + dy, 8, 1, P.metalOsc);
  L.rect(10, 3 + dy, 4, 2, cimera);
}

// Galones de rango: hombreras y uno o dos «V» doradas en el pecho.
function galones(L, rango, dy = 0) {
  if (rango < 2) return;
  L.rect(6, 13 + dy, 2, 2, GALON);
  L.rect(16, 13 + dy, 2, 2, GALON);
  const v = (y) => {
    L.px(9, y + dy, GALON); L.px(10, y + 1 + dy, GALON); L.px(11, y + 2 + dy, GALON);
    L.px(12, y + 2 + dy, GALON); L.px(13, y + 1 + dy, GALON); L.px(14, y + dy, GALON);
  };
  v(rango >= 3 ? 13 : 15);
  if (rango >= 3) v(16); // segunda V, más abajo
}

// Cada papel dibuja su silueta encima del cuerpo base.
const DIBUJO = {
  // Roma · Línea: casco con cimera y escudo rectangular grande.
  legionario(L, P, rango) {
    cuerpo(L, P);
    casco(L, P, P.prim);
    L.rect(18, 10, 1, 9, P.metal);
    L.rect(17, 19, 3, 1, P.sec);
    L.rect(1, 11, 7, 12, P.prim);
    L.rect(1, 11, 7, 1, P.sec); L.rect(1, 22, 7, 1, P.sec);
    L.rect(1, 11, 1, 12, P.sec); L.rect(7, 11, 1, 12, P.sec);
    L.rect(3, 15, 3, 3, P.sec);
    galones(L, rango);
  },
  // Roma · Lanza: lanza larga y escudo redondo pequeño.
  triario(L, P, rango) {
    cuerpo(L, P);
    casco(L, P, P.claro);
    L.rect(20, 3, 1, 27, P.cuero);
    L.rect(20, 0, 1, 3, P.metal);
    L.px(19, 3, P.metal); L.px(21, 3, P.metal);
    L.rect(17, 17, 3, 2, P.prim);
    L.circulo(4, 17, 3, P.metal);
    L.circulo(4, 17, 1, P.sec);
    galones(L, rango);
  },
  // Roma · Proyectil: gorro frigio, arco grande a un lado y carcaj.
  arquero(L, P, rango) {
    cuerpo(L, P, { tunica: P.cuero, sombra: '#4f3018' });
    L.rect(9, 5, 6, 3, P.prim);
    L.rect(14, 3, 2, 3, P.prim);
    L.rect(15, 2, 2, 2, P.primOsc);
    for (let y = 5; y <= 28; y++) L.px(1 + Math.floor(Math.abs(y - 16.5) / 4.6), y, P.cuero);
    L.rect(4, 5, 1, 24, P.claro);
    L.rect(16, 9, 2, 6, P.primOsc);
    L.px(16, 8, P.claro); L.px(17, 8, P.claro);
    galones(L, rango);
  },
  // Roma · Móvil: jinete sobre caballo, con lanza corta. Rango 3 (Dioscuro): caballo blanco y armadura dorada.
  jinete(L, P, rango) {
    const mitico = rango >= 3;
    const pelaje = mitico ? '#f6f6f2' : '#8b5a2b';
    const sombra = mitico ? '#c9cfd8' : '#6a4120';
    L.rect(4, 16, 15, 7, pelaje);
    L.rect(4, 21, 15, 2, sombra);
    L.rect(17, 11, 4, 7, pelaje);
    L.rect(18, 9, 5, 4, pelaje);
    L.rect(21, 12, 2, 3, sombra);
    L.px(19, 8, sombra); L.px(21, 8, sombra);
    L.px(20, 10, TINTA);
    L.rect(16, 11, 1, 6, mitico ? '#e9c75a' : '#3a2412');
    L.rect(1, 16, 3, 3, mitico ? '#e9c75a' : '#3a2412');
    L.rect(0, 18, 2, 5, mitico ? '#e9c75a' : '#3a2412');
    for (const x of [5, 8, 14, 17]) { L.rect(x, 23, 2, 6, pelaje); L.rect(x, 28, 2, 2, TINTA); }
    L.rect(8, 15, 6, 6, P.prim);
    L.rect(8, 15, 6, 1, P.sec);
    cuerpo(L, P, { dy: -4, piernas: false, tunica: mitico ? P.sec : P.prim, sombra: mitico ? P.secOsc : P.primOsc });
    casco(L, P, mitico ? P.sec : P.prim, -4);
    L.rect(3, 0, 1, 17, P.cuero);
    L.rect(3, -1, 1, 3, P.metal);
    L.rect(4, 12, 3, 2, mitico ? P.sec : P.prim);
    if (mitico) {
      L.rect(9, -1, 6, 1, P.sec); // penacho alto
      L.px(11, -1, P.claro);
      for (const [x, y] of [[11, 0], [12, 0], [11, 1], [12, 1]]) L.px(x, y, P.claro); // estrella
    }
    galones(L, rango, -4);
  },
  // Roma · Apoyo: cimera transversal ancha y estandarte (vexillum).
  centurion(L, P, rango) {
    cuerpo(L, P, { tunica: P.metal, sombra: P.metalOsc });
    L.rect(8, 5, 8, 3, P.metal);
    L.rect(8, 8, 1, 2, P.metalOsc); L.rect(15, 8, 1, 2, P.metalOsc);
    L.rect(4, 3, 16, 2, P.prim);
    L.rect(4, 3, 16, 1, P.primOsc);
    L.rect(8, 16, 8, 2, P.prim);
    L.rect(20, 2, 1, 27, P.cuero);
    L.rect(17, 2, 6, 1, P.sec);
    L.rect(18, 3, 4, 7, P.prim);
    L.rect(19, 5, 2, 2, P.sec);
    L.rect(17, 14, 3, 2, P.metal);
    galones(L, rango);
  },
  // Mexicas · Línea: penacho de plumas, escudo redondo con jade y maza con filos de obsidiana.
  guerrero(L, P, rango) {
    const jaguar = rango >= 2;
    const nahual = rango >= 3;
    cuerpo(L, P, jaguar ? { tunica: '#e0983a', sombra: '#a8691f' } : {});
    if (jaguar) {
      L.rect(8, 4, 8, 4, '#e0983a');
      L.px(8, 3, '#e0983a'); L.px(15, 3, '#e0983a');
      L.px(9, 5, '#2a1a10'); L.px(13, 6, '#2a1a10');
      for (const [x, y] of [[9, 15], [12, 14], [14, 17], [10, 18], [7, 16]]) L.px(x, y, '#2a1a10');
      L.px(10, 10, nahual ? '#7dff9b' : TINTA); L.px(13, 10, nahual ? '#7dff9b' : TINTA);
      if (nahual) {
        // Mítico: piel de jaguar de pies a cabeza, orejas grandes, colmillos, ojos de jade y llamas del espíritu.
        L.rect(8, 21, 3, 6, '#e0983a'); L.rect(13, 21, 3, 6, '#e0983a');
        L.px(9, 23, '#2a1a10'); L.px(14, 25, '#2a1a10'); L.px(9, 26, '#2a1a10');
        L.rect(6, 14, 2, 8, '#e0983a'); L.rect(16, 14, 2, 8, '#e0983a');
        L.rect(7, 3, 10, 5, '#e0983a');
        L.rect(6, 1, 3, 4, '#e0983a'); L.rect(15, 1, 3, 4, '#e0983a');
        L.px(7, 2, '#2a1a10'); L.px(16, 2, '#2a1a10');
        L.rect(9, 8, 6, 4, '#e0983a');
        L.px(9, 9, '#7dff9b'); L.px(10, 9, '#7dff9b'); L.px(13, 9, '#7dff9b'); L.px(14, 9, '#7dff9b');
        L.px(10, 12, '#ffffff'); L.px(13, 12, '#ffffff'); L.rect(11, 11, 2, 1, '#2a1a10');
        L.linea(16, 26, 22, 22, '#e0983a'); L.linea(22, 22, 22, 17, '#e0983a'); L.px(22, 16, '#2a1a10');
        L.linea(4, 11, 4, 8, '#7dff9b'); L.linea(19, 11, 19, 8, '#7dff9b'); L.px(3, 9, '#7dff9b'); L.px(20, 9, '#7dff9b');
      }
    } else {
      for (let i = 0; i < 5; i++) L.rect(8 + i * 2, 3 - (i % 2), 1, 4 + (i % 2), i % 2 ? P.sec : P.prim);
      L.rect(8, 6, 8, 1, P.sec);
    }
    L.circulo(4, 17, 4, P.prim);
    L.circulo(4, 17, 2, P.sec);
    L.px(4, 17, P.claro);
    L.rect(19, 8, 2, 14, P.cuero);
    for (let y = 8; y <= 20; y += 2) { L.px(18, y, P.metal); L.px(21, y + 1, P.metal); }
    galones(L, rango);
  },
  // Mexicas · Lanza: coraza de algodón, cinta en la frente y lanza con plumas.
  lancero(L, P, rango) {
    cuerpo(L, P, { tunica: P.claro, sombra: '#b8d6c4' });
    L.rect(8, 15, 8, 1, P.prim); L.rect(8, 17, 8, 1, P.prim);
    L.rect(9, 6, 6, 2, P.pelo);
    L.rect(9, 6, 6, 1, P.sec);
    L.px(15, 4, P.rojo); L.px(15, 5, P.rojo);
    L.rect(20, 4, 1, 26, P.cuero);
    L.rect(20, 0, 1, 4, P.metal);
    L.px(19, 5, P.prim); L.px(21, 5, P.prim); L.px(19, 6, P.sec); L.px(21, 6, P.sec);
    L.rect(17, 17, 3, 2, P.claro);
    L.circulo(4, 18, 3, P.prim);
    L.px(4, 18, P.sec);
    galones(L, rango);
  },
  // Mexicas · Proyectil: lanzadardos (átlatl) levantado con el dardo listo y plumas en la cabeza.
  lanzador(L, P, rango) {
    cuerpo(L, P);
    L.rect(9, 6, 6, 2, P.pelo);
    L.rect(9, 6, 6, 1, P.rojo);
    L.rect(7, 2, 1, 5, P.sec); L.rect(8, 1, 1, 5, P.prim); L.rect(6, 3, 1, 4, P.prim);
    L.rect(16, 8, 2, 7, P.prim);
    L.rect(17, 7, 2, 2, P.piel);
    L.linea(18, 9, 23, 0, P.cuero);
    L.px(23, 0, P.metal); L.px(22, 1, P.metal);
    L.rect(18, 6, 1, 4, P.cuero);
    L.rect(2, 15, 3, 9, P.cuero);
    L.px(2, 14, P.metal); L.px(4, 14, P.metal);
    galones(L, rango);
  },
  // Roma · Magia: toga blanca con banda roja, cabeza cubierta con el manto y lituus (báculo curvo) con chispas.
  augur(L, P, rango) {
    const toga = P.claro, sombra = '#cfc3a6';
    L.rect(7, 13, 10, 16, toga);
    L.rect(7, 13, 1, 16, sombra);
    L.rect(7, 27, 10, 2, P.prim);
    for (let i = 0; i < 9; i++) { L.px(8 + i, 14 + i, P.prim); L.px(9 + i, 14 + i, P.primOsc); } // banda cruzada
    L.rect(5, 14, 2, 6, toga); L.rect(17, 14, 2, 6, toga);
    L.rect(5, 20, 2, 2, P.piel); L.rect(17, 17, 3, 2, P.piel);
    L.rect(9, 7, 6, 6, P.piel);
    L.rect(9, 12, 6, 1, P.pielOsc);
    L.px(10, 10, TINTA); L.px(13, 10, TINTA);
    L.rect(8, 5, 8, 3, toga); L.rect(8, 8, 1, 4, toga); L.rect(15, 8, 1, 4, toga); // manto sobre la cabeza
    L.rect(8, 5, 8, 1, P.sec);
    L.rect(20, 7, 1, 23, '#8a5a2b');
    for (const [x, y] of [[20, 6], [20, 5], [21, 4], [22, 4], [23, 5], [23, 6], [22, 7], [21, 7]]) L.px(x, y, P.sec); // lituus
    L.px(22, 5, '#ffffff');
    for (const [x, y] of [[22, 1], [17, 2], [19, 0], [18, 5]]) L.px(x, y, '#fff3a0'); // chispas del rayo
    galones(L, rango);
  },
  // Roma · Lanza voladora: caballo alado blanco, alas grandes, jinete con casco y lanza de caballería adelantada.
  pegaso(L, P, rango) {
    const blanco = '#f6f6f2', sombra = '#c9cfd8', pluma = '#b8c4e0', crin = '#9fc8ff';
    L.poligono([[1, 2], [11, 13], [9, 19], [3, 16], [0, 9]], blanco);
    for (const [x, y] of [[9, 17], [8, 18]]) { L.linea(x, y, 1, 9, pluma); L.linea(x, y, 3, 15, pluma); L.linea(x, y, 2, 4, pluma); }
    for (const [x, y] of [[3, 16], [5, 17], [7, 18], [1, 11]]) L.px(x, y, pluma);
    L.rect(5, 18, 13, 6, blanco);
    L.rect(5, 22, 13, 2, sombra);
    L.rect(15, 13, 3, 7, blanco);
    L.rect(17, 12, 5, 4, blanco);
    L.rect(20, 14, 2, 3, sombra);
    L.px(18, 11, sombra); L.px(20, 11, sombra);
    L.px(19, 13, TINTA);
    L.rect(14, 12, 1, 7, crin);
    L.rect(1, 19, 4, 3, crin); L.rect(0, 22, 2, 4, crin); L.rect(2, 24, 2, 2, crin);
    L.linea(15, 23, 19, 27, blanco); L.linea(16, 23, 20, 27, blanco); L.px(19, 28, TINTA); L.px(20, 28, TINTA);
    L.linea(8, 23, 5, 27, blanco); L.linea(9, 23, 6, 27, blanco); L.px(5, 28, TINTA); L.px(6, 28, TINTA);
    cuerpo(L, P, { dy: -3, piernas: false });
    casco(L, P, P.prim, -3);
    L.rect(21, 1, 1, 11, P.cuero); L.rect(21, -1, 1, 3, P.metal);
    L.rect(16, 15, 5, 2, P.piel);
    galones(L, rango, -3);
  },
  // Roma · Hacha: casco, mochila con manta, delantal de cuero y dolabra (hacha por un lado y pico por el otro).
  zapador(L, P, rango) {
    cuerpo(L, P);
    casco(L, P, '#7b818a');
    L.rect(4, 13, 3, 7, P.cuero); L.rect(4, 13, 3, 2, P.claro);
    L.rect(9, 16, 6, 5, P.cuero);
    L.rect(19, 6, 1, 24, P.cuero);
    L.rect(19, 4, 1, 3, P.metalOsc);
    L.rect(20, 2, 3, 6, P.metal); L.rect(22, 2, 1, 6, '#ffffff'); L.rect(20, 2, 1, 6, P.metalOsc);
    L.rect(16, 4, 3, 1, P.metal); L.px(15, 5, P.metal);
    L.rect(17, 17, 3, 2, P.piel);
    galones(L, rango);
  },
  // Mexicas · Hacha montada: guerrero sobre un jaguar manchado, con escudo redondo y maza de guerra levantada.
  jaguar(L, P, rango) {
    const pelo = '#e0983a', clara = '#f6d28a', mancha = '#2a1a10';
    L.linea(3, 21, 1, 19, pelo); L.linea(1, 19, 1, 17, pelo); L.linea(2, 17, 3, 16, pelo); L.px(3, 16, mancha); L.px(2, 17, mancha);
    L.rect(3, 19, 15, 6, pelo);
    L.rect(3, 24, 15, 1, clara);
    for (const x of [4, 7, 13, 16]) { L.rect(x, 25, 2, 4, pelo); L.rect(x, 28, 3, 2, clara); }
    L.rect(16, 18, 6, 5, pelo);
    L.rect(17, 16, 2, 2, pelo); L.rect(20, 16, 2, 2, pelo); L.px(17, 16, mancha); L.px(21, 16, mancha);
    L.rect(20, 20, 3, 3, clara);
    L.px(22, 20, TINTA); L.px(19, 19, '#fff29a'); L.px(20, 19, TINTA); L.px(21, 22, TINTA); L.px(21, 23, '#ffffff');
    for (const [x, y] of [[6, 20], [9, 23], [12, 21], [15, 20], [5, 23], [14, 24], [17, 19], [10, 20]]) L.px(x, y, mancha);
    L.rect(10, 19, 3, 5, P.piel); L.rect(10, 23, 3, 1, P.cuero);
    cuerpo(L, P, { dy: -3, piernas: false });
    for (let i = 0; i < 5; i++) L.rect(8 + i * 2, i % 2 ? 0 : 1, 1, i % 2 ? 5 : 4, i % 2 ? P.sec : P.prim);
    L.rect(8, 3, 8, 1, P.sec);
    L.circulo(5, 14, 3, P.prim); L.circulo(5, 14, 1, P.sec);
    L.linea(18, 16, 21, 5, P.cuero);
    L.circulo(21, 4, 2, '#9aa0aa');
    for (const [x, y] of [[21, 1], [18, 4], [23, 4], [19, 2], [23, 2]]) L.px(x, y, mancha);
    if (rango >= 2) L.rect(16, 18, 1, 5, '#ffd23f');
    galones(L, rango, -3);
  },
  // Mexicas · Magia: máscara de anteojeras azul lluvia, túnica con olas y bastón en zigzag (rayo y agua).
  tlaloc(L, P, rango) {
    const azul = '#3b82d6', azulOsc = '#245aa3', celeste = '#b9e3ff';
    L.rect(7, 13, 10, 16, azul);
    L.rect(7, 13, 1, 16, azulOsc);
    for (let x = 7; x < 17; x += 2) { L.px(x, 22, celeste); L.px(x + 1, 23, celeste); L.px(x, 25, celeste); L.px(x + 1, 26, celeste); }
    L.rect(7, 27, 10, 2, P.sec);
    L.rect(5, 14, 2, 6, azul); L.rect(17, 14, 2, 6, azul);
    L.rect(5, 20, 2, 2, P.piel); L.rect(17, 17, 3, 2, P.piel);
    L.rect(9, 7, 6, 6, '#4a90e2');
    for (const cx of [10, 13]) {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) L.px(cx + dx, 10 + dy, '#ffe27a');
      L.px(cx, 10, TINTA);
    }
    L.rect(10, 12, 4, 1, '#10213b'); L.px(10, 12, '#ffffff'); L.px(13, 12, '#ffffff');
    L.rect(7, 4, 10, 2, P.sec);
    for (let i = 0; i < 6; i++) L.rect(6 + i * 2, 0 + (i % 2) * 2 + 1, 2, 4, i % 2 ? celeste : P.sec);
    const zig = [[21, 29], [20, 26], [21, 23], [20, 20], [21, 17], [20, 14], [21, 11], [20, 8], [21, 5]];
    for (let i = 0; i + 1 < zig.length; i++) L.linea(...zig[i], ...zig[i + 1], celeste);
    L.rect(20, 1, 3, 3, '#ffffff'); L.px(19, 2, celeste); L.px(23, 2, celeste); L.px(21, 0, celeste);
    for (const [x, y] of [[3, 6], [3, 7], [2, 12], [2, 13], [22, 12]]) L.px(x, y, celeste); // gotas de lluvia
    galones(L, rango);
  },
  // Mexicas · Lanza voladora: águila gigante de alas abiertas con jinete de casco de águila y lanza de obsidiana.
  aguila(L, P, rango) {
    const oscuro = '#6b4a2b', medio = '#8a6238', claro = '#d9c9a0', blanco = '#f4f1e6', oro = '#f2c230';
    L.poligono([[1, 2], [11, 13], [9, 19], [3, 16], [0, 9]], oscuro);
    for (const [x, y] of [[9, 17], [8, 18]]) { L.linea(x, y, 1, 9, medio); L.linea(x, y, 3, 15, medio); L.linea(x, y, 2, 4, medio); }
    for (const [x, y] of [[3, 16], [5, 17], [7, 18], [1, 11], [0, 9]]) L.px(x, y, claro);
    L.poligono([[5, 19], [0, 22], [0, 27], [5, 24]], oscuro);
    L.linea(5, 21, 1, 23, claro); L.linea(5, 23, 1, 26, claro);
    L.rect(5, 18, 12, 6, medio);
    L.rect(6, 22, 10, 2, claro);
    L.rect(15, 15, 4, 6, blanco); L.rect(16, 15, 5, 5, blanco);
    L.rect(20, 17, 3, 2, oro); L.px(22, 19, oro); L.px(22, 20, oro);
    L.px(18, 17, TINTA); L.px(17, 16, '#c9c4b0');
    for (const x of [8, 12]) { L.rect(x, 24, 2, 3, oro); L.px(x - 1, 27, oro); L.px(x + 2, 27, oro); }
    cuerpo(L, P, { dy: -4, piernas: false, tunica: '#7a5230', sombra: '#583a20' });
    L.rect(9, 17, 3, 3, P.piel);
    L.rect(8, 1, 8, 4, '#7a5230'); L.rect(7, 2, 1, 4, '#7a5230'); L.rect(16, 2, 1, 4, '#7a5230');
    L.rect(10, 5, 4, 2, oro);
    L.rect(11, 0, 2, 1, blanco);
    L.rect(21, 0, 1, 14, P.cuero);
    L.rect(20, -1, 3, 4, '#9aa0aa'); L.px(21, 0, '#ffffff'); L.px(20, 3, P.prim); L.px(22, 3, P.sec);
    L.rect(17, 13, 5, 2, P.piel);
    galones(L, rango, -4);
  },
  // Mexicas · Espada: cabeza rapada con cresta, pintura en la cara y macuahuitl grande con filos de obsidiana.
  cuachic(L, P, rango) {
    cuerpo(L, P, { tunica: P.rojo, sombra: '#9c2f1c' });
    L.rect(9, 6, 6, 2, P.piel);
    L.rect(11, 2, 2, 5, P.pelo); L.px(11, 1, P.rojo); L.px(12, 1, P.rojo);
    L.rect(9, 11, 6, 1, '#2e6ad6');
    L.rect(6, 14, 2, 6, P.piel); L.rect(16, 14, 2, 6, P.piel);
    L.rect(8, 19, 8, 1, P.sec);
    L.rect(19, 3, 3, 22, '#b8864b'); L.rect(19, 3, 1, 22, '#8c5f2c'); L.px(20, 3, '#b8864b');
    for (let y = 4; y <= 23; y += 2) { L.px(18, y, '#15151b'); L.px(22, y + 1, '#15151b'); L.px(18, y + 1, '#ffffff'); }
    L.rect(20, 25, 1, 5, P.cuero);
    L.rect(17, 19, 3, 2, P.piel);
    galones(L, rango);
  },
  // Mexicas · Apoyo: tocado alto de plumas, túnica larga y bastón con piedra de jade.
  sacerdote(L, P, rango) {
    L.rect(7, 13, 10, 16, P.claro);
    L.rect(7, 13, 1, 16, '#b8d6c4');
    L.rect(7, 26, 10, 3, P.prim);
    for (let x = 7; x < 17; x += 2) L.px(x, 25, P.sec);
    L.rect(5, 14, 2, 6, P.claro); L.rect(17, 14, 2, 6, P.claro);
    L.rect(5, 20, 2, 2, P.piel); L.rect(17, 20, 2, 2, P.piel);
    L.rect(9, 7, 6, 6, P.piel);
    L.rect(9, 6, 6, 2, P.pelo);
    L.px(10, 10, TINTA); L.px(13, 10, TINTA);
    L.rect(9, 11, 6, 1, P.rojo);
    L.rect(7, 4, 10, 2, P.sec);
    for (let i = 0; i < 6; i++) L.rect(6 + i * 2, 0 + (i % 2) * 2 + (i === 2 || i === 3 ? -1 : 0) + 1, 2, 4, i % 2 ? P.prim : P.sec);
    L.rect(20, 5, 1, 25, P.cuero);
    L.rect(19, 2, 3, 3, P.sec);
    L.px(20, 3, P.claro);
    L.px(18, 3, '#9aa0aa'); L.px(22, 3, '#9aa0aa'); L.px(20, 1, '#9aa0aa'); // maza de guerra: cabeza con pinchos
    L.rect(17, 17, 3, 2, P.claro);
    galones(L, rango, 0);
  },
};

// Tipos de unidad que tienen dibujo propio (las pruebas comprueban que están todas las de datos.js).
export const FIGURAS_PROPIAS = Object.keys(DIBUJO);

// Figura de reserva para unidades nuevas que aún no tengan dibujo propio (cuerpo base con casco).
function dibujoGenerico(L, P, rango) {
  cuerpo(L, P);
  casco(L, P, P.sec);
  L.rect(18, 12, 1, 8, P.metal);
  galones(L, rango);
}

const cacheFiguras = new Map();

// Figura de una unidad según su tipo, bando y rango. Devuelve un lienzo (se guarda en memoria).
export function dibujarFigura({ tipo, bando, rango = 1 }) {
  const clave = `${tipo}:${rango}`;
  if (cacheFiguras.has(clave)) return cacheFiguras.get(clave);
  const L = new Lienzo(24, 32);
  (DIBUJO[tipo] ?? dibujoGenerico)(L, PALETA[bando], rango);
  L.contorno(TINTA);
  const c = L.aCanvas();
  cacheFiguras.set(clave, c);
  return c;
}

// ---------------------------------------------------------------
// Iconos pequeños (12×12) de categoría de arma y de forma de moverse, para las fichas y la ayuda
// ---------------------------------------------------------------
const ICONOS_ARMA = {
  espada(L) {
    L.linea(10, 1, 4, 7, '#e6ecf2'); L.linea(11, 2, 5, 8, '#9aa6b4');
    L.linea(2, 5, 6, 9, '#e0a516');
    L.linea(3, 8, 1, 10, '#8a5a2b'); L.px(0, 11, '#e0a516');
  },
  lanza(L) {
    L.linea(1, 10, 8, 3, '#8a5a2b'); L.linea(2, 11, 9, 4, '#6b4423');
    L.px(10, 1, '#e6ecf2'); L.px(9, 1, '#9aa6b4'); L.px(10, 2, '#e6ecf2'); L.px(9, 2, '#9aa6b4'); L.px(11, 0, '#ffffff'); L.px(9, 3, '#9aa6b4'); L.px(10, 3, '#9aa6b4');
  },
  hacha(L) {
    L.linea(2, 10, 8, 4, '#8a5a2b'); L.linea(3, 11, 9, 5, '#6b4423');
    L.rect(6, 1, 5, 5, '#cfd6dd'); L.rect(10, 1, 1, 5, '#ffffff'); L.rect(6, 1, 1, 5, '#808b97'); L.px(6, 1, '#cfd6dd');
  },
  distancia(L) {
    for (const [x, y] of [[4, 1], [3, 2], [2, 3], [2, 4], [1, 5], [1, 6], [2, 7], [2, 8], [3, 9], [4, 10]]) L.px(x, y, '#a8703a');
    L.linea(5, 1, 5, 10, '#f3ecd0');
    L.linea(1, 5, 11, 5, '#e6ecf2'); L.px(10, 4, '#9aa6b4'); L.px(10, 6, '#9aa6b4'); L.px(11, 5, '#ffffff'); L.px(1, 4, '#d6462e'); L.px(1, 6, '#d6462e');
  },
  magia(L) {
    L.linea(6, 0, 6, 11, '#9fd0ff'); L.linea(0, 6, 11, 6, '#9fd0ff');
    L.linea(2, 2, 10, 10, '#c58bff'); L.linea(10, 2, 2, 10, '#c58bff');
    L.rect(5, 5, 3, 3, '#ffffff');
  },
};
const ICONOS_FORMA = {
  pie(L) {
    L.rect(3, 1, 4, 6, '#a8703a'); L.rect(3, 7, 7, 3, '#a8703a'); L.rect(3, 10, 7, 1, '#4a2f17'); L.rect(3, 1, 1, 6, '#c98e54');
  },
  acorazado(L) {
    L.rect(2, 1, 8, 6, '#cfd6dd'); L.rect(3, 7, 6, 1, '#cfd6dd'); L.rect(4, 8, 4, 1, '#cfd6dd'); L.rect(5, 9, 2, 1, '#cfd6dd');
    L.rect(2, 1, 8, 1, '#ffffff'); L.rect(5, 2, 2, 8, '#d8353c'); L.rect(3, 4, 6, 2, '#d8353c');
  },
  montado(L) {
    for (const [x, y, w] of [[2, 1, 3], [2, 2, 3], [2, 3, 3], [2, 4, 3], [2, 5, 3], [2, 6, 3], [3, 7, 3], [4, 8, 4], [6, 7, 3], [7, 6, 3], [7, 5, 3], [7, 4, 3], [7, 3, 3], [7, 2, 3], [7, 1, 3]]) L.rect(x, y, w, 1, '#cfd6dd');
    L.rect(2, 1, 1, 7, '#ffffff'); L.rect(7, 1, 1, 7, '#ffffff');
    for (const [x, y] of [[3, 3], [8, 3], [3, 5], [8, 5]]) L.px(x, y, '#4a4f58');
  },
  volador(L) {
    L.poligono([[1, 1], [10, 6], [9, 11], [3, 8], [0, 5]], '#f4f6fb');
    L.linea(9, 10, 2, 4, '#9fb2d8'); L.linea(9, 10, 3, 7, '#9fb2d8'); L.linea(9, 10, 6, 3, '#9fb2d8');
  },
};
function iconoDesde(tabla, nombre) {
  const L = new Lienzo(12, 12);
  (tabla[nombre] ?? (() => {}))(L);
  L.contorno(TINTA);
  return L.aCanvas();
}
// Icono de la categoría de arma (espada, lanza, hacha, distancia, magia).
export const dibujarIconoArma = (categoria) => iconoDesde(ICONOS_ARMA, categoria);
// Icono de la forma de moverse (pie, acorazado, montado, volador).
export const dibujarIconoForma = (forma) => iconoDesde(ICONOS_FORMA, forma);

// Color del aura de los míticos (según el bando).
export function colorAura(bando) {
  return bando === 'romanos' ? '#ffd23f' : '#4cff9b';
}

// Colores de cada bando para la interfaz.
export const COLORES_BANDO = COLOR_BANDO;

// Escenario dibujado de la ciudad mexica: pinta, de una vez y en una capa aparte, el suelo (hierba con zonas de matas y flores, hierba oscura bajo los bosques),
// la tierra pisada bajo los edificios, la orilla del agua y el decorado suelto. Para quién: quien juega (solo aspecto,
// no cambia ninguna regla). Módulo: Conquista · ciudad mexica (pantalla).
// Fase 11. Todo sale de los dibujos esc-*.webp (ver tools/preparar-escenario.py). Lo que se mueve o tiene que ir delante/detrás de unidades (agua con
// movimiento, árboles del bosque, árboles sueltos) lo pinta mapa-vista.js en cada cuadro; lo demás queda fijo en la capa.
// Fase 13: el mapa pasa a 32×60 casillas, así que la capa fija ya no es una sola imagen: se pinta por TROZOS (cada trozo es un cuadrado de TROZO casillas) y
// solo los que se ven (ver mapa-vista.js). Además se quita el marco de selva: el mapa acaba limpio en su borde y fuera queda un color oscuro liso.
// Fase 14 (pantalla): lo que no cambia de un trozo a otro (lista de decorado, tramos de orilla, manchas de tierra aclaradas) se calcula UNA vez y se guarda; antes cada trozo
// recorría el mapa entero y rehacía esos dibujos, y por eso el mapa daba tirones al pintar un trozo nuevo.
import { FILAS, COLUMNAS } from '../../conquista/ciudad/index.js';

export const MARGEN = 0; // fase 13: sin marco de selva; el mapa acaba en su borde
export const TROZO = 8;  // casillas de lado de cada trozo de la capa fija
// Nombres (sin «esc-» ni «.webp») de todos los dibujos que usa el escenario: el catálogo los carga como texturas.
export const DIBUJOS_ESCENARIO = [
  'hierba-lisa', 'hierba-matas', 'hierba-flores', 'hierba-bosque', 'tierra', 'agua', 'tierra-mancha', 'tierra-mancha-larga', 'orilla', 'orilla-esquina', 'rocas-agua', 'juncos',
  'arbol-ahuehuete', 'arbol-encino', 'arbol-pino', 'arbol-flor', 'bosque-5', 'bosque-3', 'maguey', 'nopal', 'tronco', 'sombra',
  ...[1, 2, 3, 4, 5, 6].map((n) => `matas-${n}`), ...[1, 2, 3, 4, 5, 6].map((n) => `flores-${n}`), ...[1, 2, 3, 4].map((n) => `arbustos-${n}`), ...[1, 2, 3, 4, 5, 6].map((n) => `piedras-${n}`),
];

// Número «al azar» siempre igual para los mismos tres números (así el escenario es el mismo cada vez que se abre la misma partida).
export const hash = (f, c, k = 0) => { let h = (f * 73856093) ^ (c * 19349663) ^ (k * 83492791); h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// Rellena un rectángulo repitiendo una textura (alineada con el mundo, para que las zonas distintas encajen).
function teselar(g, im, x0, y0, w, h, lado) {
  for (let y = Math.floor(y0 / lado) * lado; y < y0 + h; y += lado) for (let x = Math.floor(x0 / lado) * lado; x < x0 + w; x += lado) g.drawImage(im, Math.round(x), Math.round(y), Math.ceil(lado) + 1, Math.ceil(lado) + 1);
}
// Mancha de bordes suaves hecha con una textura: se dibuja la textura en un lienzo pequeño, se recorta con un degradado ovalado y se pega.
const manchasHechas = new WeakMap(); // dibujo → { clave → lienzo }: las manchas que se repiten igual (bajo cada bosque) se hacen solo una vez por posición de la textura
function mancha(g, im, cx, cy, rx, ry, giro, lado, alfa = 1, guardar = false) {
  const r = Math.max(rx, ry), w = Math.ceil(r * 2);
  let t2 = null, clave = '';
  if (guardar) { // la mancha solo depende de dónde cae la textura (módulo `lado`): son pocas variantes y se reutilizan
    clave = `${rx}|${ry}|${giro}|${lado}|${(((cx - r) % lado + lado) % lado).toFixed(2)}|${(((cy - r) % lado + lado) % lado).toFixed(2)}`;
    t2 = manchasHechas.get(im)?.get(clave) ?? null;
  }
  if (!t2) {
    t2 = document.createElement('canvas'); t2.width = w; t2.height = w; const p = t2.getContext('2d');
    p.translate(-(cx - r), -(cy - r)); teselar(p, im, cx - r, cy - r, w, w, lado); p.setTransform(1, 0, 0, 1, 0, 0);
    p.globalCompositeOperation = 'destination-in';
    p.translate(r, r); p.rotate(giro); p.scale(rx / r, ry / r);
    const gr = p.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.92)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    p.fillStyle = gr; p.fillRect(-r, -r, r * 2, r * 2);
    if (guardar) { if (!manchasHechas.has(im)) manchasHechas.set(im, new Map()); manchasHechas.get(im).set(clave, t2); }
  }
  g.globalAlpha = alfa; g.drawImage(t2, cx - r, cy - r); g.globalAlpha = 1;
}
// Dibuja un recorte centrado en x y apoyado en y (con espejo opcional) y de un ancho dado.
function sprite(g, im, x, y, ancho, espejo = false, giro = 0, apoyo = 1) {
  if (!im) return;
  const h = ancho * im.height / im.width;
  g.save(); g.translate(x, y); if (giro) g.rotate(giro); if (espejo) g.scale(-1, 1);
  g.drawImage(im, -ancho / 2, -h * apoyo, ancho, h); g.restore();
}

// ¿Hay agua en esa casilla? ¿Hay tierra (dentro del mapa y sin agua)?
const esAgua = (e, f, c) => e.mapa[f]?.[c] === 'A';
const esTierra = (e, f, c) => e.mapa[f]?.[c] !== undefined && e.mapa[f][c] !== 'A';

// Las casillas de agua agrupadas en tiras por filas (para pintar el agua con movimiento recortando solo esos rectángulos): [[fila, c0, c1], ...].
export function tirasDeAgua(estado) {
  const res = [];
  for (let f = 0; f < FILAS; f += 1) { let c = 0; while (c < COLUMNAS) { if (esAgua(estado, f, c)) { const c0 = c; while (c < COLUMNAS && esAgua(estado, f, c)) c += 1; res.push([f, c0, c]); } else c += 1; } }
  return res;
}

// Árboles sueltos de adorno (pocos, lejos de la ciudad y de los recursos): [{ f, c, k, dx }]. Los pinta mapa-vista.js entre las unidades, para tapar y ser tapados bien.
export function arbolesSueltos(estado) {
  const res = [];
  for (let f = 1; f < FILAS - 1; f += 1) for (let c = 1; c < COLUMNAS - 1; c += 1) {
    if (estado.mapa[f][c] !== '.' || hash(f, c, 201) > 0.03) continue;
    if (estado.edificios.some((e) => Math.max(Math.abs(e.fila - f), Math.abs(e.columna - c)) <= 5)) continue;
    if (estado.nodos.some((n) => Math.max(Math.abs(n.fila - f), Math.abs(n.columna - c)) <= 1) || (estado.sitios ?? []).some((s) => Math.max(Math.abs(s.fila - f), Math.abs(s.columna - c)) <= 1)) continue;
    res.push({ f, c, k: hash(f, c, 202) < 0.5 ? 'arbol-flor' : hash(f, c, 203) < 0.5 ? 'arbol-ahuehuete' : 'arbol-encino', dx: (hash(f, c, 204) - 0.5) * 0.5 });
  }
  return res;
}

// ---------------------------------------------------------------
// Un trozo de la capa fija. «r» = { f0, f1, c0, c1 } (casillas, f1 y c1 excluidas); g es el contexto de un lienzo de (c1-c0)·TS × (f1-f0)·TS píxeles
// y el agua queda transparente. Todo sale de números fijos (hash) y de listas calculadas sobre el mapa entero, así los trozos vecinos encajan sin costuras.
// ---------------------------------------------------------------
// `recortes` (fase 23, repintado parcial): lista de rectángulos { f0, f1, c0, c1 } en casillas; si se da, solo se pinta dentro de ellos (todo lo demás del lienzo queda como está).
export function pintarEscenario(g, estado, img, TS, r = { f0: 0, f1: FILAS, c0: 0, c1: COLUMNAS }, recortes = null) {
  g.save();
  g.translate(-r.c0 * TS, -r.f0 * TS); // desde aquí se dibuja en coordenadas del mundo entero
  const X = (c) => c * TS, Y = (f) => f * TS;
  const x0 = X(r.c0), y0 = Y(r.f0), w = (r.c1 - r.c0) * TS, h = (r.f1 - r.f0) * TS;
  g.beginPath();
  if (recortes) for (const q of recortes) { const a = Math.max(r.c0, q.c0), b = Math.min(r.c1, q.c1), c = Math.max(r.f0, q.f0), d = Math.min(r.f1, q.f1); if (b > a && d > c) g.rect(X(a), Y(c), (b - a) * TS, (d - c) * TS); } else g.rect(x0, y0, w, h);
  g.clip();
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  const W = COLUMNAS * TS, H = FILAS * TS;
  const toca = (cx, cy, rx, ry) => cx + rx >= x0 && cx - rx <= x0 + w && cy + ry >= y0 && cy - ry <= y0 + h; // ¿una mancha o un dibujo alcanza este trozo?
  const lisa = img('hierba-lisa'), matas = img('hierba-matas'), flores = img('hierba-flores'), oscura = img('hierba-bosque');
  const LADO = TS * 3;

  // 1) Hierba lisa de base, con el tono llevado un poco hacia el verde de la de matas para que las zonas casen.
  if (lisa) teselar(g, lisa, x0, y0, w, h, LADO); else { g.fillStyle = '#6f9a2c'; g.fillRect(x0, y0, w, h); }
  g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(226,240,206)'; g.fillRect(x0, y0, w, h); g.globalCompositeOperation = 'source-over';
  // 2) Zonas grandes de matas y de flores, repartidas por semilla (manchas ovaladas de borde suave, no casillas). Cuantas más casillas, más manchas.
  const k = (COLUMNAS * FILAS) / 480;
  if (matas) for (let i = 0; i < Math.round(20 * k); i += 1) { const cx = hash(i, 1, 301) * W, cy = hash(i, 2, 301) * H, rx = TS * (2.2 + hash(i, 3, 301) * 2.4), ry = TS * (1.6 + hash(i, 4, 301) * 1.8); if (toca(cx, cy, Math.max(rx, ry), Math.max(rx, ry))) mancha(g, matas, cx, cy, rx, ry, hash(i, 5, 301) * 3.14, LADO); }
  if (flores) for (let i = 0; i < Math.round(9 * k); i += 1) { const cx = hash(i, 1, 302) * W, cy = hash(i, 2, 302) * H, rx = TS * (1.5 + hash(i, 3, 302) * 1.6), ry = TS * (1.2 + hash(i, 4, 302) * 1.2); if (toca(cx, cy, Math.max(rx, ry), Math.max(rx, ry))) mancha(g, flores, cx, cy, rx, ry, hash(i, 5, 302) * 3.14, LADO, 0.95); }
  // 3) Hierba oscura bajo los bosques: una mancha por casilla de bosque, que se funde con las vecinas.
  if (oscura) for (let f = Math.max(0, r.f0 - 2); f < Math.min(FILAS, r.f1 + 2); f += 1) for (let c = Math.max(0, r.c0 - 2); c < Math.min(COLUMNAS, r.c1 + 2); c += 1) if (estado.mapa[f][c] === 'B') mancha(g, oscura, X(c) + TS * 0.5, Y(f) + TS * 0.62, TS * 1.25, TS * 1.05, 0, LADO, 0.97, true);
  // 4) Decorado suelto en casillas libres (antes de la tierra pisada: donde se construye, la tierra lo tapa y «desaparece»).
  decorado(g, estado, img, TS, X, Y, toca);
  // 5) Tierra pisada: manchas dibujadas bajo cada edificio y entre vecinos cercanos, con giros y tamaños distintos (sin hileras).
  tierraPisada(g, estado, img, TS, X, Y, toca);
  // 6) El agua queda transparente (la pinta mapa-vista con movimiento) y la orilla se dibuja encima en todo el contorno.
  for (let f = Math.max(0, r.f0); f < Math.min(FILAS, r.f1); f += 1) for (let c = Math.max(0, r.c0); c < Math.min(COLUMNAS, r.c1); c += 1) if (esAgua(estado, f, c)) g.clearRect(X(c), Y(f), TS, TS);
  orilla(g, estado, img, TS, X, Y, toca);
  g.restore();
}

// Piezas de decorado: [clave, ancho en casillas, peso]
const PIEZAS = [
  ...[1, 2, 3, 4, 5, 6].map((n) => [`matas-${n}`, 0.62, 3]), ...[1, 2, 3, 4, 5, 6].map((n) => [`flores-${n}`, 0.46, 2]), ...[1, 2, 3, 4].map((n) => [`arbustos-${n}`, 0.8, 1.6]),
  ...[1, 2, 3, 4, 5, 6].map((n) => [`piedras-${n}`, 0.5, 1.4]), ['maguey', 0.85, 0.5], ['nopal', 0.62, 0.5], ['tronco', 1.1, 0.25],
];
const PESO = PIEZAS.reduce((s, p) => s + p[2], 0);
function elegirPieza(h) { let a = h * PESO; for (const p of PIEZAS) { a -= p[2]; if (a <= 0) return p; } return PIEZAS[0]; }

let cacheDecorado = { clave: '', lista: [] };
const claveSitios = (estado) => `${estado.mapa.join('')}|${estado.edificios.map((e) => `${e.fila},${e.columna}`).join(';')}|${estado.nodos.map((n) => `${n.fila},${n.columna}`).join(';')}|${(estado.sitios ?? []).map((x) => `${x.fila},${x.columna}`).join(';')}`;
export function listaDeDecorado(estado) {
  const clave = claveSitios(estado);
  if (cacheDecorado.clave === clave) return cacheDecorado.lista;
  const ocupado = new Set();
  for (const e of estado.edificios) for (let df = -1; df <= 1; df += 1) for (let dc = -1; dc <= 1; dc += 1) ocupado.add(`${e.fila + df},${e.columna + dc}`);
  for (const n of estado.nodos) ocupado.add(`${n.fila},${n.columna}`);
  for (const x of estado.sitios ?? []) ocupado.add(`${x.fila},${x.columna}`);
  const lista = [], ultima = new Map();
  for (let f = 0; f < FILAS; f += 1) for (let c = 0; c < COLUMNAS; c += 1) {
    const t = estado.mapa[f][c];
    if ((t !== '.' && t !== 'B') || ocupado.has(`${f},${c}`)) continue;
    if (t === 'B') { if (hash(f, c, 400) < 0.3) lista.push({ k: `arbustos-${1 + Math.floor(hash(f, c, 401) * 4)}`, w: 0.7, x: c + 0.15 + hash(f, c, 402) * 0.7, y: f + 0.95, e: hash(f, c, 403) > 0.5 }); continue; }
    const cerca = estado.edificios.some((e) => Math.max(Math.abs(e.fila - f), Math.abs(e.columna - c)) <= 4);
    const p = cerca ? 0.2 : 0.5;
    for (let i = 0; i < 3; i += 1) {
      if (hash(f, c, 410 + i) > p * (i === 0 ? 1 : i === 1 ? 0.6 : 0.28)) continue;
      const pz = elegirPieza(hash(f, c, 420 + i));
      const prev = ultima.get(`${f},${c - 1}`) ?? ultima.get(`${f - 1},${c}`);
      if (prev === pz[0]) continue; // no se repite la misma pieza pegada
      ultima.set(`${f},${c}`, pz[0]);
      lista.push({ k: pz[0], w: pz[1] * (0.7 + hash(f, c, 430 + i) * 0.35), x: c + 0.1 + hash(f, c, 440 + i) * 0.8, y: f + 0.45 + hash(f, c, 450 + i) * 0.5, e: hash(f, c, 460 + i) > 0.5 });
    }
  }
  lista.sort((a, b) => a.y - b.y);
  cacheDecorado = { clave, lista };
  return lista;
}
function decorado(g, estado, img, TS, X, Y, toca) {
  const lista = listaDeDecorado(estado);
  const sombra = img('sombra');
  for (const d of lista) {
    if (!toca(X(d.x), Y(d.y) - TS * 0.4, TS * 0.9, TS * 0.7)) continue; // solo lo que cae en este trozo
    const im = img(d.k);
    if (!im) continue;
    if (sombra && !d.k.startsWith('flores')) { g.globalAlpha = 0.4; sprite(g, sombra, X(d.x), Y(d.y) - TS * 0.01, d.w * TS * 1.1, false, 0, 0.5); g.globalAlpha = 1; }
    sprite(g, im, X(d.x), Y(d.y), d.w * TS, d.e);
  }
}

const clarasHechas = new WeakMap(); // las manchas de tierra aclaradas, hechas una sola vez por dibujo
function tierraPisada(g, estado, img, TS, X, Y, toca) {
  // las manchas se aclaran una vez (tono de tierra pisada, menos naranja) antes de usarlas
  const palida = (im) => { if (!im) return null; if (clarasHechas.has(im)) return clarasHechas.get(im); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const q = c.getContext('2d'); q.drawImage(im, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(200,170,120,0.5)'; q.fillRect(0, 0, c.width, c.height); clarasHechas.set(im, c); return c; };
  const redonda = palida(img('tierra-mancha')), larga = palida(img('tierra-mancha-larga'));
  const hay = estado.edificios.filter((e) => e.tipo !== 'empalizada');
  if (!redonda) return;
  for (const e of hay) {
    if (!toca(X(e.columna + 0.5), Y(e.fila + 0.7), TS * 3, TS * 3)) continue;
    const grande = e.tipo === 'principal', campo = e.tipo === 'milpa';
    const w = TS * (grande ? 4.2 : campo ? 2.3 : 2.7) * (0.9 + hash(e.fila, e.columna, 500) * 0.25);
    sprite(g, redonda, X(e.columna + 0.5) + (hash(e.fila, e.columna, 501) - 0.5) * TS * 0.4, Y(e.fila + 0.7) + (hash(e.fila, e.columna, 502) - 0.5) * TS * 0.2, w, hash(e.fila, e.columna, 503) > 0.5, Math.floor(hash(e.fila, e.columna, 504) * 4) * Math.PI / 2 + (hash(e.fila, e.columna, 505) - 0.5) * 0.6, 0.5);
  }
  if (!larga) return;
  for (let i = 0; i < hay.length; i += 1) for (let j = i + 1; j < hay.length; j += 1) {
    const a = hay[i], b = hay[j], d = Math.hypot(a.fila - b.fila, a.columna - b.columna);
    if (d > 3.6 || d < 1.5) continue; // une solo vecinos cercanos
    if (!toca(X((a.columna + b.columna) / 2 + 0.5), Y((a.fila + b.fila) / 2 + 0.7), TS * 4, TS * 4)) continue;
    const ang = Math.atan2(b.fila - a.fila, b.columna - a.columna) + (hash(a.fila, b.columna, 510) - 0.5) * 0.5;
    sprite(g, larga, X((a.columna + b.columna) / 2 + 0.5) , Y((a.fila + b.fila) / 2 + 0.7), TS * (d * 0.95 + 1.5), hash(a.columna, b.fila, 511) > 0.5, ang, 0.5);
  }
}

let cacheOrilla = { clave: '', grupos: [] };
// Los tramos de orilla de todo el mapa: se calculan una vez por mapa (el agua no cambia durante la partida) y cada trozo solo dibuja los que le tocan.
function gruposDeOrilla(estado) {
  const clave = estado.mapa.join('');
  if (cacheOrilla.clave === clave) return cacheOrilla.grupos;
  const tramos = [];
  for (let f = 0; f < FILAS; f += 1) for (let c = 0; c < COLUMNAS; c += 1) {
    if (!esAgua(estado, f, c)) continue;
    if (esTierra(estado, f - 1, c)) tramos.push({ d: 'S', f, c });   // tierra al norte: el agua queda al sur
    if (esTierra(estado, f + 1, c)) tramos.push({ d: 'N', f, c });
    if (esTierra(estado, f, c - 1)) tramos.push({ d: 'E', f, c });
    if (esTierra(estado, f, c + 1)) tramos.push({ d: 'W', f, c });
  }
  // se juntan las casillas consecutivas con el mismo lado en un solo tramo
  const grupos = [];
  for (const t of tramos) {
    const horiz = t.d === 'S' || t.d === 'N';
    const g0 = grupos.find((q) => q.d === t.d && (horiz ? q.f === t.f && q.c1 === t.c : q.c === t.c && q.f1 === t.f));
    if (g0) { if (horiz) g0.c1 = t.c + 1; else g0.f1 = t.f + 1; } else grupos.push(horiz ? { d: t.d, f: t.f, c0: t.c, c1: t.c + 1 } : { d: t.d, c: t.c, f0: t.f, f1: t.f + 1 });
  }
  cacheOrilla = { clave, grupos };
  return grupos;
}
// La orilla: una tira dibujada recta por cada tramo continuo de agua con tierra al lado (tira horizontal girada para los tramos verticales).
function orilla(g, estado, img, TS, X, Y, toca) {
  const tira = img('orilla'); if (!tira) return;
  const alto = TS * 0.78, ancho = alto * tira.width / tira.height, FRAC = 0.62; // FRAC: dónde queda la línea tierra/agua dentro de la tira (de arriba abajo)
  const grupos = gruposDeOrilla(estado);
  const rot = { S: 0, N: Math.PI, E: -Math.PI / 2, W: Math.PI / 2 };
  const juncos = img('juncos'), rocas = img('rocas-agua');
  for (const q of grupos) {
    const horiz = q.d === 'S' || q.d === 'N';
    if (!toca(X(horiz ? (q.c0 + q.c1) / 2 : q.c + 0.5), Y(horiz ? q.f + 0.5 : (q.f0 + q.f1) / 2), ((horiz ? q.c1 - q.c0 : 1) / 2 + 1) * TS, ((horiz ? 1 : q.f1 - q.f0) / 2 + 1) * TS)) continue;
    const largo = (horiz ? q.c1 - q.c0 : q.f1 - q.f0) * TS, ext = TS * 0.22;
    // punto medio del borde entre tierra y agua
    let ex, ey;
    if (q.d === 'S') { ex = X((q.c0 + q.c1) / 2); ey = Y(q.f); } else if (q.d === 'N') { ex = X((q.c0 + q.c1) / 2); ey = Y(q.f + 1); }
    else if (q.d === 'E') { ex = X(q.c); ey = Y((q.f0 + q.f1) / 2); } else { ex = X(q.c + 1); ey = Y((q.f0 + q.f1) / 2); }
    g.save(); g.translate(ex, ey); g.rotate(rot[q.d]);
    const L0 = -largo / 2 - ext, L1 = largo / 2 + ext;
    for (let x = L0; x < L1; x += ancho) { // se repite la tira a lo largo del tramo (el último trozo se recorta)
      const w = Math.min(ancho, L1 - x), sw = tira.width * w / ancho;
      g.drawImage(tira, 0, 0, sw, tira.height, x, -alto * FRAC, w, alto);
    }
    g.restore();
    // juncos y rocas en el agua, junto a la orilla (en vertical al mundo, no girados)
    const n = Math.max(1, Math.floor(largo / (TS * 1.7)));
    for (let i = 0; i < n; i += 1) {
      const h = hash(Math.round(ex), Math.round(ey), 600 + i), u = -largo / 2 + (i + 0.3 + h * 0.4) * largo / n, v = TS * (0.3 + hash(i, Math.round(ey), 610) * 0.2);
      const wx = ex + Math.cos(rot[q.d]) * u - Math.sin(rot[q.d]) * v, wy = ey + Math.sin(rot[q.d]) * u + Math.cos(rot[q.d]) * v;
      if (h < 0.4) sprite(g, juncos, wx, wy, TS * 0.7, h > 0.2); else if (h < 0.65) sprite(g, rocas, wx, wy, TS * 0.8, h > 0.5);
    }
  }
}

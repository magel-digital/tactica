// Minimapa: un cuadradito en una esquina con lo explorado, tus bases, lo que ves del rival y el cuadro que enseña la cámara.
// Para quién: quien juega (tocar o arrastrar sobre él mueve la cámara). Módulo: vista · ciudad. No cambia la partida.
// Coste: el fondo (terreno, bases, rival) se pinta en un canvas aparte solo cuando cambia lo explorado o cada ~500 ms; el cuadro de la cámara, en otro
// canvas encima, solo cuando la cámara se mueve. Las funciones puras (colores, casillas, rectángulo) se prueban sin pantalla.

import { casillaExplorada, edificiosRivalesConocidos, rivalesVisibles } from '../../conquista/ciudad/estado.js';

export const TAMANO_MINIMAPA = 80; // píxeles de pantalla (entre 72 y 88)
export const CADA_MS = 500;

// Color RGB de cada terreno (' ' = sin explorar).
const TERRENO = { '.': [112, 140, 74], B: [58, 94, 50], C: [138, 122, 85], A: [58, 106, 140], V: [140, 122, 92], P: [150, 134, 96], R: [110, 110, 110] };
const SIN_EXPLORAR = [18, 14, 10];
const PROPIO = [80, 220, 235], ENEMIGO = [255, 80, 70];
export const COLOR_BANDO = { turquesa: PROPIO, granate: ENEMIGO };

// Rellena `datos` (RGBA, ancho × alto = columnas × filas del mapa) con el minimapa del bando `J`. Una casilla = un píxel. Devuelve `datos`.
export function pintarBase(estado, J, datos = null) {
  const filas = estado.mapa.length, cols = estado.mapa[0].length;
  const px = datos ?? new Uint8ClampedArray(filas * cols * 4);
  const poner = (f, c, [r, g, b]) => { if (f < 0 || c < 0 || f >= filas || c >= cols) return; const i = (f * cols + c) * 4; px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255; };
  for (let f = 0; f < filas; f += 1) {
    for (let c = 0; c < cols; c += 1) poner(f, c, casillaExplorada(estado, J, f, c) ? (TERRENO[estado.mapa[f][c]] ?? TERRENO['.']) : SIN_EXPLORAR);
  }
  const grande = (f, c, col) => { for (let a = -1; a <= 1; a += 1) for (let b = -1; b <= 1; b += 1) poner(f + a, c + b, col); };
  for (const e of estado.edificios) if (e.bando === J) { if (e.tipo === 'principal') grande(e.fila, e.columna, PROPIO); else poner(e.fila, e.columna, PROPIO); }
  for (const e of edificiosRivalesConocidos(estado, J)) { if (e.tipo === 'principal') grande(e.fila, e.columna, ENEMIGO); else poner(e.fila, e.columna, ENEMIGO); } // lo visto y lo recordado
  for (const u of rivalesVisibles(estado, J)) poner(u.fila, u.columna, ENEMIGO);
  return px;
}

// Casilla [fila, columna] bajo un punto (x, y) del minimapa de `tam` píxeles (el lado mayor del mapa llena `tam`). Siempre dentro del mapa.
export function casillaDePunto(x, y, tam, filas, cols) {
  const escala = tam / Math.max(filas, cols);
  return [Math.min(filas - 1, Math.max(0, Math.floor(y / escala))), Math.min(cols - 1, Math.max(0, Math.floor(x / escala)))];
}

// El cuadro que enseña la cámara, en píxeles del minimapa: { x, y, w, h }. `cam`: { x, y, zoom, W, H } (centro en casillas, zoom en píxeles por casilla).
export function rectanguloCamara(cam, tam, filas, cols) {
  const escala = tam / Math.max(filas, cols);
  const w = (cam.W / cam.zoom) * escala, h = (cam.H / cam.zoom) * escala;
  return { x: cam.x * escala - w / 2, y: cam.y * escala - h / 2, w, h };
}

// Crea el minimapa dentro de `raiz` y lo conecta con la vista (`vista.centrarEn`, `vista.camara`).
// Devuelve { elemento, actualizar(estado, J, ahora?), cuadro(), forzar() }. `alMover(fila, columna)` se llama al tocar o arrastrar.
export function crearMinimapa(raiz, { vista, tam = TAMANO_MINIMAPA, alMover = null } = {}) {
  const doc = raiz.ownerDocument;
  const caja = doc.createElement('div');
  caja.className = 'ci-mini'; caja.hidden = true; caja.setAttribute('aria-label', 'Minimapa');
  caja.style.width = `${tam}px`; caja.style.height = `${tam}px`;
  const base = doc.createElement('canvas'), cuadroC = doc.createElement('canvas');
  for (const c of [base, cuadroC]) { c.className = 'ci-mini__c'; caja.append(c); }
  raiz.append(caja);
  let estado = null, J = null, ultimo = -1e9, filas = 0, cols = 0, imagen = null, ctxBase = null, ctxCuadro = null, previo = '';
  const mover = (ev) => {
    if (!estado) return;
    const r = caja.getBoundingClientRect();
    const [f, c] = casillaDePunto((ev.clientX - r.left) * (tam / (r.width || tam)), (ev.clientY - r.top) * (tam / (r.height || tam)), tam, filas, cols);
    if (alMover) alMover(f, c); else vista.centrarEn(f, c);
  };
  let arrastrando = false;
  caja.addEventListener('pointerdown', (ev) => { arrastrando = true; try { caja.setPointerCapture(ev.pointerId); } catch { /* sin captura: sigue funcionando al tocar */ } mover(ev); ev.preventDefault(); ev.stopPropagation(); });
  caja.addEventListener('pointermove', (ev) => { if (arrastrando) { mover(ev); ev.preventDefault(); } });
  const soltar = () => { arrastrando = false; };
  caja.addEventListener('pointerup', soltar); caja.addEventListener('pointercancel', soltar);

  function dimensionar() {
    const f = estado.mapa.length, c = estado.mapa[0].length;
    if (f === filas && c === cols && imagen) return;
    filas = f; cols = c;
    base.width = cols; base.height = filas; // un píxel por casilla; el CSS lo estira (sin suavizar)
    const escala = tam / Math.max(filas, cols);
    base.style.width = `${cols * escala}px`; base.style.height = `${filas * escala}px`;
    cuadroC.width = Math.round(cols * escala); cuadroC.height = Math.round(filas * escala);
    cuadroC.style.width = `${cuadroC.width}px`; cuadroC.style.height = `${cuadroC.height}px`;
    ctxBase = base.getContext('2d'); ctxCuadro = cuadroC.getContext('2d');
    imagen = ctxBase?.createImageData(cols, filas) ?? null; previo = '';
  }
  function pintarCuadro() {
    if (!ctxCuadro || !vista?.camara) return;
    const cam = vista.camara, clave = `${cam.x.toFixed(2)},${cam.y.toFixed(2)},${cam.zoom.toFixed(1)},${cam.W},${cam.H}`;
    if (clave === previo) return;
    previo = clave;
    const r = rectanguloCamara(cam, tam, filas, cols);
    ctxCuadro.clearRect(0, 0, cuadroC.width, cuadroC.height);
    ctxCuadro.lineWidth = 1.5; ctxCuadro.strokeStyle = '#ffffff';
    ctxCuadro.strokeRect(Math.max(0.75, r.x), Math.max(0.75, r.y), Math.max(4, Math.min(cuadroC.width - 1.5, r.w)), Math.max(4, Math.min(cuadroC.height - 1.5, r.h)));
  }
  return {
    elemento: caja,
    // Se llama a menudo (cada pulso o latido): el fondo solo se repinta cada CADA_MS (o con `forzar`); el cuadro, si la cámara se ha movido.
    actualizar(e, bando, ahora = performance.now(), forzar = false) {
      if (!e || !e.mapa) { caja.hidden = true; return 0; }
      estado = e; J = bando; caja.hidden = false; dimensionar();
      let coste = 0;
      if (forzar || ahora - ultimo >= CADA_MS) {
        const t0 = performance.now();
        ultimo = ahora;
        if (imagen && ctxBase) { pintarBase(e, J, imagen.data); ctxBase.putImageData(imagen, 0, 0); }
        coste = performance.now() - t0; previo = ''; // el cuadro se repinta tras cada fondo
      }
      pintarCuadro();
      return coste;
    },
    cuadro: pintarCuadro,
    forzar() { ultimo = -1e9; },
    ocultar() { caja.hidden = true; },
  };
}

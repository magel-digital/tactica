// El mapa de Conquista en pantalla: un lienzo 2D (canvas) con el terreno, los recursos, los edificios, las unidades, las casillas marcadas
// y los efectos; la cámara (arrastrar, pellizcar, rueda) y el minimapa tocable. Para quién: quien juega (móvil vertical primero).
// Módulo: Conquista (pantalla). No contiene reglas: lee el estado que le dan y avisa de los toques con (fila, columna).
// Dibujo: el suelo y los recursos se pintan una sola vez en una capa y se reutilizan (se repinta si cambia el terreno); lo que se mueve se pinta cada vez.
// Si el jugador es mexica, el mapa se ve girado 180° para que su Poblado quede siempre abajo, cerca de la mano.

import { crearGestos, factorDeRueda } from '../camara.js';
import { cargarImagen, urlTablero, urlFigura, medirFigura, CAJA_FIGURA } from '../arte.js';
import { FILAS, COLUMNAS, EDIFICIOS } from '../../conquista/datos.js';
import { figuraDe, edadDe, esAldeano, unidadPorId, esTorre } from '../../conquista/estado.js';
import { spriteEdificio, spriteAndamio, spriteAldeano, spriteBayas, spriteCaza, iconoRecurso, pintarSprite, COLOR_BANDO } from './arte-conquista.js';

const TS = 64; // tamaño de una casilla en la capa del suelo (píxeles); en pantalla se escala con el zoom
const ZOOM_MAX = 110;

export function crearMapaVista(contenedor, { reducirMovimiento = false, velocidad = 1 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'cq-lienzo';
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Mapa de Conquista');
  contenedor.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  let W = 300, H = 500, dpr = 1;
  let estado = null, girado = false;
  const cam = { x: COLUMNAS / 2, y: FILAS / 2, zoom: 46 };       // centro en casillas de pantalla y píxeles por casilla
  let marcas = { mover: [], atacar: [], obra: [], recolecta: [], seleccion: null, ayuda: [] };
  let capa = null, claveCapa = '';
  const imgs = {};                                                  // texturas cargadas
  const visual = new Map();                                         // id → { f, c, alfa } mientras se anima una unidad
  const efectos = [];                                               // textos que suben y destellos
  let sucio = true, animando = 0, rafId = 0;
  const oyentes = { tocar: null, camara: null };
  const medidas = new Map();                                        // url de figura → medida en píxeles
  const figuras = new Map();                                        // url → imagen
  let tiempo = 0;

  // ---------------------------------------------------------------
  // Coordenadas: del estado (fila, columna) a la pantalla (casillas de pantalla) y a píxeles
  // ---------------------------------------------------------------
  const aDisplay = (f, c) => (girado ? [FILAS - 1 - f, COLUMNAS - 1 - c] : [f, c]);
  const deDisplay = (df, dc) => (girado ? [FILAS - 1 - df, COLUMNAS - 1 - dc] : [df, dc]);
  const px = (dc) => (dc - cam.x) * cam.zoom + W / 2;
  const py = (df) => (df - cam.y) * cam.zoom + H / 2;
  // Centro de la casilla (f, c) en píxeles del lienzo (CSS), sumando la posición del lienzo en la página.
  function aPantalla(f, c, alto = 0) {
    const [df, dc] = aDisplay(f, c);
    const r = canvas.getBoundingClientRect();
    return [r.left + px(dc + 0.5), r.top + py(df + 0.5 - alto)];
  }

  function acotar() {
    const minZ = Math.max(14, Math.min(W / COLUMNAS, H / FILAS));
    cam.zoom = Math.min(ZOOM_MAX, Math.max(minZ, cam.zoom));
    // El mapa no se puede perder: si cabe en un eje se centra; si no, el borde puede subir hasta media pantalla.
    const mitadX = W / 2 / cam.zoom, mitadY = H / 2 / cam.zoom;
    const holg = 1.2;
    cam.x = COLUMNAS + 2 * holg <= 2 * mitadX ? COLUMNAS / 2 : Math.min(COLUMNAS + holg - mitadX, Math.max(mitadX - holg, cam.x));
    cam.y = FILAS + 2 * holg <= 2 * mitadY ? FILAS / 2 : Math.min(FILAS + holg - mitadY, Math.max(mitadY - holg, cam.y));
  }

  // ---------------------------------------------------------------
  // Capa del suelo: terreno y recursos pintados una vez
  // ---------------------------------------------------------------
  async function cargarTexturas() {
    const nombres = ['hierba', 'agua', 'roca', 'tierra-lateral', 'arbol-1', 'arbol-2', 'arbol-3', 'roca-grande', 'piedras', 'mezcla-arena', 'flores', 'juncos'];
    await Promise.all(nombres.map(async (n) => { imgs[n] = await cargarImagen(urlTablero(n)); }));
    claveCapa = ''; pedir();
  }
  const hashTerreno = () => (estado ? `${estado.mapa.join('')}|${estado.nodos.filter((n) => n.cantidad > 0).length}|${girado}` : '');

  function pintarCapa() {
    claveCapa = hashTerreno();
    capa = capa ?? document.createElement('canvas');
    capa.width = COLUMNAS * TS; capa.height = FILAS * TS;
    const g = capa.getContext('2d');
    g.imageSmoothingEnabled = false;
    const textura = (nombre, x, y) => { if (imgs[nombre]) g.drawImage(imgs[nombre], x, y, TS, TS); };
    const sprite = (nombre, cx, base, ancho) => { const im = imgs[nombre]; if (im) { const k = ancho / im.width; g.drawImage(im, cx - ancho / 2, base - im.height * k, ancho, im.height * k); } };
    const tamano = (nombre) => imgs[nombre]?.width ?? 32;
    void tamano;
    // Suelo
    for (let f = 0; f < FILAS; f += 1) {
      for (let c = 0; c < COLUMNAS; c += 1) {
        const t = estado.mapa[f][c];
        const [df, dc] = aDisplay(f, c);
        const x = dc * TS, y = df * TS;
        g.fillStyle = '#4c8a3a'; g.fillRect(x, y, TS, TS);
        if (t === 'A' || t === 'V' || t === 'P') { g.fillStyle = '#2f6fb0'; g.fillRect(x, y, TS, TS); textura('agua', x, y); }
        else if (t === 'R') textura('tierra-lateral', x, y);
        else textura('hierba', x, y);
        // Un poco de variación para que el suelo no sea un damero.
        const ruido = (f * 37 + c * 91) % 7;
        if (t !== 'A' && t !== 'V' && t !== 'P') { g.fillStyle = ruido < 2 ? 'rgba(255,255,200,0.05)' : ruido > 5 ? 'rgba(0,30,0,0.08)' : 'rgba(0,0,0,0)'; g.fillRect(x, y, TS, TS); }
        if (t === 'V') { g.fillStyle = 'rgba(232,214,150,0.55)'; g.fillRect(x, y, TS, TS); if (imgs['mezcla-arena']) g.drawImage(imgs['mezcla-arena'], x + 8, y + 14, TS - 16, TS - 28); }
        if (t === 'P') { // puente de tablones
          g.fillStyle = '#6b4423'; g.fillRect(x + 6, y, TS - 12, TS);
          for (let i = 0; i < 6; i += 1) { g.fillStyle = i % 2 ? '#a8743a' : '#8d5d2c'; g.fillRect(x + 8, y + 2 + i * 10, TS - 16, 8); }
          g.fillStyle = '#3d2410'; g.fillRect(x + 6, y, 3, TS); g.fillRect(x + TS - 9, y, 3, TS);
        }
        if (t === 'C') { // colina: realce y sombra
          const gr = g.createRadialGradient(x + TS * 0.4, y + TS * 0.35, 4, x + TS * 0.5, y + TS * 0.55, TS * 0.7);
          gr.addColorStop(0, 'rgba(210,240,140,0.45)'); gr.addColorStop(1, 'rgba(20,50,10,0.45)');
          g.fillStyle = gr; g.fillRect(x, y, TS, TS);
          g.strokeStyle = 'rgba(20,50,10,0.5)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x + TS / 2, y + TS * 0.62, TS * 0.38, TS * 0.2, 0, 0, Math.PI); g.stroke();
        }
      }
    }
    // Rejilla muy tenue para leer las casillas
    g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 1;
    for (let i = 0; i <= COLUMNAS; i += 1) { g.beginPath(); g.moveTo(i * TS + 0.5, 0); g.lineTo(i * TS + 0.5, FILAS * TS); g.stroke(); }
    for (let i = 0; i <= FILAS; i += 1) { g.beginPath(); g.moveTo(0, i * TS + 0.5); g.lineTo(COLUMNAS * TS, i * TS + 0.5); g.stroke(); }
    // Recursos y decorado: árboles (en orden de fila de pantalla para que se solapen bien), canteras, bayas y caza.
    const lista = [];
    for (let f = 0; f < FILAS; f += 1) for (let c = 0; c < COLUMNAS; c += 1) if (estado.mapa[f][c] === 'B') lista.push({ f, c, t: 'B' });
    for (const n of estado.nodos) { if (n.cantidad > 0 && n.tipo === 'piedra') lista.push({ f: n.fila, c: n.columna, t: 'R' }); if (n.cantidad > 0 && n.tipo === 'comida') lista.push({ f: n.fila, c: n.columna, t: (n.fila * 5 + n.columna) % 2 ? 'caza' : 'bayas' }); }
    lista.sort((a, b) => aDisplay(a.f, a.c)[0] - aDisplay(b.f, b.c)[0]);
    for (const it of lista) {
      const [df, dc] = aDisplay(it.f, it.c);
      const x = dc * TS, y = df * TS;
      if (it.t === 'B') { const k = (it.f * 3 + it.c * 7) % 3 + 1; sprite(`arbol-${k}`, x + TS / 2, y + TS * 0.95, TS * 0.95); }
      if (it.t === 'R') { sprite('roca-grande', x + TS / 2, y + TS * 0.92, TS * 0.98); sprite('piedras', x + TS * 0.25, y + TS * 0.95, TS * 0.3); }
      if (it.t === 'bayas') g.drawImage(spriteBayas(), x + 4, y + 4, TS - 8, TS - 8);
      if (it.t === 'caza') g.drawImage(spriteCaza(), x + 4, y + 4, TS - 8, TS - 8);
    }
  }

  // ---------------------------------------------------------------
  // Dibujo de cada cuadro
  // ---------------------------------------------------------------
  function figura(u) {
    const [tipo, rango] = figuraDe(u) ?? [];
    if (!tipo) return null;
    const url = urlFigura(tipo, rango);
    if (!figuras.has(url)) { figuras.set(url, null); cargarImagen(url).then((im) => { figuras.set(url, im); if (im) medidas.set(url, medirFigura(im)); pedir(); }); }
    const im = figuras.get(url);
    return im ? { im, m: medidas.get(url) } : null;
  }

  function dibujarUnidad(u, esMia) {
    const v = visual.get(u.id);
    const [df, dc] = aDisplay(v ? v.f : u.fila, v ? v.c : u.columna);
    const s = cam.zoom;
    const cx = px(dc + 0.5), base = py(df + 0.92);
    const col = COLOR_BANDO[u.bando];
    // Anillo del bando bajo los pies
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(cx, base, s * 0.36, s * 0.12, 0, 0, 6.3); ctx.fill();
    ctx.strokeStyle = col.base; ctx.lineWidth = Math.max(2, s * 0.06); ctx.beginPath(); ctx.ellipse(cx, base, s * 0.34, s * 0.11, 0, 0, 6.3); ctx.stroke();
    const alfa = (v?.alfa ?? 1) * (esMia && u.actuado && u.movido ? 0.6 : 1);
    ctx.globalAlpha = alfa;
    const bote = (marcas.seleccion && marcas.seleccion[0] === u.fila && marcas.seleccion[1] === u.columna && !reducirMovimiento) ? Math.sin(tiempo / 160) * s * 0.03 : 0;
    if (esAldeano(u)) {
      pintarSprite(ctx, spriteAldeano(u.bando), cx - s * 0.36, base - s * 0.78 + bote, s * 0.72, s * 0.72);
    } else {
      const fg = figura(u);
      if (fg && fg.m) {
        const k = Math.min(CAJA_FIGURA.ancho * s / fg.m.ancho, CAJA_FIGURA.alto * s / fg.m.alto);
        const dibujoAncho = fg.m.lado * k, dibujoAlto = fg.m.altoImagen * k;
        // Los pies del dibujo están en su última fila: se alinea esa fila con la base de la casilla.
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(fg.im, cx - dibujoAncho / 2, base - dibujoAlto + s * 0.08 + bote, dibujoAncho, dibujoAlto);
      } else { ctx.fillStyle = col.base; ctx.fillRect(cx - s * 0.2, base - s * 0.7, s * 0.4, s * 0.65); }
    }
    ctx.globalAlpha = 1;
    // Barra de vida si está herida
    if (u.pv < u.pvMax) barra(cx, py(df + 0.06), s * 0.7, u.pv / u.pvMax, s);
    return { cx, base };
  }

  function barra(cx, y, ancho, frac, s) {
    const h = Math.max(3, s * 0.08);
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(cx - ancho / 2 - 1, y - 1, ancho + 2, h + 2);
    ctx.fillStyle = frac > 0.5 ? '#5fd35f' : frac > 0.25 ? '#e8c43a' : '#e0443a';
    ctx.fillRect(cx - ancho / 2, y, Math.max(1, ancho * frac), h);
  }

  function dibujarEdificio(e) {
    const [df, dc] = aDisplay(e.fila, e.columna);
    const s = cam.zoom;
    const x = px(dc), y = py(df);
    const edad = e.bando ? edadDe(estado, e.bando) : 1;
    if (e.tipo === 'vigia' || e.tipo === 'torre') { /* la torre se pinta igual: la casilla es colina */ }
    if (!e.terminado) {
      pintarSprite(ctx, spriteEdificio(e.tipo, edad, e.bando), x + s * 0.02, y + s * 0.02, s * 0.96, s * 0.96, 0.35);
      pintarSprite(ctx, spriteAndamio(), x + s * 0.02, y + s * 0.02, s * 0.96, s * 0.96);
      const meta = EDIFICIOS[e.tipo].trabajo;
      barra(x + s / 2, y + s * 0.02, s * 0.7, Math.min(1, e.progreso / meta), s);
    } else {
      pintarSprite(ctx, spriteEdificio(e.tipo, edad, e.bando), x + s * 0.02, y + s * 0.02, s * 0.96, s * 0.96);
      if (e.pv < e.pvMax) barra(x + s / 2, y + s * 0.02, s * 0.7, e.pv / e.pvMax, s);
    }
    // Aviso de producción en curso (puntitos sobre el edificio)
    if (e.produccion) { ctx.fillStyle = '#f4c84f'; ctx.font = `700 ${Math.max(10, s * 0.26)}px system-ui`; ctx.textAlign = 'center'; ctx.fillText('…', x + s / 2, y + s * 0.14); }
  }

  function rotulo(texto, x, y, color = '#fff', tam = 12) {
    ctx.font = `700 ${tam}px system-ui, sans-serif`; ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.strokeText(texto, x, y);
    ctx.fillStyle = color; ctx.fillText(texto, x, y);
  }

  function dibujar(ahora) {
    tiempo = ahora;
    if (!estado) { ctx.clearRect(0, 0, canvas.width, canvas.height); return; }
    if (hashTerreno() !== claveCapa && imgs.hierba !== undefined) pintarCapa();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#14152a'; ctx.fillRect(0, 0, W, H);
    const s = cam.zoom;
    if (capa) { ctx.imageSmoothingEnabled = false; ctx.drawImage(capa, px(0), py(0), COLUMNAS * s, FILAS * s); }
    // Casillas marcadas
    const marco = (lista, relleno, borde, trazo = 2) => {
      for (const [f, c] of lista) {
        const [df, dc] = aDisplay(f, c);
        const x = px(dc), y = py(df);
        ctx.fillStyle = relleno; ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
        ctx.strokeStyle = borde; ctx.lineWidth = trazo; ctx.strokeRect(x + 2, y + 2, s - 4, s - 4);
      }
    };
    marco(marcas.recolecta, 'rgba(255,230,120,0.18)', 'rgba(255,230,120,0.65)', 1.5);
    marco(marcas.mover, 'rgba(70,140,255,0.32)', 'rgba(150,200,255,0.9)');
    marco(marcas.obra, 'rgba(120,255,140,0.3)', 'rgba(170,255,180,0.95)', 2.5);
    marco(marcas.ayuda, 'rgba(255,220,90,0.3)', 'rgba(255,230,120,0.95)', 2.5);
    marco(marcas.atacar, 'rgba(255,60,50,0.28)', 'rgba(255,110,100,0.95)', 3);
    if (marcas.seleccion) {
      const [df, dc] = aDisplay(...marcas.seleccion);
      ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 3; ctx.strokeRect(px(dc) + 1.5, py(df) + 1.5, s - 3, s - 3);
    }
    // Edificios y unidades, de arriba abajo para que se tapen bien
    const cosas = [];
    for (const e of estado.edificios) cosas.push({ df: aDisplay(e.fila, e.columna)[0], e });
    for (const u of estado.unidades) { const v = visual.get(u.id); cosas.push({ df: aDisplay(v ? v.f : u.fila, v ? v.c : u.columna)[0] + 0.5, u }); }
    cosas.sort((a, b) => a.df - b.df);
    for (const it of cosas) {
      if (it.e) dibujarEdificio(it.e);
      else {
        const esMia = it.u.bando === estado.bandoJugador && estado.bandoActivo === estado.bandoJugador;
        const { cx, base } = dibujarUnidad(it.u, esMia);
        // Qué hace un aldeano propio (recoge un recurso o construye): icono pequeño sobre su cabeza (lo pone la interfaz con `marcas.iconos`)
        const ic = marcas.iconos?.get(it.u.id);
        if (ic === 'obra') rotulo('⚒', cx, base - s * 0.82, '#ffe9a0', Math.max(11, s * 0.3));
        else if (ic) pintarSprite(ctx, iconoRecurso(ic), cx - s * 0.17, base - s * 1.0, s * 0.34, s * 0.34);
      }
    }
    // Efectos: textos que suben y destellos
    for (let i = efectos.length - 1; i >= 0; i -= 1) {
      const fx = efectos[i];
      const t = (ahora - fx.t0) / (fx.dur / velocidad);
      if (t >= 1) { efectos.splice(i, 1); continue; }
      const [df, dc] = aDisplay(fx.f, fx.c);
      if (fx.tipo === 'texto') rotulo(fx.texto, px(dc + 0.5), py(df + 0.35 - t * 0.6), fx.color, Math.max(14, s * 0.42));
      if (fx.tipo === 'destello') { ctx.fillStyle = `rgba(255,255,255,${0.7 * (1 - t)})`; ctx.fillRect(px(dc), py(df), s, s); }
    }
  }

  // ---------------------------------------------------------------
  // Bucle de dibujo: solo pinta cuando hace falta (o mientras algo se anima)
  // ---------------------------------------------------------------
  function bucle(ahora) {
    rafId = 0;
    const hayVida = animando > 0 || efectos.length > 0 || (marcas.seleccion && !reducirMovimiento);
    if (sucio || hayVida) { sucio = false; dibujar(ahora); oyentes.pintado?.(); }
    if (hayVida || sucio) rafId = requestAnimationFrame(bucle);
  }
  function pedir() { sucio = true; if (!rafId) rafId = requestAnimationFrame(bucle); }

  function ajustar() {
    const r = contenedor.getBoundingClientRect();
    W = Math.max(100, r.width); H = Math.max(100, r.height);
    dpr = Math.min(2.5, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
    acotar(); pedir(); oyentes.camara?.();
  }
  const observador = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(ajustar) : null;
  observador?.observe(contenedor);
  window.addEventListener('resize', ajustar);

  // ---------------------------------------------------------------
  // Gestos: arrastrar, pellizcar, rueda y toque
  // ---------------------------------------------------------------
  const gestos = crearGestos({ umbral: 12 }); // 12 px: un dedo tiembla; menos que eso sigue siendo un toque y no mueve la cámara
  const aplicar = (eventos) => {
    for (const ev of eventos) {
      if (ev.tipo === 'arrastre') { cam.x -= ev.dx / cam.zoom; cam.y -= ev.dy / cam.zoom; }
      else if (ev.tipo === 'pellizco') {
        const r = canvas.getBoundingClientRect();
        const antes = { x: (ev.cx - r.left - W / 2) / cam.zoom + cam.x, y: (ev.cy - r.top - H / 2) / cam.zoom + cam.y };
        cam.zoom *= ev.factor;
        acotar();
        cam.x = antes.x - (ev.cx - r.left - W / 2) / cam.zoom - ev.dx / cam.zoom; cam.y = antes.y - (ev.cy - r.top - H / 2) / cam.zoom - ev.dy / cam.zoom;
      } else if (ev.tipo === 'toque') {
        const r = canvas.getBoundingClientRect();
        const dc = Math.floor((ev.x - r.left - W / 2) / cam.zoom + cam.x), df = Math.floor((ev.y - r.top - H / 2) / cam.zoom + cam.y);
        if (df < 0 || dc < 0 || df >= FILAS || dc >= COLUMNAS) oyentes.tocar?.(null, null);
        else oyentes.tocar?.(...deDisplay(df, dc));
      }
    }
    acotar(); pedir(); oyentes.camara?.();
  };
  canvas.addEventListener('pointerdown', (e) => { try { canvas.setPointerCapture?.(e.pointerId); } catch { /* sin captura el gesto sigue funcionando */ } aplicar(gestos.abajo(e.pointerId, e.clientX, e.clientY, e.timeStamp)); });
  canvas.addEventListener('pointermove', (e) => aplicar(gestos.mover(e.pointerId, e.clientX, e.clientY)));
  canvas.addEventListener('pointerup', (e) => aplicar(gestos.arriba(e.pointerId, e.clientX, e.clientY, e.timeStamp)));
  canvas.addEventListener('pointercancel', () => gestos.cancelar());
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); aplicar([{ tipo: 'pellizco', factor: factorDeRueda(e.deltaY), cx: e.clientX, cy: e.clientY, dx: 0, dy: 0 }]); }, { passive: false });

  // ---------------------------------------------------------------
  // Interfaz pública
  // ---------------------------------------------------------------
  cargarTexturas();
  let vel = velocidad; // ×2 con un toque durante el turno de la máquina
  const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms / vel));
  const sinAnimar = () => reducirMovimiento;

  return {
    canvas,
    sincronizar(e) { estado = e; pedir(); },
    fijarVelocidad(v) { vel = velocidad * v; },
    fijarGiro(g) { girado = !!g; claveCapa = ''; pedir(); },
    get girado() { return girado; },
    marcar(m = {}) { marcas = { mover: [], atacar: [], obra: [], recolecta: [], seleccion: null, ayuda: [], ...m }; pedir(); },
    alTocar(fn) { oyentes.tocar = fn; },
    alMoverCamara(fn) { oyentes.camara = fn; },
    alPintar(fn) { oyentes.pintado = fn; },
    aPantalla,
    tamCasilla: () => cam.zoom,
    redibujar: pedir,
    // La cámara
    centrarEn(f, c, zoom) { const [df, dc] = aDisplay(f, c); cam.x = dc + 0.5; cam.y = df + 0.5; if (zoom) cam.zoom = zoom; acotar(); pedir(); oyentes.camara?.(); },
    // Lleva la cámara a una casilla solo si queda fuera de la zona cómoda de la pantalla.
    seguir(f, c) {
      const [df, dc] = aDisplay(f, c);
      const x = px(dc + 0.5), y = py(df + 0.5);
      if (x < W * 0.12 || x > W * 0.88 || y < H * 0.2 || y > H * 0.8) { cam.x = dc + 0.5; cam.y = df + 0.5; acotar(); pedir(); oyentes.camara?.(); }
    },
    zoomA(z) { cam.zoom = z; acotar(); pedir(); oyentes.camara?.(); },
    get camara() { return { ...cam, W, H }; },
    ajustar,
    // Rectángulo visible en casillas del estado (para el minimapa): { f0, c0, f1, c1 } en coordenadas de pantalla (display).
    visible() { return { x0: cam.x - W / 2 / cam.zoom, x1: cam.x + W / 2 / cam.zoom, y0: cam.y - H / 2 / cam.zoom, y1: cam.y + H / 2 / cam.zoom }; },
    aDisplay, deDisplay,
    // Efectos
    texto(f, c, texto, color = '#fff') { efectos.push({ tipo: 'texto', f, c, texto, color, t0: performance.now(), dur: 900 }); pedir(); },
    destello(f, c) { efectos.push({ tipo: 'destello', f, c, t0: performance.now(), dur: 260 }); pedir(); },
    // Anima el paso de una unidad por un camino (lista de [f, c]); devuelve una promesa.
    async caminar(id, desde, camino) {
      if (sinAnimar() || !camino?.length) return;
      animando += 1; pedir();
      let [f0, c0] = desde;
      for (const [f1, c1] of camino) {
        const pasos = 4;
        for (let i = 1; i <= pasos; i += 1) { visual.set(id, { f: f0 + (f1 - f0) * i / pasos, c: c0 + (c1 - c0) * i / pasos, alfa: 1 }); pedir(); await esperar(22); }
        f0 = f1; c0 = c1;
      }
      visual.delete(id); animando -= 1; pedir();
    },
    // Embestida: la unidad avanza un poco hacia su objetivo y vuelve.
    async embestir(id, desde, hacia) {
      if (sinAnimar()) return;
      animando += 1;
      const dir = [hacia[0] - desde[0], hacia[1] - desde[1]];
      const largo = Math.hypot(...dir) || 1;
      for (const k of [0.15, 0.3, 0.15, 0]) { visual.set(id, { f: desde[0] + dir[0] / largo * k, c: desde[1] + dir[1] / largo * k, alfa: 1 }); pedir(); await esperar(40); }
      visual.delete(id); animando -= 1; pedir();
    },
    async desvanecer(id, f, c) {
      if (sinAnimar()) return;
      animando += 1;
      for (let i = 4; i >= 0; i -= 1) { visual.set(id, { f, c, alfa: i / 4 }); pedir(); await esperar(40); }
      visual.delete(id); animando -= 1; pedir();
    },
    esperar,
    get animando() { return animando > 0; },
    soltarAnimaciones() { visual.clear(); animando = 0; efectos.length = 0; pedir(); },
    esTorre, unidadPorId,
    destruir() { observador?.disconnect(); window.removeEventListener('resize', ajustar); cancelAnimationFrame(rafId); canvas.remove(); },
  };
}

// ---------------------------------------------------------------
// Minimapa: el mapa entero en pequeño, con edificios, unidades y el recuadro de lo que se ve; tocarlo mueve la cámara
// ---------------------------------------------------------------
export function crearMinimapa(canvas, vista, obtenerEstado) {
  const ctx = canvas.getContext('2d');
  const COL = { '.': '#4c8a3a', B: '#2d6a2a', C: '#7aa84a', A: '#2f6fb0', R: '#777788', V: '#c7b46a', P: '#8d5d2c' };
  function dibujar() {
    const estado = obtenerEstado();
    if (!estado) return;
    const w = canvas.width, h = canvas.height, cw = w / COLUMNAS, ch = h / FILAS;
    for (let f = 0; f < FILAS; f += 1) for (let c = 0; c < COLUMNAS; c += 1) {
      const [df, dc] = vista.aDisplay(f, c);
      ctx.fillStyle = COL[estado.mapa[f][c]] ?? '#4c8a3a'; ctx.fillRect(dc * cw, df * ch, cw + 0.5, ch + 0.5);
    }
    for (const n of estado.nodos) if (n.cantidad > 0 && n.tipo === 'comida') { const [df, dc] = vista.aDisplay(n.fila, n.columna); ctx.fillStyle = '#e8c43a'; ctx.fillRect(dc * cw + cw * 0.25, df * ch + ch * 0.25, cw * 0.5, ch * 0.5); }
    for (const e of estado.edificios) { const [df, dc] = vista.aDisplay(e.fila, e.columna); ctx.fillStyle = e.bando ? COLOR_BANDO[e.bando].claro : '#eee'; ctx.fillRect(dc * cw - 0.5, df * ch - 0.5, cw + 1, ch + 1); }
    for (const u of estado.unidades) { const [df, dc] = vista.aDisplay(u.fila, u.columna); ctx.fillStyle = COLOR_BANDO[u.bando].base; ctx.fillRect(dc * cw + cw * 0.2, df * ch + ch * 0.2, cw * 0.6, ch * 0.6); }
    const v = vista.visible();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
    const x0 = Math.max(0, v.x0 * cw), y0 = Math.max(0, v.y0 * ch), x1 = Math.min(w, v.x1 * cw), y1 = Math.min(h, v.y1 * ch);
    ctx.strokeRect(x0 + 0.75, y0 + 0.75, Math.max(2, x1 - x0 - 1.5), Math.max(2, y1 - y0 - 1.5));
  }
  const ir = (e) => {
    const r = canvas.getBoundingClientRect();
    const dc = ((e.clientX - r.left) / r.width) * COLUMNAS, df = ((e.clientY - r.top) / r.height) * FILAS;
    const [f, c] = vista.deDisplay(Math.min(FILAS - 1, Math.max(0, Math.floor(df))), Math.min(COLUMNAS - 1, Math.max(0, Math.floor(dc))));
    vista.centrarEn(f, c);
  };
  canvas.addEventListener('pointerdown', (e) => { try { canvas.setPointerCapture?.(e.pointerId); } catch { /* sin captura el gesto sigue funcionando */ } ir(e); e.stopPropagation(); });
  canvas.addEventListener('pointermove', (e) => { if (e.buttons) ir(e); });
  return { dibujar };
}

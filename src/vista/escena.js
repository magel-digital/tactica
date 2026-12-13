// Escena 3D del tablero (three.js): terreno natural y continuo (suelo.js), figuras de píxel de pie (las voladoras
// flotan sobre la casilla), cámara inclinada con zoom, arrastre y seguimiento de la acción (camara.js), luz y
// sombras, marcas claras de casillas, toques por casilla más cercana y herramientas de animación (golpes,
// proyectiles, rayos, polvo, destellos).
// Para quién: la pantalla (main.js) y el animador de sucesos. Módulo: vista.
// No contiene reglas: solo dibuja el estado que le dan y obedece órdenes de animar.
// Arte: las imágenes de `assets/` se cargan una sola vez y se comparten. Mientras una imagen no llega (o si no llega
// nunca) se usa el dibujo hecho en código de pixel.js, así el juego siempre se ve.

import * as THREE from '../../vendor/three/three.module.js';
import { FILAS, COLUMNAS, UNIDADES } from '../reglas/datos.js';
import {
  texturaSuperior, texturaLateral, texturaAgua, dibujarSombra, dibujarAro,
  dibujarAura, dibujarFigura, pintarBarra, dibujarTexto, colorAura,
} from './pixel.js';
import { urlFigura, urlTablero, cargarImagen, medirFigura, tamanoEnMundo, FACTOR_MITICO } from './arte.js';
import { crearSuelo } from './suelo.js';
import { NIVEL_AGUA, ALTO_PUENTE } from './terreno.js';
import { crearGestos, acotarZoom, acotarDesplazamiento, factorDeRueda, ZOOM_MAX } from './camara.js';

// ---------------------------------------------------------------
// Medidas del escenario (solo de dibujo, nada de reglas)
// ---------------------------------------------------------------
const FONDO_BLOQUE = 0.35;       // lo que el encuadre cuenta por debajo del suelo
const ELEVACION = (67 * Math.PI) / 180; // inclinación de la cámara (más alta = filas más separadas, figuras menos tapadas)
const ALTO_FIGURA = 0.95;
const ALTURA_VUELO = 0.8;        // cuánto flotan las figuras voladoras sobre su casilla
// Marcas de casilla: color y forma propios (la forma distingue las clases aunque no se vean los colores).
const COLOR_MARCA = {
  mover: '#1f8fff', amenaza: '#ff9d2e', atacar: '#ff3b3b', objetivo: '#ffb347',
  curar: '#3be07f', orden: '#ffd23f', seleccion: '#fff27a', ruta: '#ffffff',
};

// Textura de píxel nítida a partir de un lienzo.
function texturaBase(lienzo, { repetir = false, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(lienzo);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repetir) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; }
  return t;
}

// Mismo cálculo para los dos sentidos del tablero: casilla -> posición en el mundo.
export const posicionCelda = (fila, columna) => ({ x: columna - (COLUMNAS - 1) / 2, z: fila - (FILAS - 1) / 2 });

// ---------------------------------------------------------------
// Crear la escena dentro de un contenedor del HTML
// ---------------------------------------------------------------
export function crearEscena(contenedor, { reducirMovimiento = false, velocidad = 1 } = {}) {
  let vivo = true;
  let ritmo = 1;                   // multiplicador de velocidad de las animaciones (1 normal; más al acelerar tocando)
  // Todas las texturas que crea esta escena, para soltarlas al destruirla (no quedan en la memoria de la tarjeta gráfica).
  const todasLasTexturas = new Set();
  const textura = (lienzo, opciones) => { const t = texturaBase(lienzo, opciones); todasLasTexturas.add(t); return t; };
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    return null; // sin WebGL: main.js avisa a la persona
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.className = 'lienzo-juego';
  contenedor.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  const objetivoCamara = new THREE.Vector3(0, 0.6, 0);
  let distancia = 20;
  let girado = false;
  let temblor = { amp: 0, fin: 0, ini: 0 };
  // Cámara: encuadre base (todo el tablero a la vista) + zoom + desplazamiento del usuario o de la acción.
  const cam = { zoom: 1, zoomObj: 1, zoomInicial: 1, ox: 0, oz: 0, oxObj: 0, ozObj: 0, base: new THREE.Vector3(0, 0.6, 0), distBase: 20 };

  // Luz: cielo suave y un sol que da sombras.
  scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x6a5a48, 1.35));
  const sol = new THREE.DirectionalLight(0xfff0d8, 2.4);
  sol.position.set(-5, 11, 7);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  sol.shadow.camera.left = -8; sol.shadow.camera.right = 8;
  sol.shadow.camera.top = 9; sol.shadow.camera.bottom = -9;
  sol.shadow.camera.near = 1; sol.shadow.camera.far = 32;
  sol.shadow.radius = 3;
  sol.shadow.bias = -0.0008;
  sol.shadow.normalBias = 0.03;
  scene.add(sol);

  // Texturas compartidas.
  const texSombra = textura(dibujarSombra(), { srgb: false });
  texSombra.magFilter = THREE.LinearFilter; texSombra.minFilter = THREE.LinearFilter;
  const texAro = { romanos: textura(dibujarAro('romanos')), mexicas: textura(dibujarAro('mexicas')) };
  const texAura = {};
  // Respaldo en código del suelo (se usa hasta que llegan las texturas del arte definitivo).
  const texAgua = textura(texturaAgua(), { repetir: true });
  const texHierbaRep = textura(texturaSuperior('.', 0), { repetir: true });
  const texRocaRep = textura(texturaLateral('R'), { repetir: true });
  const texPunto = (() => { // mota suave para las partículas
    const c = document.createElement('canvas'); c.width = c.height = 16;
    const g = c.getContext('2d'); const gr = g.createRadialGradient(8, 8, 0, 8, 8, 8);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 16, 16);
    return textura(c, { srgb: false });
  })();

  // Arte definitivo: cada imagen se pide una vez y su textura se comparte entre todos los que la usan.
  // modo 'nitida' = píxeles duros sin mipmaps (figuras y elementos); modo 'suelo' = repetible, con mipmaps
  // para que el suelo no brille ni parpadee al verse pequeño en el móvil.
  const texArte = new Map();       // "url|modo" -> textura compartida ya cargada
  const esperandoArte = new Map(); // "url|modo" -> quienes esperan esa textura
  const fallidasArte = new Map();  // "url|modo" -> quienes se quedaron esperando una imagen que no llegó (se reintenta)
  function conArte(url, modo, fn) {
    const clave = `${url}|${modo}`;
    if (texArte.has(clave)) { fn(texArte.get(clave)); return; }
    if (!esperandoArte.has(clave)) {
      esperandoArte.set(clave, []);
      cargarImagen(url).then((img) => {
        const espera = esperandoArte.get(clave) ?? [];
        esperandoArte.delete(clave);
        if (!vivo) return; // escena destruida
        if (!img) { fallidasArte.set(clave, [...(fallidasArte.get(clave) ?? []), ...espera]); return; } // se queda el dibujo de código y se reintenta luego
        const t = new THREE.Texture(img);
        t.colorSpace = THREE.SRGBColorSpace;
        if (modo === 'suelo') {
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.magFilter = THREE.NearestFilter;
          t.minFilter = THREE.LinearMipmapLinearFilter;
          t.generateMipmaps = true;
        } else {
          t.magFilter = THREE.NearestFilter;
          t.minFilter = THREE.NearestFilter;
          t.generateMipmaps = false;
        }
        t.needsUpdate = true;
        todasLasTexturas.add(t);
        texArte.set(clave, t);
        for (const f of espera) f(t);
      });
    }
    esperandoArte.get(clave).push(fn);
  }
  const anchoAlto = (t) => ({ w: t.image.naturalWidth || t.image.width, h: t.image.naturalHeight || t.image.height });

  const grupoTablero = new THREE.Group();
  scene.add(grupoTablero);
  const grupoUnidades = new THREE.Group();
  scene.add(grupoUnidades);
  const grupoEfectos = new THREE.Group();
  scene.add(grupoEfectos);

  let mapaActual = null;
  let celdas = [];                 // celdas[fila][columna] = { fila, columna, tipo, tope, x, z, marca }
  const unidades = new Map();      // id -> registro de la figura
  let suelo = null;                // el terreno natural (suelo.js)
  let cursorMalla = null;
  let cursorVisible = false;
  let cursorCelda = null;
  let rutaPool = [];

  // Reintenta las imágenes que no llegaron (red caída al abrir). Se llama cuando el navegador dice que vuelve la red y, como
  // mucho cada 15 segundos y cuatro veces, al sincronizar la partida; así una red mala no se queda con el dibujo de código
  // hasta recargar, y una caída larga no llena la red de peticiones.
  let ultimoReintento = 0, rondasReintento = 0;
  function reintentarArte(forzar = false) {
    if (!vivo) return;
    if (!fallidasArte.size) { if (forzar) suelo?.reintentar(); return; }
    const ahora = performance.now();
    if (!forzar && (ahora - ultimoReintento < 15000 || rondasReintento >= 4)) return;
    ultimoReintento = ahora;
    if (!forzar) rondasReintento++;
    suelo?.reintentar();
    const pendientes = [...fallidasArte];
    fallidasArte.clear();
    for (const [clave, lista] of pendientes) {
      const separador = clave.lastIndexOf('|');
      for (const fn of lista) conArte(clave.slice(0, separador), clave.slice(separador + 1), fn);
    }
  }
  const alVolverLaRed = () => reintentarArte(true);
  window.addEventListener('online', alVolverLaRed);

  // ---------------------------------------------------------------
  // Tablero: suelo natural continuo (suelo.js) y, encima, marcas de casilla que solo se ven cuando hacen falta
  // ---------------------------------------------------------------
  // Suelta lo que el tablero tenía propio (suelo, marcas, cursor); lo compartido (texturas y materiales de las marcas) se queda.
  function vaciarTablero() {
    if (suelo) { grupoTablero.remove(suelo.grupo); suelo.destruir(); suelo = null; }
    while (grupoTablero.children.length) {
      const h = grupoTablero.children[0];
      grupoTablero.remove(h);
      if (h.isMesh) h.geometry.dispose();
    }
  }

  // Marcas de casilla: ligeras y translúcidas (se ve el escenario debajo). Cada clase tiene su color Y su forma o su trazo
  // (cuadrado liso = moverse, rombo, mira, círculo de trazos, cruz, estrella, anillo), con un relleno suave y un borde fino
  // algo más marcado, con un filo oscuro muy tenue por fuera para que se lean sobre hierba, agua, tierra o bosque.
  function dibujarMarca(clase) {
    const L = 64, c = document.createElement('canvas');
    c.width = c.height = L;
    const g = c.getContext('2d');
    const col = COLOR_MARCA[clase];
    g.lineJoin = 'round'; g.lineCap = 'round';
    const trazar = (hacer, { relleno = null, ancho = 2.6, dash = [] } = {}) => {
      g.beginPath(); hacer();
      if (relleno) { g.globalAlpha = relleno; g.fillStyle = col; g.fill(); g.globalAlpha = 1; }
      g.setLineDash(dash);
      g.strokeStyle = 'rgba(8,10,24,0.4)'; g.lineWidth = ancho + 2.4; g.stroke();
      g.strokeStyle = col; g.lineWidth = ancho; g.stroke();
      g.setLineDash([]);
    };
    const cuadrado = (m) => () => { g.roundRect(m, m, L - 2 * m, L - 2 * m, 8); };
    const circulo = (r) => () => { g.arc(L / 2, L / 2, r, 0, Math.PI * 2); };
    switch (clase) {
      case 'mover': // cuadrado azul translúcido con borde fino (sin marco blanco ni punto)
        trazar(cuadrado(7), { relleno: 0.34 });
        break;
      case 'amenaza': // rombo naranja
        trazar(() => { g.moveTo(32, 7); g.lineTo(57, 32); g.lineTo(32, 57); g.lineTo(7, 32); g.closePath(); }, { relleno: 0.24 });
        break;
      case 'atacar': // mira roja: círculo con cuatro marcas hacia dentro
        trazar(circulo(25), { relleno: 0.34 });
        trazar(() => { for (const [x0, y0, x1, y1] of [[32, 5, 32, 17], [32, 47, 32, 59], [5, 32, 17, 32], [47, 32, 59, 32]]) { g.moveTo(x0, y0); g.lineTo(x1, y1); } }, { ancho: 3 });
        break;
      case 'objetivo': // círculo de trazos
        trazar(circulo(25), { relleno: 0.22, dash: [7, 6] });
        break;
      case 'curar': // cuadrado verde con cruz
        trazar(cuadrado(8), { relleno: 0.28 });
        trazar(() => { g.moveTo(32, 20); g.lineTo(32, 44); g.moveTo(20, 32); g.lineTo(44, 32); }, { ancho: 4 });
        break;
      case 'orden': // estrella
        trazar(() => { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 12 : 26; g[i ? 'lineTo' : 'moveTo'](32 + Math.cos(a) * r, 33 + Math.sin(a) * r); } g.closePath(); }, { relleno: 0.5 });
        break;
      case 'seleccion': // anillo
        trazar(circulo(25), { ancho: 4 });
        break;
      default: // 'ruta': huella redonda pequeña
        trazar(circulo(9), { relleno: 0.7, ancho: 2.6 });
    }
    return c;
  }
  const matMarcas = {};
  for (const clase of Object.keys(COLOR_MARCA)) {
    const t = textura(dibujarMarca(clase));
    t.magFilter = t.minFilter = THREE.LinearFilter;
    matMarcas[clase] = new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  }

  // Un trozo de plano pegado al suelo (sigue la pendiente), para marcas y cursor.
  function planoSobreSuelo(campo, x, z, lado, sobre) {
    const g = new THREE.PlaneGeometry(lado, lado, 4, 4).rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + x, campo.alturaEn(p.getX(i) + x, p.getZ(i) + z) + sobre, p.getZ(i) + z);
    return g;
  }

  function construirTablero(mapa) {
    vaciarTablero();
    mapaActual = mapa.join('|');
    celdas = [];
    suelo = crearSuelo({ mapa, conArte, respaldo: { hierba: texHierbaRep, roca: texRocaRep, agua: texAgua, punto: texPunto }, reducirMovimiento });
    grupoTablero.add(suelo.grupo);
    suelo.orientar(camera);
    const campo = suelo.campo;
    for (let f = 0; f < FILAS; f++) {
      celdas[f] = [];
      for (let c = 0; c < COLUMNAS; c++) {
        const tipo = mapa[f][c];
        const { x, z } = posicionCelda(f, c);
        // Donde pisa una figura: la altura real del suelo (el agua la deja a flote a la altura del agua; en el puente, sobre sus tablones).
        const tope = Math.max(campo.alturaEn(x, z), tipo === 'A' ? NIVEL_AGUA : 0) + (tipo === 'P' ? ALTO_PUENTE : 0);
        const marca = new THREE.Mesh(planoSobreSuelo(campo, x, z, 0.94, 0.05 + (tipo === 'P' ? ALTO_PUENTE : 0)), matMarcas.mover);
        marca.visible = false;
        marca.renderOrder = 2;
        grupoTablero.add(marca);
        celdas[f][c] = { fila: f, columna: c, tipo, tope, x, z, marca };
      }
    }
    // Marco del cursor de teclado.
    const lienzo = document.createElement('canvas');
    lienzo.width = lienzo.height = 16;
    const ctx = lienzo.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 16, 2); ctx.fillRect(0, 14, 16, 2); ctx.fillRect(0, 0, 2, 16); ctx.fillRect(14, 0, 2, 16);
    cursorMalla = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: textura(lienzo), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }),
    );
    cursorMalla.visible = false;
    cursorMalla.renderOrder = 3;
    grupoTablero.add(cursorMalla);
    ponerCursor();
    // Huellas de la ruta (se reutilizan): una por casilla que va pisando la unidad que camina.
    const huella = new THREE.PlaneGeometry(0.42, 0.42).rotateX(-Math.PI / 2);
    rutaPool = Array.from({ length: 16 }, () => { const m = new THREE.Mesh(huella, matMarcas.ruta); m.visible = false; m.renderOrder = 2; grupoTablero.add(m); return m; });
  }

  const topeDe = (f, c) => celdas[f][c].tope;

  // ---------------------------------------------------------------
  // Figuras: sprite de píxel de pie, sombra, aro de bando, aura y barra de vida
  // ---------------------------------------------------------------
  // Cada tipo y rango tiene un dibujo de código (de reserva) y, cuando llega, su imagen definitiva ya medida. Se crean
  // una sola vez y los comparten todas las unidades iguales.
  const figurasArte = new Map(); // "tipo:rango" -> { respaldo, real, medida }
  function figuraDe(u) {
    const k = `${u.tipo}:${u.rango}`;
    let f = figurasArte.get(k);
    if (!f) {
      f = { respaldo: textura(dibujarFigura(u)), real: null, medida: null };
      figurasArte.set(k, f);
      conArte(urlFigura(u.tipo, u.rango), 'nitida', (t) => {
        const m = medirFigura(t.image);
        if (!m) return; // no se puede medir: se queda el dibujo de código
        f.real = t;
        f.medida = tamanoEnMundo(m, u.rango >= 3 ? FACTOR_MITICO : 1); // los seres míticos se ven más grandes
        for (const r of unidades.values()) if (`${r.datos.tipo}:${r.datos.rango}` === k) aplicarFigura(r);
      });
    }
    return f;
  }

  // Pone a una unidad su dibujo y su tamaño. La imagen definitiva ocupa un lienzo cuadrado con los pies abajo: se
  // ajusta a una caja fija (sin deformarla) y guarda el alto visible, que usan la barra de vida, la flecha y el toque.
  function aplicarFigura(r) {
    const f = figuraDe(r.datos);
    if (f.real && f.medida) {
      r.sprite.material.map = f.real;
      r.sprite.center.set(0.5, 0);
      r.escX = f.medida.planoAncho; r.escY = f.medida.planoAlto; r.alto = f.medida.visible;
    } else {
      r.sprite.material.map = f.respaldo;
      r.sprite.center.set(0.5, 0.0625);
      r.escX = ALTO_FIGURA * 0.75; r.escY = ALTO_FIGURA; r.alto = ALTO_FIGURA;
    }
    r.sprite.scale.set(r.escX, r.escY, 1);
    r.aura.scale.set(1.9 * (r.datos.rango >= 3 ? FACTOR_MITICO : 1), 1.9 * (r.datos.rango >= 3 ? FACTOR_MITICO : 1), 1);
    ponerAltura(r);
  }

  function crearRegistro(u) {
    // Se piden ya las imágenes de los rangos que puede alcanzar, para que al subir de rango el cambio sea inmediato.
    const maxRango = UNIDADES[u.tipo]?.evolucion?.rango3 ? 3 : 2;
    for (let r = u.rango + 1; r <= maxRango; r++) cargarImagen(urlFigura(u.tipo, r));
    const grupo = new THREE.Group();
    const sombra = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: texSombra, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    sombra.position.y = 0.03;
    sombra.renderOrder = 2;
    const aro = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.86).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: texAro[u.bando], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    aro.position.y = 0.04;
    aro.renderOrder = 2;
    // Las figuras no usan la profundidad: un sprite mira a la cámara (que está muy inclinada), así que su parte alta se
    // metería dentro de un bloque o una colina que tenga detrás y quedaría cortada. Se dibujan siempre enteras, por orden de distancia.
    const mat = new THREE.SpriteMaterial({ map: figuraDe(u).respaldo, transparent: true, alphaTest: 0.3, depthTest: false, depthWrite: false });
    const sprite = new THREE.Sprite(mat);
    sprite.position.y = 0.04;
    sprite.renderOrder = 3;
    const lienzoBarra = document.createElement('canvas');
    pintarBarra(lienzoBarra, u.pv, u.pvMax, u.rango);
    const texBarra = textura(lienzoBarra);
    const barra = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBarra, transparent: true, depthTest: false }));
    barra.center.set(0.5, 0);
    barra.scale.set(0.74, 0.144, 1);
    barra.position.y = ALTO_FIGURA + 0.08;
    barra.renderOrder = 20;
    const color = colorAura(u.bando);
    if (!texAura[color]) texAura[color] = textura(dibujarAura(color));
    const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: texAura[color], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    aura.scale.set(1.9, 1.9, 1);
    aura.position.y = 0.6;
    aura.renderOrder = 2;
    aura.visible = false;
    grupo.add(sombra, aro, aura, sprite, barra);
    grupoUnidades.add(grupo);
    sprite.userData = { unidadId: u.id };
    const reg = { id: u.id, grupo, sprite, sombra, aro, aura, barra, lienzoBarra, texBarra, datos: u, pvVis: u.pv, base: new THREE.Vector3(), dx: 0, dz: 0, dy: 0, yBase: 0.04, yExtra: 0, vuela: false, escX: 0, escY: 0, alto: ALTO_FIGURA, fase: [...u.id].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 7 };
    unidades.set(u.id, reg);
    aplicarFigura(reg);
    return reg;
  }

  // Las voladoras flotan: la figura y su barra suben, la sombra y el aro se quedan en el suelo.
  function ponerAltura(reg) {
    reg.vuela = reg.datos.seMueve === 'volador';
    const vuelo = reg.vuela ? ALTURA_VUELO : 0;
    reg.yBase = 0.04 + vuelo;
    reg.barra.position.y = reg.alto + 0.08 + vuelo;
    reg.sombra.scale.set(reg.vuela ? 0.8 : 1, 1, reg.vuela ? 0.8 : 1);
  }

  function colocarEn(reg, fila, columna) {
    const { x, z } = posicionCelda(fila, columna);
    reg.base.set(x, topeDe(fila, columna), z);
    reg.grupo.position.copy(reg.base);
    reg.fila = fila; reg.columna = columna;
  }

  function repintarBarra(reg, pv = reg.pvVis) {
    pintarBarra(reg.lienzoBarra, pv, reg.datos.pvMax, reg.datos.rango);
    reg.texBarra.needsUpdate = true;
  }

  // Pone la escena exactamente igual que el estado: crea, mueve, repinta y borra lo que sobra.
  function sincronizar(estado) {
    reintentarArte();
    if (mapaActual !== estado.mapa.join('|')) construirTablero(estado.mapa);
    const vivos = new Set();
    for (const u of estado.unidades) {
      vivos.add(u.id);
      const reg = unidades.get(u.id) ?? crearRegistro(u);
      reg.datos = u;
      reg.pvVis = u.pv;
      colocarEn(reg, u.fila, u.columna);
      reg.grupo.visible = true;
      reg.grupo.scale.set(1, 1, 1);
      reg.dx = reg.dz = reg.dy = 0;
      reg.sprite.material.rotation = 0;
      reg.sprite.material.opacity = 1;
      reg.yExtra = 0;
      aplicarFigura(reg); // dibujo, tamaño y altura (también de la barra de vida)
      const agotada = u.actuado && u.bando === estado.bandoActivo;
      reg.agotada = agotada;
      reg.sprite.material.color.setRGB(agotada ? 0.55 : 1, agotada ? 0.55 : 1, agotada ? 0.62 : 1);
      reg.aura.visible = u.rango >= 3;
      reg.barra.material.opacity = 1;
      repintarBarra(reg, u.pv);
    }
    for (const [id, reg] of [...unidades]) {
      if (!vivos.has(id)) {
        grupoUnidades.remove(reg.grupo);
        liberarRegistro(reg);
        unidades.delete(id);
      }
    }
    limpiarEfectos();
  }

  // Libera lo que la figura tenía propio (formas, materiales y la textura de su barra); las texturas compartidas se quedan.
  function liberarRegistro(reg) {
    for (const hijo of reg.grupo.children) { if (hijo.isMesh) hijo.geometry.dispose(); hijo.material?.dispose(); } // la forma de los Sprite es compartida: no se toca
    reg.texBarra.dispose();
  }

  function limpiarEfectos() {
    flechas = [];
    while (grupoEfectos.children.length) {
      const h = grupoEfectos.children[0];
      grupoEfectos.remove(h);
      if (h.material) { if (h.material.map && h.material.map.userData.temporal) h.material.map.dispose(); h.material.dispose(); }
    }
  }

  // ---------------------------------------------------------------
  // Marcas de casillas y cursor
  // ---------------------------------------------------------------
  // Flechas que botan sobre las figuras que son objetivo (así se ven aunque otra figura tape la casilla).
  const lienzoFlecha = document.createElement('canvas');
  lienzoFlecha.width = 11; lienzoFlecha.height = 9;
  {
    const ctx = lienzoFlecha.getContext('2d');
    for (let y = 0; y < 9; y++) {
      const mitad = 5 - Math.floor(y * 0.6);
      ctx.fillStyle = '#10121a';
      ctx.fillRect(5 - mitad - 1 + 0, y, 2 * mitad + 3 - 0, 1);
    }
    for (let y = 1; y < 8; y++) {
      const mitad = 4 - Math.floor((y - 1) * 0.62);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(5 - mitad, y, 2 * mitad + 1, 1);
    }
  }
  const texFlecha = textura(lienzoFlecha);
  let flechas = [];
  let marcasActivas = [];
  function marcar({ celdas: lista = [], seleccion = null } = {}) {
    for (const m of marcasActivas) m.visible = false;
    marcasActivas = [];
    for (const f of flechas) { grupoEfectos.remove(f); f.material.dispose(); }
    flechas = [];
    const poner = (f, c, clase) => {
      const celda = celdas[f]?.[c];
      if (!celda) return;
      celda.marca.material = matMarcas[clase] ?? matMarcas.mover;
      celda.marca.userData.clase = clase;
      celda.marca.visible = true;
      marcasActivas.push(celda.marca);
    };
    if (seleccion) poner(seleccion[0], seleccion[1], 'seleccion');
    for (const m of lista) {
      poner(m.fila, m.columna, m.clase);
      if (m.clase === 'mover' || m.clase === 'seleccion') continue;
      const figura = [...unidades.values()].find((r) => r.grupo.visible && r.fila === m.fila && r.columna === m.columna);
      if (!figura) continue;
      const flecha = new THREE.Sprite(new THREE.SpriteMaterial({ map: texFlecha, color: COLOR_MARCA[m.clase] ?? '#fff', transparent: true, depthTest: false }));
      flecha.scale.set(0.3, 0.245, 1);
      flecha.center.set(0.5, 0);
      flecha.renderOrder = 22;
      flecha.userData = { fila: m.fila, columna: m.columna };
      grupoEfectos.add(flecha);
      flechas.push(flecha);
    }
  }

  function cursor(f, c) {
    cursorCelda = [f, c];
    ponerCursor();
  }
  function ponerCursor() {
    if (!cursorMalla || !cursorCelda) return;
    const celda = celdas[cursorCelda[0]]?.[cursorCelda[1]];
    if (!celda) return;
    cursorMalla.position.set(celda.x, celda.tope + 0.05, celda.z);
    cursorMalla.visible = cursorVisible;
  }
  function mostrarCursor(visible) {
    cursorVisible = visible;
    ponerCursor();
  }

  // ---------------------------------------------------------------
  // Cámara: inclinada. Encuadre base (todo el tablero a la vista) + zoom + desplazamiento (del dedo o de la acción)
  // ---------------------------------------------------------------
  const puntosEncuadre = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [-FONDO_BLOQUE, 1.6]) puntosEncuadre.push(new THREE.Vector3(sx * (COLUMNAS / 2 + 0.15), y, sz * (FILAS / 2 + 0.15)));
  const camaraBase = new THREE.Vector3();
  let siguiendo = false;           // la cámara se está moviendo sola hacia (oxObj, ozObj, zoomObj)

  function colocarCamara() {
    const signo = girado ? -1 : 1;
    camera.position.set(
      objetivoCamara.x,
      objetivoCamara.y + Math.sin(ELEVACION) * distancia,
      objetivoCamara.z + signo * Math.cos(ELEVACION) * distancia,
    );
    camera.lookAt(objetivoCamara);
    camera.updateMatrixWorld(true);
  }

  // Pone la cámara según el zoom y el desplazamiento actuales (siempre dentro de los límites).
  function aplicarCamara() {
    cam.zoom = acotarZoom(cam.zoom);
    const o = acotarDesplazamiento(cam.ox, cam.oz, cam.zoom, COLUMNAS / 2, FILAS / 2);
    cam.ox = o.x; cam.oz = o.z;
    distancia = cam.distBase / cam.zoom;
    objetivoCamara.set(cam.base.x + cam.ox, cam.base.y, cam.base.z + cam.oz);
    colocarCamara();
    camaraBase.copy(camera.position);
  }

  function limitesProyectados() {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const v = new THREE.Vector3();
    for (const p of puntosEncuadre) {
      v.copy(p).project(camera);
      minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x);
      minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y);
    }
    return { minX, maxX, minY, maxY };
  }

  // Distancia más corta a la que el tablero cabe (en todo, o solo en alto).
  function distanciaQueCabe(soloAlto) {
    let lo = 4, hi = 90;
    for (let i = 0; i < 30; i++) {
      distancia = (lo + hi) / 2;
      colocarCamara();
      const l = limitesProyectados();
      const maxAbs = soloAlto ? Math.max(Math.abs(l.minY), Math.abs(l.maxY)) : Math.max(Math.abs(l.minX), Math.abs(l.maxX), Math.abs(l.minY), Math.abs(l.maxY));
      if (maxAbs <= 0.97) hi = distancia; else lo = distancia;
    }
    return hi;
  }

  // Encuadre inicial: el tablero entero a la vista (zoom 1) y, si sobra altura (móvil vertical), se acerca hasta
  // que el alto del tablero llena la pantalla; los lados quedan recortados y se ven arrastrando.
  function encuadrar() {
    const w = contenedor.clientWidth || 1;
    const h = contenedor.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    objetivoCamara.set(0, 0.6, 0);
    for (let pasada = 0; pasada < 3; pasada++) {
      distancia = distanciaQueCabe(false);
      colocarCamara();
      // Centra el tablero en la pantalla desplazando el punto al que mira la cámara.
      const l = limitesProyectados();
      const cx = (l.minX + l.maxX) / 2, cy = (l.minY + l.maxY) / 2;
      const alto = Math.tan((camera.fov * Math.PI) / 360) * distancia;
      const derecha = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      const arriba = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      objetivoCamara.addScaledVector(derecha, cx * alto * camera.aspect).addScaledVector(arriba, cy * alto);
    }
    cam.base.copy(objetivoCamara);
    cam.distBase = distanciaQueCabe(false);
    const dAlto = distanciaQueCabe(true);
    cam.zoomInicial = acotarZoom(Math.min(1.6, cam.distBase / dAlto));
    cam.zoom = cam.zoomObj = cam.zoomInicial;
    cam.ox = cam.oz = cam.oxObj = cam.ozObj = 0;
    siguiendo = false;
    aplicarCamara();
    suelo?.orientar(camera);
  }

  function girar(valor) {
    girado = !!valor;
    encuadrar();
  }

  // Punto del suelo (a media altura del tablero) que hay bajo un punto de la pantalla.
  const rayoPuntero = new THREE.Raycaster(), planoSuelo = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.5);
  function puntoEnSuelo(px, py) {
    const r = renderer.domElement.getBoundingClientRect();
    rayoPuntero.setFromCamera(new THREE.Vector2(((px - r.left) / r.width) * 2 - 1, -(((py - r.top) / r.height) * 2 - 1)), camera);
    return rayoPuntero.ray.intersectPlane(planoSuelo, new THREE.Vector3());
  }

  // Mueve la cámara con el dedo (el mapa sigue al dedo), sin que la cámara automática lo pise.
  function arrastrarMapa(x0, y0, x1, y1) {
    const a = puntoEnSuelo(x0, y0), b = puntoEnSuelo(x1, y1);
    if (!a || !b) return;
    siguiendo = false;
    cam.ox += a.x - b.x; cam.oz += a.z - b.z;
    aplicarCamara();
    cam.oxObj = cam.ox; cam.ozObj = cam.oz; cam.zoomObj = cam.zoom;
  }

  // Acerca o aleja, manteniendo quieto el punto de la pantalla (cx, cy) bajo los dedos o el ratón.
  function zoomEn(factor, cx, cy) {
    siguiendo = false;
    const antes = puntoEnSuelo(cx, cy);
    cam.zoom = acotarZoom(cam.zoom * factor);
    aplicarCamara();
    const despues = puntoEnSuelo(cx, cy);
    if (antes && despues) { cam.ox += antes.x - despues.x; cam.oz += antes.z - despues.z; aplicarCamara(); }
    cam.oxObj = cam.ox; cam.ozObj = cam.oz; cam.zoomObj = cam.zoom;
  }

  // La cámara va sola (suave) hacia un zoom y un desplazamiento.
  function irA(ox, oz, zoom) {
    const z = acotarZoom(zoom);
    const o = acotarDesplazamiento(ox, oz, z, COLUMNAS / 2, FILAS / 2);
    cam.oxObj = o.x; cam.ozObj = o.z; cam.zoomObj = z;
    if (reducirMovimiento) { cam.ox = o.x; cam.oz = o.z; cam.zoom = z; aplicarCamara(); siguiendo = false; } else siguiendo = true;
  }
  const recentrar = () => irA(0, 0, cam.zoomInicial);

  // La cámara acompaña la acción: se centra en una o varias casillas. Si no es obligatorio (forzar), solo se mueve
  // cuando lo que pasa está cerca del borde de la pantalla (así no marea al jugador en sus propias jugadas).
  function enfocar(casillas, { forzar = false } = {}) {
    const lista = (casillas ?? []).filter((c) => c && celdas[c[0]]?.[c[1]]);
    if (!lista.length) return;
    let x = 0, z = 0, dentro = true;
    const v = new THREE.Vector3();
    for (const [f, c] of lista) {
      const ce = celdas[f][c];
      x += ce.x; z += ce.z;
      v.set(ce.x, ce.tope + 0.5, ce.z).project(camera);
      if (Math.abs(v.x) > 0.6 || Math.abs(v.y) > 0.6) dentro = false;
    }
    if (!forzar && dentro) return;
    irA(x / lista.length - cam.base.x, z / lista.length - cam.base.z, cam.zoomObj);
  }

  // ---------------------------------------------------------------
  // Tocar y mover el mapa: toque = casilla; arrastre = desplazar; pellizco o rueda = zoom; doble toque en el vacío = recentrar
  // ---------------------------------------------------------------
  let alTocar = null;

  // De un toque en pantalla a una casilla: gana la casilla cuyo centro (suelo o cuerpo de la figura)
  // queda más cerca del dedo. Así una figura de delante no tapa la casilla de detrás, y las
  // voladoras se tocan en su cuerpo o en su sombra.
  function casillaEn(clientX, clientY) {
    const r = renderer.domElement.getBoundingClientRect();
    const px = clientX - r.left, py = clientY - r.top;
    const v = new THREE.Vector3();
    const pantalla = (x, y, z) => { v.set(x, y, z).project(camera); return [((v.x + 1) / 2) * r.width, ((1 - v.y) / 2) * r.height]; };
    const arriba = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1); // «arriba» de la pantalla en el mundo: las figuras se dibujan de cara a la cámara
    const figuras = new Map();
    for (const u of unidades.values()) if (u.grupo.visible) figuras.set(`${u.fila},${u.columna}`, u);
    let mejor = null, mejorD = Infinity, ancho = 40;
    for (let f = 0; f < FILAS; f++) {
      for (let c = 0; c < COLUMNAS; c++) {
        const celda = celdas[f]?.[c];
        if (!celda) continue;
        const [ax, ay] = pantalla(celda.x, celda.tope, celda.z);
        let d = Math.hypot(px - ax, py - ay);
        const fig = figuras.get(`${f},${c}`);
        if (fig) {
          const medio = fig.alto * 0.45;
          const [bx, by] = pantalla(celda.x + arriba.x * medio, celda.tope + (fig.vuela ? ALTURA_VUELO : 0) + arriba.y * medio, celda.z + arriba.z * medio);
          d = Math.min(d, Math.hypot(px - bx, py - by) * 0.85);
        }
        if (d < mejorD) {
          mejorD = d; mejor = [f, c];
          ancho = Math.abs(pantalla(celda.x + 1, celda.tope, celda.z)[0] - ax) || ancho;
        }
      }
    }
    return mejor && mejorD <= ancho * 0.9 ? mejor : null;
  }

  // Posición en pantalla (píxeles de la ventana) de una casilla: sirve a las pruebas para tocar donde toca.
  function aPantalla(fila, columna, y = 0.5) {
    const v = posMundoBase(fila, columna, y).project(camera);
    const r = renderer.domElement.getBoundingClientRect();
    return [Math.round(r.left + ((v.x + 1) / 2) * r.width), Math.round(r.top + ((1 - v.y) / 2) * r.height)];
  }
  function posMundoBase(fila, columna, y) {
    const { x, z } = posicionCelda(fila, columna);
    return new THREE.Vector3(x, topeDe(fila, columna) + y, z);
  }

  const gestos = crearGestos();
  let ultimoVacio = null;          // último toque en el vacío (para el doble toque)
  const lienzoJuego = renderer.domElement;
  lienzoJuego.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return; // solo el botón principal o el dedo
    try { lienzoJuego.setPointerCapture(e.pointerId); } catch { /* sin captura: sigue funcionando */ }
    gestos.abajo(e.pointerId, e.clientX, e.clientY, performance.now());
  });
  lienzoJuego.addEventListener('pointermove', (e) => {
    for (const ev of gestos.mover(e.pointerId, e.clientX, e.clientY)) {
      if (ev.tipo === 'arrastre') arrastrarMapa(e.clientX - ev.dx, e.clientY - ev.dy, e.clientX, e.clientY);
      else if (ev.tipo === 'pellizco') {
        if (ev.dx || ev.dy) arrastrarMapa(ev.cx - ev.dx, ev.cy - ev.dy, ev.cx, ev.cy);
        if (ev.factor !== 1) zoomEn(ev.factor, ev.cx, ev.cy);
      }
    }
  });
  lienzoJuego.addEventListener('pointerup', (e) => {
    for (const ev of gestos.arriba(e.pointerId, e.clientX, e.clientY, performance.now())) {
      if (ev.tipo !== 'toque') continue;
      const celda = casillaEn(ev.x, ev.y);
      if (celda) { ultimoVacio = null; alTocar?.(celda[0], celda[1]); continue; }
      // Toque en el vacío: dos seguidos recentran la cámara.
      const ahora = performance.now();
      if (ultimoVacio && ahora - ultimoVacio.t < 380 && Math.hypot(ev.x - ultimoVacio.x, ev.y - ultimoVacio.y) < 40) { ultimoVacio = null; recentrar(); } else ultimoVacio = { x: ev.x, y: ev.y, t: ahora };
      alTocar?.(null, null);
    }
  });
  lienzoJuego.addEventListener('pointercancel', () => gestos.cancelar());
  lienzoJuego.addEventListener('lostpointercapture', (e) => { if (gestos.dedos) gestos.arriba(e.pointerId, e.clientX, e.clientY, Infinity); });
  lienzoJuego.addEventListener('wheel', (e) => { e.preventDefault(); zoomEn(factorDeRueda(e.deltaY), e.clientX, e.clientY); }, { passive: false });
  lienzoJuego.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------------------------------------------------------------
  // Motor de animaciones: tweens con promesa, a salvo de tabs ocultas y de velocidades
  // ---------------------------------------------------------------
  // Cada tween lleva su propio reloj («acum», en ms de animación): así acelerar a mitad de una animación
  // (tocando la pantalla) cambia la velocidad sin saltos, y una pestaña oculta no hace que todo termine de golpe.
  const tweens = [];
  function tween(duracion, fn) {
    return new Promise((resolver) => {
      tweens.push({ acum: 0, dur: Math.max(1, duracion), fn, resolver, primero: true });
    });
  }
  const esperar = (ms) => tween(ms, () => {});

  function actualizarTweens(dtMs) {
    const avance = Math.min(100, dtMs) * velocidad * ritmo;
    // Se recorre una copia: un tween puede crear otros al terminar.
    for (const t of [...tweens]) {
      if (!tweens.includes(t)) continue;
      if (t.primero) { t.primero = false; } else t.acum += avance;
      const p = Math.min(1, t.acum / t.dur);
      try { t.fn(p); } catch (e) { console.error(e); }
      if (p >= 1) { const i = tweens.indexOf(t); if (i >= 0) tweens.splice(i, 1); t.resolver(); }
    }
  }

  // Ritmo de las animaciones: 1 normal, más al tocar la pantalla para acelerar. «terminarTweens» las remata todas ya.
  function fijarRitmo(factor) { ritmo = Math.max(1, Math.min(30, Number(factor) || 1)); }
  function terminarTweens() { for (const t of tweens) t.acum = t.dur; }

  // ---------------------------------------------------------------
  // Herramientas de animación (las usa animador.js)
  // ---------------------------------------------------------------
  const reg = (id) => unidades.get(id);

  function posMundo(fila, columna, y = 0.7) {
    const { x, z } = posicionCelda(fila, columna);
    return new THREE.Vector3(x, topeDe(fila, columna) + y, z);
  }

  function moverFigura(id, ax, az, bx, bz, ay, by, p) {
    const r = reg(id);
    if (!r) return;
    r.grupo.position.set(ax + (bx - ax) * p, ay + (by - ay) * p, az + (bz - az) * p);
  }

  // Texto que sube y se desvanece sobre una posición del mundo.
  // Con «salta» el número aparece pequeño, rebota hasta hacerse grande y se asienta (el golpe «salta» a la vista).
  function texto(pos, cadena, color, { duracion = 900, sube = 0.9, escala = 1, salta = false } = {}) {
    const lienzo = dibujarTexto(cadena, color);
    const tex = new THREE.CanvasTexture(lienzo);
    tex.userData.temporal = true;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const s = new THREE.Sprite(mat);
    const alto = 0.34 * escala;
    s.scale.set(alto * (lienzo.width / lienzo.height), alto, 1);
    s.position.copy(pos);
    s.renderOrder = 30;
    grupoEfectos.add(s);
    const y0 = pos.y;
    const subida = reducirMovimiento ? 0 : sube;
    const ancho0 = s.scale.x, alto0 = s.scale.y;
    return tween(duracion, (p) => {
      s.position.y = y0 + subida * (1 - (1 - p) * (1 - p));
      if (salta && !reducirMovimiento) { const k = p < 0.12 ? 0.4 + (p / 0.12) * 1.0 : p < 0.26 ? 1.4 - ((p - 0.12) / 0.14) * 0.4 : 1; s.scale.set(ancho0 * k, alto0 * k, 1); }
      mat.opacity = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
      if (p >= 1) { grupoEfectos.remove(s); tex.dispose(); mat.dispose(); }
    });
  }

  // Chispas que salen en abanico.
  const lienzoChispa = document.createElement('canvas');
  lienzoChispa.width = lienzoChispa.height = 4;
  lienzoChispa.getContext('2d').fillStyle = '#fff';
  lienzoChispa.getContext('2d').fillRect(0, 0, 4, 4);
  const texChispa = textura(lienzoChispa);
  function chispas(pos, color, n = 10, { duracion = 600, radio = 0.8 } = {}) {
    if (reducirMovimiento) return Promise.resolve();
    const lista = [];
    for (let i = 0; i < n; i++) {
      const mat = new THREE.SpriteMaterial({ map: texChispa, color, transparent: true, depthTest: false });
      const s = new THREE.Sprite(mat);
      s.scale.set(0.09, 0.09, 1);
      s.position.copy(pos);
      s.renderOrder = 25;
      grupoEfectos.add(s);
      const ang = (i / n) * Math.PI * 2 + Math.random();
      lista.push({ s, mat, vx: Math.cos(ang) * radio * (0.5 + Math.random() * 0.6), vy: 0.3 + Math.random() * 0.9, vz: Math.sin(ang) * radio * 0.6 });
    }
    return tween(duracion, (p) => {
      for (const c of lista) {
        c.s.position.set(pos.x + c.vx * p, pos.y + c.vy * p - 0.9 * p * p, pos.z + c.vz * p);
        c.mat.opacity = 1 - p;
      }
      if (p >= 1) for (const c of lista) { grupoEfectos.remove(c.s); c.mat.dispose(); }
    });
  }

  // Anillo luminoso que se expande (subida de rango).
  function anillo(pos, color, duracion = 700) {
    const k = `anillo${color}`;
    if (!texAura[k]) texAura[k] = textura(dibujarAura(color));
    const mat = new THREE.SpriteMaterial({ map: texAura[k], transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
    const s = new THREE.Sprite(mat);
    s.position.copy(pos);
    s.renderOrder = 24;
    grupoEfectos.add(s);
    return tween(duracion, (p) => {
      const e = reducirMovimiento ? 1.6 : 0.6 + 2.2 * p;
      s.scale.set(e, e, 1);
      mat.opacity = 1 - p;
      if (p >= 1) { grupoEfectos.remove(s); mat.dispose(); }
    });
  }

  // Proyectiles dibujados en píxel: flecha (arco romano) y dardo (átlatl mexica). Apuntan hacia donde vuelan.
  const texProyectil = {};
  function texturaProyectil(tipo) {
    if (texProyectil[tipo]) return texProyectil[tipo];
    const c = document.createElement('canvas');
    c.width = 14; c.height = 5;
    const ctx = c.getContext('2d');
    const px = (x, y, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1); };
    const flecha = tipo === 'flecha';
    for (let x = 2; x <= 11; x++) px(x, 2, flecha ? '#a8703a' : '#5a3a1e');
    for (const [x, y] of [[0, 1], [1, 1], [0, 3], [1, 3], [1, 2]]) px(x, y, flecha ? '#ffffff' : '#4cc96e');
    if (flecha) { px(11, 1, '#e6ecf2'); px(11, 3, '#e6ecf2'); px(12, 2, '#ffffff'); px(13, 2, '#ffffff'); }
    else { for (const [x, y] of [[11, 1], [11, 3], [12, 2], [13, 2], [12, 1], [12, 3]]) px(x, y, '#2b2b35'); px(13, 2, '#9aa0aa'); }
    texProyectil[tipo] = textura(c);
    return texProyectil[tipo];
  }

  // Proyectil que vuela de un punto a otro: tipo 'flecha' o 'dardo' (si no, una chispa).
  function proyectil(desde, hasta, tipo = 'flecha', duracion = 260) {
    const mat = new THREE.SpriteMaterial({ map: tipo === 'chispa' ? texChispa : texturaProyectil(tipo), transparent: true, depthTest: false });
    const s = new THREE.Sprite(mat);
    if (tipo === 'chispa') s.scale.set(0.16, 0.16, 1); else s.scale.set(0.56, 0.2, 1);
    s.renderOrder = 25;
    grupoEfectos.add(s);
    const arco = (p) => new THREE.Vector3().lerpVectors(desde, hasta, p).setY(desde.y + (hasta.y - desde.y) * p + Math.sin(p * Math.PI) * 0.5);
    const rotar = (p) => {
      const a = arco(Math.min(1, p + 0.03)).project(camera), b = arco(Math.max(0, p - 0.03)).project(camera);
      mat.rotation = Math.atan2(a.y - b.y, (a.x - b.x) * camera.aspect);
    };
    return tween(duracion, (p) => {
      s.position.copy(arco(p));
      if (tipo !== 'chispa') rotar(p);
      if (p >= 1) { grupoEfectos.remove(s); mat.dispose(); }
    });
  }

  // Rayo mágico desde arriba: baja en zigzag hasta la casilla, destella y se apaga. La promesa se cumple
  // cuando el rayo toca (el golpe llega entonces); el destello sigue un poco más por su cuenta.
  const texRayo = {};
  function texturaRayo(color) {
    if (texRayo[color]) return texRayo[color];
    const c = document.createElement('canvas');
    c.width = 11; c.height = 48;
    const ctx = c.getContext('2d');
    let x = 5, dir = 1;
    for (let y = 0; y < 48; y++) {
      if (y % 6 === 0) { dir = -dir; }
      x = Math.max(2, Math.min(8, x + dir));
      ctx.fillStyle = color; ctx.fillRect(x - 1, y, 3, 1);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, 1, 1);
    }
    texRayo[color] = textura(c);
    return texRayo[color];
  }
  function rayo(pos, color = '#9fe3ff', duracion = 520) {
    const alto = 3.2;
    const arriba = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1); // «arriba» de la pantalla: el rayo cuelga recto en pantalla
    const mat = new THREE.SpriteMaterial({ map: texturaRayo(color), transparent: true, depthTest: false });
    const s = new THREE.Sprite(mat);
    s.center.set(0.5, 1);
    s.position.copy(pos).addScaledVector(arriba, alto);
    s.scale.set(0.6, reducirMovimiento ? alto : 0.01, 1);
    s.renderOrder = 26;
    grupoEfectos.add(s);
    const kHalo = `halo${color}`;
    if (!texAura[kHalo]) texAura[kHalo] = textura(dibujarAura(color));
    const matHalo = new THREE.SpriteMaterial({ map: texAura[kHalo], transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, opacity: 0 });
    const halo = new THREE.Sprite(matHalo);
    halo.position.set(pos.x, pos.y + 0.3, pos.z);
    halo.renderOrder = 24;
    grupoEfectos.add(halo);
    const baja = reducirMovimiento ? esperar(60) : tween(130, (p) => { s.scale.set(0.6, alto * p + 0.01, 1); });
    return baja.then(() => {
      tween(duracion, (p) => {
        const parpadeo = reducirMovimiento ? 1 : (Math.floor(p * 10) % 2 === 0 ? 1 : 0.55);
        mat.opacity = (1 - p) * parpadeo;
        const e = reducirMovimiento ? 1.5 : 0.8 + 1.6 * p;
        halo.scale.set(e, e, 1);
        matHalo.opacity = (1 - p) * 0.9;
        if (p >= 1) { grupoEfectos.remove(s); grupoEfectos.remove(halo); mat.dispose(); matHalo.dispose(); }
      });
    });
  }

  function temblar(amp = 0.08, duracion = 240) {
    if (reducirMovimiento) return;
    const ahora = performance.now();
    temblor = { amp, ini: ahora, fin: ahora + duracion / (velocidad * ritmo) };
  }

  // Color temporal de la figura (destello al recibir un golpe).
  function destello(id, rgbs, duracion = 260) {
    const r = reg(id);
    if (!r) return Promise.resolve();
    const [a, b] = rgbs;
    return tween(duracion, (p) => {
      const q = p < 0.35 ? a : b;
      const k = p < 0.35 ? 1 : 1 - (p - 0.35) / 0.65;
      const base = r.agotada ? [0.55, 0.55, 0.62] : [1, 1, 1];
      r.sprite.material.color.setRGB(base[0] + (q[0] - base[0]) * k, base[1] + (q[1] - base[1]) * k, base[2] + (q[2] - base[2]) * k);
    });
  }

  function animarPv(id, hasta, duracion = 320) {
    const r = reg(id);
    if (!r) return Promise.resolve();
    const desde = r.pvVis;
    return tween(duracion, (p) => {
      r.pvVis = desde + (hasta - desde) * p;
      repintarBarra(r, Math.round(r.pvVis * 4) / 4);
    });
  }

  // Cambia la figura al subir de rango (nuevo dibujo, barra y aura) sin tocar la posición.
  function cambiarFigura(id, datos) {
    const r = reg(id);
    if (!r) return;
    r.datos = datos;
    aplicarFigura(r);
    r.aura.visible = datos.rango >= 3;
    repintarBarra(r, r.pvVis);
  }

  function fijarPv(id, pv, datos) {
    const r = reg(id);
    if (!r) return;
    if (datos) r.datos = datos;
    r.pvVis = pv;
    repintarBarra(r, pv);
  }

  // Huellas de la ruta: se marcan las casillas por las que va a pasar la unidad y se quitan según las pisa.
  function mostrarRuta(lista) {
    rutaPool.forEach((m, i) => {
      const c = lista[i];
      const ce = c ? celdas[c[0]]?.[c[1]] : null;
      m.visible = !!ce;
      if (ce) m.position.set(ce.x, ce.tope + 0.07, ce.z);
    });
  }
  const ocultarRuta = () => { for (const m of rutaPool) m.visible = false; };
  const quitarHuella = (i) => { if (rutaPool[i]) rutaPool[i].visible = false; };

  // Nubecita de polvo al pisar o caer (se ensancha y se desvanece).
  function polvo(pos, { n = 4, color = 0xd9c9a3, tam = 0.22 } = {}) {
    if (reducirMovimiento) return Promise.resolve();
    const lista = [];
    for (let i = 0; i < n; i++) {
      const mat = new THREE.SpriteMaterial({ map: texPunto, color, transparent: true, depthTest: false, opacity: 0.7 });
      const sp = new THREE.Sprite(mat);
      sp.renderOrder = 23;
      grupoEfectos.add(sp);
      const a = (i / n) * Math.PI * 2 + Math.random();
      lista.push({ sp, mat, vx: Math.cos(a) * (0.25 + Math.random() * 0.2), vz: Math.sin(a) * 0.15, vy: 0.12 + Math.random() * 0.15 });
    }
    return tween(420, (p) => {
      for (const d of lista) {
        d.sp.position.set(pos.x + d.vx * p, pos.y + 0.05 + d.vy * p, pos.z + d.vz * p);
        const e = tam * (0.6 + 1.6 * p); d.sp.scale.set(e, e, 1);
        d.mat.opacity = 0.7 * (1 - p);
      }
      if (p >= 1) for (const d of lista) { grupoEfectos.remove(d.sp); d.mat.dispose(); }
    });
  }

  // Parada brevísima de todo el movimiento justo al impactar un golpe (la sensación de «peso»). Con el ritmo acelerado no se hace.
  function congelar(ms = 60) {
    if (reducirMovimiento || ritmo > 2) return Promise.resolve();
    congeladoHasta = performance.now() + ms;
    return new Promise((r) => setTimeout(r, ms));
  }

  // Salto de una figura (para caminar con bote, celebrar un rango o esquivar).
  function saltar(id, altura = 0.2, ms = 220) {
    const r = reg(id);
    if (!r || reducirMovimiento) return Promise.resolve();
    return tween(ms, (p) => { r.yExtra = Math.sin(p * Math.PI) * altura; if (p >= 1) r.yExtra = 0; });
  }

  // Aplastar y estirar la figura (anticipación antes de un golpe, aterrizaje tras un salto). k > 0 estira hacia arriba.
  function rebotar(id, k = 0.12, ms = 160) {
    const r = reg(id);
    if (!r || reducirMovimiento) return Promise.resolve();
    return tween(ms, (p) => {
      const q = Math.sin(p * Math.PI) * k;
      r.sprite.scale.set(r.escX * (1 - q * 0.8), r.escY * (1 + q), 1);
      if (p >= 1) r.sprite.scale.set(r.escX, r.escY, 1);
    });
  }

  // ---------------------------------------------------------------
  // Bucle de dibujo
  // ---------------------------------------------------------------
  let reloj = 0, ultimoCuadro = 0, congeladoHasta = 0;
  function dibujar(ahora) {
    reloj = ahora / 1000;
    // Cámara que se mueve sola (seguir la acción, recentrar): amortiguada, sin saltos.
    const dt = Math.min(0.1, Math.max(0, (ahora - ultimoCuadro) / 1000));
    if (ahora >= congeladoHasta) actualizarTweens(dt * 1000);
    ultimoCuadro = ahora;
    if (siguiendo) {
      const k = 1 - Math.exp(-dt * 4.5);
      cam.ox += (cam.oxObj - cam.ox) * k; cam.oz += (cam.ozObj - cam.oz) * k; cam.zoom += (cam.zoomObj - cam.zoom) * k;
      if (Math.abs(cam.oxObj - cam.ox) + Math.abs(cam.ozObj - cam.oz) + Math.abs(cam.zoomObj - cam.zoom) < 0.004) { cam.ox = cam.oxObj; cam.oz = cam.ozObj; cam.zoom = cam.zoomObj; siguiendo = false; }
      aplicarCamara();
    }
    suelo?.actualizar(reloj); // agua, hierba y árboles que se mecen, motas
    for (const r of unidades.values()) {
      // Vaivén suave de las voladoras (quieto con movimiento reducido); la sombra se encoge cuando suben.
      const vaiven = r.vuela && !reducirMovimiento ? Math.sin(reloj * 2.2 + r.fase) : 0;
      r.sprite.position.y = r.yBase + r.yExtra + vaiven * 0.05;
      if (r.vuela) r.sombra.scale.set(0.8 - vaiven * 0.04, 1, 0.8 - vaiven * 0.04);
      if (r.aura.visible) {
        const l = 0.75 + 0.25 * Math.sin(reloj * 3);
        r.aura.material.opacity = reducirMovimiento ? 0.8 : l;
      }
    }
    // Las marcas de acción laten un poco (siempre muy visibles: nunca bajan de 0,72).
    const pulso = reducirMovimiento ? 1 : 0.86 + 0.14 * Math.sin(reloj * 5);
    matMarcas.seleccion.opacity = matMarcas.objetivo.opacity = matMarcas.atacar.opacity = Math.min(1, 0.8 + 0.2 * pulso) * (reducirMovimiento ? 1 : pulso);
    if (cursorMalla && cursorMalla.visible) cursorMalla.material.opacity = reducirMovimiento ? 1 : 0.6 + 0.4 * Math.sin(reloj * 6);
    for (const f of flechas) {
      const r = [...unidades.values()].find((u) => u.fila === f.userData.fila && u.columna === f.userData.columna);
      if (!r) continue;
      const { x, z } = posicionCelda(f.userData.fila, f.userData.columna);
      f.position.set(x, topeDe(f.userData.fila, f.userData.columna) + r.alto + 0.3 + (r.vuela ? ALTURA_VUELO : 0) + (reducirMovimiento ? 0 : Math.abs(Math.sin(reloj * 4)) * 0.12), z);
    }
    // Temblor de cámara.
    camera.position.copy(camaraBase);
    if (temblor.fin > ahora) {
      const k = (temblor.fin - ahora) / (temblor.fin - temblor.ini);
      camera.position.x += (Math.random() - 0.5) * 2 * temblor.amp * k;
      camera.position.y += (Math.random() - 0.5) * 2 * temblor.amp * k;
    }
    // Aviso a la interfaz flotante cuando la cámara se ha movido (para que las tarjetas sigan a su unidad).
    const firma = camera.position.x + camera.position.y * 3.1 + camera.position.z * 7.7 + objetivoCamara.x * 1.3 + objetivoCamara.z * 2.9 + camera.aspect * 11;
    if (Math.abs(firma - ultimaFirmaCamara) > 1e-5) { ultimaFirmaCamara = firma; alMoverCamara(); }
    renderer.render(scene, camera);
  }
  let ultimaFirmaCamara = NaN;
  let alMoverCamara = () => {};

  let cuadro = 0;
  function bucle(ahora) {
    if (!vivo) return;
    cuadro = requestAnimationFrame(bucle);
    try { dibujar(ahora); } catch (e) { console.error('Error al dibujar:', e); }
  }
  cuadro = requestAnimationFrame(bucle);

  // Reencuadra al girar o cambiar de tamaño (varios avisos seguidos se juntan en uno).
  let pendiente = false;
  function pedirEncuadre() {
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(() => { pendiente = false; encuadrar(); });
  }
  const observador = new ResizeObserver(pedirEncuadre);
  observador.observe(contenedor);
  window.addEventListener('resize', pedirEncuadre);
  window.addEventListener('orientationchange', pedirEncuadre);

  // Si el navegador pierde el contexto gráfico, se avisa y se intenta recuperar.
  let alCambiarContexto = () => {};
  renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); alCambiarContexto('perdido'); });
  renderer.domElement.addEventListener('webglcontextrestored', () => { pedirEncuadre(); alCambiarContexto('recuperado'); });

  encuadrar();

  return {
    THREE, sincronizar, marcar, cursor, mostrarCursor, girar, encuadrar, tween, esperar,
    alTocar: (fn) => { alTocar = fn; },
    alMoverCamara: (fn) => { alMoverCamara = fn; },
    alContexto: (fn) => { alCambiarContexto = fn; },
    casillaEn, aPantalla, posMundo, reg, moverFigura, texto, chispas, anillo, proyectil, rayo, temblar, destello,
    animarPv, cambiarFigura, fijarPv, topeDe, reducirMovimiento, ALTO_FIGURA, ALTURA_VUELO,
    enfocar, recentrar, fijarRitmo, terminarTweens, mostrarRuta, ocultarRuta, quitarHuella, polvo, congelar, saltar, rebotar,
    get zoom() { return cam.zoom; }, get ritmo() { return ritmo; },
    estadisticas: () => ({ ...renderer.info.render, ...renderer.info.memory, suelo: suelo?.info() }),
    get girado() { return girado; },
    celdas: () => celdas, canvas: renderer.domElement,
    destruir() {
      vivo = false; cancelAnimationFrame(cuadro); observador.disconnect();
      window.removeEventListener('online', alVolverLaRed);
      for (const t of todasLasTexturas) t.dispose();
      vaciarTablero();
      for (const m of Object.values(matMarcas)) m.dispose();
      renderer.dispose(); renderer.domElement.remove();
    },
  };
}

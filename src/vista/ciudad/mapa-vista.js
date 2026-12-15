// El mapa de la ciudad mexica en pantalla: un lienzo (canvas) con una sola vista fija (se arrastra y se pellizca; no gira), suelo dibujado,
// piezas recortadas (edificios, bosques, manadas, canteras), figuras en píxeles encima y solo una pequeña sombra de contacto, sin sombras largas.
// Para quién: quien juega (móvil vertical primero). Módulo: Conquista · ciudad mexica (pantalla). No contiene reglas: lee el estado y avisa de los toques.
// Fase 5: dibuja la ruta (puntos) de las unidades que caminan solas hacia su destino.
// Aspecto unificado: cada edificio asienta sobre un parche de tierra, un solo tono cálido cubre suelo, piezas y figuras.
// Lo que el rival esconde en el bosque no se dibuja (el jugador no lo ve); lo propio escondido lleva el rótulo «Escondida».
// Fase 7: velo de niebla plano (oscuro donde no se ha explorado, atenuado donde se vio y ya no se ve), edificios rivales como recuerdo, recursos solo si están explorados.
// Fase 12 (tiempo real): las unidades se deslizan por casillas durante todo el pulso y las barras de obra, entreno y mejora avanzan suaves (`deslizar`, `suave`).
// Fase 11: el suelo, la orilla, el decorado y el marco pasan a escenario.js (dibujos nuevos); bosque en mezcla de árboles, agua con movimiento y sombras de contacto.
// Fase 10: suelo vivo (hierba más viva con manchas, decorado por semilla, tierra pisada orgánica), edificios más grandes con su orden de pintado y siluetas de quien queda tapado, bosque en masa y niebla menos negra.
// Fase 9: sitios del mapa dibujados por código (provisionales, de frente, con la bandera del dueño), velocidad base ajustable, humo de edificio dañado más claro y rótulo de mejora en marcha.
// Fase 8: sin caminos de tierra; casillas válidas al construir (el resto se apaga); recursos alcanzables con su icono y +N; obra por fases, polvo y «¡Listo!»; sacudida al golpe; humo si está dañado.
// Fase 13: capa del suelo por trozos (solo los visibles), mapa sin marco, cámara con inercia y pastilla de tiempo que queda sobre cada edificio.
// Fase 14 (pantalla): trozos del suelo pintados por adelantado (de uno en uno, sin pintar dos de golpe mientras se arrastra), deslizamiento continuo por longitud de camino,
// zona de toque generosa (unidad > edificio > casilla, alterna entre juntas), márgenes de cámara según los menús y marca de destino.

import { crearGestos, factorDeRueda } from '../camara.js';
import { cargarImagen, urlFigura, medirFigura, CAJA_FIGURA } from '../arte.js';
import {
  FILAS, COLUMNAS, EDIFICIOS, CIUDADES, UNIDADES, SITIOS, MEJORAS, AVANCES_EDAD, turnosDeEntrenar, edadDe, esChinampa, esVisiblePara, estaEscondida, casillaVista, casillaExplorada, edificiosRivalesConocidos, civDe, figuraDe, esAldeano, edificioEn, principal, trabajoDeEdificio, formaDe, edificioTransformado, CULTOS, idCulto
} from '../../conquista/ciudad/index.js';
import { clavesConRespaldo, DIBUJOS, ALIAS_RECURSOS, urlFiguraCiudad } from './catalogo-dibujos.js';
import { posturaDeManada } from './fauna-puro.js';
import { figuraDeObreroTransformado } from './guia-ritual-puro.js';
import { rellenosDeMuro, formaDeMuro, esTramoDeMuro } from './muro-vista-puro.js';
import { pintarEscenario, tirasDeAgua, arbolesSueltos, listaDeDecorado, MARGEN, TROZO } from './escenario.js';
import { fotogramaDeUnidad, anchoDeFotograma, figuraAnimada, urlTiraAldeano, miradaDe, decidirPuntero, elegirToque, encadenarDeslize, posicionDeslize, limitesVerticales, centroParaVer, pedirCuadro, rectsDeSuelo, trozosQueToca } from './pantalla-puro.js';
import { FUENTES_CULTO } from '../../conquista/ciudad/yacimientos-culto.js';
import { cargarArte, textura, dibujoDe, spriteAldeano, imagenObrero, ICONOS, pedirTransformado, dibujoCargado } from './arte-ciudad.js';
import { claveTransformado } from './catalogo-dibujos.js';
import { formaVisible, claveDeTerritorio, duracionDe } from './transformacion-visual-puro.js';
import { crearSueloTransformado, lienzoDeDecoracion, RES as RES_SUELO_T } from './suelo-transformado.js';
import { nuevaOnda, progresoDe, radioActual, cambioEn, pasoEn, temblorDe, dibujarOnda } from './onda-transformacion.js';

const TS = 112;              // tamaño de una casilla en la capa del suelo (píxeles)
const ZOOM_MAX = 120;
const TINTE = '#f8eed8';     // el tono cálido común que se multiplica sobre todo el dibujo
const TINTA = '#24160f';

export function crearMapaVista(contenedor, { reducirMovimiento = false, velocidad = 1 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'ci-lienzo';
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Mapa de la ciudad');
  contenedor.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  let W = 300, H = 500, dpr = 1, dprMax = 1, dpr0 = null; // dpr0: resolución que se ha dejado la calidad adaptativa (null = la máxima)
  let estado = null;
  const cam = { x: COLUMNAS / 2, y: FILAS / 2, zoom: 44 };
  let marcas = { mover: [], atacar: [], obra: [], ayuda: [], ruta: [], recursos: [], atenuar: false, bandera: null, seleccion: null, trabajo: new Map() };
  // Fase 13: la capa del suelo se guarda por trozos (TROZO×TROZO casillas) que se pintan al entrar en pantalla y se sueltan cuando se alejan.
  const registroTrozos = [];  // fase 14: [instante, ms] de cada trozo pintado (para medir los tirones)
  const trozos = new Map(); // 'f,c' del trozo → { lienzo, clave, uso }
  let generacion = 0, copiaSuelo = null, claveMapa = '', usoTrozos = 0, pintadosAhora = 0, trozosFaltan = false;
  let arteListo = false;
  // La transformación: suelo nuevo de tu culto (siempre que `formaDe` lo diga) y, durante 4-6 s al acabar el ritual, la onda que lo va revelando (onda-transformacion.js).
  const sueloT = crearSueloTransformado();
  let onda = null, tOnda = 1;           // animación en curso (o null) y su avance 0..1 en este cuadro
  const transformados = new Set();       // edificios que en la celebración ya han pasado a su dibujo nuevo
  const saltos = new Map();              // id de edificio → { t0 } mientras da su saltito de cambio de edad
  const edadVista = {};                  // bando → edad que se dibuja (para cambiar el aspecto justo en la celebración)
  const acciones = new Map();            // fase 27: id → { t0, dir } desde cuándo golpea, dispara o cura (para la tira de atacar)
  const fases = new Map();               // fase 26: id → { f, c, d, dir } distancia recorrida y hacia dónde mira, para elegir el fotograma de andar
  const visual = new Map();              // id → { f, c, alfa } mientras se anima una unidad
  const deslizes = new Map();            // fase 12 (tiempo real): id → { pts: [[f, c]…], t0, dur }: la unidad se desliza de casilla en casilla durante todo el pulso
  const suaves = new Map();              // fase 12: clave → { desde, hasta, t0, dur }: valores (barras de obra, de entreno…) que avanzan suaves entre un pulso y el siguiente
  let corriendo = false;                 // fase 21: la partida corre (no está en pausa): se pinta en cada cuadro del navegador, no a 12 por segundo
  let msPulso = 1500;                    // lo que dura un pulso a la velocidad elegida (para que el deslizamiento llene justo el pulso)
  const efectos = [];
  const sacudidas = [];                  // golpes recibidos: { f, c, t0 } (el que está en esa casilla tiembla un instante)
  const obraVista = new Map();           // id de edificio → si ya estaba terminado la última vez (para celebrar cuando se termina)
  const sacudidaEn = (f, c, ahora) => { // desplazamiento horizontal de la sacudida (en píxeles) de lo que hay en esa casilla
    let dx = 0;
    for (let i = sacudidas.length - 1; i >= 0; i -= 1) {
      const k = sacudidas[i], t = (ahora - k.t0) / 280;
      if (t >= 1) { sacudidas.splice(i, 1); continue; }
      if (k.f === f && k.c === c) dx += Math.sin(t * 34) * (1 - t) * cam.zoom * 0.07;
    }
    return dx;
  };
  const figuras = new Map(), medidas = new Map();
  let hojaAbierta = false;               // la tarjeta de abajo está a la vista
  let insetArriba = 0, insetAbajo = 0;   // fase 14: píxeles que tapan los menús por arriba y por abajo (el mapa se puede arrastrar para sacar cualquier casilla de debajo)
  let tween = null;                      // fase 14: la cámara se recoloca sola con suavidad: { x0, y0, x1, y1, t0, dur }
  let dedosAbajo = 0, ultimaPosicion = [], suprimirToque = false;
  const costeCuadros = []; // fase 14: ms que cuesta pintar cada cuadro (para medir los tirones)
  let sucio = true, animando = 0, rafId = 0, tiempo = 0, ultimoAmbiente = 0;
  const oyentes = { tocar: null, arrastrar: null, puedeArrastrar: null };
  let arrastreU = null; // fase 16: dedo apoyado sobre una unidad propia: { pointerId, id, x0, y0, x, y, activo, f, c } (x, y en píxeles del dedo dentro del mapa)
  let velBase = velocidad;
  let vel = velocidad;

  // ---------------------------------------------------------------
  // Cámara: casillas a píxeles, límites y centrado
  // ---------------------------------------------------------------
  const px = (c) => (c - cam.x) * cam.zoom + W / 2;
  const py = (f) => (f - cam.y) * cam.zoom + H / 2;
  // Límites de la cámara (fase 14): el mapa se puede arrastrar más allá de su borde lo justo para dejar cualquier casilla por encima de los menús de arriba y de abajo.
  function limitesY(zoom) {
    return limitesVerticales({ H, zoom, filas: FILAS, insetArriba, insetAbajo, holgura: MARGEN });
  }
  function acotar() {
    const minZ = Math.max(24, Math.min(W / COLUMNAS, H / FILAS)); // no se aleja más de lo que cabe en memoria (trozos visibles)
    cam.zoom = Math.min(ZOOM_MAX, Math.max(minZ, cam.zoom));
    const mitadX = W / 2 / cam.zoom, holg = MARGEN;
    cam.x = COLUMNAS + 2 * holg <= 2 * mitadX ? COLUMNAS / 2 : Math.min(COLUMNAS + holg - mitadX, Math.max(mitadX - holg, cam.x));
    const l = limitesY(cam.zoom);
    cam.y = l.min > l.max ? (l.min + l.max) / 2 : Math.min(l.max, Math.max(l.min, cam.y));
  }

  // ---------------------------------------------------------------
  // Edad con la que se dibuja cada ciudad
  // ---------------------------------------------------------------
  const edadDeDibujo = (bando) => edadVista[bando] ?? edadDe(estado, bando);

  // ---------------------------------------------------------------
  // Capa del suelo: hierba, agua con orilla, parches bajo los edificios y adornos. Se pinta una vez por cambio.
  // ---------------------------------------------------------------
  const hash = (f, c, k = 0) => { let h = (f * 73856093) ^ (c * 19349663) ^ (k * 83492791); h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  // Fase 23: nada de claves de texto por cuadro. `generacion` sube cuando hay que tirar todo el suelo (partida nueva, arte recién cargado); un cambio pequeño del
  // terreno o de los edificios repinta solo un rectángulo (ver revisarSuelo). `copiaSuelo` es lo último que se pintó, para saber qué cambió.

  const img = (n) => textura(`esc-${n}`);
  let tirasAgua = [], sueltos = [];
  // Un trozo se pinta por BANDAS de filas (fase 14): cada llamada pinta una banda y, si falta alguna, pide otro cuadro; así ningún cuadro paga un trozo entero.
  const BANDA = TROZO / 2;
  const bandasDe = (r) => Math.ceil((r.f1 - r.f0) / BANDA);
  function pintarTrozo(tf, tc, clave) {
    const t0 = performance.now();
    const r = { f0: tf * TROZO, f1: Math.min(FILAS, (tf + 1) * TROZO), c0: tc * TROZO, c1: Math.min(COLUMNAS, (tc + 1) * TROZO) };
    const k = `${tf},${tc}`;
    let t = trozos.get(k);
    if (!t) {
      t = { lienzo: document.createElement('canvas'), clave: null, uso: 0, curso: null, hecho: 0, nunca: 0 }; trozos.set(k, t); // null y no '': un trozo sin edificios cerca tiene clave '' y se habría dado por pintado sin pintarlo
      t.lienzo.width = (r.c1 - r.c0) * TS; t.lienzo.height = (r.f1 - r.f0) * TS;
    }
    if (t.curso !== clave) { t.curso = clave; t.hecho = 0; }
    const f0 = r.f0 + t.hecho * BANDA, f1 = Math.min(r.f1, f0 + BANDA), g = t.lienzo.getContext('2d'), y0 = (f0 - r.f0) * TS;
    g.clearRect(0, y0, t.lienzo.width, (f1 - f0) * TS);
    g.save(); g.translate(0, y0); pintarEscenario(g, estado, img, TS, { f0, f1, c0: r.c0, c1: r.c1 }); g.restore();
    t.hecho += 1; t.nunca = Math.max(t.nunca, t.hecho);
    if (t.hecho >= bandasDe(r)) t.clave = clave; else trozosFaltan = true;
    tiempoCapa = performance.now() - t0; pintadosAhora += 1; registrarSuelo(1, tiempoCapa); registroTrozos.push([Math.round(t0), +tiempoCapa.toFixed(1)]); if (registroTrozos.length > 400) registroTrozos.shift();
    return t;
  }
  const instantaneaSuelo = () => ({ mapa: estado.mapa.slice(), edificios: estado.edificios.map((e) => ({ fila: e.fila, columna: e.columna, tipo: e.tipo })), decorado: listaDeDecorado(estado) });
  function pintarSuelo() { // cambia el mapa entero (partida nueva, arte recién cargado): se tiran todos los trozos y la lista de agua y árboles sueltos se rehace
    generacion += 1;
    for (const t of trozos.values()) { t.lienzo.width = 0; t.lienzo.height = 0; }
    trozos.clear();
    tirasAgua = tirasDeAgua(estado); sueltos = arbolesSueltos(estado);
    copiaSuelo = instantaneaSuelo();
  }
  // ¿Ha cambiado el terreno o hay un edificio distinto desde la última copia? Compara referencias de fila y los pocos edificios, sin construir cadenas.
  function sueloCambiado() {
    const m = estado.mapa, cm = copiaSuelo.mapa;
    if (m.length !== cm.length) return true;
    for (let f = 0; f < m.length; f += 1) if (m[f] !== cm[f]) return true;
    const ed = estado.edificios, ce = copiaSuelo.edificios;
    if (ed.length !== ce.length) return true;
    for (let i = 0; i < ed.length; i += 1) if (ed[i].fila !== ce[i].fila || ed[i].columna !== ce[i].columna || ed[i].tipo !== ce[i].tipo) return true;
    return false;
  }
  // Repinta solo lo que cambió (un árbol talado, un edificio nuevo): un rectángulo pequeño en los trozos que ya están pintados. Los que no están en memoria se pintarán enteros
  // cuando toquen, ya con el estado nuevo. Un trozo a medio pintar se tira (se repinta entero). El resultado es el mismo que repintar todo.
  function revisarSuelo() {
    if (!estado || !arteListo) return;
    if (!copiaSuelo) { pintarSuelo(); return; }
    if (!sueloCambiado()) return;
    const t0 = performance.now();
    const nueva = instantaneaSuelo(), rects = rectsDeSuelo(copiaSuelo, nueva);
    if (!rects) { pintarSuelo(); return; }
    let piezas = 0;
    if (rects.length) {
      const porTrozo = new Map();
      for (const r of rects) for (const [tf, tc] of trozosQueToca(r, TROZO, FILAS, COLUMNAS)) { const k = `${tf},${tc}`; if (!porTrozo.has(k)) porTrozo.set(k, []); porTrozo.get(k).push(r); }
      for (const [k, lista] of porTrozo) {
        const t = trozos.get(k); if (!t) continue;
        if (t.clave !== generacion) { t.lienzo.width = 0; t.lienzo.height = 0; trozos.delete(k); continue; } // a medio pintar: se hará entero
        const [tf, tc] = k.split(',').map(Number), r = rectTrozo(tf, tc), g = t.lienzo.getContext('2d');
        for (const q of lista) { const f0 = Math.max(r.f0, q.f0), f1 = Math.min(r.f1, q.f1), c0 = Math.max(r.c0, q.c0), c1 = Math.min(r.c1, q.c1); if (f1 > f0 && c1 > c0) g.clearRect((c0 - r.c0) * TS, (f0 - r.f0) * TS, (c1 - c0) * TS, (f1 - f0) * TS); }
        for (let b = 0; b < bandasDe(r); b += 1) { // por bandas, como el pintado entero: la hierba se tesela desde el borde de cada banda y así queda idéntica
          const fa = r.f0 + b * BANDA, fb = Math.min(r.f1, fa + BANDA);
          if (!lista.some((q) => q.f1 > fa && q.f0 < fb)) continue;
          g.save(); g.translate(0, (fa - r.f0) * TS); pintarEscenario(g, estado, img, TS, { f0: fa, f1: fb, c0: r.c0, c1: r.c1 }, lista); g.restore();
        }
        piezas += 1;
      }
    }
    copiaSuelo = nueva; sueltos = arbolesSueltos(estado);
    if (piezas) registrarSuelo(piezas, performance.now() - t0);
  }
  const registroSuelo = []; // [cuándo, bandas, ms] de cada vez que se pintó suelo: el marcador enseña lo peor de los últimos minutos
  function registrarSuelo(bandas, ms) { const ahora = performance.now(); registroSuelo.push([ahora, bandas, ms]); while (registroSuelo.length && ahora - registroSuelo[0][0] > 180000) registroSuelo.shift(); }
  // Dibuja los trozos que se ven y pinta por adelantado los de alrededor (fase 14). Pintar un trozo cuesta mucho: mientras el dedo arrastra solo se pinta uno por cuadro
  // (con el mapa quieto, dos) y los de alrededor se pintan de uno en uno cuando no falta ninguno a la vista, así al arrastrar casi siempre ya están hechos.
  const RESERVA = 22; // trozos que se guardan como mucho (alrededor de 70 MB en un móvil)
  const rangoTrozos = (extra) => {
    const s = cam.zoom, hx = W / 2 / s, hy = H / 2 / s;
    const c0 = Math.max(0, Math.floor((cam.x - hx) / TROZO) - extra), c1 = Math.min(Math.ceil(COLUMNAS / TROZO) - 1, Math.floor((cam.x + hx) / TROZO) + extra);
    const f0 = Math.max(0, Math.floor((cam.y - hy) / TROZO) - extra), f1 = Math.min(Math.ceil(FILAS / TROZO) - 1, Math.floor((cam.y + hy) / TROZO) + extra);
    return { c0, c1, f0, f1 };
  };
  const rectTrozo = (tf, tc) => ({ f0: tf * TROZO, f1: Math.min(FILAS, (tf + 1) * TROZO), c0: tc * TROZO, c1: Math.min(COLUMNAS, (tc + 1) * TROZO) });
  const moviendoCamara = () => dedosAbajo > 0 || !!inercia || !!tween;
  function dibujarCapa() {
    const s = cam.zoom, v = rangoTrozos(0);
    usoTrozos += 1; trozosFaltan = false; pintadosAhora = 0;
    const inicio = performance.now(), PRESUPUESTO = 12; // ms por cuadro: se pintan bandas de lo que se ve hasta gastarlos (siempre una como mínimo), así el suelo no tarda segundos en salir
    for (let tf = v.f0; tf <= v.f1; tf += 1) for (let tc = v.c0; tc <= v.c1; tc += 1) {
      const r = rectTrozo(tf, tc), clave = generacion;
      let t = trozos.get(`${tf},${tc}`);
      if (!t || t.clave !== clave) {
        if (pintadosAhora >= 1 && performance.now() - inicio > PRESUPUESTO) { trozosFaltan = true; if (!t || !t.nunca) { ctx.fillStyle = '#5c7f2a'; ctx.fillRect(px(r.c0), py(r.f0), (r.c1 - r.c0) * s, (r.f1 - r.f0) * s); continue; } }
        else t = pintarTrozo(tf, tc, clave);
      }
      t.uso = usoTrozos;
      if (t.nunca < bandasDe(r) && !t.clave) { // las bandas que aún no se han pintado se rellenan de verde para que no quede un hueco
        const y = py(r.f0 + t.nunca * BANDA); ctx.fillStyle = '#5c7f2a'; ctx.fillRect(px(r.c0), y, (r.c1 - r.c0) * s, py(r.f1) - y);
      }
      ctx.drawImage(t.lienzo, px(r.c0), py(r.f0), (r.c1 - r.c0) * s + 0.5, (r.f1 - r.f0) * s + 0.5);
    }
    if (!trozosFaltan && pintadosAhora === 0 && trozos.size < RESERVA) { // nada falta a la vista: se adelanta UN trozo del anillo de alrededor (el más cercano al centro)
      const a = rangoTrozos(1);
      let mejor = null;
      for (let tf = a.f0; tf <= a.f1; tf += 1) for (let tc = a.c0; tc <= a.c1; tc += 1) {
        const t = trozos.get(`${tf},${tc}`), r = rectTrozo(tf, tc), clave = generacion;
        if (t && t.clave === clave) { t.uso = usoTrozos; continue; }
        const d = Math.hypot((r.c0 + r.c1) / 2 - cam.x, (r.f0 + r.f1) / 2 - cam.y);
        if (!mejor || d < mejor.d) mejor = { tf, tc, clave, d };
      }
      if (mejor) { pintarTrozo(mejor.tf, mejor.tc, mejor.clave).uso = usoTrozos; trozosFaltan = true; } // seguirá en el cuadro siguiente
    }
    if (trozos.size > RESERVA) { // se sueltan los que hace más que no se ven
      const orden = [...trozos].filter(([, t]) => t.uso < usoTrozos - 1).sort((x, y) => x[1].uso - y[1].uso);
      for (const [k, t] of orden) { if (trozos.size <= RESERVA) break; t.lienzo.width = 0; t.lienzo.height = 0; trozos.delete(k); }
    }
  }
  let tiempoCapa = 0;
  // Agua con movimiento suave: dos capas de la textura que se deslizan despacio en sentidos distintos, recortadas a las casillas de agua.
  // El suelo de tu culto sobre la hierba: un solo dibujo recortado a lo que se ve. Con la onda en marcha solo se enseña dentro del círculo que ya ha cruzado.
  function dibujarSueloTransformado() {
    const J = estado.bandoJugador, forma = formaVisible(estado, J);
    if (!forma) return;
    const lienzo = sueloT.obtener(estado, J, forma, claveDeTerritorio(estado, J), tirasAgua);
    if (!lienzo) return;
    const s = cam.zoom, k = RES_SUELO_T;
    const c0 = Math.max(0, cam.x - W / 2 / s), c1 = Math.min(COLUMNAS, cam.x + W / 2 / s + 0.05), f0 = Math.max(0, cam.y - H / 2 / s), f1 = Math.min(FILAS, cam.y + H / 2 / s + 0.05);
    if (c1 <= c0 || f1 <= f0) return;
    ctx.save();
    if (onda) { const R = radioActual(onda, tOnda); if (R !== Infinity) { ctx.beginPath(); ctx.arc(px(onda.centro.columna), py(onda.centro.fila), Math.max(0, R) * s, 0, 6.2832); ctx.clip(); } }
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'medium';
    ctx.drawImage(lienzo, c0 * k, f0 * k, (c1 - c0) * k, (f1 - f0) * k, px(c0), py(f0), (c1 - c0) * s, (f1 - f0) * s);
    ctx.restore();
  }
  function dibujarAgua(ahora) {
    const ag = img('agua'); if (!ag || !tirasAgua.length) return;
    const s = cam.zoom, lado = s * 3.4, t = reducirMovimiento ? 0 : ahora / 1000;
    ctx.save(); ctx.beginPath();
    for (const [f, c0, c1] of tirasAgua) ctx.rect(px(c0) - 1, py(f) - 1, (c1 - c0) * s + 2, s + 2);
    ctx.clip();
    const capaAgua = (dx, dy, alfa) => {
      ctx.globalAlpha = alfa;
      const ox = ((px(0) + dx) % lado + lado) % lado - lado, oy = ((py(0) + dy) % lado + lado) % lado - lado;
      for (let y = oy; y < H; y += lado) for (let x = ox; x < W; x += lado) ctx.drawImage(ag, Math.round(x), Math.round(y), Math.ceil(lado) + 1, Math.ceil(lado) + 1);
    };
    capaAgua(t * s * 0.05, t * s * 0.02, 1); capaAgua(-t * s * 0.035 + lado * 0.37, t * s * 0.03 + lado * 0.21, 0.42);
    ctx.restore(); ctx.globalAlpha = 1;
  }
  // Sombra de contacto: la elipse oscura del escenario bajo lo que pisa el suelo.
  function sombra(cx, base, ancho, alfa = 0.5) {
    const im = img('sombra'); if (!im) return;
    const h = ancho * im.height / im.width;
    ctx.globalAlpha = alfa; ctx.drawImage(im, cx - ancho / 2, base - h * 0.5, ancho, h); ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------------
  // Piezas: dibujar un recorte apoyado en la base de una casilla
  // ---------------------------------------------------------------
  // Dibuja un recorte apoyado en su base. «vida» (opcional) le da un movimiento suave: { balanceo: grados, fase, rebote: casillas }. Con «reducir movimiento» no se mueve nada.
  function pieza(d, cx, base, ancho, alfa = 1, espejo = false, vida = null) {
    if (!d) return;
    const s = cam.zoom, w = d.ancho * s * ancho, h = d.alto * s * ancho;
    const fot = d.fotogramas > 1 ? d.fotogramas : 1;
    const fr = fot > 1 && !reducirMovimiento ? Math.floor(tiempo / 1000 * (d.fps ?? 6)) % fot : 0;
    const sw = d.img.width / fot;
    ctx.globalAlpha = alfa;
    ctx.save();
    ctx.translate(cx, base);
    if (vida && !reducirMovimiento) {
      const t = tiempo / 1000 + (vida.fase ?? 0);
      ctx.rotate(Math.sin(t * 1.6) * (vida.balanceo ?? 0) * Math.PI / 180);
      if (vida.rebote) ctx.translate(0, -Math.abs(Math.sin(t * 2.4)) * vida.rebote * s);
    }
    if (espejo) ctx.scale(-1, 1);
    ctx.drawImage(d.img, fr * sw, 0, sw, d.img.height, -w * d.ancla[0], -h * d.ancla[1], w, h);
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  // Vida por código, barata y sutil: llama que tiembla, humo que sube, remolinos en el agua. Se apaga con «reducir movimiento».
  // Iconos de los recursos como imagen (salen de los SVG de la barra) para el número que flota al recoger.
  const iconos = {};
  function icono(r) {
    if (iconos[r] === undefined && ICONOS[r]) { const im = new Image(); iconos[r] = im; im.onload = () => pedir(); im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(ICONOS[r].replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" '))}`; }
    return iconos[r]?.complete && iconos[r].naturalWidth ? iconos[r] : null;
  }
  const fase = (f, c) => hash(f, c, 11) * 6.28;
  function llamaViva(x, y, tam) {
    if (reducirMovimiento) return;
    const t = tiempo / 1000;
    const k = 0.85 + Math.sin(t * 9 + x) * 0.12 + Math.sin(t * 5.3) * 0.08;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const gr = ctx.createRadialGradient(x, y - tam * 0.3 * k, 0, x, y - tam * 0.3 * k, tam * k);
    gr.addColorStop(0, 'rgba(255,200,90,0.55)'); gr.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y - tam * 0.3 * k, tam * k, 0, 6.3); ctx.fill();
    ctx.restore();
    humo(x, y, tam);
  }
  function remolino(x, y, f) { // aros de agua que se abren y se apagan
    if (reducirMovimiento) return;
    const s = cam.zoom, t = tiempo / 1000 + f;
    for (let i = 0; i < 2; i += 1) {
      const u = (t * 0.4 + i * 0.5) % 1;
      ctx.strokeStyle = `rgba(230,246,252,${0.55 * (1 - u)})`; ctx.lineWidth = Math.max(1, s * 0.02);
      ctx.beginPath(); ctx.ellipse(x, y, s * (0.12 + u * 0.3), s * (0.04 + u * 0.1), 0, 0, 6.3); ctx.stroke();
    }
  }
  function guajolotesDeCorral(e, cx, base, d) { // uno o dos guajolotes pequeños, recortados del dibujo de «guajolote-pocos», que picotean y se pasean dentro del corral
    const g = dibujoCiv('guajolote-pocos'), info = DIBUJOS[`corral-${Math.min(2, edadDeDibujo(e.bando))}`]?.animales;
    if (!g || !info) return;
    const s = cam.zoom;
    for (let i = 0; i < info.cantidad; i += 1) {
      const t = reducirMovimiento ? 0 : tiempo / 1000 + fase(e.fila, e.columna) + i * 2.1;
      const x = cx + (i ? 0.2 : -0.18) * s * d.ancho * 0.9 + Math.sin(t * 0.5) * s * 0.07;
      const y = base - d.alto * s * 0.2 + Math.cos(t * 0.4) * s * 0.025 - (i ? 0.02 : 0.1) * s;
      pieza(g, x, y, info.ancho / g.ancho, 1, Math.sin(t * 0.5 + i) > 0, { balanceo: 4, fase: i * 1.7, rebote: 0.012 });
    }
  }
  function barra(cx, y, ancho, frac) {
    const h = Math.max(3, cam.zoom * 0.08);
    ctx.fillStyle = 'rgba(20,12,8,0.75)'; ctx.fillRect(cx - ancho / 2 - 1, y - 1, ancho + 2, h + 2);
    ctx.fillStyle = frac > 0.5 ? '#6bd05b' : frac > 0.25 ? '#e8c43a' : '#e0443a';
    ctx.fillRect(cx - ancho / 2, y, Math.max(1, ancho * frac), h);
  }
  function rotulo(texto, x, y, color = '#fff', tam = 12) {
    ctx.font = `700 ${tam}px system-ui, sans-serif`; ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,10,5,0.9)'; ctx.strokeText(texto, x, y);
    ctx.fillStyle = color; ctx.fillText(texto, x, y);
  }
  function etiqueta(texto, x, y, color) { // pastilla oscura con texto
    const tam = Math.max(10, Math.min(13, cam.zoom * 0.28));
    ctx.font = `700 ${tam}px system-ui, sans-serif`;
    const w = ctx.measureText(texto).width + 10;
    ctx.fillStyle = 'rgba(24,14,10,0.82)'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - tam - 2, w, tam + 7, 7); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(texto, x, y);
  }

  // Estandarte del bando: asta y banderín en el color de la ciudad (los dibujos vienen sin color de bando).
  function estandarte(x, y, bando, alto) {
    const col = CIUDADES[bando];
    ctx.strokeStyle = TINTA; ctx.lineWidth = Math.max(2, cam.zoom * 0.05);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - alto); ctx.stroke();
    ctx.fillStyle = col.color; ctx.beginPath(); ctx.moveTo(x, y - alto); ctx.lineTo(x + alto * 0.55, y - alto * 0.8); ctx.lineTo(x, y - alto * 0.6); ctx.closePath(); ctx.fill(); ctx.lineWidth = Math.max(1.5, cam.zoom * 0.035); ctx.stroke();
  }

  // ---------------------------------------------------------------
  // Objetos de la escena (se ordenan de arriba abajo para que se tapen bien)
  // ---------------------------------------------------------------
  const transfPedidos = new Set(); // cultos cuyos dibujos de ciudad transformada ya se han pedido
  function dibujoEdificio(e, antiguo = false) { // antiguo = true: el dibujo de antes de transformarse (para fundirlo con el nuevo mientras pasa la onda)
    // Civilización transformada (docs/TRANSFORMACION.md): si ese tipo de edificio tiene versión del culto y su imagen ya cargó, se dibuja esa; si no, el de siempre.
    const forma = !antiguo && !e.recuerdo && e.terminado ? formaDe(estado, e.bando) : null;
    if (forma === 'mexica-pacto' && e.tipo === 'mina' && estado.nodos.some((n) => n.fuente === 'cenote' && n.fila === e.fila && n.columna === e.columna)) { const alt = dibujoDe('yacimiento-culto/altar-cenote'); if (alt && dibujoCargado('yacimiento-culto/altar-cenote')) return alt; } // la mina sobre un cenote es el altar
    if (forma) {
      if (!transfPedidos.has(forma)) { transfPedidos.add(forma); pedirTransformado(forma).then(() => pedir()); }
      const k = claveTransformado(forma, e.tipo);
      if (edificioTransformado(estado, e.bando, e.tipo, e)?.arte && dibujoCargado(k)) return dibujoDe(k); // en un Pacto, solo los edificios del pacto (`e.pacto`) se ven transformados
    }
    const edad = (e.tipo === 'empalizada' || e.tipo === 'puerta') && e.nivel ? e.nivel : e.recuerdo ? (e.edad ?? 1) : transformados.has(e.id) ? edadDe(estado, e.bando) : edadDeDibujo(e.bando); // un recuerdo se dibuja como se vio
    const civ = civDe(estado, e.bando);
    const claves = clavesConRespaldo({ tipo: e.tipo, edad, chinampa: esChinampa(estado, e) && edad >= 2, terminado: e.terminado, civ });
    if (e.tipo === 'puerta' && !claves.some((c) => DIBUJOS[c]?.imagen)) { // fase 16: aún no hay dibujo de la puerta: el del muro de su edad (encima se pinta la puerta con código)
      for (const k of clavesConRespaldo({ tipo: 'empalizada', edad, terminado: e.terminado, civ })) { const d = dibujoDe(k); if (d) return d; }
    }
    // Primero la edad más alta que tenga dibujo definitivo (así granero, leñera o cantería de 2.ª edad usan el de la 1.ª en vez del provisional de código); si ninguna lo tiene, el provisional.
    for (const k of [...claves.filter((c) => DIBUJOS[c]?.imagen), ...claves]) { const d = dibujoDe(k); if (d) return d; }
    return null;
  }
  // Cuánto más grande que su casilla se dibuja cada edificio (fase 10): casas ~1,6 casillas de ancho, el principal ~2,3, las empalizadas y los campos a su tamaño.
  const ESCALA_EDIFICIO = { principal: 1.6, casa: 1.45, guerreros: 1.4, corral: 1.35, mina: 1.35, atalaya: 1.3, milpa: 1.1, empalizada: 1, puerta: 1 };
  const escalaEdificio = (tipo) => ESCALA_EDIFICIO[tipo] ?? 1.3;
  let ultimosRect = [];
  let rectEdificios = []; // los rectángulos que ocupan en pantalla los edificios dibujados en este cuadro
  // Fase 12: barra dorada (lo que se está haciendo dentro del edificio) y qué proceso toca enseñar: entreno, obrero, mejora o edad.
  function barraDorada(cx, y, ancho, frac) {
    const h = Math.max(3, cam.zoom * 0.08);
    ctx.fillStyle = 'rgba(20,12,8,0.75)'; ctx.fillRect(cx - ancho / 2 - 1, y - 1, ancho + 2, h + 2);
    ctx.fillStyle = '#f0c250'; ctx.fillRect(cx - ancho / 2, y, Math.max(1, ancho * Math.min(1, Math.max(0, frac))), h);
  }
  function procesoDe(e) {
    if (e.entrena) { const total = turnosDeEntrenar(e.entrena.tipo, e.entrena.de !== 'aldeano', estado, e.bando); return { frac: 1 - e.entrena.restante / Math.max(1, total), rotulo: e.cola?.length ? `+${e.cola.length}` : '' }; }
    if (e.produccion) return { frac: 1 - e.produccion.restante / Math.max(1, UNIDADES[e.produccion.tipo].turnos), rotulo: (e.cuantos > 0 || e.colaObreros?.length) ? `×${(e.cuantos > 0 ? e.cuantos : 0) + (e.colaObreros?.length ?? 0) + 1}` : '' };
    if (e.investiga) return { frac: 1 - e.investiga.restante / Math.max(1, MEJORAS[e.investiga.id].turnos), rotulo: '✦' };
    const av = e.tipo === 'principal' ? estado.jugadores[e.bando]?.avance : null;
    if (av) return { frac: 1 - av.restante / AVANCES_EDAD[edadDe(estado, e.bando) - 1].turnos, rotulo: '↑' };
    return null;
  }
  // Fase 13: sobre el edificio, la barra de lo que se está haciendo y, encima, el icono y el tiempo que queda («⚔ 0:12»), con un +N si hay cola. Se pinta en cada cuadro
  // (la cuenta atrás baja suave); los números salen de la pantalla a través de `fijarProceso`, así aquí no se sabe nada de reglas.
  let fnProceso = null, procesosVistos = false;
  function etiquetaProceso(e, cx, s, obra = false) {
    const pr = fnProceso?.(e);
    if (!pr) return;
    procesosVistos = true;
    // Una pastilla oscura con borde dorado sobre el edificio: «⚔ 0:12  +2» y debajo su barra. Letra de 13 a 16 px para leerla en el móvil.
    const texto = `${pr.icono ? `${pr.icono} ` : ''}${pr.texto}${pr.cola ? `  +${pr.cola}` : ''}`;
    const tam = Math.max(13, Math.min(16, s * 0.3));
    ctx.font = `800 ${tam}px system-ui, sans-serif`; ctx.textAlign = 'center';
    const w = ctx.measureText(texto).width + 16, h = tam + 8;
    const yBase = py(e.fila + 1) - s * escalaEdificio(e.tipo) * 0.92 - 4; // justo encima del dibujo del edificio
    const x0 = cx - w / 2, y0 = yBase - h - 6;
    ctx.fillStyle = 'rgba(28,16,8,0.92)'; ctx.strokeStyle = 'rgba(240,194,80,0.95)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(x0, y0, w, h, h / 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe9a8'; ctx.textBaseline = 'middle'; ctx.fillText(texto, cx, y0 + h / 2 + 0.5); ctx.textBaseline = 'alphabetic';
    barraDorada(cx, y0 + h + 2, Math.max(w * 0.9, s * 0.8), pr.frac);
  }
  // Fase 16: la puerta, dibujada con código mientras no haya dibujo (catálogo `puerta-1..4`, `imagen: null`). Sobre el muro de su edad: un hueco oscuro con dos hojas de madera,
  // y por edad: 1 portón de estacas, 2 adobe y madera, 3 piedra labrada con arco, 4 piedra estucada con greca.
  function puertaProvisional(cx, base, s, edad) {
    const e = Math.min(4, Math.max(1, edad)) - 1;
    const poste = ['#a77a45', '#c9a46a', '#8f9296', '#efe5cf'][e], hoja = ['#7b5129', '#74502d', '#5e4129', '#5a3a22'][e], dintel = ['#a77a45', '#b98e55', '#a4a7ab', '#f3ead6'][e];
    const w = s * 0.74, h = s * 0.66, x0 = cx - w / 2, y0 = base - h, p = w * 0.13, linea = Math.max(1.5, s * 0.035);
    ctx.save();
    ctx.lineJoin = 'round'; ctx.strokeStyle = TINTA; ctx.lineWidth = linea;
    // el marco: dos postes y un dintel (con arco desde la 3.ª edad)
    ctx.fillStyle = poste;
    ctx.beginPath(); ctx.rect(x0, y0 + h * 0.12, p, h * 0.88); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.rect(x0 + w - p, y0 + h * 0.12, p, h * 0.88); ctx.fill(); ctx.stroke();
    // el hueco oscuro
    ctx.fillStyle = 'rgba(22,13,9,0.95)';
    ctx.beginPath();
    if (e >= 2) { ctx.moveTo(x0 + p, base); ctx.lineTo(x0 + p, y0 + h * 0.4); ctx.quadraticCurveTo(cx, y0 + h * 0.02, x0 + w - p, y0 + h * 0.4); ctx.lineTo(x0 + w - p, base); } else ctx.rect(x0 + p, y0 + h * 0.2, w - 2 * p, h * 0.8);
    ctx.closePath(); ctx.fill();
    // las dos hojas de madera, con tablas y un herraje
    const wi = (w - 2 * p) / 2, top = e >= 2 ? y0 + h * 0.34 : y0 + h * 0.2;
    ctx.fillStyle = hoja;
    for (const k of [0, 1]) {
      const xh = x0 + p + k * wi;
      ctx.beginPath(); ctx.rect(xh + 1, top, wi - 2, base - top); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(20,10,5,0.55)'; ctx.lineWidth = Math.max(1, s * 0.02);
      for (let i = 1; i < 3; i += 1) { ctx.beginPath(); ctx.moveTo(xh + (wi * i) / 3, top + 2); ctx.lineTo(xh + (wi * i) / 3, base - 1); ctx.stroke(); }
      ctx.strokeStyle = TINTA; ctx.lineWidth = linea;
      ctx.fillStyle = e >= 2 ? '#d9d2bf' : '#2a1a10'; ctx.beginPath(); ctx.arc(k ? xh + wi * 0.2 : xh + wi * 0.8, top + (base - top) * 0.55, Math.max(1.5, s * 0.03), 0, 6.3); ctx.fill();
      ctx.fillStyle = hoja;
    }
    // el dintel
    ctx.fillStyle = dintel;
    ctx.beginPath(); ctx.roundRect(x0 - p * 0.3, y0, w + p * 0.6, h * 0.16, linea); ctx.fill(); ctx.stroke();
    if (e === 0) { ctx.fillStyle = poste; for (const k of [0.18, 0.5, 0.82]) { ctx.beginPath(); ctx.moveTo(x0 + w * k - p * 0.4, y0); ctx.lineTo(x0 + w * k, y0 - h * 0.16); ctx.lineTo(x0 + w * k + p * 0.4, y0); ctx.closePath(); ctx.fill(); ctx.stroke(); } } // las puntas de las estacas
    if (e === 3) { // la greca: una cenefa de escalones rojos sobre el estuco
      ctx.fillStyle = '#c4432d'; const n = 7, a = w / n;
      for (let i = 0; i < n; i += 1) { const xx = x0 - p * 0.3 + (i * (w + p * 0.6)) / n; ctx.fillRect(xx + a * 0.1, y0 + h * 0.035, a * 0.38, h * 0.09); ctx.fillRect(xx + a * 0.3, y0 + h * 0.07, a * 0.38, h * 0.05); }
    }
    ctx.restore();
  }
  // Muros: la fachada en horizontal, la rodaja estrecha en vertical y un pilar o torreón en esquinas, T y cruces (ver muro-vista-puro.js). Si la civilización o la edad no tienen
  // esas piezas, queda el parche de antes: la fachada repetida a media casilla.
  const edadDeTramo = (e) => (e.nivel ? e.nivel : e.recuerdo ? (e.edad ?? 1) : transformados.has(e.id) ? edadDe(estado, e.bando) : edadDeDibujo(e.bando));
  function dibujoMuro(pieza, civ, edad) {
    for (const c of civ === 'mexica' ? ['mexica'] : [civ, 'mexica']) for (let ed = edad; ed >= 1; ed -= 1) { const d = dibujoDe(`muro-${c}-${pieza}-${ed}`); if (d) return d; }
    return null;
  }
  // La rodaja del tramo en vertical se dibuja algo más grande que su recorte: así caben 2 por casilla en vez de 3 y el muro no parece una cadena apretada de cuentas.
  const ESCALA_LADO_MURO = 1.4, ESTRECHO_LADO_MURO = 0.8; // y se estrecha al 80 % para que la pared no engorde
  function dibujarMuro(e, d, cx, base, s, grande) {
    const civ = civDe(estado, e.bando), edad = edadDeTramo(e);
    const lado = dibujoMuro('lado', civ, edad), pilar = dibujoMuro('pilar', civ, edad);
    if (!d || !lado || !pilar) { for (const dy of rellenosDeMuro(estado.edificios, e)) pieza(d, cx, base + dy * s, grande); pieza(d, cx, base, grande); return; }
    const f = formaDeMuro(estado.edificios, e, lado.alto * ESCALA_LADO_MURO);
    const cuerpoLado = (dy) => { ctx.save(); ctx.translate(cx, 0); ctx.scale(ESTRECHO_LADO_MURO, 1); ctx.translate(-cx, 0); pieza(lado, cx, base + dy * s, ESCALA_LADO_MURO); ctx.restore(); };
    if (f.frente) {
      if (f.recorte) { ctx.save(); ctx.beginPath(); if (f.recorte === 'derecha') ctx.rect(cx - s * 0.03, base - s * 4, s * 2, s * 5); else ctx.rect(cx - s * 2 + s * 0.03, base - s * 4, s * 2, s * 5); ctx.clip(); }
      pieza(d, cx, base, grande);
      if (f.recorte) ctx.restore();
    } else cuerpoLado(0);
    for (const dy of f.ladoAbajo) cuerpoLado(dy); // la rodaja se repite hacia abajo hasta tocar el tramo de abajo
    if (f.pilar) pieza(pilar, cx, base, 1);
  }
  function dibujarEdificio(e) {
    const s = cam.zoom;
    const cx = px(e.columna + 0.5);
    let base = py(e.fila + 0.92);
    const salto = saltos.get(e.id);
    if (salto) { // saltito de cambio de edad: sube y baja una vez
      const t = (tiempo - salto.t0) / (700 / vel);
      if (t >= 1) saltos.delete(e.id); else base -= Math.sin(Math.PI * Math.max(0, t)) * s * 0.3;
    }
    const d = dibujoEdificio(e);
    const grande = escalaEdificio(e.tipo); // los edificios se dibujan más grandes que su casilla (el tejado sube sobre la de detrás)
    const dxg = sacudidaEn(e.fila, e.columna, tiempo);
    if (dxg) { ctx.save(); ctx.translate(dxg, 0); }
    if (!e.terminado) { // la obra a medias: el andamio y, según avanza el trabajo, el edificio que sube desde el suelo
      const previa = dibujoDe(clavesConRespaldo({ tipo: e.tipo, edad: 1, terminado: false, civ: civDe(estado, e.bando) })[0] ?? 'obra');
      pieza(previa, cx, base, grande);
      const fracReal = suave(`obra:${e.id}`, e.progreso);
      const frac = Math.min(1, fracReal / Math.max(1, trabajoDeEdificio(estado, e.bando, e.tipo, !!e.sobreMuro)));
      if (d && frac > 0 && d.alto) {
        const alto = d.alto * s * grande * frac * (e.recuerdo ? 0 : 1);
        ctx.save(); ctx.beginPath(); ctx.rect(cx - s * 2, base - alto, s * 4, alto + s * 0.2); ctx.clip();
        pieza(d, cx, base, grande, 0.92);
        ctx.restore();
      }
      barra(cx, py(e.fila + 0.02), s * 0.7, frac);
      etiquetaProceso(e, cx, s, true);
    } else {
      const campo = e.tipo === 'milpa';
      if (d && e.tipo !== 'empalizada' && e.tipo !== 'puerta') sombra(cx, base - s * 0.02, d.ancho * s * grande * (campo ? 0.95 : 0.85), 0.55); // sombra de contacto bajo el edificio
      if (esTramoDeMuro(e)) dibujarMuro(e, d, cx, base, s, grande);
      else {
        const ch = onda && e.bando === estado.bandoJugador ? cambioEn(onda, tOnda, e.fila, e.columna) : 1; // mientras pasa la onda, el dibujo de antes se funde con el nuevo
        const antes = ch < 1 ? dibujoEdificio(e, true) : null;
        if (antes && antes !== d) { pieza(antes, cx, base, grande, 1); if (ch > 0.01) pieza(d, cx, base, grande, ch); }
        else pieza(d, cx, base, grande, 1, false, campo ? { balanceo: 0.6, fase: fase(e.fila, e.columna) } : null); // los campos se mecen un poco
      }
      if (e.tipo === 'corral') guajolotesDeCorral(e, cx, base, d);
      if (marcas.sinTrabajo?.has(e.id) && s >= 28) etiqueta('sin trabajar', cx, base - s * 0.42, '#f2c98a'); // fase 16: el campo sin obrero no da nada
      const guardado = e.tipo === 'corral' ? marcas.corrales?.get(e.id) : null;
      if (guardado && guardado.n > 0 && s >= 28) etiqueta(`${guardado.n}/${guardado.tope}`, cx, base - s * 0.42, guardado.n >= guardado.tope ? '#ffd27a' : '#d9f5b0'); // lo que ha criado y nadie ha recogido
      if (e.tipo === 'puerta' && d && !clavesConRespaldo({ tipo: 'puerta', edad: e.nivel ?? edadDeDibujo(e.bando) }).some((c) => DIBUJOS[c]?.imagen)) puertaProvisional(cx, base, s, e.nivel ?? (e.recuerdo ? (e.edad ?? 1) : edadDeDibujo(e.bando)));
      if (e.tipo === 'principal' && d && edadDeDibujo(e.bando) === 1) llamaViva(cx + (d.ancho * s * grande * (0.5 - 0.5)), base - d.alto * s * grande * 0.06, s * 0.22); // la hoguera del Calpulli
      if (e.tipo === 'atalaya' && d) llamaViva(cx, base - d.alto * s * grande * 0.83, s * 0.14);                                                                // el brasero de la atalaya
      if (e.pv < e.pvMax) barra(cx, py(e.fila + 0.02), s * 0.7, e.pv / e.pvMax);
      if (e.pv < e.pvMax * 0.75 && !reducirMovimiento && !e.recuerdo && d) { // edificio dañado: humea (más y más oscuro cuanto peor está)
        const grave = e.pv < e.pvMax * 0.4;
        humo(cx + s * 0.1, base - d.alto * s * grande * 0.55, s * (grave ? 0.62 : 0.5), 0.95, '48,42,40', true, grave ? 5 : 3);
        if (grave) llamaViva(cx - s * 0.12, base - d.alto * s * grande * 0.35, s * 0.18);
      }
      etiquetaProceso(e, cx, s); // lo que se hace dentro (entreno, obrero, mejora o edad): barra dorada, icono y cuenta atrás
    }
    if (d) estandarte(cx + (d.ancho * s * grande * 0.5) * 0.88, base - s * 0.04, e.bando, s * (e.tipo === 'principal' ? 0.62 : 0.46) * Math.min(1.4, grande));
    if (e.produccion && !estado.vivo) rotulo('…', cx, py(e.fila + 0.1), '#ffe08a', Math.max(12, s * 0.3));
    if (dxg) ctx.restore();
    if (d) rectEdificios.push({ x0: cx - d.ancho * s * grande / 2, x1: cx + d.ancho * s * grande / 2, y0: base - d.alto * s * grande, y1: base, o: e.fila + 0.9, f: e.fila, c: e.columna }); // para ver quién queda tapado y para acertar el toque
  }

  const defDe = (u) => (esAldeano(u) && figuraDeObreroTransformado(estado, u.bando, u)) || figuraDe(civDe(estado, u.bando), u.tipo, u.id); // el obrero de una civilización transformada tiene su propio dibujo
  function figura(u) {
    const def = defDe(u);
    if (!def) return null;
    const url = urlFiguraCiudad(def[0], def[1]);
    if (!figuras.has(url)) { figuras.set(url, null); cargarImagen(url).then((im) => { figuras.set(url, im); if (im) medidas.set(url, medirFigura(im)); pedir(); }); }
    const im = figuras.get(url);
    return im ? { im, m: medidas.get(url) } : null;
  }

  const siluetas = new WeakMap(), CONTORNO = [[-1.5, 0], [1.5, 0], [0, -1.5], [0, 1.5]];
  function siluetaDe(im) {
    let si = siluetas.get(im);
    if (si === undefined) {
      try {
        si = document.createElement('canvas'); si.width = im.width; si.height = im.height;
        const g = si.getContext('2d'); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = 'rgba(255,255,255,0.95)'; g.fillRect(0, 0, si.width, si.height);
      } catch { si = null; }
      siluetas.set(im, si);
    }
    return si;
  }
  // Fases 26 y 27: la tira (andar, trabajar o atacar) de un aldeano o una tropa de Japón. Se pide la primera vez que hace falta (solo si juega Japón); sin cargar, devuelve null y se pinta la figura fija.
  function animacionDe(u, v, trabajando) {
    const def = defDe(u);
    if (!figuraAnimada(def)) return null;
    let fa = fases.get(u.id);
    const ac = acciones.get(u.id);
    if (v) { // andando: la distancia recorrida sale de lo que se ha movido desde el cuadro anterior (una resta y una raíz)
      if (!fa) fa = { f: v.f, c: v.c, d: 0, dir: 1 }; else { fa.d += Math.hypot(v.f - fa.f, v.c - fa.c); fa.dir = miradaDe(v.c - fa.c, fa.dir); fa.f = v.f; fa.c = v.c; }
      fases.set(u.id, fa);
    } else if (fa) { fa.f = u.fila; fa.c = u.columna; }
    let ms = null;
    if (ac) { ms = tiempo - ac.t0; if (ms >= 600) { acciones.delete(u.id); ms = null; } else if (ac.dir) { if (!fa) { fa = { f: u.fila, c: u.columna, d: 0, dir: 1 }; fases.set(u.id, fa); } fa.dir = ac.dir; } }
    const fr = fotogramaDeUnidad({ msDesdeAccion: ms, distancia: fa?.d ?? 0, moviendo: !!v, trabajando, tiempo, semilla: hash(u.fila, u.columna, 3) * 4, reducirMovimiento });
    if (!fr) return null;
    const url = urlTiraAldeano(def, fr.anim);
    if (!figuras.has(url)) { figuras.set(url, null); cargarImagen(url).then((im) => { figuras.set(url, im); pedir(); }); }
    const im = figuras.get(url);
    return im ? { im, i: fr.i, anim: fr.anim, dir: fa?.dir ?? 1 } : null;
  }
  function dibujarUnidad(u, esMia, fantasma = false) {
    const v = visual.get(u.id);
    const f = v ? v.f : u.fila, c = v ? v.c : u.columna;
    const s = cam.zoom;
    const cx = px(c + 0.5);
    const enBosque = estado.mapa[Math.round(f)]?.[Math.round(c)] === 'B';
    const base = py(f + (enBosque ? 0.86 : 0.9));
    const col = CIUDADES[u.bando];
    // Sombra de contacto pequeña y aro fino del color de la ciudad
    const esc = UNIDADES[u.tipo].tam ? 1 + (UNIDADES[u.tipo].tam - 1) * 0.7 : 1; // los gigantes (2×2 o 3×3) se dibujan más grandes
    sombra(cx, base, s * 0.72 * esc, 0.6);
    ctx.strokeStyle = col.color; ctx.lineWidth = Math.max(1.5, s * 0.045); ctx.beginPath(); ctx.ellipse(cx, base, s * 0.28, s * 0.085, 0, 0, 6.3); ctx.stroke();
    const oculto = esMia && !fantasma && UNIDADES[u.tipo].sigilo && estaEscondida(estado, u); // fase 28: tu ninja oculto, semitransparente y con un aro discontinuo
    if (oculto) { ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = '#7fe6dc'; ctx.lineWidth = Math.max(1.5, s * 0.04); ctx.beginPath(); ctx.ellipse(cx, base, s * 0.4, s * 0.14, 0, 0, 6.3); ctx.stroke(); ctx.restore(); }
    ctx.globalAlpha = (v?.alfa ?? 1) * (esMia && u.actuado && u.movido ? 0.62 : 1) * (fantasma ? 0.7 : 1) * (oculto ? 0.55 : 1);
    const sel = marcas.grupo?.has(u.id) || (marcas.seleccionUnidad ? marcas.seleccionUnidad === u.id : !!(marcas.seleccion && marcas.seleccion[0] === u.fila && marcas.seleccion[1] === u.columna));
    if (sel && !fantasma) { ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = Math.max(2.5, s * 0.07); ctx.beginPath(); ctx.ellipse(cx, base, s * 0.36, s * 0.12, 0, 0, 6.3); ctx.stroke(); } // el anillo de selección va con la figura
    const recoge = esMia && typeof marcas.trabajo.get(u.id) === 'object' && !v;                      // trabajando: un gesto de subir y bajar (el golpe de la herramienta)
    const gesto = recoge && !reducirMovimiento ? -Math.abs(Math.sin(tiempo / 230 + hash(u.fila, u.columna, 3) * 6)) * s * 0.07 : 0;
    const paso = v && !reducirMovimiento ? -Math.abs(Math.sin(tiempo / 120)) * s * 0.035 : 0; // al andar, un pasito arriba y abajo
    const bote = (sel && !reducirMovimiento ? Math.sin(tiempo / 160) * s * 0.03 : 0) + gesto + paso;
    ctx.imageSmoothingEnabled = false;
    // Fase 20 (lag): detrás de un edificio se ve la silueta con un contorno claro; antes se pedía al navegador un filtro `drop-shadow` por unidad y cuadro (carísimo en móvil).
    // Ahora la silueta blanca de cada figura se calcula una sola vez y se pega desplazada cuatro veces alrededor.
    const pinta = (im, x, y, w, h) => {
      if (fantasma) { const si = siluetaDe(im); if (si) for (const [dx, dy] of CONTORNO) ctx.drawImage(si, x + dx, y + dy, w, h); }
      ctx.drawImage(im, x, y, w, h);
    };
    const dxu = sacudidaEn(u.fila, u.columna, tiempo);
    if (dxu) { ctx.save(); ctx.translate(dxu, 0); }
    if (esAldeano(u) && !figuraDeObreroTransformado(estado, u.bando, u) && !figuraDe(civDe(estado, u.bando), 'aldeano', u.id)) {
      const im = imagenObrero(u.id);
      if (im) { // obrero u obrera de perfil: su cuerpo mide lo mismo que el de los guerreros (0,79 casillas de pies a coronilla)
        const k = (s * 0.79) / im.height;
        pinta(im, cx - im.width * k / 2, base - im.height * k + s * 0.07 + bote, im.width * k, im.height * k);
      } else {
        const sp = spriteAldeano(u.bando), k = (s * 0.96) / sp.height;
        pinta(sp, cx - sp.width * k / 2, base - sp.height * k + s * 0.05 + bote, sp.width * k, sp.height * k);
      }
    } else {
      const fg = figura(u);
      if (fg?.m) {
        const k = Math.min(CAJA_FIGURA.ancho * s / fg.m.ancho, CAJA_FIGURA.alto * s / fg.m.alto) * esc;
        const an = !fantasma && !reducirMovimiento ? animacionDe(u, v, recoge || (esMia && marcas.trabajo.get(u.id) === '⚒' && !v)) : null; // fase 26 (solo Japón)
        if (an) { // la tira: fotogramas de 128 px (o más anchos si el arma no cabía), centrados igual que la figura fija
          const fw = anchoDeFotograma(an.im.width), w = fg.m.lado * k * fw / 128, h = fg.m.altoImagen * k, y = base - h + s * 0.07;
          if (an.dir < 0) { ctx.save(); ctx.translate(cx, 0); ctx.scale(-1, 1); ctx.drawImage(an.im, an.i * fw, 0, fw, 128, -w / 2, y, w, h); ctx.restore(); }
          else ctx.drawImage(an.im, an.i * fw, 0, fw, 128, cx - w / 2, y, w, h);
        } else pinta(fg.im, cx - fg.m.lado * k / 2, base - fg.m.altoImagen * k + s * 0.07 + bote, fg.m.lado * k, fg.m.altoImagen * k);
      } else { ctx.fillStyle = col.color; ctx.fillRect(cx - s * 0.2, base - s * 0.7, s * 0.4, s * 0.65); }
    }
    if (dxu) ctx.restore();
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = 1;
    return { cx, base, f, c };
  }

  // Recursos y adornos que se dibujan en casillas concretas.
  // Bosque (fase 11): cada casilla de bosque pinta uno o dos árboles de la mezcla (encino, ahuehuete, pino, grupo de 3 y masa de 5), con tamaños distintos que
  // se solapan con los de las casillas vecinas, para que un bosque se lea como una masa. La casilla sigue siendo la misma (recogible); solo cambia el aspecto.
  const ARBOLES = [['arbol-encino', 1.8, 0.26], ['arbol-ahuehuete', 1.9, 0.16], ['arbol-pino', 1.05, 0.2], ['bosque-3', 2.0, 0.18], ['bosque-5', 2.8, 0.2]];
  function dibujarBosque(f, c, parte) {
    const espejo = hash(f, c, 5) > 0.5;
    if (parte === 'fondo') {
      let a = hash(f, c, 6), k = ARBOLES[0];
      for (const q of ARBOLES) { a -= q[2]; if (a <= 0) { k = q; break; } }
      const segundo = hash(f, c, 9) < 0.45 ? ARBOLES[Math.floor(hash(f, c, 10) * 3)] : null;
      if (segundo) arbolEn(segundo[0], c + 0.5 + (hash(f, c, 11) - 0.5) * 1.2, f + 0.62, segundo[1] * 0.78, !espejo);
      arbolEn(k[0], c + 0.5 + (hash(f, c, 7) - 0.5) * 0.4, f + 0.8 + (hash(f, c, 8) - 0.5) * 0.1, k[1] * (0.85 + hash(f, c, 12) * 0.3), espejo);
    } else {
      const m = img(`arbustos-${1 + Math.floor(hash(f, c, 13) * 4)}`);
      if (m) { const w = cam.zoom * 0.55, h = w * m.height / m.width; ctx.drawImage(m, px(c + (espejo ? 0.2 : 0.8)) - w / 2, py(f + 1.0) - h, w, h); }
    }
  }
  // Un árbol del escenario apoyado en (c, f) (en casillas), con su sombra de contacto.
  function arbolEn(clave, c, f, ancho, espejo = false) {
    const im = img(clave); if (!im) return;
    const s = cam.zoom, w = ancho * s, h = w * im.height / im.width, x = px(c), y = py(f);
    sombra(x, y, w * (clave === 'arbol-pino' ? 0.9 : 0.55), 0.45);
    ctx.save(); ctx.translate(x, y); if (espejo) ctx.scale(-1, 1); ctx.drawImage(im, -w / 2, -h * 0.97, w, h); ctx.restore();
  }

  // ---------------------------------------------------------------
  // Niebla de guerra: un velo plano que se calcula una vez por cambio en una imagen de 1 píxel por casilla y se estira (los bordes quedan suaves y
  // barato de pintar). Oscuro y azulado donde no se ha explorado; más claro donde ya se vio pero ahora no se ve; nada donde se ve.
  // ---------------------------------------------------------------
  const velo = document.createElement('canvas'); velo.width = COLUMNAS + 2; velo.height = FILAS + 2; // con una casilla de más por lado (el marco también se oscurece)
  let claveVelo = '';
  const hayNiebla = () => !!estado?.niebla;
  function claveDeVista() {
    const J = estado.bandoJugador;
    let k = '';
    for (const u of estado.unidades) if (u.bando === J) k += `${u.fila}.${u.columna};`;
    for (const e of estado.edificios) if (e.bando === J) k += `${e.fila}.${e.columna}${e.tipo === 'atalaya' && e.terminado ? 'a' : ''};`;
    return k;
  }
  function pintarVelo() {
    if (velo.width !== COLUMNAS + 2 || velo.height !== FILAS + 2) { velo.width = COLUMNAS + 2; velo.height = FILAS + 2; } // fase 19: el mapa puede cambiar de tamaño (cuadrado nuevo o vertical antiguo)
    const J = estado.bandoJugador, g = velo.getContext('2d'), img2 = g.createImageData(COLUMNAS + 2, FILAS + 2);
    for (let f = -1; f <= FILAS; f += 1) for (let c = -1; c <= COLUMNAS; c += 1) {
      const i = ((f + 1) * (COLUMNAS + 2) + (c + 1)) * 4, ff = Math.min(FILAS - 1, Math.max(0, f)), cc = Math.min(COLUMNAS - 1, Math.max(0, c));
      const alfa = casillaVista(estado, J, ff, cc) ? 0 : casillaExplorada(estado, J, ff, cc) ? 0.34 : 0.97;
      img2.data[i] = 34; img2.data[i + 1] = 36; img2.data[i + 2] = 58; img2.data[i + 3] = Math.round(alfa * 255);
    }
    g.putImageData(img2, 0, 0);
  }
  function dibujarVelo() {
    if (!hayNiebla()) return;
    const k = claveDeVista() + (estado.jugadores[estado.bandoJugador].explorado.reduce((s, fila) => s + fila.reduce((a, v) => a + v, 0), 0));
    if (k !== claveVelo) { claveVelo = k; pintarVelo(); }
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'low';
    ctx.drawImage(velo, px(-1), py(-1), (COLUMNAS + 2) * cam.zoom, (FILAS + 2) * cam.zoom);
    ctx.restore();
  }

  // ---------------------------------------------------------------
  // Sitios del mapa (fase 9): marcadores provisionales dibujados por código, de frente, con la bandera del color del dueño. Se anotan como dibujos pendientes.
  // ---------------------------------------------------------------
  function dibujarSitio(x) {
    const s = cam.zoom, cx = px(x.columna + 0.5), base = py(x.fila + 0.9);
    ctx.fillStyle = 'rgba(30,18,8,0.32)'; ctx.beginPath(); ctx.ellipse(cx, base, s * 0.4, s * 0.1, 0, 0, 6.3); ctx.fill();
    ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(1.5, s * 0.04); ctx.strokeStyle = TINTA;
    if (x.tipo === 'manantial') { // un pocito de piedras con agua clara que se mueve
      ctx.fillStyle = '#7a6f60'; ctx.beginPath(); ctx.ellipse(cx, base - s * 0.1, s * 0.4, s * 0.16, 0, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#4fb0e0'; ctx.beginPath(); ctx.ellipse(cx, base - s * 0.12, s * 0.3, s * 0.1, 0, 0, 6.3); ctx.fill();
      remolino(cx, base - s * 0.12, fase(x.fila, x.columna));
    } else if (x.tipo === 'templo') { // una pirámide escalonada pequeña con un brasero
      const peldanos = [[0.8, 0.0], [0.56, 0.15], [0.34, 0.3]];
      for (const [w, h] of peldanos) { ctx.fillStyle = h === 0 ? '#9d8f72' : h < 0.2 ? '#b2a381' : '#c4b592'; ctx.beginPath(); ctx.rect(cx - s * w / 2, base - s * (h + 0.15), s * w, s * 0.15); ctx.fill(); ctx.stroke(); }
      llamaViva(cx, base - s * 0.5, s * 0.12);
    } else { // el mirador: un poste alto con una plataforma y un ojo
      ctx.fillStyle = '#7a5a36'; ctx.beginPath(); ctx.rect(cx - s * 0.05, base - s * 0.75, s * 0.1, s * 0.75); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#9a7646'; ctx.beginPath(); ctx.moveTo(cx - s * 0.3, base - s * 0.68); ctx.lineTo(cx + s * 0.3, base - s * 0.68); ctx.lineTo(cx + s * 0.2, base - s * 0.56); ctx.lineTo(cx - s * 0.2, base - s * 0.56); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f6ecd8'; ctx.beginPath(); ctx.ellipse(cx, base - s * 0.82, s * 0.12, s * 0.07, 0, 0, 6.3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#24160f'; ctx.beginPath(); ctx.arc(cx, base - s * 0.82, s * 0.035, 0, 6.3); ctx.fill();
    }
    const J = estado.bandoJugador;
    if (x.dueno && (x.dueno === J || casillaVista(estado, J, x.fila, x.columna))) estandarte(cx + s * 0.34, base - s * 0.04, x.dueno, s * 0.5); // la bandera del dueño
    return { cx, base };
  }

  // Cuando una obra se termina: el edificio da un saltito, sube polvo y sale un «¡Listo!» (solo si es tuyo o se ve).
  function avisarObrasTerminadas() {
    if (!estado) return;
    const J = estado.bandoJugador;
    for (const e of estado.edificios) {
      const antes = obraVista.get(e.id);
      obraVista.set(e.id, !!e.terminado);
      if (antes === false && e.terminado && !reducirMovimiento && (e.bando === J || !estado.niebla || casillaVista(estado, J, e.fila, e.columna))) {
        const ahora = performance.now();
        saltos.set(e.id, { t0: ahora });
        efectos.push({ tipo: 'polvo', f: e.fila, c: e.columna, t0: ahora, dur: 700 });
        efectos.push({ tipo: 'texto', f: e.fila - 0.2, c: e.columna, texto: '¡Listo!', color: '#ffe9a8', t0: ahora, dur: 1100 });
      }
    }
  }
  // Humo suave que sube (lo usan la hoguera y los edificios dañados).
  function humo(x, y, tam, alfa = 0.28, rgb = '190,180,170', borde = false, nubes = 3) {
    const t = tiempo / 1000;
    for (let i = 0; i < nubes; i += 1) {
      const u = ((t * 0.35 + i / nubes) % 1);
      ctx.fillStyle = `rgba(${rgb},${alfa * (1 - u * 0.7)})`;
      ctx.beginPath(); ctx.arc(x + Math.sin(t * 1.3 + i * 2) * tam * 0.25 * u, y - tam * (0.6 + u * 1.6), tam * (0.16 + u * 0.22), 0, 6.3); ctx.fill();
      if (borde) { ctx.strokeStyle = `rgba(235,225,215,${0.5 * (1 - u)})`; ctx.lineWidth = 1.5; ctx.stroke(); } // un contorno claro para que se lea sobre el suelo oscuro
    }
  }

  function mezclaTono() { // un tono cálido único sobre todo el dibujo del mapa
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = TINTE; ctx.fillRect(0, 0, W, H); ctx.restore();
  }

  // Fase 12: pone cada unidad que se desliza en su sitio de este instante (movimiento lineal a lo largo de su camino, sin saltos ni paradas entre pulsos).
  function actualizarDeslizes(ahora) {
    for (const [id, d] of deslizes) {
      const p = posicionDeslize(d, ahora);
      if (p.llegado) { deslizes.delete(id); visual.delete(id); continue; }
      visual.set(id, { f: p.f, c: p.c, alfa: 1 });
    }
  }
  // Valor que se acerca poco a poco a su objetivo durante un pulso (barras de progreso). Sin tiempo real, devuelve el objetivo tal cual.
  function suave(clave, objetivo) {
    if (!estado?.vivo || reducirMovimiento) return objetivo;
    let s = suaves.get(clave);
    if (!s) { suaves.set(clave, { desde: objetivo, hasta: objetivo, t0: tiempo, dur: msPulso }); return objetivo; }
    const actual = s.desde + (s.hasta - s.desde) * Math.min(1, (tiempo - s.t0) / s.dur);
    if (objetivo !== s.hasta) { s.desde = actual; s.hasta = objetivo; s.t0 = tiempo; s.dur = msPulso; }
    return actual;
  }
  const suavizando = () => { for (const s of suaves.values()) if (tiempo - s.t0 < s.dur && s.desde !== s.hasta) return true; return false; };
  let nDibujos = 0;
  function dibujar(ahora) {
    tiempo = ahora; procesosVistos = false; nDibujos += 1;
    actualizarDeslizes(ahora);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#1a120d'; ctx.fillRect(0, 0, W, H);
    if (!estado) return;
    if (onda) { tOnda = onda.fijo ?? progresoDe(onda, ahora); if (tOnda >= 1) { onda = null; tOnda = 1; } else {
        if (onda.encuadrar && tOnda >= 0.05) { onda.encuadrar = false; if (cam.zoom > 32) cam.zoom = 32; cam.x = onda.centro.columna; cam.y = onda.centro.fila - ((insetArriba + H - insetAbajo) / 2 - H / 2) / cam.zoom; tween = null; inercia = null; acotar(); } // bajo el destello: la cámara se aleja un poco y se centra en el edificio principal para que se vea salir la onda
        const sh = temblorDe(onda, tOnda, cam.zoom); ctx.translate(sh.x, sh.y); } } // temblor suave de cámara mientras sale la onda
    if (arteListo && !copiaSuelo) pintarSuelo();
    if (trozosFaltan) pedir();
    const s = cam.zoom;
    dibujarAgua(ahora);
    if (arteListo) { dibujarCapa(); dibujarSueloTransformado(); }
    // Casillas marcadas
    const marco = (lista, relleno, borde, trazo = 2) => {
      for (const [f, c] of lista) {
        ctx.fillStyle = relleno; ctx.beginPath(); ctx.roundRect(px(c) + 2, py(f) + 2, s - 4, s - 4, 6); ctx.fill();
        ctx.strokeStyle = borde; ctx.lineWidth = trazo; ctx.stroke();
      }
    };
    marco(marcas.mover, 'rgba(80,150,255,0.30)', 'rgba(170,210,255,0.95)');
    marco(marcas.obra, 'rgba(120,255,140,0.28)', 'rgba(180,255,190,0.95)', 2.5);
    marco(marcas.ayuda, 'rgba(255,220,90,0.30)', 'rgba(255,232,130,0.95)', 2.5);
    marco(marcas.entrega ?? [], 'rgba(120,230,150,0.28)', 'rgba(150,255,170,0.95)', 3); // el edificio al que va a entregar la unidad elegida
    if (marcas.ruta?.length) { ctx.fillStyle = 'rgba(255,240,170,0.9)'; ctx.strokeStyle = 'rgba(60,40,10,0.7)'; ctx.lineWidth = 1.5; for (const [f, c] of marcas.ruta) { ctx.beginPath(); ctx.arc(px(c) + s / 2, py(f) + s / 2, Math.max(3, s * 0.07), 0, 6.3); ctx.fill(); ctx.stroke(); } } // ruta de quien camina solo hacia su destino
    marco(marcas.atacar, 'rgba(255,70,55,0.30)', 'rgba(255,120,110,0.98)', 3);
    if (marcas.seleccion && !marcas.seleccionUnidad) { ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(px(marcas.seleccion[1]) + 1.5, py(marcas.seleccion[0]) + 1.5, s - 3, s - 3, 7); ctx.stroke(); }

    const J = estado.bandoJugador;
    const cosas = [];
    // Fase 20 (lag): solo se prepara y se pinta lo que cae dentro (o roza) la pantalla. Los dibujos altos (árboles, edificios) suben unas casillas desde su base: de ahí los márgenes.
    const vc0 = Math.floor(cam.x - W / 2 / s) - 3, vc1 = Math.ceil(cam.x + W / 2 / s) + 3, vf0 = Math.floor(cam.y - H / 2 / s) - 3, vf1 = Math.ceil(cam.y + H / 2 / s) + 6;
    const aLaVista = (f, c) => f >= vf0 && f <= vf1 && c >= vc0 && c <= vc1;
    for (let f = Math.max(0, vf0); f <= Math.min(FILAS - 1, vf1); f += 1) for (let c = Math.max(0, vc0); c <= Math.min(COLUMNAS - 1, vc1); c += 1) {
      const t = estado.mapa[f][c];
      if ((t === 'B' || t === 'R') && !casillaExplorada(estado, estado.bandoJugador, f, c)) continue; // en lo inexplorado no se dibuja nada
      if (t === 'B') { cosas.push({ o: f + 0.01, bosque: 'fondo', f, c }); cosas.push({ o: f + 0.97, bosque: 'frente', f, c }); }
      if (t === 'R') cosas.push({ o: f + 0.5, roca: true, f, c });
    }
    const J0 = estado.bandoJugador;
    for (const n of estado.nodos) {
      if (n.cantidad <= 0 || !aLaVista(n.fila, n.columna) || !casillaExplorada(estado, J0, n.fila, n.columna)) continue; // los recursos solo aparecen donde ya se ha explorado
      if (n.fuente === 'silvestre' || n.fuente === 'venado' || n.fuente === 'guajolote') cosas.push({ o: n.fila + 0.45, nodo: n });
      if (n.fuente === 'pesca') cosas.push({ o: n.fila + 0.05, nodo: n });
      if (['yacimiento', 'cobre', 'oro'].includes(n.fuente) && !estado.edificios.some((e) => e.fila === n.fila && e.columna === n.columna)) cosas.push({ o: n.fila + 0.5, nodo: n });
      if (n.tipo === 'favor' && FUENTES_CULTO.includes(n.fuente) && !estado.edificios.some((e) => e.fila === n.fila && e.columna === n.columna)) cosas.push({ o: n.fila + 0.5, nodo: n }); // yacimientos de culto: con una mina o un altar encima se ve el edificio
    }
    for (const a of sueltos) if (aLaVista(a.f, a.c) && casillaExplorada(estado, J, a.f, a.c)) cosas.push({ o: a.f + 0.97, suelto: a }); // árboles de adorno, pocos y lejos de la ciudad
    for (const x of estado.sitios ?? []) if (aLaVista(x.fila, x.columna) && casillaExplorada(estado, J, x.fila, x.columna)) cosas.push({ o: x.fila + 0.45, sitio: x }); // los sitios aparecen al explorarlos
    for (const e of estado.edificios) if (e.bando === J && aLaVista(e.fila, e.columna)) cosas.push({ o: e.fila + 0.9, e });
    for (const e of edificiosRivalesConocidos(estado, J)) if (aLaVista(e.fila, e.columna)) cosas.push({ o: e.fila + 0.9, e }); // los del rival: los que ve ahora y los que recuerda
    for (const u of estado.unidades) {
      const v = visual.get(u.id);
      if (!aLaVista(v ? v.f : u.fila, v ? v.c : u.columna)) continue;
      if (u.bando !== J && !esVisiblePara(estado, u, J)) continue; // lo que el rival esconde en el bosque no se ve
      cosas.push({ o: (v ? v.f : u.fila) + 0.6, u });
    }
    cosas.sort((a, b) => a.o - b.o);
    const posiciones = [], rotulosSitio = [];
    rectEdificios = [];
    for (const it of cosas) {
      if (it.bosque) dibujarBosque(it.f, it.c, it.bosque);
      else if (it.suelto) arbolEn(it.suelto.k, it.suelto.c + 0.5 + it.suelto.dx, it.suelto.f + 0.85, it.suelto.k === 'arbol-flor' ? 1.5 : 2.1);
      else if (it.roca) pieza(dibujoDe('cantera'), px(it.c + 0.5), py(it.f + 0.92), 1);
      else if (it.sitio) rotulosSitio.push({ x: it.sitio, p: dibujarSitio(it.sitio) });
      else if (it.nodo) {
        const n = it.nodo, esManada = n.fuente === 'venado' || n.fuente === 'guajolote';
        const pos = esManada ? posturaDeManada(n.fuente, n.fila, n.columna, tiempo / 1000, { reducirMovimiento }) : null; // fase 41: la manada pace y pasea dentro de su casilla (solo a la vista)
        const cx = px(n.columna + 0.5 + (pos ? pos.dx : 0)), dyM = pos ? pos.dy * s : 0;
        if (esManada) sombra(cx, py(n.fila + 0.92) + dyM, s * 0.8, 0.5);
        const fs = fase(n.fila, n.columna);
        if (n.fuente === 'pesca') { pieza(dibujoDe('pesca'), cx, py(n.fila + 0.6), 1); remolino(cx, py(n.fila + 0.62), fs); }
        else if (['yacimiento', 'cobre', 'oro'].includes(n.fuente)) pieza(dibujoCiv(n.fuente === 'yacimiento' ? 'yacimiento' : `yacimiento-${n.fuente}`), cx, py(n.fila + 0.92), 1);
        else if (FUENTES_CULTO.includes(n.fuente)) pieza(dibujoDe(`yacimiento-culto/${n.fuente}`), cx, py(n.fila + 0.92), 1);
        else if (n.fuente === 'silvestre') pieza(dibujoCiv('maiz-silvestre'), cx, py(n.fila + 0.92), 1, 1, false, { balanceo: 1.2, fase: fs });
        else {
          const cuantos = Math.max(1, Math.ceil(3 * n.cantidad / n.max));
          pieza(dibujoCiv(cuantos > 1 ? n.fuente : `${n.fuente}-pocos`, cuantos), cx, py(n.fila + 0.92) + dyM, 1, 1, pos.mirada > 0, { balanceo: pos.caminando ? 1.6 : 0.7, fase: fs, rebote: pos.caminando ? 0.03 : 0.008 }); // respiran; al pasear van a pasitos
        }
      } else if (it.e) dibujarEdificio(it.e);
      else {
        const esMia = it.u.bando === J && estado.bandoActivo === J;
        const paso = onda && it.u.bando === J ? pasoEn(onda, tOnda, visual.get(it.u.id)?.f ?? it.u.fila, visual.get(it.u.id)?.c ?? it.u.columna) : 0; // la onda los cruza: destello y saltito al cambiar de forma
        if (paso > 0.01) {
          const ux = px((visual.get(it.u.id)?.c ?? it.u.columna) + 0.5), uy = py((visual.get(it.u.id)?.f ?? it.u.fila) + 0.9), gr = ctx.createRadialGradient(ux, uy - s * 0.3, 0, ux, uy - s * 0.3, s * 0.8);
          gr.addColorStop(0, `rgba(255,255,255,${(0.7 * paso).toFixed(3)})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = gr; ctx.fillRect(ux - s, uy - s * 1.2, s * 2, s * 1.6);
          ctx.save(); ctx.translate(ux, uy); ctx.scale(1 + 0.14 * paso, 1 + 0.14 * paso); ctx.translate(-ux, -uy);
        }
        const p = dibujarUnidad(it.u, esMia);
        if (paso > 0.01) ctx.restore();
        if (it.u.pv < it.u.pvMax) barra(p.cx, p.base - s * 0.95, s * 0.6, it.u.pv / it.u.pvMax);
        posiciones.push({ u: it.u, ...p });
      }
    }
    ultimaPosicion = posiciones; ultimosRect = rectEdificios;
    for (const q of posiciones) { // una unidad detrás de un edificio (más arriba en pantalla y dentro de su dibujo) se repinta como silueta clara encima
      const u = q.u, ox = (visual.get(u.id)?.f ?? u.fila) + 0.6;
      if (rectEdificios.some((r) => r.o > ox && q.cx > r.x0 && q.cx < r.x1 && q.base - s * 0.4 > r.y0 && q.base - s * 0.4 < r.y1)) dibujarUnidad(u, u.bando === J && estado.bandoActivo === J, true);
    }
    mezclaTono();
    if (marcas.atenuar) { // eligiendo dónde construir: todo se apaga menos las casillas válidas (que se remarcan)
      ctx.beginPath(); ctx.rect(0, 0, W, H);
      for (const [f, c] of marcas.obra) ctx.rect(px(c), py(f), s, s);
      ctx.fillStyle = 'rgba(8,12,28,0.46)'; ctx.fill('evenodd');
      ctx.strokeStyle = 'rgba(190,255,200,0.95)'; ctx.lineWidth = 2;
      for (const [f, c] of marcas.obra) { ctx.beginPath(); ctx.roundRect(px(c) + 2, py(f) + 2, s - 4, s - 4, 6); ctx.stroke(); }
    }
    if (marcas.muro) { // fase 15: vista previa del muro seguido: tramos que se pagan (oro), los que no llegan (gris de trazos), los que se saltan (rojo con aspa) y el inicio
      const m = marcas.muro;
      marco(m.falta ?? [], 'rgba(200,200,200,0.22)', 'rgba(230,230,230,0.9)', 2);
      marco(m.ok ?? [], 'rgba(255,205,70,0.55)', 'rgba(255,235,150,1)', 3);
      ctx.strokeStyle = 'rgba(255,110,100,0.95)'; ctx.lineWidth = 2.5;
      for (const [f, c] of m.salta ?? []) { const x = px(c), y = py(f), k = s * 0.28; ctx.beginPath(); ctx.moveTo(x + k, y + k); ctx.lineTo(x + s - k, y + s - k); ctx.moveTo(x + s - k, y + k); ctx.lineTo(x + k, y + s - k); ctx.stroke(); }
      if (m.inicio) { ctx.strokeStyle = '#fff6c9'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.roundRect(px(m.inicio[1]) + 1.5, py(m.inicio[0]) + 1.5, s - 3, s - 3, 7); ctx.stroke(); }
      ctx.fillStyle = 'rgba(40,22,8,0.9)'; ctx.font = `800 ${Math.max(10, s * 0.3)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      (m.ok ?? []).forEach(([f, c], i) => ctx.fillText(String(i + 1), px(c) + s / 2, py(f) + s / 2));
    }
    if (arrastreU?.activo) { // fase 16: flecha de la unidad al dedo y la casilla de destino marcada
      const q = ultimaPosicion.find((o) => o.u.id === arrastreU.id), a = arrastreU;
      if (a.f != null) { ctx.fillStyle = 'rgba(255,226,122,0.32)'; ctx.strokeStyle = 'rgba(255,240,170,1)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(px(a.c) + 1.5, py(a.f) + 1.5, s - 3, s - 3, 7); ctx.fill(); ctx.stroke(); }
      if (q) {
        const x0 = q.cx, y0 = q.base - s * 0.4, x1 = a.x, y1 = a.y, ang = Math.atan2(y1 - y0, x1 - x0), k = Math.max(10, s * 0.3);
        ctx.strokeStyle = 'rgba(255,240,170,0.95)'; ctx.fillStyle = 'rgba(255,240,170,0.95)'; ctx.lineWidth = Math.max(3, s * 0.09); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - Math.cos(ang) * k * 0.6, y1 - Math.sin(ang) * k * 0.6); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - Math.cos(ang - 0.45) * k, y1 - Math.sin(ang - 0.45) * k); ctx.lineTo(x1 - Math.cos(ang + 0.45) * k, y1 - Math.sin(ang + 0.45) * k); ctx.closePath(); ctx.fill();
      }
    }
    dibujarVelo();
    for (const r of marcas.recursos) { // con un obrero elegido: lo que puede recoger, con su icono y lo que da por turno
      const im = icono(r.recurso), tam = Math.max(11, s * 0.27), x = px(r.c + 0.5), y = py(r.f + 0.18);
      ctx.fillStyle = 'rgba(30,18,10,0.72)'; ctx.beginPath(); ctx.roundRect(x - tam * 1.5, y - tam * 0.95, tam * 3, tam * 1.2, tam * 0.6); ctx.fill();
      if (im) ctx.drawImage(im, x - tam * 1.3, y - tam * 0.9, tam * 1.05, tam * 1.05);
      rotulo(r.texto, x + tam * 0.45, y - tam * 0.02, '#d9f5b0', tam * 0.82);
    }
    // Por encima del tono: lo que la unidad hace, el rótulo de escondida, cantidades de las manadas y los efectos
    for (const p of posiciones) {
      const ic = marcas.trabajo.get(p.u.id);
      if (ic && typeof ic === 'object') { // recogiendo: el iconito del recurso y el número que entra cada turno
        const im = icono(ic.recurso), tam = Math.max(11, s * 0.28);
        ctx.font = `700 ${tam}px system-ui, sans-serif`;
        const ancho = ctx.measureText(ic.texto).width, lado = tam * 1.05, total = (im ? lado + 3 : 0) + ancho, x0 = p.cx - total / 2; // icono y número, juntos y centrados sobre la unidad
        if (ic.carga) { ctx.fillStyle = 'rgba(30,18,10,0.6)'; ctx.beginPath(); ctx.roundRect(x0 - 4, p.base - s * 0.98 - tam * 1.0, total + 8, tam * 1.25, tam * 0.6); ctx.fill(); } // lo que lleva encima: sobre pastilla oscura para que se lea
        if (im) ctx.drawImage(im, x0, p.base - s * 0.98 - tam * 0.92, lado, lado);
        rotulo(ic.texto, x0 + (im ? lado + 3 : 0) + ancho / 2, p.base - s * 0.98, ic.carga ? '#fff0b8' : '#ffe9a0', tam);
      } else if (ic) rotulo(ic, p.cx, p.base - s * 0.98, '#ffe9a0', Math.max(11, s * 0.28));
      if (p.u.bando === J && estaEscondida(estado, p.u)) etiqueta(UNIDADES[p.u.tipo].sigilo ? 'Oculto' : 'Escondida', p.cx, p.base - s * 1.1, '#7fe6dc');
    }
    for (const { x, p } of rotulosSitio) { // nombre del sitio y, si hay alguien tuyo encima sin dueño tuyo, cómo va la toma
      if (s >= 28) etiqueta(SITIOS[x.tipo].nombre, p.cx, p.base + s * 0.12, x.dueno ? CIUDADES[x.dueno].color : '#d8c9a0');
      const encima = estado.unidades.find((u) => u.fila === x.fila && u.columna === x.columna && u.bando === J);
      if (encima && x.dueno !== J) { const disputado = estado.unidades.some((o) => o.bando !== J && Math.abs(o.fila - x.fila) + Math.abs(o.columna - x.columna) <= 1 && esVisiblePara(estado, o, J)); etiqueta(disputado ? 'Disputado' : 'Tomando…', p.cx, p.base - s * 1.0, disputado ? '#ff8d7a' : '#ffe27a'); }
    }
    if (marcas.bandera) { const bx = px(marcas.bandera[1]) + s * 0.3, by = py(marcas.bandera[0]) + s * 0.15; ctx.strokeStyle = '#3b2412'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(bx, by + s * 0.7); ctx.lineTo(bx, by); ctx.stroke(); ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + s * 0.4, by + s * 0.18); ctx.lineTo(bx, by + s * 0.36); ctx.closePath(); ctx.fill(); ctx.stroke(); } // bandera del punto de reunión
    if (marcas.bandera) etiqueta('Reunión', px(marcas.bandera[1]) + s * 0.5, py(marcas.bandera[0]) + s * 1.12, '#ffd24a');
    if (s >= 30) for (const n of estado.nodos) if (n.cantidad > 0 && casillaVista(estado, J, n.fila, n.columna) && (n.fuente === 'venado' || n.fuente === 'guajolote')) rotulo(String(n.cantidad), px(n.columna + 0.5), py(n.fila + 0.2), '#ffd9b0', Math.max(10, s * 0.24));
    for (let i = efectos.length - 1; i >= 0; i -= 1) {
      const fx = efectos[i], t = (ahora - fx.t0) / (fx.dur / vel);
      if (t >= 1) { efectos.splice(i, 1); continue; }
      if (fx.tipo === 'texto') {
        const im = fx.icono ? icono(fx.icono) : null, tam = Math.max(14, s * 0.4), x = px(fx.c + 0.5), y = py(fx.f + 0.35 - t * 0.6);
        if (im) { ctx.globalAlpha = 1 - t * t; ctx.drawImage(im, x - tam * 1.15, y - tam * 0.85, tam * 0.9, tam * 0.9); ctx.globalAlpha = 1; rotulo(fx.texto, x + tam * 0.35, y, fx.color, tam * 0.85); }
        else rotulo(fx.texto, x, y, fx.color, tam);
      }
      else if (fx.tipo === 'polvo') { // tres nubecillas de polvo que se abren y se apagan al terminar una obra
        for (let k = 0; k < 4; k += 1) {
          const ang = k * 1.57 + 0.7, r = s * (0.15 + t * 0.5);
          ctx.fillStyle = `rgba(200,185,160,${0.5 * (1 - t)})`; ctx.beginPath(); ctx.arc(px(fx.c + 0.5) + Math.cos(ang) * r * 1.2, py(fx.f + 0.9) + Math.sin(ang) * r * 0.35 - t * s * 0.2, s * (0.1 + t * 0.13), 0, 6.3); ctx.fill();
        }
      }
      else if (fx.tipo === 'destino') { // marca del destino de una orden: un aro que se cierra sobre la casilla y un puntito fijo
        const x = px(fx.c + 0.5), y = py(fx.f + 0.5), r = reducirMovimiento ? s * 0.34 : s * (0.62 - 0.32 * Math.min(1, t * 2.2)); // con «reducir movimiento» el aro no se cierra: queda quieto y se apaga
        ctx.strokeStyle = `rgba(255,236,150,${1 - t * t})`; ctx.lineWidth = Math.max(2.5, s * 0.07);
        ctx.beginPath(); ctx.ellipse(x, y + s * 0.18, r, r * 0.55, 0, 0, 6.3); ctx.stroke();
        ctx.fillStyle = `rgba(255,236,150,${1 - t})`; ctx.beginPath(); ctx.arc(x, y + s * 0.18, Math.max(3, s * 0.08), 0, 6.3); ctx.fill();
      }
      else if (fx.tipo === 'destello') { ctx.fillStyle = `rgba(255,255,255,${0.7 * (1 - t)})`; ctx.fillRect(px(fx.c), py(fx.f), s, s); }
      else if (fx.tipo === 'brillo') {
        const r = s * (0.5 + t * 1.4), x = px(fx.c + 0.5), y = py(fx.f + 0.5);
        const gr = ctx.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,235,150,${0.85 * (1 - t)})`); gr.addColorStop(1, 'rgba(255,200,80,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill();
      }
    }
    if (onda) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); dibujarOnda(ctx, onda, tOnda, { W, H, zoom: s, px, py }); } // la onda, el destello, la viñeta y las partículas van encima de todo y sin temblor
  }

  // ---------------------------------------------------------------
  // Bucle: solo pinta cuando hace falta
  // ---------------------------------------------------------------
  // Fase 21: con la partida en marcha se pinta a 60 cuadros por segundo si el cuadro es barato (media < 6 ms); si cuesta más (móvil con muchas unidades y edificios) se baja a 30 o a 20
  // para que el reloj y los toques no se queden sin tiempo (pintar a 60 con cuadros de 12 ms deja el móvil al 100 %).
  let costeEma = 2;
  const intervaloCorriendo = () => (costeEma < 6 ? 0 : costeEma < 12 ? 30 : 48);
  function bucle(ahora) {
    rafId = 0;
    if (tween) { // la cámara se recoloca sola, con arranque y frenada suaves
      const k = Math.min(1, (ahora - tween.t0) / tween.dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      cam.x = tween.x0 + (tween.x1 - tween.x0) * e; cam.y = tween.y0 + (tween.y1 - tween.y0) * e; acotar(); sucio = true;
      if (k >= 1) tween = null;
    }
    if (inercia) { // el mapa sigue deslizándose tras soltar el dedo y frena poco a poco; se para en seco en el borde del mapa
      const dt = Math.min(50, ahora - inercia.t); inercia.t = ahora;
      const x0 = cam.x, y0 = cam.y;
      cam.x -= inercia.vx * dt / cam.zoom; cam.y -= inercia.vy * dt / cam.zoom; acotar();
      if (cam.x === x0 || (cam.x !== x0 && Math.abs(cam.x - x0) < Math.abs(inercia.vx * dt / cam.zoom) * 0.5)) inercia.vx = 0;
      if (cam.y === y0 || Math.abs(cam.y - y0) < Math.abs(inercia.vy * dt / cam.zoom) * 0.5) inercia.vy = 0;
      const f = Math.exp(-dt / 350); inercia.vx *= f; inercia.vy *= f; sucio = true;
      if (Math.hypot(inercia.vx, inercia.vy) < 0.02) { inercia = null; ultimaInercia = ahora; }
    }
    for (const [id, a] of acciones) if (ahora - a.t0 >= 600) acciones.delete(id); // fase 27: acciones ya acabadas (aunque su figura no estuviera a la vista)
    const vida = acciones.size > 0 || !!inercia || !!tween || trozosFaltan || animando > 0 || efectos.length > 0 || !!onda || saltos.size > 0 || deslizes.size > 0 || suavizando() || procesosVistos || (marcas.seleccion && !reducirMovimiento);
    // Vida de fondo (llamas, humo, animales, agua): unos 12 pintados por segundo, y nada con «reducir movimiento» ni con la pestaña oculta.
    const ambiente = !reducirMovimiento && !!estado && arteListo && !document.hidden && contenedor.offsetParent !== null;
    const toca = ambiente && (corriendo ? ahora - ultimoAmbiente >= intervaloCorriendo() : ahora - ultimoAmbiente > 80);
    if (sucio || vida || toca) { sucio = false; ultimoAmbiente = ahora; const d0 = performance.now(); dibujar(ahora); const dt = performance.now() - d0; costeCuadros.push(+dt.toFixed(1)); costeEma = costeEma * 0.9 + dt * 0.1; if (costeCuadros.length > 3000) costeCuadros.shift(); calidadAdaptativa(dt); }
    if (vida || sucio || ambiente) rafId = pedirCuadro(rafId, requestAnimationFrame, bucle); // fase 21: si dibujar() ya pidió otro cuadro con pedir(), no se pide un segundo (se apilaban los bucles: dibujar se ejecutaba ~33 veces por cuadro)
  }
  // Fase 20: resolución adaptativa. Si los cuadros salen caros (media por encima de ~22 ms en 40 cuadros seguidos) se baja el lienzo un escalón (hasta 1 píxel por píxel de pantalla);
  // si sobra tiempo (media por debajo de 9 ms) se vuelve a subir. No se toca mientras se arrastra el dedo para no tirar un cuadro al reajustar.
  let sumaCoste = 0, nCoste = 0;
  function calidadAdaptativa(dt) {
    sumaCoste += dt; nCoste += 1;
    if (nCoste < 40) return;
    const media = sumaCoste / nCoste; sumaCoste = 0; nCoste = 0;
    if (dedosAbajo > 0 || corriendo) return; // fase 21: nunca se reajusta el lienzo en plena partida (daba un tirón); solo con el reloj en pausa
    if (media > 22 && dpr > 1) { dpr0 = Math.max(1, dpr - 0.25); ajustar(); }
    else if (media < 9 && dpr < dprMax) { dpr0 = Math.min(dprMax, dpr + 0.25); ajustar(); }
  }
  function pedir() { sucio = true; rafId = pedirCuadro(rafId, requestAnimationFrame, bucle); }

  function ajustar() {
    const r = contenedor.getBoundingClientRect();
    W = Math.max(100, r.width); H = Math.max(100, r.height);
    dprMax = Math.min(window.matchMedia?.('(pointer: coarse)').matches ? 1.5 : 2.5, window.devicePixelRatio || 1); // fase 20: en pantallas táctiles (móvil) el lienzo no pasa de 1,5 píxeles por píxel de pantalla
    dpr = Math.min(dpr0 ?? dprMax, dprMax);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
    acotar(); pedir();
  }
  const observador = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(ajustar) : null;
  observador?.observe(contenedor);
  window.addEventListener('resize', ajustar);

  // ---------------------------------------------------------------
  // Gestos: arrastrar, pellizcar, rueda y toque
  // ---------------------------------------------------------------
  const gestos = crearGestos({ umbral: 12 });
  const dedo = { t: 0, vx: 0, vy: 0 }; let inercia = null, ultimaInercia = 0; // inercia: { vx, vy, t } en píxeles por ms mientras el mapa sigue deslizándose solo
  // Qué se toca (fase 14). Prioridad: una unidad (con una zona de al menos 44 px alrededor de la figura, aunque se esté moviendo) > un edificio (todo su dibujo) > la casilla.
  // Si hay varias unidades juntas, tocar otra vez alterna entre ellas. `x`, `y`: píxeles dentro del mapa. Devuelve { f, c, unidad? } o null si cae fuera del mapa.
  function resolverToque(x, y) {
    const s = cam.zoom;
    const c = Math.floor((x - W / 2) / s + cam.x), f = Math.floor((y - H / 2) / s + cam.y);
    const dentro = f >= 0 && c >= 0 && f < FILAS && c < COLUMNAS;
    const eleccion = elegirToque({ x, y, zoom: s, unidades: ultimaPosicion.map((q) => ({ id: q.u.id, f: q.u.fila, c: q.u.columna, cx: q.cx, cy: q.base - s * 0.4 })), edificios: ultimosRect, seleccionada: marcas.seleccionUnidad ?? null, celdaMarcada: dentro && [marcas.mover, marcas.atacar, marcas.obra, marcas.ayuda].some((l) => l.some(([ff, cc]) => ff === f && cc === c)), modo: !!marcas.modo, hayUnidadSeleccionada: !!marcas.seleccionUnidad, celda: dentro ? [f, c] : null });
    if (eleccion) return eleccion;
    return dentro ? { f, c } : null;
  }
  const aplicarGestos = (eventos) => {
    for (const ev of eventos) {
      if (ev.tipo === 'arrastre') {
        cam.x -= ev.dx / cam.zoom; cam.y -= ev.dy / cam.zoom;
        const t = performance.now(), dt = Math.max(1, t - dedo.t); // velocidad del dedo (píxeles por ms), suavizada, para seguir deslizando al soltar
        dedo.vx = dedo.vx * 0.6 + (ev.dx / dt) * 0.4; dedo.vy = dedo.vy * 0.6 + (ev.dy / dt) * 0.4; dedo.t = t;
      }
      else if (ev.tipo === 'pellizco') {
        const r = canvas.getBoundingClientRect();
        const antes = { x: (ev.cx - r.left - W / 2) / cam.zoom + cam.x, y: (ev.cy - r.top - H / 2) / cam.zoom + cam.y };
        cam.zoom *= ev.factor; acotar();
        cam.x = antes.x - (ev.cx - r.left - W / 2) / cam.zoom - ev.dx / cam.zoom; cam.y = antes.y - (ev.cy - r.top - H / 2) / cam.zoom - ev.dy / cam.zoom;
      } else if (ev.tipo === 'toque') {
        if (suprimirToque) { suprimirToque = false; continue; } // el toque que solo paró el mapa que seguía deslizándose no elige nada
        const r = canvas.getBoundingClientRect();
        const h = resolverToque(ev.x - r.left, ev.y - r.top);
        if (!h) oyentes.tocar?.(null, null); else oyentes.tocar?.(h.f, h.c, h.unidad);
      }
    }
    acotar(); pedir();
  };
  // Fase 16: unidad propia bajo el dedo (la misma zona de toque que usa resolverToque) para empezar una orden arrastrando.
  const unidadPropiaEn = (x, y) => {
    const h = resolverToque(x, y);
    return h?.unidad && oyentes.puedeArrastrar?.(h.unidad) ? h.unidad : null;
  };
  const casillaEn = (x, y) => {
    const s = cam.zoom, c = Math.floor((x - W / 2) / s + cam.x), f = Math.floor((y - H / 2) / s + cam.y);
    return f >= 0 && c >= 0 && f < FILAS && c < COLUMNAS ? [f, c] : null;
  };
  // v 13-34: si un dedo se pierde sin que llegue su «pointerup» (se abre una tarjeta encima, salta un aviso del sistema, se cambia de aplicación…),
  // quedaba apuntado para siempre: el siguiente dedo contaba como el segundo de un pellizco, el mapa solo hacía zoom y ningún toque elegía nada.
  const soltarTodo = () => { arrastreU = null; dedosAbajo = 0; suprimirToque = false; gestos.cancelar(); };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.isPrimary && (dedosAbajo || gestos.dedos || arrastreU)) soltarTodo(); // es el primer dedo de verdad: lo que hubiera apuntado era un resto
    if (arrastreU && !arrastreU.activo) { // un segundo dedo: es un pellizco; los dos pasan al gesto normal del mapa
      const a = arrastreU; arrastreU = null; dedosAbajo += 1;
      aplicarGestos(gestos.abajo(a.pointerId, a.cx0, a.cy0, e.timeStamp)); aplicarGestos(gestos.abajo(e.pointerId, e.clientX, e.clientY, e.timeStamp));
      try { canvas.setPointerCapture?.(e.pointerId); } catch { /* sin captura */ }
      return;
    }
    if (arrastreU) return; // ya se está arrastrando una unidad: otros dedos no cuentan
    if (!dedosAbajo && !inercia) {
      const r0 = canvas.getBoundingClientRect(), id = unidadPropiaEn(e.clientX - r0.left, e.clientY - r0.top);
      if (id) {
        dedosAbajo = 1; tween = null; dedo.t = performance.now(); dedo.vx = 0; dedo.vy = 0;
        arrastreU = { pointerId: e.pointerId, id, x0: e.clientX - r0.left, y0: e.clientY - r0.top, cx0: e.clientX, cy0: e.clientY, x: e.clientX - r0.left, y: e.clientY - r0.top, activo: false, f: null, c: null };
        try { canvas.setPointerCapture?.(e.pointerId); } catch { /* sin captura */ }
        return;
      }
    }
    dedosAbajo += 1; tween = null;
    if (inercia || performance.now() - ultimaInercia < 120) suprimirToque = true; // tocar mientras el mapa sigue deslizándose solo lo para, sin elegir nada
    inercia = null; dedo.t = performance.now(); dedo.vx = 0; dedo.vy = 0;
    try { canvas.setPointerCapture?.(e.pointerId); } catch { /* sin captura el gesto sigue */ }
    aplicarGestos(gestos.abajo(e.pointerId, e.clientX, e.clientY, e.timeStamp));
  });
  canvas.addEventListener('pointermove', (e) => {
    if (arrastreU && e.pointerId === arrastreU.pointerId) {
      const r0 = canvas.getBoundingClientRect(), a = arrastreU;
      a.x = e.clientX - r0.left; a.y = e.clientY - r0.top;
      if (!a.activo && decidirPuntero({ empezoEnUnidadPropia: true, dedos: 1, dx: a.x - a.x0, dy: a.y - a.y0 }) === 'orden') { a.activo = true; oyentes.empezarArrastre?.(a.id); }
      if (a.activo) { const k = casillaEn(a.x, a.y); a.f = k ? k[0] : null; a.c = k ? k[1] : null; pedir(); }
      return;
    }
    aplicarGestos(gestos.mover(e.pointerId, e.clientX, e.clientY));
  });
  canvas.addEventListener('pointerup', (e) => {
    if (arrastreU && e.pointerId === arrastreU.pointerId) { // se suelta: si no llegó a arrastrar es un toque normal; si arrastró, la orden va a la casilla de debajo del dedo
      const a = arrastreU; arrastreU = null; dedosAbajo = 0; pedir();
      if (!a.activo) { aplicarGestos([{ tipo: 'toque', x: a.cx0, y: a.cy0 }]); return; }
      if (a.f != null) oyentes.arrastrar?.(a.id, a.f, a.c);
      return;
    }
    dedosAbajo = Math.max(0, dedosAbajo - 1);
    if (!dedosAbajo && !gestos.dedos) { /* nada */ }
    if (!reducirMovimiento && performance.now() - dedo.t < 90 && Math.hypot(dedo.vx, dedo.vy) > 0.15) { inercia = { vx: dedo.vx, vy: dedo.vy, t: performance.now() }; pedir(); }
    const evs = gestos.arriba(e.pointerId, e.clientX, e.clientY, e.timeStamp);
    if (!evs.some((v) => v.tipo === 'toque')) suprimirToque = false;
    aplicarGestos(evs);
    suprimirToque = false;
  });
  canvas.addEventListener('pointercancel', soltarTodo);
  canvas.addEventListener('lostpointercapture', (e) => { if (gestos.tiene(e.pointerId) || arrastreU?.pointerId === e.pointerId) soltarTodo(); }); // se perdió el dedo sin «pointerup»
  if (typeof window !== 'undefined') { window.addEventListener('blur', soltarTodo); document.addEventListener('visibilitychange', () => { if (document.hidden) soltarTodo(); }); }
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); aplicarGestos([{ tipo: 'pellizco', factor: factorDeRueda(e.deltaY), cx: e.clientX, cy: e.clientY, dx: 0, dy: 0 }]); }, { passive: false });

  let civsPedidas = '';
  function pedirArte() { // fase 18: solo se descargan los dibujos de las civilizaciones que juegan
    const civs = [...new Set(Object.values(estado?.civs ?? {}).concat('mexica'))].sort();
    if (civs.join() === civsPedidas) return;
    civsPedidas = civs.join(); arteListo = false;
    cargarArte(civs).then(() => { arteListo = true; copiaSuelo = null; claveMapa = ''; pedir(); });
  }
  // Dibujo de un recurso del mapa o de un adorno con la civilización del jugador (el arroz silvestre, el faisán…); si esa civilización no lo tiene, el mexicano.
  function dibujoCiv(clave, n) {
    const civ = estado ? civDe(estado, estado.bandoJugador) : 'mexica';
    const alias = ALIAS_RECURSOS[civ]?.[clave];
    return (alias && dibujoDe(`${civ}/${alias}`, n)) || dibujoDe(clave, n);
  }
  const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms / vel));

  // ---------------------------------------------------------------
  // Interfaz pública
  // ---------------------------------------------------------------
  return {
    canvas,
    sincronizar(e) { if (e !== estado) copiaSuelo = null; estado = e; pedirArte(); revisarSuelo(); avisarObrasTerminadas(); pedir(); },
    // Una sacudida corta de lo que hay en esa casilla (el golpe recibido).
    sacudir(f, c) { if (!reducirMovimiento) { sacudidas.push({ f, c, t0: performance.now() }); pedir(); } },
    fijarVelocidad(v) { vel = velBase * v; },
    fijarVelocidadBase(v) { velBase = v; vel = v; }, // el ritmo elegido en el menú (normal o rápido) por la velocidad de la dirección
    marcar(m = {}) { marcas = { mover: [], atacar: [], obra: [], ayuda: [], ruta: [], recursos: [], atenuar: false, bandera: null, seleccion: null, trabajo: new Map(), ...m }; pedir(); },
    alTocar(fn) { oyentes.tocar = fn; },
    alArrastrar(fn, puede, empieza) { oyentes.arrastrar = fn; oyentes.puedeArrastrar = puede; oyentes.empezarArrastre = empieza; }, // fase 16: fn(idUnidad, fila, columna) al soltar; puede(idUnidad) dice si esa unidad se puede arrastrar
    // Cámara
    centrarEn(f, c, zoom) { // centra en la zona libre entre los menús (no en el centro de la pantalla, que la tarjeta puede tapar)
      tween = null; if (zoom) cam.zoom = zoom;
      cam.x = c + 0.5; cam.y = f + 0.5 - ((insetArriba + H - insetAbajo) / 2 - H / 2) / cam.zoom; acotar(); pedir();
    },
    // Sube la casilla a la parte de arriba de la pantalla si queda en la mitad de abajo (para que no la tape la tarjeta).
    reservarAbajo(si) { hojaAbierta = !!si; }, // (antes dejaba un hueco fijo; ahora los márgenes salen de la altura real de los menús: fijarMargenes)
    elevar(f, c) { this.asegurarVisible(f, c); },
    // Fase 14: los menús de arriba y de abajo tapan estos píxeles; el mapa se puede arrastrar lo justo para sacar cualquier casilla de debajo.
    fijarMargenes(arriba, abajo) { arriba = Math.max(0, Math.round(arriba)); abajo = Math.max(0, Math.round(abajo)); if (arriba === insetArriba && abajo === insetAbajo) return; insetArriba = arriba; insetAbajo = abajo; acotar(); pedir(); },
    get margenes() { return { arriba: insetArriba, abajo: insetAbajo }; },
    // Si esa casilla queda tapada por un menú (o fuera de pantalla), la cámara se recoloca sola con suavidad para dejarla a la vista.
    asegurarVisible(f, c, { ms = 380 } = {}) {
      const t = centroParaVer({ fila: f, columna: c, camX: cam.x, camY: cam.y, W, H, zoom: cam.zoom, insetArriba, insetAbajo });
      if (!t) return false;
      this.camaraA(t.x, t.y, ms); return true;
    },
    estaALaVista(f, c) { return !centroParaVer({ fila: f, columna: c, camX: cam.x, camY: cam.y, W, H, zoom: cam.zoom, insetArriba, insetAbajo }); },
    camaraA(x, y, ms = 380) {
      const z = cam.zoom, hx = W / 2 / z, l = limitesY(z);
      const x1 = COLUMNAS + 2 * MARGEN <= 2 * hx ? COLUMNAS / 2 : Math.min(COLUMNAS + MARGEN - hx, Math.max(hx - MARGEN, x));
      const y1 = l.min > l.max ? (l.min + l.max) / 2 : Math.min(l.max, Math.max(l.min, y));
      if (reducirMovimiento) { cam.x = x1; cam.y = y1; pedir(); return; }
      tween = { x0: cam.x, y0: cam.y, x1, y1, t0: performance.now(), dur: ms }; pedir();
    },
    // Una marca que se cierra sobre la casilla a la que va una orden: se ve al instante de darla.
    marcarDestino(f, c) { efectos.push({ tipo: 'destino', f, c, t0: performance.now(), dur: 1100 }); pedir(); },
    // Qué se tocaría en ese punto (para las pruebas y las mediciones).
    queHayEn(x, y) { return resolverToque(x, y); },
    seguir(f, c) { const x = px(c + 0.5), y = py(f + 0.5); if (x < W * 0.12 || x > W * 0.88 || y < H * 0.2 || y > H * 0.7) { cam.x = c + 0.5; cam.y = f + 0.5; acotar(); pedir(); } },
    get camara() { return { ...cam, W, H }; },
    zoomA(z) { cam.zoom = z; acotar(); pedir(); },
    ajustar,
    // La edad con la que se dibuja una ciudad (null = la del estado); sirve para cambiar el aspecto justo en la celebración.
    fijarEdadVista(bando, edad) { if (edad == null) { delete edadVista[bando]; transformados.clear(); saltos.clear(); } else edadVista[bando] = edad; pedir(); },
    // Un edificio concreto pasa ahora a su dibujo nuevo: da un saltito y estalla un brillo (la celebración los va llamando uno a uno).
    transformar(id) {
      const e = estado?.edificios.find((x) => x.id === id);
      if (!e) return;
      transformados.add(id); saltos.set(id, { t0: performance.now() });
      efectos.push({ tipo: 'brillo', f: e.fila, c: e.columna, t0: performance.now(), dur: 900 });
      pedir();
    },
    // Efectos
    texto(f, c, texto, color = '#fff', icono = null) { efectos.push({ tipo: 'texto', f, c, texto, color, icono, t0: performance.now(), dur: 900 }); pedir(); },
    destello(f, c) { efectos.push({ tipo: 'destello', f, c, t0: performance.now(), dur: 260 }); pedir(); },
    brillo(f, c) { efectos.push({ tipo: 'brillo', f, c, t0: performance.now(), dur: 900 }); pedir(); },
    async caminar(id, desde, camino) {
      if (reducirMovimiento || !camino?.length) return;
      animando += 1; pedir();
      let [f0, c0] = desde;
      for (const [f1, c1] of camino) {
        for (let i = 1; i <= 4; i += 1) { visual.set(id, { f: f0 + (f1 - f0) * i / 4, c: c0 + (c1 - c0) * i / 4, alfa: 1 }); pedir(); await esperar(22); }
        f0 = f1; c0 = c1;
      }
      visual.delete(id); animando -= 1; pedir();
    },
    // Fase 12 (tiempo real): la unidad se desliza por esas casillas durante `ms` milisegundos, sin esperar a nadie. Si ya iba deslizándose, sigue desde donde está.
    deslizar(id, desde, camino, ms) {
      if (reducirMovimiento || !camino?.length) return;
      const ahora = performance.now();
      const d = encadenarDeslize(deslizes.get(id) ?? null, desde, camino, ahora, Math.max(120, ms)); // sigue desde donde está, sin saltos
      if (!d) return;
      deslizes.set(id, d);
      const p = posicionDeslize(d, ahora); visual.set(id, { f: p.f, c: p.c, alfa: 1 }); pedir();
    },
    fijarPulso(ms) { msPulso = ms; },
    // La transformación de tu civilización (docs/TRANSFORMACION-2.md): lanza la onda de 4-6 s (1,8 s con «reducir movimiento») desde el edificio principal. Devuelve su duración en ms,
    // o 0 si no se lanza (sin forma, sin paleta o ya hay una en marcha: el doble disparo no repite nada). El suelo nuevo no depende de esto: sale siempre de `formaDe`.
    iniciarOnda(forma = null) {
      const J = estado?.bandoJugador, f = forma ?? (estado ? formaVisible(estado, J) : null);
      if (!estado || !f || (onda && progresoDe(onda, performance.now()) < 1)) return 0;
      const a = nuevaOnda(estado, J, f, performance.now(), reducirMovimiento); if (!a) return 0;
      a.dur = duracionDe(reducirMovimiento) / vel; a.encuadrar = !reducirMovimiento; onda = a; tOnda = 0; pedir();
      return a.dur;
    },
    // Pide con tiempo los dibujos de la forma (edificios, soldados y obrero): si no, al transformarse habría un instante con las figuras en blanco. Se llama al empezar el ritual.
    precargarForma(forma) {
      if (!estado || !CULTOS[forma]) return;
      if (!transfPedidos.has(forma)) { transfPedidos.add(forma); pedirTransformado(forma).then(() => pedir()); }
      const civ = civDe(estado, estado.bandoJugador), defs = Object.values(CULTOS[forma].transforma?.soldados ?? {}).map((c) => figuraDe(civ, `${idCulto(forma)}_${c}`, 0)).filter(Boolean);
      defs.push([`culto-obrero_${idCulto(forma)}`, 1]);
      for (const d of defs) { const url = urlFiguraCiudad(d[0], d[1]); if (!figuras.has(url)) { figuras.set(url, null); cargarImagen(url).then((im) => { figuras.set(url, im); if (im) medidas.set(url, medirFigura(im)); pedir(); }); } }
    },
    precalentarSuelo(forma) { setTimeout(() => { try { lienzoDeDecoracion(forma); } catch { /* sin lienzo (pruebas): nada */ } }, 600); }, // pinta con tiempo el suelo del culto (cuesta 20-60 ms de golpe): se pide al empezar el ritual, que dura mucho más
    get transformando() { return !!onda; },
    cortarOnda() { onda = null; tOnda = 1; pedir(); },
    fijarProgresoOnda(t) { if (!onda) return false; onda.fijo = t == null ? undefined : Math.min(0.999, Math.max(0, t)); pedir(); return true; }, // para mirar un instante concreto de la animación (pruebas y capturas)
    // Lo peor del suelo en los últimos 3 minutos: la vez que más bandas y más ms juntó en un solo cuadro (para el marcador).
    peorSuelo() { const lim = performance.now() - 180000; let bandas = 0, ms = 0; for (const [t, b, m] of registroSuelo) if (t >= lim) { bandas = Math.max(bandas, b); ms = Math.max(ms, m); } return { bandas, ms }; },
    costeReciente() { const c = costeCuadros.slice(-60); return { media: c.length ? c.reduce((a, b) => a + b, 0) / c.length : 0, max: c.length ? Math.max(...c) : 0, dibujos: nDibujos, trozos: trozos.size, ema: costeEma, cadencia: intervaloCorriendo() }; }, // fase 21: para el marcador `&medir=1`
    fijarCorriendo(v) { corriendo = !!v; pedir(); },
    fijarProceso(fn) { fnProceso = fn; pedir(); }, // fase 13: quién dice qué lleva cada edificio (texto con la cuenta atrás, fracción, icono y cola)
    // Fase 27: el soldado enseña su tira de atacar mientras dura el golpe (mira hacia donde golpea).
    curar(id) { if (!reducirMovimiento) { acciones.set(id, { t0: performance.now(), dir: 0 }); pedir(); } },
    async embestir(id, desde, hacia) {
      if (reducirMovimiento) return;
      acciones.set(id, { t0: performance.now(), dir: Math.sign(hacia[1] - desde[1]) });
      animando += 1;
      const dir = [hacia[0] - desde[0], hacia[1] - desde[1]], largo = Math.hypot(...dir) || 1;
      for (const k of [0.15, 0.3, 0.15, 0]) { visual.set(id, { f: desde[0] + dir[0] / largo * k, c: desde[1] + dir[1] / largo * k, alfa: 1 }); pedir(); await esperar(40); }
      visual.delete(id); animando -= 1; pedir();
    },
    esperar,
    get animando() { return animando > 0; },
    soltarAnimaciones() { visual.clear(); deslizes.clear(); suaves.clear(); animando = 0; efectos.length = 0; pedir(); },
    estaListo: () => arteListo,
    // Herramienta de medición: pinta n cuadros seguidos y devuelve los milisegundos medios de cada uno y lo que costó pintar la capa fija la última vez.
    // Dónde se dibuja ahora una unidad (con su deslizamiento): [fila, columna] en fracciones de casilla. Para las pruebas y las mediciones.
    posicionDe(id) { const v = visual.get(id), u = estado?.unidades.find((x) => x.id === id); return v ? [v.f, v.c] : u ? [u.fila, u.columna] : null; },
    lienzosSuelo() { return [...trozos].filter(([, t]) => t.clave === generacion).map(([k, t]) => [k, t.lienzo]); }, // para la prueba de navegador tools/comprobar-suelo-parcial.js
    repintarTodoParaPrueba() { copiaSuelo = null; pedir(); }, // fuerza el repintado entero del suelo (prueba de navegador)
    get diagnostico() { return { trozos: trozos.size, pintados: registroTrozos.slice(), cuadros: costeCuadros }; },
    medirCuadro(n = 30) { const t0 = performance.now(); for (let i = 0; i < n; i += 1) dibujar(t0 + i * 16); return { msPorCuadro: (performance.now() - t0) / n, msCapa: tiempoCapa }; },
    destruir() { observador?.disconnect(); window.removeEventListener('resize', ajustar); cancelAnimationFrame(rafId); canvas.remove(); },
    edificioEn: (f, c) => (estado ? edificioEn(estado, f, c) : null),
  };
}

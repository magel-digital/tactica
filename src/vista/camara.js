// Cámara del tablero sin pantalla: distinguir un toque de un arrastre o un pellizco, y los límites para no perder el mapa.
// Para quién: la escena 3D (escena.js) y las pruebas. Módulo: vista. Sin three.js ni DOM: se prueba con node.
//
// Los dedos se cuentan en píxeles de pantalla; la escena convierte lo que sale de aquí (cuánto arrastrar, cuánto
// acercar) a movimientos de la cámara en el mundo.

// ---------------------------------------------------------------
// Medidas
// ---------------------------------------------------------------
export const UMBRAL_ARRASTRE = 10;   // píxeles que debe moverse el dedo para que deje de ser un toque
export const TIEMPO_TOQUE = 700;     // ms: un toque es pulsar y soltar sin tardar más
export const ZOOM_MIN = 1;           // encuadre completo
export const ZOOM_MAX = 3.2;         // lo más cerca que se puede ver
export const HOLGURA = 0.6;          // casillas que se puede salir del tablero con el zoom mínimo

// ---------------------------------------------------------------
// Límites: cuánto se puede desplazar la cámara y cuánto acercar
// ---------------------------------------------------------------
export const acotarZoom = (z) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Number.isFinite(z) ? z : 1));

// Desplazamiento máximo (en casillas, desde el centro del encuadre) a cada lado. Con zoom mínimo apenas hay margen;
// cuanto más cerca, más se puede recorrer, pero nunca más allá de los bordes del tablero.
export function limiteDeDesplazamiento(zoom, mitadX, mitadZ) {
  const k = 1 - 1 / acotarZoom(zoom);
  return { x: mitadX * k + HOLGURA, z: mitadZ * k + HOLGURA };
}

export function acotarDesplazamiento(ox, oz, zoom, mitadX, mitadZ) {
  const l = limiteDeDesplazamiento(zoom, mitadX, mitadZ);
  return { x: Math.min(l.x, Math.max(-l.x, Number.isFinite(ox) ? ox : 0)), z: Math.min(l.z, Math.max(-l.z, Number.isFinite(oz) ? oz : 0)) };
}

// ---------------------------------------------------------------
// Gestos: máquina de dedos. Devuelve «eventos» que la escena aplica a la cámara
//   { tipo: 'arrastre', dx, dy }                   mover el mapa (píxeles desde el último evento)
//   { tipo: 'pellizco', factor, cx, cy, dx, dy }   acercar (factor > 1) o alejar, con centro y movimiento del centro
//   { tipo: 'toque', x, y }                        pulsar y soltar casi en el mismo sitio y sin tardar
// ---------------------------------------------------------------
export function crearGestos({ umbral = UMBRAL_ARRASTRE, tiempoToque = TIEMPO_TOQUE } = {}) {
  const dedos = new Map();   // id -> { x, y, x0, y0, t0, maxDist }
  let anulado = false;       // algo (arrastre o segundo dedo) ya ha convertido este gesto en otra cosa que un toque
  let arrastrando = false;
  let ultimoPellizco = null; // { dist, cx, cy }

  const centro = () => {
    const l = [...dedos.values()];
    return { cx: l.reduce((a, d) => a + d.x, 0) / l.length, cy: l.reduce((a, d) => a + d.y, 0) / l.length };
  };
  const distancia = () => { const [a, b] = [...dedos.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };

  return {
    // Un dedo (o botón) toca la pantalla.
    abajo(id, x, y, t) {
      if (dedos.size === 0) { anulado = false; arrastrando = false; }
      dedos.set(id, { x, y, x0: x, y0: y, t0: t, maxDist: 0 });
      if (dedos.size >= 2) { anulado = true; ultimoPellizco = { dist: distancia(), ...centro() }; }
      return [];
    },
    mover(id, x, y) {
      const d = dedos.get(id);
      if (!d) return [];
      const dx = x - d.x, dy = y - d.y;
      d.x = x; d.y = y;
      d.maxDist = Math.max(d.maxDist, Math.hypot(x - d.x0, y - d.y0));
      if (dedos.size >= 2) {
        const dist = distancia(), c = centro();
        const previo = ultimoPellizco ?? { dist, ...c };
        ultimoPellizco = { dist, ...c };
        const factor = previo.dist > 1 ? dist / previo.dist : 1;
        return [{ tipo: 'pellizco', factor, cx: c.cx, cy: c.cy, dx: c.cx - previo.cx, dy: c.cy - previo.cy }];
      }
      if (!arrastrando && d.maxDist <= umbral) return []; // todavía puede ser un toque
      if (!arrastrando && anulado) { arrastrando = true; return []; } // tras un pellizco, el dedo que queda no arrastra de golpe
      if (!arrastrando) { arrastrando = true; anulado = true; return [{ tipo: 'arrastre', dx: x - d.x0, dy: y - d.y0 }]; } // el primer arrastre recupera lo que se movió hasta pasar el umbral
      return [{ tipo: 'arrastre', dx, dy }];
    },
    arriba(id, x, y, t) {
      const d = dedos.get(id);
      dedos.delete(id);
      if (dedos.size === 1) ultimoPellizco = null;
      if (!d) return [];
      const esToque = !anulado && dedos.size === 0 && d.maxDist <= umbral && Math.hypot(x - d.x0, y - d.y0) <= umbral && t - d.t0 <= tiempoToque;
      if (dedos.size === 0) { ultimoPellizco = null; arrastrando = false; }
      return esToque ? [{ tipo: 'toque', x, y }] : [];
    },
    // El sistema cancela el gesto (llamada, cambio de pestaña…): se olvida todo sin tocar nada.
    cancelar() { dedos.clear(); anulado = true; arrastrando = false; ultimoPellizco = null; },
    get dedos() { return dedos.size; },
    tiene(id) { return dedos.has(id); }, // ¿sigue este dedo apuntado? (para detectar dedos que se perdieron sin avisar)
  };
}

// Zoom que resulta de un giro de la rueda del ratón (deltaY > 0 aleja).
export const factorDeRueda = (deltaY) => Math.exp(-Math.max(-400, Math.min(400, deltaY)) * 0.0015);

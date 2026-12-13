// Iconos de los objetos del inventario (vendas, vino, pulque, piedra de afilar, amuleto, escudo de mimbre, botas y sandalias),
// dibujados con código como SVG sencillo: no hay imágenes nuevas ni se piden a ningún servicio.
// Para quién: las tarjetas, la ficha y el menú de objetos (hud.js). Módulo: vista (sin DOM: devuelve texto HTML).
// Cada icono cabe en un cuadrado de 24 × 24 con contorno oscuro para leerse sobre los paneles de piedra.

const CONTORNO = '#2a1d10';

// Formas de cada objeto (dentro de un viewBox 0 0 24 24).
const FORMAS = {
  // Rollo de venda: cilindro blanco con dos franjas y la punta suelta.
  vendas: `<rect x="3" y="7" width="15" height="11" rx="4" fill="#f1e8d2"/><path d="M7 7v11M11 7v11M15 7v11" stroke="#c9b98f" stroke-width="1.2"/><path d="M17 12h5v4h-4" fill="#f1e8d2"/><path d="M10 11.5h2M11 10.5v2" stroke="#b3342d" stroke-width="1.6"/>`,
  // Jarra de vino: ánfora romana.
  vino: `<path d="M9 3h6v3l3 3v9a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V9l3-3z" fill="#8a2f3c"/><rect x="9" y="3" width="6" height="3" fill="#caa66a"/><path d="M8 12h8" stroke="#d9d0b8" stroke-width="1.4"/>`,
  // Pulque: vasija de barro ancha.
  pulque: `<path d="M8 4h8v3c3 1 4 4 4 8a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5c0-4 1-7 4-8V4z" fill="#d7b46a"/><path d="M8 4h8" stroke="#8c6a2c" stroke-width="2"/><path d="M5 14h14" stroke="#9c6b2f" stroke-width="1.4"/>`,
  // Piedra de afilar: bloque gris inclinado con chispas.
  piedra: `<path d="M3 15l12-9 6 5-12 9z" fill="#8f9399"/><path d="M3 15l12-9 2 1.6-12 9z" fill="#b4b8be"/><path d="M19 3l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" fill="#ffd23f"/>`,
  // Amuleto: colgante con gema sobre un cordón.
  amuleto: `<path d="M6 3c0 6 4 7 6 8 2-1 6-2 6-8" fill="none" stroke="#caa66a" stroke-width="1.6"/><circle cx="12" cy="15" r="6" fill="#d8b44c"/><path d="M12 10l4 5-4 5-4-5z" fill="#2fa8c9"/><path d="M12 10l2 5-2 5" fill="#7fd6ea"/>`,
  // Escudo de mimbre: redondo, con trama.
  escudo: `<circle cx="12" cy="12" r="9" fill="#c8a45c"/><path d="M5 9h14M4 12h16M5 15h14M9 4v16M12 3v18M15 4v16" stroke="#8a6a30" stroke-width="1"/><circle cx="12" cy="12" r="2.4" fill="#7a5a28"/>`,
  // Iconos de los botones del menú: bolsa (Objeto) y flechas cruzadas (Intercambiar).
  bolsa: `<path d="M8 5c1-2 7-2 8 0l2 3c3 3 3 11-1 13H7c-4-2-4-10-1-13z" fill="#b58a4a"/><path d="M8 6h8" stroke="#6b4a1f" stroke-width="1.6"/><path d="M12 12v5M9.5 14.5h5" stroke="#f1e8d2" stroke-width="1.6"/>`,
  intercambio: `<path d="M3 8h14M13 4l4 4-4 4" fill="none" stroke="#f1e8d2" stroke-width="2.4"/><path d="M21 16H7M11 12l-4 4 4 4" fill="none" stroke="#ffd23f" stroke-width="2.4"/>`,
  // Botas de marcha: caña alta y suela.
  botas: `<path d="M8 3h6v9l6 3v4H6V3z" fill="#7a4e2a"/><path d="M6 17h14v3H6z" fill="#3b2614"/><path d="M8 6h6" stroke="#c89a5c" stroke-width="1.4"/>`,
  // Sandalias de mensajero: suela con correas.
  sandalias: `<path d="M3 17h18v3H3z" fill="#5b3a1c"/><path d="M5 17l4-9h6l4 9" fill="none" stroke="#c89a5c" stroke-width="2"/><path d="M9 12h6" stroke="#c89a5c" stroke-width="1.6"/><path d="M12 8v-4" stroke="#c89a5c" stroke-width="1.6"/>`,
};

// El icono del objeto como texto SVG (listo para meterlo en HTML). `lado` en píxeles.
export function iconoObjeto(id, lado = 26) {
  const forma = FORMAS[id];
  if (!forma) return '';
  return `<svg class="icono-objeto" viewBox="0 0 24 24" width="${lado}" height="${lado}" aria-hidden="true" focusable="false"><g stroke="${CONTORNO}" stroke-width="0.9" stroke-linejoin="round" stroke-linecap="round">${forma}</g></svg>`;
}

// Los ids que tienen dibujo (una prueba comprueba que cubren todos los objetos de datos.js).
export const IDS_CON_ICONO = Object.keys(FORMAS);

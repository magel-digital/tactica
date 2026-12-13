// Arte provisional de Conquista, dibujado por código (nada de imágenes externas): edificios por edad y por bando, aldeano, caza,
// bayas, andamio e iconos de recursos. Para quién: el dibujo del mapa y la barra de recursos de Conquista. Módulo: Conquista (pantalla).
// Cada dibujo es una cuadrícula pequeña de «píxeles» (24×24 o 16×16) que luego se amplía sin suavizar, para que tenga el mismo aire de
// píxel que las figuras del tablero. Los guerreros NO se dibujan aquí: reutilizan las figuras de assets/figuras/ (ver arte.js).

const cache = new Map();

// Crea un lienzo de w×h píxeles y le pasa un pincel `r(color, x, y, ancho, alto)`.
function lienzo(w, h, dibujo) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  dibujo((color, x, y, a = 1, b = 1) => { ctx.fillStyle = color; ctx.fillRect(x, y, a, b); }, ctx);
  return c;
}
const unico = (clave, fabricar) => { if (!cache.has(clave)) cache.set(clave, fabricar()); return cache.get(clave); };

export const COLOR_BANDO = { romanos: { base: '#d8393f', oscuro: '#8f1f28', claro: '#f2777a' }, mexicas: { base: '#25bfb2', oscuro: '#0e7d75', claro: '#7fe6dc' } };
const PAJA = '#d9b25a', PAJA_O = '#a8803a', MADERA = '#7a4a24', MADERA_O = '#4f2f16', ADOBE = '#d9b08a', ADOBE_O = '#a37652', PIEDRA = '#9a9aa6', PIEDRA_O = '#666673', PIEDRA_C = '#c4c4cf', SOMBRA = 'rgba(0,0,0,0.28)';

// Una sombra ovalada bajo el edificio.
const sombra = (r, w = 22) => { r(SOMBRA, 24 / 2 - w / 2, 21, w, 2); };

// ---------------------------------------------------------------
// Edificios: 24×24, edad 1 (paja y madera) o 2 (adobe y piedra), con el color del bando en banderas y tejados
// ---------------------------------------------------------------
function dibujarEdificio(tipo, edad, bando) {
  const col = COLOR_BANDO[bando] ?? { base: '#aaa', oscuro: '#666', claro: '#ddd' };
  return lienzo(24, 24, (r) => {
    sombra(r);
    if (tipo === 'poblado') {
      if (edad === 1) { // gran choza de paja con tótem
        r(MADERA_O, 4, 19, 16, 2); r(PAJA_O, 3, 10, 18, 9); r(PAJA, 4, 9, 16, 8); r(PAJA, 6, 6, 12, 3); r(PAJA, 9, 3, 6, 3); r(PAJA_O, 11, 1, 2, 2);
        r(MADERA_O, 10, 13, 4, 6); r('#1b0d05', 11, 14, 2, 5); r(col.base, 18, 4, 3, 5); r(MADERA, 17, 3, 1, 12);
      } else { // casa grande de adobe con tejado de color
        r(ADOBE_O, 2, 20, 20, 2); r(ADOBE, 3, 10, 18, 10); r(ADOBE_O, 3, 17, 18, 1); r(col.oscuro, 1, 8, 22, 3); r(col.base, 2, 5, 20, 3); r(col.claro, 5, 2, 14, 3);
        r(MADERA_O, 10, 13, 4, 7); r('#1b0d05', 11, 14, 2, 6); r('#1b0d05', 5, 13, 2, 3); r('#1b0d05', 17, 13, 2, 3); r(PIEDRA_C, 11, 0, 2, 3); r(col.base, 13, 0, 4, 2);
      }
    } else if (tipo === 'casa') {
      if (edad === 1) { r(PAJA_O, 5, 19, 14, 2); r(PAJA_O, 5, 12, 14, 7); r(PAJA, 6, 11, 12, 6); r(PAJA, 8, 7, 8, 4); r(PAJA, 10, 4, 4, 3); r(MADERA_O, 10, 14, 4, 5); }
      else { r(ADOBE_O, 4, 19, 16, 2); r(ADOBE, 5, 12, 14, 7); r(col.oscuro, 3, 10, 18, 3); r(col.base, 4, 7, 16, 3); r(col.claro, 7, 4, 10, 3); r('#1b0d05', 10, 14, 4, 5); r('#1b0d05', 6, 14, 2, 2); }
    } else if (tipo === 'granja') {
      r('#6b4a28', 2, 11, 20, 10); r('#8a6236', 3, 12, 18, 8);
      for (let i = 0; i < 4; i += 1) { r(edad === 1 ? '#9bbf3d' : '#e0c437', 4, 13 + i * 2, 16, 1); r('#3d7a22', 4, 14 + i * 2, 16, 1); }
      r(MADERA, 1, 10, 22, 1); r(MADERA, 1, 21, 22, 1); r(MADERA, 1, 10, 1, 12); r(MADERA, 22, 10, 1, 12);
      r(col.base, 18, 5, 2, 6); r(MADERA_O, 17, 4, 1, 8);
    } else if (tipo === 'cuartel') {
      if (edad === 1) { r(MADERA_O, 2, 19, 20, 2); r(MADERA, 2, 11, 20, 8); r(PAJA, 1, 8, 22, 4); r(PAJA_O, 1, 11, 22, 1); r('#1b0d05', 9, 13, 6, 6); r(col.base, 3, 3, 3, 6); r(MADERA_O, 2, 2, 1, 10); }
      else { r(PIEDRA_O, 1, 20, 22, 2); r(PIEDRA, 2, 10, 20, 10); r(PIEDRA_C, 2, 10, 20, 1); r(col.oscuro, 1, 7, 22, 3); r(col.base, 2, 4, 20, 3); r('#1b0d05', 9, 13, 6, 7); r(col.base, 3, 0, 4, 5); r(MADERA_O, 2, 0, 1, 10); r(PIEDRA_C, 15, 12, 5, 1); r(PIEDRA_C, 4, 13, 3, 1); }
    } else if (tipo === 'empalizada') {
      for (let i = 0; i < 6; i += 1) { const x = 2 + i * 3.4 | 0; r(edad === 1 ? MADERA : PIEDRA_O, x, 8, 3, 13); r(edad === 1 ? MADERA_O : PIEDRA, x + 1, 8, 1, 13); r(edad === 1 ? MADERA : PIEDRA_C, x, 6, 2, 3); r(edad === 1 ? MADERA : PIEDRA_C, x, 5, 1, 2); }
      r(MADERA_O, 1, 12, 22, 2); r(MADERA_O, 1, 17, 22, 2);
    } else if (tipo === 'torre') {
      r(PIEDRA_O, 6, 20, 12, 2); r(edad === 1 ? MADERA : PIEDRA, 8, 9, 8, 11); r(PIEDRA_C, 8, 9, 8, 1); r(edad === 1 ? MADERA_O : PIEDRA_O, 8, 14, 8, 1);
      r(PIEDRA_O, 5, 6, 14, 3); r(PIEDRA, 5, 4, 3, 3); r(PIEDRA, 10, 4, 4, 3); r(PIEDRA, 16, 4, 3, 3); r('#1b0d05', 11, 12, 2, 3); r(col.base, 11, 0, 5, 3); r(MADERA_O, 10, 0, 1, 6);
    } else if (tipo === 'vigia') {
      r(PIEDRA_O, 5, 20, 14, 2); r(PIEDRA, 7, 8, 10, 12); r(PIEDRA_C, 7, 8, 10, 1); r(PIEDRA_O, 7, 13, 10, 1); r(PIEDRA_O, 4, 5, 16, 3); r(PIEDRA, 4, 3, 4, 3); r(PIEDRA, 10, 3, 4, 3); r(PIEDRA, 16, 3, 4, 3); r('#1b0d05', 11, 11, 2, 4); r('#e8d9a0', 11, 0, 2, 3);
    }
  });
}
export const spriteEdificio = (tipo, edad, bando) => unico(`e-${tipo}-${edad}-${bando}`, () => dibujarEdificio(tipo, edad, bando));

// Andamio: se dibuja encima del edificio en obra (palos cruzados).
export const spriteAndamio = () => unico('andamio', () => lienzo(24, 24, (r) => {
  r(SOMBRA, 3, 21, 18, 2);
  for (const x of [3, 11, 20]) r(MADERA, x, 6, 1, 16);
  for (const y of [8, 13, 18]) r(MADERA_O, 2, y, 20, 1);
  for (let i = 0; i < 6; i += 1) { r(MADERA, 3 + i * 2, 18 - i * 2, 2, 1); r(MADERA, 21 - i * 2, 18 - i * 2, 2, 1); }
}));

// ---------------------------------------------------------------
// Aldeano (16×16 con el color de su bando) y reservas de comida
// ---------------------------------------------------------------
export const spriteAldeano = (bando) => unico(`ald-${bando}`, () => {
  const col = COLOR_BANDO[bando];
  return lienzo(16, 16, (r) => {
    r(SOMBRA, 3, 14, 10, 2);
    r('#3a2a1e', 5, 13, 2, 2); r('#3a2a1e', 9, 13, 2, 2); // pies
    r(col.oscuro, 5, 8, 6, 5); r(col.base, 4, 6, 8, 6); r(col.claro, 4, 6, 8, 1); // túnica
    r('#e2b087', 5, 2, 6, 5); r('#5a3a1e', 5, 1, 6, 2); r('#5a3a1e', 4, 2, 1, 2); // cabeza y pelo
    r('#2a1a10', 6, 4, 1, 1); r('#2a1a10', 9, 4, 1, 1);
    r('#e2b087', 3, 8, 1, 3); r('#e2b087', 12, 8, 1, 3); // brazos
    r(MADERA, 13, 5, 1, 9); r(PIEDRA_C, 12, 4, 3, 2); // herramienta (azada)
  });
});

export const spriteBayas = () => unico('bayas', () => lienzo(24, 24, (r) => {
  r(SOMBRA, 4, 20, 16, 2);
  r('#2f6b2a', 3, 12, 18, 8); r('#3d8a34', 5, 9, 14, 8); r('#4ea443', 8, 7, 8, 4);
  for (const [x, y] of [[6, 12], [11, 10], [15, 13], [9, 16], [17, 16], [13, 8], [5, 17]]) { r('#c8203c', x, y, 2, 2); r('#ff6a7c', x, y, 1, 1); }
}));
export const spriteCaza = () => unico('caza', () => lienzo(24, 24, (r) => {
  r(SOMBRA, 4, 20, 16, 2);
  r('#8a5a2e', 6, 11, 11, 6); r('#a87038', 6, 11, 11, 2); r('#f0e0c0', 7, 15, 9, 1); // cuerpo
  r('#8a5a2e', 5, 17, 2, 4); r('#8a5a2e', 8, 17, 2, 4); r('#8a5a2e', 13, 17, 2, 4); r('#8a5a2e', 16, 17, 2, 4); // patas
  r('#8a5a2e', 16, 7, 3, 6); r('#a87038', 17, 5, 4, 3); r('#2a1a10', 19, 6, 1, 1); // cuello y cabeza
  r('#f0e0c0', 17, 1, 1, 4); r('#f0e0c0', 19, 0, 1, 5); r('#f0e0c0', 16, 2, 1, 2); r('#f0e0c0', 20, 2, 1, 2); // cuernos
}));

// ---------------------------------------------------------------
// Iconos de recursos (para la barra y los avisos): 12×12
// ---------------------------------------------------------------
export const iconoRecurso = (tipo) => unico(`ico-${tipo}`, () => lienzo(12, 12, (r) => {
  if (tipo === 'comida') { r('#7a3d1e', 2, 3, 8, 6); r('#c46a35', 1, 2, 9, 6); r('#e89a58', 2, 2, 5, 3); r('#f5d9a8', 8, 2, 3, 3); r('#f5d9a8', 9, 1, 2, 2); r('#f5d9a8', 9, 5, 2, 2); r('#f5d9a8', 10, 3, 1, 3); }
  else if (tipo === 'madera') { r('#4f2f16', 1, 3, 10, 7); r('#a8743a', 1, 3, 10, 2); r('#7a4a24', 1, 6, 10, 2); r('#d9a860', 0, 4, 2, 5); r('#e8c288', 1, 5, 1, 3); r('#a8743a', 2, 9, 8, 1); }
  else if (tipo === 'piedra') { r('#666673', 1, 5, 10, 5); r('#9a9aa6', 2, 3, 7, 5); r('#c4c4cf', 3, 3, 4, 2); r('#4a4a56', 1, 9, 10, 1); }
  else if (tipo === 'poblacion') { r('#f2e2c4', 4, 1, 4, 4); r('#d8393f', 2, 5, 8, 5); r('#f2e2c4', 1, 5, 1, 3); r('#f2e2c4', 10, 5, 1, 3); r('#3a2a1e', 3, 10, 2, 1); r('#3a2a1e', 7, 10, 2, 1); }
}));

// Dibuja un sprite pixelado (sin suavizar) en un contexto.
export function pintarSprite(ctx, sprite, x, y, w, h, alfa = 1) {
  const previo = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  if (alfa !== 1) ctx.globalAlpha = alfa;
  ctx.drawImage(sprite, x, y, w, h);
  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = previo;
}

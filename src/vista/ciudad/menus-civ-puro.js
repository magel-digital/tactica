// Menús del juego con el estilo de cada civilización (cuenta pura, sin DOM). Para quién: quien juega (móvil) y `tests/ciudad-menus-civ.test.js`.
// Qué da: qué tema recibe cada civilización, qué piezas de arte (`arte-comic/interfaz/<civ>/…`, medidas en `medidas.json`) usa `menus-civ.css`,
// qué emblema lleva el culto elegido y cómo se muestran los costes con icono. No cambia reglas ni textos de reglas: solo la presentación.

export const CIVS_MENUS = ['mexica', 'japon', 'nordicos', 'roma'];
// Las piezas recortadas que usa menus-civ.css (todas existen en cada carpeta de civilización).
export const PIEZAS_MENUS = ['boton-normal', 'boton-pulsado', 'boton-desactivado', 'boton-largo', 'redondo-ajustes', 'emblema-saber', 'emblema-misterio', 'emblema-pacto'];

// Tema de menús de una civilización: `null` si no hay (entonces se ve el aspecto base). Se aplica con data-civ en la raíz (lo pone interfaz.js).
export function temaMenus(civ) {
  if (!CIVS_MENUS.includes(civ)) return null;
  return { civ, clase: `menus-civ--${civ}`, piezas: PIEZAS_MENUS.map((p) => rutaPieza(civ, p)) };
}
export const rutaPieza = (civ, pieza) => `arte-comic/interfaz/${civ}/${pieza}.webp`;
export const claveMedida = (civ, pieza) => `${civ}/${pieza}`;

// Culto de la civilización ('mexica-saber', 'roma-pacto'…) -> vía ('saber' | 'misterio' | 'pacto') para el emblema; '' si no hay culto o no se conoce.
export function viaDeCulto(culto) {
  const v = String(culto ?? '').split('-')[1];
  return ['saber', 'misterio', 'pacto'].includes(v) ? v : '';
}
export const emblemaDeCulto = (civ, culto) => (CIVS_MENUS.includes(civ) && viaDeCulto(culto) ? rutaPieza(civ, `emblema-${viaDeCulto(culto)}`) : null);

// Recursos con icono propio en `arte-comic/icono-<nombre>.webp`.
export const RECURSOS_CON_ICONO = ['comida', 'madera', 'piedra', 'obsidiana', 'cobre', 'oro'];
// «75 comida, 10 madera · 27 s» -> cada «N recurso» pasa a un chip con icono: <span class="ci-cs" data-r="comida"><img …>75<span class="ci-cs__n"> comida</span></span>.
// El nombre se queda en el texto (la lectura de pantalla no cambia) y menus-civ.css lo oculta a la vista. `ruta` da la dirección del icono.
export function costeConIconos(html, ruta = (r) => `arte-comic/icono-${r}.webp`) {
  const re = new RegExp(`(\\d+) (${RECURSOS_CON_ICONO.join('|')})(?![\\p{L}]),?`, 'gu');
  return String(html ?? '').replace(re, (_t, n, r) => `<span class="ci-cs" data-r="${r}"><img class="ci-cs__i" alt="" width="14" height="14" src="${ruta(r)}" draggable="false">${n}<span class="ci-cs__n"> ${r}</span></span>`);
}

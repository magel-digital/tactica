// Pantalla «Árbol de la civilización»: pinta lo que devuelve `arbolDe` (reglas, sin pantalla) en una ventana de solo lectura.
// Para quién: quien cambie cómo se ve el árbol. Módulo: Conquista · ciudad mexica (pantalla). No toca la partida.
import { arbolDe, figuraDe } from '../../conquista/ciudad/index.js';
import { recortarDescripcion } from './pulido-puro.js';
import { DIBUJOS, clavesConRespaldo, urlFiguraCiudad } from './catalogo-dibujos.js';

const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const MARCA = { hecho: '✓', disponible: '', bloqueado: '🔒' };
const GRUPOS = [['edificios', 'Edificios'], ['tropas', 'Tropas'], ['mejoras', 'Mejoras']];

// Dibujo pequeño del elemento si el catálogo lo da; si no, cadena vacía.
export function dibujoDe(el, civ) {
  const d = el.dibujo;
  if (!d) return '';
  let src = null;
  if (d.tipo === 'edificio') {
    for (const k of clavesConRespaldo({ tipo: d.id, edad: d.edad, civ })) { if (DIBUJOS[k]?.imagen) { src = DIBUJOS[k].imagen; break; } }
  } else {
    const f = figuraDe(civ, d.id, 1);
    if (f) src = urlFiguraCiudad(f[0], f[1]);
  }
  return src ? `<img class="ci-arbol__ico" alt="" loading="lazy" src="${esc(src)}" draggable="false">` : '';
}

function elementoHtml(el, civ) {
  const marca = MARCA[el.estado], rec = recortarDescripcion(el.que);
  return `<li class="ci-arbol__el ci-arbol__el--${el.estado}${rec.recortado ? ' ci-arbol__el--larga' : ''}"${rec.recortado ? ' aria-expanded="false"' : ''}>${dibujoDe(el, civ)}<div class="ci-arbol__txt">`
    + `<div class="ci-arbol__nom"><b>${esc(el.nombre)}</b>${marca ? ` <span class="ci-arbol__marca" aria-label="${el.estado === 'hecho' ? 'hecho' : 'bloqueado'}">${marca}</span>` : ''}<span class="ci-arbol__coste">${esc(el.coste)}</span></div>`
    + `${el.que ? (rec.recortado ? `<div class="ci-arbol__que"><span class="ci-arbol__corto">${esc(rec.corto)} <u class="ci-arbol__ver">ver más</u></span><span class="ci-arbol__todo">${esc(el.que)} <u class="ci-arbol__ver">ver menos</u></span></div>` : `<div class="ci-arbol__que">${esc(el.que)}</div>`) : ''}`
    + `${el.motivo ? `<div class="ci-arbol__motivo">${esc(el.motivo)}</div>` : ''}</div></li>`;
}

// HTML del árbol de `bando` en `estado`. La ventana que lo muestra pone el botón de cerrar y el desplazamiento a la edad actual (`alturaActual`).
export function arbolHtml(estado, bando) {
  const a = arbolDe(estado, bando);
  const bloques = a.edades.map((e) => {
    const grupos = GRUPOS.filter(([k]) => e[k].length).map(([k, t]) => `<h4 class="ci-arbol__grupo">${t}</h4><ul class="ci-arbol__lista">${e[k].map((x) => elementoHtml(x, a.civ)).join('')}</ul>`).join('');
    const dioses = e.dioses.length ? `<h4 class="ci-arbol__grupo">Elige un dios</h4><ul class="ci-arbol__lista">${e.dioses.map((d) => `<li class="ci-arbol__el ci-arbol__el--dios${d.elegido ? ' ci-arbol__el--hecho' : ''}"><div class="ci-arbol__txt"><div class="ci-arbol__nom"><b>${esc(d.nombre)}</b>${d.elegido ? ' <span class="ci-arbol__marca">✓</span>' : ''}</div><div class="ci-arbol__que">${esc(d.texto)}</div></div></li>`).join('')}</ul><p class="ci-arbol__nota">Solo puedes quedarte con uno de los dos.</p>` : '';
    return `<section class="ci-arbol__edad${e.actual ? ' ci-arbol__edad--actual' : ''}" data-edad="${e.edad}"><h3>${e.edad}.ª · ${esc(e.nombre)}${e.actual ? ' <small>(tu edad)</small>' : ''}</h3>${grupos}${dioses}</section>`;
  }).join('');
  return `<div class="ci-arbol"><h2>Árbol de la civilización</h2><p class="ci-arbol__intro">${esc(a.nombreCiv)}: todo lo que existe, edad por edad. ✓ lo tienes · 🔒 todavía no.</p><div class="ci-arbol__cuerpo">${bloques}</div></div>`;
}

// Tras abrir la ventana: desplaza el cuerpo hasta la edad actual.
export function irAEdadActual(raiz) {
  const act = raiz.querySelector('.ci-arbol__edad--actual');
  const caja = raiz.querySelector('.ci-modal__caja');
  if (act && caja) caja.scrollTop = Math.max(0, act.offsetTop - 70);
}

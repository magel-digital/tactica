// El «traje» de cada civilización (fase 18): cambia los nombres que ve el jugador (edades, edificios, unidades, avances, mineral) sin tocar ninguna regla ni identificador interno.
// Para quién: quien añada una civilización. Módulo: Conquista · ciudad mexica (reglas, solo textos).
// Cómo funciona: al cargar este módulo se guardan los nombres mexicas que traen EDIFICIOS, UNIDADES, MEJORAS y EDADES; `vestir(civ)` los repone y escribe encima los de CIVILIZACIONES[civ].nombres.
// La partida lleva `estado.civs = { turquesa, granate }`; el traje que se ve es el del jugador humano (`vestir` se llama al crear o cargar una partida y al abrirla en pantalla).
import { CIVILIZACIONES, EDIFICIOS, UNIDADES, MEJORAS, EDADES, NOMBRE_RECURSO, ETIQUETA_FUENTE, VOCAB } from './datos.js';

const copia = (o, campos) => Object.fromEntries(campos.filter((c) => o[c] !== undefined).map((c) => [c, Array.isArray(o[c]) ? [...o[c]] : o[c]]));
const CAMPOS_EDIFICIO = ['nombre', 'etiqueta', 'cuenta', 'cuentaVivo'];
// Nombres de la civilización mexica tal como están en los datos (se guardan una sola vez, antes de que nadie vista otra).
const MEXICA = {
  edades: [...EDADES],
  recursos: { mineral: NOMBRE_RECURSO.mineral },
  vocab: { ...VOCAB },
  fuentes: { milpa: ETIQUETA_FUENTE.milpa, silvestre: ETIQUETA_FUENTE.silvestre, yacimiento: ETIQUETA_FUENTE.yacimiento },
  edificios: Object.fromEntries(Object.entries(EDIFICIOS).filter(([, d]) => !d.culto).map(([t, d]) => [t, copia(d, CAMPOS_EDIFICIO)])), // las piezas de un culto llevan su propio nombre: no se visten por civilización
  unidades: Object.fromEntries(Object.entries(UNIDADES).filter(([, d]) => !d.culto).map(([t, d]) => [t, d.nombre])),
  mejoras: Object.fromEntries(Object.entries(MEJORAS).map(([t, d]) => [t, d.nombre])),
};
// Textos largos (papel de cada unidad, arma, frase de cada edificio, texto de cada mejora): se guardan tal cual y, en otra civilización, se pasan por su lista `reemplazos` (palabra mexica → palabra suya).
const TEXTOS = {
  unidades: Object.fromEntries(Object.entries(UNIDADES).filter(([, d]) => !d.culto).map(([t, d]) => [t, { papel: d.papel ? { ...d.papel } : null, arma: d.arma?.nombre ?? null }])),
  mejoras: Object.fromEntries(Object.entries(MEJORAS).map(([t, d]) => [t, d.texto])),
};
const pasar = (txt, reemplazos) => (typeof txt === 'string' && reemplazos ? reemplazos.reduce((s, [a, b]) => s.replace(a, b), txt) : txt);
CIVILIZACIONES.mexica.nombres = MEXICA;
// Las mejoras de un culto (`culto: true`, p. ej. las de los mexicas) solo las compra quien tiene ese culto: las demás civilizaciones no las ven nunca, pero sus tablas deben tener una entrada (nombre distinto por civilización).
for (const [id, d] of Object.entries(MEJORAS)) if (d.culto) for (const [civ, c] of Object.entries(CIVILIZACIONES)) if (civ !== 'mexica' && c.nombres) { c.nombres.mejoras ??= {}; c.nombres.mejoras[id] ??= `Mejora de culto ajeno (${civ})`; }

let puesta = 'mexica';
export const trajeActual = () => puesta;

// Pone los nombres de `civ` (si no existe, la mexica).
export function vestir(civ) {
  const c = CIVILIZACIONES[civ] ? civ : 'mexica';
  const n = CIVILIZACIONES[c].nombres;
  const base = MEXICA;
  EDADES.splice(0, EDADES.length, ...(n.edades ?? base.edades));
  NOMBRE_RECURSO.mineral = n.recursos?.mineral ?? base.recursos.mineral;
  Object.assign(VOCAB, base.vocab, c === 'mexica' ? {} : n.vocab);
  for (const k of Object.keys(base.fuentes)) ETIQUETA_FUENTE[k] = n.fuentes?.[k] ?? base.fuentes[k];
  for (const [t, d] of Object.entries(EDIFICIOS)) {
    if (d.culto) continue;
    const o = base.edificios[t], j = c === 'mexica' ? {} : (n.edificios[t] ?? {});
    for (const campo of CAMPOS_EDIFICIO) { if (o[campo] === undefined && j[campo] === undefined) continue; d[campo] = j[campo] !== undefined ? (Array.isArray(j[campo]) ? [...j[campo]] : j[campo]) : (Array.isArray(o[campo]) ? [...o[campo]] : o[campo]); }
    if (o.cuenta !== undefined && j.cuenta === undefined) d.cuenta = o.cuenta;
    if (c !== 'mexica') for (const k of ['cuenta', 'cuentaVivo']) if (j[k] === undefined && typeof d[k] === 'string') d[k] = pasar(d[k], n.reemplazos);
  }
  for (const [t, d] of Object.entries(UNIDADES)) { // papel y arma: se reponen y, si no es la mexica, se pasan por los reemplazos
    if (d.culto) continue;
    const o = TEXTOS.unidades[t], r = c === 'mexica' ? null : n.reemplazos;
    if (o.papel) for (const k of Object.keys(o.papel)) d.papel[k] = pasar(o.papel[k], r);
    if (o.arma) d.arma.nombre = (c !== 'mexica' && n.armas?.[t]) || pasar(o.arma, r);
  }
  for (const [t, d] of Object.entries(MEJORAS)) d.texto = pasar(TEXTOS.mejoras[t], c === 'mexica' ? null : n.reemplazos);
  for (const [t, d] of Object.entries(UNIDADES)) if (!d.culto) d.nombre = (c !== 'mexica' && n.unidades[t]) || base.unidades[t];
  for (const [t, d] of Object.entries(MEJORAS)) d.nombre = (c !== 'mexica' && n.mejoras[t]) || base.mejoras[t];
  puesta = c;
  return c;
}

// Figura de una unidad: [tipo, rango] de assets/figuras. Los obreros mexicas se dibujan en código/por recorte aparte (null); el campesino japonés alterna hombre y mujer según el número de la unidad (impar, hombre).
export function figuraDe(civ, tipo, id = 0) {
  const f = CIVILIZACIONES[civ]?.figuras?.[tipo];
  if (!f) return UNIDADES[tipo]?.figura ?? null;
  if (tipo === 'aldeano') return [f[(parseInt(String(id).replace(/\D/g, ''), 10) || 0) % 2 ? 0 : 1], 1];
  return f;
}

// La transformación de la civilización (doc. `docs/TRANSFORMACION.md`): al acabar el ritual del culto (`convertido = true`) todo el pueblo pasa a la versión del culto elegido.
// - Los soldados corrientes que ya existen cambian de tipo a su versión del culto (mismo `id`, misma casilla y tareas razonables, misma proporción de vida).
// - Lo que se entrene después, en los edificios de siempre, sale ya transformado (`tipoTransformado`, lo usa economia.js al salir del entrenamiento).
// - Los obreros siguen siendo `aldeano` y los edificios siguen siendo los mismos; lo que cambia es su forma: `estado.jugadores[bando].forma` (id del culto) la lee la pantalla para dibujarlos y nombrarlos.
// Héroes, gigantes, sacerdotes y ninja no se transforman. La tabla está en `CULTOS[id].transforma` (cultos-transforma.js). Reglas puras, sin pantalla.
import { CULTOS, UNIDADES, EDIFICIOS, idCulto } from './datos.js';
import { unidadesDe, bonoDe } from './estado.js';
import { ROL_DE_BASE } from './cultos-transforma.js';
import { asegurarYacimientosCulto } from './yacimientos-mapa.js';

// El id del culto cuya forma tiene ya la civilización de ese bando, o null si aún es la común.
export const formaDe = (estado, bando) => estado.jugadores[bando]?.forma ?? null;
const tablaDe = (estado, bando) => { const f = formaDe(estado, bando); return f ? CULTOS[f]?.transforma ?? null : null; };

// Con qué tipo de unidad se sustituye `tipo` en esa civilización (el mismo si no se transforma).
export function tipoTransformado(estado, bando, tipo) {
  const clave = tablaDe(estado, bando)?.soldados?.[tipo];
  return clave ? `${idCulto(formaDe(estado, bando))}_${clave}` : tipo;
}
// { nombre, arte } del obrero transformado, o null si la civilización aún es la común.
export const aldeanoTransformado = (estado, bando) => tablaDe(estado, bando)?.aldeano ?? null;
// Nombre que se ve de una unidad (`tipo` de UNIDADES) o de un edificio (`tipo` de EDIFICIOS) en esa civilización.
export function nombreTransformado(estado, bando, tipo) {
  const t = tablaDe(estado, bando);
  if (UNIDADES[tipo]) {
    if (UNIDADES[tipo].esAldeano) return t?.aldeano?.nombre ?? UNIDADES[tipo].nombre;
    return UNIDADES[tipoTransformado(estado, bando, tipo)].nombre;
  }
  return t?.edificios?.[tipo]?.nombre ?? EDIFICIOS[tipo]?.etiqueta ?? tipo;
}
// { nombre, arte } del edificio de ese tipo en la civilización transformada, o null (aún es la común o ese tipo no tiene versión). `arte` es relativo a `arte-comic/` (transformado/<culto>/<tipo>.webp).
// `e` (opcional, el edificio concreto): en un Pacto la civilización antigua se queda y solo se ve transformado lo que levantaron los obreros del pacto (`e.pacto`); en Saber y Misterio cambian todos. Sin `e` se devuelve la versión del culto (la usan los menús de construir del obrero del pacto).
export function edificioTransformado(estado, bando, tipo, e = null) {
  if (e && CULTOS[formaDe(estado, bando)]?.via === 'pacto' && e.pacto !== true) return null;
  return tablaDe(estado, bando)?.edificios?.[tipo] ?? null;
}
// Los tipos base cuyo sustituto en ese culto es solo «el más parecido» (otro papel, p. ej. el jinete que pasa a infantería en el Saber): sirve para saber qué dibujos faltan.
export function sustitutosAproximados(id) {
  const c = CULTOS[id];
  return Object.entries(c.transforma.soldados).filter(([base, clave]) => {
    return c.soldados.find((s) => s.clave === clave)?.tipo !== ROL_DE_BASE[base];
  }).map(([base]) => base);
}

// Cambia una unidad a otro tipo conservando su id, su sitio y la proporción de vida. Lo que el nuevo tipo no puede hacer (recoger) se le quita.
export function cambiarTipo(estado, u, nuevo) {
  const razon = u.pvMax > 0 ? u.pv / u.pvMax : 1;
  const max = Math.round(UNIDADES[nuevo].stats.pv * (1 + bonoDe(estado, u.bando, 'vidaPct')));
  u.tipo = nuevo;
  u.pvMax = max;
  u.pv = razon >= 1 ? max : Math.max(1, Math.min(max, Math.round(max * razon)));
  if (!Object.keys(UNIDADES[nuevo].recoge ?? {}).length) { u.tarea = null; u.carga = null; if (u.destino?.tipo === 'entregar') u.destino = null; }
  return u;
}

// Transforma toda la civilización del bando (se llama al acabar el ritual, con `convertido` ya puesto). Devuelve { culto, unidades, ids }.
export function transformarCivilizacion(estado, bando) {
  const j = estado.jugadores[bando];
  if (!j?.culto || !CULTOS[j.culto]?.transforma) return { culto: null, unidades: 0, ids: [] };
  j.forma = j.culto;
  asegurarYacimientosCulto(estado, bando); // el recurso del culto sale de un yacimiento: aparece su lote alrededor de la base (yacimientos-mapa.js)
  const ids = [];
  for (const u of unidadesDe(estado, bando)) {
    const nuevo = tipoTransformado(estado, bando, u.tipo);
    if (nuevo !== u.tipo) { cambiarTipo(estado, u, nuevo); ids.push(u.id); }
  }
  return { culto: j.culto, unidades: ids.length, ids };
}

// Equipo de una unidad: el arma que empuña (con su calidad y sus usos), la mochila (otras armas y objetos) y todo lo que
// se calcula con ello: poder, desgaste, arma mellada, familias que puede empuñar y bonos de los objetos que se llevan.
// Para quién: las reglas (estado, combate, partida, máquina, movimiento) y la pantalla (fichas) para leer el equipo.
// Módulo: núcleo (reglas). REGLAS-3 apartados 2 (armas) y 4 (inventario y objetos). Lógica pura: no cambia el estado.
//
// Forma de los datos (todo plano, listo para guardar como JSON):
//   u.arma   = { categoria, nombre, facultad }              el arma equipada tal como la lee el combate (no cambia de forma)
//   u.equipo = { arma: { id, calidad, usos },               el arma equipada con su calidad y los usos que le quedan (null = no se desgasta)
//                mochila: [ { tipo: 'arma', id, calidad, usos } | { tipo: 'objeto', id, usos } ] }   como mucho 3 (1 + 3 = 4 huecos)
// Los huecos son 4 en total contando el arma equipada (INVENTARIO.huecos).

import { ARMAS, CALIDADES, REGLAS_ARMAS, FAMILIAS_DE_CLASE, OBJETOS, OBJETOS_EVOLUCION, INVENTARIO, UNIDADES, REPARTO_INICIAL } from './datos.js';

// ---------------------------------------------------------------
// Armas: poder, usos y desgaste
// ---------------------------------------------------------------

// La magia (los hechizos) no se desgasta: tiene usos por batalla, no por golpe (REGLAS-3 apartado 7).
export const sinDesgaste = (armaId) => ARMAS[armaId].categoria === 'magia';

// ¿Lleva este arma filo de obsidiana mexica y está encendida la regla? (macuahuitl y tepoztopilli: +1 de poder y 10 usos menos)
export const tieneObsidiana = (armaId) => Boolean(REGLAS_ARMAS.obsidiana.activa && ARMAS[armaId]?.obsidiana);

// Poder que suma la obsidiana a un arma (0 si no la lleva). Va aparte del poder de la calidad para poder explicarlo en pantalla.
export const poderObsidiana = (armaId) => (tieneObsidiana(armaId) ? REGLAS_ARMAS.obsidiana.poder : 0);

// Poder del arma de esa calidad: se suma a la FUE al golpear. Es el de la calidad más +1 si lleva filo de obsidiana.
export function poderDe(armaId, calidad) {
  return CALIDADES[calidad].poder + poderObsidiana(armaId);
}

// Usos con los que sale un arma nueva de esa calidad (null si no se desgasta). Con filo de obsidiana, 10 menos.
export function usosMaximos(armaId, calidad) {
  if (sinDesgaste(armaId)) return null;
  return Math.max(1, CALIDADES[calidad].usos - (tieneObsidiana(armaId) ? REGLAS_ARMAS.obsidiana.usosMenos : 0));
}

// Un arma nueva (llena de usos) de esa calidad.
export function armaNueva(armaId, calidad = 'basica') {
  return { id: armaId, calidad, usos: usosMaximos(armaId, calidad) };
}

// Lo que el combate lee de un arma: categoría, nombre y facultad (la forma de `unidad.arma`).
export function proyeccionArma(armaId) {
  const a = ARMAS[armaId];
  return { categoria: a.categoria, nombre: a.nombre, facultad: a.facultad };
}

// ¿Tiene mellada el arma que empuña la unidad? (0 usos; la magia nunca).
export function estaMellada(u) {
  const a = u.equipo?.arma;
  return Boolean(a) && a.usos === 0;
}

// Facultad del arma equipada, o null si no tiene o está mellada (una mellada pierde su facultad).
export function facultadActiva(u) {
  return estaMellada(u) ? null : u.arma.facultad;
}

// Poder del arma equipada (0 si no hay equipo, como en un estado sin migrar).
export function poderEquipado(u) {
  const a = u.equipo?.arma;
  return a ? poderDe(a.id, a.calidad) : 0;
}

// ---------------------------------------------------------------
// Qué puede empuñar cada clase
// ---------------------------------------------------------------

// Familias de arma que puede empuñar la unidad ahora: las de su clase y, desde el rango 2, la segunda si la clase tiene una.
export function familiasPermitidas(u) {
  const c = FAMILIAS_DE_CLASE[u.tipo];
  if (!c) return [];
  return u.rango >= 2 && c.rango2 ? [...c.familias, c.rango2] : [...c.familias];
}

// ¿Puede esta unidad empuñar esta arma? Su familia tiene que estar entre las suyas y la magia solo la empuña su escuela.
export function puedeEmpunar(u, armaId) {
  const a = ARMAS[armaId];
  if (!a || !familiasPermitidas(u).includes(a.categoria)) return false;
  return a.categoria !== 'magia' || a.escuela === u.tipo;
}

// ---------------------------------------------------------------
// Mochila y huecos
// ---------------------------------------------------------------

// Huecos ocupados: el arma equipada más lo que haya en la mochila.
export const huecosOcupados = (u) => 1 + (u.equipo?.mochila?.length ?? 0);
export const hayHueco = (u) => huecosOcupados(u) < INVENTARIO.huecos;

// Datos de un objeto por su id: los de uso corriente (OBJETOS) o los de evolución (OBJETOS_EVOLUCION, solo en campaña). undefined si no existe.
export const datosDeObjeto = (id) => OBJETOS[id] ?? OBJETOS_EVOLUCION[id];

// Un objeto nuevo con todos sus usos.
export function objetoNuevo(id) {
  return { tipo: 'objeto', id, usos: datosDeObjeto(id).usos };
}

// El equipo con el que sale una unidad de partida nueva: el arma básica de su clase y su parte del reparto de escaramuza.
export function equipoDeSalida(tipo) {
  return {
    arma: armaNueva(UNIDADES[tipo].armaId, 'basica'),
    mochila: (REPARTO_INICIAL[tipo] ?? []).map(objetoNuevo),
  };
}

// ---------------------------------------------------------------
// Bonos de los objetos pasivos que se llevan (amuleto, escudo de mimbre, botas y sandalias)
// ---------------------------------------------------------------

// Suma el campo `clave` de los objetos pasivos de la mochila. Cada tipo de objeto cuenta una sola vez (dos amuletos no suman).
function bonoPasivo(u, clave) {
  const vistos = new Set();
  let total = 0;
  for (const it of u.equipo?.mochila ?? []) {
    if (it.tipo !== 'objeto' || vistos.has(it.id)) continue;
    vistos.add(it.id);
    const o = datosDeObjeto(it.id);
    if (o?.efecto === 'pasivo' && o[clave]) total += o[clave];
  }
  return total;
}

// RES con el amuleto, MOV con las botas y reducción contra distancia con el escudo de mimbre.
export const resistenciaDe = (u) => u.res + bonoPasivo(u, 'res');
export const movimientoDe = (u) => u.mov + bonoPasivo(u, 'mov');
export const escudoDeObjetos = (u) => bonoPasivo(u, 'escudoDistancia');

// ---------------------------------------------------------------
// Consultas de mochila para las acciones
// ---------------------------------------------------------------

// ¿Está el arma equipada gastada (con menos usos que el máximo)? Sirve para la piedra de afilar.
export function armaDesgastada(u) {
  const a = u.equipo?.arma;
  if (!a || a.usos === null) return false;
  return a.usos < usosMaximos(a.id, a.calidad);
}

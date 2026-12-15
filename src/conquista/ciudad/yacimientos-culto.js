// Los yacimientos del recurso de cada culto (docs/TRANSFORMACION-2.md, «Recursos por culto»). Datos puros, sin imports (los usan datos.js, cultos-datos.js y las reglas).
// Para quién: datos.js (producción, cantidades, etiquetas), economia.js y acciones.js (quién puede explotarlos), yacimientos-mapa.js (dónde se colocan), la pantalla (la frase «cómo se consigue») y las pruebas.
// Cómo funciona: cuando una civilización se transforma, aparece alrededor de SU base el lote de yacimientos de SU culto (mismas cifras y mismas distancias para los dos bandos).
// Cada yacimiento es un nodo `{ tipo: 'favor', fuente, … }`: un obrero pegado a él (con una mina encima si `mina: true`) saca el recurso del culto, que va a `recursos.favor`, hasta agotarlo.
// TODAS las cifras que se pueden afinar están aquí.

// fuente: { cultos (quién puede explotarlo), nombre, mina (hace falta un edificio encima: la mina, el altar…), cantidad (por yacimiento), rinde (por turno y obrero), vetas (cuántos por bando; `vetasPorCulto` lo cambia), slots (casillas [dr, dc] respecto a la base, positivas hacia el centro del mapa) }
export const YACIMIENTOS_CULTO = {
  carbon:   { nombre: 'carbón', cultos: ['mexica-saber', 'nordicos-saber', 'nordicos-pacto', 'roma-pacto'], mina: true, cantidad: 450, rinde: 12, vetas: 4, vetasPorCulto: { 'nordicos-pacto': 6 }, slots: [[8, 8], [4, 11], [11, 3], [-4, 11], [12, 9], [9, -6]] }, // un solo tipo compartido por cuatro cultos; el Pacto nórdico lo gasta casi todo y tiene más vetas
  copal:    { nombre: 'copal', cultos: ['mexica-misterio'], mina: false, cantidad: 250, rinde: 10, vetas: 5, slots: [[7, 9], [10, 6], [5, 12], [12, 4], [2, 12]] }, // árboles de copal concretos: el obrero los trabaja sin edificio
  cenote:   { nombre: 'cenote', cultos: ['mexica-pacto'], mina: true, cantidad: 500, rinde: 8, vetas: 2, slots: [[9, 7], [6, 10]] }, // sobre cada cenote va un altar (mina); por ahora da almas con el tiempo mientras un obrero lo atienda
  azufre:   { nombre: 'azufre', cultos: ['japon-saber'], mina: true, cantidad: 400, rinde: 12, vetas: 3, slots: [[8, 9], [11, 5], [5, 11]] },
  espiritu: { nombre: 'santuario de espíritu', cultos: ['japon-misterio'], mina: true, cantidad: 350, rinde: 10, vetas: 3, slots: [[9, 8], [6, 11], [11, 6]] },
  runas:    { nombre: 'piedra rúnica', cultos: ['nordicos-misterio'], mina: true, cantidad: 350, rinde: 10, vetas: 3, slots: [[8, 10], [10, 7], [6, 12]] },
  estano:   { nombre: 'estaño', cultos: ['roma-saber'], mina: true, cantidad: 450, rinde: 12, vetas: 3, slots: [[10, 8], [7, 11], [12, 6]] }, // con el cobre de siempre, la fundición saca bronce
  hierbas:  { nombre: 'hierbas mágicas', cultos: ['roma-misterio'], mina: false, cantidad: 250, rinde: 10, vetas: 5, slots: [[7, 10], [10, 5], [4, 12], [12, 3], [3, 11]] },
};
export const FUENTES_CULTO = Object.keys(YACIMIENTOS_CULTO);
export const FUENTES_CULTO_CON_MINA = FUENTES_CULTO.filter((f) => YACIMIENTOS_CULTO[f].mina);

// Yacimientos que YA existen en el mapa y también dan favor al culto que los explota: { culto: { fuente: favor por cada punto que sale del yacimiento } }.
export const FAVOR_EXTRA_DE_YACIMIENTO = {
  'japon-pacto': { oro: 1 },   // el oro de las minas de siempre es también su botín (los oníes gastan oro en todo)
  'roma-saber': { cobre: 0.5 }, // el cobre, con el estaño, se funde en bronce
};

// El yacimiento propio de cada culto (null si solo usa los de siempre).
export const FUENTES_DE_CULTO = Object.fromEntries(['mexica-saber', 'mexica-misterio', 'mexica-pacto', 'japon-saber', 'japon-misterio', 'japon-pacto', 'nordicos-saber', 'nordicos-misterio', 'nordicos-pacto', 'roma-saber', 'roma-misterio', 'roma-pacto']
  .map((id) => [id, FUENTES_CULTO.filter((f) => YACIMIENTOS_CULTO[f].cultos.includes(id))]));

// Una frase por culto: cómo se consigue su recurso (la pantalla del culto la muestra).
export const COMO_SE_CONSIGUE = {
  'mexica-saber': 'Vapor: se gana con carbón. Pon una mina sobre una veta de carbón y deja un obrero pegado.',
  'mexica-misterio': 'Copal: se recoge de los árboles de copal del mapa; manda un obrero a trabajarlos.',
  'mexica-pacto': 'Almas: se sacan de los cenotes; construye un altar encima y deja un obrero atendiéndolo (las bajas dan más).',
  'japon-saber': 'Pólvora: se saca de las minas de azufre; pon una mina encima y un obrero pegado.',
  'japon-misterio': 'Espíritu: nace en los santuarios de espíritu del mapa; levanta uno y deja un obrero cuidándolo.',
  'japon-pacto': 'Botín: sale del oro de las minas de siempre (y de saquear y matar); los oníes lo gastan en todo.',
  'nordicos-saber': 'Carbón: se extrae de las vetas de carbón con una mina y un obrero; lo gastan la forja y las máquinas.',
  'nordicos-misterio': 'Runas: se tallan en las piedras rúnicas del mapa; pon una mina encima y un obrero pegado.',
  'nordicos-pacto': 'Calor: es carbón en cantidad; saca de las vetas de carbón con muchas minas, casi todo lo tuyo se paga con él.',
  'roma-saber': 'Bronce: se funde con el estaño de las minas de estaño y el cobre de siempre; pon minas y obreros.',
  'roma-misterio': 'Hierbas: se recogen en los yacimientos de hierbas mágicas del mapa; manda obreros a recolectarlas (la comida se mantiene).',
  'roma-pacto': 'Roca ardiente: se saca del carbón de las vetas con una mina y un obrero; la gastan el volcán y la forja.',
};

// ¿Puede este bando explotar esa fuente? (las de siempre: sí; las de un culto: solo quien se ha transformado a uno de sus cultos).
export const puedeExplotar = (estado, bando, fuente) => {
  const def = YACIMIENTOS_CULTO[fuente];
  return !def || def.cultos.includes(estado.jugadores?.[bando]?.forma ?? null);
};
// Cuántos puntos de favor extra da una cantidad sacada de una fuente de siempre (oro, cobre) a este bando.
export const favorExtraDe = (estado, bando, fuente, cantidad) => {
  const k = FAVOR_EXTRA_DE_YACIMIENTO[estado.jugadores?.[bando]?.forma]?.[fuente] ?? 0;
  return k ? cantidad * k : 0;
};
// Cómo se llama cada fuente de culto en el aviso «se ha agotado una reserva de …».
export const NOMBRE_FUENTE_CULTO = Object.fromEntries(FUENTES_CULTO.map((f) => [f, YACIMIENTOS_CULTO[f].nombre]));

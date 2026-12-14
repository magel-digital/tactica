// Mejoras de unidades en los edificios de cada culto mexica y habilidades especiales de sus soldados (doc. `docs/DISENO-CULTOS.md`, 2.2 a 2.4). Datos puros, sin imports.
// Para quién: quien ajuste el equilibrio de los mexicas. `datos.js` vuelca MEJORAS_MEXICA en MEJORAS (`en` = el edificio del culto donde se compra; solo lo construye quien tiene ese culto)
// y cultos-datos.js cuelga HABILIDADES_MEXICA en cada soldado (`habilidad`: campos de la unidad, p. ej. `sigilo` o `renace`; ver `retirarUnidad`).
// Los efectos usan claves que `bonoDe` ya conoce (las mismas que el resto de mejoras).
export const MEJORAS_MEXICA = {
  // Saber: el Taller de ingenieros (soldados y máquinas) y la Caldera de vapor
  mx_blindaje:   { nombre: 'Blindaje de bronce', en: 'mexica_saber_taller', culto: true, edad: 2, coste: { madera: 40, piedra: 30, mineral: 20 }, turnos: 3, efecto: { defensaSoldados: 1 }, texto: 'Los soldados llevan placas de bronce: +1 de defensa.' },
  mx_pistones:   { nombre: 'Pistones de vapor', en: 'mexica_saber_taller', culto: true, edad: 3, requiere: 'mx_blindaje', coste: { madera: 40, piedra: 30, mineral: 40 }, turnos: 3, efecto: { fuerzaCuerpo: 1, fuerzaDist: 1 }, texto: 'Brazos y armas con pistón: +1 de fuerza a los soldados.' },
  mx_valvulas:   { nombre: 'Válvulas de presión', en: 'mexica_saber_caldera', culto: true, edad: 3, coste: { madera: 50, piedra: 40, mineral: 30 }, turnos: 3, efecto: { rebajaSoldados: 0.1 }, texto: 'La caldera rinde más: los soldados cuestan un 10 % menos.' },
  // Misterio: la Guarida de fieras (bestias y héroe) y el Círculo de copal
  mx_garras:     { nombre: 'Garras afiladas', en: 'mexica_misterio_guarida', culto: true, edad: 2, coste: { madera: 40, piedra: 20, mineral: 25 }, turnos: 3, efecto: { fuerzaJinetes: 1 }, texto: 'Las bestias y los jinetes pegan más (+1 de fuerza).' },
  mx_sangre:     { nombre: 'Sangre de jaguar', en: 'mexica_misterio_guarida', culto: true, edad: 3, requiere: 'mx_garras', coste: { madera: 40, piedra: 30, mineral: 35 }, turnos: 3, efecto: { vidaPct: 0.08 }, texto: 'Las unidades nuevas nacen con un 8 % más de vida.' },
  mx_humo:       { nombre: 'Humo de copal', en: 'mexica_misterio_circulo', culto: true, edad: 3, coste: { madera: 50, piedra: 40, mineral: 30 }, turnos: 3, efecto: { alcanceTlaloc: 1 }, texto: 'Los hechiceros lanzan una casilla más lejos.' },
  // Pacto: el Osario mayor (soldados de hueso y héroe) y la Fosa común
  mx_huesos:     { nombre: 'Huesos reforzados', en: 'mexica_pacto_osario', culto: true, edad: 2, coste: { madera: 30, piedra: 25, mineral: 20 }, turnos: 3, efecto: { defensaCuerpo: 1 }, texto: 'La tropa de hueso aguanta más cuerpo a cuerpo (+1 de defensa).' },
  mx_filonegro:  { nombre: 'Filo negro', en: 'mexica_pacto_osario', culto: true, edad: 3, requiere: 'mx_huesos', coste: { madera: 30, piedra: 30, mineral: 40 }, turnos: 3, efecto: { fuerzaCuerpo: 1 }, texto: 'La tropa de hueso pega más (+1 de fuerza).' },
  mx_almasinq:   { nombre: 'Almas inquietas', en: 'mexica_pacto_fosa', culto: true, edad: 3, coste: { madera: 40, piedra: 40, mineral: 25 }, turnos: 3, efecto: { entrenarSoldados: 0.1 }, texto: 'Los muertos se levantan antes: soldados un 10 % más rápidos de entrenar.' },
};
// Habilidades especiales de soldados concretos (clave de cultos-datos.js -> campos de la unidad).
export const HABILIDADES_MEXICA = {
  'mexica-misterio:aguila': { sigilo: true },  // el águila-guerrero se esconde: solo la ve quien tiene algo a 2 casillas (ver SIGILO)
  'mexica-pacto:esqueleto': { renace: true },  // el esqueleto se recompone una vez con la mitad de vida (ver retirarUnidad)
};

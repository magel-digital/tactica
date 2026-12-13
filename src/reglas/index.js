// Puerta de entrada de las reglas: solo reexporta la interfaz pública.
// Para quién: la pantalla (src/vista/). Todo lo que la pantalla necesite sale de aquí.
// Módulo: núcleo (reglas). Documentación de cada función: docs/INTERFAZ-REGLAS.md.

export { crearPartida, unidadPorId, unidadesDeBando, terrenoEn, unidadEn, distancia, vecinos, costeEntrar } from './estado.js';
export { casillasAlcanzables, costeParaLlegar } from './movimiento.js';
export { preverCombate, calcularGolpe, distanciasDeAtaque, alcanceValido, danoGolpe } from './combate.js';
export { accionesPosibles, aplicarAccion, terminarTurno } from './partida.js';
export { turnoDeLaMaquina } from './ia.js';
export { esCampana, crearPartidaCampana, REGLAMENTOS, talentosElegibles } from './niveles.js';
export { MAPA, UNIDADES, TERRENOS, FILAS, COLUMNAS, BANDOS, ARMAS, FACULTADES, MOVIMIENTO, TRIANGULO_ARMAS } from './datos.js';

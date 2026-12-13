// Puerta única de las reglas de Conquista: lo que necesita la pantalla, la máquina y las pruebas, en un solo sitio.
// Módulo: Conquista (reglas puras, sin pantalla).

export * from './datos.js';
export * from './estado.js';
export { crearGuardado, motivoInvalido, descripcionPartida } from './guardado.js';
export { aplicar, sitiosDeObra, obrasParaAyudar, objetivosDe, motivoNoConstruir, motivoNoAvanzar, pendientesDe } from './acciones.js';
export { preverAtaque, enAlcance, distanciasDe } from './combate.js';
export { recursoQueRecoge, aldeanoLibre, puntos, motivoNoReclutar, costeTexto, recolectoresPorRecurso } from './economia.js';
export { decidirOrden, jugarTurno } from './ia.js';

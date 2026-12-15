// Puerta única de las reglas de la ciudad mexica: lo que necesita la pantalla, la máquina y las pruebas, en un solo sitio.
// Módulo: Conquista · ciudad mexica (reglas puras, sin pantalla).

// Fase 14: `edificioDeEntrega`, `desglosePoblacion`, `techoPoblacion`, `datosAtalaya`, `costeDeEdificio`, `aceptaEntrega`, `libresDe` (las de estado.js salen por `export *`).
// Fase 12: se exportan también el reloj del tiempo real (`avanzarPulso`, `pulsosQueToca`, `msDePulso`…).
export * from './datos.js';
export * from './estado.js';
export { vestir, trajeActual, figuraDe } from './traje.js';
export { crearGuardado, motivoInvalido, descripcionPartida } from './guardado.js';
export { devolucionDeDesmantelar, motivoNoDesmantelar, enemigosEnCiudad, enCiudad } from './acciones.js';
export { ascensoDe, motivoNoCrear, costeDeCrear, turnosDeCrear, costePagadoDe, enColaDe, motivoNoEncolar, enColaObreros } from './economia.js';
export { arbolDe, aSegundos } from './arbol.js';
export { motivoNoReparar, costeReparacionMadera, golpeadoHace } from './economia.js';
export { aplicar, libresDe, motivoNoSolar, sitiosDeObra, obrasParaAyudar, objetivosDe, motivoNoConstruir, motivoNoAvanzar, motivoNoComerciar, motivoNoInvestigar, pendientesDe, soldadosCercanos, obreroParaObra } from './acciones.js';
export { planearMuro, trazarLinea, planDeMejoraMuro, muralla, resumenMejoraMuro } from './muro.js';
export { seleccionarSoldados, repartirDestinos, casillasLibresCerca, CLASES_GRUPO, claseDeCombate, ejercitoDe, vivosDelGrupo, filtrarGrupo, resumenDeGrupo } from './grupo.js';
export { preverAtaque, enAlcance, distanciasDe } from './combate.js';
export { recursoQueRecoge, aldeanoLibre, puntos, motivoNoEntrenar, motivoNoHayObrero, obrerosParaEntrenar, costeDeEntrenar, turnosDeEntrenar, desglosePuntos, controlDeCaza, motivoNoReclutar, costeTexto, faltaTexto, ingresosPorTurno, ingresosDetalle, tieneMina, cuantoRinde, sitioDisputado, edificioDeEntrega } from './economia.js';
export { siguienteObjetivo, objetivosDeEdad, objetivoVivo } from './guia.js';
export { decidirOrden, jugarTurno } from './ia.js';
export { avanzarPulso, pulsosQueToca, msDePulso, segundosDeTurnos, primeroEnPulso } from './pulso.js';
export * from './bendiciones.js';
export * from './cultos.js'
export * from './bonif-civ.js'
export * from './ritual.js'
export * from './transformacion.js'
export * from './cierre-antiguo.js'
export * from './pacto.js'
export { BONIF_CIV, bonifPorId, EDAD_DEL_TRAMO } from './bonif-datos.js';

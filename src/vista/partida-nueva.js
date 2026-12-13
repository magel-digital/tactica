// Qué reglamento usa una partida NUEVA que se empieza desde la pantalla. Para quién: main.js y el menú de inicio.
// Módulo: vista (sin DOM, se prueba con node --test).
//
// Decisión del dueño: las probabilidades de acertar, esquivar y hacer crítico, las nueve estadísticas, los niveles y las
// evoluciones por objeto están SIEMPRE. No existe una opción «sin probabilidades» para quien juega. El reglamento sin ellas
// sigue existiendo en las reglas solo como herramienta de pruebas (para que las pruebas antiguas sigan valiendo).
// Por eso la pantalla pide sus opciones de partida a esta función y nunca escribe `reglamento` por su cuenta.

import { NIVELES } from '../reglas/datos.js';

export const REGLAMENTO_DE_JUEGO = 'campana';

// Opciones de una partida nueva: siempre el reglamento de juego; el nivel de salida solo puede ser uno de los permitidos (1, 15 o 35).
export function opcionesDePartidaNueva(nivelInicial = 1) {
  const nivel = NIVELES.inicialesEnSimulacion.includes(nivelInicial) ? nivelInicial : 1;
  return { reglamento: REGLAMENTO_DE_JUEGO, nivelInicial: nivel };
}

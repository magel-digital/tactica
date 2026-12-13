// Calcula a qué casillas puede llegar una unidad con sus puntos de movimiento.
// Para quién: la máquina (ia.js), las acciones posibles (partida.js) y la pantalla (para marcar casillas).
// Módulo: núcleo (reglas). REGLAS.md apartado 3; REGLAS-2.md apartado 3 (formas de moverse).

import { enTablero, unidadEn, costeEntrar, unidadPorId, terrenoEn } from './estado.js';
import { VOLADOR } from './datos.js';
import { movimientoDe } from './equipo.js';

// Casillas a las que puede llegar una unidad gastando como mucho su MOV.
// Reglas: 4 direcciones; entrar gasta el coste de su forma de moverse; se atraviesan aliados
// pero no enemigos (salvo los voladores, que sobrevuelan enemigos sin terminar encima);
// no se puede terminar en una casilla ocupada (la propia casilla de partida sí cuenta, con
// coste 0, para que la máquina pueda decidir quedarse); un volador no termina en roca (sí puede en agua).
// Devuelve [{ fila, columna, coste }] ordenado por fila y luego columna.
export function casillasAlcanzables(estado, unidadId) {
  const u = unidadPorId(estado, unidadId);
  const volador = u.seMueve === 'volador';
  const mejorCoste = new Map(); // clave "f,c" -> coste mínimo para llegar
  const clave = (f, c) => `${f},${c}`;
  mejorCoste.set(clave(u.fila, u.columna), 0);

  // Búsqueda de coste mínimo sencilla (el tablero es pequeño): se repite hasta que no mejore nada.
  let cambio = true;
  while (cambio) {
    cambio = false;
    for (const [k, coste] of [...mejorCoste.entries()]) {
      const [f, c] = k.split(',').map(Number);
      const vecinos = [[f - 1, c], [f + 1, c], [f, c - 1], [f, c + 1]];
      for (const [nf, nc] of vecinos) {
        if (!enTablero(nf, nc)) continue;
        const costeEntrada = costeEntrar(estado, u, nf, nc);
        if (costeEntrada === null) continue;            // agua o roca: no se pasa
        const nuevo = coste + costeEntrada;
        if (nuevo > movimientoDe(u)) continue;                    // no le alcanzan los puntos
        const enCasilla = unidadEn(estado, nf, nc);
        // Enemigo: no se atraviesa ni se entra (salvo un volador, que sobrevuela; no termina encima).
        if (enCasilla && enCasilla.bando !== u.bando && !volador) continue;
        const kn = clave(nf, nc);
        if (!mejorCoste.has(kn) || nuevo < mejorCoste.get(kn)) {
          mejorCoste.set(kn, nuevo);
          cambio = true;
        }
      }
    }
  }

  const resultado = [];
  for (const [k, coste] of mejorCoste.entries()) {
    const [fila, columna] = k.split(',').map(Number);
    const ocupada = unidadEn(estado, fila, columna);
    // Solo se puede terminar en casillas libres, salvo la propia casilla de partida.
    if (ocupada && ocupada.id !== u.id) continue;
    if (volador && VOLADOR.noTerminaEn.includes(terrenoEn(estado, fila, columna))) continue;
    resultado.push({ fila, columna, coste });
  }
  resultado.sort((a, b) => a.fila - b.fila || a.columna - b.columna);
  return resultado;
}

// Cuánto le costaría a esta unidad ir DESDE cada casilla HASTA el objetivo (su casilla incluida, a coste 0), siguiendo
// el camino real de su forma de moverse: el río, la roca y lo que su forma no pisa (el vado para una acorazada)
// se rodean o se cruzan por el puente. No cuenta unidades (se mueven): es el mapa con el que la máquina decide
// hacia dónde acercarse sin quedarse parada junto a una orilla. Devuelve Map «f,c» -> coste (las inaccesibles no salen).
export function costesHastaObjetivo(estado, unidad, objetivo) {
  const clave = (f, c) => `${f},${c}`;
  const mejor = new Map([[clave(objetivo.fila, objetivo.columna), 0]]);
  let cambio = true;
  while (cambio) {
    cambio = false;
    for (const [k, resto] of [...mejor.entries()]) {
      const [f, c] = k.split(',').map(Number);
      // Quien esté en un vecino q llega a (f,c) pagando entrar en (f,c) (gratis si es el propio objetivo).
      const entrar = f === objetivo.fila && c === objetivo.columna ? 0 : costeEntrar(estado, unidad, f, c);
      if (entrar === null) continue;
      for (const [nf, nc] of [[f - 1, c], [f + 1, c], [f, c - 1], [f, c + 1]]) {
        if (!enTablero(nf, nc)) continue;
        const nuevo = resto + entrar;
        const kn = clave(nf, nc);
        if (!mejor.has(kn) || nuevo < mejor.get(kn)) { mejor.set(kn, nuevo); cambio = true; }
      }
    }
  }
  return mejor;
}

// ¿Puede la unidad llegar a esa casilla concreta? Devuelve el coste o null.
export function costeParaLlegar(estado, unidadId, fila, columna) {
  const casilla = casillasAlcanzables(estado, unidadId)
    .find((c) => c.fila === fila && c.columna === columna);
  return casilla ? casilla.coste : null;
}

// Grupos de soldados (fase 16): elegir a todos los de un tipo (doble toque) o a todo el ejército (triple toque) y repartirles casillas libres junto al destino.
// Para quién: la pantalla (selección y órdenes de grupo) y `darAlGrupo` de acciones.js. Módulo: Conquista · ciudad mexica (reglas puras, sin pantalla).
import { GRUPOS } from './datos.js';
import { MOVIMIENTO } from '../../reglas/datos.js';
import { unidadesDe, esSoldado, enMapa, terrenoEn, edificioEn, nodoEn, unidadEn } from './estado.js';

// Ids de los soldados propios del mismo tipo que `tipo` (o de todos si `tipo` es null). Nunca obreros. Orden estable por id y tope `GRUPOS.maxUnidades`.
export function seleccionarSoldados(estado, bando, tipo = null) {
  return unidadesDe(estado, bando)
    .filter((u) => esSoldado(u) && (tipo === null || u.tipo === tipo))
    .sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }))
    .slice(0, GRUPOS.maxUnidades)
    .map((u) => u.id);
}

// Casillas libres cerca de (f, c), de la más cercana a la más lejana (la propia casilla primero si vale): sin edificio, sin recurso, pisables y sin nadie
// (ni siquiera uno del propio grupo: `ir` a una casilla ocupada falla, así que cada soldado recibe una casilla vacía de verdad).
export function casillasLibresCerca(estado, f, c, cuantas) {
  const res = [];
  for (let d = 0; d <= GRUPOS.radioReparto && res.length < cuantas; d += 1) {
    const anillo = [];
    for (let a = f - d; a <= f + d; a += 1) {
      for (let b = c - d; b <= c + d; b += 1) {
        if (Math.abs(a - f) + Math.abs(b - c) !== d || !enMapa(a, b)) continue;
        if (MOVIMIENTO.pie[terrenoEn(estado, a, b)] === null || MOVIMIENTO.pie[terrenoEn(estado, a, b)] === undefined) continue;
        if (edificioEn(estado, a, b) || nodoEn(estado, a, b)) continue;
        if (unidadEn(estado, a, b)) continue; // tampoco las que ocupa ahora uno del propio grupo: la orden de ir a una casilla ocupada falla
        anillo.push([a, b]);
      }
    }
    res.push(...anillo);
  }
  return res.slice(0, cuantas);
}

// Reparte un destino entre varias unidades: cada una acaba en una casilla distinta, libre y lo más cerca posible. Los más cercanos al destino cogen las mejores.
// Devuelve { id: [fila, columna] }. Si faltan casillas libres, los que sobran van al destino tal cual.
export function repartirDestinos(estado, ids, f, c) {
  const us = ids.map((id) => estado.unidades.find((u) => u.id === id)).filter(Boolean)
    .sort((a, b) => (Math.abs(a.fila - f) + Math.abs(a.columna - c)) - (Math.abs(b.fila - f) + Math.abs(b.columna - c)) || a.id.localeCompare(b.id, undefined, { numeric: true }));
  const casillas = casillasLibresCerca(estado, f, c, us.length);
  const res = {};
  us.forEach((u, i) => { res[u.id] = casillas[i] ?? [f, c]; });
  return res;
}

// Calcula por qué casillas pasa una unidad al moverse, para animarla casilla a casilla.
// Para quién: la animación de la vista. No decide nada de las reglas: la acción ya la han dado
// por buena las reglas; aquí solo se dibuja un camino de coste mínimo hasta el destino
// (se atraviesan aliados, no enemigos; el coste de cada terreno sale de datos.js).
// Módulo: vista (lógica sin pantalla, se prueba con node --test).

// Cambio mínimo (REGLAS-2): el coste sale de las reglas (forma de moverse, bosque propio, volador),
// y un volador puede pasar sobre enemigos (sin terminar encima), igual que en las reglas.
import { unidadEn, vecinos, unidadPorId, costeEntrar } from '../reglas/index.js';
import { movimientoDe } from '../reglas/equipo.js';

// Lista de casillas [fila, columna] desde (sin incluirla) hasta el destino (incluida).
// `estado` es el estado ANTES de moverse. Si no se encuentra camino, devuelve solo el destino.
export function rutaDeMovimiento(estado, unidadId, hasta) {
  const unidad = unidadPorId(estado, unidadId);
  const k = (f, c) => `${f},${c}`;
  const coste = new Map([[k(unidad.fila, unidad.columna), 0]]);
  const previa = new Map();
  const pendientes = [[unidad.fila, unidad.columna]];
  while (pendientes.length) {
    pendientes.sort((a, b) => coste.get(k(...a)) - coste.get(k(...b)));
    const [f, c] = pendientes.shift();
    const costeAqui = coste.get(k(f, c));
    for (const [nf, nc] of vecinos(f, c)) {
      const entrar = costeEntrar(estado, unidad, nf, nc);
      if (entrar === null || entrar === undefined) continue;
      const otra = unidadEn(estado, nf, nc);
      if (otra && otra.bando !== unidad.bando && unidad.seMueve !== 'volador') continue;
      const total = costeAqui + entrar;
      if (total > movimientoDe(unidad)) continue;
      if (!coste.has(k(nf, nc)) || total < coste.get(k(nf, nc))) {
        coste.set(k(nf, nc), total);
        previa.set(k(nf, nc), [f, c]);
        pendientes.push([nf, nc]);
      }
    }
  }
  if (!previa.has(k(...hasta))) return [[...hasta]];
  const ruta = [];
  let actual = [...hasta];
  while (previa.has(k(...actual))) {
    ruta.unshift(actual);
    actual = previa.get(k(...actual));
  }
  return ruta;
}

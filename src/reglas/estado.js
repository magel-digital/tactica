// Crea la partida inicial y ofrece utilidades de lectura del estado.
// Para quién: el resto de módulos de src/reglas (no la pantalla, que solo lee).
// Módulo: núcleo (reglas). REGLAS.md apartados 1 y 2; REGLAS-2.md apartados 1 a 3 y 8; REGLAS-3.md apartados 2 y 4 (equipo).
// El estado es un objeto de datos plano: se puede guardar como JSON y volver a cargar sin perder nada.

import {
  MAPA, UNIDADES, ORDEN_UNIDADES, BANDOS, TERRENOS, FILAS, COLUMNAS, ARMAS, MOVIMIENTO, DEFENSA_ESPECIAL,
} from './datos.js';
import { equipoDeSalida } from './equipo.js';

// ---------------------------------------------------------------
// Partida inicial
// ---------------------------------------------------------------

// Crea la partida. bandoJugador es 'romanos' o 'mexicas'; el otro bando lo lleva la máquina.
// Empieza siempre el jugador (apartado 1).
export function crearPartida({ bandoJugador } = {}) {
  if (!BANDOS.includes(bandoJugador)) {
    throw new Error(`Bando del jugador no válido: "${bandoJugador}". Debe ser "romanos" o "mexicas".`);
  }
  const bandoMaquina = BANDOS.find((b) => b !== bandoJugador);
  const unidades = ORDEN_UNIDADES.map((tipo) => {
    const base = UNIDADES[tipo];
    const [fila, columna] = base.inicio;
    const arma = ARMAS[base.armaId];
    return {
      id: tipo,
      tipo,
      bando: base.bando,
      nombre: base.nombre,
      papel: base.papel,
      arma: { categoria: arma.categoria, nombre: arma.nombre, facultad: arma.facultad },
      seMueve: base.seMueve,
      rango: 1,
      pv: base.pv,
      pvMax: base.pv,
      fue: base.fue,
      def: base.def,
      res: base.res,
      vel: base.vel,
      mov: base.mov,
      alcance: base.alcance,
      alcanceMinimo: base.alcanceMinimo ?? base.alcance,
      costeBosque: base.costeBosque ?? MOVIMIENTO[base.seMueve].B,
      fila,
      columna,
      movido: false,        // ya se ha movido en este turno de su bando
      actuado: false,       // ya ha hecho su acción (queda agotada)
      casillasMovidas: 0,   // casillas recorridas en su último movimiento (para Carga); 0 al empezar su turno
      veteranía: 0,         // puntos de veteranía (solo Roma)
      capturas: 0,          // capturas hechas (solo mexicas)
      gemeloUsado: false,
      equipo: equipoDeSalida(tipo), // arma con calidad y usos + mochila (REGLAS-3 apartados 2 y 4)
      equipado: false,      // ya ha cambiado de arma en este turno de su bando (gratis, una vez por turno)
      intercambiado: false, // ya ha dado o cambiado un objeto con un aliado en este turno (gratis, una vez por turno)
    };
  });
  return {
    version: 1,
    bandoJugador,
    bandoMaquina,
    bandoActivo: bandoJugador, // empieza el jugador (apartado 1: turnos alternos)
    turno: 1,
    ganador: null,
    mapa: [...MAPA],
    unidades,
  };
}

// ---------------------------------------------------------------
// Utilidades de lectura (no cambian el estado)
// ---------------------------------------------------------------

// Copia profunda del estado (el estado solo tiene datos planos).
export function clonarEstado(estado) {
  return JSON.parse(JSON.stringify(estado));
}

// Devuelve la unidad con ese id o lanza un error claro.
export function unidadPorId(estado, id) {
  const u = estado.unidades.find((x) => x.id === id);
  if (!u) throw new Error(`No existe ninguna unidad con id "${id}".`);
  return u;
}

// Unidades vivas (en la batalla) de un bando. Las derribadas o capturadas ya no están en la lista.
export function unidadesDeBando(estado, bando) {
  return estado.unidades.filter((u) => u.bando === bando);
}

// ¿Cae la casilla dentro del tablero?
export function enTablero(fila, columna) {
  return Number.isInteger(fila) && Number.isInteger(columna) &&
    fila >= 0 && fila < FILAS && columna >= 0 && columna < COLUMNAS;
}

// Código de terreno ('.', 'B', 'C', 'A', 'R', 'V' o 'P') de una casilla.
export function terrenoEn(estado, fila, columna) {
  return estado.mapa[fila][columna];
}

// Unidad que ocupa una casilla, o null.
export function unidadEn(estado, fila, columna) {
  return estado.unidades.find((u) => u.fila === fila && u.columna === columna) || null;
}

// Distancia Manhattan (filas + columnas) entre dos casillas.
export function distancia(a, b) {
  return Math.abs(a.fila - b.fila) + Math.abs(a.columna - b.columna);
}

// Las 4 casillas vecinas (arriba, abajo, izquierda, derecha) que caen en el tablero.
export function vecinos(fila, columna) {
  return [
    [fila - 1, columna], [fila + 1, columna], [fila, columna - 1], [fila, columna + 1],
  ].filter(([f, c]) => enTablero(f, c));
}

// Aliados vivos que están en una casilla contigua a la de la unidad.
export function aliadosContiguos(estado, unidad) {
  return estado.unidades.filter((o) =>
    o.id !== unidad.id && o.bando === unidad.bando &&
    Math.abs(o.fila - unidad.fila) + Math.abs(o.columna - unidad.columna) === 1);
}

// Coste de entrar en una casilla para esa unidad (null = no se puede entrar).
// Depende de cómo se mueve (MOVIMIENTO en datos.js). El bosque es el de la propia unidad
// (el Jinete de jaguar y el Nahual pagan 1). Un volador paga 1 en cualquier terreno.
export function costeEntrar(estado, unidad, fila, columna) {
  const codigo = terrenoEn(estado, fila, columna);
  if (unidad.seMueve === 'volador') return MOVIMIENTO.volador[codigo];
  if (codigo === 'B') return unidad.costeBosque;
  return MOVIMIENTO[unidad.seMueve][codigo];
}

// DEF que el terreno de su casilla da (o quita, si es negativa) a una unidad: la del terreno, salvo que su
// forma de moverse tenga una excepción (anfibia en agua, +2) o sea voladora (nunca recibe nada del terreno).
export function defensaDelTerreno(estado, unidad) {
  if (unidad.seMueve === 'volador') return 0;
  const codigo = terrenoEn(estado, unidad.fila, unidad.columna);
  const especial = DEFENSA_ESPECIAL[codigo]?.[unidad.seMueve];
  return especial !== undefined ? especial : TERRENOS[codigo].defensa;
}

// Texto de terreno de una casilla, para la pantalla y los sucesos.
export function nombreTerreno(estado, fila, columna) {
  return TERRENOS[terrenoEn(estado, fila, columna)].nombre;
}

// Lee el estado de partida: lanza error si la partida ya terminó.
export function exigirPartidaEnCurso(estado) {
  if (estado.ganador) {
    throw new Error(`La partida ya ha terminado: gana ${estado.ganador}.`);
  }
}

// Guardado de la partida de Conquista: guarda y lee el estado en un almacén (localStorage en el navegador) con su clave propia
// (no pisa la partida del modo batalla), y descarta con una frase clara todo lo que no sirva (JSON roto, números imposibles, unidades fuera del mapa…).
// Para quién: la pantalla de Conquista y las pruebas. Módulo: Conquista (reglas puras, sin DOM: se prueba con node).
// Solo se guardan estados firmes (tras cada orden y al empezar cada turno); si se recarga a mitad de una obra o de un avance de edad,
// el estado ya lo lleva dentro (progreso de la obra, turnos que quedan) y se continúa justo ahí.

import {
  FILAS, COLUMNAS, BANDOS, RECURSOS, UNIDADES, EDIFICIOS, CLAVE_GUARDADO, TURNO_LIMITE, AVANCE_EDAD,
} from './datos.js';

export const FORMATO = 1;
const entero = (n, min = 0, max = 1e6) => Number.isInteger(n) && n >= min && n <= max;
const TERRENOS = new Set(['.', 'B', 'C', 'A', 'R', 'V', 'P']);

// Devuelve null si el estado es coherente, o una frase que dice por qué no lo es.
export function motivoInvalido(e) {
  if (!e || typeof e !== 'object') return 'no es una partida';
  if (e.version !== 1) return 'versión desconocida';
  if (!BANDOS.includes(e.bandoJugador) || !BANDOS.includes(e.bandoMaquina) || e.bandoJugador === e.bandoMaquina) return 'bandos no válidos';
  if (!BANDOS.includes(e.bandoActivo) || !BANDOS.includes(e.primero)) return 'turno no válido';
  if (!entero(e.turno, 1, TURNO_LIMITE + 1)) return 'número de turno imposible';
  if (e.ganador !== null && ![...BANDOS, 'empate'].includes(e.ganador)) return 'ganador no válido';
  if (!Array.isArray(e.mapa) || e.mapa.length !== FILAS) return 'mapa de tamaño imposible';
  for (const fila of e.mapa) {
    if (typeof fila !== 'string' || fila.length !== COLUMNAS || [...fila].some((ch) => !TERRENOS.has(ch))) return 'mapa con casillas imposibles';
  }
  if (!entero(e.semilla, 0, 4294967295) || !entero(e.contador, 1, 1e7)) return 'contadores imposibles';
  if (!e.jugadores || typeof e.jugadores !== 'object') return 'faltan los jugadores';
  for (const b of BANDOS) {
    const j = e.jugadores[b];
    if (!j || ![1, 2].includes(j.edad)) return 'edad imposible';
    if (!j.recursos || RECURSOS.some((r) => !entero(j.recursos[r], 0, 100000))) return 'recursos imposibles';
    if (j.avance !== null && !(j.avance && entero(j.avance.restante, 1, AVANCE_EDAD.turnos))) return 'avance de edad imposible';
    if (j.avance && j.edad !== 1) return 'avance de edad en la última edad';
  }
  if (!Array.isArray(e.nodos) || e.nodos.length > 400) return 'reservas imposibles';
  for (const n of e.nodos) {
    if (!n || !RECURSOS.includes(n.tipo) || !entero(n.fila, 0, FILAS - 1) || !entero(n.columna, 0, COLUMNAS - 1) || !entero(n.cantidad, 0, 1000)) return 'reserva imposible';
  }
  if (!Array.isArray(e.unidades) || e.unidades.length > 80 || !Array.isArray(e.edificios) || e.edificios.length > 60) return 'demasiadas unidades o edificios';
  const ocupadas = new Set(), ids = new Set();
  for (const u of e.unidades) {
    if (!u || !UNIDADES[u.tipo] || !BANDOS.includes(u.bando) || typeof u.id !== 'string' || ids.has(u.id)) return 'unidad imposible';
    ids.add(u.id);
    if (!entero(u.fila, 0, FILAS - 1) || !entero(u.columna, 0, COLUMNAS - 1)) return 'unidad fuera del mapa';
    if (!entero(u.pv, 1, 200) || !entero(u.pvMax, 1, 200) || u.pv > u.pvMax) return 'vida imposible';
    if (typeof u.movido !== 'boolean' || typeof u.actuado !== 'boolean' || !entero(u.casillasMovidas, 0, 60)) return 'estado de unidad imposible';
    if (['A', 'R'].includes(e.mapa[u.fila][u.columna])) return 'unidad sobre agua o roca';
    const k = `${u.fila},${u.columna}`;
    if (ocupadas.has(k)) return 'dos unidades en la misma casilla';
    ocupadas.add(k);
  }
  const sitios = new Set();
  for (const b of e.edificios) {
    if (!b || !EDIFICIOS[b.tipo] || typeof b.id !== 'string' || ids.has(b.id)) return 'edificio imposible';
    ids.add(b.id);
    if (b.bando !== null && !BANDOS.includes(b.bando)) return 'edificio sin dueño válido';
    if ((b.bando === null) !== !!EDIFICIOS[b.tipo].neutral) return 'edificio con dueño equivocado';
    if (!entero(b.fila, 0, FILAS - 1) || !entero(b.columna, 0, COLUMNAS - 1)) return 'edificio fuera del mapa';
    if (!entero(b.pv, 1, 1000) || !entero(b.pvMax, 1, 1000) || b.pv > b.pvMax) return 'vida de edificio imposible';
    if (typeof b.terminado !== 'boolean' || !entero(b.progreso, 0, 100)) return 'obra imposible';
    if (b.produccion !== null && !(b.produccion && UNIDADES[b.produccion.tipo] && entero(b.produccion.restante, 0, 10))) return 'cola imposible';
    if (b.repetir !== null && !UNIDADES[b.repetir]) return 'cola imposible';
    if (b.produccion && !b.terminado) return 'cola en una obra sin terminar';
    const k = `${b.fila},${b.columna}`;
    if (sitios.has(k) || ocupadas.has(k) && b.tipo !== 'torre' && b.tipo !== 'vigia') return 'dos cosas en la misma casilla';
    sitios.add(k);
  }
  for (const b of BANDOS) if (!e.edificios.some((x) => x.bando === b && x.tipo === 'poblado') && !e.ganador) return 'falta un Poblado';
  for (const u of e.unidades) if (u.obra !== null && !e.edificios.some((x) => x.id === u.obra)) return 'unidad con obra que no existe';
  return null;
}

// ---------------------------------------------------------------
// Guardado sobre un almacén (getItem / setItem / removeItem; o null si no hay)
// ---------------------------------------------------------------
export function crearGuardado(almacen, { clave = CLAVE_GUARDADO, alAvisar = () => {} } = {}) {
  let avisadoSinGuardar = false;
  const descartar = (porque) => {
    try { almacen.removeItem(clave); } catch { /* la próxima lectura lo descartará otra vez */ }
    alAvisar(`La partida guardada de Conquista no se podía seguir (${porque}) y se ha descartado.`);
    return null;
  };
  // Lee la partida guardada; devuelve el estado o null si no hay o no sirve.
  function leer() {
    if (!almacen) return null;
    let crudo;
    try { crudo = almacen.getItem(clave); } catch { return null; }
    if (crudo === null || crudo === undefined) return null;
    let datos;
    try { datos = JSON.parse(crudo); } catch { return descartar('el archivo estaba roto'); }
    if (!datos || datos.formato !== FORMATO) return descartar('es de otra versión');
    const motivo = motivoInvalido(datos.estado);
    if (motivo) return descartar(motivo);
    return datos.estado;
  }
  // Guarda un estado firme. Devuelve true si quedó guardado.
  function guardar(estado) {
    if (!almacen) return false;
    const motivo = motivoInvalido(estado);
    if (motivo) { console.error('No se guarda una partida de Conquista no válida:', motivo); return false; }
    try {
      almacen.setItem(clave, JSON.stringify({ formato: FORMATO, guardadaEn: new Date().toISOString(), estado }));
      return true;
    } catch {
      if (!avisadoSinGuardar) { avisadoSinGuardar = true; alAvisar('No se puede guardar la partida en este navegador: seguirás jugando, pero no podrás continuarla luego.'); }
      return false;
    }
  }
  function borrar() { try { almacen?.removeItem(clave); } catch { /* nada que borrar */ } }
  return { leer, guardar, borrar };
}

// Texto corto para «Continuar»: bando, turno y de quién es el turno.
export function descripcionPartida(estado) {
  return { bando: estado.bandoJugador === 'romanos' ? 'Roma' : 'Mexicas', turno: estado.turno, turnoDe: estado.bandoActivo === estado.bandoJugador ? 'tu turno' : 'turno de la máquina' };
}

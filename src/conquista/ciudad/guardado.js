// Guardado de la partida de la ciudad mexica: guarda y lee el estado en un almacén (localStorage en el navegador) con su clave propia
// (no pisa la partida del modo batalla ni la de Conquista), y descarta con una frase clara todo lo que no sirva (JSON roto, números imposibles…).
// Para quién: la pantalla de la ciudad y las pruebas. Módulo: Conquista · ciudad mexica (reglas puras, sin DOM: se prueba con node).
// Fase 14: la carga que lleva cada unidad (`carga`, `puesto`) y el destino `entregar`; las partidas guardadas sin esos campos se completan solas (no cambia la clave).
// Fase 5: también se comprueban `destino`, `tarea` y `cola`.
// Fase 12 (tiempo real): se aceptan decimales en obras, entrenos y mejoras (trocitos de turno) y se valida el reloj `estado.vivo`; al cargar, la partida en tiempo real queda en pausa.
// Solo se guardan estados firmes
// Solo se guardan estados firmes (tras cada orden y al empezar cada turno); si se recarga a mitad de una obra o de un avance de edad,
// el estado ya lo lleva dentro y se continúa justo ahí.
// Fase 9: también se comprueban las mejoras compradas, las que se investigan y los sitios del mapa (las partidas guardadas antes de la fase 9 se completan solas).
// Fase 7: versión 4 del guardado (niebla, lo explorado y los recuerdos del rival se comprueban) y clave nueva.

import {
  LADOS, LADOS_ANTIGUOS, MAPA_VERTICAL, fijarMapa, BANDOS, RECURSOS, UNIDADES, EDIFICIOS, CLAVE_GUARDADO, CLAVE_GUARDADO_ANTERIOR, AVANCES_EDAD, BENDICIONES, CULTOS, EDADES_JUGABLES, MARAVILLA, MEJORAS, SITIOS, CIVILIZACIONES, IA,
} from './datos.js';
import { BONIF_CIV } from './bonif-datos.js';
import { vestir } from './traje.js';
import { transformarCivilizacion } from './transformacion.js';
import { FUENTES_CULTO } from './yacimientos-culto.js';
import { construirMapaVertical } from './mapa.js';

export const FORMATO = 3;
const entero = (n, min = 0, max = 1e6) => Number.isInteger(n) && n >= min && n <= max;
// Fase 12: en tiempo real las obras, los entrenos y las mejoras avanzan a trocitos de turno, así que esas cifras pueden llevar decimales.
const numero = (n, min = 0, max = 1e6) => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
const TERRENOS = new Set(['.', 'B', 'A', 'R']);
const FUENTES = new Set(['bosque', 'silvestre', 'cantera', 'venado', 'guajolote', 'pesca', 'yacimiento', 'cobre', 'oro', ...FUENTES_CULTO]); // las de los yacimientos de los cultos (nodos de tipo `favor`)
const MAX_TURNOS_AVANCE = Math.max(...AVANCES_EDAD.map((a) => a.turnos));

// Fase 15: añade a una partida guardada que aún no los tiene los yacimientos de cobre (3.ª edad) y de oro (4.ª) del mapa (los que caen en una casilla libre de llano). No cambia nada más.
function completarYacimientos(e) {
  if (!Array.isArray(e.nodos) || !Array.isArray(e.mapa) || !Array.isArray(e.edificios) || e.mapa.length !== MAPA_VERTICAL.filas) return; // solo las partidas verticales de antes pueden faltarles el cobre y el oro
  for (const fuente of ['cobre', 'oro']) {
    if (e.nodos.some((n) => n && n.fuente === fuente)) continue;
    for (const n of construirMapaVertical().nodos.filter((x) => x.fuente === fuente)) {
      if (e.mapa[n.fila]?.[n.columna] !== '.' || e.nodos.some((x) => x && x.fila === n.fila && x.columna === n.columna && x.cantidad > 0) || e.edificios.some((b) => b && b.fila === n.fila && b.columna === n.columna)) continue;
      e.nodos.push({ ...n });
    }
  }
}

// Devuelve null si el estado es coherente, o una frase que dice por qué no lo es.
export function motivoInvalido(e) {
  if (!e || typeof e !== 'object') return 'no es una partida';
  if (e.version !== 4 || e.modo !== 'ciudad') return 'versión desconocida';
  if (!BANDOS.includes(e.bandoJugador) || !BANDOS.includes(e.bandoMaquina) || e.bandoJugador === e.bandoMaquina) return 'bandos no válidos';
  if (!BANDOS.includes(e.bandoActivo) || !BANDOS.includes(e.primero)) return 'turno no válido';
  if (e.civs === undefined) e.civs = { [e.bandoJugador]: 'mexica', [e.bandoMaquina]: 'mexica' }; // fase 18: las partidas de antes de Japón son mexicas
  if (e.dificultad !== undefined && !IA.dificultad[e.dificultad]) return 'dificultad imposible'; // sin el campo (guardados viejos): difícil, la máquina de siempre
  if (!e.civs || typeof e.civs !== 'object' || BANDOS.some((b) => !CIVILIZACIONES[e.civs[b]])) return 'civilización imposible';
  if (!entero(e.turno, 1, 100000)) return 'número de turno imposible';
  if (e.ganador !== null && !BANDOS.includes(e.ganador)) return 'ganador no válido';
  if (e.maravilla !== undefined && e.maravilla !== null && !(BANDOS.includes(e.maravilla.bando) && typeof e.maravilla.id === 'string' && typeof e.maravilla.terminado === 'boolean' && numero(e.maravilla.restante, 0, MARAVILLA.turnos))) return 'maravilla imposible'; // fase 15
  // Fase 19: valen el mapa cuadrado nuevo y el vertical de antes (las partidas viejas se cargan con su mapa tal cual).
  if (!Array.isArray(e.mapa) || !(([...Object.values(LADOS), ...LADOS_ANTIGUOS].includes(e.mapa.length) && e.mapa[0]?.length === e.mapa.length) || (e.mapa.length === MAPA_VERTICAL.filas && e.mapa[0]?.length === MAPA_VERTICAL.columnas))) return 'el mapa era de otro tamaño';
  const FILAS = e.mapa.length, COLUMNAS = e.mapa[0].length;
  for (const fila of e.mapa) {
    if (typeof fila !== 'string' || fila.length !== COLUMNAS || [...fila].some((ch) => !TERRENOS.has(ch))) return 'mapa con casillas imposibles';
  }
  if (!entero(e.semilla, 0, 4294967295) || !entero(e.contador, 1, 1e7)) return 'contadores imposibles';
  if (!e.jugadores || typeof e.jugadores !== 'object') return 'faltan los jugadores';
  const formaMigrada = [];
  for (const b of BANDOS) {
    const j = e.jugadores[b];
    if (!j || !Number.isInteger(j.edad) || j.edad < 1 || j.edad > EDADES_JUGABLES) return 'edad imposible';
    if (!j.recursos || RECURSOS.some((r) => !entero(j.recursos[r], 0, 100000))) return 'recursos imposibles';
    if (j.avance !== null && !(j.avance && numero(j.avance.restante, 1e-9, MAX_TURNOS_AVANCE))) return 'avance de edad imposible';
    if (j.avance && j.edad >= EDADES_JUGABLES) return 'avance de edad en la última edad';
    if (typeof e.niebla !== 'boolean') return 'niebla imposible';
    if (!Array.isArray(j.explorado) || j.explorado.length !== FILAS || j.explorado.some((fila) => !Array.isArray(fila) || fila.length !== COLUMNAS || fila.some((v) => v !== 0 && v !== 1))) return 'zona explorada imposible';
    if (!Array.isArray(j.recuerdos) || j.recuerdos.length > 100 || j.recuerdos.some((r) => !r || !EDIFICIOS[r.tipo] || !entero(r.fila, 0, FILAS - 1) || !entero(r.columna, 0, COLUMNAS - 1) || typeof r.id !== 'string')) return 'recuerdos imposibles';
    if (!Array.isArray(j.vistos) || !Array.isArray(j.avisos) || j.avisos.length > 20) return 'avisos imposibles';
    if (j.bendiciones === undefined) j.bendiciones = []; // fase 25: las partidas anteriores no tienen bendiciones ni elección pendiente (nada retroactivo)
    if (j.bendicionPendiente === undefined) j.bendicionPendiente = null;
    if (!Array.isArray(j.bendiciones) || j.bendiciones.length > 3 || j.bendiciones.some((id) => !BENDICIONES[id]) || new Set(j.bendiciones).size !== j.bendiciones.length) return 'bendiciones imposibles';
    if (j.bendicionPendiente !== null && ![2, 3, 4].includes(j.bendicionPendiente)) return 'elección de bendición imposible';
    if (j.culto === undefined) j.culto = null; // los cultos: las partidas anteriores no lo traen; si ya estaban en la 2.ª edad o más, les toca elegir
    if (j.cultoPendiente === 2) j.cultoPendiente = j.culto === null && j.edad >= 3 ? 3 : null; // el culto se elige desde la 3.ª edad (antes, en la 2.ª): la oferta vieja de la 2.ª se retira y se ofrecerá al llegar a la 3.ª
    if (j.cultoPendiente === undefined) j.cultoPendiente = j.culto === null && j.edad >= 3 ? 3 : null;
    if (j.culto !== null && !(typeof j.culto === 'string' && CULTOS[j.culto] && CULTOS[j.culto].civ === (e.civs?.[b] ?? 'mexica'))) return 'culto imposible';
    if (j.cultoPendiente !== null && (j.cultoPendiente !== 3 || j.culto !== null || j.edad < 3)) return 'elección de culto imposible';
    if (j.bonif === undefined) j.bonif = { t1: null, t2: null }; // bonificaciones de civilización: las partidas anteriores no las traen; si ya estaban en la 2.ª edad o más, les toca elegir
    if (j.bonifPendiente === undefined) j.bonifPendiente = j.edad >= 2 && !j.bonif.t1 ? 't1' : j.edad >= 4 && !j.bonif.t2 ? 't2' : null;
    if (!j.bonif || typeof j.bonif !== 'object' || ['t1', 't2'].some((t) => j.bonif[t] !== null && !BONIF_CIV[e.civs?.[b] ?? 'mexica']?.[t]?.some((x) => x.id === j.bonif[t]))) return 'bonificación imposible';
    if (j.bonifPendiente !== null && !(['t1', 't2'].includes(j.bonifPendiente) && j.bonif[j.bonifPendiente] === null)) return 'elección de bonificación imposible';
    if (j.culto !== null && j.recursos.favor === undefined) j.recursos.favor = 0; // el favor del culto (solo existe con culto elegido)
    if (j.recursos.favor !== undefined && !numero(j.recursos.favor, 0, 100000)) return 'favor imposible';
    if (j.heroesCaidos === undefined) j.heroesCaidos = 0;
    if (!entero(j.heroesCaidos, 0, 1000)) return 'héroes caídos imposibles';
    if (j.convertido === undefined) j.convertido = false;
    if (typeof j.convertido !== 'boolean') return 'conversión imposible';
    if (j.forma === undefined) { j.forma = j.convertido && j.culto ? j.culto : null; if (j.forma) formaMigrada.push(b); } // la forma de la civilización (transformacion.js): las partidas de antes del cambio ya convertidas la reciben, y sus soldados se transforman al final de la lectura
    if (j.forma !== null && !(j.forma === j.culto && j.convertido === true)) return 'forma imposible';
    if (j.ritual === undefined) j.ritual = null;
    if (j.ritual !== null && !(j.ritual && typeof j.ritual.edificio === 'string' && numero(j.ritual.restante, 1e-9, 10000) && numero(j.ritual.total, 1, 10000) && j.culto !== null && !j.convertido)) return 'ritual imposible';
    if (j.mejoras === undefined) j.mejoras = [];
    if (!Array.isArray(j.mejoras) || j.mejoras.length > 30 || j.mejoras.some((id) => !MEJORAS[id]) || new Set(j.mejoras).size !== j.mejoras.length) return 'mejoras imposibles';
    if (j.reunion === undefined) j.reunion = null;
    if (j.reunion !== null && !(j.reunion && entero(j.reunion.fila, 0, FILAS - 1) && entero(j.reunion.columna, 0, COLUMNAS - 1) && typeof j.reunion.fijada === 'boolean')) return 'punto de reunión imposible';
  }
  if (e.vivo !== undefined && !(e.vivo && entero(e.vivo.pulso, 0, 1e7) && (e.vivo.primeroDe === null || BANDOS.includes(e.vivo.primeroDe)))) return 'reloj de tiempo real imposible';
  if (e.sitios === undefined) e.sitios = construirMapaVertical().sitios;
  if (!Array.isArray(e.sitios) || e.sitios.length > 16 || e.sitios.some((x) => !x || !SITIOS[x.tipo] || typeof x.id !== 'string' || !entero(x.fila, 0, FILAS - 1) || !entero(x.columna, 0, COLUMNAS - 1) || (x.dueno !== null && !BANDOS.includes(x.dueno)))) return 'sitios imposibles';
  if (!Array.isArray(e.nodos)) return 'reservas imposibles';
  completarYacimientos(e); // fase 15: las partidas de antes de la 3.ª y la 4.ª edad no tienen yacimientos de cobre ni de oro: se les ponen
  if (e.nodos.length > 560) return 'reservas imposibles';
  for (const n of e.nodos) {
    if (!n || !(RECURSOS.includes(n.tipo) || n.tipo === 'favor') || !FUENTES.has(n.fuente) || !entero(n.fila, 0, FILAS - 1) || !entero(n.columna, 0, COLUMNAS - 1) || !entero(n.cantidad, 0, 10000)) return 'reserva imposible';
  }
  if (!Array.isArray(e.unidades) || e.unidades.length > 200 || !Array.isArray(e.edificios) || e.edificios.length > 300) return 'demasiadas unidades o edificios';
  const ocupadas = new Set(), ids = new Set();
  for (const u of e.unidades) {
    if (!u || !UNIDADES[u.tipo] || !BANDOS.includes(u.bando) || typeof u.id !== 'string' || ids.has(u.id)) return 'unidad imposible';
    ids.add(u.id);
    if (!entero(u.fila, 0, FILAS - 1) || !entero(u.columna, 0, COLUMNAS - 1)) return 'unidad fuera del mapa';
    if (!entero(u.pv, 1, 200) || !entero(u.pvMax, 1, 200) || u.pv > u.pvMax) return 'vida imposible';
    if (u.destino === undefined) u.destino = null;
    if (u.tarea === undefined) u.tarea = null;
    if (u.postura === undefined) u.postura = null;
    if (u.volverA === undefined) u.volverA = null;
    if (u.carga === undefined) u.carga = null;
    if (u.puesto === undefined) u.puesto = null;
    if (u.campo === undefined) u.campo = null; // fase 16: el campo o corral que trabaja
    if (u.campo !== null && typeof u.campo !== 'string') return 'campo asignado imposible';
    if (u.pacto !== undefined && (typeof u.pacto !== 'boolean' || (u.pacto && u.tipo !== 'aldeano'))) // fase 3 (pactos): obrero del pacto; solo existe si lo es (las partidas viejas no lo traen y el valor por defecto es «no»)
      return 'obrero del pacto imposible';
    for (const k of ['restoVida', 'restoPacto']) if (u[k] !== undefined && !numero(u[k], 0, 1000)) return 'resto de pacto imposible';
    if (u.cadena === undefined) u.cadena = null; // fase 15: tramos de muro que le quedan por levantar
    if (u.cadena !== null && !(Array.isArray(u.cadena) && u.cadena.length <= 60 && u.cadena.every((id) => typeof id === 'string'))) return 'cadena de obras imposible';
    if (u.carga !== null && !(u.carga && (RECURSOS.includes(u.carga.recurso) || u.carga.recurso === 'favor') && entero(u.carga.cantidad, 0, 1000))) return 'carga imposible';
    if (u.puesto !== null && !(Array.isArray(u.puesto) && u.puesto.length === 2 && u.puesto.every(Number.isInteger))) return 'puesto imposible';
    if (u.postura !== null && u.postura !== 'defender') return 'postura imposible';
    if (u.volverA !== null && !(Array.isArray(u.volverA) && u.volverA.length === 2 && u.volverA.every(Number.isInteger))) return 'tarea anterior imposible';
    if (u.destino && ['perseguir', 'amover'].includes(u.destino.tipo)) {
      const d = u.destino;
      if (d.tipo === 'perseguir' && !(d.objetivo && ['unidad', 'edificio'].includes(d.objetivo.clase) && typeof d.objetivo.id === 'string')) return 'destino imposible';
      if (d.tipo === 'amover' && !(Number.isInteger(d.fila) && Number.isInteger(d.columna))) return 'destino imposible';
      d.metas = [];
    }
    if (u.destino !== null && !(u.destino && ['ir', 'entrenar', 'entregar', 'perseguir', 'amover'].includes(u.destino.tipo) && Array.isArray(u.destino.metas) && u.destino.metas.length < 5)) return 'destino imposible';
    if (u.destino && u.destino.tipo === 'ir' && !(Number.isInteger(u.destino.fila) && Number.isInteger(u.destino.columna))) return 'destino imposible';
    if (u.destino && u.destino.tipo === 'entregar' && (typeof u.destino.edificio !== 'string' || !u.carga)) return 'destino imposible';
    if (u.destino && u.destino.tipo === 'entrenar' && (typeof u.destino.unidadTipo !== 'string' || typeof u.destino.edificio !== 'string')) return 'destino imposible';
    if (u.destino && !u.destino.metas.every((m) => Array.isArray(m) && m.length === 2 && m.every(Number.isInteger))) return 'destino imposible';
    if (u.tarea !== null && typeof u.tarea !== 'string') return 'tarea imposible';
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
    if (!BANDOS.includes(b.bando)) return 'edificio sin dueño válido';
    if (!entero(b.fila, 0, FILAS - 1) || !entero(b.columna, 0, COLUMNAS - 1)) return 'edificio fuera del mapa';
    if (!entero(b.pv, 1, 1000) || !entero(b.pvMax, 1, 1000) || b.pv > b.pvMax) return 'vida de edificio imposible';
    if (typeof b.terminado !== 'boolean' || !numero(b.progreso, 0, 100)) return 'obra imposible';
    if (b.produccion !== null && !(b.produccion && UNIDADES[b.produccion.tipo] && numero(b.produccion.restante, 0, 10))) return 'cola imposible';
    if (b.repetir !== null && !UNIDADES[b.repetir]) return 'cola imposible';
    if ((b.tipo === 'empalizada' || b.tipo === 'puerta') && b.bando && e.jugadores?.[b.bando]) { // fase 16: cada tramo guarda su nivel; las partidas viejas cargan con el de su edad
      if (b.nivel === undefined) b.nivel = e.jugadores[b.bando].edad;
      if (!entero(b.nivel, 1, 4)) return 'nivel de muro imposible';
      if (b.mejora === undefined) b.mejora = null;
      if (b.mejora !== null && !(b.mejora && entero(b.mejora.aNivel, 2, 4) && numero(b.mejora.restante, -1, 10))) return 'mejora de muro imposible';
    }
    if (b.pacto !== undefined && (typeof b.pacto !== 'boolean' || (b.pacto && !(e.jugadores[b.bando]?.convertido && CULTOS[e.jugadores[b.bando].forma]?.via === 'pacto')))) return 'edificio del pacto imposible'; // fase 3 (pactos): edificio levantado por obreros del pacto; solo existe si lo es
    if (b.tipo === 'corral') { if (b.acumulado === undefined) b.acumulado = 0; if (!entero(b.acumulado, 0, 2000)) return 'comida del corral imposible'; } // fase 16: lo que ha criado y nadie ha recogido
    if (b.guarnicion !== undefined) { // v 13-25: obreros refugiados en el edificio principal
      if (b.tipo !== 'principal' || !Array.isArray(b.guarnicion) || b.guarnicion.length > 6) return 'guarnición imposible';
      for (const g of b.guarnicion) if (!g || typeof g.id !== 'string' || ids.has(g.id) || g.tipo !== 'aldeano' || g.bando !== b.bando || !numero(g.pv, 1, 1000)) return 'guarnición imposible';
      for (const g of b.guarnicion) ids.add(g.id);
    }
    if (b.cuantos === undefined) b.cuantos = 0;
    if (!entero(b.cuantos, 0, 100)) return 'cola imposible';
    if (b.produccion && !b.terminado) return 'cola en una obra sin terminar';
    if (b.colaObreros !== undefined && !(Array.isArray(b.colaObreros) && b.colaObreros.length >= 1 && b.colaObreros.length <= 10 && b.produccion && b.colaObreros.every((t) => UNIDADES[t]?.esAldeano))) return 'cola de obreros imposible'; // v 13-33: opcional
    if (b.entrena !== null && b.entrena !== undefined && !(UNIDADES[b.entrena.tipo] && numero(b.entrena.restante, 0, 10) && b.terminado)) return 'entrenamiento imposible';
    if (b.entrena === undefined) b.entrena = null;
    if (b.investiga === undefined) b.investiga = null;
    if (b.investiga !== null && !(b.terminado && b.investiga && MEJORAS[b.investiga.id] && numero(b.investiga.restante, 1e-9, 10))) return 'mejora en marcha imposible';
    if (b.cola === undefined) b.cola = [];
    if (!Array.isArray(b.cola) || b.cola.length > 10 || b.cola.some((it) => !(it && UNIDADES[it.tipo] && numero(it.restante, 0, 10))) || (b.cola.length && !b.entrena)) return 'cola de entrenamiento imposible';
    if (b.reunion !== undefined && !(b.reunion && entero(b.reunion.fila, 0, FILAS - 1) && entero(b.reunion.columna, 0, COLUMNAS - 1))) return 'punto de reunión de edificio imposible'; // v 13-29: opcional; las partidas viejas no lo traen
    if ([b.entrena, ...b.cola].some((it) => it && it.directo !== undefined && typeof it.directo !== 'boolean')) return 'cola de entrenamiento imposible';
    const k = `${b.fila},${b.columna}`;
    if (sitios.has(k) || (ocupadas.has(k) && b.tipo !== 'atalaya')) return 'dos cosas en la misma casilla';
    sitios.add(k);
  }
  for (const b of BANDOS) if (!e.edificios.some((x) => x.bando === b && x.tipo === 'principal') && !e.ganador) return 'falta un edificio principal';
  for (const u of e.unidades) if (u.obra !== null && !e.edificios.some((x) => x.id === u.obra)) return 'unidad con obra que no existe';
  for (const b of formaMigrada) transformarCivilizacion(e, b); // partida vieja ya convertida: sus soldados corrientes pasan a la versión del culto
  return null;
}

// ---------------------------------------------------------------
// Guardado sobre un almacén (getItem / setItem / removeItem; o null si no hay)
// ---------------------------------------------------------------
export function crearGuardado(almacen, { clave = CLAVE_GUARDADO, alAvisar = () => {} } = {}) {
  let avisadoSinGuardar = false;
  const descartar = (porque) => {
    try { almacen.removeItem(clave); } catch { /* la próxima lectura lo descartará otra vez */ }
    alAvisar(`La partida guardada de la ciudad no se podía seguir (${porque}) y se ha descartado.`);
    return null;
  };
  // Lee la partida guardada; devuelve el estado o null si no hay o no sirve.
  function leer() {
    if (!almacen) return null;
    try { for (const k of CLAVE_GUARDADO_ANTERIOR) almacen.removeItem(k); } catch { /* si no se puede borrar la partida vieja, no estorba: tiene otra clave */ }
    let crudo;
    try { crudo = almacen.getItem(clave); } catch { return null; }
    if (crudo === null || crudo === undefined) return null;
    let datos;
    try { datos = JSON.parse(crudo); } catch { return descartar('el archivo estaba roto'); }
    if (!datos || datos.formato !== FORMATO) return descartar('es de otra versión');
    const motivo = motivoInvalido(datos.estado);
    if (motivo) return descartar(motivo);
    fijarMapa(datos.estado.mapa.length, datos.estado.mapa[0].length); // fase 19: las medidas del mapa de esa partida
    vestir(datos.estado.civs[datos.estado.bandoJugador]); // los nombres que se ven son los de la civilización del jugador
    return datos.estado;
  }
  // Guarda un estado firme. Devuelve true si quedó guardado.
  function guardar(estado) {
    if (!almacen) return false;
    const motivo = motivoInvalido(estado);
    if (motivo) { console.error('No se guarda una partida de la ciudad no válida:', motivo); return false; }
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

// Texto corto para «Continuar»: turno y de quién es el turno.
export function descripcionPartida(estado) {
  return { turno: estado.turno, turnoDe: estado.vivo ? 'en tiempo real' : (estado.bandoActivo === estado.bandoJugador ? 'tu turno' : 'turno del rival'), vivo: !!estado.vivo };
}

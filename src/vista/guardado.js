// Guardado de la partida en el dispositivo: guarda el último estado «firme» (nunca a mitad de una
// jugada) en el almacén que se le pasa (en el navegador, localStorage) y lo lee al volver a abrir.
// Lo que se lee se valida y, si no sirve, se descarta sin romper nada.
// Para quién: quien juega (su partida sobrevive a recargar la página) y las pruebas.
// Módulo: vista. No toca el DOM ni `window`: el almacén entra por parámetro, así se prueba con node --test.
// Formato 2 (bloque 2): cada unidad guarda su equipo (arma con calidad y usos, y la mochila). Una partida guardada en el
// formato 1 se migra al leerla: cada unidad recibe su equipo de salida, con aviso.
// Formato 3 (bloque 3, reglamento campaña): solo se escribe cuando la partida es de campaña (niveles y azar). Guarda además el
// reglamento, la semilla y la posición del azar, y de cada unidad su nivel, experiencia, estadísticas y talento. Las partidas
// clásicas se siguen guardando en formato 2 y las guardadas antes (formatos 1 y 2) se leen siempre como clásicas.

import {
  BANDOS, ORDEN_UNIDADES, UNIDADES, FILAS, COLUMNAS, ARMAS, FACULTADES, MOVIMIENTO, MAPA, MAPA_ANTIGUO, EVOLUCION, VOLADOR, CALIDADES, OBJETOS, INVENTARIO,
  NIVELES, ESTADISTICAS, ESTADISTICAS_CAMPANA, TALENTOS, OBJETOS_EVOLUCION,
} from '../reglas/datos.js';
import { azarValido } from '../reglas/azar.js';
import { crearPartidaCampana } from '../reglas/niveles.js';
import { crearPartida } from '../reglas/estado.js';
import { equipoDeSalida, proyeccionArma, puedeEmpunar, sinDesgaste, usosMaximos, tieneObsidiana, datosDeObjeto } from '../reglas/equipo.js';
import { nombreBando } from './fichas.js';

// Versión del formato con el que se escribe en el almacén. Se leen el actual y el anterior (el 1 se migra); otro se descarta.
export const FORMATO_GUARDADO = 2;
const FORMATO_ANTERIOR = 1;
// Formato de las partidas con reglamento campaña (niveles y azar).
export const FORMATO_CAMPANA = 3;
// Clave con la que se guarda en el almacén.
export const CLAVE_GUARDADO = 'tactica.partida';

const MENSAJE_DESCARTADA = 'Se ha descartado una partida guardada que no se podía leer.';
const MENSAJE_MIGRADA = 'Tu partida guardada se ha pasado al mapa nuevo: el río ahora tiene un vado y un puente.';
const MENSAJE_EQUIPO = 'Tu partida guardada se ha pasado al formato nuevo: cada unidad lleva ahora su arma con usos y su parte del reparto de objetos.';
const MENSAJE_OBSIDIANA = 'Tu partida guardada se ha ajustado a la obsidiana mexica: las armas de obsidiana ahora cortan más (+1) y aguantan 10 usos menos.';
const MENSAJE_REGLAMENTO = 'Tu partida guardada era de la versión sin probabilidades de acertar, esquivar y crítico. Ahora esas probabilidades, las estadísticas y los niveles están siempre, así que se ha empezado una partida nueva con las mismas fuerzas, en el nivel 1.';
const MENSAJE_SIN_GUARDAR = 'Este navegador no puede guardar la partida: se juega sin guardar.';

const CATEGORIAS = [...new Set(Object.values(ARMAS).map((a) => a.categoria))];
const FORMAS = Object.keys(MOVIMIENTO);
const TERRENOS = '.BCARVP';
const mismoMapa = (a, b) => a.every((fila, i) => fila === b[i]);
// Números que tiene cada unidad (todos enteros y no negativos).
const NUMERICOS = ['fue', 'def', 'res', 'vel', 'mov', 'alcance', 'alcanceMinimo', 'costeBosque', 'casillasMovidas', 'veteranía', 'capturas'];
const BOOLEANOS = ['movido', 'actuado', 'gemeloUsado', 'equipado', 'intercambiado'];
const tiene = (objeto, clave) => Object.prototype.hasOwnProperty.call(objeto, clave);
const esObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const esEntero = (x, min = 0) => Number.isInteger(x) && x >= min;

// Topes para que una partida guardada manipulada o de otra versión no cuelgue ni rompa la pantalla.
const TURNO_MAXIMO = 9999;            // ninguna partida real se acerca
const CRECIMIENTO_MAXIMO = 30;        // lo máximo que pueden subir las estadísticas por evolucionar
const PUNTOS_MAXIMOS = 999;           // veteranía y capturas
const EVOLUCIONES_MAXIMAS = ORDEN_UNIDADES.length * 2; // cada unidad sube de rango como mucho dos veces
const TEXTO_MAXIMO = 80;              // largo de los nombres que se guardan
// Unidades de partida nueva, para comparar lo guardado con lo que cada unidad puede ser.
const BASE = Object.fromEntries(crearPartida({ bandoJugador: BANDOS[0] }).unidades.map((u) => [u.id, u]));
// Nombres que puede llevar una unidad en cada rango (1, 2 y 3; el 3 solo existe en las líneas míticas).
const nombreDeRango = (tipo, rango) => (rango === 1 ? UNIDADES[tipo].nombre : rango === 2 ? UNIDADES[tipo].evolucion.rango2 : UNIDADES[tipo].evolucion.rango3?.nombre);

// ---------------------------------------------------------------
// Validación: ¿sirve este estado para seguir jugando? Devuelve el motivo o null si está bien.
// ---------------------------------------------------------------

// ¿Puede una unidad de esa forma de moverse estar parada en ese terreno? (el agua solo la voladora y la anfibia;
// la roca nadie; el vado, quien no sea acorazada ni máquina; un volador nunca termina donde dice VOLADOR).
const puedeEstarEn = (forma, codigo) => MOVIMIENTO[forma]?.[codigo] != null && !(forma === 'volador' && VOLADOR.noTerminaEn.includes(codigo));

// Comprueba el equipo de una unidad: el arma equipada (con calidad y usos posibles, de una familia que su clase pueda empuñar
// y igual a `u.arma`), la mochila (como mucho 3 cosas: con el arma, 4 huecos) y sus objetos con usos que existan.
function motivoEquipo(u) {
  const q = u.equipo;
  if (!esObjeto(q) || !esObjeto(q.arma) || !Array.isArray(q.mochila)) return `equipo no válido en ${u.id}`;
  // Una arma (equipada o de la mochila): id y calidad que existen y usos enteros entre 0 y el máximo (null en la magia).
  const armaMal = (a) => !tiene(ARMAS, a.id) || !tiene(CALIDADES, a.calidad) ||
    (sinDesgaste(a.id) ? a.usos !== null : !esEntero(a.usos) || a.usos > usosMaximos(a.id, a.calidad));
  if (armaMal(q.arma)) return `arma no válida en ${u.id}`;
  if (!puedeEmpunar(u, q.arma.id)) return `arma de una familia que ${u.id} no puede llevar`;
  const proyeccion = proyeccionArma(q.arma.id);
  if (u.arma.categoria !== proyeccion.categoria || u.arma.nombre !== proyeccion.nombre || u.arma.facultad !== proyeccion.facultad) return `arma no válida en ${u.id}`;
  if (q.mochila.length > INVENTARIO.huecos - 1) return `más de ${INVENTARIO.huecos} huecos de equipo en ${u.id}`;
  for (const it of q.mochila) {
    if (!esObjeto(it)) return `objeto no válido en ${u.id}`;
    if (it.tipo === 'arma') {
      if (armaMal(it) || ARMAS[it.id].categoria === 'magia') return `arma de la mochila no válida en ${u.id}`;
    } else if (it.tipo === 'objeto') {
      // Los objetos de evolución solo existen en campaña (u.nivel está solo en las unidades de campaña).
      if (!tiene(OBJETOS, it.id) && !(u.nivel !== undefined && tiene(OBJETOS_EVOLUCION, it.id) && OBJETOS_EVOLUCION[it.id].bando === u.bando)) return `objeto no válido en ${u.id}`;
      const max = datosDeObjeto(it.id).usos;
      if (max === null ? it.usos !== null : !esEntero(it.usos, 1) || it.usos > max) return `usos de objeto no válidos en ${u.id}`;
    } else return `objeto no válido en ${u.id}`;
  }
  return null;
}

// ---------------------------------------------------------------
// Campaña (formato 3): lo que tiene que cumplir una partida con niveles y azar para ser posible.
// ---------------------------------------------------------------

// Lo que una unidad puede llevar de más por evolucionar y por talento, además de las subidas de nivel (tope generoso: sirve para
// rechazar lo imposible, no para clavar el valor exacto). Rango 2 + rango 3 (mítico) + talento.
const EXTRA_POSIBLE = { pvMax: 4 + 6 + 4, fue: 2 + 3, mag: 2 + 2, def: 1 + 2, res: 2, vel: 1 + 2, hab: 0, agi: 0, sue: 0 };
const MINIMO_POSIBLE = { pvMax: -2, mag: 0 }; // Canalizar resta 2 de vida máxima

// Estado de campaña: reglamento, azar con semilla, nivel de salida y heridos.
function motivoCampana(e) {
  if (!azarValido(e.azar)) return 'falta el azar de la partida o no es válido';
  if (!NIVELES.inicialesEnSimulacion.includes(e.nivelInicial)) return 'nivel inicial no válido';
  if (!Array.isArray(e.heridos) || e.heridos.length > ORDEN_UNIDADES.length || !e.heridos.every((id) => ORDEN_UNIDADES.includes(id))) return 'lista de heridos no válida';
  if (new Set(e.heridos).size !== e.heridos.length) return 'heridos repetidos';
  if (e.heridos.some((id) => e.unidades?.some((u) => u?.id === id))) return 'una unidad herida sigue en el tablero';
  if (e.azar.pos > 100000000) return 'posición del azar imposible';
  return null;
}

// Una unidad de campaña: nivel 1–50, experiencia, estadísticas que caben en un crecimiento posible, talento y alcance.
function motivoUnidadCampana(u, estado) {
  const base = ESTADISTICAS_CAMPANA[u.id];
  if (!esEntero(u.nivel, 1) || u.nivel > NIVELES.maximo) return `nivel no válido en ${u.id}`;
  if (u.nivel < estado.nivelInicial) return `nivel por debajo del de salida en ${u.id}`;
  if (!esEntero(u.xp) || u.xp >= NIVELES.xpPorNivel || (u.nivel === NIVELES.maximo && u.xp !== 0)) return `experiencia no válida en ${u.id}`;
  if (typeof u.talentoPendiente !== 'boolean') return `talento no válido en ${u.id}`;
  const rolTalentos = TALENTOS[base.rol].filter((t) => !t.pendiente);
  if (u.talento !== null && !rolTalentos.some((t) => t.id === u.talento)) return `talento no válido en ${u.id}`;
  if (u.nivel >= NIVELES.nivelTalento ? (u.talento === null) === !u.talentoPendiente : (u.talento !== null || u.talentoPendiente)) return `talento no válido en ${u.id}`;
  const lineaBase = { pvMax: UNIDADES[u.id].pv, fue: UNIDADES[u.id].fue, mag: base.mag, def: UNIDADES[u.id].def, res: UNIDADES[u.id].res, hab: base.hab, agi: base.agi, vel: UNIDADES[u.id].vel, sue: base.sue };
  let puntos = 0;
  for (const k of ESTADISTICAS) {
    if (!esEntero(u[k])) return `estadísticas no válidas en ${u.id}`;
    const porNivel = (k === 'pvMax' ? NIVELES.pvMaxPorSubida : 1) * (u.nivel - 1);
    const minimo = lineaBase[k] + (MINIMO_POSIBLE[k] ?? 0);
    if (u[k] < minimo || u[k] > lineaBase[k] + porNivel + EXTRA_POSIBLE[k]) return `estadísticas no válidas en ${u.id}`;
    puntos += Math.max(0, u[k] - lineaBase[k]);
  }
  // Cada nivel da como mucho 5 puntos; lo demás solo puede venir de evolucionar o de un talento.
  const extraTotal = Object.values(EXTRA_POSIBLE).reduce((s, x) => s + x, 0);
  if (puntos > NIVELES.puntosMax * (u.nivel - 1) + extraTotal) return `estadísticas que no caben en ningún crecimiento en ${u.id}`;
  if (!esEntero(u.mov) || u.mov < UNIDADES[u.id].mov || u.mov > UNIDADES[u.id].mov + 3) return `movimiento no válido en ${u.id}`;
  const b = BASE[u.id];
  const alcancesOk = (u.alcance === b.alcance && u.alcanceMinimo === b.alcanceMinimo) ||
    (u.talento === 'buen_ojo' && u.alcance === b.alcance + 1 && u.alcanceMinimo === b.alcanceMinimo) ||
    (u.talento === 'alcance' && u.alcance === Math.max(b.alcance, 2) && u.alcanceMinimo === 1);
  if (!alcancesOk) return `alcance no válido en ${u.id}`;
  return null;
}

// Comprueba una unidad guardada: que exista, que esté en el tablero, en una casilla donde se pueda estar,
// y que sus datos sean los de esa unidad (con lo que pueden crecer al evolucionar).
function motivoUnidad(u, estado) {
  if (!u || typeof u !== 'object') return 'una unidad no es un objeto';
  if (!ORDEN_UNIDADES.includes(u.id) || u.tipo !== u.id) return `unidad desconocida: ${u.id}`;
  if (UNIDADES[u.tipo].bando !== u.bando) return `unidad de otro bando: ${u.id}`;
  if (u.bando !== estado.bandoJugador && u.bando !== estado.bandoMaquina) return `bando desconocido en ${u.id}`;
  if (!esEntero(u.fila) || u.fila >= FILAS || !esEntero(u.columna) || u.columna >= COLUMNAS) return `${u.id} está fuera del tablero`;
  if (!puedeEstarEn(u.seMueve, estado.mapa[u.fila][u.columna])) return `${u.id} está en una casilla donde no puede estar`;
  const base = BASE[u.id];
  if (!esEntero(u.rango, 1) || u.rango > 3 || nombreDeRango(u.tipo, u.rango) === undefined) return `rango no válido en ${u.id}`;
  if (u.nombre !== nombreDeRango(u.tipo, u.rango)) return `nombre no válido en ${u.id}`;
  if (u.papel !== base.papel) return `textos no válidos en ${u.id}`;
  if (!esEntero(u.pvMax, 1) || !esEntero(u.pv, 1) || u.pv > u.pvMax) return `PV no válidos en ${u.id}`;
  if (!NUMERICOS.every((k) => esEntero(u[k]))) return `estadísticas no válidas en ${u.id}`;
  if (estado.reglamento === 'campana') {
    const m = motivoUnidadCampana(u, estado);
    if (m) return m;
  } else {
    // Los campos de campaña (nivel, experiencia, habilidades, talento) no existen en una partida clásica.
    if (['nivel', 'xp', 'hab', 'agi', 'sue', 'mag', 'talento', 'talentoPendiente'].some((k) => tiene(u, k))) return `datos de campaña en ${u.id} de una partida clásica`;
    // Las estadísticas solo suben al evolucionar: nunca por debajo de las de partida nueva ni muy por encima.
    for (const k of ['pvMax', 'fue', 'def', 'res', 'vel', 'mov']) {
      if (u[k] < base[k] || u[k] > base[k] + CRECIMIENTO_MAXIMO) return `estadísticas no válidas en ${u.id}`;
    }
    if (u.alcance !== base.alcance || u.alcanceMinimo !== base.alcanceMinimo) return `alcance no válido en ${u.id}`;
  }
  if (u.costeBosque !== base.costeBosque && u.costeBosque !== 1) return `coste de bosque no válido en ${u.id}`;
  if (u.casillasMovidas > FILAS + COLUMNAS || u.veteranía > PUNTOS_MAXIMOS || u.capturas > PUNTOS_MAXIMOS) return `estadísticas no válidas en ${u.id}`;
  if (!BOOLEANOS.every((k) => typeof u[k] === 'boolean')) return `indicadores no válidos en ${u.id}`;
  if (!u.arma || !CATEGORIAS.includes(u.arma.categoria) || typeof u.arma.nombre !== 'string') return `arma no válida en ${u.id}`;
  if (u.arma.facultad !== null && !FACULTADES[u.arma.facultad]) return `facultad no válida en ${u.id}`;
  const motivoDeEquipo = motivoEquipo(u);
  if (motivoDeEquipo) return motivoDeEquipo;
  if (!FORMAS.includes(u.seMueve) || u.seMueve !== base.seMueve) return `forma de moverse no válida en ${u.id}`;
  return null;
}

// Devuelve el motivo por el que el estado guardado no sirve, o null si sirve.
export function motivoInvalido(e) {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return 'no es una partida';
  if (e.version !== 1) return 'es de otra versión';
  if (e.reglamento !== undefined && e.reglamento !== 'campana') return 'reglamento desconocido';
  if (e.reglamento === 'campana') {
    const m = motivoCampana(e);
    if (m) return m;
  } else if (['azar', 'nivelInicial', 'heridos'].some((k) => tiene(e, k))) return 'datos de campaña en una partida clásica';
  if (!BANDOS.includes(e.bandoJugador) || !BANDOS.includes(e.bandoMaquina) || e.bandoJugador === e.bandoMaquina) return 'bandos no válidos';
  if (e.bandoActivo !== e.bandoJugador && e.bandoActivo !== e.bandoMaquina) return 'turno de un bando desconocido';
  if (!esEntero(e.turno, 1) || e.turno > TURNO_MAXIMO) return 'número de turno no válido';
  if (e.ganador !== null) return 'la partida ya estaba terminada';
  if (!Array.isArray(e.mapa) || e.mapa.length !== FILAS) return 'mapa no válido';
  if (!e.mapa.every((fila) => typeof fila === 'string' && fila.length === COLUMNAS && [...fila].every((c) => TERRENOS.includes(c)))) return 'mapa no válido';
  // Vale el mapa actual y el de antes del bloque 1 (se migra al leer): cualquier otro no es de este juego.
  if (!mismoMapa(e.mapa, MAPA) && !mismoMapa(e.mapa, MAPA_ANTIGUO)) return 'mapa distinto del de este juego';
  if (!Array.isArray(e.unidades) || e.unidades.length > ORDEN_UNIDADES.length) return 'lista de unidades no válida';
  const vistos = new Set();
  for (const u of e.unidades) {
    const motivo = motivoUnidad(u, e);
    if (motivo) return motivo;
    if (vistos.has(u.id)) return `unidad repetida: ${u.id}`;
    vistos.add(u.id);
    const casilla = `${u.fila},${u.columna}`;
    if (e.unidades.some((o) => o !== u && `${o.fila},${o.columna}` === casilla)) return `dos unidades en la misma casilla (${casilla})`;
  }
  // Una partida en curso tiene unidades de los dos bandos (si no, ya habría ganador) y, como mucho, un mítico por bando.
  for (const bando of BANDOS) {
    const suyas = e.unidades.filter((u) => u.bando === bando);
    if (suyas.length === 0) return `el bando ${bando} no tiene unidades`;
    if (suyas.filter((u) => u.rango === 3).length > EVOLUCION.miticosPorBando) return `más de un mítico en ${bando}`;
  }
  return null;
}

// Migración del formato 1 al 2: a cada unidad sin equipo se le da el de salida de su clase (arma básica con todos sus usos y
// su parte del reparto) y los dos indicadores de turno. Solo toca unidades que existen en el juego; lo demás lo rechaza la
// validación de siempre. Devuelve true si cambió algo.
function migrarEquipo(estado) {
  if (!esObjeto(estado) || !Array.isArray(estado.unidades)) return false;
  let cambio = false;
  for (const u of estado.unidades) {
    if (!esObjeto(u) || !ORDEN_UNIDADES.includes(u.id) || u.tipo !== u.id || tiene(u, 'equipo')) continue;
    u.equipo = equipoDeSalida(u.tipo);
    u.equipado = false;
    u.intercambiado = false;
    cambio = true;
  }
  return cambio;
}

// Migración de la obsidiana (bloque 3, parte A): una partida guardada antes de encender la obsidiana tiene macuahuitl y
// tepoztopilli con los usos de una arma normal (hasta 40 en las básicas). Ahora su máximo es 10 menos, así que a esas armas
// se les recorta los usos al nuevo máximo. Solo se corrige lo que era legal antes (usos hasta el máximo de su calidad sin
// obsidiana): lo que pase de eso sigue siendo un guardado imposible y la validación lo rechaza. Devuelve true si cambió algo.
function migrarObsidiana(estado) {
  if (!esObjeto(estado) || !Array.isArray(estado.unidades)) return false;
  let cambio = false;
  const recortar = (a) => {
    if (!esObjeto(a) || typeof a.id !== 'string' || !tiene(ARMAS, a.id) || !tiene(CALIDADES, a.calidad) || !tieneObsidiana(a.id)) return;
    const nuevo = usosMaximos(a.id, a.calidad);
    if (esEntero(a.usos) && a.usos > nuevo && a.usos <= CALIDADES[a.calidad].usos) { a.usos = nuevo; cambio = true; }
  };
  for (const u of estado.unidades) {
    if (!esObjeto(u) || !esObjeto(u.equipo)) continue;
    recortar(u.equipo.arma);
    if (Array.isArray(u.equipo.mochila)) for (const it of u.equipo.mochila) if (esObjeto(it) && it.tipo === 'arma') recortar(it);
  }
  return cambio;
}

// Lista de evoluciones guardada (solo nombre, bando y rango). Devuelve la lista o null si no vale.
function evolucionesValidas(lista) {
  if (lista === undefined) return [];
  if (!Array.isArray(lista) || lista.length > EVOLUCIONES_MAXIMAS) return null;
  const ok = lista.every((x) => x && BANDOS.includes(x.bando) && typeof x.nombre === 'string' && x.nombre.length <= TEXTO_MAXIMO && (x.rango === 2 || x.rango === 3));
  return ok ? lista.map((x) => ({ bando: x.bando, nombre: x.nombre, rango: x.rango })) : null;
}

// ---------------------------------------------------------------
// Almacén: lee, escribe y borra. Si el almacén falla, el juego sigue sin guardar y lo dice una sola vez.
// ---------------------------------------------------------------

// Crea el guardado sobre un almacén (objeto con getItem, setItem y removeItem; o null si no hay).
// `alAvisar(texto)` recibe una frase discreta para la persona.
// `migrarAlReglamentoNuevo`: lo usa la pantalla del juego (main.js). Una partida guardada del reglamento antiguo (formatos 1 y 2, sin
// semilla ni niveles) no se sigue tal cual: se cambia por una partida nueva de campaña del mismo bando, en nivel 1, con semilla nueva
// (`semilla()` la da la pantalla) y se avisa a la persona. Sin esta opción (pruebas), esas partidas se leen como siempre.
export function crearGuardado(almacen, { clave = CLAVE_GUARDADO, alAvisar = () => {}, migrarAlReglamentoNuevo = false, semilla = () => 1 } = {}) {
  let sinGuardarAvisado = false;
  // Avisa de que no se puede guardar, pero solo la primera vez.
  function avisarSinGuardar() {
    if (sinGuardarAvisado) return;
    sinGuardarAvisado = true;
    alAvisar(MENSAJE_SIN_GUARDAR);
  }
  // Quita lo guardado que no sirve y avisa. Devuelve null para que quien llama no tenga que pensarlo.
  function descartar() {
    try { almacen.removeItem(clave); } catch { /* si no se puede borrar, la próxima lectura lo descartará de nuevo */ }
    alAvisar(MENSAJE_DESCARTADA);
    return null;
  }

  // Devuelve { estado, evoluciones } de la partida guardada, o null si no hay ninguna válida.
  function leer() {
    if (!almacen) { avisarSinGuardar(); return null; }
    let crudo;
    try { crudo = almacen.getItem(clave); } catch { avisarSinGuardar(); return null; }
    if (crudo === null || crudo === undefined) return null;
    let datos;
    try { datos = JSON.parse(crudo); } catch { return descartar(); }
    if (!datos || typeof datos !== 'object' || (datos.formato !== FORMATO_GUARDADO && datos.formato !== FORMATO_ANTERIOR && datos.formato !== FORMATO_CAMPANA)) return descartar();
    // El formato 3 es solo de campaña y los formatos 1 y 2 son solo clásicos: una mezcla es un guardado imposible.
    if ((datos.formato === FORMATO_CAMPANA) !== (datos.estado?.reglamento === 'campana')) return descartar();
    const migradoEquipo = datos.formato === FORMATO_ANTERIOR && migrarEquipo(datos.estado);
    const migradoObsidiana = migrarObsidiana(datos.estado);
    if (motivoInvalido(datos.estado)) return descartar();
    if (migradoEquipo) alAvisar(MENSAJE_EQUIPO);
    if (migradoObsidiana) alAvisar(MENSAJE_OBSIDIANA);
    if (migrarAlReglamentoNuevo && datos.estado.reglamento !== 'campana') {
      const nueva = crearPartidaCampana({ bandoJugador: datos.estado.bandoJugador, semilla: semilla(), nivelInicial: 1 });
      alAvisar(MENSAJE_REGLAMENTO);
      guardar({ estado: nueva, evoluciones: [] }); // queda guardada ya: así el aviso sale una sola vez
      return { estado: nueva, evoluciones: [] };
    }
    const evoluciones = evolucionesValidas(datos.evoluciones);
    if (!evoluciones) return descartar();
    // Guardado del mapa antiguo (sin vado ni puente): se cambia el mapa por el nuevo. Es seguro porque en el mapa
    // antiguo nadie podía estar parado en las casillas que ahora son vado o puente (eran agua) y el resto no cambia.
    if (!mismoMapa(datos.estado.mapa, MAPA)) {
      datos.estado.mapa = [...MAPA];
      alAvisar(MENSAJE_MIGRADA);
    }
    return { estado: datos.estado, evoluciones };
  }

  // Guarda la partida (solo estados firmes: quien llama se encarga). Devuelve true si quedó guardada.
  function guardar({ estado, evoluciones = [] }) {
    if (!almacen) { avisarSinGuardar(); return false; }
    const motivo = motivoInvalido(estado);
    if (motivo) { console.error('No se guarda una partida no válida:', motivo); return false; }
    try {
      almacen.setItem(clave, JSON.stringify({ formato: estado.reglamento === 'campana' ? FORMATO_CAMPANA : FORMATO_GUARDADO, guardadaEn: new Date().toISOString(), estado, evoluciones }));
      return true;
    } catch {
      // Lleno o bloqueado: se sigue jugando; el aviso sale una sola vez.
      avisarSinGuardar();
      return false;
    }
  }

  // Borra la partida guardada (al terminar, al abandonar o al empezar otra). Nunca lanza error.
  function borrar() {
    if (!almacen) return;
    try { almacen.removeItem(clave); } catch { /* sin almacén no hay nada que borrar */ }
  }

  return { leer, guardar, borrar };
}

// Almacén del navegador: localStorage si se puede LEER. Que no se pueda escribir (cuota llena, modo privado) no
// impide seguir la partida ya guardada: de eso se encarga `guardar`, que avisa una sola vez. Devuelve null si ni leer se puede.
export function almacenDelNavegador(ventana) {
  try {
    const almacen = ventana.localStorage;
    almacen.getItem(CLAVE_GUARDADO);
    return almacen;
  } catch {
    return null;
  }
}

// Texto corto para «Continuar partida»: bando y turno, y de quién es el turno.
export function descripcionPartida({ estado }) {
  return {
    bando: nombreBando(estado.bandoJugador),
    turno: estado.turno,
    turnoDe: estado.bandoActivo === estado.bandoJugador ? 'tu turno' : 'turno de la máquina',
  };
}

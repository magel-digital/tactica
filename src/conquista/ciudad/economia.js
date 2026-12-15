// Economía y paso de los turnos de la ciudad mexica: qué entra al empezar el turno (caza, pesca, maíz, madera, piedra, milpas), cómo avanzan las obras,
// el reclutamiento, la mejora de tropa, el cambio de edad y la cuenta de puntos. Para quién: acciones.js (al terminar turno), la máquina y la pantalla.
// Módulo: Conquista · ciudad mexica (reglas puras, sin pantalla). Todo ocurre AL EMPEZAR el turno de cada bando.
// Fase 5: el trabajo persiste (el obrero recuerda su tarea y, si se agota la reserva, va solo a otra del mismo tipo), los destinos lejanos se caminan solos cada turno,
// la cola de entrenamiento avanza sola y las reservas agotadas renacen pasado un tiempo (`rebrotar`).
// Fase 6: los obreros nuevos salen hacia el punto de reunión y quien acaba una obra vuelve a su tarea; «obreros seguidos» (cola de obreros).
// Fase 9: mejoras de edificios (se investigan y se aplican al empezar el turno), sitios del mapa (se toman y dan su ventaja) y recogida con mejoras.
// Fase 12 (tiempo real): con `estado.vivo` cada llamada a `iniciarTurno` es un pulso y vale 1/pulsosPorTurno de turno (recogida, obras, entrenos, mejoras, edad); la comida del Manantial por fin se suma al almacén.
// Fase 8: una sola regla para recoger (encima o pegado a la fuente).
// Fase 14 (tiempo real): lo que se recoge se lleva a pie a un edificio de entrega (`carga`, `edificioDeEntrega`, destino `entregar`); torre y obras por edad.

import { regeneracionDelPacto, cosechaDeSacerdotes } from './pacto.js';
import {
  BENDICIONES, CULTOS, GRUPOS, ENTRENAMIENTO, PRODUCCION, EDIFICIOS, UNIDADES, MEJORAS, SITIOS, TOMA_SITIO, PUNTOS, TIEMPO_REAL, DESTINO, REPARTO, BRASAS, GUARNICION, DEFENSA_PRINCIPAL, REBROTE, RITUAL, ENTRENAMIENTO_COLA, CREAR_COLA, RECURSOS, TROPA_POR_EDAD, NOMBRE_RECURSO, INAGOTABLE, CAZA, EDADES, BANDOS, ETIQUETA_FUENTE, FUENTES_YACIMIENTO, REPARACION, DESCANSO, CURA, MOLINO, CORRAL_TRABAJO, VOCAB,
} from './datos.js';
import { puedeExplotar, favorExtraDe, NOMBRE_FUENTE_CULTO } from './yacimientos-culto.js';
import {
  casillaExplorada, unidadesDe, edificiosDe, esAldeano, esSoldado, nodoEn, vecinos4, terrenoEn, ponerTerreno, casillaLibreCerca, crearUnidad,
  recursosDe, civDe, puedePagar, poblacion, topePoblacion, edadDe, distancia, pasoHaciaMetas, alcanzables, esVisiblePara, rivalesVisibles, edificioPorId, unidadEn, edificioEn, enMapa, comidaDeMilpa, comidaDeCorral, bonoDe, pvMaxDe, sitiosDe, sitioEn, aceptaEntrega, trabajoDeEdificio, costeDeEdificio, datosAtalaya, datosPrincipal, obreroDeCampo, topeDeCorral, ajustarCoste,
} from './estado.js';

import { planDeMejoraMuro } from './muro.js';
import { tipoTransformado } from './transformacion.js';
import { motivoCerrado, ofreceElCuartel } from './cierre-antiguo.js'; // fase 2: tras convertirse (Saber/Misterio) lo antiguo se cierra y el cuartel ofrece lo del culto

const sumar = (a, b) => { for (const r of RECURSOS) a[r] = (a[r] ?? 0) + (b[r] ?? 0); return a; };

// ---------------------------------------------------------------
// Qué trabaja una unidad donde está (sin cambiar nada)
// ---------------------------------------------------------------

// Fase 8: una sola regla para recoger: la unidad recoge si está ENCIMA de la fuente (cuando se puede pisar) o PEGADA a ella. Así tocar el recurso basta.
const POSICION = { bosque: 'ambas', silvestre: 'ambas', cantera: 'ambas', venado: 'ambas', guajolote: 'ambas', pesca: 'ambas', yacimiento: 'ambas', cobre: 'ambas', oro: 'ambas' };

// ¿Tiene este bando una mina terminada sobre ese yacimiento?
export const tieneMina = (estado, bando, n) => estado.edificios.some((e) => e.tipo === 'mina' && e.terminado && e.bando === bando && e.fila === n.fila && e.columna === n.columna);

// Lo que da por turno una unidad de `bando` en esa fuente (con el factor de la unidad y las mejoras: Cestos grandes y Hachas de piedra pulida).
export function cuantoRinde(estado, bando, fuente, factor = 1) {
  const extra = bonoDe(estado, bando, 'recogida') + (fuente === 'bosque' ? bonoDe(estado, bando, 'recogidaBosque') : 0)
    + (fuente === 'cantera' ? bonoDe(estado, bando, 'recogidaCantera') : 0) + (FUENTES_YACIMIENTO.includes(fuente) ? bonoDe(estado, bando, 'recogidaMineral') : 0)
    + (fuente === 'silvestre' || fuente === 'venado' || fuente === 'guajolote' || fuente === 'pesca' ? bonoDe(estado, bando, 'recogidaComida') : 0) + (fuente === 'pesca' ? bonoDe(estado, bando, 'recogidaPesca') : 0); // fase 24
  return Math.max(1, Math.round(PRODUCCION[fuente] * factor * (1 + extra)));
}

// Devuelve { recurso, fuente, nodo, cuanto } de lo mejor que recoge esta unidad ahora, o null si no recoge nada (o está construyendo).
// Si hay varias fuentes a mano, gana la que más rinde para esa unidad y, a igualdad, la que más reserva tiene.
// Fase 16 (tiempo real): un campo o un corral propio terminado se trabaja como si fuera una reserva: el obrero asignado (`u.campo`) y pegado a él cosecha el maíz (sin fin) o la comida que
// el corral ha ido guardando. `cantidad` del corral es lo guardado (se lee y se escribe en el propio edificio).
export function nodoDeCampo(e) {
  if (e.tipo === 'milpa') return { fila: e.fila, columna: e.columna, tipo: 'comida', fuente: 'milpa', virtual: true, cantidad: INAGOTABLE };
  return { fila: e.fila, columna: e.columna, tipo: 'comida', fuente: 'corral', virtual: true, get cantidad() { return e.acumulado ?? 0; }, set cantidad(v) { e.acumulado = v; } };
}
function recogeDeCampo(estado, u) {
  if (!estado.vivo || !u.campo) return null;
  const e = edificioPorId(estado, u.campo);
  if (!e || e.bando !== u.bando || !e.terminado || (e.tipo !== 'milpa' && e.tipo !== 'corral') || distancia(u, e) !== 1) return null;
  const nodo = nodoDeCampo(e);
  if (e.tipo === 'corral' && !(nodo.cantidad >= CORRAL_TRABAJO.recogerDesde || (u.fuenteCarga === 'corral' && u.carga?.cantidad > 0 && nodo.cantidad > 0))) return null; // espera a que haya bastante
  return { recurso: 'comida', fuente: nodo.fuente, nodo, cuanto: e.tipo === 'milpa' ? comidaDeMilpa(estado, e) : CORRAL_TRABAJO.recogida };
}
export function recursoQueRecoge(estado, u) {
  if (u.obra) return null;
  const decampo = recogeDeCampo(estado, u);
  if (decampo) return decampo;
  const factores = UNIDADES[u.tipo].recoge ?? {};
  const candidatos = [];
  const probar = (n, encima) => {
    if (!n) return;
    const factor = factores[n.fuente];
    if (!factor) return;
    if (FUENTES_YACIMIENTO.includes(n.fuente) && !tieneMina(estado, u.bando, n)) return; // el yacimiento solo rinde con una mina terminada de tu ciudad encima
    if (!puedeExplotar(estado, u.bando, n.fuente)) return; // los yacimientos de un culto (carbón, copal…) solo los trabaja quien se ha transformado a ese culto
    const donde = POSICION[n.fuente];
    if (donde === 'encima' && !encima) return;
    if (donde === 'pegada' && encima) return;
    candidatos.push({ recurso: n.tipo, fuente: n.fuente, nodo: n, cuanto: cuantoRinde(estado, u.bando, n.fuente, UNIDADES[u.tipo].esAldeano ? factor * (1 + bonoDe(estado, u.bando, 'recogidaAldeanos')) : factor) }); // fase 25: Amaterasu
  };
  probar(nodoEn(estado, u.fila, u.columna), true);
  for (const [f, c] of vecinos4(u.fila, u.columna)) probar(nodoEn(estado, f, c), false);
  if (!candidatos.length) return null;
  candidatos.sort((a, b) => b.cuanto - a.cuanto || b.nodo.cantidad - a.nodo.cantidad);
  return candidatos[0];
}

// ---------------------------------------------------------------
// Entrega de lo recogido (fase 14, solo tiempo real)
// ---------------------------------------------------------------
// A qué edificio de entrega iría a llevar su carga (o lo que recoge ahora) esta unidad: el edificio propio TERMINADO que acepte ese recurso (ver ENTREGA) y al que
// se llegue antes POR EL CAMINO REAL (no en línea recta). Si ya está pegada a uno, ese. Si ninguno tiene hueco libre alcanzable ahora, el más cercano en línea recta
// (esperará a que se libere un hueco). null si no recoge nada o no hay ningún edificio que lo acepte. Función pura: no cambia el estado (la pantalla la usa para dibujar la ruta).
export function edificioDeEntrega(estado, u, recurso = u.carga?.recurso ?? recursoQueRecoge(estado, u)?.recurso, fuente = u.carga ? u.fuenteCarga : recursoQueRecoge(estado, u)?.fuente) {
  if (!recurso) return null;
  const candidatos = estado.edificios.filter((e) => e.bando === u.bando && e.terminado && aceptaEntrega(e.tipo, recurso, fuente));
  if (!candidatos.length) return null;
  const pegado = candidatos.find((e) => distancia(e, u) === 1);
  if (pegado) return pegado;
  // Fase 21 (partidas largas): no hace falta el campo entero (hasta coste 60): primero se busca hasta que la entrega más barata es definitiva (g1) y después solo hasta g1 + 3
  // (el molino rebaja 3), que da exactamente los mismos costes en todo lo que puede ganar.
  const metas = candidatos.flatMap((e) => vecinos4(e.fila, e.columna));
  let g1 = Infinity;
  { const { coste: previo } = alcanzables(estado, u, 60, metas); for (const [f, c] of metas) { const g0 = previo.get(`${f},${c}`); if (g0 !== undefined && g0 < g1) g1 = g0; } }
  const { coste } = alcanzables(estado, u, g1 === Infinity ? 60 : Math.min(60, g1 + 3));
  let mejor = null;
  for (const e of candidatos) for (const [f, c] of vecinos4(e.fila, e.columna)) { const g0 = coste.get(`${f},${c}`); const g = g0 === undefined ? g0 : g0 - (e.tipo === 'molino' ? 3 : 0); if (g !== undefined && (!mejor || g < mejor.g)) mejor = { g, e }; } // la casa de molienda paga más: vale la pena un rodeo corto
  return mejor ? mejor.e : candidatos.slice().sort((a, b) => distancia(a, u) - distancia(b, u))[0];
}

// ¿Tiene esta unidad un edificio de entrega para `recurso` pegado a ella? (entonces entrega sin viaje: la mina, o un granero junto a la caza)
const entregaPegada = (estado, u, recurso, fuente = null) => estado.edificios.find((e) => e.bando === u.bando && e.terminado && aceptaEntrega(e.tipo, recurso, fuente) && distancia(e, u) === 1);

// Después de entregar, la unidad vuelve sola a su puesto de recogida; si ya no sirve (agotado u ocupado), va a la reserva más cercana del mismo tipo; si no hay, queda libre.
function volverAlPuesto(estado, u, lineas) {
  const p = u.puesto; u.puesto = null;
  if (p) {
    const [f, c] = p;
    const aqui = u.fila === f && u.columna === c;
    const corralPropio = estado.vivo && u.campo && edificioPorId(estado, u.campo)?.tipo === 'corral' && distancia({ fila: f, columna: c }, edificioPorId(estado, u.campo)) === 1; // fase 24: tras vaciar el corral, vuelve junto a él a esperar a que críe más
    if ((corralPropio || recursoQueRecoge(estado, { ...u, fila: f, columna: c, obra: null })) && (aqui || !unidadEn(estado, f, c))) {
      if (!aqui) u.destino = { tipo: 'ir', fila: f, columna: c, metas: [[f, c]] };
      return;
    }
  }
  if (u.tarea && !buscarSiguienteReserva(estado, u, u.tarea, lineas, limitaReparto(estado, u.bando))) { if (motivoSinReserva === 'lejos') lejosPulso.push(u.tarea); u.tarea = null; }
}

// Un paso de quien lleva su carga: camina hacia el edificio y, al quedar pegado a él, entrega (devuelve { recurso, n }) y se vuelve a su puesto. null si aún no ha entregado.
function pasoDeEntrega(estado, u, lineas) {
  const d = u.destino;
  if (!u.carga || !(u.carga.cantidad > 0)) { u.destino = null; return null; }
  let e = edificioPorId(estado, d.edificio);
  if (!e || !e.terminado || !aceptaEntrega(e.tipo, u.carga.recurso, u.fuenteCarga)) { // lo han derribado: busca otro
    e = edificioDeEntrega(estado, u);
    if (!e) { u.destino = null; return null; }
    d.edificio = e.id; d.fila = e.fila; d.columna = e.columna;
  }
  if (distancia(u, e) !== 1) {
    const paso = pasoHaciaMetas(estado, u, vecinos4(e.fila, e.columna));
    if (!paso) { d.espera = (d.espera ?? 0) + 1; if (d.espera > TIEMPO_REAL.carga.esperaMax) u.destino = null; return null; } // sin hueco libre junto al edificio: espera un poco
    u.fila = paso[0]; u.columna = paso[1]; u.movido = true; u.actuado = true; d.espera = 0;
  }
  if (distancia(u, e) !== 1) return null;
  const dep = { recurso: u.carga.recurso, n: u.carga.cantidad + (e.tipo === 'molino' ? Math.floor(u.carga.cantidad * (MOLINO.bonoPorEdad[Math.min(estado.jugadores[e.bando].edad, 4) - 1] + bonoDe(estado, e.bando, 'molienda')) + 0.5) : 0) }; // la casa de molienda paga más por el maíz
  u.carga = null; u.destino = null;
  volverAlPuesto(estado, u, lineas);
  return dep;
}

// Fase 15 (muro seguido): quien levanta varios tramos seguidos guarda en `u.cadena` los que le faltan. Busca el primero que siga en pie y sin terminar y se lo asigna.
// `desde` (opcional): el tramo de muro que acaba de terminar. Si no le quedan tramos en la cadena, sigue con otro tramo sin terminar y sin obrero de la misma línea
// (muro de una vez: da igual a qué tramo lo mandaran, termina toda la línea en obra).
export function siguienteObra(estado, u, desde = null) {
  while (u.cadena?.length) {
    const id = u.cadena.shift();
    if (estado.edificios.some((e) => e.id === id && e.bando === u.bando && !e.terminado)) { u.obra = id; return true; }
  }
  u.cadena = null;
  if (desde?.tipo === 'empalizada') {
    const ocupado = (o) => estado.unidades.some((w) => w.bando === u.bando && w !== u && ((w.obra === o.id && distancia(w, o) === 1) || w.cadena?.includes(o.id))); // quien ya trabaja en el tramo (o lo tiene en su cadena); el que va de camino no cuenta: puede estar atascado
    const muros = estado.edificios.filter((e) => e.bando === u.bando && (e.tipo === 'empalizada' || e.tipo === 'puerta')), visto = new Set([desde.id]), cola = [desde];
    for (let i = 0; i < cola.length; i += 1) for (const o of muros) {
      if (visto.has(o.id) || Math.max(Math.abs(o.fila - cola[i].fila), Math.abs(o.columna - cola[i].columna)) > 1) continue;
      visto.add(o.id); cola.push(o);
      if (!o.terminado && o.tipo === 'empalizada' && !ocupado(o) && (!o.pacto || u.pacto)) { u.obra = o.id; return true; }
    }
  }
  return false;
}

// Fase 15: curación. Cada unidad propia herida recibe vida de UNA sola fuente por pulso: el sacerdote a `CURA.sacerdote.radio` casillas o menos (o el templo menor terminado
// pegado a ella, más despacio), la que más cure. Las Hierbas de curación suben la cura (efecto `curaSacerdote`). En tiempo real la cura cae cada `cadaPulsos` pulsos; por turnos, en cada turno.
export function aplicarCuras(estado, bando, vivo = !!estado.vivo) {
  const heridas = unidadesDe(estado, bando).filter((u) => u.pv < u.pvMax);
  if (!heridas.length) return 0;
  const sacerdotes = unidadesDe(estado, bando).filter((u) => UNIDADES[u.tipo].noPelea);
  const templos = edificiosDe(estado, bando, 'templo').filter((e) => e.terminado);
  const propios = vivo ? edificiosDe(estado, bando).filter((e) => e.terminado) : [];
  const centros = vivo ? propios.filter((e) => e.tipo === 'principal' || e.tipo === 'templo') : [];
  if (!sacerdotes.length && !templos.length && !propios.length) return 0;
  const mas = 1 + bonoDe(estado, bando, 'curaSacerdote');
  const toca = (c) => !vivo || estado.vivo.pulso % c.cadaPulsos === 0;
  let curadas = 0;
  for (const u of heridas) {
    let mejor = 0;
    const reposo = vivo && !golpeadoHace(estado, u, DESCANSO.sinPelear); // v 13-21: quien no pelea se cura más rápido
    if (toca(CURA.sacerdote) && sacerdotes.some((s) => s !== u && distancia(s, u) <= CURA.sacerdote.radio)) mejor = (vivo ? CURA.sacerdote.pv : CURA.sacerdote.pvTurno) * (reposo ? CURA.reposo : 1);
    if (toca(CURA.templo) && templos.some((t) => distancia(t, u) <= CURA.templo.radio)) mejor = Math.max(mejor, vivo ? CURA.templo.pv : CURA.templo.pvTurno);
    // Descanso (v 13-21): dentro de la ciudad y sin pelear un rato, cura sola despacio (el doble pegada al edificio principal o al templo). Una sola fuente: la que más cure.
    if (reposo && estado.vivo.pulso % DESCANSO.cadaPulsos === 0 && propios.some((e) => distancia(e, u) <= DESCANSO.radioCiudad)) {
      const base = Math.max(1, Math.round(u.pvMax * DESCANSO.fraccion));
      mejor = Math.max(mejor, base * (centros.some((e) => distancia(e, u) <= 1) ? DESCANSO.pegado : 1) / mas);
    }
    const pv = Math.round(mejor * mas);
    if (pv > 0) { u.pv = Math.min(u.pvMax, u.pv + pv); curadas += 1; if (vivo) u.curadoEn = estado.vivo.pulso; }
  }
  return curadas;
}

// ¿Ha recibido un golpe (o ha dado uno) hace poco? `golpe` lo apunta el pulso al cerrarse (ver pulso.js).
export const golpeadoHace = (estado, x, pulsos) => !!estado.vivo && x.golpe !== undefined && estado.vivo.pulso - x.golpe <= pulsos;
// Coste total en madera de reparar un edificio del todo (un 30 % de lo que costó en madera; mínimo fijo si no llevaba madera).
export const costeReparacionMadera = (estado, e) => Math.max(REPARACION.costeMinimo, Math.round((costeDeEdificio(estado, e.bando, e.tipo, !!e.sobreMuro).madera ?? 0) * REPARACION.costeFraccion));
// Motivo por el que ese obrero no puede reparar ese edificio ahora (null si puede).
export function motivoNoReparar(estado, u, e) {
  if (!estado.vivo) return 'Reparar solo se puede con el reloj en marcha.';
  if (!u || !esAldeano(u)) return 'Solo los obreros reparan.';
  if (!e || e.bando !== u.bando) return 'Solo se reparan edificios propios.';
  if (!e.terminado) return 'Una obra sin terminar no se repara: ayuda a construirla.';
  if (e.pv >= e.pvMax) return 'Ese edificio está entero.';
  if (recursosDe(estado, e.bando).madera < 1) return 'Falta madera para reparar.';
  return null;
}
// Reparar: cada obrero con `repara` camina hasta quedar pegado y suma vida; la madera se gasta a medida que se repara (si falta, se para y avisa).
function pasoDeReparacion(estado, bando, propias, lineas) {
  const porEdificio = new Map();
  for (const u of propias) {
    if (!esAldeano(u) || !u.repara) continue;
    const e = estado.edificios.find((x) => x.id === u.repara && x.bando === bando);
    if (!e || !e.terminado || e.pv >= e.pvMax) { u.repara = null; continue; } // entero (o ya no existe): el obrero queda ocioso
    if (distancia(u, e) !== 1) {
      const paso = pasoHaciaMetas(estado, u, vecinos4(e.fila, e.columna));
      if (paso) { u.fila = paso[0]; u.columna = paso[1]; u.movido = true; u.actuado = true; } else u.repara = null;
      continue;
    }
    u.movido = true; u.actuado = true;
    (porEdificio.get(e) ?? porEdificio.set(e, []).get(e)).push(u);
  }
  for (const [e, obreros] of porEdificio) {
    const rec = recursosDe(estado, bando), total = costeReparacionMadera(estado, e);
    const factor = golpeadoHace(estado, e, REPARACION.golpeadoPulsos) ? REPARACION.golpeadoFactor : 1;
    let vida = obreros.length * REPARACION.fraccion * factor * e.pvMax; // vida que se recupera este pulso
    e.reparaCosto = (e.reparaCosto ?? 0) + (vida / e.pvMax) * total;
    const madera = Math.floor(e.reparaCosto + 1e-9);
    if (madera > rec.madera) { for (const u of obreros) u.repara = null; e.reparaCosto = 0; lineas.push(`Falta madera: los obreros dejan de reparar ${EDIFICIOS[e.tipo].etiqueta.toLowerCase()}.`); continue; }
    rec.madera -= madera; e.reparaCosto -= madera;
    e.reparaVida = (e.reparaVida ?? 0) + vida;
    const n = Math.floor(e.reparaVida + 1e-9);
    if (n > 0) { e.pv = Math.min(e.pvMax, e.pv + n); e.reparaVida -= n; }
    if (e.pv >= e.pvMax) { e.reparaVida = 0; e.reparaCosto = 0; for (const u of obreros) u.repara = null; lineas.push(`${EDIFICIOS[e.tipo].etiqueta} reparada.`); }
  }
}

// Un aldeano «parado»: no recoge ni construye, o sea, espera órdenes.
export const aldeanoLibre = (estado, u) => esAldeano(u) && !u.obra && !u.repara && !recursoQueRecoge(estado, u) && !(estado.vivo && u.campo && edificioPorId(estado, u.campo)); // el que espera junto a su corral no está ocioso

// ---------------------------------------------------------------
// Caza controlada y puntos (para el final por turno límite)
// ---------------------------------------------------------------

// Quién controla cada manada con carne: el bando con más unidades a CAZA.radioControl casillas o menos; gana el que tenga más (si hay empate, nadie).
// Devuelve [{ nodo, dueno: bando | null, cuentas: { bando: n } }].
export function controlDeCaza(estado) {
  const salida = [];
  for (const n of estado.nodos) {
    if (n.cantidad <= 0 || (n.fuente !== 'venado' && n.fuente !== 'guajolote')) continue;
    const cuentas = Object.fromEntries(BANDOS.map((b) => [b, 0]));
    for (const u of estado.unidades) if (distancia(u, { fila: n.fila, columna: n.columna }) <= CAZA.radioControl) cuentas[u.bando] += 1;
    const [a, b] = BANDOS;
    salida.push({ nodo: n, dueno: cuentas[a] === cuentas[b] ? null : (cuentas[a] > cuentas[b] ? a : b), cuentas });
  }
  return salida;
}

export function puntos(estado, bando) {
  const edificios = edificiosDe(estado, bando).filter((e) => e.terminado && e.tipo !== 'empalizada' && e.tipo !== 'puerta').length;
  const unidades = unidadesDe(estado, bando);
  const manadas = controlDeCaza(estado).filter((x) => x.dueno === bando).length;
  return (edadDe(estado, bando) - 1) * PUNTOS.porEdad + edificios * PUNTOS.porEdificio
    + unidades.filter(esSoldado).length * PUNTOS.porSoldado + unidades.filter(esAldeano).length * PUNTOS.porAldeano
    + manadas * PUNTOS.porManada;
}
// El mismo cálculo desglosado (para enseñarlo al final): [{ clave, texto, valor }]
export function desglosePuntos(estado, bando) {
  const edificios = edificiosDe(estado, bando).filter((e) => e.terminado && e.tipo !== 'empalizada' && e.tipo !== 'puerta').length;
  const unidades = unidadesDe(estado, bando);
  const manadas = controlDeCaza(estado).filter((x) => x.dueno === bando).length;
  return [
    { clave: 'edad', texto: EDADES[edadDe(estado, bando) - 1], valor: (edadDe(estado, bando) - 1) * PUNTOS.porEdad },
    { clave: 'edificios', texto: `${edificios} edificios`, valor: edificios * PUNTOS.porEdificio },
    { clave: 'poblacion', texto: `${unidades.length} habitantes`, valor: unidades.filter(esSoldado).length * PUNTOS.porSoldado + unidades.filter(esAldeano).length * PUNTOS.porAldeano },
    { clave: 'caza', texto: `${manadas} manadas controladas`, valor: manadas * PUNTOS.porManada },
  ];
}

// ---------------------------------------------------------------
// Reclutar y mejorar: pagar y poner en cola
// ---------------------------------------------------------------
export function faltaTexto(estado, bando, coste) {
  const faltan = Object.entries(coste).map(([r, n]) => [r, n - estado.jugadores[bando].recursos[r]]).filter(([, f]) => f > 0);
  return faltan.length ? `Te faltan ${faltan.map(([r, f]) => `${f} de ${NOMBRE_RECURSO[r]}`).join(' y ')}.` : null;
}
export function costeTexto(coste) {
  const t = Object.entries(coste).map(([r, n]) => `${n} ${NOMBRE_RECURSO[r]}`).join(', ');
  return t || 'gratis';
}

// Motivo (frase en castellano) por el que ese edificio no puede empezar a reclutar ese tipo ahora; null si puede.
export function motivoNoReclutar(estado, edificio, tipo) {
  const def = UNIDADES[tipo];
  const bando = edificio.bando;
  if (!def || def.en !== edificio.tipo) return 'Ese edificio no recluta eso.';
  if (!def.esAldeano) return 'Los soldados se entrenan: manda un obrero a la casa de guerreros.';
  if (!edificio.terminado) return 'La obra aún no está terminada.';
  if (!def.esAldeano && !TROPA_POR_EDAD[edadDe(estado, bando)].includes(tipo)) return 'Aún no se conoce esa tropa: falta avanzar de edad.';
  if (edificio.produccion) return 'Ya está reclutando.';
  if (edificio.tipo === 'principal' && estado.jugadores[bando].avance) return 'El edificio principal está avanzando de edad y no recluta.';
  if (poblacion(estado, bando) >= topePoblacion(estado, bando)) return `Población al tope (${topePoblacion(estado, bando)}): construye una Casa.`;
  if (!puedePagar(estado, bando, def.coste)) return faltaTexto(estado, bando, def.coste);
  return null;
}

// v 13-33: COLA DE OBREROS del edificio principal. Mientras ya está creando uno, cada toque en «Crear obrero» añade otro detrás (hasta CREAR_COLA en total, contando el que está en marcha).
// Se paga y se reserva la población en el momento del toque (igual que la cola de los cuarteles). `edificio.colaObreros` es una lista de tipos y solo existe si se usa.
export const enColaObreros = (edificio) => (edificio.produccion ? 1 : 0) + (edificio.colaObreros?.length ?? 0);
export function motivoNoEncolar(estado, edificio, tipo) {
  const def = UNIDADES[tipo];
  const bando = edificio.bando;
  if (!def || def.en !== edificio.tipo) return 'Ese edificio no recluta eso.';
  if (!def.esAldeano) return 'Los soldados se entrenan: manda un obrero a la casa de guerreros.';
  if (!edificio.terminado) return 'La obra aún no está terminada.';
  if (!edificio.produccion) return 'No está creando nada: se encarga sin cola.';
  if (enColaObreros(edificio) >= CREAR_COLA) return `La cola está llena (${CREAR_COLA} en total).`;
  if (edificio.tipo === 'principal' && estado.jugadores[bando].avance) return 'El edificio principal está avanzando de edad y no recluta.';
  if (poblacion(estado, bando) >= topePoblacion(estado, bando)) return `Población al tope (${topePoblacion(estado, bando)}): construye una Casa.`;
  if (!puedePagar(estado, bando, def.coste)) return faltaTexto(estado, bando, def.coste);
  return null;
}
// Paga ya y deja la unidad esperando detrás de la que está en marcha.
export function encolarReclutar(estado, edificio, tipo) {
  const motivo = motivoNoEncolar(estado, edificio, tipo);
  if (motivo) throw new Error(motivo);
  for (const [r, n] of Object.entries(UNIDADES[tipo].coste)) recursosDe(estado, edificio.bando)[r] -= n;
  (edificio.colaObreros ??= []).push(tipo);
}

// ---------------------------------------------------------------
// Entrenar: un obrero entra en el edificio, paga el coste y sale convertido tras N turnos (mientras tanto no trabaja)
// ---------------------------------------------------------------
// Quién puede entrar ahora en ese edificio para convertirse en `tipo`: los obreros y, si la unidad se puede reentrenar, también los soldados de la
// unidad anterior (más barato). Deben estar pegados al edificio o llegar este turno a una casilla libre pegada a él.
// Devuelve [{ obrero, desde, reentrena }] (desde es null si ya está pegado; «obrero» es la unidad que entra, sea del oficio que sea).
export function obrerosParaEntrenar(estado, edificio, tipo = null, lejos = false) {
  const re = tipo ? UNIDADES[tipo]?.reentrena : null;
  const lista = [];
  for (const u of unidadesDe(estado, edificio.bando).filter((x) => esAldeano(x) || (re && x.tipo === re.de))) {
    if (u.actuado) continue;
    const reentrena = !esAldeano(u);
    if (Math.abs(u.fila - edificio.fila) + Math.abs(u.columna - edificio.columna) === 1) { lista.push({ obrero: u, desde: null, reentrena }); continue; }
    if (u.movido) continue;
    const { coste } = alcanzables(estado, u);
    let mejor = null;
    for (const [f, c] of vecinos4(edificio.fila, edificio.columna)) { const g = coste.get(`${f},${c}`); if (g !== undefined && (!mejor || g < mejor.g)) mejor = { g, d: [f, c] }; }
    if (mejor) { lista.push({ obrero: u, desde: mejor.d, reentrena }); continue; }
    if (lejos && pasoHaciaMetas(estado, u, vecinos4(edificio.fila, edificio.columna))) lista.push({ obrero: u, desde: null, reentrena, lejos: true }); // llegará caminando en los turnos siguientes
  }
  return lista;
}

// Coste y turnos de entrenar `tipo` según de dónde venga quien entra.
export const costeDeEntrenar = (tipo, reentrena, estado = null, bando = null) => ajustarCoste(estado, bando, tipo, reentrena && UNIDADES[tipo].reentrena ? UNIDADES[tipo].reentrena.coste : UNIDADES[tipo].coste); // con el recargo del héroe caído y la rebaja de soldados
export const turnosDeEntrenar = (tipo, reentrena, estado = null, bando = null) => {
  let base = reentrena && UNIDADES[tipo].reentrena ? UNIDADES[tipo].reentrena.turnos : UNIDADES[tipo].turnos;
  if (estado && bando && UNIDADES[tipo].en === 'guerreros' && bonoDe(estado, bando, 'entrenarRapido')) base = Math.max(1, Math.round(base * (1 - bonoDe(estado, bando, 'entrenarRapido')))); // Orden de los guerreros
  if (estado && bando && !UNIDADES[tipo].esAldeano && bonoDe(estado, bando, 'entrenarSoldados')) base = Math.max(0.5, base * (1 - bonoDe(estado, bando, 'entrenarSoldados'))); // fase 25: Huitzilopochtli, Marte, Hachiman: sin redondear (el tiempo puede llevar decimales)
  return estado && bando && sitiosDe(estado, bando, 'templo').length ? Math.max(1, base - SITIOS.templo.menosTurnos) : base; // el Templo antiguo acorta el entrenamiento (mínimo 1 turno)
};

// Motivo por el que ese edificio no puede empezar a entrenar ese tipo ahora (null si puede). `reentrena`: se paga el precio de reentrenar.
// No mira si hay quien llegue: eso lo dice obrerosParaEntrenar.
// Lo que hace falta para que ese edificio ofrezca esa unidad (edificio, obra terminada, civilización y edad); null si la ofrece. Es la primera parte de motivoNoEntrenar y de motivoNoCrear.
function motivoDeOferta(estado, edificio, tipo) {
  const def = UNIDADES[tipo];
  const bando = edificio.bando;
  const fila = def && def.en !== edificio.tipo ? ENTRENAMIENTO[edificio.tipo]?.find((f) => f.unidad === tipo) : null; // v 13-25: la unidad mágica también se entrena en el edificio de la magia, desde la edad de su fila
  const enCuartel = !!def && ofreceElCuartel(estado, bando, edificio.tipo, tipo); // el cuartel del culto ofrece sus soldados
  if (!def || def.esAldeano || (def.en !== edificio.tipo && !fila && !enCuartel)) return 'Ese edificio no entrena eso.';
  const cerrado = motivoCerrado(estado, bando, tipo); // la tropa corriente ya no se entrena tras convertirse
  if (cerrado) return cerrado;
  if (!edificio.terminado) return 'La obra aún no está terminada.';
  if (def.civ) { if (civDe(estado, bando) !== def.civ) return 'Esa tropa es de otra civilización: la tuya no puede entrenarla.'; if (edadDe(estado, bando) < def.edad) return 'Aún no se conoce esa tropa: falta avanzar de edad.'; } // unidad especial de una civilización (fase 28)
  else if (fila ? edadDe(estado, bando) < fila.edad : !TROPA_POR_EDAD[edadDe(estado, bando)].includes(tipo)) return 'Aún no se conoce esa tropa: falta avanzar de edad.';
  if (def.culto) { // los cultos: solo quien eligió ese culto, y el héroe y la criatura solo uno a la vez (vivo o en cola)
    if (estado.jugadores[bando].culto !== def.culto) return 'Esa tropa es de otro culto: el tuyo no puede entrenarla.';
    if (def.unico && (estado.unidades.filter((x) => x.bando === bando && x.tipo === tipo).length + edificiosDe(estado, bando).filter((e) => e.entrena?.tipo === tipo || e.cola?.some((i) => i.tipo === tipo)).length >= (def.criatura ? CULTOS[def.culto]?.criatura?.max ?? 1 : 1))) return def.heroe ? 'Ya tienes a tu héroe.' : 'Ya tienes a tu criatura.';
  }
  return null;
}
// Motivo por el que ese edificio no puede empezar a entrenar ese tipo ahora (null si puede). `reentrena`: se paga el precio de reentrenar.
// No mira si hay quien llegue: eso lo dice obrerosParaEntrenar.
export function motivoNoEntrenar(estado, edificio, tipo, reentrena = false) {
  const oferta = motivoDeOferta(estado, edificio, tipo);
  if (oferta) return oferta;
  if (edificio.entrena && (edificio.cola?.length ?? 0) >= ENTRENAMIENTO_COLA) return `La cola está llena (${ENTRENAMIENTO_COLA} esperando).`;
  const coste = costeDeEntrenar(tipo, reentrena, estado, edificio.bando);
  if (!puedePagar(estado, edificio.bando, coste)) return faltaTexto(estado, edificio.bando, coste);
  return null;
}

// v 13-29: CREAR tropa directamente en el edificio militar (sin obrero que entre). Cuesta lo que costaba el obrero más lo que costaba convertirlo (misma suma de siempre),
// ocupa población desde que se encarga y entra en la misma cola del edificio (hasta CREAR_COLA en total); sale junto al edificio y, si el edificio tiene punto de reunión, va allí.
export const costeDeCrear = (tipo, estado = null, bando = null) => ajustarCoste(estado, bando, tipo, Object.fromEntries(Object.entries(sumar({}, UNIDADES.aldeano.coste)).map(([r]) => [r, (UNIDADES.aldeano.coste[r] ?? 0) + (UNIDADES[tipo].coste[r] ?? 0)]).concat(Object.keys(UNIDADES[tipo].coste).filter((r) => !(r in UNIDADES.aldeano.coste)).map((r) => [r, UNIDADES[tipo].coste[r]])).filter(([, n]) => n > 0)));
export const turnosDeCrear = (tipo, estado = null, bando = null) => turnosDeEntrenar(tipo, false, estado, bando);
export const enColaDe = (edificio) => (edificio.entrena ? 1 : 0) + (edificio.cola?.length ?? 0);
export function motivoNoCrear(estado, edificio, tipo) {
  const oferta = motivoDeOferta(estado, edificio, tipo);
  if (oferta) return oferta;
  const bando = edificio.bando;
  if (enColaDe(edificio) >= CREAR_COLA) return `La cola está llena (${CREAR_COLA} en total).`;
  if (poblacion(estado, bando) >= topePoblacion(estado, bando)) return `Población al tope (${topePoblacion(estado, bando)}): construye una Casa.`;
  const coste = costeDeCrear(tipo, estado, bando);
  if (!puedePagar(estado, bando, coste)) return faltaTexto(estado, bando, coste);
  return null;
}
// Paga y pone la unidad en la cola del edificio (entrena si no hay nadie; si no, espera). `de: 'aldeano'` hace que cuente (tiempo, vistas) como cualquier otra; `directo` la distingue al cancelar.
export function crearEnEdificio(estado, e, tipo) {
  const motivo = motivoNoCrear(estado, e, tipo);
  if (motivo) throw new Error(motivo);
  const pagado = costeDeCrear(tipo, estado, e.bando);
  for (const [r, n] of Object.entries(pagado)) recursosDe(estado, e.bando)[r] -= n;
  const item = { tipo, restante: turnosDeCrear(tipo, estado, e.bando), de: 'aldeano', directo: true, pagado };
  if (!e.entrena) e.entrena = item; else (e.cola ??= []).push(item);
}
// Lo que se devuelve al cancelar un elemento de la cola: lo pagado (si lo creó el edificio, el coste completo; si entró un obrero o un soldado, lo de siempre).
export const costePagadoDe = (it) => it.pagado ?? (it.directo ? costeDeCrear(it.tipo) : costeDeEntrenar(it.tipo, it.de !== 'aldeano')); // lo que se pagó de verdad (con recargo y rebaja)

// Adónde va una unidad recién creada que no es obrero: la casilla del punto de reunión del edificio (o, si no se puede pisar, la libre más cercana a ella). Sin punto, se queda.
function mandarSoldadoAReunion(estado, u, r) {
  if (!r) return;
  if (pisableMeta(estado, r.fila, r.columna)) { if (u.fila !== r.fila || u.columna !== r.columna) u.destino = { tipo: 'ir', fila: r.fila, columna: r.columna, metas: metasDe(estado, r.fila, r.columna) }; return; }
  let mejor = null;
  for (let f = r.fila - 6; f <= r.fila + 6; f += 1) for (let c = r.columna - 6; c <= r.columna + 6; c += 1) {
    if (!pisableMeta(estado, f, c) || unidadEn(estado, f, c)) continue;
    const d = Math.abs(f - r.fila) + Math.abs(c - r.columna);
    if (!mejor || d < mejor.d) mejor = { d, f, c };
  }
  if (mejor) u.destino = { tipo: 'ir', fila: mejor.f, columna: mejor.c, metas: [[mejor.f, mejor.c]] };
}
// Ascenso (v 13-22): el ascenso barato de una unidad (`reentrena` en ENTRENAMIENTO) hecho visible. Devuelve null si esa unidad no tiene ascenso para su civilización, o
// { tipo, coste, edificio (el terminado más cercano que puede ahora, o null), motivo (null si se puede; si no, por qué no) }.
export function ascensoDe(estado, u) {
  if (!u || esAldeano(u)) return null;
  const civ = civDe(estado, u.bando);
  for (const [clave, filas] of Object.entries(ENTRENAMIENTO)) for (const f of filas) {
    if (f.reentrena?.de !== u.tipo || (f.civ && f.civ !== civ) || (UNIDADES[f.unidad].civ && UNIDADES[f.unidad].civ !== civ)) continue;
    const coste = f.reentrena.coste;
    const edificios = edificiosDe(estado, u.bando, clave).filter((e) => e.terminado).sort((a, b) => distancia(a, u) - distancia(b, u));
    if (!edificios.length) return { tipo: f.unidad, coste, edificio: null, motivo: `No tienes ${EDIFICIOS[clave].etiqueta.toLowerCase()} terminado.` };
    let motivo = null;
    for (const e of edificios) {
      const m = motivoNoEntrenar(estado, e, f.unidad, true) ?? (obrerosParaEntrenar(estado, e, f.unidad, true).some((o) => o.obrero.id === u.id) ? null : 'No puede llegar hasta allí.');
      if (!m) return { tipo: f.unidad, coste, edificio: e, motivo: null };
      motivo ??= m;
    }
    return { tipo: f.unidad, coste, edificio: null, motivo };
  }
  return null;
}
// Además de lo anterior, hace falta alguien que llegue: la frase de por qué no hay nadie (null si hay alguien).
export function motivoNoHayObrero(estado, edificio, tipo = null) {
  return obrerosParaEntrenar(estado, edificio, tipo, true).length ? null : 'Ningún obrero libre llega hasta allí este turno: acércalo.';
}

// Un obrero (o soldado a reentrenar) entra en el edificio: paga, desaparece del mapa y entrena o se pone en la cola. Lanza Error con una frase si no se puede.
export function entrarAEntrenar(estado, e, u, tipo) {
  const reentrena = !esAldeano(u);
  const motivo = motivoNoEntrenar(estado, e, tipo, reentrena);
  if (motivo) throw new Error(motivo);
  const pagado = costeDeEntrenar(tipo, reentrena, estado, e.bando);
  for (const [r, n] of Object.entries(pagado)) recursosDe(estado, e.bando)[r] -= n;
  estado.unidades = estado.unidades.filter((x) => x.id !== u.id);
  const item = { tipo, restante: turnosDeEntrenar(tipo, reentrena, estado, e.bando), de: u.tipo, pagado };
  if (!e.entrena) e.entrena = item; else (e.cola ??= []).push(item);
}

// ---------------------------------------------------------------
// Destinos lejanos y trabajo persistente
// ---------------------------------------------------------------
const GRUPO = { venado: 'caza', guajolote: 'caza' };
const grupoDe = (fuente) => GRUPO[fuente] ?? fuente;
const pisableMeta = (estado, f, c) => enMapa(f, c) && ['.', 'B'].includes(terrenoEn(estado, f, c)) && !edificioEn(estado, f, c);
// Casillas donde acabar para ir a (f, c): ella misma si se puede pisar; si no, las pisables pegadas.
export function metasDe(estado, f, c) {
  if (pisableMeta(estado, f, c)) return [[f, c]];
  return vecinos4(f, c).filter(([a, b]) => pisableMeta(estado, a, b));
}

// Da el paso de este turno hacia el destino de la unidad. Devuelve 'llego' | 'sigue' | 'parada'.
function darPasoDeDestino(estado, u, lineas) {
  const d = u.destino;
  const enemigo = rivalesVisibles(estado, u.bando).find((x) => esSoldado(x) && distancia(x, u) <= DESTINO.radioEnemigo);
  if (enemigo) { u.destino = null; lineas.push('Una unidad se ha parado: hay enemigos a la vista.'); return 'parada'; }
  const llegado = d.tipo === 'entrenar' ? (edificioPorId(estado, d.edificio) && distancia(u, edificioPorId(estado, d.edificio)) === 1) : d.metas.some(([f, c]) => f === u.fila && c === u.columna);
  if (!llegado) {
    const metas = d.tipo === 'entrenar' ? vecinos4(edificioPorId(estado, d.edificio)?.fila ?? -1, edificioPorId(estado, d.edificio)?.columna ?? -1) : d.metas;
    const paso = pasoHaciaMetas(estado, u, metas);
    if (!paso && d.espera > 0) { d.espera -= 1; return 'sigue'; } // v 13-30: rodeado por los de su grupo: espera a que se abra un hueco
    if (!paso) { u.destino = null; lineas.push('Una unidad se ha parado: ya no hay camino hasta su destino.'); return 'parada'; }
    if (d.espera !== undefined) d.espera = GRUPOS.esperaPulsos; // avanza: la espera vuelve a empezar
    u.fila = paso[0]; u.columna = paso[1]; u.movido = true; u.actuado = true;
  }
  const ya = d.tipo === 'entrenar' ? distancia(u, edificioPorId(estado, d.edificio)) === 1 : d.metas.some(([f, c]) => f === u.fila && c === u.columna);
  if (!ya) return 'sigue';
  if (d.tipo === 'entrenar') {
    const e = edificioPorId(estado, d.edificio);
    u.destino = null;
    try { entrarAEntrenar(estado, e, u, d.unidadTipo); lineas.push(`Ha entrado a entrenar ${UNIDADES[d.unidadTipo].nombre.toLowerCase()}.`); } catch (err) { lineas.push(`No ha podido entrar a entrenar: ${err.message.charAt(0).toLowerCase()}${err.message.slice(1)}`); }
    return 'llego';
  }
  u.destino = null;
  return 'llego';
}
export const darPasoDestino = darPasoDeDestino;

// v 13-23: ¿se le pone límite de distancia a quien busca otra reserva? Solo a los jugadores (no a la máquina que mueve ese bando) en tiempo real.
const limitaReparto = (estado, bando) => !!estado.vivo && !(estado.vivo.ia ?? []).includes(bando);
// Cuando se agota lo que recogía, busca la reserva más cercana del mismo tipo, segura y alcanzable, y manda allí a la unidad. true si encontró una.
// v 13-23: con `limitar` (solo obreros de un jugador, en tiempo real) la reserva tiene que estar explorada y a `REPARTO.lejos` casillas o menos de un edificio propio que acepte lo que da;
// si hay reservas pero todas quedan más lejos, no va (la unidad se queda libre) y `motivoSinReserva` queda en 'lejos' para avisar al jugador. La máquina no limita.
let sinTareaPulso = 0; // v 13-24: obreros de un jugador que acabaron algo sin tener a qué volver, en este pulso
let motivoSinReserva = null, lejosPulso = []; // lejosPulso: de qué fuente se quedó sin trabajo cada obrero en este pulso (se avisa junto, una vez)
function buscarSiguienteReserva(estado, u, fuente, lineas, limitar = false) {
  motivoSinReserva = null;
  const { coste } = alcanzables(estado, u, 60);
  let mejor = null, hayLejos = false;
  for (const n of estado.nodos.filter((x) => x.cantidad > 0 && grupoDe(x.fuente) === grupoDe(fuente))) {
    if (FUENTES_YACIMIENTO.includes(n.fuente) && !tieneMina(estado, u.bando, n)) continue;
    if (rivalesVisibles(estado, u.bando).some((x) => esSoldado(x) && distancia(x, n) <= DESTINO.radioSeguro)) continue;
    if (limitar && (!casillaExplorada(estado, u.bando, n.fila, n.columna)
      || !estado.edificios.some((e) => e.bando === u.bando && e.terminado && aceptaEntrega(e.tipo, n.tipo, n.fuente) && distancia(e, n) <= REPARTO.lejos))) { hayLejos = true; continue; }
    for (const [f, c] of [[n.fila, n.columna], ...vecinos4(n.fila, n.columna)]) {
      if (!pisableMeta(estado, f, c) || !coste.has(`${f},${c}`)) continue;
      if (unidadEn(estado, f, c) && !(f === u.fila && c === u.columna)) continue;
      if (recursoQueRecoge(estado, { ...u, fila: f, columna: c })?.nodo !== n) continue;
      const g = coste.get(`${f},${c}`);
      if (!mejor || g < mejor.g) mejor = { g, f, c };
    }
  }
  if (!mejor) { if (hayLejos) motivoSinReserva = 'lejos'; return false; }
  u.destino = { tipo: 'ir', fila: mejor.f, columna: mejor.c, metas: [[mejor.f, mejor.c]] };
  if (!(mejor.f === u.fila && mejor.c === u.columna)) darPasoDeDestino(estado, u, lineas);
  return true;
}

// Quien levantó o ayudó en una obra y antes recogía algo, vuelve solo allí cuando la obra se termina (queda con destino; si ya no se puede, se queda libre).
function volverASuTarea(estado, u) {
  if (!u.volverA) { // si no recogía nada antes: el de un jugador se queda donde está, ocioso, y se avisa (v 13-24); el de la máquina va al punto de reunión como siempre
    if (limitaReparto(estado, u.bando)) sinTareaPulso += 1; else mandarAlPuntoDeReunion(estado, u, []);
    return;
  }
  const [f, c] = u.volverA;
  u.volverA = null;
  if (u.fila !== f || u.columna !== c) u.destino = { tipo: 'ir', fila: f, columna: c, metas: [[f, c]] };
}

// El obrero recién salido del edificio principal va ya con tarea: al punto de reunión que fijó el jugador o, por defecto, a la misma clase de recurso
// que el último obrero que mandó. Si no hay reserva segura de ese tipo, sale libre.
function mandarAlPuntoDeReunion(estado, u, lineas) {
  const r = estado.jugadores[u.bando].reunion;
  if (!r) return;
  const nodo = nodoEn(estado, r.fila, r.columna);
  if (nodo && nodo.cantidad > 0 && buscarSiguienteReserva(estado, u, nodo.fuente, [])) return; // el más cercano a su salida, del mismo tipo
  if (!nodo && r.fijada && pisableMeta(estado, r.fila, r.columna)) { u.destino = { tipo: 'ir', fila: r.fila, columna: r.columna, metas: metasDe(estado, r.fila, r.columna) }; return; }
  if (!nodo && r.fijada) { // v 13-26: punto sobre agua, roca o un edificio: va a la casilla libre más cercana a él
    let mejor = null;
    for (let f = r.fila - 6; f <= r.fila + 6; f += 1) for (let c = r.columna - 6; c <= r.columna + 6; c += 1) {
      if (!pisableMeta(estado, f, c) || unidadEn(estado, f, c)) continue;
      const d = Math.abs(f - r.fila) + Math.abs(c - r.columna);
      if (!mejor || d < mejor.d) mejor = { d, f, c };
    }
    if (mejor) { u.destino = { tipo: 'ir', fila: mejor.f, columna: mejor.c, metas: [[mejor.f, mejor.c]] }; return; }
  }
  lineas.push('El punto de reunión ya no tiene reserva: el obrero nuevo sale libre.');
}

// Al empezar cada ronda nueva: las reservas agotadas hace tiempo renacen (la casilla tiene que estar libre de edificios).
export function rebrotar(estado) {
  for (const n of estado.nodos) {
    const t = REBROTE.turnos[n.fuente];
    if (!t || n.cantidad > 0 || n.agotadoEn == null || estado.turno - n.agotadoEn < t) continue;
    const terreno = REBROTE.terreno[n.fuente];
    if (edificioEn(estado, n.fila, n.columna)) continue;
    if (terreno === 'R' && unidadEn(estado, n.fila, n.columna)) continue;
    if (terreno) ponerTerreno(estado, n.fila, n.columna, terreno);
    n.cantidad = Math.max(1, Math.round(n.max * REBROTE.fraccion)); n.agotadoEn = null;
  }
}

// `masSeguidos`: cuántos más se encargan detrás de este (cola de obreros: sale uno por turno). true = tantos como se pueda (hasta 99).
export function empezarReclutar(estado, edificio, tipo, masSeguidos) {
  const def = UNIDADES[tipo];
  for (const [r, n] of Object.entries(def.coste)) recursosDe(estado, edificio.bando)[r] -= n;
  edificio.produccion = { tipo, restante: def.turnos };
  const mas = masSeguidos === true ? 99 : Math.max(0, Number(masSeguidos) || 0);
  edificio.cuantos = mas;
  edificio.repetir = mas > 0 ? tipo : null;
}

// ---------------------------------------------------------------
// Sitios del mapa (fase 9): quién puede tomar cada uno
// ---------------------------------------------------------------
// ¿Hay un enemigo de `bando` pegado al sitio (a TOMA_SITIO.distanciaEnemigo casillas o menos)? Entonces no se puede tomar.
export const sitioDisputado = (estado, bando, x) => estado.unidades.some((o) => o.bando !== bando && distancia(o, x) <= TOMA_SITIO.distanciaEnemigo);
// Al empezar el turno de `bando`: toma los sitios que tiene ocupados desde el turno anterior sin enemigos pegados. Devuelve [{ id, tipo, antes, fila, columna }].
function tomarSitios(estado, bando, lineas) {
  const tomados = [];
  for (const x of estado.sitios ?? []) {
    const encima = unidadEn(estado, x.fila, x.columna);
    const puede = !!encima && encima.bando === bando && x.dueno !== bando && !sitioDisputado(estado, bando, x);
    if (estado.vivo) { // tiempo real: hay que aguantar encima un turno entero de pulsos, sin enemigos pegados
      if (!puede) { if (x.toma?.bando === bando) x.toma = null; continue; }
      x.toma = { bando, n: (x.toma?.bando === bando ? x.toma.n : 0) + 1 };
      if (x.toma.n < TIEMPO_REAL.pulsosPorTurno) continue;
      x.toma = null;
    } else if (!puede) continue;
    const antes = x.dueno;
    x.dueno = bando;
    tomados.push({ id: x.id, tipo: x.tipo, antes, fila: x.fila, columna: x.columna });
    lineas.push(`Has tomado el ${SITIOS[x.tipo].nombre}.`);
    if (antes) estado.registro[antes].push(`Has perdido el ${SITIOS[x.tipo].nombre}: lo ha tomado la ciudad rival.`);
  }
  return tomados;
}

// ---------------------------------------------------------------
// Al empezar el turno de un bando
// ---------------------------------------------------------------

// Hace todo lo que pasa al empezar el turno de `bando` y devuelve su resumen:
// { bando, turno, entra: {comida, madera, piedra, mineral}, lineas: [texto…], atacado: [texto…], edadNueva: número | null }
export function iniciarTurno(estado, bando) {
  const entra = Object.fromEntries(RECURSOS.map((r) => [r, 0]));
  let favorCosechado = 0; // el recurso del culto que sacan los obreros de sus yacimientos (va a `recursos.favor`, no a `entra`)
  const abonar = (recurso, n, fuente) => { if (recurso === 'favor') favorCosechado += n; else { entra[recurso] += n; favorCosechado += favorExtraDe(estado, bando, fuente, n); } }; // el oro del Pacto japonés y el cobre del Saber romano también dan favor
  const lineas = [];
  lejosPulso = []; sinTareaPulso = 0;
  // Fase 12 (tiempo real): un pulso vale 1/pulsosPorTurno de turno. `k` es esa fracción (1 en el modo por turnos) y `porPulso` reparte una cifra por turno
  // en cantidades enteras: guarda el resto en `dueno[clave]` y entrega el entero cuando se completa (así los recursos siempre son números enteros).
  const vivo = !!estado.vivo, k = vivo ? 1 / TIEMPO_REAL.pulsosPorTurno : 1;
  const porPulso = (dueno, clave, valor) => { if (!vivo) return valor; dueno[clave] = (dueno[clave] ?? 0) + valor * k; const n = Math.floor(dueno[clave] + 1e-9); dueno[clave] -= n; return n; };
  const propias = unidadesDe(estado, bando);
  const jugador = estado.jugadores[bando];
  let edadNueva = null;

  // Las unidades vuelven a poder moverse y actuar.
  for (const u of propias) { u.movido = false; u.actuado = false; u.casillasMovidas = 0; u.origen = null; if (u.aturdido > 0) { u.movido = true; u.actuado = true; } } // fase 25: el aturdido por el trueno no hace nada

  // 0a. Sitios del mapa: quien ha pasado un turno completo encima de uno (sin enemigos pegados) lo toma; si era del rival, lo pierde. Se mira antes de que nadie se mueva.
  const sitiosTomados = tomarSitios(estado, bando, lineas);

  // 0. Los aldeanos que iban andando hacia su obra siguen su camino; al llegar trabajan este mismo turno.
  for (const u of propias) {
    if (!esAldeano(u) || !u.obra) continue;
    const obra = estado.edificios.find((x) => x.id === u.obra && !x.terminado);
    if (!obra || distancia(u, obra) === 1) continue;
    const paso = pasoHaciaMetas(estado, u, vecinos4(obra.fila, obra.columna));
    if (paso) { u.fila = paso[0]; u.columna = paso[1]; u.movido = true; u.actuado = true; }
    if (paso && distancia(u, obra) === 1) lineas.push(`Un obrero ha llegado a la obra de ${EDIFICIOS[obra.tipo].etiqueta.toLowerCase()}.`);
  }

  // 0b. Quien tiene un destino lejano (ir a un recurso, a una casa de entrenamiento…) da su paso; al llegar, trabaja o entra este mismo turno.
  const recogidas = [];
  for (const u of propias.filter((x) => x.destino && ['ir', 'entrenar', 'entregar'].includes(x.destino.tipo) && !x.obra)) {
    if (u.destino.tipo !== 'entregar') { darPasoDeDestino(estado, u, lineas); continue; }
    const dep = pasoDeEntrega(estado, u, lineas); // fase 14: quien lleva su carga camina al edificio de entrega y, al llegar, suma lo que traía
    if (dep) { abonar(dep.recurso, dep.n, u.fuenteCarga); recogidas.push({ unidad: u.id, fila: u.fila, columna: u.columna, recurso: dep.recurso, n: dep.n }); }
  }

  // 1. Obras: cada aldeano que sigue junto a su obra suma un turno de trabajo.
  for (const e of edificiosDe(estado, bando).filter((x) => !x.terminado)) {
    let obreros = propias.filter((u) => esAldeano(u) && u.obra === e.id && distancia(u, e) === 1);
    if (e.sinPagar && obreros.length) { // muro de una vez: el tramo se cobra cuando llega el primer obrero; sin recursos espera (con aviso una vez) y sigue solo
      const coste = costeDeEdificio(estado, bando, e.tipo, !!e.sobreMuro);
      if (puedePagar(estado, bando, coste)) { for (const [r, n] of Object.entries(coste)) recursosDe(estado, bando)[r] -= n; e.sinPagar = false; e.avisado = false; }
      else { obreros = []; if (!e.avisado) { e.avisado = true; lineas.push(`El muro espera recursos: ${faltaTexto(estado, bando, coste) ?? 'faltan materiales'}. Los obreros seguirán solos en cuanto lleguen.`); } }
    }
    e.progreso += obreros.length * k;
    if (e.progreso >= trabajoDeEdificio(estado, bando, e.tipo, !!e.sobreMuro) - 1e-9) {
      e.terminado = true;
      e.pv = e.pvMax;
      for (const u of propias) if (u.obra === e.id) { u.obra = null; if (!siguienteObra(estado, u, e)) volverASuTarea(estado, u); } // quien acaba una obra sigue con el siguiente tramo de su muro o vuelve solo a lo que hacía antes
      lineas.push(`${EDIFICIOS[e.tipo].etiqueta} terminada.`);
    } else if (!obreros.length && !vivo) {
      lineas.push(`La obra de ${EDIFICIOS[e.tipo].etiqueta.toLowerCase()} está parada: no hay obreros trabajando.`);
    }
  }
  for (const u of propias) if (u.obra && !estado.edificios.some((e) => e.id === u.obra && !e.terminado)) { u.obra = null; if (!siguienteObra(estado, u)) u.volverA = null; }
  for (const u of propias) if (!u.obra && u.cadena?.length && esAldeano(u)) siguienteObra(estado, u); // la obra que tenía se derribó: sigue con el próximo tramo

  // 1c. Reparaciones (v 13-21, solo tiempo real): el obrero camina hasta quedar pegado al edificio dañado y le devuelve vida poco a poco, gastando madera.
  if (vivo) pasoDeReparacion(estado, bando, propias, lineas);

  // 2. Recolección: cada unidad junto a una fuente produce sola. Las reservas se agotan (el bosque y la cantera vaciados pasan a llano; la pesca no se agota).
  const agotadas = [], sinReserva = [], lejos = lejosPulso;
  const agotar = (u, r) => { // la reserva se vacía: el bosque y la cantera pasan a llano y se apunta cuándo, para que renazca
    if (['bosque', 'cantera'].includes(r.fuente) && terrenoEn(estado, r.nodo.fila, r.nodo.columna) !== '.') ponerTerreno(estado, r.nodo.fila, r.nodo.columna, '.');
    agotadas.push(r.fuente); r.nodo.agotadoEn = estado.turno;
  };
  // Fase 14 (tiempo real): el obrero va llenando su carga y, llena (o agotada la fuente), la lleva a pie al edificio de entrega. Pegado a uno que acepte lo que recoge
  // (la mina, o un granero junto a la caza), entrega sin viaje, como siempre.
  const cosechaViva = (u) => {
    if (u.destino?.tipo === 'entregar') return; // va de camino a entregar: no recoge
    const r = recursoQueRecoge(estado, u);
    if (!r) return;
    u.tarea = r.fuente; // se acuerda de lo que recogía: si se agota, irá solo a otra reserva del mismo tipo
    const cap = TIEMPO_REAL.carga.max;
    const pegado = entregaPegada(estado, u, r.recurso, r.fuente);
    if (pegado) {
      if (u.carga && u.carga.recurso !== r.recurso) u.carga = null; // otra cosa distinta: la carga de antes se pierde
      const cuanto = r.fuente === 'corral' ? r.nodo.cantidad : Math.min(porPulso(u, 'cosecha', Math.min(r.cuanto, r.nodo.cantidad)), r.nodo.cantidad); // el corral se vacía entero
      if (r.nodo.cantidad < INAGOTABLE) r.nodo.cantidad -= cuanto;
      abonar(r.recurso, cuanto, r.fuente);
      if (pegado.tipo === 'molino') entra[r.recurso] += porPulso(u, 'molienda', r.cuanto * (MOLINO.bonoPorEdad[Math.min(estado.jugadores[bando].edad, 4) - 1] + bonoDe(estado, bando, 'molienda')));
      if (cuanto > 0) recogidas.push({ unidad: u.id, fila: u.fila, columna: u.columna, recurso: r.recurso, n: cuanto });
    } else {
      if (!u.carga || u.carga.recurso !== r.recurso) u.carga = { recurso: r.recurso, cantidad: 0 }; // si recoge otra cosa, la carga de antes se pierde
      if (!u.carga.cantidad) u.fuenteCarga = r.fuente; // de dónde viene lo que lleva (la casa de molienda solo recibe el de los campos)
      if (r.fuente === 'corral') { // fase 24: quien pasa por el corral se lleva TODA la carne guardada de una vez (no solo lo que cabe en una carga normal)
        const todo = r.nodo.cantidad;
        if (todo > 0) { u.carga.cantidad += todo; r.nodo.cantidad = 0; }
      } else if (u.carga.cantidad < cap) {
        const dado = porPulso(u, 'cosecha', Math.min(r.cuanto * TIEMPO_REAL.carga.factor, r.nodo.cantidad));
        const toma = Math.min(dado, cap - u.carga.cantidad, r.nodo.cantidad);
        if (dado > toma) u.cosecha = (u.cosecha ?? 0) + (dado - toma); // lo que no cabe en la carga se queda para el siguiente pulso
        if (r.nodo.cantidad < INAGOTABLE) r.nodo.cantidad -= toma;
        u.carga.cantidad += toma;
      }
    }
    const llena = !!u.carga && u.carga.cantidad >= cap;
    const vaciada = !!r.nodo.virtual && r.nodo.cantidad <= 0; // el corral sin nada guardado: entrega y espera
    const agotada = r.nodo.cantidad <= 0 && !r.nodo.virtual;
    if (agotada) agotar(u, r);
    if (u.carga?.cantidad > 0 && (llena || agotada || vaciada)) {
      const e = edificioDeEntrega(estado, u, u.carga.recurso);
      if (e) { u.puesto = [u.fila, u.columna]; u.destino = { tipo: 'entregar', edificio: e.id, fila: e.fila, columna: e.columna, metas: [], espera: 0 }; return; }
    }
    if (agotada && !buscarSiguienteReserva(estado, u, r.fuente, lineas, limitaReparto(estado, bando))) { u.tarea = null; (motivoSinReserva === 'lejos' ? lejos : sinReserva).push(r.fuente); }
  };
  for (const u of propias) {
    if (vivo) { cosechaViva(u); continue; }
    const r = recursoQueRecoge(estado, u);
    if (!r) continue;
    u.tarea = r.fuente; // se acuerda de lo que recogía: si se agota, irá solo a otra reserva del mismo tipo
    const cuanto = Math.min(porPulso(u, 'cosecha', Math.min(r.cuanto, r.nodo.cantidad)), r.nodo.cantidad);
    if (r.nodo.cantidad < INAGOTABLE) r.nodo.cantidad -= cuanto;
    abonar(r.recurso, cuanto, r.fuente);
    if (r.nodo.cantidad <= 0) {
      agotar(u, r);
      if (!buscarSiguienteReserva(estado, u, r.fuente, lineas)) { u.tarea = null; sinReserva.push(r.fuente); }
    }
  }
  if (agotadas.length) {
    const nombre = { bosque: 'madera', cantera: 'piedra', silvestre: 'comida', venado: 'caza', guajolote: 'caza', yacimiento: VOCAB.yacimiento, cobre: 'cobre', oro: 'oro', ...NOMBRE_FUENTE_CULTO };
    lineas.push(`Se ha agotado ${agotadas.length === 1 ? 'una reserva' : `${agotadas.length} reservas`} de ${[...new Set(agotadas.map((t) => nombre[t]))].join(' y ')}: ${sinReserva.length ? 'no queda otra del mismo tipo: hay gente libre.' : lejos.length ? 'las que quedan están lejos.' : 'sigue solo hacia la siguiente.'}`);
  }

  // 3. Campos, chinampas y corrales terminados: comida fija, sin obrero.
  if (!vivo) {
    for (const e of edificiosDe(estado, bando, 'milpa').filter((x) => x.terminado)) entra.comida += porPulso(e, 'cosecha', comidaDeMilpa(estado, e));
    for (const e of edificiosDe(estado, bando, 'corral').filter((x) => x.terminado)) entra.comida += porPulso(e, 'cosecha', comidaDeCorral(estado, e));
  } else { // fase 16: el maíz lo cosecha un obrero (ver `recogeDeCampo`); el corral cría solo y guarda comida hasta su tope para que alguien la recoja
    for (const e of edificiosDe(estado, bando, 'corral').filter((x) => x.terminado)) e.acumulado = Math.min(topeDeCorral(estado, e), (e.acumulado ?? 0) + porPulso(e, 'cria', comidaDeCorral(estado, e)));
  }

  // 3b. Manantiales tuyos: comida fija cada turno (la toma de arriba ya cuenta). Fase 12: antes se sumaba DESPUÉS de guardar lo recogido y la comida
  // del manantial salía en el resumen pero no llegaba al almacén; ahora se suma antes y llega de verdad.
  if (bonoDe(estado, bando, 'tributo')) for (const r of RECURSOS) entra[r] += porPulso(jugador, `tributo${r}`, bonoDe(estado, bando, 'tributo')); // Tributo (4.ª edad)
  if (jugador.culto) jugador.recursos.favor = (jugador.recursos.favor ?? 0) + porPulso(jugador, 'favorCulto', edificiosDe(estado, bando).filter((x) => x.terminado && EDIFICIOS[x.tipo]?.culto).length * (CULTOS[jugador.culto]?.favorPorEdificio ?? RITUAL.favorPorTurno)); // el favor del culto: sube con sus edificios
  entra.comida += porPulso(jugador, 'cosechaManantial', sitiosDe(estado, bando, 'manantial').length * SITIOS.manantial.comida);
  sumar(jugador.recursos, entra);
  if (favorCosechado) jugador.recursos.favor = (jugador.recursos.favor ?? 0) + favorCosechado;
  sumar(jugador.cosechado, entra);

  // 3c. Mejoras en marcha: cada edificio que investiga avanza un turno; al acabar, la mejora ya es de todo el bando.
  const mejorasListas = [];
  for (const e of edificiosDe(estado, bando).filter((x) => x.terminado && x.investiga)) {
    e.investiga.restante -= k;
    if (e.investiga.restante > 1e-9) continue;
    const id = e.investiga.id;
    e.investiga = null;
    if (!jugador.mejoras.includes(id)) jugador.mejoras.push(id);
    mejorasListas.push(id);
    lineas.push(`Mejora lista: ${MEJORAS[id].nombre}.`);
    for (const tipo of ['empalizada', 'atalaya', 'puerta', 'principal']) for (const m of edificiosDe(estado, bando, tipo)) { const nuevo = pvMaxDe(estado, bando, tipo, m.nivel ?? null); if (nuevo !== m.pvMax && (tipo === 'empalizada' || m.terminado)) { m.pv += nuevo - m.pvMax; m.pvMax = nuevo; } } // el Muro reforzado y la Gran muralla alcanzan también a lo ya hecho
  }

  // 3a. Toda la muralla de una vez: los tramos que esperaban recursos para subir de nivel se cobran en cuanto se puede (avisa una vez de que esperan).
  const enEspera = edificiosDe(estado, bando).filter((x) => x.mejoraEspera);
  for (const x of enEspera) {
    const plan = (x.mejoraEspera = false, planDeMejoraMuro(estado, x));
    if (!plan) { x.avisadoMejora = false; continue; }
    if (puedePagar(estado, bando, plan.coste)) { for (const [r, n] of Object.entries(plan.coste)) recursosDe(estado, bando)[r] -= n; x.mejora = { restante: plan.turnos, aNivel: plan.hasta }; x.avisadoMejora = false; }
    else { x.mejoraEspera = true; if (!x.avisadoMejora) { x.avisadoMejora = true; lineas.push(`La mejora de la muralla espera recursos: ${faltaTexto(estado, bando, plan.coste) ?? 'faltan materiales'}.`); } }
  }

  // 3b. Fase 16: la mejora de muros y puertas en marcha: al acabar, el tramo sube de nivel (más vida y otro dibujo).
  for (const e of edificiosDe(estado, bando).filter((x) => x.mejora)) {
    e.mejora.restante -= k;
    if (e.mejora.restante > 1e-9) continue;
    e.nivel = e.mejora.aNivel; e.mejora = null;
    const nuevo = pvMaxDe(estado, bando, e.tipo, e.nivel);
    e.pv = Math.min(nuevo, e.pv + (nuevo - e.pvMax)); e.pvMax = nuevo;
    lineas.push(`${EDIFICIOS[e.tipo].etiqueta} mejorada: ${EDIFICIOS[e.tipo].nombre[e.nivel - 1].toLowerCase()}.`);
  }

  // 4. Avance de edad en el edificio principal.
  if (jugador.avance) {
    jugador.avance.restante -= k;
    if (jugador.avance.restante <= 1e-9) {
      jugador.avance = null;
      jugador.edad += 1;
      edadNueva = jugador.edad;
      for (const e of edificiosDe(estado, bando)) { // los edificios se vuelven más sólidos: pv máximo nuevo y la diferencia, curada
        const nuevo = pvMaxDe(estado, bando, e.tipo, e.nivel ?? null); // fase 16: muros y puertas no suben solos de nivel
        e.pv += nuevo - e.pvMax;
        e.pvMax = nuevo;
      }
      lineas.push(`Tu pueblo entra en la ${EDADES[jugador.edad - 1]}.`);
      if (jugador.edad === 2 || jugador.edad === 4) jugador.bonifPendiente = jugador.edad === 2 ? 't1' : 't2'; // las bonificaciones de civilización: una de 3 al llegar a la 2.ª y otra al llegar a la 4.ª
      if (jugador.edad === 3 && !jugador.culto) jugador.cultoPendiente = 3; // los cultos sustituyen a las bendiciones: al llegar a la 3.ª edad se ofrece transformarse en uno de los tres cultos o seguir con la civilización común (una sola oferta; elegir más tarde sigue valiendo)
    }
  }

  // 5. Reclutamiento: lo pedido sale junto a su edificio; con «seguir reclutando» se pide otra.
  for (const e of edificiosDe(estado, bando).filter((x) => x.terminado && x.produccion)) {
    e.produccion.restante -= k;
    if (e.produccion.restante > 1e-9) continue;
    const sitio = casillaLibreCerca(estado, e);
    if (!sitio) { e.produccion.restante = 0; lineas.push(`No hay sitio libre junto a ${EDIFICIOS[e.tipo].etiqueta.toLowerCase()} para que salga ${UNIDADES[e.produccion.tipo].nombre.toLowerCase()}.`); continue; }
    const tipo = e.produccion.tipo;
    const nueva = crearUnidad(estado, tipo, bando, sitio);
    e.produccion = null;
    lineas.push(`Ha salido ${UNIDADES[tipo].nombre.toLowerCase()}.`);
    if (esAldeano(nueva)) mandarAlPuntoDeReunion(estado, nueva, lineas);
    if (e.colaObreros?.length) { // v 13-33: lo ya pagado y esperando en la cola empieza (sin cobrar otra vez)
      const siguiente = e.colaObreros.shift();
      if (!e.colaObreros.length) delete e.colaObreros;
      e.produccion = { tipo: siguiente, restante: UNIDADES[siguiente].turnos };
    } else if (e.repetir && e.cuantos > 0) {
      const motivo = motivoNoReclutar(estado, e, e.repetir);
      if (motivo) { lineas.push(`La cola de ${UNIDADES[e.repetir].nombre.toLowerCase()} se ha parado: ${motivo.charAt(0).toLowerCase()}${motivo.slice(1)}`); e.repetir = null; }
      else empezarReclutar(estado, e, e.repetir, e.cuantos - 1);
    } else if (e.repetir) { e.repetir = null; e.cuantos = 0;
    }
  }

  // 5b. Entrenamiento: el obrero que está dentro sale convertido cuando se cumplen los turnos.
  for (const e of edificiosDe(estado, bando).filter((x) => x.terminado && x.entrena)) {
    e.entrena.restante -= k;
    if (e.entrena.restante > 1e-9) continue;
    const sitio = casillaLibreCerca(estado, e);
    if (!sitio) { e.entrena.restante = 0; lineas.push(`No hay sitio libre junto a ${EDIFICIOS[e.tipo].etiqueta.toLowerCase()} para que salga ${UNIDADES[e.entrena.tipo].nombre.toLowerCase()}.`); continue; }
    const tipo = tipoTransformado(estado, bando, e.entrena.tipo), directo = !!e.entrena.directo; // tras el ritual, lo que se entrena en los edificios de siempre sale ya transformado
    const salida = crearUnidad(estado, tipo, bando, sitio);
    if (directo) mandarSoldadoAReunion(estado, salida, e.reunion); // v 13-29: la tropa creada en el edificio va a su punto de reunión
    e.entrena = e.cola?.shift() ?? null; // el siguiente de la cola empieza
    lineas.push(`Ha terminado de entrenar: ${UNIDADES[tipo].nombre.toLowerCase()}.`);
  }

  // 5c. Curación (fase 15): los sacerdotes y el templo menor devuelven vida a las unidades propias heridas.
  aplicarCuras(estado, bando, vivo);
  cosechaDeSacerdotes(estado, bando); // fase 3 (mexica · pacto): el sacerdote pegado al altar del cenote cosecha almas
  regeneracionDelPacto(estado, bando); // fase 3 (pactos): las unidades del pacto dentro de su zona se regeneran despacio

  // 5d. La Maravilla (fase 15): terminada y en pie, cuenta atrás de los turnos de su dueño; a cero, gana. Si cae (o la obra se derriba), se acaba la cuenta.
  const mar = estado.maravilla;
  if (mar && mar.bando === bando) {
    const e = edificioPorId(estado, mar.id);
    if (!e) estado.maravilla = null;
    else if (e.terminado) {
      if (!mar.terminado) { mar.terminado = true; lineas.push('¡Tu Maravilla está terminada! Que aguante en pie y ganarás.'); estado.registro[bando === 'turquesa' ? 'granate' : 'turquesa'].push('¡El rival ha terminado su Maravilla! Derríbala antes de que se acabe la cuenta atrás.'); }
      mar.restante -= k;
      if (mar.restante <= 1e-9 && !estado.ganador) { mar.restante = 0; estado.ganador = bando; estado.motivoFin = 'maravilla'; lineas.push('Tu Maravilla ha aguantado: ¡has ganado!'); }
    }
  }

  const disparos = [];
  // 6. Las atalayas terminadas disparan solas al enemigo visible más débil que tengan a tiro.
  for (const t of edificiosDe(estado, bando, 'atalaya').filter((x) => x.terminado)) {
    if (vivo) { t.espera = Math.max(0, (t.espera ?? 0) - 1); if (t.espera > 0) continue; } // tiempo real: dispara una vez cada `cadenciaAtalaya` pulsos
    const disparo = datosAtalaya(estado, bando); // fase 14: en tiempo real, según la edad (torre de vigía de madera en la 1.ª)
    const blancos = estado.unidades.filter((x) => x.bando !== bando && distancia(x, t) <= disparo.alcance + bonoDe(estado, bando, 'alcanceAtalaya') && esVisiblePara(estado, x, bando)).sort((a, b) => a.pv - b.pv);
    if (!blancos.length) continue;
    if (vivo) t.espera = TIEMPO_REAL.cadenciaAtalaya;
    for (const blanco of blancos.slice(0, disparo.tiros ?? 1)) { // la torre de la 4.ª edad dispara a dos enemigos a la vez
      blanco.pv -= disparo.dano;
    const nombre = UNIDADES[blanco.tipo].nombre.toLowerCase();
    if (blanco.pv <= 0) { estado.unidades = estado.unidades.filter((x) => x.id !== blanco.id); lineas.push(`Tu atalaya ha derribado a ${nombre} enemigo.`); estado.registro[blanco.bando].push(`Un ${nombre} cayó bajo los disparos de una atalaya enemiga.`); }
    else { lineas.push(`Tu atalaya ha disparado a ${nombre} enemigo (−${disparo.dano}).`); estado.registro[blanco.bando].push(`Un ${nombre} recibió ${disparo.dano} de daño de una atalaya enemiga.`); }
    disparos.push({ desde: [t.fila, t.columna], hacia: [blanco.fila, blanco.columna] });
    }
  }

  // 6b. v 13-23 (solo tiempo real): el edificio principal terminado también dispara solo, más flojo que una atalaya (ver datosPrincipal, con Guardia): a los enemigos visibles a su alcance,
  // el más débil primero. v 13-25: cada obrero refugiado (Guarnición) suma un disparo flojo aunque no haya Guardia, y las Brasas queman a los pegados al edificio cada pocos pulsos.
  if (vivo) for (const t of edificiosDe(estado, bando, 'principal').filter((x) => x.terminado)) {
    t.espera = Math.max(0, (t.espera ?? 0) - 1);
    const baja = (blanco, dano, texto) => {
      blanco.pv -= dano;
      const nombre = UNIDADES[blanco.tipo].nombre.toLowerCase();
      if (blanco.pv <= 0) { estado.unidades = estado.unidades.filter((x) => x.id !== blanco.id); lineas.push(`Tu edificio principal ha derribado a ${nombre} enemigo.`); estado.registro[blanco.bando].push(`Un ${nombre} cayó bajo ${texto} del edificio principal enemigo.`); }
      else { lineas.push(`Tu edificio principal ha herido a ${nombre} enemigo (−${dano}).`); estado.registro[blanco.bando].push(`Un ${nombre} recibió ${dano} de daño de ${texto} del edificio principal enemigo.`); }
      disparos.push({ desde: [t.fila, t.columna], hacia: [blanco.fila, blanco.columna], principal: true });
    };
    if (bonoDe(estado, bando, 'brasasPrincipal')) { // Brasas
      t.brasa = (t.brasa ?? 0) + 1;
      if (t.brasa >= BRASAS.cadaPulsos) {
        t.brasa = 0;
        for (const blanco of estado.unidades.filter((x) => x.bando !== bando && distancia(x, t) <= BRASAS.radio && esVisiblePara(estado, x, bando))) baja(blanco, BRASAS.dano, 'las brasas');
      }
    }
    const disparo = datosPrincipal(estado, bando), n = t.guarnicion?.length ?? 0;
    if (t.espera > 0 || (!disparo && !n)) continue;
    const alcance = disparo ? disparo.alcance : DEFENSA_PRINCIPAL.alcance;
    const blancos = estado.unidades.filter((x) => x.bando !== bando && distancia(x, t) <= alcance && esVisiblePara(estado, x, bando)).sort((a, b) => a.pv - b.pv);
    if (!blancos.length) continue;
    t.espera = TIEMPO_REAL.cadenciaAtalaya;
    if (disparo) for (const blanco of blancos.slice(0, disparo.tiros)) baja(blanco, disparo.dano, 'los disparos');
    for (let k2 = 0; k2 < n; k2 += 1) { const blanco = blancos.find((x) => x.pv > 0 && estado.unidades.includes(x)); if (blanco) baja(blanco, GUARNICION.dano, 'los disparos'); } // un disparo flojo por refugiado
  }

  if (sinTareaPulso) lineas.push(sinTareaPulso === 1 ? 'Aldeano sin tarea.' : `${sinTareaPulso} aldeanos sin tarea.`); // v 13-24: se quedan donde acabaron; cuentan como ociosos
  if (lejosPulso.length) { // v 13-23: no se van lejos solos; se avisa una vez por cada tanda que se queda sin trabajo
    const que = { bosque: 'la madera', cantera: 'la piedra', silvestre: 'la comida', venado: 'la caza', guajolote: 'la caza', yacimiento: VOCAB.yacimiento, cobre: 'el cobre', oro: 'el oro' };
    for (const f of [...new Set(lejosPulso)]) { const n = lejosPulso.filter((x) => x === f).length; lineas.push(`Se acabó ${que[f] ?? 'lo que había'} cerca: ${n === 1 ? '1 aldeano sin trabajo' : `${n} aldeanos sin trabajo`}.`); }
  }

  return { bando, turno: estado.turno, entra, lineas, disparos, atacado: estado.registro[bando].splice(0), edadNueva, sitios: sitiosTomados, mejoras: mejorasListas, recogidas };
}

// Datos para la pantalla: cuánto entra por turno de cada recurso con lo que está trabajando ahora (barra de recursos).
export function ingresosPorTurno(estado, bando) {
  const inc = Object.fromEntries(RECURSOS.map((r) => [r, 0]));
  for (const u of unidadesDe(estado, bando)) {
    const x = recursoQueRecoge(estado, u);
    if (x && inc[x.recurso] !== undefined) inc[x.recurso] += Math.min(x.cuanto, x.nodo.cantidad);
  }
  for (const e of edificiosDe(estado, bando, 'milpa').filter((m) => m.terminado && (!estado.vivo || obreroDeCampo(estado, m)))) inc.comida += comidaDeMilpa(estado, e);
  for (const e of edificiosDe(estado, bando, 'corral').filter((m) => m.terminado && (!estado.vivo || obreroDeCampo(estado, m)))) inc.comida += comidaDeCorral(estado, e);
  inc.comida += sitiosDe(estado, bando, 'manantial').length * SITIOS.manantial.comida;
  return inc;
}

// Lo mismo desglosado por fuente, para enseñarlo al tocar un contador: { comida: { Caza: 14, Campo: 8, Corral: 3 }, madera: { Bosque: 16 }, … }
export function ingresosDetalle(estado, bando) {
  const det = Object.fromEntries(RECURSOS.map((r) => [r, {}]));
  const suma = (r, fuente, n) => { const k = ETIQUETA_FUENTE[fuente]; det[r][k] = (det[r][k] ?? 0) + n; };
  for (const u of unidadesDe(estado, bando)) {
    const x = recursoQueRecoge(estado, u);
    if (x && det[x.recurso]) suma(x.recurso, x.fuente, Math.min(x.cuanto, x.nodo.cantidad));
  }
  for (const e of edificiosDe(estado, bando, 'milpa').filter((m) => m.terminado && (!estado.vivo || obreroDeCampo(estado, m)))) suma('comida', 'milpa', comidaDeMilpa(estado, e));
  for (const e of edificiosDe(estado, bando, 'corral').filter((m) => m.terminado && (!estado.vivo || obreroDeCampo(estado, m)))) suma('comida', 'corral', comidaDeCorral(estado, e));
  const manantiales = sitiosDe(estado, bando, 'manantial').length;
  if (manantiales) det.comida.Manantial = manantiales * SITIOS.manantial.comida;
  return det;
}

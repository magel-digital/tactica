// Economía y paso de los turnos de Conquista: qué entra al empezar el turno (aldeanos que recogen, granjas), cómo avanzan las obras,
// el reclutamiento y el avance de edad, y la cuenta de puntos. Para quién: acciones.js (al terminar turno), la máquina y la pantalla (resumen).
// Módulo: Conquista (reglas puras, sin pantalla). Todo ocurre AL EMPEZAR el turno de cada bando, como pide REGLAS-3 apartado 21.

import {
  PRODUCCION, EDIFICIOS, UNIDADES, PUNTOS, RECURSOS, TROPA_POR_EDAD,
} from './datos.js';
import {
  unidadesDe, edificiosDe, esAldeano, esSoldado, nodoEn, vecinos4, terrenoEn, ponerTerreno, casillaLibreCerca, crearUnidad,
  recursosDe, puedePagar, poblacion, topePoblacion, edadDe, distancia, pasoHaciaMetas,
} from './estado.js';

const ETIQUETA = { comida: 'comida', madera: 'madera', piedra: 'piedra' };
const sumar = (a, b) => { for (const r of RECURSOS) a[r] = (a[r] ?? 0) + (b[r] ?? 0); return a; };

// ---------------------------------------------------------------
// Qué recoge un aldeano en su casilla (sin cambiar nada)
// ---------------------------------------------------------------

// Devuelve { recurso, nodo } si el aldeano está en una casilla de comida o madera, o pegado a una cantera con piedra; si no, null.
export function recursoQueRecoge(estado, u) {
  if (!esAldeano(u) || u.obra) return null;
  const aqui = nodoEn(estado, u.fila, u.columna);
  if (aqui && aqui.tipo !== 'piedra') return { recurso: aqui.tipo, nodo: aqui };
  // La piedra se saca de la cantera de al lado: la que más reserva tenga.
  let mejor = null;
  for (const [f, c] of vecinos4(u.fila, u.columna)) {
    const n = nodoEn(estado, f, c);
    if (n && n.tipo === 'piedra' && (!mejor || n.cantidad > mejor.cantidad)) mejor = n;
  }
  return mejor ? { recurso: 'piedra', nodo: mejor } : null;
}

// Un aldeano «parado»: no recoge ni construye, o sea, espera órdenes.
export const aldeanoLibre = (estado, u) => esAldeano(u) && !u.obra && !recursoQueRecoge(estado, u);

// ---------------------------------------------------------------
// Puntos (para el final por turno límite)
// ---------------------------------------------------------------
export function puntos(estado, bando) {
  const edificios = edificiosDe(estado, bando).filter((e) => e.terminado && e.tipo !== 'empalizada').length;
  const unidades = unidadesDe(estado, bando);
  const recursos = RECURSOS.reduce((s, r) => s + recursosDe(estado, bando)[r], 0);
  return Math.round(
    (edadDe(estado, bando) - 1) * PUNTOS.porEdad + edificios * PUNTOS.porEdificio
    + unidades.filter(esSoldado).length * PUNTOS.porSoldado + unidades.filter(esAldeano).length * PUNTOS.porAldeano
    + recursos * PUNTOS.porRecursos,
  );
}

// ---------------------------------------------------------------
// Reclutar: pagar y poner en cola (lo usan la acción «reclutar» y la cola «seguir reclutando»)
// ---------------------------------------------------------------

// Motivo (frase en castellano) por el que ese edificio no puede empezar a reclutar ese tipo ahora; null si puede.
export function motivoNoReclutar(estado, edificio, tipo) {
  const def = UNIDADES[tipo];
  const bando = edificio.bando;
  if (!def || def.en !== edificio.tipo) return 'Ese edificio no recluta eso.';
  if (!edificio.terminado) return 'La obra aún no está terminada.';
  if (def.esAldeano !== true && !TROPA_POR_EDAD[edadDe(estado, bando)].includes(tipo)) return 'Aún no se conoce esa tropa: falta avanzar de edad.';
  if (edificio.produccion) return 'Ya está reclutando.';
  if (edificio.tipo === 'poblado' && estado.jugadores[bando].avance) return 'El Poblado está avanzando de edad y no recluta.';
  if (poblacion(estado, bando) >= topePoblacion(estado, bando)) return `Población al tope (${topePoblacion(estado, bando)}): construye una Casa.`;
  if (!puedePagar(estado, bando, def.coste)) return faltaTexto(estado, bando, def.coste);
  return null;
}

// Qué falta para pagar un coste, en claro: «Te faltan 20 de madera y 10 de piedra.» (null si no falta nada).
export function faltaTexto(estado, bando, coste) {
  const faltan = Object.entries(coste).map(([r, n]) => [r, n - estado.jugadores[bando].recursos[r]]).filter(([, f]) => f > 0);
  return faltan.length ? `Te faltan ${faltan.map(([r, f]) => `${f} de ${ETIQUETA[r].toLowerCase()}`).join(' y ')}.` : null;
}

export function costeTexto(coste) {
  const t = Object.entries(coste).map(([r, n]) => `${n} ${ETIQUETA[r]}`).join(', ');
  return t || 'gratis';
}

export function empezarReclutar(estado, edificio, tipo, repetir) {
  const def = UNIDADES[tipo];
  for (const [r, n] of Object.entries(def.coste)) recursosDe(estado, edificio.bando)[r] -= n;
  edificio.produccion = { tipo, restante: def.turnos };
  edificio.repetir = repetir ? tipo : null;
}

// ---------------------------------------------------------------
// Al empezar el turno de un bando
// ---------------------------------------------------------------

// Hace todo lo que pasa al empezar el turno de `bando` y devuelve su resumen:
// { bando, turno, entra: {comida, madera, piedra}, lineas: [texto…], atacado: [texto…] }
export function iniciarTurno(estado, bando) {
  const entra = { comida: 0, madera: 0, piedra: 0 };
  const lineas = [];
  const propias = unidadesDe(estado, bando);
  const jugador = estado.jugadores[bando];

  // Los aldeanos y las tropas vuelven a poder moverse y actuar.
  for (const u of propias) { u.movido = false; u.actuado = false; u.casillasMovidas = 0; u.origen = null; }

  // 0. Los aldeanos que iban andando hacia su obra (orden de construir o ayudar desde lejos) siguen su camino; al llegar trabajan este mismo turno.
  for (const u of propias) {
    if (!esAldeano(u) || !u.obra) continue;
    const obra = estado.edificios.find((x) => x.id === u.obra && !x.terminado);
    if (!obra || distancia(u, obra) === 1) continue;
    const paso = pasoHaciaMetas(estado, u, vecinos4(obra.fila, obra.columna));
    if (paso) { u.fila = paso[0]; u.columna = paso[1]; u.movido = true; u.actuado = true; }
    if (paso && distancia(u, obra) === 1) lineas.push(`Un aldeano ha llegado a la obra de ${EDIFICIOS[obra.tipo].nombre}.`);
  }

  // 1. Obras: cada aldeano que sigue junto a su obra suma un turno de trabajo.
  for (const e of edificiosDe(estado, bando).filter((x) => !x.terminado)) {
    const obreros = propias.filter((u) => esAldeano(u) && u.obra === e.id && distancia(u, e) === 1);
    e.progreso += obreros.length;
    if (e.progreso >= EDIFICIOS[e.tipo].trabajo) {
      e.terminado = true;
      e.pv = e.pvMax;
      for (const u of propias) if (u.obra === e.id) u.obra = null;
      lineas.push(`${EDIFICIOS[e.tipo].nombre} terminada.`);
    } else if (!obreros.length) {
      lineas.push(`La obra de ${EDIFICIOS[e.tipo].nombre} está parada: no hay aldeanos trabajando.`);
    }
  }
  // Los aldeanos cuya obra desapareció (derribada o terminada por otro) quedan libres.
  for (const u of propias) if (u.obra && !estado.edificios.some((e) => e.id === u.obra && !e.terminado)) u.obra = null;

  // 2. Recolección: cada aldeano en su casilla de recurso produce solo. Las reservas se agotan.
  const agotadas = [];
  for (const u of propias) {
    const r = recursoQueRecoge(estado, u);
    if (!r) continue;
    const cuanto = Math.min(PRODUCCION[r.recurso], r.nodo.cantidad);
    r.nodo.cantidad -= cuanto;
    entra[r.recurso] += cuanto;
    if (r.nodo.cantidad <= 0) {
      if (terrenoEn(estado, r.nodo.fila, r.nodo.columna) !== '.') ponerTerreno(estado, r.nodo.fila, r.nodo.columna, '.'); // el bosque talado y la cantera vaciada quedan en llano
      agotadas.push(r.nodo.tipo);
    }
  }
  // Los aldeanos que se quedaron sin reserva se avisan en el resumen.
  if (agotadas.length) lineas.push(`Se ha agotado ${agotadas.length === 1 ? 'una reserva' : `${agotadas.length} reservas`} de ${[...new Set(agotadas)].map((t) => ETIQUETA[t]).join(' y ')}: mueve a tus aldeanos a otra.`);

  // 3. Granjas terminadas: comida fija.
  const granjas = edificiosDe(estado, bando, 'granja').filter((e) => e.terminado).length;
  entra.comida += granjas * PRODUCCION.granja;
  sumar(jugador.recursos, entra);

  // 4. Avance de edad en el Poblado.
  if (jugador.avance) {
    jugador.avance.restante -= 1;
    if (jugador.avance.restante <= 0) {
      jugador.avance = null;
      jugador.edad += 1;
      for (const e of edificiosDe(estado, bando)) { // los edificios se vuelven más sólidos: pv máximo nuevo y la diferencia, curada
        const nuevo = EDIFICIOS[e.tipo].pv[jugador.edad - 1];
        e.pv += nuevo - e.pvMax;
        e.pvMax = nuevo;
      }
      lineas.push('¡Avanzáis de edad! Los edificios cambian de aspecto y hay tropa nueva.');
    }
  }

  // 5. Reclutamiento: lo pedido sale junto a su edificio; con «seguir reclutando» se pide otra.
  for (const e of edificiosDe(estado, bando).filter((x) => x.terminado && x.produccion)) {
    e.produccion.restante -= 1;
    if (e.produccion.restante > 0) continue;
    const sitio = casillaLibreCerca(estado, e);
    if (!sitio) { e.produccion.restante = 0; lineas.push(`No hay sitio libre junto a ${EDIFICIOS[e.tipo].nombre} para que salga ${UNIDADES[e.produccion.tipo].nombre}.`); continue; }
    const tipo = e.produccion.tipo;
    crearUnidad(estado, tipo, bando, sitio);
    e.produccion = null;
    lineas.push(`Ha salido ${UNIDADES[tipo].nombre.toLowerCase()}.`);
    if (e.repetir) {
      const motivo = motivoNoReclutar(estado, e, e.repetir);
      if (motivo) { lineas.push(`La cola de ${UNIDADES[e.repetir].nombre.toLowerCase()} se ha parado: ${motivo.charAt(0).toLowerCase()}${motivo.slice(1)}`); e.repetir = null; }
      else empezarReclutar(estado, e, e.repetir, true);
    }
  }

  const resumen = { bando, turno: estado.turno, entra, lineas, atacado: estado.registro[bando].splice(0) };
  return resumen;
}

// Datos para la pantalla: cuántos aldeanos recogen de cada tipo (resumen de la barra de recursos).
export function recolectoresPorRecurso(estado, bando) {
  const r = { comida: 0, madera: 0, piedra: 0 };
  for (const u of unidadesDe(estado, bando)) { const x = recursoQueRecoge(estado, u); if (x) r[x.recurso] += 1; }
  r.comida += edificiosDe(estado, bando, 'granja').filter((e) => e.terminado).length;
  return r;
}


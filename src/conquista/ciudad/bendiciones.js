// Bendiciones de los dioses (fase 25): elegir una de dos al llegar a las edades 2, 3 y 4, y los efectos que actúan solos con el reloj (rayo, trueno, reparar y curar).
// Para quién: acciones.js (la orden `bendecir`), pulso.js (cada pulso), la máquina y la pantalla. Módulo: Conquista · ciudad mexica (reglas puras, sin pantalla).
// Todo es determinista: ningún azar; el «cuándo» sale del número de pulso y el «dónde», de reglas fijas con desempate por número de unidad.
import { BENDICIONES, BENDICION, bendicionesDe, BANDOS } from './datos.js';
import { bonoDe, edificiosDe, unidadesDe, principales, pvMaxDe, esSoldado, distancia, otroBando, unidadPorId } from './estado.js';

export const culturaDe = (estado, bando) => estado.civs?.[bando] ?? 'mexica';
// La edad de la elección que está esperando a ese bando (2, 3 o 4), o null.
export const bendicionPendiente = (estado, bando) => estado.jugadores[bando]?.bendicionPendiente ?? null;
// Las dos bendiciones que se le ofrecen ahora (ids [A, B]); [] si no hay elección pendiente.
export const ofertaDe = (estado, bando) => { const e = bendicionPendiente(estado, bando); return e ? bendicionesDe(culturaDe(estado, bando), e) : []; };
// Las bendiciones elegidas por el bando.
export const bendicionesDeBando = (estado, bando) => (estado.jugadores[bando]?.bendiciones ?? []).filter((id) => BENDICIONES[id]);

// Elige una bendición: la otra se pierde. Devuelve el suceso. Lanza Error con un motivo claro si no se puede.
export function elegirBendicion(estado, bando, id) {
  const j = estado.jugadores[bando];
  if (!j.bendicionPendiente) throw new Error('No tienes ninguna bendición que elegir ahora.');
  if (!ofertaDe(estado, bando).includes(id)) throw new Error('Esa bendición no es de las que se te ofrecen.');
  j.bendiciones = [...(j.bendiciones ?? []), id];
  j.bendicionPendiente = null;
  const ef = BENDICIONES[id].efecto;
  if (ef.pvEdificios) for (const e of edificiosDe(estado, bando)) { const nuevo = pvMaxDe(estado, bando, e.tipo, e.nivel ?? null); e.pv += nuevo - e.pvMax; e.pvMax = nuevo; } // Tonatiuh: la vida nueva, ya
  if (ef.vidaPct) for (const u of unidadesDe(estado, bando).filter(esSoldado)) { const nuevo = Math.round(u.pvMax * (1 + ef.vidaPct)); u.pv += nuevo - u.pvMax; u.pvMax = nuevo; } // Vulcano: también a los que ya hay
  return { tipo: 'bendicion', bando, id, nombre: BENDICIONES[id].nombre };
}

// Criterio simple de la máquina: B (pelear) si va por delante o igualada en ejército; A (aguantar) si va por detrás.
export function eleccionDeLaMaquina(estado, bando) {
  const [a, b] = ofertaDe(estado, bando);
  if (!a) return null;
  const fuerza = (x) => unidadesDe(estado, x).filter(esSoldado).reduce((t, u) => t + u.pv, 0);
  return fuerza(bando) >= fuerza(otroBando(bando)) ? b : a;
}

const dentroDeCiudad = (estado, bando, o) => estado.edificios.some((e) => e.bando === bando && e.terminado && distancia(e, o) <= BENDICION.radioCiudad);

// Lo que pasa solo en cada pulso (antes de la economía): la máquina elige, se reparan y curan, los aturdidos siguen quietos y caen rayos y truenos.
// `retirar(estado, unidad, sucesos)`: cómo se retira una baja (pulso.js pasa retirarUnidad). Devuelve los sucesos.
export function pasoDeBendiciones(estado, pulso, ia, retirar) {
  const sucesos = [];
  for (const u of estado.unidades) if (u.aturdido > 0) u.aturdido -= 1; // los aturdidos de pulsos anteriores se van recuperando
  for (const b of BANDOS) {
    if (!estado.jugadores[b].bendicionPendiente && !(estado.jugadores[b].bendiciones?.length)) continue;
    if (ia.includes(b) && estado.jugadores[b].bendicionPendiente) { const id = eleccionDeLaMaquina(estado, b); if (id) sucesos.push(elegirBendicion(estado, b, id)); }
    if (!estado.jugadores[b].bendiciones?.length) continue;
    const rival = otroBando(b);
    if (bonoDe(estado, b, 'reparar') && pulso % BENDICION.repararCada === 0) {
      for (const e of edificiosDe(estado, b).filter((x) => x.terminado && x.pv < x.pvMax)) e.pv = Math.min(e.pvMax, e.pv + Math.max(1, Math.round(e.pvMax * BENDICION.repararFraccion)));
    }
    if (bonoDe(estado, b, 'curaCiudad') && pulso % BENDICION.curarCada === 0) {
      for (const u of unidadesDe(estado, b).filter((x) => x.pv < x.pvMax && dentroDeCiudad(estado, b, x))) u.pv = Math.min(u.pvMax, u.pv + Math.max(1, Math.round(u.pvMax * BENDICION.curarFraccion)));
    }
    if (bonoDe(estado, b, 'rayo') && pulso % BENDICION.rayoCada === 0) { // Júpiter: SOLO sobre un grupo enemigo dentro de la ciudad
      const dentro = unidadesDe(estado, rival).filter((u) => dentroDeCiudad(estado, b, u));
      let mejor = null;
      for (const u of dentro) { const n = dentro.filter((x) => distancia(x, u) <= BENDICION.rayoRadio).length; if (n >= BENDICION.rayoMinimo && (!mejor || n > mejor.n)) mejor = { u, n }; }
      if (mejor) {
        const golpeados = dentro.filter((x) => distancia(x, mejor.u) <= BENDICION.rayoRadio);
        for (const x of golpeados) x.pv -= BENDICION.rayoDano;
        sucesos.push({ tipo: 'rayo', bando: b, fila: mejor.u.fila, columna: mejor.u.columna, afectados: golpeados.map((x) => x.id) });
        for (const x of golpeados.filter((y) => y.pv <= 0)) retirar(estado, x, sucesos);
      }
    }
    if (bonoDe(estado, b, 'trueno') && pulso % BENDICION.truenoCada === 0) { // Raijin: aturde SOLO a los enemigos cercanos al edificio principal
      const centros = principales(estado, b).filter((e) => e.terminado);
      const cerca = unidadesDe(estado, rival).filter((u) => centros.some((c) => distancia(c, u) <= BENDICION.truenoRadio));
      if (cerca.length) {
        for (const u of cerca) u.aturdido = BENDICION.truenoPulsos;
        sucesos.push({ tipo: 'trueno', bando: b, fila: centros[0].fila, columna: centros[0].columna, afectados: cerca.map((x) => x.id) });
      }
    }
  }
  return sucesos;
}

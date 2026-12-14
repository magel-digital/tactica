// Los cultos (doc. `docs/DISENO-CULTOS.md`): elegir uno al llegar a la 2.ª edad. Sustituye a las bendiciones de los dioses.
// Para quién: acciones.js (la orden `elegirculto`), pulso.js (la máquina elige sola), la pantalla (el cuadro de elección) y las pruebas.
// Módulo: Conquista · ciudad (reglas puras, sin pantalla). Las cifras de cada culto están en cultos-datos.js; el bono por edad lo suma `bonoDe` (estado.js).
import { CULTOS, CULTOS_DE, BANDOS } from './datos.js';
import { civDe, otroBando, unidadesDe, esSoldado } from './estado.js';

// El culto elegido por el bando (id) o null.
export const cultoDe = (estado, bando) => estado.jugadores[bando]?.culto ?? null;
// La edad de la elección pendiente (2) o null.
export const cultoPendiente = (estado, bando) => estado.jugadores[bando]?.cultoPendiente ?? null;
// Los tres cultos que se le ofrecen ahora (ids); [] si no hay elección pendiente.
export const ofertaDeCultos = (estado, bando) => (cultoPendiente(estado, bando) ? CULTOS_DE(civDe(estado, bando)) : []);

// Elige el culto. Se hace una sola vez y no se deshace. Lanza Error con un motivo claro si no se puede.
export function elegirCulto(estado, bando, id) {
  const j = estado.jugadores[bando];
  if (!j.cultoPendiente) throw new Error('No tienes ningún culto que elegir ahora.');
  if (!ofertaDeCultos(estado, bando).includes(id)) throw new Error('Ese culto no es de los que se te ofrecen.');
  j.culto = id;
  j.cultoPendiente = null;
  j.recursos.favor ??= 0; // el favor del culto (vapor, copal, almas…) empieza al elegirlo
  return { tipo: 'culto', bando, id, nombre: CULTOS[id].nombre };
}

// Criterio simple de la máquina: si el rival tiene más tropa, aguanta (Saber); si no, ataca (Pacto); el Misterio sale de la semilla (cada partida varía y se puede repetir).
export function eleccionCultoDeLaMaquina(estado, bando) {
  const oferta = ofertaDeCultos(estado, bando);
  if (!oferta.length) return null;
  const rival = unidadesDe(estado, otroBando(bando)).filter(esSoldado).length;
  const propia = unidadesDe(estado, bando).filter(esSoldado).length;
  const pref = rival > propia ? 'saber' : (estado.semilla + BANDOS.indexOf(bando)) % 3 === 0 ? 'misterio' : 'pacto';
  return oferta.find((id) => CULTOS[id].via === pref) ?? oferta[0];
}

// Lo que hace la máquina cada pulso en cuanto a cultos: elegir si le toca. Devuelve los sucesos.
export function pasoDeCultos(estado, ia) {
  const sucesos = [];
  for (const b of BANDOS) if (ia.includes(b) && cultoPendiente(estado, b)) { const id = eleccionCultoDeLaMaquina(estado, b); if (id) sucesos.push(elegirCulto(estado, b, id)); }
  return sucesos;
}

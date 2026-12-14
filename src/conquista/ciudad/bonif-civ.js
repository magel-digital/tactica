// Bonificaciones de civilización (doc. `docs/BONIFICACIONES-CIVILIZACION.md`): elegir una de 3 al pasar a la 2.ª edad y otra de 3 al pasar a la 4.ª.
// Para quién: acciones.js (la orden `elegirbonif`), economia.js (marca el tramo pendiente al subir de edad), pulso.js (la máquina elige sola), la pantalla y las pruebas.
// Módulo: Conquista · ciudad (reglas puras). Los datos están en bonif-datos.js y los suma `bonoDe` (estado.js).
import { BANDOS } from './datos.js';
import { BONIF_CIV } from './bonif-datos.js';
import { civDe } from './estado.js';

// El tramo pendiente ('t1' | 't2') o null.
export const bonifPendiente = (estado, bando) => estado.jugadores[bando]?.bonifPendiente ?? null;
// Las 3 opciones que se le ofrecen ahora; [] si no hay elección pendiente.
export const ofertaDeBonif = (estado, bando) => { const t = bonifPendiente(estado, bando); return t ? BONIF_CIV[civDe(estado, bando)][t] : []; };
// La bonificación base de la civilización del bando.
export const bonifBase = (estado, bando) => BONIF_CIV[civDe(estado, bando)]?.base ?? null;

// Elige una de las 3. Una sola vez por tramo y no se deshace. Lanza Error con un motivo claro si no se puede.
export function elegirBonif(estado, bando, id) {
  const j = estado.jugadores[bando];
  const tramo = j.bonifPendiente;
  if (!tramo) throw new Error('No tienes ninguna bonificación que elegir ahora.');
  const op = ofertaDeBonif(estado, bando).find((x) => x.id === id);
  if (!op) throw new Error('Esa bonificación no es de las que se te ofrecen.');
  (j.bonif ??= { t1: null, t2: null })[tramo] = id;
  j.bonifPendiente = null;
  return { tipo: 'bonif', bando, id, nombre: op.nombre };
}

// Criterio simple de la máquina: reparte con la semilla (cada partida varía y se puede repetir).
export function eleccionBonifDeLaMaquina(estado, bando) {
  const oferta = ofertaDeBonif(estado, bando);
  return oferta.length ? oferta[(estado.semilla + BANDOS.indexOf(bando) + estado.jugadores[bando].edad) % oferta.length].id : null;
}

// Lo que hace la máquina cada pulso en cuanto a bonificaciones: elegir si le toca. Devuelve los sucesos.
export function pasoDeBonif(estado, ia) {
  const sucesos = [];
  for (const b of BANDOS) if (ia.includes(b) && bonifPendiente(estado, b)) { const id = eleccionBonifDeLaMaquina(estado, b); if (id) sucesos.push(elegirBonif(estado, b, id)); }
  return sucesos;
}

// Fase 3 de la transformación (docs/TRANSFORMACION-2.md, «Los Pactos como segunda gente que convive»): en mexica-pacto, japon-pacto, nordicos-pacto y roma-pacto la civilización antigua SE QUEDA
// y se une una segunda gente. Solo se activa con `convertido` + forma de Pacto: Saber y Misterio (que transforman todo) y las partidas sin culto no notan nada de este archivo.
// Reglas puras (sin pantalla). Quién lo usa: acciones.js (construir, obreros del pacto, ayudar, golpes, muros), economia.js (regeneración), la pantalla (menús) y las pruebas.
//  - Obrero del pacto: un obrero común (`aldeano`) que paga un tributo en favor y pasa a llevar `pacto: true`. Sigue siendo `aldeano` (toda la economía depende de eso).
//  - Edificios del pacto: los que levanta un obrero del pacto llevan `pacto: true`. Solo los construyen ellos; lo ya construido antes de convertir conserva su aspecto y su función.
//  - Zona del pacto: cada edificio del pacto crea a su alrededor una zona; las zonas se suman. Dentro, el bando NO puede levantar edificios antiguos nuevos (lo ya hecho se queda y funciona).
//  - Ventajas: las unidades del pacto dentro de su zona pegan más, aguantan más y se regeneran despacio. Fuera, nada.
// TODAS las cifras que se pueden afinar están en `PACTO`.
import { CULTOS, UNIDADES, EDIFICIOS, RITUAL } from './datos.js';
import { cambiarTipo } from './transformacion.js';

export const PACTO = {
  // Tributo en el recurso del culto (`recursos.favor`). `porCulto[id]` lo cambia para un culto concreto.
  tributo: { obrero: { favor: 20 }, entrada: { favor: 40 } }, // obrero: cada obrero común que se vuelve del pacto; entrada: una sola vez, con el primer edificio del pacto
  porCulto: {},
  // Zona: casillas (distancia en cuadrado) alrededor de cada edificio del pacto.
  zona: { radio: 4, radioTorreMuro: 3, tiposCortos: ['atalaya', 'empalizada', 'puerta'] },
  // Ventajas de las unidades del pacto dentro de la zona.
  // Mexica · Pacto (almas): el altar del cenote (una mina sobre un yacimiento `cenote`). Un sacerdote pegado al altar cosecha almas con el tiempo (del propio yacimiento, que es finito);
  // las bajas dan almas (`favorPorBaja` del culto, en acciones.js al matar y aquí al sacrificar); el ascenso lleva un soldado antiguo al altar, lo sacrifica y vuelve como esqueleto pagando almas.
  altar: { culto: 'mexica-pacto', sacerdote: 'sacerdote', cadaPulsos: 5, almasPorCosecha: 2, ascenso: { favor: 6, destino: 'esqueleto', radio: 1 } },
  ventajas: { danoPct: 0.15, vidaPct: 0.15, regenera: { cadaPulsos: 5, fraccion: 0.02 } },
};

const tributoDe = (estado, bando, clave) => PACTO.porCulto[estado.jugadores[bando]?.forma]?.[clave] ?? PACTO.tributo[clave];

// ¿Está la civilización de ese bando en un Pacto (convertida y con forma de Pacto)?
export function esPacto(estado, bando) {
  const j = estado?.jugadores?.[bando];
  return !!(j?.convertido && j.forma && CULTOS[j.forma]?.via === 'pacto');
}
export const edificiosDelPacto = (estado, bando) => estado.edificios.filter((e) => e.bando === bando && e.pacto === true);
export const radioDeZona = (tipo) => (PACTO.zona.tiposCortos.includes(tipo) ? PACTO.zona.radioTorreMuro : PACTO.zona.radio);

// ¿Está esa casilla en la zona del pacto de ese bando? (la suma de las zonas de todos sus edificios del pacto, también los que están en obra)
export function enZonaDelPacto(estado, bando, fila, col) {
  if (!esPacto(estado, bando)) return false;
  return estado.edificios.some((e) => e.bando === bando && e.pacto === true && Math.max(Math.abs(e.fila - fila), Math.abs(e.columna - col)) <= radioDeZona(e.tipo));
}
// Marca en `arr` (Uint8Array de filas × columnas) las casillas de la zona; sirve para consultar muchas casillas de una vez.
export function marcarZonaDelPacto(estado, bando, arr, filasN, colsN) {
  if (!esPacto(estado, bando)) return false;
  let hay = false;
  for (const e of estado.edificios) {
    if (e.bando !== bando || e.pacto !== true) continue;
    hay = true;
    const r = radioDeZona(e.tipo);
    for (let f = Math.max(0, e.fila - r); f <= Math.min(filasN - 1, e.fila + r); f += 1) for (let c = Math.max(0, e.columna - r); c <= Math.min(colsN - 1, e.columna + r); c += 1) arr[f * colsN + c] = 1;
  }
  return hay;
}
// Frase de error si un obrero que NO es del pacto quiere levantar un edificio antiguo en la zona; null si puede (o si no hay zona).
export function motivoZonaDelPacto(estado, u, fila, col) {
  if (u.pacto || !enZonaDelPacto(estado, u.bando, fila, col)) return null;
  return 'Ese suelo es del pacto: ahí no crecen tus edificios de siempre. Construye fuera de la zona o usa un obrero del pacto.';
}

// ---- Obreros del pacto ----
export const esObreroDelPacto = (u) => !!u && u.tipo === 'aldeano' && u.pacto === true;
// Frase si ese obrero común no puede volverse obrero del pacto ahora; null si puede.
export function motivoNoObreroDelPacto(estado, bando, u) {
  if (!esPacto(estado, bando)) return 'Tu civilización aún no ha hecho el pacto.';
  if (!u || u.bando !== bando || u.tipo !== 'aldeano') return 'Solo un obrero común puede volverse obrero del pacto.';
  if (u.pacto) return 'Ese obrero ya es del pacto.';
  const t = tributoDe(estado, bando, 'obrero'), falta = (t.favor ?? 0) - Math.floor(estado.jugadores[bando].recursos.favor ?? 0);
  if (falta > 0) return `Te faltan ${falta} de ${CULTOS[estado.jugadores[bando].forma].recurso} para el tributo.`;
  return null;
}
export const costeObreroDelPacto = (estado, bando) => ({ ...tributoDe(estado, bando, 'obrero') });
// Sacrifica al obrero común: paga el tributo y pasa a ser obrero del pacto (mismo id, misma casilla).
export function convertirObreroDelPacto(estado, u) {
  const razon = motivoNoObreroDelPacto(estado, u.bando, u);
  if (razon) throw new Error(razon);
  const j = estado.jugadores[u.bando];
  j.recursos.favor -= tributoDe(estado, u.bando, 'obrero').favor ?? 0;
  u.pacto = true;
  return { tipo: 'obrerodelpacto', unidad: u.id, bando: u.bando, forma: j.forma };
}

// ---- Edificios del pacto ----
// Lo que se paga además del coste normal al levantar un edificio del pacto: el tributo de entrada con el primero (solo si lo levanta un obrero del pacto).
export function tributoDeEdificio(estado, bando, u, tipo) {
  if (!esObreroDelPacto(u) || !esPacto(estado, bando) || EDIFICIOS[tipo]?.culto) return {};
  return edificiosDelPacto(estado, bando).length ? {} : { ...tributoDe(estado, bando, 'entrada') };
}
// ¿El edificio que levanta este obrero será del pacto? (los de culto no: el altar y compañía son del culto, no de la segunda gente)
export const saleDelPacto = (estado, u, tipo) => esObreroDelPacto(u) && esPacto(estado, u.bando) && !EDIFICIOS[tipo]?.culto;
// Frase si falta el tributo de entrada; null si no hace falta o se puede pagar.
export function motivoTributoDeEdificio(estado, bando, u, tipo) {
  const t = tributoDeEdificio(estado, bando, u, tipo);
  const falta = (t.favor ?? 0) - Math.floor(estado.jugadores[bando].recursos.favor ?? 0);
  return falta > 0 ? `El primer edificio del pacto exige un tributo de entrada: te faltan ${falta} de ${CULTOS[estado.jugadores[bando].forma].recurso}.` : null;
}
// ¿Puede ese obrero ayudar en esa obra? Las obras del pacto solo las levantan obreros del pacto.
export const puedeAyudarEnObra = (u, e) => !e.pacto || esObreroDelPacto(u);

// ---- Ventajas ----
// Una unidad es «del pacto» si sale transformada con la forma de ese Pacto (unidad de su culto) o es obrero del pacto.
export function esUnidadDelPacto(estado, u) {
  if (!u || !esPacto(estado, u.bando)) return false;
  return u.pacto === true || UNIDADES[u.tipo]?.culto === estado.jugadores[u.bando].forma;
}
export const ventajaActiva = (estado, u) => esUnidadDelPacto(estado, u) && enZonaDelPacto(estado, u.bando, u.fila, u.columna);
// Daño extra (fracción) de esa unidad al golpear ahora.
export const danoExtraDelPacto = (estado, u) => (ventajaActiva(estado, u) ? PACTO.ventajas.danoPct : 0);
// Vida «efectiva» extra: el daño recibido se reparte entre 1 + vidaPct (como si tuviera esa vida máxima de más). Devuelve cuánto daño se anula de `dano`, acumulando el resto en la unidad.
export function anularDanoDelPacto(estado, u, dano) {
  if (!(dano > 0) || !ventajaActiva(estado, u)) return 0;
  u.restoVida = (u.restoVida ?? 0) + dano * (1 - 1 / (1 + PACTO.ventajas.vidaPct));
  const n = Math.min(Math.floor(u.restoVida + 1e-9), dano);
  if (n > 0) u.restoVida -= n;
  return Math.max(0, n);
}
// Regeneración lenta de las unidades del pacto heridas dentro de su zona (tiempo real: cada `cadaPulsos` pulsos). Devuelve cuántas se han curado.
export function regeneracionDelPacto(estado, bando) {
  if (!estado.vivo || !esPacto(estado, bando) || estado.vivo.pulso % PACTO.ventajas.regenera.cadaPulsos !== 0) return 0;
  let n = 0;
  for (const u of estado.unidades) {
    if (u.bando !== bando || u.pv >= u.pvMax || !ventajaActiva(estado, u)) continue;
    u.pv = Math.min(u.pvMax, u.pv + Math.max(1, Math.round(u.pvMax * PACTO.ventajas.regenera.fraccion))); n += 1;
  }
  return n;
}

// ---- Mexica · Pacto: el altar del cenote ----
const casillaCerca = (a, b, r) => Math.max(Math.abs(a.fila - b.fila), Math.abs(a.columna - b.columna)) <= r;
// Los altares del cenote terminados de ese bando (minas sobre un yacimiento cenote), con su yacimiento: [{ edificio, nodo }].
export function altaresDelCenote(estado, bando) {
  if (!esPacto(estado, bando) || estado.jugadores[bando].forma !== PACTO.altar.culto) return [];
  return estado.edificios.filter((e) => e.bando === bando && e.tipo === 'mina' && e.terminado)
    .map((edificio) => ({ edificio, nodo: estado.nodos.find((n) => n.fuente === 'cenote' && n.fila === edificio.fila && n.columna === edificio.columna) })).filter((x) => x.nodo);
}
// Los sacerdotes pegados a un altar cosechan almas del cenote (cada `cadaPulsos` pulsos en tiempo real, cada turno si no). Devuelve las almas cosechadas.
export function cosechaDeSacerdotes(estado, bando) {
  const altares = altaresDelCenote(estado, bando);
  if (!altares.length || (estado.vivo && estado.vivo.pulso % PACTO.altar.cadaPulsos !== 0)) return 0;
  let total = 0;
  for (const u of estado.unidades) {
    if (u.bando !== bando || u.tipo !== PACTO.altar.sacerdote) continue;
    const a = altares.find((x) => x.nodo.cantidad > 0 && casillaCerca(x.edificio, u, 1));
    if (!a) continue;
    const n = Math.min(PACTO.altar.almasPorCosecha, a.nodo.cantidad);
    a.nodo.cantidad -= n; total += n;
  }
  if (total) estado.jugadores[bando].recursos.favor = (estado.jugadores[bando].recursos.favor ?? 0) + total;
  return total;
}
// Frase si ese soldado antiguo no puede ascender ahora (pegado a un altar, con almas); null si puede.
export function motivoNoAscenso(estado, bando, u) {
  if (!esPacto(estado, bando) || estado.jugadores[bando].forma !== PACTO.altar.culto) return 'El ascenso por el cenote es del pacto mexica.';
  if (!u || u.bando !== bando) return 'Ese soldado no es tuyo.';
  const def = UNIDADES[u.tipo];
  if (def.esAldeano || def.culto || def.noPelea) return 'Solo un soldado antiguo corriente puede ascender a esqueleto.';
  if (!altaresDelCenote(estado, bando).some((x) => casillaCerca(x.edificio, u, PACTO.altar.ascenso.radio))) return 'Llévalo hasta un altar del cenote (pegado a él).';
  const falta = PACTO.altar.ascenso.favor - Math.floor(estado.jugadores[bando].recursos.favor ?? 0);
  return falta > 0 ? `Te faltan ${falta} de almas.` : null;
}
// Sacrifica al soldado antiguo en el altar: paga las almas, la baja propia da `favorPorBaja` y vuelve como esqueleto (mismo id, casilla y proporción de vida).
export function ascenderEnElAltar(estado, u) {
  const razon = motivoNoAscenso(estado, u.bando, u);
  if (razon) throw new Error(razon);
  const j = estado.jugadores[u.bando], antes = u.tipo, destino = `mexica_pacto_${PACTO.altar.ascenso.destino}`;
  j.recursos.favor += (CULTOS[j.forma].favorPorBaja ?? RITUAL.favorPorBaja) - PACTO.altar.ascenso.favor;
  cambiarTipo(estado, u, destino);
  return { tipo: 'ascenso', unidad: u.id, bando: u.bando, de: antes, a: destino };
}

// El árbol de la civilización: todo lo que existe para la civilización de un bando, ordenado por edad y con su estado en la partida en curso.
// Para quién: la pantalla «Árbol de la civilización» (src/vista/ciudad/arbol-vista.js) y las pruebas. Módulo: Conquista · ciudad mexica (reglas, sin pantalla).
// No cambia ninguna regla: solo lee los datos (EDIFICIOS, ENTRENAMIENTO, UNIDADES, MEJORAS, BENDICIONES) con los nombres que tenga puestos el «traje» de la civilización
// (`vestir`, que la partida ya llama al crearse o cargarse). Los textos salen ya en castellano de jugador: tiempos en segundos, sin hablar de turnos.
import { CIVILIZACIONES, EDIFICIOS, UNIDADES, ENTRENAMIENTO, MEJORAS, ORDEN_CONSTRUIBLES, EDADES, EDADES_JUGABLES, bendicionesDe, BENDICIONES } from './datos.js';
import { civDe, edadDe, edadMinimaDe, edificiosDe, costeDeMejora } from './estado.js';
import { costeTexto, costeDeCrear } from './economia.js';
import { segundosDeTurnos } from './pulso.js';

// Pasa los textos escritos en turnos a segundos (como la tarjeta de los edificios) y quita lo que no es para el jugador.
export function aSegundos(txt) {
  return String(txt ?? '')
    .replace(/ ?\(Nombre provisional[^)]*\)/g, '')
    .replace(/(\d+(?:\.\d+)?) turnos?\b( \(unos \d+ minutos?\))?/g, (_, n) => `${segundosDeTurnos(Number(n))} s`)
    .replace(/\bunos turnos\b/g, 'unos segundos')
    .replace(/ un turno entero/g, ` unos ${segundosDeTurnos(1)} s`)
    .replace(/\bcada turno\b/g, 'sin parar')
    .replace(/\buno por turno\b/g, 'uno tras otro')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
const tarda = (turnos) => (turnos ? `Tarda ${segundosDeTurnos(turnos)} s.` : '');
const nombreDeEdad = (edad) => EDADES[edad - 1] ?? `Edad ${edad}`;
const llega = (edad) => `Llega en la ${nombreDeEdad(edad)}`;
const nombreEdif = (tipo, edad) => EDIFICIOS[tipo]?.nombre?.[edad - 1] ?? EDIFICIOS[tipo]?.etiqueta ?? tipo;

function edificiosDeEdad(estado, bando, edad, edadJ) {
  const lista = [];
  for (const tipo of ORDEN_CONSTRUIBLES) {
    const d = EDIFICIOS[tipo];
    if (!d || tipo === 'principal') continue; // el principal ya lo tienes desde el principio (su segunda base va en las reglas, no aquí)
    if (d.soloVivo && !estado.vivo) continue;
    if (d.culto && d.culto !== estado.jugadores[bando].culto) continue; // los cultos: cada uno ve solo lo del suyo
    if (edadMinimaDe(estado, tipo) !== edad) continue;
    const coste = d.costePorEdad?.[Math.min(edad, d.costePorEdad.length) - 1] ?? d.coste;
    const hecho = edificiosDe(estado, bando, tipo).some((e) => e.terminado);
    lista.push({
      id: tipo, grupo: 'edificios', nombre: nombreEdif(tipo, edad), coste: costeTexto(coste),
      que: aSegundos((estado.vivo && d.cuentaVivo) || d.cuenta || ''),
      estado: hecho ? 'hecho' : edadJ >= edad ? 'disponible' : 'bloqueado', motivo: !hecho && edadJ < edad ? llega(edad) : '',
      dibujo: { tipo: 'edificio', id: tipo, edad },
    });
  }
  if (edad === 1) lista.unshift({ id: 'principal', grupo: 'edificios', nombre: nombreEdif('principal', 1), coste: 'gratis', que: aSegundos(EDIFICIOS.principal.cuenta), estado: 'hecho', motivo: '', dibujo: { tipo: 'edificio', id: 'principal', edad: 1 } });
  return lista;
}

// Una fila por unidad (la de menor edad de todas las que la entrenan) con todos los sitios donde se entrena.
function tropasDeEdad(estado, bando, edad, edadJ, civ) {
  const porUnidad = new Map();
  for (const [edificio, filas] of Object.entries(ENTRENAMIENTO)) {
    if (edificio === 'magia' && !EDIFICIOS.magia) continue;
    for (const f of filas) {
      if (f.civ && f.civ !== civ) continue; // las exclusivas de otra civilización no se ven
      if (f.culto && f.culto !== estado.jugadores[bando].culto) continue; // ni las de otro culto
      const g = porUnidad.get(f.unidad) ?? { unidad: f.unidad, filas: [] };
      g.filas.push({ ...f, edificio });
      porUnidad.set(f.unidad, g);
    }
  }
  const lista = [];
  if (edad === 1) lista.push({ id: 'aldeano', grupo: 'tropas', nombre: UNIDADES.aldeano.nombre, coste: costeTexto(UNIDADES.aldeano.coste), que: `Se crea en ${nombreEdif('principal', edadJ)}. Recoge y construye. ${tarda(UNIDADES.aldeano.turnos)}`.trim(), estado: 'disponible', motivo: '', dibujo: { tipo: 'unidad', id: 'aldeano' } });
  for (const g of porUnidad.values()) {
    const desde = Math.min(...g.filas.map((f) => f.edad));
    if (desde !== edad) continue;
    const base = g.filas.find((f) => f.edad === desde);
    const alPrincipio = g.filas.filter((f) => f.edad === desde).map((f) => nombreEdif(f.edificio, edad));
    const despues = g.filas.filter((f) => f.edad > desde).map((f) => `${nombreEdif(f.edificio, f.edad)} (desde la ${nombreDeEdad(f.edad)})`);
    const ascenso = base.reentrena ?? g.filas.find((f) => f.reentrena)?.reentrena ?? null;
    const partes = [`Se crea en ${[...new Set(alPrincipio)].join(' o en ')}${despues.length ? `, y también en ${despues.join(' y en ')}` : ''}.`];
    if (ascenso) partes.push(`Asciende desde ${UNIDADES[ascenso.de]?.nombre ?? ascenso.de} (${costeTexto(ascenso.coste)}).`);
    partes.push(tarda(base.turnos));
    lista.push({
      id: g.unidad, grupo: 'tropas', nombre: UNIDADES[g.unidad].nombre, coste: costeTexto(costeDeCrear(g.unidad)), que: partes.filter(Boolean).join(' '),
      estado: edadJ >= edad ? 'disponible' : 'bloqueado', motivo: edadJ < edad ? llega(edad) : '', dibujo: { tipo: 'unidad', id: g.unidad },
      ascensoDe: ascenso ? ascenso.de : null,
    });
  }
  return lista;
}

function mejorasDeEdad(estado, bando, edad, edadJ) {
  const tengo = new Set(estado.jugadores[bando].mejoras ?? []);
  return Object.entries(MEJORAS).filter(([, m]) => m.edad === edad).map(([id, m]) => {
    const sitios = [m.en, ...(m.tambienEn ?? [])].map((t) => EDIFICIOS[t]?.nombre?.[Math.max(edad, edadMinimaDe(estado, t)) - 1] ?? EDIFICIOS[t]?.etiqueta ?? t);
    const motivos = [];
    if (!tengo.has(id)) {
      if (edadJ < edad) motivos.push(llega(edad));
      if (m.requiere && !tengo.has(m.requiere)) motivos.push(`Antes: ${MEJORAS[m.requiere].nombre}`);
    }
    return {
      id, grupo: 'mejoras', nombre: m.nombre, coste: costeTexto(costeDeMejora(estado, bando, id)),
      que: aSegundos(`${m.texto} Se compra en ${sitios.join(' o en ')}. ${tarda(m.turnos)}`),
      estado: tengo.has(id) ? 'hecho' : motivos.length ? 'bloqueado' : 'disponible', motivo: motivos.join('. '),
      requiere: m.requiere ?? null, dibujo: null,
    };
  });
}

// Devuelve { civ, edadActual, edades: [{ edad, nombre, actual, edificios, tropas, mejoras, dioses }] }. Cada elemento: { id, grupo, nombre, coste, que, estado: 'disponible' | 'hecho' | 'bloqueado', motivo, dibujo }.
export function arbolDe(estado, bando) {
  const civ = civDe(estado, bando);
  const edadJ = edadDe(estado, bando);
  const elegidas = new Set(estado.jugadores[bando].bendiciones ?? []);
  const edades = [];
  for (let edad = 1; edad <= EDADES_JUGABLES; edad += 1) {
    edades.push({
      edad, nombre: nombreDeEdad(edad), actual: edad === edadJ,
      edificios: edificiosDeEdad(estado, bando, edad, edadJ),
      tropas: tropasDeEdad(estado, bando, edad, edadJ, civ),
      mejoras: mejorasDeEdad(estado, bando, edad, edadJ),
      dioses: bendicionesDe(civ, edad).map((id) => ({ id, nombre: BENDICIONES[id].nombre, texto: BENDICIONES[id].texto, lado: BENDICIONES[id].lado, elegido: elegidas.has(id) })),
    });
  }
  return { civ, nombreCiv: CIVILIZACIONES[civ]?.nombre ?? 'Mexica', edadActual: edadJ, edades };
}

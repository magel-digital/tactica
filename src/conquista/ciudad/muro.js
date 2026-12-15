// Muro seguido (fase 15): «tirar el muro completo» entre dos casillas con una sola orden. Dos partes:
//  - `planearMuro` (consulta pura): dibuja la línea de tramos entre dos casillas (recta, o en L si no están alineadas), salta las casillas donde no se puede
//    construir y dice el coste total y cuántos tramos se pueden pagar ahora. La pantalla la llama para la vista previa; no cambia nada.
//  - `aplicarMuro` (orden `{ tipo: 'muro', desde: [f, c], hasta: [f, c], unidad? }`): paga los tramos que se pueden pagar, deja todas las obras en el mapa y encadena a
//    uno o dos obreros para que las levanten una detrás de otra sin más órdenes (`u.cadena`, ver `siguienteObra` en economia.js).
// Para quién: acciones.js (la orden), la pantalla (vista previa) y las pruebas. Módulo: Conquista · ciudad mexica (reglas puras, sin pantalla).
// Dar la misma orden dos veces no cobra dos veces: los tramos ya encargados ocupan su casilla y se saltan.

import { MURO, EDIFICIOS, MURO_MEJORA } from './datos.js';
import { motivoNoSolar } from './acciones.js';
import { esPacto, enZonaDelPacto } from './pacto.js';
import {
  enMapa, esAldeano, unidadesDe, nuevoEdificio, recursosDe, puedePagar, costeDeEdificio, vecinos4, pasoHaciaMetas, distancia, edadDe, nivelDe, edificioPorId, edificiosDe,
} from './estado.js';
import { faltaTexto, recursoQueRecoge } from './economia.js';

const TIPO = 'empalizada';

// Las casillas de la línea de `a` a `b`, ambas incluidas. En la misma fila o columna: recta. Si no: en L, con la esquina en `[fila de a, columna de b]`
// (`esquina: 1`) o en `[fila de b, columna de a]` (`esquina: 2`).
export function trazarLinea(a, b, esquina = 1) {
  const [f0, c0] = a, [f1, c1] = b;
  const tramo = (fa, ca, fb, cb) => {
    const lista = [], df = Math.sign(fb - fa), dc = Math.sign(cb - ca);
    let f = fa, c = ca;
    lista.push([f, c]);
    while (f !== fb || c !== cb) { f += df; c += dc; lista.push([f, c]); }
    return lista;
  };
  if (f0 === f1 || c0 === c1) return tramo(f0, c0, f1, c1);
  const [fe, ce] = esquina === 1 ? [f0, c1] : [f1, c0];
  const primero = tramo(f0, c0, fe, ce), segundo = tramo(fe, ce, f1, c1).slice(1);
  return [...primero, ...segundo];
}

// Suma `n` veces un coste.
const porN = (coste, n) => Object.fromEntries(Object.entries(coste).map(([r, v]) => [r, v * n]));

// El plan del muro entre `desde` y `hasta` para `bando`:
// { forma: 'una' | 'recta' | 'ele', trazado, casillas (las que se pueden construir, en orden desde el inicio), saltadas: [{ fila, columna, motivo }],
//   costeTramo, costeTotal (de todas las casillas válidas), caben (cuántas se pueden pagar ya), pagables (las primeras `caben`), coste (de las pagables),
//   falta (frase de lo que falta para pagarlo todo, o null), error (frase si la orden no tiene sentido, o null) }
export function planearMuro(estado, bando, desde, hasta) {
  const vacio = (error) => ({ forma: 'una', trazado: [], casillas: [], saltadas: [], costeTramo: {}, costeTotal: {}, caben: 0, pagables: [], coste: {}, falta: null, error });
  if (!Array.isArray(desde) || !Array.isArray(hasta) || ![...desde, ...hasta].every(Number.isInteger) || desde.length !== 2 || hasta.length !== 2) return vacio('Hace falta una casilla de inicio y otra de final.');
  if (!enMapa(desde[0], desde[1]) || !enMapa(hasta[0], hasta[1])) return vacio('Esa casilla no existe.');
  const costeTramo = costeDeEdificio(estado, bando, TIPO);
  const evaluar = (trazado) => {
    const casillas = [], saltadas = [];
    for (const [f, c] of trazado) {
      const motivo = motivoNoSolar(estado, bando, TIPO, f, c);
      if (motivo) saltadas.push({ fila: f, columna: c, motivo }); else casillas.push([f, c]);
    }
    return { trazado, casillas, saltadas };
  };
  const alineadas = desde[0] === hasta[0] || desde[1] === hasta[1];
  let plan = evaluar(trazarLinea(desde, hasta, 1));
  if (!alineadas) { // en L hay dos esquinas posibles: vale la que deja más tramos construibles (a igualdad, la primera)
    const otra = evaluar(trazarLinea(desde, hasta, 2));
    if (otra.casillas.length > plan.casillas.length) plan = otra;
  }
  if (plan.trazado.length > MURO.maxTramos) return vacio(`Ese muro tendría ${plan.trazado.length} tramos: el máximo es ${MURO.maxTramos}. Marca un final más cerca.`);
  const forma = plan.trazado.length === 1 ? 'una' : (alineadas ? 'recta' : 'ele');
  let caben = 0;
  while (caben < plan.casillas.length && puedePagar(estado, bando, porN(costeTramo, caben + 1))) caben += 1;
  const costeTotal = porN(costeTramo, plan.casillas.length);
  return {
    forma, ...plan, costeTramo, costeTotal, caben, pagables: plan.casillas.slice(0, caben), coste: porN(costeTramo, caben),
    falta: plan.casillas.length > caben ? faltaTexto(estado, bando, costeTotal) : null, error: null,
  };
}

// Los obreros libres que pueden ir a levantar el primer tramo, del más cercano al más lejano (el elegido primero si se dio).
function obrerosParaMuro(estado, bando, [f, c], elegido) {
  const libres = unidadesDe(estado, bando).filter((x) => esAldeano(x) && !x.actuado && !x.movido && !x.obra);
  const ordenados = libres.sort((a, b) => (!!recursoQueRecoge(estado, a) - !!recursoQueRecoge(estado, b)) || (distancia(a, { fila: f, columna: c }) - distancia(b, { fila: f, columna: c })));
  const lista = elegido && libres.includes(elegido) ? [elegido, ...ordenados.filter((x) => x !== elegido)] : ordenados;
  return lista.filter((x) => distancia(x, { fila: f, columna: c }) === 1 || pasoHaciaMetas(estado, x, vecinos4(f, c))).slice(0, MURO.obrerosMax);
}

// Aplica la orden. `elegido`: el obrero que el jugador tenía elegido (o null: van los libres más cercanos). Lanza Error con una frase si no se puede.
export function aplicarMuro(estado, orden, elegido, falla) {
  if (estado.ganador) falla('La partida ya ha terminado.');
  const bando = estado.bandoActivo;
  if (EDIFICIOS[TIPO].soloVivo && !estado.vivo) falla('Ese edificio solo se construye en el modo en tiempo real.');
  const plan = planearMuro(estado, bando, orden.desde, orden.hasta);
  if (plan.error) falla(plan.error);
  if (!plan.casillas.length) falla(plan.saltadas[0]?.motivo ?? 'No se puede levantar ningún tramo ahí.');
  if (!plan.caben) falla(faltaTexto(estado, bando, plan.costeTramo) ?? 'No hay recursos para ningún tramo.');
  const delPacto = !!elegido?.pacto && esPacto(estado, bando); // fase 3 (pactos): un muro de obreros del pacto es del pacto; los demás no pueden levantarlo en su zona
  if (!delPacto && plan.casillas.some(([f, c]) => enZonaDelPacto(estado, bando, f, c))) falla('Ese suelo es del pacto: ahí no crecen tus edificios de siempre. Traza el muro fuera de la zona o usa un obrero del pacto.');
  const obreros = obrerosParaMuro(estado, bando, plan.pagables[0], elegido).filter((x) => !esPacto(estado, bando) || !!x.pacto === delPacto).slice(0, plan.casillas.length); // nunca más obreros que tramos
  if (!obreros.length) falla('No hay ningún obrero libre que pueda llegar hasta el muro.');
  for (const [r, n] of Object.entries(plan.coste)) recursosDe(estado, bando)[r] -= n;
  // Muro de una vez: TODOS los tramos trazados quedan encargados. Los que no se pueden pagar ahora quedan marcados `sinPagar`: el obrero los cobra al llegar y,
  // si aún no hay recursos, espera con un aviso y sigue solo en cuanto los haya (ver paso 1 de iniciarTurno).
  const obras = plan.casillas.map(([f, c], k) => nuevoEdificio(estado, TIPO, bando, [f, c], { terminado: false }));
  obras.forEach((e, k) => { if (k >= plan.caben) e.sinPagar = true; });
  if (delPacto) for (const e of obras) e.pacto = true;
  obreros.forEach((u, i) => { // los tramos se reparten por turnos entre los obreros: el primero para el primer obrero, el segundo para el segundo…
    const suyos = obras.filter((_, k) => k % obreros.length === i);
    if (!u.volverA && (recursoQueRecoge(estado, u) || u.tarea)) u.volverA = [u.fila, u.columna];
    u.destino = null; u.tarea = null; u.postura = null;
    u.obra = suyos[0].id; u.cadena = suyos.slice(1).map((e) => e.id);
    u.actuado = true; u.movido = true;
  });
  return obras.map((e, k) => ({ tipo: 'construir', unidad: obreros[k % obreros.length].id, bando, edificio: e.id, clase: TIPO, fila: e.fila, columna: e.columna, lejos: true, muro: true }));
}

// ---------------------------------------------------------------
// Fase 16: mejorar el muro (no es automático)
// ---------------------------------------------------------------
const esMuroOPuerta = (e) => e.tipo === 'empalizada' || e.tipo === 'puerta';
// Lo que cuesta y tarda llevar un tramo (o puerta) de su nivel al de la edad actual (suma de los niveles que se saltan); null si no se puede mejorar.
export function planDeMejoraMuro(estado, e) {
  if (!esMuroOPuerta(e) || !e.terminado || e.mejora || e.mejoraEspera) return null;
  const desde = nivelDe(estado, e), hasta = edadDe(estado, e.bando);
  if (desde >= hasta) return null;
  const coste = {}; let turnos = 0;
  for (let n = desde + 1; n <= hasta; n += 1) { for (const [r, v] of Object.entries(MURO_MEJORA.coste[n])) coste[r] = (coste[r] ?? 0) + v; turnos += MURO_MEJORA.turnos[n]; }
  return { desde, hasta, coste, turnos };
}
// Los tramos y puertas propios unidos (también en diagonal) al tocado, empezando por él, en orden de cercanía.
export function muralla(estado, e) {
  const todos = edificiosDe(estado, e.bando).filter(esMuroOPuerta), visto = new Set([e.id]), lista = [e];
  for (let i = 0; i < lista.length; i += 1) {
    for (const o of todos) if (!visto.has(o.id) && Math.max(Math.abs(o.fila - lista[i].fila), Math.abs(o.columna - lista[i].columna)) <= 1) { visto.add(o.id); lista.push(o); }
  }
  return lista;
}
// Resumen para la pantalla: { tramo: plan | null, toda: { n, coste, pagables } }.
export function resumenMejoraMuro(estado, e) {
  const tramos = muralla(estado, e).map((x) => ({ x, plan: planDeMejoraMuro(estado, x) })).filter((t) => t.plan);
  const coste = {}; for (const t of tramos) for (const [r, v] of Object.entries(t.plan.coste)) coste[r] = (coste[r] ?? 0) + v;
  return { tramo: planDeMejoraMuro(estado, e), toda: { n: tramos.length, coste } };
}
// Orden { tipo: 'mejorarMuro', edificio, todo? }: se cobra y el tramo tarda en subir; mientras tanto sigue con su nivel. Con `todo`, se pagan los que se puedan, empezando por el tocado.
export function aplicarMejoraMuro(estado, orden, falla) {
  const e = edificioPorId(estado, orden.edificio);
  if (!e || e.bando !== estado.bandoActivo || !esMuroOPuerta(e)) falla('Eso no es un tramo de tu muralla.');
  if (!e.terminado) falla('Espera a que se termine de levantar.');
  const lista = orden.todo ? muralla(estado, e) : [e];
  const sucesos = []; let falto = null;
  for (const x of lista) {
    const plan = planDeMejoraMuro(estado, x);
    if (!plan) continue;
    if (!puedePagar(estado, x.bando, plan.coste)) {
      falto ??= faltaTexto(estado, x.bando, plan.coste);
      if (orden.todo) { x.mejoraEspera = true; sucesos.push({ tipo: 'mejorar-muro', edificio: x.id, bando: x.bando, nivel: plan.hasta, espera: true }); continue; } // toda la muralla de una vez: el resto queda en cola y se paga en cuanto haya recursos
      falla(falto);
    }
    for (const [r, n] of Object.entries(plan.coste)) recursosDe(estado, x.bando)[r] -= n;
    x.mejora = { restante: plan.turnos, aNivel: plan.hasta };
    sucesos.push({ tipo: 'mejorar-muro', edificio: x.id, bando: x.bando, nivel: plan.hasta });
  }
  if (!sucesos.length) falla(falto ?? (orden.todo ? 'Toda la muralla está ya al nivel de tu edad.' : 'Este tramo ya está al nivel de tu edad (o ya lo están mejorando).'));
  return sucesos;
}

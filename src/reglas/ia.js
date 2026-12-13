// La máquina: decide las acciones de su bando en su turno. No sortea nada al pensar.
// Para quién: la pantalla (la llama en el turno de la máquina y anima la lista) y las pruebas.
// Módulo: núcleo (reglas). REGLAS.md apartado 8; REGLAS-2.md apartado 6 (+3 si el golpe tiene ventaja especial);
// REGLAS-3.md apartado 9 (equipo): cambia de arma si la suya está mellada, usa vendas o vino y afila. Sin azar.
// Con el reglamento campaña (REGLAS-3 apartado 9): puntúa por VALOR ESPERADO (daño × probabilidad de acertar, contando el
// crítico, y el riesgo de recibir daño y de caer) y usa los objetos de evolución en cuanto puede. Pensar no sortea: la previsión
// y las copias de simulación no avanzan el azar guardado; las tiradas reales ocurren cuando la acción se aplica de verdad.
//
// turnoDeLaMaquina(estado) devuelve la lista de acciones (ver partida.js) en orden, con
// 'terminarTurno' al final. No cambia el estado que recibe: simula sobre una copia.

import { CURACION, PUNTOS_IA } from './datos.js';
import { estaMellada, puedeEmpunar, poderDe, armaDesgastada, datosDeObjeto } from './equipo.js';
import { clonarEstado, unidadPorId, aliadosContiguos, distancia, defensaDelTerreno } from './estado.js';
import { casillasAlcanzables, costesHastaObjetivo } from './movimiento.js';
import { preverCombate, alcanceValido } from './combate.js';
import { accionesPosibles, aplicarAccion } from './partida.js';

// Puntuación que se usa para elegir acciones que son prioridad de la máquina
// (curar a un herido grave, dar Orden). Va por delante de cualquier ataque.
const PRIORIDAD = 1000;

// Devuelve la lista completa de acciones de la máquina en este turno.
export function turnoDeLaMaquina(estado) {
  if (estado.ganador) return [];
  if (estado.bandoActivo !== estado.bandoMaquina) {
    throw new Error('No es el turno de la máquina.');
  }
  let s = clonarEstado(estado);
  const acciones = [];

  // Cada unidad de la máquina, en orden fijo, hasta que todas hayan actuado.
  // Una unidad puede volver a actuar si el Centurión le da Orden; el bucle la vuelve a
  // tomar porque sigue sin actuar.
  while (!s.ganador) {
    const siguiente = s.unidades.find((u) => u.bando === s.bandoMaquina && !u.actuado);
    if (!siguiente) break;
    // Antes de decidir: si el arma está mellada y lleva otra que pueda empuñar, la cambia (gratis, no gasta la acción).
    const cambio = equiparSiMellada(s, siguiente.id);
    if (cambio) {
      s = aplicarAccion(s, cambio).estado;
      acciones.push(cambio);
    }
    for (const accion of planificarUnidad(s, siguiente.id)) {
      s = aplicarAccion(s, accion).estado;
      acciones.push(accion);
    }
  }

  // Si la partida ha terminado no hace falta (ni se puede) terminar el turno.
  if (!s.ganador) acciones.push({ tipo: 'terminarTurno' });
  return acciones;
}

// Decide qué hace una unidad: moverse a una casilla y hacer una acción (o esperar).
// Devuelve la lista [mover?, accion] ya ordenada.
function planificarUnidad(s, unidadId) {
  const u = unidadPorId(s, unidadId);
  const casillas = u.movido
    ? [{ fila: u.fila, columna: u.columna }]
    : casillasAlcanzables(s, unidadId);

  // 1. Mirar todas las casillas a las que llega y todas las acciones de cada una.
  let mejor = null;
  for (const c of casillas) {
    const esPropia = c.fila === u.fila && c.columna === u.columna;
    const s1 = esPropia
      ? s
      : aplicarAccion(s, { tipo: 'mover', unidadId, destino: [c.fila, c.columna] }).estado;
    for (const accion of accionesPosibles(s1, unidadId)) {
      if (accion.tipo === 'mover' || accion.tipo === 'esperar') continue;
      const r = puntuar(s1, accion);
      if (r === null) continue;
      if (mejor === null || r.valor > mejor.valor) {
        mejor = { valor: r.valor, derriba: r.derriba, accion, destino: esPropia ? null : [c.fila, c.columna] };
      }
    }
  }

  // Equipo (REGLAS-3 apartado 9): salvo que haya una prioridad (curar, orden) o pueda derribar a alguien, usa vendas o vino si
  // a quien cura le falta la mitad de la vida o más, y afila el arma si la tiene mellada. Cada uso gasta la acción de la unidad.
  const derribaYa = mejor?.derriba === true;
  if (!(mejor && mejor.valor >= PRIORIDAD) && !derribaYa) {
    const evolucion = accionDeEvolucion(s, u);
    if (evolucion) return [evolucion];
    const cura = mejorCura(s, u);
    if (cura) return [cura];
    if (estaMellada(u)) {
      const piedra = accionDePiedra(s, u);
      if (piedra) return [piedra];
    }
  }

  if (mejor) {
    return mejor.destino
      ? [{ tipo: 'mover', unidadId, destino: mejor.destino }, mejor.accion]
      : [mejor.accion];
  }

  // 2. Si no hay nada útil: acercarse al enemigo más próximo (y esperar).
  const destino = casillaDeAcercamiento(s, u, casillas);
  const esPropia = destino.fila === u.fila && destino.columna === u.columna;
  const plan = [];
  if (!esPropia) plan.push({ tipo: 'mover', unidadId, destino: [destino.fila, destino.columna] });
  plan.push({ tipo: 'esperar', unidadId });
  return plan;
}

// Si el arma de la unidad está mellada y lleva otra que su clase pueda empuñar y no esté mellada, la acción de cambiarla
// (la de más poder; en empate, la de más usos; luego, la primera). Si no, null.
function equiparSiMellada(s, unidadId) {
  const u = unidadPorId(s, unidadId);
  if (u.equipado || !estaMellada(u)) return null;
  let mejor = null;
  u.equipo.mochila.forEach((it, indice) => {
    if (it.tipo !== 'arma' || it.usos === 0 || !puedeEmpunar(u, it.id)) return;
    const valor = poderDe(it.id, it.calidad) * 1000 + (it.usos ?? 0);
    if (!mejor || valor > mejor.valor) mejor = { valor, indice };
  });
  return mejor ? { tipo: 'equipar', unidadId, indice: mejor.indice } : null;
}

// Mejor uso de vendas o vino desde donde está: sobre quien tenga perdida la mitad de su vida o más, la cura mayor primero
// (en empate, él mismo antes que un aliado). null si no hay nadie así. No se mueve: se cura donde está.
function mejorCura(s, u) {
  let mejor = null;
  for (const a of accionesPosibles(s, u.id)) {
    if (a.tipo !== 'usar' || a.objetivoId === undefined) continue;
    const objetivo = unidadPorId(s, a.objetivoId);
    const perdida = objetivo.pvMax - objetivo.pv;
    if (perdida * 2 < objetivo.pvMax) continue;
    const valor = Math.min(datosDeObjeto(u.equipo.mochila[a.indice].id).cura, perdida);
    if (!mejor || valor > mejor.valor) mejor = { valor, accion: a };
  }
  return mejor ? mejor.accion : null;
}

// Objeto de evolución que la unidad puede usar ya (nivel y rango en regla), si lo lleva; null si no. Solo en campaña.
function accionDeEvolucion(s, u) {
  return accionesPosibles(s, u.id).find((a) => a.tipo === 'usar' && datosDeObjeto(u.equipo.mochila[a.indice].id).efecto === 'evolucion') ?? null;
}

// La piedra de afilar de la mochila, si el arma está gastada y no la usa ya otra cosa; null si no hay.
function accionDePiedra(s, u) {
  if (!armaDesgastada(u)) return null;
  const indice = u.equipo.mochila.findIndex((it) => it.tipo === 'objeto' && datosDeObjeto(it.id).efecto === 'afilar');
  return indice >= 0 ? { tipo: 'usar', unidadId: u.id, indice } : null;
}

// Puntuación de una acción tal y como pide el apartado 8. null = no vale la pena.
function puntuar(s1, accion) {
  switch (accion.tipo) {
    case 'atacar':
    case 'capturar': {
      const capturar = accion.tipo === 'capturar';
      const p = preverCombate(s1, accion.unidadId, accion.objetivoId, { capturar });
      let valor = p.dañoAtacante - p.dañoDefensor;
      if (p.derribaDefensor) valor += PUNTOS_IA.derriba;
      if (p.capturaDefensor) valor += PUNTOS_IA.capturaExtra;
      if (p.esperadoAtacante !== undefined) {
        // Campaña: valor esperado. El daño cuenta por su probabilidad (acierto y crítico) y derribar o caer cuentan por la
        // probabilidad de acertar el golpe que lo decide.
        const probDe = (g) => (g ? g.acierto / 100 : 0);
        const golpeDerriba = p.golpes.find((g) => g.quien === 'atacante' && g.derriba);
        const golpeCae = p.golpes.find((g) => g.quien === 'defensor' && g.derriba);
        valor = p.esperadoAtacante - p.esperadoDefensor;
        if (golpeDerriba) valor += PUNTOS_IA.derriba * probDe(golpeDerriba) + (p.capturaDefensor ? PUNTOS_IA.capturaExtra * probDe(golpeDerriba) : 0);
        if (golpeCae) valor -= PUNTOS_IA.derriba * probDe(golpeCae); // riesgo de caer al recibir el contraataque
      }
      // +3 si algún golpe del atacante tiene un bonus o multiplicador a favor (triángulo, montura, armadura, etc.).
      if (p.golpes.some((g) => g.quien === 'atacante' && g.ventaja)) valor += PUNTOS_IA.ventajaEspecial;
      return valor >= PUNTOS_IA.minimoUtil ? { valor, derriba: p.derribaDefensor && (p.esperadoAtacante === undefined || p.golpes.find((g) => g.quien === 'atacante' && g.derriba)?.acierto >= 90) } : null;
    }
    case 'curar': {
      // El Sacerdote cura si un aliado contiguo ha perdido 8 PV o más (prioridad).
      const aliado = unidadPorId(s1, accion.aliadoId);
      const perdida = aliado.pvMax - aliado.pv;
      return perdida >= CURACION.perdidaMinimaParaCurar ? { valor: PRIORIDAD + perdida, derriba: false } : null;
    }
    case 'orden': {
      // El Centurión usa Orden sobre el aliado agotado contiguo de mayor FUE,
      // solo si ese aliado tendría algún enemigo al que atacar (prioridad).
      if (!CURACION.centurionOrden) return null;
      const preferido = aliadoPreferidoParaOrden(s1, unidadPorId(s1, accion.unidadId));
      if (!preferido || preferido.id !== accion.aliadoId) return null;
      const tras = aplicarAccion(s1, accion).estado;
      return tieneObjetivoAlcanzable(tras, accion.aliadoId) ? { valor: PRIORIDAD, derriba: false } : null;
    }
    default:
      return null;
  }
}

// Aliado contiguo agotado de mayor FUE (en empate, el primero de la lista).
function aliadoPreferidoParaOrden(s, centurion) {
  let mejor = null;
  for (const a of aliadosContiguos(s, centurion)) {
    if (!a.actuado) continue;
    if (mejor === null || a.fue > mejor.fue) mejor = a;
  }
  return mejor;
}

// ¿Puede esta unidad atacar a algún enemigo desde alguna de las casillas a las que llega?
function tieneObjetivoAlcanzable(s, unidadId) {
  const u = unidadPorId(s, unidadId);
  for (const c of casillasAlcanzables(s, unidadId)) {
    const desde = { ...u, fila: c.fila, columna: c.columna };
    if (s.unidades.some((o) => o.bando !== u.bando && alcanceValido(s, desde, o))) return true;
  }
  return false;
}

// Casilla a la que se acerca una unidad sin nada útil que hacer. Se acerca por el CAMINO real de su forma de
// moverse (rodea el río y cruza por el vado o el puente que le valga), no en línea recta: así no se queda parada
// mirando al enemigo desde la otra orilla. Objetivo: el enemigo al que menos le cuesta llegar (en empate, el más
// cercano en línea recta y luego el primero de la lista). Entre las casillas a las que llega, la de menor coste
// restante; a igualdad, la de mejor defensa de terreno (el vado resta, así que no se queda en él sin necesidad);
// si sigue habiendo empate, la primera en el orden del tablero. Puede ser la casilla propia (entonces se queda).
function casillaDeAcercamiento(s, u, casillas) {
  const enemigos = s.unidades.filter((o) => o.bando !== u.bando);
  if (enemigos.length === 0) return { fila: u.fila, columna: u.columna };

  // Un mapa de costes por enemigo; el objetivo es el de menor coste desde donde está la unidad.
  const mapas = new Map(enemigos.map((e) => [e, costesHastaObjetivo(s, u, e)]));
  const costeDesde = (e, c) => mapas.get(e).get(`${c.fila},${c.columna}`) ?? Infinity;
  let objetivo = enemigos[0];
  for (const e of enemigos) {
    const mejorCoste = costeDesde(objetivo, u);
    const coste = costeDesde(e, u);
    if (coste < mejorCoste || (coste === mejorCoste && distancia(u, e) < distancia(u, objetivo))) objetivo = e;
  }

  let mejor = null;
  let mejorCoste = Infinity;
  let mejorDistancia = Infinity;
  let mejorDefensa = -Infinity;
  for (const c of casillas) {
    const coste = costeDesde(objetivo, c);
    // Si el objetivo es inalcanzable por tierra (isla), se vuelve a la distancia en línea recta.
    const d = distancia(c, objetivo);
    const defensa = defensaDelTerreno(s, { ...u, fila: c.fila, columna: c.columna });
    const mejora = coste < mejorCoste || (coste === mejorCoste && (d < mejorDistancia || (d === mejorDistancia && defensa > mejorDefensa)));
    if (mejora) {
      mejor = c;
      mejorCoste = coste;
      mejorDistancia = d;
      mejorDefensa = defensa;
    }
  }
  return mejor;
}

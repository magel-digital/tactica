// Reglamento «campaña»: estadísticas (las nueve), probabilidades de acierto y crítico, experiencia, subidas de nivel,
// talentos de nivel 10 y evolución con objeto. Para quién: combate.js, partida.js, ia.js y la pantalla (fichas, previsión).
// Módulo: núcleo (reglas). REGLAS-3 apartados 3 (estadísticas, niveles, evoluciones) y 12.1 (objetos de evolución).
// Lógica pura: las funciones que dicen «CAMBIA» modifican la unidad o el estado que reciben (siempre una copia de trabajo).
//
// Interruptor: todo esto solo se usa si estado.reglamento === 'campana'. Sin ese campo la partida es «clásica» (sin azar,
// sin niveles) y las reglas de siempre quedan exactamente como estaban.

import {
  UNIDADES, AZAR, CRITICO_ARMA, NIVELES, ESTADISTICAS, CRECIMIENTO, ESTADISTICAS_CAMPANA, TALENTOS, OBJETOS_EVOLUCION,
  REPARTO_EVOLUCION,
} from './datos.js';
import { sortearPorcentaje, crearAzar } from './azar.js';
import { crearPartida, terrenoEn, unidadesDeBando } from './estado.js';
import { objetoNuevo, hayHueco } from './equipo.js';
import { aplicarRango, hayMiticoEnBando } from './evolucion.js';

// ---------------------------------------------------------------
// Interruptor y nombres
// ---------------------------------------------------------------

// ¿Se juega con el reglamento de campaña (niveles y azar)? Si no, es el clásico.
export const esCampana = (estado) => estado?.reglamento === 'campana';

// Los dos reglamentos que se pueden elegir al empezar (texto para la pantalla de inicio).
export const REGLAMENTOS = {
  clasico: { nombre: 'Clásica (sin azar)', texto: 'Las reglas de siempre: lo que ves en la previsión es lo que pasa. Sin niveles ni suerte.' },
  campana: { nombre: 'Con niveles y azar (nuevo)', texto: 'Los golpes pueden fallar o ser críticos, las unidades ganan experiencia y suben de nivel, y evolucionan con un objeto.' },
};

// ---------------------------------------------------------------
// Probabilidades (REGLAS-3 apartado 3.2). Sin sortear nada.
// ---------------------------------------------------------------

// Talento de la unidad (su ficha completa en TALENTOS) o null.
export function talentoDe(u) {
  if (!u.talento) return null;
  return (TALENTOS[ESTADISTICAS_CAMPANA[u.tipo]?.rol] ?? []).find((t) => t.id === u.talento) ?? null;
}

// % de que el golpe de `atacante` acierte a `defensor`, con el desglose para mostrarlo.
//   90 + 2×HAB + SUE÷2 del que golpea − (2×AGI + SUE÷2 del que recibe) − terreno (bosque 15, colina 10) ± 10 del triángulo; entre 40 y 100.
// `triangulo`: 1 si el arma del que golpea vence a la del rival, −1 si pierde, 0 si no hay relación.
export function probabilidadAcierto(estado, atacante, defensor, triangulo = 0) {
  const a = AZAR.acierto;
  const terreno = defensor.seMueve === 'volador' ? 0 : (a.terreno[terrenoEn(estado, defensor.fila, defensor.columna)] ?? 0);
  const bruto = a.base + a.porHab * atacante.hab + Math.floor(atacante.sue / 2)
    - (a.porAgi * defensor.agi + Math.floor(defensor.sue / 2)) - terreno + triangulo * a.triangulo;
  return { porcentaje: Math.max(a.minimo, Math.min(a.maximo, bruto)), bruto, terreno, triangulo: triangulo * a.triangulo };
}

// % de crítico: HAB÷2 + crítico del arma (+ talento Tiro certero) − SUE del rival; entre 0 y 50. Capturar no hace crítico (0).
export function probabilidadCritico(atacante, defensor, { capturar = false } = {}) {
  const c = AZAR.critico;
  if (capturar) return { porcentaje: 0, bruto: 0 };
  const arma = atacante.equipo?.arma ? (CRITICO_ARMA[atacante.equipo.arma.id] ?? 0) : 0;
  const talento = talentoDe(atacante)?.critico ?? 0;
  const bruto = Math.floor(atacante.hab / c.divisorHab) + arma + talento - defensor.sue;
  return { porcentaje: Math.max(c.minimo, Math.min(c.maximo, bruto)), bruto };
}

// Daño de un golpe crítico: ×1,5 redondeando hacia abajo (mínimo 1).
export const danoCritico = (dano) => Math.max(1, Math.floor(dano * AZAR.critico.multiplicador));

// ---------------------------------------------------------------
// Estadísticas de partida
// ---------------------------------------------------------------

// Pone a la unidad las estadísticas de campaña de nivel 1 (HAB, AGI, SUE, MAG, nivel, experiencia y talento). CAMBIA la unidad.
function estadisticasDeCampana(u) {
  const e = ESTADISTICAS_CAMPANA[u.tipo];
  u.nivel = 1;
  u.xp = 0;
  u.hab = e.hab;
  u.agi = e.agi;
  u.sue = e.sue;
  u.mag = e.mag;
  u.talento = null;
  u.talentoPendiente = false;
}

// Convierte una partida clásica recién creada en una de campaña (CAMBIA el estado).
//   semilla: la del azar (entero). nivelInicial: 1, 15 o 35: sube a todas las unidades con su crecimiento y el azar de la partida.
// Reparte además los objetos de evolución de la escaramuza de prueba (REPARTO_EVOLUCION).
export function iniciarCampana(estado, { semilla = 1, nivelInicial = 1 } = {}) {
  if (!NIVELES.inicialesEnSimulacion.includes(nivelInicial)) throw new Error(`Nivel inicial no válido: ${nivelInicial}.`);
  estado.reglamento = 'campana';
  estado.azar = crearAzar(semilla);
  estado.nivelInicial = nivelInicial;
  estado.heridos = [];
  for (const u of estado.unidades) {
    estadisticasDeCampana(u);
    for (const id of REPARTO_EVOLUCION[u.tipo] ?? []) if (hayHueco(u)) u.equipo.mochila.push(objetoNuevo(id));
  }
  // Se sube nivel a nivel, unidad a unidad en el orden de la lista, para que cada partida con la misma semilla salga igual.
  for (const u of estado.unidades) {
    for (let n = 2; n <= nivelInicial; n += 1) {
      subirUnNivel(estado, u);
      if (n === NIVELES.nivelTalento) asignarTalentoAutomatico(u);
    }
  }
  return estado;
}

// ---------------------------------------------------------------
// Subida de nivel (REGLAS-3 apartado 3.3)
// ---------------------------------------------------------------

// Sortea el crecimiento de UN nivel de esa unidad y se lo aplica (CAMBIA unidad y el azar del estado).
// Siempre se sortean 9 números (uno por estadística). Entre 2 y 5 puntos: si faltan se completan con los de mayor porcentaje;
// si sobran se quitan los de menor porcentaje. Devuelve las ganancias { pvMax, fue, ... } (solo las que suben).
export function subirUnNivel(estado, u) {
  const pct = CRECIMIENTO[ESTADISTICAS_CAMPANA[u.tipo].perfil];
  const gana = {};
  for (const stat of ESTADISTICAS) {
    const r = sortearPorcentaje(estado.azar);
    let g;
    if (stat === 'pvMax') g = Math.floor(pct.pvMax / 100) + (r < pct.pvMax % 100 ? 1 : 0);
    else g = r < pct[stat] ? 1 : 0;
    if (g > 0) gana[stat] = g;
  }
  const total = () => Object.values(gana).reduce((s, x) => s + x, 0);
  // Orden de «mayor a menor porcentaje» (a igualdad, el orden de la tabla).
  const porPorcentaje = [...ESTADISTICAS].sort((x, y) => pct[y] - pct[x] || ESTADISTICAS.indexOf(x) - ESTADISTICAS.indexOf(y));
  while (total() > NIVELES.puntosMax) {
    const quitar = [...porPorcentaje].reverse().find((s) => gana[s] > 0);
    gana[quitar] -= 1;
    if (gana[quitar] === 0) delete gana[quitar];
  }
  while (total() < NIVELES.puntosMin) {
    const poner = porPorcentaje.find((s) => !gana[s]);
    gana[poner] = 1;
  }
  for (const [stat, g] of Object.entries(gana)) {
    u[stat] += g;
    if (stat === 'pvMax') u.pv += g;
  }
  u.nivel += 1;
  return gana;
}

// ---------------------------------------------------------------
// Experiencia (REGLAS-3 apartado 3.3)
// ---------------------------------------------------------------

// Experiencia que da una acción: base + 5 por cada nivel que el rival esté por encima (o −5 por cada uno por debajo); mínimo 1.
// nivelRival: nivel del rival (o null en acciones de apoyo y fin de batalla, que no dependen del rival).
export function experienciaDe(base, nivelPropio, nivelRival = null) {
  if (nivelRival === null) return Math.max(NIVELES.xpMinimo, base);
  return Math.max(NIVELES.xpMinimo, base + NIVELES.xpPorNivelDeDiferencia * (nivelRival - nivelPropio));
}

// Suma experiencia a una unidad y sube de nivel las veces que toque (CAMBIA unidad y azar). Devuelve sucesos:
//   { tipo: 'xp', unidadId, cantidad, xp, nivel } y, por cada subida, { tipo: 'subio_nivel', unidadId, nivel, ganancias, ... }.
// En nivel 50 no se gana más experiencia. Un jugador elige su talento (pendiente); la máquina lo elige sola.
export function ganarExperiencia(estado, u, cantidad, motivo) {
  const sucesos = [];
  if (u.nivel >= NIVELES.maximo || cantidad <= 0) return sucesos;
  u.xp += cantidad;
  sucesos.push({ tipo: 'xp', unidadId: u.id, cantidad, motivo, xp: u.xp, nivel: u.nivel });
  while (u.xp >= NIVELES.xpPorNivel && u.nivel < NIVELES.maximo) {
    u.xp -= NIVELES.xpPorNivel;
    const ganancias = subirUnNivel(estado, u);
    if (u.nivel >= NIVELES.maximo) u.xp = 0;
    sucesos.push({ tipo: 'subio_nivel', unidadId: u.id, nivel: u.nivel, ganancias, xp: u.xp, pv: u.pv, pvMax: u.pvMax });
    if (u.nivel === NIVELES.nivelTalento && !u.talento) {
      if (u.bando === estado.bandoMaquina) {
        const elegido = asignarTalentoAutomatico(u);
        sucesos.push({ tipo: 'talento', unidadId: u.id, talento: elegido, automatico: true });
      } else {
        u.talentoPendiente = true;
        sucesos.push({ tipo: 'talento_pendiente', unidadId: u.id });
      }
    }
  }
  return sucesos;
}

// Experiencia de acabar la batalla: la ganan las unidades del bando vencedor que siguen en pie (REGLAS-3 apartado 3.3).
export function experienciaDeFinDeBatalla(estado, ganador) {
  const sucesos = [];
  for (const u of unidadesDeBando(estado, ganador)) {
    sucesos.push(...ganarExperiencia(estado, u, NIVELES.xpTerminarBatalla, 'fin_batalla'));
  }
  return sucesos;
}

// ---------------------------------------------------------------
// Talentos de nivel 10 (REGLAS-3 apartado 3.4)
// ---------------------------------------------------------------

// Talentos que se pueden elegir de esa unidad (los que ya tienen efecto escrito).
export function talentosElegibles(u) {
  return (TALENTOS[ESTADISTICAS_CAMPANA[u.tipo]?.rol] ?? []).filter((t) => !t.pendiente);
}

// Aplica un talento a la unidad (CAMBIA la unidad): lo guarda y suma sus números fijos. Devuelve el talento aplicado.
export function aplicarTalento(u, talentoId) {
  const t = talentosElegibles(u).find((x) => x.id === talentoId);
  if (!t) throw new Error(`${u.nombre} no puede elegir el talento «${talentoId}».`);
  if (u.talento) throw new Error(`${u.nombre} ya tiene un talento.`);
  if (u.nivel < NIVELES.nivelTalento) throw new Error(`${u.nombre} aún no es nivel ${NIVELES.nivelTalento}.`);
  u.talento = t.id;
  u.talentoPendiente = false;
  for (const [stat, v] of Object.entries(t.stat ?? {})) u[stat] += v;
  if (t.alcance2) { u.alcance = Math.max(u.alcance, 2); u.alcanceMinimo = 1; } // Alcance: también a 2 casillas
  return t;
}

// La máquina (y la salida a nivel 15 o 35) elige siempre el primer talento disponible, sin sortear nada.
function asignarTalentoAutomatico(u) {
  const t = talentosElegibles(u)[0];
  if (!t) return null;
  aplicarTalento(u, t.id);
  return t.id;
}

// ---------------------------------------------------------------
// Evolución con objeto (REGLAS-3 apartados 3.4 y 12.1)
// ---------------------------------------------------------------

// ¿Puede esta unidad evolucionar ahora con ese objeto? Devuelve null si sí, o el motivo en castellano si no.
export function motivoNoEvoluciona(estado, u, objetoId) {
  const o = OBJETOS_EVOLUCION[objetoId];
  if (!o) return 'No es un objeto de evolución.';
  if (u.bando !== o.bando) return `${o.nombre} es de ${o.bando === 'romanos' ? 'Roma' : 'los mexicas'}.`;
  if (u.rango !== o.rangoDestino - 1) return u.rango >= o.rangoDestino ? `${u.nombre} ya ha evolucionado.` : `Antes necesita la primera evolución.`;
  if (u.nivel < o.nivelMinimo) return `Hace falta nivel ${o.nivelMinimo} (es nivel ${u.nivel}).`;
  if (o.rangoDestino === 3) {
    if (!UNIDADES[u.tipo].evolucion.rango3) return `${UNIDADES[u.tipo].nombre} no tiene segunda evolución todavía.`;
    if (hayMiticoEnBando(estado, u.bando)) return 'Solo puede haber un ser mítico por bando.';
  }
  return null;
}

// Evoluciona a la unidad (CAMBIA la unidad). Devuelve los sucesos 'subio_rango'.
export function evolucionar(estado, u) {
  const sucesos = [];
  aplicarRango(u, u.rango + 1, sucesos);
  return sucesos;
}

// Resumen para la pantalla: lo que le falta o le sirve a la unidad para evolucionar (null si no hay objeto de evolución).
export function estadoDeEvolucion(estado, u) {
  const it = u.equipo?.mochila?.find((x) => x.tipo === 'objeto' && OBJETOS_EVOLUCION[x.id]);
  if (!it) return null;
  const motivo = motivoNoEvoluciona(estado, u, it.id);
  return { objetoId: it.id, nombre: OBJETOS_EVOLUCION[it.id].nombre, puede: motivo === null, motivo };
}


// ---------------------------------------------------------------
// Partida de campaña nueva
// ---------------------------------------------------------------

// Crea una partida con el reglamento de campaña: la de siempre más niveles, estadísticas y azar con semilla.
//   semilla: entero (la misma semilla con las mismas decisiones da la misma partida). nivelInicial: 1, 15 o 35.
export function crearPartidaCampana({ bandoJugador, semilla = 1, nivelInicial = 1 } = {}) {
  return iniciarCampana(crearPartida({ bandoJugador }), { semilla, nivelInicial });
}

// La máquina de la ciudad mexica: juega un turno entero como lo haría una persona sencilla pero con idea: manda a cazar pronto (también a las manadas
// del medio del mapa, que es donde se choca con el rival), construye casas, casa de guerreros, milpas y atalaya, avanza de edad, recluta, mejora la tropa,
// defiende su edificio principal y su caza, se esconde en el bosque junto a la manada y ataca cuando tiene ventaja.
// Fase 6: la máquina persigue (`perseguir`) en vez de atacar paso a paso y encarga varios obreros seguidos; no usa el punto de reunión.
// Para quién: la pantalla (turno del rival), las pruebas y la simulación máquina contra máquina. Módulo: Conquista · ciudad mexica (reglas puras).
// No hace trampas: solo mira lo que ve (una unidad escondida en el bosque no existe para ella hasta que se le pega). Cada llamada a `decidirOrden`
// devuelve UNA orden (o «terminar»), y cada orden gasta algo del turno (el movimiento o la acción de una unidad, un recurso, una cola), así que el turno siempre acaba.
// Fase 9: la máquina compra mejoras de edificios con criterio (`comprarMejora`) y manda un soldado a tomar los sitios del mapa; los tiradores se colocan a su alcance máximo.
// Fase 7: la máquina juega con la misma niebla: no conoce la posición ni lo que tiene el rival hasta verlo; antes lo supone al otro lado del mapa y, al verlo, se acuerda de sus edificios.
// Fase 14 (tiempo real): construye graneros, leñeras y canteras junto al recurso cuando sus obreros recogen lejos de una entrega, y una torre de vigía en la 1.ª edad (con moderación).
// Fase 15: la máquina sube a la 3.ª edad cuando puede (con al menos 4 soldados), mete algún guerrero águila entre la tropa de cuerpo y compra calzadas, armadura de algodón y flechas de fuego.
// Fase 13: la máquina entrena tropa antes que obras en la 2.ª edad, manda a su obrero más cercano a la casa si andan lejos y usa el corral de fieras.

import { eleccionCultoDeLaMaquina } from './cultos.js';
import { eleccionBonifDeLaMaquina } from './bonif-civ.js';
import { CULTOS, ENTRENAMIENTO, idCulto, IA, TROPA_POR_EDAD, UNIDADES, EDIFICIOS, AVANCE_EDAD, MEJORAS, ENTREGA, FILAS, COLUMNAS, BONO_ATALAYA, EDADES_JUGABLES, CORRAL_TRABAJO, REPARACION, alCambiarMapa } from './datos.js';
import { MOVIMIENTO } from '../../reglas/datos.js';
import {
  unidadesDe, edificiosDe, principal, otroBando, rivalConocido, edificiosRivalesConocidos, esAldeano, esSoldado, esAtalaya, distancia, alcanzables, unidadEn, edificioEn, vecinos4,
  movDe, recursosDe, puedePagar, poblacion, topePoblacion, techoPoblacion, edadDe, avanceDe, costeDeAvance, costeDeMejora, edificioPorId, azar, armaDe, statsDe, statsEfectivos, terrenoEn, rivalesVisibles, esOrilla, casillaExplorada, sitiosDe,
  TablaCostes, pasoHaciaMetas
} from './estado.js';
import { aplicar, sitiosDeObra, motivoNoConstruir, motivoNoAvanzar, motivoNoInvestigar, objetivosDe, obrasParaAyudar } from './acciones.js';
import { preverAtaque } from './combate.js';
import { cierreActivo, filasDeEntrenamiento } from './cierre-antiguo.js';
import { motivoNoReclutar, recursoQueRecoge, tieneMina, motivoNoEntrenar, obrerosParaEntrenar, ingresosPorTurno, golpeadoHace } from './economia.js';

// ---------------------------------------------------------------
// Personalidad de cada máquina (sale de la semilla de la partida; varía un poco entre partidas)
// ---------------------------------------------------------------
// Nivel de dificultad de la partida (sin campo = «dificil», la máquina de siempre).
const nivelDe = (estado) => IA.dificultad[estado.dificultad] ?? IA.dificultad.dificil;
// Tope de soldados del nivel en este momento (null = sin tope). Con enemigos junto a su casa se permiten dos más.
const topeDeSoldados = (estado, peligro = false) => { const n = nivelDe(estado); return n.tropa == null ? null : Math.max(2, Math.floor(n.tropa * (1 + 0.18 * estado.turno))) + (peligro ? 2 : 0); };
function perfil(estado, bando) {
  estado.ia ??= {};
  if (!estado.ia[bando]) {
    const estilo = azar(estado) < IA.estilos.presion.prob ? 'presion' : 'crece'; // presión temprana o crecer y atacar tarde
    const [a, b] = IA.estilos[estilo].umbral;
    estado.ia[bando] = {
      estilo,
      umbral: a + Math.floor(azar(estado) * (b - a + 1)),
      extraAldeanos: Math.floor(azar(estado) * 3) - 1,
      cazadores: 0.3 + azar(estado) * 0.25,        // qué parte de su tropa quiere que sean cazadores
      atalaya: azar(estado) < 0.6,                 // si le gusta levantar una atalaya junto a la caza
      prisa: Math.floor(azar(estado) * 5),
    };
  }
  return estado.ia[bando];
}

// ---------------------------------------------------------------
// Lecturas
// ---------------------------------------------------------------
const rivalPobTmp = (estado, bando) => rivalConocido(estado, bando);
const soldadosDe = (estado, bando) => unidadesDe(estado, bando).filter(esSoldado);
const aldeanosDe = (estado, bando) => unidadesDe(estado, bando).filter(esAldeano);
const esManada = (n) => n.cantidad > 0 && (n.fuente === 'venado' || n.fuente === 'guajolote');
const manadas = (estado) => estado.nodos.filter(esManada);
const posDe = (n) => ({ fila: n.fila, columna: n.columna });
// Fuerza de un grupo de unidades: vida que les queda por lo que pegan y aguantan (para saber si hay ventaja).
const poder = (lista) => lista.reduce((s, u) => s + (u.pv / u.pvMax) * (statsDe(u).fue + statsDe(u).def + statsDe(u).pv / 6), 0);
// Fase 14: copia rápida de `alcanzables` (estado.js) para las búsquedas de la máquina: mismo resultado (se comprobó con la huella de 6 partidas completas), unas 4 veces más rápida porque indexa unidades y edificios una vez por búsqueda
// y reutiliza las claves «f,c». Si estado.js recibe la misma mejora (ver verify/ciudad/f14m-parche-alcanzables.js.txt), esta copia sobra y `campo` vuelve a llamar a `alcanzables`.
// Coste de entrar en una casilla ocupada por el edificio `e` (o libre si es null): null si no se puede. Las atalayas propias terminadas se pueden pisar; el resto de edificios cierra el paso.
function costeEntrarRapido(estado, u, f, c, e) {
  if (e) {
    if (e.bando !== u.bando || !e.terminado) return null;
    if (e.tipo === 'puerta') return 1;
    if (e.tipo === 'empalizada' || e.sobreMuro) return null;
    return esAtalaya(e) ? BONO_ATALAYA.coste : null;
  }
  return MOVIMIENTO.pie[terrenoEn(estado, f, c)];
}
let CLAVES_R, VECINOS_R;
function armarTablasR() { // se rehacen si cambia el tamaño del mapa (partida cuadrada nueva o partida vertical antigua)
  CLAVES_R = Array.from({ length: FILAS * COLUMNAS }, (_, i) => `${Math.floor(i / COLUMNAS)},${i % COLUMNAS}`);
  VECINOS_R = Array.from({ length: FILAS * COLUMNAS }, (_, i) => {
    const f = Math.floor(i / COLUMNAS), c = i % COLUMNAS, l = [];
    if (f > 0) l.push(i - COLUMNAS);
    if (f < FILAS - 1) l.push(i + COLUMNAS);
    if (c > 0) l.push(i - 1);
    if (c < COLUMNAS - 1) l.push(i + 1);
    return l;
  });
}
armarTablasR(); alCambiarMapa(armarTablasR);
function alcanzablesRapido(estado, u, tope = movDe(estado, u), parar = null, exactas = null) { // `parar`: ver alcanzables (estado.js): se corta cuando la meta más barata ya es definitiva
  const N = FILAS * COLUMNAS;
  const uni = new Map();
  for (const x of estado.unidades) { const k = x.fila * COLUMNAS + x.columna; if (!uni.has(k)) uni.set(k, x); }
  const edi = new Map();
  for (const x of estado.edificios) { const k = x.fila * COLUMNAS + x.columna; if (!edi.has(k)) edi.set(k, x); }
  const inicio = u.fila * COLUMNAS + u.columna;
  const cs = new Array(N).fill(-1), pr = new Array(N).fill(-1);
  const orden = [inicio];
  cs[inicio] = 0;
  const cubos = [[inicio]];
  const idxParar = parar ? parar.map(([f, c]) => (f >= 0 && c >= 0 && f < FILAS && c < COLUMNAS ? f * COLUMNAS + c : -1)).filter((j) => j >= 0) : null;
  // `exactas`: casillas cuyo coste hace falta saber con exactitud; la búsqueda se corta cuando todas están ya cerradas (el resultado en ellas es el mismo que sin cortar).
  const idxExactas = exactas ? exactas.map(([f, c]) => (f >= 0 && c >= 0 && f < FILAS && c < COLUMNAS ? f * COLUMNAS + c : -1)).filter((j) => j >= 0) : null;
  const sirveDeMeta = (j) => j === inicio || (!uni.has(j) && !(edi.has(j) && !esAtalaya(edi.get(j))));
  for (let g = 0; g < cubos.length && g <= tope; g += 1) {
    for (const i of cubos[g] ?? []) {
      if (g > cs[i]) continue;
      for (const j of VECINOS_R[i]) {
        const nf = (j / COLUMNAS) | 0, nc = j - nf * COLUMNAS;
        const paso = costeEntrarRapido(estado, u, nf, nc, edi.get(j));
        if (paso === null || paso === undefined) continue;
        const otra = uni.get(j);
        if (otra && otra.bando !== u.bando) continue;
        const total = g + paso;
        if (total > tope) continue;
        if (cs[j] < 0 || total < cs[j]) { if (cs[j] < 0) orden.push(j); cs[j] = total; pr[j] = i; (cubos[total] ??= []).push(j); }
      }
    }
    if (idxExactas && idxExactas.length && idxExactas.every((j) => cs[j] >= 0 && cs[j] <= g)) break;
    if (idxParar && idxParar.some((j) => cs[j] >= 0 && cs[j] <= g + 1 && sirveDeMeta(j))) break;
  }
  const inc = new Uint8Array(N); // fase 20: tablas de lectura sobre los vectores en vez de dos Map de texto (ver TablaCostes en estado.js)
  for (const j of orden) {
    if (j !== inicio) {
      if (uni.has(j)) continue;
      const e = edi.get(j);
      if (e && !esAtalaya(e)) continue;
    }
    inc[j] = 1;
  }
  return { coste: new TablaCostes(cs, inc, orden, false, CLAVES_R), previo: new TablaCostes(pr, null, orden, true, CLAVES_R) };
}


const campo = (estado, u, parar = null, exactas = null) => alcanzablesRapido(estado, u, 60, parar, exactas); // costes hasta cualquier casilla (sin tope práctico) y el camino de vuelta

// Casillas pisables, sin unidad ni edificio, junto a una casilla (incluida ella misma si se pide).
const pisable = (estado, f, c) => ['.', 'B'].includes(terrenoEn(estado, f, c)) && !edificioEn(estado, f, c);
function libresJunto(estado, [f, c], conEsa = false) {
  const lista = vecinos4(f, c).filter(([a, b]) => pisable(estado, a, b) && !unidadEn(estado, a, b));
  if (conEsa && pisable(estado, f, c) && !unidadEn(estado, f, c)) lista.push([f, c]);
  return lista;
}

// Mejor casilla a la que llegar este turno para acercarse a un conjunto de casillas meta: devuelve [f, c] o null si no hay avance.
function pasoHacia(estado, u, metas) {
  const { coste, previo } = campo(estado, u, metas);
  let mejor = null;
  for (const [f, c] of metas) {
    const k = `${f},${c}`;
    if (!coste.has(k)) continue;
    if (!mejor || coste.get(k) < mejor.g) mejor = { g: coste.get(k), k };
  }
  if (!mejor) return null;
  const ruta = [];
  for (let k = mejor.k; k; k = previo.get(k)) ruta.unshift(k);
  const mov = statsDe(u).mov;
  let destino = null;
  for (const k of ruta) {
    if (coste.get(k) !== undefined && coste.get(k) <= mov) {
      const [f, c] = k.split(',').map(Number);
      if (!unidadEn(estado, f, c) || (f === u.fila && c === u.columna)) destino = [f, c];
    }
  }
  if (!destino || (destino[0] === u.fila && destino[1] === u.columna)) return null;
  return destino;
}
const ordenMover = (u, d) => ({ tipo: 'mover', unidad: u.id, fila: d[0], columna: d[1] });
const esperar = (u) => ({ tipo: 'esperar', unidad: u.id });

// Un enemigo visible cerca de algo mío.
const enemigosCerca = (estado, bando, punto, radio) => rivalesVisibles(estado, bando).filter((e) => esSoldado(e) && distancia(e, punto) <= radio);

// Las manadas que más me conviene disputar: puntúa por lo lejos que quedan de mi edificio principal y del rival (las del medio, las más disputadas).
// Devuelve la lista ordenada de las manadas más «calientes» a las más tranquilas, con { n, dm (mi distancia), dr (la del rival), reñida }.
function manadasOrdenadas(estado, bando) {
  const mio = principal(estado, bando), rival = rivalConocido(estado, bando);
  return manadas(estado).map((n) => {
    const dm = mio ? distancia(n, mio) : 0, dr = rival ? distancia(n, rival) : 0;
    return { n, dm, dr, reñida: Math.abs(dm - dr) <= 3 }; // reñida: queda más o menos a medio camino de los dos
  });
}

// ---------------------------------------------------------------
// Entrega (fase 14, solo tiempo real): ¿dónde recogen lejos de un punto de entrega?
// ---------------------------------------------------------------
const ENTREGAS_IA = [['lenera', 'madera'], ['granero', 'comida'], ['canteria', 'piedra']];
// Distancia (casillas, en línea recta) de un punto al edificio terminado propio más cercano que acepta ese recurso (Infinity si no hay).
const distanciaAEntrega = (estado, bando, pos, recurso) => Math.min(Infinity, ...estado.edificios.filter((e) => e.bando === bando && e.terminado && ENTREGA[e.tipo]?.includes(recurso)).map((e) => distancia(e, { fila: pos[0], columna: pos[1] })));
// Si hace falta un edificio de entrega: { tipo, foco: [f, c] } con el puesto de recogida más céntrico de los obreros que recogen lejos; si no, null.
function entregaQueFalta(estado, bando, trabajadores, enObra) { // fase 14: cuentan también los cazadores (soldados que cazan lejos)
  if (!estado.vivo) return null;
  if (ENTREGAS_IA.reduce((n, [t]) => n + edificiosDe(estado, bando, t).length, 0) >= IA.maxEntregas) return null; // fase 14: tope de edificios de entrega por bando (con más obreros salían demasiados)
  for (const [tipo, recurso] of ENTREGAS_IA) {
    if (enObra(tipo) || motivoNoConstruir(estado, bando, tipo)) continue;
    const lejos = [];
    for (const u of trabajadores) {
      const viaje = u.destino?.tipo === 'entregar';
      const pos = viaje ? u.puesto : [u.fila, u.columna];
      if (!pos || (viaje ? u.carga?.recurso : recursoQueRecoge(estado, u)?.recurso) !== recurso) continue;
      if (distanciaAEntrega(estado, bando, pos, recurso) > IA.distanciaEntrega) lejos.push(pos);
    }
    if (lejos.length < IA.obrerosParaEntrega) continue;
    const foco = lejos.map((p) => ({ p, s: lejos.reduce((t, q) => t + Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]), 0) })).sort((a, b) => a.s - b.s)[0].p;
    return { tipo, foco };
  }
  return null;
}

// ---------------------------------------------------------------
// Economía: reclutar, mejorar, avanzar y construir
// ---------------------------------------------------------------
const objetivoBaseAldeanos = (estado, bando) => { const est = perfil(estado, bando).estilo; return IA.estilos[est].aldeanosObjetivo + (estado.vivo ? IA.extraAldeanosVivo[est] || 0 : 0); };
function decidirEconomia(estado, bando) {
  const rec = recursosDe(estado, bando);
  const pob = principal(estado, bando);
  const casasG = edificiosDe(estado, bando, 'guerreros');
  const edad = edadDe(estado, bando);
  const aldeanos = aldeanosDe(estado, bando);
  const soldados = soldadosDe(estado, bando);
  const casas = edificiosDe(estado, bando, 'casa');
  const milpas = edificiosDe(estado, bando, 'milpa');
  const hayCasaTerminada = casas.some((e) => e.terminado);
  const hayGuerrerosTerminada = casasG.some((e) => e.terminado);
  const espera = nivelDe(estado).esperaEdad; // niveles fácil y normal: tardan unos turnos en empezar a subir de edad
  if (espera > 0) { const q = perfil(estado, bando); if (q.edadVista !== edad) { q.edadVista = edad; q.edadDesde = estado.turno; } }
  const tarda = espera > 0 && estado.turno - perfil(estado, bando).edadDesde < espera;
  const topeMin = topeDeSoldados(estado), minEjercito = topeMin == null ? 4 : Math.min(4, topeMin);
  const queremosAvanzar = edad === 1 && !estado.jugadores[bando].avance && !tarda;
  const paso = edad >= 2 && edad < EDADES_JUGABLES && estado.vivo ? avanceDe(edad) : null; // en el modo por turnos (el de antes) la máquina se queda en la 2.ª edad: con torres de la 3.ª las partidas máquina contra máquina se atascaban // fase 15: de la 2.ª edad en adelante, subir a la siguiente
  const queremosSubir = !!paso && !estado.jugadores[bando].avance && soldados.length >= minEjercito && !tarda;
  const prep = queremosAvanzar && hayCasaTerminada && hayGuerrerosTerminada; // ya solo faltan recursos para avanzar

  // Fase 15: con torre y mina terminadas y un ejército mínimo, la máquina ahorra para la 3.ª edad (no compra tropa, mejoras ni obras que no sean casas) mientras no haya peligro.
  const requisitosListos = !!paso && paso.requisitos.every((t) => edificiosDe(estado, bando, t).some((e) => e.terminado));
  const maravillaPropia = estado.maravilla?.bando === bando;
  const ahorraMaravilla = edad >= EDADES_JUGABLES && !estado.maravilla && soldados.length >= minEjercito; // fase 15: en la 4.ª edad ahorra para su Maravilla
  // Ahorrar no puede durar para siempre: si falta mineral y no entra nada (el yacimiento se agotó), o ya lleva `IA.ahorroMaxTurnos` turnos ahorrando, se vuelve a gastar en tropa y mejoras.
  const p0 = perfil(estado, bando);
  const objetivoAhorro = (queremosSubir && requisitosListos) ? costeDeAvance(estado, bando) : ahorraMaravilla ? EDIFICIOS.maravilla.coste : null;
  if (p0.ahorroEdad !== edad) { p0.ahorroEdad = edad; p0.ahorroDesde = null; }
  if (!objetivoAhorro) p0.ahorroDesde = null; else p0.ahorroDesde ??= estado.turno;
  const sinMineral = !!objetivoAhorro && (objetivoAhorro.mineral ?? 0) > rec.mineral && ingresosPorTurno(estado, bando).mineral <= 0;
  const ahorraAhora = !!objetivoAhorro && !sinMineral && estado.turno - p0.ahorroDesde <= IA.ahorroMaxTurnos;
  const ahorra3 = ahorraAhora && !enemigosCerca(estado, bando, pob ?? { fila: 0, columna: 0 }, IA.radioDefensa).length;

  // 1. Avanzar de edad en cuanto se pueda.
  if ((queremosAvanzar || queremosSubir) && !motivoNoAvanzar(estado, bando)) return { tipo: 'avanzar' };

  // 2. Aldeanos: hasta el objetivo (algo más en la 2.ª edad).
  const objetivoAldeanos = objetivoBaseAldeanos(estado, bando) + (edad === 2 ? 1 : 0) + perfil(estado, bando).extraAldeanos;
  if (pob && aldeanos.length < objetivoAldeanos && !motivoNoReclutar(estado, pob, 'aldeano')) {
    if (!(prep && aldeanos.length >= 7) && !(ahorra3 && aldeanos.length >= 10)) return { tipo: 'reclutar', edificio: pob.id, unidad: 'aldeano', cantidad: Math.min(3, objetivoAldeanos - aldeanos.length) }; // varios seguidos: un solo encargo
  }

  // 6. Tropa (fase 13: en la 2.ª edad va ANTES que las obras si hay pocos soldados; antes la cascada de obras acaparaba las dos órdenes de cada decisión y la tropa nunca llegaba): manda un obrero a la Casa de guerreros para que se convierta (se guarda para avanzar de edad si ya está todo listo, salvo si hay peligro).
  //    Cada soldado es un obrero menos recogiendo: solo convierte si le quedan obreros de sobra.
  const peligro = enemigosCerca(estado, bando, pob ?? { fila: 0, columna: 0 }, IA.radioDefensa).length > 0;
  const ahorrando = prep && !peligro && soldados.length >= 2 && edad === 1;
  const minimoObreros = peligro ? 3 : Math.max(4, Math.min(7, Math.ceil(objetivoAldeanos * 0.6)));
  const entrenadores = edificiosDe(estado, bando).filter((e) => ['guerreros', 'puesto', 'dardos', 'cuadra'].includes(e.tipo) || (EDIFICIOS[e.tipo].culto && EDIFICIOS[e.tipo].culto === estado.jugadores[bando].culto)).filter((e) => e.terminado && !e.entrena); // los cultos: también sus edificios
  const preferido = elegirTropa(estado, bando, soldados);
  const topeTropa = topeDeSoldados(estado, peligro);
  const ordenDeTropa = () => {
    if (topeTropa != null && soldados.length >= topeTropa) return null; // niveles fácil y normal: ejército más corto
    for (const cg of entrenadores) {
      if (ahorrando || ahorra3) break;
      if (aldeanos.some((u) => u.destino?.tipo === 'entrenar' && u.destino.edificio === cg.id)) continue; // ya hay un obrero de camino a esa casa: no se manda otro ni se repite la orden
      const ofertas = cierreActivo(estado, bando) && cg.tipo === 'guerreros'
        ? filasDeEntrenamiento(estado, bando, cg.tipo).filter((f) => f.edad <= edad).sort((a, b) => b.edad - a.edad).map((f) => f.unidad) // convertida (Saber/Misterio): el cuartel entrena lo del culto
        : EDIFICIOS[cg.tipo].culto
        ? ENTRENAMIENTO[cg.tipo].filter((f) => f.edad <= edad).sort((a, b) => b.edad - a.edad).map((f) => f.unidad) // los cultos: lo más nuevo primero (el héroe y la criatura solo uno: lo comprueba motivoNoEntrenar)
        : TROPA_POR_EDAD[edad].filter((t) => UNIDADES[t].en === cg.tipo).sort((a, b) => (b === preferido) - (a === preferido));
      for (const tipo of ofertas) {
        // Primero reentrenar a un soldado de la unidad anterior (más barato y no resta obreros); si no hay, convertir un obrero.
        const re = UNIDADES[tipo].reentrena;
        if (re && !motivoNoEntrenar(estado, cg, tipo, true)) {
          // Fase 14 (tiempo real): se elige por distancia en línea recta, sin buscar camino de cada obrero (cada búsqueda se repetía varias veces por decisión y era lo más caro de la máquina);
          // si el elegido no puede llegar, la orden falla y el bucle de `decidirMaquina` lo descarta y prueba con otro.
          const o = estado.vivo ? candidatoRapido(estado, cg, soldados.filter((x) => x.tipo === re.de), true) : obrerosParaEntrenar(estado, cg, tipo, true).find((x) => x.reentrena)?.obrero;
          if (o) return { tipo: 'entrenar', unidad: o.id, edificio: cg.id, unidadTipo: tipo };
        }
        if (aldeanos.length <= minimoObreros || motivoNoEntrenar(estado, cg, tipo)) continue;
        if (estado.vivo) { const o = candidatoRapido(estado, cg, aldeanos, false); if (o) return { tipo: 'entrenar', unidad: o.id, edificio: cg.id, unidadTipo: tipo }; continue; }
        const opciones = obrerosParaEntrenar(estado, cg, tipo, true).filter((x) => !x.reentrena) // «true»: si ninguno llega este turno, el más cercano va caminando (fase 13: antes la máquina se quedaba sin tropa si sus obreros andaban lejos).sort((a, b) => puntoDeSacrificio(estado, a) - puntoDeSacrificio(estado, b));
        if (opciones.length) return { tipo: 'entrenar', unidad: opciones[0].obrero.id, edificio: cg.id, unidadTipo: tipo };
      }
    }
    return null;
  };
  // 2 bis. En la 2.ª edad, con pocos soldados y recursos de sobra, primero la tropa (las obras pueden esperar un par de decisiones).
  if (edad >= 2 && soldados.length < 6 && !prep) { const t0 = ordenDeTropa(); if (t0) return t0; }

  // 2 ter. Reparar (v 13-21, solo con nivel fácil o normal explícito: sin nivel o en difícil la máquina es la de siempre): un obrero al edificio más dañado cuando no la atacan.
  if (estado.vivo && (estado.dificultad === 'facil' || estado.dificultad === 'normal') && !peligro && rec.madera >= 20 && !aldeanos.some((u) => u.repara)) {
    const dañado = edificiosDe(estado, bando).filter((e) => e.terminado && e.pv < e.pvMax * 0.7 && !golpeadoHace(estado, e, REPARACION.golpeadoPulsos)).sort((a, b) => a.pv / a.pvMax - b.pv / b.pvMax)[0];
    if (dañado && aldeanos.length > minimoObreros) {
      const o = aldeanos.filter((u) => !u.obra && !u.actuado).sort((a, b) => distancia(a, dañado) - distancia(b, dañado))[0];
      if (o) return { tipo: 'reparar', unidad: o.id, edificio: dañado.id };
    }
  }

  // 3. Construir: casa si se acaba la población; casa de guerreros pronto; una milpa; atalaya en la 2.ª edad.
  const obras = edificiosDe(estado, bando).filter((e) => !e.terminado);
  const enObra = (tipo) => obras.some((e) => e.tipo === tipo);
  const pedir = (tipo) => (!motivoNoConstruir(estado, bando, tipo) ? tipo : null);
  const tope = topePoblacion(estado, bando);
  const apretado = poblacion(estado, bando) >= tope - 1 && tope < techoPoblacion(estado, bando); // fase 14: la máquina hace casas hasta el techo de la edad y no más
  const corrales = edificiosDe(estado, bando, 'corral');
  const minas = edificiosDe(estado, bando, 'mina');
  let quiere = null;
  // Orden de la ciudad: primer campo en cuanto hay madera, luego casa, casa de guerreros, corral, más campos, y en la 2.ª edad la mina.
  // Fase 19: la casa de guerreros va antes que la siguiente casa mientras quede un hueco de población (si no, las casas se la comían y llegaba tarde).
  const guerrerosPrimero = estado.vivo && casas.length >= 1 && !casasG.length && !enObra('guerreros') && aldeanos.length >= IA.estilos[perfil(estado, bando).estilo].casaGuerrerosCon + IA.guerrerosAntesDeEntrega && poblacion(estado, bando) < tope;
  if (apretado && !enObra('casa') && !guerrerosPrimero) quiere = pedir('casa');
  if (!quiere && queremosSubir && edad === 3) for (const t of paso.requisitos) if (!edificiosDe(estado, bando, t).length && !enObra(t)) { quiere = pedir(t); if (quiere) break; }
  if (!quiere && edad === 2 && minas.length < 1 && !enObra('mina')) quiere = pedir('mina');
  let foco = null;
  // fase 14: la casa de guerreros no espera a las entregas; si aún no hay madera para ella, se guarda la madera (no se gasta en entregas) hasta poder levantarla.
  const esperaGuerreros = estado.vivo && casas.length >= 1 && !casasG.length && !enObra('guerreros') && aldeanos.length >= IA.estilos[perfil(estado, bando).estilo].casaGuerrerosCon + IA.guerrerosAntesDeEntrega;
  if (!quiere && esperaGuerreros) quiere = pedir('guerreros');
  if (!quiere && estado.vivo && edad === 1 && casasG.length && perfil(estado, bando).atalaya && edificiosDe(estado, bando, 'atalaya').length < IA.torreEra1.maximo && !enObra('atalaya')
    && aldeanos.length >= IA.torreEra1.desdeObreros && rec.madera >= IA.torreEra1.madera) quiere = pedir('atalaya'); // fase 14: una torre de vigía de madera en la 1.ª edad, con moderación
  // Fase 19: con la casa de guerreros hecha y obreros de sobra, la torre de la 1.ª edad se espera: la madera no se gasta en entregas hasta juntar lo que cuesta (en el mapa cuadrado la madera llega más despacio y nunca se juntaba).
  const esperaTorre = estado.vivo && !quiere && edad === 1 && casasG.length && perfil(estado, bando).atalaya && edificiosDe(estado, bando, 'atalaya').length < IA.torreEra1.maximo && !enObra('atalaya')
    && aldeanos.length >= IA.torreEra1.desdeObreros && rec.madera < IA.torreEra1.madera
    && ['granero', 'lenera', 'canteria'].some((t) => edificiosDe(estado, bando, t).length); // solo después de la primera entrega: antes, las entregas mandan
  if (!quiere && estado.vivo && !esperaGuerreros && !esperaTorre) { const f = entregaQueFalta(estado, bando, [...aldeanos, ...soldados], enObra); if (f) { quiere = pedir(f.tipo); foco = f.foco; } } // fase 14: entrega junto al recurso (antes que el primer campo: el bosque queda lejos del principal)
  if (!quiere && !milpas.length && !enObra('milpa')) quiere = pedir('milpa');
  if (!quiere && estado.jugadores[bando].culto && edad >= 2 && casasG.length && aldeanos.length >= 7) { // los cultos: levanta sus dos edificios en cuanto puede
    for (const t of CULTOS[estado.jugadores[bando].culto].edificios.map((x) => `${idCulto(estado.jugadores[bando].culto)}_${x.clave}`)) if (!edificiosDe(estado, bando, t).length && !enObra(t)) { quiere = pedir(t); if (quiere) break; }
  }
  if (!quiere && !casas.length && !enObra('casa') && aldeanos.length >= 4) quiere = pedir('casa');
  if (!quiere && !casasG.length && !enObra('guerreros') && aldeanos.length >= IA.estilos[perfil(estado, bando).estilo].casaGuerrerosCon) quiere = pedir('guerreros');
  if (!quiere && !corrales.length && !enObra('corral') && aldeanos.length >= 5) quiere = pedir('corral');
  if (!quiere && casasG.length && !edificiosDe(estado, bando, 'puesto').length && !enObra('puesto') && aldeanos.length >= 6 && perfil(estado, bando).cazadores > 0.35) quiere = pedir('puesto');
  if (!quiere && edad === 2 && minas.length && !edificiosDe(estado, bando, 'dardos').length && !enObra('dardos') && aldeanos.length >= 6) quiere = pedir('dardos');
  if (!quiere && edad === 2 && minas.length && casasG.length && !edificiosDe(estado, bando, 'cuadra').length && !enObra('cuadra') && aldeanos.length >= 7 && rec.comida >= 60) quiere = pedir('cuadra'); // fase 13: el corral de fieras
  if (!quiere && milpas.length < (edad === 1 ? 2 : 3) && !enObra('milpa') && casasG.length) quiere = pedir('milpa');
  if (!quiere && edad === 2 && minas.length < 1 && !enObra('mina')) quiere = pedir('mina');
  if (!quiere && edad === 2 && corrales.length < 2 && !enObra('corral') && aldeanos.length >= 7) quiere = pedir('corral');
  if (!quiere && edad === 2 && edificiosDe(estado, bando, 'atalaya').length < (perfil(estado, bando).atalaya ? 2 : 1) && !enObra('atalaya') && rec.madera >= 50 && rec.piedra >= 50) quiere = pedir('atalaya');
    if (!quiere && edad === 2 && milpas.length < 3 && !enObra('milpa') && rec.madera >= 60) quiere = pedir('milpa');
  // Fase 15: en la 3.ª edad construye lo que le falta para subir a la 4.ª (mercado y templo menor); en la 4.ª, su Maravilla.
  if (!quiere && edad >= EDADES_JUGABLES && !estado.maravilla && !enObra('maravilla')) quiere = pedir('maravilla');
  if (ahorra3 && quiere !== 'casa' && quiere !== 'maravilla') quiere = null;
  if (quiere && obras.length < (aldeanos.length >= 5 ? 2 : 1)) {
    // Fase 14 (tiempo real): si no hay sitio para esa obra, no se vuelve a buscar hasta dentro de unos pulsos (cada búsqueda recorre el mapa para cada obrero).
    const frio = estado.vivo ? (perfil(estado, bando).frio ??= {}) : null;
    if (!frio || (frio[quiere] ?? 0) <= estado.vivo.pulso) {
      const orden = ordenDeObra(estado, bando, quiere, foco);
      if (orden) return orden;
      if (frio) frio[quiere] = estado.vivo.pulso + IA.enfriarObra;
    }
  }

  // 4. Ayudar en las obras a medias (dos aldeanos por obra como mucho).
  for (const e of obras) {
    if (aldeanos.filter((u) => u.obra === e.id).length >= (aldeanos.length >= 5 ? 2 : 1)) continue;
    for (const u of aldeanos.filter((x) => !x.actuado && !x.obra)) {
      if (obrasParaAyudar(estado, u).some((o) => o.edificio.id === e.id)) return { tipo: 'ayudar', unidad: u.id, edificio: e.id };
    }
  }

  // Fase 24: las mejoras de recogida van ANTES que la tropa (con la tropa por delante nunca sobraba nada y no se compraban): con obreros de sobra, la economía primero.
  if (estado.vivo && !ahorra3 && aldeanos.length >= IA.recogidaDesdeAldeanos) { const m = comprarMejora(estado, bando, { aldeanos, soldados, milpas, corrales, minas }, true); if (m) return m; }
  // 6. Tropa: el resto de las veces, después de las obras.
  const t = ordenDeTropa(); if (t) return t;
  if (ahorra3) return null;
  return comprarMejora(estado, bando, { aldeanos, soldados, milpas, corrales, minas });
}

// Mejoras de edificios (fase 9): compra una por turno como mucho, en este orden de utilidad, y solo si sobra algo (deja una reserva para casas y tropa).
// Fase 24: las mejoras que aceleran la recogida (las compra antes que la tropa).
const RECOGIDA = ['cestos', 'hachas', 'acequias', 'surcos', 'sierra1', 'cestas1', 'cincel1', 'picos1', 'riego', 'sierra2', 'muelas', 'cestas2', 'cincel2', 'picos2'];
function comprarMejora(estado, bando, { aldeanos, soldados, milpas, corrales }, soloRecogida = false) {
  if (aldeanos.length < IA.mejorasDesdeAldeanos) return null;
  const rec = recursosDe(estado, bando);
  const hay = (t) => edificiosDe(estado, bando, t).some((e) => e.terminado);
  const peligro = enemigosCerca(estado, bando, principal(estado, bando) ?? { fila: 0, columna: 0 }, IA.radioDefensa).length > 0;
  const melee = soldados.filter((s) => armaDe(s).categoria !== 'distancia').length;
  const dist = soldados.length - melee;
  const trabajaBosque = aldeanos.filter((a) => recursoQueRecoge(estado, a)?.fuente === 'bosque').length;
  const recogen = (fuentes) => aldeanos.filter((a) => fuentes.includes(recursoQueRecoge(estado, a)?.fuente)).length;
  const edadMe = edadDe(estado, bando);
  const quiero = [
    ['cestos', true],
    // fase 24: mejoras de recogida (las de la 2.ª edad solo con la 2.ª edad); cada una se compra si hay quien recoja ese recurso y el edificio está hecho
    ['surcos', milpas.some((m) => m.terminado)],
    ['sierra1', recogen(['bosque']) >= 2],
    ['cestas1', recogen(['silvestre', 'venado', 'guajolote', 'pesca']) >= 2],
    ['cincel1', recogen(['cantera']) >= 2],
    ['picos1', recogen(['yacimiento', 'cobre', 'oro']) >= 1],
    ['riego', edadMe >= 2 && milpas.some((m) => m.terminado)],
    ['sierra2', edadMe >= 2 && recogen(['bosque']) >= 2],
    ['muelas', edadMe >= 2 && hay('molino')],
    ['cestas2', edadMe >= 2 && recogen(['silvestre', 'venado', 'guajolote', 'pesca']) >= 2],
    ['cincel2', edadMe >= 2 && recogen(['cantera']) >= 2],
    ['picos2', edadMe >= 2 && recogen(['yacimiento', 'cobre', 'oro']) >= 1],
    ['acequias', milpas.filter((m) => m.terminado).length >= 2],
    ['hachas', trabajaBosque >= 2],
    ['escudos', melee >= 2],
    ['emplumados', dist >= 1],
    ['cria', corrales.some((c) => c.terminado)],
    ['filo', melee >= 3],
    ['lanzadardos', dist >= 2],
    ['braseros', hay('atalaya')],
    ['armadura', melee >= 3 && edadDe(estado, bando) >= 3],      // fase 15
    ['flechas', hay('atalaya') && edadDe(estado, bando) >= 3],
    ['calzadas', soldados.length >= 3 && edadDe(estado, bando) >= 3],
    ['orden', melee >= 3 && edadDe(estado, bando) >= 4],      // fase 15 (4.ª edad)
    ['tributo', edadDe(estado, bando) >= 4],
    ['granmuralla', hay('atalaya') && edadDe(estado, bando) >= 4],
  ];
  for (const [id, util] of quiero) {
    if (!util || (peligro && id !== 'escudos') || (soloRecogida && !RECOGIDA.includes(id))) continue;
    const m = MEJORAS[id];
    const casa = edificiosDe(estado, bando, m.en).find((e) => e.terminado && !motivoNoInvestigar(estado, e, id));
    if (!casa) continue;
    const reserva = soloRecogida ? IA.reservaRecogida : IA.mejoraReserva;
    if (Object.entries(costeDeMejora(estado, bando, id)).some(([r, n]) => rec[r] < n + (r === 'mineral' ? 0 : reserva))) continue;
    return { tipo: 'investigar', edificio: casa.id, mejora: id };
  }
  return null;
}

// A qué obrero conviene convertir: el que menos produce (libre) antes que el que construye o recoge, y el que está más cerca.
const puntoDeSacrificio = (estado, { obrero: u, desde, lejos }) => (u.obra ? 10 : 0) + (recursoQueRecoge(estado, u) ? 4 : 0) + (desde ? 1 : 0) + (lejos ? 2 + Math.min(6, distanciaAlEdificioMasCercano(estado, u) / 4) : 0);
// Fase 14 (tiempo real): el obrero (o soldado a reentrenar) que menos sale perdiendo, calculado SOLO con distancias en línea recta (sin búsqueda de camino): los que están junto a la casa o a un par de pasos,
// los que producen o construyen, después. Devuelve la unidad o null.
function candidatoRapido(estado, edificio, lista, reentrena) {
  const dMin = (u) => distanciaAlEdificioMasCercano(estado, u);
  const orden = [];
  for (const u of lista) {
    if (u.actuado || u.destino?.tipo === 'entrenar') continue;
    const d = Math.abs(u.fila - edificio.fila) + Math.abs(u.columna - edificio.columna);
    if (d > 1 && u.movido) continue;
    const p = reentrena ? d : (u.obra ? 10 : 0) + (recursoQueRecoge(estado, u) ? 4 : 0) + (d === 1 ? 0 : d <= 3 ? 1 : 2 + Math.min(6, dMin(u) / 4)) + d * 0.01;
    orden.push({ p, u, d });
  }
  orden.sort((x, y) => x.p - y.p);
  // Fase 19 (mapa cuadrado): el mejor por distancia en línea recta puede no tener camino hasta la casa (agua, rocas, muralla): se pasa al siguiente en vez de repetir una orden que falla.
  for (const { u, d } of orden) if (d === 1 || pasoHaciaMetas(estado, u, vecinos4(edificio.fila, edificio.columna))) return u;
  return null;
}
const distanciaAlEdificioMasCercano = (estado, u) => Math.min(99, ...edificiosDe(estado, u.bando).filter((e) => ['guerreros', 'puesto', 'dardos', 'cuadra'].includes(e.tipo)).map((e) => Math.abs(e.fila - u.fila) + Math.abs(e.columna - u.columna)));

// Qué tropa entrenar: una mezcla (cazadores según la personalidad: cazan, disparan y también se esconden).
function elegirTropa(estado, bando, soldados) {
  const lista = TROPA_POR_EDAD[edadDe(estado, bando)]; // la más nueva primero (fase 13: también están las de edades anteriores)
  const aguilas = soldados.filter((s) => s.tipo === 'aguila').length, melee = soldados.filter((s) => UNIDADES[s.tipo].en === 'guerreros').length;
  const cuachics = soldados.filter((s) => s.tipo === 'cuachic').length;
  if (lista.includes('cuachic') && melee >= 3 && cuachics * 2 < melee) return 'cuachic'; // fase 15: en la 4.ª edad, un Cuachic por cada dos guerreros de cuerpo
  if (lista.includes('aguila') && melee >= 3 && aguilas * 3 < melee) return 'aguila'; // fase 15: una águila por cada tres guerreros, para romper torres y muros
  const cuerpo = lista.find((t) => UNIDADES[t].en === 'guerreros' && t !== 'aguila' && t !== 'cuachic'), distancia2 = lista.find((t) => ['puesto', 'dardos'].includes(UNIDADES[t].en));
  const nDist = soldados.filter((s) => armaDe(s).categoria === 'distancia').length;
  const mezcla = nDist / Math.max(1, soldados.length);
  return soldados.length >= 1 && mezcla < perfil(estado, bando).cazadores ? distancia2 : cuerpo;
}

// Orden de construir ese edificio con el aldeano al que le sale más barato.
function ordenDeObra(estado, bando, tipo, foco = null) {
  const pob = principal(estado, bando);
  const enemigo = rivalConocido(estado, bando);
  const caza = manadasOrdenadas(estado, bando).filter((x) => x.reñida).sort((a, b) => a.dm - b.dm)[0];
  let mejor = null;
  let candidatos = aldeanosDe(estado, bando).filter((x) => !x.actuado);
  if (foco) { const fp = { fila: foco[0], columna: foco[1] }; candidatos = candidatos.sort((a, b) => distancia(a, fp) - distancia(b, fp)).slice(0, 3); } // fase 14: solo los que están junto al recurso
  else if (estado.vivo && pob && candidatos.length > IA.candidatosObra) candidatos = candidatos.sort((x, y) => ((x.obra ? 6 : 0) + (recursoQueRecoge(estado, x) ? 2 : 0) + distancia(x, pob) * 0.3) - ((y.obra ? 6 : 0) + (recursoQueRecoge(estado, y) ? 2 : 0) + distancia(y, pob) * 0.3)).slice(0, IA.candidatosObra); // fase 14: cada candidato cuesta una búsqueda de camino por solar; se miran solo los más baratos de perder
  for (const u of candidatos) {
    for (const s of sitiosDeObra(estado, u, tipo)) {
      const alRival = enemigo ? distancia(s, enemigo) : 0;
      let p;
      if (foco) p = distancia(s, { fila: foco[0], columna: foco[1] }) * 3 + distancia(s, u) * 0.3 + (u.obra ? 6 : 0) + (s.lejos ? 2 : 0); // fase 14: lo más pegado posible al puesto de recogida
      else if (tipo === 'atalaya' && caza) p = distancia(s, caza.n) * 3 + distancia(s, u) * 0.3 + (s.lejos ? 4 : 0); // junto a la manada disputada
      else {
        const sentido = tipo === 'guerreros' ? alRival : -alRival;               // la casa de guerreros mirando al rival; el resto, por detrás
        const orilla = tipo === 'milpa' && esOrilla(estado, s.fila, s.columna) ? -4 : 0; // la milpa junto al agua será chinampa
        p = distancia(s, pob) * 4 + sentido * 0.5 + orilla + distancia(s, u) * 0.3 + (u.obra ? 6 : 0) + (recursoQueRecoge(estado, u) ? 2 : 0) + (s.lejos ? 3 : 0);
      }
      p += azar(estado) * 3;
      if (!mejor || p < mejor.p) mejor = { p, orden: { tipo: 'construir', unidad: u.id, edificio: tipo, fila: s.fila, columna: s.columna } };
    }
  }
  return mejor ? mejor.orden : null;
}

// ---------------------------------------------------------------
// Aldeanos: recoger (y huir si hay tropa rival encima)
// ---------------------------------------------------------------
// Fase 16 (tiempo real): los campos solo dan comida con un obrero, y el corral guarda lo que cría hasta que alguien lo recoge. La máquina pone a un obrero (el más cercano que pase por aquí)
// en cada campo sin trabajar, y a uno en el corral cuando ya hay bastante guardado; el del corral vuelve a lo suyo cuando no queda nada que llevar.
function decidirCampo(estado, bando, u) {
  const ed = u.campo ? edificioPorId(estado, u.campo) : null;
  if (ed && ed.bando === bando && ed.terminado) {
    if (ed.tipo === 'corral' && !(ed.acumulado > 0) && !(u.carga?.cantidad > 0)) { u.campo = null; return null; }
    if (distancia(u, ed) === 1) return esperar(u);
    return { tipo: 'ir', unidad: u.id, fila: ed.fila, columna: ed.columna, ia: true };
  }
  u.campo = null;
  if (u.carga?.cantidad > 0 || u.destino) return null;
  const libres = edificiosDe(estado, bando).filter((e) => e.terminado && (e.tipo === 'milpa' || (e.tipo === 'corral' && e.acumulado >= CORRAL_TRABAJO.recogerDesde)) && !estado.unidades.some((x) => x.bando === bando && x.campo === e.id));
  const e = libres.sort((a, b) => distancia(a, u) - distancia(b, u))[0];
  if (!e || distancia(e, u) > 16) return null;
  return { tipo: 'ir', unidad: u.id, fila: e.fila, columna: e.columna, ia: true };
}
function decidirAldeano(estado, bando, u) {
  if (estado.vivo) { const oc = decidirCampo(estado, bando, u); if (oc) return oc; }
  const rec = recursosDe(estado, bando);
  const edad = edadDe(estado, bando);
  const pob = principal(estado, bando);
  const rival = rivalConocido(estado, bando);
  const trabajando = { comida: 0, madera: 0, piedra: 0, mineral: 0 };
  for (const a of unidadesDe(estado, bando)) { const r = recursoQueRecoge(estado, a); if (r) trabajando[r.recurso] += 1; }
  const milpas = edificiosDe(estado, bando, 'milpa').filter((e) => e.terminado).length + edificiosDe(estado, bando, 'corral').filter((e) => e.terminado).length;
  const hayMina = edificiosDe(estado, bando, 'mina').some((e) => e.terminado);
  const hayAvance = estado.jugadores[bando].avance || edad === 1;
  const ahorroMar = edad >= EDADES_JUGABLES && !estado.maravilla; // fase 15: ahorrando para la Maravilla pide más de todo
  const necesidad = {
    comida: Math.max(0, (ahorroMar ? 300 : 140) - rec.comida) - 30 * trabajando.comida - 28 * milpas,
    madera: Math.max(0, (ahorroMar ? 430 : 180) - rec.madera) - 30 * trabajando.madera,
    piedra: Math.max(0, (ahorroMar ? 420 : hayAvance || (edad === 2 && !edificiosDe(estado, bando, 'atalaya').length) ? 70 : 40) - rec.piedra) - 40 * trabajando.piedra, // en la 2.ª edad sin atalaya apunta a 70: la atalaya pide 50 de piedra y con el tope de 40 nunca la levantaba (y sin ella no sube a la 3.ª edad)
    mineral: hayMina ? Math.max(0, (ahorroMar ? 260 : 160) - rec.mineral) - 25 * trabajando.mineral : -1e9,
  };
  if (estado.vivo && aldeanosDe(estado, bando).length < objetivoBaseAldeanos(estado, bando)) necesidad.comida += IA.sesgoComida; // fase 14: mientras le falten obreros, la comida va antes (cada obrero cuesta comida y en tiempo real la comida llega más despacio)
  if (!milpas && rec.madera < 40) necesidad.madera += 120;    // lo primero es madera para el primer campo
  if (!milpas && rec.madera >= 40) necesidad.comida += 120;
  const orden = Object.keys(necesidad).sort((a, b) => necesidad[b] - necesidad[a]);
  const { coste, previo } = campo(estado, u);
  // Si ya iba hacia un sitio y sigue valiendo, sigue (si no, daría vueltas cambiando de idea cada turno).
  if (u.metaIA) {
    const [mf, mc] = u.metaIA;
    const libre = !unidadEn(estado, mf, mc) || (mf === u.fila && mc === u.columna);
    if (libre && coste.has(`${mf},${mc}`) && recursoQueRecoge(estado, { ...u, fila: mf, columna: mc }) && !rivalesVisibles(estado, bando).some((e) => esSoldado(e) && distancia(e, { fila: mf, columna: mc }) <= 3)) {
      if (mf === u.fila && mc === u.columna) return esperar(u);
      return { tipo: 'ir', unidad: u.id, fila: mf, columna: mc }; // camina sola los turnos que haga falta
    }
    u.metaIA = null;
  }
  const enemigos = rivalesVisibles(estado, bando).filter(esSoldado);
  const mios = soldadosDe(estado, bando);
  const amigosCerca = (n) => mios.filter((s) => distancia(s, n) <= 3).length;
  const peligroEn = (n) => enemigos.filter((e) => distancia(e, n) <= 3).length > amigosCerca(n);

  for (const recurso of orden) {
    // Destinos para ese recurso: casillas donde la unidad lo trabaja, con su «precio» (lo que cuesta llegar, más riesgo y lo lejos que está de casa).
    let mejor = null;
    const probar = (f, c, extra) => {
      const k = `${f},${c}`;
      if (!coste.has(k) || (unidadEn(estado, f, c) && !(f === u.fila && c === u.columna))) return;
      const ya = estado.unidades.filter((x) => x.bando === bando && x.id !== u.id && recursoQueRecoge(estado, x)?.nodo === recursoQueRecoge(estado, { ...u, fila: f, columna: c })?.nodo).length;
      const g = coste.get(k) + extra + ya * 3 + azar(estado) * 2; // un poco de azar para que no elija siempre la misma casilla
      if (!mejor || g < mejor.g) mejor = { g, f, c, k };
    };
    for (const n of estado.nodos.filter((x) => x.tipo === recurso && x.cantidad > 0)) {
      if (peligroEn(n)) continue;
      const lejosDeMi = estado.vivo ? Math.min(40, distanciaAEntrega(estado, bando, [n.fila, n.columna], recurso)) * IA.pesoEntrega : (pob ? distancia(n, pob) * 0.15 : 0); // fase 14: en tiempo real pesa lo lejos que queda de una entrega
      if (recurso === 'mineral') { if (!tieneMina(estado, bando, n)) continue; for (const [f, c] of libresJunto(estado, [n.fila, n.columna])) probar(f, c, lejosDeMi); }
      else if (recurso === 'comida' && n.fuente === 'silvestre') probar(n.fila, n.columna, lejosDeMi);
      else if (recurso === 'comida') {
        if (n.fuente === 'pesca') { for (const [f, c] of libresJunto(estado, [n.fila, n.columna])) probar(f, c, 12 + lejosDeMi); continue; } // la pesca rinde menos: solo si no queda otra
        if (rival && pob && distancia(n, rival) < distancia(n, pob) - 3) continue;                                                         // una manada del todo del rival no
        for (const [f, c] of libresJunto(estado, [n.fila, n.columna], true)) probar(f, c, lejosDeMi);
      } else if (recurso === 'piedra') { for (const [f, c] of libresJunto(estado, [n.fila, n.columna])) probar(f, c, lejosDeMi); }
      else { // fase 14: en tiempo real, con los bosques cercanos gastados, quedaban obreros parados para siempre (margenBosqueRival)
        if (recurso === 'madera' && rival && pob && distancia(n, rival) < distancia(n, pob) - (estado.vivo ? IA.margenBosqueRival : 1)) continue; probar(n.fila, n.columna, lejosDeMi); }
    }
    if (!mejor) continue;
    u.metaIA = [mejor.f, mejor.c];
    if (mejor.f === u.fila && mejor.c === u.columna) return esperar(u);
    return { tipo: 'ir', unidad: u.id, fila: mejor.f, columna: mejor.c }; // lo mismo que el jugador: fija el destino y el motor la lleva
  }
  return esperar(u);
}

// ---------------------------------------------------------------
// Soldados: atacar, defender la caza y la ciudad, esconderse junto a la manada o acercarse
// ---------------------------------------------------------------
function puntuarAtaque(estado, u, o, modoAtaque, defendiendo) {
  const base = { ...estado, unidades: estado.unidades.map((x) => (x.id === u.id ? { ...x, fila: o.desde[0], columna: o.desde[1] } : x)) };
  let prev;
  try { prev = preverAtaque(base, u.id, { clase: o.clase, id: o.id }); } catch { return null; }
  if (prev.derribaAtacante && !prev.derribaObjetivo) return null;
  let p = prev.danoHecho - 0.8 * prev.danoRecibido;
  if (prev.derribaObjetivo) p += 8;
  if (o.clase === 'unidad') { if (esAldeano(estado.unidades.find((x) => x.id === o.id))) p += 5; }
  else if (!modoAtaque) return null; // en paz solo se pega a unidades: un edificio no se asalta con un soldado suelto
  else if (estado.edificios.find((x) => x.id === o.id).tipo === 'principal') p += 4;
  else if (estado.edificios.find((x) => x.id === o.id).tipo === 'empalizada' || estado.edificios.find((x) => x.id === o.id).tipo === 'puerta') p += 3; // la muralla cierra el paso: hay que abrirlo
  else p += 0.5; // cualquier edificio se puede ir derribando: a veces el principal está rodeado y no hay otra manera de llegar
  if (!modoAtaque && !defendiendo && prev.danoRecibido > prev.danoHecho) return null; // sin ventaja y sin estar en modo ataque ni defendiendo, no se busca pelea
  return p;
}

// Dónde plantar a un soldado para vigilar una manada: lo mejor es un bosque pegado a ella (caza a la vez que se esconde); luego un bosque a 2; luego pegado en llano.
function celdasDeGuardia(estado, u, manada) { // las casillas que puestoDeGuardia puede mirar: a 2 o menos de la manada, pisables y sin otra unidad
  const lista = [];
  for (let f = manada.fila - 2; f <= manada.fila + 2; f += 1) for (let c = manada.columna - 2; c <= manada.columna + 2; c += 1) {
    if (Math.abs(f - manada.fila) + Math.abs(c - manada.columna) > 2 || !estado.mapa[f]?.[c] || !pisable(estado, f, c)) continue;
    if (unidadEn(estado, f, c) && !(f === u.fila && c === u.columna)) continue;
    lista.push([f, c]);
  }
  return lista;
}
function puestoDeGuardia(estado, u, manada, coste) {
  let mejor = null;
  const ya = (f, c) => unidadEn(estado, f, c) && !(f === u.fila && c === u.columna);
  for (let f = manada.fila - 2; f <= manada.fila + 2; f += 1) {
    for (let c = manada.columna - 2; c <= manada.columna + 2; c += 1) {
      const d = Math.abs(f - manada.fila) + Math.abs(c - manada.columna);
      if (d > 2 || !coste.has(`${f},${c}`) || ya(f, c) || !pisable(estado, f, c)) continue;
      const bosque = terrenoEn(estado, f, c) === 'B';
      const pegado = d <= 1;
      const aqui = f === u.fila && c === u.columna;
      const p = azar(estado) + (bosque ? 6 : 0) + (pegado ? 5 : 0) - d - coste.get(`${f},${c}`) * 0.4 + (esAtalaya(edificioEn(estado, f, c)) ? 3 : 0) + (aqui ? IA.apegoPuesto : 0); // fase 14: quien ya está en un buen puesto no se pasea de uno a otro (gastaba las órdenes de la máquina y la economía se quedaba parada)
      if (!mejor || p > mejor.p) mejor = { p, f, c };
    }
  }
  return mejor ? [mejor.f, mejor.c] : null;
}

// El sitio que debe ir a tomar este soldado (o null): lo tiene asignado ya, o es el soldado más cercano a un sitio libre o del rival y hay tropa de sobra.
// La máquina sabe dónde hay sitios por la simetría del mapa, igual que supone dónde está la ciudad rival; solo va si no hay dos soldados rivales a la vista junto a él.
function sitioParaTomar(estado, bando, u, soldados) {
  const libres = (estado.sitios ?? []).filter((x) => x.dueno !== bando);
  if (!libres.length) { u.sitioIA = null; return null; }
  const asignado = u.sitioIA ? libres.find((x) => x.id === u.sitioIA) : null;
  if (asignado) return asignado;
  u.sitioIA = null;
  if (soldados.length < IA.sitiosConSoldados || estado.turno < 8 || soldados.some((s) => s.sitioIA)) return null;
  const peligro = (x) => rivalesVisibles(estado, bando).filter((e) => esSoldado(e) && distancia(e, x) <= 3).length >= 2;
  const posibles = libres.filter((x) => !peligro(x)).sort((a, b) => distancia(a, u) - distancia(b, u));
  const x = posibles[0];
  if (!x) return null;
  const mas = soldados.filter((s) => !s.sitioIA).sort((a, b) => distancia(a, x) - distancia(b, x))[0];
  if (mas?.id !== u.id) return null;
  u.sitioIA = x.id;
  return x;
}

function decidirSoldado(estado, bando, u) {
  const p = perfil(estado, bando);
  const soldados = soldadosDe(estado, bando);
  const visibles = rivalesVisibles(estado, bando);
  const rivales = visibles.filter(esSoldado);
  const rivalPob = rivalConocido(estado, bando);
  const miPob = principal(estado, bando);
  const amenazas = miPob ? enemigosCerca(estado, bando, miPob, IA.radioDefensa) : [];
  // Mis cazadores y aldeanos que están en una manada, y los enemigos que les rondan.
  const cazando = unidadesDe(estado, bando).filter((x) => recursoQueRecoge(estado, x)?.recurso === 'comida' && ['venado', 'guajolote'].includes(recursoQueRecoge(estado, x).fuente));
  const amenazaCaza = rivales.filter((e) => cazando.some((c) => distancia(c, e) <= IA.radioGuardiaCaza) && (!rivalPobTmp(estado, bando) || distancia(e, rivalPobTmp(estado, bando)) > 6)); // no se persigue a nadie hasta su casa
  const miPoder = poder(soldados), suPoder = poder(rivales);
  const ventaja = suPoder === 0 || miPoder >= IA.ventajaParaAtacar * suPoder;
  // Fase 13: antes de la Edad de la Obsidiana solo se ataca pasado el turno forzado (con el mapa grande y el principal con pocos pv, las incursiones de 2-3 soldados
  // acababan 1 de cada 4 partidas antes de los 9 minutos).
  const niv = nivelDe(estado), retraso = niv.retrasoAtaque;
  const umbral = niv.umbral === 1 ? p.umbral : Math.max(2, Math.round(p.umbral * niv.umbral)); // fácil y normal salen con menos soldados (pero el tope también es menor)
  const listo = edadDe(estado, bando) >= 2 || estado.turno >= IA.turnoAtaqueForzado + retraso;
  const modoAtaque = estado.turno >= niv.noAtacarAntes && ((listo && soldados.length >= umbral && ventaja)
    || (listo && p.estilo === 'presion' && soldados.length >= umbral && miPoder >= 0.9 * suPoder)
    || (estado.turno >= IA.turnoAtaqueForzado + retraso + p.prisa + (p.estilo === 'crece' ? 25 : 0) && soldados.length >= 2 && miPoder >= 0.9 * suPoder)
    || (listo && rivales.length === 0 && soldados.length >= Math.max(niv.umbral === 1 ? 3 : 2, umbral) && estado.turno > 10)
    || (estado.turno >= IA.turnoAtaqueTotal + retraso && soldados.length >= 3)); // sin esto, dos defensas parejas no acabarían nunca
  const defendiendo = amenazas.length > 0 || amenazaCaza.length > 0;

  // Fase 15: si el rival levanta una Maravilla, la máquina va a derribarla antes que nada (si no, ganaría al acabar la cuenta atrás).
  const maravillaRival = estado.maravilla && estado.maravilla.bando !== bando ? edificioPorId(estado, estado.maravilla.id) : null;

  // 1. Atacar lo mejor que haya al alcance.
  let mejor = null;
  for (const o of objetivosDe(estado, u)) {
    let pun = puntuarAtaque(estado, u, o, modoAtaque, defendiendo);
    if (maravillaRival && o.clase === 'edificio' && o.id === maravillaRival.id) pun = Math.max(pun ?? 0, 1) + 500;
    if (pun !== null && pun > 0 && (!mejor || pun > mejor.p)) mejor = { p: pun, o };
  }
  if (mejor) return { tipo: 'perseguir', unidad: u.id, objetivo: { clase: mejor.o.clase, id: mejor.o.id }, desde: mejor.o.desde };
  if (u.movido) return esperar(u);

  // 1b. Sitios del mapa (fase 9): un soldado va a tomar el que no es suyo y se queda encima hasta tomarlo.
  if (!defendiendo) {
    const sitio = sitioParaTomar(estado, bando, u, soldados);
    if (sitio) {
      if (u.fila === sitio.fila && u.columna === sitio.columna) return esperar(u);
      return { tipo: 'ir', unidad: u.id, fila: sitio.fila, columna: sitio.columna };
    }
  }

  // 2. Moverse: defender, atacar o vigilar la caza.
  const distancia2 = armaDe(u).categoria === 'distancia';
  let metas = null, marcha = null;
  if (defendiendo) {
    const lista = amenazas.length ? amenazas : amenazaCaza;
    const cercano = lista.slice().sort((a, b) => distancia(a, u) - distancia(b, u))[0];
    if (cercano) metas = libresJunto(estado, [cercano.fila, cercano.columna]);
  } else if ((modoAtaque || (maravillaRival && soldados.length >= 3)) && rivalPob) {
    // Primero lo que cace o trabaje en el campo (si está a mano), luego el edificio principal.
    const blanco = visibles.filter((e) => esAldeano(e) || (distancia(e, rivalPob) > 5)).sort((a, b) => distancia(a, u) - distancia(b, u))[0];
    const objetivo = maravillaRival ?? (blanco && distancia(blanco, u) < distancia(rivalPob, u) ? blanco : rivalPob);
    metas = libresJunto(estado, [objetivo.fila, objetivo.columna]);
    marcha = objetivo;
    if (distancia2 && objetivo !== rivalPob) { // el tirador se coloca a su alcance máximo del blanco (así no recibe respuesta de quien pega de cerca)
      const r = statsEfectivos(estado, u).alcance;
      metas = [];
      for (let a = -r; a <= r; a += 1) for (const b of [r - Math.abs(a), -(r - Math.abs(a))]) { const f = objetivo.fila + a, c = objetivo.columna + b; if (estado.mapa[f]?.[c] && pisable(estado, f, c) && !unidadEn(estado, f, c)) metas.push([f, c]); }
    }
    if (objetivo !== rivalPob) { // fase 14: a una unidad no se le puede marchar a su propia casilla (está ocupada y el camino no tiene meta): se marcha a la casilla libre más cercana junto a ella
      const cerca = (metas || []).slice().sort((x, y) => distancia({ fila: x[0], columna: x[1] }, u) - distancia({ fila: y[0], columna: y[1] }, u))[0];
      marcha = cerca ? { fila: cerca[0], columna: cerca[1] } : null;
    }
    // Para llegar juntos: quien va muy por delante del grupo, lejos aún del rival, espera a los demás.
    // (Solo cuentan los que no están cazando o recolectando lejos: esos no marchan, y si cuentan, el grupo de la base espera a quien nunca llega: partida 114 de la simulación, 75 min sin final.)
    const grupo = estado.vivo ? soldados.filter((x) => x === u || !recursoQueRecoge(estado, x)) : soldados; // por turnos todo igual que siempre
    if (grupo.length > 1) {
      const ds = grupo.map((x) => distancia(x, rivalPob)).sort((a, b) => a - b);
      const mediana = ds[Math.floor(ds.length / 2)];
      if (distancia(u, rivalPob) > 7 && distancia(u, rivalPob) < mediana - 1) metas = null;
    }
  } else if (miPob) {
    // En paz: vigilar una manada disputada. Los cazadores a las del medio (cazan y disparan); los guerreros, a la que más caza propia tengan cerca o a la más disputada.
    const lista = manadasOrdenadas(estado, bando).filter((x) => x.dm <= x.dr + 3).sort((a, b) => (a.dm - b.dm) + (a.reñida ? 0 : 6) - (b.reñida ? 0 : 6)); // nunca las que son del rival
    const orden = lista;
    const idx = soldados.indexOf(u);
    const elegida = orden.length ? orden[(idx + (distancia2 ? 0 : 1)) % Math.min(orden.length, 3)] : null;
    if (elegida) {
      const { coste } = campo(estado, u, null, celdasDeGuardia(estado, u, elegida.n)); // solo hacen falta los costes de las casillas junto a la manada
      const puesto = puestoDeGuardia(estado, u, elegida.n, coste);
      if (puesto) {
        if (puesto[0] === u.fila && puesto[1] === u.columna) return esperar(u);
        const d = pasoHacia(estado, u, [puesto]);
        if (d) return ordenMover(u, d);
      }
    } else if (distancia(u, miPob) > 4) metas = libresJunto(estado, [miPob.fila, miPob.columna]);
  }
  // Fase 14 (tiempo real): marchar al ataque es UNA orden «atacar y avanzar» que dura hasta llegar (antes, un paso de dos casillas por orden: con dos órdenes por decisión
  // un ejército de 28 soldados no se movía y la partida no acababa nunca).
  if (estado.vivo && marcha && !defendiendo && metas && metas.length && !(distancia2 && marcha !== rivalPob)) return { tipo: 'amover', unidad: u.id, fila: marcha.fila, columna: marcha.columna, urgente: true };
  {
    const d = metas && metas.length ? pasoHacia(estado, u, metas) : null;
    if (d) return { ...ordenMover(u, d), urgente: defendiendo || modoAtaque }; // fase 14: ir a su puesto de guardia no es urgente (ver decidirOrden)
    // Sin camino (el rival se ha amurallado): a por el edificio rival más cercano al que sí se pueda llegar; las murallas se derriban.
    if (modoAtaque && !defendiendo) {
      const edificios = edificiosRivalesConocidos(estado, u.bando).sort((a, b) => distancia(a, u) - distancia(b, u));
      for (const e of edificios.slice(0, 8)) { const d2 = pasoHacia(estado, u, libresJunto(estado, [e.fila, e.columna])); if (d2) return ordenMover(u, d2); }
    }
  }
  return esperar(u);
}

// Los aldeanos huyen hacia su edificio principal si hay tropa rival pegada y ninguna propia que les cubra.
function decidirHuida(estado, bando, u) {
  const miPob = principal(estado, bando);
  if (!miPob || u.movido || u.actuado) return null;
  const enemigos = rivalesVisibles(estado, bando).filter(esSoldado).filter((e) => distancia(e, u) <= 2);
  if (!enemigos.length) return null;
  if (soldadosDe(estado, bando).filter((s) => distancia(s, u) <= 2).length >= enemigos.length) return null;
  const d = pasoHacia(estado, u, libresJunto(estado, [miPob.fila, miPob.columna]));
  return d ? ordenMover(u, d) : null;
}

// ---------------------------------------------------------------
// Una orden cada vez
// ---------------------------------------------------------------

// Siguiente orden de la máquina que juega ahora. Termina el turno cuando no queda nada que hacer.
export function decidirOrden(estado) {
  const bando = estado.bandoActivo;
  if (estado.ganador) return { tipo: 'terminar' };
  if (estado.jugadores[bando].bonifPendiente) { const id = eleccionBonifDeLaMaquina(estado, bando); if (id) return { tipo: 'elegirbonif', id }; }
  if (estado.jugadores[bando].cultoPendiente) { const id = eleccionCultoDeLaMaquina(estado, bando); if (id) return { tipo: 'elegirculto', id }; } // los cultos: elige el suyo al llegar a la 2.ª edad
  // 1. Los aldeanos en peligro, luego los soldados (atacar antes de que el movimiento de los demás estorbe), luego la economía y los aldeanos.
  for (const u of aldeanosDe(estado, bando)) { const h = decidirHuida(estado, bando, u); if (h) return h; }
  const rival = rivalConocido(estado, bando);
  const soldados = soldadosDe(estado, bando).filter((u) => !u.actuado && !u.destino && !u.postura); // los que ya tienen una orden que dura no se tocan
  soldados.sort((a, b) => (rival ? distancia(a, rival) - distancia(b, rival) : 0));
  // Fase 14 (tiempo real): sin ningún soldado rival a la vista, quien ya decidió quedarse quieto no vuelve a pensarlo hasta dentro de `descansoSoldado` pulsos (en cuanto se ve un rival, todos piensan siempre).
  const vivo = estado.vivo ? estado.vivo.pulso : null;
  const sinRival = vivo !== null && !rivalesVisibles(estado, bando).some(esSoldado);
  // Fase 14 (tiempo real): lo que no es urgente (colocarse en el puesto de guardia, ir a tomar un sitio) va DESPUÉS de la economía: con solo dos órdenes por decisión, soldados
  // que se pasean sin parar se comían todas y los obreros, la tropa y las obras se quedaban parados durante media hora.
  let rutina = null;
  for (const u of soldados) {
    if (sinRival && (u.descansoIA ?? 0) > vivo) continue;
    const o = decidirSoldado(estado, bando, u);
    if (sinRival && o?.tipo === 'esperar') u.descansoIA = vivo + IA.descansoSoldado; else if (u.descansoIA) u.descansoIA = 0;
    if (!o) continue;
    if (!estado.vivo || o.tipo === 'esperar' || o.tipo === 'perseguir' || o.urgente) return o;
    rutina ??= o;
  }
  // Fase 14 (tiempo real): un obrero parado es producción perdida cada pulso: en tiempo real se les da trabajo ANTES que a la economía (la economía no corre tanta prisa: una obra o una orden de tropa puede esperar un pulso).
  const parado = () => { for (const u of aldeanosDe(estado, bando).filter((x) => !x.actuado && !x.movido)) { if (!(u.obra || u.destino || recursoQueRecoge(estado, u))) return u; } return null; };
  if (estado.vivo && IA.paradosPrimero) { const u = parado(); if (u) { const o = decidirAldeano(estado, bando, u); if (o.tipo !== 'esperar') return o; } }
  const eco = decidirEconomia(estado, bando);
  if (eco) return eco;
  if (rutina) return rutina;
  for (const u of aldeanosDe(estado, bando).filter((x) => !x.actuado && !x.movido)) {
    if (u.obra || u.destino || recursoQueRecoge(estado, u)) continue; // ya produce, construye o camina: no se toca
    return decidirAldeano(estado, bando, u);
  }
  return { tipo: 'terminar' };
}

// Juega el turno completo de la máquina (sin pausas). Devuelve todos los sucesos. Tope de órdenes por si algo fallara.
export function jugarTurno(estado, { tope = 250 } = {}) {
  const sucesos = [];
  const bando = estado.bandoActivo;
  for (let i = 0; i < tope; i += 1) {
    const orden = decidirOrden(estado);
    try {
      sucesos.push(...aplicar(estado, { ...orden, ia: true }));
    } catch {
      // Una orden imposible no debe atascar a la máquina: se descarta la unidad (si la hay) y sigue.
      const u = orden.unidad ? estado.unidades.find((x) => x.id === orden.unidad) : null;
      if (u) { u.actuado = true; u.movido = true; } else { sucesos.push(...aplicar(estado, { tipo: 'terminar' })); return sucesos; }
    }
    if (orden.tipo === 'terminar' || estado.bandoActivo !== bando || estado.ganador) return sucesos;
  }
  if (estado.bandoActivo === bando && !estado.ganador) sucesos.push(...aplicar(estado, { tipo: 'terminar' }));
  return sucesos;
}

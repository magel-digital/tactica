// Estado de una partida de la prueba de ciudad mexica y utilidades para leerlo: crear la partida, buscar unidades y edificios, población,
// visibilidad (el bosque esconde), casillas por las que se puede andar y caminos. Para quién: el resto de reglas, la máquina, la pantalla
// (solo lee) y las pruebas. Módulo: Conquista · ciudad mexica (reglas puras, sin pantalla). El estado es un objeto de datos planos: se guarda como JSON.
// Fase 15: `avanceDe` (coste de subir de cada edad), `tasaMercado`, calzadas en `movDe`, armadura en `statsEfectivos` y bono de las torres en `datosAtalaya`.
// Fase 14: población por edad (`desglosePoblacion`), reglas por edad de la torre y de las obras (`datosAtalaya`, `costeDeEdificio`) y `carga` de cada unidad (tiempo real).
// Fase 5: cada unidad guarda su `destino` y su `tarea`; cada edificio de entrenamiento guarda su `cola` (y la cola cuenta en la población).
// Fase 12 (tiempo real): `crearPartida({ vivo: true })` añade el reloj `estado.vivo` y `movDe` da las casillas que se andan en un pulso.
// Fase 9: `sitios` del mapa, mejoras compradas por cada bando (`bonoDe`, `statsEfectivos`) y vista ampliada por el Mirador y los braseros.
// Fase 7: niebla de guerra (qué ve y qué ha explorado cada bando, lo que recuerda del rival, la primera vez que lo ve) y `turnosDeMarcha` (distancia real entre las dos ciudades).

import { MOVIMIENTO } from '../../reglas/datos.js';
import {
  FILAS, COLUMNAS, BANDOS, VISION, SIGILO, RECURSOS_INICIALES, POBLACION, UNIDADES, EDIFICIOS, INICIO, BONO_ATALAYA, DEFENSA_PRINCIPAL, BOSQUE, MILPA, CORRAL, EDADES, MEJORAS, SITIOS, TIEMPO_REAL, ENTREGA, ENTREGA_FAVOR, ATALAYA_DISPARO, ATALAYA_POR_EDAD,
  CULTOS, AURA_HEROE, AVANCES_EDAD, BENDICIONES, BENDICION, MERCADO, CALZADAS, MARAVILLA, TORRE_SOBRE_MURO, ENTREGA_SOLO_FUENTE, CORRAL_TRABAJO, CIVILIZACIONES, IA, fijarMapa, alCambiarMapa, SEGUNDA_BASE,
} from './datos.js';
import { vestir } from './traje.js';
import { BONIF_CIV } from './bonif-datos.js';
import { construirMapa, construirMapaVertical } from './mapa.js';

// ---------------------------------------------------------------
// Números con semilla (para que la máquina varíe de una partida a otra y se pueda repetir una partida)
// ---------------------------------------------------------------
export function azar(estado) {
  estado.semilla = (estado.semilla + 0x6d2b79f5) >>> 0;
  let t = estado.semilla;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// ---------------------------------------------------------------
// Crear la partida
// ---------------------------------------------------------------
export const otroBando = (bando) => (bando === BANDOS[0] ? BANDOS[1] : BANDOS[0]);

export function crearUnidad(estado, tipo, bando, [fila, columna]) {
  const st = UNIDADES[tipo].stats;
  const pv = UNIDADES[tipo].esAldeano ? st.pv : Math.round(st.pv * (1 + bonoDe(estado, bando, 'vidaPct'))); // fase 25: Vulcano
  const u = { id: `u${estado.contador}`, tipo, bando, fila, columna, pv, pvMax: pv, movido: false, actuado: false, casillasMovidas: 0, obra: null, destino: null, tarea: null, postura: null, volverA: null, carga: null, puesto: null };
  estado.contador += 1;
  estado.unidades.push(u);
  return u;
}

// Vida máxima de un edificio de ese tipo para ese bando: la de su edad más lo que dan las mejoras (Muro reforzado).
export function pvMaxDe(estado, bando, tipo, nivel = null) { // `nivel`: el del muro o la puerta (fase 16: no suben solos con la edad); si no, la edad
  const base = EDIFICIOS[tipo].pv[(nivel ?? estado.jugadores[bando].edad) - 1];
  const mas = (tipo === 'empalizada' ? bonoDe(estado, bando, 'pvMuro') : 0) + (tipo === 'empalizada' || tipo === 'atalaya' || tipo === 'puerta' ? bonoDe(estado, bando, 'pvDefensas') : 0); // Muro reforzado y Gran muralla
  const todo = mas + (tipo === 'principal' ? bonoDe(estado, bando, 'pvPrincipal') : 0) + bonoDe(estado, bando, 'pvEdificios'); // v 13-23: Baluarte // fase 25: Tonatiuh
  return todo ? Math.round(base * (1 + todo)) : base;
}

export function nuevoEdificio(estado, tipo, bando, [fila, columna], { terminado = true } = {}) {
  const e = { id: `e${estado.contador}`, tipo, bando, fila, columna, pv: 0, pvMax: 0, terminado, progreso: 0, produccion: null, repetir: null, cuantos: 0, entrena: null, investiga: null };
  estado.contador += 1;
  if ((tipo === 'empalizada' || tipo === 'puerta') && bando) e.nivel = estado.jugadores[bando].edad; // fase 16: cada tramo guarda su nivel
  e.pvMax = pvMaxDe(estado, bando, tipo, e.nivel ?? null);
  e.pv = terminado ? e.pvMax : Math.ceil(e.pvMax / 4); // una obra a medias es frágil
  estado.edificios.push(e);
  if (tipo === 'maravilla') estado.maravilla = { bando, id: e.id, terminado, restante: MARAVILLA.turnos }; // fase 15: empieza la cuenta atrás de la Maravilla (los dos bandos lo ven)
  return e;
}

// Crea la partida. bandoJugador: 'turquesa' (por defecto) o 'granate'; el otro lo lleva la máquina. Empieza el jugador.
// dificultad: 'facil' | 'normal' | 'dificil' (IA.dificultad); sin ella la máquina juega como siempre.
// civ: civilización del jugador ('mexica' por defecto o 'japon'); rival: la de la máquina (por defecto, la misma que la del jugador).
export function crearPartida({ bandoJugador = BANDOS[0], semilla = 1, niebla = true, vivo = false, civ = 'mexica', rival = null, dificultad = undefined, forma = 'cuadrado', lado = null } = {}) {
  if (dificultad !== undefined && !IA.dificultad[dificultad]) throw new Error(`Dificultad no válida: "${dificultad}".`);
  if (!CIVILIZACIONES[civ] || (rival && !CIVILIZACIONES[rival])) throw new Error(`Civilización no válida: "${!CIVILIZACIONES[civ] ? civ : rival}".`);
  if (!BANDOS.includes(bandoJugador)) throw new Error(`Bando no válido: "${bandoJugador}". Debe ser "turquesa" o "granate".`);
  const semillaMapa = (Number(semilla) >>> 0) || 1;
  const { mapa, nodos, inicio, sitios, distMinBases } = forma === 'vertical' ? { ...construirMapaVertical(), distMinBases: null } : construirMapa(semillaMapa, 2, lado); // fase 19: el mapa es cuadrado y depende de la semilla; `forma: 'vertical'` da el de antes
  fijarMapa(mapa.length, mapa[0].length);
  const estado = {
    version: 4, modo: 'ciudad', niebla: !!niebla, primeraVista: Object.fromEntries(BANDOS.map((b) => [b, null])),
     civs: { [bandoJugador]: civ, [otroBando(bandoJugador)]: rival ?? civ },
    bandoJugador, bandoMaquina: otroBando(bandoJugador), bandoActivo: bandoJugador, primero: bandoJugador,
    turno: 1, ganador: null, motivoFin: null,
    mapa, nodos, sitios, ...(distMinBases ? { distMinBases } : {}),
    jugadores: Object.fromEntries(BANDOS.map((b) => [b, { recursos: { ...RECURSOS_INICIALES }, edad: 1, avance: null, cosechado: { comida: 0, madera: 0, piedra: 0, mineral: 0 }, reunion: null, mejoras: [], bendiciones: [], bendicionPendiente: null, culto: null, cultoPendiente: null, bonif: { t1: null, t2: null }, bonifPendiente: null, heroesCaidos: 0, convertido: false, ritual: null, explorado: Array.from({ length: FILAS }, () => new Array(COLUMNAS).fill(0)), recuerdos: [], vistos: [], avisos: [] }])),
    unidades: [], edificios: [], contador: 1,
    semilla: (Number(semilla) >>> 0) || 1,
    // Lo que le ha pasado a cada bando desde que empezó su último turno (ataques, derribos) y el resumen que se le enseña al empezar el siguiente.
    registro: Object.fromEntries(BANDOS.map((b) => [b, []])), resumen: null,
  };
  if (dificultad !== undefined) estado.dificultad = dificultad; // sin el campo (partidas viejas): la máquina de siempre (= difícil)
  if (vivo) estado.vivo = { pulso: 0, primeroDe: null }; // fase 12: partida en tiempo real (el reloj cuenta pulsos; ver pulso.js)
  for (const bando of BANDOS) {
    const ini = inicio[bando];
    nuevoEdificio(estado, 'principal', bando, ini.principal);
    ini.aldeanos.slice(0, INICIO.aldeanos).forEach((p) => crearUnidad(estado, 'aldeano', bando, p));
    INICIO.tropa.forEach((t, i) => crearUnidad(estado, t, bando, ini.tropa[i]));
  }
  for (const bando of BANDOS) actualizarVision(estado, bando);
  vestir(civ); // los nombres que se ven son los de la civilización del jugador
  return estado;
}
// Civilización de un bando (las partidas guardadas antes de Japón no la traen: son mexicas).
// Ventaja de quien defiende en su propio territorio: una unidad a `radio` casillas o menos de un edificio suyo terminado tiene `def` más de defensa (pequeña, sin equilibrar).
export const VENTAJA_DEFENSOR = { radio: 5, def: 1 };
export const civDe = (estado, bando) => estado.civs?.[bando] ?? 'mexica';

export const clonarEstado = (estado) => JSON.parse(JSON.stringify(estado));

// ---------------------------------------------------------------
// Datos de las unidades y edificios
// ---------------------------------------------------------------
export const statsDe = (u) => UNIDADES[u.tipo].stats;
// Casillas que anda una unidad de una vez: su movimiento por turno, o las de un pulso en tiempo real (fase 12).
// Fase 15: la unidad puede llevar su propio `pasos` (el guerrero águila, 3 por pulso) y las Calzadas dan una casilla más cerca de tus edificios terminados.
export function movDe(estado, u) {
  const def = UNIDADES[u.tipo];
  const base = estado?.vivo ? (def.pasos ?? (def.montada ? TIEMPO_REAL.pasosMontada : TIEMPO_REAL.pasos)) : def.stats.mov;
  const extra = estado?.vivo && (estado.jugadores?.[u.bando]?.bendiciones?.length || estado.jugadores?.[u.bando]?.bonif) ? bonoDe(estado, u.bando, def.esAldeano ? 'velAldeanos' : 'velSoldados') : 0; // fase 25: Amaterasu y Susanoo: un paso más cada pocos pulsos
  if (extra > 0 && (estado.vivo.pulso + Number(String(u.id).slice(1))) % BENDICION.pasoExtraCada === 0) return movCalzadas(estado, u, base + 1);
  return movCalzadas(estado, u, base);
}
function movCalzadas(estado, u, base) {
  if (!estado || !estado.jugadores?.[u.bando]?.mejoras?.length || !bonoDe(estado, u.bando, 'calzadas')) return base;
  const cerca = estado.edificios.some((e) => e.bando === u.bando && e.terminado && Math.abs(e.fila - u.fila) + Math.abs(e.columna - u.columna) <= CALZADAS.radio);
  return cerca ? base + CALZADAS.masMov : base;
}
// Lo que suman las mejoras compradas por `bando` en una clave de efecto (ver MEJORAS en datos.js). Por defecto, 0.
export function bonoDe(estado, bando, clave) {
  let t = 0;
  for (const id of estado.jugadores[bando]?.mejoras ?? []) t += MEJORAS[id]?.efecto[clave] ?? 0;
  for (const id of estado.jugadores[bando]?.bendiciones ?? []) t += BENDICIONES[id]?.efecto[clave] ?? 0; // fase 25: bendiciones de los dioses
  const j = estado.jugadores[bando];
  const bc = BONIF_CIV[estado.civs?.[bando]]; // bonificaciones de civilización: la base desde el principio y las dos que se eligen (t1, t2)
  if (bc) { t += bc.base.efecto[clave] ?? 0; for (const tr of ['t1', 't2']) { const id = j?.bonif?.[tr]; if (id) t += bc[tr].find((x) => x.id === id)?.efecto[clave] ?? 0; } }
  const culto = j?.culto ? CULTOS[j.culto] : null; // los cultos: lo que suma cada edad, acumulado (en la 3.ª se tiene lo de la 2.ª y lo de la 3.ª)
  if (culto) for (let e = 2; e <= (j.edad ?? 1); e += 1) t += culto.bono[e]?.[clave] ?? 0;
  if (culto && j.convertido) t += culto.conversion?.[clave] ?? 0; // el ritual de la 3.ª edad: la conversión da un extra permanente
  return t;
}
// Coste de una unidad con lo que lo cambia: el recargo del héroe cada vez que cae (+25 % por caída) y la rebaja de los soldados (bonificaciones de civilización).
export const RECARGO_HEROE_CAIDO = 0.25;
export function ajustarCoste(estado, bando, tipo, coste) {
  const def = UNIDADES[tipo];
  if (!estado || !bando || !def || def.esAldeano) return coste;
  const f = (1 - bonoDe(estado, bando, 'rebajaSoldados')) * (def.heroe ? 1 + RECARGO_HEROE_CAIDO * (estado.jugadores[bando]?.heroesCaidos ?? 0) : 1);
  return f === 1 ? coste : Object.fromEntries(Object.entries(coste).map(([r, n]) => [r, Math.max(1, Math.round(n * f))]));
}
// El héroe vivo de un bando (uno solo a la vez) o null.
export const heroeDe = (estado, bando) => estado.unidades.find((x) => x.bando === bando && UNIDADES[x.tipo]?.heroe) ?? null;
// Los números de una unidad con las mejoras de su bando puestas (defensa y fuerza de quien pega cuerpo a cuerpo, alcance y fuerza de los tiradores).
export function statsEfectivos(estado, u) {
  const st = { ...UNIDADES[u.tipo].stats };
  const dist = UNIDADES[u.tipo].arma.categoria === 'distancia';
  const cuerpo = !UNIDADES[u.tipo].esAldeano && !dist;
  if (cuerpo) { st.def += bonoDe(estado, u.bando, 'defensaCuerpo'); st.fue += bonoDe(estado, u.bando, 'fuerzaCuerpo'); }
  if (UNIDADES[u.tipo].heroe) st.fue += bonoDe(estado, u.bando, 'heroeFue'); // Honor del samurái
  if (!UNIDADES[u.tipo].esAldeano) st.def += bonoDe(estado, u.bando, 'defensaSoldados'); // Armadura de algodón: todos los soldados
  if (UNIDADES[u.tipo].montada) st.fue += bonoDe(estado, u.bando, 'fuerzaJinetes'); // Jinetes del señor
  if (UNIDADES[u.tipo].area) st.alcance += bonoDe(estado, u.bando, 'alcanceTlaloc'); // Ofrenda de lluvia
  if (dist) { st.alcance += bonoDe(estado, u.bando, 'alcanceDist'); st.fue += bonoDe(estado, u.bando, 'fuerzaDist'); }
  if (estado.jugadores?.[u.bando]?.culto && !UNIDADES[u.tipo].esAldeano && !UNIDADES[u.tipo].heroe) { // el héroe potencia a la tropa que tiene cerca
    const h = heroeDe(estado, u.bando);
    if (h && distancia(h, u) <= AURA_HEROE.radio) { st.fue += AURA_HEROE.fue; st.def += AURA_HEROE.def; }
  }
  if (estado.jugadores?.[u.bando]?.culto && !UNIDADES[u.tipo].esAldeano && estado.edificios.some((e) => e.bando === u.bando && e.terminado && distancia(e, u) <= VENTAJA_DEFENSOR.radio)) st.def += VENTAJA_DEFENSOR.def; // paso 2: defender en tu territorio da una ligera ventaja
  if (UNIDADES[u.tipo].tam >= 3) { st.alcanceMin ??= st.alcance; st.alcance += 1; } // el gigante de 3×3 llega a una casilla más (sigue pegando al de al lado)
  if (u.encantado > 0) { st.fue = Math.max(1, st.fue - 3); st.mov = Math.max(1, st.mov - 1); } // encantado por una hechicera de Circe
  st.alcanceMin ??= st.alcance;
  return st;
}
export const armaDe = (u) => UNIDADES[u.tipo].arma;
export const esAldeano = (u) => !!UNIDADES[u.tipo].esAldeano;
export const esSoldado = (u) => !UNIDADES[u.tipo].esAldeano;
export const esDistancia = (u) => UNIDADES[u.tipo].arma.categoria === 'distancia';

// ---------------------------------------------------------------
// Lecturas
// ---------------------------------------------------------------
export const enMapa = (f, c) => Number.isInteger(f) && Number.isInteger(c) && f >= 0 && f < FILAS && c >= 0 && c < COLUMNAS;
export const terrenoEn = (estado, f, c) => estado.mapa[f][c];
export const distancia = (a, b) => Math.abs(a.fila - b.fila) + Math.abs(a.columna - b.columna);
export const vecinos4 = (f, c) => [[f - 1, c], [f + 1, c], [f, c - 1], [f, c + 1]].filter(([a, b]) => enMapa(a, b));

export const unidadPorId = (estado, id) => estado.unidades.find((u) => u.id === id) ?? null;
export const edificioPorId = (estado, id) => estado.edificios.find((e) => e.id === id) ?? null;
export const unidadEn = (estado, f, c) => estado.unidades.find((u) => u.fila === f && u.columna === c) ?? null;
// Fase 20 (lag): tabla casilla → edificio (el primero de la lista, como la búsqueda de siempre). Se rehace si cambia la lista, su tamaño o el contador de edificios nuevos.
const tablaEdificios = new WeakMap();
export const edificioEn = (estado, f, c) => {
  const lista = estado.edificios;
  let t = tablaEdificios.get(lista);
  if (!t || t.n !== lista.length || t.cont !== estado.contador || t.col !== COLUMNAS) {
    t = { n: lista.length, cont: estado.contador, col: COLUMNAS, m: new Map() };
    for (const x of lista) { const k = x.fila * COLUMNAS + x.columna; if (!t.m.has(k)) t.m.set(k, x); }
    tablaEdificios.set(lista, t);
  }
  if (!Number.isInteger(f) || !Number.isInteger(c) || c < 0 || c >= COLUMNAS) return null;
  const e = t.m.get(f * COLUMNAS + c);
  return e && e.fila === f && e.columna === c ? e : null;
};
// Fase 20 (lag): los recursos no cambian de sitio, así que se guarda una tabla casilla → recursos (se rehace si cambia la lista o su tamaño). Misma respuesta que la búsqueda de siempre.
const tablaNodos = new WeakMap();
export const nodoEn = (estado, f, c) => {
  const lista = estado.nodos;
  let t = tablaNodos.get(lista);
  if (!t || t.n !== lista.length || t.col !== COLUMNAS) {
    t = { n: lista.length, col: COLUMNAS, m: new Map() };
    for (const x of lista) { const k = x.fila * COLUMNAS + x.columna; const l = t.m.get(k); if (l) l.push(x); else t.m.set(k, [x]); }
    tablaNodos.set(lista, t);
  }
  const l = t.m.get(f * COLUMNAS + c);
  if (!l || !Number.isInteger(f) || !Number.isInteger(c) || c < 0 || c >= COLUMNAS) return null;
  for (const x of l) if (x.cantidad > 0 && x.fila === f && x.columna === c) return x;
  return null;
};
export const unidadesDe = (estado, bando) => estado.unidades.filter((u) => u.bando === bando);
export const edificiosDe = (estado, bando, tipo) => estado.edificios.filter((e) => e.bando === bando && (!tipo || e.tipo === tipo));
export const principal = (estado, bando) => estado.edificios.find((e) => e.bando === bando && e.tipo === 'principal') ?? null;
// Fase 19: un bando puede tener una segunda base (otro principal). `principales` da todos (el primero es el de siempre); `principalMasCercano` el más cercano a una casilla.
export const principales = (estado, bando) => estado.edificios.filter((e) => e.bando === bando && e.tipo === 'principal');
export const principalMasCercano = (estado, bando, f, c) => principales(estado, bando).sort((a, b) => (Math.abs(a.fila - f) + Math.abs(a.columna - c)) - (Math.abs(b.fila - f) + Math.abs(b.columna - c)))[0] ?? null;
export const esAtalaya = (e) => !!e && e.tipo === 'atalaya';
export const edadDe = (estado, bando) => estado.jugadores[bando].edad;
export const recursosDe = (estado, bando) => estado.jugadores[bando].recursos;
export const puedePagar = (estado, bando, coste) => Object.entries(coste).every(([r, n]) => recursosDe(estado, bando)[r] >= n);

// ¿Está esta casilla pegada al agua? (las chinampas solo se hacen junto a la orilla)
export const esOrilla = (estado, f, c) => vecinos4(f, c).some(([a, b]) => estado.mapa[a][b] === 'A');

// Nombre de un edificio según la edad de su dueño; la milpa pegada al agua en la 2.ª edad se llama chinampa.
export function esChinampa(estado, e) {
  return e.tipo === 'milpa' && !!e.bando && edadDe(estado, e.bando) >= 2 && esOrilla(estado, e.fila, e.columna);
}
export function nombreEdificio(estado, e) {
  if (esChinampa(estado, e)) return 'Chinampa';
  return EDIFICIOS[e.tipo].nombre[(e.tipo === 'empalizada' || e.tipo === 'puerta' ? nivelDe(estado, e) : e.bando ? edadDe(estado, e.bando) : 1) - 1];
}
// Comida que da un corral terminado por turno.
export function comidaDeCorral(estado, e) { return CORRAL.porEdad[edadDe(estado, e.bando) - 1] + bonoDe(estado, e.bando, 'comidaCorral'); }
// Comida que da un campo (milpa) terminado por turno.
export function comidaDeMilpa(estado, e) {
  const base = MILPA.porEdad[edadDe(estado, e.bando) - 1];
  return Math.round((base + (esChinampa(estado, e) ? MILPA.extraChinampa : 0) + bonoDe(estado, e.bando, 'comidaMilpa')) * (1 + bonoDe(estado, e.bando, 'comidaMilpaPct'))); // fase 24: Surcos hondos y Canales de riego
}
export const nombreEdad = (edad) => EDADES[edad - 1];

// Población: unidades vivas más las que se están reclutando. El máximo sale del edificio principal y de las casas terminadas, con el techo de la edad (fase 14).
const indiceEdad = (estado, bando) => Math.min(Math.max(edadDe(estado, bando), 1), POBLACION.techo.length) - 1;
export function poblacion(estado, bando) {
  const enCola = estado.edificios.filter((e) => e.bando === bando && (e.produccion || e.entrena)).length + estado.edificios.filter((e) => e.bando === bando).reduce((s, e) => s + (e.cola?.length ?? 0) + (e.colaObreros?.length ?? 0), 0); // el que entrena o espera sigue contando
  return unidadesDe(estado, bando).length + enCola + estado.edificios.filter((e) => e.bando === bando).reduce((t, e) => t + (e.guarnicion?.length ?? 0), 0); // v 13-25: los refugiados también cuentan
}
export function topePoblacion(estado, bando) { return desglosePoblacion(estado, bando).maxima; }
// El techo de población de la edad de ese bando (no se pasa por muchas casas que haya).
export const techoPoblacion = (estado, bando) => POBLACION.techo[indiceEdad(estado, bando)];
// Reparto de la población para enseñarlo: { actual, maxima, techo, obreros, soldados, enEntrenamiento, dePrincipal, deCasas, casas }.
// `maxima` = lo que dan el principal y las casas, sin pasar de `techo`; `enEntrenamiento` = los que se están reclutando o entrenando (cuentan en `actual`).
export function desglosePoblacion(estado, bando) {
  const i = indiceEdad(estado, bando);
  const casas = estado.edificios.filter((e) => e.bando === bando && e.tipo === 'casa' && e.terminado).length;
  const dePrincipal = POBLACION.principal[i] + Math.max(0, principales(estado, bando).filter((e) => e.terminado).length - 1) * SEGUNDA_BASE.poblacion, deCasas = casas * (POBLACION.casa[i] + bonoDe(estado, bando, 'poblacionCasa')), techo = POBLACION.techo[i] + bonoDe(estado, bando, 'poblacionExtra');
  const unidades = unidadesDe(estado, bando);
  const actual = poblacion(estado, bando);
  return { actual, maxima: Math.min(techo, dePrincipal + deCasas), techo, obreros: unidades.filter(esAldeano).length, soldados: unidades.filter(esSoldado).length, enEntrenamiento: actual - unidades.length, dePrincipal, deCasas, casas };
}

// ---------------------------------------------------------------
// Reglas por edad (fase 14)
// ---------------------------------------------------------------
// Edad desde la que se puede construir ese edificio: en tiempo real, la torre se levanta desde la 1.ª edad (`edadVivo`); en el modo por turnos, la de siempre.
export const edadMinimaDe = (estado, tipo) => tipo === 'principal' ? SEGUNDA_BASE.edad : (estado?.vivo && EDIFICIOS[tipo].edadVivo ? EDIFICIOS[tipo].edadVivo : EDIFICIOS[tipo].edad);
// Un coste con `fraccion` de descuento (nunca menos de 1 de cada recurso).
export const rebajar = (coste, fraccion) => (fraccion ? Object.fromEntries(Object.entries(coste).map(([r, n]) => [r, Math.max(1, Math.round(n * (1 - fraccion)))])) : coste);
// Coste y trabajo de ese edificio para ese bando (según su edad, si el edificio los tiene por edad; si no, los de siempre).
export function costeDeEdificio(estado, bando, tipo, sobreMuro = false) {
  const base0 = tipo === 'principal' ? SEGUNDA_BASE.coste : EDIFICIOS[tipo].costePorEdad?.[Math.min(edadDe(estado, bando), EDIFICIOS[tipo].costePorEdad.length) - 1] ?? EDIFICIOS[tipo].coste;
  const dd = (tipo === 'atalaya' || tipo === 'empalizada' || tipo === 'puerta') && bando ? bonoDe(estado, bando, 'descuentoDefensas') : 0; // fase 25: Minerva
  const base = dd ? rebajar(base0, dd) : base0;
  if (!(sobreMuro && tipo === 'atalaya')) return base;
  return Object.fromEntries(Object.entries(base).map(([r, n]) => [r, Math.max(1, Math.round(n * TORRE_SOBRE_MURO.coste))])); // fase 16: la torre sobre un tramo ya tiene cimiento
}
export function trabajoDeEdificio(estado, bando, tipo, sobreMuro = false) {
  const base = tipo === 'principal' ? SEGUNDA_BASE.trabajo : EDIFICIOS[tipo].trabajoPorEdad?.[Math.min(edadDe(estado, bando), EDIFICIOS[tipo].trabajoPorEdad.length) - 1] ?? EDIFICIOS[tipo].trabajo;
  return sobreMuro && tipo === 'atalaya' ? Math.max(1, Math.round(base * TORRE_SOBRE_MURO.trabajo * 10) / 10) : base;
}
// Nivel de un muro o una puerta (1 a 4): el que tiene guardado; los demás edificios van con la edad de su dueño.
export const nivelDe = (estado, e) => e.nivel ?? (e.bando ? estado.jugadores[e.bando].edad : 1);
// Alcance y daño del disparo de las atalayas de ese bando: en tiempo real, los de su edad; por turnos, los de siempre.
export function datosAtalaya(estado, bando) {
  const base = estado.vivo ? ATALAYA_POR_EDAD[Math.min(edadDe(estado, bando), ATALAYA_POR_EDAD.length) - 1] : ATALAYA_DISPARO;
  const extra = bonoDe(estado, bando, 'danoAtalaya'); // Flechas de fuego
  return extra ? { ...base, dano: base.dano + extra } : base;
}
// v 13-23: disparo del edificio principal (null si no tiene Guardia): alcance fijo y el daño de la fila de la edad anterior de las atalayas (mín. la 1.ª), más lo que den Guardia y Baluarte.
export function datosPrincipal(estado, bando) {
  if (!bonoDe(estado, bando, 'guardiaPrincipal')) return null; // sin la mejora Guardia no dispara
  const fila = ATALAYA_POR_EDAD[Math.max(0, Math.min(edadDe(estado, bando), ATALAYA_POR_EDAD.length) - 2)];
  return { alcance: DEFENSA_PRINCIPAL.alcance + bonoDe(estado, bando, 'alcancePrincipal'), dano: fila.dano + bonoDe(estado, bando, 'danoPrincipal'), tiros: 1 + bonoDe(estado, bando, 'tirosPrincipal') };
}
// v 13-23: un aldeano que ha sido mandado a pelear (`lucha`) cuenta como combatiente mientras dure.
export const combatiente = (u) => !!u && (!UNIDADES[u.tipo].esAldeano || !!u.lucha);
// Fase 15: lo que cuesta subir DESDE la edad `edad` (null si es la última), y la tasa del mercado de un bando (con Trueque justo).
export const avanceDe = (edad) => AVANCES_EDAD[edad - 1] ?? null;
// Fase 25: lo que cuesta de verdad una mejora o subir de edad para ese bando (con el descuento de Quetzalcóatl).
export const costeDeMejora = (estado, bando, id) => rebajar(MEJORAS[id].coste, bonoDe(estado, bando, 'descuento'));
export const costeDeAvance = (estado, bando, edad = estado.jugadores[bando].edad) => rebajar(avanceDe(edad).coste, bonoDe(estado, bando, 'descuento'));
export const tasaMercado = (estado, bando) => MERCADO.tasa + bonoDe(estado, bando, 'trueque');
export const recibeDelMercado = (estado, bando) => Math.floor(MERCADO.lote * tasaMercado(estado, bando) + 1e-9);
// ¿Acepta este tipo de edificio ese recurso como entrega? (solo tiempo real; ver ENTREGA en datos.js)
// `fuente`: de dónde viene lo entregado ('milpa', 'corral', 'venado'…); la casa de molienda solo acepta la de los campos.
export const aceptaEntrega = (tipo, recurso, fuente = null) => (recurso === 'favor' ? ENTREGA_FAVOR.includes(tipo) : !!ENTREGA[tipo]?.includes(recurso)) && (!ENTREGA_SOLO_FUENTE[tipo] || ENTREGA_SOLO_FUENTE[tipo] === fuente);
// Fase 16 (tiempo real): ¿qué obrero trabaja este campo o corral? Uno asignado (`campo`), esté trabajando o de viaje con la carga. null si ninguno.
export const obreroDeCampo = (estado, e) => estado.unidades.find((u) => u.campo === e.id && u.bando === e.bando) ?? null; // también mientras va a entregar lo cosechado
// Tope de comida que guarda un corral terminado (tiempo real).
export const topeDeCorral = (estado, e) => Math.round(comidaDeCorral(estado, e) * CORRAL_TRABAJO.topeTurnos);

// Pone un código de terreno en una casilla (el bosque talado y la cantera vaciada pasan a llano).
export function ponerTerreno(estado, f, c, codigo) {
  const fila = estado.mapa[f];
  estado.mapa[f] = fila.slice(0, c) + codigo + fila.slice(c + 1);
}

// ---------------------------------------------------------------
// Visibilidad: el bosque esconde. Una unidad dentro de un bosque no la ve el rival desde más de 1 casilla (2 si quien mira está en una atalaya).
// ---------------------------------------------------------------

// ¿Ve `bando` a esta unidad? Las propias siempre; las rivales, salvo que estén en un bosque y ninguna unidad o edificio de `bando` esté pegado.
// Fase 28: sigilo. ¿Puede ver `bando` a esta unidad? Las que no tienen sigilo, siempre (aquí). Con sigilo (el ninja): las propias, o si está descubierta (acaba de atacar: `descubierto` pulsos
// que quedan), o si `bando` tiene una unidad o un edificio a SIGILO.radio casillas o menos. Función pura: no cambia nada.
export function ninjaVisiblePara(estado, u, bando) {
  if (!UNIDADES[u.tipo]?.sigilo || u.bando === bando) return true;
  if ((u.descubierto ?? 0) > 0) return true;
  const radio = Math.max(1, (UNIDADES[u.tipo].sigiloRadio ?? SIGILO.radio) - bonoDe(estado, u.bando, 'sigiloMenos')); // algunas unidades se esconden mejor (kitsune) y algunos cultos mejoran el sigilo (Onmyōdō)
  const cerca = (o) => Math.abs(o.fila - u.fila) + Math.abs(o.columna - u.columna) <= radio;
  return estado.unidades.some((o) => o.bando === bando && cerca(o)) || estado.edificios.some((e) => e.bando === bando && cerca(e));
}
export function esVisiblePara(estado, u, bando, sinNiebla = false) {
  if (u.bando === bando) return true;
  if (!ninjaVisiblePara(estado, u, bando)) return false; // oculto: ni aunque su casilla esté a la vista
  if (!sinNiebla && estado.niebla && !casillaVista(estado, bando, u.fila, u.columna)) return false; // fuera del alcance de la vista de `bando`: no se ve
  if (terrenoEn(estado, u.fila, u.columna) !== 'B') return true;
  const cerca = (o, extra) => distancia(o, u) <= BOSQUE.vision + extra;
  if (estado.unidades.some((o) => o.bando === bando && cerca(o, esAtalaya(edificioEn(estado, o.fila, o.columna)) ? BOSQUE.atalayaExtra : 0))) return true;
  return estado.edificios.some((e) => e.bando === bando && cerca(e, 0));
}
// ¿Está esta unidad escondida de su rival? (lo que se le enseña al jugador con «Escondida»)
// ---------------------------------------------------------------
// Niebla de guerra: lo que ve cada bando ahora, lo que ya ha explorado y lo que recuerda del rival
// ---------------------------------------------------------------

// Sitios del mapa (fase 9): el que hay en una casilla, los que tiene un bando y su vista (el Mirador ve un radio grande alrededor).
export const sitioEn = (estado, f, c) => (estado.sitios ?? []).find((x) => x.fila === f && x.columna === c) ?? null;
export const sitiosDe = (estado, bando, tipo) => (estado.sitios ?? []).filter((x) => x.dueno === bando && (!tipo || x.tipo === tipo));
// Radio de vista de una cosa propia (la atalaya terminada ve más lejos: sirve para avisar).
const radioDe = (estado, o, esEdificio) => (esEdificio ? (o.tipo === 'atalaya' && o.terminado ? VISION.atalaya + bonoDe(estado, o.bando, 'vistaAtalaya') : VISION.edificio) : VISION.unidad) + bonoDe(estado, o.bando, 'vistaTodo'); // fase 25: Tezcatlipoca

// ¿Cae esta casilla dentro de la vista actual de `bando`? Sin niebla, todo se ve.
export function casillaVista(estado, bando, f, c) {
  if (!estado.niebla) return true;
  for (const u of estado.unidades) if (u.bando === bando && Math.abs(u.fila - f) + Math.abs(u.columna - c) <= (UNIDADES[u.tipo]?.vision ?? VISION.unidad)) return true;
  for (const e of estado.edificios) if (e.bando === bando && Math.abs(e.fila - f) + Math.abs(e.columna - c) <= radioDe(estado, e, true)) return true;
  for (const x of sitiosDe(estado, bando, 'mirador')) if (Math.abs(x.fila - f) + Math.abs(x.columna - c) <= SITIOS.mirador.radio) return true;
  return false;
}
export const casillaExplorada = (estado, bando, f, c) => !estado.niebla || estado.jugadores[bando].explorado[f][c] === 1;

// Un edificio rival: ¿lo ve `bando` ahora mismo?
export const edificioVisiblePara = (estado, e, bando) => e.bando === bando || casillaVista(estado, bando, e.fila, e.columna);
// Edificios rivales que `bando` conoce: los que ve ahora (con sus datos reales) y los que recuerda de cuando los vio (con lo último que vio).
export function edificiosRivalesConocidos(estado, bando) {
  if (!estado.niebla) return estado.edificios.filter((e) => e.bando !== bando);
  const vistos = estado.edificios.filter((e) => e.bando !== bando && casillaVista(estado, bando, e.fila, e.columna));
  const ids = new Set(vistos.map((e) => e.id));
  return [...vistos, ...estado.jugadores[bando].recuerdos.filter((r) => !ids.has(r.id))];
}
// El edificio principal rival tal como lo conoce `bando`; si aún no lo ha visto, el sitio donde estaría por simetría del mapa
// (la máquina sabe que el rival está al otro lado, no lo que tiene) con { supuesto: true }.
export function rivalConocido(estado, bando) {
  const mio = estado.edificios.find((e) => e.bando === bando && e.tipo === 'principal');
  // Fase 19: el rival puede tener dos principales: la máquina va a por el que conoce más cercano al suyo.
  const reales = edificiosRivalesConocidos(estado, bando).filter((e) => e.tipo === 'principal');
  if (reales.length) return mio ? reales.sort((a, b) => (Math.abs(a.fila - mio.fila) + Math.abs(a.columna - mio.columna)) - (Math.abs(b.fila - mio.fila) + Math.abs(b.columna - mio.columna)))[0] : reales[0];
  if (!mio) return null;
  if (estado.distMinBases) { // fase 19 (mapa cuadrado): no se sabe dónde está el rival; solo que queda a `distMinBases` casillas o más de la base propia. Se explora lo más cercano que sigue en la niebla a esa distancia.
    const j = estado.jugadores[bando];
    let mejor = null, d = Infinity;
    for (let f = 2; f < FILAS; f += 3) for (let c = 2; c < COLUMNAS; c += 3) {
      if ((estado.niebla && j.explorado[f]?.[c]) || estado.mapa[f][c] === 'A' || estado.mapa[f][c] === 'R') continue;
      const x = Math.abs(f - mio.fila) + Math.abs(c - mio.columna);
      if (x >= estado.distMinBases && x < d) { d = x; mejor = [f, c]; }
    }
    if (!mejor) for (let f = 2; f < FILAS; f += 3) for (let c = 2; c < COLUMNAS; c += 3) { // todo lo lejano está visto: queda una segunda base levantada después; lo más cercano sin explorar
      if ((estado.niebla && j.explorado[f]?.[c]) || estado.mapa[f][c] === 'A' || estado.mapa[f][c] === 'R') continue;
      const x = Math.abs(f - mio.fila) + Math.abs(c - mio.columna);
      if (x < d) { d = x; mejor = [f, c]; }
    }
    mejor ??= [Math.floor(FILAS / 2), Math.floor(COLUMNAS / 2)];
    return { id: null, tipo: 'principal', bando: otroBando(bando), fila: mejor[0], columna: mejor[1], pv: 1, pvMax: 1, supuesto: true };
  }
  return { id: null, tipo: 'principal', bando: otroBando(bando), fila: FILAS - 1 - mio.fila, columna: mio.columna, pv: 1, pvMax: 1, supuesto: true };
}

// Pone al día lo explorado y lo recordado de `bando`, y apunta lo nuevo que ve del rival (avisos para la pantalla y turno de la primera vista).
export function actualizarVision(estado, bando) {
  if (!estado.niebla) return;
  const j = estado.jugadores[bando];
  const marcar = (o, r) => {
    for (let f = Math.max(0, o.fila - r); f <= Math.min(FILAS - 1, o.fila + r); f += 1) {
      const resto = r - Math.abs(o.fila - f);
      for (let c = Math.max(0, o.columna - resto); c <= Math.min(COLUMNAS - 1, o.columna + resto); c += 1) j.explorado[f][c] = 1;
    }
  };
  for (const u of estado.unidades) if (u.bando === bando) marcar(u, UNIDADES[u.tipo]?.vision ?? VISION.unidad);
  for (const e of estado.edificios) if (e.bando === bando) marcar(e, radioDe(estado, e, true));
  for (const x of sitiosDe(estado, bando, 'mirador')) marcar(x, SITIOS.mirador.radio);
  // Edificios rivales: los que se ven se recuerdan; los recordados cuya casilla se ve y ya no están, se olvidan.
  const rival = otroBando(bando);
  for (const e of estado.edificios) {
    if (e.bando !== rival || !casillaVista(estado, bando, e.fila, e.columna)) continue;
    const dato = { id: e.id, tipo: e.tipo, bando: e.bando, fila: e.fila, columna: e.columna, terminado: e.terminado, progreso: e.progreso, pv: e.pv, pvMax: e.pvMax, edad: estado.jugadores[rival].edad, recuerdo: true };
    const i = j.recuerdos.findIndex((r) => r.id === e.id);
    if (i < 0) { j.recuerdos.push(dato); j.avisos.push({ clase: 'edificio', id: e.id, tipo: e.tipo, fila: e.fila, columna: e.columna }); } else j.recuerdos[i] = dato;
  }
  j.recuerdos = j.recuerdos.filter((r) => !casillaVista(estado, bando, r.fila, r.columna) || estado.edificios.some((e) => e.id === r.id));
  // Unidades rivales a la vista: las nuevas generan un aviso.
  const ahora = estado.unidades.filter((u) => u.bando === rival && esVisiblePara(estado, u, bando));
  for (const u of ahora) if (!j.vistos.includes(u.id)) j.avisos.push({ clase: 'unidad', id: u.id, tipo: u.tipo, fila: u.fila, columna: u.columna });
  j.vistos = ahora.map((u) => u.id);
  if (j.avisos.length > 12) j.avisos = j.avisos.slice(-12);
  if (estado.primeraVista[bando] === null && (ahora.length || j.recuerdos.length)) estado.primeraVista[bando] = estado.turno;
}

export const estaEscondida = (estado, u) => !esVisiblePara(estado, u, otroBando(u.bando), true); // «escondida» solo habla del bosque, no de la niebla
// Unidades del rival de `bando` que `bando` puede ver ahora.
export const rivalesVisibles = (estado, bando) => estado.unidades.filter((u) => u.bando !== bando && esVisiblePara(estado, u, bando));

// ---------------------------------------------------------------
// Movimiento a pie: casillas a las que llega una unidad y por qué camino
// ---------------------------------------------------------------

// Búsqueda del camino más barato con tope de movimiento (fase 14: tablas por casilla). Se puede pasar por casillas de aliados, pero no acabar en ellas ni cruzar enemigos.
// Devuelve { coste: Map('f,c' → coste), previo: Map('f,c' → 'f,c') } con solo las casillas donde puede ACABAR (previo incluye también las de paso).
// Coste de entrar en una casilla ocupada por el edificio `e` (o libre si es null): null si no se puede. Las atalayas propias terminadas se pueden pisar; el resto de edificios cierra el paso.
function costeDeEntrar(estado, u, f, c, e) {
  if (e) {
    if (e.bando !== u.bando || !e.terminado) return null;
    if (e.tipo === 'puerta') return 1; // fase 16: la puerta propia es el paso; los muros propios (y las torres puestas sobre un muro) cierran el paso también a su dueño
    if (e.tipo === 'empalizada' || e.sobreMuro) return null;
    return esAtalaya(e) ? BONO_ATALAYA.coste : null;
  }
  return MOVIMIENTO.pie[terrenoEn(estado, f, c)];
}
let CLAVES, VECINOS;
function armarTablas() { // se rehacen cuando cambia el tamaño del mapa (partida cuadrada nueva o partida vertical antigua)
  CLAVES = Array.from({ length: FILAS * COLUMNAS }, (_, i) => `${Math.floor(i / COLUMNAS)},${i % COLUMNAS}`);
  VECINOS = Array.from({ length: FILAS * COLUMNAS }, (_, i) => {
    const f = Math.floor(i / COLUMNAS), c = i % COLUMNAS, l = [];
    if (f > 0) l.push(i - COLUMNAS);
    if (f < FILAS - 1) l.push(i + COLUMNAS);
    if (c > 0) l.push(i - 1);
    if (c < COLUMNAS - 1) l.push(i + 1);
    return l;
  });
}
armarTablas(); alCambiarMapa(armarTablas);
export function alcanzables(estado, u, tope = movDe(estado, u), parar = null) { // `parar`: lista de [f, c]; la búsqueda se corta cuando la más barata ya no puede mejorar (solo para pasoHaciaMetas)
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
  const sirveDeMeta = (j) => j === inicio || (!uni.has(j) && !(edi.has(j) && !esAtalaya(edi.get(j))));
  for (let g = 0; g < cubos.length && g <= tope; g += 1) {
    for (const i of cubos[g] ?? []) {
      if (g > cs[i]) continue;
      for (const j of VECINOS[i]) {
        const nf = (j / COLUMNAS) | 0, nc = j - nf * COLUMNAS;
        const paso = costeDeEntrar(estado, u, nf, nc, edi.get(j));
        if (paso === null || paso === undefined) continue;
        const otra = uni.get(j);
        if (otra && otra.bando !== u.bando) continue;
        const total = g + paso;
        if (total > tope) continue;
        if (cs[j] < 0 || total < cs[j]) { if (cs[j] < 0) orden.push(j); cs[j] = total; pr[j] = i; (cubos[total] ??= []).push(j); }
      }
    }
    if (idxParar && idxParar.some((j) => cs[j] >= 0 && cs[j] <= g + 1 && sirveDeMeta(j))) break; // todas las casillas a coste <= g + 1 ya son definitivas
  }
  // Fase 20 (lag): en vez de rellenar dos Map con claves de texto para cada casilla alcanzada (miles por llamada), se devuelven tablas con la misma interfaz de lectura
  // (get, has, size, iterar) que leen directamente de los vectores numéricos. Mismos valores, mucho menos trabajo.
  const inc = new Uint8Array(N);
  for (const j of orden) {
    if (j !== inicio) {
      if (uni.has(j)) continue;
      const e = edi.get(j);
      if (e && !esAtalaya(e)) continue;
    }
    inc[j] = 1;
  }
  return { coste: new TablaCostes(cs, inc, orden, false, CLAVES), previo: new TablaCostes(pr, null, orden, true, CLAVES) };
}
const idxDeClave = (k) => { if (typeof k !== 'string') return -1; const i = k.indexOf(','); if (i < 0) return -1; const f = +k.slice(0, i), c = +k.slice(i + 1); return Number.isInteger(f) && Number.isInteger(c) && f >= 0 && c >= 0 && f < FILAS && c < COLUMNAS ? f * COLUMNAS + c : -1; };
// Tabla de solo lectura con la forma de un Map('f,c' → valor): `coste` (casillas donde se puede acabar) o `previo` (casilla anterior del camino, como clave de texto).
export class TablaCostes {
  constructor(v, inc, orden, esPrevio, claves) { this.CL = claves; this.v = v; this.inc = inc; this.orden = orden; this.esPrevio = esPrevio; }
  _ok(j) { return j >= 0 && (this.esPrevio ? this.v[j] >= 0 : this.inc[j] === 1); }
  has(k) { return this._ok(idxDeClave(k)); }
  get(k) { const j = idxDeClave(k); if (!this._ok(j)) return undefined; return this.esPrevio ? this.CL[this.v[j]] : this.v[j]; }
  get size() { let n = 0; for (const j of this.orden) if (this._ok(j)) n += 1; return n; }
  *entries() { for (const j of this.orden) if (this._ok(j)) yield [this.CL[j], this.esPrevio ? this.CL[this.v[j]] : this.v[j]]; }
  [Symbol.iterator]() { return this.entries(); }
  *celdas() { for (const j of this.orden) if (this._ok(j)) yield [(j / COLUMNAS) | 0, j % COLUMNAS, this.v[j]]; } // [fila, columna, coste] sin pasar por texto
  *keys() { for (const j of this.orden) if (this._ok(j)) yield this.CL[j]; }
  *values() { for (const [, x] of this.entries()) yield x; }
  forEach(fn) { for (const [k, x] of this.entries()) fn(x, k, this); }
}

// Hacia dónde dar el paso de este turno para acercarse a la meta más cercana (lista de [f, c]): la última casilla libre del camino que llega
// con el movimiento de la unidad. null si no hay camino o no se puede avanzar nada.
export function pasoHaciaMetas(estado, u, metas) {
  const { coste, previo } = alcanzables(estado, u, 60, metas);
  let mejor = null;
  for (const [f, c] of metas) {
    const k = `${f},${c}`;
    if (!coste.has(k)) continue;
    if (!mejor || coste.get(k) < mejor.g) mejor = { g: coste.get(k), k };
  }
  if (!mejor) return null;
  const ruta = [];
  for (let k = mejor.k; k; k = previo.get(k)) ruta.unshift(k);
  const mov = movDe(estado, u);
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

// Turnos de marcha que necesita un soldado normal de `bando` para llegar, por el camino real, hasta pegarse al edificio principal rival.
// Sirve para garantizar que las dos ciudades quedan lejos (DISTANCIA_MIN_TURNOS). Devuelve Infinity si no hay camino.
export function turnosDeMarcha(estado, bando) {
  const mio = estado.edificios.find((e) => e.bando === bando && e.tipo === 'principal');
  const rival = estado.edificios.find((e) => e.bando !== bando && e.tipo === 'principal');
  if (!mio || !rival) return Infinity;
  const salida = { tipo: 'guerrero', bando, fila: mio.fila + (rival.fila > mio.fila ? 1 : -1), columna: mio.columna };
  const { coste } = alcanzables({ ...estado, unidades: [] , edificios: estado.edificios }, salida, 400);
  let mejor = Infinity;
  for (const [k, v] of coste) { const [f, c] = k.split(',').map(Number); if (Math.abs(f - rival.fila) + Math.abs(c - rival.columna) === 1) mejor = Math.min(mejor, v); }
  return mejor === Infinity ? Infinity : Math.ceil(mejor / statsDe(salida).mov);
}

// Camino casilla a casilla (de la salida al destino, sin contar la salida) para animar un movimiento.
export function caminoHasta(estado, u, f, c) {
  const { coste, previo } = alcanzables(estado, u);
  const clave = (a, b) => `${a},${b}`;
  if (!coste.has(clave(f, c))) return null;
  const ruta = [];
  let k = clave(f, c);
  while (k && k !== clave(u.fila, u.columna)) { ruta.unshift(k.split(',').map(Number)); k = previo.get(k); }
  return ruta;
}

// Casilla libre más cercana a un edificio (para que salga la tropa recién reclutada): llano o bosque sin nadie ni nada encima.
export function casillaLibreCerca(estado, edificio) {
  const rival = principal(estado, otroBando(edificio.bando ?? BANDOS[0]));
  const mejor = [];
  for (let d = 1; d <= 3; d += 1) {
    for (let f = edificio.fila - d; f <= edificio.fila + d; f += 1) {
      for (let c = edificio.columna - d; c <= edificio.columna + d; c += 1) {
        if (!enMapa(f, c) || Math.abs(f - edificio.fila) + Math.abs(c - edificio.columna) !== d) continue;
        if (MOVIMIENTO.pie[terrenoEn(estado, f, c)] === null || unidadEn(estado, f, c) || edificioEn(estado, f, c)) continue;
        mejor.push({ f, c, d, ref: rival ? Math.abs(f - rival.fila) + Math.abs(c - rival.columna) : 0 });
      }
    }
    if (mejor.length) break;
  }
  mejor.sort((a, b) => a.d - b.d || a.ref - b.ref || a.f - b.f || a.c - b.c);
  return mejor.length ? [mejor[0].f, mejor[0].c] : null;
}

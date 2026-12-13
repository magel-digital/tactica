// Combate de la prueba de ciudad mexica: puente entre el estado de la ciudad y las funciones de combate del juego de batalla (src/reglas/).
// Para quién: acciones.js, la máquina y la pantalla (previsión). Módulo: Conquista · ciudad mexica (reglas puras, sin pantalla).
// No se calcula ningún daño aquí: se arma una «partida de batalla» temporal con las mismas unidades y se llama a la interfaz pública
// de src/reglas/ (preverCombate, calcularGolpe, distanciasDeAtaque, alcanceValido). Sin reglamento de campaña: mismo daño siempre.
// Como los bandos se llaman «turquesa» y «granate», no se aplican ni el ímpetu mexica ni la formación romana: las dos ciudades pelean igual.
// Los aldeanos y los edificios no contraatacan: su golpe se calcula con calcularGolpe y se aplica a mano.
// Fase 9: los números de cada unidad llevan puestas las mejoras de su bando (`statsEfectivos`) y los tiradores tienen un alcance mínimo propio (`alcanceMin`).
// Fase 7: con niebla, un edificio rival solo es objetivo válido si se ve.

import { preverCombate, calcularGolpe, distanciasDeAtaque, alcanceValido } from '../../reglas/index.js';
import { BONO_ATALAYA, AUMENTO_MAZA_A_OBRAS, EDIFICIOS, UNIDADES, BANDOS } from './datos.js';
import {
  statsEfectivos, armaDe, esAldeano, edificioEn, esAtalaya, edadDe, unidadPorId, edificioPorId, esDistancia, esVisiblePara, edificioVisiblePara,
} from './estado.js';

// ---------------------------------------------------------------
// La partida de batalla temporal
// ---------------------------------------------------------------

// Unidad de la ciudad → unidad con la forma que espera el combate de batalla. Quien está en una atalaya gana defensa y alcance.
export function aUnidadDeBatalla(estado, u) {
  const st = statsEfectivos(estado, u);
  const arma = armaDe(u);
  const atalaya = esAtalaya(edificioEn(estado, u.fila, u.columna));
  return {
    id: u.id, tipo: UNIDADES[u.tipo].reglas, bando: u.bando, nombre: u.tipo, papel: '',
    arma: { categoria: arma.categoria, nombre: arma.nombre, facultad: arma.facultad },
    seMueve: 'pie', rango: 1, pv: u.pv, pvMax: u.pvMax, fue: st.fue,
    def: st.def + (atalaya ? BONO_ATALAYA.defensa - 1 : 0), // la colina de la casilla de la atalaya ya da +1
    res: st.res, vel: st.vel, mov: st.mov,
    alcance: st.alcance + (atalaya && esDistancia(u) ? BONO_ATALAYA.alcance - 1 : 0), alcanceMinimo: st.alcanceMin,
    costeBosque: 2, fila: u.fila, columna: u.columna, casillasMovidas: u.casillasMovidas, gemeloUsado: false,
  };
}

// Un edificio como «defensor» de batalla: sin arma (no contraataca), sin bando (no cuenta ninguna formación) y con su defensa.
function aDefensorEdificio(estado, e) {
  const edad = e.bando ? edadDe(estado, e.bando) : 1;
  return {
    id: e.id, tipo: 'triario', bando: 'edificio', nombre: EDIFICIOS[e.tipo].etiqueta, papel: '',
    arma: { categoria: 'edificio', nombre: '', facultad: null }, seMueve: 'pie', rango: 1, pv: e.pv, pvMax: e.pvMax,
    fue: 0, def: EDIFICIOS[e.tipo].def[edad - 1], res: 0, vel: 0, mov: 0, alcance: 1, alcanceMinimo: 1, costeBosque: 2,
    fila: e.fila, columna: e.columna, casillasMovidas: 0, gemeloUsado: false,
  };
}

// La partida temporal: mismo mapa (las atalayas cuentan como colina), las unidades de los dos bandos y, si se pide, un edificio al que atacar.
export function partidaDeBatalla(estado, edificio = null) {
  const mapa = [...estado.mapa];
  for (const e of estado.edificios) {
    if (esAtalaya(e) && e.terminado) mapa[e.fila] = mapa[e.fila].slice(0, e.columna) + 'C' + mapa[e.fila].slice(e.columna + 1);
  }
  const unidades = estado.unidades.map((u) => aUnidadDeBatalla(estado, u));
  if (edificio) unidades.push(aDefensorEdificio(estado, edificio));
  return { version: 1, bandoJugador: BANDOS[0], bandoMaquina: BANDOS[1], bandoActivo: BANDOS[0], turno: 1, ganador: null, mapa, unidades };
}

// ---------------------------------------------------------------
// Quién puede atacar a quién y desde dónde
// ---------------------------------------------------------------

// Distancias (casillas) a las que puede atacar esta unidad desde su casilla actual.
export function distanciasDe(estado, u) {
  const pb = partidaDeBatalla(estado);
  return distanciasDeAtaque(pb, pb.unidades.find((x) => x.id === u.id));
}

// ¿Llega el atacante al objetivo desde donde está? objetivo: { clase: 'unidad' | 'edificio', id }.
export function enAlcance(estado, atacante, objetivo) {
  if ((esAldeano(atacante) && !atacante.lucha) || UNIDADES[atacante.tipo].noPelea) return false; // v 13-23: el obrero mandado a pelear (`lucha`) sí pega
  // Fase 20 (lag): antes se montaba la partida de batalla con TODAS las unidades para cada pareja (atacante, objetivo). El alcance solo mira el mapa y esas dos piezas.
  const ua = unidadPorId(estado, atacante.id);
  const a = ua ? aUnidadDeBatalla(estado, ua) : null;
  const d = defensorDeBatalla(estado, objetivo);
  return !!a && !!d && alcanceValido({ mapa: mapaDeBatalla(estado) }, a, d);
}

// El objetivo (unidad o edificio) con la forma de batalla; null si ya no existe.
export function defensorDeBatalla(estado, objetivo) {
  if (objetivo.clase === 'edificio') { const e = edificioPorId(estado, objetivo.id); return e ? aDefensorEdificio(estado, e) : null; }
  const u = unidadPorId(estado, objetivo.id);
  return u ? aUnidadDeBatalla(estado, u) : null;
}

// El mapa de la partida de batalla (las atalayas terminadas cuentan como colina). Se guarda mientras el mapa y las atalayas son los mismos.
const mapasDeBatalla = new WeakMap(), listasAtalayas = new WeakMap();
export function mapaDeBatalla(estado) {
  let l = listasAtalayas.get(estado.edificios);
  if (!l || l.n !== estado.edificios.length || l.cont !== estado.contador) { l = { n: estado.edificios.length, cont: estado.contador, todas: estado.edificios.filter((e) => esAtalaya(e)) }; listasAtalayas.set(estado.edificios, l); }
  const atalayas = l.todas.filter((e) => e.terminado);
  const clave = atalayas.map((e) => `${e.fila},${e.columna}`).join(';');
  const c = mapasDeBatalla.get(estado.mapa);
  if (c && c.clave === clave && estado.mapa.every((fila, i) => fila === c.filas[i])) return c.mapa; // las filas son textos: si alguna cambió, se rehace
  const mapa = [...estado.mapa];
  for (const e of atalayas) mapa[e.fila] = mapa[e.fila].slice(0, e.columna) + 'C' + mapa[e.fila].slice(e.columna + 1);
  mapasDeBatalla.set(estado.mapa, { clave, mapa, filas: [...estado.mapa] });
  return mapa;
}

// Los edificios del rival y las unidades rivales que el atacante VE son objetivo; una unidad escondida en el bosque, no (hasta que alguien se pegue a ella).
// Ojo: la visibilidad se mira con el atacante donde está; si se acerca para atacar, el que mueve ya la verá al llegar pegado (ver acciones.js).
export function esObjetivoValido(estado, atacante, objetivo) {
  if ((esAldeano(atacante) && !atacante.lucha) || UNIDADES[atacante.tipo].noPelea) return false; // v 13-23: el obrero mandado a pelear (`lucha`) sí pega
  if (objetivo.clase === 'edificio') {
    const e = edificioPorId(estado, objetivo.id);
    return !!e && !!e.bando && e.bando !== atacante.bando && edificioVisiblePara(estado, e, atacante.bando);
  }
  const u = unidadPorId(estado, objetivo.id);
  return !!u && u.bando !== atacante.bando && esVisiblePara(estado, u, atacante.bando);
}

// ---------------------------------------------------------------
// Previsión y resolución
// ---------------------------------------------------------------

// Calcula (sin cambiar nada) qué pasaría. Devuelve:
// { golpes: [{ quien, dano, motivos }], danoHecho, danoRecibido, pvObjetivoFinal, pvAtacanteFinal, derribaObjetivo, derribaAtacante, contraataca, motivos }
export function preverAtaque(estado, atacanteId, objetivo) {
  const atacante = unidadPorId(estado, atacanteId);
  const edificio = objetivo.clase === 'edificio' ? edificioPorId(estado, objetivo.id) : null;
  const pb = partidaDeBatalla(estado, edificio);
  const a = pb.unidades.find((x) => x.id === atacanteId);
  const d = pb.unidades.find((x) => x.id === objetivo.id);
  const objetivoU = edificio ? null : unidadPorId(estado, objetivo.id);
  // Edificios y aldeanos: un solo golpe, sin respuesta.
  if (edificio || esAldeano(objetivoU)) {
    const g = calcularGolpe(pb, a, d, { iniciador: true });
    let dano = g.dano;
    const motivos = [...g.motivos];
    if (edificio && a.arma.categoria === 'hacha') { dano *= AUMENTO_MAZA_A_OBRAS; motivos.push('Maza contra obras (doble de daño)'); }
    const romper = UNIDADES[atacante.tipo].contraDefensas; // fase 15: el guerrero águila rompe torres y murallas
    if (edificio && romper && ['atalaya', 'empalizada'].includes(edificio.tipo)) { dano = Math.round(dano * romper); motivos.push('Guerrero águila contra torres y murallas (más daño)'); }
    const pvAntes = edificio ? edificio.pv : objetivoU.pv;
    const pvFinal = Math.max(0, pvAntes - dano);
    return {
      golpes: [{ quien: 'atacante', dano, motivos }], danoHecho: pvAntes - pvFinal, danoRecibido: 0,
      pvObjetivoFinal: pvFinal, pvAtacanteFinal: atacante.pv, derribaObjetivo: pvFinal === 0, derribaAtacante: false, contraataca: false, motivos,
    };
  }
  const r = preverCombate(pb, atacanteId, objetivo.id);
  return {
    golpes: r.golpes.map((x) => ({ quien: x.quien, dano: x.dañoAplicado, motivos: x.motivos })),
    danoHecho: r.dañoAtacante, danoRecibido: r.dañoDefensor, pvObjetivoFinal: r.pvDefensorFinal, pvAtacanteFinal: r.pvAtacanteFinal,
    derribaObjetivo: r.derribaDefensor, derribaAtacante: r.derribaAtacante, contraataca: r.contraataco, motivos: r.golpes[0]?.motivos ?? [],
  };
}

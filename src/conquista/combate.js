// Combate de Conquista: puente entre el estado de Conquista y las funciones de combate del juego de batalla (src/reglas/).
// Para quién: acciones.js, la máquina y la pantalla (previsión). Módulo: Conquista (reglas puras, sin pantalla).
// No se calcula ningún daño aquí: se arma una «partida de batalla» temporal con las mismas unidades y se llama a la interfaz pública
// de src/reglas/ (preverCombate, calcularGolpe, distanciasDeAtaque, alcanceValido). Sin reglamento de campaña: sin probabilidades, mismo daño siempre.
// Los aldeanos y los edificios no contraatacan: su golpe se calcula con calcularGolpe y se aplica a mano.

import { preverCombate, calcularGolpe, distanciasDeAtaque, alcanceValido } from '../reglas/index.js';
import { BONO_TORRE, AUMENTO_HACHA_A_OBRAS, EDIFICIOS } from './datos.js';
import { statsDe, armaDe, tipoReglasDe, esAldeano, edificioEn, esTorre, edadDe, unidadPorId, edificioPorId } from './estado.js';

// ---------------------------------------------------------------
// La partida de batalla temporal
// ---------------------------------------------------------------

// Unidad de Conquista → unidad con la forma que espera el combate de batalla. Quien está en una torre gana defensa y alcance.
export function aUnidadDeBatalla(estado, u) {
  const st = statsDe(u);
  const arma = armaDe(u);
  const torre = esTorre(edificioEn(estado, u.fila, u.columna));
  const esDistancia = arma.categoria === 'distancia';
  return {
    id: u.id, tipo: tipoReglasDe(u), bando: u.bando, nombre: u.tipo, papel: '',
    arma: { categoria: arma.categoria, nombre: arma.nombre, facultad: arma.facultad },
    seMueve: 'pie', rango: 1, pv: u.pv, pvMax: u.pvMax, fue: st.fue,
    def: st.def + (torre ? BONO_TORRE.defensa - 1 : 0), // la colina de la casilla de la torre ya da +1
    res: st.res, vel: st.vel, mov: st.mov,
    alcance: st.alcance + (torre && esDistancia ? BONO_TORRE.alcance - 1 : 0), alcanceMinimo: st.alcance,
    costeBosque: 2, fila: u.fila, columna: u.columna, casillasMovidas: u.casillasMovidas, gemeloUsado: false,
  };
}

// Un edificio como «defensor» de batalla: sin arma (no contraataca), sin bando (no cuenta la formación romana) y con su defensa.
function aDefensorEdificio(estado, e) {
  const edad = e.bando ? edadDe(estado, e.bando) : 1;
  return {
    id: e.id, tipo: 'triario', bando: 'edificio', nombre: EDIFICIOS[e.tipo].nombre, papel: '',
    arma: { categoria: 'edificio', nombre: '', facultad: null }, seMueve: 'pie', rango: 1, pv: e.pv, pvMax: e.pvMax,
    fue: 0, def: EDIFICIOS[e.tipo].def[edad - 1], res: 0, vel: 0, mov: 0, alcance: 1, alcanceMinimo: 1, costeBosque: 2,
    fila: e.fila, columna: e.columna, casillasMovidas: 0, gemeloUsado: false,
  };
}

// La partida temporal: mismo mapa (las torres cuentan como colina), las unidades de los dos bandos y, si se pide, un edificio al que atacar.
export function partidaDeBatalla(estado, edificio = null) {
  const mapa = [...estado.mapa];
  for (const e of estado.edificios) {
    if (esTorre(e) && e.terminado) mapa[e.fila] = mapa[e.fila].slice(0, e.columna) + 'C' + mapa[e.fila].slice(e.columna + 1);
  }
  const unidades = estado.unidades.map((u) => aUnidadDeBatalla(estado, u));
  if (edificio) unidades.push(aDefensorEdificio(estado, edificio));
  return { version: 1, bandoJugador: 'romanos', bandoMaquina: 'mexicas', bandoActivo: 'romanos', turno: 1, ganador: null, mapa, unidades };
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
  if (esAldeano(atacante)) return false;
  const pb = partidaDeBatalla(estado, objetivo.clase === 'edificio' ? edificioPorId(estado, objetivo.id) : null);
  const a = pb.unidades.find((x) => x.id === atacante.id);
  const d = pb.unidades.find((x) => x.id === objetivo.id);
  return !!a && !!d && alcanceValido(pb, a, d);
}

// El Poblado y la Torre de vigía neutral no son objetivo de la torre vigía (no se destruye); el resto de edificios del rival, sí.
export function esObjetivoValido(estado, atacante, objetivo) {
  if (esAldeano(atacante)) return false;
  if (objetivo.clase === 'edificio') {
    const e = edificioPorId(estado, objetivo.id);
    return !!e && !!e.bando && e.bando !== atacante.bando;
  }
  const u = unidadPorId(estado, objetivo.id);
  return !!u && u.bando !== atacante.bando;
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
    if (edificio && a.arma.categoria === 'hacha') { dano *= AUMENTO_HACHA_A_OBRAS; motivos.push('Hacha contra obras (doble de daño)'); }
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

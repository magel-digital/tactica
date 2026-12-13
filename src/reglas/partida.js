// Motor de la partida: qué puede hacer cada unidad y aplicar una acción.
// Para quién: la pantalla (llama a accionesPosibles y aplicarAccion) y la máquina (ia.js).
// Módulo: núcleo (reglas). REGLAS.md apartados 1, 3, 6 y 7; REGLAS-2.md apartado 8 (Carga se
// borra al empezar el turno y al recibir Orden); REGLAS-3.md apartados 2 y 4 (armas que se gastan, inventario y objetos) y
// apartado 3 (reglamento campaña: experiencia, niveles, talentos y evolución con objeto; quien cae queda herido).
//
// Forma de una acción (objeto plano):
//   { tipo: 'mover',   unidadId, destino: [fila, columna] }
//   { tipo: 'atacar',  unidadId, objetivoId }
//   { tipo: 'capturar', unidadId, objetivoId }          (solo mexicas)
//   { tipo: 'orden',   unidadId, aliadoId }             (solo Centurión)
//   { tipo: 'curar',   unidadId, aliadoId }             (solo Sacerdote)
//   { tipo: 'usar',      unidadId, indice, objetivoId? }   (usa el objeto nº `indice` de la mochila; gasta la acción)
//   { tipo: 'equipar',   unidadId, indice }                (cambia el arma por el arma nº `indice` de la mochila; gratis, 1 vez por turno)
//   { tipo: 'intercambiar', unidadId, aliadoId, doy, recibo }   (doy / recibo: nº de mochila o null; gratis, 1 vez por turno)
//   { tipo: 'talento', unidadId, talento }              (solo campaña: elige el talento de nivel 10 pendiente; gratis)
//   { tipo: 'esperar', unidadId }
//   { tipo: 'terminarTurno' }
// aplicarAccion NO cambia el estado que recibe: devuelve { estado, sucesos } con un estado nuevo.
// Si la acción no vale, lanza un Error con el motivo y no hay cambio alguno.

import { CURACION, ARMAS, INVENTARIO, NIVELES } from './datos.js';
import {
  puedeEmpunar, proyeccionArma, huecosOcupados, hayHueco, armaDesgastada, usosMaximos, sinDesgaste, datosDeObjeto,
} from './equipo.js';
import {
  esCampana, ganarExperiencia, experienciaDe, experienciaDeFinDeBatalla, motivoNoEvoluciona, evolucionar, aplicarTalento,
} from './niveles.js';
import {
  clonarEstado, unidadPorId, unidadesDeBando, aliadosContiguos,
  exigirPartidaEnCurso, distancia,
} from './estado.js';
import { casillasAlcanzables } from './movimiento.js';
import { preverCombate, resolverCombate, alcanceValido } from './combate.js';
import { registrarAtaque, registrarCaptura } from './evolucion.js';

// ---------------------------------------------------------------
// Acciones posibles
// ---------------------------------------------------------------

// Lista de acciones que puede hacer ahora esta unidad. Vacía si no es su turno, si ya
// está agotada o si la partida terminó. Incluye 'esperar' siempre que pueda actuar.
export function accionesPosibles(estado, unidadId) {
  const u = unidadPorId(estado, unidadId);
  if (estado.ganador || u.bando !== estado.bandoActivo || u.actuado) return [];

  const acciones = [];

  // Moverse (una vez por turno, antes de la acción), a cualquier casilla alcanzable distinta.
  if (!u.movido) {
    for (const c of casillasAlcanzables(estado, unidadId)) {
      if (c.fila === u.fila && c.columna === u.columna) continue;
      acciones.push({ tipo: 'mover', unidadId, destino: [c.fila, c.columna] });
    }
  }

  // Atacar (y capturar, si es mexica) a los enemigos a su alcance desde donde está.
  for (const o of estado.unidades) {
    if (o.bando === u.bando || !alcanceValido(estado, u, o)) continue;
    acciones.push({ tipo: 'atacar', unidadId, objetivoId: o.id });
    if (u.bando === 'mexicas') {
      acciones.push({ tipo: 'capturar', unidadId, objetivoId: o.id });
    }
  }

  // Habilidades de apoyo.
  if (u.tipo === 'centurion') {
    // Orden: aliado contiguo ya agotado.
    for (const a of aliadosContiguos(estado, u)) {
      if (a.actuado) acciones.push({ tipo: 'orden', unidadId, aliadoId: a.id });
    }
  }
  if (u.tipo === 'sacerdote') {
    // Curar: aliado contiguo herido.
    for (const a of aliadosContiguos(estado, u)) {
      if (a.pv < a.pvMax) acciones.push({ tipo: 'curar', unidadId, aliadoId: a.id });
    }
  }

  acciones.push(...accionesDeEquipo(estado, u));

  acciones.push({ tipo: 'esperar', unidadId });
  return acciones;
}

// Acciones de equipo de una unidad que puede actuar: equipar otra arma, usar un objeto e intercambiar con un aliado contiguo.
function accionesDeEquipo(estado, u) {
  const lista = [];
  const mochila = u.equipo.mochila;
  // Cambiar de arma: gratis, una vez por turno, solo a un arma que su clase pueda empuñar.
  if (!u.equipado) {
    mochila.forEach((it, indice) => {
      if (it.tipo === 'arma' && puedeEmpunar(u, it.id)) lista.push({ tipo: 'equipar', unidadId: u.id, indice });
    });
  }
  // Usar un objeto: solo si sirve para algo ahora (no se ofrece curar a quien no está herido).
  const heridos = [u, ...aliadosContiguos(estado, u)].filter((a) => a.pv < a.pvMax);
  mochila.forEach((it, indice) => {
    if (it.tipo !== 'objeto') return;
    const efecto = datosDeObjeto(it.id).efecto;
    if (efecto === 'evolucion') { if (esCampana(estado) && motivoNoEvoluciona(estado, u, it.id) === null) lista.push({ tipo: 'usar', unidadId: u.id, indice }); }
    else if (efecto === 'curar') for (const a of heridos) lista.push({ tipo: 'usar', unidadId: u.id, indice, objetivoId: a.id });
    else if (efecto === 'curarse' && u.pv < u.pvMax) lista.push({ tipo: 'usar', unidadId: u.id, indice, objetivoId: u.id });
    else if (efecto === 'afilar' && armaDesgastada(u)) lista.push({ tipo: 'usar', unidadId: u.id, indice });
  });
  // Dar o cambiar un objeto con un aliado contiguo (gratis, una vez por turno).
  if (!u.intercambiado) {
    for (const a of aliadosContiguos(estado, u)) {
      for (const doy of [null, ...mochila.keys()]) {
        for (const recibo of [null, ...a.equipo.mochila.keys()]) {
          if (intercambioValido(u, a, doy, recibo)) lista.push({ tipo: 'intercambiar', unidadId: u.id, aliadoId: a.id, doy, recibo });
        }
      }
    }
  }
  return lista;
}

// ¿Cabe este intercambio en los huecos de los dos? (hace falta que se mueva algo y que nadie pase de 4 huecos).
function intercambioValido(u, a, doy, recibo) {
  if (doy === null && recibo === null) return false;
  const delta = (doy === null ? 0 : -1) + (recibo === null ? 0 : 1);
  return huecosOcupados(u) + delta <= INVENTARIO.huecos && huecosOcupados(a) - delta <= INVENTARIO.huecos;
}

// ---------------------------------------------------------------
// Aplicar una acción
// ---------------------------------------------------------------

// Aplica una acción y devuelve el estado nuevo y los sucesos (en orden) para animar.
export function aplicarAccion(estado, accion) {
  if (!accion || typeof accion !== 'object') {
    throw new Error('La acción debe ser un objeto con "tipo".');
  }
  if (accion.tipo === 'terminarTurno') return terminarTurno(estado);

  exigirPartidaEnCurso(estado);
  const s = clonarEstado(estado);   // trabajamos sobre una copia: si algo falla, el original queda intacto

  switch (accion.tipo) {
    case 'mover': return aplicarMover(s, accion);
    case 'esperar': return aplicarEsperar(s, accion);
    case 'atacar':
    case 'capturar': return aplicarAtaque(s, accion);
    case 'orden': return aplicarOrden(s, accion);
    case 'curar': return aplicarCurar(s, accion);
    case 'usar': return aplicarUsar(s, accion);
    case 'talento': return aplicarElegirTalento(s, accion);
    case 'equipar': return aplicarEquipar(s, accion);
    case 'intercambiar': return aplicarIntercambiar(s, accion);
    default:
      throw new Error(`Tipo de acción desconocido: "${accion.tipo}".`);
  }
}

// Comprueba que la unidad es del bando que juega y que aún no ha actuado.
function exigirPuedeActuar(s, u) {
  if (u.bando !== s.bandoActivo) {
    throw new Error(`No es el turno de ${u.nombre} (juegan los ${s.bandoActivo}).`);
  }
  if (u.actuado) {
    throw new Error(`${u.nombre} ya ha actuado este turno.`);
  }
}

// Mover: a una casilla alcanzable, una sola vez antes de la acción.
function aplicarMover(s, accion) {
  const u = unidadPorId(s, accion.unidadId);
  exigirPuedeActuar(s, u);
  if (u.movido) throw new Error(`${u.nombre} ya se ha movido este turno.`);
  const [fila, columna] = accion.destino || [];
  if (fila === u.fila && columna === u.columna) {
    throw new Error(`${u.nombre} ya está en esa casilla.`);
  }
  const destino = casillasAlcanzables(s, u.id).find((c) => c.fila === fila && c.columna === columna);
  if (!destino) throw new Error(`${u.nombre} no puede llegar a la casilla [${fila}, ${columna}].`);

  const desde = [u.fila, u.columna];
  // Carga (REGLAS-2 apartado 8): cuenta las casillas recorridas (Manhattan origen-destino).
  u.casillasMovidas = distancia({ fila: u.fila, columna: u.columna }, { fila, columna });
  u.fila = fila;
  u.columna = columna;
  u.movido = true;
  return { estado: s, sucesos: [{ tipo: 'movio', unidadId: u.id, desde, hasta: [fila, columna], coste: destino.coste }] };
}

// Esperar: la unidad queda agotada sin hacer nada más.
function aplicarEsperar(s, accion) {
  const u = unidadPorId(s, accion.unidadId);
  exigirPuedeActuar(s, u);
  u.actuado = true;
  return { estado: s, sucesos: [{ tipo: 'espero', unidadId: u.id }] };
}

// Atacar o capturar: el combate lo resuelve combate.js (la misma cuenta que la previsión).
function aplicarAtaque(s, accion) {
  const atacante = unidadPorId(s, accion.unidadId);
  exigirPuedeActuar(s, atacante);
  const capturar = accion.tipo === 'capturar';
  // preverCombate valida bandos, alcance y captura; si algo no vale, lanza error aquí.
  preverCombate(s, atacante.id, accion.objetivoId, { capturar });

  const informe = resolverCombate(s, atacante.id, accion.objetivoId, { capturar });
  const defensor = unidadPorId(s, accion.objetivoId);
  const sucesos = [];

  for (const g of informe.golpes) {
    if (g.quien === 'defensor' && g.tipo === 'contraataque') {
      sucesos.push({ tipo: 'contraataco', unidadId: defensor.id, objetivoId: atacante.id });
    }
    const golpeador = g.quien === 'atacante' ? atacante.id : defensor.id;
    const objetivo = g.quien === 'atacante' ? defensor.id : atacante.id;
    sucesos.push({
      tipo: 'golpeo',
      ...(esCampana(s) ? { resultado: g.resultado, acierto: g.acierto, critico: g.critico } : {}), // falla, acierta o crítico
      unidadId: golpeador,
      objetivoId: objetivo,
      tipoGolpe: g.tipo,
      dano: g.dano,
      dañoAplicado: g.dañoAplicado,
      pvObjetivo: g.pvObjetivoTras,
      usosArma: g.usosArma,           // usos que le quedan al arma de quien golpea (null = no se desgasta)
      melladaTras: g.melladaTras,     // este golpe deja su arma mellada
    });
    if (g.gemelo) {
      sucesos.push({ tipo: 'gemelo_inmortal', unidadId: objetivo, pv: g.pvObjetivoTras });
    }
  }

  // Quien ha caído sale de la batalla. El atacante solo pierde (contraataque) si el defensor le alcanza.
  const defensorCae = defensor.pv === 0;
  const atacanteCae = atacante.pv === 0;
  const capturado = informe.capturaDefensor;

  const campana = esCampana(s);
  if (defensorCae) {
    if (capturado) sucesos.push({ tipo: 'capturado', unidadId: defensor.id, porId: atacante.id });
    else sucesos.push({ tipo: 'cayo', unidadId: defensor.id, ...(campana ? { herido: true } : {}) });
    if (campana && !capturado) s.heridos.push(defensor.id); // en campaña caer es quedar herido (decisión 152); en escaramuza sale igual
    s.unidades = s.unidades.filter((x) => x.id !== defensor.id);
  }
  if (atacanteCae) {
    sucesos.push({ tipo: 'cayo', unidadId: atacante.id, ...(campana ? { herido: true } : {}) });
    if (campana) s.heridos.push(atacante.id);
    s.unidades = s.unidades.filter((x) => x.id !== atacante.id);
  } else {
    atacante.actuado = true;
    if (campana) {
      // Experiencia del atacante: atacar 10, más 30 si derriba o 40 si captura, ±5 por nivel de diferencia con el rival.
      const base = NIVELES.xpAtacar + (capturado ? NIVELES.xpCapturar : defensorCae ? NIVELES.xpDerribar : 0);
      sucesos.push(...ganarExperiencia(s, atacante, experienciaDe(base, atacante.nivel, defensor.nivel), capturado ? 'captura' : defensorCae ? 'derribo' : 'ataque'));
      if (capturado) sucesos.push(...tomarArmaDelCapturado(atacante, defensor));
    } else {
      // Puntos de evolución del atacante (veteranía en Roma, capturas en mexicas).
      if (atacante.bando === 'romanos') {
        sucesos.push(...registrarAtaque(s, atacante.id, defensorCae));
      }
      if (capturado) {
        sucesos.push(...tomarArmaDelCapturado(atacante, defensor));
        sucesos.push(...registrarCaptura(s, atacante.id));
      }
    }
  }

  sucesos.push(...comprobarFinPartida(s));
  return { estado: s, sucesos };
}

// Captura mexica (REGLAS-3 apartado 2.4): el capturador se queda con el arma que llevaba equipada el capturado, con los usos
// que le quedaran. Va a su mochila; si no tiene hueco, el arma se pierde (el suceso lo dice). La magia no se quita: los
// hechizos no son armas que se lleven. No se pueden robar las armas de la mochila del capturado (eso es «Robar», de otro bloque).
function tomarArmaDelCapturado(captor, capturado) {
  const arma = capturado.equipo?.arma;
  if (!arma || sinDesgaste(arma.id)) return [];
  const guardada = hayHueco(captor);
  if (guardada) captor.equipo.mochila.push({ tipo: 'arma', id: arma.id, calidad: arma.calidad, usos: arma.usos });
  return [{ tipo: 'arma_capturada', unidadId: captor.id, deId: capturado.id, armaId: arma.id, nombre: ARMAS[arma.id].nombre, usos: arma.usos, guardada }];
}

// Orden (Centurión): un aliado contiguo ya agotado puede moverse y actuar otra vez.
// Gasta la acción del Centurión.
function aplicarOrden(s, accion) {
  const u = unidadPorId(s, accion.unidadId);
  if (u.tipo !== 'centurion') throw new Error(`${u.nombre} no puede dar Orden.`);
  exigirPuedeActuar(s, u);
  const aliado = unidadPorId(s, accion.aliadoId);
  if (aliado.bando !== u.bando || !aliadosContiguos(s, u).some((x) => x.id === aliado.id)) {
    throw new Error(`${aliado.nombre} no es un aliado contiguo de ${u.nombre}.`);
  }
  if (!aliado.actuado) throw new Error(`${aliado.nombre} todavía no ha actuado: Orden solo sirve sobre un aliado agotado.`);

  aliado.movido = false;
  aliado.actuado = false;
  aliado.casillasMovidas = 0;   // recibe Orden: la Carga se borra (REGLAS-2 apartado 8)
  u.actuado = true;
  const sucesos = [{ tipo: 'orden', unidadId: u.id, aliadoId: aliado.id }];
  if (esCampana(s)) sucesos.push(...ganarExperiencia(s, u, experienciaDe(NIVELES.xpApoyar, u.nivel), 'apoyo'));
  return { estado: s, sucesos };
}

// Curar (Sacerdote): un aliado contiguo recupera 8 PV sin pasar de su máximo. Gasta su acción.
function aplicarCurar(s, accion) {
  const u = unidadPorId(s, accion.unidadId);
  if (u.tipo !== 'sacerdote') throw new Error(`${u.nombre} no puede curar.`);
  exigirPuedeActuar(s, u);
  const aliado = unidadPorId(s, accion.aliadoId);
  if (aliado.bando !== u.bando || !aliadosContiguos(s, u).some((x) => x.id === aliado.id)) {
    throw new Error(`${aliado.nombre} no es un aliado contiguo de ${u.nombre}.`);
  }
  if (aliado.pv >= aliado.pvMax) throw new Error(`${aliado.nombre} no está herido.`);

  const cantidad = Math.min(CURACION.sacerdote, aliado.pvMax - aliado.pv);
  aliado.pv += cantidad;
  u.actuado = true;
  const sucesos = [{ tipo: 'curo', unidadId: u.id, objetivoId: aliado.id, cantidad, pvObjetivo: aliado.pv }];
  if (esCampana(s)) sucesos.push(...ganarExperiencia(s, u, experienciaDe(NIVELES.xpApoyar, u.nivel), 'apoyo'));
  return { estado: s, sucesos };
}

// Un índice de mochila entero y dentro de la lista, o error con el motivo.
function itemDeMochila(u, indice) {
  const it = Number.isInteger(indice) ? u.equipo.mochila[indice] : undefined;
  if (!it) throw new Error(`${u.nombre} no tiene nada en el hueco ${indice}.`);
  return it;
}

// Usar un objeto (vendas, vino o pulque, piedra de afilar): es la acción del turno, así que agota a la unidad.
// Cada uso gasta uno de sus usos; sin usos, el objeto desaparece. Los objetos pasivos no se usan.
function aplicarUsar(s, accion) {
  const u = unidadPorId(s, accion.unidadId);
  exigirPuedeActuar(s, u);
  const it = itemDeMochila(u, accion.indice);
  if (it.tipo !== 'objeto') throw new Error(`${ARMAS[it.id].nombre} no es un objeto que se use (se equipa).`);
  const objeto = datosDeObjeto(it.id);
  if (objeto.efecto === 'pasivo') throw new Error(`${objeto.nombre} no se usa: vale mientras se lleva.`);
  const sucesos = [];
  if (objeto.efecto === 'evolucion') {
    // Objeto de evolución (campaña): hace falta el nivel y el rango que pide; se gasta y evoluciona a la unidad.
    const motivo = esCampana(s) ? motivoNoEvoluciona(s, u, it.id) : 'Los objetos de evolución solo valen con el reglamento de campaña.';
    if (motivo) throw new Error(`${u.nombre} no puede evolucionar con ${objeto.nombre}: ${motivo}`);
    sucesos.push({ tipo: 'uso_objeto_evolucion', unidadId: u.id, objeto: it.id, nombre: objeto.nombre });
    sucesos.push(...evolucionar(s, u));
  } else if (objeto.efecto === 'curar' || objeto.efecto === 'curarse') {
    const objetivo = unidadPorId(s, accion.objetivoId ?? u.id);
    const alLado = objetivo.id === u.id || aliadosContiguos(s, u).some((x) => x.id === objetivo.id);
    if (!alLado || objetivo.bando !== u.bando) throw new Error(`${objetivo.nombre} no es ${objetivo.id === u.id ? 'quien lo usa' : 'un aliado contiguo'}.`);
    if (objeto.efecto === 'curarse' && objetivo.id !== u.id) throw new Error(`${objeto.nombre} solo se usa sobre uno mismo.`);
    if (objetivo.pv >= objetivo.pvMax) throw new Error(`${objetivo.nombre} no está herido.`);
    const cantidad = Math.min(objeto.cura, objetivo.pvMax - objetivo.pv);
    objetivo.pv += cantidad;
    sucesos.push({ tipo: 'curo', unidadId: u.id, objetivoId: objetivo.id, cantidad, pvObjetivo: objetivo.pv, objeto: it.id });
  } else if (objeto.efecto === 'afilar') {
    if (!armaDesgastada(u)) throw new Error(`El arma de ${u.nombre} no está gastada.`);
    const arma = u.equipo.arma;
    const antes = arma.usos;
    arma.usos = Math.min(usosMaximos(arma.id, arma.calidad), arma.usos + objeto.usosDevueltos);
    sucesos.push({ tipo: 'afilo', unidadId: u.id, armaId: arma.id, usosAntes: antes, usos: arma.usos, objeto: it.id });
  }
  it.usos -= 1;
  if (it.usos <= 0) u.equipo.mochila.splice(accion.indice, 1);
  u.actuado = true;
  if (esCampana(s) && (objeto.efecto === 'curar' || objeto.efecto === 'curarse')) {
    sucesos.push(...ganarExperiencia(s, u, experienciaDe(NIVELES.xpApoyar, u.nivel), 'apoyo')); // curar con vendas es apoyar
  }
  return { estado: s, sucesos };
}

// Equipar (REGLAS-3 apartado 4): cambia el arma empuñada por otra de la mochila, que pasa a ocupar su hueco. Gratis, una vez
// por turno y solo antes de atacar (la unidad ya agotada no puede). Solo armas de una familia que su clase pueda empuñar.
function aplicarEquipar(s, accion) {
  const u = unidadPorId(s, accion.unidadId);
  exigirPuedeActuar(s, u);
  if (u.equipado) throw new Error(`${u.nombre} ya ha cambiado de arma este turno.`);
  const it = itemDeMochila(u, accion.indice);
  if (it.tipo !== 'arma') throw new Error(`${datosDeObjeto(it.id).nombre} no es un arma.`);
  if (!puedeEmpunar(u, it.id)) throw new Error(`${u.nombre} no puede empuñar ${ARMAS[it.id].nombre}.`);
  const vieja = { tipo: 'arma', ...u.equipo.arma };
  u.equipo.arma = { id: it.id, calidad: it.calidad, usos: it.usos };
  u.equipo.mochila[accion.indice] = vieja;
  u.arma = proyeccionArma(it.id);
  u.equipado = true;
  return { estado: s, sucesos: [{ tipo: 'equipo', unidadId: u.id, armaId: it.id, nombre: ARMAS[it.id].nombre, usos: it.usos }] };
}

// Intercambiar (REGLAS-3 apartado 4): dar un objeto o arma de la mochila a un aliado contiguo, recibir uno suyo, o las dos
// cosas a la vez (cambiar). Gratis, una vez por turno. Ninguno de los dos puede pasar de 4 huecos.
function aplicarIntercambiar(s, accion) {
  const u = unidadPorId(s, accion.unidadId);
  exigirPuedeActuar(s, u);
  if (u.intercambiado) throw new Error(`${u.nombre} ya ha dado o cambiado algo este turno.`);
  const a = unidadPorId(s, accion.aliadoId);
  if (a.bando !== u.bando || !aliadosContiguos(s, u).some((x) => x.id === a.id)) {
    throw new Error(`${a.nombre} no es un aliado contiguo de ${u.nombre}.`);
  }
  const { doy, recibo } = accion;
  const mio = doy === null || doy === undefined ? null : itemDeMochila(u, doy);
  const suyo = recibo === null || recibo === undefined ? null : itemDeMochila(a, recibo);
  if (!mio && !suyo) throw new Error('No hay nada que dar ni que recibir.');
  if (!intercambioValido(u, a, mio ? doy : null, suyo ? recibo : null)) throw new Error('No caben todos los objetos: cada unidad lleva como mucho 4 huecos.');
  // Se sacan los dos de sus mochilas (el mayor índice primero) y se meten en la del otro.
  const quitar = (unidad, indice) => unidad.equipo.mochila.splice(indice, 1)[0];
  if (mio) quitar(u, doy);
  if (suyo) quitar(a, recibo);
  if (mio) a.equipo.mochila.push(mio);
  if (suyo) u.equipo.mochila.push(suyo);
  u.intercambiado = true;
  const nombre = (it) => (it ? (it.tipo === 'arma' ? ARMAS[it.id].nombre : datosDeObjeto(it.id).nombre) : null);
  return { estado: s, sucesos: [{ tipo: 'intercambio', unidadId: u.id, aliadoId: a.id, doy: nombre(mio), recibo: nombre(suyo) }] };
}

// Elegir el talento de nivel 10 que quedó pendiente (solo campaña; gratis, no gasta la acción ni exige ser el turno de la unidad).
function aplicarElegirTalento(s, accion) {
  if (!esCampana(s)) throw new Error('Los talentos solo existen con el reglamento de campaña.');
  const u = unidadPorId(s, accion.unidadId);
  if (!u.talentoPendiente) throw new Error(`${u.nombre} no tiene ningún talento por elegir.`);
  const t = aplicarTalento(u, accion.talento);
  return { estado: s, sucesos: [{ tipo: 'talento', unidadId: u.id, talento: t.id, nombre: t.nombre, automatico: false }] };
}

// Si un bando se queda sin unidades, gana el otro. En campaña, quien vence con unidades en pie gana la experiencia de acabar la batalla.
function comprobarFinPartida(s) {
  for (const bando of ['romanos', 'mexicas']) {
    if (unidadesDeBando(s, bando).length === 0) {
      s.ganador = bando === 'romanos' ? 'mexicas' : 'romanos';
      const sucesos = [{ tipo: 'fin_partida', ganador: s.ganador }];
      if (esCampana(s)) sucesos.unshift(...experienciaDeFinDeBatalla(s, s.ganador));
      return sucesos;
    }
  }
  return [];
}

// ---------------------------------------------------------------
// Fin de turno
// ---------------------------------------------------------------

// Termina el turno del bando activo. Pasa el turno al otro bando y le devuelve sus unidades
// (quita 'movido' y 'actuado'). Se puede terminar en cualquier momento.
export function terminarTurno(estado) {
  exigirPartidaEnCurso(estado);
  const s = clonarEstado(estado);
  const termina = s.bandoActivo;
  s.bandoActivo = termina === 'romanos' ? 'mexicas' : 'romanos';
  s.turno += 1;
  for (const u of s.unidades) {
    if (u.bando === s.bandoActivo) {
      u.movido = false;
      u.actuado = false;
      u.casillasMovidas = 0;   // al empezar su turno se borra la Carga (REGLAS-2 apartado 8)
      u.equipado = false;      // vuelve a poder cambiar de arma y dar o cambiar un objeto (una vez por turno)
      u.intercambiado = false;
    }
  }
  return {
    estado: s,
    sucesos: [{ tipo: 'fin_turno', bandoTermina: termina, bandoActivo: s.bandoActivo, turno: s.turno }],
  };
}

// El «Siguiente objetivo» de la ciudad mexica: una frase corta que dice qué conviene hacer ahora y avanza sola según lo que ya tienes.
// Para quién: la pantalla (una línea pequeña y ocultable) y las pruebas. Módulo: Conquista · ciudad mexica (reglas puras, sin pantalla).
// Sigue el bucle de la partida: madera y comida → primer Campo → más obreros → Casa → Corral y Casa de guerreros → mejorar el Calpulli → Mina → tropa.
// Fase 8: cada frase dice qué tocar (alguien que no ha jugado tiene que saber el siguiente toque).
// Todos los costes salen de datos.js (aquí no hay ningún número de reglas).
// Fase 8: cada frase del objetivo dice qué tocar.
// Fase 9: menciona los sitios del mapa en cuanto se descubre el primero y las mejoras de edificios cuando ya hay de qué tirar.

import { EDIFICIOS, UNIDADES, NOMBRE_RECURSO, SITIOS, MEJORAS, VOCAB } from './datos.js';
import { edificiosDe, unidadesDe, esAldeano, esSoldado, recursosDe, poblacion, topePoblacion, edadDe, nombreEdificio, principal, casillaExplorada, sitiosDe, nombreEdad, obreroDeCampo } from './estado.js';
import { recursoQueRecoge, costeTexto, costeDeCrear } from './economia.js';
import { motivoNoAvanzar } from './acciones.js';

// Devuelve { clave, texto }: la clave identifica el paso (para las pruebas) y el texto es lo que se enseña.
export function siguienteObjetivo(estado, bando) {
  const rec = recursosDe(estado, bando);
  const obreros = unidadesDe(estado, bando).filter(esAldeano);
  const edad = edadDe(estado, bando);
  const hay = (tipo, soloTerminados = false) => edificiosDe(estado, bando, tipo).filter((e) => !soloTerminados || e.terminado).length;
  const quienRecoge = (recurso) => obreros.filter((u) => recursoQueRecoge(estado, u)?.recurso === recurso).length;
  const falta = (tipo) => { const c = EDIFICIOS[tipo].coste; const f = Object.entries(c).filter(([r, n]) => rec[r] < n).map(([r, n]) => `${n - rec[r]} de ${NOMBRE_RECURSO[r]}`); return f.length ? `te faltan ${f.join(' y ')}` : null; };
  const edi = (tipo) => EDIFICIOS[tipo].etiqueta;
  const paso = (clave, texto) => ({ clave, texto });
  const pideObrero = UNIDADES.aldeano;

  // 1. El primer Campo
  if (!hay('milpa')) {
    if (rec.madera < (EDIFICIOS.milpa.coste.madera ?? 0)) {
      return quienRecoge('madera') ? paso('esperar-madera', `Recoge madera: ${falta('milpa')} para ${edi('milpa')}.`) : paso('bosque', 'Toca un obrero y después un árbol del bosque: traerá madera sin parar.');
    }
    return paso('campo', `Toca «+ Obra», elige ${edi('milpa')} (${costeTexto(EDIFICIOS.milpa.coste)}) y toca una casilla de hierba verde. Después manda un obrero a trabajarlo: sin obrero no da comida.`);
  }
  if (!hay('milpa', true)) return paso('terminar-campo', `Toca un obrero y después ${edi('milpa')} a medias: lo ayuda a terminar.`);
  if (!quienRecoge('comida') && rec.comida < 100) return paso('comida', `Toca un obrero y después ${VOCAB.silvestre.toLowerCase()}, un animal o la orilla: traerá comida.`);
  // 2. Más obreros y sitio para ellos
  const sinSitio = poblacion(estado, bando) >= topePoblacion(estado, bando);
  if (sinSitio && !hay('casa')) return paso('casa-sitio', `Te falta sitio: toca «+ Obra», elige Casa (${costeTexto(EDIFICIOS.casa.coste)}) y una casilla verde.`);
  if (obreros.length < 5 && !sinSitio) {
    const p = principal(estado, bando);
    if (p?.produccion) return paso('esperando-obrero', 'Se está reclutando un obrero: termina el turno.');
    return rec.comida >= (pideObrero.coste.comida ?? 0) ? paso('obrero', `Toca tu edificio principal y elige «Obrero» (${costeTexto(pideObrero.coste)}).`) : paso('comida-obrero', `Reúne ${pideObrero.coste.comida} de comida para otro obrero.`);
  }
  if (!hay('casa')) return paso('casa', `Toca «+ Obra», elige Casa (${costeTexto(EDIFICIOS.casa.coste)}) y una casilla verde: más sitio para tu gente.`);
  // 3. Corral y Casa de guerreros
  if (!hay('corral')) return paso('corral', `Toca «+ Obra», elige Corral (${costeTexto(EDIFICIOS.corral.coste)}) y una casilla verde: comida segura cada turno.`);
  if (!hay('guerreros')) return paso('guerreros', `Toca «+ Obra», elige Casa de guerreros (${costeTexto(EDIFICIOS.guerreros.coste)}) y una casilla verde: ahí se crean tus guerreros.`);
  if (!hay('guerreros', true)) return paso('terminar-guerreros', 'Toca un obrero y después la Casa de guerreros a medias: la ayuda a terminar.');
  if (!unidadesDe(estado, bando).some(esSoldado) && !edificiosDe(estado, bando, 'guerreros').some((e) => e.entrena)) return paso('primer-soldado', `Toca la Casa de guerreros, y pulsa «Crear guerrero» (${costeTexto(costeDeCrear('guerrero'))}): sale junto al edificio.`);
  // 3b. Un sitio del mapa descubierto y aún sin tomar
  const descubierto = (estado.sitios ?? []).filter((x) => casillaExplorada(estado, bando, x.fila, x.columna));
  if (descubierto.length && !sitiosDe(estado, bando).length && unidadesDe(estado, bando).some(esSoldado)) {
    const x = descubierto.find((s) => s.dueno !== bando) ?? descubierto[0];
    return paso('sitio', `Has descubierto un ${SITIOS[x.tipo].nombre}. ${SITIOS[x.tipo].cuenta} Toca un soldado y después su casilla; si se queda un turno entero sin enemigos pegados, es tuyo.`);
  }
  // 4. Avanzar de edad
  if (edad === 1) {
    const m = motivoNoAvanzar(estado, bando);
    if (!m) return paso('avanzar', `Toca tu ${nombreEdificio(estado, principal(estado, bando))} y elige «Mejorar»: pasas a la edad siguiente.`);
    if (estado.jugadores[bando].avance) return paso('mejorando', `${nombreEdificio(estado, principal(estado, bando))} se está mejorando: termina el turno.`);
    return paso('para-avanzar', `Para mejorar ${nombreEdificio(estado, principal(estado, bando))}: ${m.charAt(0).toLowerCase()}${m.slice(1)}`);
  }
  // 5. Segunda edad: mina y tropa mejor
  if (!hay('mina')) return paso('mina', `Toca «+ Obra», elige Mina (${costeTexto(EDIFICIOS.mina.coste)}) y toca un yacimiento de ${VOCAB.yacimiento} (las minas se pueden poner lejos, en terreno explorado).`);
  if (!hay('mina', true)) return paso('terminar-mina', 'Toca un obrero y después la Mina a medias: la ayuda a terminar.');
  if (!quienRecoge('mineral')) return paso('obsidiana', `Toca un obrero y después la Mina terminada: sacará ${VOCAB.yacimiento}.`);
  if (!hay('dardos')) return paso('dardos', `Toca «+ Obra», elige ${EDIFICIOS.dardos.etiqueta} (${costeTexto(EDIFICIOS.dardos.coste)}) y una casilla verde: ahí se crea ${UNIDADES.lanzador.nombre.toLowerCase()}.`);
  if (unidadesDe(estado, bando).filter(esSoldado).length < 4) return paso('tropa', `Toca ${EDIFICIOS.guerreros.nombre[1] ? 'la ' + EDIFICIOS.guerreros.nombre[1] : 'tu casa de guerreros'}, y pulsa «Crear ${VOCAB.tropaMejorada.toLowerCase()}»: sale junto al edificio.`);
  if (!estado.jugadores[bando].mejoras.length) return paso('mejora', `Toca tu edificio principal y compra una mejora (por ejemplo ${MEJORAS.cestos.nombre}): ${MEJORAS.cestos.texto.toLowerCase()}`);
  return paso('crecer', 'Haz crecer tu ciudad, amuralla lo que importa y ataca cuando estés listo.');
}

// ---------------------------------------------------------------
// v 13-30: cadena de objetivos por edad (tiempo real). Se cumplen solos al mirar el estado; no son obligatorios ni dan premios.
// `objetivosDeEdad` devuelve todos los de la edad en que está el bando (con su marca de hecho); `objetivoVivo` da el primero que falta.
// Los nombres salen de datos.js ya vestidos con el traje de la civilización (etiquetas de edificio, nombres de tropa y de mejora).
// El orden sigue lo que pide cada paso de edad (AVANCES_EDAD): lo que hace falta para subir va antes de «Subir de edad».
// ---------------------------------------------------------------
const MEJORAS_RECOGIDA = Object.keys(MEJORAS).filter((id) => Object.keys(MEJORAS[id].efecto).some((k) => k.startsWith('recogida') || k.startsWith('comidaMilpa') || k === 'molienda'));
const SOLDADOS_EJERCITO = 12; // «ejército» de la 4.ª edad: cuántos soldados
const minus = (s) => s.charAt(0).toLowerCase() + s.slice(1);

export function objetivosDeEdad(estado, bando) {
  const edad = edadDe(estado, bando);
  const j = estado.jugadores[bando];
  const rec = recursosDe(estado, bando);
  const prin = principal(estado, bando);
  const terminado = (tipo) => edificiosDe(estado, bando, tipo).some((e) => e.terminado);
  const existe = (tipo) => edificiosDe(estado, bando, tipo).length > 0;
  const etq = (tipo) => EDIFICIOS[tipo].etiqueta;
  const coste = (tipo) => costeTexto(EDIFICIOS[tipo].coste);
  const soldados = unidadesDe(estado, bando).filter((u) => esSoldado(u) && !UNIDADES[u.tipo].noPelea).length;
  const construye = (tipo, motivo) => (existe(tipo) && !terminado(tipo)
    ? `Toca un obrero y después ${etq(tipo)} a medias: la ayuda a terminar.`
    : `Toca «+ Obra», elige ${etq(tipo)} (${coste(tipo)}) y una casilla libre${motivo ? `: ${motivo}` : ''}.`);
  const nombrePrin = prin ? nombreEdificio(estado, prin) : 'tu edificio principal';
  const subir = () => {
    const m = motivoNoAvanzar(estado, bando);
    if (j.avance) return `${nombrePrin} se está mejorando: espera un momento.`;
    if (!m) return `Toca ${nombrePrin} y elige «Subir a ${nombreEdad(edad + 1)}».`;
    return /^Para subir/.test(m) ? m : `Para subir de edad: ${minus(m)}`;
  };
  const o = (clave, corto, hecho, texto) => ({ clave, corto, hecho: !!hecho, texto });
  const campoTrabajado = edificiosDe(estado, bando, 'milpa').some((e) => e.terminado && !!obreroDeCampo(estado, e));
  const entrega = ['lenera', 'granero', 'canteria'];
  const mejoraRecogida = j.mejoras.some((id) => MEJORAS_RECOGIDA.includes(id));
  const defensas = edificiosDe(estado, bando).filter((e) => e.terminado && ['atalaya', 'empalizada', 'puerta'].includes(e.tipo)).length;
  const guerrero = UNIDADES.guerrero.nombre.toLowerCase();
  const POR_EDAD = {
    1: [
      o('madera', 'Madera', j.cosechado.madera > 0, 'Toca un obrero y después un árbol del bosque: traerá madera sin parar.'),
      o('casa', 'Casa', terminado('casa'), existe('casa') && !terminado('casa') ? construye('casa') : `Construye una ${etq('casa')} (${coste('casa')}): más sitio para tu gente. Toca «+ Obra» y una casilla libre.`),
      o('campo', 'Campo', campoTrabajado, !existe('milpa') || !terminado('milpa') ? `${construye('milpa')} Luego manda un obrero a trabajarlo.` : `Toca un obrero y después tu ${etq('milpa').toLowerCase()}: sin obrero no da comida.`),
      o('entrega', 'Almacén', entrega.some(terminado), `Construye una ${etq('lenera')} (${coste('lenera')}) junto al bosque o un ${etq('granero')} (${coste('granero')}) cerca de la comida: los obreros entregan allí y pierden menos tiempo.`),
      o('cuartel', etq('guerreros'), terminado('guerreros'), construye('guerreros', 'se necesita para subir de edad')),
      o('subir1', 'Subir de edad', edad > 1, subir()),
    ],
    2: [
      o('tropa', 'Primeros soldados', soldados >= 3, `Toca tu ${etq('guerreros')} y pulsa «Crear ${guerrero}»: tienes ${soldados} de 3 soldados.`),
      o('reunion', 'Punto de reunión', edificiosDe(estado, bando).some((e) => e.reunion), `Toca tu ${etq('guerreros')}, pulsa «Punto de reunión» y toca el mapa: ahí irá la tropa nueva.`),
      o('recogida', 'Mejora de recogida', mejoraRecogida, `Toca ${nombrePrin} y compra «${MEJORAS.cestos.nombre}» (${costeTexto(MEJORAS.cestos.coste)}): ${minus(MEJORAS.cestos.texto)}`),
      o('atalaya', etq('atalaya'), terminado('atalaya'), construye('atalaya', 'vigila y dispara sola; se necesita para subir de edad')),
      o('mina', etq('mina'), terminado('mina'), existe('mina') && !terminado('mina') ? construye('mina') : `Toca «+ Obra», elige ${etq('mina')} (${coste('mina')}) y un yacimiento de ${VOCAB.yacimiento}: se necesita para subir de edad.`),
      o('subir2', 'Subir de edad', edad > 2, subir()),
    ],
    3: [
      o('templo', etq('templo'), terminado('templo'), construye('templo', 'cura a los tuyos y crea sanadores')),
      o('sanador', UNIDADES.sacerdote.nombre, unidadesDe(estado, bando).some((u) => u.tipo === 'sacerdote'), `Toca tu ${etq('templo')} y pulsa «Crear ${UNIDADES.sacerdote.nombre.toLowerCase()}»: cura a la tropa que lo rodea.`),
      o('magia', etq('magia'), terminado('magia'), construye('magia', `ahí se crea ${UNIDADES.sacerdote_tlaloc.nombre}`)),
      o('mercado', etq('mercado'), terminado('mercado'), construye('mercado', 'cambia un recurso por otro')),
      o('defensa', 'Defensa', defensas >= 2, `Protege tu ciudad: levanta una ${etq('empalizada')} o una segunda ${etq('atalaya')} (${defensas} de 2 defensas).`),
      o('subir3', 'Subir de edad', edad > 3, subir()),
    ],
    4: [
      o('ejercito', 'Ejército', soldados >= SOLDADOS_EJERCITO, `Reúne un ejército: ${soldados} de ${SOLDADOS_EJERCITO} soldados. Pulsa «Ejército» para verlos juntos.`),
      o('maravilla', EDIFICIOS.maravilla.nombre[3] ?? etq('maravilla'), terminado('maravilla'), existe('maravilla') ? construye('maravilla') : `Para ganar: levanta ${EDIFICIOS.maravilla.nombre[3] ?? etq('maravilla')} (${coste('maravilla')}) y defiéndela, o derriba el edificio principal rival con tu ejército.`),
    ],
  };
  const lista = POR_EDAD[Math.min(Math.max(edad, 1), 4)];
  const actual = lista.find((x) => !x.hecho) ?? null;
  return { edad, nombreEdad: nombreEdad(edad), lista, actual, hechos: lista.filter((x) => x.hecho).length, total: lista.length };
}

// { clave, texto, corto }: el objetivo que toca ahora. Si ya está todo cumplido, un consejo (nunca queda vacío).
export function objetivoVivo(estado, bando) {
  const r = objetivosDeEdad(estado, bando);
  if (r.actual) return { clave: r.actual.clave, texto: r.actual.texto, corto: r.actual.corto };
  return { clave: 'libre', texto: 'Has cumplido todos los objetivos: defiende tu ciudad y sal a por el rival cuando estés listo.', corto: '' };
}

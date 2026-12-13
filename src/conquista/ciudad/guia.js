// El «Siguiente objetivo» de la ciudad mexica: una frase corta que dice qué conviene hacer ahora y avanza sola según lo que ya tienes.
// Para quién: la pantalla (una línea pequeña y ocultable) y las pruebas. Módulo: Conquista · ciudad mexica (reglas puras, sin pantalla).
// Sigue el bucle de la partida: madera y comida → primer Campo → más obreros → Casa → Corral y Casa de guerreros → mejorar el Calpulli → Mina → tropa.
// Fase 8: cada frase dice qué tocar (alguien que no ha jugado tiene que saber el siguiente toque).
// Todos los costes salen de datos.js (aquí no hay ningún número de reglas).
// Fase 8: cada frase del objetivo dice qué tocar.
// Fase 9: menciona los sitios del mapa en cuanto se descubre el primero y las mejoras de edificios cuando ya hay de qué tirar.

import { EDIFICIOS, UNIDADES, NOMBRE_RECURSO, SITIOS, MEJORAS, VOCAB } from './datos.js';
import { edificiosDe, unidadesDe, esAldeano, esSoldado, recursosDe, poblacion, topePoblacion, edadDe, nombreEdificio, principal, casillaExplorada, sitiosDe } from './estado.js';
import { recursoQueRecoge, costeTexto } from './economia.js';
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
      return quienRecoge('madera') ? paso('esperar-madera', `Recoge madera: ${falta('milpa')} para ${edi('milpa')}.`) : paso('bosque', 'Toca un obrero y después un árbol del bosque: traerá madera cada turno.');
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
  if (!hay('guerreros')) return paso('guerreros', `Toca «+ Obra», elige Casa de guerreros (${costeTexto(EDIFICIOS.guerreros.coste)}) y una casilla verde: ahí tus obreros se hacen guerreros.`);
  if (!hay('guerreros', true)) return paso('terminar-guerreros', 'Toca un obrero y después la Casa de guerreros a medias: la ayuda a terminar.');
  if (!unidadesDe(estado, bando).some(esSoldado) && !edificiosDe(estado, bando, 'guerreros').some((e) => e.entrena)) return paso('primer-soldado', `Toca la Casa de guerreros, elige Guerrero (${costeTexto(UNIDADES.guerrero.coste)}) y toca un obrero: entra y sale guerrero.`);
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
  if (!hay('dardos')) return paso('dardos', `Toca «+ Obra», elige ${EDIFICIOS.dardos.etiqueta} (${costeTexto(EDIFICIOS.dardos.coste)}) y una casilla verde: ahí se entrena: ${UNIDADES.lanzador.nombre.toLowerCase()}.`);
  if (unidadesDe(estado, bando).filter(esSoldado).length < 4) return paso('tropa', `Toca ${EDIFICIOS.guerreros.nombre[1] ? 'la ' + EDIFICIOS.guerreros.nombre[1] : 'tu casa de guerreros'}, elige ${VOCAB.tropaMejorada} y toca un obrero: entra y sale convertido en soldado.`);
  if (!estado.jugadores[bando].mejoras.length) return paso('mejora', `Toca tu edificio principal y compra una mejora (por ejemplo ${MEJORAS.cestos.nombre}): ${MEJORAS.cestos.texto.toLowerCase()}`);
  return paso('crecer', 'Haz crecer tu ciudad, amuralla lo que importa y ataca cuando estés listo.');
}

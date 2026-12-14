// Textos de la escena del dios (al subir de edad): cada bendición dicha en llano, con los números sacados de los datos del juego, su dominio en una línea
// y la frase de confirmación. Para quién: la pantalla de la ciudad (interfaz.js) y las pruebas. Módulo: Conquista · ciudad (pantalla, sin DOM).
// No cambia qué bendiciones hay ni sus efectos: solo los cuenta. Si un efecto nuevo no está aquí, se enseña el texto corto de siempre (`texto` de datos.js).
import { BENDICIONES, BENDICION } from '../../conquista/ciudad/datos.js';

const pct = (x) => `${Math.round(x * 100)} %`;
const mas = (n, singular, plural) => `${n} ${n === 1 ? singular : plural}`;

// Dominio de cada dios, en una línea (es descripción del personaje, no regla).
export const DOMINIOS = {
  tlaloc: 'Dios de la lluvia y de los campos', huitzilopochtli: 'Dios del sol y de la guerra',
  quetzalcoatl: 'La serpiente emplumada: sabiduría y oficios', tezcatlipoca: 'El espejo humeante: noche, vigilancia y combate',
  tonatiuh: 'El sol que sostiene el mundo', mictlantecuhtli: 'Señor del Mictlán, el reino de los muertos',
  ceres: 'Diosa de la cosecha', marte: 'Dios de la guerra', minerva: 'Diosa de la estrategia y las murallas', vulcano: 'Dios de la forja y el fuego',
  jupiter: 'Rey de los dioses, señor del rayo', victoria: 'Diosa del triunfo en la batalla',
  inari: 'Diosa del arroz y la abundancia', hachiman: 'Dios de los guerreros', amaterasu: 'Diosa del sol, señora del trabajo bien hecho',
  susanoo: 'Dios de las tormentas y de la espada', kannon: 'Diosa de la compasión y la curación', raijin: 'Dios del trueno',
  freyr: 'Dios de la tierra fértil y de las cosechas', tyr: 'Dios de la guerra y del valor', odin: 'El Padre de Todos: sabiduría y estrategia',
  heimdall: 'El guardián que todo lo ve', thor: 'Dios del trueno', hel: 'Señora del reino de los caídos',
};
// Emblema sobrio si falta el dibujo del dios (no debería pasar: hay un dibujo por dios).
export const EMBLEMAS = { campo: '🌾', guerra: '⚔', sabiduria: '✦', defensa: '⛨', sol: '☀', rayo: '⚡', muerte: '☠', cura: '✚' };

// Cada efecto → una línea llana con sus números. Recibe el valor del efecto.
const FORMATO = {
  comidaMilpaPct: (v) => `Los campos dan un ${pct(v)} más de comida.`,
  entrenarSoldados: (v) => `Tus soldados se entrenan un ${pct(v)} más rápido.`,
  descuento: (v) => `Las mejoras y subir de edad cuestan un ${pct(v)} menos.`,
  vistaTodo: (v) => `Todo lo tuyo ve ${mas(v, 'casilla', 'casillas')} más lejos.`,
  danoPct: (v) => `Tus soldados pegan un ${pct(v)} más fuerte.`,
  pvEdificios: (v) => `Edificios y muros aguantan un ${pct(v)} más.`,
  reparar: () => `Tus edificios se reparan solos: recuperan un ${pct(BENDICION.repararFraccion)} de su vida cada poco.`,
  resurreccion: () => `Cada soldado que cae cerca de tu ciudad se levanta una vez con el ${pct(BENDICION.mictlanFraccion)} de su vida.`,
  descuentoDefensas: (v) => `Torres y muros cuestan un ${pct(v)} menos.`,
  alcanceAtalaya: (v) => `Las torres llegan ${mas(v, 'casilla', 'casillas')} más lejos.`,
  vidaPct: (v) => `Tus soldados tienen un ${pct(v)} más de vida.`,
  rayo: () => `Cae un rayo de ${BENDICION.rayoDano} de daño sobre grupos de ${BENDICION.rayoMinimo} o más enemigos dentro de tu ciudad.`,
  trueno: () => `Un trueno aturde unos segundos a los enemigos que estén a menos de ${mas(BENDICION.truenoRadio, 'casilla', 'casillas')} de tu edificio principal.`,
  curaAlMatar: (v) => `Cada soldado tuyo que derriba a un enemigo recupera un ${pct(v)} de su vida.`,
  curaCiudad: () => `Tus unidades heridas se curan solas dentro de tu ciudad: un ${pct(BENDICION.curarFraccion)} de su vida cada poco.`,
  velSoldados: (v) => `Tus soldados andan un ${pct(v)} más deprisa.`,
};
// velAldeanos y recogidaAldeanos van en una sola línea cuando valen lo mismo.
function lineasDeObreros(ef) {
  const a = ef.velAldeanos, r = ef.recogidaAldeanos;
  if (a == null && r == null) return [];
  if (a != null && a === r) return [`Tus obreros andan y recogen un ${pct(a)} más rápido.`];
  return [a != null ? `Tus obreros andan un ${pct(a)} más rápido.` : null, r != null ? `Tus obreros recogen un ${pct(r)} más rápido.` : null].filter(Boolean);
}
// Las líneas de «qué te da» de una bendición (al menos una: si no se conoce el efecto, el texto corto de datos). [] si el id no existe.
export function efectosLlanos(id) {
  const b = BENDICIONES[id];
  if (!b) return [];
  const ef = b.efecto ?? {}, out = [...lineasDeObreros(ef)];
  for (const [k, v] of Object.entries(ef)) if (FORMATO[k]) out.push(FORMATO[k](v));
  return out.length ? out : [b.texto];
}
export const dominioDe = (id) => DOMINIOS[id] ?? '';

// Título de la escena. Una frase por civilización (la misma idea: los dioses del pueblo hablan).
export const TITULOS_ESCENA = { mexica: 'Los dioses te escuchan', japon: 'Los kami te escuchan', nordicos: 'Los Æsir te escuchan' };
export const tituloEscena = (civ) => TITULOS_ESCENA[civ] ?? TITULOS_ESCENA.mexica;

// Todo lo que enseña la tarjeta de un dios: { id, nombre, dominio, efectos }.
export const tarjetaDeDios = (id) => ({ id, nombre: BENDICIONES[id]?.nombre ?? '', dominio: dominioDe(id), efectos: efectosLlanos(id) });
// Confirmación a pantalla tras elegir: { titulo, efectos }.
export const confirmacionDeDios = (id) => ({ titulo: `${BENDICIONES[id]?.nombre ?? 'El dios'} camina contigo`, efectos: efectosLlanos(id) });
export const MS_CONFIRMACION = 2000;

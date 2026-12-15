// Fase 2 de la transformación (docs/TRANSFORMACION-2.md, regla 1 «Lo antiguo se cierra»): con la civilización convertida a un culto de Saber o de Misterio,
// las tropas corrientes ya no se pueden crear ni entrenar y el cuartel (`guerreros`) ofrece directamente los soldados del culto. Los Pactos no entran (otra fase).
// Reglas puras: solo lee `estado.jugadores[bando].convertido/forma` y los datos de los cultos. No importa nada de economia.js (para no hacer ciclos).
import { CULTOS, UNIDADES, ENTRENAMIENTO, idCulto } from './datos.js';

// ¿Está cerrado lo antiguo para ese bando? (convertido, con forma de Saber o de Misterio)
export function cierreActivo(estado, bando) {
  const j = estado?.jugadores?.[bando];
  const c = j?.convertido && j.forma ? CULTOS[j.forma] : null;
  return !!c && !!c.transforma && c.via !== 'pacto';
}
// Los ids de unidad de los soldados del culto de ese bando (vacío si no hay cierre). El héroe y la criatura siguen en el edificio de su culto.
export function soldadosDelCulto(estado, bando) {
  if (!cierreActivo(estado, bando)) return [];
  const f = estado.jugadores[bando].forma;
  return CULTOS[f].soldados.map((s) => `${idCulto(f)}_${s.clave}`).filter((id) => UNIDADES[id]);
}
// Frase de error si esa unidad corriente ya no se puede crear/entrenar; null si sí (no es soldado corriente o no hay cierre).
export function motivoCerrado(estado, bando, tipo) {
  const def = UNIDADES[tipo];
  if (!def || def.esAldeano || def.culto || !cierreActivo(estado, bando)) return null;
  return `Tu civilización ya es ${CULTOS[estado.jugadores[bando].forma].nombre}: esa tropa antigua ya no se entrena, usa los soldados del culto en el cuartel.`;
}
// ¿Ofrece ese edificio esa unidad por el cierre? Solo el cuartel y solo los soldados del culto.
export const ofreceElCuartel = (estado, bando, edificioTipo, tipo) => edificioTipo === 'guerreros' && soldadosDelCulto(estado, bando).includes(tipo);
// Las filas de ENTRENAMIENTO que se ven en el menú de ese edificio: sin cierre, las de siempre; con él, solo las del culto (el cuartel ofrece los soldados del culto).
export function filasDeEntrenamiento(estado, bando, edificioTipo) {
  const filas = ENTRENAMIENTO[edificioTipo] ?? [];
  if (!cierreActivo(estado, bando)) return filas;
  const propias = filas.filter((f) => UNIDADES[f.unidad]?.culto);
  if (edificioTipo !== 'guerreros') return propias;
  const f = estado.jugadores[bando].forma, soldados = soldadosDelCulto(estado, bando);
  const del = Object.values(ENTRENAMIENTO).flat().filter((x) => x.culto === f && soldados.includes(x.unidad));
  return [...propias, ...del.filter((x) => !propias.includes(x))].sort((a, b) => a.edad - b.edad);
}

// Cuentas pequeñas de la pantalla de la ciudad sin DOM: recorte de descripciones, texto de un requisito repetido y grupos guardados en el navegador.
// Para quién: la pantalla (interfaz.js, arbol-vista.js) y las pruebas. Módulo: Conquista · ciudad (pantalla). No toca la partida ni su guardado.

// ---------------------------------------------------------------
// Descripciones largas: recortar a ~2 líneas (en móvil caben unos 38 caracteres por línea)
// ---------------------------------------------------------------
export const MAX_DESCRIPCION = 80;
// { corto, recortado }: `corto` es el texto cortado en un límite de palabra con «…» si no cabía; `recortado` dice si hubo recorte.
export function recortarDescripcion(texto, max = MAX_DESCRIPCION) {
  const t = String(texto ?? '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return { corto: t, recortado: false };
  let corte = t.lastIndexOf(' ', max);
  if (corte < max * 0.6) corte = max; // palabra larguísima: se corta donde toque
  return { corto: `${t.slice(0, corte).replace(/[\s,;:.\-–]+$/, '')}…`, recortado: true };
}

// ---------------------------------------------------------------
// «Hacen falta terminados: A y B (falta: A y B)» → no repetir cuando faltan todos
// ---------------------------------------------------------------
// Si lo que falta es exactamente lo que se pide, dice solo lo que falta. Si falta solo una parte, se queda como está (la parte entre paréntesis informa).
export function sinRepeticionDeFalta(texto) {
  const t = String(texto ?? '');
  const m = /^(.*?)hacen falta terminados: (.+?) \(falta: (.+?)\)\.$/.exec(t);
  if (!m || m[2] !== m[3]) return t;
  return `${m[1]}hace falta terminar: ${m[2]}.`;
}

// ---------------------------------------------------------------
// Grupos guardados 1/2/3 ligados a la partida, en el almacén del navegador
// ---------------------------------------------------------------
export const CLAVE_GRUPOS = 'tactica-ciudad-grupos';
// Identifica una partida sin tocar su guardado: civilización, bando y una huella del mapa (que sale de la semilla y no cambia mientras se juega).
const huella = (t) => { let h = 5381; for (let i = 0; i < t.length; i += 1) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); };
export const idDePartida = (estado, bando) => `${estado?.civs?.[bando] ?? 'mexica'}|${bando}|${huella(JSON.stringify(estado?.mapa ?? ''))}`;
const limpios = (g) => ({ 1: [], 2: [], 3: [], ...Object.fromEntries([1, 2, 3].map((n) => [n, Array.isArray(g?.[n]) ? g[n].filter((x) => typeof x === 'string') : []])) });
export function guardarGrupos(almacen, partida, grupos) {
  try { almacen?.setItem(CLAVE_GRUPOS, JSON.stringify({ partida, grupos: limpios(grupos) })); return true; } catch { return false; }
}
// Los grupos guardados de esa partida ({1:[],2:[],3:[]} si no hay o son de otra). `vivo(id)` dice si la unidad sigue viva: solo se recuperan esas.
export function leerGrupos(almacen, partida, vivo = () => true) {
  let o = null;
  try { o = JSON.parse(almacen?.getItem(CLAVE_GRUPOS) ?? 'null'); } catch { o = null; }
  if (!o || o.partida !== partida) return { 1: [], 2: [], 3: [] };
  const g = limpios(o.grupos);
  for (const n of [1, 2, 3]) g[n] = g[n].filter((id) => vivo(id));
  return g;
}

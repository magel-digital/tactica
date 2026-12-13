// Cuentas de la pantalla de la ciudad que NO necesitan navegador (se prueban con node): las novedades que enseña la tarjeta de cambio de edad,
// el reparto en pestañas de las acciones de un edificio y a qué lleva cada aviso al tocarlo. Para quién: quien juega (móvil) y las pruebas.
// Módulo: Conquista · ciudad mexica (pantalla). No toca el DOM ni la partida; solo lee lo que le pasan (`arbolDe`, `accionesDeEdificio`, las líneas de aviso).

// ---------------------------------------------------------------
// A. Cambio de edad
// ---------------------------------------------------------------
// Una frase por edad (valen para todas las civilizaciones: el nombre de la edad ya lleva el sabor de cada pueblo).
export const FRASES_EDAD = [
  'Tu pueblo da sus primeros pasos: recoger, construir y defenderse.',
  'Llegan los oficios de guerra y nuevas formas de trabajar la tierra.',
  'Tu ciudad se hace señora de la región: más edificios, más tropas, más magia.',
  'La edad de los grandes imperios: todo lo que hace falta para ganar la partida.',
];
export const fraseDeEdad = (edad) => FRASES_EDAD[Math.min(FRASES_EDAD.length, Math.max(1, edad)) - 1];

// Las novedades de una edad a partir de lo que devuelve `arbolDe` (reglas): edificios y tropas nuevos (como mucho `max`, con su dibujo y nombre) y cuántas mejoras nuevas hay.
// Devuelve { edad, titulo, frase, items: [{ grupo, id, nombre, dibujo }], masNovedades, mejoras }.
// `masNovedades`: los edificios y tropas que no caben en `max`. En la 1.ª edad no se cuenta lo que ya se tiene desde el principio (principal, obrero).
export function novedadesDeEdad(arbol, edad, { max = 6 } = {}) {
  const e = arbol?.edades?.find((x) => x.edad === edad);
  if (!e) return { edad, titulo: '', frase: fraseDeEdad(edad), items: [], masNovedades: 0, mejoras: 0 };
  const todos = [...(e.edificios ?? []).map((x) => ({ ...x, grupo: 'edificios' })), ...(e.tropas ?? []).map((x) => ({ ...x, grupo: 'tropas' }))]
    .filter((x) => !(edad === 1 && x.estado === 'hecho')) // el principal ya está; el obrero ya se tiene
    .filter((x) => !(edad === 1 && x.id === 'aldeano'));
  const items = todos.slice(0, Math.max(0, max)).map((x) => ({ grupo: x.grupo, id: x.id, nombre: x.nombre, dibujo: x.dibujo ?? null }));
  return { edad, titulo: e.nombre, frase: fraseDeEdad(edad), items, masNovedades: Math.max(0, todos.length - items.length), mejoras: (e.mejoras ?? []).length };
}
// «y 5 mejoras nuevas» (vacío si no hay ninguna).
export const textoMejorasNuevas = (n) => (n > 0 ? `y ${n} ${n === 1 ? 'mejora nueva' : 'mejoras nuevas'}` : '');

// ---------------------------------------------------------------
// B. Pestañas de la tarjeta de un edificio
// ---------------------------------------------------------------
export const PESTANAS = [['crear', 'Crear'], ['mejoras', 'Mejoras'], ['defensa', 'Defensa']];
export const UMBRAL_PESTANAS = 6; // con más de 6 botones se reparten en pestañas
// Las mejoras del edificio principal que son de defensa: viven en «Defensa» (junto a ¡A las armas! y reparar), no en «Mejoras».
export const MEJORAS_DE_DEFENSA = ['guardia', 'brasas', 'guarnicion', 'baluarte'];

// En qué pestaña va una acción de `accionesDeEdificio` (la acción conserva todos sus datos: solo cambia de contenedor).
export function pestanaDeAccion(a) {
  switch (a.acc) {
    case 'armas': case 'trabajo': case 'refugiar': case 'salir': case 'reparar': case 'mejorar-muro': return 'defensa';
    case 'investigar': return MEJORAS_DE_DEFENSA.includes(a.datos?.m) ? 'defensa' : 'mejoras';
    default: return 'crear'; // crear, reclutar, avanzar, reunion (y quitarla), entrenar, cancelar, comerciar, sobre-muro, desmantelar
  }
}
const comprada = (a) => a.acc === 'investigar' && String(a.titulo).startsWith('✓');
// ¿Hay algo urgente que hacer en «Defensa»? (hay enemigos dentro: «¡A las armas!» disponible, o los obreros están peleando: «Volver al trabajo»)
export const esUrgente = (acts) => (acts ?? []).some((a) => (a.acc === 'armas' || a.acc === 'trabajo') && !a.motivo);

// Reparte las acciones en pestañas. Devuelve { pestanas: null, todas } si son pocas (o solo queda una pestaña con algo): la tarjeta se queda como estaba.
// Si no: { pestanas: [{ id, nombre, n, urgente, acciones }] } (solo las que tienen algo; dentro, las compradas ✓ van al final) y `todas` con la lista de siempre.
export function repartirEnPestanas(acts, { umbral = UMBRAL_PESTANAS } = {}) {
  const todas = acts ?? [];
  if (todas.length <= umbral) return { pestanas: null, todas };
  const urg = esUrgente(todas);
  const pestanas = PESTANAS.map(([id, nombre]) => {
    const dentro = todas.filter((a) => pestanaDeAccion(a) === id);
    const acciones = [...dentro.filter((a) => !comprada(a)), ...dentro.filter(comprada)];
    return { id, nombre, n: acciones.length, urgente: id === 'defensa' && urg, acciones };
  }).filter((p) => p.n > 0);
  if (pestanas.length < 2) return { pestanas: null, todas };
  return { pestanas, todas };
}

// Qué pestaña se enseña. `recordada`: la última que se tocó en este edificio; `urgente`/`urgenteAntes`: hay algo urgente ahora / lo había la última vez que se miró.
// Lo urgente manda (se abre «Defensa»); sin urgencia, la recordada si sigue existiendo; si no, la primera.
export function pestanaInicial(pestanas, { recordada = null, urgente = false, urgenteAntes = false } = {}) {
  if (!pestanas?.length) return null;
  const hay = (id) => pestanas.some((p) => p.id === id);
  if (urgente && !urgenteAntes && hay('defensa')) return 'defensa';
  if (recordada && hay(recordada)) return recordada;
  if (urgente && hay('defensa')) return 'defensa';
  return pestanas[0].id;
}

// ---------------------------------------------------------------
// C. Avisos que llevan al sitio
// ---------------------------------------------------------------
// Qué clase de aviso es una línea que dan las reglas: 'ociosos' (aldeanos sin tarea o sin trabajo), 'edificio' (obra terminada), 'mejora' (mejora lista),
// 'unidad' (ha salido o ha terminado de entrenar) o null (sin sitio al que llevar).
export function claseDeAviso(linea) {
  const l = String(linea ?? '');
  if (/^Mejora lista/.test(l)) return 'mejora';
  if (/^Ha salido |^Ha terminado de entrenar/.test(l)) return 'unidad';
  if (/ terminada\.$/.test(l)) return 'edificio';
  if (/sin tarea\.?$|^Se acabó .* cerca|^Se ha agotado/.test(l)) return 'ociosos';
  return null;
}
// La línea que se enseña de un pulso: una sola, por orden de importancia (primero lo que se ha terminado, luego quien se queda sin trabajo).
export function avisoDelPulso(lineas = []) {
  const orden = ['edificio', 'mejora', 'unidad', 'ociosos'];
  let mejor = null;
  for (const l of lineas) { const c = claseDeAviso(l); if (c && (!mejor || orden.indexOf(c) < orden.indexOf(mejor.clase))) mejor = { linea: l, clase: c }; }
  return mejor;
}
// Recorrer una lista tocando varias veces: el siguiente tras `idActual` (el primero si no está o no hay actual).
export function siguienteEnLista(lista, idActual) {
  if (!lista?.length) return null;
  const i = lista.findIndex((x) => x.id === idActual);
  return lista[(i + 1) % lista.length];
}

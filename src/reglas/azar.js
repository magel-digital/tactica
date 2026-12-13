// El azar de la partida: un generador con semilla cuya posición se guarda dentro del estado.
// Para quién: las reglas del reglamento «campaña» (combate: acierto y crítico; subidas de nivel). Módulo: núcleo (reglas).
// REGLAS-3 apartado 3: «El azar sale de una semilla guardada en la partida».
//
// Cómo funciona: no hay un generador «vivo» que avance solo. El número que sale en la posición n es una función de la
// semilla y de n (como abrir un libro de números por la página n). El estado guarda { semilla, pos }: la semilla no cambia y
// pos es la página por la que va. Por eso:
//   - recargar la partida a medias NO cambia la siguiente tirada (pos viene en el guardado);
//   - deshacer un movimiento no permite «volver a tirar»: pos solo avanza cuando un golpe se resuelve de verdad (la
//     previsión y la máquina pensando NO sortean nada: trabajan con valores esperados o sobre copias);
//   - dos partidas con la misma semilla y las mismas decisiones son idénticas.
// Prohibido Math.random en las reglas: todo el azar pasa por aquí.

// Mezcla de 32 bits (variante de mulberry32 aplicada a semilla + posición).
function mezclar(semilla, pos) {
  let t = (semilla + Math.imul(pos + 1, 0x9E3779B9)) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// Un azar nuevo: semilla entera de 32 bits y posición 0.
export function crearAzar(semilla) {
  const s = Number.isInteger(semilla) ? semilla >>> 0 : 1;
  return { semilla: s, pos: 0 };
}

// Número en [0, 1) de una posición concreta, sin avanzar nada (sirve para comprobar y para las pruebas).
export function valorEn(semilla, pos) {
  return mezclar(semilla >>> 0, pos);
}

// Sortea un entero de 0 a 99 y avanza la posición (CAMBIA el objeto `azar` que se le pasa, que vive dentro del estado).
export function sortearPorcentaje(azar) {
  const v = Math.floor(valorEn(azar.semilla, azar.pos) * 100);
  azar.pos += 1;
  return v;
}

// ¿Es válido un azar guardado? (semilla entera de 32 bits sin signo y posición entera ≥ 0).
export function azarValido(azar) {
  return Boolean(azar) && Number.isInteger(azar.semilla) && azar.semilla >= 0 && azar.semilla <= 0xFFFFFFFF &&
    Number.isInteger(azar.pos) && azar.pos >= 0;
}

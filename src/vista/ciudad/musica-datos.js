// Qué pistas de música de fondo existen de verdad. Para quién: quien añade música. Módulo: Conquista · ciudad (sonido).
// Cada id de esta lista debe tener su archivo `assets/musica/<id>.mp3`. Si un id no está aquí, NO se pide el archivo (así no hay 404 ni descargas inútiles).
// Ids de civilización: 'mexica', 'japon', 'nordicos', 'roma'. Ids de rama (la forma tras la transformación): por ejemplo 'roma-pacto'.
// Para añadir una pista: copia el mp3 a `assets/musica/` y escribe su id aquí, p. ej. `'roma', 'roma-pacto'`. Las rutas de abajo las usa el reproductor.
// Con 'combate' (la pista de cuando te atacan). Las ramas coinciden con los ids de culto de cultos-datos.js.
export const MUSICA_DISPONIBLE = [
  'roma', 'roma-saber', 'roma-misterio', 'roma-pacto',
  'mexica', 'mexica-saber', 'mexica-misterio', 'mexica-pacto',
  'japon', 'japon-saber', 'japon-misterio', 'japon-pacto',
  'nordicos', 'nordicos-saber', 'nordicos-misterio', 'nordicos-pacto',
  'combate',
];
export const RUTA_MUSICA = 'assets/musica/';
export const archivoDeMusica = (id) => `${RUTA_MUSICA}${id}.mp3`;

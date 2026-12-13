// Versión del juego que se enseña en la portada y en ☰, y vigilancia de versiones nuevas instaladas.
// Para quién: quien juega (dice qué versión tiene) y quien mantiene el juego. Módulo: vista · ciudad. No toca la partida.
// IMPORTANTE: VERSION debe ser igual a la de sw.js (una prueba lo comprueba).

export const VERSION = '2026-12-13-18';

// «v 13-18»: día y número de la versión, corto para leerlo en una esquina.
export const textoVersion = (v = VERSION) => { const p = String(v).split('-'); return `v ${p.slice(-2).join('-')}`; };

// Detecta que el service worker nuevo ha tomado el control (controllerchange) y avisa una sola vez.
// `alHaberNueva()` lo decide la pantalla: recargar sola (portada) o avisar «Actualizar» (partida en marcha).
// No avisa en la primera instalación (cuando antes no había ningún service worker controlando la página).
export function vigilarVersionNueva(nav, alHaberNueva) {
  const sw = nav?.serviceWorker;
  if (!sw?.addEventListener) return false;
  const habiaControlador = !!sw.controller;
  let avisado = false;
  sw.addEventListener('controllerchange', () => {
    if (!habiaControlador || avisado) return;
    avisado = true; alHaberNueva();
  });
  return true;
}

// Al abrir, pregunta si hay una versión nueva (registration.update()). `registro` es lo que devuelve register().
export function buscarVersionNueva(registro) {
  return Promise.resolve(registro).then((r) => r?.update?.()).catch(() => { /* sin red: se usa la que hay */ });
}

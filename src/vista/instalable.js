// Registro del service worker (sw.js): permite instalar el juego como aplicación y jugarlo sin conexión.
// Con ?sinsw en la dirección no se registra (y se quita el que hubiera), para desarrollar sin caché.
// Para quién: quien juega en el móvil y quien desarrolla. Módulo: vista. No toca la partida.

// Registra sw.js. `ubicacion` es window.location (o un objeto igual) y `nav` es navigator (se pasa para probarlo).
export function registrarServicioSinConexion(ubicacion, nav = globalThis.navigator) {
  if (!nav || !('serviceWorker' in nav)) return null;

  // Modo desarrollo: no registrar y quitar el que pudiera controlar la página, para ver siempre los archivos nuevos.
  if (new URLSearchParams(ubicacion.search).has('sinsw')) {
    nav.serviceWorker.getRegistrations?.()
      .then((registros) => Promise.all(registros.map((r) => r.unregister())))
      .catch(() => { /* si no se puede quitar, no pasa nada: el juego sigue funcionando */ });
    return null;
  }

  // Sin HTTPS (salvo localhost) el navegador no deja registrarlo: el juego funciona igual, sin modo sin conexión.
  return nav.serviceWorker.register('sw.js').catch((e) => {
    console.warn('Sin modo sin conexión (el navegador no permite el service worker aquí):', e?.message ?? e);
    return null;
  });
}

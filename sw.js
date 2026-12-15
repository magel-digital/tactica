// Service worker de Táctica: deja el juego abierto y jugable sin conexión y permite instalarlo.
// Para quién: quien juega en el móvil. Módulo: vista (archivo de la raíz: el navegador lo exige ahí).
//
// Cómo funciona:
// - Al instalarse, descarga TODOS los archivos de ARCHIVOS a una caché con nombre de versión. Si falta uno, no se instala.
// - Las peticiones del mismo origen se sirven desde esa caché (ignorando ?v=… y ?quieto, que son opciones de la dirección).
//   Lo que no está en la lista se pide a la red y no se guarda.
// - Una versión nueva se activa en cuanto se descarga (skipWaiting + clients.claim): la página abierta lo detecta
//   (controllerchange) y se recarga sola en la portada o avisa con «Hay una versión nueva · Actualizar» en partida.
//   Al activarse, borra las cachés viejas de Táctica.
// - IMPORTANTE: al cambiar cualquier archivo de la lista, sube VERSION (si no, el móvil sigue con lo antiguo).

// Versión de la caché. Súbela (p. ej. 2026-12-10-1) cada vez que cambie algún archivo de la lista.
const VERSION = '2026-12-15-4';
const CACHE = `tactica-${VERSION}`;

// Todos los archivos que hacen falta para jugar. Las pruebas comprueban que la lista está completa.
const ARCHIVOS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icono-192.png',
  './icons/icono-512.png',
  './icons/icono-512-maskable.png',
  './src/vista/estilos.css',
  './src/vista/main.js',
  './src/vista/ciudad/entrada.js', './src/vista/ciudad/marcador.js', './src/vista/ciudad/version.js', './src/vista/ciudad/minimapa.js',
  './src/vista/animador.js',
  './src/vista/arte.js',
  './src/vista/camara.js',
  './src/vista/colocacion.js',
  './src/vista/iconos-objeto.js',
  './src/vista/controlador.js',
  './src/vista/escena.js',
  './src/vista/fichas.js',
  './src/vista/guardado.js',
  './src/vista/hud.js',
  './src/vista/instalable.js',
  './src/vista/pixel.js',
  './src/vista/suelo.js',
  './src/vista/terreno.js',
  './src/vista/ruta.js',
  './src/vista/nombre.js',
  './src/conquista/acciones.js',
  './src/conquista/combate.js',
  './src/conquista/datos.js',
  './src/conquista/economia.js',
  './src/conquista/estado.js',
  './src/conquista/guardado.js',
  './src/conquista/ia.js',
  './src/conquista/index.js',
  './src/conquista/mapa.js',
  './src/conquista/ciudad/acciones.js', './src/conquista/ciudad/bonif-civ.js', './src/conquista/ciudad/cola.js', './src/conquista/ciudad/bonif-datos.js', './src/conquista/ciudad/ritual.js', './src/conquista/ciudad/rituales-mexica.js', './src/conquista/ciudad/mejoras-mexica.js', './src/conquista/ciudad/arbol.js', './src/conquista/ciudad/bendiciones.js', './src/conquista/ciudad/combate.js', './src/conquista/ciudad/cultos.js', './src/conquista/ciudad/cultos-transforma.js', './src/conquista/ciudad/transformacion.js', './src/conquista/ciudad/cierre-antiguo.js', './src/conquista/ciudad/pacto.js','./src/conquista/ciudad/yacimientos-culto.js', './src/conquista/ciudad/yacimientos-mapa.js', './src/conquista/ciudad/cultos-datos.js', './src/conquista/ciudad/cultos-japon.js', './src/conquista/ciudad/cultos-roma.js', './src/conquista/ciudad/datos.js', './src/conquista/ciudad/economia.js', './src/conquista/ciudad/estado.js',
  './src/conquista/ciudad/grupo.js', './src/conquista/ciudad/guardado.js', './src/conquista/ciudad/guia.js', './src/conquista/ciudad/ia.js', './src/conquista/ciudad/index.js', './src/conquista/ciudad/mapa.js', './src/conquista/ciudad/muro.js', './src/conquista/ciudad/pulso.js', './src/conquista/ciudad/traje.js',
  './src/vista/conquista/arte-conquista.js', './src/vista/conquista/mapa-vista.js', './src/vista/conquista/interfaz.js', './src/vista/conquista/main-conquista.js', './src/vista/conquista/conquista.css',
  './src/vista/ciudad/arte-ciudad.js', './src/vista/ciudad/escenario.js', './src/vista/ciudad/catalogo-dibujos.js', './src/vista/ciudad/cultos-medidas.js', './src/vista/ciudad/transformado-medidas.js', './src/vista/ciudad/yacimientos-culto-medidas.js', './src/vista/ciudad/transformacion-visual-puro.js', './src/vista/ciudad/suelo-transformado.js', './src/vista/ciudad/onda-transformacion.js', './src/vista/ciudad/cultos-tiras.js', './src/vista/ciudad/arbol-vista.js', './src/vista/ciudad/mapa-vista.js', './src/vista/ciudad/pantalla-puro.js', './src/vista/ciudad/tarjetas-puro.js', './src/vista/ciudad/escena-dios-puro.js', './src/vista/ciudad/pulido-puro.js', './src/vista/ciudad/fauna-puro.js', './src/vista/ciudad/muro-vista-puro.js', './src/vista/ciudad/sonido.js', './src/vista/ciudad/sonido-puro.js', './src/vista/ciudad/sonido-sintesis.js', './src/vista/ciudad/musica-datos.js', './src/vista/ciudad/interfaz.js', './src/vista/ciudad/main-ciudad.js', './src/vista/ciudad/ciudad.css', './src/vista/ciudad/temas-civ.css', './src/vista/ciudad/menus-civ.css', './src/vista/ciudad/menus-civ-puro.js','./src/vista/ciudad/transformacion.css', './src/vista/ciudad/guia-ritual-puro.js', './src/vista/ciudad/inicio.js', './src/vista/ciudad/inicio-puro.js', './src/vista/ciudad/inicio.css',
  // Pantalla de inicio: fondos y logo de la portada y el arte de botones por civilización que usa (tools/preparar-portada.py, tools/preparar-menus.py)
  './arte-comic/interfaz/portada/logo-tactica.webp', './arte-comic/interfaz/portada/portada-mexica.webp', './arte-comic/interfaz/portada/portada-japon.webp', './arte-comic/interfaz/portada/portada-nordicos.webp', './arte-comic/interfaz/portada/portada-roma.webp',
  './arte-comic/interfaz/mexica/boton-normal.webp', './arte-comic/interfaz/mexica/boton-pulsado.webp', './arte-comic/interfaz/mexica/boton-largo.webp', './arte-comic/interfaz/mexica/redondo-sonido.webp', './arte-comic/interfaz/mexica/redondo-ayuda.webp',
  './arte-comic/interfaz/japon/boton-normal.webp', './arte-comic/interfaz/japon/boton-pulsado.webp', './arte-comic/interfaz/japon/boton-largo.webp', './arte-comic/interfaz/japon/redondo-sonido.webp', './arte-comic/interfaz/japon/redondo-ayuda.webp',
  './arte-comic/interfaz/nordicos/boton-normal.webp', './arte-comic/interfaz/nordicos/boton-pulsado.webp', './arte-comic/interfaz/nordicos/boton-largo.webp', './arte-comic/interfaz/nordicos/redondo-sonido.webp', './arte-comic/interfaz/nordicos/redondo-ayuda.webp',
  './arte-comic/interfaz/roma/boton-normal.webp', './arte-comic/interfaz/roma/boton-pulsado.webp', './arte-comic/interfaz/roma/boton-largo.webp', './arte-comic/interfaz/roma/redondo-sonido.webp', './arte-comic/interfaz/roma/redondo-ayuda.webp',

  './src/reglas/index.js',
  './src/reglas/combate.js',
  './src/reglas/azar.js',
  './src/reglas/equipo.js',
  './src/reglas/datos.js',
  './src/reglas/estado.js',
  './src/reglas/evolucion.js',
  './src/reglas/ia.js',
  './src/reglas/movimiento.js',
  './src/reglas/niveles.js',
  './src/vista/partida-nueva.js',
  './src/reglas/partida.js',
  './vendor/three/three.module.js',
  './vendor/three/three.core.js',
  // Arte definitivo (lo genera tools/preparar-arte.mjs): figuras por unidad y rango, y texturas y elementos del tablero.
  './assets/figuras/aguila-1.png',
  './assets/figuras/aguila-2.png',
  './assets/figuras/arquero-1.png',
  './assets/figuras/arquero-2.png',
  './assets/figuras/augur-1.png',
  './assets/figuras/augur-2.png',
  './assets/figuras/centurion-1.png',
  './assets/figuras/centurion-2.png',
  './assets/figuras/cuachic-1.png',
  './assets/figuras/cuachic-2.png',
  './assets/figuras/guerrero-1.png',
  './assets/figuras/guerrero-2.png',
  './assets/figuras/guerrero-3.png',
  './assets/figuras/jaguar-1.png',
  './assets/figuras/jaguar-2.png',
  './assets/figuras/jinete-1.png',
  './assets/figuras/jinete-2.png',
  './assets/figuras/jinete-3.png',
  './assets/figuras/lancero-1.png',
  './assets/figuras/lancero-2.png',
  './assets/figuras/lanzador-1.png',
  './assets/figuras/lanzador-2.png',
  './assets/figuras/legionario-1.png',
  './assets/figuras/legionario-2.png',
  './assets/figuras/pegaso-1.png',
  './assets/figuras/pegaso-2.png',
  './assets/figuras/sacerdote-1.png',
  './assets/figuras/sacerdote-2.png',
  './assets/figuras/tlaloc-1.png',
  './assets/figuras/tlaloc-2.png',
  './assets/figuras/triario-1.png',
  './assets/figuras/triario-2.png',
  './assets/figuras/zapador-1.png',
  './assets/figuras/zapador-2.png',
  './assets/tablero/agua.png',
  './assets/tablero/arbol-1.png',
  './assets/tablero/arbol-2.png',
  './assets/tablero/arbol-3.png',
  './assets/tablero/arbusto.png',
  './assets/tablero/columna-rota.png',
  './assets/tablero/estandarte-mexica.png',
  './assets/tablero/estandarte-romano.png',
  './assets/tablero/flores.png',
  './assets/tablero/mezcla-arena.png',
  './assets/tablero/mezcla-flores.png',
  './assets/tablero/mezcla-guijarros.png',
  './assets/tablero/mezcla-hierba-alta.png',
  './assets/tablero/mezcla-nenufares.png',
  './assets/tablero/mezcla-orilla.png',
  './assets/tablero/mezcla-piedras-paso.png',
  './assets/tablero/mezcla-suelo-bosque.png',
  './assets/tablero/mezcla-tierra.png',
  './assets/tablero/fondo.png',
  './assets/tablero/helecho.png',
  './assets/tablero/hierba.png',
  './assets/tablero/juncos.png',
  './assets/tablero/piedras.png',
  './assets/tablero/roca-grande.png',
  './assets/tablero/roca.png',
  './assets/tablero/serpiente-piedra.png',
  './assets/tablero/tierra-lateral.png',
  // Arte de la interfaz (assets-ui/, lo genera tools/preparar-arte.mjs): retratos y miniaturas, marcos, botones, iconos, portada...
  './assets-ui/interfaz/arma-arco.png',
  './assets-ui/interfaz/arma-atlatl.png',
  './assets-ui/interfaz/arma-baston-serpiente.png',
  './assets-ui/interfaz/arma-dolabra.png',
  './assets-ui/interfaz/arma-gladius.png',
  './assets-ui/interfaz/arma-hasta.png',
  './assets-ui/interfaz/arma-incensario.png',
  './assets-ui/interfaz/arma-lanza-caballeria.png',
  './assets-ui/interfaz/arma-lituus.png',
  './assets-ui/interfaz/arma-macuahuitl.png',
  './assets-ui/interfaz/arma-maza.png',
  './assets-ui/interfaz/arma-tepoztopilli.png',
  './assets-ui/interfaz/barra-amarilla.png',
  './assets-ui/interfaz/barra-marco.png',
  './assets-ui/interfaz/barra-roja.png',
  './assets-ui/interfaz/barra-verde.png',
  './assets-ui/interfaz/boton-oro-desactivado.png',
  './assets-ui/interfaz/boton-oro-pulsado.png',
  './assets-ui/interfaz/boton-oro-reposo.png',
  './assets-ui/interfaz/boton-piedra-desactivado.png',
  './assets-ui/interfaz/boton-piedra-pulsado.png',
  './assets-ui/interfaz/boton-piedra-reposo.png',
  './assets-ui/interfaz/boton-redondo-desactivado.png',
  './assets-ui/interfaz/boton-redondo-pulsado.png',
  './assets-ui/interfaz/boton-redondo-reposo.png',
  './assets-ui/interfaz/derrota.png',
  './assets-ui/interfaz/emblema-mexica.png',
  './assets-ui/interfaz/emblema-roma.png',
  './assets-ui/interfaz/estado-a-pie.png',
  './assets-ui/interfaz/estado-acorazado.png',
  './assets-ui/interfaz/estado-alcance.png',
  './assets-ui/interfaz/estado-defensa.png',
  './assets-ui/interfaz/estado-espera.png',
  './assets-ui/interfaz/estado-fuerza.png',
  './assets-ui/interfaz/estado-montado.png',
  './assets-ui/interfaz/estado-rango.png',
  './assets-ui/interfaz/estado-resistencia.png',
  './assets-ui/interfaz/estado-velocidad.png',
  './assets-ui/interfaz/estado-vida.png',
  './assets-ui/interfaz/estado-volador.png',
  './assets-ui/interfaz/etiqueta-roja.png',
  './assets-ui/interfaz/etiqueta-turquesa.png',
  './assets-ui/interfaz/marco-grande.png',
  './assets-ui/interfaz/marco-pequeno.png',
  './assets-ui/interfaz/pergamino.png',
  './assets-ui/interfaz/portada.png',
  './assets-ui/interfaz/textura-panel.png',
  './assets-ui/interfaz/victoria.png',
  './assets-ui/miniaturas/aguila.png',
  './assets-ui/miniaturas/arquero.png',
  './assets-ui/miniaturas/augur.png',
  './assets-ui/miniaturas/centurion.png',
  './assets-ui/miniaturas/cuachic.png',
  './assets-ui/miniaturas/dioscuro.png',
  './assets-ui/miniaturas/guerrero.png',
  './assets-ui/miniaturas/jaguar.png',
  './assets-ui/miniaturas/jinete.png',
  './assets-ui/miniaturas/lancero.png',
  './assets-ui/miniaturas/lanzador.png',
  './assets-ui/miniaturas/legionario.png',
  './assets-ui/miniaturas/nahual.png',
  './assets-ui/miniaturas/pegaso.png',
  './assets-ui/miniaturas/sacerdote.png',
  './assets-ui/miniaturas/tlaloc.png',
  './assets-ui/miniaturas/triario.png',
  './assets-ui/miniaturas/zapador.png',
  './assets-ui/retratos/aguila.png',
  './assets-ui/retratos/arquero.png',
  './assets-ui/retratos/augur.png',
  './assets-ui/retratos/centurion.png',
  './assets-ui/retratos/cuachic.png',
  './assets-ui/retratos/dioscuro.png',
  './assets-ui/retratos/guerrero.png',
  './assets-ui/retratos/jaguar.png',
  './assets-ui/retratos/jinete.png',
  './assets-ui/retratos/lancero.png',
  './assets-ui/retratos/lanzador.png',
  './assets-ui/retratos/legionario.png',
  './assets-ui/retratos/nahual.png',
  './assets-ui/retratos/pegaso.png',
  './assets-ui/retratos/sacerdote.png',
  './assets-ui/retratos/tlaloc.png',
  './assets-ui/retratos/triario.png',
  './assets-ui/retratos/zapador.png',
];

// Instalación: descarga todo. Si una sola descarga falla, la versión no se instala (no quedan archivos a medias).
// Cada archivo se pide con `cache: 'reload'`: a la red de verdad, sin pasar por la caché HTTP del navegador. Si no, un
// alojamiento que deja guardar los archivos unos minutos haría que la versión nueva se llenara de archivos viejos.
self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(CACHE).then((c) => Promise.all(
    ARCHIVOS.map((ruta) => c.add(new Request(new URL(ruta, self.location.href), { cache: 'reload' }))),
  )).then(() => self.skipWaiting()));
});

// Activación: borra las cachés de versiones anteriores de Táctica (no toca las de otras aplicaciones).
self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys().then((nombres) => Promise.all(
      nombres.filter((n) => n.startsWith('tactica-') && n !== CACHE).map((n) => caches.delete(n)),
    )).then(() => self.clients.claim()),
  );
});

// Música de fondo (assets/musica/, 7 MB en total): NO se precarga. Cada mp3 se guarda en esta caché la primera vez que suena (el reproductor lo pide entero, sin rangos)
// y a partir de ahí suena sin red. El nombre no lleva versión y no empieza por «tactica-» a propósito: así no se descarga de nuevo con cada versión del juego.
const CACHE_MUSICA = 'musica-de-tactica';

// Peticiones: primero la caché de esta versión (sin mirar la parte ?… de la dirección), si no, la red.
self.addEventListener('fetch', (evento) => {
  const peticion = evento.request;
  if (peticion.method !== 'GET') return;
  const direccion = new URL(peticion.url);
  if (direccion.origin !== self.location.origin) return;
  if (direccion.pathname.includes('/assets/musica/') && !peticion.headers.has('range')) {
    evento.respondWith(caches.open(CACHE_MUSICA).then(async (c) => {
      const guardado = await c.match(peticion, { ignoreSearch: true });
      if (guardado) return guardado;
      const r = await fetch(peticion);
      if (r.ok && r.status === 200) c.put(peticion, r.clone()).catch(() => {});
      return r;
    }));
    return;
  }
  evento.respondWith(
    caches.open(CACHE).then(async (c) => {
      const guardado = await c.match(peticion, { ignoreSearch: true });
      return guardado || fetch(peticion);
    }),
  );
});

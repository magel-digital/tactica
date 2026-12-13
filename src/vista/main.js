// Arranque de la pantalla: une las reglas, el controlador, la escena 3D, el HUD y el guardado, y recoge
// los toques, botones y teclas. Para quién: quien juega. Módulo: vista.
// Opciones en la dirección: ?v=4 (animaciones más rápidas, útil para probar), ?quieto (sin movimientos),
// ?sinsw (sin service worker: para desarrollar sin que la caché de la web estorbe).

import { crearPartida } from '../reglas/index.js';
import { crearEscena } from './escena.js';
import { crearHud } from './hud.js';
import { crearAnimador } from './animador.js';
import { crearControlador } from './controlador.js';
import { crearGuardado, descripcionPartida, almacenDelNavegador } from './guardado.js';
import { registrarServicioSinConexion } from './instalable.js';

// ---------------------------------------------------------------
// Opciones y piezas
// ---------------------------------------------------------------
const params = new URLSearchParams(location.search);
const velocidad = Math.min(10, Math.max(0.25, Number(params.get('v')) || 1));
const reducirMovimiento = params.has('quieto') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const raiz = document.getElementById('app');
const hud = crearHud(raiz, { velocidad, reducirMovimiento });
const escena = crearEscena(document.getElementById('lienzo'), { reducirMovimiento, velocidad });

if (!escena) {
  // Sin WebGL no hay juego: se quita la pantalla de inicio (que taparía el mensaje y tendría botones muertos) y se dice claro.
  document.getElementById('previa').hidden = true;
  document.getElementById('lienzo').innerHTML = '<p role="alert" style="padding:24px;text-align:center;color:#fff;font-size:1.15rem;line-height:1.4">Este navegador no puede dibujar los gráficos 3D (WebGL) y el juego no puede abrirse aquí.<br>Prueba con otro navegador o activa la aceleración gráfica en sus ajustes.</p>';
  throw new Error('WebGL no disponible');
}

const animador = crearAnimador(escena, hud);

// Si el navegador pierde el dibujo del tablero (pasa en móviles con poca memoria), se dice y se avisa al volver.
escena.alContexto((estado) => {
  hud.avisoFijo(estado === 'perdido'
    ? 'Se ha perdido el dibujo del tablero. Espera unos segundos; si no vuelve, recarga la página (tu partida está guardada).'
    : '');
});

// ---------------------------------------------------------------
// Guardado: localStorage si el navegador deja leerlo (si además no deja escribir, se juega sin guardar y se avisa).
// Los avisos del guardado: al abrir el inicio salen como frase en esa pantalla; durante la partida, como aviso breve.
// ---------------------------------------------------------------
let leyendoInicio = false;
let notaInicio = '';
const guardado = crearGuardado(almacenDelNavegador(window), {
  alAvisar: (texto) => {
    if (leyendoInicio) notaInicio = texto;
    else hud.aviso(texto);
  },
  // Toda partida del juego usa estadísticas y probabilidades: una guardada del reglamento antiguo se cambia por una nueva (con aviso).
  migrarAlReglamentoNuevo: true,
  semilla: () => ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 1,
});

// Casillas marcadas ahora mismo: las tarjetas flotantes procuran no taparlas.
let ultimasMarcas = [];

// Puente entre el controlador (que no sabe de pantallas) y lo que se ve.
const vista = {
  sincronizar: (estado) => escena.sincronizar(estado),
  marcar: (m) => { ultimasMarcas = m?.celdas ?? []; escena.marcar(m); },
  panel: (p) => hud.panel(p),
  cursor: (f, c) => escena.cursor(f, c),
  animar: animador,
  turno: (t) => hud.cabecera(t),
  fin: (f) => hud.mostrarFin(f),
  aviso: (t) => hud.aviso(t),
  // Toque durante una animación: más rápido (×3) o saltar lo que queda (el turno de la máquina).
  acelerar: (nivel) => {
    escena.fijarRitmo(nivel === 'normal' ? 1 : nivel === 'rapido' ? 3 : 30);
    hud.fijarRitmoCarteles(nivel === 'normal' ? 1 : nivel === 'rapido' ? 3 : 30);
    if (nivel === 'salto') escena.terminarTweens();
  },
  guardar: (datos) => guardado.guardar(datos),
  borrarGuardado: () => guardado.borrar(),
};
const controlador = crearControlador(vista, undefined, { pausaMaquina: 140 / velocidad });

// Anclas de las tarjetas flotantes: dónde está en pantalla cada unidad o casilla (la escena lo calcula con la cámara).
const unidadPorId = (id) => controlador.juego.estado?.unidades.find((x) => x.id === id) ?? null;
hud.conAnclas({
  unidad: (id) => { const u = unidadPorId(id); return u ? escena.aPantalla(u.fila, u.columna, 0.6) : null; },
  casilla: (f, c) => escena.aPantalla(f, c, 0.3),
  // Lado de una casilla en pantalla (para no tapar las vecinas).
  tam: () => { const a = escena.aPantalla(4, 3, 0), b = escena.aPantalla(4, 4, 0); return Math.max(24, Math.hypot(a[0] - b[0], a[1] - b[1])); },
  unidades: () => (controlador.juego.estado?.unidades ?? []).map((u) => escena.aPantalla(u.fila, u.columna, 0.6)),
  marcas: () => ultimasMarcas.map((m) => escena.aPantalla(m.fila, m.columna, 0.1)),
  // Los dos contendientes de la previsión: quien ataca (la unidad elegida) y quien defiende.
  duelo: () => {
    const j = controlador.juego;
    const a = unidadPorId(j.seleccion), d = unidadPorId(j.objetivoPrevio?.objetivoId);
    return a && d ? { atacante: escena.aPantalla(a.fila, a.columna, 0.6), defensor: escena.aPantalla(d.fila, d.columna, 0.6) } : null;
  },
});
// Cuando la cámara se mueve (arrastre, zoom, seguimiento de la acción), las tarjetas siguen a su unidad.
escena.alMoverCamara(() => hud.reposicionar());

// ---------------------------------------------------------------
// Pantalla de inicio: lee la partida guardada (si hay) y muestra la vista pedida
// ---------------------------------------------------------------
function irAlInicio(vistaInicial = 'inicio') {
  controlador.aLaPrevia();
  hud.cerrarMenu();
  hud.ocultarFin();
  escena.girar(false);
  escena.marcar();
  escena.sincronizar(crearPartida({ bandoJugador: 'romanos' }));
  hud.cabeceraNeutra();
  hud.panel({ tipo: 'ayuda', texto: '' });
  leyendoInicio = true;
  const partida = guardado.leer();
  leyendoInicio = false;
  const nota = notaInicio;
  notaInicio = '';
  hud.mostrarPrevia(vistaInicial, { guardada: partida ? descripcionPartida(partida) : null, nota });
}

// Empieza una partida nueva con ese bando (la guardada, si la había, se sustituye).
function empezar(bando) {
  hud.ocultarPrevia();
  escena.girar(bando === 'mexicas'); // el bando del jugador siempre abajo, cerca de la mano
  controlador.empezar(bando, hud.opcionesDePartida());
}

// Sigue la partida guardada. Si ya no está (p. ej. se descartó), vuelve al inicio, que dice por qué.
function continuar() {
  const partida = guardado.leer();
  if (!partida) { irAlInicio('inicio'); return; }
  hud.ocultarPrevia();
  escena.girar(partida.estado.bandoJugador === 'mexicas');
  try {
    controlador.continuar(partida);
  } catch (e) {
    // Una partida guardada que no se puede seguir se descarta (si no, fallaría en cada recarga) y se vuelve al inicio.
    console.error('No se pudo seguir la partida guardada:', e);
    guardado.borrar();
    irAlInicio('inicio');
    hud.aviso('Esa partida guardada no se podía seguir y se ha descartado.');
  }
}

// «Nueva partida»: si hay una guardada, pide confirmación antes de borrarla.
function nuevaPartida() {
  const partida = guardado.leer();
  if (partida) hud.preguntarNueva(descripcionPartida(partida));
  else hud.mostrarVistaPrevia('bandos');
}

// Menú de la partida: no se abre mientras se anima una jugada (el estado aún no está firme).
function abrirMenu() {
  if (!controlador.juego.estado || controlador.juego.fase === 'fin') return;
  if (!controlador.puedeSalir()) { hud.aviso('Espera a que termine la jugada.'); return; }
  hud.abrirMenu();
}

// Salir de la partida (volver al inicio o abandonar). Devuelve false si no se puede todavía.
function salirDePartida() {
  if (!controlador.puedeSalir()) { hud.aviso('Espera a que termine la jugada.'); return false; }
  hud.cerrarMenu();
  irAlInicio('inicio');
  return true;
}

hud.alPulsar((accion, datos) => {
  switch (accion) {
    case 'elegir': empezar(datos.bando); break;
    case 'continuar': continuar(); break;
    case 'nueva': nuevaPartida(); break;
    case 'siNueva': hud.mostrarVistaPrevia('bandos'); break;
    case 'inicio': irAlInicio('inicio'); break;
    case 'jugarOtra': irAlInicio('bandos'); break;
    case 'centrar': escena.recentrar(); break;
    case 'ayuda': hud.abrirAyuda(); break;
    case 'conquista': abrirConquistaPrototipo(); break;
    case 'ciudad': abrirCiudadMexica(); break;
    case 'cerrarAyuda': hud.cerrarAyuda(); break;
    case 'menu': abrirMenu(); break;
    case 'cerrarMenu': hud.cerrarMenu(); break;
    case 'volverInicio': salirDePartida(); break;
    case 'abandonar': hud.pedirAbandono(true); break;
    case 'abandonarNo': hud.pedirAbandono(false); break;
    case 'abandonarSi':
      if (controlador.puedeSalir()) { guardado.borrar(); salirDePartida(); }
      else hud.aviso('Espera a que termine la jugada.');
      break;
    default: controlador.pulsar(accion);
  }
});

// Un toque en el tablero.
escena.alTocar((f, c) => { // f y c son null si el toque cae fuera de las casillas (sirve para acelerar la animación)
  escena.mostrarCursor(false);
  controlador.tocarCasilla(f, c);
});

// ---------------------------------------------------------------
// Teclado: flechas mueven el cursor, Enter/Espacio eligen, Escape cancela o cierra
// ---------------------------------------------------------------
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (hud.menuAbierto()) {
    // Con el menú de la partida abierto, Escape lo cierra y el resto de teclas no tocan la partida.
    if (e.key === 'Escape') { hud.cerrarMenu(); e.preventDefault(); }
    return;
  }
  if (hud.ayudaAbierta()) {
    // Con la hoja de ayuda abierta, Escape la cierra y el resto de teclas no tocan la partida.
    if (e.key === 'Escape') { hud.cerrarAyuda(); e.preventDefault(); }
    return;
  }
  const enBoton = e.target instanceof HTMLElement && e.target.closest('button');
  const flechas = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  if (e.key === '0') { escena.recentrar(); return; } // recentrar la cámara
  if (e.key === 'Escape') {
    controlador.cancelar();
    e.preventDefault();
    return;
  }
  const fase = controlador.juego.fase;
  if (flechas[e.key]) {
    // En los menús, las flechas pasan de un botón a otro; en el tablero, mueven el cursor.
    if (['menu', 'prevision', 'confirmarFin', 'objetivo'].includes(fase) && document.querySelector('#panel button')) {
      const lista = [...document.querySelectorAll('#panel button')];
      const i = lista.indexOf(document.activeElement);
      const salto = e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 1;
      lista[(i + salto + lista.length) % lista.length].focus();
      e.preventDefault();
      return;
    }
    if (fase === 'previa' || document.getElementById('final').hidden === false) return;
    let [df, dc] = flechas[e.key];
    if (escena.girado) { df = -df; dc = -dc; }
    controlador.moverCursor(df, dc);
    escena.mostrarCursor(true);
    e.preventDefault();
    return;
  }
  if ((e.key === 'Enter' || e.key === ' ') && !enBoton) {
    if (fase === 'previa' || fase === 'fin') return;
    escena.mostrarCursor(true);
    controlador.elegirConCursor();
    e.preventDefault();
  }
});

// Conquista (prototipo): modo por turnos con ciudad, recursos y edades. Se carga solo al pulsar su botón (o con ?conquista en la dirección).
function abrirConquistaPrototipo(empezarYa = null) {
  return import('./conquista/main-conquista.js').then((m) => m.abrirConquista({ empezarYa, alSalir: () => {} }));
}
// Ciudad mexica (prueba): mexica contra mexica, cuatro recursos y edades. Su propia pantalla; se carga solo al pulsar su botón o con ?conquista=ciudad.
function abrirCiudadMexica() {
  return import('./ciudad/main-ciudad.js').then((m) => m.abrirCiudad({ alSalir: () => {} }));
}
if (params.get('conquista') === 'ciudad') abrirCiudadMexica();
else if (params.has('conquista')) abrirConquistaPrototipo(params.get('conquista') || null);

// Atajo para pruebas y depuración desde la consola.
window.__tactica = { controlador, escena, hud, animador, velocidad, guardado };

// El service worker (instalable y sin conexión) se registra al final, sin bloquear el arranque.
registrarServicioSinConexion(location);

irAlInicio('inicio');

// Si cambia el tamaño de la ventana (girar el móvil, zoom), las tarjetas flotantes se recolocan junto a su unidad.
window.addEventListener('resize', () => requestAnimationFrame(() => hud.reposicionar()));

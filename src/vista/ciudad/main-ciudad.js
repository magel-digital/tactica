// Punto de entrada de la ciudad mexica: lo carga la portada al pulsar «Ciudad mexica» (o con ?conquista=ciudad en la dirección).
// Para quién: quien juega. Módulo: Conquista · ciudad mexica (pantalla). Carga sus estilos propios, crea la interfaz una sola vez y la abre.
// Opciones en la dirección: ?niebla=0 (sin niebla de guerra), ?semilla=N (partida repetible, empieza una nueva), ?v=4 (animaciones más rápidas), ?quieto (sin movimientos), ?vivo=1 (tiempo real: el reloj avanza por pulsos, fase 12).

import { crearInterfaz } from './interfaz.js';
import { almacenDelNavegador } from '../guardado.js';

let interfaz = null;

// Los estilos se esperan antes de crear la pantalla: si no, el mapa mediría una caja sin estilo (muy baja) y saldría recortado.
function cargarEstilos() {
  const previo = document.getElementById('ci-estilos');
  if (previo) return previo.sheet ? Promise.resolve() : new Promise((ok) => { previo.addEventListener('load', ok, { once: true }); previo.addEventListener('error', ok, { once: true }); });
  return new Promise((ok) => {
    const enlace = document.createElement('link');
    enlace.id = 'ci-estilos'; enlace.rel = 'stylesheet';
    enlace.href = new URL('./ciudad.css', import.meta.url).href;
    enlace.addEventListener('load', ok, { once: true }); enlace.addEventListener('error', ok, { once: true });
    document.head.append(enlace);
    const temas = document.createElement('link'); temas.id = 'ci-temas'; temas.rel = 'stylesheet'; temas.href = new URL('./temas-civ.css', import.meta.url).href; document.head.append(temas); // temas por civilización (data-civ)
    const menus = document.createElement('link'); menus.id = 'ci-menus-civ'; menus.rel = 'stylesheet'; menus.href = new URL('./menus-civ.css', import.meta.url).href; document.head.append(menus); // menús con el estilo de cada civilización (marcos, tarjetas, botones de arte)
    const transf = document.createElement('link'); transf.id = 'ci-transformacion'; transf.rel = 'stylesheet'; transf.href = new URL('./transformacion.css', import.meta.url).href; document.head.append(transf); // la transformación: forma, guía del ritual y barras de la ficha
  });
}

// Abre la ciudad mexica (la crea la primera vez). alSalir se llama al volver a la portada.
export async function abrirCiudad({ alSalir = () => {} } = {}) {
  await cargarEstilos();
  const params = new URLSearchParams(location.search);
  if (!interfaz) {
    const velocidad = Math.min(10, Math.max(0.25, Number(params.get('v')) || 1));
    const reducirMovimiento = params.has('quieto') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    interfaz = crearInterfaz(document.getElementById('app'), { almacen: almacenDelNavegador(window), velocidad, reducirMovimiento, alSalir: () => alSalir() });
    window.__ciudad = interfaz;
    if (params.get('medir') === '1') import('./marcador.js').then((m) => m.activarMarcador(interfaz)); // &medir=1: cuadros por segundo, ms de pulso y de dibujo en una esquina
  }
  interfaz.abrir({ semilla: Number(params.get('semilla')) || undefined, niebla: params.get('niebla') !== '0', vivo: params.get('vivo') === '1', civ: params.get('civ'), rival: params.get('rival'), dificultad: params.get('dificultad') }); // &niebla=0 enseña todo el mapa como antes
  return interfaz;
}

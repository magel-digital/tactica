// Punto de entrada de Conquista (prototipo): lo carga la portada del juego al pulsar «Conquista (prototipo)» (o con ?conquista en la dirección).
// Para quién: quien juega. Módulo: Conquista (pantalla). Carga sus estilos propios, crea la interfaz una sola vez y la abre.
// Opciones en la dirección: ?conquista=romanos|mexicas (empieza ya con ese bando), ?semilla=N (partida repetible), ?v=4 (animaciones más
// rápidas), ?quieto (sin movimientos).

import { crearInterfaz } from './interfaz.js';
import { almacenDelNavegador } from '../guardado.js';

let interfaz = null;

function cargarEstilos() {
  if (document.getElementById('cq-estilos')) return;
  const enlace = document.createElement('link');
  enlace.id = 'cq-estilos'; enlace.rel = 'stylesheet';
  enlace.href = new URL('./conquista.css', import.meta.url).href;
  document.head.append(enlace);
}

// Abre la pantalla de Conquista (la crea la primera vez). alSalir se llama al volver a la portada.
export function abrirConquista({ alSalir = () => {}, empezarYa = null } = {}) {
  cargarEstilos();
  const params = new URLSearchParams(location.search);
  if (!interfaz) {
    const velocidad = Math.min(10, Math.max(0.25, Number(params.get('v')) || 1));
    const reducirMovimiento = params.has('quieto') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    interfaz = crearInterfaz(document.getElementById('app'), { almacen: almacenDelNavegador(window), velocidad, reducirMovimiento, alSalir: () => alSalir() });
    window.__conquista = interfaz;
  }
  interfaz.abrir({ empezarYa, semilla: Number(params.get('semilla')) || undefined });
  return interfaz;
}

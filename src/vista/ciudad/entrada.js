// Punto de entrada del juego: abre la ciudad en tiempo real nada más cargar la página (sin pasar por ninguna otra portada).
// Para quién: quien mantiene el juego. Módulo: vista · ciudad. Registra también el service worker (instalable y sin conexión).
import { abrirCiudad } from './main-ciudad.js';
import { NOMBRE_JUEGO } from '../nombre.js';
import { registrarServicioSinConexion } from '../instalable.js';
import { vigilarVersionNueva, buscarVersionNueva } from './version.js';

document.title = NOMBRE_JUEGO;
const abierta = abrirCiudad({ alSalir: () => {} });
// Versión nueva instalada: en la portada la página se recarga sola; con partida en marcha avisa y la persona decide cuándo.
vigilarVersionNueva(navigator, () => abierta.then((c) => c.versionNueva()));
buscarVersionNueva(registrarServicioSinConexion(location)); // al abrir pregunta si hay versión nueva

// Punto de entrada del juego: abre la ciudad en tiempo real nada más cargar la página (sin pasar por ninguna otra portada).
// Para quién: quien mantiene el juego. Módulo: vista · ciudad. Registra también el service worker (instalable y sin conexión).
import { abrirCiudad } from './main-ciudad.js';
import { NOMBRE_JUEGO } from '../nombre.js';
import { registrarServicioSinConexion } from '../instalable.js';

document.title = NOMBRE_JUEGO;
abrirCiudad({ alSalir: () => {} });
registrarServicioSinConexion(location);

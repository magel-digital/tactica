// Pantalla de inicio (portada) de la ciudad: el movimiento (giro entre las cuatro portadas con fundido y precarga de la siguiente).
// Para quién: quien abre el juego. Módulo: vista · ciudad. El HTML y las reglas puras están en inicio-puro.js; los estilos, en inicio.css.
// Reglas: solo se pide la portada del principio; la siguiente se precarga cuando faltan PRECARGA_ANTES_MS para el cambio; si la pantalla ya no está en el DOM, el giro se para solo.
import { cargarAjustes } from './sonido-puro.js';
import { htmlInicio, siguienteCiv, urlPortada, urlPieza, civInicial, INTERVALO_PORTADA_MS, PRECARGA_ANTES_MS } from './inicio-puro.js';

// HTML de la portada: `guardada` = partida guardada (o null); `civGuardada` = su civilización; `resumen` / `aviso` = textos ya redactados por la pantalla.
export function htmlPortada({ almacen = null, hayGuardada = false, civGuardada = null, resumen = null, aviso = null, version = '' } = {}) {
  return htmlInicio({ civ: civInicial(civGuardada), hayGuardada, resumen, aviso, version, modoSonido: cargarAjustes(almacen).modo });
}

const pedir = (url) => { try { const i = new Image(); i.decoding = 'async'; i.src = url; return i.decode ? i.decode().catch(() => {}) : Promise.resolve(); } catch { return Promise.resolve(); } };

// Arranca el giro sobre la pantalla ya insertada en `raiz`. Devuelve una función que lo para.
export function activarInicio(raiz) {
  const pantalla = raiz?.querySelector?.('.ci-inicio');
  if (!pantalla) return () => {};
  const capas = [...pantalla.querySelectorAll('.ini-fondo')];
  let civ = pantalla.dataset.civIni, activa = 0, tCambio = null, tPrecarga = null, parado = false;
  const viva = () => !parado && pantalla.isConnected;
  const parar = () => { parado = true; clearTimeout(tCambio); clearTimeout(tPrecarga); };

  function cambiar() {
    if (!viva()) return parar();
    const sig = siguienteCiv(civ), entra = capas[1 - activa], sale = capas[activa];
    pedir(urlPortada(sig)).then(() => {
      if (!viva()) return;
      entra.style.backgroundImage = `url('${urlPortada(sig)}')`;
      entra.classList.add('ini-fondo--visible'); sale.classList.remove('ini-fondo--visible');
      pantalla.dataset.civIni = sig; civ = sig; activa = 1 - activa;
      programar();
    });
  }
  function programar() {
    clearTimeout(tCambio); clearTimeout(tPrecarga);
    tPrecarga = setTimeout(() => { if (!viva()) return; const sig = siguienteCiv(civ); pedir(urlPortada(sig)); for (const p of ['boton-normal', 'boton-pulsado', 'boton-largo', 'redondo-sonido', 'redondo-ayuda']) pedir(urlPieza(sig, p)); }, Math.max(0, INTERVALO_PORTADA_MS - PRECARGA_ANTES_MS));
    tCambio = setTimeout(cambiar, INTERVALO_PORTADA_MS);
  }
  pantalla.avanzar = cambiar; // para las pruebas en el navegador: pasa a la siguiente portada ya
  programar();
  return parar;
}

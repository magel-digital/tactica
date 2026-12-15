// Pantalla de inicio (portada) de la ciudad: la parte pura (qué botones salen, cómo giran las portadas, qué dibujos usa cada una y el HTML).
// Para quién: quien monte o pruebe la pantalla de inicio. Módulo: vista · ciudad. No toca el DOM ni el navegador: se prueba en Node (tests/ciudad-inicio.test.js).
// El movimiento (fundidos, precarga) vive en inicio.js; los estilos, en inicio.css.

export const CIVS_PORTADA = ['mexica', 'japon', 'nordicos', 'roma']; // orden de giro de las portadas
export const INTERVALO_PORTADA_MS = 6000; // cada cuánto cambia la portada
export const PRECARGA_ANTES_MS = 2000; // la siguiente se pide cuando faltan 2 s para el cambio
export const CARPETA_PORTADA = 'arte-comic/interfaz/portada/';
export const urlPortada = (civ) => `${CARPETA_PORTADA}portada-${civ}.webp`;
export const URL_LOGO = `${CARPETA_PORTADA}logo-tactica.webp`;
export const urlPieza = (civ, pieza) => `arte-comic/interfaz/${civ}/${pieza}.webp`;
export const CLAVE_SONIDO = 'tactica-ciudad-sonido'; // la misma que usa sonido.js (sonido-puro.js)

// Siguiente civilización en el giro (da la vuelta). Una civilización desconocida vuelve a la primera.
export function siguienteCiv(civ) {
  const i = CIVS_PORTADA.indexOf(civ);
  return CIVS_PORTADA[(i + 1) % CIVS_PORTADA.length];
}

// Con qué portada se abre: la civilización de la última partida si la hay (así «Continuar» se ve en su mundo); si no, la primera.
export const civInicial = (civGuardada) => (CIVS_PORTADA.includes(civGuardada) ? civGuardada : CIVS_PORTADA[0]);

// Botones del menú, de arriba abajo. «Continuar» solo con partida guardada; entonces «Partida nueva» pasa a secundario.
// `acc` es el data-acc que ya entiende interfaz.js (continuar, nueva-confirmar, ayuda-portada).
export function botonesInicio({ hayGuardada = false } = {}) {
  const lista = [];
  if (hayGuardada) lista.push({ acc: 'continuar', texto: 'Continuar', principal: true });
  lista.push({ acc: 'nueva-confirmar', texto: 'Partida nueva', principal: !hayGuardada });
  lista.push({ acc: 'ayuda-portada', texto: 'Cómo se juega', principal: false });
  return lista;
}

// Nombre del modo de sonido guardado (completo | suave | apagado); lo que no se conoce cuenta como suave (igual que sonido-puro.js).
export const nombreSonido = (modo) => (['completo', 'suave', 'apagado'].includes(modo) ? modo : 'suave');

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// HTML completo de la pantalla. `resumen`: texto de la partida guardada (o null); `aviso`: texto de partida antigua (o null).
export function htmlInicio({ civ, hayGuardada = false, resumen = null, aviso = null, version = '', modoSonido = 'suave' } = {}) {
  const c = civInicial(civ);
  const botones = botonesInicio({ hayGuardada }).map((b) => `<button type="button" class="ini-btn${b.principal ? ' ini-btn--prin' : ''}" data-acc="${b.acc}"><span>${esc(b.texto)}</span></button>`).join('');
  return `<div class="ci-inicio" data-portada data-civ-ini="${c}">
    <div class="ini-fondos" aria-hidden="true"><div class="ini-fondo ini-fondo--visible" data-capa="a" style="background-image:url('${urlPortada(c)}')"></div><div class="ini-fondo" data-capa="b"></div></div>
    <div class="ini-velo" aria-hidden="true"></div>
    <h1 class="ini-logo"><img src="${URL_LOGO}" alt="Táctica" width="600" height="241" decoding="async"></h1>
    <p class="ini-lema">Levanta tu ciudad y conquista en tiempo real</p>
    <div class="ini-pie">
      ${resumen ? `<p class="ini-nota">${esc(resumen)}</p>` : ''}${aviso ? `<p class="ini-nota">${esc(aviso)}</p>` : ''}
      <nav class="ini-menu" aria-label="Menú principal">${botones}</nav>
      <div class="ini-redondos">
        <button type="button" class="ini-red ini-red--sonido" data-son="modo"><span class="ini-red__ico" aria-hidden="true"></span><span class="ini-red__txt" aria-live="polite">Sonido: <b data-son-t="modo">${esc(nombreSonido(modoSonido))}</b></span></button>
        <button type="button" class="ini-red ini-red--ayuda" data-acc="ayuda-portada" aria-label="Cómo se juega"><span class="ini-red__ico" aria-hidden="true"></span><span class="ini-red__txt">Ayuda</span></button>
      </div>
      <p class="ci-version ini-version">${esc(version)}</p>
    </div></div>`;
}

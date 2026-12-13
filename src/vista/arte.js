// Arte definitivo del juego: dónde están los dibujos (carpeta `assets/`), cómo se cargan una sola vez y cómo se mide
// una figura para ponerla a su tamaño en el tablero.
// Para quién: la escena 3D (escena.js) y el panel de la ficha (hud.js). Módulo: vista.
// Los PNG los genera `tools/preparar-arte.mjs`. Si una imagen no carga, quien la pida sigue con el dibujo hecho en
// código (pixel.js): aquí solo se dice «no hay» devolviendo null.

// ---------------------------------------------------------------
// Rutas (relativas a index.html, para que funcionen también con el juego instalado)
// ---------------------------------------------------------------
export const CARPETA_ARTE = 'assets/';

// Rango de una figura que tiene dibujo: 1 (básico), 2 (veterano) o 3 (mítico). Cualquier otro valor se acerca al más cercano.
const rangoDeArte = (rango) => Math.min(3, Math.max(1, Math.round(Number(rango)) || 1));

// Dibujo de una unidad según su tipo (id de datos.js) y su rango actual.
export const urlFigura = (tipo, rango = 1) => `${CARPETA_ARTE}figuras/${tipo}-${rangoDeArte(rango)}.png`;

// Elementos del tablero y texturas de suelo.
export const urlTablero = (nombre) => `${CARPETA_ARTE}tablero/${nombre}.png`;
export const NATURALEZA = { arboles: ['arbol-1', 'arbol-2', 'arbol-3'], arbusto: 'arbusto', helecho: 'helecho', rocaGrande: 'roca-grande', piedras: 'piedras', juncos: 'juncos', flores: 'flores' };
// Parches para mezclar el suelo (de arte/original/interfaz/mezclas-terreno.png): bosque, tierra, arena, orilla, nenúfares, piedras de paso, hierba alta, flores y guijarros.
export const MEZCLAS = { bosque: 'mezcla-suelo-bosque', tierra: 'mezcla-tierra', arena: 'mezcla-arena', orilla: 'mezcla-orilla', nenufares: 'mezcla-nenufares', piedrasPaso: 'mezcla-piedras-paso', hierbaAlta: 'mezcla-hierba-alta', flores: 'mezcla-flores', guijarros: 'mezcla-guijarros' };
export const FACCIONES = { romano: 'estandarte-romano', mexica: 'estandarte-mexica', columna: 'columna-rota', serpiente: 'serpiente-piedra' };

// Arte de la interfaz (carpeta `assets-ui/`, aparte del tablero porque pesa más): retratos, marcos, botones, iconos...
export const CARPETA_UI = 'assets-ui/';
export const urlRetrato = (id) => `${CARPETA_UI}retratos/${id}.png`;
export const urlMiniatura = (id) => `${CARPETA_UI}miniaturas/${id}.png`;
export const urlUi = (nombre) => `${CARPETA_UI}interfaz/${nombre}.png`;
// Iconos de arma (por id de ARMAS en datos.js) y de estado (nombre del icono de la hoja de estados).
export const ICONO_ARMA = { gladius: 'gladius', hasta: 'hasta', lanza_caballeria: 'lanza-caballeria', dolabra: 'dolabra', arco: 'arco', rayo_jupiter: 'lituus', macuahuitl: 'macuahuitl', tepoztopilli: 'tepoztopilli', atlatl: 'atlatl', quauhololli: 'maza', rayo_tlaloc: 'baston-serpiente' };
export const urlIconoArma = (armaId) => urlUi(`arma-${ICONO_ARMA[armaId] ?? 'gladius'}`);
export const urlIconoEstado = (nombre) => urlUi(`estado-${nombre}`);

// Todos los recursos que el juego pide (los usa la lista del service worker y las pruebas).
export function listaDeArte(tiposYRangos) {
  const lista = tiposYRangos.map(([tipo, rango]) => urlFigura(tipo, rango));
  const tablero = ['hierba', 'agua', 'roca', 'tierra-lateral', 'fondo', ...NATURALEZA.arboles, NATURALEZA.arbusto, NATURALEZA.helecho, NATURALEZA.rocaGrande, NATURALEZA.piedras, NATURALEZA.juncos, NATURALEZA.flores, ...Object.values(FACCIONES), ...Object.values(MEZCLAS)];
  return [...lista, ...tablero.map(urlTablero)];
}

// ---------------------------------------------------------------
// Carga de imágenes: cada archivo se pide una sola vez y todos comparten el resultado
// ---------------------------------------------------------------
const imagenes = new Map(); // url -> promesa de la imagen (o null si no cargó)

// Devuelve una promesa con la imagen, o con null si no existe o falla (nunca rechaza). Un fallo no se guarda: si la red
// vuelve, el siguiente intento la pide otra vez (una imagen que sí cargó se comparte para siempre).
export function cargarImagen(url) {
  if (typeof Image === 'undefined') return Promise.resolve(null); // sin navegador (pruebas en node)
  if (!imagenes.has(url)) {
    imagenes.set(url, new Promise((resolver) => {
      const img = new Image();
      img.onload = () => resolver(img);
      img.onerror = () => { imagenes.delete(url); resolver(null); };
      img.src = url;
    }));
  }
  return imagenes.get(url);
}

// ---------------------------------------------------------------
// Medidas de una figura
// ---------------------------------------------------------------
// Caja (en casillas) en la que se ajusta cualquier figura: la más alta llena el alto, la más ancha (montada o
// voladora) llena el ancho, y ninguna se deforma. Así todas ocupan lo mismo en el tablero sin taparse entre sí.
export const CAJA_FIGURA = { ancho: 0.92, alto: 1.0 };
// Los seres mitológicos (rango 3) se ven más grandes que una unidad normal: su caja se multiplica por esto.
export const FACTOR_MITICO = 1.3;

// Mide dónde está el dibujo dentro de la imagen (sin el margen transparente). Devuelve píxeles { ancho, alto, lado }
// o null si no se puede mirar (sin lienzo) o la imagen está vacía.
export function medirFigura(img) {
  if (typeof document === 'undefined' || !img) return null;
  const lado = img.naturalWidth || img.width;
  const altoImg = img.naturalHeight || img.height;
  if (!lado || !altoImg) return null;
  const lienzo = document.createElement('canvas');
  lienzo.width = lado; lienzo.height = altoImg;
  const ctx = lienzo.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, lado, altoImg);
  let x0 = lado, x1 = -1, y0 = altoImg, y1 = -1;
  for (let y = 0; y < altoImg; y++) for (let x = 0; x < lado; x++) {
    if (data[(y * lado + x) * 4 + 3] > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) return null;
  return { ancho: x1 - x0 + 1, alto: y1 - y0 + 1, lado, altoImagen: altoImg };
}

// Tamaño en el mundo (casillas) de una figura medida: del plano que la lleva y de lo que se ve de ella.
export function tamanoEnMundo(medida, factor = 1) {
  const k = Math.min(CAJA_FIGURA.ancho / medida.ancho, CAJA_FIGURA.alto / medida.alto) * factor;
  return { planoAncho: medida.lado * k, planoAlto: medida.altoImagen * k, visible: medida.alto * k };
}

// Marcador de rendimiento (solo con &medir=1 en la dirección): cuadros por segundo, ms de pulso (media y máximo), ms de dibujo, mayor hueco entre cuadros y memoria.
// Para quién: Magel desde su móvil, para dar cifras cuando el juego va a golpes. Módulo: vista · ciudad.
export function activarMarcador(interfaz) {
  const caja = document.createElement('div');
  caja.style.cssText = 'position:fixed;left:4px;bottom:64px;z-index:99;background:rgba(0,0,0,0.72);color:#9ff0a0;font:11px/1.25 monospace;padding:3px 5px;border-radius:5px;pointer-events:none;white-space:pre';
  document.body.append(caja);
  let imagenes = 0; const dibujaOriginal = CanvasRenderingContext2D.prototype.drawImage; // cuenta los drawImage (solo con el marcador activo)
  CanvasRenderingContext2D.prototype.drawImage = function (...a) { imagenes += 1; return dibujaOriginal.apply(this, a); };
  let dibujosAntes = 0;
  const huecos = []; // [cuándo, ms] de los huecos entre cuadros de más de 20 ms: se guardan 3 minutos (el tirón ya pasó cuando se hace la captura, incluso en pausa)
  let cuadros = 0, huecoMax = 0, ultimo = performance.now(), t0 = ultimo;
  const cuadro = (t) => { cuadros += 1; huecoMax = Math.max(huecoMax, t - ultimo); if (t - ultimo > 20 && t - ultimo < 60000) huecos.push([t, t - ultimo]); ultimo = t; requestAnimationFrame(cuadro); };
  requestAnimationFrame(cuadro);
  setInterval(() => {
    const ahora = performance.now(), seg = (ahora - t0) / 1000;
    const c = interfaz.vista?.costeReciente?.() ?? { media: 0, max: 0, trozos: 0 };
    const p = (window.__costePulsos ?? []).slice(-20), pm = p.length ? p.reduce((a, b) => a + b, 0) / p.length : 0, pM = p.length ? Math.max(...p) : 0;
    const l = (window.__costeLatido ?? []).slice(-100), lm = l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0;
    const dib = c.dibujos - dibujosAntes; dibujosAntes = c.dibujos;
    const mem = performance.memory ? ` · ${(performance.memory.usedJSHeapSize / 1048576).toFixed(0)} MB` : '';
    caja.textContent = `${(cuadros / seg).toFixed(0)} fps · hueco ${huecoMax.toFixed(0)} ms\ndibujo ${c.media.toFixed(1)} (máx ${c.max.toFixed(0)}) ms · trozos ${c.trozos} · cuadro cada ${c.cadencia ?? 0} ms\n${(dib / seg).toFixed(0)} dibujos/s · ${dib ? (imagenes / dib).toFixed(0) : 0} imágenes por dibujo\nlatido ${lm.toFixed(2)} ms · pulso ${pm.toFixed(1)} (máx ${pM.toFixed(0)}) ms${mem}`;
    const lim = ahora - 180000; while (huecos.length && huecos[0][0] < lim) huecos.shift();
    const peor = Math.max(0, ...huecos.map((h) => h[1])), ps = interfaz.vista?.peorSuelo?.() ?? { bandas: 0, ms: 0 };
    caja.textContent += `\npeor en 3 min: hueco ${peor.toFixed(0)} ms · ${huecos.filter((h) => h[1] > 50).length} huecos >50 ms · suelo ${ps.bandas} bandas, ${ps.ms.toFixed(0)} ms`;
    imagenes = 0; cuadros = 0; huecoMax = 0; t0 = ahora;
  }, 1000);
}

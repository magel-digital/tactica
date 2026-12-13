// Dónde poner una tarjeta o el menú de acciones junto a su unidad. Lógica pura (sin DOM ni three.js): se prueba con node.
// Para quién: hud.js, que le da las medidas y los puntos de la pantalla y aplica lo que devuelve. Módulo: vista.
//
// Reglas, por este orden de importancia: la tarjeta nunca tapa a su propia unidad; no tapa los botones fijos (turno, menú,
// ayuda, recentrar, terminar turno); no tapa a los enemigos a los que la unidad podría atacar desde ahí; procura no tapar
// casillas marcadas ni otras unidades; y siempre cabe en la pantalla. El menú de acciones va pegado a la unidad, a uno de sus
// cuatro lados, en columna (lados) o en fila (arriba y abajo; en dos columnas si la fila no cabe).

// Rectángulo en pantalla que ocupa una unidad (figura y aro), a partir de su ancla (a media altura del cuerpo).
export const cuerpoDe = (p, celda) => ({ x0: p[0] - celda * 0.5, x1: p[0] + celda * 0.5, y0: p[1] - celda * 0.85, y1: p[1] + celda * 0.45 });
export const cruzan = (a, b, holgura = 0) => a.x0 < b.x1 + holgura && a.x1 > b.x0 - holgura && a.y0 < b.y1 + holgura && a.y1 > b.y0 - holgura;
export const AIRE = 6; // separación mínima entre una tarjeta y los botones fijos

// datos: { W, H, margen: {arriba, abajo, izq, der}, celda, puntos: [[x, y]…], medir(disp) → [ancho, alto], marcas: [[x, y]…],
//          unidades: [[x, y]…], fijos: [{x0, y0, x1, y1}…], protegidos: [[x, y]…], menu: boolean }
// Devuelve { x, y, w, h, lado, disp, pena } (esquina de arriba a la izquierda, tamaño, lado de la unidad en que queda y forma).
export function elegirPosicion(d) {
  const { W, H, margen: m, celda, puntos, medir, marcas = [], unidades = [], fijos = [], menu = false, tarjeta = false } = d;
  const protegidos = (d.protegidos ?? []).filter(Boolean).map((p) => cuerpoDe(p, celda));
  const cuerpos = unidades.map((p) => cuerpoDe(p, celda));
  const [P] = puntos;
  const k = celda * 0.62;
  const U = puntos.length === 1 ? cuerpoDe(P, celda) : null;
  // Candidatos: { lado, disp, w, h, x, y } con (x, y) la esquina de arriba a la izquierda antes de ajustar a la pantalla.
  const cand = [];
  if (!U) {
    const cx = puntos.reduce((a, p) => a + p[0], 0) / puntos.length, cy = puntos.reduce((a, p) => a + p[1], 0) / puntos.length;
    const minY = Math.min(...puntos.map((p) => p[1])), maxY = Math.max(...puntos.map((p) => p[1]));
    const minX = Math.min(...puntos.map((p) => p[0])), maxX = Math.max(...puntos.map((p) => p[0]));
    const [w, h] = medir('col');
    for (const [x, y] of [[cx - w / 2, cy - h / 2], [cx - w / 2, minY - celda - h], [cx - w / 2, maxY + k], [minX - k - w, cy - h / 2], [maxX + k, cy - h / 2]]) cand.push({ lado: '', disp: 'col', x, y, w, h });
  } else {
    const hueco = menu ? 10 : 6;
    for (const lado of ['derecha', 'izquierda', 'arriba', 'abajo']) {
      const vertical = lado === 'arriba' || lado === 'abajo';
      let disp = menu ? (vertical ? 'fila' : 'col') : 'col';
      let [w, h] = medir(disp);
      // Una fila que no cabe en el ancho de la pantalla pasa a dos columnas y, si tampoco cabe, a una (pantallas muy estrechas o con zoom).
      if (menu) for (const siguiente of vertical ? ['rejilla', 'col'] : ['rejilla']) { if (w <= W - m.izq - m.der) break; disp = siguiente; [w, h] = medir(disp); }
      const x = lado === 'derecha' ? U.x1 + hueco : lado === 'izquierda' ? U.x0 - hueco - w : P[0] - w / 2;
      const y = lado === 'arriba' ? U.y0 - hueco - h : lado === 'abajo' ? U.y1 + hueco : P[1] - h / 2;
      cand.push({ lado, disp, w, h, x, y });
    }
    // Variantes del menú en dos columnas a los lados (por si la columna no deja sitio), con menos preferencia.
    if (menu) for (const lado of ['derecha', 'izquierda']) {
      const [w, h] = medir('rejilla');
      cand.push({ lado, disp: 'rejilla', w, h, x: lado === 'derecha' ? U.x1 + hueco : U.x0 - hueco - w, y: P[1] - h / 2 });
    }
  }
  // Tarjeta de datos de una unidad elegida: además de los cuatro lados prueba la versión compacta de cada sitio y se acopla al borde de
  // arriba (bajo el rótulo del turno) o de abajo, donde suele haber menos casillas marcadas.
  if (tarjeta) {
    const base = cand.slice();
    for (const cd of base) { const [w, h] = medir('compacta'); cand.push({ ...cd, disp: 'compacta', w, h, extra: 4, x: cd.lado === 'izquierda' ? cd.x + cd.w - w : cd.x, y: cd.lado === 'arriba' ? cd.y + cd.h - h : cd.y }); }
    for (const disp of ['col', 'compacta']) {
      const [w, h] = medir(disp);
      for (const f of [0, 0.25, 0.5, 0.75, 1]) for (const y of [m.arriba, H - m.abajo - h]) cand.push({ lado: '', disp, w, h, x: m.izq + f * (W - m.izq - m.der - w), y, extra: disp === 'compacta' ? 4 : 0 });
    }
  }
  let mejor = null;
  cand.forEach((cd, i) => {
    const { w, h } = cd;
    // Se ajusta a la pantalla; si queda sobre un botón fijo, se corre hasta el lado más cercano que lo deje libre.
    let x = Math.max(m.izq, Math.min(W - m.der - w, cd.x)), y = Math.max(m.arriba, Math.min(H - m.abajo - h, cd.y));
    for (let vuelta = 0; vuelta < 3; vuelta++) {
      const q = fijos.find((f) => cruzan({ x0: x, x1: x + w, y0: y, y1: y + h }, f, AIRE));
      if (!q) break;
      const opciones = [[q.x0 - AIRE - w, y], [q.x1 + AIRE, y], [x, q.y0 - AIRE - h], [x, q.y1 + AIRE]]
        .filter(([ox, oy]) => ox >= m.izq && ox + w <= W - m.der && oy >= m.arriba && oy + h <= H - m.abajo)
        .sort((a, b) => Math.abs(a[0] - x) + Math.abs(a[1] - y) - Math.abs(b[0] - x) - Math.abs(b[1] - y));
      if (!opciones.length) break;
      [x, y] = opciones[0];
    }
    const r = { x0: x, x1: x + w, y0: y, y1: y + h };
    const ancho = { x0: x - celda * 0.3, y0: y - celda * 0.3, x1: x + w + celda * 0.3, y1: y + h + celda * 0.3 };
    const dentro = (p) => p[0] >= ancho.x0 && p[0] <= ancho.x1 && p[1] >= ancho.y0 && p[1] <= ancho.y1;
    let pena = i * (menu ? 6 : 2) + (Math.abs(x - cd.x) + Math.abs(y - cd.y)) / 12;
    pena += marcas.filter(dentro).length * (tarjeta ? 150 : 14) + (cd.extra ?? 0);
    if (U) { if (cruzan(r, U)) pena += 2000; } else pena += puntos.filter(dentro).length * 80;
    pena += protegidos.filter((b) => cruzan(r, b)).length * 220;
    pena += cuerpos.filter((b) => cruzan(r, b)).length * 30;
    pena += fijos.filter((f) => cruzan(r, f, AIRE)).length * 400;
    if (!mejor || pena < mejor.pena) mejor = { x, y, w, h, pena, lado: cd.lado, disp: cd.disp };
  });
  return mejor;
}

// Dónde va la punta del menú (la que señala a la unidad): distancia a lo largo del borde que mira a la unidad, siempre con
// 22 px de margen a las esquinas, y si la unidad está fuera de la pantalla no hay punta.
export function puntaDelMenu(sel, P, { W, H, margenArriba = 0 }) {
  const visible = P[0] > 0 && P[0] < W && P[1] > margenArriba - 20 && P[1] < H;
  const alLado = sel.lado === 'derecha' || sel.lado === 'izquierda';
  const sobre = alLado ? P[1] - sel.y : P[0] - sel.x;
  const largo = alLado ? sel.h : sel.w;
  return { lado: visible ? sel.lado : '', pos: Math.round(Math.max(22, Math.min(Math.max(22, largo - 22), sobre))) };
}

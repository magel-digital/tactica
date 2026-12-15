// Muros que se ven igual en horizontal que en vertical. El mapa es una cuadrícula vista de frente (columna → x, fila → y), así que un tramo en horizontal enseña su fachada y uno en
// vertical (que se aleja hacia abajo) enseña una pieza estrecha: la rodaja central del dibujo (`muro-lado`) repetida para cubrir la casilla. Donde un tramo cambia de eje (esquina,
// T, cruce) se pone un pilar o torreón (`muro-pilar`) y la fachada se recorta hacia el lado donde sigue el muro, sin huecos ni solapes raros.
// Para quién: mapa-vista.js y las pruebas. Módulo: vista · ciudad (sin DOM, no toca la partida).

export const esTramoDeMuro = (e) => e.tipo === 'empalizada' || e.tipo === 'puerta';

const hayTramo = (edificios, e, df, dc) => edificios.some((o) => o !== e && esTramoDeMuro(o) && o.bando === e.bando && o.fila === e.fila + df && o.columna === e.columna + dc && (o.terminado || o.recuerdo));

// Vecinos del mismo bando (terminados o ya vistos como recuerdo) en las cuatro direcciones.
export function vecinosDeMuro(edificios, e) {
  return { norte: hayTramo(edificios, e, -1, 0), sur: hayTramo(edificios, e, 1, 0), este: hayTramo(edificios, e, 0, 1), oeste: hayTramo(edificios, e, 0, -1) };
}

// Cómo se dibuja el tramo `e`:
//  - forma: 'solo' (sin vecinos), 'horizontal' (solo vecinos a los lados), 'vertical' (solo arriba o abajo), 'esquina' (un lado y uno vertical), 'T' (tres vecinos) o 'cruce' (cuatro).
//  - frente: se pinta la fachada (en 'vertical' no: ahí va la rodaja `lado`; la puerta siempre pinta su fachada).
//  - recorte: 'izquierda' | 'derecha' | null: qué mitad de la fachada se enseña (en una esquina, solo la que mira al muro horizontal).
//  - pilar: si lleva pilar o torreón encima (esquinas, T, cruces).
//  - ladoAbajo: cuántas veces hay que repetir la rodaja (en casillas hacia abajo) para tapar el hueco con el tramo de abajo; [] si no hay tramo debajo.
export function formaDeMuro(edificios, e, altoRelativo = 0.5) {
  if (!esTramoDeMuro(e)) return null;
  const v = vecinosDeMuro(edificios, e);
  const lados = v.este || v.oeste, vertical = v.norte || v.sur;
  const n = Number(v.norte) + Number(v.sur) + Number(v.este) + Number(v.oeste);
  const forma = n === 0 ? 'solo' : !vertical ? 'horizontal' : !lados ? 'vertical' : n === 2 ? 'esquina' : n === 3 ? 'T' : 'cruce';
  const pilar = forma === 'esquina' || forma === 'T' || forma === 'cruce';
  const recorte = !pilar || (v.este && v.oeste) ? null : v.este ? 'derecha' : 'izquierda';
  const frente = forma !== 'vertical' || e.tipo === 'puerta';
  // Cada copia de la rodaja se separa algo menos que su alto, para que se solapen y no queden rendijas entre ellas.
  const paso = Math.max(0.12, Math.min(0.5, altoRelativo * 0.8));
  const ladoAbajo = [];
  if (v.sur) { const copias = Math.ceil(1 / paso - 1e-9); for (let i = 1; i < copias; i += 1) ladoAbajo.push(Math.round((i / copias) * 1000) / 1000); }
  return { forma, frente, recorte, pilar, ladoAbajo, vecinos: v };
}

// Compatibilidad con el parche anterior: cuánto bajar cada copia de relleno (media casilla si hay tramo debajo).
export function rellenosDeMuro(edificios, e) {
  if (!esTramoDeMuro(e)) return [];
  return hayTramo(edificios, e, 1, 0) ? [0.5] : [];
}

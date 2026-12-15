// v 13-34: CANCELAR TRABAJOS de un edificio uno a uno (o todos). Sirve para los dos sitios donde vive una cola:
//  - edificios militares y del culto: `e.entrena` (el que se hace ahora) y `e.cola` (los que esperan), todos ya pagados;
//  - el edificio principal: `e.produccion` (el obrero que se crea ahora) y `e.colaObreros` (lista de tipos que esperan, ya pagados).
// Los trabajos se numeran en orden: 0 es el que se está haciendo y 1, 2… los que esperan. Cancelar el 0 hace que empiece el siguiente, sin cobrar de nuevo y sin cambiar el orden.
// Siempre se devuelve exactamente lo pagado: ni una unidad pagada y perdida ni recursos de más.
import { UNIDADES } from './datos.js';
import { recursosDe, casillaLibreCerca, crearUnidad } from './estado.js';
import { costePagadoDe } from './economia.js';

const falla = (texto) => { throw new Error(texto); };

// Los trabajos del edificio en orden: [{ tipo, directo, de, pagado }]. Vacío si no hace nada.
export function trabajosDe(e) {
  if (e.entrena) return [e.entrena, ...(e.cola ?? [])].map((it) => ({ tipo: it.tipo, directo: !!it.directo, de: it.de ?? 'aldeano', item: it }));
  if (e.produccion) return [{ tipo: e.produccion.tipo, directo: true, de: null, produccion: true }, ...(e.colaObreros ?? []).map((t) => ({ tipo: t, directo: true, de: null, produccion: true }))];
  return [];
}

// Busca `n` casillas libres junto al edificio, sin tocar nada (se reservan un momento con unidades falsas). Devuelve cuántas ha encontrado.
function casillasLibres(estado, e, n) {
  const reservas = [];
  try {
    for (let i = 0; i < n; i += 1) {
      const sitio = casillaLibreCerca(estado, e);
      if (!sitio) break;
      const r = { fila: sitio[0], columna: sitio[1], bando: '__reserva' };
      estado.unidades.push(r); reservas.push(r);
    }
  } finally { for (const r of reservas) estado.unidades.splice(estado.unidades.indexOf(r), 1); }
  return reservas.length;
}

// Cancela los trabajos con esos números (`indices`: lista; null = todos). `tipoEsperado`: si viene, el trabajo único cancelado debe ser de esa unidad (por si la cola ha cambiado entre el toque y la orden).
export function cancelarTrabajos(estado, e, indices, tipoEsperado = null) {
  const lista = trabajosDe(e);
  if (!lista.length && !(indices === null && e.repetir)) // sin trabajos pagados solo se puede anular un «seguir reclutando» pendiente
    falla('No hay nada que cancelar.');
  const quitar = new Set(indices === null ? lista.map((_, i) => i) : indices);
  for (const i of quitar) if (!Number.isInteger(i) || i < 0 || i >= lista.length) falla('Ese trabajo ya no está en la cola.');
  if (tipoEsperado && quitar.size === 1 && lista[[...quitar][0]].tipo !== tipoEsperado) falla('La cola ha cambiado: mira de nuevo qué quieres cancelar.');
  const rec = recursosDe(estado, e.bando);
  const sueltos = lista.filter((t, i) => quitar.has(i) && !t.directo); // un obrero o soldado que entró a entrenar: vuelve a salir
  if (sueltos.length && casillasLibres(estado, e, sueltos.length) < sueltos.length) falla('No hay sitio libre junto al edificio para que salga el obrero.');
  if (e.entrena) { // militares y culto
    for (const i of quitar) for (const [r, n] of Object.entries(costePagadoDe(lista[i].item))) rec[r] += n;
    const quedan = lista.filter((_, i) => !quitar.has(i)).map((t) => t.item);
    e.entrena = quedan[0] ?? null; // el siguiente empieza
    e.cola = quedan.slice(1);
    for (const t of sueltos) { const sitio = casillaLibreCerca(estado, e); const o = crearUnidad(estado, t.de, e.bando, sitio); o.movido = true; o.actuado = true; }
  } else { // edificio principal
    for (const i of quitar) for (const [r, n] of Object.entries(UNIDADES[lista[i].tipo].coste)) rec[r] += n;
    const quedan = lista.filter((_, i) => !quitar.has(i)).map((t) => t.tipo);
    const antes = e.produccion;
    e.produccion = quedan.length ? { tipo: quedan[0], restante: quitar.has(0) ? UNIDADES[quedan[0]].turnos : antes.restante } : null;
    if (quedan.length > 1) e.colaObreros = quedan.slice(1); else delete e.colaObreros;
    if (!quedan.length || indices === null) { e.repetir = null; e.cuantos = 0; } // lo que quedaba por encargar con «seguir reclutando» (sin pagar aún) también se anula
  }
  return quitar.size;
}

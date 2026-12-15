// Cuentas de la pantalla de la ciudad mexica que NO necesitan navegador (se prueban con node): el deslizamiento continuo de las figuras, los límites de la cámara,
// qué se elige al tocar, el reparto de la población y las acciones de la tarjeta de cada edificio. Para quién: quien juega (móvil) y las pruebas `ciudad-f14p-*`.
// Módulo: Conquista · ciudad mexica (pantalla, fase 14). No dibuja nada ni toca el DOM; lee las reglas solo por su puerta pública.

import * as R from '../../conquista/ciudad/index.js';
import { TIRAS_CULTOS } from './cultos-tiras.js';

const { EDIFICIOS, UNIDADES, ENTRENAMIENTO, MEJORAS, POBLACION, PRODUCCION, EDADES_JUGABLES, RECURSOS, NOMBRE_RECURSO, MERCADO } = R;

// ---------------------------------------------------------------
// 1. Deslizamiento continuo
// ---------------------------------------------------------------
// Un deslizamiento es { pts: [[f, c]…], cum: [0, …], total, t0, dur }. La figura recorre el camino a velocidad constante (por longitud, no por tramos) durante `dur` ms.
export function crearDeslize(pts, t0, dur) {
  const cum = [0];
  for (let i = 1; i < pts.length; i += 1) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, cum, total: cum[cum.length - 1], t0, dur: Math.max(1, dur) };
}
// Dónde está la figura en el instante `ahora`: [f, c] (fracciones de casilla) y si ya ha llegado.
export function posicionDeslize(d, ahora) {
  const k = Math.min(1, Math.max(0, (ahora - d.t0) / d.dur));
  if (d.total <= 1e-9 || k >= 1) return { f: d.pts[d.pts.length - 1][0], c: d.pts[d.pts.length - 1][1], llegado: k >= 1 };
  const s = k * d.total;
  let i = 1; while (i < d.cum.length - 1 && d.cum[i] < s) i += 1;
  const seg = d.cum[i] - d.cum[i - 1] || 1, u = (s - d.cum[i - 1]) / seg;
  const [f0, c0] = d.pts[i - 1], [f1, c1] = d.pts[i];
  return { f: f0 + (f1 - f0) * u, c: c0 + (c1 - c0) * u, llegado: false };
}
// Lo que le queda por recorrer a un deslizamiento: la posición de ahora y los puntos que faltan.
export function restoDeDeslize(d, ahora) {
  const p = posicionDeslize(d, ahora);
  if (p.llegado) return [[p.f, p.c]];
  const s = Math.min(1, Math.max(0, (ahora - d.t0) / d.dur)) * d.total;
  let i = 1; while (i < d.cum.length - 1 && d.cum[i] < s) i += 1;
  return [[p.f, p.c], ...d.pts.slice(i)];
}
// Llega un pulso nuevo: la figura sigue desde donde está, termina lo que le quedaba y sigue por el camino nuevo, todo repartido en lo que dura el pulso (con un 6 % de
// colchón para que no llegue antes de que empiece el siguiente). Así no hay parones entre pulso y pulso ni saltos.
export function encadenarDeslize(anterior, desde, camino, ahora, ms, colchon = 1.06) {
  let pts = [desde, ...camino];
  if (anterior) {
    const resto = restoDeDeslize(anterior, ahora), fin = anterior.pts[anterior.pts.length - 1];
    if (Math.abs(fin[0] - desde[0]) < 1e-6 && Math.abs(fin[1] - desde[1]) < 1e-6) pts = [...resto, ...camino];
    else pts = [resto[0], desde, ...camino]; // no enlazaba: sigue desde donde está hasta el origen nuevo
  }
  const d = crearDeslize(pts, ahora, ms * colchon);
  return d.total > 1e-9 ? d : null;
}

// ---------------------------------------------------------------
// 2. Cámara: cuánto se puede subir y bajar el mapa para sacar cualquier casilla de debajo de los menús
// ---------------------------------------------------------------
// Devuelve el mínimo y el máximo del centro de la cámara en filas. `insetArriba` / `insetAbajo`: píxeles que tapan las barras. Con 0 y 0 es el borde del mapa justo en el borde de la pantalla.
export function limitesVerticales({ H, zoom, filas, insetArriba = 0, insetAbajo = 0, holgura = 0 }) {
  return { min: -holgura + (H / 2 - insetArriba) / zoom, max: filas + holgura - (H / 2 - insetAbajo) / zoom };
}
// Dónde poner el centro de la cámara para que una casilla (por su fila) quede en la zona libre entre los menús. Si ya está dentro, devuelve null.
export function centroParaVer({ fila, columna, camX, camY, W, H, zoom, insetArriba, insetAbajo }) {
  const margen = Math.max(24, zoom * 0.6);
  const y = (fila + 0.5 - camY) * zoom + H / 2, x = (columna + 0.5 - camX) * zoom + W / 2;
  const lo = insetArriba + margen * 0.5, hi = H - insetAbajo - margen;
  const fuera = y > hi || y < lo || x < 24 || x > W - 24;
  if (!fuera) return null;
  const objY = y > hi || y < lo ? (lo + hi) / 2 : y;
  return { x: x < 24 || x > W - 24 ? columna + 0.5 : camX, y: fila + 0.5 - (objY - H / 2) / zoom };
}

// ---------------------------------------------------------------
// 3. Qué se toca
// ---------------------------------------------------------------
// Entrada: el punto tocado (x, y en píxeles del mapa), el zoom, las unidades dibujadas { id, f, c, cx, cy } (cx, cy: el centro de la figura en pantalla, ya con su deslizamiento),
// los dibujos de edificios { x0, x1, y0, y1, o, f, c }, la unidad ya elegida, si la casilla tocada está marcada (mover, atacar, obra…), si hay un modo de dar orden abierto
// (construir, entrenar…) y la casilla que cae bajo el dedo. Devuelve { f, c, unidad? } o null (entonces vale la casilla).
export function radioDeToque(zoom) { return Math.max(22, zoom * 0.45); } // 44 px de zona como mínimo
export function elegirToque({ x, y, zoom, unidades = [], edificios = [], seleccionada = null, celdaMarcada = false, modo = false, celda = null }) {
  const radio = radioDeToque(zoom);
  const aqui = celda ? unidades.filter((u) => u.f === celda[0] && u.c === celda[1]) : [];
  const cerca = unidades.filter((u) => Math.hypot(x - u.cx, (y - u.cy) * 0.85) <= radio);
  // Una casilla marcada (a donde se puede mover, atacar o construir) manda sobre una figura que pasa cerca, salvo que la figura esté en ella.
  const lista = (celdaMarcada ? aqui : [...new Map([...cerca, ...aqui].map((u) => [u.id, u])).values()])
    .sort((a, b) => Math.hypot(x - a.cx, y - a.cy) - Math.hypot(x - b.cx, y - b.cy));
  if (lista.length) {
    let elegida = lista[0];
    const i = lista.findIndex((u) => u.id === seleccionada);
    if (i >= 0 && lista.length > 1) elegida = lista[(i + 1) % lista.length]; // varias juntas: tocar otra vez alterna
    return { f: elegida.f, c: elegida.c, unidad: elegida.id };
  }
  if (!modo && !celdaMarcada) {
    const dentro = edificios.filter((e) => x >= e.x0 && x <= e.x1 && y >= e.y0 && y <= e.y1).sort((a, b) => b.o - a.o)[0];
    if (dentro && !(celda && celda[0] === dentro.f && celda[1] === dentro.c)) return { f: dentro.f, c: dentro.c };
  }
  return null;
}

// ---------------------------------------------------------------
// 4. Población
// ---------------------------------------------------------------
// El reparto para el desplegable. Usa `desglosePoblacion` de las reglas; si algún día no existiera, lo calcula con lo que sí hay (única función que habría que sustituir).
export function desglosePoblacionPantalla(estado, bando) {
  if (typeof R.desglosePoblacion === 'function') return R.desglosePoblacion(estado, bando);
  const unidades = R.unidadesDe(estado, bando), actual = R.poblacion(estado, bando), maxima = R.topePoblacion(estado, bando);
  const casas = estado.edificios.filter((e) => e.bando === bando && e.tipo === 'casa' && e.terminado).length;
  const porCasa = Array.isArray(POBLACION?.casa) ? POBLACION.casa[Math.max(0, R.edadDe(estado, bando) - 1)] : (POBLACION?.porCasa ?? 0);
  const deCasas = casas * porCasa;
  return { actual, maxima, techo: POBLACION?.techo?.[R.edadDe(estado, bando) - 1] ?? maxima, obreros: unidades.filter(R.esAldeano).length, soldados: unidades.filter(R.esSoldado).length, enEntrenamiento: actual - unidades.length, dePrincipal: Math.max(0, maxima - deCasas), deCasas, casas };
}
// Cómo se pinta el contador: 'lleno' (rojo) al llegar al máximo, 'justo' (ámbar) a una plaza de llenarse, 'normal' en los demás casos.
// Con `techo` (el de la edad): ámbar al llegar al máximo de ahora (aún se puede subir con casas) y rojo cuando ese máximo ya es el techo de la edad.
export function claseDePoblacion(actual, maxima, techo = null) {
  if (actual >= maxima) return techo == null || maxima >= techo ? 'lleno' : 'justo';
  if (maxima - actual <= 1) return 'justo';
  return 'normal';
}
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
// Las líneas del desplegable (texto llano).
export function lineasDePoblacion(d) {
  const l = [
    ['Obreros', String(d.obreros)],
    ['Soldados', String(d.soldados)],
    ['En entrenamiento', String(d.enEntrenamiento)],
  ];
  const origen = [`edificio principal ${d.dePrincipal}`, d.casas ? `${plural(d.casas, 'casa', 'casas')} ${d.deCasas}` : 'sin casas todavía'];
  const final = d.maxima >= d.techo ? `Has llegado al tope de esta edad (${d.techo}). Sube de edad para tener más sitio.` : 'Construye casas para subirlo';
  return { filas: l, maximo: `Máximo ${d.maxima}: ${origen.join(' + ')}`, techo: d.techo != null ? `Techo de esta era: ${d.techo}` : '', consejo: final };
}

// ---------------------------------------------------------------
// 5. Tarjeta de un edificio: de un vistazo qué es, qué da y qué se puede hacer
// ---------------------------------------------------------------
const USO = {
  principal: 'Crea obreros, guarda lo recogido y sube tu ciudad de edad.',
  casa: 'Da sitio para más gente.',
  milpa: 'Da comida si tiene un obrero asignado.',
  corral: 'Cría solo; un obrero recoge lo que guarda.',
  guerreros: 'Aquí se crea la tropa de combate cuerpo a cuerpo.',
  puesto: 'Aquí se crean los tiradores que también cazan.',
  dardos: 'Aquí se crean tiradores de largo alcance.',
  cuadra: 'Aquí se crea la caballería.',
  molino: 'Aquí se entrega la cosecha de los campos y rinde más que en el granero.',
  empalizada: 'Cierra el paso a todos, también a los tuyos: para salir hace falta una puerta.',
  puerta: 'Los tuyos pasan por ella; el rival tiene que derribarla.',
  atalaya: 'Dispara sola al enemigo que tenga a tiro.',
  mina: 'Saca mineral (y cobre u oro más adelante) si hay un obrero pegado.',
  mercado: 'Cambia un recurso por otro.',
  templo: 'Aquí se crea al sanador y se cura a los de al lado.',
  magia: 'Aquí se crea la unidad mágica y se compran las mejoras de magia.',
  granero: 'Aquí se entrega la comida (caza, cosecha y pesca).',
  lenera: 'Aquí se entrega la madera.',
  canteria: 'Aquí se entrega la piedra.',
};
export const usoDeEdificio = (tipo) => USO[tipo] ?? (EDIFICIOS[tipo]?.cuenta ?? '').split(/(?<=\.)\s/)[0];

// Lo que da un edificio sin acciones, en una frase corta. `porMinuto`: pasa «por turno» a «por minuto» en tiempo real (si es null, se deja por turno).
export function lineaQueDa(estado, e, porMinuto = null) {
  const da = (n, que) => (porMinuto ? `+${porMinuto(n)} de ${que} por minuto` : `+${n} de ${que} por turno`);
  if (!e.terminado) return 'Cuando termine la obra empezará a dar lo suyo.';
  switch (e.tipo) {
    case 'casa': { const i = Math.min(Math.max(R.edadDe(estado, e.bando), 1), (POBLACION?.casa ?? []).length || 1) - 1; return `+${Array.isArray(POBLACION?.casa) ? POBLACION.casa[i] : (POBLACION?.porCasa ?? 2)} de población`; }
    case 'milpa': return da(R.comidaDeMilpa(estado, e), 'comida');
    case 'corral': return da(R.comidaDeCorral(estado, e), 'comida');
    case 'mina': return `${da(PRODUCCION?.yacimiento ?? 0, NOMBRE_RECURSO?.mineral ?? 'mineral')} con un obrero pegado (en el cobre, +${PRODUCCION?.cobre ?? 0})`;
    case 'mercado': return `Cambia ${MERCADO.lote} de un recurso por ${R.recibeDelMercado(estado, e.bando)} de otro`;
    case 'templo': return 'Cura despacio a tus unidades pegadas a él';
    case 'atalaya': { const d = typeof R.datosAtalaya === 'function' ? R.datosAtalaya(estado, e.bando) : null; return d ? `Alcance ${d.alcance} casillas · daño ${d.dano} por disparo` : 'Dispara sola a quien entre en su alcance'; }
    case 'empalizada': return 'Frena al rival: hay que derribarla para pasar';
    case 'granero': case 'lenera': case 'canteria': return 'Los obreros que recogen cerca ahorran viajes';
    default: return '';
  }
}

const turnosTxt = (n) => `${n} turno${n === 1 ? '' : 's'}`;
// Lista de acciones de la tarjeta de un edificio TUYO y terminado. Cada una: { acc, datos, titulo, sub, motivo, icono: {tipo:'glifo'|'tropa'|'edificio', valor}, info, grupo: 'principal'|'mas' }.
// Máximo 4 principales (botones grandes); lo demás (mejoras, cancelar) va en «más». `activo`: se pueden dar órdenes ahora.
export function accionesDeEdificio(estado, J, e, { activo = true, confirmaDesmantelar = null } = {}) {
  const out = [];
  if (!e.terminado || e.bando !== J || !activo) return out;
  const edad = R.edadDe(estado, J);
  const P = (a) => out.push({ grupo: 'principal', ...a });
  const M = (a) => out.push({ grupo: 'mas', ...a });
  if (e.tipo === 'principal') {
    const pob = estado.jugadores[J];
    const motObrero = e.produccion ? R.motivoNoEncolar(estado, e, 'aldeano') : R.motivoNoReclutar(estado, e, 'aldeano'); // v 13-33: ya creando, cada toque añade uno a la cola
    P({ acc: 'reclutar', datos: { u: 'aldeano', n: 1 }, titulo: R.aldeanoTransformado(estado, J) ? `Crear ${R.aldeanoTransformado(estado, J).nombre.toLowerCase()}` : 'Crear obrero', sub: `${R.costeTexto(UNIDADES.aldeano.coste)} · ${turnosTxt(UNIDADES.aldeano.turnos)}`, motivo: motObrero, icono: { tipo: 'tropa', valor: 'aldeano' }, info: 'Un obrero nuevo: recoge y construye.' });
    P({ acc: 'reclutar', datos: { u: 'aldeano', n: 3 }, titulo: 'Tres obreros', sub: `${R.costeTexto(UNIDADES.aldeano.coste)} cada uno`, motivo: motObrero, icono: { tipo: 'tropa', valor: 'aldeano' }, info: 'Tres obreros seguidos, uno tras otro.' });
    if (pob.culto && pob.edad >= R.RITUAL.edadMinima && !pob.convertido && R.principal(estado, J)?.id === e.id) { // el ritual de conversión del culto
      const cu = R.CULTOS[pob.culto], rit = R.ritualDe(pob.culto);
      P({ acc: 'ritual', datos: {}, titulo: pob.ritual ? 'Ritual en marcha' : `Ritual: ${rit.nombre ?? cu.nombre}`, sub: pob.ritual ? `quedan ${Math.ceil(pob.ritual.restante * 1.5)} s` : `${R.costeRitualTexto(pob.culto)} · ${Math.round(rit.pulsos * 1.5)} s`, motivo: R.motivoNoRitual(estado, J), icono: { tipo: 'glifo', valor: '✦' }, info: `${rit.resumen ? `${rit.resumen} ` : ''}Al terminar, tu civilización se transforma (obreros, soldados y ciudad cambian): ${rit.conversionTexto ?? cu.conversionTexto ?? 'un extra para siempre'}. ${cu.usoTexto ? cu.usoTexto + ' ' : ''}Si el rival derriba el edificio del culto antes de que acabe, se corta y pierdes parte del coste.` });
    }
    if (!pob.avance && pob.edad < EDADES_JUGABLES && R.principal(estado, J)?.id === e.id) { // la segunda base no sube de edad: se sube desde la primera
      const AVANCE_EDAD = R.avanceDe(pob.edad);
      P({ acc: 'avanzar', datos: {}, titulo: `Subir a ${R.nombreEdad(pob.edad + 1)}`, sub: `${R.costeTexto(R.costeDeAvance(estado, J))} · ${turnosTxt(AVANCE_EDAD.turnos)}`, motivo: R.motivoNoAvanzar(estado, J), icono: { tipo: 'glifo', valor: '★' }, info: `Te lleva a la ${R.nombreEdad(pob.edad + 1)}. Pide ${AVANCE_EDAD.requisitos.map((t) => EDIFICIOS[t].etiqueta).join(' y ')} terminadas; todos tus edificios cambian a su dibujo nuevo a la vez.` });
    }
    if (estado.vivo) { // v 13-23: obreros que defienden la ciudad (los de dentro, contra los enemigos de dentro) y vuelta al trabajo
      const peleando = estado.unidades.some((u) => u.bando === J && u.lucha), hay = R.enemigosEnCiudad(estado, J).length > 0;
      if (peleando) P({ acc: 'trabajo', datos: {}, titulo: 'Volver al trabajo', sub: 'los obreros dejan de pelear', motivo: '', icono: { tipo: 'glifo', valor: '⛏' }, info: 'Los obreros que pelean vuelven a lo que hacían.' });
      else (hay ? P : M)({ acc: 'armas', datos: {}, titulo: '¡A las armas!', sub: 'los obreros de dentro pelean', motivo: hay ? '' : 'No hay enemigos dentro de la ciudad.', icono: { tipo: 'glifo', valor: '⚔' }, info: 'Los obreros que están en la ciudad van contra el enemigo que haya dentro, sin salir. Pegan poco: sirven para ayudar. Vuelven solos a lo suyo al acabar.' });
    }
    if (estado.vivo && R.bonoDe(estado, J, 'guarnicionPrincipal')) { // v 13-25: Guarnición
      const dentro = e.guarnicion?.length ?? 0;
      M({ acc: 'refugiar', datos: { e: e.id }, titulo: 'Refugiar aldeanos', sub: `dentro ${dentro}/6`, motivo: dentro >= 6 ? 'Ya está lleno.' : '', icono: { tipo: 'glifo', valor: '⌂' }, info: 'Los obreros de la ciudad se meten en el edificio (hasta 6): no trabajan ni reciben daño, y cada uno suma un disparo flojo.' });
      if (dentro) M({ acc: 'salir', datos: { e: e.id }, titulo: 'Que salgan', sub: `${dentro} dentro`, motivo: '', icono: { tipo: 'glifo', valor: '↦' }, info: 'Los obreros refugiados salen junto al edificio, sin tarea.' });
    }
    P({ acc: 'reunion', datos: {}, titulo: pob.reunion ? 'Cambiar punto' : 'Punto de reunión', sub: 'adónde van los nuevos', motivo: '', icono: { tipo: 'glifo', valor: '⚑' }, info: 'Toca después una reserva o una casilla: los obreros nuevos irán allí.' });
  }
  if (e.tipo === 'empalizada' || e.tipo === 'puerta') { // fase 16: torre y puerta sobre un tramo, y mejora del muro (no es automática: se encarga, cuesta y tarda)
    const res = R.resumenMejoraMuro(estado, e), niv = R.nivelDe(estado, e);
    if (e.tipo === 'empalizada') {
      P({ acc: 'sobre-muro', datos: { t: 'atalaya' }, titulo: 'Torre sobre este tramo', sub: `${R.costeTexto(R.costeDeEdificio(estado, J, 'atalaya', true))} · ${turnosTxt(R.trabajoDeEdificio(estado, J, 'atalaya', true))} (rebajada: ya hay cimiento)`, motivo: R.motivoNoConstruir(estado, J, 'atalaya', true), icono: { tipo: 'edificio', valor: 'atalaya' }, info: 'Cambia este tramo por una torre. Sigue cerrando el paso y dispara.' });
      P({ acc: 'sobre-muro', datos: { t: 'puerta' }, titulo: 'Puerta en este tramo', sub: `${R.costeTexto(R.costeDeEdificio(estado, J, 'puerta'))} · ${turnosTxt(R.trabajoDeEdificio(estado, J, 'puerta'))}`, motivo: R.motivoNoConstruir(estado, J, 'puerta'), icono: { tipo: 'edificio', valor: 'puerta' }, info: 'Los tuyos pasan por ella; el rival tiene que derribarla.' });
    }
    const plan = res.tramo;
    P({ acc: 'mejorar-muro', datos: { todo: 0 }, titulo: e.mejora ? 'Mejorando…' : 'Mejorar este tramo', sub: plan ? `a nivel ${plan.hasta} · ${R.costeTexto(plan.coste)} · ${turnosTxt(plan.turnos)}` : e.mejora ? `a nivel ${e.mejora.aNivel}` : niv >= edad ? 'ya está al nivel de tu edad' : 'en marcha', motivo: plan ? R.faltaTexto(estado, J, plan.coste) : '', icono: { tipo: 'glifo', valor: '⬆' }, info: 'El muro no sube solo de nivel al avanzar de edad: hay que encargarlo.' });
    if (res.toda.n > 1 || (res.toda.n === 1 && !plan)) P({ acc: 'mejorar-muro', datos: { todo: 1 }, titulo: 'Mejorar toda la muralla', sub: `${res.toda.n} tramos · ${R.costeTexto(res.toda.coste)}`, motivo: res.toda.n ? '' : 'ya está toda al nivel de tu edad', icono: { tipo: 'glifo', valor: '⬆⬆' }, info: 'Se paga lo que se pueda, empezando por este tramo.' });
  }
  if (e.tipo === 'mercado') { // fase 15: cuatro botones grandes («Conseguir X»: se paga con el recurso del que más tienes) y los doce cambios posibles en «más»
    const rec = estado.jugadores[J].recursos, recibe = R.recibeDelMercado(estado, J);
    for (const r of RECURSOS) {
      const da = RECURSOS.filter((x) => x !== r).sort((a, b) => rec[b] - rec[a])[0];
      P({ acc: 'comerciar', datos: { da, r }, titulo: `Conseguir ${NOMBRE_RECURSO[r]}`, sub: `${recibe} a cambio de ${MERCADO.lote} de ${NOMBRE_RECURSO[da]}`, motivo: R.motivoNoComerciar(estado, e, da, r), icono: { tipo: 'glifo', valor: '⇄' }, info: `Entregas ${MERCADO.lote} de ${NOMBRE_RECURSO[da]} y recibes ${recibe} de ${NOMBRE_RECURSO[r]}. Con «Trueque justo» recibes más.` });
    }
    for (const da of RECURSOS) for (const r of RECURSOS) if (da !== r) M({ acc: 'comerciar', datos: { da, r }, titulo: `${NOMBRE_RECURSO[da]} → ${NOMBRE_RECURSO[r]}`, sub: `${MERCADO.lote} por ${recibe}`, motivo: R.motivoNoComerciar(estado, e, da, r), icono: { tipo: 'glifo', valor: '⇄' }, info: '' });
  }
  if (ENTRENAMIENTO?.[e.tipo]) { // v 13-29: el edificio militar CREA su tropa directamente (cola, coste completo, población); la conversión de un obrero sigue en las reglas pero ya no se anuncia
    for (const fila of ENTRENAMIENTO[e.tipo]) {
      if (fila.civ && fila.civ !== R.civDe(estado, J)) continue; // fase 28: las tropas especiales de otra civilización ni se enseñan
      const t = fila.unidad, re = UNIDADES[t].reentrena, cerrada = fila.edad > edad;
      const mot = cerrada ? `Pide la ${R.nombreEdad(fila.edad)}.` : R.motivoNoCrear(estado, e, t);
      P({ acc: 'crear', datos: { u: t }, titulo: `${cerrada ? '🔒 ' : ''}Crear ${R.nombreTransformado(estado, e.bando, t).toLowerCase()}`, sub: `${R.costeTexto(R.costeDeCrear(t, estado, J))} · ${turnosTxt(R.turnosDeCrear(t, estado, J))}${re ? `<br>o asciende: ${R.costeTexto(re.coste)}` : ''}`, motivo: mot, icono: { tipo: 'tropa', valor: t }, info: `Fuerte: ${UNIDADES[t].papel.fuerte}. Débil: ${UNIDADES[t].papel.debil}.` });
    }
    P({ acc: 'reunion', datos: {}, titulo: e.reunion ? 'Cambiar punto' : 'Punto de reunión', sub: e.reunion ? 'adónde va la tropa nueva' : 'adónde irá la tropa nueva', motivo: '', icono: { tipo: 'glifo', valor: '⚑' }, info: 'Toca después una casilla: la tropa que crees aquí irá allí al salir. No mueve a la que ya tienes.' });
    if (e.reunion) M({ acc: 'reunion-quitar', datos: {}, titulo: 'Quitar el punto', sub: 'la tropa se queda junto al edificio', motivo: '', icono: { tipo: 'glifo', valor: '✕' }, info: '' });
    if (e.entrena) M({ acc: 'cancelar', datos: {}, titulo: e.cola?.length ? 'Cancelar el último de la cola' : `Cancelar ${R.nombreTransformado(estado, e.bando, e.entrena.tipo).toLowerCase()}`, sub: 'se devuelve lo pagado', motivo: '', icono: { tipo: 'glifo', valor: '✕' }, info: '' });
  }
  if (e.produccion) M({ acc: 'cancelar', datos: {}, titulo: e.colaObreros?.length ? 'Cancelar el último de la cola' : `Cancelar ${R.nombreTransformado(estado, e.bando, e.produccion.tipo).toLowerCase()}`, sub: 'se devuelve lo pagado', motivo: '', icono: { tipo: 'glifo', valor: '✕' }, info: '' });
  const j = estado.jugadores[J];
  const hechas = []; // v 13-26: las ya compradas siguen a la vista, al final, apagadas y marcadas con ✓
  for (const [id, m] of [...Object.entries(MEJORAS), ...Object.entries(R.MEJORAS_CULTO)].filter(([, x]) => x.en === e.tipo || x.tambienEn?.includes(e.tipo))) {
    if (j.mejoras.includes(id)) { hechas.push([id, m]); continue; }
    const antes = m.requiere && !j.mejoras.includes(m.requiere) ? MEJORAS[m.requiere].nombre : null, cerrada = m.edad > edad || !!antes;
    M({ acc: 'investigar', datos: { m: id }, titulo: `${cerrada ? '🔒 ' : ''}${m.nombre}`, sub: `${antes ? `Antes: ${antes} · ` : m.edad > edad ? `${R.nombreEdad(m.edad)} · ` : ''}${R.costeTexto(R.costeDeMejora(estado, J, id))} · ${turnosTxt(m.turnos)}<br><span class="ci-mtxt">${m.texto}</span>`, motivo: R.motivoNoInvestigar(estado, e, id), icono: { tipo: 'glifo', valor: '✦' }, info: m.texto });
  }
  for (const [id, m] of hechas) M({ acc: 'investigar', datos: { m: id }, titulo: `✓ ${m.nombre}`, sub: `<span class="ci-mtxt">${m.texto}</span>`, motivo: 'Ya la tienes.', icono: { tipo: 'glifo', valor: '✓' }, info: m.texto });
  // v 13-21: reparar (solo con el reloj en marcha; manda al obrero más cercano) y desmantelar (dos toques: el primero enseña lo que se recupera).
  if (estado.vivo && e.pv < e.pvMax) {
    const obreros = R.unidadesDe(estado, J).filter(R.esAldeano).sort((a, b) => R.distancia(a, e) - R.distancia(b, e));
    const mot = obreros.length ? R.motivoNoReparar(estado, obreros[0], e) : 'No tienes obreros.';
    M({ acc: 'reparar', datos: {}, titulo: 'Reparar', sub: `${R.costeReparacionMadera(estado, e)} madera si es entero · lo hace el obrero más cercano`, motivo: mot ?? '', icono: { tipo: 'glifo', valor: '🔧' }, info: 'Un obrero camina hasta el edificio y le devuelve vida poco a poco, gastando madera. Más obreros, más rápido; si lo golpean, va más lento.' });
  }
  if (e.tipo !== 'principal') {
    const dev = R.costeTexto(R.devolucionDeDesmantelar(estado, e)) || 'nada';
    const mot = R.motivoNoDesmantelar(estado, J, e) ?? '';
    const seguro = confirmaDesmantelar === e.id && !mot;
    M({ acc: 'desmantelar', datos: {}, titulo: seguro ? '¿Seguro?' : 'Desmantelar', sub: seguro ? `Recuperas ${dev}. Toca otra vez para hacerlo` : `Recuperas ${dev}`, motivo: mot, icono: { tipo: 'glifo', valor: '⛏' }, info: 'Deshace el edificio y devuelve la mitad de lo que costó (menos si está dañado).' });
  }
  // Como mucho 4 grandes: si hubiera más, las últimas pasan a «más».
  let n = 0;
  const conPunto = e.tipo !== 'principal' && out.some((a) => a.acc === 'reunion' && a.grupo === 'principal'); // v 13-29: «Punto de reunión» siempre a la vista; si sobran unidades, pasan a «más» las últimas
  for (const a of out) if (a.grupo === 'principal' && !(conPunto && a.acc === 'reunion') && (n += 1) > (conPunto ? 3 : 4)) a.grupo = 'mas';
  return out;
}

// ---------------------------------------------------------------
// 9. Fase 16: control con el dedo (arrastrar una unidad para darle una orden) y toques repetidos (doble = todos los de su tipo, triple = todo el ejército)
// ---------------------------------------------------------------
export const GESTO = { umbralPx: 10, ventanaMs: 380, radioToquePx: 30 };

// ¿Qué hace un dedo apoyado que se mueve (dx, dy) píxeles desde donde empezó?
//  - 'esperar': todavía no se ha movido lo bastante (el temblor del dedo no cuenta): puede acabar en toque.
//  - 'orden': empezó sobre una unidad propia y ya arrastra: se dibuja la flecha y al soltar se da la orden.
//  - 'mapa': arrastra el mapa (empezó fuera de una unidad propia, hay un pellizco con dos dedos o hay algo a medias: colocar un edificio o trazar un muro).
export function decidirPuntero({ empezoEnUnidadPropia = false, dedos = 1, dx = 0, dy = 0, ocupado = false, umbral = GESTO.umbralPx } = {}) {
  if (dedos > 1) return 'mapa';
  if (Math.hypot(dx, dy) < umbral) return 'esperar';
  return empezoEnUnidadPropia && !ocupado ? 'orden' : 'mapa';
}

// Cuenta toques seguidos sobre lo mismo. `previo`: { id, t, x, y, n } o null; `toque`: { id, t, x, y }. Devuelve el nuevo { id, t, x, y, n } con n entre 1 y 3:
// el toque cuenta como el siguiente si es la misma unidad, dentro de la ventana de tiempo y casi en el mismo sitio; tras el tercero se vuelve a empezar.
export function contarToques(previo, toque, { ventanaMs = GESTO.ventanaMs, radioPx = GESTO.radioToquePx } = {}) {
  const sigue = previo && previo.id === toque.id && toque.t - previo.t <= ventanaMs && toque.t >= previo.t && Math.hypot(toque.x - previo.x, toque.y - previo.y) <= radioPx && previo.n < 3;
  return { id: toque.id, t: toque.t, x: toque.x, y: toque.y, n: sigue ? previo.n + 1 : 1 };
}

// Qué se elige con n toques sobre una unidad propia: obreros, siempre ella sola; soldados: 1 = ella, 2 = todos los de su tipo, 3 = todo el ejército.
export const alcanceDeToques = (n, esSoldado) => (!esSoldado || n <= 1 ? 'unidad' : n === 2 ? 'tipo' : 'ejercito');
// Fase 24 (lo que usa la pantalla ahora): Magel pidió que el doble toque elija a TODOS los soldados, de cualquier tipo (no solo los de su tipo). 1 toque = ella; 2 o más = todo el ejército.
// `alcanceDeToques` se queda como estaba (la fijan pruebas antiguas) pero la pantalla ya no la usa.
export const alcanceDeSeleccion = (n, esSoldado) => (!esSoldado || n <= 1 ? 'unidad' : 'ejercito');

const pluralDe = (palabra) => (/[aeiouáéíóú]$/i.test(palabra) ? `${palabra}s` : /z$/i.test(palabra) ? `${palabra.slice(0, -1)}ces` : /c$/i.test(palabra) ? `${palabra}s` : `${palabra}es`);
// «6 guerreros» · «3 lanzadores» · «1 guerrero» (nombre en singular; solo la primera palabra cambia: «guerreros águila», «lanzadores de dardos»).
export function textoDeTipo(nombre, n) {
  const [primera, ...resto] = String(nombre).toLowerCase().split(' ');
  return `${n} ${n === 1 ? nombre.toLowerCase() : [pluralDe(primera), ...resto].join(' ')}`;
}
// Título de la tarjeta de un grupo elegido: «6 guerreros» o «Ejército: 11 soldados».
export const tituloDeGrupo = ({ ejercito = false, nombre = '', n = 0 } = {}) => (ejercito ? `Ejército: ${n} ${n === 1 ? 'soldado' : 'soldados'}` : textoDeTipo(nombre, n));

// Fase 21: qué pasa con la tarjeta y el menú de construir según el gesto. Con un toque se elige (y se abre lo que toque); al empezar a arrastrar desde un obrero
// no se abre nada y lo que hubiera abierto se cierra; al soltar y dar la orden, tampoco se abre nada. Devuelve el estado nuevo de la selección y del menú.
export function seleccionTrasGesto(gesto, { sel = null, construirAbierto = false } = {}) {
  if (gesto === 'arrastre-empieza' || gesto === 'arrastre-suelta') return { sel: null, construirAbierto: false, grupo: sel?.miembros ?? null };
  return { sel, construirAbierto, grupo: null };
}

// Fase 21: pedir un cuadro solo si no hay ya uno pedido (devuelve el identificador del pedido vivo). Con dos pedidos a la vez cada cuadro se multiplicaba y `dibujar` corría decenas de veces por cuadro.
export const pedirCuadro = (idVivo, raf, fn) => idVivo || raf(fn);

// ---------------------------------------------------------------
// Fase 23: repintado parcial del suelo. Qué rectángulos (en casillas) hay que repintar cuando el terreno, los edificios o el decorado cambian.
// ---------------------------------------------------------------
// prev y next: { mapa: [filas en texto], edificios: [{ fila, columna, tipo }], decorado?: [{ k, x, y, w, e }] }.
// Devuelve null si hay que repintar TODO (no hay copia anterior, el mapa cambia de tamaño o cambia el agua: la orilla se junta en tramos largos),
// [] si no cambia nada, o una lista de rectángulos { f0, f1, c0, c1 } (f1 y c1 excluidas, ya recortados al mapa y fusionados si se tocan).
// Márgenes (de lo que escenario.js dibuja alrededor de cada cosa):
//  - casilla de terreno que cambia (bosque talado, cantera vaciada): la mancha de hierba oscura llega a 1,75 casillas → 2 casillas por cada lado;
//  - edificio que aparece, desaparece o cambia de tipo: la tierra pisada (manchas de hasta ~4,8 casillas y tiras entre vecinos) llega a ~4,5 → 5 por cada lado.
//    Las empalizadas no llevan tierra pisada: solo cuenta lo que cambie en el decorado;
//  - pieza de decorado que aparece o desaparece: el cuadro que ocupa su dibujo (los dibujos altos, como el maguey o el tronco, suben hasta ~2,5 casillas por encima del punto; 1,5 a cada lado con su sombra).
export const MARGEN_TERRENO = 2, MARGEN_EDIFICIO = 5;
export function rectsDeSuelo(prev, next) {
  if (!prev || !next || !prev.mapa || !next.mapa) return null;
  const filas = next.mapa.length, cols = next.mapa[0]?.length ?? 0;
  if (prev.mapa.length !== filas || (prev.mapa[0]?.length ?? 0) !== cols) return null;
  const rects = [];
  const poner = (f0, f1, c0, c1) => { f0 = Math.max(0, f0); c0 = Math.max(0, c0); f1 = Math.min(filas, f1); c1 = Math.min(cols, c1); if (f1 > f0 && c1 > c0) rects.push({ f0, f1, c0, c1 }); };
  for (let f = 0; f < filas; f += 1) {
    const a = prev.mapa[f], b = next.mapa[f];
    if (a === b) continue; // misma fila (o igual): nada que mirar
    for (let c = 0; c < cols; c += 1) {
      if (a[c] === b[c]) continue;
      if (a[c] === 'A' || b[c] === 'A') return null;
      poner(f - MARGEN_TERRENO, f + 1 + MARGEN_TERRENO, c - MARGEN_TERRENO, c + 1 + MARGEN_TERRENO);
    }
  }
  const nuevos = (next.edificios ?? []).filter((e) => (prev.edificios ?? []).every((p) => !(p.fila === e.fila && p.columna === e.columna && p.tipo === e.tipo)));
  const viejos = (prev.edificios ?? []).filter((p) => (next.edificios ?? []).every((e) => !(p.fila === e.fila && p.columna === e.columna && p.tipo === e.tipo)));
  for (const e of [...nuevos, ...viejos]) if (e.tipo !== 'empalizada') poner(e.fila - MARGEN_EDIFICIO, e.fila + 1 + MARGEN_EDIFICIO, e.columna - MARGEN_EDIFICIO, e.columna + 1 + MARGEN_EDIFICIO);
  if (prev.decorado && next.decorado && (rects.length || nuevos.length || viejos.length)) { // el decorado solo cambia si cambió algo de lo anterior
    const clave = (d) => `${d.k}|${d.x}|${d.y}|${d.w}|${d.e}`;
    const a = new Set(prev.decorado.map(clave)), b = new Set(next.decorado.map(clave));
    const pieza = (d) => poner(Math.floor(d.y - 3), Math.ceil(d.y + 0.5), Math.floor(d.x - 1.5), Math.ceil(d.x + 1.5));
    for (const d of next.decorado) if (!a.has(clave(d))) pieza(d);
    for (const d of prev.decorado) if (!b.has(clave(d))) pieza(d);
  }
  return fusionarRects(rects);
}
// Junta los rectángulos que se solapan o se tocan en uno que los contiene (así cada trozo se recorta una vez por zona).
export function fusionarRects(rects) {
  const l = rects.map((r) => ({ ...r }));
  let cambio = true;
  while (cambio) {
    cambio = false;
    for (let i = 0; i < l.length && !cambio; i += 1) for (let j = i + 1; j < l.length && !cambio; j += 1) {
      const a = l[i], b = l[j];
      if (a.f0 <= b.f1 && b.f0 <= a.f1 && a.c0 <= b.c1 && b.c0 <= a.c1) { l[i] = { f0: Math.min(a.f0, b.f0), f1: Math.max(a.f1, b.f1), c0: Math.min(a.c0, b.c0), c1: Math.max(a.c1, b.c1) }; l.splice(j, 1); cambio = true; }
    }
  }
  return l;
}
// Los trozos (de `trozo` casillas de lado) que toca un rectángulo: [[tf, tc], …]. Una casilla en el borde entre dos trozos toca los dos.
export function trozosQueToca(r, trozo, filas, cols) {
  const res = [];
  const tf1 = Math.min(Math.ceil(filas / trozo) - 1, Math.floor((r.f1 - 1) / trozo)), tc1 = Math.min(Math.ceil(cols / trozo) - 1, Math.floor((r.c1 - 1) / trozo));
  for (let tf = Math.max(0, Math.floor(r.f0 / trozo)); tf <= tf1; tf += 1) for (let tc = Math.max(0, Math.floor(r.c0 / trozo)); tc <= tc1; tc += 1) res.push([tf, tc]);
  return res;
}

// ---------------------------------------------------------------
// Fase 26: aldeanos japoneses animados (tiras de 4 fotogramas de 128 px: andar y trabajar). Solo elegir fotograma: nada de trabajo por cuadro más allá de una cuenta.
// ---------------------------------------------------------------
export const FOTOGRAMAS_ANIMACION = 4;
export const FOTOGRAMAS_POR_CASILLA = 4; // un ciclo de andar (4 fotogramas = dos pasos) por casilla recorrida: el paso va con el avance y no patina
export const MS_FOTOGRAMA_TRABAJO = 220; // cada fotograma de trabajar dura esto (un golpe de azada o de cosecha cada ~0,9 s)
// Qué fotograma enseñar para un aldeano: { anim: 'andar' | 'trabajar', i } o null (= la figura fija de siempre: quieto, con «reducir movimiento» o con las tiras sin cargar).
// distancia: casillas que lleva recorridas deslizándose; moviendo: se está deslizando ahora; trabajando: recoge, cultiva o construye; semilla: desfasa a cada aldeano para que no trabajen a la vez.
export function fotogramaDeAldeano({ distancia = 0, moviendo = false, trabajando = false, tiempo = 0, semilla = 0, reducirMovimiento = false, andar = true, trabajar = true } = {}) {
  if (reducirMovimiento) return null;
  const n = FOTOGRAMAS_ANIMACION;
  if (moviendo) return andar ? { anim: 'andar', i: ((Math.floor((Number.isFinite(distancia) ? distancia : 0) * FOTOGRAMAS_POR_CASILLA) % n) + n) % n } : null;
  if (trabajando) return trabajar ? { anim: 'trabajar', i: ((Math.floor((Number(tiempo) || 0) / MS_FOTOGRAMA_TRABAJO) + Math.floor(Number(semilla) || 0)) % n + n) % n } : null;
  return null;
}
// Fase 27: lo mismo para las tropas de Japón. Una acción (golpear, disparar o curar) dura FOTOGRAMAS_ANIMACION fotogramas de MS_FOTOGRAMA_ACCION; empieza cuando la vista recibe el golpe (embestir) o la cura.
export const MS_FOTOGRAMA_ACCION = 130;
// msDesdeAccion: milisegundos desde que empezó la acción (null/undefined = no hay). Manda la acción, luego andar, luego trabajar. Devuelve { anim: 'andar' | 'trabajar' | 'atacar', i } o null.
export function fotogramaDeUnidad({ msDesdeAccion = null, atacar = true, ...resto } = {}) {
  if (resto.reducirMovimiento) return null;
  if (msDesdeAccion != null && Number.isFinite(msDesdeAccion) && msDesdeAccion >= 0 && msDesdeAccion < MS_FOTOGRAMA_ACCION * FOTOGRAMAS_ANIMACION) {
    return atacar ? { anim: 'atacar', i: Math.floor(msDesdeAccion / MS_FOTOGRAMA_ACCION) } : null;
  }
  return fotogramaDeAldeano(resto);
}
// ¿Tiene tiras de animación esta figura? Las de Japón con hoja: campesinos y tropas (la figura es [nombre, rango]).
const ANIMADAS_JAPON = new Set(['japon-campesino', 'japon-campesina', 'japon-lancero', 'japon-lancero-hierro', 'japon-arquero', 'japon-arco-largo', 'japon-monje-guerrero', 'japon-monje-sanador', 'japon-samurai', 'japon-artificiero', 'japon-jinete', 'japon-ninja']);
export const figuraAnimada = (def) => !!def && (ANIMADAS_JAPON.has(def[0]) || TIRAS_CULTOS.has(def[0])); // Japón y las figuras de los cultos con tira
export const urlTiraAldeano = (def, anim) => (TIRAS_CULTOS.has(def[0]) ? `arte-comic/cultos/tiras/${def[0]}-${def[1]}-${anim}.png` : `arte-comic/japon/figuras/${def[0]}-${def[1]}-${anim}.png`); // japon-lancero-1-atacar.png
// Ancho de un fotograma de la tira (en píxeles de la imagen): la tira tiene 4 fotogramas; si el arma no cabía en 128 px, los fotogramas son más anchos y se pintan centrados igual.
export const anchoDeFotograma = (anchoImagen) => Math.max(1, Math.round((Number(anchoImagen) || 0) / FOTOGRAMAS_ANIMACION));
// Hacia dónde mira: +1 derecha, -1 izquierda (por lo que se movió en columnas); sin movimiento, como estaba.
export const miradaDe = (dc, anterior = 1) => (dc < -1e-4 ? -1 : dc > 1e-4 ? 1 : anterior);

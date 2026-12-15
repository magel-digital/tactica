// La guía de la transformación (cuentas de pantalla que NO necesitan navegador; se prueban con node): qué cambia en cada una de las tres formas de una civilización,
// qué pide el ritual de ESE culto paso a paso (con marca hecho/falta en vivo), cómo se lleva a cabo en cada culto y el texto del aviso al terminar.
// Para quién: interfaz.js (cuadro «Elige tu forma», panel de la guía, aviso final) y las pruebas `ciudad-guia-ritual`. No dibuja nada ni toca el DOM.
// Todos los números salen de las reglas (`ritualDe`, `CULTOS`, `motivoNoRitual`…): aquí no se inventa ninguna cifra, solo se ponen en palabras.
import * as R from '../../conquista/ciudad/index.js';

const { CULTOS, RITUAL, EDIFICIOS, NOMBRE_RECURSO } = R;
const MS_PULSO_NORMAL = 1500; // el pulso a velocidad normal, para los segundos que se enseñan (la pantalla pasa el suyo si cambia)
const pl = (n, uno, varios) => (n === 1 ? uno : varios);
const minuscula = (t) => `${t.charAt(0).toLowerCase()}${t.slice(1)}`;

// Cómo se lleva a cabo el ritual de ese culto, según sus datos:
//  'visibles'   (mexicas): los obreros oficiantes se quedan en el mapa junto al escenario, a la vista, y el rival puede matarlos.
//  'apartados'  (nórdicos-Pacto, Roma-Pacto): los obreros salen del mapa y se quedan dentro del ritual.
//  'oficiantes' (Roma-Saber y -Misterio): nadie se aparta; hacen falta N unidades concretas vivas y, si caen demasiadas, se corta.
//  'simple'     (Japón y nórdicos-Saber y -Misterio): solo recursos y el edificio en pie.
export function modoDeRitual(id) {
  const r = R.ritualDe(id);
  if (r.visibles && r.gente) return 'visibles';
  if (r.oficiantes) return 'oficiantes';
  if (r.gente) return 'apartados';
  return 'simple';
}
// El tipo del edificio escenario (el segundo del culto) y su nombre en pantalla.
export const tipoEscenarioDe = (id) => `${R.idCulto(id)}_${CULTOS[id].edificios[1].clave}`;
export const nombreEscenarioDe = (id) => CULTOS[id].edificios[1].nombre;
const nombreRec = (k) => NOMBRE_RECURSO[k] ?? k;
const segundos = (pulsos, ms = MS_PULSO_NORMAL) => Math.round(pulsos * ms / 1000);

// «Cómo se hace» el ritual de ese culto: una o dos frases, distintas en cada modo.
export function comoSeHace(id, ms = MS_PULSO_NORMAL) {
  const r = R.ritualDe(id), esc = nombreEscenarioDe(id), modo = modoDeRitual(id), dura = segundos(r.pulsos, ms);
  if (modo === 'visibles') return `Se hace en ${esc}: ${r.gente} obreros se van allí y se quedan a la vista, ${r.oficiantes ?? 'oficiando'}, mientras dura (${dura} s). ${r.vuelven ? 'Al acabar vuelven al trabajo.' : 'No vuelven: se quedan en el ritual.'} El rival puede matarlos.`;
  if (modo === 'oficiantes') return `Se hace en ${esc}. Nadie se aparta: tus ${r.oficiantes.n} ${r.oficiantes.nombre} siguen donde estén y deben seguir vivos (${dura} s).`;
  if (modo === 'apartados') return `Se hace en ${esc}: ${r.gente} ${r.genteNombre} salen del trabajo y quedan dentro del ritual (${dura} s). ${r.vuelven === true || r.vuelven === 'alAcabar' ? 'Vuelven al acabar.' : 'No vuelven.'}${r.dejaObreros ? ` Y ${r.dejaObreros} más deben seguir trabajando.` : ''}`;
  return `Se hace en ${esc}: no pide gente, solo los recursos y que el edificio siga en pie (${dura} s).`;
}
// Qué pasa si el ritual se corta.
export function siSeCorta(id) {
  const r = R.ritualDe(id), esc = nombreEscenarioDe(id), modo = modoDeRitual(id);
  const dev = r.reembolso ? `Recuperas el ${Math.round(r.reembolso * 100)} % de lo gastado.` : 'Pierdes lo gastado.';
  const causa = modo === 'visibles' ? `si el rival derriba ${esc} o mata a más de la mitad de los obreros oficiantes`
    : modo === 'oficiantes' ? `si el rival derriba ${esc} o caen ${r.corte ?? Math.ceil(r.oficiantes.n / 2)} de tus ${r.oficiantes.n} ${r.oficiantes.nombre}`
      : `si el rival derriba ${esc}`;
  const gente = modo === 'visibles' ? (r.vuelven ? ' Los obreros vuelven al trabajo.' : '') : r.gente && r.vuelven === 'alAcabar' ? ' Los obreros apartados se pierden.' : '';
  return `Se corta ${causa}, y no te transformas. ${dev}${gente}`;
}

// Lo que da la conversión, en palabras: el texto propio del culto o, si no lo tiene, una frase hecha con sus números.
const FRASES_CONVERSION = {
  defensaSoldados: (v) => `+${v} de defensa a los soldados`, alcanceDist: (v) => `+${v} de alcance a los tiradores`, pvEdificios: (v) => `+${v} de vida a los edificios`,
  vidaPct: (v) => `${Math.round(v * 100)} % más de vida`, curaAlMatar: () => 'se curan al matar', recogidaBosque: () => 'más madera de los bosques',
  danoPct: (v) => `${Math.round(v * 100)} % más de daño`, entrenarSoldados: (v) => `soldados ${Math.round(v * 100)} % más rápidos de entrenar`, danoAtalaya: () => 'torres que pegan más', pvDefensas: (v) => `murallas y torres ${Math.round(v * 100)} % más duras`,
  vistaTodo: () => 'ven una casilla más lejos', sigiloMenos: () => 'más difícil esconderse del enemigo', botin: () => 'más botín', comidaMilpaPct: () => 'menos comida de los campos', recogidaPesca: () => 'más pesca', fuerzaJinetes: () => 'jinetes más fuertes', defensaCuerpo: (v) => `+${v} de defensa cuerpo a cuerpo`,
};
export function textoConversion(id) {
  const c = CULTOS[id], r = R.ritualDe(id);
  const propio = r.conversionTexto ?? c.conversionTexto;
  if (propio) return propio;
  const frases = Object.entries(c.conversion ?? {}).map(([k, v]) => FRASES_CONVERSION[k]?.(v)).filter(Boolean);
  return frases.length ? `${frases[0].charAt(0).toUpperCase()}${frases[0].slice(1)}${frases.length > 1 ? `, ${frases.slice(1).join(', ')}` : ''}.` : 'Un extra para siempre.';
}
// Los nombres distintos de los soldados en los que se convierte la tropa corriente.
export function soldadosDeLaForma(id) {
  const c = CULTOS[id], vistos = new Set();
  for (const clave of Object.values(c.transforma?.soldados ?? {})) { const s = c.soldados.find((x) => x.clave === clave); if (s) vistos.add(s.nombre); }
  return [...vistos];
}

// La tarjeta de una de las tres formas del cuadro «Elige tu forma»: nombre, lema, recurso, y qué cambia (obreros, soldados, héroe, gigante, bonificación y ritual).
export function tarjetaDeForma(id) {
  const c = CULTOS[id], r = R.ritualDe(id);
  const cambia = [
    ['Obreros', c.transforma?.aldeano?.nombre ?? 'Obreros de siempre'],
    ['Soldados', soldadosDeLaForma(id).join(', ') || 'Los de siempre'],
    ['Héroe', c.heroe.nombre],
    ['Gigante', c.criatura.nombre],
    ['Bonificación', textoConversion(id)],
  ].map(([etiqueta, texto]) => ({ etiqueta, texto }));
  return { id, nombre: c.nombre, lema: c.lema, via: c.via, texto: c.texto, recurso: c.recurso, cambia, ritual: { nombre: r.nombre ?? c.nombre, resumen: r.resumen ?? '', coste: R.costeRitualTexto(id), segundos: segundos(r.pulsos), comoSeHace: comoSeHace(id) } };
}

// La figura del obrero transformado (dibujo de arte-comic/cultos/figuras/culto-obrero_<culto>-1.png, lo prepara tools/preparar-arte-obreros.py) o null si ese culto aún no tiene dibujo de obrero:
// entonces se sigue dibujando el obrero de siempre. La usan el mapa y los iconos de los menús.
export const OBREROS_CON_DIBUJO = new Set(Object.keys(CULTOS).filter((id) => CULTOS[id].transforma?.aldeano?.arte));
// Los obreros nuevos, ya recortados (`aldeano.figura`, arte-comic/transformado/<culto>/obrero.webp): tools/preparar-arte-obreros.py los deja también como culto-obrero_<culto>-1.png.
const OBREROS_CON_FIGURA = new Set(Object.keys(CULTOS).filter((id) => CULTOS[id].transforma?.aldeano?.figura));
// `u` (opcional, el obrero concreto): en un Pacto solo los obreros del pacto (`u.pacto`) se ven transformados; sin `u` (o fuera de un Pacto) vale para toda la civilización.
export function figuraDeObreroTransformado(estado, bando, u = null) {
  const f = R.formaDe(estado, bando);
  if (u && f && R.CULTOS[f]?.via === 'pacto' && u.pacto !== true) return null;
  return f && (OBREROS_CON_DIBUJO.has(f) || OBREROS_CON_FIGURA.has(f)) ? [`culto-obrero_${R.idCulto(f)}`, 1] : null;
}

// ---------------------------------------------------------------
// La guía en vivo
// ---------------------------------------------------------------
const cuenta = (estado, bando, tipo) => R.unidadesDe(estado, bando).filter((u) => (tipo === 'aldeano' ? R.esAldeano(u) : u.tipo === tipo)).length;
const sigueVivo = (estado, id) => estado.unidades.some((u) => u.id === id) || estado.edificios.some((e) => e.guarnicion?.some((u) => u.id === id));
// El edificio del jugador de ese tipo (el terminado, si lo hay).
const edificioDe = (estado, bando, tipo) => R.edificiosDe(estado, bando).filter((e) => e.tipo === tipo).sort((a, b) => (b.terminado ? 1 : 0) - (a.terminado ? 1 : 0))[0] ?? null;

// ¿Hay algo que guiar? Hay forma elegida (culto) y el ritual aún no ha acabado.
export const hayGuia = (estado, bando) => { const j = estado?.jugadores?.[bando]; return !!j?.culto && !j.convertido; };

// La guía del ritual del bando: `null` si no toca. Si toca: { culto, nombre, resumen, comoSeHace, siSeCorta, pasos[], listo, motivo, enMarcha }.
// Cada paso: { clave, texto, detalle, hecho, n, m, accion, etiqueta, fila, columna, tipo }. `accion`: 'construir' (menú de construcción con el escenario),
// 'ir' (cámara a fila/columna), 'ir-tipo' (cámara al primer edificio de ese tipo), 'obreros' (cámara al edificio principal, donde se crean), 'iniciar', o null (nada que tocar: se espera).
export function guiaDeRitual(estado, bando, { msPulso = MS_PULSO_NORMAL } = {}) {
  if (!hayGuia(estado, bando)) return null;
  const j = estado.jugadores[bando], id = j.culto, c = CULTOS[id], r = R.ritualDe(id), modo = modoDeRitual(id);
  const tipoEsc = tipoEscenarioDe(id), escNombre = nombreEscenarioDe(id);
  const base = { culto: id, nombre: r.nombre ?? c.nombre, formaNombre: c.nombre, recurso: c.recurso, resumen: r.resumen ?? '', modo, comoSeHace: comoSeHace(id, msPulso), siSeCorta: siSeCorta(id), coste: R.costeRitualTexto(id) };
  const p = R.principal(estado, bando);

  if (j.ritual) { // en marcha: progreso y vigilar a los oficiantes
    const rit = j.ritual, of = rit.oficiantes ?? null;
    const vivos = of ? of.filter((x) => sigueVivo(estado, x)).length : null;
    const esc = estado.edificios.find((e) => e.id === rit.edificio) ?? null;
    return {
      ...base, listo: false, motivo: 'El ritual ya está en marcha.', pasos: [],
      enMarcha: {
        restante: rit.restante, total: rit.total, pct: Math.round((1 - rit.restante / Math.max(1, rit.total)) * 100), segundos: Math.max(0, Math.ceil(rit.restante * msPulso / 1000)),
        oficiantes: of ? { vivos, total: of.length, caidos: of.length - vivos, corte: modo === 'oficiantes' ? (r.corte ?? Math.ceil(of.length / 2)) : Math.floor(of.length / 2) + 1 } : null,
        apartados: rit.apartados ?? null, fila: esc?.fila ?? null, columna: esc?.columna ?? null,
      },
    };
  }

  const pasos = [];
  const edad = R.edadDe(estado, bando), edadMin = RITUAL.edadMinima;
  pasos.push({ clave: 'edad', texto: `Llegar a la ${edadMin}.ª edad`, detalle: edad >= edadMin ? '' : `Ahora estás en la ${edad}.ª. Sube de edad desde el edificio principal.`, hecho: edad >= edadMin, n: edad, m: edadMin, accion: edad >= edadMin ? null : 'obreros', etiqueta: 'Ir al principal', fila: p?.fila, columna: p?.columna });
  const esc = edificioDe(estado, bando, tipoEsc), escListo = !!esc?.terminado;
  pasos.push({
    clave: 'escenario', texto: `Construir ${escNombre}`, detalle: escListo ? 'Aquí se hará el ritual.' : esc ? 'Está en obra: ayuda a terminarlo.' : `Es el escenario del ritual (${EDIFICIOS[tipoEsc]?.etiqueta ?? escNombre}).`, hecho: escListo, n: escListo ? 1 : 0, m: 1,
    accion: esc ? 'ir' : 'construir', etiqueta: escListo ? 'Llevarme allí' : esc ? 'Ir a la obra' : 'Construirlo', tipo: tipoEsc, fila: esc?.fila ?? p?.fila, columna: esc?.columna ?? p?.columna,
  });
  const favor = Math.floor(j.recursos.favor ?? 0);
  pasos.push({ clave: 'favor', texto: `Juntar ${r.favor} de ${c.recurso}`, detalle: `Tienes ${favor}. Sube solo con cada edificio del culto terminado${c.via === 'pacto' ? ' y con cada baja del combate' : ''}.`, hecho: favor >= r.favor, n: favor, m: r.favor, accion: 'ir-tipo', etiqueta: 'Ir a mis edificios del culto', tipo: `${R.idCulto(id)}_${c.edificios[0].clave}` });
  for (const [k, n] of Object.entries(r.recursos)) { const t = Math.floor(j.recursos[k] ?? 0); pasos.push({ clave: `recurso:${k}`, texto: `Juntar ${n} de ${nombreRec(k)}`, detalle: `Tienes ${t}. Manda obreros a recogerlo.`, hecho: t >= n, n: t, m: n, accion: null }); }
  if (modo === 'visibles' || modo === 'apartados') {
    const obreros = cuenta(estado, bando, 'aldeano'), pide = r.gente + (r.dejaObreros ?? 0);
    pasos.push({
      clave: 'gente', texto: `Tener ${pide} obreros${r.dejaObreros ? ` (${r.gente} entran y ${r.dejaObreros} siguen trabajando)` : ''}`,
      detalle: modo === 'visibles' ? `Tienes ${obreros}. Los ${r.gente} más cercanos irán a ${escNombre} y se quedarán a la vista.` : `Tienes ${obreros}. ${r.gente} salen del mapa mientras dura el ritual.`,
      hecho: obreros >= pide, n: obreros, m: pide, accion: obreros >= pide ? null : 'obreros', etiqueta: 'Crear obreros', fila: p?.fila, columna: p?.columna,
    });
  }
  if (modo === 'oficiantes') {
    const o = r.oficiantes, t = cuenta(estado, bando, o.tipo), esObrero = o.tipo === 'aldeano';
    pasos.push({
      clave: 'oficiantes', texto: `Tener ${o.n} ${o.nombre} vivos`, detalle: `Tienes ${t}. ${esObrero ? 'Se crean en el edificio principal.' : `Se entrenan en ${c.edificios[0].nombre}.`}`,
      hecho: t >= o.n, n: t, m: o.n, accion: t >= o.n ? null : esObrero ? 'obreros' : 'ir-tipo', etiqueta: esObrero ? 'Crear obreros' : 'Ir a entrenarlas', tipo: esObrero ? null : `${R.idCulto(id)}_${c.edificios[0].clave}`, fila: p?.fila, columna: p?.columna,
    });
  }
  const motivo = R.motivoNoRitual(estado, bando), listo = !motivo;
  const hechos = pasos.filter((x) => x.hecho).length;
  pasos.push({ clave: 'iniciar', texto: 'Iniciar el ritual', detalle: listo ? `Dura ${segundos(r.pulsos, msPulso)} s.` : '', hecho: false, n: hechos, m: pasos.length, accion: listo ? 'iniciar' : null, etiqueta: 'Iniciar ritual', fila: p?.fila, columna: p?.columna });
  return { ...base, listo, motivo, pasos, enMarcha: null, hechos, total: pasos.length - 1 };
}

// El primer paso que falta (para decir «ahora toca esto»).
export const pasoActual = (guia) => guia?.pasos?.find((x) => !x.hecho && x.clave !== 'iniciar') ?? null;

// Una línea para el panel plegado: «La Compuerta Mayor: 3 de 5 · construir …» o «…: 40 s».
export function lineaDeGuia(guia) {
  if (!guia) return '';
  if (guia.enMarcha) return `${guia.nombre}: ${guia.enMarcha.segundos} s`;
  if (guia.listo) return `${guia.nombre}: ¡listo para empezar!`;
  const falta = pasoActual(guia);
  return `${guia.nombre}: ${guia.hechos} de ${guia.total}${falta ? ` · ${minuscula(falta.texto)}` : ''}`;
}

// El mensaje tras cancelar a mano: qué se ha devuelto (`devuelto` viene del suceso `cancelado`) y que se puede volver a empezar. El favor se llama como el recurso del culto (vapor, runas…).
export function textoDeCancelado(devuelto = {}, culto = null) {
  const partes = Object.entries(devuelto).map(([k, n]) => `${n} de ${k === 'favor' ? (CULTOS[culto]?.recurso ?? 'favor') : nombreRec(k)}`);
  return `Ritual cancelado. ${partes.length ? `Recuperas ${partes.join(' y ')}.` : 'No recuperas nada.'} Puedes empezarlo de nuevo cuando quieras.`;
}

// El aviso grande del final: «¡Te has transformado en X!» y lo que ha cambiado.
export function avisoDeTransformacion(id, transformadas = 0) {
  const c = CULTOS[id], t = tarjetaDeForma(id);
  const lineas = [
    ['Tus obreros', `ahora son: ${t.cambia[0].texto}.`],
    ['Tus soldados', transformadas > 0 ? `${transformadas} ${pl(transformadas, 'ha cambiado', 'han cambiado')} de forma; los que entrenes saldrán así: ${t.cambia[1].texto}.` : `los que entrenes saldrán así: ${t.cambia[1].texto}.`],
    ['Bonificación', t.cambia[4].texto],
    ['Tu ciudad', `${c.lema}.`],
  ];
  return { titulo: `¡Te has transformado en ${c.nombre}!`, sub: c.lema, lineas: lineas.map(([etiqueta, texto]) => ({ etiqueta, texto })) };
}

// Frase para el objetivo de arriba cuando el jugador ya eligió forma y aún no se ha transformado (guia.js no sabe de formas, así que el objetivo no se contradice: ve esto en su lugar).
export function textoDeObjetivoRitual(estado, bando) {
  const g = guiaDeRitual(estado, bando);
  if (!g) return null;
  if (g.enMarcha) return `Ritual en marcha: ${g.enMarcha.segundos} s. Protege ${nombreEscenarioDe(g.culto)}.`;
  if (g.listo) return `Todo listo: inicia ${g.nombre} desde el edificio principal.`;
  const f = pasoActual(g);
  return f ? `Ritual (${g.nombre}): ${minuscula(f.texto)}.` : null;
}

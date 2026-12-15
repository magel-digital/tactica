// El ritual de conversión del culto (doc. `docs/DISENO-CULTOS.md`, 1.3 y 1.4), versión simple: al llegar a la 3.ª edad se puede empezar el ritual en el edificio B del
// culto (el «escenario»). Cuesta favor, dura un rato y, si el rival derriba el escenario antes de que acabe, se corta y el favor se pierde. Al acabar, la conversión
// da un extra permanente (`CULTOS[id].conversion`, lo suma `bonoDe`). Los gigantes (la criatura del culto) se pagan con favor desde el edificio B (ver cultos-datos.js).
// Para quién: acciones.js (la orden `ritual`), pulso.js (avanza el ritual y la máquina lo empieza sola), la pantalla (botón y barra) y las pruebas.
// Módulo: Conquista · ciudad (reglas puras, sin pantalla). Lo visual (cambio de suelo, animación de 4-6 s, sonido) llega en la fase 2.
import { BANDOS, CULTOS, RITUAL, EDIFICIOS, UNIDADES, NOMBRE_RECURSO } from './datos.js';
import { transformarCivilizacion } from './transformacion.js';
import { edificiosDe, edadDe, unidadesDe, esAldeano, crearUnidad, casillaLibreCerca, distancia, principal } from './estado.js';

// Lo que pide y da el ritual de un culto: el suyo propio (`CULTOS[id].ritual`, ver rituales-mexica.js) sobre los valores de siempre (favor y duración iguales para todos).
// Acepta los dos formatos de ritual propio: el de los mexicas (`recursos`, `resumen`), el de Japón y Roma (`coste`, `texto`) y el de los nórdicos (`recursos`, `texto`); los dos se leen como `recursos` y `resumen` (y `coste` y `texto` quedan iguales por si alguien los lee con el nombre de Japón).
export const ritualDe = (id) => {
  const p = CULTOS[id]?.ritual ?? {};
  const recursos = { ...(p.coste ?? {}), ...(p.recursos ?? {}) };
  // `gente`: obreros que se apartan; número (mexicas, nórdicos) o { n, nombre } (Roma). `oficiantes`: en Roma, quién lleva el ritual ({ tipo, n, nombre }, se quedan en su sitio); en los mexicas es solo un texto y se ignora.
  const gente = typeof p.gente === 'object' && p.gente ? p.gente.n : (p.gente ?? 0), oficiantes = typeof p.oficiantes === 'object' ? p.oficiantes : null;
  return { favor: RITUAL.conversion.favor, pulsos: RITUAL.conversion.pulsos, vuelven: false, reembolso: 0, nombre: null, dejaObreros: 0, ...p, gente, genteNombre: p.gente?.nombre ?? 'obreros', oficiantes, recursos, coste: recursos, resumen: p.resumen ?? p.texto ?? null, texto: p.resumen ?? p.texto ?? null };
};
// Texto del coste para el botón: «60 de vapor · 200 de piedra · 6 obreros».
export function costeRitualTexto(id) {
  const r = ritualDe(id);
  return [`${r.favor} de ${CULTOS[id].recurso}`, ...Object.entries(r.recursos).map(([k, n]) => `${n} de ${NOMBRE_RECURSO[k] ?? k}`), ...(r.gente ? [`${r.gente} ${r.genteNombre}${r.vuelven ? ' (vuelven)' : ''}`] : [])].join(' · ');
}
// Los obreros que se apartarían para oficiar: los más cercanos al escenario.
const oficiantesPosibles = (estado, bando, esc, n) => unidadesDe(estado, bando).filter(esAldeano).sort((a, b) => distancia(a, esc) - distancia(b, esc) || (a.id < b.id ? -1 : 1)).slice(0, n);
const unidadesDeTipo = (estado, bando, tipo) => unidadesDe(estado, bando).filter((u) => (tipo === 'aldeano' ? UNIDADES[u.tipo].esAldeano : u.tipo === tipo));
// Un oficiante (Roma) sigue vivo si está en el mapa o guarnecido dentro de un edificio (refugiarse no rompe el ritual).
const sigueVivo = (estado, id) => estado.unidades.some((u) => u.id === id) || estado.edificios.some((e) => e.guarnicion?.some((u) => u.id === id));
// Suelta `n` oficiantes que vuelven junto al edificio `ref` (si no hay sitio, junto al principal; si tampoco, se quedan sin salir).
function devolverOficiantes(estado, bando, n, ref) {
  for (let i = 0; i < n; i += 1) {
    const sitio = (ref && casillaLibreCerca(estado, ref)) || (principal(estado, bando) && casillaLibreCerca(estado, principal(estado, bando)));
    if (sitio) crearUnidad(estado, 'aldeano', bando, sitio);
  }
}
// Mexicas (`visibles`): los oficiantes se quedan en el mapa junto al escenario. Los que siguen vivos:
const vivosDe = (estado, rit) => (rit.oficiantes ?? []).map((id) => estado.unidades.find((u) => u.id === id)).filter(Boolean);
// Los oficiantes vuelven al trabajo (o, si `sacrificar`, se quedan en el osario y desaparecen).
function soltarOficiantes(estado, rit, sacrificar) {
  const vivos = vivosDe(estado, rit);
  for (const u of vivos) delete u.oficia;
  if (sacrificar) estado.unidades = estado.unidades.filter((u) => !vivos.includes(u));
}

// Quita al oficiante cualquier orden o trabajo (no se mueve ni trabaja mientras ofician).
function quitarTareas(u) { u.destino = null; u.tarea = null; u.postura = null; u.obra = null; u.repara = null; u.campo = null; u.volverA = null; if (u.cadena) u.cadena = null; }

const tipoEscenario = (id) => `${id.replace('-', '_')}_${CULTOS[id].edificios[1].clave}`;
// El edificio escenario del bando (el edificio B del culto, ya terminado) o null.
export function escenarioDe(estado, bando) {
  const id = estado.jugadores[bando]?.culto;
  return id ? edificiosDe(estado, bando).find((e) => e.tipo === tipoEscenario(id) && e.terminado) ?? null : null;
}
// Motivo (frase en castellano) por el que no se puede empezar el ritual ahora; null si se puede.
export function motivoNoRitual(estado, bando) {
  const j = estado.jugadores[bando];
  if (!j.culto) return 'Primero elige un culto.';
  if (j.convertido) return 'Tu civilización ya está convertida.';
  if (j.ritual) return 'El ritual ya está en marcha.';
  if (edadDe(estado, bando) < RITUAL.edadMinima) return 'El ritual llega con la 3.ª edad.';
  if (!escenarioDe(estado, bando)) return `Hace falta construir y terminar el edificio del culto (${EDIFICIOS[tipoEscenario(j.culto)]?.etiqueta ?? 'escenario'}): es el escenario.`;
  const r = ritualDe(j.culto);
  if ((j.recursos.favor ?? 0) < r.favor) return `Te faltan ${r.favor - Math.floor(j.recursos.favor ?? 0)} de ${CULTOS[j.culto].recurso}.`;
  for (const [k, n] of Object.entries(r.recursos)) if ((j.recursos[k] ?? 0) < n) return `Te faltan ${n - Math.floor(j.recursos[k] ?? 0)} de ${NOMBRE_RECURSO[k] ?? k}.`;
  if (r.oficiantes && unidadesDeTipo(estado, bando, r.oficiantes.tipo).length < r.oficiantes.n) return `Hacen falta ${r.oficiantes.n} ${r.oficiantes.nombre} vivos para llevar el ritual.`;
  const obreros = unidadesDe(estado, bando).filter(esAldeano).length;
  if (r.gente && obreros < r.gente + r.dejaObreros) return `Hacen falta ${r.gente} ${r.genteNombre}${r.dejaObreros ? ` y ${r.dejaObreros} más que sigan trabajando` : ''} para oficiar, y solo tienes ${obreros} aldeanos.`;
  return null;
}
// Empieza el ritual: paga el favor y lo deja en marcha. Lanza Error con un motivo claro si no se puede.
export function empezarRitual(estado, bando) {
  const motivo = motivoNoRitual(estado, bando);
  if (motivo) throw new Error(motivo);
  const j = estado.jugadores[bando];
  const r = ritualDe(j.culto), esc = escenarioDe(estado, bando);
  j.recursos.favor -= r.favor;
  for (const [k, n] of Object.entries(r.recursos)) j.recursos[k] -= n;
  if (r.visibles) { // mexicas: los oficiantes se van junto al escenario y se quedan allí mientras dura el ritual (el rival puede matarlos)
    const puestos = {};
    for (const u of oficiantesPosibles(estado, bando, esc, r.gente)) {
      const sitio = casillaLibreCerca(estado, esc) ?? [u.fila, u.columna];
      u.fila = sitio[0]; u.columna = sitio[1]; u.oficia = true; puestos[u.id] = sitio; quitarTareas(u);
    }
    j.ritual = { edificio: esc.id, restante: r.pulsos, total: r.pulsos, oficiantes: Object.keys(puestos), puestos };
  } else {
    const quienes = oficiantesPosibles(estado, bando, esc, r.gente).map((u) => u.id);
    estado.unidades = estado.unidades.filter((u) => !quienes.includes(u.id)); // los obreros del ritual se apartan del trabajo mientras dura
    j.ritual = { edificio: esc.id, restante: r.pulsos, total: r.pulsos, apartados: quienes.length }; // `apartados`: cuántos obreros salieron del mapa
    if (r.oficiantes) j.ritual.oficiantes = unidadesDeTipo(estado, bando, r.oficiantes.tipo).sort((x, y) => Math.abs(x.fila - esc.fila) + Math.abs(x.columna - esc.columna) - Math.abs(y.fila - esc.fila) - Math.abs(y.columna - esc.columna)).slice(0, r.oficiantes.n).map((u) => u.id); // Roma: los más cercanos al escenario
  }
  return { tipo: 'ritual', bando, estado: 'empieza', nombre: CULTOS[j.culto].nombre, titulo: r.nombre ?? CULTOS[j.culto].nombre };
}

// Cancela el ritual en marcha a petición del jugador (orden `cancelarritual`). Corta por el mismo camino que cuando mueren los oficiantes (`j.ritual = null`, nada se transforma,
// el culto elegido se queda y el ritual se puede volver a empezar), pero aquí SIEMPRE vuelve la gente: los oficiantes visibles (mexicas) retoman el trabajo y los obreros apartados
// (nórdicos, Roma) salen junto al escenario. Reembolso: el `reembolso` propio del ritual sobre favor y materiales; si no tiene, la mitad de los materiales y nada de favor.
export function cancelarRitual(estado, bando) {
  const j = estado.jugadores[bando];
  if (!j?.ritual) throw new Error('No hay ningún ritual en marcha que cancelar.');
  const r = ritualDe(j.culto), esc = estado.edificios.find((e) => e.id === j.ritual.edificio && e.bando === bando) ?? null;
  const propio = r.reembolso ?? 0, parteFavor = propio, parteMat = propio || 0.5;
  const devuelto = {};
  const dar = (k, n) => { const v = Math.floor(n); if (v > 0) { j.recursos[k] = (j.recursos[k] ?? 0) + v; devuelto[k] = v; } };
  dar('favor', r.favor * parteFavor);
  for (const [k, n] of Object.entries(r.recursos)) dar(k, n * parteMat);
  if (j.ritual.puestos) soltarOficiantes(estado, j.ritual, false); // mexicas: dejan de oficiar y vuelven al trabajo
  else devolverOficiantes(estado, bando, j.ritual.apartados ?? 0, esc); // nórdicos y Roma: los apartados vuelven junto al escenario (o al principal)
  j.ritual = null;
  return { tipo: 'ritual', bando, estado: 'cancelado', nombre: CULTOS[j.culto].nombre, devuelto };
}

// Cada pulso: avanza los rituales en marcha (se cortan si el escenario cayó) y la máquina empieza el suyo en cuanto puede. Devuelve los sucesos.
export function pasoDeRitual(estado, ia) {
  const sucesos = [];
  for (const b of BANDOS) {
    const j = estado.jugadores[b];
    if (ia.includes(b) && !j.ritual && !motivoNoRitual(estado, b)) sucesos.push(empezarRitual(estado, b));
    if (!j.ritual) continue;
    const r = ritualDe(j.culto), esc = estado.edificios.find((e) => e.id === j.ritual.edificio && e.bando === b && e.terminado);
    const of = j.ritual.oficiantes, caidos = of ? of.filter((id) => !sigueVivo(estado, id)).length : 0; // el ritual también se rompe si caen demasiados oficiantes
    const sinOficiantes = of && (j.ritual.puestos ? caidos * 2 > of.length : caidos >= (r.corte ?? Math.ceil(of.length / 2))); // mexicas: más de la mitad; Roma: `corte` (o la mitad)
    if (!esc || sinOficiantes) { // el rival derribó el escenario o cayeron los oficiantes: se pierde parte del coste y los obreros (si vuelven) regresan
      const dev = r.reembolso ?? 0;
      if (dev) { j.recursos.favor = (j.recursos.favor ?? 0) + Math.floor(r.favor * dev); for (const [k, n] of Object.entries(r.recursos)) j.recursos[k] = (j.recursos[k] ?? 0) + Math.floor(n * dev); }
      if (j.ritual.puestos) soltarOficiantes(estado, j.ritual, false); // mexicas: vuelven al trabajo
      else if (r.vuelven === true) devolverOficiantes(estado, b, j.ritual.apartados ?? 0, null); // 'alAcabar' (nórdicos): al cortarse se pierden
      j.ritual = null; sucesos.push({ tipo: 'ritual', bando: b, estado: 'cortado', nombre: CULTOS[j.culto].nombre }); continue;
    }
    const vivos = vivosDe(estado, j.ritual);
    if (j.ritual.puestos) for (const u of vivos) { quitarTareas(u); const p = j.ritual.puestos?.[u.id]; if (p && (u.fila !== p[0] || u.columna !== p[1]) && !estado.unidades.some((x) => x.fila === p[0] && x.columna === p[1])) { u.fila = p[0]; u.columna = p[1]; } }
    j.ritual.restante -= 1;
    if (j.ritual.restante <= 0) {
      if (j.ritual.puestos) soltarOficiantes(estado, j.ritual, !r.vuelven); // mexicas: vuelven al trabajo o, en el Pacto, desaparecen
      else if (r.vuelven) devolverOficiantes(estado, b, j.ritual.apartados ?? 0, esc);
      j.ritual = null; j.convertido = true;
      const tr = transformarCivilizacion(estado, b); // los soldados corrientes pasan a su versión del culto y la civilización queda con su forma (transformacion.js)
      const vida = CULTOS[j.culto].conversion?.vidaPct ?? 0; // los demás soldados (héroe, gigante…) también ganan la vida extra (los transformados ya salen con ella; los nuevos nacen con ella)
      if (vida) for (const u of estado.unidades.filter((x) => x.bando === b && !UNIDADES[x.tipo]?.esAldeano && !tr.ids.includes(x.id))) { const nuevo = Math.round(u.pvMax * (1 + vida)); u.pv += nuevo - u.pvMax; u.pvMax = nuevo; }
      sucesos.push({ tipo: 'ritual', bando: b, estado: 'termina', nombre: CULTOS[j.culto].nombre, forma: j.forma, transformadas: tr.unidades });
    }
  }
  return sucesos;
}

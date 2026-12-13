// Convierte unidades, terrenos y combates en datos sencillos para los paneles (fichas, terreno, previsión,
// ayuda del triángulo). Para quién: el panel inferior y la hoja de ayuda. No calcula reglas: todo sale del
// estado, de las funciones de las reglas o de datos.js (los números nunca se escriben aquí a mano).
// Módulo: vista (lógica sin pantalla, se prueba con node --test).

import {
  UNIDADES, TERRENOS, EVOLUCION, FACULTADES, MOVIMIENTO, TRIANGULO_ARMAS, COMBATE, VOLADOR, ARMAS, CALIDADES, OBJETOS, REGLAS_ARMAS, INVENTARIO,
  NIVELES, AZAR, ESTADISTICAS, NOMBRE_ESTADISTICA, OBJETOS_EVOLUCION, TALENTOS, ESTADISTICAS_CAMPANA,
} from '../reglas/datos.js';
import { facultadActiva, estaMellada, usosMaximos, poderDe, familiasPermitidas, huecosOcupados, tieneObsidiana, datosDeObjeto } from '../reglas/equipo.js';
import { esCampana, estadoDeEvolucion, talentoDe, talentosElegibles } from '../reglas/niveles.js';
import { costeEntrar } from '../reglas/index.js';
import { defensaDelTerreno } from '../reglas/estado.js';

const NOMBRE_BANDO = { romanos: 'Roma', mexicas: 'Mexicas' };
export const nombreBando = (bando) => NOMBRE_BANDO[bando] ?? bando;

// Identificador del arma (clave de ARMAS en datos.js) a partir del arma de una unidad: sirve para elegir su icono.
export const idDeArma = (arma) => Object.entries(ARMAS).find(([, a]) => a.nombre === arma.nombre)?.[0] ?? null;
// Retrato de una unidad: el de su tipo; el rango 3 usa el del mítico (nombre sin acentos, como el archivo).
export function idRetrato(tipo, rango) {
  const mitico = UNIDADES[tipo]?.evolucion?.rango3;
  if (rango >= 3 && mitico) return mitico.nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return tipo;
}

// Nombres para personas de las categorías de arma y de las formas de moverse.
export const NOMBRE_CATEGORIA = { espada: 'Espada', lanza: 'Lanza', hacha: 'Hacha', distancia: 'Distancia', magia: 'Magia' };
export const NOMBRE_FORMA = { pie: 'A pie', acorazado: 'Acorazado', montado: 'Montado', volador: 'Volador', anfibio: 'Anfibio', maquina: 'Máquina' };
// Formas de moverse que hoy usa alguna unidad (anfibio y máquina están listas en las reglas, pero aún no salen en pantalla).
const FORMAS_EN_USO = [...new Set(Object.values(UNIDADES).map((u) => u.seMueve))];
const minuscula = (t) => t.charAt(0).toLowerCase() + t.slice(1);
const mayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// ---------------------------------------------------------------
// Texto corto de cada facultad (los números salen de FACULTADES en datos.js)
// ---------------------------------------------------------------
const TEXTO_FACULTAD = {
  estocada_formacion: (f) => `+${f.bono} de daño si tiene un aliado contiguo.`,
  filo_obsidiana: (f) => `+${f.bono} de daño contra quien no va acorazado; ${String(f.bonoContraAcorazado).replace('-', '−')} contra acorazados.`,
  muro_lanzas: (f) => `+${f.bono} de daño cuando contraataca.`,
  alcance_largo: (f) => `+${f.bono} de daño cuando inicia el ataque.`,
  carga: (f) => `+${f.bono} de daño si se movió ${f.casillasMinimas} casillas o más antes de atacar.`,
  abrir_brecha: () => 'Ignora la defensa que el terreno da al rival.',
  aturdir: (f) => `Al capturar, el golpe pierde solo ${f.reduccionCaptura} de daño en vez de la mitad.`,
};

// Texto de alcance: «2» o «1-2».
export const textoAlcance = (u) => (u.alcanceMinimo !== undefined && u.alcanceMinimo !== u.alcance ? `${u.alcanceMinimo}-${u.alcance}` : String(u.alcance));

// Lo que hace el arma de la unidad: su facultad o, si no la tiene (distancia, magia), cómo ataca.
export function textoFacultad(u) {
  const id = u.arma.facultad;
  if (id && FACULTADES[id] && estaMellada(u)) {
    return { nombre: FACULTADES[id].nombre, texto: `Sin efecto: el arma está mellada y no tiene su facultad hasta que se repare. ${TEXTO_FACULTAD[id]?.(FACULTADES[id]) ?? ''}`.trim(), mellada: true };
  }
  if (id && FACULTADES[id]) {
    const f = FACULTADES[id];
    return { nombre: f.nombre, texto: (TEXTO_FACULTAD[id]?.(f)) ?? '' };
  }
  if (u.arma.categoria === 'magia') return { nombre: null, texto: 'Daño con la resistencia (RES) del rival: ignora defensa, terreno y escudo.' };
  if (u.arma.categoria === 'distancia') {
    return { nombre: null, texto: `Ataca a distancia ${textoAlcance(u)}; ×${COMBATE.distanciaContraVolador} contra voladores; +${COMBATE.colinaAlcanceDistancia} de alcance en colina.` };
  }
  return { nombre: null, texto: '' };
}

// Costes de entrar en cada terreno para la forma de moverse de la unidad (con el bosque propio si lo tiene).
const costeTexto = (c) => (c === null ? 'no pasa' : String(c));
function textoCostes(u) {
  const t = MOVIMIENTO[u.seMueve];
  if (u.seMueve === 'volador') return `Entrar cuesta ${t['.']} en cualquier terreno; puede posarse sobre el agua y cruza ${nombresTerreno(VOLADOR.noTerminaEn)} sin poder terminar encima.`;
  const bosque = u.costeBosque ?? t.B;
  const agua = t.A === null ? '' : ` · ${TERRENOS.A.nombre} ${t.A}`;
  return `Entrar: ${TERRENOS['.'].nombre} ${t['.']} · ${TERRENOS.B.nombre} ${costeTexto(bosque)} · ${TERRENOS.C.nombre} ${costeTexto(t.C)}${agua} · ${TERRENOS.V.nombre} ${costeTexto(t.V)} · ${TERRENOS.P.nombre} ${costeTexto(t.P)}.`;
}
const nombresTerreno = (letras) => letras.map((l) => TERRENOS[l].nombre).join(' y ');

// Aviso al elegir una unidad voladora: qué puede y qué no (vacío para las demás).
export function avisoMovimiento(u) {
  return u.seMueve === 'volador' ? `Vuela: cruza todo y puede posarse sobre el agua, pero no terminar en ${nombresTerreno(VOLADOR.noTerminaEn)}.` : '';
}

// Frase de cada terreno nuevo del río (los números salen de datos.js). La tarjeta de terreno y la ayuda la usan.
const NOTA_TERRENO = {
  A: () => 'Las voladoras lo cruzan y pueden posarse sobre él. Para el resto es una barrera.',
  V: () => 'Agua poco profunda: se cruza despacio y quien no vuele ni sea anfibio queda más expuesto mientras esté dentro.',
  P: () => 'Cruza el río sin penalización. Es el único paso del agua para las acorazadas.',
};

// ---------------------------------------------------------------
// Ficha de una unidad
// ---------------------------------------------------------------

// Lo que le falta a la unidad para subir de rango, escrito para una persona.
export function textoProgreso(u) {
  const base = UNIDADES[u.tipo];
  const umbrales = EVOLUCION.umbrales[u.bando];
  const puntos = u.bando === 'romanos' ? u.veteranía : u.capturas;
  const nombrePuntos = u.bando === 'romanos' ? 'Veteranía' : 'Capturas';
  if (u.rango >= 3) return { etiqueta: nombrePuntos, texto: `${puntos} · rango máximo (mítico)` };
  if (u.rango === 1) {
    return { etiqueta: nombrePuntos, texto: `${puntos} de ${umbrales.rango2} para rango 2` };
  }
  if (base.evolucion.rango3) {
    return { etiqueta: nombrePuntos, texto: `${puntos} de ${umbrales.rango3} para rango 3 (mítico)` };
  }
  return { etiqueta: nombrePuntos, texto: `${puntos} · rango máximo de su línea` };
}

// Estado de desgaste de un arma (la equipada o la de la mochila): calidad, poder, usos y avisos. `a` = { id, calidad, usos } o undefined.
// estado: 'sin-desgaste' (la magia), 'sana', 'pocos' (le quedan REGLAS_ARMAS.avisoUsosPocos o menos) o 'mellada'.
export function estadoDeArma(a) {
  if (!a) return { calidad: 'basica', calidadNombre: CALIDADES.basica.nombre, poder: 0, usos: null, usosMax: null, mellada: false, pocos: false, estado: 'sin-desgaste', textoUsos: '', obsidiana: false, obsidianaPoder: 0, textoObsidiana: '' };
  const max = usosMaximos(a.id, a.calidad);
  const mellada = a.usos === 0;
  const pocos = a.usos !== null && a.usos > 0 && a.usos <= REGLAS_ARMAS.avisoUsosPocos;
  const estado = a.usos === null ? 'sin-desgaste' : mellada ? 'mellada' : pocos ? 'pocos' : 'sana';
  const textoUsos = a.usos === null ? 'No se desgasta' : mellada ? 'Mellada: sin usos' : pocos ? `Quedan pocos usos: ${a.usos} de ${max}` : `${a.usos} de ${max} usos`;
  // Filo de obsidiana mexica (REGLAS-3 apartado 2.2): +1 de poder y 10 usos menos. Los números salen de datos.js.
  const obsidiana = tieneObsidiana(a.id);
  const textoObsidiana = obsidiana ? `Obsidiana mexica: corta más (+${REGLAS_ARMAS.obsidiana.poder} de poder) pero se mella antes (${REGLAS_ARMAS.obsidiana.usosMenos} usos menos).` : '';
  return { calidad: a.calidad, calidadNombre: CALIDADES[a.calidad].nombre, poder: poderDe(a.id, a.calidad), usos: a.usos, usosMax: max, mellada, pocos, estado, textoUsos, obsidiana, obsidianaPoder: obsidiana ? REGLAS_ARMAS.obsidiana.poder : 0, textoObsidiana };
}

// Una cosa de la mochila para mostrarla: arma (con sus usos) u objeto (con los que le quedan).
export function fichaDeItem(it) {
  if (it.tipo === 'arma') {
    const e = estadoDeArma(it);
    return { tipo: 'arma', id: it.id, nombre: ARMAS[it.id].nombre, categoriaNombre: NOMBRE_CATEGORIA[ARMAS[it.id].categoria], ...e, texto: `${e.calidadNombre}${e.obsidiana ? ' · Obsidiana' : ''} · ${e.textoUsos}` };
  }
  const o = datosDeObjeto(it.id);
  return { tipo: 'objeto', id: it.id, nombre: o.nombre, usos: it.usos, usosMax: o.usos, pasivo: o.efecto === 'pasivo', evolucion: o.efecto === 'evolucion', estado: 'sana', texto: textoObjeto(it) };
}

// Frase de lo que hace un objeto y los usos que le quedan (los números salen de datos.js).
export function textoObjeto(it) {
  const o = datosDeObjeto(it.id);
  const usos = it.usos === null ? '' : ` (${it.usos} ${it.usos === 1 ? 'uso' : 'usos'})`;
  switch (o.efecto) {
    case 'curar': return `Cura ${o.cura} PV a ti o a un aliado contiguo${usos}. Gasta la acción.`;
    case 'curarse': return `Cura ${o.cura} PV a quien lo usa${usos}. Gasta la acción.`;
    case 'afilar': return `Devuelve ${o.usosDevueltos} usos al arma que empuñas${usos}. Gasta la acción.`;
    case 'evolucion': return `Hace evolucionar a quien tenga nivel ${o.nivelMinimo} (${o.rangoDestino === 2 ? 'primera' : 'segunda'} evolución). Se gasta al usarlo y gasta la acción.`;
    default:
      if (o.res) return `+${o.res} de resistencia mágica mientras lo lleves.`;
      if (o.escudoDistancia) return `−${o.escudoDistancia} al daño de armas de distancia mientras lo lleves.`;
      if (o.mov) return `+${o.mov} de movimiento mientras lo lleves.`;
      return '';
  }
}

// El equipo entero de una unidad para el panel: arma equipada, mochila y huecos.
export function fichaDeEquipo(u) {
  const mochila = (u.equipo?.mochila ?? []).map(fichaDeItem);
  const ocupados = u.equipo ? huecosOcupados(u) : 1;
  return { arma: { id: u.equipo?.arma?.id ?? idDeArma(u.arma), nombre: u.arma.nombre, ...estadoDeArma(u.equipo?.arma) }, mochila, huecos: INVENTARIO.huecos, ocupados, libres: INVENTARIO.huecos - ocupados };
}

// Ficha de una unidad para el panel: estadísticas, arma (categoría, nombre y facultad), forma de moverse y RES.
export function fichaDeUnidad(u, estado) {
  const turnoPropio = estado.bandoActivo === u.bando;
  let situacion = '';
  if (u.actuado) situacion = 'Agotada: ya ha actuado';
  else if (u.movido) situacion = 'Ya se ha movido';
  else if (turnoPropio) situacion = 'Lista para actuar';
  return {
    id: u.id, tipo: u.tipo, bando: u.bando, bandoNombre: nombreBando(u.bando),
    nombre: u.nombre, rango: u.rango, papel: u.papel,
    pv: u.pv, pvMax: u.pvMax, fue: u.fue, def: u.def, res: u.res, vel: u.vel, mov: u.mov, alcance: u.alcance,
    alcanceTexto: textoAlcance(u),
    arma: { categoria: u.arma.categoria, categoriaNombre: NOMBRE_CATEGORIA[u.arma.categoria] ?? u.arma.categoria, nombre: u.arma.nombre, id: idDeArma(u.arma), ...estadoDeArma(u.equipo?.arma) },
    equipo: fichaDeEquipo(u),
    retrato: idRetrato(u.tipo, u.rango),
    // La facultad del arma es PASIVA: se aplica sola en el combate; nunca es un botón ni una acción.
    pasiva: Boolean(u.arma.facultad) && !estaMellada(u),
    facultad: textoFacultad(u),
    seMueve: u.seMueve, seMueveNombre: NOMBRE_FORMA[u.seMueve] ?? u.seMueve, costes: textoCostes(u),
    progreso: textoProgreso(u), situacion,
    gemelo: u.id === 'jinete' && u.rango >= 3 ? (u.gemeloUsado ? 'Gemelo inmortal ya usado' : 'Gemelo inmortal disponible') : '',
    campana: esCampana(estado) ? fichaDeCampana(u, estado) : null,
  };
}

// Lo que solo tiene el reglamento campaña en la ficha de una unidad: nivel, experiencia, las nueve estadísticas, el talento y
// si puede evolucionar. Con el reglamento clásico no existe (la ficha queda como siempre).
export const SIGLA_ESTADISTICA = { pvMax: 'PV', fue: 'FUE', mag: 'MAG', def: 'DEF', res: 'RES', hab: 'HAB', agi: 'AGI', vel: 'VEL', sue: 'SUE' };
export function fichaDeCampana(u, estado) {
  const t = talentoDe(u);
  const evo = estadoDeEvolucion(estado, u);
  return {
    nivel: u.nivel, xp: u.xp, xpMax: NIVELES.xpPorNivel, nivelMaximo: u.nivel >= NIVELES.maximo,
    estadisticas: ESTADISTICAS.map((k) => ({ id: k, sigla: SIGLA_ESTADISTICA[k], nombre: NOMBRE_ESTADISTICA[k], valor: u[k] })),
    talento: t ? { id: t.id, nombre: t.nombre, texto: t.texto } : null,
    talentoPendiente: Boolean(u.talentoPendiente),
    talentosPorElegir: u.talentoPendiente ? talentosElegibles(u).map((x) => ({ id: x.id, nombre: x.nombre, texto: x.texto })) : [],
    evolucion: evo,
    textoEvolucion: evo ? (evo.puede ? `Puede evolucionar ahora con ${evo.nombre} (acción «Objeto»).` : `Lleva ${evo.nombre}: ${evo.motivo}`) : '',
  };
}

// ---------------------------------------------------------------
// Ficha del terreno de una casilla (con el coste de la unidad elegida, si la hay)
// ---------------------------------------------------------------

// Sin unidad: coste a pie y, aparte, lo que cambia para las demás formas de moverse. Con { estado, unidad }:
// el coste y la defensa que dicen las reglas para esa unidad concreta.
export function fichaDeTerreno(letra, fila, columna, { estado = null, unidad = null } = {}) {
  const t = TERRENOS[letra];
  const partes = [];
  const extra = [];
  const volador = unidad?.seMueve === 'volador';
  if (unidad && estado) {
    const coste = costeEntrar(estado, unidad, fila, columna);
    const forma = minuscula(NOMBRE_FORMA[unidad.seMueve] ?? unidad.seMueve);
    if (coste === null) partes.push(`${unidad.nombre} (${forma}) no puede cruzarlo`);
    else partes.push(`${unidad.nombre} (${forma}): entrar cuesta ${coste} de movimiento`);
    if (volador && VOLADOR.noTerminaEn.includes(letra)) extra.push('Puede cruzarlo, pero no terminar su movimiento aquí.');
    if (volador && letra === 'A') extra.push('Puede posarse sobre el agua: terminar aquí sí vale.');
  } else {
    if (t.coste === null) partes.push('No se puede cruzar a pie');
    else partes.push(`Entrar a pie cuesta ${t.coste} de movimiento`);
    const otros = [];
    for (const forma of FORMAS_EN_USO.filter((f) => f !== 'pie')) {
      const c = MOVIMIENTO[forma][letra];
      if (c !== t.coste) otros.push(`${minuscula(NOMBRE_FORMA[forma])}: ${costeTexto(c)}`);
    }
    if (otros.length) extra.push(mayuscula(otros.join(' · ')));
    if (VOLADOR.noTerminaEn.includes(letra)) extra.push('Los voladores lo cruzan, pero no terminan aquí.');
  }
  // Defensa: la que daría a esa unidad (si hay una elegida) o la del terreno.
  if (unidad && estado) {
    // Si la unidad no puede entrar, no tiene sentido decir qué defensa tendría dentro.
    const d = costeEntrar(estado, unidad, fila, columna) === null ? 0 : defensaDelTerreno(estado, { ...unidad, fila, columna });
    if (d > 0) partes.push(`+${d} de defensa mientras esté dentro`);
    else if (d < 0) partes.push(`${-d} menos de defensa mientras esté dentro`);
    else if (volador && t.defensa !== 0 && costeEntrar(estado, unidad, fila, columna) !== null) partes.push('Un volador no recibe la defensa del terreno');
  } else if (t.defensa > 0) partes.push(`+${t.defensa} de defensa a quien esté dentro`);
  else if (t.defensa < 0) partes.push(`${-t.defensa} menos de defensa a quien esté dentro (salvo voladores y anfibios)`);
  if (NOTA_TERRENO[letra]) extra.push(NOTA_TERRENO[letra](t));
  if (letra === 'C') extra.push(`Las armas de distancia ganan +${COMBATE.colinaAlcanceDistancia} de alcance desde aquí.`);
  return {
    letra, fila, columna,
    nombre: mayuscula(t.nombre),
    efecto: partes.join(' · '),
    extra: extra.join(' · '),
  };
}

// ---------------------------------------------------------------
// Previsión de combate: motivos cortos, con marca de ventaja (verde) o desventaja (roja)
// ---------------------------------------------------------------
const ROTULO_GOLPE = {
  ataque: 'Ataque', contraataque: 'Contraataque',
  segundo_ataque: 'Segundo ataque (VEL)', segundo_contraataque: 'Segundo contraataque (VEL)',
};

// Clasifica el texto de un motivo desde el punto de vista de quien golpea:
// 'malo' (le resta o le defiende el rival), 'bueno' (le suma) o 'info' (solo informa).
// Los textos los escriben las reglas (calcularGolpe); aquí solo se mira su forma.
export function clasificarMotivo(texto) {
  if (/desventaja|−\d|de defensa\)|frente a distancia|Rival en|del rival/i.test(texto)) return 'malo';
  if (/ventaja|\(\+\d|\(×\d|ignora|Ímpetu/i.test(texto)) return 'bueno';
  return 'info';
}
export const MARCA_MOTIVO = { bueno: { simbolo: '▲', texto: 'A favor' }, malo: { simbolo: '▼', texto: 'En contra' }, info: { simbolo: '•', texto: '' } };

// Facultades pasivas del arma de quien golpea en un golpe concreto: si se aplican o no y por qué.
// Se sabe por el texto de los motivos que escriben las reglas (si la facultad cuenta, sale su nombre) y, si no sale,
// por la condición que dice datos.js (casillas mínimas de la Carga, solo al iniciar, solo al contraatacar, aliado contiguo).
function facultadesDelGolpe(g, quien, motivos) {
  const id = quien.arma?.facultad;
  const info = id ? FACULTADES[id] : null;
  if (!info) return [];
  const aplica = motivos.find((m) => m.startsWith(info.nombre));
  if (aplica) return [{ nombre: info.nombre, aplica: true, texto: aplica }];
  const inicia = !String(g.tipo).includes('contraataque');
  const no = (texto) => [{ nombre: info.nombre, aplica: false, texto: `${info.nombre}: ${texto}` }];
  if (motivos.some((m) => m.startsWith('Arma mellada'))) return no('arma mellada, sin facultad'); // el motivo lo escriben las reglas
  switch (id) {
    case 'carga':
      if (!inicia) return no('solo al iniciar el ataque');
      return no(`necesita mover ${info.casillasMinimas} casillas (ha movido ${quien.casillasMovidas ?? 0})`);
    case 'muro_lanzas': return no('solo al contraatacar');
    case 'alcance_largo': return no('solo al iniciar el ataque');
    case 'estocada_formacion': return no('necesita un aliado contiguo');
    default: return []; // filo, abrir brecha y aturdir: no tienen un «no se aplica» que contar
  }
}

// Usos del arma de un lado de la previsión: los de antes, los de después y si quedará mellada o ya lo está (null = no se desgasta).
function usosDeLado(antes, final) {
  if (antes === null || antes === undefined) return { usosAntes: null, usosFinal: null, melladaAntes: false, melladaTras: false };
  return { usosAntes: antes, usosFinal: final, melladaAntes: antes === 0, melladaTras: antes > 0 && final === 0 };
}

// Previsión de un combate escrita para el panel (a partir de preverCombate).
export function fichaDePrevision(prev, atacante, defensor) {
  const golpes = prev.golpes.map((g) => {
    const quienU = g.quien === 'atacante' ? atacante : defensor;
    const motivos = g.motivos ?? [];
    const facultades = facultadesDelGolpe(g, quienU, motivos);
    const nombresFacultad = facultades.map((f) => f.nombre);
    return {
      rotulo: ROTULO_GOLPE[g.tipo] ?? g.tipo,
      quien: quienU.nombre,
      quienLado: g.quien,
      bandoQuien: quienU.bando,
      contra: g.quien === 'atacante' ? defensor.nombre : atacante.nombre,
      dano: g.dañoAplicado,
      // Reglamento campaña: acierto y crítico del golpe y el daño si es crítico (la previsión supone que acierta sin crítico).
      ...(g.acierto !== undefined ? { acierto: g.acierto, critico: g.critico, danoCritico: g.danoCritico, danoEsperado: g.danoEsperado } : {}),
      pvTras: g.pvObjetivoTras,
      derriba: g.derriba, gemelo: g.gemelo, captura: g.captura,
      // Las facultades van aparte (con su etiqueta de pasiva); el resto de motivos, clasificados para pintarlos.
      facultades,
      motivos: motivos.filter((t) => !nombresFacultad.some((n) => t.startsWith(n))).map((texto) => ({ texto, clase: clasificarMotivo(texto) })),
      triangulo: motivos.some((t) => t.startsWith('Triángulo de armas: ventaja')) ? 'ventaja' : motivos.some((t) => t.startsWith('Triángulo de armas: desventaja')) ? 'desventaja' : null,
    };
  });
  const dañoDe = (lado) => golpes.filter((g) => g.quienLado === lado).reduce((a, g) => a + g.dano, 0);
  const lado = (x, u, l) => ({
    nombre: x.nombre, bando: x.bando, tipo: x.tipo, rango: x.rango, retrato: idRetrato(x.tipo, x.rango), arma: { nombre: x.arma.nombre, id: idDeArma(x.arma) },
    ...u, hace: dañoDe(l),
    // Ventaja o desventaja del triángulo de armas de este lado (según su primer golpe).
    triangulo: golpes.find((g) => g.quienLado === l)?.triangulo ?? null,
    // Campaña: % de acierto y de crítico del primer golpe de este lado y daño esperado de todo el combate.
    ...(golpes.find((g) => g.quienLado === l)?.acierto !== undefined ? {
      acierto: golpes.find((g) => g.quienLado === l).acierto, critico: golpes.find((g) => g.quienLado === l).critico,
      danoCritico: golpes.filter((g) => g.quienLado === l).length === 1 ? golpes.find((g) => g.quienLado === l).danoCritico : undefined, esperado: l === 'atacante' ? prev.esperadoAtacante : prev.esperadoDefensor,
    } : {}),
  });
  return {
    atacante: lado(atacante, { pvAntes: prev.pvAtacanteAntes, pvFinal: prev.pvAtacanteFinal, pvMax: atacante.pvMax, cae: prev.derribaAtacante, ...usosDeLado(prev.usosAtacanteAntes, prev.usosAtacanteFinal) }, 'atacante'),
    defensor: lado(defensor, { pvAntes: prev.pvDefensorAntes, pvFinal: prev.pvDefensorFinal, pvMax: defensor.pvMax, cae: prev.derribaDefensor, capturado: prev.capturaDefensor, ...usosDeLado(prev.usosDefensorAntes, prev.usosDefensorFinal) }, 'defensor'),
    capturar: prev.capturar,
    contraataco: prev.contraataco,
    campana: prev.golpes.some((g) => g.acierto !== undefined),
    golpes,
  };
}

// ---------------------------------------------------------------
// Ayuda del triángulo de armas (hoja del botón «?»): todo leído de datos.js
// ---------------------------------------------------------------
export function datosAyuda() {
  return {
    triangulo: Object.entries(TRIANGULO_ARMAS).map(([gana, pierde]) => ({
      gana, pierde, ganaNombre: NOMBRE_CATEGORIA[gana], pierdeNombre: NOMBRE_CATEGORIA[pierde],
    })),
    nota: `Quien tiene la ventaja hace +${COMBATE.triangulo} de daño; el otro hace ${COMBATE.triangulo} menos.`,
    extras: [
      { icono: 'distancia', texto: `Flechas y dardos: ×${COMBATE.distanciaContraVolador} de daño contra voladores.` },
      { icono: 'lanza', texto: `Lanza: +${COMBATE.lanzaContraMontado} de daño contra monturas (no contra voladores).` },
      { icono: 'hacha', texto: `Hacha: +${COMBATE.hachaContraAcorazado} de daño contra acorazados.` },
      { icono: 'magia', texto: 'Magia: usa la resistencia (RES) del rival; ignora defensa, terreno, formación y escudo.' },
      { icono: 'distancia', texto: `En colina, las armas de distancia ganan +${COMBATE.colinaAlcanceDistancia} de alcance.` },
    ],
    equipo: [
      { icono: null, texto: `Cada golpe que das (también al contraatacar) gasta 1 uso del arma. Una básica aguanta ${CALIDADES.basica.usos} golpes; la buena ${CALIDADES.buena.usos}, la maestra ${CALIDADES.maestra.usos} y la legendaria ${CALIDADES.legendaria.usos}, y pegan +${CALIDADES.buena.poder}, +${CALIDADES.maestra.poder} y +${CALIDADES.legendaria.poder}.` },
      { icono: null, texto: `Obsidiana (mexicas): el macuahuitl y el tepoztopilli llevan filo de obsidiana. Cortan más (+${REGLAS_ARMAS.obsidiana.poder} de poder) pero se mellan antes (${REGLAS_ARMAS.obsidiana.usosMenos} usos menos que una arma normal de su calidad). La tarjeta lo marca con «Obsidiana +${REGLAS_ARMAS.obsidiana.poder}».` },
      { icono: null, texto: `Con 0 usos el arma queda mellada: no se pierde, pero hace ${REGLAS_ARMAS.danoMellada} menos de daño y pierde su facultad. La tarjeta avisa cuando quedan ${REGLAS_ARMAS.avisoUsosPocos} o menos.` },
      { icono: 'bolsa', texto: `Cada unidad lleva ${INVENTARIO.huecos} huecos: el arma que empuña y hasta ${INVENTARIO.huecos - 1} cosas más (otras armas u objetos).` },
      { icono: 'vendas', texto: `«Objeto» usa uno y gasta la acción. Vendas: curan ${OBJETOS.vendas.cura} PV a ti o a un aliado contiguo (${OBJETOS.vendas.usos} usos). Vino y pulque: ${OBJETOS.vino.cura} PV a ti. Piedra de afilar: devuelve ${OBJETOS.piedra.usosDevueltos} usos al arma (${OBJETOS.piedra.usos} usos).` },
      { icono: 'amuleto', texto: `Se llevan sin usar: el amuleto da +${OBJETOS.amuleto.res} de resistencia mágica, el escudo de mimbre quita ${OBJETOS.escudo.escudoDistancia} al daño de distancia y las botas dan +${OBJETOS.botas.mov} de movimiento.` },
      { icono: 'intercambio', texto: '«Equipar» (cambiar de arma) e «Intercambiar» (dar o cambiar algo con un aliado contiguo) son gratis, una vez por turno cada uno, antes de actuar. Solo se empuñan armas de la familia de la clase.' },
      { icono: null, texto: 'Los mexicas, al capturar, se quedan con el arma del capturado con los usos que le quedaran. Derribar no la da.' },
    ],
    campana: datosAyudaCampana(),
    marcas: 'En la previsión, ▲ verde es a tu favor y ▼ rojo es en tu contra.',
    pasivas: 'Las facultades de las armas (Carga, Muro de lanzas…) son pasivas: se aplican solas en el combate. No son botones.',
    // Formas de moverse (con lo que cuesta entrar en llano, bosque y colina) y terrenos, leídos de datos.js.
    formas: FORMAS_EN_USO.map((id) => ({
      id, nombre: NOMBRE_FORMA[id],
      texto: id === 'volador'
        ? `Cruza todo y puede posarse sobre el agua; solo no puede terminar en ${nombresTerreno(VOLADOR.noTerminaEn)}.`
        : `Entrar: llano ${MOVIMIENTO[id]['.']}, bosque ${MOVIMIENTO[id].B}, colina ${MOVIMIENTO[id].C}, vado ${costeTexto(MOVIMIENTO[id].V)}, puente ${MOVIMIENTO[id].P}.`,
    })),
    terrenos: Object.entries(TERRENOS).map(([letra, t]) => ({ letra, nombre: mayuscula(t.nombre), coste: t.coste, defensa: t.defensa, nota: NOTA_TERRENO[letra]?.(t) ?? '' })),
  };
}

// Explicación en llano de las estadísticas, probabilidades, niveles y evoluciones (hoja «?»). Los números salen de datos.js.
// Vocabulario para quien juega: «probabilidad de acertar / esquivar», «golpe crítico»; nunca «tirada», «dado» ni «azar».
export function datosAyudaCampana() {
  const a = AZAR.acierto, c = AZAR.critico;
  return [
    { titulo: 'Acertar y esquivar', texto: `Cada golpe tiene una probabilidad de acertar y el rival una de esquivarlo; la previsión te da el porcentaje antes de confirmar. Depende de las estadísticas de cada unidad: más Habilidad (HAB) de quien golpea, más fácil acertar; más Agilidad (AGI) de quien recibe, más fácil esquivar. La Suerte (SUE) cuenta a favor de cada uno. El bosque quita ${a.terreno.B} puntos de probabilidad al que ataca y la colina ${a.terreno.C}; la ventaja del triángulo de armas suma ${a.triangulo} y la desventaja resta ${a.triangulo}. Siempre queda entre ${a.minimo} % y ${a.maximo} %. Si el golpe se esquiva sale «Falla»: no hace daño, pero el arma se gasta igual.` },
    { titulo: 'Golpe crítico', texto: `Un golpe puede ser crítico: hace ×${c.multiplicador} de daño (redondeado hacia abajo) y sale «¡Crítico!». Depende de la Habilidad y del arma, y la Suerte del rival lo reduce. Capturar nunca es crítico. La previsión muestra el daño normal, el de crítico y el daño medio esperado.` },
    { titulo: 'Velocidad', texto: 'La Velocidad (VEL) no cambia la probabilidad de esquivar: da un segundo golpe a quien supera al rival en 3 puntos o más.' },
    { titulo: 'Nada se repite', texto: 'Lo que pasa en cada golpe queda decidido al confirmar el ataque y se guarda con la partida: recargar la página o cancelar un movimiento no lo cambia. La previsión no decide nada, solo calcula.' },
    { titulo: 'Niveles', texto: `Cada unidad gana experiencia: atacar da ${NIVELES.xpAtacar}, derribar ${NIVELES.xpDerribar} más, capturar ${NIVELES.xpCapturar} más, apoyar ${NIVELES.xpApoyar} y ganar la batalla ${NIVELES.xpTerminarBatalla}. Contra un rival de más nivel se gana más (${NIVELES.xpPorNivelDeDiferencia} por cada nivel de diferencia) y contra uno de menos, menos. Con ${NIVELES.xpPorNivel} puntos se sube de nivel (máximo ${NIVELES.maximo}) y se ganan entre ${NIVELES.puntosMin} y ${NIVELES.puntosMax} puntos de estadísticas, repartidos según la clase.` },
    { titulo: 'Las nueve estadísticas', texto: 'Vida (PV), Fuerza (FUE), Magia (MAG, la que usan los magos para dañar), Defensa (DEF), Resistencia (RES), Habilidad (HAB), Agilidad (AGI), Velocidad (VEL) y Suerte (SUE).' },
    { titulo: 'Talento', texto: `En el nivel ${NIVELES.nivelTalento} se elige un talento entre dos. Los de los niveles 25 y 40 todavía no están escritos.` },
    { titulo: 'Evolucionar', texto: `Hace falta nivel ${NIVELES.nivelEvolucion1} (o ${NIVELES.nivelEvolucion2} para la segunda) y su objeto: ${Object.values(OBJETOS_EVOLUCION).map((o) => o.nombre).join(', ')}. Se usa con «Objeto», gasta la acción y el objeto. Ya no se evoluciona por veteranía ni por capturas.` },
    { titulo: 'Caer', texto: 'Quien cae queda herido y sale de la batalla; en esta escaramuza no vuelve.' },
  ];
}

// «Cómo se juega» para quien juega: lo básico sin las líneas de veteranía y capturas, que ya no mandan sobre los rangos.
export function datosComoSeJuegaNuevo() {
  return datosComoSeJuega().filter((t) => !/veteranía|con capturas/.test(t));
}

// Lo básico para empezar a jugar (hoja «?» y pantalla de inicio). Los números salen de datos.js.
export function datosComoSeJuega() {
  const { umbrales } = EVOLUCION;
  const { veteraniaPorAtaque, veteraniaPorDerribo } = EVOLUCION;
  return [
    'Toca una de tus unidades. Se marcan en azul las casillas a las que puede ir.',
    'Tras moverla, elige su acción: atacar, capturar, orden, curar, usar un objeto o esperar. Cada unidad actúa una vez por turno.',
    `Las armas se gastan: cada golpe resta un uso y a 0 queda mellada (−${REGLAS_ARMAS.danoMellada} de daño). Cada unidad lleva ${INVENTARIO.huecos} huecos para su arma y sus objetos: vendas, vino, piedra de afilar…`,
    'Cuando hayas movido lo que quieras, pulsa «Terminar turno». Gana quien deje al rival sin unidades.',
    `Roma sube de rango con veteranía: ${umbrales.romanos.rango2} puntos para el rango 2 y ${umbrales.romanos.rango3} para el rango 3 (mítico). Atacar da ${veteraniaPorAtaque} punto y derribar ${veteraniaPorDerribo} más.`,
    `El río se cruza por el puente (el único paso para las acorazadas), por el vado (cuesta ${TERRENOS.V.coste} y quita ${-TERRENOS.V.defensa} de defensa) o volando: las voladoras pueden posarse sobre el agua.`,
    `Los mexicas suben de rango con capturas: ${umbrales.mexicas.rango2} captura para el rango 2 y ${umbrales.mexicas.rango3} para el rango 3 (mítico).`,
  ];
}

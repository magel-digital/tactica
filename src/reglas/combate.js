// Combate: alcance, daño de cada golpe con sus motivos, orden de los golpes y la previsión que ve el jugador.
// Para quién: partida.js (combate real), ia.js (puntuar) y la pantalla (mostrar la previsión con sus motivos).
// Módulo: núcleo (reglas). REGLAS.md apartados 4 a 6; REGLAS-2.md apartados 1, 2, 4 y 8; REGLAS-3.md apartado 2 (poder, usos y
// arma mellada) y apartado 4 (amuleto y escudo de mimbre). Con el reglamento clásico no hay azar; con el de campaña (REGLAS-3
// apartado 3.2) cada golpe puede fallar o ser crítico: el sorteo sale del azar con semilla guardada en el estado (azar.js).
//
// Regla de oro: preverCombate y resolverCombate usan EXACTAMENTE el mismo cálculo (calcularGolpe).
// preverCombate trabaja sobre una copia del estado; nunca cambia el estado que recibe.

import { COMBATE, FACULTADES, TRIANGULO_ARMAS, TERRENOS, UNIDADES, REGLAS_ARMAS, CALIDADES } from './datos.js';
import { facultadActiva, estaMellada, poderEquipado, resistenciaDe, escudoDeObjetos, poderObsidiana } from './equipo.js';
import { clonarEstado, unidadPorId, terrenoEn, distancia, aliadosContiguos, defensaDelTerreno } from './estado.js';
import { sortearPorcentaje } from './azar.js';
import { esCampana, probabilidadAcierto, probabilidadCritico, danoCritico, talentoDe } from './niveles.js';

// ---------------------------------------------------------------
// Alcance
// ---------------------------------------------------------------

// Distancias (Manhattan) a las que puede atacar esta unidad desde su casilla actual.
// Va desde alcanceMinimo hasta alcance. Solo las armas de distancia ganan +1 en colina
// (la magia no cambia de alcance en colina).
export function distanciasDeAtaque(estado, unidad) {
  let maximo = unidad.alcance;
  if (unidad.arma.categoria === 'distancia' && terrenoEn(estado, unidad.fila, unidad.columna) === 'C') {
    maximo += COMBATE.colinaAlcanceDistancia;
  }
  const distancias = [];
  for (let d = unidad.alcanceMinimo; d <= maximo; d += 1) distancias.push(d);
  return distancias;
}

// ¿Puede la unidad atacar a ese objetivo desde donde está ahora?
export function alcanceValido(estado, atacante, defensor) {
  return distanciasDeAtaque(estado, atacante).includes(distancia(atacante, defensor));
}

// ---------------------------------------------------------------
// Piezas del cálculo del daño (sin cambiar el estado)
// ---------------------------------------------------------------

// ¿Tiene el atacante ímpetu? (solo mexicas, sin ningún aliado contiguo) -> +2 FUE.
function impetuActivo(estado, atacante) {
  return atacante.bando === 'mexicas' && aliadosContiguos(estado, atacante).length === 0;
}

// Relación del triángulo entre dos categorías de arma: 1 si la primera vence a la segunda,
// -1 si la pierde y 0 si no hay relación (distancia y magia no entran en el triángulo).
export function relacionTriangulo(categoriaA, categoriaD) {
  if (TRIANGULO_ARMAS[categoriaA] === categoriaD) return 1;
  if (TRIANGULO_ARMAS[categoriaD] === categoriaA) return -1;
  return 0;
}

// Defensa que da el terreno a quien lo ocupa (negativa en el vado). Un volador no la recibe. Con
// Abrir brecha (ignora el terreno del rival) se pierde lo que el terreno SUMA, pero no lo que RESTA:
// el −1 del vado sigue valiendo (decisión 120).
function defensaDeTerreno(estado, defensor, ignorarTerreno) {
  const valor = defensaDelTerreno(estado, defensor);
  return ignorarTerreno ? Math.min(0, valor) : valor;
}

// Formación (solo Roma): +1 DEF por aliado contiguo, máximo +2.
function formacionDe(estado, defensor) {
  if (defensor.bando !== 'romanos') return 0;
  const aliados = aliadosContiguos(estado, defensor).length;
  return Math.min(aliados * COMBATE.formacionPorAliado, COMBATE.formacionMaximo);
}

// Aplica la captura a un daño ya calculado: la mitad, o −2 con Aturdir. Mínimo 1.
function aplicarCaptura(dano, facultad, motivos) {
  if (facultad === 'aturdir') {
    const reduccion = FACULTADES.aturdir.reduccionCaptura;
    motivos.push(`Aturdir: al capturar resta solo ${reduccion}`);
    return Math.max(COMBATE.dañoMinimo, dano - reduccion);
  }
  motivos.push('Captura: mitad de daño');
  return Math.max(COMBATE.dañoMinimo, Math.floor(dano / COMBATE.divisorCaptura));
}

// Ajustes del reglamento campaña a UN golpe (los talentos de nivel 10): suma al ataque y a la defensa del rival, con su texto.
// Con el reglamento clásico devuelve ceros y no escribe nada. fisico: false en magia (Protegido sube DEF, no RES).
function ajustesDeCampana(estado, atacante, defensor, iniciador, fisico, motivos) {
  const r = { ataque: 0, defensa: 0 };
  if (!esCampana(estado)) return r;
  const tA = talentoDe(atacante);
  const tD = talentoDe(defensor);
  if (tA?.danoContraataque && !iniciador) {
    r.ataque += tA.danoContraataque;
    motivos.push(`Talento ${tA.nombre} (+${tA.danoContraataque} al contraatacar)`);
  }
  if (tA?.alcance2 && distancia(atacante, defensor) === 2) {
    r.ataque -= tA.danoMenosLejos;
    motivos.push(`Talento ${tA.nombre}: golpe a 2 casillas (−${tA.danoMenosLejos})`);
  }
  const aliadosDelRival = aliadosContiguos(estado, defensor);
  if (fisico && tD?.defConAliado && aliadosDelRival.length > 0) {
    r.defensa += tD.defConAliado;
    motivos.push(`Talento ${tD.nombre} del rival (+${tD.defConAliado} de defensa)`);
  }
  if (aliadosDelRival.some((a) => talentoDe(a)?.danoAliadosMenos)) {
    r.defensa += 1;
    motivos.push('Talento Guardia de un aliado del rival (−1 de daño)');
  }
  return r;
}

// Lo que el reglamento campaña añade al resultado de un golpe: probabilidad de acierto, de crítico y daño si es crítico.
// Con el clásico devuelve {} (el resultado queda exactamente como siempre).
function extrasDeCampana(estado, atacante, defensor, dano, capturar) {
  if (!esCampana(estado)) return {};
  const triangulo = relacionTriangulo(atacante.arma.categoria, defensor.arma.categoria);
  const acierto = probabilidadAcierto(estado, atacante, defensor, triangulo);
  const critico = probabilidadCritico(atacante, defensor, { capturar });
  return { acierto: acierto.porcentaje, critico: critico.porcentaje, danoCritico: capturar ? dano : danoCritico(dano), trianguloAcierto: acierto.triangulo };
}

// Calcula UN golpe de atacante contra defensor sin cambiar nada. Devuelve:
//  - dano: lo que hace el golpe (mínimo 1; ya con la captura si corresponde).
//  - motivos: textos en español con cada bonus, penalización, multiplicador y defensa que cuenta.
//  - ventaja: true si el golpe tiene algún bonus o multiplicador a favor del atacante (la máquina lo usa).
// Opciones: capturar (solo golpes de captura del atacante) e iniciador (false si es un contraataque;
// decide las facultades que solo valen al iniciar o solo al contraatacar).
export function calcularGolpe(estado, atacante, defensor, { capturar = false, iniciador = true } = {}) {
  const motivos = [];
  let ventaja = false;
  const categoria = atacante.arma.categoria;
  const facultad = facultadActiva(atacante); // un arma mellada pierde su facultad
  const poder = poderEquipado(atacante);     // calidad del arma + filo de obsidiana: se suma a la FUE (0 en las básicas sin obsidiana)
  const obsidiana = atacante.equipo?.arma ? poderObsidiana(atacante.equipo.arma.id) : 0; // la parte del poder que es de la obsidiana
  const poderCalidad = poder - obsidiana;    // la parte que es de la calidad
  const calidad = atacante.equipo?.arma ? CALIDADES[atacante.equipo.arma.calidad].nombre.toLowerCase() : '';

  // Magia: FUE + ímpetu − RES. Ignora terreno, formación y escudo.
  if (categoria === 'magia') {
    let fue = (esCampana(estado) ? atacante.mag : atacante.fue) + poder; // en campaña los magos pegan con MAG, no con FUE
    if (poderCalidad > 0) motivos.push(`Arma ${calidad} (+${poderCalidad})`);
    if (obsidiana > 0) motivos.push(`Obsidiana mexica (+${obsidiana} de poder, se mella antes)`);
    const ajusteM = ajustesDeCampana(estado, atacante, defensor, iniciador, false, motivos);
    fue += ajusteM.ataque;
    if (impetuActivo(estado, atacante)) {
      fue += COMBATE.impetu;
      motivos.push(`Ímpetu (+${COMBATE.impetu})`);
    }
    motivos.push('Magia: usa la resistencia');
    let dano = fue - resistenciaDe(defensor) - ajusteM.defensa; // el amuleto suma RES
    if (dano < COMBATE.dañoMinimo) motivos.push('Mínimo de 1 de daño');
    dano = Math.max(COMBATE.dañoMinimo, dano);
    if (capturar) dano = aplicarCaptura(dano, facultad, motivos);
    return { dano, motivos, ventaja, ...extrasDeCampana(estado, atacante, defensor, dano, capturar) };
  }

  // Golpe físico (espada, lanza, hacha o distancia).
  let fue = atacante.fue + poder;
  let multiplicador = 1;
  if (poderCalidad > 0) motivos.push(`Arma ${calidad} (+${poderCalidad})`);
  if (obsidiana > 0) motivos.push(`Obsidiana mexica (+${obsidiana} de poder, se mella antes)`);
  if (estaMellada(atacante)) {
    fue -= REGLAS_ARMAS.danoMellada;
    motivos.push(`Arma mellada (−${REGLAS_ARMAS.danoMellada}): sin usos`);
  }

  if (impetuActivo(estado, atacante)) {
    fue += COMBATE.impetu;
    motivos.push(`Ímpetu (+${COMBATE.impetu})`);
  }

  // Triángulo de armas: +2 al que tiene la ventaja, −2 al que la tiene en contra.
  const triangulo = relacionTriangulo(categoria, defensor.arma.categoria);
  if (triangulo === 1) {
    fue += COMBATE.triangulo;
    motivos.push(`Triángulo de armas: ventaja (+${COMBATE.triangulo})`);
    ventaja = true;
  } else if (triangulo === -1) {
    fue -= COMBATE.triangulo;
    motivos.push(`Triángulo de armas: desventaja (−${COMBATE.triangulo})`);
  }

  // Eficacias contra formas de moverse.
  if (categoria === 'lanza' && defensor.seMueve === 'montado') {
    fue += COMBATE.lanzaContraMontado;
    motivos.push(`Lanza contra montura (+${COMBATE.lanzaContraMontado})`);
    ventaja = true;
  }
  if (categoria === 'hacha' && defensor.seMueve === 'acorazado') {
    fue += COMBATE.hachaContraAcorazado;
    motivos.push(`Hacha contra armadura (+${COMBATE.hachaContraAcorazado})`);
    ventaja = true;
  }
  if (categoria === 'distancia' && defensor.seMueve === 'volador') {
    multiplicador = COMBATE.distanciaContraVolador;
    motivos.push(`Flechas contra volador (×${COMBATE.distanciaContraVolador})`);
    ventaja = true;
  }

  // Talentos del reglamento campaña (nada con el clásico).
  const ajuste = ajustesDeCampana(estado, atacante, defensor, iniciador, true, motivos);
  fue += ajuste.ataque;

  // Facultad del arma (solo las que tienen efecto en el golpe).
  const ignoraTerreno = facultad === 'abrir_brecha';
  const info = facultad ? FACULTADES[facultad] : null;
  if (facultad === 'estocada_formacion' && aliadosContiguos(estado, atacante).length > 0) {
    fue += info.bono;
    motivos.push(`${info.nombre} (+${info.bono})`);
    ventaja = true;
  }
  if (facultad === 'filo_obsidiana') {
    if (defensor.seMueve === 'acorazado') {
      fue += info.bonoContraAcorazado;
      motivos.push(`${info.nombre} contra armadura (−${Math.abs(info.bonoContraAcorazado)})`);
    } else {
      fue += info.bono;
      motivos.push(`${info.nombre} (+${info.bono})`);
      ventaja = true;
    }
  }
  if (facultad === 'muro_lanzas' && !iniciador) {
    fue += info.bono;
    motivos.push(`${info.nombre} al contraatacar (+${info.bono})`);
    ventaja = true;
  }
  if (facultad === 'alcance_largo' && iniciador) {
    fue += info.bono;
    motivos.push(`${info.nombre} (+${info.bono})`);
    ventaja = true;
  }
  if (facultad === 'carga' && iniciador && atacante.casillasMovidas >= info.casillasMinimas) {
    fue += info.bono;
    motivos.push(`${info.nombre} (+${info.bono})`);
    ventaja = true;
  }

  // Defensas del rival: terreno, formación y escudo del Legionario (solo frente a distancia).
  let defensa = defensor.def;
  const terreno = defensaDeTerreno(estado, defensor, ignoraTerreno);
  if (terreno !== 0) {
    const nombreTerreno = TERRENOS[terrenoEn(estado, defensor.fila, defensor.columna)].nombre;
    const aCubierto = defensor.seMueve === 'anfibio' && terrenoEn(estado, defensor.fila, defensor.columna) === 'A';
    motivos.push(terreno > 0
      ? `${aCubierto ? 'A cubierto en el agua' : `Rival en ${nombreTerreno}`} (+${terreno} de defensa)`
      : `Rival en ${nombreTerreno} (−${-terreno} de defensa)`);
  }
  if (ignoraTerreno && defensaDeTerreno(estado, defensor, false) > 0) {
    motivos.push(`${info.nombre}: ignora la defensa del terreno`);
    ventaja = true;
  }
  defensa += terreno;
  const formacion = formacionDe(estado, defensor);
  if (formacion > 0) motivos.push(`Formación del rival (+${formacion} de defensa)`);
  defensa += formacion + ajuste.defensa;

  let escudo = 0;
  if (categoria === 'distancia' && UNIDADES[defensor.tipo].escudo) {
    escudo = UNIDADES[defensor.tipo].escudo;
    motivos.push(`Escudo del rival (−${escudo} frente a distancia)`);
  }
  const mimbre = categoria === 'distancia' ? escudoDeObjetos(defensor) : 0; // escudo de mimbre (objeto)
  if (mimbre > 0) {
    escudo += mimbre;
    motivos.push(`Escudo de mimbre del rival (−${mimbre} frente a distancia)`);
  }

  let dano = (fue - defensa - escudo) * multiplicador;
  if (dano < COMBATE.dañoMinimo) motivos.push('Mínimo de 1 de daño');
  dano = Math.max(COMBATE.dañoMinimo, dano);
  if (capturar) dano = aplicarCaptura(dano, facultad, motivos);
  return { dano, motivos, ventaja, ...extrasDeCampana(estado, atacante, defensor, dano, capturar) };
}

// Daño de UN golpe de atacante a defensor con el estado dado (sin cambiarlo). Ver calcularGolpe.
export function danoGolpe(estado, atacante, defensor, { capturar = false, iniciador = true } = {}) {
  return calcularGolpe(estado, atacante, defensor, { capturar, iniciador }).dano;
}

// ---------------------------------------------------------------
// Combate (orden de golpes, REGLAS apartado 5)
// ---------------------------------------------------------------

// ¿Puede el Gemelo inmortal (Dioscuro, una vez por partida) salvar a esta unidad del golpe?
function tieneGemelo(unidad) {
  const ev = UNIDADES[unidad.tipo].evolucion.rango3;
  return Boolean(ev && ev.gemeloInmortal && unidad.rango === 3 && !unidad.gemeloUsado);
}

// Gasta los usos de un golpe del arma equipada (lo CAMBIA). La magia no se desgasta. Devuelve { antes, despues, mellada }.
function gastarUso(unidad) {
  const arma = unidad.equipo?.arma;
  if (!arma || arma.usos === null) return { antes: null, despues: null, mellada: false };
  const antes = arma.usos;
  arma.usos = Math.max(0, arma.usos - REGLAS_ARMAS.usosPorGolpe);
  return { antes, despues: arma.usos, mellada: antes > 0 && arma.usos === 0 };
}

// Aplica un golpe sobre el estado (lo CAMBIA: úsalo solo sobre una copia).
// Devuelve el registro del golpe, con sus motivos y si tiene ventaja.
function aplicarGolpe(estado, quien, tipo, atacante, defensor, capturar, esperado = false) {
  const iniciador = tipo === 'ataque' || tipo === 'segundo_ataque';
  const calculo = calcularGolpe(estado, atacante, defensor, { capturar, iniciador });
  let dano = calculo.dano;
  // Reglamento campaña: se sortean DOS números por golpe (acierto y crítico) aunque el primero ya diga que falla, para que la
  // posición del azar dependa solo de cuántos golpes se han dado. En la previsión (esperado) no se sortea: se supone que acierta.
  let resultado;
  if (esCampana(estado)) {
    resultado = 'acierta';
    if (!esperado) {
      const tiradaAcierto = sortearPorcentaje(estado.azar);
      const tiradaCritico = sortearPorcentaje(estado.azar);
      if (tiradaAcierto >= calculo.acierto) { resultado = 'falla'; dano = 0; }
      else if (tiradaCritico < calculo.critico) { resultado = 'critico'; dano = calculo.danoCritico; }
    }
  }
  const desgaste = gastarUso(atacante); // el golpe se da con el arma tal como está y, después, la gasta
  const pvAntes = defensor.pv;
  let pvTras = pvAntes - dano;
  let gemelo = false;
  if (pvTras <= 0 && tieneGemelo(defensor)) {
    pvTras = 1;                    // el golpe que lo derribaría lo deja con 1 PV
    defensor.gemeloUsado = true;
    gemelo = true;
  }
  pvTras = Math.max(0, pvTras);
  defensor.pv = pvTras;
  return {
    quien,                         // 'atacante' o 'defensor' (quien golpea)
    tipo,                          // 'ataque', 'contraataque', 'segundo_ataque', 'segundo_contraataque'
    dano,                          // daño calculado del golpe
    dañoAplicado: pvAntes - pvTras, // PV que realmente se quitan (tope: lo que le queda)
    pvObjetivoTras: pvTras,
    derriba: pvTras === 0,
    gemelo,
    captura: false,                // se marca después si el golpe es de captura y deja a 0
    usosArma: desgaste.despues,    // usos que le quedan al arma de quien golpea tras este golpe (null = no se desgasta)
    melladaTras: desgaste.mellada, // true si este golpe deja el arma mellada
    motivos: calculo.motivos,      // textos para la previsión
    ventaja: calculo.ventaja,      // el golpe tiene bonus o multiplicador a favor de quien golpea
    ...(esCampana(estado) ? {
      resultado,                   // 'acierta', 'falla' o 'critico'
      acierto: calculo.acierto,    // % de acierto de este golpe
      critico: calculo.critico,    // % de crítico de este golpe
      danoCritico: calculo.danoCritico,
      danoEsperado: esperado ? esperadoDe(calculo) : null, // solo en la previsión: daño × acierto, contando el crítico
    } : {}),
  };
}

// Daño esperado de un golpe (daño × acierto, contando el crítico), con un decimal. Sin sortear nada.
function esperadoDe(c) {
  const medio = c.dano * (1 - c.critico / 100) + c.danoCritico * (c.critico / 100);
  return Math.round(medio * c.acierto) / 100;
}

// Resuelve el combate completo SOBRE el estado que se le pasa (lo modifica).
// Orden (REGLAS 5):
//  1. golpea el atacante;
//  2. si el defensor sigue en pie y el atacante está a su alcance, contraataca;
//  3. si VEL atacante ≥ VEL defensor + 3 y siguen en pie, el atacante golpea otra vez;
//  4. si VEL defensor ≥ VEL atacante + 3, pudo contraatacar y siguen en pie, contraataca otra vez.
// Devuelve un informe con los golpes y el resultado. No quita unidades (eso lo hace partida.js).
export function resolverCombate(estado, atacanteId, defensorId, { capturar = false, esperado = false } = {}) {
  const atacante = unidadPorId(estado, atacanteId);
  const defensor = unidadPorId(estado, defensorId);
  const golpes = [];

  const pvAtacanteAntes = atacante.pv;
  const pvDefensorAntes = defensor.pv;
  const usosAtacanteAntes = atacante.equipo?.arma?.usos ?? null;
  const usosDefensorAntes = defensor.equipo?.arma?.usos ?? null;

  // 1. Golpe del atacante.
  const g1 = aplicarGolpe(estado, 'atacante', 'ataque', atacante, defensor, capturar, esperado);
  if (capturar && defensor.pv === 0) g1.captura = true;
  golpes.push(g1);

  // 2. Contraataque (solo si el defensor sigue en pie y el atacante está a su alcance).
  let puedeContraatacar = false;
  if (defensor.pv > 0) {
    puedeContraatacar = alcanceValido(estado, defensor, atacante);
    if (puedeContraatacar) {
      golpes.push(aplicarGolpe(estado, 'defensor', 'contraataque', defensor, atacante, false, esperado));
    }
  }

  // 3. Segundo golpe del atacante por velocidad.
  if (atacante.pv > 0 && defensor.pv > 0 && atacante.vel >= defensor.vel + COMBATE.diferenciaVelDoble) {
    const g3 = aplicarGolpe(estado, 'atacante', 'segundo_ataque', atacante, defensor, capturar, esperado);
    if (capturar && defensor.pv === 0) g3.captura = true;
    golpes.push(g3);
  }

  // 4. Segundo contraataque del defensor por velocidad (solo si pudo contraatacar).
  if (puedeContraatacar && atacante.pv > 0 && defensor.pv > 0 &&
      defensor.vel >= atacante.vel + COMBATE.diferenciaVelDoble) {
    golpes.push(aplicarGolpe(estado, 'defensor', 'segundo_contraataque', defensor, atacante, false, esperado));
  }

  const dañoAtacante = golpes.filter((g) => g.quien === 'atacante')
    .reduce((s, g) => s + g.dañoAplicado, 0);
  const dañoDefensor = golpes.filter((g) => g.quien === 'defensor')
    .reduce((s, g) => s + g.dañoAplicado, 0);

  return {
    atacanteId,
    defensorId,
    capturar,
    golpes,
    contraataco: puedeContraatacar,
    dañoAtacante,                  // daño total que hace el atacante
    dañoDefensor,                  // daño total que recibe el atacante
    pvAtacanteAntes,
    pvDefensorAntes,
    pvAtacanteFinal: atacante.pv,
    pvDefensorFinal: defensor.pv,
    usosAtacanteAntes, usosAtacanteFinal: atacante.equipo?.arma?.usos ?? null, // usos del arma de cada uno (null = no se desgasta)
    usosDefensorAntes, usosDefensorFinal: defensor.equipo?.arma?.usos ?? null,
    derribaDefensor: defensor.pv === 0,
    derribaAtacante: atacante.pv === 0,
    capturaDefensor: golpes.some((g) => g.captura),
    ...(esCampana(estado) && esperado ? {
      esperadoAtacante: redondear(golpes.filter((g) => g.quien === 'atacante').reduce((s, g) => s + g.danoEsperado, 0)),
      esperadoDefensor: redondear(golpes.filter((g) => g.quien === 'defensor').reduce((s, g) => s + g.danoEsperado, 0)),
    } : {}),
  };
}

const redondear = (x) => Math.round(x * 100) / 100;

// Previsión que ve el jugador ANTES de confirmar. No cambia el estado que recibe.
// Lanza error si la pareja no puede pelear (no son enemigos, fuera de alcance, captura sin ser mexica...).
export function preverCombate(estado, atacanteId, defensorId, { capturar = false } = {}) {
  const atacante = unidadPorId(estado, atacanteId);
  const defensor = unidadPorId(estado, defensorId);
  if (atacante.bando === defensor.bando) {
    throw new Error(`${atacante.nombre} y ${defensor.nombre} son del mismo bando.`);
  }
  if (capturar && atacante.bando !== 'mexicas') {
    throw new Error('Solo las unidades mexicas pueden capturar.');
  }
  if (!alcanceValido(estado, atacante, defensor)) {
    throw new Error(`${defensor.nombre} está fuera del alcance de ${atacante.nombre}.`);
  }
  const copia = clonarEstado(estado);
  // Con el reglamento campaña la previsión no sortea: supone que todo acierta y añade los porcentajes y el daño esperado.
  return resolverCombate(copia, atacanteId, defensorId, { capturar, esperado: true });
}

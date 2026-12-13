// Archivo de datos: TODOS los números del juego (mapa, terrenos, formas de moverse, armas,
// facultades, unidades, bonus, evolución y pesos de la máquina). Para quién: quien ajuste el equilibrio.
// Módulo: núcleo (reglas). Ningún número de reglas debe escribirse fuera de este archivo.
// Fuentes: docs/REGLAS.md (base), docs/REGLAS-2.md (armas, magia, distancia y monturas) y docs/REGLAS-3.md
// (bloque 2: calidades y usos de las armas, inventario y objetos). Donde choquen, manda el más nuevo.

// ---------------------------------------------------------------
// Tamaño y mapa (REGLAS apartado 2). Fila 0 arriba; mexicas arriba, Roma abajo.
// Códigos: '.' llano, 'B' bosque, 'C' colina, 'A' agua, 'R' roca, 'V' vado, 'P' puente (REGLAS-3 apartado 1).
// ---------------------------------------------------------------
export const FILAS = 10;
export const COLUMNAS = 8;

// El río tiene dos pasos disputables: un puente en el centro (4,4), el único que cruzan acorazadas y
// máquinas, y un vado en su extremo norte (3,5), más lento (cuesta 3) y con −1 DEF para quien lo pisa.
export const MAPA = [
  '...B....',
  '......B.',
  'B.C.....',
  '....AV..',
  '.R..P..B',
  'B..A..R.',
  '..AA....',
  '.....C.B',
  '.B......',
  '....B...',
];

// Mapa de las partidas guardadas ANTES del bloque 1 (sin vado ni puente). Solo sirve para reconocer y
// migrar esos guardados (src/vista/guardado.js): no se juega nunca con él.
export const MAPA_ANTIGUO = [
  '...B....',
  '......B.',
  'B.C.....',
  '....AA..',
  '.R..A..B',
  'B..A..R.',
  '..AA....',
  '.....C.B',
  '.B......',
  '....B...',
];

// Terrenos. «coste» es el de entrar a pie (el de la forma de moverse está en MOVIMIENTO).
// «defensa» es la DEF que da el terreno a quien está dentro (los voladores no la reciben); negativa = penaliza.
export const TERRENOS = {
  '.': { nombre: 'llano', coste: 1, defensa: 0 },
  B: { nombre: 'bosque', coste: 2, defensa: 2 },
  C: { nombre: 'colina', coste: 2, defensa: 1 },
  A: { nombre: 'agua', coste: null, defensa: 0 },
  R: { nombre: 'roca', coste: null, defensa: 0 },
  V: { nombre: 'vado', coste: 3, defensa: -1 },    // agua poco profunda: quien no sea anfibio ni volador, −1 DEF
  P: { nombre: 'puente', coste: 1, defensa: 0 },
};

// Excepciones por forma de moverse a la defensa del terreno (REGLAS-3 apartado 1):
// la anfibia dentro del agua gana +2 («A cubierto en el agua») y no sufre el −1 del vado.
export const DEFENSA_ESPECIAL = {
  A: { anfibio: 2 },
  V: { anfibio: 0 },
};

// ---------------------------------------------------------------
// Bandos (REGLAS apartado 1). Los códigos de bando son estas cadenas.
// ---------------------------------------------------------------
export const BANDOS = ['romanos', 'mexicas'];

// ---------------------------------------------------------------
// Formas de moverse (REGLAS-2 apartado 3). Coste de entrar en cada terreno; null = no se pasa.
// El bosque de cada unidad puede ser distinto (costeBosque en UNIDADES: el Jinete de jaguar paga 1).
// ---------------------------------------------------------------
// «anfibio» y «maquina» (REGLAS-3 apartado 1) están listas pero aún no las usa ninguna unidad.
export const MOVIMIENTO = {
  pie:       { '.': 1, B: 2, C: 2, A: null, V: 3, P: 1, R: null },
  acorazado: { '.': 1, B: 2, C: 2, A: null, V: null, P: 1, R: null },
  montado:   { '.': 1, B: 3, C: 2, A: null, V: 3, P: 1, R: null },
  volador:   { '.': 1, B: 1, C: 1, A: 1, V: 1, P: 1, R: 1 },
  anfibio:   { '.': 1, B: 2, C: 2, A: 1, V: 1, P: 1, R: null },
  maquina:   { '.': 1, B: null, C: 3, A: null, V: null, P: 1, R: null },
};

// Un volador puede cruzar agua y roca; puede terminar sobre el agua (REGLAS-3 apartado 1) pero no sobre roca.
export const VOLADOR = {
  noTerminaEn: ['R'],
};

// ---------------------------------------------------------------
// Armas (REGLAS-2 apartado 8). Cada arma tiene categoría (para el triángulo y las reglas de
// lanza, hacha y distancia), nombre y facultad (id de FACULTADES, o null si no tiene).
// obsidiana: true = filo de obsidiana mexica (ver REGLAS_ARMAS, encendida). escuela: la magia solo la empuña su escuela
// (el id de la clase) y no se desgasta ni se roba: los hechizos tienen usos por batalla, no por golpe (REGLAS-3 apartado 7).
// ---------------------------------------------------------------
export const ARMAS = {
  arco:             { categoria: 'distancia', nombre: 'Arco', facultad: null },
  atlatl:           { categoria: 'distancia', nombre: 'Átlatl', facultad: null },
  gladius:          { categoria: 'espada', nombre: 'Gladius', facultad: 'estocada_formacion' },
  macuahuitl:       { categoria: 'espada', nombre: 'Macuahuitl', facultad: 'filo_obsidiana', obsidiana: true },
  hasta:            { categoria: 'lanza', nombre: 'Hasta', facultad: 'muro_lanzas' },
  lanza_caballeria: { categoria: 'lanza', nombre: 'Lanza de caballería', facultad: 'carga' },
  tepoztopilli:     { categoria: 'lanza', nombre: 'Tepoztopilli', facultad: 'alcance_largo', obsidiana: true },
  dolabra:          { categoria: 'hacha', nombre: 'Dolabra', facultad: 'abrir_brecha' },
  quauhololli:      { categoria: 'hacha', nombre: 'Quauhololli (maza de guerra)', facultad: 'aturdir' },
  rayo_jupiter:     { categoria: 'magia', nombre: 'Rayo de Júpiter', facultad: null, escuela: 'augur' },
  rayo_tlaloc:      { categoria: 'magia', nombre: 'Rayo de Tláloc', facultad: null, escuela: 'tlaloc' },
};

// Triángulo de armas (solo espada, lanza y hacha): la clave vence al valor.
// Espada vence a hacha · hacha vence a lanza · lanza vence a espada.
export const TRIANGULO_ARMAS = {
  espada: 'hacha',
  hacha: 'lanza',
  lanza: 'espada',
};

// Facultades de las armas (REGLAS-2 apartado 8). «bono» es el daño que suma (+2 por defecto).
export const FACULTADES = {
  estocada_formacion: { nombre: 'Estocada en formación', bono: 2 },
  filo_obsidiana: { nombre: 'Filo de obsidiana', bono: 2, bonoContraAcorazado: -2 },
  muro_lanzas: { nombre: 'Muro de lanzas', bono: 2 },            // solo al contraatacar
  alcance_largo: { nombre: 'Alcance largo', bono: 2 },           // solo al iniciar el ataque
  carga: { nombre: 'Carga', bono: 2, casillasMinimas: 3 },       // iniciando el ataque tras mover 3 o más
  abrir_brecha: { nombre: 'Abrir brecha' },                      // ignora la defensa del terreno del rival
  aturdir: { nombre: 'Aturdir', reduccionCaptura: 2 },           // al capturar, resta 2 en vez de la mitad
};

// ---------------------------------------------------------------
// Bloque 2 (REGLAS-3 apartados 2 y 4): calidades, desgaste, familias por clase, inventario y objetos.
// ---------------------------------------------------------------

// Calidades de arma. poder: se suma a la FUE al golpear. usos: golpes hasta quedar mellada. precio y reparar son
// para la tienda y la herrería de la campaña (bloque posterior): aquí solo son dato. Legendaria: única, con nombre.
export const CALIDADES = {
  basica:     { nombre: 'Básica',     poder: 0, usos: 40, precio: 100,  reparar: 1 },
  buena:      { nombre: 'Buena',      poder: 1, usos: 30, precio: 250,  reparar: 3 },
  maestra:    { nombre: 'Maestra',    poder: 2, usos: 20, precio: 600,  reparar: 8 },
  legendaria: { nombre: 'Legendaria', poder: 3, usos: 15, precio: null, reparar: 15 },
};

// Reglas del desgaste (REGLAS-3 apartados 2.2 y 2.3).
export const REGLAS_ARMAS = {
  usosPorGolpe: 1,            // cada golpe dado (también contraataques y segundos golpes) gasta esto
  danoMellada: 3,             // un arma mellada resta esto al daño (como las demás sumas y restas de FUE) …
  avisoUsosPocos: 5,          // la pantalla avisa «le quedan pocos usos» con esto o menos (no es una regla, es un aviso)
  // Obsidiana mexica: +1 de poder y 10 usos menos en macuahuitl y tepoztopilli. ENCENDIDA desde el 2026-12-10 con permiso del
  // dueño (docs/DUDAS.md, decisiones 134 y 142). Poniendo activa: false vuelve al reglamento de antes.
  obsidiana: { activa: true, poder: 1, usosMenos: 10 },
};
// … y un arma mellada pierde su facultad hasta que se repare (siempre; no es un número).

// Qué familias de arma puede empuñar cada clase (REGLAS-3 apartado 6, «Las de hoy»). rango2: familia que abre al subir a
// rango 2 (solo Jinete, Centurión, Guerrero y Jinete de jaguar). El «Sacerdote» también lleva magia (Quetzalcóatl) según
// el contrato, pero esa magia es su acción Curar, no un arma que se empuñe: aquí solo tiene la maza (decisión 131).
export const FAMILIAS_DE_CLASE = {
  legionario: { familias: ['espada'] },
  triario:    { familias: ['lanza'] },
  arquero:    { familias: ['distancia'] },
  jinete:     { familias: ['lanza'], rango2: 'espada' },
  centurion:  { familias: ['espada'], rango2: 'lanza' },
  augur:      { familias: ['magia'] },
  pegaso:     { familias: ['lanza'] },
  zapador:    { familias: ['hacha'] },
  guerrero:   { familias: ['espada'], rango2: 'hacha' },
  lancero:    { familias: ['lanza'] },
  lanzador:   { familias: ['distancia'] },
  jaguar:     { familias: ['hacha'], rango2: 'espada' },
  sacerdote:  { familias: ['hacha'] },
  tlaloc:     { familias: ['magia'] },
  aguila:     { familias: ['lanza'] },
  cuachic:    { familias: ['espada'] },
};

// Inventario (REGLAS-3 apartado 4): 4 huecos por unidad, contando el arma equipada. Cambiar de arma y dar o cambiar un
// objeto con un aliado contiguo son gratis, una vez por turno cada cosa; usar un objeto gasta la acción del turno.
export const INVENTARIO = {
  huecos: 4,
};

// Objetos. efecto: 'curar' (a sí mismo o a un aliado contiguo), 'curarse' (solo a sí mismo), 'afilar' (el arma equipada)
// o 'pasivo' (vale mientras se lleve). usos: null en los pasivos. Ganzúa y reliquia (REGLAS-3 apartado 4) dependen de
// cofres, puertas y mitos de la campaña: no están (decisión 133).
export const OBJETOS = {
  vendas:    { nombre: 'Vendas', efecto: 'curar', cura: 10, usos: 3, precio: 80 },
  vino:      { nombre: 'Vino de campaña', efecto: 'curarse', cura: 20, usos: 1, precio: 120 },
  pulque:    { nombre: 'Pulque', efecto: 'curarse', cura: 20, usos: 1, precio: 120 },
  piedra:    { nombre: 'Piedra de afilar', efecto: 'afilar', usosDevueltos: 10, usos: 2, precio: 100 },
  amuleto:   { nombre: 'Amuleto', efecto: 'pasivo', res: 2, usos: null, precio: 300 },
  escudo:    { nombre: 'Escudo de mimbre', efecto: 'pasivo', escudoDistancia: 2, usos: null, precio: 300 },
  botas:     { nombre: 'Botas de marcha', efecto: 'pasivo', mov: 1, usos: null, precio: 500 },
  sandalias: { nombre: 'Sandalias de mensajero', efecto: 'pasivo', mov: 1, usos: null, precio: 500 },
};

// Reparto de salida en escaramuza (decisión 132): pequeño y simétrico. Cada bando lleva 2 vendas, 1 vino o pulque y
// 1 piedra de afilar, en unidades que se parecen por papel. Lo que no está aquí no lleva nada.
export const REPARTO_INICIAL = {
  triario: ['vendas'], centurion: ['vendas'], legionario: ['vino'], zapador: ['piedra'],
  lancero: ['vendas'], sacerdote: ['vendas'], guerrero: ['pulque'], cuachic: ['piedra'],
};

// ---------------------------------------------------------------
// Unidades (REGLAS apartado 4 y REGLAS-2 apartado 2). Estadísticas base, arma, forma de moverse
// e inicio ([fila, columna]). Cada clave es el id de la unidad y también su tipo.
// armaId: id de ARMAS. seMueve: pie | montado | volador | acorazado (y, sin unidades todavía, anfibio | maquina).
// res: resistencia (frena la magia, como la DEF frena lo demás).
// alcance: máximo. alcanceMinimo: mínimo (la magia alcanza 1 y 2; si no se pone, es igual a alcance).
// costeBosque: coste de entrar en bosque (si no se pone, lo marca la forma de moverse).
// escudo: reduce el daño que recibe de armas de distancia (solo el Legionario).
// papel: etiqueta descriptiva (ya no da ventajas).
// evolucion.rango2: nombre al subir a rango 2.
// evolucion.rango3: mítico (solo estas dos líneas) o null. Sus campos son sumas sobre el rango 2
//   (pvMax, fue, def, vel, mov, gemeloInmortal); costeBosque es el valor nuevo.
// ---------------------------------------------------------------
export const UNIDADES = {
  // ----- Roma -----
  legionario: {
    bando: 'romanos', nombre: 'Legionario', papel: 'Línea',
    armaId: 'gladius', seMueve: 'acorazado',
    pv: 22, fue: 7, def: 6, res: 1, vel: 3, mov: 3, alcance: 1,
    escudo: 2,
    inicio: [8, 3],
    evolucion: { rango2: 'Veterano', rango3: null },
  },
  triario: {
    bando: 'romanos', nombre: 'Triario', papel: 'Lanza',
    armaId: 'hasta', seMueve: 'pie',
    pv: 20, fue: 7, def: 5, res: 2, vel: 3, mov: 3, alcance: 1,
    inicio: [8, 4],
    evolucion: { rango2: 'Triario veterano', rango3: null },
  },
  arquero: {
    bando: 'romanos', nombre: 'Arquero auxiliar', papel: 'Proyectil',
    armaId: 'arco', seMueve: 'pie',
    pv: 15, fue: 6, def: 2, res: 2, vel: 5, mov: 3, alcance: 2,
    inicio: [9, 3],
    evolucion: { rango2: 'Tirador experto', rango3: null },
  },
  jinete: {
    bando: 'romanos', nombre: 'Jinete', papel: 'Móvil',
    armaId: 'lanza_caballeria', seMueve: 'montado',
    pv: 20, fue: 7, def: 4, res: 2, vel: 6, mov: 5, alcance: 1,
    inicio: [8, 6],
    evolucion: {
      rango2: 'Caballero',
      // Mítico: Jinete -> Caballero -> Dioscuro. Sobre el rango 2.
      rango3: {
        nombre: 'Dioscuro', pvMax: 6, fue: 2, def: 2, vel: 1,
        gemeloInmortal: true,
      },
    },
  },
  centurion: {
    bando: 'romanos', nombre: 'Centurión', papel: 'Apoyo',
    armaId: 'gladius', seMueve: 'pie',
    pv: 20, fue: 6, def: 5, res: 3, vel: 4, mov: 3, alcance: 1,
    inicio: [9, 5],
    evolucion: { rango2: 'Primipilo', rango3: null },
  },
  augur: {
    bando: 'romanos', nombre: 'Augur', papel: 'Apoyo',
    armaId: 'rayo_jupiter', seMueve: 'pie',
    pv: 14, fue: 7, def: 1, res: 6, vel: 4, mov: 3, alcance: 2, alcanceMinimo: 1,
    inicio: [9, 2],
    evolucion: { rango2: 'Augur mayor', rango3: null },
  },
  pegaso: {
    bando: 'romanos', nombre: 'Jinete de Pegaso', papel: 'Móvil',
    armaId: 'lanza_caballeria', seMueve: 'volador',
    pv: 17, fue: 6, def: 3, res: 5, vel: 7, mov: 5, alcance: 1,
    inicio: [8, 2],
    evolucion: { rango2: 'Jinete de Pegaso veterano', rango3: null },
  },
  zapador: {
    bando: 'romanos', nombre: 'Zapador', papel: 'Línea',
    armaId: 'dolabra', seMueve: 'pie',
    pv: 19, fue: 8, def: 4, res: 2, vel: 4, mov: 3, alcance: 1,
    inicio: [8, 5],
    evolucion: { rango2: 'Zapador veterano', rango3: null },
  },

  // ----- Mexicas -----
  guerrero: {
    bando: 'mexicas', nombre: 'Guerrero', papel: 'Línea',
    armaId: 'macuahuitl', seMueve: 'pie',
    pv: 20, fue: 8, def: 4, res: 2, vel: 5, mov: 4, alcance: 1,
    inicio: [1, 4],
    evolucion: {
      rango2: 'Guerrero jaguar',
      // Mítico: Guerrero -> Guerrero jaguar -> Nahual. Sobre el rango 2.
      // costeBosque: 1 (el bosque le cuesta 1).
      rango3: {
        nombre: 'Nahual', pvMax: 6, fue: 3, def: 1, vel: 2, mov: 1,
        costeBosque: 1, gemeloInmortal: false,
      },
    },
  },
  lancero: {
    bando: 'mexicas', nombre: 'Lancero', papel: 'Lanza',
    armaId: 'tepoztopilli', seMueve: 'pie',
    pv: 19, fue: 7, def: 4, res: 2, vel: 4, mov: 4, alcance: 1,
    inicio: [1, 3],
    evolucion: { rango2: 'Lancero veterano', rango3: null },
  },
  lanzador: {
    bando: 'mexicas', nombre: 'Lanzador de átlatl', papel: 'Proyectil',
    armaId: 'atlatl', seMueve: 'pie',
    pv: 15, fue: 7, def: 2, res: 2, vel: 5, mov: 4, alcance: 2,
    inicio: [0, 4],
    evolucion: { rango2: 'Tirador de átlatl experto', rango3: null },
  },
  jaguar: {
    bando: 'mexicas', nombre: 'Jinete de jaguar', papel: 'Móvil',
    armaId: 'quauhololli', seMueve: 'montado',
    pv: 19, fue: 8, def: 3, res: 1, vel: 6, mov: 5, alcance: 1,
    costeBosque: 1,  // el bosque le cuesta 1
    inicio: [1, 1],
    evolucion: { rango2: 'Jinete de jaguar veterano', rango3: null },
  },
  sacerdote: {
    bando: 'mexicas', nombre: 'Sacerdote', papel: 'Apoyo',
    armaId: 'quauhololli', seMueve: 'pie',
    pv: 16, fue: 4, def: 3, res: 5, vel: 4, mov: 3, alcance: 1,
    inicio: [0, 2],
    evolucion: { rango2: 'Sumo sacerdote', rango3: null },
  },
  tlaloc: {
    bando: 'mexicas', nombre: 'Sacerdote de Tláloc', papel: 'Apoyo',
    armaId: 'rayo_tlaloc', seMueve: 'pie',
    pv: 13, fue: 8, def: 1, res: 5, vel: 5, mov: 3, alcance: 2, alcanceMinimo: 1,
    inicio: [0, 5],
    evolucion: { rango2: 'Sacerdote mayor de Tláloc', rango3: null },
  },
  aguila: {
    bando: 'mexicas', nombre: 'Jinete de águila', papel: 'Móvil',
    armaId: 'tepoztopilli', seMueve: 'volador',
    pv: 16, fue: 7, def: 2, res: 4, vel: 8, mov: 5, alcance: 1,
    inicio: [1, 5],
    evolucion: { rango2: 'Jinete de águila veterano', rango3: null },
  },
  cuachic: {
    bando: 'mexicas', nombre: 'Cuachic', papel: 'Línea',
    armaId: 'macuahuitl', seMueve: 'pie',
    pv: 18, fue: 9, def: 3, res: 1, vel: 6, mov: 4, alcance: 1,
    inicio: [1, 2],
    evolucion: { rango2: 'Cuachic veterano', rango3: null },
  },
};

// Orden fijo de las unidades al crear la partida (determina el orden de la máquina).
export const ORDEN_UNIDADES = [
  'legionario', 'triario', 'arquero', 'jinete', 'centurion', 'augur', 'pegaso', 'zapador',
  'guerrero', 'lancero', 'lanzador', 'jaguar', 'sacerdote', 'tlaloc', 'aguila', 'cuachic',
];

// ---------------------------------------------------------------
// Combate (REGLAS apartados 5 y 6; REGLAS-2 apartado 4).
// ---------------------------------------------------------------
export const COMBATE = {
  triangulo: 2,               // ventaja (+2) o desventaja (−2) del triángulo de armas
  lanzaContraMontado: 3,      // lanza contra montado (no contra volador)
  hachaContraAcorazado: 3,    // hacha contra acorazado
  distanciaContraVolador: 2,  // multiplicador de la distancia contra volador (se aplica al final)
  colinaAlcanceDistancia: 1,  // +1 de alcance máximo en colina, solo para armas de distancia
  formacionPorAliado: 1,      // +DEF por aliado contiguo (solo Roma)
  formacionMaximo: 2,         // tope de la formación
  impetu: 2,                  // +FUE sin aliado contiguo (solo mexicas; también con magia)
  diferenciaVelDoble: 3,      // VEL de ventaja para golpear otra vez
  divisorCaptura: 2,          // captura: el daño se divide entre esto (salvo Aturdir)
  dañoMinimo: 1,              // ningún golpe hace menos de esto
};

// Curación del Sacerdote y pérdida mínima para que la máquina la use (REGLAS apartados 6 y 8).
export const CURACION = {
  sacerdote: 8,
  perdidaMinimaParaCurar: 8,
  centurionOrden: true,     // la máquina usa Orden sobre el aliado contiguo de mayor FUE
};

// ---------------------------------------------------------------
// Evolución (REGLAS apartado 7; REGLAS-2 apartado 5).
// ---------------------------------------------------------------
export const EVOLUCION = {
  // Puntos de veteranía (solo Roma): +1 por atacar, +2 más si derriba.
  veteraniaPorAtaque: 1,
  veteraniaPorDerribo: 2,
  // Umbrales por bando: rango 2 y rango 3 (rango 3 solo para líneas míticas).
  umbrales: {
    romanos: { rango2: 3, rango3: 7 },
    mexicas: { rango2: 1, rango3: 2 }, // en capturas
  },
  // Mejora común a todas las unidades al subir a rango 2.
  rango2: { pvMax: 4, fue: 2, def: 1, vel: 1 },
  // +RES en cada subida de rango (a rango 2 y a rango 3).
  resPorRango: 1,
  // PV que recupera la unidad al subir de rango (sin pasar de su máximo).
  recuperacionPorRango: 5,
  // Como mucho un mítico (rango 3) por bando.
  miticosPorBando: 1,
};

// ---------------------------------------------------------------
// Máquina (REGLAS apartado 8). Pesos de la puntuación de cada acción.
// ---------------------------------------------------------------
export const PUNTOS_IA = {
  derriba: 10,
  capturaExtra: 6,          // además de derribar
  ventajaEspecial: 3,       // el golpe tiene algún bonus o multiplicador a favor (REGLAS-2 apartado 6)
  // Si ninguna acción llega a esta puntuación, la unidad se acerca al enemigo.
  minimoUtil: 1,
};

// Tope de turnos de la simulación (tools/simular.mjs).
export const TOPE_TURNOS_SIMULACION = 200;

// ---------------------------------------------------------------
// Bloque 3 (REGLAS-3 apartados 3 y 12): el reglamento «campaña» (niveles, estadísticas y azar).
// Todo lo de este bloque SOLO vale cuando el estado lleva reglamento: 'campana'. Con el reglamento clásico (el de siempre,
// sin azar) nada de lo de aquí se lee. Los números de partida de HAB, AGI, SUE y MAG salen de la simulación (decisión 146).
// ---------------------------------------------------------------

// Fórmulas del azar (REGLAS-3 apartado 3.2).
export const AZAR = {
  acierto: { base: 90, porHab: 2, porAgi: 2, minimo: 40, maximo: 100, terreno: { B: 15, C: 10 }, triangulo: 10 },
  critico: { divisorHab: 2, minimo: 0, maximo: 50, multiplicador: 1.5 },
  sorteosPorGolpe: 2, // siempre se sortean dos números por golpe (acierto y crítico), pase lo que pase: la posición del azar es predecible
};

// Crítico propio de cada arma (se suma a HAB÷2 y se resta la SUE del rival). Las armas ligeras y de filo cortan mejor.
export const CRITICO_ARMA = {
  arco: 10, atlatl: 10, gladius: 5, macuahuitl: 10, hasta: 5, lanza_caballeria: 10, tepoztopilli: 5, dolabra: 10, quauhololli: 5,
  rayo_jupiter: 0, rayo_tlaloc: 0,
};

// Niveles, experiencia y subidas (REGLAS-3 apartado 3.3).
export const NIVELES = {
  maximo: 50,
  xpPorNivel: 100,
  xpAtacar: 10, xpDerribar: 30, xpCapturar: 40, xpApoyar: 15, xpTerminarBatalla: 30,
  xpPorNivelDeDiferencia: 5, xpMinimo: 1,
  puntosMin: 2, puntosMax: 5,     // cada subida da entre 2 y 5 puntos en total
  pvMaxPorSubida: 2,              // la vida puede ganar hasta +2 por nivel (si su porcentaje pasa de 100)
  inicialesEnSimulacion: [1, 15, 35], // niveles de salida que se pueden elegir en una escaramuza de prueba
  nivelTalento: 10,               // único nivel de talento escrito; los de 25 y 40 son huecos de datos (TALENTOS_HUECO)
  nivelEvolucion1: 15, nivelEvolucion2: 35,
};

// Huecos de datos que REGLAS-3 deja por escribir: los talentos de nivel 25 y 40. Están aquí vacíos a propósito.
export const TALENTOS_HUECO = { 25: [], 40: [] };

// Estadísticas que suben por nivel y su orden de desempate (el mismo que la tabla de REGLAS-3 apartado 3.5).
export const ESTADISTICAS = ['pvMax', 'fue', 'mag', 'def', 'res', 'hab', 'agi', 'vel', 'sue'];
export const NOMBRE_ESTADISTICA = {
  pvMax: 'Vida', fue: 'Fuerza', mag: 'Magia', def: 'Defensa', res: 'Resistencia', hab: 'Habilidad', agi: 'Agilidad', vel: 'Velocidad', sue: 'Suerte',
};

// Crecimiento por perfil: % de ganar +1 en cada subida (REGLAS-3 apartado 3.5). Orden: pvMax, fue, mag, def, res, hab, agi, vel, sue.
export const CRECIMIENTO = {
  acorazada:  { pvMax: 110, fue: 45, mag: 5,  def: 65, res: 20, hab: 35, agi: 15, vel: 20, sue: 25 },
  linea:      { pvMax: 90,  fue: 60, mag: 5,  def: 40, res: 20, hab: 45, agi: 35, vel: 40, sue: 30 },
  lanza:      { pvMax: 85,  fue: 50, mag: 5,  def: 50, res: 25, hab: 45, agi: 30, vel: 35, sue: 30 },
  proyectil:  { pvMax: 60,  fue: 50, mag: 5,  def: 20, res: 25, hab: 65, agi: 40, vel: 45, sue: 35 },
  montada:    { pvMax: 80,  fue: 55, mag: 5,  def: 35, res: 20, hab: 40, agi: 40, vel: 55, sue: 30 },
  voladora:   { pvMax: 65,  fue: 45, mag: 10, def: 25, res: 45, hab: 45, agi: 55, vel: 60, sue: 35 },
  picaro:     { pvMax: 60,  fue: 35, mag: 5,  def: 20, res: 25, hab: 55, agi: 65, vel: 60, sue: 55 },
  apoyo:      { pvMax: 80,  fue: 35, mag: 10, def: 45, res: 40, hab: 35, agi: 25, vel: 30, sue: 45 },
  mago:       { pvMax: 50,  fue: 5,  mag: 65, def: 15, res: 55, hab: 45, agi: 30, vel: 40, sue: 35 },
  sanador:    { pvMax: 60,  fue: 20, mag: 50, def: 25, res: 55, hab: 30, agi: 30, vel: 35, sue: 50 },
};

// Estadísticas de partida de las 16 clases en campaña (nivel 1). FUE, DEF, RES, VEL, PV, MOV y alcance son los de UNIDADES.
// HAB, AGI, SUE y MAG se proponen siguiendo el perfil de cada clase y se ajustan con la simulación (docs/DUDAS.md, decisión 146).
// perfil: fila de CRECIMIENTO. rol: fila de TALENTOS. mag: magia (los magos la usan en lugar de FUE; el resto solo la tiene de adorno).
export const ESTADISTICAS_CAMPANA = {
  legionario: { perfil: 'acorazada', rol: 'linea',     hab: 7, agi: 11, sue: 5, mag: 1 },
  triario:    { perfil: 'lanza',     rol: 'lanza',     hab: 8, agi: 12, sue: 6, mag: 1 },
  arquero:    { perfil: 'proyectil', rol: 'proyectil', hab: 11, agi: 13, sue: 7, mag: 1 },
  jinete:     { perfil: 'montada',   rol: 'movil',     hab: 8, agi: 13, sue: 6, mag: 1 },
  centurion:  { perfil: 'apoyo',     rol: 'apoyo',     hab: 7, agi: 12, sue: 7, mag: 2 },
  augur:      { perfil: 'mago',      rol: 'mago',      hab: 8, agi: 12, sue: 6, mag: 7 },
  pegaso:     { perfil: 'voladora',  rol: 'movil',     hab: 8, agi: 15, sue: 7, mag: 2 },
  zapador:    { perfil: 'linea',     rol: 'linea',     hab: 8, agi: 12, sue: 6, mag: 1 },
  guerrero:   { perfil: 'linea',     rol: 'linea',     hab: 3, agi: 1, sue: 1, mag: 1 },
  lancero:    { perfil: 'lanza',     rol: 'lanza',     hab: 3, agi: 0, sue: 1, mag: 1 },
  lanzador:   { perfil: 'proyectil', rol: 'proyectil', hab: 6, agi: 1, sue: 2, mag: 1 },
  jaguar:     { perfil: 'montada',   rol: 'movil',     hab: 3, agi: 1, sue: 1, mag: 1 },
  sacerdote:  { perfil: 'sanador',   rol: 'apoyo',     hab: 1, agi: 0, sue: 3, mag: 5 },
  tlaloc:     { perfil: 'mago',      rol: 'mago',      hab: 3, agi: 0, sue: 1, mag: 8 },
  aguila:     { perfil: 'voladora',  rol: 'movil',     hab: 3, agi: 3, sue: 2, mag: 2 },
  cuachic:    { perfil: 'linea',     rol: 'linea',     hab: 3, agi: 0, sue: 1, mag: 1 },
};

// Talentos de nivel 10 (REGLAS-3 apartado 3.4), dos por papel. «efecto» es lo que el código aplica; si un talento no tiene
// efecto escrito todavía lleva pendiente: true y no se ofrece (decisión 150). stat: suma fija a una estadística al elegirlo.
export const TALENTOS = {
  linea: [
    { id: 'aguante', nombre: 'Aguante', texto: '+4 de vida máxima', stat: { pvMax: 4, pv: 4 } },
    { id: 'guardia', nombre: 'Guardia', texto: 'Los aliados contiguos reciben 1 de daño menos', danoAliadosMenos: 1 },
  ],
  lanza: [
    { id: 'firme', nombre: 'Firme', texto: '+2 de daño al contraatacar', danoContraataque: 2 },
    { id: 'alcance', nombre: 'Alcance', texto: 'Puede atacar a 2 casillas con −2 de daño', alcance2: true, danoMenosLejos: 2 },
  ],
  proyectil: [
    { id: 'buen_ojo', nombre: 'Buen ojo', texto: '+1 de alcance máximo', stat: { alcance: 1 } },
    { id: 'tiro_certero', nombre: 'Tiro certero', texto: '+10 de crítico', critico: 10 },
  ],
  movil: [
    { id: 'galope', nombre: 'Galope', texto: '+1 de movimiento', stat: { mov: 1 } },
    { id: 'golpe_retirada', nombre: 'Golpe y retirada', texto: 'Tras atacar puede mover lo que le sobre', pendiente: true },
  ],
  apoyo: [
    { id: 'voz_firme', nombre: 'Voz firme', texto: 'Sus habilidades alcanzan 1 casilla más', pendiente: true },
    { id: 'protegido', nombre: 'Protegido', texto: '+2 DEF si tiene un aliado contiguo', defConAliado: 2 },
  ],
  mago: [
    { id: 'concentracion', nombre: 'Concentración', texto: '+1 uso de cada hechizo por batalla', pendiente: true },
    { id: 'canalizar', nombre: 'Canalizar', texto: '+2 MAG, −2 de vida máxima', stat: { mag: 2, pvMax: -2, pv: -2 } },
  ],
};

// Objetos de evolución (REGLAS-3 apartado 12.1). Van aparte de OBJETOS (no son objetos de uso corriente) y se leen con
// datosDeObjeto() de equipo.js. Se gastan al usarlos. rangoDestino: el rango al que llevan; nivelMinimo: el nivel que hace falta.
export const OBJETOS_EVOLUCION = {
  falera:          { nombre: 'Fálera', efecto: 'evolucion', bando: 'romanos', rangoDestino: 2, nivelMinimo: 15, usos: 1, precio: null },
  corona_laurel:   { nombre: 'Corona de laurel', efecto: 'evolucion', bando: 'romanos', rangoDestino: 3, nivelMinimo: 35, usos: 1, precio: null },
  piel_jaguar:     { nombre: 'Piel de jaguar', efecto: 'evolucion', bando: 'mexicas', rangoDestino: 2, nivelMinimo: 15, usos: 1, precio: null },
  penacho_quetzal: { nombre: 'Penacho de quetzal', efecto: 'evolucion', bando: 'mexicas', rangoDestino: 3, nivelMinimo: 35, usos: 1, precio: null },
};

// Reparto de objetos de evolución en la escaramuza de prueba (solo con reglamento campaña; decisión 151). Cada bando: dos de la
// primera evolución y uno de la segunda, que va a la unidad que puede llegar a mítica.
export const REPARTO_EVOLUCION = {
  jinete: ['falera', 'corona_laurel'], legionario: ['falera'], arquero: ['falera'],
  guerrero: ['piel_jaguar', 'penacho_quetzal'], lancero: ['piel_jaguar'], jaguar: ['piel_jaguar'], aguila: ['piel_jaguar'],
};

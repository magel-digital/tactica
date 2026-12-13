// Datos del prototipo de Conquista: TODOS los números (mapa, recursos, edificios, edades, unidades y costes).
// Para quién: quien ajuste el equilibrio del modo Conquista. Módulo: Conquista (reglas puras, sin pantalla).
// Fuente: docs/REGLAS-3.md apartado 21 (prototipo) y decisiones de docs/CONQUISTA-DUDAS.md.
// Regla de la casa: ningún número de reglas se escribe fuera de este archivo.

// ---------------------------------------------------------------
// Tamaño y límites de la partida
// ---------------------------------------------------------------
export const FILAS = 22;              // el mapa es vertical: 22 filas por 16 columnas
export const COLUMNAS = 16;
export const TURNO_LIMITE = 35;       // al acabar el turno 35 se gana por puntos (decisión del dueño tras probarlo: 50 se hacía largo)
export const BANDOS = ['romanos', 'mexicas'];
export const CLAVE_GUARDADO = 'tactica-conquista-prototipo'; // clave propia: no pisa la partida de batalla

// ---------------------------------------------------------------
// Recursos y población
// ---------------------------------------------------------------
export const RECURSOS = ['comida', 'madera', 'piedra'];
export const RECURSOS_INICIALES = { comida: 200, madera: 150, piedra: 50 }; // más que antes para llegar a Bronce hacia el turno 10-12
export const POBLACION = { inicial: 6, porCasa: 2, tope: 16 };
// Lo que produce cada aldeano por turno en su casilla (o junto a la cantera) y lo que da una granja terminada.
export const PRODUCCION = { comida: 7, madera: 6, piedra: 5, granja: 8 };
// Lo que contiene cada casilla de recurso antes de agotarse.
export const CANTIDAD_NODO = { comida: 60, madera: 36, piedra: 45 };

// ---------------------------------------------------------------
// Edades (solo dos en el prototipo)
// ---------------------------------------------------------------
export const AVANCE_EDAD = {
  coste: { comida: 100, madera: 60, piedra: 40 },
  turnos: 3,                         // el Poblado no recluta mientras tanto
  requisitos: ['casa', 'cuartel'],   // dos edificios terminados de la edad actual
};
export const CIVILIZACIONES = {
  romanos: { nombre: 'Roma', edades: ['Edad de Piedra', 'Edad de Bronce'], color: '#d8393f' },
  mexicas: { nombre: 'Mexicas', edades: ['Edad de Piedra', 'Edad del Cobre y la Obsidiana'], color: '#25bfb2' },
};

// ---------------------------------------------------------------
// Edificios. coste: recursos que se pagan al empezar. trabajo: turnos de aldeano que hacen falta
// (cada aldeano junto a la obra aporta 1 por turno). pv y def según la edad (1 Piedra, 2 Bronce).
// edad: la primera edad en la que se puede construir. Todos ocupan una casilla.
// ---------------------------------------------------------------
export const EDIFICIOS = {
  poblado:    { nombre: 'Poblado',    coste: {}, trabajo: 0, edad: 1, pv: [28, 40], def: [2, 3] },
  casa:       { nombre: 'Casa',       coste: { madera: 30 }, trabajo: 2, edad: 1, pv: [20, 30], def: [1, 2], poblacion: 2 },
  granja:     { nombre: 'Granja',     coste: { madera: 40 }, trabajo: 3, edad: 2, pv: [20, 30], def: [1, 2] },
  cuartel:    { nombre: 'Cuartel',    coste: { madera: 50, piedra: 10 }, trabajo: 5, edad: 1, pv: [40, 60], def: [2, 3] },
  empalizada: { nombre: 'Empalizada', coste: { madera: 12 }, trabajo: 1, edad: 1, pv: [25, 35], def: [3, 4], bloquea: true },
  torre:      { nombre: 'Torre',      coste: { madera: 30, piedra: 40 }, trabajo: 5, edad: 2, pv: [45, 60], def: [4, 5] },
  vigia:      { nombre: 'Torre de vigía', coste: {}, trabajo: 0, edad: 1, pv: [999, 999], def: [9, 9], neutral: true },
};
export const ORDEN_CONSTRUIBLES = ['casa', 'granja', 'cuartel', 'empalizada', 'torre'];
// Quien ocupa una torre (propia o la de vigía) gana esto: se suma a lo que ya da la colina de la casilla.
export const BONO_TORRE = { alcance: 2, defensa: 2, coste: 2 }; // coste = lo que cuesta entrar en ella
export const DANO_AL_CAER_TORRE = 3;   // quien estaba dentro de una torre derribada recibe esto
export const AUMENTO_HACHA_A_OBRAS = 2; // el hacha hace el doble de daño a los edificios (REGLAS-3 apartado 14.2)

// ---------------------------------------------------------------
// Unidades. Las estadísticas están por bando (Roma: más aguante; mexicas: más rápidos y de más golpe).
// «reglas» es el tipo del reglamento de batalla que se usa solo para sus búsquedas internas (escudo, evolución).
// arma: categoría para el triángulo (espada gana a hacha, hacha a lanza, lanza a espada) y facultad opcional.
// edad: en qué edad se recluta. figura: dibujo que se reutiliza de assets/figuras/ (id-rango) o null (aldeano, dibujado en código).
// ---------------------------------------------------------------
export const UNIDADES = {
  aldeano: {
    nombre: 'Aldeano', edad: 1, en: 'poblado', coste: { comida: 40 }, turnos: 1, esAldeano: true, reglas: 'zapador',
    arma: { categoria: 'ninguna', nombre: 'Herramientas', facultad: null }, seMueve: 'pie',
    stats: { romanos: { pv: 10, fue: 2, def: 1, res: 1, vel: 3, mov: 3, alcance: 1 }, mexicas: { pv: 10, fue: 2, def: 1, res: 1, vel: 3, mov: 3, alcance: 1 } },
    figura: { romanos: null, mexicas: null },
  },
  guerrero_p: {
    nombre: 'Guerrero', edad: 1, en: 'cuartel', coste: { comida: 40, madera: 15 }, turnos: 1, reglas: 'triario', seMueve: 'pie',
    arma: { romanos: { categoria: 'espada', nombre: 'Garrote', facultad: null }, mexicas: { categoria: 'hacha', nombre: 'Hacha de piedra', facultad: null } },
    stats: { romanos: { pv: 24, fue: 6, def: 3, res: 1, vel: 4, mov: 3, alcance: 1 }, mexicas: { pv: 18, fue: 6, def: 2, res: 1, vel: 5, mov: 4, alcance: 1 } },
    figura: { romanos: ['zapador', 1], mexicas: ['guerrero', 1] },
  },
  lancero_p: {
    nombre: 'Lancero', edad: 1, en: 'cuartel', coste: { comida: 30, madera: 25 }, turnos: 1, reglas: 'triario', seMueve: 'pie',
    arma: { categoria: 'lanza', nombre: 'Lanza de madera', facultad: null },
    stats: { romanos: { pv: 23, fue: 6, def: 3, res: 1, vel: 4, mov: 3, alcance: 1 }, mexicas: { pv: 17, fue: 5, def: 2, res: 1, vel: 5, mov: 4, alcance: 1 } },
    figura: { romanos: ['triario', 1], mexicas: ['lancero', 1] },
  },
  hondero_p: {
    nombre: 'Hondero', edad: 1, en: 'cuartel', coste: { comida: 30, piedra: 15 }, turnos: 1, reglas: 'triario', seMueve: 'pie',
    arma: { categoria: 'distancia', nombre: 'Honda', facultad: null },
    stats: { romanos: { pv: 18, fue: 5, def: 1, res: 1, vel: 5, mov: 3, alcance: 2 }, mexicas: { pv: 11, fue: 4, def: 1, res: 1, vel: 5, mov: 4, alcance: 2 } },
    figura: { romanos: ['arquero', 1], mexicas: ['lanzador', 1] },
  },
  espada_b: {
    nombre: 'Espadachín', edad: 2, en: 'cuartel', coste: { comida: 50, madera: 20, piedra: 10 }, turnos: 1, seMueve: 'pie',
    reglas: { romanos: 'legionario', mexicas: 'triario' },
    arma: { romanos: { categoria: 'espada', nombre: 'Gladio', facultad: 'estocada_formacion' }, mexicas: { categoria: 'espada', nombre: 'Macuahuitl', facultad: 'filo_obsidiana' } },
    stats: { romanos: { pv: 28, fue: 8, def: 5, res: 1, vel: 3, mov: 3, alcance: 1 }, mexicas: { pv: 21, fue: 7, def: 3, res: 1, vel: 5, mov: 4, alcance: 1 } },
    figura: { romanos: ['legionario', 1], mexicas: ['guerrero', 2] },
  },
  lancero_b: {
    nombre: 'Lancero de bronce', edad: 2, en: 'cuartel', coste: { comida: 40, madera: 30 }, turnos: 1, reglas: 'triario', seMueve: 'pie',
    arma: { romanos: { categoria: 'lanza', nombre: 'Hasta', facultad: 'muro_lanzas' }, mexicas: { categoria: 'lanza', nombre: 'Tepoztopilli', facultad: 'alcance_largo' } },
    stats: { romanos: { pv: 26, fue: 7, def: 4, res: 1, vel: 3, mov: 3, alcance: 1 }, mexicas: { pv: 20, fue: 6, def: 3, res: 1, vel: 4, mov: 4, alcance: 1 } },
    figura: { romanos: ['triario', 2], mexicas: ['lancero', 2] },
  },
  arquero_b: {
    nombre: 'Arquero', edad: 2, en: 'cuartel', coste: { comida: 40, madera: 25, piedra: 10 }, turnos: 1, reglas: 'triario', seMueve: 'pie',
    arma: { romanos: { categoria: 'distancia', nombre: 'Arco', facultad: null }, mexicas: { categoria: 'distancia', nombre: 'Átlatl', facultad: null } },
    stats: { romanos: { pv: 20, fue: 7, def: 2, res: 1, vel: 5, mov: 3, alcance: 2 }, mexicas: { pv: 13, fue: 7, def: 2, res: 1, vel: 5, mov: 4, alcance: 2 } },
    figura: { romanos: ['arquero', 2], mexicas: ['lanzador', 2] },
  },
};
// Tropa que ofrece el Cuartel en cada edad (el de Bronce es el «mejorado»: sustituye a la de Piedra).
export const TROPA_POR_EDAD = { 1: ['guerrero_p', 'lancero_p', 'hondero_p'], 2: ['espada_b', 'lancero_b', 'arquero_b'] };

// Lo que tienen los dos bandos al empezar (el mapa pone las casillas).
export const INICIO = { aldeanos: 3, tropa: ['guerrero_p', 'lancero_p'] };

// ---------------------------------------------------------------
// Puntos para el final por turno límite
// ---------------------------------------------------------------
export const PUNTOS = { porEdad: 30, porEdificio: 5, porSoldado: 3, porAldeano: 1, porRecursos: 0.02 };

// ---------------------------------------------------------------
// Datos de la máquina (todo lo que se pueda ajustar sin tocar su lógica)
// ---------------------------------------------------------------
export const IA = {
  aldeanosObjetivo: 6,        // cuántos aldeanos quiere tener
  umbralAtaque: [3, 3],       // con cuántos soldados ataca (según su semilla, entre estos dos)
  turnoAtaqueForzado: 10,     // desde este turno ataca con lo que tenga si ya tiene al menos 2
  radioDefensa: 6,            // si un enemigo está a esta distancia del Poblado, todos defienden
};
// Dónde se puede construir (decisión del dueño): cualquier edificio, a 4 casillas o menos de un edificio propio terminado; Torre y Empalizada,
// además, en cualquier casilla libre que el aldeano alcance este turno, salvo a 2 casillas o menos de un edificio enemigo.
export const OBRA = { radio: 4, libres: ['torre', 'empalizada'], distanciaEnemigo: 2 };
export const TOPE_EDIFICIOS = 14;   // edificios por bando (contando empalizadas y el Poblado)

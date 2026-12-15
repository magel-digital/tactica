// Catálogo de dibujos de la ciudad mexica: para cada pieza del mapa, qué imagen la pinta, cuánto mide (en casillas) y dónde apoya su base.
// Para quién: quien encargue o cambie los dibujos (Magel y quien dibuje). Módulo: Conquista · ciudad mexica (pantalla).
//
// CÓMO SE CAMBIA UN DIBUJO: en la pieza que toque se pone en `imagen` la ruta del archivo (por ejemplo 'arte-comic/casa-1.webp'). Nada más:
// mientras `imagen` sea null, el juego pinta un dibujo provisional hecho con código (siluetas con contorno oscuro y color plano).
//
// VISTA DE LOS DIBUJOS NUEVOS: «frontal alta». El edificio se ve de frente y un poco desde arriba: fachada recta y horizontal, tejado visible
// por encima, sin paredes en diagonal. Igual que las figuras de los guerreros. La base del dibujo es recta y descansa en el borde de abajo.
// No lleva el color del bando: el juego le pone su estandarte. Fondo transparente.
//
// Si un dibujo pasa a ser una tira de fotogramas (una fila de imágenes iguales una al lado de otra) se añade `fotogramas: N, fps: veces por segundo` y el juego
// la anima solo; mientras no se declare, las piezas se animan un poco por código (balanceo, llama) y se apagan con «reducir movimiento».
// Campos de cada pieza:
//  - imagen: ruta del dibujo o null (entonces se usa el provisional).
//  - ancho: ancho del dibujo en casillas (el alto sale de la proporción de la imagen).
//  - ancla: [x, y] como fracción de la imagen. x = centro horizontal; y = línea de la base (0 arriba, 1 abajo), donde «pisa» el suelo.
//  - proporcion: alto / ancho que se recomienda para el dibujo (y que usa el provisional).
//  - pedido: para quien dibuje, qué debe verse.
//  - provisional: true mientras el dibujo sea de sustitución (o un recorte de otra prueba que no encaja del todo).
// Las piezas que el dibujante entrega ya acabadas se miden a 256 píxeles por casilla de ancho (por ejemplo, ancho 1.5 → 384 px de ancho).

import { CIVILIZACIONES, CULTOS, idCulto } from '../../conquista/ciudad/datos.js';
import { MEDIDAS_CULTOS } from './cultos-medidas.js';
import { MEDIDAS_TRANSFORMADO } from './transformado-medidas.js';
import { MEDIDAS_YACIMIENTOS_CULTO } from './yacimientos-culto-medidas.js';
import { urlFigura } from '../arte.js';

export const VISTA_DIBUJOS = 'frontal alta';
export const PIXELES_POR_CASILLA = 256;

export const DIBUJOS = {
  // Edificio principal (el retrato de la ciudad)
  'principal-1': { imagen: 'arte-comic/principal-1.webp', ancho: 1.5, ancla: [0.5, 0.97], proporcion: 0.7422, provisional: false,
    pedido: 'Calpulli: casa grande de carrizo y palma con hoguera delante (dibujo definitivo).' },
  'principal-2': { imagen: 'arte-comic/principal-2.webp', ancho: 1.3, ancla: [0.5, 0.97], proporcion: 1.0756, provisional: false,
    pedido: 'Teocalli: casa de adobe con tejado de paja sobre plataforma de piedra, con brasero (dibujo definitivo).' },
  // Casas
  'casa-1': { imagen: 'arte-comic/casa-1.webp', ancho: 1.1, ancla: [0.5, 0.97], proporcion: 0.8641, provisional: false, pedido: 'Choza de carrizo (xacal) con tejado de paja.' },
  'casa-2': { imagen: 'arte-comic/casa-2.webp', ancho: 1.1, ancla: [0.5, 0.97], proporcion: 0.8078, provisional: false, pedido: 'Casa de adobe encalada, techo plano, puerta oscura.' },
  // Milpas y chinampa (campos de maíz)
  'campo-1': { imagen: 'arte-comic/campo-1.webp', ancho: 1.1, ancla: [0.5, 0.97], proporcion: 0.8266, provisional: false, pedido: 'Campo pequeño de maíz, de Edad de Piedra.' },
  'campo-2': { imagen: 'arte-comic/campo-2.webp', ancho: 1.1, ancla: [0.5, 0.97], proporcion: 0.7906, provisional: false, pedido: 'Milpa más cuidada (con estacas), de Edad de la Obsidiana, lejos del agua.' },
  'campo-3': { imagen: 'arte-comic/campo-3.webp', ancho: 1.2, ancla: [0.5, 0.97], proporcion: 0.9266, provisional: false, cuando: 'chinampa (milpa pegada al agua en la 2.ª edad en esta prueba)', pedido: 'Chinampa: huerto de maíz sobre una plataforma rodeada de agua y estacas.' },
  // Casa de guerreros
  'guerreros-1': { imagen: 'arte-comic/guerreros-1.webp', ancho: 1.2, ancla: [0.5, 0.97], proporcion: 0.8688, provisional: false, pedido: 'Cercado de estacas con armero de madera (mazas y escudos).' },
  'guerreros-2': { imagen: 'arte-comic/guerreros-2.webp', ancho: 1.2, ancla: [0.5, 0.97], proporcion: 0.7453, provisional: false, pedido: 'Telpochcalli: casa de piedra con estandartes y macuahuitl cruzados sobre la puerta.' },
  // Empalizada y atalaya
  'defensa-1': { imagen: 'arte-comic/defensa-1.webp', ancho: 1.0, ancla: [0.5, 0.97], proporcion: 0.5781, provisional: false, pedido: 'Tramo de estacas afiladas atadas con travesaños.' },
  'defensa-2': { imagen: 'arte-comic/defensa-2.webp', ancho: 1.0, ancla: [0.5, 0.97], proporcion: 0.4906, provisional: false, pedido: 'Tramo de muro bajo de piedra con almenas.' },
  // Fase 14: torre de vigía de madera (1.ª edad, solo en tiempo real) y edificios de entrega (granero, leñera, cantería): dibujo definitivo de la 1.ª edad entregado. Los de la 2.ª edad aún no tienen dibujo (usan el de la 1.ª, ver `dibujoEdificio` del mapa).
  'atalaya-1': { imagen: 'arte-comic/atalaya-1.webp', ancho: 0.43, ancla: [0.5, 0.97], proporcion: 2.7234, provisional: false, pedido: 'Torre de vigía de madera: cuatro palos atados con travesaños, una plataforma con barandilla de varas arriba y una escalera de mano.' },
  'atalaya-2': { imagen: 'arte-comic/atalaya-2.webp', ancho: 0.55, ancla: [0.5, 0.97], proporcion: 2.1262, provisional: false, pedido: 'Torre alta de piedra con plataforma y brasero encendido.' },
  // Obra en construcción (la misma para todos los edificios)
  'granero-1': { imagen: 'arte-comic/granero-1.webp', ancho: 0.8, ancla: [0.5, 0.97], proporcion: 1.2903, provisional: false, pedido: 'Cuezcomate: depósito redondo de barro y paja, con tapa de paja en punta y una puertecita, sobre una base de piedras.' },
  'granero-2': { imagen: null, ancho: 0.95, ancla: [0.5, 0.95], proporcion: 1.0, provisional: true, pedido: 'Granero de adobe: depósito alto de adobe encalado con tejadillo de paja y una puerta de madera.' },
  'lenera-1': { imagen: 'arte-comic/lenera-1.webp', ancho: 1.1, ancla: [0.5, 0.97], proporcion: 0.8109, provisional: false, pedido: 'Leñera: cobertizo abierto de varas con troncos apilados dentro y un hacha clavada en un tocón.' },
  'lenera-2': { imagen: null, ancho: 1.05, ancla: [0.5, 0.95], proporcion: 0.85, provisional: true, pedido: 'Leñera de adobe: cobertizo con muro de adobe, tablones y troncos apilados.' },
  'canteria-1': { imagen: 'arte-comic/canteria-1.webp', ancho: 1.1, ancla: [0.5, 0.97], proporcion: 0.7703, provisional: false, pedido: 'Cantería: cobertizo con bloques de piedra a medio labrar, mazos y cuñas.' },
  'canteria-2': { imagen: null, ancho: 1.05, ancla: [0.5, 0.95], proporcion: 0.85, provisional: true, pedido: 'Taller de losas: cobertizo de adobe con losas apiladas y mazos de piedra.' },
  'obra': { imagen: 'arte-comic/obra.webp', ancho: 1.1, ancla: [0.5, 0.97], proporcion: 0.7984, provisional: false, pedido: 'Andamio de palos y tablones con una pila de madera.' },
  // Corral, mina y yacimiento (reglas nuevas: corral desde la edad 1, mina desde la 2, yacimiento de obsidiana sobre el mapa)
  'corral-1': { imagen: 'arte-comic/corral-1.webp', ancho: 1.1, ancla: [0.5, 0.97], proporcion: 0.8547, provisional: false, pedido: 'Corral de varas (vacío: los guajolotes se ponen por código).', animales: { cantidad: 2, ancho: 0.2 } },
  'corral-2': { imagen: 'arte-comic/corral-2.webp', ancho: 1.1, ancla: [0.5, 0.97], proporcion: 0.9078, provisional: false, pedido: 'Corral de adobe (vacío: los guajolotes se ponen por código).', animales: { cantidad: 2, ancho: 0.2 } },
  'mina-2': { imagen: 'arte-comic/mina-2.webp', ancho: 1.1, ancla: [0.5, 0.97], proporcion: 0.8109, provisional: false, pedido: 'Tajo de obsidiana.' },
  'mina-3': { imagen: 'arte-comic/mina-3.webp', ancho: 1.15, ancla: [0.5, 0.97], proporcion: 0.8469, provisional: false, cerrado: true, pedido: 'Mina de edad 3 (cerrada en la prueba).' },
  'mina-4': { imagen: 'arte-comic/mina-4.webp', ancho: 1.2, ancla: [0.5, 0.97], proporcion: 0.8625, provisional: false, pedido: 'Mina de edad 4 (cerrada en la prueba).' },
  'yacimiento': { imagen: 'arte-comic/yacimiento.webp', ancho: 0.8, ancla: [0.5, 0.92], proporcion: 0.5594, provisional: false, pedido: 'Yacimiento de obsidiana sobre el mapa.' },
  'yacimiento-cobre': { imagen: 'arte-comic/yacimiento-cobre.webp', ancho: 0.8, ancla: [0.5, 0.92], proporcion: 0.4781, provisional: false, cerrado: true, pedido: 'Yacimiento de cobre sobre el mapa (sin uso todavía: aún no hay reglas de cobre).' },
  'yacimiento-oro': { imagen: 'arte-comic/yacimiento-oro.webp', ancho: 0.8, ancla: [0.5, 0.92], proporcion: 0.5219, provisional: false, pedido: 'Yacimiento de oro sobre el mapa (sin uso todavía: aún no hay reglas de oro).' },
  // Obreros (figuras de pixeles de perfil; el obrero y la obrera se alternan al reclutar). Mirar a la derecha, como los guerreros. Medida ya preparada: 75 px de alto.
  'aldeano': { imagen: 'arte-comic/aldeano.webp', ancho: 0.52, ancla: [0.5, 1], proporcion: 1.786, provisional: false, nitido: true, pedido: 'Obrero de perfil (sin penacho; pies a coronilla = 0,79 casillas).' },
  'aldeana': { imagen: 'arte-comic/aldeana.webp', ancho: 0.55, ancla: [0.5, 1], proporcion: 1.667, provisional: false, nitido: true, pedido: 'Obrera de perfil.' },
  // Recursos del mapa
  'venado': { imagen: 'arte-comic/venado.webp', ancho: 0.9, ancla: [0.5, 0.94], proporcion: 1.1348, provisional: false, pedido: 'Manada de 3 venados de lado (la manada llena).' },
  'venado-pocos': { imagen: 'arte-comic/venado-pocos.webp', ancho: 0.5, ancla: [0.5, 0.94], proporcion: 1.3008, provisional: false, pedido: 'Un solo venado (manada casi agotada).' },
  'guajolote': { imagen: 'arte-comic/guajolote.webp', ancho: 0.95, ancla: [0.5, 0.94], proporcion: 0.9469, provisional: false, pedido: 'Bandada de 3 guajolotes con la cola abierta.' },
  'guajolote-pocos': { imagen: 'arte-comic/guajolote-pocos.webp', ancho: 0.55, ancla: [0.5, 0.94], proporcion: 1.1722, provisional: false, pedido: 'Un solo guajolote (bandada casi agotada).' },
  'cantera': { imagen: 'arte-comic/cantera.webp', ancho: 0.95, ancla: [0.5, 0.92], proporcion: 0.6312, provisional: false,
    pedido: 'Cantera: peña de roca con vetas claras y algunas piedras sueltas delante.' },
  'maiz-silvestre': { imagen: 'arte-comic/maiz-silvestre.webp', ancho: 0.85, ancla: [0.5, 0.94], proporcion: 1.0526, provisional: false, pedido: 'Mata de maíz silvestre con mazorcas pequeñas.' },
  'pesca': { imagen: 'arte-comic/pesca.webp', ancho: 0.95, ancla: [0.5, 0.5], proporcion: 0.6062, provisional: false, pedido: 'Remolinos de agua con peces saltando (se pinta sobre el agua).' },
  // Edades 3 y 4 y edificios cerrados: ya tienen dibujo (lo que falta se queda en provisional de código), pero aún no tienen reglas en esta prueba («próximamente»).
  'principal-3': { imagen: 'arte-comic/principal-3.webp', ancho: 1.4, ancla: [0.5, 0.97], proporcion: 0.9234, provisional: false, cerrado: true, pedido: 'Edad 3 (cerrada en la prueba).' },
  'principal-4': { imagen: 'arte-comic/principal-4.webp', ancho: 1.5, ancla: [0.5, 0.97], proporcion: 0.9594, provisional: false, pedido: 'Edad 4 (cerrada en la prueba).' },
  'casa-3': { imagen: 'arte-comic/casa-3.webp', ancho: 1.15, ancla: [0.5, 0.97], proporcion: 0.9281, provisional: false, cerrado: true, pedido: 'Edad 3 (cerrada en la prueba).' },
  'casa-4': { imagen: 'arte-comic/casa-4.webp', ancho: 1.2, ancla: [0.5, 0.97], proporcion: 0.9953, provisional: false, pedido: 'Edad 4 (cerrada en la prueba).' },
  // Puesto de caza (edad 1) y Casa de dardos (edad 2): edificios de entrenamiento nuevos, con su dibujo definitivo.
  'puesto-1': { imagen: 'arte-comic/puesto-1.webp', ancho: 1.1, ancla: [0.5, 0.97], proporcion: 0.75, provisional: false, pedido: 'Puesto de caza: cobertizo de varas con pieles colgadas, cerbatanas apoyadas y cráneos de venado.' },
  // Corral de fieras / «cuadra» (fase 13, edad 2): dibujos definitivos entregados (fieras-1 básico y fieras-2 mejorado), preparados con tools/preparar-fieras.py.
  'cuadra-2': { imagen: 'arte-comic/cuadra-2.webp', ancho: 1.35, ancla: [0.5, 0.97], proporcion: 1.0117, provisional: false, pedido: 'Corral de fieras básico: cercado de estacas con un jaguar dormido, silla y estandarte con la huella.' },
  'cuadra-3': { imagen: 'arte-comic/cuadra-3.webp', ancho: 1.45, ancla: [0.5, 0.97], proporcion: 0.9863, provisional: false, pedido: 'Corral de fieras mejorado: casa redonda de paja con portón de piedra, jaguares con silla y lanzas.' },
  'dardos-2': { imagen: 'arte-comic/dardos-2.webp', ancho: 1.15, ancla: [0.5, 0.97], proporcion: 0.9766, provisional: false, pedido: 'Casa de dardos: casa de adobe con estante de átlatl y dardos y diana de paja en la fachada.' },
  'guerreros-3': { imagen: 'arte-comic/guerreros-3.webp', ancho: 1.25, ancla: [0.5, 0.97], proporcion: 0.9672, provisional: false, cerrado: true, pedido: 'Edad 3 (cerrada en la prueba).' },
  'guerreros-4': { imagen: 'arte-comic/guerreros-4.webp', ancho: 1.3, ancla: [0.5, 0.97], proporcion: 0.9391, provisional: false, pedido: 'Edad 4 (cerrada en la prueba).' },
  'defensa-3': { imagen: 'arte-comic/defensa-3.webp', ancho: 1.0, ancla: [0.5, 0.97], proporcion: 0.4141, provisional: false, cerrado: true, pedido: 'Edad 3 (cerrada en la prueba).' },
  'defensa-4': { imagen: 'arte-comic/defensa-4.webp', ancho: 1.0, ancla: [0.5, 0.97], proporcion: 0.4688, provisional: false, pedido: 'Edad 4 (cerrada en la prueba).' },
  'campo-4': { imagen: null, ancho: 1.1, ancla: [0.5, 0.93], proporcion: 0.8, provisional: true, pedido: 'Edad 4 (cerrada en la prueba).' },
  'atalaya-3': { imagen: 'arte-comic/atalaya-3.webp', ancho: 0.5, ancla: [0.5, 0.97], proporcion: 2.5296, provisional: false, cerrado: true, pedido: 'Edad 3 (cerrada en la prueba).' },
  // Fase 16: la Puerta (hueco en la muralla por el que pasan los tuyos y no el rival). Aún sin dibujo: la pantalla la pinta con código sobre el muro de su edad (ver `puertaProvisional`).
  'puerta-1': { imagen: 'arte-comic/puerta-1.webp', ancho: 1.0, ancla: [0.5, 0.97], proporcion: 0.5422, provisional: false, pedido: 'Puerta, edad 1: portón de estacas atadas con dos hojas y un hueco oscuro, a la altura de un tramo de empalizada de estacas (1 casilla de ancho).' },
  'puerta-2': { imagen: 'arte-comic/puerta-2.webp', ancho: 1.0, ancla: [0.5, 0.97], proporcion: 0.5156, provisional: false, pedido: 'Puerta, edad 2: puerta de adobe y madera en un tramo de muro bajo de adobe y piedra, dos hojas con tablas y un dintel de madera.' },
  'puerta-3': { imagen: 'arte-comic/puerta-3.webp', ancho: 1.0, ancla: [0.5, 0.97], proporcion: 0.6984, provisional: false, pedido: 'Puerta, edad 3: puerta de piedra labrada con arco, dos hojas de madera con herrajes, en una muralla de piedra.' },
  'puerta-4': { imagen: 'arte-comic/puerta-4.webp', ancho: 1.0, ancla: [0.5, 0.97], proporcion: 0.7969, provisional: false, pedido: 'Puerta, edad 4: puerta de piedra estucada con greca en el dintel y dos hojas de madera oscura, en una muralla estucada.' },
  // Fase 16: la Casa de molienda (`molino`; metates y comales donde se muele el maíz), desde la 2.ª edad. Dibujos mexicas entregados (la clave es genérica: otra civilización pondría los suyos).
  'molino-2': { imagen: 'arte-comic/molino-2.webp', ancho: 1.0, ancla: [0.5, 0.97], proporcion: 0.9781, provisional: false, pedido: 'Casa de molienda, edad 2: cobertizo de paja con metates y comales para moler el maíz.' },
  'molino-3': { imagen: 'arte-comic/molino-3.webp', ancho: 1.0, ancla: [0.5, 0.97], proporcion: 0.8141, provisional: false, pedido: 'Casa de molienda, edad 3.' },
  'molino-4': { imagen: 'arte-comic/molino-4.webp', ancho: 1.0, ancla: [0.5, 0.97], proporcion: 0.8906, provisional: false, pedido: 'Casa de molienda, edad 4.' },
  'atalaya-4': { imagen: 'arte-comic/atalaya-4.webp', ancho: 0.45, ancla: [0.5, 0.97], proporcion: 3.0476, provisional: false, pedido: 'Edad 4 (cerrada en la prueba).' },
  'almacen-1': { imagen: null, ancho: 1.0, ancla: [0.5, 0.95], proporcion: 0.8, provisional: true, cerrado: true, pedido: 'Almacén, edad 1 (cerrado en la prueba).' },
  'almacen-2': { imagen: null, ancho: 1.0, ancla: [0.5, 0.95], proporcion: 0.8, provisional: true, cerrado: true, pedido: 'Almacén, edad 2 (cerrado en la prueba).' },
  'almacen-3': { imagen: null, ancho: 1.0, ancla: [0.5, 0.95], proporcion: 0.8, provisional: true, cerrado: true, pedido: 'Almacén, edad 3 (cerrado en la prueba).' },
  'almacen-4': { imagen: null, ancho: 1.0, ancla: [0.5, 0.95], proporcion: 0.8, provisional: true, cerrado: true, pedido: 'Almacén, edad 4 (cerrado en la prueba).' },
  'mercado-3': { imagen: 'arte-comic/mercado-3.webp', ancho: 1.3, ancla: [0.5, 0.97], proporcion: 0.6469, provisional: false, cerrado: true, pedido: 'Mercado, edad 3 (cerrado en la prueba).' },
  'templo-3': { imagen: 'arte-comic/templo-3.webp', ancho: 0.95, ancla: [0.5, 0.97], proporcion: 1.1808, provisional: false, cerrado: true, pedido: 'Templo menor, edad 3 (cerrado en la prueba).' },
  'mercado-4': { imagen: null, ancho: 1.2, ancla: [0.5, 0.95], proporcion: 0.8, provisional: true, pedido: 'Mercado, edad 4 (cerrado en la prueba).' },
  'templo-4': { imagen: null, ancho: 1.0, ancla: [0.5, 0.95], proporcion: 1.1, provisional: true, pedido: 'Templo menor, edad 4 (cerrado en la prueba).' },
  'magia-3': { imagen: 'arte-comic/magia-3.webp', ancho: 1.0, ancla: [0.5, 0.97], proporcion: 1.1552, provisional: false, pedido: 'Casa de hechiceros, edad 3.' },
  'magia-4': { imagen: 'arte-comic/magia-4.webp', ancho: 1.05, ancla: [0.5, 0.97], proporcion: 1.2903, provisional: false, pedido: 'Casa de hechiceros, edad 4.' },
  'maravilla-4': { imagen: 'arte-comic/maravilla-4.webp', ancho: 2.0, ancla: [0.5, 0.97], proporcion: 0.9359, provisional: false, pedido: 'Maravilla, edad 4 (cerrada en la prueba).' },
  // Naturaleza: recortes de la maqueta cómic (ya valen; los árboles y arbustos están dibujados de frente)
  'arbol': { imagen: 'arte-comic/arbol-bajo.webp', ancho: 1.35, ancla: [0.5, 0.97], proporcion: 0.7125, provisional: false, pedido: 'Árbol bajo y ancho de frente (definitivo, uno por casilla de bosque; las copas se solapan entre vecinas).' },
  'arbusto': { imagen: 'arte-comic/papel-arbusto.webp', ancho: 0.6, ancla: [0.5, 0.95], proporcion: 1.0289, provisional: false, pedido: 'Arbusto (ya existe).' },
  'roca-grande': { imagen: 'arte-comic/papel-roca.webp', ancho: 0.8, ancla: [0.5, 0.92], proporcion: 1.0306, provisional: false, pedido: 'Roca grande de adorno (ya existe).' },
  'flores': { imagen: 'arte-comic/papel-flores.webp', ancho: 0.34, ancla: [0.5, 0.95], proporcion: 0.9859, provisional: false, pedido: 'Flores sueltas (ya existen).' },
  'piedras': { imagen: 'arte-comic/papel-piedras.webp', ancho: 0.36, ancla: [0.5, 0.9], proporcion: 1.2167, provisional: false, pedido: 'Piedras sueltas (ya existen).' },
};

// Fase 18: dibujos de Japón. Misma clave con el prefijo «japon/» (japon/casa-1, japon/molino-2…), otra imagen (arte-comic/japon/, preparados con tools/preparar-recortes-mexicas.py --salida=japon).
// Cada entrada: [ancho en casillas, alto/ancho]. El ancho parte del de la pieza mexica del mismo papel; la proporción sale del recorte. Se cargan solo si alguna ciudad de la partida es japonesa.
const MEDIDAS_JAPON = {
  'principal-1': [1.5, 0.8203],
  'principal-2': [1.3, 0.9844],
  'principal-3': [1.6, 0.7562],
  'principal-4': [1.4, 1.0649],
  'casa-1': [1.1, 0.8469],
  'casa-2': [0.95, 1.2403],
  'casa-3': [1.0, 1.2427],
  'casa-4': [1.05, 1.1573],
  'campo-1': [1.2, 0.8313],
  'campo-2': [1.3, 0.6156],
  'campo-3': [1.35, 0.6859],
  'campo-4': [1.3, 0.7172],
  'corral-1': [1.1, 0.775],
  'corral-2': [1.1, 1.0423],
  'corral-3': [1.1, 0.8828],
  'corral-4': [1.1, 0.9797],
  'granero-1': [0.8, 1.0922],
  'granero-2': [0.95, 1.1511],
  'granero-3': [1.1, 0.9313],
  'granero-4': [1.1, 1.0339],
  'lenera-1': [1.1, 0.7281],
  'lenera-2': [1.05, 1.0631],
  'lenera-3': [1.1, 0.825],
  'lenera-4': [1.1, 0.9453],
  'canteria-1': [1.1, 0.7719],
  'canteria-2': [1.05, 1.0774],
  'canteria-3': [1.1, 0.9625],
  'canteria-4': [1.1, 0.9875],
  'guerreros-1': [1.2, 0.8828],
  'guerreros-2': [1.2, 0.9875],
  'guerreros-3': [1.25, 0.8203],
  'guerreros-4': [1.5, 0.5922],
  'arqueros-1': [1.1, 0.7562],
  'arqueros-2': [1.1, 1.0579],
  'arqueros-3': [1.1, 0.6813],
  'arqueros-4': [1.1, 0.9625],
  'defensa-1': [1.0, 0.3891],
  'defensa-2': [1.0, 0.4156],
  'defensa-3': [1.0, 0.4531],
  'defensa-4': [1.0, 0.5344],
  'puerta-1': [1.0, 0.5875],
  'puerta-2': [0.8, 0.6813],
  'puerta-3': [1.0, 0.7125],
  'puerta-4': [0.9, 0.8859],
  'atalaya-1': [0.55, 2.1122],
  'atalaya-2': [0.55, 2.1053],
  'atalaya-3': [0.5, 2.2939],
  'atalaya-4': [0.62, 1.9394],
  'mina-2': [0.95, 1.0667],
  'mina-3': [1.15, 0.9062],
  'mina-4': [1.2, 0.9453],
  'tiro-2': [1.15, 0.7625],
  'tiro-3': [1.1, 0.9359],
  'tiro-4': [1.1, 0.9656],
  'establo-2': [1.35, 1.0458],
  'establo-3': [1.45, 0.9],
  'establo-4': [1.1, 0.7859],
  'molino-2': [1.0, 1.094],
  'molino-3': [1.0, 0.9547],
  'molino-4': [1.0, 1.0143],
  'mercado-3': [1.05, 0.9547],
  'mercado-4': [1.2, 0.9422],
  'magia-3': [1.0, 1.1015],
  'magia-4': [1.05, 1.3617],
  'templo-3': [0.95, 1.219],
  'templo-4': [1.0, 1.2098],
  'maravilla-4': [1.3, 1.8028],
  'obra': [1.1, 0.9828],
  'arroz-silvestre': [0.85, 1.1189],
  'faisan': [0.95, 0.8063],
  'faisan-pocos': [0.55, 0.6906],
  'yacimiento-hierro': [0.8, 0.4531],
  'esc-arce': [1.1, 1.0],
  'esc-arco': [1.1, 0.9234],
  'esc-bambu': [1.1, 1.6327],
  'esc-bosque': [1.1, 0.5281],
  'esc-cerezo': [1.1, 0.9766],
  'esc-linterna': [1.1, 1.9104],
  'esc-lirios': [1.1, 0.9547],
  'esc-pino': [1.1, 0.9328],
  'esc-puente': [1.1, 0.4609],
  'esc-rocas': [1.1, 0.9328]
};
const ANCLA_JAPON = { 'arroz-silvestre': 0.94, faisan: 0.94, 'faisan-pocos': 0.94, 'yacimiento-hierro': 0.92 };
for (const [k, [ancho, proporcion]] of Object.entries(MEDIDAS_JAPON)) {
  DIBUJOS[`japon/${k}`] = { imagen: `arte-comic/japon/${k}.webp`, ancho, ancla: [0.5, ANCLA_JAPON[k] ?? 0.97], proporcion, provisional: false, civ: 'japon', pedido: `Japón: ${k}.` };
}
// Fase 29: dibujos de los nórdicos (arte-comic/nordicos/, preparados con tools/preparar-arte-nordicos.py). Mismas claves que Japón con el prefijo «nordicos/»; el ancho parte del de Japón y la proporción sale del recorte.
const MEDIDAS_NORDICOS = {
  'arqueros-1': [1.1, 0.8172],
  'arqueros-2': [1.1, 0.8031],
  'arqueros-3': [1.1, 0.7891],
  'arqueros-4': [1.1, 0.85],
  'atalaya-1': [0.55, 1.6798],
  'atalaya-2': [0.55, 1.5094],
  'atalaya-3': [0.5, 1.5802],
  'atalaya-4': [0.62, 1.6623],
  'avena-silvestre': [0.85, 1.0207],
  'campo-1': [1.2, 0.7766],
  'campo-2': [1.3, 0.7641],
  'campo-3': [1.35, 0.8625],
  'campo-4': [1.3, 0.9094],
  'canteria-1': [1.1, 0.7828],
  'canteria-2': [1.05, 0.8172],
  'canteria-3': [1.1, 0.8594],
  'canteria-4': [1.1, 0.85],
  'casa-1': [1.1, 0.5547],
  'casa-2': [0.95, 0.7516],
  'casa-3': [1.0, 0.7453],
  'casa-4': [1.05, 0.8891],
  'corral-1': [1.1, 0.7469],
  'corral-2': [1.1, 0.7859],
  'corral-3': [1.1, 0.8609],
  'corral-4': [1.1, 0.9344],
  'defensa-1': [1.0, 0.4281],
  'defensa-2': [1.0, 0.4734],
  'defensa-3': [1.0, 0.5781],
  'defensa-4': [1.0, 0.6234],
  'esc-abedul': [0.9, 1.4004],
  'esc-abeto': [0.9, 1.6],
  'esc-bosque': [1.1, 1.0031],
  'esc-brezo': [1.1, 0.6609],
  'esc-dragon': [0.7, 1.4004],
  'esc-pino': [1.1, 1.3531],
  'esc-puente': [1.1, 0.5594],
  'esc-rocas': [1.1, 0.7406],
  'esc-runa': [0.8, 0.9062],
  'esc-serbal': [0.9, 1.0111],
  'esc-tumulo': [1.3, 0.4062],
  'establo-2': [1.35, 0.8359],
  'establo-3': [1.45, 0.7203],
  'establo-4': [1.1, 0.85],
  'ganso-pocos': [0.55, 1.1307],
  'ganso': [0.95, 0.8281],
  'granero-1': [0.8, 1.0458],
  'granero-2': [0.95, 0.9531],
  'granero-3': [1.1, 1.0256],
  'granero-4': [1.1, 0.9328],
  'guerreros-1': [1.2, 0.7281],
  'guerreros-2': [1.2, 0.7703],
  'guerreros-3': [1.25, 0.7719],
  'guerreros-4': [1.5, 0.8688],
  'lenera-1': [1.1, 0.7922],
  'lenera-2': [1.05, 0.8203],
  'lenera-3': [1.1, 0.8109],
  'lenera-4': [1.1, 0.8641],
  'maravilla-4': [1.3, 0.975],
  'mercado-3': [1.05, 0.6094],
  'mercado-4': [1.2, 0.7828],
  'mina-2': [0.95, 0.8313],
  'mina-3': [1.15, 0.8812],
  'mina-4': [1.2, 0.8531],
  'molino-2': [1.0, 1.0175],
  'molino-3': [1.0, 0.9078],
  'molino-4': [1.0, 0.8984],
  'obra': [1.1, 0.7203],
  'principal-1': [1.5, 0.8469],
  'principal-2': [1.3, 0.6547],
  'principal-3': [1.6, 0.8641],
  'principal-4': [1.4, 0.9219],
  'puerta-1': [1.0, 0.6469],
  'puerta-2': [0.8, 0.6484],
  'puerta-3': [1.0, 0.825],
  'puerta-4': [0.9, 0.9406],
  'magia-3': [1.0, 1.2075],
  'magia-4': [1.05, 1.1573],
  'templo-3': [0.95, 0.8562],
  'templo-4': [1.0, 0.9688],
  'tiro-2': [1.15, 0.7922],
  'tiro-3': [1.1, 0.8],
  'tiro-4': [1.1, 0.8484],
  'yacimiento-hierro': [0.8, 0.7516]
};
const ANCLA_NORDICOS = { 'avena-silvestre': 0.94, ganso: 0.94, 'ganso-pocos': 0.94, 'yacimiento-hierro': 0.92 };
for (const [k, [ancho, proporcion]] of Object.entries(MEDIDAS_NORDICOS)) {
  DIBUJOS[`nordicos/${k}`] = { imagen: `arte-comic/nordicos/${k}.webp`, ancho, ancla: [0.5, ANCLA_NORDICOS[k] ?? 0.97], proporcion, provisional: false, civ: 'nordicos', pedido: `Nórdicos: ${k}.` };
}
// Dibujos de la ciudad de Roma (arte-comic/roma/, preparados con tools/preparar-arte-roma.py). Mismas claves que Japón con el prefijo «roma/»; el ancho parte del de los nórdicos y la proporción sale del recorte.
const MEDIDAS_ROMA = {
  'ganso': [0.7, 1.2451],
  'ganso-pocos': [0.55, 0.8594],
  'trigo-silvestre': [0.85, 0.9844],
  'yacimiento-hierro': [0.8, 0.7469],
  'arqueros-1': [1.1, 0.8594],
  'arqueros-2': [1.1, 0.7875],
  'arqueros-3': [1.1, 0.7828],
  'arqueros-4': [1.1, 0.8078],
  'atalaya-1': [0.55, 1.596],
  'atalaya-2': [0.55, 1.5881],
  'atalaya-3': [0.5, 1.7582],
  'atalaya-4': [0.62, 1.7439],
  'campo-1': [1.2, 0.8094],
  'campo-2': [1.3, 0.8641],
  'campo-3': [1.35, 0.8656],
  'campo-4': [1.3, 0.8203],
  'canteria-1': [1.1, 0.8313],
  'canteria-2': [1.05, 0.8406],
  'canteria-3': [1.1, 0.9141],
  'canteria-4': [1.1, 0.9047],
  'casa-1': [1.1, 1.0922],
  'casa-2': [0.95, 0.8297],
  'casa-3': [1.0, 0.8484],
  'casa-4': [1.05, 0.9781],
  'corral-1': [1.1, 0.7766],
  'corral-2': [1.1, 0.8078],
  'corral-3': [1.1, 0.8781],
  'corral-4': [1.1, 0.8547],
  'defensa-1': [1.0, 0.5687],
  'defensa-2': [1.0, 0.6312],
  'defensa-3': [1.0, 0.5781],
  'defensa-4': [1.0, 0.6062],
  'emblema-1': [1.0, 1.0105],
  'emblema-2': [1.0, 1.0213],
  'emblema-3': [1.0, 1.0213],
  'emblema-4': [1.0, 1.0213],
  'establo-2': [1.35, 0.7578],
  'establo-3': [1.45, 0.7547],
  'establo-4': [1.1, 0.8156],
  'granero-1': [0.8, 1.0684],
  'granero-2': [0.95, 0.9594],
  'granero-3': [1.1, 0.9313],
  'granero-4': [1.1, 0.775],
  'guerreros-1': [1.2, 0.7625],
  'guerreros-2': [1.2, 0.7859],
  'guerreros-3': [1.25, 0.7156],
  'guerreros-4': [1.5, 0.9187],
  'lenera-1': [1.1, 0.7672],
  'lenera-2': [1.05, 0.8125],
  'lenera-3': [1.1, 0.7875],
  'lenera-4': [1.1, 0.7937],
  'maravilla-4': [1.3, 1.0356],
  'mercado-3': [1.05, 0.5328],
  'mercado-4': [1.2, 0.7547],
  'mina-2': [0.95, 0.8375],
  'mina-3': [1.15, 0.8844],
  'mina-4': [1.2, 0.8547],
  'molino-2': [1.0, 0.8359],
  'molino-3': [1.0, 0.8047],
  'molino-4': [1.0, 0.8625],
  'principal-1': [1.5, 0.825],
  'principal-2': [1.3, 0.8125],
  'principal-3': [1.6, 0.8609],
  'principal-4': [1.4, 0.9187],
  'puerta-1': [1.0, 0.6125],
  'puerta-2': [0.8, 0.6734],
  'puerta-3': [1.0, 0.7156],
  'puerta-4': [0.9, 0.7797],
  'templo-3': [0.95, 1.2826],
  'templo-4': [1.0, 1.17],
  'tiro-2': [1.15, 0.6516],
  'tiro-3': [1.1, 0.6859],
  'tiro-4': [1.1, 0.7516]
};
for (const [k, [ancho, proporcion]] of Object.entries(MEDIDAS_ROMA)) {
  DIBUJOS[`roma/${k}`] = { imagen: `arte-comic/roma/${k}.webp`, ancho, ancla: [0.5, ['ganso', 'ganso-pocos', 'trigo-silvestre'].includes(k) ? 0.94 : k === 'yacimiento-hierro' ? 0.92 : 0.97], proporcion, provisional: false, civ: 'roma', pedido: `Roma: ${k}.` };
}
// Muros que se ven igual en horizontal que en vertical (tools/preparar-arte-muros.py): para cada civilización y edad, `muro-<civ>-lado-N` (la rodaja central del tramo, para los tramos en vertical)
// y `muro-<civ>-pilar-N` (el pilar o torreón de las esquinas y uniones). Medidas [ancho en casillas, alto/ancho] de cada recorte.
const MEDIDAS_MUROS = {
  mexica: { 'pilar-1': [0.3078, 2.5127], 'lado-1': [0.3797, 1.5226], 'pilar-2': [0.35, 1.875], 'lado-2': [0.3797, 1.2922], 'pilar-3': [0.3125, 1.77], 'lado-3': [0.3797, 1.0905], 'pilar-4': [0.3422, 1.8311], 'lado-4': [0.3797, 1.2346] },
  japon: { 'pilar-1': [0.1766, 2.9381], 'lado-1': [0.3797, 1.0247], 'pilar-2': [0.2422, 2.2903], 'lado-2': [0.3797, 1.0947], 'pilar-3': [0.3563, 1.7018], 'lado-3': [0.3797, 1.1934], 'pilar-4': [0.4766, 1.4984], 'lado-4': [0.3797, 1.4074] },
  nordicos: { 'pilar-1': [0.3063, 1.8673], 'lado-1': [0.3797, 1.1276], 'pilar-2': [0.2406, 2.6234], 'lado-2': [0.3797, 1.2469], 'pilar-3': [0.5, 1.375], 'lado-3': [0.3797, 1.5226], 'pilar-4': [0.4328, 1.9242], 'lado-4': [0.3797, 1.642] },
  roma: { 'pilar-1': [0.3031, 2.5103], 'lado-1': [0.3797, 1.4979], 'pilar-2': [0.5, 1.6187], 'lado-2': [0.3797, 1.6626], 'pilar-3': [0.4625, 1.6723], 'lado-3': [0.3797, 1.5226], 'pilar-4': [0.3859, 2.1012], 'lado-4': [0.3797, 1.5967] },
};
for (const [civ, tabla] of Object.entries(MEDIDAS_MUROS)) {
  const pre = civ === 'mexica' ? '' : `${civ}/`;
  for (const [k, [ancho, proporcion]] of Object.entries(tabla)) DIBUJOS[`muro-${civ}-${k}`] = { imagen: `arte-comic/${pre}muro-${k}.webp`, ancho, ancla: [0.5, 0.97], proporcion, provisional: false, ...(civ === 'mexica' ? {} : { civ }), pedido: `${civ}: muro, ${k}.` };
}
// Los cultos: cada edificio de culto tiene su dibujo (edades desde la suya hasta la 4.ª) con la clave `[civ/]<id del edificio>-<edad>`. Si aún no tiene dibujo propio
// (`MEDIDAS_CULTOS` no lo trae), usa el de su papel (guerreros o templo) de la civilización: así ningún edificio de culto queda invisible.
for (const [id, c] of Object.entries(CULTOS)) {
  const pre = c.civ === 'mexica' ? '' : `${c.civ}/`;
  for (const ed of c.edificios) {
    const uid = `${idCulto(id)}_${ed.clave}`, m = MEDIDAS_CULTOS[uid];
    for (let edad = ed.edad; edad <= 4; edad += 1) {
      if (m) { DIBUJOS[`${pre}${uid}-${edad}`] = { imagen: `arte-comic/cultos/edificios/${uid}.webp`, ancho: m[0], ancla: [0.5, 0.97], proporcion: m[1], provisional: false, civ: c.civ, pedido: `${c.nombre}: ${ed.nombre}.` }; continue; }
      const ks = clavesConRespaldo({ tipo: ed.papel, edad, civ: c.civ }), k = ks.find((x) => DIBUJOS[x].imagen) ?? ks[0]; // el primero que tenga imagen (hay edades que aún dibuja el código)
      if (k) DIBUJOS[`${pre}${uid}-${edad}`] = { ...DIBUJOS[k], civ: c.civ, provisional: true, pedido: `${c.nombre}: ${ed.nombre} (dibujo de sustitución).` };
    }
  }
}
// La ciudad transformada (docs/TRANSFORMACION.md): clave `transformado/<culto>/<tipo>` (principal, casa, milpa, guerreros, atalaya, granero, lenera y obrero), imagen arte-comic/transformado/<culto>/<tipo>.webp,
// preparada con tools/preparar-arte-transformado.py. Llevan `culto` (no `civ`): `arte-ciudad.js` no las pide todas al empezar, solo las del culto de la partida (`pedirTransformado`).
for (const [k, [ancho, proporcion]] of Object.entries(MEDIDAS_TRANSFORMADO)) {
  const [culto, tipo] = k.split('/');
  DIBUJOS[`transformado/${k}`] = { imagen: `arte-comic/transformado/${k}.webp`, ancho, ancla: [0.5, tipo === 'obrero' ? 1 : 0.97], proporcion, provisional: false, culto, pedido: `${CULTOS[culto]?.nombre ?? culto}: ${tipo} transformado.` };
}
// Los yacimientos de culto del mapa (fuentes de yacimientos-culto.js: carbon, copal, cenote, azufre, espiritu, runas, estano, hierbas) y el altar que se levanta sobre el cenote: clave `yacimiento-culto/<fuente>`
// (`yacimiento-culto/altar-cenote`), imagen arte-comic/yacimientos-culto/<fuente>.webp, preparada con tools/preparar-arte-yacimientos.py.
for (const [k, [ancho, proporcion]] of Object.entries(MEDIDAS_YACIMIENTOS_CULTO)) {
  DIBUJOS[`yacimiento-culto/${k}`] = { imagen: `arte-comic/yacimientos-culto/${k}.webp`, ancho, ancla: [0.5, 0.92], proporcion, provisional: false, pedido: `Yacimiento de culto: ${k}.` };
}
export const claveTransformado = (culto, tipo) => `transformado/${culto}/${tipo}`;
// Ruta de la figura de una unidad: las mexicas están en assets/figuras (precargadas); las japonesas, en arte-comic/japon/figuras (solo se piden si juega Japón).
export const urlFiguraCiudad = (tipo, rango = 1) => (tipo.startsWith('culto-') ? `arte-comic/cultos/figuras/${tipo}-${rango}.png` : tipo.startsWith('japon-') ? `arte-comic/japon/figuras/${tipo}-${rango}.png` : tipo.startsWith('roma-') ? `arte-comic/roma/figuras/${tipo}-${rango}.png` : tipo.startsWith('nordicos-') ? `arte-comic/nordicos/figuras/${tipo}-${rango}.png` : urlFigura(tipo, rango));
// Qué dibujo japonés sustituye a uno mexicano de recurso del mapa (los que no están aquí —bosque, cantera, pesca, venados, cobre, oro— se comparten).
export const ALIAS_JAPON = { 'maiz-silvestre': 'arroz-silvestre', guajolote: 'faisan', 'guajolote-pocos': 'faisan-pocos', yacimiento: 'yacimiento-hierro' };
// Por civilización: qué dibujo suyo sustituye a uno mexicano de recurso (los nórdicos: avena silvestre, gansos y hierro de turbera; bosque, cantera, pesca, venados, cobre y oro se comparten).
export const ALIAS_RECURSOS = { japon: ALIAS_JAPON, roma: { 'maiz-silvestre': 'trigo-silvestre', guajolote: 'ganso', 'guajolote-pocos': 'ganso-pocos', yacimiento: 'yacimiento-hierro' }, nordicos: { 'maiz-silvestre': 'avena-silvestre', guajolote: 'ganso', 'guajolote-pocos': 'ganso-pocos', yacimiento: 'yacimiento-hierro' } };
// Escenas propias de Japón (bambú, cerezo, pino, arce…): ya recortadas, aún sin sitio en el mapa.
export const ESCENARIO_JAPON = ['bambu', 'cerezo', 'pino', 'arce', 'bosque', 'linterna', 'rocas', 'lirios', 'arco', 'puente'];

// Papel de cada edificio del juego en el catálogo (la clave es «papel-edad»: principal-1, campo-2, defensa-2…). Cada civilización puede llamar de otra forma a un papel (CIVILIZACIONES[civ].dibujos.papel).
const PAPEL = CIVILIZACIONES.mexica.dibujos.papel; // corral y mina se llaman igual que su papel
// Qué dibujo corresponde a un edificio según su edad. La chinampa usa el dibujo «campo-3». Si para esa edad no hay dibujo todavía, el mapa baja a la edad anterior.
export function claveDeEdificio({ tipo, edad, chinampa = false, terminado = true, civ = 'mexica' }) {
  const pre = civ === 'mexica' ? '' : `${civ}/`;
  if (!terminado) return `${pre}obra`;
  if (chinampa) return `${pre}campo-3`;
  return `${pre}${(CIVILIZACIONES[civ]?.dibujos.papel ?? PAPEL)[tipo] ?? tipo}-${edad}`;
}
// Claves por las que probar, de la edad pedida hacia abajo (así una edad sin dibujo no deja el edificio invisible). Una civilización que no sea la mexicana añade al final las mexicanas, por si le falta un dibujo.
export function clavesConRespaldo(datos) {
  const civ = datos.civ ?? 'mexica';
  const claves = [claveDeEdificio(datos)];
  for (let e = datos.edad - 1; e >= 1 && !datos.chinampa && datos.terminado !== false; e -= 1) claves.push(claveDeEdificio({ ...datos, edad: e }));
  if (civ !== 'mexica') claves.push(...clavesConRespaldo({ ...datos, civ: 'mexica' }));
  return claves.filter((k) => DIBUJOS[k]);
}

// Dibujos del escenario (fase 11): hierbas, tierra, agua, orilla, árboles, plantas, piedras, sombra y marco. Los carga como texturas y los usa escenario.js.
const ESCENARIO = ['hierba-lisa', 'hierba-matas', 'hierba-flores', 'hierba-bosque', 'tierra', 'agua', 'tierra-mancha', 'tierra-mancha-larga', 'orilla', 'orilla-esquina', 'rocas-agua', 'juncos',
  'arbol-ahuehuete', 'arbol-encino', 'arbol-pino', 'arbol-flor', 'bosque-5', 'bosque-3', 'maguey', 'nopal', 'tronco', 'sombra',
  'matas-1', 'matas-2', 'matas-3', 'matas-4', 'matas-5', 'matas-6', 'flores-1', 'flores-2', 'flores-3', 'flores-4', 'flores-5', 'flores-6', 'arbustos-1', 'arbustos-2', 'arbustos-3', 'arbustos-4',
  'piedras-1', 'piedras-2', 'piedras-3', 'piedras-4', 'piedras-5', 'piedras-6'];
// Texturas del suelo (cuadrados que se repiten).
export const TEXTURAS = {
  hierba: 'arte-comic/suelo-hierba-calma.webp',
  tierra: 'arte-comic/comic-tierra.webp',
  agua: 'arte-comic/comic-agua.webp',
  losas: 'arte-comic/comic-losas.webp',
  ...Object.fromEntries(ESCENARIO.map((n) => [`esc-${n}`, `arte-comic/esc-${n}.webp`])),
};

// Datos de la «prueba de ciudad mexica»: TODOS los números (mapa, recursos, caza, edificios, edades, unidades, costes, puntos y máquina).
// Para quién: quien ajuste el equilibrio de la prueba. Módulo: Conquista · ciudad mexica (reglas puras, sin pantalla).
// Fuente: docs/CIUDAD-MEXICA.md (manda sobre el prototipo anterior). Regla de la casa: ningún número de reglas se escribe fuera de este archivo.
// Es un juego aparte del Conquista de Roma contra mexicas (src/conquista/): aquel sigue como estaba y este tiene sus propias reglas.
// Fase 15: Edad de los Señoríos (3.ª edad jugable): `AVANCES_EDAD` por paso, mercado y templo menor, guerrero águila, sacerdote, jinete veterano, cobre (`yacimiento` de la 3.ª edad), avances nuevos y muro seguido (`MURO`). La 4.ª edad sigue cerrada: añadirla es sumar datos aquí (una fila en cada lista por edad).
// Fase 14 (reglas): torre de vigía desde la 1.ª edad (solo en tiempo real), edificios de entrega (granero, leñera, cantería: `ENTREGA`, `TIEMPO_REAL.carga`) y población con techo por edad (`POBLACION`).
// Fase 7: `FILAS` pasa a 30 (las ciudades quedan a más de 5 turnos de marcha, `DISTANCIA_MIN_TURNOS`) y la niebla de guerra tiene sus radios de vista en `VISION`.
// Fase 12: `TIEMPO_REAL` (al final del archivo): todos los números del reloj de la prueba en tiempo real (pulsos por turno, pasos, recarga, velocidades, límite de recuperación).
// Fase 10: la zona de obra sube a 4 casillas (entre dos edificios ahora queda una casilla libre, así que el pueblo necesita más sitio).
// Fase 9: los tiradores alcanzan más lejos (`alcanceMin`), `MEJORAS` (cosas que se compran una vez en cada edificio) y `SITIOS` (lugares del mapa por los que pelear).
// Fase 8: `OBRA` (se construye a 3 casillas de otro edificio tuyo; atalaya y mina, lejos y en terreno explorado), más recursos y +27 % de recogida, `papel` («Fuerte contra / Débil contra») y tropa reequilibrada.

import { CULTOS, ARQUETIPOS, AURA_HEROE, COSTES_CULTO, RITUAL } from './cultos-datos.js';
import { MEJORAS_MEXICA } from './mejoras-mexica.js';
import { habilidadesJapon } from './cultos-japon.js';
import { YACIMIENTOS_CULTO, FUENTES_CULTO, FUENTES_CULTO_CON_MINA } from './yacimientos-culto.js';
export { CULTOS, ARQUETIPOS, AURA_HEROE, COSTES_CULTO, RITUAL };

// ---------------------------------------------------------------
// Tamaño y límites de la partida
// ---------------------------------------------------------------
// Fase 19: el mapa nuevo es CUADRADO (LADO × LADO) y las dos bases cambian de sitio con la semilla. Las partidas guardadas antes son verticales (60 × 32, `MAPA_VERTICAL`) y se cargan tal cual.
// `FILAS` y `COLUMNAS` son las medidas del mapa de la partida que está en juego (enlaces vivos: quien las importa ve el valor actual). Las pone `fijarMapa` al crear o cargar una partida.
export const LADO = 72;                  // 50 × 50 = 2500 casillas (el vertical tenía 60 × 32 = 1920); con 51 de distancia mínima entre bases queda margen para que las posiciones varíen
export const MAPA_VERTICAL = { filas: 60, columnas: 32 };
// Lado del mapa según los bandos (2, 3 o 4) y distancia mínima (casillas andando, en línea de Manhattan) entre cualquier pareja de bases. Con dos bandos son 46 y 51 (en el vertical eran 51).
export const LADOS = { 2: LADO, 3: 80, 4: 88 }; // fase 21: mapa más grande (antes 50, 56 y 64): el rival ya no está a un paso
export const LADOS_ANTIGUOS = [50, 56, 64]; // fase 21: los lados del mapa de la fase 19; las partidas guardadas con ellos siguen cargando
export const MARGEN_BASE = 8; // una base no se coloca a menos de esto del borde
export const distanciaMinBases = (n) => Math.round(LADOS[n] * (n <= 2 ? 0.75 : n === 3 ? 0.7 : 0.65)); // fase 21: 54 con dos bandos (72), 56 con tres (80) y 57 con cuatro (88)
export let FILAS = LADO;
export let COLUMNAS = LADO;
const oyentesMapa = [];
export const alCambiarMapa = (f) => { oyentesMapa.push(f); };
export function fijarMapa(filas, columnas) {
  if (filas === FILAS && columnas === COLUMNAS) return;
  FILAS = filas; COLUMNAS = columnas;
  for (const f of oyentesMapa) f(filas, columnas);
}
// No hay turno límite ni victoria por puntos: la partida dura lo que haga falta y se gana derribando el edificio principal rival (o si el rival se rinde).
// Los dos bandos son ciudades mexicas; solo cambia el color del estandarte. «turquesa» es el jugador y «granate» la máquina.
export const BANDOS = ['turquesa', 'granate'];
export const CIUDADES = {
  turquesa: { nombre: 'tu ciudad', color: '#1fb5a8', oscuro: '#0b6b63', claro: '#7fe6dc' },
  granate: { nombre: 'la ciudad rival', color: '#c2334f', oscuro: '#781b2e', claro: '#f08aa0' },
};
export const CLAVE_GUARDADO = 'tactica-ciudad-mexica-4'; // clave propia: no pisa ni la partida de batalla ni la de Conquista
export const CLAVE_GUARDADO_ANTERIOR = ['tactica-ciudad-mexica-1', 'tactica-ciudad-mexica-2', 'tactica-ciudad-mexica-3']; // las de antes (carne y maíz aparte; límite de 36 turnos): no sirven y se borran al abrir

// ---------------------------------------------------------------
// Recursos y población
// ---------------------------------------------------------------
// Cuatro recursos: la comida es UNA sola (varias fuentes aportan cantidades distintas) y el mineral es la obsidiana de esta prueba.
export const RECURSOS = ['comida', 'madera', 'piedra', 'mineral'];
export const NOMBRE_RECURSO = { comida: 'comida', madera: 'madera', piedra: 'piedra', mineral: 'obsidiana', favor: 'favor' };
// Se empieza con muy poco: lo justo para un obrero más y casi una casa. La primera decisión es ir a por madera y comida.
export const RECURSOS_INICIALES = { comida: 50, madera: 35, piedra: 0, mineral: 0 };
// Cómo se llama cada fuente en el desglose de lo que entra por turno («Caza +14 · Campo +8 · Corral +3»).
export const ETIQUETA_FUENTE = { cobre: 'Mina', oro: 'Mina', venado: 'Caza', guajolote: 'Caza', pesca: 'Pesca', silvestre: 'Recolección', milpa: 'Campo', corral: 'Corral', bosque: 'Bosque', cantera: 'Cantera', yacimiento: 'Mina', ...Object.fromEntries(FUENTES_CULTO.map((f) => [f, YACIMIENTOS_CULTO[f].mina ? 'Mina' : 'Recolección'])) };
// Trabajo persistente y destinos lejanos: la unidad con destino camina sola cada turno; se para si ve un soldado enemigo a esta distancia o menos.
// Órdenes que duran (fase 6): a cuántas casillas cuenta como «cercano» un soldado para darle una orden al grupo de un toque; y cuántos obreros seguidos se pueden encargar.
export const ORDENES = { radioGrupo: 4, obrerosSeguidosMax: 5 };
export const DESTINO = { radioEnemigo: 5, radioSeguro: 3 };
// v 13-23: cuando se agota lo que recogía un obrero de un jugador, solo va solo a otra reserva explorada y a `lejos` casillas (a pie) o menos de un edificio propio donde entregar; si no, queda libre y se avisa.
export const REPARTO = { lejos: 12 }; // en casillas a pie (se cuentan en horizontal + vertical: 12 son unas 8 en diagonal)
// v 13-23: aldeanos que defienden la ciudad («¡A las armas!»): los que están a `radioCiudad` casillas o menos de un edificio propio terminado van contra el enemigo que haya dentro;
// no persiguen fuera y, tras `esperaPulsos` sin enemigos a la vista dentro de la ciudad (unos 10 s), vuelven solos a lo que hacían.
export const DEFENSA_CIUDAD = { radioCiudad: 8, esperaPulsos: 7 };
export const CREAR_COLA = 5;           // v 13-29: cuántas unidades en total (la que entrena y las que esperan) puede tener un edificio militar al CREAR tropa directamente
export const ENTRENAMIENTO_COLA = 3;   // cuántos obreros pueden esperar dentro de un edificio de entrenamiento además del que entrena
// Fase 14: la población máxima sale del edificio principal y de las casas, y cada edad tiene su techo (la lista va por edad: 1.ª, 2.ª, 3.ª y 4.ª).
export const POBLACION = { principal: [8, 10, 12, 15], casa: [2, 3, 4, 5], techo: [20, 35, 50, 60] };

// Fase 8: todo sube en torno a un 27 % («un poquito más»). Lo que da cada fuente por turno a una unidad que la trabaja. Toda la comida (caza, pesca, recolección) suma en el mismo contador.
// De más a menos comida por turno: caza (finita, lejos y disputada), recolección de maíz silvestre (media, cerca de casa), campo, pesca y corral (los dos seguros).
export const PRODUCCION = {
  bosque: 10,       // madera: la unidad está dentro del bosque
  silvestre: 11,    // comida: maíz silvestre, la unidad está encima de la mata
  cantera: 9,       // piedra: la unidad está pegada a la roca
  venado: 18,       // comida: la unidad está en la manada o pegada a ella (los guerreros, la mitad)
  guajolote: 18,
  pesca: 5,         // comida que rinde poco y no se agota: la unidad está pegada a una orilla con peces
  yacimiento: 9,    // obsidiana: el obrero está pegado a un yacimiento que tiene una mina terminada de su ciudad
  oro: 20,          // fase 15: oro (4.ª edad): los yacimientos más ricos, en el centro del mapa; mismo contador de mineral
  cobre: 14,        // fase 15: cobre (3.ª edad): yacimientos más ricos y más lejos de casa; suma al mismo contador de mineral
  ...Object.fromEntries(FUENTES_CULTO.map((f) => [f, YACIMIENTOS_CULTO[f].rinde])), // los yacimientos de los cultos (suman al favor): cifras en yacimientos-culto.js
};
// Campo (milpa) terminado: comida fija por turno sin obrero, según la edad; la chinampa (campo pegado al agua en la 2.ª edad) suma un extra.
// Datos por civilización (fase 16): lo que cambia de nombre o de cultivo de una a otra. Empezó con la mexica (hoy también Japón y los nórdicos); una civilización nueva añade su entrada y su nombre de molino sin tocar reglas.
export const CIVILIZACIONES = {
  mexica: {
    cultivo: 'maíz', campo: { clave: 'milpa', nombre: ['Milpa', 'Milpa con surcos', 'Chinampa', 'Chinampas'] },
    molino: { nombre: ['Casa de molienda', 'Casa de molienda', 'Casa de molienda de piedra', 'Gran casa de molienda'], etiqueta: 'Casa de molienda' },
    dibujos: { carpeta: 'arte-comic/', papel: { milpa: 'campo', empalizada: 'defensa' } },
  },
};
// Fase 18: Japón. Mismo juego y mismos números con otro «traje»: los identificadores internos no cambian (milpa, corral, guerrero, jaguar…); aquí solo van los nombres, el cultivo y qué figura
// pinta cada unidad. Los nombres de la civilización mexica son los que ya traen EDIFICIOS, UNIDADES y MEJORAS (`traje.js` los guarda al arrancar y los repone con `vestir('mexica')`).
// `nombres.edificios[tipo]` = { nombre: [era 1..4], etiqueta, cuenta?, cuentaVivo? }. `dibujos`: subcarpeta de arte-comic (los iconos de los avances van dentro) y claves de papel distintas.
CIVILIZACIONES.japon = {
  nombre: 'Japón', gentilicio: 'japonesa', cultivo: 'arroz', dibujos: { carpeta: 'arte-comic/japon/', papel: { milpa: 'campo', empalizada: 'defensa', puesto: 'arqueros', dardos: 'tiro', cuadra: 'establo' } },
  campo: { clave: 'milpa', nombre: ['Arrozal pequeño', 'Arrozal con diques', 'Arrozal inundado', 'Arrozal con noria'] },
  molino: { nombre: ['Molino de agua', 'Molino de agua para el arroz', 'Molino con rueda grande', 'Gran molino del señor'], etiqueta: 'Molino de agua' },
  nombres: {
    edades: ['Edad de las Aldeas', 'Edad de los Clanes', 'Edad de la Corte', 'Edad de los Castillos'],
    recursos: { mineral: 'arena de hierro' },
    // Palabras mexicas que aparecen dentro de frases largas (papel de la unidad, frase del edificio, texto de la mejora): `traje.js` las cambia por estas al vestir a Japón. El orden importa (lo largo primero).
    armas: { cazador: 'Arco corto', lanzador: 'Arco largo', guerrero_obs: 'Naginata', aguila: 'Naginata de monje', cuachic: 'Katana', sacerdote_tlaloc: 'Cohete de pólvora', ninja: 'Daga ninja' },
    reemplazos: [[/Edad de la Obsidiana/g, 'Edad de los Clanes'], [/Edad de los Señoríos/g, 'Edad de la Corte'], [/Edad del Imperio/g, 'Edad de los Castillos'], [/guerreros de obsidiana/g, 'lanceros de hierro'], [/guerrero de obsidiana/g, 'lancero de hierro'], [/Tajo de obsidiana/g, 'Mina de hierro'], [/de obsidiana/g, 'de hierro'], [/obsidiana/g, 'arena de hierro'],
      [/jinetes de jaguar/g, 'jinetes'], [/jinete de jaguar/g, 'jinete'], [/sacerdotes de Tláloc/g, 'artificieros'], [/Sacerdote de Tláloc/g, 'Artificiero'], [/Rayo de Tláloc/g, 'Cohete'], [/guerreros águila/g, 'monjes guerreros'], [/Guerrero águila/g, 'Monje guerrero'],
      [/cazadores con cerbatana/g, 'arqueros'], [/cazador con cerbatana/g, 'arquero'], [/cerbatana/g, 'arco'], [/Casa de dardos/g, 'Campo de tiro'], [/casas de dardos/g, 'campos de tiro'], [/lanzadores de dardos/g, 'arqueros de arco largo'], [/lanzador de dardos/g, 'arquero de arco largo'],
      [/lanzadores/g, 'arqueros de arco largo'], [/lanzador/g, 'arquero de arco largo'], [/Lanzadores/g, 'Arqueros de arco largo'], [/guajolotes/g, 'aves'], [/maíz silvestre/g, 'arroz silvestre'], [/milpas y chinampas \(maíz\)/g, 'arrozales (arroz)'],
      [/milpas y chinampas/g, 'arrozales'], [/chinampas/g, 'arrozales inundados'], [/chinampa/g, 'arrozal inundado'], [/Milpa/g, 'Arrozal'], [/milpas/g, 'arrozales'], [/milpa/g, 'arrozal'], [/maíz/g, 'arroz'], [/Calpulli/g, 'Salón del clan'],
      [/Escuela de guerreros/g, 'Casa de armas'], [/guerreros/g, 'lanceros'], [/guerrero/g, 'lancero'], [/sacerdotes/g, 'monjes sanadores'], [/sacerdote/g, 'monje sanador']],
    vocab: { cultivo: 'arroz', silvestre: 'Arroz silvestre', ave: 'aves', bandada: 'Bandada de faisanes', yacimiento: 'arena de hierro', campoAgua: 'arrozales inundados', tropaMejorada: 'Lancero de hierro' },
    fuentes: { milpa: 'Arrozal', silvestre: 'Arroz silvestre', yacimiento: 'Arena de hierro' },
    edificios: {
      principal: { nombre: ['Casa del jefe', 'Salón del clan', 'Mansión del señor', 'Castillo'] },
      casa: { nombre: ['Choza de paja', 'Casa elevada de madera', 'Casa con tejado de corteza', 'Casa de tejas encalada'] },
      milpa: { nombre: ['Arrozal pequeño', 'Arrozal con diques', 'Arrozal inundado', 'Arrozal con noria'], etiqueta: 'Arrozal',
        cuenta: 'Da arroz cada turno sin obrero. En la 2.ª edad, pegado al agua, se inunda y rinde más.',
        cuentaVivo: 'Solo da arroz mientras un obrero lo trabaja (uno por arrozal): toca el obrero y después el arrozal, o arrástralo hasta él. Lo que cosecha lo lleva al almacén, al molino de agua o al edificio principal. En la 2.ª edad, pegado al agua, se inunda y rinde más.' },
      corral: { nombre: ['Corral de cañas', 'Corral de madera', 'Corral con estanque', 'Criadero del señor'], cuenta: 'Cría aves: da poca comida cada turno sin obrero y nunca se agota.',
        cuentaVivo: 'Las aves crían solas: el corral va guardando comida hasta un tope y un obrero tiene que ir a recogerla (toca el obrero y después el corral). Se la lleva al almacén o al edificio principal.' },
      guerreros: { nombre: ['Cercado de lanzas', 'Casa de armas', 'Sala de entrenamiento', 'Cuartel de samuráis'] },
      puesto: { nombre: ['Cobertizo de arcos', 'Puesto de madera', 'Galería de tiro', 'Gran galería con estandartes'], etiqueta: 'Puesto de arqueros' },
      dardos: { nombre: ['Campo de dianas', 'Campo de dianas', 'Campo de tiro techado', 'Campo del señor'], etiqueta: 'Campo de tiro' },
      empalizada: { nombre: ['Empalizada de troncos', 'Muro de tierra y madera', 'Muro de piedra y tablas', 'Muralla encalada'] },
      puerta: { nombre: ['Portón de troncos', 'Portón de madera con tejadillo', 'Puerta de vigas con tejado', 'Gran puerta de castillo'] },
      atalaya: { nombre: ['Torre de vigía de madera', 'Torre de troncos con tejadillo', 'Torre de madera y teja', 'Torre de esquina de castillo'], etiqueta: 'Torre de vigía' },
      cuadra: { nombre: ['Cercado de caballos', 'Cercado de caballos', 'Establo de madera', 'Establo del señor'], etiqueta: 'Establo' },
      mina: { nombre: ['Mina', 'Horno de arena de hierro', 'Mina de cobre', 'Mina de oro'], cuenta: 'Saca arena de hierro (o cobre y oro más adelante) si hay un obrero pegado.' },
      maravilla: { nombre: [null, null, null, 'Gran pagoda de cinco pisos'] },
      mercado: { nombre: [null, null, 'Puestos con toldos', 'Calle de comerciantes'] },
      templo: { nombre: [null, null, 'Santuario con arco de entrada', 'Pagoda pequeña'], etiqueta: 'Santuario' },
      magia: { nombre: [null, null, 'Pabellón de adivinos', 'Pabellón de adivinos'], etiqueta: 'Pabellón de adivinos', cuenta: 'Aquí se crean artificieros y se compran las mejoras de magia. Los artificieros hacen daño a varios enemigos juntos desde lejos.' },
      molino: { nombre: ['Molino de agua', 'Molino de agua para el arroz', 'Molino con rueda grande', 'Gran molino del señor'], etiqueta: 'Molino de agua',
        cuenta: 'Aquí se entrega lo que cosechan los obreros de los arrozales (arroz), y rinde más que en el almacén. No recibe caza, pesca ni la comida del corral. Ponlo junto a los arrozales.' },
      granero: { nombre: ['Almacén elevado de paja', 'Almacén elevado de madera', 'Almacén de tablas', 'Almacén encalado'], etiqueta: 'Almacén' },
      lenera: { nombre: ['Cobertizo de troncos', 'Leñera de madera', 'Taller de carpinteros', 'Gran taller de carpinteros'], etiqueta: 'Leñera' },
      canteria: { nombre: ['Cobertizo de bloques', 'Taller de piedra', 'Taller de canteros', 'Gran taller de canteros'], etiqueta: 'Cantería' },
    },
    unidades: { aldeano: 'Campesino', guerrero: 'Lancero', cazador: 'Arquero', guerrero_obs: 'Lancero de hierro', jaguar: 'Jinete', lanzador: 'Arquero de arco largo', aguila: 'Monje guerrero',
      sacerdote: 'Monje sanador', cuachic: 'Samurái', sacerdote_tlaloc: 'Artificiero', jaguar_vet: 'Jinete veterano', ninja: 'Ninja' },
    mejoras: { cestos: 'Cestos de bambú', hachas: 'Hachas de hierro', acequias: 'Acequias de arrozal', cria: 'Cría selecta', escudos: 'Escudos de tablas', filo: 'Filo de hierro', emplumados: 'Flechas emplumadas',
      lanzadardos: 'Arco largo lacado', muro: 'Empalizada reforzada', braseros: 'Faroles de vigía', calzadas: 'Caminos empedrados', armadura: 'Armadura de láminas', hierbas: 'Hierbas de curación',
      sierra1: 'Sierra de arco', sierra2: 'Sierra de hierro', cincel1: 'Cinceles de sílex', cincel2: 'Cinceles de hierro', picos1: 'Picos de cuerno', picos2: 'Picos de hierro', cestas1: 'Cestas de mimbre', cestas2: 'Redes y nasas', surcos: 'Surcos de arrozal', riego: 'Canales de arrozal', muelas: 'Ruedas de piedra',
      trueque: 'Trueque justo', orden: 'Orden de los samuráis', jinetes: 'Jinetes del señor', tributo: 'Tributo', ofrenda: 'Ofrenda del santuario', granmuralla: 'Gran muralla', flechas: 'Flechas de fuego', guardia: 'Guardia del castillo', baluarte: 'Torreón', brasas: 'Linternas ardientes', guarnicion: 'Cuartel de la guardia' },
  },
  // Figuras (arte-comic/japon/figuras/<tipo>-<rango>.png, preparadas con tools/preparar-figuras-japon.mjs): [tipo, rango]. El campesino alterna hombre y mujer según el número de la unidad.
  figuras: { aldeano: ['japon-campesino', 'japon-campesina'], guerrero: ['japon-lancero', 1], cazador: ['japon-arquero', 1], guerrero_obs: ['japon-lancero-hierro', 1], jaguar: ['japon-jinete', 1],
    lanzador: ['japon-arco-largo', 1], aguila: ['japon-monje-guerrero', 1], sacerdote: ['japon-monje-sanador', 1], cuachic: ['japon-samurai', 1], sacerdote_tlaloc: ['japon-artificiero', 1], jaguar_vet: ['japon-jinete', 2], ninja: ['japon-ninja', 1] },
  unidadesPropias: ['ninja'], // fase 28: tropas que solo esta civilización puede entrenar (cada una lleva `civ` en UNIDADES)
};
// Fase 29: los nórdicos, tercera civilización jugable (modelo: Japón). Mismo juego y mismos números con otro «traje»: identificadores internos iguales; aquí van los nombres, el cultivo (avena), el hierro y qué figura pinta cada unidad.
// `unidadesPropias` vacío por ahora (sin unidad especial). Los dibujos están en arte-comic/nordicos/ y las figuras en arte-comic/nordicos/figuras/ (tools/preparar-arte-nordicos.py y preparar-figuras-nordicos.mjs).
CIVILIZACIONES.nordicos = {
  nombre: 'Nórdicos', gentilicio: 'nórdica', cultivo: 'avena', dibujos: { carpeta: 'arte-comic/nordicos/', iconos: 'arte-comic/', papel: { milpa: 'campo', empalizada: 'defensa', puesto: 'arqueros', dardos: 'tiro', cuadra: 'establo' } },
  campo: { clave: 'milpa', nombre: ['Campo de mimbre', 'Campo de avena', 'Campo con muro de piedra', 'Gran campo con secadero'] },
  molino: { nombre: ['Molino de mano', 'Molino de mano', 'Molino de agua', 'Gran molino de agua'], etiqueta: 'Molino' },
  nombres: {
    edades: ['Edad de las Granjas', 'Edad de los Jarls', 'Edad de los Reyes del Mar', 'Edad de las Sagas'],
    recursos: { mineral: 'hierro' },
    armas: { cazador: 'Arco corto', lanzador: 'Hachas arrojadizas', guerrero_obs: 'Hacha de guerra', aguila: 'Hachas dobles', cuachic: 'Hacha larga', sacerdote_tlaloc: 'Piedra rúnica' },
    reemplazos: [[/Edad de la Obsidiana/g, 'Edad de los Jarls'], [/Edad de los Señoríos/g, 'Edad de los Reyes del Mar'], [/Edad del Imperio/g, 'Edad de las Sagas'], [/guerreros de obsidiana/g, 'hacheros'], [/guerrero de obsidiana/g, 'hachero'], [/Tajo de obsidiana/g, 'Mina de hierro'], [/de obsidiana/g, 'de hierro'], [/obsidiana/g, 'hierro'],
      [/jinetes de jaguar/g, 'jinetes'], [/jinete de jaguar/g, 'jinete'], [/sacerdotes de Tláloc/g, 'maestros de runas'], [/Sacerdote de Tláloc/g, 'Maestro de runas'], [/Rayo de Tláloc/g, 'Rayo de runas'], [/guerreros águila/g, 'berserkers'], [/Guerrero águila/g, 'Berserker'],
      [/cazadores con cerbatana/g, 'arqueros'], [/cazador con cerbatana/g, 'arquero'], [/cerbatana/g, 'arco'], [/Casa de dardos/g, 'Campo de tiro'], [/casas de dardos/g, 'campos de tiro'], [/lanzadores de dardos/g, 'lanzahachas'], [/lanzador de dardos/g, 'lanzahachas'],
      [/lanzadores/g, 'lanzahachas'], [/lanzador/g, 'lanzahachas'], [/Lanzadores/g, 'Lanzahachas'], [/guajolotes/g, 'gansos'], [/maíz silvestre/g, 'avena silvestre'], [/milpas y chinampas \(maíz\)/g, 'campos (avena)'],
      [/milpas y chinampas/g, 'campos'], [/chinampas/g, 'campos junto al agua'], [/chinampa/g, 'campo junto al agua'], [/Milpa/g, 'Campo'], [/milpas/g, 'campos'], [/milpa/g, 'campo'], [/maíz/g, 'avena'], [/Calpulli/g, 'Salón largo'],
      [/Escuela de guerreros/g, 'Casa de armas'], [/guerreros/g, 'lanceros'], [/guerrero/g, 'lancero'], [/sacerdotes/g, 'videntes'], [/sacerdote/g, 'vidente']],
    vocab: { cultivo: 'avena', silvestre: 'Avena silvestre', ave: 'gansos', bandada: 'Bandada de gansos', yacimiento: 'hierro', campoAgua: 'campos junto al agua', tropaMejorada: 'Hachero' },
    fuentes: { milpa: 'Campo', silvestre: 'Avena silvestre', yacimiento: 'Hierro de turbera' },
    edificios: {
      principal: { nombre: ['Casa de turba del jefe', 'Salón largo del clan', 'Salón del jarl', 'Gran salón del rey'] },
      casa: { nombre: ['Choza de turba', 'Casa de paja', 'Casa de troncos', 'Casa de dragones tallados'] },
      milpa: { nombre: ['Campo de mimbre', 'Campo de avena', 'Campo con muro de piedra', 'Gran campo con secadero'], etiqueta: 'Campo',
        cuenta: 'Da avena cada turno sin obrero. En la 2.ª edad, pegado al agua, se encharca y rinde más.',
        cuentaVivo: 'Solo da avena mientras un obrero lo trabaja (uno por campo): toca el obrero y después el campo, o arrástralo hasta él. Lo que cosecha lo lleva al almacén, al molino o al edificio principal. En la 2.ª edad, pegado al agua, se encharca y rinde más.' },
      corral: { nombre: ['Corral de mimbre', 'Corral de madera', 'Corral con muro de piedra', 'Corral del jarl'], cuenta: 'Cría gansos: da poca comida cada turno sin obrero y nunca se agota.',
        cuentaVivo: 'Los gansos crían solos: el corral va guardando comida hasta un tope y un obrero tiene que ir a recogerla (toca el obrero y después el corral). Se la lleva al almacén o al edificio principal.' },
      guerreros: { nombre: ['Cercado de armas', 'Casa de armas', 'Sala de guerreros', 'Gran salón de armas'] },
      puesto: { nombre: ['Cobertizo de arcos', 'Casa de arcos', 'Galería de arqueros', 'Gran galería del cuervo'], etiqueta: 'Puesto de arqueros' },
      dardos: { nombre: ['Campo de dianas', 'Campo de dianas', 'Campo de tiro techado', 'Campo de tiro del jarl'], etiqueta: 'Campo de tiro' },
      empalizada: { nombre: ['Empalizada de mimbre', 'Empalizada de estacas', 'Muro de tierra y tablas', 'Muro de piedra y tablas'] },
      puerta: { nombre: ['Portón de mimbre', 'Portón de tablas', 'Puerta con torre', 'Gran puerta del jarl'] },
      atalaya: { nombre: ['Atalaya de troncos', 'Torre de vigía', 'Torre de troncos y piedra', 'Torre del cuervo'], etiqueta: 'Torre de vigía' },
      cuadra: { nombre: ['Cercado de caballos', 'Cercado de caballos', 'Establo de madera', 'Gran establo del jarl'], etiqueta: 'Establo' },
      mina: { nombre: ['Mina', 'Horno de hierro', 'Mina de cobre', 'Mina de oro'], cuenta: 'Saca hierro (o cobre y oro más adelante) si hay un obrero pegado.' },
      maravilla: { nombre: [null, null, null, 'Gran templo de Upsala'] },
      mercado: { nombre: [null, null, 'Puestos con toldos', 'Casa de mercaderes'] },
      templo: { nombre: [null, null, 'Círculo de piedras', 'Templo de dragones'], etiqueta: 'Templo' },
      magia: { nombre: [null, null, 'Casa de las runas', 'Casa de las runas'], etiqueta: 'Casa de las runas', cuenta: 'Aquí se crean maestros de runas y se compran las mejoras de magia. Los maestros de runas hacen daño a varios enemigos juntos desde lejos.' },
      molino: { nombre: ['Molino de mano', 'Molino de mano', 'Molino de agua', 'Gran molino de agua'], etiqueta: 'Molino',
        cuenta: 'Aquí se entrega lo que cosechan los obreros de los campos (avena), y rinde más que en el almacén. No recibe caza, pesca ni la comida del corral. Ponlo junto a los campos.' },
      granero: { nombre: ['Granero de turba', 'Granero elevado', 'Granero de troncos', 'Gran granero con secadero'], etiqueta: 'Almacén' },
      lenera: { nombre: ['Cobertizo de troncos', 'Leñera de troncos', 'Taller de carpinteros', 'Astillero'], etiqueta: 'Leñera' },
      canteria: { nombre: ['Cobertizo de bloques', 'Taller de piedra', 'Taller de canteros', 'Taller de piedras rúnicas'], etiqueta: 'Cantería' },
    },
    unidades: { aldeano: 'Campesino', guerrero: 'Lancero', cazador: 'Arquero', guerrero_obs: 'Hachero', jaguar: 'Jinete', lanzador: 'Lanzahachas', aguila: 'Berserker',
      sacerdote: 'Vidente', cuachic: 'Guardia real', sacerdote_tlaloc: 'Maestro de runas', jaguar_vet: 'Jinete veterano', ninja: 'Explorador' },
    mejoras: { cestos: 'Cestos de mimbre', hachas: 'Hachas de hierro', acequias: 'Zanjas de riego', cria: 'Cría selecta', escudos: 'Escudos de tilo', filo: 'Filo de hierro', emplumados: 'Flechas emplumadas',
      lanzadardos: 'Hachas de lanzar equilibradas', muro: 'Empalizada reforzada', braseros: 'Fuegos de vigía', calzadas: 'Caminos de troncos', armadura: 'Cota de malla', hierbas: 'Hierbas de curación',
      sierra1: 'Sierra de mano', sierra2: 'Sierra de hierro', cincel1: 'Cinceles de sílex', cincel2: 'Cinceles de hierro', picos1: 'Picos de cuerno', picos2: 'Picos de hierro', cestas1: 'Cestas de mimbre', cestas2: 'Redes y nasas', surcos: 'Surcos de avena', riego: 'Canales de turbera', muelas: 'Muelas de piedra',
      trueque: 'Trueque justo', orden: 'Hermandad de guerreros', jinetes: 'Jinetes del jarl', tributo: 'Tributo', ofrenda: 'Ofrenda a los dioses', granmuralla: 'Gran muralla', flechas: 'Flechas de fuego', guardia: 'Guardia del jarl', baluarte: 'Empalizada del salón', brasas: 'Fuego del hogar', guarnicion: 'Casa de refugio' },
  },
  // Figuras (arte-comic/nordicos/figuras/nordicos-<nombre>-<rango>.png): [nombre, rango]. El campesino alterna hombre y mujer según el número de la unidad. Sin tiras de animación: figura fija con el saltito de siempre.
  figuras: { aldeano: ['nordicos-campesino', 'nordicos-campesina'], guerrero: ['nordicos-lancero', 1], cazador: ['nordicos-arquero', 1], guerrero_obs: ['nordicos-hachero', 1], jaguar: ['nordicos-jinete', 1],
    lanzador: ['nordicos-lanzahachas', 1], aguila: ['nordicos-berserker', 1], sacerdote: ['nordicos-vidente', 1], cuachic: ['nordicos-guardia', 2], sacerdote_tlaloc: ['nordicos-runas', 1], jaguar_vet: ['nordicos-jinete', 2] },
  unidadesPropias: [], // sin unidad especial por ahora
};
// Cultos (paso 1): Roma, cuarta civilización jugable. Mismo juego y mismos números con otro «traje» (modelo: nórdicos). Las figuras son las de los romanos del juego de batalla (assets/figuras) y los dibujos de la ciudad son los de arte-comic/roma/ (tools/preparar-arte-roma.py);
// edificios son, de momento, los de los mexicas (sin contrastar el aspecto: faltan los dibujos romanos de la ciudad; los 21 originales de verify/2026-12-13/roma/ siguen sin recortar). Los nombres vienen del diseño (docs/DISENO-CULTOS.md, apartado 5).
CIVILIZACIONES.roma = {
  nombre: 'Roma', gentilicio: 'romana', cultivo: 'trigo', dibujos: { carpeta: 'arte-comic/roma/', iconos: 'arte-comic/', papel: { milpa: 'campo', empalizada: 'defensa', puesto: 'arqueros', dardos: 'tiro', cuadra: 'establo' } },
  campo: { clave: 'milpa', nombre: ['Campo de trigo', 'Campo con surcos', 'Campo con acequia', 'Gran hacienda'] },
  molino: { nombre: ['Molino de mano', 'Molino de mano', 'Molino de agua', 'Gran molino'], etiqueta: 'Molino' },
  nombres: {
    edades: ['Edad de la Aldea', 'Edad de la República', 'Edad de las Legiones', 'Edad del Imperio'],
    recursos: { mineral: 'hierro' },
    armas: { cazador: 'Jabalina', lanzador: 'Honda', guerrero_obs: 'Gladio', aguila: 'Gladio ligero', cuachic: 'Espada de centurión', sacerdote_tlaloc: 'Rayo del augur', ninja: 'Daga' },
    reemplazos: [[/Edad de la Obsidiana/g, 'Edad de la República'], [/Edad de los Señoríos/g, 'Edad de las Legiones'], [/guerreros de obsidiana/g, 'legionarios'], [/guerrero de obsidiana/g, 'legionario'], [/Tajo de obsidiana/g, 'Mina de hierro'], [/de obsidiana/g, 'de hierro'], [/obsidiana/g, 'hierro'],
      [/jinetes de jaguar/g, 'jinetes'], [/jinete de jaguar/g, 'jinete'], [/sacerdotes de Tláloc/g, 'augures'], [/Sacerdote de Tláloc/g, 'Augur'], [/Rayo de Tláloc/g, 'Rayo del augur'], [/guerreros águila/g, 'exploradores legionarios'], [/Guerrero águila/g, 'Explorador legionario'],
      [/cazadores con cerbatana/g, 'vélites'], [/cazador con cerbatana/g, 'vélite'], [/cerbatana/g, 'jabalina'], [/Casa de dardos/g, 'Campo de honderos'], [/casas de dardos/g, 'campos de honderos'], [/lanzadores de dardos/g, 'honderos'], [/lanzador de dardos/g, 'hondero'],
      [/lanzadores/g, 'honderos'], [/lanzador/g, 'hondero'], [/Lanzadores/g, 'Honderos'], [/guajolotes/g, 'gallinas'], [/maíz silvestre/g, 'trigo silvestre'], [/milpas y chinampas \(maíz\)/g, 'campos (trigo)'],
      [/milpas y chinampas/g, 'campos'], [/chinampas/g, 'campos junto al agua'], [/chinampa/g, 'campo junto al agua'], [/Milpa/g, 'Campo'], [/milpas/g, 'campos'], [/milpa/g, 'campo'], [/maíz/g, 'trigo'], [/Calpulli/g, 'Cabaña del pastor'],
      [/Escuela de guerreros/g, 'Campamento'], [/guerreros/g, 'hastatos'], [/guerrero/g, 'hastato'], [/sacerdotes/g, 'médicos'], [/sacerdote/g, 'médico']],
    vocab: { cultivo: 'trigo', silvestre: 'Trigo silvestre', ave: 'gallinas', bandada: 'Bandada de gallinas', yacimiento: 'hierro', campoAgua: 'campos junto al agua', tropaMejorada: 'Legionario' },
    fuentes: { milpa: 'Campo', silvestre: 'Trigo silvestre', yacimiento: 'Hierro' },
    edificios: {
      principal: { nombre: ['Cabaña del pastor', 'Casa del colono', 'Villa del señor', 'Foro del Imperio'] },
      casa: { nombre: ['Choza de paja', 'Casa de adobe', 'Domus', 'Insula'] },
      milpa: { nombre: ['Campo de trigo', 'Campo con surcos', 'Campo con acequia', 'Gran hacienda'], etiqueta: 'Campo' },
      corral: { nombre: ['Corral de varas', 'Corral de adobe', 'Corral con establo', 'Corral del senador'] },
      guerreros: { nombre: ['Cercado de levas', 'Campamento', 'Castra', 'Gran cuartel de legión'] },
      puesto: { nombre: ['Cobertizo de jabalinas', 'Puesto de vélites', 'Galería de vélites', 'Gran galería'], etiqueta: 'Puesto de vélites' },
      dardos: { nombre: ['Campo de honderos', 'Campo de honderos', 'Campo de honderos techado', 'Gran campo de honderos'], etiqueta: 'Campo de honderos' },
      empalizada: { nombre: ['Empalizada de estacas', 'Muro de adobe y madera', 'Muro de piedra', 'Muralla de legión'] },
      puerta: { nombre: ['Portón de estacas', 'Puerta de madera', 'Puerta de piedra', 'Gran puerta de arco'] },
      atalaya: { nombre: ['Torre de vigía de madera', 'Torre de troncos', 'Torre de piedra', 'Torre de esquina'], etiqueta: 'Torre de vigía' },
      cuadra: { nombre: ['Cercado de caballos', 'Cercado de caballos', 'Establo de madera', 'Gran establo del Imperio'], etiqueta: 'Establo' },
      mina: { nombre: ['Mina', 'Mina de hierro', 'Mina de cobre', 'Mina de oro'] },
      maravilla: { nombre: [null, null, null, 'Panteón'] },
      mercado: { nombre: [null, null, 'Mercado', 'Foro de comercio'] },
      templo: { nombre: [null, null, 'Santuario', 'Templo de columnas'], etiqueta: 'Santuario' },
      magia: { nombre: [null, null, 'Casa de augures', 'Casa de augures'], etiqueta: 'Casa de augures', cuenta: 'Aquí se crean augures y se compran las mejoras de magia. Los augures hacen daño a varios enemigos juntos desde lejos.' },
      molino: { nombre: ['Molino de mano', 'Molino de mano', 'Molino de agua', 'Gran molino'], etiqueta: 'Molino' },
      granero: { nombre: ['Silo de barro', 'Granero de adobe', 'Horreum', 'Gran horreum'], etiqueta: 'Almacén' },
      lenera: { nombre: ['Cobertizo de troncos', 'Leñera', 'Taller de carpinteros', 'Aserradero del Imperio'], etiqueta: 'Leñera' },
      canteria: { nombre: ['Cobertizo de bloques', 'Taller de piedra', 'Taller de canteros', 'Gran cantería'], etiqueta: 'Cantería' },
    },
    unidades: { aldeano: 'Colono', guerrero: 'Hastato', cazador: 'Vélite', guerrero_obs: 'Legionario', jaguar: 'Jinete', lanzador: 'Hondero', aguila: 'Explorador legionario',
      sacerdote: 'Médico de legión', cuachic: 'Centurión', sacerdote_tlaloc: 'Augur', jaguar_vet: 'Jinete veterano', ninja: 'Explorador' },
    mejoras: { filo: 'Filo de hierro', sierra2: 'Sierra de hierro', escudos: 'Escudos de tablas', lanzadardos: 'Hondas largas', emplumados: 'Jabalinas afiladas', ofrenda: 'Rito del augur', orden: 'Orden de las legiones', jinetes: 'Jinetes del senado', hachas: 'Hachas de hierro' },
  },
  // Figuras: las de los romanos del juego de batalla (assets/figuras); el colono y la colona, propios (arte-comic/roma/figuras/, tools/preparar-figuras-roma.mjs; alternan según el número de la unidad).
  figuras: { aldeano: ['roma-campesino', 'roma-campesina'], guerrero: ['legionario', 1], cazador: ['arquero', 1], guerrero_obs: ['legionario', 2], jaguar: ['jinete', 1], lanzador: ['lanzador', 1], aguila: ['zapador', 1], sacerdote: ['augur', 1], cuachic: ['centurion', 1], sacerdote_tlaloc: ['augur', 2], jaguar_vet: ['jinete', 2] },
  unidadesPropias: [],
};
export const CIVS = Object.keys(CIVILIZACIONES);
// Palabras sueltas que salen en las frases de la pantalla y de la guía y que cambian de una civilización a otra (`vestir` las pone según la civilización del jugador). Empieza con las mexicas.
export const VOCAB = { cultivo: 'maíz', silvestre: 'Maíz silvestre', ave: 'guajolotes', bandada: 'Bandada de guajolotes', yacimiento: 'obsidiana', campoAgua: 'chinampas', tropaMejorada: 'Guerrero de obsidiana' }; // ['mexica', 'japon']
export const MILPA = { porEdad: [18, 22, 26, 31], extraChinampa: 5 }; // fase 16: más por turno (antes 10, 13, 16, 20): ahora hace falta un obrero y sus viajes
// Corral: comida fija por turno sin obrero, poca y sin agotarse, según la edad. Máximo de corrales por ciudad (para que no sustituya a todo lo demás).
export const CORRAL = { porEdad: [4, 5, 6, 7], maxPorCiudad: 3 };
// Cuánto contiene cada fuente antes de agotarse (la pesca no se agota: se guarda como «inagotable»).
export const CANTIDAD_NODO = { bosque: 60, silvestre: 60, cantera: 100, venado: 80, guajolote: 55, pesca: 9999, yacimiento: 300, cobre: 700, oro: 1500, ...Object.fromEntries(FUENTES_CULTO.map((f) => [f, YACIMIENTOS_CULTO[f].cantidad])) }; // los yacimientos de los cultos: ver yacimientos-culto.js
export const INAGOTABLE = 9999;
// Fase 15: las fuentes que son yacimientos de mineral (hace falta una mina terminada encima). El cobre solo se explota desde la edad indicada.
export const FUENTES_YACIMIENTO = ['yacimiento', 'cobre', 'oro', ...FUENTES_CULTO_CON_MINA]; // las de los cultos que piden mina (carbón, cenote…) también; el copal y las hierbas se recogen sin edificio
export const EDAD_MINA_COBRE = 3;
export const EDAD_MINA_FUENTE = { yacimiento: 1, cobre: 3, oro: 4 }; // desde qué edad se puede levantar una mina sobre cada tipo de yacimiento

// Esconderse en el bosque: una unidad dentro de un bosque no la ve el rival desde más de `vision` casillas.
// Quien ocupa una atalaya ve algo más lejos (se suma a `vision` y a su alcance de tiro, ver BONO_ATALAYA).
// Las reservas agotadas renacen: sin turno límite, si no la madera, la piedra o la caza se acabarían y la partida quedaría bloqueada.
// A los `turnos` de agotarse vuelve la `fraccion` de su cantidad inicial (el bosque vuelve a ser bosque, la roca a ser roca).
export const REBROTE = { fraccion: 0.5, turnos: { bosque: 25, cantera: 35, silvestre: 20, venado: 40, guajolote: 40, yacimiento: 45, cobre: 60, oro: 90 }, terreno: { bosque: 'B', cantera: 'R' } };
// Niebla de guerra: a cuántas casillas ve cada cosa tuya. Lo que cae fuera de esto no se ve; lo ya visto queda dibujado atenuado (explorado).
// Distancia mínima entre las dos ciudades: turnos de marcha de un soldado normal por el camino real (no en línea recta). Lo comprueba una prueba con muchas semillas.
export const DISTANCIA_MIN_TURNOS = 5;
// Fase 15: muro seguido (orden `muro`): como mucho tantos tramos de una vez y cuántos obreros lo levantan a la vez (los tramos se reparten entre ellos).
// Fase 15 (4.ª edad): turnos que tiene que aguantar en pie la Maravilla terminada (contados en turnos de su dueño) para ganar.
export const MARAVILLA = { turnos: 8 };
// Fase 16: los grupos (selección por doble y triple toque, orden de grupo con casillas repartidas).
// Fase 16: la torre sobre un tramo propio terminado ya tiene cimiento: cuesta y tarda el 60 %. Y el muro (y la puerta) no mejoran solos al subir de edad: se encarga la mejora
// nivel a nivel (hasta el de la edad actual). `coste[n]` y `turnos[n]` son lo que cuesta/tarda llegar AL nivel n desde el anterior.
export const TORRE_SOBRE_MURO = { coste: 0.6, trabajo: 0.6 };
// Lo que cuesta levantar un tramo nuevo, por edad (1.ª madera, luego con piedra). Mejorar un tramo existente cuesta el 65 % de la diferencia con el tramo del nivel siguiente:
// menos que levantarlo de cero, pero siempre hay que pagarlo (no sube solo al cambiar de edad).
export const MURO_PIEZA = [{ madera: 12 }, { madera: 12, piedra: 8 }, { madera: 14, piedra: 16 }, { madera: 16, piedra: 24 }];
export const MURO_MEJORA_PARTE = 0.65;
const costeSubidaMuro = (n) => Object.fromEntries(['madera', 'piedra'].map((r) => [r, Math.round(((MURO_PIEZA[n - 1][r] ?? 0) - (MURO_PIEZA[n - 2][r] ?? 0)) * MURO_MEJORA_PARTE)]).filter(([, v]) => v > 0));
export const MURO_MEJORA = { coste: [null, null, costeSubidaMuro(2), costeSubidaMuro(3), costeSubidaMuro(4)], turnos: [0, 0, 1, 1.5, 2] };
export const GRUPOS = { maxUnidades: 40, radioReparto: 7, esperaPulsos: 6 }; // esperaPulsos (v 13-30): cuántos pulsos espera hueco un soldado rodeado por los de su grupo antes de rendirse
export const MURO = { maxTramos: 40, obrerosMax: 2 };
export const VISION = { unidad: 4, edificio: 3, atalaya: 7 };
// Fase 28: sigilo de las unidades con `sigilo: true` (el ninja de Japón). Oculto para un bando mientras ese bando no tenga una unidad o un edificio a `radio` casillas o menos (en línea de casillas, como las demás distancias).
// Si ataca, queda a la vista `pulsosDescubierto` pulsos aunque se aleje. Todo lo que decide objetivos y vista pasa por `esVisiblePara` (estado.js), que consulta `ninjaVisiblePara`.
export const SIGILO = { radio: 2, pulsosDescubierto: 8 };
export const BOSQUE = { vision: 1, atalayaExtra: 1 };

// ---------------------------------------------------------------
// Edades (solo dos en la prueba)
// ---------------------------------------------------------------
// El juego completo tendrá cuatro edades por civilización; esta prueba deja jugar las tres primeras (EDADES_JUGABLES). La cuarta está declarada
// para que el catálogo de dibujos y los nombres ya tengan sitio, pero no tiene reglas: se avanza solo hasta la última jugable.
export const EDADES = ['Edad de Piedra', 'Edad de la Obsidiana', 'Edad de los Señoríos', 'Edad del Imperio'];
export const EDADES_JUGABLES = 4;
// Lo que cuesta subir de edad, paso a paso (el elemento 0 es de la 1.ª a la 2.ª edad; el 1, de la 2.ª a la 3.ª; el 2, de la 3.ª a la 4.ª, que sigue cerrada).
// `requisitos`: edificios terminados que hacen falta. Mientras avanza, el edificio principal no recluta. Para abrir la 4.ª edad basta subir EDADES_JUGABLES a 4.
export const AVANCES_EDAD = [
  { coste: { comida: 110, piedra: 30 }, turnos: 3, requisitos: ['casa', 'guerreros'] },
  { coste: { comida: 250, madera: 150, piedra: 150, mineral: 40 }, turnos: 4, requisitos: ['atalaya', 'mina'] },
  { coste: { comida: 400, piedra: 300, mineral: 150 }, turnos: 5, requisitos: ['mercado', 'templo'] },
];
export const AVANCE_EDAD = AVANCES_EDAD[0];   // el primer paso (como siempre); para el paso de cada edad, `avanceDe(edad)` en estado.js

// ---------------------------------------------------------------
// Edificios. coste: lo que se paga al empezar. trabajo: turnos de aldeano que hacen falta (cada aldeano pegado a la obra aporta 1).
// pv y def van por edad (la 1.ª y la 2.ª). nombre: por edad; etiqueta: lo que dice el botón de construir. Todos ocupan una casilla.
// ---------------------------------------------------------------
export const EDIFICIOS = {
  principal:  { nombre: ['Calpulli', 'Teocalli', 'Templo del señorío', 'Templo Mayor'], etiqueta: 'Edificio principal', coste: {}, trabajo: 0, edad: 1, pv: [30, 48, 70, 91], def: [2, 3, 4, 5],
    cuenta: 'Solo crea obreros. Guarda los recursos y es donde se avanza de edad. Si cae, pierdes.' },
  casa:       { nombre: ['Choza de carrizo', 'Casa de adobe', 'Casa de piedra', 'Casa noble'], etiqueta: 'Casa', coste: { madera: 30 }, trabajo: 2, edad: 1, pv: [20, 30, 42, 55], def: [1, 2, 3, 4], poblacion: 2,
    cuenta: 'Sube la población máxima (2 en la 1.ª edad, 3 en la 2.ª…).' },
  milpa:      { nombre: ['Milpa', 'Milpa con surcos', 'Chinampa', 'Chinampas'], etiqueta: 'Milpa', coste: { madera: 40 }, trabajo: 2, edad: 1, pv: [16, 24, 32, 42], def: [1, 1, 2, 3],
    cuenta: 'Da comida cada turno sin obrero. En la 2.ª edad, pegada al agua, se vuelve chinampa y rinde más.', cuentaVivo: 'Solo da comida mientras un obrero la trabaja (uno por campo): toca el obrero y después el campo, o arrástralo hasta él. Lo que cosecha lo lleva al granero, a la casa de molienda o al edificio principal. En la 2.ª edad, pegada al agua, se vuelve chinampa y rinde más.' },
  corral:     { nombre: ['Corral de varas', 'Corral de adobe', 'Corral grande', 'Corral real'], etiqueta: 'Corral', coste: { madera: 30 }, trabajo: 2, edad: 1, pv: [18, 28, 38, 49], def: [1, 1, 2, 3],
    cuenta: 'Cría guajolotes: da poca comida cada turno sin obrero y nunca se agota.', cuentaVivo: 'Los guajolotes crían solos: el corral va guardando comida hasta un tope y un obrero tiene que ir a recogerla (toca el obrero y después el corral). Se la lleva al granero o al edificio principal.' },
  guerreros:  { nombre: ['Casa de guerreros', 'Escuela de guerreros', 'Casa de guerreros de piedra', 'Casa de las Águilas'], etiqueta: 'Casa de guerreros', coste: { madera: 50, piedra: 10 }, trabajo: 3, edad: 1, pv: [40, 60, 80, 104], def: [2, 3, 4, 5],
    cuenta: 'Aquí se crean guerreros: pagas el coste completo, esperan en la cola del edificio y salen junto a él (o van a su punto de reunión). Desde la 2.ª edad ofrece también el guerrero de obsidiana, y un guerrero puede ascender más barato. Avanzar de edad añade opciones, nunca quita.' },
  puesto:     { nombre: ['Puesto de caza', 'Puesto de caza de adobe', 'Puesto de caza de piedra', 'Gran puesto de caza'], etiqueta: 'Puesto de caza', coste: { madera: 40 }, trabajo: 2, edad: 1, pv: [24, 36, 48, 62], def: [1, 2, 3, 4],
    cuenta: 'Aquí se crean cazadores con cerbatana (disparan y cazan a pleno rendimiento).' },
  dardos:     { nombre: ['Casa de dardos', 'Casa de dardos', 'Casa de dardos de piedra', 'Gran casa de dardos'], etiqueta: 'Casa de dardos', coste: { madera: 40, piedra: 20 }, trabajo: 3, edad: 2, pv: [30, 44, 58, 75], def: [1, 2, 3, 4],
    cuenta: 'Solo desde la Edad de la Obsidiana. Aquí se crean lanzadores de dardos, y un cazador puede ascender a lanzador más barato.' },
  empalizada: { nombre: ['Empalizada de estacas', 'Muro de adobe y piedra', 'Muralla de piedra', 'Muralla estucada'], etiqueta: 'Empalizada', coste: { madera: 12 }, costePorEdad: MURO_PIEZA, trabajo: 1, edad: 1, pv: [25, 38, 60, 78], def: [3, 4, 6, 8], bloquea: true,
    cuenta: 'Cierra el paso a todos, también a los tuyos: para salir hace falta una Puerta. Hay que derribarla para pasar.' },
  // Fase 16: la Puerta va en una casilla libre o sobre un tramo tuyo de empalizada terminado (lo sustituye). Tus unidades la cruzan; las enemigas, no: tienen que derribarla.
  puerta:     { nombre: ['Portón de estacas', 'Puerta de adobe y madera', 'Puerta de piedra labrada', 'Gran puerta estucada'], etiqueta: 'Puerta', coste: { madera: 20 }, costePorEdad: [{ madera: 20 }, { madera: 20, piedra: 10 }, { madera: 25, piedra: 20 }, { madera: 30, piedra: 30 }], trabajo: 2, edad: 1, pv: [22, 34, 54, 70], def: [2, 3, 5, 7], bloquea: true,
    cuenta: 'Se pone en un hueco de tu muralla (o sobre un tramo). Tus unidades pasan por ella; las enemigas tienen que derribarla.' },
  // Fase 14: en tiempo real la torre se puede construir desde la 1.ª edad (`edadVivo`): de madera, más barata y más floja (ver ATALAYA_POR_EDAD). `costePorEdad` y
  // `trabajoPorEdad` mandan sobre `coste` y `trabajo` (que son los de la 2.ª edad, los de siempre). En el modo por turnos sigue siendo solo de la 2.ª edad.
  atalaya:    { nombre: ['Torre de vigía', 'Atalaya de piedra', 'Torre de piedra labrada', 'Torre alta'], etiqueta: 'Atalaya', coste: { madera: 30, piedra: 40 }, trabajo: 5, edad: 2, edadVivo: 1, pv: [45, 60, 85, 110], def: [4, 5, 6, 8],
    costePorEdad: [{ madera: 45 }, { madera: 30, piedra: 40 }, { madera: 40, piedra: 60 }], trabajoPorEdad: [3, 5, 6],
    cuenta: 'Dispara sola cada turno al enemigo que tenga a tiro. Quien la ocupa dispara más lejos, se defiende mejor y descubre a quien se esconde en el bosque. En la 1.ª edad es una torre de madera: dispara más cerca y más flojo; en la 3.ª, de piedra labrada, llega más lejos y aguanta más.' },
  cuadra:     { nombre: ['Corral de fieras', 'Corral de fieras', 'Corral de fieras de piedra', 'Gran corral de fieras'], etiqueta: 'Corral de fieras', coste: { madera: 60, piedra: 30 }, trabajo: 4, edad: 2, pv: [34, 50, 66, 86], def: [2, 3, 4, 5],
    cuenta: 'Solo desde la Edad de la Obsidiana. Aquí se crean jinetes de jaguar: rápidos y fuertes contra tiradores. No piden obsidiana, pero sí mucha comida. (Nombre provisional: «cuadra».)' },
  mina:       { nombre: ['Mina', 'Tajo de obsidiana', 'Mina de cobre', 'Mina de oro'], etiqueta: 'Mina', coste: { madera: 40, piedra: 20 }, trabajo: 3, edad: 2, pv: [30, 40, 56, 73], def: [2, 3, 4, 5],
    cuenta: 'Se construye sobre un yacimiento. Un obrero pegado a ella saca obsidiana cada turno; desde la Edad de los Señoríos también sobre los yacimientos de cobre, mucho más ricos.' },
  // Fase 15 (4.ª edad): la Maravilla (solo una por ciudad). Si se termina y aguanta en pie `MARAVILLA.turnos` turnos de su dueño, gana quien la tiene (`motivoFin: 'maravilla'`).
  maravilla:  { nombre: [null, null, null, 'Juego de pelota monumental'], etiqueta: 'Maravilla', coste: { comida: 300, madera: 400, piedra: 400, mineral: 250 }, trabajo: 24, edad: 4, pv: [null, null, null, 220], def: [null, null, null, 4],
    cuenta: 'Muy cara. Si la terminas y aguanta en pie 8 turnos (unos 4 minutos), ganas la partida. Tu rival la verá y irá a derribarla.' },
  // Fase 15 (3.ª edad): el mercado cambia un recurso por otro (ver MERCADO) y el templo menor entrena sacerdotes y cura despacio a lo que tenga pegado (ver CURA).
  mercado:    { nombre: [null, null, 'Mercado', 'Gran mercado'], etiqueta: 'Mercado', coste: { madera: 80, piedra: 60 }, trabajo: 4, edad: 3, pv: [null, null, 50, 65], def: [null, null, 3, 4],
    cuenta: 'Cambia un recurso por otro: se entregan 20 y se reciben menos de otro. Sirve cuando se acaba la piedra o la caza.' },
  templo:     { nombre: [null, null, 'Templo menor', 'Templo del viento'], etiqueta: 'Templo menor', coste: { madera: 60, piedra: 80 }, trabajo: 4, edad: 3, pv: [null, null, 55, 70], def: [null, null, 3, 4],
    cuenta: 'Aquí se crean sacerdotes. Cura despacio a tus unidades pegadas a él. Para curar: descansar dentro de la ciudad (solos y despacio, el doble pegados al edificio principal o a este) o llevar un sanador a la tropa.' },
  // v 13-25: el edificio de la magia (3.ª edad): aquí se entrena la unidad mágica (la de Tláloc o su equivalente) ya desde la 3.ª edad y se compran las mejoras de magia (`tambienEn`). Coste y vida como el templo menor.
  magia:      { nombre: [null, null, 'Casa de hechiceros', 'Casa de hechiceros'], etiqueta: 'Casa de hechiceros', coste: { madera: 60, piedra: 80 }, trabajo: 4, edad: 3, pv: [null, null, 55, 70], def: [null, null, 3, 4],
    cuenta: 'Aquí se crean hechiceros y se compran las mejoras de magia. Los hechiceros hacen daño a varios enemigos juntos desde lejos.' },
  // Fase 14: edificios de entrega (solo en tiempo real: ahí los obreros llevan lo que recogen). Se construyen desde la 1.ª edad y, como la mina, se pueden plantar
  // lejos (en terreno explorado) porque su gracia es ponerlos junto al recurso. Qué acepta cada uno: ver ENTREGA.
  // Fase 16: la Casa de molienda (clave genérica `molino`; el nombre y el cultivo salen de CIVILIZACIONES, hoy solo la mexica). Desde la 2.ª edad, solo tiempo real.
  molino:     { nombre: CIVILIZACIONES.mexica.molino.nombre, etiqueta: CIVILIZACIONES.mexica.molino.etiqueta, coste: { madera: 40, piedra: 20 }, trabajo: 3, edad: 2, pv: [30, 40, 56, 72], def: [1, 2, 3, 4], soloVivo: true,
    cuenta: `Aquí se entrega lo que cosechan los obreros de milpas y chinampas (${CIVILIZACIONES.mexica.cultivo}), y rinde más que en el granero. No recibe caza, pesca ni la comida del corral. Ponla junto a los campos.` },
  granero:    { nombre: ['Cuezcomate', 'Granero de adobe', 'Granero de piedra', 'Granero real'], etiqueta: 'Granero', coste: { madera: 35 }, trabajo: 2, edad: 1, pv: [20, 30, 40, 52], def: [1, 2, 3, 4], soloVivo: true,
    cuenta: 'Aquí entregan los obreros la comida (caza, recolección y pesca). Ponlo cerca de la caza o del maíz silvestre.' },
  lenera:     { nombre: ['Leñera', 'Leñera de adobe', 'Taller de carpinteros', 'Gran taller de madera'], etiqueta: 'Leñera', coste: { madera: 35 }, trabajo: 2, edad: 1, pv: [20, 30, 40, 52], def: [1, 2, 3, 4], soloVivo: true,
    cuenta: 'Aquí entregan los obreros la madera. Ponla cerca del bosque.' },
  canteria:   { nombre: ['Cantería', 'Taller de losas', 'Taller de canteros', 'Gran taller de escultura'], etiqueta: 'Cantería', coste: { madera: 40 }, trabajo: 2, edad: 1, pv: [20, 30, 40, 52], def: [1, 2, 3, 4], soloVivo: true,
    cuenta: 'Aquí entregan los obreros la piedra. Ponla cerca de la cantera.' },
};
// Edificios del juego completo que aquí quedan CERRADOS («próximamente», sin reglas ni coste): solo tienen nombre por edad y sitio en el catálogo de dibujos.
// desde: primera edad en que existirán.
export const EDIFICIOS_CERRADOS = {
  almacen:    { etiqueta: 'Almacén', desde: 1, nombre: ['Cobertizo de cestos', 'Almacén de adobe', 'Petlacalli', 'Almacén real'], cuenta: 'Los recursos cercanos rinden más.' },
};
export const ORDEN_CONSTRUIBLES = ['casa', 'milpa', 'corral', 'granero', 'lenera', 'canteria', 'guerreros', 'puesto', 'empalizada', 'atalaya', 'dardos', 'cuadra', 'mina', 'mercado', 'templo', 'magia', 'maravilla', 'puerta', 'molino', 'principal'];
// Fase 14 (solo tiempo real): qué recursos acepta cada edificio de entrega. El principal acepta todo; la mina, el mineral del yacimiento que tiene debajo.
export const ENTREGA = { principal: ['comida', 'madera', 'piedra', 'mineral'], granero: ['comida'], lenera: ['madera'], canteria: ['piedra'], mina: ['mineral'], molino: ['comida'] };
export const ENTREGA_FAVOR = ['principal', 'mina']; // el recurso del culto (`favor`, de sus yacimientos) se entrega aquí; aparte de ENTREGA para no cambiar la tabla de los recursos de siempre
// Fase 16: hay edificios que solo reciben lo que sale de cierta fuente (la casa de molienda, solo la cosecha de los campos) y que pagan más por ella (`bonoPorEdad`, por edad).
export const ENTREGA_SOLO_FUENTE = { molino: 'milpa' };
export const MOLINO = { bonoPorEdad: [0, 0.25, 0.3, 0.35] };
// Fase 16: campos y corrales con trabajo (tiempo real). Un obrero por campo. El corral guarda comida hasta `topeTurnos` turnos de cría y el obrero la recoge cuando hay `recogerDesde`.
export const CAMPO = { obreros: 1 };
export const CORRAL_TRABAJO = { topeTurnos: 6, recogerDesde: 8, recogida: 14 };
// Quien ocupa una atalaya gana esto. «coste» es lo que cuesta entrar en ella.
export const BONO_ATALAYA = { alcance: 2, defensa: 2, coste: 2 };
// Disparo automático de cada atalaya terminada: al empezar el turno de su dueño, al enemigo visible más débil que tenga a tiro.
export const ATALAYA_DISPARO = { alcance: 3, dano: 4 };
// Fase 14: en tiempo real el disparo depende de la edad de su dueño (la 1.ª es la torre de vigía de madera: no para sola ni a dos guerreros; la 2.ª es la de siempre).
// `tiros`: a cuántos enemigos dispara a la vez (si falta, a uno; la de la 4.ª edad, a dos).
// v 13-23: el edificio principal dispara solo, como las atalayas pero más flojo, una vez comprada la mejora Guardia: alcance `alcance` (+1 de Guardia) y daño de la fila de la edad anterior
// de ATALAYA_POR_EDAD (la 1.ª repite la suya; +1 de Guardia). Baluarte suma +25 % de vida y un segundo disparo. Sin Guardia no dispara (así no cambian las partidas de antes).
export const DEFENSA_PRINCIPAL = { alcance: 3 };
// v 13-25: más defensa del principal. Brasas: cada `cadaPulsos` pulsos daña `dano` a todos los enemigos pegados al edificio (a `radio` casillas o menos). Guarnición: hasta `max` obreros se refugian
// dentro (ni trabajan ni reciben daño) y cada uno suma un disparo flojo de `dano` aunque no haya Guardia; si derriban el edificio salen con `DANO_AL_CAER_ATALAYA` de daño.
export const BRASAS = { cadaPulsos: 4, dano: 3, radio: 2 };
export const GUARNICION = { max: 6, dano: 1 };
export const ATALAYA_POR_EDAD = [{ alcance: 2, dano: 2 }, ATALAYA_DISPARO, { alcance: 4, dano: 5 }, { alcance: 5, dano: 6, tiros: 2 }];
export const DANO_AL_CAER_ATALAYA = 3;     // quien estaba dentro de una atalaya derribada recibe esto
export const AUMENTO_MAZA_A_OBRAS = 2;     // la maza hace el doble de daño a los edificios

// ---------------------------------------------------------------
// Unidades (iguales para los dos bandos). Solo el obrero sale del edificio principal; el resto se ENTRENA: un obrero entra en el edificio `en`, paga `coste`
// y tras `turnos` turnos sale convertido (mientras tanto no trabaja). Para sumar oficios y edificios de entrenamiento basta añadir unidades con su `en`.
// recoge: qué fuentes trabaja y a qué fracción (los guerreros cazan a la mitad).
// reglas: el tipo del combate de batalla que se usa solo para sus búsquedas internas. figura: dibujo de assets/figuras/ o null (aldeano, dibujado en código).
// ---------------------------------------------------------------
const TODAS = { bosque: 1, silvestre: 1, cantera: 1, venado: 1, guajolote: 1, pesca: 1, yacimiento: 1, cobre: 1, oro: 1, ...Object.fromEntries(FUENTES_CULTO.map((f) => [f, 1])) };
export const UNIDADES = {
  aldeano: {
    nombre: 'Obrero', edad: 1, en: 'principal', coste: { comida: 35 }, turnos: 1, esAldeano: true, reglas: 'zapador', recoge: TODAS,
    arma: { categoria: 'ninguna', nombre: 'Herramientas', facultad: null },
    stats: { pv: 10, fue: 2, def: 1, res: 1, vel: 3, mov: 4, alcance: 1 }, figura: null,
  },
  guerrero: {
    papel: { rol: 'Aguanta y protege', fuerte: 'tiradores y obreros', debil: 'guerreros de obsidiana (dos juntos igualan a uno)' },
    nombre: 'Guerrero', edad: 1, reglas: 'triario', recoge: { venado: 0.5, guajolote: 0.5 },
    arma: { categoria: 'hacha', nombre: 'Maza de madera', facultad: null }, mejoraA: 'guerrero_obs',
    stats: { pv: 20, fue: 5, def: 3, res: 1, vel: 5, mov: 4, alcance: 1 }, figura: ['guerrero', 1],
  },
  cazador: {
    papel: { rol: 'Hace daño a distancia', fuerte: 'obreros y quien se acerca despacio', debil: 'cualquier guerrero que lo alcance (cae rápido)' },
    nombre: 'Cazador', edad: 1, reglas: 'triario', recoge: { venado: 1, guajolote: 1, pesca: 1 },
    arma: { categoria: 'distancia', nombre: 'Cerbatana', facultad: null }, mejoraA: 'lanzador',
    stats: { pv: 8, fue: 8, def: 0, res: 1, vel: 5, mov: 4, alcance: 3, alcanceMin: 2 }, figura: ['lanzador', 1],
  },
  guerrero_obs: {
    papel: { rol: 'Aguanta y protege, mejor que el guerrero', fuerte: 'guerreros, cazadores y lanzadores', debil: 'dos guerreros juntos y los tiros desde una atalaya' },
    nombre: 'Guerrero de obsidiana', edad: 2, reglas: 'triario', recoge: { venado: 0.5, guajolote: 0.5 },
    arma: { categoria: 'hacha', nombre: 'Macuahuitl', facultad: 'filo_obsidiana' }, // maza con filos de obsidiana: no entra en el triángulo (así no aplasta a la maza de madera)
    stats: { pv: 18, fue: 6, def: 3, res: 1, vel: 5, mov: 4, alcance: 1 }, figura: ['guerrero', 2],
  },
  jaguar: { // fase 13: el «Jinete de jaguar» del juego de batalla (figura assets/figuras/jaguar-1.png y -2.png), con cifras propias de la ciudad (ver tools/equilibrio-unidades.mjs)
    papel: { rol: 'Rápido: da caza', fuerte: 'cazadores, lanzadores y obreros (los alcanza enseguida)', debil: 'guerreros de obsidiana juntos, atalayas y casas de dardos' },
    nombre: 'Jinete de jaguar', edad: 2, reglas: 'jaguar', recoge: {}, montada: true,
    arma: { categoria: 'hacha', nombre: 'Maza de guerra montada', facultad: null },
    stats: { pv: 22, fue: 8, def: 2, res: 1, vel: 6, mov: 6, alcance: 1 }, figura: ['jaguar', 1],
  },
  lanzador: {
    papel: { rol: 'Hace mucho daño a distancia', fuerte: 'guerreros que se acercan y cazadores', debil: 'guerreros de obsidiana: si lo alcanzan, cae' },
    nombre: 'Lanzador', edad: 2, reglas: 'triario', recoge: { venado: 1, guajolote: 1, pesca: 1 },
    arma: { categoria: 'distancia', nombre: 'Átlatl (lanzadardos)', facultad: null },
    stats: { pv: 15, fue: 11, def: 1, res: 1, vel: 5, mov: 4, alcance: 4, alcanceMin: 2 }, figura: ['lanzador', 2],
  },
  // Fase 15 (3.ª edad). El guerrero águila va a pie pero es muy rápido (3 casillas por pulso, como los jinetes) y rompe torres y murallas (`contraDefensas`: más daño a atalayas y empalizadas).
  aguila: {
    papel: { rol: 'Rápido y rompe defensas', fuerte: 'torres, murallas, cazadores y lanzadores', debil: 'los tiros desde una atalaya y los guerreros de obsidiana juntos' },
    nombre: 'Guerrero águila', edad: 3, reglas: 'triario', recoge: { venado: 0.5, guajolote: 0.5 }, pasos: 3, contraDefensas: 1.5,
    arma: { categoria: 'hacha', nombre: 'Macuahuitl de águila', facultad: null },
    stats: { pv: 20, fue: 8, def: 2, res: 1, vel: 7, mov: 5, alcance: 1 }, figura: ['aguila', 1],
  },
  // El sacerdote no pelea (`noPelea`): cura a los que tiene cerca (ver CURA) y acompaña a la tropa. Se entrena en el templo menor.
  sacerdote: {
    papel: { rol: 'Cura a los que tiene cerca (el triple a quien no pelea)', fuerte: 'mantiene vivos a tus soldados', debil: 'cualquier enemigo que lo alcance: no pelea' },
    nombre: 'Sacerdote', edad: 3, reglas: 'triario', recoge: {}, noPelea: true,
    arma: { categoria: 'lanza', nombre: 'Bastón de copal', facultad: null },
    stats: { pv: 14, fue: 1, def: 2, res: 3, vel: 4, mov: 4, alcance: 1 }, figura: ['sacerdote', 1],
  },
  // Fase 28: unidad especial de Japón (`civ`: solo esa civilización puede entrenarla). Explorador: rapidísimo, ve lejos (`vision`), frágil y de golpe flojo; se esconde (`sigilo`, ver SIGILO).
  ninja: { // el nombre de aquí es el base (nadie más que Japón la usa); Japón la llama «Ninja» (CIVILIZACIONES.japon.unidades)
    papel: { rol: 'Explora y se esconde', fuerte: 'obreros y tiradores sueltos; ver el mapa lejos', debil: 'cualquiera que lo alcance: aguanta poco' },
    nombre: 'Explorador sigiloso', edad: 2, reglas: 'triario', recoge: {}, pasos: 3, vision: 8, sigilo: true, civ: 'japon',
    arma: { categoria: 'hacha', nombre: 'Daga ninja', facultad: null },
    stats: { pv: 9, fue: 4, def: 1, res: 1, vel: 8, mov: 5, alcance: 1 }, figura: null,
  },
  // Fase 15 (4.ª edad). El Cuachic: la élite cuerpo a cuerpo de la ciudad (la más dura y la que más pega; cara).
  cuachic: {
    papel: { rol: 'Élite: el mejor cuerpo a cuerpo', fuerte: 'guerreros, jinetes y lo que se le ponga delante', debil: 'los tiros desde lejos y su precio' },
    nombre: 'Cuachic', edad: 4, reglas: 'cuachic', recoge: {},
    arma: { categoria: 'hacha', nombre: 'Macuahuitl de guerra', facultad: 'filo_obsidiana' },
    stats: { pv: 28, fue: 10, def: 4, res: 2, vel: 6, mov: 4, alcance: 1 }, figura: ['cuachic', 1],
  },
  // El Sacerdote de Tláloc: tira rayos desde lejos y el golpe alcanza también a los enemigos pegados al blanco (`area`: radio y fracción del daño). No ve de cerca: es frágil.
  sacerdote_tlaloc: {
    papel: { rol: 'Daña a varios enemigos juntos desde lejos', fuerte: 'grupos apretados de soldados y cazadores', debil: 'jinetes y cualquiera que lo alcance' },
    nombre: 'Sacerdote de Tláloc', edad: 4, reglas: 'tlaloc', recoge: {}, area: { radio: 1, fraccion: 0.6 },
    arma: { categoria: 'distancia', nombre: 'Rayo de Tláloc', facultad: null },
    stats: { pv: 14, fue: 10, def: 1, res: 3, vel: 5, mov: 4, alcance: 4, alcanceMin: 2 }, figura: ['tlaloc', 1],
  },
  // El jinete de jaguar veterano: el jinete con más aguante (más vida y defensa).
  jaguar_vet: {
    papel: { rol: 'Rápido y duro: da caza', fuerte: 'cazadores, lanzadores y obreros', debil: 'guerreros de obsidiana juntos, atalayas y casas de dardos' },
    nombre: 'Jinete de jaguar veterano', edad: 3, reglas: 'jaguar', recoge: {}, montada: true,
    arma: { categoria: 'hacha', nombre: 'Maza de guerra montada', facultad: null },
    stats: { pv: 30, fue: 8, def: 3, res: 1, vel: 6, mov: 6, alcance: 1 }, figura: ['jaguar', 2],
  },
};
// ---------------------------------------------------------------
// Entrenamiento: tabla edificio → qué enseña. Cada fila: unidad, edad desde la que se ofrece (y en la que está vigente), coste desde obrero, turnos y, si se
// puede reentrenar a un soldado que ya tienes, `reentrena: { de, coste, turnos }` (más barato). Para las edades 3 y 4 basta añadir filas (y los edificios).
// El edificio de una edad posterior sale en el menú de construir con candado hasta alcanzar esa edad (campo `edad` de EDIFICIOS).
// ---------------------------------------------------------------
export const ENTRENAMIENTO = {
  guerreros: [
    { unidad: 'guerrero', edad: 1, coste: { comida: 40, madera: 10 }, turnos: 1 },
    { unidad: 'ninja', edad: 2, coste: { comida: 55, madera: 10, mineral: 12 }, turnos: 2, civ: 'japon' }, // solo Japón: no entra en TROPA_POR_EDAD (ni la máquina ni los mexicas la ven)
    { unidad: 'guerrero_obs', edad: 2, coste: { comida: 55, madera: 10, mineral: 8 }, turnos: 2, reentrena: { de: 'guerrero', coste: { comida: 25, mineral: 5 }, turnos: 1 } },
    { unidad: 'cuachic', edad: 4, coste: { comida: 120, madera: 20, mineral: 35 }, turnos: 3, reentrena: { de: 'aguila', coste: { comida: 60, mineral: 15 }, turnos: 2 } },
    { unidad: 'aguila', edad: 3, coste: { comida: 75, madera: 15, mineral: 15 }, turnos: 2, reentrena: { de: 'guerrero_obs', coste: { comida: 35, mineral: 8 }, turnos: 1 } },
  ],
  puesto: [
    { unidad: 'cazador', edad: 1, coste: { comida: 30, madera: 20 }, turnos: 1 },
  ],
  cuadra: [
    { unidad: 'jaguar', edad: 2, coste: { comida: 85, madera: 25 }, turnos: 3 },
    { unidad: 'jaguar_vet', edad: 3, coste: { comida: 100, madera: 25, mineral: 10 }, turnos: 3, reentrena: { de: 'jaguar', coste: { comida: 45, mineral: 8 }, turnos: 2 } },
  ],
  templo: [
    { unidad: 'sacerdote', edad: 3, coste: { comida: 60, madera: 10, mineral: 10 }, turnos: 2 },
    { unidad: 'sacerdote_tlaloc', edad: 4, coste: { comida: 90, madera: 15, mineral: 30 }, turnos: 3, reentrena: { de: 'sacerdote', coste: { comida: 40, mineral: 15 }, turnos: 2 } },
  ],
  magia: [ // v 13-25: la misma unidad mágica que el templo, pero desde la 3.ª edad (el volcado de abajo la deja como «del templo» y apunta este edificio en `tambienEn`)
    { unidad: 'sacerdote_tlaloc', edad: 3, coste: { comida: 90, madera: 15, mineral: 30 }, turnos: 3, extra: true },
  ],
  dardos: [
    { unidad: 'lanzador', edad: 2, coste: { comida: 55, madera: 20, mineral: 5 }, turnos: 2, reentrena: { de: 'cazador', coste: { comida: 20, mineral: 4 }, turnos: 1 } },
  ],
};
// Lo anterior, volcado en cada unidad (en qué edificio se entrena, coste y turnos) para que el resto del código lo lea de la unidad.
for (const [edificio, filas] of Object.entries(ENTRENAMIENTO)) {
  for (const f of filas) {
    const u = UNIDADES[f.unidad];
    if (u.en && u.en !== edificio) { (u.tambienEn ??= []).push(edificio); continue; } // v 13-25: la unidad ya tiene su edificio de siempre; este es otro sitio donde también se entrena
    Object.assign(u, { en: edificio, coste: f.coste, turnos: f.turnos, reentrena: f.reentrena ?? null });
  }
}
// Tropa que se entrena en cada edad (la vigente en esa edad).
// Fase 13: pasar de edad AÑADE opciones y nunca quita: en cada edad se pueden entrenar todas las unidades de esa edad y de las anteriores (la más nueva primero).
// Así, sin obsidiana, un bando de la 2.ª edad sigue pudiendo hacer guerreros y cazadores solo con comida y madera.
const EDADES_JUGABLES_TROPA = 4; // las 4 edades existen en las tablas (la 4.ª aún sin tropa propia)
export const TROPA_POR_EDAD = {};
const _filas = Object.values(ENTRENAMIENTO).flat().filter((f) => !f.civ && !f.extra); // las filas con `civ` son de una sola civilización
for (let edad = 1; edad <= EDADES_JUGABLES_TROPA; edad += 1) {
  TROPA_POR_EDAD[edad] = _filas.filter((f) => f.edad <= edad).sort((x, y) => y.edad - x.edad).map((f) => f.unidad);
}

// ---------------------------------------------------------------
// Cultos (doc. DISENO-CULTOS.md): los 12 cultos se vuelcan aquí en EDIFICIOS, UNIDADES y ENTRENAMIENTO. Cada pieza lleva `culto` (su id): solo quien lo eligió
// la construye o la entrena. Los ids de piezas son `mexica_saber_taller`, `mexica_saber_acorazado`, `mexica_saber_heroe`... (guiones bajos).
// Se hace DESPUÉS de TROPA_POR_EDAD a propósito: las filas llevan `civ`, así que no entran en la tropa común (ni la máquina ni los demás la ven).
// ---------------------------------------------------------------
export const idCulto = (culto) => culto.replace(/-/g, '_');
export const CULTOS_DE = (civ) => Object.keys(CULTOS).filter((id) => CULTOS[id].civ === civ);
for (const [id, c] of Object.entries(CULTOS)) {
  const pre = idCulto(id);
  const eds = c.edificios.map((e, i) => {
    const eid = `${pre}_${e.clave}`;
    const nombre = [null, null, null, null];
    for (let k = e.edad - 1; k < 4; k += 1) nombre[k] = e.nombre;
    EDIFICIOS[eid] = {
      nombre, etiqueta: e.nombre, coste: { ...COSTES_CULTO.edificio[i].coste }, trabajo: COSTES_CULTO.edificio[i].trabajo, edad: e.edad,
      pv: COSTES_CULTO.pvEdificio[i].slice(), def: COSTES_CULTO.defEdificio[i].slice(), cuenta: e.cuenta, culto: id, civ: c.civ,
    };
    ORDEN_CONSTRUIBLES.splice(ORDEN_CONSTRUIBLES.indexOf('principal'), 0, eid);
    ENTRENAMIENTO[eid] = [];
    return eid;
  });
  const poner = (uid, base) => { UNIDADES[uid] = base; return base; };
  const construir = (clave, nombre, tipo, armaNombre, edad, enEd, mas, extra) => {
    const a = ARQUETIPOS[tipo];
    const st = { ...a.st };
    for (const [k, v] of Object.entries(mas ?? {})) st[k] = (st[k] ?? 0) + v;
    st.pv = Math.round(st.pv * c.estilo.pv); // el estilo de la vía: Saber resistente, Pacto frágil
    if (extra?.coste) { extra = { ...extra, coste: Object.fromEntries(Object.entries(extra.coste).map(([r, n]) => [r, r === 'favor' ? n : Math.max(1, Math.round(n * c.estilo.coste))])), turnos: Math.max(1, Math.round(extra.turnos * c.estilo.turnos)) }; }
    const uid = `${pre}_${clave}`;
    const u = poner(uid, {
      papel: { rol: a.papel[0], fuerte: a.papel[1], debil: a.papel[2] },
      nombre, edad, en: enEd, recoge: {}, ...a.u, arma: { categoria: a.arma[0], nombre: armaNombre ?? a.arma[1], facultad: null },
      stats: st, figura: [`culto-${uid}`, 1], civ: c.civ, culto: id, reentrena: null, ...extra,
    });
    ENTRENAMIENTO[enEd].push({ unidad: uid, edad, coste: u.coste, turnos: u.turnos, civ: c.civ, culto: id });
    return u;
  };
  c.soldados.forEach((s, i) => {
    const cc = s.coste ?? COSTES_CULTO.soldado[i].coste;
    construir(s.clave, s.nombre, s.tipo, s.arma, s.edad, eds[0], s.mas, { coste: { ...cc }, turnos: COSTES_CULTO.soldado[i].turnos, ...(s.habilidad ?? {}) }); // `habilidad`: campos sueltos de la unidad (sigilo, vision, contraEdificios, encanta…)
  });
  construir(c.heroe.clave, c.heroe.nombre, 'heroe', c.heroe.arma, 2, eds[0], null, { coste: { ...COSTES_CULTO.heroe.coste }, turnos: COSTES_CULTO.heroe.turnos });
  construir(c.criatura.clave, c.criatura.nombre, 'criatura', c.criatura.arma, 3, eds[1], null, { coste: { ...COSTES_CULTO.criatura.coste }, turnos: COSTES_CULTO.criatura.turnos, tam: c.tamGigante });
}
habilidadesJapon(UNIDADES, ENTRENAMIENTO, CULTOS); // habilidades especiales de las unidades de Japón (sigilo de la kitsune y mejoras de unidad)

// Lo que tienen los dos bandos al empezar (el mapa pone las casillas).
// Sin soldados al principio: solo el edificio principal y tres obreros.
export const INICIO = { aldeanos: 3, tropa: [] };

// ---------------------------------------------------------------
// Puntos para el final por turno límite
// ---------------------------------------------------------------
// porManada: por cada manada que controlas (la que tiene más de tus unidades a `radioCaza` casillas o menos y ninguna rival cerca de más).
export const PUNTOS = { porEdad: 30, porEdificio: 4, porAldeano: 1, porSoldado: 2, porManada: 6 };
export const CAZA = { radioControl: 2 };

// ---------------------------------------------------------------
// Dónde se puede construir: a 4 casillas o menos de un edificio propio terminado; empalizada y atalaya, además, en cualquier casilla libre que el
// obrero alcance, salvo a 2 casillas o menos de un edificio enemigo. Sin tope de edificios: lo limitan el terreno y los recursos.
// ---------------------------------------------------------------
// Dónde se construye (fase 8): un edificio nuevo va a `radio` casillas o menos de otro edificio tuyo terminado (la ciudad crece como una mancha).
// `libres` son los puestos avanzados que se pueden plantar lejos (en terreno ya explorado); desde ellos ya se construye cerca.
// Fase 14: en tiempo real también se plantan lejos los edificios de entrega (`libresVivo`).
// Fase 19: segunda base. Se levanta lejos (en terreno explorado), desde la 2.ª edad, cuesta mucho, recibe todos los recursos, recluta obreros y da algo de población. Tope: `max` principales EXTRA por bando.
export const SEGUNDA_BASE = { coste: { comida: 150, madera: 250, piedra: 200 }, trabajo: 12, edad: 2, max: 1, poblacion: 6, distancia: 12 };
export const OBRA = { radio: 4, libres: ['atalaya', 'mina'], libresVivo: ['granero', 'lenera', 'canteria'], distanciaEnemigo: 2 };

// ---------------------------------------------------------------
// Datos de la máquina (todo lo que se pueda ajustar sin tocar su lógica)
// ---------------------------------------------------------------
export const IA = {
  ahorroMaxTurnos: 30, // fase 15: como mucho tantos turnos seguidos ahorrando para subir de edad o para la Maravilla
  aldeanosObjetivo: 10,        // cuántos aldeanos quiere tener (cambia un poco por semilla: extraAldeanos)
  soldadosParaAtacar: [2, 3], // con cuántos soldados ataca (según su semilla, entre estos dos)
  ventajaParaAtacar: 0.9,    // ataca si su fuerza es esta vez la del rival (visible) o más
  turnoAtaqueForzado: 24,    // desde este turno ataca con lo que tenga si ya tiene al menos 2 y no está en desventaja clara
  turnoAtaqueTotal: 60,      // desde este turno ataca con todo lo que tenga (si son 3 o más), sin mirar la ventaja: así no hay empates eternos
  estilos: {                 // según la semilla, cada máquina elige: presión temprana o crecer y atacar tarde
    presion: { prob: 0.4, umbral: [4, 5], casaGuerrerosCon: 4, aldeanosObjetivo: 7 },
    crece:   { prob: 0.6, umbral: [6, 9], casaGuerrerosCon: 6, aldeanosObjetivo: 10 },
  },
  // Niveles de dificultad (v 2026-12-13-20). «dificil» es la máquina de siempre (sin tope de ejército ni esperas): una partida sin `dificultad` juega así.
  // `tropa`: tope de soldados = tropa × (1 + 0.18 × turno), una curva parecida a lo que junta hoy (≈5 a los 10 min, ≈9 a los 20); con peligro en casa se permiten 2 más.
  // `umbral`: se multiplica el nº de soldados con el que decide atacar (mín. 2). `noAtacarAntes`: turno (de economía) antes del cual no sale a atacar (defenderse sí).
  // `retrasoAtaque`: se suma a los turnos de ataque forzado y total. `esperaEdad`: turnos que espera tras llegar a una edad antes de empezar a subir a la siguiente.
  dificultad: {
    facil:   { tropa: 0.38, umbral: 0.5, noAtacarAntes: 60, retrasoAtaque: 40, esperaEdad: 14 },
    normal:  { tropa: 0.62, umbral: 0.7, noAtacarAntes: 40, retrasoAtaque: 20, esperaEdad: 6 },
    dificil: { tropa: null, umbral: 1, noAtacarAntes: 0, retrasoAtaque: 0, esperaEdad: 0 },
  },
  radioDefensa: 7,            // si un enemigo está a esta distancia de su edificio principal, todos defienden
  radioGuardiaCaza: 3,        // si un enemigo está a esta distancia de sus cazadores, la tropa acude
  reservaComida: 20,          // comida que guarda antes de gastar en mejoras
  recogidaDesdeAldeanos: 7,   // fase 24: con tantos obreros, compra las mejoras de recogida antes que la tropa
  reservaRecogida: 15,        // fase 24: lo que deja sin gastar al comprar una mejora de recogida (menos que la reserva general)
  mejorasDesdeAldeanos: 6,    // fase 9: empieza a comprar mejoras de edificios cuando tiene al menos tantos obreros
  mejoraReserva: 60,          // fase 9: recursos que deja sin gastar al comprar una mejora (para no frenar casas ni tropa)
  sitiosConSoldados: 3,       // fase 9: manda a un soldado a tomar un sitio del mapa cuando tiene al menos tantos soldados
  distanciaEntrega: 5,        // fase 14 (tiempo real): si sus obreros recogen a más de tantas casillas de un punto de entrega, construye uno junto al recurso
  obrerosParaEntrega: 2,      // fase 14: …pero solo cuando hay al menos tantos obreros lejos de la entrega (merece la pena el edificio)
  apegoPuesto: 4,              // fase 14: puntos extra que gana su puesto de guardia actual frente a cualquier otro (0 = antes: cambiaba de puesto por puro azar)
  paradosPrimero: true,        // fase 14 (tiempo real): da trabajo a un obrero parado antes que cualquier otra decisión de economía
  pesoEntrega: 0.3,            // fase 14 (tiempo real): lo que le pesa a un obrero cada casilla que queda una fuente lejos de un punto de entrega (en casillas de camino)
  sesgoComida: 150,              // fase 14 (tiempo real): puntos extra de necesidad de comida mientras faltan obreros
  margenBosqueRival: 1,        // fase 14 (tiempo real): no tala un bosque que queda más cerca del rival que de su edificio principal por más de tantas casillas
  candidatosObra: 4,           // fase 14 (tiempo real): a cuántos obreros mira como mucho para encargarles una obra
  extraAldeanosVivo: { presion: 5, crece: 6 }, // fase 14 (tiempo real): obreros de más que el estilo quiere por turnos (en tiempo real la comida es el cuello de botella)
  maxEntregas: 9,              // fase 14 (tiempo real): como mucho, entre leñeras, graneros y canterías, por bando
  guerrerosAntesDeEntrega: 0,  // fase 14: con tantos obreros por encima de lo que pide el estilo, la casa de guerreros va antes que otra entrega
  enfriarObra: 8,              // fase 14 (tiempo real): pulsos que espera antes de volver a buscar sitio para una obra que no tenía sitio
  descansoSoldado: 4,          // fase 14 (tiempo real): pulsos que un soldado quieto sin rivales a la vista no vuelve a decidir
  torreEra1: { desdeObreros: 7, madera: 50, maximo: 1 }, // fase 14: con moderación, una torre de vigía en la 1.ª edad (con tantos obreros y tanta madera)
};

// ---------------------------------------------------------------
// Fase 15: mercado, curación y calzadas
// ---------------------------------------------------------------
// Mercado: cada cambio entrega `lote` de un recurso y devuelve `tasa` × lote de otro (redondeado hacia abajo). «Trueque justo» sube la tasa (efecto `trueque`).
export const MERCADO = { lote: 20, tasa: 0.7 };
// Curación: los sanadores devuelven vida a las unidades propias heridas (cada unidad recibe de UNA sola fuente por pulso: la que más cure). Un sacerdote cura a las que están
// a `radio` casillas o menos; el templo menor, solo a las pegadas a él y más despacio. En tiempo real se cura `pv` cada `cadaPulsos` pulsos (6 pulsos = un tercio de turno); por turnos, `pvTurno` en cada turno. «Hierbas de curación» multiplica por (1 + efecto `curaSacerdote`).
export const CURA = {
  sacerdote: { radio: 2, cadaPulsos: 6, pv: 1, pvTurno: 3 },
  templo: { radio: 1, cadaPulsos: 9, pv: 1, pvTurno: 2 },
  reposo: 3, // v 13-21: el sanador cura x3 a quien no está peleando (sin dar ni recibir golpes hace DESCANSO.sinPelear pulsos)
};
// Reparar (v 13-21): un obrero pegado a un edificio propio terminado y dañado le devuelve `fraccion` de su vida máxima por pulso (2 obreros, el doble); si el edificio recibió un golpe
// hace `golpeadoPulsos` pulsos o menos, a la mitad. Cuesta madera: reparar el 100 % cuesta `costeFraccion` del coste en madera del edificio (como mínimo `costeMinimo` madera si no lleva madera).
export const REPARACION = { fraccion: 0.03, golpeadoPulsos: 6, golpeadoFactor: 0.5, costeFraccion: 0.3, costeMinimo: 8 };
// Desmantelar (v 13-21): un edificio propio terminado se deshace y devuelve `fraccion` de lo que costó, por la fracción de vida que le queda.
export const DESMANTELAR = { fraccion: 0.5 };
// Descanso (v 13-21): una unidad herida que lleva `sinPelear` pulsos sin dar ni recibir golpes y está dentro de su ciudad (a `radioCiudad` casillas o menos de un edificio propio terminado)
// recupera `fraccion` de su vida máxima cada `cadaPulsos` pulsos (mín. 1); pegada al edificio principal o al templo, `pegado` veces más. No se suma a las demás curas: manda la que más cure.
export const DESCANSO = { sinPelear: 7, radioCiudad: 3, cadaPulsos: 7, fraccion: 0.1, pegado: 2 };
// Calzadas: cerca de tus edificios terminados (a `radio` casillas o menos) todas tus unidades andan `masMov` casilla más cada vez.
export const CALZADAS = { radio: 3, masMov: 1 };

// ---------------------------------------------------------------
// Mejoras de edificios (fase 9): decisiones de en qué gastar. Cada una se compra UNA vez, en un edificio de su tipo (`en`) terminado, cuesta recursos y
// tarda `turnos` (el edificio queda ocupado investigando; las demás cosas no se paran). Las de edad 2 salen con candado hasta entonces.
// tambienEn (v 13-25): otros edificios donde también se compra (la ofrenda, en el templo y en el edificio de la magia).
// requiere (v 13-24): id de otra mejora que hay que tener antes (la básica antes de la avanzada; vale aunque estén en edificios distintos).
// efecto: claves que suma `bonoDe()` (economia/estado): recogida (fracción de más para todo lo que recogen los obreros), recogidaBosque (fracción extra solo en el bosque),
// comidaMilpa y comidaCorral (comida fija más por campo y por corral), defensaCuerpo y fuerzaCuerpo (soldados cuerpo a cuerpo), alcanceDist y fuerzaDist (tiradores),
// pvMuro (fracción más de vida de las empalizadas), vistaAtalaya y alcanceAtalaya (casillas más).
// ---------------------------------------------------------------
export const MEJORAS = {
  cestos:        { nombre: 'Cestos grandes', en: 'principal', edad: 1, coste: { madera: 50, comida: 40 }, turnos: 2, efecto: { recogida: 0.2 }, texto: 'Los obreros recogen un 20 % más de todo.' },
  hachas:        { nombre: 'Hachas de piedra pulida', en: 'principal', edad: 1, coste: { madera: 40, piedra: 20 }, turnos: 2, efecto: { recogidaBosque: 0.3 }, texto: 'Un 30 % más de madera de los bosques.' },
  acequias:      { nombre: 'Acequias', en: 'milpa', edad: 1, coste: { madera: 50, piedra: 10 }, turnos: 2, efecto: { comidaMilpa: 3 }, texto: 'Cada campo da 3 de comida más.' },
  cria:          { nombre: 'Cría selecta', en: 'corral', edad: 1, coste: { madera: 40, comida: 30 }, turnos: 2, efecto: { comidaCorral: 2 }, texto: 'Cada corral da 2 de comida más.' },
  escudos:       { nombre: 'Escudos de caña', en: 'guerreros', edad: 1, coste: { madera: 40, piedra: 15 }, turnos: 2, efecto: { defensaCuerpo: 1 }, texto: 'Los guerreros reciben menos daño (+1 de defensa).' },
  filo:          { nombre: 'Filo de obsidiana', en: 'guerreros', edad: 2, requiere: 'escudos', coste: { madera: 30, piedra: 20, mineral: 30 }, turnos: 3, efecto: { fuerzaCuerpo: 1 }, texto: 'Los guerreros pegan más fuerte (+1 de fuerza).' },
  emplumados:    { nombre: 'Dardos emplumados', en: 'puesto', edad: 1, coste: { madera: 40, comida: 30 }, turnos: 2, efecto: { alcanceDist: 1 }, texto: 'Cazadores y lanzadores disparan una casilla más lejos.' },
  lanzadardos:   { nombre: 'Lanzadardos largo', en: 'dardos', edad: 2, requiere: 'emplumados', coste: { madera: 30, mineral: 25 }, turnos: 3, efecto: { fuerzaDist: 2 }, texto: 'Cazadores y lanzadores hacen más daño (+2 de fuerza).' },
  muro:          { nombre: 'Muro reforzado', en: 'empalizada', edad: 1, coste: { madera: 30, piedra: 30 }, turnos: 2, efecto: { pvMuro: 0.3 }, texto: 'Las empalizadas aguantan un 30 % más.' },
  braseros:      { nombre: 'Braseros de vigía', en: 'atalaya', edad: 2, coste: { madera: 30, piedra: 30 }, turnos: 2, efecto: { vistaAtalaya: 1, alcanceAtalaya: 1 }, texto: 'Las atalayas ven y disparan una casilla más lejos.' },
  // Fase 24: mejoras de recogida en los edificios donde se entrega lo que se recoge (leñera, cantería, mina, granero, casa de molienda y campos): una de la 1.ª edad y otra de la 2.ª
  // para ir más deprisa hacia las edades altas. Claves nuevas de `bonoDe`: recogidaCantera (piedra), recogidaMineral (mineral de las minas), recogidaComida (recolección, caza y pesca),
  // comidaMilpaPct (fracción más de comida por campo) y molienda (puntos más sobre el extra de la casa de molienda).
  sierra1:       { nombre: 'Sierra de cuerda', en: 'lenera', edad: 1, coste: { madera: 45, piedra: 10 }, turnos: 2, efecto: { recogidaBosque: 0.25 }, texto: 'Un 25 % más de madera de los bosques.' },
  sierra2:       { nombre: 'Sierra de obsidiana', en: 'lenera', edad: 2, requiere: 'sierra1', coste: { madera: 70, piedra: 30 }, turnos: 3, efecto: { recogidaBosque: 0.25 }, texto: 'Otro 25 % más de madera de los bosques.' },
  cincel1:       { nombre: 'Cinceles de pedernal', en: 'canteria', edad: 1, coste: { madera: 50, comida: 20 }, turnos: 2, efecto: { recogidaCantera: 0.25 }, texto: 'Un 25 % más de piedra de las canteras.' },
  cincel2:       { nombre: 'Cinceles de cobre', en: 'canteria', edad: 2, requiere: 'cincel1', coste: { madera: 70, piedra: 30 }, turnos: 3, efecto: { recogidaCantera: 0.25 }, texto: 'Otro 25 % más de piedra de las canteras.' },
  picos1:        { nombre: 'Picos de asta', en: 'mina', edad: 1, coste: { madera: 50, piedra: 20 }, turnos: 2, efecto: { recogidaMineral: 0.25 }, texto: 'Un 25 % más de mineral de las minas.' },
  picos2:        { nombre: 'Picos de cobre', en: 'mina', edad: 2, requiere: 'picos1', coste: { madera: 70, piedra: 40 }, turnos: 3, efecto: { recogidaMineral: 0.25 }, texto: 'Otro 25 % más de mineral de las minas.' },
  cestas1:       { nombre: 'Cestas de recolecta', en: 'granero', edad: 1, coste: { madera: 45, comida: 20 }, turnos: 2, efecto: { recogidaComida: 0.25 }, texto: 'Un 25 % más de comida recogida, cazada y pescada.' },
  cestas2:       { nombre: 'Redes y trampas', en: 'granero', edad: 2, requiere: 'cestas1', coste: { madera: 70, piedra: 20 }, turnos: 3, efecto: { recogidaComida: 0.25 }, texto: 'Otro 25 % más de comida recogida, cazada y pescada.' },
  surcos:        { nombre: 'Surcos hondos', en: 'milpa', edad: 1, coste: { madera: 45, comida: 20 }, turnos: 2, efecto: { comidaMilpaPct: 0.2 }, texto: 'Cada campo da un 20 % más de comida.' },
  riego:         { nombre: 'Canales de riego', en: 'milpa', edad: 2, requiere: 'surcos', coste: { madera: 70, piedra: 30 }, turnos: 3, efecto: { comidaMilpaPct: 0.25 }, texto: 'Cada campo da otro 25 % más de comida.' },
  muelas:        { nombre: 'Muelas de piedra', en: 'molino', edad: 2, coste: { madera: 60, piedra: 40 }, turnos: 3, efecto: { molienda: 0.2 }, texto: 'La casa de molienda paga un 20 % más por lo que entregas (además de su extra).' },
  // Fase 15 (3.ª edad)
  calzadas:      { nombre: 'Calzadas', en: 'principal', edad: 3, coste: { madera: 80, piedra: 60, mineral: 25 }, turnos: 3, efecto: { calzadas: 1 }, texto: 'Todos tus soldados y obreros andan una casilla más cerca de tus edificios.' },
  armadura:      { nombre: 'Armadura de algodón', en: 'guerreros', edad: 3, coste: { comida: 60, madera: 40, mineral: 30 }, turnos: 3, efecto: { defensaSoldados: 1 }, texto: 'Todos tus soldados reciben menos daño de golpes y disparos (+1 de defensa).' },
  hierbas:       { nombre: 'Hierbas de curación', en: 'templo', edad: 3, coste: { comida: 60, madera: 40, mineral: 20 }, turnos: 3, efecto: { curaSacerdote: 0.5 }, texto: 'Los sacerdotes y el templo curan un 50 % más.' },
  trueque:       { nombre: 'Trueque justo', en: 'mercado', edad: 3, coste: { madera: 60, piedra: 40 }, turnos: 3, efecto: { trueque: 0.15 }, texto: 'En el mercado recibes más por lo que entregas (de 14 a 17 por cada 20).' },
  // Fase 15 (4.ª edad)
  orden:         { nombre: 'Orden de los guerreros', en: 'guerreros', edad: 4, coste: { comida: 80, madera: 40, mineral: 40 }, turnos: 3, efecto: { entrenarRapido: 0.3 }, texto: 'Entrenar tropa en la Casa de guerreros tarda un 30 % menos.' },
  jinetes:       { nombre: 'Jinetes del señor', en: 'cuadra', edad: 4, coste: { comida: 80, madera: 40, mineral: 40 }, turnos: 3, efecto: { fuerzaJinetes: 2 }, texto: 'Tus jinetes pegan más fuerte (+2 de fuerza).' },
  tributo:       { nombre: 'Tributo', en: 'principal', edad: 4, coste: { madera: 80, piedra: 80, mineral: 40 }, turnos: 3, efecto: { tributo: 4 }, texto: 'Sin hacer nada entran 4 de cada recurso cada medio minuto.' },
  ofrenda:       { nombre: 'Ofrenda de lluvia', en: 'templo', tambienEn: ['magia'], edad: 4, coste: { comida: 60, madera: 40, mineral: 30 }, turnos: 3, efecto: { areaTlaloc: 1, alcanceTlaloc: 1 }, texto: 'Los sacerdotes de Tláloc llegan una casilla más lejos y su rayo alcanza a más enemigos.' },
  granmuralla:   { nombre: 'Gran muralla', en: 'empalizada', edad: 4, coste: { madera: 70, piedra: 90, mineral: 30 }, turnos: 3, efecto: { pvDefensas: 0.5 }, texto: 'Murallas y torres aguantan un 50 % más.' },
  flechas:       { nombre: 'Flechas de fuego', en: 'atalaya', edad: 3, coste: { madera: 50, piedra: 40, mineral: 25 }, turnos: 3, efecto: { danoAtalaya: 2 }, texto: 'Las torres hacen más daño (+2 por disparo).' },
  // v 13-23: defensa del edificio principal (dispara solo, ver DEFENSA_PRINCIPAL).
  guardia:       { nombre: 'Guardia', en: 'principal', edad: 1, coste: { madera: 30, piedra: 20 }, turnos: 2, efecto: { guardiaPrincipal: 1, alcancePrincipal: 1, danoPrincipal: 1 }, texto: 'El edificio principal empieza a disparar solo a los enemigos que se acercan (alcance 4).' },
  brasas:        { nombre: 'Brasas', en: 'principal', edad: 2, coste: { madera: 40, piedra: 40 }, turnos: 2, efecto: { brasasPrincipal: 1 }, texto: 'Las brasas del edificio principal queman cada pocos segundos a los enemigos pegados a él (3 de daño).' },
  guarnicion:    { nombre: 'Guarnición', en: 'principal', edad: 2, coste: { madera: 50, piedra: 30 }, turnos: 2, efecto: { guarnicionPrincipal: 1 }, texto: 'Hasta 6 obreros se refugian dentro del edificio principal: no reciben daño y cada uno suma un disparo flojo.' },
  baluarte:      { nombre: 'Baluarte', en: 'principal', edad: 3, requiere: 'guardia', coste: { madera: 60, piedra: 60, mineral: 20 }, turnos: 3, efecto: { pvPrincipal: 0.25, tirosPrincipal: 1 }, texto: 'El edificio principal aguanta un 25 % más y dispara a dos enemigos a la vez.' },
};
Object.assign(MEJORAS, MEJORAS_MEXICA); // mejoras de los edificios de los cultos mexicas (mejoras-mexica.js)

// Mejoras propias de cada culto (`CULTOS[id].mejoras`; ver cultos-roma.js y los nórdicos en cultos-datos.js): se compran en el edificio A (`en: 0` o `edificio: 0`) o B (`1`) del culto. Id = `<culto>_<clave>`; `requiere` es una clave del mismo culto.
// Están en MEJORAS pero NO se enumeran (así el árbol, el traje de cada civilización y las tablas de nombres no las ven); la pantalla las busca también en MEJORAS_CULTO.
export const MEJORAS_CULTO = {};
for (const [id, c] of Object.entries(CULTOS)) for (const m of c.mejoras ?? []) {
  const { clave, en: enA, edificio, requiere, ...resto } = m, en = enA ?? edificio, key = `${idCulto(id)}_${clave}`;
  MEJORAS_CULTO[key] = { ...resto, en: `${idCulto(id)}_${c.edificios[en].clave}`, ...(requiere ? { requiere: `${idCulto(id)}_${requiere}` } : {}), culto: id };
  Object.defineProperty(MEJORAS, key, { value: MEJORAS_CULTO[key], enumerable: false, writable: true, configurable: true });
}
// ---------------------------------------------------------------
// Sitios del mapa (fase 9): lugares por los que pelear, a medio camino y ocultos por la niebla hasta explorarlos. Su sitio está en mapa.js.
// Se toman dejando una unidad encima durante un turno completo sin enemigos pegados; se pierden si el rival hace lo mismo.
// ---------------------------------------------------------------
export const SITIOS = {
  manantial: { nombre: 'Manantial', cuenta: 'Mientras es tuyo, da comida cada turno.', comida: 12 },
  templo:    { nombre: 'Templo antiguo', cuenta: 'Mientras es tuyo, entrenar tropa tarda un turno menos (mínimo uno).', menosTurnos: 1 },
  mirador:   { nombre: 'Mirador', cuenta: 'Mientras es tuyo, ves un radio grande a su alrededor.', radio: 6 },
};
export const TOMA_SITIO = { distanciaEnemigo: 1 }; // un enemigo a esta distancia (casillas) o menos de la casilla impide tomarla

// ---------------------------------------------------------------
// Tiempo real (fase 12): el juego avanza por «pulsos»; un pulso es un turno de AMBOS bandos resuelto a la vez. Estos números SOLO se usan con `estado.vivo`
// (el modo por turnos no los toca). Un «turno» de las cifras de arriba equivale a `pulsosPorTurno` pulsos: la recogida, las obras, los entrenos y las
// mejoras avanzan 1/pulsosPorTurno de turno en cada pulso. La marcha y el golpe tienen cifras propias porque con el reloj corriendo se sienten distinto.
// ---------------------------------------------------------------
export const TIEMPO_REAL = {
  pulsosPorTurno: 18,                                     // cuántos pulsos valen un turno de economía (recogida, obra, entreno, mejora, edad)
  pasosMontada: 3,                                        // fase 13: los jinetes de jaguar andan 3 casillas por pulso (las rápidas)
  pasos: 2,                                               // casillas que anda una unidad por pulso (en el modo por turnos son 4 por turno)
  cadenciaGolpe: 3,                                       // un soldado golpea una vez cada tantos pulsos (los primeros golpes se reparten por su número)
  cadenciaAtalaya: 3,                                     // lo mismo para el disparo de la atalaya
  segundosPorPulso: { lenta: 3, normal: 1.5, rapida: 0.7 }, // lo que dura un pulso en cada velocidad
  cadaIA: 2,                                              // la máquina decide una vez cada tantos pulsos…
  ordenesIA: 2,                                           // …y da como mucho tantas órdenes en cada decisión (una persona no pulsa más deprisa)
  maxRecuperacion: 4,                                     // si la pestaña estuvo oculta, al volver se juegan como mucho tantos pulsos de golpe
  guardarCada: 6,                                         // guardado automático cada tantos pulsos
  // Fase 14: los obreros llevan lo que recogen. `max`: lo que cabe en una carga; `factor`: cuánto más rápido se recoge en tiempo real para compensar los viajes
  // (con la entrega a 3-4 casillas sale parecido al ritmo de antes; a 8 o más, claramente peor); `esperaMax`: pulsos que espera junto a la entrega llena antes de rendirse.
  carga: { max: 10, factor: 1.25, esperaMax: 8 },
};

// ---------------------------------------------------------------
// Fase 25: bendiciones de los dioses. Al llegar a las edades 2, 3 y 4 cada bando elige UNA de dos bendiciones de su cultura (A: aguantar y crecer; B: pelear); la otra se pierde en esa
// partida. El efecto es permanente desde que se elige. `efecto` usa las mismas claves que las mejoras (`bonoDe`) más: descuento (mejoras y subida de edad), descuentoDefensas (torres y muros),
// entrenarSoldados (fracción menos de tiempo, sin redondear), vistaTodo, danoPct, vidaPct, velAldeanos, velSoldados, recogidaAldeanos (fracciones), pvEdificios, reparar, resurreccion, curaAlMatar, curaCiudad, rayo, trueno (1 = lo tiene).
// La cultura «roma» queda lista en los datos aunque el juego aún no tenga esa civilización jugable.
// ---------------------------------------------------------------
const B = (cultura, edad, lado, nombre, texto, efecto) => ({ cultura, edad, lado, nombre, texto, efecto });
export const BENDICIONES = {
  tlaloc:           B('mexica', 2, 'A', 'Tláloc', 'Los campos dan un 25 % más de comida.', { comidaMilpaPct: 0.25 }),
  huitzilopochtli:  B('mexica', 2, 'B', 'Huitzilopochtli', 'Tus soldados se entrenan un 30 % más rápido.', { entrenarSoldados: 0.3 }),
  quetzalcoatl:     B('mexica', 3, 'A', 'Quetzalcóatl', 'Las mejoras y subir de edad cuestan un 25 % menos.', { descuento: 0.25 }),
  tezcatlipoca:     B('mexica', 3, 'B', 'Tezcatlipoca', 'Todo lo tuyo ve 2 casillas más lejos y tus soldados pegan un 15 % más.', { vistaTodo: 2, danoPct: 0.15 }),
  tonatiuh:         B('mexica', 4, 'A', 'Tonatiuh', 'Edificios y muros aguantan un 30 % más y se reparan solos poco a poco.', { pvEdificios: 0.3, reparar: 1 }),
  mictlantecuhtli:  B('mexica', 4, 'B', 'Mictlantecuhtli', 'Cada soldado que cae cerca de tu ciudad se levanta una vez con la mitad de vida.', { resurreccion: 1 }),
  ceres:            B('roma', 2, 'A', 'Ceres', 'Los campos dan un 25 % más de comida.', { comidaMilpaPct: 0.25 }),
  marte:            B('roma', 2, 'B', 'Marte', 'Tus soldados se entrenan un 30 % más rápido.', { entrenarSoldados: 0.3 }),
  minerva:          B('roma', 3, 'A', 'Minerva', 'Torres y muros cuestan un 25 % menos y las torres llegan una casilla más lejos.', { descuentoDefensas: 0.25, alcanceAtalaya: 1 }),
  vulcano:          B('roma', 3, 'B', 'Vulcano', 'Tus soldados pegan un 15 % más y tienen un 15 % más de vida.', { danoPct: 0.15, vidaPct: 0.15 }),
  jupiter:          B('roma', 4, 'A', 'Júpiter', 'De vez en cuando cae un rayo, solo sobre un grupo enemigo dentro de tu ciudad.', { rayo: 1 }),
  victoria:         B('roma', 4, 'B', 'Victoria', 'Tus soldados recuperan vida al derribar a un enemigo.', { curaAlMatar: 0.3 }),
  inari:            B('japon', 2, 'A', 'Inari', 'Los arrozales dan un 25 % más de arroz.', { comidaMilpaPct: 0.25 }),
  hachiman:         B('japon', 2, 'B', 'Hachiman', 'Tus soldados se entrenan un 30 % más rápido.', { entrenarSoldados: 0.3 }),
  amaterasu:        B('japon', 3, 'A', 'Amaterasu', 'Tus obreros caminan y recogen un 15 % más rápido.', { velAldeanos: 0.15, recogidaAldeanos: 0.15 }),
  susanoo:          B('japon', 3, 'B', 'Susanoo', 'Tus soldados andan más deprisa y pegan un 15 % más.', { velSoldados: 0.15, danoPct: 0.15 }),
  kannon:           B('japon', 4, 'A', 'Kannon', 'Tus unidades heridas se curan solas dentro de tu ciudad.', { curaCiudad: 1 }),
  raijin:           B('japon', 4, 'B', 'Raijin', 'De vez en cuando un trueno aturde unos segundos a los enemigos cercanos a tu edificio principal.', { trueno: 1 }),
  // Fase 29: nórdicos. PROVISIONAL: Magel quiere efectos propios por civilización; de momento cada dios reutiliza el efecto ya existente que más se le parece.
  freyr:            B('nordicos', 2, 'A', 'Freyr', 'Los campos dan un 25 % más de avena.', { comidaMilpaPct: 0.25 }),                                                  // cosecha → como Tláloc / Ceres / Inari
  tyr:              B('nordicos', 2, 'B', 'Týr', 'Tus soldados se entrenan un 30 % más rápido.', { entrenarSoldados: 0.3 }),                                          // guerra → como Huitzilopochtli / Marte / Hachiman
  odin:             B('nordicos', 3, 'A', 'Odín', 'Las mejoras y subir de edad cuestan un 25 % menos.', { descuento: 0.25 }),                                         // padre sabio → como Quetzalcóatl
  heimdall:         B('nordicos', 3, 'B', 'Heimdall', 'Torres y muros cuestan un 25 % menos y las torres llegan una casilla más lejos.', { descuentoDefensas: 0.25, alcanceAtalaya: 1 }), // vigía → como Minerva
  thor:             B('nordicos', 4, 'A', 'Thor', 'De vez en cuando un trueno aturde unos segundos a los enemigos cercanos a tu edificio principal.', { trueno: 1 }),      // trueno → como Raijin
  hel:              B('nordicos', 4, 'B', 'Hel', 'Cada soldado que cae cerca de tu ciudad se levanta una vez con la mitad de vida.', { resurreccion: 1 }),             // inframundo → como Mictlantecuhtli
};
// Las dos bendiciones [A, B] (ids) de una cultura en una edad.
export const bendicionesDe = (cultura, edad) => ['A', 'B'].map((l) => Object.keys(BENDICIONES).find((id) => BENDICIONES[id].cultura === cultura && BENDICIONES[id].edad === edad && BENDICIONES[id].lado === l)).filter(Boolean);
// Números de las bendiciones con efecto propio. Radios en casillas desde los edificios propios terminados (ciudad) o desde el edificio principal (trueno).
export const BENDICION = {
  radioCiudad: 8,          // «dentro de tu ciudad» / «cerca de tu ciudad»: a esta distancia o menos de cualquier edificio propio terminado
  rayoCada: 60,            // pulsos entre rayos (90 s a velocidad normal)
  rayoDano: 10, rayoRadio: 1, rayoMinimo: 2, // daño a cada enemigo del grupo, radio del grupo alrededor del blanco y enemigos mínimos para que caiga
  truenoCada: 50, truenoRadio: 7, truenoPulsos: 3, // el trueno aturde 3 pulsos (unos 4 s) a los enemigos a este radio del edificio principal
  repararCada: 4, repararFraccion: 0.03,           // Tonatiuh: cada tantos pulsos, un 3 % de la vida máxima a cada edificio herido
  curarCada: 3, curarFraccion: 0.06,               // Kannon: cada tantos pulsos, un 6 % de la vida máxima a cada unidad herida en la ciudad
  mictlanFraccion: 0.5,                            // Mictlantecuhtli: vuelve con la mitad de vida
  pasoExtraCada: 3,                                // Amaterasu y Susanoo: un paso más cada tantos pulsos (≈ +15-17 %)
};

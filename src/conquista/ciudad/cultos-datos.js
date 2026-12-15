import { COMO_SE_CONSIGUE, FUENTES_DE_CULTO } from './yacimientos-culto.js';
import { aplicarJapon } from './cultos-japon.js';
// Los cultos (doc. `docs/DISENO-CULTOS.md`): cada civilización tiene tres, Saber, Misterio y Pacto. El culto SUSTITUYE a los dioses y bendiciones de antes.
// Para quién: quien ajuste el equilibrio o añada un culto. Módulo: Conquista · ciudad (datos puros, sin imports: `datos.js` los vuelca en EDIFICIOS, UNIDADES y ENTRENAMIENTO).
// Cómo se lee: se elige UNA vez, al llegar a la 2.ª edad, y no se deshace. Desde ahí:
//  - `bono[edad]`: lo que el culto suma al llegar a esa edad (claves de `bonoDe`, las mismas que las mejoras). Es ACUMULATIVO: en la 4.ª edad se tienen los tres.
//  - `edificios`: dos edificios propios (el primero desde la 2.ª edad; el segundo, desde la 3.ª). Solo los puede construir quien tiene ese culto.
//  - `soldados`: tres tipos de soldado propios, uno por edad (2.ª, 3.ª y 4.ª), que salen del primer edificio.
//  - `heroe`: uno solo vivo a la vez (2.ª edad), del primer edificio; potencia a los soldados que tiene cerca (aura).
//  - `criatura`: la criatura mítica o gigante (3.ª edad), una sola viva a la vez, del segundo edificio. (De momento ocupa UNA casilla: lo de 2×2 y 3×3 queda para más adelante.)
// Cifras de partida y sin probar. Los nombres propios de héroes y criaturas son propuestas inventadas inspiradas en figuras reales (sin contrastar, ver el diseño).
// `arte`: nombre del archivo en docs/arte-cultos/<dir>/ (lo recorta `tools/preparar-arte-cultos.py` a arte-comic/cultos/); null = sin dibujo todavía (se usa uno de sustitución).
// `tipo` de cada soldado: ver ARQUETIPOS (las cifras base y lo que lo hace distinto). `mas`: ajustes sueltos a esas cifras.

import { RITUALES_MEXICA } from './rituales-mexica.js';
import { TRANSFORMA } from './cultos-transforma.js';
import { vestirRoma } from './cultos-roma.js';
import { HABILIDADES_MEXICA } from './mejoras-mexica.js';

// Cifras base de cada arquetipo. `u`: campos sueltos de la unidad (reglas, montada, area…); `st`: las estadísticas.
export const ARQUETIPOS = {
  tropa:     { arma: ['hacha', 'Maza'], st: { pv: 20, fue: 6, def: 3, res: 1, vel: 5, mov: 4, alcance: 1 }, papel: ['Aguanta y protege', 'tiradores y obreros', 'tropa pesada y gigantes'], u: { reglas: 'triario' } },
  pesada:    { arma: ['hacha', 'Arma pesada'], st: { pv: 28, fue: 8, def: 4, res: 1, vel: 4, mov: 4, alcance: 1 }, papel: ['Élite cuerpo a cuerpo', 'casi todo cuerpo a cuerpo', 'tiradores y hechiceros'], u: { reglas: 'cuachic' } },
  tirador:   { arma: ['distancia', 'Arma de tiro'], st: { pv: 12, fue: 9, def: 1, res: 1, vel: 5, mov: 4, alcance: 4, alcanceMin: 2 }, papel: ['Hace daño a distancia', 'tropa suelta y obreros', 'jinetes que lo alcanzan'], u: { reglas: 'triario' } },
  hechicero: { arma: ['distancia', 'Hechizo'], st: { pv: 14, fue: 10, def: 1, res: 3, vel: 5, mov: 4, alcance: 4, alcanceMin: 2 }, papel: ['Daña a varios enemigos juntos', 'tropa agrupada', 'rápidas y jinetes'], u: { reglas: 'tlaloc', area: { radio: 1, fraccion: 0.6 } } },
  bestia:    { arma: ['hacha', 'Garras y fuerza'], st: { pv: 24, fue: 8, def: 2, res: 1, vel: 6, mov: 6, alcance: 1 }, papel: ['Rápida: da caza', 'tiradores y obreros', 'lanzas y proyectiles'], u: { reglas: 'jaguar', montada: true } },
  maquina:   { arma: ['hacha', 'Ariete o catapulta'], st: { pv: 30, fue: 9, def: 3, res: 1, vel: 3, mov: 3, alcance: 1 }, papel: ['Rompe edificios', 'edificios, torres y murallas', 'tropa que la rodea'], u: { reglas: 'triario', contraEdificios: 2 } },
  heroe:     { arma: ['hacha', 'Arma del héroe'], st: { pv: 46, fue: 10, def: 5, res: 3, vel: 5, mov: 5, alcance: 1 }, papel: ['Héroe: potencia a la tropa que tiene cerca', 'casi todo cuerpo a cuerpo', 'tiradores y asedio'], u: { reglas: 'cuachic', unico: true, heroe: true } },
  criatura:  { arma: ['hacha', 'Fuerza bruta'], st: { pv: 80, fue: 14, def: 5, res: 2, vel: 3, mov: 3, alcance: 1 }, papel: ['Gigante: aplasta lo pequeño', 'tropa suelta, obreros y edificios', 'hechiceros y asedio'], u: { reglas: 'cuachic', unico: true, criatura: true, contraEdificios: 1.5 } },
};
// Lo que sube el héroe a la tropa que tiene a `radio` casillas o menos (fuerza y defensa).
export const AURA_HEROE = { radio: 4, fue: 1, def: 1 };
// Cifras de coste y obra de lo que da cada culto (iguales para los doce: el equilibrio fino llega después).
export const COSTES_CULTO = {
  edificio: [{ coste: { madera: 60, piedra: 40 }, trabajo: 4 }, { coste: { madera: 80, piedra: 60 }, trabajo: 5 }],
  soldado: [{ coste: { comida: 60, madera: 10, mineral: 6 }, turnos: 2 }, { coste: { comida: 80, madera: 15, mineral: 15 }, turnos: 3 }, { coste: { comida: 115, madera: 20, mineral: 30 }, turnos: 3 }],
  heroe: { coste: { comida: 150, madera: 50, mineral: 40 }, turnos: 4 },
  criatura: { coste: { comida: 220, madera: 60, mineral: 80, favor: 80 }, turnos: 6 }, // el gigante: se paga con favor (el ritual corto) además de materiales
  pvEdificio: [[null, 44, 58, 76], [null, null, 62, 80]], defEdificio: [[null, 3, 4, 5], [null, null, 4, 5]],
};

// `papel` de cada edificio = qué dibujo de sustitución usa si no tiene arte propio (guerreros o templo).
export const CULTOS = {
  // ------------------------------------------------------------------ MEXICAS
  'mexica-saber': {
    civ: 'mexica', via: 'saber', dir: 'mexica-saber', nombre: 'Lago', lema: 'Vapor, bronce y agua',
    texto: 'Pocos soldados y caros, con alcance y armadura, y máquinas que rompen edificios. Lento al principio y muy fuerte contra defensas.',
    bono: { 2: { defensaSoldados: 1 }, 3: { fuerzaDist: 2, alcanceDist: 1 }, 4: { defensaSoldados: 1, fuerzaDist: 1, pvDefensas: 0.3 } },
    bonoTexto: { 2: 'Tus soldados aguantan más (+1 de defensa).', 3: 'Tus tiradores llegan más lejos y pegan más (+1 de alcance, +2 de fuerza).', 4: 'Más defensa y más fuerza de tiro; murallas y torres aguantan un 30 % más.' },
    edificios: [
      { clave: 'taller', nombre: 'Taller de ingenieros', edad: 2, arte: 'taller-de-ingenieros.webp', papel: 'guerreros', cuenta: 'Aquí se crean los soldados del Saber y el héroe: ingenieros-guerreros y máquinas.' },
      { clave: 'caldera', nombre: 'Caldera de vapor', edad: 3, arte: 'caldera-de-vapor.webp', papel: 'templo', cuenta: 'Aquí despierta el Cipactli de obsidiana y vapor.' },
    ],
    soldados: [
      { clave: 'acorazado', nombre: 'Guerrero acorazado de cuero', edad: 2, tipo: 'tropa', arma: 'Maza con refuerzos de bronce', arte: 'guerrero-acorazado-de-cuero.webp', mas: { def: 1, vel: -1 } },
      { clave: 'canonero', nombre: 'Cañonero de cerbatana', edad: 3, tipo: 'tirador', arma: 'Cerbatana a presión', arte: 'canonero-de-cerbatana.webp', mas: { alcance: 1 }, coste: { comida: 80, madera: 15, mineral: 15, favor: 6 } },
      { clave: 'ariete', nombre: 'Ariete de vapor', edad: 4, tipo: 'maquina', arma: 'Ariete de vapor', arte: 'ariete-de-vapor.webp', coste: { comida: 100, madera: 30, mineral: 30, favor: 20 } },
    ],
    heroe: { clave: 'heroe', nombre: 'Ixcuauhtli, ingeniero del lago', arte: 'heroe-ixcuauhtli-ingeniero-de-bronce.webp', arma: 'Brazo mecánico de bronce' },
    criatura: { clave: 'criatura', nombre: 'Cipactli de obsidiana y vapor', arte: 'cipactli-de-obsidiana-y-vapor-gigante.webp', arma: 'Mandíbulas de obsidiana' },
  },
  'mexica-misterio': {
    civ: 'mexica', via: 'misterio', dir: 'mexica-misterio', nombre: 'Nahual', lema: 'Animales, copal y plumas',
    texto: 'Tropa corriente más floja, pero hechiceros y bestias. Mucha magia contra tropa agrupada; débil si lo rodean.',
    bono: { 2: { fuerzaJinetes: 1, vistaTodo: 1 }, 3: { alcanceTlaloc: 1, fuerzaJinetes: 1 }, 4: { danoPct: 0.1, areaTlaloc: 1 } },
    bonoTexto: { 2: 'Tus jinetes y bestias pegan más (+1) y todo lo tuyo ve una casilla más lejos.', 3: 'Tus hechiceros llegan una casilla más lejos y tus bestias pegan más.', 4: 'Todos tus soldados pegan un 10 % más y el hechizo alcanza a más enemigos.' },
    edificios: [
      { clave: 'guarida', nombre: 'Guarida de fieras', edad: 2, arte: 'guarida-de-fieras.webp', papel: 'guerreros', cuenta: 'Aquí se crean las tropas del Misterio y el héroe: guerreros-animal y nahuales.' },
      { clave: 'circulo', nombre: 'Círculo de copal', edad: 3, arte: 'circulo-de-copal.webp', papel: 'templo', cuenta: 'Aquí baja la Serpiente Emplumada.' },
    ],
    soldados: [
      { clave: 'aguila', nombre: 'Guerrero águila', edad: 2, tipo: 'bestia', arma: 'Garras de águila', arte: 'aguila-guerrero.webp', mas: { fue: -1 } },
      { clave: 'nahual', nombre: 'Nahual hechicero', edad: 3, tipo: 'hechicero', arma: 'Hechizo del nahual', arte: 'nahual-hechicero.webp', coste: { comida: 80, madera: 15, mineral: 15, favor: 10 } },
      { clave: 'senor', nombre: 'Señor Jaguar', edad: 4, tipo: 'pesada', arma: 'Garras del jaguar', arte: 'senor-jaguar.webp', mas: { vel: 1 }, coste: { comida: 115, madera: 20, mineral: 30, favor: 15 } },
    ],
    heroe: { clave: 'heroe', nombre: 'Ixcuauhtli, el Nahual Mayor', arte: 'heroe-ixcuauhtli-nahual-mayor.webp', arma: 'Garras y plumas' },
    criatura: { clave: 'criatura', nombre: 'Serpiente Emplumada', arte: 'serpiente-emplumada-gigante.webp', arma: 'Colmillos de quetzal' },
  },
  'mexica-pacto': {
    civ: 'mexica', via: 'pacto', dir: 'mexica-pacto', nombre: 'Mictlán', lema: 'Huesos y almas',
    texto: 'Muchos soldados baratos y de hueso. Se alimenta de las bajas; flojo contra hechiceros de área.',
    bono: { 2: { fuerzaCuerpo: 1 }, 3: { fuerzaCuerpo: 1, entrenarSoldados: 0.15 }, 4: { danoPct: 0.12, defensaCuerpo: 1 } },
    bonoTexto: { 2: 'Tus soldados cuerpo a cuerpo pegan más (+1 de fuerza).', 3: 'Más fuerza y se entrenan un 15 % más rápido.', 4: 'Todos pegan un 12 % más y aguantan más cuerpo a cuerpo.' },
    edificios: [
      { clave: 'osario', nombre: 'Osario mayor', edad: 2, arte: 'osario-mayor.webp', papel: 'guerreros', cuenta: 'Aquí se crean los soldados de hueso y el héroe.' },
      { clave: 'fosa', nombre: 'Fosa común', edad: 3, arte: 'fosa-comun.webp', papel: 'templo', cuenta: 'Aquí se levanta el Gran Descarnado.' },
    ],
    soldados: [
      { clave: 'esqueleto', nombre: 'Esqueleto guerrero', edad: 2, tipo: 'tropa', arma: 'Maza de hueso', arte: 'esqueleto-guerrero.webp', mas: { pv: -4, vel: 1 }, coste: { comida: 45, madera: 10, mineral: 4 } },
      { clave: 'arquero', nombre: 'Arquero de hueso', edad: 3, tipo: 'tirador', arma: 'Arco de hueso', arte: 'arquero-de-hueso.webp', coste: { comida: 45, madera: 15, mineral: 15, favor: 4 } },
      { clave: 'jinete', nombre: 'Jinete de la Muerte', edad: 4, tipo: 'pesada', arma: 'Lanza de la Muerte', arte: 'jinete-de-la-muerte.webp', coste: { comida: 65, madera: 20, mineral: 30, favor: 8 } },
    ],
    heroe: { clave: 'heroe', nombre: 'Ixcuauhtli, Señor de los Muertos', arte: 'ixcuauhtli-senor-de-los-muertos.webp', arma: 'Cetro de huesos' },
    criatura: { clave: 'criatura', nombre: 'Gran Descarnado', arte: 'gran-descarnado-gigante.webp', arma: 'Columna de calaveras' },
  },
  // ------------------------------------------------------------------ JAPÓN
  'japon-saber': {
    civ: 'japon', via: 'saber', dir: 'japon/saber', nombre: 'Karakuri', lema: 'Relojería y pólvora',
    texto: 'Pocos soldados caros con alcance, muñecos mecánicos y asedio fuerte. Se juega con calma.',
    bono: { 2: { defensaSoldados: 1 }, 3: { fuerzaDist: 2, alcanceDist: 1 }, 4: { fuerzaDist: 1, defensaSoldados: 1, danoAtalaya: 2 } },
    bonoTexto: { 2: 'Tus soldados aguantan más (+1 de defensa).', 3: 'Tus arcabuceros llegan más lejos y pegan más.', 4: 'Más defensa y fuerza de tiro; tus torres hacen más daño.' },
    edificios: [
      { clave: 'taller', nombre: 'Taller del relojero', edad: 2, arte: 'taller-del-relojero.webp', papel: 'guerreros', cuenta: 'Aquí se crean los karakuri y el héroe.' },
      { clave: 'polvorin', nombre: 'Polvorín', edad: 3, arte: 'polvorin.webp', papel: 'templo', cuenta: 'Aquí se arma el Gran Karakuri.' },
    ],
    soldados: [
      { clave: 'ashigaru', nombre: 'Ashigaru con resortes', edad: 2, tipo: 'tropa', arma: 'Lanza con resorte', arte: 'ashigaru-con-resortes.webp', mas: { def: 1, vel: -1 } },
      { clave: 'karakuri_arquero', nombre: 'Karakuri arquero', edad: 3, tipo: 'tirador', arma: 'Arco de relojería', arte: 'karakuri-arquero.webp' },
      { clave: 'canon', nombre: 'Trabuquete karakuri', edad: 4, tipo: 'maquina', arma: 'Brazo de contrapeso', arte: 'trabuquete-karakuri.webp' }, // sustituye al Cañón de bambú (Higgsfield bloqueó su dibujo)
    ],
    heroe: { clave: 'heroe', nombre: 'Hyōga Munetsugu, señor de la relojería', arte: 'heroe-hyoga-relojeria.webp', arma: 'Arcabuz de repetición' },
    criatura: { clave: 'criatura', nombre: 'Gran Karakuri', arte: 'gran-karakuri.webp', arma: 'Puños de bronce' },
  },
  'japon-misterio': {
    civ: 'japon', via: 'misterio', dir: 'japon/misterio', nombre: 'Onmyōdō', lema: 'Papeles, espíritus y zorros',
    texto: 'Magia y criaturas, engaños. Débil contra jinetes que le llegan.',
    bono: { 2: { fuerzaJinetes: 1, vistaTodo: 1 }, 3: { alcanceTlaloc: 1, fuerzaJinetes: 1 }, 4: { danoPct: 0.1, areaTlaloc: 1 } },
    bonoTexto: { 2: 'Tus bestias pegan más y todo lo tuyo ve una casilla más lejos.', 3: 'Tus onmyōji llegan una casilla más lejos.', 4: 'Todos pegan un 10 % más y el hechizo alcanza a más enemigos.' },
    edificios: [
      { clave: 'guarida', nombre: 'Guarida de yōkai', edad: 2, arte: 'guarida-de-yokai.webp', papel: 'guerreros', cuenta: 'Aquí se crean las criaturas del onmyōdō y el héroe.' },
      { clave: 'torii', nombre: 'Torii de los espíritus', edad: 3, arte: 'torii-de-los-espiritus.webp', papel: 'templo', cuenta: 'Aquí baja el Dragón de las nubes.' },
    ],
    soldados: [
      { clave: 'monje', nombre: 'Monje con ofudas', edad: 2, tipo: 'tropa', arma: 'Talismanes de papel', arte: 'monje-guerrero-con-ofudas.webp' },
      { clave: 'onmyoji', nombre: 'Onmyōji', edad: 3, tipo: 'hechicero', arma: 'Shikigami de papel', arte: 'onmyoji.webp' },
      { clave: 'kitsune', nombre: 'Kitsune', edad: 4, tipo: 'bestia', arma: 'Fuego fatuo', arte: 'kitsune.webp', mas: { pv: 6 } },
    ],
    heroe: { clave: 'heroe', nombre: 'Hyōga Munetsugu, el Onmyōji', arte: 'heroe-hyoga-espiritus.webp', arma: 'Abanico de espíritus' },
    criatura: { clave: 'criatura', nombre: 'Dragón de las nubes', arte: 'dragon-de-las-nubes.webp', arma: 'Aliento de niebla' },
  },
  'japon-pacto': {
    civ: 'japon', via: 'pacto', dir: 'japon/pacto', nombre: 'Oni', lema: 'Banquete y saqueo',
    texto: 'Muchos soldados grandes y baratos; ataque constante. Débil si no sale a pelear.',
    bono: { 2: { fuerzaCuerpo: 1 }, 3: { fuerzaCuerpo: 1, entrenarSoldados: 0.15 }, 4: { danoPct: 0.12, defensaCuerpo: 1 } },
    bonoTexto: { 2: 'Tus soldados cuerpo a cuerpo pegan más.', 3: 'Más fuerza y se entrenan un 15 % más rápido.', 4: 'Todos pegan un 12 % más y aguantan más.' },
    edificios: [
      { clave: 'altar', nombre: 'Altar del oni', edad: 2, arte: 'altar-del-oni.webp', papel: 'guerreros', cuenta: 'Aquí se crean los oni y el héroe.' },
      { clave: 'cubil', nombre: 'Cubil de saqueo', edad: 3, arte: 'cubil-de-saqueo.webp', papel: 'templo', cuenta: 'Aquí se levanta el Rey Oni.' },
    ],
    soldados: [
      { clave: 'lancero', nombre: 'Oni lancero', edad: 2, tipo: 'tropa', arma: 'Lanza de hierro', arte: 'oni-lancero.webp', mas: { pv: 3, vel: -1 } },
      { clave: 'arquero', nombre: 'Oni arquero', edad: 3, tipo: 'tirador', arma: 'Arco de oni', arte: 'oni-arquero.webp' },
      { clave: 'kanabo', nombre: 'Oni con kanabō', edad: 4, tipo: 'pesada', arma: 'Kanabō de hierro', arte: 'oni-con-kanabo.webp' },
    ],
    heroe: { clave: 'heroe', nombre: 'Hyōga Munetsugu, el Señor Oni', arte: 'heroe-hyoga-oni.webp', arma: 'Garrote del señor oni' },
    criatura: { clave: 'criatura', nombre: 'Rey Oni', arte: 'rey-oni.webp', arma: 'Garrote y collar de cráneos' },
  },
  // ------------------------------------------------------------------ NÓRDICOS
  'nordicos-saber': {
    civ: 'nordicos', via: 'saber', dir: 'nordicos/saber', nombre: 'Fragua', lema: 'Hierro, carbón y vapor',
    texto: 'Pocos, caros y acorazados; asedio y máquinas. Lento. El carbón de la Carbonera mueve las máquinas.',
    ritual: { nombre: 'El Fuego Eterno', favor: 80, recursos: { mineral: 150 }, pulsos: 70, texto: 'La fragua se enciende y las armas brillan azules. Cuesta carbón y hierro, y dura más que los otros.' },
    conversion: { defensaSoldados: 1, alcanceDist: 1, pvDefensas: 0.15 }, // tropa con armadura completa, tiradores con más alcance y muros de hierro
    favorPorEdificio: 6, // la Carbonera y la Fragua sueltan carbón más deprisa que el resto
    mejoras: [ // se compran en los edificios del culto (edificio 0 = el primero, 1 = el segundo)
      { clave: 'aceros', edificio: 0, nombre: 'Aceros de la fragua', edad: 2, coste: { madera: 50, mineral: 40 }, turnos: 3, efecto: { defensaSoldados: 1 }, texto: 'Armaduras mejores: tus soldados reciben menos daño (+1 de defensa).' },
      { clave: 'mazos', edificio: 0, nombre: 'Mazos de forja', edad: 3, requiere: 'aceros', coste: { madera: 70, mineral: 70 }, turnos: 4, efecto: { fuerzaCuerpo: 1 }, texto: 'Los soldados cuerpo a cuerpo pegan más (+1 de fuerza).' },
      { clave: 'hornos', edificio: 1, nombre: 'Hornos reforzados', edad: 3, coste: { madera: 60, piedra: 60 }, turnos: 3, efecto: { pvEdificios: 0.1 }, texto: 'Tus edificios aguantan un 10 % más.' },
    ],
    bono: { 2: { defensaSoldados: 1 }, 3: { fuerzaDist: 2, alcanceDist: 1 }, 4: { defensaSoldados: 1, fuerzaDist: 1, pvDefensas: 0.3 } },
    bonoTexto: { 2: 'Tus soldados aguantan más (+1 de defensa).', 3: 'Tus ballesteros llegan más lejos y pegan más.', 4: 'Más defensa y fuerza de tiro; murallas y torres aguantan un 30 % más.' },
    edificios: [
      { clave: 'fragua', nombre: 'Fragua mayor', edad: 2, arte: 'fragua-mayor.webp', papel: 'guerreros', cuenta: 'Aquí se crean los soldados acorazados y el héroe.' },
      { clave: 'carbonera', nombre: 'Carbonera', edad: 3, arte: 'carbonera.webp', papel: 'templo', cuenta: 'Aquí se forja el Gólem de hierro.' },
    ],
    soldados: [
      { clave: 'lancero', nombre: 'Lancero con coraza', edad: 2, tipo: 'tropa', arma: 'Lanza con coraza', arte: 'lancero-con-coraza.webp', mas: { def: 1, vel: -1 } },
      { clave: 'ballestero', nombre: 'Ballestero', edad: 3, tipo: 'tirador', arma: 'Ballesta', arte: 'ballestero.webp', mas: { alcance: 1 } },
      { clave: 'ariete', nombre: 'Ariete de vapor', edad: 4, tipo: 'maquina', arma: 'Ariete de hierro', arte: 'ariete-de-vapor.webp', coste: { comida: 115, madera: 20, mineral: 30, favor: 20 } }, // las máquinas gastan carbón
    ],
    heroe: { clave: 'heroe', nombre: 'Sigrún Eldrdóttir, jarl de la fragua', arte: 'heroe-jarl-de-la-fragua.webp', arma: 'Mazo de forja' },
    criatura: { clave: 'criatura', nombre: 'Gólem de hierro forjado', arte: 'golem-de-hierro-forjado.webp', arma: 'Puños de hierro' },
  },
  'nordicos-misterio': {
    civ: 'nordicos', via: 'misterio', dir: 'nordicos/misterio', nombre: 'Völvas', lema: 'Runas, cuervos y aurora',
    texto: 'Criaturas y magia rúnica. Las runas pagan a las valquirias y a los guerreros lobo. Débil contra rápidas.',
    ritual: { nombre: 'El canto de la Völva', favor: 70, pulsos: 55, texto: 'Las runas se encienden una a una y la aurora cae sobre la ciudad. Cuesta runas; es el más corto.' },
    conversion: { vidaPct: 0.1, curaAlMatar: 0.1 }, // soldados con runas de protección y yelmos alados; quien mata, se cura
    favorPorEdificio: 5, // la Piedra rúnica talla runas sin parar
    mejoras: [
      { clave: 'proteccion', edificio: 0, nombre: 'Runas de protección', edad: 2, coste: { madera: 50, mineral: 40 }, turnos: 3, efecto: { defensaSoldados: 1 }, texto: 'Runas que desvían los golpes (+1 de defensa).' },
      { clave: 'furia', edificio: 0, nombre: 'Runas de furia', edad: 3, requiere: 'proteccion', coste: { madera: 70, mineral: 70 }, turnos: 4, efecto: { danoPct: 0.05 }, texto: 'Todos tus soldados pegan un 5 % más.' },
      { clave: 'plumas', edificio: 1, nombre: 'Plumas rúnicas', edad: 3, coste: { madera: 60, mineral: 50 }, turnos: 3, efecto: { fuerzaJinetes: 1 }, texto: 'Las valquirias pegan más (+1 de fuerza).' },
    ],
    bono: { 2: { fuerzaJinetes: 1, vistaTodo: 1 }, 3: { fuerzaJinetes: 1, defensaSoldados: 1 }, 4: { danoPct: 0.1, fuerzaJinetes: 1 } }, // (no hay hechicero en este culto: las claves de hechizo no servían)
    bonoTexto: { 2: 'Tus valquirias pegan más (+1) y todo lo tuyo ve una casilla más lejos.', 3: 'Tus valquirias pegan más y tus soldados aguantan más (+1 de defensa).', 4: 'Todos pegan un 10 % más y tus valquirias, algo más.' },
    edificios: [
      { clave: 'piedra', nombre: 'Piedra rúnica mayor', edad: 2, arte: 'piedra-runica-mayor.webp', papel: 'guerreros', cuenta: 'Aquí se crean las tropas rúnicas y el héroe.' },
      { clave: 'sala', nombre: 'Sala de las valquirias', edad: 3, arte: 'sala-de-las-valquirias.webp', papel: 'templo', cuenta: 'Aquí sale la Serpiente del Mundo.' },
    ],
    soldados: [
      { clave: 'lancero', nombre: 'Lancero rúnico', edad: 2, tipo: 'tropa', arma: 'Lanza rúnica', arte: 'lancero-runico.webp' },
      { clave: 'valquiria', nombre: 'Valquiria', edad: 3, tipo: 'bestia', arma: 'Lanza de valquiria', arte: 'valquiria.webp', mas: { pv: 4 }, coste: { comida: 80, madera: 15, mineral: 15, favor: 12 }, habilidad: { vision: 6 } }, // las criaturas gastan runas
      { clave: 'ulfhednar', nombre: 'Úlfhéðnar', edad: 4, tipo: 'pesada', arma: 'Hachas del guerrero lobo', arte: 'ulfhednar.webp', mas: { vel: 1 }, coste: { comida: 115, madera: 20, mineral: 30, favor: 20 }, habilidad: { sigilo: true } }, // el guerrero lobo acecha: nadie lo ve hasta que lo tiene encima (hasta que ataca)
    ],
    heroe: { clave: 'heroe', nombre: 'Sigrún Eldrdóttir, la Völva Mayor', arte: 'heroe-volva-mayor.webp', arma: 'Bastón de runas' },
    criatura: { clave: 'criatura', nombre: 'Serpiente del Mundo', arte: 'serpiente-del-mundo.webp', arma: 'Colmillos de Jörmungandr' },
  },
  'nordicos-pacto': {
    civ: 'nordicos', via: 'pacto', dir: 'nordicos/pacto', nombre: 'Invierno', lema: 'Escarcha y hielo',
    texto: 'Gente de escarcha: aguanta mucho. Fuerte al final, débil al principio. Los campos rinden menos; se vive de la pesca y del saqueo. Se pueden tener dos gigantes.',
    ritual: { nombre: 'La Llegada del Invierno', favor: 50, recursos: { mineral: 100, madera: 150 }, gente: 6, vuelven: 'alAcabar', pulsos: 60, texto: 'Cae la nieve. 6 aldeanos se quedan dentro del círculo y vuelven con ojos azules; si el rival derriba el círculo, se pierden.' },
    conversion: { danoPct: 0.15, entrenarSoldados: 0.15, comidaMilpaPct: -0.2, recogidaPesca: 0.5 }, // los campos se hielan (menos comida); se pesca bajo el hielo (más)
    favorPorEdificio: 4, favorPorBaja: 2, // el calor del hogar y el de las bajas (saqueo)
    mejoras: [
      { clave: 'escarcha', edificio: 0, nombre: 'Escarcha en las armas', edad: 2, coste: { madera: 50, mineral: 40 }, turnos: 3, efecto: { fuerzaCuerpo: 1 }, texto: 'Las armas heladas pegan más (+1 de fuerza cuerpo a cuerpo).' },
      { clave: 'pieles', edificio: 1, nombre: 'Pieles de oso', edad: 3, coste: { madera: 70, comida: 60 }, turnos: 3, efecto: { defensaCuerpo: 1 }, texto: 'El abrigo protege del golpe (+1 de defensa cuerpo a cuerpo).' },
      { clave: 'hogueras', edificio: 1, nombre: 'Hogueras grandes', edad: 4, requiere: 'pieles', coste: { madera: 90, comida: 80 }, turnos: 4, efecto: { curaCiudad: 1 }, texto: 'Los tuyos se curan más deprisa en la ciudad.' },
    ],
    bono: { 2: { fuerzaCuerpo: 1 }, 3: { fuerzaCuerpo: 1, entrenarSoldados: 0.15 }, 4: { danoPct: 0.12, defensaCuerpo: 1 } },
    bonoTexto: { 2: 'Tus soldados cuerpo a cuerpo pegan más.', 3: 'Más fuerza y se entrenan un 15 % más rápido.', 4: 'Todos pegan un 12 % más y aguantan más.' },
    edificios: [
      { clave: 'circulo', nombre: 'Círculo de hielo', edad: 2, arte: 'circulo-de-hielo.webp', papel: 'guerreros', cuenta: 'Aquí se crean los guerreros de escarcha y el héroe.' },
      { clave: 'hogar', nombre: 'Hogar de calor', edad: 3, arte: 'hogar-de-calor.webp', papel: 'templo', cuenta: 'Aquí se levanta el gigante de escarcha.' },
    ],
    soldados: [
      { clave: 'lancero', nombre: 'Lancero de escarcha', edad: 2, tipo: 'tropa', arma: 'Lanza helada', arte: 'lancero-de-escarcha.webp', mas: { pv: 4, vel: -1 } },
      { clave: 'arquero', nombre: 'Arquero de hielo', edad: 3, tipo: 'tirador', arma: 'Arco de hielo', arte: 'arquero-de-hielo.webp' },
      { clave: 'guerrero', nombre: 'Guerrero de escarcha', edad: 4, tipo: 'pesada', arma: 'Hacha de escarcha', arte: 'guerrero-de-escarcha.webp', coste: { comida: 115, madera: 20, mineral: 30, favor: 15 } }, // el fuego azul del hogar los mantiene en pie
    ],
    heroe: { clave: 'heroe', nombre: 'Sigrún Eldrdóttir, Reina del Invierno', arte: 'heroe-reina-del-invierno.webp', arma: 'Tacto de hielo' },
    criatura: { clave: 'criatura', nombre: 'Jötunn de escarcha', arte: 'jotun-gigante-de-hielo.webp', arma: 'Garrote de hielo', max: 2 }, // el Pacto del invierno puede tener dos gigantes
  },
  // ------------------------------------------------------------------ ROMA
  'roma-saber': {
    civ: 'roma', via: 'saber', dir: 'roma/saber', nombre: 'Acueducto', lema: 'Bronce, acueductos y vapor',
    texto: 'Pocos, caros, con máquinas; economía de bronce. Lento y fuerte contra defensas.',
    bono: { 2: { defensaSoldados: 1 }, 3: { fuerzaDist: 2, alcanceDist: 1 }, 4: { defensaSoldados: 1, fuerzaDist: 1, pvDefensas: 0.3 } },
    bonoTexto: { 2: 'Tus soldados aguantan más (+1 de defensa).', 3: 'Tus ballistarios llegan más lejos y pegan más.', 4: 'Más defensa y fuerza de tiro; murallas y torres aguantan un 30 % más.' },
    edificios: [
      { clave: 'acueducto', nombre: 'Gran Acueducto', edad: 2, arte: 'gran-acueducto.webp', papel: 'guerreros', cuenta: 'Aquí se crean los soldados de bronce y el héroe.' },
      { clave: 'fundicion', nombre: 'Fundición de bronce', edad: 3, arte: 'fundicion-de-bronce.webp', papel: 'templo', cuenta: 'Aquí se forja Talos, el gigante de bronce.' },
    ],
    soldados: [
      { clave: 'legionario', nombre: 'Legionario de bronce con vapor', edad: 2, tipo: 'tropa', arma: 'Gladio de bronce', arte: 'legionario-de-bronce-con-vapor.webp', mas: { def: 1, vel: -1 } },
      { clave: 'ballistario', nombre: 'Ballistario', edad: 3, tipo: 'tirador', arma: 'Ballista ligera', arte: 'ballistario.webp', mas: { alcance: 1 } },
      { clave: 'torre', nombre: 'Torre de asedio de vapor', edad: 4, tipo: 'maquina', arma: 'Ariete de la torre', arte: 'torre-de-asedio-de-vapor.webp' },
    ],
    heroe: { clave: 'heroe', nombre: 'Quinto Valerio Aquilino, ingeniero jefe', arte: 'heroe-arquimedes-maestro-ingeniero.webp', arma: 'Compás de bronce' },
    criatura: { clave: 'criatura', nombre: 'Talos, gigante de bronce', arte: 'talos-gigante-de-bronce.webp', arma: 'Puños de bronce' },
  },
  'roma-misterio': {
    civ: 'roma', via: 'misterio', dir: 'roma/misterio', nombre: 'Circe', lema: 'Hierbas, fieras y encantos',
    texto: 'Criaturas y hechiceras que cambian a los enemigos. Débil contra rápidas.',
    bono: { 2: { fuerzaJinetes: 1, vistaTodo: 1 }, 3: { alcanceTlaloc: 1, fuerzaJinetes: 1 }, 4: { danoPct: 0.1, areaTlaloc: 1 } },
    bonoTexto: { 2: 'Tus bestias pegan más y todo lo tuyo ve una casilla más lejos.', 3: 'Tus hechiceras llegan una casilla más lejos.', 4: 'Todos pegan un 10 % más y el hechizo alcanza a más enemigos.' },
    edificios: [
      { clave: 'jardin', nombre: 'Jardín de Circe', edad: 2, arte: 'jardin-de-circe.webp', papel: 'guerreros', cuenta: 'Aquí se crean las tropas encantadas y el héroe.' },
      { clave: 'prado', nombre: 'Prado de las bestias', edad: 3, arte: 'prado-de-las-bestias.webp', papel: 'templo', cuenta: 'Aquí se cría el grifo mayor.' },
    ],
    soldados: [
      { clave: 'lobo', nombre: 'Legionario con casco de lobo', edad: 2, tipo: 'tropa', arma: 'Gladio encantado', arte: 'legionario-con-casco-de-lobo.webp' },
      { clave: 'circe', nombre: 'Hechicera de Circe', edad: 3, tipo: 'hechicero', arma: 'Poción de Circe', arte: 'circe-hechicera.webp' },
      { clave: 'centauro', nombre: 'Centauro', edad: 4, tipo: 'bestia', arma: 'Lanza de centauro', arte: 'centauro.webp', mas: { pv: 6 } },
    ],
    heroe: { clave: 'heroe', nombre: 'Quinto Valerio Aquilino, el Oráculo del Bosque', arte: 'heroe-oraculo-del-bosque.webp', arma: 'Báculo de laurel' },
    criatura: { clave: 'criatura', nombre: 'Gran Grifo', arte: 'grifo.webp', arma: 'Garras de grifo' },
  },
  'roma-pacto': {
    civ: 'roma', via: 'pacto', dir: 'roma/pacto', nombre: 'Volcán', lema: 'Lava y roca',
    texto: 'Pocos y enormes, lentos. Fuerte en choque frontal, débil contra rápidas y hechiceros.',
    bono: { 2: { fuerzaCuerpo: 1 }, 3: { fuerzaCuerpo: 1, entrenarSoldados: 0.15 }, 4: { danoPct: 0.12, defensaCuerpo: 1 } },
    bonoTexto: { 2: 'Tus soldados cuerpo a cuerpo pegan más.', 3: 'Más fuerza y se entrenan un 15 % más rápido.', 4: 'Todos pegan un 12 % más y aguantan más.' },
    edificios: [
      { clave: 'grieta', nombre: 'Grieta del volcán', edad: 2, arte: 'grieta-del-volcan.webp', papel: 'guerreros', cuenta: 'Aquí se crean los cíclopes y el héroe.' },
      { clave: 'forja', nombre: 'Forja de los cíclopes', edad: 3, arte: 'forja-de-los-ciclopes.webp', papel: 'templo', cuenta: 'Aquí despierta la salamandra del Etna.' },
    ],
    soldados: [
      { clave: 'guerrero', nombre: 'Cíclope guerrero', edad: 2, tipo: 'tropa', arma: 'Maza de roca', arte: 'ciclope-guerrero.webp', mas: { pv: 6, fue: 1, vel: -1 }, coste: { comida: 75, madera: 10, mineral: 8 } },
      { clave: 'lanzarrocas', nombre: 'Cíclope lanzarrocas', edad: 3, tipo: 'tirador', arma: 'Rocas', arte: 'ciclope-lanzarrocas.webp', mas: { pv: 6 } },
      { clave: 'herrero', nombre: 'Cíclope herrero', edad: 4, tipo: 'pesada', arma: 'Martillo del volcán', arte: 'ciclope-herrero.webp' },
    ],
    heroe: { clave: 'heroe', nombre: 'Quinto Valerio Aquilino, el Cíclope General', arte: 'heroe-forjador-jefe-de-vulcano.webp', arma: 'Martillo de Vulcano' },
    criatura: { clave: 'criatura', nombre: 'Salamandra de lava del Etna', arte: 'salamandra-de-lava-del-etna.webp', arma: 'Mandíbulas de lava' },
  },
};

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Favor, ritual de conversión y gigantes (versión simple; cifras de ejemplo, se afinan al jugar)
// El «favor» es el recurso propio de cada culto (se muestra con su nombre: vapor, copal, almas…). Sube solo con los edificios del culto y, en los Pactos, con las bajas.
// El ritual de la 3.ª edad se hace en el edificio B del culto: cuesta favor, dura un rato y, si el rival derriba ese edificio antes de que acabe, se corta. Al acabar,
// la conversión da un extra permanente (`conversion`). Los gigantes (la criatura de cada culto) ocupan 2×2 (Pacto) o 3×3 (Saber y Misterio) en el dibujo y
// pegan a una casilla más de distancia; en el mapa de reglas siguen ocupando una casilla (el hueco de varias casillas llega en la fase 2).
export const RITUAL = { favorInicial: 0, conversion: { favor: 60, pulsos: 60 }, favorPorTurno: 4, // favor por turno de economía y por edificio del culto terminado
   favorPorBaja: 2, edadMinima: 3 };
const RECURSO_DEL_CULTO = {
  'mexica-saber': 'vapor', 'mexica-misterio': 'copal', 'mexica-pacto': 'almas', 'japon-saber': 'pólvora', 'japon-misterio': 'espíritu', 'japon-pacto': 'botín',
  'nordicos-saber': 'carbón', 'nordicos-misterio': 'runas', 'nordicos-pacto': 'calor', 'roma-saber': 'bronce', 'roma-misterio': 'hierbas', 'roma-pacto': 'roca ardiente',
};
const CONVERSION_DE_LA_VIA = { // lo que da la conversión (suma a lo del culto)
  saber: { defensaSoldados: 1, alcanceDist: 1 },
  misterio: { vidaPct: 0.1, curaAlMatar: 0.1 },
  pacto: { danoPct: 0.15, entrenarSoldados: 0.15 },
};
const TAM_DE_LA_VIA = { saber: 3, misterio: 3, pacto: 2 }; // casillas de lado del gigante en el dibujo
// Estilo de cada vía (cifras de ejemplo, se afinan al jugar): Saber = pocos, caros y resistentes, que tardan en salir; Misterio = el punto medio; Pacto = muchos, baratos y rápidos, pero frágiles.
export const ESTILO_DE_LA_VIA = { saber: { coste: 1.2, pv: 1.1, turnos: 1.15 }, misterio: { coste: 1, pv: 1, turnos: 1 }, pacto: { coste: 0.8, pv: 0.9, turnos: 0.85 } };
const RITUALES = { ...RITUALES_MEXICA }; // ritual propio de cada culto (coste, oficiantes, duración, conversión); el que no tiene usa el de la vía
for (const [id, c] of Object.entries(CULTOS)) { for (const s of c.soldados) { const h = HABILIDADES_MEXICA[`${id}:${s.clave}`]; if (h) s.habilidad = h; } c.estilo = ESTILO_DE_LA_VIA[c.via]; c.recurso = RECURSO_DEL_CULTO[id]; c.comoSeConsigue = COMO_SE_CONSIGUE[id]; c.yacimientos = FUENTES_DE_CULTO[id]; c.ritual = RITUALES[id] ?? c.ritual ?? null; c.conversion = RITUALES[id]?.conversion ?? c.conversion ?? CONVERSION_DE_LA_VIA[c.via]; c.tamGigante = TAM_DE_LA_VIA[c.via]; }
for (const [id, c] of Object.entries(CULTOS)) c.transforma = TRANSFORMA[id]; // lo que pasa a ser cada soldado y el obrero al acabar el ritual (ver transformacion.js)
aplicarJapon(CULTOS, COSTES_CULTO); // lo propio de Japón: ritual, conversión y uso del recurso (cultos-japon.js); va después del bucle de arriba para que mande su conversión
vestirRoma(CULTOS, COSTES_CULTO); // lo propio de Roma (ritual, conversión y gasto del recurso del culto): cultos-roma.js

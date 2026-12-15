// La transformación de la civilización al acabar el ritual (doc. `docs/TRANSFORMACION.md`). Datos puros, sin imports: `cultos-datos.js` los cuelga en `CULTOS[id].transforma`.
// Para quién: `transformacion.js` (las reglas), la pantalla (nombres y dibujos) y las pruebas.
// Cómo se lee: cada culto dice qué unidad de CULTO sustituye a cada soldado corriente (`soldados`: tipo base → clave del soldado del culto, la de `CULTOS[id].soldados[].clave`)
// y cómo se llama y se dibuja el obrero transformado (`aldeano`). Los obreros siguen siendo de tipo `aldeano` (toda la economía depende de eso): cambia su nombre y su dibujo.
// Héroes, gigantes, sacerdotes (curan) y ninja no se transforman. Solo hay unidades y dibujos que ya existen: donde falta uno, `arte: null` y el culto usa la unidad más parecida.
// `arte` del obrero: ruta relativa a `docs/arte-cultos/` (lámina original sin recortar).

// El papel de cada soldado corriente: decide a qué soldado del culto se parece más.
export const ROL_DE_BASE = {
  guerrero: 'tropa', guerrero_obs: 'tropa', ninja: 'tropa',
  cazador: 'tirador', lanzador: 'tirador',
  jaguar: 'bestia', jaguar_vet: 'bestia', aguila: 'bestia',
  cuachic: 'pesada', sacerdote_tlaloc: 'hechicero',
};
const por = (r) => Object.fromEntries(Object.entries(ROL_DE_BASE).map(([base, rol]) => [base, r[rol]]));

export const TRANSFORMA = {
  'mexica-saber': { aldeano: { nombre: 'Obrero con gafas de obsidiana', arte: null }, soldados: por({ tropa: 'acorazado', tirador: 'canonero', bestia: 'acorazado', pesada: 'acorazado', hechicero: 'canonero' }) },
  'mexica-misterio': { aldeano: { nombre: 'Obrero nahual', arte: 'mexica-misterio/piezas/obrero-nahual-4a-edad.webp' }, soldados: por({ tropa: 'aguila', tirador: 'nahual', bestia: 'aguila', pesada: 'senor', hechicero: 'nahual' }) },
  'mexica-pacto': { aldeano: { nombre: 'Obrero esqueleto', arte: 'mexica-pacto/piezas/obrero-esqueleto.webp' }, soldados: por({ tropa: 'esqueleto', tirador: 'arquero', bestia: 'jinete', pesada: 'jinete', hechicero: 'arquero' }) },
  'japon-saber': { aldeano: { nombre: 'Campesina mecánica', arte: 'japon/saber/campesina-mecanica.webp' }, soldados: por({ tropa: 'ashigaru', tirador: 'karakuri_arquero', bestia: 'ashigaru', pesada: 'ashigaru', hechicero: 'karakuri_arquero' }) },
  'japon-misterio': { aldeano: { nombre: 'Campesina de los kami', arte: 'japon/misterio/campesina-de-los-kami.webp' }, soldados: por({ tropa: 'monje', tirador: 'onmyoji', bestia: 'kitsune', pesada: 'monje', hechicero: 'onmyoji' }) },
  'japon-pacto': { aldeano: { nombre: 'Oni aldeano', arte: 'japon/pacto/oni-aldeano.webp' }, soldados: por({ tropa: 'lancero', tirador: 'arquero', bestia: 'kanabo', pesada: 'kanabo', hechicero: 'arquero' }) },
  'nordicos-saber': { aldeano: { nombre: 'Aldeano de la fragua', arte: null }, soldados: por({ tropa: 'lancero', tirador: 'ballestero', bestia: 'lancero', pesada: 'lancero', hechicero: 'ballestero' }) },
  'nordicos-misterio': { aldeano: { nombre: 'Aldeano rúnico', arte: null }, soldados: por({ tropa: 'lancero', tirador: 'lancero', bestia: 'valquiria', pesada: 'ulfhednar', hechicero: 'lancero' }) },
  'nordicos-pacto': { aldeano: { nombre: 'Aldeano de escarcha', arte: 'nordicos/pacto/aldeano-de-escarcha.webp' }, soldados: por({ tropa: 'lancero', tirador: 'arquero', bestia: 'guerrero', pesada: 'guerrero', hechicero: 'arquero' }) },
  'roma-saber': { aldeano: { nombre: 'Colono ingeniero', arte: 'roma/saber/colono-ingeniero.webp' }, soldados: por({ tropa: 'legionario', tirador: 'ballistario', bestia: 'legionario', pesada: 'legionario', hechicero: 'ballistario' }) },
  'roma-misterio': { aldeano: { nombre: 'Colono convertido en cerdo', arte: 'roma/misterio/unidades/colono-convertido-en-cerdo.webp' }, soldados: por({ tropa: 'lobo', tirador: 'circe', bestia: 'centauro', pesada: 'lobo', hechicero: 'circe' }) },
  'roma-pacto': { aldeano: { nombre: 'Cíclope aldeano', arte: 'roma/pacto/ciclope-aldeano.webp' }, soldados: por({ tropa: 'guerrero', tirador: 'lanzarrocas', bestia: 'herrero', pesada: 'herrero', hechicero: 'lanzarrocas' }) },
};

// Edificios transformados: por culto y por tipo de edificio (clave de EDIFICIOS), su nombre corto y su dibujo (ruta relativa a `arte-comic/`, la misma que en `catalogo-dibujos.js`: `transformado/<culto>/<tipo>.webp`).
// Están los más vistos (principal, casa, milpa, guerreros, atalaya, granero, lenera) y, de la segunda tanda, cantería, mina, mercado, templo, corral, puesto, dardos y molino; el resto (muros, puerta, corral de fieras, hechiceros…) sigue con su dibujo de siempre. Misma huella y proporciones que el original.
// Obreros: el dibujo recortado de los tres que faltaban está en `aldeano.figura` (ruta relativa a `arte-comic/`); los demás usan `aldeano.arte` (lámina de docs/arte-cultos/) o su figura ya recortada.
const NOMBRES_EDIFICIOS = {
  'mexica-saber': ['Templo de engranajes', 'Casa de vapor', 'Chinampa de bombeo', 'Arsenal de bronce', 'Atalaya de latón', 'Cuezcomate de latón', 'Aserradero de vapor'],
  'mexica-misterio': ['Templo nahual', 'Casa de los espíritus', 'Milpa espiritual', 'Casa de los nahuales', 'Atalaya de plumas', 'Cuezcomate de plumas', 'Leñera de plumas'],
  'mexica-pacto': ['Templo del Mictlán', 'Casa de huesos', 'Milpa de los muertos', 'Casa de calaveras', 'Atalaya de huesos', 'Osario', 'Leñera de huesos'],
  'japon-saber': ['Castillo de engranajes', 'Casa karakuri', 'Arrozal mecánico', 'Cuartel karakuri', 'Torre de relojería', 'Granero de engranajes', 'Aserradero mecánico'],
  'japon-misterio': ['Santuario de los kami', 'Casa de talismanes', 'Arrozal espiritual', 'Dojo onmyōdō', 'Torre de linternas', 'Granero del santuario', 'Leñera de talismanes'],
  'japon-pacto': ['Castillo oni', 'Casa oni', 'Arrozal de sangre', 'Cuartel oni', 'Torre del demonio', 'Granero oni', 'Leñera oni'],
  'nordicos-saber': ['Gran forja', 'Casa de la fragua', 'Campo de la fragua', 'Cuartel de hierro', 'Torre de forja', 'Granero de hierro', 'Aserradero de la fragua'],
  'nordicos-misterio': ['Gran sala rúnica', 'Casa rúnica', 'Campo de runas', 'Cuartel rúnico', 'Torre de runas', 'Granero rúnico', 'Leñera rúnica'],
  'nordicos-pacto': ['Gran sala helada', 'Casa de hielo', 'Campo helado', 'Cuartel de escarcha', 'Torre de hielo', 'Granero helado', 'Leñera helada'],
  'roma-saber': ['Foro de vapor', 'Domus de vapor', 'Campo regado', 'Cuartel de ingenieros', 'Torre de bronce', 'Horreum de bronce', 'Aserradero de vapor'],
  'roma-misterio': ['Templo de Circe', 'Casa de hiedra', 'Huerto de Circe', 'Cuartel de Circe', 'Torre de hiedra', 'Horreum de hiedra', 'Leñera de hiedra'],
  'roma-pacto': ['Forja del volcán', 'Casa de lava', 'Campo de ceniza', 'Cuartel cíclope', 'Torre de lava', 'Granero de ceniza', 'Leñera de brasas'],
};
// Segunda tanda (cantería, mina, mercado, templo, corral, puesto de caza, casa de dardos y molino): sus nombres, en el mismo orden que `TIPOS_2`.
const TIPOS_2 = ['canteria', 'mina', 'mercado', 'templo', 'corral', 'puesto', 'dardos', 'molino'];
const NOMBRES_EDIFICIOS_2 = {
  'mexica-saber': ['Cantería de vapor', 'Mina de engranajes', 'Mercado de latón', 'Templo de bronce', 'Corral de vapor', 'Puesto de caza de latón', 'Casa de dardos de vapor', 'Molino de vapor'],
  'mexica-misterio': ['Cantería de plumas', 'Mina de jade espiritual', 'Mercado de los nahuales', 'Templo de los espíritus', 'Corral de espíritus', 'Puesto de caza nahual', 'Casa de dardos de plumas', 'Molino espiritual'],
  'mexica-pacto': ['Cantería de huesos', 'Mina del Mictlán', 'Mercado de calaveras', 'Templo de huesos', 'Corral de huesos', 'Puesto de caza de huesos', 'Casa de dardos de huesos', 'Molino de huesos'],
  'japon-saber': ['Cantería karakuri', 'Mina de engranajes', 'Mercado de relojería', 'Santuario karakuri', 'Corral mecánico', 'Puesto de arqueros karakuri', 'Casa de tiro karakuri', 'Molino de engranajes'],
  'japon-misterio': ['Cantería de talismanes', 'Mina de los kami', 'Mercado de linternas', 'Torii de los kami', 'Corral de talismanes', 'Puesto de arqueros onmyōdō', 'Casa de tiro de talismanes', 'Molino del santuario'],
  'japon-pacto': ['Cantería oni', 'Mina oni', 'Mercado oni', 'Templo oni', 'Corral oni', 'Puesto de arqueros oni', 'Casa de tiro oni', 'Molino oni'],
  'nordicos-saber': ['Cantería de la fragua', 'Mina de hierro', 'Mercado de la fragua', 'Templo de la forja', 'Corral de hierro', 'Puesto de arqueros de hierro', 'Casa de tiro de hierro', 'Molino de la fragua'],
  'nordicos-misterio': ['Cantería rúnica', 'Mina rúnica', 'Mercado rúnico', 'Círculo de runas', 'Corral rúnico', 'Puesto de arqueros rúnico', 'Casa de tiro rúnica', 'Molino rúnico'],
  'nordicos-pacto': ['Cantería helada', 'Mina de hielo', 'Mercado helado', 'Círculo de hielo', 'Corral helado', 'Puesto de arqueros de hielo', 'Casa de tiro helada', 'Molino helado'],
  'roma-saber': ['Cantería de vapor', 'Mina de bronce', 'Mercado de vapor', 'Templo de bronce', 'Corral de vapor', 'Puesto de arqueros de vapor', 'Casa de tiro de vapor', 'Molino de vapor'],
  'roma-misterio': ['Cantería de hiedra', 'Mina de Circe', 'Mercado de hiedra', 'Templo de hiedra', 'Corral de Circe', 'Puesto de arqueros de hiedra', 'Casa de tiro de hiedra', 'Molino de hiedra'],
  'roma-pacto': ['Cantería de lava', 'Mina del volcán', 'Mercado de ceniza', 'Templo del cíclope', 'Corral de lava', 'Puesto de arqueros de lava', 'Casa de tiro de lava', 'Molino de lava'],
};
export const TIPOS_EDIFICIO_TRANSFORMADO = ['principal', 'casa', 'milpa', 'guerreros', 'atalaya', 'granero', 'lenera', ...TIPOS_2];
for (const [id, nombres] of Object.entries(NOMBRES_EDIFICIOS)) {
  nombres.push(...NOMBRES_EDIFICIOS_2[id]);
  TRANSFORMA[id].edificios = Object.fromEntries(TIPOS_EDIFICIO_TRANSFORMADO.map((tipo, i) => [tipo, { nombre: nombres[i], arte: `transformado/${id}/${tipo}.webp` }]));
}
// Los tres obreros que no tenían dibujo: figura ya recortada (con fondo transparente), ruta relativa a `arte-comic/`.
for (const id of ['mexica-saber', 'nordicos-saber', 'nordicos-misterio']) TRANSFORMA[id].aldeano.figura = `transformado/${id}/obrero.webp`;

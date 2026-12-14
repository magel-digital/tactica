// Lo propio de los tres cultos de Japón (doc. `docs/DISENO-CULTOS.md`, apartados 3.2 a 3.4): ritual de conversión, conversión, uso del recurso del culto y cifras de favor.
// Para quién: cultos-datos.js, que llama a `aplicarJapon` al final y deja los datos dentro de `CULTOS[id]`. Módulo: Conquista · ciudad (datos puros, sin imports).
// Cómo se lee, en cada culto:
//  - `ritual`: nombre, favor que cuesta, otros recursos (`coste`), pulsos que dura y la frase de la pantalla. Si el rival derriba el edificio del culto, se corta.
//  - `conversion`: lo que suma para siempre al acabar (claves de `bonoDe`). `conversionTexto`: lo mismo en una frase.
//  - `favorPorEdificio`: favor por turno y por edificio del culto terminado (el resto de cultos usa RITUAL.favorPorTurno). `favorPorBaja`: favor al matar un soldado. `favorPorDerribo`: favor al derribar un edificio.
//  - `usoRecurso`: lo que se paga con el recurso del culto (favor), por clave de soldado; y `usoTexto`, la frase.
// Cifras de partida y sin probar: se afinan al jugar. Versión simple: no se cuenta quién escribe los talismanes ni quién da cuerda (solo cae el ritual si cae el edificio).
export const JAPON = {
  'japon-saber': { // Karakuri: pólvora. Pocos, caros, con alcance; se juega con calma.
    ritual: { nombre: 'La Cuerda Mayor', favor: 70, coste: { madera: 150 }, pulsos: 70, texto: 'Engranajes y gongs: toda la ciudad da cuerda a un gran resorte. Cuesta pólvora y madera.' },
    conversion: { defensaSoldados: 1, alcanceDist: 1, danoAtalaya: 1, pvDefensas: 0.15 },
    conversionTexto: 'Armaduras laminadas (+1 de defensa), arcabuces con más alcance (+1) y torres y murallas más duras.',
    favorPorEdificio: 5, // el Polvorín fabrica pólvora
    usoRecurso: { karakuri_arquero: 15, canon: 30 }, // arcabuces y trabuquetes gastan pólvora al crearse
    usoTexto: 'La pólvora la fabrica el Polvorín. Los karakuri arqueros y los trabuquetes gastan pólvora al crearse.',
  },
  'japon-misterio': { // Onmyōdō: espíritu. Magia y criaturas, engaños.
    ritual: { nombre: 'La Danza de los Mil Papeles', favor: 60, coste: {}, pulsos: 55, texto: 'Miles de papeles vuelan y se pliegan en pájaros y zorros. Cuesta espíritu.' },
    conversion: { vidaPct: 0.1, curaAlMatar: 0.1, vistaTodo: 1, sigiloMenos: 1 },
    conversionTexto: 'Tus soldados tienen un 10 % más de vida, se curan al matar, todo lo tuyo ve una casilla más lejos y tus ninjas y kitsunes se esconden mejor (solo los ve quien está pegado).',
    favorPorEdificio: 5, // el Torii de los espíritus da espíritu, despacio
    usoRecurso: { onmyoji: 20, kitsune: 30 }, // los hechiceros y las criaturas gastan espíritu al crearse
    usoTexto: 'El espíritu lo da el Torii. Los onmyōji y las kitsune gastan espíritu al crearse.',
  },
  'japon-pacto': { // Oni: botín. Muchos, grandes y baratos; hay que salir a saquear.
    ritual: { nombre: 'El Banquete del Oni', favor: 60, coste: { comida: 200 }, pulsos: 50, texto: 'Un festín desmedido: los aldeanos se vuelven oni. Cuesta botín y comida.' },
    conversion: { danoPct: 0.15, entrenarSoldados: 0.15, botin: 4, comidaMilpaPct: -0.5 }, // los arrozales se secan: rinden la mitad
    conversionTexto: 'Pegas un 15 % más, tus oni se entrenan un 15 % más rápido y cada baja del rival te da comida y madera. Pero los arrozales se secan y rinden la mitad.',
    favorPorEdificio: 3, favorPorBaja: 3, favorPorDerribo: 10, // el botín no sale de los edificios propios: sale de matar y de saquear
    usoRecurso: { lancero: 6, arquero: 10, kanabo: 18 }, // la tropa de oni se paga también con botín
    usoTexto: 'El botín se gana matando soldados (+3) y derribando edificios (+10). Los oni se pagan con botín: hay que salir a saquear.',
  },
};

// Vuelca lo anterior en CULTOS. Los soldados que se pagan con el recurso del culto llevan su coste de siempre más `favor`.
export function aplicarJapon(CULTOS, COSTES_CULTO) {
  for (const [id, j] of Object.entries(JAPON)) {
    const c = CULTOS[id];
    const { usoRecurso, ...resto } = j;
    Object.assign(c, resto);
    c.soldados.forEach((s, i) => { if (usoRecurso[s.clave]) s.coste = { ...(s.coste ?? COSTES_CULTO.soldado[i].coste), favor: usoRecurso[s.clave] }; });
  }
}

// Habilidades especiales de las unidades de Japón (versión simple; se llama desde datos.js cuando ya existen las unidades).
// Kitsune (Onmyōdō): engaña, se esconde como un ninja pero mejor: solo la ve quien está pegado a ella (`sigiloRadio` 1), y al atacar queda a la vista menos tiempo.
export function habilidadesJapon(UNIDADES, ENTRENAMIENTO, CULTOS) {
  const k = UNIDADES.japon_misterio_kitsune;
  // Mejoras de unidades en el centro del culto: un soldado de la 2.ª edad se reentrena en el de la 3.ª, y ese en el de la 4.ª, a mitad de precio y de tiempo.
  for (const id of Object.keys(JAPON)) {
    const pre = id.replace('-', '_'), claves = CULTOS[id].soldados.map((s) => `${pre}_${s.clave}`);
    for (let i = 1; i < claves.length; i += 1) {
      const u = UNIDADES[claves[i]];
      u.reentrena = { de: claves[i - 1], coste: Object.fromEntries(Object.entries(u.coste).map(([r, n]) => [r, Math.max(1, Math.round(n / 2))])), turnos: Math.max(1, Math.round(u.turnos / 2)) };
      for (const fila of ENTRENAMIENTO[u.en] ?? []) if (fila.unidad === claves[i]) fila.reentrena = u.reentrena;
    }
  }
  if (k) { k.sigilo = true; k.sigiloRadio = 1; k.papel = { ...k.papel, rol: 'Se esconde y engaña: solo la ve quien está pegado a ella' }; }
}

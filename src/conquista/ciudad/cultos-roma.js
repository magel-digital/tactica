// Lo propio de los tres cultos de Roma (doc. `docs/DISENO-CULTOS.md`, apartado 5): ritual, conversión y usos del recurso del culto.
// Para quién: quien ajuste el equilibrio de Roma. Módulo: Conquista · ciudad (datos puros; `cultos-datos.js` llama a `vestirRoma` al final).
// Cómo se lee:
//  - `ritual`: lo que pide y lo que dura el ritual de la 3.ª edad. `favor` = recurso del culto (bronce, hierbas, roca ardiente); `coste` = recursos normales;
//    `oficiantes` = gente que lo lleva a cabo (se quedan en su sitio; si caen `corte` de ellos el ritual se rompe); `gente` = obreros que ENTRAN en el ritual y
//    desaparecen (se transforman); `dejaObreros` = cuántos obreros tiene que conservar quien lo hace. Siempre se rompe también si cae el escenario.
//  - `conversion`: el extra permanente al terminar (mismas claves que `bono`).
//  - `usos`: lo que cuesta en recurso del culto cada soldado (las máquinas gastan bronce, las hechiceras hierbas, los gigantes roca ardiente).
// Cifras de partida, sin equilibrar.
export const ROMA_CULTOS = {
  'roma-saber': {
    ritual: { nombre: 'La Inauguración del Acueducto', favor: 100, coste: { piedra: 300 }, oficiantes: { tipo: 'aldeano', n: 6, nombre: 'ingenieros' }, corte: 3, pulsos: 70,
      texto: 'Seis obreros operan las compuertas. Se rompe si cae el Acueducto o mueren 3 de los 6.' },
    conversion: { defensaSoldados: 1, alcanceDist: 1, pvDefensas: 0.15, pvEdificios: 0.05 },
    conversionTexto: 'Soldados con armadura de bronce (+1 de defensa), tiradores con +1 de alcance y murallas y torres más duras.',
    usos: [{ favor: 0 }, { favor: 10 }, { favor: 30 }], // legionario, ballistario, torre de asedio: las máquinas gastan bronce
    habilidades: [null, { vision: 7 }, { contraEdificios: 3 }], // el ballistario ve lejos (catalejo); la torre de asedio derriba edificios mucho más deprisa
    habilidadTexto: 'Ballistario: ve a 7 casillas. Torre de asedio: triple de daño a edificios.',
    mejoras: [
      { clave: 'bronce_pulido', nombre: 'Bronce pulido', en: 0, edad: 2, coste: { madera: 40, piedra: 30 }, turnos: 2, efecto: { defensaCuerpo: 1 }, texto: 'Los soldados cuerpo a cuerpo reciben menos daño (+1 de defensa).' },
      { clave: 'compas', nombre: 'Compás de precisión', en: 0, edad: 3, requiere: 'bronce_pulido', coste: { madera: 40, piedra: 40, mineral: 30 }, turnos: 3, efecto: { alcanceDist: 1, fuerzaDist: 1 }, texto: 'Los tiradores llegan una casilla más lejos y pegan más.' },
      { clave: 'hornos', nombre: 'Hornos de bronce', en: 1, edad: 3, coste: { madera: 50, piedra: 50, mineral: 40 }, turnos: 3, efecto: { pvDefensas: 0.2 }, texto: 'Murallas y torres aguantan un 20 % más.' },
    ],
    usoTexto: 'El bronce se gasta en el ritual, en los ballistarios (10) y en las torres de asedio (30).',
  },
  'roma-misterio': {
    ritual: { nombre: 'La Poción de Circe', favor: 80, coste: {}, oficiantes: { tipo: 'roma_misterio_circe', n: 4, nombre: 'hechiceras' }, corte: 3, pulsos: 60,
      texto: 'Cuatro hechiceras preparan la poción. Se rompe si cae el Jardín o mueren 3 de las 4.' },
    conversion: { vidaPct: 0.1, curaAlMatar: 0.15, fuerzaJinetes: 1 },
    conversionTexto: 'Soldados con un 10 % más de vida, que se curan al derribar a un enemigo, y bestias que pegan más.',
    usos: [{ favor: 0 }, { favor: 15 }, { favor: 10 }], // lobo, hechicera de Circe, centauro
    habilidades: [{ sigilo: true, vision: 6 }, { encanta: 6 }, null], // el lobo se esconde y ve lejos; la hechicera encanta: lo que toca pierde fuerza y anda más despacio un rato
    habilidadTexto: 'Legionario-lobo: se esconde y ve a 6 casillas. Hechicera: su poción debilita (−3 de fuerza, −1 de paso) unos segundos.',
    mejoras: [
      { clave: 'moly', nombre: 'Moly', en: 0, edad: 2, coste: { madera: 40, comida: 40 }, turnos: 2, efecto: { vidaPct: 0.1 }, texto: 'Tus soldados tienen un 10 % más de vida.' },
      { clave: 'pocion', nombre: 'Poción reforzada', en: 0, edad: 3, requiere: 'moly', coste: { madera: 40, comida: 40, mineral: 25 }, turnos: 3, efecto: { alcanceTlaloc: 1, fuerzaJinetes: 1 }, texto: 'Las hechiceras llegan una casilla más lejos y las bestias pegan más.' },
      { clave: 'manada', nombre: 'Manada de grifos', en: 1, edad: 3, coste: { madera: 50, comida: 60 }, turnos: 3, efecto: { vistaTodo: 1 }, texto: 'Todo lo tuyo ve una casilla más lejos.' },
    ],
    usoTexto: 'Las hierbas se gastan en el ritual, en las hechiceras (15) y en los centauros (10).',
  },
  'roma-pacto': {
    ritual: { nombre: 'El Despertar del Etna', favor: 60, coste: { piedra: 200, mineral: 200 }, gente: { n: 10, nombre: 'colonos' }, dejaObreros: 4, pulsos: 50,
      texto: 'Diez colonos entran en la grieta y salen cíclopes (dejan de ser obreros). Se rompe si cae la Grieta.' },
    conversion: { danoPct: 0.15, vidaPct: 0.15, defensaCuerpo: 1 },
    conversionTexto: 'Soldados enormes: un 15 % más de daño y de vida, y más defensa cuerpo a cuerpo.',
    usos: [{ favor: 0 }, { favor: 10 }, { favor: 25 }], // guerrero, lanzarrocas, herrero
    habilidades: [null, null, { contraEdificios: 2 }], // el cíclope herrero golpea edificios el doble
    habilidadTexto: 'Cíclope herrero: doble de daño a edificios.',
    mejoras: [
      { clave: 'roca_templada', nombre: 'Roca templada', en: 0, edad: 2, coste: { madera: 40, piedra: 30 }, turnos: 2, efecto: { fuerzaCuerpo: 1 }, texto: 'Los soldados cuerpo a cuerpo pegan más fuerte (+1).' },
      { clave: 'piel_lava', nombre: 'Piel de lava', en: 0, edad: 3, requiere: 'roca_templada', coste: { madera: 40, piedra: 40, mineral: 30 }, turnos: 3, efecto: { defensaCuerpo: 1, vidaPct: 0.1 }, texto: 'Más defensa y un 10 % más de vida.' },
      { clave: 'forja_ardiente', nombre: 'Forja ardiente', en: 1, edad: 3, coste: { madera: 50, piedra: 40, mineral: 40 }, turnos: 3, efecto: { danoPct: 0.08 }, texto: 'Todos tus soldados pegan un 8 % más.' },
    ],
    usoTexto: 'La roca ardiente se gasta en el ritual, en los lanzarrocas (10) y en los herreros (25); sube con las bajas.',
  },
};

// Pone lo de Roma en los cultos (la llama cultos-datos.js al final). `costes`: COSTES_CULTO. Los soldados siguen su coste normal y añaden el gasto de recurso del culto.
export function vestirRoma(CULTOS, costes) {
  for (const [id, r] of Object.entries(ROMA_CULTOS)) {
    const c = CULTOS[id];
    c.mejoras = r.mejoras; c.habilidadTexto = r.habilidadTexto;
    c.soldados.forEach((s, i) => { if (r.habilidades[i]) s.habilidad = r.habilidades[i]; });
    c.ritual = r.ritual; c.conversion = r.conversion; c.conversionTexto = r.conversionTexto; c.usoTexto = r.usoTexto;
    c.soldados.forEach((s, i) => { const f = r.usos[i]?.favor ?? 0; if (f) s.coste = { ...(s.coste ?? costes.soldado[i].coste), favor: f }; });
  }
}

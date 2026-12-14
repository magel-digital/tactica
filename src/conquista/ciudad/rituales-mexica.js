// Rituales y conversiones propios de los tres cultos mexicas (doc. `docs/DISENO-CULTOS.md`, 2.2 a 2.4). Datos puros, sin imports: `cultos-datos.js` los cuelga en `CULTOS[id].ritual`.
// Para quién: quien ajuste el equilibrio de los mexicas. Lo lee `ritual.js` (coste, oficiantes, duración, corte) y `estado.js` (`conversion` la suma `bonoDe`).
// Campos: `favor` (vapor, copal o almas), `recursos` (materiales extra), `gente` (obreros que se apartan para oficiar: los más cercanos al escenario),
// `vuelven` (si los oficiantes regresan al acabar o al cortarse; en el Pacto mueren), `pulsos` (duración), `reembolso` (parte del coste que se devuelve si el rival corta el ritual:
// el diseño dice que se pierde la mitad), `conversion` (extra permanente al acabar) y los textos de la pantalla.
// Simplificaciones de esta versión: el ritual se corta solo si cae el escenario (el diseño pide también matar a la mitad de los oficiantes); el Pacto pide 10 obreros, como el diseño (Magel aprobó retocar la prueba del ritual para darle obreros de sobra).
export const RITUALES_MEXICA = {
  'mexica-saber': {
    nombre: 'La Compuerta Mayor', favor: 60, recursos: { piedra: 200 }, gente: 6, visibles: true, vuelven: true, pulsos: 70, reembolso: 0.5,
    conversion: { defensaSoldados: 1, alcanceDist: 1, pvEdificios: 6 },
    resumen: 'El lago sube, los acueductos se llenan y el vapor sale por todas las chimeneas.',
    oficiantes: 'obreros en las palancas', conversionTexto: 'Murallas con esclusas (+6 de vida a los edificios), soldados con armadura (+1 de defensa) y tiradores que llegan más lejos (+1).',
  },
  'mexica-misterio': {
    nombre: 'La noche de los animales', favor: 80, recursos: {}, gente: 4, visibles: true, vuelven: true, pulsos: 60, reembolso: 0.5,
    conversion: { vidaPct: 0.1, curaAlMatar: 0.1, recogidaBosque: 1 },
    resumen: 'Cae la noche y los bailarines se vuelven jaguar, águila, serpiente y perro.',
    oficiantes: 'bailarines del círculo', conversionTexto: 'Tus unidades nacen con un 10 % más de vida, se curan un poco al matar y los bosques de copal dan más madera.',
  },
  'mexica-pacto': {
    nombre: 'La Ofrenda de los Diez', favor: 60, recursos: {}, gente: 10, visibles: true, vuelven: false, pulsos: 60, reembolso: 0.5,
    conversion: { danoPct: 0.15, entrenarSoldados: 0.15 },
    resumen: 'Los elegidos suben al osario y no bajan: salen de la tierra figuras de hueso con ojos de luz verde.',
    oficiantes: 'obreros ofrecidos', conversionTexto: 'Tus soldados pegan un 15 % más y se entrenan un 15 % más rápido.',
  },
};

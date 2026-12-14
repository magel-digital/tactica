// Bonificaciones de civilización (doc. `docs/BONIFICACIONES-CIVILIZACION.md`): cada civilización lleva una BASE desde el principio y elige UNA de 3 al pasar de la 1.ª a la 2.ª
// edad (tramo `t1`) y OTRA de 3 al pasar de la 3.ª a la 4.ª (tramo `t2`). Son siempre las mismas 3 por tramo. Cifras de partida: se afinan al jugar.
// Para quién: estado.js (`bonoDe` las suma), bonif-civ.js (elegir), la pantalla (cuadro «Nueva era») y las pruebas. Módulo: Conquista · ciudad (datos puros).
// `efecto` usa las mismas claves que las mejoras (`bonoDe`). Claves nuevas: poblacionCasa (población máxima más por cada casa), poblacionExtra (población máxima más, en total),
// rebajaSoldados (fracción menos de coste de soldado), botin (recursos que da matar un soldado), heroeFue (fuerza más del héroe), recogidaPesca (fracción más de la pesca).
// Lo que aún no se puede reproducir (andar por caminos de piedra, nieve, flechas que frenan escudos, cerca del agua) se aproxima con algo parecido y se dice en el `texto`.

const o = (id, nombre, texto, efecto, icono) => ({ id, nombre, texto, efecto, icono });

export const BONIF_CIV = {
  mexica: {
    base: o('chinampas', 'Chinampas', 'Los campos de comida dan un 15 % más.', { comidaMilpaPct: 0.15 }),
    t1: [
      o('calzadas-rapidas', 'Calzadas rápidas', 'Tus soldados y obreros andan un 10 % más deprisa.', { velSoldados: 0.1, velAldeanos: 0.1 }, 0),
      o('tributo', 'Tributo', 'Tus edificios terminados dan un poco de recursos sin parar.', { tributo: 1 }, 1),
      o('guerreros-aguila', 'Guerreros águila', 'Los soldados cuestan un 10 % menos.', { rebajaSoldados: 0.1 }, 2),
    ],
    t2: [
      o('gran-tenochtitlan', 'Gran Tenochtitlan', 'Cada casa da 5 de población máxima más.', { poblacionCasa: 5 }, 3),
      o('flechas-obsidiana', 'Flechas de obsidiana', 'Tus tiradores hacen 1 de daño más.', { fuerzaDist: 1 }, 4),
      o('dique-mayor', 'Dique mayor', 'Tus edificios aguantan un 20 % más.', { pvEdificios: 0.2 }, 5),
    ],
  },
  japon: {
    base: o('disciplina-clan', 'Disciplina del clan', 'Los soldados se entrenan un 10 % más deprisa.', { entrenarSoldados: 0.1 }),
    t1: [
      o('arroz-abundante', 'Arroz abundante', 'Los arrozales dan un 15 % más.', { comidaMilpaPct: 0.15 }, 0),
      o('caminos-shogun', 'Caminos del shōgun', 'Tus soldados y obreros andan un 15 % más deprisa.', { velSoldados: 0.15, velAldeanos: 0.15 }, 1),
      o('herreria-katanas', 'Herrería de katanas', 'Los soldados cuestan un 10 % menos.', { rebajaSoldados: 0.1 }, 2),
    ],
    t2: [
      o('castillo-fortificado', 'Castillo fortificado', 'Muros y torres aguantan un 25 % más.', { pvDefensas: 0.25 }, 3),
      o('ejercito-ashigaru', 'Ejército de ashigaru', 'Puedes tener 5 de población más.', { poblacionExtra: 5 }, 4),
      o('honor-samurai', 'Honor del samurái', 'Tu héroe pega 2 más.', { heroeFue: 2 }, 5),
    ],
  },
  nordicos: {
    base: o('hermandad-drakkar', 'Hermandad del drakkar', 'La madera y el hierro se recogen un 10 % más.', { recogidaBosque: 0.1, recogidaMineral: 0.1 }),
    t1: [
      o('pesca-altura', 'Pesca de altura', 'La pesca da un 20 % más.', { recogidaPesca: 0.2 }, 0),
      o('saqueo', 'Saqueo', 'Matar a un soldado enemigo da 4 de comida y 4 de madera.', { botin: 4 }, 1),
      o('hachas-afiladas', 'Hachas afiladas', 'Tus soldados de cuerpo a cuerpo pegan 1 más.', { fuerzaCuerpo: 1 }, 2),
    ],
    t2: [
      o('salon-jarl', 'Salón del jarl', 'Puedes tener 5 de población más.', { poblacionExtra: 5 }, 3),
      o('invierno-curtido', 'Invierno curtido', 'Tus soldados aguantan más: 1 de defensa (la nieve que no frena llega en la fase 2).', { defensaSoldados: 1 }, 4),
      o('valhalla', 'Valhalla', 'Quien mata a un soldado enemigo se cura un 10 % de su vida.', { curaAlMatar: 0.1 }, 5),
    ],
  },
  roma: {
    base: o('disciplina-legion', 'Disciplina de la legión', 'Los soldados tienen un 10 % más de vida.', { vidaPct: 0.1 }),
    t1: [
      o('calzadas-romanas', 'Calzadas romanas', 'Tus soldados y obreros andan un 15 % más deprisa.', { velSoldados: 0.15, velAldeanos: 0.15 }, 0),
      o('foro-comercial', 'Foro comercial', 'El mineral y la piedra se recogen un 15 % más.', { recogidaMineral: 0.15, recogidaCantera: 0.15 }, 1),
      o('castra', 'Castra', 'Los soldados cuestan un 15 % menos.', { rebajaSoldados: 0.15 }, 2),
    ],
    t2: [
      o('acueductos', 'Acueductos', 'Puedes tener 5 de población más y la comida da un 10 % más.', { poblacionExtra: 5, recogidaComida: 0.1 }, 3),
      o('testudo', 'Testudo', 'Tus soldados tienen 1 de defensa más (los escudos contra flechas llegan más adelante).', { defensaSoldados: 1 }, 4),
      o('triunfo', 'Triunfo', 'Matar a un soldado enemigo da 6 de comida y 6 de madera.', { botin: 6 }, 5),
    ],
  },
};

// Las edades en que se elige: el tramo `t1` al llegar a la 2.ª y el `t2` al llegar a la 4.ª.
export const EDAD_DEL_TRAMO = { t1: 2, t2: 4 };
export const TRAMOS = ['t1', 't2'];
// El objeto bonificación (base o elegida) por id dentro de una civilización, o null.
export const bonifPorId = (civ, id) => { const c = BONIF_CIV[civ]; if (!c) return null; if (c.base.id === id) return c.base; return [...c.t1, ...c.t2].find((b) => b.id === id) ?? null; };

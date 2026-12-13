// Evolución de las unidades: veteranía (Roma), capturas (mexicas), subidas de rango
// y el límite de un mítico por bando.
// Para quién: partida.js (lo llama después de cada combate). La pantalla solo lee los sucesos.
// Módulo: núcleo (reglas). REGLAS.md apartado 7; REGLAS-2.md apartado 5 (+1 RES por subida de rango).

import { EVOLUCION, UNIDADES } from './datos.js';
import { unidadPorId } from './estado.js';

// Suma la veteranía de un ataque de Roma: +1 por atacar, +2 más si derriba al rival.
// Solo cuenta cuando la unidad ataca (no cuando contraataca). Devuelve los sucesos de evolución.
export function registrarAtaque(estado, atacanteId, derribo) {
  const u = unidadPorId(estado, atacanteId);
  if (u.bando !== 'romanos') return [];
  u.veteranía += EVOLUCION.veteraniaPorAtaque + (derribo ? EVOLUCION.veteraniaPorDerribo : 0);
  return comprobarEvolucion(estado, atacanteId);
}

// Suma una captura a una unidad mexica. Devuelve los sucesos de evolución.
export function registrarCaptura(estado, capturadorId) {
  const u = unidadPorId(estado, capturadorId);
  u.capturas += 1;
  return comprobarEvolucion(estado, capturadorId);
}

// Puntos que cuentan para subir: veteranía en Roma, capturas en los mexicas.
function puntosDe(unidad) {
  return unidad.bando === 'romanos' ? unidad.veteranía : unidad.capturas;
}

// ¿Ya hay un mítico (rango 3) en ese bando?
export function hayMiticoEnBando(estado, bando) {
  return estado.unidades.filter((o) => o.bando === bando && o.rango === 3).length >=
    EVOLUCION.miticosPorBando;
}

// Sube de rango todas las veces que corresponda (de 1 a 2 y de 2 a 3 si cumple).
// Devuelve la lista de sucesos 'subio_rango'.
export function comprobarEvolucion(estado, unidadId) {
  const u = unidadPorId(estado, unidadId);
  const umbral = EVOLUCION.umbrales[u.bando];
  const sucesos = [];

  if (u.rango === 1 && puntosDe(u) >= umbral.rango2) {
    aplicarRango(u, 2, sucesos);
  }
  const datosRango3 = UNIDADES[u.tipo].evolucion.rango3;
  if (u.rango === 2 && datosRango3 && puntosDe(u) >= umbral.rango3 &&
      !hayMiticoEnBando(estado, u.bando)) {
    aplicarRango(u, 3, sucesos);
  }
  return sucesos;
}

// Aplica la subida de rango: mejoras, cambio de nombre y 5 PV recuperados (sin pasar del máximo). La usan la evolución
// clásica (veteranía y capturas) y la del reglamento campaña (objeto de evolución, niveles.js). En campaña, los magos
// (los que llevan MAG) suman la FUE de la mejora también a su MAG: «+2 FUE o MAG» (REGLAS-3 apartado 3.4).
export function aplicarRango(u, rango, sucesos) {
  const datos = UNIDADES[u.tipo].evolucion;
  if (rango === 2) {
    u.pvMax += EVOLUCION.rango2.pvMax;
    u.fue += EVOLUCION.rango2.fue;
    if (u.mag !== undefined && u.arma.categoria === 'magia') u.mag += EVOLUCION.rango2.fue;
    u.def += EVOLUCION.rango2.def;
    u.vel += EVOLUCION.rango2.vel;
    u.nombre = datos.rango2;
  } else {
    const m = datos.rango3;
    u.pvMax += m.pvMax;
    u.fue += m.fue;
    u.def += m.def;
    u.vel += m.vel;
    u.mov += m.mov || 0;
    if (m.costeBosque !== undefined) u.costeBosque = m.costeBosque;
    u.nombre = m.nombre;
  }
  // Cada subida de rango suma RES (REGLAS-2 apartado 5), además de lo anterior.
  u.res += EVOLUCION.resPorRango;
  u.rango = rango;
  u.pv = Math.min(u.pvMax, u.pv + EVOLUCION.recuperacionPorRango);
  sucesos.push({
    tipo: 'subio_rango',
    unidadId: u.id,
    rango,
    nombre: u.nombre,
    pv: u.pv,
    pvMax: u.pvMax,
  });
}

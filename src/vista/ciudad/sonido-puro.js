// Lógica del sonido sin navegador: qué sonido corresponde a cada suceso, qué pista de música toca, cuántos sonidos a la vez, y los ajustes guardados.
// Para quién: quien mantiene el juego. Módulo: Conquista · ciudad (sonido, parte pura; la parte con Web Audio está en sonido.js).
// Idea: pocos sonidos y discretos. Cada sonido tiene un «nivel» (1 importante, 2 útil, 3 de adorno), una pausa mínima entre repeticiones y un volumen propio.

// dur = segundos que dura (para contar los simultáneos), vol = volumen relativo, gap = pausa mínima entre dos iguales (ms), nivel = 1 importante · 2 útil · 3 adorno.
export const CATALOGO = {
  clic: { dur: 0.08, vol: 0.5, gap: 160, nivel: 2 },
  seleccionar: { dur: 0.14, vol: 0.5, gap: 250, nivel: 3 },
  orden: { dur: 0.12, vol: 0.5, gap: 700, nivel: 3 },
  obra: { dur: 0.55, vol: 0.7, gap: 1500, nivel: 2 },
  obraLista: { dur: 0.9, vol: 0.8, gap: 1500, nivel: 2 },
  hacha: { dur: 0.3, vol: 0.55, gap: 2500, nivel: 3 },
  picar: { dur: 0.25, vol: 0.5, gap: 2500, nivel: 3 },
  cosecha: { dur: 0.35, vol: 0.5, gap: 2500, nivel: 3 },
  mina: { dur: 0.35, vol: 0.5, gap: 2500, nivel: 3 },
  lista: { dur: 1.0, vol: 0.7, gap: 1200, nivel: 2 },
  espada: { dur: 0.3, vol: 0.55, gap: 3000, nivel: 3 },
  flecha: { dur: 0.35, vol: 0.5, gap: 3000, nivel: 3 },
  impacto: { dur: 0.25, vol: 0.6, gap: 3000, nivel: 3 },
  destruido: { dur: 1.0, vol: 0.8, gap: 2500, nivel: 2 },
  edad: { dur: 1.9, vol: 0.9, gap: 4000, nivel: 1 },
  aviso: { dur: 0.8, vol: 0.85, gap: 8000, nivel: 1 },
  error: { dur: 0.28, vol: 0.55, gap: 600, nivel: 2 },
  insuficiente: { dur: 0.35, vol: 0.55, gap: 800, nivel: 2 },
  ritual: { dur: 2.2, vol: 0.8, gap: 4000, nivel: 1 },
  ritualCancelado: { dur: 0.8, vol: 0.7, gap: 3000, nivel: 1 },
  transformacion: { dur: 3.2, vol: 1, gap: 6000, nivel: 1 },
  onda: { dur: 3.3, vol: 0.55, gap: 6000, nivel: 2 }, // la onda que cambia el suelo al transformarse (grave que crece, aire que barre y un brillo final); suena con «suave»
};
export const NOMBRES_SONIDO = Object.keys(CATALOGO);

// Los tres modos de «Sonido»: completo = todo; suave = solo lo importante y lo útil, más bajo y más espaciado; apagado = nada.
export const MODOS = {
  completo: { maxNivel: 3, volumen: 1, gap: 1 },
  suave: { maxNivel: 2, volumen: 0.75, gap: 1.6 },
  apagado: { maxNivel: 0, volumen: 0, gap: 1 },
};
export const MAX_SIMULTANEOS = 3;
export const PAUSA_GLOBAL_MS = 70; // entre dos sonidos cualesquiera

// ---------------------------------------------------------------------------------------------------------------------------------------------
// Qué sonido hace cada suceso (null = ninguno). J = el bando del jugador. Solo se suena lo que es tuyo o te afecta.
// ---------------------------------------------------------------------------------------------------------------------------------------------
const MENSAJE_FALTA = /recurso|falta|no tienes|no hay suficiente|cuesta|insuficiente|poblaci/i;
const dueno = (estado, clase, id) => (clase === 'edificio' ? estado?.edificios : estado?.unidades)?.find((x) => x.id === id)?.bando ?? null;
const SONIDO_DE_RECURSO = { madera: 'hacha', piedra: 'picar', comida: 'cosecha', mineral: 'mina' };

export function sonidoDeSuceso(s, estado, J) {
  if (!s || typeof s !== 'object') return null;
  switch (s.tipo) {
    case 'construir': return s.bando === J ? 'obra' : null;
    case 'desmantela': return s.bando === J ? 'obra' : null;
    case 'crear': case 'entrenar': case 'investigar': return s.bando === J ? 'orden' : null;
    case 'destino': return s.bando === J ? 'orden' : null;
    case 'ataque': {
      const distancia = Array.isArray(s.desde) && Array.isArray(s.hacia) ? Math.abs(s.desde[0] - s.hacia[0]) + Math.abs(s.desde[1] - s.hacia[1]) : 1;
      if (s.bando !== J && s.objetivo && dueno(estado, s.objetivo.clase, s.objetivo.id) === J) return 'aviso'; // te atacan
      if (distancia > 1) return 'flecha';
      return s.bando === J ? 'espada' : 'impacto';
    }
    case 'cae': return 'destruido';
    case 'rayo': case 'trueno': return 'impacto';
    case 'ritual': {
      if (s.bando !== J) return null;
      if (s.estado === 'empieza') return 'ritual';
      if (s.estado === 'cancelado' || s.estado === 'cortado') return 'ritualCancelado';
      if (s.estado === 'termina') return s.forma ? 'transformacion' : null;
      return null;
    }
    case 'inicio-de-turno': return s.resumen?.edadNueva && s.bando === J ? 'edad' : null;
    default: return null; // mover, esperar, reunion, ayudar, cancelar, deshacer, comerciar, avanzar, fin-de-partida…: en silencio
  }
}

// Lo que añade un pulso entero (r = resultado de avanzarPulso): recogidas, obras y unidades nuevas, edad nueva. `antes` = { edificios:Set, unidades:Set } de lo que había.
// Devuelve nombres sin repetir y como mucho 3 por pulso, los importantes primero. `visible(f,c)` dice si algo se ve (por defecto sí).
export function sonidosDePulso(r, estado, J, antes = null, visible = () => true) {
  const out = [];
  const poner = (n) => { if (n && !out.includes(n)) out.push(n); };
  for (const s of r?.sucesos ?? []) {
    if (s.tipo === 'ataque' && s.bando !== J && !visible(s.desde?.[0], s.desde?.[1]) && !visible(s.hacia?.[0], s.hacia?.[1])) continue; // pelea del rival en la niebla
    if ((s.tipo === 'cae' || s.tipo === 'ataque') && s.fila != null && s.bando !== J && !visible(s.fila, s.columna)) continue;
    poner(sonidoDeSuceso(s, estado, J));
  }
  const mio = r?.resumenes?.[J];
  if (mio?.edadNueva) poner('edad');
  if (antes && estado) {
    if (estado.edificios.some((e) => e.bando === J && e.terminado && antes.edificios && !antes.edificios.has(e.id))) poner('obraLista');
    if (estado.unidades.some((u) => u.bando === J && antes.unidades && !antes.unidades.has(u.id))) poner('lista');
  }
  if (mio?.mejoras?.length) poner('lista');
  for (const g of mio?.recogidas ?? []) { if (visible(g.fila, g.columna)) { poner(SONIDO_DE_RECURSO[g.recurso]); break; } } // solo la primera recogida visible: un obrero cualquiera, no todos
  for (const b of Object.keys(r?.resumenes ?? {})) for (const d of r.resumenes[b].disparos ?? []) { if (visible(d.hacia[0], d.hacia[1])) { poner('flecha'); break; } }
  const prioridad = (n) => CATALOGO[n]?.nivel ?? 9;
  return out.sort((a, b) => prioridad(a) - prioridad(b)).slice(0, 3);
}

// Sonido de un error de orden (el texto que sale en el aviso): «no hay recursos» suena distinto del resto de fallos.
export const sonidoDeError = (mensaje) => (MENSAJE_FALTA.test(String(mensaje ?? '')) ? 'insuficiente' : 'error');

// ---------------------------------------------------------------------------------------------------------------------------------------------
// Límite de sonidos a la vez y pausa mínima entre repeticiones. `intentar` dice si suena ahora (y lo apunta); ahora = milisegundos del reloj.
// ---------------------------------------------------------------------------------------------------------------------------------------------
export function crearLimitador({ maxSimultaneos = MAX_SIMULTANEOS, pausaGlobal = PAUSA_GLOBAL_MS } = {}) {
  const ultimo = new Map(); // nombre -> cuándo sonó por última vez
  let ultimoGlobal = -Infinity;
  let fines = []; // cuándo acaba cada sonido que suena
  return {
    intentar(nombre, ahora, modo = 'completo') {
      const def = CATALOGO[nombre], m = MODOS[modo];
      if (!def || !m || def.nivel > m.maxNivel) return false;
      fines = fines.filter((f) => f > ahora);
      if (fines.length >= maxSimultaneos && def.nivel > 1) return false; // los importantes (nivel 1) pasan siempre, hasta el doble del límite
      if (fines.length >= maxSimultaneos * 2) return false;
      if (ahora - ultimoGlobal < pausaGlobal && def.nivel > 2) return false; // la pausa entre sonidos distintos solo frena los de adorno
      if (ahora - (ultimo.get(nombre) ?? -Infinity) < def.gap * m.gap) return false;
      ultimo.set(nombre, ahora); ultimoGlobal = ahora; fines.push(ahora + def.dur * 1000);
      return true;
    },
    activos: (ahora) => fines.filter((f) => f > ahora).length,
    reiniciar() { ultimo.clear(); fines = []; ultimoGlobal = -Infinity; },
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------------------
// Música: qué pista toca. Primero la de la rama (la forma tras la transformación, p. ej. 'roma-pacto'), si no la de la civilización, si no ninguna.
// `disponibles` = MUSICA_DISPONIBLE (lo que existe de verdad).
// ---------------------------------------------------------------------------------------------------------------------------------------------
export function pistaDeMusica(estado, J, disponibles = []) {
  if (!estado) return null;
  const lista = Array.isArray(disponibles) ? disponibles : [];
  const forma = estado.jugadores?.[J]?.forma ?? null;
  if (forma && lista.includes(forma)) return forma;
  const civ = estado.civs?.[J] ?? 'mexica';
  return lista.includes(civ) ? civ : null;
}

// ---------------------------------------------------------------------------------------------------------------------------------------------
// Música de combate y bucle. Pura, sin navegador: el reproductor (sonido.js) solo ejecuta lo que estas funciones deciden.
// ---------------------------------------------------------------------------------------------------------------------------------------------
export const PISTA_COMBATE = 'combate';
export const PLAZO_COMBATE_S = 25; // sin un nuevo ataque durante tanto tiempo, vuelve la pista normal
export const FUNDIDO_COMBATE_S = 1.5; // fundido cruzado entre la pista normal y la de combate
export const SOLAPE_BUCLE_S = 1.5; // el siguiente trozo del bucle empieza tanto antes del final del actual

// ¿Este suceso es «te atacan»? Es el mismo que hace sonar el aviso.
export const esAtaqueAlJugador = (s, estado, J) => sonidoDeSuceso(s, estado, J) === 'aviso';

// Qué pista debe sonar ahora. `base` = pista de rama o civilización (pistaDeMusica), `ahora` y `ultimoAtaque` en milisegundos del mismo reloj
// (ultimoAtaque null = nunca). Música silenciada o a volumen 0 = ninguna (y entonces no se descarga nada). Solo ids de `disponibles`.
export function pistaSegunEstado({ base = null, ahora = 0, ultimoAtaque = null, disponibles = [], ajustes = AJUSTES_POR_DEFECTO } = {}) {
  const lista = Array.isArray(disponibles) ? disponibles : [];
  if (!ajustes || !ajustes.musicaOn || !(ajustes.vMusica > 0)) return null;
  if (ultimoAtaque != null && ahora - ultimoAtaque < PLAZO_COMBATE_S * 1000 && lista.includes(PISTA_COMBATE)) return PISTA_COMBATE;
  return base && lista.includes(base) ? base : null;
}

// Curva de un fundido de potencia constante (para que al cruzar dos pistas no se note un bajón de volumen): n puntos de 0 a 1 (sube) o de 1 a 0 (baja).
export const curvaDeFundido = (n = 32, sube = true) => Float32Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return sube ? Math.sin(t * Math.PI / 2) : Math.cos(t * Math.PI / 2); });

// ¿Toca empezar ya el siguiente trozo del bucle? Tiempo actual y duración en segundos (duración desconocida o muy corta = no).
export const tocaEmpalmar = (tiempo, duracion, solape = SOLAPE_BUCLE_S) => Number.isFinite(duracion) && duracion > solape * 3 && tiempo >= duracion - solape;

// ---------------------------------------------------------------------------------------------------------------------------------------------
// Ajustes: modo del sonido, volumen de sonido y de música (0-100), música encendida o silenciada. Se recuerdan en `almacen` (localStorage o falso).
// ---------------------------------------------------------------------------------------------------------------------------------------------
export const CLAVE_AJUSTES = 'tactica-ciudad-sonido';
export const AJUSTES_POR_DEFECTO = Object.freeze({ modo: 'suave', vSonido: 40, vMusica: 30, musicaOn: true });
const volumen = (v, def) => { const n = Number(v); return Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : def; };
export function normalizarAjustes(a) {
  const d = AJUSTES_POR_DEFECTO, x = a && typeof a === 'object' ? a : {};
  return { modo: MODOS[x.modo] ? x.modo : d.modo, vSonido: volumen(x.vSonido, d.vSonido), vMusica: volumen(x.vMusica, d.vMusica), musicaOn: typeof x.musicaOn === 'boolean' ? x.musicaOn : d.musicaOn };
}
export function cargarAjustes(almacen) {
  try { const t = almacen?.getItem(CLAVE_AJUSTES); return normalizarAjustes(t ? JSON.parse(t) : null); } catch { return normalizarAjustes(null); }
}
export function guardarAjustes(almacen, ajustes) {
  try { almacen?.setItem(CLAVE_AJUSTES, JSON.stringify(normalizarAjustes(ajustes))); return true; } catch { return false; }
}
export const siguienteModo = (m) => ({ completo: 'suave', suave: 'apagado', apagado: 'completo' }[m] ?? 'suave');
export const nombreDeModo = (m) => ({ completo: 'completo', suave: 'suave', apagado: 'apagado' }[m] ?? 'suave');
// Ganancia final de los efectos (0-1) y de la música (0-1; baja con la partida en pausa).
export const gananciaDeSonido = (a) => (MODOS[a.modo]?.volumen ?? 0) * (a.vSonido / 100);
export const gananciaDeMusica = (a, enPausa = false) => (a.musicaOn ? (a.vMusica / 100) * (enPausa ? 0.35 : 1) : 0);
// Aviso al desbloquear: el audio solo empieza tras el primer toque.
export const FUNDIDO_MUSICA_S = 2.5;

// Anima los «sucesos» que devuelven las reglas, uno tras otro y en orden: moverse (a pie casilla a casilla,
// los voladores en línea recta por el aire), golpes (embestida, flecha, dardo o rayo mágico según el arma),
// caídas, capturas, curas, órdenes, subidas de rango y el equipo (arma mellada, equipar, afilar, intercambiar y arma capturada).
// Para quién: la pantalla (main.js lo pasa al controlador como `vista.animar`). Módulo: vista.
// No decide nada: solo cuenta con efectos lo que las reglas ya han resuelto.
// Con prefers-reduced-motion no hay temblores ni embestidas: solo cambios directos.
// La cámara acompaña la acción (escena.enfocar): en el turno de la máquina siempre se centra en quien actúa; en las
// jugadas propias solo se mueve si la acción queda cerca del borde de la pantalla. Nunca cambia el zoom (no marea).

import { rutaDeMovimiento } from './ruta.js';
import { COLORES_BANDO } from './pixel.js';
import { nombreBando, SIGLA_ESTADISTICA } from './fichas.js';
import { ARMAS } from '../reglas/index.js';

const ROJO = '#ff5a4d';
const VERDE = '#4cd964';
const ORO = '#ffd23f';
const COLOR_RAYO = { romanos: '#ffe58a', mexicas: '#7fd6ff' }; // oro de Júpiter y azul de Tláloc

// Crea la función animar(sucesos, antes, despues) para una escena y un HUD dados.
export function crearAnimador(escena, hud) {
  const reducido = escena.reducirMovimiento;
  const rgb = (r, g, b) => [r, g, b];

  async function animar(sucesos, antes, despues) {
    // Posición de cada figura según avanzan los sucesos (solo cambia con `movio`).
    const pos = new Map(antes.unidades.map((u) => [u.id, [u.fila, u.columna]]));
    const datos = new Map(antes.unidades.map((u) => [u.id, u]));
    const mundo = (id, y = 0) => escena.posMundo(pos.get(id)[0], pos.get(id)[1], y);
    const maquina = antes.bandoActivo === antes.bandoMaquina;

    for (const s of sucesos) {
      try {
        await uno(s, { pos, datos, mundo, antes, despues, maquina });
      } catch (e) {
        console.error('Error animando', s, e);
      }
    }
  }

  async function uno(s, c) {
    switch (s.tipo) {
      case 'movio': return mover(s, c);
      case 'espero': return escena.esperar(80);
      case 'contraataco': {
        escena.texto(c.mundo(s.unidadId, 1.5), '¡Contraataque!', ORO, { escala: 0.8, duracion: 800 });
        return escena.esperar(260);
      }
      case 'golpeo': return golpear(s, c);
      case 'gemelo_inmortal': return gemelo(s, c);
      case 'cayo': return caer(s, c);
      case 'capturado': return capturar(s, c);
      case 'subio_rango': return subirRango(s, c);
      // Reglamento «con niveles y azar»: experiencia, subida de nivel, talento y objeto de evolución.
      case 'xp': return experiencia(s, c);
      case 'subio_nivel': return subirNivel(s, c);
      case 'talento': return talento(s, c);
      case 'uso_objeto_evolucion': return objetoDeEvolucion(s, c);
      case 'curo': return curar(s, c);
      case 'orden': return orden(s, c);
      case 'equipo': return equipo(s, c);
      case 'afilo': return afilar(s, c);
      case 'intercambio': return intercambio(s, c);
      case 'arma_capturada': return armaCapturada(s, c);
      case 'fin_turno': {
        const esJugador = s.bandoActivo === c.despues.bandoJugador;
        return hud.cartel({
          titulo: esJugador ? 'Tu turno' : `Turno de ${nombreBando(s.bandoActivo)}`,
          subtitulo: `Turno ${s.turno}`, tipo: s.bandoActivo, duracion: 800,
        });
      }
      default: return undefined;
    }
  }

  // Moverse casilla a casilla, con un bote en cada paso y una nubecita de polvo al pisar; los voladores planean.
  async function mover(s, c) {
    const ruta = rutaDeMovimiento(c.antes, s.unidadId, s.hasta);
    escena.enfocar([c.pos.get(s.unidadId), s.hasta], { forzar: c.maquina });
    if (reducido) {
      const fin = escena.posMundo(s.hasta[0], s.hasta[1], 0);
      escena.moverFigura(s.unidadId, fin.x, fin.z, fin.x, fin.z, fin.y, fin.y, 1);
      c.pos.set(s.unidadId, [...s.hasta]);
      return escena.esperar(120);
    }
    let desde = c.pos.get(s.unidadId);
    if (c.datos.get(s.unidadId)?.seMueve === 'volador') {
      // El volador va en línea recta por el aire (sin seguir el camino del suelo): despega, planea en arco y aterriza suave.
      const a = escena.posMundo(desde[0], desde[1], 0);
      const b = escena.posMundo(s.hasta[0], s.hasta[1], 0);
      const largo = Math.hypot(b.x - a.x, b.z - a.z);
      await escena.tween(Math.min(600, 150 + largo * 80), (p) => {
        const suave = p * p * (3 - 2 * p);
        escena.moverFigura(s.unidadId, a.x, a.z, b.x, b.z, a.y, b.y, suave);
        const r = escena.reg(s.unidadId);
        if (r) r.yExtra = Math.sin(p * Math.PI) * 0.22;
      });
      const r = escena.reg(s.unidadId);
      if (r) r.yExtra = 0;
      c.pos.set(s.unidadId, [...s.hasta]);
      return undefined;
    }
    escena.mostrarRuta(ruta);
    for (let i = 0; i < ruta.length; i++) {
      const paso = ruta[i];
      const a = escena.posMundo(desde[0], desde[1], 0);
      const b = escena.posMundo(paso[0], paso[1], 0);
      await escena.tween(105, (p) => {
        escena.moverFigura(s.unidadId, a.x, a.z, b.x, b.z, a.y, b.y + Math.sin(p * Math.PI) * 0.17, p);
      });
      escena.quitarHuella(i);
      escena.polvo(b, { n: 3, tam: 0.16 });
      desde = paso;
      c.pos.set(s.unidadId, [...paso]);
    }
    escena.ocultarRuta();
    escena.rebotar(s.unidadId, -0.1, 140); // aterrizaje: se aplasta un poco al llegar
  }

  // Golpe: anticipación (se echa atrás), embestida (o proyectil), pausa brevísima al impactar, sacudida leve,
  // destello en el golpeado, número de daño que salta y barra de vida.
  async function golpear(s, c) {
    const A = c.pos.get(s.unidadId), B = c.pos.get(s.objetivoId);
    escena.enfocar([A, B], { forzar: c.maquina });
    const dist = Math.abs(A[0] - B[0]) + Math.abs(A[1] - B[1]);
    const a = escena.posMundo(A[0], A[1], 0), b = escena.posMundo(B[0], B[1], 0);
    const impacto = async () => {
      // Reglamento «con niveles y azar»: el golpe puede fallar (sin daño, se dice con texto y no solo con color)
      // o ser crítico (más peso y más grande). Con el reglamento clásico `resultado` no existe y todo va como siempre.
      if (s.resultado === 'falla') {
        escena.texto(escena.posMundo(B[0], B[1], 1.45), 'Falla', '#dfe6ee', { escala: 1.15, salta: true, duracion: 1000 });
        escena.rebotar(s.objetivoId, 0.1, 180); // esquiva: da un saltito
        if (s.melladaTras) escena.texto(escena.posMundo(A[0], A[1], 1.1), '¡Arma mellada!', ROJO, { escala: 0.85, duracion: 1100 });
        return escena.esperar(260);
      }
      const critico = s.resultado === 'critico';
      if (critico) escena.texto(escena.posMundo(B[0], B[1], 2.05), '¡Crítico!', ORO, { escala: 1.2, salta: true, duracion: 1100 });
      await escena.congelar(critico ? 130 : 70); // la pausa de peso: todo se queda quieto un instante
      escena.temblar(critico ? 0.2 : 0.1, critico ? 380 : 260);
      escena.destello(s.objetivoId, [rgb(2.6, 2.6, 2.6), rgb(1.7, 0.45, 0.45)], 320);
      escena.texto(escena.posMundo(B[0], B[1], 1.45), `−${s.dañoAplicado}`, ROJO, { escala: critico ? 1.5 : 1.2, salta: true, duracion: 950 });
      escena.chispas(escena.posMundo(B[0], B[1], 0.6), critico ? ORO : '#fff1c0', critico ? 16 : 7, { duracion: 360, radio: critico ? 0.8 : 0.5 });
      escena.rebotar(s.objetivoId, -0.14, 200); // el golpeado se encoge un instante
      if (s.melladaTras) escena.texto(escena.posMundo(A[0], A[1], 1.1), '¡Arma mellada!', ROJO, { escala: 0.85, duracion: 1100 });
      return escena.animarPv(s.objetivoId, s.pvObjetivo, 300);
    };
    const atacante = c.datos.get(s.unidadId);
    const categoria = atacante?.arma?.categoria;
    if (categoria === 'magia') {
      // Golpe mágico: la lanzadora brilla, cae un rayo desde arriba y luego llega el daño (nada de embestida).
      const color = COLOR_RAYO[atacante.bando] ?? '#9fe3ff';
      escena.chispas(escena.posMundo(A[0], A[1], 0.9), color, 8, { duracion: 500, radio: 0.4 });
      escena.rebotar(s.unidadId, 0.14, 240);
      await escena.destello(s.unidadId, [rgb(1.8, 1.8, 2.4), rgb(1.3, 1.3, 1.6)], 260);
      await escena.rayo(escena.posMundo(B[0], B[1], 0.3), color);
      await impacto();
    } else if (categoria === 'distancia' || dist > 1) {
      // Arma de distancia: el arquero tensa (se estira), se ve volar la flecha (arco) o el dardo (átlatl) y luego llega el golpe.
      const tipo = atacante?.arma?.nombre === ARMAS.atlatl.nombre ? 'dardo' : 'flecha';
      await escena.rebotar(s.unidadId, 0.1, 130);
      await escena.proyectil(escena.posMundo(A[0], A[1], 0.7), escena.posMundo(B[0], B[1], 0.6), tipo, 240);
      await impacto();
    } else if (reducido) {
      await impacto();
    } else {
      const atras = -0.16, k = 0.46;
      const dx = b.x - a.x, dz = b.z - a.z;
      // Anticipación: se echa hacia atrás y se agacha un instante.
      escena.rebotar(s.unidadId, -0.12, 120);
      await escena.tween(120, (p) => escena.moverFigura(s.unidadId, a.x, a.z, a.x + dx * atras, a.z + dz * atras, a.y, a.y, p));
      // Embestida rápida hasta casi tocar.
      await escena.tween(85, (p) => escena.moverFigura(s.unidadId, a.x + dx * atras, a.z + dz * atras, a.x + dx * k, a.z + dz * k, a.y, a.y, p * p));
      const impactoYa = impacto();
      await escena.tween(170, (p) => escena.moverFigura(s.unidadId, a.x + dx * k, a.z + dz * k, a.x, a.z, a.y, a.y, p * (2 - p)));
      await impactoYa;
    }
    await escena.esperar(100);
  }

  // El Dioscuro aguanta un golpe mortal.
  async function gemelo(s, c) {
    escena.fijarPv(s.unidadId, s.pv);
    escena.chispas(c.mundo(s.unidadId, 0.7), ORO, 14, { duracion: 800, radio: 1 });
    escena.destello(s.unidadId, [rgb(2.4, 2.1, 1.2), rgb(1.5, 1.3, 0.7)], 500);
    escena.texto(c.mundo(s.unidadId, 1.6), '1 PV', ORO, { duracion: 900 });
    await hud.cartel({ titulo: '¡Gemelo inmortal!', subtitulo: 'Aguanta un golpe mortal', tipo: 'gemelo', duracion: 1100 });
  }

  // Derribada: un destello blanco, se encoge hacia arriba mientras se desvanece y deja una nube de polvo (salida limpia).
  async function caer(s, c) {
    const r = escena.reg(s.unidadId);
    if (!r) return;
    escena.enfocar([c.pos.get(s.unidadId)], { forzar: c.maquina });
    escena.texto(c.mundo(s.unidadId, 1.5), s.herido ? '¡Herido!' : '¡Derribado!', ROJO, { escala: 0.9, duracion: 900, salta: true });
    await escena.destello(s.unidadId, [rgb(3, 3, 3), rgb(1.6, 1.6, 1.6)], 180);
    escena.polvo(c.mundo(s.unidadId, 0), { n: 7, tam: 0.3 });
    escena.chispas(c.mundo(s.unidadId, 0.5), '#e8e0d0', 8, { duracion: 600, radio: 0.5 });
    await escena.tween(reducido ? 300 : 480, (p) => {
      if (!reducido) {
        const e = 1 - 0.35 * p;
        r.sprite.scale.set(r.escX * e, r.escY * (1 + 0.1 * Math.sin(p * Math.PI)) * e, 1);
        r.yExtra = 0.25 * p * p;
      }
      const o = p < 0.3 ? 1 : 1 - (p - 0.3) / 0.7;
      r.sprite.material.opacity = o;
      r.barra.material.opacity = o;
      r.aura.material.opacity = o * 0.5;
      r.sombra.material.opacity = o;
      r.aro.material.opacity = o;
    });
    r.grupo.visible = false;
    await escena.esperar(60);
  }

  // Capturada: distinto de caer. Se tiñe del color de quien la captura y se eleva hasta desaparecer.
  async function capturar(s, c) {
    const r = escena.reg(s.unidadId);
    if (!r) return;
    escena.enfocar([c.pos.get(s.unidadId)], { forzar: c.maquina });
    const captor = c.datos.get(s.porId);
    const color = COLORES_BANDO[captor?.bando ?? 'mexicas'][0];
    escena.texto(c.mundo(s.unidadId, 1.5), '¡Capturado!', color, { escala: 0.95, duracion: 1000 });
    escena.chispas(c.mundo(s.unidadId, 0.6), color, 12, { duracion: 800, radio: 0.7 });
    escena.anillo(c.mundo(s.unidadId, 0.3), color, 700); // el aro del captor se cierra sobre el prisionero
    await escena.tween(reducido ? 300 : 800, (p) => {
      const t = Math.min(1, p * 1.5);
      r.sprite.material.color.setRGB(1 - 0.5 * t, 1, 1 - 0.1 * t + 0.3 * t);
      if (!reducido) {
        r.yExtra = 0.9 * p;
        const e = 1 - 0.7 * p;
        r.sprite.scale.set(r.escX * e, r.escY * e, 1); // se encoge desde su tamaño actual (varía según el dibujo)
      }
      const o = p < 0.55 ? 1 : 1 - (p - 0.55) / 0.45;
      r.sprite.material.opacity = o;
      r.barra.material.opacity = o;
      r.sombra.material.opacity = o;
      r.aro.material.opacity = o;
    });
    r.grupo.visible = false;
    await escena.esperar(80);
  }

  // Subida de rango: un momento de celebración: salta, dos anillos de luz, lluvia de chispas, figura nueva y cartel.
  async function subirRango(s, c) {
    const previo = c.datos.get(s.unidadId);
    const nuevo = { ...previo, rango: s.rango, nombre: s.nombre, pvMax: s.pvMax, pv: s.pv };
    c.datos.set(s.unidadId, nuevo);
    escena.enfocar([c.pos.get(s.unidadId)], { forzar: c.maquina });
    const mitico = s.rango >= 3;
    const color = previo.bando === 'romanos' ? '#ffd23f' : '#4cff9b';
    escena.anillo(c.mundo(s.unidadId, 0.4), color, mitico ? 1100 : 750);
    escena.chispas(c.mundo(s.unidadId, 0.6), color, mitico ? 26 : 16, { duracion: 1000, radio: 1.2 });
    escena.saltar(s.unidadId, 0.35, 420);
    await escena.destello(s.unidadId, [rgb(2.8, 2.6, 1.6), rgb(1.6, 1.5, 0.9)], 340);
    escena.cambiarFigura(s.unidadId, nuevo);
    escena.anillo(c.mundo(s.unidadId, 0.9), '#ffffff', 600); // el segundo anillo llega con la figura nueva
    escena.rebotar(s.unidadId, 0.18, 260);
    escena.temblar(mitico ? 0.08 : 0.04, 300);
    escena.texto(c.mundo(s.unidadId, 1.6), `¡Rango ${s.rango}!`, color, { escala: 1.15, duracion: 1000, salta: true });
    const barra = escena.animarPv(s.unidadId, s.pv, 400);
    await Promise.all([barra, hud.cartel({
      titulo: mitico ? `¡${s.nombre}!` : s.nombre,
      subtitulo: mitico ? 'Un ser mítico se une a la batalla' : `Sube a rango ${s.rango}`,
      tipo: mitico ? 'mitico' : 'rango', duracion: mitico ? 1500 : 1000,
      unidad: { tipo: previo.tipo, bando: previo.bando, rango: s.rango }, // su retrato (el del mítico si lo es)
    })]);
  }

  // Experiencia ganada: un texto pequeño que sube sobre la unidad (no espera: no frena el juego).
  async function experiencia(s, c) {
    if (!c.pos.has(s.unidadId)) return;
    escena.texto(c.mundo(s.unidadId, 2.4), `+${s.cantidad} XP`, '#9fd2ff', { escala: 0.7, duracion: 900 });
  }

  // Subida de nivel: anillo de luz, «¡Nivel N!» y cartel con las estadísticas que suben (con el signo y la sigla, no solo color).
  async function subirNivel(s, c) {
    const previo = c.datos.get(s.unidadId);
    if (!previo) return;
    escena.enfocar([c.pos.get(s.unidadId)], { forzar: c.maquina });
    const color = previo.bando === 'romanos' ? '#ffd23f' : '#4cff9b';
    const sube = Object.entries(s.ganancias ?? {}).filter(([, n]) => n > 0).map(([k, n]) => `+${n} ${SIGLA_ESTADISTICA[k] ?? k}`);
    escena.anillo(c.mundo(s.unidadId, 0.4), color, 650);
    escena.chispas(c.mundo(s.unidadId, 0.6), color, 12, { duracion: 800, radio: 1 });
    escena.saltar(s.unidadId, 0.25, 360);
    escena.texto(c.mundo(s.unidadId, 1.7), `¡Nivel ${s.nivel}!`, color, { escala: 1.1, duracion: 1000, salta: true });
    if (s.pvMax !== undefined) escena.animarPv(s.unidadId, s.pv, 300);
    await hud.cartel({
      titulo: `¡${previo.nombre} sube al nivel ${s.nivel}!`, subtitulo: sube.join(' · '), tipo: 'rango',
      duracion: reducido ? 900 : 1400, unidad: { tipo: previo.tipo, bando: previo.bando, rango: previo.rango },
    });
  }

  // Talento elegido (por la persona, o solo por la máquina).
  async function talento(s, c) {
    escena.texto(c.mundo(s.unidadId, 1.6), `Talento: ${s.nombre ?? s.talento}`, ORO, { escala: 0.85, duracion: 1000 });
    escena.chispas(c.mundo(s.unidadId, 0.7), ORO, 8, { duracion: 500, radio: 0.5 });
    await escena.esperar(200);
  }

  // El objeto de evolución se gasta justo antes de la subida de rango (que ya anima el cartel y el retrato).
  async function objetoDeEvolucion(s, c) {
    escena.enfocar([c.pos.get(s.unidadId)], { forzar: c.maquina });
    escena.texto(c.mundo(s.unidadId, 1.6), s.nombre, ORO, { escala: 0.9, duracion: 900 });
    escena.chispas(c.mundo(s.unidadId, 0.7), ORO, 10, { duracion: 600, radio: 0.6 });
    await escena.esperar(260);
  }

  // Curación del Sacerdote.
  async function curar(s, c) {
    const p = c.mundo(s.objetivoId, 0.6);
    escena.enfocar([c.pos.get(s.objetivoId)], { forzar: c.maquina });
    escena.anillo(c.mundo(s.objetivoId, 0.3), VERDE, 650); // aro verde que sube: se distingue del golpe y de la orden
    escena.chispas(p, VERDE, 14, { duracion: 800, radio: 0.5 });
    escena.texto(c.mundo(s.objetivoId, 1.5), `+${s.cantidad}`, VERDE, { escala: 1.2, salta: true });
    escena.destello(s.objetivoId, [rgb(0.7, 1.8, 0.8), rgb(0.8, 1.3, 0.85)], 400);
    await escena.animarPv(s.objetivoId, s.pvObjetivo, 400);
    await escena.esperar(120);
  }

  // Equipo (REGLAS-3 apartado 4): textos cortos sobre la figura; son cambios sin golpe, así que duran poco.
  async function equipo(s, c) {
    escena.texto(c.mundo(s.unidadId, 1.5), s.nombre, ORO, { escala: 0.8, duracion: 800 });
    escena.chispas(c.mundo(s.unidadId, 0.7), ORO, 6, { duracion: 400, radio: 0.4 });
    await escena.esperar(220);
  }
  async function afilar(s, c) {
    escena.texto(c.mundo(s.unidadId, 1.5), `Afilada +${s.usos - s.usosAntes}`, ORO, { escala: 0.95, salta: true, duracion: 900 });
    escena.chispas(c.mundo(s.unidadId, 0.7), '#fff1c0', 12, { duracion: 500, radio: 0.5 });
    await escena.esperar(260);
  }
  async function intercambio(s, c) {
    escena.texto(c.mundo(s.unidadId, 1.5), 'Intercambio', ORO, { escala: 0.7, duracion: 800 });
    // Los dos textos van a alturas distintas y cortos, para que no se pisen cuando las figuras están juntas.
    escena.texto(c.mundo(s.aliadoId, 2.2), s.doy && s.recibo ? 'Cambio' : s.doy ? 'Recibe' : 'Da', ORO, { escala: 0.7, duracion: 800 });
    await escena.esperar(240);
  }
  async function armaCapturada(s, c) {
    escena.texto(c.mundo(s.unidadId, 1.5), s.guardada ? '¡Arma capturada!' : 'No cabe: arma perdida', s.guardada ? ORO : ROJO, { escala: 0.85, duracion: 1000 });
    await escena.esperar(280);
  }

  // Orden del Centurión: el aliado vuelve a poder actuar.
  async function orden(s, c) {
    escena.texto(c.mundo(s.aliadoId, 1.5), '¡Orden!', ORO, { escala: 1.0, duracion: 900 });
    escena.chispas(c.mundo(s.aliadoId, 0.6), ORO, 10, { duracion: 600, radio: 0.6 });
    await escena.destello(s.aliadoId, [rgb(2.4, 2.1, 1.0), rgb(1.4, 1.2, 0.7)], 400);
    await escena.esperar(100);
  }

  // Seguro: pase lo que pase con una animación, la secuencia entera termina como mucho en 20 s.
  return async function animarConSeguro(sucesos, antes, despues) {
    let temporizador;
    const limite = new Promise((r) => { temporizador = setTimeout(r, 20000); });
    try {
      await Promise.race([animar(sucesos, antes, despues), limite]);
    } finally {
      clearTimeout(temporizador);
    }
  };
}

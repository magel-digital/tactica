// Controlador de la partida: decide qué pasa cuando la persona toca una casilla o un botón,
// y lleva el turno de la máquina. Para quién: la pantalla (main.js) y las pruebas.
// Módulo: vista (sin DOM ni three.js: habla con la pantalla a través de un objeto `vista`,
// así se puede probar con node --test). Nunca calcula reglas: pregunta a src/reglas/index.js.
//
// El estado de la partida vive entero en `juego.estado` (un solo objeto plano, listo para guardar).
// Los estados son inmutables: «Cancelar» después de mover simplemente vuelve al estado anterior.
//
// Fases de la interfaz:
//   previa      pantalla de elegir bando
//   libre       nada elegido
//   elegida     una unidad propia elegida (se ven sus casillas)
//   menu        la unidad ya se ha movido (o se queda) y elige acción
//   objetivo    elige a quién va la acción
//   eleccion    elige entre varias opciones (qué objeto usar, qué arma equipar, qué dar o recibir al intercambiar)
//   prevision   ve el resultado previsto y confirma
//   confirmarFin  pregunta si termina el turno con unidades sin actuar
//   animando    se están animando sucesos: la interfaz está bloqueada
//   maquina     turno de la máquina: bloqueada
//   fin         partida terminada

import * as REGLAS from '../reglas/index.js';
import { fichaDeUnidad, fichaDeTerreno, fichaDePrevision, nombreBando, avisoMovimiento, fichaDeItem } from './fichas.js';

const FASES_BLOQUEADAS = new Set(['previa', 'animando', 'maquina', 'fin']);
const clave = (f, c) => `${f},${c}`;

// Crea el controlador. `vista` debe tener: sincronizar, marcar, panel, cursor, animar, turno, fin, aviso.
// Opcionales (si no están, no pasa nada): guardar({ estado, evoluciones }) con cada estado firme, borrarGuardado() y
// acelerar('normal' | 'rapido' | 'salto'), que acelera o salta las animaciones cuando la persona toca la pantalla.
export function crearControlador(vista, reglas = REGLAS, { pausaMaquina = 160 } = {}) {
  // ---------------------------------------------------------------
  // Estado del controlador (el estado de la partida es solo `juego.estado`)
  // ---------------------------------------------------------------
  const juego = {
    estado: null,        // la partida (se guarda entera)
    fase: 'previa',
    seleccion: null,     // id de la unidad elegida
    snapshot: null,      // estado anterior al movimiento, para poder cancelar
    destinos: new Set(), // casillas a las que puede moverse la unidad elegida
    amenazas: new Set(), // casillas de enemigos que podría atacar tras moverse
    objetivos: new Map(), // casilla -> acción posible, en la fase «objetivo»
    accionElegida: null, // 'atacar' | 'capturar' | 'orden' | 'curar' | 'usar' | 'intercambiar'
    eleccion: null,      // en la fase «eleccion»: { titulo, opciones: [{ texto, detalle, icono, hacer }] }
    objetivoPrevio: null,
    cursor: [0, 0],
    generacion: 0,       // cambia al empezar otra partida: corta lo que estuviera a medias
    evoluciones: [],    // subidas de rango de la partida (para el resumen final y para guardar)
    enCurso: null,       // tipo de la acción que se está animando
    ritmo: 'normal',     // 'normal', 'rapido' (un toque durante una animación) o 'salto' (otro toque en el turno de la máquina)
    cola: [],            // botones pulsados durante una animación que se aplican al terminar (hoy: «Terminar turno»)
    eleccionTalento: false, // la lista abierta es la de un talento pendiente (cancelar no abre el menú de la unidad)
  };

  // ---------------------------------------------------------------
  // Toques durante una animación: no se pierden. Aceleran la animación y, si es «Terminar turno», se guardan y se
  // aplican en cuanto la interfaz queda libre. En el turno de la máquina, un toque acelera y otro salta lo que queda.
  // ---------------------------------------------------------------
  function fijarRitmo(r) {
    juego.ritmo = r;
    vista.acelerar?.(r);
  }
  // Devuelve true si la interfaz estaba ocupada animando (y por tanto el toque se ha gastado en acelerar).
  function aceleraSiOcupado() {
    if (juego.fase === 'animando') { if (juego.ritmo === 'normal') fijarRitmo('rapido'); return true; }
    if (juego.fase === 'maquina') { fijarRitmo(juego.ritmo === 'normal' ? 'rapido' : 'salto'); return true; }
    return false;
  }
  // Aplica lo que se pulsó durante la animación (una vez que ya no hay nada bloqueando), sin reentrar en quien llama.
  function drenarCola() {
    if (!juego.cola.length) return;
    const gen = juego.generacion;
    queueMicrotask(() => {
      if (gen !== juego.generacion) { juego.cola = []; return; }
      while (juego.cola.length && !FASES_BLOQUEADAS.has(juego.fase) && juego.estado) pulsar(juego.cola.shift());
    });
  }

  const unidad = (id) => reglas.unidadPorId(juego.estado, id);
  const esDelJugador = (u) => u.bando === juego.estado.bandoJugador;
  const turnoDelJugador = () => juego.estado.bandoActivo === juego.estado.bandoJugador && !juego.estado.ganador;

  // ---------------------------------------------------------------
  // Guardado y resumen: solo se guarda el estado «firme» (ya terminada la jugada y sin movimiento pendiente)
  // ---------------------------------------------------------------

  // Guarda la partida tal cual está ahora. No guarda si hay un movimiento sin confirmar ni si la partida acabó.
  function guardarFirme() {
    if (!juego.estado || juego.snapshot || juego.estado.ganador) return;
    vista.guardar?.({ estado: juego.estado, evoluciones: juego.evoluciones });
  }

  // Anota las subidas de rango que traen los sucesos de una acción ya aplicada.
  function registrarEvoluciones(sucesos) {
    for (const s of sucesos) {
      if (s.tipo !== 'subio_rango') continue;
      juego.evoluciones.push({ bando: reglas.UNIDADES[s.unidadId].bando, nombre: s.nombre, rango: s.rango });
    }
  }

  // Datos del final: turnos, unidades propias que siguen en pie y evoluciones propias.
  function resumenFinal() {
    const e = juego.estado;
    const j = e.bandoJugador;
    const total = Object.keys(reglas.UNIDADES).filter((t) => reglas.UNIDADES[t].bando === j).length;
    return {
      turnos: e.turno,
      total,
      sobreviven: reglas.unidadesDeBando(e, j).map((u) => u.nombre),
      evoluciones: juego.evoluciones.filter((x) => x.bando === j).map((x) => `${x.nombre} (rango ${x.rango})`),
    };
  }

  // ---------------------------------------------------------------
  // Pintar: marcas del tablero y panel
  // ---------------------------------------------------------------
  function marcar(celdas = [], seleccion = null) {
    vista.marcar({ celdas, seleccion });
  }

  function cabecera() {
    const e = juego.estado;
    vista.turno({
      bando: e.bandoActivo, bandoNombre: nombreBando(e.bandoActivo), numero: e.turno,
      maquina: e.bandoActivo === e.bandoMaquina, ganador: e.ganador,
    });
  }

  function panelLibre() {
    vista.panel({ tipo: 'ayuda', texto: turnoDelJugador() ? 'Toca una de tus unidades para moverla.' : '' });
  }

  // Deja la interfaz sin nada elegido. Si ya no queda nada por hacer, termina el turno solo.
  function volverALibre() {
    juego.fase = 'libre';
    juego.seleccion = null;
    juego.snapshot = null;
    juego.destinos = new Set();
    juego.amenazas = new Set();
    juego.objetivos = new Map();
    juego.accionElegida = null;
    juego.eleccion = null;
    marcar();
    panelLibre();
    cabecera();
    drenarCola();
    if (turnoDelJugador() && reglas.unidadesDeBando(juego.estado, juego.estado.bandoJugador).every((u) => u.actuado)) {
      vista.aviso('Todas tus unidades han actuado: termina el turno.');
      const gen = juego.generacion;
      setTimeout(() => { if (gen === juego.generacion && juego.fase === 'libre') terminarTurno(); }, 700);
    }
  }

  // ---------------------------------------------------------------
  // Aplicar una acción con sus animaciones sin dejar nada a medias
  // ---------------------------------------------------------------

  // Aplica la acción, anima sus sucesos y deja la vista igual que el estado nuevo.
  // Devuelve true si se aplicó, 'error' si las reglas la rechazaron y false si mientras tanto empezó otra partida.
  async function ejecutar(accion) {
    const gen = juego.generacion;
    const antes = juego.estado;
    let r;
    try {
      r = reglas.aplicarAccion(antes, accion);
    } catch (e) {
      vista.aviso(e.message);
      return 'error';
    }
    juego.fase = 'animando';
    juego.enCurso = accion.tipo;
    marcar();
    vista.panel({ tipo: 'ocupado' });
    juego.estado = r.estado;
    await animarSeguro(r.sucesos, antes, r.estado, gen);
    if (juego.ritmo !== 'normal' && gen === juego.generacion) fijarRitmo('normal'); // la aceleración vale solo para esta animación
    return gen === juego.generacion;
  }

  // Anima y, pase lo que pase, deja la escena igual que el estado de la partida.
  async function animarSeguro(sucesos, antes, despues, gen) {
    if (gen === juego.generacion) registrarEvoluciones(sucesos);
    try {
      await vista.animar(sucesos, antes, despues);
    } catch (e) {
      console.error('Error al animar:', e);
    } finally {
      if (gen === juego.generacion) vista.sincronizar(juego.estado);
    }
  }

  function comprobarFin() {
    if (!juego.estado.ganador) return false;
    juego.fase = 'fin';
    juego.seleccion = null;
    marcar();
    cabecera();
    vista.panel({ tipo: 'ayuda', texto: '' });
    vista.borrarGuardado?.(); // una partida terminada no se puede seguir: se borra la guardada
    vista.fin({
      ganador: juego.estado.ganador, ganadorNombre: nombreBando(juego.estado.ganador),
      jugador: juego.estado.ganador === juego.estado.bandoJugador, resumen: resumenFinal(),
    });
    return true;
  }

  // ---------------------------------------------------------------
  // Empezar partida
  // ---------------------------------------------------------------
  // `opciones`: { reglamento: 'clasico' | 'campana', nivelInicial: 1 | 15 | 35 }. Con «campana» se saca una semilla del reloj
  // (aquí, en la pantalla, y no en las reglas, que nunca usan el azar del navegador) y se guarda dentro de la partida.
  function empezar(bandoJugador, { reglamento = 'clasico', nivelInicial = 1, semilla = null } = {}) {
    juego.generacion += 1;
    juego.cola = []; juego.ritmo = 'normal';
    juego.eleccionTalento = false;
    juego.estado = reglamento === 'campana'
      ? reglas.crearPartidaCampana({ bandoJugador, nivelInicial, semilla: semilla ?? semillaNueva() })
      : reglas.crearPartida({ bandoJugador });
    juego.evoluciones = [];
    juego.cursor = [juego.estado.unidades.find((u) => u.bando === bandoJugador).fila, juego.estado.unidades.find((u) => u.bando === bandoJugador).columna];
    vista.sincronizar(juego.estado);
    vista.cursor(...juego.cursor);
    guardarFirme();
    volverALibre();
    if (juego.estado.bandoActivo === juego.estado.bandoMaquina) turnoMaquina();
  }

  // Semilla para una partida nueva con azar: del reloj y del navegador, un entero de 32 bits distinto de cero.
  function semillaNueva() {
    const mezcla = (Date.now() ^ Math.floor((globalThis.performance?.now?.() ?? 0) * 1000) ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
    return mezcla || 1;
  }

  // Talento de nivel 10 pendiente de una unidad del jugador: se ofrece como lista de opciones (elegir es gratis). Si se cancela,
  // sigue pendiente y se vuelve a ofrecer tras la siguiente acción. Devuelve true si abrió la lista.
  function ofrecerTalento() {
    const e = juego.estado;
    if (!e || e.ganador || e.reglamento !== 'campana' || e.bandoActivo !== e.bandoJugador) return false;
    const u = e.unidades.find((x) => x.bando === e.bandoJugador && x.talentoPendiente);
    if (!u) return false;
    const lista = reglas.talentosElegibles(u);
    if (!lista.length) return false;
    juego.seleccion = u.id;
    juego.eleccionTalento = true;
    const opciones = lista.map((t) => ({
      texto: t.nombre, detalle: t.texto,
      hacer: async () => {
        juego.eleccionTalento = false;
        const ok = await ejecutar({ tipo: 'talento', unidadId: u.id, talento: t.id });
        if (ok === 'error') { volverALibre(); return; }
        if (!ok) return;
        guardarFirme();
        if (ofrecerTalento()) return;
        volverALibre();
      },
    }));
    abrirEleccion(`${u.nombre} ya es de nivel ${u.nivel}: elige un talento`, opciones);
    return true;
  }

  // Sigue una partida guardada (la que devuelve el guardado). Si era el turno de la máquina, la máquina sigue.
  function continuar({ estado, evoluciones = [] }) {
    juego.generacion += 1;
    juego.cola = []; juego.ritmo = 'normal';
    juego.estado = estado;
    juego.evoluciones = evoluciones.slice();
    juego.snapshot = null;
    const propia = estado.unidades.find((u) => u.bando === estado.bandoJugador);
    juego.cursor = [propia.fila, propia.columna];
    vista.sincronizar(estado);
    vista.cursor(...juego.cursor);
    juego.eleccionTalento = false;
    if (estado.bandoActivo === estado.bandoMaquina) turnoMaquina();
    else if (!ofrecerTalento()) volverALibre();
  }

  // Vuelve a la pantalla de inicio. La partida ya está guardada en su último estado firme.
  function aLaPrevia() {
    juego.generacion += 1;
    juego.cola = []; juego.ritmo = 'normal';
    vista.acelerar?.('normal');
    juego.fase = 'previa';
    juego.estado = null;
  }

  // ¿Se puede salir al inicio ahora? No mientras se anima una jugada: el estado aún no está firme.
  function puedeSalir() {
    return juego.fase !== 'animando';
  }

  // ---------------------------------------------------------------
  // Elegir unidad, moverla y abrir el menú
  // ---------------------------------------------------------------
  function ocupadoOFuera() {
    return FASES_BLOQUEADAS.has(juego.fase) || !juego.estado;
  }

  // Destinos a los que puede ir y enemigos que podría atacar después de moverse (todo sale de accionesPosibles).
  function calcularAlcance(u) {
    const acciones = reglas.accionesPosibles(juego.estado, u.id);
    const destinos = acciones.filter((a) => a.tipo === 'mover').map((a) => a.destino);
    const amenazas = new Set();
    const mirar = (estado) => {
      for (const a of reglas.accionesPosibles(estado, u.id)) {
        if (a.tipo === 'atacar' || a.tipo === 'capturar') {
          const o = reglas.unidadPorId(estado, a.objetivoId);
          amenazas.add(clave(o.fila, o.columna));
        }
      }
    };
    mirar(juego.estado);
    for (const d of destinos) {
      try {
        mirar(reglas.aplicarAccion(juego.estado, { tipo: 'mover', unidadId: u.id, destino: d }).estado);
      } catch { /* una casilla que no vale simplemente no suma amenazas */ }
    }
    return { acciones, destinos, amenazas };
  }

  function seleccionar(u) {
    const { acciones, destinos, amenazas } = calcularAlcance(u);
    if (acciones.length === 0) {
      volverALibre();
      vista.panel({ tipo: 'unidad', ficha: fichaDeUnidad(u, juego.estado) });
      marcar([], [u.fila, u.columna]);
      return;
    }
    juego.seleccion = u.id;
    juego.destinos = new Set(destinos.map(([f, c]) => clave(f, c)));
    juego.amenazas = amenazas;
    if (destinos.length === 0) {
      // Ya se ha movido: pasa directamente a elegir acción.
      juego.snapshot = null;
      abrirMenu();
      return;
    }
    juego.fase = 'elegida';
    const celdas = destinos.map(([fila, columna]) => ({ fila, columna, clase: 'mover' }));
    for (const k of amenazas) {
      const [fila, columna] = k.split(',').map(Number);
      celdas.push({ fila, columna, clase: 'amenaza' });
    }
    marcar(celdas, [u.fila, u.columna]);
    vista.panel({
      tipo: 'unidad', ficha: fichaDeUnidad(u, juego.estado),
      ayuda: ['Casilla azul: moverte. Tu casilla: quedarte.', avisoMovimiento(u)].filter(Boolean).join(' '),
      botones: [{ id: 'cancelar', texto: 'Soltar' }],
    });
  }

  // Menú de acciones de verdad posibles (las que dice accionesPosibles, sin «mover»).
  function abrirMenu() {
    const u = unidad(juego.seleccion);
    const acciones = reglas.accionesPosibles(juego.estado, u.id).filter((a) => a.tipo !== 'mover');
    const cuenta = (tipo) => acciones.filter((a) => a.tipo === tipo).length;
    const botones = [];
    for (const [id, texto] of [['atacar', 'Atacar'], ['capturar', 'Capturar'], ['orden', 'Orden'], ['curar', 'Curar']]) {
      if (cuenta(id) > 0) botones.push({ id, texto, n: cuenta(id) });
    }
    // Equipo (REGLAS-3 apartado 4): usar un objeto gasta la acción; equipar e intercambiar son gratis (una vez por turno).
    for (const [id, tipo, texto] of [['objeto', 'usar', 'Objeto'], ['equipar', 'equipar', 'Equipar'], ['intercambiar', 'intercambiar', 'Intercambiar']]) {
      if (cuenta(tipo) > 0) botones.push({ id, texto });
    }
    if (acciones.some((a) => a.tipo === 'esperar')) botones.push({ id: 'esperar', texto: 'Esperar' });
    botones.push({ id: 'cancelar', texto: 'Cancelar', secundario: true });
    juego.fase = 'menu';
    marcar([], [u.fila, u.columna]);
    // A quién podría apuntar cada acción: el menú se coloca de modo que no tape a esas unidades.
    const objetivos = [...new Set(acciones.map((a) => a.objetivoId ?? a.aliadoId).filter((id) => id && id !== u.id))];
    vista.panel({ tipo: 'menu', ficha: fichaDeUnidad(u, juego.estado), botones, objetivos });
    drenarCola();
  }

  async function moverA(destino) {
    juego.snapshot = juego.estado;
    const id = juego.seleccion;
    const ok = await ejecutar({ tipo: 'mover', unidadId: id, destino });
    if (ok === 'error') { juego.snapshot = null; return; }
    if (!ok) return;
    juego.seleccion = id;
    if (comprobarFin()) return;
    abrirMenu();
  }

  // Cancelar en el menú: deshace el movimiento (si lo hubo) y vuelve a elegir casilla.
  function cancelarMenu() {
    const id = juego.seleccion;
    if (juego.snapshot) {
      juego.estado = juego.snapshot;
      vista.sincronizar(juego.estado);
    }
    juego.snapshot = null;
    const u = unidad(id);
    const { destinos } = calcularAlcance(u);
    if (destinos.length === 0) { volverALibre(); return; }
    seleccionar(u);
  }

  // ---------------------------------------------------------------
  // Elegir objetivo, previsión y confirmar
  // ---------------------------------------------------------------
  // `acciones` (opcional) son las acciones entre las que se elige (por ejemplo, solo las del objeto elegido); `texto` sustituye al de siempre.
  function elegirObjetivo(tipo, { acciones = null, texto = null } = {}) {
    const u = unidad(juego.seleccion);
    acciones = acciones ?? reglas.accionesPosibles(juego.estado, u.id).filter((a) => a.tipo === tipo);
    if (acciones.length === 0) return;
    juego.accionElegida = tipo;
    juego.objetivos = new Map();
    const celdas = [];
    for (const a of acciones) {
      const o = reglas.unidadPorId(juego.estado, a.objetivoId ?? a.aliadoId);
      if (!juego.objetivos.has(clave(o.fila, o.columna))) juego.objetivos.set(clave(o.fila, o.columna), a);
      celdas.push({ fila: o.fila, columna: o.columna, clase: tipo === 'atacar' || tipo === 'capturar' ? 'atacar' : tipo === 'usar' ? 'curar' : tipo === 'intercambiar' ? 'objetivo' : tipo });
    }
    juego.fase = 'objetivo';
    marcar(celdas, [u.fila, u.columna]);
    const textos = { atacar: 'Elige a quién atacar.', capturar: 'Elige a quién capturar.', orden: 'Elige a quién dar la orden (puede actuar otra vez).', curar: 'Elige a quién curar.', usar: 'Elige a quién aplicarlo.', intercambiar: 'Elige con qué aliado intercambiar.' };
    vista.panel({ tipo: 'objetivo', texto: texto ?? textos[tipo], botones: [{ id: 'cancelar', texto: 'Cancelar', secundario: true }] });
  }

  function elegirCasillaObjetivo(accion) {
    if (accion.tipo === 'atacar' || accion.tipo === 'capturar') {
      mostrarPrevision(accion);
    } else if (accion.tipo === 'intercambiar') {
      elegirQueDar(accion.aliadoId);
    } else {
      ejecutarYTerminar(accion);
    }
  }

  // ---------------------------------------------------------------
  // Equipo: usar un objeto, cambiar de arma e intercambiar con un aliado (REGLAS-3 apartado 4)
  // ---------------------------------------------------------------

  // Enseña una lista de opciones junto a la unidad (el menú, con título). `opciones`: { texto, detalle, icono, hacer }.
  function abrirEleccion(titulo, opciones) {
    const u = unidad(juego.seleccion);
    juego.fase = 'eleccion';
    juego.eleccion = { titulo, opciones };
    marcar([], [u.fila, u.columna]);
    const botones = opciones.map((o, i) => ({ id: `op${i}`, texto: o.texto, detalle: o.detalle, icono: o.icono }));
    botones.push({ id: 'cancelar', texto: 'Cancelar', secundario: true });
    vista.panel({ tipo: 'menu', titulo, ficha: fichaDeUnidad(u, juego.estado), botones, objetivos: [] });
  }

  // Cosa de la mochila como opción de lista: nombre, detalle (usos) e icono.
  function opcionDeItem(it, extra = {}) {
    const f = fichaDeItem(it);
    const detalle = f.tipo === 'arma' ? `${f.calidadNombre} · ${f.usos === null ? 'sin desgaste' : f.usos === 0 ? 'mellada' : `${f.usos}/${f.usosMax}`}` : (f.usos === null ? 'pasivo' : `${f.usos} ${f.usos === 1 ? 'uso' : 'usos'}`);
    return { texto: f.nombre, detalle, icono: { tipo: f.tipo, id: f.id }, ...extra };
  }

  // «Objeto»: lista de los objetos que sirven ahora; el que necesita elegir a quién lo aplica pasa a elegir objetivo.
  function elegirObjeto() {
    const u = unidad(juego.seleccion);
    const usar = reglas.accionesPosibles(juego.estado, u.id).filter((a) => a.tipo === 'usar');
    const porIndice = new Map();
    for (const a of usar) porIndice.set(a.indice, [...(porIndice.get(a.indice) ?? []), a]);
    const opciones = [...porIndice].map(([indice, lista]) => opcionDeItem(u.equipo.mochila[indice], {
      hacer: () => (lista.length === 1 ? ejecutarYTerminar(lista[0]) : elegirObjetivo('usar', { acciones: lista, texto: `Elige a quién aplicar ${fichaDeItem(u.equipo.mochila[indice]).nombre.toLowerCase()}.` })),
    }));
    if (opciones.length) abrirEleccion('Usar un objeto (gasta la acción)', opciones);
  }

  // «Equipar»: lista de las armas de la mochila que puede empuñar; cambiarlas es gratis y no cierra el menú.
  function elegirArma() {
    const u = unidad(juego.seleccion);
    const opciones = reglas.accionesPosibles(juego.estado, u.id).filter((a) => a.tipo === 'equipar')
      .map((a) => opcionDeItem(u.equipo.mochila[a.indice], { hacer: () => equiparYVolver(a) }));
    if (opciones.length) abrirEleccion('Empuñar (gratis, una vez por turno)', opciones);
  }

  // Cambiar de arma no gasta la acción: se anima y se vuelve al menú de la unidad.
  async function equiparYVolver(accion) {
    const ok = await ejecutar(accion);
    if (ok === 'error') { abrirMenu(); return; }
    if (!ok) return;
    guardarFirme(); // sin movimiento pendiente se guarda; con él, se guarda al terminar la acción
    abrirMenu();
  }

  // «Intercambiar», paso 1: elegir al aliado contiguo.
  function elegirAliadoParaIntercambio() {
    elegirObjetivo('intercambiar');
  }

  // Paso 2: qué le da (o «nada»). Las opciones salen de las acciones que de verdad caben. Si solo hay una, se salta.
  function elegirQueDar(aliadoId) {
    const u = unidad(juego.seleccion);
    const aliado = unidad(aliadoId);
    const validas = reglas.accionesPosibles(juego.estado, u.id).filter((a) => a.tipo === 'intercambiar' && a.aliadoId === aliadoId);
    const doy = [...new Set(validas.map((a) => a.doy))];
    if (doy.length === 1) { elegirQueRecibir(aliadoId, doy[0]); return; }
    const opciones = doy.map((d) => (d === null
      ? { texto: 'No dar nada', detalle: 'solo recibir', icono: null, hacer: () => elegirQueRecibir(aliadoId, null) }
      : opcionDeItem(u.equipo.mochila[d], { hacer: () => elegirQueRecibir(aliadoId, d) })));
    abrirEleccion(`Dar a ${aliado.nombre}`, opciones);
  }

  // Paso 3: qué recibe de él (o «nada»). Si solo cabe una cosa, se hace ya.
  function elegirQueRecibir(aliadoId, doy) {
    const u = unidad(juego.seleccion);
    const aliado = unidad(aliadoId);
    const validas = reglas.accionesPosibles(juego.estado, u.id).filter((a) => a.tipo === 'intercambiar' && a.aliadoId === aliadoId && a.doy === doy);
    if (validas.length === 1) { ejecutarIntercambio(validas[0]); return; }
    const opciones = validas.map((a) => (a.recibo === null
      ? { texto: 'No recibir nada', detalle: 'solo dar', icono: null, hacer: () => ejecutarIntercambio(a) }
      : opcionDeItem(aliado.equipo.mochila[a.recibo], { hacer: () => ejecutarIntercambio(a) })));
    abrirEleccion(`Recibir de ${aliado.nombre}`, opciones);
  }

  // Dar o cambiar es gratis: no agota a la unidad y se vuelve a su menú.
  async function ejecutarIntercambio(accion) {
    const ok = await ejecutar(accion);
    if (ok === 'error') { abrirMenu(); return; }
    if (!ok) return;
    guardarFirme();
    abrirMenu();
  }

  function mostrarPrevision(accion) {
    const u = unidad(juego.seleccion);
    const o = reglas.unidadPorId(juego.estado, accion.objetivoId);
    let prev;
    try {
      prev = reglas.preverCombate(juego.estado, u.id, o.id, { capturar: accion.tipo === 'capturar' });
    } catch (e) {
      vista.aviso(e.message);
      return;
    }
    juego.fase = 'prevision';
    juego.objetivoPrevio = accion;
    const celdas = [...juego.objetivos.values()].map((a) => {
      const t = reglas.unidadPorId(juego.estado, a.objetivoId);
      return { fila: t.fila, columna: t.columna, clase: a.objetivoId === o.id ? 'atacar' : 'objetivo' };
    });
    marcar(celdas, [u.fila, u.columna]);
    vista.panel({
      tipo: 'prevision', prevision: fichaDePrevision(prev, u, o),
      botones: [{ id: 'confirmar', texto: accion.tipo === 'capturar' ? 'Confirmar captura' : 'Confirmar ataque' }, { id: 'cancelar', texto: 'Cancelar', secundario: true }],
    });
  }

  // Aplica la acción de la unidad y deja la interfaz libre (o termina la partida).
  async function ejecutarYTerminar(accion) {
    const ok = await ejecutar(accion);
    if (ok === 'error') { volverALibre(); return; }
    if (!ok) return;
    juego.snapshot = null;
    if (comprobarFin()) return;
    guardarFirme();
    if (ofrecerTalento()) return;
    volverALibre();
  }

  // ---------------------------------------------------------------
  // Toques en el tablero
  // ---------------------------------------------------------------
  // Ficha de lo que hay en una casilla. Si hay una unidad elegida, la ficha del terreno dice lo que cuesta
  // entrar a ESA unidad (según su forma de moverse); si no, el coste a pie y lo que cambia para montados y voladores.
  function mostrarCasilla(fila, columna, botones = undefined) {
    const u = reglas.unidadEn(juego.estado, fila, columna);
    if (u) { vista.panel({ tipo: 'unidad', ficha: fichaDeUnidad(u, juego.estado), botones }); return; }
    const elegida = juego.seleccion ? unidad(juego.seleccion) : null;
    vista.panel({
      tipo: 'terreno', botones,
      terreno: fichaDeTerreno(reglas.terrenoEn(juego.estado, fila, columna), fila, columna, elegida ? { estado: juego.estado, unidad: elegida } : {}),
    });
  }

  function tocarCasilla(fila, columna) {
    if (juego.estado && aceleraSiOcupado()) return; // un toque durante una animación la acelera (no se pierde)
    if (ocupadoOFuera()) return;
    // Un toque que no cae en una casilla del tablero (fuera, decimal o no numérico) no hace nada.
    if (!Number.isInteger(fila) || !Number.isInteger(columna) || fila < 0 || fila >= reglas.FILAS || columna < 0 || columna >= reglas.COLUMNAS) return;
    juego.cursor = [fila, columna];
    vista.cursor(fila, columna);
    const u = reglas.unidadEn(juego.estado, fila, columna);
    const k = clave(fila, columna);

    switch (juego.fase) {
      case 'libre':
        if (u && esDelJugador(u) && turnoDelJugador()) seleccionar(u);
        else mostrarCasilla(fila, columna);
        break;
      case 'elegida': {
        const elegida = unidad(juego.seleccion);
        if (juego.destinos.has(k)) { moverA([fila, columna]); break; }
        if (u && u.id === elegida.id) { juego.snapshot = null; abrirMenu(); break; }
        if (u && esDelJugador(u)) { seleccionar(u); break; }
        // Casilla vacía fuera de alcance: se enseña su ficha para la unidad elegida y la selección se mantiene.
        mostrarCasilla(fila, columna, [{ id: 'cancelar', texto: 'Soltar' }]);
        break;
      }
      case 'menu':
        vista.aviso('Elige una acción o pulsa Cancelar.');
        break;
      case 'eleccion':
        vista.aviso('Elige una opción o pulsa Cancelar.');
        break;
      case 'objetivo':
      case 'prevision': {
        const accion = juego.objetivos.get(k);
        if (accion) elegirCasillaObjetivo(accion);
        else vista.aviso('Toca uno de los objetivos marcados.');
        break;
      }
      default:
        break;
    }
  }

  // ---------------------------------------------------------------
  // Botones y teclas
  // ---------------------------------------------------------------
  function cancelar() {
    if (ocupadoOFuera()) return;
    switch (juego.fase) {
      case 'elegida': volverALibre(); break;
      case 'menu': cancelarMenu(); break;
      case 'objetivo': abrirMenu(); break;
      case 'eleccion': if (juego.eleccionTalento) { juego.eleccionTalento = false; volverALibre(); } else abrirMenu(); break;
      case 'prevision': elegirObjetivo(juego.accionElegida); break;
      case 'confirmarFin': volverALibre(); break;
      default: break;
    }
  }

  function pulsar(id) {
    if (juego.estado && aceleraSiOcupado()) {
      // «Terminar turno» pulsado mientras se anima se guarda y se aplica al terminar (si no, el primer toque se perdía).
      if (id === 'terminarTurno' && juego.fase === 'animando' && juego.enCurso !== 'terminarTurno' && juego.cola.length < 2 && !juego.cola.includes(id)) juego.cola.push(id);
      return;
    }
    if (ocupadoOFuera()) return;
    switch (id) {
      case 'cancelar': cancelar(); break;
      case 'atacar': case 'capturar': case 'orden': case 'curar':
        if (juego.fase === 'menu') elegirObjetivo(id);
        break;
      case 'objeto': if (juego.fase === 'menu') elegirObjeto(); break;
      case 'equipar': if (juego.fase === 'menu') elegirArma(); break;
      case 'intercambiar': if (juego.fase === 'menu') elegirAliadoParaIntercambio(); break;
      case 'esperar':
        if (juego.fase === 'menu') ejecutarYTerminar({ tipo: 'esperar', unidadId: juego.seleccion });
        break;
      case 'confirmar':
        if (juego.fase === 'prevision' && juego.objetivoPrevio) ejecutarYTerminar(juego.objetivoPrevio);
        break;
      case 'terminarTurno': pedirTerminarTurno(); break;
      case 'si': if (juego.fase === 'confirmarFin') terminarTurno(); break;
      case 'no': if (juego.fase === 'confirmarFin') volverALibre(); break;
      default:
        // Una opción de una lista (qué objeto usar, qué arma empuñar, qué dar o recibir): «op0», «op1»…
        if (juego.fase === 'eleccion' && /^op\d+$/.test(String(id))) {
          const op = juego.eleccion?.opciones[Number(id.slice(2))];
          if (op) op.hacer();
        }
        break;
    }
  }

  // «Terminar turno»: si quedan unidades propias sin actuar, pide confirmación.
  function pedirTerminarTurno() {
    if (juego.fase !== 'libre' && juego.fase !== 'elegida') {
      if (juego.fase === 'menu' || juego.fase === 'objetivo' || juego.fase === 'prevision' || juego.fase === 'eleccion') vista.aviso('Termina o cancela la acción antes de terminar el turno.');
      return;
    }
    if (!turnoDelJugador()) return;
    const sinActuar = reglas.unidadesDeBando(juego.estado, juego.estado.bandoJugador).filter((u) => !u.actuado).length;
    if (sinActuar === 0) { terminarTurno(); return; }
    juego.fase = 'confirmarFin';
    marcar();
    vista.panel({
      tipo: 'confirmar', texto: sinActuar === 1 ? 'Te queda 1 unidad sin actuar. ¿Terminar el turno?' : `Te quedan ${sinActuar} unidades sin actuar. ¿Terminar el turno?`,
      botones: [{ id: 'si', texto: 'Sí, terminar turno' }, { id: 'no', texto: 'Seguir jugando', secundario: true }],
    });
  }

  async function terminarTurno() {
    if (juego.fase === 'animando' || juego.fase === 'maquina' || juego.fase === 'fin' || !turnoDelJugador()) return;
    const gen = juego.generacion;
    const ok = await ejecutar({ tipo: 'terminarTurno' });
    if (ok === 'error') { volverALibre(); return; }
    if (!ok || gen !== juego.generacion) return;
    if (comprobarFin()) return;
    guardarFirme(); // fin de turno: se guarda antes de que juegue la máquina, por si se cierra la página
    if (juego.estado.bandoActivo === juego.estado.bandoMaquina) await turnoMaquina();
    else volverALibre();
  }

  // ---------------------------------------------------------------
  // Turno de la máquina: aplica sus acciones una a una, animadas y con la interfaz bloqueada
  // ---------------------------------------------------------------
  const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

  async function turnoMaquina() {
    const gen = juego.generacion;
    juego.fase = 'maquina';
    juego.ritmo = 'normal';
    marcar();
    vista.panel({ tipo: 'ocupado' });
    cabecera();
    let acciones;
    try {
      acciones = reglas.turnoDeLaMaquina(juego.estado);
    } catch (e) {
      console.error('La máquina no pudo decidir:', e);
      acciones = [];
    }
    await pausa(pausaMaquina);
    let saltado = false;
    for (const accion of acciones) {
      if (gen !== juego.generacion) return;
      if (juego.estado.ganador || juego.estado.bandoActivo !== juego.estado.bandoMaquina) break;
      const antes = juego.estado;
      let r;
      try {
        r = reglas.aplicarAccion(antes, accion);
      } catch (e) {
        console.error('Acción de la máquina no válida:', accion, e);
        break;
      }
      juego.estado = r.estado;
      if (juego.ritmo === 'salto') { saltado = true; registrarEvoluciones(r.sucesos); } // el jugador saltó la animación: solo se aplica
      else await animarSeguro(r.sucesos, antes, r.estado, gen);
      if (gen !== juego.generacion) return;
      guardarFirme(); // cada jugada de la máquina ya terminada queda guardada
      if (juego.ritmo !== 'salto') await pausa(juego.ritmo === 'rapido' ? pausaMaquina / 3 : pausaMaquina);
    }
    if (gen !== juego.generacion) return;
    // Si algo ha ido mal y el turno sigue siendo de la máquina, se cierra para no dejar la partida atascada.
    if (!juego.estado.ganador && juego.estado.bandoActivo === juego.estado.bandoMaquina) {
      const antes = juego.estado;
      try {
        const r = reglas.aplicarAccion(antes, { tipo: 'terminarTurno' });
        juego.estado = r.estado;
        if (juego.ritmo === 'salto') { saltado = true; registrarEvoluciones(r.sucesos); } else await animarSeguro(r.sucesos, antes, r.estado, gen);
        guardarFirme();
      } catch (e) { console.error(e); }
    }
    if (gen !== juego.generacion) return;
    if (saltado) vista.sincronizar(juego.estado); // al saltar, la pantalla se pone de golpe como queda la partida
    fijarRitmo('normal');
    if (comprobarFin()) return;
    volverALibre();
  }

  // ---------------------------------------------------------------
  // Teclado: cursor de casilla
  // ---------------------------------------------------------------
  function moverCursor(df, dc) {
    if (!juego.estado || !Number.isFinite(df) || !Number.isFinite(dc)) return;
    const [f, c] = juego.cursor;
    const nf = Math.max(0, Math.min(reglas.FILAS - 1, f + df));
    const nc = Math.max(0, Math.min(reglas.COLUMNAS - 1, c + dc));
    juego.cursor = [nf, nc];
    vista.cursor(nf, nc);
    if (juego.fase === 'libre') mostrarCasilla(nf, nc);
  }

  function elegirConCursor() {
    tocarCasilla(...juego.cursor);
  }

  return {
    juego, empezar, continuar, aLaPrevia, puedeSalir, tocarCasilla, pulsar, cancelar, moverCursor, elegirConCursor,
    pedirTerminarTurno,
  };
}

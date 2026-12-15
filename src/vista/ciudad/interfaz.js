// Pantalla de la ciudad mexica: barra con los cuatro recursos, turno y edad, el mapa, la tarjeta de lo que se toca (solo cuando se toca),
// el botón de terminar turno, el turno de la máquina con sus movimientos, la celebración al cambiar de edad, el guardado y la pantalla final.
// Para quién: quien juega (móvil vertical primero). Módulo: Conquista · ciudad mexica (pantalla). Las reglas viven en src/conquista/ciudad/: aquí
// Fase 5: tocar una casilla lejana fija un destino (ruta con puntos y flecha →), botón «N sin tarea ›» para saltar al siguiente obrero libre y cola visible en la tarjeta del edificio.
// Fase 6: botón «+ Obra», punto de reunión, órdenes de soldado que duran y selección de grupo («Con los N cercanos»).
// solo se pide una orden, se enseña el resultado y se anima. Nunca se escribe en pantalla ninguna palabra de suerte (ni tirada, ni dado, ni azar).
// Fase 7: avisos «¡Enemigo a la vista!» y «¡Te atacan!» con salto de cámara, botón «Mi ciudad», lo que el rival hace en la niebla no se anima ni se rotula.
// Fase 12 (tiempo real, `&vivo=1`): el reloj avanza solo por pulsos con ⏸ ▶ ▶▶, las órdenes valen siempre, aviso de obreros ociosos en vez de «Terminar turno», aviso «¡Te atacan!» y guardado que reanuda en pausa.
// Fase 9: ritmo «normal / rápido» en ☰ (y animaciones un 30 % más cortas), mejoras de edificios en su tarjeta, sitios del mapa (tarjeta y aviso al tomarlos) y tiradores con su alcance.
// Fase 8: recursos marcados al elegir obrero, «Irá a: …» en el principal, motivo al tocar fuera al construir, toques durante una animación guardados, «Fuerte / Débil contra» en tarjetas y menú de entrenar.
// Fase 13: tarjeta con todas las acciones a la vista (rejilla), sin reescribirse en cada pulso; tiempos que quedan (mapa, tarjeta, pastillas de arriba); aviso de pausa.
// Fase 14 (pantalla): Población como apartado de la barra de arriba con desplegable, una sola barra de acciones abajo, márgenes de cámara según los menús, tarjeta plegable,
// tarjeta de edificio con «para qué sirve» y 2-4 acciones grandes, toque generoso (unidad > edificio > casilla) y marca de destino al dar una orden.

import {
  soldadosCercanos, seleccionarSoldados, CLASES_GRUPO, ejercitoDe, vivosDelGrupo, filtrarGrupo, resumenDeGrupo, turnosDeMarcha, obreroDeCampo, topeDeCorral, crearPartida, crearGuardado, descripcionPartida, aplicar, decidirOrden, sitiosDeObra, motivoNoSolar, obrasParaAyudar, objetivosDe, pendientesDe,
  motivoNoConstruir, planearMuro, motivoNoAvanzar, motivoNoEntrenar, motivoNoHayObrero, obrerosParaEntrenar, costeDeEntrenar, turnosDeEntrenar, motivoNoReclutar, recursoQueRecoge, ingresosPorTurno, costeTexto,
  alcanzables, vecinos4, unidadEn, edificioEn, nodoEn, unidadPorId, edificioPorId, esAldeano, esSoldado, esAtalaya, esVisiblePara, estaEscondida, casillaVista, recursosDe, poblacion,
  avanzarPulso, pulsosQueToca, msDePulso, segundosDeTurnos, TIEMPO_REAL, enemigosEnCiudad, enCiudad,
  civDe, figuraDe, vestir, ascensoDe, aldeanoLibre, distancia, motivoNoReparar, devolucionDeDesmantelar, REPARACION, principales, CIVILIZACIONES, topePoblacion, edadMinimaDe, costeDeEdificio, trabajoDeEdificio, edificioDeEntrega, techoPoblacion, datosAtalaya, aceptaEntrega, nombreEdificio, nombreEdad, edadDe, principal, statsEfectivos, edificiosDe, unidadesDe, ingresosDetalle, siguienteObjetivo, objetivosDeEdad, objetivoVivo, motivoNoInvestigar, cuantoRinde, sitioEn, casillaExplorada, sitioDisputado,
  CURA, SIGILO, MEJORAS, MEJORAS_CULTO, SITIOS, VOCAB, EDADES, BENDICIONES, bendicionPendiente, ofertaDe, bendicionesDeBando, CULTOS, cultoPendiente, ofertaDeCultos, idCulto, bonifPendiente, ofertaDeBonif, bonifBase, BONIF_CIV, RITUAL,
  formaDe, tipoTransformado, aldeanoTransformado, nombreTransformado, cierreActivo, puedeElegirCulto, ritualDe, motivoNoRitual,
  arbolDe, RECURSOS, NOMBRE_RECURSO, EDIFICIOS, UNIDADES, ENTRENAMIENTO, CREAR_COLA, enColaDe, enColaObreros, ORDEN_CONSTRUIBLES, TROPA_POR_EDAD, AVANCES_EDAD, CIUDADES, EDADES_JUGABLES, PRODUCCION,
} from '../../conquista/ciudad/index.js';
import * as REGLAS from '../../conquista/ciudad/index.js';
import { crearMapaVista } from './mapa-vista.js';
import { paletaDe, FORMAS as FORMAS_VISUALES } from './transformacion-visual-puro.js';
const edificioTransformado = (estado, bando, tipo, e = null) => REGLAS.edificioTransformado?.(estado, bando, tipo, e) ?? null; // {nombre, arte} del edificio transformado; si las reglas aún no lo tienen o no hay, se usa el normal
import { accionesDeEdificio, usoDeEdificio, lineaQueDa, desglosePoblacionPantalla, claseDePoblacion, lineasDePoblacion, contarToques, alcanceDeSeleccion, tituloDeGrupo, seleccionTrasGesto } from './pantalla-puro.js';
import { textoVersion } from './version.js';
import { htmlPortada, activarInicio } from './inicio.js'; // pantalla de inicio (portada con fondos que giran)
import { guiaDeRitual, tarjetaDeForma, avisoDeTransformacion, lineaDeGuia, textoDeObjetivoRitual, tipoEscenarioDe, nombreEscenarioDe, figuraDeObreroTransformado, textoDeCancelado } from './guia-ritual-puro.js';
import { tituloEscena, tarjetaDeDios, confirmacionDeDios, MS_CONFIRMACION } from './escena-dios-puro.js';
import { sinRepeticionDeFalta, idDePartida, guardarGrupos, leerGrupos } from './pulido-puro.js';
import { arbolHtml, irAEdadActual, dibujoDe } from './arbol-vista.js';
import { costeConIconos, viaDeCulto } from './menus-civ-puro.js';
import { novedadesDeEdad, textoMejorasNuevas, repartirEnPestanas, pestanaInicial, esUrgente, avisoDelPulso, siguienteEnLista } from './tarjetas-puro.js';
import { crearMinimapa } from './minimapa.js';
import { crearSonido } from './sonido.js'; // efectos sintetizados y música de fondo (solo en el navegador; ver sonido.js)
import { DIBUJOS, clavesConRespaldo, urlFiguraCiudad, claveTransformado } from './catalogo-dibujos.js';
import { urlFigura } from '../arte.js';
// Iconos dibujados de la pantalla (arte-comic/icono-<nombre>.webp). Decorativos: el texto de al lado ya dice qué son, así que van con alt vacío y medida fija.
// Si un icono no carga, el botón sigue teniendo su texto. El mineral de las minas se llama «obsidiana» en el dibujo.
const ICONO_RECURSO = { mineral: 'obsidiana' };
const icoPng = (nombre, lado = 18) => `<img alt="" width="${lado}" height="${lado}" src="arte-comic/icono-${nombre}.webp" draggable="false">`;
// Icono de cada avance de edad 1 y 2 (id de MEJORAS → dibujo). Los avances que no estén aquí se quedan como están.
const ICONO_AVANCE = { cestos: 'cestos-grandes', hachas: 'hachas-pulidas', acequias: 'acequias', cria: 'cria-selecta', escudos: 'escudos-cana', filo: 'filo-obsidiana',
  emplumados: 'dardos-emplumados', lanzadardos: 'lanzadardos-largo', muro: 'muro-reforzado', braseros: 'braseros-vigia',
  calzadas: 'calzadas', armadura: 'armadura-algodon', hierbas: 'hierbas-curacion', trueque: 'trueque-justo', flechas: 'flechas-fuego',
  orden: 'orden-guerreros', jinetes: 'jinetes-senor', tributo: 'tributo', ofrenda: 'ofrenda-lluvia', granmuralla: 'gran-muralla' };
// Signo de teclado de una acción → icono dibujado. Los signos que no están aquí (⛨ ⁂ ↶ ⚑ ✕) se quedan como estaban.
const ICONO_DE_SIGNO = { '⚒': 'construir', '⚔': 'atacar', '■': 'parar', '★': 'subir-era', '☺': 'poblacion', '☺☺': 'poblacion' };

const ayuda = () => `
<p><b>Empiezas con</b> el edificio principal, tres obreros y muy poco. Manda a uno al bosque y a otro a por comida; con madera, construye un Campo, manda un obrero a trabajarlo y la comida empezará a entrar.</p>
<p><b>Qué hay que hacer.</b> No hay tiempo límite: haz crecer tu ciudad y gana derribando todos los edificios principales rival (el mapa es cuadrado y el rival puede estar en cualquier lado: explora; desde la 2.ª edad puedes levantar una segunda base lejos de la primera). Si lo ves perdido, puedes rendirte desde «☰».</p>
<p><b>Soldados.</b> El edificio principal crea obreros y cada edificio militar crea su propia tropa: toca el edificio y pulsa «Crear…». Pagas el coste completo, la tropa espera en la cola del edificio y sale junto a él pasado un rato. Con «Punto de reunión» eliges adónde va la tropa que salga de ese edificio (la que ya tienes no se mueve). Para mejorar un soldado que ya tienes, tócalo y pulsa «Ascender».</p>
<p><b>Defensa.</b> Las empalizadas cierran el paso a todos, también a los tuyos: para salir pon una Puerta (tu gente pasa por ella; el rival tiene que derribarla). La torre y la puerta se pueden poner sobre un tramo tuyo ya hecho. Las atalayas disparan solas al enemigo que tengan a tiro.</p>
<p><b>Recursos.</b> La <b>comida</b> viene de la caza (la que más da, pero se acaba y se disputa), la recolección de ${VOCAB.cultivo}, la pesca, los Campos y los Corrales; toca el contador para ver de dónde viene cada minuto. La <b>madera</b> sale de los bosques, la <b>piedra</b> de las canteras y el <b>${NOMBRE_RECURSO.mineral}</b> de las Minas, que se construyen sobre un yacimiento.</p>
<p><b>Tu gente.</b> Toca a un obrero y luego una casilla azul para moverlo. Pegado a un recurso, lo recoge solo sin parar, y si se agota va solo al siguiente del mismo tipo. Si tocas una casilla lejana, camina solo hasta allí. Desde la tarjeta puede construir.</p>
<p><b>Magia.</b> La casa de la magia (de la 3.ª edad; «Casa de hechiceros», «Pabellón de adivinos» o «Casa de las runas» según tu pueblo) crea la unidad mágica, que hace daño a varios enemigos juntos desde lejos, y vende las mejoras de magia. También se sigue creando en el templo.</p>
<p><b>Defender la ciudad.</b> Tus obreros pegan poco, pero ayudan: elige un obrero y toca a un enemigo para que lo ataque. Si entran en tu ciudad, pulsa «¡A las armas!» (junto al aviso «¡Te atacan!» o en el edificio principal) y los obreros de dentro irán contra el enemigo sin salir de ella; luego vuelven solos a lo que hacían, o pulsa «Volver al trabajo». Con la mejora «Guardia» (en el edificio principal) este dispara solo a quien se acerca; «Baluarte» le da más vida y un segundo disparo, «Brasas» quema a los enemigos pegados a él y «Guarnición» deja refugiar hasta 6 obreros dentro (no reciben daño y cada uno suma un disparo flojo). Si se agota una reserva y las demás quedan lejos, tus obreros no se van solos: se quedan sin trabajo y te avisa.</p>
<p><b>Curar y reparar.</b> Un soldado herido que lleva un rato sin pelear y está dentro de tu ciudad se cura solo, despacio (el doble pegado al edificio principal o al templo). Fuera de la ciudad cura el sanador, que se entrena en el templo menor desde la 3.ª edad (el triple a quien no pelea). Para reparar un edificio dañado toca un obrero y después el edificio, o pulsa «Reparar» en su tarjeta: gasta algo de madera. Con «Desmantelar» deshaces un edificio tuyo y recuperas la mitad de lo que costó, menos si está dañado (no vale para el principal ni mientras lo golpean).</p>
<p><b>Ascender.</b> Toca un soldado: si tiene una clase mejor, el botón «Ascender» lo manda al edificio y paga solo la parte proporcional (menos que una unidad nueva). Con varios elegidos, asciende a todos los que se pueda pagar.</p>
<p><b>Bosque.</b> Quien está dentro de un bosque no se ve desde más de una casilla. Tu gente escondida lleva el rótulo «Escondida».</p>
<p><b>Edades.</b> Toca tu edificio principal para mejorarlo: al terminar la obra, todos tus edificios pasan a su dibujo de la edad nueva.</p>
<p><b>Mejoras.</b> Cada edificio terminado tiene mejoras que se compran una vez (tarjeta del edificio, «Mejoras: 1/2»): más recogida, más comida, soldados más duros, tiradores que llegan más lejos, muros más fuertes. Tardan un rato y el edificio sigue funcionando.</p>
<p><b>Sitios del mapa.</b> A medio camino hay un Manantial (comida), un Templo antiguo (la tropa se entrena antes) y un Mirador (ves un radio grande). Aparecen al explorarlos. Deja un soldado encima un rato sin enemigos pegados y son tuyos; si el rival hace lo mismo, los pierdes.</p>`;

export function crearInterfaz(raiz, { almacen, velocidad = 1, reducirMovimiento = false, alSalir = () => {} } = {}) {
  const el = document.createElement('div');
  el.className = 'ci'; el.hidden = true; el.dataset.fase = 'turno';
  el.innerHTML = `
    <div class="ci-escenario"></div>
    <div class="ci-barra">
      <div class="ci-recursos">${RECURSOS.map((r) => `<div class="ci-chip" data-acc="recurso" data-r="${r}" aria-label="${NOMBRE_RECURSO[r]}"><span class="ci-ico">${icoPng(ICONO_RECURSO[r] ?? r)}</span><b class="ci-num">0</b><span class="ci-mas"></span></div>`).join('')}<div class="ci-chip ci-chip--favor" data-r="favor" hidden><span class="ci-ico">✦</span><b class="ci-num">0</b><span class="ci-mas"></span></div></div>
      <button type="button" class="ci-redondo" data-acc="menu" aria-label="Menú">&#9776;</button>
      <div class="ci-sub"><span data-s="turno"></span><span data-s="edad"></span><span class="ci-bends" data-s="bends"></span><button type="button" class="ci-pob" data-acc="poblacion" aria-expanded="false" aria-label="Población"><span class="ci-ico">${icoPng('poblacion')}</span><span class="ci-pob__t">Población</span><b data-s="pob"></b></button></div>
    </div>
    <div class="ci-pobmenu" hidden></div>
    <div class="ci-meta" hidden><span class="ci-meta__txt" data-acc="objetivos" role="button" tabindex="0"></span><button type="button" class="ci-meta__x" data-acc="ocultar-meta" aria-label="Ocultar el objetivo">&times;</button></div>
    <div class="ci-guia" hidden></div>
    <div class="ci-aviso" role="status" hidden></div>
    <div class="ci-procesos" hidden></div>
    <div class="ci-pausa" role="status" hidden>En pausa · toca ▶ para seguir</div>
    <button type="button" class="ci-alerta" data-acc="alerta" hidden>¡Te atacan! ›</button>
    <button type="button" class="ci-armas" data-acc="armas" hidden>¡A las armas!</button>
    <div class="ci-hoja" hidden></div>
    <div class="ci-pie"><button type="button" class="ci-construir-global" data-acc="construir-global" aria-label="Construir"><span class="ci-pie__i">&#9874;</span><span>Construir</span></button><button type="button" class="ci-libres" data-acc="siguiente-libre" hidden></button><button type="button" class="ci-casa" data-acc="mi-ciudad" aria-label="Ir a mi ciudad"><span class="ci-pie__i">&#8962;</span><span>Mi ciudad</span></button><div class="ci-reloj" role="group" aria-label="Velocidad del juego" hidden><button type="button" data-acc="vel" data-v="pausa" aria-label="Pausa">&#9208;</button><button type="button" data-acc="vel" data-v="lenta" aria-label="Lento">&#9656;</button><button type="button" data-acc="vel" data-v="normal" aria-label="Normal">&#9654;</button><button type="button" data-acc="vel" data-v="rapida" aria-label="Rápido">&#9654;&#9654;</button></div></div>
    <div class="ci-ejer" hidden><button type="button" class="ci-ejer__ej" data-acc="ejercito" aria-label="Seleccionar todo el ejército"></button>${[1, 2, 3].map((g) => `<button type="button" class="ci-ejer__g" data-acc="grupo-guardado" data-g="${g}" aria-label="Grupo ${g}"><b>${g}</b><small></small></button>`).join('')}</div>
    <div class="ci-rival" hidden><span>Turno de la ciudad rival…</span><button type="button" data-acc="rapido">Más rápido</button></div>
    <div class="ci-celebra" hidden><div class="ci-celebra__destello"></div><div class="ci-celebra__cinta"><small></small><b></b></div></div>
    <button type="button" class="ci-version-nueva" data-acc="actualizar" hidden>Hay una versión nueva · Actualizar</button>
    <div class="ci-modal" hidden></div>`;
  raiz.append(el);
  const q = (s) => el.querySelector(s);
  const vista = crearMapaVista(q('.ci-escenario'), { reducirMovimiento, velocidad });
  const mini = crearMinimapa(el, { vista }); // esquina de abajo a la derecha: se repinta cada ~500 ms; tocar o arrastrar mueve la cámara
  const guardado = crearGuardado(almacen, { alAvisar: (t) => pista(t, 4000) });

  let estado = null, J = 'turquesa';
  let sel = null;               // { clase: 'unidad'|'edificio'|'nodo', id | fila, columna }
  let modo = null;              // { tipo: 'construir', edificio, inicio?, fin? } | { tipo: 'ayudar' } (con la empalizada, `inicio` y `fin` son las dos casillas del muro seguido, fase 15)
  let construirAbierto = false;
  let ultimoToque = null;       // fase 16: último toque sobre un soldado propio, para el doble toque (todo el ejército, de cualquier tipo)
  let grupo = false;            // con el soldado elegido: las órdenes van a todos los soldados cercanos
  let toquePendiente = null;       // un toque dado mientras la pantalla animaba: se guarda y se aplica al acabar (fase 8: ya no se pierden)
  let construirSinObrero = false; // el botón «Construir» de abajo: va el obrero libre más cercano al solar
  let guiaOculta = (() => { try { return almacen?.getItem('tactica-ciudad-guia-oculta') === '1'; } catch { return false; } })();
  let idPartida = null; const guardarGruposPantalla = () => { if (idPartida) guardarGrupos(almacen, idPartida, gruposGuardados); }; // v 13-31: los grupos viven en el navegador, ligados a la partida
  const gruposGuardados = { 1: [], 2: [], 3: [] }; // v 13-30: los ids de cada grupo guardado (solo en la memoria de la pantalla: no tocan la partida ni el guardado)
  let objPrevio = null, objHecho = null, objTimer = 0; // v 13-30: para el «✓ Hecho» breve de la franja de objetivos
  let ocupado = false, confirmarFin = false, temporizadorAviso = 0, temporizadorConfirmar = 0;
  // Tiempo real (fase 12): el reloj cuenta milisegundos y juega un pulso cada vez que se cumple lo que dura a la velocidad elegida.
  const leerOpc = (k) => { try { return almacen?.getItem(k) === '1'; } catch { return false; } };
  const sonido = crearSonido({ almacen }); sonido.enlazar(el); // el sonido nunca lanza hacia el juego; sin Web Audio no hace nada
  const guardarOpc = (k, v) => { try { almacen?.setItem(k, v ? '1' : '0'); } catch { /* no se recordará */ } };
  let opcPausarMenus = leerOpc('tactica-ciudad-pausarmenus');   // «Pausar al abrir menús» (apagada por defecto)
  let opcSaltoCamara = leerOpc('tactica-ciudad-saltocamara');   // «La cámara salta al ser atacado» (apagada por defecto)
  let opcPausarAlerta = leerOpc('tactica-ciudad-pausaralerta'); // «Pausar al tocar el aviso de ataque» (apagada por defecto)
  const reloj = { vel: 'normal', acum: 0, ultimo: 0, bloqueado: false, pausaAuto: false, velAntes: 'normal', alertaHasta: 0, alertaEn: null, ultimoGuardado: 0 };
  const segNormal = TIEMPO_REAL.segundosPorPulso.normal;
  const porMinuto = (porTurno) => Math.round(porTurno * 60 / (TIEMPO_REAL.pulsosPorTurno * segNormal)); // lo que da «por turno» expresado por minuto de juego
  const tiempoDeJuego = () => { const s = Math.round((estado?.vivo?.pulso ?? 0) * segNormal); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  // Ritmo (fase 9): «normal» ya es un 30 % más corto que antes; «rápido» va más del doble de deprisa. Se recuerda en el navegador.
  const RITMOS = { normal: 1.45, rapido: 3 };
  let ritmo = (() => { try { return almacen?.getItem('tactica-ciudad-ritmo') === 'rapido' ? 'rapido' : 'normal'; } catch { return 'normal'; } })();
  const velBase = () => velocidad * RITMOS[ritmo];
  vista.fijarVelocidadBase(velBase());
  const pausa = (ms) => new Promise((ok) => setTimeout(ok, reducirMovimiento ? Math.min(ms, 80) : ms / velBase()));

  // ---------------------------------------------------------------
  // Avisos pasajeros: un solo sitio (una tira fina bajo la barra de arriba, nunca sobre el pueblo), corto y que se va solo.
  // Si llega otro aviso, sustituye al anterior: nunca hay dos a la vez. El resumen del turno es una línea que se despliega al tocarla.
  // ---------------------------------------------------------------
  let avisoVa = null; // v 13-28: lo que hace el aviso al tocarlo (saltar al edificio o la unidad de la que habla); null = no se toca
  function ocultarAviso() { clearTimeout(temporizadorAviso); const a = q('.ci-aviso'); a.hidden = true; a.classList.remove('ci-aviso--abierto', 'ci-aviso--va'); a.innerHTML = ''; avisoVa = null; ajustarPausa(); }
  // La pastilla «En pausa» baja por debajo del aviso cuando hay uno a la vista (no se pisan); sin aviso vuelve a su sitio.
  function ajustarPausa() {
    const a = q('.ci-aviso'), p = q('.ci-pausa'); p.style.top = '';
    if (a.hidden || p.hidden) return;
    const raiz = el.getBoundingClientRect().top, hasta = a.getBoundingClientRect().bottom - raiz + 8;
    if (hasta > p.getBoundingClientRect().top - raiz) p.style.top = `${Math.round(hasta)}px`;
  }
  // Los avisos de las reglas nombran el edificio por su etiqueta («Atalaya terminada.»); en pantalla se usa el nombre que tiene según tu edad («Torre de vigía terminada.»).
  function nombrarAviso(l) {
    const edad = edadDe(estado, J);
    let s = String(l);
    for (const def of Object.values(EDIFICIOS)) {
      const nom = def.nombre?.[edad - 1];
      if (!nom || nom === def.etiqueta) continue;
      s = s.replace(`${def.etiqueta} terminada.`, `${nom} terminada.`).replace(`La obra de ${def.etiqueta.toLowerCase()} `, `La obra de ${nom.toLowerCase()} `);
    }
    return s;
  }
  function pista(texto, ms = 2600, detalle = '', va = null) {
    if (estado?.ganador) return;
    const a = q('.ci-aviso');
    avisoVa = va; a.classList.toggle('ci-aviso--va', !!va);
    a.innerHTML = `<span class="ci-aviso__linea"></span>${detalle ? `<div class="ci-aviso__mas">${detalle}</div>` : ''}`;
    a.querySelector('.ci-aviso__linea').textContent = texto;
    a.classList.remove('ci-aviso--abierto'); a.classList.toggle('ci-aviso--plegable', !!detalle);
    a.hidden = false; ajustarPausa();
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(ocultarAviso, ms);
  }
  function mostrarResumen(r) {
    const partes = RECURSOS.filter((k) => r.entra[k] > 0).map((k) => `+${r.entra[k]} ${NOMBRE_RECURSO[k]}`);
    const lineas = [...r.atacado, ...r.lineas].map(nombrarAviso);
    if (!partes.length && !lineas.length) return;
    const linea = `Turno ${r.turno}: ${partes.join(' ') || 'sin ingresos'}${lineas.length ? ` · ${lineas.length} aviso${lineas.length > 1 ? 's' : ''}` : ''} ▾`;
    pista(linea, 4500, lineas.map((l) => `<div>${l}</div>`).join(''));
  }

  // v 13-28: salta a la siguiente unidad sin tarea (el botón «Ociosos» y los avisos de «sin tarea» comparten esto). `soloObreros`: no cuenta la tropa.
  function saltarALibre(soloObreros = false) {
    const p = pendientesDe(estado, J), lista = soloObreros ? [...p.aldeanosLibres] : [...p.aldeanosLibres, ...p.tropa];
    const u2 = siguienteEnLista(lista, sel?.id);
    if (!u2) return false;
    sel = { clase: 'unidad', id: u2.id }; modo = null; construirAbierto = false; refrescar(); // sin mover la cámara: suele estar ya donde quiere mandarlo (v 14-38)
    return true;
  }
  // v 13-28: qué hace un aviso al tocarlo. `clase` sale de `claseDeAviso`; `antes`: lo que había antes del pulso, para saber qué es nuevo. Devuelve una función o null si no hay a dónde ir.
  function destinoDeAviso(clase, antes, res) {
    const salta = (clase2, ids) => () => {
      const lista = ids.map((id) => (clase2 === 'unidad' ? unidadPorId(estado, id) : edificioPorId(estado, id))).filter((x) => x && x.bando === J);
      const x = siguienteEnLista(lista, sel?.clase === clase2 ? sel.id : null);
      if (!x) { pista('Ya no está.', 1800); return; }
      sel = { clase: clase2, id: x.id }; modo = null; construirAbierto = false; refrescar(); vista.centrarEn(x.fila, x.columna);
    };
    if (clase === 'ociosos') return pendientesDe(estado, J).aldeanosLibres.length ? () => { saltarALibre(true); } : null;
    if (clase === 'edificio') { const ids = edificiosDe(estado, J).filter((e) => e.terminado && !antes.edificios.has(e.id)).map((e) => e.id); return ids.length ? salta('edificio', ids) : null; }
    if (clase === 'unidad') { const ids = unidadesDe(estado, J).filter((u) => !antes.unidades.has(u.id)).map((u) => u.id); return ids.length ? salta('unidad', ids) : null; }
    if (clase === 'mejora') {
      const tipos = (res?.mejoras ?? []).flatMap((id) => [MEJORAS[id]?.en, ...(MEJORAS[id]?.tambienEn ?? [])]).filter(Boolean);
      const ids = edificiosDe(estado, J).filter((e) => e.terminado && tipos.includes(e.tipo)).map((e) => e.id);
      return ids.length ? salta('edificio', ids) : null;
    }
    return null;
  }

  // ---------------------------------------------------------------
  // Qué se marca en el mapa según lo seleccionado
  // ---------------------------------------------------------------
  const seleccionada = () => (sel?.clase === 'unidad' ? unidadPorId(estado, sel.id) : null);
  // Fase 16: los soldados del grupo elegido que siguen vivos (si queda uno o ninguno, ya no es un grupo).
  const miembrosVivos = () => {
    if (sel?.clase !== 'unidad' || !sel.miembros) return null;
    const vivos = sel.miembros.filter((id) => unidadPorId(estado, id)?.bando === J);
    if (vivos.length < 2 || !vivos.includes(sel.id)) { delete sel.miembros; delete sel.ejercito; return null; }
    sel.miembros = vivos; return vivos;
  };
  const miTurno = () => !!estado && !ocupado && !estado.ganador && (!!estado.vivo || estado.bandoActivo === J);

  // Casillas por las que irá una unidad que camina sola hacia su destino (para enseñar la ruta).
  function rutaDeDestino(u) {
    const d = u.destino; if (!d) return null;
    const metas = (d.tipo === 'entrenar' || d.tipo === 'entregar') ? (() => { const e = edificioPorId(estado, d.edificio); return e ? vecinos4(e.fila, e.columna) : []; })() : d.metas;
    const { coste, previo } = alcanzables(estado, u, 60);
    let mejor = null;
    for (const [f, c] of metas) { const g = coste.get(`${f},${c}`); if (g !== undefined && (!mejor || g < mejor.g)) mejor = { g, k: `${f},${c}` }; }
    if (!mejor) return null;
    const ruta = [];
    for (let k = mejor.k; k && k !== `${u.fila},${u.columna}`; k = previo.get(k)) ruta.unshift(k.split(',').map(Number));
    return ruta;
  }

  // Solares válidos para un edificio: los del obrero elegido o, con el botón «Construir» de abajo, los de cualquier obrero disponible.
  function solaresDe(u, tipo) {
    if (!construirSinObrero) return sitiosDeObra(estado, u, tipo);
    const vistos = new Map();
    for (const x of unidadesDe(estado, J).filter((y) => esAldeano(y) && !y.actuado && !y.movido && !y.obra)) for (const s of sitiosDeObra(estado, x, tipo)) vistos.set(`${s.fila},${s.columna}`, s);
    return [...vistos.values()];
  }

  // Reservas que el obrero elegido alcanza este turno (o tiene ya pegadas), con el recurso y lo que da por turno. Se enseñan las 10 más cercanas para no llenar la pantalla.
  function recursosAlcanzables(u) {
    if (u.movido || u.actuado || u.obra) return [];
    const { coste } = estado.vivo ? alcanzables(estado, u, 60) : alcanzables(estado, u); // en tiempo real camina solo hasta donde haga falta
    const lista = [];
    for (const n of estado.nodos) {
      const factor = UNIDADES[u.tipo].recoge?.[n.fuente] ?? 0;
      if (!factor || n.cantidad <= 0 || !casillaVista(estado, J, n.fila, n.columna)) continue;
      if (['yacimiento', 'cobre', 'oro'].includes(n.fuente) && !edificioEn(estado, n.fila, n.columna)?.terminado) continue;
      const llega = coste.has(`${n.fila},${n.columna}`) || vecinos4(n.fila, n.columna).some(([f, c]) => coste.has(`${f},${c}`));
      if (llega) lista.push({ f: n.fila, c: n.columna, recurso: n.tipo, texto: `+${estado.vivo ? porMinuto(cuantoRinde(estado, J, n.fuente, factor)) : cuantoRinde(estado, J, n.fuente, factor)}`, d: Math.abs(n.fila - u.fila) + Math.abs(n.columna - u.columna) });
    }
    return lista.sort((a, b) => a.d - b.d).slice(0, 10);
  }

  // Fase 15 (muro seguido): el plan del muro que se está eligiendo (null si no se está eligiendo ninguno).
  const esMuro = () => modo?.tipo === 'construir' && modo.edificio === 'empalizada';
  const planDeMuro = () => (esMuro() && modo.inicio ? planearMuro(estado, J, modo.inicio, modo.fin ?? modo.inicio) : null);
  // La barra del muro dentro de la tarjeta plegada: cuántos tramos, cuánto cuesta, cuántos caben y los dos botones grandes (levantar / cancelar).
  function barraDeMuro() {
    const p = planDeMuro();
    if (!p) return '';
    if (p.error) return `<div class="ci-muro"><div class="ci-muro__t">${escapar(p.error)}</div><div class="ci-muro__b"><button type="button" class="ci-btn ci-btn--sec" data-acc="muro-no">Cancelar</button></div></div>`;
    const n = p.casillas.length, sal = p.saltadas.length;
    const solo = !modo.fin || (modo.fin[0] === modo.inicio[0] && modo.fin[1] === modo.inicio[1]);
    const texto = solo
      ? 'Inicio marcado. Toca dónde acaba el muro, o levanta solo este tramo.'
      : `<b>${n} tramo${n === 1 ? '' : 's'}</b> · ${costeTexto(p.costeTotal)}${p.caben < n ? ` · con lo que tienes caben <b>${p.caben}</b>` : ''}${sal ? ` · se saltan ${sal} casilla${sal === 1 ? '' : 's'} (aspa roja)` : ''}`;
    const ok = p.caben > 0
      ? `<button type="button" class="ci-btn" data-acc="muro-ok">${solo ? 'Un solo tramo' : `Levantar ${p.caben} tramo${p.caben === 1 ? '' : 's'}`}<small>${costeTexto(p.coste)}</small></button>`
      : `<button type="button" class="ci-btn ci-btn--no" data-acc="muro-ok" data-motivo="${escapar(p.falta ?? p.saltadas[0]?.motivo ?? 'No se puede levantar ningún tramo ahí.')}">Levantar<small>no llega</small></button>`;
    return `<div class="ci-muro"><div class="ci-muro__t">${texto}</div><div class="ci-muro__b">${ok}<button type="button" class="ci-btn ci-btn--sec" data-acc="muro-no">Cancelar</button></div></div>`;
  }

  function calcularMarcas() {
    const m = { mover: [], atacar: [], obra: [], ayuda: [], ruta: [], bandera: estado.jugadores[J].reunion ? [estado.jugadores[J].reunion.fila, estado.jugadores[J].reunion.columna] : null, seleccion: null, trabajo: new Map() };
    const edSel = sel?.clase === 'edificio' ? edificioPorId(estado, sel.id) : null;
    if (edSel && edSel.bando === J && edSel.tipo !== 'principal' && edSel.reunion) m.bandera = [edSel.reunion.fila, edSel.reunion.columna]; // v 13-29: al tocar un edificio militar se ve SU punto de reunión
    for (const u of unidadesDe(estado, J)) {
      if (u.destino) {
        if (u.destino.tipo === 'entregar' && u.carga) m.trabajo.set(u.id, { recurso: u.carga.recurso, texto: `${Math.floor(u.carga.cantidad)} →`, carga: true }); // lleva su carga a entregar
        else m.trabajo.set(u.id, '→');
        const rt = rutaDeDestino(u); if (rt) m.ruta.push(...rt);
      }
      else if (u.obra || u.repara) m.trabajo.set(u.id, '⚒');
      else { const r = recursoQueRecoge(estado, u); if (r) m.trabajo.set(u.id, u.carga && u.carga.cantidad > 0 ? { recurso: u.carga.recurso, texto: `${Math.floor(u.carga.cantidad)}`, carga: true } : { recurso: r.recurso, texto: `+${r.cuanto}` }); } // recogiendo: icono del recurso y número (la carga que lleva encima, si la hay)
    }
    const u = seleccionada();
    if (sel?.clase === 'unidad' && !u) sel = null;
    m.modo = !!modo;
    if (estado.vivo) { // fase 16: campos sin obrero y lo que guarda cada corral
      m.sinTrabajo = new Set(estado.edificios.filter((x) => x.bando === J && x.terminado && x.tipo === 'milpa' && !obreroDeCampo(estado, x)).map((x) => x.id));
      m.corrales = new Map(estado.edificios.filter((x) => x.bando === J && x.terminado && x.tipo === 'corral').map((x) => [x.id, { n: x.acumulado ?? 0, tope: topeDeCorral(estado, x) }]));
    }
    if (u) {
      m.seleccion = [u.fila, u.columna]; m.seleccionUnidad = u.id;
      const mv = miembrosVivos(); if (mv) m.grupo = new Set(mv); // cada soldado del grupo lleva su aro en el mapa
      if (u.bando === J && estado.vivo && (u.destino?.tipo === 'entregar' || u.carga)) { const ed = u.destino?.tipo === 'entregar' ? edificioPorId(estado, u.destino.edificio) : edificioDeEntrega(estado, u); if (ed) m.entrega = [[ed.fila, ed.columna]]; }
    }
    else if (sel?.clase === 'edificio') { const e = edificioPorId(estado, sel.id); if (e) m.seleccion = [e.fila, e.columna]; else sel = null; }
    else if (sel?.clase === 'nodo' || sel?.clase === 'sitio') m.seleccion = [sel.fila, sel.columna];
    if (u && u.bando === J && miTurno()) {
      if (modo?.tipo === 'construir') {
        m.obra = solaresDe(u, modo.edificio).map((s) => [s.fila, s.columna]); m.atenuar = true; // el resto del mapa se apaga
        const p = planDeMuro();
        if (p) m.muro = { ok: p.pagables, falta: p.casillas.slice(p.caben), salta: p.saltadas.map((x) => [x.fila, x.columna]), inicio: modo.inicio }; // fase 15: la línea del muro seguido
      }
      else if (modo?.tipo === 'ayudar') m.ayuda = obrasParaAyudar(estado, u).map((o) => [o.edificio.fila, o.edificio.columna]);
      else {
        if (!u.movido && !u.actuado && !estado.vivo) {
          for (const k of alcanzables(estado, u).coste.keys()) {
            const [f, c] = k.split(',').map(Number);
            const e = edificioEn(estado, f, c);
            if ((f === u.fila && c === u.columna) || unidadEn(estado, f, c) || (e && !esAtalaya(e))) continue;
            m.mover.push([f, c]);
          }
        }
        m.atacar = objetivosDe(estado, u).map((o) => [o.fila, o.columna]);
        if (esAldeano(u) || u.tipo === 'cazador') m.recursos = recursosAlcanzables(u); // lo que este obrero puede recoger, con su icono y lo que da
      }
    }
    if (modo?.tipo === 'entrenar' && miTurno()) { // en el modo entrenar se marcan quienes pueden entrar en el edificio
      const edi = edificioPorId(estado, modo.edificio);
      if (edi) m.ayuda = obrerosParaEntrenar(estado, edi, modo.unidadTipo, true).map((o) => [o.obrero.fila, o.obrero.columna]);
    }
    return m;
  }

  // ---------------------------------------------------------------
  // La tarjeta de abajo (solo aparece al tocar algo)
  // ---------------------------------------------------------------
  // Fase 13: botones con icono (dibujo o signo), nombre y coste; lo que aún no se puede se ve apagado con el motivo corto; el detalle largo sale al mantener pulsado.
  const icoImg = (src) => `<img class="ci-b-ico" alt="" src="${src}" draggable="false">`;
  const glifo = (g) => (ICONO_DE_SIGNO[g] ? `<img class="ci-b-ico" alt="" width="28" height="28" src="arte-comic/icono-${ICONO_DE_SIGNO[g]}.webp" draggable="false">` : `<span class="ci-b-glifo">${g}</span>`);
  // Una estadística de la ficha de unidad con su barra: <span.ci-stat[data-k]> <b> valor </b> <span.ci-stat__barra><i style=width:%></i></span> </span>
  const barraStat = (k, nombre, valor, pct) => `<span class="ci-stat" data-k="${k}">${nombre} <b>${valor}</b><span class="ci-stat__barra" aria-hidden="true"><i style="width:${Math.max(4, Math.min(100, Math.round(pct)))}%"></i></span></span>`;
  const icoTropa = (t) => { const f = (t === 'aldeano' && !REGLAS.esPacto(estado, J) && figuraDeObreroTransformado(estado, J)) || figuraDe(civDe(estado, J), tipoTransformado(estado, J, t), 1); return f ? icoImg(urlFiguraCiudad(f[0], f[1])) : glifo(t === 'aldeano' ? '☺' : '●'); };
  const carpetaIconos = () => (CIVILIZACIONES[civDe(estado, J)].dibujos.iconos ?? CIVILIZACIONES[civDe(estado, J)].dibujos.carpeta); // (los nórdicos usan los mexicas: `iconos`)  los iconos de los avances de Japón están en su carpeta (mismos nombres)
  const icoEdificio = (tipo, delPacto = false) => { const ft = cierreActivo(estado, J) || delPacto ? formaDe(estado, J) : null; if (ft && edificioTransformado(estado, J, tipo)?.arte && DIBUJOS[claveTransformado(ft, tipo)]?.imagen) return icoImg(DIBUJOS[claveTransformado(ft, tipo)].imagen); for (const k of clavesConRespaldo({ tipo, edad: edadMinimaDe(estado, tipo), civ: civDe(estado, J) })) { const d = DIBUJOS[k]; if (d?.imagen) return icoImg(d.imagen); } return glifo('⌂'); };
  const escapar = (t) => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const motivoCorto = (m) => { const p = m.replace(/<[^>]*>/g, '').split(/[.:]/)[0].trim(); return p.length > 34 ? `${p.slice(0, 33)}…` : p; };
  const btn = (acc, titulo, sub, motivo0, datos = '', { ico = '', info = '' } = {}, motivo = sinRepeticionDeFalta(motivo0)) =>
    `<button type="button" class="ci-btn${motivo ? ' ci-btn--no' : ''}" data-acc="${acc}" ${datos} ${motivo ? `data-motivo="${escapar(motivo)}"` : ''} ${info ? `data-info="${escapar(info)}"` : ''}>${ico}<span class="ci-b-t">${titulo}</span>${sub ? `<small>${costeConIconos(sub)}</small>` : ''}${motivo ? `<small class="ci-b-mot">${escapar(motivoCorto(motivo))}</small>` : ''}</button>`;
  const grupo2 = (t) => `<div class="ci-grupo">${t}</div>`;
  const turnosTxt = (n) => `${n} turno${n === 1 ? '' : 's'}`;
  // Los edificios que construye un obrero, agrupados, todos a la vista (sin submenús).
  const GRUPOS_OBRA = [['Casa y mina', ['casa', 'mina', 'mercado', 'templo', 'magia', 'principal']], ['Comida', ['milpa', 'corral', 'molino']], ['Recogida', ['granero', 'lenera', 'canteria']], ['Guerra', ['guerreros', 'puesto', 'dardos', 'cuadra']], ['Defensa', ['empalizada', 'puerta', 'atalaya']], ['Maravilla', ['maravilla']]];

  // Lo que lleva encima un obrero y adónde lo llevará («Lleva 7 de madera → Leñera»). `yendo`: ya va de camino.
  function textoCarga(u, yendo = false) {
    const n = Math.floor(u.carga?.cantidad ?? 0);
    if (!(n > 0)) return '';
    const ed = u.destino?.tipo === 'entregar' ? edificioPorId(estado, u.destino.edificio) : edificioDeEntrega(estado, u);
    const donde = ed ? ` → ${nombreEdificio(estado, ed)}` : '';
    return `${yendo ? 'Va a entregar. ' : ''}Lleva ${n} de ${NOMBRE_RECURSO[u.carga.recurso]}${donde}.`;
  }

  function tarjetaUnidad(u) {
    const def = UNIDADES[u.tipo], st = statsEfectivos(estado, u), mia = u.bando === J;
    let estadoTxt = '';
    if (mia) {
      if (u.postura === 'defender') estadoTxt = 'Defiende esta posición: ataca a quien entre en su alcance.';
      else if (u.destino?.tipo === 'perseguir') estadoTxt = 'Persigue y ataca a su objetivo cada turno.';
      else if (u.destino?.tipo === 'amover') estadoTxt = 'Avanza peleando con lo que encuentre.';
      else if (u.destino?.tipo === 'entregar' && u.carga) estadoTxt = textoCarga(u, true);
      else if (u.destino) estadoTxt = 'Camina sola hacia su destino (ruta marcada).';
      else if (u.obra) estadoTxt = 'Construyendo.';
      else { const r = recursoQueRecoge(estado, u); estadoTxt = r ? `Recoge ${NOMBRE_RECURSO[r.recurso]}: +${r.cuanto} por turno.${u.carga?.cantidad > 0 ? ` ${textoCarga(u)}` : ''}` : (esAldeano(u) ? 'Libre: toca un recurso marcado o una casilla azul.' : 'Lista para moverse o atacar.'); }
    } else estadoTxt = `De ${CIUDADES[u.bando].nombre}.`;
    const esc = mia && estaEscondida(estado, u) ? `<span class="ci-tag">${def.sigilo ? 'Oculto' : 'Escondida'}</span>` : '';
    const acciones = [];
    if (mia && miTurno()) {
      if (esAldeano(u)) {
        const culto = estado.jugadores[J].culto;
        const gruposObra = culto ? [...GRUPOS_OBRA, [CULTOS[culto].nombre, CULTOS[culto].edificios.map((x) => `${idCulto(culto)}_${x.clave}`)]] : GRUPOS_OBRA; // los cultos: sus dos edificios, en su propio grupo
        for (const [titulo, lista] of gruposObra) { // agrupados por el orden (casa y mina · comida · recogida · guerra · defensa); en tiempo real, «Recogida» lleva título
          const tipos = lista.filter((t) => ORDEN_CONSTRUIBLES.includes(t) && !(EDIFICIOS[t].soloVivo && !estado.vivo));
          if (!tipos.length) continue;
          acciones.push(grupo2(titulo === 'Recogida' ? 'Recogida: aquí entregan los obreros' : titulo)); // cada grupo con su título, para que no se mezclen
          for (const t of tipos) {
            const dp = REGLAS.esObreroDelPacto(u); // fase 3 (pactos): el obrero del pacto ofrece lo transformado
            const mot = u.actuado ? 'Ya ha actuado este turno.' : motivoNoConstruir(estado, J, t, false, u);
            const edadMin = edadMinimaDe(estado, t), cerrada = edadMin > edadDe(estado, J);
            acciones.push(btn('construir', `${cerrada ? '🔒 ' : ''}${cierreActivo(estado, J) || (dp && edificioTransformado(estado, J, t)) ? nombreTransformado(estado, J, t) : t === 'atalaya' && edadDe(estado, J) === 1 ? EDIFICIOS[t].nombre[0] : EDIFICIOS[t].etiqueta}`, `${cerrada ? nombreEdad(edadMin) : costeTexto(costeDeEdificio(estado, J, t))} · ${turnosTxt(trabajoDeEdificio(estado, J, t))}`, mot, `data-t="${t}"`, { ico: icoEdificio(t, dp), info: `${EDIFICIOS[t].cuenta} (Tiempo con un solo obrero; con más, menos.)` }));
          }
        }
        if (REGLAS.esPacto(estado, J) && !u.pacto) { // fase 3 (pactos): un obrero común se sacrifica y pasa a ser del pacto (pagando el tributo)
          const nom = aldeanoTransformado(estado, J)?.nombre ?? 'obrero del pacto', c = REGLAS.costeObreroDelPacto(estado, J);
          acciones.push(btn('obrerodelpacto', `Convertir en ${nom.toLowerCase()}`, `Tributo: ${c.favor} de ${CULTOS[formaDe(estado, J)].recurso}`, REGLAS.motivoNoObreroDelPacto(estado, J, u) ?? '', '', { ico: glifo('☠'), info: 'Solo los obreros del pacto levantan los edificios del pacto: crean una zona donde tus edificios de siempre no crecen y sus unidades luchan mejor.' }));
        }
        if (obrasParaAyudar(estado, u).length) acciones.push(btn('ayudar', 'Ayudar en una obra', '', '', '', { ico: glifo('⚒'), info: 'Toca después la obra a la que quieres ayudar.' }));
        const libres = pendientesDe(estado, J).aldeanosLibres; // v 14-38: mandar a todos los ociosos a la vez a un sitio
        if (libres.length > 1 && libres.some((x) => x.id === u.id)) acciones.push(btn('ociosos', `Mandar a los ${libres.length} ociosos`, '', '', `data-on="${modo?.tipo === 'ociosos' ? 1 : 0}"`, { ico: glifo('☺'), info: 'Toca después el sitio al que quieres mandarlos: un árbol, una cantera, un campo o una casilla.' }));
      } else {
        const n = soldadosCercanos(estado, u).length;
        acciones.push(btn('amover', 'Atacar y avanzar', '', '', `data-on="${modo?.tipo === 'amover' ? 1 : 0}"`, { ico: glifo('⚔'), info: 'Camina hacia la casilla que toques y pelea con lo que encuentre por el camino.' }));
        acciones.push(btn('defender', 'Defender aquí', '', '', '', { ico: glifo('⛨'), info: 'Se queda y ataca a quien entre en su alcance.' }));
        if (n > 1 && !miembrosVivos()) acciones.push(btn('grupo', `Con los ${n} cercanos`, grupo ? 'sí' : 'no', '', `data-on="${grupo ? 1 : 0}"`, { ico: glifo('⁂'), info: 'Si está activado, las órdenes van a todos los soldados cercanos.' }));
      }
      if (u.origen && u.movido && !u.actuado) acciones.push(btn('deshacer', 'Deshacer movimiento', '', '', '', { ico: glifo('↶') }));
      if (!u.actuado) acciones.push(btn('quieto', 'Quedarse', '', '', '', { ico: glifo('■') }));
    }
    if (mia && estado.vivo && !esAldeano(u)) { // v 13-22: ascender (el ascenso barato de siempre, ahora a la vista en la ficha del soldado)
      const as = ascensoDe(estado, u);
      if (as) {
        const mismos = miembrosVivos() ? sel.miembros.map((id) => unidadPorId(estado, id)).filter((x) => x && x.tipo === u.tipo) : [u];
        const tanda = tandaDeAscenso(mismos), nombreX = UNIDADES[as.tipo].nombre;
        const n = tanda.length > 1 ? tanda.length : 1, coste = {}; for (const [r, c] of Object.entries(as.coste)) coste[r] = c * n;
        const mixto = miembrosVivos() && sel.miembros.some((id) => unidadPorId(estado, id)?.tipo !== u.tipo), apagado = !!as.motivo || tanda.length === 0; // v 13-31: con varios elegidos solo sale si son de la misma clase y se puede pagar
        if (!(miembrosVivos() && (mixto || apagado))) acciones.push(btn('ascender', n > 1 ? `Ascender ${n}` : `Ascender a ${nombreX}`, n > 1 ? `a ${nombreX} · ${costeTexto(coste)}` : costeTexto(as.coste), as.motivo ?? (n === 0 ? 'No llega para ninguno.' : ''), '', { ico: icoTropa(as.tipo), info: `Cuesta menos que entrenar un ${nombreX.toLowerCase()} nuevo (${costeTexto(UNIDADES[as.tipo].coste)}). Camina hasta el edificio y entra.` }));
      }
    }
    const notaSigilo = def.sigilo ? `<div class="ci-nota"><b>Oculto:</b> el enemigo no lo ve hasta tenerlo a ${SIGILO.radio} casillas. Si ataca, se deja ver un rato aunque se aleje.</div>` : ''; // fase 28
    const notas = `${notaSigilo}${def.papel ? `<div class="ci-nota"><b>${def.papel.rol}.</b> Fuerte contra: ${def.papel.fuerte}. Débil contra: ${def.papel.debil}.</div>` : ''}${mia && !esAldeano(u) ? `<div class="ci-nota">Toca una casilla roja para atacar, o una azul para moverte.</div>` : ''}${mia && esAldeano(u) && !u.movido ? `<div class="ci-nota">Toca una casilla azul para moverlo, o un recurso marcado para que lo recoja.</div>` : ''}`;
    const mv = miembrosVivos(), resG = mv ? resumenDeGrupo(estado, mv) : null;
    const textoGrupo = !resG ? '' : `<div class="ci-stats"><span>Soldados <b>${resG.n}</b></span><span>Vida total <b>${resG.pv}/${resG.pvMax}</b></span></div><div class="ci-gcomp">${resG.tipos.map((t) => `${t.n} × ${escapar(t.nombre)}`).join(' · ')}</div>
      ${CLASES_GRUPO.some(([k]) => resG.clases[k] > 0 && resG.clases[k] < resG.n) ? `<div class="ci-gfila">${CLASES_GRUPO.filter(([k]) => resG.clases[k] > 0 && resG.clases[k] < resG.n).map(([k, t]) => `<button type="button" class="ci-gchip" data-acc="filtrar-grupo" data-c="${k}">${t} (${resG.clases[k]})</button>`).join('')}</div>` : ''}
      <div class="ci-gfila"><span>Guardar grupo</span>${[1, 2, 3].map((g) => `<button type="button" class="ci-gchip ci-gchip--num${gruposGuardados[g].length ? ' ci-gchip--lleno' : ''}" data-acc="guardar-grupo" data-g="${g}" aria-label="Guardar como grupo ${g}">${g}</button>`).join('')}</div>`;
    return {
      titulo: mv ? tituloDeGrupo({ ejercito: !!sel.ejercito || resG.tipos.length > 1, nombre: def.nombre, n: sel.miembros.length }) : esAldeano(u) && aldeanoTransformado(estado, u.bando) && (!REGLAS.esPacto(estado, u.bando) || u.pacto) ? aldeanoTransformado(estado, u.bando).nombre : esAldeano(u) && !((parseInt(u.id.replace(/\D/g, ''), 10) || 0) % 2) ? (civDe(estado, u.bando) !== 'mexica' ? 'Campesina' : 'Obrera') : nombreTransformado(estado, u.bando, u.tipo),
      sub: miembrosVivos() ? `${CIUDADES[u.bando].nombre} · toca o arrastra a una casilla para moverlos juntos` : `${CIUDADES[u.bando].nombre}`,
      texto: textoGrupo || `<div class="ci-stats">${barraStat('vida', 'Vida', `${u.pv}/${u.pvMax}`, u.pv / Math.max(1, u.pvMax) * 100)}${barraStat('fuerza', 'Fuerza', st.fue, st.fue / 16 * 100)}${barraStat('defensa', 'Defensa', st.def, st.def / 8 * 100)}${barraStat('mueve', 'Mueve', st.mov, st.mov / 7 * 100)}${st.alcance > 1 ? `<span>Alcance <b>${st.alcanceMin > 1 ? `${st.alcanceMin}-${st.alcance}` : st.alcance}</b></span>` : ''}</div><div>${estadoTxt} ${esc}</div>`,
      detalle: notas,
      acciones,
    };
  }

  // Tarjeta de un edificio (fase 14): nombre y vida, una línea de «para qué sirve», lo que da (si no tiene acciones) y sus 2 a 4 acciones grandes con icono, nombre, coste y tiempo,
  // apagadas con el motivo corto cuando no se pueden. Mejoras y cancelar van en una fila más pequeña debajo. Lo que hace ahora se ve en el panel de cuenta atrás.
  const iconoAccion = (i) => (i.tipo === 'tropa' ? icoTropa(i.valor) : i.tipo === 'edificio' ? icoEdificio(i.valor) : glifo(i.valor));
  const datosHtml = (d) => Object.entries(d).map(([k, v]) => `data-${k}="${v}"`).join(' ');
  const botonDeAccion = (a, mini = false) => btn(a.acc, a.titulo, a.sub, a.motivo, datosHtml(a.datos), { ico: mini ? (a.acc === 'investigar' && ICONO_AVANCE[a.datos?.m] ? `<img class="ci-b-ico ci-b-ico--mini" alt="" width="22" height="22" src="${carpetaIconos()}icono-${ICONO_AVANCE[a.datos.m]}.webp" draggable="false">` : '') : iconoAccion(a.icono), info: a.info }).replace('class="ci-btn', mini ? 'class="ci-btn ci-btn--mini' : 'class="ci-btn ci-btn--gran');
  // Los soldados (de uno en uno, en orden) a los que alcanza el dinero para ascender, con el mismo ascenso que el primero.
  function tandaDeAscenso(unidades) {
    const rec = { ...recursosDe(estado, J) }, salida = [];
    for (const x of unidades) {
      const as = ascensoDe(estado, x); if (!as || as.motivo) continue;
      if (!Object.entries(as.coste).every(([r, c]) => rec[r] >= c)) break;
      for (const [r, c] of Object.entries(as.coste)) rec[r] -= c;
      salida.push(x);
    }
    return salida;
  }
  const pestanaPor = new Map(), urgenteAntes = new Map(); // pestaña elegida por edificio (mientras dure la sesión) y si había algo urgente la última vez
  let desmantelarPendiente = null; // id del edificio cuyo «Desmantelar» espera el segundo toque
  function tarjetaEdificio(e) {
    if (desmantelarPendiente && desmantelarPendiente !== e.id) desmantelarPendiente = null;
    const mia = e.bando === J, nombre = edificioTransformado(estado, e.bando, e.tipo, e)?.nombre ?? nombreEdificio(estado, e), def = EDIFICIOS[e.tipo];
    const acts = accionesDeEdificio(estado, J, e, { activo: miTurno(), confirmaDesmantelar: desmantelarPendiente });
    // v 13-28: con más de 6 botones se reparten en pestañas (Crear · Mejoras · Defensa); los botones son los mismos, solo cambian de sitio.
    const rep = repartirEnPestanas(acts);
    let grandes = acts.filter((a) => a.grupo === 'principal'), mas = acts.filter((a) => a.grupo === 'mas'), pestanas = null, pestanaActiva = null;
    if (hojaClave !== `edificio:${e.id}`) urgenteAntes.delete(e.id); // tarjeta recién abierta: si hay algo urgente, se abre «Defensa»
    if (rep.pestanas) {
      const urg = esUrgente(acts);
      pestanaActiva = pestanaInicial(rep.pestanas, { recordada: pestanaPor.get(e.id), urgente: urg, urgenteAntes: urgenteAntes.get(e.id) ?? false });
      urgenteAntes.set(e.id, urg); pestanaPor.set(e.id, pestanaActiva);
      const dentro = rep.pestanas.find((p) => p.id === pestanaActiva).acciones;
      grandes = dentro.filter((a) => a.grupo === 'principal'); mas = dentro.filter((a) => a.grupo === 'mas');
      pestanas = rep.pestanas.map((p) => ({ id: p.id, nombre: p.nombre, urgente: p.urgente }));
    } else urgenteAntes.delete(e.id);
    let detalle = `<div>${def.cuenta}</div>`;
    if (e.terminado && mia && e.tipo === 'principal') {
      const ru = estado.jugadores[J].reunion;
      const destinoNuevos = ru ? (ru.fijada ? 'tu punto de reunión' : (NOMBRE_RECURSO[estado.nodos.find((n) => Math.abs(n.fila - ru.fila) + Math.abs(n.columna - ru.columna) <= 1)?.tipo] ?? 'el último recurso que mandaste')) : null;
      detalle += `<div class="ci-nota">${ru ? `<b>Los obreros nuevos irán a: ${destinoNuevos}.</b> Salen ya con tarea (bandera amarilla).` : 'Manda un obrero a un recurso y los nuevos irán solos a la misma clase de recurso, o fija un punto de reunión.'}${e.repetir ? ` Quedan ${e.cuantos + 1} obreros encargados.` : ''}${e.produccion ? ` <b>Cola: ${(e.produccion ? 1 : 0) + (e.colaObreros?.length ?? 0)} de ${CREAR_COLA}.</b> Cada toque en «Crear obrero» añade uno.` : ''}</div>`;
    }
    if (e.terminado && mia && ENTRENAMIENTO[e.tipo]) {
      const enCola = (e.entrena ? 1 : 0) + (e.cola?.length ?? 0), rr = e.reunion;
      detalle += `<div class="ci-nota"><b>Cola: ${enCola} de ${CREAR_COLA}.</b> Pulsa «Crear…»: pagas el coste completo y la tropa sale junto al edificio${rr ? ' y va a su punto de reunión (bandera amarilla)' : ''}. Si ya hay una en marcha, espera su turno. Pasar de edad añade opciones: las unidades anteriores se siguen pudiendo crear.</div>`;
    }
    const lista = [...Object.entries(MEJORAS), ...Object.entries(MEJORAS_CULTO)].filter(([, m]) => m.en === e.tipo || m.tambienEn?.includes(e.tipo));
    if (lista.length && e.terminado && mia) {
      const j = estado.jugadores[J];
      detalle += `<div class="ci-nota"><b>Mejoras: ${lista.filter(([id]) => j.mejoras.includes(id)).length}/${lista.length}</b>${lista.filter(([id]) => j.mejoras.includes(id)).map(([, m]) => `<br>✔ ${m.nombre}: ${m.texto}`).join('')}</div>`;
    }
    if (estado.vivo && mia && e.terminado && e.pv < e.pvMax) detalle += `<div class="ci-nota"><b>Dañado.</b> Para repararlo toca un obrero y después este edificio, o pulsa «Reparar» (gasta madera; más obreros, más rápido).</div>`;
    const campoVivo = estado.vivo && mia && e.terminado && (e.tipo === 'milpa' || e.tipo === 'corral'); // fase 16: campos y corrales con trabajo
    const obreroCampo = campoVivo ? obreroDeCampo(estado, e) : null;
    let da = !grandes.length && mia && !(campoVivo && e.tipo === 'milpa' && !obreroCampo) ? lineaQueDa(estado, e, estado.vivo ? porMinuto : null) : '';
    if (campoVivo && e.tipo === 'corral') da = `Guardado: ${e.acumulado ?? 0} de ${topeDeCorral(estado, e)} de comida${obreroCampo ? ' · un obrero la recoge' : ' · manda un obrero a recogerla'}`;
    if (campoVivo && e.tipo === 'milpa' && !obreroCampo) da = 'Sin obrero: no da nada. Toca un obrero y después este campo.';
    const texto = `<div class="ci-uso">${campoVivo ? EDIFICIOS[e.tipo].cuentaVivo : usoDeEdificio(e.tipo)}</div>${da ? `<div class="ci-da">${da}</div>` : ''}${e.bando !== J ? '<div class="ci-nota">Es de la ciudad rival.</div>' : ''}`;
    return {
      titulo: nombre, sub: mia ? nombreEdad(edadDe(estado, e.bando)) : `${CIUDADES[e.bando].nombre} · ${nombreEdad(edadDe(estado, e.bando))}`, vida: `${e.pv}/${e.pvMax}`,
      texto, detalle, acciones: grandes.map((a) => botonDeAccion(a)), mas: mas.map((a) => botonDeAccion(a, true)), columnas: Math.min(4, Math.max(1, grandes.length)), pestanas, pestanaActiva,
    };
  }

  // Fase 15 (4.ª edad): aviso claro a los dos bandos cuando empieza y cuando se termina una Maravilla, y al caer. La cuenta atrás se ve en el reloj de arriba.
  let marcaMaravilla = null, marcaCerco = null;
  // Fase 16: si el jugador cierra un cerco con la muralla y no hay puerta, se le avisa (solo cuando cambian sus muros, para no cargar cada cuadro).
  function vigilarCerco() {
    const mios = estado.edificios.filter((e) => e.bando === J && e.terminado && (e.tipo === 'empalizada' || e.tipo === 'puerta' || e.sobreMuro));
    const marca = mios.map((e) => `${e.tipo[0]}${e.fila},${e.columna}`).join('|');
    if (marcaCerco === null) { marcaCerco = marca; return; }
    if (marca === marcaCerco) return;
    marcaCerco = marca;
    if (mios.some((e) => e.tipo === 'empalizada') && turnosDeMarcha(estado, J) === Infinity) pista('Tu muralla no tiene puerta: nadie puede salir. Toca un tramo y elige «Puerta en este tramo».', 7000);
  }
  const tiempoDe = (seg) => `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}`;
  function vigilarMaravilla() {
    const m = estado.maravilla, marca = m ? `${m.bando}${m.id}${m.terminado ? 'T' : 'O'}` : '';
    if (marcaMaravilla === null) { marcaMaravilla = marca; return; } // al abrir la partida no se avisa de lo que ya había
    if (marca === marcaMaravilla) return;
    const antes = marcaMaravilla; marcaMaravilla = marca;
    if (!m) { if (antes) pista('La Maravilla ha caído: se acabó la cuenta atrás.', 5000); return; }
    const mia = m.bando === J;
    if (!m.terminado) pista(mia ? 'Has empezado tu Maravilla. Si la terminas y aguanta en pie, ganas.' : '¡El rival ha empezado una Maravilla! Si la termina y aguanta, gana: ve a derribarla.', 6000);
    else pista(mia ? '¡Tu Maravilla está terminada! Aguanta en pie hasta que acabe la cuenta atrás y ganarás.' : '¡El rival ha terminado su Maravilla! Si aguanta en pie hasta el fin de la cuenta atrás, gana: derríbala ya.', 8000);
  }
  function tarjetaNodo(f, c) {
    const n = nodoEn(estado, f, c);
    const t = estado.mapa[f][c];
    if (n?.fuente === 'cobre' || n?.fuente === 'oro') {
      const cobre = n.fuente === 'cobre';
      return { titulo: `Yacimiento de ${cobre ? 'cobre' : 'oro'}`, sub: NOMBRE_RECURSO.mineral, texto: `<div>Queda ${n.cantidad}. Desde la ${cobre ? EDADES[2] : EDADES[3]} se puede poner una Mina encima y dejar un obrero pegado: ${PRODUCCION[n.fuente]} por turno (más que el mineral del principio). Cuenta en el mismo contador de mineral.</div>`, acciones: [] };
    }
    if (n?.fuente === 'yacimiento') return { titulo: `Yacimiento de ${VOCAB.yacimiento}`, sub: NOMBRE_RECURSO.mineral, texto: `<div>Queda ${n.cantidad}. Construye una Mina encima y deja un obrero pegado: ${PRODUCCION.yacimiento} por turno.</div>`, acciones: [] };
    if (n) {
      const nombres = { venado: 'Manada de venados', guajolote: VOCAB.bandada, silvestre: VOCAB.silvestre, pesca: 'Pesca', bosque: 'Bosque', cantera: 'Cantera' };
      const inagotable = n.fuente === 'pesca';
      return { titulo: nombres[n.fuente], sub: NOMBRE_RECURSO[n.tipo], texto: `<div>${inagotable ? 'No se agota, pero da poco.' : `Quedan ${n.cantidad} de ${NOMBRE_RECURSO[n.tipo]}.`} Rinde ${PRODUCCION[n.fuente]} por turno a quien la trabaja${['venado', 'guajolote'].includes(n.fuente) ? ' (los guerreros, la mitad)' : ''}.</div>${['venado', 'guajolote', 'pesca'].includes(n.fuente) ? '<div class="ci-nota">Se caza estando encima o pegado a ella.</div>' : n.fuente === 'cantera' ? '<div class="ci-nota">Se saca desde una casilla pegada.</div>' : ''}`, acciones: [] };
    }
    if (t === 'B') return { titulo: 'Bosque', sub: 'madera', texto: '<div>Da madera a quien está dentro o pegado hasta que se agota. Quien está dentro no se ve desde más de una casilla.</div>', acciones: [] };
    if (t === 'A') return { titulo: 'Lago', sub: '', texto: `<div>Agua: no se puede cruzar. Junto a la orilla se pesca y, en la edad siguiente, se hacen ${VOCAB.campoAgua}.</div>`, acciones: [] };
    if (t === 'R') return { titulo: 'Cantera', sub: 'piedra', texto: '<div>Roca de la que se saca piedra: el obrero se pone pegado a ella.</div>', acciones: [] };
    return null;
  }

  // Tarjeta de un sitio del mapa (fase 9): qué da, de quién es y cómo se toma.
  function tarjetaSitio(x) {
    const def = SITIOS[x.tipo];
    const dueno = !x.dueno ? 'Sin dueño' : x.dueno === J ? 'Es tuyo' : `De ${CIUDADES[x.dueno].nombre}`;
    const mio = unidadesDe(estado, J).find((u) => u.fila === x.fila && u.columna === x.columna);
    const estadoToma = x.dueno === J ? '' : mio ? (sitioDisputado(estado, J, x) ? '<div><b>Disputado:</b> hay un enemigo pegado y no se puede tomar.</div>' : '<div><b>Tomando:</b> si tu unidad sigue aquí al empezar tu próximo turno sin enemigos pegados, es tuyo.</div>') : '<div class="ci-nota">Para tomarlo: toca un soldado (o un obrero), toca esta casilla y déjalo encima un turno entero sin enemigos pegados. Si el rival hace lo mismo, lo pierdes.</div>';
    return { titulo: def.nombre, sub: dueno, texto: `<div>${def.cuenta}${x.tipo === 'manantial' ? ` (+${def.comida} por turno).` : x.tipo === 'mirador' ? ` (radio ${def.radio}).` : ''}</div>${estadoToma}`, acciones: [] };
  }

  // Tiempo real: las tarjetas están escritas en turnos; aquí se pasan a segundos y a «por minuto» (la cuenta sale de TIEMPO_REAL, no de este archivo).
  function aTiempoReal(html) {
    return html
      .replace(/(\d+(?:\.\d+)?) turnos?\b/g, (_, n) => `${segundosDeTurnos(Number(n))} s`)
      .replace(/\+(\d+) por turno/g, (_, n) => `+${porMinuto(Number(n))} por minuto`)
      .replace(/(\d+) por turno/g, (_, n) => `${porMinuto(Number(n))} por minuto`)
      .replace(/uno por turno/g, 'uno tras otro')
      .replace(/cada turno/g, 'sin parar')
      .replace(/ un turno entero/g, ` unos ${segundosDeTurnos(1)} s`)
      .replace(/ Ya ha actuado este turno\./g, '');
  }
  // ---------------------------------------------------------------
  // Lo que tarda cada cosa (fase 13): cuenta atrás clara en el mapa, en la tarjeta y arriba
  // ---------------------------------------------------------------
  const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000 - 1e-6)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  // Lo que falta (en turnos de juego) pasado a tiempo según la velocidad elegida, con la parte de pulso ya transcurrida (así baja suave, segundo a segundo).
  function restoEnTexto(turnos, tasa = 1) {
    if (!estado?.vivo) { const n = Math.max(1, Math.ceil(turnos / Math.max(1, tasa) - 1e-9)); return `${n} turno${n > 1 ? 's' : ''}`; }
    const ms = msDeVel(), K = TIEMPO_REAL.pulsosPorTurno;
    const pulsos = Math.max(0, turnos / tasa) * K - (reloj.vel === 'pausa' ? 0 : reloj.acum / ms);
    return mmss(Math.max(0, pulsos) * ms);
  }
  // Qué está haciendo un edificio (o qué obra es): título, cuánto falta (en «unidades de turno»), a qué ritmo baja, el total, el icono y la cola.
  function infoProceso(e) {
    const def = EDIFICIOS[e.tipo];
    if (!e.terminado) {
      const n = unidadesDe(estado, e.bando).filter((u) => esAldeano(u) && u.obra === e.id && Math.abs(u.fila - e.fila) + Math.abs(u.columna - e.columna) === 1).length;
      return { clave: 'obra', titulo: `Construyendo ${(def.nombre?.[edadDe(estado, e.bando) - 1] ?? def.etiqueta).toLowerCase()}`, rest: Math.max(0, trabajoDeEdificio(estado, e.bando, e.tipo) - e.progreso), tasa: n, total: trabajoDeEdificio(estado, e.bando, e.tipo), icono: '⚒', sinGente: n === 0 };
    }
    if (e.entrena) {
      const tot = (t, de) => turnosDeEntrenar(t, de !== 'aldeano', estado, e.bando);
      const cola = (e.cola ?? []).map((it, i) => ({ titulo: nombreTransformado(estado, e.bando, it.tipo), turnos: tot(it.tipo, it.de), i: i + 1, tipo: it.tipo })); // v 13-34: cada trabajo se puede cancelar (i = su número: 0 el que se hace, 1… los que esperan)
      return { clave: 'entrena', titulo: `${e.entrena.directo ? 'Creando' : 'Entrenando'} ${nombreTransformado(estado, e.bando, e.entrena.tipo).toLowerCase()}`, rest: e.entrena.restante, tasa: 1, total: Math.max(1, tot(e.entrena.tipo, e.entrena.de)), icono: '⚔', cola, tipo: e.entrena.tipo, trabajos: enColaDe(e) };
    }
    if (e.produccion) {
      const mas = e.cuantos > 0 ? e.cuantos : 0;
      const cola = (e.colaObreros ?? []).map((t, i) => ({ titulo: nombreTransformado(estado, e.bando, t), turnos: UNIDADES[t].turnos, i: i + 1, tipo: t })); // v 13-33: los ya pagados, uno por línea como en los cuarteles
      if (mas) cola.push({ titulo: `${mas} más en cola`, turnos: mas * UNIDADES[e.produccion.tipo].turnos });
      return { clave: 'produccion', titulo: `Creando ${nombreTransformado(estado, e.bando, e.produccion.tipo).toLowerCase()}`, rest: e.produccion.restante, tasa: 1, total: Math.max(1, UNIDADES[e.produccion.tipo].turnos), icono: '☺', cola, tipo: e.produccion.tipo, trabajos: enColaObreros(e), pendientes: mas };
    }
    if (e.investiga) return { clave: 'investiga', titulo: `Mejora: ${MEJORAS[e.investiga.id].nombre}`, rest: e.investiga.restante, tasa: 1, total: Math.max(1, MEJORAS[e.investiga.id].turnos), icono: '✦' };
    const av = e.tipo === 'principal' ? estado.jugadores[e.bando]?.avance : null;
    if (av) return { clave: 'avance', titulo: `Subiendo a la ${nombreEdad(edadDe(estado, e.bando) + 1)}`, rest: av.restante, tasa: 1, total: AVANCES_EDAD[edadDe(estado, e.bando) - 1].turnos, icono: '★' };
    return null;
  }
  const restoAhora = (p) => { // lo que falta ahora mismo (turnos), contando la parte del pulso ya pasada
    if (!estado?.vivo || reloj.vel === 'pausa') return p.rest;
    return Math.max(0, p.rest - p.tasa * (reloj.acum / msDeVel()) / TIEMPO_REAL.pulsosPorTurno);
  };
  function htmlProceso(p) {
    const pausa = estado.vivo && reloj.vel === 'pausa' ? ' ⏸' : '';
    const cuenta = p.sinGente ? 'parada: sin obreros' : `quedan ${restoEnTexto(p.rest, p.tasa)}${pausa}`;
    const fr = Math.min(100, Math.max(0, 100 * (1 - restoAhora(p) / p.total)));
    const equis = (i, tipo, que) => (p.trabajos && i != null ? `<button type="button" class="ci-proc__x" data-acc="cancelar-trabajo" data-i="${i}" data-u="${tipo}" aria-label="Cancelar ${escapar(que.toLowerCase())}">&#10005;</button>` : ''); // v 13-34
    const filaCola = (p.cola ?? []).map((c, i) => `<span class="ci-proc__it"><span>${i + 2}. ${c.titulo} · ${estado.vivo ? mmss(c.turnos * TIEMPO_REAL.pulsosPorTurno * msDeVel()) : turnosTxt(c.turnos)}</span>${equis(c.i, c.tipo, c.titulo)}</span>`).join('');
    const cabCola = p.trabajos ? `<span class="ci-proc__n"><b>Cola: ${p.trabajos} de ${CREAR_COLA}</b>${p.trabajos > 1 || p.pendientes ? `<button type="button" class="ci-proc__todo" data-acc="cancelar-todo">Cancelar todo</button>` : ''}</span>` : '';
    let totalTxt = '';
    if (p.cola?.length) { const t = p.rest + p.cola.reduce((a, c) => a + c.turnos, 0); totalTxt = `<span class="ci-proc__tot">Total: <b data-cuenta-tot data-rest="${t}">${restoEnTexto(t, 1)}</b></span>`; }
    return `<div class="ci-proc__fila"><span class="ci-proc__ico">${p.icono}</span><span class="ci-proc__t">${p.titulo}</span><b class="ci-cuenta" data-cuenta data-rest="${p.rest}" data-tasa="${p.tasa}" data-sin="${p.sinGente ? 1 : 0}">${cuenta}</b>${equis(0, p.tipo, p.titulo)}</div>
      <div class="ci-proc__barra"><i data-barra data-rest="${p.rest}" data-tasa="${p.tasa}" data-total="${p.total}" style="width:${fr.toFixed(1)}%"></i></div>${filaCola || cabCola ? `<div class="ci-proc__cola">${cabCola}${filaCola}${totalTxt}</div>` : ''}`;
  }
  // Cada 100 ms: los números y barras con cuenta atrás bajan sin repintar nada más (ni la tarjeta ni el mapa se reconstruyen).
  function actualizarCuentas() {
    if (!estado) return;
    const pausa = estado.vivo && reloj.vel === 'pausa' ? ' ⏸' : '';
    for (const n of el.querySelectorAll('[data-cuenta]')) {
      if (n.dataset.sin === '1') continue;
      const t = `quedan ${restoEnTexto(Number(n.dataset.rest), Number(n.dataset.tasa) || 1)}${pausa}`;
      if (n.textContent !== t) n.textContent = t;
    }
    for (const n of el.querySelectorAll('[data-cuenta-tot]')) { const t = restoEnTexto(Number(n.dataset.rest), 1); if (n.textContent !== t) n.textContent = t; }
    for (const n of el.querySelectorAll('[data-barra]')) {
      const p = { rest: Number(n.dataset.rest), tasa: Number(n.dataset.tasa), total: Number(n.dataset.total) };
      n.style.width = `${Math.min(100, Math.max(0, 100 * (1 - restoAhora(p) / p.total))).toFixed(1)}%`;
    }
    for (const n of el.querySelectorAll('[data-pastilla]')) { const t = restoEnTexto(Number(n.dataset.rest), 1) + pausa; if (n.textContent !== t) n.textContent = t; }
  }
  // Indicador fijo arriba mientras dure una mejora o un cambio de edad (toca para ir al edificio).
  function pintarPastillas() {
    const cont = q('.ci-procesos');
    if (!estado || estado.ganador) { cont.hidden = true; return; }
    const lista = edificiosDe(estado, J).filter((e) => e.terminado).map((e) => ({ e, p: infoProceso(e) })).filter((x) => x.p && ['avance', 'investiga'].includes(x.p.clave)).slice(0, 3);
    cont.hidden = !lista.length;
    const html = lista.map(({ e, p }) => `<button type="button" class="ci-pastilla" data-acc="ir-edificio" data-id="${e.id}"><span>${p.icono}</span><span class="ci-pastilla__t">${p.titulo}</span><b data-pastilla data-rest="${p.rest}">${restoEnTexto(p.rest, 1)}</b></button>`).join('');
    if (cont.dataset.h !== html) { cont.dataset.h = html; cont.innerHTML = html; }
  }
  // Lo mismo para el mapa: qué texto y qué barra lleva cada edificio en este instante.
  vista.fijarProceso((e) => {
    const p = infoProceso(e);
    if (!p) return null;
    return { frac: 1 - restoAhora(p) / p.total, texto: p.sinGente ? 'sin obreros' : restoEnTexto(p.rest, p.tasa), icono: p.icono, cola: p.cola?.length ?? 0 };
  });

  // Se pone al día un trozo de la pantalla SIN reconstruirlo: solo cambia lo que ha cambiado (texto, atributos), así no se pierde el desplazamiento,
  // el foco ni el toque a medias de un botón (fase 13: antes la tarjeta se reescribía entera en cada pulso).
  function sincronizar(v, n) {
    if (v.nodeType === 3 || n.nodeType === 3) { if (v.textContent !== n.textContent) v.textContent = n.textContent; return; }
    for (const a of [...v.attributes]) if (!n.hasAttribute(a.name)) v.removeAttribute(a.name);
    for (const a of n.attributes) if (v.getAttribute(a.name) !== a.value) v.setAttribute(a.name, a.value);
    const cv = [...v.childNodes], cn = [...n.childNodes];
    if (cv.length !== cn.length || cv.some((x, i) => x.nodeType !== cn[i].nodeType || (x.nodeType === 1 && x.tagName !== cn[i].tagName))) { v.innerHTML = n.innerHTML; return; }
    cv.forEach((x, i) => sincronizar(x, cn[i]));
  }
  let hojaClave = '', infoAbierta = false, hojaPlegada = false, dedoEnHoja = false;
  function dibujarHoja() {
    const hoja = q('.ci-hoja');
    let t = null, proc = null;
    if (estado && sel) {
      if (sel.clase === 'unidad') { const u = unidadPorId(estado, sel.id); if (u) t = tarjetaUnidad(u); }
      else if (sel.clase === 'edificio') { const e = edificioPorId(estado, sel.id); if (e) { t = tarjetaEdificio(e); if (e.bando === J) proc = infoProceso(e); } }
      else if (sel.clase === 'sitio') { const x = sitioEn(estado, sel.fila, sel.columna); if (x) t = tarjetaSitio(x); }
      else t = tarjetaNodo(sel.fila, sel.columna);
    }
    el.dataset.hoja = t && !estado.ganador ? '1' : '0';
    if (!t || estado.ganador) { const estaba = !hoja.hidden; hoja.hidden = true; hoja.innerHTML = ''; hojaClave = ''; vista.reservarAbajo(false); if (estaba) medirMargenes(); return; }
    vista.reservarAbajo(true);
    t.detalle ??= ''; t.acciones ??= []; t.mas ??= [];
    if (estado.vivo) { t.texto = aTiempoReal(t.texto); t.detalle = aTiempoReal(t.detalle); t.acciones = t.acciones.map(aTiempoReal); t.mas = t.mas.map(aTiempoReal); }
    const clave = `${sel.clase}:${sel.id ?? `${sel.fila},${sel.columna}`}`;
    const nueva = hoja.hidden || clave !== hojaClave;
    if (!nueva && dedoEnHoja) return; // con un dedo sobre la tarjeta no se toca nada de ella: así el botón que se pulsa no desaparece a mitad del toque (se pone al día al soltar)
    const nBotones = t.acciones.length;
    const plegada = hojaPlegada || ['construir', 'entrenar', 'reunion', 'ayudar', 'amover', 'ociosos'].includes(modo?.tipo); // eligiendo un destino la tarjeta se queda en una tira para no tapar el mapa
    const dibEd = sel.clase === 'edificio' ? (() => { const e = edificioPorId(estado, sel.id); return e ? icoEdificio(e.tipo) : ''; })() : ''; // dibujo del edificio en la cabecera (menus-civ.css)
    const html = `<div class="ci-hoja__cab${dibEd ? ' ci-hoja__cab--dib' : ''}">${dibEd ? `<span class="ci-hoja__dib">${dibEd}</span>` : ''}<b>${t.titulo}</b><span>${t.sub}</span>${t.vida ? `<span class="ci-vida">♥ ${t.vida}</span>` : ''}${t.detalle ? `<button type="button" class="ci-i" data-acc="info" aria-label="Más información" aria-pressed="${infoAbierta ? 'true' : 'false'}">i</button>` : ''}<button type="button" class="ci-plegar" data-acc="plegar" aria-label="${plegada ? 'Desplegar la tarjeta' : 'Plegar la tarjeta'}">${plegada ? '&#9652;' : '&#9662;'}</button><button type="button" class="ci-x" data-acc="cerrar" aria-label="Cerrar">&times;</button></div>
      <div class="ci-proc" ${proc ? '' : 'hidden'}>${proc ? htmlProceso(proc) : ''}</div>${barraDeMuro()}${t.pestanas ? `<div class="ci-pest" role="tablist">${t.pestanas.map((p) => `<button type="button" role="tab" class="ci-pest__b${p.id === t.pestanaActiva ? ' ci-pest__b--on' : ''}" aria-selected="${p.id === t.pestanaActiva ? 'true' : 'false'}" data-acc="pestana" data-p="${p.id}"${p.urgente ? ' data-urgente="1"' : ''}>${p.nombre}</button>`).join('')}</div>` : ''}
      <div class="ci-hoja__cuerpo"><div class="ci-hoja__txt">${t.texto}</div><div class="ci-det" ${infoAbierta && t.detalle ? '' : 'hidden'}>${t.detalle}</div><div class="ci-hoja__acc${t.columnas ? '' : (nBotones >= 9 ? ' ci-hoja__acc--4' : '')}"${t.columnas ? ` style="--cols:${t.columnas}"` : ''}>${t.acciones.join('')}</div>${t.mas.length ? `<div class="ci-hoja__mas">${t.mas.join('')}</div>` : ''}</div>`;
    const antes = hoja.dataset.plegada, pestAntes = hoja.dataset.pest ?? '';
    hoja.dataset.plegada = plegada ? '1' : '0'; hoja.dataset.pest = t.pestanaActiva ?? '';
    hoja.hidden = false;
    const arriba = () => { if (pestAntes !== hoja.dataset.pest) { const c = hoja.querySelector('.ci-hoja__cuerpo'); if (c) c.scrollTop = 0; } }; // otra pestaña: se empieza desde arriba
    if (!nueva && antes !== hoja.dataset.plegada) { sincronizarHoja(html); arriba(); medirMargenes(); return; }
    if (nueva) { hoja.innerHTML = html; hojaClave = clave; const c = hoja.querySelector('.ci-hoja__cuerpo'); if (c) c.scrollTop = 0; medirMargenes(); return; }
    sincronizarHoja(html); arriba();
  }
  function sincronizarHoja(html) {
    const hoja = q('.ci-hoja'), tmp = document.createElement('div'); tmp.innerHTML = html;
    const viejos = [...hoja.children], nuevos = [...tmp.children];
    if (viejos.length !== nuevos.length) { hoja.innerHTML = html; medirMargenes(); return; }
    viejos.forEach((v, i) => sincronizar(v, nuevos[i]));
  }

  // Márgenes de la cámara según la altura REAL de la barra de arriba, de la barra de acciones y de la tarjeta abierta: el mapa se puede arrastrar hasta sacar cualquier casilla de debajo.
  function medirMargenes() {
    const r = el.getBoundingClientRect();
    if (!r.height) return;
    let arriba = Math.max(0, q('.ci-barra').getBoundingClientRect().bottom - r.top);
    let abajo = Math.max(0, r.bottom - q('.ci-pie').getBoundingClientRect().top);
    const hoja = q('.ci-hoja');
    if (!hoja.hidden) abajo = Math.max(abajo, r.bottom - hoja.getBoundingClientRect().top + 6);
    el.style.setProperty('--barra', `${Math.round(arriba)}px`);
    el.style.setProperty('--pie', `${Math.round(r.bottom - q('.ci-pie').getBoundingClientRect().top)}px`);
    vista.fijarMargenes(arriba, abajo);
  }
  if (typeof ResizeObserver !== 'undefined') { const ro = new ResizeObserver(() => medirMargenes()); for (const c of ['.ci-barra', '.ci-pie', '.ci-hoja']) ro.observe(q(c)); new ResizeObserver(() => ajustarPausa()).observe(q('.ci-aviso')); }

  // ---------------------------------------------------------------
  // Refrescar todo lo que se ve
  // ---------------------------------------------------------------
  function refrescar() {
    if (!estado) return;
    const rec = recursosDe(estado, J), inc = ingresosPorTurno(estado, J);
    const vivo = !!estado.vivo;
    for (const r of RECURSOS) {
      const chip = q(`.ci-chip[data-r="${r}"]`);
      chip.querySelector('.ci-num').textContent = rec[r];
      const masR = vivo ? porMinuto(inc[r]) : inc[r];
      chip.querySelector('.ci-mas').textContent = inc[r] > 0 ? `+${masR}` : '';
    }
    { const jf = estado.jugadores[J], cf = jf.culto ? CULTOS[jf.culto] : null, chf = q('.ci-chip--favor'); chf.hidden = !cf; if (cf) { NOMBRE_RECURSO.favor = cf.recurso; chf.querySelector('.ci-num').textContent = Math.floor(jf.recursos.favor ?? 0); chf.querySelector('.ci-mas').textContent = cf.recurso; chf.title = cf.recurso; chf.setAttribute('aria-label', `${cf.recurso}: ${Math.floor(jf.recursos.favor ?? 0)}`); } } // el favor del culto (vapor, copal, almas…)
    q('[data-s="turno"]').textContent = vivo ? tiempoDeJuego() : `Turno ${estado.turno}`;
    const av = estado.jugadores[J].avance;
    const mar = estado.maravilla;
    const textoMar = mar ? ` · ${mar.bando === J ? 'Tu Maravilla' : 'Maravilla rival'}: ${mar.terminado ? `${vivo ? tiempoDe(segundosDeTurnos(mar.restante)) : `${Math.ceil(mar.restante)} turnos`}` : 'en obra'}` : '';
    const jr = estado.jugadores[J], textoRitual = jr.ritual ? ` · Ritual: ${Math.ceil(jr.ritual.restante * msDeVel() / 1000)} s` : jr.convertido ? ' · Convertida' : '';
    q('[data-s="edad"]').textContent = (av ? `${nombreEdad(edadDe(estado, J))} · mejora: ${vivo ? `${segundosDeTurnos(av.restante)} s` : av.restante}` : nombreEdad(edadDe(estado, J))) + textoMar + textoRitual;
    q('[data-s="edad"]').classList.toggle('ci-mar', !!mar);
    { // fase 25: bendiciones elegidas, como iconos pequeños junto a la era (al tocarlos, recuerdan qué dan)
      const ids = bendicionesDeBando(estado, J), clave = ids.join(','), cont = q('[data-s="bends"]');
      if (cont.dataset.k !== clave) { cont.dataset.k = clave; cont.innerHTML = ids.map((id) => `<button type="button" class="ci-bend" data-acc="ver-bendicion" data-id="${id}" aria-label="${BENDICIONES[id].nombre}" title="${BENDICIONES[id].nombre}" style="background-image:url('${srcDios(id)}')"></button>`).join(''); }
    }
    vigilarMaravilla(); vigilarCerco();
    const dp = desglosePoblacionPantalla(estado, J);
    { const civ = civDe(estado, J), ico = q('.ci-pob .ci-ico'); if (el.dataset.civ !== civ) el.dataset.civ = civ; /* tema de menús: temas-civ.css */ { const via = estado.jugadores[J].convertido ? viaDeCulto(estado.jugadores[J].culto) : ''; if ((el.dataset.culto ?? '') !== via) { if (via) el.dataset.culto = via; else delete el.dataset.culto; } } /* emblema del culto tras convertir: menus-civ.css */ if (ico.dataset.civ !== civ) { ico.dataset.civ = civ; const f = figuraDe(civ, 'aldeano', 1); ico.classList.toggle('ci-ico--fig', !!f); ico.innerHTML = f ? `<img alt="" src="${urlFiguraCiudad(f[0], f[1])}" draggable="false">` : icoPng('poblacion'); } } // v 13-31: el obrero de cada civilización, no la cara mexica
    q('[data-s="pob"]').textContent = `${dp.actual} / ${dp.maxima}`;
    q('.ci-pob').dataset.estado = claseDePoblacion(dp.actual, dp.maxima, dp.techo);
    el.dataset.forma = formaDe(estado, J) ?? ''; // la forma (culto) en que se ha transformado la civilización: la leen transformacion.css y el mapa
    if (!q('.ci-pobmenu').hidden) pintarPobMenu(dp);
    const p = pendientesDe(estado, J);
    const n = p.aldeanosLibres.length + p.tropa.length;
    const libres = vivo ? p.aldeanosLibres.length : p.aldeanosLibres.length + p.tropa.length; // los que de verdad no tienen tarea (los que trabajan, construyen o caminan no cuentan)
    const bl = q('.ci-libres'); bl.hidden = !(libres > 0 && miTurno() && !estado.ganador); bl.innerHTML = `<span class="ci-pie__i">&#9786; ${libres}</span><span>${vivo ? (libres > 1 ? 'Ociosos' : 'Ocioso') : 'Sin tarea'}</span>`;
    q('.ci-reloj').hidden = !vivo;
    for (const b of el.querySelectorAll('.ci-reloj [data-v]')) b.classList.toggle('ci-reloj--on', b.dataset.v === reloj.vel);
    if (vivo && !estado.ganador) { // «Pausar al abrir menús»: con una tarjeta o el menú de obras abiertos el reloj se para (y sigue al cerrarlos)
      const menu = !!sel || !!modo || construirAbierto;
      if (opcPausarMenus && menu && reloj.vel !== 'pausa') { reloj.velAntes = reloj.vel; reloj.vel = 'pausa'; reloj.pausaAuto = true; }
      else if (reloj.pausaAuto && (!menu || !opcPausarMenus)) { reloj.vel = reloj.velAntes; reloj.pausaAuto = false; }
      for (const b of el.querySelectorAll('.ci-reloj [data-v]')) b.classList.toggle('ci-reloj--on', b.dataset.v === reloj.vel);
    }
    vista.sincronizar(estado);
    vista.marcar(calcularMarcas());
    dibujarHoja();
    pintarPastillas();
    const enPausa = vivo && reloj.vel === 'pausa' && !estado.ganador;
    vista.fijarCorriendo(vivo && !enPausa && !estado.ganador && !reloj.bloqueado); // fase 21: con la partida en marcha se pinta en cada cuadro
    q('.ci-pausa').hidden = !enPausa; ajustarPausa(); el.dataset.pausa = enPausa ? '1' : '0';
    el.dataset.fase = estado.ganador ? 'fin' : (vivo || (estado.bandoActivo === J && !ocupado) ? 'turno' : 'maquina');
    el.dataset.reloj = vivo ? reloj.vel : '';
    pintarObjetivo();
    pintarGuiaRitual();
    pintarEjercito();
    guardarEnPantalla();
  }
  // v 13-30: «Ejército N» y los tres grupos guardados (las unidades muertas se caen del grupo al pintar).
  function pintarEjercito() {
    const caja = q('.ci-ejer'), n = estado ? ejercitoDe(estado, J).length : 0;
    let guardados = 0;
    for (const g of [1, 2, 3]) {
      if (estado) { const antes = gruposGuardados[g].length; gruposGuardados[g] = vivosDelGrupo(estado, J, gruposGuardados[g]); if (gruposGuardados[g].length !== antes) guardarGruposPantalla(); }
      const b = caja.querySelector(`[data-g="${g}"]`), k = gruposGuardados[g].length;
      b.querySelector('small').textContent = k ? String(k) : '–'; b.dataset.vacio = k ? '0' : '1'; guardados += k;
    }
    caja.hidden = !estado || !!estado.ganador || (!n && !guardados);
    caja.querySelector('.ci-ejer__ej').innerHTML = `<span class="ci-ejer__i">&#9876;</span><span>Ejército</span><b>${n}</b>`;
  }
  // Elige un grupo de soldados (ids vivos): uno solo = esa unidad; varios = tarjeta de grupo. Lleva la cámara al centro del grupo.
  function elegirGrupo(ids, { ejercito = false } = {}) {
    sel = ids.length > 1 ? { clase: 'unidad', id: ids[0], miembros: ids, ejercito } : { clase: 'unidad', id: ids[0] };
    grupo = false; modo = null; construirAbierto = false; refrescar();
    const c = resumenDeGrupo(estado, ids).centro; if (c) vista.centrarEn(c[0], c[1]);
  }
  // «Siguiente objetivo»: una línea pequeña bajo la barra, que avanza sola y se puede ocultar (se recuerda en el navegador).
  function pintarObjetivo() {
    const m = q('.ci-meta');
    const ver = !!estado && !estado.ganador && !guiaOculta && q('.ci-modal').hidden;
    m.hidden = !ver;
    if (!ver) return;
    const t = m.querySelector('.ci-meta__txt');
    if (!estado.vivo) { t.textContent = sinRepeticionDeFalta(siguienteObjetivo(estado, J).texto); t.dataset.hecho = '0'; return; }
    // v 13-30: cadena de objetivos por edad. Al cumplirse uno se ve «✓ Hecho» un momento y después el siguiente.
    const r = objetivosDeEdad(estado, J), ob = objetivoVivo(estado, J), k = `${r.edad}:${ob.clave}`;
    if (objPrevio && objPrevio.k !== k) {
      const antes = objPrevio, cumplido = antes.edad !== r.edad || r.lista.find((x) => x.clave === antes.clave)?.hecho;
      if (cumplido && antes.corto) { objHecho = { texto: antes.corto, hasta: Date.now() + 2200 }; clearTimeout(objTimer); objTimer = setTimeout(pintarObjetivo, 2300); }
    }
    objPrevio = { k, edad: r.edad, clave: ob.clave, corto: ob.corto };
    const hecho = objHecho && Date.now() < objHecho.hasta ? objHecho : null;
    t.dataset.hecho = hecho ? '1' : '0';
    const ritual = !hecho && (ob.clave === 'libre' || estado.jugadores[J].ritual) ? textoDeObjetivoRitual(estado, J) : null; // el objetivo no se contradice con el ritual: si ya no queda nada de la edad, o el ritual está en marcha, habla de él
    t.textContent = hecho ? hecho.texto : ritual ?? sinRepeticionDeFalta(ob.texto);
  }
  // «Objetivos de esta edad»: la lista con los cumplidos (✓) y los que faltan. Se abre al tocar la franja o desde ☰.
  function abrirObjetivos() {
    if (!estado) return;
    const r = objetivosDeEdad(estado, J);
    abrirModal(`<h2>Objetivos de esta edad</h2><p class="ci-obj__sub">${escapar(r.nombreEdad)} · ${r.hechos} de ${r.total}. Son una guía: no son obligatorios ni dan premios.</p>
      <ul class="ci-obj">${r.lista.map((x) => `<li class="ci-obj__f${x.hecho ? ' ci-obj__f--ok' : x === r.actual ? ' ci-obj__f--ahora' : ''}"><span class="ci-obj__m" aria-hidden="true">${x.hecho ? '&#10003;' : x === r.actual ? '&#9654;' : '&#9675;'}</span><span class="ci-obj__t">${x.hecho ? `<b>${escapar(x.corto)}</b>` : escapar(sinRepeticionDeFalta(x.texto))}</span></li>`).join('')}</ul>
      <div class="ci-modal__bot ci-modal__bot--col">${guiaOculta ? '<button type="button" class="ci-btn" data-acc="mostrar-meta">Mostrar el objetivo arriba</button>' : ''}<button type="button" class="ci-btn ci-btn--sec" data-acc="cerrar-modal">Cerrar</button></div>`);
  }
  // Avisos de la niebla: «Enemigo a la vista» cuando algo del rival entra en tu vista (la cámara salta allí) y «Te atacan» cuando golpean algo tuyo.
  // Como mucho un aviso de cada clase por turno y bando, para no marear cuando una unidad entra y sale de la vista.
  let avisadoVista = '', avisadoAtaque = '';
  function avisarVision(sucesos = []) {
    if (!estado || !estado.niebla || estado.ganador) return;
    const j = estado.jugadores[J], marca = `${estado.turno}:${estado.bandoActivo}`;
    const nuevo = j.avisos.shift();
    j.avisos.length = 0;
    const golpe = sucesos.find((s) => s.tipo === 'ataque' && s.bando !== J); // el rival solo puede atacar a lo tuyo
    if (golpe && avisadoAtaque !== marca) { avisadoAtaque = marca; pista('¡Te atacan!', 3200); vista.centrarEn(golpe.hacia[0], golpe.hacia[1]); return; }
    if (nuevo && avisadoVista !== marca) { avisadoVista = marca; pista('¡Enemigo a la vista!', 3200); vista.centrarEn(nuevo.fila, nuevo.columna); }
  }
    // Desplegable de la población: de dónde sale cada plaza y de dónde sale el máximo (todo el cálculo está en pantalla-puro.js, `desglosePoblacionPantalla`).
  function pintarPobMenu(dp) {
    const m = q('.ci-pobmenu'), l = lineasDePoblacion(dp);
    m.innerHTML = `<div class="ci-pobmenu__t"><b>Población</b><span class="ci-pobmenu__n" data-estado="${claseDePoblacion(dp.actual, dp.maxima, dp.techo)}">${dp.actual} / ${dp.maxima}</span></div>${l.filas.map(([k, v]) => `<div class="ci-pobmenu__f"><span>${k}</span><b>${v}</b></div>`).join('')}<div class="ci-pobmenu__max">${l.maximo}</div>${l.techo ? `<div class="ci-pobmenu__f"><span>${l.techo}</span></div>` : ''}<div class="ci-pobmenu__c">${l.consejo}</div>`;
  }
  function alternarPobMenu(abrir) {
    const m = q('.ci-pobmenu'), b = q('.ci-pob');
    const ver = abrir ?? m.hidden;
    if (ver && estado) pintarPobMenu(desglosePoblacionPantalla(estado, J));
    if (ver) m.style.top = `${Math.round(b.getBoundingClientRect().bottom - el.getBoundingClientRect().top + 6)}px`;
    m.hidden = !ver; b.setAttribute('aria-expanded', ver ? 'true' : 'false');
  }
  function guardarEnPantalla() { window.__ciudadEstado = estado; NOMBRE_RECURSO.favor = CULTOS[estado?.jugadores?.[J]?.culto]?.recurso ?? 'favor'; } // el favor se llama como el recurso de tu culto (vapor, copal, almas…) en todos los costes

  // ---------------------------------------------------------------
  // Animar los sucesos de una orden
  // ---------------------------------------------------------------
  // ¿Se ve esa casilla ahora? Con la niebla apagada, siempre. Lo que pasa fuera de la vista no se anima ni se rotula (no se da información gratis).
  const seVe = (f, c) => !estado.niebla || casillaVista(estado, J, f, c);
  async function animar(sucesos) {
    for (const s of sucesos) {
      if (s.tipo === 'mover') {
        const u = unidadPorId(estado, s.unidad);
        if (u && (u.bando === J || esVisiblePara(estado, u, J))) await vista.caminar(s.unidad, s.desde, s.camino);
      } else if (s.tipo === 'ataque') {
        if (s.bando !== J && !seVe(s.desde[0], s.desde[1]) && !seVe(s.hacia[0], s.hacia[1])) continue; // una pelea del rival en la niebla no se ve
        await vista.embestir(s.atacante, s.desde, s.hacia);
        const dano = s.pvAntes.objetivo - s.pvDespues.objetivo;
        vista.texto(s.hacia[0], s.hacia[1], `-${dano}`, '#ff8d7a');
        if (s.contraataca && s.pvAntes.atacante > s.pvDespues.atacante) vista.sacudir(s.desde[0], s.desde[1]);
        if (s.contraataca && s.pvAntes.atacante > s.pvDespues.atacante) vista.texto(s.desde[0], s.desde[1], `-${s.pvAntes.atacante - s.pvDespues.atacante}`, '#ff8d7a');
        vista.destello(s.hacia[0], s.hacia[1]); vista.sacudir(s.hacia[0], s.hacia[1]);
        if (s.bando !== J) vista.seguir(s.hacia[0], s.hacia[1]);
        await vista.esperar(150);
      } else if (s.tipo === 'crear') {
        if (!seVe(s.fila, s.columna)) continue;
        vista.texto(s.fila, s.columna, `Crea ${nombreTransformado(estado, J, s.unidadTipo).toLowerCase()}`, '#ffe9a8');
        await vista.esperar(110);
      } else if (s.tipo === 'entrenar') {
        if (!seVe(s.fila, s.columna)) continue;
        vista.texto(s.fila, s.columna, `Entrena ${nombreTransformado(estado, J, s.unidadTipo).toLowerCase()}`, '#ffe9a8');
        await vista.esperar(110);
      } else if (s.tipo === 'investigar') {
        if (s.bando !== J && !seVe(s.fila, s.columna)) continue;
        vista.texto(s.fila, s.columna, `Mejora: ${MEJORAS[s.mejora].nombre}`, '#ffe9a8');
        vista.brillo(s.fila, s.columna);
        await vista.esperar(110);
      } else if (s.tipo === 'cae') {
        if (!seVe(s.fila, s.columna)) continue;
        vista.texto(s.fila, s.columna, s.clase === 'edificio' ? '¡Derribado!' : '¡Cae!', '#ffd27a');
        vista.destello(s.fila, s.columna);
        await vista.esperar(170);
      }
    }
  }

  // Cambio de edad: un destello corto, un rótulo grande con el nombre de la edad y los edificios cambian uno a uno (el principal primero).
  // Mientras dura no hay ningún otro aviso en pantalla, y la cámara se centra en el edificio principal.
  async function celebrar(bando, edad) {
    ocultarAviso();
    const mio = bando === J;
    const p = principal(estado, bando);
    if (!mio && p && !seVe(p.fila, p.columna)) { vista.fijarEdadVista(bando, null); return; } // el rival cambia de edad donde no se le ve: no te enteras
    const lista = edificiosDe(estado, bando).slice().sort((x, y) => (x === p ? -1 : y === p ? 1 : 0));
    if (mio) {
      if (p) vista.centrarEn(p.fila, p.columna);
      const c = q('.ci-celebra');
      c.querySelector('small').textContent = 'Tu pueblo entra en la';
      c.querySelector('b').textContent = nombreEdad(edad);
      c.hidden = false; c.classList.remove('ci-celebra--va'); void c.offsetWidth; c.classList.add('ci-celebra--va');
      await pausa(650); // el destello y la entrada del rótulo
    } else pista(`La ciudad rival entra en la ${nombreEdad(edad)}`, 3000);
    for (const e of lista) { vista.transformar(e.id); await pausa(mio ? 380 : 120); }
    vista.fijarEdadVista(bando, null);
    if (mio) { await pausa(900); const c = q('.ci-celebra'); c.hidden = true; c.classList.remove('ci-celebra--va'); }
  }
  async function procesarSucesos(sucesos) {
    const ini = sucesos.find((s) => s.tipo === 'inicio-de-turno');
    const nueva = ini?.resumen.edadNueva;
    if (nueva) vista.fijarEdadVista(ini.bando, nueva - 1);
    vista.sincronizar(estado);
    await animar(sucesos);
    avisarVision(sucesos);
    for (const d of (ini?.resumen.disparos ?? []).filter((x) => seVe(x.hacia[0], x.hacia[1]))) { vista.destello(d.hacia[0], d.hacia[1]); vista.texto(d.hacia[0], d.hacia[1], d.principal ? '¡Disparo!' : '¡Atalaya!', '#ffd27a'); await vista.esperar(150); } // disparos de las atalayas
    for (const t of ini?.resumen.sitios ?? []) { // un sitio cambia de dueño: se ve si es tuyo, si lo pierdes o si pasa donde miras
      if (ini.bando === J) { vista.brillo(t.fila, t.columna); vista.texto(t.fila, t.columna, `¡${SITIOS[t.tipo].nombre} tomado!`, '#d9f5b0'); await vista.esperar(160); }
      else if (t.antes === J) { vista.texto(t.fila, t.columna, `¡${SITIOS[t.tipo].nombre} perdido!`, '#ff8d7a'); await vista.esperar(160); }
      else if (seVe(t.fila, t.columna)) { vista.texto(t.fila, t.columna, `${SITIOS[t.tipo].nombre} del rival`, '#ffd27a'); await vista.esperar(120); }
    }
    if (ini && ini.bando === J && ini.resumen.mejoras?.length) { const p0 = principal(estado, J); if (p0) vista.texto(p0.fila, p0.columna, `¡Mejora lista: ${MEJORAS[ini.resumen.mejoras[0]].nombre}!`, '#ffe9a8'); }
    if (nueva) await celebrar(ini.bando, nueva);
    if (ini && ini.bando === J) {
      for (const u of unidadesDe(estado, J)) { const r = recursoQueRecoge(estado, u); if (r) vista.texto(u.fila, u.columna, `+${r.cuanto}`, '#d9f5b0', r.recurso); } // lo que recoge cada uno, con el icono de su recurso
      mostrarResumen(ini.resumen);
    }
  }

  // ---------------------------------------------------------------
  // Dar una orden del jugador
  // ---------------------------------------------------------------
  // La marca del destino de una orden: aparece al instante, antes de que la unidad dé ni un paso.
  function marcarOrden(orden) {
    const o = orden?.tipo === 'grupo' ? orden.orden : orden;
    if (!o) return;
    if (o.fila != null && o.columna != null && o.tipo !== 'construir') vista.marcarDestino(o.fila, o.columna);
    else if (o.tipo === 'construir') vista.marcarDestino(o.fila, o.columna);
    else if (o.tipo === 'perseguir' && o.objetivo) { const x = o.objetivo.clase === 'edificio' ? edificioPorId(estado, o.objetivo.id) : unidadPorId(estado, o.objetivo.id); if (x) vista.marcarDestino(x.fila, x.columna); }
    else if (o.tipo === 'ayudar' && o.edificio) { const x = edificioPorId(estado, o.edificio); if (x) vista.marcarDestino(x.fila, x.columna); }
  }
  async function ejecutar(orden, { alTerminar = null } = {}) {
    if (!miTurno()) return false;
    if (estado.vivo) { // tiempo real: la orden se acepta ya y no espera a nada; las unidades se mueven en los pulsos
      let hechos;
      try { hechos = aplicar(estado, orden); } catch (e) { sonido.error(e.message); pista(e.message, 3600); refrescar(); return false; }
      sonido.sucesos(hechos, estado, J, seVe); // tiempo real: aquí llegan casi todas las órdenes
      marcarOrden(orden);
      for (const s of hechos) {
        if (s.tipo === 'entrenar') vista.texto(s.fila, s.columna, `Entrena ${nombreTransformado(estado, J, s.unidadTipo).toLowerCase()}`, '#ffe9a8');
        else if (s.tipo === 'desmantela') vista.texto(s.fila, s.columna, `Desmantelado${costeTexto(s.devuelve ?? {}) ? `: +${costeTexto(s.devuelve)}` : ''}`, '#ffe9a8');
        else if (s.tipo === 'investigar') { vista.texto(s.fila, s.columna, `Mejora: ${MEJORAS[s.mejora].nombre}`, '#ffe9a8'); vista.brillo(s.fila, s.columna); }
      }
      avisoDeRitual(hechos);
      alTerminar?.();
      guardado.guardar(estado);
      if (comprobarFin()) return true;
      refrescar();
      if (reloj.vel === 'pausa') pista('Orden guardada: se cumplirá al reanudar.', 2600);
      return true;
    }
    let sucesos;
    try { sucesos = aplicar(estado, orden); } catch (e) { sonido.error(e.message); pista(e.message, 3600); refrescar(); return false; }
    sonido.sucesos(sucesos, estado, J, seVe); // un único punto: lo que pasa con una orden se traduce a sonidos (sonido-puro.js, sonidoDeSuceso)
    marcarOrden(orden);
    confirmarFin = false;
    ocupado = true; refrescar();
    await procesarSucesos(sucesos);
    ocupado = false;
    alTerminar?.();
    guardado.guardar(estado);
    if (comprobarFin()) return true;
    refrescar();
    vista.fijarVelocidad(1);
    const t = toquePendiente; toquePendiente = null;
    if (t) alTocarMapa(t.f, t.c, t.id); // el toque que se dio durante la animación
    return true;
  }

  // ---------------------------------------------------------------
  // Turno de la máquina
  // ---------------------------------------------------------------
  async function turnoMaquina() {
    ocupado = true; el.dataset.fase = 'maquina'; q('.ci-rival').hidden = false; vista.fijarVelocidad(1.7); // lo que hace el rival a la vista va más deprisa que lo tuyo
    sel = null; modo = null; construirAbierto = false; refrescar();
    const maquina = estado.bandoActivo;
    try {
      for (let i = 0; i < 300 && !estado.ganador && estado.bandoActivo === maquina; i += 1) {
        const orden = decidirOrden(estado);
        let sucesos;
        try { sucesos = aplicar(estado, orden); } catch {
          const u = orden.unidad ? unidadPorId(estado, orden.unidad) : null;
          if (u) { u.actuado = true; u.movido = true; continue; }
          sucesos = aplicar(estado, { tipo: 'terminar' });
        }
        if (orden.tipo === 'terminar') q('.ci-rival').hidden = true; // ya es tu turno: fuera el rótulo del rival
        await procesarSucesos(sucesos);
        if (sucesos.some((s) => s.tipo === 'cae' || s.tipo === 'ataque')) refrescar();
      }
      if (!estado.ganador && estado.bandoActivo === maquina) aplicar(estado, { tipo: 'terminar' });
    } finally {
      q('.ci-rival').hidden = true; vista.fijarVelocidad(1); ocupado = false;
    }
    if (!estado.ganador) guardado.guardar(estado);
    if (!comprobarFin()) {
      refrescar();
      const p = principal(estado, J);
      if (p) vista.seguir(p.fila, p.columna);
    }
  }

  async function terminarTurno() {
    if (!miTurno()) return;
    const p = pendientesDe(estado, J);
    const n = p.aldeanosLibres.length + p.tropa.length;
    if (n > 0 && !confirmarFin) {
      confirmarFin = true;
      clearTimeout(temporizadorConfirmar); temporizadorConfirmar = setTimeout(() => { confirmarFin = false; }, 5000);
      const partes = [];
      if (p.aldeanosLibres.length) partes.push(`${p.aldeanosLibres.length} obrero${p.aldeanosLibres.length > 1 ? 's' : ''} sin tarea`);
      if (p.tropa.length) partes.push(`${p.tropa.length} soldado${p.tropa.length > 1 ? 's' : ''} sin tarea`);
      pista(`Te queda: ${partes.join(', ')}. Toca otra vez para terminar.`, 3200);
      return;
    }
    confirmarFin = false; sel = null; modo = null; construirAbierto = false;
    let sucesos;
    try { sucesos = aplicar(estado, { tipo: 'terminar' }); } catch (e) { pista(e.message); return; }
    ocupado = true; ocultarAviso(); refrescar();
    await procesarSucesos(sucesos);
    ocupado = false;
    if (comprobarFin()) return;
    if (estado.bandoActivo !== J) await turnoMaquina(); else { guardado.guardar(estado); refrescar(); }
  }

  // ---------------------------------------------------------------
  // Tiempo real (fase 12): el reloj. Cada tantos milisegundos (según la velocidad) se juega UN pulso, que resuelve a la vez a los dos bandos.
  // ---------------------------------------------------------------
  function fijarVel(v) {
    reloj.vel = v; reloj.pausaAuto = false; reloj.acum = 0;
    if (estado?.vivo) vista.fijarPulso(msDePulso(v === 'pausa' ? 'normal' : v));
    if (v === 'pausa' && estado?.vivo && !estado.ganador) guardado.guardar(estado);
    refrescar();
  }
  const msDeVel = () => msDePulso(reloj.vel === 'pausa' ? 'normal' : reloj.vel);

  // Ataque a algo tuyo: aparece el aviso «¡Te atacan!» (se toca para saltar allí) y, si está elegido en ☰, la cámara salta sola.
  function avisarAtaque(f, c) {
    const ahora = performance.now();
    const nuevo = ahora > reloj.alertaHasta;
    reloj.alertaHasta = ahora + 6000; reloj.alertaEn = [f, c];
    const b = q('.ci-alerta'); b.hidden = false;
    clearTimeout(avisarAtaque.t); avisarAtaque.t = setTimeout(() => { b.hidden = true; }, 6000);
    if (nuevo && opcSaltoCamara) vista.centrarEn(f, c);
  }

  // Lo que se enseña de un pulso: deslizamientos, golpes repartidos dentro del pulso, números de recogida que flotan, avisos y celebraciones.
  // v 13-23: botón «¡A las armas!» (hay enemigos dentro de tu ciudad) o «Volver al trabajo» (tus obreros están peleando), junto al aviso «¡Te atacan!».
  function actualizarArmas() {
    const b = q('.ci-armas'); if (!b) return;
    const peleando = !!estado?.vivo && estado.unidades.some((u) => u.bando === J && u.lucha);
    const hay = !!estado?.vivo && !estado.ganador && enemigosEnCiudad(estado, J).length > 0 && estado.unidades.some((u) => u.bando === J && esAldeano(u) && enCiudad(estado, J, u));
    b.hidden = !(peleando || hay);
    b.dataset.acc = peleando ? 'trabajo' : 'armas';
    b.textContent = peleando ? 'Volver al trabajo' : '¡A las armas!';
  }
  function mostrarPulso(r, ms, antes = { edificios: new Set(), unidades: new Set() }) {
    actualizarArmas();
    for (const m of r.movimientos) {
      const u = unidadPorId(estado, m.unidad);
      if (u && (u.bando === J || esVisiblePara(estado, u, J))) vista.deslizar(m.unidad, m.desde, m.camino, ms);
    }
    const golpes = r.sucesos.filter((x) => x.tipo === 'ataque').slice(0, 14);
    golpes.forEach((g, i) => {
      const visible = g.bando === J || seVe(g.desde[0], g.desde[1]) || seVe(g.hacia[0], g.hacia[1]);
      const mio = g.bando !== J; // si el golpe viene del rival, lo que recibe es tuyo
      if (mio) { const recibe = g.objetivo.clase === 'edificio' ? edificioPorId(estado, g.objetivo.id) : unidadPorId(estado, g.objetivo.id); if (recibe?.bando === J || g.pvDespues.objetivo <= 0) avisarAtaque(g.hacia[0], g.hacia[1]); }
      if (!visible) return;
      setTimeout(() => { // los golpes se reparten dentro del pulso para que no suenen todos a la vez
        vista.embestir(g.atacante, g.desde, g.hacia);
        const dano = g.pvAntes.objetivo - g.pvDespues.objetivo;
        if (dano > 0) vista.texto(g.hacia[0], g.hacia[1], `-${dano}`, '#ff8d7a');
        if (g.contraataca && g.pvAntes.atacante > g.pvDespues.atacante) vista.sacudir(g.desde[0], g.desde[1]);
        vista.destello(g.hacia[0], g.hacia[1]); vista.sacudir(g.hacia[0], g.hacia[1]);
      }, ms * (0.12 + 0.6 * (i / Math.max(1, golpes.length))));
    });
    if (estado.vivo && estado.vivo.pulso % CURA.sacerdote.cadaPulsos === 0) { // fase 27: el sanador hace su gesto cuando le toca curar y tiene a alguien herido cerca (solo la vista; las reglas no cambian)
      for (const s of estado.unidades) {
        if (!UNIDADES[s.tipo].noPelea || !seVe(s.fila, s.columna)) continue;
        if (estado.unidades.some((o) => o !== s && o.bando === s.bando && o.pv < o.pvMax && Math.abs(o.fila - s.fila) + Math.abs(o.columna - s.columna) <= CURA.sacerdote.radio)) vista.curar(s.id);
      }
    }
    if (estado.vivo) for (const o of estado.unidades) if (o.bando === J && o.curadoEn === estado.vivo.pulso) vista.texto(o.fila, o.columna, '+', '#7be37b'); // v 13-21: señal discreta de que se está curando (descanso, sanador o templo)
    for (const x of r.sucesos.filter((y) => y.tipo === 'rayo' || y.tipo === 'trueno' || y.tipo === 'revive')) { // fase 25: bendiciones que saltan solas
      const dios = x.tipo === 'revive' ? null : Object.keys(BENDICIONES).find((id) => (estado.jugadores[x.bando].bendiciones ?? []).includes(id) && BENDICIONES[id].efecto[x.tipo]);
      const texto = x.tipo === 'rayo' ? `¡Rayo de ${BENDICIONES[dios]?.nombre ?? 'los dioses'}!` : x.tipo === 'trueno' ? `¡Trueno de ${BENDICIONES[dios]?.nombre ?? 'los dioses'}!` : '¡Se levanta!';
      if (!seVe(x.fila, x.columna) && x.bando !== J) continue;
      vista.destello(x.fila, x.columna); vista.brillo(x.fila, x.columna); vista.texto(x.fila, x.columna, texto, x.tipo === 'rayo' ? '#fff3a0' : x.tipo === 'trueno' ? '#bfe3ff' : '#d9f5b0');
      for (const id of x.afectados ?? []) { const v = unidadPorId(estado, id) ?? null; if (v && seVe(v.fila, v.columna)) vista.destello(v.fila, v.columna); }
      pista(x.bando === J ? `${texto} Tus dioses pelean por ti.` : `${texto} Los dioses del rival atacan.`, 2600);
    }
    for (const x of r.sucesos.filter((y) => y.tipo === 'cae')) {
      if (!seVe(x.fila, x.columna)) continue;
      vista.texto(x.fila, x.columna, x.clase === 'edificio' ? '¡Derribado!' : '¡Cae!', '#ffd27a'); vista.destello(x.fila, x.columna);
      if (x.bando === J && x.clase === 'edificio') avisarAtaque(x.fila, x.columna);
    }
    const mio = r.resumenes[J];
    (mio?.recogidas ?? []).slice(0, 16).forEach((g, i) => setTimeout(() => { const ed = estado.vivo ? edificiosDe(estado, J).find((x) => x.terminado && Math.abs(x.fila - g.fila) + Math.abs(x.columna - g.columna) === 1 && aceptaEntrega(x.tipo, g.recurso)) : null; vista.texto(ed ? ed.fila : g.fila, ed ? ed.columna : g.columna, `+${Math.round(g.n * 10) / 10}`, '#d9f5b0', g.recurso); }, ms * (0.1 + 0.7 * ((i * 7) % 11) / 11)));
    for (const b of Object.keys(r.resumenes)) {
      const res = r.resumenes[b];
      for (const d of res.disparos.filter((y) => seVe(y.hacia[0], y.hacia[1]))) { vista.destello(d.hacia[0], d.hacia[1]); vista.texto(d.hacia[0], d.hacia[1], d.principal ? '¡Disparo!' : '¡Atalaya!', '#ffd27a'); }
      if (b !== J && res.disparos.some((d) => unidadEn(estado, d.hacia[0], d.hacia[1])?.bando === J)) { const d0 = res.disparos[0]; avisarAtaque(d0.hacia[0], d0.hacia[1]); }
      for (const t of res.sitios ?? []) {
        if (b === J) { vista.brillo(t.fila, t.columna); vista.texto(t.fila, t.columna, `¡${SITIOS[t.tipo].nombre} tomado!`, '#d9f5b0'); }
        else if (t.antes === J) vista.texto(t.fila, t.columna, `¡${SITIOS[t.tipo].nombre} perdido!`, '#ff8d7a');
      }
    }
    if (mio?.mejoras?.length) { const p0 = principal(estado, J); if (p0) vista.texto(p0.fila, p0.columna, `¡Mejora lista: ${MEJORAS[mio.mejoras[0]].nombre}!`, '#ffe9a8'); }
    const aviso = avisoDelPulso(mio?.lineas ?? []); // un solo aviso corto por pulso; se toca para ir al sitio (v 13-28)
    if (aviso) pista(nombrarAviso(aviso.linea), 2600, '', destinoDeAviso(aviso.clase, antes, mio));
    avisarVision([]);
    const nuevaEdad = Object.values(r.resumenes).find((res) => res.edadNueva);
    if (nuevaEdad) { // la celebración detiene el reloj unos segundos y lo suelta al acabar
      reloj.bloqueado = true; vista.fijarEdadVista(nuevaEdad.bando, nuevaEdad.edadNueva - 1);
      const miEdad = r.resumenes[J]?.edadNueva; // v 13-28: tras la celebración, tarjeta con las novedades (y luego, si toca, la elección de dios); solo para el jugador
      celebrar(nuevaEdad.bando, nuevaEdad.edadNueva).finally(() => { reloj.bloqueado = false; reloj.acum = 0; if (miEdad) abrirTarjetaEdad(miEdad); });
    }
  }

  // Juega un pulso y lo enseña. Un fallo del reloj lo detiene y avisa, nunca deja la partida a medias.
  function jugarPulso() {
    if (!estado?.vivo || estado.ganador) return;
    const ms = msDeVel();
    let r;
    const t0p = performance.now();
    const antes = { edificios: new Set(edificiosDe(estado, J).filter((e) => e.terminado).map((e) => e.id)), unidades: new Set(unidadesDe(estado, J).map((u) => u.id)) }; // v 13-28: para saber qué es nuevo tras el pulso
    try { r = avanzarPulso(estado, { ia: [estado.bandoMaquina] }); } catch (e) {
      console.error('Fallo en el reloj de la ciudad:', e);
      reloj.vel = 'pausa'; refrescar(); pista('Algo ha fallado y se ha puesto la partida en pausa.', 4000);
      return;
    }
    (window.__costePulsos ??= []).push(+(performance.now() - t0p).toFixed(1)); if (window.__costePulsos.length > 600) window.__costePulsos.shift();
    vista.sincronizar(estado);
    mostrarPulso(r, ms, antes);
    sonido.pulso(r, estado, J, antes, seVe); // y lo que pasa en cada pulso
    avisoDeRitual(r.sucesos ?? []);
    if (estado.vivo.pulso % TIEMPO_REAL.guardarCada === 0 && !estado.ganador) guardado.guardar(estado); // guardado automático cada pocos pulsos
    if (comprobarFin()) return;
    refrescar();
  }

  // El latido: cada 100 ms mira cuánto ha pasado. Con la pestaña oculta, una ventana abierta o el reloj en pausa no cuenta nada; si el móvil se queda
  // dormido y vuelve con mucho tiempo atrasado, solo se juegan unos pocos pulsos de golpe (`pulsosQueToca`) y el resto del tiempo se pierde.
  function latido() {
    const ahora = performance.now();
    const dt = ahora - reloj.ultimo; reloj.ultimo = ahora;
    if (estado && !el.hidden && !document.hidden) { const cm = mini.actualizar(estado, J, ahora); if (cm) (window.__costeMini ??= []).push(+cm.toFixed(2)); if (window.__costeMini?.length > 100) window.__costeMini.shift(); } else if (el.hidden) mini.ocultar();
    if (estado?.vivo && !el.hidden && !document.hidden && ahora - reloj.cuentas >= 100) { reloj.cuentas = ahora; actualizarCuentas(); } // las cuentas atrás bajan también con el reloj en pausa (se quedan quietas) o parado por un menú
    if (estado?.vivo && !el.hidden && !estado.ganador && !reloj.bloqueado && q('.ci-modal').hidden && cultoPendiente(estado, J)) abrirCultos(); // los cultos: con la partida parada tras llegar a la 2.ª edad (o al volver a cargarla)
    else if (estado?.vivo && !el.hidden && !estado.ganador && !reloj.bloqueado && q('.ci-modal').hidden && bonifPendiente(estado, J)) abrirBonif(); // bonificaciones de civilización: una de 3 al llegar a la 2.ª y otra al llegar a la 4.ª
    else if (estado?.vivo && !el.hidden && !estado.ganador && !reloj.bloqueado && q('.ci-modal').hidden && bendicionPendiente(estado, J)) abrirBendiciones(); // fase 25: partidas viejas con una bendición pendiente
    sonido.marcha(reloj.vel === 'pausa', !el.hidden); // la música baja con la partida en pausa y se va con la pantalla
    if (!estado?.vivo || el.hidden || estado.ganador || reloj.vel === 'pausa' || reloj.bloqueado || !q('.ci-modal').hidden || document.hidden) return;
    reloj.acum += Math.min(dt, 120000);
    const { pulsos, resto } = pulsosQueToca(reloj.acum, msDeVel());
    reloj.acum = resto;
    for (let i = 0; i < pulsos && !estado.ganador && !reloj.bloqueado; i += 1) jugarPulso();
  }
  reloj.ultimo = performance.now();
  reloj.cuentas = 0;
  const intervaloReloj = setInterval(() => { const t = performance.now(); latido(); (window.__costeLatido ??= []).push(performance.now() - t); if (window.__costeLatido.length > 200) window.__costeLatido.shift(); }, 20); // fase 21: cada 20 ms (antes 100): un pulso nunca llega más de 20 ms tarde y los deslizamientos encadenan sin parones a ×2 y ×3
  document.addEventListener('visibilitychange', () => { // al ocultar la pestaña la partida se pone en pausa y se guarda; al volver sigue en pausa
    if (document.hidden && estado?.vivo && !estado.ganador && !el.hidden) { reloj.vel = 'pausa'; reloj.pausaAuto = false; guardado.guardar(estado); refrescar(); }
    reloj.ultimo = performance.now(); reloj.acum = 0;
  });

  // ---------------------------------------------------------------
  // Fin de la partida
  // ---------------------------------------------------------------
  function comprobarFin() {
    if (!estado.ganador) return false;
    guardado.borrar();
    ocultarAviso(); q('.ci-celebra').hidden = true; q('.ci-rival').hidden = true;
    refrescar();
    const gano = estado.ganador === J;
    const titulo = gano ? '¡Has ganado!' : 'Has perdido';
    const motivo = estado.motivoFin === 'rendicion'
      ? (gano ? 'La ciudad rival se ha rendido.' : 'Te has rendido.')
      : estado.motivoFin === 'maravilla'
        ? (gano ? '¡Tu Maravilla ha aguantado en pie hasta el final de la cuenta atrás!' : 'La Maravilla del rival ha aguantado en pie hasta el final de la cuenta atrás.')
        : (gano ? 'Has derribado el edificio principal de la ciudad rival.' : 'Ha caído tu edificio principal.');
    abrirModal(`<h2>${titulo}</h2><p>${motivo}</p><p class="ci-nota">Duración: ${estado.vivo ? `${tiempoDeJuego()} minutos` : `${estado.turno} turnos`}.</p>
      <div class="ci-modal__bot"><button type="button" class="ci-btn" data-acc="nueva">Jugar otra vez</button><button type="button" class="ci-btn ci-btn--sec" data-acc="nueva-vivo">Tiempo real</button><button type="button" class="ci-btn ci-btn--sec" data-acc="salir">Salir</button></div>`, { cerrable: false });
    return true;
  }

  // ---------------------------------------------------------------
  // Ventanas (menú, ayuda, inicio y fin)
  // ---------------------------------------------------------------
  // Fase 25: bendiciones. La imagen de cada dios se pide solo cuando hace falta (no va en la precarga).
  const srcDios = (id) => `arte-comic/dioses/${id}.webp`;
  let bendicionElegida = null;
  function abrirBendiciones() {
    const oferta = ofertaDe(estado, J);
    if (!oferta.length) return;
    bendicionElegida = null;
    const carta = (id) => { const t = tarjetaDeDios(id); return `<button type="button" class="ci-dios" data-acc="elegir-bendicion" data-id="${id}" aria-pressed="false"><img src="${srcDios(id)}" alt="" width="360" height="520" decoding="async"><span class="ci-dios__txt"><b>${escapar(t.nombre)}</b><em>${escapar(t.dominio)}</em><span class="ci-dios__da">Te da</span><ul>${t.efectos.map((x) => `<li>${escapar(x)}</li>`).join('')}</ul></span></button>`; };
    abrirModal(`<h2>${escapar(tituloEscena(civDe(estado, J)))}</h2><p class="ci-dios__ayuda">Elige a uno: el otro no te acompañará en esta partida. Su bendición dura para siempre.</p><div class="ci-dioses">${oferta.map(carta).join('')}</div><div class="ci-modal__bot"><button type="button" class="ci-btn" data-acc="confirmar-bendicion" disabled>Elige un dios</button></div>`, { cerrable: false });
    q('.ci-modal').classList.add('ci-modal--dioses');
    if (estado.vivo) guardado.guardar(estado); // la elección pendiente queda guardada: si se recarga ahora, se vuelve a preguntar
  }
  function elegirCarta(id) {
    bendicionElegida = id;
    for (const b of q('.ci-modal').querySelectorAll('.ci-dios')) { const si = b.dataset.id === id; b.setAttribute('aria-pressed', si ? 'true' : 'false'); b.classList.toggle('ci-dios--sel', si); }
    const c = q('.ci-modal [data-acc="confirmar-bendicion"]'); c.disabled = false; c.textContent = `Elegir a ${BENDICIONES[id].nombre}`;
  }
  // La transformación: al entrar en la 3.ª edad se ofrece una de las tres formas de la civilización (o seguir como estás y decidir más tarde). Elegida la forma, la guía lleva paso a paso
  // el ritual de ese culto y, solo al acabarlo, toda la civilización se transforma. Cuentas y textos en guia-ritual-puro.js; las cifras salen de las reglas.
  let cultoElegido = null;
  const VIA_TEXTO = { saber: 'Saber', misterio: 'Misterio', pacto: 'Pacto' };
  function abrirCultos({ desdeMenu = false } = {}) {
    const oferta = ofertaDeCultos(estado, J);
    if (!oferta.length) return;
    cultoElegido = null;
    const carta = (id) => {
      const t = tarjetaDeForma(id);
      const cambia = t.cambia.map((x) => `<li><b>${escapar(x.etiqueta)}:</b> ${escapar(x.texto)}</li>`).join('');
      return `<button type="button" class="ci-dios ci-culto ci-forma" data-acc="elegir-culto" data-id="${id}" aria-pressed="false"><span class="ci-dios__txt"><b>${escapar(t.nombre)}</b><em>${VIA_TEXTO[t.via]} · ${escapar(t.lema)} · ${escapar(t.recurso)}</em><span class="ci-culto__txt">${escapar(t.texto)}</span><span class="ci-dios__da">Qué cambia</span><ul>${cambia}</ul><span class="ci-dios__da">Su ritual: ${escapar(t.ritual.nombre)}</span><span class="ci-forma__rito">${escapar(t.ritual.resumen)} <i>Cuesta ${escapar(t.ritual.coste)}.</i> ${escapar(t.ritual.comoSeHace)}</span></span></button>`;
    };
    const cerrable = desdeMenu || !cultoPendiente(estado, J);
    abrirModal(`<h2>Elige tu forma</h2><p class="ci-dios__ayuda">Tu civilización puede transformarse. Elige una de las tres formas: tendrás que completar su ritual, y solo entonces cambian tus obreros, soldados y ciudad. Las otras dos formas no estarán en esta partida. También puedes seguir como estás y decidir más tarde (☰).</p><div class="ci-dioses">${oferta.map(carta).join('')}</div><div class="ci-modal__bot ci-modal__bot--col"><button type="button" class="ci-btn" data-acc="confirmar-culto" disabled>Elige una forma</button><button type="button" class="ci-btn ci-btn--sec" data-acc="seguir-comun">Seguir como estoy (decidir más tarde)</button></div>`, { cerrable });
    q('.ci-modal').classList.add('ci-modal--dioses');
    if (estado.vivo) guardado.guardar(estado); // la elección pendiente queda guardada: si se recarga ahora, se vuelve a preguntar
  }
  function elegirCultoCarta(id) {
    cultoElegido = id;
    for (const b of q('.ci-modal').querySelectorAll('.ci-culto')) { const si = b.dataset.id === id; b.setAttribute('aria-pressed', si ? 'true' : 'false'); b.classList.toggle('ci-dios--sel', si); }
    const c = q('.ci-modal [data-acc="confirmar-culto"]'); c.disabled = false; c.textContent = `Transformarme en ${CULTOS[id].nombre}`;
  }
  function confirmarCulto() {
    if (!cultoElegido) return;
    const id = cultoElegido; cultoElegido = null;
    try { aplicar(estado, { tipo: 'elegirculto', id }); } catch (e) { pista(e.message, 3600); return; }
    cerrarModal(); q('.ci-modal').classList.remove('ci-modal--dioses');
    const p0 = principal(estado, J); if (p0) { vista.texto(p0.fila, p0.columna, `¡${CULTOS[id].nombre}!`, '#ffe9a8'); vista.brillo(p0.fila, p0.columna); }
    guiaRitualOculta = false; guiaRitualPlegada = false; guardarOpc('tactica-ciudad-guia-ritual-oculta', false); guardarOpc('tactica-ciudad-guia-ritual-plegada', false);
    pista(`${CULTOS[id].nombre}: sigue la guía para completar su ritual y transformarte.`, 5200);
    guardado.guardar(estado); vista.sincronizar(estado); reloj.acum = 0; reloj.ultimo = performance.now(); refrescar();
  }
  function seguirComunCuadro() { // «Seguir como estoy»: si había oferta pendiente se apaga; el cuadro se puede volver a abrir desde ☰ mientras no se elija
    if (cultoPendiente(estado, J)) { try { aplicar(estado, { tipo: 'seguircomun' }); } catch (e) { pista(e.message, 3000); } }
    cerrarModal(); q('.ci-modal').classList.remove('ci-modal--dioses');
    pista('Sigues como estás. Puedes elegir tu forma más tarde desde ☰.', 4200);
    guardado.guardar(estado); reloj.acum = 0; reloj.ultimo = performance.now(); refrescar();
  }

  // La guía del ritual: un panel pequeño bajo el objetivo, con los requisitos de ESE ritual en vivo (hecho/falta), un botón por paso y «Iniciar ritual» cuando todo está listo.
  let guiaRitualOculta = almacen?.getItem('tactica-ciudad-guia-ritual-oculta') === '1', guiaRitualPlegada = almacen?.getItem('tactica-ciudad-guia-ritual-plegada') === '1', guiaHtml = '', guiaConfirmaCancelar = false; // `guiaConfirmaCancelar`: el botón «Cancelar ritual» ya se tocó y espera el sí o el no
  const barraGuia = (pct) => `<span class="ci-guia__barra" aria-hidden="true"><i style="width:${pct}%"></i></span>`;
  function htmlGuiaRitual(g) {
    const marca = (p) => (p.hecho ? '&#10003;' : '&#9675;');
    let cuerpo;
    if (g.enMarcha) {
      const m = g.enMarcha, of = m.oficiantes;
      cuerpo = `<div class="ci-guia__prog">${barraGuia(m.pct)}<b>${m.segundos} s</b></div>
        <p class="ci-guia__como">${escapar(g.resumen)}</p>
        ${of ? `<p class="ci-guia__ofi${of.caidos ? ' ci-guia__ofi--mal' : ''}">Oficiantes en pie: <b>${of.vivos} de ${of.total}</b>${of.caidos ? ` · si caen ${of.corte}, se corta` : ''}</p>` : m.apartados ? `<p class="ci-guia__ofi">${m.apartados} obreros dentro del ritual.</p>` : ''}
        <p class="ci-guia__corte">&#9888; ${escapar(g.siSeCorta)}</p>
        <button type="button" class="ci-guia__btn" data-acc="guia-ir" data-p="escenario">Ir a ${escapar(nombreEscenarioDe(g.culto))}</button>
        ${guiaConfirmaCancelar ? `<div class="ci-guia__conf" role="alertdialog" aria-label="Confirmar cancelar el ritual"><p>¿Cancelar? Perderás parte de lo gastado.</p><div><button type="button" class="ci-guia__btn ci-guia__btn--no" data-acc="guia-cancelar-no">No</button><button type="button" class="ci-guia__btn ci-guia__btn--si" data-acc="guia-cancelar-si">Sí</button></div></div>` : `<button type="button" class="ci-guia__btn ci-guia__btn--cancelar" data-acc="guia-cancelar">Cancelar ritual</button>`}`;
    } else {
      const filas = g.pasos.map((p) => {
        const num = p.clave !== 'iniciar' && p.m > 1 && !p.hecho ? `<span class="ci-guia__n">${p.n}/${p.m}</span>` : '';
        const boton = p.accion && !p.hecho && p.clave !== 'iniciar' ? `<button type="button" class="ci-guia__btn" data-acc="guia-ir" data-p="${p.clave}">${escapar(p.etiqueta)}</button>`
          : p.clave === 'escenario' && p.hecho ? `<button type="button" class="ci-guia__btn ci-guia__btn--suave" data-acc="guia-ir" data-p="escenario">Llevarme allí</button>` : '';
        if (p.clave === 'iniciar') return `<li class="ci-guia__f ci-guia__f--fin"><button type="button" class="ci-guia__ini" data-acc="guia-iniciar" ${g.listo ? '' : 'disabled'}>${g.listo ? 'Iniciar ritual' : 'Iniciar ritual (faltan pasos)'}</button></li>`;
        return `<li class="ci-guia__f${p.hecho ? ' ci-guia__f--ok' : ''}"><span class="ci-guia__m" aria-hidden="true">${marca(p)}</span><span class="ci-guia__t"><b>${escapar(p.texto)}</b> ${num}${p.detalle && !p.hecho ? `<small>${escapar(p.detalle)}</small>` : ''}</span>${boton}</li>`;
      }).join('');
      cuerpo = `<p class="ci-guia__como">${escapar(g.comoSeHace)}</p><ul class="ci-guia__lista">${filas}</ul><p class="ci-guia__corte">&#9888; ${escapar(g.siSeCorta)}</p>`;
    }
    const resumen = g.enMarcha ? `${g.enMarcha.segundos} s` : g.listo ? '¡listo!' : `${g.hechos} de ${g.total}`;
    return `<div class="ci-guia__cab" data-acc="guia-plegar" role="button" tabindex="0" aria-expanded="${guiaRitualPlegada ? 'false' : 'true'}"><b>&#10022; ${escapar(g.nombre)}</b><span>${resumen}</span><button type="button" class="ci-guia__x" data-acc="guia-ocultar" aria-label="Ocultar la guía del ritual">&times;</button></div>${guiaRitualPlegada ? '' : `<div class="ci-guia__cuerpo">${cuerpo}</div>`}`;
  }
  function pintarGuiaRitual() {
    const caja = q('.ci-guia');
    const g = estado?.vivo && !estado.ganador && !guiaRitualOculta && q('.ci-modal').hidden ? guiaDeRitual(estado, J, { msPulso: msDeVel() }) : null;
    caja.hidden = !g;
    if (!g) { guiaHtml = ''; guiaConfirmaCancelar = false; return; }
    if (!g.enMarcha) guiaConfirmaCancelar = false;
    const html = htmlGuiaRitual(g);
    if (html !== guiaHtml) { guiaHtml = html; caja.innerHTML = html; }
    caja.dataset.civ = civDe(estado, J); caja.dataset.forma = g.culto; caja.dataset.plegada = guiaRitualPlegada ? '1' : '0';
  }
  // Un edificio de ese tipo: la cámara va a él y se elige; si aún no existe, abre el modo construir con ese edificio ya elegido (el obrero libre más cercano irá a levantarlo).
  function guiaIrOConstruir(tipo) {
    const e = edificiosDe(estado, J).filter((x) => x.tipo === tipo).sort((a, b) => (b.terminado ? 1 : 0) - (a.terminado ? 1 : 0))[0];
    if (e) { sel = { clase: 'edificio', id: e.id }; modo = null; construirAbierto = false; refrescar(); vista.centrarEn(e.fila, e.columna); return; }
    const mot = motivoNoConstruir(estado, J, tipo);
    if (mot) { pista(mot, 4200); return; }
    const p = pendientesDe(estado, J).aldeanosLibres[0] ?? unidadesDe(estado, J).find((x) => esAldeano(x) && !x.actuado && !x.movido && !x.obra);
    if (!p) { pista('No hay ningún obrero libre para construir.', 3000); return; }
    sel = { clase: 'unidad', id: p.id }; construirSinObrero = true; construirAbierto = false; modo = { tipo: 'construir', edificio: tipo, inicio: null, fin: null };
    refrescar(); vista.elevar(p.fila, p.columna);
    pista(`Toca una casilla verde para levantar ${EDIFICIOS[tipo].etiqueta}.`, 4200);
  }
  async function guiaIr(clave) {
    const g = guiaDeRitual(estado, J); if (!g) return;
    const paso = g.pasos.find((x) => x.clave === clave) ?? (clave === 'escenario' ? { accion: 'ir', tipo: tipoEscenarioDe(g.culto), clave } : null);
    if (!paso) { const e = estado.edificios.find((x) => x.id === estado.jugadores[J].ritual?.edificio); if (e) guiaIrOConstruir(e.tipo); return; }
    if (paso.accion === 'construir' || paso.accion === 'ir-tipo' || (paso.accion === 'ir' && paso.tipo)) { guiaIrOConstruir(paso.tipo); return; }
    if (paso.accion === 'obreros' || paso.accion === 'ir') { const p0 = principal(estado, J); if (p0) { sel = { clase: 'edificio', id: p0.id }; modo = null; construirAbierto = false; refrescar(); vista.centrarEn(p0.fila, p0.columna); } }
  }
  async function guiaIniciar() { const mot = motivoNoRitual(estado, J); if (mot) { pista(mot, 3600); return; } sel = null; modo = null; await ejecutar({ tipo: 'ritual' }); }
  // Lo que pasa con el ritual en cada pulso: aviso al empezar, al cortarse y el aviso grande al acabar («¡Te has transformado en X!»).
  function avisoDeRitual(sucesos) {
    for (const s of sucesos) {
      if (s.tipo !== 'ritual' || s.bando !== J) continue;
      if (s.estado === 'cancelado') { guiaConfirmaCancelar = false; pista(textoDeCancelado(s.devuelto, estado.jugadores[J].culto), 6000); }
      else if (s.estado === 'cortado') pista('¡El ritual se ha cortado! No te has transformado.', 6000);
      else if (s.estado === 'empieza') { vista.precalentarSuelo(estado.jugadores[J].culto); vista.precargarForma(estado.jugadores[J].culto); pista(`¡${s.titulo ?? s.nombre} ha empezado! Protege el edificio.`, 4200); const e = escenarioDeBando(); if (e) vista.brillo(e.fila, e.columna); }
      else if (s.estado === 'termina' && s.forma) { transformacionConOnda(s); sonido.musicaPara(estado, J); } // la música pasa a la de la rama
    }
  }
  // La transformación con su animación (4-6 s): onda desde el edificio principal que cambia el suelo, destello, temblor, partículas y el título grande (el mismo aviso de siempre).
  // No bloquea el juego: el cuadro con la lista de cambios sale cuando acaba la onda. Un segundo aviso del mismo suceso (doble disparo) no repite nada.
  let transfEnCurso = null, tituloOnda = null, temporizadorOnda = 0;
  function transformacionConOnda(s) {
    if (transfEnCurso) return;
    const est = estado, ms = vista.iniciarOnda(s.forma);
    if (!ms) { abrirTransformacion(s); return; } // sin paleta o sin mapa: como antes, solo el cuadro
    transfEnCurso = s.forma;
    guardado.guardar(estado); // lo importante queda guardado desde el primer instante (si se recarga a mitad, el suelo ya sale cambiado)
    const p0 = principal(estado, J);
    if (p0) vista.brillo(p0.fila, p0.columna); // la cámara se centra y se aleja un poco ella sola, bajo el destello (mapa-vista.js)
    sonido.reproducir('onda');
    const a = avisoDeTransformacion(s.forma, s.transformadas ?? 0), pal = paletaDe(s.forma);
    tituloOnda?.remove();
    tituloOnda = document.createElement('div');
    tituloOnda.className = `ci-ondatit${reducirMovimiento ? ' ci-ondatit--quieta' : ''}`; tituloOnda.dataset.forma = s.forma; tituloOnda.setAttribute('role', 'status');
    tituloOnda.style.setProperty('--ot-halo', pal.halo); tituloOnda.style.setProperty('--ot-acento', pal.acento); tituloOnda.style.setProperty('--ot-ms', `${ms}ms`);
    tituloOnda.innerHTML = `<b></b><span></span>`; tituloOnda.firstChild.textContent = a.titulo; tituloOnda.lastChild.textContent = a.sub;
    el.append(tituloOnda);
    const titulo = tituloOnda;
    temporizadorOnda = setTimeout(() => { titulo.remove(); if (tituloOnda === titulo) tituloOnda = null; transfEnCurso = null; if (estado === est) abrirTransformacion(s); }, ms);
  }
  // Para ver la animación sin jugar media hora (consola): __transformacion.simular('mexica-pacto'). Solo aspecto + convertir() sobre la partida abierta, igual que hacen las pruebas.
  window.__transformacion = {
    formas: () => FORMAS_VISUALES.slice(),
    // Convierte tu civilización a ese culto como lo haría el ritual (sin animación). Solo vale si el culto es de tu civilización (abre con &civ=mexica|japon|nordicos|roma).
    convertir(forma) {
      const c = CULTOS[forma]; if (!estado || !c) return `culto desconocido: ${forma}`;
      if (c.civ !== civDe(estado, J)) return `esta partida es de ${civDe(estado, J)}: abre con ?conquista=ciudad&vivo=1&civ=${c.civ}`;
      const j = estado.jugadores[J]; j.culto = forma; j.convertido = true; j.ritual = null; const tr = REGLAS.transformarCivilizacion(estado, J);
      vista.sincronizar(estado); refrescar(); return { forma, transformadas: tr.unidades };
    },
    // Dispara la animación: si aún no estás transformado, convierte primero; luego lanza el mismo suceso que el ritual al terminar.
    async simular(forma = formaDe(estado, J)) {
      if (!estado) return 'sin partida';
      if (!forma) return 'indica un culto de tu civilización, p. ej. simular("mexica-pacto")';
      if (formaDe(estado, J) !== forma) { vista.precargarForma(forma); vista.precalentarSuelo(forma); await new Promise((ok) => setTimeout(ok, 900)); const r = window.__transformacion.convertir(forma); if (typeof r === 'string') return r; } // con tiempo para bajar los dibujos, como pasaría durante el ritual
      if (!q('.ci-modal').hidden) q('.ci-modal').hidden = true;
      avisoDeRitual([{ tipo: 'ritual', bando: J, estado: 'termina', nombre: CULTOS[forma].nombre, forma, transformadas: 0 }]);
      return { forma, ms: vista.transformando ? 'en marcha' : 'sin onda' };
    },
    congelar: (t) => vista.fijarProgresoOnda(t), // congelar(0.3) deja la animación en ese instante (0..1); congelar(null) la suelta. Con ?v=0.05 la animación dura minutos y no sale el cuadro final
    rapido: () => { clearTimeout(temporizadorOnda); tituloOnda?.remove(); tituloOnda = null; transfEnCurso = null; vista.cortarOnda(); }, // corta la animación y el cuadro que vendría después (para repetir pruebas)
  };
  const escenarioDeBando = () => { const id = estado.jugadores[J].culto; return id ? edificiosDe(estado, J).find((e) => e.tipo === tipoEscenarioDe(id)) ?? null : null; };
  function abrirTransformacion(s) {
    const a = avisoDeTransformacion(s.forma, s.transformadas ?? 0), ald = aldeanoTransformado(estado, J);
    const img = ald?.arte ? `<img class="ci-transf__img" alt="" width="96" height="96" src="arte-comic/cultos/figuras/culto-obrero_${idCulto(s.forma)}-1.png" draggable="false" onerror="this.remove()">` : '';
    abrirModal(`<div class="ci-transf" data-forma="${s.forma}"><h2>${escapar(a.titulo)}</h2><p class="ci-transf__lema">${escapar(a.sub)}</p>${img}<ul class="ci-transf__lista">${a.lineas.map((l) => `<li><b>${escapar(l.etiqueta)}:</b> ${escapar(l.texto)}</li>`).join('')}</ul></div><div class="ci-modal__bot"><button type="button" class="ci-btn" data-acc="cerrar-modal">¡Adelante!</button></div>`, { cerrable: false });
    q('.ci-modal').classList.add('ci-modal--transf');
    const p0 = principal(estado, J); if (p0) { vista.texto(p0.fila, p0.columna, `¡${CULTOS[s.forma].nombre}!`, '#ffe9a8'); vista.brillo(p0.fila, p0.columna); }
    guardado.guardar(estado);
  }
  // Bonificaciones de civilización: tarjetas con icono. Tramo 1 (2.ª edad) y tramo 2 (4.ª edad): una de tres, para siempre.
  let bonifElegida = null;
  function abrirBonif() {
    const oferta = ofertaDeBonif(estado, J), base = bonifBase(estado, J), civ = civDe(estado, J);
    if (!oferta.length) return;
    bonifElegida = null;
    const icono = (n) => `<img class="ci-bonif__ico" alt="" width="56" height="56" src="arte-comic/bonificaciones/${civ}-${n}.webp" draggable="false">`;
    const carta = (b) => `<button type="button" class="ci-dios ci-bonif" data-acc="elegir-bonif" data-id="${b.id}" aria-pressed="false">${icono(b.icono)}<span class="ci-dios__txt"><b>${escapar(b.nombre)}</b><span class="ci-culto__txt">${escapar(b.texto)}</span></span></button>`;
    abrirModal(`<h2>Nueva era: tu civilización crece</h2><p class="ci-dios__ayuda">Elige una bonificación: dura para siempre.</p><p class="ci-bonif__base">${icono('base')}<span>Ya tienes <b>${escapar(base.nombre)}</b>: ${escapar(base.texto)}</span></p><div class="ci-dioses">${oferta.map(carta).join('')}</div><div class="ci-modal__bot"><button type="button" class="ci-btn" data-acc="confirmar-bonif" disabled>Elige una bonificación</button></div>`);
    q('.ci-modal').classList.add('ci-modal--dioses');
    if (estado.vivo) guardado.guardar(estado); // la elección pendiente queda guardada: si se recarga ahora, se vuelve a preguntar
  }
  function elegirBonifCarta(id) {
    bonifElegida = id;
    for (const b of q('.ci-modal').querySelectorAll('.ci-bonif')) { const si = b.dataset.id === id; b.setAttribute('aria-pressed', si ? 'true' : 'false'); b.classList.toggle('ci-dios--sel', si); }
    const c = q('.ci-modal [data-acc="confirmar-bonif"]'), o = ofertaDeBonif(estado, J).find((x) => x.id === id); c.disabled = false; c.textContent = `Elegir: ${o?.nombre ?? ''}`;
  }
  function confirmarBonif() {
    if (!bonifElegida) return;
    const id = bonifElegida; bonifElegida = null;
    const o = ofertaDeBonif(estado, J).find((x) => x.id === id);
    try { aplicar(estado, { tipo: 'elegirbonif', id }); } catch (e) { pista(e.message, 3600); return; }
    cerrarModal(); q('.ci-modal').classList.remove('ci-modal--dioses');
    const p0 = principal(estado, J); if (p0) { vista.texto(p0.fila, p0.columna, `¡${o?.nombre ?? 'Bonificación'}!`, '#ffe9a8'); vista.brillo(p0.fila, p0.columna); }
    pista(`${o?.nombre}: ${o?.texto}`, 4200);
    guardado.guardar(estado); vista.sincronizar(estado); reloj.acum = 0; reloj.ultimo = performance.now(); refrescar();
  }
  // v 13-31: tras elegir, un momento a pantalla («<Dios> camina contigo» y lo que da). Dura ~2 s y se salta tocando; con el reloj parado (la ventana sigue abierta).
  let confDios = null;
  function terminarConfirmacionDios() {
    if (!confDios) return;
    clearTimeout(confDios.t); confDios = null;
    cerrarModal(); reloj.acum = 0; reloj.ultimo = performance.now(); refrescar();
  }
  function confirmarBendicion() {
    if (!bendicionElegida) return;
    const id = bendicionElegida; bendicionElegida = null;
    let hechos; try { hechos = aplicar(estado, { tipo: 'bendecir', id }); } catch (e) { pista(e.message, 3600); return; }
    const c = confirmacionDeDios(id);
    abrirModal(`<div class="ci-dios-conf" data-acc="saltar-dios" role="button" tabindex="0"><img src="${srcDios(id)}" alt="" width="360" height="520"><h2>${escapar(c.titulo)}</h2><ul>${c.efectos.map((x) => `<li>${escapar(x)}</li>`).join('')}</ul><small>Toca para seguir</small></div>`, { cerrable: false });
    q('.ci-modal').classList.remove('ci-modal--dioses'); q('.ci-modal').classList.add('ci-modal--conf');
    const p0 = principal(estado, J); if (p0) { vista.texto(p0.fila, p0.columna, `¡${BENDICIONES[id].nombre} te bendice!`, '#ffe9a8'); vista.brillo(p0.fila, p0.columna); }
    guardado.guardar(estado); vista.sincronizar(estado); reloj.acum = 0; refrescar();
    clearTimeout(confDios?.t); confDios = { t: setTimeout(terminarConfirmacionDios, MS_CONFIRMACION) };
    return hechos;
  }
  // v 13-28: tarjeta de cambio de edad. Con ella abierta el reloj no corre; al cerrarla (Seguir o tras el árbol) sale la elección de dios si hay una pendiente.
  function abrirTarjetaEdad(edad) {
    if (!estado || estado.ganador || !estado.vivo) return;
    const a = arbolDe(estado, J), nov = novedadesDeEdad(a, edad);
    const fila = (x) => `<li>${dibujoDe(x, a.civ)}<span>${escapar(x.nombre)}</span></li>`;
    const extra = [nov.masNovedades > 0 ? `y ${nov.masNovedades} novedad${nov.masNovedades === 1 ? '' : 'es'} más` : '', textoMejorasNuevas(nov.mejoras)].filter(Boolean).join(' · ');
    abrirModal(`<div class="ci-edad"><small>Tu pueblo entra en la</small><h2 class="ci-edad__t">${escapar(nov.titulo || nombreEdad(edad))}</h2><p class="ci-edad__frase">${escapar(nov.frase)}</p>
      ${nov.items.length ? `<h3 class="ci-edad__ahora">Ahora puedes:</h3><ul class="ci-edad__lista">${nov.items.map(fila).join('')}</ul>` : ''}${extra ? `<p class="ci-edad__mas">${escapar(extra)}</p>` : ''}
      <div class="ci-modal__bot"><button type="button" class="ci-btn ci-btn--sec" data-acc="arbol">Ver el árbol</button><button type="button" class="ci-btn" data-acc="cerrar-modal">Seguir</button></div></div>`, { cerrable: false });
    q('.ci-modal').classList.add('ci-modal--edad');
  }
  function abrirModal(html, { cerrable = true } = {}) {
    const m = q('.ci-modal'); m.classList.remove('ci-modal--edad');
    m.innerHTML = `<div class="ci-modal__caja">${cerrable ? '<button type="button" class="ci-x" data-acc="cerrar-modal" aria-label="Cerrar">&times;</button>' : ''}${html}</div>`;
    m.hidden = false;
  }
  const cerrarModal = () => { q('.ci-modal').hidden = true; q('.ci-modal').innerHTML = ''; q('.ci-modal').classList.remove('ci-modal--dioses', 'ci-modal--edad', 'ci-modal--conf', 'ci-modal--transf'); if (confDios) { clearTimeout(confDios.t); confDios = null; } };
  function abrirMenu() {
    abrirModal(`<h2>${nombreCiv(estado ? civDe(estado, J) : civElegida)}</h2>
      <div class="ci-modal__bot ci-modal__bot--col">
        <button type="button" class="ci-btn" data-acc="cerrar-modal">Seguir jugando</button>
        ${sonido.htmlAjustes()}
        ${estado?.vivo ? '' : `<button type="button" class="ci-btn ci-btn--sec" data-acc="ritmo">Velocidad: ${ritmo === 'normal' ? '<b>normal</b> · rápida' : 'normal · <b>rápida</b>'}</button>`}
        ${estado?.vivo ? `<button type="button" class="ci-btn ci-btn--sec" data-acc="opcion" data-k="menus">Pausar al abrir menús: <b>${opcPausarMenus ? 'sí' : 'no'}</b></button><button type="button" class="ci-btn ci-btn--sec" data-acc="opcion" data-k="camara">Saltar la cámara si te atacan: <b>${opcSaltoCamara ? 'sí' : 'no'}</b></button><button type="button" class="ci-btn ci-btn--sec" data-acc="opcion" data-k="alerta">Pausar al tocar el aviso de ataque: <b>${opcPausarAlerta ? 'sí' : 'no'}</b></button>` : ''}
        <button type="button" class="ci-btn ci-btn--sec" data-acc="ayuda">Cómo se juega</button>
        ${estado ? '<button type="button" class="ci-btn ci-btn--sec" data-acc="arbol">Árbol de la civilización</button>' : ''}
        ${estado && puedeElegirCulto(estado, J) ? '<button type="button" class="ci-btn" data-acc="abrir-formas">Elegir mi forma (transformación)</button>' : ''}
        ${estado?.vivo && guiaDeRitual(estado, J) && guiaRitualOculta ? '<button type="button" class="ci-btn ci-btn--sec" data-acc="guia-mostrar">Ver la guía del ritual</button>' : ''}
        ${estado?.vivo ? '<button type="button" class="ci-btn ci-btn--sec" data-acc="objetivos">Objetivos</button>' : (guiaOculta ? '<button type="button" class="ci-btn ci-btn--sec" data-acc="mostrar-meta">Ver el siguiente objetivo</button>' : '')}
        <button type="button" class="ci-btn ci-btn--sec" data-acc="nueva-confirmar">Partida nueva</button>
        <button type="button" class="ci-btn ci-btn--sec" data-acc="rendirse-confirmar">Rendirme</button>
        <button type="button" class="ci-btn ci-btn--sec" data-acc="salir">Salir</button>
      </div><p class="ci-version">${textoVersion()}</p>`);
  }

  // ---------------------------------------------------------------
  // Empezar, continuar, salir
  // ---------------------------------------------------------------
  function empezar(nuevoEstado, { pausada = false, continuada = false } = {}) {
    objPrevio = null; objHecho = null; clearTimeout(objTimer); for (const g of [1, 2, 3]) gruposGuardados[g] = [];
    estado = nuevoEstado; J = estado.bandoJugador; idPartida = idDePartida(estado, J);
    if (continuada) Object.assign(gruposGuardados, leerGrupos(almacen, idPartida, (id) => estado.unidades.some((u) => u.id === id && u.bando === J))); else guardarGruposPantalla();
    baseVista = -1; sel = null; modo = null; construirAbierto = false; ocupado = false; confirmarFin = false;
    reloj.vel = estado.vivo && !pausada ? 'normal' : 'pausa'; reloj.acum = 0; reloj.bloqueado = false; reloj.pausaAuto = false; reloj.ultimo = performance.now(); q('.ci-alerta').hidden = true;
    if (estado.vivo) vista.fijarPulso(msDePulso('normal'));
    cerrarModal(); q('.ci-celebra').hidden = true; q('.ci-rival').hidden = true; ocultarAviso();
    vista.soltarAnimaciones(); vista.fijarEdadVista('turquesa', null); vista.fijarEdadVista('granate', null);
    refrescar();
    sonido.musicaPara(estado, J); // al empezar o cargar la partida: la pista de la civilización (o de su rama)
    const p = principal(estado, J);
    requestAnimationFrame(() => { vista.ajustar(); if (p) vista.centrarEn(p.fila - 1, p.columna, Math.min(90, Math.max(30, vista.camara.W / 7.2))); });
    guardado.guardar(estado);
    if (!estado.vivo && estado.bandoActivo !== J) turnoMaquina();
    if (estado.vivo && pausada) pista('Partida en pausa. Toca ▶ para seguir.', 4200);
  }
  let baseVista = -1; // con una segunda base, «Mi ciudad» salta de una a otra
  const NIVELES_DIFICULTAD = [['facil', 'Fácil', 'La máquina hace pocos soldados y tarda mucho en atacar.'], ['normal', 'Normal', 'La máquina hace menos soldados y tarda más en atacar.'], ['dificil', 'Difícil', 'La máquina hace todos los soldados que puede y ataca pronto.']];
  const nombreCiv = (c) => `Ciudad ${CIVILIZACIONES[c]?.gentilicio ?? 'mexica'}`;
  let conNiebla = true; // la niebla está encendida salvo que la dirección lleve &niebla=0
  let difElegida = 'normal'; // nivel de la máquina de las partidas nuevas: &dificultad=facil|normal|dificil en la dirección (sin él, normal)
  let civElegida = 'mexica', rivalElegida = null; // fase 18: &civ=japon|nordicos y &rival=mexica|japon|nordicos en la dirección
  function partidaNueva(semilla) { avisadoVista = ''; avisadoAtaque = ''; empezar(crearPartida({ bandoJugador: 'turquesa', semilla: semilla ?? ((Date.now() % 1000003) + 1), niebla: conNiebla, vivo: true, civ: civElegida, rival: rivalElegida, dificultad: difElegida })); }

  // Pantalla para elegir civilización (y, si se quiere, la del rival) antes de empezar. `perdera`: avisa de que la partida en marcha se pierde.
  const elige = { civ: 'mexica', rival: 'misma', dificultad: 'normal', vivo: false, perdera: false, semilla: undefined, desdePortada: false };
  function abrirEleccion({ perdera = false, semilla, vivo = false, civ = 'mexica', desdePortada = false } = {}) {
    Object.assign(elige, { perdera, semilla, vivo, civ, desdePortada, rival: 'misma', dificultad: difElegida });
    pintarEleccion();
  }
  function pintarEleccion() {
    const boton = (acc, k, texto, activo) => `<button type="button" class="ci-btn ci-btn--sec${activo ? ' ci-btn--on' : ''}" data-acc="${acc}" data-k="${k}" aria-pressed="${activo ? 'true' : 'false'}">${texto}</button>`;
    const propias = Object.keys(CIVILIZACIONES).map((k) => boton('elige-civ', k, CIVILIZACIONES[k].nombre ?? 'Mexicas', elige.civ === k)).join('');
    const rivales = [['misma', 'La misma']].concat(Object.keys(CIVILIZACIONES).map((k) => [k, CIVILIZACIONES[k].nombre ?? 'Mexicas'])).map(([k, t]) => boton('elige-rival', k, t, elige.rival === k)).join('');
    const dificultades = NIVELES_DIFICULTAD.map(([k, t]) => boton('elige-dificultad', k, t, elige.dificultad === k)).join('');
    abrirModal(`${elige.desdePortada ? '<i class="ci-sin-hud" hidden></i>' : ''}<h2>Nueva partida</h2>
      ${elige.perdera ? '<p><b>Se perderá la partida actual.</b></p>' : ''}
      <p>Tu civilización</p><div class="ci-modal__bot">${propias}</div>
      <p>Civilización del rival</p><div class="ci-modal__bot">${rivales}</div>
      <p>Dificultad de la máquina</p><div class="ci-modal__bot">${dificultades}</div><p class="ci-nota" data-dificultad-texto>${NIVELES_DIFICULTAD.find(([k]) => k === elige.dificultad)[2]}</p>
      <div class="ci-modal__bot ci-modal__bot--col"><button type="button" class="ci-btn" data-acc="elige-empezar">${elige.perdera ? 'Empezar y perder la actual' : 'Empezar'}</button>${elige.desdePortada ? '<button type="button" class="ci-btn ci-btn--sec" data-acc="portada">Volver</button>' : elige.perdera ? '<button type="button" class="ci-btn ci-btn--sec" data-acc="cerrar-modal">No, seguir con la actual</button>' : ''}</div>`, { cerrable: !!elige.perdera && !elige.desdePortada });
  }
  function empezarElegida() {
    civElegida = elige.civ; difElegida = elige.dificultad; rivalElegida = elige.rival === 'misma' ? null : elige.rival;
    partidaNueva(elige.semilla);
    pista('El reloj corre solo (⏸ para parar). Toca a un obrero y dale tarea.', 4200);
  }

  // Portada: lo primero que se ve al abrir el juego sin más (sin &semilla ni &civ en la dirección). Continuar solo sale si hay una partida guardada que seguir.
  let guardadaPortada = null, avisoAntigua = false;
  function mostrarPortada() {
    const g = guardadaPortada;
    abrirModal(htmlPortada({
      almacen, hayGuardada: !!g, civGuardada: g ? civDe(g, g.bandoJugador) : null, version: textoVersion(),
      resumen: g ? `Partida empezada: ${nombreCiv(civDe(g, g.bandoJugador))}, ${Math.floor(g.vivo.pulso * segNormal / 60)} minutos. Seguirá en pausa.` : null,
      aviso: avisoAntigua ? 'Tu partida guardada era por turnos y ya no se puede continuar: la ciudad va siempre en tiempo real.' : null,
    }), { cerrable: false });
    activarInicio(q('.ci-modal'));
  }
  function abrir({ semilla, niebla = true, civ = null, rival = null, dificultad = null } = {}) {
    conNiebla = niebla;
    difElegida = NIVELES_DIFICULTAD.some(([k]) => k === dificultad) ? dificultad : 'normal';
    civElegida = CIVILIZACIONES[civ] ? civ : 'mexica'; rivalElegida = CIVILIZACIONES[rival] ? rival : null;
    el.hidden = false;
    vista.ajustar();
    let guardada = guardado.leer();
    avisoAntigua = false;
    if (guardada && !guardada.vivo) { guardado.borrar(); guardada = null; avisoAntigua = true; } // partida guardada por turnos: ya no se puede seguir (la ciudad solo va en tiempo real)
    if (!semilla && !civ && !dificultad) { // sin nada en la dirección: portada
      guardadaPortada = guardada && !guardada.ganador ? guardada : null;
      if (guardadaPortada) { estado = guardadaPortada; J = estado.bandoJugador; reloj.vel = 'pausa'; refrescar(); }
      mostrarPortada();
      return;
    }
    if (guardada && !guardada.ganador && !semilla && !(civ && civDe(guardada, guardada.bandoJugador) !== civElegida) && !(dificultad && (guardada.dificultad ?? 'dificil') !== difElegida)) { // con &civ=otra se empieza una partida nueva
      estado = guardada; J = estado.bandoJugador; reloj.vel = 'pausa'; empezar(estado, { pausada: true, continuada: true });
    } else { partidaNueva(semilla); pista('El reloj corre solo (⏸ para parar). Toca a un obrero y dale tarea.', 4200); }
  }

  // ---------------------------------------------------------------
  // Toques en el mapa
  // ---------------------------------------------------------------
  function alTocarMapa(f, c, idUnidad = null) {
    alternarPobMenu(false);
    if (estado && ocupado && !estado.ganador && estado.bandoActivo === J && q('.ci-modal').hidden && f != null) { toquePendiente = { f, c, id: idUnidad }; vista.fijarVelocidad(5); return; } // se guarda y la animación se acelera
    if (!estado || ocupado || estado.ganador || !q('.ci-modal').hidden) return;
    if (estado.bandoActivo !== J) return;
    confirmarFin = false;
    if (f == null) { sel = null; modo = null; construirAbierto = false; refrescar(); return; }
    const u = seleccionada();
    const enc = (idUnidad ? unidadPorId(estado, idUnidad) : null) ?? unidadEn(estado, f, c), edi = edificioEn(estado, f, c); // si el toque acertó a una figura en movimiento, vale ella aunque ya haya dado otro paso
    if (enc && idUnidad && (enc.fila !== f || enc.columna !== c)) { f = enc.fila; c = enc.columna; }
    if (modo?.tipo === 'ociosos') { // v 14-38: todos los aldeanos sin tarea van al sitio tocado (reparte casillas libres junto a él, como un grupo)
      const ids = pendientesDe(estado, J).aldeanosLibres.map((x) => x.id);
      if (ids.length && !edi && (['.', 'B'].includes(estado.mapa[f][c]) || nodoEn(estado, f, c))) {
        const ir = { tipo: 'ir', unidad: ids[0], fila: f, columna: c };
        sel = null; modo = null; ejecutar(ids.length > 1 ? { tipo: 'grupo', unidades: ids, orden: ir } : ir); return;
      }
      modo = null; refrescar(); pista('No se puede mandar allí. Elige un árbol, una cantera, un campo o una casilla libre.', 2800); return;
    }
    if (!modo && enc && enc.bando === J && esSoldado(enc)) { // fase 24: doble toque (o triple) = todos los soldados, de cualquier tipo (nunca obreros)
      ultimoToque = contarToques(ultimoToque, { id: enc.id, t: performance.now(), x: 0, y: 0 });
      const alcance = alcanceDeSeleccion(ultimoToque.n, true);
      const ids = alcance === 'unidad' ? [] : seleccionarSoldados(estado, J, null);
      if (ids.length > 1) {
        sel = { clase: 'unidad', id: enc.id, miembros: ids, ejercito: alcance === 'ejercito' }; grupo = false; construirAbierto = false; refrescar(); vista.elevar(enc.fila, enc.columna);
        pista(`${tituloDeGrupo({ ejercito: true, n: ids.length })}. Toca una casilla para moverlos juntos.`, 2600);
        return;
      }
    } else if (!modo) ultimoToque = null;
    if (modo?.tipo === 'reunion') { // se toca la reserva o la casilla donde se reunirán los obreros nuevos
      const orden = { tipo: 'reunion', fila: f, columna: c }; if (modo.edificio) orden.edificio = modo.edificio; // v 13-29: el punto de un edificio militar
      modo = null; sel = null; ejecutar(orden); return;
    }
    if (modo?.tipo === 'entrenar') { // se toca el obrero que entra en la casa de entrenamiento
      const casa = edificioPorId(estado, modo.edificio);
      const quien = enc && casa ? obrerosParaEntrenar(estado, casa, modo.unidadTipo, true).find((o) => o.obrero.id === enc.id) : null;
      if (quien) { const orden = { tipo: 'entrenar', unidad: enc.id, edificio: casa.id, unidadTipo: modo.unidadTipo }; sel = null; modo = null; ejecutar(orden); return; }
      modo = null; refrescar(); return;
    }
    if (u && u.bando === J) {
      if (esMuro()) { // fase 15: muro seguido. 1.er toque = inicio; 2.º toque en otra casilla = final (vista previa); 2.º toque en la misma casilla = un solo tramo
        const valida = solaresDe(u, modo.edificio).some((s) => s.fila === f && s.columna === c);
        if (!modo.inicio) {
          if (!valida) { pista(motivoNoSolar(estado, J, modo.edificio, f, c) ?? 'Ese obrero no puede llegar hasta ahí este turno.', 4200); refrescar(); return; }
          modo.inicio = [f, c]; refrescar(); pista('Inicio marcado. Toca dónde acaba el muro, o la misma casilla otra vez para un solo tramo.', 4200); return;
        }
        if (f === modo.inicio[0] && c === modo.inicio[1]) { // la misma casilla otra vez: un solo tramo, como siempre
          const orden = { tipo: 'construir', unidad: construirSinObrero ? null : u.id, edificio: modo.edificio, fila: f, columna: c };
          sel = null; modo = null; construirAbierto = false; construirSinObrero = false; ejecutar(orden); return;
        }
        modo.fin = [f, c]; refrescar(); return;
      }
      if (modo?.tipo === 'construir') {
        if (solaresDe(u, modo.edificio).some((s) => s.fila === f && s.columna === c)) {
          const orden = { tipo: 'construir', unidad: construirSinObrero ? null : u.id, edificio: modo.edificio, fila: f, columna: c };
          sel = null; modo = null; construirAbierto = false; construirSinObrero = false; ejecutar(orden); return;
        }
        pista(motivoNoSolar(estado, J, modo.edificio, f, c) ?? 'Ese obrero no puede llegar hasta ahí este turno.', 4200); refrescar(); return; // se queda en modo construir: se dice por qué no vale
      }
      if (modo?.tipo === 'ayudar') {
        if (edi && obrasParaAyudar(estado, u).some((o) => o.edificio.id === edi.id)) { const orden = { tipo: 'ayudar', unidad: u.id, edificio: edi.id }; sel = null; modo = null; ejecutar(orden); return; }
        modo = null; refrescar(); return;
      }
      if (esAldeano(u) && estado.vivo && !modo && edi && edi.bando === J && edi.terminado && edi.pv < edi.pvMax && edi.tipo !== 'milpa' && edi.tipo !== 'corral' && !motivoNoReparar(estado, u, edi)) { // v 13-21: tocar un edificio dañado con un obrero elegido = repararlo
        const orden = { tipo: 'reparar', unidad: u.id, edificio: edi.id }; sel = null; ejecutar(orden); return;
      }
      if (esAldeano(u) && estado.vivo && !modo && edi && edi.bando === J && edi.terminado && (edi.tipo === 'milpa' || edi.tipo === 'corral')) { // fase 16: tocar un campo o un corral con un obrero elegido = ponerlo a trabajar allí
        const orden = { tipo: 'ir', unidad: u.id, fila: f, columna: c }; sel = null; ejecutar(orden); return;
      }
      if (esAldeano(u) && edi && edi.bando === J && !edi.terminado && !u.actuado && obrasParaAyudar(estado, u).some((o) => o.edificio.id === edi.id)) { // tocar una obra con un obrero elegido = ayudar
        const orden = { tipo: 'ayudar', unidad: u.id, edificio: edi.id }; sel = null; ejecutar(orden); return;
      }
      if (esAldeano(u) && estado.vivo && !modo && enc && enc.bando !== J && esVisiblePara(estado, enc, J)) { // v 13-23: un obrero elegido + tocar a un enemigo = lo ataca (pega poco) y luego vuelve a lo suyo
        sel = null; ejecutar({ tipo: 'perseguir', unidad: u.id, objetivo: { clase: 'unidad', id: enc.id } }); return;
      }
      if (esSoldado(u)) {
        const objetivo = objetivosDe(estado, u).find((o) => o.fila === f && o.columna === c);
        if (objetivo) { // atacar y seguir atacando cada turno
          const orden = enGrupo(u, { tipo: 'perseguir', unidad: u.id, objetivo: { clase: objetivo.clase, id: objetivo.id }, desde: objetivo.desde });
          sel = null; grupo = false; ejecutar(orden); return;
        }
        const rival = enc && enc.bando !== J && esVisiblePara(estado, enc, J) ? { clase: 'unidad', id: enc.id } : (edi && edi.bando !== J ? { clase: 'edificio', id: edi.id } : null);
        if (rival && !u.actuado && !modo) { // un enemigo fuera de alcance: se le persigue (camina hacia él cada turno y lo ataca al llegar)
          const orden = enGrupo(u, { tipo: 'perseguir', unidad: u.id, objetivo: rival });
          sel = null; grupo = false; ejecutar(orden); return;
        }
        if (modo?.tipo === 'amover' && !enc && !edi && ['.', 'B'].includes(estado.mapa[f][c])) {
          const orden = enGrupo(u, { tipo: 'amover', unidad: u.id, fila: f, columna: c });
          sel = null; modo = null; grupo = false; ejecutar(orden); return;
        }
      }
      if (!u.movido && !u.actuado && !enc && (!edi || esAtalaya(edi)) && !(f === u.fila && c === u.columna) && alcanzables(estado, u).coste.has(`${f},${c}`)) {
        const id = u.id, mover = { tipo: 'mover', unidad: id, fila: f, columna: c };
        const lista = esSoldado(u) ? miembrosVivos() : null;
        ejecutar(lista ? enGrupo(u, mover) : mover); return;
      }
      if (!u.movido && !u.actuado && !enc && !edi && (['.', 'B'].includes(estado.mapa[f][c]) || nodoEn(estado, f, c)) && !(f === u.fila && c === u.columna)) { // también una cantera o una orilla de pesca: camina hasta pegarse a ella // fuera de alcance: fija un destino y camina sola
        const orden = esSoldado(u) ? enGrupo(u, { tipo: 'amover', unidad: u.id, fila: f, columna: c }) : { tipo: 'ir', unidad: u.id, fila: f, columna: c }; // un soldado lejos avanza peleando
        grupo = false; ejecutar(orden); return;
      }
    }
    modo = null; construirAbierto = false;
    if (enc && (enc.bando === J || esVisiblePara(estado, enc, J))) sel = { clase: 'unidad', id: enc.id };
    else if (edi) sel = { clase: 'edificio', id: edi.id };
    else if (sitioEn(estado, f, c) && casillaExplorada(estado, J, f, c)) sel = { clase: 'sitio', fila: f, columna: c };
    else if (nodoEn(estado, f, c) || 'BAR'.includes(estado.mapa[f][c])) sel = { clase: 'nodo', fila: f, columna: c };
    else sel = null;
    if (sel && (enc || edi)) sonido.reproducir('seleccionar'); // solo en el modo completo: es un sonido de adorno
    refrescar();
    if (sel) vista.elevar(f, c); // si la tarjeta que se abre tapa lo elegido, la cámara se recoloca sola
  }
  // Con el botón «Con los cercanos» puesto, una orden de un soldado se da a todos los soldados propios que tiene cerca.
  function enGrupo(u, orden) {
    const lista = miembrosVivos(); // fase 16: grupo elegido con doble o triple toque
    if (lista) return { tipo: 'grupo', unidades: lista, orden };
    if (!grupo) return orden;
    return { tipo: 'grupo', unidades: soldadosCercanos(estado, u).map((x) => x.id), orden };
  }
  vista.alTocar(alTocarMapa);
  // Fase 16: arrastrar una unidad propia hasta una casilla da la misma orden que tocar la unidad y después la casilla (no se arrastra mientras se coloca un edificio o se traza un muro).
  const sePuedeArrastrar = (id) => !!estado && !ocupado && !estado.ganador && q('.ci-modal').hidden && estado.bandoActivo === J && !modo && unidadPorId(estado, id)?.bando === J;
  let grupoArrastre = null; // el grupo que estaba elegido al empezar a arrastrar (la tarjeta se cierra, pero si arrastra a uno del grupo van todos)
  vista.alArrastrar((id, f, c) => {
    const previo = grupoArrastre; grupoArrastre = null;
    if (!sePuedeArrastrar(id)) return;
    const x = unidadPorId(estado, id), otra = unidadEn(estado, f, c);
    if (!x || (otra && otra.bando === J) || (f === x.fila && c === x.columna)) return; // soltar sobre ella misma o sobre otra unidad tuya: nada
    sel = previo?.includes(id) ? { clase: 'unidad', id, miembros: previo } : { clase: 'unidad', id }; // si arrastra a uno del grupo elegido, va todo el grupo
    alTocarMapa(f, c);
    const t = seleccionTrasGesto('arrastre-suelta', { sel, construirAbierto }); sel = t.sel; construirAbierto = t.construirAbierto; refrescar(); // fase 21: dar la orden arrastrando no abre la tarjeta ni el menú
  }, sePuedeArrastrar, (id) => {
    if (!sePuedeArrastrar(id)) return;
    const t = seleccionTrasGesto('arrastre-empieza', { sel, construirAbierto }); grupoArrastre = t.grupo; sel = t.sel; construirAbierto = t.construirAbierto; refrescar();
  });

  // ---------------------------------------------------------------
  // Botones (todos por delegación)
  // ---------------------------------------------------------------
  // Mantener pulsado un botón de acción enseña su detalle largo (fuerte/débil, descripción) sin gastar sitio en la tarjeta.
  // Al elegir dónde construir o a quién entrenar, al menos una casilla válida tiene que quedar a la vista (no tapada por la tarjeta ni los menús): si no, la cámara va a la más cercana.
  function asegurarObjetivos() {
    const m = calcularMarcas(), lista = modo?.tipo === 'construir' ? m.obra : m.ayuda;
    if (!lista.length || lista.some(([f, c]) => vista.estaALaVista(f, c))) return;
    const u = seleccionada(), ref = u ? [u.fila, u.columna] : [vista.camara.y, vista.camara.x];
    const [f, c] = lista.slice().sort((a, b) => Math.hypot(a[0] - ref[0], a[1] - ref[1]) - Math.hypot(b[0] - ref[0], b[1] - ref[1]))[0];
    vista.asegurarVisible(f, c);
  }
  el.addEventListener('pointerdown', (ev) => { if (ev.target.closest('.ci-hoja')) dedoEnHoja = true; });
  for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, () => { if (dedoEnHoja) setTimeout(() => { dedoEnHoja = false; if (estado) dibujarHoja(); }, 0); }, true);
  let pulsacion = 0, sinClic = false;
  el.addEventListener('pointerdown', (ev) => {
    const b = ev.target.closest('.ci-btn[data-info]');
    clearTimeout(pulsacion);
    if (!b) return;
    pulsacion = setTimeout(() => { sinClic = true; pista(b.dataset.info, 7000); }, 450);
  });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave', 'scroll']) el.addEventListener(t, () => clearTimeout(pulsacion), true);
  el.addEventListener('click', async (ev) => {
    if (sinClic) { sinClic = false; ev.preventDefault(); return; }
    if (ev.target.closest('.ci-aviso--va') && avisoVa) { avisoVa(); clearTimeout(temporizadorAviso); temporizadorAviso = setTimeout(ocultarAviso, 4000); return; } // v 13-28: el aviso lleva al sitio (con varios, cada toque va al siguiente)
    const larga = ev.target.closest('.ci-arbol__el--larga'); // v 13-31: en el árbol, un toque en la tarjeta despliega o recorta la descripción
    if (larga) { const ab = larga.classList.toggle('ci-arbol__el--abierto'); larga.setAttribute('aria-expanded', ab ? 'true' : 'false'); return; }
    const av = ev.target.closest('.ci-aviso--plegable'); // el resumen del turno: un toque lo despliega
    if (av) { const abierto = av.classList.toggle('ci-aviso--abierto'); clearTimeout(temporizadorAviso); temporizadorAviso = setTimeout(ocultarAviso, abierto ? 9000 : 1200); return; }
    if (!ev.target.closest('.ci-pob, .ci-pobmenu')) alternarPobMenu(false); // tocar en cualquier otro sitio cierra el desplegable de población
    const b = ev.target.closest('[data-acc]');
    if (!b || !estado && !['salir', 'nueva-confirmar', 'ayuda-portada', 'portada', 'cerrar-modal'].includes(b.dataset.acc) && !b.dataset.acc.startsWith('elige-')) return; // sin partida solo valen la portada (nueva, cómo se juega), «salir» y la elección de civilización
    const acc = b.dataset.acc;
    if (b.dataset.motivo) { pista(b.dataset.motivo, 3800); return; }
    const u = seleccionada();
    switch (acc) {
      case 'menu': abrirMenu(); break;
      case 'poblacion': alternarPobMenu(); break;
      case 'pestana': if (sel?.clase === 'edificio') { pestanaPor.set(sel.id, b.dataset.p); refrescar(); } break; // v 13-28
      case 'plegar': if (modo) { modo = null; hojaPlegada = false; } else hojaPlegada = !hojaPlegada; refrescar(); medirMargenes(); break;
      case 'mi-ciudad': { const ps = principales(estado, J); baseVista = (baseVista + 1) % Math.max(1, ps.length); const p = ps[baseVista] ?? principal(estado, J); if (p) vista.centrarEn(p.fila, p.columna, Math.min(90, Math.max(30, vista.camara.W / 7.2))); break; } // la cámara vuelve a tu edificio principal
      case 'siguiente-libre': { // salta a la siguiente unidad sin tarea
        saltarALibre(false); break;
      }
      case 'ocultar-meta': guiaOculta = true; try { almacen?.setItem('tactica-ciudad-guia-oculta', '1'); } catch { /* no se recordará */ } pintarObjetivo(); pista('Objetivo oculto. Se vuelve a ver desde ☰.', 2400); break;
      case 'objetivos': abrirObjetivos(); break;
      case 'ejercito': { // v 13-30: todo el ejército (soldados y sanadores, nunca obreros)
        const ids = ejercitoDe(estado, J);
        if (!ids.length) { pista('Aún no tienes soldados. Crea alguno en tu edificio militar.', 2800); break; }
        elegirGrupo(ids, { ejercito: true }); pista(`${tituloDeGrupo({ ejercito: true, n: ids.length })}. Toca una casilla para moverlos juntos.`, 2600); break;
      }
      case 'grupo-guardado': { // v 13-30: reselecciona el grupo 1, 2 o 3 (los que han muerto ya no están)
        const g = Number(b.dataset.g), ids = vivosDelGrupo(estado, J, gruposGuardados[g]); gruposGuardados[g] = ids;
        if (!ids.length) { pista(`El grupo ${g} está vacío. Elige soldados y pulsa «Guardar grupo» ${g} en su tarjeta.`, 3200); refrescar(); break; }
        elegirGrupo(ids, { ejercito: new Set(ids.map((id) => unidadPorId(estado, id).tipo)).size > 1 }); break;
      }
      case 'guardar-grupo': { const g = Number(b.dataset.g), mv = miembrosVivos(); if (!mv) break; gruposGuardados[g] = [...mv]; guardarGruposPantalla(); pista(`Grupo ${g} guardado: ${mv.length} soldados.`, 2200); refrescar(); break; }
      case 'filtrar-grupo': {
        const mv = miembrosVivos(); if (!mv) break;
        const nuevos = filtrarGrupo(estado, mv, b.dataset.c);
        if (!nuevos.length) { pista('Ya no hay de esos en el grupo.', 2200); break; }
        elegirGrupo(nuevos); break;
      }
      case 'mostrar-meta': guiaOculta = false; try { almacen?.setItem('tactica-ciudad-guia-oculta', '0'); } catch { /* no se recordará */ } cerrarModal(); pintarObjetivo(); break;
      case 'recurso': { // al tocar un contador: de dónde viene lo que entra cada turno
        const r = b.dataset.r, det = ingresosDetalle(estado, J)[r];
        const partes = Object.entries(det).map(([k, n]) => `${k} +${n}`);
        pista(partes.length ? `${NOMBRE_RECURSO[r][0].toUpperCase()}${NOMBRE_RECURSO[r].slice(1)} por turno: ${partes.join(' · ')}` : `${NOMBRE_RECURSO[r][0].toUpperCase()}${NOMBRE_RECURSO[r].slice(1)}: ahora no entra nada. Manda un obrero a recogerla.`, 4200);
        break;
      }
      case 'cerrar-modal': cerrarModal(); break;
      case 'elegir-culto': elegirCultoCarta(b.dataset.id); break;
      case 'elegir-bonif': elegirBonifCarta(b.dataset.id); break;
      case 'confirmar-bonif': confirmarBonif(); break;
      case 'ritual': if (sel?.clase === 'edificio') { sel = null; await ejecutar({ tipo: 'ritual' }); } break;
      case 'confirmar-culto': confirmarCulto(); break;
      case 'seguir-comun': seguirComunCuadro(); break;
      case 'guia-plegar': guiaRitualPlegada = !guiaRitualPlegada; guardarOpc('tactica-ciudad-guia-ritual-plegada', guiaRitualPlegada); pintarGuiaRitual(); break;
      case 'guia-ocultar': guiaRitualOculta = true; guardarOpc('tactica-ciudad-guia-ritual-oculta', true); pintarGuiaRitual(); pista('Guía del ritual oculta. Se vuelve a ver desde ☰.', 2600); break;
      case 'guia-mostrar': guiaRitualOculta = false; guiaRitualPlegada = false; guardarOpc('tactica-ciudad-guia-ritual-oculta', false); cerrarModal(); pintarGuiaRitual(); break;
      case 'guia-ir': await guiaIr(b.dataset.p); break;
      case 'guia-iniciar': await guiaIniciar(); break;
      case 'guia-cancelar': guiaConfirmaCancelar = true; pintarGuiaRitual(); break;
      case 'guia-cancelar-no': guiaConfirmaCancelar = false; pintarGuiaRitual(); break;
      case 'guia-cancelar-si': guiaConfirmaCancelar = false; if (estado.jugadores[J].ritual) await ejecutar({ tipo: 'cancelarritual' }); else pintarGuiaRitual(); break;
      case 'abrir-formas': cerrarModal(); abrirCultos({ desdeMenu: true }); break;
      case 'elegir-bendicion': elegirCarta(b.dataset.id); break;
      case 'confirmar-bendicion': confirmarBendicion(); break;
      case 'saltar-dios': terminarConfirmacionDios(); break;
      case 'ver-bendicion': pista(`${BENDICIONES[b.dataset.id].nombre}: ${BENDICIONES[b.dataset.id].texto}`, 4200); break;
      case 'ayuda-portada': abrirModal(`<i class="ci-sin-hud" hidden></i><h2>Cómo se juega</h2>${ayuda()}<div class="ci-modal__bot"><button type="button" class="ci-btn" data-acc="portada">Volver</button></div>`); break;
      case 'portada': mostrarPortada(); break;
      case 'actualizar': if (estado?.vivo && !estado.ganador) guardado.guardar(estado); location.reload(); break;
      case 'arbol': abrirModal(`${arbolHtml(estado, J)}<div class="ci-modal__bot"><button type="button" class="ci-btn ci-arbol__cerrar" data-acc="cerrar-modal">Cerrar</button></div>`); irAEdadActual(q('.ci-modal')); break;
      case 'ayuda': abrirModal(`<h2>Cómo se juega</h2>${ayuda()}<div class="ci-modal__bot"><button type="button" class="ci-btn" data-acc="cerrar-modal">Entendido</button></div>`); break;
      case 'continuar': empezar(estado, { pausada: true, continuada: true }); break;
      case 'nueva': partidaNueva(); break;
      case 'nueva-vivo': partidaNueva(undefined, true); break;
      case 'vel': if (estado?.vivo && !estado.ganador) fijarVel(b.dataset.v); break; // ⏸ ▸ ▶ ▶▶
      case 'alerta': { b.hidden = true; if (reloj.alertaEn) vista.centrarEn(reloj.alertaEn[0], reloj.alertaEn[1]); if (opcPausarAlerta && estado?.vivo) fijarVel('pausa'); break; }
      case 'opcion': { const k = b.dataset.k; if (k === 'menus') { opcPausarMenus = !opcPausarMenus; guardarOpc('tactica-ciudad-pausarmenus', opcPausarMenus); } else if (k === 'camara') { opcSaltoCamara = !opcSaltoCamara; guardarOpc('tactica-ciudad-saltocamara', opcSaltoCamara); } else if (k === 'alerta') { opcPausarAlerta = !opcPausarAlerta; guardarOpc('tactica-ciudad-pausaralerta', opcPausarAlerta); } abrirMenu(); break; }
      case 'rendirse-confirmar': abrirModal('<h2>¿Rendirte?</h2><p>Gana la ciudad rival y la partida se da por perdida.</p><div class="ci-modal__bot"><button type="button" class="ci-btn" data-acc="rendirse">Sí, rendirme</button><button type="button" class="ci-btn ci-btn--sec" data-acc="cerrar-modal">Seguir jugando</button></div>'); break;
      case 'rendirse': cerrarModal(); if (miTurno()) { sel = null; modo = null; await ejecutar({ tipo: 'rendirse' }); } break;
      case 'nueva-confirmar': abrirEleccion({ perdera: !!(estado && !estado.ganador), vivo: !!estado?.vivo, civ: estado ? civDe(estado, J) : 'mexica', desdePortada: !!q('.ci-modal [data-portada]') }); break;
      case 'elige-civ': elige.civ = b.dataset.k; pintarEleccion(); break;
      case 'elige-dificultad': elige.dificultad = b.dataset.k; pintarEleccion(); break;
      case 'elige-rival': elige.rival = b.dataset.k; pintarEleccion(); break;
            case 'elige-empezar': empezarElegida(); break;
      case 'salir':
        if (!b.closest('.ci-modal__bot')) { if (sel?.clase === 'edificio') await ejecutar({ tipo: 'salir', edificio: sel.id }); break; } // «Que salgan» de la Guarnición (mismo nombre de acción que el «Salir» del menú)
        // «Salir» del menú: guarda, pone la pausa y vuelve a la portada del juego (antes escondía la pantalla y la dejaba vacía)
        cerrarModal();
        if (estado?.vivo && !estado.ganador) { reloj.vel = 'pausa'; guardado.guardar(estado); guardadaPortada = estado; refrescar(); } else guardadaPortada = null;
        mostrarPortada(); alSalir(); break;
      case 'cerrar': sel = null; modo = null; construirAbierto = false; grupo = false; construirSinObrero = false; refrescar(); break;
      case 'rapido': vista.fijarVelocidad(5); b.textContent = 'Rápido'; break;
      case 'info': infoAbierta = !infoAbierta; refrescar(); break;
      case 'ir-edificio': { const e2 = edificioPorId(estado, b.dataset.id); if (e2) { sel = { clase: 'edificio', id: e2.id }; modo = null; refrescar(); vista.centrarEn(e2.fila, e2.columna); } break; }
      case 'construir-global': { // «Construir» de abajo: elige solo al obrero libre y deja elegir el edificio
        const p = pendientesDe(estado, J).aldeanosLibres[0] ?? unidadesDe(estado, J).find((x) => esAldeano(x) && !x.actuado && !x.movido && !x.obra);
        if (!p) { pista('No hay ningún obrero libre para construir.', 3000); break; }
        sel = { clase: 'unidad', id: p.id }; modo = null; construirAbierto = true; construirSinObrero = true; refrescar(); vista.elevar(p.fila, p.columna); break;
      }
      case 'amover': modo = modo?.tipo === 'amover' ? null : { tipo: 'amover' }; refrescar(); if (modo) pista('Toca la casilla a la que avanzar peleando.', 3000); break;
      case 'defender': if (u) { const orden = enGrupo(u, { tipo: 'defender', unidad: u.id }); sel = null; grupo = false; await ejecutar(orden); } break;
      case 'grupo': grupo = !grupo; refrescar(); break;
      case 'reunion': {
        const ed = sel?.clase === 'edificio' ? edificioPorId(estado, sel.id) : null;
        if (ed && ed.tipo !== 'principal') { modo = { tipo: 'reunion', edificio: ed.id }; refrescar(); pista('Toca una casilla: la tropa que salga de este edificio irá allí.', 3600); break; }
        modo = { tipo: 'reunion' }; refrescar(); pista('Toca una reserva (bosque, caza, cantera…) o una casilla: los obreros nuevos irán allí.', 3600); break;
      }
      case 'reunion-quitar': if (sel?.clase === 'edificio') await ejecutar({ tipo: 'reunion', edificio: sel.id, quitar: true }); break;
      case 'crear': if (sel?.clase === 'edificio') await ejecutar({ tipo: 'crear', edificio: sel.id, unidadTipo: b.dataset.u }); break;
      case 'construir': modo = { tipo: 'construir', edificio: b.dataset.t, inicio: null, fin: null }; construirAbierto = false; refrescar(); asegurarObjetivos(); pista(b.dataset.t === 'mina' ? 'Toca un yacimiento (casilla verde).' : b.dataset.t === 'empalizada' ? 'Toca dónde empieza el muro (casilla verde); luego, dónde acaba.' : 'Toca una casilla verde para construir.', 3600); break;
      case 'muro-ok': { // fase 15: encarga todos los tramos que se puedan pagar, en orden desde el inicio
        if (!esMuro() || !modo.inicio) break;
        const orden = { tipo: 'muro', unidad: construirSinObrero || !u ? null : u.id, desde: modo.inicio, hasta: modo.fin ?? modo.inicio };
        sel = null; modo = null; construirAbierto = false; construirSinObrero = false; await ejecutar(orden); break;
      }
      case 'muro-no': modo = null; construirSinObrero = false; refrescar(); pista('Muro cancelado.', 1800); break;
      case 'obrerodelpacto': if (u) { sel = null; await ejecutar({ tipo: 'obrerodelpacto', unidad: u.id }); } break;
      case 'ayudar': modo = { tipo: 'ayudar' }; refrescar(); pista('Toca la obra a la que quieres ayudar.', 3200); break;
      case 'ociosos': modo = { tipo: 'ociosos' }; refrescar(); pista('Toca el sitio al que mandar a todos los ociosos.', 3200); break;
      case 'quieto': if (u) { sel = null; await ejecutar({ tipo: 'esperar', unidad: u.id }); } break;
      case 'deshacer': if (u) await ejecutar({ tipo: 'deshacer', unidad: u.id }); break;
      case 'entrenar': if (sel?.clase === 'edificio') { modo = { tipo: 'entrenar', edificio: sel.id, unidadTipo: b.dataset.u }; refrescar(); asegurarObjetivos(); pista(`Toca el obrero${UNIDADES[b.dataset.u].reentrena ? ' o el soldado' : ''} que entrará (están marcados).`, 3600); } break;
      case 'reclutar': if (sel?.clase === 'edificio') await ejecutar({ tipo: 'reclutar', edificio: sel.id, unidad: b.dataset.u, cantidad: Number(b.dataset.n) || 1 }); break;
      case 'ascender': { // v 13-22
        const u = seleccionada(); if (!u) break;
        const mismos = miembrosVivos() ? sel.miembros.map((id) => unidadPorId(estado, id)).filter((x) => x && x.tipo === u.tipo) : [u];
        const lista = mismos.length > 1 ? tandaDeAscenso(mismos) : [u];
        let hechos = 0;
        for (const x of lista) { const as = ascensoDe(estado, x); if (!as?.edificio) { if (mismos.length === 1) pista(as?.motivo ?? 'No se puede ascender.', 3200); continue; } if (await ejecutar({ tipo: 'entrenar', unidad: x.id, edificio: as.edificio.id, unidadTipo: as.tipo })) hechos += 1; }
        if (hechos > 1) pista(`${hechos} soldados van a ascender.`, 2600);
        sel = null; refrescar(); break;
      }
      case 'reparar': if (sel?.clase === 'edificio') { // v 13-21: manda al obrero más cercano (mejor si está ocioso)
        const e = edificioPorId(estado, sel.id);
        const obr = e ? unidadesDe(estado, J).filter((x) => esAldeano(x) && !motivoNoReparar(estado, x, e)).sort((a, b) => (aldeanoLibre(estado, b) - aldeanoLibre(estado, a)) || (distancia(a, e) - distancia(b, e)))[0] : null;
        if (obr) await ejecutar({ tipo: 'reparar', unidad: obr.id, edificio: e.id }); else pista(e ? (motivoNoReparar(estado, unidadesDe(estado, J).find(esAldeano), e) ?? 'No hay obreros.') : 'Ese edificio ya no existe.', 3200);
      } break;
      case 'desmantelar': if (sel?.clase === 'edificio') {
        if (desmantelarPendiente !== sel.id) { desmantelarPendiente = sel.id; refrescar(); break; } // primer toque: pide confirmar
        desmantelarPendiente = null; await ejecutar({ tipo: 'desmantelar', edificio: sel.id }); sel = null; refrescar();
      } break;
      case 'cancelar': if (sel?.clase === 'edificio') await ejecutar({ tipo: 'cancelar', edificio: sel.id }); break;
      case 'cancelar-trabajo': if (sel?.clase === 'edificio' && await ejecutar({ tipo: 'cancelar', edificio: sel.id, indice: Number(b.dataset.i), unidadTipo: b.dataset.u })) pista('Cancelado: se devuelve lo pagado.', 2200); break; // v 13-34: la ✕ de cada trabajo de la cola
      case 'cancelar-todo': if (sel?.clase === 'edificio' && await ejecutar({ tipo: 'cancelar', edificio: sel.id, todo: true })) pista('Todo cancelado: se devuelve lo pagado.', 2200); break;
      case 'comerciar': if (sel?.clase === 'edificio') await ejecutar({ tipo: 'comerciar', edificio: sel.id, da: b.dataset.da, recibe: b.dataset.r }); break;
      case 'armas': try { await ejecutar({ tipo: 'armas' }); pista('Tus obreros van contra el enemigo. Vuelven solos a lo suyo al acabar.', 3200); } catch { /* ejecutar ya avisa */ } actualizarArmas(); break;
      case 'refugiar': if (sel?.clase === 'edificio') await ejecutar({ tipo: b.dataset.acc, edificio: sel.id }); break; // v 13-25
      case 'trabajo': await ejecutar({ tipo: 'trabajo' }); pista('Tus obreros vuelven al trabajo.', 2400); actualizarArmas(); break;
      case 'avanzar': if (sel?.clase === 'edificio') { sel = null; await ejecutar({ tipo: 'avanzar' }); } break;
      case 'sobre-muro': if (sel?.clase === 'edificio') { const m = edificioPorId(estado, sel.id); if (m) { const orden = { tipo: 'construir', unidad: null, edificio: b.dataset.t, fila: m.fila, columna: m.columna }; sel = null; await ejecutar(orden); } } break;
      case 'mejorar-muro': if (sel?.clase === 'edificio') await ejecutar({ tipo: 'mejorarMuro', edificio: sel.id, todo: b.dataset.todo === '1' }); break;
      case 'investigar': if (sel?.clase === 'edificio') { const orden = { tipo: 'investigar', edificio: sel.id, mejora: b.dataset.m }; await ejecutar(orden); } break;
      case 'ritmo': ritmo = ritmo === 'normal' ? 'rapido' : 'normal'; try { almacen?.setItem('tactica-ciudad-ritmo', ritmo); } catch { /* no se recordará */ } vista.fijarVelocidadBase(velBase()); abrirMenu(); break;
      default: break;
    }
  });

  window.addEventListener('pagehide', () => { if (estado && !estado.ganador && (estado.vivo || (estado.bandoActivo === J && !ocupado))) guardado.guardar(estado); });

  return {
    abrir,
    get estado() { return estado; },
    vista,
    cerrar() { if (estado?.vivo && !estado.ganador) { reloj.vel = 'pausa'; guardado.guardar(estado); } el.hidden = true; },
    get reloj() { return reloj; },
    // Llega una versión nueva ya instalada: en la portada se recarga sola; con partida en marcha se guarda y se avisa (botón de 44 px).
    versionNueva() {
      if (el.querySelector('.ci-modal [data-portada]')) { location.reload(); return 'recarga'; }
      if (estado?.vivo && !estado.ganador) guardado.guardar(estado);
      q('.ci-version-nueva').hidden = false; return 'aviso';
    },
    jugarPulso, // solo para las pruebas y las mediciones: juega un pulso ya, sin esperar al reloj
  };
}

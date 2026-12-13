// Suelo natural en 3D: el terreno continuo (una sola malla con colinas suaves y río hundido), el agua con orillas
// de espuma, los parches del suelo, la vegetación y las rocas del escenario, y las motas que flotan.
// Para quién: la escena 3D (escena.js). Módulo: vista. Lo decorativo sale de terreno.js (que lo deriva del mapa real).
//
// El vado (agua poco profunda) se pinta en el propio suelo: lecho de arena y piedras bajo una lámina clara con ondas.
// El puente es una tablazón de madera con barandilla (una malla pequeña) sobre un suelo pintado de agua.
//
// Pensado para que el móvil lo aguante: el suelo es UNA malla con un shader que mezcla las texturas según el terreno;
// toda la vegetación (árboles, matas, estandartes) es UNA malla con un atlas de imágenes y se mece desde el shader;
// los parches y las sombras bajo los árboles son otra malla; las rocas, otra; el agua, un plano. En total, unas
// seis llamadas de dibujo para todo el escenario (antes había un bloque y varios sprites por casilla).

import * as THREE from '../../vendor/three/three.module.js';
import { crearCampo, NIVEL_AGUA, ruido, azar, FORMA_ROCA_MAX, ALTO_PUENTE } from './terreno.js';
import { urlTablero, NATURALEZA, FACCIONES, MEZCLAS, cargarImagen } from './arte.js';
import { dibujarArbol } from './pixel.js';

// Tamaño en el mundo de un píxel del dibujo de cada tipo de elemento (casillas por píxel).
const ESCALA = { arbol: 0.025, arbusto: 0.02, hierba: 0.016, hierbaAlta: 0.02, juncos: 0.018, estandarte: 0.028, parche: 0.034, flores: 0.03 };

// ---------------------------------------------------------------
// Shaders: el suelo (mezcla de texturas por terreno) y el agua (transparente, con espuma en la orilla)
// ---------------------------------------------------------------
const GLSL_RUIDO = `
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
vec3 L(vec3 c){ return pow(c, vec3(2.2)); }
`;

const GLSL_SUELO = `
vec2 uvc = (vMundo.xz - uCampo.xy) / uCampo.zw;
vec4 m1 = texture2D(uMasc1, uvc);
vec4 m2 = texture2D(uMasc2, uvc);
float n1 = vn(vMundo.xz * 0.8), n2 = vn(vMundo.xz * 3.3), n3 = vn(vMundo.xz * 0.25 + 7.0);
vec3 pasto = texture2D(uHierba, vMundo.xz * 0.5).rgb;
pasto *= mix(vec3(0.78, 0.88, 0.66), vec3(1.12, 1.08, 0.92), n1);
pasto = mix(pasto, pasto * vec3(1.28, 1.12, 0.66), smoothstep(0.55, 0.8, n3) * 0.5);
vec3 col = pasto;
float wf = smoothstep(0.32, 0.68, m1.g + (n2 - 0.5) * 0.3);
col = mix(col, pasto * vec3(0.5, 0.68, 0.52), wf);
float wc = smoothstep(0.3, 0.7, m1.b);
col = mix(col, pasto * vec3(1.32, 1.2, 0.8), wc);
vec3 nrm = normalize(vN);
float ladera = smoothstep(0.05, 0.3, 1.0 - nrm.y);
vec3 tierraC = L(vec3(0.56, 0.4, 0.26)) * (0.8 + 0.4 * n2);
col = mix(col, L(vec3(0.74, 0.58, 0.36)) * (0.85 + 0.3 * n2), ladera * 0.6);
// Colina: cima clara y llana, ladera con borde (tierra y piedra), lado de la sombra oscuro, lado del sol claro y una sombra de contacto en la base.
float cima = smoothstep(0.18, 0.82, m1.b);
float flanco = cima * (1.0 - cima) * 4.0;
vec3 piedraC = texture2D(uRoca, vMundo.xz * 0.9).rgb * vec3(0.95, 0.86, 0.74);
col = mix(col, mix(tierraC * 1.25, piedraC, 0.45 + 0.4 * n2), flanco * 0.5);
float haciaSol = dot(nrm, normalize(vec3(-0.4, 0.8, 0.5)));
col *= 1.0 + flanco * (smoothstep(0.55, 0.98, haciaSol) * 0.28 - (1.0 - smoothstep(0.35, 0.85, haciaSol)) * 0.36);
col *= 1.0 - 0.24 * smoothstep(0.03, 0.2, m1.b) * (1.0 - smoothstep(0.2, 0.46, m1.b));
col += vec3(0.07, 0.06, 0.02) * smoothstep(0.72, 0.9, m1.b) * (1.0 - smoothstep(0.9, 1.0, m1.b));
// Vado (máscara 2, canal azul): lecho de arena claro con una lámina de agua clara que se mueve y destellos; en su borde, espuma suave.
// Puente (máscara 2, canal alfa): debajo de la tablazón, agua más oscura y honda.
float wv = smoothstep(0.3, 0.7, m2.b);
vec3 ond = texture2D(uAgua, vMundo.xz * 0.5 + vec2(uT * 0.03, uT * 0.02)).rgb;
vec3 lecho = L(vec3(0.8, 0.7, 0.48)) * (0.8 + 0.4 * n2);
vec3 lamina = mix(L(vec3(0.24, 0.74, 0.78)), ond * 1.6, 0.3);
col = mix(col, mix(lecho, lamina, 0.74), wv);
col += vec3(0.5) * step(0.93, vn(vMundo.xz * 9.0 + uT * 0.5)) * wv;
col = mix(col, vec3(0.93, 0.97, 1.0), smoothstep(0.22, 0.4, m2.b) * (1.0 - smoothstep(0.45, 0.7, m2.b)) * 0.14);
float wp = smoothstep(0.3, 0.7, m2.a);
col = mix(col, mix(L(vec3(0.08, 0.36, 0.5)), ond * 1.4, 0.3), wp);
float wr = smoothstep(0.3, 0.7, m1.a);
col = mix(col, texture2D(uRoca, vMundo.xz * 0.6).rgb * vec3(0.8, 0.78, 0.76), wr);
float wa = m1.r;
float orilla = smoothstep(0.06, 0.22, wa) * (1.0 - smoothstep(0.3, 0.55, wa));
col = mix(col, L(vec3(0.8, 0.7, 0.47)) * (0.85 + 0.3 * n2), orilla * 0.85);
col = mix(col, mix(L(vec3(0.5, 0.55, 0.42)), L(vec3(0.14, 0.34, 0.4)), smoothstep(0.4, 0.9, wa)), smoothstep(0.42, 0.58, wa));
float ws = smoothstep(0.32, 0.62, m2.r + (n2 - 0.5) * 0.35);
col = mix(col, L(vec3(0.66, 0.47, 0.29)) * (0.85 + 0.3 * n2), ws * 0.95);
col = mix(col, tierraC * 0.75, smoothstep(0.12, 0.55, m2.g));
col = mix(col, L(vec3(0.07, 0.06, 0.16)), smoothstep(0.1, -1.4, vAlt));
diffuseColor.rgb = col;
`;

const VERT_AGUA = `
varying vec3 vMundo;
void main(){ vMundo = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vMundo, 1.0); }
`;
const FRAG_AGUA = `
uniform sampler2D uMasc1; uniform sampler2D uAgua; uniform vec4 uCampo; uniform float uT;
varying vec3 vMundo;
${GLSL_RUIDO}
void main(){
  vec2 uvc = (vMundo.xz - uCampo.xy) / uCampo.zw;
  float w = texture2D(uMasc1, uvc).r;
  float s = w * w * (3.0 - 2.0 * w);
  float prof = 0.45 * s - 0.1;
  if (prof <= 0.0) discard;
  float a = smoothstep(0.0, 0.05, prof);
  vec2 p = vMundo.xz;
  vec3 t1 = texture2D(uAgua, p * 0.33 + vec2(uT * 0.02, uT * 0.012)).rgb;
  vec3 t2 = texture2D(uAgua, p * 0.47 + vec2(-uT * 0.015, uT * 0.02) + 0.37).rgb;
  vec3 hondo = mix(L(vec3(0.3, 0.78, 0.78)), L(vec3(0.07, 0.4, 0.58)), smoothstep(0.0, 0.3, prof));
  vec3 col = mix(hondo, t1 * t2 * 1.7, 0.38);
  float espuma = (1.0 - smoothstep(0.02, 0.08, prof)) * (0.65 + 0.35 * sin(uT * 1.6 + vn(p * 4.0) * 6.28));
  col = mix(col, vec3(0.95, 0.98, 1.0), espuma * 0.9);
  col += step(0.94, vn(p * 9.0 + uT * 0.6)) * 0.35;
  gl_FragColor = vec4(col, a * 0.94);
  gl_FragColor = linearToOutputTexel(gl_FragColor);
}
`;

// ---------------------------------------------------------------
// Crea todo el suelo de un mapa. `conArte(url, modo, fn)` y `textura(lienzo, opciones)` son de la escena (cachés y limpieza).
// ---------------------------------------------------------------
export function crearSuelo({ mapa, conArte, respaldo, reducirMovimiento = false }) {
  const campo = crearCampo(mapa);
  const grupo = new THREE.Group();
  const liberables = [];          // geometrías, materiales y texturas propias que se sueltan al destruir
  const propio = (x) => { liberables.push(x); return x; };
  let vivo = true;

  // ---- Texturas de máscara del campo (qué terreno hay en cada punto) ----
  const { w, h } = campo;
  const dato1 = new Uint8Array(w * h * 4), dato2 = new Uint8Array(w * h * 4);
  const byte = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255);
  for (let i = 0; i < w * h; i++) {
    dato1[i * 4] = byte(campo.agua[i]); dato1[i * 4 + 1] = byte(campo.bosque[i]); dato1[i * 4 + 2] = byte(campo.colina[i]); dato1[i * 4 + 3] = byte(campo.roca[i]);
    // Máscara 2: senda, borde de la isla, vado y puente (el canal alfa guarda el puente; no se lee como transparencia).
    dato2[i * 4] = byte(campo.senda[i]); dato2[i * 4 + 1] = byte(campo.borde[i]); dato2[i * 4 + 2] = byte(campo.vado[i]); dato2[i * 4 + 3] = byte(campo.puente[i]);
  }
  const texMascara = (datos) => {
    const t = propio(new THREE.DataTexture(datos, w, h, THREE.RGBAFormat));
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.needsUpdate = true;
    return t;
  };
  const masc1 = texMascara(dato1), masc2 = texMascara(dato2);
  const uCampo = new THREE.Vector4(campo.x0, campo.z0, campo.ancho, campo.alto);

  // ---- Malla del suelo: una cuadrícula fina con la altura del campo ----
  const segX = Math.round(campo.ancho * 6), segZ = Math.round(campo.alto * 6);
  const geoSuelo = propio(new THREE.PlaneGeometry(campo.ancho, campo.alto, segX, segZ).rotateX(-Math.PI / 2));
  {
    const pos = geoSuelo.attributes.position;
    const cx = campo.x0 + campo.ancho / 2, cz = campo.z0 + campo.alto / 2;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + cx, z = pos.getZ(i) + cz;
      pos.setXYZ(i, x, campo.alturaEn(x, z), z);
    }
    geoSuelo.computeVertexNormals();
  }
  const uniSuelo = { uMasc1: { value: masc1 }, uMasc2: { value: masc2 }, uCampo: { value: uCampo }, uHierba: { value: respaldo.hierba }, uRoca: { value: respaldo.roca }, uAgua: { value: respaldo.agua }, uT: { value: 0 } };
  const matSuelo = propio(new THREE.MeshLambertMaterial({ color: 0xffffff }));
  matSuelo.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniSuelo);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMundo; varying float vAlt; varying vec3 vN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = position; vAlt = position.y; vN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform sampler2D uMasc1; uniform sampler2D uMasc2; uniform vec4 uCampo; uniform sampler2D uHierba; uniform sampler2D uRoca; uniform sampler2D uAgua; uniform float uT;\nvarying vec3 vMundo; varying float vAlt; varying vec3 vN;\n${GLSL_RUIDO}`)
      .replace('#include <map_fragment>', GLSL_SUELO);
  };
  matSuelo.customProgramCacheKey = () => 'suelo-natural';
  const suelo = new THREE.Mesh(geoSuelo, matSuelo);
  suelo.receiveShadow = true;
  suelo.castShadow = false; // el terreno no se da sombra a sí mismo (oscurecía la cima de las colinas)
  grupo.add(suelo);
  // Las texturas de verdad sustituyen a las de código en cuanto llegan.
  conArte(urlTablero('hierba'), 'suelo', (t) => { uniSuelo.uHierba.value = t; });
  conArte(urlTablero('roca'), 'suelo', (t) => { uniSuelo.uRoca.value = t; });

  // ---- Agua: un plano a la altura del agua que solo se ve donde el lecho queda por debajo ----
  const uniAgua = { uMasc1: { value: masc1 }, uCampo: { value: uCampo }, uAgua: { value: respaldo.agua }, uT: { value: 0 } };
  const matAgua = propio(new THREE.ShaderMaterial({ uniforms: uniAgua, vertexShader: VERT_AGUA, fragmentShader: FRAG_AGUA, transparent: true, depthWrite: false }));
  const agua = new THREE.Mesh(propio(new THREE.PlaneGeometry(campo.ancho, campo.alto).rotateX(-Math.PI / 2)), matAgua);
  agua.position.set(campo.x0 + campo.ancho / 2, NIVEL_AGUA, campo.z0 + campo.alto / 2);
  agua.renderOrder = 1;
  grupo.add(agua);
  conArte(urlTablero('agua'), 'suelo', (t) => { uniAgua.uAgua.value = t; uniSuelo.uAgua.value = t; });

  // ---- Puentes: tablones, vigas, postes y barandilla de madera, todo en UNA malla ----
  const geoPuentes = propio(construirGeometriaPuentes(campo));
  const matPuentes = propio(new THREE.MeshLambertMaterial({ vertexColors: true }));
  const malPuentes = new THREE.Mesh(geoPuentes, matPuentes);
  malPuentes.castShadow = true; malPuentes.receiveShadow = true;
  grupo.add(malPuentes);

  // ---- Rocas: piedras irregulares (esferas facetadas y deformadas) con la textura de roca ----
  const rocas = [...campo.decoracion.rocas, ...campo.decoracion.piedras, ...campo.decoracion.guijas, ...campo.decoracion.entorno.rocas];
  const base = new THREE.IcosahedronGeometry(1, 1); // ya viene sin índices: cada cara con sus vértices (facetas)
  const nCaras = base.attributes.position.count;
  const posR = new Float32Array(rocas.length * nCaras * 3), uvR = new Float32Array(rocas.length * nCaras * 2), colR = new Float32Array(rocas.length * nCaras * 3);
  rocas.forEach((r, k) => {
    const rnd = azar(r.semilla);
    const o1 = rnd() * 100, o2 = rnd() * 100;
    const p = new THREE.Vector3();
    const suelo0 = campo.alturaEn(r.x, r.z) - 0.07;
    const deformar = (v) => {
      const d = Math.min(FORMA_ROCA_MAX, 1 + 0.34 * (ruido(v.x * 1.3 + o1, v.z * 1.3 + v.y * 0.9 + o2, 4) - 0.5) * 2 + 0.12 * (ruido(v.x * 3.1 + o2, v.y * 3.1 + v.z * 3.1, 5) - 0.5)); // tope: la roca no se sale de su casilla
      return [v.x * r.radio * d, Math.max(-0.1, v.y) * r.altura * d, v.z * r.radio * d * (0.85 + 0.3 * ruido(o1, o2, 6))];
    };
    for (let i = 0; i < nCaras; i += 3) {
      const tri = [];
      for (let j = 0; j < 3; j++) { p.fromBufferAttribute(base.attributes.position, i + j); tri.push(deformar(p)); }
      // Normal plana de la cara (facetas), para el color: arriba más claro y con un toque de musgo.
      const ux = tri[1][0] - tri[0][0], uy = tri[1][1] - tri[0][1], uz = tri[1][2] - tri[0][2];
      const vx = tri[2][0] - tri[0][0], vy = tri[2][1] - tri[0][1], vz = tri[2][2] - tri[0][2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const ln = Math.hypot(nx, ny, nz) || 1; ny /= ln;
      const claro = (0.78 + 0.3 * ny + (rnd() - 0.5) * 0.12) * (r.brillo ?? 1), musgo = ny > 0.6 ? 0.12 : 0;
      for (let j = 0; j < 3; j++) {
        const q = (k * nCaras + i + j);
        posR[q * 3] = tri[j][0] + r.x; posR[q * 3 + 1] = tri[j][1] + suelo0; posR[q * 3 + 2] = tri[j][2] + r.z;
        uvR[q * 2] = (tri[j][0] + tri[j][2] * 0.4) * 0.9; uvR[q * 2 + 1] = (tri[j][1] + tri[j][2] * 0.5) * 0.9;
        colR[q * 3] = claro * (1 - musgo); colR[q * 3 + 1] = claro; colR[q * 3 + 2] = claro * (1 - musgo * 1.6);
      }
    }
  });
  base.dispose();
  const geoRocas = propio(new THREE.BufferGeometry());
  geoRocas.setAttribute('position', new THREE.BufferAttribute(posR, 3));
  geoRocas.setAttribute('uv', new THREE.BufferAttribute(uvR, 2));
  geoRocas.setAttribute('color', new THREE.BufferAttribute(colR, 3));
  geoRocas.computeVertexNormals();
  const matRocas = propio(new THREE.MeshLambertMaterial({ map: respaldo.roca, vertexColors: true }));
  const malRocas = new THREE.Mesh(geoRocas, matRocas);
  malRocas.castShadow = true; malRocas.receiveShadow = true;
  grupo.add(malRocas);
  conArte(urlTablero('roca'), 'suelo', (t) => { matRocas.map = t; matRocas.needsUpdate = true; });

  // ---- Motas que flotan (polen y luciérnagas) ----
  const motas = campo.decoracion.motas;
  const geoMotas = propio(new THREE.BufferGeometry());
  const posM = new Float32Array(motas.length * 3);
  geoMotas.setAttribute('position', new THREE.BufferAttribute(posM, 3));
  const matMotas = propio(new THREE.PointsMaterial({ size: 0.075, color: 0xfff0b0, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, map: respaldo.punto }));
  const puntos = new THREE.Points(geoMotas, matMotas);
  puntos.frustumCulled = false;
  puntos.renderOrder = 6;
  puntos.visible = !reducirMovimiento;
  grupo.add(puntos);

  // ---- Vegetación y parches: se construyen cuando llegan las imágenes (atlas único) ----
  let malVeg = null, malParches = null, uniViento = { value: 0 }, uniTiempo = { value: 0 };
  let atlasTex = null, imagenes = null, orientacion = null, faltan = true;

  const NOMBRES = [...NATURALEZA.arboles, NATURALEZA.arbusto, NATURALEZA.helecho, NATURALEZA.juncos, NATURALEZA.flores, ...Object.values(FACCIONES), ...Object.values(MEZCLAS)];
  async function cargarImagenes() {
    const lista = await Promise.all(NOMBRES.map(async (n) => [n, await cargarImagen(urlTablero(n))]));
    if (!vivo) return;
    imagenes = new Map(lista);
    faltan = lista.some(([, i]) => !i);
    // Si faltan los árboles, se usan los dibujos de código (así el bosque nunca desaparece).
    NATURALEZA.arboles.forEach((n, i) => { if (!imagenes.get(n)) { const c = dibujarArbol(i % 2); c.escalaPx = 2; imagenes.set(n, c); } });
    construirAtlasYMallas();
  }

  // Atlas: todas las imágenes en un lienzo, en estantes, con una sombra suave generada en código.
  function construirAtlasYMallas() {
    if (!vivo || !orientacion) return;
    const items = [...imagenes].filter(([, i]) => i).map(([n, i]) => ({ n, i, w: i.naturalWidth || i.width, h: i.naturalHeight || i.height }));
    const sombra = document.createElement('canvas'); sombra.width = sombra.height = 48;
    { const g = sombra.getContext('2d'); const gr = g.createRadialGradient(24, 24, 0, 24, 24, 23); gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 48, 48); }
    items.push({ n: 'sombra', i: sombra, w: 48, h: 48 });
    items.sort((a, b) => b.h - a.h);
    const LADO = 256, mapa = new Map();
    const lienzo = document.createElement('canvas'); lienzo.width = lienzo.height = LADO;
    const ctx = lienzo.getContext('2d');
    let x = 1, y = 1, fila = 0;
    for (const it of items) {
      if (x + it.w + 1 > LADO) { x = 1; y += fila + 2; fila = 0; }
      ctx.drawImage(it.i, x, y);
      mapa.set(it.n, { x, y, w: it.w, h: it.h, px: it.i.escalaPx ?? 1 });
      x += it.w + 2; fila = Math.max(fila, it.h);
    }
    if (atlasTex) atlasTex.dispose();
    atlasTex = new THREE.CanvasTexture(lienzo);
    atlasTex.magFilter = atlasTex.minFilter = THREE.NearestFilter;
    atlasTex.generateMipmaps = false;
    atlasTex.colorSpace = THREE.SRGBColorSpace;
    const uv = (e) => ({ u0: e.x / LADO, u1: (e.x + e.w) / LADO, v0: 1 - (e.y + e.h) / LADO, v1: 1 - e.y / LADO });
    if (malVeg) { grupo.remove(malVeg); malVeg.geometry.dispose(); malVeg.material.dispose(); }
    if (malParches) { grupo.remove(malParches); malParches.geometry.dispose(); malParches.material.dispose(); }
    construirParches(mapa, uv);
    construirVegetacion(mapa, uv);
  }

  // Parches planos pegados al suelo (tierra, hojas del bosque, guijarros, nenúfares, flores) y sombras bajo los árboles.
  function construirParches(atlas, uv) {
    const d = campo.decoracion;
    const quads = [];
    const poner = (nombre, x, z, escala, giro = 0, extra = {}) => {
      const e = atlas.get(nombre); if (!e) return;
      quads.push({ e, x, z, ancho: e.w * escala * e.px, alto: e.h * escala * e.px, giro, y: extra.y });
    };
    for (const p of d.parches) {
      const nombre = { bosque: MEZCLAS.bosque, tierra: MEZCLAS.tierra, arena: MEZCLAS.arena, guijarros: MEZCLAS.guijarros, nenufares: MEZCLAS.nenufares }[p.tipo];
      poner(nombre, p.x, p.z, ESCALA.parche * p.escala, p.giro, p.tipo === 'nenufares' ? { y: NIVEL_AGUA + 0.015 } : {});
    }
    for (const f of d.flores) poner(MEZCLAS.flores, f.x, f.z, ESCALA.flores * f.escala);
    // Sombras suaves bajo árboles y arbustos (el sol viene de la izquierda y de frente: la sombra cae a la derecha y atrás).
    const sombras = [...d.arboles.map((a) => [a, 1.0, 0.7]), ...d.entorno.arboles.map((a) => [a, 1.0, 0.7]), ...d.arbustos.map((a) => [a, 0.6, 0.4]), ...d.entorno.arbustos.map((a) => [a, 0.6, 0.4])];
    const e = atlas.get('sombra');
    if (e) for (const [a, ancho, alto] of sombras) quads.push({ e, x: a.x + 0.14, z: a.z - 0.06, ancho: ancho * (a.escala ?? 1), alto: alto * (a.escala ?? 1), giro: 0 });
    const N = 3; // subdivisiones por lado (para que sigan la pendiente)
    const verts = (N + 1) * (N + 1);
    const pos = new Float32Array(quads.length * verts * 3), uvs = new Float32Array(quads.length * verts * 2), nor = new Float32Array(quads.length * verts * 3);
    const idx = new Uint32Array(quads.length * N * N * 6);
    quads.forEach((q, k) => {
      const t = uv(q.e), cs = Math.cos(q.giro), sn = Math.sin(q.giro);
      for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
        const lx = (i / N - 0.5) * q.ancho, lz = (j / N - 0.5) * q.alto;
        const px = q.x + lx * cs - lz * sn, pz = q.z + lx * sn + lz * cs;
        const v = k * verts + j * (N + 1) + i;
        pos[v * 3] = px; pos[v * 3 + 1] = (q.y ?? campo.alturaEn(px, pz) + 0.02); pos[v * 3 + 2] = pz;
        nor[v * 3 + 1] = 1;
        uvs[v * 2] = t.u0 + (t.u1 - t.u0) * (i / N); uvs[v * 2 + 1] = t.v1 - (t.v1 - t.v0) * (j / N);
      }
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const a = k * verts + j * (N + 1) + i, b = a + 1, c = a + N + 1, dd = c + 1, o = (k * N * N + j * N + i) * 6;
        idx.set([a, c, b, b, c, dd], o);
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    const mat = new THREE.MeshLambertMaterial({ map: atlasTex, transparent: true, alphaTest: 0.04, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    malParches = new THREE.Mesh(geo, mat);
    malParches.renderOrder = 1; malParches.receiveShadow = true; malParches.frustumCulled = false;
    grupo.add(malParches);
  }

  // Vegetación de cara a la cámara: una sola malla, con balanceo suave desde el shader.
  function construirVegetacion(atlas, uv) {
    const d = campo.decoracion;
    const items = [];
    const poner = (nombre, x, z, escala, volteo = false, rigidez = 1, y0 = 0) => {
      const e = atlas.get(nombre); if (!e) return;
      items.push({ e, x, z, w: e.w * escala * e.px * (volteo ? -1 : 1), h: e.h * escala * e.px, rigidez, y0, tono: 0.88 + 0.16 * ruido(x * 3, z * 3, 9) });
    };
    const arbol = (a, k) => poner(NATURALEZA.arboles[a.variante % 3], a.x, a.z, ESCALA.arbol * a.escala, a.volteo, 1);
    d.arboles.forEach(arbol); d.entorno.arboles.forEach(arbol);
    const arbusto = (a) => poner(a.variante ? NATURALEZA.helecho : NATURALEZA.arbusto, a.x, a.z, ESCALA.arbusto * a.escala, false, 0.7);
    d.arbustos.forEach(arbusto); d.entorno.arbustos.forEach(arbusto);
    const mata = (a) => {
      if (a.tipo === 'juncos') poner(NATURALEZA.juncos, a.x, a.z, ESCALA.juncos * a.escala, false, 1.2, 0);
      else poner(MEZCLAS.hierbaAlta, a.x, a.z, (a.tipo === 'hierbaAlta' ? ESCALA.hierbaAlta : ESCALA.hierba) * a.escala, false, 1.6);
    };
    d.hierbas.forEach(mata); d.entorno.hierbas.forEach(mata);
    // Estandartes de cada facción en su lado, fuera de las casillas jugables.
    const lado = 3.1, borde = 5.9;
    poner(FACCIONES.mexica, -lado, -borde, ESCALA.estandarte, false, 0.5);
    poner(FACCIONES.serpiente, lado, -borde, ESCALA.estandarte, false, 0.2);
    poner(FACCIONES.romano, lado, borde, ESCALA.estandarte, false, 0.5);
    poner(FACCIONES.columna, -lado, borde, ESCALA.estandarte, false, 0.2);
    // Más piezas de facción alrededor para marcar el territorio (más pequeñas).
    poner(FACCIONES.mexica, 3.2, -6.9, ESCALA.estandarte * 0.8, true, 0.5);
    poner(FACCIONES.romano, -3.3, 6.9, ESCALA.estandarte * 0.8, true, 0.5);

    const { right, up } = orientacion;
    const n = items.length;
    const pos = new Float32Array(n * 12), uvs = new Float32Array(n * 8), col = new Float32Array(n * 12), bal = new Float32Array(n * 4), fase = new Float32Array(n * 4);
    const idx = new Uint32Array(n * 6);
    items.forEach((it, k) => {
      const t = uv(it.e);
      const y = campo.alturaEn(it.x, it.z) + it.y0;
      const hw = Math.abs(it.w) / 2;
      const flip = it.w < 0;
      const esq = [[-1, 0, flip ? t.u1 : t.u0, t.v0], [1, 0, flip ? t.u0 : t.u1, t.v0], [1, 1, flip ? t.u0 : t.u1, t.v1], [-1, 1, flip ? t.u1 : t.u0, t.v1]];
      esq.forEach(([sx, sy, u, v], j) => {
        const q = k * 4 + j;
        pos[q * 3] = it.x + right.x * hw * sx + up.x * it.h * sy;
        pos[q * 3 + 1] = y + right.y * hw * sx + up.y * it.h * sy;
        pos[q * 3 + 2] = it.z + right.z * hw * sx + up.z * it.h * sy;
        uvs[q * 2] = u; uvs[q * 2 + 1] = v;
        col[q * 3] = col[q * 3 + 1] = col[q * 3 + 2] = it.tono;
        bal[q] = sy * it.rigidez; fase[q] = (it.x * 1.7 + it.z * 2.3) % 6.28;
      });
      idx.set([k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3], k * 6);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aBal', new THREE.BufferAttribute(bal, 1));
    geo.setAttribute('aFase', new THREE.BufferAttribute(fase, 1));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    const mat = new THREE.MeshBasicMaterial({ map: atlasTex, vertexColors: true, alphaTest: 0.5 });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uT = uniTiempo; sh.uniforms.uViento = uniViento;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aBal; attribute float aFase; uniform float uT; uniform float uViento;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.x += sin(uT * 1.3 + aFase) * 0.03 * aBal * uViento;\ntransformed.z += cos(uT * 1.1 + aFase * 1.3) * 0.012 * aBal * uViento;');
    };
    mat.customProgramCacheKey = () => 'vegetacion-mecida';
    malVeg = new THREE.Mesh(geo, mat);
    malVeg.frustumCulled = false;
    grupo.add(malVeg);
  }

  // ---- Interfaz del suelo ----
  cargarImagenes();
  return {
    grupo, campo,
    // Dirección de la cámara (derecha y arriba en el mundo): hay que rehacer la vegetación cuando cambia (al girar el tablero).
    orientar(camera) {
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      const igual = orientacion && orientacion.right.distanceTo(right) < 1e-3 && orientacion.up.distanceTo(up) < 1e-3;
      orientacion = { right, up };
      if (!igual && imagenes) construirAtlasYMallas();
    },
    // Reintenta las imágenes que no llegaron.
    reintentar() { if (faltan && vivo) cargarImagenes(); },
    actualizar(reloj) {
      uniAgua.uT.value = reducirMovimiento ? 0 : reloj;
      uniSuelo.uT.value = reducirMovimiento ? 0 : reloj;
      uniTiempo.value = reloj;
      uniViento.value = reducirMovimiento ? 0 : 1;
      if (!reducirMovimiento) {
        const p = geoMotas.attributes.position;
        motas.forEach((m, i) => p.setXYZ(i, m.x + Math.sin(reloj * 0.3 + m.fase) * 0.5, m.y + Math.sin(reloj * 0.7 + m.fase * 2) * 0.15 + ((reloj * 0.05 + m.fase) % 1) * 0.3, m.z + Math.cos(reloj * 0.25 + m.fase) * 0.4));
        p.needsUpdate = true;
      }
    },
    info() { return { vegetacion: malVeg ? malVeg.geometry.index.count / 6 : 0, parches: malParches ? malParches.geometry.index.count / 6 : 0, rocas: rocas.length, puentes: campo.decoracion.puentes.length }; },
    destruir() {
      vivo = false;
      for (const o of liberables) o.dispose();
      if (atlasTex) atlasTex.dispose();
      for (const m of [malVeg, malParches]) if (m) { m.geometry.dispose(); m.material.dispose(); }
    },
  };
}

// ---------------------------------------------------------------
// Geometría de los puentes (sin dibujar nada: solo números). Cada puente cruza su casilla de lado a lado por su eje,
// siempre dentro de ella: tablazón de 0,62 de ancho, barandilla baja (para no tapar a la figura) y vigas por debajo.
// Devuelve una geometría única con colores por vértice (madera con variación de tono).
// ---------------------------------------------------------------
const aLineal = (c) => c.map((v) => v ** 2.2);
export function construirGeometriaPuentes(campo) {
  const posiciones = [], normales = [], colores = [];
  const rnd = azar(campo.semilla + 301);
  for (const pu of campo.decoracion.puentes) {
    const y0 = campo.alturaEn(pu.x, pu.z);
    const g = pu.eje === 'v';
    // Pone una caja dada en coordenadas del puente (a lo largo = «l», de lado = «a») como en el mundo.
    const poner = (l, a, y, largo, alto, ancho, color) => {
      const cx = pu.x + (g ? a : l), cz = pu.z + (g ? l : a);
      const sx = g ? ancho : largo, sz = g ? largo : ancho;
      const geo = new THREE.BoxGeometry(sx, alto, sz).toNonIndexed();
      const P = geo.attributes.position, N = geo.attributes.normal;
      for (let i = 0; i < P.count; i++) {
        posiciones.push(P.getX(i) + cx, P.getY(i) + y0 + y, P.getZ(i) + cz);
        normales.push(N.getX(i), N.getY(i), N.getZ(i));
        colores.push(...color);
      }
      geo.dispose();
    };
    const madera = (claro) => aLineal([0.5 * claro, 0.34 * claro, 0.19 * claro]);
    // Tablones (diez, cada uno con su tono y un pelín de desnivel) y dos vigas largas por debajo.
    for (let k = 0; k < 10; k++) poner(-0.45 + k * 0.1, 0, ALTO_PUENTE - 0.024 + (rnd() - 0.5) * 0.008, 0.088, 0.048, 0.62, madera(0.85 + rnd() * 0.3));
    for (const lado of [-1, 1]) poner(0, lado * 0.23, ALTO_PUENTE - 0.075, 1.0, 0.05, 0.06, madera(0.6));
    // Barandilla: tres postes y un pasamanos por lado.
    for (const lado of [-1, 1]) {
      for (const l of [-0.44, 0, 0.44]) poner(l, lado * 0.3, ALTO_PUENTE + 0.07, 0.05, 0.19, 0.05, madera(0.7));
      poner(0, lado * 0.3, ALTO_PUENTE + 0.145, 0.98, 0.035, 0.04, madera(0.95));
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(posiciones), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(normales), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colores), 3));
  return geo;
}

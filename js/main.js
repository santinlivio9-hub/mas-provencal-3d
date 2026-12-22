// Mas provençal 3D — moteur principal
import * as THREE from 'three';
import { CAMS } from './bunker.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { MODELS } from './models.js';
import { buildTextures, MAT, T, setFloor } from './tex.js';
import { buildHouse, ROOMS, ROOM, SEGS, INTER, ANIM, STAIRS, stairZ, floorExists, roomAt, LVZ, inRect, OPENINGS, isExterior, under, FIXED, LIGHTS } from './house.js';
import { LM, prepareLightmaps, loadLightmaps, setLightmapTime, PROBE, probeFor } from './lightmap.js';
import { createGrass } from './veg.js';
import { initKTX, KTX } from './ktx.js';
import { buildSite, SITE } from './site.js';
import { buildFurniture, ITEMS, FX, LIB, item } from './furn.js';
import { put, D2R, PERF4, cullVegTiles, mergeStatic, compact } from './geo.js';
import { createTour } from './tour.js';
import { createSons } from './sons.js';
import { LOOK, hook, hookTree, CLAY_BG } from './look.js';
import { createVitrine } from './vitrine.js';
import { setupSheets, closeSheets, setupHaptics, createLoader, hideLoading, ICONS } from './ui.js';

const $ = id => document.getElementById(id);
const isTouch = matchMedia('(pointer:coarse)').matches;
const LVN = { '-1': 'Sous-sol', 0: 'Rez-de-chaussée', 1: 'Étage' };
const KEY = 'mas-provencal-v1';
const URLP = new URLSearchParams(location.search);
const BAKE_EXPORT = URLP.get('bake') === 'export';
if (URLP.get('cinema') === '1') document.body.classList.add('cinema');
// grain photo : texture de bruit générée (96 px) passée au CSS
{
  const c = document.createElement('canvas'); c.width = c.height = 96;
  const x = c.getContext('2d'), d = x.createImageData(96, 96);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  x.putImageData(d, 0, 0); document.documentElement.style.setProperty('--grain', `url(${c.toDataURL()})`);
}

// ---------- rendu ----------
// tone mapping : AgX par défaut (passe 3 : rendu « photo », hautes lumières qui blanchissent sans virer au jaune),
// étalonné (saturation, contraste en puissance, exposition) ; ?tm=aces pour l'ancien rendu
const TM = URLP.get('tm') === 'aces' ? 'aces' : 'agx';
const [AGX_SAT, AGX_POW, AGX_EXPO, AGX_S = 0] = (URLP.get('agx') || '1.35,1.45,1.35,0.8').split(',').map(Number);
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('// v = agxLook(v, look);',
  `float agxL = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ); color = agxL + ${AGX_SAT.toFixed(3)} * ( color - agxL ); color = pow( max( color, 0.0 ), vec3( ${AGX_POW.toFixed(3)} ) ); { vec3 agxC = clamp( color, 0.0, 1.0 ); color = mix( agxC, agxC * agxC * ( 3.0 - 2.0 * agxC ), ${AGX_S.toFixed(3)} ); }`);
// exposition AgX : x1,4 le jour, x1,05 la nuit (sinon la nuit paraît plate et trop claire)
const tmExpo = night => TM === 'agx' ? AGX_EXPO + (1.05 - AGX_EXPO) * night : 1;
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
// définition : jamais sous la résolution CSS (avant : jusqu'à ×0,75, d'où l'aspect pixelisé sur iPhone) ;
// en mouvement entre ×1 et ×1,5 (mobile) selon la fluidité, et ×2 dès que l'image est immobile (netteté au repos)
const PR_MIN = Math.min(devicePixelRatio, 1);
const PR_MAX = Math.min(devicePixelRatio, isTouch ? 1.5 : 1.75);
const PR_STILL = Math.min(devicePixelRatio, 2);
let PR = PR_MAX, PR_DYN = PR_MAX;
renderer.setPixelRatio(PR);
MODELS.renderer = renderer; MODELS.noImpostor = !PERF4; MODELS.perf4 = PERF4;   // imposteurs d'oliviers (passe 4)
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = TM === 'agx' ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.85;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
$('view').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.05, 4000);
camera.rotation.order = 'YXZ';
camera.layers.enable(2);            // calque 2 : oliviers détaillés (jamais rendus par les caméras de surveillance)
scene.add(camera);

const G = {};
for (const k of ['ss', 'rdc', 'et', 'roof', 'ceil0', 'ceilSS', 'ext']) { G[k] = new THREE.Group(); G[k].name = k; scene.add(G[k]); }

// ---------- ciel, soleil ----------
const sky = new Sky(); sky.scale.setScalar(10000); scene.add(sky);
// ciel vu : bleu plus dense et moins laiteux (sans toucher au ciel qui sert de reflet)
sky.material.fragmentShader = sky.material.fragmentShader.replace('gl_FragColor = vec4( retColor, 1.0 );', 'float skL = dot( retColor, vec3( 0.2126, 0.7152, 0.0722 ) ); gl_FragColor = vec4( max( mix( vec3( skL ), retColor, 1.45 ), 0.0 ) * mix( 0.62, 1.0, clamp( 0.06 / max( skL, 0.06 ), 0.0, 1.0 ) ), 1.0 );');
const skyU = sky.material.uniforms;
skyU.turbidity.value = 1.6; skyU.rayleigh.value = 1.5; skyU.mieCoefficient.value = 0.0025; skyU.mieDirectionalG.value = 0.82;
const envScene = new THREE.Scene(); const sky2 = new Sky(); sky2.scale.setScalar(1000); envScene.add(sky2);
sky2.material.uniforms = skyU;
const pmrem = new THREE.PMREMGenerator(renderer);
let envRT = null;

const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(isTouch ? 2048 : 4096, isTouch ? 2048 : 4096);
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xf3eadc, 0xa48c68, 1.0); scene.add(hemi);
scene.add(PROBE);   // sonde de lumière de la pièce (meubles et modèles), tirée du précalcul
const fill = new THREE.PointLight(0xfff1dc, 0, 9, 1.6); camera.add(fill);
const sunDir = new THREE.Vector3();
// nuit : ciel étoilé, lune et lumière lunaire bleutée
const stars = (() => {
  const n = 2000, p = new Float32Array(n * 3), c = new Float32Array(n * 3);
  let sd = 9; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    const u = r() * 2 * Math.PI, v = 0.04 + Math.pow(r(), 0.8) * 0.96, R = 2000, ch = Math.sqrt(1 - v * v);
    p.set([Math.cos(u) * ch * R, v * R, Math.sin(u) * ch * R], i * 3);
    const b = 0.35 + Math.pow(r(), 3) * 0.65, warm = r();
    c.set([b * (0.9 + warm * 0.1), b * 0.95, b * (1.05 - warm * 0.15)], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.8, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  pts.visible = false; pts.frustumCulled = false; pts.renderOrder = -1; scene.add(pts); return pts;
})();
const MOON_DIR = new THREE.Vector3(Math.sin(140 * D2R) * Math.cos(32 * D2R), Math.sin(32 * D2R), -Math.cos(140 * D2R) * Math.cos(32 * D2R));
const moon = new THREE.Mesh(new THREE.SphereGeometry(16, 24, 12), new THREE.MeshBasicMaterial({ color: 0xf4f0e2, fog: false }));
moon.visible = false; scene.add(moon);
const moonLight = new THREE.DirectionalLight(0x9db2e8, 0); moonLight.position.copy(MOON_DIR).multiplyScalar(100); scene.add(moonLight);
let nightF = 0, poolGlow = [], farShell = null;
let shadowBox = { cx: 8, cy: -4, size: 60 };
const VS = 6;                               // demi-cadrage des ombres en visite (≈12 m autour du joueur)
const SHADOW_ORBIT = isTouch ? 2048 : 4096, SHADOW_VISIT = isTouch ? 1024 : 2048;
function setShadowRes(n) {
  if (sun.shadow.mapSize.x === n) return;
  sun.shadow.mapSize.set(n, n);
  if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  requestShadow();
}
// brume : les collines lointaines bleuissent (perspective atmosphérique) au lieu de découper le ciel en carton
scene.fog = new THREE.Fog(0xd8e2ea, 150, 2000);
const fogBase = new THREE.Color(0xd8e2ea);
// maquette blanche (intro) : fond uni clair, brouillard rapproché qui efface le paysage lointain
let clayNow = 0;
function applyFog() {
  const c = clayNow;
  scene.fog.color.copy(fogBase).lerp(CLAY_BG, c);
  scene.fog.near = 260 + (90 - 260) * c; scene.fog.far = 3200 + (300 - 3200) * c;
}
function setClay(c) {
  if (c === clayNow) return;
  clayNow = c; LOOK.clay.value = c; applyFog();
  const plain = c >= 0.5;
  scene.background = plain ? CLAY_BG : null;
  if (state.mode === 'orbit') { sky.visible = !plain; stars.visible = moon.visible = !plain && nightF > 0.02; }
}

function sunFromHour(h) {
  const t = (h - 6.3) / (21.2 - 6.3);
  const el = (64 * Math.sin(Math.PI * Math.min(1.08, Math.max(-0.08, t))) - 3) * D2R;
  const az = (62 + 236 * t) * D2R;            // depuis le nord, sens horaire
  return { el, az, dir: new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize() };
}
// ombres : toute demande passe par ici ; rien sous terre (ni dans l'escalier de cave), reprise 300 ms après la remontée
let shadowDirty = false, shadowHold = 0, lastShadowFrame = -9;
const shadowBlocked = () => (state.mode === 'visit' || state.tour) && (cullKey !== 'up' || indoorLM || performance.now() < shadowHold);
// à l'intérieur, avec les lightmaps chargées : ni soleil temps réel ni calcul d'ombres (la lumière est dans les cartes)
let indoorLM = false;
const sunNow = () => (cullKey && cullKey !== 'up') || indoorLM ? 0 : sunI;
function updateIndoor() {
  const want = LM.ok && (state.mode === 'visit' || state.tour) && inRect([-10.4, -0.4, 31.4, 12.4], P.x, P.y);
  if (want === indoorLM) return;
  indoorLM = want; sun.intensity = sunNow();
  if (!want) { shadowHold = performance.now() + 200; shadowBox.size = -1; placeShadow(); }
}
function requestShadow() { shadowDirty = true; }
let placePending = false, sunI = 0;
function flushShadow() {
  if (placePending && !shadowBlocked()) { placePending = false; placeShadow(); }
  if (!shadowDirty || shadowBlocked() || frame - lastShadowFrame < 2) return;
  shadowDirty = false; lastShadowFrame = frame; renderer.shadowMap.needsUpdate = true;
}
function placeShadow() {
  if (shadowBlocked()) { placePending = true; return; }     // sous terre : on ne déplace pas la projection d'une carte qu'on ne recalcule pas
  const s = shadowBox.size;
  sun.position.set(shadowBox.cx + sunDir.x * 90, Math.max(5, sunDir.y * 90), shadowBox.cy + sunDir.z * 90);
  sun.target.position.set(shadowBox.cx, 0, shadowBox.cy);
  const c = sun.shadow.camera; c.left = -s; c.right = s; c.top = s; c.bottom = -s; c.near = 1; c.far = 260; c.updateProjectionMatrix();
  requestShadow();
}
let envTimer = 0;
// exposition : plus forte à l'intérieur, adaptation douce (~1,5 s) en entrant et en sortant, comme un œil ou un appareil photo ;
// les fenêtres vues de l'intérieur blanchissent donc légèrement
let expoBase = 0.85;
const expo = { cur: 1, want: 1 };
const INDOOR_EXPO = +(URLP.get('expo') || 1.12);
// sonde de la pièce : à l'intérieur (lightmaps chargées), les meubles prennent l'ambiance des murs précalculés
// au lieu du ciel extérieur (lumière hémisphérique presque coupée) ; fondu de ~0,5 s en passant d'une pièce à l'autre
let probeW = 0, hemiBase = 1, probeRoom = null;
function updateProbe(dt) {
  const r = indoorLM && lastRoom && LM.rooms[lastRoom.id] ? lastRoom : null;
  if (r && (r !== probeRoom || frame % 10 === 0)) { probeFor(r.id); probeRoom = r; }
  const want = r ? 1 : 0;
  probeW += (want - probeW) * (1 - Math.exp(-dt / 0.25));
  if (Math.abs(want - probeW) < 1e-3) probeW = want;
  PROBE.intensity = probeW;
  hemi.intensity = hemiBase * (1 - 0.85 * probeW);
}
function updateExposure(dt) {
  const inside = (state.mode === 'visit' || state.tour || state.vit) && inRect([-10.4, -0.4, 31.4, 12.4], camera.position.x, -camera.position.z) && camera.position.y < 8;
  expo.want = inside ? INDOOR_EXPO - 0.2 * nightF : 1;
  expo.cur += (expo.want - expo.cur) * (1 - Math.exp(-dt / 1.5));
  renderer.toneMappingExposure = expoBase * expo.cur;
}
const tmpWarm = new THREE.Color(1, 0.945, 0.85);      // soleil de Provence, franc et chaud même à midi
function setHour(h, regenEnv = true) {
  cfg.hour = h;
  const { el, dir } = sunFromHour(h);
  sunDir.copy(dir);
  skyU.sunPosition.value.copy(dir);
  const day = THREE.MathUtils.smoothstep(el / D2R, -4, 12);
  const warm = 1 - THREE.MathUtils.smoothstep(el / D2R, 2, 35);
  sun.color.setRGB(1, 1 - warm * 0.28, 1 - warm * 0.55);
  sun.color.multiply(tmpWarm);
  sunI = 5.6 * day; sun.intensity = sunNow();   // pas de soleil sous terre
  hemiBase = 0.1 + 0.42 * day; hemi.intensity = hemiBase * (1 - 0.85 * probeW);
  hemi.color.setRGB(0.5 + 0.47 * day, 0.58 + 0.36 * day, 0.85 + 0.03 * day);
  const night = 1 - THREE.MathUtils.smoothstep(el / D2R, -6, 4);
  nightF = night;
  stars.material.opacity = night; moonLight.intensity = 0.32 * night;
  stars.visible = moon.visible = night > 0.02 && sky.visible;
  expoBase = (0.82 + night * 0.35) * tmExpo(night);
  renderer.toneMappingExposure = expoBase * expo.cur;
  updateGlass(dir, day);
  fogBase.setRGB(0.66 - night * 0.52, 0.76 - night * 0.58, 0.88 - night * 0.58); applyFog();
  // éclairages du soir
  const lit = THREE.MathUtils.smoothstep(h, 19.3, 20.6) + (h < 7 ? 1 : 0);
  setLightmapTime(day, Math.min(1, lit));
  MAT.bulb.emissiveIntensity = lit * 4; if (MAT.shelfGlow) MAT.shelfGlow.opacity = 0.10 + lit * 0.55;
  MAT.shade.emissiveIntensity = lit * 0.9;   // abat-jour diffusant : lueur douce, le halo vient du bloom
  for (const L of eveningLights) L.intensity = L.userData.base * lit;
  // piscine : eau légèrement lumineuse et halos des spots à la surface
  if (MAT.water) { MAT.water.emissive.setHex(0x0b6470); MAT.water.emissiveIntensity = lit * 0.55; }
  for (const g of poolGlow) g.material.opacity = lit * 0.7;
  if (farShell) farShell.material.emissiveIntensity = lit * 0.55;   // fenêtres éclairées le soir, vues de loin
  placeShadow();
  useHdr = hdrEnv && el / D2R > 7;
  if (useHdr) scene.environment = hdrEnv;
  else if (regenEnv) { clearTimeout(envTimer); envTimer = setTimeout(regenEnvMap, 120); }
  fxLit = lit; applyFx();
  $('hourVal').textContent = fmtHour(h);
}
function regenEnvMap() {
  if (useHdr) return;
  if (envRT) envRT.dispose();
  envRT = pmrem.fromScene(envScene, 0, 1, 2000);
  scene.environment = envRT.texture;
}
let hdrEnv = null, useHdr = false;
async function loadHdr() {
  try {
    const t0 = await new THREE.TextureLoader().loadAsync('assets/hdr/sky.webp');
    // ramené à 1024 px de large : carte d'environnement de même taille (256) que celle du ciel calculé la nuit,
    // sinon tous les shaders changent de variante (et se recompilent) au coucher du soleil
    const cv2 = document.createElement('canvas'); cv2.width = 1024; cv2.height = 512;
    const cx2 = cv2.getContext('2d', { willReadFrequently: true }); cx2.drawImage(t0.image, 0, 0, 1024, 512); t0.dispose();
    // ciel de l'environnement presque neutre et légèrement chaud : ses reflets bleus viraient les parquets à l'ombre au violet
    const im2 = cx2.getImageData(0, 0, 1024, 512), d2 = im2.data;
    for (let i = 0; i < d2.length; i += 4) { const l = d2[i] * 0.2126 + d2[i + 1] * 0.7152 + d2[i + 2] * 0.0722; for (let k = 0; k < 3; k++) d2[i + k] = Math.min(255, (l + (d2[i + k] - l) * 0.35) * [1.03, 1, 0.94][k]); }
    cx2.putImageData(im2, 0, 0);
    const t = new THREE.CanvasTexture(cv2);
    t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
    hdrEnv = pmrem.fromEquirectangular(t).texture; t.dispose();
  } catch (e) { console.warn('HDRI', e); }
}
// ---------- qualité de rendu (occlusion ambiante + halo) ----------
let fxLit = 0, fxCut = 0, composer = null, gtao = null, bloom = null, bokeh = null, quality = isTouch ? 'standard' : 'haute';
function setupComposer() {
  const pr = renderer.getPixelRatio(), w = innerWidth, h = innerHeight;
  const rt = new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType, samples: isTouch ? 0 : 4 });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  gtao = new GTAOPass(scene, camera, w, h);
  gtao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.6, thickness: 1.2, scale: 1.0, samples: isTouch ? 8 : 16 });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: isTouch ? 8 : 16 });
  gtao.blendIntensity = 0.75;
  // les feuillages découpés (cartes alpha, imposteurs) sont rendus pleins par la passe de normales de l'AO : elle dessinait
  // un rectangle pâle autour des oliviers lointains. On les retire de cette passe, comme les vitrages.
  const cut = o => { const m = Array.isArray(o.material) ? o.material[0] : o.material; return m && (m.alphaTest > 0 || m.transparent); };
  gtao.overrideVisibility = function () {
    const c = this._visibilityCache;
    this.scene.traverse(o => { c.set(o, o.visible); if (o.isPoints || o.isLine || (o.isMesh && cut(o))) o.visible = false; });
  };
  composer.addPass(gtao);
  bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.32, 0.45, 0.92); bloom.enabled = false;
  composer.addPass(bloom);
  // profondeur de champ légère : visite guidée en qualité haute seulement
  bokeh = new BokehPass(scene, camera, { focus: 3.5, aperture: 0.00035, maxblur: 0.0045 }); bokeh.enabled = false;
  composer.addPass(bokeh);
  composer.addPass(new OutputPass());
}
function setQuality(q, toast) {
  quality = q;
  try { localStorage.setItem(KEY + '-q', q); } catch (e) { }
  document.querySelectorAll('[data-q]').forEach(b => b.classList.toggle('on', b.dataset.q === q));
  // oliviers détaillés (≈127 k triangles chacun) seulement en qualité haute
  MODELS.lodScale = q === 'haute' ? 1 : 0; MODELS.updateLOD?.(true);
  for (const m of CONTACT) m.visible = q !== 'haute';
  if (toast) showToast(q === 'haute' ? 'Qualité haute' : 'Qualité standard (plus fluide)');
}
const fmtHour = h => `${Math.floor(h)} h ${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;

// ---------- configuration sauvegardée ----------
let cfg = { v: 1, hour: 17.5, rooms: {}, ext: {}, furn: {}, added: [] };
function loadCfg() { try { const s = localStorage.getItem(KEY); if (s) cfg = Object.assign(cfg, JSON.parse(s)); } catch (e) { } }
let saveT = 0;
function saveCfg() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) { } }, 250); }

// ---------- lumières ----------
// Les lampes (soir, cheminée, sous-sol) ne sont plus des PointLight : ce sont des sources, et un réservoir FIXE de
// 4 PointLight est placé sur les 4 sources allumées les plus proches (fondu enchaîné à chaque changement).
// Le nombre de lumières ne change jamais : aucune recompilation des shaders.
const eveningLights = [], SRC = [];
function addLight(p, color, inten, dist, evening = true) {
  const s = { pos: new THREE.Vector3(p[0], p[2], -p[1]), color: new THREE.Color(color), distance: dist, intensity: evening ? 0 : inten, userData: { base: inten }, lv: p[2] < -0.5 ? -1 : p[2] > 3 ? 1 : 0 };
  SRC.push(s); if (evening) eveningLights.push(s);
  return s;
}
const POOL = Array.from({ length: 4 }, () => { const L = new THREE.PointLight(0xffffff, 0, 10, 2); scene.add(L); return { L, s: null, w: 0 }; });
const poolTop = [];
function updatePool(dt) {
  const ref = state.mode === 'orbit' && !state.tour ? orbit.target : camera.position;
  const below = (state.mode === 'visit' || state.tour) && cullKey && cullKey !== 'up';
  poolTop.length = 0;
  for (const s of SRC) {
    if (s.intensity < 0.02) continue;
    // une lampe du sous-sol ne compte pas vue d'en haut, et inversement
    const d = s.pos.distanceTo(ref) + ((s.lv === -1) !== !!below ? 60 : 0) - s.intensity * 0.05;
    poolTop.push([d, s]);
  }
  poolTop.sort((a, b) => a[0] - b[0]); poolTop.length = Math.min(4, poolTop.length);
  const want = poolTop.map(a => a[1]), k = Math.min(1, dt * 2.5);
  for (const sl of POOL) {
    if (sl.s && !want.includes(sl.s)) { sl.w -= k; if (sl.w <= 0) { sl.w = 0; sl.s = null; } }
    else if (sl.s) sl.w = Math.min(1, sl.w + k);
  }
  for (const s of want) if (!POOL.some(sl => sl.s === s)) { const sl = POOL.find(sl => !sl.s); if (sl) { sl.s = s; sl.w = 0; } }
  for (const { L, s, w } of POOL) {
    if (!s) { L.intensity = 0; continue; }
    L.position.copy(s.pos); L.color.copy(s.color); L.distance = s.distance; L.intensity = s.intensity * w;
  }
}

// ---------- état de navigation ----------
const state = { mode: 'orbit', level: 'all', roof: true, tour: false, vit: false };
const P = { x: 9, y: 9, feet: 0, yaw: 180 * D2R, pitch: -0.05, vz: 0 };
const keys = {};
const joy = { x: 0, y: 0, on: false };
let orbit;
// déplacements : vitesse réglable, inertie, balancement, toucher pour aller
const SPEEDS = [0.5, 1, 2];
const nav = { speed: 1, bob: !matchMedia('(prefers-reduced-motion:reduce)').matches, vx: 0, vy: 0, look: { yaw: 0, pitch: 0 }, bobPh: 0, bobAmp: 0, goal: null };
try { const v = +localStorage.getItem(KEY + '-speed'); if (SPEEDS.includes(v)) nav.speed = v; const b = localStorage.getItem(KEY + '-bob'); if (b !== null) nav.bob = b === '1'; } catch (e) { }
const goalRing = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.24, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
goalRing.rotation.x = -Math.PI / 2; goalRing.renderOrder = 5; goalRing.visible = false; scene.add(goalRing);
function setSpeed(v, toast) {
  nav.speed = v;
  try { localStorage.setItem(KEY + '-speed', v); } catch (e) { }
  const b = $('spdBtn'); if (b) { b.textContent = '×' + String(v).replace('.', ','); b.setAttribute('aria-label', `Vitesse de marche ×${String(v).replace('.', ',')}`); }
  if (toast) showToast(`Vitesse ×${String(v).replace('.', ',')}`);
}
function setBob(on) {
  nav.bob = on;
  try { localStorage.setItem(KEY + '-bob', on ? '1' : '0'); } catch (e) { }
  const b = $('bobBtn'); if (b) b.setAttribute('aria-pressed', on);
}
function cancelGoal() { nav.goal = null; goalRing.visible = false; }

// lampes supplémentaires du précalcul (soir) : abat-jour des pièces sans lampe déclarée, sinon plafonnier.
// Elles n'existent que dans Blender : le nombre de lumières temps réel ne change pas.
function bakeLamps() {
  const out = [], b = new THREE.Box3(), c = new THREE.Vector3(), inR = (r, p) => p[0] > r.r[0] && p[0] < r.r[2] && p[1] > r.r[1] && p[1] < r.r[3] && p[2] > LVZ[r.lv] && p[2] < LVZ[r.lv] + 3;
  for (const r of ROOMS) {
    if (r.lv < 0 || [...FX.lamps, ...(FX.spots || [])].some(p => inR(r, p))) continue;
    const L = [];
    r.fg.updateMatrixWorld(true);
    r.fg.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.material === MAT.shade) { b.setFromObject(o).getCenter(c); L.push([+c.x.toFixed(2), +(-c.z).toFixed(2), +c.y.toFixed(2)]); } });
    const area = (r.r[2] - r.r[0]) * (r.r[3] - r.r[1]);
    for (const p of L.slice(0, 3)) out.push({ p, c: 0xffb46a, i: 3 });
    out.push({ p: [(r.r[0] + r.r[2]) / 2, (r.r[1] + r.r[3]) / 2, LVZ[r.lv] + 2.25], c: 0xffc88c, i: Math.min(12, 1.5 + area * 0.22) });
  }
  return out;
}
async function init() {
  loadCfg();
  const LD = createLoader();
  const prog = (a, t) => LD.step(a, t);
  initKTX(renderer); LD.ktx = !!KTX.on;
  prog(0.02, 'Textures…');
  await buildTextures(a => prog(0.02 + a * 0.3), renderer);
  prog(0.33, 'Éclairage naturel…'); await loadHdr();
  prog(0.38, 'Construction de la maison…'); await tick();
  buildHouse(G);
  prog(0.5, 'Jardin et paysage…'); await tick();
  buildSite(G);
  prog(0.6, 'Mobilier…'); await tick();
  buildFurniture(G);
  prog(0.68, 'Finitions…'); await tick();
  setupGlass(); setupContact(); tuneFloors();
  if (PERF4) {
    noSmallShadows(G.ext);
    const skip = new Set([...ANIM.map(a => a.o), ...INTER, SITE.water, SITE.caustic]);
    mergeStatic(G.ext, 60, skip); mergeStatic(G.roof, 60, skip);
  }
  buildFarShell();
  // murs de façade : même matériau des deux côtés, un seul appel de dessin
  scene.traverse(o => { if (o.isMesh && Array.isArray(o.material) && o.material.every(m => m === o.material[0])) { o.material = o.material[0]; o.geometry.clearGroups(); } });
  prog(0.72, 'Éclairage…'); await tick();
  const lmTargets = prepareLightmaps({ ROOMS, LVZ, under, MAT });
  if (BAKE_EXPORT) window.__lmTargets = lmTargets;
  else if (URLP.get('lm') !== '0') {
    await loadLightmaps(ROOMS, KTX.loader, 'assets/lightmaps/', a => prog(0.72 + a * 0.08, 'Éclairage…'));
    console.info(LM.ok ? `Lightmaps : ${Object.keys(LM.rooms).length} pièces, ${(LM.bytes / 1048576).toFixed(1)} Mo en ${LM.ms.toFixed(0)} ms` : 'Lightmaps : repli temps réel');
  }
  calmColors();
  grass = createGrass(G.ext, {
    region: [-16, -24, 37, 18],
    exclude: [[-10.6, -0.6, 31.6, 12.6], [13, -18.2, 27, -7.8], [6, -6, 17, -0.4], [17, -4, 24, -0.4], [0.6, -6.4, 6, -2.2], [-0.4, -1.6, 31.4, -0.4], [24.4, -1.8, 31.4, -0.4],
      [-7.7, 12.4, -2.3, 42], [0.5, 12, 24, 13.4], [-10.8, 12.4, 12, 18], [16, -8, 18, -6], [-11.5, -3, 0.6, -1.6], [-14, -10, -12.6, -3], [24.4, 6.4, 27, 12.4], [27, -11, 28.6, -1.8], [27.7, -15.3, 33, -10.7], [-10.7, -7.0, -0.7, -2.4]],
  });
  // halos des spots de la piscine à la surface de l'eau
  {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(160,240,255,1)'); gr.addColorStop(0.35, 'rgba(90,210,235,0.45)'); gr.addColorStop(1, 'rgba(60,190,220,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    for (const sx of [17, 20, 23]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.0), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(sx, -0.1, 15.3); m.renderOrder = 4; G.ext.add(m); poolGlow.push(m);
    }
  }
  prog(0.82, 'Éclairage…'); await tick();
  // lumières : lampes du soir, cheminée, sous-sol (toujours allumé)
  for (const l of FX.lamps) addLight(l, 0xffb46a, 7, 9);
  for (const p of FX.spots) addLight(p, 0xffd2a0, p[2] > 4 ? 10 : 4, p[2] > 4 ? 9 : 5);   // spots encastrés
  addLight([SITE.lights.terrace[0], SITE.lights.terrace[1], SITE.lights.terrace[2]], 0xffc070, 10, 14);
  addLight(SITE.lights.pool, 0x6fe0ff, 22, 14);
  for (const a of FX.always) addLight(a.p, a.c, a.i, a.d, false);
  fireLight = addLight([FX.firePos[0], FX.firePos[1], FX.firePos[2]], 0xff9c55, 6, 7, false);
  // caméras de surveillance
  setupFeeds();
  applyCfg();
  orbit = new OrbitControls(camera, renderer.domElement);
  orbit.enableDamping = true; orbit.dampingFactor = 0.08; orbit.maxPolarAngle = 1.53; orbit.minDistance = 2; orbit.maxDistance = 260;
  orbit.addEventListener('change', () => { if (state.mode === 'orbit') followShadow(orbit.target.x, orbit.target.z, 46); });
  setOrbitView('ext');
  setupComposer();
  try { const q = localStorage.getItem(KEY + '-q'); if (q) quality = q; } catch (e) { }
  setHour(cfg.hour);
  regenEnvMap();
  buildUI();
  setQuality(quality);
  // modèles 3D : progression discrète, ombres recalculées à chaque arrivée
  let shT = 0;
  MODELS.onLoad = m => { if (m) { noSmallShadows(m); hookTree(m); } clearTimeout(shT); shT = setTimeout(requestShadow, 150); };
  for (const r of ROOMS) noSmallShadows(r.fg);
  MODELS.onProgress = () => { const el = $('mdl'); if (!el) return; el.textContent = `Modèles 3D ${MODELS.done}/${MODELS.total}`; el.hidden = MODELS.done >= MODELS.total; };
  MODELS.onProgress();
  const hot = window.claude?.hot;
  if (hot) { hot.snapshot(() => ({ mode: state.mode, P: { ...P }, cam: camera.position.toArray(), tgt: orbit.target.toArray() })); }
  const resume = d => { if (!d || !d.mode) return; if (d.mode === 'visit') { Object.assign(P, d.P); setMode('visit'); } else { camera.position.fromArray(d.cam); orbit.target.fromArray(d.tgt); } };
  hot?.ready ? hot.ready(resume) : resume(hot?.data);
  // shaders compilés et textures envoyées au GPU avant d'enlever l'écran de chargement (sous-sol compris)
  prog(0.88, 'Préparation…');
  await warmUp();
  const resumed = resumeAfterLoss();
  if (!resumed && !pendingTour && !document.body.classList.contains('cinema') && URLP.get('intro') !== '0') startVitrine();
  LD.finish(); hideLoading();
  renderer.shadowMap.needsUpdate = true;
  if (BAKE_EXPORT) window.__bakeExport = async () => {
    const { exportBake } = await import('./bakeexport.js');
    const { lmSize } = await import('./lightmap.js');
    const sunAt = h => { const { el, dir } = sunFromHour(h); const warm = 1 - THREE.MathUtils.smoothstep(el / D2R, 2, 35); return { dir: dir.toArray(), el: el / D2R, color: [1, 1 - warm * 0.28, 1 - warm * 0.55], intensity: 3.4 * THREE.MathUtils.smoothstep(el / D2R, -4, 12) }; };
    const r = await exportBake({
      groups: [G.ss, G.rdc, G.et, G.roof, G.ceil0, G.ceilSS], targets: window.__lmTargets,
      skipMats: new Set([MAT.shade, MAT.bulb, MAT.concrete].filter(Boolean)),
      skipRoots: new Set(ANIM.filter(a => a.prop === 'ry').map(a => a.o)),   // portes : cuites ouvertes
      meta: {
        rooms: ROOMS.map(r => ({ id: r.id, lv: r.lv, r: r.r, size: lmSize(r), base: LVZ[r.lv] })),
        sun: { day: sunAt(15), eve: sunAt(21) },
        lamps: [...FX.lamps.map(p => ({ p, c: 0xffb46a, i: 7 })), ...bakeLamps()], always: FX.always.map(a => ({ p: a.p, c: a.c, i: a.i })),
        fire: { p: FX.firePos, c: 0xff9c55, day: 1.2, eve: 5 }, terrace: { p: SITE.lights.terrace, c: 0xffc070, i: 10 }, pool: { p: SITE.lights.pool, c: 0x6fe0ff, i: 22 },
        hemi: { day: 1.1, eve: 0.1 },
        spots: (FX.spots || []).map(p => ({ p, c: 0xffd2a0, i: p[2] > 4 ? 10 : 4 })),
      },
    });
    const u8 = new Uint8Array(r.glb); let bin = '';
    for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    window.__bakeB64 = btoa(bin);
    return { size: u8.length, meta: r.meta };
  };
  window.__mas = { get sons() { return sons; }, SEPARATED, showAll: () => { setCull(''); state.mode = 'orbit'; state.level = 'all'; G.ext.visible = true; showAllFurniture(); applyLevels(); }, vit, startVitrine, exitVitrine, LOOK, setClay, ANIM, GLASS, CONTACT, DBG, feeds, cullState: () => cullKey, scene, nav, setSpeed, moveVisit, tour, SEGS, grass: () => grass, KTX, stars, MODELS, setQuality, floorAt, collide, keys, setMode, teleport, setOrbitView, setHour, renderer, state, P, ROOM, camera, orbit, applyLevels, interactAt, INTER };
  loop();
}
const tick = () => new Promise(r => setTimeout(r, 0));
// couleurs calmées : enduits moins rosés, plafonds en sapin moins jaunes, poutres moins orangées, voûte de la cave moins vive
function calmColors() {
  hook(MAT.ceilWood, 0.6); MAT.ceilWood.color.set(0xf2ebe2);
  hook(MAT.beam, 0.3); hook(MAT.lambris, 0.3); hook(MAT.oakDoor, 0.2); hook(MAT.oakPlank, 0.35);
  hook(MAT.stoneIn, 0.35); MAT.stoneIn.color.setRGB(1.28, 1.25, 1.18);          // pierre intérieure éclaircie
  for (const r of ROOMS) {
    const m = r.mats; if (!m) continue;
    if (m.plaster) hook(m.wall, 0);
    if (m.wallS) { hook(m.wallS, 0.35); m.wallS.color.copy(MAT.stoneIn.color); }
    if (r.wallMat === 'stone') { hook(m.wall, 0.35); m.wall.color.copy(MAT.stoneIn.color); if (r.id === 'escalier') m.wall.color.multiplyScalar(0.62); }
    else if (r.id === 'garde') { hook(m.wall, 0.45); m.wall.color.set(0xd9cbb8); }
    else hook(m.wall, 0.3);
    hook(m.beam, 0.3); hook(m.floor, 0);
  }
  // voûte de la cave (copie de la pierre intérieure posée sur le plafond de la cave)
  ROOM.cave.gCeil.traverse(o => { if (o.isMesh && o.material !== MAT.stoneIn && o.material.map === MAT.stoneIn.map) { hook(o.material, 0.45); o.material.color.set(0xb9ab98); } });
}
// petits objets (vases, livres, citrons, bougies, lampes de table, coussins…) : pas d'ombre portée
const _bb = new THREE.Box3(), _sz = new THREE.Vector3();
function noSmallShadows(root) {
  root.updateMatrixWorld(true);
  root.traverse(o => { if (!o.isMesh || o.isInstancedMesh || !o.castShadow) return; _bb.setFromObject(o).getSize(_sz); if (Math.max(_sz.x, _sz.y, _sz.z) < 0.45) o.castShadow = false; });
}
const DBG = { tourScale: 1 };
let fireLight, grass = null;

// ---------- appliquer la configuration ----------
function applyCfg() {
  for (const r of ROOMS) {
    const c = cfg.rooms[r.id]; if (!c) continue;
    if (c.wall && r.mats.plaster) r.mats.wall.color.set(c.wall);
    if (c.floor) setFloor(r.mats.floor, c.floor);
    if (c.beam) r.mats.beam.color.set(c.beam);
    if (c.fabric) r.mats.fabric.color.set(c.fabric);
    if (c.accent) r.mats.accent.color.set(c.accent);
  }
  const e = cfg.ext;
  if (e.kitchen) MAT.cabinet.color.set(e.kitchen);
  if (e.shutters) MAT.shutter.color.set(e.shutters);
  if (e.tiles) MAT.roof.color.set(e.tiles);
  if (e.frames) MAT.steel.color.set(e.frames);
  if (e.stone) MAT.stone.color.set(e.stone);
  for (const it of ITEMS) {
    const f = cfg.furn[it.id]; if (!f) continue;
    put(it.root, f.x, f.y, LVZ[ROOM[it.room].lv] + it.base.z, f.r);
    it.root.visible = !f.del;
  }
  for (const a of cfg.added) spawnAdded(a);
  tuneFloors();
}
// reflets des sols : parquet et pierre claire un peu plus lisses, reflet de l'environnement dosé par pièce
const FLOOR_ROUGH = { oak: 0.6, chevron: 0.6, dalle: 0.72, resine: 0.32 };   // parquet légèrement réfléchissant (reflet flou des fenêtres)
const BRIGHT = new Set(['salon', 'cuisine', 'chambre', 'gym', 'mezz', 'invite', 'ch1', 'ch2']);
function tuneFloors() {
  for (const r of ROOMS) {
    const m = r.mats?.floor; if (!m) continue;
    const key = cfg.rooms[r.id]?.floor || r.floor;
    m.roughness = FLOOR_ROUGH[key] || 1;
    m.envMapIntensity = r.lv === -1 ? 0.3 : BRIGHT.has(r.id) ? 0.9 : 0.7;
  }
}
// vitrages de façade : légère surexposition chaude du côté du soleil (matériau émissif faible qui suit l'heure)
const GLASS = [];
function setupGlass() {
  const face = { S: [0, -1], N: [0, 1], W: [-1, 0], E: [1, 0] }, mats = {}, bb = new THREE.Box3(), c = new THREE.Vector3();
  for (const k of ['rdc', 'et']) G[k].updateMatrixWorld(true);
  for (const k of ['rdc', 'et']) G[k].traverse(o => {
    if (!o.isMesh || o.material !== MAT.glass) return;
    bb.setFromObject(o).getCenter(c); const x = c.x, y = -c.z;
    const f = Math.abs(y) < 0.4 ? 'S' : Math.abs(y - 12) < 0.4 ? 'N' : Math.abs(x + 10) < 0.4 ? 'W' : Math.abs(x - 31) < 0.4 || (Math.abs(x - 24) < 0.4 && y > 6) ? 'E' : null;
    if (!f) return;
    if (!mats[f]) { const m = MAT.glass.clone(); m.emissive = new THREE.Color(0xffc98a); m.emissiveIntensity = 0; mats[f] = m; GLASS.push({ m, n: face[f] }); }
    o.material = mats[f];
  });
}
function updateGlass(dir, day) {
  for (const g of GLASS) {
    const d = Math.max(0, g.n[0] * dir.x + g.n[1] * -dir.z) * Math.min(1, Math.max(0, dir.y * 3));   // soleil face au vitrage, pas trop haut
    g.m.emissiveIntensity = 2.6 * d * day;
  }
}
// ombres de contact : tache floue sous chaque meuble et chaque modèle posé au sol (remplace l'occlusion ambiante sur mobile)
let contactTex = null;
const CONTACT = [];
function contactTexture() {
  if (contactTex) return contactTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.55, 'rgba(0,0,0,0.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return (contactTex = new THREE.CanvasTexture(c));
}
const contactMat = () => new THREE.MeshBasicMaterial({ map: contactTexture(), color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false });
// quads fusionnés en un seul maillage par groupe (un appel de dessin par pièce)
function contactMesh(parent, boxes, floorY) {
  if (!boxes.length) return null;
  const pos = [], uv = [], idx = [];
  for (const b of boxes) {
    const w = (b.max.x - b.min.x) * 1.25 + 0.16, d = (b.max.z - b.min.z) * 1.25 + 0.16, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, y = (b.floor ?? floorY) + 0.006, n = pos.length / 3;
    pos.push(cx - w / 2, y, cz - d / 2, cx + w / 2, y, cz - d / 2, cx + w / 2, y, cz + d / 2, cx - w / 2, y, cz + d / 2);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(n, n + 2, n + 1, n, n + 3, n + 2);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  // les quads sont en coordonnées monde : on compense la transformation du parent
  parent.updateMatrixWorld(true); g.applyMatrix4(new THREE.Matrix4().copy(parent.matrixWorld).invert());
  const m = new THREE.Mesh(g, contactMat()); m.renderOrder = 1; m.castShadow = m.receiveShadow = false; m.name = 'ombres-contact';
  parent.add(m); CONTACT.push(m); m.visible = quality !== 'haute';
  return m;
}
const _cb = new THREE.Box3();
function groundBox(o, floorY) {
  _cb.makeEmpty();
  o.updateMatrixWorld(true);
  o.traverse(c => { if (c.isMesh && !c.isInstancedMesh && c.name !== 'ombres-contact' && c.material && !c.material.transparent) _cb.expandByObject(c); });
  if (_cb.isEmpty()) return null;
  const s = _cb.getSize(new THREE.Vector3());
  if (_cb.min.y > floorY + 0.12 || s.y < 0.06 || Math.max(s.x, s.z) > 4 || Math.max(s.x, s.z) < 0.12) return null;   // accroché au mur, tapis, très grand ou minuscule
  return _cb.clone();
}
function setupContact() {
  for (const m of CONTACT) { m.parent?.remove(m); m.geometry.dispose(); }
  CONTACT.length = 0;
  for (const r of ROOMS) {
    const fy = LVZ[r.lv], boxes = [];
    for (const g of r.fg.children) { if (!g.userData.item || !g.visible) continue; const b = groundBox(g, fy); if (b) boxes.push(b); }
    contactMesh(r.fg, boxes, fy);
  }
  // modèles 3D posés dans le jardin + copies instanciées (chaises, tabourets) : une tache par copie
  const ext = [];
  G.ext.traverse(o => { if (o.userData.glb && !o.parent?.userData.glb) { const b = groundBox(o, 0); if (b) ext.push(b); } });
  contactMesh(G.ext, ext, 0);
  for (const k of ['rdc', 'et', 'ss']) {
    const byName = new Map();
    G[k].traverse(im => { if (im.isInstancedMesh && im.userData.inst && im.count) { const key = im.parent.uuid + im.userData.inst; (byName.get(key) || byName.set(key, []).get(key)).push(im); } });
    const boxes = [];
    for (const ims of byName.values()) for (let i = 0; i < ims[0].count; i++) {
      const b = new THREE.Box3(), M = new THREE.Matrix4();
      for (const im of ims) { im.geometry.computeBoundingBox(); im.getMatrixAt(i, M); M.premultiply(im.matrixWorld); b.union(im.geometry.boundingBox.clone().applyMatrix4(M)); }
      const lv = b.min.y < -1 ? -1 : b.min.y > 2.5 ? 1 : 0, s = b.getSize(new THREE.Vector3());
      if (b.min.y < LVZ[lv] + 0.12 && Math.max(s.x, s.z) < 2.5 && s.y > 0.2) { b.floor = LVZ[lv]; boxes.push(b); }
    }
    contactMesh(G[k], boxes, 0);
  }
}
function spawnAdded(a) {
  if (!LIB[a.t] || !ROOM[a.room]) return;
  const g = item(a.room, 'ajout-' + a.t, a.x, a.y, a.r, gg => LIB[a.t].b(gg, ROOM[a.room]));
  const it = g.userData.item; it.id = a.id; it.added = a;
  g.visible = !a.del;
  return it;
}

// ---------- vues ----------
function setOrbitView(v) {
  state.level = v === 'ext' ? 'all' : v;
  applyLevels();
  const T0 = { ext: [[-4, 11, 29], [12, 2.5, -2]], all: [[-4, 11, 29], [12, 2.5, -2]], et: [[9, 26, 22], [10, 3, -6]], rdc: [[9, 24, 22], [10, 0, -6]], ss: [[15, 15, 7], [15, -2.8, -6.5]] }[v];
  camera.position.set(...T0[0]); orbit.target.set(...T0[1]); orbit.update();
  followShadow(orbit.target.x, orbit.target.z, 46);
  document.querySelectorAll('[data-lv]').forEach(b => b.classList.toggle('on', b.dataset.lv === (v === 'ext' ? 'all' : v)));
}
function applyLevels() {
  const lv = state.mode === 'visit' ? 'all' : state.level;
  const show = { all: [1, 1, 1, 1, 1, 1], et: [1, 1, 1, 0, 1, 1], rdc: [1, 1, 0, 0, 0, 1], ss: [1, 0, 0, 0, 0, 0] }[lv];
  G.ss.visible = !!show[0]; G.rdc.visible = !!show[1]; G.et.visible = !!show[2];
  G.roof.visible = !!show[3] && (state.roof || state.mode === 'visit');
  G.ceil0.visible = !!show[4]; G.ceilSS.visible = !!show[5];
  // dalles grises en coupe de l'étage
  for (const r of ROOMS) if (r.lv === 0) r.gCeil.children.forEach(c => { if (c.material === MAT.concrete) c.visible = lv === 'et'; });
  if (lv === 'et') { G.ceil0.visible = true; for (const r of ROOMS) if (r.lv === 0) r.gCeil.children.forEach(c => { c.visible = c.material === MAT.concrete; }); }
  else for (const r of ROOMS) if (r.lv === 0) r.gCeil.children.forEach(c => { c.visible = c.material !== MAT.concrete; });
  requestShadow();
}
function followShadow(cx, cz, size) {
  if (Math.hypot(cx - shadowBox.cx, cz - shadowBox.cy) < size * 0.15 && size === shadowBox.size) return;
  shadowBox = { cx, cy: cz, size }; placeShadow();
}
function resetNav() { nav.vx = nav.vy = 0; nav.look.yaw = nav.look.pitch = 0; nav.bobAmp = 0; cancelGoal(); }
function setMode(m) {
  state.mode = m;
  resetNav();
  document.body.classList.toggle('visit', m === 'visit');
  orbit.enabled = m === 'orbit';
  if (m === 'visit') {
    camera.fov = 68; camera.updateProjectionMatrix();
    setShadowRes(SHADOW_VISIT);
    setCull(''); applyLevels(); followShadow(P.x, -P.y, VS);
  } else {
    camera.fov = 55; camera.updateProjectionMatrix(); fill.intensity = 0;
    setShadowRes(SHADOW_ORBIT);
    setCull(''); sky.visible = true; G.ext.visible = true; stars.visible = moon.visible = nightF > 0.02;
    applyLevels();
    camera.rotation.set(0, 0, 0);
  }
  $('modeBtn').innerHTML = m === 'visit' ? ICONS.box + '<span>Maquette</span>' : ICONS.walk + '<span>Visiter</span>';
  closeSheets();
}
function teleport(r) {
  const v = r.view; preferFrom(r.id); waitRoom(r.id);
  P.x = v[0]; P.y = v[1]; P.feet = LVZ[r.lv]; P.yaw = v[2] * D2R; P.pitch = -0.08;
  resetNav();
  if (state.mode !== 'visit') setMode('visit');
  followShadow(P.x, -P.y, VS);
  closeSheets();
}

// ---------- déplacement ----------
function floorAt(x, y, feet) {
  let best = null;
  for (const s of STAIRS) if (x > s.x0 && x < s.x1 && y > s.y0 - 0.02 && y < s.y1 + 0.02) {
    const z = stairZ(s, y); if (Math.abs(z - feet) < 0.6 && (best === null || z > best)) best = z;
  }
  for (const lv of [1, 0, -1]) if (floorExists(lv, x, y)) { const z = LVZ[lv]; if (z <= feet + 0.36 && (best === null || z > best)) best = z; }
  return best;
}
function collide(x, y, feet) {
  const r = 0.28, z0 = feet + 0.25, z1 = feet + 1.7;
  for (let it = 0; it < 3; it++) for (const s of SEGS) {
    if (s.on === false || s.z1 < z0 || s.z0 > z1) continue;
    const dx = s.x1 - s.x0, dy = s.y1 - s.y0, L2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - s.x0) * dx + (y - s.y0) * dy) / L2));
    const px = s.x0 + dx * t, py = s.y0 + dy * t, ex = x - px, ey = y - py, d = Math.hypot(ex, ey);
    if (d < r) { const k = d > 1e-6 ? (r - d) / d : 0; x += ex * k || (dx === 0 ? r : 0); y += ey * k || (dy === 0 ? r : 0); }
  }
  return [x, y];
}
let lastRoom = null, toastT = 0;
const lastGood = { x: 9, y: 9, feet: 0 }; let badN = 0;
// où est l'oreille, et sur quoi on marche (pour les sons)
let sons = null;
const GROUND = { oak: 'bois', chevron: 'bois', dalle: 'pierre', pierre: 'pierre', tomette: 'pierre', zellige: 'pierre', beton: 'pierre', resine: 'pierre', rubber: 'tapis' };
const PAVED = [[6, -6, 17, -0.4], [17, -4, 24, -0.4], [0.6, -6.4, 6, -2.2], [-0.4, -1.6, 31.4, -0.4], [13, -18, 27, -8], [24.4, -1.8, 31.4, -0.4], [28, -16, 34, -10]];
function soundPlace() {
  const c = camera.position, x = c.x, y = -c.z, walk = state.mode === 'visit' && !state.tour && !state.vit, feet = walk ? P.feet : c.y - 1.62, r = c.y < 7 ? roomAt(x, y, feet + 0.5) : null;
  let floor = r ? GROUND[r.floor] || 'pierre' : PAVED.some(q => inRect(q, x, y)) ? 'pierre' : y > 12 && x > -9 && x < 14 && y < 20 || y > 12 && x > -7.5 && x < -2.5 ? 'gravier' : 'herbe';
  if (r && r.id === 'escalier') floor = 'pierre'; else if (r && r.id === 'hall' && feet > 0.15) floor = 'bois';
  return { x, y, z: c.y, hour: cfg.hour, room: r?.id || null, lv: r ? r.lv : feet < -1 ? -1 : 0, floor, walking: walk };
}
function moveVisit(dt) {
  // garde-fou : position invalide (NaN) ou plus de sol sous les pieds plusieurs images de suite -> dernière position valide
  if (!Number.isFinite(P.x + P.y + P.feet + P.yaw + P.pitch) || floorAt(P.x, P.y, P.feet + 0.05) === null) {
    if (++badN > 4 || !Number.isFinite(P.x + P.y + P.feet)) { Object.assign(P, lastGood); if (!Number.isFinite(P.yaw)) P.yaw = 0; if (!Number.isFinite(P.pitch)) P.pitch = 0; nav.vx = nav.vy = 0; badN = 0; }
  } else { badN = 0; lastGood.x = P.x; lastGood.y = P.y; lastGood.feet = P.feet; }
  const f = (keys.f ? 1 : 0) - (keys.b ? 1 : 0) + joy.y, s = (keys.r ? 1 : 0) - (keys.l ? 1 : 0) + joy.x;
  const manual = Math.hypot(f, s) > 0.02;
  if (keys.tl) P.yaw -= dt * 1.6; if (keys.tr) P.yaw += dt * 1.6;
  if (nav.goal && (manual || keys.tl || keys.tr)) cancelGoal();
  // rotation au doigt amortie : on rattrape l'écart accumulé en ~0,1 s
  const kl = 1 - Math.exp(-dt / 0.045);
  const ly = nav.look.yaw * kl, lp = nav.look.pitch * kl;
  P.yaw += ly; nav.look.yaw -= ly;
  P.pitch = Math.max(-1.3, Math.min(1.3, P.pitch + lp)); nav.look.pitch -= lp;
  // vitesse voulue (plan), puis lissage (~0,25 s pour atteindre la consigne)
  let tx = 0, ty = 0;
  const base = (keys.run ? 3.4 : 1.8) * nav.speed;
  if (manual) {
    const m = Math.min(1, Math.hypot(f, s)) / Math.hypot(f, s);
    const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
    tx = (f * sy + s * cy) * m * base; ty = (f * cy - s * sy) * m * base;
  } else if (nav.goal) {
    const g = nav.goal, dx = g.x - P.x, dy = g.y - P.y, d = Math.hypot(dx, dy);
    g.t += dt;
    if (d < 0.12 || g.t > g.tmax) cancelGoal();
    else {
      const v = 1.8 * nav.speed * Math.min(1, d / 0.7 + 0.15);
      tx = dx / d * v; ty = dy / d * v;
      // le regard suit la direction de marche
      const want = Math.atan2(dx, dy);
      let dyaw = want - P.yaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
      if (d > 0.4) P.yaw += dyaw * (1 - Math.exp(-dt / 0.35));
      // bloqué contre un obstacle : on abandonne
      if (Math.hypot(nav.vx, nav.vy) < 0.05 && g.t > 0.6) cancelGoal();
    }
  }
  const ki = 1 - Math.exp(-dt / 0.085);
  nav.vx += (tx - nav.vx) * ki; nav.vy += (ty - nav.vy) * ki;
  if (Math.abs(nav.vx) < 1e-3 && Math.abs(nav.vy) < 1e-3 && !manual && !nav.goal) nav.vx = nav.vy = 0;
  if (nav.vx || nav.vy) {
    const ox = P.x, oy = P.y;
    let nx = P.x + nav.vx * dt, ny = P.y + nav.vy * dt;
    [nx, ny] = collide(nx, ny, P.feet);
    const fz = floorAt(nx, ny, P.feet);
    if (fz !== null && nx > -29.5 && nx < 44.5 && ny > -31.5 && ny < 41.5) { P.x = nx; P.y = ny; }
    // la vitesse retenue est celle réellement obtenue (glisse le long des murs, arrêt contre un obstacle)
    if (dt > 1e-4) { nav.vx = (P.x - ox) / dt; nav.vy = (P.y - oy) / dt; }
  }
  // balancement de marche (≈1,5 cm, un cycle par pas de 0,75 m, nul à l'arrêt)
  const spd = Math.hypot(nav.vx, nav.vy);
  nav.bobPh += spd * dt * Math.PI * 2 / 0.75;
  const ampT = nav.bob ? 0.015 * Math.min(1, spd / 1.2) : 0;
  nav.bobAmp += (ampT - nav.bobAmp) * (1 - Math.exp(-dt / 0.15));
  const fz = floorAt(P.x, P.y, P.feet);
  if (fz !== null) { if (fz > P.feet) P.feet = Math.min(fz, P.feet + dt * 6 + 0.02); else P.feet = Math.max(fz, P.feet - dt * 7); }
  camera.position.set(P.x, P.feet + 1.62 + Math.sin(nav.bobPh) * nav.bobAmp, -P.y);
  camera.rotation.set(P.pitch, -P.yaw, 0);
  if (goalRing.visible) { const k = 1 + 0.12 * Math.sin(performance.now() / 180); goalRing.scale.set(k, k, k); }
  // pièce courante
  const r = roomAt(P.x, P.y, P.feet + 0.5);
  fill.intensity = r ? (r.lv === -1 ? 0.9 : 0.45) * (0.6 + 0.4 * (1 - sunI / 3.4)) : 0;
  if (r !== lastRoom) { lastRoom = r; preferFrom(r?.id || 'ext'); showToast(r ? `${r.n} · ${LVN[r.lv]}` : 'Jardin'); saveResume(); }
  cullVisit();
  // ombres recalculées seulement après un déplacement de plus de 2 m (ou une porte animée, voir la boucle)
  if (Math.hypot(P.x - shadowBox.cx, -P.y - shadowBox.cy) > 2 || shadowBox.size !== VS) { shadowBox = { cx: P.x, cy: -P.y, size: VS }; placeShadow(); }
}
// en visite, on ne dessine que ce qui peut se voir depuis le niveau courant
// trois états stables, avec hystérésis : 'up' (RDC, étage, dehors) · 'stair' (escalier de cave) · 'ss' (sous-sol)
let cullKey = '', nearSS = false;
const PIT = new Set(['hall', 'salon', 'couloir', 'wc', 'mezz']);
const CAVE = [9.4, 7.9, 11.4, 12.2];          // emprise de l'escalier de cave (plan)
const inCave = m => P.x > CAVE[0] - m && P.x < CAVE[2] + m && P.y > CAVE[1] - m && P.y < CAVE[3] + m;
let archBk = null, upperOn = false;
function cullVisit() {
  updateIndoor();
  let k = cullKey || (P.feet < -0.9 ? 'ss' : 'up');
  if (k === 'up') { if (P.feet < -0.3 && inCave(0)) k = 'stair'; else if (P.feet < -0.9) k = 'ss'; }
  else if (k === 'stair') { if (P.feet > -0.1) k = 'up'; else if (!inCave(0.3)) k = P.feet < -0.9 ? 'ss' : P.feet > -0.3 ? 'up' : 'stair'; }
  else if (k === 'ss') { if (P.feet > -0.3) k = 'up'; else if (inCave(0)) k = 'stair'; }
  // au RDC, près de la trémie : on laisse voir le haut de l'escalier de cave (hystérésis de 0,3 m)
  if (k === 'up') {
    // (toute l'entrée et les pièces ouvertes dessus : la trémie se voit de loin, sans cela on y voit le ciel ; seules la coque
    // de l'escalier et ses marches sont dessinées, les autres pièces du sous-sol restent masquées par le tri)
    const m = nearSS ? 0.3 : 0, n = PIT.has(lastRoom?.id) || (P.x > 9.2 - m && P.x < 11.6 + m && P.y > 6.8 - m && P.y < 12.2 + m && P.feet < 1.5);
    if (n !== nearSS) { nearSS = n; G.ss.visible = G.ceilSS.visible = n; }
  }
  if (k !== cullKey) setCull(k);
  // moitié haute de l'escalier : l'arche et la porte de la cuisine se voient, on réaffiche l'étage et le jardin (hystérésis de 0,15 m)
  if (k !== 'up') {
    const hi = P.feet > (upperOn ? -1.5 : -1.35);
    if (hi !== upperOn || G.et.visible !== hi || !!archBk?.visible === hi) { upperOn = hi; G.et.visible = G.roof.visible = G.ext.visible = sky.visible = hi; archBack(!hi); }
  } else { upperOn = false; if (archBk?.visible) archBack(false); }
}
function setCull(k) {
  const from = cullKey; cullKey = k;
  if (!k) { nearSS = false; indoorLM = false; sun.intensity = sunNow(); requestShadow(); return; }
  const up = k === 'up', below = k === 'ss';
  G.ss.visible = G.ceilSS.visible = !up || nearSS;
  G.rdc.visible = true;
  G.ceil0.visible = !below;
  G.et.visible = G.roof.visible = G.ext.visible = sky.visible = up;
  sun.intensity = sunNow();
  stars.visible = moon.visible = up && nightF > 0.02;
  // remontée : une seule mise à jour des ombres, 300 ms plus tard
  if (up && from && from !== 'up') { shadowHold = performance.now() + 300; shadowBox.size = -1; requestShadow(); }
}
// mobilier : en visite, seulement celui du niveau courant (et des pièces visibles d'un niveau à l'autre) à moins de ~12 m
const SEE = { salon: ['mezz'], hall: ['mezz'], couloir: ['mezz'], mezz: ['salon', 'hall', 'couloir'] };
let furnCulled = false, furnNext = 0;
const rectDist = (r, x, y) => Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - y, 0, y - r[3]));
// passe 4 : graphe des pièces reliées (baies, portes, pièces qui se touchent) pour ne garder que les voisines
let LINKS = null, inHere = false, lodNext = 0;
const DOORS = [], SEPARATED = new Set();
const isExteriorWin = op => op.k === 'win';
function buildLinks() {
  LINKS = new Map(ROOMS.map(r => [r.id, new Set()]));
  const link = (a, b) => { if (a && b && a !== b) { LINKS.get(a.id).add(b.id); LINKS.get(b.id).add(a.id); } };
  for (const op of OPENINGS) {
    const z = LVZ[op.lv] + 1, [x, y] = op.ax === 'x' ? [op.a, op.c] : [op.c, op.a], [dx, dy] = op.ax === 'x' ? [0, 0.45] : [0.45, 0];
    const ra = roomAt(x - dx, y - dy, z), rb = roomAt(x + dx, y + dy, z);
    link(ra, rb);
    if (op.frame && ra && rb && !isExterior(op)) DOORS.push({ g: op.frame, a: ra.id, b: rb.id });   // baies intérieures
    // baies extérieures ouvrantes : dessinées avec leur pièce (les fenêtres fixes sont déjà fusionnées par façade)
    else if (op.frame && (ra || rb) && op.frame.children.length && op.frame.parent && !isExteriorWin(op)) { const r = (ra || rb).id; DOORS.push({ g: op.frame, a: r, b: r, ext: true }); }
  }
  // pièces qui se touchent sur au moins 0,6 m : gardées si un mur manque entre elles (skip) ou si une troisième pièce les relie
  // par des baies (vue en enfilade) ; deux pièces séparées par un mur plein ne se dessinent pas l'une l'autre
  const byDoor = new Map([...LINKS].map(([k, v]) => [k, new Set(v)]));
  const joined = (a, b) => a.skip || b.skip || [...byDoor.get(a.id)].some(m => byDoor.get(m).has(b.id));
  for (const a of ROOMS) for (const b of ROOMS) if (a !== b && a.lv === b.lv) {
    const ox = Math.min(a.r[2], b.r[2]) - Math.max(a.r[0], b.r[0]), oy = Math.min(a.r[3], b.r[3]) - Math.max(a.r[1], b.r[1]);
    if (((ox > 0.6 && oy > -0.5) || (oy > 0.6 && ox > -0.5)) && !byDoor.get(a.id).has(b.id)) { if (joined(a, b)) link(a, b); else SEPARATED.add([a.id, b.id].sort().join('/')); }
  }
  // d'un niveau à l'autre : trémies (escalier, vide sur séjour)
  const over = (h, r) => Math.min(h[2], r[2]) > Math.max(h[0], r[0]) && Math.min(h[3], r[3]) > Math.max(h[1], r[1]);
  for (const a of ROOMS) for (const h of [...(a.holes || []), ...(a.ceilHoles || [])]) for (const b of ROOMS) if (Math.abs(a.lv - b.lv) === 1 && over(h, b.r)) link(a, b);
  for (const [a, l] of Object.entries(SEE)) for (const b of l) link(ROOM[a], ROOM[b]);
}
// coque des pièces (murs intérieurs, sol, plafond) : seulement les pièces visibles depuis la pièce courante
let shellCut = false;
function setShells(vis) {
  for (const r of ROOMS) { const v = !vis || vis.has(r.id); if (r.g.visible !== v) r.g.visible = r.gUp.visible = r.gCeil.visible = v; }
  for (const d of DOORS) { const v = !vis || vis.has(d.a) || vis.has(d.b); if (d.g.visible !== v) d.g.visible = v; }
  for (const g of Object.values(FIXED)) g.visible = !vis || vis.size > 0;      // boiseries : masquées seulement de très loin
  shellCut = !!vis;
}
// ordre de chargement des modèles : la pièce, ses voisines, puis (visite guidée) les pièces des prochains arrêts
function preferFrom(id, next = []) {
  if (!LINKS) buildLinks();
  MODELS.prefer = [...new Set([id, ...next, ...(LINKS.get(id) || []), ...next.flatMap(n => [...(LINKS.get(n) || [])])])];
}
// arrivée directe dans une pièce dont les meubles ne sont pas encore là : l'image reste noire jusqu'à ce qu'ils soient tous
// en place (8 s au plus), pour qu'aucun meuble n'apparaisse sous les yeux
let waitN = 0;
function waitRoom(id) {
  if (state.tour || !MODELS.pending(id)) return;
  const n = ++waitN, el = $('fade'), t0 = performance.now(); let ok = 0;
  el.style.transition = 'none'; el.style.opacity = 1;
  const tick = () => {
    if (n !== waitN) return;
    if (!MODELS.pending(id)) ok++;
    if (state.tour || state.mode !== 'visit' || ok > 3 || performance.now() - t0 > 8000) { el.style.transition = state.tour ? 'none' : 'opacity .5s'; if (!state.tour) el.style.opacity = 0; setTimeout(() => { if (n === waitN) el.style.transition = ''; }, 600); return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
// petits objets décoratifs (rayon < 0,35 m) : toujours affichés dans la pièce où l'on est ; dans les pièces voisines,
// masqués au-delà de 10 m
const DETAIL = [], DETAIL_D = 10;
let detailN = -1;
function collectDetails() {
  DETAIL.length = 0; const bb = new THREE.Box3(), sp = new THREE.Sphere();
  for (const r of ROOMS) r.fg.traverse(o => {
    if (!o.userData.glb || o.parent?.userData.glb) return;
    bb.setFromObject(o); if (bb.isEmpty()) return; bb.getBoundingSphere(sp);
    if (sp.radius < 0.35) DETAIL.push({ o, p: sp.center.clone(), r: sp.radius, room: r.id });
  });
  detailN = MODELS.done;
}
function cullDetails(c, here) {
  if (detailN !== MODELS.done) collectDetails();
  for (const d of DETAIL) { const v = d.room === here || d.p.distanceTo(c) - d.r < DETAIL_D; if (d.o.visible !== v) d.o.visible = v; }
}
// de loin (plus de 7 m de la maison), l'intérieur n'est qu'une masse sombre derrière les vitres : un seul objet
// remplace les cloisons, plafonds et portes intérieures (environ 250 appels de dessin)
const NONE = new Set();
function buildFarShell() {
  const gs = [];
  for (const r of ROOMS) if (r.lv >= 0) {
    const [a, b, c, d] = r.r, h = r.lv ? 1.95 : 2.6, m = r.lv ? 1.5 : 1.0, g = new THREE.BoxGeometry(Math.max(0.5, c - a - m), h, Math.max(0.5, d - b - m));
    g.translate((a + c) / 2, LVZ[r.lv] + h / 2 + 0.02, -(b + d) / 2); gs.push(g);
  }
  const N = gs.map(g => g.toNonIndexed()), n = N.reduce((s, g) => s + g.attributes.position.count, 0), P = new Float32Array(n * 3), Q = new Float32Array(n * 3); let k = 0;
  for (const g of N) { P.set(g.attributes.position.array, k); Q.set(g.attributes.normal.array, k); k += g.attributes.position.count * 3; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3));
  farShell = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x2c2722, emissive: 0xffb872, emissiveIntensity: 0, roughness: 1, envMapIntensity: 0.2 })); farShell.name = 'interieur-lointain'; farShell.visible = false; scene.add(farShell);
}
// vue de loin : portes extérieures figées dans leur position actuelle, un objet par matériau, sans la petite quincaillerie
let farDoors = null;
function buildFarDoors() {
  if (farDoors) { farDoors.traverse(o => { if (!o.userData.shared) o.geometry?.dispose(); }); scene.remove(farDoors); }
  farDoors = new THREE.Group(); farDoors.name = 'portes-lointaines'; const sz = new THREE.Vector3(), bk = new Map();
  if (!LINKS) buildLinks();
  for (const d of DOORS) if (d.ext) { d.g.updateWorldMatrix(true, true); d.g.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh) return; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); if (Math.max(...g.boundingBox.getSize(sz).toArray()) < 0.25) return;
    if (Array.isArray(o.material)) { const c = new THREE.Mesh(g, o.material); c.matrixAutoUpdate = false; c.matrix.copy(o.matrixWorld); c.receiveShadow = true; c.userData.shared = true; farDoors.add(c); return; }
    (bk.get(o.material) || bk.set(o.material, []).get(o.material)).push(o);
  }); }
  for (const [m, L] of bk) { const t = new THREE.Group(); for (const o of L) { const c = new THREE.Mesh(o.geometry, m); c.matrixAutoUpdate = false; c.matrix.copy(o.matrixWorld); t.add(c); } compact(t); t.children.forEach(c => { c.renderOrder = L[0].renderOrder; c.castShadow = false; }); farDoors.add(t); }
  scene.add(farDoors);
}
function cullFurniture() {
  const c = camera.position, x = c.x, y = -c.z, feet = c.y - 1.62;
  const lvs = new Set();
  if (cullKey === 'ss') lvs.add(-1);
  else if (cullKey === 'stair') { lvs.add(-1); lvs.add(0); }
  else if (feet > 2.4) lvs.add(1);
  else { lvs.add(0); if (feet > 0.3 || (x > 9.4 && x < 11.4 && y > 7 && y < 12)) lvs.add(1); }   // escalier principal
  const here = roomAt(x, y, feet + 0.5), extra = new Set(here ? SEE[here.id] || [] : []);
  const outside = !here && feet > -0.5;
  // à l'intérieur : la pièce, ses voisines directes et les vues ouvertes (SEE) ; ailleurs, règle de distance
  if (PERF4 && here) { if (!LINKS) buildLinks(); for (const id of LINKS.get(here.id)) extra.add(id); extra.add(here.id); }
  if (here && PIT.has(here.id)) extra.add('escalier');
  if (here?.id === 'escalier' && upperOn) { extra.add('hall'); for (const id of [...(LINKS?.get('hall') || []), ...SEE.hall]) extra.add(id); }      // haut de l'escalier de cave : mêmes pièces que depuis l'entrée
  caveBack(cullKey !== 'ss' && cullKey !== 'stair' && !extra.has('cave'));
  const strict = PERF4 && !!here;
  // à l'intérieur, le jardin ne se voit que par les fenêtres : imposteurs d'oliviers dès 14 m, petites plantes coupées plus tôt
  if (inHere !== !!here) { inHere = !!here; MODELS.impD = inHere ? 14 : undefined; MODELS.updateLOD?.(true, c); }
  const away = PERF4 && outside && cullKey !== 'ss' && farShell && rectDist([-10, 0, 31, 12], x, y) > 7 && c.y < 9;
  if (farShell && farShell.visible !== !!away) farShell.visible = !!away;
  if (away && !farDoors?.visible) { buildFarDoors(); } if (farDoors && farDoors.visible !== !!away) farDoors.visible = !!away;
  if (away) setShells(NONE); else if (strict) setShells(extra); else if (shellCut) setShells(null);
  for (const r of ROOMS) {
    const d = rectDist(r.r, x, y);
    const v = extra.has(r.id) || (!strict && !away && lvs.has(r.lv) && d < 12 && !(outside && r.lv !== 0) && c.y < 9);
    if (r.fg.visible !== v) r.fg.visible = v;
  }
  if (PERF4) cullDetails(c, here?.id);
  furnCulled = true;
}
// fond sombre derrière l'arche de la cave, tant que la cave n'est pas dessinée (vue plongeante depuis l'entrée)
let caveBk = null;
function caveBack(on) {
  if (!caveBk) { const o = OPENINGS.find(o => o.lv === -1 && o.ax === 'y' && Math.abs(o.c - 11.2) < 0.05); if (!o) return; caveBk = new THREE.Mesh(new THREE.PlaneGeometry(o.w + 0.4, o.h + 0.4), new THREE.MeshBasicMaterial({ color: 0x1d1712 })); caveBk.rotation.y = -Math.PI / 2; caveBk.position.set(11.33, LVZ[-1] + o.h / 2, -o.a); scene.add(caveBk); }
  if (caveBk.visible !== on) caveBk.visible = on;
}
// en bas de l'escalier de cave, l'étage et le jardin sont coupés : l'arche du salon, vue d'en dessous, donnait sur du noir
function archBack(on) {
  if (!archBk && on) { const o = OPENINGS.find(o => o.lv === 0 && o.ax === 'x' && o.c === 7 && o.k === 'open'); if (!o) return; archBk = new THREE.Mesh(new THREE.PlaneGeometry(o.w + 0.3, o.h + 0.3), new THREE.MeshBasicMaterial({ color: 0xa39a8c })); archBk.rotation.y = Math.PI; archBk.position.set(o.a, o.h / 2, -6.8); scene.add(archBk); }
  if (archBk) archBk.visible = on;
}
function showAllFurniture() { if (archBk) archBk.visible = false; if (caveBk) caveBk.visible = false; for (const r of ROOMS) r.fg.visible = true; for (const d of DETAIL) d.o.visible = true; if (shellCut) setShells(null); if (farShell) farShell.visible = false; if (farDoors) farDoors.visible = false; furnCulled = false; }
function showToast(t) { const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 1800); }

// ---------- entrées ----------
const KM = { KeyW: 'f', KeyZ: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyQ: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr', ShiftLeft: 'run', ShiftRight: 'run' };
const SPK = { Digit1: 0.5, Digit2: 1, Digit3: 2, Numpad1: 0.5, Numpad2: 1, Numpad3: 2 };
addEventListener('keydown', e => { if (e.target.closest('input,select,textarea')) return;
  if (state.tour) { if (e.code === 'Space') { tour.setPaused(!tour.state.paused); e.preventDefault(); } if (e.code === 'Escape') tour.stop(); return; }
  if (SPK[e.code] && !e.repeat) setSpeed(SPK[e.code], true); const k = KM[e.code]; if (k) { keys[k] = true; if (state.mode === 'visit') e.preventDefault(); } if (e.code === 'KeyE' && state.mode === 'visit') interactAt(innerWidth / 2, innerHeight / 2); });
addEventListener('keyup', e => { const k = KM[e.code]; if (k) keys[k] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
const cv = renderer.domElement;
let drag = null;
cv.addEventListener('pointerdown', e => { if (state.tour) { drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), tour: true }; return; } drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() }; if (state.mode === 'visit') cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => {
  if (!drag || drag.id !== e.pointerId) return;
  if (state.mode === 'visit' && !drag.tour) {
    const k = e.pointerType === 'mouse' ? 0.0034 : 0.0055;
    nav.look.yaw += (e.clientX - drag.x) * k;
    nav.look.pitch = Math.max(-1.3 - P.pitch, Math.min(1.3 - P.pitch, nav.look.pitch - (e.clientY - drag.y) * k));
  }
  drag.x = e.clientX; drag.y = e.clientY;
});
cv.addEventListener('pointerup', e => {
  if (!drag || drag.id !== e.pointerId) return;
  const moved = Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy), dtp = performance.now() - drag.t;
  const wasTour = drag.tour; drag = null;
  if (moved < 7 && dtp < 400) { if (wasTour) { if (state.tour) tour.setPaused(!tour.state.paused); } else interactAt(e.clientX, e.clientY); }
});
cv.addEventListener('pointercancel', () => { drag = null; });
// joystick
const jz = $('joy'), jk = $('knob');
let jid = null;
jz.addEventListener('pointerdown', e => { jid = e.pointerId; jz.setPointerCapture(jid); joyMove(e); e.preventDefault(); });
jz.addEventListener('pointermove', e => { if (e.pointerId === jid) joyMove(e); });
const joyEnd = e => { if (e.pointerId !== jid) return; jid = null; joy.x = joy.y = 0; jk.style.transform = ''; };
jz.addEventListener('pointerup', joyEnd); jz.addEventListener('pointercancel', joyEnd);
function joyMove(e) {
  const b = jz.getBoundingClientRect(), R0 = b.width / 2;
  let dx = e.clientX - b.left - R0, dy = e.clientY - b.top - R0; const d = Math.hypot(dx, dy);
  if (d > R0) { dx *= R0 / d; dy *= R0 / d; }
  jk.style.transform = `translate(${dx}px,${dy}px)`;
  joy.x = dx / R0; joy.y = -dy / R0;
  keys.run = d > R0 * 0.92;
}

// ---------- clic : interactions et sélection ----------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function visibleChain(o) { while (o) { if (!o.visible) return false; o = o.parent; } return true; }
function interactAt(x, y) {
  ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  ray.far = state.mode === 'visit' ? 15 : 300;
  const hits = ray.intersectObjects([G.ss, G.rdc, G.et, G.ext, G.roof], true).filter(h => visibleChain(h.object) && !(h.object.material?.transparent && h.object.material.opacity < 0.3 && !h.object.userData.interact));
  const h = hits[0]; if (!h) return;
  if (h.object.userData.interact) { if (state.mode === 'visit' && h.distance > 7) return; h.object.userData.interact(); requestShadow(); showToast(h.object.userData.label || ''); }
  else if (state.mode === 'visit') walkTo(h);
  else if (state.mode === 'orbit') {
    // double usage : un clic sur une pièce en vue maquette propose d'y entrer
    const p = h.point, r = roomAt(p.x, -p.z, p.y + 0.3);
    if (r && state.level !== 'all') teleport(r);
  }
}

const nrm = new THREE.Vector3();
function walkTo(h) {
  if (!h.face) return;
  nrm.copy(h.face.normal).transformDirection(h.object.matrixWorld);
  if (nrm.y < 0.75) return;                                  // pas un sol
  const x = h.point.x, y = -h.point.z;
  if (Math.abs(h.point.y - P.feet) > 0.3) return;            // autre niveau (table, marche…)
  if (Math.hypot(x - P.x, y - P.y) > 15 || Math.hypot(x - P.x, y - P.y) < 0.3) return;
  const fz = floorAt(x, y, P.feet); if (fz === null || Math.abs(fz - P.feet) > 0.3) return;
  nav.goal = { x, y, t: 0, tmax: Math.hypot(x - P.x, y - P.y) / (1.8 * nav.speed) * 2.5 + 2 };
  goalRing.position.set(x, h.point.y + 0.015, -y); goalRing.visible = true;
}

// ---------- caméras de surveillance (images fixes) ----------
// rendues une fois pendant le chargement, puis une vue toutes les 5 s seulement dans la salle de garde
// (jamais dans l'escalier ni pendant la visite guidée) ; les oliviers détaillés (calque 2) n'y sont jamais rendus
const feeds = [];
function setupFeeds() {
  CAMS.forEach((c, i) => {
    const k = i ? 1 : 2, rt = new THREE.WebGLRenderTarget(320 * k, 180 * k, { type: THREE.HalfFloatType });
    const cam = new THREE.PerspectiveCamera(c.fov, 16 / 9, 0.1, 400);
    cam.position.set(c.p[0], c.p[2], -c.p[1]); cam.lookAt(c.t[0], c.t[2], -c.t[1]); cam.updateMatrixWorld();
    feeds.push({ rt, cam, n: 0, key: '' });
  });
  FX.screens.forEach(s => { s.material = new THREE.MeshBasicMaterial({ map: feeds[s.userData.cam || 0].rt.texture }); });
}
let frame = 0, feedT = 0;
function renderFeedSet(list) {
  const cut = shellCut; if (cut) setShells(null); if (farShell) farShell.visible = false; if (farDoors) farDoors.visible = false; // la façade entière, même quand le tri par pièce l'a masquée
  const keys = ['ext', 'et', 'roof', 'rdc', 'ceil0'], vis = keys.map(k => G[k].visible), sv = sky.visible, ssv = G.ss.visible, csv = G.ceilSS.visible;
  for (const k of keys) G[k].visible = true; sky.visible = true; G.ss.visible = G.ceilSS.visible = false;
  FX.screens.forEach(m => m.visible = false);
  for (const f of list) { renderer.setRenderTarget(f.rt); renderer.render(scene, f.cam); f.n++; }
  FX.screens.forEach(m => m.visible = true);
  keys.forEach((k, i) => G[k].visible = vis[i]); sky.visible = sv; G.ss.visible = ssv; G.ceilSS.visible = csv;
  renderer.setRenderTarget(null);
  if (cut) cullFurniture();
}
// images fixes : recalculées une seule fois chacune en salle de garde, si l'heure a changé ou si des modèles sont arrivés depuis
function renderFeeds(dt) {
  if (!feeds.length || state.tour || state.mode !== 'visit' || cullKey !== 'ss' || lastRoom?.id !== 'garde') { feedT = 0; return; }
  feedT += dt; if (feedT < 0.25) return; feedT = 0;
  const key = cfg.hour.toFixed(1) + '|' + MODELS.done, f = feeds.find(q => q.key !== key);
  if (f) { f.key = key; renderFeedSet([f]); }
}

// ---------- préchauffage : shaders, textures, sous-sol ----------
// rugosité texturée pour tous les matériaux unis (aucune surface parfaitement lisse, traces et usure légères)
function roughAll(root) {
  root.traverse(o => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m || !(m.isMeshStandardMaterial) || m.roughnessMap || m.transparent || !T.roughNoise) continue;
      if (m.emissiveIntensity > 0.5 && m.emissive?.getHex()) continue;
      if (!o.geometry?.attributes.uv) continue;
      m.roughnessMap = T.roughNoise; m.needsUpdate = true;
    }
  });
}
async function warmUp() {
  roughAll(scene);
  hookTree(scene);
  const keys = Object.keys(G), vis = keys.map(k => G[k].visible);
  for (const k of keys) G[k].visible = true; sky.visible = stars.visible = moon.visible = true;
  const t0 = performance.now();
  try { await renderer.compileAsync(scene, camera); } catch (e) { renderer.compile(scene, camera); }
  // images des caméras de surveillance (une seule fois)
  renderFeedSet(feeds);
  // vues de l'escalier de cave et du sous-sol, masquées par l'écran de chargement (envoi des textures au GPU)
  const cp = camera.position.clone(), cq = camera.quaternion.clone();
  for (const k of ['et', 'roof', 'ext']) G[k].visible = false; sky.visible = stars.visible = moon.visible = false;
  for (const [x, y, z, yaw] of [[10.4, 8.6, -0.6 + 1.62, 0], [15.8, 9.6, -2.8 + 1.62, 55], [22, 4, -2.8 + 1.62, 270]]) {
    camera.position.set(x, z, -y); camera.rotation.set(-0.1, -yaw * D2R, 0); camera.updateMatrixWorld();
    renderer.render(scene, camera);
  }
  camera.position.copy(cp); camera.quaternion.copy(cq);
  keys.forEach((k, i) => G[k].visible = vis[i]); sky.visible = true; stars.visible = moon.visible = nightF > 0.02;
  applyLevels();
  console.info(`Préchauffage du rendu : ${(performance.now() - t0).toFixed(0)} ms, ${renderer.info.programs.length} programmes`);
  // les modèles 3D arrivent ensuite : leurs shaders sont compilés en tâche de fond quand ils sont tous là
  const wait = () => { if (MODELS.done < MODELS.total) return setTimeout(wait, 500); setupContact(); compileHidden(); requestShadow(); };
  wait();
}
function compileHidden() {
  const keys = Object.keys(G), vis = keys.map(k => G[k].visible), fv = ROOMS.map(r => r.fg.visible);
  for (const k of keys) G[k].visible = true; for (const r of ROOMS) r.fg.visible = true;
  const p = renderer.compileAsync(scene, camera).catch(() => { });
  // variantes « rendu vers texture » des caméras de surveillance (sans tone mapping)
  if (feeds.length) { renderer.setRenderTarget(feeds[0].rt); renderer.compileAsync(scene, feeds[0].cam).catch(() => { }); renderer.setRenderTarget(null); }
  keys.forEach((k, i) => G[k].visible = vis[i]); ROOMS.forEach((r, i) => r.fg.visible = fv[i]);
  return p;
}

// ---------- filet de sécurité : perte du contexte WebGL (iOS) ----------
function saveResume(lost) {
  try {
    const d = { room: lastRoom?.id || null, x: P.x, y: P.y, feet: P.feet, yaw: P.yaw, visit: state.mode === 'visit' || state.tour, lost: !!lost };
    sessionStorage.setItem(KEY + '-resume', JSON.stringify(d));
  } catch (e) { }
}
function resumeAfterLoss() {
  let d = null; try { d = JSON.parse(sessionStorage.getItem(KEY + '-resume') || 'null'); } catch (e) { }
  if (!d || !d.lost) return false;
  try { sessionStorage.setItem(KEY + '-resume', JSON.stringify({ ...d, lost: false })); } catch (e) { }
  if (!d.visit) return true;
  if (d.room && ROOM[d.room]) teleport(ROOM[d.room]);
  else if (Number.isFinite(d.x) && Math.abs(d.feet) < 0.2) { Object.assign(P, { x: d.x, y: d.y, feet: 0, yaw: d.yaw || 0, pitch: -0.05 }); setMode('visit'); }
  setTimeout(() => showToast('La 3D a été rechargée'), 900);
  return true;
}
renderer.domElement.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  saveResume(true);
  const el = document.createElement('div'); el.id = 'lost'; el.textContent = 'Rechargement de la 3D…'; document.body.appendChild(el);
  setTimeout(() => location.reload(), 1200);
}, false);

// ---------- mini-plan ----------
const mm = $('mini'), mx = mm.getContext('2d');
function drawMini() {
  const W = mm.width = mm.clientWidth * devicePixelRatio, H = mm.height = mm.clientHeight * devicePixelRatio;
  mx.clearRect(0, 0, W, H);
  const inside = P.x > -10.5 && P.x < 31.5 && P.y > -0.5 && P.y < 12.5;
  const b = inside ? [-10.5, -0.6, 31.5, 12.6] : [-30, -32, 45, 42];
  const sc = Math.min(W / (b[2] - b[0]), H / (b[3] - b[1])) * 0.94, ox = (W - (b[2] - b[0]) * sc) / 2, oy = (H - (b[3] - b[1]) * sc) / 2;
  const X = x => ox + (x - b[0]) * sc, Y = y => H - oy - (y - b[1]) * sc;
  const lv = P.feet < -1 ? -1 : P.feet > 2.5 ? 1 : 0;
  mx.lineWidth = 1 * devicePixelRatio;
  if (!inside) {
    mx.fillStyle = '#9aa77a'; mx.fillRect(X(-30), Y(42), 75 * sc, 74 * sc);
    mx.fillStyle = '#d9cfbf'; mx.fillRect(X(-10), Y(12), 41 * sc, 12 * sc);
    mx.fillStyle = '#5fc6cf'; mx.fillRect(X(14), Y(-10), 12 * sc, 6 * sc);
  }
  for (const r of ROOMS) {
    if (r.lv !== lv && inside) continue; if (!inside && r.lv !== 0) continue;
    const [x0, y0, x1, y1] = r.r;
    mx.fillStyle = r === lastRoom ? '#d9cbb4' : 'rgba(255,255,255,0.7)';
    mx.fillRect(X(x0), Y(y1), (x1 - x0) * sc, (y1 - y0) * sc);
    mx.strokeStyle = 'rgba(29,27,24,0.55)'; mx.strokeRect(X(x0), Y(y1), (x1 - x0) * sc, (y1 - y0) * sc);
  }
  const px = X(P.x), py = Y(P.y);
  mx.save(); mx.translate(px, py); mx.rotate(P.yaw);
  mx.fillStyle = '#6f7a4f'; mx.beginPath(); mx.moveTo(0, -9 * devicePixelRatio); mx.lineTo(6 * devicePixelRatio, 6 * devicePixelRatio); mx.lineTo(-6 * devicePixelRatio, 6 * devicePixelRatio); mx.closePath(); mx.fill();
  mx.restore();
}

// ---------- visite guidée ----------
let pendingTour = URLP.get('tour') === '1';
let aheadKey = '';
const tour = createTour({
  camera, INTER, ANIM,
  getHour: () => cfg.hour,
  setHour: (h, regen) => { setHour(h, regen); $('hour').value = h; },
  regenEnv: () => regenEnvMap(),
  caption: (t, i, n) => {
    const el = $('tourCap'); el.classList.remove('show'); void el.offsetWidth;
    el.textContent = '';
    if (i) { const c = document.createElement('span'); c.className = 'cnt'; c.textContent = `${String(i).padStart(2, '0')} / ${n}`; el.append(c); }
    const m = document.createElement('span'); m.className = 'nm'; m.textContent = t; el.append(m);
    el.classList.add('show');
  },
  fade: a => { $('fade').style.opacity = a.toFixed(3); },
  progress: f => { $('tourProg').firstElementChild.style.width = (f * 100).toFixed(1) + '%'; },
  onShadow: () => requestShadow(),
  // arrêts à venir (points de vue, repère plan) : leurs pièces se chargent en priorité ; vrai si la première est prête
  ahead: L => {
    const ids = [...new Set(L.map(p => roomAt(p[0], p[1], p[2])?.id || 'ext'))];
    const k = ids.join(); if (k !== aheadKey) { aheadKey = k; preferFrom(ids[0], ids.slice(1)); }
    return !MODELS.pending(ids[0]);
  },
  onStart: () => {
    if (state.mode !== 'visit') setMode('visit'); else { resetNav(); closeSheets(); }
    state.tour = true; document.body.classList.add('tour');
    tourFov.h = -1;   // grand angle calculé à la première image
    const pb = $('tourPause'); pb.innerHTML = ICONS.pause + '<span class="lb">Pause</span>'; pb.setAttribute('aria-label', 'Pause'); pb.hidden = false; $('tourAgain').hidden = true; $('tourSkip').hidden = false;
  },
  onStop: () => {
    state.tour = false; document.body.classList.remove('tour'); $('fade').style.opacity = 0;
    // on reste en visite si la caméra est près d'un sol, sinon retour à la vue maquette
    const c = camera.position, x = c.x, y = -c.z, feet = c.y - 1.62, fz = floorAt(x, y, feet + 0.3);
    if (fz !== null && Math.abs(fz - feet) < 0.5) {
      const d = new THREE.Vector3(); camera.getWorldDirection(d);
      Object.assign(P, { x, y, feet: fz, yaw: Math.atan2(d.x, -d.z), pitch: Math.asin(Math.max(-1, Math.min(1, d.y))) });
      setMode('visit');
    } else { setMode('orbit'); setOrbitView('ext'); }
  },
  onPause: p => { const b = $('tourPause'); b.innerHTML = (p ? ICONS.play : ICONS.pause) + `<span class="lb">${p ? 'Reprendre' : 'Pause'}</span>`; b.setAttribute('aria-label', p ? 'Reprendre' : 'Pause'); document.body.classList.toggle('tour-paused', p); },
  onEnd: () => { $('tourPause').hidden = true; $('tourSkip').hidden = true; $('tourAgain').hidden = false; document.body.classList.add('tour-paused'); },
});
// grand angle de la visite guidée : champ HORIZONTAL fixé (95° dedans, 75° dehors, l'équivalent du « ×0,5 »),
// champ vertical déduit du format de l'écran et plafonné à 110° ; passage dedans/dehors en douceur (~0,8 s)
const tourFov = { h: -1 };
function setTourFov(dt, inside) {
  const want = inside ? 95 : 75;
  tourFov.h = tourFov.h < 0 ? want : tourFov.h + (want - tourFov.h) * (1 - Math.exp(-dt / 0.27));
  const v = Math.min(110, 2 * Math.atan(Math.tan(tourFov.h * D2R / 2) / camera.aspect) / D2R);
  if (Math.abs(v - camera.fov) > 0.01) { camera.fov = v; camera.updateProjectionMatrix(); }
}
// mini-plan de la visite guidée : murs du niveau courant (SEGS), position et cône du regard
const tmap = $('tmap'), tmx = tmap.getContext('2d');
const SEG_LV = { '-1': [], 0: [], 1: [] };
function buildSegLv() { for (const lv of [-1, 0, 1]) { const z = LVZ[lv] + 1.2; SEG_LV[lv] = SEGS.filter(s => s.on === undefined && s.z0 <= z && s.z1 >= z); } }
function drawTourMap() {
  if (!SEG_LV[0].length) buildSegLv();
  const dpr = Math.min(2, devicePixelRatio), W = tmap.clientWidth * dpr, H = tmap.clientHeight * dpr;
  if (tmap.width !== W || tmap.height !== H) { tmap.width = W; tmap.height = H; }
  tmx.clearRect(0, 0, W, H);
  const lv = P.feet < -1 ? -1 : P.feet > 2.5 ? 1 : 0, inside = P.x > -10.6 && P.x < 31.6 && P.y > -0.7 && P.y < 12.7;
  // dedans : la maison ; dehors : la maison et le jardin sud (piscine)
  const b = inside ? [-10.8, -1, 31.8, 13] : [-12, -21, 34, 14];
  const sc = Math.min(W / (b[2] - b[0]), H / (b[3] - b[1])), ox = (W - (b[2] - b[0]) * sc) / 2, oy = (H - (b[3] - b[1]) * sc) / 2;
  const X = x => ox + (x - b[0]) * sc, Y = y => H - oy - (y - b[1]) * sc;
  // pièces du niveau (fond), pièce courante un peu plus claire
  for (const r of ROOMS) {
    if (r.lv !== (inside ? lv : 0)) continue;
    const [x0, y0, x1, y1] = r.r;
    tmx.fillStyle = r === lastRoom ? 'rgba(217,203,180,0.95)' : 'rgba(255,255,255,0.55)';
    tmx.fillRect(X(x0), Y(y1), (x1 - x0) * sc, (y1 - y0) * sc);
  }
  if (!inside) { tmx.fillStyle = 'rgba(200,225,232,0.8)'; tmx.fillRect(X(14), Y(-10), 12 * sc, 6 * sc); }
  tmx.strokeStyle = 'rgba(70,68,64,0.85)'; tmx.lineWidth = Math.max(1, 1.1 * dpr); tmx.lineCap = 'round';
  tmx.beginPath();
  for (const s of SEG_LV[inside ? lv : 0]) { tmx.moveTo(X(s.x0), Y(s.y0)); tmx.lineTo(X(s.x1), Y(s.y1)); }
  tmx.stroke();
  // cône du regard (champ horizontal réel) et point
  const px = X(P.x), py = Y(P.y), d = new THREE.Vector3(); camera.getWorldDirection(d);
  const a = Math.atan2(-d.z, d.x), half = Math.atan(Math.tan(camera.fov * D2R / 2) * camera.aspect), R0 = 26 * dpr;
  const g = tmx.createRadialGradient(px, py, 0, px, py, R0); g.addColorStop(0, 'rgba(40,40,40,0.35)'); g.addColorStop(1, 'rgba(40,40,40,0)');
  tmx.fillStyle = g; tmx.beginPath(); tmx.moveTo(px, py); tmx.arc(px, py, R0, -a - half, -a + half); tmx.closePath(); tmx.fill();
  tmx.fillStyle = '#6f7a4f'; tmx.beginPath(); tmx.arc(px, py, 3.2 * dpr, 0, Math.PI * 2); tmx.fill();
  tmx.strokeStyle = '#fff'; tmx.lineWidth = 1.4 * dpr; tmx.stroke();
}
function tourFrame(dt) {
  tour.update(dt);
  const c = camera.position;
  P.x = c.x; P.y = -c.z; P.feet = c.y - 1.62;
  const r = roomAt(P.x, P.y, P.feet + 0.5);
  setTourFov(dt, !!r);
  if (frame % 3 === 0) drawTourMap();
  fill.intensity = r ? (r.lv === -1 ? 0.9 : 0.45) * (0.6 + 0.4 * (1 - sunI / 3.4)) : 0;
  lastRoom = r;
  cullVisit();
  const high = c.y > 7, size = high ? 46 : VS;
  // une seule taille de carte d'ombres pendant toute la visite sur mobile (pas de réallocation en vol)
  setShadowRes(high && !isTouch ? SHADOW_ORBIT : SHADOW_VISIT);
  if (Math.hypot(c.x - shadowBox.cx, c.z - shadowBox.cy) > (high ? 12 : 2) || shadowBox.size !== size) { shadowBox = { cx: c.x, cy: c.z, size }; placeShadow(); }
}

// ---------- intro vitrine ----------
let vitHour = 17.5;
const vit = createVitrine({
  camera, LOOK,
  setClay,
  setShot: S => {
    if (S.kind === 'in') { if (state.mode !== 'visit') setMode('visit'); }
    else {
      if (state.mode !== 'orbit') setMode('orbit');
      orbit.enabled = false;
      state.level = S.kind === 'maq' ? 'rdc' : 'all'; state.roof = S.kind !== 'maq'; applyLevels();
      sky.visible = clayNow < 0.5;
    }
    document.body.classList.toggle('vit-light', S.kind === 'maq');
    if (Math.abs(cfg.hour - S.hour) > 0.01) setHour(S.hour);
  },
  place: (p, S) => {
    if (S.kind === 'in') {
      P.x = p[0]; P.y = p[1]; P.feet = p[2] - 1.62;
      const r = roomAt(P.x, P.y, P.feet + 0.5);
      fill.intensity = r ? (r.lv === -1 ? 0.9 : 0.45) * (0.6 + 0.4 * (1 - sunI / 3.4)) : 0;
      lastRoom = r; cullVisit();
      if (Math.hypot(P.x - shadowBox.cx, -P.y - shadowBox.cy) > 2 || shadowBox.size !== VS) { shadowBox = { cx: P.x, cy: -P.y, size: VS }; placeShadow(); }
    } else {
      // ombres : cadrage serré autour de ce que l'on regarde (plus fin qu'en vue maquette)
      const l = S.b[1], size = S.kind === 'maq' ? 26 : S.id === 'hero' || S.id === 'fin' ? 30 : 12;
      const cx = S.kind === 'maq' ? l[0] : (p[0] + l[0]) / 2, cy = S.kind === 'maq' ? l[1] : (p[1] + l[1]) / 2;
      followShadow(cx, -cy, size);
    }
  },
});
function startVitrine() {
  if (state.tour) tour.stop();
  closeSheets(); cancelGoal();
  if (!state.vit) vitHour = cfg.hour;
  state.vit = true; vit.start();
}
function exitVitrine(next) {
  if (!state.vit) return;
  state.vit = false; vit.stop(); setClay(0);
  document.body.classList.remove('vit-light');
  state.roof = true; $('roofBtn').setAttribute('aria-pressed', false); $('roofBtn').setAttribute('aria-label', 'Retirer le toit'); $('roofBtn').title = 'Retirer le toit';
  orbit.enabled = true;
  setHour(vitHour); $('hour').value = vitHour;
  if (next === 'visit') teleport(ROOM.salon);
  else if (next === 'tour') tour.start();
  else { setMode('orbit'); setOrbitView('ext'); }
}

// ---------- boucle ----------
const clock = new THREE.Clock();
function loop() {
  requestAnimationFrame(loop);
  if (DBG.pause) return;                  // tests sans rendu
  const dt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime;
  frame++;
  const vMoved = state.vit ? vit.frame(dt) : false;
  updateExposure(dt); updateProbe(dt);
  if (bokeh) { bokeh.enabled = !!state.tour && fxCut < 2; if (state.tour) bokeh.uniforms.focus.value = indoorLM || cullKey === 'ss' ? 3.2 : 14; }
  if (state.vit) { }
  else if (state.tour) tourFrame(dt * DBG.tourScale);
  else if (state.mode === 'visit') { moveVisit(dt); if (frame % 4 === 0) drawMini(); }
  else orbit.update();
  if (pendingTour && (MODELS.done >= MODELS.total || clock.elapsedTime > 60) && frame > 30) { pendingTour = false; tour.start(); }
  sons?.update(dt);
  let moving = false;
  for (const a of ANIM) {
    if (Math.abs(a.target - a.cur) < 1e-3 && !a.v) continue;
    moving = true;
    if (a.speed) a.cur += Math.sign(a.target - a.cur) * Math.min(Math.abs(a.target - a.cur), a.speed * dt * 4);
    else if (a.soft) { for (let n = Math.ceil(dt / 0.02), h = dt / n; n-- > 0;) { a.v += ((a.target - a.cur) * 11 - a.v * 6.6) * h; a.cur += a.v * h; } if (Math.abs(a.target - a.cur) < 0.003 && Math.abs(a.v) < 0.02) { a.cur = a.target; a.v = 0; } }
    else a.cur += (a.target - a.cur) * Math.min(1, dt * 5);
    if (a.prop === 'ry') a.o.rotation.y = a.cur; else a.o.position.x = a.cur;
  }
  if (moving && frame % 3 === 0) requestShadow();
  flushShadow();
  updatePool(dt);
  if (state.mode === 'visit' || state.tour) { const n = performance.now(); if (n > furnNext) { furnNext = n + 250; cullFurniture(); } } else if (furnCulled) showAllFurniture();
  for (let i = 0; i < FX.flames.length; i++) { const f = FX.flames[i]; f.scale.y = 0.75 + Math.sin(t * 9 + i * 1.7) * 0.18 + Math.sin(t * 23 + i) * 0.1; f.scale.x = f.scale.z = 0.9 + Math.sin(t * 7 + i * 3) * 0.1; }
  // feu de cheminée : discret en plein jour (sinon il teinte en saumon les murs du salon et, à travers les cloisons, ceux des pièces voisines)
  if (fireLight) fireLight.intensity = (1.2 + 3.8 * (1 - sunI / 3.4)) * (1 + Math.sin(t * 13) * 0.16 + Math.sin(t * 7.3) * 0.12);
  if (SITE.water) { MAT.water.normalMap.offset.set(t * 0.012, t * 0.008); SITE.caustic.material.map.offset.set(Math.sin(t * 0.11) * 0.12, t * 0.009); }
  // étoiles et lune à l'infini (suivent la caméra)
  if (stars.visible) { stars.position.copy(camera.position); moon.position.copy(camera.position).addScaledVector(MOON_DIR, 1800); }
  // herbe en relief près du joueur (qualité haute, en visite)
  if (grass) grass.update(quality === 'haute' && (state.mode === 'visit' || state.tour), camera.position.x, -camera.position.z, camera.position.y, t);
  const wantImp = PERF4 && (state.mode === 'visit' || !!state.tour);
  if (wantImp !== !!MODELS.impostors) { MODELS.impostors = wantImp; MODELS.updateLOD?.(true, camera.position); }
  else if (performance.now() > lodNext) {   // toutes les 0,25 s (et non toutes les 15 images : juste aussi quand ça rame)
    lodNext = performance.now() + 250; MODELS.updateLOD?.(false, camera.position);
    if (PERF4) cullVegTiles(camera.position, wantImp, inHere ? 0.45 : Infinity);   // dehors : tout reste visible (vues aériennes), version simplifiée au loin
  }
  if (stats) renderer.info.reset();
  updateStill(dt);
  renderFeeds(dt);
  // image immobile : une image sur 3 sur mobile (flammes, eau), une sur 10 dans l'intro ; la première toujours
  const skip = still.on && still.drawn && !shadowDirty && ((state.vit && !vMoved && frame % 10) || (isTouch && frame % 3));
  if (!skip) { if (quality === 'haute' && composer) composer.render(dt); else renderer.render(scene, camera); still.drawn = still.on; }
  // images/s mesurées en temps réel (dt est plafonné à 0,05 s, il ne peut pas servir à compter)
  const now = performance.now(), rdt = Math.min(1, (now - lastNow) / 1000); lastNow = now;
  perf(rdt);
  if (stats) statsFrame(rdt);
}
// compteur de performance (?stats=1) : images/s, appels de dessin, triangles
const stats = URLP.get('stats') === '1' ? document.getElementById('stats') : null;
if (stats) { stats.hidden = false; renderer.info.autoReset = false; }
let sAcc = 0, sN = 0, lastNow = performance.now();
function statsFrame(dt) {
  sAcc += dt; sN++;
  if (sAcc < 0.5) return;
  const i = renderer.info;
  stats.textContent = `${(sN / sAcc).toFixed(0)} i/s · ${i.render.calls} appels · ${(i.render.triangles / 1000).toFixed(0)} k tri · ${quality} · ×${PR.toFixed(2)} · ombres ${sun.shadow.mapSize.x}${KTX.on ? ` · KTX2 ${KTX.used}/${KTX.used + KTX.fallback}` : ''}`;
  sAcc = 0; sN = 0;
}
let pAcc = 0, pN = 0, pChecks = 0;
function setFxCut(n) { fxCut = n; if (gtao) gtao.enabled = n < 1; applyFx(); }
function applyFx() { if (bloom) bloom.enabled = fxLit > 0.05 && fxCut < 2; }
function perf(dt) {
  pAcc += dt; pN++;
  if (pAcc < 2.5) return;
  const fps = pN / pAcc; pAcc = 0; pN = 0;
  if (MODELS.done < MODELS.total) return;
  if (quality === 'haute' && fps < 22 && pChecks++ < 4) { setQuality('standard', true); return; }
  // résolution dynamique : on baisse la définition si ça rame, on la remonte si ça suit
  if (still.on) return;                     // image immobile : rendue en ×2, ne compte pas pour la fluidité
  // passe 4 : on retire d'abord les effets (AO, puis bloom/flou), la définition ne baisse qu'ensuite
  const fxMax = PERF4 && composer && quality === 'haute' ? 2 : 0;
  if (fps < 28 && fxCut < fxMax) setFxCut(fxCut + 1);
  else if (fps < 28 && PR_DYN > PR_MIN) PR_DYN = Math.max(PR_MIN, PR_DYN - 0.15);
  else if (fps > 50 && PR_DYN < PR_MAX) PR_DYN = Math.min(PR_MAX, PR_DYN + 0.1);
  else if (fps > 55 && fxCut > 0) setFxCut(fxCut - 1);
  setPR(PR_DYN);
}
function setPR(np) {
  if (Math.abs(np - PR) < 1e-3) return;
  PR = np; renderer.setPixelRatio(PR); renderer.setSize(innerWidth, innerHeight);
  if (composer) { composer.setPixelRatio(PR); composer.setSize(innerWidth, innerHeight); }
}
// netteté au repos : caméra immobile depuis 0,35 s -> définition ×2 ; au premier mouvement, retour à la définition dynamique
const still = { on: false, drawn: false, t: 0, m: new THREE.Matrix4() };
const NO_STILL = URLP.get('still') === '0';      // mesures : pas de netteté au repos
function updateStill(dt) {
  if (NO_STILL) return;
  camera.updateMatrixWorld();
  const moved = !still.m.equals(camera.matrixWorld) || drag || jid !== null || nav.goal;
  still.m.copy(camera.matrixWorld);
  if (moved) { still.t = 0; if (still.on) { still.on = false; pAcc = pN = 0; setPR(PR_DYN); } return; }
  still.t += dt;
  if (!still.on && still.t > 0.35 && MODELS.done >= MODELS.total) { still.on = true; setPR(Math.max(PR_DYN, PR_STILL)); }
}
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); if (composer) { composer.setSize(innerWidth, innerHeight); gtao.setSize(innerWidth, innerHeight); } });

// ---------- interface ----------
function buildUI() {
  // boutons principaux
  $('modeBtn').onclick = () => { if (state.mode === 'orbit') teleport(lastRoom || ROOM.salon); else setMode('orbit'); };
  setupSheets(); setupHaptics();
  document.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => { if (state.mode === 'visit') setMode('orbit'); setOrbitView(b.dataset.lv === 'all' ? 'ext' : b.dataset.lv); });
  $('roofBtn').onclick = () => { state.roof = !state.roof; const b = $('roofBtn'), t = state.roof ? 'Retirer le toit' : 'Remettre le toit'; b.setAttribute('aria-pressed', !state.roof); b.setAttribute('aria-label', t); b.title = t; showToast(state.roof ? 'Toit remis' : 'Toit retiré'); applyLevels(); };
  // pièces
  const card = (k, v, n) => `<button class="room" data-${k}="${v}"><span class="ph" style="background-image:url(assets/ui/rooms/${v}.webp)"></span><span>${n}</span></button>`;
  $('roomList').innerHTML = [0, 1, -1].map(lv => `<h3>${LVN[lv]}</h3><div class="rooms">${ROOMS.filter(r => r.lv === lv).map(r => card('room', r.id, r.n)).join('')}</div>`).join('')
    + `<h3>Extérieur</h3><div class="rooms">${[['terrasse', 'Terrasse'], ['piscine', 'Piscine'], ['portail', 'Portail'], ['potager', 'Potager et verger']].map(([k, n]) => card('out', k, n)).join('')}</div>`;
  document.querySelector('[data-sheet="shRooms"]').addEventListener('click', () => document.querySelectorAll('#roomList .room').forEach(b => b.classList.toggle('cur', !!lastRoom && state.mode === 'visit' && b.dataset.room === lastRoom.id)));
  $('roomList').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.room) teleport(ROOM[b.dataset.room]);
    else { const o = { terrasse: [11, -6.8, 0], piscine: [20, -19.5, 0], portail: [-5, 40.5, 180], potager: [-6, -9.5, 300] }[b.dataset.out]; P.x = o[0]; P.y = o[1]; P.feet = 0; P.yaw = o[2] * D2R; P.pitch = -0.05; setMode('visit'); }
  };
  // visite guidée
  $('tourBtn').onclick = () => { closeSheets(); tour.start(); };
  $('introBtn').onclick = () => startVitrine();
  $('vSkip').onclick = () => exitVitrine('maq');
  $('vVisit').onclick = () => exitVitrine('visit');
  $('vTour').onclick = () => exitVitrine('tour');
  $('vMaq').onclick = () => exitVitrine('maq');
  $('tourPause').onclick = () => tour.setPaused(!tour.state.paused);
  $('tourAgain').onclick = () => tour.start();
  $('tourQuit').onclick = () => tour.stop();
  $('tourSkip').onclick = () => tour.skip();
  // vitesse et balancement
  $('spdBtn').onclick = () => setSpeed(SPEEDS[(SPEEDS.indexOf(nav.speed) + 1) % SPEEDS.length], true);
  setSpeed(nav.speed);
  $('bobBtn').onclick = () => setBob(!nav.bob);
  // sons d'ambiance : coupés par défaut, même état pour le bouton de la barre et celui de la visite guidée
  sons = createSons({ KEY, anims: ANIM, secret: () => LIGHTS.secret, fire: FX.firePos, get: soundPlace });
  for (const id of ['sonBtn', 'tourSon']) $(id).onclick = e => { e.stopPropagation(); sons.set(!sons.on); };
  sons.onChange(v => { for (const id of ['sonBtn', 'tourSon']) { $(id).setAttribute('aria-pressed', v); $(id).setAttribute('aria-label', v ? 'Couper le son' : 'Activer le son'); } });
  setBob(nav.bob);
  // heure
  document.querySelectorAll('[data-q]').forEach(b => b.onclick = () => setQuality(b.dataset.q, true));
  const hr = $('hour'); hr.value = cfg.hour;
  hr.oninput = () => { setHour(+hr.value); saveCfg(); };
  document.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { hr.value = b.dataset.h; setHour(+b.dataset.h); saveCfg(); });
  // anciennes personnalisations (lues et appliquées, plus modifiables) : on peut seulement revenir à l'origine
  const custom = Object.keys(cfg.rooms).length || Object.keys(cfg.ext).length || Object.keys(cfg.furn).length || cfg.added.length;
  $('resetRow').hidden = !custom;
  $('resetBtn').onclick = () => { if (!confirm('Revenir aux couleurs et au mobilier d’origine ?')) return; try { localStorage.setItem(KEY, JSON.stringify({ v: 1, hour: cfg.hour, rooms: {}, ext: {}, furn: {}, added: [] })); } catch (e) { } location.reload(); };
}

init().catch(e => { console.error(e); $('loadMsg').textContent = 'Erreur de chargement : ' + e.message; });

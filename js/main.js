// Mas provençal 3D — moteur principal
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { MODELS } from './models.js';
import { buildTextures, MAT, T, FLOORS, WALLS, BEAMS, FABRICS, ACCENTS, KITCHEN, SHUTTERS, TILES, FRAMES, STONES, setFloor } from './tex.js';
import { buildHouse, ROOMS, ROOM, SEGS, INTER, ANIM, STAIRS, stairZ, floorExists, roomAt, LVZ, inRect } from './house.js';
import { buildSite, SITE } from './site.js';
import { buildFurniture, ITEMS, FX, LIB, item } from './furn.js';
import { put, D2R } from './geo.js';

const $ = id => document.getElementById(id);
const isTouch = matchMedia('(pointer:coarse)').matches;
const LVN = { '-1': 'Sous-sol', 0: 'Rez-de-chaussée', 1: 'Étage' };
const KEY = 'mas-provencal-v1';

// ---------- rendu ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
const PR_MAX = Math.min(devicePixelRatio, isTouch ? 1.3 : 1.75);
let PR = PR_MAX;
renderer.setPixelRatio(PR);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.85;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
$('view').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.05, 4000);
camera.rotation.order = 'YXZ';
scene.add(camera);

const G = {};
for (const k of ['ss', 'rdc', 'et', 'roof', 'ceil0', 'ceilSS', 'ext']) { G[k] = new THREE.Group(); G[k].name = k; scene.add(G[k]); }

// ---------- ciel, soleil ----------
const sky = new Sky(); sky.scale.setScalar(10000); scene.add(sky);
const skyU = sky.material.uniforms;
skyU.turbidity.value = 3.2; skyU.rayleigh.value = 1.1; skyU.mieCoefficient.value = 0.004; skyU.mieDirectionalG.value = 0.82;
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
const fill = new THREE.PointLight(0xfff1dc, 0, 9, 1.6); camera.add(fill);
const sunDir = new THREE.Vector3();
let shadowBox = { cx: 8, cy: -4, size: 60 };
scene.fog = new THREE.Fog(0xd8e2ea, 700, 4200);

function sunFromHour(h) {
  const t = (h - 6.3) / (21.2 - 6.3);
  const el = (64 * Math.sin(Math.PI * Math.min(1.08, Math.max(-0.08, t))) - 3) * D2R;
  const az = (62 + 236 * t) * D2R;            // depuis le nord, sens horaire
  return { el, az, dir: new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize() };
}
function placeShadow() {
  if (cullKey.startsWith('ss') && state.mode === 'visit') return;
  const s = shadowBox.size;
  sun.position.set(shadowBox.cx + sunDir.x * 90, Math.max(5, sunDir.y * 90), shadowBox.cy + sunDir.z * 90);
  sun.target.position.set(shadowBox.cx, 0, shadowBox.cy);
  const c = sun.shadow.camera; c.left = -s; c.right = s; c.top = s; c.bottom = -s; c.near = 1; c.far = 260; c.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate = true;
}
let envTimer = 0;
function setHour(h, regenEnv = true) {
  cfg.hour = h;
  const { el, dir } = sunFromHour(h);
  sunDir.copy(dir);
  skyU.sunPosition.value.copy(dir);
  const day = THREE.MathUtils.smoothstep(el / D2R, -4, 12);
  const warm = 1 - THREE.MathUtils.smoothstep(el / D2R, 2, 35);
  sun.color.setRGB(1, 1 - warm * 0.28, 1 - warm * 0.55);
  sun.intensity = 3.4 * day;
  sun.visible = day > 0.01;
  hemi.intensity = 0.1 + 1.0 * day;
  hemi.color.setRGB(0.5 + 0.47 * day, 0.58 + 0.36 * day, 0.85 + 0.03 * day);
  const night = 1 - THREE.MathUtils.smoothstep(el / D2R, -6, 4);
  renderer.toneMappingExposure = 0.82 + night * 0.35;
  scene.fog.color.setRGB(0.85 - night * 0.7, 0.88 - night * 0.7, 0.92 - night * 0.62);
  // éclairages du soir
  const lit = THREE.MathUtils.smoothstep(h, 19.3, 20.6) + (h < 7 ? 1 : 0);
  MAT.bulb.emissiveIntensity = lit * 4;
  MAT.shade.emissiveIntensity = lit * 0.55;
  for (const L of eveningLights) L.intensity = L.userData.base * lit;
  placeShadow();
  useHdr = hdrEnv && el / D2R > 7;
  if (useHdr) scene.environment = hdrEnv;
  else if (regenEnv) { clearTimeout(envTimer); envTimer = setTimeout(regenEnvMap, 120); }
  if (bloom) bloom.enabled = lit > 0.05;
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
    const t = await new THREE.TextureLoader().loadAsync('assets/hdr/sky.webp');
    t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
    hdrEnv = pmrem.fromEquirectangular(t).texture; t.dispose();
  } catch (e) { console.warn('HDRI', e); }
}
// ---------- qualité de rendu (occlusion ambiante + halo) ----------
let composer = null, gtao = null, bloom = null, quality = isTouch ? 'standard' : 'haute';
function setupComposer() {
  const pr = renderer.getPixelRatio(), w = innerWidth, h = innerHeight;
  const rt = new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType, samples: isTouch ? 0 : 4 });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  gtao = new GTAOPass(scene, camera, w, h);
  gtao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.6, thickness: 1.2, scale: 1.0, samples: isTouch ? 8 : 16 });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: isTouch ? 8 : 16 });
  gtao.blendIntensity = 0.75;
  composer.addPass(gtao);
  bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.32, 0.45, 0.92); bloom.enabled = false;
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
}
function setQuality(q, toast) {
  quality = q;
  try { localStorage.setItem(KEY + '-q', q); } catch (e) { }
  document.querySelectorAll('[data-q]').forEach(b => b.classList.toggle('on', b.dataset.q === q));
  if (toast) showToast(q === 'haute' ? 'Qualité haute' : 'Qualité standard (plus fluide)');
}
const fmtHour = h => `${Math.floor(h)} h ${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;

// ---------- configuration sauvegardée ----------
let cfg = { v: 1, hour: 17.5, rooms: {}, ext: {}, furn: {}, added: [] };
function loadCfg() { try { const s = localStorage.getItem(KEY); if (s) cfg = Object.assign(cfg, JSON.parse(s)); } catch (e) { } }
let saveT = 0;
function saveCfg() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) { } }, 250); }

// ---------- lumières ----------
const eveningLights = [];
function addLight(p, color, inten, dist, evening = true) {
  const L = new THREE.PointLight(color, evening ? 0 : inten, dist, 2);
  L.position.set(p[0], p[2], -p[1]); L.userData.base = inten; scene.add(L);
  if (evening) eveningLights.push(L);
  return L;
}

// ---------- état de navigation ----------
const state = { mode: 'orbit', level: 'all', roof: true, edit: false, sel: null };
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
  const b = $('bobBtn'); if (b) { b.setAttribute('aria-pressed', on); b.textContent = on ? 'Balancement de marche : activé' : 'Balancement de marche : désactivé'; }
}
function cancelGoal() { nav.goal = null; goalRing.visible = false; }

async function init() {
  loadCfg();
  const bar = $('bar'), msg = $('loadMsg');
  const prog = (a, t) => { bar.style.width = (a * 100).toFixed(0) + '%'; if (t) msg.textContent = t; };
  prog(0.02, 'Textures (pierre, enduit, chêne, tuiles)…');
  await buildTextures(a => prog(0.02 + a * 0.5), renderer);
  prog(0.53, 'Éclairage naturel (HDRI)…'); await loadHdr();
  prog(0.55, 'Murs, toitures et menuiseries…'); await tick();
  buildHouse(G);
  prog(0.68, 'Jardin, piscine et paysage…'); await tick();
  buildSite(G);
  prog(0.8, 'Mobilier…'); await tick();
  buildFurniture(G);
  prog(0.9, 'Lumières et ombres…'); await tick();
  // lumières : lampes du soir, cheminée, sous-sol (toujours allumé)
  for (const l of FX.lamps) addLight(l, 0xffb46a, 7, 9);
  addLight([SITE.lights.terrace[0], SITE.lights.terrace[1], SITE.lights.terrace[2]], 0xffc070, 10, 14);
  addLight(SITE.lights.pool, 0x6fe0ff, 14, 12);
  for (const a of FX.always) addLight(a.p, a.c, a.i, a.d, false);
  fireLight = addLight([FX.firePos[0], FX.firePos[1], FX.firePos[2]], 0xff8a3a, 6, 10, false);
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
  MODELS.onLoad = () => { clearTimeout(shT); shT = setTimeout(() => { renderer.shadowMap.needsUpdate = true; }, 150); };
  MODELS.onProgress = () => { const el = $('mdl'); if (!el) return; el.textContent = `Modèles 3D ${MODELS.done}/${MODELS.total}`; el.hidden = MODELS.done >= MODELS.total; };
  MODELS.onProgress();
  const hot = window.claude?.hot;
  if (hot) { hot.snapshot(() => ({ mode: state.mode, P: { ...P }, cam: camera.position.toArray(), tgt: orbit.target.toArray() })); }
  const resume = d => { if (!d || !d.mode) return; if (d.mode === 'visit') { Object.assign(P, d.P); setMode('visit'); } else { camera.position.fromArray(d.cam); orbit.target.fromArray(d.tgt); } };
  hot?.ready ? hot.ready(resume) : resume(hot?.data);
  $('loading').classList.add('done');
  setTimeout(() => $('loading').remove(), 700);
  renderer.shadowMap.needsUpdate = true;
  window.__mas = { nav, setSpeed, moveVisit, MODELS, setQuality, floorAt, collide, keys, setMode, teleport, setOrbitView, setHour, renderer, state, P, ROOM, camera, orbit, applyLevels, interactAt, INTER };
  loop();
}
const tick = () => new Promise(r => setTimeout(r, 0));
let fireLight;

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
  renderer.shadowMap.needsUpdate = true;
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
    applyLevels(); followShadow(P.x, -P.y, 16);
  } else {
    camera.fov = 55; camera.updateProjectionMatrix(); fill.intensity = 0;
    cullKey = ''; sky.visible = true; G.ext.visible = true;
    applyLevels();
    camera.rotation.set(0, 0, 0);
  }
  $('modeBtn').textContent = m === 'visit' ? 'Vue maquette' : 'Visiter';
  $('modeBtn').setAttribute('aria-pressed', m === 'visit');
  closeSheets();
}
function teleport(r) {
  const v = r.view;
  P.x = v[0]; P.y = v[1]; P.feet = LVZ[r.lv]; P.yaw = v[2] * D2R; P.pitch = -0.08;
  resetNav();
  if (state.mode !== 'visit') setMode('visit');
  followShadow(P.x, -P.y, 16);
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
function moveVisit(dt) {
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
  fill.intensity = r ? (r.lv === -1 ? 0.9 : 0.45) * (0.6 + 0.4 * (1 - sun.intensity / 3.4)) : 0;
  if (r !== lastRoom) { lastRoom = r; showToast(r ? `${r.n} · ${LVN[r.lv]}` : 'Jardin'); }
  cullVisit();
  if (Math.hypot(P.x - shadowBox.cx, -P.y - shadowBox.cy) > 5) followShadow(P.x, -P.y, 16);
}
// en visite, on ne dessine que ce qui peut se voir depuis le niveau courant
let cullKey = '';
function cullVisit() {
  const nearStair = P.x > 9.2 && P.x < 11.6 && P.y > 6.8 && P.y < 12.2;
  const under = P.feet < -0.6;
  const key = under ? (nearStair ? 'ss+' : 'ss') : (nearStair && P.feet < 1.5 ? 'up+' : 'up');
  if (key === cullKey) return;
  const wasUnder = cullKey.startsWith('ss');
  cullKey = key;
  G.ss.visible = under || nearStair; G.ceilSS.visible = G.ss.visible;
  G.et.visible = !under || nearStair; G.roof.visible = !under; G.ext.visible = !under; G.ceil0.visible = !under;
  sky.visible = !under;
  if (wasUnder && !under) renderer.shadowMap.needsUpdate = true;
}
function showToast(t) { const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 1800); }

// ---------- entrées ----------
const KM = { KeyW: 'f', KeyZ: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyQ: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr', ShiftLeft: 'run', ShiftRight: 'run' };
const SPK = { Digit1: 0.5, Digit2: 1, Digit3: 2, Numpad1: 0.5, Numpad2: 1, Numpad3: 2 };
addEventListener('keydown', e => { if (e.target.closest('input,select,textarea')) return; if (SPK[e.code] && !e.repeat) setSpeed(SPK[e.code], true); const k = KM[e.code]; if (k) { keys[k] = true; if (state.mode === 'visit') e.preventDefault(); } if (e.code === 'KeyE' && state.mode === 'visit') interactAt(innerWidth / 2, innerHeight / 2); });
addEventListener('keyup', e => { const k = KM[e.code]; if (k) keys[k] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
const cv = renderer.domElement;
let drag = null;
cv.addEventListener('pointerdown', e => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() }; if (state.mode === 'visit') cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => {
  if (!drag || drag.id !== e.pointerId) return;
  if (state.mode === 'visit') {
    const k = e.pointerType === 'mouse' ? 0.0034 : 0.0055;
    nav.look.yaw += (e.clientX - drag.x) * k;
    nav.look.pitch = Math.max(-1.3 - P.pitch, Math.min(1.3 - P.pitch, nav.look.pitch - (e.clientY - drag.y) * k));
  }
  drag.x = e.clientX; drag.y = e.clientY;
});
cv.addEventListener('pointerup', e => {
  if (!drag || drag.id !== e.pointerId) return;
  const moved = Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy), dtp = performance.now() - drag.t;
  drag = null;
  if (moved < 7 && dtp < 400) interactAt(e.clientX, e.clientY);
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
  if (state.edit) {
    let o = h.object; while (o && !o.userData.item) o = o.parent;
    if (o) select(o.userData.item); else select(null);
    return;
  }
  if (h.object.userData.interact) { if (state.mode === 'visit' && h.distance > 7) return; h.object.userData.interact(); renderer.shadowMap.needsUpdate = true; showToast(h.object.userData.label || ''); }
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

// ---------- caméras de surveillance (rendu vers texture) ----------
const feeds = [];
function setupFeeds() {
  const spots = [[-5, 39, 3.2, 180, -0.25], [6.4, -6.4, 2.8, 70, -0.2], [27, -19.5, 3, 315, -0.25], [12, 17.5, 3.2, 230, -0.3]];
  FX.screens.forEach((s, i) => {
    const rt = new THREE.WebGLRenderTarget(320, 180, { colorSpace: THREE.SRGBColorSpace });
    const cam = new THREE.PerspectiveCamera(70, 16 / 9, 0.1, 400); cam.rotation.order = 'YXZ';
    const [x, y, z, yaw, pitch] = spots[i % 4];
    cam.position.set(x, z, -y); cam.rotation.set(pitch, -yaw * D2R, 0);
    s.material = new THREE.MeshBasicMaterial({ map: rt.texture, color: 0xd8e8d8 });
    feeds.push({ rt, cam });
  });
}
let feedI = 0, frame = 0, feedsReady = false;
function renderFeeds() {
  if (!feeds.length || state.mode !== 'visit' || P.feet > -1) return;
  const first = !feedsReady; feedsReady = true;
  if (!first && frame % 5) return;
  const fog = scene.fog; scene.fog = null;
  const vis = [G.ext.visible, G.et.visible, G.roof.visible, sky.visible];
  G.ext.visible = G.et.visible = G.roof.visible = sky.visible = true;
  FX.screens.forEach(m => m.visible = false);
  for (const f of first ? feeds : [feeds[feedI++ % feeds.length]]) { renderer.setRenderTarget(f.rt); renderer.render(scene, f.cam); }
  FX.screens.forEach(m => m.visible = true);
  [G.ext.visible, G.et.visible, G.roof.visible, sky.visible] = vis;
  renderer.setRenderTarget(null);
  scene.fog = fog;
}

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
    mx.fillStyle = r === lastRoom ? '#e9d7b8' : 'rgba(255,255,255,0.88)';
    mx.fillRect(X(x0), Y(y1), (x1 - x0) * sc, (y1 - y0) * sc);
    mx.strokeStyle = '#3b3934'; mx.strokeRect(X(x0), Y(y1), (x1 - x0) * sc, (y1 - y0) * sc);
  }
  const px = X(P.x), py = Y(P.y);
  mx.save(); mx.translate(px, py); mx.rotate(P.yaw);
  mx.fillStyle = '#c0392b'; mx.beginPath(); mx.moveTo(0, -9 * devicePixelRatio); mx.lineTo(6 * devicePixelRatio, 6 * devicePixelRatio); mx.lineTo(-6 * devicePixelRatio, 6 * devicePixelRatio); mx.closePath(); mx.fill();
  mx.restore();
}

// ---------- boucle ----------
const clock = new THREE.Clock();
const selBox = new THREE.Box3Helper(new THREE.Box3(), 0xffb020); selBox.visible = false; scene.add(selBox);
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime;
  frame++;
  if (state.mode === 'visit') { moveVisit(dt); if (frame % 4 === 0) drawMini(); }
  else orbit.update();
  let moving = false;
  for (const a of ANIM) {
    if (Math.abs(a.target - a.cur) < 1e-3) continue;
    moving = true;
    if (a.speed) a.cur += Math.sign(a.target - a.cur) * Math.min(Math.abs(a.target - a.cur), a.speed * dt * 4);
    else a.cur += (a.target - a.cur) * Math.min(1, dt * 5);
    if (a.prop === 'ry') a.o.rotation.y = a.cur; else a.o.position.x = a.cur;
  }
  if (moving && frame % 3 === 0) renderer.shadowMap.needsUpdate = true;
  for (let i = 0; i < FX.flames.length; i++) { const f = FX.flames[i]; f.scale.y = 0.75 + Math.sin(t * 9 + i * 1.7) * 0.18 + Math.sin(t * 23 + i) * 0.1; f.scale.x = f.scale.z = 0.9 + Math.sin(t * 7 + i * 3) * 0.1; }
  if (fireLight) fireLight.intensity = 5 + Math.sin(t * 13) * 0.8 + Math.sin(t * 7.3) * 0.6;
  if (SITE.water) { MAT.water.normalMap.offset.set(t * 0.012, t * 0.008); }
  if (state.sel) selBox.box.setFromObject(state.sel.root);
  renderFeeds();
  if (quality === 'haute' && composer) composer.render(dt); else renderer.render(scene, camera);
  perf(dt);
}
let pAcc = 0, pN = 0, pChecks = 0;
function perf(dt) {
  pAcc += dt; pN++;
  if (pAcc < 2.5) return;
  const fps = pN / pAcc; pAcc = 0; pN = 0;
  if (MODELS.done < MODELS.total) return;
  if (quality === 'haute' && fps < 22 && pChecks++ < 4) { setQuality('standard', true); return; }
  // résolution dynamique : on baisse la définition si ça rame, on la remonte si ça suit
  let np = PR;
  if (fps < 28 && PR > 0.75) np = Math.max(0.75, PR - 0.15);
  else if (fps > 50 && PR < PR_MAX) np = Math.min(PR_MAX, PR + 0.1);
  if (np !== PR) { PR = np; renderer.setPixelRatio(PR); renderer.setSize(innerWidth, innerHeight); if (composer) { composer.setPixelRatio(PR); composer.setSize(innerWidth, innerHeight); } }
}
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); if (composer) { composer.setSize(innerWidth, innerHeight); gtao.setSize(innerWidth, innerHeight); } });

// ---------- interface ----------
function closeSheets() { document.querySelectorAll('.sheet').forEach(s => s.hidden = true); document.querySelectorAll('[data-sheet]').forEach(b => b.classList.remove('on')); }
function swatches(el, list, cur, cb) {
  el.innerHTML = list.map(([n, c]) => `<button class="sw${c === cur ? ' on' : ''}" style="--c:${c}" title="${n}" aria-label="${n}" data-c="${c}"><span>${n}</span></button>`).join('');
  el.onclick = e => { const b = e.target.closest('.sw'); if (!b) return; el.querySelectorAll('.sw').forEach(x => x.classList.toggle('on', x === b)); cb(b.dataset.c); saveCfg(); };
}
let curRoom = 'salon';
function buildUI() {
  // boutons principaux
  $('modeBtn').onclick = () => { if (state.mode === 'orbit') teleport(lastRoom || ROOM.salon); else setMode('orbit'); };
  document.querySelectorAll('[data-sheet]').forEach(b => b.onclick = () => {
    const sh = $(b.dataset.sheet), open = sh.hidden; closeSheets();
    if (open) { sh.hidden = false; b.classList.add('on'); if (b.dataset.sheet === 'shCustom') refreshCustom(); }
  });
  document.querySelectorAll('.close').forEach(b => b.onclick = closeSheets);
  document.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => { if (state.mode === 'visit') setMode('orbit'); setOrbitView(b.dataset.lv === 'all' ? 'ext' : b.dataset.lv); });
  $('roofBtn').onclick = () => { state.roof = !state.roof; $('roofBtn').setAttribute('aria-pressed', !state.roof); $('roofBtn').textContent = state.roof ? 'Retirer le toit' : 'Remettre le toit'; applyLevels(); };
  // pièces
  $('roomList').innerHTML = [1, 0, -1].map(lv => `<h3>${LVN[lv]}</h3><div class="grid">${ROOMS.filter(r => r.lv === lv).map(r => `<button data-room="${r.id}">${r.n}</button>`).join('')}</div>`).join('') + `<h3>Extérieur</h3><div class="grid"><button data-out="terrasse">Terrasse</button><button data-out="piscine">Piscine</button><button data-out="portail">Portail</button><button data-out="potager">Potager et verger</button></div>`;
  $('roomList').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.room) teleport(ROOM[b.dataset.room]);
    else { const o = { terrasse: [11, -6.8, 0], piscine: [20, -19.5, 0], portail: [-5, 40.5, 180], potager: [-6, -9.5, 300] }[b.dataset.out]; P.x = o[0]; P.y = o[1]; P.feet = 0; P.yaw = o[2] * D2R; P.pitch = -0.05; setMode('visit'); }
  };
  // vitesse et balancement
  $('spdBtn').onclick = () => setSpeed(SPEEDS[(SPEEDS.indexOf(nav.speed) + 1) % SPEEDS.length], true);
  setSpeed(nav.speed);
  $('bobBtn').onclick = () => setBob(!nav.bob);
  setBob(nav.bob);
  // heure
  document.querySelectorAll('[data-q]').forEach(b => b.onclick = () => setQuality(b.dataset.q, true));
  const hr = $('hour'); hr.value = cfg.hour;
  hr.oninput = () => { setHour(+hr.value); saveCfg(); };
  document.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { hr.value = b.dataset.h; setHour(+b.dataset.h); saveCfg(); });
  // personnalisation
  $('roomSel').innerHTML = [1, 0, -1].map(lv => `<optgroup label="${LVN[lv]}">${ROOMS.filter(r => r.lv === lv).map(r => `<option value="${r.id}">${r.n}</option>`).join('')}</optgroup>`).join('');
  $('roomSel').onchange = () => { curRoom = $('roomSel').value; refreshCustom(); };
  $('floorSel').innerHTML = Object.entries(FLOORS).map(([k, f]) => `<option value="${k}">${f.n}</option>`).join('');
  $('floorSel').onchange = () => { const r = ROOM[curRoom]; setFloor(r.mats.floor, $('floorSel').value); rc(r).floor = $('floorSel').value; saveCfg(); };
  swatches($('kitSw'), KITCHEN, cfg.ext.kitchen || '#9fac8e', c => { MAT.cabinet.color.set(c); cfg.ext.kitchen = c; });
  swatches($('shutSw'), SHUTTERS, cfg.ext.shutters || '#a9b49c', c => { MAT.shutter.color.set(c); cfg.ext.shutters = c; });
  swatches($('tileSw'), TILES, cfg.ext.tiles || '#ffffff', c => { MAT.roof.color.set(c); cfg.ext.tiles = c; });
  swatches($('frameSw'), FRAMES, cfg.ext.frames || '#1b1c1e', c => { MAT.steel.color.set(c); cfg.ext.frames = c; });
  swatches($('stoneSw'), STONES, cfg.ext.stone || '#ffffff', c => { MAT.stone.color.set(c); cfg.ext.stone = c; });
  // édition du mobilier
  $('editBtn').onclick = () => { state.edit = !state.edit; $('editBtn').setAttribute('aria-pressed', state.edit); $('editBtn').textContent = state.edit ? 'Terminer la sélection' : 'Sélectionner un meuble'; document.body.classList.toggle('editing', state.edit); if (!state.edit) select(null); else { closeSheets(); showToast('Touchez un meuble pour le sélectionner'); } };
  $('edit').onclick = e => {
    const b = e.target.closest('button'); if (!b || !state.sel) return;
    const it = state.sel, a = b.dataset.a;
    let { x, y, r } = curPose(it);
    if (a === 'rl' || a === 'rr') r += a === 'rl' ? 15 : -15;
    else if (a === 'del') { it.root.visible = false; mark(it, { del: true }); select(null); return; }
    else if (a === 'done') { state.edit = false; $('editBtn').click(); state.edit = false; select(null); document.body.classList.remove('editing'); return; }
    else {
      // déplacement relatif à la caméra, aligné sur les axes du plan
      const yaw = state.mode === 'visit' ? P.yaw : Math.atan2(orbit.target.x - camera.position.x, camera.position.z - orbit.target.z);
      const d = { up: 0, right: 90, down: 180, left: 270 }[a] * D2R + yaw;
      const q = Math.round(d / (Math.PI / 2)) * Math.PI / 2;
      x += Math.round(Math.sin(q)) * 0.1; y += Math.round(Math.cos(q)) * 0.1;
    }
    put(it.root, x, y, LVZ[ROOM[it.room].lv] + it.base.z, r);
    mark(it, { x, y, r });
    renderer.shadowMap.needsUpdate = true;
  };
  $('libList').innerHTML = Object.entries(LIB).map(([k, o]) => `<button data-lib="${k}">${o.n}</button>`).join('');
  $('libList').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    let x, y, room;
    if (state.mode === 'visit') { x = P.x + Math.sin(P.yaw) * 1.6; y = P.y + Math.cos(P.yaw) * 1.6; room = (roomAt(x, y, P.feet + 0.5) || lastRoom || ROOM.salon).id; }
    else { const r = ROOM[curRoom]; x = (r.r[0] + r.r[2]) / 2; y = (r.r[1] + r.r[3]) / 2; room = r.id; }
    const a = { id: 'ajout:' + Date.now().toString(36), t: b.dataset.lib, room, x: +x.toFixed(2), y: +y.toFixed(2), r: 0 };
    cfg.added.push(a); saveCfg();
    const it = spawnAdded(a); renderer.shadowMap.needsUpdate = true;
    if (!state.edit) $('editBtn').click();
    select(it); closeSheets(); showToast(`${LIB[a.t].n} ajouté`);
  };
  $('resetBtn').onclick = () => { $('confirm').hidden = false; };
  $('confirmNo').onclick = () => { $('confirm').hidden = true; };
  $('confirmYes').onclick = () => { try { localStorage.removeItem(KEY); } catch (e) { } location.reload(); };
}
function rc(r) { return cfg.rooms[r.id] = cfg.rooms[r.id] || {}; }
function curPose(it) { const f = it.added || cfg.furn[it.id]; return f && f.x !== undefined ? { x: f.x, y: f.y, r: f.r } : { ...it.base }; }
function mark(it, o) { if (it.added) Object.assign(it.added, o); else cfg.furn[it.id] = Object.assign(curPose(it), cfg.furn[it.id] || {}, o); saveCfg(); }
function select(it) {
  if (it && it.fixed) { showToast('Élément fixe : changez plutôt ses couleurs'); it = null; }
  state.sel = it; selBox.visible = !!it;
  $('edit').hidden = !it;
  if (it) $('selName').textContent = it.type.replace(/^ajout-/, '').replace(/-/g, ' ');
}
function refreshCustom() {
  if (state.mode === 'visit' && lastRoom) curRoom = lastRoom.id;
  $('roomSel').value = curRoom;
  const r = ROOM[curRoom], c = rc(r);
  const plaster = r.mats.plaster;
  $('wallRow').hidden = !plaster;
  swatches($('wallSw'), WALLS, c.wall || '#' + r.mats.wall.color.getHexString(), v => { r.mats.wall.color.set(v); c.wall = v; });
  $('floorSel').value = c.floor || r.floor;
  swatches($('beamSw'), BEAMS, c.beam || '#c19c78', v => { r.mats.beam.color.set(v); c.beam = v; });
  swatches($('fabSw'), FABRICS, c.fabric || r.fabric || '#d9ccb7', v => { r.mats.fabric.color.set(v); c.fabric = v; });
  $('accRow').hidden = !r.accent;
  if (r.accent) swatches($('accSw'), ACCENTS, c.accent || r.accent, v => { r.mats.accent.color.set(v); c.accent = v; });
}

init().catch(e => { console.error(e); $('loadMsg').textContent = 'Erreur de chargement : ' + e.message; });

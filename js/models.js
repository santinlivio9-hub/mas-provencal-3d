// Modèles 3D photoréalistes (Poly Haven, CC0) chargés en arrière-plan
// - version KTX2 (assets/models/ktx2/) en priorité, repli automatique sur le GLB d'origine (textures WebP)
// - copies d'un même modèle regroupées en InstancedMesh (chaises, tabourets, oliviers)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { KTX } from './ktx.js';

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();
const ROOMS_OF = new Map();                // nom du modèle -> pièces qui l'utilisent
export function modelRoom(id) { curRoom = id; } let curRoom = null;
const note = name => (ROOMS_OF.get(name) || ROOMS_OF.set(name, new Set()).get(name)).add(curRoom || 'ext');
const SETTLED = new Set();                 // modèles arrivés (ou en erreur) : leurs copies sont en place
const queue = [];
let active = 0;
const MAX = 6;
export const MODELS = { total: 0, done: 0, onLoad: null, onProgress: null, instanced: 0, errors: [], asked: [], prefer: [] };
// nombre de modèles d'une pièce ('ext' : dehors) encore en route : la vue attend qu'il tombe à zéro (voir waitRoom, main.js)
MODELS.pending = id => { let n = 0; for (const [k, s] of ROOMS_OF) if (s.has(id) && !SETTLED.has(k)) n++; return n; };
const rank = name => { const s = ROOMS_OF.get(name), k = s ? MODELS.prefer.findIndex(id => s.has(id)) : -1; return k < 0 ? 1e3 : k; };
// une erreur de chargement n'est plus avalée : elle est affichée dans la console et relevée par tests/objets.mjs
function fail(name, e) { MODELS.errors.push({ name, msg: String(e?.message || e) }); console.error('modèle non affiché :', name, e); }

// adresses particulières éventuelles (nom -> adresse) via window.MAS_MODELS ; sinon chemin standard
const manifest = window.MAS_MODELS || {};
function urlOf(name) { return manifest && manifest[name] ? manifest[name] : `assets/models/${name}.glb`; }
// modèle à squelette (étau articulé) : son clone garderait les os de l'original et ne suivrait pas le meuble ; on fige la pose
function freezeSkins(root) {
  const L = []; root.updateMatrixWorld(true); root.traverse(o => { if (o.isSkinnedMesh) L.push(o); });
  const v = new THREE.Vector3();
  for (const o of L) {
    o.skeleton.update(); const p = o.geometry.attributes.position, P = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); o.applyBoneTransform(i, v); P.set([v.x, v.y, v.z], i * 3); }
    const g = o.geometry.clone(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); for (const k of ['skinIndex', 'skinWeight', 'normal', 'tangent']) g.deleteAttribute(k); g.computeVertexNormals(); g.boundingBox = g.boundingSphere = null;
    const m = new THREE.Mesh(g, o.material); m.name = o.name; m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale);
    for (const c of [...o.children]) m.add(c); o.parent.add(m); o.removeFromParent();
  }
}
function prepare(g, name) {
  freezeSkins(g.scene);
  g.scene.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    const m = o.material;
    if (/^island_tree/.test(name) && m && (m.alphaTest > 0 || m.transparent)) { m.color.setRGB(1.9, 1.95, 1.6); m.roughness = 0.8; }   // feuillage d'olivier argenté
    if (name === 'service_pistol' && m) { m.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb = vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.55, 0.15 ) ) ) * vec3( 1.0, 0.9, 0.8 );'); }; m.customProgramCacheKey = () => 'poignee'; }   // plaquettes bleues -> sombres
    if (m) {
      m.envMapIntensity = /peinture|vitre|chrome|jante/.test(m.name) ? 1.5 : 0.8; if (m.transparent && m.opacity > 0.98) m.transparent = false;
      // la transmission (KHR_materials_transmission) oblige Three à redessiner toute la scène opaque une 2e fois :
      // un verre simplement transparent suffit pour des bouteilles et des lustres
      if (new URLSearchParams(location.search).get('perf') !== '0' && m.transmission > 0) { m.transmission = 0; m.transparent = true; m.opacity = Math.min(m.opacity, 0.42); m.depthWrite = false; m.roughness = Math.min(m.roughness, 0.15); }
    }
  });
  return g.scene;
}
function pump() {
  if (KTX.loader) loader.setKTX2Loader(KTX.loader);
  while (active < MAX && queue.length) {
    // d'abord la pièce où l'on se trouve, puis ses voisines et les prochains arrêts de la visite (MODELS.prefer, par ordre
    // de priorité), puis le reste dans l'ordre
    let k = 0, best = 1e9; queue.forEach((j, i) => { const r = rank(j.name); if (r < best) { best = r; k = i; } });
    const job = queue.splice(k, 1)[0]; active++;
    const useKtx = KTX.on && KTX.loader && !(manifest && manifest[job.name]);
    const first = useKtx ? loader.loadAsync(`assets/models/ktx2/${job.name}.glb`).then(g => { KTX.used++; return g; })
      .catch(e => { KTX.fallback++; console.info('KTX2 indisponible pour', job.name, '- repli WebP'); return loader.loadAsync(urlOf(job.name)); })
      : loader.loadAsync(urlOf(job.name)).catch(() => loader.loadAsync(`assets/models/ktx2/${job.name}.glb`));
    first.then(g => job.res(prepare(g, job.name)))
      .catch(e => { console.warn('modèle', job.name, e); job.rej(e); })
      .finally(() => { SETTLED.add(job.name); active--; pump(); });
  }
}
export function loadModel(name, priority = false) {
  if (!cache.has(name)) cache.set(name, new Promise((res, rej) => { (priority ? queue.unshift.bind(queue) : queue.push.bind(queue))({ name, res, rej }); pump(); }));
  return cache.get(name);
}
const localMatrix = (o = {}) => {
  const s = o.s || 1;
  return new THREE.Matrix4().compose(new THREE.Vector3(o.x || 0, o.y || 0, o.z || 0), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), o.ry || 0), new THREE.Vector3(o.sx || s, o.sy || s, o.sz || s));
};
// version détaillée à moins de `d` mètres, version légère (<nom>_lo) au-delà
export function modelLOD(g, name, o = {}, d = 8) {
  const L = new THREE.LOD(), a = new THREE.Group(), b = new THREE.Group(); L.addLevel(a, 0); L.addLevel(b, d); g.add(L);
  model(a, name, o); model(b, name + '_lo', o); return L;
}
// ajoute une copie du modèle dans le groupe g (coordonnées locales), quand il est prêt
export function model(g, name, o = {}) {
  MODELS.total++; note(name); const req = { g, name }; MODELS.asked.push(req);
  MODELS.onProgress?.();
  req.ready = loadModel(name).then(src => {
    const m = src.clone(true);
    m.position.set(o.x || 0, o.y || 0, o.z || 0);
    m.rotation.y = o.ry || 0;
    const s = o.s || 1; m.scale.set(o.sx || s, o.sy || s, o.sz || s);
    if (o.tint) m.traverse(c => { if (c.isMesh) { c.material = c.material.clone(); c.material.color.multiply(new THREE.Color(o.tint)); } });
    if (o.noShadow) m.traverse(c => { if (c.isMesh) c.castShadow = false; });
    m.userData.glb = name;
    g.add(m);
    if (o.hide) for (const h of o.hide) h.visible = false;
    MODELS.onLoad?.(m);
  }).catch(e => fail(name, e)).finally(() => { MODELS.done++; MODELS.onProgress?.(); });
}

// ---------- copies instanciées ----------
// toutes les copies d'un nom sont dessinées par un InstancedMesh par maillage du modèle (un appel de dessin par maillage)
const INST = new Map();
const levelOf = o => { while (o.parent && o.parent.parent) o = o.parent; return o; };   // groupe de niveau (enfant direct de la scène)
// passe 4 : copies regroupées par pièce (groupe « meubles-… ») pour qu'elles suivent le tri des pièces ; sinon par niveau
const topOf = o => { if (MODELS.perf4) for (let q = o; q; q = q.parent) if (q.name?.startsWith('meubles-')) return q; return levelOf(o); };
// meuble supprimé par l'utilisateur : la racine du meuble (userData.item) est masquée. Une pièce simplement masquée par le
// tri (passe 4) ne compte pas : avant, ses copies étaient perdues pour toujours (chaises de la cuisine absentes).
const deleted = o => { for (; o; o = o.parent) if (o.userData.item) return !o.visible; return false; };
export function modelInst(g, name, o = {}) {
  MODELS.total++; note(name); MODELS.asked.push({ g, name, inst: true, o }); MODELS.onProgress?.();
  let e = INST.get(name);
  if (!e) {
    e = { list: [] }; INST.set(name, e);
    loadModel(name).then(src => buildInst(src, e.list, name)).catch(err => fail(name, err))
      .finally(() => { MODELS.done += e.list.length; MODELS.onProgress?.(); });
  }
  e.list.push({ g, o });
}
function buildInst(src, list, name) {
  src.updateMatrixWorld(true);
  const byTop = new Map();
  for (const p of list) {
    if (!p.g.parent || deleted(p.g)) continue;     // meuble supprimé dans une ancienne sauvegarde
    p.g.updateWorldMatrix(true, false);
    const top = topOf(p.g); top.updateWorldMatrix(true, false);
    const M = new THREE.Matrix4().copy(top.matrixWorld).invert().multiply(p.g.matrixWorld).multiply(localMatrix(p.o));
    // dehors : un lot par carré de 30 m, pour que le test de champ de vision serve encore
    const key = top.name === 'ext' ? 'd' + Math.floor(M.elements[12] / 30) + ',' + Math.floor(M.elements[14] / 30) : top;
    (byTop.get(key) || byTop.set(key, { top, Ms: [] }).get(key)).Ms.push(M);
  }
  for (const { top, Ms } of byTop.values()) src.traverse(c => {
    if (!c.isMesh) return;
    const im = new THREE.InstancedMesh(c.geometry, c.material, Ms.length);
    Ms.forEach((M, i) => im.setMatrixAt(i, new THREE.Matrix4().multiplyMatrices(M, c.matrixWorld)));
    im.castShadow = c.castShadow; im.receiveShadow = true; im.userData.inst = src.uuid; im.userData.instName = name; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
    top.add(im); MODELS.instanced++;
  });
  MODELS.onLoad?.();
}

// ---------- niveaux de détail instanciés (oliviers : modèle détaillé de près, allégé au loin) ----------
const LODS = [];
export function modelInstLOD(parent, hi, lo, x, y, s, rotDeg, dist = 22) {
  let e = LODS.find(l => l.hi === hi && l.lo === lo && l.parent === parent);
  if (!e) {
    e = { hi, lo, parent, dist, list: [], sets: null, near: null };
    LODS.push(e);
    // chargement de la version légère d'abord (visible partout au départ), puis de la détaillée
    MODELS.total += 2; MODELS.onProgress?.();
    Promise.all([loadModel(lo), loadModel(hi)]).then(([sLo, sHi]) => buildLOD(e, sHi, sLo)).catch(err => fail(hi, err))
      .finally(() => { MODELS.done += 2; MODELS.onProgress?.(); });
  }
  e.list.push(new THREE.Matrix4().compose(new THREE.Vector3(x, 0, -y), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotDeg * Math.PI / 180), new THREE.Vector3(s, s, s)));
}
function buildLOD(e, sHi, sLo) {
  const mk = src => { src.updateMatrixWorld(true); const out = []; src.traverse(c => { if (!c.isMesh) return; const im = new THREE.InstancedMesh(c.geometry, c.material, e.list.length); im.count = 0; im.castShadow = true; im.receiveShadow = true; e.parent.add(im); out.push({ im, base: c.matrixWorld.clone() }); MODELS.instanced++; }); return out; };
  e.sets = { hi: mk(sHi), lo: mk(sLo), far: [] };
  for (const { im } of e.sets.hi) im.layers.set(2);      // calque 2 : jamais rendu par les caméras de surveillance
  // imposteur (passe 4) : deux cartes croisées pré-rendues depuis la version légère, au-delà de IMP_D mètres
  const imp = impostorOf(sLo);
  if (imp) { const im = new THREE.InstancedMesh(imp.geo, imp.mat, e.list.length); im.count = 0; im.castShadow = false; im.receiveShadow = false; e.parent.add(im); e.sets.far.push({ im, base: new THREE.Matrix4() }); }
  e.near = null;
  MODELS.updateLOD?.(true);
}
// ---------- imposteurs : rendu orthographique face + profil dans une texture 512 x 256 ----------
export const IMP_D = 25;
const IMP = new Map();
function impostorOf(src) {
  const R = MODELS.renderer; if (!R || MODELS.noImpostor) return null;
  if (IMP.has(src)) return IMP.get(src);
  src.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(src), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  const S = 512, rt = new THREE.WebGLRenderTarget(S * 2, S, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  // rendu de la couleur seule (sans éclairage, feuilles découpées net) : la scène éclaire ensuite l'imposteur une seule fois
  const sc = new THREE.Scene();
  const obj = src.clone(true); obj.traverse(c => {
    if (!c.isMesh) return; c.castShadow = c.receiveShadow = false;
    const m = c.material, cut = m.transparent || m.alphaTest > 0 || !!m.alphaMap;
    c.material = new THREE.MeshBasicMaterial({ map: m.map, alphaMap: m.alphaMap, color: m.color, alphaTest: cut ? 0.2 : 0, side: THREE.DoubleSide, toneMapped: false });
  }); sc.add(obj);
  const half = Math.max(size.x, size.z) / 2 * 1.02, hy = size.y / 2 * 1.02;
  const cam = new THREE.OrthographicCamera(-half, half, hy, -hy, 0.01, 200);
  const prev = { rt: R.getRenderTarget(), ac: R.autoClear, cc: R.getClearColor(new THREE.Color()), ca: R.getClearAlpha(), sm: R.shadowMap.enabled };
  R.shadowMap.enabled = false; R.setClearColor(0x4a5236, 0);   // fond transparent couleur feuillage : les mipmaps ne noircissent pas les bords
  rt.viewport.set(0, 0, S * 2, S); R.setRenderTarget(rt); R.clear();
  R.autoClear = false;
  for (const [i, d] of [[0, new THREE.Vector3(0, 0, 1)], [1, new THREE.Vector3(1, 0, 0)]]) {
    rt.viewport.set(i * S, 0, S, S); R.setRenderTarget(rt);
    cam.position.copy(ctr).addScaledVector(d, 80); cam.lookAt(ctr); cam.updateMatrixWorld(true);
    R.render(sc, cam);
  }
  R.setRenderTarget(prev.rt); R.autoClear = prev.ac; R.setClearColor(prev.cc, prev.ca); R.shadowMap.enabled = prev.sm;
  // géométrie : carte de face (plan XY) + carte de profil (plan ZY), normales vers le haut (éclairées comme une ramure)
  const w = half * 2, h = hy * 2, y0 = ctr.y - hy;
  const pos = [], uv = [], idx = [];
  const quad = (a, b, u0) => { const n = pos.length / 3; for (const [p, q] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { pos.push(ctr.x + a * (p - 0.5) * w, y0 + q * h, ctr.z + b * (p - 0.5) * w); uv.push(u0 + p * 0.5, q); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3, n, n + 2, n + 1, n, n + 3, n + 2); };   // recto et verso : même normale vers le haut des deux côtés
  quad(1, 0, 0); quad(0, -1, 0.5);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const mat = new THREE.MeshStandardMaterial({ map: rt.texture, alphaTest: 0.3, side: THREE.FrontSide, shadowSide: THREE.DoubleSide, roughness: 1, metalness: 0, envMapIntensity: 0.8 });
  const out = { geo, mat, rt }; IMP.set(src, out); return out;
}
const tmpV = new THREE.Vector3(), tmpM = new THREE.Matrix4();
// classe de chaque copie : 'hi' (près, qualité haute), 'lo', 'far' (imposteur, en visite seulement)
MODELS.updateLOD = function (force, cam) {
  if (cam) MODELS._cam = cam;
  const c = MODELS._cam; if (!c) return;
  let changed = false;
  for (const e of LODS) {
    if (!e.sets) continue;
    const d = e.dist * (MODELS.lodScale ?? 1), far = MODELS.impostors && e.sets.far.length ? (MODELS.impD ?? IMP_D) : Infinity;
    const cls = e.list.map(M => { const x = tmpV.setFromMatrixPosition(M).distanceTo(c); return x < d ? 'hi' : x >= far ? 'far' : 'lo'; });
    if (!force && e.near && cls.every((v, i) => v === e.near[i])) continue;
    e.near = cls; changed = true;
    for (const key of ['hi', 'lo', 'far']) for (const { im, base } of e.sets[key]) {
      let n = 0;
      e.list.forEach((M, i) => { if (cls[i] === key) im.setMatrixAt(n++, tmpM.multiplyMatrices(M, base)); });
      im.count = n; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
    }
  }
  if (changed) MODELS.onLoad?.();
};

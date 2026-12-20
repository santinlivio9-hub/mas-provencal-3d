// Modèles 3D photoréalistes (Poly Haven, CC0) chargés en arrière-plan
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();
const queue = [];
let active = 0;
const MAX = 4;
export const MODELS = { total: 0, done: 0, onLoad: null, onProgress: null };

// les modèles sont stockés comme ressources de l'artefact : nom -> adresse
let manifest = null;
const manifestP = fetch('assets/models.json').then(r => r.json()).then(m => { manifest = m; }).catch(() => { manifest = {}; });
function urlOf(name) { return manifest && manifest[name] ? manifest[name] : `assets/models/${name}.glb`; }
function pump() {
  if (!manifest) { manifestP.then(pump); return; }
  while (active < MAX && queue.length) {
    const job = queue.shift(); active++;
    loader.loadAsync(urlOf(job.name)).then(g => {
      g.scene.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = true;
        const m = o.material;
        if (m) { m.envMapIntensity = 0.8; if (m.transparent && m.opacity > 0.98) m.transparent = false; }
      });
      job.res(g.scene);
    }).catch(e => { console.warn('modèle', job.name, e); job.rej(e); })
      .finally(() => { active--; pump(); });
  }
}
export function loadModel(name, priority = false) {
  if (!cache.has(name)) cache.set(name, new Promise((res, rej) => { (priority ? queue.unshift.bind(queue) : queue.push.bind(queue))({ name, res, rej }); pump(); }));
  return cache.get(name);
}
// ajoute une copie du modèle dans le groupe g (coordonnées locales), quand il est prêt
export function model(g, name, o = {}) {
  MODELS.total++;
  MODELS.onProgress?.();
  loadModel(name).then(src => {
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
  }).catch(() => { }).finally(() => { MODELS.done++; MODELS.onProgress?.(); });
}

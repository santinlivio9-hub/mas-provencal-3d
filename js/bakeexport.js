// Export de la maison pour le précalcul Blender (tools/bake) : chargé seulement avec ?bake=export.
// - surfaces à précalculer (sols, murs, plafonds des pièces) : un objet par surface, nommé LM|pièce|type|n,
//   avec en UV principal le jeu uv1 calculé par lightmap.js (le même que dans le site) ;
// - tout le reste (murs extérieurs, toitures, menuiseries, mobilier) fusionné par couleur, sans UV : sert d'obstacle
//   et de surface de rebond. Verre, abat-jour, ampoules et objets émissifs sont exclus.
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

const avgCache = new Map();
function mapAverage(tex) {
  const img = tex?.image;
  if (!img || !(img.width > 0)) return null;
  if (avgCache.has(img)) return avgCache.get(img);
  let col = null;
  try {
    const cv = document.createElement('canvas'); cv.width = cv.height = 8;
    const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 8, 8);
    const d = x.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    col = new THREE.Color().setRGB(r / 64 / 255, g / 64 / 255, b / 64 / 255, THREE.SRGBColorSpace);
  } catch (e) { col = null; }
  avgCache.set(img, col); return col;
}
function albedo(m) {
  const c = m.color ? m.color.clone() : new THREE.Color(0.6, 0.6, 0.6);
  const u = m.userData?.avg, a = m.map ? (u ? new THREE.Color().setRGB(u[0] / 255, u[1] / 255, u[2] / 255, THREE.SRGBColorSpace) : mapAverage(m.map)) : null; if (a) c.multiply(a);
  return c;
}
function skipMat(m, skip) {
  if (!m || skip.has(m)) return true;
  if (m.name === 'feuillage' || (m.alphaTest > 0 && m.map)) return true;      // cartes de feuillage : un plan opaque ferait trop d'ombre
  if (m.isMeshBasicMaterial || m.isShaderMaterial || m.isPointsMaterial || m.isLineBasicMaterial || m.isSpriteMaterial) return true;
  if (m.transparent && m.opacity < 0.95) return true;
  if (m.transmission > 0) return true;
  if (m.emissiveIntensity > 0.5 && m.emissive && m.emissive.getHex() !== 0) return true;
  return false;
}
function shown(o, stop, skip) { for (let p = o; p && p !== stop; p = p.parent) if (!p.visible || skip.has(p)) return false; return true; }

export async function exportBake({ groups, targets, skipMats, skipRoots = new Set(), meta }) {
  const out = new THREE.Scene();
  const tset = new Set(targets.map(t => t.mesh));
  const n = new THREE.Matrix3(), v = new THREE.Vector3();
  let i = 0;
  // surfaces précalculées
  const hidden = [];          // faces de mur sans surface en UV (chants, jonctions, tableaux) : obstacles seulement
  for (const t of targets) {
    const m = t.mesh, g = m.geometry; m.updateWorldMatrix(true, false);
    const pos = g.attributes.position, uv1 = g.attributes.uv1;
    const P = new Float32Array(pos.count * 3);
    for (let k = 0; k < pos.count; k++) { v.fromBufferAttribute(pos, k).applyMatrix4(m.matrixWorld); P.set([v.x, v.y, v.z], k * 3); }
    const ng = new THREE.BufferGeometry();
    ng.setAttribute('position', new THREE.BufferAttribute(P, 3));
    ng.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv1.array), 2));
    if (g.index) ng.setIndex(g.index.clone());
    if (t.kind.startsWith('wall')) {
      // ces faces se replient sur une ligne de la carte et y écraseraient la lumière de la face visible
      const I = g.index ? Array.from(g.index.array) : Array.from({ length: pos.count }, (_, k) => k), keep = [], drop = [];
      const U = uv1.array;
      for (let k = 0; k < I.length; k += 3) {
        const [a, b, c] = [I[k], I[k + 1], I[k + 2]];
        const area = Math.abs((U[b * 2] - U[a * 2]) * (U[c * 2 + 1] - U[a * 2 + 1]) - (U[c * 2] - U[a * 2]) * (U[b * 2 + 1] - U[a * 2 + 1]));
        (area > 1e-9 ? keep : drop).push(a, b, c);
      }
      ng.setIndex(keep);
      if (drop.length) { const hg = new THREE.BufferGeometry(); hg.setAttribute('position', ng.attributes.position); hg.setIndex(drop); hidden.push([hg, m.material]); }
    }
    // plafonds : géométrie tournée vers le haut (vue en double face dans le site) -> on retourne les triangles
    if (t.kind === 'ceil') {
      if (!ng.index) ng.setIndex(Array.from({ length: pos.count }, (_, k) => k));
      const I = ng.index.array; for (let k = 0; k < I.length; k += 3) { const x = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = x; }
    }
    ng.computeVertexNormals();
    const mm = Array.isArray(m.material) ? m.material[0] : m.material;
    const mesh = new THREE.Mesh(ng, new THREE.MeshStandardMaterial({ color: albedo(mm), roughness: 1, metalness: 0 }));
    mesh.name = `LM|${t.room}|${t.kind}|${i++}`; out.add(mesh);
  }
  // obstacles, fusionnés par couleur
  const buckets = new Map();
  const push = (geo, mw, mat) => {
    const c = albedo(mat), key = [c.r, c.g, c.b].map(x => Math.round(Math.min(1, x) * 15)).join(',');
    let b = buckets.get(key); if (!b) { b = { c, P: [], I: [], n: 0 }; buckets.set(key, b); }
    const pos = geo.attributes.position; if (!pos) return;
    const base = b.n;
    for (let k = 0; k < pos.count; k++) { v.fromBufferAttribute(pos, k).applyMatrix4(mw); b.P.push(v.x, v.y, v.z); }
    if (geo.index) for (let k = 0; k < geo.index.count; k++) b.I.push(base + geo.index.getX(k));
    else for (let k = 0; k < pos.count; k++) b.I.push(base + k);
    b.n += pos.count;
  };
  const mw = new THREE.Matrix4(), im = new THREE.Matrix4();
  let tri = 0;
  for (const [hg, mat] of hidden) push(hg, new THREE.Matrix4(), Array.isArray(mat) ? mat[0] : mat);
  for (const G of groups) {
    G.updateMatrixWorld(true);
    G.traverse(o => {
      if (!o.isMesh || tset.has(o) || !shown(o, G.parent, skipRoots)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const geo = o.geometry; if (!geo?.attributes.position) return;
      // multi-matériaux : chaque groupe avec son matériau
      const parts = Array.isArray(o.material) && geo.groups.length ? geo.groups.map(gr => ({ gr, m: mats[gr.materialIndex] })) : [{ gr: null, m: mats[0] }];
      for (const { gr, m } of parts) {
        if (skipMat(m, skipMats)) continue;
        let sub = geo;
        if (gr) {
          sub = new THREE.BufferGeometry(); sub.setAttribute('position', geo.attributes.position);
          if (geo.index) sub.setIndex(Array.from(geo.index.array.slice(gr.start, gr.start + gr.count)));
          else sub.setIndex(Array.from({ length: Math.min(gr.count, geo.attributes.position.count - gr.start) }, (_, k) => gr.start + k));
        }
        if (o.isInstancedMesh) {
          const nTri = (sub.index ? sub.index.count : sub.attributes.position.count) / 3;
          if (nTri * o.count > 400000) continue;
          for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, im); mw.multiplyMatrices(o.matrixWorld, im); push(sub, mw, m); }
          tri += nTri * o.count;
        } else { push(sub, o.matrixWorld, m); tri += (sub.index ? sub.index.count : sub.attributes.position.count) / 3; }
      }
    });
  }
  let j = 0;
  for (const b of buckets.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.P), 3));
    g.setIndex(b.n > 65535 ? new THREE.Uint32BufferAttribute(b.I, 1) : new THREE.Uint16BufferAttribute(b.I, 1));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: b.c, roughness: 1, metalness: 0 }));
    mesh.name = `OCC|${j++}`; out.add(mesh);
  }
  const glb = await new GLTFExporter().parseAsync(out, { binary: true });
  return { glb, meta: { ...meta, targets: targets.length, occluderTris: Math.round(tri), buckets: buckets.size } };
}

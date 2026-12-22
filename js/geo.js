// Aides géométriques. Repère plan : x = est, y = nord, z = hauteur.
// Repère Three : X = est, Y = haut, Z = sud  =>  (x, y, z)plan -> (x, z, -y)three
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { SimplifyModifier } from 'three/addons/modifiers/SimplifyModifier.js';

export const D2R = Math.PI / 180;

export function uvBox(g, w, h, d) {
  const uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0], uv.getY(i) * dims[f][1]);
  }
  return g;
}
export function mesh(g, mat, cast = true) { const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; return m; }

// ---------- boîte biseautée ----------
// Chaque face est une grille 4 × 4 (lignes à ±demi-côté et ±(demi-côté − r)) ; chaque sommet est ramené sur une boîte
// arrondie : c = sommet borné à la boîte intérieure (demi-côtés − r), p = c + r · normalize(sommet − c).
// Une arête = 2 bandes (une par face) : profil arrondi à 2 segments ; coin = 3 quarts de bande. Normales lissées
// (normalize(p − c)) : l'arête « accroche » la lumière comme un vrai chant adouci. 108 triangles (12 pour une boîte vive).
// UV en mètres, même orientation que BoxGeometry + uvBox (les textures restent posées pareil) ; 6 groupes px, nx, py, ny, pz, nz.
const FACES = [
  { n: 0, sn: 1, u: 2, du: -1, v: 1, dv: 1 }, { n: 0, sn: -1, u: 2, du: 1, v: 1, dv: 1 },
  { n: 1, sn: 1, u: 0, du: 1, v: 2, dv: -1 }, { n: 1, sn: -1, u: 0, du: 1, v: 2, dv: 1 },
  { n: 2, sn: 1, u: 0, du: 1, v: 1, dv: 1 }, { n: 2, sn: -1, u: 0, du: -1, v: 1, dv: 1 },
];
export function bevelRadius(w, h, d) {
  const mn = Math.min(w, h, d);
  if (mn < 0.015) return 0;                          // tiges, filets, plaques fines : arêtes vives
  return Math.min(0.02, Math.max(0.006, 0.08 * mn), 0.3 * mn);
}
export function bevelBoxGeo(w, h, d, r = bevelRadius(w, h, d)) {
  if (!(r > 0.002)) return uvBox(new THREE.BoxGeometry(w, h, d), w, h, d);
  const H = [w / 2, h / 2, d / 2], I = H.map(x => x - r);
  const pos = new Float32Array(6 * 16 * 3), nor = new Float32Array(6 * 16 * 3), uv = new Float32Array(6 * 16 * 2), idx = [];
  const g = new THREE.BufferGeometry(), p = [0, 0, 0];
  FACES.forEach((F, f) => {
    const su = [-H[F.u], -I[F.u], I[F.u], H[F.u]], sv = [-H[F.v], -I[F.v], I[F.v], H[F.v]];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const k = f * 16 + j * 4 + i;
      p[F.n] = F.sn * H[F.n]; p[F.u] = F.du * su[i]; p[F.v] = F.dv * sv[j];
      let nx = 0, ny = 0, nz = 0;
      const c = [Math.max(-I[0], Math.min(I[0], p[0])), Math.max(-I[1], Math.min(I[1], p[1])), Math.max(-I[2], Math.min(I[2], p[2]))];
      nx = p[0] - c[0]; ny = p[1] - c[1]; nz = p[2] - c[2];
      const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
      pos[k * 3] = c[0] + nx * r; pos[k * 3 + 1] = c[1] + ny * r; pos[k * 3 + 2] = c[2] + nz * r;
      nor[k * 3] = nx; nor[k * 3 + 1] = ny; nor[k * 3 + 2] = nz;
      uv[k * 2] = su[i] + H[F.u]; uv[k * 2 + 1] = sv[j] + H[F.v];
    }
    const start = idx.length;
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
      const a = f * 16 + j * 4 + i, b = a + 1, c2 = a + 4, e = a + 5;
      idx.push(a, b, e, a, e, c2);
    }
    g.addGroup(start, idx.length - start, f);
  });
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
// passe 4 : optimisations de rendu (?perf=0 pour revenir au rendu d'avant)
export const PERF4 = typeof location === 'undefined' || new URLSearchParams(location.search).get('perf') !== '0';
// boîte en coordonnées locales Three (x droite, y haut, z avant), arêtes adoucies (passe 4)
export function B(p, w, h, d, mat, x = 0, y = 0, z = 0, ry = 0) {
  const m = mesh(bevelBoxGeo(w, h, d), mat);
  m.position.set(x, y, z); if (ry) m.rotation.y = ry; p && p.add(m); return m;
}
// boîte à arêtes vives (surfaces d'architecture)
export function Bs(p, w, h, d, mat, x = 0, y = 0, z = 0, ry = 0) {
  const m = mesh(uvBox(new THREE.BoxGeometry(w, h, d), w, h, d), mat);
  m.position.set(x, y, z); if (ry) m.rotation.y = ry; p && p.add(m); return m;
}
// boîte posée au sol : y = bas de la boîte
export function Bf(p, w, h, d, mat, x, yb, z, ry = 0) { return B(p, w, h, d, mat, x, yb + h / 2, z, ry); }
export function R(p, w, h, d, r, mat, x = 0, y = 0, z = 0, seg = 3) {
  const g = new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2, h / 2, d / 2) * 0.999);
  // UV en mètres projetées selon l'axe dominant de la normale (avant : étirées selon la plus grande dimension)
  const uv = g.attributes.uv, P = g.attributes.position, N = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)), az = Math.abs(N.getZ(i));
    if (ax >= ay && ax >= az) uv.setXY(i, -Math.sign(N.getX(i)) * P.getZ(i) + d / 2, P.getY(i) + h / 2);
    else if (ay >= az) uv.setXY(i, P.getX(i) + w / 2, -Math.sign(N.getY(i)) * P.getZ(i) + d / 2);
    else uv.setXY(i, Math.sign(N.getZ(i)) * P.getX(i) + w / 2, P.getY(i) + h / 2);
  }
  const m = mesh(g, mat); m.position.set(x, y, z); p && p.add(m); return m;
}
export function C(p, rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 20, open = false) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * Math.PI * Math.max(rt, rb), uv.getY(i) * h);
  const m = mesh(g, mat); m.position.set(x, y, z); p && p.add(m); return m;
}
export function S(p, r, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 16) {
  const m = mesh(new THREE.SphereGeometry(r, seg, Math.max(6, seg * 0.6 | 0)), mat);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); p && p.add(m); return m;
}
export function lathe(p, pts, mat, seg = 28, x = 0, y = 0, z = 0) {
  const m = mesh(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg), mat);
  m.position.set(x, y, z); p && p.add(m); return m;
}
// plaque à partir d'une forme 2D (x, y) extrudée en z
export function ext(p, shape, depth, mat, opts = {}) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: !!opts.bevel, bevelSize: opts.bevel || 0, bevelThickness: opts.bevel || 0, bevelSegments: 2, curveSegments: opts.curve || 12 });
  const m = mesh(g, mat); p && p.add(m); return m;
}
// rectangle + arc (arche plein cintre si rise=w/2, sinon segmentaire)
export function archPath(path, u0, u1, z0, z1, rise) {
  const w = u1 - u0, uc = (u0 + u1) / 2;
  path.moveTo(u0, z0); path.lineTo(u1, z0);
  if (!rise) { path.lineTo(u1, z1); path.lineTo(u0, z1); path.lineTo(u0, z0); return path; }
  const R = rise >= w / 2 - 1e-6 ? w / 2 : (w * w / 4 + rise * rise) / (2 * rise);
  const cy = z1 - R;
  path.lineTo(u1, z1 - rise);
  const a0 = Math.atan2(z1 - rise - cy, u1 - uc), a1 = Math.atan2(z1 - rise - cy, u0 - uc);
  path.absarc(uc, cy, R, a0, a1, false);
  path.lineTo(u0, z0);
  return path;
}
export function archShape(w, h, rise) { return archPath(new THREE.Shape(), -w / 2, w / 2, 0, h, rise); }

// place un objet en coordonnées plan
export function put(o, x, y, z = 0, rotDeg = 0) { o.position.set(x, z, -y); o.rotation.y = rotDeg * D2R; return o; }

// fusionne les maillages d'un groupe par matériau (moins d'appels de dessin)
export function compact(group) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map(), victims = [];
  const visit = (o) => {
    for (const ch of [...o.children]) {
      if (ch.userData.keep) continue;
      // surfaces précalculées (uv1) et objets cliquables : jamais fusionnés
      if (ch.isMesh && !ch.isInstancedMesh && !ch.isSkinnedMesh && !ch.geometry.attributes.uv1 && !ch.userData.interact) {
        const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
        let g = ch.geometry.index ? ch.geometry.toNonIndexed() : ch.geometry.clone();
        g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, ch.matrixWorld));
        if (ch.matrixWorld.determinant() < 0) flip(g);
        for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
        if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        const parts = Array.isArray(ch.material) && g.groups.length ? g.groups.map(gr => [slice(g, gr.start, gr.count), mats[gr.materialIndex]]) : [[g, mats[0]]];
        for (const [pg, mat] of parts) {
          if (!mat) continue;
          const b = buckets.get(mat) || { list: [], cast: false, ro: 0 };
          pg.clearGroups(); b.list.push(pg); b.cast = b.cast || ch.castShadow; b.ro = Math.max(b.ro, ch.renderOrder); buckets.set(mat, b);
        }
        victims.push(ch);
      }
      if (ch.children.length) visit(ch);
    }
  };
  visit(group);
  for (const v of victims) v.parent.remove(v);
  for (const [mat, b] of buckets) {
    const g = mergeGeometries(b.list, false);
    if (!g) continue;
    const m = mesh(g, mat, b.cast); m.renderOrder = b.ro; group.add(m);
  }
  return group;
}
// regroupe les objets fixes d'un niveau par matériau et par carré de `zone` mètres (jardin, toiture) ;
// restent à part : objets animés, cliquables, transparents, précalculés, copies instanciées, grands terrains
export function mergeStatic(group, zone, skip) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert(), bk = new Map(), c = new THREE.Vector3();
  const visit = o => {
    for (const ch of o.children) {
      if (skip.has(ch) || ch.userData.keep || ch.isLOD || !ch.visible || ch.userData.glb) continue;
      const m = ch.material, g = ch.geometry;
      if (ch.isMesh && !ch.isInstancedMesh && !Array.isArray(m) && !m.transparent && !ch.userData.interact && !g.attributes.uv1 && !g.attributes.color && g.attributes.normal && ch.layers.mask === 1 && !ch.children.length) {
        if (!g.boundingSphere) g.computeBoundingSphere();
        if (g.boundingSphere.radius < zone) {
          c.copy(g.boundingSphere.center).applyMatrix4(ch.matrixWorld);
          const k = [m.uuid, ch.castShadow, ch.receiveShadow, ch.renderOrder, Math.floor(c.x / zone), Math.floor(c.z / zone)].join();
          (bk.get(k) || bk.set(k, []).get(k)).push(ch);
        }
      }
      if (ch.children.length) visit(ch);
    }
  };
  visit(group); let n = 0;
  for (const L of bk.values()) {
    if (L.length < 2) continue;
    const gs = L.map(o => { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); if (o.matrixWorld.determinant() < 0) flip(g); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); g.morphAttributes = {}; if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.clearGroups(); return g; });
    const g = mergeGeometries(gs, false); if (!g) continue;
    const a = L[0], m = mesh(g, a.material, a.castShadow); m.receiveShadow = a.receiveShadow; m.renderOrder = a.renderOrder; m.customDepthMaterial = a.customDepthMaterial; group.add(m);
    for (const o of L) o.parent.remove(o); n += L.length - 1;
  }
  return n;
}
function slice(g, start, count) {
  const out = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv']) {
    const a = g.attributes[k]; if (!a) continue;
    out.setAttribute(k, new THREE.BufferAttribute(a.array.slice(start * a.itemSize, (start + count) * a.itemSize), a.itemSize));
  }
  return out;
}
function flip(g) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (const a of [p, n, uv]) {
    if (!a) continue;
    for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) {
      const t = a.array[i * a.itemSize + k]; a.array[i * a.itemSize + k] = a.array[(i + 2) * a.itemSize + k]; a.array[(i + 2) * a.itemSize + k] = t;
    }
  }
}

// instanciation simple : liste de matrices -> InstancedMesh
// passe 4 : au-delà de 24 copies, découpage en tuiles de 12 m (le test de champ de vision marche tuile par tuile)
// et chaque tuile est masquée en visite au-delà d'une distance liée à la taille de l'objet (VEG_TILES)
export const VEG_TILES = [];
const TILE = 12, TILE_CARDS = 40;       // feuillage en cartes : tuiles plus grandes, moins d'appels de dessin
function oneInst(geo, mat, mats, cast) {
  const im = new THREE.InstancedMesh(geo, mat, mats.length);
  mats.forEach((m, i) => im.setMatrixAt(i, m));
  im.castShadow = cast; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true;
  im.computeBoundingSphere();
  return im;
}
export function instanced(geo, mat, mats, cast = true) {
  if (!PERF4 || mats.length <= 24) return oneInst(geo, mat, mats, cast);
  const cells = new Map(), v = new THREE.Vector3(), TL = geo.userData.cards ? TILE_CARDS : TILE;
  for (const m of mats) { v.setFromMatrixPosition(m); const k = Math.floor(v.x / TL) + ',' + Math.floor(v.z / TL); (cells.get(k) || cells.set(k, []).get(k)).push(m); }
  if (!geo.boundingSphere) geo.computeBoundingSphere();
  const far = Math.max(30, geo.boundingSphere.radius * 60), g = new THREE.Group();
  for (const list of cells.values()) { const im = oneInst(geo, mat, list, cast); g.add(im); VEG_TILES.push({ im, far, c: null, r: 0 }); }
  return g;
}
const _vt = new THREE.Vector3();
// version allégée (~40 % des sommets) des petites plantes, calculée à la première utilisation
const LO = new Map(); let simp = null;
function loGeo(geo) {
  if (geo.userData.cards) return null;             // cartes alpha : déjà légères
  if (LO.has(geo)) return LO.get(geo);
  let lo = null;
  const n = (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
  if (n > 60 && n < 3000) try {
    simp = simp || new SimplifyModifier();
    const m = mergeVertices(geo.index ? geo : geo.clone()), g = simp.modify(m, Math.floor(m.attributes.position.count * 0.6));
    if (g.attributes.position.count > 8) { g.computeBoundingSphere(); lo = g; }
  } catch (e) { lo = null; }
  LO.set(geo, lo); return lo;
}
// appelé en visite / visite guidée (on = vrai) ou en maquette (tout visible) : tuiles lointaines masquées,
// tuiles à plus de 8 m en version allégée (2 niveaux de détail)
export function cullVegTiles(cam, on, k = 1) {
  for (const t of VEG_TILES) {
    if (!t.c) { t.im.updateWorldMatrix(true, false); t.c = t.im.boundingSphere.center.clone().applyMatrix4(t.im.matrixWorld); t.r = t.im.boundingSphere.radius; t.hi = t.im.geometry; }
    const d = _vt.copy(t.c).distanceTo(cam) - t.r, vis = !on || d < t.far * k;
    if (t.im.visible !== vis) t.im.visible = vis;
    if (!vis) continue;
    const g = on && d > 8 ? (loGeo(t.hi) || t.hi) : t.hi;
    if (t.im.geometry !== g) t.im.geometry = g;
  }
}
export function mtx(x, y, z, ry = 0, sx = 1, sy = sx, sz = sx) {
  const m = new THREE.Matrix4();
  m.compose(new THREE.Vector3(x, z, -y), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(sx, sy, sz));
  return m;
}
// boule de feuillage irrégulière
export function blob(r, detail = 1, jitter = 0.25, seed = 1) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  const p = g.attributes.position;
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const map = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!map.has(key)) map.set(key, 1 + (rnd() - 0.5) * 2 * jitter);
    const k = map.get(key);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
  }
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  const m = mergeVertices(g, 1e-3);
  m.computeVertexNormals();
  return m;
}
export { mergeGeometries };

// ---------- textiles ----------
// lisse les normales des sommets confondus (coutures de la boîte arrondie)
export function smoothNormals(g) {
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, acc = new Map(), key = i => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), a = acc.get(k) || [0, 0, 0]; a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); acc.set(k, a); }
  for (let i = 0; i < p.count; i++) { const a = acc.get(key(i)), L = Math.hypot(...a) || 1; n.setXYZ(i, a[0] / L, a[1] / L, a[2] / L); }
  return g;
}
// coussin bombé et légèrement déformé (dessus gonflé, flancs arrondis, petits plis)
export function puffyGeo(w, h, d, r, seed = 1, bulge = 0.35) {
  const g = new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2, h / 2, d / 2) * 0.999);
  const p = g.attributes.position, uv = g.attributes.uv, s = Math.max(w, h, d);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * s, uv.getY(i) * s);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const fx = Math.max(0, 1 - (2 * x / w) ** 2), fz = Math.max(0, 1 - (2 * z / d) ** 2), fy = Math.max(0, 1 - (2 * y / h) ** 2);
    if (y > 0) y += bulge * h * fx * fz * (y / (h / 2));
    else y -= 0.25 * bulge * h * fx * fz * (-y / (h / 2));
    x *= 1 + 0.05 * fy * fz; z *= 1 + 0.05 * fy * fx;
    y += 0.006 * Math.sin(x * 11 + seed) * Math.cos(z * 9 + seed * 2) * (y > 0 ? 1 : 0.3);
    p.setXYZ(i, x, y, z);
  }
  return smoothNormals(g);
}
export function puffy(p, w, h, d, r, mat, x = 0, y = 0, z = 0, seed = 1, bulge) {
  const m = mesh(puffyGeo(w, h, d, r, seed, bulge), mat); m.position.set(x, y, z); p && p.add(m); return m;
}
// passepoil : petit boudin suivant le pourtour arrondi d'un coussin, à la hauteur y (repère local du coussin)
export function piping(p, w, d, r, y, mat, x = 0, yy = 0, z = 0, rad = 0.007) {
  const pts = [], hw = w / 2 - r * 0.35, hd = d / 2 - r * 0.35, rc = r * 0.65;
  const corners = [[hw - rc, hd - rc, 0], [-hw + rc, hd - rc, Math.PI / 2], [-hw + rc, -hd + rc, Math.PI], [hw - rc, -hd + rc, Math.PI * 1.5]];
  for (const [cx, cz, a0] of corners) for (let k = 0; k <= 4; k++) { const a = a0 + k / 4 * Math.PI / 2; pts.push(new THREE.Vector3(cx + Math.cos(a) * rc, y, cz + Math.sin(a) * rc)); }
  const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'centripetal'), 48, rad, 5, true);
  const m = mesh(tube, mat, false); m.position.set(x, yy, z); p && p.add(m); return m;
}
// tissu à double face à partir d'une grille déformée (plaid, couette)
export function clothGeo(nu, nv, f) {
  const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const u = uv.getX(i), v = uv.getY(i); const [x, y, z, su, sv] = f(u, v); p.setXYZ(i, x, y, z); uv.setXY(i, su, sv); }
  g.computeVertexNormals();
  const back = g.clone(); const idx = back.index.array;
  for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 2]; idx[i + 2] = t; }
  const bn = back.attributes.normal; for (let i = 0; i < bn.count; i++) bn.setXYZ(i, -bn.getX(i), -bn.getY(i), -bn.getZ(i));
  // léger décalage de la face arrière vers l'intérieur
  const bp = back.attributes.position; for (let i = 0; i < bp.count; i++) bp.setXYZ(i, bp.getX(i) - bn.getX(i) * 0.006, bp.getY(i) - bn.getY(i) * 0.006, bp.getZ(i) - bn.getZ(i) * 0.006);
  return mergeGeometries([g, back]);
}

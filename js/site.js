// Décor extérieur : terrain, paysage, végétation, piscine, terrasse, annexes
import * as THREE from 'three';
import { MAT, T, rng } from './tex.js';
import { model, modelInstLOD } from './models.js';
import { B, Bf, C, R, S, lathe, mesh, uvBox, put, compact, instanced, mtx, blob, mergeGeometries, archPath, D2R, puffy, puffyGeo, piping } from './geo.js';
import { cypressCards, lavenderClump } from './veg.js';

export const SITE = { lights: {} };
const PROP = [-30, -32, 45, 42];

function rectPath(P, x0, y0, x1, y1) { return P.moveTo(x0, y0).lineTo(x0, y1).lineTo(x1, y1).lineTo(x1, y0).lineTo(x0, y0); }
function flat(parent, shape, mat, z, cast = false) {
  const m = mesh(new THREE.ShapeGeometry(shape, 4), mat, cast); m.rotation.x = -Math.PI / 2; m.position.y = z; parent.add(m); return m;
}
const vec = (a, b) => new THREE.Vector2(a, b);

// ---------- arbres (géométries fusionnées) ----------
function tint(g, col) {
  const c = new THREE.Color(col), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
function prep(g) { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g; }
function part(g, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0, col = 0xffffff) {
  g = prep(g.clone ? g.clone() : g);
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new THREE.Vector3(sx, sy, sz));
  g.applyMatrix4(m); return tint(g, col);
}
const VC = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.35 });
const VCs = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });

function oliveGeo() {
  const parts = [], r = rng(4);
  const bark = 0x6f6558;
  parts.push(part(new THREE.CylinderGeometry(0.16, 0.26, 1.3, 7), 0, 0.65, 0, 1, 1, 1, 0.12, 0.08, bark));
  for (let i = 0; i < 3; i++) parts.push(part(new THREE.CylinderGeometry(0.07, 0.12, 1.3, 6), Math.cos(i * 2.1) * 0.3, 1.6, Math.sin(i * 2.1) * 0.3, 1, 1, 1, Math.sin(i * 2.1) * 0.5, -Math.cos(i * 2.1) * 0.5, bark));
  const cols = [0x76825e, 0x6a7656, 0x838e6a, 0x707c5b];
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2, d = 0.6 + r() * 0.5;
    parts.push(part(blob(0.7, 2, 0.3, i + 3), Math.cos(a) * d, 2.2 + r() * 0.8, Math.sin(a) * d, 1.1 + r() * 0.4, 0.7 + r() * 0.2, 1.1 + r() * 0.4, 0, 0, cols[i % 4]));
  }
  parts.push(part(blob(0.8, 1, 0.3, 21), 0, 2.9, 0, 1.2, 0.7, 1.2, 0, 0, 0x7c8864));
  return mergeGeometries(parts);
}
function cypressGeo() {
  // cyprès : fuseau de nombreuses petites touffes, teintes variées
  const r = rng(5), parts = [part(new THREE.CylinderGeometry(0.08, 0.13, 1.0, 6), 0, 0.5, 0, 1, 1, 1, 0, 0, 0x5b4a3a)];
  const cols = [0x2c3f22, 0x34492a, 0x3b5230, 0x28381e, 0x415a34];
  for (let i = 0; i < 72; i++) {
    const t = i / 72, h = 0.7 + t * 6.6, rad = 0.62 * Math.sin(Math.min(1, (t + 0.08) * 1.15) * Math.PI) ** 0.8 + 0.06;
    const a = r() * 6.28, d = rad * (0.35 + r() * 0.45);
    const sz = 0.18 + rad * 0.45 * (0.7 + r() * 0.5);
    parts.push(part(blob(1, 0, 0.3, 100 + i), Math.cos(a) * d, h, Math.sin(a) * d, sz, sz * 1.5, sz, 0, 0, cols[(r() * cols.length) | 0]));
  }
  return mergeGeometries(parts);
}
// cyprès très léger (≈ 250 triangles au lieu de 1 464) pour le paysage et les haies lointaines :
// fuseau à silhouette irrégulière, facettes et teintes variées pour garder l'aspect touffu
function cypressFarGeo() {
  const g = new THREE.CylinderGeometry(0.5, 0.5, 1, 9, 13, false); g.translate(0, 0.5, 0);
  const p = g.attributes.position, r = rng(11);
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i), rad = 0.62 * Math.sin(Math.min(1, (t + 0.08) * 1.15) * Math.PI) ** 0.8 + 0.06;
    const x = p.getX(i), z = p.getZ(i), l = Math.hypot(x, z) || 1, j = t > 0.97 ? 0.2 : 0.7 + r() * 0.6;
    p.setXYZ(i, x / l * rad * j * 1.15, 0.4 + t * 7.2 + (r() - 0.5) * 0.25, z / l * rad * j * 1.15);
  }
  const ng = g.toNonIndexed(); ng.computeVertexNormals();          // normales par face : facettes = touffes
  const q = ng.attributes.position, col = new Float32Array(q.count * 3), c = new THREE.Color(), cols = [0x2c3f22, 0x34492a, 0x3b5230, 0x28381e, 0x415a34];
  for (let i = 0; i < q.count; i += 3) { c.setHex(cols[(r() * cols.length) | 0]); for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3); }
  ng.setAttribute('color', new THREE.BufferAttribute(col, 3)); ng.deleteAttribute('uv');
  return mergeGeometries([part(new THREE.CylinderGeometry(0.08, 0.13, 1.0, 5), 0, 0.5, 0, 1, 1, 1, 0, 0, 0x5b4a3a), ng]);
}
function planeTreeGeo() {
  const parts = [part(new THREE.CylinderGeometry(0.22, 0.32, 4.5, 8), 0, 2.25, 0, 1, 1, 1, 0, 0, 0xb5ad96)];
  const r = rng(8);
  for (let i = 0; i < 3; i++) parts.push(part(new THREE.CylinderGeometry(0.08, 0.15, 2.4, 6), Math.cos(i * 2.1) * 0.6, 5.2, Math.sin(i * 2.1) * 0.6, 1, 1, 1, Math.sin(i * 2.1) * 0.6, -Math.cos(i * 2.1) * 0.6, 0xa9a08a));
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28, d = 1 + r() * 1.4; parts.push(part(blob(1.4, 1, 0.3, i + 30), Math.cos(a) * d, 6.2 + r() * 1.5, Math.sin(a) * d, 1.1, 0.8, 1.1, 0, 0, [0x6f8a46, 0x7c9450, 0x66803f][i % 3])); }
  parts.push(part(blob(1.8, 1, 0.25, 44), 0, 7.6, 0, 1.2, 0.7, 1.2, 0, 0, 0x789248));
  return mergeGeometries(parts);
}
function fruitTreeGeo() {
  const r = rng(12), parts = [part(new THREE.CylinderGeometry(0.09, 0.14, 1.2, 7), 0, 0.6, 0, 1, 1, 1, 0, 0, 0x6a5444)];
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; parts.push(part(blob(0.6, 1, 0.3, i + 60), Math.cos(a) * 0.5, 1.8 + r() * 0.5, Math.sin(a) * 0.5, 1, 0.85, 1, 0, 0, [0x5f7d38, 0x6b8a40, 0x577433][i % 3])); }
  parts.push(part(blob(0.7, 1, 0.3, 70), 0, 2.4, 0, 1, 0.8, 1, 0, 0, 0x65853b));
  for (let i = 0; i < 22; i++) { const a = r() * 6.28, h = 1.5 + r() * 1.2, d = 0.9 + r() * 0.3; parts.push(part(new THREE.IcosahedronGeometry(0.055, 0), Math.cos(a) * d, h, Math.sin(a) * d, 1, 1, 1, 0, 0, [0xe08a2a, 0xc8402a, 0xe8c040][i % 3])); }
  return mergeGeometries(parts);
}
function shrubGeo(col, top, seed) {
  const r = rng(seed), parts = [];
  for (let i = 0; i < 4; i++) parts.push(part(blob(0.28, 1, 0.3, seed + i), (r() - 0.5) * 0.3, 0.2 + r() * 0.1, (r() - 0.5) * 0.3, 1, 0.8, 1, 0, 0, col));
  if (top) for (let i = 0; i < 14; i++) { const a = r() * 6.28, d = r() * 0.32; parts.push(part(new THREE.ConeGeometry(0.025, 0.22, 4), Math.cos(a) * d, 0.48 + r() * 0.1, Math.sin(a) * d, 1, 1, 1, (r() - 0.5) * 0.4, (r() - 0.5) * 0.4, top)); }
  return mergeGeometries(parts);
}
function scatter(parent, geo, list, mat = VC, cast = true) {
  if (!list.length) return null;
  const im = instanced(geo, mat, list.map(([x, y, s = 1, a = Math.random() * 6.28]) => mtx(x, y, 0, a, s)), cast);
  parent.add(im); return im;
}

// olivier à deux niveaux de détail (détaillé de près, allégé au-delà de 22 m)
// (copies instanciées : un appel de dessin par maillage et par niveau pour tous les oliviers d'une variété)
function olive(parent, x, y, s, name, rot) { modelInstLOD(parent, name, name + '_lo', x, y, s, rot, 22); }
// ---------- paysage lointain ----------
function landscape(G) {
  // champs autour de la propriété
  const out = new THREE.Shape(); rectPath(out, -700, -700, 700, 700);
  out.holes.push(rectPath(new THREE.Path(), PROP[0], PROP[1], PROP[2], PROP[3]));
  const dry = flat(G.ext, out, MAT.dry, -0.04);
  dry.receiveShadow = true;
  // collines (Alpilles) : anneau déplacé
  const N = 96, size = 2400, g = new THREE.PlaneGeometry(size, size, N, N);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  const r = rng(77);
  const noise = (() => { const t = new Float32Array(4096); for (let i = 0; i < 4096; i++) t[i] = r(); return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const h = (a, b) => t[((a & 63) * 64 + (b & 63))]; const s = v => v * v * (3 - 2 * v); const u = s(xf), v = s(yf); return h(xi, yi) * (1 - u) * (1 - v) + h(xi + 1, yi) * u * (1 - v) + h(xi, yi + 1) * (1 - u) * v + h(xi + 1, yi + 1) * u * v; }; })();
  const fb = (x, y) => noise(x, y) * 0.5 + noise(x * 2.1, y * 2.1) * 0.25 + noise(x * 4.3, y * 4.3) * 0.15 + noise(x * 9, y * 9) * 0.1;
  const cLime = new THREE.Color(0xa9a293), cGarr = new THREE.Color(0x4b5536), cGarr2 = new THREE.Color(0x66693f), cField = new THREE.Color(0xa49565), tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x - 7, z - 5);
    // massif principal au nord (côté -Z three), collines plus douces ailleurs
    const north = Math.max(0, Math.min(1, (-z - 250) / 500));
    const ring = Math.min(1, Math.max(0, (d - 380) / 420));
    const n = fb(x / 220, z / 220);
    const ridges = Math.pow(Math.abs(Math.sin(x / 55 + n * 5)), 4) * 0.5;
    let h = ring * ring * (18 + 95 * north + 35 * n) * (0.45 + n * 0.7 + ridges);
    if (d < 360) h = -1;
    p.setY(i, h - 0.5);
    const rock = Math.min(1, Math.max(0, (h - 35) / 50 + (n - 0.5) * 0.9 + ridges * 0.6));
    tmp.copy(cGarr).lerp(cGarr2, noise(x / 40, z / 40)).lerp(cField, Math.max(0, 1 - h / 25) * 0.7).lerp(cLime, rock);
    col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  // retire le centre (sous la propriété) pour ne pas traverser le sous-sol
  const idx = g.index.array, keep = [];
  for (let i = 0; i < idx.length; i += 3) {
    let far = false;
    for (let k = 0; k < 3; k++) { const v = idx[i + k]; if (Math.hypot(p.getX(v) - 7, p.getZ(v) - 5) > 300) far = true; }
    if (far) keep.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  g.setIndex(keep);
  const hills = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 0.25 }));
  hills.receiveShadow = false; G.ext.add(hills);

  // champs de lavande (rangs) et vignes au sud-est / sud-ouest
  const rowGeo = new THREE.CapsuleGeometry(0.35, 1, 3, 6); rowGeo.rotateZ(Math.PI / 2);
  const lav = [], vines = [];
  for (let i = 0; i < 46; i++) lav.push(mtx(85, -60 - i * 1.6, 0.3, 0, 60, 0.9, 0.9));
  for (let i = 0; i < 40; i++) lav.push(mtx(-95, -70 - i * 1.6, 0.3, 0, 50, 0.9, 0.9));
  G.ext.add(instanced(rowGeo, MAT.lavender, lav, false));
  const vineGeo = new THREE.BoxGeometry(1, 1, 1);
  for (let i = 0; i < 50; i++) vines.push(mtx(-20 + 0, 75 + i * 2.2, 0.55, 0, 90, 1.1, 0.45));
  for (let i = 0; i < 36; i++) vines.push(mtx(110, 30 + i * 2.2, 0.55, 0, 70, 1.1, 0.45));
  G.ext.add(instanced(vineGeo, MAT.leaf, vines, false));
  // arbres épars dans le paysage
  const far = [], farOl = [];
  for (let i = 0; i < 160; i++) {
    const a = r() * 6.28, d = 70 + r() * 200, x = 7 + Math.cos(a) * d, y = -5 + Math.sin(a) * d;
    if (x > PROP[0] - 5 && x < PROP[2] + 5 && y > PROP[1] - 5 && y < PROP[3] + 5) continue;
    (r() < 0.45 ? far : farOl).push([x, y, 0.8 + r() * 0.6]);
  }
  const cyFar = cypressFarGeo();
  scatter(G.ext, cyFar, far, VC, false);
  scatter(G.ext, oliveGeo(), farOl, VC, false);
  // rangée de cyprès brise-vent
  const wind = []; for (let i = 0; i < 30; i++) wind.push([-60 + i * 3.4, 70, 1.1]);
  for (let i = 0; i < 24; i++) wind.push([70, -10 - i * 3.4, 1.0]);
  scatter(G.ext, cyFar, wind, VC, false);
}

// ---------- propriété ----------
export function buildSite(G) {
  landscape(G);
  // pelouse avec trous (maison + piscine)
  const lawn = new THREE.Shape(); rectPath(lawn, PROP[0], PROP[1], PROP[2], PROP[3]);
  lawn.holes.push(new THREE.Path([vec(-10.4, -0.4), vec(31.4, -0.4), vec(31.4, 6.4), vec(24.4, 6.4), vec(24.4, 12.4), vec(-10.4, 12.4)]));
  lawn.holes.push(rectPath(new THREE.Path(), 14, -16, 26, -10));
  const lg = flat(G.ext, lawn, MAT.grass, -0.03); lg.receiveShadow = true;

  // dallages
  const dal = (x0, y0, x1, y1, holes = []) => { const s = new THREE.Shape(); rectPath(s, x0, y0, x1, y1); holes.forEach(h => s.holes.push(rectPath(new THREE.Path(), ...h))); return flat(G.ext, s, MAT.dalleExt, 0.0); };
  dal(6, -6, 17, -0.4); dal(17, -4, 24, -0.4); dal(0.6, -6.4, 6, -2.2); dal(-0.4, -1.6, 31.4, -0.4);
  dal(13, -18, 27, -8, [[14, -16, 26, -10]]);
  dal(24.4, -1.8, 31.4, -0.4);
  const grav = (pts) => flat(G.ext, new THREE.Shape(pts.map(p => vec(...p))), MAT.gravel, -0.005);
  grav([[-8, 12.4], [-2, 12.4], [-2, 42], [-8, 42]]);
  grav([[-10.8, 12.4], [12, 12.4], [12, 18], [-10.8, 18]]);
  grav([[16, -6], [18, -6], [18, -8], [16, -8]]);
  grav([[-11.5, -1.6], [0.6, -1.6], [0.6, -3], [-11.5, -3]]);
  grav([[-14, -3], [-12.6, -3], [-12.6, -10], [-14, -10]]);
  grav([[24.4, 6.4], [27, 6.4], [27, 12.4], [24.4, 12.4]]);
  grav([[27, -1.8], [28.6, -1.8], [28.6, -11], [27, -11]]);

  // ---------- murets, portail ----------
  const W = new THREE.Group(); G.ext.add(W);
  const wall = (x0, y0, x1, y1) => { const L = Math.hypot(x1 - x0, y1 - y0); const b = Bf(W, L, 0.85, 0.45, MAT.stone, (x0 + x1) / 2, 0, -(y0 + y1) / 2); b.rotation.y = Math.atan2(y1 - y0, x1 - x0); Bf(W, L, 0.06, 0.52, MAT.dalleExt, (x0 + x1) / 2, 0.85, -(y0 + y1) / 2).rotation.y = b.rotation.y; };
  wall(PROP[0], PROP[1], PROP[2], PROP[1]); wall(PROP[2], PROP[1], PROP[2], PROP[3]); wall(PROP[0], PROP[1], PROP[0], PROP[3]);
  wall(PROP[0], PROP[3], -8.8, PROP[3]); wall(-1.2, PROP[3], PROP[2], PROP[3]);
  for (const x of [-8.8, -1.2]) { Bf(W, 0.7, 2.2, 0.7, MAT.stone, x, 0, -PROP[3]); Bf(W, 0.85, 0.1, 0.85, MAT.dalleExt, x, 2.2, -PROP[3]); S(W, 0.18, MAT.dalleExt, x, 2.45, -PROP[3]); }
  // portail en fer forgé (2 vantaux)
  const gate = new THREE.Group(); G.ext.add(gate);
  for (const s of [-1, 1]) {
    const lf = new THREE.Group(); lf.position.set(-5 + s * 3.4, 0, -PROP[3]); gate.add(lf);
    const w = 3.4;
    for (let i = 0; i <= 17; i++) { const u = -s * (i / 17) * w, h = 1.6 + Math.sin((i / 17) * Math.PI / 2) * 0.45 * (s < 0 ? 1 : 1); B(lf, 0.03, h, 0.03, MAT.iron, u, h / 2 + 0.05, 0); S(lf, 0.03, MAT.iron, u, h + 0.06, 0, 1, 1, 1, 6); }
    for (const z of [0.15, 0.9, 1.5]) B(lf, w, 0.05, 0.04, MAT.iron, -s * w / 2, z, 0);
    for (let k = 0; k < 4; k++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.015, 6, 18), MAT.iron); t.position.set(-s * (0.5 + k * 0.8), 1.2, 0); lf.add(t); }
  }
  // haie de cyprès en limite + boîte aux lettres
  const hedge = [];
  for (let x = PROP[0] + 1.5; x < PROP[2] - 1; x += 2.3) { hedge.push([x, PROP[1] + 1.2, 0.75 + Math.random() * 0.2]); if (x < -11 || x > 1) hedge.push([x, PROP[3] - 1.2, 0.75 + Math.random() * 0.2]); }
  for (let y = PROP[1] + 3.5; y < PROP[3] - 2; y += 2.3) { hedge.push([PROP[0] + 1.2, y, 0.75 + Math.random() * 0.2]); hedge.push([PROP[2] - 1.2, y, 0.75 + Math.random() * 0.2]); }
  // haie : version détaillée près de la maison, très légère au-delà de 38 m
  const near = hedge.filter(([x, y]) => Math.hypot(x - 10, y - 4) < 38), farH = hedge.filter(([x, y]) => Math.hypot(x - 10, y - 4) >= 38);
  scatter(G.ext, cypressGeo(), near);
  scatter(G.ext, cypressFarGeo(), farH);

  // platanes le long de l'allée
  // allée bordée d'oliviers (modèle 3D)
  let k = 0; for (let y = 16; y < 41; y += 6.5) for (const [x, dy] of [[-9.6, 0], [-0.4, 3]]) olive(G.ext, x, y + dy, 0.8, k++ % 2 ? 'island_tree_02' : 'island_tree_01', (k * 83) % 360);
  // oliviers
  const ol = [[12, -21, 1.1], [28, -20, 1.0], [10, -12, 0.9], [-4, -14, 1.2], [22, -24, 1.1], [3, -26, 1.0], [35, -6, 1.0], [-18, 4, 1.1], [33, 18, 1.1], [16, 20, 1.0], [21.2, -2.6, 0.75], [-14, 22, 1.0], [38, -24, 1.0]];
  // oliviers photoréalistes (modèle 3D), répartis en deux variétés
  ol.forEach(([x, y, s], i) => olive(G.ext, x, y, s * (i % 3 === 1 ? 1.05 : 0.95), i % 3 === 1 ? 'island_tree_02' : 'island_tree_01', i * 47 % 360));
  // cyprès isolés : feuillage en cartes alpha de près, version légère au loin (les haies restent légères)
  const cyLo = cypressGeo(), cyHi = cypressCards();
  [[33.6, -10, 1.1], [33.6, -16.5, 1.0], [12.3, 13.6, 0.9], [26.2, 13.4, 0.95], [-12.4, 13.2, 0.9], [36, 4, 1.05]].forEach(([x, y, s], i) => {
    const lod = new THREE.LOD(); put(lod, x, y, 0, i * 67); lod.scale.setScalar(s); G.ext.add(lod);
    const m = cyHi.mat.clone(); m.color.setHSL(0.28 + (i % 3) * 0.012, 0.25 + (i % 2) * 0.08, 0.85 + (i % 4) * 0.04);
    const hi = new THREE.Mesh(cyHi.geo, m); hi.castShadow = true; hi.receiveShadow = true;
    const lo = new THREE.Mesh(cyLo, VC); lo.castShadow = true;
    lod.addLevel(hi, 0); lod.addLevel(lo, 45);
  });
  // verger (3 x 3)
  const fr = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) fr.push([-20 + i * 5.5, -12.5 - j * 4.6, 0.95 + Math.random() * 0.15]);
  scatter(G.ext, fruitTreeGeo(), fr);
  // massifs : lavande, romarin, buis
  const lav = [], ros = [], bx = [];
  for (let x = 6.4; x < 17; x += 0.7) lav.push([x, -6.9, 0.9]);
  for (let x = 13.4; x < 27; x += 0.75) { lav.push([x, -18.6, 0.9]); lav.push([x, -7.4, 0.85]); }
  for (let x = -0.2; x < 5.6; x += 0.7) if (!(x > 2.6 && x < 5.4)) lav.push([x, -2.0, 0.8]);
  for (let x = 17.3; x < 24; x += 0.7) lav.push([x, -4.4, 0.85]);
  for (let x = 24.6; x < 31.2; x += 0.7) lav.push([x, -2.2, 0.8]);
  for (let y = 13; y < 41; y += 0.8) { lav.push([-8.5, y, 0.8]); lav.push([-1.5, y, 0.8]); }
  for (let x = 12.6; x < 23.5; x += 0.8) ros.push([x, 13.1, 0.9]);
  for (let x = -10; x < -2; x += 1.1) bx.push([x, -8.0, 0.8]);
  for (const [x, y] of [[-0.9, 12.8], [12.6, 12.9], [6.4, 12.9], [17.4, 12.9]]) bx.push([x, y, 1.1]);
  for (let y = -4.8; y > -7.6; y -= 0.9) ros.push([17.4, y, 0.85]);
  scatter(G.ext, lavenderClump(3), lav, VC, false);   // touffes de tiges fines et d'épis violets
  scatter(G.ext, shrubGeo(0x55633f, 0, 9), ros);
  scatter(G.ext, shrubGeo(0x40552b, 0, 15), bx);
  // plantes grimpantes sur la façade sud
  const climb = []; for (const x of [7.0, 11.15, 13.85, 16.6, 22.4]) for (let k = 0; k < 10; k++) climb.push(mtx(x + (Math.random() - 0.5) * 0.6, -0.5, 0.3 + k * 0.32, 0, 0.6 + Math.random() * 0.4));
  G.ext.add(instanced(blob(0.35, 1, 0.35, 99), MAT.leaf, climb));

  buildTerrace(G);
  // petit salon de jardin près du pool house, arrosoir au potager, caméras de surveillance
  { const g = new THREE.Group(); put(g, 25.2, -8.9, 0, 200); G.ext.add(g); model(g, 'outdoor_table_chair_set_01'); }
  { const g = new THREE.Group(); put(g, -5.8, -7.5, 0, 30); G.ext.add(g); model(g, 'watering_can_metal_01'); }
  for (const [x, y, z, r] of [[-1.7, 41.6, 2.35, 180], [-10.55, 12.55, 2.7, 225], [31.6, -0.6, 2.6, 135]]) { const g = new THREE.Group(); put(g, x, y, z, r); G.ext.add(g); model(g, 'security_camera_01', { noShadow: true }); }
  buildPool(G);
  buildPoolHouse(G);
  buildKitchenExt(G);
  buildPotager(G);
}

// ---------- terrasse couverte ----------
// grappe de glycine : petites fleurs (icosaèdres) le long d'un axe qui pend, de plus en plus fines vers le bas (≈ 0,4 m)
function wisteriaCluster() {
  const parts = [], r = rng(11);
  for (let k = 0; k < 9; k++) {
    const t = k / 8, y = -0.03 - t * 0.4, rad = 0.055 * (1 - t * 0.8), n = t < 0.35 ? 3 : t < 0.7 ? 2 : 1;
    for (let j = 0; j < n; j++) {
      const a = j * 2.1 + k * 1.3 + r() * 0.5;
      const g = new THREE.IcosahedronGeometry(0.026 * (1 - t * 0.45), 0);
      g.translate(Math.cos(a) * rad, y, Math.sin(a) * rad); parts.push(g);
    }
  }
  return mergeGeometries(parts, false);
}
function buildTerrace(G) {
  const T0 = new THREE.Group(); G.ext.add(T0);
  const P = new THREE.Group(); T0.add(P);
  const posts = [6.15, 9.75, 13.35, 16.85];
  for (const x of posts) { Bf(P, 0.22, 2.85, 0.22, MAT.beam, x, 0, 5.85); Bf(P, 0.36, 0.2, 0.36, MAT.dalleExt, x, 0, 5.85); }
  B(P, 11.2, 0.28, 0.22, MAT.beam, 11.5, 2.95, 5.85);
  for (let x = 6.2; x < 17; x += 0.9) B(P, 0.12, 0.18, 5.8, MAT.beam, x, 3.15, 3.3);
  for (let z = 1.0; z < 6; z += 1.25) B(P, 11.0, 0.06, 0.06, MAT.beam, 11.5, 3.27, z);
  compact(P);
  // glycine : feuillage + grappes
  const lf = [], cl = [];
  const r = rng(5);
  for (let i = 0; i < 1300; i++) lf.push(mtx(6.3 + r() * 10.6, -(1.0 + r() * 5.0), 3.22 + r() * 0.26, r() * 6, 0.08 + r() * 0.09, 0.07, 0.08 + r() * 0.09));   // petites touffes nombreuses (moins « en blocs »)
  for (let i = 0; i < 340; i++) cl.push(mtx(6.3 + r() * 10.6, -(0.9 + r() * 5.0), 3.2 + r() * 0.12, r() * 6, 1, 0.8 + r() * 0.6, 1));
  T0.add(instanced(blob(0.6, 1, 0.45, 7), MAT.vine || (MAT.vine = new THREE.MeshStandardMaterial({ color: 0x4f6a2e, roughness: 0.85, envMapIntensity: 0.4 })), lf));
  T0.add(instanced(wisteriaCluster(), MAT.wisteria, cl, false));   // sans ombre portée (petits éléments)
  // guirlandes lumineuses
  const bulbs = [];
  for (let k = 0; k < 4; k++) {
    const y = -(1.0 + k * 1.4);
    for (let i = 0; i <= 22; i++) { const t = i / 22, x = 6.3 + t * 10.5; bulbs.push(mtx(x, y, 2.85 - Math.sin(t * Math.PI) * 0.35, 0, 1)); }
  }
  T0.add(instanced(new THREE.SphereGeometry(0.035, 8, 6), MAT.bulb, bulbs, false));
  SITE.lights.terrace = [11.5, -3, 2.5];
  // table 10 couverts en chêne + chaises paillées
  const tb = new THREE.Group(); T0.add(tb); put(tb, 10.4, -3.1);
  Bf(tb, 3.0, 0.07, 1.05, MAT.oakFurn, 0, 0.72, 0);
  for (const s of [-1, 1]) Bf(tb, 0.12, 0.72, 0.8, MAT.oakFurn, s * 1.2, 0, 0);
  B(tb, 2.3, 0.1, 0.08, MAT.oakFurn, 0, 0.25, 0);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) chairRush(tb, -1.1 + i * 0.73, s * 0.75, s > 0 ? 0 : 180);
  chairRush(tb, -1.85, 0, 270); chairRush(tb, 1.85, 0, 90);
  for (const x of [-0.6, 0.6]) { lathe(tb, [[0, 0], [0.07, 0.02], [0.08, 0.12], [0.03, 0.22], [0.035, 0.26]], MAT.ceramic, 16, x, 0.79, 0); }
  S(tb, 0.1, MAT.leaf, 0, 0.98, 0, 1.4, 0.7, 1);
  compact(tb);
  // salon extérieur
  const lo = new THREE.Group(); T0.add(lo); put(lo, 14.9, -3.3, 0, 90);
  sofa(lo, 2.2, MAT.linenW, MAT.oakFurn, 0, -0.9, 0);
  for (const s of [-1, 1]) { const a = sofa(lo, 0.85, MAT.linenW, MAT.oakFurn, s * 1.55, 0.3, s * -90); }
  Bf(lo, 1.1, 0.35, 0.7, MAT.oakFurn, 0, 0, 0.35);
  compact(lo);
  // poteries
  for (const [x, y, k] of [[6.7, -5.4, 1.1], [16.4, -5.5, 1.0], [7.5, -0.95, 0.9]]) { const g = new THREE.Group(); put(g, x, y, 0, x * 40); T0.add(g); model(g, 'planter_pot_clay', { s: 2.6 * k }); model(g, 'island_tree_02_lo', { s: 0.33 * k, y: 0.46 * k }); }
  // lanternes
  for (const x of [-0.7, 0.7]) model(tb, 'Lantern_01', { x, y: 0.79, s: 1.1 });
  for (const [x, y] of [[8.2, -6.6], [14.8, -6.6], [5.6, -0.9]]) { const g = new THREE.Group(); put(g, x, y); T0.add(g); model(g, 'wooden_lantern_01'); }
}
export function chairRush(p, x, z, rot) {
  const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = rot * D2R; p.add(c);
  for (const [a, b] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) Bf(c, 0.04, b > 0 ? 0.46 : 0.95, 0.04, MAT.oakDark, a, 0, b);
  Bf(c, 0.44, 0.04, 0.44, MAT.rush, 0, 0.44, 0);
  for (const h of [0.62, 0.76, 0.9]) B(c, 0.42, 0.05, 0.025, MAT.oakDark, 0, h, -0.2);
  return c;
}
export function sofa(p, w, fab, wood, x, z, rot, d = 0.92, arms = w >= 1.2 ? 'LR' : '') {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot * D2R; p.add(g);
  Bf(g, w, 0.1, d, wood || MAT.oakDark, 0, 0.06, 0);
  for (const a of [-1, 1]) for (const b of [-1, 1]) Bf(g, 0.05, 0.07, 0.05, wood || MAT.oakDark, a * (w / 2 - 0.07), 0, b * (d / 2 - 0.07));
  R(g, w, 0.28, d - 0.05, 0.06, fab, 0, 0.3, 0);
  R(g, w, 0.55, 0.22, 0.08, fab, 0, 0.62, -d / 2 + 0.11);
  // accoudoirs arrondis (L = côté -x, R = côté +x) : le volume d'assise se resserre d'autant
  const a = 0.17, aL = arms.includes('L') ? a : 0, aR = arms.includes('R') ? a : 0;
  for (const s of [aL ? -1 : 0, aR ? 1 : 0]) if (s) {
    R(g, a, 0.36, d - 0.02, 0.07, fab, s * (w / 2 - a / 2), 0.3, 0.01, 4);
    puffy(g, a + 0.02, 0.1, d - 0.04, 0.05, fab, s * (w / 2 - a / 2), 0.62, 0.02, s > 0 ? 3 : 5, 0.22);
  }
  const wi = w - aL - aR, x0 = -w / 2 + aL, n = Math.max(1, Math.round(wi / 0.8));
  // coussins d'assise bombés avec passepoils, coussins de dossier gonflés et inclinés
  for (let i = 0; i < n; i++) {
    const cx = x0 + (i + 0.5) * wi / n, cw = wi / n - 0.03, cd = d - 0.28;
    puffy(g, cw, 0.16, cd, 0.07, fab, cx, 0.52, 0.1, i + 1, 0.26);
    piping(g, cw, cd, 0.07, 0.075, fab, cx, 0.52, 0.1); piping(g, cw, cd, 0.07, -0.07, fab, cx, 0.52, 0.1);
  }
  for (let i = 0; i < n; i++) {
    const b = new THREE.Mesh(puffyGeo(wi / n - 0.08, 0.16, 0.42, 0.08, i + 7, 0.3), fab); b.castShadow = b.receiveShadow = true;
    b.rotation.x = Math.PI / 2 - 0.12; b.position.set(x0 + (i + 0.5) * wi / n, 0.8, -d / 2 + 0.27); g.add(b);
  }
  return g;
}
export function pot(p, x, y, s = 1, plant = true) {
  const g = new THREE.Group(); put(g, x, y); p.add(g);
  lathe(g, [[0, 0], [0.22 * s, 0], [0.32 * s, 0.35 * s], [0.34 * s, 0.6 * s], [0.3 * s, 0.66 * s], [0.31 * s, 0.7 * s], [0, 0.7 * s]], MAT.terracotta, 20);
  if (plant) {
    C(g, 0.04, 0.06, 0.9 * s, MAT.oakDark, 0, 0.9 * s, 0, 6);
    for (let i = 0; i < 5; i++) S(g, 0.28 * s, MAT.leaf, Math.cos(i * 1.3) * 0.2 * s, 1.35 * s + (i % 2) * 0.15, Math.sin(i * 1.3) * 0.2 * s, 1, 0.7, 1, 8);
  }
  return g;
}

// ---------- piscine ----------
function buildPool(G) {
  const P = new THREE.Group(); G.ext.add(P);
  const [x0, y0, x1, y1] = [14, -16, 26, -10], d = 1.5;
  // bassin
  Bf(P, x1 - x0, 0.05, y1 - y0, MAT.poolTile, (x0 + x1) / 2, -d - 0.05, -(y0 + y1) / 2);
  for (const [cx, cy, w, l] of [[(x0 + x1) / 2, y0, x1 - x0, 0.1], [(x0 + x1) / 2, y1, x1 - x0, 0.1], [x0, (y0 + y1) / 2, 0.1, y1 - y0], [x1, (y0 + y1) / 2, 0.1, y1 - y0]]) Bf(P, w, d, l, MAT.poolTile, cx, -d, -cy);
  // margelles
  for (const [cx, cy, w, l] of [[(x0 + x1) / 2, y0 - 0.2, x1 - x0 + 0.8, 0.4], [(x0 + x1) / 2, y1 + 0.2, x1 - x0 + 0.8, 0.4], [x0 - 0.2, (y0 + y1) / 2, 0.4, y1 - y0], [x1 + 0.2, (y0 + y1) / 2, 0.4, y1 - y0]]) R(P, w, 0.08, l, 0.03, MAT.calcaire, cx, 0.02, -cy);
  // marches d'angle
  for (let i = 0; i < 3; i++) Bf(P, 2.2, d - (i + 1) * 0.35, 0.45, MAT.calcaire, x0 + 1.3, -d, -(y1 - 0.225 - 0.45 * i));
  compact(P);
  // eau
  const w = mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), MAT.water, false); w.rotation.x = -Math.PI / 2; w.position.set((x0 + x1) / 2, -0.12, -(y0 + y1) / 2);
  const uv = w.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4, uv.getY(i) * 2);
  w.renderOrder = 3; G.ext.add(w); SITE.water = w;
  // spots immergés
  const sp = []; for (const x of [17, 20, 23]) sp.push(mtx(x, y0 + 0.06, -0.6, 0, 1));
  G.ext.add(instanced(new THREE.BoxGeometry(0.16, 0.16, 0.03), MAT.bulb, sp, false));
  SITE.lights.pool = [20, -13, -0.4];
  // transats
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group(); put(g, 16 + i * 2.6, -17.3, 0, 180); G.ext.add(g);
    Bf(g, 0.7, 0.28, 1.95, MAT.oakFurn, 0, 0.0, 0);
    const back = R(g, 0.66, 0.08, 0.75, 0.03, MAT.linenW, 0, 0.6, -0.62); back.rotation.x = 0.85;
    R(g, 0.66, 0.08, 1.2, 0.03, MAT.linenW, 0, 0.32, 0.35);
    compact(g);
  }
  // parasol
  const pa = new THREE.Group(); put(pa, 26.6, -17.6); G.ext.add(pa);
  C(pa, 0.025, 0.025, 2.5, MAT.oakFurn, 0, 1.25, 0, 8);
  const cone = mesh(new THREE.ConeGeometry(1.4, 0.45, 8, 1, true), MAT.linenW); cone.position.y = 2.4; cone.material = MAT.linenW.clone(); cone.material.side = THREE.DoubleSide; pa.add(cone);
  Bf(pa, 0.5, 0.1, 0.5, MAT.calcaire, 0, 0, 0);
}
function buildPoolHouse(G) {
  const P = new THREE.Group(); G.ext.add(P);
  const [x0, y0, x1, y1] = [28, -15, 32, -11], h = 2.6;
  const wallP = (ax, c, a0, a1, hole) => {
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(a1 - a0, 0); sh.lineTo(a1 - a0, h); sh.lineTo(0, h); sh.lineTo(0, 0);
    if (hole) sh.holes.push(archPath(new THREE.Path(), hole[0] - a0, hole[1] - a0, 0, hole[2], (hole[1] - hole[0]) / 2));
    const m = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false, curveSegments: 12 }), [MAT.stone, MAT.stone]);
    if (ax === 'x') m.position.set(a0, 0, -c - 0.15); else { m.rotation.y = Math.PI / 2; m.position.set(c - 0.15, 0, -a0); }
    P.add(m);
  };
  wallP('x', y0, x0, x1); wallP('x', y1, x0, x1); wallP('y', x1, y0, y1);
  wallP('y', x0, y0, y1, [-14.0, -12.0, 2.3]);
  Bf(P, 4.3, 0.05, 4.3, MAT.dalleExt, 30, 0, 13);
  // toit 2 pans
  const th = Math.atan(0.35);
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); put(g, 30, -13 + s * 1.2, 0, s < 0 ? 0 : 180); P.add(g);
    const L = 2.5 / Math.cos(th), m = mesh(uvBox(new THREE.BoxGeometry(4.6, 0.15, L), 4.6, 0.15, L), MAT.roof);
    m.rotation.x = th; m.position.y = h + 0.45; g.add(m);
  }
  const ga = new THREE.Shape([vec(-2, 0), vec(2, 0), vec(0, 0.7)]);
  for (const x of [x0 - 0.15, x1 - 0.15]) { const m = mesh(new THREE.ExtrudeGeometry(ga, { depth: 0.3, bevelEnabled: false }), MAT.stone); m.rotation.y = -Math.PI / 2; m.position.set(x + 0.15, h, 13); P.add(m); }
  // douche extérieure
  C(P, 0.025, 0.025, 2.2, MAT.brass, 32.25, 1.1, 12.0, 8);
  C(P, 0.12, 0.12, 0.02, MAT.brass, 32.25, 2.2, 11.85, 16);
  Bf(P, 0.8, 0.04, 0.8, MAT.oakFurn, 32.55, 0, 12.0);
  // étagères / serviettes
  Bf(P, 0.4, 1.8, 2.6, MAT.oakFurn, 31.5, 0, 13);
  for (let i = 0; i < 6; i++) R(P, 0.3, 0.12, 0.35, 0.04, MAT.cloth[i % 8], 31.5, 0.5 + (i % 3) * 0.5, 12.2 + (i > 2 ? 1.4 : 0));
  compact(P);
}
function buildKitchenExt(G) {
  const K = new THREE.Group(); G.ext.add(K);
  // comptoir en L, pierre + plan chêne
  Bf(K, 4.6, 0.86, 0.7, MAT.stone, 3.3, 0, 5.9);
  Bf(K, 0.7, 0.86, 2.6, MAT.stone, 1.25, 0, 4.25);
  Bf(K, 4.7, 0.06, 0.76, MAT.calcaire, 3.3, 0.86, 5.9);
  Bf(K, 0.76, 0.06, 2.6, MAT.calcaire, 1.25, 0.86, 4.25);
  // petit barbecue
  Bf(K, 0.75, 0.22, 0.5, MAT.steel, 4.5, 0.92, 5.9);
  for (let i = 0; i < 9; i++) B(K, 0.012, 0.01, 0.46, MAT.chrome, 4.18 + i * 0.08, 1.145, 5.9);
  const lid = Bf(K, 0.75, 0.22, 0.06, MAT.steel, 4.5, 1.14, 6.18); lid.rotation.x = -0.2;
  // évier + robinet
  Bf(K, 0.5, 0.02, 0.38, MAT.chrome, 2.6, 0.9, 5.9);
  C(K, 0.015, 0.015, 0.3, MAT.brass, 2.6, 1.07, 6.15, 8);
  // étagère, planches, bocaux, tabourets
  for (const z of [3.6, 4.6]) { const st = new THREE.Group(); st.position.set(2.1, 0, z); K.add(st); Bf(st, 0.36, 0.04, 0.36, MAT.rush, 0, 0.68, 0); for (const [a, b] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) Bf(st, 0.03, 0.68, 0.03, MAT.oakDark, a, 0, b); }
  pot(K, 0.9, -6.1, 1.0, true);
  lathe(K, [[0, 0], [0.18, 0], [0.26, 0.25], [0.2, 0.5], [0.1, 0.56], [0.12, 0.6], [0, 0.6]], MAT.terracotta, 18, 5.7, 0, 2.6);
  compact(K);
}
function buildPotager(G) {
  const P = new THREE.Group(); G.ext.add(P);
  const r = rng(2);
  for (let i = 0; i < 4; i++) {
    const x = -9.2 + i * 2.0;
    Bf(P, 1.4, 0.4, 3.6, MAT.oakDark, x + 0.7, 0, 4.5);
    Bf(P, 1.28, 0.02, 3.48, MAT.soil, x + 0.7, 0.38, 4.5);
    for (let k = 0; k < 7; k++) {
      const pz = 3.0 + k * 0.5;
      S(P, 0.16 + r() * 0.08, MAT.leaf, x + 0.4, 0.5, pz, 1, 0.8, 1, 7);
      S(P, 0.16 + r() * 0.08, MAT.leaf, x + 1.0, 0.5, pz + 0.2, 1, 0.8, 1, 7);
      if (i === 1 || i === 3) { C(P, 0.01, 0.01, 1.1, MAT.oakFurn, x + 0.7, 0.9, pz, 4); S(P, 0.05, MAT.tomato, x + 0.75, 0.9, pz + 0.05, 1, 1, 1, 6); S(P, 0.045, MAT.tomato, x + 0.65, 0.75, pz - 0.04, 1, 1, 1, 6); }
    }
  }
  compact(P);
}

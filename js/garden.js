// Jardin (passe 5) : feuillages en cartes alpha (une seule texture, un seul matériau), allée, massifs, potager, mobilier de piscine.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAT, T, rng } from './tex.js';
import { model, modelInst } from './models.js';
import { B, Bf, C, R, S, lathe, mesh, put, compact, instanced, mtx, clothGeo, D2R } from './geo.js';

// ---------- texture : 8 dessins de 256 px (feuillu, petites feuilles, lavande, glycine, vigne, rosier, cyprès, aplat) ----------
const N = 256;
function leafAtlas() {
  const c = document.createElement('canvas'); c.width = N * 4; c.height = N * 2; const x = c.getContext('2d', { willReadFrequently: true }), r = rng(23);
  const col = (a, b, t, k = 1) => `rgb(${a.map((v, i) => Math.round((v + (b[i] - v) * t) * k)).join()})`;
  const leaf = (px, py, a, l, w, f, vein) => { x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = f; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(w, -l * 0.3, w * 0.7, -l * 0.75, 0, -l); x.bezierCurveTo(-w * 0.7, -l * 0.75, -w, -l * 0.3, 0, 0); x.fill(); if (vein) { x.strokeStyle = vein; x.lineWidth = 1; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -l * 0.92); x.stroke(); } x.restore(); };
  const twig = (x0, y0, x1, y1, w, f) => { x.strokeStyle = f; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(x0, y0); x.quadraticCurveTo((x0 + x1) / 2 + (r() - 0.5) * 30, (y0 + y1) / 2, x1, y1); x.stroke(); };
  // rameau feuillu : tiges en éventail depuis le centre, feuilles réparties en couronne irrégulière
  const spray = (n, l, w, A, Bc, stems, bark) => {
    for (let i = 0; i < stems; i++) { const a = i / stems * 6.28 + r(), d = 70 + r() * 40; twig(128, 128, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 2.5, bark); }
    for (let i = 0; i < n; i++) { const t = i / n, a = r() * 6.28, d = Math.sqrt(1 - t * 0.9) * (62 + r() * 34 + 14 * Math.sin(a * 5)), px = 128 + Math.cos(a) * d, py = 128 + Math.sin(a) * d; const L = l * (0.7 + r() * 0.6); leaf(px, py, a + 1.57 + (r() - 0.5) * 1.6, L, w * (0.8 + r() * 0.4), col(A, Bc, r(), 0.62 + 0.45 * t), 'rgba(235,240,190,.28)'); }
  };
  const cell = (i, fn) => { x.save(); x.beginPath(); x.rect((i % 4) * N, (i >> 2) * N, N, N); x.clip(); x.translate((i % 4) * N, (i >> 2) * N); fn(); x.restore(); };
  cell(0, () => spray(150, 40, 11, [84, 112, 46], [140, 160, 74], 9, '#6a5238'));
  cell(1, () => spray(420, 19, 4.5, [70, 92, 52], [126, 140, 88], 14, '#6e5c44'));
  cell(2, () => {          // touffe de lavande : tiges fines en éventail, épis serrés
    for (let i = 0; i < 90; i++) { const a = (r() - 0.5) * 1.7, L = 70 + r() * 60; leaf(128 + a * 34, 254, a * 0.75, L, 3.2, col([104, 122, 92], [142, 154, 120], r()), null); }
    for (let i = 0; i < 74; i++) { const a = (r() - 0.5) * 1.5, L = 168 + r() * 66 - Math.abs(a) * 34, bx = 128 + a * 26, tx = bx + Math.sin(a * 0.62) * L, ty = 254 - Math.cos(a * 0.62) * L; twig(bx, 254, tx, ty, 1.4, '#7f8d66'); const n = 10; for (let k = 0; k < n; k++) { const f = k / n, qx = tx - Math.sin(a * 0.62) * f * 46, qy = ty + Math.cos(a * 0.62) * f * 46; for (const s of [-1, 1]) { x.fillStyle = col([78, 58, 140], [138, 112, 192], r()); x.beginPath(); x.ellipse(qx + s * 2.6, qy, 3.1, 3.7, 0, 0, 7); x.fill(); } } }
  });
  cell(3, () => { for (let i = 0; i < 260; i++) { const t = Math.pow(r(), 0.8), w = 58 * Math.pow(1 - t, 0.75) + 5, px = 128 + (r() - 0.5) * 2 * w, py = 14 + t * 230; x.fillStyle = col([134, 112, 186], [206, 192, 236], r()); x.beginPath(); x.ellipse(px, py, 7.5 - t * 3, 6 - t * 2, r() * 3, 0, 7); x.fill(); x.fillStyle = 'rgba(248,242,255,.55)'; x.beginPath(); x.arc(px - 1.5, py - 1.5, 1.8, 0, 7); x.fill(); } twig(128, 0, 128, 30, 3, '#76804e'); });
  cell(4, () => { for (let i = 0; i < 6; i++) twig(128 + (r() - 0.5) * 60, 250, 128 + (r() - 0.5) * 190, 10 + r() * 60, 2.5, '#6a5a3e'); for (let i = 0; i < 95; i++) { const px = 24 + r() * 208, py = 26 + r() * 206, k = 0.6 + 0.5 * i / 95, f = col([78, 108, 44], [132, 158, 70], r(), k), a = r() * 6.28, L = 17 + r() * 11; for (let j = -2; j <= 2; j++) leaf(px, py, a + j * 0.62, L * (1 - Math.abs(j) * 0.17), 7, f, null); } });
  cell(5, () => { spray(170, 24, 9, [64, 92, 44], [112, 138, 66], 8, '#6a5238'); for (let i = 0; i < 17; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 86, px = 128 + Math.cos(a) * d, py = 128 + Math.sin(a) * d, R0 = 10 + r() * 5; for (let k = 4; k >= 0; k--) { x.fillStyle = col([206, 120, 118], [250, 226, 214], 1 - k / 5 * 0.4 - r() * 0.4); for (let j = 0; j < 5; j++) { const b = j * 1.257 + k * 0.6; x.beginPath(); x.arc(px + Math.cos(b) * R0 * k * 0.13, py + Math.sin(b) * R0 * k * 0.13, R0 * (0.35 + k * 0.09), 0, 7); x.fill(); } } } });
  cell(6, () => { for (let k = 0; k < 900; k++) { const t = r(), py = 8 + t * 240, half = 104 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.08)), 0.7), px = 128 + (r() - 0.5) * 2 * half, a = (px - 128) / 128 * 0.85 + (r() - 0.5) * 0.7, L = 14 + r() * 17; leaf(px, py, a, L, 3.4, col([38, 58, 34], [96, 118, 66], r() * r(), 0.75 + 0.35 * k / 900), null); } });
  cell(7, () => { x.fillStyle = '#fff'; x.fillRect(0, 0, N, N); });
  // fond transparent rempli de la couleur moyenne du dessin : pas de liseré sombre dans les mipmaps
  const im = x.getImageData(0, 0, c.width, c.height), q = im.data, W = c.width, out = new Uint8Array(q.length);
  for (let i = 0; i < 8; i++) {
    const x0 = (i % 4) * N, y0 = (i >> 2) * N; let s = [0, 0, 0], n = 0;
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { const k = ((y0 + b) * W + x0 + a) * 4; if (q[k + 3] > 200) { s[0] += q[k]; s[1] += q[k + 1]; s[2] += q[k + 2]; n++; } }
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { const k = ((y0 + b) * W + x0 + a) * 4, solid = q[k + 3] > 90; for (let j = 0; j < 3; j++) out[k + j] = solid ? q[k + j] : s[j] / n * 0.9; out[k + 3] = i < 7 && (a < 2 || b < 1 || a > N - 3 || b > N - 2) ? 0 : q[k + 3]; }
  }
  const t = new THREE.DataTexture(out, W, c.height, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
let leafMat = null;
export function foliage() {
  if (leafMat) return leafMat;
  leafMat = new THREE.MeshStandardMaterial({ map: leafAtlas(), alphaTest: 0.36, side: THREE.DoubleSide, vertexColors: true, roughness: 0.9, envMapIntensity: 0.35 });
  // normales de volume : les deux faces d'une carte reçoivent la même lumière
  leafMat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };
  leafMat.customProgramCacheKey = () => 'feuillage'; leafMat.name = 'feuillage';
  return leafMat;
}
const uvTo = (g, i, m = 0.012) => { const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, ((i % 4) + m + uv.getX(k) * (1 - 2 * m)) / 4, ((i >> 2) + m + (1 - uv.getY(k)) * (1 - 2 * m)) / 2); return g; };
const paint = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
// volume plein teinté (tronc, fruit, cœur de feuillage) : coin blanc de la texture
const solid = (g, hex) => { g = g.index ? g.toNonIndexed() : g; const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, 0.875, 0.75); return paint(g, new THREE.Color(hex)); };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(_m.compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1)));
// carte de feuillage : normale tournée vers l'extérieur du volume de centre c
function card(cell, w, h, p, rot, c, up, tint) {
  const g = uvTo(new THREE.PlaneGeometry(w, h), cell).toNonIndexed(); at(g, p[0], p[1], p[2], rot[0], rot[1], rot[2]);
  const q = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < q.count; i++) { v.set(q.getX(i) - c[0], q.getY(i) - c[1], q.getZ(i) - c[2]).normalize(); v.y += up; v.normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return paint(g, tint);
}
const done = parts => { const g = mergeGeometries(parts); g.userData.cards = true; return g; };
// boules de feuillage : cartes réparties sur des ellipsoïdes, cœur sombre au centre
function clumps(parts, list, n, size, cell, tints, seed, up = 0.35, core = 0.4) {
  const r = rng(seed);
  for (const [x, y, z, a, b, c = a] of list) {
    if (core) parts.push(solid(at(new THREE.IcosahedronGeometry(1, 1).scale(a * core, b * core, c * core), x, y, z), 0x46562c));
    for (let i = 0; i < n; i++) {
      const u = r() * 2 - 1, f = r() * 6.283, s = Math.sqrt(1 - u * u), d = 0.62 + r() * 0.3, px = x + Math.cos(f) * s * a * d, py = y + u * b * d, pz = z + Math.sin(f) * s * c * d, k = size * (0.75 + r() * 0.5);
      const t = new THREE.Color(tints[(r() * tints.length) | 0]).multiplyScalar(0.72 + 0.34 * (0.5 + u * 0.5) + r() * 0.12);
      parts.push(card(cell, k, k, [px, py, pz], [(r() - 0.5) * 1.5, Math.PI / 2 - f + (r() - 0.5) * 1.4, r() * 6.28], [x, y - b * 0.2, z], up, t));
    }
  }
}
const limb = (x0, y0, z0, x1, y1, z1, r0, r1, hex = 0x6f5d4a, seg = 6) => { const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1), d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), seg, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); const m = a.add(b).multiplyScalar(0.5); g.translate(m.x, m.y, m.z); return solid(g, hex); };
export function fruitTree(seed, fruit) {
  const r = rng(seed), parts = [limb(0, -0.05, 0, 0.05, 0.42, 0.03, 0.15, 0.1, 0x75624e, 9), limb(0.05, 0.4, 0.03, 0.02, 0.86, 0, 0.1, 0.085, 0x75624e, 9)], cl = [];
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + r() * 0.5, d = 0.55 + r() * 0.3, h = 1.65 + r() * 0.5; parts.push(limb(0.02, 0.8, 0, Math.cos(a) * d * 0.8, h - 0.1, Math.sin(a) * d * 0.8, 0.055, 0.02)); cl.push([Math.cos(a) * d, h, Math.sin(a) * d, 0.5 + r() * 0.14, 0.42 + r() * 0.1]); }
  parts.push(limb(0.05, 0.9, 0.03, 0, 2.2, 0, 0.055, 0.02)); cl.push([0, 2.3, 0, 0.58, 0.46]);
  clumps(parts, cl, 34, 0.4, 0, [0xd8e0c0, 0xc8d4a8, 0xe6e6c6], seed + 1, 0.35, 0);
  for (let i = 0; i < 34; i++) { const [cx, cy, cz, a, b] = cl[i % cl.length], f = r() * 6.28, u = r() * 1.1 - 0.75, s = Math.sqrt(1 - u * u); parts.push(solid(at(new THREE.IcosahedronGeometry(0.043, 1), cx + Math.cos(f) * s * a * 0.95, cy + u * b * 0.95, cz + Math.sin(f) * s * a * 0.95), fruit)); }
  return done(parts);
}
// olivier d'horizon, très léger
export function farOlive() {
  const parts = [limb(0, 0, 0, 0.1, 1.4, 0, 0.2, 0.13, 0x6f6558, 5)]; clumps(parts, [[0.1, 2.3, 0, 1.45, 0.95], [-0.6, 2.0, 0.4, 0.8, 0.6], [0.7, 2.7, -0.3, 0.8, 0.6]], 9, 1.15, 1, [0xb2bc9c, 0x9ca888], 5); return done(parts);
}
export function cypress(seed, n = 58) {
  const r = rng(seed), parts = [limb(0, 0, 0, 0, 0.9, 0, 0.1, 0.09, 0x5b4a3a, 6)], prof = t => 0.12 + 0.5 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.07)), 0.85);
  const core = new THREE.CylinderGeometry(1, 1, 6.7, 7, 7), p = core.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = p.getY(i) / 6.7 + 0.5, k = prof(t) * 0.6 * (t > 0.99 ? 0.1 : 1); p.setXYZ(i, p.getX(i) * k, 0.45 + t * 6.5, p.getZ(i) * k); } core.computeVertexNormals(); parts.push(solid(core, 0x2a3720));
  for (let i = 0; i < n; i++) { const t = (i + r() * 0.7) / n, a = i * 2.399 + r(), k = prof(t), y = 0.55 + t * 6.35, h = 1.05 + k * 0.5, w = 0.42 + k * 0.5; parts.push(card(6, w, h, [Math.cos(a) * k * 0.62, y, -Math.sin(a) * k * 0.62], [-0.1 - r() * 0.12, a + Math.PI / 2 + (r() - 0.5) * 0.7, (r() - 0.5) * 0.25], [0, y - 0.5, 0], 0.15, new THREE.Color(1, 1, 1).multiplyScalar(0.8 + t * 0.3 + r() * 0.2))); }
  for (let k = 0; k < 2; k++) parts.push(card(6, 0.42, 1.2, [0, 7.05, 0], [0, k * 1.57, 0], [0, 6, 0], 0.2, new THREE.Color(1.1, 1.1, 1.05)));
  return done(parts);
}
export function lavender(seed) {
  const r = rng(seed), parts = [];
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + r() * 0.5, k = 0.5 + r() * 0.13, d = 0.05 + r() * 0.08; parts.push(card(2, k * 1.12, k, [Math.sin(a) * d, k / 2 - 0.02, Math.cos(a) * d], [0.12 + r() * 0.26, a, 0], [0, -0.25, 0], 0.6, new THREE.Color(1, 1, 1).multiplyScalar(0.9 + r() * 0.25))); }
  for (let i = 0; i < 3; i++) parts.push(card(2, 0.66, 0.4, [0, 0.19, 0], [0, i * 1.047 + 0.4, 0], [0, -0.4, 0], 0.5, new THREE.Color(0.72, 0.76, 0.7)));
  return done(parts);
}
export function shrub(kind, seed) {       // 0 buis, 1 romarin, 2 rosier, 3 laurier
  const [cell, tints, h, n, size] = [[1, [0xc6d6a4, 0xb4c890], 0.3, 26, 0.3], [1, [0xe0e4dc, 0xccd4c4], 0.3, 22, 0.34], [5, [0xffffff, 0xf0ead8], 0.36, 18, 0.42], [0, [0xb8cc98, 0xd0dcac], 0.42, 20, 0.36]][kind], r = rng(seed), parts = [];
  clumps(parts, [[0, h, 0, 0.36, h], [0.2 + r() * 0.1, h * 0.75, 0.12, 0.28, h * 0.75], [-0.2, h * 0.8, -0.1 + r() * 0.2, 0.27, h * 0.78]], n, size, cell, tints, seed); return done(parts);
}
// plante grimpante : tige noueuse le long de `path`, feuillage plaqué au mur, fleurs éventuelles
export function climber(G, path, { cell = 4, flower = null, w = 0.5, n = 30, seed = 1, out = [0, 1] } = {}) {
  const r = rng(seed), parts = [], cv = new THREE.CatmullRomCurve3(path.map(([x, y, z]) => new THREE.Vector3(x, z, -y)));
  { const t = new THREE.TubeGeometry(cv, path.length * 6, 0.022, 5); const p = t.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, 0); parts.push(solid(t, 0x6d5a45)); }
  const ry = Math.atan2(out[0], -out[1]);
  for (let i = 0; i < n; i++) {
    const t = 0.1 + 0.9 * (i + r()) / n, p = cv.getPoint(Math.min(1, t)), lat = (r() - 0.5) * w * (0.7 + t * 0.6), off = 0.05 + r() * 0.16, k = 0.4 + r() * 0.22;
    const x = p.x + out[0] * off + Math.abs(out[1]) * lat, z = p.z - out[1] * off + Math.abs(out[0]) * lat, y = Math.max(0.2, p.y + (r() - 0.5) * 0.4), f = flower !== null && i % 3 === 0;
    parts.push(card(f ? flower : cell, k * (f && flower === 3 ? 0.42 : 1), k, [x, y, z], [(r() - 0.5) * 0.8 * (f ? 0.2 : 1), ry + (r() - 0.5) * 1.1, f ? 0 : r() * 6.28], [p.x - out[0] * 0.5, y - 0.1, p.z + out[1] * 0.5], 0.25, new THREE.Color(1, 1, 1).multiplyScalar(0.85 + r() * 0.3)));
  }
  const m = new THREE.Mesh(done(parts), foliage()); m.castShadow = m.receiveShadow = true; G.add(m); return m;
}
const spread = (parent, geo, list, cast = true) => list.length && parent.add(instanced(geo, foliage(), list.map(([x, y, s = 1, a = 0, z = 0]) => mtx(x, y, z, a, s, s * (0.9 + ((x * 37 + y * 53) % 1 + 1) % 1 * 0.25), s)), cast));
export { spread };
// glycine de la pergola : tapis de feuilles et grappes pendantes, en cartes
export function pergolaVine(T0) {
  const r = rng(5), leaf = () => { const p = []; for (let i = 0; i < 3; i++) p.push(card(4, 0.62, 0.62, [(r() - 0.5) * 0.2, (r() - 0.5) * 0.1, (r() - 0.5) * 0.2], [-1.57 + (r() - 0.5) * 1.3, r() * 6.28, 0], [0, -0.5, 0], 0.5, new THREE.Color(1, 1, 1).multiplyScalar(0.85 + r() * 0.25))); return done(p); };
  const g1 = leaf(), g2 = leaf(), A = [], Bl = [], cl = [];
  for (let i = 0; i < 420; i++) (i % 2 ? A : Bl).push([6.3 + r() * 10.6, -(0.9 + r() * 5.2), 0.8 + r() * 0.5, r() * 6.28, 3.28 + r() * 0.16]);
  for (let i = 0; i < 260; i++) cl.push([6.3 + r() * 10.6, -(0.9 + r() * 5.1), 0.8 + r() * 0.5, r() * 6.28, 3.2 + r() * 0.1]);
  spread(T0, g1, A); spread(T0, g2, Bl);
  const w = []; for (let k = 0; k < 2; k++) w.push(card(3, 0.19, 0.42, [0, -0.2, 0], [0, k * 1.57, 0], [0, 0.2, 0], 0.1, new THREE.Color(1.55, 1.5, 1.6))); spread(T0, done(w), cl, false);
}

// ---------- allée ----------
export const driveX = y => -5 + 0.62 * Math.sin((y - 18.5) / 22.5 * Math.PI * 2) * Math.min(1, Math.max(0, (y - 18.5) / 3), Math.max(0, (41 - y) / 3));
const DW = 1.95;       // demi-largeur roulante
export function buildDrive(G) {
  const y0 = 17.2, y1 = 42.2, n = 56, us = [-1, -0.62, -0.3, -0.17, 0, 0.17, 0.3, 0.62, 1];
  const ribbon = (cols, mat, z0, crown) => { const pos = [], uv = [], idx = [], co = []; for (let i = 0; i <= n; i++) { const y = y0 + (y1 - y0) * i / n, f = Math.min(1, (y - y0) / 1.5); cols.forEach(u => { pos.push(driveX(y) + u * DW, z0 + crown * f * (1 - u * u), -y); { const c = Math.abs(u) < 0.2 ? [0.62, 0.74, 0.42] : [1, 1, 1]; co.push(...c); } uv.push((driveX(y) + u * DW) / 1.2, y / 1.2); }); if (i) for (let k = 0; k < cols.length - 1; k++) { const a = (i - 1) * cols.length + k, b = i * cols.length + k; idx.push(a, a + 1, b + 1, a, b + 1, b); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(co, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = mesh(g, mat, false); G.ext.add(m); return m; };
  const gravel = MAT.driveGravel || (MAT.driveGravel = MAT.gravel.clone()); gravel.color = new THREE.Color(0xf4ead6); gravel.polygonOffset = false; gravel.vertexColors = true;
  ribbon(us, gravel, -0.012, 0.055);
  const r = rng(61), turf = [], stones = [], bol = new THREE.Group(); G.ext.add(bol);
  // bande centrale enherbée : touffes rases et irrégulières
  { const g = []; for (let i = 0; i < 16; i++) { const a = r() * 6.28, h = 0.018 + r() * 0.03, b = new THREE.ConeGeometry(0.0028, h, 3, 1, true); g.push(solid(at(b, Math.cos(a) * r() * 0.07, h / 2, Math.sin(a) * r() * 0.07, (r() - 0.5) * 0.7, a, 0), [0x7f8f4c, 0x93a05c, 0x6e7e42][i % 3])); } const geo = done(g); for (let y = y0 + 1.2; y < y1 - 0.8; y += 0.045) if (r() < 0.9) turf.push([driveX(y) + (r() - 0.5) * 0.46, y, 0.8 + r() * 0.7, r() * 6.28, 0.035]); spread(G.ext, geo, turf, false); }
  // bordure en pierres posées
  for (let y = y0 + 0.8; y < y1 - 0.2; y += 0.34) for (const s of [-1, 1]) { const dx = driveX(y + 0.17) - driveX(y - 0.17); stones.push(new THREE.Matrix4().compose(new THREE.Vector3(driveX(y) + s * (DW + 0.05), 0.02 + r() * 0.012, -y), new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.05, -dx / 0.34 + (r() - 0.5) * 0.1, (r() - 0.5) * 0.06)), new THREE.Vector3(0.13 + r() * 0.03, 0.11, 0.3 + r() * 0.03))); }
  G.ext.add(instanced(roundStone(), MAT.calcaire, stones, true));
  // bornes basses, allumées le soir
  for (const [y, s] of [[20.5, 1], [24.5, -1], [28.5, 1], [32.5, -1], [36.5, 1], [40, -1]]) bollard(bol, driveX(y) + s * (DW + 0.34), y); compact(bol);
  // cour d'arrivée : cercle pavé et rosace
  cobbles(G, -5, 15.1, 1.75);
  // deux grands pots au portail
  for (const x of [-7.75, -2.25]) { const g = new THREE.Group(); put(g, x, 40.7, 0, x * 40); G.ext.add(g); modelInst(g, 'planter_pot_clay', { s: 3 }); modelInst(g, 'island_tree_02_pot', { s: 0.38, y: 0.53 }); }
  const lav = []; for (let y = 18.7; y < 39.6; y += 0.36) for (const s of [-1, 1]) for (const [d, k] of [[0.62, 0.95], [1.05, 1.08]]) { if (d < 1 && [20.5, 24.5, 28.5, 32.5, 36.5].some((b, i) => Math.abs(y - b) < 0.3 && (i % 2 ? -1 : 1) === s)) continue; lav.push([driveX(y) + s * (DW + d) + (r() - 0.5) * 0.16, y + (r() - 0.5) * 0.2 + (d > 1 ? 0.18 : 0), k * (0.85 + r() * 0.35), r() * 6.28]); }
  return lav;
}
let rs = null; const roundStone = () => rs || (rs = (() => { const g = new THREE.BoxGeometry(1, 1, 1, 2, 1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), c = Math.abs(x) + Math.abs(z) > 0.9 ? 0.9 : 1; p.setXYZ(i, x * c * (y > 0 ? 0.92 : 1), y > 0 && c < 1 ? y * 0.82 : y, z * c * (y > 0 ? 0.95 : 1)); } g.computeVertexNormals(); return g; })());
export function bollard(g, x, y, h = 0.42) { C(g, 0.045, 0.05, h, MAT.iron, x, h / 2, -y, 14); C(g, 0.04, 0.04, 0.07, MAT.bulb, x, h + 0.035, -y, 14); C(g, 0.062, 0.058, 0.022, MAT.iron, x, h + 0.08, -y, 16); C(g, 0.075, 0.075, 0.02, MAT.dalleExt, x, 0.01, -y, 16); }
function cobbles(G, cx, cy, R0) {
  const r = rng(9), a = [], b = []; for (let k = 0, q = 0.12; q < R0; k++, q += 0.135) { const n = Math.max(1, Math.round(q * 6.283 / 0.14)); for (let i = 0; i < n; i++) { const t = (i + (k % 2) / 2) / n * 6.283; (k % 4 === 3 || q > R0 - 0.14 ? b : a).push(new THREE.Matrix4().compose(new THREE.Vector3(cx + Math.cos(t) * q, 0.0 + r() * 0.006, -cy + Math.sin(t) * q), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -t + (r() - 0.5) * 0.15, 0)), new THREE.Vector3(0.118, 0.05, 0.12 + r() * 0.012))); } }
  const base = mesh(new THREE.CircleGeometry(R0 + 0.03, 48), MAT.pavJoint || (MAT.pavJoint = new THREE.MeshStandardMaterial({ color: 0x9a8c74, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })), false); base.rotation.x = -Math.PI / 2; base.position.set(cx, 0.006, -cy); G.ext.add(base);
  G.ext.add(instanced(roundStone(), MAT.pav1 || (MAT.pav1 = new THREE.MeshStandardMaterial({ map: T.concrete, color: 0xe6dac2, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })), a, false), instanced(roundStone(), MAT.pav2 || (MAT.pav2 = new THREE.MeshStandardMaterial({ map: T.concrete, color: 0x8a7a66, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })), b, false));
}

// ---------- massifs ----------
function bed(G, x0, y0, x1, y1, seed) {      // terre bombée bordée de pierres
  const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0, Math.ceil((x1 - x0) * 2.5), 5), p = g.attributes.position, r = rng(seed); g.rotateX(-Math.PI / 2);
  for (let i = 0; i < p.count; i++) { const u = Math.abs(p.getX(i)) / (x1 - x0) * 2, v = Math.abs(p.getZ(i)) / (y1 - y0) * 2; p.setY(i, 0.015 + 0.085 * (1 - Math.max(u ** 6, v ** 4)) + (r() - 0.5) * 0.02); const uv = g.attributes.uv; uv.setXY(i, p.getX(i), p.getZ(i)); } g.computeVertexNormals();
  const m = mesh(g, MAT.soil, false); m.position.set((x0 + x1) / 2, 0, -(y0 + y1) / 2); G.ext.add(m);
  const st = []; const put1 = (x, y, a) => st.push(new THREE.Matrix4().compose(new THREE.Vector3(x, 0.035 + r() * 0.015, -y), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a + (r() - 0.5) * 0.12, 0)), new THREE.Vector3(0.13, 0.13, 0.27 + r() * 0.03)));
  for (let x = x0 + 0.14; x < x1; x += 0.29) put1(x, y1, Math.PI / 2); for (const x of [x0, x1]) for (let y = y0 + 0.14; y < y1; y += 0.29) put1(x, y, 0);
  G.ext.add(instanced(roundStone(), MAT.calcaire, st, true));
}
export function northBeds(G, lists) {
  const r = rng(77), beds = [[0.7, 12.42, 7.15, 13.15], [11.4, 12.42, 23.7, 13.25]];
  beds.forEach((b, i) => bed(G, ...b, 5 + i));
  for (const [x0, y0, x1] of beds) {
    let k = 0; for (let x = x0 + 0.45; x < x1 - 0.3; x += 0.62 + r() * 0.2, k++) { const t = [3, 1, 0, 2, 1, 3, 0, 2][k % 8]; lists[t].push([x, y0 + 0.36 + r() * 0.06, (0.8 + r() * 0.3) * (t === 3 ? 0.95 : 0.85), r() * 6.28, 0.06]); }
    for (let x = x0 + 0.25; x < x1 - 0.15; x += 0.42) lists.lav.push([x + r() * 0.1, 12.95 + r() * 0.08, 0.66 + r() * 0.2, r() * 6.28, 0.05]);
  }
  const g = new THREE.Group(); G.ext.add(g);
  for (const [x, y, s, a, n] of [[3.4, 12.98, 1.9, 0.5, '07'], [6.75, 12.85, 1.5, 2, '07'], [12.0, 12.95, 2.1, 1, '07'], [17.1, 13.0, 1.8, 3, '07'], [22.6, 12.95, 2.2, 4, '07'], [2.7, 13.0, 3.6, 0, '09'], [13.0, 13.02, 4, 2, '09'], [20.3, 13.0, 3.6, 1, '09']]) modelInst(g, 'rock_' + n, { x, y: 0.02, z: -y, s, ry: a });
  for (const [x, a] of [[4.6, 0], [15.9, 1], [21.4, 2]]) modelInst(g, 'shrub_03', { x, y: 0.05, z: -12.82, s: 1.7, ry: a }); for (const [x, a] of [[1.6, 0.1], [18.6, 0]]) modelInst(g, 'shrub_04', { x, y: 0.04, z: -12.82, s: 1.8, ry: a });
  // un pot de chaque côté de l'entrée, rosier et glycine sur la façade
  for (const x of [7.75, 10.25]) { const q = new THREE.Group(); put(q, x, 12.95, 0, x * 50); G.ext.add(q); modelInst(q, 'planter_pot_clay', { s: 2.7 }); modelInst(q, 'island_tree_02_pot', { s: 0.32, y: 0.47 }); }
  climber(G.ext, [[7.35, 12.44, 0], [7.4, 12.44, 1.2], [7.25, 12.44, 2.4], [7.9, 12.44, 3.0], [9.0, 12.44, 3.12], [10.2, 12.44, 3.0]], { cell: 0, flower: 5, n: 62, seed: 4, w: 0.45 });
  climber(G.ext, [[16.7, 12.44, 0.05], [16.8, 12.44, 1.6], [16.5, 12.44, 3.0], [17.4, 12.44, 3.5], [18.7, 12.44, 3.4]], { cell: 4, flower: 3, n: 60, seed: 8, w: 0.55 });
}

// ---------- potager ----------
const leafM = (k, c) => MAT[k] || (MAT[k] = new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, side: THREE.DoubleSide }));
// feuille pommée : quart de coupelle ondulée
function petal(w, h, curl, wave, seed) { return clothGeo(5, 5, (u, v) => { const a = (u - 0.5), t = v, k = Math.sin(Math.PI * Math.min(1, 0.18 + t * 0.7)); return [a * w * k * 1.6, h * (t - curl * t * t * 0.5), h * curl * t * t * 0.9 + 0.1 * w * Math.cos(a * 3) + wave * Math.sin(u * 14 + seed) * t, u, v]; }); }
function head(g, x, y, z, k, mats, rows, seed) { const r = rng(seed); rows.forEach(([n, w, h, curl, wave, tilt], j) => { for (let i = 0; i < n; i++) { const m = mesh(petal(w * k, h * k, curl, wave * k, i + j), mats[(i + j) % mats.length], j === 0); m.position.set(x, y, z); m.rotation.set(tilt, i / n * 6.283 + j * 0.5 + r() * 0.3, 0, 'YXZ'); g.add(m); } }); }
export function buildPotager(G) {
  const P = new THREE.Group(); G.ext.add(P); const r = rng(2), W = 1.4, L = 3.4, cy = -4.55, wood = MAT.oldWood || (MAT.oldWood = Object.assign(MAT.oakFurn.clone(), { color: new THREE.Color(0xa39480) }));
  const X = i => -8.5 + i * 2.0;
  for (let i = 0; i < 4; i++) {
    const x = X(i);
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { Bf(P, 0.045, 0.17, L, wood, x + s * (W / 2 - 0.022), 0.0 + k * 0.178, -cy); Bf(P, W - 0.09, 0.17, 0.045, wood, x, k * 0.178, -cy + s * (L / 2 - 0.022)); }
    for (const a of [-1, 1]) for (const b of [-1, 0, 1]) Bf(P, 0.07, 0.41, 0.07, wood, x + a * (W / 2 - 0.075), 0, -cy + b * (L / 2 - 0.09));
    const g = new THREE.PlaneGeometry(W - 0.08, L - 0.08, 14, 34); g.rotateX(-Math.PI / 2); const p = g.attributes.position, uv = g.attributes.uv; for (let j = 0; j < p.count; j++) { p.setY(j, 0.29 + 0.022 * Math.cos(p.getX(j) * (i === 2 ? 4.5 : 12)) + (r() - 0.5) * 0.02); uv.setXY(j, p.getX(j), p.getZ(j)); } g.computeVertexNormals(); const m = mesh(g, MAT.soil, false); m.position.set(x, 0, -cy); P.add(m);
    // étiquette de bois
    const e = new THREE.Group(); e.position.set(x + 0.45, 0.28, -cy + L / 2 - 0.16); P.add(e); Bf(e, 0.022, 0.26, 0.01, MAT.oakFurn, 0, 0, 0); const lab = mesh(new THREE.PlaneGeometry(0.2, 0.09), labels(), false); { const q = lab.geometry.attributes.uv; for (let j = 0; j < 4; j++) q.setY(j, 1 - (i + 1 - q.getY(j)) / 4); } lab.position.set(0, 0.27, 0.0095); e.add(lab); B(e, 0.21, 0.1, 0.008, MAT.oakFurn, 0, 0.27, 0.0045);
  }
  const zs = n => Array.from({ length: n }, (_, k) => -cy - L / 2 + 0.32 + k * (L - 0.64) / (n - 1));
  // 1 tomates tuteurées
  { const x = X(0), leaves = []; for (const z of zs(6)) for (const s of [-1, 1]) { const px = x + s * 0.32, pz = z + s * 0.08; C(P, 0.009, 0.011, 1.45, MAT.bamboo || (MAT.bamboo = new THREE.MeshStandardMaterial({ color: 0xc4a86a, roughness: 0.7 })), px, 0.95, pz, 6); for (let k = 0; k < 8; k++) { const h = 0.42 + k * 0.125, a = k * 2.4 + z; leaves.push(card(0, 0.36, 0.36, [px + Math.cos(a) * 0.1, h, pz + Math.sin(a) * 0.1], [(r() - 0.5) * 1.2, 1.57 - a, r() * 6], [px, h - 0.15, pz], 0.4, new THREE.Color(0.95, 1.05, 0.85).multiplyScalar(0.85 + r() * 0.25))); } for (let k = 0; k < 6; k++) { const a = k * 1.9 + s + z, h = 0.5 + k * 0.12; S(P, 0.034 + (k % 3) * 0.006, k % 4 === 3 ? leafM('tomatoG', 0x9aa040) : MAT.tomato, px + Math.cos(a) * 0.13, h, pz + Math.sin(a) * 0.13, 1, 0.88, 1, 10); } } const m = new THREE.Mesh(done(leaves), foliage()); m.castShadow = m.receiveShadow = true; P.add(m); m.userData.keep = true; }
  // 2 salades (vertes et rouges)
  for (const [j, z] of zs(7).entries()) for (const s of [-1, 0, 1]) head(P, X(1) + s * 0.4, 0.29, z + (s ? 0 : 0.1), 0.9 + r() * 0.25, (j + s) % 3 === 0 ? [leafM('saladR', 0x7d4038), leafM('saladR2', 0x94614a)] : [leafM('salad', 0x86a648), leafM('salad2', 0xa3bd62)], [[6, 0.13, 0.16, 0.5, 0.012, 1.0], [5, 0.11, 0.14, 0.3, 0.012, 0.5]], j * 7 + s);
  // 3 courgettes : grandes feuilles sur tige, fleurs jaunes, fruits au sol
  { const x = X(2), lf = leafM('courge', 0x587a38), y1 = leafM('fleurC', 0xe8a92e), cg = leafM('courgette', 0x34552a); for (const z of zs(3)) { for (let k = 0; k < 9; k++) { const a = k * 0.7 + z, d = 0.2 + r() * 0.24, h = 0.52 + r() * 0.24, ex = x + Math.cos(a) * d, ez = z + Math.sin(a) * d; const st = C(P, 0.008, 0.012, Math.hypot(d, h - 0.28), leafM('tigeC', 0x86a05c), (x + ex) / 2, (h + 0.28) / 2, (z + ez) / 2, 6); st.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(ex - x, h - 0.28, ez - z).normalize()); const m = mesh(clothGeo(10, 4, (u, v) => { const b = u * 6.283, q = v * (0.17 + 0.035 * Math.sin(b * 5)); return [Math.cos(b) * q, 0.05 * v - 0.09 * v * v + 0.012 * Math.sin(b * 5), Math.sin(b) * q, u, v]; }), lf); m.position.set(ex, h, ez); m.rotation.set((r() - 0.5) * 0.7, a, (r() - 0.5) * 0.5); P.add(m); } for (let k = 0; k < 3; k++) { const a = k * 2.1 + z * 2, c = R(P, 0.05, 0.05, 0.24, 0.024, cg, x + Math.cos(a) * 0.27, 0.335, z + Math.sin(a) * 0.27); c.rotation.y = -a + 1.57; const f = mesh(new THREE.ConeGeometry(0.045, 0.08, 6, 1, true), y1); f.rotation.x = Math.PI; f.position.set(x + Math.cos(a + 1) * 0.16, 0.42, z + Math.sin(a + 1) * 0.16); P.add(f); C(P, 0.005, 0.005, 0.12, MAT.leaf, f.position.x, 0.34, f.position.z, 5); } } }
  // 4 choux pommés
  for (const [j, z] of zs(5).entries()) for (const s of [-1, 1]) { const c = [leafM('chou', 0x8fae8c), leafM('chou2', 0xa9c29a)], k = 1 + r() * 0.2; S(P, 0.1 * k, c[1], X(3) + s * 0.33, 0.41, z, 1, 0.9, 1, 16); head(P, X(3) + s * 0.33, 0.3, z, k, c, [[7, 0.24, 0.27, 0.45, 0.012, 0.95], [6, 0.2, 0.22, -0.35, 0.008, 0.42]], j * 3 + s); }
  // treillis et haricots grimpants au bout du potager
  { const g = new THREE.Group(); put(g, -10.15, cy, 0, 90); P.add(g); for (const s of [-1, 0, 1]) Bf(g, 0.05, 1.75, 0.05, wood, s * 1.3, 0, 0); for (let i = 0; i < 5; i++) B(g, 2.66, 0.022, 0.022, wood, 0, 0.35 + i * 0.32, 0.034); for (let i = 0; i < 9; i++) B(g, 0.022, 1.45, 0.022, wood, -1.2 + i * 0.3, 0.92, 0.056); }
  for (const y of [-3.5, -4.5, -5.5]) { const c = climber(P, [[-10.07, y, 0], [-10.07, y + 0.1, 0.8], [-10.07, y - 0.1, 1.7]], { cell: 0, n: 20, seed: 30 + y * 2, w: 0.8, out: [1, 0] }); c.userData.keep = true; }
  compact(P);
  // compost, bêche plantée, tuyau mural, seau
  const o = new THREE.Group(); G.ext.add(o); model(o, 'compost_bag_02', { x: -1.35, y: 0.009, z: 3.35, ry: 0.4 }); model(o, 'compost_bag_02', { x: -1.42, y: 0.38, z: 3.38, ry: 1.7, s: 0.96 });
  { const g = new THREE.Group(); g.position.set(X(3) + 0.42, 0.7, 6.0); g.rotation.set(0.1, 0.5, 0.08); o.add(g); model(g, 'rusted_spade_01'); } model(o, 'wooden_bucket_01', { x: -1.2, z: 5.2 });
  model(o, 'garden_hose_wall_mounted_01', { x: -8.2, y: 1.15, z: 0.41 });
  return [[-9.45, -2.75], [-9.45, -6.35], [-1.6, -6.35]];
}
let lm = null; function labels() { if (lm) return lm; const c = document.createElement('canvas'); c.width = 256; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#e7d5b2'; x.fillRect(0, 0, 256, 512); x.fillStyle = '#3d2e20'; x.font = 'italic 52px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; ['Tomates', 'Salades', 'Courgettes', 'Choux'].forEach((s, i) => x.fillText(s, 128, 64 + i * 128, 236)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; lm = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }); return lm; }

// ---------- mobilier de piscine ----------
export function lounger(g, towel) {     // cadre fin en teck, lattes, dossier relevé, matelas
  const wd = MAT.teak || (MAT.teak = Object.assign(MAT.oakFurn.clone(), { color: new THREE.Color(0xc89a6a) }));
  for (const s of [-1, 1]) { B(g, 0.035, 0.06, 1.95, wd, s * 0.32, 0.29, 0); for (const z of [-0.75, 0.75]) Bf(g, 0.045, 0.27, 0.045, wd, s * 0.32, 0, z); } for (const z of [-0.955, 0.955]) B(g, 0.6, 0.06, 0.035, wd, 0, 0.29, z);
  for (let i = 0; i < 11; i++) B(g, 0.62, 0.016, 0.075, wd, 0, 0.327, -0.12 + i * 0.1);
  const b = new THREE.Group(); b.position.set(0, 0.33, -0.2); b.rotation.x = 0.62; g.add(b); for (const s of [-1, 1]) B(b, 0.03, 0.035, 0.75, wd, s * 0.29, 0, -0.37); for (let i = 0; i < 7; i++) B(b, 0.6, 0.014, 0.07, wd, 0, 0.022, -0.06 - i * 0.105); R(b, 0.58, 0.07, 0.74, 0.03, MAT.linenW, 0, 0.066, -0.38); R(b, 0.42, 0.08, 0.2, 0.035, MAT.linenB, 0, 0.135, -0.6);
  { const p = B(g, 0.03, 0.42, 0.025, wd, 0.24, 0.42, -0.72); p.rotation.x = -0.2; const q = B(g, 0.03, 0.42, 0.025, wd, -0.24, 0.42, -0.72); q.rotation.x = -0.2; }
  R(g, 0.58, 0.07, 1.13, 0.03, MAT.linenW, 0, 0.371, 0.36);
  const m = mesh(clothGeo(14, 14, (u, v) => { const px = (u - 0.5) * 0.76, o = Math.max(0, Math.abs(px) - 0.29); return [Math.sign(px) * Math.min(Math.abs(px), 0.3), 0.412 - o * 1.0 + 0.003 * Math.sin(u * 20), 0.5 + (0.5 - v) * 0.62, u, v * 2]; }), towel); g.add(m);
}
export function parasol(g, mat, R0 = 1.5) {      // toile à 8 pans légèrement creusés, baleines, mât et pied
  const wd = MAT.teak || MAT.oakFurn, H = 2.55, n = 8, D = 0.5;
  C(g, 0.022, 0.024, H, wd, 0, H / 2, 0, 12); C(g, 0.26, 0.29, 0.09, MAT.calcaire, 0, 0.045, 0, 28); C(g, 0.036, 0.036, 0.28, MAT.steel, 0, 0.2, 0, 14); S(g, 0.035, wd, 0, H + 0.02, 0);
  g.add(mesh(clothGeo(48, 6, (u, v) => { const a = u * 6.283, k = Math.cos(Math.PI / n) / Math.cos(((a % (6.283 / n)) - Math.PI / n)), e = 1 - Math.abs(((a / (6.283 / n)) % 1) - 0.5) * 2, q = v * R0 * k; return [Math.cos(a) * q, H - 0.02 - D * Math.pow(v, 1.12) - 0.035 * e * v, Math.sin(a) * q, u * 6, v * 2]; }), mat));
  g.add(mesh(clothGeo(48, 1, (u, v) => { const a = u * 6.283, k = Math.cos(Math.PI / n) / Math.cos(((a % (6.283 / n)) - Math.PI / n)), e = 1 - Math.abs(((a / (6.283 / n)) % 1) - 0.5) * 2; return [Math.cos(a) * R0 * k, H - 0.02 - D - 0.035 * e - v * (0.13 + 0.02 * Math.sin(a * 24)), Math.sin(a) * R0 * k, u * 6, v]; }), mat));
  for (let i = 0; i < n; i++) { const a = i / n * 6.283, rb = B(g, R0 * 1.05, 0.014, 0.018, wd, Math.cos(a) * R0 / 2, H - 0.045 - D / 2, -Math.sin(a) * R0 / 2); rb.rotation.set(0, a, -Math.atan2(D, R0), 'YXZ'); const st = B(g, R0 * 0.5, 0.012, 0.014, wd, Math.cos(a) * R0 * 0.24, H - 0.42, -Math.sin(a) * R0 * 0.24); st.rotation.set(0, a, 0.33, 'YXZ'); } C(g, 0.04, 0.04, 0.06, wd, 0, H - 0.5, 0, 14);
}
export function sideTable(g) { const wd = MAT.teak; C(g, 0.22, 0.22, 0.02, wd, 0, 0.42, 0, 24); for (let i = 0; i < 3; i++) { const a = i * 2.094, l = C(g, 0.011, 0.011, 0.43, wd, Math.cos(a) * 0.12, 0.207, Math.sin(a) * 0.12, 8); l.rotation.set(Math.sin(a) * 0.14, 0, -Math.cos(a) * 0.14); } lathe(g, [[0.028, 0], [0.036, 0.13], [0.034, 0.13], [0.026, 0.005], [0, 0.005]], MAT.glass, 14, 0.07, 0.43, 0.03).castShadow = false; R(g, 0.13, 0.02, 0.19, 0.006, MAT.olive, -0.07, 0.441, -0.02); }
// réseau de caustiques, très léger, au fond du bassin
export function causticTex() {
  const S0 = 256, c = document.createElement('canvas'); c.width = c.height = S0; const x = c.getContext('2d'), r = rng(3), P = Array.from({ length: 26 }, () => [r() * S0, r() * S0]), im = x.createImageData(S0, S0);
  for (let j = 0; j < S0; j++) for (let i = 0; i < S0; i++) { let a = 1e9, b = 1e9; for (const [px, py] of P) { let dx = Math.abs(i - px), dy = Math.abs(j - py); dx = Math.min(dx, S0 - dx); dy = Math.min(dy, S0 - dy); const d = Math.hypot(dx, dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; } const v = 255 * Math.pow(Math.max(0, 1 - (b - a) / 13), 2.6), k = (j * S0 + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = v; im.data[k + 3] = 255; }
  x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

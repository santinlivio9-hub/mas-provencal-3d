// Cuisine (passe 6) : façades à cadre avec jeux de 3 mm, plan de travail continu, évier, piano, hotte, colonnes, îlot et tabourets.
// Repère local d'un linéaire : x le long du mur, y haut, z vers la pièce ; `back` = parement du mur.
import * as THREE from 'three';
import { MAT, pbr } from './tex.js';
import { B, Bs, C, S, mesh, lathe } from './geo.js';
import { Shell3 } from './menuiserie.js';

const GAP = 0.003, FT = 0.022, PL = 0.1, TOP = 0.86, H = 0.9;
const box = (b, x0, y0, z0, x1, y1, z1, s = 1, skip = '') => {
  const S4 = [s, s, s, s];
  if (!skip.includes('f')) b.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], S4);
  if (!skip.includes('k')) b.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1], S4);
  if (!skip.includes('l')) b.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], S4);
  if (!skip.includes('r')) b.quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0], S4);
  if (!skip.includes('t')) b.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], S4);
  if (!skip.includes('b')) b.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], S4);
};
// façade à cadre : montants, chanfrein, panneau en retrait de 8 mm ; z = nu avant, f = ±1 (sens de la face)
function front(b, x0, y0, x1, y1, z, f = 1) {
  x0 += GAP / 2; x1 -= GAP / 2; y0 += GAP / 2; y1 -= GAP / 2; const h = y1 - y0, st = h < 0.22 ? 0.038 : 0.062, e = 0.009, r = 0.008, n = [0, 0, f];
  const q = (a, c, d, g, zz, s) => b.quad([a, c, zz], [d, c, zz], [d, g, zz], [a, g, zz], n, s);
  const X0 = x0 + st, X1 = x1 - st, Y0 = y0 + st, Y1 = y1 - st;
  q(x0, y0, X0, y1, z); q(X1, y0, x1, y1, z); q(X0, y0, X1, Y0, z); q(X0, Y1, X1, y1, z);
  const zr = z - f * r, I = [X0 + e, Y0 + e, X1 - e, Y1 - e];
  b.quad([X0, Y0, z], [X1, Y0, z], [I[2], I[1], zr], [I[0], I[1], zr], [0, 1, f], [0.98, 0.98, 0.8, 0.8]); b.quad([X0, Y1, z], [X1, Y1, z], [I[2], I[3], zr], [I[0], I[3], zr], [0, -1, f], [0.85, 0.85, 0.62, 0.62]);
  b.quad([X0, Y0, z], [X0, Y1, z], [I[0], I[3], zr], [I[0], I[1], zr], [1, 0, f], [0.9, 0.9, 0.72, 0.72]); b.quad([X1, Y0, z], [X1, Y1, z], [I[2], I[3], zr], [I[2], I[1], zr], [-1, 0, f], [0.96, 0.96, 0.8, 0.8]);
  q(I[0], I[1], I[2], I[3], zr);
  const zb = z - f * FT; for (const [a, c, d, g, k] of [[x0, y0, x1, y0, [0, -1, 0]], [x0, y1, x1, y1, [0, 1, 0]], [x0, y0, x0, y1, [-1, 0, 0]], [x1, y0, x1, y1, [1, 0, 0]]]) b.quad([a, c, z], [d, g, z], [d, g, zb], [a, c, zb], k, [0.85, 0.85, 0.4, 0.4]);
}
// poignée en laiton : barre de 10 mm sur deux plots
function pull(g, x, y, z, L, vert, f = 1) {
  const c = C(g, 0.005, 0.005, L, MAT.brassDoor, x, y, z + f * 0.03, 8); if (!vert) c.rotation.z = Math.PI / 2; c.castShadow = false;
  for (const s of [-1, 1]) { const p = C(g, 0.0042, 0.0055, 0.03, MAT.brassDoor, x + (vert ? 0 : s * (L / 2 - 0.018)), y + (vert ? s * (L / 2 - 0.018) : 0), z + f * 0.015, 8); p.rotation.x = Math.PI / 2; p.castShadow = false; }
}
// dalle continue de 4 cm à bords arrondis (rayon 7 mm) ; notch = [x0, x1, zArrière] : échancrure de l'évier timbre
export function slab(g, x0, x1, z0, z1, yTop, notch = null, t = 0.04, mat = MAT.worktop) {
  const r = 0.007, s = new THREE.Shape(), a = x0 + r, b = x1 - r, c = -(z1 - r), d = -(z0 + r); s.moveTo(a, c);      // plan de la forme : (x, −z)
  if (notch) { s.lineTo(notch[0] - r, c); s.lineTo(notch[0] - r, -(notch[2] - r)); s.lineTo(notch[1] + r, -(notch[2] - r)); s.lineTo(notch[1] + r, c); }
  s.lineTo(b, c); s.lineTo(b, d); s.lineTo(a, d); s.closePath();
  const m = mesh(new THREE.ExtrudeGeometry(s, { depth: t - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 3, curveSegments: 1 }), mat); m.rotation.x = -Math.PI / 2; m.position.y = yTop - t + r; g.add(m); return m;
}

// linéaire bas : units = [[largeur, type, gond?]…] de gauche à droite ; types : 'p' porte, 'pp' deux portes, 't' trois tiroirs, 'tp' tiroir + porte, 'ev' sous-évier, '-' vide (piano), 'col' colonne
// ends = [bool, bool] : joues visibles à gauche / à droite
export function run(g, x0, units, { back = -0.3, zf = 0.3, ends = [true, true], mat = MAT.cabinet, real = false, top = true, notch = null } = {}) {
  const b = new Shell3(real), k = new Shell3(); let x = x0; const segs = [];
  const total = units.reduce((s, u) => s + u[0], 0), hz = zf + 0.001;
  units.forEach(([w, t, hinge = 1], i) => {
    const a = x, c = x + w; x = c; if (t === '-') return; const col = t === 'col' || t === 'four', yt = col ? 2.22 : TOP;
    const L = i === 0 ? ends[0] : units[i - 1][1] === '-' || col, R = i === units.length - 1 ? ends[1] : units[i + 1][1] === '-' || col;
    box(b, a, PL, back, c, yt, zf - FT - 0.001, 1, 'fk' + (L ? '' : 'l') + (R ? '' : 'r') + (col ? '' : 't'));      // caisson
    k.quad([a, PL, zf - FT - 0.001], [c, PL, zf - FT - 0.001], [c, yt, zf - FT - 0.001], [a, yt, zf - FT - 0.001], [0, 0, 1], [0.12, 0.12, 0.12, 0.12]);      // fond sombre vu dans les jeux
    k.quad([a, 0, zf - 0.075], [c, 0, zf - 0.075], [c, PL, zf - 0.075], [a, PL, zf - 0.075], [0, 0, 1], [0.5, 0.5, 0.22, 0.22]);      // plinthe en retrait de 7,5 cm
    for (const [on, xx, s] of [[L, a, -1], [R, c, 1]]) if (on) k.quad([xx, 0, back], [xx, 0, zf - 0.075], [xx, PL, zf - 0.075], [xx, PL, back], [s, 0, 0], [0.5, 0.5, 0.3, 0.3]);
    const door = (a, y0, c, y1, s, low) => { front(b, a, y0, c, y1, zf); pull(g, s > 0 ? c - 0.032 : a + 0.032, low ? y0 + 0.13 : y1 - 0.13, hz, 0.15, true); };
    const drawer = (y0, y1) => { front(b, a, y0, c, y1, zf); pull(g, (a + c) / 2, y1 - (y1 - y0 < 0.22 ? (y1 - y0) / 2 : 0.031), hz, Math.min(0.2, w * 0.4), false); };
    if (t === 'p') door(a, PL, c, TOP, hinge); else if (t === 'pp') { door(a, PL, (a + c) / 2, TOP, 1); door((a + c) / 2, PL, c, TOP, -1); }
    else if (t === 'ev') { const e = (w - 0.8) / 2 - 0.001; box(b, a, 0.618, zf - FT, a + e, TOP, zf); box(b, c - e, 0.618, zf - FT, c, TOP, zf); door(a, PL, (a + c) / 2, 0.615, 1); door((a + c) / 2, PL, c, 0.615, -1); }
    else if (t === 't') { drawer(0.7, TOP); drawer(0.41, 0.7); drawer(PL, 0.41); } else if (t === 'tp') { drawer(0.7, TOP); door(a, PL, c, 0.7, hinge); }
    else if (t === 'col') { door(a, PL, c, 1.32, hinge); door(a, 1.32, c, yt, hinge, true); }
    else if (t === 'four') { drawer(PL, 0.4); drawer(0.4, 0.7); oven(g, (a + c) / 2, 0.7, w, zf); door(a, 1.74, (a + c) / 2, yt, 1, true); door((a + c) / 2, 1.74, c, yt, -1, true); }
    if (!col) { const s = segs[segs.length - 1]; if (s && Math.abs(s[1] - a) < 1e-6) s[1] = c; else segs.push([a, c]); }
  });
  g.add(b.mesh(mat, true)); g.add(k.mesh(real ? MAT.plinthOak : mat));
  if (top) for (const [a, c] of segs) { const l = Math.abs(a - x0) < 1e-6 && ends[0] ? 0.015 : 0, r = Math.abs(c - x0 - total) < 1e-6 && ends[1] ? 0.015 : 0; slab(g, a - l, c + r, back, zf + 0.02, H, notch && notch[0] > a && notch[1] < c ? notch : null); }
}
// four + four compact encastrés (1,04 m de haut) : verre noir, barre laiton, bandeau
function oven(g, x, y, w, zf) {
  for (const [y0, h] of [[y, 0.6], [y + 0.603, 0.434]]) {
    Bs(g, w - 0.006, h - 0.004, 0.02, MAT.ovenGlass, x, y0 + h / 2, zf - 0.008); Bs(g, w - 0.006, 0.085, 0.004, MAT.steel, x, y0 + h - 0.045, zf + 0.004).castShadow = false;
    Bs(g, 0.12, 0.03, 0.002, MAT.screenOff, x, y0 + h - 0.045, zf + 0.007).castShadow = false; for (const s of [-1, 1]) { const k = C(g, 0.014, 0.016, 0.02, MAT.brassDoor, x + s * 0.17, y0 + h - 0.045, zf + 0.016, 14); k.rotation.x = Math.PI / 2; }
    const b = C(g, 0.008, 0.008, w - 0.12, MAT.brassDoor, x, y0 + h - 0.125, zf + 0.045, 10); b.rotation.z = Math.PI / 2; for (const s of [-1, 1]) { const p = C(g, 0.006, 0.006, 0.045, MAT.brassDoor, x + s * (w / 2 - 0.09), y0 + h - 0.125, zf + 0.022, 8); p.rotation.x = Math.PI / 2; }
  }
}
// évier timbre en céramique, cuve creuse avec bonde, et mitigeur col-de-cygne en laiton posé sur le plan
export function sink(g, x, zBack, zf) {
  const w = 0.8, z0 = zBack + 0.002, z1 = zf + 0.045, d = z1 - z0, zc = (z0 + z1) / 2, hh = 0.265, sh = new THREE.Shape(), rr = (p, W, D, r) => { p.moveTo(-W + r, -D); p.lineTo(W - r, -D); p.quadraticCurveTo(W, -D, W, -D + r); p.lineTo(W, D - r); p.quadraticCurveTo(W, D, W - r, D); p.lineTo(-W + r, D); p.quadraticCurveTo(-W, D, -W, D - r); p.lineTo(-W, -D + r); p.quadraticCurveTo(-W, -D, -W + r, -D); return p; };
  rr(sh, w / 2 - 0.008, d / 2 - 0.008, 0.02); sh.holes.push(rr(new THREE.Path(), w / 2 - 0.035, d / 2 - 0.035, 0.05));
  const m = mesh(new THREE.ExtrudeGeometry(sh, { depth: hh - 0.016, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 3, curveSegments: 5 }), MAT.ceramic); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.905 - hh + 0.008, zc); g.add(m);
  Bs(g, w - 0.03, 0.02, d - 0.03, MAT.ceramic, x, 0.905 - hh + 0.02, zc); const y = 0.905 - hh + 0.03;
  C(g, 0.045, 0.045, 0.004, MAT.brassDoor, x, y + 0.002, zc, 24).castShadow = false; C(g, 0.03, 0.03, 0.003, MAT.black, x, y + 0.0035, zc, 20).castShadow = false; C(g, 0.026, 0.026, 0.006, MAT.brassDoor, x, y + 0.006, zc, 20).castShadow = false;
  const zt = zBack - 0.045, yb = H; C(g, 0.03, 0.032, 0.012, MAT.brassDoor, x, yb + 0.006, zt, 24); C(g, 0.021, 0.024, 0.075, MAT.brassDoor, x, yb + 0.05, zt, 20);
  const P = [[0.08, 0], [0.2, 0], [0.3, 0.012], [0.365, 0.055], [0.385, 0.11], [0.365, 0.165], [0.315, 0.2], [0.27, 0.205]].map(([a, b]) => new THREE.Vector3(x, yb + a, zt + b));
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 32, 0.012, 10), MAT.brassDoor)); C(g, 0.0145, 0.0145, 0.03, MAT.brassDoor, x, yb + 0.262, zt + 0.205, 14);
  const l = C(g, 0.006, 0.008, 0.085, MAT.brassDoor, x + 0.055, yb + 0.075, zt, 10); l.rotation.z = -1.15; S(g, 0.0095, MAT.brassDoor, x + 0.094, yb + 0.092, zt, 1, 1, 1, 10);
}
// piano de cuisson : deux fours dont un à hublot, tiroir, boutons à repère, grilles de fonte et brûleurs
export function piano(g, back = -0.3) {
  const zf = 0.31, W = 1.0, e = MAT.enamel; B(g, W, 0.79, zf - back, e, 0, 0.485, (zf + back) / 2); for (const a of [-1, 1]) for (const c of [back + 0.06, zf - 0.05]) C(g, 0.022, 0.018, 0.09, MAT.brassDoor, a * 0.44, 0.045, c, 12);
  B(g, W + 0.01, 0.022, zf - back + 0.02, MAT.steel, 0, 0.891, (zf + back) / 2 + 0.005); Bs(g, W - 0.06, 0.004, zf - back - 0.07, MAT.black, 0, 0.904, (zf + back) / 2).castShadow = false; B(g, W, 0.06, 0.018, MAT.steel, 0, 0.93, back + 0.012);
  const door = (x, w, y, h, glass) => { B(g, w, h, 0.03, e, x, y, zf + 0.012); if (glass) { B(g, w - 0.15, h - 0.17, 0.012, MAT.steel, x, y - 0.03, zf + 0.026); Bs(g, w - 0.18, h - 0.2, 0.004, MAT.ovenGlass, x, y - 0.03, zf + 0.0335).castShadow = false; }
    const b = C(g, 0.009, 0.009, w - 0.06, MAT.brassDoor, x, y + h / 2 - 0.035, zf + 0.066, 10); b.rotation.z = Math.PI / 2; for (const s of [-1, 1]) { const p = C(g, 0.007, 0.009, 0.04, MAT.brassDoor, x + s * (w / 2 - 0.06), y + h / 2 - 0.035, zf + 0.046, 10); p.rotation.x = Math.PI / 2; } };
  door(-0.17, 0.62, 0.5, 0.46, true); door(0.325, 0.32, 0.5, 0.46, false); B(g, 0.965, 0.12, 0.024, e, 0, 0.19, zf + 0.009); const dh = C(g, 0.007, 0.007, 0.3, MAT.brassDoor, 0, 0.2, zf + 0.05, 8); dh.rotation.z = Math.PI / 2; for (const s of [-1, 1]) { const p = C(g, 0.006, 0.006, 0.034, MAT.brassDoor, s * 0.12, 0.2, zf + 0.034, 8); p.rotation.x = Math.PI / 2; }
  for (let i = 0; i < 7; i++) { const x = -0.42 + i * 0.14, y = 0.812; for (const [r, r2, l, z, m] of [[0.031, 0.031, 0.006, 0.003, MAT.steel], [0.02, 0.024, 0.03, 0.02, MAT.brassDoor]]) { const c = C(g, r, r2, l, m, x, y, zf + z, 18); c.rotation.x = Math.PI / 2; c.castShadow = false; } Bs(g, 0.004, 0.018, 0.003, MAT.black, x, y + 0.008, zf + 0.036).castShadow = false; }
  // trois grilles de fonte sur brûleurs
  const zc = (zf + back) / 2 + 0.01, D = 0.46, bar = (x, z, w, d, y = 0.938, h = 0.012) => { Bs(g, w, h, d, MAT.castIron, x, y, z).castShadow = false; };
  for (const x of [-0.31, 0, 0.31]) {
    for (const s of [-1, 1]) { bar(x + s * 0.138, zc, 0.012, D); bar(x, zc + s * D / 2, 0.288, 0.012); for (const q of [-1, 1]) bar(x + s * 0.138, zc + q * D / 2, 0.014, 0.014, 0.92, 0.03); } bar(x, zc, 0.276, 0.01);
    for (const s of x ? [-1, 1] : [0]) { const z = zc + s * 0.115, r = x ? 0.034 : 0.056; C(g, r + 0.012, r + 0.016, 0.01, MAT.steel, x, 0.91, z, 20).castShadow = false; C(g, r, r, 0.01, MAT.castIron, x, 0.92, z, 20).castShadow = false; C(g, r * 0.45, r * 0.45, 0.006, MAT.brassDoor, x, 0.926, z, 14).castShadow = false; for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, l = 0.075; const b = Bs(g, l, 0.012, 0.009, MAT.castIron, x + Math.cos(a) * (r + l / 2), 0.938, z - Math.sin(a) * (r + l / 2), a); b.castShadow = false; } }
  }
}
// hotte en enduit lisse à gorge, bandeau de chêne
export function hoodSmooth(g, back = -0.3) {
  const yb = 1.66, R = [], n = 14; for (let i = 0; i <= n; i++) { const t = i / n, k = (1 - t) ** 1.9; R.push([yb + 1.14 * t, 0.36 + 0.35 * k, back + 0.36 + 0.26 * k]); }      // [y, demi-largeur, nu avant]
  const P = [], face = L => { for (let i = 0; i < L.length - 1; i++) { const [a, b] = L[i], [d, c] = L[i + 1]; for (const q of [a, b, c, a, c, d]) P.push(...q); } };
  const g1 = new THREE.BufferGeometry(); face(R.map(([y, w, z]) => [[-w, y, z], [w, y, z]])); face(R.map(([y, w, z]) => [[w, y, z], [w, y, back]])); face(R.map(([y, w, z]) => [[-w, y, back], [-w, y, z]])); g1.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  const uv = []; for (let i = 0; i < P.length; i += 3) uv.push(P[i] + P[i + 2], P[i + 1]); g1.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g1.computeVertexNormals();
  // lissage vertical : même normale pour les deux facettes qui se touchent
  const N = g1.attributes.normal, map = new Map(); for (let i = 0; i < N.count; i++) { const f = Math.abs(N.getX(i)) > 0.5 ? Math.sign(N.getX(i)) : 0, key = f + P.slice(i * 3, i * 3 + 3).map(v => v.toFixed(4)).join(); let a = map.get(key); if (!a) map.set(key, a = [0, 0, 0, []]); a[0] += N.getX(i); a[1] += N.getY(i); a[2] += N.getZ(i); a[3].push(i); }
  for (const [x, y, z, L] of map.values()) { const l = Math.hypot(x, y, z); for (const i of L) N.setXYZ(i, x / l, y / l, z / l); }
  g.add(mesh(g1, MAT.hoodPlaster)); const zf = back + 0.64;
  B(g, 1.48, 0.095, 0.045, MAT.oakClair, 0, yb - 0.02, zf); for (const s of [-1, 1]) B(g, 0.045, 0.095, zf - back - 0.02, MAT.oakClair, s * 0.7175, yb - 0.02, (zf + back) / 2 - 0.012); B(g, 1.52, 0.018, 0.075, MAT.oakClair, 0, yb + 0.036, zf + 0.002);
  Bs(g, 1.39, 0.012, zf - back - 0.03, MAT.steel, 0, yb - 0.03, (zf + back) / 2 - 0.01).castShadow = false; for (const s of [-1, 1]) Bs(g, 0.5, 0.004, 0.36, MAT.castIron, s * 0.29, yb - 0.038, (zf + back) / 2).castShadow = false;
}
// meuble haut vitré : caisson peint, deux portes à cadre fin et petit bois, tablette en chêne ; `fill(g, largeur, y, z, graine)` garnit les niveaux
export function glazed(g, x, w, back, fill, seed, y0 = 1.45, y1 = 2.2) {
  const b = new Shell3(), d = 0.33, zf = back + d, t = 0.02, a = x - w / 2, c = x + w / 2;
  box(b, a, y0, back, a + t, y1, zf - 0.021); box(b, c - t, y0, back, c, y1, zf - 0.021); box(b, a, y0, back, c, y0 + t, zf - 0.021); box(b, a, y1 - t, back, c, y1, zf - 0.021); b.quad([a, y0, back + 0.006], [c, y0, back + 0.006], [c, y1, back + 0.006], [a, y1, back + 0.006], [0, 0, 1], [0.86, 0.86, 0.72, 0.72]);
  box(b, a - 0.012, y1, back, c + 0.012, y1 + 0.022, zf + 0.012);      // corniche
  for (const [p, q, s] of [[a, x, 1], [x, c, -1]]) {
    const l = p + GAP / 2, r = q - GAP / 2, f = 0.036; for (const [u0, v0, u1, v1] of [[l, y0, l + f, y1], [r - f, y0, r, y1], [l + f, y0, r - f, y0 + f], [l + f, y1 - f, r - f, y1], [l + f, (y0 + y1) / 2 - 0.007, r - f, (y0 + y1) / 2 + 0.007]]) box(b, u0, v0, zf - 0.02, u1, v1, zf);
    const gl = mesh(new THREE.PlaneGeometry(r - l - 2 * f, y1 - y0 - 2 * f), MAT.glass, false); gl.position.set((l + r) / 2, (y0 + y1) / 2, zf - 0.011); g.add(gl); pull(g, s > 0 ? r - 0.018 : l + 0.018, y0 + 0.12, zf, 0.1, true);
  }
  g.add(b.mesh(MAT.cabinet, true)); const ym = (y0 + y1) / 2; Bs(g, w - 2 * t, 0.018, d - 0.05, MAT.oakClair, x, ym - 0.002, back + d / 2 - 0.015).castShadow = false;
  const u = new THREE.Group(); u.position.x = x; g.add(u); fill(u, w - 0.1, y0 + t, back + 0.15, seed); fill(u, w - 0.1, ym + 0.008, back + 0.15, seed + 5);
}
// deux étagères de chêne sur équerres laiton, réglette lumineuse dessous
export function shelves(g, x, w, back, fill, seed) {
  for (const y of [1.47, 1.86]) { B(g, w, 0.035, 0.25, MAT.oakClair, x, y, back + 0.127); for (const s of [-1, 1]) { Bs(g, 0.014, 0.012, 0.2, MAT.brassDoor, x + s * (w / 2 - 0.12), y - 0.0235, back + 0.1).castShadow = false; Bs(g, 0.014, 0.11, 0.008, MAT.brassDoor, x + s * (w / 2 - 0.12), y - 0.07, back + 0.005).castShadow = false; } const u = new THREE.Group(); u.position.x = x; g.add(u); fill(u, w, y + 0.0175, back + 0.13, seed + y * 100 | 0); }
}
export function led(g, x, w, y, back) {
  Bs(g, w - 0.06, 0.007, 0.012, MAT.bulb, x, y - 0.0035, back + 0.045).castShadow = false;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.5), MAT.shelfGlow); m.position.set(x, y - 0.27, back + 0.0125); m.renderOrder = 1; g.add(m);
}
// îlot en chêne clair : tiroirs et portes côté cuisson, panneaux sur les trois autres faces, débord de 30 cm pour les tabourets, prises laiton
export function island(g) {
  const W = 2.6, z0 = -0.3, z1 = 0.45, x0 = -W / 2;
  run(g, x0, [[0.65, 't'], [0.65, 'p', 1], [0.65, 'p', -1], [0.65, 't']], { back: z0 + 0.02, zf: z1, mat: MAT.oakIsland, real: true, top: false });
  const b = new Shell3(true); for (let i = 0; i < 4; i++) front(b, x0 + i * 0.65, PL, x0 + (i + 1) * 0.65, TOP, z0, -1); g.add(b.mesh(MAT.oakIsland, true));
  const k = new Shell3(); k.quad([x0, 0, z0 + 0.06], [-x0, 0, z0 + 0.06], [-x0, PL, z0 + 0.06], [x0, PL, z0 + 0.06], [0, 0, -1], [0.5, 0.5, 0.22, 0.22]); g.add(k.mesh(MAT.plinthOak));
  for (const s of [-1, 1]) {      // joues à cadre, prise affleurante en laiton
    const e = new Shell3(true); front(e, z0, PL, z1, TOP, 0); const m = e.mesh(MAT.oakIsland, true); m.rotation.y = s * Math.PI / 2; m.position.set(s * (W / 2 + 0.02), 0, s > 0 ? 0.15 : 0); if (s > 0) m.position.z = (z0 + z1); g.add(m);
    const p = B(g, 0.004, 0.08, 0.15, MAT.brassDoor, s * (W / 2 + 0.022), 0.795, 0.08); p.castShadow = false; for (const q of [-1, 1]) { const c = C(g, 0.02, 0.02, 0.003, MAT.black, s * (W / 2 + 0.0245), 0.795, 0.08 + q * 0.036, 18); c.rotation.z = Math.PI / 2; c.castShadow = false; }
  }
  slab(g, -W / 2 - 0.05, W / 2 + 0.05, z0 - 0.32, z1 + 0.03, H + 0.01, null, 0.05);
  for (const x of [-0.95, 0, 0.95]) { Bs(g, 0.04, 0.012, 0.26, MAT.iron, x, TOP - 0.006, z0 - 0.13).castShadow = false; Bs(g, 0.04, 0.16, 0.012, MAT.iron, x, TOP - 0.08, z0 - 0.007).castShadow = false; }      // consoles du débord
}
// tabouret en chêne : assise tournée creusée, quatre pieds fuselés et évasés, repose-pieds
export function stool(g) {
  const h = 0.655, seat = lathe(g, [[0, h - 0.012], [0.09, h - 0.010], [0.15, h - 0.001], [0.172, h], [0.182, h - 0.008], [0.182, h - 0.022], [0.17, h - 0.034], [0.06, h - 0.04], [0, h - 0.04]], MAT.oakClair, 32); const uv = seat.geometry.attributes.uv, sp = seat.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, sp.getX(i), sp.getZ(i) + sp.getY(i));
  const top = 0.105, bot = 0.19, at = y => bot + (top - bot) * y / (h - 0.03), leg = Math.hypot(h - 0.03, (bot - top) * Math.SQRT2);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { const m = C(g, 0.0175, 0.0125, leg, MAT.oakClair, a * (top + bot) / 2, (h - 0.03) / 2, b * (top + bot) / 2, 12); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-a * (bot - top), h - 0.03, -b * (bot - top)).normalize()); }
  for (const [y, ax] of [[0.2, 0], [0.26, 1]]) for (const s of [-1, 1]) { const w = at(y), m = C(g, 0.0095, 0.0095, 2 * w, MAT.oakClair, ax ? s * w : 0, y, ax ? 0 : s * w, 8); if (ax) m.rotation.x = Math.PI / 2; else m.rotation.z = Math.PI / 2; }
}
export function kitchenMats(ramp) {
  const S2 = o => new THREE.MeshStandardMaterial(o), oak = pbr('veneer', { roughness: 0.6 });
  MAT.cabinet = S2({ map: ramp, color: 0xaeb8a2, roughness: 0.62, envMapIntensity: 0.5 });      // peinture mate, ombre propre dans u
  MAT.oakIsland = S2({ ...oak, envMapIntensity: 0.5 }); MAT.oakIsland.color.copy(MAT.oakClair.color); MAT.plinthOak = S2({ map: ramp, color: 0xb79c78, roughness: 0.7 });
  MAT.enamel = S2({ color: 0xf3eee2, roughness: 0.28, envMapIntensity: 0.8 }); MAT.castIron = S2({ color: 0x1d1d1e, roughness: 0.62, metalness: 0.5 }); MAT.ovenGlass = S2({ color: 0x0c0d0e, roughness: 0.08, metalness: 0, envMapIntensity: 1.2 });
  MAT.hoodPlaster = S2({ color: 0xf1ebdf, roughness: 0.85, envMapIntensity: 0.4 });
}

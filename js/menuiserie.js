// Menuiseries intérieures (passe 6) : portes moulurées, dormants, chambranles, plinthes, corniches, soubassements, tableaux
// des fenêtres et faïence. Les moulures sont des profils balayés le long d'un contour et coupés d'onglet aux angles.
import * as THREE from 'three';
import { MAT } from './tex.js';
import { B, Bf, Bs, C, S, R, mesh, compact, archPath } from './geo.js';

// ---------- petit constructeur de surfaces ----------
export class Shell3 {
  // peinture : u = ombre propre du point (creux des moulures), lue dans la rampe MAT.trim.map ; sinon (real) UV en mètres
  constructor(real = false) { this.p = []; this.n = []; this.t = []; this.real = real; }
  tri(a, b, c, N, S) { [a, b, c].forEach((v, q) => { this.p.push(...v); this.n.push(...N); const [x, y, z] = v, [i, j, k] = N.map(Math.abs); this.t.push(...(!this.real ? [S[q], 0.5] : j > i && j > k ? [x, z] : i > k ? [z, y] : [x, y])); }); }
  // quadrilatère a-b-c-d ; face tournée du côté de `h` (direction approchée de la normale)
  quad(a, b, c, d, h, S = [1, 1, 1, 1]) {
    const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - b[0], d[1] - b[1], d[2] - b[2]];
    let N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const L = Math.hypot(...N); if (L < 1e-9) return; N = N.map(q => q / L);
    const neg = N[0] * h[0] + N[1] * h[1] + N[2] * h[2] < 0; if (neg) N = N.map(q => -q);
    // faces tournées vers le bas et un des deux côtés légèrement assombries : le relief se lit même en lumière diffuse
    const m = 1 - 0.17 * Math.max(0, -N[1]) - 0.08 * Math.max(0, N[0]); S = S.map(q => Math.max(0.02, q * m));
    if (neg) { this.tri(a, c, b, N, [S[0], S[2], S[1]]); this.tri(a, d, c, N, [S[0], S[3], S[2]]); } else { this.tri(a, b, c, N, [S[0], S[1], S[2]]); this.tri(a, c, d, N, [S[0], S[2], S[3]]); }
  }
  // profil [[a, d]…] balayé le long de n points : at(i, a, d) donne le point de l'angle i pour le point (a, d) du profil ;
  // out(i, da, dd) donne la direction vers laquelle regarde la face (normale du profil portée au segment i)
  sweep(n, prof, at, out, closed = false) {
    for (let i = 0; i < (closed ? n : n - 1); i++) for (let j = 0; j < prof.length - 1; j++) {
      const [a0, d0] = prof[j], [a1, d1] = prof[j + 1], k = (i + 1) % n;
      const s0 = prof[j][2] ?? 1, s1 = prof[j + 1][2] ?? 1;
      this.quad(at(i, a0, d0), at(k, a0, d0), at(k, a1, d1), at(i, a1, d1), out(i, d0 - d1, a1 - a0), [s0, s0, s1, s1]);
    }
  }
  mesh(mat, cast = false) { const g = new THREE.BufferGeometry(); for (const [k, v, s] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.t, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, s)); return mesh(g, mat, cast); }
}

// ---------- profils [a : le long de la paroi, vers l'extérieur ; d : saillie ; ombre propre] ----------
const ARCHI = [[0, 0, 0.8], [0, 0.01, 0.95], [0.003, 0.013, 1], [0.01, 0.013, 1], [0.013, 0.0095, 0.78], [0.05, 0.0125, 1], [0.054, 0.0155, 0.88], [0.06, 0.0185, 1], [0.071, 0.0185, 1], [0.077, 0.016, 1], [0.08, 0.012, 0.9], [0.08, 0, 0.6]];
const ARCHI_BRUT = [[0, 0], [0, 0.015], [0.003, 0.018], [0.077, 0.018], [0.080, 0.015], [0.080, 0]];
// cadre mouluré d'un panneau : grand cadre en saillie, gorge en retrait de 11 mm, plate-bande qui remonte vers le panneau
const PANEL = [[-0.004, 0, 0.75], [-0.004, 0.004, 0.95], [0.002, 0.0065, 1], [0.01, 0.0055, 0.94], [0.018, -0.001, 0.82], [0.026, -0.0085, 0.62], [0.032, -0.011, 0.52], [0.046, -0.011, 0.66], [0.078, -0.0045, 0.97], [0.08, -0.0035, 1]];
const PLINTH = [[0, 0.016, 0.78], [0.082, 0.016, 1], [0.09, 0.012, 1], [0.097, 0.007, 0.93], [0.1, 0, 0.82]];           // (hauteur, saillie)
const DADO = [[0.81, 0, 0.55], [0.812, 0.008, 0.66], [0.822, 0.011, 0.82], [0.832, 0.019, 1], [0.846, 0.022, 1], [0.854, 0.018, 1], [0.86, 0.01, 0.95], [0.86, 0, 0.75]];
const FRAME = [[0, 0, 0.6], [0, 0.005, 0.88], [0.005, 0.009, 1], [0.012, 0.009, 1], [0.019, 0.005, 0.82], [0.024, 0, 0.6]];
const CROWN = [[0.085, 0, 0.75], [0.083, 0.008, 0.86], [0.074, 0.011, 0.88], [0.058, 0.018, 0.92], [0.036, 0.036, 0.95], [0.02, 0.056, 0.92], [0.012, 0.07, 0.86], [0, 0.074, 0.75]];      // (descente sous le plafond, saillie)

// chambranle en U autour d'une baie rectangulaire (origine au sol, au centre), posé sur le plan z, tourné vers f = ±1
function architrave(b, half, top, z, f, prof, wide = 0) {
  const P = [[-1, 0], [-1, 1], [1, 1], [1, 0]], pr = prof.map(([a, d, o], i) => [i > 3 && prof === ARCHI || i > 2 && prof !== ARCHI ? a + wide : a, d, o]);
  const dir = [[-1, 0], [0, 1], [1, 0]];
  b.sweep(4, pr, (i, a, d) => [P[i][0] * (half + a), P[i][1] ? top + a : 0, z + f * d], (i, da, dd) => [dir[i][0] * da, dir[i][1] * da, f * dd]);
}
function rectSweep(b, x0, y0, x1, y1, z, f, prof) {       // cadre fermé, profil rentrant (a compté vers l'intérieur)
  const P = [[x0, y0, 1, 1], [x1, y0, -1, 1], [x1, y1, -1, -1], [x0, y1, 1, -1]], dir = [[0, 1], [-1, 0], [0, -1], [1, 0]];
  b.sweep(4, prof, (i, a, d) => [P[i][0] + P[i][2] * a, P[i][1] + P[i][3] * a, z + f * d], (i, da, dd) => [dir[i][0] * da, dir[i][1] * da, f * dd], true);
}

// ---------- vantaux ----------
const T_LEAF = 0.04;
// vantail peint : montants et traverses de 4 cm, deux panneaux en retrait sur chaque face
function paneledLeaf(w, h, mat) {
  const b = new Shell3(), hz = T_LEAF / 2, st = 0.105, X = w / 2, rows = [[0.19, 0.80], [0.93, h - 0.115]];
  for (const f of [-1, 1]) {
    const z = f * hz, n = [0, 0, f], q = (x0, y0, x1, y1, zz = z) => b.quad([x0, y0, zz], [x1, y0, zz], [x1, y1, zz], [x0, y1, zz], n);
    q(-X, 0, -X + st, h); q(X - st, 0, X, h); let y = 0;
    for (const [a, c] of [...rows, [h, h]]) { q(-X + st, y, X - st, a); y = c; }
    for (const [a, c] of rows) { rectSweep(b, -X + st, a, X - st, c, z, f, PANEL); q(-X + st + 0.08, a + 0.08, X - st - 0.08, c - 0.08, z - f * 0.0035); }
  }
  for (const s of [-1, 1]) b.quad([s * X, 0, -hz], [s * X, 0, hz], [s * X, h, hz], [s * X, h, -hz], [s, 0, 0]);
  for (const [y, s] of [[0, -1], [h, 1]]) b.quad([-X, y, -hz], [X, y, -hz], [X, y, hz], [-X, y, hz], [0, s, 0]);
  return b.mesh(mat, true);
}
// planches massives à joints creux, arêtes abattues
export function planks(g, x0, x1, y0, h, t, mat, n) { Bs(g, x1 - x0 - 0.008, h - 0.008, t * 0.6, mat, (x0 + x1) / 2, y0 + h / 2, 0); const w = (x1 - x0) / n; for (let i = 0; i < n; i++) Bf(g, w - 0.003, h, t, mat, x0 + (i + 0.5) * w, y0, 0); }
// béquille en laiton sur plaque, avec entrée de clé ; s : côté du vantail, tw : sens de la poignée (vers les gonds)
function lever(g, x, y, z, f, tw) {
  R(g, 0.04, 0.2, 0.006, 0.004, MAT.brassDoor, x, y - 0.045, z + f * 0.003, 2);
  const c = C(g, 0.0085, 0.0095, 0.046, MAT.brassDoor, x, y, z + f * 0.028, 12); c.rotation.x = Math.PI / 2;
  const cv = new THREE.CatmullRomCurve3([[0, 0, 0.044], [tw * 0.012, 0.001, 0.052], [tw * 0.05, 0.002, 0.054], [tw * 0.092, 0, 0.053], [tw * 0.112, -0.004, 0.047]].map(([a, b, d]) => new THREE.Vector3(x + a, y + b, z + f * d)));
  g.add(mesh(new THREE.TubeGeometry(cv, 12, 0.0078, 8), MAT.brassDoor)); S(g, 0.0082, MAT.brassDoor, x + tw * 0.112, y - 0.004, z + f * 0.047, 1, 1, 1, 8);
  const k = mesh(new THREE.TorusGeometry(0.0055, 0.0016, 6, 12), MAT.brassDoor, false); k.position.set(x, y - 0.1, z + f * 0.0062); g.add(k);
}

// ---------- porte intérieure complète ----------
// op : baie ; d : { side: ±1 côté (repère plan) vers lequel s'ouvre la porte, hand: ±1 bord des gonds, ang: degrés } ;
// faces : distance du milieu du mur à ses deux parements [côté -, côté +] en repère local z ; sl : côté d'ouverture en repère local
// rend { leaf, pivot: [x, z], ang } ; tout le reste (dormant, chambranles, paumelles, seuil) est posé dans g
export const FRAME_E = 0.03, CASING = 0.08, CASING_IN = 0.008;
export function interiorDoor(g, op, { sl, hand, deg, faces, sill, style }) {
  const paint = style === 'brut' ? MAT.oakFurn : style === 'sauge' ? MAT.trimSage : MAT.trim;
  const zN = -faces[0], zP = faces[1], zF = sl > 0 ? zP : zN, zB = sl > 0 ? zN : zP, W = op.w, H = op.h, clear = W / 2 - FRAME_E, top = H - FRAME_E, gap = 0.003;
  const b = new Shell3(style === 'brut'), back = zF - sl * (T_LEAF + gap);
  // dormant : couvre toute l'épaisseur du mur ; feuillure de 12 mm derrière le vantail
  const lin = (c, t, z0, z1, e) => { for (const s of [-1, 1]) b.quad([s * c, 0, z0], [s * c, 0, z1], [s * c, t, z1], [s * c, t, z0], [-s, 0, 0], [e, 1, 1, e]); b.quad([-c, t, z0], [c, t, z0], [c, t, z1], [-c, t, z1], [0, -1, 0], [e, e, 1, 1]); };
  lin(clear, top, back, zF, 0.7); lin(clear - 0.012, top - 0.012, zB, back, 1);
  const n = [0, 0, sl];     // face de la feuillure, tournée vers le vantail
  for (const s of [-1, 1]) b.quad([s * clear, 0, back], [s * (clear - 0.012), 0, back], [s * (clear - 0.012), top - 0.012, back], [s * clear, top, back], n);
  b.quad([-clear, top, back], [clear, top, back], [clear - 0.012, top - 0.012, back], [-clear + 0.012, top - 0.012, back], n);
  // chants du dormant au nu des deux parements (cachés en grande partie par les chambranles)
  for (const [z, f, c, t] of [[zF, sl, clear, top], [zB, -sl, clear - 0.012, top - 0.012]]) {
    for (const s of [-1, 1]) b.quad([s * c, 0, z], [s * (W / 2 + 0.01), 0, z], [s * (W / 2 + 0.01), t, z], [s * c, t, z], [0, 0, f]);
    b.quad([-W / 2 - 0.01, t, z], [W / 2 + 0.01, t, z], [W / 2 + 0.01, H + 0.01, z], [-W / 2 - 0.01, H + 0.01, z], [0, 0, f]);
    architrave(b, c + CASING_IN, t + CASING_IN, z, f, style === 'brut' ? ARCHI_BRUT : ARCHI, clear - c);
  }
  g.add(b.mesh(paint, true));
  if (sill) { const m = Bf(g, clear * 2 - 0.002, 0.012, zP - zN, MAT.oakClair, 0, 0, (zP + zN) / 2); m.castShadow = false; }
  // vantail : jeu de 3 mm sur trois côtés, 14 mm au sol
  const w = clear * 2 - 2 * gap, h = top - gap - 0.014, leaf = new THREE.Group(), hx = -hand * (w / 2 - 0.052);
  const body = new THREE.Group(); body.position.set(0, 0.014, zF - sl * T_LEAF / 2); leaf.add(body);
  if (style === 'brut') { planks(body, -w / 2, w / 2, 0, h, T_LEAF, MAT.oakFurn, 6); for (const f of [-1, 1]) for (const y of [0.24, h - 0.3]) B(body, w - 0.06, 0.09, 0.014, MAT.oakFurn, 0, y, f * (T_LEAF / 2 + 0.006)); }
  else body.add(paneledLeaf(w, h, paint));
  for (const f of [-1, 1]) lever(body, hx, 1.0, f * T_LEAF / 2, f, hand);
  Bs(body, 0.002, 0.16, 0.02, MAT.brassDoor, -hand * (w / 2 + 0.0006), 0.97, 0);        // têtière de la serrure
  // trois paumelles : nœud visible au nu du chambranle
  const px = hand * (clear - gap / 2), pz = zF + sl * 0.012;
  for (const y of [0.25, 1.02, top - 0.25]) { C(g, 0.0068, 0.0068, 0.09, MAT.brassDoor, px, y, pz, 10); for (const e of [-1, 1]) S(g, 0.0068, MAT.brassDoor, px, y + e * 0.047, pz, 1, 0.8, 1, 8); Bs(g, 0.004, 0.09, 0.012, MAT.brassDoor, px, y, zF + sl * 0.005); }
  compact(leaf);
  return { leaf, pivot: [px, pz], ang: sl * hand * deg * Math.PI / 180 };
}
// largeur prise par le chambranle sur le mur, mesurée depuis le bord de la baie : arrêt des plinthes
export const CASING_OUT = CASING + CASING_IN - FRAME_E;

// ---------- porte d'entrée et portes de garage : planches de chêne massif, clous forgés, pentures ----------
// x0 < x1 : largeur du vantail ; hx : bord des gonds ; f : côté extérieur (±1 en z local)
export function oakLeaf(x0, x1, h, t, hx, f, { n = 6, knocker = false, ys } = {}) {
  const g = new THREE.Group(), w = x1 - x0, dir = hx <= x0 + 0.01 ? 1 : -1, z = f * t / 2;
  planks(g, x0, x1, 0, h, t, MAT.oakPlank, n);
  // barres et écharpe côté intérieur
  const Y = ys || [0.32, h * 0.52, h - 0.28];
  for (const y of Y) B(g, w - 0.08, 0.12, 0.03, MAT.oakPlank, (x0 + x1) / 2, y, -f * (t / 2 + 0.014));
  // pentures : barre effilée terminée en fer de lance, nœud sur le gond
  const strap = new THREE.Shape(), L = w * 0.78; strap.moveTo(0, -0.028); strap.lineTo(L * 0.8, -0.016); strap.quadraticCurveTo(L * 0.86, -0.04, L * 0.9, -0.022); strap.lineTo(L, 0); strap.lineTo(L * 0.9, 0.022); strap.quadraticCurveTo(L * 0.86, 0.04, L * 0.8, 0.016); strap.lineTo(0, 0.028); strap.closePath();
  const nails = [];
  for (const y of [Y[0], Y[Y.length - 1]]) {
    const m = mesh(new THREE.ExtrudeGeometry(strap, { depth: 0.005, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.0015, bevelSegments: 1 }), MAT.iron); m.position.set(hx + dir * 0.012, y, f > 0 ? z : z - 0.0065); if (dir < 0) { m.rotation.z = Math.PI; } g.add(m);
    C(g, 0.013, 0.013, 0.085, MAT.iron, hx + dir * 0.004, y, z + f * 0.006, 10);
    for (let i = 0; i < 5; i++) nails.push([hx + dir * (0.07 + i * L * 0.17), y, 0.0075]);
  }
  // clous forgés : une rangée par barre, deux par planche
  for (const y of Y.slice(1, -1)) for (let i = 0; i < n; i++) for (const s of [-0.022, 0.022]) nails.push([x0 + (i + 0.5) * w / n + s * 1.4, y + s, 0]);
  for (let i = 0; i < n; i++) for (const y of [0.12, h - 0.1]) nails.push([x0 + (i + 0.5) * w / n, y, 0]);
  for (const [x, y, d] of nails) { const s = mesh(new THREE.SphereGeometry(0.0125, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2), MAT.iron, false); s.scale.y = 0.55; s.rotation.x = f * Math.PI / 2; s.position.set(x, y, z + f * d); g.add(s); }
  if (knocker) {       // heurtoir : platine, anneau et butée
    const x = (x0 + x1) / 2, y = 1.42; C(g, 0.042, 0.046, 0.012, MAT.iron, x, y, z + f * 0.006, 18).rotation.x = Math.PI / 2; S(g, 0.02, MAT.iron, x, y, z + f * 0.02, 1, 1, 1, 12);
    const r = mesh(new THREE.TorusGeometry(0.055, 0.0085, 8, 26), MAT.iron); r.position.set(x, y - 0.055, z + f * 0.026); r.rotation.x = f * 0.12; g.add(r); C(g, 0.016, 0.016, 0.014, MAT.iron, x, y - 0.112, z + f * 0.008, 12).rotation.x = Math.PI / 2;
  }
  return g;
}
export function ironHandle(g, x, y, z, f) {      // poignée de tirage forgée sur platine
  R(g, 0.05, 0.26, 0.006, 0.003, MAT.iron, x, y, z + f * 0.003, 1); const cv = new THREE.CatmullRomCurve3([[0, 0.085, 0.004], [0, 0.07, 0.04], [0, 0, 0.052], [0, -0.07, 0.04], [0, -0.085, 0.004]].map(([a, b, d]) => new THREE.Vector3(x + a, y + b, z + f * d)));
  g.add(mesh(new THREE.TubeGeometry(cv, 14, 0.009, 8), MAT.iron)); const k = mesh(new THREE.TorusGeometry(0.008, 0.002, 6, 12), MAT.iron, false); k.position.set(x, y - 0.11, z + f * 0.0065); g.add(k);
}

// ---------- moulures droites sur un mur ----------
// repère du mur : a le long du mur, n = distance au parement (0,1 m du milieu du mur), z = hauteur
export function wallFrame(ax, c, side, base) {
  const at = ax === 'x' ? (a, n, z) => [a, base + z, -(c + side * (0.1 + n))] : (a, n, z) => [c + side * (0.1 + n), base + z, -a];
  return { at, dir: (n, z) => ax === 'x' ? [0, z, -side * n] : [side * n, z, 0], along: s => ax === 'x' ? [s, 0, 0] : [0, 0, -s] };
}
// profil (hauteur, saillie) entre a0 et a1 ; m0, m1 : onglet rentrant (angle de la pièce) ou coupe droite fermée
export function run(b, F, a0, a1, prof, m0, m1, flip = 1) {
  const pt = (e, z, n) => F.at(e ? (m1 ? a1 - n : a1) : (m0 ? a0 + n : a0), n, z);
  b.sweep(2, prof, pt, (i, dz, dn) => F.dir(Math.abs(dn) < 1e-9 && Math.abs(dz) < 1e-9 ? 1 : dn * flip, dz * flip));
  for (const [e, m] of [[0, m0], [1, m1]]) if (!m) for (let j = 1; j < prof.length - 1; j++) { const [p, q, r] = [prof[0], prof[j], prof[j + 1]].map(([z, n]) => pt(e, z, n)); b.quad(p, q, r, r, F.along(e ? 1 : -1)); }
}
export function plinth(b, F, a0, a1, m0, m1) { run(b, F, a0, a1, PLINTH, m0, m1); }
export function crown(b, F, a0, a1, H) { run(b, F, a0, a1, CROWN.map(([d, n, o]) => [H - d, n, o]), true, true, 1); }
// soubassement : cimaise à 86 cm et cadres moulurés réguliers
export function wainscot(b, F, a0, a1, m0, m1) {
  run(b, F, a0, a1, DADO, m0, m1);
  const L = a1 - a0; if (L < 0.34) return; const n = Math.max(1, Math.round(L / 0.8)), g = 0.1, w = (L - g * (n + 1)) / n;
  for (let i = 0; i < n; i++) {
    const x0 = a0 + g + i * (w + g), P = [[x0, 0.2, 1, 1], [x0 + w, 0.2, -1, 1], [x0 + w, 0.73, -1, -1], [x0, 0.73, 1, -1]], D = [[0, 1], [-1, 0], [0, -1], [1, 0]];
    b.sweep(4, FRAME, (k, a, d) => F.at(P[k][0] + P[k][2] * a, d, P[k][1] + P[k][3] * a), (k, da, dd) => { const u = F.along(D[k][0] * da), v = F.dir(dd, D[k][1] * da); return u.map((q, j) => q + v[j]); }, true);
  }
}
// carrelage mural : panneau de 6 mm entre z0 et z1, coupé autour des baies (cuts : [a0, a1, z0, z1]), listel en tête
export function tileBand(b, F, a0, a1, z1, cuts) {
  const A = [...new Set([a0, a1, ...cuts.flatMap(c => [c[0], c[1]])])].filter(a => a >= a0 && a <= a1).sort((p, q) => p - q), e = 0.006, n = F.dir(1, 0), q = (x0, x1, y0, y1) => { if (x1 - x0 > 1e-3 && y1 - y0 > 1e-3) b.quad(F.at(x0, e, y0), F.at(x1, e, y0), F.at(x1, e, y1), F.at(x0, e, y1), n); };
  for (let i = 0; i < A.length - 1; i++) { const m = (A[i] + A[i + 1]) / 2, c = cuts.filter(c => c[0] < m && c[1] > m).sort((p, r) => p[2] - r[2]); let y = 0; for (const k of c) { q(A[i], A[i + 1], y, Math.min(z1, Math.max(y, k[2]))); y = Math.max(y, k[3]); } q(A[i], A[i + 1], y, z1); }
}
export const LISTEL = (z, e = 0.006) => [[z, e], [z, e + 0.006], [z + 0.006, e + 0.010], [z + 0.018, e + 0.010], [z + 0.024, e + 0.004], [z + 0.024, 0]];
// tableau de fenêtre : ébrasement lisse, du parement intérieur jusqu'au châssis (z local de zi à zo), et tablette arrondie
export function reveal(g, op, zi, zo, sill) {
  const t = 0.012, f = Math.sign(zi - zo), pts = (w, h, r) => archPath(new THREE.Path(), -w / 2, w / 2, 0, h, r).getPoints(20);
  const full = op.rise >= op.w / 2 - 1e-6, clean = L => { const o = []; for (const p of L) if (!o.length || o[o.length - 1].distanceTo(p) > 1e-5) o.push(p); return o; };
  let O = clean(pts(op.w + 0.002, op.h + 0.001, op.rise ? (full ? op.w / 2 + 0.001 : op.rise) : 0)), I = clean(pts(op.w - 2 * t, op.h - t, op.rise ? (full ? op.w / 2 - t : op.rise) : 0));
  const b = new Shell3(), n = Math.min(O.length, I.length);
  for (let i = 1; i < n - 1; i++) {      // le premier segment est le bas de la baie : tablette ou sol
    const a = I[i], c = I[i + 1], mx = (a.x + c.x) / 2, my = (a.y + c.y) / 2, h = [-mx, op.h * 0.45 - my, 0], v = Math.abs(a.x - c.x) < 1e-6 ? [-Math.sign(a.x), 0, 0] : h;
    b.quad([a.x, a.y, zi], [c.x, c.y, zi], [c.x, c.y, zo], [a.x, a.y, zo], v); b.quad([a.x, a.y, zi], [c.x, c.y, zi], [O[i + 1].x, O[i + 1].y, zi], [O[i].x, O[i].y, zi], [0, 0, f]);
  }
  g.add(b.mesh(MAT.trimWall));
  if (sill) { const d = Math.abs(zi - zo) + 0.03; for (const m of [Bf(g, op.w + 0.09, 0.026, 0.045, MAT.trim, 0, -0.008, zi + f * 0.0105), Bf(g, op.w - 0.004, 0.026, d - 0.03, MAT.trim, 0, -0.008, (zi + zo) / 2)]) { m.castShadow = false; m.geometry = m.geometry.clone(); const uv = m.geometry.attributes.uv, N = m.geometry.attributes.normal; for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - 0.3 * Math.max(0, -N.getY(i)), 0.5); } }
}
export { Shell3 };

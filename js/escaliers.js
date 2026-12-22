// Escaliers et garde-corps (passe 6). Dimensions données par STAIRS / stairZ (house.js) : les collisions n'en dépendent pas d'ici.
// Repère local = repère Three : x est, y haut, z = −nord.
import * as THREE from 'three';
import { MAT } from './tex.js';
import { Bs, C, S, mesh } from './geo.js';

// ---------- surfaces ----------
// profil fermé [[n, z]…] (n = nord en mètres, z = hauteur) tiré de x0 à x1 ; angles doux (< 50°) lissés ; bouts fermés
// dish(n, z, t) : creux facultatif (usure), t = 0..1 le long de x ; UV en mètres, fil du bois le long de x
function extrude(p, prof, x0, x1, mat, { seg = 1, dish = null, caps = true, along = true } = {}) {
  const P = [], N = [], T = [], L = prof.length, nrm = [];
  let area = 0; prof.forEach(([a, b], i) => { const [c, d] = prof[(i + 1) % L]; area += a * d - c * b; }); const sg = area > 0 ? 1 : -1;
  for (let i = 0; i < L; i++) { const [a, b] = prof[i], [c, d] = prof[(i + 1) % L], l = Math.hypot(c - a, d - b) || 1; nrm.push([sg * (d - b) / l, -sg * (c - a) / l]); }
  const soft = (i, j) => { const u = nrm[i], v = nrm[j]; if (u[0] * v[0] + u[1] * v[1] < 0.64) return u; const s = [u[0] + v[0], u[1] + v[1]], l = Math.hypot(...s); return [s[0] / l, s[1] / l]; };
  const put = (x, [n, z], [nn, nz], u) => { const t = (x - x0) / (x1 - x0), zz = dish ? z - dish(n, z, t) : z; P.push(x, zz, -n); N.push(0, nz, -nn); T.push(...(along ? [u, x] : [x, u])); };
  let per = 0;
  for (let i = 0; i < L; i++) {
    const j = (i + 1) % L, a = prof[i], b = prof[j], na = soft(i, (i + L - 1) % L), nb = soft(i, j), u0 = per, u1 = per += Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let s = 0; s < seg; s++) {
      const xa = x0 + (x1 - x0) * s / seg, xb = x0 + (x1 - x0) * (s + 1) / seg, q = [[xa, a, na, u0], [xb, a, na, u0], [xb, b, nb, u1], [xa, b, nb, u1]];
      // sens de parcours : la normale géométrique doit suivre celle du profil
      for (const k of sg > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) put(...q[k]);
    }
  }
  if (caps) {
    const tri = THREE.ShapeUtils.triangulateShape(prof.map(q => new THREE.Vector2(...q)), []);
    for (const [x, f] of [[x0, -1], [x1, 1]]) for (const t of tri) {
      const [a, b, c] = t.map(i => prof[i]), ccw = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]) > 0;      // dans (n, z), z Three = −n
      for (const q of ccw === (f > 0) ? [a, b, c] : [a, c, b]) { const t1 = f > 0 ? 1 : 0; P.push(x, dish ? q[1] - dish(q[0], q[1], t1) : q[1], -q[0]); N.push(f, 0, 0); T.push(q[1], q[0]); }
    }
  }
  const g = new THREE.BufferGeometry(); for (const [k, v, s] of [['position', P, 3], ['normal', N, 3], ['uv', T, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, s));
  const m = mesh(g, mat); p.add(m); return m;
}
// main courante : section ovale 46 × 38 mm balayée le long de points [x, n, z] (tours adoucis au rayon r)
function handrail(p, pts, mat, { r = 0.06, rx = 0.023, rz = 0.019, seg = 10 } = {}) {
  const V = pts.map(([x, n, z]) => new THREE.Vector3(x, z, -n)), Q = [V[0]];
  for (let i = 1; i < V.length - 1; i++) {      // congé : arc de Bézier entre deux segments
    const a = V[i - 1], b = V[i], c = V[i + 1], k = Math.min(r, a.distanceTo(b) * 0.49, b.distanceTo(c) * 0.49), p0 = b.clone().lerp(a, k / a.distanceTo(b)), p1 = b.clone().lerp(c, k / b.distanceTo(c));
    for (let t = 0; t <= 6; t++) { const s = t / 6; Q.push(p0.clone().multiplyScalar((1 - s) ** 2).addScaledVector(b, 2 * s * (1 - s)).addScaledVector(p1, s * s)); }
  }
  Q.push(V[V.length - 1]);
  const path = Q.filter((q, i) => !i || q.distanceTo(Q[i - 1]) > 1e-4), P = [], N = [], T = [], ring = []; let len = 0, side = null; const up = new THREE.Vector3(0, 1, 0);
  path.forEach((q, i) => {
    const t = path[Math.min(i + 1, path.length - 1)].clone().sub(path[Math.max(i - 1, 0)]).normalize(), s = new THREE.Vector3().crossVectors(t, up); if (s.lengthSq() < 1e-4) s.copy(side); s.normalize(); if (side && s.dot(side) < -0.2) s.negate(); side = s;
    const w = new THREE.Vector3().crossVectors(s, t).normalize(); if (i) len += q.distanceTo(path[i - 1]);
    ring.push(Array.from({ length: seg + 1 }, (_, k) => { const a = k / seg * 2 * Math.PI, c = Math.cos(a), d = Math.sin(a); return [q.clone().addScaledVector(s, c * rx).addScaledVector(w, d * rz), s.clone().multiplyScalar(c / rx).addScaledVector(w, d / rz).normalize(), k / seg * 0.13, len]; }));
  });
  const v = ([a, b, u, l]) => { P.push(a.x, a.y, a.z); N.push(b.x, b.y, b.z); T.push(u, l); };
  for (let i = 0; i < ring.length - 1; i++) for (let k = 0; k < seg; k++) {
    const a = ring[i][k], b = ring[i][k + 1], c = ring[i + 1][k + 1], d = ring[i + 1][k], g = new THREE.Vector3().crossVectors(b[0].clone().sub(a[0]), c[0].clone().sub(a[0]));
    for (const q of g.dot(a[1]) > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) v(q);
  }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['uv', T, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
  p.add(mesh(g, mat));
  for (const q of [path[0], path[path.length - 1]]) { const b = S(p, 1, mat, q.x, q.y, q.z, rx, rz, rx, 10); b.castShadow = false; }      // bouts arrondis
}
const bar = (p, x, n, z0, z1, w = 0.014) => Bs(p, w, z1 - z0, w, MAT.iron, x, (z0 + z1) / 2, -n);
// poteau de fer : carré de 36 mm, platine, bague et boule
function newel(p, x, n, z0, h, ball = true) {
  Bs(p, 0.036, h, 0.036, MAT.iron, x, z0 + h / 2, -n); Bs(p, 0.075, 0.01, 0.075, MAT.iron, x, z0 + 0.005, -n); Bs(p, 0.05, 0.022, 0.05, MAT.iron, x, z0 + h * 0.16, -n);
  if (ball) { C(p, 0.014, 0.024, 0.025, MAT.iron, x, z0 + h + 0.0125, -n, 10); S(p, 0.034, MAT.iron, x, z0 + h + 0.055, -n, 1, 1, 1, 12); }
}

// ---------- escalier principal ----------
export function mainStair(g, s, stairZ) {
  const n = 16, go = (s.y1 - s.y0) / n, H = s.z0 - s.z1, rise = H / n, xa = s.x0 + 0.05, xb = s.x1 - 0.012, TH = 0.04, LOW = 0.2;
  const nose = y => Array.from({ length: 7 }, (_, i) => { const a = -Math.PI / 2 + i / 6 * Math.PI; return [y + Math.cos(a) * TH / 2, Math.sin(a) * TH / 2]; });
  for (let i = 0; i < n; i++) {
    const f = s.y1 - i * go, b = f - go, z = (i + 1) * rise;      // f : contremarche, b : fond de la marche
    // marche de 4 cm, nez arrondi en débord de 3 cm ; débord de 2,5 cm aussi sur le côté ouvert
    extrude(g, [[b - 0.02, z - TH], ...nose(f + 0.01).map(([y, q]) => [y, z - TH / 2 + q]), [b - 0.02, z]], xa - 0.025, xb, MAT.oakClair);
    const r = Bs(g, xb - xa - 0.04, rise - TH, 0.018, MAT.stairWhite, (xa + 0.04 + xb) / 2, z - TH - (rise - TH) / 2, -(f - 0.009)); r.castShadow = false;
  }
  // limon découpé en crémaillère, côté ouvert ; plinthe rampante côté mur
  const cut = [[s.y1, -LOW + 0.0]]; for (let i = 0; i < n; i++) { const f = s.y1 - i * go, z = (i + 1) * rise - TH; cut.push([f, z], [f - go, z]); }
  cut.push([s.y0, H - LOW]); extrude(g, cut, xa, xa + 0.04, MAT.stairWhite, { along: false });
  const k = 0.115; extrude(g, [[s.y1, 0], [s.y1, k + rise * 0.55], [s.y0 + (k + rise * 0.55) / H * (s.y1 - s.y0), H - 0.002], [s.y0, H - 0.002], [s.y0, H - LOW], [s.y1, -LOW]], xb - 0.004, s.x1 - 0.001, MAT.stairWhite, { along: false });
  // plafond rampant enduit sous l'escalier (celui de la descente de cave), avec un petit cadre au ras du limon
  extrude(g, [[s.y1, -LOW], [s.y1, -LOW + 0.012], [s.y0, H - LOW + 0.012], [s.y0, H - LOW]], xa + 0.002, s.x1 - 0.002, MAT.stairWhite, { along: false });
  // garde-corps : deux barreaux par marche scellés sur le bois, poteau de départ
  const x = xa + 0.02, RH = 0.92, hr = y => stairZ(s, y) + RH, y1 = s.y1 - 0.06;
  for (let i = 0; i < n; i++) for (const q of [0.3, 0.8]) {
    const y = s.y1 - (i + q) * go, z = (i + 1) * rise; if (i === 0 && q < 0.5) continue; if (y < s.y0 + 0.06) continue;
    bar(g, x, y, z, Math.min(hr(y), H + 0.96)); Bs(g, 0.03, 0.012, 0.03, MAT.iron, x, z + 0.006, -y).castShadow = false;
  }
  newel(g, x, y1, rise, hr(y1) - rise + 0.03);
  return { x, y1, top: hr(y1), hr };
}
// garde-corps de la trémie et main courante unique : elle part du poteau du bas, monte, se retourne sur le palier et fait le tour du vide
export function wellRail(g, s, st, z) {
  const T = z + 0.98, X = s.x0 - 0.0, X1 = s.x1, Y = s.y1, yt = s.y0 + 0.02;
  const yj = s.y0 + (z + st.hr(s.y0) - z - T) / ((s.z0 - s.z1) / (s.y1 - s.y0));      // là où la rampe atteint la hauteur du palier
  const y2 = Math.max(yt, yj);
  handrail(g, [[st.x, st.y1 - 0.0, st.top], [st.x, y2 + 0.06, st.hr(y2 + 0.06)], [st.x, s.y0 - 0.01, T], [st.x - 0.035, s.y0 - 0.05, T], [X, s.y0 - 0.01, T], [X, Y, T], [X1, Y, T], [X1, s.y0, T]], MAT.oakClair, { r: 0.05 });
  const run = (x0, y0, x1, y1, a, b) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.round(L / 0.12); for (let i = a; i <= n - b; i++) bar(g, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, z + 0.06, T - 0.012); const m = Bs(g, x0 === x1 ? 0.022 : L, 0.012, x0 === x1 ? L : 0.022, MAT.iron, (x0 + x1) / 2, z + 0.066, -(y0 + y1) / 2); m.castShadow = false; };
  run(X, s.y0, X, Y, 1, 1); run(X, Y, X1, Y, 1, 1); run(X1, s.y0, X1, Y, 1, 1);
  for (const [x, y] of [[X, s.y0], [X, Y], [X1, Y], [X1, s.y0]]) newel(g, x, y, z, 0.97, false);
}
// garde-corps droit (mezzanine) : poteaux tous les 1,5 m environ, barreaux, lisse basse, main courante arrondie
export function straightRail(g, x0, y0, x1, y1, z) {
  const L = Math.hypot(x1 - x0, y1 - y0), T = z + 0.98, np = Math.max(1, Math.round(L / 1.5)), k = Math.round(L / np / 0.12), n = np * k, ax = Math.abs(x1 - x0) > Math.abs(y1 - y0);
  for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (i % k) bar(g, x, y, z + 0.06, T - 0.012); else newel(g, x, y, z, 0.97, false); }
  Bs(g, ax ? L : 0.022, 0.012, ax ? 0.022 : L, MAT.iron, (x0 + x1) / 2, z + 0.066, -(y0 + y1) / 2).castShadow = false;
  handrail(g, [[x0, y0, T], [x1, y1, T]], MAT.oakClair);
}

// ---------- escalier de cave ----------
// marches de pierre massives : arête arrondie (rayon 2 cm), giron creusé de 7 mm au milieu par l'usure ; main courante et veilleuses au mur
export function cellarStair(c, s, stairZ) {
  const n = 14, go = (s.y1 - s.y0) / n, H = s.z0 - s.z1, r = H / n, xa = s.x0 + 0.001, xb = s.x1 - 0.001, R = 0.02;
  for (let i = 0; i < n; i++) {
    // la cave est au nord (y1) : la marche i est montée depuis le bas, sa face avant regarde le nord
    const f = s.y1 - i * go, b = f - go, z = s.z1 + (i + 1) * r, arc = [0, 1, 2, 3, 4].map(k => { const a = k / 4 * Math.PI / 2; return [f - R + Math.sin(Math.PI / 2 - a) * R + 0.012, z - R + Math.cos(Math.PI / 2 - a) * R]; });
    const h = n => Math.sin(n * 91.7 + i * 17.3) * 0.5 + 0.5;
    extrude(c, [[b - 0.01, z - r - 0.02], [f + 0.012, z - r - 0.02], ...arc, [f - go * 0.5, z], [b - 0.01, z]], xa, xb, MAT.stairStone, { seg: 8, along: false, dish: (y, zz, t) => zz < z - R - 0.001 || y < b ? 0 : Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 2 * (0.004 + 0.004 * h(1)) * (y > f - go * 0.6 ? 1 : 0.3) + (y > f - 0.03 ? 0.0025 * h(t * 7) : 0) });
  }
  // main courante en fer, côté est, sur pattes scellées
  const x = s.x1 - 0.06, hr = y => stairZ(s, y) + 0.88, a = s.y0 + 0.12, b = s.y1 - 0.1;
  handrail(c, [[x, a - 0.16, hr(a)], [x, a, hr(a)], [x, b, hr(b)], [x, b + 0.16, hr(b)]], MAT.iron, { rx: 0.017, rz: 0.017, r: 0.08, seg: 8 });
  for (let k = 0; k < 4; k++) { const y = a + 0.15 + (b - a - 0.3) * k / 3, z = hr(y); C(c, 0.006, 0.006, 0.05, MAT.iron, x, z - 0.038, -y, 6); const m = C(c, 0.006, 0.006, 0.06, MAT.iron, x + 0.03, z - 0.062, -y, 6); m.rotation.z = Math.PI / 2; const q = C(c, 0.022, 0.022, 0.006, MAT.iron, s.x1 - 0.003, z - 0.062, -y, 12); q.rotation.z = Math.PI / 2; }
  // veilleuses basses encastrées côté ouest, une toutes les trois marches, et leur halo sur la pierre
  const L = []; for (let i = 1; i < n - 2; i += 3) {
    const y = s.y1 - (i + 0.5) * go, z = s.z1 + (i + 1) * r + 0.17; Bs(c, 0.014, 0.075, 0.13, MAT.iron, s.x0 + 0.006, z, -y).castShadow = false; Bs(c, 0.008, 0.045, 0.1, MAT.stepLight, s.x0 + 0.012, z, -y).castShadow = false;
    L.push([s.x0, y, z]);
  }
  return L;
}
export function haloes(c, L) {
  for (const [x, y, z] of L) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), MAT.stepHalo); w.rotation.y = Math.PI / 2; w.position.set(x + 0.0045, z - 0.06, -y); c.add(w);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.24), MAT.stepHalo); f.rotation.x = -Math.PI / 2; f.position.set(x + 0.3, z - 0.166, -y); c.add(f);
  }
}

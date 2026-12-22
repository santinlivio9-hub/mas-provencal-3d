// Lits (passe 6) : une seule fonction. Tête du côté −z, pied du côté +z, origine au centre, au sol.
import * as THREE from 'three';
import { MAT, rng } from './tex.js';
import { B, C, R, mesh, puffy, piping, smoothNormals } from './geo.js';

// bruit de valeur lissé, 1D et 2D
function noise1(seed) { const r = rng(seed), T = Array.from({ length: 64 }, () => r() * 2 - 1); return x => { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f), a = T[(i % 64 + 64) % 64], b = T[((i + 1) % 64 + 64) % 64]; return a + (b - a) * s; }; }
function noise2(seed) { const r = rng(seed), T = Array.from({ length: 1024 }, () => r() * 2 - 1), g = (i, j) => T[((i % 32 + 32) % 32) * 32 + (j % 32 + 32) % 32]; return (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v); return (g(i, j) * (1 - s) + g(i + 1, j) * s) * (1 - t) + (g(i, j + 1) * (1 - s) + g(i + 1, j + 1) * s) * t; }; }
function grid(P, T, nu, nv, closedBack = true) {      // P : (nu+1)×(nv+1) points ; deux faces
  const g = new THREE.BufferGeometry(), idx = []; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// surface de la literie au-dessus du matelas : top(x, z) sur le plat, et chute le long des côtés avec des plis irréguliers
function bedding(w, L, seed) {
  const n = noise1(seed), m = noise1(seed + 7), q = noise2(seed + 3), W = w / 2 + 0.035, F = L / 2 + 0.035, RR = 0.09, Y = 0.65;
  const puff = (x, z) => { const a = Math.min(1, (W - Math.abs(x)) / 0.32), b = Math.min(1, (F - z) / 0.32), e = Math.max(0, a) * Math.max(0, b); return 0.06 * (e * (2 - e)); };
  // rides de la couette : longues, obliques, plus fines par endroits
  const wr = (x, z) => 0.026 * q(x * 2.6 + z * 1.1 + 5, z * 3.2 - x * 0.8 + 9) + 0.030 * (1 - Math.abs(q(x * 4.6 - z * 2.4 + 3, z * 3.6 + x * 1.9 + 1))) ** 2.2 - 0.012 + 0.005 * q(x * 13, z * 12);
  const top = (x, z) => Y + puff(x, z) + wr(x, z);
  const fold = s => { const a = n(s * 5.2), b = m(s * 10.5 + 4), c = n(s * 2.1 + 20); return 0.075 * (1 - Math.abs(a)) ** 1.6 * (0.55 + 0.45 * c) + 0.022 * b * (0.6 + 0.4 * c) - 0.008; };      // plis serrés ici, lâches là
  // point du pourtour : (px, pz) sur le bord, (nx, nz) normale sortante, s abscisse le long du bord, t distance tombée depuis le bord, off décalage
  const fall = (px, pz, nx, nz, s, t, D, off = 0) => {
    const arc = RR * Math.PI / 2, y0 = top(px - nx * RR, pz - nz * RR); let o, y;
    if (t < arc) { const a = t / RR; o = -RR + RR * Math.sin(a); y = y0 - RR * (1 - Math.cos(a)); } else { const k = (t - arc) / D; o = 0.004 + 0.022 * k + fold(s) * Math.min(1, k * 1.5); y = y0 - RR - (t - arc) * (0.985 + 0.045 * n(s * 1.7 + 9)); }
    return [px + nx * (o + off), y + (t < arc ? off * Math.cos(t / RR) : 0), pz + nz * (o + off)];
  };
  return { W, F, RR, top, fall, n };
}
// couette : dessus gonflé + retombée continue sur les deux côtés et au pied, angles arrondis
function duvet(b, zHead, D, mat) {
  const { W, F, RR, top, fall } = b, rc = 0.14, per = [], step = 0.045; let s = 0;
  const line = (x0, z0, x1, z1, nx, nz) => { const l = Math.hypot(x1 - x0, z1 - z0), k = Math.max(1, Math.round(l / step)); for (let i = 0; i < k; i++) per.push([x0 + (x1 - x0) * i / k, z0 + (z1 - z0) * i / k, nx, nz, s + l * i / k]); s += l; };
  line(-W, zHead, -W, F - rc, -1, 0); for (let i = 0; i < 6; i++) { const a = Math.PI + i / 6 * -Math.PI / 2; per.push([-W + rc + Math.cos(a) * rc, F - rc - Math.sin(a - Math.PI) * -rc * -1, Math.cos(a), Math.sin(a - Math.PI) * -1, s + i / 6 * 0.22]); } s += 0.22;
  line(-W + rc, F, W - rc, F, 0, 1); for (let i = 0; i < 6; i++) { const a = Math.PI / 2 - i / 6 * Math.PI / 2; per.push([W - rc + Math.cos(a) * rc, F - rc + Math.sin(a) * rc, Math.cos(a), Math.sin(a), s + i / 6 * 0.22]); } s += 0.22;
  line(W, F - rc, W, zHead, 1, 0); per.push([W, zHead, 1, 0, s]);
  const P = [], T = [], K = [0, 0.16, 0.32, 0.47, 0.6, 0.72, 0.82, 0.9, 0.96, 1], arc = RR * Math.PI / 2, falls = [0.25, 0.5, 0.75, 1].map(k => k * arc).concat([0.12, 0.3, 0.5, 0.72, 0.9, 1].map(k => arc + k * D)), nu = per.length - 1;
  const row = f => per.forEach((p, i) => { const v = f(p, i); P.push(v[0], v[1], v[2]); T.push(v[0], v[2] - v[1]); });
  for (const k of K) row(([px, pz, nx, nz]) => { const ex = px - nx * RR, ez = pz - nz * RR, sz = Math.min(Math.max(ez, zHead), F - W), x = ex * k, z = sz + (ez - sz) * k; return [x, top(x, z), z]; });
  for (const t of falls) row(([px, pz, nx, nz, s]) => fall(px, pz, nx, nz, s, t, D));
  // ourlet : retour de 2 cm vers l'intérieur, pour donner son épaisseur à la couette
  row(([px, pz, nx, nz, s]) => { const v = fall(px, pz, nx, nz, s, arc + D, D); return [v[0] - nx * 0.022, v[1] - 0.008, v[2] - nz * 0.022]; }); row(([px, pz, nx, nz, s]) => { const v = fall(px, pz, nx, nz, s, arc + D, D); return [v[0] - nx * 0.034, v[1] + 0.05, v[2] - nz * 0.034]; });
  const g = grid(P, T, nu, K.length + falls.length + 1); const N = g.attributes.normal; let up = 0; for (let i = 0; i < nu; i++) up += N.getY(i + (nu + 1) * 4); if (up < 0) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } g.computeVertexNormals(); }
  return mesh(g, mat);
}
// bande de tissu posée sur la couette d'un côté à l'autre (rabat du drap, plaid) : suit exactement la même surface, décalée de `off`
function band(b, z0, z1, D, off, mat, { wave = 0, fringe = null } = {}) {
  const { W, RR, top, fall, n } = b, arc = RR * Math.PI / 2, half = W - RR, S = half + arc + D, nu = Math.round(S * 2 / 0.05), nv = Math.max(5, Math.round((z1 - z0) / 0.045)), P = [], T = [];
  const at = (u, z, o) => { const a = Math.abs(u), sg = Math.sign(u) || 1; if (a <= half) return [u, top(u, z) + o, z]; const s = sg < 0 ? z + 3 : 9 - z; return fall(sg * W, z, sg, 0, sg < 0 ? z - b.z0 : b.per - (z - b.z0), a - half, D, o); };
  for (let j = -1; j <= nv + 1; j++) for (let i = 0; i <= nu; i++) {
    const u = -S + 2 * S * i / nu, jj = Math.min(nv, Math.max(0, j)), z = z0 + (z1 - z0) * jj / nv + wave * n(u * 1.6 + (jj > nv / 2 ? 30 : 3)), edge = j < 0 || j > nv, v = at(u, z, edge ? 0.001 : off + 0.0025 * n(u * 7 + jj)); P.push(...v); T.push(u, z);
  }
  const g = grid(P, T, nu, nv + 2); const N = g.attributes.normal; if (N.getY((nu + 1) * 2 + (nu >> 1)) < 0) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } g.computeVertexNormals(); }
  const G = new THREE.Group(); G.add(mesh(g, mat));
  if (fringe) { const Q = [], U = []; for (const sg of [-1, 1]) for (let z = z0 + 0.012; z < z1; z += 0.022) { const a = at(sg * S, z, off), h = 0.055, k = 0.008 * n(z * 40); for (const q of [[a[0], a[1], a[2] - 0.005], [a[0], a[1], a[2] + 0.005], [a[0] + sg * 0.004, a[1] - h, a[2] + k]]) { Q.push(...q); U.push(q[2], q[1]); } } const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); f.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); f.computeVertexNormals(); G.add(mesh(f, fringe, false)); }
  return G;
}
// oreiller : quatre coins souples légèrement pincés, ventre rond, plis rayonnants aux coins
export function pillow(w, h, t, seed, mat) {
  const q = noise2(seed), n = 18, P = [], T = [], idx = [];
  for (const f of [1, -1]) for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const e = a => Math.sin(a * Math.PI / 2), u = e(-1 + 2 * i / n), v = e(-1 + 2 * j / n), cu = 1 - u * u, cv = 1 - v * v, k = Math.pow(cu * cv, 0.42);
    const x = u * w / 2 * (1 - 0.075 * cv), y = v * h / 2 * (1 - 0.095 * cu), cr = Math.abs(u * v), r = 0.035 * k * q(u * 3.1 + 7 * f, v * 2.7) + 0.02 * k * cr * Math.sin(Math.atan2(v, u) * 14 + seed);
    P.push(x, y, f * (t / 2 * k + r * t * 2 * (f > 0 ? 1 : 0.5))); T.push(x, y + f);
  }
  const M = (n + 1) * (n + 1); for (const o of [0, M]) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = o + j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; o ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(idx); g.computeVertexNormals(); return mesh(g, mat);
}
// lit complet. c : { duvet, sheet, head, plaid, cushions: [mat…], frame } ; L = longueur du matelas
export function bed(g, w, c, L = 2.0, seed = 1) {
  const oak = c.frame || MAT.oakClair, z0 = -L / 2, X = w / 2;
  // cadre de chêne fin sur pieds fuselés
  for (const s of [-1, 1]) B(g, 0.028, 0.13, L + 0.05, oak, s * (X + 0.022), 0.215, 0.005); B(g, w + 0.072, 0.13, 0.028, oak, 0, 0.215, L / 2 + 0.03);
  for (const a of [-1, 1]) for (const b of [-1, 1]) C(g, 0.024, 0.015, 0.16, oak, a * (X - 0.02), 0.08, b * (L / 2 - 0.06), 12);
  R(g, w, 0.17, L, 0.02, c.base || c.head, 0, 0.275, 0);                                  // sommier tapissier
  puffy(g, w, 0.24, L, 0.06, MAT.linenW, 0, 0.485, 0, seed, 0.04); for (const y of [-0.085, 0.085]) piping(g, w + 0.004, L + 0.004, 0.06, y, MAT.linenW, 0, 0.485, 0, 0.006);      // matelas à passepoils
  // tête de lit capitonnée : panneaux verticaux de 28 à 36 cm dans un cadre de chêne
  const hw = w + 0.12, hz = z0 - 0.055, np = Math.max(2, Math.round(hw / 0.33)), pw = (hw - 0.05) / np, y0 = 0.42, y1 = 1.13;
  for (const s of [-1, 1]) B(g, 0.03, y1 + 0.03, 0.06, oak, s * (hw / 2 - 0.005), (y1 + 0.03) / 2, hz); B(g, hw + 0.02, 0.03, 0.06, oak, 0, y1 + 0.022, hz); B(g, hw - 0.03, y1 - 0.25, 0.022, c.head, 0, (y1 + 0.25) / 2, hz - 0.012);
  for (let i = 0; i < np; i++) { const m = puffy(g, pw - 0.003, 0.075, y1 - y0, 0.032, c.head, -hw / 2 + 0.025 + (i + 0.5) * pw, (y0 + y1) / 2, hz + 0.022, i + seed, 0.28); m.rotation.x = Math.PI / 2; }
  // couette, drap rabattu, plaid
  const b = bedding(w, L, seed * 13 + 5), zh = z0 + 0.56, D = 0.265; b.z0 = zh; b.per = 2 * (b.F - 0.14 - zh) + 0.44 + 2 * (b.W - 0.14);
  g.add(duvet(b, zh, D, c.duvet)); for (const m of band(b, zh - 0.012, zh + 0.27, D - 0.02, 0.011, c.sheet || MAT.linenW, { wave: 0.012 }).children.slice()) g.add(m);
  if (c.plaid) for (const m of band(b, L / 2 - 0.72, L / 2 - 0.22, D - 0.05, 0.013, c.plaid, { wave: 0.03, fringe: c.plaid }).children.slice()) g.add(m);
  // oreillers : 2 + 2 pour le 180, 2 pour le 140 et le 160, 1 pour le 90
  const lay = (x, y, z, W2, H2, t, rx, m, k, rz = 0) => { const p = pillow(W2, H2, t, seed * 7 + k, m); p.position.set(x, y, z); p.rotation.set(rx, 0, rz, 'YXZ'); g.add(p); };
  const n = w > 1.2 ? 2 : 1, pwid = n === 2 ? Math.min(0.78, w / 2 - 0.02) : Math.min(0.72, w - 0.1), xs = n === 2 ? [-w / 4, w / 4] : [0]; let zf = z0 + 0.13;
  xs.forEach((x, i) => lay(x, 0.845, zf, pwid, 0.5, 0.2, -0.32, w > 1.7 ? c.duvet : MAT.linenW, i, (i ? -1 : 1) * 0.012));
  if (w > 1.7) { zf += 0.155; xs.forEach((x, i) => lay(x * 0.98, 0.83, zf, pwid - 0.04, 0.47, 0.19, -0.42, MAT.linenW, i + 3, (i ? 1 : -1) * 0.02)); }
  (c.cushions || []).forEach((m, i, A) => { const s = i ? 0.36 : 0.42; lay(A.length > 1 ? (i ? 0.17 : -0.13) : 0, 0.79 + (i ? -0.01 : 0.01) + (w > 1.7 ? 0.015 : 0), zf + 0.17 + i * 0.075, s, s * (i ? 0.72 : 1), 0.15, -0.5, m, i + 8, i ? -0.06 : 0.05); });
}

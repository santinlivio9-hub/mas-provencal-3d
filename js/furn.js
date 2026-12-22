// Mobilier de chaque pièce (procédural). Repère local : avant = +Z, sol = y 0.
import * as THREE from 'three';
import { MAT, T, pbr } from './tex.js';
import { model, modelInst, modelLOD, modelRoom, MODELS } from './models.js';
import { B, Bf, C, R, S, lathe, ext, mesh, uvBox, archShape, put, compact, D2R, clothGeo, mergeGeometries } from './geo.js';
import { ROOM, ROOMS, LVZ, INTER, ANIM, under, OPENINGS } from './house.js';
import { sofa, chairRush, pot } from './site.js';

export const ITEMS = [];
export const FX = { screens: [], flames: [], lamps: [], always: [], spots: [] };
const cnt = {};

export function item(room, type, x, y, rot, build, opts = {}) {
  const R0 = ROOM[room], g = new THREE.Group(); g.name = type;
  modelRoom(room); const n0 = MODELS.asked.length; build(g, R0); modelRoom(null);
  if (!opts.keep) compact(g);
  // tant que les modèles du meuble ne sont pas arrivés, ce qui est posé dessus reste caché (verres et bougie « en l'air »)
  const asked = MODELS.asked.slice(n0).filter(a => !a.inst);
  if (asked.length) {
    const own = g.children.filter(c => c.isMesh); own.forEach(c => { c.visible = false; });
    Promise.allSettled(asked.map(a => a.ready)).then(() => own.forEach(c => { c.visible = true; }));
  }
  put(g, x, y, LVZ[R0.lv] + (opts.z || 0), rot);
  R0.fg.add(g);
  const k = room + ':' + type; cnt[k] = (cnt[k] || 0) + 1;
  const it = { id: k + ':' + cnt[k], type, room, root: g, base: { x, y, r: rot, z: opts.z || 0 }, fixed: !!opts.fixed };
  g.userData.item = it; ITEMS.push(it);
  return g;
}

// ---------- petits objets ----------
export function tableLamp(p, x, y, z, s = 1) {
  lathe(p, [[0, 0], [0.07 * s, 0], [0.1 * s, 0.08 * s], [0.11 * s, 0.2 * s], [0.06 * s, 0.32 * s], [0.02 * s, 0.36 * s], [0, 0.36 * s]], MAT.ceramic, 18, x, y, z);
  C(p, 0.13 * s, 0.17 * s, 0.22 * s, MAT.shade, x, y + 0.45 * s, z, 20, true);
  S(p, 0.04 * s, MAT.bulb, x, y + 0.4 * s, z, 1, 1, 1, 8); shadeRing(p, x, y + 0.36 * s, z, 0.165 * s, y + 0.36 * s, s);
}
export function floorLamp(p, x, z) {
  C(p, 0.16, 0.18, 0.03, MAT.brass, x, 0.015, z, 18);
  C(p, 0.012, 0.012, 1.45, MAT.brass, x, 0.75, z, 8);
  C(p, 0.2, 0.26, 0.3, MAT.shade, x, 1.55, z, 20, true);
  S(p, 0.05, MAT.bulb, x, 1.5, z, 1, 1, 1, 8); shadeRing(p, x, 1.405, z, 0.258, 1.405, 1);
}
// cerclage de l'abat-jour : trois rayons en laiton jusqu'au pied (avant, l'abat-jour flottait)
function shadeRing(p, x, y, z, r) { for (let i = 0; i < 3; i++) { const b = B(p, r * 2, 0.005, 0.005, MAT.brass, x, y, z, i * Math.PI / 3); b.castShadow = false; } }
function vase(p, x, y, z, s = 1, branches = true) {
  lathe(p, [[0, 0], [0.06 * s, 0], [0.1 * s, 0.1 * s], [0.08 * s, 0.22 * s], [0.04 * s, 0.28 * s], [0.05 * s, 0.32 * s], [0, 0.32 * s]], MAT.ceramic, 16, x, y, z);
  if (branches) for (let i = 0; i < 6; i++) sprig(p, x, y + 0.24 * s, z, (0.42 + (i % 3) * 0.06) * s, i * 1.05 + x, 0.16 + (i % 2) * 0.16, s);
}
// rameau d'olivier : tige inclinée et feuilles lancéolées par paires, attachées à la tige
let leafGeo = null;
function sprig(p, x, y, z, L, az, lean, s = 1, mat = MAT.leaf) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(0, az, 0); p.add(g);
  const t = new THREE.Group(); t.rotation.z = -lean; g.add(t);
  C(t, 0.0018, 0.0028, L, MAT.oakDark, 0, L / 2, 0, 4);
  if (!leafGeo) { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(0.011, 0.03, 0, 0.068); sh.quadraticCurveTo(-0.011, 0.03, 0, 0); leafGeo = new THREE.ShapeGeometry(sh, 3); }
  const n = Math.round(L / 0.05);
  for (let i = 1; i <= n; i++) for (const d of [-1, 1]) { const m = mesh(leafGeo, MAT.leaf2 || (MAT.leaf2 = new THREE.MeshStandardMaterial({ color: 0x74805a, roughness: 0.8, side: THREE.DoubleSide })), false); m.position.y = L * (0.32 + 0.68 * i / n); m.rotation.set((i % 3 - 1) * 0.5, i * 1.3, d * (0.9 - i / n * 0.4)); m.scale.setScalar(0.8 * s + 0.2); t.add(m); }
}
function books(p, x, y, z, w, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g);
  let u = -w / 2; let i = 0;
  while (u < w / 2 - 0.03) { const t = 0.025 + (i * 37 % 5) * 0.008, h = 0.2 + (i * 53 % 7) * 0.015; Bf(g, t, h, 0.16, MAT.cloth[i % 8], u + t / 2, 0, 0); u += t + 0.002; i++; }
}
function rug(p, w, d, mat = MAT.jute, x = 0, z = 0) { const r = B(p, w, 0.012, d, mat, x, 0.006, z); r.castShadow = false; return r; }
function painting(p, w, h, mat, x, y, z, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g);
  B(g, w + 0.08, h + 0.08, 0.035, MAT.oakDark, 0, 0, 0);
  const c = mesh(new THREE.PlaneGeometry(w, h), mat, false); c.position.z = 0.02; g.add(c);
  return g;
}
function cushion(p, w, mat, x, y, z, rx = 0) { const c = R(p, w, w, 0.14, 0.06, mat, x, y, z); c.rotation.x = rx; return c; }
function knob(p, x, y, z) { S(p, 0.018, MAT.brass, x, y, z, 1, 1, 1, 8); }

// ---------- meubles ----------
function olivePot(k) { return g => { model(g, 'planter_pot_clay', { s: 2.4 * k }); model(g, 'island_tree_02_lo', { s: 0.3 * k, y: 0.42 * k, ry: k * 3 }); }; }
function chevet(g) { model(g, 'painted_wooden_nightstand'); tableLamp(g, -0.06, 0.62, -0.05, 0.9); model(g, 'ceramic_vase_04', { x: 0.15, y: 0.62, s: 0.45 }); }
function bed(g, w, fab, accent, L = 2.05) {
  Bf(g, w + 0.14, 0.26, L + 0.06, MAT.oakFurn, 0, 0.08, 0);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) Bf(g, 0.07, 0.08, 0.07, MAT.oakDark, a * (w / 2), 0, b * (L / 2 - 0.05));
  R(g, w, 0.24, L - 0.04, 0.06, MAT.linenW, 0, 0.46, 0.01);
  duvet(g, w, L, fab);
  R(g, w + 0.16, 0.06, 0.46, 0.02, accent, 0, 0.69, L / 2 - 0.34);
  const n = w > 1.2 ? 2 : 1;
  for (let i = 0; i < n; i++) { const c = R(g, w / n - 0.1, 0.16, 0.42, 0.07, MAT.linenW, n === 1 ? 0 : (i ? 1 : -1) * w / 4, 0.67, -L / 2 + 0.3); c.rotation.x = -0.25; }
  cushion(g, 0.4, accent, 0, 0.78, -L / 2 + 0.52, -0.3);
  R(g, w + 0.22, 1.15, 0.12, 0.05, fab, 0, 0.6 + 0.4, -L / 2 - 0.04);
}
// couette : plan déplacé qui couvre le matelas et retombe sur les côtés et au pied, avec des plis
function duvet(g, w, L, fab) {
  const top = 0.64, zHead = -L / 2 + 0.55, zFoot = L / 2 + 0.01, hw = w / 2 + 0.01, drop = 0.27, ext = drop + 0.06;
  const spanX = w + 2 * ext, spanZ = zFoot - zHead + ext;
  const geo = clothGeo(36, 30, (u, v) => {
    let px = (u - 0.5) * spanX, pz = zHead + (1 - v) * spanZ;
    const ox = Math.max(0, Math.abs(px) - hw), oz = Math.max(0, pz - zFoot), o = Math.max(ox, oz);
    const rr = 0.05, k = Math.min(o, rr * Math.PI / 2) / (rr * Math.PI / 2);   // arrondi au bord du matelas
    let y = top - (o > rr * Math.PI / 2 ? rr + (o - rr * Math.PI / 2) : rr * (1 - Math.cos(k * Math.PI / 2)));
    let x = Math.sign(px) * (ox > 0 ? hw + (o > 0 ? rr * Math.sin(k * Math.PI / 2) : 0) + Math.max(0, o - rr * Math.PI / 2) * 0.06 : Math.abs(px));
    let z = oz > 0 ? zFoot + rr * Math.sin(k * Math.PI / 2) + Math.max(0, o - rr * Math.PI / 2) * 0.06 : pz;
    if (ox > 0 && oz > 0) z = Math.min(z, zFoot + 0.05);
    // plis : ondulations douces sur le dessus, plus marquées en retombée
    const hang = Math.min(1, o / drop);
    y += (1 - hang) * (0.012 * Math.sin(pz * 7 + px * 2.5) + 0.008 * Math.sin(px * 11 - pz * 4)) * (Math.abs(px) < hw - 0.05 ? 1 : 0.4);
    if (ox > 0) x += Math.sign(px) * 0.025 * hang * Math.sin(pz * 13);
    if (oz > 0) z += 0.025 * hang * Math.sin(px * 12);
    // bord rabattu vers la tête
    if (pz < zHead + 0.18) y += 0.03 * Math.sin((pz - zHead) / 0.18 * Math.PI);
    return [x, Math.max(0.33, y), z, u * spanX, v * spanZ];
  });
  const m = mesh(geo, fab); g.add(m); return m;
}
// plaid drapé sur l'assise et retombant devant le canapé
function plaid(g, w, x, z, mat) {
  const seat = 0.67, front = z + 0.42, back = z - 0.15, hang = 0.4, L = front - back + 0.08 + hang;
  const geo = clothGeo(30, 26, (u, v) => {
    const px = (u - 0.5) * w, s = (1 - v) * L;
    let y, zz;
    const a = front - back, rr = 0.06, arc = rr * Math.PI / 2;
    if (s < a) { y = seat; zz = back + s; }
    else if (s < a + arc) { const t = (s - a) / rr; y = seat - rr * (1 - Math.cos(t)); zz = front + rr * Math.sin(t); }
    else { y = seat - rr - (s - a - arc); zz = front + rr + (s - a - arc) * 0.08; }
    const f = Math.max(0, (s - a) / hang);
    zz += 0.03 * f * Math.sin(px * 16 + 0.6) + 0.012 * f * Math.sin(px * 31);
    y += (1 - Math.min(1, f * 3)) * 0.01 * Math.sin(px * 9 + s * 6);
    return [x + px + 0.04 * f * Math.sin(s * 3), Math.max(0.2, y), zz, u * w * 2, v * L * 2];
  });
  const m = mesh(geo, mat); g.add(m); return m;
}
function nightstand(g, lamp = true) {
  Bf(g, 0.5, 0.55, 0.4, MAT.oakFurn, 0, 0, 0);
  B(g, 0.44, 0.005, 0.01, MAT.oakDark, 0, 0.36, 0.2);
  knob(g, 0, 0.45, 0.21);
  if (lamp) tableLamp(g, -0.05, 0.55, -0.03, 0.9);
  books(g, 0.14, 0.55, 0.05, 0.12, 1.57);
}
function wardrobe(g, w, h = 2.1, d = 0.6, mat = MAT.oakFurn) {
  Bf(g, w, h, d, mat, 0, 0, 0);
  const n = Math.max(2, Math.round(w / 0.5));
  for (let i = 0; i < n; i++) { B(g, w / n - 0.06, h - 0.25, 0.02, mat, -w / 2 + (i + 0.5) * w / n, h / 2 + 0.05, d / 2 + 0.01); knob(g, -w / 2 + (i + 0.5) * w / n + (i % 2 ? -1 : 1) * (w / n / 2 - 0.06), h / 2, d / 2 + 0.03); }
  Bf(g, w + 0.04, 0.04, d + 0.03, mat, 0, h, 0);
}
function desk(g, w, d = 0.7, mat = MAT.oakFurn) {
  Bf(g, w, 0.04, d, mat, 0, 0.73, 0);
  for (const s of [-1, 1]) { Bf(g, 0.06, 0.73, d - 0.1, mat, s * (w / 2 - 0.08), 0, 0); }
  B(g, w - 0.2, 0.06, 0.04, mat, 0, 0.3, -d / 2 + 0.1);
}
function officeChair(g) {
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28, l = B(g, 0.32, 0.04, 0.05, MAT.black, Math.cos(a) * 0.16, 0.06, Math.sin(a) * 0.16); l.rotation.y = -a; S(g, 0.03, MAT.black, Math.cos(a) * 0.32, 0.03, Math.sin(a) * 0.32, 1, 1, 1, 6); }
  C(g, 0.025, 0.025, 0.38, MAT.chrome, 0, 0.27, 0, 8);
  R(g, 0.5, 0.08, 0.48, 0.03, MAT.matBlack, 0, 0.48, 0);
  const b = R(g, 0.46, 0.6, 0.05, 0.03, MAT.matBlack, 0, 0.85, -0.24); b.rotation.x = -0.12;
  B(g, 0.07, 0.2, 0.02, MAT.black, 0, 0.55, -0.235);
  for (const s of [-1, 1]) Bf(g, 0.04, 0.22, 0.3, MAT.black, s * 0.26, 0.5, 0);
}
function monitor(g, x, y, z, w, scr, ry = 0) {
  const m = new THREE.Group(); m.position.set(x, y, z); m.rotation.y = ry; g.add(m);
  Bf(m, 0.22, 0.01, 0.16, MAT.black, 0, 0, 0);
  Bf(m, 0.04, 0.22, 0.03, MAT.black, 0, 0, -0.04);
  B(m, w, w * 0.58, 0.025, MAT.black, 0, 0.12 + w * 0.29, -0.02);
  const s = mesh(new THREE.PlaneGeometry(w - 0.02, w * 0.56), scr, false); s.position.set(0, 0.12 + w * 0.29, -0.006); m.add(s);
  return s;
}
function shelfUnit(g, w, h, d = 0.32, mat = MAT.oakFurn, rows = 4) {
  for (const s of [-1, 1]) Bf(g, 0.03, h, d, mat, s * (w / 2 - 0.015), 0, 0);
  B(g, w, h, 0.015, mat, 0, h / 2, -d / 2 + 0.01);
  for (let i = 0; i <= rows; i++) Bf(g, w - 0.06, 0.025, d, mat, 0, i * (h - 0.03) / rows, 0);
  for (let i = 0; i < rows; i++) {
    const y = i * (h - 0.03) / rows + 0.025;
    if (i % 2 === 0) books(g, -w / 4, y, 0, w / 2 - 0.1); else { vase(g, -w / 4, y, 0, 0.7, false); books(g, w / 4, y, 0, w / 3); }
    if (i % 2 === 0) vase(g, w / 4 + 0.05, y, 0, 0.6, false);
  }
}
function armchair(g, fab, rattan = true) {
  if (rattan) {
    R(g, 0.78, 0.42, 0.78, 0.1, MAT.rattan, 0, 0.21, 0);
    R(g, 0.78, 0.5, 0.14, 0.06, MAT.rattan, 0, 0.62, -0.32);
    for (const s of [-1, 1]) R(g, 0.12, 0.25, 0.7, 0.05, MAT.rattan, s * 0.33, 0.5, 0);
    R(g, 0.58, 0.12, 0.62, 0.05, fab, 0, 0.48, 0.05);
  } else {
    R(g, 0.86, 0.45, 0.84, 0.08, fab, 0, 0.26, 0);
    R(g, 0.86, 0.55, 0.2, 0.08, fab, 0, 0.72, -0.32);
    for (const s of [-1, 1]) R(g, 0.16, 0.3, 0.8, 0.07, fab, s * 0.35, 0.6, 0);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) Bf(g, 0.04, 0.06, 0.04, MAT.oakDark, a * 0.36, 0, b * 0.34);
  }
  cushion(g, 0.38, MAT.olive, 0, 0.66, -0.18, -0.2);
}
function coffeeTable(g, w, d, round = false) {
  if (round) { C(g, w / 2, w / 2, 0.07, MAT.oakFurn, 0, 0.38, 0, 32); for (let i = 0; i < 3; i++) { const a = i * 2.09; Bf(g, 0.09, 0.35, 0.09, MAT.oakFurn, Math.cos(a) * w / 3, 0, Math.sin(a) * w / 3); } }
  else { Bf(g, w, 0.1, d, MAT.oakFurn, 0, 0.3, 0); for (const s of [-1, 1]) Bf(g, 0.16, 0.3, d - 0.15, MAT.oakFurn, s * (w / 2 - 0.2), 0, 0); }
  books(g, -w / 5, round ? 0.415 : 0.4, 0, 0.18, 1.57);
  vase(g, w / 5, round ? 0.415 : 0.4, 0.05, 0.7);
  C(g, 0.12, 0.12, 0.03, MAT.oakDark, 0.05, round ? 0.43 : 0.415, -0.15, 16);
  C(g, 0.035, 0.035, 0.08, MAT.white, 0.05, round ? 0.48 : 0.47, -0.15, 12);
}
// lanterne hexagonale en fer forgé : verre, trois bougies, chaîne et rosace au plafond
function ironLantern(g, y, top) {
  const r = 0.17, h = 0.42, P = i => [Math.cos(i * Math.PI / 3) * r, Math.sin(i * Math.PI / 3) * r];
  for (let i = 0; i < 6; i++) {
    const [x, z] = P(i), [x2, z2] = P(i + 1);
    B(g, 0.014, h, 0.014, MAT.iron, x, y + h / 2, z);
    for (const yy of [y, y + h]) B(g, r + 0.012, 0.016, 0.016, MAT.iron, (x + x2) / 2, yy, (z + z2) / 2, -((i + 0.5) * Math.PI / 3 + Math.PI / 2));
    const gl = mesh(new THREE.PlaneGeometry(r - 0.01, h - 0.02), MAT.glass, false); gl.position.set((x + x2) / 2, y + h / 2, (z + z2) / 2); gl.rotation.y = Math.PI / 2 - (i + 0.5) * Math.PI / 3; g.add(gl);
    const b = C(g, 0.006, 0.006, 0.235, MAT.iron, x * 0.5, y + h + 0.075, z * 0.5, 6); b.rotation.set(Math.sin(i * Math.PI / 3) * -0.86, 0, Math.cos(i * Math.PI / 3) * 0.86);   // couronne
  }
  C(g, 0.05, 0.05, 0.012, MAT.iron, 0, y + 0.03, 0, 12); for (let i = 0; i < 3; i++) B(g, 2 * r, 0.01, 0.014, MAT.iron, 0, y, 0, i * Math.PI / 3);
  for (let i = 0; i < 3; i++) { const a = i * 2.094, x = Math.cos(a) * 0.055, z = Math.sin(a) * 0.055; C(g, 0.022, 0.016, 0.02, MAT.brass, x, y + 0.045, z, 10); C(g, 0.012, 0.012, 0.1, MAT.white, x, y + 0.1, z, 10); S(g, 0.013, MAT.bulb, x, y + 0.17, z, 1, 1.8, 1, 8); }
  const y0 = y + h + 0.15; S(g, 0.022, MAT.iron, 0, y0, 0);
  chain(g, 0, 0, y0, top - 0.02); C(g, 0.055, 0.04, 0.025, MAT.iron, 0, top - 0.0125, 0, 16);
}
// chaîne à maillons entre y0 et y1
function chain(g, x, z, y0, y1, mat = MAT.iron) {
  const n = Math.max(1, Math.round((y1 - y0) / 0.034)), p = (y1 - y0) / n;
  for (let i = 0; i < n; i++) { const m = mesh(new THREE.TorusGeometry(0.013, 0.003, 5, 10), mat, false); m.scale.y = p / 0.026 * 1.25; m.position.set(x, y0 + (i + 0.5) * p, z); m.rotation.y = i % 2 ? Math.PI / 2 : 0; g.add(m); }
}
function pouf(g) { C(g, 0.27, 0.27, 0.36, MAT.cognac, 0, 0.18, 0, 24); S(g, 0.27, MAT.cognac, 0, 0.36, 0, 1, 0.18, 1, 20); }
function credenza(g, w) {
  Bf(g, w, 0.68, 0.45, MAT.oakFurn, 0, 0.1, 0);
  for (const s of [-1, 1]) for (const t of [-1, 1]) Bf(g, 0.05, 0.1, 0.05, MAT.oakDark, s * (w / 2 - 0.08), 0, t * 0.16);
  const n = Math.round(w / 0.45);
  for (let i = 0; i < n; i++) { B(g, w / n - 0.04, 0.58, 0.015, MAT.rattan, -w / 2 + (i + 0.5) * w / n, 0.44, 0.23); }
  vase(g, -w / 3, 0.78, 0, 1);
  books(g, w / 4, 0.78, 0, 0.3);
  tableLamp(g, w / 2 - 0.2, 0.78, 0, 1);
}
function tvSet(g, w) {
  B(g, w, w * 0.57, 0.04, MAT.black, 0, 0, 0);
  const s = mesh(new THREE.PlaneGeometry(w - 0.03, w * 0.56), MAT.tv, false); s.position.z = 0.021; g.add(s);
}

// ---------- cuisine ----------
function baseRun(g, len, cab, sinkAt = null) {
  Bf(g, len, 0.1, 0.55, MAT.matBlack, 0, 0, -0.02);
  Bf(g, len, 0.76, 0.6, cab, 0, 0.1, 0);
  const n = Math.round(len / 0.6);
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + (i + 0.5) * len / n;
    if (sinkAt !== null && Math.abs(x - sinkAt) < 0.45) continue;
    cabinetDoor(g, len / n - 0.05, 0.68, cab, x, 0.48, 0.305, len / n / 2 - 0.1);
  }
  Bf(g, len + 0.02, 0.04, 0.64, MAT.calcaire, 0, 0.86, 0.01);
  if (sinkAt !== null) {
    Bf(g, 0.8, 0.26, 0.56, MAT.ceramic, sinkAt, 0.62, 0.04);
    const f = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.012, 8, 16, Math.PI), MAT.brass); f.position.set(sinkAt, 1.12, -0.18); f.rotation.y = Math.PI / 2; g.add(f);
    C(g, 0.012, 0.012, 0.26, MAT.brass, sinkAt, 1.0, -0.06, 8); C(g, 0.012, 0.012, 0.2, MAT.brass, sinkAt, 1.02, -0.3, 8);
  }
}
// porte de placard : cadre mouluré (montants, traverses, baguette), panneau en retrait, poignée barre en laiton
function cabinetDoor(g, w, h, mat, x, y, z, hx = w / 2 - 0.08) {
  B(g, w, h, 0.02, mat, x, y, z);
  const f = 0.06, t = 0.014, zf = z + 0.017;
  B(g, f, h, t, mat, x - w / 2 + f / 2, y, zf); B(g, f, h, t, mat, x + w / 2 - f / 2, y, zf);
  B(g, w - 2 * f, f, t, mat, x, y + h / 2 - f / 2, zf); B(g, w - 2 * f, f, t, mat, x, y - h / 2 + f / 2, zf);
  // baguette intérieure arrondie
  for (const [bx, by, bw, bh] of [[x - w / 2 + f, y, 0.012, h - 2 * f], [x + w / 2 - f, y, 0.012, h - 2 * f], [x, y + h / 2 - f, w - 2 * f, 0.012], [x, y - h / 2 + f, w - 2 * f, 0.012]]) {
    const c = C(g, 0.007, 0.007, Math.max(bw, bh), mat, bx, by, zf + 0.004, 6); if (bw > bh) c.rotation.z = Math.PI / 2;
  }
  B(g, w - 2 * f - 0.02, h - 2 * f - 0.02, 0.006, mat, x, y, z + 0.013);
  // poignée : barre et deux plots
  const hy = y + h / 2 - 0.1, bar = C(g, 0.0065, 0.0065, 0.13, MAT.brass, x + hx, hy - 0.04, z + 0.05, 10);
  for (const s of [-1, 1]) { const p = C(g, 0.005, 0.005, 0.035, MAT.brass, x + hx, hy - 0.04 + s * 0.055, z + 0.033, 8); p.rotation.x = Math.PI / 2; }
  return bar;
}
function range(g, cream = MAT.white) {
  Bf(g, 1.0, 0.86, 0.62, cream, 0, 0.04, 0.01);
  Bf(g, 1.0, 0.04, 0.64, MAT.black, 0, 0.9, 0.01);
  for (const [a, b] of [[-0.25, -0.12], [0.25, -0.12], [-0.25, 0.15], [0.25, 0.15], [0, 0.02]]) C(g, 0.08, 0.08, 0.02, MAT.matBlack, a, 0.94, b, 16);
  B(g, 0.85, 0.42, 0.02, MAT.screenOff, 0, 0.42, 0.33);
  B(g, 0.85, 0.025, 0.04, MAT.brass, 0, 0.7, 0.35);
  for (let i = 0; i < 6; i++) { const k = C(g, 0.022, 0.022, 0.03, MAT.brass, -0.4 + i * 0.16, 0.8, 0.33, 10); k.rotation.x = Math.PI / 2; }
}
function hood(g, wall) {
  const sh = new THREE.Shape([new THREE.Vector2(-0.7, 0), new THREE.Vector2(0.7, 0), new THREE.Vector2(0.38, 0.75), new THREE.Vector2(0.38, 1.2), new THREE.Vector2(-0.38, 1.2), new THREE.Vector2(-0.38, 0.75)]);
  const m = ext(g, sh, 0.6, MAT.hoodMat || (MAT.hoodMat = new THREE.MeshStandardMaterial({ ...pbr('plaster', { map: T.plaster, roughness: 0.9 }, 0.6), color: 0xe9dfcc }))); m.position.set(0, 1.62, -0.3);
  Bf(g, 1.5, 0.08, 0.66, MAT.beam, 0, 1.55, 0.02);
  // cuivres
  B(g, 1.3, 0.02, 0.02, MAT.brass, 0, 1.4, -0.26);
}
function upperShelves(g, len) {
  for (const y of [1.45, 1.85]) {
    Bf(g, len, 0.04, 0.26, MAT.oakFurn, 0, y, -0.17);
    for (let x = -len / 2 + 0.12; x < len / 2 - 0.1; x += 0.17) {
      const k = Math.abs(Math.sin(x * 13 + y * 7));
      if (k < 0.33) lathe(g, [[0, 0], [0.05, 0], [0.055, 0.16], [0.03, 0.18], [0.035, 0.2], [0, 0.2]], MAT.ceramic, 12, x, y + 0.04, -0.17);
      else if (k < 0.66) { C(g, 0.05, 0.05, 0.13, MAT.terracotta, x, y + 0.105, -0.17, 12); }
      else for (let j = 0; j < 3; j++) { const p = C(g, 0.11, 0.11, 0.012, MAT.ceramic, x, y + 0.1 + j * 0.005, -0.2, 18); p.rotation.x = 1.4; }
    }
  }
}
// casserole en cuivre pendue à une barre : crochet en S, queue percée, fond contre le mur
function hangingPan(g, x, y, z, r) {
  const t = (R0, r0, arc, px, py, pz, rx, rz = 0) => { const m = mesh(new THREE.TorusGeometry(R0, r0, 6, 14, arc), MAT.iron); m.position.set(px, py, pz); m.rotation.set(rx, Math.PI / 2, rz); g.add(m); };
  t(0.016, 0.0028, Math.PI * 1.2, x, y, z, 0, -0.3); t(0.013, 0.0028, Math.PI * 1.2, x, y - 0.029, z, 0, Math.PI - 0.3);
  B(g, 0.02, 0.15, 0.006, MAT.brass, x, y - 0.115, z + 0.004);                                // queue
  const p = lathe(g, [[0, 0], [r - 0.006, 0], [r, 0.006], [r, 0.07], [r - 0.004, 0.07], [r - 0.004, 0.006], [0, 0.006]], MAT.copper, 28, x, y - 0.185 - r, z - 0.02);
  p.rotation.x = Math.PI / 2; 
}
function pendant(g, x, h, z, top) {
  C(g, 0.004, 0.004, top - h, MAT.black, x, (top + h) / 2 + 0.1, z, 4);
  const d = mesh(new THREE.SphereGeometry(0.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), MAT.brass); d.position.set(x, h, z); g.add(d);
  d.material = MAT.brass; const inner = mesh(new THREE.SphereGeometry(0.195, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), MAT.bulb); inner.position.set(x, h - 0.002, z); inner.material = MAT.bulb; inner.scale.y = 0.98; g.add(inner);
  inner.material = MAT.bulb;
  C(g, 0.018, 0.018, 0.17, MAT.brass, x, h + 0.105, z, 10); S(g, 0.05, MAT.bulb, x, h - 0.02, z, 1, 1, 1, 8);
}

// ---------- salle de bains ----------
function tub(g) {
  const m = lathe(g, [[0, 0.02], [0.3, 0.02], [0.37, 0.12], [0.4, 0.45], [0.42, 0.6], [0.38, 0.6], [0.36, 0.48], [0.32, 0.16], [0, 0.14]], MAT.ceramic, 40);
  m.scale.set(2.15, 1, 1);
  C(g, 0.015, 0.015, 0.95, MAT.brass, 0.98, 0.47, 0, 8);
  const sp = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 12, Math.PI), MAT.brass); sp.position.set(0.88, 0.95, 0); g.add(sp);
}
function showerZone(g, w, d) {
  // receveur zellige + paroi vitrée sur l'avant (+Z) + colonne laiton
  Bf(g, w, 0.02, d, MAT.zelligeV, 0, 0, 0);
  const gw = w * 0.62;
  const gl = mesh(new THREE.PlaneGeometry(gw, 2.0), MAT.glass, false); gl.position.set(-w / 2 + gw / 2, 1.02, d / 2); g.add(gl);
  B(g, 0.03, 2.0, 0.03, MAT.steel, -w / 2 + gw, 1.02, d / 2);
  B(g, gw, 0.03, 0.03, MAT.steel, -w / 2 + gw / 2, 2.02, d / 2);
  C(g, 0.012, 0.012, 2.15, MAT.brass, -w / 2 + 0.25, 1.07, -d / 2 + 0.06, 8);
  B(g, 0.02, 0.02, 0.35, MAT.brass, -w / 2 + 0.25, 2.15, -d / 2 + 0.23);
  C(g, 0.14, 0.14, 0.015, MAT.brass, -w / 2 + 0.25, 2.13, -d / 2 + 0.4, 18);
  B(g, 0.4, 0.08, 0.1, MAT.calcaire, w / 2 - 0.4, 1.1, -d / 2 + 0.06);
}
function vanity(g, len, n) {
  Bf(g, len, 0.55, 0.5, MAT.oakFurn, 0, 0.3, 0);
  for (let i = 0; i < n * 2; i++) { const x = -len / 2 + (i + 0.5) * len / (n * 2); B(g, len / (n * 2) - 0.04, 0.45, 0.015, MAT.oakFurn, x, 0.58, 0.255); knob(g, x, 0.7, 0.27); }
  Bf(g, len + 0.02, 0.04, 0.52, MAT.calcaire, 0, 0.85, 0);
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? 0 : (i ? 1 : -1) * len / 4;
    lathe(g, [[0, 0], [0.12, 0], [0.19, 0.06], [0.2, 0.14], [0.18, 0.14], [0.17, 0.07], [0, 0.03]], MAT.ceramic, 24, x, 0.89, 0.03);
    C(g, 0.012, 0.012, 0.18, MAT.brass, x, 1.25, -0.2, 8).rotation.x = Math.PI / 2;
    const mir = mesh(new THREE.ShapeGeometry(archShape(0.55, 0.85, 0.275), 16), MAT.mirror, false); mir.position.set(x, 1.32, -0.24); g.add(mir);
    const fr = mesh(new THREE.ExtrudeGeometry(Object.assign(archShape(0.6, 0.9, 0.3), { holes: [] }), { depth: 0.015, bevelEnabled: false }), MAT.brass); fr.position.set(x, 1.295, -0.255); fr.scale.set(1, 1, 1); g.add(fr);
    mir.position.z = -0.235;
  }
  model(g, 'potted_plant_04', { x: len / 2 - 0.15, y: 0.89, z: 0.05 });
}
function toilet(g) {
  const b = lathe(g, [[0, 0], [0.16, 0], [0.2, 0.25], [0.21, 0.4], [0, 0.4]], MAT.ceramic, 24); b.scale.set(1, 1, 1.3); b.position.z = 0.08;
  Bf(g, 0.4, 0.38, 0.18, MAT.ceramic, 0, 0.4, -0.2);
  R(g, 0.4, 0.03, 0.48, 0.015, MAT.oakFurn, 0, 0.41, 0.06);
}
// serviette pliée sur une barre : deux pans qui tombent, plis verticaux légers
export function hungTowel(g, x, y, z, w, L, mat) {
  const geo = clothGeo(14, 16, (u, v) => { const s = (v - 0.5) * 2, a = Math.abs(s), px = (u - 0.5) * w, k = Math.min(1, a / 0.12), zz = Math.sign(s) * (0.014 * Math.sin(k * Math.PI / 2) + 0.006 * a * (1 + Math.sin(px * 40 + s * 2))); return [x + px * (1 - 0.03 * a), y + 0.018 - (a < 0.12 ? 0.012 * k * k : 0.012 + (a - 0.12) * L * (s > 0 ? 1 : 0.8)), z + zz, u * w, v * L * 2]; });
  const m = mesh(geo, mat); g.add(m); return m;
}
function towelLadder(g) { for (const s of [-1, 1]) { const p = B(g, 0.03, 1.7, 0.03, MAT.oakFurn, s * 0.22, 0.85, 0); p.rotation.x = -0.12; } for (let i = 0; i < 5; i++) B(g, 0.44, 0.02, 0.02, MAT.oakFurn, 0, 0.3 + i * 0.32, -Math.tan(0.12) * (0.3 + i * 0.32 - 0.85)); hungTowel(g, 0, 0.94, 0, 0.36, 0.42, MAT.linenW); hungTowel(g, 0, 1.58, -0.088, 0.34, 0.36, MAT.cloth[1]); }

// ---------- gym ----------
function powerRack(g) {
  for (const [a, b] of [[-0.6, -0.55], [0.6, -0.55], [-0.6, 0.55], [0.6, 0.55]]) Bf(g, 0.07, 2.25, 0.07, MAT.black, a, 0, b);
  for (const b of [-0.55, 0.55]) Bf(g, 1.27, 0.07, 0.07, MAT.black, 0, 2.2, b);
  for (const a of [-0.6, 0.6]) Bf(g, 0.07, 0.07, 1.17, MAT.black, a, 2.2, 0);
  const bar = C(g, 0.015, 0.015, 2.1, MAT.chrome, 0, 1.4, 0.55, 10); bar.rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const p = C(g, 0.22 - i * 0.04, 0.22 - i * 0.04, 0.04, MAT.black, s * (0.8 + i * 0.05), 1.4, 0.55, 24); p.rotation.z = Math.PI / 2; }
  Bf(g, 1.4, 0.04, 1.4, MAT.rubber, 0, 0, 0);
}
function weightBench(g) {
  Bf(g, 0.06, 0.4, 1.1, MAT.black, 0, 0, 0);
  R(g, 0.3, 0.07, 1.2, 0.03, MAT.matBlack, 0, 0.44, 0);
}
function dumbbells(g, w) {
  for (const y of [0.35, 0.75]) { Bf(g, w, 0.04, 0.35, MAT.black, 0, y, 0); }
  for (const s of [-1, 1]) Bf(g, 0.05, 0.8, 0.05, MAT.black, s * (w / 2 - 0.03), 0, 0);
  for (let i = 0; i < 6; i++) for (const [y, sc] of [[0.42, 1], [0.82, 0.8]]) {
    const x = -w / 2 + 0.15 + i * (w - 0.3) / 5;
    for (const s of [-1, 1]) C(g, 0.05 * sc, 0.05 * sc, 0.06, MAT.black, x, y, s * 0.09, 6).rotation.x = Math.PI / 2;
    C(g, 0.015, 0.015, 0.14, MAT.chrome, x, y, 0, 6).rotation.x = Math.PI / 2;
  }
}
function treadmill(g) {
  Bf(g, 0.8, 0.2, 1.9, MAT.black, 0, 0, 0);
  Bf(g, 0.55, 0.01, 1.6, MAT.matBlack, 0, 0.2, 0.05);
  for (const s of [-1, 1]) { const p = B(g, 0.05, 1.2, 0.05, MAT.black, s * 0.35, 0.75, 0.85); p.rotation.x = -0.2; }
  B(g, 0.7, 0.3, 0.1, MAT.black, 0, 1.35, 0.98).rotation.x = -0.5;
}
function rower(g) {
  Bf(g, 0.08, 0.06, 2.3, MAT.chrome, 0, 0.3, 0); for (const s of [-1, 1]) Bf(g, 0.05, 0.3, 0.05, MAT.black, 0, 0.02, s * 1.1); Bf(g, 0.1, 0.04, 0.2, MAT.black, 0, 0.35, -0.3);
  for (const s of [-1, 1]) Bf(g, 0.5, 0.06, 0.06, MAT.black, 0, 0, s * 1.1);
  const fw = C(g, 0.26, 0.26, 0.14, MAT.black, 0, 0.5, 1.0, 24); fw.rotation.z = Math.PI / 2;
  R(g, 0.3, 0.07, 0.3, 0.03, MAT.matBlack, 0, 0.4, -0.3);
  B(g, 0.12, 0.6, 0.1, MAT.black, 0, 0.75, 0.95);
}

// ---------- véhicules ----------
// pneu arrondi à crampons + jante
function atvWheel(g, x, y, z, r, w) {
  const t = new THREE.Group(); t.position.set(x, y, z); t.rotation.z = Math.PI / 2; g.add(t); const h = w / 2;
  lathe(t, [[r * 0.5, -h * 0.8], [r * 0.72, -h], [r * 0.9, -h * 0.92], [r, -h * 0.6], [r * 1.0, 0], [r, h * 0.6], [r * 0.9, h * 0.92], [r * 0.72, h], [r * 0.5, h * 0.8], [r * 0.5, -h * 0.8]], MAT.tire, 28, 0, 0, 0);
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; for (const s of [-1, 1]) { const b = B(t, 0.03, w * 0.42, 0.045, MAT.tire, Math.cos(a + s * 0.1) * r * 0.985, s * w * 0.25, -Math.sin(a + s * 0.1) * r * 0.985); b.rotation.y = a + s * 0.1; } }
  lathe(t, [[0, h * 0.3], [r * 0.2, h * 0.35], [r * 0.42, h * 0.55], [r * 0.52, h * 0.82], [r * 0.54, h * 0.8], [r * 0.5, -h * 0.8], [0, -h * 0.5]], MAT.rim, 24, 0, 0, 0);
}
// carrosserie arrondie : profil (z, y) extrudé en largeur puis biseauté
function shell(g, pts, w, mat, bev = 0.03) {
  const sh = new THREE.Shape(); sh.moveTo(...pts[0]); sh.splineThru(pts.slice(1).map(p => new THREE.Vector2(...p)));
  const m = mesh(new THREE.ExtrudeGeometry(sh, { depth: w - 2 * bev, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 4, curveSegments: 20 }), mat);
  m.rotation.y = -Math.PI / 2; m.position.x = w / 2 - bev; g.add(m); return m;
}
// quad sportif (repli de quad.glb) : garde-boue galbés, selle, réservoir, triangles de suspension, amortisseurs
function quad(g) {
  const red = MAT.quadRed || (MAT.quadRed = new THREE.MeshPhysicalMaterial({ color: 0x9c1410, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 }));
  for (const x of [-0.42, 0.42]) { atvWheel(g, x, 0.27, 0.62, 0.27, 0.18); atvWheel(g, x, 0.26, -0.6, 0.26, 0.26); }
  R(g, 0.26, 0.34, 1.15, 0.07, MAT.matBlack, 0, 0.42, 0.02);                                              // moteur et cadre
  { const a = C(g, 0.025, 0.025, 0.7, MAT.steel, 0, 0.26, -0.6, 10); a.rotation.z = Math.PI / 2; const r = R(g, 0.09, 0.08, 0.5, 0.03, MAT.steel, 0, 0.29, -0.42); r.rotation.x = -0.1; }
  for (const s of [-1, 1]) {
    for (const y of [0.25, 0.36]) { const b = C(g, 0.013, 0.013, 0.34, MAT.steel, s * 0.22, y + 0.01, 0.62, 8); b.rotation.z = Math.PI / 2 - s * 0.08; }
    const d = C(g, 0.028, 0.028, 0.34, MAT.brass, s * 0.21, 0.47, 0.6, 12); d.rotation.z = s * 0.42;       // amortisseur
    const f = shell(g, [[0.34, 0.6], [0.45, 0.68], [0.64, 0.7], [0.84, 0.62], [0.92, 0.52], [0.84, 0.56], [0.64, 0.64], [0.46, 0.62], [0.34, 0.6]], 0.24, red, 0.012); f.position.x += s * 0.36; f.rotation.z = -s * 0.06;
    const h = shell(g, [[-0.28, 0.62], [-0.45, 0.7], [-0.65, 0.71], [-0.88, 0.63], [-0.92, 0.6], [-0.65, 0.65], [-0.45, 0.63], [-0.28, 0.62]], 0.3, red, 0.012); h.position.x += s * 0.34; h.rotation.z = -s * 0.05;
    const fr = R(g, 0.16, 0.025, 0.62, 0.01, MAT.steel, s * 0.27, 0.3, 0.02); fr.castShadow = false;       // repose-pied
    S(g, 0.055, MAT.lightW, s * 0.11, 0.62, 0.9, 1, 0.7, 0.5, 14);
  }
  shell(g, [[0.2, 0.55], [0.3, 0.72], [0.62, 0.72], [0.92, 0.6], [0.95, 0.52], [0.7, 0.5], [0.4, 0.5], [0.2, 0.55]], 0.34, red, 0.05);   // capot
  shell(g, [[0.36, 0.6], [0.32, 0.78], [0.18, 0.84], [0.0, 0.78], [-0.05, 0.64], [0.1, 0.56], [0.36, 0.6]], 0.26, red, 0.06);           // réservoir
  shell(g, [[0.04, 0.66], [0.0, 0.77], [-0.25, 0.75], [-0.6, 0.8], [-0.8, 0.79], [-0.78, 0.7], [-0.4, 0.62], [0.04, 0.66]], 0.28, MAT.black, 0.05);   // selle
  { const c = C(g, 0.02, 0.022, 0.34, MAT.steel, 0, 0.84, 0.38, 12); c.rotation.x = -0.35; const hb = C(g, 0.013, 0.013, 0.74, MAT.steel, 0, 0.99, 0.32, 10); hb.rotation.z = Math.PI / 2; R(g, 0.18, 0.05, 0.05, 0.02, MAT.matBlack, 0, 1.0, 0.32); for (const s of [-1, 1]) { const p = C(g, 0.019, 0.019, 0.13, MAT.tire, s * 0.32, 0.99, 0.32, 12); p.rotation.z = Math.PI / 2; const l = C(g, 0.005, 0.005, 0.14, MAT.chrome, s * 0.3, 0.985, 0.37, 6); l.rotation.z = Math.PI / 2 - s * 0.15; const q = B(g, 0.012, 0.012, 0.06, MAT.chrome, s * 0.235, 0.988, 0.345); q.castShadow = false; } }
  { const e = C(g, 0.05, 0.045, 0.42, MAT.chrome, 0.16, 0.55, -0.62, 16); e.rotation.x = Math.PI / 2 - 0.12; const t = C(g, 0.018, 0.018, 0.5, MAT.chrome, 0.14, 0.48, -0.2, 10); t.rotation.x = Math.PI / 2 - 0.15; }
}
// coupé noir (repli de corvette.glb) : CarConcept, 4,44 m ; clignotants et plaques retirés à l'import
function coupeNoire(g) { modelLOD(g, 'coupe_noire', { s: 1.019, sx: 0.87 }); }
// servante d'atelier : caisse à outils posée sur un meuble roulant à tiroirs
function toolCart(g) {
  for (const a of [-1, 1]) for (const b of [-1, 1]) { const w = C(g, 0.05, 0.05, 0.03, MAT.tire, a * 0.28, 0.05, b * 0.14, 14); w.rotation.z = Math.PI / 2; }
  R(g, 0.7, 0.68, 0.42, 0.015, MAT.cartRed || (MAT.cartRed = new THREE.MeshStandardMaterial({ color: 0x8e1712, roughness: 0.4, metalness: 0.2 })), 0, 0.44, 0);
  for (let i = 0; i < 4; i++) { const h = i < 3 ? 0.13 : 0.2, y = 0.7 - i * 0.145 - (i === 3 ? 0.035 : 0); B(g, 0.64, h, 0.012, MAT.cartRed, 0, y, 0.213); B(g, 0.56, 0.018, 0.02, MAT.chrome, 0, y + h / 2 - 0.02, 0.226); }
  model(g, 'metal_tool_chest', { x: 0.027, y: 0.78 });
}
// râtelier à pneus : deux lisses en acier, quatre pneus debout
function tyreRack(g) {
  for (const s of [-1, 1]) { for (const z of [-0.2, 0.2]) Bf(g, 0.03, 0.34, 0.03, MAT.steel, s * 0.52, 0, z); B(g, 0.03, 0.03, 0.4, MAT.steel, s * 0.52, 0.2, 0); }
  for (const z of [-0.2, 0.2]) { const b = C(g, 0.014, 0.014, 1.04, MAT.steel, 0, 0.2, z, 10); b.rotation.z = Math.PI / 2; }
  for (let i = 0; i < 4; i++) modelInst(g, 'old_tyre', { x: -0.36 + i * 0.24, y: 0.42, ry: Math.PI / 2 });
}
function garageShelves(g) {
  model(g, 'steel_frame_shelves_03', { x: -0.13 }); model(g, 'metal_toolbox', { x: 0.25, y: 1.1 }); model(g, 'metal_jerrycan', { x: 0.75, y: 0.665, s: 0.86 });
  const bx = (x, y, z, w, h, d, ry) => { const b = Bf(g, w, h, d, MAT.cardboard, x, y, z); b.rotation.y = ry; };
  bx(0.3, 1.755, 0, 0.5, 0.32, 0.38, 0.05); bx(0.85, 1.755, 0.02, 0.36, 0.24, 0.3, -0.1); bx(-0.85, 1.325, 0, 0.45, 0.3, 0.36, 0.04); bx(-0.35, 1.325, 0.02, 0.3, 0.2, 0.28, -0.12); bx(0.6, 2.305, 0, 0.55, 0.26, 0.4, -0.04);
  for (let i = 0; i < 3; i++) { C(g, 0.075, 0.075, 0.17, [MAT.white, MAT.olive_drab, MAT.steel][i], 0.72 + i * 0.18, 1.185, 0.02, 18); }   // pots de peinture
  modelInst(g, 'wicker_basket_01', { x: -0.55, y: 0.665, s: 1.1 });
}
// outil pendu au panneau perforé par un crochet (clés, tournevis, marteaux, pinces)
function wallTool(g, x, y, z, i) {
  const h = C(g, 0.004, 0.004, 0.05, MAT.chrome, x, y, z + 0.025, 6); h.rotation.x = Math.PI / 2; C(g, 0.004, 0.004, 0.02, MAT.chrome, x, y + 0.01, z + 0.05, 6);
  const zz = z + 0.03, L = 0.2 + (i % 3) * 0.05;
  if (i % 3 === 0) {         // clé mixte
    B(g, 0.02, L, 0.007, MAT.chrome, x, y - L / 2 - 0.015, zz);
    for (const yy of [y - 0.004, y - L - 0.03]) { const t = mesh(new THREE.TorusGeometry(0.018, 0.007, 6, 14, yy < y - 0.1 ? 4.6 : 6.28), MAT.chrome); t.position.set(x, yy, zz); t.rotation.z = 2.4; g.add(t); }
  } else if (i % 3 === 1) {  // marteau : tête sur le crochet
    B(g, 0.11, 0.032, 0.032, MAT.steel, x, y - 0.02, zz + 0.01); C(g, 0.012, 0.015, L + 0.05, MAT.oakFurn, x, y - 0.03 - L / 2, zz + 0.01, 8);
  } else {                   // pince à manches rouges
    for (const s of [-1, 1]) { const a = C(g, 0.009, 0.008, L * 0.7, MAT.red, x + s * 0.022, y - L * 0.35, zz, 8); a.rotation.z = s * 0.12; }
    B(g, 0.03, 0.03, 0.014, MAT.steel, x, y - L * 0.7 - 0.01, zz); C(g, 0.013, 0.004, 0.06, MAT.steel, x, y - L * 0.7 - 0.05, zz, 8); C(g, 0.003, 0.003, 0.06, MAT.steel, x, y - 0.002, zz, 4).rotation.z = Math.PI / 2;
  }
}
function workbench(g) {
  Bf(g, 2.4, 0.06, 0.7, MAT.oakFurn, 0, 0.9, 0);
  for (const s of [-1, 1]) for (const t of [-1, 1]) Bf(g, 0.07, 0.9, 0.07, MAT.oakDark, s * 1.1, 0, t * 0.28);
  Bf(g, 2.3, 0.03, 0.6, MAT.oakDark, 0, 0.2, 0);
  const pb = mesh(uvBox(new THREE.BoxGeometry(2.4, 1.0, 0.02), 2.4, 1.0, 0.02), MAT.peg); pb.position.set(0, 1.55, -0.34); g.add(pb);
  for (let i = 0; i < 9; i++) wallTool(g, -1.0 + i * 0.25, 1.83, -0.33, i);
  model(g, 'metal_toolbox', { x: -0.8, y: 0.96, ry: 0.15 }); model(g, 'bench_vice_01', { x: 0.75, y: 0.962, z: 0.14, s: 1.2 });
}
function metalShelving(g, w, h, boxMats) {
  for (const s of [-1, 1]) for (const t of [-1, 1]) Bf(g, 0.04, h, 0.04, MAT.steel, s * (w / 2 - 0.02), 0, t * 0.22);
  for (let i = 0; i < 4; i++) {
    const y = 0.1 + i * (h - 0.15) / 3;
    Bf(g, w, 0.03, 0.48, MAT.steel, 0, y, 0);
    for (let k = 0; k < Math.floor(w / 0.42); k++) { const m = boxMats[(i + k) % boxMats.length]; Bf(g, 0.36, 0.25 + ((i + k) % 2) * 0.08, 0.38, m, -w / 2 + 0.24 + k * 0.42, y + 0.03, 0); }
  }
}

// ---------- sous-sol ----------
function rifle(g, x, y, z, long = true) {
  const r = new THREE.Group(); r.position.set(x, y, z); g.add(r);
  const L = long ? 1.05 : 0.9;
  B(r, 0.04, 0.32, 0.05, MAT.gunWood, 0, 0.16, 0).rotation.x = 0.06;              // crosse
  B(r, 0.05, 0.34, 0.06, MAT.gunMetal, 0, 0.47, 0.01);                              // boîtier
  B(r, 0.035, 0.12, 0.05, MAT.gunMetal, 0, 0.5, 0.06);                              // chargeur
  B(r, 0.04, 0.22, 0.05, MAT.gunWood, 0, 0.75, 0.0);                                // garde-main
  C(r, 0.012, 0.012, L - 0.6, MAT.gunMetal, 0, 0.6 + (L - 0.6) / 2 + 0.25, 0, 8);   // canon
  C(r, 0.017, 0.017, 0.12, MAT.gunMetal, 0, 0.7, -0.035, 8);                         // lunette
}
function pistol(g, x, y, z) {
  const p = new THREE.Group(); p.position.set(x, y, z); g.add(p);
  B(p, 0.2, 0.04, 0.035, MAT.gunMetal, 0, 0.06, 0);
  const gr = B(p, 0.035, 0.1, 0.03, MAT.black, -0.07, 0.0, 0); gr.rotation.z = -0.25;
}
function gunWall(g) {
  B(g, 2.6, 1.7, 0.04, MAT.oakDark, 0, 1.35, -0.02);
  Bf(g, 2.5, 0.06, 0.16, MAT.oakFurn, 0, 0.5, 0.06);
  B(g, 2.5, 0.06, 0.06, MAT.oakFurn, 0, 1.75, 0.05);
  for (let i = 0; i < 8; i++) rifle(g, -1.1 + i * 0.315, 0.56, 0.06, i % 3 !== 1);
  B(g, 2.5, 0.35, 0.02, MAT.peg, 0, 2.0, 0.0);
  for (let i = 0; i < 5; i++) pistol(g, -0.9 + i * 0.45, 2.0, 0.04);
  for (let i = 0; i < 3; i++) Bf(g, 0.3, 0.16, 0.2, MAT.olive_drab, -0.6 + i * 0.6, 0.0, 0.1);
}
function secDesk(g) {
  desk(g, 2.2, 0.75, MAT.oakFurn);
  B(g, 0.45, 0.02, 0.15, MAT.black, 0, 0.768, 0.1);
  for (let i = 0; i < 4; i++) {
    const x = (i % 2 ? 0.36 : -0.36), y = i < 2 ? 1.22 : 1.65;
    B(g, 0.7, 0.42, 0.03, MAT.black, x, y, -0.3);
    const s = mesh(new THREE.PlaneGeometry(0.67, 0.38), MAT.screenOff, false); s.position.set(x, y, -0.281); s.userData.keep = true; g.add(s); FX.screens.push(s);
  }
  B(g, 0.06, 1.0, 0.04, MAT.steel, 0, 1.27, -0.345); for (const y of [1.22, 1.65]) B(g, 1.2, 0.05, 0.03, MAT.steel, 0, y, -0.33);
  Bf(g, 0.3, 0.12, 0.22, MAT.olive_drab, 0.85, 0.77, -0.1);
  C(g, 0.006, 0.006, 0.35, MAT.black, 0.95, 1.06, -0.15, 4);
  B(g, 0.08, 0.008, 0.02, MAT.led, 0.75, 0.85, 0.02);
}
function bunk(g) {
  for (const [a, b] of [[-0.48, -1.0], [0.48, -1.0], [-0.48, 1.0], [0.48, 1.0]]) Bf(g, 0.05, 1.75, 0.05, MAT.steel, a, 0, b);
  for (const y of [0.35, 1.3]) { Bf(g, 1.0, 0.05, 2.05, MAT.steel, 0, y, 0); R(g, 0.9, 0.14, 1.95, 0.04, MAT.white, 0, y + 0.12, 0); R(g, 0.92, 0.05, 1.3, 0.02, MAT.olive_drab, 0, y + 0.21, 0.3); R(g, 0.5, 0.1, 0.32, 0.04, MAT.linenW, 0, y + 0.24, -0.75); }
  for (let i = 0; i < 4; i++) B(g, 0.03, 0.025, 0.34, MAT.steel, 0.5, 0.45 + i * 0.25, 0.83);
}
function supplies(g) {
  metalShelving(g, 2.4, 1.9, [MAT.cardboard, MAT.olive_drab, MAT.cardboard]);
  const bg = new THREE.CylinderGeometry(0.045, 0.045, 0.3, 10);
  const ms = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) ms.push(new THREE.Matrix4().makeTranslation(-1.1 + i * 0.1, 0.28, -0.15 + j * 0.065));
  const im = new THREE.InstancedMesh(bg, MAT.waterBottle, ms.length); ms.forEach((m, i) => im.setMatrixAt(i, m)); im.userData.keep = true; g.add(im);
  const im2 = im.clone(); im2.position.x = 0.5; im2.userData.keep = true; g.add(im2);
}
function medkit(g) { B(g, 0.4, 0.3, 0.14, MAT.red, 0, 1.5, 0.07); B(g, 0.2, 0.05, 0.01, MAT.white, 0, 1.5, 0.145); B(g, 0.05, 0.2, 0.01, MAT.white, 0, 1.5, 0.145); }

// ---------- cheminée du salon ----------
function fireplace(g, wallMat) {
  const H = under(3.5) - 0.05, w = 2.4;
  const sh = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(w / 2, H), new THREE.Vector2(-w / 2, H)]);
  const hole = new THREE.Path(); hole.moveTo(-0.6, 0.38); hole.lineTo(0.6, 0.38); hole.lineTo(0.6, 0.95); hole.absarc(0, 0.95, 0.6, 0, Math.PI, false); hole.lineTo(-0.6, 0.38);
  sh.holes.push(hole);
  const m = ext(g, sh, 0.7, [MAT.stoneIn, MAT.stoneIn]); m.position.z = -0.35;
  Bf(g, 1.2, 1.17, 0.1, MAT.soot, 0, 0.38, -0.3);
  for (const s of [-1, 1]) Bf(g, 0.05, 1.17, 0.6, MAT.soot, s * 0.58, 0.38, -0.05);
  Bf(g, 1.2, 0.02, 0.62, MAT.soot, 0, 0.38, -0.05);
  Bf(g, 2.9, 0.38, 0.6, MAT.calcaire, 0, 0, 0.55);
  Bf(g, 2.7, 0.22, 0.34, MAT.beam, 0, 1.7, 0.42);
  painting(g, 1.0, 0.75, MAT.paint1, 0, 2.45, 0.37);
  for (const s of [-1, 1]) { C(g, 0.04, 0.06, 0.3, MAT.iron, s * 1.05, 2.07, 0.45, 8); C(g, 0.02, 0.02, 0.22, MAT.white, s * 1.05, 2.33, 0.45, 8); }
  vase(g, 0.75, 1.92, 0.45, 0.9);
  for (let i = 0; i < 5; i++) { const lg = C(g, 0.06, 0.06, 0.8, MAT.gunWood, -1.15 + (i % 2) * 0.12, 0.44 + Math.floor(i / 2) * 0.12, 0.65 + (i % 2) * 0.12, 8); lg.rotation.z = Math.PI / 2; lg.scale.set(1, 0.45, 1); }
}
function fire(p, x, y, z) {
  const f = new THREE.Group(); f.position.set(x, y, z); f.userData.keep = true; p.add(f);
  for (let i = 0; i < 3; i++) { const l = C(f, 0.06, 0.07, 0.7, MAT.ember, -0.15 + i * 0.15, 0.06, 0, 8); l.rotation.z = Math.PI / 2 + (i - 1) * 0.3; l.rotation.y = 0.4 * (i - 1); }
  for (let i = 0; i < 7; i++) {
    const c = mesh(new THREE.ConeGeometry(0.09, 0.45, 8), i % 2 ? MAT.fireCore : MAT.fire, false);
    c.position.set(-0.25 + i * 0.085, 0.25, (i % 3 - 1) * 0.06); f.add(c); FX.flames.push(c);
  }
  return f;
}

// ---------- ameublement par pièce ----------
export function buildFurniture(G) {
  const lvG = { '-1': G.ss, 0: G.rdc, 1: G.et };
  for (const r of ROOMS) { r.fg = new THREE.Group(); r.fg.name = 'meubles-' + r.id; lvG[r.lv].add(r.fg); }
  const M = id => ROOM[id].mats;
  const fab = id => M(id).fabric, acc = id => M(id).accent;
  MAT.cabinet = new THREE.MeshStandardMaterial({ ...pbr('veneer', { map: T.lambris, roughness: 0.6 }), color: 0xa7b496, envMapIntensity: 0.6 });

  // ===== SALON =====
  item('salon', 'cheminee', 16.65, 3.5, 270, g => fireplace(g, MAT.stoneIn), { fixed: true });
  { const g = ROOM.salon.fg.children[ROOM.salon.fg.children.length - 1]; fire(g, 0, 0.4, -0.05); FX.firePos = [16.3, 3.5, 0.8]; }
  item('salon', 'canape-angle', 11.42, 3.35, 90, g => { sofa(g, 3.0, fab('salon'), MAT.oakDark, 0, 0, 0, 0.92, 'L'); sofa(g, 2.2, fab('salon'), MAT.oakDark, 2.0, 1.57, -90, 0.92, 'R'); Bf(g, 0.92, 0.12, 0.92, MAT.oakDark, 2.0, 0.04, 0); R(g, 0.9, 0.28, 0.88, 0.06, fab('salon'), 2.0, 0.3, 0); R(g, 0.22, 0.55, 0.9, 0.08, fab('salon'), 2.35, 0.62, 0); R(g, 0.9, 0.55, 0.22, 0.08, fab('salon'), 2.0, 0.62, -0.35); plaid(g, 0.9, 0.85, 0.02, MAT.knit); cushion(g, 0.45, MAT.cognac, -1.0, 0.75, -0.18, -0.3); cushion(g, 0.45, MAT.olive, 1.0, 0.75, -0.18, -0.3); cushion(g, 0.42, MAT.linenB, 2.25, 0.75, 1.2, -0.3).rotation.y = Math.PI / 2; });
  item('salon', 'tapis', 13.3, 3.4, 0, g => rug(g, 3.6, 3.0));
  item('salon', 'table-basse', 13.4, 3.4, 90, g => { coffeeTable(g, 1.5, 0.95); model(g, 'wooden_bowl_01', { x: 0.35, y: 0.4, z: 0.15 }); });
  item('salon', 'pouf', 15.05, 2.6, 0, pouf); item('salon', 'pouf', 15.05, 4.3, 0, pouf);
  item('salon', 'fauteuil', 14.7, 0.95, 205, g => model(g, 'ArmChair_01'));
  item('salon', 'lustre', 12.5, 3.5, 0, g => { chain(g, 0, 0, 4.0, 5.42, MAT.brass); model(g, 'Chandelier_03', { y: 4.02 }); }, { fixed: true });
  item('salon', 'pendule', 16.25, 3.5, 270, g => { model(g, 'mantel_clock_01', { y: 1.92, s: 1.2 }); model(g, 'brass_vase_01', { x: -0.95, y: 1.92, s: 0.55 }); }, { fixed: true });
  item('salon', 'panier', 15.75, 1.75, 20, g => model(g, 'wicker_basket_01', { s: 1.4 }));
  item('salon', 'buffet', 15.0, 6.66, 0, g => { model(g, 'WoodenTable_03'); model(g, 'ceramic_vase_01', { x: -0.45, y: 0.83 }); model(g, 'ceramic_vase_04', { x: -0.2, y: 0.83 }); modelInst(g, 'book_encyclopedia_set_01', { x: 0.2, y: 0.83, s: 0.45 }); tableLamp(g, 0.5, 0.83, 0, 1); });
  item('salon', 'lampadaire', 10.95, 5.95, 0, g => floorLamp(g, 0, 0));
  item('salon', 'olivier-pot', 8.6, 0.65, 0, olivePot(1.0));
  item('salon', 'olivier-pot', 16.3, 0.7, 0, olivePot(0.85));
  item('salon', 'console', 8.3, 5.6, 90, g => { Bf(g, 1.2, 0.05, 0.35, MAT.oakFurn, 0, 0.78, 0); for (const s of [-1, 1]) Bf(g, 0.05, 0.78, 0.3, MAT.oakFurn, s * 0.55, 0, 0); vase(g, -0.3, 0.83, 0, 1.1); books(g, 0.3, 0.83, 0, 0.25); painting(g, 0.9, 0.7, MAT.paint3, 0, 1.6, -0.15); });
  FX.lamps.push([10.95, 5.95, 1.5], [12.6, 3.4, 2.6]);

  // ===== CUISINE =====
  item('cuisine', 'meubles-ouest', 0.4, 3.5, 90, g => {
    baseRun(g, 2.5, MAT.cabinet); g.children.forEach(c => c.position.x -= 1.85);
    const r2 = new THREE.Group(); r2.position.x = 1.85; g.add(r2); baseRun(r2, 2.5, MAT.cabinet);
    range(g); hood(g, M('cuisine').wall);
    const u1 = new THREE.Group(); u1.position.set(-1.85, 0, 0); g.add(u1); upperShelves(u1, 2.3);
    const u2 = new THREE.Group(); u2.position.set(1.85, 0, 0); g.add(u2); upperShelves(u2, 2.3);
    B(g, 1.8, 0.02, 0.02, MAT.brass, 0, 1.3, -0.27);
    for (const s of [-1, 0, 1]) B(g, 0.02, 0.05, 0.05, MAT.brass, s * 0.88, 1.3, -0.285);          // pattes de la barre
    for (let i = 0; i < 5; i++) hangingPan(g, -0.72 + i * 0.36, 1.3, -0.27, 0.075 + (i % 3) * 0.014);
    // crédence zellige
    B(g, 6.2, 0.6, 0.01, MAT.zelligeV, 0, 1.2, -0.3).material = MAT.calcaire;
  }, { fixed: true });
  item('cuisine', 'meubles-nord', 4.8, 6.68, 0, g => { baseRun(g, 4.2, MAT.cabinet, 0); upperShelves(g, 3.6); vase(g, -1.6, 0.9, 0.05, 0.9); }, { fixed: true });
  item('cuisine', 'ilot', 3.9, 4.0, 0, g => {
    Bf(g, 2.6, 0.86, 0.9, MAT.oakFurn, 0, 0, 0);
    for (let i = 0; i < 4; i++) cabinetDoor(g, 0.6, 0.72, MAT.oakFurn, -0.975 + i * 0.65, 0.45, 0.455, 0.22);
    Bf(g, 2.9, 0.05, 1.15, MAT.calcaire, 0, 0.86, -0.05);
    model(g, 'wooden_bowl_01', { x: 0.6, y: 0.91 });
    for (let i = 0; i < 5; i++) model(g, 'lemon', { x: 0.6 + Math.cos(i * 1.3) * 0.07, y: 0.95 + (i % 2) * 0.03, z: Math.sin(i * 1.3) * 0.07, ry: i });
    vase(g, -0.7, 0.91, 0.05, 1.1);
  });
  for (let i = 0; i < 3; i++) item('cuisine', 'tabouret', 3.0 + i * 0.85, 4.95, 0, g => modelInst(g, 'wooden_stool_01', { s: 1.5 }));
  item('cuisine', 'lustre', 4.0, 1.75, 0, g => { chain(g, 0, 0, 2.44, 2.79, MAT.brass); C(g, 0.05, 0.035, 0.02, MAT.brass, 0, 2.79, 0, 16); model(g, 'Chandelier_01', { y: 2.46, s: 0.95 }); }, { fixed: true });
  item('cuisine', 'vaisselier', 7.6, 5.6, 270, g => model(g, 'painted_wooden_cabinet_02', { s: 1.0 }));
  item('cuisine', 'pichet', 6.2, 6.6, 0, g => { model(g, 'jug_01', { y: 0.9 }); model(g, 'ceramic_vase_02', { x: -0.4, y: 0.9 }); }, { fixed: true });
  item('cuisine', 'planche', 0.45, 2.3, 90, g => model(g, 'wooden_cutting_board', { y: 0.9, ry: 0.3 }), { fixed: true });
  item('cuisine', 'suspensions', 3.9, 4.0, 0, g => { pendant(g, -0.65, 2.05, 0, 2.8); pendant(g, 0.65, 2.05, 0, 2.8); }, { fixed: true });
  item('cuisine', 'table', 4.0, 1.75, 0, g => {
    Bf(g, 2.5, 0.07, 1.0, MAT.oakFurn, 0, 0.72, 0);
    for (const s of [-1, 1]) { Bf(g, 0.1, 0.72, 0.1, MAT.oakFurn, s * 1.1, 0, 0.38); Bf(g, 0.1, 0.72, 0.1, MAT.oakFurn, s * 1.1, 0, -0.38); }
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) modelInst(g, 'painted_wooden_chair_02', { x: -0.8 + i * 0.8, z: s * 0.78, ry: s > 0 ? Math.PI : 0 });
    modelInst(g, 'painted_wooden_chair_02', { x: -1.6, ry: Math.PI / 2 }); modelInst(g, 'painted_wooden_chair_02', { x: 1.6, ry: -Math.PI / 2 });
    vase(g, 0, 0.79, 0, 1.2);
    for (const x of [-0.6, 0.6]) { C(g, 0.03, 0.04, 0.2, MAT.brass, x, 0.89, 0, 10); C(g, 0.012, 0.012, 0.2, MAT.white, x, 1.08, 0, 8); }
  });
  FX.lamps.push([3.9, 4.0, 2.0]);

  // ===== CELLIER / WC / ENTRÉE =====
  item('cellier', 'frigo', 3.6, 10.6, 270, g => { Bf(g, 0.92, 1.8, 0.72, MAT.chrome, 0, 0, 0); B(g, 0.005, 1.7, 0.01, MAT.black, 0, 0.9, 0.365); for (const s of [-1, 1]) B(g, 0.02, 0.6, 0.03, MAT.steel, s * 0.06, 1.1, 0.39); }, { fixed: true });
  item('cellier', 'etageres', 0.35, 10.9, 90, g => metalShelving(g, 1.8, 2.0, [MAT.cardboard, MAT.terracotta, MAT.ceramic]));
  item('cellier', 'meuble-bas', 2.1, 11.7, 0, g => baseRun(g, 1.6, MAT.cabinet), { fixed: true });
  item('wc', 'wc', 5.5, 11.65, 0, toilet, { fixed: true });
  item('wc', 'lave-mains', 4.25, 9.4, 90, g => { for (const s of [-1, 1]) { B(g, 0.02, 0.18, 0.02, MAT.iron, s * 0.17, 0.71, -0.135); const c = B(g, 0.02, 0.02, 0.3, MAT.iron, s * 0.17, 0.7, -0.02); c.rotation.x = -0.6; } Bf(g, 0.45, 0.05, 0.3, MAT.calcaire, 0, 0.8, 0); lathe(g, [[0, 0], [0.12, 0], [0.16, 0.12], [0.14, 0.12], [0, 0.02]], MAT.ceramic, 20, 0, 0.85, 0); C(g, 0.01, 0.01, 0.15, MAT.brass, 0, 1.12, -0.12, 6); const m = mesh(new THREE.ShapeGeometry(archShape(0.45, 0.7, 0.225), 12), MAT.mirror, false); m.position.set(0, 1.2, -0.14); g.add(m); }, { fixed: true });
  item('wc', 'banc-vestiaire', 5.5, 7.29, 180, g => { Bf(g, 1.4, 0.05, 0.38, MAT.oakFurn, 0, 0.45, 0); for (const s of [-1, 1]) Bf(g, 0.05, 0.45, 0.34, MAT.oakFurn, s * 0.65, 0, 0); B(g, 1.4, 0.1, 0.03, MAT.oakFurn, 0, 1.7, -0.17); for (let i = 0; i < 5; i++) { C(g, 0.012, 0.012, 0.1, MAT.brass, -0.55 + i * 0.27, 1.65, -0.1, 6).rotation.x = 1.2; } R(g, 0.4, 0.7, 0.12, 0.05, MAT.cloth[4], -0.28, 1.3, -0.08); R(g, 0.38, 0.6, 0.1, 0.05, MAT.cloth[1], 0.26, 1.3, -0.08); });
  item('hall', 'console', 7.3, 10.7, 90, g => { Bf(g, 1.1, 0.05, 0.35, MAT.oakFurn, 0, 0.8, 0); for (const s of [-1, 1]) Bf(g, 0.06, 0.8, 0.3, MAT.oakFurn, s * 0.5, 0, 0); model(g, 'ceramic_vase_01', { x: -0.3, y: 0.85 }); model(g, 'wooden_bowl_01', { x: 0.25, y: 0.85, s: 0.7 }); model(g, 'ornate_mirror_01', { y: 1.15, z: -0.16, s: 1.25 }); });
  item('hall', 'lustre', 8.7, 9.6, 0, g => ironLantern(g, 2.02, 2.8), { fixed: true });
  item('hall', 'tapis', 8.6, 9.6, 90, g => rug(g, 2.4, 1.2));
  item('hall', 'plante', 7.45, 11.6, 0, g => modelInst(g, 'potted_plant_01'));
  item('couloir', 'tapis', 14.4, 7.6, 0, g => rug(g, 5.5, 0.8, MAT.knit));
  item('couloir', 'tableau', 14.4, 8.08, 0, g => painting(g, 1.1, 0.8, MAT.paint2, 0, 1.55, 0), { fixed: true });

  // ===== BUREAU =====
  item('bureau', 'bureau-pc', 17.55, 10.2, 270, g => {
    desk(g, 2.0, 0.8);
    FX.code = monitor(g, -0.33, 0.77, -0.1, 0.6, MAT.code, 0.15);
    monitor(g, 0.33, 0.77, -0.1, 0.6, MAT.cad, -0.15);
    B(g, 0.45, 0.02, 0.15, MAT.black, 0, 0.78, 0.15); B(g, 0.07, 0.02, 0.11, MAT.black, 0.35, 0.78, 0.17);
    Bf(g, 0.2, 0.42, 0.42, MAT.black, 0.72, 0, 0.05);
    tableLamp(g, -0.82, 0.77, -0.15, 0.8);
    books(g, 0.82, 0.77, -0.2, 0.2, 1.57);
  });
  item('bureau', 'fauteuil-bureau', 16.75, 10.2, 90, officeChair);
  item('bureau', 'bibliotheque', 11.42, 10.4, 90, g => { model(g, 'wooden_bookshelf_worn'); for (const y of [0.1, 0.52, 0.95, 1.38]) modelInst(g, 'book_encyclopedia_set_01', { y: y + 0.03, x: -0.25 + (y * 3 % 0.4), s: 0.9 }); model(g, 'ceramic_vase_02', { x: 0.45, y: 0.98, s: 0.7 }); model(g, 'brass_vase_01', { x: 0.45, y: 1.41, s: 0.5 }); });
  item('bureau', 'fauteuil', 12.15, 11.3, 140, g => model(g, 'mid_century_lounge_chair', { s: 0.85 }));
  item('bureau', 'lampadaire', 11.5, 11.7, 0, g => floorLamp(g, 0, 0));
  item('bureau', 'tapis', 14.6, 10.1, 0, g => rug(g, 2.8, 2.0));
  item('bureau', 'plante', 15.8, 11.6, 0, g => model(g, 'potted_plant_02'));
  item('bureau', 'tableau', 14.3, 8.32, 180, g => painting(g, 1.2, 0.85, MAT.paint1, 0, 1.6, 0), { fixed: true });
  FX.lamps.push([17.0, 10.2, 1.6]);

  // ===== SUITE PARENTALE =====
  item('chambre', 'lit-king', 22.85, 3.45, 270, g => bed(g, 1.8, fab('chambre'), MAT.linenB));
  for (const y of [1.95, 4.95]) item('chambre', 'chevet', 23.68, y, 270, chevet);
  item('chambre', 'lustre', 20.5, 3.5, 0, g => { C(g, 0.05, 0.035, 0.02, MAT.brass, 0, 2.79, 0, 16); model(g, 'Chandelier_01', { y: 2.79, s: 0.9 }); }, { fixed: true });
  item('chambre', 'banc', 21.4, 3.45, 270, g => { R(g, 1.5, 0.12, 0.42, 0.04, MAT.cognac, 0, 0.42, 0); for (const s of [-1, 1]) Bf(g, 0.05, 0.38, 0.38, MAT.oakDark, s * 0.65, 0, 0); });
  item('chambre', 'tapis', 22.0, 3.45, 90, g => rug(g, 3.0, 2.6, MAT.knit));
  item('chambre', 'ecran-tv', 17.13, 3.45, 90, g => { const t = new THREE.Group(); t.position.y = 1.45; g.add(t); tvSet(t, 1.4); Bf(g, 1.8, 0.45, 0.42, MAT.oakFurn, 0, 0.15, 0.17); for (let i = 0; i < 3; i++) B(g, 0.56, 0.38, 0.01, MAT.rattan, -0.6 + i * 0.6, 0.38, 0.385); vase(g, 0.7, 0.6, 0.15, 0.8); });
  item('chambre', 'fauteuil', 18.2, 1.25, 40, g => model(g, 'GreenChair_01'));
  item('chambre', 'lampadaire', 17.55, 0.55, 0, g => floorLamp(g, 0, 0));
  item('chambre', 'plante', 23.45, 0.6, 0, g => modelInst(g, 'potted_plant_01'));
  FX.lamps.push([23.6, 1.95, 1.0]);
  // dressing en U
  item('dressing', 'dressing-u', 19.5, 9.5, 0, g => {
    const unit = (x, z, ry, len, low) => {
      const u = new THREE.Group(); u.position.set(x, 0, z); u.rotation.y = ry; g.add(u);
      if (low) { Bf(u, len, 0.9, 0.55, MAT.oakFurn, 0, 0, 0); for (let i = 0; i < 3; i++) { B(u, len - 0.06, 0.26, 0.015, MAT.oakFurn, 0, 0.16 + i * 0.29, 0.28); knob(u, 0, 0.16 + i * 0.29, 0.3); } Bf(u, len, 0.03, 0.57, MAT.calcaire, 0, 0.9, 0); return; }
      Bf(u, len, 2.3, 0.04, MAT.oakFurn, 0, 0, -0.28);
      for (const s of [-1, 1]) Bf(u, 0.03, 2.3, 0.58, MAT.oakFurn, s * len / 2, 0, 0);
      Bf(u, len, 0.03, 0.58, MAT.oakFurn, 0, 1.95, 0);
      B(u, len - 0.05, 0.015, 0.02, MAT.ledWarm, 0, 1.93, 0.22);
      C(u, 0.012, 0.012, len - 0.05, MAT.brass, 0, 1.75, 0, 8).rotation.z = Math.PI / 2;
      for (let i = 0; i < Math.floor(len / 0.09); i++) { const h = 0.9 + (i * 7 % 5) * 0.08; B(u, 0.035, h, 0.45, MAT.cloth[i * 3 % 8], -len / 2 + 0.07 + i * 0.09, 1.72 - h / 2, 0); }
      for (let i = 0; i < Math.floor(len / 0.3); i++) { Bf(u, 0.24, 0.1, 0.3, MAT.leather, -len / 2 + 0.2 + i * 0.3, 0.02, 0.05); }
    };
    unit(-1.18, 0.25, Math.PI / 2, 3.8, false);
    unit(0.15, -2.15, 0, 1.6, true);
    unit(1.18, 1.25, -Math.PI / 2, 1.6, false);
    unit(1.18, -1.55, -Math.PI / 2, 0.9, false);
    R(g, 0.9, 0.42, 0.5, 0.06, MAT.cognac, 0.1, 0.21, 0.4);
    rug(g, 1.4, 2.4, MAT.knit, 0.05, 0.3);
  }, { fixed: true });
  // salle d'eau parentale
  item('sdbp', 'baignoire', 22.55, 11.15, 0, tub);
  item('sdbp', 'douche', 23.2, 8.0, 270, g => showerZone(g, 1.95, 1.55), { fixed: true });
  item('sdbp', 'double-vasque', 23.65, 10.05, 270, g => vanity(g, 1.6, 2), { fixed: true });
  item('sdbp', 'porte-serviettes', 21.2, 10.7, 90, towelLadder);
  item('sdbp', 'plante', 21.35, 11.65, 0, g => pot(g, 0, 0, 0.7));
  item('sdbp', 'tapis', 22.4, 10.0, 0, g => rug(g, 1.0, 0.6, MAT.linenW));

  // ===== HOME GYM =====
  item('gym', 'sol-sportif', 26.1, 3.0, 0, g => B(g, 3.9, 0.02, 5.7, MAT.rubber, 0, 0.01, 0), { fixed: true });
  item('gym', 'rack', 25.3, 4.5, 0, powerRack);
  item('gym', 'banc', 25.3, 4.4, 0, weightBench);
  item('gym', 'halteres', 27.4, 5.6, 0, g => dumbbells(g, 1.6));
  item('gym', 'miroir', 27.4, 5.97, 0, g => { const m = mesh(new THREE.PlaneGeometry(2.6, 1.6), MAT.mirror, false); m.position.set(0, 1.45, 0); g.add(m); B(g, 2.66, 1.66, 0.02, MAT.black, 0, 1.45, -0.012); }, { fixed: true });
  item('gym', 'tapis-course', 29.8, 4.2, 90, treadmill);
  item('gym', 'rameur', 29.6, 1.4, 90, rower);
  item('gym', 'sac-frappe', 27.0, 2.2, 0, g => { chain(g, 0, 0, 2.42, 3.3, MAT.chrome); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785, c = C(g, 0.004, 0.004, 0.27, MAT.chrome, Math.cos(a) * 0.08, 2.31, Math.sin(a) * 0.08, 5); c.rotation.set(-Math.sin(a) * 0.61, 0, Math.cos(a) * 0.61); } C(g, 0.18, 0.18, 1.1, MAT.black, 0, 1.65, 0, 20); }, {});
  item('gym', 'tapis-yoga', 29.0, 2.9, 90, g => B(g, 1.8, 0.01, 0.6, MAT.olive, 0, 0.005, 0));
  item('gym', 'plante', 30.5, 0.55, 0, g => model(g, 'potted_plant_02'));

  // ===== GARAGE =====
  item('garage', 'coupe-sport', -2.6, 6.6, 180, coupeNoire);
  item('garage', 'quatre-quatre', -7.4, 6.8, 180, g => model(g, 'covered_car'));
  item('garage', 'quad', -8.6, 2.0, 70, quad);
  item('garage', 'etabli', -2.4, 0.45, 180, workbench);
  item('garage', 'etageres', -9.55, 10.3, 90, garageShelves);
  item('garage', 'jerrican', -9.5, 8.85, 80, g => model(g, 'metal_jerrycan'));
  item('garage', 'caisse', -9.3, 8.0, 90, g => { model(g, 'wooden_crate_01'); });
  item('garage', 'servante', -4.25, 0.4, 180, toolCart);
  item('garage', 'pneus', -9.6, 3.9, 90, tyreRack);
  item('garage', 'echelle', -0.5, 3.4, 90, g => model(g, 'wooden_ladder', { s: 1.25 }));
  item('garage', 'extincteur', -0.35, 8.62, 270, g => model(g, 'korean_fire_extinguisher_01'));
  item('garage', 'borne', -0.12, 8.0, 270, g => { B(g, 0.3, 0.45, 0.14, MAT.white, 0, 1.2, 0); B(g, 0.12, 0.03, 0.01, MAT.led, 0, 1.35, 0.075); const c = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.015, 6, 16), MAT.black); c.position.set(0, 0.85, 0.08); g.add(c); }, { fixed: true });
  item('garage', 'reglettes', -5, 6, 0, g => { // réglettes suspendues : deux câbles jusqu'à la charpente, carter en acier
    for (const x of [-2.4, 2.4]) for (const y of [-3, 0, 3]) {
      B(g, 0.1, 0.03, 1.4, MAT.lightW, x, 2.95, y); B(g, 0.12, 0.04, 1.42, MAT.steel, x, 2.985, y);
      for (const s of [-0.55, 0.55]) { const zt = 3 + (6 - Math.abs(y + s)) * 0.3333 - 0.02; C(g, 0.004, 0.004, zt - 3, MAT.black, x, (zt + 3) / 2, y + s, 5); }
    } }, { fixed: true });

  // ===== ÉTAGE =====
  item('ch1', 'lit-140', 1.1, 3.4, 90, g => bed(g, 1.4, fab('ch1'), acc('ch1')));
  item('ch1', 'chevet', 0.33, 2.1, 90, chevet);
  item('ch1', 'bureau', 2.6, 0.42, 180, g => { desk(g, 1.2, 0.6); tableLamp(g, 0.45, 0.77, -0.1, 0.8); books(g, -0.35, 0.77, -0.15, 0.25); });
  item('ch1', 'chaise', 2.6, 1.0, 0, g => chairRush(g, 0, 0, 0));
  item('ch1', 'armoire', 3.68, 4.9, 270, g => wardrobe(g, 1.2, 2.0));
  item('ch1', 'tapis', 2.2, 3.4, 0, g => rug(g, 1.6, 2.2, acc('ch1')));
  item('ch1', 'pouf', 3.4, 2.3, 0, g => { C(g, 0.25, 0.25, 0.38, acc('ch1'), 0, 0.19, 0, 20); });
  item('ch2', 'lit-90', 6.9, 3.8, 270, g => bed(g, 0.9, fab('ch2'), acc('ch2')));
  item('ch2', 'bureau', 4.35, 2.2, 90, g => { desk(g, 1.2, 0.6); tableLamp(g, 0.45, 0.77, -0.1, 0.8); });
  item('ch2', 'chaise', 4.95, 2.2, 270, g => chairRush(g, 0, 0, 0));
  item('ch2', 'armoire', 4.75, 6.18, 0, g => wardrobe(g, 1.2, 2.0, 0.55, acc('ch2')));
  item('ch2', 'etagere', 7.85, 1.3, 270, g => shelfUnit(g, 0.8, 1.4, 0.3, MAT.oakFurn, 3));
  item('ch2', 'tapis', 5.9, 3.6, 0, g => rug(g, 1.8, 2.0, MAT.knit));
  item('ch2', 'fauteuil', 5.6, 0.85, 20, g => model(g, 'Rockingchair_01', { y: -0.1 }));
  item('ch3', 'lit-90', 1.05, 10.7, 90, g => bed(g, 0.9, fab('ch3'), acc('ch3')));
  item('ch3', 'bureau', 3.65, 10.4, 270, g => { desk(g, 1.2, 0.6); tableLamp(g, -0.45, 0.77, -0.1, 0.8); });
  item('ch3', 'chaise', 3.05, 10.4, 90, g => chairRush(g, 0, 0, 0));
  item('ch3', 'armoire', 3.3, 8.33, 180, g => wardrobe(g, 1.2, 2.0, 0.55, acc('ch3')));
  item('ch3', 'tapis', 1.9, 10.4, 0, g => rug(g, 1.4, 2.0, acc('ch3')));
  item('ch3', 'plante', 0.45, 8.45, 0, g => model(g, 'potted_plant_02', { s: 0.8 }));
  item('couloirE', 'tapis', 4.0, 7.25, 0, g => rug(g, 6.5, 0.8, MAT.knit));
  item('sdbc', 'douche', 5.4, 11.2, 0, g => showerZone(g, 2.6, 1.5), { fixed: true });
  item('sdbc', 'double-vasque', 4.38, 9.3, 90, g => vanity(g, 1.4, 2), { fixed: true });
  item('wcE', 'wc', 7.4, 11.65, 0, toilet, { fixed: true });
  item('wcE', 'lave-mains', 7.75, 8.9, 270, g => { lathe(g, [[0, 0], [0.12, 0], [0.16, 0.12], [0.14, 0.12], [0, 0.02]], MAT.ceramic, 20, 0, 0.82, 0); }, { fixed: true });
  item('mezz', 'fauteuils', 14.0, 8.0, 0, g => { model(g, 'painted_wooden_sofa', { z: -0.1, s: 0.86 }); model(g, 'round_wooden_table_01', { z: 0.95, s: 0.5 }); model(g, 'ceramic_vase_04', { z: 0.95, y: 0.5, s: 0.8 }); });
  item('mezz', 'bibliotheque', 13.95, 11.75, 0, g => { model(g, 'wooden_bookshelf_worn', { s: 0.63 }); modelInst(g, 'book_encyclopedia_set_01', { y: 0.36, s: 0.75 }); modelInst(g, 'book_encyclopedia_set_01', { y: 0.63, s: 0.75 }); });
  item('mezz', 'liseuse', 16.1, 10.9, 210, g => armchair(g, MAT.olive, false));
  item('mezz', 'lampadaire', 16.6, 11.5, 0, g => floorLamp(g, 0, 0));
  item('mezz', 'tapis', 14.0, 8.7, 0, g => rug(g, 2.6, 1.8, MAT.knit));
  item('mezz', 'plante', 8.5, 11.5, 0, g => modelInst(g, 'potted_plant_01'));
  FX.lamps.push([16.6, 11.5, 4.6]);
  item('invite', 'lit-160', 18.1, 3.2, 90, g => bed(g, 1.6, fab('invite'), MAT.linenB));
  for (const y of [2.0, 4.4]) item('invite', 'chevet', 17.38, y, 90, chevet);
  item('invite', 'commode', 23.55, 4.9, 270, g => { model(g, 'painted_wooden_cabinet'); model(g, 'ceramic_vase_02', { x: -0.35, y: 1.18 }); model(g, 'ornate_mirror_01', { y: 1.45, z: -0.27, s: 1.1 }); });
  item('invite', 'fauteuil', 22.9, 1.0, 315, g => model(g, 'GreenChair_01'));
  item('invite', 'banc', 19.55, 3.2, 90, g => { R(g, 1.3, 0.1, 0.4, 0.04, MAT.linenB, 0, 0.42, 0); for (const s of [-1, 1]) Bf(g, 0.05, 0.38, 0.36, MAT.oakDark, s * 0.55, 0, 0); });
  item('invite', 'tapis', 19.0, 3.2, 90, g => rug(g, 2.6, 2.4));
  item('palier', 'plante', 20.1, 7.0, 0, g => modelInst(g, 'potted_plant_01', { s: 0.9 }));
  item('linge', 'colonne-lavage', 17.45, 11.65, 0, g => { for (const y of [0, 0.86]) { Bf(g, 0.6, 0.85, 0.6, MAT.white, 0, y, 0); C(g, 0.2, 0.2, 0.02, MAT.screenOff, 0, y + 0.45, 0.3, 24).rotation.x = Math.PI / 2; } }, { fixed: true });
  item('linge', 'plan-pliage', 20.15, 10.3, 270, g => { baseRun(g, 1.8, MAT.cabinet); for (let i = 0; i < 4; i++) R(g, 0.35, 0.08, 0.3, 0.03, MAT.cloth[i], -0.5 + (i % 2) * 0.4, 0.94 + Math.floor(i / 2) * 0.08, 0); });
  item('linge', 'etageres', 17.35, 9.9, 90, g => metalShelving(g, 1.2, 1.8, [MAT.linenW, MAT.cloth[0], MAT.cloth[3]]));
  item('sdei', 'douche', 23.3, 11.15, 0, g => showerZone(g, 1.4, 1.6), { fixed: true });
  item('sdei', 'vasque', 20.88, 9.0, 90, g => vanity(g, 0.9, 1), { fixed: true });
  item('sdei', 'wc', 23.3, 6.85, 180, toilet, { fixed: true });

  // ===== SOUS-SOL =====
  item('cave', 'casiers', 12.6, 11.8, 0, g => wineRacks(g, 2.3, 1.15), { fixed: true });
  item('cave', 'casiers', 12.6, 9.6, 180, g => wineRacks(g, 2.3, 1.15), { fixed: true });
  item('cave', 'casiers', 13.8, 9.8, 270, g => wineRacks(g, 0.6, 1.5), { fixed: true });
  item('cave', 'casiers', 13.8, 11.65, 270, g => wineRacks(g, 0.6, 1.5), { fixed: true });
  item('cave', 'table-degustation', 12.4, 10.7, 0, g => { model(g, 'wine_barrel_01', { s: 1.2 }); model(g, 'wine_bottles_01', { x: -0.24, z: -0.12, y: 1.004, s: 0.75 }); model(g, 'wooden_candlestick', { x: -0.22, y: 1.004, z: 0.12 }); for (const s of [-1, 1]) lathe(g, [[0, 0], [0.035, 0], [0.006, 0.01], [0.006, 0.09], [0.04, 0.12], [0.045, 0.2], [0, 0.15]], MAT.glass, 14, 0.06 + s * 0.09, 1.004, 0.14); C(g, 0.012, 0.012, 0.1, MAT.white, -0.22, 1.26, 0.12, 8); S(g, 0.009, MAT.bulb, -0.22, 1.32, 0.12, 1, 1.8, 1, 6); });
  for (const x of [11.85, 12.95]) item('cave', 'tabouret', x, 10.7, x < 12.4 ? 90 : 270, g => { C(g, 0.18, 0.18, 0.05, MAT.cognac, 0, 0.75, 0, 16); for (let i = 0; i < 3; i++) { const l = B(g, 0.03, 0.75, 0.03, MAT.iron, Math.cos(i * 2.1) * 0.13, 0.37, Math.sin(i * 2.1) * 0.13); } });
  FX.always.push({ p: [12.4, 10.7, -1.0], c: 0xffb060, i: 5, d: 6 });
  item('garde', 'ratelier', 18.85, 9.6, 270, gunWall, { fixed: true });
  item('garde', 'poste-video', 16.6, 11.6, 0, secDesk, { fixed: true });
  item('garde', 'chaise', 16.6, 10.9, 180, officeChair);
  item('garde', 'couchettes', 14.58, 8.15, 0, bunk);
  item('garde', 'reserves', 16.4, 7.3, 180, supplies);
  item('garde', 'trousse-secours', 14.05, 9.6, 90, medkit, { fixed: true });
  item('garde', 'caisses', 17.6, 7.5, 0, g => { model(g, 'wooden_military_crate'); model(g, 'wooden_military_crate', { y: 0.47, ry: 0.06 }); });
  item('garde', 'radio', 16.4, 9.2, 0, g => { model(g, 'vintage_radio_transceiver', { y: 0.78, s: 0.8 }); model(g, 'medical_box', { x: -0.25, y: 0.78, z: 0.15, s: 0.6 }); }, { fixed: true });
  item('garde', 'jerrican', 15.4, 8.8, 0, g => model(g, 'metal_jerrycan'));
  item('garde', 'table', 16.4, 9.2, 0, g => { Bf(g, 1.0, 0.04, 0.7, MAT.oakFurn, 0, 0.74, 0); for (const s of [-1, 1]) for (const t of [-1, 1]) Bf(g, 0.04, 0.74, 0.04, MAT.steel, s * 0.45, 0, t * 0.3); });
  item('garde', 'led', 16.5, 9.5, 0, g => { for (const x of [-2.2, 2.2]) B(g, 0.03, 0.02, 4.6, MAT.led, x, 2.45, 0); for (const z of [-2.2, 2.2]) B(g, 4.6, 0.02, 0.03, MAT.led, 0, 2.45, z); }, { fixed: true });
  FX.always.push({ p: [16.5, 9.5, -0.6], c: 0xeef4ff, i: 9, d: 10 });
  item('sas', 'casques', 20.5, 6.92, 0, g => { B(g, 1.2, 0.06, 0.04, MAT.oakFurn, 0, 1.6, 0); for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 6, 14, Math.PI), MAT.black); c.position.set(-0.45 + i * 0.3, 1.5, 0.06); g.add(c); } });
  // pas de tir
  item('tir', 'postes', 21.6, 4.0, 270, g => {
    for (const z of [-1, 1]) { Bf(g, 1.1, 0.05, 0.6, MAT.oakFurn, z * 1.0, 1.0, -0.4); Bf(g, 1.0, 1.0, 0.04, MAT.oakFurn, z * 1.0, 0, -0.66); Bf(g, 0.3, 0.1, 0.2, MAT.black, z * 1.0 + 0.3, 1.05, -0.4); }
    Bf(g, 0.06, 2.2, 1.6, MAT.slats, 0, 0, 0.2);
    B(g, 4.0, 0.02, 0.05, MAT.led, 0, 2.4, -0.2);
  }, { fixed: true });
  item('tir', 'pare-balles', 6.35, 4.0, 90, g => { for (let i = 0; i < 4; i++) { const p = B(g, 3.9, 0.6, 0.04, MAT.steel, 0, 0.35 + i * 0.6, 0.15); p.rotation.x = -0.6; } Bf(g, 3.9, 2.5, 0.25, MAT.black, 0, 0, -0.15); }, { fixed: true });
  item('tir', 'baffles', 15, 4, 0, g => { for (let x = -7; x <= 5; x += 1.5) { const b = B(g, 0.06, 0.5, 3.9, MAT.slats, x, 2.25, 0); b.rotation.z = 0.5; } for (const y of [-1.0, 1.0]) B(g, 13, 0.02, 0.04, MAT.led, -1, 2.47, y); }, { fixed: true });
  FX.always.push({ p: [21.0, 4.0, -0.7], c: 0xeef4ff, i: 7, d: 10 }, { p: [12, 4.0, -0.7], c: 0xeef4ff, i: 5, d: 10 });
  // cibles motorisées (clic : 15 m <-> 7 m)
  for (const y of [3.0, 5.0]) {
    B(ROOM.tir.fg, 14.5, 0.04, 0.06, MAT.steel, 13.8, LVZ[-1] + 2.42, -y);
    const car = new THREE.Group(); car.userData.keep = true; ROOM.tir.fg.add(car);
    car.position.set(6.8, LVZ[-1], -y);
    B(car, 0.1, 0.06, 0.1, MAT.black, 0, 2.36, 0);
    C(car, 0.006, 0.006, 0.9, MAT.steel, 0, 1.9, 0, 4);
    const t = mesh(new THREE.PlaneGeometry(0.5, 0.5), MAT.target, false); t.position.set(0, 1.25, 0); t.rotation.y = Math.PI / 2; car.add(t);
    const st = { o: car, prop: 'x', target: 6.8, cur: 6.8, open: false, speed: 1.6 };
    ANIM.push(st);
    const toggle = () => { st.open = !st.open; st.target = st.open ? 14.3 : 6.8; };
    car.traverse(m => { if (m.isMesh) { m.userData.interact = toggle; m.userData.label = 'Cible (15 m / 7 m)'; INTER.push(m); } });
  }
  sheers(['salon', 'chambre', 'ch1', 'ch2', 'ch3', 'invite', 'gym']);
  // spots encastrés (allumés le soir avec les lampes) : cuisine entre les poutres, couloir, rampant du salon
  for (const x of [1.975, 3.875, 5.775]) for (const y of [2.0, 5.0]) spot('cuisine', x, y, 2.8);
  for (const x of [12.2, 14.2, 16.2]) spot('couloir', x, 7.6, 2.8);
  for (const x of [9.6, 12.5, 15.4]) spot('salon', x, 1.6, under(1.6));
  return { items: ITEMS };
}

// voilages : deux pans de lin de part et d'autre de la baie, plis verticaux, tringle en fer (embouts, supports, anneaux), tombant au sol
const SHORT = new Set(['ch1|x|0|2']);            // bureau sous la fenêtre : rideau arrêté au-dessus du plateau
function curtainGeo(w, h, seed) {
  const folds = Math.max(4, Math.round(w / 0.075)), nu = folds * 6, nv = 7, geo = new THREE.PlaneGeometry(1, 1, nu, nv), p = geo.attributes.position, uv = geo.attributes.uv, col = [];
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i), v = 1 - uv.getY(i), ph = u * folds * Math.PI * 2 + 0.5 * Math.sin(u * 7 + seed) * v;     // v = 0 en haut
    const amp = 0.022 + 0.016 * v + 0.006 * Math.sin(u * 5 + seed * 3), z = amp * Math.sin(ph) + 0.01 * v * Math.sin(u * 4 + seed);
    const pinch = 1 - 0.09 * Math.sin(Math.min(1, v * 1.5) * Math.PI) + 0.03 * v;                                    // léger resserrement, évasé en bas
    p.setXYZ(i, (u - 0.5) * w * pinch + 0.004 * Math.cos(ph), -v * h, z); uv.setXY(i, u * w * 2.2, v * h);
    const k = 0.66 + 0.34 * (0.5 + 0.5 * Math.sin(ph)); col.push(k, k * 0.995, k * 0.98);                          // creux des plis plus sombres
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals(); return geo;
}
function sheers(ids) {
  for (const id of ids) {
    const r = ROOM[id], [x0, y0, x1, y1] = r.r, base = LVZ[r.lv], ceil = r.top === 'c28' ? 2.8 : 3.0, cloth = [], hw = new THREE.Group();
    for (const op of OPENINGS) {
      if (op.lv !== r.lv || !['win', 'pf', 'glass'].includes(op.k)) continue;
      const sill = op.z - base;
      if (sill > 1.2 || op.w < 0.6) continue;
      let n = null;
      if (op.ax === 'x' && op.a > x0 && op.a < x1) { if (Math.abs(op.c - y0) < 0.01) n = [0, 1]; else if (Math.abs(op.c - y1) < 0.01) n = [0, -1]; }
      if (op.ax === 'y' && op.a > y0 && op.a < y1) { if (Math.abs(op.c - x0) < 0.01) n = [1, 0]; else if (Math.abs(op.c - x1) < 0.01) n = [-1, 0]; }
      if (!n) continue;
      const lim = op.ax === 'x' ? [x0, x1] : [y0, y1], room = Math.min(op.a - op.w / 2 - lim[0], lim[1] - op.a - op.w / 2) - 0.16;
      const wp = Math.min(0.42, room, op.k === 'pf' ? 0.33 : 1); if (wp < 0.18) continue;
      const top = base + Math.min(sill + op.h + 0.2, ceil - 0.08), short = SHORT.has(`${id}|${op.ax}|${op.c}|${op.a}`), bot = base + (short ? 0.8 : 0.012), h = top - 0.03 - bot, D = 0.19;
      // repère local de la baie : x le long du mur, z vers la pièce
      const g = new THREE.Group(); g.position.set(op.ax === 'x' ? op.a : op.c + n[0] * D, top, -(op.ax === 'x' ? op.c + n[1] * D : op.a)); g.rotation.y = Math.atan2(n[0], -n[1]); g.updateMatrixWorld(true);
      const L = op.w + 2 * wp + 0.06; hw.add(g);
      C(g, 0.009, 0.009, L, MAT.iron, 0, 0, 0, 10).rotation.z = Math.PI / 2;
      for (const s of [-1, 1]) {
        S(g, 0.022, MAT.iron, s * (L / 2 + 0.012), 0, 0, 1, 1, 1, 10);
        for (const xb of L > 2.4 && s > 0 ? [s * (op.w / 2 + 0.01), 0] : [s * (op.w / 2 + 0.01)]) { const b = B(g, 0.012, 0.018, D - 0.1, MAT.iron, xb, 0, -(D - 0.1) / 2); b.castShadow = false; B(g, 0.03, 0.06, 0.008, MAT.iron, xb, 0, -(D - 0.105)); }
        const cx = s * (op.w / 2 + wp / 2 + 0.03), nr = Math.round(wp / 0.075);
        for (let i = 0; i < nr; i++) { const t = mesh(new THREE.TorusGeometry(0.016, 0.0025, 5, 12), MAT.iron, false); t.position.set(cx + ((i + 0.5) / nr - 0.5) * wp * 0.95, -0.008, 0); t.rotation.y = Math.PI / 2; g.add(t); }
        const q = curtainGeo(wp, h, op.a + s); q.translate(cx, -0.022, 0); q.applyMatrix4(g.matrixWorld); cloth.push(q);
      }
    }
    if (!cloth.length) continue;
    const m = new THREE.Mesh(mergeGeometries(cloth), MAT.sheer); m.name = 'voilages'; m.renderOrder = 3; m.receiveShadow = true; r.fg.add(m);
    compact(hw); hw.name = 'tringles'; r.fg.add(hw);
  }
}
// spot encastré : collerette blanche + diffuseur (matériau des ampoules : s'allume le soir)
const spotGeo = { trim: new THREE.CylinderGeometry(0.068, 0.068, 0.012, 24), lens: new THREE.CircleGeometry(0.045, 20).rotateX(Math.PI / 2) };
function spot(id, x, y, z) {
  const r = ROOM[id], base = LVZ[r.lv];
  const t = new THREE.Mesh(spotGeo.trim, MAT.white); t.position.set(x, base + z - 0.012, -y);
  const l = new THREE.Mesh(spotGeo.lens, MAT.bulb); l.position.set(x, base + z - 0.019, -y);
  t.userData.keep = l.userData.keep = true; r.fg.add(t, l);
  FX.spots.push([x, y, base + z - 0.05]);
}

function wineRacks(g, w, h) {
  const nx = Math.floor(w / 0.12), ny = Math.floor(h / 0.12);
  for (const s of [-1, 1]) Bf(g, 0.03, h, 0.34, MAT.oakDark, s * w / 2, 0, 0);
  for (let j = 0; j <= ny; j++) Bf(g, w, 0.02, 0.34, MAT.oakDark, 0, j * h / ny, 0);
  const bg = new THREE.CylinderGeometry(0.037, 0.037, 0.3, 8); bg.rotateX(Math.PI / 2);
  const ms = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) if ((i * 7 + j * 3) % 11 !== 0) ms.push(new THREE.Matrix4().makeTranslation(-w / 2 + 0.07 + i * (w - 0.1) / nx, 0.07 + j * h / ny, 0.02));
  const im = new THREE.InstancedMesh(bg, MAT.bottle, ms.length); ms.forEach((m, i) => im.setMatrixAt(i, m)); im.userData.keep = true; im.castShadow = true; g.add(im);
}

// ---------- bibliothèque d'objets à ajouter ----------
export const LIB = {
  'fauteuil-rotin': { n: 'Fauteuil rotin', b: (g, r) => armchair(g, r.mats.fabric, true) },
  'fauteuil-lin': { n: 'Fauteuil en lin', b: (g, r) => armchair(g, r.mats.fabric, false) },
  'canape': { n: 'Canapé 3 places', b: (g, r) => sofa(g, 2.2, r.mats.fabric, MAT.oakDark, 0, 0, 0) },
  'table-basse': { n: 'Table basse', b: g => coffeeTable(g, 1.2, 0.7) },
  'table-ronde': { n: 'Guéridon', b: g => coffeeTable(g, 0.6, 0.6, true) },
  'pouf': { n: 'Pouf cuir', b: pouf },
  'lampadaire': { n: 'Lampadaire', b: g => floorLamp(g, 0, 0) },
  'plante': { n: 'Olivier en pot', b: g => pot(g, 0, 0, 1.0) },
  'tapis': { n: 'Tapis jute', b: g => rug(g, 2.0, 1.4) },
  'chaise': { n: 'Chaise paillée', b: g => chairRush(g, 0, 0, 0) },
  'bibliotheque': { n: 'Bibliothèque', b: g => shelfUnit(g, 1.2, 1.8, 0.32) },
  'commode': { n: 'Commode', b: g => { Bf(g, 1.1, 0.85, 0.5, MAT.oakFurn, 0, 0, 0); for (let i = 0; i < 3; i++) { B(g, 1.04, 0.24, 0.015, MAT.oakFurn, 0, 0.14 + i * 0.27, 0.255); knob(g, 0, 0.14 + i * 0.27, 0.27); } vase(g, -0.3, 0.85, 0, 1); } },
  'lit-90': { n: 'Lit 90', b: (g, r) => bed(g, 0.9, r.mats.fabric, r.mats.accent) },
  'banc': { n: 'Banc', b: g => { R(g, 1.3, 0.1, 0.4, 0.04, MAT.cognac, 0, 0.42, 0); for (const s of [-1, 1]) Bf(g, 0.05, 0.38, 0.36, MAT.oakDark, s * 0.55, 0, 0); } },
  'bureau': { n: 'Bureau', b: g => { desk(g, 1.3, 0.65); tableLamp(g, 0.45, 0.77, -0.1, 0.8); } },
  'tableau': { n: 'Tableau', b: g => painting(g, 0.9, 0.65, MAT.paint3, 0, 1.5, 0) },
};

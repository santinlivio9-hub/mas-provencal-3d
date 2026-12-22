// Structure du mas : pièces, murs, ouvertures, sols, plafonds, toitures, escaliers
import * as THREE from 'three';
import { MAT, T, pbr, makeRoomMats } from './tex.js';
import { interiorDoor, oakLeaf, ironHandle, planks, plinth, crown, wainscot, tileBand, reveal, run, wallFrame, Shell3, LISTEL, CASING_OUT } from './menuiserie.js';
import { PERF4, B, Bf, R, C, S, mesh, uvBox, archPath, archShape, put, compact, D2R } from './geo.js';

export const LVZ = { '-1': -2.8, 0: 0, 1: 3.1 };
const EAVE = 5.1, PITCH = 0.3;
export const under = y => EAVE + (6 - Math.abs(y - 6)) * PITCH;      // sous-face toiture principale
const underG = y => 3.0 + (6 - Math.abs(y - 6)) * 0.3333;             // garage
const underGym = x => 3.8 - (x - 24) * (0.8 / 7);                     // appentis gym
const vault = y => -1.6 + Math.sqrt(Math.max(0, 1.69 - (y - 10.7) ** 2)); // cave voûtée
const TOPS = {
  c28: () => 2.8, cb: () => -0.3, main: (x, y) => under(y), garage: (x, y) => underG(y), gym: (x) => underGym(x), vault: (x, y) => vault(y),
};
const BP = { main: [6], garage: [6], gym: [], c28: [], cb: [], vault: [] };

// ---------- pièces ----------
export const ROOMS = [
  // RDC
  { id: 'garage', n: 'Garage', lv: 0, r: [-10, 0, 0, 12], floor: 'resine', wallMat: 'stone', top: 'garage', skip: ['E'], view: [-1.2, 10.6, 215] },
  { id: 'cuisine', n: 'Cuisine', lv: 0, r: [0, 0, 8, 7], floor: 'oak', paint: { W: '#A9B39C' }, top: 'c28', beams: 'y', view: [7.3, 5.8, 238] },
  { id: 'cellier', n: 'Cellier', lv: 0, r: [0, 7, 4, 12], floor: 'tomette', top: 'c28', view: [2, 7.6, 20] },
  { id: 'wc', n: 'WC et vestiaire', lv: 0, r: [4, 7, 7, 12], floor: 'tomette', top: 'c28', tile: 1.2, view: [6.4, 9.5, 300] },
  { id: 'hall', n: 'Entrée', lv: 0, r: [7, 7, 11, 12], floor: 'dalle', top: 'c28', holes: [[9.8, 8.2, 11, 11.4]], ceilHoles: [[9.8, 7.5, 11, 11.4]], beams: 'x', view: [8.6, 11.3, 170] },
  { id: 'salon', n: 'Salon', lv: 0, r: [8, 0, 17, 7], floor: 'oak', top: 'main', noCeil: true, eh: { N: 3.1 }, view: [9.2, 6.2, 128] },
  { id: 'couloir', n: 'Couloir', lv: 0, r: [11, 7, 18, 8.2], floor: 'oak', top: 'c28', dado: true, view: [11.5, 7.6, 90] },
  { id: 'bureau', n: 'Bureau', lv: 0, r: [11, 8.2, 18, 12], floor: 'chevron', paint: { E: '#5F6650' }, top: 'c28', beams: 'y', view: [12, 8.9, 55] },
  { id: 'chambre', n: 'Suite parentale', lv: 0, r: [17, 0, 24, 7], floor: 'oak', paint: { E: '#F5F1E8' }, top: 'c28', beams: 'y', dado: true, fabric: '#e9e2d6', view: [17.6, 6.3, 140] },
  { id: 'dressing', n: 'Dressing', lv: 0, r: [18, 7, 21, 12], floor: 'oak', top: 'c28', view: [19.5, 7.5, 0] },
  { id: 'sdbp', n: "Salle d'eau parentale", lv: 0, r: [21, 7, 24, 12], floor: 'dalle', top: 'c28', tile: 1.2, douche: [22.42, 7.1, 23.9, 8.98], view: [21.5, 9.9, 100] },
  { id: 'gym', n: 'Home gym', lv: 0, r: [24, 0, 31, 6], floor: 'oak', wallMat: 'stone', top: 'gym', skip: ['W'], view: [30.3, 5.4, 235] },
  // Étage
  { id: 'ch1', n: 'Chambre enfant 1', lv: 1, r: [0, 0, 4, 6.5], floor: 'oak', paint: { W: '#A9B39C' }, top: 'main', accent: '#a5ad98', fabric: '#f3eee5', view: [2.5, 6.1, 200] },
  { id: 'ch2', n: 'Chambre enfant 2', lv: 1, r: [4, 0, 8, 6.5], floor: 'oak', paint: { E: '#C99B84' }, top: 'main', accent: '#bd8a72', fabric: '#f3eee5', view: [4.75, 5.4, 140] },
  { id: 'couloirE', n: 'Couloir étage', lv: 1, r: [0, 6.5, 8, 8], floor: 'oak', top: 'main', view: [7.5, 7.3, 270] },
  { id: 'ch3', n: 'Chambre enfant 3', lv: 1, r: [0, 8, 4, 12], floor: 'oak', paint: { W: '#B3AEC2' }, top: 'main', accent: '#aaa4be', fabric: '#f3eee5', view: [2.1, 8.5, 330] },
  { id: 'sdbc', n: 'Salle de bain', lv: 1, r: [4, 8, 6.8, 12], floor: 'zellige', top: 'main', tile: 1.2, douche: [4.1, 10.45, 6.7, 11.9], view: [5.4, 8.4, 0] },
  { id: 'wcE', n: 'WC étage', lv: 1, r: [6.8, 8, 8, 12], floor: 'zellige', top: 'main', tile: 1.2, view: [7.4, 8.3, 0] },
  { id: 'mezz', n: 'Mezzanine', lv: 1, r: [8, 7, 17, 12], floor: 'oak', top: 'main', holes: [[9.8, 7.5, 11, 11.4]], skip: ['S'], view: [11.6, 8.3, 65] },
  { id: 'invite', n: 'Chambre invité', lv: 1, r: [17, 0, 24, 6.5], floor: 'oak', top: 'main', em: { W: 'stone' }, fabric: '#efe7da', view: [21.6, 5.6, 235] },
  { id: 'palier', n: 'Palier', lv: 1, r: [17, 6.5, 20.5, 9], floor: 'oak', top: 'main', view: [17.5, 8, 90] },
  { id: 'linge', n: 'Lingerie', lv: 1, r: [17, 9, 20.5, 12], floor: 'tomette', top: 'main', view: [18.7, 9.4, 0] },
  { id: 'sdei', n: "Salle d'eau invité", lv: 1, r: [20.5, 6.5, 24, 12], floor: 'zellige', top: 'main', tile: 1.2, douche: [22.6, 10.35, 23.9, 11.9], view: [22, 6.9, 0] },
  // Sous-sol
  { id: 'escalier', n: 'Escalier cave', lv: -1, r: [9.6, 7, 11.2, 12], floor: 'dalle', wallMat: 'stone', top: 'cb', ceilHoles: [[9.8, 8.2, 11, 11.4]], view: [10.4, 11.8, 90] },
  { id: 'cave', n: 'Cave à vin', lv: -1, r: [11.2, 9.4, 14, 12], floor: 'tomette', wallMat: 'stone', top: 'vault', curved: true, noCeil: true, view: [11.5, 11.7, 120] },
  { id: 'garde', n: 'Salle de garde', lv: -1, r: [14, 7, 19, 12], floor: 'oak', wallMat: 'lambris', top: 'cb', woodCeil: true, view: [15.8, 9.6, 55] },
  { id: 'sas', n: 'Sas acoustique', lv: -1, r: [18, 6, 23, 7], floor: 'oak', wallMat: 'slats', top: 'cb', woodCeil: true, view: [18.5, 6.5, 90] },
  { id: 'tir', n: 'Pas de tir', lv: -1, r: [6, 2, 24, 6], floor: 'beton', wallMat: 'slats', top: 'cb', woodCeil: true, view: [23.4, 4, 270] },
];
export const ROOM = Object.fromEntries(ROOMS.map(r => [r.id, r]));

// ---------- ouvertures ----------
// ax 'x' : mur le long de x à y=c ; ax 'y' : mur le long de y à x=c. a = centre, s = allège (par rapport au sol du niveau)
const O = [];
const o = (lv, ax, c, a, w, h, s, k, arch = 0, extra = {}) => O.push({ lv, ax, c, a, w, h, z: LVZ[lv] + s, k, rise: arch === true ? w / 2 : arch, ...extra });
// RDC façade sud
o(0, 'x', 0, 4.0, 2.6, 2.75, 0, 'pf', true);
o(0, 'x', 0, 1.2, 1.0, 1.4, 0.95, 'win');
for (const a of [9.8, 12.5, 15.2]) { o(0, 'x', 0, a, 2.0, 2.7, 0, 'pf', true); o(0, 'x', 0, a, 1.2, 1.4, 3.55, 'win', true); }
o(0, 'x', 0, 21.0, 1.8, 2.6, 0, 'pf', true);
o(0, 'x', 0, 18.4, 1.1, 1.5, 0.9, 'win');
o(0, 'x', 0, -5, 1.2, 0.9, 1.5, 'win');
o(0, 'x', 0, 27.6, 6.2, 2.7, 0, 'glass', 0, { gap: [29.15, 30.4] });
// RDC façade nord
o(0, 'x', 12, 2, 0.8, 1.0, 1.4, 'win');
o(0, 'x', 12, 5.5, 0.5, 0.7, 1.5, 'win');
o(0, 'x', 12, 9.0, 1.2, 2.5, 0, 'entry', true);
o(0, 'x', 12, 14.5, 1.5, 1.9, 0.8, 'win', true);
o(0, 'x', 12, 19.5, 0.9, 1.0, 1.5, 'win');
o(0, 'x', 12, 22.5, 1.2, 1.7, 0.9, 'win', true);
o(0, 'x', 12, -7.4, 2.6, 2.4, 0, 'garage', 0.4);
o(0, 'x', 12, -2.6, 2.6, 2.4, 0, 'garage', 0.4);
o(0, 'y', -10, 6.0, 2.0, 2.2, 0, 'garage', 0.3);
o(0, 'y', 24, 8.0, 0.7, 1.1, 1.3, 'win', 0, { frost: true });
o(0, 'y', 31, 3.0, 5.4, 2.7, 0, 'glass');
// RDC intérieur ; portes : d = [côté d'ouverture (±1 en y ou en x), bord des gonds (±1), angle ouvert] ; elles se rangent contre un mur libre
o(0, 'y', 0, 9.5, 0.9, 2.1, 0, 'door', 0, { d: [1, -1, 172] });
o(0, 'x', 7, 2.0, 0.9, 2.1, 0, 'door', 0, { d: [1, -1, 172] });
o(0, 'x', 7, 7.5, 0.8, 2.1, 0, 'door', 0, { d: [-1, 1, 86] });        // vers la cuisine, le long du mur du salon
o(0, 'y', 8, 3.5, 1.8, 2.45, 0, 'glassdoor', true);
o(0, 'x', 7, 8.9, 1.6, 2.5, 0, 'open', true);
o(0, 'y', 7, 9.5, 0.8, 2.1, 0, 'door', 0, { d: [-1, -1, 172] });
o(0, 'y', 11, 7.6, 1.0, 2.3, 0, 'open');
o(0, 'x', 8.2, 13, 0.9, 2.1, 0, 'door', 0, { d: [1, -1, 172] });
o(0, 'x', 7, 17.5, 0.8, 2.1, 0, 'door', 0, { d: [-1, 1, 172] });
o(0, 'x', 7, 19.5, 0.8, 2.1, 0, 'door', 0, { d: [-1, 1, 172] });
o(0, 'y', 21, 9.5, 0.8, 2.1, 0, 'door', 0, { d: [1, -1, 172] });
// Étage extérieur
o(1, 'x', 0, 2, 1.0, 1.1, 0.75, 'win'); o(1, 'x', 0, 6, 1.0, 1.1, 0.75, 'win');
o(1, 'x', 0, 19, 1.1, 1.35, 0.6, 'win', true); o(1, 'x', 0, 22.5, 1.1, 1.35, 0.6, 'win', true);
o(1, 'x', 12, 2, 1.0, 1.1, 0.75, 'win'); o(1, 'x', 12, 5.4, 0.6, 0.8, 1.0, 'win', 0, { frost: true });
o(1, 'x', 12, 7.4, 0.45, 0.6, 1.2, 'win', 0, { frost: true });
o(1, 'x', 12, 12.5, 1.3, 1.4, 0.55, 'win', true); o(1, 'x', 12, 15.5, 1.3, 1.4, 0.55, 'win', true);
o(1, 'x', 12, 18.7, 0.7, 0.8, 1.0, 'win'); o(1, 'x', 12, 22.2, 0.8, 1.0, 0.9, 'win', 0, { frost: true });
o(1, 'y', 24, 3.2, 1.0, 1.2, 0.8, 'win'); o(1, 'y', 24, 9.3, 0.6, 0.9, 1.0, 'win', 0, { frost: true });
o(1, 'y', 0, 3.2, 0.8, 0.8, 1.45, 'win'); o(1, 'y', 0, 9.6, 0.8, 0.8, 1.45, 'win');
// Étage intérieur
o(1, 'x', 6.5, 2, 0.8, 2.05, 0, 'door', 0, { d: [-1, -1, 172] }); o(1, 'x', 6.5, 6, 0.8, 2.05, 0, 'door', 0, { d: [-1, 1, 172] });
o(1, 'x', 8, 2, 0.8, 2.05, 0, 'door', 0, { d: [1, -1, 172] }); o(1, 'x', 8, 5.4, 0.8, 2.05, 0, 'door', 0, { d: [1, 1, 172] }); o(1, 'x', 8, 7.4, 0.7, 2.05, 0, 'door', 0, { d: [1, -1, 88] });
o(1, 'y', 8, 7.5, 0.9, 2.1, 0, 'open'); o(1, 'y', 17, 8.0, 1.2, 2.2, 0, 'open', 0.25);
o(1, 'x', 6.5, 18.6, 0.8, 2.05, 0, 'door', 0, { d: [-1, -1, 172] }); o(1, 'x', 9, 18.7, 0.8, 2.05, 0, 'door', 0, { d: [1, -1, 172] }); o(1, 'x', 6.5, 22, 0.8, 2.05, 0, 'door', 0, { d: [1, -1, 172] });
// Sous-sol
o(-1, 'y', 11.2, 11.5, 0.8, 2.0, 0, 'open', true);
o(-1, 'y', 14, 10.7, 1.0, 2.0, 0, 'secret');
o(-1, 'x', 7, 18.5, 0.8, 2.05, 0, 'door', 0, { d: [-1, 1, 172] });
o(-1, 'x', 6, 22.5, 0.9, 2.05, 0, 'door', 0, { d: [-1, 1, 172] });
export const OPENINGS = O;
const WALK = new Set(['door', 'pf', 'entry', 'open', 'garage', 'glassdoor', 'secret']);

// ---------- utilitaires ----------
function roomsAt(lv) { return ROOMS.filter(r => r.lv === lv); }
export function inRect(r, x, y, m = 0) { return x > r[0] - m && x < r[2] + m && y > r[1] - m && y < r[3] + m; }
function insideAny(lv, x, y) {
  if (roomsAt(lv).some(r => inRect(r.r, x, y))) return true;
  if (lv === 1 && inRect(ROOM.salon.r, x, y)) return true; // vide du salon
  return false;
}

// ---------- mur (plaque extrudée percée) ----------
function leaf({ ax, c, a0, a1, side, t, base, top, bps = [], curved, splits = [], mats, ops, add }) {
  let us = [a0, a1, ...bps.filter(b => b > a0 && b < a1)];
  if (curved) for (let i = 1; i < 24; i++) us.push(a0 + (a1 - a0) * i / 24);
  us = [...new Set(us)].sort((p, q) => p - q);
  const pts = us.map(a => [a - a0, top(a)]);
  const maxTop = Math.max(...pts.map(p => p[1]));
  const cuts = [base, ...splits.filter(s => s > base + 0.01 && s < maxTop - 0.01), Infinity];
  for (let b = 0; b < cuts.length - 1; b++) {
    const zl = cuts[b], zh = cuts[b + 1];
    // points de la ligne haute avec intersections
    const line = [];
    for (let i = 0; i < pts.length; i++) {
      const [u, z] = pts[i];
      if (i > 0) {
        const [pu, pz] = pts[i - 1];
        for (const lvl of [zl, zh]) if (isFinite(lvl) && (pz - lvl) * (z - lvl) < 0) { const k = (lvl - pz) / (z - pz); line.push([pu + (u - pu) * k, lvl]); }
      }
      line.push([u, z]);
    }
    line.sort((p, q) => p[0] - q[0]);
    const above = line.filter(p => p[1] >= zl - 1e-4);
    if (above.length < 2) continue;
    const uL = above[0][0], uR = above[above.length - 1][0];
    if (uR - uL < 0.02) continue;
    const sh = new THREE.Shape();
    sh.moveTo(uL, zl); sh.lineTo(uR, zl);
    for (let i = above.length - 1; i >= 0; i--) sh.lineTo(above[i][0], Math.min(above[i][1], zh));
    sh.closePath();
    const topAt = u => { for (let i = 1; i < pts.length; i++) if (u <= pts[i][0]) { const k = (u - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0] || 1); return pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k; } return pts[pts.length - 1][1]; };
    for (const op of ops) {
      const u0 = op.a - op.w / 2 - a0, u1 = op.a + op.w / 2 - a0;
      if (u0 < uL - 0.01 || u1 > uR + 0.01) continue;
      if (op.z < zl - 0.01 || op.z + Math.min(op.h, 0.5) > zh + 0.01) continue;
      const lim = Math.min(topAt(u0), topAt(u1), zh) - 0.04;
      const z1 = Math.min(op.z + op.h, lim);
      if (z1 - op.z < 0.1) continue;
      const hole = archPath(new THREE.Path(), Math.max(u0, uL + 0.001), Math.min(u1, uR - 0.001), Math.max(op.z, zl + 0.001), z1, op.rise && z1 === op.z + op.h ? op.rise : 0);
      sh.holes.push(hole);
    }
    const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false, curveSegments: 14 });
    const m = mesh(g, mats);
    if (ax === 'x') m.position.set(a0, 0, side > 0 ? -c - t : -c);
    else { m.rotation.y = Math.PI / 2; m.position.set(side > 0 ? c : c - t, 0, -a0); }
    add(m, zl);
  }
}

// ---------- construction ----------
export const SEGS = [];     // collisions {x0,y0,x1,y1,z0,z1,on?}
export const INTER = [];    // objets cliquables
export const ANIM = [];     // parties animées {o, prop, target}
export const LIGHTS = {};   // ancrages lumineux

function segAdd(ax, c, a0, a1, z0, z1, gaps = []) {
  let cur = a0;
  gaps.sort((p, q) => p[0] - q[0]);
  for (const [g0, g1] of gaps) {
    if (g1 <= cur || g0 >= a1) continue;
    if (g0 > cur) pushSeg(ax, c, cur, g0, z0, z1);
    cur = Math.max(cur, g1);
  }
  if (cur < a1) pushSeg(ax, c, cur, a1, z0, z1);
}
function pushSeg(ax, c, a0, a1, z0, z1, extra) {
  const s = ax === 'x' ? { x0: a0, y0: c, x1: a1, y1: c, z0, z1 } : { x0: c, y0: a0, x1: c, y1: a1, z0, z1 };
  Object.assign(s, extra); SEGS.push(s); return s;
}

// boiseries fixes d'un niveau (plinthes, chambranles, dormants, ébrasements, faïence) : un seul objet par matériau pour tout le
// niveau, au lieu de trois ou quatre par porte et par pièce
export const FIXED = {};
function fixedOf(G, lv) { if (!FIXED[lv]) { FIXED[lv] = new THREE.Group(); FIXED[lv].name = 'boiseries'; ({ '-1': G.ss, 0: G.rdc, 1: G.et })[lv].add(FIXED[lv]); } return FIXED[lv]; }
// moulures d'un pan de mur : plinthe, soubassement, corniche, faïence ; arrêtées net contre chambranles et encadrements
const stopOf = op => op.k === 'door' ? CASING_OUT : op.k === 'open' ? 0.108 : 0;
function wallTrim(r, E, ax, c, a0, a1, side, base, ops, walk) {
  const F = wallFrame(ax, c, side, base), b = r.trim = r.trim || new Shell3(), i0 = a0 + 0.1, i1 = a1 - 0.1;
  const cuts = walk.map(op => [op.a - op.w / 2 - stopOf(op), op.a + op.w / 2 + stopOf(op)]).sort((p, q) => p[0] - q[0]);
  // tronçons libres entre les ouvertures : [début, fin, onglet au début, onglet à la fin]
  const free = []; let p = i0, m = true; for (const [u, v] of cuts) { if (u - p > 0.03) free.push([p, u, m, false]); p = Math.max(p, v); m = false; } if (i1 - p > 0.03) free.push([p, i1, m, true]);
  const tile = r.tile;
  for (const [u, v, m0, m1] of free) {
    if (!tile) plinth(b, F, u, v, m0, m1);
    if (r.dado) wainscot(b, F, u, v, m0, m1);
  }
  if (tile) {      // faïence à 1,20 m, jusqu'à 2,20 m autour de la douche (sous le rampant s'il est plus bas)
    const cut = ops.map(op => [op.a - op.w / 2 - stopOf(op), op.a + op.w / 2 + stopOf(op), op.z - base - (op.k === 'win' ? 0.01 : 0), op.z - base + op.h]), T3 = r.tiles = r.tiles || new Shell3(true), q = r.douche, near = q && Math.abs((ax === 'x' ? (side > 0 ? q[1] : q[3]) : (side > 0 ? q[0] : q[2])) - c) < 0.15;
    const d0 = near ? Math.max(i0, q[ax === 'x' ? 0 : 1]) : i1, d1 = near ? Math.min(i1, q[ax === 'x' ? 2 : 3]) : i1, tz = (a => r.eh?.[E] ?? (ax === 'x' ? TOPS[r.top](a, c) : TOPS[r.top](c, a)) - base);
    if (d0 > i0) tileBand(T3, F, i0, d0, tile, cut); if (near) tileBand(T3, F, d0, d1, Math.min(2.2, tz(d0) - 0.06, tz(d1) - 0.06), cut); if (d1 < i1) tileBand(T3, F, d1, i1, tile, cut);
    // listel en tête de la bande, interrompu par les baies et par la douche
    const stop = [...cut.filter(q => q[2] < tile + 0.03 && q[3] > tile), ...(near ? [[d0, d1]] : [])].sort((p, q) => p[0] - q[0]); let w = i0, first = true;
    for (const [u, v] of stop) { if (u - w > 0.01) run(b, F, w, u, LISTEL(tile), first, false); w = Math.max(w, v); first = false; } if (i1 - w > 0.01) run(b, F, w, i1, LISTEL(tile), first, true);
  }
  if (r.top === 'c28' && !r.beams) crown(b, F, i0, i1, 2.8);
}

export function buildHouse(G) {
  const lvG = { '-1': G.ss, 0: G.rdc, 1: G.et };
  // matériaux par pièce
  for (const r of ROOMS) {
    r.mats = makeRoomMats(r);
    r.g = new THREE.Group(); r.g.name = r.id; lvG[r.lv].add(r.g);
    r.gUp = new THREE.Group(); G.et.add(r.gUp);          // partie haute (salon)
    r.gCeil = new THREE.Group(); (r.lv === -1 ? G.ceilSS : G.ceil0).add(r.gCeil);
  }
  const edgesOf = r => {
    const [x0, y0, x1, y1] = r.r;
    return [['S', 'x', y0, x0, x1, 1], ['N', 'x', y1, x0, x1, -1], ['W', 'y', x0, y0, y1, 1], ['E', 'y', x1, y0, y1, -1]];
  };
  const opsOn = (ax, c, a0, a1, lvRange) => O.filter(op => op.ax === ax && Math.abs(op.c - c) < 0.01 && op.a > a0 && op.a < a1 && op.z >= lvRange[0] - 0.01 && op.z < lvRange[1]);

  // murs intérieurs (une peau par pièce)
  for (const r of ROOMS) {
    const base = LVZ[r.lv], topF = TOPS[r.top];
    for (const [E, ax, c, a0, a1, side] of edgesOf(r)) {
      const top = ax === 'x' ? (a => r.eh?.[E] ?? topF(a, c)) : (a => r.eh?.[E] ?? topF(c, a));
      const ops = opsOn(ax, c, a0, a1, [base, base + 8]);
      const walk = ops.filter(op => (WALK.has(op.k) || op.k === 'glass') && op.z - base < 0.3);
      const gaps = walk.map(op => op.gap ? op.gap : [op.a - op.w / 2 + 0.05, op.a + op.w / 2 - 0.05]);
      const zTop = Math.min(top(a0), top(a1));
      if (!(r.id === 'mezz' && E === 'S')) segAdd(ax, c, a0, a1, base, base + Math.min(2.6, zTop - base), gaps);
      if (r.skip?.includes(E)) continue;
      if (!r.wallMat) wallTrim(r, E, ax, c, a0, a1, side, base, ops, walk);
      const em = r.em?.[E];
      const mat = em === 'stone' ? r.mats.wallS : r.paint?.[E] ? r.mats.wallA : r.mats.wall;
      leaf({
        ax, c, a0, a1, side, t: 0.1, base, top, bps: BP[r.top], curved: r.curved, splits: r.top === 'main' && r.lv === 0 ? [3.1] : [],
        mats: [mat, mat], ops,
        add: (m, zl) => (zl >= 3.05 && r.lv === 0 ? r.gUp : r.g).add(m),
      });
    }
  }

  // façades en pierre
  const EXT = [
    { ax: 'x', c: 0, a0: -10.4, a1: 0, side: -1, top: () => 3.0 },
    { ax: 'x', c: 12, a0: -10.4, a1: 0, side: 1, top: () => 3.0 },
    { ax: 'y', c: -10, a0: -0.4, a1: 12.4, side: -1, top: y => Math.min(underG(y) + 0.22, 5.2), bps: [6] },
    { ax: 'x', c: 0, a0: -0.4, a1: 24.4, side: -1, top: () => EAVE, split: true },
    { ax: 'x', c: 12, a0: -0.4, a1: 24.4, side: 1, top: () => EAVE, split: true },
    { ax: 'y', c: 0, a0: -0.4, a1: 12.4, side: -1, top: y => under(y) + 0.22, bps: [6], split: true },
    { ax: 'y', c: 24, a0: -0.4, a1: 12.4, side: 1, top: y => under(y) + 0.22, bps: [6], split: true },
    { ax: 'x', c: 0, a0: 24.4, a1: 31.4, side: -1, top: x => underGym(x) + 0.2 },
    { ax: 'x', c: 6, a0: 24.4, a1: 31.4, side: 1, top: x => underGym(x) + 0.2 },
    { ax: 'y', c: 31, a0: -0.4, a1: 6.4, side: 1, top: () => underGym(31.4) + 0.2 },
  ];
  for (const e of EXT) {
    const ops = opsOn(e.ax, e.c, e.a0, e.a1, [-1, 9]).filter(op => op.lv >= 0);
    leaf({
      ax: e.ax, c: e.c, a0: e.a0, a1: e.a1, side: e.side, t: 0.4, base: -0.05, top: e.top, bps: e.bps || [], splits: e.split ? [3.1] : [],
      mats: [MAT.stone, MAT.stone], ops, add: (m, zl) => (zl >= 3.05 ? G.et : G.rdc).add(m),
    });
  }
  // soubassement / plinthe extérieure
  for (const r of [[-10.4, -0.4, 31.4, 0], [-10.4, 12, 24.4, 12.4]]) Bf(G.rdc, r[2] - r[0], 0.12, 0.45, MAT.dalleExt, (r[0] + r[2]) / 2, -0.06, -(r[1] + r[3]) / 2);

  // sols / plafonds / poutres
  for (const r of ROOMS) {
    const [x0, y0, x1, y1] = r.r, base = LVZ[r.lv];
    const sh = new THREE.Shape([new THREE.Vector2(x0, y0), new THREE.Vector2(x1, y0), new THREE.Vector2(x1, y1), new THREE.Vector2(x0, y1)]);
    for (const h of r.holes || []) sh.holes.push(new THREE.Path([new THREE.Vector2(h[0], h[1]), new THREE.Vector2(h[0], h[3]), new THREE.Vector2(h[2], h[3]), new THREE.Vector2(h[2], h[1])]));
    const f = mesh(new THREE.ShapeGeometry(sh), r.mats.floor, false);
    f.rotation.x = -Math.PI / 2; f.position.y = base + 0.002; r.g.add(f);
    if (r.top === 'c28' || r.top === 'cb') {
      const cz = r.top === 'c28' ? 2.8 : -0.3;
      const cs = new THREE.Shape(sh.getPoints());
      for (const h of r.ceilHoles || []) cs.holes.push(new THREE.Path([new THREE.Vector2(h[0], h[1]), new THREE.Vector2(h[0], h[3]), new THREE.Vector2(h[2], h[3]), new THREE.Vector2(h[2], h[1])]));
      const cm = mesh(new THREE.ShapeGeometry(cs), r.woodCeil ? MAT.ceilWood : MAT.plasterCeil, true);
      cm.rotation.x = -Math.PI / 2; cm.position.y = cz; r.gCeil.add(cm);
      if (r.lv === 0) { // dalle (visible depuis l'étage en coupe)
        const slab = mesh(new THREE.ShapeGeometry(cs), MAT.concrete, true); slab.rotation.x = -Math.PI / 2; slab.position.y = 3.09; slab.visible = false; r.gCeil.add(slab);
      }
      if (r.beams) {
        const along = r.beams; // poutres parallèles à cet axe
        if (along === 'y') for (let x = x0 + 0.55; x < x1 - 0.3; x += 0.95) B(r.gCeil, 0.16, 0.2, y1 - y0 - 0.2, r.mats.beam, x, cz - 0.1, -(y0 + y1) / 2);
        else for (let y = y0 + 0.55; y < y1 - 0.3; y += 0.95) B(r.gCeil, x1 - x0 - 0.2, 0.2, 0.16, r.mats.beam, (x0 + x1) / 2, cz - 0.1, -y);
      }
    }
  }
  // voûte de la cave
  {
    const r = ROOM.cave, len = r.r[2] - r.r[0];
    const g = new THREE.CylinderGeometry(1.3, 1.3, len, 28, 1, true, 0, Math.PI);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4.1, uv.getY(i) * len);
    const m = mesh(g, MAT.stoneIn); m.material = MAT.stoneIn.clone(); m.material.side = THREE.BackSide;
    m.rotation.z = Math.PI / 2; m.position.set((r.r[0] + r.r[2]) / 2, -1.6, -10.7); r.gCeil.add(m);
  }

  for (const r of ROOMS) { const g = fixedOf(G, r.lv); if (r.trim) g.add(r.trim.mesh(MAT.trim)); if (r.tiles) g.add(r.tiles.mesh(MAT.faience)); r.trim = r.tiles = null; }
  buildRoofs(G);
  buildStairs(G);
  buildRails(G);
  buildOpenings(G);
  return { rooms: ROOMS };
}

// ---------- toitures ----------
function slab(parent, cx, cy, ztop, along, slopeLen, theta, dirDeg, mat, t = 0.22) {
  const g = new THREE.Group(); put(g, cx, cy, 0, 0); g.rotation.y = dirDeg * D2R;
  const m = mesh(uvBox(new THREE.BoxGeometry(along, t, slopeLen), along, t, slopeLen), mat);
  m.rotation.x = theta; m.position.y = ztop - t / 2 / Math.cos(theta);
  g.add(m); parent.add(g); return m;
}
function gable(parent, { x0, x1, y0, y1, eave, pitch, over = 0.55, gOver = 0.3, gOverE = gOver, underFn, inside, rafters }) {
  const th = Math.atan(pitch), ym = (y0 + y1) / 2, half = (y1 - y0) / 2 + over;
  const len = x1 - x0 + gOver + gOverE, sl = half / Math.cos(th), ridgeZ = eave + (y1 - y0) / 2 * pitch + 0.22;
  const zEdge = eave - over * pitch + 0.22;
  const cx = (x0 + x1) / 2, cr = cx + (gOverE - gOver) / 2;     // cr : centre de la couverture (débords inégaux)
  // sud (descend vers +Z three) / nord
  slab(parent, cr, ym - half / 2, (ridgeZ + zEdge) / 2, len, sl, th, 0, MAT.roof);
  slab(parent, cr, ym + half / 2, (ridgeZ + zEdge) / 2, len, sl, th, 180, MAT.roof);
  // faîtage
  const rid = C(parent, 0.13, 0.13, len + 0.05, MAT.roof, cr, ridgeZ + 0.02, -ym, 12);
  rid.rotation.z = Math.PI / 2;
  // génoise
  for (const [y, s] of [[y0, -1], [y1, 1]]) {
    const gl = x1 - x0 + (gOverE < 0 ? -0.05 : 0.4), gx = gOverE < 0 ? cx - 0.225 : cx;     // côté maison : pas de débord dans la chambre voisine
    Bf(parent, gl, 0.1, 0.22, MAT.roofEdge, gx, eave - 0.12, -(y + s * 0.15));
    Bf(parent, gl, 0.06, 0.12, MAT.white, gx, eave - 0.2, -(y + s * 0.08));
    Bf(parent, gl, 0.1, 0.36, MAT.roofEdge, gx, eave - 0.02, -(y + s * 0.22));
  }
  if (inside) { // sous-face intérieure (planches) + chevrons
    for (const [sgn] of [[-1], [1]]) {
      const yIn0 = sgn < 0 ? y0 : ym, w = (y1 - y0) / 2, L = w / Math.cos(th);
      const p = new THREE.Mesh(uvBox(new THREE.BoxGeometry(x1 - x0, 0.02, L), x1 - x0, 0.02, L), MAT.ceilWood);
      const grp = new THREE.Group(); put(grp, cx, yIn0 + w / 2, 0, sgn < 0 ? 0 : 180); parent.add(grp);
      p.rotation.x = th; p.position.y = (underFn(ym) + underFn(sgn < 0 ? y0 : y1)) / 2 - 0.01; grp.add(p); p.receiveShadow = true;
      if (rafters) for (let x = x0 + 0.3; x < x1; x += 0.65) {
        const rf = mesh(uvBox(new THREE.BoxGeometry(0.08, 0.14, L), 0.08, 0.14, L), MAT.beam);
        rf.rotation.x = th; rf.position.set(x - cx, p.position.y - 0.08, 0); grp.add(rf);
      }
    }
    // pannes + faîtière
    for (const y of [3, 6, 9]) B(parent, x1 - x0, 0.26, 0.2, MAT.beam, cx, underFn(y) - 0.2, -y);
  }
  if (PERF4) compact(parent);   // tuiles, génoises, chevrons : un objet par matériau
}
function buildRoofs(G) {
  const R = new THREE.Group(); G.roof.add(R);
  gable(R, { x0: 0, x1: 24, y0: 0, y1: 12, eave: EAVE, pitch: PITCH, over: 0.6, gOver: 0.32, underFn: under, inside: true, rafters: true });
  gable(R, { x0: -10, x1: 0, y0: 0, y1: 12, eave: 3.0, pitch: 0.3333, over: 0.5, gOver: 0.25, gOverE: -0.22, underFn: underG, inside: true, rafters: true });
  // fermes du salon
  const F = new THREE.Group(); G.et.add(F);
  // entrait retroussé à 2,30 m au-dessus de la mezzanine (avant : 1,77 m, la poutre passait à hauteur des yeux)
  for (const x of [9.6, 12.5, 15.4]) {
    B(F, 0.2, 0.26, 7.7, MAT.beam, x, 5.55, -6);                                    // entrait
    B(F, 0.2, under(6) - 5.68, 0.2, MAT.beam, x, (5.68 + under(6)) / 2, -6);         // poinçon
    const thF = Math.atan(PITCH), LF = 6 / Math.cos(thF);
    for (const s of [-1, 1]) {
      const ar = B(F, 0.18, 0.2, LF, MAT.beam, x, (under(6) + under(0)) / 2 - 0.12, -(6 + s * 3)); ar.rotation.x = -s * thF;   // arbalétrier
      const st = B(F, 0.14, 0.14, 1.75, MAT.beam, x, 6.0, -(6 + s * 0.95)); st.rotation.x = s * 0.5;                          // contrefiche
    }
  }
  if (PERF4) compact(F);
  // appentis du gym
  const th = Math.atan(0.8 / 7), L = 7.4 / Math.cos(th);
  const gG = new THREE.Group(); put(gG, 27.7, 3, 0, 0); gG.rotation.y = Math.PI / 2; R.add(gG);
  const m = mesh(uvBox(new THREE.BoxGeometry(7.0, 0.2, L), 7.0, 0.2, L), MAT.roof);
  m.rotation.x = th; m.position.y = (underGym(24) + underGym(31.4)) / 2 + 0.12; gG.add(m);
  const inn = mesh(uvBox(new THREE.BoxGeometry(6, 0.02, L - 0.4), 6, 0.02, L - 0.4), MAT.ceilWood); inn.rotation.x = th; inn.position.y = (underGym(24) + underGym(31)) / 2 - 0.02; gG.add(inn);
  for (let y = 0.5; y < 6; y += 0.9) { const rf = mesh(uvBox(new THREE.BoxGeometry(0.1, 0.16, L - 0.4), 0.1, 0.16, L - 0.4), MAT.beam); rf.rotation.x = th; rf.position.set(-(y - 3), inn.position.y - 0.09, 0); gG.add(rf); }
  Bf(R, 0.2, 0.08, 7.2, MAT.roofEdge, 31.5, underGym(31.4) - 0.05, -3);
  // cheminées
  const ch = (x, y, h0, h1, w = 0.9) => {
    Bf(R, w, h1 - h0, 0.7, MAT.stone, x, h0, -y);
    Bf(R, w + 0.12, 0.08, 0.82, MAT.dalleExt, x, h1, -y);
    for (const dx of [-0.2, 0.2]) C(R, 0.09, 0.09, 0.35, MAT.terracotta, x + dx, h1 + 0.25, -y, 10);
  };
  ch(16.7, 3.5, under(3.5), 7.6, 1.0);
  ch(2.0, 6.6, under(6.6) - 0.3, 7.5);
}

// ---------- escaliers ----------
export const STAIRS = [
  { x0: 9.8, x1: 11, y0: 7.5, y1: 11.4, z0: 3.1, z1: 0 },     // RDC (nord) -> étage (sud)
  { x0: 9.8, x1: 11, y0: 8.2, y1: 11.4, z0: 0, z1: -2.8 },    // cave : descend vers le nord, sous l'escalier principal
];
export function stairZ(s, y) { return s.z0 + (s.z1 - s.z0) * Math.min(1, Math.max(0, (y - s.y0) / (s.y1 - s.y0))); }
function buildStairs(G) {
  const g = new THREE.Group(); G.rdc.add(g);
  const n = 16, s = STAIRS[0], go = (s.y1 - s.y0) / n, rise = 3.1 / n;
  for (let i = 0; i < n; i++) {
    const y = s.y1 - (i + 0.5) * go, z = (i + 1) * rise;
    Bf(g, 1.18, 0.05, go + 0.03, MAT.oakFurn, 10.4, z - 0.05, -y);
    Bf(g, 1.12, rise - 0.05, 0.02, MAT.white, 10.4, z - rise, -(y + go / 2 - 0.01));
  }
  const L = Math.hypot(s.y1 - s.y0, 3.1), th = Math.atan2(3.1, s.y1 - s.y0);
  for (const x of [9.83, 10.97]) { const st = B(g, 0.06, 0.32, L + 0.2, MAT.oakFurn, x, 1.55 - 0.08, -(s.y0 + s.y1) / 2); st.rotation.x = -th; }
  for (let y = s.y0 + 0.1; y < s.y1; y += 0.13) { const z = stairZ(s, y); B(g, 0.018, 0.9, 0.018, MAT.iron, 9.83, z + 0.5, -y); }
  const hr = B(g, 0.06, 0.05, L + 0.1, MAT.oakDark, 9.83, 1.55 + 0.95, -(s.y0 + s.y1) / 2); hr.rotation.x = -th;
  pushSeg('y', 9.8, 8.2, 11.4, -2.8, 3.0);
  if (PERF4) compact(g);   // marches, contremarches, barreaux : un objet par matériau
  // escalier de cave (pierre), sous l'escalier principal
  const c = new THREE.Group(); G.ss.add(c);
  const s2 = STAIRS[1], n2 = 14, go2 = (s2.y1 - s2.y0) / n2, r2 = 2.8 / n2;
  for (let i = 0; i < n2; i++) {
    const y = s2.y1 - (i + 0.5) * go2, z = -2.8 + (i + 1) * r2;
    Bf(c, 1.18, 0.22, go2, MAT.calcaire, 10.4, z - 0.22, -y);
    if (z - 0.22 > -2.79) Bf(c, 1.18, z - 0.22 + 2.8, go2, MAT.stoneIn, 10.4, -2.8, -y);
  }
  if (PERF4) compact(c);
  // tranche des dalles autour des trémies (sans elle, on voyait le ciel entre le sol et la coque de l'étage du dessous)
  const e = new THREE.Group(); G.rdc.add(e);
  for (const [x0, y0, x1, y1, z, h, mat] of [[9.8, 8.2, 11, 11.4, -0.31, 0.305, MAT.calcaire], [9.8, 7.5, 11, 11.4, 2.79, 0.305, MAT.white]]) {
    for (const x of [x0 - 0.01, x1 + 0.01]) Bf(e, 0.02, h, y1 - y0 + 0.04, mat, x, z, -(y0 + y1) / 2);
    for (const y of [y0 - 0.01, y1 + 0.01]) Bf(e, x1 - x0, h, 0.02, mat, (x0 + x1) / 2, z, -y);
  }
  if (PERF4) compact(e);
}

// ---------- garde-corps ----------
function rail(G, x0, y0, x1, y1, z, lvG) {
  const g = new THREE.Group(); lvG.add(g);
  const L = Math.hypot(x1 - x0, y1 - y0), ang = Math.atan2(y1 - y0, x1 - x0);
  for (let d = 0.06; d < L; d += 0.12) B(g, 0.016, 0.95, 0.016, MAT.iron, x0 + Math.cos(ang) * d, z + 0.48, -(y0 + Math.sin(ang) * d));
  const top = B(g, L, 0.05, 0.06, MAT.iron, (x0 + x1) / 2, z + 0.98, -(y0 + y1) / 2); top.rotation.y = ang;
  const bot = B(g, L, 0.03, 0.03, MAT.iron, (x0 + x1) / 2, z + 0.08, -(y0 + y1) / 2); bot.rotation.y = ang;
  // volutes décoratives
  for (let d = 0.5; d < L - 0.3; d += 1.2) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.008, 6, 20), MAT.iron);
    t.position.set(x0 + Math.cos(ang) * d, z + 0.75, -(y0 + Math.sin(ang) * d)); t.rotation.y = ang; g.add(t);
  }
  pushSeg(Math.abs(y1 - y0) < 0.01 ? 'x' : 'y', Math.abs(y1 - y0) < 0.01 ? y0 : x0, Math.abs(y1 - y0) < 0.01 ? Math.min(x0, x1) : Math.min(y0, y1), Math.abs(y1 - y0) < 0.01 ? Math.max(x0, x1) : Math.max(y0, y1), z, z + 1.2);
  // bord de dalle
  if (PERF4) compact(g);
  return g;
}
function buildRails(G) {
  rail(G, 8.05, 7.04, 16.95, 7.04, 3.1, G.et);
  // nez de dalle de la mezzanine côté salon
  Bf(G.et, 8.95, 0.3, 0.06, MAT.beam, 12.5, 2.8, -7.0);
  rail(G, 9.8, 7.5, 9.8, 11.4, 3.1, G.et);
  rail(G, 11, 7.5, 11, 11.4, 3.1, G.et);
  rail(G, 9.8, 11.4, 11, 11.4, 3.1, G.et);
}

// ---------- menuiseries ----------
function outsideSign(op) {
  // +1 : l'extérieur est du côté +Z local (sud pour ax x, est pour ax y)
  const lv = op.lv, d = 0.3;
  if (op.ax === 'x') {
    const s = insideAny(lv, op.a, op.c - d), n = insideAny(lv, op.a, op.c + d);
    return s && n ? 0 : (s ? -1 : 1);
  }
  const w = insideAny(lv, op.c - d, op.a), e = insideAny(lv, op.c + d, op.a);
  return w && e ? 0 : (e ? -1 : 1);
}
export function isExterior(op) { return outsideSign(op) !== 0; }
// pièces de part et d'autre d'une baie : [côté -, côté +] en repère plan
function sidesOf(op) { const d = 0.3; return [-d, d].map(e => op.ax === 'x' ? roomAt(op.a, op.c + e, LVZ[op.lv] + 1) : roomAt(op.c + e, op.a, LVZ[op.lv] + 1)); }
function frameAt(op, depthOff) {
  const g = new THREE.Group();
  if (op.ax === 'x') g.position.set(op.a, op.z, -op.c + depthOff);
  else { g.rotation.y = Math.PI / 2; g.position.set(op.c + depthOff, op.z, -op.a); }
  return g;
}
// cadre en acier avec petits bois
function glazed(w, h, rise, { bars = true, frameMat = MAT.frame } = {}) {
  const g = new THREE.Group();
  const outer = archShape(w, h, rise), inner = archPath(new THREE.Path(), -w / 2 + 0.05, w / 2 - 0.05, 0.05, h - 0.05, rise ? Math.max(0.01, rise - 0.05) : 0);
  outer.holes.push(inner);
  // profil de menuiserie adouci (petit chanfrein arrondi sur les arêtes)
  const fr = new THREE.Mesh(new THREE.ExtrudeGeometry(outer, { depth: 0.048, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.004, bevelOffset: -0.004, bevelSegments: 2, curveSegments: 16 }), frameMat);
  fr.position.z = -0.024; g.add(fr);
  const gs = archShape(w - 0.1, h - 0.1, rise ? Math.max(0.01, rise - 0.05) : 0);
  const gl = new THREE.Mesh(new THREE.ShapeGeometry(gs, 16), MAT.glass); gl.position.y = 0.05; gl.renderOrder = 2; g.add(gl);
  if (bars) {
    const iw = w - 0.1, ih = h - 0.1, spring = rise ? ih - rise : ih;
    const nv = Math.max(1, Math.round(iw / 0.5)), nh = Math.max(1, Math.round(spring / 0.5));
    const topAt = u => {
      if (!rise || rise < iw / 2 - 0.01) return ih + 0.05;
      const R = iw / 2; return 0.05 + spring + Math.sqrt(Math.max(0, R * R - u * u));
    };
    for (let i = 1; i < nv; i++) { const u = -iw / 2 + iw * i / nv, t = topAt(u); B(g, 0.022, t - 0.05, 0.03, frameMat, u, 0.05 + (t - 0.05) / 2, 0); }
    for (let j = 1; j <= nh; j++) { const z = 0.05 + spring * j / (nh + (rise ? 0 : 0)); if (z > ih + 0.04) continue; B(g, iw, 0.022, 0.03, frameMat, 0, z, 0); }
    if (rise && rise >= iw / 2 - 0.01) for (const a of [45, 90, 135]) { const R = iw / 2; const b = B(g, 0.02, R, 0.03, frameMat, Math.cos(a * D2R) * R / 2, 0.05 + spring + Math.sin(a * D2R) * R / 2, 0); b.rotation.z = (a - 90) * D2R; }
  }
  return g;
}
function shutter(w, h) {
  const g = new THREE.Group();
  for (let i = 0; i < Math.max(3, Math.round(w / 0.11)); i++) { const bw = w / Math.max(3, Math.round(w / 0.11)); B(g, bw - 0.006, h, 0.03, MAT.shutter, -w / 2 + bw * (i + 0.5), h / 2, 0); }
  for (const z of [0.2, h - 0.2]) B(g, w - 0.04, 0.08, 0.025, MAT.shutter, 0, z, 0.025);
  const dg = B(g, 0.06, Math.hypot(w, h - 0.4) * 0.9, 0.025, MAT.shutter, 0, h / 2, 0.025); dg.rotation.z = Math.atan2(w, h - 0.4);
  return g;
}
function hinge(parent, leafObj, pivotU, openAng, startOpen, seg, label, pivotW = 0) {
  const p = new THREE.Group(); p.position.set(pivotU, 0, pivotW); p.userData.keep = true; parent.add(p);
  leafObj.position.set(-pivotU, 0, -pivotW); p.add(leafObj);
  const st = { open: startOpen, o: p, prop: 'ry', soft: true, v: 0, target: startOpen ? openAng : 0, cur: startOpen ? openAng : 0 };
  p.rotation.y = st.cur;
  ANIM.push(st);
  if (seg) seg.on = !startOpen;
  const toggle = () => { st.open = !st.open; st.target = st.open ? openAng : 0; if (seg) seg.on = !st.open; };
  leafObj.traverse(m => { if (m.isMesh) { m.userData.interact = toggle; m.userData.label = label; INTER.push(m); } });
  return st;
}

function buildOpenings(G) {
  MAT.frame = MAT.steel;
  MAT.shutter = new THREE.MeshStandardMaterial({ ...pbr('planks', { map: T.lambris, roughness: 0.8 }), color: 0xb7c2aa });
  const lvG = { '-1': G.ss, 0: G.rdc, 1: G.et }, FRAMES = [];
  for (const op of O) {
    const out = outsideSign(op), grp = lvG[op.lv];
    const ext = out !== 0;
    const off = ext ? out * 0.12 : 0;                 // menuiserie en retrait dans l'ébrasement
    const g = frameAt(op, off); grp.add(g); FRAMES.push(g); op.frame = g;
    const flip = ext ? out : 1, fix = frameAt(op, off); fixedOf(G, op.lv).add(fix);     // parties fixes peintes
    const doorSeg = () => pushSeg(op.ax, op.c, op.a - op.w / 2, op.a + op.w / 2, op.z, op.z + 2.2, { on: true });
    { const r = ext ? sidesOf(op).find(q => q) : null;
      if (r && !r.wallMat && ['win', 'pf', 'entry'].includes(op.k)) reveal(fix, op, -out * 0.222, -out * (op.k === 'win' ? 0.02 : 0.045), op.k === 'win');
      if (op.k === 'glassdoor') for (const e of [-1, 1]) reveal(fix, op, e * 0.102, e * 0.02, false); }
    if (op.k === 'win') {
      const gz = glazed(op.w, op.h, op.rise, {}); g.add(gz);
      if (op.frost) gz.children[1].material = MAT.glassFrost;
      if (ext) {
        const sill = Bf(g, op.w + 0.16, 0.06, 0.32, MAT.dalleExt, 0, -0.06, out * 0.24); sill.castShadow = true;
        // crémone côté intérieur : tringle + poignée olive en laiton
        if (op.w >= 0.6 && op.h >= 0.9) {
          const hy = Math.min(1.1, op.h * 0.5), zi = -out * 0.045;
          C(g, 0.006, 0.006, op.h - 0.2, MAT.brass, 0, op.h / 2, zi, 8);
          B(g, 0.03, 0.07, 0.012, MAT.brass, 0, hy - 0.035, zi);
          const lv = C(g, 0.008, 0.01, 0.11, MAT.brass, 0, hy - 0.06, zi - out * 0.012, 10); lv.rotation.z = 0.08;
          S(g, 0.014, MAT.brass, 0, hy - 0.115, zi - out * 0.012, 1, 1.4, 1, 10);
        }
        if (!op.rise && op.w < 1.3) for (const s of [-1, 1]) {
          const sh = shutter(op.w / 2, op.h); sh.position.set(s * (op.w / 2 + op.w / 4 + 0.03), 0, out * 0.47); if (out < 0) sh.rotation.y = Math.PI; g.add(sh);
        }
      }
    } else if (op.k === 'pf' || op.k === 'glassdoor') {
      const spring = op.h - op.w / 2;
      if (op.rise) { // imposte fixe en éventail
        const fan = new THREE.Group(); fan.position.y = spring - 0.02; g.add(fan);
        const fm = MAT.frame.clone(); fm.side = THREE.DoubleSide; MAT.frameDS = MAT.frameDS || fm;
        for (const dz of [-0.03, 0.03]) { const ring = new THREE.Mesh(new THREE.RingGeometry(op.w / 2 - 0.05, op.w / 2, 28, 1, 0, Math.PI), MAT.frameDS); ring.position.z = dz; fan.add(ring); }
        const gl = new THREE.Mesh(new THREE.CircleGeometry(op.w / 2 - 0.05, 20, 0, Math.PI), MAT.glass); fan.add(gl);
        B(fan, op.w, 0.05, 0.06, MAT.frame, 0, 0.0, 0);
        for (const a of [30, 60, 90, 120, 150]) { const b = B(fan, 0.02, op.w / 2 - 0.05, 0.03, MAT.frame, Math.cos(a * D2R) * (op.w / 4), Math.sin(a * D2R) * (op.w / 4), 0); b.rotation.z = (a - 90) * D2R; }
      }
      const lh = op.rise ? spring - 0.03 : op.h;
      const seg = doorSeg();
      const wl = op.w / 2;
      for (const s of [-1, 1]) {
        const leafG = new THREE.Group();
        const lf = glazed(wl, lh, 0, {}); lf.position.x = s * wl / 2; leafG.add(lf);
        S(leafG, 0.02, MAT.brass, s * 0.06, 1.05, 0.04);
        if (PERF4) compact(leafG);
        const angOpen = -s * 1.75 * flip;
        hinge(g, leafG, s * op.w / 2, angOpen, true, seg, op.k === 'pf' ? 'Porte-fenêtre' : 'Porte vitrée');
      }
    } else if (op.k === 'door') {
      const seg = doorSeg(), k = op.ax === 'x' ? -1 : 1, [side, hand, deg] = op.d, [rA, rB] = sidesOf(op);
      const near = [rA, rB].map(r => r?.id), style = op.lv === -1 ? 'brut' : near.includes('cuisine') || near.includes('bureau') ? 'sauge' : 'blanc';
      // épaisseur réelle du mur : 10 cm de part et d'autre, plus les 40 cm de pierre côté garage
      const stone = op.lv === 0 && op.ax === 'y' && op.c === 0, faces = [stone ? 0.4 : 0.1, 0.1];
      const D = interiorDoor(fix, op, { sl: side * k, hand, deg, faces, sill: rA?.floor !== rB?.floor, style });
      hinge(g, D.leaf, D.pivot[0], D.ang, true, seg, 'Porte', D.pivot[1]);
    } else if (op.k === 'entry') {
      const spring = op.h - op.w / 2, seg = doorSeg();
      const lf = oakLeaf(-op.w / 2 + 0.02, op.w / 2 - 0.02, spring - 0.01, 0.07, -op.w / 2 + 0.02, flip, { n: 6, knocker: true });
      ironHandle(lf, op.w / 2 - 0.13, 1.05, 0.035 * flip, flip); ironHandle(lf, op.w / 2 - 0.13, 1.05, -0.035 * flip, -flip);
      if (PERF4) compact(lf);
      hinge(g, lf, -op.w / 2 + 0.02, 1.4 * flip, false, seg, "Porte d'entrée");
      const fan = new THREE.Group(); fan.position.y = spring; g.add(fan);
      const sh = new THREE.Shape(); sh.absarc(0, 0, op.w / 2, 0, Math.PI, false);
      const ring = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: false, curveSegments: 20 }), MAT.oakPlank); ring.position.z = -0.03; fan.add(ring);
      B(g, op.w, 0.07, 0.09, MAT.oakPlank, 0, spring + 0.03, 0);
      // lanternes
      if (ext) for (const s of [-1, 1]) {
        const l = new THREE.Group(); l.position.set(s * (op.w / 2 + 0.45), 2.0, out * 0.5); g.add(l);
        B(l, 0.2, 0.32, 0.2, MAT.iron, 0, 0, 0); B(l, 0.16, 0.26, 0.21, MAT.bulb, 0, 0, 0); B(l, 0.24, 0.04, 0.24, MAT.iron, 0, 0.18, 0);
      }
    } else if (op.k === 'garage') {
      const spring = op.h - op.rise, seg = doorSeg();
      for (const s of [-1, 1]) {
        const lf = oakLeaf(s < 0 ? -op.w / 2 + 0.01 : 0.003, s < 0 ? -0.003 : op.w / 2 - 0.01, spring - 0.01, 0.06, s * (op.w / 2 - 0.01), flip, { n: 6 });
        ironHandle(lf, s * 0.11, 1.1, 0.03 * flip, flip);
        if (s > 0) Bf(lf, 0.06, spring - 0.03, 0.016, MAT.oakPlank, 0.006, 0.005, 0.037 * flip);      // battement : recouvre le joint des deux vantaux
        if (PERF4) compact(lf);
        hinge(g, lf, s * op.w / 2, s * 1.6 * flip, false, seg, 'Porte de garage');
      }
      const top = new THREE.Mesh(new THREE.ExtrudeGeometry(archPath(new THREE.Shape(), -op.w / 2, op.w / 2, 0, op.rise, op.rise * 0.999), { depth: 0.06, bevelEnabled: false }), MAT.oakPlank);
      top.position.set(0, spring, -0.03); g.add(top);
    } else if (op.k === 'secret') {
      // casier à bouteilles pivotant (côté cave = -Z local)
      const seg = doorSeg();
      const rk = new THREE.Group();
      B(rk, op.w, op.h, 0.04, MAT.oakDark, 0, op.h / 2, -0.12);
      for (const s2 of [-1, 1]) B(rk, 0.05, op.h, 0.36, MAT.oakFurn, s2 * (op.w / 2 - 0.025), op.h / 2, -0.3);
      for (let j = 0; j <= 9; j++) B(rk, op.w, 0.025, 0.36, MAT.oakFurn, 0, 0.05 + j * 0.21, -0.3);
      const bg = new THREE.CylinderGeometry(0.037, 0.037, 0.3, 10); bg.rotateX(Math.PI / 2);
      const ms = [];
      let gold = null;
      for (let j = 0; j < 9; j++) for (let i = 0; i < 6; i++) {
        const u = -op.w / 2 + 0.12 + i * 0.152, z = 0.13 + j * 0.21;
        if (i === 3 && j === 4) { gold = [u, z]; continue; }
        const m = new THREE.Matrix4().makeTranslation(u, z, -0.32); ms.push(m);
      }
      const im = new THREE.InstancedMesh(bg, MAT.bottle, ms.length); ms.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = true; rk.add(im);
      const gb = new THREE.Mesh(bg, MAT.bottle); gb.position.set(gold[0], gold[1], -0.32); rk.add(gb);
      const cap = C(rk, 0.016, 0.016, 0.08, MAT.bottleGold, gold[0], gold[1], -0.5, 10); cap.rotation.x = Math.PI / 2;
      const st = hinge(g, rk, op.w / 2, 1.5, false, seg, 'Bouteille secrète');
      LIGHTS.secret = st;
      // seule la bouteille dorée déclenche l'ouverture
      rk.traverse(m => { if (m.isMesh && m !== gb && m !== cap) { delete m.userData.interact; const k = INTER.indexOf(m); if (k >= 0) INTER.splice(k, 1); } });
    } else if (op.k === 'glass') {
      // façade vitrée du gym : poteaux acier, panneaux, un coulissant
      const n = Math.round(op.w / 1.1), pw = op.w / n;
      B(g, op.w, 0.1, 0.12, MAT.frame, 0, op.h - 0.05, 0);
      B(g, op.w, 0.05, 0.12, MAT.frame, 0, 0.025, 0);
      for (let i = 0; i <= n; i++) B(g, 0.07, op.h, 0.12, MAT.frame, -op.w / 2 + i * pw, op.h / 2, 0);
      const gapI = op.gap ? Math.floor((((op.gap[0] + op.gap[1]) / 2) - (op.a - op.w / 2)) / pw) : -1;
      for (let i = 0; i < n; i++) {
        const pg = new THREE.Group();
        const gl = new THREE.Mesh(new THREE.PlaneGeometry(pw - 0.07, op.h - 0.15), MAT.glass); gl.position.y = op.h / 2; pg.add(gl);
        B(pg, pw - 0.07, 0.03, 0.03, MAT.frame, 0, op.h * 0.62, 0);
        pg.position.x = -op.w / 2 + (i + 0.5) * pw; g.add(pg);
        if (i === gapI) {
          pg.userData.keep = true;
          const st = { open: true, o: pg, prop: 'x', target: pg.position.x + pw * 0.9, cur: pg.position.x + pw * 0.9, base: pg.position.x };
          pg.position.z = -0.05 * flip; pg.position.x = st.cur; ANIM.push(st);
          const seg = pushSeg(op.ax, op.c, op.gap[0], op.gap[1], 0, 2.5, { on: false });
          const toggle = () => { st.open = !st.open; st.target = st.open ? st.base + pw * 0.9 : st.base; seg.on = !st.open; };
          pg.traverse(m => { if (m.isMesh) { m.userData.interact = toggle; m.userData.label = 'Baie coulissante'; INTER.push(m); } });
        }
      }
      // collisions de la façade (hors coulissant)
      const a0 = op.a - op.w / 2, a1 = op.a + op.w / 2;
      segAdd(op.ax, op.c, a0, a1, 0, 2.6, op.gap ? [op.gap] : []);
    }
  }
  // encadrement en calcaire des baies libres intérieures (5 mm de saillie de chaque côté, retour dans le tableau) : arête nette
  for (const op of O) if (op.k === 'open' && op.lv >= 0) {
    const e = 0.11, i = 0.012, full = op.rise >= op.w / 2 - 0.01, sh = new THREE.Shape();
    // contour en U : montants et voussure d'un seul tenant (extérieur puis intérieur)
    const arc = (w, h, r) => archPath(new THREE.Path(), -w / 2, w / 2, 0, h, r).getPoints(24).slice(1, -1);
    const out = arc(op.w + 2 * e, op.h + e, op.rise ? (full ? op.w / 2 + e : op.rise) : 0), inn = arc(op.w - 2 * i, op.h - i, op.rise ? (full ? op.w / 2 - i : op.rise) : 0);
    sh.setFromPoints([...out, new THREE.Vector2(-op.w / 2 - e, 0), new THREE.Vector2(-op.w / 2 + i, 0), ...inn.reverse()]);
    const m = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.236, bevelEnabled: true, bevelSize: 0.006, bevelOffset: -0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 24 }), MAT.calcaire);
    m.position.z = -0.118; op.frame.add(m);
  }
  // passe 4 : chaque baie fixe devient un objet par matériau (vantaux mobiles exclus : pivots « keep »)
  if (PERF4) {
    // fenêtres extérieures fixes : regroupées par pan de façade (même ligne de mur, même niveau) en un objet par matériau
    const WALL = new Map();
    for (const op of O) if (op.k === 'win' && op.frame && isExterior(op)) {
      const key = op.lv + '|' + op.ax + '|' + op.c;
      let w = WALL.get(key); if (!w) { w = new THREE.Group(); w.name = 'fenetres'; lvG[op.lv].add(w); WALL.set(key, w); }
      w.add(op.frame); op.frame = null;   // plus de tri par pièce pour celles-ci (toujours visibles)
    }
    const walls = new Set(WALL.values());
    for (const g of FRAMES) if (!walls.has(g.parent)) compact(g);
    for (const g of Object.values(FIXED)) { compact(g); for (const m of g.children) if (m.isMesh) m.castShadow = false; }
    for (const w of WALL.values()) compact(w);
  }
}
// Murs de liaison : fermeture des tableaux de baies sur les murs de refend (rien à faire)
export function floorExists(lv, x, y) {
  if (lv === 0) {
    if (inRect([9.8, 8.2, 11, 11.4], x, y)) return false;
    return x > -29.5 && x < 44.5 && y > -31.5 && y < 41.5;
  }
  return roomsAt(lv).some(r => inRect(r.r, x, y) && !(r.holes || []).some(h => inRect(h, x, y)));
}
export function roomAt(x, y, z) {
  const lv = z < -0.5 ? -1 : z < 2.9 ? 0 : 1;
  return roomsAt(lv).find(r => inRect(r.r, x, y)) || null;
}

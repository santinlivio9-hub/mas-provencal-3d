// Visite guidée : parcours caméra défini par des points clés (repère plan : x est, y nord, z hauteur des yeux absolue)
import * as THREE from 'three';
import { ROOM, OPENINGS, LVZ } from './house.js';

// p : position de la caméra · l : point regardé · v : vitesse d'arrivée (m/s) · hold : pause (s) à l'arrivée
// dur : durée imposée du trajet (s), à la place de v · cap : légende affichée à partir de ce point · act : action à l'arrivée · cut : coupe franche (fondu) vers ce point
const sz = y => 3.1 * (11.4 - y) / 3.9;          // hauteur des marches de l'escalier principal
const cz = y => -2.8 * (y - 8.2) / 3.2;          // hauteur des marches de l'escalier de cave
const E = 1.62;                                   // hauteur des yeux
export const KEYS = [
  // ---- survol (raccourci) puis allée d'oliviers et garage
  { p: [-30, -40, 24], l: [12, -6, 0], cap: 'Le mas et son jardin' },
  { p: [12, -44, 16], l: [16, -8, 1], v: 6 },
  { p: [42, -8, 18], l: [10, 6, 2], v: 6 },
  { p: [22, 42, 16], l: [0, 22, 0], v: 6 },
  { p: [-2, 52, 9], l: [-5, 30, 1.6], v: 5, cap: "L'allée d'oliviers" },
  { p: [-5, 44, 3.2], l: [-5, 30, 1.6], v: 2.5 },
  { p: [-5, 40, 1.7], l: [-5, 28, 1.6], v: 2 },
  { p: [-5, 28, 1.7], l: [-4, 16, 1.6], v: 1.6 },
  { p: [-3.6, 17.5, 1.7], l: [-3, 12, 1.5], v: 1.5 },
  { p: [-2.6, 13.6, 1.65], l: [-3.5, 8, 1.3], v: 1.2, cap: 'Garage' },          // porte nord (x = -2,6)
  { p: [-2.6, 11.4, 1.65], l: [-5.2, 6.6, 0.8], v: 1, hold: 0.9 },              // les deux voitures
  // ---- entrée, WC, couloir, bureau, suite parentale
  { cut: true, p: [9, 11.4, 1.65], l: [9, 8, 1.5], cap: 'Entrée' },
  { p: [8.9, 10.1, E], l: [6, 9.5, 1.4], v: 1 },
  { p: [8.15, 9.65, E], l: [5, 9.5, 1.2], v: 0.9, cap: 'WC et vestiaire', room: 'wc', hold: 0.6 },   // porte x = 7, y = 9,5
  { p: [8.9, 8.0, E], l: [11, 7.6, 1.5], v: 1.1 },
  { p: [10.4, 7.6, E], l: [13, 7.6, 1.5], v: 1 },                               // passage x = 11, y = 7,6
  { p: [12.4, 7.6, E], l: [17.5, 7.8, 1.5], v: 1, cap: 'Couloir' },
  { p: [13.0, 7.95, E], l: [13.5, 10, 1.4], v: 0.9 },                            // porte du bureau x = 13, y = 8,2
  { p: [13.0, 9.1, E], l: [16, 10.6, 1.1], v: 0.9, cap: 'Bureau', room: 'bureau', hold: 0.8 },
  { p: [13.0, 7.9, E], l: [16, 7.6, 1.5], v: 1 },
  { p: [15.2, 7.6, E], l: [17.5, 7.6, 1.5], v: 1.1 },
  { p: [17.45, 7.6, E], l: [17.5, 5, 1.4], v: 1 },                               // porte x = 17,5, y = 7
  { p: [17.5, 6.1, E], l: [21.5, 3, 0.9], v: 0.9, cap: 'Suite parentale', room: 'chambre', hold: 0.9 },
  { p: [19.4, 5.8, E], l: [19.5, 9, 1.4], v: 0.9 },
  { p: [19.5, 7.9, E], l: [19.5, 11.6, 1.3], v: 0.8, cap: 'Dressing', room: 'dressing', hold: 0.6 },     // porte x = 19,5, y = 7
  { p: [19.8, 9.5, E], l: [23, 9.5, 1.3], v: 0.8 },
  { p: [22.0, 9.5, E], l: [23.6, 10.6, 1.1], v: 0.8, cap: "Salle d'eau", room: 'sdbp', hold: 0.7 },  // porte x = 21, y = 9,5
  // ---- salon, cuisine, cellier, terrasse, piscine, pool house, home gym
  { cut: true, p: [9.0, 6.4, E], l: [12, 4, 1.5], cap: 'Salon cathédrale' },
  { p: [10.6, 5.2, E], l: [13, 3.5, 2], v: 1 },
  { p: [12.2, 4.6, E], l: [12.5, 3.6, 6.2], v: 0.9, hold: 2 },
  { p: [10.6, 3.6, E], l: [6, 3.5, 1.2], v: 0.9 },
  { p: [9.2, 3.5, E], l: [4, 3.5, 1.2], v: 1 },                                  // porte vitrée x = 8, y = 3,5
  { p: [6.8, 3.5, E], l: [1, 3.5, 1.1], v: 1, cap: 'Cuisine', room: 'cuisine', hold: 0.8 },
  { p: [6.3, 5.6, E], l: [2, 6.5, 1.3], v: 0.9 },
  { p: [3.2, 5.85, E], l: [2, 9, 1.3], v: 0.9 },
  { p: [2.0, 6.3, E], l: [2, 10.5, 1.2], v: 0.8, cap: 'Cellier', room: 'cellier', hold: 0.6 },          // porte x = 2, y = 7
  { p: [4.0, 5.8, E], l: [6.5, 3, 1.3], v: 1 },
  { p: [6.4, 4.6, E], l: [6.3, 1, 1.3], v: 1 },
  { p: [6.3, 1.4, E], l: [4, -1, 1.4], v: 1 },
  { p: [4.4, 0.5, E], l: [4.2, -3, 1.5], v: 0.9 },                              // porte-fenêtre x = 4, y = 0
  { p: [4.3, -1.3, E], l: [10, -3, 1.8], v: 1, cap: 'Terrasse sous la pergola', hold: 0.7 },
  { p: [8.3, -4.6, E], l: [12, -6, 1.6], v: 1.1 },
  { p: [11.5, -5.0, E], l: [14, -9, 1], v: 1.1 },
  { p: [11.6, -7.4, E], l: [20, -13, 0], v: 1.2 },
  { p: [14.0, -8.9, 1.55], l: [22, -13.5, -0.2], v: 1.2, cap: 'Piscine' },
  { p: [18.0, -9.2, 1.55], l: [24, -14, 0], v: 1, hold: 0.8 },
  // pool house : 4 m de large, il faut ~8 m de recul en portrait -> léger mouvement de grue au-dessus de la piscine
  { p: [21.5, -10.8, 2.5], l: [29, -13, 1.3], v: 1.2 },
  { p: [22.6, -12.6, 3.0], l: [30.2, -13.1, 1.1], v: 1, cap: 'Pool house', hold: 0.8 },     // arche ouest (x = 28, y = -14 à -12)
  { p: [26.6, -8.8, E], l: [28, -3, 1.4], v: 1.3 },
  { p: [27.6, -6.0, E], l: [28, -2, 1.4], v: 1.2 },
  { p: [27.75, -3.5, E], l: [29.8, 0, 1.4], v: 1.2 },
  { p: [29.0, -1.3, E], l: [29.8, 1, 1.4], v: 1 },
  { p: [29.8, -0.3, E], l: [28, 3, 1.3], v: 0.9 },                               // baie coulissante x = 29,15 à 30,4
  { p: [29.8, 0.6, E], l: [25.5, 3.6, 1.1], v: 0.8, cap: 'Home gym', room: 'gym', from: [29.8, 0.45], hold: 0.8 },
  // ---- potager et verger
  { cut: true, p: [-3.2, -10.6, 1.75], l: [-6, -4.5, 0.6], cap: 'Potager et verger' },
  { p: [-5.5, -10.8, 1.75], l: [-10, -6, 0.6], v: 1.1 },
  { p: [-8.0, -10.6, 1.75], l: [-16, -16, 1.6], v: 1.1, hold: 0.7 },
  // ---- étage : mezzanine, chambres d'enfants, salle de bain, chambre d'invité, lingerie
  { cut: true, p: [12.4, 7.4, 3.1 + E], l: [12.5, 2.5, 1.2], cap: 'Mezzanine' },
  { p: [10.6, 7.3, 3.1 + E], l: [7, 7.4, 4.5], v: 1 },
  { p: [8.6, 7.45, 3.1 + E], l: [6, 7.3, 4.5], v: 1 },                          // passage x = 8, y = 7,5
  { p: [6.6, 7.3, 3.1 + E], l: [6, 4, 4.2], v: 1 },
  { p: [6.0, 7.15, 3.1 + E], l: [6, 2.5, 3.9], v: 0.8, cap: 'Chambre enfant 2', room: 'ch2', hold: 0.6 },   // porte x = 6, y = 6,5
  { p: [5.4, 7.35, 3.1 + E], l: [5.0, 10.6, 4.0], v: 0.8, cap: 'Salle de bain', room: 'sdbc', hold: 0.6 },   // porte x = 5,4, y = 8
  { p: [2.1, 7.2, 3.1 + E], l: [2, 2.5, 3.9], v: 1, cap: 'Chambre enfant 1', room: 'ch1', hold: 0.6 },      // porte x = 2, y = 6,5
  { p: [2.0, 7.35, 3.1 + E], l: [1.8, 11, 3.9], v: 0.5, cap: 'Chambre enfant 3', room: 'ch3', hold: 0.6 },  // porte x = 2, y = 8
  { p: [5.0, 7.3, 3.1 + E], l: [9, 7.4, 4.5], v: 1.1 },
  { p: [8.6, 7.45, 3.1 + E], l: [12, 7.4, 4.5], v: 1.2 },
  { p: [12.0, 7.35, 3.1 + E], l: [16, 8, 4.5], v: 1.2 },
  { p: [15.6, 7.6, 3.1 + E], l: [18, 8, 4.5], v: 1.2 },
  { p: [17.6, 8.0, 3.1 + E], l: [18.6, 6, 4.4], v: 1 },                          // passage x = 17, y = 8
  { p: [18.6, 7.2, 3.1 + E], l: [20, 3, 3.9], v: 0.9, cap: "Chambre d'invité", room: 'invite' },        // porte x = 18,6, y = 6,5
  { p: [18.9, 5.6, 3.1 + E], l: [22, 2.5, 3.8], v: 0.9, hold: 0.6 },
  { p: [21.9, 5.4, 3.1 + E], l: [22, 9.5, 4.0], v: 0.9, cap: "Salle d'eau invité", room: 'sdei', via: [[22.35, 5.2]], hold: 0.6 }, // porte x = 22, y = 6,5
  { p: [19.0, 5.7, 3.1 + E], l: [18.6, 8, 4.3], v: 1 },
  { p: [18.65, 7.3, 3.1 + E], l: [18.7, 10, 4.2], v: 0.9 },
  { p: [18.7, 8.3, 3.1 + E], l: [17.4, 11.2, 3.9], v: 0.8, cap: 'Lingerie', room: 'linge', hold: 0.6 },     // porte x = 18,7, y = 9
  // ---- sous-sol (pas de rendu des caméras de surveillance pendant la visite guidée)
  // dur : durée imposée (s) du trajet vers ce point ; 48 s en tout, de la première marche au pas de tir
  { cut: true, p: [10.4, 7.7, E], l: [10.4, 10.2, -1.5], cap: 'Escalier de cave' },
  { p: [10.4, 9.6, cz(9.6) + E], l: [10.4, 12, -2.3], dur: 2.7 },
  { p: [10.4, 11.4, -2.8 + E], l: [12.6, 11.3, -1.6], dur: 2.6 },
  { p: [11.6, 11.38, -2.8 + E], l: [13.7, 10.2, -1.6], dur: 1.8, cap: 'Cave voûtée', hold: 1.6 },      // passage x = 11,2, y = 11,5
  { p: [12.45, 11.42, -2.8 + 1.5], l: [12.4, 10.65, -1.85], dur: 2.8, cap: 'Le tonneau et les bouteilles', hold: 1.2 },
  { p: [12.55, 11.36, -2.8 + E], l: [14, 10.7, -1.75], dur: 1.3, cap: 'Le casier secret', act: 'secret', hold: 3.4 },       // il pivote entièrement avant le départ
  { p: [14.0, 10.72, -2.8 + E], l: [16.5, 9.8, -1.5], dur: 1.8 },
  { p: [14.75, 10.6, -2.8 + E], l: [17.6, 9.2, -1.6], dur: 1.0, cap: 'Bunker · salle de garde', hold: 1.7 },
  { p: [16.75, 9.65, -2.8 + E], l: [18.87, 9.75, -1.5], dur: 2.3, cap: "Mur d'armes", hold: 1.6 },
  { p: [16.35, 9.5, -2.8 + E], l: [16.1, 11.5, -1.5], dur: 2.1, cap: 'Écrans de surveillance', hold: 1.6 },
  { p: [16.9, 9.9, -2.8 + E], l: [15.3, 7.5, -1.8], dur: 2.3, cap: 'Couchettes et réserves', hold: 1.6 },
  { p: [18.45, 8.0, -2.8 + E], l: [18.5, 5, -1.4], dur: 1.6 },                   // porte x = 18,5, y = 7
  { p: [18.55, 6.5, -2.8 + E], l: [22.5, 6.5, -1.3], dur: 1.0 },
  { p: [22.2, 6.5, -2.8 + E], l: [22.5, 4, -1.3], dur: 1.7 },                    // porte x = 22,5, y = 6
  { p: [22.6, 5.4, -2.8 + E], l: [16, 4, -1.5], dur: 0.9 },
  { p: [22.9, 4.5, -2.8 + E], l: [14, 4, -1.5], dur: 1.5, cap: 'Pas de tir', hold: 2.4 },
  { p: [21.9, 4.05, -2.8 + E], l: [7, 4, -1.4], dur: 2.0, cap: 'Vers la cible', act: 'target', hold: 3.2 },
  // ---- fin dehors : l'heure glisse de 17 h 30 à 20 h 30
  { cut: true, p: [-1, -24, 2.0], l: [12, 4, 3], cap: 'Coucher de soleil', sunset: true },
  { p: [8, -28, 4.5], l: [12, 3, 3], v: 0.9 },
  { p: [22, -30, 8], l: [12, 2, 3], v: 0.9, hold: 1.5 },
];
const SUN0 = 17.5, SUN1 = 20.5;
// réglage global du rythme : vitesses ci-dessus x2,8 au sol (x1,4 par rapport à la version précédente), x3,5 en survol ;
// les pauses sont données en secondes (0,6 à 1 s, 2 s pour le salon cathédrale et le casier secret)
const PACE = { ground: 2.2, air: 3.0, sunset: 1.8, hold: 1 };   // travellings plus lents (passe 3)

// recadrage des arrêts « pièce » : la caméra se place dans l'encadrement de la porte par laquelle on arrive
// (0,35 m à l'intérieur), à 1,45 m de haut, et vise le centre de la pièce (ou k.poi) 6° sous l'horizon,
// pour montrer la pièce entière en grand angle plutôt qu'un objet
const EYE = 1.45, DOORS = /^(door|open|glassdoor|secret|entry)$/;
function frameRoom(k) {
  const r = ROOM[k.room]; if (!r) return;
  const [x0, y0, x1, y1] = r.r, base = LVZ[r.lv];
  let best = k.from ? { cx: k.from[0], cy: k.from[1], n: [0, 0] } : null, bd = 1e9;
  if (!best) for (const op of OPENINGS) {
    if (op.lv !== r.lv || !DOORS.test(op.k)) continue;
    let n = null, cx, cy;
    if (op.ax === 'x' && op.a > x0 && op.a < x1) { if (Math.abs(op.c - y0) < 0.01) n = [0, 1]; else if (Math.abs(op.c - y1) < 0.01) n = [0, -1]; cx = op.a; cy = op.c; }
    if (op.ax === 'y' && op.a > y0 && op.a < y1) { if (Math.abs(op.c - x0) < 0.01) n = [1, 0]; else if (Math.abs(op.c - x1) < 0.01) n = [-1, 0]; cx = op.c; cy = op.a; }
    if (!n) continue;
    const d = Math.hypot(cx - k.p[0], cy - k.p[1]); if (d < bd) { bd = d; best = { cx, cy, n }; }
  }
  if (!best) return;
  const inset = k.inset ?? 0.35, px = best.cx + best.n[0] * inset, py = best.cy + best.n[1] * inset;
  const cx = k.poi ? k.poi[0] : (x0 + x1) / 2, cy = k.poi ? k.poi[1] : (y0 + y1) / 2;
  const dist = Math.max(1, Math.hypot(cx - px, cy - py));
  k.p = [px, py, base + EYE]; k.l = [cx, cy, base + EYE - Math.tan(6 * Math.PI / 180) * dist];
  if (!k.from) k.door = { cx: best.cx, cy: best.cy, n: best.n };
}
for (const k of KEYS) if (k.room) frameRoom(k);
// approche par la porte : un point 0,5 m devant la porte avant l'arrêt et le même point après,
// pour que la courbe passe droit dans l'encadrement (jamais à travers un montant)
{
  const out = [];
  KEYS.forEach((k, i) => {
    if (!k.door || k.cut) { out.push(k); return; }
    const d = k.door, o = [d.cx - d.n[0] * 0.5, d.cy - d.n[1] * 0.5, k.p[2]], nx = KEYS[i + 1];
    for (const v of k.via || []) out.push({ p: [v[0], v[1], k.p[2]], l: k.l, v: 0.9 });
    out.push({ p: o, l: k.l, v: 0.8 }, k);
    // on ressort par la porte seulement si la suite du parcours est hors de la pièce
    const r = ROOM[k.room].r, inRoom = nx && !nx.cut && nx.p[0] > r[0] && nx.p[0] < r[2] && nx.p[1] > r[1] && nx.p[1] < r[3];
    if (!inRoom) { out.push({ p: o, l: nx && !nx.cut ? nx.p : k.l, v: 0.8 }); for (const v of [...(k.via || [])].reverse()) out.push({ p: [v[0], v[1], k.p[2]], l: nx ? nx.p : k.l, v: 0.9 }); }
  });
  KEYS.splice(0, KEYS.length, ...out);
}

// conversion plan -> Three
const V = (p) => new THREE.Vector3(p[0], p[2], -p[1]);
const sstep = t => t * t * (3 - 2 * t);

export function createTour(ctx) {
  // découpe en plans : une coupe franche démarre un nouveau plan (courbe indépendante)
  const shots = [];
  for (const k of KEYS) { if (k.cut || !shots.length) shots.push([]); shots[shots.length - 1].push(k); }
  // segments chronométrés : {shot, i (index du point d'arrivée dans le plan), t0, dur, ease}
  const segs = []; let T = 0;
  const curves = shots.map(sh => ({
    pos: new THREE.CatmullRomCurve3(sh.map(k => V(k.p)), false, 'centripetal'),
    look: new THREE.CatmullRomCurve3(sh.map(k => V(k.l)), false, 'centripetal'),
  }));
  shots.forEach((sh, s) => {
    sh.forEach((k, i) => {
      if (i === 0) { segs.push({ s, i: 0, t0: T, dur: k.cut ? 0.9 : 0.6, still: true, k }); T += k.cut ? 0.9 : 0.6; }
      else {
        const prev = sh[i - 1], d = V(prev.p).distanceTo(V(k.p));
        const easeIn = i === 1 || !!prev.hold, easeOut = i === sh.length - 1 || !!k.hold;
        const f = easeIn && easeOut ? 1.5 : easeIn || easeOut ? 1.35 : 1;
        const pace = shots[s][0].sunset ? PACE.sunset : (k.p[2] > 6 || prev.p[2] > 6) ? PACE.air : PACE.ground;
        const dur = k.dur || Math.max(0.4, d / ((k.v || 1) * pace)) * f;
        segs.push({ s, i, t0: T, dur, easeIn, easeOut, k }); T += dur;
      }
      if (k.hold) { const hd = k.hold * PACE.hold; segs.push({ s, i, t0: T, dur: hd, still: true, k: null }); T += hd; }
    });
  });
  const total = T;
  // numérotation des arrêts légendés (« 7 / 31 »)
  const CAPS = KEYS.filter(k => k.cap); CAPS.forEach((k, i) => { k.capN = i + 1; });
  const sunsetSeg = segs.find(g => g.k?.sunset);
  const sunT0 = sunsetSeg ? sunsetSeg.t0 : total;

  const st = { on: false, paused: false, t: 0, seg: -1, cap: '', fade: 0, hour0: 17.5, lastEnv: 0, held: 0 };
  const q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3(), look = new THREE.Vector3();

  // portes : un état d'animation par vantail, avec sa position et la fonction qui l'actionne
  let doors = null;
  function findDoors() {
    doors = [];
    const seen = new Map();
    for (const m of ctx.INTER) {
      let o = m; let anim = null;
      while (o && !anim) { anim = ctx.ANIM.find(a => a.o === o) || null; o = o.parent; }
      if (!anim || seen.has(anim)) continue;
      const w = new THREE.Vector3(); anim.o.getWorldPosition(w);
      const d = { anim, mesh: m, label: m.userData.label || '', pos: w };
      seen.set(anim, d); doors.push(d);
    }
  }
  const isDoor = d => !/Cible|Bouteille/.test(d.label);
  function act(name) {
    if (!doors) findDoors();
    if (name === 'secret') { const d = doors.find(d => /Bouteille/.test(d.label)); if (d && !d.anim.open) d.mesh.userData.interact(); }
    if (name === 'target') { const d = doors.find(d => /Cible/.test(d.label)); if (d && !d.anim.open) d.mesh.userData.interact(); }
    ctx.onShadow();
  }
  function openNear(p) {
    if (!doors) findDoors();
    for (const d of doors) {
      if (!isDoor(d) || d.anim.open) continue;
      if (Math.abs(d.pos.y - p.y) > 2.2) continue;
      if (Math.hypot(d.pos.x - p.x, d.pos.z - p.z) < 3.4) { d.mesh.userData.interact(); ctx.onShadow(); }
    }
  }

  function poseAt(t, out, outLook) {
    let k = segs.length - 1;
    while (k > 0 && segs[k].t0 > t) k--;
    const g = segs[k], c = curves[g.s], n = shots[g.s].length - 1;
    let u;
    if (g.still) u = g.i / n;
    else {
      let f = Math.min(1, Math.max(0, (t - g.t0) / g.dur));
      if (g.easeIn && g.easeOut) f = sstep(f);
      else if (g.easeIn) f = easeIn(f);
      else if (g.easeOut) f = 1 - easeIn(1 - f);
      u = (g.i - 1 + f) / n;
    }
    c.pos.getPoint(u, out); c.look.getPoint(u, outLook);
    // pause : léger travelling avant de 30 cm (l'image n'est jamais figée), rendu progressivement au segment suivant
    let hk = null, a = 0;
    if (g.still && !g.k) { hk = shots[g.s][g.i]; a = sstep(Math.min(1, (t - g.t0) / g.dur)); }
    else if (!g.still && k > 0 && segs[k - 1].still && !segs[k - 1].k) { const h = segs[k - 1]; hk = shots[h.s][h.i]; a = 1 - sstep(Math.min(1, (t - g.t0) / g.dur)); }
    if (hk && a > 0) { const dx = hk.l[0] - hk.p[0], dy = hk.l[1] - hk.p[1], L = Math.hypot(dx, dy) || 1; out.x += dx / L * 0.3 * a; out.z -= dy / L * 0.3 * a; outLook.x += dx / L * 0.3 * a; outLook.z -= dy / L * 0.3 * a; }
    return k;
  }
  // départ arrêté, vitesse nominale à l'arrivée (durée allongée ×1,35) : f(0)=0, f'(0)=0, f(1)=1, f'(1)=1,35
  function easeIn(f) { return 1.65 * f * f - 0.65 * f * f * f; }

  function start() {
    st.on = true; st.paused = false; st.t = 0; st.seg = -1; st.cap = ''; st.lastEnv = -9;
    st.hour0 = ctx.getHour(); st.yaw = undefined;
    doors = null;
    ctx.setHour(SUN0, true);
    poseAt(0, pos, look);
    ctx.camera.position.copy(pos); ctx.camera.lookAt(look);
    ctx.onStart();
  }
  function stop(keepHour) {
    if (!st.on) return;
    st.on = false;
    if (!keepHour) ctx.setHour(st.hour0, true);
    ctx.onStop();
  }
  function update(dt) {
    if (!st.on) return;
    // les 3 prochains arrêts se chargent d'avance ; si les meubles du suivant manquent encore, la caméra l'attend (6 s au plus)
    const next = segs.filter(g => g.t0 > st.t - 0.05 && g.k && (g.k.cap || g.k.cut)).slice(0, 4), ready = next.length ? ctx.ahead(next.map(g => g.k.p)) : true;
    const wait = !ready && next[0].t0 - st.t < 0.25 && st.held < 6;
    st.held = wait ? st.held + dt : ready ? 0 : st.held;
    if (!st.paused && !wait) st.t += dt;
    const t = Math.min(st.t, total);
    const k = poseAt(t, pos, look);
    // actions et légendes au passage des points
    if (k !== st.seg) {
      // segments terminés : action du point atteint
      for (let j = Math.max(0, st.seg); j < k; j++) { const g = segs[j]; if (st.seg >= 0 && g.k && !g.still && g.k.act) act(g.k.act); }
      // segments commencés : légende dès qu'on se dirige vers le point qui la porte, fondu sur une coupe
      for (let j = st.seg + 1; j <= k; j++) {
        const g = segs[j]; if (!g.k) continue;
        if (g.k.cap) { st.cap = g.k.cap; ctx.caption(st.cap, g.k.capN, CAPS.length); }
        if (g.k.cut && g.still) st.fade = 1;
      }
      st.seg = k;
    }
    // caméra : orientation lissée vers le point regardé
    const cam = ctx.camera;
    const cut = segs[k].still && segs[k].k?.cut && t - segs[k].t0 < 0.05;
    const dx = look.x - pos.x, dy = look.y - pos.y, dz = look.z - pos.z;
    const ty = Math.atan2(-dx, -dz), tp = Math.atan2(dy, Math.hypot(dx, dz));
    if (cut || st.t < 0.05 || st.yaw === undefined) { st.yaw = ty; st.pitch = tp; }
    else {
      const kk = 1 - Math.exp(-dt / 0.4);
      st.yaw += Math.atan2(Math.sin(ty - st.yaw), Math.cos(ty - st.yaw)) * kk;
      st.pitch += (tp - st.pitch) * kk;
    }
    cam.rotation.set(st.pitch, st.yaw, 0, 'YXZ');
    cam.position.copy(pos);
    // coucher de soleil sur le dernier plan
    if (t >= sunT0) {
      const h = SUN0 + (SUN1 - SUN0) * sstep(Math.min(1, (t - sunT0) / Math.max(1, total - sunT0)));
      ctx.setHour(h, false);
      if (st.t - st.lastEnv > 0.8) { st.lastEnv = st.t; ctx.regenEnv(); }
    }
    openNear(pos);
    // fondu au noir lors d'une coupe
    st.fade = Math.max(0, st.fade - dt * 1.4);
    ctx.fade(st.fade);
    ctx.progress(t / total);
    if (st.t >= total + 0.2 && !st.paused) { st.paused = true; ctx.onEnd(); }
  }
  function setPaused(p) { if (!st.on) return; st.paused = p; ctx.onPause(p); }
  // passer : coupe en fondu vers le trajet de la pièce suivante (point qui porte une légende)
  function skip() {
    if (!st.on) return;
    const t = Math.min(st.t, total), j = segs.findIndex(g => g.t0 > t + 0.05 && g.k && g.k.cap);
    if (j < 0) { st.t = total; return; }
    st.t = segs[j].t0; st.fade = 1; st.yaw = undefined;
    if (st.paused) setPaused(false);
  }
  return { start, stop, update, setPaused, skip, state: st, total, KEYS, segs, poseAt, nStops: KEYS.filter(k => k.cap).length };
}

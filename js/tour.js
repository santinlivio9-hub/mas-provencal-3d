// Visite guidée : parcours caméra défini par des points clés (repère plan : x est, y nord, z hauteur des yeux absolue)
import * as THREE from 'three';

// p : position de la caméra · l : point regardé · v : vitesse d'arrivée (m/s) · hold : pause (s) à l'arrivée
// cap : légende affichée à partir de ce point · act : action à l'arrivée · cut : coupe franche (fondu) vers ce point
const sz = y => 3.1 * (11.4 - y) / 3.9;          // hauteur des marches de l'escalier principal
const cz = y => -2.8 * (y - 8.2) / 3.2;          // hauteur des marches de l'escalier de cave
const E = 1.62;                                   // hauteur des yeux
export const KEYS = [
  // survol du jardin et de la piscine, puis approche par l'allée
  { p: [-32, -46, 26], l: [12, -8, 0], cap: 'Le mas et son jardin' },
  { p: [4, -42, 17], l: [19, -13, 0], v: 6 },
  { p: [30, -36, 15], l: [16, -6, 2], v: 6 },
  { p: [44, -6, 20], l: [10, 6, 3], v: 6 },
  { p: [34, 34, 22], l: [2, 22, 0], v: 6 },
  { p: [4, 58, 14], l: [-5, 32, 1], v: 6, cap: "L'allée d'oliviers" },
  { p: [-5, 49, 5.5], l: [-5, 30, 1.6], v: 4 },
  { p: [-5, 44, 3.2], l: [-5, 30, 1.6], v: 2.5 },
  { p: [-5, 40, 1.7], l: [-5, 28, 1.6], v: 2 },
  { p: [-5, 27, 1.7], l: [-4, 15, 1.6], v: 1.6 },
  { p: [-3.5, 17.5, 1.7], l: [8, 13, 1.6], v: 1.5 },
  { p: [4, 14.8, 1.7], l: [9, 12, 1.6], v: 1.4, cap: 'La cour et la porte d’entrée' },
  { p: [8.6, 13.4, 1.65], l: [9, 10, 1.5], v: 1.2 },
  { p: [9, 12.5, 1.65], l: [9, 9, 1.5], v: 1 },
  // rez-de-chaussée
  { p: [9, 11.2, 1.65], l: [8.9, 7, 1.4], v: 1, cap: 'Entrée' },
  { p: [8.9, 8.4, 1.65], l: [9.5, 4, 1.4], v: 1 },
  { p: [8.9, 6.6, E], l: [12, 4, 1.5], v: 1, cap: 'Salon cathédrale' },
  { p: [10.4, 5.3, E], l: [13, 3.5, 2], v: 1 },
  { p: [12.2, 4.6, E], l: [12.5, 3.6, 6.2], v: 0.9, hold: 2.5 },
  { p: [11.0, 3.6, E], l: [6, 3.5, 1.2], v: 0.9 },
  { p: [9.4, 3.5, E], l: [4, 3.5, 1.2], v: 1 },
  { p: [6.8, 3.5, E], l: [1, 3.5, 1.1], v: 1, cap: 'Cuisine', hold: 1.5 },
  { p: [6.4, 2.4, E], l: [3, 1.5, 1], v: 0.9 },
  { p: [6.3, 0.8, E], l: [4, -1, 1.4], v: 0.9 },
  { p: [4.4, 0.4, E], l: [4.2, -3, 1.5], v: 0.9 },
  { p: [4.3, -1.2, E], l: [10, -3, 1.8], v: 1, cap: 'Terrasse sous la pergola' },
  { p: [7.8, -1.8, E], l: [12, -3.3, 2.6], v: 1.1, hold: 1.2 },
  { p: [8.3, -4.6, E], l: [12, -6, 1.6], v: 1.1 },
  { p: [11.5, -5.0, E], l: [14, -9, 1], v: 1.1 },
  { p: [11.6, -7.4, E], l: [20, -13, 0], v: 1.2 },
  { p: [14.0, -8.9, 1.55], l: [22, -13.5, -0.2], v: 1.2, cap: 'Bord de piscine' },
  { p: [18.0, -9.3, 1.55], l: [24, -14, 0], v: 1, hold: 1.5 },
  { p: [20.2, -6.8, E], l: [21, 0, 1.6], v: 1.2 },
  { p: [21, -2.2, 1.65], l: [21, 2, 1.5], v: 1.2 },
  { p: [21, 0.8, 1.65], l: [23, 3.5, 0.8], v: 1, cap: 'Suite parentale' },
  { p: [19.8, 3.2, E], l: [23.5, 3.5, 0.7], v: 0.9, hold: 1 },
  { p: [19.5, 5.6, E], l: [19.5, 9, 1.4], v: 0.9 },
  { p: [19.5, 7.9, E], l: [19.5, 11.6, 1.4], v: 0.8, cap: 'Dressing', hold: 1 },
  { p: [19.7, 9.5, E], l: [23, 9.5, 1.3], v: 0.8 },
  { p: [22.2, 9.5, E], l: [23.6, 10.6, 1.1], v: 0.8, cap: "Salle d'eau", hold: 1.2 },
  { p: [19.7, 9.4, E], l: [19.5, 6, 1.5], v: 1 },
  { p: [19.5, 7.8, E], l: [19.5, 5, 1.5], v: 1 },
  { p: [19.3, 6.2, E], l: [17, 6.5, 1.5], v: 1 },
  { p: [17.5, 6.3, E], l: [17.5, 9, 1.5], v: 1 },
  { p: [17.5, 7.6, E], l: [12, 7.6, 1.5], v: 0.9 },
  { p: [12.2, 7.6, E], l: [9, 7.8, 1.5], v: 1.1 },
  { p: [10.4, 7.75, E], l: [9.3, 10, 1.5], v: 1 },
  { p: [9.3, 8.6, E], l: [9.3, 12, 1.5], v: 1 },
  { p: [9.3, 11.5, E], l: [10.4, 12, 1.5], v: 1 },
  { p: [10.0, 11.95, E], l: [10.4, 9, 2.5], v: 0.8 },
  // étage
  { p: [10.4, 11.5, 1.65], l: [10.4, 7.5, 3.6], v: 0.7, cap: "Escalier vers l'étage" },
  { p: [10.4, 9.5, sz(9.5) + E], l: [10.4, 6.5, 4.6], v: 0.7 },
  { p: [10.4, 7.4, 3.1 + E], l: [13, 7.6, 4.5], v: 0.7 },
  { p: [12.6, 7.3, 3.1 + E], l: [14, 6, 3.5], v: 0.9, cap: 'Mezzanine' },
  { p: [14.2, 8.6, 3.1 + E], l: [12.5, 3.2, 1.2], v: 0.8, hold: 2 },
  { p: [11.6, 7.3, 3.1 + E], l: [8, 7.5, 4.5], v: 1 },
  { p: [9.0, 7.3, 3.1 + E], l: [6, 7.4, 4.5], v: 1 },
  { p: [7.3, 7.4, 3.1 + E], l: [6, 5, 4.4], v: 0.9 },
  { p: [6.0, 7.2, 3.1 + E], l: [6, 3, 4.2], v: 0.8 },
  { p: [6.0, 5.2, 3.1 + E], l: [5, 1, 3.8], v: 0.8, cap: "Chambre d'enfant", hold: 1.5 },
  { p: [6.0, 7.1, 3.1 + E], l: [8, 7.4, 4.6], v: 1 },
  { p: [8.6, 7.45, 3.1 + E], l: [10.4, 7.3, 4.6], v: 1 },
  { p: [10.4, 7.3, 3.1 + E], l: [10.4, 11, 2.4], v: 0.8 },
  { p: [10.4, 9.5, sz(9.5) + E], l: [10.4, 12, 1.2], v: 0.7, cap: 'Redescente' },
  { p: [10.4, 11.6, E], l: [9.3, 12, 1.5], v: 0.7 },
  { p: [9.3, 11.4, E], l: [9.3, 8, 1.4], v: 0.9 },
  { p: [9.3, 8.4, E], l: [10.4, 8, 1.2], v: 1 },
  // sous-sol
  { p: [10.4, 7.7, E], l: [10.4, 11, -1.5], v: 0.8, cap: 'Escalier de cave' },
  { p: [10.4, 9.8, cz(9.8) + E], l: [10.4, 12, -1.6], v: 0.6 },
  { p: [10.4, 11.5, -2.8 + E], l: [12, 11.4, -1.3], v: 0.6 },
  { p: [11.9, 11.35, -2.8 + E], l: [14, 10.6, -1.5], v: 0.7, cap: 'Cave voûtée' },
  { p: [12.0, 10.55, -2.8 + E], l: [14, 10.6, -1.6], v: 0.6, hold: 2.8, act: 'secret' },
  { p: [13.3, 10.5, -2.8 + E], l: [16, 10, -1.4], v: 0.7 },
  { p: [14.7, 10.5, -2.8 + E], l: [17, 9, -1.6], v: 0.7, cap: 'Bunker · salle de garde' },
  { p: [16.2, 9.6, -2.8 + E], l: [18.5, 7, -1.5], v: 0.8, hold: 1 },
  { p: [18.5, 8.0, -2.8 + E], l: [18.5, 5, -1.4], v: 0.8 },
  { p: [18.5, 6.5, -2.8 + E], l: [22.5, 6.5, -1.3], v: 0.7 },
  { p: [22.2, 6.5, -2.8 + E], l: [22.5, 4, -1.3], v: 0.8 },
  { p: [22.5, 5.6, -2.8 + E], l: [10, 4, -1.4], v: 0.7 },
  { p: [22.0, 4.4, -2.8 + E], l: [8, 4, -1.3], v: 0.6, cap: 'Pas de tir', hold: 3.5, act: 'target' },
  // fin dehors, l'heure glisse de 17 h 30 à 20 h 30
  { cut: true, p: [-1, -24, 2.0], l: [12, 4, 3], cap: 'Coucher de soleil', sunset: true },
  { p: [8, -28, 4.5], l: [12, 3, 3], v: 0.9 },
  { p: [22, -30, 8], l: [12, 2, 3], v: 0.9, hold: 2.5 },
];
const SUN0 = 17.5, SUN1 = 20.5;
// réglage global du rythme (visite d'environ 2 min 30) : vitesses ci-dessus ×2 au sol, ×2,5 en survol, pauses ×0,7
const PACE = { ground: 2.0, air: 2.5, sunset: 1.35, hold: 0.7 };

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
        const dur = Math.max(0.4, d / ((k.v || 1) * pace)) * f;
        segs.push({ s, i, t0: T, dur, easeIn, easeOut, k }); T += dur;
      }
      if (k.hold) { const hd = k.hold * PACE.hold; segs.push({ s, i, t0: T, dur: hd, still: true, k: null }); T += hd; }
    });
  });
  const total = T;
  const sunsetSeg = segs.find(g => g.k?.sunset);
  const sunT0 = sunsetSeg ? sunsetSeg.t0 : total;

  const st = { on: false, paused: false, t: 0, seg: -1, cap: '', fade: 0, hour0: 17.5, lastEnv: 0 };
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
    return k;
  }
  // départ arrêté, vitesse nominale à l'arrivée (durée allongée ×1,35) : f(0)=0, f'(0)=0, f(1)=1, f'(1)=1,35
  function easeIn(f) { return 1.65 * f * f - 0.65 * f * f * f; }

  function start() {
    st.on = true; st.paused = false; st.t = 0; st.seg = -1; st.cap = ''; st.lastEnv = -9;
    st.hour0 = ctx.getHour();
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
    if (!st.paused) st.t += dt;
    const t = Math.min(st.t, total);
    const k = poseAt(t, pos, look);
    // actions et légendes au passage des points
    if (k !== st.seg) {
      // segments terminés : action du point atteint
      for (let j = Math.max(0, st.seg); j < k; j++) { const g = segs[j]; if (st.seg >= 0 && g.k && !g.still && g.k.act) act(g.k.act); }
      // segments commencés : légende dès qu'on se dirige vers le point qui la porte, fondu sur une coupe
      for (let j = st.seg + 1; j <= k; j++) {
        const g = segs[j]; if (!g.k) continue;
        if (g.k.cap) { st.cap = g.k.cap; ctx.caption(st.cap); }
        if (g.k.cut && g.still) st.fade = 1;
      }
      st.seg = k;
    }
    // caméra : orientation lissée vers le point regardé
    const cam = ctx.camera;
    const cut = segs[k].still && segs[k].k?.cut && t - segs[k].t0 < 0.05;
    m4.lookAt(pos, look, up); q.setFromRotationMatrix(m4);
    if (cut || st.t < 0.05) cam.quaternion.copy(q); else cam.quaternion.slerp(q, 1 - Math.exp(-dt / 0.28));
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
  return { start, stop, update, setPaused, state: st, total, KEYS };
}

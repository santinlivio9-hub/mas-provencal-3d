// Bunker et pas de tir (passe 5) : mur vitré, poste de vidéosurveillance, couchettes, réserves, kitchenette, postes de tir.
// Décor uniquement. Repère local de chaque meuble : avant = +Z, sol = y 0.
import * as THREE from 'three';
import { MAT, rng } from './tex.js';
import { model, modelInst } from './models.js';
import { B, Bf, C, R, S, lathe, mesh, puffy, D2R } from './geo.js';
import { ROOM, LVZ, INTER, ANIM } from './house.js';
import { item, rug, officeChair, FX } from './furn.js';
import { framed } from './decor.js';

const std = o => new THREE.MeshStandardMaterial(o);
let M = null;
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

// ---------- caméras : position, point visé, champ ----------
export const CAMS = [
  { n: 'CAM 01  PORTAIL', p: [-3.2, 27, 3.4], t: [-5, 41, 1.2], fov: 38, plan: [-5, 34] },
  { n: 'CAM 02  ENTRÉE', p: [13.8, 19.5, 3.2], t: [9, 12, 1.3], fov: 46, plan: [12, 15] },
  { n: 'CAM 03  PISCINE', p: [11.6, -8.2, 4.2], t: [20.5, -14.6, 0], fov: 58, plan: [18, -8] },
  { n: 'CAM 04  GARAGE', p: [1.2, 21.5, 3.4], t: [-5, 12, 1.2], fov: 46, plan: [-5, 15] },
  { n: 'CAM 05  TERRASSE', p: [19.6, -6.8, 3.3], t: [11.5, -1.6, 1.2], fov: 52, plan: [14, -3] },
];

// planche d'interface : 5 habillages d'image transparents + plan + journal (une seule texture)
const UW = 512, UH = 288;
function uiAtlas() {
  const [c, x] = canvas(UW * 2, UH * 4), now = new Date();
  const p2 = v => String(v).padStart(2, '0'), date = `${p2(now.getDate())}/${p2(now.getMonth() + 1)}/${now.getFullYear()}`, hour = `${p2(now.getHours())}:${p2(now.getMinutes())}`;
  const cell = i => { x.setTransform(1, 0, 0, 1, (i % 2) * UW, Math.floor(i / 2) * UH); };
  const F = (s, w = 500) => { x.font = `${w} ${s}px ui-monospace, Menlo, Consolas, monospace`; };
  CAMS.forEach((k, i) => {
    cell(i);
    const g = x.createLinearGradient(0, 0, 0, 52); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, UW, 52);
    const h = x.createLinearGradient(0, UH - 48, 0, UH); h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(0,0,0,.62)'); x.fillStyle = h; x.fillRect(0, UH - 48, UW, 48);
    x.fillStyle = '#fff'; F(21, 600); x.textAlign = 'left'; x.fillText(k.n, 16, 30);
    x.fillStyle = '#ff3b30'; x.beginPath(); x.arc(UW - 78, 23, 7, 0, 7); x.fill(); x.fillStyle = '#fff'; x.fillText('REC', UW - 64, 30);
    F(18); x.fillText(`${date}  ${hour}`, 16, UH - 14); x.textAlign = 'right'; x.fillText('25 i/s', UW - 16, UH - 14);
    x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 2;
    for (const [a, b, s, t] of [[10, 44, 1, 1], [UW - 10, 44, -1, 1], [10, UH - 44, 1, -1], [UW - 10, UH - 44, -1, -1]]) { x.beginPath(); x.moveTo(a + s * 16, b); x.lineTo(a, b); x.lineTo(a, b + t * 16); x.stroke(); }
  });
  // plan de la propriété avec les caméras et leur champ
  cell(5); x.fillStyle = '#101820'; x.fillRect(0, 0, UW, UH);
  const X = v => 150 + v * 5.6, Y = v => 200 - v * 4.4;
  x.strokeStyle = 'rgba(120,160,190,.14)'; x.lineWidth = 1; for (let a = 0; a < UW; a += 24) { x.beginPath(); x.moveTo(a, 0); x.lineTo(a, UH); x.stroke(); } for (let a = 0; a < UH; a += 24) { x.beginPath(); x.moveTo(0, a); x.lineTo(UW, a); x.stroke(); }
  x.fillStyle = '#24505c'; x.fillRect(X(13), Y(-10), 14 * 5.6, 7 * 4.4);
  x.strokeStyle = '#4b6478'; x.lineWidth = 7; x.beginPath(); x.moveTo(X(-5), Y(41)); x.bezierCurveTo(X(-7), Y(32), X(-3), Y(24), X(-5), Y(15)); x.stroke();
  x.fillStyle = 'rgba(214,226,235,.14)'; x.strokeStyle = '#d6e2eb'; x.lineWidth = 2;
  for (const r of Object.values(ROOM)) if (r.lv === 0) { const [a, b, d, e] = r.r; x.fillRect(X(a), Y(e), (d - a) * 5.6, (e - b) * 4.4); x.strokeRect(X(a), Y(e), (d - a) * 5.6, (e - b) * 4.4); }
  CAMS.forEach((k, i) => {
    const a = Math.atan2(Y(k.t[1]) - Y(k.p[1]), X(k.t[0]) - X(k.p[0])), px = X(k.p[0]), py = Y(k.p[1]);
    x.fillStyle = 'rgba(120,220,150,.28)'; x.beginPath(); x.moveTo(px, py); x.arc(px, py, 44, a - 0.4, a + 0.4); x.fill();
    x.fillStyle = '#7ee29a'; x.beginPath(); x.arc(px, py, 6, 0, 7); x.fill(); x.fillStyle = '#e8f6ec'; F(15, 700); x.textAlign = 'left'; x.fillText(String(i + 1), px + 8, py - 7);
  });
  x.fillStyle = '#e8f1f7'; F(18, 600); x.fillText('PLAN DU SITE', 340, 40); F(14); x.fillStyle = '#9db4c4';
  ['5 caméras en ligne', 'Portail : fermé', 'Garage : fermé', 'Alarme : armée'].forEach((t, i) => { x.fillStyle = '#7ee29a'; x.beginPath(); x.arc(346, 64 + i * 26, 4, 0, 7); x.fill(); x.fillStyle = '#b8cad6'; x.fillText(t, 358, 69 + i * 26); });
  // journal
  cell(6); x.fillStyle = '#11161c'; x.fillRect(0, 0, UW, UH); x.fillStyle = '#1b2530'; x.fillRect(0, 0, UW, 40); x.fillStyle = '#e8f1f7'; F(18, 600); x.fillText('JOURNAL', 16, 27);
  const ev = ['Portail : véhicule détecté', 'Entrée : sonnette', 'Piscine : volet ouvert', 'Garage : porte fermée', 'Terrasse : éclairage', 'Sauvegarde terminée', 'Cave : 14 °C, 68 %'];
  ev.forEach((t, i) => { const m = ((now.getHours() * 60 + now.getMinutes() - 7 - i * 23) + 1440) % 1440; F(16); x.fillStyle = '#7f97a8'; x.fillText(`${p2(m / 60 | 0)}:${p2(m % 60)}`, 16, 72 + i * 30); x.fillStyle = i === 0 ? '#ffc56b' : '#c9d7e0'; x.fillText(t, 92, 72 + i * 30); });
  x.setTransform(1, 0, 0, 1, 0, 0);
  return tex(c);
}
function uiPlane(w, h, i) {
  const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv, c = i % 2, r = Math.floor(i / 2);
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (c + uv.getX(k)) / 2, 1 - (r + 1 - uv.getY(k)) / 4);
  return g;
}

function mats() {
  if (M) return M;
  M = {
    noyer: MAT.oakFurn.clone(), laque: std({ color: 0x2b2d2f, roughness: 0.55, metalness: 0.1 }), chaud: std({ color: 0xfff1dc, emissive: 0xffd3a0, emissiveIntensity: 1.8 }),
    feutre: std({ color: 0x3d4238, roughness: 1 }), vert: std({ color: 0x113311, emissive: 0x46e07a, emissiveIntensity: 1.6 }), ambre: std({ color: 0x332200, emissive: 0xffa030, emissiveIntensity: 1.6 }),
    ui: new THREE.MeshBasicMaterial({ map: uiAtlas(), transparent: true, toneMapped: false }), vitrine: MAT.glass.clone(), couette: MAT.linenB.clone(), inox: std({ color: 0xb9bcbd, roughness: 0.35, metalness: 0.9 }),
  };
  M.noyer.color.set(0x8c735c); M.ui.name = 'interface'; M.vitrine.opacity = 0.07; M.vitrine.depthWrite = false; M.couette.color.set(0x8d957c);
  // mousse acoustique : pyramides dessinées + relief
  const [c, x] = canvas(256, 256), n = 6, q = 256 / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = i * q, b = j * q, m = [a + q / 2, b + q / 2]; [['#5a5c5e', [a, b], [a + q, b]], ['#3a3c3e', [a + q, b], [a + q, b + q]], ['#26282a', [a + q, b + q], [a, b + q]], ['#46484a', [a, b + q], [a, b]]].forEach(([col, u, v]) => { x.fillStyle = col; x.beginPath(); x.moveTo(...u); x.lineTo(...v); x.lineTo(...m); x.fill(); }); }
  M.mousse = std({ map: tex(c), roughness: 1 });
  // cible ronde : anneaux nets, numéros
  const [d, y] = canvas(512, 512); const disc = (r, col) => { y.fillStyle = col; y.beginPath(); y.arc(256, 256, r, 0, 7); y.fill(); };
  disc(256, '#f6f1e4'); for (let i = 1; i <= 10; i++) { const r = 250 - (i - 1) * 25; disc(r, i < 6 ? '#f6f1e4' : i < 10 ? '#17181a' : '#c5291c'); y.strokeStyle = i < 6 ? '#222' : '#f6f1e4'; y.lineWidth = 3; y.beginPath(); y.arc(256, 256, r - 1, 0, 7); y.stroke(); if (i < 10) { y.fillStyle = i < 6 ? '#222' : '#f6f1e4'; y.font = '600 17px sans-serif'; y.textAlign = 'center'; y.textBaseline = 'middle'; for (const s of [-1, 1]) { y.fillText(i, 256 + s * (r - 12), 256); y.fillText(i, 256, 256 + s * (r - 12)); } } }
  M.cible = std({ map: tex(d), roughness: 0.9, side: THREE.DoubleSide });
  return M;
}

// ---------- mur d'armes vitré ----------
// fusil de chasse à canons juxtaposés, canons vers +X comme les modèles
function sideBySide(g, y, z) {
  const r = new THREE.Group(); r.position.set(0, y, z); g.add(r);
  for (const s of [-1, 1]) { const c = C(r, 0.0105, 0.0115, 0.7, MAT.gunMetal, 0.23, 0.03, s * 0.0115, 12); c.rotation.z = -Math.PI / 2; }
  R(r, 0.15, 0.052, 0.042, 0.012, MAT.gunMetal, -0.17, 0.018, 0); R(r, 0.24, 0.028, 0.044, 0.012, MAT.gunWood, 0.03, 0.008, 0);
  const sh = new THREE.Shape(); sh.moveTo(-0.24, 0.036); sh.lineTo(-0.34, 0.012); sh.lineTo(-0.62, 0.008); sh.quadraticCurveTo(-0.632, -0.06, -0.622, -0.118); sh.lineTo(-0.36, -0.045); sh.quadraticCurveTo(-0.3, -0.022, -0.24, -0.008); sh.closePath();
  const st = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.022, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.009, bevelSegments: 3, curveSegments: 10 }), MAT.gunWood); st.position.z = -0.011; r.add(st);
  const gd = mesh(new THREE.TorusGeometry(0.026, 0.0028, 6, 16, Math.PI), MAT.gunMetal); gd.position.set(-0.17, -0.007, 0); gd.rotation.z = Math.PI; r.add(gd);
  for (const s of [0, 0.02]) C(r, 0.002, 0.002, 0.02, MAT.gunMetal, -0.175 + s, -0.017, 0, 6);
}
function cradle(g, x, y) { B(g, 0.024, 0.06, 0.012, MAT.matBlack, x, y, 0.006); B(g, 0.02, 0.014, 0.09, M.feutre, x, y - 0.022, 0.055); B(g, 0.02, 0.05, 0.012, M.feutre, x, y - 0.002, 0.1); }
function weaponWall(g) {
  mats(); const W = 3.0, m = M;
  // meuble bas : tiroirs, niche ouverte pour les boîtes
  Bf(g, W, 0.07, 0.38, m.laque, 0, 0, 0.17); Bf(g, W + 0.02, 0.04, 0.46, m.noyer, 0, 0.88, 0.19);
  for (const s of [-1, 1]) {
    Bf(g, 1.0, 0.81, 0.4, m.noyer, s * 1.0, 0.07, 0.17);
    for (let i = 0; i < 3; i++) { const h = [0.33, 0.25, 0.17][i], y = [0.085, 0.425, 0.685][i]; Bf(g, 0.97, h, 0.02, m.noyer, s * 1.0, y, 0.379); Bf(g, 0.3, 0.012, 0.018, MAT.brass, s * 1.0, y + h - 0.05, 0.396); }
  }
  Bf(g, 1.0, 0.81, 0.02, m.noyer, 0, 0.07, -0.02); Bf(g, 1.0, 0.02, 0.38, m.noyer, 0, 0.07, 0.17); Bf(g, 1.0, 0.02, 0.36, m.noyer, 0, 0.46, 0.17); B(g, 0.94, 0.012, 0.012, m.chaud, 0, 0.872, 0.3);
  for (const y of [0.09, 0.48]) for (let i = 0; i < 5; i++) modelInst(g, 'ammo_box', { x: -0.36 + i * 0.18, y, z: 0.17 });
  // panneau noyer, joints fins, bandeaux lumineux
  Bf(g, W, 1.5, 0.025, m.noyer, 0, 0.92, -0.022); for (let i = 1; i < 4; i++) B(g, W, 0.006, 0.004, m.laque, 0, [0, 1.265, 1.6, 1.935][i], -0.0085);
  for (const y of [1.265, 1.6, 1.935, 2.33]) { B(g, W - 0.12, 0.018, 0.028, m.laque, 0, y + 0.013, 0.006); B(g, W - 0.14, 0.008, 0.02, m.chaud, 0, y, 0.006); }
  // trois rangées de deux, une ligne d'armes de poing ; toutes vers la droite
  for (const s of [-1, 1]) {
    const x = s * 0.72;
    modelInst(g, 'bolt_action_rifle_7_62', { x: x + 0.02, y: 2.13, z: 0.06 }); for (const d of [-0.12, 0.27]) cradle(g, x + d, 2.105);
    modelInst(g, 'bolt_action_rifle_7_62_b', { x, y: 1.7, z: 0.06 }); for (const d of [-0.12, 0.27]) cradle(g, x + d, 1.775);
    const q = new THREE.Group(); q.position.x = x; g.add(q); sideBySide(q, 1.45, 0.06); for (const d of [-0.05, 0.27]) cradle(g, x + d, 1.455);
  }
  for (let i = 0; i < 4; i++) { const x = -1.08 + i * 0.72; modelInst(g, 'service_pistol', { x, y: 1.05, z: 0.06, s: 1.0 }); B(g, 0.012, 0.012, 0.08, m.feutre, x + 0.035, 1.128, 0.035); B(g, 0.05, 0.1, 0.012, m.laque, x + 0.035, 1.115, -0.002); B(g, 0.1, 0.025, 0.008, MAT.brass, x, 0.985, -0.004); }
  // portes vitrées coulissantes verrouillées
  for (const s of [-1, 1]) { Bf(g, 0.03, 1.5, 0.27, m.noyer, s * (W / 2 - 0.015), 0.92, 0.12); const v = mesh(new THREE.PlaneGeometry(W / 2 + 0.02, 1.42), m.vitrine, false); v.position.set(s * (W / 4 - 0.01), 1.66, 0.215 + (s > 0 ? 0.014 : 0)); g.add(v); Bf(g, 0.018, 1.42, 0.012, m.laque, s * 0.01, 0.95, 0.215 + (s > 0 ? 0.014 : 0)); }
  Bf(g, W, 0.03, 0.27, m.noyer, 0, 2.39, 0.12); for (const y of [0.935, 2.375]) B(g, W - 0.06, 0.025, 0.045, m.laque, 0, y, 0.22);
  const k = C(g, 0.02, 0.02, 0.03, MAT.brass, 0.03, 1.5, 0.245, 16); k.rotation.x = Math.PI / 2; B(g, 0.05, 0.09, 0.012, MAT.brass, 0.03, 1.5, 0.234);
}

// ---------- vidéosurveillance ----------
function monitor(g, w, x, y, z, ry, cam, ui) {
  const h = w * 9 / 16, q = new THREE.Group(); q.position.set(x, y, z); q.rotation.y = ry; g.add(q);
  R(q, w + 0.024, h + 0.024, 0.028, 0.006, MAT.matBlack, 0, 0, -0.016);
  if (cam !== null) { const s = mesh(new THREE.PlaneGeometry(w, h), MAT.screenOff, false); s.position.z = 0.001; s.userData.keep = true; s.userData.cam = cam; q.add(s); FX.screens.push(s); }
  const o = mesh(uiPlane(w, h, ui), M.ui, false); o.receiveShadow = false; o.position.z = 0.0035; q.add(o);
  B(q, 0.09, 0.09, 0.05, MAT.matBlack, 0, 0, -0.05);
}
function videoDesk(g) {
  mats();
  R(g, 3.0, 0.045, 0.78, 0.018, M.noyer, 0, 0.742, 0); Bf(g, 2.9, 0.5, 0.02, M.laque, 0, 0.2, -0.32);
  for (const s of [-1, 1]) { Bf(g, 0.44, 0.66, 0.6, M.laque, s * 1.2, 0.06, -0.03); Bf(g, 0.38, 0.06, 0.5, MAT.matBlack, s * 1.2, 0, -0.04); for (let i = 0; i < 3; i++) { Bf(g, 0.42, 0.2, 0.018, M.noyer, s * 1.2, 0.075 + i * 0.215, 0.276); Bf(g, 0.14, 0.01, 0.014, MAT.brass, s * 1.2, 0.235 + i * 0.215, 0.29); } }
  // mât et bras
  Bf(g, 2.9, 1.476, 0.03, M.noyer, 0, 0.764, -0.355); B(g, 2.7, 0.012, 0.02, M.chaud, 0, 0.86, -0.33); B(g, 2.7, 0.012, 0.02, M.chaud, 0, 2.215, -0.33);
  for (const [x, y] of [[0, 1.3], [-0.98, 1.17], [0.98, 1.17], [-0.98, 1.56], [0.98, 1.56], [-0.335, 1.92], [0.335, 1.92]]) B(g, 0.05, 0.05, 0.15, MAT.steel, x, y, -0.27);
  monitor(g, 1.16, 0, 1.3, -0.15, 0, 0, 0);
  for (const s of [-1, 1]) { monitor(g, 0.62, s * 0.98, 1.17, -0.13, -s * 0.24, s < 0 ? 1 : 2, s < 0 ? 1 : 2); monitor(g, 0.62, s * 0.98, 1.56, -0.13, -s * 0.24, s < 0 ? 3 : 4, s < 0 ? 3 : 4); }
  monitor(g, 0.62, -0.335, 1.92, -0.15, 0, null, 5); monitor(g, 0.62, 0.335, 1.92, -0.15, 0, null, 6);
  // clavier, souris, manette de caméra, téléphone
  R(g, 0.44, 0.018, 0.14, 0.006, MAT.matBlack, -0.06, 0.776, 0.18); for (let i = 0; i < 4; i++) B(g, 0.41, 0.006, 0.022, M.laque, -0.06, 0.788, 0.13 + i * 0.031);
  R(g, 0.26, 0.004, 0.22, 0.002, M.feutre, 0.34, 0.767, 0.18); S(g, 0.034, MAT.matBlack, 0.34, 0.775, 0.18, 0.9, 0.55, 1.5, 14);
  R(g, 0.24, 0.05, 0.18, 0.012, M.laque, 0.72, 0.79, 0.14); C(g, 0.028, 0.034, 0.012, MAT.matBlack, 0.67, 0.821, 0.14, 18); C(g, 0.008, 0.01, 0.07, MAT.steel, 0.67, 0.855, 0.14, 10); S(g, 0.019, MAT.matBlack, 0.67, 0.898, 0.14); for (let i = 0; i < 6; i++) B(g, 0.018, 0.008, 0.018, i === 5 ? M.ambre : M.inox, 0.745 + (i % 3) * 0.03, 0.819, 0.115 + (i / 3 | 0) * 0.035);
  R(g, 0.17, 0.045, 0.2, 0.012, M.laque, -0.62, 0.787, 0.12); R(g, 0.045, 0.035, 0.21, 0.014, MAT.matBlack, -0.67, 0.826, 0.12); for (let i = 0; i < 9; i++) B(g, 0.014, 0.006, 0.014, M.inox, -0.615 + (i % 3) * 0.022, 0.812, 0.1 + (i / 3 | 0) * 0.026);
  C(g, 0.04, 0.034, 0.09, MAT.ceramic, -1.05, 0.81, 0.12, 20); R(g, 0.2, 0.02, 0.28, 0.004, MAT.linenW, 1.15, 0.775, 0.1);
}
function serverRack(g) {
  mats(); Bf(g, 0.6, 1.9, 0.6, M.laque, 0, 0, 0); Bf(g, 0.5, 1.76, 0.01, MAT.matBlack, 0, 0.07, 0.302); const r = rng(9);
  for (let i = 0; i < 17; i++) { const y = 0.13 + i * 0.1; if (i % 6 === 5) continue; B(g, 0.47, 0.085, 0.012, i % 3 ? MAT.steel : M.laque, 0, y, 0.312); for (let k = 0; k < 5; k++) if (r() < 0.75) B(g, 0.008, 0.008, 0.004, r() < 0.8 ? M.vert : M.ambre, 0.12 + k * 0.022, y + 0.015, 0.32); B(g, 0.16, 0.03, 0.004, MAT.matBlack, -0.12, y, 0.3195); }
  const v = mesh(new THREE.PlaneGeometry(0.54, 1.82), M.vitrine, false); v.position.set(0, 0.95, 0.335); g.add(v); for (const s of [-1, 1]) Bf(g, 0.02, 1.86, 0.04, M.laque, s * 0.28, 0.02, 0.318); Bf(g, 0.012, 0.16, 0.02, M.inox, 0.255, 0.9, 0.35);
}

// ---------- vie à bord ----------
function bunkBeds(g) {
  mats();
  for (const a of [-0.48, 0.48]) for (const b of [-1.02, 1.02]) Bf(g, 0.07, 1.95, 0.07, M.noyer, a, 0, b);
  [0.32, 1.3].forEach((y, i) => {
    for (const s of [-1, 1]) B(g, 0.03, 0.16, 2.0, M.noyer, s * 0.485, y, 0); for (const s of [-1, 1]) B(g, 0.94, 0.16, 0.03, M.noyer, 0, y, s * 1.02); B(g, 0.94, 0.02, 1.98, M.noyer, 0, y - 0.03, 0);
    R(g, 0.9, 0.16, 1.96, 0.05, MAT.linenW, 0, y + 0.07, 0); puffy(g, 0.99, 0.12, 1.34, 0.05, M.couette, 0, y + 0.185, 0.32, 3 + i); R(g, 0.98, 0.035, 0.26, 0.015, MAT.linenW, 0, y + 0.245, -0.3); puffy(g, 0.62, 0.15, 0.38, 0.06, MAT.linenW, 0, y + 0.2, -0.74, 7 + i);
    // liseuse : platine, bras, réflecteur
    B(g, 0.05, 0.07, 0.03, MAT.brass, -0.3, y + 0.56, -0.99); const c = C(g, 0.022, 0.034, 0.08, MAT.brass, -0.3, y + 0.55, -0.92, 16, true); c.rotation.x = 0.6; S(g, 0.018, M.chaud, -0.3, y + 0.535, -0.905, 1, 1, 1, 10); B(g, 0.94, 0.16, 0.02, M.noyer, 0, y + 0.56, -1.02);
  });
  B(g, 0.02, 0.2, 1.3, M.noyer, 0.49, 1.6, -0.35); for (const s of [0.55, 0.9]) Bf(g, 0.03, 1.55, 0.03, MAT.iron, 0.54, 0, s); for (let i = 0; i < 5; i++) B(g, 0.025, 0.025, 0.34, MAT.iron, 0.54, 0.25 + i * 0.28, 0.725);
}
function stores(g) {
  mats(); const w = 1.2, L = [0.1, 0.62, 1.14, 1.66];
  for (const s of [-1, 1]) for (const t of [-1, 1]) Bf(g, 0.035, 1.95, 0.035, MAT.steel, s * (w / 2 - 0.018), 0, t * 0.2);
  for (const y of L) Bf(g, w, 0.025, 0.44, M.noyer, 0, y, 0);
  for (let i = 0; i < 10; i++) modelInst(g, 'plastic_bottle_gallon', { x: -0.45 + (i % 5) * 0.225, y: L[0] + 0.025, z: i < 5 ? 0.09 : -0.1, ry: 0.1 * (i % 3) });
  for (const [i, z] of [[0, 0.1], [0, -0.08], [1, 0.1], [1, -0.08]]) modelInst(g, 'long_life_food', { x: -0.26 + i * 0.56, y: L[1] + 0.028, z });
  for (let i = 0; i < 3; i++) { Bf(g, 0.34, 0.26, 0.36, [MAT.cardboard, M.feutre, MAT.cardboard][i], -0.38 + i * 0.38, L[2] + 0.025, 0); B(g, 0.12, 0.05, 0.004, MAT.linenW, -0.38 + i * 0.38, L[2] + 0.18, 0.183); }
  for (let i = 0; i < 2; i++) R(g, 0.46, 0.14, 0.32, 0.05, i ? M.couette : MAT.linenW, -0.28 + i * 0.55, L[3] + 0.095, 0);
}
function kitchenette(g) {
  mats(); const w = 1.3;
  Bf(g, w, 0.08, 0.5, M.laque, 0, 0, -0.02); Bf(g, w, 0.78, 0.55, M.laque, 0, 0.08, -0.02);
  for (const s of [-1, 1]) { Bf(g, w / 2 - 0.012, 0.76, 0.018, M.noyer, s * w / 4, 0.09, 0.262); Bf(g, 0.012, 0.16, 0.016, MAT.brass, s * 0.04, 0.62, 0.278); }
  // plan de travail découpé autour de l'évier
  for (const [x, a, z, d] of [[-0.1, 1.1, 0.2, 0.2], [-0.1, 1.1, -0.24, 0.16], [-0.6, 0.1, -0.02, 0.28], [0.13, 0.64, -0.02, 0.28], [0.55, 0.2, 0, 0.64]]) Bf(g, a, 0.035, d, MAT.calcaire || M.noyer, x, 0.86, z);
  Bf(g, 0.36, 0.01, 0.28, M.inox, -0.37, 0.74, -0.02); for (const s of [-1, 1]) { Bf(g, 0.008, 0.15, 0.28, M.inox, -0.37 + s * 0.176, 0.74, -0.02); Bf(g, 0.36, 0.15, 0.008, M.inox, -0.37, 0.74, -0.02 + s * 0.136); }
  C(g, 0.012, 0.014, 0.24, MAT.brass, -0.37, 1.015, -0.22, 12); const b = C(g, 0.009, 0.009, 0.16, MAT.brass, -0.37, 1.13, -0.15, 10); b.rotation.x = Math.PI / 2; C(g, 0.009, 0.009, 0.04, MAT.brass, -0.37, 1.112, -0.075, 10);
  R(g, 0.5, 0.012, 0.32, 0.004, MAT.matBlack, 0.3, 0.901, 0.0); lathe(g, [[0, 0], [0.09, 0], [0.095, 0.02], [0.075, 0.12], [0.03, 0.145], [0, 0.147]], M.inox, 24, 0.2, 0.907, 0); S(g, 0.013, MAT.matBlack, 0.2, 1.062, 0); const h = mesh(new THREE.TorusGeometry(0.06, 0.006, 8, 18, Math.PI), MAT.matBlack); h.position.set(0.2, 1.03, 0); g.add(h);
  // crédence, étagère, tasses
  Bf(g, w, 0.5, 0.012, M.noyer, 0, 0.895, -0.304); Bf(g, w, 0.03, 0.2, M.noyer, 0, 1.45, -0.21); for (const s of [-1, 1]) B(g, 0.02, 0.1, 0.16, MAT.iron, s * 0.5, 1.4, -0.23); B(g, w - 0.1, 0.01, 0.02, M.chaud, 0, 1.445, -0.13);
  for (let i = 0; i < 4; i++) { C(g, 0.036, 0.03, 0.08, i % 2 ? MAT.ceramic : MAT.white, -0.5 + i * 0.11, 1.52, -0.2, 18); }
  for (let i = 0; i < 3; i++) { C(g, 0.045, 0.045, 0.14, MAT.ceramic, 0.12 + i * 0.13, 1.55, -0.2, 18); C(g, 0.047, 0.047, 0.018, M.noyer, 0.12 + i * 0.13, 1.629, -0.2, 18); }
  model(g, 'wall_clock', { x: 0, y: 1.98, z: -0.3 });
}
function firstAid(g) { mats(); R(g, 0.36, 0.42, 0.13, 0.015, MAT.white, 0, 1.5, 0.07); B(g, 0.15, 0.045, 0.006, MAT.red, 0, 1.52, 0.137); B(g, 0.045, 0.15, 0.006, MAT.red, 0, 1.52, 0.137); B(g, 0.05, 0.012, 0.015, M.inox, 0, 1.33, 0.14); model(g, 'korean_fire_extinguisher_01', { y: 0, z: 0.13, ry: 0 }); }

// ---------- pas de tir ----------
function muffs(g, x, y, z) { const a = mesh(new THREE.TorusGeometry(0.075, 0.009, 8, 20, Math.PI), MAT.matBlack); a.position.set(x, y + 0.05, z); a.rotation.x = -1.2; g.add(a); for (const s of [-1, 1]) { const c = C(g, 0.036, 0.036, 0.036, M.couette, x + s * 0.075, y + 0.036, z, 18); c.rotation.z = Math.PI / 2; } }
function goggles(g, x, y, z) { for (const s of [-1, 1]) R(g, 0.062, 0.036, 0.008, 0.004, MAT.glassAmber || MAT.glass, x + s * 0.034, y + 0.02, z); B(g, 0.135, 0.006, 0.008, MAT.matBlack, x, y + 0.04, z); for (const s of [-1, 1]) B(g, 0.005, 0.006, 0.12, MAT.matBlack, x + s * 0.068, y + 0.036, z - 0.06); for (const s of [-1, 1]) B(g, 0.005, 0.036, 0.008, MAT.matBlack, x + s * 0.068, y + 0.018, z - 0.115); }
function lanes(g) {
  mats();
  for (const s of [-1, 1]) {
    const x = s * 0.98;
    R(g, 1.72, 0.045, 0.5, 0.015, M.noyer, x, 1.0, 0); Bf(g, 1.66, 0.3, 0.03, M.laque, x, 0.68, 0.18); B(g, 1.6, 0.01, 0.014, M.chaud, x, 0.972, -0.2);
    for (const q of [-0.78, 0.78]) Bf(g, 0.05, 0.98, 0.4, M.noyer, x + q, 0, 0);
    muffs(g, x - 0.5, 1.022, -0.04); goggles(g, x - 0.18, 1.022, 0.0); R(g, 0.42, 0.006, 0.3, 0.002, M.feutre, x + 0.2, 1.025, 0);
    modelInst(g, 'ammo_box', { x: x + 0.62, y: 1.022, z: 0.02 });
    // commande du rail : retour / départ
    R(g, 0.1, 0.05, 0.12, 0.008, M.laque, x + 0.44, 1.047, 0.1); B(g, 0.022, 0.01, 0.022, M.vert, x + 0.42, 1.076, 0.09); B(g, 0.022, 0.01, 0.022, M.ambre, x + 0.46, 1.076, 0.09);
    rugMat(g, x);
  }
  // séparation : verre bas dans un cadre fin, sous la hauteur des yeux
  Bf(g, 0.05, 1.02, 0.62, M.noyer, 0, 0, 0.0); const v = mesh(new THREE.BoxGeometry(0.012, 0.44, 0.58), M.vitrine, false); v.position.set(0, 1.24, 0); g.add(v); B(g, 0.026, 0.02, 0.62, M.laque, 0, 1.47, 0); for (const z of [-0.3, 0.3]) B(g, 0.026, 0.46, 0.02, M.laque, 0, 1.24, z);
}
function rugMat(g, x) { const r = B(g, 1.4, 0.014, 0.8, MAT.rubber, x, 0.007, -0.78); r.castShadow = false; }

export function buildBunker() {
  mats();
  item('garde', 'ratelier', 18.87, 9.75, 270, weaponWall, { fixed: true });
  item('garde', 'poste-video', 16.1, 11.5, 0, videoDesk, { fixed: true });
  item('garde', 'baie', 18.3, 11.55, 0, serverRack, { fixed: true });
  item('garde', 'couchettes', 14.62, 8.18, 0, bunkBeds);
  item('garde', 'kitchenette', 15.95, 7.42, 180, kitchenette, { fixed: true });
  item('garde', 'reserves', 17.32, 7.34, 180, stores);
  item('garde', 'trousse-secours', 14.11, 9.75, 90, firstAid, { fixed: true });
  item('garde', 'tapis', 16.5, 9.35, 0, g => rug(g, 2.4, 1.7, MAT.knit));
  item('garde', 'chaise', 16.1, 10.72, 180, officeChair);
  // corniche lumineuse chaude, sans point lumineux supplémentaire
  item('garde', 'led', 16.5, 9.5, 0, g => { for (const x of [-2.36, 2.36]) { B(g, 0.05, 0.03, 4.7, M.laque, x, 2.475, 0); B(g, 0.025, 0.012, 4.6, M.chaud, x, 2.455, 0); } for (const z of [-2.36, 2.36]) { B(g, 4.66, 0.03, 0.05, M.laque, 0, 2.475, z); B(g, 4.6, 0.012, 0.025, M.chaud, 0, 2.455, z); } }, { fixed: true });
  FX.always.push({ p: [16.5, 9.5, -0.6], c: 0xffe2c0, i: 11, d: 10 });
  item('sas', 'casques', 20.5, 6.9, 0, g => { Bf(g, 1.3, 0.12, 0.022, M.noyer, 0, 1.56, 0); for (let i = 0; i < 4; i++) { const x = -0.48 + i * 0.32, k = C(g, 0.01, 0.01, 0.09, MAT.brass, x, 1.62, 0.05, 10); k.rotation.x = Math.PI / 2; const a = mesh(new THREE.TorusGeometry(0.075, 0.009, 8, 20, Math.PI), MAT.matBlack); a.position.set(x, 1.546, 0.06); g.add(a); for (const s of [-1, 1]) { const c = C(g, 0.036, 0.036, 0.036, M.couette, x + s * 0.075, 1.53, 0.06, 18); c.rotation.z = Math.PI / 2; } } }, { fixed: true });
  // pas de tir : postes à 21,4 m, tireur côté est, cibles vers l'ouest
  item('tir', 'postes', 21.4, 4.0, 270, lanes, { fixed: true });
  item('tir', 'pare-balles', 6.35, 4.0, 90, g => { for (let i = 0; i < 4; i++) { const p = B(g, 3.9, 0.6, 0.04, MAT.steel, 0, 0.35 + i * 0.6, 0.15); p.rotation.x = -0.6; } Bf(g, 3.9, 2.5, 0.25, MAT.black, 0, 0, -0.15); }, { fixed: true });
  item('tir', 'baffles', 14.4, 4, 0, g => {
    for (let x = -6; x <= 5; x += 2.2) { const b = B(g, 0.05, 0.3, 3.9, MAT.slats, x, 2.32, 0); b.rotation.z = 0.5; }
    for (const y of [-1.6, 0, 1.6]) { B(g, 14.6, 0.03, 0.06, M.laque, 0.4, 2.475, y); B(g, 14.4, 0.012, 0.035, MAT.led, 0.4, 2.455, y); }
  }, { fixed: true });
  for (const [side, y, rot] of [['N', 5.9, 0], ['S', 2.1, 180]]) item('tir', 'mousse-' + side, 15, y, rot, g => { for (let i = 0; i < (side === 'N' ? 8 : 9); i++) for (const h of [0.62, 1.72]) { B(g, 1.0, 1.0, 0.05, M.mousse, -7.2 + i * 1.8, h + 0.02, 0.03); } }, { fixed: true });
  FX.always.push({ p: [21.0, 4.0, -0.7], c: 0xfff0dc, i: 8, d: 10 }, { p: [12, 4.0, -0.7], c: 0xfff6ea, i: 7, d: 12 });
  // cibles motorisées (clic : 15 m <-> 7 m)
  for (const y of [3.0, 5.0]) {
    B(ROOM.tir.fg, 14.5, 0.04, 0.06, MAT.steel, 13.8, LVZ[-1] + 2.42, -y);
    const car = new THREE.Group(); car.userData.keep = true; ROOM.tir.fg.add(car);
    car.position.set(6.8, LVZ[-1], -y);
    B(car, 0.12, 0.07, 0.12, M.laque, 0, 2.365, 0);
    for (const s of [-1, 1]) B(car, 0.01, 0.76, 0.01, MAT.steel, 0, 1.96, s * 0.2);
    B(car, 0.02, 0.03, 0.5, MAT.steel, 0, 1.59, 0);
    const t = mesh(new THREE.CircleGeometry(0.36, 48), M.cible, false); t.position.set(0.02, 1.3, 0); t.rotation.y = Math.PI / 2; car.add(t);
    const st = { o: car, prop: 'x', target: 6.8, cur: 6.8, open: false, speed: 1.6 };
    ANIM.push(st);
    const toggle = () => { st.open = !st.open; st.target = st.open ? 14.3 : 6.8; };
    car.traverse(m => { if (m.isMesh) { m.userData.interact = toggle; m.userData.label = 'Cible (15 m / 7 m)'; INTER.push(m); } });
  }
}

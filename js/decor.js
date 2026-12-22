// Décoration intérieure (passe 5) : cadres et affiches originaux, coins lecture, rangements garnis, linge, chambres d'enfants.
// Les objets muraux sont posés par onWall() : dos contre le parement, avant tourné vers la pièce.
import * as THREE from 'three';
import { MAT, T, rng } from './tex.js';
import { model, modelInst } from './models.js';
import { B, Bf, C, R, S, lathe, mesh, put, clothGeo, D2R } from './geo.js';
import { ROOM } from './house.js';
import { item, tableLamp, floorLamp, vase, books, rug, roundRug, cushion, chain, hungTowel, sprig, FX } from './furn.js';

// ---------- œuvres originales : planche de 16 dessins, un seul matériau pour tous les cadres ----------
const CELL = 384;
const ART = [];           // [largeur, hauteur] logiques de chaque dessin
function artAtlas() {
  const c = document.createElement('canvas'); c.width = c.height = CELL * 4; const x = c.getContext('2d'), P = [300, 400], L = [540, 400], Q = [400, 400];
  const r = rng(41);
  const paper = (w, h, col) => { x.fillStyle = col; x.fillRect(0, 0, w, h); };
  const leaf = (px, py, a, l, w, col) => { x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = col; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(w, -l * 0.5, 0, -l); x.quadraticCurveTo(-w, -l * 0.5, 0, 0); x.fill(); x.strokeStyle = 'rgba(255,255,240,.35)'; x.lineWidth = 1; x.beginPath(); x.moveTo(0, -2); x.lineTo(0, -l * 0.9); x.stroke(); x.restore(); };
  const stem = (pts, w, col) => { x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(...pts[0]); x.bezierCurveTo(...pts[1], ...pts[2], ...pts[3]); x.stroke(); };
  const disc = (px, py, rad, col) => { x.fillStyle = col; x.beginPath(); x.arc(px, py, rad, 0, 7); x.fill(); };
  const hills = (w, h, cols, base, amp, sd) => cols.forEach((col, i) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, h); for (let px = 0; px <= w; px += 6) x.lineTo(px, base + i * (h - base) / cols.length - Math.sin(px / (90 + i * 13) + sd + i * 1.7) * amp - Math.sin(px / 31 + i) * amp * 0.25); x.lineTo(w, h); x.fill(); });
  const cypress = (px, py, hh, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(px, py - hh); x.quadraticCurveTo(px + hh * 0.16, py - hh * 0.4, px, py); x.quadraticCurveTo(px - hh * 0.16, py - hh * 0.4, px, py - hh); x.fill(); };
  const sky = (w, h, a, b) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, w, h); };
  const star = (px, py, k, col) => { x.fillStyle = col; x.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? k * 0.45 : k, a = i * Math.PI / 5 - Math.PI / 2; x.lineTo(px + Math.cos(a) * q, py + Math.sin(a) * q); } x.fill(); };
  const draw = [
    [P, () => { paper(300, 400, '#f4efe2'); stem([[150, 350], [140, 260], [175, 170], [150, 60]], 3, '#7a6a4c'); for (let i = 0; i < 11; i++) { const t = i / 11, py = 330 - t * 255; for (const s of [-1, 1]) leaf(150 + Math.sin(t * 5) * 8, py, s * (0.95 - t * 0.35), 62 - t * 14, 9, s > 0 ? '#76835a' : '#8f9a72'); if (i % 3 === 1) disc(150 + (i % 2 ? 24 : -26), py + 8, 7, '#4a4a35'); } }],
    [P, () => { paper(300, 400, '#f2ede4'); for (let i = 0; i < 7; i++) { const bx = 150 + (i - 3) * 7, tx = 150 + (i - 3) * 34, ty = 90 + Math.abs(i - 3) * 16; stem([[bx, 360], [bx, 280], [tx, 220], [tx, ty]], 2, '#7f8a64'); for (let k = 0; k < 12; k++) disc(tx + (k % 2 ? 5 : -5), ty + k * 7, 5.4 - k * 0.15, k % 3 ? '#8b7ab0' : '#a99ac8'); } x.fillStyle = '#b79b74'; x.fillRect(122, 300, 56, 10); }],
    [P, () => { paper(300, 400, '#e9e3d3'); stem([[150, 380], [152, 280], [140, 160], [165, 40]], 3, '#4d5a3c'); for (let i = 0; i < 17; i++) { const t = i / 17, py = 350 - t * 300, l = 105 * Math.sin((t * 0.86 + 0.12) * Math.PI); for (const s of [-1, 1]) leaf(150 + Math.sin(t * 3) * 6, py, s * 1.12, l, 8, i % 2 ? '#55663f' : '#647548'); } }],
    [P, () => { paper(300, 400, '#f6f0df'); stem([[60, 60], [130, 90], [170, 160], [190, 300]], 4, '#6f5c40'); for (let i = 0; i < 9; i++) leaf(90 + i * 13, 80 + i * i * 2.4, i % 2 ? 1.5 : -0.4 + i * 0.1, 78, 17, i % 2 ? '#64774a' : '#7b8b5a'); for (const [px, py] of [[150, 230], [215, 285], [110, 190]]) { x.save(); x.translate(px, py); x.rotate(0.3); x.fillStyle = '#e2b93f'; x.beginPath(); x.ellipse(0, 0, 25, 34, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(255,240,170,.5)'; x.beginPath(); x.ellipse(-8, -8, 8, 14, 0.3, 0, 7); x.fill(); x.restore(); } }],
    [L, () => { sky(540, 400, '#e8b98c', '#f6e2c2'); disc(380, 150, 34, '#fbf0d8'); hills(540, 400, ['#c69a86', '#a98676', '#8d8767', '#6b7350', '#4d5a3c'], 170, 22, 1); for (const [a, b, h] of [[70, 330, 95], [96, 338, 78], [420, 322, 104], [452, 335, 84], [236, 300, 52]]) cypress(a, b, h, '#36432c'); }],
    [L, () => { sky(540, 400, '#a9c4ce', '#ede4d2'); x.fillStyle = '#5f97a5'; x.fillRect(0, 210, 540, 190); for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(235,245,240,${0.1 + r() * 0.25})`; x.fillRect(r() * 540, 214 + r() * 180, 14 + r() * 46, 1.6); } x.fillStyle = '#e4d8c0'; x.beginPath(); x.moveTo(0, 90); x.lineTo(90, 110); x.lineTo(130, 170); x.lineTo(210, 205); x.lineTo(235, 250); x.lineTo(0, 300); x.fill(); x.fillStyle = '#c6b699'; x.beginPath(); x.moveTo(0, 170); x.lineTo(110, 200); x.lineTo(170, 262); x.lineTo(0, 300); x.fill(); for (const [a, b, k] of [[36, 92, 26], [72, 102, 20], [112, 146, 18], [20, 168, 24]]) { x.fillStyle = '#4d6242'; x.beginPath(); x.ellipse(a, b - k, k * 1.3, k * 0.7, 0, 0, 7); x.fill(); x.fillRect(a - 1.5, b - k, 3, k); } x.fillStyle = '#f7f2e6'; x.beginPath(); x.moveTo(400, 300); x.lineTo(400, 220); x.lineTo(446, 296); x.fill(); x.fillStyle = '#8d4a35'; x.fillRect(384, 302, 70, 9); }],
    [L, () => { sky(540, 400, '#cbd3cf', '#f3e8d2'); hills(540, 400, ['#b9b3a0', '#98a082'], 190, 14, 3); const pal = ['#ead7b6', '#dcbf95', '#e6cda8', '#cfa77f', '#f0e2c8']; for (let i = 0; i < 34; i++) { const t = i / 34, w = 26 + r() * 30, h = 34 + r() * 40, px = 110 + r() * 300, py = 170 + t * 150 + Math.abs(px - 260) * 0.22; x.fillStyle = pal[i % 5]; x.fillRect(px, py, w, h); x.fillStyle = '#b06a48'; x.beginPath(); x.moveTo(px - 3, py); x.lineTo(px + w / 2, py - 11); x.lineTo(px + w + 3, py); x.fill(); x.fillStyle = '#6d5a48'; x.fillRect(px + w * 0.3, py + 12, 5, 8); x.fillRect(px + w * 0.62, py + 12, 5, 8); } x.fillStyle = '#e2cba4'; x.fillRect(250, 96, 26, 100); x.fillStyle = '#a95f40'; x.beginPath(); x.moveTo(245, 96); x.lineTo(263, 66); x.lineTo(281, 96); x.fill(); hills(540, 400, ['#6b7a4d', '#55633f'], 352, 9, 5); }],
    [L, () => { sky(540, 400, '#9fbfd0', '#f2e6cf'); hills(540, 400, ['#a7a58f', '#8a9670'], 150, 16, 2); x.fillStyle = '#86946a'; x.fillRect(0, 205, 540, 195); for (let i = -11; i <= 11; i++) { x.fillStyle = i % 2 ? '#7c68ac' : '#9582bf'; x.beginPath(); x.moveTo(270 + i * 9, 206); x.lineTo(270 + i * 9 + 5, 206); x.lineTo(270 + i * 74 + 44, 400); x.lineTo(270 + i * 74, 400); x.fill(); } x.fillStyle = '#e3cfa9'; x.fillRect(330, 176, 58, 32); x.fillStyle = '#b06f4e'; x.beginPath(); x.moveTo(324, 176); x.lineTo(359, 160); x.lineTo(394, 176); x.fill(); cypress(316, 210, 58, '#3b4a2f'); cypress(404, 210, 48, '#3b4a2f'); }],
    [Q, () => { paper(400, 400, '#efe6d6'); const A = (px, w, h, cols) => cols.forEach((col, i) => { const k = 1 - i * 0.24; x.fillStyle = col; x.beginPath(); x.moveTo(px - w * k / 2, 360); x.lineTo(px - w * k / 2, 360 - h * k + w * k / 2); x.arc(px, 360 - h * k + w * k / 2, w * k / 2, Math.PI, 0); x.lineTo(px + w * k / 2, 360); x.fill(); }); A(145, 190, 290, ['#c08a6a', '#d8b490', '#efe0c6']); A(290, 130, 190, ['#6f7a4f', '#a4ab86', '#e6e0c8']); disc(300, 95, 34, '#d9a441'); }],
    [Q, () => { paper(400, 400, '#f3eee3'); disc(165, 170, 105, 'rgba(190,120,86,.9)'); disc(255, 235, 88, 'rgba(98,112,78,.82)'); disc(130, 290, 44, 'rgba(217,176,98,.9)'); x.strokeStyle = '#2f2b26'; x.lineWidth = 3; x.beginPath(); x.moveTo(40, 340); x.bezierCurveTo(150, 60, 250, 380, 360, 60); x.stroke(); }],
    [Q, () => { paper(400, 400, '#ebe4d6'); for (const [a, b, w, h, col] of [[50, 60, 140, 200, '#8f9a86'], [170, 40, 180, 110, '#d9c3a0'], [200, 130, 140, 220, '#5f6650'], [70, 240, 160, 110, '#c99b84']]) for (let i = 0; i < 26; i++) { x.globalAlpha = 0.2; x.fillStyle = col; x.fillRect(a + r() * 10 - 5, b + i * h / 26, w + r() * 16 - 8, h / 16); x.globalAlpha = 1; } }],
    [P, () => { sky(300, 400, '#27305a', '#4b4a80'); for (let i = 0; i < 70; i++) disc(r() * 300, r() * 400, 0.6 + r() * 1.5, '#f4eccc'); disc(150, 190, 58, '#d99a62'); x.strokeStyle = '#f0d9a8'; x.lineWidth = 7; x.beginPath(); x.ellipse(150, 190, 96, 22, -0.3, 0, 7); x.stroke(); x.fillStyle = '#d99a62'; x.beginPath(); x.arc(150, 190, 58, Math.PI * 1.0 - 0.3, -0.3); x.fill(); disc(62, 80, 22, '#8fb7b0'); disc(236, 320, 30, '#b3aec2'); disc(228, 310, 7, '#978fae'); disc(80, 330, 14, '#c9665a'); }],
    [P, () => { sky(300, 400, '#cfdcdc', '#f4e7cf'); x.fillStyle = '#f5f0e6'; x.beginPath(); x.moveTo(150, 60); x.quadraticCurveTo(200, 130, 188, 250); x.lineTo(112, 250); x.quadraticCurveTo(100, 130, 150, 60); x.fill(); x.fillStyle = '#c4654d'; x.beginPath(); x.moveTo(150, 60); x.quadraticCurveTo(173, 92, 181, 124); x.lineTo(119, 124); x.quadraticCurveTo(127, 92, 150, 60); x.fill(); for (const s of [-1, 1]) { x.beginPath(); x.moveTo(150 + s * 37, 190); x.lineTo(150 + s * 74, 270); x.lineTo(150 + s * 36, 250); x.fill(); } disc(150, 165, 20, '#3f5a72'); disc(150, 165, 14, '#8fb9c6'); x.fillStyle = '#e4a848'; x.beginPath(); x.moveTo(122, 254); x.quadraticCurveTo(150, 390, 178, 254); x.fill(); for (let i = 0; i < 9; i++) disc(60 + i * 24, 372 - (i % 3) * 9, 22, '#fbf7ee'); for (const [a, b, k] of [[54, 90, 10], [244, 70, 13], [252, 170, 8]]) star(a, b, k, '#dba23f'); }],
    [P, () => { sky(300, 400, '#dfe6da', '#f5edda'); disc(214, 86, 28, '#e4b25a'); hills(300, 400, ['#b9c4a8', '#97a683', '#74865f'], 210, 26, 2); for (let i = 0; i < 9; i++) { const px = 18 + i * 34, py = 330 + (i % 3) * 18; for (let k = 0; k < 3; k++) { x.fillStyle = ['#4f6343', '#5d7350', '#6b8259'][k]; x.beginPath(); x.moveTo(px, py - 84 + k * 20); x.lineTo(px + 17 + k * 4, py - 38 + k * 20); x.lineTo(px - 17 - k * 4, py - 38 + k * 20); x.fill(); } } x.fillStyle = '#b66a43'; x.beginPath(); x.ellipse(150, 366, 32, 16, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(176, 362); x.lineTo(184, 332); x.lineTo(192, 342); x.lineTo(201, 332); x.lineTo(206, 356); x.lineTo(222, 366); x.lineTo(184, 372); x.fill(); x.beginPath(); x.moveTo(122, 368); x.quadraticCurveTo(84, 372, 86, 336); x.quadraticCurveTo(108, 340, 132, 358); x.fill(); disc(87, 342, 7, '#f5ede0'); }],
    [P, () => { paper(300, 400, '#f1e3d2'); disc(150, 280, 78, '#c47a56'); disc(150, 170, 56, '#c47a56'); disc(150, 235, 26, '#5a3a2c'); x.fillStyle = '#6e4a36'; x.fillRect(140, 28, 20, 190); x.strokeStyle = '#f8f0e0'; x.lineWidth = 1.6; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(144 + i * 4, 36); x.lineTo(144 + i * 4, 318); x.stroke(); } x.fillStyle = '#5a3a2c'; x.fillRect(126, 316, 48, 8); for (const [a, b] of [[48, 90], [248, 130], [52, 250], [256, 300]]) { disc(a, b, 10, '#5f6b58'); x.fillStyle = '#5f6b58'; x.fillRect(a + 7, b - 42, 3.5, 44); x.fillRect(a + 7, b - 42, 16, 7); } }],
    [P, () => { paper(300, 400, '#f7efe2'); ['#c4654d', '#dd9a55', '#e6c56a', '#8fa27c', '#7f9db0'].forEach((col, i) => { x.strokeStyle = col; x.lineWidth = 19; x.beginPath(); x.arc(150, 260, 122 - i * 20, Math.PI, 0); x.stroke(); }); for (const px of [36, 264]) for (let i = 0; i < 4; i++) disc(px + (i - 1.5) * 15, 270 + (i % 2) * 8, 18, '#ffffff'); for (let i = 0; i < 5; i++) star(60 + i * 45, 70 + (i % 2) * 24, 9, '#d9a441'); }],
  ];
  draw.forEach(([sz, fn], i) => {
    x.save(); x.beginPath(); x.rect((i % 4) * CELL, (i >> 2) * CELL, CELL, CELL); x.clip();
    x.translate((i % 4) * CELL, (i >> 2) * CELL); x.scale(CELL / sz[0], CELL / sz[1]); fn(); x.restore(); ART[i] = sz;
  });
  // grain de papier très léger
  const d = x.getImageData(0, 0, c.width, c.height), q = d.data; for (let i = 0; i < q.length; i += 4) { const n = (r() - 0.5) * 9; q[i] += n; q[i + 1] += n; q[i + 2] += n; } x.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const artMat = () => MAT.art || (MAT.art = new THREE.MeshStandardMaterial({ map: artAtlas(), roughness: 0.85, envMapIntensity: 0.4 }));
// cadre : baguette, passe-partout blanc et dessin n° i ; h = hauteur du dessin. L'origine est au dos du cadre
export function framed(g, i, h, x, y, z = 0, wood = MAT.oakDark, mat = 0.06) {
  const M = artMat(), w = h * ART[i][0] / ART[i][1], W = w + mat * 2, H = h + mat * 2, e = 0.022;
  for (const s of [-1, 1]) { B(g, W + 2 * e, e, 0.028, wood, x, y + s * (H + e) / 2, z + 0.015); B(g, e, H, 0.028, wood, x + s * (W + e) / 2, y, z + 0.015); }
  if (mat) { const p = mesh(new THREE.PlaneGeometry(W, H), MAT.white, false); p.position.set(x, y, z + 0.012); g.add(p); }
  const q = new THREE.PlaneGeometry(w, h), uv = q.attributes.uv, k = 0.004;
  for (let j = 0; j < 4; j++) uv.setXY(j, ((i % 4) + k + uv.getX(j) * (1 - 2 * k)) / 4, 1 - ((i >> 2) + 1 - k - uv.getY(j) * (1 - 2 * k)) / 4);
  const a = mesh(q, M, false); a.position.set(x, y, z + 0.016); g.add(a);
}
// pose murale : p = abscisse (mur N ou S) ou ordonnée (mur E ou O) du centre
export function onWall(room, side, p, type, build, opts = {}) {
  const [x0, y0, x1, y1] = ROOM[room].r, d = opts.d ?? 0.1;
  const [x, y, r] = { N: [p, y1 - d, 0], S: [p, y0 + d, 180], E: [x1 - d, p, 270], W: [x0 + d, p, 90] }[side];
  return item(room, type, x, y, r, build, { fixed: true, ...opts });
}

// ---------- petits ensembles ----------
function sconce(g, x, y) {      // applique : platine et bras en laiton, abat-jour en lin
  C(g, 0.04, 0.04, 0.014, MAT.brass, x, y, 0.008, 16).rotation.x = Math.PI / 2;
  const a = C(g, 0.006, 0.006, 0.1, MAT.brass, x, y, 0.06, 8); a.rotation.x = Math.PI / 2; C(g, 0.006, 0.006, 0.09, MAT.brass, x, y + 0.045, 0.11, 8);
  C(g, 0.045, 0.07, 0.13, MAT.shade, x, y + 0.12, 0.11, 18, true); S(g, 0.022, MAT.bulb, x, y + 0.105, 0.11, 1, 1, 1, 8);
}
function shelf(g, w, y, d = 0.2, mat = MAT.oakFurn) { Bf(g, w, 0.028, d, mat, 0, y, d / 2); for (const s of [-1, 1]) B(g, 0.02, 0.1, d * 0.7, MAT.iron, s * (w / 2 - 0.12), y - 0.05, d * 0.35); }
function lowShelf(g, w, h, d = 0.32, mat = MAT.oakFurn) {      // bibliothèque basse à deux niveaux
  for (const s of [-1, 1]) Bf(g, 0.03, h, d, mat, s * (w / 2 - 0.015), 0, d / 2);
  Bf(g, w - 0.06, h, 0.012, mat, 0, 0, 0.008); for (const y of [0.05, h / 2, h - 0.03]) Bf(g, w - 0.06, 0.03, d - 0.01, mat, 0, y, d / 2);
  Bf(g, 0.025, h - 0.1, d - 0.03, mat, 0, 0.06, d / 2);
}
export function bowl(g, r, mat, x, y, z) { lathe(g, [[0, 0.004], [r * 0.45, 0], [r * 0.95, r * 0.55], [r, r * 0.62], [r * 0.93, r * 0.6], [r * 0.42, 0.012], [0, 0.01]], mat, 20, x, y, z); }
function mug(g, mat, x, y, z, a = 0) { C(g, 0.038, 0.034, 0.085, mat, x, y + 0.0425, z, 16); const h = mesh(new THREE.TorusGeometry(0.024, 0.005, 6, 12), mat, false); h.position.set(x + Math.cos(a) * 0.043, y + 0.044, z - Math.sin(a) * 0.043); h.rotation.y = a; g.add(h); }
export function plates(g, n, r, mat, x, y, z) { for (let i = 0; i < n; i++) lathe(g, [[0, 0.002], [r * 0.6, 0.002], [r, 0.014], [r, 0.018], [r * 0.6, 0.007], [0, 0.007]], mat, 22, x, y + i * 0.009, z); }
function jar(g, mat, x, y, z, k = 1) { C(g, 0.045 * k, 0.045 * k, 0.12 * k, mat, x, y + 0.06 * k, z, 16); C(g, 0.047 * k, 0.047 * k, 0.018, MAT.oakFurn, x, y + 0.129 * k, z, 16); }
export function glass(g, x, y, z) { lathe(g, [[0.026, 0], [0.034, 0.11], [0.032, 0.11], [0.024, 0.004], [0, 0.004]], MAT.glass, 14, x, y, z).castShadow = false; }
const tones = () => MAT.gres || (MAT.gres = [0xe9e0cf, 0xa9b39c, 0xc58f6f, 0x6f7a6a].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, envMapIntensity: 0.6 })));
// vaisselle posée sur une étagère de largeur w : lots différents, irréguliers, jamais deux fois le même côte à côte
export function dishes(g, w, y, z, seed) {
  const r = rng(seed), t = tones(); let x = -w / 2 + 0.1, last = -1;
  while (x < w / 2 - 0.12) {
    let k = (r() * 7) | 0; if (k === last) k = (k + 1) % 7; last = k; const m = t[(r() * 4) | 0];
    if (k === 0) { plates(g, 4 + (r() * 4 | 0), 0.105, m, x + 0.05, y, z); x += 0.27; }
    else if (k === 1) { for (let i = 0; i < 3; i++) bowl(g, 0.075, m, x + 0.02, y + i * 0.022, z); x += 0.21; }
    else if (k === 2) { for (let i = 0; i < 3; i++) mug(g, t[(i + (r() * 2 | 0)) % 4], x + i * 0.115, y, z + (r() - 0.5) * 0.03, r() * 1.5 - 0.7); x += 0.42; }
    else if (k === 3) { for (let i = 0; i < 2; i++) jar(g, i ? MAT.gresPasta || (MAT.gresPasta = new THREE.MeshStandardMaterial({ color: 0xd6b878, roughness: 0.8 })) : t[2], x + i * 0.12, y, z, 1 + r() * 0.35); x += 0.3; }
    else if (k === 4) { lathe(g, [[0, 0], [0.05, 0], [0.066, 0.06], [0.05, 0.14], [0.03, 0.18], [0.04, 0.21], [0.034, 0.21], [0, 0.17]], m, 18, x, y, z); x += 0.2; }
    else if (k === 5) { for (let i = 0; i < 4; i++) glass(g, x + (i >> 1) * 0.085, y, z - 0.045 + (i % 2) * 0.085); x += 0.24; }
    else x += 0.1;
  }
}
function herbs(g, x, y, z, n = 3) {      // aromatiques en petits pots
  const cols = [0x5d7a3a, 0x7d8f63, 0x4d6b34];
  for (let i = 0; i < n; i++) {
    const px = x + i * 0.17; lathe(g, [[0, 0], [0.045, 0], [0.06, 0.09], [0.064, 0.1], [0.055, 0.1], [0.05, 0.085], [0, 0.085]], MAT.terracotta, 16, px, y, z);
    const m = (MAT.herbs || (MAT.herbs = cols.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, side: THREE.DoubleSide }))))[i % 3];
    for (let k = 0; k < 8; k++) sprig(g, px, y + 0.08, z, 0.1 + (k % 3) * 0.035, k * 0.8 + i, 0.15 + (k % 4) * 0.13, 1, m);
  }
}
export function flacons(g, x, y, z) {
  const t = tones(); C(g, 0.022, 0.026, 0.12, MAT.bottleAmb || (MAT.bottleAmb = new THREE.MeshPhysicalMaterial({ color: 0x6b3a14, roughness: 0.2, clearcoat: 0.5 })), x, y + 0.06, z, 14); C(g, 0.006, 0.006, 0.05, MAT.black, x, y + 0.14, z, 8); B(g, 0.04, 0.008, 0.012, MAT.black, x, y + 0.165, z + 0.012);
  C(g, 0.026, 0.026, 0.08, t[0], x + 0.075, y + 0.04, z + 0.02, 14); C(g, 0.019, 0.019, 0.02, MAT.brass, x + 0.075, y + 0.09, z + 0.02, 14);
  C(g, 0.032, 0.032, 0.09, MAT.ceramic, x - 0.08, y + 0.045, z, 14); for (const s of [-1, 1]) { const b = C(g, 0.004, 0.004, 0.17, s > 0 ? t[1] : t[2], x - 0.08 + s * 0.012, y + 0.12, z, 6); b.rotation.z = -s * 0.12; }
}
function towelStack(g, x, y, z, n = 3, w = 0.34) { for (let i = 0; i < n; i++) R(g, w - i * 0.008, 0.055, 0.25, 0.024, [MAT.linenW, MAT.linenB, MAT.olive][i % 3], x, y + 0.028 + i * 0.056, z); }
export function basket(g, x = 0, z = 0, r = 0.2, h = 0.3) { lathe(g, [[0, 0], [r * 0.85, 0], [r, h * 0.7], [r * 0.95, h], [r * 0.88, h], [r * 0.92, h * 0.7], [r * 0.78, 0.02], [0, 0.02]], MAT.rattan, 24, x, 0, z); }
// manteau suspendu à un crochet : corps évasé à plis, manches et col
function coat(g, x, y, z, mat, L = 0.95) {
  const body = mesh(clothGeo(26, 12, (u, v) => { const a = u * Math.PI * 2, t = 1 - v, sh = Math.min(1, t * 6), w = 0.04 + sh * 0.15 + t * 0.07, d = 0.02 + sh * 0.045 + t * 0.02; const f = 1 + 0.07 * t * Math.sin(a * 6 + x * 9); return [Math.cos(a) * w * f, -t * L, Math.sin(a) * d * f, u * 2, v * 2]; }), mat); body.position.set(x, y, z); g.add(body);
  for (const s of [-1, 1]) { const a = C(g, 0.045, 0.038, 0.56, mat, x + s * 0.21, y - 0.36, z, 12); a.rotation.z = s * 0.12; S(g, 0.045, mat, x + s * 0.176, y - 0.085, z, 1, 0.9, 0.9, 12); }
  const col = mesh(new THREE.TorusGeometry(0.05, 0.02, 8, 16), mat); col.position.set(x, y - 0.005, z); col.rotation.x = Math.PI / 2; g.add(col);
}
function peg(g, x, y) { const a = C(g, 0.008, 0.008, 0.075, MAT.brass, x, y, 0.045, 8); a.rotation.x = Math.PI / 2 - 0.25; S(g, 0.013, MAT.brass, x, y + 0.01, 0.083, 1, 1, 1, 10); }
function pegRail(g, w, y, n) { B(g, w, 0.09, 0.022, MAT.oakFurn, 0, y, 0.012); for (let i = 0; i < n; i++) peg(g, -w / 2 + (i + 0.5) * w / n, y); }
function chest(g, mat) {      // coffre à jouets
  Bf(g, 0.9, 0.4, 0.44, mat, 0, 0.03, 0); R(g, 0.94, 0.06, 0.48, 0.02, MAT.oakFurn, 0, 0.462, 0); for (const s of [-1, 1]) { B(g, 0.05, 0.37, 0.456, MAT.oakFurn, s * 0.4, 0.235, 0); B(g, 0.012, 0.03, 0.12, MAT.brass, s * 0.457, 0.33, 0); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) Bf(g, 0.05, 0.03, 0.05, MAT.oakDark, a * 0.4, 0, b * 0.18);
}
function garland(g, w, y, sag, kind) {   // guirlande : fanions ou ampoules sur un fil tendu entre deux pitons
  const n = kind === 'fanions' ? 11 : 13, cols = tones(), Y = t => y - sag * 4 * t * (1 - t);
  const cv = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => new THREE.Vector3((i / 8 - 0.5) * w, Y(i / 8), 0.02))); g.add(mesh(new THREE.TubeGeometry(cv, 24, 0.0025, 4), kind === 'fanions' ? MAT.linenW : MAT.iron, false));
  for (const s of [-1, 1]) { const p = C(g, 0.005, 0.005, 0.03, MAT.brass, s * w / 2, y, 0.012, 6); p.rotation.x = Math.PI / 2; }
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = (t - 0.5) * w;
    if (kind === 'fanions') { const sh = new THREE.Shape(); sh.moveTo(-0.07, 0); sh.lineTo(0.07, 0); sh.lineTo(0, -0.17); const m = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.002, bevelEnabled: false }), cols[i % 4], false); m.position.set(x, Y(t) + 0.002, 0.02); m.rotation.z = (t - 0.5) * sag * 6 / w; g.add(m); }
    else { C(g, 0.007, 0.007, 0.02, MAT.iron, x, Y(t) - 0.01, 0.02, 6); S(g, 0.017, MAT.bulb, x, Y(t) - 0.033, 0.02, 1, 1.25, 1, 8); }
  }
}
function toyBlocks(g, x, y, z) { const t = tones(); const b = (a, h, c, i) => Bf(g, 0.055, 0.055, 0.055, t[i], x + a, y + h, z + c, a * 9); b(0, 0, 0, 0); b(0.075, 0, 0.02, 1); b(-0.075, 0, -0.01, 2); b(0.035, 0.055, 0.01, 3); b(-0.04, 0.055, 0, 1); b(0, 0.11, 0.005, 2); }
function toyTrain(g, x, y, z) { const t = tones(); for (let i = 0; i < 3; i++) { const px = x + i * 0.13; Bf(g, 0.11, 0.045, 0.06, t[(i + 1) % 4], px, y + 0.022, z); for (const a of [-1, 1]) for (const s of [-1, 1]) { const w = C(g, 0.017, 0.017, 0.01, MAT.oakDark, px + a * 0.034, y + 0.017, z + s * 0.034, 12); w.rotation.x = Math.PI / 2; } if (i === 0) { C(g, 0.02, 0.02, 0.06, MAT.oakFurn, px - 0.02, y + 0.088, z, 12); Bf(g, 0.04, 0.07, 0.056, t[3], px + 0.03, y + 0.067, z); } else Bf(g, 0.09, 0.03, 0.045, MAT.oakFurn, px, y + 0.067, z); } }
function globe(g, x, y, z) { C(g, 0.06, 0.07, 0.015, MAT.oakDark, x, y + 0.0075, z, 20); C(g, 0.008, 0.008, 0.06, MAT.brass, x, y + 0.045, z, 8); S(g, 0.105, MAT.globe || (MAT.globe = globeMat()), x, y + 0.18, z, 1, 1, 1, 24).rotation.z = 0.4; const a = mesh(new THREE.TorusGeometry(0.114, 0.005, 6, 24, Math.PI), MAT.brass); a.position.set(x, y + 0.18, z); a.rotation.z = -Math.PI / 2; g.add(a); }
function globeMat() { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'), r = rng(8); x.fillStyle = '#7fa3b0'; x.fillRect(0, 0, 256, 128); for (const [a, b, s] of [[50, 40, 20], [66, 86, 14], [135, 60, 20], [150, 34, 24], [190, 40, 26], [215, 92, 11]]) for (let i = 0; i < 26; i++) { x.fillStyle = i % 2 ? '#c9b788' : '#a9ab7c'; x.beginPath(); x.arc(a + (r() - 0.5) * s * 1.6, b + (r() - 0.5) * s * 1.3, 3 + r() * s * 0.25, 0, 7); x.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.45 }); }
function telescope(g) {
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5, l = C(g, 0.011, 0.014, 1.02, MAT.oakFurn, Math.cos(a) * 0.17, 0.49, Math.sin(a) * 0.17, 10); l.rotation.set(-Math.sin(a) * 0.34, 0, Math.cos(a) * 0.34); }
  S(g, 0.045, MAT.brass, 0, 0.985, 0, 1, 1, 1, 14); const t = new THREE.Group(); t.position.set(0, 1.05, 0); t.rotation.x = -0.45; g.add(t);
  for (const [r1, r2, L, z, m] of [[0.045, 0.045, 0.5, 0.12, MAT.white], [0.052, 0.052, 0.09, 0.36, MAT.brass], [0.03, 0.03, 0.16, -0.2, MAT.brass], [0.018, 0.02, 0.05, -0.3, MAT.black]]) { const c = C(t, r1, r2, L, m, 0, 0, z, 20); c.rotation.x = Math.PI / 2; }
}
function mobile(g, y, top) {    // système solaire en bois suspendu
  const t = tones(); C(g, 0.0025, 0.0025, top - y, MAT.iron, 0, (top + y) / 2, 0, 5);
  for (let i = 0; i < 3; i++) { const b = C(g, 0.004, 0.004, 0.7, MAT.oakFurn, 0, y, 0, 6); b.rotation.set(0, i * Math.PI / 3, Math.PI / 2, 'YXZ'); for (const s of [-1, 1]) { const a = i * Math.PI / 3, px = Math.cos(a) * s * 0.33, pz = -Math.sin(a) * s * 0.33, L = 0.12 + (i * 2 + (s + 1) / 2) % 4 * 0.05, k = 0.025 + (i + s + 1) % 3 * 0.011; C(g, 0.0015, 0.0015, L, MAT.iron, px, y - L / 2, pz, 4); S(g, k, t[(i * 2 + s + 1) % 4], px, y - L - k * 0.9, pz, 1, 1, 1, 14); } }
  S(g, 0.06, MAT.gresSun || (MAT.gresSun = new THREE.MeshStandardMaterial({ color: 0xdba548, roughness: 0.5 })), 0, y - 0.05, 0, 1, 1, 1, 18);
}
function easel(g) {
  for (const s of [-1, 1]) { const l = B(g, 0.03, 1.55, 0.025, MAT.oakFurn, s * 0.2, 0.76, 0.05); l.rotation.set(-0.16, 0, -s * 0.09, 'YXZ'); } const b = B(g, 0.03, 1.5, 0.025, MAT.oakFurn, 0, 0.73, -0.22); b.rotation.x = 0.26;
  B(g, 0.56, 0.03, 0.07, MAT.oakFurn, 0, 0.62, 0.1); const p = new THREE.Group(); p.position.set(0, 0.95, 0.058); p.rotation.x = -0.16; g.add(p); framed(p, 9, 0.6, 0, 0, 0, MAT.oakFurn, 0);
}
function cheval(g) {      // miroir sur pied
  for (const s of [-1, 1]) { Bf(g, 0.035, 0.05, 0.42, MAT.oakDark, s * 0.31, 0, 0); Bf(g, 0.035, 1.02, 0.035, MAT.oakDark, s * 0.31, 0.05, 0); S(g, 0.022, MAT.brass, s * 0.287, 0.98, 0); } B(g, 0.6, 0.03, 0.03, MAT.oakDark, 0, 0.16, 0);
  const t = new THREE.Group(); t.position.y = 0.98; t.rotation.x = -0.09; g.add(t); R(t, 0.55, 1.5, 0.03, 0.015, MAT.oakDark, 0, 0, -0.012); const m = mesh(new THREE.PlaneGeometry(0.47, 1.42), MAT.mirror, false); m.position.z = 0.0045; t.add(m);
}
function throwOver(g, w, x, z, seat, front, mat) {   // plaid jeté sur l'assise, retombant devant
  const m = mesh(clothGeo(26, 22, (u, v) => { const px = (u - 0.5) * w, s = (1 - v) * 0.95, a = 0.55, r = 0.06, arc = r * 1.571; let y, zz; if (s < a) { y = seat; zz = front - a + s; } else if (s < a + arc) { const t = (s - a) / r; y = seat - r * (1 - Math.cos(t)); zz = front + r * Math.sin(t); } else { y = seat - r - (s - a - arc); zz = front + r; } const f = Math.max(0, (s - a) / 0.4); return [x + px + 0.03 * f * Math.sin(s * 4), y + 0.006 * Math.sin(px * 14 + s * 9), z + zz + 0.02 * f * Math.sin(px * 19), u * w * 2, v * 2]; }), mat); g.add(m);
}
function clubSofa(g) { model(g, 'sofa_03'); cushion(g, 0.42, MAT.linenB, -0.86, 0.79, -0.05, -0.32); cushion(g, 0.38, MAT.olive, -0.52, 0.77, 0.02, -0.38); cushion(g, 0.42, MAT.linenW, 0.86, 0.79, -0.05, -0.32); throwOver(g, 0.7, 0.25, 0, 0.592, 0.43, MAT.knit); }

// ---------- pièces ----------
export function decorate() {
  // salon
  item('salon', 'canape', 11.35, 3.0, 90, clubSofa);
  item('salon', 'canape', 13.55, 5.62, 0, clubSofa);
  onWall('salon', 'W', 1.55, 'biblio-basse', g => {
    lowShelf(g, 1.5, 0.82); for (const [a, b] of [[-0.37, 0.08], [0.37, 0.08], [-0.42, 0.42]]) books(g, a, b, 0.16, 0.56); vase(g, 0.2, 0.42, 0.16, 0.7, false); toyBlocks(g, 0.5, 0.42, 0.16);
    books(g, -0.48, 0.82, 0.15, 0.3); model(g, 'ceramic_vase_01', { x: 0.45, y: 0.82, z: 0.16, s: 0.9 }); framed(g, 6, 0.95, 0, 1.72);
  });
  onWall('salon', 'N', 15.0, 'grand-tableau', g => framed(g, 4, 0.98, 0, 1.92, 0, MAT.brass));
  item('salon', 'grande-plante', 12.0, 6.35, 40, g => model(g, 'pachira_aquatica_01', { s: 1.05 }));
  // mezzanine : coin lecture autour d'un tapis, échiquier, banquette sous la fenêtre
  item('mezz', 'banquette', 15.5, 11.58, 0, g => { Bf(g, 1.9, 0.36, 0.56, MAT.oakFurn, 0, 0, 0); for (const s of [-1, 0, 1]) { B(g, 0.56, 0.26, 0.012, MAT.oakFurn, s * 0.62, 0.19, 0.284); S(g, 0.014, MAT.brass, s * 0.62, 0.27, 0.296); } R(g, 1.86, 0.1, 0.56, 0.04, MAT.linenB, 0, 0.41, 0); for (const [a, m] of [[-0.75, MAT.olive], [-0.4, MAT.linenW], [0.72, MAT.cognac]]) cushion(g, 0.38, m, a, 0.63, -0.13, -0.3); });
  item('mezz', 'fauteuil-lecture', 16.1, 9.75, 285, g => { model(g, 'modern_arm_chair_01'); });
  item('mezz', 'canape-mezz', 12.35, 9.9, 90, g => { model(g, 'painted_wooden_sofa', { s: 0.86 }); });
  item('mezz', 'tapis', 14.3, 9.8, 0, g => rug(g, 3.0, 2.2, MAT.knit));
  item('mezz', 'echecs', 14.2, 9.9, 0, g => { model(g, 'round_wooden_table_01', { s: 0.62 }); model(g, 'chess_set', { y: 0.625, s: 0.72 }); });
  for (const [x, r] of [[14.2, 0]]) item('mezz', 'tabouret', x, 9.1, r, g => modelInst(g, 'wooden_stool_01', { s: 1.2 }));
  onWall('mezz', 'E', 10.75, 'etagere-livres', g => { lowShelf(g, 1.1, 1.0, 0.3); for (const [a, b] of [[-0.27, 0.08], [0.27, 0.08], [-0.27, 0.53]]) books(g, a, b, 0.16, 0.42); vase(g, 0.27, 0.53, 0.15, 0.7, false); books(g, -0.2, 1.0, 0.15, 0.3); framed(g, 8, 0.5, 0.0, 1.62); });
  onWall('mezz', 'W', 9.8, 'cadres', g => { framed(g, 2, 0.5, -0.36, 1.45); framed(g, 0, 0.5, 0.36, 1.45); lowShelf(g, 1.2, 0.75, 0.28); books(g, -0.3, 0.08, 0.15, 0.45); books(g, 0.25, 0.4, 0.15, 0.4); globe(g, -0.3, 0.75, 0.15); });
  // suite parentale : coin salon, commode, miroir sur pied, cadres au-dessus du lit
  item('chambre', 'fauteuil', 18.05, 1.3, 140, g => model(g, 'GreenChair_01'));
  item('chambre', 'fauteuil', 19.55, 1.55, 220, g => model(g, 'GreenChair_01'));
  item('chambre', 'gueridon', 18.85, 2.15, 0, g => { C(g, 0.27, 0.27, 0.03, MAT.calcaire, 0, 0.5, 0, 32); C(g, 0.02, 0.02, 0.46, MAT.brass, 0, 0.255, 0, 12); C(g, 0.15, 0.17, 0.02, MAT.brass, 0, 0.01, 0, 28); vase(g, -0.08, 0.515, 0.02, 0.6); mug(g, tones()[2], 0.12, 0.515, 0.06, 0.4); });
  item('chambre', 'tapis-salon', 18.8, 1.95, 0, g => roundRug(g, 1.2));
  item('chambre', 'commode', 21.7, 6.62, 0, g => { Bf(g, 1.5, 0.76, 0.46, MAT.oakFurn, 0, 0.1, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) Bf(g, 0.045, 0.1, 0.045, MAT.oakDark, a * 0.68, 0, b * 0.17); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { B(g, 0.71, 0.225, 0.014, MAT.oakFurn, s * 0.37, 0.235 + i * 0.245, 0.236); S(g, 0.014, MAT.brass, s * 0.37, 0.235 + i * 0.245, 0.252); } tableLamp(g, -0.52, 0.86, 0, 0.95); vase(g, 0.5, 0.86, 0, 0.9); model(g, 'ornate_mirror_01', { x: 0, y: 1.12, z: 0.26, s: 1.1 }); });
  item('chambre', 'miroir-pied', 23.45, 6.2, 320, cheval);
  onWall('chambre', 'E', 3.45, 'cadres', g => { framed(g, 0, 0.42, -0.62, 2.1); framed(g, 5, 0.42, 0, 2.1); framed(g, 1, 0.42, 0.62, 2.1); });
  // cuisine : horloge, torchons, aromatiques, corbeille de fruits, poêle en laiton
  onWall('cuisine', 'E', 1.4, 'horloge', g => model(g, 'wall_clock', { y: 1.95, s: 1.35 }));
  item('cuisine', 'plan-ouest', 0.4, 3.5, 90, g => { model(g, 'brass_pan_01', { x: 0.31, y: 0.945, z: 0.12, ry: 0.5 }); model(g, 'pot_enamel_01', { x: -0.31, y: 0.945, z: -0.1, ry: 0.4 }); herbs(g, 1.62, 0.9, -0.12, 3); jar(g, tones()[0], 0.68, 0.9, -0.14, 1.3); jar(g, tones()[2], 0.83, 0.9, -0.15, 1.1); }, { fixed: true });
  item('cuisine', 'fruits', 3.35, 3.95, 0, g => { lathe(g, [[0, 0], [0.12, 0], [0.19, 0.07], [0.2, 0.09], [0.185, 0.085], [0.11, 0.012], [0, 0.012]], MAT.rattan, 28, 0, 0.91, 0); for (const [n, a, d, h, ry] of [['food_pomegranate_01', 0, 0.07, 0.014, 0], ['food_apple_01', 2.1, 0.085, 0.022, 1], ['food_pomegranate_01', 4.1, 0.08, 0.016, 2], ['food_apple_01', 5.2, 0.075, 0.03, 3], ['food_apple_01', 1.0, 0.02, 0.1, 4]]) modelInst(g, n, { x: Math.cos(a) * d, y: 0.91 + h, z: Math.sin(a) * d, ry }); }, { fixed: true });
  // entrée : banc et patères garnies, tableau au-dessus de l'escalier
  onWall('hall', 'W', 8.35, 'pateres', g => { pegRail(g, 1.2, 1.72, 5); coat(g, -0.48, 1.69, 0.11, tones0(0x4f5a48), 0.92); coat(g, 0.0, 1.69, 0.11, tones0(0xb79a72), 0.86); { const s = mesh(clothGeo(10, 16, (u, v) => [(u - 0.5) * 0.15, -(1 - v) * 0.8, 0.012 * Math.sin(u * 14) + 0.01, u, v * 4]), MAT.linenB); s.position.set(0.48, 1.7, 0.075); g.add(s); } Bf(g, 1.2, 0.045, 0.34, MAT.oakFurn, 0, 0.42, 0.18); for (const a of [-1, 1]) Bf(g, 0.045, 0.42, 0.3, MAT.oakFurn, a * 0.54, 0, 0.18); for (const [a, m] of [[-0.3, MAT.cognac], [0.2, MAT.matBlack]]) for (const s of [-1, 1]) { R(g, 0.085, 0.07, 0.26, 0.03, m, a + s * 0.055, 0.035, 0.19); R(g, 0.08, 0.09, 0.12, 0.03, m, a + s * 0.055, 0.1, 0.12); } });
  onWall('hall', 'E', 9.8, 'tableau-entree', g => framed(g, 7, 0.8, 0, 1.75));
  // couloirs : cadres, console étroite, appliques
  onWall('couloir', 'S', 12.4, 'cadre', g => framed(g, 2, 0.6, 0, 1.6)); onWall('couloir', 'S', 14.2, 'cadres', g => { framed(g, 1, 0.52, -0.75, 1.6); framed(g, 8, 0.45, 0, 1.6); framed(g, 3, 0.52, 0.75, 1.6); });
  onWall('couloir', 'N', 16.6, 'console', g => { Bf(g, 1.0, 0.035, 0.24, MAT.oakFurn, 0, 0.8, 0.125); for (const a of [-1, 1]) for (const b of [0.03, 0.22]) Bf(g, 0.025, 0.8, 0.025, MAT.iron, a * 0.46, 0, b); B(g, 0.9, 0.02, 0.2, MAT.oakFurn, 0, 0.2, 0.125); vase(g, -0.28, 0.835, 0.12, 0.75); books(g, 0.25, 0.835, 0.12, 0.2); framed(g, 9, 0.5, 0, 1.62); });
  onWall('couloir', 'N', 14.4, 'appliques', g => { sconce(g, -0.95, 1.72); sconce(g, 0.95, 1.72); });
  onWall('couloirE', 'N', 3.7, 'cadres', g => { for (const [i, a] of [[13, -0.6], [2, 0], [15, 0.6]]) framed(g, i, 0.42, a, 1.55); lowShelf(g, 1.3, 0.72, 0.24); books(g, -0.33, 0.08, 0.13, 0.5); books(g, 0.33, 0.39, 0.13, 0.45); vase(g, 0.35, 0.72, 0.12, 0.6); });
  onWall('couloirE', 'S', 4.0, 'appliques', g => { sconce(g, -0.7, 1.72); framed(g, 5, 0.42, 0, 1.6); sconce(g, 0.7, 1.72); });
  // passe 6 : un ou deux éléments utiles par pièce de service, passages de 80 cm gardés
  onWall('palier', 'E', 7.9, 'console', g => {
    Bf(g, 0.95, 0.03, 0.28, MAT.oakClair, 0, 0.77, 0.16); for (const a of [-1, 1]) for (const b of [0.05, 0.27]) C(g, 0.016, 0.011, 0.77, MAT.oakClair, a * 0.43, 0.385, b, 10); Bf(g, 0.88, 0.02, 0.22, MAT.oakClair, 0, 0.2, 0.16);
    tableLamp(g, -0.3, 0.8, 0.16, 0.72); books(g, 0.2, 0.8, 0.15, 0.22, 0.1); basket(g, 0.22, 0.17, 0.095, 0.2); g.children[g.children.length - 1].position.y = 0.22; towelStack(g, -0.18, 0.22, 0.16, 2, 0.3);
  });
  onWall('cellier', 'E', 8.55, 'garde-manger', g => {      // rayonnage de chêne garni : bocaux, vaisselle, cagettes
    const W = 1.5, D = 0.3; for (const s of [-1, 0, 1]) Bf(g, 0.028, 2.0, D, MAT.oakClair, s * (W / 2 - 0.014), 0, D / 2); Bf(g, W, 0.028, D, MAT.oakClair, 0, 2.0, D / 2); Bf(g, W - 0.03, 1.98, 0.008, MAT.stairWhite, 0, 0, 0.006);
    for (const y of [0.08, 0.5, 0.9, 1.26, 1.62]) for (const s of [-1, 1]) Bf(g, W / 2 - 0.042, 0.022, D - 0.015, MAT.oakClair, s * (W / 4 - 0.0035), y, D / 2);
    for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) { jar(g, i % 2 ? MAT.gresPasta || tones()[2] : tones()[(i + 1) % 4], s * W / 4 - 0.26 + i * 0.13, 1.642, D / 2, 1 + (i * 7 % 3) * 0.12); jar(g, tones()[(i + (s > 0 ? 2 : 0)) % 4], s * W / 4 - 0.26 + i * 0.13, 1.282, D / 2, 1.15 - (i * 5 % 3) * 0.1); } const u = new THREE.Group(); u.position.x = s * W / 4; g.add(u); dishes(u, W / 2 - 0.08, 0.922, D / 2, 91 + s); }
    for (const [x, y, r, h] of [[-0.52, 0.522, 0.13, 0.24], [-0.22, 0.522, 0.13, 0.2], [0.24, 0.522, 0.13, 0.22], [0.52, 0.522, 0.13, 0.26], [-0.37, 0.102, 0.14, 0.3], [0.37, 0.102, 0.14, 0.28]]) { basket(g, x, D / 2, r, h); g.children[g.children.length - 1].position.y = y; }
  });
  item('linge', 'panier', 18.25, 11.62, 0, g => { basket(g, 0, 0, 0.23, 0.46); R(g, 0.36, 0.12, 0.34, 0.05, MAT.linenW, 0, 0.42, 0); });
  item('linge', 'panier', 18.85, 11.64, 0, g => { basket(g, 0, 0, 0.21, 0.36); R(g, 0.32, 0.1, 0.3, 0.045, MAT.linenB, 0, 0.33, 0); });
  onWall('linge', 'S', 20.0, 'pateres', g => { pegRail(g, 0.7, 1.6, 4); hungTowel(g, -0.09, 1.585, 0.06, 0.2, 0.55, MAT.linenB); hungTowel(g, 0.26, 1.585, 0.06, 0.2, 0.48, MAT.linenW); });
  onWall('wcE', 'W', 10.3, 'etagere', g => { shelf(g, 0.62, 1.3, 0.17, MAT.oakClair); towelStack(g, -0.13, 1.328, 0.09, 3, 0.26); const v = new THREE.Group(); v.position.set(0.17, 1.328, 0.09); g.add(v); herbs(v, 0, 0, 0, 1); });
  onWall('wc', 'E', 8.1, 'miroir', g => { const m = C(g, 0.27, 0.27, 0.018, MAT.oakClair, 0, 1.6, 0.012, 40); m.rotation.x = Math.PI / 2; const q = C(g, 0.245, 0.245, 0.004, MAT.mirror || MAT.chrome, 0, 1.6, 0.023, 40); q.rotation.x = Math.PI / 2; });
  item('wc', 'panier', 4.42, 11.55, 0, g => { basket(g, 0, 0, 0.17, 0.32); for (let i = 0; i < 4; i++) { const c = C(g, 0.05, 0.05, 0.1, MAT.white, (i % 2 - 0.5) * 0.13, 0.3, ((i >> 1) - 0.5) * 0.13, 16); c.castShadow = false; } });
  onWall('palier', 'E', 7.9, 'cadres', g => { framed(g, 3, 0.5, -0.36, 1.55); framed(g, 1, 0.5, 0.36, 1.55); });
  // bureau : étagères murales garnies, dossiers
  onWall('bureau', 'N', 16.6, 'etageres-murales', g => { shelf(g, 1.5, 1.45, 0.22); shelf(g, 1.5, 1.85, 0.22); books(g, -0.45, 1.478, 0.12, 0.45); for (let i = 0; i < 6; i++) { B(g, 0.055, 0.27, 0.2, tones()[i % 4], 0.1 + i * 0.062, 1.613, 0.11); B(g, 0.034, 0.07, 0.004, MAT.white, 0.1 + i * 0.062, 1.66, 0.212); } books(g, 0.38, 1.878, 0.12, 0.5); vase(g, -0.5, 1.878, 0.12, 0.6, false); globe(g, -0.18, 1.878, 0.11); });
  // chambre 1 : la forêt et les jeux de construction
  onWall('ch1', 'W', 3.4, 'guirlande', g => garland(g, 2.6, 2.62, 0.12, 'fanions'));
  onWall('ch1', 'E', 3.1, 'jeux', g => { lowShelf(g, 1.3, 0.75, 0.32, MAT.white); books(g, -0.33, 0.08, 0.16, 0.5); toyBlocks(g, 0.35, 0.08, 0.17); toyTrain(g, 0.14, 0.42, 0.16); books(g, -0.4, 0.42, 0.16, 0.32); globe(g, -0.4, 0.75, 0.16); toyBlocks(g, 0.3, 0.75, 0.16); framed(g, 13, 0.52, -0.34, 1.5, 0, MAT.oakFurn); framed(g, 15, 0.52, 0.34, 1.5, 0, MAT.oakFurn); });
  item('ch1', 'coffre', 0.38, 5.3, 90, g => chest(g, ROOM.ch1.mats.accent)); item('ch1', 'ballon', 3.55, 1.75, 0, g => model(g, 'football'));
  // chambre 2 : la musique et le dessin
  onWall('ch2', 'E', 3.8, 'guirlande', g => garland(g, 2.6, 2.3, 0.18, 'ampoules'));
  onWall('ch2', 'W', 3.75, 'affiches', g => { framed(g, 14, 0.55, -0.32, 1.55, 0, MAT.oakFurn); framed(g, 9, 0.42, 0.4, 1.55, 0, MAT.oakFurn); });
  item('ch2', 'coffre', 4.38, 3.75, 90, g => chest(g, ROOM.ch2.mats.accent));
  onWall('ch2', 'E', 5.35, 'ukulele', g => { B(g, 0.05, 0.06, 0.02, MAT.oakFurn, 0, 1.72, 0.012); for (const s of [-1, 1]) { const a = C(g, 0.006, 0.006, 0.07, MAT.iron, s * 0.028, 1.71, 0.05, 8); a.rotation.x = Math.PI / 2; } model(g, 'Ukulele_01', { y: 1.19, z: 0.04, s: 1.15 }); });
  item('ch2', 'chevalet', 7.2, 5.6, 230, easel);
  // chambre 3 : l'espace
  onWall('ch3', 'E', 10.4, 'affiches', g => { framed(g, 11, 0.52, -0.34, 1.52, 0, MAT.white); framed(g, 12, 0.52, 0.34, 1.52, 0, MAT.white); });
  item('ch3', 'telescope', 2.75, 11.35, 200, telescope); item('ch3', 'coffre', 0.38, 9.1, 90, g => chest(g, ROOM.ch3.mats.accent));
  item('ch3', 'mobile', 1.9, 9.6, 0, g => mobile(g, 2.35, 2.72), { fixed: true });
  onWall('ch3', 'W', 10.7, 'etagere', g => { shelf(g, 1.2, 1.35, 0.2); books(g, -0.3, 1.378, 0.11, 0.45); globe(g, 0.35, 1.378, 0.11); });
  // salles d'eau
  item('sdbp', 'panier', 21.4, 8.05, 0, g => { basket(g, 0, 0, 0.21, 0.34); for (let i = 0; i < 5; i++) { const a = i * 1.257, c = C(g, 0.05, 0.05, 0.34, [MAT.linenW, MAT.linenB][i % 2], Math.cos(a) * 0.1, 0.24, Math.sin(a) * 0.1, 14); c.rotation.x = 0.08; } });
  item('sdbc', 'echelle-serviettes', 6.62, 9.35, 270, g => { for (const s of [-1, 1]) { const p = B(g, 0.03, 1.7, 0.03, MAT.oakFurn, s * 0.22, 0.85, 0); p.rotation.x = -0.12; } for (let i = 0; i < 5; i++) B(g, 0.44, 0.02, 0.02, MAT.oakFurn, 0, 0.3 + i * 0.32, -Math.tan(0.12) * (0.3 + i * 0.32 - 0.85)); hungTowel(g, 0, 0.94, 0, 0.36, 0.42, MAT.linenW); hungTowel(g, 0, 1.58, -0.088, 0.34, 0.36, MAT.olive); });
  item('sdbc', 'panier', 4.4, 8.4, 0, g => { basket(g); towelStack(g, 0, 0.14, 0, 3, 0.26); }); item('sdbc', 'plante', 6.4, 10.15, 0, g => { C(g, 0.12, 0.09, 0.2, MAT.terracotta, 0, 0.1, 0, 20); model(g, 'calathea_orbifolia_01', { y: 0.17, s: 0.8 }); });
  onWall('sdei', 'W', 10.2, 'serviettes', g => { pegRail(g, 0.7, 1.6, 3); hungTowel(g, -0.2, 1.58, 0.09, 0.2, 0.5, MAT.linenW); hungTowel(g, 0.22, 1.58, 0.09, 0.2, 0.42, MAT.linenB); });
  item('sdei', 'panier', 20.92, 11.55, 0, g => { basket(g); towelStack(g, 0, 0.14, 0, 3, 0.26); }); item('sdei', 'plante', 23.65, 9.95, 0, g => { C(g, 0.13, 0.1, 0.24, MAT.ceramic, 0, 0.12, 0, 20); model(g, 'calathea_orbifolia_01', { y: 0.2, s: 0.85 }); });
  onWall('wc', 'E', 10.9, 'cadres', g => { framed(g, 3, 0.38, -0.28, 1.6); framed(g, 0, 0.38, 0.28, 1.6); });
  // salle de sport
  onWall('gym', 'W', 1.6, 'patere-serviettes', g => { pegRail(g, 0.9, 1.6, 3); hungTowel(g, -0.3, 1.58, 0.09, 0.24, 0.55, MAT.linenW); hungTowel(g, 0.3, 1.58, 0.09, 0.24, 0.5, MAT.olive); model(g, 'wall_clock', { y: 2.2, s: 1.4 }); });
  item('gym', 'ballon-gym', 24.55, 0.85, 0, g => S(g, 0.32, tones()[3], 0, 0.32, 0, 1, 1, 1, 28)); item('gym', 'gourde', 28.45, 2.35, 0, g => { C(g, 0.036, 0.036, 0.2, tones()[1], 0, 0.1, 0, 18); C(g, 0.026, 0.034, 0.03, MAT.black, 0, 0.215, 0, 18); towelStack(g, 0.28, 0, 0, 2); });
}
const T0 = {}; const tones0 = c => T0[c] || (T0[c] = new THREE.MeshStandardMaterial({ map: T.fabric, color: c, roughness: 0.95, side: THREE.DoubleSide }));

// Textures procédurales (canvas) et matériaux du mas provençal
import * as THREE from 'three';
import { KTX } from './ktx.js';

export const T = {};      // textures procédurales
export const MAT = {};    // matériaux partagés
export const P = {};      // textures photo PBR (Poly Haven, CC0) : map, normalMap, roughnessMap
const PBR = { stone: 3.0, stoneIn: 2.0, plaster: 2.0, oak: 4.8, chevron: 2.0, veneer: 1.83, ceil: 1.7, roof: 2.5, tomette: 1.92, pierre: 2.4, dalle: 1.8, gravel: 2.0, grass: 2.6, dry: 3.0, concrete: 2.0, linen: 0.27, leather: 0.4, planks: 1.2 };
async function loadPBR(progress) {
  const L = new THREE.TextureLoader(), keys = Object.keys(PBR); let n = 0;
  await Promise.all(keys.map(async k => {
    const sz = PBR[k];
    const ld = async (suf, srgb) => {
      // KTX2 (compressé GPU) en priorité, repli automatique sur le WebP
      let t = null;
      if (KTX.on && KTX.loader) t = await KTX.loader.loadAsync(`assets/tex/${k}_${suf}.ktx2`).then(x => { KTX.used++; return x; }).catch(() => { KTX.fallback++; return null; });
      if (!t) t = await L.loadAsync(`assets/tex/${k}_${suf}.webp`);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / sz, 1 / sz); t.anisotropy = ANISO;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    try { const [map, normalMap, roughnessMap] = await Promise.all([ld('diff', true), ld('nor'), ld('rough')]); P[k] = { map, normalMap, roughnessMap }; }
    catch (e) { console.warn('texture', k, e); }
    progress(++n / keys.length);
  }));
}
// paramètres de matériau photo, ou repli procédural
export function pbr(k, fallback = {}, ns = 1) {
  const p = P[k];
  if (!p) return fallback;
  return { map: p.map, normalMap: p.normalMap, roughnessMap: p.roughnessMap, roughness: 1, normalScale: new THREE.Vector2(ns, ns) };
}
let ANISO = 4;

// ---------- bruit ----------
function rng(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
export { rng };

function makeNoise(seed) {
  const r = rng(seed), p = new Float32Array(65536);
  for (let i = 0; i < 65536; i++) p[i] = r();
  const sm = t => t * t * (3 - 2 * t);
  return (x, y, P) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const m = a => ((a % P) + P) % P & 255;
    const x0 = m(xi), x1 = m(xi + 1), y0 = m(yi), y1 = m(yi + 1);
    const a = p[y0 * 256 + x0], b = p[y0 * 256 + x1], c = p[y1 * 256 + x0], d = p[y1 * 256 + x1];
    const u = sm(xf), v = sm(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
function fbm(N, x, y, oct, P) {
  let a = 0.5, f = 1, s = 0, n = 0;
  for (let o = 0; o < oct; o++) { s += a * N(x * f, y * f, P * f); n += a; a *= 0.5; f *= 2; }
  return s / n;
}

function cv(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function toTex(c, rx = 1, ry = rx, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / rx, 1 / ry);
  t.anisotropy = ANISO;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// module la luminosité de chaque pixel par du bruit fbm (tuilable)
function grain(ctx, w, h, { amt = 0.12, scale = 6, oct = 4, seed = 1, fine = 0.06, sx = 1, sy = 1 } = {}) {
  const id = ctx.getImageData(0, 0, w, h), d = id.data, N = makeNoise(seed), r = rng(seed + 9);
  const Px = Math.round(scale * sx), Py = Math.round(scale * sy);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = fbm(N, x / w * Px, y / h * Py, oct, Math.max(Px, Py)) - 0.5;
    const f = 1 + n * 2 * amt + (r() - 0.5) * fine;
    const i = (y * w + x) * 4;
    d[i] *= f; d[i + 1] *= f; d[i + 2] *= f;
  }
  ctx.putImageData(id, 0, 0);
}
const rgb = (c, k = 1) => `rgb(${c[0] * k | 0},${c[1] * k | 0},${c[2] * k | 0})`;
function rectWrap(ctx, x, y, w, h, S, r = 0) {
  for (const dx of [0, -S, S]) for (const dy of [0, -S, S]) {
    if (x + dx > S || x + dx + w < 0 || y + dy > S || y + dy + h < 0) continue;
    ctx.beginPath();
    if (r > 0 && ctx.roundRect) ctx.roundRect(x + dx, y + dy, w, h, r); else ctx.rect(x + dx, y + dy, w, h);
    ctx.fill();
  }
}

// ---------- générateurs ----------
function stone(S, meters, seed, base) {
  const [c, x] = cv(S), [b, bx] = cv(S), ppm = S / meters, r = rng(seed);
  x.fillStyle = 'rgb(168,152,126)'; x.fillRect(0, 0, S, S);
  bx.fillStyle = '#1a1a1a'; bx.fillRect(0, 0, S, S);
  let y = 0;
  const rows = [];
  while (y < meters - 0.001) {
    let h = 0.16 + r() * 0.2;
    if (meters - y - h < 0.16) h = meters - y;
    rows.push([y, h]); y += h;
  }
  const j = 0.014 * ppm;
  for (const [ry, rh] of rows) {
    let xs = r() * meters, used = 0;
    while (used < meters - 0.001) {
      let len = 0.28 + r() * 0.55;
      if (meters - used - len < 0.22) len = meters - used;
      const k = 0.84 + r() * 0.26, warm = r() * 14 - 4;
      x.fillStyle = rgb([base[0] + warm, base[1] + warm * 0.4, base[2] - warm * 0.5], k);
      const px = ((xs + used) % meters) * ppm, py = ry * ppm;
      rectWrap(x, px + j / 2, py + j / 2, len * ppm - j, rh * ppm - j, S, j * 1.6);
      const g = 150 + r() * 80 | 0; bx.fillStyle = `rgb(${g},${g},${g})`;
      rectWrap(bx, px + j / 2, py + j / 2, len * ppm - j, rh * ppm - j, S, j * 2.5);
      used += len;
    }
  }
  grain(x, S, S, { amt: 0.13, scale: 10, seed, fine: 0.1 });
  grain(bx, S, S, { amt: 0.35, scale: 16, seed: seed + 1, fine: 0.25 });
  return [toTex(c, meters), toTex(b, meters, meters, false)];
}

// rugosité « vivante » pour les matériaux unis (traces, usure) : canal vert ~0,82..1, en linéaire
// peinture mate : relief très fin de rouleau (carte de normales seule, aucune couleur, aucune tache)
function paintNormal(S) {
  const N = makeNoise(31), h = new Float32Array(S * S), d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) h[y * S + x] = N(x / 4, y / 4, S / 4) + 0.5 * N(x / 2 + 9, y / 2 + 5, S / 2);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const a = h[y * S + (x + 1) % S] - h[y * S + (x + S - 1) % S], b = h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x], i = (y * S + x) * 4;
    d[i] = 128 - a * 70; d[i + 1] = 128 - b * 70; d[i + 2] = 250; d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 0.5, 1 / 0.5);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = ANISO; t.needsUpdate = true; return t;
}
const paint = (color, o = {}) => std({ color, normalMap: T.paint, normalScale: new THREE.Vector2(0.22, 0.22), roughness: 0.94, envMapIntensity: 0.4, ...o });
function roughNoise(S, seed) {
  const [c, x] = cv(S);
  x.fillStyle = 'rgb(232,232,232)'; x.fillRect(0, 0, S, S);
  grain(x, S, S, { amt: 0.16, scale: 4, oct: 4, seed, fine: 0.05 });
  return toTex(c, 0.8, 0.8, false);
}
function plaster(S, meters, seed) {
  const [c, x] = cv(S);
  x.fillStyle = '#f7f4ef'; x.fillRect(0, 0, S, S);
  grain(x, S, S, { amt: 0.07, scale: 3, oct: 5, seed, fine: 0.035 });
  return toTex(c, meters);
}

function planks(S, meters, seed, pal, width = 0.21, minL = 1.1, maxL = 2.6) {
  const [c, x] = cv(S), ppm = S / meters, r = rng(seed), N = makeNoise(seed);
  const rows = Math.round(meters / width), wpx = S / rows;
  for (let i = 0; i < rows; i++) {
    let u = r() * meters, used = 0;
    while (used < meters - 0.001) {
      let L = minL + r() * (maxL - minL);
      if (meters - used - L < 0.5) L = meters - used;
      const col = pal[r() * pal.length | 0], k = 0.88 + r() * 0.2;
      x.fillStyle = rgb(col, k);
      rectWrap(x, ((u + used) % meters) * ppm, i * wpx, L * ppm, wpx, S);
      x.fillStyle = 'rgba(40,25,15,0.55)';
      rectWrap(x, ((u + used) % meters) * ppm, i * wpx, 1.5, wpx, S);
      used += L;
    }
    x.fillStyle = 'rgba(40,25,15,0.5)'; x.fillRect(0, i * wpx, S, 1.5);
  }
  // veinage
  const id = x.getImageData(0, 0, S, S), d = id.data;
  for (let y = 0; y < S; y++) for (let xx = 0; xx < S; xx++) {
    const n = fbm(N, xx / S * 3, y / S * 40, 3, 40);
    const g = Math.sin((n * 18 + y / S * 6) * Math.PI) * 0.05 + (n - 0.5) * 0.18;
    const i = (y * S + xx) * 4, f = 1 + g;
    d[i] *= f; d[i + 1] *= f; d[i + 2] *= f;
  }
  x.putImageData(id, 0, 0);
  grain(x, S, S, { amt: 0.04, scale: 8, seed: seed + 2, fine: 0.05 });
  return toTex(c, meters);
}

function chevron(S, seed, pal) {
  // parquet point de Hongrie : colonnes de lames à 45°, période 0.848 m
  const [c, x] = cv(S), r = rng(seed), m = 0.8485, ppm = S / m, h = 0.14142 * ppm, cw = 0.42426 * ppm;
  for (let col = 0; col < 2; col++) for (let k = -2; k < 9; k++) {
    const x0 = col * cw, y0 = k * h, dir = col === 0 ? -1 : 1;
    x.fillStyle = rgb(pal[r() * pal.length | 0], 0.88 + r() * 0.2);
    for (const dy of [0, S, -S]) {
      x.beginPath();
      x.moveTo(x0, y0 + dy + (dir < 0 ? cw : 0));
      x.lineTo(x0 + cw, y0 + dy + (dir < 0 ? 0 : cw));
      x.lineTo(x0 + cw, y0 + dy + (dir < 0 ? 0 : cw) + h);
      x.lineTo(x0, y0 + dy + (dir < 0 ? cw : 0) + h);
      x.closePath(); x.fill();
      x.strokeStyle = 'rgba(50,30,18,0.55)'; x.lineWidth = 1.2; x.stroke();
    }
  }
  grain(x, S, S, { amt: 0.06, scale: 6, seed, fine: 0.06 });
  return toTex(c, m);
}

function tomettes(S, seed) {
  const R = 0.09, W = 3 * R * 2, H = Math.sqrt(3) * R * 3, [c, x] = cv(S), r = rng(seed);
  const sx = S / W, sy = S / H;
  x.fillStyle = '#7d5a44'; x.fillRect(0, 0, S, S);
  for (let i = -1; i < 8; i++) for (let j = -1; j < 5; j++) {
    const cx = i * 1.5 * R, cy = j * Math.sqrt(3) * R + (i & 1 ? Math.sqrt(3) * R / 2 : 0);
    const k = 0.8 + r() * 0.3;
    x.fillStyle = rgb([182 + r() * 20, 92 + r() * 18, 60 + r() * 12], k);
    x.beginPath();
    for (let a = 0; a < 6; a++) {
      const px = (cx + Math.cos(a * Math.PI / 3) * (R - 0.004)) * sx, py = (cy + Math.sin(a * Math.PI / 3) * (R - 0.004)) * sy;
      a ? x.lineTo(px, py) : x.moveTo(px, py);
    }
    x.fill();
  }
  grain(x, S, S, { amt: 0.12, scale: 8, seed, fine: 0.08 });
  return toTex(c, W, H);
}

function slabs(S, meters, seed, base, joint = 'rgb(150,140,124)') {
  const [c, x] = cv(S), ppm = S / meters, r = rng(seed);
  x.fillStyle = joint; x.fillRect(0, 0, S, S);
  const rowsH = [0.6, 0.4, 0.6, 0.4, 0.4];
  let y = 0, idx = 0;
  while (y < meters - 0.01) {
    const h = Math.min(rowsH[idx++ % rowsH.length], meters - y);
    let u = r() * meters, used = 0;
    while (used < meters - 0.01) {
      let L = [0.4, 0.6, 0.8][r() * 3 | 0];
      if (meters - used - L < 0.3) L = meters - used;
      x.fillStyle = rgb(base, 0.9 + r() * 0.14);
      rectWrap(x, ((u + used) % meters) * ppm + 1.5, y * ppm + 1.5, L * ppm - 3, h * ppm - 3, S, 2);
      used += L;
    }
    y += h;
  }
  grain(x, S, S, { amt: 0.1, scale: 12, seed, fine: 0.08 });
  return toTex(c, meters);
}

function zellige(S, meters, seed, base, tile = 0.1) {
  const [c, x] = cv(S), r = rng(seed), n = Math.round(meters / tile), p = S / n;
  x.fillStyle = '#d8d0c2'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const k = 0.86 + r() * 0.2;
    const g = x.createLinearGradient(i * p, j * p, i * p + p, j * p + p);
    g.addColorStop(0, rgb(base, k * 1.04)); g.addColorStop(1, rgb(base, k * 0.94));
    x.fillStyle = g; x.fillRect(i * p + 1.5, j * p + 1.5, p - 3, p - 3);
  }
  grain(x, S, S, { amt: 0.05, scale: 20, seed, fine: 0.05 });
  return toTex(c, meters);
}

// noir dont l'opacité tombe de 1 (u = 0) à 0 (u = 1)
function fadeOut() { const d = new Uint8Array(64 * 4); for (let i = 0; i < 64; i++) d[i * 4 + 3] = 255 * (1 - i / 63) ** 2; const t = new THREE.DataTexture(d, 64, 1); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
// lueur d'une réglette : vive en haut, éteinte en bas (mélange additif)
function glowDown() { const d = new Uint8Array(32 * 64 * 4); for (let j = 0; j < 64; j++) for (let i = 0; i < 32; i++) { const e = Math.min(1, Math.min(i, 31 - i) / 7), v = 235 * (j / 63) ** 1.7 * e * (2 - e), k = (j * 32 + i) * 4; d[k] = d[k + 1] = d[k + 2] = v; d[k + 3] = 255; } const t = new THREE.DataTexture(d, 32, 64); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
// halo doux : noir au bord (mélange additif)
function halo() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); for (let i = 0; i <= 8; i++) { const k = 1 - i / 8, v = Math.round(255 * k * k); g.addColorStop(i / 8, `rgb(${v},${v},${v})`); } x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
// rampe linéaire 0 → 1 : ombre propre des moulures, codée dans la coordonnée u (voir menuiserie.js)
function shadeRamp() { const d = new Uint8Array(256 * 4); for (let i = 0; i < 256; i++) d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = i, d[i * 4 + 3] = 255; const t = new THREE.DataTexture(d, 256, 1); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
// faïence blanc cassé 10 × 10 cm, joints fins de 2 mm : couleur, relief des bords, brillance (joint mat)
function faience(S = 512, meters = 0.5, tile = 0.1) {
  const [c, x] = cv(S), [h, hx] = cv(S), [q, qx] = cv(S), r = rng(77), n = Math.round(meters / tile), p = S / n, j = 1.1;
  x.fillStyle = '#cfc8ba'; x.fillRect(0, 0, S, S); hx.fillStyle = '#000'; hx.fillRect(0, 0, S, S); qx.fillStyle = '#00d000'; qx.fillRect(0, 0, S, S);
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
    const v = 0.965 + r() * 0.05; x.fillStyle = rgb([240, 235, 224], v); x.fillRect(i * p + j, k * p + j, p - 2 * j, p - 2 * j);
    qx.fillStyle = `rgb(0,${36 + r() * 16 | 0},0)`; qx.fillRect(i * p + j, k * p + j, p - 2 * j, p - 2 * j);
    for (let e = 0; e < 5; e++) { hx.fillStyle = `rgb(${50 * e + 40},0,0)`; hx.fillRect(i * p + j + e, k * p + j + e, p - 2 * (j + e), p - 2 * (j + e)); }
  }
  const H = hx.getImageData(0, 0, S, S).data, [m, mx] = cv(S), D = mx.createImageData(S, S), at = (a, b) => H[(((b + S) % S) * S + (a + S) % S) * 4];
  for (let b = 0; b < S; b++) for (let a = 0; a < S; a++) { const i = (b * S + a) * 4; D.data[i] = 128 - (at(a + 1, b) - at(a - 1, b)) * 0.35; D.data[i + 1] = 128 + (at(a, b + 1) - at(a, b - 1)) * 0.35; D.data[i + 2] = 250; D.data[i + 3] = 255; }
  mx.putImageData(D, 0, 0);
  const lin = t => { t.colorSpace = THREE.NoColorSpace; return t; };
  return [toTex(c, meters), lin(toTex(m, meters)), lin(toTex(q, meters))];
}
function roofTiles(S, meters, seed) {
  const [c, x] = cv(S), [b, bx] = cv(S), ppm = S / meters, r = rng(seed);
  const colW = 0.2 * ppm, n = Math.round(S / colW), tl = 0.4 * ppm;
  const pal = [[196, 112, 72], [210, 134, 92], [176, 96, 62], [190, 122, 86], [160, 92, 66], [214, 150, 110]];
  for (let i = 0; i < n; i++) {
    const cover = i % 2 === 1, off = r() * tl;
    for (let k = -1; k < S / tl + 1; k++) {
      const y0 = k * tl + off, col = pal[r() * pal.length | 0], kk = 0.85 + r() * 0.2;
      for (let px = 0; px < colW; px++) {
        const t = px / colW, prof = cover ? Math.sin(t * Math.PI) : 1 - Math.sin(t * Math.PI) * 0.55;
        const sh = cover ? 0.72 + 0.38 * prof : 0.55 + 0.25 * prof;
        x.fillStyle = rgb(col, kk * sh);
        x.fillRect(i * colW + px, y0, 1.2, tl);
        x.fillRect(i * colW + px, y0 - S, 1.2, tl);
        const g = cover ? 90 + 165 * prof : 40 + 60 * prof;
        bx.fillStyle = `rgb(${g | 0},${g | 0},${g | 0})`;
        bx.fillRect(i * colW + px, y0, 1.2, tl); bx.fillRect(i * colW + px, y0 - S, 1.2, tl);
      }
      // ombre en bas de tuile
      const gr = x.createLinearGradient(0, y0 + tl - 10, 0, y0 + tl);
      gr.addColorStop(0, 'rgba(30,15,8,0)'); gr.addColorStop(1, 'rgba(30,15,8,0.5)');
      x.fillStyle = gr; x.fillRect(i * colW, y0 + tl - 10, colW, 10); x.fillRect(i * colW, y0 + tl - 10 - S, colW, 10);
      // lichen
      if (r() < 0.25) { x.fillStyle = 'rgba(120,120,80,0.25)'; x.fillRect(i * colW + r() * colW * 0.5, y0 + r() * tl, 6 + r() * 10, 4 + r() * 8); }
    }
  }
  grain(x, S, S, { amt: 0.12, scale: 10, seed, fine: 0.1 });
  return [toTex(c, meters), toTex(b, meters, meters, false)];
}

function noiseTex(S, meters, seed, base, amt, scale, extra) {
  const [c, x] = cv(S);
  x.fillStyle = rgb(base); x.fillRect(0, 0, S, S);
  if (extra) extra(x, S, rng(seed));
  grain(x, S, S, { amt, scale, seed, fine: 0.12 });
  return toTex(c, meters);
}

function grass(S, meters, seed, cols) {
  const [c, x] = cv(S), r = rng(seed), N = makeNoise(seed);
  const id = x.createImageData(S, S), d = id.data;
  for (let y = 0; y < S; y++) for (let xx = 0; xx < S; xx++) {
    const n = fbm(N, xx / S * 6, y / S * 6, 4, 6), m = fbm(N, xx / S * 24 + 50, y / S * 24, 2, 24);
    const t = Math.min(1, Math.max(0, n * 1.6 - 0.3));
    const a = cols[0], b = cols[1], k = 0.75 + m * 0.5 + (r() - 0.5) * 0.35;
    const i = (y * S + xx) * 4;
    d[i] = (a[0] + (b[0] - a[0]) * t) * k; d[i + 1] = (a[1] + (b[1] - a[1]) * t) * k; d[i + 2] = (a[2] + (b[2] - a[2]) * t) * k; d[i + 3] = 255;
  }
  x.putImageData(id, 0, 0);
  // brins
  for (let i = 0; i < S * 6; i++) {
    const px = r() * S, py = r() * S;
    x.strokeStyle = `rgba(${cols[2][0]},${cols[2][1]},${cols[2][2]},${0.25 + r() * 0.3})`;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 3, py - 2 - r() * 4); x.stroke();
  }
  return toTex(c, meters);
}

function waterNormal(S, seed) {
  const N = makeNoise(seed), h = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) h[y * S + x] = fbm(N, x / S * 8, y / S * 8, 4, 8);
  const [c, x] = cv(S), id = x.createImageData(S, S), d = id.data;
  for (let y = 0; y < S; y++) for (let xx = 0; xx < S; xx++) {
    const l = h[y * S + (xx - 1 + S) % S], rr = h[y * S + (xx + 1) % S], u = h[((y - 1 + S) % S) * S + xx], dn = h[((y + 1) % S) * S + xx];
    const nx = (l - rr) * 6, ny = (u - dn) * 6, nz = 1, L = Math.hypot(nx, ny, nz), i = (y * S + xx) * 4;
    d[i] = (nx / L * 0.5 + 0.5) * 255; d[i + 1] = (ny / L * 0.5 + 0.5) * 255; d[i + 2] = (nz / L * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  x.putImageData(id, 0, 0);
  return toTex(c, 3, 3, false);
}

function vSlats(S, meters, seed, pal, slat, gap, gapCol) {
  const [c, x] = cv(S), ppm = S / meters, r = rng(seed);
  x.fillStyle = gapCol; x.fillRect(0, 0, S, S);
  let u = 0;
  while (u < meters - 0.001) {
    x.fillStyle = rgb(pal[r() * pal.length | 0], 0.9 + r() * 0.16);
    x.fillRect(u * ppm, 0, (slat) * ppm, S);
    u += slat + gap;
  }
  grain(x, S, S, { amt: 0.08, scale: 4, seed, fine: 0.05, sx: 1, sy: 8 });
  return toTex(c, meters);
}

function weave(S, meters, seed, base, cell, depth) {
  const [c, x] = cv(S), n = Math.round(meters / cell), p = S / n;
  x.fillStyle = rgb(base); x.fillRect(0, 0, S, S);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const hor = (i + j) % 2 === 0;
    const g = hor ? x.createLinearGradient(0, j * p, 0, j * p + p) : x.createLinearGradient(i * p, 0, i * p + p, 0);
    g.addColorStop(0, rgb(base, 1 - depth)); g.addColorStop(0.5, rgb(base, 1 + depth * 0.4)); g.addColorStop(1, rgb(base, 1 - depth));
    x.fillStyle = g; x.fillRect(i * p, j * p, p, p);
  }
  grain(x, S, S, { amt: 0.06, scale: 8, seed, fine: 0.1 });
  return toTex(c, meters);
}

function painting(seed, kind = 0) {
  const [c, x] = cv(512, 384), r = rng(seed);
  const g = x.createLinearGradient(0, 0, 0, 384);
  if (kind === 1) { g.addColorStop(0, '#e9c58e'); g.addColorStop(1, '#f6e3c0'); }
  else { g.addColorStop(0, '#9fb8c6'); g.addColorStop(0.6, '#e7dcc2'); g.addColorStop(1, '#efe3c8'); }
  x.fillStyle = g; x.fillRect(0, 0, 512, 384);
  const layers = kind === 1 ? ['#b98a5a', '#8a6b48', '#5e5136'] : ['#9aa39a', '#7c876b', '#5a6848', '#3f4b33'];
  layers.forEach((col, li) => {
    x.fillStyle = col; x.beginPath(); x.moveTo(0, 384);
    const base = 170 + li * 50;
    for (let px = 0; px <= 512; px += 8) x.lineTo(px, base - Math.sin(px / 80 + li * 2 + seed) * 25 - Math.sin(px / 23 + li) * 8 - r() * 4);
    x.lineTo(512, 384); x.fill();
  });
  for (let i = 0; i < 6; i++) { // cyprès
    const px = 40 + r() * 430, py = 250 + r() * 60, hh = 50 + r() * 50;
    x.fillStyle = '#2f3a25'; x.beginPath(); x.ellipse(px, py - hh / 2, 6 + r() * 3, hh / 2, 0, 0, 7); x.fill();
  }
  grain(x, 512, 384, { amt: 0.08, scale: 30, seed, fine: 0.08 });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function books(seed) {
  const [c, x] = cv(256, 128), r = rng(seed);
  const pal = ['#7a3b2e', '#c9b48a', '#2f4a3a', '#d8cdb8', '#5b4a3a', '#8b6c4a', '#384858', '#a3542f', '#efe7d6'];
  for (let row = 0; row < 2; row++) {
    let px = 0;
    while (px < 256) {
      const w = 6 + r() * 12, h = 40 + r() * 22;
      x.fillStyle = pal[r() * pal.length | 0]; x.fillRect(px, row * 64 + 64 - h, w - 1, h);
      x.fillStyle = 'rgba(255,240,200,0.35)'; x.fillRect(px + 1, row * 64 + 64 - h + 8, w - 3, 2);
      px += w;
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function target() {
  const [c, x] = cv(256);
  x.fillStyle = '#f1ece0'; x.fillRect(0, 0, 256, 256);
  for (let i = 10; i > 0; i--) {
    x.beginPath(); x.arc(128, 128, i * 11, 0, 7);
    x.fillStyle = i <= 4 ? '#1d1d1d' : '#f1ece0'; x.fill();
    x.strokeStyle = i <= 4 ? '#eee' : '#222'; x.lineWidth = 1.5; x.stroke();
  }
  x.fillStyle = '#c33'; x.beginPath(); x.arc(128, 128, 6, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function screen(kind) {
  const [c, x] = cv(512, 288);
  if (kind === 'code') {
    x.fillStyle = '#1e1f24'; x.fillRect(0, 0, 512, 288);
    const r = rng(7), cols = ['#c792ea', '#82aaff', '#c3e88d', '#f78c6c', '#89ddff', '#d0d0d0'];
    for (let i = 0; i < 22; i++) {
      let px = 20 + (r() * 4 | 0) * 16;
      for (let k = 0; k < 1 + r() * 5; k++) { const w = 20 + r() * 70; x.fillStyle = cols[r() * cols.length | 0]; x.fillRect(px, 14 + i * 12, w, 6); px += w + 8; }
    }
  } else if (kind === 'cad') {
    x.fillStyle = '#d9dde3'; x.fillRect(0, 0, 512, 288);
    x.fillStyle = '#3b4652'; x.fillRect(0, 0, 512, 18); x.fillRect(0, 18, 40, 270);
    x.strokeStyle = '#4a6fa5'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(170, 200); x.lineTo(260, 150); x.lineTo(380, 190); x.lineTo(290, 245); x.closePath(); x.stroke();
    x.beginPath(); x.moveTo(170, 200); x.lineTo(170, 120); x.lineTo(260, 70); x.lineTo(380, 110); x.lineTo(380, 190); x.stroke();
    x.beginPath(); x.moveTo(260, 70); x.lineTo(260, 150); x.stroke();
    x.fillStyle = 'rgba(120,150,190,0.35)'; x.beginPath(); x.moveTo(170, 120); x.lineTo(260, 70); x.lineTo(380, 110); x.lineTo(290, 160); x.fill();
  } else { // TV : paysage
    return painting(11, 0);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function pegboard() {
  const [c, x] = cv(256);
  x.fillStyle = '#b59a74'; x.fillRect(0, 0, 256, 256);
  x.fillStyle = '#4a3a28';
  for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { x.beginPath(); x.arc(8 + i * 16, 8 + j * 16, 2.2, 0, 7); x.fill(); }
  return toTex(c, 0.4);
}

// ---------- création globale ----------
export async function buildTextures(progress, renderer) {
  ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const steps = [
    () => { [T.stone, T.stoneBump] = stone(1024, 3.2, 3, [218, 198, 160]); },
    () => { [T.stoneIn, T.stoneInBump] = stone(512, 2.2, 13, [206, 190, 160]); },
    () => { T.plaster = plaster(512, 2.5, 5); T.roughNoise = roughNoise(256, 7); T.paint = paintNormal(256); },
    () => { T.oak = planks(1024, 4, 7, [[176, 128, 84], [160, 114, 74], [186, 140, 96], [150, 104, 68]]); },
    () => { T.chevron = chevron(512, 8, [[180, 132, 88], [162, 116, 76], [190, 144, 98]]); },
    () => { T.beam = planks(512, 2, 9, [[200, 168, 130], [186, 152, 116]], 0.5, 1.9, 2.0); },
    () => { T.tomette = tomettes(512, 10); const [c, x] = cv(512); x.fillStyle = 'rgb(224,214,195)'; x.fillRect(0, 0, 512, 512); grain(x, 512, 512, { amt: 0.07, scale: 4, oct: 5, seed: 61, fine: 0.022 }); T.plan = toTex(c, 1.4); },
    () => { T.dalle = slabs(512, 2.4, 11, [222, 210, 186]); T.dalleExt = slabs(512, 3.2, 12, [214, 200, 172]); },
    () => { T.zellige = zellige(512, 0.8, 14, [226, 214, 192]); T.zelligeVert = zellige(256, 0.4, 15, [150, 168, 140]); },
    () => { [T.roof, T.roofBump] = roofTiles(512, 1.6, 16); },
    () => {
      T.gravel = noiseTex(512, 1.5, 17, [196, 182, 156], 0.12, 30, (x, S, r) => {
        for (let i = 0; i < 9000; i++) { const k = 0.6 + r() * 0.6; x.fillStyle = rgb([200, 186, 160], k); x.beginPath(); x.ellipse(r() * S, r() * S, 1 + r() * 2.5, 1 + r() * 2, r() * 3, 0, 7); x.fill(); }
      });
    },
    () => { T.grass = grass(1024, 5, 18, [[86, 112, 52], [120, 138, 64], [150, 170, 90]]); },
    () => { T.dry = grass(512, 8, 19, [[150, 140, 88], [176, 160, 104], [196, 184, 130]]); },
    () => { T.concrete = noiseTex(512, 4, 20, [168, 166, 160], 0.08, 6); T.rubber = noiseTex(256, 1, 21, [38, 38, 40], 0.1, 40, (x, S, r) => { for (let i = 0; i < 1500; i++) { x.fillStyle = r() < 0.5 ? '#555' : '#6a6a66'; x.fillRect(r() * S, r() * S, 2, 2); } }); },
    () => { T.lambris = vSlats(512, 2, 22, [[172, 124, 82], [160, 112, 72], [182, 134, 90]], 0.12, 0.004, '#3a2518'); T.slats = vSlats(256, 0.5, 23, [[176, 132, 92], [166, 122, 84]], 0.035, 0.015, '#1c1410'); },
    () => { T.water = waterNormal(256, 24); },
    () => { T.fabric = weave(256, 0.3, 25, [236, 230, 220], 0.006, 0.08); T.jute = weave(256, 0.5, 26, [170, 138, 98], 0.025, 0.25); T.rattan = weave(256, 0.25, 27, [176, 140, 96], 0.02, 0.3); T.rush = weave(256, 0.2, 28, [190, 160, 104], 0.015, 0.3); },
    () => { T.leather = noiseTex(256, 0.4, 29, [146, 90, 52], 0.1, 20); T.poolTile = zellige(256, 0.4, 30, [70, 160, 170], 0.025); T.soil = noiseTex(256, 1, 31, [96, 72, 52], 0.2, 20); T.bark = noiseTex(256, 0.6, 32, [108, 96, 82], 0.25, 10); },
    () => { T.paint1 = painting(3, 0); T.paint2 = painting(5, 1); T.paint3 = painting(9, 0); T.books = books(4); T.target = target(); T.code = screen('code'); T.cad = screen('cad'); T.tv = screen('tv'); T.peg = pegboard(); },
  ];
  for (let i = 0; i < steps.length; i++) {
    steps[i]();
    progress((i + 1) / steps.length * 0.5);
    await new Promise(r => setTimeout(r, 0));
  }
  await loadPBR(a => progress(0.5 + a * 0.5));
  buildMaterials();
}

const std = (o) => new THREE.MeshStandardMaterial(o);
// tissus : reflet de velours (sheen) rasant, plus clair que la couleur
const WHITE = new THREE.Color(1, 1, 1);
export function fab(o) {
  const m = new THREE.MeshPhysicalMaterial(o);
  m.sheen = 0.8; m.sheenRoughness = 0.65; m.sheenColor = m.color.clone().lerp(WHITE, 0.55).multiplyScalar(0.6);
  return m;
}
function buildMaterials() {
  const M = MAT;
  M.stone = std({ ...pbr('stone', { map: T.stone, bumpMap: T.stoneBump, bumpScale: 2.5, roughness: 0.92 }, 1.2), color: 0xf6ecdc });
  M.stoneIn = std({ ...pbr('stoneIn', { map: T.stoneIn, bumpMap: T.stoneInBump, bumpScale: 2, roughness: 0.92 }), envMapIntensity: 0.5 });
  M.roof = std({ ...pbr('roof', { map: T.roof, bumpMap: T.roofBump, bumpScale: 3, roughness: 0.85 }, 1.3) });
  M.roofEdge = std({ color: 0xb86f48, roughness: 0.9 });
  M.beam = std({ ...pbr('veneer', { map: T.beam, roughness: 0.8 }), color: 0xc19c78, envMapIntensity: 0.5 });
  M.ceilWood = std({ ...pbr('ceil', { map: T.oak, roughness: 0.85 }), color: 0xe8d8c4, envMapIntensity: 0.4, side: THREE.DoubleSide });
  M.plasterCeil = paint(0xfaf8f3, { side: THREE.BackSide });
  // métaux PBR : métallicité 1, couleur = réflectance du métal (acier brossé, fer forgé)
  M.steel = std({ color: 0x5e6064, roughness: 0.4, metalness: 1 });
  M.iron = std({ color: 0x3c3a38, roughness: 0.55, metalness: 1 });
  // verre : presque invisible de face, reflet du ciel en incidence rasante (Fresnel du modèle physique)
  M.glass = new THREE.MeshPhysicalMaterial({ color: 0xe6f0f0, roughness: 0.02, metalness: 0, ior: 1.5, specularIntensity: 1, transparent: true, opacity: 0.1, envMapIntensity: 2.2, side: THREE.DoubleSide, depthWrite: false });
  M.sheer = new THREE.MeshStandardMaterial({ map: T.fabric, color: 0xfffcf4, vertexColors: true, roughness: 1, transparent: true, opacity: 0.86, side: THREE.DoubleSide, envMapIntensity: 0.3, emissive: 0xfff4e2, emissiveIntensity: 0.06 });
  M.glassFrost = new THREE.MeshPhysicalMaterial({ color: 0xf2f4f4, roughness: 0.3, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
  M.oakDoor = std({ ...pbr('planks', { map: T.lambris, roughness: 0.75 }), color: 0xd8b48e, envMapIntensity: 0.5 });
  M.oakFurn = std({ ...pbr('veneer', { map: T.oak, roughness: 0.7 }), color: 0xe6c8a6, envMapIntensity: 0.5 });
  M.oakDark = std({ ...pbr('veneer', { map: T.oak, roughness: 0.7 }), color: 0x8f6a4e, envMapIntensity: 0.5 });
  M.brass = std({ color: 0xc9a25a, roughness: 0.28, metalness: 1 });
  M.copper = std({ color: 0xc27a50, roughness: 0.3, metalness: 1 });
  M.chrome = std({ color: 0xdddddd, roughness: 0.1, metalness: 1 });
  M.ceramic = new THREE.MeshPhysicalMaterial({ color: 0xf6f3ee, roughness: 0.12, clearcoat: 0.6, envMapIntensity: 0.7 });
  M.calcaire = std({ map: T.dalle, color: 0xf2e9da, roughness: 0.55, envMapIntensity: 0.6 });
  M.terracotta = std({ color: 0xb07a62, roughness: 0.9, map: T.concrete });
  M.linenW = fab({ ...pbr('linen', { map: T.fabric, roughness: 0.95 }), color: 0xf3eee5, envMapIntensity: 0.4 });
  M.linenD = fab({ ...pbr('linen', { map: T.fabric, roughness: 0.95 }), color: 0xb3a084, envMapIntensity: 0.4 });      // lin naturel foncé
  M.linenB = fab({ ...pbr('linen', { map: T.fabric, roughness: 0.95 }), color: 0xd9ccb7, envMapIntensity: 0.4 });
  M.knit = fab({ map: T.jute, color: 0xf0e7d8, roughness: 1, envMapIntensity: 0.4 });
  M.olive = fab({ ...pbr('linen', { map: T.fabric, roughness: 0.95 }), color: 0x8a9078 });
  M.cognac = std({ ...pbr('leather', { map: T.leather, roughness: 0.55 }), color: 0xe0a070 });
  M.jute = std({ map: T.jute, color: 0xf6eee0, roughness: 1, envMapIntensity: 0.3 }); M.rugEdge = std({ map: T.fabric, color: 0xa8977c, roughness: 1, envMapIntensity: 0.3 });
  M.rugShade = new THREE.MeshBasicMaterial({ map: fadeOut(), transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  M.rattan = std({ map: T.rattan, roughness: 0.9 });
  M.rush = std({ map: T.rush, roughness: 0.95 });
  M.black = std({ color: 0x151515, roughness: 0.5 });
  M.matBlack = std({ color: 0x222222, roughness: 0.85 });
  M.white = std({ color: 0xf2f0ec, roughness: 0.6 });
  // menuiseries peintes (passe 6) : blanc cassé et sauge satinés ; ébrasements au ton exact des murs ; laiton brossé
  const ramp = shadeRamp(); M.trim = std({ map: ramp, color: 0xf1ece1, roughness: 0.42, envMapIntensity: 0.7 }); M.trimSage = std({ map: ramp, color: 0xa1a993, roughness: 0.42, envMapIntensity: 0.7 });
  M.trimWall = std({ map: ramp, color: 0xf5f1e8, roughness: 0.92, envMapIntensity: 0.5 }); M.brassDoor = std({ color: 0xdcbc80, roughness: 0.34, metalness: 1, envMapIntensity: 1.4 });
  M.oakPlank = std({ ...pbr('veneer', { map: T.oak, roughness: 0.7 }), color: 0xc9a983, envMapIntensity: 0.5 });      // chêne massif patiné
  { const f = faience(); M.faience = std({ map: f[0], normalMap: f[1], roughnessMap: f[2], roughness: 1, envMapIntensity: 0.9 }); }
  M.screenOff = std({ color: 0x0b0c0e, roughness: 0.15, metalness: 0.3 });
  M.mirror = std({ color: 0xffffff, roughness: 0.02, metalness: 1, envMapIntensity: 1.2 });
  M.leaf = std({ color: 0x5d6b3e, roughness: 0.9 });
  M.soil = std({ map: T.soil, roughness: 1 });
  M.books = std({ map: T.books, roughness: 0.9 });
  M.zelligeV = std({ map: T.zelligeVert, roughness: 0.25, envMapIntensity: 0.8 });
  M.water = new THREE.MeshPhysicalMaterial({ color: 0x4fb4c0, roughness: 0.04, metalness: 0, transmission: 0, transparent: true, opacity: 0.5, normalMap: T.water, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 1.4 });
  M.poolTile = std({ map: T.poolTile, roughness: 0.3 });
  M.grass = std({ ...pbr('grass', { map: T.grass, roughness: 1 }), color: 0xb8d090, envMapIntensity: 0.6 });
  M.dry = std({ ...pbr('dry', { map: T.dry, roughness: 1 }), envMapIntensity: 0.5 });
  M.gravel = std({ ...pbr('gravel', { map: T.gravel, roughness: 1 }), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  M.dalleExt = std({ ...pbr('dalle', { map: T.dalleExt, roughness: 0.85 }), polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  M.rubber = std({ map: T.rubber, roughness: 0.95 });
  M.concrete = std({ ...pbr('concrete', { map: T.concrete, roughness: 0.6 }), envMapIntensity: 0.5 });
  M.lambris = std({ ...pbr('planks', { map: T.lambris, roughness: 0.75 }), color: 0xe2c09a, envMapIntensity: 0.4 });
  M.slats = std({ map: T.slats, roughness: 0.8 });
  M.carBody = new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: 0.4, metalness: 0.3, envMapIntensity: 0.55 });
  M.carGreen = new THREE.MeshPhysicalMaterial({ color: 0x3f4a36, roughness: 0.45, metalness: 0.15, clearcoat: 0.5, envMapIntensity: 0.5 });
  M.carGlass = std({ color: 0x0a0d10, roughness: 0.08, metalness: 0.5, envMapIntensity: 0.35 });
  M.tire = std({ color: 0x151515, roughness: 0.9 });
  M.rim = std({ color: 0x8d8f93, roughness: 0.3, metalness: 1 });
  M.lightW = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3dc, emissiveIntensity: 1.2 });
  M.led = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe8f2ff, emissiveIntensity: 2 });
  M.ledWarm = new THREE.MeshStandardMaterial({ color: 0xffe2b0, emissive: 0xffb85c, emissiveIntensity: 1.2 });
  // passe 6 : chêne clair (assorti au parquet), limons et contremarches peints, pierre des marches de cave, veilleuses
  M.oakClair = std({ ...pbr('veneer', { map: T.oak, roughness: 0.55 }), envMapIntensity: 0.5 }); M.oakClair.color.setRGB(1.50, 1.74, 2.12);
  M.stairWhite = std({ color: 0xf1ece1, roughness: 0.55, envMapIntensity: 0.6 });
  M.worktop = std({ map: T.plan, color: 0xf6ecda, roughness: 0.6, envMapIntensity: 0.5 });                       // pierre claire mate, sans joints
  M.shelfGlow = new THREE.MeshBasicMaterial({ map: glowDown(), color: 0xffb25e, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  M.stairStone = std({ ...pbr('plaster', { map: T.plaster, roughness: 0.8 }), envMapIntensity: 0.4 }); M.stairStone.color.setRGB(0.80, 0.70, 0.55);
  M.stepLight = new THREE.MeshStandardMaterial({ color: 0xfff0d0, emissive: 0xffc67c, emissiveIntensity: 1.6 });
  M.stepHalo = new THREE.MeshBasicMaterial({ map: halo(), color: 0xffb568, transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  M.bulb = new THREE.MeshStandardMaterial({ color: 0xfff2d6, emissive: 0xffc875, emissiveIntensity: 0 }); // allumé le soir
  M.shade = new THREE.MeshStandardMaterial({ map: T.fabric, color: 0xf1e7d6, emissive: 0xffd6a8, emissiveMap: T.fabric, emissiveIntensity: 0, side: THREE.DoubleSide, roughness: 1 });
  M.fire = new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  M.fireCore = new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  M.ember = new THREE.MeshStandardMaterial({ color: 0x331a0c, emissive: 0xff4a10, emissiveIntensity: 1.5 });
  M.soot = std({ color: 0x2a221c, roughness: 1 });
  M.target = std({ map: T.target, roughness: 0.9, side: THREE.DoubleSide });
  M.peg = std({ map: T.peg, roughness: 0.9 });
  M.red = std({ color: 0xb3261e, roughness: 0.6 });
  M.waterBottle = new THREE.MeshPhysicalMaterial({ color: 0xbfe0f0, roughness: 0.1, transparent: true, opacity: 0.6 });
  M.cardboard = std({ color: 0xb99668, roughness: 0.95 });
  M.olive_drab = std({ color: 0x4b5036, roughness: 0.8 });
  M.gunMetal = std({ color: 0x3a3b3e, roughness: 0.4, metalness: 1 });
  M.gunWood = std({ map: T.oak, color: 0x7a4e30, roughness: 0.6 });
  M.bottle = new THREE.MeshPhysicalMaterial({ color: 0x0e1a0e, roughness: 0.3, metalness: 0, clearcoat: 0.6, envMapIntensity: 0.35 });
  M.bottleGold = new THREE.MeshStandardMaterial({ color: 0xd6aa48, roughness: 0.25, metalness: 1, emissive: 0x6b4a10, emissiveIntensity: 0.5 });
  M.paint1 = std({ map: T.paint1, roughness: 0.9 });
  M.paint2 = std({ map: T.paint2, roughness: 0.9 });
  M.paint3 = std({ map: T.paint3, roughness: 0.9 });
  M.code = new THREE.MeshBasicMaterial({ map: T.code });
  M.cad = new THREE.MeshBasicMaterial({ map: T.cad });
  M.tv = new THREE.MeshBasicMaterial({ map: T.tv, color: 0x999999 });
  M.wisteria = std({ color: 0xb9a6dc, roughness: 0.85 });
  M.lavender = std({ color: 0x8f83ad, roughness: 0.9 });
  M.rosemary = std({ color: 0x6d7a5a, roughness: 0.9 });
  M.boxwood = std({ color: 0x46592e, roughness: 0.9 });
  M.fruit = std({ color: 0xe0782e, roughness: 0.6 });
  M.tomato = std({ color: 0xc63a24, roughness: 0.5 });
  M.cloth = [0xd8cbb5, 0x7d8468, 0x3b3a38, 0xe9e2d6, 0x8f6a52, 0x667283, 0xb89a74, 0x2f3540].map(c => fab({ map: T.fabric, color: c, roughness: 0.95 }));
}

// ---------- matériaux personnalisables ----------
export const FLOORS = {
  oak: { n: 'Parquet chêne larges lames', pbr: 'oak', map: () => T.oak, color: 0xf0e2cd, rough: 0.45 },
  chevron: { n: 'Point de Hongrie', pbr: 'chevron', map: () => T.chevron, color: 0xefe1cc, rough: 0.45 },
  tomette: { n: 'Terre cuite', pbr: 'tomette', map: () => T.tomette, color: 0xffffff, rough: 0.7 },
  pierre: { n: 'Pierre claire', pbr: 'pierre', map: () => T.dalle, color: 0xebe5da, rough: 0.5 },
  dalle: { n: 'Granit grenu', pbr: 'dalle', map: () => T.dalle, color: 0xffffff, rough: 0.7 },
  zellige: { n: 'Zellige', map: () => T.zellige, color: 0xffffff, rough: 0.3 },
  beton: { n: 'Béton ciré', pbr: 'concrete', map: () => T.concrete, color: 0xe8e4de, rough: 0.45 },
  resine: { n: 'Résine satinée', map: () => null, color: 0xc9c8c3, rough: 0.3 },
  rubber: { n: 'Sol sportif', map: () => T.rubber, color: 0xffffff, rough: 0.95 },
};
export const WALLS = [
  ['Blanc chaud', '#f5f1e8'], ['Chaux blanche', '#f3efe7'], ['Crème', '#ece0cb'], ['Sable', '#e2d1b4'], ['Ocre clair', '#e6c79c'],
  ['Rose poudré', '#ead0c2'], ['Sauge pâle', '#d3d8c4'], ['Gris pierre', '#d6d0c6'], ['Terracotta', '#d9a688'],
];
export const BEAMS = [['Chêne clair', '#e4c7a2'], ['Chêne naturel', '#c19c78'], ['Chêne foncé', '#7f5d42'], ['Blanchi', '#e9e3da']];
export const FABRICS = [['Lin beige', '#d9ccb7'], ['Lin blanc', '#f3eee5'], ['Terracotta', '#c27b5a'], ['Olive', '#8a9468'], ['Lavande', '#a9a2c8'], ['Bleu gris', '#8f9fab']];
export const ACCENTS = [['Sauge', '#a5ad98'], ['Terracotta', '#bd8a72'], ['Lavande', '#aaa4be'], ['Bleu', '#7f97ae'], ['Moutarde', '#d2a84e'], ['Rose', '#d9a3a0']];
export const KITCHEN = [['Sauge claire', '#aeb8a2'], ['Crème', '#ece4d4'], ['Bleu gris', '#8f9ea8'], ['Olive foncé', '#6c7356'], ['Chêne naturel', '#c9a37c']];
export const SHUTTERS = [['Sauge pâle', '#a9b49c'], ['Bleu lavande', '#9aa3c0'], ['Gris tourterelle', '#b3aca2'], ['Vert olive', '#7a805e'], ['Bois naturel', '#a98058'], ['Blanc cassé', '#ece6da']];
export const TILES = [['Rosé', '#ffffff'], ['Ocre', '#f2d2a0'], ['Vieillies', '#c7b8a8']];
export const FRAMES = [['Acier noir', '#1b1c1e'], ['Bronze', '#5a4632'], ['Vert anglais', '#2f3d33']];
export const STONES = [['Pierre blonde', '#ffffff'], ['Pierre claire', '#f4f0ea'], ['Pierre dorée', '#f1d9b0']];

function floorParams(f) {
  const p = f.pbr && P[f.pbr];
  return p ? { map: p.map, normalMap: p.normalMap, roughnessMap: p.roughnessMap, roughness: 1, color: f.color } : { map: f.map(), normalMap: null, roughnessMap: null, roughness: f.rough, color: f.color };
}
export function makeRoomMats(def) {
  const f = FLOORS[def.floor] || FLOORS.oak;
  const fp = floorParams(f);
  const plaster = !def.wallMat;
  return {
    plaster, wallA: def.paint ? paint(Object.values(def.paint)[0]) : null, wallS: def.em ? MAT.stoneIn.clone() : null,
    floor: std({ ...fp, color: new THREE.Color(fp.color), envMapIntensity: 0.55 }),
    wall: def.wallMat === 'stone' ? MAT.stoneIn.clone() : def.wallMat === 'lambris' ? MAT.lambris.clone() : def.wallMat === 'slats' ? MAT.slats.clone()
      : paint(def.wall || '#F5F1E8'),   // peinture mate, blanc chaud
    beam: MAT.beam.clone(),
    fabric: fab({ ...pbr('linen', { map: T.fabric, roughness: 0.95 }), color: new THREE.Color(def.fabric || '#d9ccb7'), envMapIntensity: 0.4 }),
    accent: fab({ ...pbr('linen', { map: T.fabric, roughness: 0.95 }), color: new THREE.Color(def.accent || '#a5ad98'), envMapIntensity: 0.4 }),
  };
}
export function setFloor(mat, key) {
  const f = FLOORS[key]; if (!f) return;
  const fp = floorParams(f);
  mat.map = fp.map; mat.normalMap = fp.normalMap; mat.roughnessMap = fp.roughnessMap; mat.roughness = fp.roughness; mat.color.set(fp.color); mat.needsUpdate = true;
}

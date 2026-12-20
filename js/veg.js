// Végétation détaillée : cyprès en cartes alpha, touffes de lavande, herbe en relief au vent (près du joueur)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function rnd(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function colorize(g, c) {
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}

// ---------- cyprès ----------
// texture de branchage générée : rameaux en éventail, fond transparent ; bande du bas opaque (cœur sombre)
function cypressTexture() {
  const W = 128, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), r = rnd(11);
  const body = H - 16;
  for (let k = 0; k < 520; k++) {
    // silhouette en flamme : plus large au milieu
    const t = r(), y = 6 + t * (body - 12), half = (W / 2 - 6) * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.02)), 0.7);
    const cx = W / 2 + (r() - 0.5) * 2 * half, len = 7 + r() * 12, ang = -Math.PI / 2 + (cx - W / 2) / W * 1.6 + (r() - 0.5) * 0.9;
    const g = 50 + r() * 45 | 0;
    x.strokeStyle = `rgb(${g * 0.55 | 0},${g},${g * 0.5 | 0})`; x.lineWidth = 1.2 + r() * 2.2; x.lineCap = 'round';
    x.beginPath(); x.moveTo(cx, y); x.lineTo(cx + Math.cos(ang) * len, y + Math.sin(ang) * len); x.stroke();
    // écailles le long du rameau
    for (let j = 0; j < 4; j++) { const f = j / 4; x.fillStyle = `rgb(${g * 0.6 | 0},${g * 1.08 | 0},${g * 0.55 | 0})`; x.beginPath(); x.arc(cx + Math.cos(ang) * len * f + (r() - 0.5) * 3, y + Math.sin(ang) * len * f + (r() - 0.5) * 3, 1.2 + r() * 1.6, 0, 6.3); x.fill(); }
  }
  x.fillStyle = 'rgb(30,46,24)'; x.fillRect(0, body, W, H - body);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
let cyMat = null;
export function cypressCards() {
  if (!cyMat) cyMat = new THREE.MeshStandardMaterial({ map: cypressTexture(), alphaTest: 0.45, side: THREE.DoubleSide, vertexColors: true, roughness: 0.92, envMapIntensity: 0.35 });
  const r = rnd(5), parts = [];
  const coreV = 0.97;   // bande opaque du bas de la texture
  // cœur : fuseau sombre plein (évite de voir au travers)
  const core = new THREE.CylinderGeometry(0.05, 0.42, 6.6, 7, 6);
  const cp = core.attributes.position, cuv = core.attributes.uv;
  for (let i = 0; i < cp.count; i++) {
    const y = cp.getY(i) + 3.3, t = y / 6.6, rad = 0.42 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.02 + 0.04)), 0.8) + 0.04;
    const a = Math.atan2(cp.getZ(i), cp.getX(i)), d = Math.hypot(cp.getX(i), cp.getZ(i)) > 1e-4 ? rad : 0;
    cp.setXYZ(i, Math.cos(a) * d, y + 0.7, Math.sin(a) * d); cuv.setXY(i, 0.5, 0.02 + 0.01 * coreV);
  }
  core.computeVertexNormals();
  parts.push(colorize(core.toNonIndexed(), new THREE.Color(0.8, 0.85, 0.8)));
  // cartes : plans croisés répartis sur la hauteur, orientés vers l'extérieur
  const n = 46;
  for (let i = 0; i < n; i++) {
    const t = (i + r() * 0.6) / n, h = 0.9 + t * 6.2, prof = Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.05)), 0.8);
    const w = 0.45 + prof * 0.55, hh = 0.9 + prof * 0.6;
    const a = r() * Math.PI * 2, d = 0.15 + prof * 0.22;
    const q = new THREE.PlaneGeometry(w, hh);
    { const uv = q.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, 0.07 + uv.getY(k) * 0.93); }
    q.rotateY(a + Math.PI / 2 + (r() - 0.5) * 0.6); q.rotateX((r() - 0.5) * 0.25);
    q.translate(Math.cos(a) * d, h, -Math.sin(a) * d);
    // normales radiales : éclairage doux de volume
    const p = q.attributes.position, nr = q.attributes.normal;
    for (let k = 0; k < p.count; k++) { const nx = p.getX(k), nz = p.getZ(k), L = Math.hypot(nx, nz) || 1; nr.setXYZ(k, nx / L * 0.8, 0.45, nz / L * 0.8); }
    const tint = 0.85 + r() * 0.3;
    parts.push(colorize(q.toNonIndexed(), new THREE.Color(tint * 0.95, tint, tint * 0.92)));
  }
  // grands plans croisés sur toute la hauteur (silhouette)
  for (let k = 0; k < 3; k++) {
    const q = new THREE.PlaneGeometry(1.25, 6.9); q.rotateY(k * Math.PI / 3); q.translate(0, 0.55 + 3.45, 0);
    const uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 0.07 + uv.getY(i) * 0.93);
    const p = q.attributes.position, nr = q.attributes.normal;
    for (let i = 0; i < p.count; i++) { const nx = p.getX(i), nz = p.getZ(i), L = Math.hypot(nx, nz) || 1; nr.setXYZ(i, nx / L * 0.7, 0.5, nz / L * 0.7); }
    parts.push(colorize(q.toNonIndexed(), new THREE.Color(0.9, 0.95, 0.9)));
  }
  return { geo: mergeGeometries(parts), mat: cyMat };
}

// ---------- lavande : touffe de tiges fines et d'épis violets ----------
export function lavenderClump(seed = 3) {
  const r = rnd(seed), parts = [];
  const stemC = new THREE.Color(0x6f7d56), spikeC = new THREE.Color(0x8a72bb), spike2 = new THREE.Color(0x7461a8), baseC = new THREE.Color(0x76806a);
  // base de feuillage gris-vert
  const b = new THREE.SphereGeometry(0.2, 9, 5); b.scale(1.1, 0.55, 1.1); b.translate(0, 0.08, 0);
  b.deleteAttribute('uv'); parts.push(colorize(b.toNonIndexed(), baseC));
  for (let i = 0; i < 22; i++) {
    const a = r() * Math.PI * 2, lean = 0.12 + r() * 0.42, L = 0.32 + r() * 0.18, rr = r() * 0.12;
    const st = new THREE.CylinderGeometry(0.0035, 0.005, L, 3, 1, true); st.translate(0, L / 2, 0);
    const sp = new THREE.ConeGeometry(0.014, 0.11, 4, 1); sp.translate(0, L + 0.04, 0);
    for (const g of [st, sp]) { g.rotateZ(lean); g.rotateY(a); g.translate(Math.cos(a) * rr, 0.04, -Math.sin(a) * rr); g.deleteAttribute('uv'); }
    parts.push(colorize(st.toNonIndexed(), stemC), colorize(sp.toNonIndexed(), r() < 0.5 ? spikeC : spike2));
  }
  return mergeGeometries(parts);
}

// ---------- herbe en relief : touffes instanciées autour du joueur, balancement au vent dans le shader ----------
export function createGrass(parent, { region, exclude, spacing = 0.32, radius = 12, max = 6000 }) {
  // touffe : 7 brins en lanière légèrement courbés
  const r = rnd(7), parts = [];
  const base = new THREE.Color(0x45602a), tip = new THREE.Color(0x9aae5e);
  for (let i = 0; i < 7; i++) {
    const a = r() * Math.PI * 2, h = 0.16 + r() * 0.16, w = 0.022 + r() * 0.012, bend = 0.05 + r() * 0.08, off = r() * 0.07;
    const pos = [], col = [];
    const seg = 3, pts = [];
    for (let k = 0; k <= seg; k++) { const t = k / seg; pts.push([bend * t * t, h * t, w * (1 - t * 0.85)]); }
    for (let k = 0; k < seg; k++) {
      const [x0, y0, w0] = pts[k], [x1, y1, w1] = pts[k + 1];
      const c0 = base.clone().lerp(tip, k / seg), c1 = base.clone().lerp(tip, (k + 1) / seg);
      const quad = [[x0, y0, -w0 / 2, c0], [x0, y0, w0 / 2, c0], [x1, y1, w1 / 2, c1], [x0, y0, -w0 / 2, c0], [x1, y1, w1 / 2, c1], [x1, y1, -w1 / 2, c1]];
      for (const [x, y, z, c] of quad) { pos.push(x, y, z); col.push(c.r, c.g, c.b); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length / 3).fill([0, 1, 0]).flat(), 3));
    g.rotateY(a); g.translate(Math.cos(a) * off, 0, Math.sin(a) * off);
    parts.push(g);
  }
  const geo = mergeGeometries(parts);
  const uTime = { value: 0 };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1, envMapIntensity: 0.4 });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
      #else
        vec3 ip = vec3(0.0);
      #endif
      float hh = max(position.y, 0.0);
      float wv = sin(uTime * 1.7 + ip.x * 0.35 + ip.z * 0.27) * 0.65 + sin(uTime * 2.9 + ip.x * 0.9 - ip.z * 0.6) * 0.3;
      transformed.x += wv * hh * hh * 1.6;
      transformed.z += wv * hh * hh * 0.7;`);
  };
  mat.customProgramCacheKey = () => 'grass-wind';
  // positions candidates (grille jitterée), hors dallages, bâtiments, bassin
  const cand = [];
  const [ax, ay, bx, by] = region, rr = rnd(21);
  for (let x = ax; x < bx; x += spacing) for (let y = ay; y < by; y += spacing) {
    const px = x + (rr() - 0.5) * spacing, py = y + (rr() - 0.5) * spacing;
    if (exclude.some(e => px > e[0] && px < e[2] && py > e[1] && py < e[3])) continue;
    cand.push(px, py, 0.7 + rr() * 0.6, rr() * 6.283);
  }
  const N = cand.length / 4;
  const im = new THREE.InstancedMesh(geo, mat, max);
  im.count = 0; im.castShadow = false; im.receiveShadow = true; im.frustumCulled = false;
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  parent.add(im);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pv = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  let lx = 1e9, ly = 1e9;
  function fill(cx, cy) {
    lx = cx; ly = cy; let n = 0;
    for (let i = 0; i < N && n < max; i++) {
      const x = cand[i * 4], y = cand[i * 4 + 1], d = Math.hypot(x - cx, y - cy);
      if (d > radius) continue;
      const f = 1 - THREE.MathUtils.smoothstep(d, radius - 3, radius);   // fondu en bord de zone, pas d'apparition brutale
      const s = cand[i * 4 + 2] * (0.25 + 0.75 * f);
      q.setFromAxisAngle(Y, cand[i * 4 + 3]); sc.set(s, s * (0.85 + 0.3 * f), s); pv.set(x, -0.03, -y);
      im.setMatrixAt(n++, m4.compose(pv, q, sc));
    }
    im.count = n; im.instanceMatrix.needsUpdate = true;
  }
  return {
    mesh: im, candidates: N,
    update(on, camX, camY, camH, t) {
      im.visible = on && camH < 8;
      if (!im.visible) return;
      uTime.value = t;
      if (Math.hypot(camX - lx, camY - ly) > 1.5) fill(camX, camY);
    },
  };
}

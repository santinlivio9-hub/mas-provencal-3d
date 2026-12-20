// Lumière intérieure « précalculée » procédurale : une texture 256 px par pièce, générée au chargement.
// Canal R : occlusion (angles, pied des murs, loin des fenêtres) -> aoMap
// Canal G : lumière du jour entrant par les ouvertures            -> lightMap (lue en .g, teinte chaude)
// Second jeu d'UV (uv1) normalisé sur la pièce : moitié haute = plan (sol, plafond), moitié basse = murs déroulés.
import * as THREE from 'three';

const S = 256, E = 1 / S;
const WEIGHT = { win: 0.75, pf: 1.1, glass: 1.3, glassdoor: 0.45, open: 0.3, door: 0.12, entry: 0.1, garage: 0.08, secret: 0 };
const bakedMats = [];

function patchLightMap(m) {
  m.onBeforeCompile = sh => {
    // le remplacement doit viser le morceau de shader déplié (avant : il visait une ligne encore cachée derrière
    // #include et ne s'appliquait pas -> la carte (R = occlusion, G = lumière) teintait les murs en rose orangé)
    const chunk = THREE.ShaderChunk.lights_fragment_maps.replace('vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;',
      'vec3 lightMapIrradiance = mix( vec3( 1.0, 0.94, 0.84 ), vec3( 0.92 ), uClay ) * lightMapTexel.g * lightMapIntensity;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_maps>', chunk);
  };
  m.customProgramCacheKey = () => 'bake-g';
}

export function bakeRooms({ ROOMS, OPENINGS, LVZ, isExterior, under, MAT }) {
  const t0 = performance.now();
  for (const r of ROOMS) {
    const [x0, y0, x1, y1] = r.r, W = x1 - x0, H = y1 - y0, base = LVZ[r.lv], Per = 2 * (W + H);
    // ouvertures sur le pourtour de la pièce, avec leur direction vers l'intérieur
    const ops = [];
    for (const op of OPENINGS) {
      if (op.lv !== r.lv) continue;
      let n = null, cx, cy;
      if (op.ax === 'x' && op.a > x0 && op.a < x1) { if (Math.abs(op.c - y0) < 0.01) n = [0, 1]; else if (Math.abs(op.c - y1) < 0.01) n = [0, -1]; cx = op.a; cy = op.c; }
      if (op.ax === 'y' && op.a > y0 && op.a < y1) { if (Math.abs(op.c - x0) < 0.01) n = [1, 0]; else if (Math.abs(op.c - x1) < 0.01) n = [-1, 0]; cx = op.c; cy = op.a; }
      if (!n) continue;
      const ext = isExterior(op);
      let w = (WEIGHT[op.k] ?? 0.2) * (ext ? 1 : 0.45) * Math.sqrt(op.w * op.h) / 1.6;
      if (w <= 0) continue;
      const sill = op.z - base;
      ops.push({ cx, cy, n, w, half: op.w / 2, reach: 1.3 + op.h * 0.55 + sill * 0.6, sill });
    }
    const hasDay = ops.some(o => o.w > 0.3);
    const lobe = (x, y, wallMode) => {
      let sum = 0;
      for (const o of ops) {
        const dx = x - o.cx, dy = y - o.cy, along = dx * o.n[0] + dy * o.n[1];
        if (along < -0.05) continue;
        const perp = Math.abs(dx * o.n[1] - dy * o.n[0]);
        const sig = o.half + 0.3 + along * 0.45;
        const off = o.sill * 0.5;                        // une fenêtre haute éclaire le sol plus loin
        let v = o.w * Math.exp(-(perp * perp) / (2 * sig * sig)) * Math.exp(-Math.max(0, along - off) / o.reach);
        if (wallMode) v *= 1 - Math.exp(-along / 0.5);   // le mur percé reste plus sombre que le mur d'en face
        sum += v;
      }
      return 1 - Math.exp(-sum * 1.4);
    };
    const ceilAt = (x, y) => r.top === 'c28' ? 2.8 : r.top === 'cb' ? -0.3 - base : r.top === 'main' ? under(y) - base : null;
    const cv = document.createElement('canvas'); cv.width = cv.height = S;
    const ctx = cv.getContext('2d'), img = ctx.createImageData(S, S), d = img.data;
    // moitié haute : plan
    for (let j = 0; j < S / 2; j++) {
      const v = 1 - (j + 0.5) / S, y = y0 + Math.min(1, Math.max(0, (v - 0.5 - E) / (0.5 - 2 * E))) * H;
      for (let i = 0; i < S; i++) {
        const u = (i + 0.5) / S, x = x0 + Math.min(1, Math.max(0, (u - E) / (1 - 2 * E))) * W;
        let ao = 1;
        for (const dd of [x - x0, x1 - x, y - y0, y1 - y]) ao *= 1 - 0.3 * Math.exp(-dd / 0.3);
        const g = lobe(x, y, false);
        if (hasDay) ao *= 0.8 + 0.2 * Math.min(1, g * 1.6);
        const k = (j * S + i) * 4; d[k] = ao * 255; d[k + 1] = g * 255; d[k + 2] = 0; d[k + 3] = 255;
      }
    }
    // moitié basse : murs déroulés (abscisse = périmètre, ordonnée = hauteur)
    const Hmax = r.hmax = Math.max(2.5, r.top === 'main' ? under(6) - base : r.top === 'garage' ? 5 : r.top === 'gym' ? 4 : r.top === 'vault' ? 1.3 : 2.8);
    for (let j = S / 2; j < S; j++) {
      const v = 1 - (j + 0.5) / S, h = Math.min(1, Math.max(0, (v - E) / (0.5 - 2 * E))) * Hmax;
      for (let i = 0; i < S; i++) {
        const u = (i + 0.5) / S, s = Math.min(1, Math.max(0, (u - E) / (1 - 2 * E))) * Per;
        // position sur le pourtour : sud (x0->x1), est (y0->y1), nord (x1->x0), ouest (y1->y0)
        let x, y, dc;
        if (s < W) { x = x0 + s; y = y0 + 0.05; dc = Math.min(s, W - s); }
        else if (s < W + H) { x = x1 - 0.05; y = y0 + (s - W); dc = Math.min(s - W, W + H - s); }
        else if (s < 2 * W + H) { x = x1 - (s - W - H); y = y1 - 0.05; dc = Math.min(s - W - H, 2 * W + H - s); }
        else { x = x0 + 0.05; y = y1 - (s - 2 * W - H); dc = Math.min(s - 2 * W - H, Per - s); }
        let ao = (1 - 0.28 * Math.exp(-h / 0.22)) * (1 - 0.22 * Math.exp(-dc / 0.25));
        const ch = ceilAt(x, y); if (ch !== null) ao *= 1 - 0.2 * Math.exp(-Math.max(0, ch - h) / 0.3);
        const g = lobe(x, y, true) * 0.8;
        if (hasDay) ao *= 0.82 + 0.18 * Math.min(1, g * 1.6);
        const k = (j * S + i) * 4; d[k] = ao * 255; d[k + 1] = g * 255; d[k + 2] = 0; d[k + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(cv);
    tex.channel = 1; tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = true;
    const floorUV = (x, y) => [E + (1 - 2 * E) * (x - x0) / W, 0.5 + E + (0.5 - 2 * E) * (y - y0) / H];
    const wallUV = (x, y, h, edge) => {
      let s;
      if (edge === 'S') s = x - x0; else if (edge === 'E') s = W + (y - y0); else if (edge === 'N') s = W + H + (x1 - x); else s = 2 * W + H + (y1 - y);
      s = Math.min(Per, Math.max(0, s));
      return [E + (1 - 2 * E) * s / Per, E + (0.5 - 2 * E) * Math.min(1, Math.max(0, h / Hmax))];
    };
    // matériaux de la pièce
    const mats = new Set();
    const useMat = m => { if (!m || mats.has(m)) return; m.aoMap = tex; m.lightMap = tex; m.aoMapIntensity = 1; m.lightMapIntensity = 0; patchLightMap(m); m.needsUpdate = true; mats.add(m); bakedMats.push(m); };
    // plafonds : un matériau propre à la pièce
    r.gCeil.children.forEach(c => {
      if (!c.isMesh) return;
      if (c.material === MAT.plasterCeil || c.material === MAT.ceilWood) {
        c.material = c.material.clone(); useMat(c.material);
        setUV1(c.geometry, (p) => floorUV(p.x, p.y));        // forme en coordonnées plan (x, y)
      }
    });
    const v = new THREE.Vector3();
    for (const grp of [r.g, r.gUp]) {
      grp.updateMatrixWorld(true);
      grp.children.forEach(c => {
        if (!c.isMesh) return;
        const mm = Array.isArray(c.material) ? c.material[0] : c.material;
        if (mm === r.mats.floor) { useMat(mm); setUV1(c.geometry, p => floorUV(p.x, p.y)); }
        else if (mm === r.mats.wall) {
          useMat(mm);
          const g = c.geometry, pos = g.attributes.position;
          // orientation du mur : on regarde l'emprise en plan
          let ax = Infinity, bx = -Infinity, ay = Infinity, by = -Infinity;
          for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(c.matrixWorld); ax = Math.min(ax, v.x); bx = Math.max(bx, v.x); ay = Math.min(ay, -v.z); by = Math.max(by, -v.z); }
          const my = (ay + by) / 2, mx = (ax + bx) / 2;
          const edge = bx - ax >= by - ay ? (Math.abs(my - y0) < Math.abs(my - y1) ? 'S' : 'N') : (Math.abs(mx - x0) < Math.abs(mx - x1) ? 'W' : 'E');
          const uv1 = new Float32Array(pos.count * 2);
          for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(c.matrixWorld); const [a, b] = wallUV(v.x, -v.z, v.y - base, edge); uv1[i * 2] = a; uv1[i * 2 + 1] = b; }
          g.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
        }
      });
    }
  }
  return { ms: performance.now() - t0, count: bakedMats.length };
}
function setUV1(g, f) {
  const pos = g.attributes.position, uv1 = new Float32Array(pos.count * 2), p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i); const [a, b] = f(p); uv1[i * 2] = a; uv1[i * 2 + 1] = b; }
  g.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
}
// jour : la lumière des fenêtres suit le soleil ; l'occlusion reste, un peu plus douce la nuit
export function setBakeDay(day) {
  for (const m of bakedMats) { m.lightMapIntensity = 1.1 * day; m.aoMapIntensity = 0.75 + 0.25 * day; }
}

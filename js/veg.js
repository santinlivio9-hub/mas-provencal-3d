// Herbe en relief au vent, près du joueur (les autres végétaux sont dans garden.js)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function rnd(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// ---------- herbe en relief : touffes instanciées autour du joueur, balancement au vent dans le shader ----------
export function createGrass(parent, { region, exclude, spacing = 0.22, radius = 9, max = 5200 }) {
  // touffe rase : 10 brins fins de 4 à 10 cm, à peine courbés
  const r = rnd(7), parts = [];
  const base = new THREE.Color(0x566e32), tip = new THREE.Color(0x98ab5c);
  for (let i = 0; i < 10; i++) {
    const a = r() * Math.PI * 2, h = 0.04 + r() * 0.06, w = 0.007 + r() * 0.004, bend = 0.008 + r() * 0.03, off = 0.02 + r() * 0.1, pos = [], col = [];
    const mid = base.clone().lerp(tip, 0.5), P0 = [[0, 0, -w / 2, base], [0, 0, w / 2, base], [bend * 0.4, h * 0.6, w * 0.38, mid], [bend * 0.4, h * 0.6, -w * 0.38, mid], [bend, h, 0, tip]];
    for (const k of [0, 1, 2, 0, 2, 3, 3, 2, 4]) { const [x, y, z, c] = P0[k]; pos.push(x, y, z); col.push(c.r, c.g, c.b); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length / 3).fill([0, 1, 0]).flat(), 3));
    g.rotateY(a); g.translate(Math.cos(a * 3.1) * off, 0, Math.sin(a * 3.1) * off);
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

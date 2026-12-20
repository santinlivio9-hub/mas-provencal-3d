// Éclairage intérieur précalculé dans Blender (Cycles) : une lightmap par pièce, deux jeux (jour 15 h, soir 21 h).
// Ce module fait deux choses, à l'identique à l'export (tools/bake) et dans le site :
//  1. un second jeu d'UV (uv1) sans recouvrement par pièce : sol (quart haut gauche), plafond (quart haut droit),
//     murs déroulés par bandes (moitié basse) ; faces arrière des murs envoyées dans une bande morte ;
//  2. le chargement des KTX2 et un correctif de shader : sur une surface « précalculée », la lumière diffuse vient
//     uniquement de la carte (soleil, ciel, rebonds, lampes) ; reflets et lumière spéculaire restent en temps réel.
// Codage : texel = sqrt(E / RANGE), E = éclairement Three.js (π · valeur Blender · gain d'exposition de la pièce). Décodage : t² · RANGE.
import * as THREE from 'three';

export const LM = {
  on: { value: 0 },                       // 0 tant que les cartes ne sont pas chargées (repli : éclairage temps réel)
  w: { value: new THREE.Vector2(1, 0) },  // poids jour / soir
  ok: false, rooms: {}, mats: [], bytes: 0, ms: 0, err: null, manifest: null,
};
const WHITE = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
WHITE.channel = 1; WHITE.needsUpdate = true;

const DEAD = 0.012;                       // bande morte (faces arrière, invisibles)
export const lmSize = r => (r.r[2] - r.r[0]) * (r.r[3] - r.r[1]) > 15 ? 1024 : 512;

function wallHeight(r, under, LVZ) {
  const base = LVZ[r.lv];
  return Math.max(2.5, r.top === 'main' ? under(6) - base + 0.2 : r.top === 'garage' ? 5 : r.top === 'gym' ? 4.2 : r.top === 'vault' ? 1.4 : 2.85);
}
// disposition des murs : 1, 2 ou 4 bandes, chaque côté entier dans une bande (les coins ne sont jamais coupés)
export function roomLayout(r, under, LVZ) {
  const [x0, y0, x1, y1] = r.r, W = x1 - x0, H = y1 - y0, S = lmSize(r), pad = 3 / S, Hmax = wallHeight(r, under, LVZ);
  const len = { S: W, E: H, N: W, W: H };
  let best = null;
  for (const rows of [[['S', 'E', 'N', 'W']], [['S', 'E'], ['N', 'W']], [['S'], ['E'], ['N'], ['W']]]) {
    const rowLen = Math.max(...rows.map(e => e.reduce((a, k) => a + len[k], 0)));
    const ph = 1 / rowLen, pv = (0.5 - DEAD) / rows.length / Hmax;      // texels par mètre (horizontal, vertical)
    const score = Math.abs(Math.log(ph / pv));
    if (!best || score < best.score) best = { rows, rowLen, score };
  }
  const slot = {};
  best.rows.forEach((row, i) => {
    let off = 0;
    for (const k of row) { slot[k] = { row: i, off }; off += len[k]; }
  });
  return { S, pad, Hmax, base: LVZ[r.lv], W, H, len, rows: best.rows.length, rowLen: best.rowLen, slot };
}
function floorUV(L, r, x, y, ceil) {
  const [x0, y0] = r.r, u0 = ceil ? 0.5 : 0;
  return [u0 + L.pad + (0.5 - 2 * L.pad) * THREE.MathUtils.clamp((x - x0) / L.W, 0, 1), 0.5 + L.pad + (0.5 - 2 * L.pad) * THREE.MathUtils.clamp((y - y0) / L.H, 0, 1)];
}
function wallUV(L, r, edge, x, y, h) {
  const [x0, y0, x1, y1] = r.r;
  let s = edge === 'S' ? x - x0 : edge === 'E' ? y - y0 : edge === 'N' ? x1 - x : y1 - y;
  s = THREE.MathUtils.clamp(s, 0, L.len[edge]);
  const sl = L.slot[edge], bh = (0.5 - DEAD) / L.rows, v0 = DEAD + sl.row * bh;
  return [L.pad + (1 - 2 * L.pad) * (sl.off + s) / L.rowLen, v0 + L.pad + (bh - 2 * L.pad) * THREE.MathUtils.clamp(h / L.Hmax, 0, 1)];
}
const INWARD = { S: [0, 1], N: [0, -1], W: [1, 0], E: [-1, 0] };

// Prépare uv1 et les matériaux de chaque pièce ; renvoie la liste des surfaces précalculées (pour l'export).
export function prepareLightmaps({ ROOMS, LVZ, under, MAT }) {
  const targets = [], v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (const r of ROOMS) {
    const L = r.lmLayout = roomLayout(r, under, LVZ), mats = new Set(), meshes = [];
    const use = (m, mesh, kind) => { if (!mats.has(m)) { mats.add(m); patch(m); } meshes.push(mesh); targets.push({ room: r.id, mesh, kind }); };
    // plafonds plats : un matériau propre à la pièce
    r.gCeil.updateMatrixWorld(true);
    for (const cm of r.gCeil.children) {
      if (!cm.isMesh || (cm.material !== MAT.plasterCeil && cm.material !== MAT.ceilWood)) continue;
      cm.material = cm.material.clone();
      setUV1(cm, (p) => floorUV(L, r, p.x, -p.z, true));
      use(cm.material, cm, 'ceil');
    }
    for (const grp of [r.g, r.gUp]) {
      grp.updateMatrixWorld(true);
      for (const m of grp.children) {
        if (!m.isMesh) continue;
        const mm = Array.isArray(m.material) ? m.material[0] : m.material;
        if (mm === r.mats.floor) { setUV1(m, p => floorUV(L, r, p.x, -p.z, false)); use(mm, m, 'floor'); continue; }
        if (mm !== r.mats.wall) continue;
        if (m.geometry.index) m.geometry = m.geometry.toNonIndexed();
        const pos = m.geometry.attributes.position;
        let ax = Infinity, bx = -Infinity, ay = Infinity, by = -Infinity;
        for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); ax = Math.min(ax, v.x); bx = Math.max(bx, v.x); ay = Math.min(ay, -v.z); by = Math.max(by, -v.z); }
        const [x0, y0, x1, y1] = r.r, my = (ay + by) / 2, mx = (ax + bx) / 2;
        const edge = bx - ax >= by - ay ? (Math.abs(my - y0) < Math.abs(my - y1) ? 'S' : 'N') : (Math.abs(mx - x0) < Math.abs(mx - x1) ? 'W' : 'E');
        const inw = INWARD[edge], uv1 = new Float32Array(pos.count * 2);
        for (let t = 0; t < pos.count; t += 3) {
          a.fromBufferAttribute(pos, t).applyMatrix4(m.matrixWorld); b.fromBufferAttribute(pos, t + 1).applyMatrix4(m.matrixWorld); c.fromBufferAttribute(pos, t + 2).applyMatrix4(m.matrixWorld);
          const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();     // normale (repère Three)
          const back = n.x * inw[0] + (-n.z) * inw[1] < -0.5;
          for (let k = 0; k < 3; k++) {
            const p = k === 0 ? a : k === 1 ? b : c, i = t + k;
            if (back) { uv1[i * 2] = 0.5; uv1[i * 2 + 1] = DEAD * 0.4; continue; }
            const [uu, vv] = wallUV(L, r, edge, p.x, -p.z, p.y - L.base);
            uv1[i * 2] = uu; uv1[i * 2 + 1] = vv;
          }
        }
        m.geometry.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
        use(mm, m, 'wall');
      }
    }
    r.lm = { mats: [...mats], meshes };
    LM.mats.push(...mats);
  }
  return targets;
}
function setUV1(mesh, f) {
  const g = mesh.geometry, pos = g.attributes.position, uv1 = new Float32Array(pos.count * 2), p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld); const [a, b] = f(p); uv1[i * 2] = a; uv1[i * 2 + 1] = b; }
  g.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
}

// remplacement par expressions régulières (indépendant des tabulations du morceau d'origine)
const CHUNK = THREE.ShaderChunk.lights_fragment_maps
  .replace(/vec4 lightMapTexel = texture2D\( lightMap, vLightMapUv \);[\s\S]*?irradiance \+= lightMapIrradiance;/,
    `if ( uLmOn > 0.5 ) {
			vec3 lmD = texture2D( lightMap, vLightMapUv ).rgb, lmE = texture2D( uLmEve, vLightMapUv ).rgb;
			irradiance = ( lmD * lmD * uLmW.x + lmE * lmE * uLmW.y ) * lightMapIntensity;
		}`)
  .replace(/iblIrradiance \+= getIBLIrradiance\( geometryNormal \);/, 'iblIrradiance += getIBLIrradiance( geometryNormal ) * ( 1.0 - uLmOn );');
if (!CHUNK.includes('uLmOn > 0.5') || !CHUNK.includes('1.0 - uLmOn')) console.warn('lightmap : morceau de shader inattendu');

function patch(m) {
  m.lightMap = WHITE; m.lightMapIntensity = 1;
  m.aoMap = null;
  m.userData.lmEve = { value: WHITE };
  m.onBeforeCompile = sh => {
    sh.uniforms.uLmOn = LM.on; sh.uniforms.uLmW = LM.w; sh.uniforms.uLmEve = m.userData.lmEve;
    sh.fragmentShader = 'uniform float uLmOn;\nuniform vec2 uLmW;\nuniform sampler2D uLmEve;\n' + sh.fragmentShader
      .replace('#include <lights_fragment_maps>', CHUNK)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n\treflectedLight.directDiffuse *= 1.0 - uLmOn;');
  };
  m.customProgramCacheKey = () => 'lm';
  m.needsUpdate = true;
}

// Charge assets/lightmaps (manifest + KTX2). Résout à true si tout est chargé ; sinon le repli reste actif.
export async function loadLightmaps(ROOMS, loader, base = 'assets/lightmaps/', onProg) {
  const t0 = performance.now();
  try {
    if (!loader) throw new Error('KTX2 indisponible');
    const man = await (await fetch(base + 'manifest.json')).json();
    LM.manifest = man; LM.bytes = man.bytes || 0;
    const list = ROOMS.filter(r => man.rooms[r.id] && r.lm?.mats.length);
    let done = 0;
    const one = async (file) => {
      const tex = await loader.loadAsync(base + file);
      tex.channel = 1; tex.colorSpace = THREE.NoColorSpace; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = 4; tex.needsUpdate = true;
      return tex;
    };
    await Promise.all(list.map(async r => {
      const e = man.rooms[r.id];
      const [day, eve] = await Promise.all([one(e.day), one(e.eve)]);
      LM.rooms[r.id] = { day, eve, typ: e.typ };
      done++; onProg?.(done / list.length);
    }));
    const K = man.range;                      // texel² · range = éclairement Three.js (gain de la pièce inclus)
    for (const r of list) {
      const t = LM.rooms[r.id];
      for (const m of r.lm.mats) { m.lightMap = t.day; m.userData.lmEve.value = t.eve; m.lightMapIntensity = K * (man.gain ?? 1); }
      // leur lumière directe est remplacée par la carte : inutile d'y lire la carte d'ombres (gain par pixel, sans effet visible)
      for (const mesh of r.lm.meshes) mesh.receiveShadow = false;
    }
    LM.ok = true; LM.on.value = 1;
  } catch (e) {
    LM.err = String(e?.message || e); console.warn('Lightmaps indisponibles, éclairage temps réel conservé :', LM.err);
  }
  LM.ms = performance.now() - t0;
  return LM.ok;
}
// day : 1 en plein jour, 0 la nuit ; lit : lampes allumées (0..1)
export function setLightmapTime(day, lit) {
  LM.w.value.set(day, (1 - day) * (0.25 + 0.75 * lit));
}

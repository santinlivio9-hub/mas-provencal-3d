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
// disposition des murs : 1, 2 ou 4 bandes, chaque côté entier dans une bande (un mur continu n'est jamais coupé) ;
// 8 texels vides entre deux îlots (côtés, bandes, quarts sol/plafond), comblés par dilatation à la cuisson :
// le filtrage bilinéaire ne mélange plus la lumière d'un mur avec celle du mur voisin ou du sol
const GAP = 8;
export function roomLayout(r, under, LVZ) {
  const [x0, y0, x1, y1] = r.r, W = x1 - x0, H = y1 - y0, S = lmSize(r), pad = (GAP / 2) / S, gap = GAP / S, Hmax = wallHeight(r, under, LVZ);
  const len = { S: W, E: H, N: W, W: H };
  let best = null;
  for (const rows of [[['S', 'E', 'N', 'W']], [['S', 'E'], ['N', 'W']], [['S'], ['E'], ['N'], ['W']]]) {
    const rowLen = Math.max(...rows.map(e => e.reduce((a, k) => a + len[k], 0)));
    const n = Math.max(...rows.map(e => e.length));
    const ph = (1 - 2 * pad - (n - 1) * gap) / rowLen, pv = ((0.5 - DEAD - (rows.length - 1) * gap) / rows.length - 2 * pad) / Hmax;   // texels par mètre

    const score = Math.abs(Math.log(ph / pv));
    if (!best || score < best.score) best = { rows, rowLen, score };
  }
  const slot = {};
  const n = Math.max(...best.rows.map(e => e.length));
  const kU = (1 - 2 * pad - (n - 1) * gap) / best.rowLen;              // UV par mètre le long des murs (même échelle pour toutes les bandes)
  best.rows.forEach((row, i) => {
    let u = pad;
    for (const k of row) { slot[k] = { row: i, u0: u }; u += len[k] * kU + gap; }
  });
  return { S, pad, gap, kU, Hmax, base: LVZ[r.lv], W, H, len, rows: best.rows.length, rowLen: best.rowLen, slot };
}
function floorUV(L, r, x, y, ceil) {
  const [x0, y0] = r.r, u0 = ceil ? 0.5 : 0;
  return [u0 + L.pad + (0.5 - 2 * L.pad) * THREE.MathUtils.clamp((x - x0) / L.W, 0, 1), 0.5 + L.pad + (0.5 - 2 * L.pad) * THREE.MathUtils.clamp((y - y0) / L.H, 0, 1)];
}
function wallUV(L, r, edge, x, y, h) {
  const [x0, y0, x1, y1] = r.r;
  let s = edge === 'S' ? x - x0 : edge === 'E' ? y - y0 : edge === 'N' ? x1 - x : y1 - y;
  s = THREE.MathUtils.clamp(s, 0, L.len[edge]);
  const sl = L.slot[edge], bh = (0.5 - DEAD - (L.rows - 1) * L.gap) / L.rows, v0 = DEAD + sl.row * (bh + L.gap);
  return [sl.u0 + L.kU * s, v0 + L.pad + (bh - 2 * L.pad) * THREE.MathUtils.clamp(h / L.Hmax, 0, 1)];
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
        if (mm !== r.mats.wall && mm !== r.mats.wallA && mm !== r.mats.wallS) continue;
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
            // tableaux et voussures (épaisseur du mur) : on lit la lumière 7 cm à l'intérieur du mur, pas sur l'arête du
            // trou où les texels sont à moitié vides (encadrements « déchiquetés »)
            const side = Math.abs(n.x * inw[0] - n.z * inw[1]) < 0.5 ? 0.07 : 0;
            const [uu, vv] = wallUV(L, r, edge, p.x - n.x * side, -(p.z - n.z * side), p.y - n.y * side - L.base);
            uv1[i * 2] = uu; uv1[i * 2 + 1] = vv;
          }
        }
        m.geometry.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
        use(mm, m, 'wall' + edge);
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
			lmD *= lmD * lightMapIntensity; lmE *= lmE * lightMapIntensity;
			// jour : teinte presque neutre (même blanc dans toutes les pièces) ; taches très sombres (texels enfermés derrière
			// un meuble ou une hotte) remontées en douceur vers un plancher proportionnel à la lumière typique de la pièce
			lmD = mix( vec3( dot( lmD, vec3( 0.2126, 0.7152, 0.0722 ) ) ), lmD, 0.35 ) * vec3( 1.045, 1.0, 0.90 );
			vec2 lmL = vec2( dot( lmD, vec3( 0.2126, 0.7152, 0.0722 ) ), dot( lmE, vec3( 0.2126, 0.7152, 0.0722 ) ) );
			vec2 lmF = sqrt( lmL * lmL + uLmFloor * uLmFloor ) * uLmNorm;
			lmD = ( lmD + 1e-3 ) * lmF.x / ( lmL.x + 1e-3 ); lmE = ( lmE + 1e-3 ) * lmF.y / ( lmL.y + 1e-3 );
			irradiance = lmD * uLmW.x + lmE * uLmW.y;
		}`)
  .replace(/iblIrradiance \+= getIBLIrradiance\( geometryNormal \);/, 'iblIrradiance += getIBLIrradiance( geometryNormal ) * ( 1.0 - uLmOn );');
if (!CHUNK.includes('uLmOn > 0.5') || !CHUNK.includes('1.0 - uLmOn')) console.warn('lightmap : morceau de shader inattendu');

function patch(m) {
  m.lightMap = WHITE; m.lightMapIntensity = 1;
  m.aoMap = null;
  m.userData.lmEve = { value: WHITE }; m.userData.lmFloor = { value: new THREE.Vector2() }; m.userData.lmNorm = { value: 1 };
  m.onBeforeCompile = sh => {
    sh.uniforms.uLmOn = LM.on; sh.uniforms.uLmW = LM.w; sh.uniforms.uLmEve = m.userData.lmEve; sh.uniforms.uLmFloor = m.userData.lmFloor; sh.uniforms.uLmNorm = m.userData.lmNorm;
    sh.fragmentShader = 'uniform float uLmOn;\nuniform vec2 uLmW;\nuniform sampler2D uLmEve;\nuniform vec2 uLmFloor;\nuniform float uLmNorm;\n' + sh.fragmentShader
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
      // linéaire (pas sRGB), sans mipmaps : une mipmap mélangerait les îlots voisins en s'éloignant
      tex.channel = 1; tex.colorSpace = THREE.NoColorSpace; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false; tex.anisotropy = 1; tex.needsUpdate = true;
      return tex;
    };
    await Promise.all(list.map(async r => {
      const e = man.rooms[r.id];
      const [day, eve] = await Promise.all([one(e.day), one(e.eve)]);
      LM.rooms[r.id] = { day, eve, typ: e.typ, probe: e.probe };
      done++; onProg?.(done / list.length);
    }));
    const K = man.range;                      // texel² · range = éclairement Three.js (gain de la pièce inclus)
    for (const r of list) {
      const t = LM.rooms[r.id], fl = r.lv === -1 ? 0.2 : 0.5;      // plancher (part de la lumière typique) ; sous-sol : contrastes gardés
      for (const m of r.lm.mats) { m.lightMap = t.day; m.userData.lmEve.value = t.eve; m.userData.lmFloor.value.set(t.typ[0] * fl, t.typ[1] * fl); m.userData.lmNorm.value = 1 / Math.hypot(1, fl); m.lightMapIntensity = K * (man.gain ?? 1); }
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

// ---------- sonde de lumière par pièce (meubles et modèles, non précalculés) ----------
// Le précalcul relève l'éclairement moyen de chaque famille de surfaces : sol (lumière venue du haut), plafond (du bas),
// murs (de la direction opposée à leur face). On en tire une harmonique sphérique d'ordre 1 :
// E(n) = a + b·n, avec a = moyenne des directions opposées et b = demi-différence (repère Three : x est, y haut, z sud).
// Three : E(n) = c0·0,886227 + 1,023328·(c1·y + c2·z + c3·x).
export const PROBE = new THREE.LightProbe(undefined, 0);
const pv = { up: new THREE.Color(), dn: new THREE.Color(), px: new THREE.Color(), nx: new THREE.Color(), pz: new THREE.Color(), nz: new THREE.Color() };
const tmpC = new THREE.Color();
function avgOf(p, keys, out) {
  out.setRGB(0, 0, 0); let n = 0;
  for (const k of keys) if (p[k]) { out.r += p[k][0]; out.g += p[k][1]; out.b += p[k][2]; n++; }
  return n ? out.multiplyScalar(1 / n) : null;
}
// Une surface de normale n reçoit E(n) : sol -> E(+y), plafond -> E(-y), mur ouest (face à l'est) -> E(+x),
// mur est -> E(-x), mur sud (face au nord = -z Three) -> E(-z), mur nord -> E(+z).
export function probeFor(rid, out = PROBE) {
  const P = LM.rooms[rid]?.probe; if (!P) return false;
  const wd = LM.w.value.x, we = LM.w.value.y;
  const mix = (keys, c) => {
    c.setRGB(0, 0, 0); let ok = false;
    [[P[0], wd], [P[1], we]].forEach(([p, w]) => { if (p && avgOf(p, keys, tmpC)) { c.r += tmpC.r * w; c.g += tmpC.g * w; c.b += tmpC.b * w; ok = true; } });
    return ok;
  };
  const has = { up: mix(['floor'], pv.up), dn: mix(['ceil'], pv.dn), px: mix(['wallW'], pv.px), nx: mix(['wallE'], pv.nx), pz: mix(['wallN'], pv.pz), nz: mix(['wallS'], pv.nz) };
  // côté sans mur précalculé (pièce ouverte) : moyenne des murs présents ; sans plafond : moyenne des murs
  const walls = ['px', 'nx', 'pz', 'nz'].filter(k => has[k]);
  if (!walls.length && !has.up) return false;
  const wm = new THREE.Color(); walls.forEach(k => wm.add(pv[k])); if (walls.length) wm.multiplyScalar(1 / walls.length); else wm.copy(pv.up).multiplyScalar(0.5);
  for (const k of ['px', 'nx', 'pz', 'nz', 'dn']) if (!has[k]) pv[k].copy(wm);
  if (!has.up) pv.up.copy(wm);
  // passages étroits éclairés par un seul bout (escalier de cave, sas) : une seule direction concentrait toute la lumière
  // (faces brûlées d'un côté, noires de l'autre). On borne l'écart entre directions.
  if (rid === 'escalier' || rid === 'sas') for (const k of ['px', 'nx', 'pz', 'nz', 'dn', 'up']) { const l = Math.max(pv[k].r, pv[k].g, pv[k].b, 1e-4); if (l > 1.5) pv[k].multiplyScalar(1.5 / l); else if (l < 0.7) pv[k].setRGB(0.7, 0.66, 0.6); }
  const c = out.sh.coefficients, K0 = 0.886227, K1 = 1.023328;
  const a = new THREE.Color().add(pv.up).add(pv.dn).add(pv.px).add(pv.nx).add(pv.pz).add(pv.nz).multiplyScalar(1 / 6);
  c[0].set(a.r / K0, a.g / K0, a.b / K0);
  c[1].set((pv.up.r - pv.dn.r) / 2 / K1, (pv.up.g - pv.dn.g) / 2 / K1, (pv.up.b - pv.dn.b) / 2 / K1);
  c[2].set((pv.pz.r - pv.nz.r) / 2 / K1, (pv.pz.g - pv.nz.g) / 2 / K1, (pv.pz.b - pv.nz.b) / 2 / K1);
  c[3].set((pv.px.r - pv.nx.r) / 2 / K1, (pv.px.g - pv.nx.g) / 2 / K1, (pv.px.b - pv.nx.b) / 2 / K1);
  for (let i = 4; i < 9; i++) c[i].set(0, 0, 0);
  return true;
}

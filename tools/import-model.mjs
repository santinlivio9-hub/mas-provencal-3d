// Import d'un modèle glTF brut (Poly Haven, assets/import/…) vers assets/models/ktx2/<nom>.glb : fusion par matériau,
// simplification à un nombre de triangles maximal, textures réduites puis compressées (KTX2), géométrie meshopt.
// Usage : node import-model.mjs <entrée.gltf|glb> <nom> <triangles max> [taille textures] [recette] [sortie]
//   recette « pick:<regex> » : ne garde que les nœuds dont le nom correspond, recentrés ; « touffe:<rayon> » : regroupe les variantes en touffe
//   recette « coupe » : voiture CarConcept repeinte (noir verni), sans plaque, logo ni texture
// Prérequis : npm install (tools/), toktx (KTX-Software 4.x) dans le PATH.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMaterialsClearcoat } from '@gltf-transform/extensions';
import { dedup, prune, flatten, join, weld, simplify, unpartition, center } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path'; import fs from 'node:fs'; import os from 'node:os';
import sharp from 'sharp';
const [,, src, name, maxTri, texSize = '512', recipe = '', out] = process.argv;
const HERE = path.dirname(fileURLToPath(import.meta.url)), DST = out || path.join(HERE, '..', 'assets', 'models', 'ktx2', name + '.glb');
const GT = path.join(HERE, 'node_modules', '.bin', 'gltf-transform');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), doc = await io.read(src), root = doc.getRoot();
const count = () => { let n = 0; for (const nd of root.listNodes()) for (const p of nd.getMesh()?.listPrimitives() || []) n += (p.getIndices()?.getCount() || p.getAttribute('POSITION').getCount()) / 3; return Math.round(n); };
for (const m of root.listMaterials()) for (const e of m.listExtensions()) if (!/clearcoat/.test(e.extensionName)) e.dispose();
for (const e of root.listExtensionsUsed()) if (/variants|transmission|iridescence|volume/.test(e.extensionName)) e.dispose();
if (recipe === 'coupe') {
  const cc = doc.createExtension(KHRMaterialsClearcoat), M = {};
  const mk = (k, col, metal, rough, o = {}) => M[k] || (M[k] = (() => { const m = doc.createMaterial(k).setBaseColorFactor([...col, o.a ?? 1]).setMetallicFactor(metal).setRoughnessFactor(rough); if (o.a) m.setAlphaMode('BLEND'); if (o.cc) m.setExtension('KHR_materials_clearcoat', cc.createClearcoat().setClearcoatFactor(1).setClearcoatRoughnessFactor(0.04)); if (o.e) m.setEmissiveFactor(o.e); return m; })());
  const pick = (n, t) => /Paint 1/.test(t) ? mk('peinture', [0.006, 0.006, 0.008], 0.35, 0.3, { cc: 1 }) : /Paint 2/.test(t) ? mk('carbone', [0.012, 0.012, 0.013], 0.1, 0.45) : t === 'Glass' ? mk('vitre', [0.015, 0.018, 0.02], 0.1, 0.04, { a: 0.72 })
    : /Rim2|Disc/.test(t) ? mk('jante', [0.62, 0.62, 0.64], 1, 0.22) : /Rim1/.test(t) ? mk('jante2', [0.2, 0.2, 0.21], 1, 0.3) : /Brake$/.test(t) ? mk('etrier', [0.35, 0.02, 0.02], 0.2, 0.4) : /Tire/.test(t) ? mk('pneu', [0.012, 0.012, 0.012], 0, 0.9)
    : /Headlight/.test(t) ? mk('phare', [0.8, 0.82, 0.85], 0.1, 0.1) : /Brakelight|Signal/.test(t) ? mk('feu', [0.4, 0.01, 0.01], 0, 0.2) : /Mirror|Hardware/.test(t) ? mk('chrome', [0.6, 0.6, 0.62], 1, 0.12) : /Interior/.test(t) ? mk('cuir', [0.03, 0.026, 0.024], 0, 0.7) : mk('noir', [0.01, 0.01, 0.01], 0, 0.6);
  for (const nd of root.listNodes()) { const me = nd.getMesh(); if (!me) continue; const n = me.getName(); if (/License|Emblem|Pedal/.test(n)) { nd.setMesh(null); continue; } for (const p of me.listPrimitives()) { p.setMaterial(pick(n, p.getMaterial()?.getName() || '')); for (const s of p.listSemantics()) if (/TEXCOORD|TANGENT|COLOR/.test(s)) p.setAttribute(s, null); } }
}
if (recipe.startsWith('pick:')) { const re = new RegExp(recipe.slice(5)); for (const nd of root.listNodes()) if (nd.getMesh() && !re.test(nd.getName())) nd.dispose(); }
if (recipe.startsWith('touffe:')) { const R = +recipe.slice(7), l = root.listNodes().filter(n => n.getMesh()); l.forEach((n, i) => { const a = i * 2.4; n.setTranslation([Math.cos(a) * R * (i ? 1 : 0.2), 0, Math.sin(a) * R * (i ? 1 : 0.2)]).setRotation([0, Math.sin(a / 2), 0, Math.cos(a / 2)]); }); }
if (/^(pick|touffe):/.test(recipe)) { await doc.transform(center({ pivot: 'below' })); }
await doc.transform(dedup(), prune(), flatten(), join({ keepNamed: false }), weld());
const n0 = count(), r = +maxTri / n0;
if (r < 1) { await MeshoptSimplifier.ready; for (const e of [0.002, 0.008, 0.03, 0.1]) { const c = count(); if (c <= +maxTri * 1.02) break; await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: +maxTri / c, error: e })); } }
await doc.transform(prune(), unpartition());
// textures : taille maximale (moitié pour les normales et la rugosité), couleur moyenne notée pour le précalcul Blender
for (const m of root.listMaterials()) { const t = m.getBaseColorTexture(); if (t) { const s = await sharp(t.getImage()).removeAlpha().resize(1, 1, { fit: 'fill' }).raw().toBuffer(); m.setExtras({ ...m.getExtras(), avg: [s[0], s[1], s[2]] }); } }
const col = new Set(root.listMaterials().map(m => m.getBaseColorTexture()));
for (const t of root.listTextures()) { const s = col.has(t) ? +texSize : Math.max(256, +texSize / 2); t.setImage(new Uint8Array(await sharp(t.getImage()).resize(s, s, { fit: 'fill' }).png().toBuffer())).setMimeType('image/png').setURI(''); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'imp-')), f = k => path.join(tmp, k + '.glb'), gt = (...a) => execFileSync(GT, a, { stdio: ['ignore', 'ignore', 'inherit'] });
await io.write(f(0), doc); let cur = f(0);
if (root.listTextures().length) {
  if (root.listMaterials().some(m => m.getNormalTexture())) { gt('uastc', cur, f(1), '--slots', 'normalTexture', '--level', '2', '--rdo', '4', '--zstd', '20'); cur = f(1); }
  gt('etc1s', cur, f(2), '--slots', '!normalTexture', '--quality', '170'); cur = f(2);
}
gt('meshopt', cur, DST); fs.rmSync(tmp, { recursive: true });
console.log(`${name} : ${n0} -> ${count()} triangles, ${(fs.statSync(DST).size / 1024).toFixed(0)} Ko`);

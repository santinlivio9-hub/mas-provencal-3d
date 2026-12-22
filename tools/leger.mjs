// Version légère d'un modèle déjà compressé (textures KTX2 conservées telles quelles).
// Usage : node leger.mjs <nom> <nom de sortie> <triangles max> [part des feuilles gardées, ex. 0.35]
// Avec une part de feuilles : les cartes de feuillage sont éclaircies au hasard et agrandies d'autant (même masse visuelle).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { weld, simplify, prune, dequantize, reorder, quantize, unpartition } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
const [,, name, out, max, keep] = process.argv, D = new URL('../assets/models/ktx2/', import.meta.url).pathname;
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(D + name + '.glb'), root = doc.getRoot();
const prims = root.listMeshes().flatMap(m => m.listPrimitives()), tri = p => p.getIndices().getCount() / 3, count = () => Math.round(prims.reduce((s, p) => s + tri(p), 0));
const n0 = count(); await doc.transform(dequantize(), weld());
let fixed = 0;
if (keep) for (const p of prims) {
  if (!/leaves|leaf/.test(p.getMaterial()?.getName() || '')) continue;
  const I = p.getIndices(), P = p.getAttribute('POSITION'), par = Array.from({ length: P.getCount() }, (_, i) => i), f = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
  const A = I.getArray(); for (let i = 0; i < A.length; i += 3) { par[f(A[i])] = f(A[i + 1]); par[f(A[i + 1])] = f(A[i + 2]); }
  const C = new Map(), v = [0, 0, 0]; for (let i = 0; i < par.length; i++) { const r = f(i); (C.get(r) || C.set(r, []).get(r)).push(i); }
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, k = 1 / Math.sqrt(+keep) * 0.92, ok = new Set();
  for (const [r, L] of C) { if (rnd() > +keep) continue; ok.add(r); const c = [0, 0, 0]; for (const i of L) { P.getElement(i, v); for (let q = 0; q < 3; q++) c[q] += v[q] / L.length; } for (const i of L) { P.getElement(i, v); P.setElement(i, v.map((x, q) => c[q] + (x - c[q]) * k)); } }
  const B = []; for (let i = 0; i < A.length; i += 3) if (ok.has(f(A[i]))) B.push(A[i], A[i + 1], A[i + 2]);
  I.setArray(new Uint32Array(B)); p.__leaf = 1; fixed += B.length / 3; console.log('feuilles', C.size, '->', ok.size);
}
const others = prims.filter(p => !p.__leaf), rest = others.reduce((s, p) => s + tri(p), 0), ratio = Math.min(1, Math.max(200, max - fixed) / rest);
const { simplifyPrimitive } = await import('@gltf-transform/functions');
for (const p of others) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio, error: 0.02 });
const { compactPrimitive } = await import('@gltf-transform/functions'); for (const p of prims) compactPrimitive?.(p);
await doc.transform(prune(), reorder({ encoder: MeshoptEncoder }), quantize(), unpartition());
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(D + out + '.glb', doc);
const fs = await import('node:fs'); console.log(name, n0, '->', out, count(), 'triangles,', Math.round(fs.statSync(D + out + '.glb').size / 1024), 'Ko');

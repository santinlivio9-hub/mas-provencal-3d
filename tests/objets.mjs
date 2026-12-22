// Contrôle des objets, SANS RENDU : parcourt la scène construite par le site et liste
//   1. chaque modèle demandé mais absent, invisible ou avec 0 copie ;
//   2. chaque objet dont aucun morceau ne touche un support (sol, mur, plafond, charpente ou autre objet posé), à 2 cm près ;
//   3. chaque géométrie qui traverse le mur d'une pièce voisine ;
//   4. les faces superposées qui scintillent (même plan à 1,5 mm près, matériaux différents) ;
//   5. chaque chaise dont le dossier n'est pas du côté opposé à sa table ;
//   6. chaque jour de plus de 2 mm entre mur, chambranle et sol, autour de chaque ouverture (rayons tous les 1 mm).
// Lancer : python3 -m http.server 8000 (à la racine), puis : cd tests && npm install && node objets.mjs
// PARTIE=objets (contrôles 1 à 4) ou PARTIE=ouvertures (1, 5 et 6) : à lancer en parallèle pour aller plus vite
// Options : BASE=http://localhost:8000  DETAIL=1 (liste complète)  START=cave (pièce de départ, pour tester le chargement)
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://localhost:8000', START = process.env.START || 'cave';

// ---------- exceptions justifiées ----------
// motif « pièce:objet » (expression régulière) -> raison
const OK_FLOAT = [
  [/^garage:borne/, 'câble souple enroulé, tenu par la borne'],
];
const OK_CROSS = [
  [/^mezz:.*→salon|^salon:.*→mezz/, 'vide sur séjour : les deux pièces communiquent'],
];

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 200, height: 150 } });
const errors = [];
page.on('pageerror', e => errors.push('exception : ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console : ' + m.text()); });
await page.goto(BASE + '/?intro=0&lm=0&still=0');
await page.waitForFunction(() => window.__mas, null, { timeout: 200000 });
// départ dans une pièce éloignée : les autres pièces sont masquées pendant le chargement (cas qui perdait les chaises)
await page.evaluate(id => { __mas.teleport(__mas.ROOM[id]); }, START);
await page.waitForTimeout(600);
await page.evaluate(() => { __mas.DBG.pause = true; });
await page.waitForFunction(() => __mas.MODELS.done >= __mas.MODELS.total, null, { timeout: 200000 });
await page.waitForTimeout(300);
const PART = process.env.PARTIE || 'tout';
const res = await page.evaluate(async PART => {
  const T = await import('three'), H = await import('./js/house.js'), M = __mas.MODELS;
  const { ROOMS, ROOM, LVZ, under, inRect, OPENINGS, STAIRS } = H, out = { missing: [], floating: [], cross: [], zfight: [], seats: [], gaps: [], loin: [], nSeats: 0, nOpen: 0, n: 0 };
  __mas.showAll(); __mas.scene.traverse(o => { if (o.isLOD) { o.autoUpdate = false; for (const l of o.levels) l.object.visible = true; } });
  __mas.scene.updateMatrixWorld(true);
  const label = o => { let id = null, room = null; for (let q = o; q; q = q.parent) { if (q.userData.item) id = q.userData.item.id; if (q.name?.startsWith('meubles-')) room = q.name.slice(8); } return id || (room || 'dehors') + ':' + (o.userData.glb || o.name || o.material?.name || o.type); };
  const seen = o => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
  // ---------- 1. modèles ----------
  for (const e of M.errors) out.missing.push(`${e.name} : ${e.msg}`);
  const want = new Map();
  for (const a of M.asked) {
    if (a.inst) { want.set(a.name, (want.get(a.name) || 0) + 1); continue; }
    const m = a.g.children.find(c => c.userData.glb === a.name); let tri = 0;
    m?.traverse(c => { if (c.isMesh) tri += (c.geometry.index?.count || c.geometry.attributes.position.count) / 3; });
    if (!m) out.missing.push(`${label(a.g)} : ${a.name} absent`); else if (!tri || !seen(m)) out.missing.push(`${label(a.g)} : ${a.name} invisible`);
  }
  const got = new Map(); const per = new Map();
  __mas.scene.traverse(o => { if (o.isInstancedMesh && o.userData.inst) { const k = o.userData.instName, kk = k + '|' + o.geometry.uuid; per.set(kk, (per.get(kk) || 0) + (seen(o) ? o.count : 0)); got.set(k, per.get(kk)); } });
  for (const [k, n] of want) if ((got.get(k) || 0) !== n) out.missing.push(`${k} : ${got.get(k) || 0} copie(s) au lieu de ${n}`);
  // un maillage à squelette cloné reste à l'origine du monde : il doit être figé au chargement (models.js)
  __mas.scene.traverse(o => { if (o.isSkinnedMesh) out.missing.push(`${label(o)} : ${o.name} encore à squelette`); });
  // ---------- triangles en repère monde ----------
  const V = new T.Vector3(), I4 = new T.Matrix4();
  const tris = (o, f) => {
    const g = o.geometry, p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, N = o.isInstancedMesh ? o.count : 1, mat = Array.isArray(o.material) ? o.material[0] : o.material;
    for (let k = 0; k < N; k++) {
      const W = I4.copy(o.matrixWorld); if (o.isInstancedMesh) { const L = new T.Matrix4(); o.getMatrixAt(k, L); W.multiply(L); }
      const P = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i).applyMatrix4(W); P[i * 3] = V.x; P[i * 3 + 1] = V.y; P[i * 3 + 2] = V.z; }
      f(P, ix ? ix.array : null, n, mat, k);
    }
  };
  if (PART !== 'ouvertures') {
  // ---------- 2. morceaux posés ----------
  const CELL = 0.02, key = (a, b, c) => (a + 4096) * 67108864 + (b + 4096) * 8192 + (c + 4096);
  // échantillonne un triangle à pas ≤ 2 cm
  const sample = (P, a, b, c, f) => {
    const ax = P[a], ay = P[a + 1], az = P[a + 2], ux = P[b] - ax, uy = P[b + 1] - ay, uz = P[b + 2] - az, vx = P[c] - ax, vy = P[c + 1] - ay, vz = P[c + 2] - az;
    const L = Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(ux - vx, uy - vy, uz - vz)), n = Math.min(400, Math.max(1, Math.ceil(L / 0.018)));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const s = i / n, t = j / n; f(ax + ux * s + vx * t, ay + uy * s + vy * t, az + uz * s + vz * t); }
  };
  const TOPF = r => r.top === 'c28' ? () => 2.8 : r.top === 'cb' ? () => -0.3 : r.top === 'main' ? (x, y) => under(y) : r.top === 'garage' ? (x, y) => 3 + (6 - Math.abs(y - 6)) * 0.3333 : r.top === 'gym' ? x => 3.8 - (x - 24) * 0.8 / 7 : (x, y) => -1.6 + Math.sqrt(Math.max(0, 1.69 - (y - 10.7) ** 2));
  // charpente (poutres, chevrons, fermes) : points d'appui possibles des suspensions
  for (const r of ROOMS) {
    const base = LVZ[r.lv], top = TOPF(r), [x0, y0, x1, y1] = r.r, cells = new Map(), comps = [];
    const objs = []; r.fg.traverse(o => { if (o.isMesh && o.geometry?.attributes.position && seen(o) && o.name !== 'ombres-contact' && (!o.isInstancedMesh || o.count)) objs.push(o); });
    // un modèle importé (ou une copie instanciée) compte pour un seul morceau : ses feuilles et vis ne sont pas des objets
    const whole = new Map();
    for (const o of objs) tris(o, (P, ix, n, mat, k) => {
      let gl = null; for (let q = o; q; q = q.parent) if (q.userData.glb) gl = q.uuid;
      if (o.userData.inst) gl = o.parent.uuid + o.userData.inst + '#' + k;
      const nv = P.length / 3, par = new Int32Array(nv).map((_, i) => i), find = i => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
      const w = new Map(); for (let i = 0; i < nv; i++) { const q = Math.round(P[i * 3] * 2000) + ',' + Math.round(P[i * 3 + 1] * 2000) + ',' + Math.round(P[i * 3 + 2] * 2000); if (w.has(q)) par[i] = w.get(q); else w.set(q, i); }
      for (let t = 0; t < n; t += 3) { const a = find(ix ? ix[t] : t), b = find(ix ? ix[t + 1] : t + 1), c = find(ix ? ix[t + 2] : t + 2); par[b] = a; par[find(c)] = find(a); }
      const cm = new Map();
      for (let t = 0; t < n; t += 3) {
        const a = ix ? ix[t] : t, b = ix ? ix[t + 1] : t + 1, c = ix ? ix[t + 2] : t + 2, root = gl ? 0 : find(a);
        let C = gl ? whole.get(gl) : cm.get(root); if (!C) { C = { id: comps.length, o, k, ok: false, bb: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], adj: new Set() }; gl ? whole.set(gl, C) : cm.set(root, C); comps.push(C); }
        let last = -1;
        sample(P, a * 3, b * 3, c * 3, (x, y, z) => {
          const B = C.bb; if (x < B[0]) B[0] = x; if (y < B[1]) B[1] = y; if (z < B[2]) B[2] = z; if (x > B[3]) B[3] = x; if (y > B[4]) B[4] = y; if (z > B[5]) B[5] = z;
          const kk = key(Math.floor(x / CELL), Math.floor(y / CELL), Math.floor(z / CELL)); if (kk === last) return; last = kk;
          const e = cells.get(kk); if (e === undefined) cells.set(kk, C.id); else if (typeof e === 'number') { if (e !== C.id) cells.set(kk, new Set([e, C.id])); } else e.add(C.id);
          const py = -z; if (!C.ok && ((r.id === 'salon' && y > 5.38 && [9.6, 12.5, 15.4].some(a => Math.abs(x - a) < 0.12)) /* entraits des fermes */ || y < base + 0.022 || Math.min(x - x0, x1 - x, py - y0, y1 - py) < 0.13 || y > top(x, py) - (r.top === 'c28' || r.top === 'cb' ? 0.225 : 0.36))) C.ok = true;
        });
      }
    });
    out.n += comps.length;
    // contacts entre morceaux : même cellule de 2 cm ou cellule voisine
    const D = [1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 1, 0, 1, -1, 0, 1, 0, 1, 1, 0, -1, 0, 1, 1, 0, 1, -1];
    const link = (a, b) => { if (a !== b) { comps[a].adj.add(b); comps[b].adj.add(a); } };
    const each = (e, f) => typeof e === 'number' ? f(e) : e.forEach(f);
    for (const [kk, e] of cells) {
      if (typeof e !== 'number') { const l = [...e]; for (let i = 1; i < l.length; i++) link(l[0], l[i]); }
      for (let d = 0; d < D.length; d += 3) { const q = cells.get(kk + D[d] * 67108864 + D[d + 1] * 8192 + D[d + 2]); if (q !== undefined && q !== e) each(e, a => each(q, b => link(a, b))); }
    }
    // surfaces de la maison hors murs droits (escaliers, voûte) : appuis de l'escalier de cave et du hall
    const st = comps.filter(c => c.ok); while (st.length) { const c = st.pop(); for (const j of c.adj) if (!comps[j].ok) { comps[j].ok = true; st.push(comps[j]); } }
    const fl = new Map();
    for (const c of comps) if (!c.ok) { const l = label(c.o), e = fl.get(l) || { n: 0, low: 1e9, at: null, mat: new Set() }; e.n++; e.mat.add((Array.isArray(c.o.material) ? c.o.material[0] : c.o.material).name || c.o.material.type); if (c.bb[1] < e.low) { e.low = c.bb[1]; e.at = [(c.bb[0] + c.bb[3]) / 2, -(c.bb[2] + c.bb[5]) / 2, c.bb[1] - base].map(v => +v.toFixed(2)); } fl.set(l, e); }
    for (const [l, e] of fl) out.floating.push({ l, t: `${l} : ${e.n} morceau(x) sans appui, le plus bas à ${(e.low - base).toFixed(2)} m du sol en ${e.at}` });
  }
  // ---------- 3. traversées de murs ----------
  const vol = (r, x, y, z, m) => inRect(r.r, x, y, -m) && z > LVZ[r.lv] + 0.12 && z < TOPF(r)(x, y) - 0.42;
  const pit = (x, y) => x > 9.7 && x < 11.1 && y > 7.4 && y < 11.5;
  const test = (o, own, name) => { const hit = new Map(); tris(o, (P, ix, n) => { for (let t = 0; t < n; t += 3) sample4(P, (ix ? ix[t] : t) * 3, (ix ? ix[t + 1] : t + 1) * 3, (ix ? ix[t + 2] : t + 2) * 3, (x, y, z) => { if (pit(x, -z)) return; for (const r of ROOMS) if (r !== own && vol(r, x, -z, y, 0.16)) { const e = hit.get(r.id) || { n: 0, p: null }; e.n++; e.p = e.p || [x, -z, y].map(v => +v.toFixed(2)); hit.set(r.id, e); } }); }); for (const [id, e] of hit) out.cross.push({ l: `${name}→${id}`, t: `${name} entre dans « ${ROOM[id].n} » (${e.n} points, ex. ${e.p})` }); };
  const sample4 = (P, a, b, c, f) => { const L = Math.max(Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]), Math.hypot(P[a] - P[c], P[a + 1] - P[c + 1], P[a + 2] - P[c + 2])), n = Math.min(60, Math.max(1, Math.ceil(L / 0.12))); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const s = i / n, t = j / n, u = 1 - s - t; f(P[a] * u + P[b] * s + P[c] * t, P[a + 1] * u + P[b + 1] * s + P[c + 1] * t, P[a + 2] * u + P[b + 2] * s + P[c + 2] * t); } };
  for (const r of ROOMS) r.fg.traverse(o => { if (o.isMesh && seen(o) && o.name !== 'ombres-contact') test(o, r, label(o)); });
  const roof = __mas.scene.children.find(c => c.name === 'roof'), ext = __mas.scene.children.find(c => c.name === 'ext');
  roof.traverse(o => { if (o.isMesh) test(o, null, 'toiture:' + (o.name || 'toit')); });
  ext.traverse(o => { if (o.isMesh && (o.geometry.attributes.position.count < 2e5)) { o.geometry.computeBoundingBox(); const b = new T.Box3().setFromObject(o); if (b.max.x < -10 || b.min.x > 31 || -b.min.z < 0 || -b.max.z > 12 || b.max.x - b.min.x > 200) return; test(o, null, 'dehors:' + (o.userData.glb || o.parent?.userData.glb || o.name || 'objet')); } });
  // ---------- 4. faces superposées ----------
  const fromGlb = o => { for (let q = o; q; q = q.parent) if (q.userData.glb) return true; return false; };
  const planes = new Map();
  for (const r of ROOMS) r.fg.traverse(o => { if (!o.isMesh || !seen(o) || o.name === 'ombres-contact') return; const m0 = Array.isArray(o.material) ? o.material[0] : o.material; if (m0.transparent || m0.polygonOffset || o.isInstancedMesh || fromGlb(o)) return;
    tris(o, (P, ix, n) => { for (let t = 0; t < n; t += 3) {
      const a = (ix ? ix[t] : t) * 3, b = (ix ? ix[t + 1] : t + 1) * 3, c = (ix ? ix[t + 2] : t + 2) * 3;
      for (let d = 0; d < 3; d++) if (Math.abs(P[a + d] - P[b + d]) < 2e-4 && Math.abs(P[a + d] - P[c + d]) < 2e-4) {
        const w0 = d === 1 ? P[a + 1] - LVZ[r.lv] : d === 0 ? Math.min(P[a] - r.r[0], r.r[2] - P[a]) : Math.min(-P[a + 2] - r.r[1], r.r[3] + P[a + 2]); if (w0 < (d === 1 ? 0.004 : 0.105)) continue;   // face cachée contre le sol ou le mur
        const e = (d + 1) % 3, f = (d + 2) % 3, ar = (P[b + e] - P[a + e]) * (P[c + f] - P[a + f]) - (P[b + f] - P[a + f]) * (P[c + e] - P[a + e]); if (Math.abs(ar) < 0.004) continue;
        const k = r.id + '|' + d + (ar > 0 ? '+' : '-') + Math.round(P[a + d] / 0.0015); const l = planes.get(k) || planes.set(k, []).get(k);
        l.push([[P[a + e], P[a + f]], [P[b + e], P[b + f]], [P[c + e], P[c + f]], m0, o]);
      } } }); });
  const inT = (p, q) => { const s = (a, b) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); const x = s(q[0], q[1]), y = s(q[1], q[2]), z = s(q[2], q[0]); return (x > 1e-6 && y > 1e-6 && z > 1e-6) || (x < -1e-6 && y < -1e-6 && z < -1e-6); };
  const zf = new Set();
  for (const [k, l] of planes) if (l.length < 4000) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const A = l[i], B2 = l[j]; if (A[3] === B2[3]) continue; const c = [(A[0][0] + A[1][0] + A[2][0]) / 3, (A[0][1] + A[1][1] + A[2][1]) / 3], c2 = [(B2[0][0] + B2[1][0] + B2[2][0]) / 3, (B2[0][1] + B2[1][1] + B2[2][1]) / 3]; if (inT(c, B2) || inT(c2, A)) zf.add(`${label(A[4])} / ${label(B2[4])} : faces dans le même plan (${'xyz'[+k.split('|')[1][0]]} = ${(+k.split('|')[1].slice(2) * 0.0015).toFixed(3)})`); }
  out.zfight = [...zf];
  }
  if (PART === 'objets') return out;
  // ---------- 5. chaises : dossier (côté -z local) à l'opposé de la table la plus proche ----------
  const seats = [], tables = [], q0 = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
  const addSeat = (M, l) => { const e = M.elements, k = Math.hypot(e[8], e[10]); seats.push({ l, x: e[12], y: e[13], z: e[14], bx: -e[8] / k, bz: -e[10] / k }); };
  __mas.scene.traverse(o => {
    if (o.name === 'siege' || (/^bureau:fauteuil-bureau|^garde:chaise/.test(o.userData.item?.id || ''))) addSeat(o.matrixWorld, label(o));
    if (o.userData.table) { const [w, h, d] = o.userData.table; tables.push(new T.Box3(new T.Vector3(-w / 2, 0, -d / 2), new T.Vector3(w / 2, h, d / 2)).applyMatrix4(o.matrixWorld)); }
    else if (/^(table|bureau|bureau-pc|poste-video)$/.test(o.userData.item?.type || '')) tables.push(new T.Box3().setFromObject(o));
  });
  for (const a of M.asked) if (a.inst && /chair/.test(a.name)) { a.o = a.o || {}; const m = new T.Matrix4().compose(new T.Vector3(a.o.x || 0, a.o.y || 0, a.o.z || 0), q0.setFromAxisAngle(up, a.o.ry || 0), new T.Vector3(1, 1, 1)); addSeat(m.premultiply(a.g.matrixWorld), label(a.g)); }
  for (const s of seats) {
    let best = null, bd = 1.2;
    for (const b of tables) { if (s.y > b.max.y || s.y < b.min.y - 0.5) continue; const cx = Math.max(b.min.x, Math.min(b.max.x, s.x)), cz = Math.max(b.min.z, Math.min(b.max.z, s.z)), d = Math.hypot(cx - s.x, cz - s.z); if (d < bd) { bd = d; best = d > 0.02 ? [cx - s.x, cz - s.z] : [(b.min.x + b.max.x) / 2 - s.x, (b.min.z + b.max.z) / 2 - s.z]; } }
    if (!best) { out.loin.push(`${s.l} (${s.x.toFixed(2)}, ${(-s.z).toFixed(2)}, ${s.y.toFixed(2)})`); continue; } out.nSeats++;
    const k = Math.hypot(...best), dot = (s.bx * best[0] + s.bz * best[1]) / k;
    if (dot > -0.5) out.seats.push(`${s.l} (${s.x.toFixed(2)}, ${(-s.z).toFixed(2)}) : dossier vers la table`);
  }
  // ---------- 6. jours autour des ouvertures ----------
  const house = []; for (const g of __mas.scene.children) if (['rdc', 'et', 'ss', 'ext', 'roof', 'ceil0', 'ceilSS'].includes(g.name) || g.isGroup) g.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.geometry.attributes.position.count < 60000) { let fg = false, mv = false; for (let q = o; q; q = q.parent) { if (q.name?.startsWith('meubles-')) fg = true; if (q.userData.keep) mv = true; } if (!fg && !mv) house.push({ o, b: new T.Box3().setFromObject(o) }); } });
  for (const op of OPENINGS) {
    if (!['door', 'entry', 'garage', 'open', 'win', 'pf', 'glassdoor'].includes(op.k)) continue; out.nOpen++;
    // triangles proches, en repère de la baie : u (long du mur), n (épaisseur), z (hauteur)
    const loc = (x, y, z) => op.ax === 'x' ? [x - op.a, -z - op.c, y] : [-z - op.a, x - op.c, y], c = op.ax === 'x' ? [op.a, op.z + op.h / 2, -op.c] : [op.c, op.z + op.h / 2, -op.a], L = op.w / 2 + 0.4;
    const bb = new T.Box3(new T.Vector3(c[0] - (op.ax === 'x' ? L : 0.6), op.z - 0.1, c[2] - (op.ax === 'x' ? 0.6 : L)), new T.Vector3(c[0] + (op.ax === 'x' ? L : 0.6), op.z + op.h + 0.3, c[2] + (op.ax === 'x' ? 0.6 : L))), tri = [];
    for (const m of house) if (m.b.intersectsBox(bb)) { m.P = m.P || (() => { let r; tris(m.o, (P, ix, n) => { r = { P, ix, n }; }); return r; })(); const { P, ix, n } = m.P; for (let t = 0; t < n; t += 3) { const q = [0, 1, 2].map(k => { const i = (ix ? ix[t + k] : t + k) * 3; return loc(P[i], P[i + 1], P[i + 2]); }); if (q.every(p => p[0] < -L) || q.every(p => p[0] > L) || q.every(p => p[1] < -0.6) || q.every(p => p[1] > 0.6) || q.every(p => p[2] < op.z - 0.1) || q.every(p => p[2] > op.z + op.h + 0.3)) continue; tri.push(q); } }
    // un point (a, b) du plan formé par les axes i et j est-il couvert par un triangle dont l'axe k est entre lo et hi ?
    const cover = (i, j, k, lo, hi) => { const T2 = tri.filter(q => { const A = (q[1][i] - q[0][i]) * (q[2][j] - q[0][j]) - (q[1][j] - q[0][j]) * (q[2][i] - q[0][i]); q.A = A; return Math.abs(A) > 1e-9; }); return (a, b) => T2.some(q => { const s = (p, r) => (r[i] - p[i]) * (b - p[j]) - (r[j] - p[j]) * (a - p[i]), x = s(q[0], q[1]), y = s(q[1], q[2]), z = s(q[2], q[0]), e = 1e-9; if (!((x >= -e && y >= -e && z >= -e) || (x <= e && y <= e && z <= e))) return false; const S = x + y + z || 1, h = (y * q[0][k] + z * q[1][k] + x * q[2][k]) / S; return h > lo && h < hi; }); };
    const wall = cover(0, 2, 1, -0.6, 0.6), floor = cover(0, 1, 2, op.z - 0.03, op.z + 0.06), top = op.z + op.h, name = `${op.k} niveau ${op.lv} (${op.ax === 'x' ? [op.a, op.c] : [op.c, op.a]})`;
    const lines = [];       // de 60 mm dans la baie (passage libre jusqu'au dormant) à 60 mm dans le mur
    for (const s of [-1, 1]) for (const f of [0.002, 0.08, 0.5, 0.9]) { const z = op.z + 0.003 + (op.rise ? op.h - op.rise : op.h) * f; lines.push([`${s < 0 ? 'gauche' : 'droite'} à ${(z - op.z).toFixed(2)} m`, t => [s * (op.w / 2 + t), z]]); }
    if (!op.rise) for (const u of [-0.4, 0.03, 0.4]) lines.push([`linteau à ${(u * op.w).toFixed(2)} m`, t => [u * op.w, top + t]]);
    for (const [n, f] of lines) { let miss = 0, worst = 0, hit = false; for (let t = -0.06; t <= 0.06; t += 0.001) if (wall(...f(t))) { miss = 0; hit = true; } else if (hit || t > 0) worst = Math.max(worst, ++miss); if (worst > 2) out.gaps.push(`${name} ${n} : jour de ${worst} mm`); }
    // portes intérieures : chambranle en saillie sur les deux parements et dormant sur toute l'épaisseur du mur
    if (op.k === 'door') {
      const stone = op.lv === 0 && op.ax === 'y' && op.c === 0, F = [[-1, stone ? 0.4 : 0.1], [1, 0.1]];
      for (const [f, d] of F) for (const s of [-1, 1]) for (const z of [0.03, 1.1]) if (!cover(0, 2, 1, ...(f > 0 ? [d + 0.008, d + 0.03] : [-d - 0.03, -d - 0.008]))(s * (op.w / 2 + 0.03), op.z + z)) out.gaps.push(`${name} : chambranle absent côté ${f > 0 ? '+' : '-'} ${s < 0 ? 'gauche' : 'droite'}`);
      const jamb = cover(1, 2, 0, -op.w / 2, -op.w / 2 + 0.05); let miss = 0; for (let n = -F[0][1] + 0.002; n < 0.098; n += 0.002) if (!jamb(n, op.z + 1.1)) miss += 2; if (miss > 2) out.gaps.push(`${name} : dormant absent sur ${miss} mm d'épaisseur`);
    }
    if (op.z - LVZ[op.lv] < 0.3 && op.k !== 'win') for (const u of [-0.45, 0.02, 0.45]) { let miss = 0, worst = 0; for (let n = -0.13; n <= 0.13; n += 0.001) if (floor(u * op.w, n)) miss = 0; else worst = Math.max(worst, ++miss); if (worst > 2) out.gaps.push(`${name} sol : jour de ${worst} mm`); }
  }
  out.gaps = [...new Set(out.gaps)];
  return out;
}, PART);
await browser.close();
const cut = (list, ok) => list.filter(e => !ok.some(([re]) => re.test(e.l))).map(e => e.t);
const fl = cut(res.floating, OK_FLOAT), cr = cut(res.cross, OK_CROSS);
const show = (t, l) => { console.log(`${l.length ? 'À CORRIGER' : 'OK'} · ${t} : ${l.length}`); for (const x of l.slice(0, process.env.DETAIL ? 1e9 : 40)) console.log('   - ' + x); };
console.log(`${res.n} morceaux contrôlés, départ : ${START}`);
show('modèles absents, invisibles ou sans copie', res.missing);
show('objets sans appui', fl);
show('géométrie dans une pièce voisine', cr);
show('faces superposées', res.zfight);
show(`chaises tournées du mauvais côté (${res.nSeats} contrôlées)`, res.seats);
if (res.loin.length) console.log('sièges sans table à moins de 1,2 m : ' + res.loin.join(' ; '));
show(`jours de plus de 2 mm autour des ${res.nOpen} ouvertures`, res.gaps);
show('erreurs de la page', [...new Set(errors)]);
for (const [re, why] of [...OK_FLOAT, ...OK_CROSS]) console.log(`exception ${re} : ${why}`);
process.exit(res.missing.length + fl.length + cr.length + res.zfight.length + res.seats.length + res.gaps.length + errors.length ? 1 : 0);

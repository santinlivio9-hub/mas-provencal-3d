// Mesure de performance : appels et triangles par pièce (pire de 4 directions, passe principale) + 20 objets les plus lourds du salon
// Lancer : python3 -m http.server 8000 (à la racine), puis : cd tests && npm install && node perf.cjs http://localhost:8000/ apres   (avant : ... avant '&perf=0')
const { chromium } = require('playwright');
(async () => {
  const [url, tag, q = ''] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(url + '?cinema=1&intro=0&stats=1' + q);
  await p.waitForFunction(() => window.__mas && __mas.MODELS.done >= __mas.MODELS.total, null, { timeout: 600000 });
  await p.evaluate(() => __mas.setHour(15));
  const res = {};
  const rooms = await p.evaluate(() => Object.keys(__mas.ROOM));
  for (const r of rooms) {
    await p.evaluate(r => __mas.teleport(__mas.ROOM[r]), r);
    await p.waitForTimeout(3500);
    // pire cas sur 4 directions
    let worst = { calls: 0, tri: 0 };
    for (let k = 0; k < 4; k++) {
      const v = await p.evaluate(k => { const m = __mas; m.P.yaw = k * Math.PI / 2; return new Promise(r => setTimeout(() => { const R = m.renderer; R.shadowMap.needsUpdate = false;
        const grp = {}; const tag = o => { let q = o, f = ''; while (q.parent && q.parent !== m.scene) { if (q.name && q.name.startsWith('meubles-')) f = q.name; q = q.parent; } return f || q.name || q.type; };
        m.scene.traverse(o => { if (o.isMesh) o.onBeforeRender = function () { const g = this.geometry; const t = (g.index ? g.index.count : g.attributes.position.count) / 3 * (this.isInstancedMesh ? this.count : 1); const k = tag(this); const a = grp[k] || (grp[k] = [0, 0]); a[0]++; a[1] += t; }; });
        R.info.reset(); R.render(m.scene, m.camera); const i = R.info.render;
        m.scene.traverse(o => { if (o.isMesh) o.onBeforeRender = () => { }; });
        r({ calls: i.calls, tri: i.triangles, grp: Object.entries(grp).map(([k, a]) => [k, a[0], Math.round(a[1] / 1000)]).sort((x, y) => y[2] - x[2]).slice(0, 6) }); }, 2000)); }, k);
      if (v.calls > worst.calls) { worst.calls = v.calls; worst.gc = v.grp; } if (v.tri > worst.tri) { worst.tri = v.tri; worst.gt = v.grp; }
    }
    res[r] = worst;
  }
  await p.evaluate(() => __mas.teleport(__mas.ROOM.salon)); await p.waitForTimeout(1500);
  const top = await p.evaluate(() => {
    const m = __mas, out = [], cam = m.camera; const fr = new (m.camera.constructor.prototype.constructor === undefined ? Object : Object)();
    m.scene.updateMatrixWorld(true);
    m.renderer.render(m.scene, m.camera);
    const nm = o => { let s = []; for (let q = o; q && s.length < 3; q = q.parent) if (q.name || q.userData.item) s.push(q.userData.item ? q.userData.item.id : q.name); return s.join('<') || o.type; };
    const seen = new Map(); m.scene.traverse(o => { if (o.isMesh) o.onBeforeRender = function () { const g = this.geometry; const t = (g.index ? g.index.count : g.attributes.position.count) / 3 * (this.isInstancedMesh ? this.count : 1); seen.set(this.id, [nm(this) + (this.userData.glb || '') + ' [' + g.type + (this.material.map?.name ? ' ' + this.material.map.name : '') + (this.material.name ? ' ' + this.material.name : '') + ']', Math.round(t), this.isInstancedMesh ? this.count : 1]); }; });
    m.renderer.shadowMap.needsUpdate = false; m.renderer.render(m.scene, m.camera); seen.forEach(v => out.push(v));
    out.sort((a, b) => b[1] - a[1]); return { n: out.length, tot: out.reduce((s, a) => s + a[1], 0), top: out.slice(0, 20) };
  });
  console.log(tag, JSON.stringify(res)); console.log('salon visibles', top.n, 'meshes', top.tot, 'tri'); for (const t of top.top) console.log(' ', t.join(' · '));
  console.log('erreurs', errs.length ? errs.slice(0, 5) : 'aucune'); await b.close();
})();

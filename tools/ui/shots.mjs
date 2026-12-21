// Images de l'interface, générées depuis la scène (site servi en local) :
//   node tools/ui/shots.mjs [http://localhost:8000/] [preload|loading|rooms|all]
// - preload : octets attendus pendant le chargement (textures, HDR, lightmaps) -> assets/ui/preload.json
// - loading : image d'accueil = premier plan de l'intro (coucher de soleil), portrait et paysage -> PNG temporaires
// - rooms   : vignettes des pièces (vue d'entrée, 15 h) -> PNG temporaires
// Les PNG sont convertis en WebP par tools/ui/webp.py (Pillow).
// Playwright : celui de tests/ (cd tests && npm i).
import { createRequire } from 'module';
import { writeFileSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(join(dirname(fileURLToPath(import.meta.url)), '../../tests/'));
const { chromium } = require('playwright');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(ROOT, 'tools/ui/out');
mkdirSync(OUT, { recursive: true });
const URL0 = process.argv[2] || 'http://localhost:8000/';
const what = process.argv[3] || 'all';
const ARGS = { args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };

async function page(b, vp, q, dpr = 1) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: dpr });
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('erreur :', e.message));
  await p.goto(URL0 + q);
  await p.waitForFunction(() => window.__mas && !document.getElementById('loading'), null, { timeout: 600000 });
  return p;
}
const allModels = p => p.waitForFunction(() => __mas.MODELS.done >= __mas.MODELS.total, null, { timeout: 600000 });

async function preload(b) {
  const r = {};
  for (const [k, q] of [['ktx2', '?intro=0'], ['webp', '?intro=0&ktx2=0']]) {
    const p = await page(b, { width: 390, height: 844 }, q);
    r[k] = await p.evaluate(() => performance.getEntriesByType('resource').filter(e => /\/assets\/(tex|hdr|lightmaps)\//.test(e.name)).reduce((a, e) => a + (e.encodedBodySize || 0), 0));
    await p.context().close();
  }
  writeFileSync(join(ROOT, 'assets/ui/preload.json'), JSON.stringify(r) + '\n');
  console.log('preload.json', r);
}

async function loading(b) {
  // portrait : le cadrage du téléphone ; paysage : 16:9 (cadrage rapproché de l'intro sur écran large)
  for (const [k, vp, dpr] of [['portrait', { width: 600, height: 800 }, 1.5], ['landscape', { width: 1600, height: 900 }, 1]]) {
    const p = await page(b, vp, '', dpr);
    await allModels(p);
    await p.addStyleTag({ content: '#vit,#film,.top,.dock,#mdl,#toast{visibility:hidden!important}' });
    await p.evaluate(() => { __mas.setQuality('haute'); __mas.vit.state.dirty = true; });
    await p.waitForTimeout(12000);
    await p.screenshot({ path: join(OUT, `loading-${k}.png`) });
    await p.context().close();
    console.log('accueil', k);
  }
}

async function rooms(b) {
  const p = await page(b, { width: 480, height: 300 }, '?intro=0&cinema=1');
  await allModels(p);
  await p.evaluate(() => { __mas.setHour(15); __mas.setQuality('standard'); });
  const ids = await p.evaluate(() => Object.keys(__mas.ROOM));
  const OUTS = { terrasse: [11, -6.8, 0], piscine: [20, -19.5, 0], portail: [-5, 40.5, 180], potager: [-6, -9.5, 300] };
  for (const id of [...ids, ...Object.keys(OUTS)]) {
    await p.evaluate(([id, o]) => {
      const m = __mas;
      if (!o) m.teleport(m.ROOM[id]);
      else { Object.assign(m.P, { x: o[0], y: o[1], feet: 0, yaw: o[2] * Math.PI / 180, pitch: -0.05 }); m.setMode('visit'); }
    }, [id, OUTS[id]]);
    await p.waitForTimeout(4500);
    await p.screenshot({ path: join(OUT, `room-${id}.png`) });
  }
  console.log('vignettes', ids.length + 4);
}

const b = await chromium.launch(ARGS);
if (what === 'preload' || what === 'all') await preload(b);
if (what === 'loading' || what === 'all') await loading(b);
if (what === 'rooms' || what === 'all') await rooms(b);
await b.close();

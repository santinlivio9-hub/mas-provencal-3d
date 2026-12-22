// Étape 1 du précalcul : ouvre le site avec ?bake=export et récupère la maison au format GLB (+ meta.json).
// Lancer depuis la racine du dépôt avec un serveur local : python3 -m http.server 8000
// puis : node tools/bake/export.mjs   (Playwright : celui de tests/, ou npm i playwright)
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.env.BASE || 'http://localhost:8000';
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 96, height: 72 } })).newPage();
page.on('pageerror', e => console.error('page :', e.message));
await page.goto(BASE + '/?bake=export&ktx2=0&intro=0&lm=0');
await page.waitForFunction(() => window.__mas, null, { timeout: 200000 });
await page.evaluate(() => { __mas.DBG.pause = true; });      // pas de rendu pendant l'attente des modèles
await page.waitForFunction(() => window.__bakeExport && window.__mas && __mas.MODELS.done >= __mas.MODELS.total, null, { timeout: 600000 });
await page.waitForTimeout(1500);
const t0 = Date.now();
const info = await page.evaluate(() => window.__bakeExport());
const len = await page.evaluate(() => window.__bakeB64.length);
const parts = [];
for (let i = 0; i < len; i += 8e6) parts.push(await page.evaluate(([a, b]) => window.__bakeB64.slice(a, b), [i, i + 8e6]));
writeFileSync(join(OUT, 'scene.glb'), Buffer.from(parts.join(''), 'base64'));
writeFileSync(join(OUT, 'meta.json'), JSON.stringify(info.meta, null, 1));
console.log(`scene.glb : ${(info.size / 1048576).toFixed(1)} Mo, ${info.meta.targets} surfaces précalculées, ${info.meta.occluderTris} triangles d'obstacles (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
await browser.close();

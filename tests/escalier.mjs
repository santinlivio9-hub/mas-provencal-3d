// Test de stabilité : 10 allers-retours dans l'escalier de cave, puis 3 visites guidées d'affilée (accélérées).
// Vérifie : aucune erreur console, pas de perte du contexte WebGL, pas de position invalide,
// pas d'oscillation de l'affichage (hystérésis), caméras de surveillance jamais rendues dans l'escalier ni en visite guidée.
// Lancer : python3 -m http.server 8000 (à la racine), puis : cd tests && npm install && node escalier.mjs
// Options : BASE=http://localhost:8000 TOURS=3 ALLERS=10 HEADED=1
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://localhost:8000';
const ALLERS = +(process.env.ALLERS || 10), TOURS = +(process.env.TOURS || 3);
const browser = await chromium.launch({ headless: !process.env.HEADED, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push('exception : ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console : ' + m.text()); });
page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
const fail = msg => { console.error('ÉCHEC :', msg); errors.push(msg); };

await page.goto(BASE + '/?stats=1&intro=0');   // sans l'intro vitrine
await page.waitForFunction(() => window.__mas && __mas.MODELS.done >= __mas.MODELS.total, null, { timeout: 300000 });
await page.evaluate(() => {
  const m = window.__mas;
  m.lost = 0; m.renderer.domElement.addEventListener('webglcontextlost', () => m.lost++);
  // journal des changements d'état d'affichage et des positions invalides, image par image
  m.log = { cull: [], nan: 0 };
  let prev = '';
  (function spy() { const k = m.cullState(); if (k !== prev) { m.log.cull.push(k); prev = k; } if (!Number.isFinite(m.P.x + m.P.y + m.P.feet)) m.log.nan++; requestAnimationFrame(spy); })();
});
const feeds0 = await page.evaluate(() => __mas.feeds.map(f => f.n).join(','));
console.log('caméras de surveillance rendues au chargement :', feeds0);

// ---------- allers-retours dans l'escalier de cave ----------
await page.evaluate(() => { const m = __mas; m.setSpeed(2); Object.assign(m.P, { x: 10.4, y: 7.7, feet: 0, yaw: 0, pitch: 0 }); m.setMode('visit'); });
// état d'affichage établi à la première image après le passage en visite (sinon le journal commence par un état vide)
await page.waitForFunction(() => __mas.cullState() !== '', null, { timeout: 30000 });
const walk = async (yaw, until) => {
  await page.evaluate(y => { __mas.P.yaw = y; __mas.P.x = 10.4; __mas.keys.f = true; }, yaw);
  await page.waitForFunction(until, null, { timeout: 30000 }).catch(() => fail('blocage dans l\'escalier'));
  await page.evaluate(() => { __mas.keys.f = false; });
  await page.waitForTimeout(300);
};
for (let i = 1; i <= ALLERS; i++) {
  await page.evaluate(() => { __mas.log.cull.length = 0; __mas.log.cull.push(__mas.cullState()); });
  await walk(0, () => __mas.P.feet < -2.75 && __mas.P.y > 11.45);              // descente (vers le nord)
  const down = await page.evaluate(() => __mas.log.cull.join('>'));
  await page.evaluate(() => { __mas.log.cull.length = 0; __mas.log.cull.push(__mas.cullState()); });
  await walk(Math.PI, () => __mas.P.feet > -0.02 && __mas.P.y < 8.0);           // remontée
  const up = await page.evaluate(() => __mas.log.cull.join('>'));
  console.log(`aller-retour ${i} : descente ${down} · remontée ${up}`);
  if (down !== 'up>stair' || up !== 'stair>up') fail(`états d'affichage inattendus (${down} / ${up})`);
}
const feeds1 = await page.evaluate(() => __mas.feeds.map(f => f.n).join(','));
if (feeds1 !== feeds0) fail('caméras de surveillance rendues pendant l\'escalier');

// ---------- jonction des deux escaliers (même emprise x 9,8-11) ----------
const junction = await page.evaluate(() => {
  const m = __mas, out = [];
  for (const [y, feet, want] of [[8.15, 0, 0], [8.25, 0, -0.04], [8.25, 2.5, 2.48], [11.35, 0.1, 0.04], [11.35, -2.7, -2.76], [11.45, 0, 0]]) {
    const z = m.floorAt(10.4, y, feet); if (z === null || Math.abs(z - want) > 0.06) out.push(`y=${y} pieds=${feet} : ${z} au lieu de ${want}`);
  }
  return out;
});
junction.forEach(fail);

// ---------- visites guidées d'affilée ----------
await page.evaluate(() => { __mas.DBG.tourScale = +(new URLSearchParams(location.search).get('x') || 30); });
for (let i = 1; i <= TOURS; i++) {
  await page.evaluate(() => { __mas.tour.start(); });
  await page.waitForFunction(() => __mas.tour.state.t >= __mas.tour.total, null, { timeout: 600000 }).catch(() => fail('visite guidée non terminée'));
  const f = await page.evaluate(() => __mas.feeds.map(f => f.n).join(','));
  if (f !== feeds0) fail('caméras de surveillance rendues pendant la visite guidée');
  await page.evaluate(() => __mas.tour.stop());
  console.log(`visite guidée ${i} terminée`);
}

const st = await page.evaluate(() => ({ lost: __mas.lost, nan: __mas.log.nan, stats: document.getElementById('stats').textContent }));
if (st.lost) fail(`contexte WebGL perdu ${st.lost} fois`);
if (st.nan) fail(`${st.nan} images avec une position invalide`);
console.log('dernière mesure :', st.stats);
await browser.close();
console.log(errors.length ? `\n${errors.length} problème(s) :\n- ` + [...new Set(errors)].join('\n- ') : '\nOK : aucun problème');
process.exit(errors.length ? 1 : 0);

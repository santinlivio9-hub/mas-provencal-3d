// Interface : panneaux du bas glissables, retour tactile, progression réelle du chargement.
const $ = id => document.getElementById(id);
const RM = matchMedia('(prefers-reduced-motion: reduce)');

// ---------- retour tactile ----------
// léger enfoncement en CSS (button:active) + vibration courte là où le navigateur l'accepte
export function setupHaptics() {
  document.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || !e.target.closest('button')) return;
    try { navigator.vibrate?.(8); } catch (err) { }
  }, { passive: true });
}

// ---------- panneaux (feuilles qui montent du bas) ----------
let current = null;
const scrim = () => $('scrim');
function opener(id) { return document.querySelector(`[data-sheet="${id}"]`); }
export function openSheet(id) {
  const sh = $(id); if (!sh) return;
  if (current && current !== sh) closeSheets(true);
  current = sh;
  sh.hidden = false; sh.style.transform = '';
  void sh.offsetWidth;                      // départ de la transition depuis le bas
  sh.classList.add('open'); scrim().classList.add('on');
  opener(id)?.setAttribute('aria-expanded', 'true');
  setTimeout(() => sh.querySelector('.close')?.focus({ preventScroll: true }), 30);
}
export function closeSheets(instant) {
  document.querySelectorAll('.sheet').forEach(sh => {
    if (sh.hidden) return;
    sh.classList.remove('open', 'drag'); sh.style.transform = '';
    opener(sh.id)?.setAttribute('aria-expanded', 'false');
    if (instant || RM.matches) sh.hidden = true;
    else setTimeout(() => { if (!sh.classList.contains('open')) sh.hidden = true; }, 300);
  });
  scrim()?.classList.remove('on');
  current = null;
}
export function toggleSheet(id) { const sh = $(id); if (sh && !sh.hidden && sh.classList.contains('open')) closeSheets(); else openSheet(id); }
// glisser la poignée (ou l'en-tête) vers le bas pour fermer
function dragToClose(sh) {
  const head = sh.querySelector('.sh-head'); if (!head) return;
  let y0 = 0, t0 = 0, dy = 0, on = false;
  const wide = () => innerWidth >= 600;
  head.addEventListener('pointerdown', e => {
    if (e.target.closest('.close')) return;
    on = true; y0 = e.clientY; t0 = performance.now(); dy = 0;
    sh.classList.add('drag'); head.setPointerCapture(e.pointerId);
  });
  head.addEventListener('pointermove', e => {
    if (!on) return;
    dy = Math.max(0, e.clientY - y0);
    sh.style.transform = `translate(-50%, ${dy}px)`;
  });
  const end = () => {
    if (!on) return; on = false; sh.classList.remove('drag');
    const v = dy / Math.max(1, performance.now() - t0);        // px/ms
    if (dy > Math.min(120, sh.offsetHeight * 0.3) || (dy > 24 && v > 0.5)) {
      sh.style.transform = `translate(-50%, ${wide() ? 'calc(100% + 40px)' : '104%'})`;
      closeSheets();
    } else sh.style.transform = '';
  };
  head.addEventListener('pointerup', end); head.addEventListener('pointercancel', end);
}
export function setupSheets() {
  document.querySelectorAll('[data-sheet]').forEach(b => b.addEventListener('click', () => toggleSheet(b.dataset.sheet)));
  document.querySelectorAll('.sheet .close').forEach(b => b.addEventListener('click', () => closeSheets()));
  scrim().addEventListener('click', () => closeSheets());
  addEventListener('keydown', e => { if (e.key === 'Escape' && current) { closeSheets(); e.stopPropagation(); } }, true);
  document.querySelectorAll('.sheet').forEach(dragToClose);
}

// ---------- chargement : progression en octets réellement reçus ----------
// Les tailles attendues (textures, panorama HDR, lightmaps) sont relevées par tools/preload.mjs dans
// assets/ui/preload.json ; les octets reçus viennent de l'API Resource Timing (fichiers terminés).
// Barre = 85 % octets + 15 % étapes de construction (géométrie, compilation des shaders), jamais en arrière.
const TRACK = /\/assets\/(tex|hdr|lightmaps)\//;
export function createLoader() {
  const bar = $('bar'), msg = $('loadMsg'), pct = $('loadPct'), root = $('loading');
  const st = { expect: 0, got: 0, step: 0, shown: 0, target: 0, done: false, ktx: true };
  try { performance.setResourceTimingBufferSize(2000); } catch (e) { }
  const seen = new Set();
  const add = list => {
    for (const e of list) {
      if (seen.has(e.name) || !TRACK.test(e.name)) continue;
      seen.add(e.name);
      st.got += e.encodedBodySize || e.transferSize || 0;
    }
  };
  let po = null;
  try { po = new PerformanceObserver(l => add(l.getEntries())); po.observe({ type: 'resource', buffered: true }); } catch (e) { }
  const ready = fetch('assets/ui/preload.json').then(r => r.ok ? r.json() : null).catch(() => null).then(j => { st.exp = j; });
  function expected() {
    const j = st.exp; if (!j) return 0;
    return st.ktx ? j.ktx2 : j.webp;
  }
  function draw() {
    if (!po) add(performance.getEntriesByType('resource'));
    const E = expected();
    const bytes = E ? Math.min(1, st.got / E) : st.step;
    st.target = Math.max(st.target, Math.min(0.99, 0.85 * bytes + 0.15 * st.step));
    if (st.done) st.target = 1;
    st.shown += (st.target - st.shown) * (RM.matches ? 1 : 0.12);
    if (st.target - st.shown < 0.002) st.shown = st.target;
    bar.style.transform = `scaleX(${Math.max(0.02, st.shown).toFixed(4)})`;
    const p = Math.round(st.shown * 100);
    pct.textContent = p + ' %'; root.setAttribute('aria-valuenow', p);
    if (!st.done || st.shown < 1) requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
  return {
    ready,
    set ktx(v) { st.ktx = v; },
    // étape : a ∈ [0, 1] (avancement de la construction), t = libellé court
    step(a, t) { st.step = Math.max(st.step, a); if (t) msg.textContent = t; },
    finish() { st.done = true; st.step = 1; msg.textContent = 'Bienvenue'; po?.disconnect(); },
    get bytes() { return st.got; },
    get expected() { return expected(); },
  };
}
// fondu de l'image d'accueil vers la 3D (0,8 s)
export function hideLoading() {
  const el = $('loading'); el.classList.add('done');
  setTimeout(() => el.remove(), 900);
}

// ---------- icônes (même famille que index.html, trait 1,75 px) ----------
const svg = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const ICONS = {
  walk: svg('<path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z"/><path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z"/><path d="M16 17h4"/><path d="M4 13h4"/>'),
  box: svg('<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>'),
  pause: svg('<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>').replace('class="i"', 'class="i sm"'),
  play: svg('<path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5Z"/>').replace('class="i"', 'class="i sm"'),
};

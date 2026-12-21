// Intro « vitrine » : présentation pilotée par le défilement de la page (façon plaquette d'architecte).
// Chaque section de la page correspond à un plan caméra ; le défilement fait avancer la caméra dans le plan,
// les changements de plan se font par un fondu clair, et la maquette passe du plâtre blanc aux vraies matières.
// Repère plan : x est, y nord, z hauteur absolue des yeux.
import * as THREE from 'three';

const E = 1.62, SS = -2.8 + E;
// kind : ext (dehors, vue libre) · maq (maquette, RDC sans toit) · in (intérieur, à hauteur des yeux)
// a / b : position caméra et point visé au début et à la fin du plan ; clay : [début, fin] de la maquette blanche
export const SHOTS = [
  { id: 'hero', kind: 'ext', hour: 20.1, fov: 46, a: [[34, -32, 3.0], [13, 2, 2.6]], b: [[30, -28, 4.2], [13, 2, 2.4]] },
  { id: 'plan', kind: 'maq', hour: 14, fov: 40, clay: [1, 1], a: [[50, -30, 46], [12, -1, -1]], b: [[44, -37, 46], [12, -1, -1]] },
  { id: 'matieres', kind: 'maq', hour: 14, fov: 40, clay: [1, 0], a: [[44, -37, 46], [12, -1, -1]], b: [[36, -42, 44], [12, -1, -1]] },
  { id: 'salon', kind: 'in', hour: 17.2, fov: 60, a: [[8.7, 6.6, E], [12, 4, 1.7]], b: [[9.6, 5.9, E], [12.6, 3.6, 1.7]] },
  { id: 'cuisine', kind: 'in', hour: 17.2, fov: 60, a: [[7.2, 3.9, E], [1, 3.5, 1.1]], b: [[6.5, 3.3, E], [1, 3.3, 1.1]] },
  { id: 'terrasse', kind: 'ext', hour: 18.4, fov: 54, a: [[12.6, -10.5, 1.65], [10.6, -2.5, 2.1]], b: [[12.2, -9.2, 1.65], [10.4, -2.5, 2.1]] },
  { id: 'piscine', kind: 'ext', hour: 19.1, fov: 52, a: [[13.4, -8.4, 1.7], [22, -13.5, -0.2]], b: [[13.6, -9.6, 1.5], [22, -14, -0.2]] },
  { id: 'suite', kind: 'in', hour: 17.2, fov: 60, a: [[17.6, 6.4, E], [21.5, 3, 0.9]], b: [[18.2, 5.9, E], [21.6, 2.6, 0.9]] },
  { id: 'cave', kind: 'in', hour: 17.2, fov: 72, a: [[11.35, 11.2, SS], [14, 10.7, -1.4]], b: [[11.6, 11.0, SS], [14, 10.6, -1.4]] },
  { id: 'fin', kind: 'ext', hour: 20.35, fov: 46, a: [[31, -30, 2.4], [13, 2, 2.4]], b: [[28, -27, 3.0], [13, 2, 2.2]] },
];

const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp3 = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];

export function createVitrine(api) {
  const { camera, LOOK } = api;
  const root = document.getElementById('vit'), sc = document.getElementById('vScroll'), fade = document.getElementById('vFade');
  const st = { on: false, f: 0, fv: 0, shot: -1, dirty: true };
  const v3 = new THREE.Vector3();

  // position dans la page en « numéro de section » (d'après les sections elles-mêmes : sur iPhone, 100lvh peut
  // différer de la hauteur visible, un simple scrollTop / hauteur dériverait d'une section à l'autre)
  const secs = [...sc.querySelectorAll('.vs')];
  function target() {
    const y = sc.scrollTop;
    for (let i = secs.length - 1; i >= 0; i--) {
      const t = secs[i].offsetTop;
      if (y >= t || i === 0) { const h = secs[i].offsetHeight || 1; return Math.max(0, Math.min(SHOTS.length - 1, i + (y - t) / h)); }
    }
    return 0;
  }
  // un plan i occupe f ∈ [i − 0,5 ; i + 0,5] ; s = 0,5 quand sa section remplit l'écran (point d'arrêt)
  function pose(f) {
    const i = Math.max(0, Math.min(SHOTS.length - 1, Math.round(f))), s = Math.max(0, Math.min(1, f - i + 0.5)), S = SHOTS[i];
    const t = ss(0, 1, s);
    return { i, s, S, p: lerp3(S.a[0], S.b[0], t), l: lerp3(S.a[1], S.b[1], t) };
  }
  function clayOf(S, s) { if (!S.clay) return 0; return S.clay[0] + (S.clay[1] - S.clay[0]) * ss(0.02, 0.45, s); }
  // fondu clair autour de chaque coupe (pas entre « plan » et « matières », qui s'enchaînent)
  function fadeOf(f) {
    const k = Math.round(f - 0.5) + 0.5, d = Math.abs(f - k);
    const i0 = Math.floor(k), i1 = i0 + 1;
    if (i1 >= SHOTS.length || i0 < 0) return 0;
    if (SHOTS[i0].kind === 'maq' && SHOTS[i1].kind === 'maq') return 0;
    return 1 - ss(0, 0.13, d);
  }

  function enter(i) {
    const S = SHOTS[i];
    st.shot = i;
    api.setShot(S);
  }

  function frame(dt) {
    if (!st.on) return false;
    st.f = target();
    const k = 1 - Math.exp(-dt / 0.1);
    const prev = st.fv;
    st.fv += (st.f - st.fv) * k;
    if (Math.abs(st.f - st.fv) < 1e-4) st.fv = st.f;
    const moved = Math.abs(st.fv - prev) > 1e-6 || st.dirty;
    if (!moved) return false;
    st.dirty = false;
    const P = pose(st.fv);
    if (P.i !== st.shot) enter(P.i);
    // cadrage : en paysage on se rapproche (le cadrage est réglé pour un téléphone en portrait)
    const S = P.S, asp = camera.aspect;
    let p = P.p;
    if (asp > 1 && S.kind !== 'in') { const kk = 1 / Math.sqrt(16 / 9) * 1.05; p = lerp3(P.l, P.p, kk); }   // cadrage 16:9 fixe : l'image d'accueil (16:9, recadrée) correspond au premier plan sur tout écran paysage
    camera.position.set(p[0], p[2], -p[1]);
    camera.lookAt(v3.set(P.l[0], P.l[2], -P.l[1]));
    const fov = asp > 1 ? S.fov * 0.9 : S.fov;
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    api.setClay(clayOf(S, P.s));
    api.place(p, S);
    fade.style.opacity = fadeOf(st.fv).toFixed(3);
    return true;
  }

  function start() {
    st.on = true; st.shot = -1; st.dirty = true;
    root.hidden = false; document.body.classList.add('vit');
    sc.scrollTop = 0; st.f = st.fv = 0;
    requestAnimationFrame(() => root.classList.add('show'));
  }
  function stop() {
    if (!st.on) return;
    st.on = false; root.classList.remove('show'); document.body.classList.remove('vit');
    fade.style.opacity = 0;
    setTimeout(() => { if (!st.on) root.hidden = true; }, 500);
    api.setClay(0);
  }
  sc.addEventListener('scroll', () => { st.dirty = true; }, { passive: true });
  addEventListener('resize', () => { st.dirty = true; });
  // cartes : apparition douce quand leur section arrive à l'écran
  const io = new IntersectionObserver(es => { for (const e of es) e.target.classList.toggle('in', e.isIntersecting); }, { root: sc, threshold: 0.35 });
  sc.querySelectorAll('.vs').forEach(s => io.observe(s));
  return { start, stop, frame, state: st, SHOTS };
}

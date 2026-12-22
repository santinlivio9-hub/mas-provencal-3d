// Sons d'ambiance (passe 6), entièrement synthétisés avec Web Audio : aucun fichier à charger, aucune licence.
// Coupé par défaut. Le contexte audio n'est créé qu'au premier appui (obligatoire sur iPhone) ; le choix est mémorisé.
// createSons({ KEY, get }) ; get() → { x, y, z (yeux), hour, room, lv, floor, walking, active } en repère plan.
const FADE = 0.33;      // constante de temps : environ une seconde pour passer d'une zone à l'autre
export function createSons({ KEY, get, anims, secret, fire }) {
  let on = false, ctx = null, N = null, last = null, walked = 0, foot = 0, tick = 0; const was = new Map(), listeners = [];
  try { on = localStorage.getItem(KEY + '-son') === '1'; } catch (e) { }
  const R = Math.random;

  // ---------- boucles calculées une fois (22 kHz), raccord fondu sur 0,25 s ----------
  function loop(sec, fill) {
    const sr = 22050, n = sec * sr | 0, x = sr / 4 | 0, raw = new Float32Array(n + x); fill(raw, sr);
    const b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0); let pk = 1e-6;
    for (let i = 0; i < n; i++) { const k = i < x ? i / x : 1; d[i] = raw[i] * k + (i < x ? raw[n + i] * (1 - k) : 0); pk = Math.max(pk, Math.abs(d[i])); }
    for (let i = 0; i < n; i++) d[i] *= 0.9 / pk; return b;
  }
  const pink = (d, amp = 1) => { let a = 0, b = 0, c = 0; for (let i = 0; i < d.length; i++) { const w = R() * 2 - 1; a = 0.997 * a + 0.03 * w; b = 0.963 * b + 0.075 * w; c = 0.57 * c + 0.3 * w; d[i] += (a + b + c + 0.1 * w) * amp; } };
  const ping = (d, sr, at, f, dur, amp, sweep = 0) => { const s = at * sr | 0, n = dur * sr | 0; for (let i = 0; i < n && s + i < d.length; i++) { const t = i / sr; d[s + i] += Math.sin(2 * Math.PI * (f + sweep * t / dur) * t) * Math.sin(Math.PI * i / n) ** 2 * amp; } };
  const BUF = {
    vent: () => loop(9, (d, sr) => { pink(d); for (let i = 0; i < d.length; i++) d[i] *= 0.6 + 0.4 * Math.sin(2 * Math.PI * i / sr / 4.5) * Math.sin(2 * Math.PI * i / sr / 9); }),
    // cigales : bruit bref répété 60 à 90 fois par seconde, par vagues, trois insectes décalés
    cigales: () => loop(8, (d, sr) => { for (const [f, r, ph, a] of [[4600, 72, 0, 1], [5200, 86, 2.1, 0.7], [4150, 61, 4.4, 0.8]]) { let p = 0, q = 0; const w = 2 * Math.PI * f / sr, k = 0.965; for (let i = 0; i < d.length; i++) { const t = i / sr, c = (t * r) % 1, e = c < 0.45 ? Math.sin(Math.PI * c / 0.45) : 0, v = 0.45 + 0.55 * Math.sin(2 * Math.PI * t / 8 * 2 + ph) ** 2, s = (R() * 2 - 1) * e * v + 2 * k * Math.cos(w) * p - k * k * q; q = p; p = s; d[i] += s * a; } } }),
    // grillons : trilles de trois ou quatre impulsions autour de 4,3 kHz
    grillons: () => loop(9, (d, sr) => { for (const [f, per, ph, a, n] of [[4350, 0.62, 0, 1, 3], [4020, 0.81, 0.3, 0.6, 4], [4680, 1.05, 0.5, 0.4, 3]]) for (let t = ph; t < 9.2; t += per * (0.96 + R() * 0.08)) for (let j = 0; j < n; j++) ping(d, sr, t + j * 0.036, f, 0.026, a * (0.7 + 0.3 * R())); }),
    eau: () => loop(7, (d, sr) => { pink(d, 0.35); for (let t = 0; t < 7.2; t += 0.03 + R() * 0.09) ping(d, sr, t, 380 + R() * 900, 0.03 + R() * 0.05, 0.12 + R() * 0.25, 260); }),
    feu: () => loop(8, (d, sr) => { pink(d, 0.28); for (let t = 0; t < 8.2; t += R() ** 2 * 0.35 + 0.012) { const s = t * sr | 0, n = (0.002 + R() * 0.012) * sr | 0, a = 0.25 + R() ** 3 * 1.8; for (let i = 0; i < n && s + i < d.length; i++) d[s + i] += (R() * 2 - 1) * a * (1 - i / n) ** 2; } }),
    cave: () => loop(11, (d, sr) => { pink(d, 0.12); for (const t of [1.3, 4.9, 6.2, 9.6]) { ping(d, sr, t, 900 + R() * 500, 0.09, 1.1, 700); ping(d, sr, t + 0.11, 1500, 0.05, 0.3, 300); } }),
  };
  function build() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const g = (v = 0, to) => { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n; }, f = (type, freq, q, to) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = freq; n.Q.value = q; n.connect(to); return n; };
    const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination); const master = g(0, comp), wall = f('lowpass', 18000, 0.3, master);      // `wall` : murs entre le jardin et l'oreille
    // réverbération de cave : bruit décroissant de 1,6 s, assourdi
    const rv = ctx.createConvolver(), len = 1.6 * ctx.sampleRate | 0, ir = ctx.createBuffer(2, len, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < len; i++) { l += ((R() * 2 - 1) - l) * 0.35; d[i] = l * (1 - i / len) ** 3.2; } } rv.buffer = ir; rv.connect(g(0.9, master));
    const send = g(0, rv), fx = g(1, master); fx.connect(send); const layers = {};
    for (const [k, out] of [['vent', f('bandpass', 420, 0.4, wall)], ['cigales', wall], ['grillons', wall], ['eau', wall], ['feu', master], ['cave', master]]) { const v = g(0, out); if (k === 'cave') v.connect(send); layers[k] = v; }
    N = { master, wall, send, fx, layers, f, g, src: {} };
  }
  // une boucle n'est calculée et lancée que la première fois qu'on l'entend
  function start(k) { if (N.src[k]) return; const s = ctx.createBufferSource(); s.buffer = BUF[k](); s.loop = true; s.connect(N.layers[k]); s.start(0, R() * 3); N.src[k] = s; }
  const to = (p, v, tc = FADE) => p.setTargetAtTime(v, ctx.currentTime, tc);

  // ---------- bruits brefs ----------
  let nz = null; const noise = () => { if (!nz) { nz = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = nz.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; } const s = ctx.createBufferSource(); s.buffer = nz; return s; };
  function hit(type, freq, q, vol, dur, delay = 0, attack = 0.004) {
    const t = ctx.currentTime + delay, s = noise(), v = ctx.createGain(), b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = freq; b.Q.value = q;
    v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(vol, t + attack); v.gain.exponentialRampToValueAtTime(0.0004, t + dur); s.connect(b); b.connect(v); v.connect(N.fx); s.start(t, R() * 0.6, dur + 0.05);
  }
  function tone(f0, f1, vol, dur, delay = 0, type = 'sine') { const t = ctx.currentTime + delay, o = ctx.createOscillator(), v = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(vol, t + 0.006); v.gain.exponentialRampToValueAtTime(0.0004, t + dur); o.connect(v); v.connect(N.fx); o.start(t); o.stop(t + dur + 0.05); }
  const STEP = {
    bois: k => { tone(118 * k, 70, 0.16, 0.09); hit('bandpass', 900 * k, 1.2, 0.09, 0.05); },
    pierre: k => { hit('bandpass', 1900 * k, 0.9, 0.10, 0.045); tone(150 * k, 90, 0.07, 0.05); },
    tapis: k => { hit('lowpass', 420 * k, 0.5, 0.12, 0.09, 0, 0.012); },
    herbe: k => { hit('bandpass', 2600 * k, 0.5, 0.05, 0.13, 0, 0.03); hit('lowpass', 300, 0.5, 0.08, 0.08); },
    gravier: k => { for (let i = 0; i < 5; i++) hit('bandpass', (2400 + R() * 2200) * k, 1.6, 0.07, 0.035, i * 0.018 + R() * 0.01); },
  };
  function doorSound(open, vol) { hit('bandpass', 2300, 3, 0.10 * vol, 0.03); hit('bandpass', 1300, 2.5, 0.12 * vol, 0.045, 0.05); if (open) tone(210, 265, 0.018 * vol, 0.5, 0.12, 'triangle'); else { hit('lowpass', 260, 0.8, 0.30 * vol, 0.16, 1.5); hit('bandpass', 1700, 3, 0.10 * vol, 0.03, 1.52); } }
  function secretSound(vol) { hit('bandpass', 1500, 4, 0.16 * vol, 0.05); hit('lowpass', 170, 1.2, 0.5 * vol, 1.7, 0.12, 0.25); for (let i = 0; i < 7; i++) tone(2100 + R() * 1500, 2000, 0.012 * vol, 0.07, 0.25 + i * 0.13 + R() * 0.06); }

  // ---------- mixage selon l'endroit ----------
  function mix(s) {
    const night = s.hour >= 20.2 || s.hour < 6.3, dusk = Math.max(0, Math.min(1, (s.hour - 19) / 1.2)), out = s.lv >= 0 && !s.room, under = s.lv < 0, inside = !out && !under, h = Math.max(0, s.z - 4) / 14;
    const day = night ? 0 : 1 - dusk, pool = Math.hypot(Math.max(14 - s.x, 0, s.x - 26), Math.max(-16.5 - s.y, 0, s.y + 9)), ext = under ? 0 : inside ? 0.42 : 1;
    const v = {
      vent: under ? 0 : (out ? 0.20 + Math.min(0.12, h * 0.1) : 0.10), cigales: 0.075 * day * ext, grillons: 0.055 * (night ? 1 : dusk) * ext,
      eau: out ? 0.13 * Math.max(0, 1 - pool / 9) ** 1.5 : 0, feu: s.room === 'salon' || s.room === 'mezz' ? 0.22 * Math.max(0.12, 1 - Math.hypot(s.x - fire[0], s.y - fire[1], s.z - fire[2] - 0.6) / 8) : 0,
      cave: s.room === 'cave' || s.room === 'escalier' && s.z < 0 ? 0.10 : 0,
    };
    for (const k in v) { if (v[k] > 0.001) start(k); to(N.layers[k].gain, v[k]); }
    to(N.wall.frequency, inside ? 620 : under ? 250 : 18000); to(N.send.gain, s.room === 'cave' || s.room === 'escalier' && s.z < 0.4 ? 0.55 : s.room === 'tir' ? 0.2 : 0);
  }
  function update(dt) {
    if (!on || !ctx || ctx.state !== 'running' || document.hidden) return;
    const s = get(); if ((tick += dt) > 0.2) { tick = 0; mix(s); }
    // pas : un tous les 72 cm parcourus à pied
    if (last && s.walking) { const d = Math.hypot(s.x - last.x, s.y - last.y); if (d < 1) walked += d; if (walked > 0.72) { walked = 0; foot ^= 1; (STEP[s.floor] || STEP.pierre)(foot ? 1 : 0.92 + R() * 0.05); } } else walked = 0.4;
    last = { x: s.x, y: s.y };
    // portes et casier : on écoute le changement de cible de chaque vantail
    for (const a of anims) { const p = was.get(a); was.set(a, a.target); if (p === undefined || p === a.target) continue; const e = a.o.matrixWorld.elements, d = Math.hypot(e[12] - s.x, e[13] - s.z, -e[14] - s.y); if (d > 7) continue; const vol = (1 - d / 7) ** 1.4; if (a === secret()) secretSound(vol); else doorSound(Math.abs(a.target) > 0.02 && a.open !== false, vol); }
  }
  function wake() { if (!on) return; if (!ctx) { try { build(); } catch (e) { on = false; return; } } ctx.resume?.(); if (!document.hidden) to(N.master.gain, 1.3); }
  function set(v) { on = v; try { localStorage.setItem(KEY + '-son', v ? '1' : '0'); } catch (e) { } if (v) wake(); else if (ctx) { to(N.master.gain, 0, 0.12); setTimeout(() => { if (!on) ctx.suspend(); }, 700); } listeners.forEach(f => f(on)); }
  // choix mémorisé : le son repart au premier appui ; onglet caché : silence
  const first = () => { if (on && (!ctx || ctx.state !== 'running')) wake(); }; for (const e of ['pointerup', 'touchend', 'keydown']) addEventListener(e, first, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) { N.master.gain.cancelScheduledValues(ctx.currentTime); N.master.gain.value = 0; ctx.suspend(); } else if (on) wake(); });
  return { set, update, get on() { return on; }, get ctx() { return ctx; }, get nodes() { return N; }, onChange: f => { listeners.push(f); f(on); } };
}

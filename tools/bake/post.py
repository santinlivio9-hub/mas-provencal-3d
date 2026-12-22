#!/usr/bin/env python3
# Étape 3 du précalcul : débruitage OpenImageDenoise, encodage, KTX2, manifeste.
# python3 tools/bake/post.py   (variables : OIDN=chemin/oidnDenoise, TOKTX=chemin/toktx)
# Entrée : out/raw/<pièce>_<jeu>.pfm (bake.py). Sortie : assets/lightmaps/<pièce>_<jeu>.ktx2 + manifest.json.
# Codage : texel = sqrt(B / RANGE) sur 8 bits (précision là où l'œil en a besoin : dans les ombres).
import json, os, subprocess, sys, tempfile
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
RAW = os.environ.get('RAW', os.path.join(HERE, 'out', 'raw'))
DST = os.path.join(ROOT, 'assets', 'lightmaps')
OIDN = os.environ.get('OIDN', 'oidnDenoise')
TOKTX = os.environ.get('TOKTX', 'toktx')
RANGE = 8.0          # éclairement Three.js max codé (au-delà : écrêté, taches de soleil « brûlées »)
TARGET = {'day': 0.95, 'eve': 0.5}   # éclairement Three.js visé pour un mur typique (médiane de la pièce)
ADAPT = 0.75         # part de l'écart entre pièces compensée (1 = toutes les pièces au même niveau, 0 = physique brut)
WB = {'day': 1.0, 'eve': 0.45}      # part de la dominante moyenne neutralisée (1 = pièce neutre en moyenne)
CHROMA = {'day': 0.45, 'eve': 0.7}  # saturation gardée texel par texel (la lumière garde une teinte, pas une couleur)
WARM = {'day': (1.06, 1.0, 0.90), 'eve': (1.0, 1.0, 1.0)}      # légère chaleur ajoutée après la balance des blancs
GMAX = 3.0           # une pièce très sombre n'est pas relevée plus de 3x au-dessus du gain de référence
os.makedirs(DST, exist_ok=True)
meta = json.load(open(os.path.join(HERE, 'out', 'meta.json')))
PROBE = {s: {k: v.get('probe', {}) for k, v in json.load(open(os.path.join(HERE, 'out', f'stats_{s}.json'))).items()} for s in ('day', 'eve')}

def read_pfm(p):
    with open(p, 'rb') as f:
        assert f.readline().strip() == b'PF'
        w, h = map(int, f.readline().split()); f.readline()
        return np.frombuffer(f.read(), dtype='<f4').reshape(h, w, 3)
def write_pfm(p, a):
    with open(p, 'wb') as f:
        f.write(f'PF\n{a.shape[1]} {a.shape[0]}\n-1.0\n'.encode()); f.write(np.ascontiguousarray(a, dtype='<f4').tobytes())

# lissage des pièces éclairées par de rares rebonds (bruit clairsemé que le débruiteur transforme en taches)
def labels(mask):
    try:
        from scipy.ndimage import label      # beaucoup plus rapide si scipy est installé
        l = label(mask)[0]; return np.where(mask, l, mask.size)
    except ImportError: pass
    # étiquetage des îles (4-connexité) par propagation du plus petit indice
    H, W = mask.shape; big = H * W
    lab = np.where(mask, np.arange(big).reshape(H, W), big)
    while True:
        n = lab.copy()
        n[1:] = np.minimum(n[1:], lab[:-1]); n[:-1] = np.minimum(n[:-1], lab[1:])
        n[:, 1:] = np.minimum(n[:, 1:], lab[:, :-1]); n[:, :-1] = np.minimum(n[:, :-1], lab[:, 1:])
        n = np.where(mask, n, big)
        if (n == lab).all(): return lab
        lab = n
def blur1(x, s, ax):
    r = int(3 * s); k = np.exp(-0.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum()
    pad = [(0, 0)] * x.ndim; pad[ax] = (r, r); xp = np.pad(x, pad); out = np.zeros_like(x)
    n = x.shape[ax]
    for i, w in enumerate(k): out += w * np.take(xp, range(i, i + n), axis=ax)
    return out
def noise(a, mask):
    L = a.mean(-1); m = mask.astype(np.float32)
    b = blur1(blur1(L * m, 1.5, 0), 1.5, 1) / np.maximum(blur1(blur1(m, 1.5, 0), 1.5, 1), 1e-6)
    inn = mask & (b > 0)
    return float(np.median(np.abs(L - b)[inn]) / max(np.median(b[inn]), 1e-9)) if inn.any() else 0.0
def smooth(a, mask, s):
    # flou gaussien normalisé, île par île : la lumière d'un mur ne bave pas sur le voisin
    lab = labels(mask); out = a.copy()
    for l in np.unique(lab[mask]):
        ys, xs = np.nonzero(lab == l); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        m = (lab[y0:y1, x0:x1] == l).astype(np.float32); c = a[y0:y1, x0:x1] * m[..., None]
        num = blur1(blur1(c, s, 0), s, 1); den = blur1(blur1(m, s, 0), s, 1)[..., None]
        sub = out[y0:y1, x0:x1]; sub[m > 0] = (num / np.maximum(den, 1e-6))[m > 0]
    return out

def dilate(a, mask, n):
    # marge faite ici, en une fois pour toute l'image : chaque texel vide prend la moyenne de ses voisins remplis
    a = np.where(mask[..., None], a, 0).astype(np.float32); m = mask.astype(np.float32)
    for _ in range(n):
        acc = np.zeros_like(a); cnt = np.zeros_like(m)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            acc += np.roll(np.roll(a * m[..., None], dy, 0), dx, 1); cnt += np.roll(np.roll(m, dy, 0), dx, 1)
        grow = (m == 0) & (cnt > 0)
        a[grow] = acc[grow] / cnt[grow][:, None]; m[grow] = 1
    return a

LUM = np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
rooms, data, probes, noisy, extra = {}, {}, {}, {}, {}
tmp = tempfile.mkdtemp()
# 1) débruitage + médiane de chaque pièce (texels utilisés seulement)
for r in meta['rooms']:
    rid = r['id']
    if not all(os.path.exists(os.path.join(RAW, f'{rid}_{s}.pfm')) for s in ('day', 'eve')): continue
    for s in ('day', 'eve'):
        src, den = os.path.join(RAW, f'{rid}_{s}.pfm'), os.path.join(tmp, f'{rid}_{s}.pfm')
        raw, mp = read_pfm(src), os.path.join(RAW, f'{rid}_mask.npy')
        mk = np.load(mp) if os.path.exists(mp) else None      # sans masque (ancien précalcul) : débruitage seul
        if mk is not None:
            nz = noise(raw, mk); noisy[rid, s] = nz
            if nz > 0.55:
                sg = float(np.clip((nz - 0.4) * 20, 0, 7)) * r['size'] / 512; raw = smooth(raw, mk, sg)
                print(f'{rid} {s} : bruit {nz:.2f}, lissage {sg:.1f} texels', flush=True)
            # marge refaite depuis la lumière lissée : celle du calcul brut étire le bruit en rayures autour des ouvertures
            src = os.path.join(tmp, f'{rid}_{s}_lisse.pfm'); write_pfm(src, dilate(raw, mk, 16))
        subprocess.run([OIDN, '-f', 'RTLightmap', '--hdr', src, '-o', den], check=True, capture_output=True)
        a = np.maximum(read_pfm(den), 0)
        if mk is not None: a = dilate(a, mk, 16)
        used = (raw.sum(axis=2) > 0) & (mk if mk is not None else True)
        # balance des blancs (comme un appareil photo) : le rebond du parquet teinte tout en saumon ;
        # on neutralise la dominante moyenne de la pièce, fortement le jour, peu le soir (lumière chaude des lampes)
        wb = np.ones(3, dtype=np.float32)
        if used.any():
            mean = a[used].mean(axis=0) + 1e-6
            wb = ((float(mean @ LUM) / mean) ** WB[s]).astype(np.float32)
        def tone(x, s=s):            # balance des blancs puis désaturation partielle (texel par texel)
            w = ((mean @ LUM) / mean).astype(np.float32) if s == 'dayLamp' and used.any() else wb; s = 'day' if s == 'dayLamp' else s
            x = x * w; L = (x @ LUM)[..., None]
            return np.maximum(L + (x - L) * CHROMA[s], 0) * np.array(WARM[s], dtype=np.float32)
        if s == 'eve' and r['lv'] >= 0:      # la même lumière de lampes, en blanc neutre, pour l'appoint de jour (voir 1 bis)
            extra[rid] = (tone(a, 'dayLamp'), {k: tone(np.array(v, dtype=np.float32), 'dayLamp') for k, v in PROBE[s].get(rid, {}).items()}, used)
        a = tone(a)
        probes.setdefault(rid, {})[s] = {k: tone(np.array(v, dtype=np.float32)).tolist() for k, v in PROBE[s].get(rid, {}).items()}
        lum = (a @ LUM)[used]
        data[rid, s] = (a, float(np.median(lum)) if lum.size else 1e-4)
    rooms[rid] = {}
# 1 bis) pièces presque sans jour (couloirs, palier, chambres d'angle) : la lumière du jour y est trop rare pour un calcul propre ;
# on y allume le plafonnier, en part croissante avec le bruit mesuré
for rid in rooms:
    w = float(np.clip((noisy.get((rid, 'day'), 0) - 0.55) / 0.3, 0, 1)) * 0.75
    if w <= 0 or rid not in extra: continue
    a, md = data[rid, 'day']; b, pb, used = extra[rid]; mb = max(float(np.median((b @ LUM)[used])), 1e-6)
    soft = lambda x: x * (1 / np.maximum(1, (x @ LUM)[..., None] / (1.8 * mb))) ** 0.7       # halos de lampe adoucis
    data[rid, 'day'] = ((1 - w) * a + w * soft(b) * md / mb, md)
    for k, v in probes[rid]['day'].items():
        if k in pb: probes[rid]['day'][k] = ((1 - w) * np.array(v) + w * soft(pb[k]) * md / mb).tolist()
    print(f'{rid} day : plafonnier allumé, part {w:.2f}', flush=True)
# 2) gain par pièce et par jeu : exposition « photographe » partielle autour de la médiane des pièces
gains = {}
for s in ('day', 'eve'):
    meds = [data[k][1] for k in data if k[1] == s]
    ref = float(np.median(meds))
    g0 = TARGET[s] / (np.pi * ref)
    for rid in rooms:
        m = max(data[rid, s][1], 1e-6)
        g = min(g0 * (ref / m) ** ADAPT, g0 * GMAX)
        gains[rid, s] = min(g, 1.5 * TARGET[s] / (np.pi * m))      # une pièce très claire ne dépasse pas 1,5x la cible
    if s == 'day':       # aucune pièce de vie sous 1,3 le jour : murs blancs lisibles jusque dans les couloirs
        for r in meta['rooms']:
            if r['lv'] >= 0 and r['id'] in rooms: gains[r['id'], s] = max(gains[r['id'], s], 1.3 / (np.pi * max(data[r['id'], s][1], 1e-6)))
    print(f'{s} : médiane de référence {ref:.4f}, gain de référence {g0:.1f}')
# sous-sol : mêmes lampes jour et nuit -> même exposition
for r in meta['rooms']:
    if r['lv'] == -1 and r['id'] in rooms: gains[r['id'], 'eve'] = gains[r['id'], 'day'] * data[r['id'], 'day'][1] / max(data[r['id'], 'eve'][1], 1e-6)
# 3) codage sqrt sur 8 bits de l'éclairement Three.js (π·B·gain), KTX2 UASTC
for rid, e in rooms.items():
    for s in ('day', 'eve'):
        a, med = data[rid, s]
        q = np.pi * a * gains[rid, s]
        png = os.path.join(tmp, f'{rid}_{s}.png')
        enc = np.sqrt(np.clip(q / RANGE, 0, 1))[::-1]          # PFM : bas -> haut ; PNG : haut -> bas
        Image.fromarray(np.round(enc * 255).astype(np.uint8), 'RGB').save(png)
        out = os.path.join(DST, f'{rid}_{s}.ktx2')
        # sans mipmaps : en se réduisant, une mipmap mélange les îlots voisins (sol, murs, plafond) -> bavures de loin
        subprocess.run([TOKTX, '--t2', '--encode', 'uastc', '--uastc_quality', '2', '--uastc_rdo_l', '2', '--zcmp', '19',
                        '--assign_oetf', 'linear', '--target_type', 'RGB', out, png], check=True)
        e[s] = f'{rid}_{s}.ktx2'
        e[s + 'Probe'] = {k: [round(float(np.pi * c * gains[rid, s]), 4) for c in v] for k, v in probes.get(rid, {}).get(s, {}).items()}; e[s + 'Gain'] = round(gains[rid, s], 2); e[s + 'Med'] = round(np.pi * med * gains[rid, s], 3)
        print(f'{rid} {s} : médiane {med:.4f}, gain {gains[rid, s]:.0f}, mur typique {e[s + "Med"]:.2f}, {os.path.getsize(out) / 1024:.0f} Ko', flush=True)

total = sum(os.path.getsize(os.path.join(DST, f)) for f in os.listdir(DST) if f.endswith('.ktx2'))
man = {'version': 1, 'range': RANGE, 'gain': 1, 'bytes': total,
       'rooms': {k: {'day': v['day'], 'eve': v['eve'], 'gain': [v['dayGain'], v['eveGain']], 'typ': [v['dayMed'], v['eveMed']], 'probe': [v['dayProbe'], v['eveProbe']]} for k, v in rooms.items()}}
json.dump(man, open(os.path.join(DST, 'manifest.json'), 'w'), indent=1)
print(f'{len(rooms)} pièces, total {total / 1048576:.1f} Mo')

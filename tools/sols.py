#!/usr/bin/env python3
"""Textures de sol de la passe 6 : chêne clair à larges lames, chevron clair, tomettes, pierre claire.
Usage : python3 tools/sols.py <oak_veneer_01_diff_2k.jpg> [dossier de sortie]
Le veinage vient d'« Oak Veneer 01 » (Poly Haven, CC0) ; le calepinage, les chanfreins, la pierre et la terre cuite sont calculés.
Toutes les images se raccordent sur leurs quatre bords. Taille réelle couverte : voir PBR dans js/tex.js."""
import sys, numpy as np
from PIL import Image
OUT = sys.argv[2] if len(sys.argv) > 2 else 'assets/tex'
VEN = np.asarray(Image.open(sys.argv[1]).convert('RGB').transpose(Image.ROTATE_90), np.float32) / 255      # fil le long de x
VM = 1.83; VL = VEN.mean(2); VL = (VL - VL.mean()) / VL.std()
rng = np.random.default_rng(6)

def noise(S, lo, hi, p=1.0):
    """bruit raccordable, fréquences lo..hi (cycles par image), centré réduit"""
    f = np.fft.fftfreq(S) * S; r = np.hypot(*np.meshgrid(f, f)); a = np.where((r >= lo) & (r <= hi), 1 / np.maximum(r, 1) ** p, 0)
    n = np.fft.ifft2(np.fft.fft2(rng.standard_normal((S, S))) * a).real; return ((n - n.mean()) / n.std()).astype(np.float32)
def grain(u, v):
    """luminance du placage au point (u le long du fil, v en travers), en mètres"""
    H, W = VL.shape; return VL[(v / VM * H).astype(np.int64) % H, (u / VM * W).astype(np.int64) % W]
def smooth(d, w): t = np.clip(d / w, 0, 1); return t * t * (3 - 2 * t)
def save(k, rgb, h, rough, m, sizes):
    """rgb 0..1, h hauteur en mètres, rough 0..1 ; m = taille réelle"""
    S = rgb.shape[0]; px = m / S
    nx = -(np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px); ny = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px)
    n = np.dstack([nx, ny, np.ones_like(nx)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    for suf, a, s, q in [('diff', rgb, sizes[0], 90), ('nor', n * 0.5 + 0.5, sizes[1], 90), ('rough', np.repeat(rough[..., None], 3, 2), sizes[2], 85)]:
        Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).resize((s, s), Image.LANCZOS).save(f'{OUT}/{k}_{suf}.webp', quality=q, method=6)
    print(k, 'couleur moyenne', (rgb.reshape(-1, 3).mean(0) * 255).round())
def wood(g, tone, hue, base, amp):
    """teinte d'une lame : base (sRGB 0..1), veinage g, ton et nuance propres à la lame"""
    l = 1 + amp * np.clip(g, -2.6, 2.2) + tone; c = np.dstack([l * base[0], l * base[1], l * base[2]])
    c[..., 0] *= 1 + hue; c[..., 2] *= 1 - 1.6 * hue; return c.astype(np.float32)
MIEL = np.array([203, 179, 146]) / 255

def chene(S=4096, m=4.8):
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) * (m / S)
    w = np.array([0.18, 0.20, 0.22] * 8); rng.shuffle(w); y0 = np.concatenate([[0], np.cumsum(w)]); assert abs(y0[-1] - m) < 1e-6
    G = np.zeros((S, S), np.float32); D = np.full((S, S), 9, np.float32); T = np.zeros_like(G); U = np.zeros_like(G); last = 0
    for i in range(len(w)):
        a, b = round(y0[i] / m * S), round(y0[i + 1] / m * S)
        while True:      # longueurs 1,2 à 2,4 m, abouts décalés d'au moins 35 cm d'un rang à l'autre
            L = rng.uniform(1.2, 2.4, 3); L *= m / L.sum(); s = np.cumsum(L) + rng.uniform(0, m)
            if L.min() > 1.1 and (i == 0 or min(abs((p - q + m / 2) % m - m / 2) for p in s for q in last) > 0.35): break
        last = s; x, y = xx[a:b], yy[a:b] - y0[i]
        for j in range(3):
            q = (x - s[j]) % m; k = q < L[(j + 1) % 3]; l = L[(j + 1) % 3]
            ou, ov, fu, fv = rng.uniform(0, VM), rng.uniform(0, VM), *rng.choice([-1, 1], 2)
            G[a:b][k] = grain(fu * q * 0.82 + ou + 9, fv * y * rng.uniform(0.75, 1.0) + ov + 9)[k]
            D[a:b][k] = np.minimum(np.minimum(q, l - q), np.minimum(y, w[i] - y))[k]
            T[a:b][k] = rng.normal(0, 0.024); U[a:b][k] = rng.normal(0, 0.004)
    rgb = wood(G, T + 0.012 * noise(S, 2, 14), U, MIEL, 0.050) * (0.70 + 0.30 * smooth(D, 0.0022))[..., None]
    save('oak', rgb, 0.00065 * smooth(D, 0.0032) + 0.000022 * G, 0.44 - 0.025 * G + 0.02 * noise(S, 2, 20) + 0.25 * (1 - smooth(D, 0.002)), m, (2048, 1024, 512))

def chevron(S=2048, m=2.0):
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) * (m / S); cw, h = 0.5, 0.125
    c = (xx // cw).astype(int); xl = xx - c * cw; d = np.where(c % 2 == 0, 1.0, -1.0); s = (yy - d * (xl - cw / 2) + 4 * m) % m; k = np.minimum((s // h).astype(int), 15); id = c * 16 + k
    r = lambda f: f(size=64).astype(np.float32)[id]; u = xl * 1.41421; v = (s - k * h) * 0.70711
    G = grain(u * 0.85 + r(lambda size: rng.uniform(1, 3, size)), v + r(lambda size: rng.uniform(1, 3, size)))
    D = np.minimum(np.minimum(v, h * 0.70711 - v), np.minimum(xl, cw - xl))
    rgb = wood(G, r(lambda size: rng.normal(0, 0.026, size)), r(lambda size: rng.normal(0, 0.004, size)), MIEL * 1.01, 0.045) * (0.72 + 0.28 * smooth(D, 0.002))[..., None]
    save('chevron', rgb, 0.0005 * smooth(D, 0.003) + 0.00002 * G, 0.44 - 0.025 * G + 0.25 * (1 - smooth(D, 0.002)), m, (1024, 1024, 512))

def tomette(S=2048, m=1.92):
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S; nx, ny = 12, 14; best = np.full((S, S), 9, np.float32); sec = best.copy(); id = np.zeros((S, S), int); w = m / nx
    X, Y = xx * nx * w, yy * m; ry = m / ny
    for dj in range(-1, 2):
        j = np.floor(Y / ry).astype(int) + dj; off = (j % 2) * 0.5
        for di in range(-1, 2):
            i = np.floor(X / w - off).astype(int) + di; e = np.hypot(X - (i + off + 0.5) * w, (Y - (j + 0.5) * ry)); n = e < best
            sec = np.where(n, best, np.minimum(sec, e)); id = np.where(n, (j % ny) * nx + i % nx, id); best = np.minimum(best, e)
    D = (sec - best) / 2; t = rng.normal(0, 0.030, nx * ny)[id]; hu = rng.normal(0, 0.008, nx * ny)[id]; n1, n2 = noise(S, 6, 60), noise(S, 40, 500, 0.5)
    l = 1 + t + 0.022 * n1 + 0.014 * n2; j = smooth(D - 0.0016, 0.0016)[..., None]
    c = np.dstack([l * (1 + hu) * 182 / 255, l * 126 / 255, l * (1 - hu) * 98 / 255]); g = np.array([196, 178, 156]) / 255 * (1 + 0.02 * n2)[..., None]
    save('tomette', c * j + g * (1 - j), 0.0012 * smooth(D - 0.001, 0.006) + 0.00003 * n1, 0.52 + 0.03 * n1 + 0.25 * (1 - j[..., 0]), m, (1024, 1024, 512))

def pierre(S=2048, m=2.4):
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) * (m / S); h, w = 0.4, 0.6; j = (yy // h).astype(int); x = (xx + (j % 2) * w / 2 + (j % 3 == 2) * 0.1) % m; i = (x // w).astype(int); id = j * 4 + i
    a, b = x - i * w, yy - j * h; D = np.minimum(np.minimum(a, w - a), np.minimum(b, h - b)); t = rng.normal(0, 0.016, 24)[id]; hu = rng.normal(0, 0.006, 24)[id]
    n1, n2, n3 = noise(S, 3, 40, 1.4), noise(S, 30, 300, 0.8), noise(S, 200, 900, 0); fos = smooth(n2 - 2.3, 0.6)      # rares petits fossiles
    l = 1 + t + 0.012 * n1 + 0.010 * n2 + 0.008 * n3 - 0.07 * fos; k = smooth(D - 0.0012, 0.0014)[..., None]
    c = np.dstack([l * (1 + hu) * 217 / 255, l * 205 / 255, l * (1 - hu) * 184 / 255]); g = np.array([186, 173, 152]) / 255
    save('pierre', c * k + g * (1 - k), 0.0009 * smooth(D - 0.001, 0.004) + 0.00003 * n1 - 0.00008 * fos, 0.46 + 0.03 * n1 + 0.02 * n2 + 0.2 * (1 - k[..., 0]), m, (1024, 1024, 512))
chene(); chevron(); tomette(); pierre()

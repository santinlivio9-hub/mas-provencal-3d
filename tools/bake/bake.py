# Étape 2 du précalcul : cuisson Cycles des lightmaps (une image par pièce et par jeu d'éclairage).
# blender -b -P tools/bake/bake.py -- --set day|eve [--samples 64] [--rooms salon,cuisine] [--out tools/bake/out]
# Entrée : out/scene.glb + out/meta.json (export.mjs). Sortie : out/raw/<pièce>_<jeu>.pfm (éclairement diffus,
# convention Blender : valeur = E/π, sans couleur de surface), puis post.py débruite (OpenImageDenoise) et encode en KTX2.
import bpy, sys, json, math, os, time, urllib.request
import numpy as np
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(name, default=None):
    return argv[argv.index(name) + 1] if name in argv else default
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(arg('--out', os.path.join(HERE, 'out')))
SET = arg('--set', 'day')
SAMPLES = int(arg('--samples', '64'))
ONLY = set(arg('--rooms', '').split(',')) - {''}
MASK_ONLY = '--mask-only' in sys.argv     # 1 échantillon : écrit seulement le masque des texels utilisés (îles)
SKY_DAY = 0.35        # luminance moyenne du ciel (pondérée cosinus) : ≈ lumière hémisphérique du site (1,1)
SKY_EVE = 0.018
meta = json.load(open(os.path.join(OUT, 'meta.json')))

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
cy = sc.cycles
cy.device = 'CPU'; cy.samples = 1 if MASK_ONLY else SAMPLES; cy.use_denoising = False
cy.max_bounces = 6; cy.diffuse_bounces = 4; cy.glossy_bounces = 0; cy.transmission_bounces = 0; cy.transparent_max_bounces = 2
cy.sample_clamp_indirect = 10.0
sc.render.threads_mode = 'AUTO'

t0 = time.time()
bpy.ops.import_scene.gltf(filepath=os.path.join(OUT, 'scene.glb'))
print(f'import : {time.time() - t0:.0f} s, {len(bpy.data.objects)} objets', flush=True)

# matériaux : diffus pur (couleur moyenne exportée)
for m in bpy.data.materials:
    if not m.use_nodes: continue
    p = m.node_tree.nodes.get('Principled BSDF')
    if p:
        p.inputs['Roughness'].default_value = 1.0; p.inputs['Metallic'].default_value = 0.0
        p.inputs['Specular IOR Level'].default_value = 0.0

# sol autour de la maison (pas sous la maison : la cage d'escalier de la cave doit rester ouverte)
def quad(x0, y0, x1, y1, z, mat):
    me = bpy.data.meshes.new('sol'); me.from_pydata([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], [], [(0, 1, 2, 3)])
    ob = bpy.data.objects.new('sol', me); sc.collection.objects.link(ob); ob.data.materials.append(mat)
gm = bpy.data.materials.new('herbe'); gm.use_nodes = True
gp = gm.node_tree.nodes['Principled BSDF']; gp.inputs['Base Color'].default_value = (0.16, 0.17, 0.11, 1); gp.inputs['Roughness'].default_value = 1
tm = bpy.data.materials.new('terrasse'); tm.use_nodes = True
tp = tm.node_tree.nodes['Principled BSDF']; tp.inputs['Base Color'].default_value = (0.45, 0.40, 0.33, 1); tp.inputs['Roughness'].default_value = 1
H = (-10.6, -0.6, 31.6, 12.6)
quad(-80, -80, 100, H[1], -0.06, gm); quad(-80, H[3], 100, 90, -0.06, gm); quad(-80, H[1], H[0], H[3], -0.06, gm); quad(H[2], H[1], 100, H[3], -0.06, gm)
quad(-0.4, -8, 31.4, H[1], -0.05, tm)     # terrasses dallées au sud (lumière renvoyée vers les pièces)

# ciel : HDRI dry_orchard_meadow (Poly Haven, CC0), soleil de l'HDRI écrêté (le soleil est une lampe à part)
cache = os.path.join(HERE, 'cache'); os.makedirs(cache, exist_ok=True)
hdr = os.path.join(cache, 'dry_orchard_meadow_1k.hdr')
if not os.path.exists(hdr):
    urllib.request.urlretrieve('https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/dry_orchard_meadow_1k.hdr', hdr)
img = bpy.data.images.load(hdr)
w, h = img.size
px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
lum = px[..., :3] @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
cap = float(np.percentile(lum, 99.0))
scale = np.minimum(1.0, cap / np.maximum(lum, 1e-6))[..., None]
px[..., :3] *= scale
# ciel presque neutre et un peu chaud : le bleu de l'HDRI virait les parquets à l'ombre au violet
_l = (px[..., :3] @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32))[..., None]
px[..., :3] = np.maximum(_l + (px[..., :3] - _l) * 0.25, 0) * np.array([1.05, 1.0, 0.9], dtype=np.float32)
# luminance moyenne pondérée cosinus sur l'hémisphère haut (lignes du bas vers le haut dans Blender)
lat = (np.arange(h) + 0.5) / h * math.pi - math.pi / 2
wgt = np.clip(np.sin(lat), 0, None) * np.cos(lat)
avg = float((px[..., :3] @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)).mean(axis=1) @ wgt / wgt.sum())
sky = bpy.data.images.new('ciel', w, h, float_buffer=True); sky.pixels.foreach_set(px.ravel())
world = bpy.data.worlds.new('monde'); sc.world = world; world.use_nodes = True
nt = world.node_tree; bg = nt.nodes['Background']
env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = sky
if SET == 'eve':
    tint = nt.nodes.new('ShaderNodeMix'); tint.data_type = 'RGBA'; tint.blend_type = 'MULTIPLY'; tint.inputs['Factor'].default_value = 1
    tint.inputs['B'].default_value = (0.55, 0.62, 1.0, 1)
    nt.links.new(env.outputs['Color'], tint.inputs['A']); nt.links.new(tint.outputs['Result'], bg.inputs['Color'])
else:
    nt.links.new(env.outputs['Color'], bg.inputs['Color'])
bg.inputs['Strength'].default_value = (SKY_EVE if SET == 'eve' else SKY_DAY) / avg
print(f'ciel : moyenne {avg:.3f}, écrêtage {cap:.2f}, force {bg.inputs["Strength"].default_value:.3f}', flush=True)

def hexrgb(c):
    return [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255]
def srgb2lin(v):
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in v]
def point(name, p, color, inten, radius=0.06):
    # Three.js : intensité I (cd), éclairement I/d² ; Blender : valeur E/π = P/(4π² d²)  ->  P = 4π I
    ld = bpy.data.lights.new(name, 'POINT'); ld.energy = 4 * math.pi * inten; ld.color = srgb2lin(hexrgb(color)); ld.shadow_soft_size = radius
    ob = bpy.data.objects.new(name, ld); ob.location = (p[0], p[1], p[2]); sc.collection.objects.link(ob)

s = meta['sun'][SET]
if s['intensity'] > 0.01:
    d = s['dir']; v = Vector((d[0], -d[2], d[1])).normalized()
    ld = bpy.data.lights.new('soleil', 'SUN'); ld.energy = s['intensity']; ld.color = s['color']; ld.angle = math.radians(1.2)
    ob = bpy.data.objects.new('soleil', ld); sc.collection.objects.link(ob)
    ob.rotation_euler = v.to_track_quat('Z', 'Y').to_euler()
for i, a in enumerate(meta['always']): point(f'cave{i}', a['p'], a['c'], a['i'])
f = meta['fire']; point('feu', f['p'], f['c'], f[SET], 0.25)
if SET == 'eve':
    for i, l in enumerate(meta['lamps']): point(f'lampe{i}', l['p'], l['c'], l['i'])
    for k in ('terrace', 'pool'): point(k, meta[k]['p'], meta[k]['c'], meta[k]['i'], 0.2)
    for i, l in enumerate(meta.get('spots', [])):     # spots encastrés : cône de 110° vers le bas
        ld = bpy.data.lights.new(f'spot{i}', 'SPOT'); ld.energy = 4 * math.pi * l['i']; ld.color = srgb2lin(hexrgb(l['c']))
        ld.spot_size = math.radians(110); ld.spot_blend = 0.6; ld.shadow_soft_size = 0.04
        ob = bpy.data.objects.new(f'spot{i}', ld); ob.location = tuple(l['p']); sc.collection.objects.link(ob)   # orienté vers -Z par défaut

# objets à cuire, par pièce
by_room = {}
for ob in bpy.data.objects:
    if ob.type == 'MESH' and ob.name.startswith('LM|'):
        by_room.setdefault(ob.name.split('|')[1], []).append(ob)
        ob.data.uv_layers.active_index = 0
os.makedirs(os.path.join(OUT, 'raw'), exist_ok=True)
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
def probe(obs, a, S):
    # sonde de lumière : éclairement moyen (pondéré par la surface) de chaque famille de surfaces de la pièce
    # (sol = lumière venant du haut, plafond = du bas, murs = de la direction opposée à leur face)
    acc = {}
    for ob in obs:
        kind = ob.name.split('|')[2]; me = ob.data; uvl = me.uv_layers[0].data
        M = ob.matrix_world
        for poly in me.polygons:
            if len(poly.loop_indices) != 3: continue
            P = [M @ me.vertices[me.loops[li].vertex_index].co for li in poly.loop_indices]
            area = ((P[1] - P[0]).cross(P[2] - P[0])).length / 2
            if area < 1e-5: continue
            U = [uvl[li].uv for li in poly.loop_indices]
            sm, n = np.zeros(3), 0
            for i in range(1, 6):
                for j in range(1, 6 - i):
                    k = 6 - i - j; w = (i / 6, j / 6, k / 6)
                    u = w[0] * U[0][0] + w[1] * U[1][0] + w[2] * U[2][0]; v = w[0] * U[0][1] + w[1] * U[1][1] + w[2] * U[2][1]
                    x = min(S - 1, max(0, int(u * S))); y = min(S - 1, max(0, int(v * S)))
                    sm += a[y, x]; n += 1
            if n:
                e = acc.setdefault(kind, [np.zeros(3), 0.0]); e[0] += sm / n * area; e[1] += area
    return {k: [round(float(x), 5) for x in v[0] / max(v[1], 1e-9)] for k, v in acc.items()}

stats = {}
for room in meta['rooms']:
    rid, S = room['id'], room['size']
    obs = by_room.get(rid)
    if not obs or (ONLY and rid not in ONLY): continue
    t1 = time.time()
    im = bpy.data.images.new(f'{rid}_{SET}', S, S, float_buffer=True, alpha=False)
    im.pixels.foreach_set(np.full(S * S * 4, -1.0, dtype=np.float32))     # sentinelle : texel jamais écrit
    for ob in obs:
        mats = [sl.material for sl in ob.material_slots]
        for k, m in enumerate(mats):
            m2 = m.copy(); ob.material_slots[k].material = m2
            n = m2.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im
            for x in m2.node_tree.nodes: x.select = False
            n.select = True; m2.node_tree.nodes.active = n
    # toutes les surfaces de la pièce cuites en un seul objet : Cycles ne charge la scène qu'une fois (au lieu d'une fois par surface)
    bpy.ops.object.select_all(action='DESELECT')
    dup = []
    for ob in obs:
        d = ob.copy(); d.data = ob.data.copy(); sc.collection.objects.link(d); d.data.uv_layers[0].name = 'lm'; dup.append(d); d.select_set(True); ob.hide_render = True
    bpy.context.view_layer.objects.active = dup[0]
    if len(dup) > 1: bpy.ops.object.join()
    one = bpy.context.view_layer.objects.active; one.data.uv_layers.active_index = 0; one.data.uv_layers[0].active_render = True
    # sans marge : Blender cuit les objets un par un, et la marge de l'un écraserait les texels déjà cuits du voisin
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=0, use_clear=False)
    bpy.data.objects.remove(one)
    for ob in obs: ob.hide_render = False
    a = np.array(im.pixels[:], dtype=np.float32).reshape(S, S, 4)[..., :3]
    # masque des îles (texels écrits) : sert au lissage par île de post.py
    np.save(os.path.join(OUT, 'raw', f'{rid}_mask.npy'), a[..., 0] >= 0)     # même sens de lignes que le PFM
    if MASK_ONLY: bpy.data.images.remove(im); print(f'{rid} masque', flush=True); continue
    a = dilate(a, a[..., 0] >= 0, 16)
    with open(os.path.join(OUT, 'raw', f'{rid}_{SET}.pfm'), 'wb') as fp:      # PFM : lignes du bas vers le haut, comme Blender
        fp.write(f'PF\n{S} {S}\n-1.0\n'.encode()); fp.write(np.ascontiguousarray(a, dtype='<f4').tobytes())
    stats[rid] = {'s': round(time.time() - t1, 1), 'mean': float(a.mean()), 'p99': float(np.percentile(a, 99)), 'probe': probe(obs, a, S)}
    print(f'{rid} {SET} {S}px : {stats[rid]["s"]} s, moyenne {stats[rid]["mean"]:.3f}, p99 {stats[rid]["p99"]:.3f}', flush=True)
    bpy.data.images.remove(im)
sp = os.path.join(OUT, f'stats_{SET}.json')
old = json.load(open(sp)) if os.path.exists(sp) else {}
old.update(stats); json.dump(old, open(sp, 'w'), indent=1)
print(f'total {SET} : {time.time() - t0:.0f} s', flush=True)

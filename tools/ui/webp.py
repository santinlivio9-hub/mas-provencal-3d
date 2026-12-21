# PNG de tools/ui/out -> WebP de assets/ui (Pillow) : image d'accueil ~150 Ko, vignettes 320 x 200
import sys, os, glob
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(D, '..', '..')
OUT = os.path.join(D, 'out'); UI = os.path.join(ROOT, 'assets', 'ui')
os.makedirs(os.path.join(UI, 'rooms'), exist_ok=True)
def save(im, path, target):
    q = 82
    while True:
        im.save(path, 'WEBP', quality=q, method=6)
        if os.path.getsize(path) <= target or q <= 40: break
        q -= 4
    print(os.path.relpath(path, ROOT), im.size, os.path.getsize(path) // 1024, 'Ko', 'q', q)
for k in ('portrait', 'landscape'):
    f = os.path.join(OUT, f'loading-{k}.png')
    if os.path.exists(f): save(Image.open(f).convert('RGB'), os.path.join(UI, f'loading-{k}.webp'), 160 * 1024)
for f in sorted(glob.glob(os.path.join(OUT, 'room-*.png'))):
    im = Image.open(f).convert('RGB').resize((320, 200), Image.LANCZOS)
    save(im, os.path.join(UI, 'rooms', os.path.basename(f)[5:-4] + '.webp'), 14 * 1024)

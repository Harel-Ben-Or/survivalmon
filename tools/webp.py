# (1.78) The big pictures as lossless WebP: exactly the same pixels in about a third of the bytes. The PNGs stay the
# originals (every tool reads and writes those); the game downloads the .webp next to them (webp() in src/gfx/art.js).
#   python tools/webp.py          makes the ones that are missing or whose PNG changed (tools/webp.json remembers)
#   python tools/webp.py check    changes nothing: says whether every .webp is up to date (exit code 0) or not (1)
# Run it after changing or adding a picture in one of the folders below, then node tools/measure.mjs.
import glob, hashlib, io, json, os, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, 'assets', 'sprites')
LIST = os.path.join(ROOT, 'tools', 'webp.json')
WHAT = ['creatures/anim/*.png', 'creatures/new/stills.png', 'npcs.png', 'icons/gear.png', 'vfx/vfx_*.png', 'world/*.png',
        'tiles/*_ov.png', 'tiles/grass_dirt.png', 'heroes/*/walk.png', 'heroes/*/dash.png', 'chests/all.png', 'chests/arts.png']

def files():
    out = []
    for w in WHAT: out += [p.replace('\\', '/') for p in glob.glob(os.path.join(ART, w))]
    return sorted(os.path.relpath(p, ART).replace('\\', '/') for p in out if not os.path.basename(p).startswith('pack'))

def sha(rel):
    with open(os.path.join(ART, rel), 'rb') as f: return hashlib.sha1(f.read()).hexdigest()[:12]

def make(rel):
    im = Image.open(os.path.join(ART, rel)).convert('RGBA')
    b = io.BytesIO(); im.save(b, 'WEBP', lossless=True, quality=90, method=5)
    was, now = np.asarray(im), np.asarray(Image.open(io.BytesIO(b.getvalue())).convert('RGBA'))
    seen = was[..., 3] > 0  # (the color of a pixel you can't see doesn't matter)
    if not (np.array_equal(was[..., 3], now[..., 3]) and np.array_equal(was[seen], now[seen])): raise SystemExit(f'{rel}: not the same picture')
    out = os.path.join(ART, rel[:-4] + '.webp')
    with open(out, 'wb') as f: f.write(b.getvalue())
    return rel, os.path.getsize(os.path.join(ART, rel)), len(b.getvalue())

if __name__ == '__main__':
    had = json.load(open(LIST)) if os.path.exists(LIST) else {}
    want = {rel: sha(rel) for rel in files()}
    todo = [r for r, s in want.items() if had.get(r) != s or not os.path.exists(os.path.join(ART, r[:-4] + '.webp'))]
    if 'check' in sys.argv:
        print('webp:', 'up to date' if not todo else f'NOT up to date: {", ".join(todo[:12])}'); sys.exit(1 if todo else 0)
    a = z = 0
    with ProcessPoolExecutor() as pool:
        for i, (rel, was, now) in enumerate(pool.map(make, todo, chunksize=4)):
            a += was; z += now
            if i % 100 == 99: print(i + 1, 'of', len(todo), flush=True)
    json.dump(want, open(LIST, 'w', newline='\n'), indent=0, sort_keys=True)
    print(f'{len(todo)} made: {a // 1024} KB as PNG, {z // 1024} KB as WebP; {len(want)} in all')

# the walls' sheets as lossless webp: python tools/town_wall_webp.py
import glob, os
from PIL import Image
for a in sorted(glob.glob('assets/sprites/town/wall_*.png')):
    b = a[:-4] + '.webp'; Image.open(a).save(b, lossless=True, quality=100, method=6); os.remove(a); print(os.path.basename(b), os.path.getsize(b) // 1024, 'KB')

# Builds the atlas of standing pictures: assets/sprites/creatures/new/stills.png + stills.json.
# It holds the standing picture of everything that has an animation sheet (the first cell of its animation sheet, trimmed) and the
# new types' stone and egg icons and shots (tools/new_art/icons/*.png, 32 px tiles; tools/new_art/proj/*.png).
# The game loads this one small picture at the start; the full sheet
# (assets/sprites/creatures/anim/<id>.png) is fetched only when it is first animated (gfx/art.js).
# Run it again whenever a sheet or one of those pictures changes, then python tools/webp.py and node tools/measure.mjs:
#   python tools/pack_new.py
# The Claude link holds at most 511 files, so its atlas also carries the older eggs' icons and their single
# files are left out there (the game takes an icon from the atlas before it looks for a file). (1.78) The game's own atlas
# carries every icon now: 200 small downloads less at the start.
#   python tools/pack_new.py <out folder> "assets/sprites/icons/egg*.png"      (more patterns may follow)
import glob, json, os, re, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHEETS = os.path.join(ROOT, 'assets', 'sprites', 'creatures', 'anim')
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'assets', 'sprites', 'creatures', 'new')
SRC = os.path.join(ROOT, 'tools', 'new_art')
W = 1536
js = open(os.path.join(ROOT, 'src', 'content', 'species_new.js'), encoding='utf-8').read()
ids = list(json.loads(re.search(r'export const NEW_MOTION = (\{.*?\});', js).group(1)))
w2 = open(os.path.join(ROOT, 'src', 'content', 'species_wave2.js'), encoding='utf-8').read()   # (Dec 18) Conchling's and Lilybug's families
ids += [i for i in json.loads(re.search(r'export const W2_MOTION = (\{.*?\});', w2).group(1)) if i not in ids]
new = len(ids)
# (1.78) and everything else with a sheet (the first survivalmons, their breeds, the monsters): none of the sheets is loaded
# with the game any more
ids += sorted(i for i in (os.path.basename(p)[:-4] for p in glob.glob(os.path.join(SHEETS, '*.png'))) if i not in ids and not i.startswith('pack'))

tiles = []   # (group, id, picture, extra)
for i in ids:
    path = os.path.join(SHEETS, i + '.png')
    if not os.path.exists(path): print('no sheet yet:', i); continue
    im = Image.open(path).convert('RGBA'); c = im.width // 8
    cell = im.crop((0, 0, c, c)); b = cell.getbbox()
    tiles.append(('stills', i, cell.crop(b), [c, b[0], b[1]]))
for group in ('icons', 'proj'):
    for path in sorted(glob.glob(os.path.join(SRC, group, '*.png'))):
        tiles.append((group, os.path.basename(path)[:-4], Image.open(path).convert('RGBA'), []))
have = {t[1] for t in tiles if t[0] == 'icons'}
for pattern in sys.argv[2:] or ['assets/sprites/icons/*.png']:  # more icons
    for path in sorted(glob.glob(os.path.join(ROOT, pattern))):
        name = os.path.basename(path)[:-4]
        if name not in have and name != 'gear': have.add(name); tiles.append(('icons', name, Image.open(path).convert('RGBA'), []))
tiles.sort(key=lambda t: (-t[2].height, t[1]))
x = y = row = 0; place = []
for group, i, im, extra in tiles:
    if x + im.width > W: x, y, row = 0, y + row + 1, 0
    place.append((group, i, im, extra, x, y)); x += im.width + 1; row = max(row, im.height)
atlas = Image.new('RGBA', (W, y + row), (0, 0, 0, 0)); out = {'stills': {}, 'icons': {}, 'proj': {}, 'first': ids[new:]}  # (first: the ones that aren't of the new families)
for group, i, im, extra, px, py in place:
    atlas.paste(im, (px, py)); out[group][i] = [px, py, im.width, im.height] + extra
os.makedirs(OUT, exist_ok=True)
atlas.save(os.path.join(OUT, 'stills.png'), optimize=True)
json.dump(out, open(os.path.join(OUT, 'stills.json'), 'w'), separators=(',', ':'))
print(f"{len(out['stills'])} standing pictures, {len(out['icons'])} icons, {len(out['proj'])} shots; atlas {atlas.size}, "
      f"{os.path.getsize(os.path.join(OUT, 'stills.png')) // 1024} KB")

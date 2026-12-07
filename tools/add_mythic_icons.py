"""(1.23) Appends the 10 Mythic sets' icons (mockups/mythic/icons/<set>_<slot>.png, 32x32) to the gear icon
sheet assets/sprites/icons/gear.png as rows 30-39, in GEAR_ORDER (content/gear.js). Rows 0-29 stay as they are.
Run once from the repo root: python tools/add_mythic_icons.py"""
from PIL import Image

SETS = ['comet', 'eclipse', 'orbit', 'nova', 'starwall', 'meteor', 'constellation', 'nebula', 'starherd', 'skybeast']
SLOTS = ['helmet', 'armor', 'gloves', 'boots', 'main', 'off']
sheet = Image.open('assets/sprites/icons/gear.png').convert('RGBA')
assert sheet.size == (192, 960), sheet.size  # the 30 older sets, nothing added yet
out = Image.new('RGBA', (192, 960 + 32 * len(SETS)), (0, 0, 0, 0))
out.paste(sheet, (0, 0))
for r, s in enumerate(SETS):
    for c, slot in enumerate(SLOTS):
        icon = Image.open(f'mockups/mythic/icons/{s}_{slot}.png').convert('RGBA')
        assert icon.size == (32, 32), (s, slot, icon.size)
        out.paste(icon, (c * 32, 960 + r * 32))
out.save('assets/sprites/icons/gear.png', optimize=True)
print('gear.png', out.size)

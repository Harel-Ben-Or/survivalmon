// The faint background patterns of the level-up cards: small silhouettes of every hero (hero cards),
// the basic mons (team and skill cards) and every weapon (weapon cards). Each is drawn once into a
// black-on-clear tile and handed to CSS as a mask (--pat-hero, --pat-team, --pat-wpn), so the card's
// own CSS picks the color. Built the first time a level-up shows; a pattern whose art isn't loaded
// yet is tried again next time.
import { HERO_ART, CREATURE, ICON_ART, artCanvas } from '../gfx/art.js';
import { SPECIES } from '../content/species.js';
import { WEAPONS } from '../content/weapons.js';

const done = {};

// rows are staggered by half a cell and every other picture faces the other way; drawn 3x so it
// stays sharp on a phone
function tile(pics, { cell = 26, size = 19, cols = 5, rows = 4, k = 3 } = {}) {
  const W = cols * cell, H = rows * cell, c = document.createElement('canvas');
  c.width = W * k; c.height = H * k;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  let n = 0;
  for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
    const im = pics[n++ % pics.length], f = size / Math.max(im.width, im.height), w = im.width * f, h = im.height * f;
    const x = q * cell + (r % 2 ? cell / 2 : 0) + (cell - w) / 2, y = r * cell + (cell - h) / 2, flip = (r + q) % 2;
    for (const dx of [0, -W]) { // a staggered row's last picture also shows at the tile's left edge
      g.save(); g.translate((x + dx + (flip ? w : 0)) * k, y * k); g.scale(flip ? -1 : 1, 1);
      g.drawImage(im, 0, 0, w * k, h * k); g.restore();
    }
  }
  g.globalCompositeOperation = 'source-in'; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  return { url: c.toDataURL(), w: W, h: H };
}

const SOURCES = {
  hero: () => [...new Set(Object.values(HERO_ART).map((a) => a?.dirs?.south).filter(Boolean))].map((s) => artCanvas('hero', s)),
  team: () => Object.values(SPECIES).filter((s) => s.stage === 1 && CREATURE[s.id]).map((s) => artCanvas('creature', s.id)),
  wpn: () => [...new Set(Object.values(WEAPONS).map((w) => w.icon))].map((id) => ICON_ART[id]?.img),
};
const NEED = { hero: 4, team: 8, wpn: 5 };
const OPTS = { hero: { cols: 4, rows: 4 }, team: { cols: 5, rows: 4 }, wpn: { cols: 4, rows: 4, size: 18 } };

// true when the kind's pattern is ready (builds it if it can)
export function cardPattern(kind) {
  if (done[kind]) return true;
  const pics = SOURCES[kind]?.().filter(Boolean) || [];
  if (pics.length < NEED[kind]) return false;
  const t = tile(pics, OPTS[kind]), root = document.documentElement.style;
  root.setProperty(`--pat-${kind}`, `url("${t.url}")`);
  root.setProperty(`--pat-${kind}-size`, `${t.w}px ${t.h}px`);
  return (done[kind] = true);
}

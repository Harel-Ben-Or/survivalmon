// (1.72) The pictures of treasure chests and artifacts (assets/sprites/chests, sheets of 64 px cells, content/chests.js says
// which cell is which). Fetched once the game is up; until then a chest is drawn as the old small one.
import { CHEST_SHEET, ART_SHEET, ROOM_PIC, CHEST_BOX, chestCell, EXTRA_CELL, ART } from '../content/chests.js';
import { snap, CREATURE, makeCreature } from './art.js';
import { getImage } from '../core/net.js';

const CELL = 64;
const load = (src) => { const im = new Image(); im.decoding = 'async'; im.src = src; return im; };
export const CHEST_IMG = { all: null, arts: null, room: null };
export function loadChestArt() {
  if (CHEST_IMG.all) return Promise.resolve();
  return Promise.all([getImage(CHEST_SHEET).then((im) => { CHEST_IMG.all = im; }), getImage(ART_SHEET).then((im) => {
    CHEST_IMG.arts = im;
    const cv = artCanvas('mimic'); if (cv) CREATURE.mimic = Object.assign(makeCreature('mimic', cv), { motion: 'hop' }); // the Mimic Tooth's monster
  })]);
}
export const loadRoom = () => (CHEST_IMG.room ||= load(ROOM_PIC));
const ok = (im) => !!im && im.complete && im.naturalWidth > 0;
export const chestReady = () => ok(CHEST_IMG.all);

// A chest standing on the ground at (x, y) on the run's canvas, in game px. k: how big (1 = 32 px a cell)
export function drawChest(ctx, c, x, y, k = 0.8, open = false) {
  if (!chestReady()) return false;
  const [col, row] = chestCell(c.t, c.land, open), [, b, l, r] = CHEST_BOX[row][col], s = (CELL / 2) * k;
  ctx.drawImage(CHEST_IMG.all, col * CELL, row * CELL, CELL, CELL, snap(x - ((l + r) / 2 / CELL) * s), snap(y - (b / CELL) * s), s, s);
  return true;
}

// A cell as its own canvas (the opening show draws these), kept once cut
const cuts = new Map();
export function cellCanvas(im, i, j = 0) {
  const key = `${im === CHEST_IMG.all ? 'c' : 'a'}${i}_${j}`;
  let cv = cuts.get(key);
  if (cv || !ok(im)) return cv || null;
  cv = document.createElement('canvas'); cv.width = cv.height = CELL;
  cv.getContext('2d').drawImage(im, i * CELL, j * CELL, CELL, CELL, 0, 0, CELL, CELL);
  cuts.set(key, cv);
  return cv;
}
export const chestCanvas = (c, open = false) => { const [i, j] = chestCell(c.t, c.land, open); return cellCanvas(CHEST_IMG.all, i, j); };
const artCell = (id) => ART[id]?.i ?? EXTRA_CELL[id];
export const artCanvas = (id) => { const n = artCell(id); return cellCanvas(CHEST_IMG.arts, n % 9, Math.floor(n / 9)); };

// The same pictures in a page, as an <i> with the sheet behind it: px = its size on the screen
const pic = (src, i, j, cols, rows, px, cls) => `<i class="ch-i${cls ? ` ${cls}` : ''}" style="width:${px}px;height:${px}px;background-image:url(${src});background-size:${cols * px}px ${rows * px}px;background-position:${-i * px}px ${-j * px}px"></i>`;
export const chestHTML = (c, px = 48, { open = false, cls = '' } = {}) => { const [i, j] = chestCell(c.t, c.land, open); return pic(CHEST_SHEET, i, j, 9, 10, px, cls); };
export const artHTML = (id, px = 48, cls = '') => { const n = artCell(id); return pic(ART_SHEET, n % 9, Math.floor(n / 9), 9, 4, px, cls); };

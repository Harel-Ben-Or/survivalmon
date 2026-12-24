// Overworld ground drawn from PixelLab Wang tilesets on a dual grid, cached in chunks.
// Dual grid: each drawn cell is centred on a tile corner and its 4 corners are the 4 tiles
// around that corner, so terrain edges line up exactly with tile (collision) edges.
import { WS, DECAL_ART } from '../gfx/art.js';
import { getImage, getJSON } from '../core/net.js';
import { SPR } from '../gfx/assets.js';
import { T, TILE } from './world.js';

const CH = 16;                 // tiles per chunk side
const MAX_CHUNKS = 36;
// Draw order: later terrains sit on top where two meet.
// (1.64) A third entry is a skin (world.js SKIN): that land's own forest floor and ponds (fire: fallen ember
// leaves and lava, storm: shaded snow and ice), drawn instead of the usual ones for tiles with that skin;
// the Lakelands' marsh and the Quarry's slate are their sand and gravel, with their own forest floors.
const ORDER = [['dark', T.DARK, 0], ['emberwood', T.DARK, 1], ['snowwood', T.DARK, 2], ['swampwood', T.DARK, 3], ['scree', T.DARK, 4], ['leafwood', T.DARK, 6], ['glademoss', T.DARK, 7], ['nightmoss', T.DARK, 8], ['palmwood', T.DARK, 9], ['lilaccloud', T.DARK, 10], ['farm', T.FARM],
  ['sand', T.SAND, 0], ['marsh', T.SAND, 3], ['beachsand', T.SAND, 9], ['ash', T.ASH], ['gravel', T.GRAVEL, 0], ['slate', T.GRAVEL, 4], ['frost', T.FROST],
  ['blossom', T.BLOSSOM], ['hollow', T.HOLLOW], ['cloud', T.CLOUD], ['dirt', T.DIRT], ['stone', T.STONE], ['water', T.WATER, 0], ['lava', T.WATER, 1], ['ice', T.WATER, 2], ['lagoon', T.WATER, 9], ['skypool', T.WATER, 10]];
// (1.64) the ground a skinned land lays under everything that isn't grass (where the drawn edges leave gaps)
const BASE = { 1: 'ash', 2: 'frost', 3: 'marsh', 4: 'slate', 5: 'marsh', 7: 'blossom', 8: 'hollow', 9: 'beachsand', 10: 'cloud' }; // (5: a Lakelands beach; the meadow's is the grass)

function loadImage(src) {
  const lp = (window.__loadProgress ||= { total: 0, done: 0 }); // counted for the loading screen
  lp.total++;
  return getImage(src.replace(/\.png$/, '.webp')).then((img) => { lp.done++; return img; }); // (.webp: see tools/webp.py)
}

export class TileGround {
  static async load(base = 'assets/sprites/tiles') {
    try {
      const cfg = await getJSON(`${base}/tiles.json`);
      if (!cfg) return null;
      // (1.78: all at once, and the lands that share a sheet ask for it once)
      const of = (s) => s.overlay || s.img, files = [...new Set([cfg.sets.dirt.img, ...Object.values(cfg.sets).map(of)])];
      const got = Object.fromEntries(await Promise.all(files.map(async (f) => [f, await loadImage(`${base}/${f}`)])));
      if (Object.values(got).includes(null)) return null;
      const grass = got[cfg.sets.dirt.img], sheets = Object.fromEntries(Object.entries(cfg.sets).map(([k, s]) => [k, got[of(s)]]));
      return new TileGround(cfg, sheets, grass);
    } catch { return null; }
  }
  constructor(cfg, sheets, grass) {
    this.cfg = cfg; this.sheets = sheets; this.grass = grass;
    this.ts = cfg.size; // native tile size
    this.cache = new Map();
    // which skins have their own ground here (a tile whose skin has none is drawn the usual way)
    this.hasSkin = new Set(ORDER.filter(([k, , sk]) => sk && cfg.sets[k]).map(([, t, sk]) => `${t}:${sk}`));
  }
  attach(world) { this.world = world; this.cache.clear(); this.old = null; }
  // (1.84) The land changed in front of the hero (World.fadeVale): the pieces of ground as they were stay on top and fade out
  // (oldA: how much of them still shows). The new ones are painted under them one every second picture, so the game never stops for them:
  // `behind` says some on screen are still to come. parts: the world's chunks that changed.
  change(parts) {
    const span = CH * TILE;
    this.old = new Map(); this.oldA = 1; this.behind = true; this.rest = 1;
    for (const [key, c] of [...this.cache]) {
      const [cx, cy] = key.split(',').map(Number), x = cx * span, y = cy * span, m = 80; // (m: what lies near a piece's edge is drawn on it too)
      if (!parts.some((p) => p.tx0 * TILE < x + span + m && (p.tx0 + 32) * TILE > x - m && p.ty0 * TILE < y + span + m && (p.ty0 + 32) * TILE > y - m)) continue;
      this.old.set(key, c); this.cache.delete(key);
    }
  }
  changing(x, y) { return !!this.old?.has(`${Math.floor(x / (CH * TILE))},${Math.floor(y / (CH * TILE))}`); } // is the ground at a spot (px) one of them?

  chunk(cx, cy) {
    const key = `${cx},${cy}`;
    let c = this.cache.get(key);
    if (c) { this.cache.delete(key); this.cache.set(key, c); return c; } // keep most recent last
    c = this.render(cx, cy);
    this.cache.set(key, c);
    if (this.cache.size > MAX_CHUNKS) this.cache.delete(this.cache.keys().next().value);
    return c;
  }

  render(cx, cy) {
    const w = this.world, ts = this.ts, size = CH * ts;
    const cv = document.createElement('canvas');
    cv.width = size; cv.height = size;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    const tx0 = cx * CH, ty0 = cy * CH;
    // 1) uniform grass everywhere
    const [gx, gy] = this.cfg.grass;
    for (let y = 0; y < CH; y++) for (let x = 0; x < CH; x++) g.drawImage(this.grass, gx, gy, ts, ts, x * ts, y * ts, ts, ts);
    const at = (x, y) => w.tileAt(x, y);
    const sk = w.skinAt ? (x, y) => w.skinAt(x, y) : () => 0; // (the town has no skins)
    // 1b) (1.64) a land with its own look: its ground under every corner where none of the 4 tiles is grass
    for (let vy = 0; vy <= CH; vy++) for (let vx = 0; vx <= CH; vx++) {
      const X = tx0 + vx, Y = ty0 + vy, s = sk(X, Y), key = BASE[s];
      if (!key || !this.cfg.sets[key]) continue;
      if (at(X - 1, Y - 1) === T.GRASS || at(X, Y - 1) === T.GRASS || at(X - 1, Y) === T.GRASS || at(X, Y) === T.GRASS) continue;
      if (!sk(X - 1, Y - 1) || !sk(X, Y - 1) || !sk(X - 1, Y)) continue; // (where two such lands meet, either ground will do)
      const p = this.cfg.sets[key].tiles[15];
      g.drawImage(this.sheets[key], p[0], p[1], ts, ts, vx * ts - ts / 2, vy * ts - ts / 2, ts, ts);
    }
    // 2) terrain overlays on the dual grid
    for (const [key, type, skin] of ORDER) {
      if (!this.cfg.sets[key]) continue; // an older tiles.json without this ground
      const lut = this.cfg.sets[key].tiles, img = this.sheets[key];
      const is = skin === undefined ? (x, y) => at(x, y) === type
        : (x, y) => { if (at(x, y) !== type) return false; const s = sk(x, y); return (this.hasSkin.has(`${type}:${s}`) ? s : 0) === skin; };
      for (let vy = 0; vy <= CH; vy++) for (let vx = 0; vx <= CH; vx++) {
        const X = tx0 + vx, Y = ty0 + vy;
        const m = is(X - 1, Y - 1) * 8 + is(X, Y - 1) * 4 + is(X - 1, Y) * 2 + is(X, Y) * 1;
        if (!m) continue;
        const p = lut[m];
        if (!p) continue;
        g.drawImage(img, p[0], p[1], ts, ts, vx * ts - ts / 2, vy * ts - ts / 2, ts, ts);
      }
    }
    // everything below is placed in logical units
    g.scale(WS, WS);
    const ox = tx0 * TILE, oy = ty0 * TILE, span = CH * TILE;
    const near = (x, y, m) => x > ox - m && x < ox + span + m && y > oy - m && y < oy + span + m;
    // the endless world keeps decals per chunk: read the chunks this piece of ground overlaps
    const parts = w.infinite ? w.chunksIn(ox - 70, oy - 70, ox + span + 70, oy + span + 70) : [w];
    const baked = parts.flatMap((p) => p.baked), shadows = parts.flatMap((p) => p.shadows), tall = parts.flatMap((p) => p.bakedTall);
    // 3) decals (flowers, tufts, crops, lily pads, pebbles)
    for (const d of baked) {
      if (!near(d.x, d.y, 24)) continue;
      const art = d.name && DECAL_ART[d.name];
      if (art) g.drawImage(art.img, Math.round(d.x - ox), Math.round(d.y - oy), art.w, art.h);
      else if (d.pc) { d.cv = d.cv || d.pc.toCanvas(); g.drawImage(d.cv, Math.round(d.x - ox), Math.round(d.y - oy)); }
      // (no picture at all, e.g. the decal sheet failed to load: skip it rather than lose the ground)
    }
    // 4) soft shadows under trees and buildings (a: how dark, 1 = normal)
    const shade = this.shade || '20,40,10'; // (1.75: bluish on snow)
    g.fillStyle = `rgba(${shade},0.22)`;
    for (const s of shadows) {
      if (!near(s.x, s.y, s.rx + 2)) continue;
      g.globalAlpha = Math.min(1, s.a ?? 1);
      if (s.a > 1) g.fillStyle = `rgba(${shade},${(0.22 * s.a).toFixed(3)})`;
      g.beginPath(); g.ellipse(s.x - ox, s.y - oy, s.rx, s.ry, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = `rgba(${shade},0.22)`;
    }
    g.globalAlpha = 1;
    // 5) the border forest is baked in (it can never be walked behind)
    for (const it of tall) {
      const s = SPR[it.spr];
      if (!s?.frames?.[0] || !near(it.x, it.y, 70)) continue;
      g.fillStyle = 'rgba(20,40,10,0.22)';
      g.beginPath(); g.ellipse(it.x - ox, it.y - oy - 1, 11, 4, 0, 0, Math.PI * 2); g.fill();
      g.drawImage(s.frames[0], Math.round(it.x - s.ax - ox), Math.round(it.y - s.ay - oy), s.w, s.h);
    }
    return cv;
  }

  draw(ctx, cam, view) {
    const span = CH * TILE;
    const c0 = Math.floor(cam.x / span), c1 = Math.floor((cam.x + view.w) / span);
    const r0 = Math.floor(cam.y / span), r1 = Math.floor((cam.y + view.h) / span);
    // a fixed map (the town) is clipped to its size; the endless world goes on in every direction
    const inf = this.world.infinite;
    const maxC = inf ? Infinity : Math.ceil(this.world.w / CH) - 1, maxR = inf ? Infinity : Math.ceil(this.world.h / CH) - 1;
    let made = !!this.old && this.rest > 0; this.behind = false;
    if (made) this.rest--;
    for (let cy = inf ? r0 : Math.max(0, r0); cy <= Math.min(maxR, r1); cy++) {
      for (let cx = inf ? c0 : Math.max(0, c0); cx <= Math.min(maxC, c1); cx++) {
        let c;
        const key = `${cx},${cy}`, old = this.old?.get(key);
        if (old && !this.cache.has(key)) {
          if (made) { this.behind = true; ctx.drawImage(old, cx * span - cam.x, cy * span - cam.y, span, span); continue; }
          made = true; this.rest = 1;
        }
        try { c = this.chunk(cx, cy); } catch (e) { console.warn('ground chunk failed', cx, cy, e); continue; } // one bad piece never blanks the rest
        ctx.drawImage(c, cx * span - cam.x, cy * span - cam.y, span, span);
        if (old && this.oldA > 0) { ctx.globalAlpha = this.oldA; ctx.drawImage(old, cx * span - cam.x, cy * span - cam.y, span, span); ctx.globalAlpha = 1; }
      }
    }
  }
}

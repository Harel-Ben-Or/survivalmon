// The town hub: the Village Square map (no combat), its collision and doors, plus the Game
// methods for walking it. Buildings that aren't built yet show "opens later".
// Every building stands on its own yard (dirt, gravel, cobbles or petals) with bushes and flowers
// along its base and trees in the gaps behind it, so it sits in the land instead of on top of it.
import { Input } from '../core/input.js';
import { Audio } from '../core/audio.js';
import { SPR, PC } from '../gfx/assets.js';
import { CREATURE, creatureMotion, drawCreature, drawStarShine, drawVfx, vfxHitTime, ANIM_FPS, snap, WS, NPC_ART, drawNpcArt, dir8 } from '../gfx/art.js';
import { eggCanvas, EGG_SIZE } from '../gfx/eggs.js';
import { UNLOCK_TEXT, buildMins } from '../content/buildings.js';
import { TOWN_W, TOWN_H, WALL, GATE_HALF, GATES_AT, outside, wallTop, wallBottom, wallHalf, wallLine } from '../content/town_plan.js';
import { WALLS, WALL_TALL, WALL_THICK } from '../content/town_wall_sheet.js';
import { loadTownWall, loadTownWinter, townWallLevel } from '../gfx/art.js';
import { townLook, TOWN_LOOKS } from '../content/town_looks.js';
import { SPECIES } from '../content/species.js';
import { attackFx } from '../content/attack_fx.js';
import { Shrine } from '../systems/shrine.js';
import { TileGround } from './tileground.js';
import { T, TILE } from './world.js';
import { mulberry32, rand, dist2, TAU } from '../core/util.js';
import { Player } from '../entities/player.js';
import { Pet } from '../entities/pet.js';
import { Box } from '../systems/collection.js';
import { Meta } from '../systems/meta.js';
import { NPCS, NPC_IDS } from '../content/npcs.js';
import { buildTownRoom, TOWN_ROOM_IDS } from './interior.js';
import { gateSide, gateName, gateLevel } from '../content/gates.js';
import { tdOpen } from '../td/td.js';
import { lightsOf, TownSky } from './townsky.js';
import { Sky } from '../systems/sky.js';
import { CHRISTMAS_GIFT } from '../content/costumes.js';
import { CHRISTMAS_THINGS, CHRISTMAS_STRINGS, CHRISTMAS_HATS, PRESENT_AT } from '../content/season.js';
import { Presents } from '../systems/presents.js';

// (1.75) Round Town (the owner's pick, Dec 22): a wall around everything (it grows with the Gatehouse), a gate on each side, the square in the
// middle and a ring road past every door. Everything below is in tiles (16 px), from the town's top left.
const W = TOWN_W, H = TOWN_H; // the plan's sizes: content/town_plan.js
const SQUARE = { x: 29, y: 20.3, r: 4.2 };
const RING = { x: 29, y: 19.8, rx: 10.3, ry: 9 };
const PASTURE = [38, 25, 48, 34]; // the Ranch's fence
// at = where the middle of its door stands (the foot of its picture); yard = the ground it stands on;
// always = open from the start, the others unlock as you play. How it looks: content/town_looks.js.
const BUILDINGS = [
  // The gates (content/gates.js), all there from the start, each with its guard (content/npcs.js). They
  // lead to the wild (Choose your team), not into a room; a guard turns you back from a gate until
  // you've beaten the Night Lord past the gate before it.
  { id: 'gate', name: 'North Gate', at: GATES_AT.north, always: true, gate: 'north', tier: 0 },
  { id: 'gate_s', name: 'South Gate', at: GATES_AT.south, always: true, gate: 'south', tier: 2 },
  { id: 'gate_e', name: 'East Gate', at: GATES_AT.east, always: true, gate: 'east', tier: 1 },
  { id: 'gate_w', name: 'West Gate', at: GATES_AT.west, always: true, gate: 'west', tier: 3 },
  { id: 'training', name: 'Training Hall', at: [20.4, 10.8], always: true, yard: T.DIRT },
  { id: 'workshop', name: 'Workshop', at: [37.6, 10.8], yard: T.GRAVEL },
  { id: 'shrine', name: 'Spirit Shrine', at: [12.2, 13.8], yard: T.STONE },
  { id: 'hall', name: 'Hall of Fame', at: [45.8, 13.8], yard: T.STONE }, // the ranking (Champion Brann)
  { id: 'clinic', name: 'Clinic', at: [10.2, 21.9], yard: T.DIRT },
  { id: 'survilection', name: 'Survilection', at: [47.8, 21.9], yard: T.STONE },
  { id: 'vault', name: 'Treasure Vault', at: [23.1, 16.8], yard: T.STONE }, // (1.72) artifacts and chests left for later (ui/chest_ui.js)
  { id: 'merchant', name: 'Merchant', at: [35.3, 17], yard: T.STONE },
  { id: 'hatchery', name: 'Hatchery', at: [14.4, 32], always: true, yard: T.DIRT },
  { id: 'ranch', name: 'Ranch', at: [33.9, 34.8], always: true, yard: T.DIRT }, // the pasture is beside it
  { id: 'watchtower', name: 'Watchtower', at: [21, 39.9], yard: T.DIRT }, // Tower Defense (td/td.js): opens with 5 different basic mons
  // (1.24) Infiniwild: always there, glowing by the southern wall; it opens once every gate is won at Lv 4 (the Scar),
  // and its keeper inside sends you in at the Depth you pick
  { id: 'portal', name: 'Starfall Tower', spr: 'town_portal', at: [38, 40.5], bushes: false, shut: 'sealed' }, // (1.24) a piece of the star hit it; Infiniwild is through its portal
];
// Props around each building: [sprite, side (-1 left, 1 right), gap from its wall, dy] (logical px)
const DECOR = {
  training: [['town_dummy', 1, 12, 8], ['town_dummy', 1, 25, 16], ['barrel', -1, 8, 4]],
  workshop: [['node_wood', 1, 14, -2], ['barrel', 1, 10, 12], ['node_iron', 1, 30, 6]],
  shrine: [['rock_big', -1, 9, 4], ['rock', 1, 8, 6]],
  clinic: [['pot', -1, 8, 4], ['pot', 1, 8, 4]],
  merchant: [['barrel', 1, 9, 2], ['pot', 1, 18, 8]],
  survilection: [['pot', -1, 8, 5], ['pot', 1, 8, 5]],
  hatchery: [['hay', -1, 12, 2]],
  ranch: [['hay', -1, 12, 3]],
  watchtower: [['barrel', -1, 9, 3], ['crate', 1, 10, 4]],
};
const FLOWERS = ['flower_r', 'flower_w', 'flower_y', 'flower_p', 'flower_b'];
const RANCH_MAX = 14; // survivalmons shown roaming the pasture
// where each gate's guard stands, from the gate's door: beside the way in, on the town side
// Each gate's guard stands in the middle of the gate, a step toward town, so starting a run always
// means talking to them (the gates themselves have no door prompt). How far in from the gate's middle,
// and which way they face.
const GUARD_STEP = { north: 14, south: 16, east: 42, west: 42 };
const GUARD_FACE = { north: 'south', south: 'south', east: 'west', west: 'east' };
// where you come back from a run: this far in from the gate's middle (clear of the South Gate's arch)
const SPAWN_STEP = { north: 46, south: 112, east: 76, west: 76 };
const SPOTS_MAX = 6;  // training dummies the Ranch can hold
// How far from its dummy each kind of attacker stands
const STAND = { shooter: 32, zapper: 34, lobber: 34, slam: 20, aura: 14, support: 14, roller: 30 };

// every building's level in one word: another one means the town is laid out again
const townLooks = () => (Sky.christmas() && SPR.xtree ? 'x' : '') + Object.keys(TOWN_LOOKS).map((id) => (Array.isArray(TOWN_LOOKS[id]) ? Meta.buildingLevel(id) : '')).join('');

export class Town {
  constructor() {
    this.w = W; this.h = H;
    this.pw = this.w * TILE; this.ph = this.h * TILE;
    this.tiles = new Uint8Array(this.w * this.h);
    this.looks = townLooks();
    this.baked = []; this.bakedTall = []; this.shadows = [];
    this.objects = []; this.solids = []; this.doors = []; this.ranch = []; this.dummies = []; this.trainees = [];
    this.rng = mulberry32(11);
    this.noiseGrid = Array.from({ length: 64 * 64 }, () => this.rng());
    this.build();
  }
  r() { return this.rng(); }
  pick(list) { return list[Math.floor(this.r() * list.length)]; }
  tileAt(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.tiles[y * this.w + x] : T.DARK; }
  set(x, y, t) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.tiles[y * this.w + x] = t; }
  rect(t, x0, y0, x1, y1) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, t); }
  disc(t, cx, cy, r) {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if (Math.hypot(x - cx, y - cy) <= r) this.set(x, y, t);
  }
  // A winding path through the given tile points; half-tile points give a 2-tile-wide path
  road(t, pts, r = 0.75) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1], n = Math.ceil(Math.hypot(bx - ax, by - ay) * 3);
      for (let k = 0; k <= n; k++) this.disc(t, ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n, r);
    }
  }
  // Smooth value noise in 0..1, about 4 tiles per bump
  noise(x, y) {
    const fx = x / 4, fy = y / 4, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const v = (a, b) => this.noiseGrid[(b & 63) * 64 + (a & 63)];
    const s = (t) => t * t * (3 - 2 * t), u = s(tx), w = s(ty);
    return (v(ix, iy) * (1 - u) + v(ix + 1, iy) * u) * (1 - w) + (v(ix, iy + 1) * (1 - u) + v(ix + 1, iy + 1) * u) * w;
  }
  solid(x, y, w, h) { this.solids.push({ x, y, w, h }); }
  // A prop standing on (x, y) with a small footprint at its base
  prop(spr, x, y, fw = 10, fh = 5, fade = false) {
    if (!SPR[spr]) return;
    this.objects.push({ spr, x, y, sortY: y, fade });
    if (fw) this.solid(x - fw / 2, y - fh, fw, fh);
  }
  tree(spr, x, y) { this.prop(spr, x, y, 6, 3, true); this.shadows.push({ x, y: y - 1, rx: 13, ry: 5 }); } // only the trunk blocks
  decal(name, x, y) { this.baked.push({ name, pc: PC[name], x: Math.round(x), y: Math.round(y) }); }

  building(b) {
    if (b.gate === 'east' || b.gate === 'west') { this.sideGate(b, Math.round(b.at[0] * TILE), Math.round(b.at[1] * TILE)); return; }
    const lv = b.gate && !b.spr ? 'gate' : b.id, spr = b.spr || townLook(lv, Meta.buildingLevel(lv)) || townLook(lv);
    const s = SPR[spr], [x, y] = b.at.map((v) => Math.round(v * TILE));
    if (!s) { this.doors.push({ ...b, x, y: y + 4, py: y - 26, mid: [x, y], toTown: [0, b.gate === 'north' ? 1 : -1], baseY: y }); return; } // art missing: the door still works
    const l = s.ax, r = s.w - s.ax; // how far it reaches left and right of its door
    this.objects.push({ spr, img: grounded(s), x, y, sortY: y, fade: true, gate: !!b.gate, b: b.gate && b.gate !== 'north' ? null : lv, up: s.h });
    // a soft shadow round the base, darkest right where the walls meet the ground
    this.shadows.push({ x: x + (r - l) / 2, y: y - 2, rx: s.w * 0.52, ry: 8, a: 0.7 });
    this.shadows.push({ x: x + (r - l) / 2, y: y - 1, rx: s.w * 0.46, ry: 3, a: 1.1 });
    if (b.gate) {
      // only its two sides block; the wall's own line closes the way past it
      const half = Math.min(GATE_HALF * TILE, s.w / 2);
      this.solid(x - half, y - 14, half - 14, 12); this.solid(x + 14, y - 14, half - 14, 12);
      this.doors.push({ ...b, x, y: y - 16, py: y - s.h + 6, mid: [x, y], toTown: [0, b.gate === 'north' ? 1 : -1], baseY: y });
      return;
    }
    // walls: the lower part of the picture, a little in from its corners (eaves and bushes don't snag
    // you); the roof above it can hide the hero walking behind
    const deep = Math.min(44, s.h * 0.5);
    this.solid(x - l * 0.8, y - deep, (l + r) * 0.8, deep - 5);
    this.doors.push({ ...b, x, y: y + 4, py: y - 30 });
    this.skirt(b, x, y, s);
  }
  // Ground the building: its yard under it, bushes on its front corners, flowers and tufts along
  // its base (clear of the door) and its own props round it.
  skirt(b, x, y, s) {
    const l = s.ax, r = s.w - s.ax, tx = Math.floor(x / TILE), ty = Math.floor((y - 1) / TILE);
    if (b.yard !== undefined) { this.rect(b.yard, tx - Math.max(1, Math.floor(l / TILE)), ty - 1, tx + Math.max(1, Math.floor(r / TILE)), ty); this.rect(b.yard, tx - 1, ty + 1, tx + 1, ty + 1); }
    for (const side of b.bushes === false ? [] : [-1, 1]) {
      const bx = x + (side < 0 ? -l : r) + side * (this.r() * 3 - 1);
      this.prop(this.r() < 0.5 ? 'bush_0' : 'bush_1', bx, y + 2, 0);
      this.shadows.push({ x: bx, y: y + 1, rx: 8, ry: 3 });
    }
    for (let px = x - l + 4; px < x + r - 4; px += 4 + this.r() * 6) {
      if (Math.abs(px - x) < 16) continue;
      this.decal(this.r() < 0.55 ? this.pick(FLOWERS) : this.pick(['tuft', 'tuft', 'tuft_d']), px - 3, y - 2 + this.r() * 5);
    }
    for (const [spr, side, gap, dy] of DECOR[b.id] || []) {
      const dx = side < 0 ? -l - gap : r + gap;
      this.prop(spr, x + dx, y + dy, 0); // barrels, hay, dummies by the doors: you walk past them, never stuck
      this.shadows.push({ x: x + dx, y: y + dy - 1, rx: Math.max(5, (SPR[spr]?.w || 10) * 0.4), ry: 2.5 });
    }
  }
  fenceRect(x0, y0, x1, y1, gaps = []) {
    const gap = (x, y) => gaps.some(([gx, gy]) => gx === x && gy === y);
    for (let x = x0; x <= x1; x++) for (const y of [y0, y1]) {
      if (gap(x, y)) continue;
      this.objects.push({ spr: 'fence_h', x: x * TILE + 8, y: y * TILE + 13, sortY: y * TILE + 13 });
      this.solid(x * TILE, y * TILE + 8, TILE, 6);
    }
    for (let y = y0 + 1; y < y1; y++) for (const x of [x0, x1]) {
      if (gap(x, y)) continue;
      this.objects.push({ spr: 'fence_v', x: x * TILE + 8, y: y * TILE + 16, sortY: y * TILE + 16 });
      this.solid(x * TILE + 5, y * TILE, 6, TILE);
    }
  }
  // The town wall (drawn by tools/town_wall.mjs, one thick curved wall cut into rows of ground): a different one for every
  // level of the Gatehouse, with that level's towers in it, lamps on its inner side, and the woods outside. Nothing can be
  // walked past it: each row is closed from the map's edge to the wall (the gates' guards stand in the openings).
  wall() {
    const lv = this.gateLv = townWallLevel() || Math.max(1, Math.min(5, Meta.buildingLevel('gate'))), half = WALL_THICK[lv] / 2, road = GATES_AT.west[1];
    WALLS[lv].forEach((p, i) => { const s = SPR[`tw_wall_${i}`]; if (s) this.objects.push({ spr: `tw_wall_${i}`, x: s.at[0], y: s.at[1], sortY: s.at[1] }); });
    // where its foot meets the ground it is darker
    for (const [x, y] of wallLine(400)) if (Math.abs(x - WALL.x) > GATE_HALF) this.shadows.push({ x: x * TILE, y: y * TILE + half - 1, rx: 11, ry: 5, a: 0.34 });
    // its towers: four in the north, four in the south (the west and the east gate have two more each)
    for (const south of [false, true]) for (const deg of south ? [40, 63, 117, 140] : [34, 62, 118, 146]) { const x = WALL.x - Math.cos((deg / 180) * Math.PI) * WALL.rx; this.tower(x * TILE, (south ? wallBottom(x) : wallTop(x)) * TILE + half + 1, south); }
    if (lv > 2) for (const deg of [22, 48, 55, 72, 79, 101, 108, 125, 132, 158]) { const x = WALL.x - Math.cos((deg / 180) * Math.PI) * WALL.rx, y = Math.round(wallTop(x) * TILE + half) + 1; this.objects.push({ spr: 'tw_walllamp', x: Math.round(x * TILE), y, sortY: y }); }
    // each row of ground is open between the wall's two sides, and down to the south gate. In the north you walk up
    // to the wall's foot; in the south you stop where its top would start to hide you
    const cx = WALL.x * TILE;
    for (let py = 0; py < this.ph; py += 8) {
      const y0 = py / TILE + 0.25, w = wallHalf(y0 > WALL.y + 5 ? y0 + 2.3 : y0 < WALL.y - 5 ? y0 - 0.7 : y0) * TILE - 13, open = w > 8 ? [[cx - w, cx + w]] : [];
      if (y0 > 40 && y0 < 46) open.push([cx - 24, cx + 24]);
      let x = 0;
      for (const [a, b] of open.sort((p, q) => p[0] - q[0])) { if (a > x) this.solid(x, py, a - x, 8); x = Math.max(x, b); }
      if (x < this.pw) this.solid(x, py, this.pw - x, 8);
    }
    // outside: the forest floor, and trees all round (none in front of the southern wall, which they'd hide)
    const kinds = ['tree_dark_0', 'tree_dark_1', 'tree_dark_2', 'pine_0', 'pine_1', 'tree_dark_0', 'pine_0'];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (outside(x + 0.5, y + 0.5) > 0.6) this.set(x, y, T.DARK);
    for (let y = -1; y <= H + 2; y += 1.2) for (let x = -1; x <= W + 1; x += 1.45) {
      const in_ = Math.abs(x - WALL.x) < WALL.rx;
      if (outside(x, y) < 1.2 || (in_ && y < WALL.y && y > wallTop(x) - 1.7) || (in_ && y > WALL.y && y < wallBottom(x) + 3.2) || (Math.abs(x - WALL.x) < 3 && Math.abs(y - WALL.y) > 10) || Math.abs(y - road) < 2.4) continue;
      const jx = (x + (this.r() - 0.5) * 0.7) * TILE + 8, jy = (y + (this.r() - 0.5) * 0.5) * TILE + 14;
      this.objects.push({ spr: this.pick(kinds), x: jx, y: jy, sortY: y < WALL.y ? jy - 1000 : jy }); // (north of the wall they stand behind all of it)
    }
  }
  // one of the wall's towers, standing on (x, y); each level of the Gatehouse has its own. behind: the wall runs on in front of
  // it and hides its lower windows, so those don't light up at night (lightsOf in townsky.js)
  tower(x, y, behind = false) {
    x = Math.round(x); y = Math.round(y);
    this.objects.push({ spr: `tw_tower_${this.gateLv}`, x, y, sortY: y, fade: true, dark: behind ? WALL_TALL[this.gateLv] + 4 : 0 });
    this.shadows.push({ x, y: y - 1, rx: 17, ry: 6, a: 0.8 });
  }
  // The west and the east gate, seen from the side (the owner's idea): two of that level's towers, one at each edge of the road,
  // and the wall going on over the road between them. The way in is dark, with a lantern on each side, and the guard stands
  // right in front (makeVillagers).
  sideGate(b, x, y) {
    const m = b.gate === 'east' ? -1 : 1, tall = SPR[`tw_tower_${this.gateLv}`]?.h || 80; // m: which way the town is
    for (const py of [y - 10, y + 4 + tall]) { const px = (WALL.x - m * wallHalf(py / TILE)) * TILE; this.tower(px, py, true); this.solid(px - 15, py - 9, 30, 9); }
    for (const k of [0, 1, 2, 3]) for (const e of [1, -1]) this.shadows.push({ x: x + e * m * (12 + k * 3), y, rx: 7, ry: 17, a: 1.1 - k * 0.2 });
    for (const dy of [-21, 23]) { const lx = x + m * 30, ly = y + dy; this.objects.push({ spr: m > 0 ? 'tw_lantern_l' : 'tw_lantern', x: lx, y: ly, sortY: ly }); this.shadows.push({ x: lx, y: ly - 1, rx: 5, ry: 2 }); }
    this.doors.push({ ...b, x, y, py: y - tall - 4, mid: [x, y + 4], toTown: [m, 0], baseY: y + 20 });
  }
  flowers(n, x0, y0, x1, y1) {
    const names = [...FLOWERS, 'tuft', 'tuft', 'tuft', 'tuft_d', 'tuft_d'];
    for (let i = 0; i < n; i++) {
      const tx = x0 + Math.floor(this.r() * (x1 - x0 + 1)), ty = y0 + Math.floor(this.r() * (y1 - y0 + 1));
      const t = this.tileAt(tx, ty);
      if (t !== T.GRASS && t !== T.BLOSSOM && t !== T.DARK) continue;
      this.decal(this.pick(names), tx * TILE + Math.floor(this.r() * 10), ty * TILE + Math.floor(this.r() * 10));
    }
  }

  build() {
    const at = (tx, ty) => [Math.round(tx * TILE), Math.round(ty * TILE)];
    this.wall();
    const S = SQUARE, R = RING, cx = WALL.x;
    // the paved roads: one from each gate to the square, and the ring round it
    this.road(T.STONE, [[cx, 3], [cx, 17]], 1); this.road(T.STONE, [[cx, 24], [cx, 48]], 1);
    for (const m of [-1, 1]) this.road(T.STONE, [[cx + m * 29, 23.7], [cx + m * 17, 23.7], [cx + m * 10, 21.9], [cx + m * 4, 20.6]], 1);
    this.road(T.STONE, Array.from({ length: 49 }, (_, i) => { const a = (i / 48) * TAU; return [R.x + Math.cos(a) * R.rx, R.y + Math.sin(a) * R.ry]; }), 0.85);
    // a paved path from every door to the nearest road
    for (const p of [
      [[20.4, 11.2], [20.9, 12.6], [22.3, 13.4]], [[37.6, 11.2], [37.1, 12.6], [35.7, 13.4]],   // Training Hall, Workshop
      [[12.2, 14.2], [15.5, 15.6], [19.4, 16.6]], [[45.8, 14.2], [42.5, 15.6], [38.6, 16.6]],   // Spirit Shrine, Hall of Fame
      [[10.2, 22.2], [10.2, 23.7]], [[47.8, 22.2], [47.8, 23.7]],                               // Clinic, Survilection
      [[23.1, 17.2], [25.4, 18.8]], [[35.3, 17.4], [32.6, 18.8]],                               // Treasure Vault, Merchant
      [[14.4, 32.4], [17.6, 31.4], [20.9, 26.6]],                                               // Hatchery
      [[33.9, 35.2], [31.6, 35.8], [cx, 35.6]],                                                 // Ranch
      [[21, 40.2], [24.4, 39.4], [cx, 38.4]], [[38, 40.9], [33.6, 41], [cx, 39.8]],             // Watchtower, Starfall Tower
    ]) this.road(T.STONE, p, 1.12);
    this.disc(T.STONE, S.x, S.y, S.r);                                                          // the square
    // the pond in the southwest, with lily pads on it
    this.disc(T.WATER, 23.4, 34.6, 2); this.pond = { x: 23.9 * TILE, y: 34.9 * TILE };
    for (const [x, y] of [[22.4, 33.7], [24.4, 34.6], [23, 35.6]]) this.decal(this.pick(['lily_0', 'lily_1', 'lily_2']), x * TILE, y * TILE);
    this.solid(21.6 * TILE, 34 * TILE, 4.6 * TILE, 1.9 * TILE); this.solid(22.4 * TILE, 33 * TILE, 3 * TILE, 3.8 * TILE); // (its grassy corners can be walked)
    for (const b of BUILDINGS) this.building(b);
    // the square: the fountain in the middle; at Christmas the big tree, and everything that comes with it (content/season.js)
    const xmas = Sky.christmas() && !!SPR.xtree, [fx, fy] = at(S.x, S.y + (xmas ? 1.7 : 1.3));
    if (xmas) this.prop('xtree', fx, fy, 78, 20, true); else { this.prop('tw_fountain', fx, fy, 44, 20); this.fountain = { x: fx, y: fy }; }
    this.shadows.push({ x: fx, y: fy - 4, rx: xmas ? 46 : 30, ry: xmas ? 11 : 9 });
    if (xmas) {
      for (const [spr, x, y, w, h] of CHRISTMAS_THINGS) { const [px, py] = at(x, y); this.prop(spr, px, py, w, h); this.shadows.push({ x: px, y: py - 1, rx: (SPR[spr]?.w || 20) * 0.42, ry: w ? 6 : 3 }); }
      for (const [x, y] of CHRISTMAS_STRINGS) { const [px, py] = at(x, y); this.objects.push({ spr: 'xstring', x: px, y: py, sortY: py + 1 }); }
      const [gx, gy] = at(...PRESENT_AT); this.present = { x: gx, y: gy }; // (1.76) the day's present: drawn while it's there to open (renderTown)
    }
    // lanterns along every road (the ones on a road's right side hang to the left, over it)
    for (const [x, y] of [[cx - 1.7, 9], [cx - 1.7, 13.4], [cx - 1.7, 28], [cx - 1.7, 32.6], [cx - 1.7, 37.4], [cx - 1.7, 41.8], [24.9, 18], [25, 23.6], [21.5, 12.6], [18.4, 18], [19.6, 25.6], [14.4, 22.6], [15.2, 15.2], [17.4, 30.6], [23.4, 41], [10.6, 29.4]]) {
      for (const m of [1, -1]) {
        if (m < 0 && ((x === 23.4 && y === 41) || x === 10.6)) continue;
        const px = m > 0 ? x : 2 * cx - x, py = m < 0 && x === 17.4 ? 36.6 : y, [lx, ly] = at(m < 0 && x === 17.4 ? 31.4 : px, py);
        this.prop(m > 0 ? 'tw_lantern' : 'tw_lantern_l', lx, ly, 0); this.shadows.push({ x: lx, y: ly - 1, rx: 5, ry: 2 });
      }
    }
    for (const [x, y, spr] of [[35.2, 40.2, '']]) { const [lx, ly] = at(x, y); this.prop(`tw_lantern${spr}`, lx, ly, 0); this.shadows.push({ x: lx, y: ly - 1, rx: 5, ry: 2 }); }
    // flower beds and benches
    for (const [x, y] of [[26, 10.8], [32, 10.8], [24.6, 27.2], [33.4, 27.2], [25.4, 31], [32.6, 31]]) { const [bx, by] = at(x, y); this.prop('tw_flowerbed', bx, by, 36, 5); }
    for (const [x, y] of [[26.2, 17.4], [31.8, 17.4], [26.4, 34], [20.2, 33]]) { const [bx, by] = at(x, y); this.prop('tw_bench', bx, by, 26, 5); this.shadows.push({ x: bx, y: by, rx: 14, ry: 3 }); }
    // the golden statues of the first four survivalmons, in front of the Hall of Fame
    [['emberpup', 41.5, 14.7], ['leafkit', 43.4, 16.3], ['voltowl', 48, 16.4], ['puddlit', 49.3, 15.1]].forEach(([id, x, y]) => { const [sx, sy] = at(x, y); this.prop(`tstat_${id}`, sx, sy, 12, 5); this.shadows.push({ x: sx, y: sy, rx: 9, ry: 3 }); });
    if (xmas) for (const [x, y, row] of CHRISTMAS_HATS) this.objects.push({ spr: 'xhat', x, y, sortY: row * TILE + 0.5 });
    // Ranch: the pasture beside the Ranch house, where every survivalmon you own roams, with the
    // training dummies in it (you go in through the house)
    this.fenceRect(...PASTURE);
    this.pasture = { x0: (PASTURE[0] + 1) * TILE + 4, y0: (PASTURE[1] + 1) * TILE + 8, x1: PASTURE[2] * TILE - 4, y1: PASTURE[3] * TILE + 2 };
    // (1.31) up to 6 nests (the Hatchery's level opens them): bred eggs wait here
    this.nests = [[18.8, 33.4], [20, 33.9], [21.1, 33.3], [18.3, 34.7], [19.5, 35.2], [20.8, 35.6]].map(([x, y]) => ({ x: x * TILE - 24, y: y * TILE + 8 }));
    // trees in the gaps behind the buildings, and a few in the open
    for (const [s, x, y] of [
      ['tree_green_0', 16.4, 9.8], ['tree_pink_0', 24.9, 8.6], ['tree_green_1', 33.2, 8.4], ['tree_autumn_0', 41.8, 9.6], ['pine_0', 8.4, 15.6], ['tree_dark_0', 6.6, 19.8],
      ['tree_autumn_0', 16.2, 19.6], ['tree_green_0', 41.6, 19.8], ['pine_1', 51.6, 18.8], ['tree_green_1', 51.8, 21.2], ['tree_pink_1', 7.2, 27.6], ['tree_green_0', 9.4, 34.6], ['tree_dark_1', 12.6, 36.8],
      ['tree_pink_0', 25.4, 26], ['tree_pink_1', 32.8, 26], ['tree_green_1', 17, 27.4], ['tree_autumn_0', 16.6, 38.2], ['tree_dark_0', 32.2, 38.2], ['tree_autumn_0', 43.4, 38.2], ['pine_0', 51, 27.4], ['tree_green_1', 50.6, 32.4],
      ['tree_green_0', 25.9, 36.4], ['tree_green_0', 26.2, 41.8],
    ]) this.tree(s, x * TILE, y * TILE);
    for (const [s, x, y] of [['bush_1', 25, 32.4], ['bush_0', 21.2, 32.4], ['stump', 13.4, 26.4], ['rock_big', 8.6, 31], ['bush_1', 40.8, 23], ['rock', 17.6, 22.6], ['bush_0', 27, 29.4], ['rock', 41.4, 37], ['stump', 45.6, 36.6], ['bush_0', 31, 29.6]]) {
      this.prop(s, x * TILE, y * TILE, 0); this.shadows.push({ x: x * TILE, y: y * TILE - 1, rx: 7, ry: 2.5 }); // walk-through
    }
    this.flowers(260, 3, 4, W - 4, H - 4);
    // a flower meadow round the Hatchery
    const hx = 14.4 * TILE, hy = 31 * TILE;
    for (let i = 0; i < 30; i++) {
      const a = this.r() * TAU, d = 56 + this.r() * 26, x = hx + Math.cos(a) * d, y = hy + Math.sin(a) * d * 0.6;
      const t = this.tileAt(Math.floor(x / TILE), Math.floor(y / TILE));
      if (t === T.GRASS || t === T.DARK) this.decal(this.pick(['flower_p', 'flower_w', 'flower_p', 'flower_y', 'flower_b']), x, y);
    }
    this.spawn = xmas ? { x: 25.3 * TILE, y: 19 * TILE } : { x: cx * TILE, y: 25.4 * TILE }; // (at Christmas beside the tree, so you see all of it)
    this.gateSpawn = { x: cx * TILE, y: 8 * TILE };
    // where you come back from a run through each gate
    this.gateSpawns = {};
    for (const d of this.doors) if (d.gate) this.gateSpawns[d.gate] = { x: d.mid[0] + d.toTown[0] * SPAWN_STEP[d.gate], y: d.mid[1] + d.toTown[1] * SPAWN_STEP[d.gate] };
    this.gateSpawn = this.gateSpawns.north || this.gateSpawn;
  }

  // every lantern and lit window in town (townsky.js); made again when a building's look changes
  lights() { return (this.lit ||= lightsOf(this.objects)); }

  // ---------------------------------------------------------------- the villagers
  // Open ground the villagers wander between: clear of buildings, the pond, the pasture and the forest
  walkSpots() {
    if (this.spots) return this.spots;
    const spots = [], P = this.pasture;
    for (let ty = 7, half; ty < this.h - 5; ty++) for (let tx = 4; tx < this.w - 4; tx++) {
      if (tx === 4) half = wallHalf(ty) - 2;
      const x = tx * TILE + 8, y = ty * TILE + 8, t = this.tileAt(tx, ty);
      if (t === T.DARK || t === T.WATER || Math.abs(x / TILE - WALL.x) > half) continue;
      if (P && x > P.x0 - 12 && x < P.x1 + 12 && y > P.y0 - 12 && y < P.y1 + 12) continue;
      if (this.clearAt(x, y, 9)) spots.push({ x, y });
    }
    return (this.spots = spots);
  }
  // Is (x, y) hidden behind a building or tree, inside its picture above its base? (the renderer fades
  // one when the hero or the team is there; a survivalmon picking where to stand avoids these spots)
  hides(x, y) {
    for (const o of this.objects) {
      if (!o.fade || y >= o.sortY - 1) continue;
      const s = SPR[o.spr];
      if (s && y > o.y - s.ay + 6 && x > o.x - s.ax + 3 && x < o.x - s.ax + s.w - 3) return true;
    }
    return false;
  }
  clearAt(x, y, r = 6) {
    const x0 = x - r, x1 = x + r, y0 = y - 4, y1 = y + 2;
    return !this.solids.some((s) => x0 < s.x + s.w && x1 > s.x && y0 < s.y + s.h && y1 > s.y);
  }
  // Nothing in the way walking straight from a to b?
  clearLine(ax, ay, bx, by) {
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 6);
    for (let i = 1; i <= n; i++) if (!this.clearAt(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n)) return false;
    return true;
  }
  // The wanderers, the guard by the gate and the Merchant at the stall (once it has opened)
  makeVillagers(merchantOpen) {
    const spots = this.walkSpots(), rng = mulberry32(77);
    this.solids = this.solids.filter((s) => !s.npc);
    this.npcs = [];
    NPC_IDS.filter((id) => NPCS[id].home === 'roam').forEach((id, i) => {
      const s = spots[Math.floor(rng() * spots.length)];
      this.npcs.push({ id, x: s.x, y: s.y, tx: s.x, ty: s.y, dir: 'south', moving: false, wait: 0.5 + rng() * 3, seed: i * 1.7 });
    });
    const stand = (id, x, y, dir = 'south', sortY) => {
      this.npcs.push({ id, x, y, dir, still: true, seed: x * 0.13, sortY, face: dir });
      this.solids.push({ x: x - 6, y: y - 5, w: 12, h: 7, npc: true });
    };
    const stall = this.doors.find((d) => d.id === 'merchant');
    for (const id of NPC_IDS.filter((i) => NPCS[i].gate)) {
      const side = NPCS[id].gate, d = this.doors.find((x) => x.gate === side), k = GUARD_STEP[side];
      if (d?.mid) stand(id, d.mid[0] + d.toTown[0] * k, d.mid[1] + d.toTown[1] * k, GUARD_FACE[side], side === 'north' ? undefined : d.baseY + 1);
    }
    if (stall && merchantOpen) stand('mags', stall.x - 22, stall.y + 6);
    // (1.24) Keeper Vesper guards the sealed Starfall Tower from outside; once it opens, inside (interior.js)
    const tower = this.doors.find((d) => d.id === 'portal');
    if (tower && !Meta.isUnlocked('portal')) stand('vesper', tower.x + 24, tower.y + 6, 'south');
  }
  // Someone leaves the map for good (Vesper going into the Starfall Tower as it opens)
  removeNpc(id) {
    const n = this.npcs.find((x) => x.id === id);
    if (!n) return;
    this.npcs = this.npcs.filter((x) => x !== n);
    this.solids = this.solids.filter((s) => !(s.npc && Math.abs(s.x + 6 - (n.home0?.x ?? n.x)) < 2 && Math.abs(s.y + 5 - (n.home0?.y ?? n.y)) < 2));
  }
  updateVillagers(dt, P) {
    for (const n of this.npcs || []) {
      if (n.scene) continue; // in a story scene: it moves them
      if (n.still || n.talking) { n.moving = false; if (n.face && !n.talking) n.dir = n.face; continue; } // a guard turns back to their post
      const near = Math.hypot(P.x - n.x, P.y - n.y) < 20;
      if (n.wait > 0 || near) {
        n.wait -= dt; n.moving = false;
        if (n.wait <= 0 && !near) this.pickWalk(n);
        continue;
      }
      const dx = n.tx - n.x, dy = n.ty - n.y, d = Math.hypot(dx, dy);
      if (d < 1.5) { n.moving = false; n.wait = 1.5 + Math.random() * 4; continue; }
      const step = Math.min(20 * dt, d), nx = n.x + (dx / d) * step, ny = n.y + (dy / d) * step;
      if (!this.clearAt(nx, ny)) { n.tx = n.x; n.ty = n.y; n.wait = 0.6; continue; }
      n.x = nx; n.y = ny; n.moving = true;
      n.dir = Math.abs(dx) > Math.abs(dy) * 1.2 ? (dx > 0 ? 'east' : 'west') : dy > 0 ? 'south' : 'north';
    }
  }
  // Somewhere new to walk to, 30 to 150 px away, in a straight clear line
  pickWalk(n) {
    const spots = this.walkSpots();
    for (let i = 0; i < 24; i++) {
      const s = spots[Math.floor(Math.random() * spots.length)], d = Math.hypot(s.x - n.x, s.y - n.y);
      if (d < 30 || d > 150 || !this.clearLine(n.x, n.y, s.x, s.y)) continue;
      n.tx = s.x; n.ty = s.y;
      return;
    }
    n.wait = 1;
  }

  // ---------------------------------------------------------------- the Ranch
  // Where training spot i is: two dummies back to back on each row, with their trainees facing
  // them from either side (face: which way the trainee looks)
  dummyAt(i) {
    const col = i % 2, row = i >> 1;
    const mid = (this.pasture.x0 + this.pasture.x1) / 2;
    return { x: mid + (col ? 20 : -20), y: this.pasture.y0 + 20 + row * 28, face: col ? -1 : 1, hitT: 0 };
  }
  // Survivalmons that aren't in the team live at the Ranch: those in training hit a dummy each,
  // the rest wander the pasture. Returns true when the ground under the dummies changed.
  fillRanch(mons) {
    const spots = Math.min(SPOTS_MAX, Box.trainSpots());
    const dirt = spots !== this.yardSpots;
    if (dirt) {
      // a patch of worn dirt under each dummy and its trainee
      this.yardSpots = spots;
      for (let i = 0; i < SPOTS_MAX; i++) {
        const d = this.dummyAt(i), tx = Math.floor(d.x / TILE), ty = Math.floor(d.y / TILE);
        this.rect(i < spots ? T.DIRT : T.GRASS, d.face > 0 ? tx - 2 : tx, ty, d.face > 0 ? tx : tx + 2, ty);
      }
    }
    this.dummies = Array.from({ length: spots }, (_, i) => this.dummyAt(i));
    const training = mons.filter((m) => Box.isTraining(m.id)).slice(0, spots);
    this.trainees = training.map((m, i) => trainee(m, this.dummies[i]));
    // each roaming survivalmon keeps to one stretch of free grass, so it never walks through the dummies
    const free = this.freeGround(), area = (r) => (r.x1 - r.x0) * (r.y1 - r.y0), total = free.reduce((n, r) => n + area(r), 0);
    const home = () => { let k = Math.random() * total; for (const r of free) if ((k -= area(r)) <= 0) return r; return free[0]; };
    this.ranch = mons.filter((m) => !training.includes(m)).slice(0, RANCH_MAX).map((m) => {
      const r = home(), spot = () => [rand(r.x0, r.x1), rand(r.y0, r.y1)];
      const [x, y] = spot(), [tx, ty] = spot();
      return { species: m.species, stars: m.stars || 0, x, y, tx, ty, spot, wait: rand(0, 3), left: Math.random() < 0.5, seed: rand(0, 10), moving: false };
    });
    return dirt;
  }
  // The pasture's grass round the training dummies, as rectangles: below them, west and east of them
  freeGround() {
    const R = this.pasture;
    if (!this.dummies.length) return [R];
    const xs = this.dummies.map((d) => d.x), ys = this.dummies.map((d) => d.y);
    const Y = { x0: Math.min(...xs) - 58, x1: Math.max(...xs) + 58, y1: Math.max(...ys) + 22 };
    const out = [{ x0: R.x0, y0: Y.y1, x1: R.x1, y1: R.y1 }, { x0: R.x0, y0: R.y0, x1: Y.x0, y1: R.y1 }, { x0: Y.x1, y0: R.y0, x1: R.x1, y1: R.y1 }]
      .filter((r) => r.x1 - r.x0 >= 14 && r.y1 - r.y0 >= 14);
    return out.length ? out : [R];
  }
  updateRanch(dt, g) {
    const sky = this.weather || {}, R = this.pasture;
    for (const m of this.ranch) {
      // (1.75) at night most of them sleep (the ones of the dark stay up); in the rain the fire ones huddle by the barn
      // and the water ones jump from puddle to puddle
      const tp = (m.types ||= SPECIES[m.species]?.types || []);
      m.sleep = !!sky.night && m.seed < 7.5 && !tp.includes('shadow') && !tp.includes('cosmic');
      if (m.sleep) { m.moving = false; continue; }
      if (sky.wet && tp.includes('fire') && !m.dry) { m.dry = true; m.tx = R.x0 + rand(2, 26); m.ty = R.y1 - rand(4, 26); m.wait = 0; } else if (!sky.wet) m.dry = false;
      if (sky.wet && tp.includes('water')) m.wait = Math.min(m.wait, 0.5);
      if (m.hop > 0) m.hop = Math.max(0, m.hop - dt);
      if (m.wait > 0) { m.wait -= dt; m.moving = false; continue; }
      const dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy);
      if (d < 2) { m.wait = rand(1.5, 5); if (sky.wet && tp.includes('water')) m.hop = 0.45; if (!m.dry) [m.tx, m.ty] = m.spot(); else m.wait = 2; m.moving = false; continue; }
      m.x += (dx / d) * 18 * dt; m.y += (dy / d) * 18 * dt;
      m.moving = true;
      if (Math.abs(dx) > 1) m.left = dx < 0;
    }
    for (const d of this.dummies) d.hitT = Math.max(0, d.hitT - dt);
    for (const t of this.trainees) trainStep(t, dt, g);
  }
}

// ---------------------------------------------------------------- training at the dummies
// A survivalmon in training stands by its dummy and hits it with its own attack, over and over.
function trainee(mon, d) {
  const skill = mon.skills.find((s) => s.k === 'u' && SPECIES[s.sp]);
  const sp = SPECIES[skill?.sp] || SPECIES[mon.species], arch = sp.arch || 'shooter';
  return {
    mon, species: mon.species, arch, fx: attackFx(sp.id || skill?.sp || mon.species), q: sp.q || {}, d,
    x: d.x - d.face * (STAND[arch] || 36), y: d.y + 1, cd: rand(0.4, 1.6), n: 0, seed: rand(0, 10),
    atkT: -1, shot: null, dash: 0,
  };
}
function hitDummy(t, g) {
  const d = t.d;
  d.hitT = 0.4;
  g.particles.burst(d.x, d.y - 14, { n: 7, colors: [t.fx.color || '#ffffff', '#ffffff'], speed: 45, life: 0.35, up: 10 });
}
function trainStep(t, dt, g) {
  const d = t.d, fx = t.fx;
  if (t.atkT >= 0) { t.atkT += dt; if (t.atkT * ANIM_FPS.attack >= 8) t.atkT = -1; }
  if (t.hop > 0) t.hop = Math.max(0, t.hop - dt);
  if (t.shot) {
    t.shot.t += dt;
    if (t.shot.t >= t.shot.dur) {
      if (t.shot.zone) g.playFx(t.shot.zone, d.x, d.y, { life: 0.7 });
      t.shot = null; hitDummy(t, g);
    }
  }
  if (t.dash > 0) {
    const was = t.dash;
    t.dash = Math.max(0, t.dash - dt);
    if (was > 0.4 && t.dash <= 0.4) hitDummy(t, g); // the charge reaches the dummy
  }
  t.cd -= dt;
  if (t.cd > 0) return;
  t.cd = rand(1.7, 2.6); t.n++;
  if (CREATURE[t.species]?.anim?.attack) t.atkT = 0;
  const f = d.face, mx = t.x + 6 * f, my = t.y - 6;
  // an evolution shows off its signature move now and then
  if (fx.sig && t.n % 3 === 0) {
    g.playFx(fx.sig, d.x, d.y, { scale: 0.7 });
    g.after(vfxHitTime(fx.sig), () => hitDummy(t, g));
    return;
  }
  switch (t.arch) {
    case 'shooter':
      t.shot = { t: 0, dur: Math.abs(d.x - mx) / Math.max(120, t.q.speed || 150), proj: fx.proj, spr: t.q.proj, scale: fx.scale };
      break;
    case 'zapper':
      g.zap([[mx, my + 4], [d.x, d.y - 4]], 0.22, fx.bolt);
      if (fx.hit) g.playFx(fx.hit, d.x, d.y - 12);
      hitDummy(t, g);
      break;
    case 'lobber':
      t.shot = { t: 0, dur: 0.5, arc: 18, glob: fx.glob, zone: fx.zone, color: fx.color };
      break;
    case 'slam':
      if (fx.slam) g.playFx(fx.slam, d.x - 6 * f, d.y, { scale: 0.8 });
      else g.addEffect({ type: 'ring', x: d.x - 6 * f, y: d.y, R: 16, life: 0.35, color: fx.color || '#ffffff' });
      t.hop = 0.25;
      hitDummy(t, g);
      break;
    case 'aura':
    case 'support':
      g.addEffect({ type: 'ring', x: t.x, y: t.y, R: STAND.aura + 8, life: 0.45, color: fx.color || '#ffffff' });
      hitDummy(t, g);
      break;
    case 'roller':
      t.dash = CREATURE[t.species]?.anim?.ball ? 0.75 : 0.6; // one that curls up first takes a moment more
      break;
  }
}
// Where a trainee stands right now (a charger rushes at its dummy and back)
function traineePos(t) {
  if (t.dash > 0) {
    const reach = t.d.x - 10 * t.d.face - t.x, k = t.dash > 0.6 ? 0 : t.dash > 0.4 ? 1 - (t.dash - 0.4) / 0.2 : t.dash / 0.4;
    return [t.x + reach * k, t.y];
  }
  return [t.x, t.y];
}
function drawTrainee(ctx, t, cam, now) {
  const a = CREATURE[t.species];
  if (!a) return;
  const [px, py] = traineePos(t), x = snap(px) - cam.x, y = snap(py) - cam.y;
  ctx.globalAlpha = 0.28; ctx.fillStyle = '#1a2a10';
  ctx.beginPath(); ctx.ellipse(x, y, Math.max(5, a.cw * 0.34), Math.max(2, a.cw * 0.12), 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
  const o = { left: t.d.face < 0, ...creatureMotion(a.motion, now, t.dash > 0, t.seed, !!a.anim), at: now + t.seed };
  if (t.atkT >= 0 && a.anim?.attack) { o.anim = 'attack'; o.frame = Math.floor(t.atkT * ANIM_FPS.attack); }
  else o.anim = a.motion === 'fly' || t.dash > 0 ? 'move' : 'idle';
  if (t.hop > 0) o.bob = (o.bob || 0) + Math.sin((t.hop / 0.25) * Math.PI) * 5;
  if (t.dash > 0 && a.anim?.ball) {
    // a roller tucks into a ball, rolls at the dummy and back, and unrolls
    const n = a.anim.curl.length, nb = a.anim.ball.length;
    if (t.dash > 0.6) { o.anim = 'curl'; o.frame = Math.floor(((0.75 - t.dash) / 0.15) * n); }
    else if (t.dash < 0.12) { o.anim = 'curl'; o.frame = Math.floor((t.dash / 0.12) * n); }
    else {
      const turn = ((px - t.x) * t.d.face) / Math.max(4, a.ch / 2), i = Math.floor(turn / (TAU / nb));
      o.anim = 'ball'; o.frame = ((i % nb) + nb) % nb; o.bob = Math.abs(Math.sin(turn * 0.5)) * 1.5;
    }
  }
  drawCreature(ctx, a, x, y, o);
}
// The shot (or lobbed blob) on its way to the dummy
function drawShot(ctx, t, cam, now) {
  const s = t.shot;
  if (!s) return;
  const k = Math.min(1, s.t / s.dur), x0 = t.x + 6 * t.d.face, y0 = t.y - 8, x1 = t.d.x - 2 * t.d.face, y1 = t.d.y - 14;
  const x = x0 + (x1 - x0) * k - cam.x, y = y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * (s.arc || 0) - cam.y;
  if (s.proj) drawVfx(ctx, s.proj, now, x, y, { scale: s.scale, rot: t.d.face < 0 ? Math.PI : 0 });
  else if (s.glob) drawVfx(ctx, s.glob, now, x, y);
  else if (s.spr && SPR[s.spr]) { const p = SPR[s.spr]; ctx.drawImage(p.frames[0], snap(x - p.ax), snap(y - p.ay), p.w, p.h); }
  else { ctx.fillStyle = s.color || t.fx.color || '#ffffff'; ctx.beginPath(); ctx.arc(x, y, 2.5, 0, TAU); ctx.fill(); }
}
function drawDummy(ctx, d, cam, g) {
  const s = SPR.town_dummy;
  if (!s) return;
  const x = snap(d.x - cam.x), y = snap(d.y - cam.y);
  ctx.globalAlpha = 0.25; ctx.fillStyle = '#1a2a10';
  ctx.beginPath(); ctx.ellipse(x, y - 1, 7, 2.5, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
  // a hit rocks it on its post
  const tilt = d.hitT > 0 ? Math.sin(d.hitT * 34) * 0.22 * (d.hitT / 0.4) : 0;
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
  ctx.drawImage(s.frames[0], -s.ax, -s.ay, s.w, s.h);
  g.townSnow(ctx, s.frames[0], -s.ax, -s.ay, s.w, s.h);
  ctx.restore();
}

// A building drawn a little darker towards its base, as if the ground and grass round it shade it
const groundedCache = new Map();
function grounded(s) {
  const src = s.frames[0];
  if (groundedCache.has(src)) return groundedCache.get(src);
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  const g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  const grad = g.createLinearGradient(0, c.height * 0.72, 0, c.height);
  grad.addColorStop(0, 'rgba(26,40,18,0)');
  grad.addColorStop(1, 'rgba(26,40,18,0.32)');
  g.fillStyle = grad; g.fillRect(0, 0, c.width, c.height);
  groundedCache.set(src, c);
  return c;
}

// ---------------------------------------------------------------- Game methods for town mode
export const TownMode = {
  ...TownSky,
  toTown(fromRun = false) {
    this.skyF = null; this.prints = null; Sky.refresh(); // (1.75) the sky is simply there on arriving
    this.townArt();
    if (!this.town || this.town.looks !== townLooks()) { // (1.75) a building got a new level: it looks different
      this.town = new Town();
      const tg = this.tileGround;
      this.townGround = tg ? new TileGround(tg.cfg, tg.sheets, tg.grass) : null;
    }
    // the ground tiles failed to load at start (a bad connection): try again, and lay them when they come
    if (!this.townGround && !this.groundRetry) {
      this.groundRetry = TileGround.load().then((tg) => {
        this.groundRetry = null;
        if (!tg) return;
        this.tileGround ||= tg;
        if (this.tileGround === tg) tg.attach(this.world);
        this.townGround = new TileGround(tg.cfg, tg.sheets, tg.grass);
        this.townGround.attach(this.town);
      });
    }
    this.resetRunState();
    if (this.scene) this.endScene(true); // nothing from the run's scene comes along into town
    this.mode = 'town'; this.modal = null; this.boss = null;
    if (Meta.data.chests?.length) Meta.unlock('vault'); // (1.72) chests left unopened wait there
    if (Sky.christmas() && Meta.data.runs > 0) Meta.giveCostume(CHRISTMAS_GIFT); // (1.75) everyone's Christmas present, theirs to keep (Moss tells them: the tip 'xmas')
    const P = this.player = new Player(this, Meta.hero);
    const at = fromRun ? this.town.gateSpawns[gateSide(this.tier || 0)] || this.town.gateSpawn : this.town.spawn;
    P.x = at.x; P.y = at.y; P.dir = 'down'; P.faceAngle = Math.PI / 2;
    for (const mon of Box.team()) P.pets.push(new Pet(this, mon));
    P.pets.forEach((pet, i) => { pet.x = P.x + (i % 2 ? -1 : 1) * 18 * (1 + (i >> 1)); pet.y = P.y + 6; });
    this.townRoom = null; this.room = null;
    this.town.makeVillagers(Meta.isUnlocked('merchant'));
    this.fillTownRanch();
    this.townGround?.attach(this.town);
    this.snapCamera();
    this.ui.showTown();
    this.townArrival();
  },
  // (1.75) Buildings that just got done, seen in town: the town is laid out again with their new look, and they sparkle.
  // Everyone keeps their place.
  townBuilt(ids) {
    if (this.mode !== 'town' || !this.town || this.scene) return; // (in a story scene it waits for the next time you come to town)
    const old = this.town, town = this.town = new Town(), P = this.player;
    town.makeVillagers(Meta.isUnlocked('merchant'));
    for (const n of town.npcs) { const o = !n.still && old.npcs.find((q) => q.id === n.id); if (o) Object.assign(n, { x: o.x, y: o.y, tx: o.x, ty: o.y, dir: o.dir, wait: 1 }); }
    town.fillRanch(Box.mons.filter((m) => !Box.inTeam(m.id)));
    this.townGround?.attach(town);
    if (this.townDoor) this.townDoor = town.doors.find((d) => d.id === this.townDoor.id) || this.townDoor;
    if (ids.includes('gate')) this.townArt(); // a new wall
    if (this.townRoom) return;
    for (const id of ids) {
      const d = town.doors.find((q) => q.id === id);
      if (!d) continue;
      if (!town.clearAt(P.x, P.y, 5) && dist2(P.x, P.y, d.x, d.y) < 90 * 90) { P.x = d.x; P.y = d.y + 8; }
      for (const dx of [-34, -12, 12, 34]) this.particles.burst(d.x + dx, d.y - 26, { n: 12, colors: ['#ffe07a', '#ffffff', '#ffb84a'], speed: 60, life: 0.9, up: 45 });
      this.addEffect({ type: 'ring', x: d.x, y: d.y - 6, R: 60, life: 0.7, color: '#ffe07a' });
    }
  },
  // The pictures that depend on how the town is now: the wall of the Gatehouse's level, and everything under snow while it
  // snows. When the wall has come, the town is laid out again with it.
  async townArt() {
    const lv = Math.max(1, Math.min(5, Meta.buildingLevel('gate')));
    if (await loadTownWall(SPR, lv) && this.mode === 'town' && this.town) { if (this.scene) this.town.looks = ''; else this.townBuilt([]); }
    if (!Sky.white()) return;
    const xmas = Sky.christmas(), tree = !!SPR.xtree;
    await loadTownWinter(SPR, lv, xmas);
    this.winterArt = true; // (come or not: from now on the snow lies)
    if (xmas && !tree && SPR.xtree && this.mode === 'town' && this.town) { if (this.scene) this.town.looks = ''; else this.townBuilt([]); } // the tree and the rest
    const F = this.skyF;
    if (F?.came) { F.cover = 1; F.came = false; } // it was snowing already on walking in: no slow start
  },
  // The Ranch shows every survivalmon that isn't walking with you; redraws the ground when the
  // number of training dummies changed.
  fillTownRanch() {
    const resting = Box.mons.filter((m) => !Box.inTeam(m.id));
    this.ranchKey = ranchKey(resting);
    if (this.town.fillRanch(resting)) this.townGround?.attach(this.town);
  },
  // Bring the survivalmons walking with you in line with the box, every time the town view comes
  // back: healed at the Clinic, trained, evolved or swapped in the team, they show it right away.
  syncTownPets() {
    const P = this.player;
    if (this.mode !== 'town' || !P) return;
    const old = new Map(P.pets.map((p) => [p.mon, p]));
    const pets = Box.team().map((mon) => {
      let pet = old.get(mon);
      if (!pet) { pet = new Pet(this, mon); pet.x = P.x; pet.y = P.y + 8; return pet; }
      pet.refresh();
      const hp = pet.maxHp * (mon.hp ?? 1);
      if (hp > 0 && pet.fainted) {
        pet.fainted = false; pet.faintT = 0; pet.state = 'follow';
        this.particles.burst(pet.x, pet.y - 8, { n: 14, colors: ['#9af08a', '#ffffff'], speed: 50, life: 0.5, up: 20 });
      } else if (hp <= 0 && !pet.fainted) { pet.fainted = true; pet.faintT = 99; pet.atkT = -1; }
      pet.hp = hp;
      return pet;
    });
    P.pets.length = 0; P.pets.push(...pets);
    const resting = Box.mons.filter((m) => !Box.inTeam(m.id));
    if (ranchKey(resting) !== this.ranchKey) this.fillTownRanch();
  },
  // "Run again" from the end screen: hatches, unlocks and research are checked first.
  runAgain() {
    const gift = Meta.flowOn && !Meta.data.flow.open; // (1.65) a new player's first run home: Moss is waiting, so the next run starts from town
    const hatching = gift || Box.eggs.some((e) => e.progress >= e.need);
    this.ui.flowPass = !hatching; // their next place in town waits for the next time they stop by
    this.toTown(true);
    this.ui.flowPass = false;
    if (!hatching) this.startRun(Meta.hero);
  },
  // News waiting in town: eggs that hatched, buildings that opened, research that finished.
  townArrival() {
    const notes = [];
    if (this.unlockNote) { notes.push(this.unlockNote); this.unlockNote = null; }
    if (Box.migratedCoins) { notes.push(`Monsters can't be kept any more: your old monster catches became ${Box.migratedCoins} coins.`); Box.migratedCoins = 0; }
    if (Meta.data.runtimeBack) { notes.push(`Every run lasts 8:00 now, so Run time is gone from the Training Hall: you got back the ${Meta.data.runtimeBack.toLocaleString()} coins you paid for it.`); delete Meta.data.runtimeBack; Meta.save(); }
    const lv = Shrine.settle();
    if (lv) notes.push(`Spirit Shrine research finished: better skill tiers (level ${lv}).`);
    const hatched = Box.hatchReady(), newHatch = Box.data.newHatch; // (1.31) newHatch: an egg hatched at once since the last visit
    if (newHatch) { delete Box.data.newHatch; Box.save(); }
    const way = Meta.flowOn || (this.fromRoad && !Meta.data.metWren); // (1.77: nor over the welcome at the gate, where that way begins) (1.65) a new player's way shows each place in its own time: no list of what opened
    if ((hatched.length || newHatch) && Meta.unlock('merchant') && !way) notes.push('The Merchant opened a stall by the square.');
    if (Box.mons.length >= 3 && Meta.unlock('shrine') && !way) notes.push('The Spirit Shrine is open: upgrades for every survivalmon.');
    if (Meta.data.runs > 0 && Meta.unlock('hall') && !way) notes.push('The Hall of Fame opened past the Workshop: see how you rank against everyone who plays.');
    // (1.24) the Starfall Tower: the ending opens it (story_scenes.js lookAt); a save that saw the ending before it existed gets it here
    if (Meta.data.allGates && Meta.data.sawEnding && Meta.unlock('portal')) notes.push('The Starfall Tower is open: its piece of the star is a door to the Scar. Keeper Vesper lets you through.');
    const tower = tdOpen() && Meta.unlock('watchtower'); // Tower Defense: 5 different basic mons
    if (tower && !way) notes.push('The Watchtower opened by the West Gate: defend the road with 5 of your basic mons.');
    // new heroes
    // your friends: one is found past each gate, the first time you win at its Lv 1 (old saves keep theirs)
    const found = [];
    for (const [h, side] of [['rowanf', 'north'], ['lyra', 'east'], ['bram', 'south'], ['pip', 'west']]) if (Meta.gateWon(side) >= 1 && Meta.unlockHero(h)) found.push(h);
    const nw = Meta.data.gateNew, opened = Array.isArray(nw) ? nw : nw ? [nw] : []; // the gate levels that just opened
    if (opened.length) {
      Meta.data.gateNew = 0; Meta.save();
      const guard = NPC_IDS.find((i) => NPCS[i].gate === gateSide(opened[0]));
      if (opened.length > 1) notes.push(`Every gate's Lv ${gateLevel(opened[0])} is open now. Head out by any gate and pick which level to take on.`);
      else notes.push(`${guard ? NPCS[guard].name : 'The guard'} will let you through the ${gateName(opened[0])} now.`);
    }
    const show = () => {
      for (const n of notes) this.toast(n);
      this.ui.showTown();
      // the story: Hearthvale's gate the first time, a friend you found, the Scar after the last gate
      if (this.ui.storyBeats(found)) return;
      if (!Meta.named && Meta.hero === 'rowan') this.ui.openNaming(); // Ollie asks who you are (then Moss shows you round)
      else this.ui.tip('town');
      // the beginner's guide: a first survivalmon, a new gate, an achievement earned out in the wild
      if (hatched.length) this.ui.tip('hatched');
      if (opened.length) this.ui.tip('gates');
      if (tower) this.ui.tip('watchtower'); // (1.65: these wait for a new player's way, flow_ui.js HELD)
      if (this.achvTip) { this.achvTip = false; this.ui.tip('achv'); }
      if (this.cardTip) { this.cardTip = false; this.ui.tip('cards'); }
    };
    if (hatched.length) {
      this.fillTownRanch();
      const P = this.player;
      for (const mon of hatched) if (Box.inTeam(mon.id) && !P.pets.some((p) => p.mon === mon)) { const pet = new Pet(this, mon); pet.x = P.x; pet.y = P.y + 8; P.pets.push(pet); }
      this.ui.showHatched(hatched, show);
    } else show();
  },
  // (1.45) A bred egg that got ready while you're in town hatches right there (or from its nest's Hatch! button): its
  // scene and card, then it walks with you if it joined the team, or goes to the Ranch.
  hatchInTown(done) {
    const hatched = Box.hatchReady();
    if (!hatched.length) { done?.(); return; }
    this.fillTownRanch();
    const P = this.player;
    for (const mon of hatched) if (Box.inTeam(mon.id) && !P.pets.some((p) => p.mon === mon)) { const pet = new Pet(this, mon); pet.x = P.x; pet.y = P.y + 8; P.pets.push(pet); }
    this.ui.showHatched(hatched, done);
  },

  updateTown(dt) {
    if (this.nextEvolveAsk()) return; // back from a run: a survivalmon that just became ready to evolve
    if (this.townRoom) { this.updateTownRoom(dt); return; }
    const P = this.player, town = this.town;
    P.update(dt, town.solids);
    P.pets.forEach((p, i) => p.update(dt, i, true));
    town.updateRanch(dt, this);
    town.updateVillagers(dt, P);
    this.updateEffects(dt);
    this.particles.update(dt);
    this.updateTownSky(dt);
    this.followCamera(dt);
    // the nearest door, or someone to talk to if they're closer
    let near = null, bd = 22 * 22, who = null, wd = 24 * 24;
    for (const d of town.doors) {
      if (d.gate) continue; // a gate's guard is the way out
      const dd = dist2(P.x, P.y, d.x, d.y);
      if (dd < bd) { bd = dd; near = d; }
    }
    for (const n of town.npcs) {
      const dd = dist2(P.x, P.y, n.x, n.y + 4);
      if (dd < wd) { wd = dd; who = n; }
    }
    const act = Input.wasPressed('KeyE') || Input.wasPressed('Enter');
    const gift = town.present, gd = gift && dist2(P.x, P.y, gift.x, gift.y); // (1.76) the day's present under the big tree
    if (gift && gd < 24 * 24 && gd < (who ? wd : 1e9) && gd < (near ? bd : 1e9) && Presents.ready) {
      this.ui.prompt("Open today's present", gift.x, gift.y - 24);
      if (act) this.ui.openPresent();
    } else if (who && (!near || wd < bd)) {
      this.ui.prompt(`Talk to ${NPCS[who.id].name}`, who.x, who.y - 34);
      if (act) this.talkTo(who);
    } else if (near) {
      const first = this.ui.flowFirst(), waits = first && (near.always || this.ui.flowOpens(near.id, true)); // (1.65) a new player sees the wild first
      near.open = near.gate ? Meta.gateOpen(near.gate) > 0 : !first && (near.always || Meta.isUnlocked(near.id) || this.ui.flowOpens(near.id));
      this.ui.prompt(near.open ? near.name : `${near.name} · ${waits ? 'after your first run' : near.gate ? 'guarded' : near.shut || 'closed'}`, near.x, near.py);
      if (act) this.enterBuilding(near);
    } else this.ui.prompt(null);
  },

  enterBuilding(d) {
    // a gate you haven't earned yet: its guard stops you
    if (d.gate && !Meta.gateOpen(d.gate)) {
      const guard = this.town.npcs.find((n) => NPCS[n.id].gate === d.gate);
      if (guard) this.talkTo(guard); else this.toast(`${d.name}: beat the Night Lord past the gate before it first.`);
      return;
    }
    if (!d.open && this.ui.flowFirst() && d.id !== 'portal') { this.toast('See the wild first: Ollie is waiting at the North Gate.'); return; }
    if (!d.open) { this.toast(`${d.name}: ${UNLOCK_TEXT[d.id] || 'opens later'}.`); return; }
    this.ui.prompt(null);
    Meta.visitPlace(d.id);
    // most buildings are rooms with their keeper inside; the Merchant is the stall, served by Mags
    if (TOWN_ROOM_IDS.includes(d.id)) { this.enterTownRoom(d); return; }
    const mags = d.id === 'merchant' && this.town.npcs.find((n) => n.id === 'mags');
    if (mags) { this.talkTo(mags); return; }
    Audio.play('door');
    if (d.gate) { this.ui.showTeam(d.gate); return; }
    const screens = { merchant: 'showMerchant', vault: 'showVault' };
    this.ui[screens[d.id]]?.();
  },

  // ---------------------------------------------------------------- talking and the rooms
  // Turn to face the hero and open the talk box
  talkTo(n) {
    const P = this.player;
    n.dir = dir8(Math.atan2(P.y - n.y, P.x - n.x));
    n.talking = true;
    this.ui.prompt(null);
    const side = NPCS[n.id]?.gate;
    if (side) Meta.visitPlace(side === 'north' ? 'gate' : `gate_${side[0]}`); // the tour's last stop: Ollie lets you out (1.65: or another gate's guard)
    Audio.play('click');
    this.ui.openTalk(n);
  },
  enterTownRoom(d) {
    const P = this.player;
    this.townRooms ||= {};
    const room = (this.townRooms[d.id] ||= buildTownRoom(d.id));
    this.townRoom = room; this.room = room; this.townDoor = d;
    this.roomOff = { x: Math.floor((this.view.w - room.pw) / 2), y: Math.floor((this.view.h - room.ph) / 2) };
    P.x = room.spawn.x; P.y = room.spawn.y - 6; P.dir = 'up'; P.faceAngle = -Math.PI / 2; P.d8 = null;
    P.trail = []; P.dashT = 0; P.dashA = null; P.ghosts.length = 0;
    P.pets.forEach((pet, i) => { pet.x = Math.max(16, Math.min(room.pw - 16, P.x + (i % 2 ? -1 : 1) * 18 * (1 + (i >> 1)))); pet.y = P.y + 4; pet.state = 'follow'; });
    for (const n of room.npcs) { n.talking = false; n.dir = 'south'; }
    this.ui.prompt(null);
    Audio.play('door');
  },
  leaveTownRoom() {
    const P = this.player, d = this.townDoor;
    this.townRoom = null; this.room = null;
    P.x = d.x; P.y = d.y + 8; P.dir = 'down'; P.faceAngle = Math.PI / 2; P.d8 = null; P.trail = [];
    P.pets.forEach((pet, i) => { pet.x = P.x + (i % 2 ? -1 : 1) * 18 * (1 + (i >> 1)); pet.y = P.y + 4; pet.state = 'follow'; });
    this.snapCamera();
    this.ui.prompt(null);
    Audio.play('door');
  },
  updateTownRoom(dt) {
    const P = this.player, room = this.townRoom;
    P.update(dt, room.solids);
    P.pets.forEach((p, i) => p.update(dt, i, true));
    this.updateEffects(dt);
    this.particles.update(dt);
    const n = room.npcs[0], act = Input.wasPressed('KeyE') || Input.wasPressed('Enter');
    if (n && !n.talking) n.dir = 'south';
    if (n && dist2(P.x, P.y, n.x, n.y + 6) < 32 * 32) {
      this.ui.prompt(`Talk to ${NPCS[n.id].name}`, n.x, n.y - 34);
      if (act) this.talkTo(n);
    } else if (P.y > room.ph - 30 && Math.abs(P.x - room.doorX) < 16) this.ui.prompt('Leave', room.doorX, room.ph + 16);
    else this.ui.prompt(null);
    if (P.y > room.ph - 13 && Math.abs(P.x - room.doorX) < 14) this.leaveTownRoom();
  },

  renderTown() {
    if (this.townRoom) { this.renderHouse(); return; }
    const ctx = this.ctx, V = this.view, town = this.town, P = this.player, now = this.realTime;
    const cam = this.renderCam();
    ctx.fillStyle = '#245f2b'; ctx.fillRect(0, 0, V.w, V.h);
    if (!(this.skyF?.cover >= 0.995 && this.town.snowGround)) this.townGround?.draw(ctx, cam, V); // (else it's all under snow)
    if (!this.skyF) this.updateTownSky(0);
    this.townSkyGround(ctx, cam); // (1.75) puddles, snow and footprints
    const list = [];
    for (const o of town.objects) {
      const s = SPR[o.spr];
      if (!s) continue; // (a picture that didn't load: everything else is still there)
      const left = o.x - s.ax, top = o.y - s.ay;
      if (left > cam.x + V.w + 8 || left + s.w < cam.x - 8 || top > cam.y + V.h + 8 || top + s.h < cam.y - 8) continue;
      list.push({ y: o.sortY, o, s, left, top });
    }
    town.giftOn = !!(town.present && SPR.xpresent && Presents.ready); // (townsky.js lights it at night)
    if (town.giftOn) list.push({ y: town.present.y, gift: town.present });
    for (const m of town.ranch) list.push({ y: m.y, m });
    for (const d of town.dummies) list.push({ y: d.y, dummy: d });
    for (const t of town.trainees) list.push({ y: t.y, trainee: t });
    Box.eggs.forEach((e, i) => { const n = town.nests[i]; if (n) list.push({ y: n.y, egg: e, n }); });
    for (const p of P.pets) list.push({ y: p.y, pet: p });
    for (const n of town.npcs || []) if (!n.hidden) list.push({ y: n.scene ? n.y : n.sortY ?? n.y, npc: n });
    for (const a of this.sceneActors || []) list.push({ y: a.y, actor: a });
    list.push({ y: P.y, hero: P });
    list.sort((a, b) => a.y - b.y);
    const sites = [];
    for (const it of list) {
      if (it.o) {
        // see the hero (and the team) through a roof or tree they walk behind
        const hid = (q) => q.y < it.o.sortY - 1 && q.y > it.top + 6 && q.x > it.left + 3 && q.x < it.left + it.s.w - 3 && covers(it.s, q.x - it.left, q.y - it.top);
        const behind = it.o.fade && (hid(P) || (!it.o.gate && P.pets.some(hid)));
        ctx.globalAlpha = behind ? 0.55 : 1;
        const tower = it.o.spr === 'town_portal', open = tower && Meta.isUnlocked('portal');
        const img = tower && !open && SPR.town_portal_sealed ? SPR.town_portal_sealed.frames[0] : it.o.img || it.s.frames[0]; // sealed: its door boarded up
        const cover = this.skyF?.cover || 0, base = ctx.globalAlpha, snowy = cover > 0.01 && (tower && !open ? SPR.town_portal_sealed?.winter : winterTwin(it.o, it.s));
        if (!snowy || cover < 0.995) ctx.drawImage(img, snap(it.left - cam.x), snap(it.top - cam.y), it.s.w, it.s.h);
        if (snowy) { ctx.globalAlpha = base * cover; ctx.drawImage(snowy.img, snap(it.o.x - snowy.ax - cam.x), snap(it.o.y - snowy.ay - cam.y), snowy.w, snowy.h); ctx.globalAlpha = base; }
        else if (cover > 0.01) this.townSnow(ctx, img, snap(it.left - cam.x), snap(it.top - cam.y), it.s.w, it.s.h);
        ctx.globalAlpha = 1;
        const job = it.o.b && Meta.building(it.o.b);
        if (job) sites.push([it, job]);
        if (job) drawScaffold(ctx, snap(it.left - cam.x), snap(it.top - cam.y), it.s.w, it.s.h);
        if (tower) {
          // the shard in its roof glows always; once open, the portal in its door too
          drawPortalGlow(ctx, it.left - cam.x + PORTAL_SHARD[0] / WS, it.top - cam.y + PORTAL_SHARD[1] / WS, now, false, this.portalFlare);
          if (open) drawPortalGlow(ctx, it.left - cam.x + PORTAL_SWIRL[0] / WS, it.top - cam.y + PORTAL_SWIRL[1] / WS, now, true, this.portalFlare);
        }
      } else if (it.m) {
        const m = it.m, a = CREATURE[m.species];
        if (!a) continue;
        const x = snap(m.x) - cam.x, up = m.hop > 0 ? Math.sin((m.hop / 0.45) * Math.PI) * 7 : 0, y0 = snap(m.y) - cam.y, y = y0 - up;
        if (m.hop > 0) splash(ctx, x, y0, 1 - m.hop / 0.45);
        ctx.globalAlpha = 0.28; ctx.fillStyle = '#1a2a10';
        ctx.beginPath(); ctx.ellipse(x, y0, Math.max(5, a.cw * 0.34), Math.max(2, a.cw * 0.12), 0, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
        if (m.stars >= 5) drawStarShine(ctx, x, y, a.ch, now, m.seed, 'glow');
        drawCreature(ctx, a, x, y, { left: m.left, ...creatureMotion(a.motion, now, m.moving, m.seed, !!a.anim), anim: a.motion === 'fly' || m.moving ? 'move' : 'idle', at: now + m.seed });
        if (m.stars >= 5) drawStarShine(ctx, x, y, a.ch, now, m.seed);
        if (m.sleep) drawZs(ctx, x + a.cw * 0.2, y - a.ch * 0.75, now + m.seed);
      } else if (it.gift) { // (1.76) the day's present: it shines, and hops now and then
        const s = SPR.xpresent, x = snap(it.gift.x) - cam.x, y = snap(it.gift.y) - cam.y, h = (now % 2.6) / 0.42, up = h < 1 ? Math.sin(h * Math.PI) * 4 : 0;
        ctx.globalAlpha = 0.28; ctx.fillStyle = '#1a2a40'; ctx.beginPath(); ctx.ellipse(x, y - 1, 10, 3.5, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
        drawStarShine(ctx, x, y, s.h, now, 0, 'glow');
        ctx.drawImage(s.frames[0], snap(x - s.ax), snap(y - s.ay - up), s.w, s.h);
        drawStarShine(ctx, x, y, s.h, now, 0);
      } else if (it.dummy) drawDummy(ctx, it.dummy, cam, this);
      else if (it.trainee) drawTrainee(ctx, it.trainee, cam, now);
      else if (it.actor) this.drawSceneActor(ctx, it.actor, cam, now);
      else if (it.npc) {
        const n = it.npc, a = NPC_ART[n.id];
        if (!a) continue;
        const x = snap(n.x) - cam.x, y = snap(n.y) - cam.y;
        ctx.globalAlpha = 0.28; ctx.fillStyle = '#1a2a10';
        ctx.beginPath(); ctx.ellipse(x, y, 7, 2.5, 0, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
        drawNpcArt(ctx, a, x, y, n.dir, now + n.seed, n.moving);
        if (n.emote) this.drawSceneEmote(ctx, n, cam);
      }
      else if (it.egg) {
        // the egg's own patterned shell (32px art at 16 logical px; its bottom row is 30)
        const art = eggCanvas(it.egg.species), x = snap(it.n.x - cam.x), y = snap(it.n.y - cam.y), n = EGG_SIZE / WS;
        const wob = it.egg.progress >= it.egg.need ? Math.sin(now * 12) * 0.6 : 0;
        if (art) ctx.drawImage(art, x - n / 2 + wob, y - 30 / WS, n, n);
        ctx.fillStyle = '#2b1d24'; ctx.fillRect(x - 6, y + 1, 12, 3);
        ctx.fillStyle = '#ffd84a'; ctx.fillRect(x - 5, y + 2, Math.round(10 * it.egg.progress / it.egg.need), 1);
      } else if (it.pet) it.pet.draw(ctx, cam);
      else it.hero.draw(ctx, cam);
    }
    for (const t of town.trainees) drawShot(ctx, t, cam, now);
    this.drawEffects(ctx, cam);
    this.particles.draw(ctx, cam);
    this.townSkyOver(ctx, cam); // (1.75) the light of the hour, lanterns, rain, snow and fog
    for (const [it, job] of sites) drawSite(ctx, snap(it.o.x - cam.x), snap(it.top - cam.y), job, now); // how long a building still takes, over everything
  },
};
// Is there really something of the picture in front of someone standing at (x, y) in it (their feet, middle or head)? Between a
// gate's two towers there is nothing, so it stays as it is while you walk up to it.
const masks = new WeakMap();
function covers(s, x, y) {
  const img = s.frames[0];
  let m = masks.get(img);
  if (!m) { const d = img.getContext('2d').getImageData(0, 0, img.width, img.height).data; m = new Uint8Array(img.width * img.height); for (let i = 0; i < m.length; i++) m[i] = +(d[i * 4 + 3] > 100); masks.set(img, m); }
  const k = img.width / s.w;
  return [3, 10, 18].some((up) => { const px = Math.round(x * k), py = Math.round((y - up) * k); return px >= 0 && py >= 0 && px < img.width && py < img.height && m[py * img.width + px]; });
}
// (1.75) How a thing looks under snow: its own winter picture, or for trees, bushes and stones the snowy ones of the storm
// land. Anything else gets a cap of snow (townSnow).
const SNOWY = [[/^pine_/, 'pine_snow', 4], [/^tree_/, 'tree_frost', 4], [/^bush_/, 'bush_snow', 4], [/^rock_big/, 'rock_snow', 2], [/^rock/, 'rock_snow', 4], [/^stump/, 'stump_snow', 2]];
function winterTwin(o, s) {
  if (s.winter) return s.winter;
  if (o.snowy === undefined) {
    const k = SNOWY.find(([re]) => re.test(o.spr)), t = k && SPR[`${k[1]}_${Math.abs(Math.round(o.x * 7 + o.y * 3)) % k[2]}`];
    o.snowy = t?.frames?.[0] ? { img: t.frames[0], w: t.w, h: t.h, ax: t.ax, ay: t.ay } : null;
  }
  return o.snowy;
}
// (1.75) A building being upgraded stands in scaffolding, with the time left and a bar over it
const scaffolds = new Map();
function drawScaffold(ctx, x, y, w, h) {
  const key = `${w}x${h}`;
  if (!scaffolds.has(key)) {
    const c = document.createElement('canvas'); c.width = Math.ceil(w * WS) + 12; c.height = Math.ceil(h * WS);
    const g = c.getContext('2d'), W = c.width, H = c.height, top = Math.round(H * 0.24);
    const beam = (bx, by, bw, bh) => { g.fillStyle = '#3a2418'; g.fillRect(bx - 1, by - 1, bw + 2, bh + 2); g.fillStyle = '#a8703c'; g.fillRect(bx, by, bw, bh); g.fillStyle = '#d29a5c'; if (bw > bh) g.fillRect(bx, by, bw, 1); else g.fillRect(bx, by, 1, bh); };
    g.strokeStyle = '#3a2418'; g.lineWidth = 5; const n = Math.max(2, Math.round(W / 62)), sx = (W - 8) / n;
    const cross = () => { for (let i = 0; i < n; i++) { g.beginPath(); if (i % 2) { g.moveTo(4 + sx * (i + 1), top + 10); g.lineTo(4 + sx * i, H - 6); } else { g.moveTo(4 + sx * i, top + 10); g.lineTo(4 + sx * (i + 1), H - 6); } g.stroke(); } };
    cross(); g.strokeStyle = '#8a5a34'; g.lineWidth = 3; cross();
    for (let i = 0; i <= n; i++) beam(Math.round(2 + sx * i), top, 4, H - top - 2);
    for (let k = 0; k < 3; k++) beam(1, Math.round(top + 8 + (k * (H - top - 20)) / 3), W - 2, 5);
    scaffolds.set(key, c);
  }
  const c = scaffolds.get(key);
  ctx.drawImage(c, x - 3, y, c.width / WS, c.height / WS);
}
const clock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), p = (n) => String(n).padStart(2, '0'); return h ? `${h}:${p(m)}:${p(s % 60)}` : `${m}:${p(s % 60)}`; };
function drawSite(ctx, x, y, job, now) {
  const left = job.done - Date.now(), all = buildMins(job.to - 1) * 60000 || 1, k = Math.max(0, Math.min(1, 1 - left / all)), by = y + 4 + Math.sin(now * 2) * 0.8;
  ctx.save();
  ctx.fillStyle = '#14262a'; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x - 21, by - 9, 42, 15, 5); else ctx.rect(x - 21, by - 9, 42, 15); ctx.fill();
  ctx.strokeStyle = '#e8f0e0'; ctx.lineWidth = 0.75; ctx.stroke();
  ctx.font = '800 7px Nunito, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe07a'; ctx.fillText(clock(left), x, by - 1.6);
  ctx.fillStyle = '#0b1517'; ctx.fillRect(x - 16, by + 1, 32, 2.5); ctx.fillStyle = '#8be28a'; ctx.fillRect(x - 16, by + 1, 32 * k, 2.5);
  ctx.restore();
}
// a sleeping survivalmon's z z z, and the splash of one that jumps in a puddle
function drawZs(ctx, x, y, t) {
  for (let i = 0; i < 2; i++) {
    const q = (t * 0.35 + i * 0.5) % 1, zx = Math.round(x + q * 5 + Math.sin(t + i) * 1.5), zy = Math.round(y - q * 11), n = i ? 3 : 2.5;
    ctx.globalAlpha = Math.sin(q * Math.PI) * 0.9; ctx.fillStyle = '#e8f0ff';
    ctx.fillRect(zx, zy, n, 0.75); ctx.fillRect(zx + n * 0.5, zy + n * 0.4, 0.9, 0.9); ctx.fillRect(zx + n * 0.2, zy + n * 0.65, 0.9, 0.9); ctx.fillRect(zx, zy + n, n, 0.75);
  }
  ctx.globalAlpha = 1;
}
function splash(ctx, x, y, q) {
  ctx.globalAlpha = 1 - q; ctx.strokeStyle = '#d8efff'; ctx.lineWidth = 0.75;
  ctx.beginPath(); ctx.ellipse(x, y, 3 + q * 9, 1.4 + q * 3.6, 0, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#eaf6ff'; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, d = 3 + q * 9; ctx.fillRect(Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d * 0.4 - Math.sin(q * Math.PI) * 7), 1, 1); }
  ctx.globalAlpha = 1;
}
// (1.24) The Starfall Tower: the piece of the star in its roof breathes a magenta glow and sparks drift up
// out of it, always (it is meant to be seen from across town long before it opens); once open, the portal
// in its door glows brighter. flareAt: when it opened (the glow flares up for a few seconds).
// PORTAL_SHARD / PORTAL_SWIRL: the shard's and the swirl's middle in the building's art (art px, from its top left).
const PORTAL_SHARD = [80, 48], PORTAL_SWIRL = [81, 100];
export function drawPortalGlow(ctx, x, y, now, open, flareAt = null) {
  const flare = flareAt == null ? 0 : Math.max(0, 1 - (now - flareAt) / 3);
  const beat = 0.5 + 0.5 * Math.sin(now * 2.4), a = Math.min(1, (open ? 0.5 : 0.32) * (0.65 + 0.35 * beat) + flare * 0.6), r = 20 + beat * 5 + flare * 40;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(255,90,225,${a})`);
  g.addColorStop(0.45, `rgba(160,50,210,${a * 0.45})`);
  g.addColorStop(1, 'rgba(90,0,140,0)');
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  for (let i = 0; i < (open ? 9 : 6); i++) {
    const p = (now * 0.3 + i / 9) % 1, sx = x + Math.sin(i * 2.3 + now * 1.1) * (5 + (i % 3) * 4), sy = y + 4 - p * 48;
    ctx.fillStyle = `rgba(255,${140 + (i % 2) * 90},255,${(1 - p) * 0.85})`;
    ctx.fillRect(Math.round(sx), Math.round(sy), 1, 1);
  }
  ctx.restore();
}
// What the Ranch shows depends on who rests there, who trains and how many dummies there are
const ranchKey = (resting) => `${resting.map((m) => `${m.id}:${m.species}:${m.stars || 0}${Box.isTraining(m.id) ? 't' : ''}`).join()}|${Box.trainSpots()}`;

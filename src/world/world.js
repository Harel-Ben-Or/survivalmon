// The overworld: endless, generated in 32x32-tile chunks as you walk, from the run's seed (the same
// spot always comes out the same). Big zones, one per survivalmon type, set the look of the land and
// which wild survivalmons turn up. The village plaza sits at the start. Also: tile collision and the
// monster flow field, which only covers the area around the hero.
import { mulberry32, fbm, hash2, clamp } from '../core/util.js';
import { PC } from '../gfx/assets.js';
import { SPECIES, LIVE_NEW } from '../content/species.js';

export const TILE = 16;
export const T = { GRASS: 0, DIRT: 1, FARM: 2, WATER: 3, DARK: 4, STONE: 5, SAND: 6, ASH: 7, GRAVEL: 8, FROST: 9, BLOSSOM: 10, HOLLOW: 11, CLOUD: 12 };
// each zone's own ground, laid in patches over the grass
const ZONE_GROUND = { grass: T.GRASS, water: T.SAND, fire: T.ASH, rock: T.GRAVEL, storm: T.FROST, fairy: T.BLOSSOM, hollow: T.HOLLOW, shore: T.SAND, vale: T.CLOUD };
// (1.64, the user: 'each terrain much much more distinct') lands with their own look: their ground covers all
// of it (green only frays in at the edges), and a skin per tile tells the ground drawing to use the land's own
// forest floor and ponds (Ember Fields: fallen ember leaves and lava; Windy Highlands: shaded snow and ice).
// The trees, bushes, rocks, stumps and cottages there are the land's own too (gfx/art.js LAND_ART).
export const SKIN = { fire: 1, storm: 2, water: 3, rock: 4, grass: 6, fairy: 7, hollow: 8, shore: 9, vale: 10 }; // (1.64) every land now (5 is SKIN_SHORE)
// (1.64) a beach round a Lakelands pond: plain sand, with the marsh drawn under its corners
export const SKIN_SHORE = 5;
const SKIN_IDS = new Set(Object.keys(SKIN));
// (1.79, the owner: "a bit rarer", now that every altar gives a treasure chest) how many of the buildings are shrines: it was 0.3, and
// first another 0.5 in the Blossom Glades
const SHRINES = { any: 0.2, fairy: 0.35 };
// (1.64) each land's own trees, bushes, rocks (and ice), stumps and berry bushes, and the name its houses and shrine go by
const TREES = { fire: ['tree_ember', 'tree_burnt'], storm: ['pine_snow', 'tree_frost'], fairy: ['tree_sakura', 'tree_wisteria'], hollow: ['tree_starlit', 'shroom_giant'],
  grass: ['tree_oak', 'tree_poplar'], rock: ['pine_crag', 'tree_birch'], water: ['tree_willow', 'tree_cypress'], shore: ['tree_palm', 'tree_pandan'] };
const OWN = { fire: { bush: 'bush_ember', berry: 'berry_ember', rock: ['rock_lava'], stump: 'stump_ember' },
  storm: { bush: 'bush_snow', berry: 'berry_snow', rock: ['rock_snow', 'ice'], stump: 'stump_snow' },
  water: { bush: 'reeds', berry: 'berry_lake', rock: ['rock_wet'], stump: 'stump_moss' },
  rock: { bush: 'bush_sage', berry: 'berry_quarry', rock: ['rock_block', 'crystal_rock'], stump: 'stump_grey' },
  grass: { bush: 'fern', berry: 'berry_meadow', rock: ['rock_field', 'haybale'], stump: 'stump_oak' },
  fairy: { bush: 'rosebush', berry: 'berry_glade', rock: ['rock_fairy', 'toadstool'], stump: 'stump_bloom' },
  hollow: { bush: 'glowshrooms', berry: 'berry_moon', rock: ['moonstone', 'star_shard'], stump: 'stump_dusk' },
  shore: { bush: 'dunegrass', berry: 'berry_shore', rock: ['rock_beach', 'seashell'], stump: 'driftwood' },
  vale: { bush: 'feathergrass', berry: 'berry_star', rock: ['crystal_rainbow', 'giant_feather'], stump: 'pillar_broken' } };
const HOUSE_OF = { fire: 'ember', storm: 'snow', water: 'lake', rock: 'quarry', grass: 'meadow', fairy: 'glade', hollow: 'dusk', shore: 'shore', vale: 'vale' };
export const SOLID = { NONE: 0, WALL: 1, WATER: 2, BORDER: 3 };
export const CHUNK = 32;            // tiles per chunk side
const ACTIVE_R = 2;                // chunks kept live around the hero (5 x 5)
const FLOW = 128;                  // flow field window, tiles per side
const ZONE_CELL = 80;              // zone cells, tiles ((1.64) was 44: a straight walk through a land is ~70 tiles, was ~40)

export const BUILDINGS = {
  cottage: { solid: [0, 4, 2, 4], door: [44, 88], sortY: 80, tw: 6, th: 6, sw: 88, sh: 86 },
  barn: { solid: [0, 6, 2, 5], door: [58, 102], sortY: 96, tw: 8, th: 7, sw: 116, sh: 98 },
  shrine: { solid: [0, 3, 2, 4], door: [36, 88], sortY: 80, tw: 5, th: 6, sw: 72, sh: 80 },
};

// Seven zones, two basic mons each. `mons` are the species that mostly live there (a zone can hold more than one, and a
// species doesn't have to belong to any zone: those turn up anywhere, just more rarely).
// `native` is the zone's own monster, which joins the Blight everywhere else spawns.
export const ZONES = {
  grass: { name: 'Leafy Meadow', mons: ['leafkit'], native: ['thornling', 'burrhare', 'seedspitter'], color: '#74c44c', note: 'Leafkit lives here' },
  water: { name: 'Lakelands', mons: ['venewt'], native: ['bogcrab', 'miretoad', 'gloomfly'], color: '#4aa3df', note: 'Venewt lives here' }, // (1.64) Puddlit moved to the Seashell Shore
  rock: { name: 'Stony Quarry', mons: ['pebblet', 'ferrit'], native: ['sawbeetle', 'cragback', 'blastmite'], color: '#b8b0a0', note: 'Pebblet and Ferrit live here' },
  fire: { name: 'Ember Fields', mons: ['emberpup'], native: ['cinderimp', 'magmaslug', 'ashboar'], color: '#e0a060', note: 'Emberpup lives here' },
  storm: { name: 'Windy Highlands', mons: ['voltowl', 'snowpip'], native: ['snowgolem', 'frostwing', 'icequill'], color: '#9ac0d8', note: 'Voltowl and Snowpip live here' },
  fairy: { name: 'Blossom Glades', mons: ['glimmoth'], native: ['wiltsprite', 'thornviper', 'pollenpuff'], color: '#f0a8d8', note: 'Glimmoth lives here' },
  // (1.64, the user: 'each terrain has 2 dedicated mons... add a terrain if needed') a night-touched land
  // where the star fell hardest; Duskit moved here from the Ember Fields, Cometail from the Windy Highlands.
  hollow: { name: 'Twilight Hollow', mons: ['duskit'], native: ['duskwisp', 'glowcap', 'starlurker'], color: '#8a78c8', note: 'Duskit lives here' },
  // (1.64, the user: 'create another terrain, which is water or sand and water... move the water frog, Puddlit') sand,
  // turquoise lagoons and palm groves; Puddlit moved here from the Lakelands
  shore: { name: 'Seashell Shore', mons: ['puddlit'], native: ['sandshark', 'inksquid', 'clampjaw'], color: '#e8c47c', note: 'Puddlit lives here' },
  // (1.65, the user's rare land) clouds, northern lights and ruins nobody lives in. It isn't one of the lands a world is
  // made of: now and then one the hero is about to discover turns out to be it, late in a run (RARE_LAND, World.discover). No mon
  // lives there for good: any wild one can turn up (mons is empty).
  vale: { name: 'Aurora Vale', mons: [], native: ['shardlynx', 'veilphantom'], color: '#ff7af0', note: '', rare: true },
};
// The rare land (the user, Dec 19): from North Gate Lv 3 on, once 5:00 have passed, each run has a `chance` to be one that can
// have it, with no hint at all; inside it wild survivalmons come 5 times as often. (1.81, the user, Dec 23) In such a run every land
// the hero discovers from then on has a `patch` chance to be it, until one is: exploring is what finds it. It used to be put
// in one spot at 5:00. (1.90, the user, Jan 1: more often. It was 0.2 and 0.07: on the radar in 1 of 9 runs for a hero who walks
// around, 1 of 25 for one who stays in an area. 0.3 and 0.15: 1 of 5 and 1 of 11.) Off: live: false.
// (1.84, the user, Dec 24) Nobody can stay and farm it: it lasts `stay` seconds from the first step in, whether the hero stays or
// not (a building's stopped clock stops this one too), then it turns into the everyday land its spot would have been (World.fadeVale).
export const RARE_LAND = { live: true, tier: 8, from: 300, chance: 0.3, patch: 0.15, wild: 5, stay: 120 };
// where the new basic survivalmons live, once they are live
const NEW_HOME = { lumilamb: 'grass', drakling: 'fire', psylotl: 'fairy', cometail: 'hollow', conchling: 'shore', lilybug: 'water' }; // (1.65) the second wave
for (const id of LIVE_NEW) {
  const z = ZONES[NEW_HOME[id]]; if (!z) continue;
  z.mons.push(id);
  const names = z.mons.map((m) => SPECIES[m].name);
  z.note = `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]} live here`;
}
const ZONE_IDS = Object.keys(ZONES).filter((z) => !ZONES[z].rare); // the lands a world is made of (adding one changes every world)
const LOOK_IDS = Object.keys(ZONES); // what a tile can look like (Chunk.lz): the rare land too

// what each zone grows: tree mix, forest level, ponds, houses, gathering spots
const LOOK = {
  grass: { forest: 0.6, trees: 0.03, ponds: 0.25, house: 0.45, flowers: 14, rocks: 8, nodes: { wood: 2, stone: 1 } },
  water: { forest: 0.68, trees: 0.02, ponds: 1, house: 0.3, flowers: 6, rocks: 6, nodes: { clay: 2, wood: 1 } },
  rock: { forest: 0.72, trees: 0.008, ponds: 0.05, house: 0.25, flowers: 2, rocks: 10, nodes: { stone: 2, iron: 1 } }, // ((1.64) was 34 pebbles: it has its own blocks and crystals now)
  fire: { forest: 0.74, trees: 0.03, ponds: 0.35, house: 0.3, flowers: 3, rocks: 16, nodes: { iron: 1, stone: 1, wood: 1 } },
  storm: { forest: 0.58, trees: 0.03, ponds: 0.3, house: 0.25, flowers: 4, rocks: 14, nodes: { stone: 1, iron: 1, wood: 1 } },
  fairy: { forest: 0.66, trees: 0.04, ponds: 0.3, house: 0.4, flowers: 34, rocks: 4, nodes: { wood: 1, clay: 1 } },
  hollow: { forest: 0.66, trees: 0.03, ponds: 0.2, house: 0.25, flowers: 10, rocks: 10, nodes: { stone: 1, iron: 1, wood: 1 } },
  shore: { forest: 0.7, trees: 0.035, ponds: 0.7, house: 0.35, flowers: 0, rocks: 8, nodes: { wood: 1, stone: 1, clay: 1 } },
  vale: { forest: 0.62, trees: 0.03, ponds: 0.5, house: 1, flowers: 0, rocks: 0, nodes: { wood: 1, stone: 1, clay: 1, iron: 1 } },
};

// The story's first run: the road from the ruins of Brightnest south to Hearthvale's North Gate, a
// straight dirt road between walls of forest (tiles). x: the road's middle; hw: the clearing's half
// width; things happen as you pass hatchY, ambushY, signY and chaseY; gateY: the arch at the end.
// (1.25) Half as long as before (the gate was at 84): new players were giving up on the way.
export const STORY_ROAD = { x: 16, ruinY: 12, ruinR: 10, spawnY: 15, hw: 6, hatchY: 25, ambushY: 33, signY: 39, chaseY: 43, gateY: 52 };
// (1.77) ...or only the ruins, a wide round clearing closed in by the forest (world/first_fight.js)
export const STORY_FIGHT = { x: 16, ruinY: 16, ruinR: 14, spawnY: 17, hw: 6, only: true };

const key = (cx, cy) => (cx + 32768) * 65536 + (cy + 32768);
const ihash = (a, b, c) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35) ^ Math.imul(c + 0x27d4eb2f, 0x165667b1); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return h >>> 0; };

export class World {
  constructor(seed = (Math.random() * 1e9) | 0, opts = {}) {
    this.seed = seed;
    this.infinite = true;
    this.story = opts.story ? (opts.story === 'fight' ? STORY_FIGHT : STORY_ROAD) : null; // the road to Hearthvale (or its beginning) instead of the open wild
    this.chunks = new Map();
    this.objects = []; this.houses = []; this.nodes = []; this.lights = [];
    this.activeKey = null;
    this.houseCount = 0;
    // the village plaza is in the middle of chunk (0, 0)
    this.center = { tx: CHUNK / 2, ty: CHUNK / 2 };
    this.spawn = { x: this.center.tx * TILE + 8, y: (this.center.ty + 3) * TILE };
    if (this.story) this.spawn = { x: this.story.x * TILE + 8 - 14, y: this.story.spawnY * TILE };
    this.flowDist = new Int16Array(FLOW * FLOW);
    this.flowX0 = 0; this.flowY0 = 0;
    this.flowFrom = -1;
    // (1.38) what this run has used up on the map (gathered spots, searched houses), so a run left and
    // continued later (Game.resumeRun) finds the same map as it was: usedState() / restoreUsed()
    this.gone = new Set(); this.houseFlags = new Map();
    // (1.65) the rare land: the zone cell that became it ([i, j]; null: none), whether this run has rolled for it, and
    // the chunks the hero has been near enough to see (on the map too), which never change. (1.81) valeOn: this run can have it;
    // known: the cells ("i,j") whose land shows in a chunk that was seen, so they are what they are
    // (1.84) valeT: the seconds it has left (null: nobody has been in it yet); valeOver: it has turned into an everyday land;
    // valeOld: its buildings the hero had been in by then (their rooms stay as they were); mapV: goes up when the land seen changes
    this.valeT = null; this.valeOver = false; this.valeOld = new Set(); this.making = false; this.mapV = 0;
    this.vale = null; this.valeRoll = false; this.valeOn = false; this.seen = new Set(); this.seenAt = null; this.known = new Set();
    this.activate(this.spawn.x, this.spawn.y);
  }
  objKey(o) { return `${Math.round(o.x)},${Math.round(o.y)}`; }
  usedState() {
    const houses = [];
    for (const c of this.chunks.values()) for (const h of c.houses) if (h.visited || h.looted) houses.push([h.id, h.visited ? 1 : 0, h.looted ? 1 : 0]);
    return { gone: [...this.gone], houses, vale: this.vale, valeRoll: this.valeRoll, valeOn: this.valeOn, valeIn: !!this.valeIn, valeT: this.valeT == null ? null : Math.round(this.valeT * 10) / 10, valeOver: this.valeOver, valeOld: [...this.valeOld], seen: [...this.seen] };
  }
  restoreUsed(u) {
    if (!u) return;
    for (const k of u.gone || []) this.gone.add(k);
    for (const [id, v, l] of u.houses || []) this.houseFlags.set(id, { v, l });
    for (const k of u.seen || []) this.seen.add(k);
    this.valeRoll = !!u.valeRoll; this.valeIn = !!u.valeIn; this.valeOn = !!u.valeOn;
    this.valeT = u.valeT ?? null; this.valeOver = !!u.valeOver; for (const id of u.valeOld || []) this.valeOld.add(id);
    for (const c of this.touched(this.seen).keys()) this.known.add(c);
    if (u.vale) { this.vale = u.vale; this.chunks.clear(); } // (the land the run had found its rare land in)
    for (const c of this.chunks.values()) this.applyUsed(c);
    this.activeKey = null; this.activate(this.spawn.x, this.spawn.y);
  }
  // (a new chunk, or one made before the restore)
  applyUsed(c) {
    if (this.gone.size) { const keep = (o) => !this.gone.has(this.objKey(o)); c.objects = c.objects.filter(keep); c.nodes = c.nodes.filter(keep); }
    for (const h of c.houses) { const f = this.houseFlags.get(h.id); if (f) { h.visited = !!f.v; h.looted = !!f.l; } }
  }

  // ------------------------------------------------------------ chunks
  chunk(cx, cy) {
    const k = key(cx, cy);
    let c = this.chunks.get(k);
    if (!c) { c = new Chunk(this, cx, cy); this.chunks.set(k, c); }
    return c;
  }
  chunkOfTile(tx, ty) { return this.chunk(Math.floor(tx / CHUNK), Math.floor(ty / CHUNK)); }
  // Keep the chunks around the hero live; the scene lists (objects, houses, nodes, lights) hold only those.
  activate(px, py) {
    const cx = Math.floor(px / TILE / CHUNK), cy = Math.floor(py / TILE / CHUNK);
    const k = key(cx, cy);
    if (k === this.activeKey) return false;
    this.activeKey = k;
    const live = [];
    for (let y = cy - ACTIVE_R; y <= cy + ACTIVE_R; y++) for (let x = cx - ACTIVE_R; x <= cx + ACTIVE_R; x++) live.push(this.chunk(x, y));
    this.active = live;
    this.objects = live.flatMap((c) => c.objects);
    this.houses = live.flatMap((c) => c.houses);
    this.nodes = live.flatMap((c) => c.nodes);
    this.lights = live.flatMap((c) => c.lights);
    return true;
  }
  // Take an object off the map for good (a gathered spot).
  removeObject(o) {
    this.gone.add(this.objKey(o));
    const c = o.chunk;
    if (c) { c.objects = c.objects.filter((x) => x !== o); c.nodes = c.nodes.filter((x) => x !== o); }
    this.objects = this.objects.filter((x) => x !== o);
    this.nodes = this.nodes.filter((x) => x !== o);
  }
  // Chunks overlapping a pixel rectangle (for drawing ground decals).
  chunksIn(x0, y0, x1, y1) {
    const out = [];
    const c0 = Math.floor(x0 / TILE / CHUNK), c1 = Math.floor(x1 / TILE / CHUNK);
    const r0 = Math.floor(y0 / TILE / CHUNK), r1 = Math.floor(y1 / TILE / CHUNK);
    for (let y = r0; y <= r1; y++) for (let x = c0; x <= c1; x++) out.push(this.chunk(x, y));
    return out;
  }

  tileAt(tx, ty) { const c = this.chunkOfTile(tx, ty); return c.tiles[(ty - c.ty0) * CHUNK + (tx - c.tx0)]; }
  solidAt(tx, ty) { const c = this.chunkOfTile(tx, ty); return c.solid[(ty - c.ty0) * CHUNK + (tx - c.tx0)]; }
  skinAt(tx, ty) { const c = this.chunkOfTile(tx, ty); return c.skin[(ty - c.ty0) * CHUNK + (tx - c.tx0)]; }

  // ------------------------------------------------------------ the rare land (1.65)
  // Remember what the hero has been near enough to see: the radar shows 56 tiles each way (Game.updateZone calls this)
  see(px, py) {
    const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE), R = 64, f = (v) => Math.floor(v / CHUNK);
    const at = `${f(tx - R)},${f(tx + R)},${f(ty - R)},${f(ty + R)}`;
    if (at === this.seenAt) return;
    this.seenAt = at;
    const news = [];
    for (let y = f(ty - R); y <= f(ty + R); y++) for (let x = f(tx - R); x <= f(tx + R); x++) if (!this.seen.has(key(x, y))) news.push(key(x, y));
    if (!news.length) return;
    this.discover(news, px, py);
    for (const k of news) this.seen.add(k);
  }
  // The 9 zone cells round a tile: [distance to the cell's middle, i, j], nearest first
  cellsNear(tx, ty) {
    const ci = Math.floor(tx / ZONE_CELL), cj = Math.floor(ty / ZONE_CELL), out = [];
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
      const h = ihash(this.seed, i, j);
      out.push([Math.hypot(tx - (i + 0.15 + 0.7 * ((h & 1023) / 1023)) * ZONE_CELL, ty - (j + 0.15 + 0.7 * (((h >>> 10) & 1023) / 1023)) * ZONE_CELL), i, j]);
    }
    return out.sort((a, b) => a[0] - b[0]);
  }
  // The cells whose land shows in these chunks: "i,j" -> how far it is from a chunk's nearest looked-at spot. A land's look still
  // reaches a bit past its edge (zoneEdge), so that counts too
  touched(chunks) {
    const out = new Map(), reach = 24;
    for (const k of chunks) {
      const cx = Math.floor(k / 65536) - 32768, cy = (k % 65536) - 32768;
      for (let y = 0; y <= CHUNK; y += 8) for (let x = 0; x <= CHUNK; x += 8) {
        const cells = this.cellsNear(cx * CHUNK + x, cy * CHUNK + y);
        for (const [d, i, j] of cells) { const c = `${i},${j}`, e = d - cells[0][0]; if (e < reach && e < (out.get(c) ?? 1e9)) out.set(c, e); }
      }
    }
    return out;
  }
  // (1.81) The hero is about to see these chunks for the first time. In a run that can have the rare land, each land that shows in
  // them and was never seen before may be it (RARE_LAND.patch), the nearest first, until one is. Nothing on screen or on the map
  // ever changes: only chunks nobody has seen are made again.
  discover(news, px, py) {
    const fresh = [...this.touched(news).keys()].filter((c) => !this.known.has(c));
    for (const c of fresh) this.known.add(c);
    if (!this.valeOn || this.vale || !fresh.length) return;
    const tx = px / TILE, ty = py / TILE, far = (c) => { const [i, j] = c.split(',').map(Number), h = ihash(this.seed, i, j); return Math.hypot(tx - (i + 0.15 + 0.7 * ((h & 1023) / 1023)) * ZONE_CELL, ty - (j + 0.15 + 0.7 * (((h >>> 10) & 1023) / 1023)) * ZONE_CELL); };
    const it = fresh.filter((c) => c !== '0,0').sort((a, b) => far(a) - far(b)).find(() => Math.random() < RARE_LAND.patch);
    if (!it) return;
    for (const k of [...this.chunks.keys()]) if (!this.seen.has(k) && this.touched([k]).has(it)) this.chunks.delete(k);
    this.vale = it.split(',').map(Number);
    this.activeKey = null; this.flowFrom = -1;
    this.activate(px, py);
  }
  // (1.84) The everyday land the rare land's spot would have been, and turns into
  get valeLand() { const [i, j] = this.vale; return ZONE_IDS[(ihash(this.seed, i, j) >>> 20) % ZONE_IDS.length]; }
  // Its time is up. Every tree, rock, pond and building stays where it is, so nobody ends up stuck in one: only what they look like
  // changes (Chunk.turn). A chunk made later, or by a continued run, is made as it was and turned right away. Gives the chunks
  // that changed.
  fadeVale(px, py) {
    if (!this.vale || this.valeOver) return [];
    for (const c of this.chunks.values()) for (const h of c.houses) if (h.visited && h.spr.includes('_vale')) this.valeOld.add(h.id);
    this.valeOver = true;
    const news = [...this.chunks.values()].filter((c) => c.turn(true));
    this.mapV++; this.flowFrom = -1; this.activeKey = null;
    this.activate(px, py);
    return news;
  }

  // ------------------------------------------------------------ zones
  // the land of zone cell (i, j); h: its hash
  cellZone(i, j, h) { return this.vale && this.vale[0] === i && this.vale[1] === j && (!this.valeOver || this.making) ? 'vale' : i === 0 && j === 0 ? 'grass' : ZONE_IDS[(h >>> 20) % ZONE_IDS.length]; }
  zoneAt(tx, ty) {
    if (this.story) return 'grass';
    if (Math.hypot(tx - this.center.tx, ty - this.center.ty) < 22) return 'grass'; // around the village
    const ci = Math.floor(tx / ZONE_CELL), cj = Math.floor(ty / ZONE_CELL);
    let best = Infinity, zone = 'grass';
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
      const h = ihash(this.seed, i, j);
      const px = (i + 0.15 + 0.7 * ((h & 1023) / 1023)) * ZONE_CELL, py = (j + 0.15 + 0.7 * (((h >>> 10) & 1023) / 1023)) * ZONE_CELL;
      const d = (tx - px) ** 2 + (ty - py) ** 2;
      if (d < best) { best = d; zone = this.cellZone(i, j, h); }
    }
    return zone;
  }
  zoneAtPx(x, y) { return this.zoneAt(Math.floor(x / TILE), Math.floor(y / TILE)); }
  // (1.64) [about how many tiles (tx, ty) lies inside its zone (0 at the edge, up to 99), the zone on the other side]
  zoneEdge(tx, ty) {
    if (this.story) return [99, 'grass'];
    const dv = Math.hypot(tx - this.center.tx, ty - this.center.ty) - 22; // the village's green ring
    if (dv < 0) return [0, 'grass'];
    const ci = Math.floor(tx / ZONE_CELL), cj = Math.floor(ty / ZONE_CELL), cells = [];
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
      const h = ihash(this.seed, i, j);
      const px = (i + 0.15 + 0.7 * ((h & 1023) / 1023)) * ZONE_CELL, py = (j + 0.15 + 0.7 * (((h >>> 10) & 1023) / 1023)) * ZONE_CELL;
      cells.push([(tx - px) ** 2 + (ty - py) ** 2, this.cellZone(i, j, h)]);
    }
    cells.sort((a, b) => a[0] - b[0]);
    const other = cells.find((c) => c[1] !== cells[0][1]);
    const e = other ? (Math.sqrt(other[0]) - Math.sqrt(cells[0][0])) / 2 : 99;
    if (cells[0][1] !== 'grass' && dv < e) return [dv, 'grass'];
    return [e, other ? other[1] : cells[0][1]];
  }

  // ------------------------------------------------------------ collision
  blocks(tx, ty, flyer) {
    const s = this.solidAt(tx, ty);
    return flyer ? s === SOLID.BORDER : s !== 0;
  }
  // Move a circle-collider entity, sliding along solid tiles.
  move(ent, dx, dy, r, flyer = false) {
    ent.x += dx; this.resolve(ent, r, flyer);
    ent.y += dy; this.resolve(ent, r, flyer);
  }
  resolve(ent, r, flyer) {
    const tx0 = Math.floor((ent.x - r) / TILE), tx1 = Math.floor((ent.x + r) / TILE);
    const ty0 = Math.floor((ent.y - r) / TILE), ty1 = Math.floor((ent.y + r) / TILE);
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      if (!this.blocks(tx, ty, flyer)) continue;
      const rx = tx * TILE, ry = ty * TILE;
      const nx = clamp(ent.x, rx, rx + TILE), ny = clamp(ent.y, ry, ry + TILE);
      const dx = ent.x - nx, dy = ent.y - ny;
      const d2 = dx * dx + dy * dy;
      if (d2 >= r * r) continue;
      if (d2 === 0) {
        // centre inside the tile: push out along the shortest axis
        const l = ent.x - rx, rr = rx + TILE - ent.x, t = ent.y - ry, b = ry + TILE - ent.y;
        const m = Math.min(l, rr, t, b);
        if (m === l) ent.x = rx - r; else if (m === rr) ent.x = rx + TILE + r;
        else if (m === t) ent.y = ry - r; else ent.y = ry + TILE + r;
        continue;
      }
      const d = Math.sqrt(d2);
      ent.x = nx + (dx / d) * r; ent.y = ny + (dy / d) * r;
    }
  }
  walkable(x, y) { return this.solidAt(Math.floor(x / TILE), Math.floor(y / TILE)) === 0; }

  // ------------------------------------------------------------ flow field (BFS toward the player)
  // It covers a FLOW x FLOW tile window centred on the hero, rebuilt when the hero changes tile.
  updateFlow(px, py) {
    const ptx = Math.floor(px / TILE), pty = Math.floor(py / TILE);
    const from = ptx * 100003 + pty;
    if (from === this.flowFrom) return;
    this.flowFrom = from;
    const x0 = this.flowX0 = ptx - FLOW / 2, y0 = this.flowY0 = pty - FLOW / 2;
    // the solid map for the window, read once
    const solid = this.flowSolid || (this.flowSolid = new Uint8Array(FLOW * FLOW));
    for (const c of this.chunksIn(x0 * TILE, y0 * TILE, (x0 + FLOW) * TILE - 1, (y0 + FLOW) * TILE - 1)) {
      const ax = Math.max(x0, c.tx0), bx = Math.min(x0 + FLOW, c.tx0 + CHUNK);
      const ay = Math.max(y0, c.ty0), by = Math.min(y0 + FLOW, c.ty0 + CHUNK);
      for (let ty = ay; ty < by; ty++) for (let tx = ax; tx < bx; tx++) solid[(ty - y0) * FLOW + (tx - x0)] = c.solid[(ty - c.ty0) * CHUNK + (tx - c.tx0)];
    }
    const dist = this.flowDist;
    dist.fill(32767);
    const q = this.flowQ || (this.flowQ = new Int32Array(FLOW * FLOW));
    let head = 0, tail = 0;
    const start = (pty - y0) * FLOW + (ptx - x0);
    dist[start] = 0; q[tail++] = start;
    while (head < tail) {
      const cur = q[head++];
      const cxx = cur % FLOW, cyy = (cur / FLOW) | 0;
      const nd = dist[cur] + 1;
      if (nd > 90) continue;
      for (let k = 0; k < 4; k++) {
        const nx = cxx + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = cyy + (k === 2 ? 1 : k === 3 ? -1 : 0);
        if (nx < 0 || ny < 0 || nx >= FLOW || ny >= FLOW) continue;
        const ni = ny * FLOW + nx;
        if (solid[ni] || dist[ni] <= nd) continue;
        dist[ni] = nd; q[tail++] = ni;
      }
    }
  }
  // Steps from (x, y) to the hero, or 32767 when unknown (outside the window or cut off).
  flowAt(x, y) {
    const tx = Math.floor(x / TILE) - this.flowX0, ty = Math.floor(y / TILE) - this.flowY0;
    if (tx < 0 || ty < 0 || tx >= FLOW || ty >= FLOW) return 32767;
    return this.flowDist[ty * FLOW + tx];
  }
  // Direction (unit vector) a walker at (x,y) should move to approach the player
  flowDir(x, y) {
    const tx = Math.floor(x / TILE) - this.flowX0, ty = Math.floor(y / TILE) - this.flowY0;
    if (tx < 1 || ty < 1 || tx >= FLOW - 1 || ty >= FLOW - 1) return null;
    const dist = this.flowDist, solid = this.flowSolid;
    const here = dist[ty * FLOW + tx];
    let best = here, bx = 0, by = 0;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      if (!ox && !oy) continue;
      const nx = tx + ox, ny = ty + oy;
      if (ox && oy && (solid[ty * FLOW + nx] || solid[ny * FLOW + tx])) continue;
      const d = dist[ny * FLOW + nx];
      if (d < best) { best = d; bx = ox; by = oy; }
    }
    if (best >= here) return null;
    const tx2 = (tx + this.flowX0 + bx) * TILE + 8, ty2 = (ty + this.flowY0 + by) * TILE + 8;
    const dx = tx2 - x, dy = ty2 - y, d = Math.hypot(dx, dy) || 1;
    return { x: dx / d, y: dy / d };
  }
}

// ---------------------------------------------------------------- one chunk of land
class Chunk {
  constructor(world, cx, cy) {
    this.world = world; this.cx = cx; this.cy = cy;
    this.tx0 = cx * CHUNK; this.ty0 = cy * CHUNK;
    const n = CHUNK * CHUNK;
    this.tiles = new Uint8Array(n); this.solid = new Uint8Array(n); this.reserved = new Uint8Array(n); this.skin = new Uint8Array(n);
    this.lz = new Uint8Array(n); // (1.64) which zone's look each tile has (its zone, with a wavy line where a land with its own look meets another)
    this.objects = []; this.baked = []; this.shadows = []; this.bakedTall = [];
    this.houses = []; this.nodes = []; this.lights = [];
    this.seed = world.seed;
    this.rng = mulberry32(ihash(world.seed, cx, cy));
    world.making = true; this.generate(); world.making = false; // (making: the rare land as it was, even once it has turned)
    if (world.gone) world.applyUsed(this); // (1.38) a continued run: what it had used up stays used
    if (world.valeOver) this.turn();
  }
  r() { return this.rng(); }
  ri(a, b) { return Math.floor(a + this.rng() * (b - a + 1)); }
  inb(tx, ty) { return tx >= this.tx0 && ty >= this.ty0 && tx < this.tx0 + CHUNK && ty < this.ty0 + CHUNK; }
  idx(tx, ty) { return (ty - this.ty0) * CHUNK + (tx - this.tx0); }
  // inside the chunk only: neighbours are never generated from here, so outside reads as grass
  tileAt(tx, ty) { return this.inb(tx, ty) ? this.tiles[this.idx(tx, ty)] : T.GRASS; }
  setTile(tx, ty, t) { if (this.inb(tx, ty)) this.tiles[this.idx(tx, ty)] = t; }
  free(tx, ty, w = 1, h = 1, margin = 0) {
    for (let y = ty - margin; y < ty + h + margin; y++) for (let x = tx - margin; x < tx + w + margin; x++) {
      if (!this.inb(x, y)) return false;
      const i = this.idx(x, y);
      if (this.reserved[i] || this.solid[i]) return false;
    }
    return true;
  }
  reserve(tx, ty, w, h) { for (let y = ty; y < ty + h; y++) for (let x = tx; x < tx + w; x++) if (this.inb(x, y)) this.reserved[this.idx(x, y)] = 1; }
  add(o) { o.chunk = this; this.objects.push(o); return o; }
  prop(spr, tx, ty, solid = true, extra = {}) {
    if (!this.inb(tx, ty)) return null;
    const i = this.idx(tx, ty);
    if (this.solid[i] || this.tiles[i] === T.WATER) return null;
    if (solid) this.solid[i] = SOLID.WALL;
    this.reserved[i] = 1;
    const x = tx * TILE + 8, y = ty * TILE + 14;
    return this.add({ spr, x, y, sortY: y, ...extra });
  }
  // a random tile inside the chunk, keeping `m` tiles from its edges
  spot(m = 1) { return [this.tx0 + this.ri(m, CHUNK - 1 - m), this.ty0 + this.ri(m, CHUNK - 1 - m)]; }
  zone(tx, ty) { return this.world.zoneAt(tx, ty); }
  lookZone(tx, ty) { return this.inb(tx, ty) ? LOOK_IDS[this.lz[this.idx(tx, ty)]] : this.zone(tx, ty); } // (1.64) the land a tile looks like

  // ------------------------------------------------------------ generation
  generate() {
    const W = this.world, s = this.seed;
    if (W.story) { this.generateStory(); return; }
    const village = this.cx === 0 && this.cy === 0;
    // ground
    for (let ty = this.ty0; ty < this.ty0 + CHUNK; ty++) for (let tx = this.tx0; tx < this.tx0 + CHUNK; tx++) {
      const z0 = this.zone(tx, ty);
      // (1.64) near a land with its own look, the line between the two lands' looks wanders a few tiles either side
      let z = z0, d = 99;
      if (SKIN_IDS.size) {
        const [e, other] = this.world.zoneEdge(tx, ty);
        if (e < 8 && (SKIN[z0] || SKIN[other])) {
          const ez = e + (fbm(tx * 0.11, ty * 0.11, s + 31) - 0.5) * 16;
          if (ez < 0) { z = other; d = -ez; } else d = ez;
          if (SKIN[z0] && SKIN[other]) d = 99; // two such lands meet with no green between them
        }
      }
      const L = LOOK[z];
      this.lz[this.idx(tx, ty)] = LOOK_IDS.indexOf(z);
      let t = T.GRASS;
      const forest = fbm(tx * 0.07, ty * 0.07, s + 5);
      const patch = fbm(tx * 0.09, ty * 0.09, s + 11);
      // the zone's own ground covers much of it (the lakes get theirs as beaches round the water)
      const own = { rock: 0.44, storm: 0.48, fire: 0.42, fairy: 0.5, water: 0.6, hollow: 0.44 }[z];
      if (SKIN[z]) { if (patch + Math.min(d, 8) * 0.06 > 0.55) t = ZONE_GROUND[z]; } // all of it, ragged at the edges
      else if (own !== undefined && patch > own) t = ZONE_GROUND[z];
      this.skin[this.idx(tx, ty)] = SKIN[z] || 0;
      if (forest > L.forest) t = T.DARK;
      // winding trails across the land
      const road = fbm(tx * 0.017, ty * 0.017, s + 21);
      if (Math.abs(road - 0.5) < 0.011 && z !== 'vale') t = T.DIRT; // (nobody walks the rare land: no trails)
      this.tiles[this.idx(tx, ty)] = t;
    }
    if (village) this.makeVillage();
    this.placePonds();
    if (!village) this.placeHouse();
    this.placeTrees();
    this.placeDecor();
    this.placeNodes();
  }
  look() { return LOOK[this.zone(this.tx0 + CHUNK / 2, this.ty0 + CHUNK / 2)]; }

  // The road to Hearthvale: a scorched clearing round the crater where Brightnest stood, then a straight
  // road south between walls of forest, to the town's North Gate. Small things lying about don't block.
  generateStory() {
    const R = this.world.story, s = this.seed;
    for (let ty = this.ty0; ty < this.ty0 + CHUNK; ty++) for (let tx = this.tx0; tx < this.tx0 + CHUNK; tx++) {
      const wob = (fbm(tx * 0.13, ty * 0.13, s + 3) - 0.5) * 4; // the forest's edge wanders a little
      const dx = Math.abs(tx - R.x), dr = Math.hypot(tx - R.x, (ty - R.ruinY) * 1.15);
      const ruins = dr <= Math.min(R.ruinR + wob, 15), road = !R.only && ty > R.ruinY && ty < R.gateY && dx <= R.hw + wob;
      const arch = !R.only && ty >= R.gateY && ty <= R.gateY + 1 && dx <= 1;
      let t = T.GRASS;
      if (!ruins && !road && !arch) t = T.DARK;
      else if (ruins && dr < R.ruinR - 3 && fbm(tx * 0.23, ty * 0.23, s + 9) > 0.53) t = T.ASH; // scorched patches
      if (!R.only && t !== T.DARK && dx <= 1 && ty >= R.ruinY + 1 && ty <= R.gateY + 1) t = T.DIRT;
      const k = this.idx(tx, ty);
      this.tiles[k] = t;
      // the middle of the way stays clear (trees only near the forest's edge)
      if (t !== T.DARK && (dx < R.hw - 1 || dr < R.ruinR - 2)) this.reserved[k] = 1;
    }
    // what's left of Brightnest: things scattered round the clearing (none of them block)
    if (this.inb(R.x, R.ruinY)) {
      const junk = ['crate_open', 'pot_broken', 'barrel_open', 'cart', 'hay', 'crate_open', 'pot_broken', 'barrel'];
      junk.forEach((spr, i) => {
        const a = i * 2.4 + 0.6, d = 5 + (i % 3) * 1.6;
        const tx = Math.round(R.x + Math.cos(a) * d * 1.2), ty = Math.round(R.ruinY + Math.sin(a) * d * 0.8);
        if (Math.abs(tx - R.x) <= 1 && ty > R.ruinY) return; // not on the road out
        this.prop(spr, tx, ty, false);
      });
    }
    // the signpost halfway, and berry bushes to brush past
    if (R.only) { this.placeTrees(); this.placeDecor(); this.wallIn(); return; }
    if (this.inb(R.x + 3, R.signY)) this.prop('sign', R.x + 3, R.signY, false);
    for (const [ox, oy] of [[-4, R.signY + 2], [4, R.signY - 3], [-3, R.ambushY - 6], [5, R.chaseY - 8]]) {
      const tx = R.x + ox, ty = oy;
      if (!this.inb(tx, ty)) continue;
      this.add({ spr: 'bush_1', x: tx * TILE + 8, y: ty * TILE + 13, sortY: ty * TILE + 13 });
    }
    // Hearthvale's North Gate in the wall of trees at the end of the road
    if (this.inb(R.x, R.gateY + 1)) {
      const y = (R.gateY + 2) * TILE + 4;
      this.add({ spr: 'town_gate', x: R.x * TILE + 8, y, sortY: y });
      this.shadows.push({ x: R.x * TILE + 8, y: y - 2, rx: 46, ry: 7 });
    }
    this.placeTrees();
    this.placeDecor();
    this.wallIn();
  }
  // the forest is a wall in the story: the road is the only way
  wallIn() { for (let k = 0; k < this.tiles.length; k++) if (this.tiles[k] === T.DARK && !this.solid[k]) this.solid[k] = SOLID.WALL; }

  makeVillage() {
    const { tx: cx, ty: cy } = this.world.center;
    for (let ty = cy - 8; ty <= cy + 8; ty++) for (let tx = cx - 8; tx <= cx + 8; tx++) {
      const d = Math.hypot(tx - cx, ty - cy);
      if (d <= 4.6) this.setTile(tx, ty, T.STONE);
      else if (this.tileAt(tx, ty) === T.DARK) this.setTile(tx, ty, T.GRASS);
      if (d <= 7.5) this.reserved[this.idx(tx, ty)] = 1;
    }
    // well and lamps on the plaza
    this.solid[this.idx(cx, cy)] = SOLID.WALL; this.solid[this.idx(cx - 1, cy)] = SOLID.WALL;
    this.add({ spr: 'well', x: cx * TILE, y: cy * TILE + 15, sortY: cy * TILE + 15 });
    this.shadows.push({ x: cx * TILE, y: cy * TILE + 14, rx: 13, ry: 4 });
    for (const [ox, oy] of [[-5, -4], [5, -4], [-5, 4], [5, 4]]) {
      this.solid[this.idx(cx + ox, cy + oy)] = SOLID.WALL;
      const x = (cx + ox) * TILE + 8, y = (cy + oy) * TILE + 15;
      this.add({ spr: 'lamp', x, y, sortY: y });
      this.lights.push({ x, y: y - 24, r: 46 });
    }
    this.prop('sign', cx + 3, cy + 6, true);
    // three cottages around the plaza, joined to it by dirt paths
    for (let k = 0; k < 3; k++) {
      const B = BUILDINGS.cottage;
      for (let attempt = 0; attempt < 200; attempt++) {
        const a = (k / 3) * Math.PI * 2 + this.r() * 0.8 - 0.4 - Math.PI / 2;
        const d = 9 + this.r() * 3;
        const tx = Math.round(cx + Math.cos(a) * d - B.tw / 2), ty = Math.round(cy + Math.sin(a) * d - B.th / 2);
        if (this.addHouse('cottage', tx, ty)) break;
      }
    }
    for (const hs of this.houses) this.carve(Math.floor(hs.doorX / TILE), Math.floor(hs.doorY / TILE), cx, cy);
    // roads out of the village in four directions
    this.carve(cx, cy, cx + this.ri(-3, 3), this.ty0);
    this.carve(cx, cy, cx + this.ri(-3, 3), this.ty0 + CHUNK - 1);
    this.carve(cx, cy, this.tx0, cy + this.ri(-3, 3));
    this.carve(cx, cy, this.tx0 + CHUNK - 1, cy + this.ri(-3, 3));
  }
  carve(ax, ay, bx, by) {
    let x = ax, y = ay, guard = 0;
    const paint = () => {
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
        const X = x + i, Y = y + j;
        if (!this.inb(X, Y)) continue;
        const k = this.idx(X, Y);
        if (this.solid[k]) continue;
        if (this.tiles[k] !== T.STONE) this.tiles[k] = T.DIRT;
        this.reserved[k] = 1;
      }
    };
    while ((x !== bx || y !== by) && guard++ < 400) {
      paint();
      const dx = bx - x, dy = by - y, wx = Math.abs(dx), wy = Math.abs(dy);
      if (wx && (!wy || this.r() < wx / (wx + wy))) x += Math.sign(dx); else y += Math.sign(dy);
    }
    paint();
  }

  // A loot house (the clock stops inside). Returns it, or null if it didn't fit.
  addHouse(kind, tx, ty, pic = -1) {
    const B = BUILDINGS[kind];
    if (!this.free(tx - 1, ty, B.tw + 2, B.th + 2, 0)) return null;
    const px = tx * TILE, py = ty * TILE;
    const n = this.world.houseCount++;
    const hz = this.lookZone(tx + (B.tw >> 1), ty + (B.th >> 1)), hh = ihash(this.seed, tx, ty);
    // (1.64) each redrawn land has three houses of its own (each also mirrored) and its own shrine
    const land = HOUSE_OF[hz];
    const ruin = hz === 'vale'; // (1.65) the rare land's ruins: the gate and the temple (pictures 0 and 1, the nest 2 is only scenery), a shrine's rooms inside
    if (ruin && kind === 'barn') return null;
    const spr = ruin && kind === 'cottage' ? `house_vale_${(pic < 0 ? hh & 1 : pic) + (hh & 2 ? 3 : 0)}` : kind === 'cottage' ? (land ? `house_${land}_${hh % 6}` : `house_${hh % 6}`) : kind === 'shrine' && land ? `shrine_${land}` : kind;
    const house = {
      id: ihash(this.seed, tx, ty) % 1000000, kind: ruin ? 'shrine' : kind, B, tx, ty, px, py, spr, n,
      name: ruin ? (kind === 'shrine' ? 'Legend Shrine' : (pic < 0 ? hh & 1 : pic) ? 'Sky Temple' : 'Aurora Gate') : null,
      doorX: px + B.door[0], doorY: py + B.door[1],
      sortY: py + B.sortY, looted: false, visited: false, interior: null,
    };
    this.houses.push(house);
    const [c0, c1, r0, r1] = B.solid;
    for (let y = ty + r0; y <= ty + r1; y++) for (let x = tx + c0; x <= tx + c1; x++) if (this.inb(x, y)) this.solid[this.idx(x, y)] = SOLID.WALL;
    this.reserve(tx - 1, ty, B.tw + 2, B.th + 2);
    this.add({ spr, x: px + B.sw / 2, y: py + B.sh - 1, sortY: house.sortY, fade: true, house });
    this.shadows.push({ x: px + (B.tw * TILE) / 2, y: py + B.sortY, rx: B.tw * 8, ry: 5 });
    this.lights.push({ x: house.doorX + 12, y: house.doorY - 26, r: 34 });
    // a patch of dirt at the door, and a few crates or barrels beside the house
    const dx = Math.floor(house.doorX / TILE), dy = Math.floor(house.doorY / TILE);
    if (!ruin) for (let y = dy; y <= dy + 1; y++) for (let x = dx - 1; x <= dx; x++) if (this.inb(x, y) && !this.solid[this.idx(x, y)] && this.tileAt(x, y) !== T.WATER) this.setTile(x, y, T.DIRT);
    const sideX = this.r() < 0.5 ? tx - 1 : tx + B.tw - (kind === 'cottage' ? 1 : 0);
    const props = ruin ? [`pillar_broken_${hh % 4}`, `crystal_rainbow_${(hh >>> 2) % 4}`] : kind === 'barn' ? ['hay', 'crate', 'barrel'] : ['crate', 'barrel', 'pot'];
    for (let k = 0, n2 = this.ri(1, props.length); k < n2; k++) {
      const x = sideX, y = ty + B.solid[3] - k;
      if (!this.inb(x, y) || this.solid[this.idx(x, y)] || this.tileAt(x, y) === T.WATER) continue;
      this.solid[this.idx(x, y)] = SOLID.WALL;
      this.add({ spr: props[k], x: x * TILE + 8, y: y * TILE + 15, sortY: y * TILE + 15 });
    }
    return house;
  }
  placeHouse() {
    const L = this.look();
    if (this.r() > L.house) return;
    const z = this.zone(this.tx0 + CHUNK / 2, this.ty0 + CHUNK / 2);
    // (1.65) the rare land's four ruins take turns: any four chunks side by side have the gate, the temple, the nest and the shrine
    const ruin = z === 'vale' ? (this.cx & 1) + 2 * (this.cy & 1) : -1;
    const kind = ruin >= 0 ? (ruin === 3 ? 'shrine' : 'cottage') : z === 'fairy' && this.r() < SHRINES.fairy ? 'shrine' : SKIN[z] && this.r() < SHRINES.any ? 'shrine' : z === 'grass' && this.r() < 0.3 ? 'barn' : 'cottage';
    const B = BUILDINGS[kind], nest = ruin === 2;
    for (let attempt = 0; attempt < 40; attempt++) {
      const tx = this.tx0 + this.ri(2, CHUNK - B.tw - 3), ty = this.ty0 + this.ri(1, CHUNK - B.th - 3);
      if (nest) { if (this.addNest(tx, ty)) return; continue; }
      const h = this.addHouse(kind, tx, ty, ruin);
      if (!h) continue;
      if (kind !== 'shrine' && z === 'grass' && this.r() < 0.5) this.placeFarm(h);
      return;
    }
  }
  // (1.65) the rare land's giant nest: scenery as big as a cottage, nothing to enter
  addNest(tx, ty) {
    const B = BUILDINGS.cottage, [c0, c1, r0, r1] = B.solid;
    if (!this.free(tx - 1, ty, B.tw + 2, B.th + 2, 0) || this.lookZone(tx + (B.tw >> 1), ty + (B.th >> 1)) !== 'vale') return false;
    for (let y = ty + r0; y <= ty + r1; y++) for (let x = tx + c0; x <= tx + c1; x++) if (this.inb(x, y)) this.solid[this.idx(x, y)] = SOLID.WALL;
    this.reserve(tx - 1, ty, B.tw + 2, B.th + 2);
    const shade = { x: tx * TILE + B.tw * 8, y: ty * TILE + B.sortY, rx: B.tw * 8, ry: 5 };
    this.add({ spr: `house_vale_${this.r() < 0.5 ? 2 : 5}`, x: tx * TILE + B.sw / 2, y: ty * TILE + B.sh - 1, sortY: ty * TILE + B.sortY, fade: true, nest: { tx, ty, shade } });
    this.shadows.push(shade);
    return true;
  }
  placeFarm(hs) {
    const crops = ['carrot', 'cabbage', 'wheat', 'pumpkin', 'sprout'];
    for (let attempt = 0; attempt < 8; attempt++) {
      const fw = this.ri(4, 6), fh = this.ri(3, 4);
      const left = this.r() < 0.5;
      const x0 = left ? hs.tx - fw - 2 : hs.tx + hs.B.tw + 2, y0 = hs.ty + this.ri(1, 2);
      if (!this.free(x0 - 1, y0 - 1, fw + 2, fh + 2, 1)) continue;
      const kind = crops[this.ri(0, crops.length - 1)];
      for (let y = y0; y < y0 + fh; y++) for (let x = x0; x < x0 + fw; x++) {
        this.setTile(x, y, T.FARM);
        if (this.r() < 0.9) this.baked.push({ pc: PC[`crop_${kind}`], name: `crop_${kind}`, x: x * TILE + 2, y: y * TILE + 2 });
      }
      this.reserve(x0 - 1, y0 - 1, fw + 2, fh + 2);
      return;
    }
  }

  placePonds() {
    const L = this.look();
    const tries = L.ponds >= 1 ? this.ri(2, 4) : this.r() < L.ponds ? 1 : 0;
    for (let p = 0; p < tries; p++) {
      for (let attempt = 0; attempt < 30; attempt++) {
        const r = L.ponds >= 1 ? 3 + this.r() * 4 : 2.5 + this.r() * 2.5;
        const R = Math.ceil(r) + 2;
        const pcx = this.tx0 + this.ri(R + 1, CHUNK - R - 2), pcy = this.ty0 + this.ri(R + 1, CHUNK - R - 2);
        if (!this.free(pcx - R, pcy - R, R * 2 + 1, R * 2 + 1)) continue;
        const water = [];
        for (let y = pcy - R; y <= pcy + R; y++) for (let x = pcx - R; x <= pcx + R; x++) {
          const d = Math.hypot((x - pcx) * 0.85, y - pcy) / r + (fbm(x * 0.4, y * 0.4, this.seed + 9) - 0.5) * 0.7;
          if (d < 1) water.push([x, y]);
        }
        // (1.64) a lava pool in the Ember Fields, a frozen pond in the Highlands (you can walk on the ice)
        const skin = SKIN[this.lookZone(pcx, pcy)] || 0;
        for (const [x, y] of water) { this.setTile(x, y, T.WATER); this.skin[this.idx(x, y)] = skin; this.solid[this.idx(x, y)] = skin === SKIN.storm ? SOLID.NONE : SOLID.WATER; }
        // (the Lakelands' ponds stay plain water, with lilies and sand beaches)
        if (this.zone(pcx, pcy) === 'water') {
          for (let y = pcy - R; y <= pcy + R; y++) for (let x = pcx - R; x <= pcx + R; x++) {
            if (!this.inb(x, y) || this.solid[this.idx(x, y)]) continue;
            let near = false;
            for (let j = -2; j <= 2 && !near; j++) for (let i = -2; i <= 2 && !near; i++) near = this.tileAt(x + i, y + j) === T.WATER;
            if (near) { this.setTile(x, y, T.SAND); if (this.skin[this.idx(x, y)]) this.skin[this.idx(x, y)] = SKIN_SHORE; }
          }
        }
        this.reserve(pcx - R, pcy - R, R * 2 + 1, R * 2 + 1);
        for (const [x, y] of water) {
          const inner = [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => this.tileAt(x + a, y + b) === T.WATER);
          if (inner && (!skin || skin === SKIN.water || skin === SKIN.grass || skin === SKIN.fairy) && this.r() < 0.18) { const name = `lily_${this.ri(0, 2)}`; this.baked.push({ pc: PC[name], name, x: x * TILE + this.ri(1, 5), y: y * TILE + this.ri(2, 6) }); }
        }
        break;
      }
    }
  }

  treeSprite(tx, ty, z) {
    const dark = this.tileAt(tx, ty) === T.DARK, r = this.r();
    if (z === 'fire') return r < (dark ? 0.5 : 0.4) ? `tree_ember_${this.ri(0, 3)}` : r < 0.8 ? `tree_burnt_${this.ri(0, 3)}` : `tree_autumn_${this.ri(0, 1)}`;
    if (z === 'storm') return r < 0.65 ? `pine_snow_${this.ri(0, 3)}` : `tree_frost_${this.ri(0, 3)}`;
    if (z === 'fairy') return r < 0.6 ? `tree_sakura_${this.ri(0, 3)}` : `tree_wisteria_${this.ri(0, 3)}`; // (1.64) weeping cherries and wisterias
    if (z === 'hollow') return r < 0.65 ? `tree_starlit_${this.ri(0, 3)}` : `shroom_giant_${this.ri(0, 3)}`; // (1.64) starlit trees and giant glowing mushrooms
    if (z === 'grass') return r < 0.6 ? `tree_oak_${this.ri(0, 3)}` : `tree_poplar_${this.ri(0, 3)}`; // (1.64) great oaks and poplars
    if (z === 'rock') return r < 0.6 ? `pine_crag_${this.ri(0, 3)}` : `tree_birch_${this.ri(0, 3)}`; // (1.64) crag pines and golden birches
    if (z === 'water') return r < 0.5 ? `tree_willow_${this.ri(0, 3)}` : `tree_cypress_${this.ri(0, 3)}`; // (1.64) willows and swamp cypresses
    if (z === 'shore') return r < 0.65 ? `tree_palm_${this.ri(0, 3)}` : `tree_pandan_${this.ri(0, 3)}`; // (1.64) coconut palms and screw pines
    if (z === 'vale') return r < 0.62 ? `tree_aurora_${this.ri(0, 3)}` : `tree_crystal_${this.ri(0, 3)}`; // (1.65) glowing aurora trees and crystal trees
    if (dark) return r < 0.25 ? `pine_${this.ri(0, 1)}` : r < 0.35 ? `tree_big_${this.ri(0, 1)}` : `tree_dark_${this.ri(0, 3)}`;
    if (r < 0.08) return `tree_autumn_${this.ri(0, 1)}`;
    if (r < 0.14) return `tree_pink_${this.ri(0, 1)}`;
    if (r < 0.22) return `pine_${this.ri(0, 1)}`;
    return `tree_green_${this.ri(0, 3)}`;
  }
  placeTrees() {
    const occupied = new Set();
    const near = (tx, ty, d) => {
      for (let y = ty - d; y <= ty + d; y++) for (let x = tx - d; x <= tx + d; x++) if (occupied.has(x * 100003 + y)) return true;
      return false;
    };
    for (let i = 0; i < 420; i++) {
      const [tx, ty] = this.spot(0);
      const k = this.idx(tx, ty);
      if (this.reserved[k] || this.solid[k]) continue;
      const t = this.tiles[k];
      if (t === T.WATER || t === T.FARM || t === T.STONE || (t === T.SAND && this.skin[k] !== SKIN.water && this.skin[k] !== SKIN.shore)) continue; // (trees grow on the Lakelands' marsh and the shore's sand, not pond beaches)
      const z = this.lookZone(tx, ty), L = LOOK[z];
      const forest = fbm(tx * 0.07, ty * 0.07, this.seed + 5);
      const p = t === T.DARK ? 0.7 : forest > L.forest - 0.07 ? 0.18 : t === T.DIRT ? L.trees * 0.4 : L.trees;
      if (this.r() > p) continue;
      if (near(tx, ty, 1) || (t !== T.DARK && near(tx, ty, 2))) continue;
      occupied.add(tx * 100003 + ty);
      this.solid[k] = SOLID.WALL;
      const x = tx * TILE + 8 + this.ri(-2, 2), y = ty * TILE + 14;
      this.add({ spr: this.treeSprite(tx, ty, z), x, y, sortY: y, fade: true, tree: true });
      this.shadows.push({ x, y: y - 1, rx: 11, ry: 4 });
    }
  }

  // the small things painted on the ground: tufts, flowers and pebbles (only: a tile's number -> may something lie there)
  placeDecals(L, only = () => true) {
    for (let i = 0; i < 300; i++) {
      const [tx, ty] = this.spot(0);
      const k0 = this.idx(tx, ty), t0 = this.tiles[k0];
      if (!only(k0) || !(t0 === T.GRASS || (t0 === T.DARK && (!this.skin[k0] || this.skin[k0] === SKIN.grass))) || this.solid[k0]) continue; // no green tufts on ash, snow or embers
      const name = this.tiles[this.idx(tx, ty)] === T.DARK ? 'tuft_d' : 'tuft';
      this.baked.push({ pc: PC[name], name, x: tx * TILE + this.ri(0, 11), y: ty * TILE + this.ri(0, 12) });
    }
    const flowers = ['flower_r', 'flower_w', 'flower_y', 'flower_p', 'flower_b'];
    for (let c = 0; c < L.flowers; c++) {
      const [tx, ty] = this.spot(1);
      const fl = flowers[this.ri(0, flowers.length - 1)];
      for (let i = 0, n = this.ri(3, 9); i < n; i++) {
        const x = tx + this.ri(-1, 1), y = ty + this.ri(-1, 1);
        if (!this.inb(x, y) || this.solid[this.idx(x, y)] || !only(this.idx(x, y))) continue;
        const ft = this.tiles[this.idx(x, y)];
        if (ft !== T.GRASS && ft !== T.HOLLOW) continue; // ((1.64) none on the glades' petals: their dark leaves read as specks there)
        this.baked.push({ pc: PC[fl], name: fl, x: x * TILE + this.ri(0, 11), y: y * TILE + this.ri(0, 11) });
      }
    }
    for (let i = 0; i < L.rocks; i++) {
      const [tx, ty] = this.spot(0);
      const t = this.tileAt(tx, ty);
      if (t !== T.WATER && t !== T.FARM && only(this.idx(tx, ty))) this.baked.push({ pc: PC.rock_s, name: 'rock_s', x: tx * TILE + this.ri(0, 4), y: ty * TILE + this.ri(0, 7) });
    }
  }
  placeDecor() {
    const L = this.look();
    const open = (tx, ty) => { const k = this.idx(tx, ty), t = this.tiles[k]; return (t === T.GRASS || t === T.DARK || (this.skin[k] && this.skin[k] !== SKIN_SHORE && (t === T.ASH || t === T.FROST || t === T.SAND || t === T.GRAVEL || t === T.BLOSSOM || t === T.HOLLOW || t === T.CLOUD))) && !this.solid[k]; };
    this.placeDecals(L);
    // bushes (walk-through), big rocks and stumps (solid)
    const z = this.zone(this.tx0 + CHUNK / 2, this.ty0 + CHUNK / 2);
    const rockShare = z === 'rock' ? 0.75 : z === 'storm' ? 0.45 : 0.25, stumpShare = z === 'fire' ? 0.4 : 0.15;
    // (1.64) the land's own bushes, rocks (and ice) and stumps, by the look of the tile they stand on
    // (1.64) half the bushes in a redrawn land are its own berry bushes (o.berry: the picture once picked)
    for (let i = 0; i < 34; i++) {
      const [tx, ty] = this.spot(0);
      const k = this.idx(tx, ty), own = OWN[this.lookZone(tx, ty)];
      if (this.reserved[k] || this.solid[k] || this.tiles[k] === T.WATER || this.tiles[k] === T.FARM) continue;
      const r = this.r();
      if (r < 1 - rockShare - stumpShare) {
        if (!open(tx, ty)) continue;
        const x = tx * TILE + 8, y = ty * TILE + 13;
        if (!own) this.add({ spr: `bush_${this.ri(0, 1)}`, x, y, sortY: y });
        else {
          const n = this.ri(0, 3);
          if (this.r() < 0.5) this.add({ spr: `${own.berry}_${n}`, berry: `${own.berry}_picked_${n}`, x, y, sortY: y });
          else this.add({ spr: `${own.bush}_${n}`, x, y, sortY: y });
        }
        this.reserved[k] = 1;
      } else if (r < 1 - stumpShare) {
        const spr = own ? `${own.rock[this.ri(0, own.rock.length - 1)]}_${this.ri(0, 3)}` : 'rock_big';
        if (this.prop(spr, tx, ty, true)) this.shadows.push({ x: tx * TILE + 8, y: ty * TILE + 13, rx: 9, ry: 3 });
      } else this.prop(own ? `${own.stump}_${this.ri(0, 3)}` : 'stump', tx, ty, true);
    }
  }

  // ------------------------------------------------------------ (1.84) the rare land turns into an everyday one (World.fadeVale)
  // What is here stays where it is and takes the land's own look. live: it happens in front of the hero, so each thing remembers
  // its old picture (o.was) to fade from. True when something changed.
  turn(live = false) {
    const W = this.world, vale = LOOK_IDS.indexOf('vale');
    if (!this.lz.includes(vale) && !this.skin.includes(SKIN.vale)) return false;
    const to = W.valeLand, own = OWN[to], n = LOOK_IDS.indexOf(to), changed = new Set();
    for (let k = 0; k < this.tiles.length; k++) {
      if (this.lz[k] === vale) this.lz[k] = n;
      if (this.skin[k] !== SKIN.vale) continue;
      this.skin[k] = SKIN[to] || 0;
      if (this.tiles[k] === T.CLOUD) { this.tiles[k] = ZONE_GROUND[to]; changed.add(k); }
      else if (this.tiles[k] === T.WATER) { changed.add(k); if (to === 'storm' && this.solid[k] === SOLID.WATER) this.solid[k] = SOLID.NONE; } // (a frozen pond: you can walk on it)
    }
    this.rng = mulberry32(ihash(W.seed + 84, this.cx, this.cy));
    // trees, bushes, rocks, stumps and mines
    const LOOKS = { tree_aurora: TREES[to][0], tree_crystal: TREES[to][1], [OWN.vale.bush]: own.bush, [OWN.vale.berry]: own.berry, [`${OWN.vale.berry}_picked`]: `${own.berry}_picked`,
      [OWN.vale.rock[0]]: own.rock[0], [OWN.vale.rock[1]]: own.rock[1] || own.rock[0], [OWN.vale.stump]: own.stump };
    const look = (spr) => { const m = /^(.+)_(\d)$/.exec(spr); return m && LOOKS[m[1]] ? `${LOOKS[m[1]]}_${m[2]}` : spr.startsWith('node_') ? spr.replace(/_vale$/, `_${to}`) : spr; };
    const nests = [];
    for (const o of this.objects) {
      if (o.nest) { nests.push(o); continue; }
      const spr = look(o.spr); if (spr === o.spr) continue;
      if (live) o.was = o.spr;
      o.spr = spr; if (o.berry) o.berry = look(o.berry);
    }
    // the gate and the temple become houses, its shrine a shrine; one the hero had been in keeps its rooms
    for (const h of this.houses) {
      if (!h.spr.includes('_vale')) continue;
      const o = this.objects.find((x) => x.house === h), shrine = h.spr === 'shrine_vale', was = h.spr;
      h.spr = shrine ? `shrine_${HOUSE_OF[to]}` : was.replace('house_vale', `house_${HOUSE_OF[to]}`); h.name = null;
      if (!shrine && !W.valeOld.has(h.id)) h.kind = 'cottage';
      if (o) { if (live) o.was = was; o.spr = h.spr; }
      const dx = Math.floor(h.doorX / TILE), dy = Math.floor(h.doorY / TILE);
      for (let y = dy; y <= dy + 1; y++) for (let x = dx - 1; x <= dx; x++) if (this.inb(x, y) && !this.solid[this.idx(x, y)] && this.tileAt(x, y) !== T.WATER) this.setTile(x, y, T.DIRT);
    }
    // the giant nest: three trees where it stood
    for (const o of nests) {
      const { tx, ty, shade } = o.nest, [c0, c1, r0, r1] = BUILDINGS.cottage.solid;
      for (let y = ty + r0; y <= ty + r1; y++) for (let x = tx + c0; x <= tx + c1; x++) if (this.inb(x, y)) this.solid[this.idx(x, y)] = SOLID.NONE;
      this.objects = this.objects.filter((x) => x !== o); this.shadows = this.shadows.filter((s) => s !== shade);
      if (live) this.add({ spr: '', was: o.spr, x: o.x, y: o.y, sortY: o.sortY }); // (only to fade away)
      for (const [i, j] of [[0, 2], [2, 4], [4, 2]]) {
        const X = tx + i, Y = ty + j, x = X * TILE + 8, y = Y * TILE + 14;
        if (!this.inb(X, Y)) continue;
        this.solid[this.idx(X, Y)] = SOLID.WALL;
        this.add({ spr: `${TREES[to][this.r() < 0.6 ? 0 : 1]}_${this.ri(0, 3)}`, x, y, sortY: y, fade: true, tree: true, isNew: live });
        this.shadows.push({ x, y: y - 1, rx: 11, ry: 4 });
      }
    }
    // the land's small things on its new ground, and lilies on its ponds
    this.placeDecals(LOOK[to], (k) => changed.has(k));
    if (to === 'water' || to === 'grass' || to === 'fairy') for (const k of changed) {
      if (this.tiles[k] !== T.WATER || this.r() >= 0.12) continue;
      const x = this.tx0 + (k % CHUNK), y = this.ty0 + Math.floor(k / CHUNK), name = `lily_${this.ri(0, 2)}`;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => this.tileAt(x + a, y + b) === T.WATER)) this.baked.push({ pc: PC[name], name, x: x * TILE + this.ri(1, 5), y: y * TILE + this.ri(2, 6) });
    }
    return true;
  }

  // Gathering spots (wood, stone, clay, iron): stand next to one to collect it.
  placeNodes() {
    const SPRITE = { wood: 'node_wood', stone: 'node_stone', clay: 'node_clay', iron: 'node_iron' }; // (1.42) stone has its own mine, not the plain rock
    const { tx: vx, ty: vy } = this.world.center;
    for (const [kind, n] of Object.entries(this.look().nodes)) {
      for (let placed = 0, tries = 0; placed < n && tries < 40; tries++) {
        const [tx, ty] = this.spot(2);
        if (!this.free(tx, ty, 1, 1, 1) || this.tileAt(tx, ty) === T.WATER) continue;
        if (Math.hypot(tx - vx, ty - vy) < 8) continue;
        const lz = this.lookZone(tx, ty); // (1.64) a redrawn land has its own mines
        const o = this.prop(SKIN[lz] ? `${SPRITE[kind]}_${lz}` : SPRITE[kind], tx, ty, false, { node: { kind, t: 0 } });
        if (o) { this.nodes.push(o); placed++; }
      }
    }
  }
}

// kept for anything that hashes tiles the old way
export { hash2 };

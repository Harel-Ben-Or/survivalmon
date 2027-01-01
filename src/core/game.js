// Game: owns state, the main loop, town/world/house modes and rendering.
import { Sky } from '../systems/sky.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { applyBig, isComputer } from './bigscreen.js';
import { Behind } from './behind.js';
import { Mouse } from './mouse.js';
import { Pad } from './pad.js';
import { SpatialHash } from './spatial.js';
import { rand, TAU, clamp, dist2, choice, formatTime } from './util.js';
import { buildAssets, SPR, ICON } from '../gfx/assets.js';
import { loadArt, loadWorldArt, loadTownWall, loadTownWinter, loadProjArt, loadIconArt, loadGearIcons, loadVfxArt, loadNpcArt, NPC_ART, drawNpcArt, WS, snap, ICON_ART, setHeroLook, addStatues, loadOutfit, setHeroOutfit, restArt, warmVfx } from '../gfx/art.js';
import { fetchLater, fetchSoon, startLater } from './net.js';
import { storyArt } from '../ui/story.js';
import { shotSkin } from '../gfx/shots.js';
import { makeFx } from '../systems/setfx.js';
import { NPC_IDS } from '../content/npcs.js';
import { EGG_ICONS } from '../gfx/eggs.js';
import { TileGround } from '../world/tileground.js';
import { World, TILE, ZONES, RARE_LAND } from '../world/world.js';
import { buildInterior, buildBasement } from '../world/interior.js';
import { Player } from '../entities/player.js';
import { HERO_ZONE } from '../content/economy.js';
import { treeFor, treeHeroMods, fireUlt } from '../systems/treefx.js';
import { mwStart, mwTick, mwCards } from '../systems/monweapons.js';
import { rankNeed, Ranger } from '../systems/ranger.js';
import { packShot, trophyShot } from '../content/trees/bow.js';
import { Enemy } from '../entities/enemy.js';
import { Pet } from '../entities/pet.js';
import { Particles } from '../systems/particles.js';
import { Combat } from '../systems/combat.js';
import { Pickups } from '../systems/pickups.js';
import { Director, RUN_LENGTH, PACE, wildMon, wildNews } from '../systems/director.js';
import { rollContainer, levelUpOptions, applyLevelCard, rollStone } from '../systems/loot.js';
import { autoCovers, autoChoose, autoTake } from '../systems/autopick.js';
import { Box } from '../systems/collection.js';
import { Meta } from '../systems/meta.js';
import { Chests, chestName, landName } from '../systems/chests.js';
import { Artifacts, artOn, artK } from '../systems/artifacts.js';
import { SILVER, CHESTS } from '../content/chests.js';
import { loadChestArt } from '../gfx/chestart.js';
import { TownMode, drawPortalGlow } from '../world/town.js';
import { SceneMode } from '../world/scene.js';
import { StoryRoad } from '../world/story_road.js';
import { FirstFight } from '../world/first_fight.js';
import { Freeing } from '../world/freeing.js';
import { FirstStart } from '../systems/firststart.js';
import { TDMode } from '../td/td.js';
import { reunionScene, FRIEND_AT_TIER } from '../content/story_scenes.js';
import { HEROES } from '../content/heroes.js';
import { checkAchievements, MEDALS } from '../systems/achievements.js';
import { hasCards } from '../content/cards.js';
import { Goals } from '../systems/goals.js';
import { Analytics } from '../systems/analytics.js';
import { Ranking } from '../systems/ranking.js';
import { Cloud } from '../systems/cloud.js';
import { RunSave } from '../systems/runsave.js';
import { WEAPONS } from '../content/weapons.js';
import { SPECIES, STARTERS, BASE_IDS, STONES, BERRY_XP, ATK_TYPES, ATK_TYPE_IDS, TYPES } from '../content/species.js';
import { BASE_ODDS, TIERS, PASSIVES } from '../content/skills.js';
import { rollSkills, FOUND_HATCH } from '../systems/collection.js';
import { Shrine } from '../systems/shrine.js';
import { Spirit } from '../systems/spirit.js';
import { tierMult, gateName, gateColor, gateSide, gateBlurb } from '../content/gates.js';
import { Infini, depthMult, INF_TIER } from '../systems/infini.js';
import { SETS, SLOTS, SLOT_NAME, HERO_SETS, GEAR_SETS, GEAR_ORDER, setTier, pieceName, SALVAGE } from '../content/gear.js';
import { MATERIALS, BUILDINGS } from '../content/buildings.js';
import { ITEM, BOOST_TIME, SHOP_CAP, itemName, parseKey } from '../content/shop.js';
import { UI } from '../ui/ui.js';
// (1.65) the colour the whole scene is multiplied by at full night (it was 58, 66, 132: the end of every run was too dark)
export const NIGHT = { tint: [104, 112, 176] };
// A round light that fades out, drawn once and used for every light of the night (1.84: each was painted anew for every picture)
const SPOTS = {};
function glowSpot(warm) {
  const key = warm ? 'w' : 'n';
  if (SPOTS[key]) return SPOTS[key];
  const c = document.createElement('canvas'), g = c.getContext('2d'), col = warm ? '255,236,190' : '255,255,255';
  c.width = c.height = 64;
  const f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  f.addColorStop(0, `rgba(${col},1)`); f.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = f; g.fillRect(0, 0, 64, 64);
  return (SPOTS[key] = c);
}
const NO_BLESS = Object.freeze({ dmg: 0, haste: 0, def: 0, end: 0 });
import { Profiles } from '../systems/profiles.js';
import { Tester } from '../systems/tester.js';
import { Offline } from '../systems/offline.js';
import { PlayStore } from '../systems/playstore.js';
import { upgradeFrames, markNewPictures, cardMods } from '../systems/cardpacks.js';
export const REROLLS = { hero: 3, team: 3 }; // (Dec 12) free level-up card rerolls a run (ui.js reroll)
import { townSources } from '../systems/stats.js';
import { T } from './lang.js';

const MAX_STEP = 1 / 60;
const LIGHT_Q = 4; // (1.84) the night's light is drawn this many times smaller and stretched: it is soft anyway, and 16 times less to paint
// Icons that only exist as PixelLab art (no code-drawn version)
// the upgrade icons (Training Hall, level-up cards, Spirit Shrine)
const UP_ICONS = ['hp', 'damage', 'speed', 'haste', 'magnet', 'armor', 'crit', 'critdmg', 'regen', 'area', 'multi', 'luck', 'exp', 'runtime', 'coins', 'wild'].map((k) => `up_${k}`)
  .concat(['power', 'haste', 'guard', 'vigor', 'focus', 'heal'].map((k) => `team_${k}`));
const EXTRA_ICONS = [...UP_ICONS, ...Object.values(ATK_TYPES).map((t) => t.icon), 'mat_wood', 'mat_stone', 'mat_clay', 'mat_iron', 'gear_helmet', 'gear_armor', 'gear_gloves', 'gear_boots', ...EGG_ICONS,
  'shard', 'shard_pile', 'starseed', 'bag', 'it_swift', 'it_power', 'it_iron', 'it_heal', 'it_horn', 'it_warm', 'it_frost', 'it_pick', 'egg_star', 'egg_mystery',
  'tool_axe', 'tool_pick', 'tool_spade', 'hammer', 'anvil', 'stopwatch'];
const GATHER_TIME = 1.6;  // seconds standing at a gathering spot
const GATHER = { wood: 3, stone: 3, clay: 2, iron: 1 };
const SETTINGS_KEY = 'survivelmon.settings';
const BEST_KEY = Profiles.key('best');
const PENDING_KEY = Profiles.key('pending'); // a run in progress when the app was closed

function load(key, fallback) {
  try { const v = JSON.parse(localStorage.getItem(key)); return v ? { ...fallback, ...v } : fallback; } catch { return fallback; }
}
function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage unavailable */ } }

export class Game {
  constructor() {
    this.canvas = document.getElementById('game');
    this.ctx = this.canvas.getContext('2d');
    this.lightCv = document.createElement('canvas');
    this.lightCtx = this.lightCv.getContext('2d');
    this.view = { w: 480, h: 270, scale: 3 };
    this.cam = { x: 0, y: 0 };
    this.shakeAmt = 0; this.shakeT = 0;
    this.mode = 'boot'; this.modal = null;
    this.settings = load(SETTINGS_KEY, { autoCast: false, shake: true, music: true, controls: 'auto' });
    Sky.settings = this.settings; // (1.75) the town's sky
    Audio.setSfx(this.settings.sfx); // (1.53) Settings → Sounds
    this.applyTextSize();
    this.sawTouch = false;
    this.touchMode = false;
    this.best = load(BEST_KEY, { time: 0, kills: 0, level: 0, wins: 0 });
    this.time = 0; this.realTime = 0;
    this.particles = new Particles();
    this.enemyHash = new SpatialHash(32);
    this.activeCombos = new Set();
    this.resetRunState();
    this.ui = new UI(this);
    this.uiK = 1; // (1.67) how many times bigger the menus are drawn: only a computer's big screen raises it (core/bigscreen.js)
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('blur', () => this.autoPause());
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.autoPause(); this.saveOnHide(); } else { this.behind?.stop(); this.clearPending(); } });
    window.addEventListener('pagehide', () => this.saveOnHide());
    window.addEventListener('touchstart', () => {
      if (this.sawTouch) return;
      this.sawTouch = true;
      if (this.settings.controls === 'auto') this.applyControls();
    }, { passive: true });
    window.addEventListener('contextmenu', (e) => e.preventDefault());
    this.applyControls();
  }

  // (1.60) Settings → Text size: menus, dialogs and Moss's tips are zoomed (styles.css: #select, #modal, #guide),
  // never so far that a page has less than 560x250 to fit in (a small phone gets less than it asked for)
  applyTextSize() {
    const want = { large: 1.15, larger: 1.3 }[this.settings.textSize] || 1;
    const k = this.uiK || 1, z = Math.max(1, Math.min(want, innerWidth / k / 560, innerHeight / k / 250));
    this.textK = Math.round(z * 100) / 100;
    document.documentElement.style.setProperty('--uizoom', String(Math.round(z * 100) / 100));
  }

  // Decide between keyboard and on-screen touch controls.
  applyControls() {
    const s = this.settings.controls;
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    this.touchMode = s === 'touch' || (s === 'auto' && (coarse || this.sawTouch));
    document.body.classList.toggle('touch', this.touchMode);
    this.resize();
    if (this.ui?.touch) this.ui.touch.setVisible(this.touchMode && this.ui.walking());
    if (this.ui?.screen === 'title' && this.mode === 'title') this.ui.showTitle();
  }

  // the window or the tab was left: a run or a Tower Defense game pauses, unless Settings -> Play in the background is on
  get running() { return !this.modal && (this.mode === 'world' || this.mode === 'house' || (this.mode === 'td' && this.td?.state !== 'over')); }
  autoPause() {
    if (!this.running) return;
    if (this.settings.keepOn && isComputer() && (!document.hidden || this.playBehind())) return;
    if (this.mode === 'td') this.ui.openTDPause(); else this.ui.openPause();
    if (isComputer() && !Meta.data.leftRun) Meta.data.leftRun = 1; // (Moss tells about the setting in town: tip 'keepon')
  }
  // (1.87) a hidden tab: the game goes on without drawing (core/behind.js). A held stick would stay held, so the controller rests.
  playBehind() {
    if (this.scene || this.ui.guide || !this.behind?.start()) return false;
    this.pad?.sleep(); Input.clear();
    return true;
  }

  resetRunState() {
    this.enemies = []; this.projectiles = []; this.zones = []; this.effects = []; this.timers = [];
    this.prism = null; this.seaWaves = []; // (the Legendaries' powers)
    this.fx = null; // the gear sets' effects belong to one run (startRun builds them)
    this.shakeT = 0; this.shakeAmt = 0;
    this.pickups = []; this.pickupCount = { xp: 0 };
    this.particles.clear();
    this.boss = null;
    // (1.27) bosses, elites, chests and loot are for the run report (ui/run_report.js): loot.gear holds each piece
    // picked up and what became of it, loot.stones the stones' ids, loot.eggs the basic mons that hatched from eggs
    this.runStats = { damage: 0, taken: 0, coins: 0, casts: 0, houses: 0, chars: {}, bosses: 0, elites: 0, chests: 0, loot: { gear: [], stones: [], eggs: [] } };
    this.moonWon = false; this.moonEnd = 0; // (1.72) the Second Moon
    this.runOver = false; // true from the Night Lord's fall to the end screen: no more cards to pick
  }

  // (1.78) The start waits only for what the title and the town show. The rest is fetched now, what is wanted soonest first:
  // the attack effects and dashes are already in the line, then come the sounds, chests, monsters and everyone's animations.
  loadRest() {
    const fresh = Box.isEmpty;
    Audio.loadSfx();
    fetchLater(loadChestArt);
    restArt(fresh ? ['blob', ...STARTERS] : Box.team().map((m) => m.species));
    if (fresh) fetchSoon(storyArt); // a new game: the opening story is next
    startLater();
  }
  async boot() {
    buildAssets();
    Meta.load();
    loadVfxArt();
    // (1.78) what the title and the town need, all at once; everything else comes once the game is up (loadRest)
    // (1.79) at Christmas the town is white from the first look; a new player sees it a minute later, so there it comes with the rest
    const lv = Math.max(1, Math.min(5, Meta.buildingLevel('gate'))), world = loadWorldArt(SPR), wall = loadTownWall(SPR, lv), snow = () => loadTownWinter(SPR, lv, true).then((r) => { this.winterArt = r; }); // (1.75) the town wall of the Gatehouse's level
    const early = Sky.christmas() && Meta.data.runs > 0;
    if (Sky.christmas() && !early) fetchLater(snow);
    await Promise.all([loadArt(), world, wall, early && Promise.all([world, wall]).then(snow), loadProjArt(SPR), loadNpcArt(NPC_IDS), loadIconArt([...Object.keys(ICON), ...EXTRA_ICONS]), loadGearIcons(GEAR_ORDER, SLOTS),
      TileGround.load().then((ground) => { this.tileGround = ground; })]);
    addStatues(SPR, ['emberpup', 'leafkit', 'puddlit', 'voltowl']); // the Hall of Fame's golden statues
    addStatues(SPR, ['emberpup', 'leafkit', 'puddlit', 'voltowl'], 'tstat', 2); // (1.75) and the ones outside it, on smaller stands
    setHeroLook(Meta.gender); // your look: the boy or the girl ranger trainee
    this.dressHeroes();
    Shrine.load();
    Spirit.settle(); // (1.57) feats need more for each tier now: a page with more spent than it earns gives its points back
    Box.load();
    if (Tester.fillIfAsked()) { setHeroLook(Meta.gender); this.dressHeroes(); } // a just-made test player (test link only)
    upgradeFrames(); // (1.30) card frames need more copies now; a save keeps the frames it had
    markNewPictures(); // (1.74) 16 old cards have a new picture: the ones this save has are marked in the binder
    this.bankClosedRun();
    navigator.storage?.persist?.().catch(() => {}); // ask the browser not to clear this save
    this.ui.init();
    if (isComputer()) { this.mouse = new Mouse(this); this.pad = new Pad(this); } // (1.67) a phone or a tablet has neither
    this.newWorld();
    this.freshWorld = true;
    this.toTitle();
    this.ui.askProfileOnStart();
    window.dispatchEvent(new Event('survivalmon-ready')); // hides the loading screen
    this.loadRest();
    // One update per displayed frame (split into pieces of at most 1/60 s), so motion advances
    // every frame on 60, 90 and 120 Hz screens instead of a fixed step that sometimes ran 0 or 2 times.
    let last = performance.now();
    const step = (ts, most = 0.1) => {
      const dt = Math.min(most, (ts - last) / 1000);
      last = Math.max(last, ts);
      if (dt <= 0) return;
      // (1.84) when pictures come late, one step covers up to 1/30 s. With 1/60 s steps a late picture meant more steps,
      // which made the next one later still: a big fight on a phone worked out every monster 5 times for each picture.
      const n = Math.max(1, Math.ceil(dt / (dt > 0.024 ? MAX_STEP * 2 : MAX_STEP) - 0.25));
      for (let i = 0; i < n; i++) { this.update(dt / n); Input.endFrame(); }
    };
    const frame = (ts) => {
      requestAnimationFrame(frame);
      try { step(ts); this.render(); } catch (err) { console.error(err); }
    };
    requestAnimationFrame(frame);
    // (1.87) and in a hidden tab, when the player wants the run to go on: steps only, and only while a run is going (a browser
    // may be late with one there: up to a second is made up for, in the same small steps)
    this.behind = new Behind(() => { try { if (this.running) step(performance.now(), 1); else last = performance.now(); } catch (err) { console.error(err); } });
  }

  resize() {
    this.uiK = applyBig();
    this.applyTextSize();
    const W = window.innerWidth, H = window.innerHeight;
    const dpr = window.devicePixelRatio || 1;
    // Phones get chunkier pixels so the hero and monsters stay readable on a small screen. (230, not
    // 205: a 1080 px phone rounds to 2 device pixels per canvas pixel and sees ~270 world px of height
    // instead of ~180; the player found the wider view much better. 720 px phones are unchanged.)
    const target = this.touchMode ? 230 : 280;
    // k = device pixels per canvas pixel, kept whole so pixel art stays crisp.
    // The canvas holds WS canvas pixels per logical world pixel (art is drawn at 2x).
    let k = Math.max(1, Math.round((Math.min(W, H) * dpr) / (target * WS)));
    // (1.85) a phone held upright: the width is what's short, so at least 236 world px of it are shown (half steps are fine here:
    // a phone's dots are too small to see one pixel of the art come out wider than the next)
    const upright = H > W && W <= 760;
    if (upright) for (k = 4; k > 1 && (W * dpr) / k / WS < 236;) k -= 0.5;
    // (1.89) Settings -> Camera -> Far: about a third more of the land each way (half steps are fine here too). At 1 the view
    // is as wide as it goes: Far would do nothing, so Settings doesn't offer it there
    this.farHelps = k > 1;
    if (this.settings.camera === 'far') k = Math.max(1, Math.min(k - 0.5, Math.round((k / 1.35) * 2) / 2));
    document.body.classList.toggle('upright', upright);
    const iw = Math.ceil((W * dpr) / k), ih = Math.ceil((H * dpr) / k);
    this.canvas.width = iw; this.canvas.height = ih;
    this.lightCv.width = Math.ceil(iw / LIGHT_Q); this.lightCv.height = Math.ceil(ih / LIGHT_Q);
    this.canvas.style.width = `${(iw * k) / dpr}px`;
    this.canvas.style.height = `${(ih * k) / dpr}px`;
    this.view.w = iw / WS; this.view.h = ih / WS;
    this.view.scale = (k * WS) / dpr; // CSS px per logical px
    this.ctx.imageSmoothingEnabled = false;
  }

  // Each run gets a new endless world (generated around you as you walk).
  newWorld() {
    this.world = new World();
    this.tileGround?.attach(this.world);
    this.zoneNow = null; this.zoneT = 0; this.landFade = null;
  }

  saveSettings() { save(SETTINGS_KEY, this.settings); }

  // ------------------------------------------------------------ flow
  // the opening is told and the egg is still in your arms: the escape comes next, however often the game was closed
  get escapeWaits() { return !!Meta.data.sawOpening && !Meta.data.metWren && !Box.mons.length && Box.eggs.some((e) => e.kind === 'starter'); }
  toTitle() {
    this.mode = 'title'; this.modal = null;
    this.ui.showTitle();
  }
  // (1.37) opts.resume: a run left before its end (systems/runsave.js), put back as it was. Starting any other run
  // while one is waiting asks first (UI.showRunWaiting): continue it, or start over (UI.runWaitAct: the waiting run
  // is put back quietly, opts.silent, and ended at once as End run would, so everything it earned comes home).
  startRun(heroId = Meta.hero, opts = {}) {
    const resume = opts.resume || null;
    if (!resume && !opts.fresh && RunSave.has()) { this.ui.showRunWaiting(heroId); return; }
    if (resume) heroId = resume.hero;
    if (this.scene) this.endScene(true); // a story scene can never carry over into a new run
    // the story's first run, out of the ruins: the road to Hearthvale, no clock; the egg Hollis gave
    // you hatches on the way
    // (until you reach Hearthvale: a road closed half way, or lost, is walked again)
    const story = !resume && this.escapeWaits;
    const fight = story && FirstStart.kind === 'fight'; // (1.77) half a minute in the ruins instead of the road
    if (story) { this.world = new World(undefined, { story: fight ? 'fight' : true }); this.tileGround?.attach(this.world); this.zoneNow = null; this.zoneT = 0; }
    else if (resume) { this.world = new World(resume.seed); this.tileGround?.attach(this.world); this.zoneNow = null; this.zoneT = 0; }
    else if (!this.freshWorld) this.newWorld();
    this.freshWorld = false;
    this.runSaveT = 0; this.runCloudN = 0;
    this.resetRunState();
    this.time = 0;
    // the gate this run goes through (picked at the gate): how thick the Blight is, and how it pays
    this.tier = Meta.pickedTier();
    this.tierMult = tierMult(this.tier);
    // Infiniwild (systems/infini.js): West Gate Lv 4's monsters and pay, and the Depth's own on top. (1.36) A Depth is a
    // full 8:00 run like a gate's: beat its Night Lord and the Depth is won
    this.infini = null;
    if (resume) {
      this.tier = resume.tier || 0;
      if (resume.infini) { this.tier = INF_TIER; this.infini = { ...resume.infini }; this.tierMult = depthMult(resume.infini.depth); } else this.tierMult = tierMult(this.tier);
    } else if (!story && Infini.on) {
      const start = Infini.start(heroId);
      this.tier = INF_TIER;
      this.tierMult = depthMult(start);
      this.infini = { start, depth: start, beaten: 0 };
    }
    this.art = resume ? { ...(resume.art || {}) } : story ? {} : Artifacts.forRun(); // (1.72) the artifacts equipped as it starts: { id: level }
    this.blessing = { dmg: 0, haste: 0, def: 0, end: 0 };
    this.runId = (this.runId || 0) + 1;
    this.activeCombos = new Set();
    // the hero's sets and gear: team bonuses, hero stats, attack types, coins, materials, shard luck
    this.heroBonus = Meta.heroTeamBonus(heroId);
    // the weapon worn: how its shots look (its set's colours), and a Legendary set's charged attack
    this.shot = shotSkin(Meta.worn(heroId, 'main'));
    this.power = this.heroBonus.power ? { n: 0, name: this.heroBonus.power, every: this.heroBonus.powerEvery || 0, mult: this.heroBonus.powerMult || 0 } : null;
    this.charging = false;
    this.dressHeroes();
    this.runLength = story ? Infinity : this.infini ? RUN_LENGTH : Meta.runLength(); // (1.36: an Infiniwild Depth is a full run)
    // (1.30 fix) the hero's sets and boost add theirs: Treasure Hunter's +15% coins, Harvest's +30% materials,
    // Pip's and the King's sets' wild survivalmons were shown but never counted before
    this.coinMult = Meta.coinMult() + (this.heroBonus.coins || 0);
    this.wildMult = Meta.wildMult() + (this.heroBonus.wild || 0);
    this.matMult = 1 + (this.heroBonus.mats || 0);
    this.boosts = {}; // items used from the bag: { stat: { v, end } }
    this.itemUses = {}; // (1.25) how many of each kind were used this run: SHOP_CAP at most
    this.director = new Director(this);
    const P = this.player = new Player(this, heroId);
    P.x = this.world.spawn.x; P.y = this.world.spawn.y;
    // Training Hall upgrades
    const mods = { ...Meta.heroMods(), petXp: this.heroBonus.petXp };
    // (Dec 12) the cards' small bonus (systems/cardpacks.js CARD_BONUS): its own part, so +0.1% is +0.1%
    const cardHero = cardMods().hero;
    for (const [k, v] of Object.entries(cardHero)) mods[k] = (mods[k] || 0) + v;
    for (const [k, v] of Object.entries(Meta.gearMods(heroId))) mods[k] = (mods[k] || 0) + v;
    for (const [k, v] of Object.entries(this.heroBonus.hero)) mods[k] = (mods[k] || 0) + v;
    // (1.34) the skill tree (the archer): its hero stats, and the parts that multiply each other (Player.statsWith)
    const tree = treeFor(heroId), treeMods = treeHeroMods(tree);
    for (const [k, v] of Object.entries(treeMods)) mods[k] = (mods[k] || 0) + v;
    const gearPart = { ...Meta.gearMods(heroId) };
    for (const [k, v] of Object.entries(this.heroBonus.hero)) gearPart[k] = (gearPart[k] || 0) + v;
    P.parts = { train: Meta.heroMods(), gear: gearPart, tree: treeMods, cards: cardHero };
    P.bonus = mods;
    P.baseBonus = { ...mods }; // (1.30) the Stats screen: what the run's own cards added is P.bonus minus this
    this.statSrc = townSources(heroId); // (1.30) where the hero's and team's stats came from as the run started
    P.mats = { wood: 0, stone: 0, clay: 0, iron: 0 };
    P.shards = 0;
    P.recompute();
    P.hp = P.stats.maxHp;
    P.setMain(P.hero.weapon); // the hero's own weapon: 12 levels with three evolves
    // (1.34) ...or, for a hero with a skill tree, what the tree made of it (no weapon cards in runs)
    if (tree && P.main) P.main.tree = tree;
    // (Dec 12) rerolls: 3 for hero cards and 3 for team cards a run, free, then none (the tree's Lucky Draw adds hero ones)
    this.rr = { hero: REROLLS.hero, team: REROLLS.team };
    this.ult = null; this.rainAt = null; this.killRush = null; this.called = null; this.rallyT = 0; this.tailwindT = 0; this.afterglowT = 0; this.berryHealK = 1;
    this.packShot = (pet, t, st, k) => packShot(this, pet, t, st, k);
    this.trophyShot = (e) => trophyShot(this, e);
    // what the gear sets worn do in this run (marks, blocks, falling stars...), and to the weapon's stats
    mwStart(this); // (1.34) the team's mon weapons (systems/monweapons.js)
    warmVfx(['glob_venewt', 'zone_venewt']); // (1.84) the Nightshade Witch's, ready before she comes
    this.fx = makeFx(this, heroId);
    if (P.main && this.fx?.wstat) P.main.gs = this.fx.wstat;
    this.team = this.teamBonus();
    this.teamStart = { ...this.team }; // (1.30) the Stats screen: what the run added to the team bonuses
    // the berry bar: berries you pick up fill it; when it's full the team gets an upgrade
    P.berries = 0; P.teamNext = 5; P.teamLevel = 0; P.teamPicks = 0; P.houseBonus = 0; P.evolvePicks = 0;
    this.monPool = 0; this.poolShare = null; this.beacon = null; this.evolveTier = 0; this.swept = null;
    // type cards picked this run (n), and their damage, which starts at what the hero's sets give
    this.typeUp = Object.fromEntries(ATK_TYPE_IDS.map((t) => [t, { dmg: this.heroBonus.types[t] || 0, n: 0, jumps: 0, eff: 0 }]));
    this.passUp = { v: 0, n: 0 }; // (1.34) Passive skills cards
    this.tierOdds = Shrine.odds();
    this.canCatch = Box.data.firstHatch;
    this.storyRun = story;
    Chests.startRun(this); // (1.72) the run's treasure chests: one Wood chest to start with
    this.storyHatched = false;
    if (!opts.silent) Analytics.track(resume ? 'run_resume' : 'run_start', { gate: this.tier || 0, hero: heroId, team: Box.team().length, run_no: (Meta.data.runs || 0) + 1, story, ...(this.infini ? { depth: this.infini.start } : {}), ...(resume ? { seconds: Math.round(resume.time), away_min: Math.round((Date.now() - (resume.at || Date.now())) / 60000) } : {}) });
    if (fight) this.startFirstFight(); else if (story) this.startStoryRoad();
    for (const mon of Box.team()) if (mon.hp > 0) this.addPet(mon, true);
    this.applyTeamPassives();
    if (!Meta.data.tester && !resume) Ranking.noteTeam(this); // (1.23) the Hall of Fame's Team Power: hero + team as the run starts
    // (1.32) every Infiniwild run starts fresh: hero Lv 1, weapon Lv 1, no cards, whatever Depth it starts at
    if (this.infini && !resume) Meta.data.inf.runs = (Meta.data.inf.runs || 0) + 1;
    // until you've freed your first one, a wild survivalmon is sure to turn up 10 s into the run (1.65: after that, by chance)
    const first = !Meta.isUnlocked('survilection');
    this.director.catchT = first ? 10 : 0; this.director.wildDue = first;
    this.runStart = { petLv: new Map(P.pets.map((p) => [p.mon.id, p.mon.level])) };
    if (resume) RunSave.apply(this, resume); // (1.37) the run that was left: its hero, team, clock, map and loot
    this.world.flowFrom = -1;
    this.world.updateFlow(P.x, P.y);
    this.snapCamera();
    this.mode = 'world'; this.modal = null;
    this.ui.showHUD();
    if (!resume) { this.darkStep = this.infini ? 2 : 0; this.dark = this.darkness(); this.finalStand = false; Chests.bury(this); } // (the Scar is always night)
    if (resume && opts.silent) return; // (being ended at once: no banner, tips or bosses)
    if (resume) {
      RunSave.bosses(this, resume);
      P.iframes = 2; // a moment to look around
      this.banner('Your run goes on!', '#9af08a', false, `${resume.sum?.where || ''} · ${formatTime(this.time)}`);
      this.ui.tip('run_back');
      RunSave.write(this);
      return;
    }
    // a full run is won by defeating the Night Lord; a shorter one by lasting until its time is up
    const goal = this.runLength >= RUN_LENGTH ? 'defeat the Night Lord' : `survive ${formatTime(this.runLength)}`;
    const banner = () => {
      if (this.mode !== 'world') return;
      if (fight) this.banner('Hold them off!', '#ffffff', false, 'Your egg is warm. It is about to hatch!');
      else if (story) this.banner('Run to Hearthvale!', '#ffffff', false, 'Follow the arrow. Hollis said Granny Wren would help.');
      else if (this.infini) this.banner(`Infiniwild: Depth ${this.infini.depth}: ${goal}!`, '#ff4f6d', true, this.infini.depth > Infini.best ? `Win it and Depth ${this.infini.depth + 1} opens. It is always night here.` : 'It is always night here.');
      else if (this.tier) this.banner(`${gateName(this.tier)}: ${goal}!`, gateColor(this.tier), true, gateBlurb(this.tier));
      else this.banner(`${goal[0].toUpperCase()}${goal.slice(1)}! Every monster you defeat pays coins.`, '#ffffff', false, 'The Blight is weak in daylight. It grows stronger after sunset.');
    };
    if (!Meta.data.runs) this.ui.tip(fight ? 'fight_start' : 'run_start', banner); else if (this.infini) { if (!this.ui.tip('infini_run2', banner)) banner(); } else banner(); // a new player's first run: Moss first
    if (Meta.bagSize()) this.ui.tip('bag');
    if (this.heroZoneK() >= 2) this.ui.tip('danger'); // (1.32) once the danger bonus starts to count
  }
  gameOver() {
    if (this.mode === 'end') return;
    if (this.storyRun && this.road?.fight) { this.endFirstFight(true); return; } // (1.77) nobody is lost in the first fight
    if (this.moonWon) { this.moonSets(600); return; } // (1.72) the Second Moon: the run was already won
    this.endRun('died');
  }
  victory() {
    if (this.mode === 'end') return;
    this.clearEnemies();
    this.endRun('won');
  }
  // The timer ran out before the final night: back to town with everything collected.
  timeUp() {
    if (this.mode === 'end') return;
    this.clearEnemies();
    this.endRun('timeup');
  }
  clearEnemies() {
    for (const e of this.enemies) if (!e.dead) { this.particles.burst(e.x, e.y - 6, { n: 6, colors: e.colors, speed: 60 }); e.dead = true; }
    this.enemies = [];
  }
  // kind: 'timeup' | 'won' | 'died' | 'quit' (ended from the pause menu) | 'arrived' (the story's road:
  // you reached Hearthvale's gate and walk straight into town). Coins are banked either way.
  endRun(kind) {
    if (this.moonWon && kind !== 'arrived') kind = 'won'; // (1.72) left during the Second Moon: the Night Lord had fallen
    const P = this.player, won = kind === 'won';
    if (this.mode === 'house') { P.x = P.worldX; P.y = P.worldY; this.ui.setPaused(false); this.snapCamera(); }
    if (this.scene) this.endScene(true);
    this.mode = 'end'; this.modal = null; this.endWon = won;
    this.freeing = null; document.body.classList.remove('freeing');
    RunSave.clear(); // (1.37) the run is over: nothing waits any more
    this.timers = []; this.prism = null; this.seaWaves = []; this.shakeT = 0; // attacks still on their way don't land (or shake) after the run
    const chestCoinK = this.fx?.chestCoinK || 1;
    this.fx = null; // (and the gear sets' effects end with it)
    this.sweepGround(); // whatever was left on the ground comes along (systems/pickups.js)
    const chests = this.chestsGot = this.storyRun ? 0 : Chests.bank(this, chestCoinK); // (1.72) the run's treasure chests are yours however it ended: opened next (ui/chest_ui.js)
    // the mon EXP pool (what your survivalmons defeated) is split evenly between everyone on the team
    // (1.34) except on the road to Hearthvale: no EXP there, the first survivalmon starts its first real run at Lv 1
    const pool = this.storyRun ? 0 : Math.round((this.monPool || 0) * P.stats.petXp);
    if (pool > 0 && P.pets.length) {
      const share = Math.max(1, Math.floor(pool / P.pets.length));
      const before = new Map(P.pets.map((p) => [p.mon.id, { level: p.mon.level, xp: p.mon.xp }])); // the run summary fills their EXP bars from here
      const sprout = artK(this, 'sprout') || 0; // (1.72) the Sprout Charm: more for those that can still grow up
      for (const p of P.pets) Box.addXp(p.mon, Math.round(share * (sprout && SPECIES[p.mon.species]?.stage < 3 ? 1 + sprout : 1)));
      this.poolShare = { pool, share, before };
    }
    this.checkEvolve(P.pets.map((p) => p.mon)); // asked in town, once each (see checkEvolve)
    const hurt = Box.afterRun(P.pets, 0.5 + Meta.buildingBonus('clinic', 'rest') + Shrine.bonus('rest'));
    if (hurt && !this.storyRun && Meta.unlock('clinic') && !Meta.flowOn) this.unlockNote = 'The Clinic is open: heal your hurt survivalmons there.';
    Meta.count('elites', this.runStats.elites || 0); // (1.30) for the missions
    Meta.bankMats(P.mats);
    Meta.addShards(P.shards || 0);
    if (!this.infini) Meta.data.bestTime = Math.max(Meta.data.bestTime || 0, this.time); // (an endless Infiniwild run isn't a gate run's time)
    // won through the newest gate in the circle: the next one opens (North, East, South, West, then North a
    // level up; content/gates.js)
    this.gateOpened = won && !this.infini ? Meta.winGate(this.tier || 0) : []; // (an Infiniwild Depth won isn't a gate won)
    // (1.25) losses in a row at one gate: after 3 at a Lv 2+ gate with nobody evolved on the team, Moss
    // tells you about evolving back in town (TIPS.evonudge, town_ui)
    if (!this.infini && !this.storyRun && kind !== 'arrived') {
      const t = this.tier || 0, L = Meta.data.gateLoss?.tier === t ? Meta.data.gateLoss.n : 0;
      Meta.data.gateLoss = { tier: t, n: won ? 0 : L + 1 };
      if (!won && t >= 4 && L + 1 >= 3 && !P.pets.some((p) => SPECIES[p.mon.species]?.stage >= 3)) Meta.data.evoNudge = true;
    }
    if (won) PlayStore.won(); // stars on Google Play, asked for once, back in town
    this.allGates = false;
    if (won && !Meta.data.allGates && Meta.allGatesWon()) { Meta.data.allGates = true; this.allGates = true; }
    // (1.34) the hero levels reached become Ranger EXP (systems/ranger.js)
    if (!this.storyRun) { const r0 = Ranger.rank(P.hero.id); this.rankUp = { from: r0, got: Math.max(0, P.level - 1), gained: Ranger.addRun(P.hero.id, P.level), xp: Ranger.xp(P.hero.id), need: rankNeed(Ranger.rank(P.hero.id)) }; } else this.rankUp = null;
    // (1.56) what each style's survivalmons did adds to that style's feat: the Spirit tree's points (systems/spirit.js)
    this.spiritUp = this.storyRun ? [] : Spirit.addRun(this.runStats);
    const earned = Math.floor(P.coins);
    Meta.bank(earned);
    this.spiritEarned = Math.floor(P.spirit);
    Meta.addSpirit(this.spiritEarned);
    if (kind !== 'arrived') Audio.play(kind === 'won' || kind === 'timeup' ? 'victory' : kind === 'quit' ? 'door' : 'gameover');
    const rec = { time: this.time, kills: P.kills, level: P.level };
    const newBest = !this.infini && this.time > this.best.time;
    this.best = {
      time: this.infini ? this.best.time : Math.max(this.best.time, this.time), kills: Math.max(this.best.kills, P.kills),
      level: Math.max(this.best.level, P.level), wins: this.best.wins + (won ? 1 : 0),
    };
    save(BEST_KEY, this.best);
    Ranking.submit(this.best); // the ranking (systems/ranking.js): this save's newest results
    Cloud.autoSave(); // (1.37) and the cloud save, when the player is signed in (systems/cloud.js)
    this.clearPending();
    Analytics.track('run_end', { kind, seconds: Math.round(this.time), level: P.level, kills: P.kills, gate: this.tier || 0, coins: earned, caught: P.caught.length, team: P.pets.length, story: !!this.storyRun, best: newBest, chests, artifacts: Object.keys(this.art || {}).join(' '),
      ...(this.infini ? { depth: this.infini.depth, start: this.infini.start, beaten: this.infini.beaten } : {}) });
    if (this.gateOpened.length) Analytics.track('gate_open', { gate: this.gateOpened[0], opened: this.gateOpened.length, won: this.tier || 0 });
    Analytics.person({ runs: Meta.data.runs || 0, best_seconds: Math.round(this.best.time), gates: Meta.gates || 0, mons: Box.mons.length });
    if (kind === 'arrived') { this.storyRun = false; this.fromRoad = true; this.toTown(true); return; } // through the gate: Ollie is waiting
    this.ui.showEnd(kind, rec, newBest, earned);
  }

  // ------------------------------------------------------------ closing the app
  // Whenever the app goes to the background, everything is saved. During a run, what the run has
  // earned so far is noted too: if the app is then closed for good, it's banked on the next start.
  saveOnHide() {
    if (Profiles.leaving) return; // this save was just erased (reset or deleted)
    if (this.mode === 'boot') return; // still loading: the save hasn't been read yet, so there's nothing to keep
    Box.save(); Meta.save(); Shrine.save();
    const inRun = this.mode === 'world' || this.mode === 'house';
    const waits = inRun && RunSave.write(this); // (1.37) the whole run waits to be continued (systems/runsave.js)
    Cloud.autoSave(true); // (1.37) the cloud save goes up too, when signed in (1.38: with the run just written)
    if (!inRun || waits) return;
    const P = this.player;
    save(PENDING_KEY, {
      story: !!this.storyRun,
      coins: Math.floor(P.coins), spirit: Math.floor(P.spirit), shards: P.shards || 0, mats: { ...P.mats }, time: this.time, kills: P.kills,
      pets: P.pets.map((p) => ({ id: p.mon.id, hp: p.fainted ? 0 : p.hp / p.maxHp })),
      pool: this.storyRun ? 0 : Math.round((this.monPool || 0) * P.stats.petXp), // the mon EXP pool, split as at a run's end (none on the road)
      chests: this.storyRun ? [] : this.chests || [], worth: Chests.worth(this), // (1.72) its treasure chests go to the Vault
    });
  }
  clearPending() { try { localStorage.removeItem(PENDING_KEY); } catch { /* ignore */ } }
  bankClosedRun() {
    const r = load(PENDING_KEY, null);
    if (!r) return;
    this.clearPending();
    for (const p of r.pets || []) { const mon = Box.get(p.id); if (mon) mon.hp = Math.max(0, Math.min(1, p.hp)); }
    // the team's EXP from the run is split evenly, as it would have been at the end
    const mons = (r.pets || []).map((p) => Box.get(p.id)).filter(Boolean);
    const share = r.pool > 0 && mons.length ? Math.max(1, Math.floor(r.pool / mons.length)) : 0;
    for (const mon of mons) if (share) Box.addXp(mon, share);
    this.checkEvolve(mons);
    Box.save();
    Meta.bankMats(r.mats || {});
    Meta.addShards(r.shards || 0);
    Meta.data.bestTime = Math.max(Meta.data.bestTime || 0, r.time || 0);
    Meta.bank(r.coins || 0);
    Meta.addSpirit(r.spirit || 0);
    if (r.chests?.length) { Chests.keep(r.chests, r.worth || {}); Meta.unlock('vault'); } // (1.72)
    if (!r.story) this.unlockNote = `Your last run was closed before it ended. You kept its ${r.coins || 0} coins, ${r.spirit || 0} Spirit Drops${share ? `, ${share} EXP for each survivalmon` : ''} and the materials you gathered.${r.chests?.length ? ' Its chests are waiting in the Treasure Vault.' : ''}`;
  }

  // ------------------------------------------------------------ update
  update(dt) {
    this.realTime += dt;
    this.pad?.tick(dt); this.mouse?.tick(); // (1.67)
    if (this.mode !== 'title') {
      Meta.data.played = (Meta.data.played || 0) + dt; // total time played, shown on the player list
      if ((this.playSaveT = (this.playSaveT || 0) + dt) >= 30) { this.playSaveT = 0; Meta.save(); }
    }
    this.shakeT = Math.max(0, this.shakeT - dt); // in every mode, so a shake can never get stuck on
    this.updateMusic();
    // once a second: medals and achievements to announce (in a run, a house or the town)
    if (['world', 'house', 'town'].includes(this.mode) && (this.newsT = (this.newsT || 0) - dt) <= 0) { this.newsT = 1; this.checkNews(); }
    if (this.mode !== 'boot' && (this.eggT = (this.eggT || 0) - dt) <= 0) { this.eggT = 1; this.tickEggs(); this.tickOffline(); PlayStore.tick(() => this.ui.storeQuiet(), (k) => this.ui.showStore(k)); } // (1.45) the egg clock, (1.46) the Offline reward
    if (Input.wasPressed('KeyM')) { const m = Audio.toggleMute(); this.toast(m ? 'Sound off' : 'Sound on'); }
    if (this.scene) this.updateScene(dt); // a story scene on the map: everything else waits
    else if (this.ui.guide) { /* the guide's box is open: the run and the town wait */ }
    else if (this.mode === 'world' || this.mode === 'house') {
      if (Input.anyPressed('Escape', 'KeyP')) {
        if (this.modal === 'pause') { if (this.ui.setRun) this.ui.setBackRun(); else this.ui.closePause(); } // (1.53) Settings opened from the pause
        else if (this.modal === 'bag') this.ui.closeBag();
        else if (!this.modal) this.ui.openPause();
      }
      if (Input.wasPressed('KeyB')) { if (this.modal === 'bag') this.ui.closeBag(); else if (!this.modal) this.ui.openBag(); }
      if (Input.wasPressed('KeyQ') && !this.modal && this.ult) fireUlt(this); // (1.34) the ultimate (systems/treefx.js)
      if (!this.modal) {
        if (this.mode === 'world') this.updateWorld(dt);
        else this.updateHouse(dt);
      } else if (this.modal === 'freeing') this.updateFreeing(dt); // (1.77) your first one breaks free: everything else waits
      // (1.37) the run is written down every 10 s, so closing the app (or a crash) never loses it
      if ((this.runSaveT = (this.runSaveT || 0) + dt) >= 10) {
        this.runSaveT = 0;
        // (1.38) and every third time (30 s) it goes to the cloud save too, when signed in, so the run can go on on another device
        if (RunSave.write(this) && (this.runCloudN = ((this.runCloudN || 0) + 1) % 3) === 0) Cloud.autoSave();
      }
    } else if (this.mode === 'town') {
      if (Input.anyPressed('Escape', 'KeyP') && !this.modal) this.ui.showSettings(); // (1.53) ⚙️ Settings
      if (!this.modal) this.updateTown(dt);
    } else if (this.mode === 'td') {
      if (Input.anyPressed('Escape', 'KeyP')) { if (this.modal === 'pause') this.ui.closeTDPause(); else if (!this.modal) this.ui.openTDPause(); }
      if (!this.modal) this.updateTD(dt);
    } else if (this.mode === 'title') {
      const c = this.world.center;
      const t = this.realTime * 0.06;
      this.cam.x = c.tx * TILE + Math.cos(t) * 260 - this.view.w / 2;
      this.cam.y = c.ty * TILE + Math.sin(t * 1.3) * 160 - this.view.h / 2;
      this.clampCamera();
    } else if (this.mode === 'end') {
      this.particles.update(dt);
      this.updateEffects(dt);
    }
    this.ui.tick(dt);
  }

  // The music for where you are: the town (and the title), a run's day, its night after sunset, a boss
  // while one is alive, and the Night Lord's own; none on the run's end screen or in the opening story.
  updateMusic() {
    let want = null;
    if (this.mode === 'town' || this.mode === 'title') want = 'town';
    else if (this.mode === 'world' || this.mode === 'house') {
      const b = this.boss && !this.boss.dead ? this.boss : null;
      want = this.finalStand || b?.type === 'night_lord' ? 'final' : b ? 'boss' : this.dayMinute > 17 ? 'night' : 'day';
      if (this.time > 100 && !b) Audio.preload(this.dayMinute > 15 ? 'night' : 'boss'); // the next one, ready in time
    }
    else if (this.mode === 'td') {
      const b = this.enemies.find((e) => e.boss && !e.dead);
      want = b ? (b.type === 'night_lord' ? 'final' : 'boss') : 'day';
    }
    if (this.ui.screen === 'story' || this.modal === 'story' || !this.settings.music) want = null;
    Audio.music(want);
  }

  updateWorld(dt) {
    const P = this.player;
    this.time += dt;
    this.dark = this.darkness();
    this.darkNews();
    // a support's blessing: sparkles on everyone while it lasts
    if (this.blessed() !== NO_BLESS && Math.random() < dt * 10) {
      const who = [P, ...P.pets.filter((p) => !p.fainted)], o = who[Math.floor(Math.random() * who.length)];
      this.particles.add({ x: o.x + rand(-6, 6), y: o.y - rand(2, 14), vx: 0, vy: -14, life: 0.6, color: Math.random() < 0.5 ? '#ffffff' : '#ffe9a0' });
    }
    // A short run ends when its time is up. A full run is only won by defeating the Night Lord, however long it takes:
    // (1.65) the clock counts up and nothing happens at 8:00; from his arrival on (7:30) the clock says what to do.
    if (this.runLength < RUN_LENGTH && this.time >= this.runLength) { this.timeUp(); return; }
    if (this.director?.finalBoss) this.finalStand = true;
    if (this.moonEnd && this.time >= this.moonEnd) this.moonSets(0);
    if (this.storyRun) this.updateStoryRoad(dt); // the road to Hearthvale: its own monsters and moments
    else this.director.update(dt);
    this.enemyHash.clear();
    for (const e of this.enemies) if (!e.dead && !e.hidden && !e.fainted) this.enemyHash.insert(e);
    this.updateCrowd(dt);
    P.update(dt);
    if (this.mode !== 'world') return;
    this.fx?.tick?.(dt);
    this.world.activate(P.x, P.y);
    this.updateZone(dt);
    this.world.updateFlow(P.x, P.y);
    for (const e of this.enemies) if (!e.dead) e.update(this, dt);
    this.enemies = this.enemies.filter((e) => !e.dead);
    P.pets.forEach((p, i) => p.update(dt, i, false));
    if (this.mw) mwTick(this, dt);
    this.updateProjectiles(dt);
    this.updateZones(dt);
    this.updateEffects(dt);
    this.updatePickups(dt);
    this.particles.update(dt);
    if (this.boss && this.boss.dead) this.boss = null;
    this.followCamera(dt);
    if (this.mode !== 'world') return;

    // berry bushes drop berries the first time you brush past them
    for (const o of this.world.objects) {
      const picked = o.berry || (o.spr === 'bush_1' && 'bush_0'); // (1.64) a redrawn land's berry bush knows its picked picture
      if (!picked || Math.abs(o.x - P.x) > 12 || Math.abs(o.y - 4 - P.y) > 10) continue;
      o.spr = picked; o.berry = null;
      for (let i = 0; i < 2; i++) this.spawnPickup('berry', o.x + rand(-6, 6), o.y + 4);
      Audio.play('open');
    }

    const act = Input.wasPressed('KeyE') || Input.wasPressed('Enter');
    let near = null;
    for (const h of this.world.houses) {
      if (dist2(P.x, P.y, h.doorX, h.doorY) < 20 * 20) { near = h; break; }
    }
    if (near) {
      if (!near.looted) this.ui.tip('house');
      const label = near.looted ? 'Enter (searched)' : near.name ? `Enter ${near.name}` : near.kind === 'shrine' ? 'Enter Shrine' : near.kind === 'barn' ? 'Enter Barn' : 'Enter House';
      this.ui.prompt(label, near.doorX, near.doorY - 30);
      if (act) this.enterHouse(near);
    } else this.ui.prompt(null);

    this.updateGathering(dt);
    this.openPicks();
    Box.saveIfDirty();
  }

  // (1.84, a player: "having a hard time finding the Night Lord and my hero") how lost the hero is in the crowd: 0 to 1.
  // Their outline and the arrow over their head fade in with it (Player.drawMark).
  updateCrowd(dt) {
    if ((this.crowdT = (this.crowdT || 0) - dt) <= 0) {
      this.crowdT = 0.25;
      const P = this.player; let n = 0;
      this.enemyHash.query(P.x, P.y - 8, 40, () => { n++; });
      this.crowded = n > (this.crowded ? 7 : 13);
    }
    this.crowdK = Math.max(0, Math.min(1, (this.crowdK || 0) + (this.crowded ? 4 : -2) * dt));
  }
  // Whatever is waiting to be picked, one at a time: an evolve right after its card, hero level-ups,
  // team upgrades from the berry bar, chest picks, then a boss's skill pick
  openPicks() {
    const P = this.player;
    if (this.modal || this.runOver || (this.storyRun && this.road?.fight)) return; // (the Night Lord is down: the run is won, nothing left to pick; no cards in the first fight)
    if (P.evolvePicks > 0) { if (!this.ui.tip('evolve')) this.openLevelUp('evolve'); }
    else if (P.pendingLevels > 0 && !this.ui.tip('levelup') && !(this.mw && mwCards(this).length && this.ui.tip('mweapon')) && !(Meta.data.runs >= 2 && this.ui.tip('rerolls')) && !(P.level >= 6 && this.ui.tip('autocards'))) this.openLevelUp(); // (1.34) once: mon weapons; (Dec 12) once: rerolls
    else if (P.teamPicks > 0 && !this.modal && !this.ui.tip('teambar')) this.openLevelUp('team');
    else if (P.houseBonus > 0 && !this.ui.tip('house_card')) this.openLevelUp('house');
    else if (P.bonusPicks > 0 && !this.modal) this.openLevelUp('bonus');
    else if (P.skillPicks > 0 && !this.modal && !this.ui.tip('bosspick')) this.openBossPick();
  }

  // (1.72, the owner) After every boss but the last: one of three cards. Roll a new chest, upgrade your best one, or raise
  // a survivalmon's skill (free before). The Greedy Star takes two of them, or all three at Lv 5. (ui/chest_ui.js draws them)
  // What you took is noted at once, so a run closed on the result screen comes back with it.
  openBossPick() {
    const star = artOn(this, 'star');
    this.bossPick ||= { i: Chests.bossIndex(this), left: star >= 5 ? 3 : star ? 2 : 1, used: [] };
    this.modal = 'bosspick';
    this.ui.prompt(null);
    Audio.play('levelup');
    this.ui.showBossPick();
  }
  skillLeft() { return levelUpOptions(this.player, 'skill')[0]?.kind === 'skill'; } // is there a skill that can still go up?
  bossCard(id) {
    const B = this.bossPick;
    if (!B || B.used.includes(id) || (id === 'up' && !Chests.targets(this).length)) return;
    if (id === 'skill') { this.openLevelUp('skill', (card) => { this.bossTook('skill'); this.ui.bossSkillDone(card, Chests.book(this)); }); return; }
    const res = id === 'roll' ? { roll: Chests.roll(this, B.i) } : { up: Chests.upgrade(this) };
    this.bossTook(id, res);
    this.ui.bossResult(res);
  }
  bossTook(id, res = {}) {
    const B = this.bossPick;
    B.used.push(id); B.left--;
    if (B.left <= 0 || !['roll', 'up', 'skill'].some((k) => !B.used.includes(k) && (k !== 'up' || Chests.targets(this).length))) { this.bossPick = null; this.donePick('skill'); }
    Analytics.track('boss_pick', { card: id, boss: B.i + 1, ...(res.roll ? { tier: res.roll.t } : {}), ...(res.up ? { from: res.up[0]?.was, tier: res.up[0]?.now } : {}) });
    RunSave.write(this);
  }
  bossPickNext() { this.ui.closeModal(); this.modal = null; if (this.bossPick) this.openBossPick(); }

  updateHouse(dt) {
    const P = this.player, room = this.room;
    P.update(dt, room.solids);
    P.pets.forEach((p, i) => p.update(dt, i, true));
    this.particles.update(dt);
    this.updateEffects(dt);
    // nearest unopened container
    let near = null, bd = 24 * 24;
    for (const c of room.containers) {
      if (c.opened) continue;
      const cx = c.x + c.w / 2, cy = c.y + c.h;
      const d = dist2(P.x, P.y, cx, cy);
      if (d < bd) { bd = d; near = c; }
    }
    // the trapdoor down to a basement, or the basement's ladder back up
    const act = Input.wasPressed('KeyE') || Input.wasPressed('Enter');
    const hatch = room.hatch, ladder = room.ladder;
    const way = hatch && dist2(P.x, P.y, hatch.cx, hatch.cy + 4) < 18 * 18 ? 'down' : ladder && dist2(P.x, P.y, ladder.x, ladder.y) < 20 * 20 ? 'up' : null;
    const wayD = way === 'down' ? dist2(P.x, P.y, hatch.cx, hatch.cy + 4) : way ? dist2(P.x, P.y, ladder.x, ladder.y) : Infinity;
    if (way && wayD <= bd) {
      if (way === 'down') this.ui.prompt('Climb down', hatch.cx, hatch.item.y - 4);
      else this.ui.prompt('Climb up', ladder.x, ladder.y - 30);
      if (act) { if (way === 'down') this.enterBasement(); else this.leaveBasement(); }
    } else if (near) {
      const names = { chest: 'Open Chest', crate: 'Search Crate', barrel: 'Search Barrel', pot: 'Search Pot', bookshelf: 'Search Shelf', cupboard: 'Search Cupboard', altar: 'Search Altar', gold: 'Take the Gold' };
      this.ui.prompt(names[near.type] || 'Search', near.x + near.w / 2, near.y - 4);
      if (act) this.openContainer(near);
    } else if (room.doorX != null && P.y > room.ph - 30 && Math.abs(P.x - room.doorX) < 16) {
      this.ui.prompt('Leave', room.doorX, room.ph + 16);
    } else this.ui.prompt(null);
    if (room.doorX != null && P.y > room.ph - 13 && Math.abs(P.x - room.doorX) < 14) this.exitHouse();
    this.openPicks();
  }

  // ------------------------------------------------------------ houses
  enterHouse(h) {
    const P = this.player;
    if (!h.interior) { h.interior = buildInterior(h, this.world.seed + h.id * 977); RunSave.openRoom(this, h, h.interior, false); }
    this.room = h.interior; this.house = h;
    this.roomOff = { x: Math.floor((this.view.w - this.room.pw) / 2), y: Math.floor((this.view.h - this.room.ph) / 2) };
    if (!h.visited) { h.visited = true; this.runStats.houses++; }
    this.mode = 'house';
    P.worldX = P.x; P.worldY = P.y;
    P.x = this.room.spawn.x; P.y = this.room.spawn.y - 6; P.dir = 'up'; P.faceAngle = -Math.PI / 2; P.d8 = null;
    P.trail = []; P.dashT = 0; P.dashA = null; P.ghosts.length = 0;
    const pw = this.room.pw;
    P.pets.forEach((pet, i) => { pet.x = clamp(P.x + (i % 2 ? -1 : 1) * 18 * (1 + (i >> 1)), 16, pw - 16); pet.y = P.y + 4; pet.state = 'follow'; });
    this.ui.prompt(null);
    this.ui.setPaused(true);
    Audio.play('door');
    const NAMES = { home: 'Cottage', bedroom: 'Cottage', library: 'Library', kitchen: 'Kitchen', storeroom: 'Storeroom', hayloft: 'Hayloft', stable: 'Stable', storehouse: 'Storehouse', altar: 'Old Shrine', crypt: 'Crypt' };
    const name = h.name || NAMES[this.room.theme] || (h.kind === 'shrine' ? 'Old Shrine' : h.kind === 'barn' ? 'Barn' : 'Cottage');
    this.feed(`${name}: the clock is paused`, '#bfeaff');
    this.ui.tip('house_in');
  }
  // Down the trapdoor into the house's basement (made the first time), and back up the ladder
  enterBasement() {
    const P = this.player, h = this.house, up = h.interior;
    if (!up.cellar) { up.cellar = buildBasement(h, this.world.seed + h.id * 977 + 1); RunSave.openRoom(this, h, up.cellar, true); }
    this.room = up.cellar;
    this.placeInRoom(up.cellar.spawn.x, up.cellar.spawn.y, 'down');
    Audio.play('door');
    if (!up.cellar.seen) {
      up.cellar.seen = true;
      this.feed('A hidden basement! Gold glitters in the dark', '#ffd84a');
    }
  }
  leaveBasement() {
    const hatch = this.house.interior.hatch;
    this.room = this.house.interior;
    this.placeInRoom(hatch.cx, hatch.item.y + hatch.item.h + 8, 'down');
    Audio.play('door');
  }
  placeInRoom(x, y, dir) {
    const P = this.player;
    P.x = x; P.y = y; P.dir = dir; P.faceAngle = dir === 'up' ? -Math.PI / 2 : Math.PI / 2; P.d8 = null;
    P.trail = []; P.dashT = 0; P.dashA = null; P.ghosts.length = 0;
    const pw = this.room.pw;
    P.pets.forEach((pet, i) => { pet.x = clamp(P.x + (i % 2 ? -1 : 1) * 16 * (1 + (i >> 1)), 16, pw - 16); pet.y = P.y + 4; pet.state = 'follow'; });
    this.ui.prompt(null);
  }
  exitHouse() {
    const P = this.player, h = this.house;
    this.mode = 'world';
    P.x = h.doorX; P.y = h.doorY + 4; P.dir = 'down'; P.faceAngle = Math.PI / 2; P.d8 = null;
    P.trail = []; P.iframes = 1.2;
    P.pets.forEach((pet, i) => { pet.x = P.x + (i % 2 ? -1 : 1) * 18 * (1 + (i >> 1)); pet.y = P.y + 2; });
    this.ui.prompt(null);
    this.ui.setPaused(false);
    // shove nearby monsters back from the door
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - P.x, e.y - P.y);
      if (d < 90 && !e.boss) { e.kbx += ((e.x - P.x) / (d || 1)) * 320; e.kby += ((e.y - P.y) / (d || 1)) * 320; }
    }
    this.addEffect({ type: 'ring', x: P.x, y: P.y, R: 80, life: 0.4, color: '#ffffff' });
    this.snapCamera();
    Audio.play('door');
  }
  openContainer(c) {
    const P = this.player;
    c.opened = true;
    const res = rollContainer(P, c);
    const cx = c.x + c.w / 2, cy = c.y + 4;
    Audio.play(c.type === 'chest' || c.type === 'altar' ? 'chest' : 'open');
    this.particles.burst(cx, cy + 6, { n: 12, colors: ['#ffe07a', '#ffffff', '#c8a46a'], speed: 50, life: 0.5, up: 20 });
    if (c.type === 'gold') this.particles.burst(cx, cy + 8, { n: 26, colors: ['#ffe07a', '#ffd23a', '#fff6c8'], speed: 80, life: 0.7, up: 40, gravity: 120 });
    this.applyDrops(res, cx, cy, c.type === 'chest');
    if (c.type === 'chest') this.fx?.chest?.();
    // searched out once everything is open, the basement too (once it has been found)
    const up = this.house.interior, all = [...up.containers, ...(up.cellar?.containers || [])];
    if (all.every((k) => k.opened) && (!up.hatch || up.cellar)) {
      this.house.looted = true;
      this.toast('Everything here has been searched.');
    }
  }
  // The zone you're in (checked twice a second); the HUD shows it under the radar.
  updateZone(dt) {
    // (1.65) the rare land's full colours: the dark fades away as you walk in, over a second (renderLighting)
    this.aurora = clamp((this.aurora || 0) + (this.zoneNow === 'vale' ? dt : -dt), 0, 1);
    // (1.84) its two minutes run from the first step in; then it turns into an everyday land
    const V = this.world;
    if (V.valeT > 0 && !V.valeOver) { V.valeT -= dt; if (V.valeT <= 0) this.fadeLand(); }
    if (this.landFade != null) this.updateLandFade(dt);
    this.zoneT -= dt;
    if (this.zoneT > 0) return;
    this.zoneT = 0.5;
    const W = this.world, P = this.player;
    if (W.infinite && !this.storyRun) {
      const had = W.vale;
      W.see(P.x, P.y);
      if (!had && W.vale) this.noteRare('made');
      // (1.65) the rare land: one roll a run, once 5:00 have passed, and not a word about it
      if (RARE_LAND.live && !W.valeRoll && this.time >= RARE_LAND.from && (this.tier || 0) >= RARE_LAND.tier) {
        W.valeRoll = true;
        W.valeOn = Math.random() < RARE_LAND.chance; // (1.81) then every land discovered from now on may be it (World.discover)
      }
    }
    const z = W.zoneAtPx(P.x, P.y);
    if (z === this.zoneNow) return;
    this.zoneNow = z;
    if (z !== 'vale') return;
    if (W.valeT == null) W.valeT = RARE_LAND.stay; // (1.84) the clock starts
    if (!W.valeIn) { W.valeIn = true; this.noteRare('in'); this.banner('Aurora Vale', '#ffd0fa', true, 'A land few have ever seen. It fades away in 2 minutes'); Audio.play('starfall'); } // found it!
  }
  // (1.90) for the play stats: 'made' (it is somewhere near), 'in' (found, the first step in), 'gone' (its two minutes are over)
  noteRare(at, more = {}) { Analytics.track('rare_land', { at, seconds: Math.round(this.time), gate: this.tier || 0, ...more }); }
  // (1.84) The rare land's time is up: World.fadeVale gives everything in it an everyday land's look, and the old look fades out
  // over it (renderWorld, TileGround.change). landFade: how far along that is, 0 to 1; null when nothing fades.
  fadeLand() {
    const W = this.world, P = this.player, here = this.zoneNow === 'vale', parts = W.fadeVale(P.x, P.y);
    this.noteRare('gone', { inside: here });
    this.tileGround?.change(parts);
    this.landFade = 0; this.zoneT = 0; // (the land's new name shows at once)
    if (here) this.banner('The Aurora Vale fades away', '#ffd0fa', true, `It turned into the ${ZONES[W.valeLand].name}`);
    else this.feed('The Aurora Vale has faded away', '#ffd0fa');
    Audio.play('starfall');
  }
  updateLandFade(dt) {
    if (!this.tileGround?.behind) this.landFade += dt / 1.8; // (it waits until the new ground on screen is painted)
    if (this.landFade < 0.8) for (let i = 0; i < 2; i++) { // its light rises from the ground and is gone
      const x = this.cam.x + rand(0, this.view.w), y = this.cam.y + rand(0, this.view.h);
      if (this.tileGround?.changing(x, y)) this.particles.add({ x, y, vx: rand(-6, 6), vy: -rand(18, 40), life: rand(0.6, 1.2), color: choice(['#ffffff', '#ffd0fa', '#d8b8ff', '#a8f0ff']) });
    }
    if (this.landFade < 1) return;
    this.landFade = null;
    if (this.tileGround) this.tileGround.old = null;
    for (const c of this.world.chunks.values()) if (c.objects.some((o) => o.was)) { for (const o of c.objects) o.was = null; c.objects = c.objects.filter((o) => o.spr); }
    this.world.activeKey = null; this.world.activate(this.player.x, this.player.y);
  }
  applyDrops(res, cx, cy, chest = false) {
    const P = this.player;
    for (const d of res.drops) {
      if (d.kind === 'coin') {
        const v = Math.round(d.value * (this.tierMult?.coins || 1) * (chest ? this.fx?.chestCoinK || 1 : 1)); // (a chest past a harder gate holds more)
        P.coins += v; this.runStats.coins += v; this.particles.number(cx, cy + 18, v, 'crit'); Audio.play('coin');
      }
      else if (d.kind === 'heart') P.heal(20 * P.stats.heartMult);
      else if (d.kind === 'xp') { P.addXp(d.value); this.particles.number(cx, cy + 18, d.value, 'xp'); }
      else if (d.kind === 'berry') this.feedTeam(d.value);
      else if (d.kind === 'stone') this.gainStone(d.value);
      else if (d.kind === 'card') {
        // a chest inside a building offers a chest-only card (move speed, pickup range, EXP gain)
        if (this.mode !== 'house') continue; // only a chest inside a building holds an upgrade
        P.houseBonus = (P.houseBonus || 0) + d.value;
        this.toast('Treasure! A bonus upgrade to pick');
      }
      else if (d.kind === 'mats') {
        this.addMats(d.value);
        this.toast(Object.entries(d.value).map(([k, v]) => `+${Math.max(1, Math.round(v * (this.matMult || 1)))} ${MATERIALS[k].name}`).join(' · '));
      } else if (d.kind === 'egg') this.findEgg(cx, cy);
      else if (d.kind === 'tchest') { // (1.79) a treasure chest, for after the run
        if (this.storyRun) continue;
        const c = Chests.house(this, d.value), T = CHESTS[c.t], land = landName(c);
        this.particles.burst(cx, cy, { n: 22, colors: [T.c, '#ffffff'], speed: 75, life: 0.6, up: 30 });
        this.toast(`You found a ${chestName(c)}${land ? ` from the ${land}` : ''}!`);
        this.ui.chestBump?.();
        this.ui.tip('chest');
        if (!chest) this.fx?.chest?.(); // (a small chest has done that already: openContainer)
      }
    }
    if (res.text) this.toast(res.text);
  }
  openLoot(items, title) {
    this.modal = 'loot';
    this.ui.prompt(null);
    this.ui.showLoot(items, title, () => { this.modal = null; });
  }

  // ------------------------------------------------------------ gathering and gear
  updateGathering(dt) {
    const P = this.player;
    for (const o of this.world.nodes) {
      const near = dist2(P.x, P.y, o.x, o.y - 2) < 20 * 20;
      o.node.t = near ? o.node.t + dt : Math.max(0, o.node.t - dt * 2);
      if (near && o.node.t > 0.4) { // (1.42) the mines' new look is news only to those who knew the old one
        const knew = Meta.tipSeen('gather');
        if (!knew && !Meta.tipSeen('mines142')) Meta.markTip('mines142');
        this.ui.tip(knew ? 'mines142' : 'gather');
      }
      if (o.node.t >= GATHER_TIME * this.gatherTime()) this.gather(o);
    }
  }
  gather(o) {
    const P = this.player, k = o.node.kind;
    const n = Math.max(1, Math.round(GATHER[k] * (this.matMult || 1) * Meta.gatherMult(k) * (1 + this.boost('mats'))));
    P.mats[k] += n;
    this.world.removeObject(o);
    this.particles.burst(o.x, o.y - 6, { n: 14, colors: ['#ffe07a', '#ffffff', '#c8a46a'], speed: 60, life: 0.5, up: 20 });
    this.particles.text(o.x, o.y - 14, `+${n} ${MATERIALS[k].name}`, '#ffe07a');
    Audio.play('coin');
    Chests.mine(this, o); // (1.72) the Singing Geode
  }
  addMats(m) { for (const [k, v] of Object.entries(m)) this.player.mats[k] += Math.max(1, Math.round(v * (this.matMult || 1))); }
  gatherTime() { return Meta.gatherSpeed(); }
  // Every hero wearing all 6 pieces of one set takes that set's look (in town, in runs, on the menus);
  // the hero's own set is their usual look. (1.75) A costume goes over it all. A sheet is loaded the first time it is worn.
  dressHeroes() {
    return Promise.all(Object.keys(SETS).map((hero) => {
      const set = Meta.heroLook(hero);
      if (!set || set === HERO_SETS[hero][0]) { setHeroOutfit(hero, null); return null; }
      return loadOutfit(hero, set, Meta.gender).then((art) => { if (Meta.heroLook(hero) === set) setHeroOutfit(hero, art); });
    }));
  }
  // A Legendary set's charged attack went off (see updateMain in content/evolve.js)
  chargedFx() {
    const P = this.player;
    this.addEffect({ type: 'ring', x: P.x, y: P.y, R: 18, life: 0.3, color: '#ffe07a' });
    this.particles.burst(P.x, P.y - 8, { n: 8, colors: ['#ffe07a', '#ffffff'], speed: 60, life: 0.3 });
  }
  collectGear(v) {
    const set = v.set || HERO_SETS[v.hero][0], name = pieceName(v.hero, set, v.slot), heroName = Meta.heroName(v.hero);
    const T = setTier(set);
    if (Meta.ownsPiece(v.hero, v.slot, set)) {
      // a piece you already have: a blueprint of it. Enough blueprints add a star to the piece.
      const r = Meta.addBlueprint(v.hero, v.slot, set);
      this.noteGear(v, set, r ? (r.up ? 'star' : 'bp') : 'mats', r);
      if (!r) { // it has all 5 stars: the piece turns into materials (more for a higher tier)
        const m = SALVAGE[GEAR_SETS[set].tier];
        this.addMats(m);
        this.feed(`${name} has 5 stars: turned into ${Object.entries(m).map(([k, n]) => `${Math.max(1, Math.round(n * (this.matMult || 1)))} ${MATERIALS[k].name}`).join(', ')}`, T.color);
        Audio.play('coin');
        return;
      }
      if (r.up) { this.feed(`${'★'.repeat(r.stars)} ${heroName}'s ${name} now has ${r.stars} star${r.stars > 1 ? 's' : ''}!`, '#ffd84a'); Audio.play('levelup'); }
      else { this.feed(`Blueprint: ${heroName}'s ${name} (${r.bp}/${r.need})`, T.color); Audio.play('chest'); }
      if (!this.sweeping) this.ui.tip('blueprint');
      return;
    }
    Meta.addGear(v.hero, v.slot, set);
    this.noteGear(v, set, 'new');
    const locked = !Meta.isHeroUnlocked(v.hero);
    this.feed(`${T.name} gear: ${heroName}'s ${name}${locked ? ` (waits until you unlock ${heroName})` : ''}`, T.color);
    if (Meta.unlock('workshop') && !Meta.flowOn) this.toast('The Workshop is open in town!');
    Audio.play('chest');
    if (!this.sweeping) this.ui.tip(GEAR_SETS[set].tier === 'm' ? 'mythic' : 'gear');
  }

  // (1.27) the run report's list of gear: new, a blueprint (bp), a star added (star) or turned into materials
  noteGear(v, set, res, r) { this.runStats.loot?.gear.push({ hero: v.hero, slot: v.slot, set, res, stars: r?.stars || 0, bp: r?.bp || 0, need: r?.need || 0 }); }
  noteStone(id) { this.runStats.loot?.stones.push(id); }

  // ------------------------------------------------------------ survivalmons: team, eggs, evolving
  // mon is a saved Ranch record. Returns the in-run Pet, or null if the team is full.
  addPet(mon, silent = false) {
    const P = this.player;
    if (P.pets.length >= Box.teamSize()) return null;
    const pet = new Pet(this, mon);
    P.pets.push(pet);
    P.recompute();
    if (this.mode === 'world') this.applyTeamPassives();
    if (!silent) Audio.play('hatch');
    return pet;
  }
  // (1.32) The danger bonus: the hero's weapons are multiplied by HERO_ZONE times the monsters' health
  // multiplier here (the gate's; in Infiniwild the Depth's), never less than 1
  // (evolve.js wStats, the off-hand weapon in Player.update)
  heroZoneK() { return (this.hk = Math.max(1, HERO_ZONE * (this.tierMult?.hp || 1))); }
  // (1.32 tests, tools/career.js) the team's strength: average growth x hero level x team cards (teamK), and its
  // average attack rate over a new Lv 1 basic mon's (teamK2)
  teamFactors() {
    const P = this.player, pets = P?.pets || [];
    if (!pets.length) return { k: 1, k2: 1 };
    const avg = pets.reduce((s, p) => s + p.growth, 0) / pets.length;
    return { k: avg * (1 + 0.02 * (P.level - 1)) * (1 + (this.team?.dmg || 0) + (this.cry || 0)), k2: pets.reduce((s, p) => s + p.dpsIndex(), 0) / pets.length / 7 };
  }
  // Team-wide bonuses for this run: the Spirit Shrine (and later the hero's boost and gear).
  teamBonus() {
    const t = Shrine.teamBonus(), h = this.heroBonus?.team || {}, c = cardMods().team; // (Dec 12) + the cards' bonus
    for (const k of Object.keys(t)) t[k] += (h[k] || 0) + (c[k] || 0);
    return t;
  }
  // Support survivalmons' blessings: a short boost for the hero and the whole team
  // ...and items from the bag (Swift Tonic, Power Brew, Iron Tonic) add theirs on top
  blessed() {
    const B = this.blessing, b = B && B.end > this.time ? B : NO_BLESS;
    const dmg = this.boost('dmg'), haste = this.boost('haste'), def = this.boost('def');
    if (!dmg && !haste && !def) return b;
    return { dmg: b.dmg + dmg, haste: 1 - (1 - b.haste) * (1 - haste), def: 1 - (1 - b.def) * (1 - def), end: Math.max(b.end, this.time + 1) };
  }
  // An item boost still running: its strength, else 0
  boost(stat) { const x = this.boosts?.[stat]; return x && x.end > this.time ? x.v : 0; }
  // Uses one item from the bag (key "id:grade"). Returns false (and keeps it) when it would do nothing.
  useItem(key) {
    const { id, g, item } = parseKey(key), P = this.player;
    if (!item || !Meta.itemCount(key) || (this.mode !== 'world' && this.mode !== 'house')) return false;
    const v = item.eff(g), onScreen = (e) => !e.dead && Math.abs(e.x - P.x) < this.view.w / 2 + 20 && Math.abs(e.y - P.y) < this.view.h / 2 + 20;
    const no = (why) => { this.ui.toast(why); return false; };
    if ((this.itemUses?.[id] || 0) >= SHOP_CAP) return no(`Up to ${SHOP_CAP} of each kind a run: no more ${item.name} this run.`);
    if (item.kind === 'boost') {
      // another of the same kind adds a minute and keeps the stronger one
      const b = this.boosts[item.stat], on = b && b.end > this.time;
      this.boosts[item.stat] = { v: on ? Math.max(b.v, v) : v, end: (on ? b.end : this.time) + BOOST_TIME, icon: item.icon };
    } else if (id === 'heal') {
      P.heal(P.stats.maxHp * v);
      for (const p of P.pets) p.heal(p.maxHp * v);
      this.particles.burst(P.x, P.y - 8, { n: 24, colors: ['#9af08a', '#ffffff'], speed: 70, life: 0.6, up: 20 });
    } else if (id === 'feather') {
      const down = P.pets.filter((p) => p.fainted);
      if (!down.length) return no('No survivalmon has fainted.');
      for (const p of down) {
        if (p.carriedBy) p.carriedBy.carry = null; // a Cage Drone lets go
        p.carriedBy = null; p.fainted = false; p.hp = p.maxHp * v; p.faintT = 0;
        this.particles.burst(p.x, p.y - 8, { n: 20, colors: ['#ffd84a', '#ffffff'], speed: 60, life: 0.6, up: 20 });
      }
      P.recompute(); this.applyTeamPassives();
    } else if (id === 'frost') {
      for (const e of this.enemies) if (onScreen(e)) e.freeze = Math.max(e.freeze || 0, e.boss ? v / 2 : v);
      this.addEffect({ type: 'flashring', x: P.x, y: P.y, R: 260, life: 0.5, color: '#bfeaff' });
    } else if (id === 'blast') {
      this.addEffect({ type: 'flashring', x: P.x, y: P.y, R: 260, life: 0.5, color: '#ffb070' });
      for (const e of this.enemies) if (onScreen(e)) this.damageEnemy(e, e.maxHp * v * (e.boss ? 0.1 : 1), { raw: true, silent: true });
      this.shake(5, 0.35); Audio.play('explode');
    } else if (id === 'horn') {
      if (!this.canCatch) return no('Wild survivalmons come once your first egg has hatched.');
      let n = 0;
      for (let i = 0; i < v; i++) {
        const sp = wildMon(this.world.zoneAtPx(P.x, P.y), 0.65, () => choice(BASE_IDS));
        const e = this.director.spawn('wild', { wild: sp, corrupted: true });
        if (e) { n++; if (g >= 2) e.lure = g >= 4 ? 2 : 1; if (SPECIES[sp].legend) this.feed(...wildNews(sp)); }
      }
      if (!n) return no('No room for a wild survivalmon here. Try again in a moment.');
      this.feed(`The horn calls ${n === 1 ? 'a survivalmon' : `${n} survivalmons`} turned by the star! Beat them to free them`, '#c8a0ff');
    } else if (id === 'warm') {
      if (!Box.eggs.length) return no('No eggs in your Hatchery to warm.');
      Box.warmEggs(v);
    }
    Meta.takeItem(key);
    (this.itemUses ||= {})[id] = (this.itemUses[id] || 0) + 1;
    this.feed(`Used ${itemName(id, g)}`, '#ffe07a');
    Audio.play(item.kind === 'boost' ? 'levelup' : 'heal');
    return true;
  }
  bless(b) {
    const B = this.blessing ||= { dmg: 0, haste: 0, def: 0, end: 0 };
    if (B.end <= this.time) B.dmg = B.haste = B.def = 0;
    B.dmg = Math.max(B.dmg, b.dmg || 0); B.haste = Math.min(0.5, Math.max(B.haste, b.haste || 0)); B.def = Math.min(0.6, Math.max(B.def, b.def || 0)); // (1.34) tops: Support cards make blessings stronger
    B.end = Math.max(B.end, this.time + b.dur);
  }
  // Passive skills that work for the whole team or the whole run.
  applyTeamPassives() {
    const P = this.player, sum = (id) => P.pets.reduce((s, p) => s + (p.fainted ? 0 : p.pass[id] || 0), 0);
    this.cry = sum('cry');
    const hb = this.heroBonus || { coins: 0, wild: 0 };
    this.coinMult = Meta.coinMult() * (1 + sum('nose') + hb.coins);
    this.wildMult = Meta.wildMult() * (1 + sum('star') + hb.wild) * (1 + Shrine.bonus('wild'));
    this.matMult = (1 + sum('nose') + (hb.mats || 0)) * (this.tierMult?.mats || 1);
  }
  // The first run: your egg hatches in your arms and your first survivalmon fights beside you. It's the
  // game's first hatch, so it gets the hatching scene (the egg wobbles, cracks and pops; then its card),
  // and the run waits for it. Then the new survivalmon jumps out beside you and the blobs nearby are
  // pushed back, to give it a moment.
  hatchOnTheRoad() {
    this.storyHatched = true;
    const egg = Box.eggs.find((e) => e.kind === 'starter');
    if (!egg) return;
    egg.progress = egg.need;
    const mons = Box.hatchReady();
    if (!mons.length) return;
    for (const mon of mons) if (!Box.inTeam(mon.id)) Box.toggleTeam(mon.id);
    Analytics.track('first_hatch', { species: mons[0].species });
    const run = this.runId;
    this.ui.showHatched(mons, () => {
      if (this.mode !== 'world' || this.runId !== run) return;
      const P = this.player;
      for (const mon of mons) {
        const pet = this.addPet(mon);
        if (pet) { pet.x = P.x + 10; pet.y = P.y + 6; }
        this.particles.burst(P.x + 10, P.y - 4, { n: 30, colors: ['#ffe07a', '#ffffff', '#9af08a'], speed: 80, life: 0.7, up: 30 });
        this.feed(`${SPECIES[mon.species].name} fights at your side!`, '#ffe07a');
      }
      for (const e of this.enemies) {
        if (e.dead || dist2(e.x, e.y, P.x, P.y) > 90 * 90) continue;
        const d = Math.hypot(e.x - P.x, e.y - P.y) || 1;
        e.kbx += ((e.x - P.x) / d) * 260; e.kby += ((e.y - P.y) / d) * 260;
      }
      Audio.play('levelup');
    });
  }
  hatchMult() { return 1 + Meta.buildingBonus('hatchery', 'speed') + Shrine.bonus('hatch'); }
  // (1.45) Once a second: the egg clock (Box.eggTick; twice as fast in a run, Tower Defense too). An egg that gets ready in a
  // run says so and hatches when you come home; in town it hatches right away while you walk (nothing open over the town).
  tickEggs() {
    const inRun = ['world', 'house', 'td'].includes(this.mode);
    const ready = Box.eggTick(inRun, this.hatchMult());
    if ((this.eggSaveT = (this.eggSaveT || 0) + 1) >= 15) { this.eggSaveT = 0; if (Box.eggs.length) Box.save(); }
    if (ready && (this.mode === 'world' || this.mode === 'house')) this.feed('A bred egg is ready! It hatches when you get home.', '#ffe07a');
    this.ui.hatchTick(ready);
    if (this.mode === 'town' && !this.modal && !this.scene && !this.ui.guide && !this.townRoom && Box.eggsReady()) this.hatchInTown();
  }
  // (1.46) The Offline reward (systems/offline.js): time away counts by the clock; its window opens once, in town,
  // when nothing else is open (an egg hatching, a story scene, Moss's tips and the room all come first)
  tickOffline() {
    Offline.tick();
    if (this.mode === 'town' && !this.modal && !this.scene && !this.ui.guide && !this.townRoom && Offline.waiting) this.ui.showOffline(true);
  }
  // (1.31) An egg found in a run hatches at once, like a catch: the new survivalmon joins the run if the
  // team has room, or waits at the Ranch. No nest needed.
  findEgg(x, y) {
    const species = choice([...BASE_IDS, ...BASE_IDS.slice(0, 5)]);
    const mon = Box.hatchNow({ species, skills: rollSkills(species, { odds: this.tierOdds }), joinTeam: false });
    this.runStats.loot?.eggs.push(species);
    const pet = Box.toggleTeam(mon.id) ? this.addPet(mon, true) : null, joined = !!pet;
    if (!joined && Box.inTeam(mon.id)) Box.toggleTeam(mon.id);
    if (pet) { pet.x = x; pet.y = y; }
    this.feed(`An egg hatched: ${SPECIES[species].name}!`, '#ffe07a');
    this.ui.catchCard(mon, { joined, label: 'Hatched' });
    if (!this.sweeping) this.ui.tip('egg');
    this.particles.burst(x, y - 6, { n: 16, colors: ['#ffe07a', '#ffffff'], speed: 60, life: 0.5, up: 20 });
    Audio.play('chest');
  }
  // Berries heal a little and fill the team's berry bar; a full bar is a team upgrade (5, 7, 9... berries).
  // They drop about 4 times as often as before the berry bar, so each one heals a quarter as much.
  feedTeam(n) {
    const P = this.player;
    P.heal(0.5 * n * (this.berryHealK || 1));
    if (!P.pets.length) { this.toast('Berries! (+HP) Bring survivalmons: berries power them up.'); return; }
    for (const pet of P.pets) pet.heal(0.75 * n);
    this.fx?.berry?.(n);
    if (P.berries == null) { P.berries = 0; P.teamNext = 5; P.teamLevel = 0; P.teamPicks = 0; }
    P.berries += n;
    // (from 1.12) every berry also gives each survivalmon on the team 1 EXP (times the gate's survivalmon EXP),
    // through the run's mon EXP pool, so it is shared out at the end with the kills
    this.monPool = (this.monPool || 0) + n * P.pets.length * (this.tierMult?.petXp || 1);
    while (P.berries >= P.teamNext) { P.berries -= P.teamNext; P.teamNext += 2; P.teamPicks++; }
    Audio.play('gem');
  }
  gainStone(id) {
    Box.addItem(id); this.noteStone(id);
    this.feed(`Rare find: ${STONES[id].name}! Kept at your Ranch`, '#c88aff');
    Audio.play('chest');
    this.ui.tip('stone');
  }
  rollStone() { return rollStone(this.player); }

  // (1.22) "Ready to evolve" is asked once per survivalmon, when a run ends (or a closed run is banked),
  // and the question waits for town: never in the middle of a run. Asked once means once: Not now keeps
  // it as it is for good (so it can be raised to Lv 70 in this form), and it is evolved by hand from its
  // page at the Ranch or the pause menu. mon.evoAsked holds the form it was asked about, so its next
  // evolve (Lv 55) gets its own one question.
  checkEvolve(mons) {
    const q = (this.evolveQueue ||= []);
    for (const m of mons) if (Box.canEvolve(m) && m.evoAsked !== m.species && !q.includes(m)) q.push(m);
  }
  // town: the next one waiting, if it is still ready (and still in this player's box)
  nextEvolveAsk() {
    while (this.evolveQueue?.length) {
      const mon = this.evolveQueue.shift();
      if (Box.get(mon.id) === mon && Box.canEvolve(mon) && mon.evoAsked !== mon.species) { this.openEvolve(mon, true); return true; }
    }
    return false;
  }
  // ask: the one-time question after a run (the pause menu's Evolve button opens it by hand)
  openEvolve(mon, ask = false) {
    if (!Box.canEvolve(mon)) return;
    if (ask) { mon.evoAsked = mon.species; Box.save(); }
    this.modal = 'evolve';
    this.ui.prompt(null);
    this.ui.showEvolve(mon, () => { this.modal = null; }, ask);
  }
  doEvolve(mon) {
    if (!Box.evolve(mon)) return false;
    const pet = this.player?.pets.find((p) => p.mon === mon);
    if (pet) { pet.refresh(); this.player.recompute(); }
    return true;
  }
  refreshCombos() { /* combos came from artifacts and spells, which are gone */ }
  combo() { return false; }

  // Hero level-ups (gems), team upgrades (the berry bar), evolves (after an "Evolve the weapon" card),
  // chest picks and a boss's skill pick all open here. The level shown is the one this pick is for.
  openLevelUp(extra = null, after = null) { // after(card): called in place of donePick (1.72: the Skill up card)
    const P = this.player;
    const want = extra || 'hero';
    const cards = levelUpOptions(P, want);
    // a skill pick with no skill left to raise turns into a bonus pick
    const kind = this.levelKindNow = want === 'skill' && cards[0]?.kind !== 'skill' ? 'bonus' : want;
    const level = kind === 'hero' ? P.level - P.pendingLevels + 1 : kind === 'team' ? P.teamLevel + 1 : kind === 'evolve' ? this.evolveTier : 0;
    if (!cards.length) { if (after) after(null); else this.donePick(want); return; }
    if (!after && autoCovers(this, kind)) { // (1.85) the card picks itself, and the run goes on
      autoTake(this, autoChoose(this, cards, () => (this.ui.spendReroll(kind) ? this.rerollLevelUp() : null)));
      Audio.play('levelup');
      this.donePick(want);
      return;
    }
    this.modal = 'levelup';
    this.ui.prompt(null);
    Audio.play(kind === 'evolve' ? 'combo' : 'levelup');
    this.ui.showLevelUp(cards, (card) => {
      applyLevelCard(P, card);
      this.modal = null;
      if (after) after(card); else this.donePick(want);
    }, kind, level);
  }
  donePick(kind) {
    const P = this.player;
    if (kind === 'bonus') P.bonusPicks--; else if (kind === 'house') P.houseBonus--; else if (kind === 'skill') P.skillPicks--;
    else if (kind === 'team') { P.teamPicks--; P.teamLevel++; } else if (kind === 'evolve') P.evolvePicks--; else { P.pendingLevels--; this.fx?.levelUp?.(); }
  }
  rerollLevelUp() { return levelUpOptions(this.player, this.levelKindNow); }

  onBossDeath(e) {
    const lord = e.type === 'night_lord', twin = e.pair && !e.pair.dead ? e.pair : null;
    this.shake(8, 0.5);
    // (1.72) the War Drum: bosses come in pairs. The first of the two to fall leaves a Silver chest, the other one the rest
    if (twin) {
      twin.pair = null;
      Chests.drop(this, SILVER, e.x - 10, e.y, 'drum');
      this.banner(`${e.def.name} defeated!`, '#7af08a', true, 'Its twin is still standing');
      this.bossBar(twin);
      return;
    }
    // (1.72) one of three cards: a chest, an upgrade or a skill (not after the last boss: the run is won then)
    const pick = !lord && !this.storyRun;
    this.banner(`${e.def.name} defeated!`, '#7af08a', true, pick ? 'Pick your reward: one of three cards' : '');
    if (pick) { this.player.skillPicks++; this.bossSeen = (this.bossSeen || 0) + 1; }
    // (1.72) all their gear is in chests now; the Night Lord always leaves one, Gold or better
    if (lord) Chests.lord(this, e);
    if (Math.random() < 0.35) this.spawnPickup('egg', e.x + 10, e.y);
    this.addMats({ wood: 4, stone: 4, clay: 2, iron: 2 });
    for (let i = 0; i < 12; i++) this.spawnPickup('coin', e.x + rand(-20, 20), e.y + rand(-14, 14), 3);
    for (let i = 0; i < 10; i++) this.spawnPickup('berry', e.x + rand(-20, 20), e.y + rand(-14, 14));
    if (Math.random() < 0.4 * this.player.stats.luck * (this.tierMult?.stone || 1)) this.spawnPickup('stone', e.x, e.y - 12, this.rollStone());
    if (this.boss === e) this.boss = null;
    this.ui.bossBar(null);
    const run = this.runId;
    if (this.infini) this.director.infBossDown(e); // Starseeds; the Night Lord wins the Depth (1.36)
    if (!lord) return;
    if (artOn(this, 'moon') && !this.moonWon) { // (1.72) the Second Moon: won, and the run goes on for a while
      const sec = artK(this, 'moon');
      this.moonWon = true; this.moonEnd = this.time + sec;
      setTimeout(() => { if (this.mode === 'world' && this.runId === run && this.moonEnd) { this.banner('The second moon rises!', '#ffb0e0', true, `${sec} more seconds. Every elite drops a chest`); Audio.play('starfall'); } }, 1500);
      return;
    }
    this.runOver = true;
    setTimeout(() => this.mode === 'world' && this.runId === run && this.winRun(), 1500);
  }
  // The Second Moon goes down (its time is up, or you fell): the run ends as the win it already was
  moonSets(wait) {
    if (this.runOver) return;
    const run = this.runId;
    this.moonEnd = 0; this.runOver = true;
    this.player.hp = Math.max(1, this.player.hp); this.player.iframes = 99;
    setTimeout(() => this.mode === 'world' && this.runId === run && this.winRun(), wait);
  }
  // The Night Lord is down. The first win at a gate's Lv 1 (North, South, East, West) finds a friend:
  // they come running up to you right here, before the end screen.
  winRun() {
    // nothing may sit over what comes next (cards, the bag, the pause menu)
    if (this.modal === 'pause') this.ui.closePause();
    else if (this.modal === 'bag') this.ui.closeBag();
    else if (this.modal) this.ui.closeModal();
    this.modal = null;
    // what is still on the ground comes along (the Night Lord's own drops land as the run ends)
    this.sweepGround();
    const id = FRIEND_AT_TIER[this.tier || 0];
    if (id && !Meta.isHeroUnlocked(id)) { // (a Lv 1 gate's first win; 1.26: not by the count of gates won, which old saves may have out of turn)
      this.clearEnemies();
      const run = this.runId;
      this.playScene(reunionScene(this, id)).then(() => { if (this.mode === 'world' && this.runId === run) this.victory(); });
    } else this.victory();
  }

  // ------------------------------------------------------------ helpers used by content
  spawnEnemy(type, x, y, opts) {
    const e = new Enemy(this, type, x, y, opts);
    Box.markSeen(opts?.wild || type, opts?.wild && this.mode === 'world' ? this.world.zoneAtPx(x, y) : null);
    if (!opts?.wild && this.mode === 'world') Box.meetFoe(type, this.world.zoneAtPx(x, y), this.tier || 0); // for the Survilection's Monsters tab
    if (opts?.wild && this.mode === 'world' && SPECIES[opts.wild]?.legend) Analytics.track('legend_met', { species: opts.wild, seconds: Math.round(this.time), gate: this.tier || 0 }); // (1.90) and 'catch' when it is freed
    this.enemies.push(e);
    return e;
  }
  sprite(name) { return SPR[name].frames[0]; }
  shake(a, t) { if (!this.settings.shake) return; this.shakeAmt = Math.max(this.shakeT > 0 ? this.shakeAmt : 0, a); this.shakeT = Math.max(this.shakeT, t); }
  // Banners are for the big moments only (a run starting, a boss arriving or falling, nightfall, the
  // final fight). Everything else in a run goes to the feed: small lines at the top-left that fade.
  banner(text, color, big = false, sub = '') { this.ui.banner(text, color, big, sub); }
  feed(text, color) { this.ui.feed(text, color); }
  // Medals just won and achievement tiers just reached: a banner for the first, toasts for the rest
  // (just toasts over a town page, where banners don't show)
  checkNews() {
    if (this.mode === 'town') {
      // buildings finish in town (never mid-run), and training spots roll for skill grades
      const built = Meta.settleBuildings(), research = Shrine.settle();
      for (const id of built) Box.news.push({ kind: 'built', id });
      if (research) Box.news.push({ kind: 'research', level: research });
      Box.settleTrainingSkills();
      if ((built.length || research) && this.ui.screen !== 'town') this.ui.rerender(); // the open page shows the new level
      if (built.length) { this.ui.builtNow(built); this.townBuilt(built); } // (1.75) an open talk or window too, and the new look in town
    }
    const achv = checkAchievements();
    if (achv.some((a) => a.name !== 'Skyfall Shards')) { if (this.mode === 'town') this.ui.tip('achv'); else this.achvTip = true; } // told in town
    // goals done (not in the middle of a story scene: they wait for it to end)
    const goals = this.scene ? [] : Goals.check();
    if (goals.length && this.mode === 'town') this.ui.tip('goals');
    if (Box.news.some((n) => n.medal && hasCards(n.species))) { if (this.mode === 'town') this.ui.tip('cards'); else this.cardTip = true; } // told in town
    const out = [...Box.news.splice(0).map((n) => this.newsLine(n)).filter(Boolean),
      ...goals.map((gl) => ({ title: `Goal done: ${gl.text}`, sub: 'Claim its reward on the Goals page in town', color: '#9af08a' })),
      ...achv.map((a) => ({ title: a.name === 'Skyfall Shards' ? `+${a.pay} Skyfall Shards!` : `Achievement: ${a.name}!`, sub: `${a.desc} · +${a.pay} Skyfall Shards`, color: '#c8a8ff' }))];
    if (!out.length) return;
    const page = this.mode !== 'world' || this.modal;
    if (this.mode === 'world' || this.mode === 'house') out.forEach((n) => this.feed(n.title, n.color)); // the details wait for town
    else out.forEach((n, i) => (i === 0 && !page ? this.banner(n.title, n.color, false, n.sub) : this.toast(`${T(n.title)} ${T(n.sub)}`)));
    Audio.play('levelup');
  }
  // One Box.news entry as a { title, sub, color } line
  newsLine(n) {
    if (n.medal && hasCards(n.species)) return { title: `New card: ${MEDALS[n.medal].name} ${SPECIES[n.species].name}!`, sub: `You won its ${MEDALS[n.medal].name} medal. See the card in the Survilection`, color: MEDALS[n.medal].color };
    if (n.medal) return { title: `${MEDALS[n.medal].name} medal: ${SPECIES[n.species].name}!`, sub: `You ${MEDALS[n.medal].desc}`, color: MEDALS[n.medal].color };
    if (n.kind === 'built') return { title: `${BUILDINGS[n.id].name} is now Lv ${Meta.buildingLevel(n.id)}!`, sub: BUILDINGS[n.id].levelText(Meta.buildingLevel(n.id)), color: '#ffe07a' };
    if (n.kind === 'research') return { title: `Research done: tier odds level ${n.level}!`, sub: 'New catches and eggs roll better skills', color: '#c8a8ff' };
    if (n.kind === 'trainSkill') {
      const m = Box.get(n.monId);
      if (!m) return null;
      const k = n.skill, skill = k.k === 'u' ? SPECIES[k.sp].unique.name : PASSIVES[k.id].name;
      return { title: `Training paid off: ${m.nick || SPECIES[m.species].name}'s ${skill} is now ${TIERS[n.to]}!`, sub: 'Hard work at the Ranch raised a skill grade', color: '#ffd84a' };
    }
    return null;
  }
  toast(text) { if (this.mode === 'world' || this.mode === 'house') this.ui.feed(text); else this.ui.toast(text); }
  bossBar(e) { this.boss = e; this.ui.bossBar(e); }

  // ------------------------------------------------------------ camera
  snapCamera() {
    const P = this.player;
    this.cam.x = P.x - this.view.w / 2; this.cam.y = P.y - 8 - this.view.h / 2;
    this.clampCamera();
  }
  followCamera(dt) {
    const P = this.player;
    // on the road to Hearthvale the camera looks a little ahead, down the road
    const tx = P.x - this.view.w / 2, ty = P.y - 8 + (this.storyRun && !this.road?.fight && this.mode === 'world' ? 28 : 0) - this.view.h / 2;
    const k = 1 - Math.exp(-10 * dt);
    this.cam.x += (tx - this.cam.x) * k; this.cam.y += (ty - this.cam.y) * k;
    this.clampCamera();
  }
  clampCamera() {
    const map = this.mode === 'town' ? this.town : this.world;
    if (map.infinite) return; // the wild goes on in every direction
    this.cam.x = clamp(this.cam.x, 0, Math.max(0, map.pw - this.view.w));
    this.cam.y = clamp(this.cam.y, 0, Math.max(0, map.ph - this.view.h));
  }
  renderCam() {
    // Snap the camera's offset from the hero rather than the camera itself: the hero then holds
    // still on screen while the world scrolls, instead of shivering a pixel as both round separately.
    const P = this.player, onHero = P && this.mode !== 'title';
    let x = onHero ? snap(P.x) + snap(this.cam.x - P.x) : snap(this.cam.x);
    let y = onHero ? snap(P.y) + snap(this.cam.y - P.y) : snap(this.cam.y);
    if (this.shakeT > 0 && !this.modal) { x += Math.round(rand(-this.shakeAmt, this.shakeAmt)); y += Math.round(rand(-this.shakeAmt, this.shakeAmt)); }
    return { x, y };
  }
  // the same spot for something placed inside #ui, which a computer draws bigger (1.67)
  worldToUi(x, y) {
    const p = this.worldToScreen(x, y), k = this.uiK || 1;
    return k === 1 ? p : { x: p.x / k, y: p.y / k };
  }
  worldToScreen(x, y) {
    if (this.mode === 'house' || (this.mode === 'town' && this.townRoom)) { const z = (this.townRoom && this.roomZoom) || 1; return { x: (x + this.roomOff.x) * z * this.view.scale, y: (y + this.roomOff.y) * z * this.view.scale }; }
    return { x: (x - this.cam.x) * this.view.scale, y: (y - this.cam.y) * this.view.scale };
  }

  // ------------------------------------------------------------ render
  render() {
    const ctx = this.ctx;
    ctx.setTransform(WS, 0, 0, WS, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (this.mode === 'house') this.renderHouse();
    else if (this.mode === 'town') this.renderTown();
    else if (this.mode === 'td') this.renderTD();
    else if (this.mode === 'boot') { ctx.fillStyle = '#1a1218'; ctx.fillRect(0, 0, this.view.w, this.view.h); }
    else this.renderWorld();
  }

  renderWorld() {
    const ctx = this.ctx, V = this.view;
    if (this.freeing?.snap) { this.drawFreeing(ctx); return; }
    const cam = this.renderCam();
    const playing = this.mode === 'world' || (this.mode === 'end' && this.player);
    ctx.fillStyle = '#245f2b'; ctx.fillRect(0, 0, V.w, V.h);
    const fadeK = this.landFade != null && this.mode === 'world' ? Math.min(1, this.landFade) : this.landFade != null ? 1 : null; // (1.84) the rare land turning
    if (fadeK != null && this.tileGround) this.tileGround.oldA = 1 - fadeK;
    this.tileGround?.draw(ctx, cam, V);

    if (playing) {
      this.drawZones(ctx, cam);
      this.fx?.draw?.(ctx, cam);
      this.drawNodeGlows(ctx, cam);
      this.drawPickups(ctx, cam);
      for (const w of this.player.weapons) if (WEAPONS[w.id].draw && w.id === 'thornaura') WEAPONS[w.id].draw(ctx, this, w, cam);
    }
    // y-sorted scene
    const list = [];
    const P = playing ? this.player : null;
    const bosses = []; // (1.84) drawn over the crowd, and their outline over the effects and the night
    for (const o of this.world.objects) {
      const s = SPR[o.spr];
      let a = 1;
      if (fadeK != null && (o.was || o.isNew)) { // (1.84) the new picture comes in over the old one, then the old one goes
        const w = o.was && fadeK < 1 && SPR[o.was];
        if (w) { const l = o.x - w.ax, t = o.y - w.ay; if (l < cam.x + V.w && l + w.w > cam.x && t < cam.y + V.h && t + w.h > cam.y) list.push({ y: o.sortY, o: { was: true }, left: l, top: t, s: w, a: Math.min(1, 2 - 2 * fadeK) }); }
        a = Math.min(1, 2 * fadeK);
      }
      if (!s) continue; // (1.65) a thing without a picture is left out, instead of stopping the whole frame
      const left = o.topLeft ? o.x : o.x - s.ax;
      const top = o.topLeft ? o.y : o.y - s.ay;
      if (left > cam.x + V.w || left + s.w < cam.x || top > cam.y + V.h || top + s.h < cam.y) continue;
      list.push({ y: o.sortY, o, left, top, s, a });
    }
    if (playing) {
      for (const e of this.enemies) {
        if (this.freeing) continue; // (only the one breaking free, drawn on its own)
        if (e.x < cam.x - 60 || e.x > cam.x + V.w + 60 || e.y < cam.y - 40 || e.y > cam.y + V.h + 80) continue;
        if (e.boss) { if (!e.hidden) bosses.push(e); continue; }
        list.push({ y: e.y, e });
      }
      const F = this.freeing;
      for (const p of P.pets) if (!F || Math.abs(p.x - F.x) > 24 || Math.abs(p.y - F.y) > 22) list.push({ y: p.y, pet: p });
      list.push({ y: P.y, player: P });
      for (const a of this.sceneActors || []) list.push({ y: a.y, actor: a });
      if (this.storyRun && this.world.story) this.drawStoryRoad(ctx, cam, list);
    }
    list.sort((a, b) => a.y - b.y);
    // (1.59, the owner's ask) the hero stays on top of attacks, effects and mines: drawn once more after them, unless a tree,
    // house or other thing stands in front of them (then they stay behind it, and a tree still goes see-through)
    const hb = P && { l: P.x - 9, r: P.x + 9, t: P.y - 28, b: P.y + 1 };
    let heroDrawn = false, heroBehind = false;
    for (const it of list) {
      if (it.actor) { this.drawSceneActor(ctx, it.actor, cam, this.realTime || 0); continue; }
      if (it.draw) { it.draw(); continue; }
      if (it.o) {
        let alpha = 1;
        if (P && it.o.fade && P.y < it.o.sortY - 1 && P.y > it.top + 6 && P.x > it.left + 3 && P.x < it.left + it.s.w - 3) alpha = 0.55;
        ctx.globalAlpha = alpha * it.a;
        ctx.drawImage(it.s.frames[0], snap(it.left - cam.x), snap(it.top - cam.y), it.s.w, it.s.h);
        ctx.globalAlpha = 1;
        if (it.o.house && !it.o.house.looted && playing) this.drawHouseMarker(ctx, it.o.house, cam);
        if (heroDrawn && !it.o.node && it.left < hb.r && it.left + it.s.w > hb.l && it.top < hb.b && it.top + it.s.h > hb.t) heroBehind = true;
      } else if (it.e) it.e.draw(ctx, cam, this.time);
      else if (it.pet) it.pet.draw(ctx, cam);
      else if (it.player) { it.player.draw(ctx, cam); heroDrawn = true; }
    }
    if (playing) {
      for (const b of bosses) { b.drawAura(ctx, cam, this.time); b.draw(ctx, cam, this.time); }
      if (!this.freeing) { // (1.77: no attacks or falling monsters over your first one breaking free)
        this.drawProjectiles(ctx, cam);
        for (const w of this.player.weapons) if (WEAPONS[w.id].draw && w.id !== 'thornaura') WEAPONS[w.id].draw(ctx, this, w, cam);
        this.drawEffects(ctx, cam);
        this.particles.draw(ctx, cam);
      }
      if (heroDrawn && (!heroBehind || this.crowdK > 0.5)) P.draw(ctx, cam, true); // (1.84: in a thick crowd always)
      P.drawHpBar(ctx, cam);
      this.renderLighting(cam, bosses);
      this.drawNodeBadges(ctx, cam);
      if (this.freeing) { this.drawFreeing(ctx, cam); return; }
      this.particles.drawNumbers(ctx, cam, P);
      for (const b of bosses) b.drawMark(ctx, cam, this.time);
      if (heroDrawn && bosses.some((b) => Math.abs(b.x - P.x) < 60 && b.y > P.y - 70 && b.y < P.y + 90)) { P.draw(ctx, cam, true); P.drawHpBar(ctx, cam); } // (a boss on top of the hero never hides them)
      if (this.crowdK > 0) P.drawMark(ctx, cam, this.crowdK);
      this.drawEdgeArrows(ctx, cam);
    }
  }

  // (1.42) The mines (gathering spots) stand out in a busy fight. Under each, a soft glow of its material's
  // colour pulses on the ground (under the monsters, so it hides nothing); above each, a badge with the
  // material bobs, drawn over the fight and the night, and its rim fills while you stand there.
  drawNodeGlows(ctx, cam) {
    const V = this.view;
    for (const o of this.world.nodes) {
      const x = o.x - cam.x, y = o.y - 3 - cam.y;
      if (x < -40 || x > V.w + 40 || y < -20 || y > V.h + 20) continue;
      const col = MATERIALS[o.node.kind].col, p = 0.5 + 0.5 * Math.sin(this.time * 2.4 + o.x * 0.05);
      ctx.fillStyle = ctx.strokeStyle = col; ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.2 + 0.14 * p;
      ctx.beginPath(); ctx.ellipse(x, y, 19, 8, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.5 + 0.35 * p;
      ctx.beginPath(); ctx.ellipse(x, y, 19 + p * 2, 8 + p, 0, 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  drawNodeBadges(ctx, cam) {
    const V = this.view, r = 10, P = this.player;
    for (const o of this.world.nodes) {
      // (1.59) with the hero standing at the mine, its badge floats up above the hero's head instead of over it
      const s = SPR[o.spr], base = o.y - (s ? s.h : 24) - r - 3, heroTop = P ? P.y - 29 : 0;
      const want = P && dist2(P.x, P.y, o.x, o.y - 2) < 26 * 26 ? Math.max(0, base + r + 5 - heroTop) : 0;
      o.lift = (o.lift || 0) + (want - (o.lift || 0)) * 0.25;
      const x = snap(o.x - cam.x), y = Math.round(base - o.lift + Math.sin(this.time * 3 + o.x) * 1.5) - cam.y;
      if (x < -r || x > V.w + r || y < -r || y > V.h + r) continue;
      // and see-through while it would cover the hero (or their health bar) from another side
      const hx = P ? P.x - cam.x : -999, hy = P ? P.y - cam.y : -999, over = Math.abs(hx - x) < r + 10 && y + r + 4 > hy - 29 && y - r - 1 < hy + 7;
      const a = over ? 0.35 : 1;
      ctx.globalAlpha = a;
      const M = MATERIALS[o.node.kind], art = ICON_ART[M.icon];
      ctx.fillStyle = '#2b1d24'; // a little point down to the mine
      ctx.beginPath(); ctx.moveTo(x - 4, y + r - 1); ctx.lineTo(x + 4, y + r - 1); ctx.lineTo(x, y + r + 4); ctx.fill();
      ctx.globalAlpha = 0.92 * a; ctx.beginPath(); ctx.arc(x, y, r + 1, 0, TAU); ctx.fill(); ctx.globalAlpha = a;
      ctx.strokeStyle = M.col; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
      if (art) ctx.drawImage(art.img, Math.round(x - art.w / 2), Math.round(y - art.h / 2), art.w, art.h);
      if (o.node.t > 0) {
        ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(x, y, r + 0.5, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, o.node.t / (GATHER_TIME * this.gatherTime()))); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }
  drawHouseMarker(ctx, h, cam) {
    const x = snap(h.doorX - cam.x), y = Math.round(h.doorY - 44 + Math.sin(this.time * 3 + h.id) * 2) - cam.y;
    if (h.visited) return;
    ctx.fillStyle = '#2b1d24'; ctx.fillRect(x - 3, y - 1, 7, 10);
    ctx.fillStyle = '#ffd84a'; ctx.fillRect(x - 2, y, 5, 5); ctx.fillRect(x - 2, y + 6, 5, 2);
    ctx.fillStyle = '#fff6c8'; ctx.fillRect(x - 1, y + 1, 2, 2);
  }

  // How far along the 25 minute timeline of waves, bosses and monster scaling this run is.
  get stage() { return this.time * PACE; }
  // Time of day, in the old 25 minute day: the longest run goes from morning to full night.
  get dayMinute() {
    if (this.infini) return 25; // (Infiniwild: always night)
    let t = this.time;
    if (artOn(this, 'hourglass')) t *= 2; // (1.72) the Cracked Hourglass and the Candle Stub move the night
    if (artOn(this, 'candle')) t = Math.max(0, t - artK(this, 'candle'));
    return (t / RUN_LENGTH) * 25;
  }

  nightLevels() {
    const m = this.dayMinute;
    const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    return { sunset: ss(11, 16, m), night: ss(16, 21, m) };
  }
  // The Blight grows with the dark: weaker in daylight, as strong as it was written at sunset, much
  // stronger at night (full night from about 6:40 of the 8 minute run). hp is for monsters as they
  // appear; dmg and speed count all the time, so a monster from the afternoon hits harder once night
  // falls. Bosses feel half of it (Enemy). Wild survivalmons aren't the Blight: they stay the same.
  darkness() {
    const { sunset, night } = this.nightLevels();
    return { sunset, night, hp: 0.93 + 0.07 * sunset + 0.3 * night, dmg: 0.9 + 0.1 * sunset + 0.4 * night, speed: 1 + 0.12 * night };
  }
  // A banner when the sun starts to set and another when night is complete
  darkNews() {
    const d = this.dark;
    if (this.darkStep < 1 && d.sunset > 0.02) {
      this.darkStep = 1;
      this.feed('The sun is setting: monsters grow stronger', '#ffb070');
      this.ui.tip('sunset');
    } else if (this.darkStep < 2 && d.night > 0.98) {
      this.darkStep = 2;
      this.banner('Night has fallen!', '#c49aff', true, 'The Blight is at full strength');
      this.shake(4, 0.4);
    }
  }
  // A small arrow at the edge of the screen points to each wild survivalmon and boss out of view, and (1.82) a badge to rare drops
  drawEdgeArrows(ctx, cam) {
    if (this.mode !== 'world') return;
    this.drawDropArrows(ctx, cam);
    const V = this.view, top = 18, m = 10;
    for (const e of this.enemies) {
      if (e.dead || !(e.wild || e.boss || e.mimic)) continue;
      const sx = e.x - cam.x, sy = e.y - 10 - cam.y;
      if (sx > 0 && sx < V.w && sy > top && sy < V.h) continue;
      const cx = V.w / 2, cy = V.h / 2, dx = sx - cx, dy = sy - cy;
      const k = Math.min((V.w / 2 - m) / Math.abs(dx || 1e-6), (V.h / 2 - m - top / 2) / Math.abs(dy || 1e-6));
      const ax = cx + dx * k, ay = cy + dy * k + (dy < 0 ? top / 2 : 0), a = Math.atan2(dy, dx);
      const pulse = 1 + Math.sin(this.realTime * 6) * 0.15;
      ctx.save(); ctx.translate(Math.round(ax), Math.round(ay)); ctx.rotate(a); ctx.scale(pulse, pulse);
      ctx.fillStyle = '#0e1a1d'; ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-5, -6); ctx.lineTo(-5, 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = e.boss ? '#ff5a4a' : e.mimic ? '#ffd84a' : e.corrupted ? '#c8a0ff' : '#5ae8ff';
      ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(-3, -4); ctx.lineTo(-3, 4); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  renderLighting(cam, bosses = []) {
    const { sunset, night } = this.nightLevels();
    const haze = this.tierMult?.haze || 0; // past the newer gates the Blight hangs in the air as a purple haze
    if (sunset < 0.01 && !haze) return;
    const L = this.lightCtx, V = this.view;
    const lerp3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    let c = lerp3([255, 255, 255], [120, 80, 170], haze);
    c = lerp3(c, [255, 190, 140], sunset * (1 - haze));
    c = lerp3(c, NIGHT.tint, night);
    // (1.65) the rare land shows its full colours at any hour: no sunset, night or haze inside (only to look at: monsters
    // are as strong there as the hour makes them)
    const au = this.aurora || 0;
    if (au >= 1) return;
    if (au) c = lerp3(c, [255, 255, 255], au);
    L.setTransform(WS / LIGHT_Q, 0, 0, WS / LIGHT_Q, 0, 0);
    L.imageSmoothingEnabled = true; L.globalAlpha = 1;
    L.fillStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
    L.fillRect(0, 0, V.w, V.h);
    const k = Math.max(sunset * 0.4, night, haze * 1.5) * (1 - au);
    const light = (x, y, r, a = 1, warm = false) => {
      const sx = x - cam.x, sy = y - cam.y;
      if (sx < -r || sy < -r || sx > V.w + r || sy > V.h + r) return;
      L.globalAlpha = Math.max(0, Math.min(1, a * k));
      L.drawImage(glowSpot(warm), sx - r, sy - r, r * 2, r * 2);
    };
    const P = this.player;
    light(P.x, P.y - 8, 90, 0.95);
    for (const b of bosses) light(b.x, b.y - 16, 70, 0.8); // (1.84) a boss is never lost in the dark
    for (const l of this.world.lights) light(l.x, l.y, l.r * 1.6, 1, true);
    for (const o of this.world.nodes) light(o.x, o.y - 10, 44, 0.8); // the mines show in the dark (1.42)
    for (const p of this.projectiles) if (p.glow) light(p.x, p.y - p.z, 26, 0.8, true);
    for (const k of this.pickups) if (k.kind === 'gear' || k.kind === 'tchest' || k.kind === 'egg' || k.kind === 'stone') light(k.x, k.y - 12, 36, 0.85, true);
    for (const z of this.zones) if (z.glow) light(z.x, z.y, z.r * 1.8, 0.7, true);
    for (const e of this.effects) if (e.type === 'explosion' || e.type === 'zap') light(e.x ?? (e.pts && e.pts[e.pts.length - 1][0]), e.y ?? (e.pts && e.pts[e.pts.length - 1][1]), 60, 1 - e.age / e.maxLife, true);
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'multiply'; ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.lightCv, 0, 0, this.lightCv.width * LIGHT_Q, this.lightCv.height * LIGHT_Q);
    ctx.restore();
  }

  renderHouse() {
    const ctx = this.ctx, room = this.room, P = this.player;
    ctx.fillStyle = '#140c10'; ctx.fillRect(0, 0, this.view.w, this.view.h);
    // A town room needs its height plus the door mat and the Leave sign under it (FOOT). One a little
    // too big for the screen is drawn a little smaller (down to 70%), so all of it shows; anything
    // bigger than that scrolls with the hero, as a house in the wild does.
    const FOOT = this.townRoom ? 30 : 0;
    const fit = this.townRoom ? Math.min(1, (this.view.h - 4) / (room.ph + FOOT), (this.view.w - 8) / room.pw) : 1;
    const z = fit >= 0.7 ? fit : 1;
    this.roomZoom = z;
    ctx.save();
    if (z !== 1) ctx.scale(z, z);
    const V = { w: this.view.w / z, h: this.view.h / z };
    let ox = Math.floor((V.w - room.pw) / 2), oy = Math.floor((V.h - room.ph - FOOT) / 2) + (FOOT ? 4 : 0);
    if (room.pw > V.w) ox = Math.round(clamp(V.w / 2 - P.x, V.w - room.pw, 0));
    if (room.ph + FOOT > V.h) oy = Math.round(clamp(V.h / 2 - P.y, V.h - room.ph - FOOT, 0));
    this.roomOff = { x: ox, y: oy };
    const cam = { x: -ox, y: -oy };
    ctx.drawImage(room.canvas, ox, oy, room.pw, room.ph);
    const list = room.furniture.filter((f) => !(f.type === 'gold' && f.opened)).map((f) => ({ y: f.flat ? -1e4 : f.y + f.h, f }));
    list.push({ y: P.y, player: P });
    for (const p of P.pets) list.push({ y: p.y, pet: p });
    for (const n of room.npcs || []) list.push({ y: n.y, npc: n });
    list.sort((a, b) => a.y - b.y);
    for (const it of list) {
      if (it.npc) {
        const n = it.npc, a = NPC_ART[n.id];
        ctx.fillStyle = 'rgba(20,10,10,0.25)'; ctx.beginPath(); ctx.ellipse(n.x + ox, n.y + oy, 7, 2.5, 0, 0, TAU); ctx.fill();
        if (a) drawNpcArt(ctx, a, n.x + ox, n.y + oy, n.dir, this.realTime + (n.seed || 0), false);
      } else if (it.f) {
        const f = it.f;
        let name = f.spr;
        if (f.opened) {
          if (f.type === 'chest') name = `${f.spr}_open`;
          else if (f.type === 'crate') name = 'crate_open';
          else if (f.type === 'barrel') name = 'barrel_open';
          else if (f.type === 'pot') name = 'pot_broken';
        }
        const s = SPR[name];
        const yOff = name === 'pot_broken' ? s.h - SPR.pot.h : 0;
        if (f.opened && (f.type === 'bookshelf' || f.type === 'cupboard' || f.type === 'altar')) ctx.globalAlpha = 0.8;
        ctx.drawImage(s.frames[0], f.x + ox, f.y + oy + yOff, s.w, s.h);
        ctx.globalAlpha = 1;
        if (name === 'tp_portal') drawPortalGlow(ctx, f.x + ox + 29, f.y + oy + 56, this.realTime, true); // (1.24) the Starfall Tower's portal
        if (f.container && !f.opened && Math.floor(this.realTime * 3 + f.x) % 4 === 0) {
          ctx.fillStyle = '#fff6c8';
          const sx = f.x + ox + ((f.x * 7 + Math.floor(this.realTime * 3)) % Math.max(1, f.w)), sy = f.y + oy + 2;
          ctx.fillRect(sx, sy, 1, 1); ctx.fillRect(sx - 1, sy + 1, 3, 1); ctx.fillRect(sx, sy + 2, 1, 1);
        }
      } else if (it.player) it.player.draw(ctx, cam);
      else if (it.pet) it.pet.draw(ctx, cam);
    }
    this.drawEffects(ctx, cam);
    this.particles.draw(ctx, cam);
    if (room.dark) this.drawCellarDark(ctx, room, ox, oy);
    this.particles.drawNumbers(ctx, cam);
    ctx.restore();
  }
  // A basement is dark: light round the hero, the torches on the wall and the candles
  drawCellarDark(ctx, room, ox, oy) {
    const V = this.view, P = this.player;
    const c = this.darkCv || (this.darkCv = document.createElement('canvas'));
    const w = Math.ceil(V.w), h = Math.ceil(V.h);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext('2d');
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(8,4,14,0.78)'; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, a) => {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(0.55, `rgba(0,0,0,${a * 0.7})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    };
    const flick = 1 + Math.sin(this.realTime * 9) * 0.04;
    hole(P.x + ox, P.y - 8 + oy, 84, 1);
    for (const x of room.torches) hole(x + ox, 18 + oy, 58 * flick, 0.95);
    for (const f of room.furniture) if (f.spr === 'candles') hole(f.x + f.w / 2 + ox, f.y + oy, 40 * flick, 0.85);
    ctx.drawImage(c, 0, 0, w, h);
  }
}

Object.assign(Game.prototype, Combat, Pickups, TownMode, SceneMode, StoryRoad, FirstFight, Freeing, TDMode);
export { HEROES, TAU };

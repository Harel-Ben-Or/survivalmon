// (1.37) A run you leave before it ends waits for you. While you play, the run is written down every few seconds
// and whenever the app goes to the background (Game.saveOnHide); if the app is then closed, the next time you
// open the game you can continue it where you were (Game.startRun with { resume }), or start over: the run is put
// back quietly and ended at once as End run would (UI.runWaitAct), so everything it earned comes home (the owner,
// Dec 12: "Keep everything in a run").
// Kept per player (Profiles.key('run')) and on this device only: the cloud save doesn't carry a run in progress.
// What comes back: the same map (from its seed, with what you gathered and searched), the clock, the hero's levels,
// cards, weapons and picks still to make, the team with its HP and skill-up cards, the mon weapons, the ultimate's
// meter, the bosses still alive (with the health they had) and everything lying on the ground. The monsters around
// you don't: the field fills up again in a few seconds.
import { Profiles } from './profiles.js';
import { Box } from './collection.js';
import { mwTake, mwRefresh } from './monweapons.js';
import { gateName } from '../content/gates.js';

const VERSION = 1;
const key = () => Profiles.key('run');
const read = () => { try { const s = JSON.parse(localStorage.getItem(key()) || 'null'); return s && s.v === VERSION ? s : null; } catch { return null; } };
const r2 = (n) => Math.round(n * 100) / 100;
const minus = (a = {}, b = {}) => { const o = {}; for (const [k, v] of Object.entries(a)) if (typeof v === 'number' && v - (b[k] || 0)) o[k] = v - (b[k] || 0); return o; };
const plus = (a, d = {}) => { for (const [k, v] of Object.entries(d)) a[k] = (a[k] || 0) + v; return a; };
const now = () => performance.now() / 1000;

// (1.55) a survivalmon in the run you left open can't start training at the Ranch (it's still out on that run)
Box.inWaitingRun = (id) => !!read()?.pets?.some((p) => p.id === id);

export const RunSave = {
  has() { return !!read(); },
  peek() { return read(); },
  clear() { try { localStorage.removeItem(key()); } catch { /* ignore */ } },
  // a run worth keeping: in the wild or in a house, not the story's road, not over yet
  live(g) { return (g.mode === 'world' || g.mode === 'house') && !g.storyRun && !g.runOver && !!g.player && g.world; },
  write(g) {
    if (!this.live(g)) return false;
    try { localStorage.setItem(key(), JSON.stringify(this.snapshot(g))); return true; } catch { return false; }
  },

  snapshot(g) {
    const P = g.player, inHouse = g.mode === 'house';
    // the houses with something opened: which of their containers (and their basement's), by place in the list
    const rooms = [];
    for (const c of g.world.chunks.values()) for (const h of c.houses) {
      const up = h.interior;
      if (!up) continue;
      const o = up.containers.map((k, i) => (k.opened ? i : -1)).filter((i) => i >= 0);
      const b = up.cellar ? up.cellar.containers.map((k, i) => (k.opened ? i : -1)).filter((i) => i >= 0) : null;
      if (o.length || b) rooms.push([h.id, o, b]);
    }
    const U = g.ult;
    return {
      v: VERSION, at: Date.now(), ver: window.SURVIVALMON_VERSION || '',
      hero: P.hero.id, seed: g.world.seed, used: g.world.usedState(), rooms,
      tier: g.tier || 0, infini: g.infini ? { ...g.infini } : null, runLength: g.runLength, time: g.time,
      blessing: { ...g.blessing }, boosts: g.boosts || {}, itemUses: g.itemUses || {}, rr: { ...g.rr },
      // (1.72) treasure chests, the boss cards on offer, the artifacts of this run
      chests: (g.chests || []).map((c) => ({ ...c })), upBonus: g.upBonus || 0, bossSeen: g.bossSeen || 0, bossPick: g.bossPick || null,
      art: g.art || {}, artUsed: g.artUsed || {}, moon: g.moonWon ? r2(g.moonEnd || 0.01) : 0,
      runStats: g.runStats, darkStep: g.darkStep || 0, finalStand: !!g.finalStand, monPool: g.monPool || 0, evolveTier: g.evolveTier || 0,
      // what the run's cards added (the town's part is worked out again on continuing: an upgrade bought meanwhile counts)
      typeAdd: Object.fromEntries(Object.entries(g.typeUp || {}).map(([t, u]) => [t, { dmg: u.dmg - (g.heroBonus?.types?.[t] || 0), n: u.n, jumps: u.jumps || 0, eff: u.eff || 0 }])),
      passUp: g.passUp ? { ...g.passUp } : null, teamAdd: minus(g.team, g.teamStart),
      power: g.power ? g.power.n || 0 : 0, ult: U ? r2(U.m || 0) : 0,
      mw: g.mw ? g.mw.owned.map((o) => [o.id, o.lv]) : null,
      dir: (({ eventIdx, eliteT, catchT, wildDue, finalBoss, nightSeen, packT, witchT, acc }) => ({ eventIdx, eliteT, catchT, wildDue: !!wildDue, finalBoss: !!finalBoss, nightSeen, packT, witchT, acc }))(g.director),
      P: {
        x: r2(inHouse ? P.worldX : P.x), y: r2(inHouse ? P.worldY : P.y),
        level: P.level, xp: P.xp, xpNext: P.xpNext, pendingLevels: P.pendingLevels || 0, bonusPicks: P.bonusPicks || 0, skillPicks: P.skillPicks || 0,
        teamPicks: P.teamPicks || 0, houseBonus: P.houseBonus || 0, evolvePicks: P.evolvePicks || 0,
        cards: minus(P.bonus, P.baseBonus), treeCardN: P.treeCardN || null, rerolls: P.rerolls || 0,
        main: P.main ? { level: P.main.level, path: [...(P.main.path || [])] } : null,
        weapons: P.weapons.map((w) => [w.id, w.level]),
        hp: r2(P.hp), coins: r2(P.coins), kills: P.kills, spirit: r2(P.spirit), shards: P.shards || 0, mats: { ...P.mats },
        caught: [...P.caught], caughtMons: [...(P.caughtMons || [])], reviveUsed: !!P.reviveUsed,
        berries: P.berries || 0, teamNext: P.teamNext, teamLevel: P.teamLevel || 0,
      },
      pets: P.pets.map((p) => ({ id: p.mon.id, hp: p.fainted ? 0 : r2(p.hp / p.maxHp), boost: [...p.boost].map(([s, n]) => [p.mon.skills.indexOf(s), n]).filter(([i]) => i >= 0) })),
      petLv: [...(g.runStart?.petLv || [])],
      bosses: g.enemies.filter((e) => e.boss && !e.dead).map((e) => [e.type, r2(e.hp / e.maxHp), e.drumK || 1, e.pair && !e.pair.dead ? 1 : 0]),
      ground: g.pickups.filter((k) => !k.taken).map((k) => [k.kind, Math.round(k.x), Math.round(k.y), k.value]),
      // for the "Continue your run?" box
      sum: { where: g.infini ? `Infiniwild Depth ${g.infini.depth}` : gateName(g.tier || 0), time: g.time, kills: P.kills, coins: Math.floor(P.coins), level: P.level },
    };
  },

  // Game.startRun built a fresh run for the same hero; this puts the saved one back into it
  apply(g, s) {
    const P = g.player;
    g.time = s.time; g.runLength = s.runLength || g.runLength;
    Object.assign(g.blessing, s.blessing || {});
    g.boosts = s.boosts || {}; g.itemUses = s.itemUses || {}; g.rr = { ...g.rr, ...(s.rr || {}) };
    // (1.72) a run left in an older version comes back with a Wood chest and its boss cards worked out from the clock
    if (s.chests) g.chests = s.chests.map((c) => ({ ...c }));
    g.upBonus = s.upBonus || 0; g.bossPick = s.bossPick || null; g.artUsed = s.artUsed || {};
    g.bossSeen = s.bossSeen ?? Math.max(s.P?.skillPicks || 0, s.time < 240 ? 1 : s.time < 360 ? 2 : 3);
    if (s.moon) { g.moonWon = true; g.moonEnd = s.moon; }
    if (s.runStats) g.runStats = { ...g.runStats, ...s.runStats };
    g.darkStep = s.darkStep || 0; g.dark = g.darkness(); g.finalStand = !!s.finalStand;
    g.monPool = s.monPool || 0; g.evolveTier = s.evolveTier || 0;
    for (const [t, a] of Object.entries(s.typeAdd || {})) { const u = g.typeUp[t]; if (u) { u.dmg += a.dmg || 0; u.n = a.n || 0; u.jumps = a.jumps || 0; u.eff = a.eff || 0; } }
    if (s.passUp) g.passUp = { ...s.passUp };
    plus(g.team, s.teamAdd);
    if (g.power) g.power.n = s.power || 0;
    Object.assign(g.director, s.dir || {});
    if (s.dir && !('wildDue' in s.dir)) { g.director.catchT = 0; g.director.wildDue = false; } // (1.65) a run left when wild survivalmons still came by the clock
    // the hero
    const Q = s.P;
    P.x = Q.x; P.y = Q.y;
    // the map: what was gathered and searched, and which land is where (before looking at what the hero stands on)
    g.world.restoreUsed(s.used);
    // (1.64) the lands were redrawn and made bigger, so a run left in an older version comes back on a new map: if
    // the hero would stand in a tree, a rock or water, step to the nearest open ground
    if (g.world && !g.world.walkable(P.x, P.y)) {
      find: for (let r = 1; r <= 40; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        const x = Q.x + i * 16, y = Q.y + j * 16;
        if (g.world.walkable(x, y)) { P.x = x; P.y = y; break find; }
      }
    }
    for (const k of ['level', 'xp', 'xpNext', 'pendingLevels', 'bonusPicks', 'skillPicks', 'teamPicks', 'houseBonus', 'evolvePicks', 'kills', 'shards', 'berries', 'teamNext', 'teamLevel', 'rerolls']) if (Q[k] != null) P[k] = Q[k];
    P.coins = Q.coins || 0; P.spirit = Q.spirit || 0; P.mats = { ...P.mats, ...(Q.mats || {}) };
    P.caught = Q.caught || []; P.caughtMons = Q.caughtMons || []; P.reviveUsed = !!Q.reviveUsed;
    if (Q.treeCardN) P.treeCardN = Q.treeCardN;
    plus(P.bonus, Q.cards);
    if (P.main && Q.main) { P.main.level = Q.main.level; P.main.path = Q.main.path || []; }
    for (const [id, lv] of Q.weapons || []) { const w = P.weapons.find((x) => x.id === id); if (w) w.level = lv; else P.addItem('weapon', id, lv); }
    // the team as it was in the run (its HP, its skill-up cards); one that's gone from the collection since stays out
    P.pets.length = 0;
    for (const q of s.pets || []) {
      const mon = Box.get(q.id);
      if (!mon) continue;
      Box.leaveTraining(q.id); // (1.55) back out on its run: it can't train at the same time (what it trained is paid first)
      const pet = g.addPet(mon, true);
      if (!pet) continue;
      for (const [i, n] of q.boost || []) { const sk = mon.skills[i]; if (sk) pet.boost.set(sk, n); }
      pet.refresh();
      pet.hp = pet.maxHp * Math.max(0, Math.min(1, q.hp)); pet.fainted = pet.hp <= 0; pet.faintT = pet.fainted ? 99 : 0;
      pet.x = P.x + (Math.random() * 20 - 10); pet.y = P.y + (Math.random() * 20 - 10);
    }
    if (s.petLv?.length) g.runStart = { petLv: new Map(s.petLv) };
    P.recompute(); g.applyTeamPassives();
    P.hp = Math.max(1, Math.min(P.stats.maxHp, Q.hp));
    // the mon weapons, level by level
    if (g.mw) { mwRefresh(g); for (const [id, lv] of s.mw || []) for (let i = 0; i < lv; i++) mwTake(g, id); }
    // the ultimate's meter (it fills with time too: Treefx's cap counts from U.from)
    const U = g.ult;
    if (U && s.ult) { U.m = Math.min(U.need, s.ult); U.from = now() - (U.wait * U.m) / U.need; }
    // the rooms that were searched
    g.world.savedRooms = new Map((s.rooms || []).map(([id, o, b]) => [id, { o, b }]));
    // what was lying on the ground
    for (let [kind, x, y, value] of s.ground || []) {
      if (kind === 'chest') { kind = 'tchest'; value = { t: value > 1 ? 2 : 0, land: null, from: 'elite' }; } // (from before 1.72)
      g.spawnPickup(kind, x, y, value);
      const k = g.pickups[g.pickups.length - 1]; if (k) { k.vx = 0; k.vy = 0; }
    }
    g.effects.length = 0;
  },
  // once the run is on screen: the bosses that were still up, with the health they had left
  bosses(g, s) {
    const twins = {};
    for (const [type, hp, k = 1, pair = 0] of s.bosses || []) {
      const b = g.director.trigger({ type: 'boss', enemy: type, solo: true });
      if (!b) continue;
      if (k < 1) b.maxHp *= k;
      b.drumK = k; b.hp = Math.max(1, b.maxHp * hp);
      if (pair) { if (twins[type]) { b.pair = twins[type]; twins[type].pair = b; } else twins[type] = b; }
    }
  },
  // a house's containers opened before the run was left (Game.enterHouse / the basement)
  openRoom(g, h, room, cellar) {
    const r = g.world.savedRooms?.get(h.id), list = r && (cellar ? r.b : r.o);
    if (!list) return;
    for (const i of list) if (room.containers[i]) room.containers[i].opened = true;
  },
};

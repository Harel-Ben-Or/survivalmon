// The ranking: every player's best results, kept in a small online table (Supabase) that all players
// read. Each save sends one row, its own: its game name, furthest gate, best run, Survilection count, Night
// Lord wins and its strongest survivalmon. A random id and secret per save (never the play-stats id)
// make sure only that save can change or remove its row: the table takes writes only through two
// database functions that check the secret (submit_rank, leave_rank; see README).
//
// Off unless the page settings hold the table's address and public key (window.SURVIVALMON_RANK in
// index.html), the game runs on the live site, and the player hasn't hidden themselves (settings.rank).
import { Profiles } from './profiles.js';
import { Meta } from './meta.js';
import { Box, monStats, monPower } from './collection.js';
import { DEX_IDS, SPECIES, FINAL_IDS, EVOLVED_IDS } from '../content/species.js';
import { PASSIVES } from '../content/skills.js';
import { GEAR_SETS, HERO_SETS } from '../content/gear.js';
import { CARD_MONS } from '../content/cards.js';
import { MEDAL_IDS } from './achievements.js';
import { cardLevel, MAX_LEVEL, ALL_CARDS } from './cardpacks.js';
import { armorPct } from './armor.js';
import { Infini } from './infini.js';
import { costume } from '../content/costumes.js';
import { boardName, rude } from '../core/names.js';

const CFG = globalThis.SURVIVALMON_RANK || {};
const KEY = Profiles.key('rank'); // this save's { id, secret, sent, leaving }
// only the real game sends scores (a test copy on a computer or the Claude link never does)
const LIVE = /\.github\.io$/i.test(location.hostname);

const hex = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('');
const int = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
function loadMe() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } }

// ------------------------------------------------------------ (1.23) the Hall of Fame's numbers
// The card score: a Collection card is worth its rarity's points times its frame level (Bronze 1 ...
// Rainbow 5); an achievement card is worth 2, a Master one 10.
export const CARD_PTS = { C: 1, U: 2, R: 3, E: 5, L: 8 };
const MEDAL_PTS = (k) => (k === 'master' ? 10 : 2);
export function cardScore() {
  let n = 0;
  for (const c of ALL_CARDS) n += (CARD_PTS[c.tier] || 0) * cardLevel(c.id); // (1.44) both series
  for (const sp of CARD_MONS) for (const k of MEDAL_IDS) if (Box.data.dex[sp]?.medals?.[k]) n += MEDAL_PTS(k);
  return n;
}
export const CARD_SCORE_MAX = ALL_CARDS.reduce((n, c) => n + (CARD_PTS[c.tier] || 0) * MAX_LEVEL, 0) + CARD_MONS.length * MEDAL_IDS.reduce((n, k) => n + MEDAL_PTS(k), 0);
// The hero's Power: the same sum as a survivalmon's (monPower), from the hero's stats as a run starts
// (gear, sets, Training Hall and the team's passives; never the run's own cards): Attack, Attack speed,
// crit chance, Max HP and armor.
export function heroPower(s) {
  const hit = s.might * 100 * (1 / s.cooldown) * (1 + s.crit), take = s.maxHp / Math.max(0.05, 1 - armorPct(s.armor) / 100);
  return Math.round(Math.sqrt(hit * take));
}
// A set outfit worth showing: one of that hero's sets other than their own first set (their usual look)
const outfitOf = (hero, set) => (costume(set) ? set : set && GEAR_SETS[set]?.hero === hero && set !== HERO_SETS[hero]?.[0] ? set : null);

// A row from the table, checked: other players' rows are never trusted as they come
function clean(r) {
  if (!r || typeof r.id !== 'string') return null;
  let mon = r.strongest;
  if (!mon || typeof mon !== 'object' || !SPECIES[mon.sp]) mon = null;
  if (mon) {
    const st = mon.stats || {};
    mon = {
      sp: mon.sp, nick: rude(mon.nick) ? '' : String(mon.nick || '').slice(0, 14), // (1.89: no rude names on the board, core/names.js)
      level: int(mon.lv, 999), stars: int(mon.stars, 5),
      skills: (Array.isArray(mon.skills) ? mon.skills : []).slice(0, 4)
        .filter((k) => k && (k.k === 'u' ? SPECIES[k.sp]?.unique : k.k === 'p' && PASSIVES[k.id]))
        .map((k) => (k.k === 'u' ? { k: 'u', sp: k.sp, t: int(k.t, 4) } : { k: 'p', id: k.id, t: int(k.t, 4) })),
      stats: { hp: int(st.hp, 1e7), atk: int(st.atk, 1e7), spd: int(st.spd, 1e4), def: int(st.def, 99), crit: int(st.crit, 100) },
    };
  }
  // (1.23) the hero's look, and the team behind the best Team Power
  const hero = HERO_SETS[r.hero] ? r.hero : 'rowan', lk = r.look && typeof r.look === 'object' ? r.look : {};
  const gender = lk.g === 'girl' ? 'girl' : 'boy';
  let team = r.team && typeof r.team === 'object' && Array.isArray(r.team.team) ? r.team : null;
  if (team) {
    const th = HERO_SETS[team.hero] ? team.hero : hero;
    team = { hero: th, set: outfitOf(th, team.set), team: team.team.filter((sp) => SPECIES[sp]).slice(0, 5) };
  }
  return {
    id: r.id, name: boardName(r.name), gate: int(r.top_gate, 1e4), level: int(r.best_level, 1e4),
    kills: int(r.best_kills, 1e8), dex: int(r.dex, 1e4), wins: int(r.lord_wins, 1e6), mon, power: mon ? int(r.power, 1e8) : 0,
    hero, gender, set: outfitOf(hero, lk.set), team, teamPower: team ? int(r.team_power, 1e8) : 0,
    depth: int(r.depth, 1e5), depthT: int(r.depth_time, 1e8), cards: int(r.cards, 1e6),
    at: Date.parse(r.updated_at) || 0,
  };
}

// what the table held before 1.23 (submit_rank's fields, the columns read)
const OLD_COLS = 'id,name,hero,top_gate,best_level,best_kills,dex,lord_wins,strongest,power,updated_at';
const oldRow = (row) => Object.fromEntries(Object.entries(row).filter(([k]) => !['p_look', 'p_team_power', 'p_team', 'p_depth', 'p_depth_time', 'p_cards'].includes(k)));

export const Ranking = {
  url: String(CFG.url || '').replace(/\/+$/, ''),
  key: String(CFG.key || ''),
  forceLive: false, // tests on a computer
  settings: null,
  cache: null, cacheAt: 0,

  init(settings) { this.settings = settings; },
  // the table is there to read (the Ranking button shows)
  get ready() { return !!(this.url && this.key && (LIVE || this.forceLive)); },
  // this player is in it
  get on() { return this.ready && this.settings?.rank !== false; },
  get myId() { return loadMe()?.id || ''; },

  me() {
    let m = loadMe();
    if (!m?.id || !m?.secret) { m = { id: hex(12), secret: hex(24), sent: '' }; this.saveMe(m); }
    return m;
  },
  saveMe(m) { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* no storage */ } },
  headers() {
    const h = { apikey: this.key, 'Content-Type': 'application/json' };
    if (!this.key.startsWith('sb_')) h.Authorization = `Bearer ${this.key}`; // an older-style key is a token too
    return h;
  },
  call(fn, body) { return fetch(`${this.url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: this.headers(), body: JSON.stringify(body) }); },

  // This save's row. best: the run records (Game.best: kills, level, wins)
  row(best = {}) {
    const bt = Meta.data.bestTeam;
    let top = null, power = 0;
    for (const m of Box.data.mons) { const p = monPower(m); if (p > power) { power = p; top = m; } }
    let strongest = null;
    if (top) {
      const s = monStats(top);
      strongest = {
        sp: top.species, nick: rude(top.nick) ? '' : top.nick || '', lv: top.level, stars: top.stars || 0,
        skills: top.skills.map((k) => (k.k === 'u' ? { k: 'u', sp: k.sp, t: k.t } : { k: 'p', id: k.id, t: k.t })),
        stats: { hp: s.hp, atk: s.atk, spd: s.spd, def: s.def, crit: s.crit },
      };
    }
    return {
      p_name: boardName(Meta.playerName), p_hero: Meta.hero, p_top_gate: Meta.topTier(), p_best_level: best.level || 0,
      p_best_kills: best.kills || 0, p_dex: DEX_IDS.filter((id) => Box.known(id)).length, p_lord_wins: best.wins || 0,
      p_strongest: strongest, p_power: power, p_version: globalThis.SURVIVALMON_VERSION || '',
      // (1.23) the Hall of Fame's new boards
      p_look: { g: Meta.gender === 'girl' ? 'girl' : 'boy', set: outfitOf(Meta.hero, Meta.heroLook(Meta.hero)) },
      p_team_power: bt?.power || 0, p_team: bt ? { hero: bt.hero, set: bt.set, team: bt.team } : null,
      p_depth: Infini.best, p_depth_time: Infini.bestT, p_cards: cardScore(),
    };
  },
  // Send this save's row when it has changed since the last send: after each run, when the game opens
  // and when the Ranking page opens. A save that hasn't finished a run yet isn't listed.
  async submit(best) {
    if (!this.on || !(Meta.data.runs > 0) || Meta.data.tester) return false; // (a test player is never listed)
    const me = this.me(), row = this.row(best), sig = JSON.stringify(row);
    if (sig === me.sent && !me.leaving) return true;
    try {
      let r = await this.call('submit_rank2', { p_id: me.id, p_secret: me.secret, ...row });
      // (a table without the 1.23 columns yet: the old way, without the new boards' numbers)
      if (r.status === 404) r = await this.call('submit_rank', { p_id: me.id, p_secret: me.secret, ...oldRow(row) });
      if (!r.ok) return false;
      me.sent = sig; me.leaving = false; this.saveMe(me); this.cacheAt = 0;
      return true;
    } catch { return false; } // offline: it goes next time
  },
  // Hidden: this save's row is deleted (asked again next time if the phone was offline)
  async leave() {
    const me = loadMe();
    if (!this.ready || !me?.id) return;
    me.sent = ''; me.leaving = true; this.saveMe(me); this.cacheAt = 0;
    try { const r = await this.call('leave_rank', { p_id: me.id, p_secret: me.secret }); if (r.ok) { me.leaving = false; this.saveMe(me); } } catch { /* offline */ }
  },
  // A save is being erased or deleted: its row leaves the ranking too. The page may reload straight
  // after, so the request is sent to finish on its own.
  forget(profileId) {
    let rec = null;
    try { rec = JSON.parse(localStorage.getItem(Profiles.key('rank', profileId))); } catch { /* none */ }
    if (!this.ready || !rec?.id || !rec?.secret) return;
    try {
      fetch(`${this.url}/rest/v1/rpc/leave_rank`, { method: 'POST', headers: this.headers(), keepalive: true,
        body: JSON.stringify({ p_id: rec.id, p_secret: rec.secret }) }).catch(() => {});
    } catch { /* offline: the row stays */ }
  },
  // When the game opens: bring the row up to date, or finish leaving
  sync(best) {
    if (!this.ready) return;
    if (this.on) this.submit(best);
    else if (loadMe()?.leaving) this.leave();
  },
  // (1.23) Strongest player: the hero and team of 5 as a run starts. The best one ever is kept, with the
  // look and the team it had (the podium draws them).
  noteTeam(g) {
    const P = g.player, team = Box.team();
    const power = heroPower(P.stats) + team.reduce((n, m) => n + monPower(m), 0);
    if (power <= (Meta.data.bestTeam?.power || 0)) return;
    Meta.data.bestTeam = { power, hero: P.hero.id, set: outfitOf(P.hero.id, Meta.heroLook(P.hero.id)), team: team.map((m) => m.species), at: Date.now() };
    Meta.save();
  },
  // This save's own row as the board shows it (a test copy's preview puts you among made-up players)
  mine(best = {}) {
    const r = this.row(best);
    return clean({ id: this.myId || 'me-local-preview', name: r.p_name, hero: r.p_hero, top_gate: r.p_top_gate, best_level: r.p_best_level, best_kills: r.p_best_kills,
      dex: r.p_dex, lord_wins: r.p_lord_wins, strongest: r.p_strongest, power: r.p_power, look: r.p_look, team_power: r.p_team_power, team: r.p_team,
      depth: r.p_depth, depth_time: r.p_depth_time, cards: r.p_cards, updated_at: new Date().toISOString() });
  },
  // A copy that can't reach the board (the Claude test link, a computer) shows a preview: made-up
  // players around your own row, so the podium can be seen. Never on the live game.
  sample(best = {}) {
    const heroes = Object.keys(HERO_SETS), NAMES = ['Moonfern', 'Kestrel', 'Pixelpaw', 'Ember Kid', 'Wildheart', 'Sunny', 'Bolt', 'Tidewalker', 'Mossy', 'Quill'];
    const fin = FINAL_IDS.filter((id) => SPECIES[id]), mid = EVOLVED_IDS.filter((id) => SPECIES[id]);
    const rows = NAMES.map((name, i) => {
      const hero = heroes[(i * 3) % heroes.length], sets = HERO_SETS[hero], set = i % 3 === 2 ? null : sets[(i * 7) % sets.length];
      const team = [0, 1, 2, 3, 4].map((k) => (k < 3 ? fin[(i * 7 + k * 11) % fin.length] : mid[(i * 5 + k * 13) % mid.length]));
      return clean({
        id: `sample-${i}`, name, hero, top_gate: 14 - (i % 4), best_level: 60 - i, best_kills: 9000 - i * 500, dex: Math.max(0, DEX_IDS.length - i * 6 - (i ? 3 : 0)), lord_wins: 9 - i,
        strongest: { sp: team[0], lv: 100 - i * 4, stars: Math.max(0, 5 - (i >> 1)), skills: [], stats: { hp: 9000 - i * 400, atk: 3000 - i * 150, spd: 110, def: 10, crit: 5 } },
        power: 2600 - i * 180, look: { g: i % 2 ? 'girl' : 'boy', set }, team_power: 9600 - i * 640, team: { hero, set, team },
        depth: i < 7 ? 17 - i * 2 : 0, depth_time: (31 + i) * 60 + ((i * 17) % 60), cards: Math.round(CARD_SCORE_MAX * (0.72 - i * 0.06)), updated_at: new Date().toISOString(),
      });
    });
    return [...rows, this.mine(best)];
  },
  // Every player's row (kept for 30 seconds, so flipping tabs doesn't ask again)
  async list(force = false) {
    if (!this.ready) throw new Error('off');
    if (!force && this.cache && Date.now() - this.cacheAt < 30000) return this.cache;
    const get = (cols) => fetch(`${this.url}/rest/v1/ranking?select=${cols}&limit=1000`, { headers: this.headers() });
    let r = await get(`${OLD_COLS},look,team_power,team,depth,depth_time,cards`);
    if (r.status === 400) r = await get(OLD_COLS); // (a table without the 1.23 columns yet)
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const data = await r.json();
    this.cache = (Array.isArray(data) ? data : []).map(clean).filter(Boolean);
    this.cacheAt = Date.now();
    return this.cache;
  },
};

// (1.30) The 📊 Stats screen, mixed into UI: every stat of the hero and the team, with where each one comes from
// (Base, Hero, Training Hall, Spirit Shrine, Gear, Set bonuses, Gear levels, and in a run the team's skills and
// the run's own cards), each survivalmon's numbers with the team bonuses on, and Power. In town it remembers what
// you saw last time and marks what changed since (▲ ▼). The Workshop shows the same changes before you equip
// gear (statDiffHTML). Numbers come from systems/stats.js.
import { iconURL } from '../gfx/assets.js';
import { artURL } from '../gfx/art.js';
import { Meta } from '../systems/meta.js';
import { Box, monName } from '../systems/collection.js';
import { HEROES } from '../content/heroes.js';
import { ATK_TYPES } from '../content/species.js';
import { SOURCES, runSources, evaluate, breakdown, teamMonStats, powers, withGear, evalTown } from '../systems/stats.js';
import { armorPct } from '../systems/armor.js';
import { Audio } from '../core/audio.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const icon = (id, s = 2) => iconURL('icon', id, s);
const round = (v, dec) => (dec ? +v.toFixed(dec) : Math.round(v));
const fmtN = (v, dec) => round(v, dec).toLocaleString();

// The stats: name, the number as shown (from the hero's stats s and the team bonuses T), its unit; opt = shown
// only when it isn't the base value
const pct = (f) => ({ get: f, unit: '%' });
export const HERO_ROWS = [
  { k: 'maxHp', name: 'Max HP', get: (s) => s.maxHp, unit: '' },
  { k: 'regen', name: 'Regen', get: (s) => s.regen, unit: ' HP/s', dec: 2 },
  { k: 'armor', name: 'Armor', get: (s) => s.armor, unit: '', note: (s) => `${armorPct(s.armor)}% less damage taken` },
  { k: 'might', name: 'Attack', ...pct((s) => s.might * 100) },
  { k: 'haste', name: 'Attack speed', get: (s) => s.atkSpeed ?? 100 / s.cooldown, unit: '' },
  { k: 'speed', name: 'Move speed', ...pct((s) => (s.speed / 64) * 100) },
  { k: 'area', name: 'Area', ...pct((s) => s.area * 100) },
  { k: 'amount', name: 'Extra projectiles', get: (s) => s.amount, unit: '' },
  { k: 'crit', name: 'Crit chance', ...pct((s) => s.crit * 100), note: (s) => `counts up to ${Math.round((s.critTop ?? 1) * 100)}%${s.crit > 1 ? ` · range ${Math.round(100 * Math.min(0.15, -0.15 + (s.crit - 1) * 0.1))}%…+15%` : ''}` },
  { k: 'critMult', name: 'Crit damage', ...pct((s) => s.critMult * 100), note: () => 'each crit rolls 15% either way' },
  { k: 'magnet', name: 'Pickup range', ...pct((s) => (s.magnet / 30) * 100) },
  { k: 'growth', name: 'EXP gain', ...pct((s) => s.growth * 100) },
  { k: 'luck', name: 'Luck', opt: true, ...pct((s) => s.luck * 100) },
  { k: 'projSpeed', name: 'Projectile speed', opt: true, ...pct((s) => s.projSpeed * 100) },
  { k: 'duration', name: 'Effect duration', opt: true, ...pct((s) => s.duration * 100) },
  { k: 'burn', name: 'Burn damage', opt: true, ...pct((s) => s.burnMult * 100) },
  { k: 'lightning', name: 'Lightning damage', opt: true, ...pct((s) => s.lightning * 100) },
  { k: 'chill', name: 'Chill chance', opt: true, ...pct((s) => s.chillChance * 100) },
  { k: 'healOnKill', name: 'Heal on a kill', opt: true, ...pct((s) => s.healOnKill * 100) },
  { k: 'heart', name: 'Healing from hearts', opt: true, ...pct((s) => s.heartMult * 100) },
  { k: 'revive', name: 'Second life', opt: true, ...pct((s) => s.reviveHp * 100) },
  { k: 'petPower', name: 'Survivalmon damage', ...pct((s) => s.petPower * 100) },
];
export const TEAM_ROWS = [
  { k: 'tdmg', name: 'Team damage', get: (s, T) => ((1 + T.dmg) * s.petPower - 1) * 100, unit: '%', plus: true },
  { k: 'tas', name: 'Team Attack speed', get: (s, T) => (T.as || 0) * 100, unit: '', plus: true },
  { k: 'thaste', name: 'Team attacks faster', get: (s, T) => T.haste * 100, unit: '%', plus: true },
  { k: 'tarm', name: 'Team Armor', get: (s, T) => (T.arm || 0) * 100, unit: '%', plus: true },
  { k: 'tdef', name: 'Team defense', get: (s, T) => T.def * 100, unit: '%', plus: true },
  { k: 'thp', name: 'Team max HP', get: (s, T) => T.hp * 100, unit: '%', plus: true },
  { k: 'tcrit', name: 'Team crit chance', get: (s, T) => T.crit * 100, unit: '%', plus: true },
];
const ALL_ROWS = [...HERO_ROWS, ...TEAM_ROWS];
// the Stats table's column heads (the full name is the tooltip)
const SHORT = { base: 'Base', rank: 'Rank', tree: 'Tree', hero: 'Hero', training: 'Hall', shrine: 'Shrine', cards: 'Cards', gear: 'Gear', sets: 'Sets', levels: 'Gear Lv', skills: 'Skills', run: 'Run' };
const sign = (d) => (d > 0 ? '+' : '−');
const showVal = (r, v) => `${r.plus && v > 0 ? '+' : ''}${fmtN(v, r.dec)}${r.unit}`;
const showDelta = (r, d) => `${sign(d)}${fmtN(Math.abs(d), r.dec)}${r.unit}`;
const changed = (r, a, b) => round(a, r.dec) !== round(b, r.dec);

// What equipping some gear would change: chips like "▲ Attack +7%", and Power first. a, b = evaluate() results.
export function statDiffHTML(a, b) {
  const pa = powers(a), pb = powers(b), out = [];
  if (pa.total !== pb.total) out.push(`<span class="stx-chg ${pb.total > pa.total ? 'up' : 'down'} pw">${pb.total > pa.total ? '▲' : '▼'} Power ${sign(pb.total - pa.total)}${Math.abs(pb.total - pa.total).toLocaleString()}</span>`);
  for (const r of ALL_ROWS) {
    const x = r.get(a.stats, a.team), y = r.get(b.stats, b.team);
    if (changed(r, x, y)) out.push(`<span class="stx-chg ${y > x ? 'up' : 'down'}">${y > x ? '▲' : '▼'} ${esc(r.name)} ${showDelta(r, y - x)}</span>`);
  }
  return out.join('');
}
// The Workshop: what equipping these pieces ([[slot, set], ...]) would do to the hero you are looking at
export function gearDiffHTML(hero, changes, what = 'If you equip it') {
  const now = evalTown(hero), then = withGear(hero, changes, () => evalTown(hero));
  const chips = statDiffHTML(now, then);
  return `<div class="wd-diff"><span class="wd-diff-h">${esc(what)}:</span>${chips || '<span class="small">no change to the stats (set effects that do something in a run are not counted)</span>'}</div>`;
}

export const StatsUI = {
  // the Stats screen in town (a pop-up); in a run it is the pause menu's Stats tab (statsBody)
  openStats(tab) {
    this.g.modal = 'mystats';
    this.prompt?.(null);
    if (tab) this.stxTab = tab;
    if (!this.stxHero || !Meta.isHeroUnlocked(this.stxHero)) this.stxHero = Meta.hero;
    // what changed since you last looked (the same hero): worked out once as the screen opens
    const ev = evalTown(this.stxHero), now = this.stxSnap(ev), last = Meta.data.statLook;
    this.stxSince = last && last.hero === this.stxHero ? last : null;
    Meta.data.statLook = now; Meta.save();
    this.openModal(`<div class="modal-box panel stx-box">
        <div class="ms-bar"><h2>📊 Stats</h2><button class="btn small secondary ms-x" data-act="close" aria-label="Close">✕</button></div>
        <div class="stx-in"></div></div>`);
    this.modalKind = 'mystats';
    this.renderStats();
  },
  renderStats() {
    const box = this.el.modal.querySelector('.stx-box .stx-in');
    if (!box) return;
    const heroes = HEROES.filter((h) => Meta.isHeroUnlocked(h.id));
    const pick = heroes.length > 1 ? `<div class="hero-pick stx-heroes">${heroes.map((h) => `<button class="hero-chip ${h.id === this.stxHero ? 'sel' : ''}" data-act="stx-hero" data-h="${h.id}"><img class="px" src="${artURL('hero', h.id) || iconURL('hero', h.id, 2)}" alt=""><span>${esc(Meta.heroName(h.id))}${h.id === Meta.hero ? ' ★' : ''}</span></button>`).join('')}</div>` : '';
    const bar = box.parentElement.querySelector('.ms-bar');
    if (bar) box.parentElement.style.setProperty('--stx-top', `${bar.offsetHeight + 1}px`);
    box.innerHTML = pick + this.statsBody(evalTown(this.stxHero), { hero: this.stxHero, since: this.stxSince, tab: this.stxTab || 'hero', town: true });
  },
  // a snapshot of every number, to mark what changed next time
  stxSnap(ev) {
    const vals = {};
    for (const r of ALL_ROWS) vals[r.k] = round(r.get(ev.stats, ev.team), r.dec);
    return { hero: this.stxHero, vals, power: powers(ev).total, at: Date.now() };
  },

  // The screen's body: Power, the tabs Hero | Team | Other, and the rows. ev = evaluate() result.
  // opt: { hero, since (a snapshot: ▲ ▼ marks), tab, town (false in a run), g (a run's game) }
  statsBody(ev, opt) {
    const tab = opt.tab, since = opt.since, P = powers(ev);
    const tabs = [['hero', 'Hero'], ['team', 'Team'], ['other', 'Other']].map(([id, name]) => `<button class="${tab === id ? 'sel' : ''}" data-act="stx-tab" data-t="${id}">${name}</button>`).join('');
    const pDelta = since && since.power !== P.total ? `<span class="stx-d ${P.total > since.power ? 'up' : 'down'}">${P.total > since.power ? '▲' : '▼'}${Math.abs(P.total - since.power).toLocaleString()}</span>` : '';
    const head = `<div class="stx-power"><span class="stx-pw"><small>Power</small><b>${P.total.toLocaleString()}</b>${pDelta}</span>
      <span class="stx-pw sub"><small>Hero</small><b>${P.hero.toLocaleString()}</b></span><span class="stx-pw sub"><small>Team</small><b>${P.team.toLocaleString()}</b></span>
      <span class="stx-pwhy small">${opt.town ? `As your next run starts${since ? '. ▲ ▼ show what changed since you last looked' : ''}.` : 'Right now in this run, with the cards you picked.'}</span></div>`;
    // (1.34) the danger bonus is gone: the Ranger Rank and the skill tree grow the hero now
    const danger = `<p class="small stx-note">Ranger Rank <b>${ev.stats.rank || 1}</b>: every Rank adds 3% Attack and Max HP and a little Attack speed, Crit chance, Crit damage and Armor. Training Hall, gear and the run's cards each multiply Attack, Max HP, Armor and Regen on top.</p>`;
    const body = tab === 'team' ? this.stxTeamHTML(ev, since, opt) : tab === 'other' ? this.stxOtherHTML(ev, opt) : this.stxRowsHTML(HERO_ROWS, ev, since) + danger;
    return `${head}<div class="rr-tabs stx-tabs">${tabs}</div><div class="stx-body">${body}</div>`;
  },
  // (Dec 12, the owner's ask: tighter, every source lined up) a table: a stat a row, its total (▲ ▼ since last
  // time), then one column for each source, in the same order on every row; a source nobody uses here gets no column
  stxRowsHTML(rows, ev, since) {
    const list = rows.map((r) => {
      const b = breakdown(ev, r.get), base = b.parts[0]?.v ?? 0;
      if (r.opt && !changed(r, b.total, base)) return null;
      const was = since?.vals?.[r.k], d = was === undefined ? 0 : round(b.total, r.dec) - was, by = {};
      for (const p of b.parts) by[p.id] = (by[p.id] || 0) + p.v;
      return { r, b, d, by };
    }).filter(Boolean);
    const shows = (x, id) => (id === 'base' ? Math.abs(x.by.base || 0) > 1e-9 : changed(x.r, x.by[id] || 0, 0));
    const cols = Object.keys(SOURCES).filter((id) => list.some((x) => shows(x, id)));
    const anyD = list.some((x) => x.d);
    const unit = (r) => (r.unit.startsWith(' ') ? '' : r.unit); // (HP/s only in the total)
    const cell = (x, id) => {
      if (!shows(x, id)) return '<td></td>';
      const v = x.by[id], r = { ...x.r, unit: unit(x.r) };
      return `<td style="--c:${SOURCES[id].color}">${id === 'base' ? showVal(r, v) : showDelta(r, v)}</td>`;
    };
    const head = `<tr><th class="stx-name"></th><th class="stx-tot">Total</th>${anyD ? '<th></th>' : ''}${cols.map((id) => `<th style="--c:${SOURCES[id].color}" title="${esc(SOURCES[id].name)}">${esc(SHORT[id] || SOURCES[id].name)}</th>`).join('')}</tr>`;
    const body = list.map((x) => `<tr><th class="stx-name" scope="row">${esc(x.r.name)}</th>
      <td class="stx-val">${showVal(x.r, x.b.total)}${x.r.note ? '<sup>*</sup>' : ''}</td>
      ${anyD ? `<td class="stx-d ${x.d > 0 ? 'up' : x.d < 0 ? 'down' : ''}">${x.d ? `${x.d > 0 ? '▲' : '▼'}${showDelta({ ...x.r, unit: unit(x.r) }, x.d).replace(/^[+−]/, '')}` : ''}</td>` : ''}
      ${cols.map((id) => cell(x, id)).join('')}</tr>`).join('');
    // the notes (Armor's cut, the crit top) under the table, so every row stays one line
    const notes = list.filter((x) => x.r.note).map((x) => `<b>${esc(x.r.name)}</b> ${esc(x.r.note(ev.stats))}`).join(' · ');
    return `<div class="stx-tw"><table class="stx-tbl"><thead>${head}</thead><tbody>${body}</tbody></table></div>${notes ? `<p class="small stx-note stx-foot">* ${notes}</p>` : ''}`;
  },
  stxTeamHTML(ev, since, opt) {
    const team = opt.g ? opt.g.player.pets.map((p) => p.mon) : Box.team();
    const rows = team.map((m) => {
      const s = teamMonStats(m, ev.stats, ev.team);
      return `<tr><td class="stx-mon"><img class="px" src="${artURL('creature', m.species) || icon('egg')}" alt=""><span>${esc(monName(m))}</span></td><td>${m.level}</td><td>${s.hp.toLocaleString()}</td><td>${s.atk.toLocaleString()}</td><td>${s.spd}</td><td>${s.def}%</td><td>${s.crit}%</td><td><b>${s.power.toLocaleString()}</b></td></tr>`;
    }).join('');
    const table = team.length ? `<div class="stx-tw"><table class="stx-team"><thead><tr><th>Survivalmon</th><th>Lv</th><th>HP</th><th>Attack</th><th>Speed</th><th>Defense</th><th>Crit</th><th>Power</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="small stx-note">With the team bonuses on, as in a run. Attack 100 = an average Lv 1; Speed 100 = a normal attack rate; Defense = less damage taken.</p>`
      : '<p class="small stx-note">No team yet: pick your team at Enter the Wild.</p>';
    return `${this.stxRowsHTML(TEAM_ROWS, ev, since)}<h3 class="stx-h">Your team</h3>${table}`;
  },
  // Everything else that helps: coins, catches, EXP, materials, shards, attack types
  stxOtherHTML(ev, opt) {
    const hero = opt.hero || Meta.hero, H = Meta.heroTeamBonus(hero), g = opt.g;
    const p = (v) => `+${Math.round(v * 100)}%`;
    const coins = g ? g.coinMult - 1 : Meta.coinMult() - 1 + (H.coins || 0), wild = g ? g.wildMult - 1 : Meta.wildMult() - 1 + (H.wild || 0), mats = g ? g.matMult - 1 : H.mats || 0;
    const items = [
      ['coin', 'Coins from monsters', coins, `Training Hall ${p(Meta.coinMult() - 1)}${H.coins ? ` · sets and gear levels ${p(H.coins)}` : ''}`],
      ['up_wild', 'Wild survivalmons appear', wild, `Training Hall ${p(Meta.wildMult() - 1)}${H.wild ? ` · hero and sets ${p(H.wild)}` : ''}`],
      ['spirit', 'Survivalmon EXP', H.petXp || 0, 'hero and sets'],
      ['wood', 'Materials', mats, 'sets'],
      ['shard', 'Skyfall Shard luck', H.shards || 0, 'sets'],
      ...Object.entries(H.types || {}).map(([t, v]) => [ATK_TYPES[t]?.icon, `${ATK_TYPES[t]?.name || t} attacks`, v, 'sets: extra damage']),
    ].filter((x) => x[2] > 1e-9);
    const list = items.map(([ic, name, v, from]) => `<div class="stx-row"><span class="stx-name">${ic ? `<img class="px" src="${icon(ic)}" alt="">` : ''}${esc(name)}</span><b class="stx-val">${p(v)}</b><span class="stx-d"></span><span class="stx-parts"><i style="--c:#9aa7ad">${esc(from)}</i></span></div>`).join('');
    const power = H.power ? `<p class="small stx-note">Charged attack: <b>${esc(H.power)}</b>${H.powerEvery ? `, every ${H.powerEvery}th attack` : ''}.</p>` : '';
    return `${list ? `<div class="stx-list">${list}</div>` : '<p class="small stx-note">Nothing extra yet. The Training Hall (Coin gain, Wild survivalmons) and gear sets add bonuses here.</p>'}${power}
      <p class="small stx-note">Set effects that do something in a run (marks, shields, falling stars...) are listed in the Workshop's Active bonuses.</p>`;
  },

  stxAct(act, el) {
    switch (act) {
      case 'stx-tab': {
        this.stxTab = el.dataset.t; Audio.play('click');
        if (this.modalKind === 'pause') this.openPause(); else this.renderStats();
        return true;
      }
      case 'stx-hero': {
        this.stxHero = el.dataset.h; Audio.play('click');
        this.stxSince = null; // (▲ ▼ are only for the hero the screen opened on)
        this.renderStats();
        return true;
      }
      default: return false;
    }
  },
  // the pause menu's Stats tab (ui.js openPause)
  pauseStatsHTML() {
    const g = this.g;
    return `<div class="stx-in stx-pause">${this.statsBody(evaluate(runSources(g)), { hero: g.player.hero.id, tab: this.stxTab || 'hero', town: false, g })}</div>`;
  },
};

// Survivalmon screens, mixed into UI: starter eggs, hatching, the Ranch, the Hatchery (eggs and
// breeding), the Clinic, the Survilection and the Spirit Shrine.
import { bldLine } from './build_ui.js';
import { iconURL } from '../gfx/assets.js';
import { artURL, artCanvas, heroOutfit } from '../gfx/art.js';
import { SPECIES, TYPES, STONES, ATK_TYPE_IDS, STONE_OF, STARTERS, DEX_IDS, BASE_IDS, PURE_IDS, MIXED_IDS, EVOLVED_IDS, FINAL_IDS, evoLevel, BREED_LEVEL, canBreed, breedsLeft, MAX_PET_LEVEL, LIMIT_LEVEL, seedCost, seedsFor, petXpFor, breedResult, ATK_TYPES, atkType,
  SIZE, sizeLabel, weightLabel, weightOf, monSize, fmtH, fmtW, H5, H95, W5, W95 } from '../content/species.js';
import { MEDALS, MEDAL_IDS, ACHIEVEMENTS, tierName, tiersReached } from '../systems/achievements.js';
import { ZONES } from '../world/world.js';
import { ENEMIES } from '../content/creatures.js';
import { FOE_GROUPS, FOE_IDS, FOE_GROUP_OF, FOES, RARE_FOES } from '../content/bestiary.js';
import { gateName, gateColor } from '../content/gates.js';
import { TIERS, PASSIVES, PASSIVE_IDS, TIER_POWER } from '../content/skills.js';
import { BUILDINGS, MATERIALS } from '../content/buildings.js';
import { Box, STARTER_HATCH, NEST_MAX, BRED_HATCH, monName, monStats, STAR_MAX, STAR_BONUS, STAR_GRADE_AT, giveOdds, charmsHeld, charmSplit, TRAIN_XP_PER_MIN, TRAIN_SKILL_EVERY, TRAIN_SKILL_CHANCE } from '../systems/collection.js';
import { charmPic } from './td_ui.js';
import { Meta, MAT_KEYS } from '../systems/meta.js';
import { powers, evalTown, teamMonStats } from '../systems/stats.js';
import { Ranger } from '../systems/ranger.js';
import { MW, MW_IDS, MW_SLOTS, monPoints, teamPoints, mwIconURL, coinURL, sheetReady, loadSheet } from '../systems/monweapons.js';
import { HEROES } from '../content/heroes.js';
import { HERO_BOOST } from '../content/gear.js';
import { Shrine, SHRINE_NODES, RESEARCH_ODDS } from '../systems/shrine.js';
import { qtyBar, plan, affordSpirit, BUY_NS } from './bulk.js';
import { bigNum } from './shop_ui.js';
import { Audio } from '../core/audio.js';
import { playHatch } from './cutscene.js';
import { Analytics } from '../systems/analytics.js';
import { eggURL } from '../gfx/eggs.js';
import { cardsNew } from './cards_ui.js';
import { xBtn } from './xbtn.js';
import { Infini } from '../systems/infini.js';
import { Artifacts } from '../systems/artifacts.js';
import { spIcon } from './tree_ui.js';
import { SKILL_ART, SKILL_COLS } from '../content/skill_art.js';
import { attackInfoMon, attackGrades, gradeHTML, toHTML, powerInfoMon } from './attack_info.js';
import { LEGEND, LEGENDS, LEGEND_BASE, LEGEND_IDS, legendPower, POWER_NAME } from '../content/legendary.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const icon = (id, s = 3) => iconURL('icon', id, s);
const pic = (species) => artURL('creature', species) || icon('egg', 3);
const foePic = (id) => artURL('creature', ENEMIES[id]?.look || id) || icon('egg', 3);
const foeRec = (id) => Box.data.foes?.[id] || null;
// (1.65) a group's monsters as listed: the rare land's two join the zone monsters once you've met them
const foesOf = (gr) => (gr.id === 'zone' ? [...gr.ids, ...RARE_FOES.filter((id) => foeRec(id)?.seen)] : gr.ids);
const foesAll = () => FOE_GROUPS.flatMap(foesOf);
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const types = (sp) => sp.types.map((t) => `<span class="rar type-pill" style="background:${TYPES[t].color}">${TYPES[t].name}</span>`).join(' ');
export const skillName = (k) => (k.k === 'u' ? SPECIES[k.sp].unique.name : PASSIVES[k.id].name);
const skillDesc = (k) => (k.k === 'u' ? SPECIES[k.sp].unique.desc : PASSIVES[k.id].desc(PASSIVES[k.id].vals[k.t]));
// An attack type tag: its icon and name ('all' for upgrades that work on every type)
export const atkTag = (t, short = false) => {
  if (t === 'all') return '<span class="atk-tag all">All attacks</span>';
  const T = ATK_TYPES[t];
  if (!T) return '';
  return `<span class="atk-tag" style="--c:${T.color}" title="${esc(`${T.name}: ${T.desc}`)}"><img class="px" src="${icon(T.icon, 1)}" alt="">${short ? '' : esc(T.name)}</span>`;
};
// Star levels: five stars, the earned ones gold (stars(m)); or, on a small tile, a gold "★3" (starBadge)
export const stars = (m) => `<span class="stars ${(m.stars || 0) >= STAR_MAX ? 'max' : ''}" title="${m.stars || 0} of ${STAR_MAX} stars">${'★'.repeat(m.stars || 0)}<i>${'★'.repeat(STAR_MAX - (m.stars || 0))}</i></span>`;
export const starBadge = (m) => (m.stars ? `<b class="star-badge ${m.stars >= STAR_MAX ? 'max' : ''}">★${m.stars}</b>` : '');
// (1.58) every skill's own picture (PixelLab, in the skill tree's sheet as ms_u_<species> / ms_p_<passive>). A level 2
// or 3 breed's "Great"/"Supreme" attack shows the picture of the attack it grew from (the first mon that has it).
const MS_BASE = {};
for (const id of Object.keys(SPECIES)) {
  const b = SPECIES[id].unique?.name.replace(/^(Great|Supreme) /, '');
  if (b && !MS_BASE[b]) MS_BASE[b] = id;
}
export function msIcon(k, cls = '') {
  const key = k.k === 'u' ? `ms_u_${MS_BASE[SPECIES[k.sp]?.unique?.name.replace(/^(Great|Supreme) /, '')]}` : `ms_p_${k.id}`;
  const cell = SKILL_ART[key];
  return cell == null ? '' : `<i class="sk ms ${cls}" style="--x:${cell % SKILL_COLS};--y:${Math.floor(cell / SKILL_COLS)}" aria-hidden="true"></i>`;
}
// (1.65) a Legendary's special power's picture
const powIcon = (p) => { const cell = SKILL_ART[`ms_l_${p}`]; return cell == null ? '' : `<i class="sk ms" style="--x:${cell % SKILL_COLS};--y:${Math.floor(cell / SKILL_COLS)}" aria-hidden="true"></i>`; };
// Skill chips: grade, picture, name and, for attack skills, the attack type
export const skillChips = (mon) => mon.skills.map((k) => `<span class="sk-chip" title="${esc(skillDesc(k))}"><b class="tier t${k.t}">${TIERS[k.t]}</b>${msIcon(k)}${esc(skillName(k))}${k.k === 'u' ? atkTag(atkType(k.sp)) : ''}</span>`).join('');
// (1.58) a skill's picture with its grade as a dot on the corner (the card's skill list, the Hatchery's parents)
const msGrade = (k) => `<span class="ms-g">${msIcon(k)}<i class="dot ${k.t === 4 ? 's' : ''}" style="background:${G5[k.t]}" title="Grade ${TIERS[k.t]}"></i></span>`;
// A small tile for picking survivalmons: the picture with its level and attack type, the name, and
// every skill as a grade badge and its name. The i button opens its sheet (stats and skills).
export const pickTile = (m, cls = '', attrs = '') => `<div class="pick-tile ${cls} ${m.hp <= 0 ? 'fainted' : ''}" ${attrs} title="${esc(monName(m))}">
    <span class="pt-pic"><img class="px" src="${pic(m.species)}" alt="" draggable="false"><b class="mt-lv">${m.level}</b>${starBadge(m)}${atkTag(atkType(m.species), true)}</span>
    <span class="pt-name">${esc(monName(m))}</span>
    <span class="pt-skills">${m.skills.map((k) => `<span><b class="tier t${k.t} ${k.k === 'u' ? 'u' : ''}">${TIERS[k.t]}</b>${esc(skillName(k))}</span>`).join('')}</span>
    ${m.hp < 1 ? `<span class="mt-hp ${m.hp <= 0 ? 'out' : m.hp < 0.3 ? 'low' : ''}"><i style="width:${Math.round(m.hp * 100)}%"></i></span>` : ''}
    <button class="pt-info" data-mact="mon-open" data-id="${m.id}" aria-label="Stats and skills">i</button>
  </div>`;
// What each attack type's stats look like, in a few words
const STAT_BLURB = { shot: 'hit hard but are a little fragile', chain: 'attack fast but have the least HP', charge: 'are tough and hit steadily', area: 'have the most HP and good defense', support: 'hit softly and keep everyone going' };
// Stat bars. The bars are scaled to a strong Lv 70 final evolution, so they fill up as it grows.
const STAT_TOP = { hp: 2300, atk: 750, spd: 160, def: 50, crit: 25 };
export const statBlock = (m) => statBars(monStats(m));
export const statBars = (s) => {
  const row = (k, label, v, txt) => `<div class="st-row st-${k}"><span>${label}</span><div class="st-bar"><i style="width:${Math.max(3, Math.min(100, (v / STAT_TOP[k]) * 100)).toFixed(0)}%"></i></div><b>${txt}</b></div>`;
  return `<div class="stats">${row('hp', 'HP', s.hp, s.hp)}${row('atk', 'Attack', s.atk, s.atk)}${row('spd', 'Speed', s.spd, s.spd)}${row('def', 'Defense', s.def, `${s.def}%`)}${s.crit ? row('crit', 'Crit', s.crit, `${s.crit}%`) : ''}
    ${s.next ? `<div class="st-note">Each level: +${s.next.hp} HP, +${s.next.atk} Attack</div>` : ''}</div>`;
};
// ---------------------------------------------------------------- sorting and filtering
// Every list of survivalmons (Ranch, team picker, Hatchery, Clinic) has the same bar: how to sort it,
// and filters by basic mon or Legendary, passive, attack type and group. Each list remembers its own choice on this device.
const SORTS = { power: 'Strongest first', name: 'Name A to Z', grade: 'Best skills first', level: 'Highest level first', stars: 'Most stars first', new: 'Newest first', old: 'Oldest first', stage: 'Most evolved first' };
const GROUPS = { all: 'All groups', species: 'Basic mons', breed: 'Breeds', evo1: 'First evolutions', evo2: 'Final evolutions' };
const LIST_SORT = { ranch: 'level', team: 'power', hatchery: 'name', clinic: 'level' };
const groupOf = (m) => (SPECIES[m.species].legend ? 'legend' : ['', 'species', 'breed', 'evo1', 'evo2'][SPECIES[m.species].stage]);
// (1.65) the Legendaries: everywhere they're listed only once you've met one (until then nothing says they exist)
const LEG_IDS = () => (LEGENDS.live && LEGEND_IDS.some((id) => Box.data.seen[id] || Box.known(id)) ? LEGEND_IDS : []);
const ownLines = () => [...BASE_IDS, ...(LEGENDS.live ? LEGEND_BASE.filter((id) => Box.known(id) || Box.speciesCoins(id) || Box.upLevel(id)) : [])];
const groupsNow = () => (LEG_IDS().length ? { ...GROUPS, legend: 'Legendaries' } : GROUPS);
const bestTier = (m) => Math.max(...m.skills.map((k) => k.t));
const tierSum = (m) => m.skills.reduce((s, k) => s + k.t, 0);
// (1.40) Power sorts need each one's Power, worked out once per drawing (viewMons' third argument)
let byPw = null;
const BY = {
  power: (a, b) => (byPw?.get(b.id) || 0) - (byPw?.get(a.id) || 0) || b.level - a.level || a.id - b.id,
  name: (a, b) => monName(a).localeCompare(monName(b)) || bestTier(b) - bestTier(a) || b.level - a.level,
  grade: (a, b) => bestTier(b) - bestTier(a) || tierSum(b) - tierSum(a) || b.level - a.level,
  level: (a, b) => b.level - a.level || bestTier(b) - bestTier(a) || a.id - b.id,
  stars: (a, b) => (b.stars || 0) - (a.stars || 0) || b.level - a.level || a.id - b.id,
  new: (a, b) => (b.caughtAt || 0) - (a.caughtAt || 0) || b.id - a.id,
  old: (a, b) => (a.caughtAt || 0) - (b.caughtAt || 0) || a.id - b.id,
  stage: (a, b) => SPECIES[b.species].stage - SPECIES[a.species].stage || b.level - a.level || a.id - b.id,
};
const VIEWS_KEY = 'survivelmon.listViews';
let views = null;
const allViews = () => {
  if (views) return views;
  try { views = JSON.parse(localStorage.getItem(VIEWS_KEY)) || {}; } catch { views = {}; }
  // (1.68) the Type filter is gone (each type has one basic mon): a choice kept from before turns into that basic mon
  for (const v of Object.values(views)) if (v && 'type' in v) { if (v.type && !v.line) v.line = BASE_IDS.find((id) => SPECIES[id].types[0] === v.type) || ''; delete v.type; }
  return views;
};
export const listView = (key) => ({ sort: LIST_SORT[key] || 'level', group: 'all', atk: '', line: '', pas: '', ...allViews()[key] });
export function setListView(key, field, value) {
  allViews()[key] = { ...listView(key), [field]: value };
  try { localStorage.setItem(VIEWS_KEY, JSON.stringify(views)); } catch { /* storage unavailable */ }
}
// A list, filtered and sorted as its bar says
// (1.40) line: only the ones that come from one basic mon (a breed of two counts for both); (1.68) pas: only the ones with a passive
export function viewMons(key, mons, pw = null) {
  const v = listView(key);
  byPw = pw;
  const sort = v.sort === 'power' && !pw ? 'level' : v.sort;
  const out = mons.filter((m) => (v.group === 'all' || groupOf(m) === v.group) && (!v.atk || atkType(m.species) === v.atk)
    && (!v.line || SPECIES[m.species].lines.includes(v.line)) && (!v.pas || m.skills.some((k) => k.k === 'p' && k.id === v.pas))).sort(BY[sort] || BY.level);
  byPw = null;
  return out;
}
// One survivalmon in a grid: its picture, level and a grade letter per skill, with small flags
// (team: gold frame; T training; ! ready to evolve; a lock; an HP bar when hurt). The whole tile is
// the tap target.
export const gridTile = (m, { act = 'mon-open', cls = '', check = null, attrs = '' } = {}) => `<div class="g-tile ${Box.inTeam(m.id) ? 'in-team' : ''} ${m.hp <= 0 ? 'out' : ''} ${m.level >= LIMIT_LEVEL ? 'lv100' : ''} ${cls}" data-mact="${act}" data-id="${m.id}" ${attrs} title="${esc(monName(m))} · Lv ${m.level}">
    <img class="px" src="${pic(m.species)}" alt="" draggable="false"><b class="g-lv">${m.level}</b>${starBadge(m)}
    <span class="g-grades">${m.skills.map((k) => `<b class="tier t${k.t} ${k.k === 'u' ? 'u' : ''}">${TIERS[k.t]}</b>`).join('')}</span>
    ${Box.isTraining(m.id) ? '<i class="g-flag train" title="Training">T</i>' : Box.canEvolve(m) ? '<i class="g-flag evo" title="Ready to evolve">!</i>' : ''}
    ${m.locked ? '<i class="g-lock" title="Locked">🔒</i>' : ''}
    ${check != null ? `<i class="g-check">${check ? '✓' : ''}</i>` : ''}
    ${m.hp < 1 ? `<span class="g-hp ${m.hp <= 0 ? 'out' : m.hp < 0.3 ? 'low' : ''}"><i style="width:${Math.round(m.hp * 100)}%"></i></span>` : ''}
  </div>`;
// The header's list tools: a Sort button showing the current order and a Filter button with the number
// of filters on. Both open the same drawer of chips (lvDrawer).
export function listTools(key, { groups = true } = {}) {
  const v = listView(key), n = (v.pas ? 1 : 0) + (groups && v.group !== 'all' ? 1 : 0) + (v.atk ? 1 : 0) + (v.line ? 1 : 0);
  const short = { power: 'Power', stars: 'Stars', name: 'A–Z', grade: 'Best', level: 'Level', new: 'Newest', old: 'Oldest', stage: 'Evolved' };
  return `<button class="pg-tool" data-mact="lv-open" data-list="${key}" aria-label="Sort">⇅ ${short[v.sort] || 'Sort'}</button><button class="pg-tool ${n ? 'on' : ''}" data-mact="lv-open" data-list="${key}" aria-label="Filter">Filter${n ? ` <b>${n}</b>` : ''}</button>`;
}
// The drawer: sort and filters as chips; a tap applies at once; Reset clears the filters
export function lvDrawer(key, open, { groups = true } = {}) {
  if (!open) return '';
  const v = listView(key);
  const chip = (field, val, label, style = '') => `<button class="lv-chip ${v[field] === val ? 'on' : ''}" data-mact="lv-set" data-list="${key}" data-f="${field}" data-v="${val}" ${style}>${field === 'pas' && val ? msIcon({ k: 'p', id: val }) : ''}${esc(label)}</button>`;
  // a mon's name in its type's color; the Legendaries (once you have one) in a row of their own
  const mons = (ids) => ids.map((l) => [l, SPECIES[l].name, `style="--c:${TYPES[SPECIES[l].types[0]].color}"`]), legs = ownLines().slice(BASE_IDS.length);
  const row = (title, field, opts) => `<div class="lv-grp"><div class="lv-h">${title}</div><div class="lv-chips">${opts.map(([val, label, st]) => chip(field, val, label, st)).join('')}</div></div>`;
  return `<div class="lv-scrim" data-mact="lv-close"></div><aside class="lv-drawer panel" aria-label="Sort and filter">${xBtn(`data-mact="lv-close"`)}
    ${row('Sort', 'sort', Object.entries(SORTS))}
    ${row('Basic mon', 'line', [['', 'All'], ...mons(BASE_IDS)])}
    ${legs.length ? row('Legendary', 'line', mons(legs)) : ''}
    ${row('Passive', 'pas', [['', 'All'], ...PASSIVE_IDS.map((k) => [k, PASSIVES[k].name])])}
    ${row('Attack', 'atk', [['', 'All'], ...Object.entries(ATK_TYPES).map(([k, t]) => [k, t.name])])}
    ${groups ? row('Group', 'group', Object.entries(groupsNow()).map(([k, t]) => [k, k === 'all' ? 'All' : t])) : ''}
    <div class="lv-foot"><button class="btn small secondary" data-mact="lv-reset" data-list="${key}">Reset filters</button><button class="btn small" data-mact="lv-close">Done</button></div>
  </aside>`;
}
const hpBar = (mon) => `<div class="hp-bar ${mon.hp <= 0 ? 'out' : mon.hp < 0.3 ? 'low' : ''}"><div style="width:${Math.round(mon.hp * 100)}%"></div></div>`;
const healCost = (mon) => (Meta.flowOn && Meta.data.flow.heal ? 0 : 1) * Math.ceil((1 - mon.hp) * (6 + mon.level * 2) * (1 - Meta.buildingBonus('clinic', 'discount')));

// ================================================================ (1.40) the Wild and Ranch screens, the card and the top bar
// The team is picked in one place: the Wild screen (a gate guard's "Head out", or the Starfall Tower's keeper). The Ranch
// looks the same, with the Ranch's own things. Tap a survivalmon on either for its card; ‹ › or a swipe on the card steps
// through the grid in its order right now, sort and filters included. Nothing moves on a tap: every row of a panel or a
// card is a fixed slot, and the top bar's Power change floats over empty space.
const G5 = ['#c4bcb2', '#7ad27a', '#6aaaf0', '#c58af0', '#ffd84a']; // a skill's grade D C B A S, as a dot
const fmt5 = (n) => Math.round(n).toLocaleString('en-US');
const short5 = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}K` : fmt5(n));
const SV5 = {
  bolt: 'M9.5 1 3 9h4.2L6 15l7-8.4H8.8z',
  hp: 'M8 14.2S1.6 10.4 1.6 5.6a3.3 3.3 0 0 1 6.4-1.3 3.3 3.3 0 0 1 6.4 1.3C14.4 10.4 8 14.2 8 14.2z',
  atk: 'M14.6 1.4 7.2 8.8l1.4 1.4 7-7.4zM6.1 8.2l-1.8 1.8 1.7 1.7-3.4 3.4 1.1 1.1 3.4-3.4 1.7 1.7 1.8-1.8z',
  spd: 'M1.5 3.2 7 8l-5.5 4.8zM8 3.2 13.5 8 8 12.8z',
  def: 'M8 1 14 3.4v4.1c0 3.6-2.5 6.3-6 7.5-3.5-1.2-6-3.9-6-7.5V3.4z',
  crit: 'M8 .8l1.9 5.3L15.2 8l-5.3 1.9L8 15.2l-1.9-5.3L.8 8l5.3-1.9z',
  x: 'M3.4 2 8 6.6 12.6 2 14 3.4 9.4 8l4.6 4.6-1.4 1.4L8 9.4 3.4 14 2 12.6 6.6 8 2 3.4z',
  gate: 'M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zm0 2.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM8 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  play: 'M4 2.5 13.5 8 4 13.5z',
  plus: 'M7 2h2v5h5v2H9v5H7V9H2V7h5z',
  chev: 'M5.5 2.5 11 8l-5.5 5.5L4 12l4-4-4-4z',
  lock: 'M4 7V5a4 4 0 1 1 8 0v2h1v8H3V7zm2 0h4V5a2 2 0 1 0-4 0z',
  pen: 'M11.3 1.3l3.4 3.4-8.8 8.8L1.5 14.5l1-4.4z',
  up: 'M8 2 14 9H10v5H6V9H2z',
};
const sv5 = (k, c = 'currentColor') => `<svg viewBox="0 0 16 16" width="12" height="12" fill="${c}" aria-hidden="true"><path d="${SV5[k]}"/></svg>`;
const STAT5 = [['hp', 'HP', '#ff6b7f'], ['atk', 'Attack', '#ff9a52'], ['spd', 'Attack speed', '#7ad8ff'], ['def', 'Defense', '#c9d6d2'], ['crit', 'Crit', '#ffd84a']];
const dots5 = (m) => `<span class="u5-gd">${m.skills.map((k) => `<i class="${k.t === 4 ? 's' : ''}" style="background:${G5[k.t]}"></i>`).join('')}</span>`;
const pct5 = (v) => `${Math.round(v * 100)}%`;
const pts5 = (p) => `${+p.toFixed(1)} ${p === 1 ? 'pt' : 'pts'}`;
// One survivalmon in a grid or a strip: its picture, level and a dot per skill grade. ring: in the team (it stays where it is
// in the grid); badge: [kind, text] at the corner (tm the team slot, tr T training, ev ! ready to evolve); a lock; HP if hurt.
// (1.41) the card's team row: an empty box with + for each free slot the player has (it is where a new one joins: the
// first is gold when it would join there; on a team member's card a tap moves it to the end)
const empties5 = (n, size, joining, movable = false) => Array.from({ length: Math.max(0, size - n) }, (_, i) => (movable
  ? `<button class="u5-es s32" data-mact="c5-end" aria-label="Move it to the last slot">${sv5('plus', '#5b7c82')}</button>`
  : `<div class="u5-es s32 ${joining && i === 0 ? 'in' : ''}">${sv5('plus', joining && i === 0 ? '#ffd84a' : '#5b7c82')}</div>`)).join('');
export const tile5 = (m, o = {}) => `<div class="u5-t ${o.ring ? 'ring' : ''} ${m.hp <= 0 ? 'out' : ''} ${o.cls || ''}" ${o.act ? `data-mact="${o.act}" data-id="${m.id}"` : ''} ${o.attrs || ''} title="${esc(monName(m))} · Lv ${m.level}">`
  + `<img class="px" src="${pic(m.species)}" alt="" draggable="false">${o.nolv ? '' : `<b class="lv">${m.level}</b>`}${o.nodots ? '' : dots5(m)}`
  + `${m.locked && !o.nolock ? `<i class="lk" title="Locked">${sv5('lock')}</i>` : ''}${o.badge ? `<i class="u5-cb ${o.badge[0]}">${o.badge[1]}</i>` : ''}`
  + `${!o.nohp && m.hp < 1 ? `<span class="hp ${m.hp <= 0 ? 'z' : m.hp < 0.3 ? 'low' : ''}"><i style="width:${Math.round(m.hp * 100)}%"></i></span>` : ''}`
  + `${o.check != null ? `<i class="ck">${o.check ? '✓' : ''}</i>` : ''}</div>`;
// the hero's picture cut to its pixels (the sprite has room around it), at a height
const heroCut5 = {};
function heroPic5(id, h) {
  const key = `${id}:${heroOutfit(id) || Meta.gender}`; // (their look can change: a set's outfit, a costume)
  let a = heroCut5[key];
  if (!a) {
    const c = artCanvas('hero', id);
    if (!c) return `<img class="px" src="${iconURL('hero', id, 2)}" alt="" style="height:${h}px">`;
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 20) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    if (x1 < 0) return `<img class="px" src="${iconURL('hero', id, 2)}" alt="" style="height:${h}px">`;
    const w = x1 - x0 + 1, hh = y1 - y0 + 1, o = document.createElement('canvas');
    o.width = w; o.height = hh;
    o.getContext('2d').drawImage(c, x0, y0, w, hh, 0, 0, w, hh);
    a = heroCut5[key] = { url: o.toDataURL(), w, h: hh };
  }
  return `<img class="px" src="${a.url}" alt="" style="height:${h}px;width:${Math.round((a.w * h) / a.h)}px">`;
}
// Power's box is sized by its digits (the font's digits aren't all as wide), so it only grows when Power gains a digit
const numBox5 = (t) => Math.ceil([...t].reduce((w, c) => w + (c === ',' ? 3.6 : 8.6), 0));
// The mon weapons the team teaches: all 14 in fixed cells, lit with their points (a swap only lights, dims or changes a number)
function weapons5(team) {
  const pts = teamPoints(team);
  return { n: Object.keys(pts).length, html: MW_IDS.map((l) => `<div class="${pts[l] ? '' : 'z'}" title="${esc(MW[l].n)}${pts[l] ? `: ${pts5(pts[l])}` : ''}"><img class="px" src="${mwIconURL(l)}" alt=""><b>${pts[l] ? +pts[l].toFixed(1) : ''}</b></div>`).join('') };
}
// how many attacks of each type the team has: 5 fixed cells, a type the team doesn't have is faded.
// (1.59) every attack counts, not only each survivalmon's own: in a run a survivalmon fires all of them (pet.js attacks)
// and the Attack type cards come for every attack's type (loot.js teamTypes)
const types5 = (team) => ATK_TYPE_IDS.map((id) => {
  const n = team.reduce((s, m) => s + m.skills.filter((k) => k.k === 'u' && SPECIES[k.sp] && atkType(k.sp) === id).length, 0), T = ATK_TYPES[id];
  return `<div class="${n ? '' : 'z'}" title="${esc(`${T.name}: ${T.desc}`)}"><div class="t"><img class="px" src="${icon(T.icon, 1)}" alt="">${n}</div><span>${esc(T.name)}</span></div>`;
}).join('');
// The team's passives, one row per slot in slot order. The ones that work for the whole team add up in a run (game.js
// applyTeamPassives), so a second one says the total; the others are the survivalmon's own.
const TEAMWIDE5 = { cry: (v) => `+${v} team damage`, star: (v) => `+${v} wild survivalmons`, nose: (v) => `+${v} coins, materials` };
const OWN5 = { swift: (v) => `attacks ${v} faster`, hide: (v) => `takes ${v} less damage`, vamp: (v) => `heals ${v} of its damage`, wind: (v) => `back up once a run, ${v} HP`, heart: (v) => `${v} more max HP`, claw: (v) => `${v} chance of double damage` };
// (1.59) every passive of every team member (a survivalmon can have two), a row each in slot order; its picture on its first row.
// Like a run (pet.js refresh): the same passive twice on one survivalmon counts once, its best grade.
const ownPassives5 = (m) => {
  const best = {};
  for (const k of m.skills) if (k.k === 'p' && PASSIVES[k.id] && (!best[k.id] || k.t > best[k.id].t)) best[k.id] = k;
  return Object.values(best);
};
const passiveRows5 = (team) => team.reduce((s, m) => s + ownPassives5(m).length, 0);
function passives5(team) {
  const own = team.map(ownPassives5);
  const tot = {}, cnt = {};
  for (const ks of own) for (const k of ks) if (TEAMWIDE5[k.id]) { tot[k.id] = (tot[k.id] || 0) + PASSIVES[k.id].vals[k.t]; cnt[k.id] = (cnt[k.id] || 0) + 1; }
  const rows = team.flatMap((m, i) => own[i].map((k, j) => {
    const P = PASSIVES[k.id], v = pct5(P.vals[k.t]);
    const eff = TEAMWIDE5[k.id] ? `${TEAMWIDE5[k.id](v)}${cnt[k.id] > 1 ? ` (+${pct5(tot[k.id])} in all)` : ''}` : (OWN5[k.id] ? OWN5[k.id](v) : skillDesc(k));
    return `<div title="${esc(`${monName(m)}: ${skillDesc(k)}`)}">${j ? '<i class="ps-in"></i>' : `<img class="px" src="${pic(m.species)}" alt="">`}<span class="n">${esc(P.name)}</span><span class="e">${esc(eff)}</span></div>`;
  }));
  return rows.join('') || `<div class="ps-no">${team.length ? 'No passives in this team' : ''}</div>`;
}
// short answers for the panels' i buttons (a toast, near where you tapped)
const INFO5 = {
  mw: 'Each basic mon in your team teaches your hero its own weapon for the run (a breed teaches both of its basic mons\'). Points from level 2 and 3 breeds and stars make them stronger. They come on level-up cards, up to 4 a run.',
  coins: 'Freeing a survivalmon gives coins of its basic mon. Spend them here to make that basic mon and all its breeds stronger, or on stars in a survivalmon\'s card.',
};

// (1.62) training's numbers in words: a time from minutes ('2 h 50 min', short: '2h 50m'), a chance ('1.3%'), the
// chance of at least one grade in a day of tries, and the average wait for one (in minutes)
const dur5 = (min, short = false) => {
  min = Math.ceil(min);
  if (min < 1) return short ? '<1m' : 'under a minute';
  const h = Math.floor(min / 60), d = Math.floor(h / 24), m = min % 60, hh = h % 24;
  if (short) return d ? `${d}d${hh ? ` ${hh}h` : ''}` : h ? `${h}h${m ? ` ${m}m` : ''}` : `${m}m`;
  return d ? `${d} d${hh ? ` ${hh} h` : ''}` : h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
};
const pc5 = (p) => `${+(p * 100).toFixed(1)}%`;
const TRIES_DAY = (24 * 3600000) / TRAIN_SKILL_EVERY, TRY_H = TRAIN_SKILL_EVERY / 3600000;
const perDay5 = (p) => 1 - Math.pow(1 - p, TRIES_DAY);
const avgWait5 = (p) => (TRAIN_SKILL_EVERY / p) / 60000;

// (1.54) the Survilection's rail and its groups (in the order ‹ › steps through them)
const DX5_TABS = ['mons', 'foes', 'cards', 'achv'];
const DX5_GROUPS = () => [['Basic mons', BASE_IDS], ['Level 1 breeds · same-mon', PURE_IDS], ['Level 1 breeds · mixed', MIXED_IDS], ['Level 2 breeds · first evolutions', EVOLVED_IDS], ['Level 3 breeds · final evolutions', FINAL_IDS], ...(LEG_IDS().length ? [['Legendaries', LEG_IDS()]] : [])];
// (1.65) a Legendary's special power in a few words (the mon card has its numbers)
const POW_SAY = { bolt: 'Every few seconds lightning strikes the strongest foe on the screen and stuns it.', wave: 'Every few seconds a wave of starry water pushes every foe around you back and slows it.', prism: 'Every few seconds a rainbow covers the team: every survivalmon\'s hit also burns, slows or poisons.' };
const DX5_CARD = '<svg viewBox="0 0 16 16" width="22" height="22" aria-hidden="true"><rect x="3" y="1.5" width="10" height="13" rx="1.6" fill="#f6e7b0" stroke="#c79a3c"/><rect x="4.6" y="3.2" width="6.8" height="5.6" rx=".8" fill="#6fb0d8"/><path d="M5 10.4h6M5 12.2h4" stroke="#c79a3c" stroke-width="1"/></svg>';
const DX5_CUP = 'M4 1.8h8v1.6h2.4v2.2a3.3 3.3 0 0 1-3.2 3.3A3.6 3.6 0 0 1 8.8 11v1.4h2.4v2H4.8v-2h2.4V11a3.6 3.6 0 0 1-2.4-2.1 3.3 3.3 0 0 1-3.2-3.3V3.4H4zM3 4.8v.8a1.9 1.9 0 0 0 1 1.6V4.8zm10 0h-1v2.4a1.9 1.9 0 0 0 1-1.6z';
// (1.54) the Spirit Shrine's rail, and an upgrade row's "now → next" in few words (like the Training Hall's)
const SH5_SECS = ['Attack', 'Guard', 'Wild', 'tree', 'research']; // ((1.56) tree: the Spirit tree, ui/tree_ui.js SpiritUI)
const STEP_N = /[+−-]?\d[\d,.]*%?/;
function stepLine(a, b) {
  const mb = b.match(STEP_N);
  if (!mb) return `${esc(a)} → <b>${esc(b)}</b>`;
  const ma = a && a.match(STEP_N);
  return `${ma ? esc(ma[0]) : '0'} → <b>${esc(mb[0])}</b> <span>${esc(b.slice(mb.index + mb[0].length).trim())}</span>`;
}

export const MonsUI = {
  // A full-screen page over the town (the town stops while it's open).
  // Every town page: one thin header (‹ Town at the left, the title, a few short chips, the page's
  // tools at the right), the page's body scrolling under it, and an optional footer button at the
  // bottom-right. Pages that still start with <h2>Title</h2> and a box-meta bar have them moved into
  // the header (long notes go to the top of the body).
  page(screen, html, o = {}) {
    this.bindListBars();
    if (screen !== 'ranch') this.freeSel = null; // leaving the Ranch ends Select
    if (this.lvOpen && this.lvOpen !== screen && !(screen === 'team' && this.lvOpen === 'team')) this.lvOpen = null;
    const same = this.screen === screen, top = same ? this.el.select.querySelector('.pg-body')?.scrollTop || 0 : 0;
    let title = o.title || '', chips = o.chips || '', note = '';
    const m = html.match(/^\s*<h2>([^<]*)<\/h2>/);
    if (m) { title = title || m[1]; html = html.slice(m[0].length); }
    const bm = html.match(/^\s*<div class="box-meta panel">([\s\S]*?)<\/div>/);
    if (bm && !/<div/.test(bm[1])) {
      html = html.slice(bm[0].length);
      for (const sp of bm[1].match(/<span[\s\S]*?<\/span>(?=\s*(<span|$))/g) || []) {
        const text = sp.replace(/<[^>]+>/g, '').trim();
        if (text.length > 28) note += `<p class="pg-note">${sp}</p>`; else chips += sp.replace(/^<span/, '<span class="pg-chip"');
      }
    }
    this.hideScreens();
    if (this.g.mode === 'town') this.g.modal = 'screen';
    this.screen = screen;
    const back = this.g.mode === 'town' ? 'Town' : 'Back';
    this.el.select.innerHTML = `<div class="pg pg-${screen} ${o.foot ? 'has-foot' : ''}">
      <header class="pg-head">
        <h2 class="pg-title">${esc(title)}</h2>
        <div class="pg-chips">${chips}</div>
        <div class="pg-tools">${o.tools || ''}</div>
        <button class="pg-x" data-act="back" aria-label="Back to ${back.toLowerCase()}">✕</button>
      </header>
      <div class="pg-body">${note}${html}${this.g.mode === 'town' && !o.noBuilding ? this.pageBuilding(screen) : ''}</div>
      ${o.foot ? `<div class="pg-foot">${o.foot}</div>` : ''}
      ${o.drawer || ''}
    </div>`;
    this.el.select.classList.remove('hidden');
    this.el.select.classList.add('as-page');
    const body = this.el.select.querySelector('.pg-body');
    if (body) body.scrollTop = top;
    this.pageTip(screen); // the beginner's guide, the first time this page opens
  },

  // ------------------------------------------------------------ starter eggs
  showStarter() {
    this.hideScreens();
    this.screen = 'starter';
    this.el.select.innerHTML = `${xBtn('data-act="back"', { label: 'Back', screen: true })}
      <h2>Choose your first egg</h2>
      <p class="sub-note">It hatches after a minute in the wild. Until then you run alone, and only after it hatches can you meet wild survivalmons.</p>
      <div class="starter-grid">
        ${STARTERS.map((id) => {
          const sp = SPECIES[id];
          return `<div class="starter-card panel clickable" data-starter="${id}">
            <img class="px egg-pick" src="${eggURL(sp.id, 3)}" alt="">
            <div class="name">${sp.name} egg</div>${types(sp)}
            <div class="desc">${esc(sp.desc)}</div>
          </div>`;
        }).join('')}
      </div>
      <button class="btn secondary" data-act="back">Back</button>`;
    this.el.select.classList.remove('hidden');
  },
  chooseStarter(id, story = false) {
    Analytics.track('egg_chosen', { species: id, story });
    Box.addEgg({ species: id, skills: [{ k: 'u', sp: id, t: 0 }, { k: 'p', id: Object.keys(PASSIVES)[Math.floor(Math.random() * 9)], t: 0 }], need: STARTER_HATCH, kind: 'starter' });
    if (story) return; // picked inside the opening: its run comes next
    Audio.play('hatch');
    this.g.toTown();
    this.g.banner(`Your ${SPECIES[id].name} egg is in the Hatchery`, '#ffe07a', false, 'Run in the wild to warm it: it hatches after 1:00 in the wild');
  },

  // ------------------------------------------------------------ hatching
  // Shows each newly hatched survivalmon in turn, then calls done.
  showHatched(mons, done) {
    if (!mons.length) { done?.(); return; }
    const mon = mons[0], sp = SPECIES[mon.species];
    this.g.modal = 'hatched';
    this.modalKind = 'hatching';
    this.hatchQueue = mons.slice(1); this.hatchDone = done;
    loadSheet(); // (1.58) the skill pictures, ready by the time the egg opens
    const isNew = Box.hatchedNew?.has(mon.id);
    this.openModal(`
      <div class="modal-box panel cut-box">
        <h2>Oh? Your egg is moving!</h2>
        <canvas class="cut" aria-label="Your egg hatching"></canvas>
        <div class="cut-skip">Tap to skip</div>
      </div>`);
    const box = this.el.modal.querySelector('.modal-box');
    playHatch(box.querySelector('canvas'), mon.species).then(() => {
      if (this.modalKind !== 'hatching') return;
      this.modalKind = 'hatched-mon';
      box.classList.remove('cut-box');
      box.innerHTML = `
        <h2>Your egg hatched!</h2>
        <div class="card loot-card pet-reveal">
          ${isNew ? '<span class="new-badge">New!</span>' : ''}
          ${types(sp)}
          <img class="px creature-big" src="${pic(mon.species)}" alt="">
          <div class="title">${esc(sp.name)}</div>
          <div class="small">${esc(sp.desc)}</div>
          <div class="sk-row">${skillChips(mon)}</div>
          <div class="small">${isNew ? 'A new survivalmon for your Journal! ' : ''}${Box.inTeam(mon.id) ? 'It joined your team.' : 'It waits at your Ranch.'}</div>
        </div>
        <div class="loot-actions"><button class="btn" data-mact="hatch-next">Welcome, ${esc(sp.name)}! <span class="key">E</span></button></div>`;
    });
  },
  hatchNext() {
    this.closeModal();
    this.g.modal = null;
    this.showHatched(this.hatchQueue || [], this.hatchDone);
  },

  // ------------------------------------------------------------ (1.40) the top bar and a page in the new look
  // The bar: the hero and their Rank, then what you have (coins, Skyfall Shards, Spirit, Starseeds once the tower is open,
  // and the four materials), Power at the right end and ✕. When Power changes on the same page, the change floats to its
  // left for a moment, over empty space, so nothing else moves.
  // (1.54) end: what sits at the right end instead of ✕ (the town puts room there for ⚙️ and 📋 Menu)
  bar5(screen, end = null) {
    const h = Meta.hero, total = powers(evalTown(h)).total, last = this.pw5;
    const d = last && last.screen === screen ? total - last.total : 0;
    this.pw5 = { screen, total };
    const cur = (ic, n, name) => `<span class="u5-gc" title="${esc(name)}: ${fmt5(n)}"><img class="px" src="${icon(ic, 2)}" alt="${esc(name)}">${short5(n)}</span>`;
    const t = fmt5(total);
    return `<div class="u5-gb">
      <span class="u5-gh">${heroPic5(h, 22)}<b>${esc(Meta.heroName(h))}</b><span>Rank ${Ranger.rank(h)}</span></span>
      <span class="u5-gcs">${cur('coin', Meta.coins, 'Coins')}${cur('shard', Meta.shards, 'Skyfall Shards')}${cur('spirit', Meta.spirit, 'Spirit Drops')}${Infini.open || Meta.starseeds ? cur('starseed', Meta.starseeds, 'Starseeds') : ''}${MAT_KEYS.map((k) => cur(MATERIALS[k].icon, Meta.data.mats[k] || 0, MATERIALS[k].name)).join('')}</span>
      <span class="u5-sp"></span>
      <button class="u5-gp" data-mact="pw-stats" title="Power: your hero and team together. Tap for Stats" aria-label="Power ${t}: open Stats">${d ? `<em class="pf ${d > 0 ? 'up' : 'dn'}">(${d > 0 ? '+' : '−'}${fmt5(Math.abs(d))})</em>` : ''}${sv5('bolt')}<b style="min-width:${numBox5(t)}px">${t}</b></button>
      ${end ?? `<button class="u5-x" data-act="back" aria-label="Back to town">${sv5('x')}</button>`}</div>`;
  },
  // A page in the new look: the bar, then the grid on the left (its title row with sort and filter) and a panel on the right.
  // (1.42) rail: a column of section buttons at the left (the Merchant, the Bag)
  page5(screen, { title, mid = '', tools = '', grid, panel, drawer = '', rail = '', end = null }) {
    this.bindListBars();
    if (screen !== 'ranch') this.freeSel = null; // leaving the Ranch ends Select
    if (this.lvOpen && this.lvOpen !== screen) this.lvOpen = null;
    const same = this.screen === screen, top = same ? this.el.select.querySelector('.u5-g')?.scrollTop || 0 : 0, dTop = same ? this.el.select.querySelector('.lv-drawer')?.scrollTop || 0 : 0;
    // (1.62 fix) a new page starts with no card or panel left from the last one (reopen5 opens them again on the same page)
    if (!same) { this.sheetId = null; this.pick5 = false; this.swapOut5 = null; this.limPick = null; this.bld5 = null; this.up5 = null; this.trBack = null; }
    this.hideScreens();
    if (this.g.mode === 'town') this.g.modal = 'screen';
    this.screen = screen;
    this.el.select.innerHTML = `<div class="pg u5 pg-${screen}">${this.bar5(screen, end)}
      <div class="u5-bd">${rail}<div class="u5-lf"><div class="u5-h"><div class="u5-ti">${title}</div>${mid}<span class="u5-sp"></span><div class="u5-tools">${tools}</div></div>${grid}</div>
      <aside class="u5-pn">${panel}</aside></div>${drawer}</div>`;
    this.el.select.classList.remove('hidden');
    this.el.select.classList.add('as-page');
    const g = this.el.select.querySelector('.u5-g');
    if (g) g.scrollTop = top;
    const dr = dTop && this.el.select.querySelector('.lv-drawer');
    if (dr) dr.scrollTop = dTop; // (1.68) a tap in the filter leaves it where it was
    this.pageTip(screen);
    if (!sheetReady()) loadSheet().then(() => { if (this.screen === screen) ({ team: () => this.relist('team'), ranch: () => this.relist('ranch'), bag: () => this.showBag() })[screen]?.(); }); // the coin and weapon pictures
  },
  // each survivalmon's Power (with the hero's bonuses for the team), for sorting and the card
  pw5map() {
    const ev = evalTown(Meta.hero);
    return new Map(Box.mons.map((m) => [m.id, teamMonStats(m, ev.stats, ev.team).power]));
  },
  // a building's panel over the page (from a locked slot); it stays open while you build
  showBld5(id) {
    this.bld5 = id;
    this.openModal(`<div class="modal-box panel u5-bldbox">${xBtn('data-mact="bld5-close"')}<div class="u5-bldt">${esc(BUILDINGS[id].name)}</div>${this.buildingPanel(id)}</div>`);
    this.modalKind = 'bld5';
    if (this.g.mode === 'town') this.tip('upgrade'); // the first time only
  },
  // after a page is drawn again: the card or the building panel that was open opens again
  reopen5() {
    if (this.bld5) { this.showBld5(this.bld5); return; }
    if (this.up5) { this.showUp5(this.up5); return; }
    if (this.sheetId != null) { if (Box.get(this.sheetId)) this.showMonSheet(this.sheetId); else this.closeMonSheet(); }
  },

  // ------------------------------------------------------------ (1.40) the Wild screen: choose your team
  // Left: every survivalmon (the team marked where they are). Right: the hero (tap to change), the team's slots, its attack
  // types, the mon weapons it teaches with their points, its passives, and Go. The gate (or Infiniwild's Depth) is the title.
  renderWild5() {
    const team = Box.team(), hero = Meta.hero, size = Box.teamSize(), inf = Infini.on, depth = inf ? Infini.start(hero) : 0;
    const pw = this.pw5map(), pool = viewMons('team', Box.mons, pw);
    this.sheetList = pool.map((m) => m.id);
    const slot = new Map(team.map((m, i) => [m.id, i + 1]));
    const grid = !Box.mons.length ? `<p class="u5-none">${Box.eggs.length ? 'Your first egg is still warming in the Hatchery. Run alone for now!' : 'No survivalmons yet.'}</p>`
      : pool.length ? `<div class="u5-g">${pool.map((m) => tile5(m, { act: 'mon-open', ring: slot.has(m.id), badge: slot.has(m.id) ? ['tm', slot.get(m.id)] : null })).join('')}</div>`
        : '<p class="u5-none">None match these filters.</p>';
    const tier = Meta.pickedTier();
    const title = inf ? `<span style="color:#ff4f6d">Infiniwild</span>`
      : Meta.gates ? `<button class="u5-gate" data-mact="gate-map" style="--gc:${gateColor(tier)}" aria-label="Gate map: pick a gate">${sv5('gate', gateColor(tier))}${esc(gateName(tier))}${sv5('chev', '#93ada9')}</button>`
        : 'Into the wild';
    const mid = (inf ? `<span class="u5-depth">${this.depthPicker()}</span>` : '')
      + (Meta.bagSize() ? `<span class="u5-ch" title="Items in your bag: B in a run"><img class="px" src="${icon('bag', 2)}" alt="Bag">${Meta.bagSize()}</span>` : '')
      + (Box.mons.length && !inf ? '<span class="u5-mu hint5">tap one to see it</span>' : '');
    const W = weapons5(team);
    const slots = Array.from({ length: 5 }, (_, i) => (team[i] ? tile5(team[i], { act: 'mon-open', cls: 's36', badge: ['tm', i + 1] })
      : i < size ? '<div class="u5-es" title="An empty slot: tap a survivalmon"></div>'
        : `<button class="u5-es lock" data-mact="bld5" data-b="gate" aria-label="More slots: upgrade the gate building">${sv5('lock')}</button>`)).join('');
    const panel = `<div class="u5-tm"><button class="u5-hro" data-mact="hero5" aria-label="Change hero: ${esc(Meta.heroName(hero))}">${heroPic5(hero, 40)}</button>${slots}</div>
      <div class="u5-at">${types5(team)}</div>
      <div class="u5-l">Mon weapons <b>${W.n}</b><span class="u5-sp"></span>weapon points · up to ${MW_SLOTS} a run <button class="u5-ii" data-mact="info5" data-k="mw" aria-label="About mon weapons">i</button></div>
      <div class="u5-wp">${W.html}</div>
      <div class="u5-l">Passives</div><div class="u5-ps" style="--n:${Math.max(5, passiveRows5(team))}">${passives5(team)}</div>
      <span class="u5-sp"></span>${inf ? `<div class="u5-dn">${this.depthNote()}</div>` : ''}
      <div class="ch-go">${this.artSlots()}<button class="u5-b y u5-go" data-act="go">${sv5('play')}${inf ? `Depth ${depth}` : 'Go'}</button></div>`; // (1.72) the artifact slots (chest_ui.js)
    const knewTeam = Meta.tipSeen('b_team');
    this.page5('team', { title, mid, tools: Box.mons.length ? listTools('team') : '', grid, panel, drawer: lvDrawer('team', this.lvOpen === 'team') });
    if (Artifacts.any) this.tip('artslot'); // (1.72)
    if (knewTeam) this.tip('pick140'); else Meta.markTip('pick140'); // (1.40) the new look, for players who knew the old one (1.42 fix: not for new players)
    this.reopen5();
  },
  // the hero picker: a small window of the heroes (a locked one says how to unlock it)
  showHero5() {
    const hero = Meta.hero;
    this.openModal(`<div class="modal-box panel u5-heroes">${xBtn('data-mact="m5-close"')}<div class="u5-bldt">Your hero</div>
      <div class="hero-pick">${HEROES.map((h) => `<button class="hero-chip ${h.id === hero ? 'sel' : ''} ${Meta.isHeroUnlocked(h.id) ? '' : 'locked'}" data-pickhero="${h.id}">
        ${heroPic5(h.id, 44)}<span>${Meta.isHeroUnlocked(h.id) ? esc(Meta.heroName(h.id)) : '🔒'}</span><small>${esc(HERO_BOOST[h.id]?.text || '')}</small></button>`).join('')}</div></div>`);
    this.modalKind = 'hero5';
  },

  // ------------------------------------------------------------ (1.40) the Ranch
  // The same grid and tiles as the Wild screen (plus T training and ! ready to evolve); the panel has the Ranch's things:
  // training spots, who is ready to evolve, the coins of each basic mon and their upgrades, and Free several (Select).
  showRanch() {
    for (const id of Box.data.team) Box.leaveTraining(id); // (1.45) team members don't train (old saves could)
    this.settleTrain5();
    const list = viewMons('ranch', Box.mons, listView('ranch').sort === 'power' ? this.pw5map() : null);
    this.sheetList = list.map((m) => m.id); // ‹ › on a card step through this order
    const selecting = !!this.freeSel, sel = this.freeSel || new Set();
    const team = Box.team(), slot = new Map(team.map((m, i) => [m.id, i + 1]));
    const flag = (m) => (Box.isTraining(m.id) ? ['tr', 'T'] : Box.canEvolve(m) ? ['ev', '!'] : slot.has(m.id) ? ['tm', slot.get(m.id)] : null);
    const tile = (m) => {
      const inTeam = slot.has(m.id), act = !selecting ? 'mon-open' : inTeam ? 'free-locked' : 'free-pick';
      return tile5(m, { act, ring: inTeam, badge: flag(m), cls: `${selecting && inTeam ? 'dim' : ''} ${sel.has(m.id) ? 'picked' : ''}`, check: selecting && !inTeam ? sel.has(m.id) : null });
    };
    const grid = Box.isEmpty ? '<p class="u5-none">No survivalmons yet. Your first egg is warming in the Hatchery.</p>'
      : list.length ? `<div class="u5-g">${list.map(tile).join('')}</div>` : '<p class="u5-none">None match these filters.</p>';
    let panel;
    if (selecting) {
      const chosen = [...sel].map((id) => Box.get(id)).filter(Boolean), freeable = chosen.filter((m) => !m.locked);
      const pay = {};
      for (const m of freeable) for (const [l, n] of Object.entries(Box.freeValue(m))) pay[l] = (pay[l] || 0) + n;
      const allLocked = chosen.length && chosen.every((m) => m.locked);
      panel = `<div class="u5-l">Free several <b>${sel.size} chosen</b><span class="u5-sp"></span>tap survivalmons to choose them</div>
        <div class="u5-pay">${Object.keys(pay).length ? Object.entries(pay).map(([l, n]) => `<span><img class="px" src="${coinURL(l)}" alt="">+${n}</span>`).join('') : '<span class="u5-mu">Freeing gives coins of each one\'s basic mon. Your team and locked ones stay.</span>'}</div>
        ${chosen.length > freeable.length ? `<div class="u5-mu">${chosen.length - freeable.length} locked: ${chosen.length - freeable.length === 1 ? 'it stays' : 'they stay'}</div>` : ''}
        <div class="u5-row"><button class="u5-b" data-mact="free-all">All shown</button><button class="u5-b" data-mact="free-none">Clear</button><button class="u5-b" data-mact="sel-lock" ${chosen.length ? '' : 'disabled'}>${sv5('lock')}${allLocked ? 'Unlock' : 'Lock'}</button></div>
        <span class="u5-sp"></span>
        <div class="u5-row"><button class="u5-b gh" data-mact="free-cancel" style="flex:1">Cancel</button><button class="u5-b red" data-mact="free-go" style="flex:2" ${freeable.length ? '' : 'disabled'}>${this.freeSure ? `Tap again: free ${freeable.length}` : `Free ${freeable.length}`}</button></div>`;
    } else {
      const spots = Box.trainSpots(), most = 2 + BUILDINGS.ranch.bonus.spots[BUILDINGS.ranch.bonus.spots.length - 1];
      const inTr = Box.trainingMons(), evo = list.filter((m) => Box.canEvolve(m)); // (1.45 fix: the spots were read as plain ids and always looked empty)
      const allEvo = Box.mons.filter((m) => Box.canEvolve(m)).length;
      // (1.62) under each one training: the time to its next level (max: Lv 70, it trains for grades only)
      const trCap = (m) => { const ti = Box.trainInfo(m); return ti.toNext !== null ? dur5(ti.toNext, true) : 'max'; };
      const trCells = Array.from({ length: most }, (_, i) => (inTr[i] ? `<div class="u5-trc">${tile5(inTr[i], { act: 'mon-open', cls: 's36', badge: ['tr', 'T'] })}<span>${trCap(inTr[i])}</span></div>`
        : i < spots ? `<button class="u5-es" data-mact="info5" data-k="trspot" aria-label="An empty training spot">${sv5('plus', '#5b7c82')}</button>`
          : `<button class="u5-es lock" data-mact="bld5" data-b="ranch" aria-label="More spots: upgrade the Ranch">${sv5('lock')}</button>`)).join('');
      const coins = ownLines().map((l) => { const L = Box.upLevel(l);
        return `<button class="u5-cn" data-mact="up5" data-line="${l}" aria-label="${esc(SPECIES[l].name)} coins and upgrade"><span class="cp"><img class="px" src="${coinURL(l)}" alt="">${L ? `<i>${L}</i>` : ''}</span><b>${short5(Box.speciesCoins(l))}</b></button>`; }).join('');
      panel = `<div class="u5-l">Training <b>${inTr.length} of ${spots}</b><span class="u5-sp"></span>${inTr.length ? `+${Box.trainRate()} EXP a min · next level in` : 'tap one, then Train on its card'} <button class="u5-ii" data-mact="tr-info" aria-label="How training works">i</button></div>
        <div class="u5-row u5-tr">${trCells}</div>
        <div class="u5-l">Ready to evolve <b>${allEvo}</b></div>
        <div class="u5-row u5-ev">${evo.slice(0, 6).map((m) => tile5(m, { act: 'mon-open', cls: 's36', badge: ['ev', '!'] })).join('')}${evo.length > 6 ? `<span class="u5-mu">+${evo.length - 6}</span>` : ''}${allEvo ? '' : '<span class="u5-mu">none yet: they evolve at a level with the right stone</span>'}</div>
        <div class="u5-l">Basic mon upgrades<span class="u5-sp"></span>coins of each kind, for stars too <button class="u5-ii" data-mact="info5" data-k="coins" aria-label="About coins">i</button></div>
        <div class="u5-cns">${coins}</div>
        <span class="u5-sp"></span>${Box.isEmpty ? '' : '<button class="u5-b u5-go" data-mact="free-mode">Free several</button>'}`;
    }
    const n = Box.mons.length, knewRanch = Meta.tipSeen('b_ranch');
    this.page5('ranch', { title: 'Ranch', mid: `<span class="u5-mu">${list.length === n ? `${n} survivalmon${n === 1 ? '' : 's'}` : `${list.length} of ${n} shown`}</span>`,
      tools: Box.isEmpty ? '' : listTools('ranch'), grid, panel, drawer: lvDrawer('ranch', this.lvOpen === 'ranch') });
    if (knewRanch) this.tip('ranch140'); else Meta.markTip('ranch140'); // (1.42 fix: not for new players)
    if (!selecting) this.reopen5();
  },
  // EXP trained so far is paid (the Ranch and a training card show it), and a level reached says so
  settleTrain5() {
    for (const t of Box.settleTraining()) if (t.levels.length) this.toast(`${monName(t.mon)} trained up to Lv ${t.mon.level}!`);
  },
  // (1.62) How training works: the rules in numbers (EXP a minute and what a level takes, the grade tries and their odds)
  // and each one training now. From the Ranch's i, or the card's (closing goes back to that card: this.trBack).
  showTrainInfo() {
    this.settleTrain5();
    const rate = Box.trainRate(), RL = Meta.buildingLevel('ranch'), up = BUILDINGS.ranch.bonus.rate[RL - 1] || 0;
    const C = TRAIN_SKILL_CHANCE, lvRow = (a, b) => { let x = 0; for (let L = a; L < b; L++) x += petXpFor(L);
      return `<tr><td>Lv ${a} → ${b}</td><td>${fmt5(x)} EXP</td><td>${dur5(x / rate)}</td></tr>`; };
    const inTr = Box.trainingMons();
    const rows = inTr.map((m) => { const ti = Box.trainInfo(m);
      return `<div class="u5-tir"><img class="px" src="${pic(m.species)}" alt=""><div><b>${esc(monName(m))} <span class="u5-mu">Lv ${m.level}</span></b>
        <span>${ti.toNext === null ? `No more EXP at Lv ${MAX_PET_LEVEL}` : `Lv ${m.level + 1} in <b>${dur5(ti.toNext)}</b>${m.level + 1 < MAX_PET_LEVEL ? ` · Lv ${MAX_PET_LEVEL} in ${dur5(ti.toMax)}` : ''}`}</span>
        <span>${ti.chance ? `<b>${pc5(ti.chance)}</b> chance of a grade in <b>${dur5(ti.nextTry / 60000)}</b>` : 'Every skill is S: no more grades'}</span>
        ${ti.got === null ? '' : `<span class="u5-mu">Since it started: +${fmt5(ti.got)} EXP, ${ti.ups} grade${ti.ups === 1 ? '' : 's'}</span>`}</div></div>`; }).join('')
      || '<p class="u5-mu">None training. Tap a survivalmon, then Train on its card.</p>';
    this.openModal(`<div class="modal-box panel u5-trbox">${xBtn('data-mact="tr-close"')}
      <div class="u5-bldt">How training works</div>
      <div class="u5-tig"><div class="u5-tic">
        <div class="u5-tih">EXP</div>
        <p><b>+${rate} EXP a minute</b> for each one training. It's ${TRAIN_XP_PER_MIN} at Ranch Lv 1 and +25% for each level after${RL > 1 ? ` (yours is Lv ${RL}: +${Math.round(up * 100)}%)` : ''}. It keeps going with the game closed, up to Lv ${MAX_PET_LEVEL}.</p>
        <table class="ag-t u5-tit"><tr><th>Level</th><th>Takes</th><th>At ${rate} a min</th></tr>${lvRow(10, 11)}${lvRow(30, 31)}${lvRow(50, 51)}${lvRow(69, 70)}${lvRow(1, 70)}</table>
        <div class="u5-tih">Grades</div>
        <p>Every ${TRY_H} hours in a spot it gets one try: <b>${pc5(C.basic)}</b> for a basic mon, <b>${pc5(C.other)}</b> for a breed. A hit raises one of its skills that isn't S yet by one grade (D → C → B → A → S), picked at random.</p>
        <p>That's about <b>${pc5(Math.round(perDay5(C.basic) * 100) / 100)}</b> a day for a basic mon and <b>${pc5(Math.round(perDay5(C.other) * 100) / 100)}</b> for a breed: one grade every ${dur5(avgWait5(C.basic))} on average (a breed: ${dur5(avgWait5(C.other))}). The Ranch's level speeds up EXP, not grades.</p>
      </div><div class="u5-tic">
        <div class="u5-tih">Training now <span class="u5-mu">${inTr.length} of ${Box.trainSpots()}</span></div>
        ${rows}
      </div></div></div>`);
    this.modalKind = 'trinfo';
  },
  // one basic mon's coins and its upgrade (a coin on the Ranch's panel)
  showUp5(l) {
    this.up5 = l;
    const c = Box.upCost(l), have = Box.speciesCoins(l), L = Box.upLevel(l);
    this.openModal(`<div class="modal-box panel u5-upbox">${xBtn('data-mact="up5-close"')}
      <div class="u5-uph"><img class="px" src="${coinURL(l)}" alt=""><div><div class="u5-bldt">${esc(SPECIES[l].name)} coins</div><div class="u5-mu">You have <b>${fmt5(have)}</b>. Free ${esc(SPECIES[l].name)}s and their breeds for more.</div></div></div>
      <div class="u5-upr"><b>Upgrade Lv ${L}</b><span>${L ? `+${Math.round(Box.upBonus(l) * 100)}% damage and HP` : 'no upgrades yet'} for ${esc(SPECIES[l].name)} and all its breeds</span></div>
      ${c === null ? '<div class="u5-upr"><b>Max level</b></div>' : `<button class="u5-b y" data-mact="sp-up" data-line="${l}" ${have >= c ? '' : 'disabled'}>${sv5('up')}Lv ${L + 1}: +${Math.round((Box.upBonus(l) + (L < 20 ? 0.08 : 0.03)) * 100)}% · <img class="px" src="${coinURL(l)}" alt="">${c}</button>`}</div>`);
    this.modalKind = 'up5';
  },

  // ------------------------------------------------------------ (1.40) the card: one survivalmon up close
  // The same card on both screens; only its last rows differ. On the Wild screen: Add to the team (with a full team it asks
  // which one leaves: the team glows, tap one) or Take out, and the card stays open. On the Ranch: evolve, stars, train, lock, free and rename. ‹ › and a swipe step
  // through the grid as it's sorted and filtered right now (this.sheetList), and the ones before and after peek in.
  showMonSheet(id, renaming = false) {
    const m = Box.get(id);
    if (!m) return;
    if (this.sheetId !== id) { this.swapOut5 = null; this.pick5 = false; }
    this.sheetId = id;
    const wild = this.screen === 'team';
    if (!wild && Box.isTraining(id)) this.settleTrain5(); // (1.62) its EXP so far is paid first: the bar, level and numbers
    const sp = SPECIES[m.species], s = monStats(m), t = sp.types[0];
    const ev = evalTown(Meta.hero), pwOf = (x) => teamMonStats(x, ev.stats, ev.team).power;
    const order = (this.sheetList || []).filter((i) => Box.get(i)), at = order.indexOf(id), n = order.length;
    const prev = at >= 0 && n > 1 ? Box.get(order[(at - 1 + n) % n]) : null, next = at >= 0 && n > 2 ? Box.get(order[(at + 1) % n]) : at >= 0 && n === 2 ? prev : null;
    const team = Box.team(), k = team.indexOf(m) + 1, size = Box.teamSize();
    const stage = (x, px) => `<div class="u5-stg" style="--g:${TYPES[SPECIES[x.species].types[0]].color};width:${px}px;height:${px}px"><div class="gl"></div><div class="sh" style="width:${Math.round(px * 0.55)}px"></div><img class="px" src="${pic(x.species)}" alt="" style="width:${Math.round(px * 0.92)}px;height:${Math.round(px * 0.92)}px"></div>`;
    const nameRow = renaming
      ? `<input class="name-input mon-name-input u5-nin" maxlength="14" value="${esc(monName(m))}" aria-label="Name" autocomplete="off" spellcheck="false" enterkeyhint="done"><button class="u5-b sm y" data-mact="mon-rename-save" data-id="${m.id}">Save</button>`
      : `<span class="u5-nm">${esc(monName(m))}</span>${k ? `<i class="u5-cb tm in">${k}</i>` : ''}${wild ? '' : `<button class="u5-ed" data-mact="mon-rename" data-id="${m.id}" aria-label="Rename">${sv5('pen')}</button>`}`;
    const need = petXpFor(m.level);
    const lvBits = wild ? (m.stars ? `<span class="u5-st">${'★'.repeat(m.stars)}</span>` : '')
      : m.level >= LIMIT_LEVEL ? '<span class="u5-lim">The limit is broken</span>'
        : m.level >= MAX_PET_LEVEL ? `<button class="u5-b sm" data-mact="lim-open" data-id="${m.id}">Break the limit</button>`
          : `<span class="u5-xp" title="EXP ${Math.floor(m.xp)} of ${need}"><i style="width:${Math.min(100, (m.xp / need) * 100).toFixed(0)}%"></i></span><span class="u5-xpn">${fmt5(Math.floor(m.xp))} / ${fmt5(need)} EXP</span>`;
    const hurt = m.hp < 1 ? `<span class="u5-hpl ${m.hp <= 0 ? 'z' : ''}" title="HP ${Math.round(m.hp * 100)}%"><i style="width:${Math.round(m.hp * 100)}%"></i></span>${m.hp <= 0 ? '<span class="u5-mu">Fainted</span>' : ''}` : ''; // (1.41) no Heal here: healing is the Clinic's
    const AT = ATK_TYPES[atkType(m.species)];
    const cell = ([key, label, col]) => `<div>${sv5(key, col)}<b>${key === 'def' || key === 'crit' ? `${s[key]}%` : fmt5(s[key])}</b><span>${label}</span></div>`;
    // (1.61) an attack's real numbers, the ones that change with its grade in the grade's colour; D–S opens them at
    // every grade under it (this.atkGr: which one is open, 'mon id:skill index')
    const skills = m.skills.map((x, i) => {
      const u = x.k === 'u' && !!SPECIES[x.sp]?.q, open = u && this.atkGr === `${m.id}:${i}`;
      const gr = u ? `<button class="u5-grb ${open ? 'on' : ''}" data-mact="atk-grades" data-id="${m.id}" data-i="${i}" aria-expanded="${open}" title="Its numbers at every grade">D–S</button>` : '';
      return `<div class="u5-sf">${msGrade(x)}<div><div class="n">${esc(skillName(x))}${x.k === 'u' ? atkTag(atkType(x.sp)) : '<span class="u5-mu">passive</span>'}${gr}</div><div class="d">${u ? toHTML(attackInfoMon(m, x, s, ev), x.t) : esc(skillDesc(x))}</div>${open ? gradeHTML(attackGrades(m, x, s, ev), x.t) : ''}</div></div>`;
    }).join('')
      // (1.65) a Legendary's special power (a breed of two has both), and how often it can still breed
      + legendPower(sp).map((p) => `<div class="u5-sf leg"><span class="ms-g">${powIcon(p)}</span><div><div class="n">${POWER_NAME[p]}<span class="u5-legt">special power</span></div><div class="d">${esc(powerInfoMon(m, p, s, ev))}</div></div></div>`).join('')
      + (sp.legend ? `<div class="u5-sf leg"><span class="ms-g"><img class="px" src="${eggURL(null, 2)}" alt="" style="width:26px;height:26px;object-fit:contain"></span><div><div class="n">Breeding</div><div class="d">${!sp.solo ? 'A breed of two Legendaries doesn\'t breed.' : breedsLeft(m) ? `From Lv ${LEGEND.breedLv}, only with a different Legendary. It stays yours, and it can breed <b>${breedsLeft(m)}</b> more time${breedsLeft(m) === 1 ? '' : 's'}.` : 'It has bred 2 times: that was the last one.'}</div></div></div>` : '');
    const teach = Object.entries(monPoints(m)).map(([l, p]) => `<span class="w"><img class="px" src="${mwIconURL(l)}" alt="">${esc(MW[l].n)} <b>+${pts5(p)}</b></span>`).join('');
    let tail;
    if (wild && !k) {
      // not in the team: Add to the team. With room it joins at once; with a full team Add asks which one leaves (the team
      // glows; tap one to switch). The card stays open and the rows keep their size, so nothing moves.
      const room = team.length < size, pick = !room && this.pick5 && m.hp > 0;
      const strip = team.map((x) => tile5(x, { act: pick ? 'c5-switch' : null, nolv: true, nodots: true, nolock: true, nohp: true, cls: `s32 ${pick ? 'glow' : ''}` })).join('')
        + empties5(team.length, size, true);
      tail = `<div class="u5-sw"><span class="u5-mu lb">${room ? 'Joins' : 'Team'}</span>${strip}<span class="u5-sp"></span><span class="u5-mu hint ${pick ? 'on' : ''}">${room ? 'an empty slot' : pick ? 'tap one' : 'the team is full'}</span></div>
        <div class="u5-bt">${pick ? `<button class="u5-b gh" data-mact="c5-cancel" style="flex:1">Cancel</button><div class="u5-msg" style="flex:2">Choose one to switch out</div>`
          : `<button class="u5-b gh" data-mact="mon-close" style="flex:1">Not now</button><button class="u5-b y" data-mact="${room ? 'c5-add' : 'c5-pick'}" data-id="${m.id}" style="flex:2" ${m.hp <= 0 ? 'disabled title="Fainted: heal it first"' : ''}>${m.hp <= 0 ? 'Fainted: heal it first' : 'Add to the team'}</button>`}</div>`;
    } else if (wild) {
      tail = `<div class="u5-sw"><span class="u5-mu lb">Slot</span>${team.map((x, i) => tile5(x, { act: x === m ? null : 'c5-move', attrs: `data-slot="${i}"`, nolv: true, nodots: true, nolock: true, nohp: true, ring: x === m, badge: x === m ? ['tm', i + 1] : null, cls: 's32' })).join('')}${empties5(team.length, size, false, true)}<span class="u5-sp"></span><span class="u5-mu hint">tap another slot to move it</span></div>
        <div class="u5-bt"><button class="u5-b gh" data-mact="c5-takeout" data-id="${m.id}" style="flex:1">Take out</button><button class="u5-b y" data-mact="mon-close" style="flex:2">Done</button></div>`;
    } else {
      const evo = Box.evoInfo(m), can = Box.canEvolve(m), st = Box.stars(m), cost = Box.starCost(m), line = sp.lines.reduce((a, b) => (Box.speciesCoins(b) > Box.speciesCoins(a) ? b : a));
      const evoBox = !evo ? '<div class="u5-bx"><div class="tx"><b>Final form</b><span>it has no more evolutions</span></div></div>'
        : `<div class="u5-bx"><img class="px ei" src="${pic(evo.into)}" alt="" ${Box.known(evo.into) ? '' : 'style="filter:brightness(0) opacity(.5)"'}><div class="tx"><b>${Box.known(evo.into) ? esc(SPECIES[evo.into].name) : 'A new evolution'}</b><span>${can ? `${esc(STONES[evo.item].name)} ✓` : `Lv ${evo.level} · ${evo.items.map((i) => esc(STONES[i].name)).join(' or ')}`}</span></div><button class="u5-b sm ${can ? 'y' : ''}" ${can ? `data-mact="c5-evolve" data-id="${m.id}"` : 'disabled'}>Evolve</button></div>`;
      const starBox = `<div class="u5-bx"><div class="tx"><span class="u5-st">${'★'.repeat(st)}<i>${'★'.repeat(STAR_MAX - st)}</i></span><span>${st ? `+${Math.round(st * STAR_BONUS * 100)}% damage and HP` : 'no stars yet'}</span></div>${cost === null ? '<span class="u5-mu" style="width:66px;text-align:center">all 5</span>' : `<button class="u5-b sm" data-mact="star" data-id="${m.id}" ${Box.coinsFor(m) >= cost ? '' : 'disabled'} title="Star up: ${cost} coins (you have ${Box.coinsFor(m)})">${sv5('up', '#ffd84a')}<img class="px" src="${coinURL(line)}" alt="coins">${cost}</button>`}</div>`;
      const fv = Object.entries(Box.freeValue(m));
      // (1.45) Train looks like a button that works; when it can't start it says why (in a run left open, spots full, nothing left)
      // (1.55) a team member can train: it leaves the team, which the button's tooltip says
      const why = Box.isTraining(m.id) ? 'on' : Box.trainCheck(m);
      const trainBtn = why === 'on' ? `<button class="u5-b" data-mact="train" data-id="${m.id}" style="width:112px">Stop training</button>`
        : why === 'ok' ? `<button class="u5-b tr" data-mact="train" data-id="${m.id}" style="width:112px"${Box.inTeam(m.id) ? ' title="It leaves the team while it trains"' : ''}>Train</button>`
          : `<button class="u5-b" disabled style="width:112px" title="${why === 'run' ? 'It\'s in the run you left open: finish that run first' : why === 'full' ? 'Every training spot is taken: stop one, or upgrade the Ranch' : 'Lv 70 and every skill at S: nothing left to train'}">${why === 'run' ? 'In a run' : why === 'full' ? 'Spots full' : 'Fully trained'}</button>`;
      // (1.62) training in numbers: EXP a minute and when the next level comes, the grade chance and when it's tried.
      // One not training shows what it would get. Its i opens How training works.
      const ti = Box.trainInfo(m);
      const expTx = ti.toNext === null ? `No more EXP at Lv ${MAX_PET_LEVEL}` : `<b>+${ti.rate} EXP</b> a min · Lv ${m.level + 1} in <b>${dur5(ti.toNext)}</b>`;
      const grTx = !ti.chance ? 'every skill is S' : ti.on ? `<b>${pc5(ti.chance)}</b> chance of a grade in <b>${dur5(ti.nextTry / 60000)}</b>` : `<b>${pc5(ti.chance)}</b> chance of a grade every ${TRY_H} h`;
      const trLine = why === 'done' ? '' : `<div class="u5-trn">${ti.on ? '<i class="u5-cb tr in" title="Training">T</i>' : '<span class="lb">If it trains</span>'}<span class="tx">${expTx} · ${grTx}</span><button class="u5-ii" data-mact="tr-info" aria-label="How training works">i</button></div>`;
      tail = `${trLine}<div class="u5-up">${evoBox}${starBox}</div>
        <div class="u5-ac">${trainBtn}<button class="u5-b gh" data-mact="mon-lock" data-id="${m.id}" style="width:84px">${sv5('lock')}${m.locked ? 'Unlock' : 'Lock'}</button><span class="u5-sp"></span>
          <button class="u5-b gh fr" data-mact="${k ? 'free-locked' : 'free'}" data-id="${m.id}" ${m.locked ? 'disabled title="Locked: unlock it first"' : ''}>Free · ${fv.map(([l, v]) => `<img class="px" src="${coinURL(l)}" alt="">+${v}`).join(' ')}</button></div>`;
    }
    const lim = !wild && this.limPick?.id === m.id;
    this.openModal(`<div class="u5-fo"><div class="u5-bgx" data-mact="mon-close-bg"></div>
      ${prev ? `<div class="u5-pk l" data-mact="sheet-step" data-d="-1">${stage(prev, 100)}</div>` : ''}${next ? `<div class="u5-pk r" data-mact="sheet-step" data-d="1">${stage(next, 100)}</div>` : ''}
      ${n > 1 && at >= 0 ? `<button class="u5-ar l" data-mact="sheet-step" data-d="-1" aria-label="Previous">${sv5('chev')}</button><button class="u5-ar r" data-mact="sheet-step" data-d="1" aria-label="Next">${sv5('chev')}</button><span class="u5-cnt">${at + 1} of ${n}</span>` : ''}
      <div class="u5-cd mon-sheet" style="--g:${TYPES[t].color}">
        <button class="u5-cx" data-mact="mon-close" aria-label="Close">${sv5('x')}</button>
        <div class="u5-ca"><div class="u5-ct"><div class="u5-cl"><div class="u5-nr">${nameRow}</div>
          <div class="u5-sub"><span class="u5-lv">Lv ${m.level}</span>${lvBits}${hurt}</div>
          <div class="u5-sub">${sp.types.map((x) => `<span class="u5-tp" style="background:${TYPES[x].color}">${TYPES[x].name}</span>`).join('')}${AT ? atkTag(atkType(m.species)) : ''}</div></div>
          <div class="u5-cpw" title="Power">${sv5('bolt')}<b>${fmt5(pwOf(m))}</b></div></div>
        <div class="u5-art">${stage(m, 80)}</div>
        <div class="u5-gap"></div>
        <div class="u5-c5">${STAT5.map(cell).join('')}</div></div>
        <div class="u5-cz"><div class="u5-mid">${lim ? this.limitHTML(m) : `<div class="u5-sks">${skills}</div><div class="u5-tc"><span class="u5-mu">Teaches the hero</span>${teach}</div>`}</div>
        <div class="u5-tl">${tail}</div></div></div></div>`);
    this.modalKind = 'monsheet';
    this.el.modal.classList.add('u5m');
    // (1.62) a short screen (a small phone with a big Text size): the training line goes to the top of the middle, which
    // scrolls, so the skills keep their room
    const trn = this.el.modal.querySelector('.u5-tl .u5-trn'), mid = this.el.modal.querySelector('.u5-mid');
    if (trn && mid && mid.clientHeight < 60) mid.prepend(trn);
    this.bindSwipe5();
    if (renaming) { const inp = this.el.modal.querySelector('.mon-name-input'); setTimeout(() => { inp?.focus(); inp?.select(); }, 60); }
    if (!wild && m.level >= MAX_PET_LEVEL && m.level < LIMIT_LEVEL && Meta.starseeds) this.tip('limit');
  },
  // a sideways swipe on the card steps like ‹ ›
  bindSwipe5(act = 'sheet-step') {
    const cd = this.el.modal.querySelector('.u5-cd');
    if (!cd) return;
    // (1.62 fix) every touch starts clean: a scroll in the card's middle ends in pointercancel (no pointerup), and its start
    // was kept, so the next tap on a button (D–S, ✕, Train...) read as a swipe and stepped to another survivalmon
    let x0 = null, y0 = 0, pid = null;
    cd.addEventListener('pointerdown', (e) => { x0 = null; if (!e.isPrimary || e.target.closest('input,button')) return; x0 = e.clientX; y0 = e.clientY; pid = e.pointerId; });
    cd.addEventListener('pointercancel', () => { x0 = null; });
    cd.addEventListener('pointerup', (e) => {
      if (x0 == null || e.pointerId !== pid) return;
      const dx = e.clientX - x0, dy = e.clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) { this.swiped5 = performance.now(); this.monsAct(act, { dataset: { d: dx < 0 ? '1' : '-1' } }); }
    });
  },

  relist(key) { ({ ranch: () => this.showRanch(), team: () => this.renderTeam(), hatchery: () => this.showHatchery(), clinic: () => this.showClinic() })[key]?.(); },
  // A change in any list's sort or filter bar redraws that list
  bindListBars() {
    if (this.listBarsBound) return;
    this.listBarsBound = true;
    this.el.select.addEventListener('change', (e) => {
      const s = e.target.closest('select[data-lv]');
      if (!s) return;
      const key = s.closest('.list-bar').dataset.list;
      setListView(key, s.dataset.lv, s.value);
      Audio.play('click');
      ({ ranch: () => this.showRanch(), team: () => this.renderTeam(), hatchery: () => this.showHatchery(), clinic: () => this.showClinic() })[key]?.();
    });
  },
  // Break the limit (1.23): Lv 70 is as far as EXP goes; Starseeds buy each level after it, up to Lv 100.
  // A button first, then (limPick) how many levels, what they cost and what the survivalmon gains.
  limitHTML(m) {
    const seed = `<img class="px inline-ic" src="${icon('starseed', 2)}" alt="">`, have = Meta.starseeds;
    if (m.level >= LIMIT_LEVEL) return `<div class="lim-row lim-done"><b>Lv ${LIMIT_LEVEL}</b><span class="small">The limit is broken: it has a gold frame now.</span></div>`;
    const P = this.limPick?.id === m.id ? this.limPick : null;
    if (!P) {
      return `<div class="lim-row"><span class="small">Past Lv ${MAX_PET_LEVEL} only Starseeds raise it. ${seed} You have ${have.toLocaleString()} · the next level costs ${seedCost(m.level + 1)}</span>
        <button class="btn small lim-btn" data-mact="lim-open" data-id="${m.id}">Break the limit</button></div>`;
    }
    const n = P.n, to = m.level + n, cost = seedsFor(m.level, n), ok = cost <= have;
    const a = monStats(m), b = monStats({ ...m, level: to });
    return `<div class="lim-box">
      <div class="lim-head"><b>Break the limit</b><span>Lv ${m.level} → <b>Lv ${to}</b></span></div>
      <div class="lim-line">
        <button class="btn small secondary" data-mact="lim-n" data-id="${m.id}" data-d="-1" ${n > 1 ? '' : 'disabled'} aria-label="One level less">−</button>
        <b class="lim-n">${n} level${n > 1 ? 's' : ''}</b>
        <button class="btn small secondary" data-mact="lim-n" data-id="${m.id}" data-d="1" ${to < LIMIT_LEVEL ? '' : 'disabled'} aria-label="One level more">+</button>
        <button class="btn small secondary" data-mact="lim-n" data-id="${m.id}" data-d="max" ${Box.limitMax(m) > 0 ? '' : 'disabled'}>Max</button>
      </div>
      <div class="lim-cost ${ok ? '' : 'short'}">${seed} ${cost.toLocaleString()} of your ${have.toLocaleString()} Starseeds${ok ? '' : ': not enough yet'}</div>
      ${ok ? '' : `<div class="lim-gain">${Infini.open ? 'Bosses in Infiniwild drop them.' : 'Bosses in Infiniwild drop them. It opens once you have won every gate at Lv 4.'}</div>`}
      <div class="lim-gain">Health ${a.hp.toLocaleString()} → <b>${b.hp.toLocaleString()}</b> · Attack ${a.atk.toLocaleString()} → <b>${b.atk.toLocaleString()}</b></div>
      <div class="lim-acts"><button class="btn small" data-mact="lim-go" data-id="${m.id}" ${ok ? '' : 'disabled'}>Level up</button><button class="btn small secondary" data-mact="lim-cancel" data-id="${m.id}">Cancel</button></div>
    </div>`;
  },
  // redraws the sheet where it was scrolled to
  limitRedraw(id) {
    const box = this.el.modal.querySelector('.mon-sheet'), y = box?.scrollTop || 0;
    this.showMonSheet(id);
    const nb = this.el.modal.querySelector('.mon-sheet');
    if (nb) nb.scrollTop = y;
  },
  limitAct(act, el) {
    const id = +el.dataset.id, m = Box.get(id);
    if (!m) return;
    if (act === 'lim-open') this.limPick = { id, n: 1 };
    else if (act === 'lim-cancel') this.limPick = null;
    else if (act === 'lim-n' && this.limPick) {
      const d = el.dataset.d, room = LIMIT_LEVEL - m.level;
      this.limPick.n = d === 'max' ? Math.max(1, Box.limitMax(m)) : Math.max(1, Math.min(room, this.limPick.n + +d));
    } else if (act === 'lim-go' && this.limPick) {
      const n = this.limPick.n;
      if (!Box.breakLimit(m, n)) { this.toast('Not enough Starseeds yet.'); return; }
      this.limPick = null;
      Audio.play('levelup');
      this.toast(m.level >= LIMIT_LEVEL ? `${monName(m)} broke the limit: Lv ${LIMIT_LEVEL}!` : `${monName(m)} is Lv ${m.level} now!`);
      this.monsRefresh?.();
    }
    Audio.play('click');
    this.limitRedraw(id);
  },
  closeMonSheet() {
    this.sheetId = null; this.swapOut5 = null; this.pick5 = false; this.limPick = null;
    if (this.modalKind === 'monsheet') { this.closeModal(); this.modalKind = null; }
    this.el.modal.classList.remove('sheet-modal', 'drawer', 'u5m');
  },

  // ------------------------------------------------------------ Hatchery
  // (1.45) One page in the new look. Parent A on the left and Parent B on the right: each its pick in short (type, its two
  // skills with the chance it passes each) over every basic mon that can breed as small tiles (tap to pick, tap again to
  // drop; once one parent is picked, the other side's tiles show the attack type the egg would have). The egg in the
  // middle: its own attack (always) with its grade odds, then every way the two picks can go with its chance
  // (Box.breedCombos: always 3 skills). The nests are small boxes by the title. Breed asks once more on the button itself.
  showHatchery() {
    if (this.screen !== 'hatchery') this.breedSure = false;
    const ok = (id) => canBreed(Box.get(id));
    const pick = this.breedPick = [0, 1].map((i) => (ok((this.breedPick || [])[i]) ? this.breedPick[i] : null));
    const [A, B] = pick.map((id) => (id != null ? Box.get(id) : null));
    const ready = Box.mons.filter(canBreed); // (1.65: and Legendaries from Lv 70 with a time left)
    const shown = viewMons('hatchery', ready);
    this.sheetList = shown.map((m) => m.id);
    const pv = A && B ? Box.breedPreview(A.id, B.id, Shrine.odds()) : null;
    const full = Box.nestsFull();
    const pc = (v) => `${Math.abs(v - Math.round(v)) < 0.05 ? Math.round(v) : v.toFixed(1)}%`;
    const typesTxt = (sp) => SPECIES[sp].types.map((t) => TYPES[t]?.name || t).join(' / ');
    const tag = (sp) => `<span class="hb-tl">${atkTag(atkType(sp))}</span><span class="hb-ts">${atkTag(atkType(sp), true)}</span>`;
    // the nests: an egg with the time it still needs with the game open (twice as fast in a run; hatchTick keeps it
    // counting), Hatch! once it's ready, an empty nest, or a lock that opens the Hatchery's upgrade
    const slots = Box.eggSlots(), nestsAt = BUILDINGS.hatchery.bonus.nests, mult = this.g.hatchMult();
    const nest = (i) => {
      const e = Box.eggs[i];
      if (!e && i >= slots) return `<button class="hb-ns lk" data-mact="bld5" data-b="hatchery" aria-label="This nest opens at Hatchery Lv ${nestsAt.findIndex((n) => n > i) + 1}: upgrade the Hatchery">${sv5('lock', '#5b7c82')}</button>`;
      if (!e) return '<span class="hb-ns em" title="An empty nest"></span>';
      const left = Box.eggLeft(e, mult), name = Box.known(e.species) || e.kind !== 'bred' ? SPECIES[e.species].name : 'A new breed';
      if (left <= 0) return `<button class="hb-ns rd" data-mact="nest-hatch" aria-label="${esc(name)}: hatch it"><img class="px" src="${eggURL(e.species, 2)}" alt=""><small>Hatch!</small></button>`;
      return `<span class="hb-ns" data-n="${i}" title="${esc(name)}: hatches in this time with the game open, twice as fast in a run"><img class="px" src="${eggURL(e.species, 2)}" alt=""><small>${mmss(left)}</small></span>`;
    };
    const nests = `<span class="hb-hn" aria-label="Nests: ${Box.eggs.length} of ${slots} in use">${Array.from({ length: Math.max(NEST_MAX, Box.eggs.length) }, (_, i) => nest(i)).join('')}</span>`;
    // a skill: its grade as a dot, its name, the attack's type (or passive), what it does, and a number at the right
    const held = [1, 2, 3].some((t) => charmsHeld(t)), ROMAN = ['', 'I', 'II', 'III'];
    const skRow = (k, p, ch) => `<div class="hb-sr ${ch ? 'ch' : ''}">${msGrade(k)}<div class="tx"><div class="n">${esc(skillName(k))}${k.k === 'u' ? atkTag(atkType(k.sp), true) : '<span class="u5-mu">passive</span>'}</div><div class="d">${esc(skillDesc(k))}</div></div><b class="pc">${p}</b></div>`;
    const side = (m, L, i) => {
      const other = i ? A : B, marks = !m && other;
      const head = `<div class="u5-l">Parent ${L}${marks ? '<span class="u5-sp"></span><span class="hb-mk">the mark = the egg\'s attack type</span>' : ' · gives the egg one of its two'}</div>`;
      const pd = m ? `<div class="hb-pd"><div class="hb-ph"><div class="hb-pp"><img class="px" src="${pic(m.species)}" alt=""><i class="u5-cb tm">${L}</i></div>
          <div class="hb-nb"><b>${esc(monName(m))} <span class="hb-lv">Lv ${m.level}</span></b><span class="u5-mu${SPECIES[m.species].legend ? ' wrap' : ''}">${SPECIES[m.species].legend ? `stays yours · can breed ${breedsLeft(m)} more time${breedsLeft(m) === 1 ? '' : 's'}` : `${typesTxt(m.species)} ${tag(m.species)}`}</span></div>
          ${m.charm || held ? `<button class="hb-chb ${m.charm ? 'on' : ''}" data-mact="hb-charm" data-id="${m.id}" aria-label="Heirloom Charm${m.charm ? ` ${ROMAN[m.charm.t]} on it` : ': put one on'}"><img class="px" src="${charmPic(m.charm?.t || 1)}" alt=""><b>${m.charm ? ROMAN[m.charm.t] : '+'}</b></button>` : ''}
          <button class="u5-ii" data-mact="mon-open" data-id="${m.id}" aria-label="${esc(monName(m))}: its card">i</button></div>
          ${m.skills.map((k, n) => skRow(k, pc(giveOdds(m)[n] * 100), m.charm && m.charm.k === n)).join('')}</div>`
        : `<div class="hb-pd none"><div class="hb-ph0">${L}</div><span class="u5-mu">${ready.length ? `Tap one below to pick parent ${L}` : 'No basic mon can breed yet'}</span></div>`;
      // once the other parent is picked: only the ones it can breed with (a Legendary and a different Legendary, or two basic mons)
      const fit = other ? shown.filter((t) => t.id === other.id || breedResult(other.species, t.species)) : shown, oneLeg = other && SPECIES[other.species].legend && fit.length < 2;
      const grid = oneLeg ? `<p class="u5-none">A Legendary breeds only with a different Legendary, from Lv ${LEGEND.breedLv}.</p>` : fit.length ? `<div class="u5-g hb-g">${fit.map((t) => {
        const mk = t.id === A?.id ? 'A' : t.id === B?.id ? 'B' : null, sp = marks && !mk ? breedResult(other.species, t.species) : null;
        const tile = tile5(t, { act: 'h-pick', attrs: `data-s="${i}"`, ring: mk === L, badge: mk === L ? ['tm', L] : null, cls: `${mk && mk !== L ? 'hb-dim' : ''} ${sp ? 'hb-hasrm' : ''}`, nohp: true });
        return sp ? tile.replace(/<\/div>$/, `<i class="hb-rm">${atkTag(atkType(sp), true)}</i></div>`) : tile;
      }).join('')}</div>`
        : `<p class="u5-none">${ready.length ? 'None match these filters.' : `Basic mons at Lv ${BREED_LEVEL} or higher breed here. Catch some in the wild.`}</p>`;
      return `<div class="hb-side">${head}${pd}${grid}</div>`;
    };
    let egg;
    if (pv) {
      const sp = pv.species, S = SPECIES[sp], known = Box.known(sp), up = pv.combos.some((c) => c.skills.some((k) => k.up));
      const chip = (k) => `<span class="hb-c"><i class="dot ${k.t === 4 ? 's' : ''}" style="background:${G5[k.t]}"></i>${msIcon(k)}${esc(skillName(k))}${k.k === 'u' ? atkTag(atkType(k.sp), true) : ''}${k.up ? '<b class="hb-up">▲</b>' : ''}</span>`;
      egg = `<div class="hb-msc">
        <div class="hb-eh"><div class="hb-rs"><img class="px ${known ? '' : 'sil'}" src="${pic(sp)}" alt="">${known ? '' : '<i class="hb-q">?</i>'}</div>
          <div class="hb-nb"><b>${known ? esc(S.name) : 'A new breed <i class="hb-new">NEW</i>'}</b><span class="u5-mu">${known ? typesTxt(sp) : 'you haven\'t found it yet'}</span><span class="u5-mu${S.legend ? ' wrap' : ''}">hatches at <b class="w">Lv ${pv.level}</b>${S.legend ? ' · the parents stay' : ''}</span></div></div>
        <div class="hb-r"><div class="u5-l">Its own attack<span class="u5-sp"></span><b class="ok">always</b></div>
          <div class="hb-an">${known ? msIcon({ k: 'u', sp }) : ''}<b>${known ? esc(S.unique.name) : '???'}</b>${atkTag(atkType(sp))}</div><div class="hb-d">${known ? esc(S.unique.desc) : 'Hatch it to see what it does.'}</div>
          <div class="hb-gr"><span class="u5-mu">grade</span>${pv.own.map((v, n) => (v >= 0.5 ? `<span><i style="background:${G5[n]}"></i>${Math.round(v)}%</span>` : '')).join('')}</div></div>
        <div class="hb-r"><div class="u5-l">And one from each parent${up ? '<span class="u5-sp"></span><span class="hb-uk"><b>▲</b> both gave it</span>' : ''}</div>
          ${pv.combos.map((c) => `<div class="hb-cb"><span class="cs">${c.skills.map(chip).join('<span class="am">&amp;</span>')}</span><b class="pc">${pc(c.p)}</b></div>`).join('')}</div>
      </div>`;
    } else {
      const say = A ? 'Now pick parent B on the right. Each one has a mark for the attack type the egg would have.'
        : B ? 'Now pick parent A on the left. Each one has a mark for the attack type the egg would have.' : 'Pick parent A on the left and parent B on the right.';
      egg = `<div class="hb-wait"><div class="hb-eg0"><img class="px" src="${eggURL(null, 2)}" alt=""></div><b>The egg</b><span class="u5-mu">${say}</span></div>`;
    }
    const sure = !!pv && this.breedSure;
    const btn = `<button class="u5-b y u5-go hb-go" data-mact="breed" ${pv && !full ? '' : 'disabled'}><img class="px" src="${eggURL(null, 2)}" alt="">${full ? 'All nests are full' : sure ? 'Tap again to breed' : 'Breed'}</button>`;
    const first = this.screen !== 'hatchery', knew = Meta.tipSeen('b_hatchery'); // (1.45) the new-look tip, only for players who knew the old page
    const tops = this.screen === 'hatchery' ? [...this.el.select.querySelectorAll('.hb-g')].map((g) => g.scrollTop) : [];
    this.page5('hatchery', { title: 'Hatchery', mid: nests, tools: ready.length ? listTools('hatchery', { groups: false }) : '',
      grid: `<div class="hb-3">${side(A, 'A', 0)}<div class="hb-mid">${egg}${btn}</div>${side(B, 'B', 1)}</div>`, panel: '',
      drawer: lvDrawer('hatchery', this.lvOpen === 'hatchery', { groups: false }) });
    this.el.select.querySelectorAll('.hb-g').forEach((g, i) => { g.scrollTop = tops[i] || 0; });
    if (first && this.g.mode === 'town' && Meta.guideOn) { if (knew) this.tip('hatch145'); else if (!Meta.tipSeen('hatch145')) Meta.markTip('hatch145'); }
    this.reopen5(); // the Hatchery's upgrade panel or a parent's card stays open over the page
    if (this.hbCh) this.hbCharmCard();
    else if (held && this.g.mode === 'town') this.tip('hb_charm');
  },
  // (1.48) put an Heirloom Charm on a parent: pick the skill it should pass more often and the charm's tier
  hbCharmCard() {
    const C = this.hbCh, m = Box.get(C.id);
    if (!m || m.skills.length !== 2) { this.hbCh = null; return; }
    const ROMAN = ['', 'I', 'II', 'III'], cur = m.charm?.t || 0, pct = (v) => `${Math.round(v * 100)}%`;
    const tiers = [1, 2, 3].filter((t) => t > cur);
    if (C.t == null || C.t <= cur || !charmsHeld(C.t)) C.t = tiers.find((t) => charmsHeld(t)) ?? null;
    if (C.k == null && m.charm) C.k = m.charm.k;
    const after = C.t && C.k != null ? (C.k === 0 ? [charmSplit(C.t), 1 - charmSplit(C.t)] : [1 - charmSplit(C.t), charmSplit(C.t)]) : null, now = giveOdds(m);
    const sk = m.skills.map((k, n) => `<button class="hb-cs ${C.k === n ? 'on' : ''}" data-mact="hb-chk" data-k="${n}" aria-pressed="${C.k === n}"><b>${esc(skillName(k))}</b><small>now ${pct(now[n])}${after ? ` → <em>${pct(after[n])}</em>` : ''}</small></button>`).join('');
    const tb = [1, 2, 3].map((t) => { const n = charmsHeld(t), ok = t > cur && n > 0;
      return `<button class="hb-ct ${C.t === t ? 'on' : ''}" ${ok ? `data-mact="hb-cht" data-t="${t}"` : 'disabled'} aria-pressed="${C.t === t}"><img class="px" src="${charmPic(t)}" alt=""><span><b>${ROMAN[t]} · ${Math.round(charmSplit(t) * 100)} / ${Math.round(100 - charmSplit(t) * 100)}</b><small>${t <= cur ? 'not higher' : `you have ${n}`}</small></span></button>`; }).join('');
    // the main button: put a (higher) charm on; or, with no higher one picked, move the one it has to the other skill (1.50)
    const move = m.charm && !C.t && C.k != null && C.k !== m.charm.k;
    const go = C.t && C.k != null ? `<button class="u5-b y u5-go" data-mact="hb-chgo">Put charm ${ROMAN[C.t]} on ${esc(monName(m))}</button>`
      : move ? `<button class="u5-b y u5-go" data-mact="hb-chmv">Move charm ${ROMAN[cur]} to ${esc(skillName(m.skills[C.k]))}</button>`
      : `<button class="u5-b y u5-go" disabled>${C.t ? 'Pick a skill' : m.charm ? 'No higher charm to put on' : 'You have no charm yet'}</button>`;
    const pg = this.el.select.querySelector('.pg');
    pg.insertAdjacentHTML('beforeend', `<div class="tc-dim" data-mact="hb-chx"></div><div class="tc-pop hb-chp" role="dialog">${xBtn('data-mact="hb-chx"', { label: 'Close' }).replace('class="', 'class="tw-x ')}
      <div class="tc-ph"><img class="px" src="${artURL('creature', m.species)}" alt=""><div><div class="tc-pt"><b class="tc-pn">Heirloom Charm</b><span class="tc-lvn">on ${esc(monName(m))}${m.charm ? ` (has ${ROMAN[cur]})` : ''}</span></div>
        <div class="tc-skl">Pick the skill it should pass more often in the egg it makes. The charm is used up when it breeds; until then you can take it off again.</div></div></div>
      <div class="u5-l">The skill</div><div class="hb-css">${sk}</div>
      <div class="u5-l">The charm</div><div class="hb-cts">${tb}</div>
      <div class="hb-chbt">${m.charm ? `<button class="u5-b gh hb-off" data-mact="hb-choff">Take it off</button>` : ''}${go}</div></div>`);
  },
  // (1.45) Once a second (game.js tickEggs): the nests' clocks count down on the Hatchery page, and an egg that just got
  // ready draws the page again for its Hatch! button. Only the numbers change, in boxes that keep their size.
  hatchTick(ready) {
    if (this.screen !== 'hatchery' || this.g.modal !== 'screen') return;
    if (ready) { this.showHatchery(); return; }
    const mult = this.g.hatchMult();
    this.el.select.querySelectorAll('.hb-ns[data-n] small').forEach((el) => { const e = Box.eggs[+el.parentNode.dataset.n]; if (e) el.textContent = mmss(Box.eggLeft(e, mult)); });
  },
  // Redraw whichever page a survivalmon sheet was opened from, and the sheet on top of it
  monsRefresh() {
    if (this.screen === 'team') { this.renderTeam(); return; } // (1.40) the Wild screen and the Ranch open the card again themselves
    if (this.screen === 'hatchery') { this.showHatchery(); return; } // (1.45) it opens the card again itself
    this.showRanch();
  },

  // ------------------------------------------------------------ Clinic
  // (1.54, the owner's pick A) the Clinic in the new look: the hurt ones as tiles with their HP and a price (a tap on the
  // price heals that one; a tap on the picture shows it in the panel), the panel heals everyone and has the Clinic's level
  showClinic() {
    const look = this.look5('clinic', 'b_clinic');
    const hurt = Box.hurtMons();
    const total = hurt.reduce((s, m) => s + healCost(m), 0);
    const shown = viewMons('clinic', hurt);
    this.sheetList = shown.map((m) => m.id);
    const rest = Math.round((0.5 + Meta.buildingBonus('clinic', 'rest') + Shrine.bonus('rest')) * 100);
    const lv = Meta.buildingLevel('clinic'), B = BUILDINGS.clinic.bonus;
    const coin = (n) => (n ? `<img class="px" src="${icon('coin', 2)}" alt="coins">${bigNum(n)}` : 'Free'); // (1.65: a new player's first heal)
    const sel = hurt.find((m) => m.id === this.clSel) || null;
    const hpBar = (m) => `<span class="cl5-hp ${m.hp <= 0 ? 'z' : m.hp < 0.35 ? 'low' : ''}"><i style="width:${Math.round(m.hp * 100)}%"></i></span>`;
    const cell = (m) => `<div class="cl5-c${sel === m ? ' on' : ''}">${tile5(m, { act: 'cl5-pick', cls: 's36', nohp: true })}${hpBar(m)}<button class="cl5-pill${Meta.coins >= healCost(m) ? '' : ' no'}" data-mact="heal" data-id="${m.id}" aria-label="Heal ${esc(monName(m))} for ${healCost(m)} coins">${coin(healCost(m))}</button></div>`;
    const grid = !hurt.length ? `<div class="u5-g cl5-blk"><div class="cl5-ok"><img class="px" src="${icon('heart', 4)}" alt=""><b>Everyone is healthy.</b><span>Survivalmons hurt in a run come here.</span></div></div>`
      : shown.length ? `<div class="u5-g cl5-g">${shown.map(cell).join('')}</div>` : '<p class="u5-none">None match these filters.</p>';
    const pick = sel ? `<div class="cl5-pk"><img class="px" src="${artURL('creature', sel.species) || pic(sel.species)}" alt=""><div><b>${esc(monName(sel))}</b><small>Lv ${sel.level} · ${sel.hp <= 0 ? 'fainted' : `${Math.round(sel.hp * 100)}% HP`}</small><small>Heal it now, or leave it home: it heals ${rest}% a run.</small></div></div>
        <div class="u5-row"><button class="u5-b gh" data-mact="mon-open" data-id="${sel.id}">Its card</button><button class="u5-b y cl5-go" data-mact="heal" data-id="${sel.id}" ${Meta.coins >= healCost(sel) ? '' : 'disabled'} style="flex:1">Heal · ${coin(healCost(sel))}</button></div>` : '';
    const panel = `${pick}<div class="cl5-rs"><b>${hurt.length ? `${hurt.length} hurt` : 'Nobody hurt'}</b><small>Survivalmons that stay home heal ${rest}% each run for free.${hurt.length && !sel ? ' Tap one to see it here.' : ''}</small>
        ${hurt.length ? `<button class="u5-b y cl5-go" data-mact="heal-all" ${Meta.coins >= total ? '' : 'disabled'}>Heal everyone · ${coin(total)}</button>` : ''}</div>
      <span class="u5-sp"></span>
      ${bldLine('clinic', `${lv >= B.discount.length ? `Healing ${Math.round(B.discount.at(-1) * 100)}% cheaper, resting heals more` : `Lv ${lv + 1}: healing ${Math.round(B.discount[lv] * 100)}% cheaper, ${Math.round((0.5 + B.rest[lv]) * 100)}% rest`}`)}`;
    this.page5('clinic', { title: 'Clinic', mid: `<span class="u5-mu">${!hurt.length ? 'heal hurt survivalmons' : shown.length === hurt.length ? `${hurt.length} hurt survivalmon${hurt.length === 1 ? '' : 's'}` : `${shown.length} of ${hurt.length} shown`}</span>`,
      tools: hurt.length ? listTools('clinic') : '', grid, panel, drawer: lvDrawer('clinic', this.lvOpen === 'clinic') });
    look('clinic154');
  },

  // ------------------------------------------------------------ Survilection
  // (1.54, the owner's pick A, changed by the owner) the new look: Survivalmons, Monsters, Cards and Achievements on the
  // rail. The lists have no side panel: a tap opens a card like the Ranch's, about that kind of survivalmon (not one of
  // yours): how many you have and had, how you got them, your best level, its medals and their cards, size records, its
  // attack, where it comes from and its line. Monsters get the same card. Cards: the binder, its sections in the panel.
  showSurvilection(sel) {
    const look = this.look5('survilection', 'b_survilection');
    const tab = DX5_TABS.includes(this.dexTab) ? this.dexTab : 'mons';
    const found = DEX_IDS.filter((id) => Box.known(id)).length;
    const medalsWon = Object.values(Box.data.dex).reduce((n, r) => n + Object.keys(r.medals || {}).length, 0);
    const tiersAll = ACHIEVEMENTS.reduce((n, a) => n + a.tiers.length, 0), tiersGot = ACHIEVEMENTS.reduce((n, a) => n + tiersReached(a), 0);
    const metN = foesAll().filter((id) => foeRec(id)?.seen).length, nw = cardsNew();
    const rail = `<nav class="u5-rail th5-rail" aria-label="Survilection">${[
      ['mons', `<img class="px" src="${icon('egg', 3)}" alt="">`, 'Survival&shy;mons'], ['foes', `<img class="px" src="${icon('fang', 3)}" alt="">`, 'Monsters'],
      ['cards', DX5_CARD, 'Cards', nw], ['achv', `<svg viewBox="0 0 16 16" width="22" height="22" fill="#ffd84a" aria-hidden="true"><path d="${DX5_CUP}"/></svg>`, 'Achieve&shy;ments'],
    ].map(([k, picH, name, dot]) => `<button class="${k === tab ? 'on' : ''}" data-mact="dex-tab" data-t="${k}" aria-pressed="${k === tab}">${picH}<span>${name}</span>${dot ? `<i class="u5-dot">${dot}</i>` : ''}</button>`).join('')}</nav>`;
    let title, mid, grid, panel = '';
    if (tab === 'mons') {
      title = 'Survivalmons'; mid = `<span class="u5-mu">${found} of ${DEX_IDS.length} found${LEG_IDS().length ? ` + ${LEG_IDS().filter((id) => Box.known(id)).length} Legendar${LEG_IDS().filter((id) => Box.known(id)).length === 1 ? 'y' : 'ies'}` : ''} · ${medalsWon} medal${medalsWon === 1 ? '' : 's'} · tap one</span>`;
      const cell = (id) => {
        const known = Box.known(id), seen = Box.data.seen[id], md = Object.keys(Box.data.dex[id]?.medals || {}).length;
        return `<button class="dx5-c ${known ? 'k' : seen ? 's' : ''}" data-mact="dex" data-sp="${id}" aria-label="${known || seen ? esc(SPECIES[id].name) : 'Not found yet'}"><img class="px" src="${pic(id)}" alt="">${md ? `<b class="dx5-md">${md}</b>` : ''}</button>`;
      };
      grid = `<div class="u5-g dx5-blk">${DX5_GROUPS().map(([t, ids]) => `<div class="dx5-gt">${t} <span>${ids.filter((id) => Box.known(id)).length}/${ids.length}</span></div><div class="dx5-row">${ids.map(cell).join('')}</div>`).join('')}</div>`;
    } else if (tab === 'foes') {
      title = 'Monsters'; mid = `<span class="u5-mu">${metN} of ${foesAll().length} met · ✓ defeated · tap one</span>`;
      const cell = (id) => { const r = foeRec(id), met = r?.seen > 0;
        return `<button class="dx5-c ${met ? 'k foe' : ''}" data-mact="foe" data-foe="${id}" aria-label="${met ? esc(ENEMIES[id].name) : 'Not met yet'}"><img class="px" src="${foePic(id)}" alt="">${r?.kills ? '<b class="dx5-kl">✓</b>' : ''}</button>`; };
      grid = `<div class="u5-g dx5-blk">${FOE_GROUPS.map((gr) => `<div class="dx5-gt">${esc(gr.name)} <span>${foesOf(gr).filter((id) => foeRec(id)?.seen).length}/${foesOf(gr).length}</span></div><div class="dx5-row">${foesOf(gr).map(cell).join('')}</div>`).join('')}</div>`;
    } else if (tab === 'cards') {
      title = 'Cards'; mid = '<span class="u5-mu">achievement cards and card packs</span>';
      grid = `<div class="u5-g dx5-blk dx5-bk">${this.cardsTab()}</div>`;
    } else {
      title = 'Achievements'; mid = `<span class="u5-mu">${tiersGot} of ${tiersAll} done · each tier pays Skyfall Shards</span>`;
      const achv = ACHIEVEMENTS.map((a) => {
        const t = tiersReached(a), have = a.have(), done = t >= a.tiers.length, goal = a.tiers[Math.min(t, a.tiers.length - 1)];
        return `<div class="achv ${done ? 'done' : ''}"><div class="achv-top"><b>${esc(done ? tierName(a, t - 1) : tierName(a, t))}</b><span class="achv-pips">${a.tiers.map((_, i) => `<i class="${i < t ? 'on' : ''}"></i>`).join('')}</span></div>
          <div class="small">${esc(a.desc(goal))}</div>
          ${done ? '<div class="small achv-done">Done!</div>' : `<div class="achv-bar"><i style="width:${Math.min(100, (have / goal) * 100).toFixed(0)}%"></i></div><div class="small achv-prog"><span>${Math.min(have, goal)} / ${goal}</span><span>Reward: ${a.pay[t]} <img class="px inline-ic" src="${icon('shard', 2)}" alt="Skyfall Shards"></span></div>`}</div>`;
      }).join('');
      const medalKey = MEDAL_IDS.map((k) => `<span class="medal on" style="--c:${MEDALS[k].color}" title="${esc(MEDALS[k].desc)}">${esc(MEDALS[k].name)}</span>`).join('');
      grid = `<div class="u5-g dx5-blk"><div class="achv-grid dx5-achv">${achv}</div><div class="dx5-key"><span class="u5-mu">Medals are won by each kind of survivalmon:</span>${medalKey}</div></div>`;
    }
    this.page5('survilection', { title, mid, rail, grid, panel });
    const pg = this.el.select.querySelector('.pg-survilection');
    pg?.classList.toggle('dx5-np', tab !== 'cards'); // (the lists are the whole page: a tap opens a card)
    pg?.classList.toggle('dx5-cards', tab === 'cards');
    if (tab === 'cards') { const side = pg?.querySelector('.dx5-bk .bk-side'), pn = pg?.querySelector('.u5-pn'); if (side && pn) pn.appendChild(side); this.bndHook(); }
    look('dex154');
    if (sel) this.showDexSheet(sel);
  },
  // (1.54) a card's stage: the picture on its type's glow (a shadow when it's unknown)
  dx5Stage(src, color, px, dark) {
    return `<div class="u5-stg" style="--g:${color};width:${px}px;height:${px}px"><div class="gl"></div><div class="sh" style="width:${Math.round(px * 0.55)}px"></div><img class="px" src="${src}" alt="" style="width:${Math.round(px * 0.92)}px;height:${Math.round(px * 0.92)}px${dark ? `;filter:brightness(0) opacity(${dark})` : ''}"></div>`;
  },
  // (1.54) the card's frame: the neighbours peeking in, ‹ ›, "x of n", and the card itself
  dx5Open(list, id, stg, card) {
    const n = list.length, at = list.indexOf(id);
    const prev = n > 1 ? list[(at - 1 + n) % n] : null, next = n > 2 ? list[(at + 1) % n] : null;
    this.openModal(`<div class="u5-fo"><div class="u5-bgx" data-mact="dex-close"></div>
      ${prev ? `<div class="u5-pk l" data-mact="dex-step" data-d="-1">${stg(prev, 100)}</div>` : ''}${next ? `<div class="u5-pk r" data-mact="dex-step" data-d="1">${stg(next, 100)}</div>` : ''}
      ${n > 1 ? `<button class="u5-ar l" data-mact="dex-step" data-d="-1" aria-label="Previous">${sv5('chev')}</button><button class="u5-ar r" data-mact="dex-step" data-d="1" aria-label="Next">${sv5('chev')}</button><span class="u5-cnt">${at + 1} of ${n}</span>` : ''}
      ${card}</div>`);
    this.modalKind = 'dexsheet';
    this.el.modal.classList.add('u5m');
    this.bindSwipe5('dex-step');
  },
  // One kind of survivalmon's card: only what you've found out yourself
  showDexSheet(id) {
    const sp = SPECIES[id];
    if (!sp) return;
    this.dexSel = id; this.dexList = 'mons';
    const known = Box.known(id), seen = Box.data.seen[id], r = Box.data.dex[id] || { n: 0, how: {}, where: {}, seenIn: {} };
    const num = sp.legend ? `#L${LEGEND_IDS.indexOf(id) + 1}` : `#${String(DEX_IDS.indexOf(id) + 1).padStart(3, '0')}`;
    const FORM = ['first form', 'second form', 'final form'];
    const group = sp.legend ? `Legendary${sp.solo ? '' : ' breed'} · ${FORM[sp.form]}` : sp.stage === 1 ? 'Basic mon' : sp.stage === 2 ? (sp.kind === 'pure' ? 'Level 1 breed · same-mon' : 'Level 1 breed · mixed') : sp.stage === 3 ? 'Level 2 breed · first evolution' : 'Level 3 breed · final evolution';
    const zoneList = (o, counts) => Object.entries(o).map(([z, n]) => `${esc(ZONES[z]?.name || z)}${counts && n > 1 ? ` ×${n}` : ''}`).join(', ');
    const date = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    const sec = (t, body) => `<div class="dx5-s"><b>${t}</b>${body}</div>`;
    const show = known || seen, won = r.medals || {};
    const total = r.n || Box.data.caught[id] || 0;
    const cells = [[known ? Box.ownedCount(id) : '–', 'You have'], [known ? total : '–', 'Had in all'], [known ? (r.how.wild || 0) : '–', 'Caught'], [r.maxLv ? `Lv ${r.maxLv}` : '–', 'Best level'], [known ? `${Object.keys(won).length}/${MEDAL_IDS.length}` : '–', 'Medals']];
    let body;
    if (!show) {
      const hint = sp.legend ? (sp.form ? `Not found yet. Evolve a Legendary${sp.solo ? '' : ' breed'} at Lv ${evoLevel(SPECIES[sp.from])} to find it.` : sp.solo ? 'Nobody knows where it lives.' : 'Not found yet. Two different Legendaries breed it.')
        : sp.stage === 1 ? 'You have not met it yet. Basic mons live in the wild: explore every zone.'
        : sp.stage === 2 ? 'Not found yet. Breed two basic mons in the Hatchery to find it.'
        : `Not found yet. Evolve a survivalmon at Lv ${sp.stage === 3 ? 30 : 55} to find it.`;
      body = `<p class="dx5-hint">${hint}</p>`;
    } else if (!known) {
      body = `${Object.keys(r.seenIn).length ? sec('Seen in', `<div>${zoneList(r.seenIn)}</div>`) : ''}<p class="dx5-hint">You have seen it but never had one. Catch one to learn more.</p>`;
    } else {
      const parts = [['wild', 'caught'], ['egg', 'hatched'], ['bred', 'bred'], ['evolved', 'evolved']].filter(([k]) => r.how[k]);
      const rest = total - parts.reduce((t, [k]) => t + r.how[k], 0); // ones from before the Survilection kept records
      const how = [...parts.map(([k, w]) => `${r.how[k]} ${w}`), ...(rest > 0 ? [`${rest} more`] : [])].join(', ');
      const pows = sp.legend ? sec('Special power', legendPower(sp).map((p) => `<div><b class="dx5-an">${POWER_NAME[p]}</b></div><small>${POW_SAY[p]}</small>`).join('')) : '';
      const atk = sec('Attack', `<div><b class="dx5-an">${esc(sp.unique.name)}</b> ${atkTag(atkType(id))}</div><small>${esc(sp.unique.desc)}</small><small>${esc(ATK_TYPES[atkType(id)]?.name || '')} survivalmons ${STAT_BLURB[atkType(id)] || ''}.</small>`);
      const medals = sec(`Medals and their cards <span class="u5-mu">${Object.keys(won).length} of ${MEDAL_IDS.length}</span>`, `${this.hasCards(id) ? this.cardStrip(id) : `<div class="medals">${MEDAL_IDS.map((k) => `<span class="medal ${won[k] ? 'on' : ''}" style="--c:${MEDALS[k].color}" title="${esc(won[k] ? `Won on ${date(won[k])}` : `To win: ${MEDALS[k].desc}`)}">${esc(MEDALS[k].name)}</span>`).join('')}</div>`}
          <small>Win one when you have one among the tallest, shortest, heaviest or lightest 5% of its kind, with an S-grade attack, or at Lv 70.${this.hasCards(id) ? ' Each medal comes with its card: tap one to see it.' : ''}</small>`);
      const recs = sec('Your records', `<div class="dx5-rows"><span>Had in all</span><span>${total}${how ? ` <small>(${how})</small>` : ''}</span>${r.first ? `<span>First one</span><span>${date(r.first)}</span>` : ''}${r.maxLv ? `<span>Highest level</span><span>Lv ${r.maxLv}</span>` : ''}</div>`);
      const S = SIZE[id], hTxt = (sz) => `${fmtH(S.h * sz)} <small>(${sizeLabel(sz)})</small>`, wTxt = (wf) => `${fmtW(S.w * wf)} <small>(${weightLabel(wf)})</small>`;
      const size = sec('Size', `<div>Most are ${fmtH(S.h * H5)} to ${fmtH(S.h * H95)} tall and weigh ${fmtW(S.w * W5)} to ${fmtW(S.w * W95)}.</div>
          ${r.min != null ? `<div class="dx5-rows"><span>Tallest you've had</span><span>${hTxt(r.max)}</span><span>Shortest</span><span>${hTxt(r.min)}</span>${r.maxW != null ? `<span>Heaviest</span><span>${wTxt(r.maxW)}</span><span>Lightest</span><span>${wTxt(r.minW)}</span>` : ''}</div>` : ''}`);
      const stones = (o) => [...new Set(o.types.map((t) => STONES[STONE_OF[t]].name))].map((n) => `${/^[AEIOU]/.test(n) ? 'an' : 'a'} ${n}`).join(' or ');
      let origin;
      if (sp.legend && !sp.form && sp.solo) origin = sec('Where', `<div>Nobody knows where it lives.</div>${Object.keys(r.where).length ? `<small>You caught them in: ${zoneList(r.where, true)}</small>` : ''}`);
      else if (sp.legend && !sp.form) origin = sec('Bred from', `<div>${sp.pair.map((b) => esc(SPECIES[b].name)).join(' + ')}</div><small>Both from Lv ${LEGEND.breedLv}. They stay, and each can breed ${LEGEND.breeds} times.</small>`);
      else if (sp.stage === 1) {
        const home = Object.entries(ZONES).filter(([, z]) => z.mons.includes(id)).map(([, z]) => esc(z.name)).join(' and ');
        origin = sec('Where', `<div>Lives mostly in ${home || 'every zone'}, and now and then turns up anywhere.</div>${Object.keys(r.where).length ? `<small>You caught them in: ${zoneList(r.where, true)}</small>` : ''}`);
      } else if (sp.stage === 2) origin = sec('Bred from', `<div>${sp.pair.map((b) => esc(SPECIES[b].name)).join(' + ')}</div>`);
      else origin = sec('Evolves from', `<div>${esc(SPECIES[sp.from].name)} at Lv ${evoLevel(SPECIES[sp.from])}, with ${stones(SPECIES[sp.from])}</div>`);
      const node = (nid, label) => { const k = Box.known(nid);
        return `<button class="dx5-nd ${k ? '' : 'q'} ${nid === id ? 'here' : ''}" ${k && nid !== id ? `data-mact="dex-open" data-sp="${nid}"` : 'disabled'}><img class="px" src="${pic(nid)}" alt=""><b>${k ? esc(SPECIES[nid].name) : '???'}</b><small>${label}</small></button>`; };
      let line;
      if (sp.legend) {
        const f = LEGEND_IDS.filter((x) => SPECIES[x].root === sp.root);
        line = sec('Evolution line', `<div class="dx5-ln">${node(f[0], FORM[0])}<i>→<small>Lv ${evoLevel(SPECIES[f[0]])}</small></i>${node(f[1], FORM[1])}<i>→<small>Lv ${evoLevel(SPECIES[f[1]])}</small></i>${node(f[2], FORM[2])}</div>
          ${sp.evo ? `<small>${Box.known(sp.evo) ? `Evolves into ${esc(SPECIES[sp.evo].name)}` : 'Its next form is still a mystery'} at Lv ${evoLevel(sp)}, with ${stones(sp)}.</small>` : '<small>Its final form.</small>'}`);
        if (sp.solo) {
          const breeds = LEGEND_IDS.filter((b) => !SPECIES[b].form && SPECIES[b].pair?.includes(sp.root));
          line += sec(`Breeds into <span class="u5-mu">${breeds.filter((b) => Box.known(b)).length} of ${breeds.length} found</span>`, `<div class="dx5-ln wrap">${breeds.map((b) => node(b, Box.known(b) ? `with ${esc(SPECIES[SPECIES[b].pair.find((x) => x !== sp.root)].name)}` : '')).join('')}</div><small>Only with a different Legendary, both from Lv ${LEGEND.breedLv}.</small>`);
        }
      } else if (sp.stage === 1) {
        const breeds = [...PURE_IDS, ...MIXED_IDS].filter((b) => SPECIES[b].pair.includes(id)), got = breeds.filter((b) => Box.known(b));
        line = sec(`Breeds into <span class="u5-mu">${got.length} of ${breeds.length} found</span>`, `<div class="dx5-ln wrap">${breeds.map((b) => node(b, Box.known(b) ? `with ${esc(SPECIES[SPECIES[b].pair.find((x) => x !== id) || id].name)}` : '')).join('')}</div><small>Basic mons never evolve.</small>`);
      } else {
        let root = sp; while (root.from) root = SPECIES[root.from];
        const e1 = root.evo, e2 = SPECIES[e1].evo;
        line = sec('Evolution line', `<div class="dx5-ln">${node(root.id, 'breed')}<i>→<small>Lv 30</small></i>${node(e1, 'first evolution')}<i>→<small>Lv 55</small></i>${node(e2, 'final evolution')}</div>
          ${sp.evo ? `<small>${Box.known(sp.evo) ? `Evolves into ${esc(SPECIES[sp.evo].name)}` : 'Its next form is still a mystery'} at Lv ${evoLevel(sp)}, with ${stones(sp)}.</small>` : '<small>Its final form.</small>'}`);
      }
      body = `<p class="dx5-desc">${esc(sp.desc)}</p>${medals}${recs}${atk}${pows}${size}${origin}${line}`;
    }
    const list = DX5_GROUPS().flatMap(([, ids]) => ids), t = sp.types[0];
    const stg = (x, px) => this.dx5Stage(pic(x), TYPES[SPECIES[x].types[0]].color, px, Box.known(x) ? 0 : Box.data.seen[x] ? 0.75 : 0.35);
    this.dx5Open(list, id, stg, `<div class="u5-cd mon-sheet dx5-cd" style="--g:${TYPES[t].color}">
        <button class="u5-cx" data-mact="dex-close" aria-label="Close">${sv5('x')}</button>
        <div class="u5-ca"><div class="u5-ct"><div class="u5-cl"><div class="u5-nr"><span class="u5-nm">${show ? esc(sp.name) : '???'}</span></div>
          <div class="u5-sub"><span class="u5-mu">${group}</span></div>
          <div class="u5-sub">${show ? `${sp.types.map((x) => `<span class="u5-tp" style="background:${TYPES[x].color}">${TYPES[x].name}</span>`).join('')}${atkTag(atkType(id))}` : ''}</div></div>
          <div class="u5-cpw dx5-no">${num}</div></div>
        <div class="u5-art">${stg(id, 80)}</div>
        <div class="u5-gap"></div>
        <div class="u5-c5 dx5-c5">${cells.map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('')}</div></div>
        <div class="u5-cz"><div class="u5-mid dx5-mid"><div class="u5-c5 dx5-c5 dx5-c5m">${cells.map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('')}</div>${body}</div></div></div>`);
    this.fitStrip(); // its medal cards are real cards, scaled to the strip
  },
  // One monster's card: only what you've found out yourself
  showFoeSheet(id) {
    const def = ENEMIES[id], info = FOES[id], gr = FOE_GROUP_OF[id];
    if (!def || !info) return;
    this.dexSel = id; this.dexList = 'foes';
    const r = foeRec(id) || { seen: 0, kills: 0, where: {}, gate: 0, gateKill: -1 };
    const num = `#${String((RARE_FOES.includes(id) ? FOE_IDS.length + RARE_FOES.indexOf(id) : FOE_IDS.indexOf(id)) + 1).padStart(2, '0')}`;
    const met = r.seen > 0, beaten = r.kills > 0;
    const tags = [];
    if (def.boss) tags.push('Boss');
    if (def.night) tags.push('Weak to light');
    if (def.flying || def.behavior === 'flyer') tags.push('Flies');
    if (def.behavior === 'charger') tags.push('Charges');
    if (def.proj || ['netter', 'witch'].includes(def.behavior)) tags.push('Attacks from range');
    if (def.behavior === 'bloater') tags.push('Bursts');
    if (def.splits) tags.push('Splits');
    if (def.behavior === 'tank' || (def.knockRes || 0) >= 0.7) tags.push('Hard to push back');
    const speed = def.speed >= 45 ? 'fast' : def.speed >= 28 ? 'steady' : 'slow';
    const zoneOf = gr.id === 'zone' ? Object.values(ZONES).find((z) => [].concat(z.native).includes(id)) : null;
    const date = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    const sec = (t, body) => `<div class="dx5-s"><b>${t}</b>${body}</div>`;
    const cells = [[met ? r.seen.toLocaleString() : '–', 'Met'], [met ? r.kills.toLocaleString() : '–', 'Defeated'], [beaten ? Math.round(def.hp).toLocaleString() : '?', 'Health'], [beaten ? Math.round(def.dmg) : '?', 'Hits for'], [beaten ? speed : '?', 'Speed']];
    let body;
    if (!met) {
      const hint = gr.id === 'night' ? 'You haven\'t met it yet. Some monsters only come out after dark.'
        : gr.id === 'boss' ? 'You haven\'t met it yet. Bosses come every two minutes or so of a run.'
        : gr.id === 'zone' ? 'You haven\'t met it yet. Each zone has a monster of its own: explore.'
        : 'You haven\'t met it yet.';
      body = `<p class="dx5-hint">${hint}</p>`;
    } else {
      const where = Object.entries(r.where || {}).sort((a, b) => b[1] - a[1]).map(([z]) => esc(ZONES[z]?.name || z)).join(', ');
      const when = sec('When and where', `<div>${esc(info.when)}${zoneOf ? ` (${esc(zoneOf.name)})` : ''}.</div>${where ? `<small>You've met them in: ${where}</small>` : ''}`);
      const fight = beaten ? `${sec('How to beat it', `<div>${esc(info.tip)}</div>`)}<small class="dx5-fn">Health, Hits for and Speed are its numbers at the start of a run, by the North Gate. Monsters grow tougher as a run goes on, after dark, and past every new gate.</small>`
        : '<p class="dx5-hint">Defeat one to learn how it fights and how to beat it.</p>';
      const recs = sec('Your records', `<div class="dx5-rows">${r.first ? `<span>First met</span><span>${date(r.first)}</span>` : ''}${r.gate > 0 ? `<span>Darkest gate met</span><span>${esc(gateName(r.gate))}</span>` : ''}${r.gateKill > 0 ? `<span>Darkest gate defeated</span><span>${esc(gateName(r.gateKill))}</span>` : ''}</div>`);
      body = `<p class="dx5-desc">${esc(info.desc)}</p>${when}${fight}${recs}`;
    }
    const list = foesAll(), FC = '#b07ad8';
    const stg = (x, px) => this.dx5Stage(foePic(x), FC, px, foeRec(x)?.seen > 0 ? 0 : 0.35);
    this.dx5Open(list, id, stg, `<div class="u5-cd mon-sheet dx5-cd foe" style="--g:${FC}">
        <button class="u5-cx" data-mact="dex-close" aria-label="Close">${sv5('x')}</button>
        <div class="u5-ca"><div class="u5-ct"><div class="u5-cl"><div class="u5-nr"><span class="u5-nm">${met ? esc(def.name) : '???'}</span></div>
          <div class="u5-sub"><span class="u5-mu">${esc(gr.name)}</span></div>
          <div class="u5-sub dx5-tags">${met ? tags.map((t) => `<span class="foe-tag">${esc(t)}</span>`).join('') : ''}</div></div>
          <div class="u5-cpw dx5-no">${num}</div></div>
        <div class="u5-art">${stg(id, 80)}</div>
        <div class="u5-gap"></div>
        <div class="u5-c5 dx5-c5">${cells.map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('')}</div></div>
        <div class="u5-cz"><div class="u5-mid dx5-mid"><div class="u5-c5 dx5-c5 dx5-c5m">${cells.map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('')}</div>${body}</div></div></div>`);
  },
  closeDexSheet() {
    if (this.modalKind === 'dexsheet') { this.closeModal(); this.modalKind = null; }
    this.el.modal.classList.remove('sheet-modal', 'drawer', 'u5m');
  },
  stepDex(d) {
    const list = this.dexList === 'foes' ? foesAll() : DX5_GROUPS().flatMap(([, ids]) => ids);
    const i = list.indexOf(this.dexSel), next = list[(i + d + list.length) % list.length];
    if (this.dexList === 'foes') this.showFoeSheet(next); else this.showDexSheet(next);
  },

  // ------------------------------------------------------------ Spirit Shrine
  // (1.54, the owner's pick B) the new look: Attack, Guard, Wild and Research on the rail. An upgrade section is rows like
  // the Training Hall's (one tap on the price buys ×1 / ×5 / ×10, while the Spirit lasts) and the panel adds up all the
  // Shrine gives; Research shows each grade's odds as a bar (dashed: what the next level gives) and its button in the panel.
  showShrine(sec) {
    const look = this.look5('shrine', 'b_shrine');
    const done = Shrine.settle();
    if (done) this.toast(`Research done: tier odds improved (level ${done})!`);
    if (sec) this.shSec = sec;
    const S = SH5_SECS.includes(this.shSec) ? this.shSec : 'Attack', N = this.buyN || 1, lv = Meta.buildingLevel('shrine');
    const r = Shrine.data.researching, next = Shrine.nextResearch(), now = Shrine.odds();
    const canResearch = !r && next && Meta.spirit >= next.spirit;
    const rail = `<nav class="u5-rail th5-rail" aria-label="Spirit Shrine">${SH5_SECS.map((k) => {
      const ic = { Attack: 'team_power', Guard: 'team_guard', Wild: 'up_wild', research: 'monocle' }[k], tl = k === 'tree' ? this.spLeft() : 0;
      const pic = k === 'tree' ? spIcon('sp_tree') : `<img class="px" src="${icon(ic, 3)}" alt="">`;
      return `<button class="${k === S ? 'on' : ''}" data-mact="sh5-sec" data-s="${k}" aria-pressed="${k === S}">${pic}<span>${{ research: 'Research', tree: 'Spirit tree' }[k] || k}</span>${k === 'research' && (canResearch || (r && r.done <= Date.now())) ? '<i class="u5-dot">!</i>' : tl ? `<i class="u5-dot">${tl}</i>` : ''}</button>`;
    }).join('')}</nav>`;
    if (S === 'tree') { this.spiritPage(rail); look('shrine154'); this.tip('spirittree'); return; } // (1.56) the Spirit tree (ui/tree_ui.js SpiritUI)
    const hall = bldLine('shrine', lv >= 5 ? 'Team Attack and Team HP have no top level' : `Lv ${lv + 1} raises the top levels and research`);
    const spirit = (n, short) => `<span class="u5-pc ${short ? 'short' : ''}"><img class="px" src="${icon('spirit', 2)}" alt="">${bigNum(n)}</span>`;
    const bar = (o) => `<div class="sh5-odds">${o.map((v, i) => `<i style="width:${v}%;background:${G5[i]}"></i>`).join('')}</div><div class="sh5-ol">${o.map((v, i) => `<span><b style="color:${G5[i]}">${TIERS[i]}</b> ${v}%</span>`).join('')}</div>`;
    const rs = r ? `<button class="u5-b gh sh5-go" disabled>Researching… <b data-until="${r.done}">${mmss(Math.max(0, (r.done - Date.now()) / 1000))}</b></button>
        <button class="u5-b y sh5-go" data-mact="research-rush" ${Meta.shards >= Shrine.rushCost() ? '' : 'disabled'}>Finish now · <img class="px" src="${icon('shard', 2)}" alt="Skyfall Shards">${Shrine.rushCost()}</button>`
      : next ? `<button class="u5-b y sh5-go" data-mact="research" ${canResearch ? '' : 'disabled'}>Research · ${spirit(next.spirit)} · ${next.mins} min</button>`
        : `<small>${Shrine.data.research >= 5 ? 'Every research level is done.' : 'Upgrade the Shrine to research further.'}</small>`;
    const nx = r || next ? RESEARCH_ODDS[r ? r.level : next.level] : null;
    let grid, panel, title, mid, tools = '';
    if (S === 'research') {
      title = 'Research';
      mid = `<span class="u5-mu">level ${Shrine.data.research} of ${Shrine.researchCap()} · better skills on new catches and eggs</span>`;
      const rows = now.map((v, i) => `<div class="sh5-tr"><span><b class="tier t${i}">${TIERS[i]}</b> grade</span><div class="sh5-bar"><i style="width:${Math.max(v, 1)}%;background:${G5[i]}"></i>${nx && nx[i] > v ? `<em style="width:${nx[i]}%"></em>` : ''}</div><span>${v}%${nx && nx[i] !== v ? ` → <b>${nx[i]}%</b>` : ''}</span></div>`).join('');
      grid = `<div class="u5-g sh5-blk"><div class="sh5-big">${rows}</div><p class="sh5-note">Every new survivalmon you catch or hatch gets its skills at these odds. A skill's grade, D to S, says how strong it is.${nx ? ' The dashed line is what the next research level gives.' : ''}</p></div>`;
      panel = `<div class="sh5-rs"><b>Skill tier odds</b><small>for new catches and eggs</small>${bar(now)}${nx ? `<small>${r ? `Level ${r.level} is on its way:` : `Research level ${next.level} makes it:`}</small>${bar(nx)}` : ''}${rs}</div>${hall}`;
    } else {
      title = S;
      mid = `<span class="u5-mu">${{ Attack: 'for every survivalmon, all attacks', Guard: 'for every survivalmon', Wild: 'more wild survivalmons, faster eggs' }[S]}</span>`;
      tools = `<span class="qty-bar th5-qty" role="group" aria-label="How many to buy at once">${BUY_NS.map((k) => `<button class="u5-b gh sm${k === N ? ' on' : ''}" data-mact="buy-n" data-n="${k}" aria-pressed="${k === N}">×${k}</button>`).join('')}</span>`;
      const rows = SHRINE_NODES.filter((n) => n.branch === S).map((n) => {
        const L = Shrine.level(n.id), maxed = Shrine.cost(n.id) === null, top = Shrine.maxLevel(n), p = plan(N, L, (l) => Shrine.cost(n.id, l), affordSpirit);
        // (the section's header already says "for every survivalmon": the row keeps just the numbers and the stat)
        const d = (v) => n.desc(v).replace(/ for every survivalmon$/, '');
        const line = maxed ? esc(d(Shrine.value(n.id))) : stepLine(L ? d(Shrine.value(n.id)) : '', d(Shrine.value(n.id, L + Math.max(1, p.k))));
        return `<div class="th5-row${maxed ? ' mx' : ''}"><img class="px" src="${icon(n.icon, 3)}" alt="">
          <div class="th5-ri"><div><b>${esc(n.name)}</b> <span class="th5-lv">${maxed ? 'MAX' : top === Infinity ? `Lv ${L}` : `${L}/${top}`}</span></div><small>${line}</small></div>
          ${maxed ? '<span class="th5-buy th5-mx">MAX</span>' : `<button class="u5-b y th5-buy${p.k ? '' : ' no'}" data-mact="shrine-buy" data-node="${n.id}" ${p.k ? '' : 'aria-disabled="true"'} aria-label="Buy ${Math.max(1, p.k)} level${p.k > 1 ? 's' : ''}: ${esc(n.name)}, ${p.cost.toLocaleString()} Spirit Drops">${p.k > 1 ? `<em>×${p.k}</em>` : ''}${spirit(p.cost, !p.k)}</button>`}</div>`;
      }).join('');
      grid = `<div class="u5-g th5-rows">${rows}</div>`;
      const sum = SHRINE_NODES.map((n) => { const L = Shrine.level(n.id); return `<div class="th5-sl${n.branch === S ? ' on' : ''}${L ? '' : ' no'}"><img class="px" src="${icon(n.icon, 2)}" alt=""><span>${esc(L ? n.desc(Shrine.value(n.id)) : `${n.name}: not yet`)}</span></div>`; }).join('');
      panel = `<div class="th5-st">From the Spirit Shrine</div><div class="th5-sum">${sum}</div>${hall}`;
    }
    this.page5('shrine', { title, mid, tools, rail, grid, panel });
    this.el.select.querySelector('.pg-shrine .u5-pn')?.classList.add('th5-upn');
    look('shrine154');
  },
  // (1.54) a "new look" tip only for players who knew the old page: read before the page is drawn (its own first-time
  // tip marks it), shown after it, and only as the page opens (not on each redraw)
  look5(screen, knewId) {
    const open = !(this.screen === screen && !this.el.select.classList.contains('hidden')), knew = Meta.tipSeen(knewId);
    return (tipId) => {
      if (!open || this.g.mode !== 'town' || !Meta.guideOn) return;
      if (knew) this.tip(tipId); else if (!Meta.tipSeen(tipId)) Meta.markTip(tipId);
    };
  },

  // ------------------------------------------------------------ buttons
  monsAct(act, el) {
    if (act.startsWith('td-') && this.tdAct(act, el)) return; // Tower Defense (td_ui.js)
    if (this.shopAct(act, el)) return;
    if (act.startsWith('wd-') && this.wardrobeAct(act, el)) return; // (1.75) the Wardrobe
    if (act.startsWith('xp-') && this.presentAct(act)) return; // (1.76) the day's Christmas present
    if (act.startsWith('m6-') && this.merchAct(act, el)) return; // (1.42) the Merchant and the Bag (shop_ui.js MerchantUI)
    if (act.startsWith('set-') && this.setAct(act, el)) return; // (1.53) Settings (settings_ui.js)
    if (act.startsWith('rw5-') && this.rw5Act(act, el)) return; // (1.53) the Rewards page (rewards_ui.js)
    if (act.startsWith('sp-') && this.spAct(act, el)) return; // (1.56) the Spirit tree (tree_ui.js SpiritUI)
    if (act === 'pw-stats') { this.powerStats(); return; } // (1.53) ⚡ Power in the top bar: Stats
    if (this.packAct(act, el)) return;
    const id = +el.dataset.id;
    switch (act) {
      case 'lv-open': this.lvOpen = el.dataset.list; this.relist(el.dataset.list); break;
      case 'lv-close': { const k = this.lvOpen; this.lvOpen = null; if (k) this.relist(k); break; }
      case 'lv-set': setListView(el.dataset.list, el.dataset.f, el.dataset.v); this.relist(el.dataset.list); break;
      case 'lv-reset': { const k = el.dataset.list; setListView(k, 'pas', ''); setListView(k, 'group', 'all'); setListView(k, 'atk', ''); setListView(k, 'line', ''); this.relist(k); break; }
      case 'sheet-step': {
        const order = (this.sheetList || []).filter((x) => Box.get(x)), i = order.indexOf(this.sheetId);
        if (i >= 0 && order.length) { this.limPick = null; this.showMonSheet(order[(i + +el.dataset.d + order.length) % order.length]); }
        break;
      }
      // (1.40) the card and the new screens
      case 'noop': break;
      case 'mon-close-bg': if (performance.now() - (this.swiped5 || 0) > 400) this.closeMonSheet(); break; // a tap beside the card
      case 'c5-add': { // a free slot: it joins now and the card stays open, showing it in the team
        const m = Box.get(id);
        if (!m || Box.inTeam(id)) break;
        if (m.hp <= 0) { this.toast('Fainted: heal it at the Clinic first.'); break; }
        if (Box.data.team.length >= Box.teamSize()) { this.pick5 = true; this.showMonSheet(id); break; }
        Box.toggleTeam(id); Audio.play('levelup');
        this.renderTeam(); break;
      }
      case 'c5-pick': this.pick5 = true; this.showMonSheet(this.sheetId); break; // a full team: which one leaves?
      case 'c5-cancel': this.pick5 = false; this.showMonSheet(this.sheetId); break;
      case 'c5-switch': { // the tapped team member leaves and the card's survivalmon takes its slot
        const inc = this.sheetId, at = Box.data.team.indexOf(id), m = Box.get(inc);
        if (!m || at < 0 || Box.inTeam(inc) || m.hp <= 0) break;
        Box.setTeamSlot(at, inc); this.pick5 = false; Audio.play('levelup');
        this.renderTeam(); break;
      }
      case 'c5-evolve': { // straight to the evolving scene: the card already showed the stone; back to the card after
        const m = Box.get(id);
        if (!m || !Box.canEvolve(m)) break;
        this.evoMon = m; this.evoDone = null;
        this.openModal('<div class="modal-box panel evo-box"></div>');
        this.playEvolve(); break;
      }
      case 'c5-move': { // swap two slots of the team
        const team = Box.data.team, a = team.indexOf(this.sheetId), b = +el.dataset.slot;
        if (a < 0 || !(b >= 0 && b < team.length)) break;
        [team[a], team[b]] = [team[b], team[a]];
        Box.save();
        this.renderTeam(); break;
      }
      case 'c5-end': { // a team member's card: an empty slot moves it to the end of the team
        const team = Box.data.team, a = team.indexOf(this.sheetId);
        if (a < 0) break;
        team.splice(a, 1); team.push(this.sheetId); Box.save();
        this.renderTeam(); break;
      }
      case 'c5-takeout': if (Box.inTeam(id)) Box.toggleTeam(id); this.swapOut5 = null; this.renderTeam(); break;
      case 'hero5': this.showHero5(); break;
      case 'bld5': this.showBld5(el.dataset.b); break;
      case 'up5': this.showUp5(el.dataset.line); break;
      case 'm5-close': case 'bld5-close': case 'up5-close': {
        const talk = this.modalKind === 'bld5' && this.bldTalk; // (1.75) opened from the talk box: back to the talk
        this.bld5 = null; this.up5 = null; this.bldTalk = null; this.closeModal();
        if (talk) { this.talk = talk; this.g.modal = 'talk'; this.renderTalk(); }
        break;
      }
      case 'tr-info': { const back = this.modalKind === 'monsheet' ? this.sheetId : null; if (back) this.closeMonSheet(); this.trBack = back; Audio.play('click'); this.showTrainInfo(); break; }
      case 'tr-close': { const back = this.trBack; this.trBack = null; this.closeModal(); if (back && Box.get(back)) this.showMonSheet(back); break; }
      case 'info5': this.toast(el.dataset.k === 'trspot' ? 'An empty training spot: tap a survivalmon, then Train on its card.' : INFO5[el.dataset.k] || ''); break;
      case 'mon-lock': { const m = Box.get(id); if (m) { m.locked = !m.locked; Box.save(); } this.monsRefresh(); break; }
      case 'sel-lock': {
        const chosen = [...(this.freeSel || [])].map((i) => Box.get(i)).filter(Boolean), lock = !chosen.every((m) => m.locked);
        for (const m of chosen) m.locked = lock;
        Box.save(); this.freeSure = false; this.toast(`${lock ? 'Locked' : 'Unlocked'} ${chosen.length}.`); this.showRanch(); break;
      }
      case 'team-tap': break; // handled by the team screen's tap-or-drag code
      case 'hero-toggle': this.heroToggle(); break;
      case 'train-sel': this.trainSel = el.dataset.u; Audio.play('click'); this.renderTraining(); break;
      case 'train-tab': { // (1.51) the Training Hall's rail: Upgrades or a hero's Skill tree, each starts at its top
        const t = el.dataset.t, h = el.dataset.h;
        if (t !== (this.trainTab || 'up') || (h && h !== this.trHero)) { Audio.play('click'); this.showTraining(t, h); const g = this.el.select.querySelector('.u5-g'); if (g) g.scrollTop = 0; }
        break;
      }
      case 'inf-depth': if (+el.dataset.d) { Infini.pick(+el.dataset.d); Audio.play('click'); this.renderTeam(); } break;
      // (1.26) the gate map: open it, pick a gate on it, close it (town_ui: showGateMap)
      case 'gate-map': this.showGateMap(); break;
      case 'gm-pick': this.pickGateMap(+el.dataset.t); break;
      case 'gm-close': if (this.screen === 'gatemap') { Audio.play('click'); this.renderTeam(); } else this.closeModal(); break; // (1.54) the map is a page: back to the team
      case 'hatch-next': this.hatchNext(); break;
      case 'train': {
        const was = Box.isTraining(id), team = Box.inTeam(id), r = Box.toggleTraining(id), m = Box.get(id);
        if (r !== true) this.toast(r === 'run' ? "It's in the run you left open: finish that run first." : r === 'full' ? `All ${Box.trainSpots()} training spots are taken.` : 'Nothing left to train.');
        else if (!was && m) { Audio.play('click'); this.toast(`${team ? `${monName(m)} left the team to train` : `${monName(m)} is training`}: ${m.level >= MAX_PET_LEVEL ? `no more EXP at Lv ${MAX_PET_LEVEL}, but a small chance every 2 hours for a skill grade.` : `${Box.trainRate()} EXP a minute, even with the game closed.`}`); }
        this.monsRefresh(); break;
      }
      case 'free': {
        if (Box.get(id)?.locked) { this.toast('Locked: unlock it first.'); break; }
        if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'Tap again to free'; el.classList.add('danger'); break; }
        const got = Box.free(id);
        if (got) this.toast(`Freed! +${Object.entries(got).map(([l, n]) => `${n} ${SPECIES[l].name} coins`).join(', ')}`);
        this.closeMonSheet();
        this.showRanch(); this.tip('stars'); break; // what those coins are for
      }
      // Free several
      case 'free-mode': this.freeSel = new Set(); this.freeSure = false; this.closeMonSheet(); this.showRanch(); break;
      case 'free-pick': if (this.freeSel.has(id)) this.freeSel.delete(id); else this.freeSel.add(id); this.freeSure = false; this.showRanch(); break;
      case 'free-locked': this.toast('That one is in your team. Take it out of the team to free it.'); break;
      case 'free-all': for (const m of viewMons('ranch', Box.mons)) if (!Box.inTeam(m.id)) this.freeSel.add(m.id); this.freeSure = false; this.showRanch(); break;
      case 'free-none': this.freeSel.clear(); this.freeSure = false; this.showRanch(); break;
      case 'free-cancel': this.freeSel = null; this.freeSure = false; this.showRanch(); break;
      case 'free-go': {
        if (!this.freeSel?.size) break;
        if (!this.freeSure) { this.freeSure = true; this.showRanch(); break; } // the second tap frees them
        const got = {};
        let n = 0;
        for (const fid of this.freeSel) { if (Box.get(fid)?.locked) continue; const g = Box.free(fid); if (g) { n++; for (const [l, c] of Object.entries(g)) got[l] = (got[l] || 0) + c; } }
        this.freeSel = null; this.freeSure = false;
        Audio.play('coin');
        this.toast(`Freed ${n} survivalmon${n === 1 ? '' : 's'}! +${Object.entries(got).map(([l, c]) => `${c} ${SPECIES[l].name}`).join(', ')} coins`);
        this.showRanch(); this.tip('stars'); break;
      }
      case 'star': {
        const m = Box.get(id);
        const s = m && Box.starUp(m);
        if (!s) break;
        Audio.play('levelup');
        this.toast(s >= STAR_MAX ? `${monName(m)} has all five stars, and shines gold!` : s === STAR_GRADE_AT ? `${monName(m)}: ${s} stars! Its attack went up a grade.` : `${monName(m)}: ${s} star${s > 1 ? 's' : ''}!`);
        this.monsRefresh(); break;
      }
      case 'mon-open': this.limPick = null; this.showMonSheet(id); break;
      case 'atk-grades': { // (1.61) an attack's numbers at every grade, open or shut; the card keeps its scroll
        const key = `${id}:${el.dataset.i}`, y = document.querySelector('.u5-mid')?.scrollTop || 0;
        this.atkGr = this.atkGr === key ? null : key;
        this.showMonSheet(id);
        const mid = document.querySelector('.u5-mid'); if (mid) mid.scrollTop = y;
        break;
      }
      case 'lim-open': case 'lim-n': case 'lim-go': case 'lim-cancel': this.limitAct(act, el); break;
      case 'mon-close': this.closeMonSheet(); break;
      case 'mon-team': {
        const m = Box.get(id);
        if (m && !Box.inTeam(id) && m.hp <= 0) { this.toast('Fainted: heal it at the Clinic first.'); break; }
        if (!Box.toggleTeam(id)) this.toast(`Your team is full (${Box.teamSize()}). Take one out first.`);
        this.monsRefresh(); break;
      }
      case 'mon-rename': this.showMonSheet(id, true); break;
      case 'mon-rename-save': {
        Box.rename(id, this.el.modal.querySelector('.mon-name-input')?.value);
        Audio.play('click');
        this.monsRefresh(); break;
      }
      case 'sp-up': if (Box.buyUpgrade(el.dataset.line)) Audio.play('levelup'); this.showRanch(); break;
      // (1.45) the Hatchery: a tap in parent A's (data-s 0) or B's list picks it there, a tap on the picked one drops it
      case 'h-pick': {
        const side = +el.dataset.s, p = this.breedPick || [null, null];
        if (p[side] === id) p[side] = null;
        else { if (p[1 - side] === id) p[1 - side] = null; p[side] = id; }
        this.breedPick = p; this.breedSure = false;
        Audio.play('click');
        this.showHatchery(); break;
      }
      case 'nest-hatch': this.g.hatchInTown(() => this.showHatchery()); break; // (1.45) a ready egg's nest
      // (1.48) an Heirloom Charm on a parent (hbCharmCard)
      case 'hb-charm': this.hbCh = { id }; Audio.play('click'); this.showHatchery(); break;
      case 'hb-chk': if (this.hbCh) this.hbCh.k = +el.dataset.k; this.showHatchery(); break;
      case 'hb-cht': if (this.hbCh) this.hbCh.t = +el.dataset.t; this.showHatchery(); break;
      case 'hb-chx': this.hbCh = null; this.showHatchery(); break;
      case 'hb-chgo': {
        const C = this.hbCh, m = C && Box.get(C.id);
        if (m && Box.useCharm(m, C.k, C.t)) { Audio.play('levelup'); this.toast(`${monName(m)} now passes ${skillName(m.skills[C.k])} ${Math.round(charmSplit(C.t) * 100)}% of the time.`); Analytics.track('td_charm_used', { tier: C.t }); }
        this.hbCh = null; this.showHatchery(); break;
      }
      // (1.50) take the charm off (back to your charms), or move it to the parent's other skill
      case 'hb-choff': {
        const m = this.hbCh && Box.get(this.hbCh.id), t = Box.takeCharm(m);
        if (t) { Audio.play('click'); this.toast(`Charm ${['', 'I', 'II', 'III'][t]} is back with your charms.`); }
        this.hbCh = { id: this.hbCh?.id }; this.showHatchery(); break;
      }
      case 'hb-chmv': {
        const C = this.hbCh, m = C && Box.get(C.id), t = Box.takeCharm(m);
        if (t && Box.useCharm(m, C.k, t)) { Audio.play('levelup'); this.toast(`${monName(m)} now passes ${skillName(m.skills[C.k])} ${Math.round(charmSplit(t) * 100)}% of the time.`); }
        this.hbCh = null; this.showHatchery(); break;
      }
      case 'breed': {
        if (!this.breedSure) { this.breedSure = true; Audio.play('click'); this.showHatchery(); break; } // the second tap breeds
        this.breedSure = false;
        const [a, b] = this.breedPick || [];
        const species = Box.breed(a, b, Shrine.odds());
        if (species) { this.breedPick = [null, null]; Audio.play('chest'); this.toast(`An egg! It hatches in ${mmss(BRED_HATCH / this.g.hatchMult())}, twice as fast in a run.`); }
        this.showHatchery(); break;
      }
      case 'cl5-pick': this.clSel = this.clSel === id ? null : id; Audio.play('click'); this.showClinic(); break; // (1.54) the Clinic's panel shows this one
      case 'heal': { const m = Box.get(id); if (m && Meta.coins >= healCost(m)) { Meta.data.coins -= healCost(m); Meta.save(); this.flowHealed(); Box.heal(m); Audio.play('heal'); } else if (m) this.toast('Not enough coins to heal it yet.'); if (this.screen === 'clinic') { this.showClinic(); if (this.sheetId != null) this.showMonSheet(this.sheetId); } else this.monsRefresh(); break; }
      case 'heal-all': {
        const total = Box.hurtMons().reduce((s, m) => s + healCost(m), 0);
        if (Meta.coins >= total) { Meta.data.coins -= total; Meta.save(); this.flowHealed(); for (const m of Box.hurtMons()) Box.heal(m); Audio.play('heal'); }
        this.showClinic(); break;
      }
      case 'dex': this.showDexSheet(el.dataset.sp); break;
      case 'dex-open': this.showDexSheet(el.dataset.sp); break;
      case 'dex-step': this.stepDex(+el.dataset.d); break;
      case 'dex-close': if (performance.now() - (this.swiped5 || 0) > 400) this.closeDexSheet(); break;
      case 'dex-tab': this.dexTab = el.dataset.t; Audio.play('click'); this.showSurvilection(); break;
      case 'foe': this.showFoeSheet(el.dataset.foe); break;
      case 'shrine-buy': { let n = 0; while (n < (this.buyN || 1) && Shrine.buy(el.dataset.node)) n++; if (n) Audio.play('levelup'); else this.toast('Not enough Spirit Drops yet: they come from catches, kills, eggs and medals.'); this.showShrine(); break; } // up to ×N levels
      case 'sh5-sec': this.shSec = el.dataset.s; Audio.play('click'); this.showShrine(); break; // (1.54) the Shrine's rail
      case 'research': if (Shrine.startResearch()) this.toast('Research started. It keeps going while the game is closed.'); this.showShrine(); break;
    }
  },
};

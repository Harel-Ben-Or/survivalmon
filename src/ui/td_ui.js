// Tower Defense screens (td/td.js runs the board): a thin strip on top (lives, berries, the level, wave, pause),
// the bar of your 5 basic mons along the bottom (drag one onto the board to summon it; it lights up when you have the
// berries, grey when not), 1x 2x 3x and Go beside it, the Watchtower page and the end screen. Rewards are paid here
// (tdRewards). (1.48, the user's idea) The Watchtower: a small picker of the basic mons at the side, your team and the
// breeds it makes big, an i on each for its skill and numbers; the level card opens the level chart; a second
// section upgrades towers with mon coins.
import { screenRect } from '../core/bigscreen.js';
import { SPECIES, TYPES, STONE_OF, BASE_IDS } from '../content/species.js';
import { artURL } from '../gfx/art.js';
import { iconURL } from '../gfx/assets.js';
import { Audio } from '../core/audio.js';
import { TILE } from '../world/world.js';
import { TileGround } from '../world/tileground.js';
import { Box, charmsHeld, breedEggSkills } from '../systems/collection.js';
import { Meta } from '../systems/meta.js';
import { Shrine } from '../systems/shrine.js';
import { runPay } from '../systems/offline.js';
import { coinURL } from '../systems/monweapons.js';
import { STONES } from '../content/species.js';
import {
  TD_MAPS, TD_MAP_ORDER, TD_WAVES, LEVEL_WAVES, levelWaves, tdPay, NEED_BASICS, TD_REWARD, levelMap, levelRound, levelName, levelHp, starsFor, NATIVE_NAME,
  TOWER_UP, CHARM_WAVES, CHARM_SPLIT, charmTier, tdWave, EARLY_BONUS, START_BERRIES,
  TD_LINE,
} from '../td/td_data.js';
import { TD_TEXT } from '../td/td_text.js';
import { tdLevel, tdBasics, tdBreed, mergeResult, tdStats, tdUnlocked, tdLevels, tdTopLevel, tdUpLevel, tdUpCost, tdUpOf, tdBuyUp, Board, BW, BH } from '../td/td.js';
import { xBtn } from './xbtn.js';
import { place } from './upright.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const icon = (id, s = 2) => iconURL('icon', id, s);
const img = (src, cls = '') => `<img class="px ${cls}" src="${src}" alt="" draggable="false">`;
const HIT = { shooter: 'Medium reach', zapper: 'Medium reach', slam: 'Short, all around', aura: 'Short, all around', lobber: 'Long, onto the road', roller: 'Rolls down the road', support: 'Helps the towers next to it' };
const hitOf = (sp) => (sp.legend && sp.arch === 'roller' ? 'Dives on the road' : HIT[sp.arch] || '');
const LEVEL_NAME = ['Basic mon', 'Level 1 breed', 'Level 2 breed', 'Level 3 breed'];
// (Dec 19) what a mon is: a Legendary or a Legendary breed goes by its form
// (Dec 19) a team holds 2 Legendaries at most
const legFull = (team) => TD_LINE.live && team.filter((id) => SPECIES[id].legend).length >= TD_LINE.maxLeg;
const legFits = (team, out, id) => !SPECIES[id].legend || SPECIES[out].legend || !legFull(team);
const kindName = (id) => { const sp = SPECIES[id]; return sp?.legend ? `Legendary${sp.solo ? '' : ' breed'}${sp.form ? `, ${['', '2nd', '3rd'][sp.form]} form` : ''}` : LEVEL_NAME[tdLevel(id)]; };
const ROMAN = ['', 'I', 'II', 'III'];
const SV = {
  play: 'M4 2.5v11l9-5.5z', chev: 'M5.5 2.5 11 8l-5.5 5.5L4 12l4-4-4-4z', lock: 'M4.5 7V5a3.5 3.5 0 0 1 7 0v2h1v7h-9V7zm1.8 0h3.4V5a1.7 1.7 0 0 0-3.4 0z',
  star: 'M8 1.2l2 4.3 4.7.5-3.5 3.2 1 4.6L8 11.5l-4.2 2.3 1-4.6L1.3 6l4.7-.5z', pause: 'M4 2.5h3v11H4zm5 0h3v11H9z',
  tower: 'M4 1.5h2v2h1.2v-2h1.6v2H10v-2h2v4l-1 1V13h1.5v1.5h-9V13H5V6.5l-1-1z', up: 'M8 2l5.5 6H10v6H6V8H2.5z',
};
const sv = (k, c = 'currentColor', s = 12) => `<svg viewBox="0 0 16 16" width="${s}" height="${s}" fill="${c}" aria-hidden="true"><path d="${SV[k]}"/></svg>`;
const starRow = (n, s = 10) => `<span class="tw-st" aria-label="${n} of 3 stars">${[0, 1, 2].map((i) => sv('star', i < n ? '#ffd84a' : 'rgba(255,255,255,.18)', s)).join('')}</span>`;
const ib = (k, id, lbl) => `<button class="tw-i" data-mact="td-i" data-k="${k}" data-id="${id}" aria-label="About ${esc(lbl)}">i</button>`;
// (1.48) a tower's upgrade level as a pill: a basic mon's own level; a breed's two parents' levels added up
const lvPill = (id, cls = '') => { const n = tdUpOf(id); return `<i class="tw-lvb ${n ? '' : 'z'} ${cls}" aria-label="Tower Lv ${n}">Lv ${n}</i>`; };
// (1.49, the user's rule) a survivalmon you've never had is a "?" and "???" here, the way the Survilection keeps its
// secrets: its picture, name and skill wait until you catch, hatch or evolve one. The "?" is a picture, so every
// place keeps its size.
const Q_ROWS = ['.####.', '##..##', '....##', '...##.', '..##..', '..##..', '......', '..##..', '..##..'];
const Q_PIC = (() => {
  let dark = '', lit = '';
  Q_ROWS.forEach((row, y) => [...row].forEach((c, x) => {
    if (c !== '#') return;
    dark += `<rect x="${x + 4}" y="${y + 3}" width="3" height="3"/>`;
    lit += `<rect x="${x + 5}" y="${y + 4}" width="1" height="1"/>`;
  }));
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="2 2 12 12" shape-rendering="crispEdges"><g fill="#0d1517" opacity=".8">${dark}</g><g fill="#c8d3d0">${lit}</g></svg>`)}`;
})();
const known = (id) => tdUnlocked(id);
const monPic = (id) => (known(id) ? artURL('creature', id) : Q_PIC);
const monName = (id) => (known(id) ? SPECIES[id].name : '???');
const monImg = (id, cls = '') => (known(id) ? img(artURL('creature', id), cls) : img(Q_PIC, `${cls} tdq`));
const upFrom = (id) => { const sp = SPECIES[id], [a, b] = sp.pair || [sp.line || id, sp.line || id]; return a === b ? `${esc(SPECIES[a].name)} ${tdUpLevel(a)} ×2` : `${esc(SPECIES[a].name)} ${tdUpLevel(a)} + ${esc(SPECIES[b].name)} ${tdUpLevel(b)}`; };
const short = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}K` : n.toLocaleString());
// (1.48) the Heirloom Charm's picture (a stand-in until its own art) with its tier
export const charmPic = (t, s = 2) => icon(['ring', 'ring', 'ring', 'ring'][t] || 'ring', s);
const charmTag = (t) => `<span class="tw-cht t${t}">${img(charmPic(t))}<b>${ROMAN[t]}</b></span>`;

// A tower's skill line: its own, or its level 1 breed's (a level 2 or 3 breed: the same, stronger)
// A tower's level 1 breed (or itself: a basic mon or a level 1 breed)
function tdRoot(id) {
  if (TD_TEXT[id]) return id;
  for (const s of Object.values(SPECIES)) if (s.stage === 2 && (s.evo === id || SPECIES[s.evo]?.evo === id)) return s.id;
  return id;
}
export function tdSkillLine(id) {
  if (TD_TEXT[id]) return TD_TEXT[id];
  for (const s of Object.values(SPECIES)) if (s.stage === 2 && (s.evo === id || SPECIES[s.evo]?.evo === id)) return `${TD_TEXT[s.id] || ''} Stronger.`;
  return '';
}

// the two forms a merge takes: two different Legendaries merge in their 2nd forms
const mergeFrom = (a, b) => (a !== b && SPECIES[a].legend && SPECIES[b].legend ? [SPECIES[a].evo, SPECIES[b].evo] : [a, b]);
// why a merge is still locked: hatch that breed first, or evolve one
const needsEvolve = (id) => { const sp = SPECIES[id]; return sp.legend ? sp.solo || sp.form > 0 : tdLevel(id) > 1; };
// The breeds a set of basic mons can make in TD: every pair (and each mon with itself), with its
// level 2 and 3 forms and whether you've unlocked each one
function teamBreeds(ids) {
  const out = [];
  for (let i = 0; i < ids.length; i++) for (let j = i; j < ids.length; j++) {
    const b = tdBreed(ids[i], ids[j]);
    if (!b || !SPECIES[b] || out.some((o) => o.id === b)) continue;
    const l2 = SPECIES[b].evo && SPECIES[SPECIES[b].evo] ? SPECIES[b].evo : null, l3 = l2 && SPECIES[SPECIES[l2].evo] ? SPECIES[l2].evo : null;
    out.push({ id: b, a: ids[i], b: ids[j], ok: tdUnlocked(b), forms: [l2, l3].filter(Boolean).map((id) => ({ id, ok: tdUnlocked(id) })) });
  }
  return out;
}
const readyCount = (ids) => teamBreeds(ids).filter((o) => o.ok).length;

// a map's board as a small picture (the real ground and road), made once
const thumbs = {};
function mapThumb(g, id) {
  if (thumbs[id]) return thumbs[id];
  const tg = g.tileGround;
  if (!tg) return '';
  const b = new Board(TD_MAPS[id]), G = new TileGround(tg.cfg, tg.sheets, tg.grass);
  G.attach(b);
  const c = document.createElement('canvas'); c.width = BW; c.height = BH;
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  G.draw(x, { x: 0, y: 0 }, { w: BW, h: BH });
  return (thumbs[id] = c.toDataURL('image/jpeg', 0.8));
}
// (1.48) the same picture as a class (made once in a <style>), so a chart of many levels doesn't repeat it in every cell
const thumbCls = {};
function mapCls(g, id) {
  if (thumbCls[id]) return thumbCls[id];
  const url = mapThumb(g, id);
  if (!url) return '';
  const st = document.createElement('style');
  st.textContent = `.tdm-${id}{background-image:url(${url})}`;
  document.head.appendChild(st);
  return (thumbCls[id] = `tdm-${id}`);
}

export const TDUI = {
  // ------------------------------------------------------------ the Watchtower page
  showWatchtower() {
    const own = tdBasics();
    if (own.length < NEED_BASICS) {
      this.page('watchtower', `<p class="pg-note">The Watchtower opens once you have ${NEED_BASICS} different basic mons. You have ${own.length} of ${NEED_BASICS}.</p>`, { title: 'Watchtower' });
      return;
    }
    const sv0 = Meta.data.tdSave, top = tdTopLevel();
    if (!this.tdTeam) this.tdTeam = (sv0?.picks || Meta.data.tdPicks || []).filter((id) => own.includes(id)).slice(0, 5);
    if (!this.tdLv) this.tdLv = sv0 ? sv0.level || 1 : top;
    this.tdLv = Math.max(1, Math.min(top, this.tdLv));
    const sec = this.tdSec || 'defend';
    // (1.48) open from the first visit: the dot counts the basic mons whose next tower level you can pay for now
    const canUp = BASE_IDS.filter((id) => { const c = tdUpCost(id); return c !== null && Box.speciesCoins(id) >= c; }).length;
    const rail = `<nav class="u5-rail" aria-label="Watchtower sections">
      <button class="${sec === 'defend' ? 'on' : ''}" data-mact="td-sec" data-s="defend" aria-pressed="${sec === 'defend'}">${sv('tower', 'currentColor', 22)}<span>Defend</span></button>
      <button class="${sec === 'up' ? 'on' : ''}" data-mact="td-sec" data-s="up" aria-pressed="${sec === 'up'}">${img(coinURL(this.tdTeam.find((id) => !SPECIES[id].legend) || own[0]))}<span>Upgrades</span>${canUp ? `<i class="u5-dot">${canUp}</i>` : ''}</button></nav>`;
    if (sec === 'up') this.page5('watchtower', { title: 'Tower upgrades', mid: '<span class="u5-mu">paid with mon coins</span>', grid: this.tdUpGrid(), panel: this.tdUpPanel(), rail });
    else this.page5('watchtower', { title: 'Watchtower', mid: '', grid: this.tdPicker(own), panel: this.tdMain(), rail });
    const pg = this.el.select.querySelector('.pg');
    pg.classList.add(sec === 'up' ? 'twu' : 'twc');
    // what's open on top: the level chart or an i card
    const P = this.tdPop;
    if (P) {
      const html = P.k === 'chart' ? this.tdChart() : P.k === 'charm' ? this.tdCharmCard() : P.k === 'breed' ? this.tdBreedCard(P.id) : this.tdMonCard(P.id);
      pg.insertAdjacentHTML('beforeend', `<div class="tc-dim" data-mact="td-x"></div><div class="tc-pop ${P.k === 'chart' ? 'chart' : ''}" role="dialog">${xBtn('data-mact="td-x"', { label: 'Close' }).replace('class="', 'class="tw-x ')}${html}</div>`);
    }
  },
  // the basic mons as small tiles: gold frame = in the team, a lock = never had one
  tdPicker(own) {
    const team = this.tdTeam;
    return `<div class="tc-pk ${own.some((id) => SPECIES[id].legend) ? 'w4' : ''}">${[...BASE_IDS, ...own.filter((id) => SPECIES[id].legend)].map((id) => { // (a Legendary shows only once you have one)
      const sp = SPECIES[id], k = team.indexOf(id), off = !own.includes(id);
      return `<button class="tc-p ${k >= 0 ? 'on' : ''} ${off ? 'off' : ''} ${this.tdPop?.id === id && this.tdPop.k === 'swap' ? 'focus' : ''}" ${off ? 'disabled' : `data-mact="td-pick" data-id="${id}"`} style="--c:${TYPES[sp.type].color}" aria-pressed="${k >= 0}" aria-label="${off ? 'Not caught yet' : esc(sp.name)}">${(off ? img(Q_PIC, 'tdq') : img(artURL('creature', id)))}${off ? '' : tdUpLevel(id) ? `<i class="tc-pl">${tdUpLevel(id)}</i>` : ''}</button>`;
    }).join('')}</div><div class="tc-pkh">${team.length < 5 ? `Tap ${5 - team.length} more to bring them.` : 'Tap one to read it and swap it in.'}</div>`;
  },
  // your team, the breeds it makes, the level, the charm and Go
  tdMain() {
    const team = this.tdTeam, hi = this.tdPop?.k === 'mon' && team.includes(this.tdPop.id) ? this.tdPop.id : null;
    const card = (id) => {
      const sp = SPECIES[id], L = tdUpLevel(id);
      return `<div class="tc-tc ${hi === id ? 'hi' : ''}" style="--c:${TYPES[sp.type].color}">${lvPill(id, 'tc-ul')}${ib('mon', id, sp.name)}
        ${img(artURL('creature', id), 'tc-big')}<b>${esc(sp.name)}</b><span class="tc-sk">${esc(sp.unique?.name || '')}</span><span class="tc-ha">${hitOf(sp)}</span></div>`;
    };
    const gaps = Array.from({ length: 5 - team.length }, () => `<div class="tc-tc gap"><span>${place('Pick a basic mon on the left')}</span></div>`).join('');
    const list = teamBreeds(team).sort((x, y) => y.ok - x.ok), okN = list.filter((o) => o.ok).length;
    const bcard = (o) => `<div class="tc-bc ${o.ok ? '' : 'lock'} ${hi ? (o.a === hi || o.b === hi ? 'hi' : 'dim') : ''}"><span class="tc-bp">${monImg(o.id)}${lvPill(o.id)}</span><span><b>${esc(monName(o.id))}</b><small>${mergeFrom(o.a, o.b).map((x) => monImg(x)).join('')}${o.ok ? '' : `<em>${sv('lock', '#93ada9', 10)}</em>`}</small></span>${ib('breed', o.id, o.ok ? SPECIES[o.id].name : 'a breed you have not hatched')}</div>`;
    const breeds = list.length ? `<div class="tc-bg">${list.map(bcard).join('')}</div>` : `<div class="tc-none">${place('Pick your team on the left: the breeds they can merge into show here.')}</div>`;
    // the level, or the game you left
    const L = this.tdLv, lv = tdLevels()[L] || {}, sv0 = Meta.data.tdSave;
    const cont = sv0 && (sv0.level || 1) === L && sv0.picks.length === team.length && sv0.picks.every((id) => team.includes(id));
    const m = levelMap(L);
    const level = `<button class="tw-lv" data-mact="td-chart" aria-label="Level ${L}: pick a level"><span class="tw-lvp ${mapCls(this.g, m)}"></span>
      <span class="tw-lvc"><span class="tw-lvt"><b>Level ${L}</b>${starRow(lv.st || 0, 11)}</span><span class="tw-lvm">${esc(levelName(L))}</span>
      <span class="tw-lvx">${cont ? `<span class="tw-lvg">wave ${sv0.wave} cleared · ${sv0.lives} lives</span>` : `<span><b>${levelWaves(L)}</b> waves</span><span>health <b>x${levelHp(L).toFixed(1)}</b></span><span>${lv.best ? `best: wave ${lv.best}` : `${NATIVE_NAME[TD_MAPS[m].native]} come too`}</span>`}</span></span>
      ${sv('chev', '#93ada9', 12)}</button>`;
    const bank = Meta.data.tdWaveBank || 0, held = [1, 2, 3].reduce((n, t) => n + charmsHeld(t), 0);
    const charm = `<div class="tc-cm">${img(charmPic(1))}<span><b>${bank}/${CHARM_WAVES}</b><i><i style="width:${(100 * bank) / CHARM_WAVES}%"></i></i>${held ? `<small>${held} held</small>` : ''}</span>${ib('charm', 'charm', 'Heirloom Charm')}</div>`;
    const go = team.length < 5 ? `<button class="u5-b y u5-go" disabled>Pick ${5 - team.length} more</button>`
      : `<button class="u5-b y u5-go" data-mact="td-start">${sv('play')}${cont ? `Continue Level ${L}` : `Defend Level ${L}`}</button>`;
    return `<div class="u5-l">Your team<span class="u5-sp"></span>tap <i class="tw-ik">i</i> to read a skill</div>
      <div class="tc-tm">${team.map(card).join('')}${gaps}</div>
      <div class="u5-l">Breeds they make${list.length ? ` <b class="tc-cnt">${okN} of ${list.length}</b>` : ''}<span class="u5-sp"></span>merge two towers on the board</div>
      ${breeds}
      <div class="tc-ft">${level}${charm}${go}</div>`;
  },
  // a tower's numbers as chips (and what its parents' upgrades add)
  tdChips(id) {
    const up = tdUpOf(id);
    return `<div class="tc-st">${tdStats(id).filter(([, v]) => v !== '-').map(([k, v]) => `<span>${k} <b>${v}</b></span>`).join('')}<span><b>${hitOf(SPECIES[id])}</b></span>${up ? `<span class="up">Tower Lv ${up} <b>Attack +${Math.round(up * TOWER_UP.bonus * 100)}%</b></span>` : ''}</div>`;
  },
  tdHead(id, hint = '') {
    // one you've never had: a "?" with how to find it, no name, types or skill
    if (!known(id)) return `<div class="tc-ph">${img(Q_PIC, 'tdq')}<div><div class="tc-pt"><b class="tc-pn">???</b><span class="tc-lvn">${kindName(id)}</span></div>
      <div class="tc-skl">${hint}</div></div></div>`;
    const sp = SPECIES[id], pills = (sp.types || [sp.type]).map((t) => `<span class="tw-ty" style="background:${TYPES[t].color}">${TYPES[t].name}</span>`).join('');
    return `<div class="tc-ph">${img(artURL('creature', id))}<div><div class="tc-pt"><b class="tc-pn">${esc(sp.name)}</b>${pills}<span class="tc-lvn">${kindName(id)}</span></div>
      <div class="tc-skl"><b>${esc(SPECIES[tdRoot(id)].unique?.name || sp.unique?.name || 'Skill')}:</b> ${esc(tdSkillLine(id))}</div></div></div>`;
  },
  // i on a basic mon (or a tap on one in the picker): its skill and numbers, the breeds it makes with your team, and
  // for one not in the team, who to swap it in for (with how many hatched breeds the team would have then)
  tdMonCard(id) {
    const team = this.tdTeam, inTeam = team.includes(id);
    const rows = (inTeam ? team : team.slice(0, 5)).map((p) => {
      const b = tdBreed(p, id); if (!b || !SPECIES[b]) return '';
      const ok = tdUnlocked(b);
      return `<div class="tc-mr ${ok ? '' : 'lock'}">${mergeFrom(id, p).map((x) => monImg(x)).join('+')}<span class="tc-eq">=</span>${monImg(b, 'b')}<b>${esc(monName(b))}</b>${lvPill(b, 'in')}${ok ? '' : `<em>${sv('lock', '#93ada9', 10)}</em>`}${ib('breed', b, ok ? SPECIES[b].name : 'a breed you have not hatched')}</div>`;
    }).join('');
    let swap = '';
    if (!inTeam && (team.length >= 5 || (SPECIES[id].legend && legFull(team)))) {
      const now = readyCount(team);
      swap = `<div class="u5-l">Swap it in for<span class="u5-sp"></span>${SPECIES[id].legend && legFull(team) ? `${TD_LINE.maxLeg} Legendaries at most` : `hatched breeds: ${now} now, after the swap`}</div><div class="tc-sw">${team.filter((p) => legFits(team, p, id)).map((p) => {
        const n = readyCount(team.map((x) => (x === p ? id : x))), d = n - now;
        return `<button class="tc-swb" data-mact="td-swap" data-out="${p}" data-in="${id}">${img(artURL('creature', p))}<span><b>${esc(SPECIES[p].name)}</b><small class="${d > 0 ? 'up' : d < 0 ? 'dn' : ''}">${n}${d ? ` (${d > 0 ? '+' : ''}${d})` : ' (same)'}</small></span></button>`;
      }).join('')}</div>`;
    }
    const L = tdUpLevel(id);
    return `${this.tdHead(id)}${this.tdChips(id)}${swap}
      <div class="u5-l">${inTeam ? 'Merges with your team' : 'Would merge with your team'}<span class="u5-sp"></span>${SPECIES[id].legend ? `<span>Tower Lv ${L}, your best one</span>` : `<button class="tc-lnk" data-mact="td-upgo" data-id="${id}">${img(coinURL(id))}Tower Lv ${L}${tdUpCost(id) !== null ? ' · upgrade' : ''}</button>`}</div>
      <div class="tc-mg">${rows || '<span class="u5-mu">Pick your team first.</span>'}</div>`;
  },
  // i on a breed: its skill, its parents and its level 1, 2 and 3 forms side by side
  tdBreedCard(b) {
    const sp = SPECIES[b], [a, c] = sp.pair || [sp.line, sp.line], forms = [b, sp.evo, SPECIES[sp.evo]?.evo].filter((f) => f && SPECIES[f]);
    const st = forms.map((f) => tdStats(f));
    const hint = sp.legend && sp.solo ? `Not seen yet: evolve your ${esc(SPECIES[a].name)} to find out what it is, then merge two of it here.` : `Not hatched yet: breed ${esc(SPECIES[a].name)} with ${esc(SPECIES[c].name)} in the Hatchery to find out what it is, then merge ${sp.legend ? 'their 2nd forms' : 'it'} here.`;
    return `${this.tdHead(b, hint)}
      <div class="tc-from"><span>Made from</span>${mergeFrom(a, c).map((x) => `${monImg(x)}<b>${esc(monName(x))}</b>${lvPill(x)}`).join('+')}<span>=</span><b class="tc-tot">Tower Lv ${tdUpOf(b)}</b>${sp.legend ? '' : `<button class="tc-lnk" data-mact="td-upgo" data-id="${a}">${img(coinURL(a))}upgrade</button>`}</div>
      <div class="u5-l">It grows: merge two of the same</div>
      <div class="tc-gw" style="grid-template-columns: 92px repeat(${forms.length}, minmax(0, 1fr))"><span></span>${forms.map((f, i) => `<div class="tc-gc ${known(f) ? '' : 'lock'}">${monImg(f)}<b>${esc(monName(f))}</b><small>${SPECIES[f].legend ? ['1st', '2nd', '3rd'][SPECIES[f].form] + ' form' : kindName(f)}</small></div>`).join('')}
        ${st[0].map((row, r) => `<span class="tc-gk">${row[0]}</span>${st.map((x) => `<span class="tc-gv">${x[r][1]}</span>`).join('')}`).join('')}</div>`;
  },
  // i on the charm: what it does, how many you hold, how the next one comes
  tdCharmCard() {
    const bank = Meta.data.tdWaveBank || 0, top = tdTopLevel();
    return `<div class="tc-ph">${img(charmPic(1))}<div><div class="tc-pt"><b class="tc-pn">Heirloom Charm</b><span class="tc-lvn">for the Hatchery</span></div>
      <div class="tc-skl">Put one on a parent in the Hatchery and pick one of its two skills: it passes that skill more often in the egg it makes. You can take it off again before it breeds.</div></div></div>
      <div class="tc-chs">${[1, 2, 3].map((t) => `<div class="tc-ch">${charmTag(t)}<span><b>${Math.round(CHARM_SPLIT[t] * 100)} / ${Math.round(100 - CHARM_SPLIT[t] * 100)}</b><small>you have ${charmsHeld(t)}</small></span></div>`).join('')}</div>
      <div class="u5-l">How you get them</div>
      <div class="tc-how"><span>Every <b>${CHARM_WAVES} waves</b> you clear, all games added up: <b>${ROMAN[charmTier(1, false)]}</b> on Levels 1 to 6, <b>${ROMAN[charmTier(7, false)]}</b> from Level 7.</span>
        <span>Your <b>first win</b> of a level, and every win from Level ${LEVEL_WAVES.length + 1} on, gives one instead: <b>${ROMAN[charmTier(1, true)]}</b> on Levels 1 to 6, <b>${ROMAN[charmTier(7, true)]}</b> from Level 7.</span></div>
      <div class="tw-cm"><span class="tw-cmi">${img(charmPic(top > 6 ? 2 : 1))}</span><span class="tw-cmt"><b>Next charm</b> ${bank} / ${CHARM_WAVES} waves</span><span class="tw-cmb"><i style="width:${(100 * bank) / CHARM_WAVES}%"></i></span><span class="tw-cmh"></span></div>`;
  },
  // the level chart: the six maps across, their Lv 1, 2, 3... down, stars on each, the ones not open yet locked
  tdChart() {
    const top = tdTopLevel(), T = tdLevels(), rounds = Math.max(2, levelRound(top) + 1), cur = this.tdLv;
    const cell = (L) => {
      const open = L <= top, st = T[L]?.st || 0, m = levelMap(L);
      return `<button class="tw-cc ${mapCls(this.g, m)} ${L === cur ? 'on' : ''} ${open ? '' : 'lock'}" ${open ? `data-mact="td-lv" data-l="${L}"` : 'disabled'} aria-label="Level ${L}${open ? '' : ', locked'}">
        <b>${L}</b>${open ? starRow(st, 9) : `<i>${sv('lock', '#d0d8d5', 11)}</i>`}</button>`;
    };
    let rows = '';
    for (let r = 1; r <= rounds; r++) rows += `<span class="tw-chr">Lv ${r}</span>${TD_MAP_ORDER.map((_, i) => cell((r - 1) * TD_MAP_ORDER.length + i + 1)).join('')}`;
    return `<div class="tw-chh"><b>Levels</b><span>Win a level to open the next. Each one: creatures 25% tougher. Levels 1 to ${LEVEL_WAVES.length} are shorter.</span></div>
      <div class="tw-chg"><span></span>${TD_MAP_ORDER.map((id) => `<span class="tw-chm">${esc(TD_MAPS[id].name)}</span>`).join('')}${rows}</div>`;
  },
  // ------------------------------------------------------------ tower upgrades (mon coins)
  tdUpGrid() {
    const sel = this.tdUpId || this.tdTeam.find((id) => !SPECIES[id].legend) || BASE_IDS[0];
    this.tdUpId = sel;
    return `<div class="u5-g tw-ug">${BASE_IDS.map((id) => {
      const L = tdUpLevel(id), c = Box.speciesCoins(id), cost = tdUpCost(id), can = cost !== null && c >= cost;
      // one you've never caught: a "?" (its coin has its face, so that goes too)
      if (!known(id)) return `<button class="tw-ut off" disabled aria-label="Not caught yet">${img(Q_PIC, 'tdq')}<span>–</span></button>`;
      return `<button class="tw-ut ${id === sel ? 'on' : ''}" data-mact="td-upsel" data-id="${id}" style="--c:${TYPES[SPECIES[id].type].color}" aria-pressed="${id === sel}" aria-label="${esc(SPECIES[id].name)}: tower Lv ${L}, ${c} coins">
        ${img(artURL('creature', id))}<i class="tw-ul">Lv ${L}</i>${can ? '<i class="tw-uc"></i>' : ''}<span>${img(coinURL(id))}${short(c)}</span></button>`;
    }).join('')}</div>`;
  },
  tdUpPanel() {
    const id = this.tdUpId, sp = SPECIES[id], L = tdUpLevel(id), c = Box.speciesCoins(id), cost = tdUpCost(id), N = this.tdN || 1;
    let n = 0, total = 0;
    for (let l = L; n < N; n++, l++) { const k = l >= TOWER_UP.max ? null : 5 + 5 * l; if (k === null || total + k > c) break; total += k; }
    const pc = (x) => `+${Math.round(x * TOWER_UP.bonus * 100)}%`;
    const team = this.tdTeam, uses = teamBreeds(team.includes(id) ? team : [...team.slice(0, 4), id]).filter((o) => o.a === id || o.b === id);
    return `<div class="tw-uh">${img(artURL('creature', id), 'tw-ub')}<div><b class="tc-pn">${esc(sp.name)} towers</b><div class="tw-ulv">Lv <b>${L}</b>${L < TOWER_UP.max ? ` <span>→ ${L + n || L + 1}</span>` : ' (top)'}</div>
        <div class="tw-ucn">${img(coinURL(id))}<b>${c.toLocaleString()}</b> ${esc(sp.name)} coins</div></div></div>
      <div class="tc-skl">Each level: <b>+10% Attack</b> for ${esc(sp.name)} towers and every breed with ${esc(sp.name)} in it. A breed's tower level is its two parents' levels added up.</div>
      <div class="u5-l tw-uul">${team.includes(id) ? 'In your team' : 'With your team'}<span class="u5-sp"></span>Tower Lv and Attack</div>
      <div class="tw-uu">${[{ id, a: id, b: id, me: true }, ...uses].slice(0, 6).map((o) => `<span>${monImg(o.id)}<b>${esc(monName(o.id))}</b><em>Lv ${tdUpOf(o.id)} · ${pc(tdUpOf(o.id))}</em></span>`).join('')}</div>
      <span class="u5-sp"></span>
      <div class="tw-ubt">${[1, 10].map((k) => `<button class="u5-b ${k === N ? 'on' : ''} tw-un" data-mact="td-upn" data-n="${k}">×${k}</button>`).join('')}
        <button class="u5-b y u5-go" data-mact="td-up" ${n ? '' : 'disabled'}>${cost === null ? 'At the top' : n ? `${sv('up')}Upgrade${n > 1 ? ` ×${n}` : ''} · ${img(coinURL(id))}${total.toLocaleString()}` : `Need ${cost} coins`}</button></div>`;
  },
  tdAct(act, t) {
    const own = tdBasics(), team = this.tdTeam || [];
    switch (act) {
      case 'td-pick': {
        const id = t.dataset.id;
        if (!own.includes(id)) return true;
        const k = team.indexOf(id);
        if (k >= 0) { team.splice(k, 1); this.tdPop = null; }
        else if (team.length < 5 && !(legFull(team) && SPECIES[id].legend)) { team.push(id); this.tdPop = null; }
        else this.tdPop = { k: 'swap', id }; // full: read it, and swap it in for one
        Meta.data.tdPicks = [...team]; Meta.save();
        break;
      }
      case 'td-swap': { const i = team.indexOf(t.dataset.out); if (i >= 0 && !team.includes(t.dataset.in) && legFits(team, t.dataset.out, t.dataset.in)) team[i] = t.dataset.in; this.tdPop = null; Meta.data.tdPicks = [...team]; Meta.save(); break; }
      case 'td-i': this.tdPop = { k: t.dataset.k, id: t.dataset.id }; break;
      case 'td-x': this.tdPop = null; break;
      case 'td-chart': this.tdPop = { k: 'chart' }; break;
      case 'td-lv': this.tdLv = +t.dataset.l; this.tdPop = null; break;
      case 'td-sec': this.tdSec = t.dataset.s; this.tdPop = null; if (this.tdSec === 'up') this.tip('td_upgrades'); break;
      case 'td-upgo': this.tdSec = 'up'; this.tdUpId = t.dataset.id; this.tdPop = null; this.tip('td_upgrades'); break;
      case 'td-upsel': this.tdUpId = t.dataset.id; break;
      case 'td-upn': this.tdN = +t.dataset.n; break;
      case 'td-up': { const n = tdBuyUp(this.tdUpId, this.tdN || 1); if (n) { Audio.play('levelup'); this.feed?.(`${SPECIES[this.tdUpId].name} towers Lv ${tdUpLevel(this.tdUpId)}`, '#ffe07a'); } break; }
      case 'td-start': {
        if (team.length !== 5) return true;
        Meta.data.tdPicks = [...team];
        const sv0 = Meta.data.tdSave, L = this.tdLv || 1;
        const cont = sv0 && (sv0.level || 1) === L && sv0.picks.every((id) => team.includes(id));
        if (!cont && sv0) {
          // (1.48) the saved game ends as if you left it: paid for its waves
          delete Meta.data.tdSave;
          const got = this.tdRewards({ cleared: sv0.wave || 0, level: sv0.level || 1, won: false, waves: sv0.waves || TD_WAVES, lives: sv0.lives || 0, picks: sv0.picks, merged: sv0.merged || [], map: sv0.map });
          const c = got.find((x) => /coins/.test(x.text));
          this.feed?.(`Saved game ended: wave ${sv0.wave || 0}${c ? `, +${c.text}` : ''}`, '#ffe07a');
        }
        Meta.save();
        this.tdPop = null;
        if (this.g.touchMode) this.enterFullscreen();
        this.g.startTD(cont ? sv0.picks : [...team], L, cont ? sv0 : null);
        return true;
      }
      case 'td-continue': { const sv0 = Meta.data.tdSave; if (!sv0) return true; if (this.g.touchMode) this.enterFullscreen(); this.g.startTD(sv0.picks, sv0.level || 1, sv0); return true; }
      case 'td-again': case 'td-next': {
        const S = this.g.td, L = act === 'td-next' ? S.level + 1 : S.level;
        this.closeModal(); this.g.modal = null; this.tdLv = L; this.g.startTD(S.picks, L);
        return true;
      }
      case 'td-town': {
        const g = this.g;
        this.closeModal(); g.modal = null; g.td = null; g.toTown();
        // back out of the Watchtower's door
        const d = g.town?.doors.find((x) => x.id === 'watchtower'), P = g.player;
        if (d && P) { P.x = d.x; P.y = d.y + 14; P.pets.forEach((p, i) => { p.x = P.x + (i % 2 ? -1 : 1) * 16; p.y = P.y + 6; }); g.snapCamera?.(); }
        return true;
      }
      case 'td-resume': this.closeTDPause(); return true;
      case 'td-leave': this.closeTDPause(); this.g.tdLeave(); return true;
      default: return false;
    }
    this.showWatchtower();
    return true;
  },

  // ------------------------------------------------------------ the run's screen
  showTD() {
    this.hideScreens();
    this.screen = 'td';
    const S = this.g.td;
    this.el.hud.innerHTML = `
      <div class="td-strip">
        <span class="td-lives"><b>♥</b> <span class="v">20</span></span>
        <span class="td-berries"><img class="px" src="${icon('berry')}" alt="Berries"> <span class="v">0</span></span>
        <span class="td-lvn">Level ${S.level} · ${esc(levelName(S.level))}</span>
        <span class="td-wave">Wave <span class="v">0</span> / ${S.waves}</span>
        <button class="td-pause" aria-label="Pause">${sv('pause', 'currentColor', 13)}</button>
      </div>
      <div class="td-next hidden"></div>
      <div class="feed td-feed"></div>
      <div class="td-bar">
        ${S.line ? `<div class="td-slots td-line" role="list" aria-label="The next mons"></div>` : ''}<div class="td-slots ${S.line ? 'hidden' : ''}">${S.picks.map((id) => `<div class="td-slot" data-id="${id}"><img class="px" src="${artURL('creature', id)}" alt="${esc(SPECIES[id].name)}" draggable="false"><span class="td-pr"><img class="px" src="${icon('berry')}" alt=""><b>20</b></span></div>`).join('')}</div>
        <div class="td-btns"><span class="td-speed" role="group" aria-label="Game speed">${[1, 2, 3].map((k) => `<button data-s="${k}" aria-pressed="false">${k}x</button>`).join('')}</span><button class="td-go btn">Go</button></div>
      </div>
      <div class="td-info hidden"></div>
      <div class="td-merge hidden"></div>`;
    this.el.hud.classList.remove('hidden');
    const q = (s) => this.el.hud.querySelector(s);
    this.tdH = {
      lives: q('.td-lives .v'), berries: q('.td-berries .v'), wave: q('.td-wave .v'), prices: [...this.el.hud.querySelectorAll('.td-pr b')], next: q('.td-next'),
      slots: [...this.el.hud.querySelectorAll('.td-slot')], go: q('.td-go'), speed: [...this.el.hud.querySelectorAll('.td-speed button')], info: q('.td-info'), merge: q('.td-merge'),
      strip: q('.td-strip'), bar: q('.td-bar'), slotsBox: q('.td-slots'), btnsBox: q('.td-btns'),
    };
    this.h = { feed: q('.td-feed'), paused: { classList: { add() {}, remove() {} } } };
    q('.td-pause').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.openTDPause(); });
    this.tdH.go.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); Audio.unlock(); this.g.tdGo(); });
    for (const b of this.tdH.speed) b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.g.td.speed = +b.dataset.s; Meta.data.tdSpeed = this.g.td.speed; this.tdRefresh(); });
    if (Meta.data.tdSpeed) S.speed = Meta.data.tdSpeed; // the speed you played at last
    for (const el of this.tdH.slots) el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); Audio.unlock(); this.tdDragStart({ species: el.dataset.id }, e); });
    if (S.line) { this.tdH.line = this.tdH.slotsBox = q('.td-line'); this.tdH.lineN = null; this.tdDrawLine(); }
    this.tdBindBoard();
    this.tdMeasure();
    this.tdRefresh();
  },
  tdRefresh() {
    const S = this.g.td, H = this.tdH;
    if (!S || !H || this.screen !== 'td') return;
    const price = this.g.tdPrice(), can = S.berries >= price;
    H.lives.textContent = S.lives; H.berries.textContent = Math.floor(S.berries); H.wave.textContent = S.wave;
    for (const b of H.prices) b.textContent = price;
    if (S.line) { this.tdDrawLine(); H.line.classList.toggle('off', !can); H.linePr.textContent = price; }
    for (const el of H.slots) el.classList.toggle('off', !can);
    for (const b of H.speed) { const on = +b.dataset.s === S.speed; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    const go = S.state === 'ready' || S.state === 'break';
    H.go.disabled = !go;
    H.go.textContent = S.state === 'ready' ? 'Go' : S.state === 'break' ? `Go +${EARLY_BONUS}` : `Wave ${S.wave}`;
    // between waves: the next wave's creatures (each kind once)
    const nx = go && S.wave < S.waves ? S.wave + 1 : 0;
    if (nx !== H.nextN) {
      H.nextN = nx;
      if (nx) {
        const kinds = [...new Set(tdWave(nx, S.map, S.waves).map(([t]) => t))].slice(0, 5);
        H.next.innerHTML = `<b>Next</b>${kinds.map((t) => `<img class="px" src="${artURL('enemy', t)}" alt="">`).join('')}`;
      }
      H.next.classList.toggle('hidden', !nx);
    }
  },
  // (Dec 19) the line: the mon you can use now at the end (big, with the price), the next ones moving up behind it
  tdDrawLine() {
    const S = this.g.td, H = this.tdH, n = S.lineN || 0;
    if (H.lineN === n) return;
    const step = H.lineN != null && n === H.lineN + 1;
    H.lineN = n;
    H.line.innerHTML = S.line.map((id, i) => `<div class="td-slot ${i ? 'wait' : 'front'} ${SPECIES[id].legend ? 'leg' : ''} ${step ? (i === S.line.length - 1 ? 'in' : 'up') : ''}" role="listitem" data-i="${i}"><img class="px" src="${artURL('creature', id)}" alt="${esc(SPECIES[id].name)}${i ? '' : ', ready'}" draggable="false">${i ? '' : `<span class="td-pr"><img class="px" src="${icon('berry')}" alt=""><b>${this.g.tdPrice()}</b></span>`}</div>`).reverse().join('');
    H.linePr = H.line.querySelector('.td-pr b');
    H.line.querySelector('.front').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); Audio.unlock(); this.tdDragStart({ species: S.line[0] }, e); });
  },
  tdFlashBerries() { const el = this.tdH?.berries?.parentElement; if (!el) return; el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); },

  // ------------------------------------------------------------ dragging
  // pointer → board tile; a tower on the board can be picked up, a quick tap shows its skill.
  // (1.63) Two fingers zoom in and move the board; one finger on the ground moves it when zoomed in;
  // a double tap on the ground zooms in there, or back out to the whole board. The wheel zooms too.
  tdBindBoard() {
    if (this.tdBound) return;
    this.tdBound = true;
    const cv = this.g.canvas, pts = new Map();
    let pinch = null, pan = null, lastTap = null;
    const live = () => { const g = this.g, S = g.td; return g.mode === 'td' && S && S.state !== 'over' && !g.modal && !this.guide ? S : null; };
    const two = () => { const [a, b] = [...pts.values()]; return { a, b, d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; };
    cv.addEventListener('pointerdown', (e) => {
      const g = this.g, S = live();
      if (!S) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size >= 2) {
        // a second finger: zoom (a tap on a tower turns into a zoom; a mon being carried stays carried)
        if (S.drag && !S.drag.tap) return;
        S.drag = null; pan = null; lastTap = null;
        this.tdInfo(null); this.tdMergePreview(null);
        const P = two(), p = g.tdFromScreen(P.mx, P.my);
        pinch = { d0: P.d, z0: g.tdCam.z, bx: p.x, by: p.y };
        return;
      }
      const p = g.tdFromScreen(e.clientX, e.clientY), tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
      const t = g.tdTowerAt(tx, ty) || g.tdTowerAt(tx, Math.floor((p.y + 6) / TILE));
      this.tdInfo(null);
      if (t) { this.tdDragStart({ tower: t, tap: true, sx: e.clientX, sy: e.clientY }, e); return; }
      pan = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY };
    });
    cv.addEventListener('wheel', (e) => {
      const g = this.g;
      if (!live()) return;
      e.preventDefault();
      const p = g.tdFromScreen(e.clientX, e.clientY);
      g.tdZoomAt(g.tdCam.z * Math.exp(-e.deltaY * 0.0015), p.x, p.y, e.clientX, e.clientY);
      this.tdInfo(null);
    }, { passive: false });
    window.addEventListener('pointermove', (e) => {
      const g = this.g;
      if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch) {
        if (pts.size >= 2 && live()) { const P = two(); g.tdZoomAt(pinch.z0 * (P.d / pinch.d0), pinch.bx, pinch.by, P.mx, P.my); }
        return;
      }
      if (pan && e.pointerId === pan.id && live()) { g.tdPanBy(e.clientX - pan.x, e.clientY - pan.y); pan.x = e.clientX; pan.y = e.clientY; }
      const D = g.td?.drag;
      if (!D || (D.pid != null && e.pointerId !== D.pid)) return;
      if (D.tap && Math.hypot(e.clientX - D.sx, e.clientY - D.sy) > 8) D.tap = false;
      const p = g.tdFromScreen(e.clientX, e.clientY);
      D.x = p.x; D.y = p.y;
      // over a tower it can merge with: show what the merge makes (and the game slows to 5%)
      let hover = null;
      if (!D.tap) {
        const on = g.tdTowerAt(Math.floor(p.x / TILE), Math.floor(p.y / TILE));
        if (on && on !== D.tower && mergeResult(D.tower ? D.tower.species : D.species, on.species)) hover = on;
      }
      if (hover !== D.hover) { D.hover = hover; this.tdMergePreview(D); }
    });
    const lift = (e) => {
      pts.delete(e.pointerId);
      if (pinch) { if (pts.size < 2) { pinch = null; pan = null; } return true; }
      if (pan && e.pointerId === pan.id) {
        // a tap on the ground (it didn't move): two quick ones zoom in there, or back out
        const g = this.g, moved = Math.hypot(e.clientX - pan.sx, e.clientY - pan.sy) > 10, now = performance.now();
        pan = null;
        if (!moved && e.type === 'pointerup' && live()) {
          if (lastTap && now - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) {
            const p = g.tdFromScreen(e.clientX, e.clientY);
            if (g.tdCam.z > 1.05) g.tdZoomAt(1, p.x, p.y, e.clientX, e.clientY);
            else g.tdZoomAt(2, p.x, p.y, e.clientX, e.clientY);
            lastTap = null;
          } else lastTap = { t: now, x: e.clientX, y: e.clientY };
        }
        return true;
      }
      return false;
    };
    const end = (e) => {
      const g = this.g, S = g.td, D = S?.drag;
      if (lift(e) && !D) return;
      if (!D || (D.pid != null && e.pointerId !== D.pid)) return;
      S.drag = null;
      this.tdMergePreview(null);
      if (D.tap) { this.tdInfo(D.tower); return; }
      const p = g.tdFromScreen(e.clientX, e.clientY), tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
      const on = g.tdTowerAt(tx, ty);
      if (on && on !== D.tower) { if (!g.tdMerge(D, on)) this.tdNoMerge(D, on); }
      else if (!on && g.tdFree(tx, ty)) { if (D.tower) { if (S.line) this.feed('Towers stay where you put them', '#c8c8c8'); else g.tdMove(D.tower, tx, ty); } else if (!g.tdSummon(D.species, tx, ty)) this.feed('Not enough berries', '#ff9ac0'); }
      this.tdRefresh();
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', (e) => {
      lift(e);
      const D = this.g.td?.drag;
      if (D && (D.pid == null || e.pointerId === D.pid)) this.g.td.drag = null;
      this.tdMergePreview(null);
    });
    window.addEventListener('resize', () => this.tdMeasure());
  },
  tdDragStart(item, e) {
    const g = this.g, S = g.td;
    if (!S || S.state === 'over' || g.modal || this.guide) return;
    if (!item.tower && S.berries < g.tdPrice()) { this.feed('Not enough berries', '#ff9ac0'); return; }
    const p = g.tdFromScreen(e.clientX, e.clientY);
    S.drag = { ...item, pid: e.pointerId, x: item.tap ? null : p.x, y: item.tap ? null : p.y };
    if (item.tap) { S.drag.x = p.x; S.drag.y = p.y; }
  },
  // (1.63) Where the board may sit: the screen minus the HUD. On a wide phone the bar of 5 is split into
  // two side columns (the 5 mons on the left, speed and Go on the right) when that gives a bigger board.
  tdMeasure() {
    const H = this.tdH;
    if (!H || this.screen !== 'td') return;
    const W = window.innerWidth, Ht = window.innerHeight;
    this.g.tdTurn(document.body.classList.contains('upright')); // (1.85)
    const k = this.g.uiK, side = !this.g.td?.board.up && Math.min((W - 150 * k) / 448, (Ht - 30 * k) / 224) > Math.min(W / 448, (Ht - 100 * k) / 224); // (1.67: the HUD is k times bigger on a computer)
    this.el.hud.classList.toggle('td-side', side);
    const st = screenRect(H.strip, k), sl = screenRect(H.slotsBox, k), bt = screenRect(H.btnsBox, k), br = screenRect(H.bar, k);
    this.g.tdBox = side ? { l: sl.right + 6, t: st.bottom + 2, r: bt.left - 6, b: Ht - 6 } : { l: 0, t: st.bottom, r: W, b: br.top };
  },
  tdNoMerge(D, on) {
    const id = D.tower ? D.tower.species : D.species, r = mergeResult(id, on.species);
    if (r && !r.ok) this.feed(needsEvolve(r.id) ? 'Evolve one in the main game first' : 'Breed these two in the Hatchery first', '#c8c8c8');
    else if (!r) {
      const A = SPECIES[id], B = SPECIES[on.species];
      this.feed(A.legend && B.legend && A.solo && B.solo && A.root !== B.root ? 'Two different Legendaries merge in their 2nd forms' : A.legend !== B.legend ? 'A Legendary merges only with a Legendary' : "Those two can't merge", '#c8c8c8');
    }
    else this.feed('Not enough berries', '#ff9ac0');
  },
  // The merge preview at the top of the board while you hold a tower over one it can merge with: what
  // it makes, its skill now and after (one line when it's the same skill, stronger) and its numbers,
  // the ones that change in gold.
  tdMergePreview(D) {
    const el = this.tdH?.merge;
    if (!el) return;
    if (!D || !D.hover) { el.classList.add('hidden'); return; }
    const itemId = D.tower ? D.tower.species : D.species, onId = D.hover.species, r = mergeResult(itemId, onId);
    if (!r) { el.classList.add('hidden'); return; }
    const N = (id) => esc(SPECIES[id].name), L = (id) => kindName(id);
    const line = (id) => esc(TD_TEXT[tdRoot(id)] || '');
    const skill = (id) => `<b>${esc(SPECIES[tdRoot(id)].unique?.name || SPECIES[id].name)}:</b> ${line(id)}`;
    const same = tdRoot(onId) === tdRoot(r.id), hid = !known(r.id);
    let body;
    if (same) body = `<div class="tdm-skill">${skill(r.id)}</div>`;
    else {
      const now = itemId === onId ? skill(onId) : `${skill(onId)}<br>${skill(itemId)}`;
      // (1.49) a breed you've never hatched keeps its skill a secret too
      body = `<div class="tdm-row"><span class="tdm-lab">Now</span><div class="tdm-skill">${now}</div></div>
        <div class="tdm-row"><span class="tdm-lab new">After</span><div class="tdm-skill">${hid ? '<b>???</b> Hatch one to find out.' : skill(r.id)}</div></div>`;
    }
    const a = tdStats(onId), b = tdStats(r.id);
    const rows = a.map(([k, v], i) => `<tr><td>${k}</td><td>${v}</td><td class="arr">→</td><td class="${b[i][1] !== v ? 'up' : ''}">${b[i][1]}</td></tr>`).join('');
    const cost = D.tower ? '' : `<div class="tdm-cost"><img class="px" src="${icon('berry')}" alt=""> ${this.g.tdPrice()}</div>`;
    const lock = r.ok ? '' : `<div class="tdm-lock">🔒 ${needsEvolve(r.id) ? 'Not evolved yet: evolve one in the main game first' : 'Not hatched yet: breed these two in the Hatchery first'}</div>`;
    el.innerHTML = `<div class="tdm-head"><img class="px" src="${artURL('creature', onId)}" alt=""> <span class="arr">→</span> <img class="px" src="${monPic(r.id)}" alt="">
        <div><b>${esc(monName(r.id))}</b><small>${L(r.id)}</small></div>${cost}</div>
      ${lock}${body}<table class="tdm-stats">${rows}</table>`;
    el.classList.toggle('locked', !r.ok);
    // keep it away from your finger: the towers are in the top half, so it sits low, and the other way round
    const lay = this.g.tdLayout(), ty = (lay.oy + D.hover.hy * lay.s) * this.g.view.scale;
    el.classList.toggle('low', ty < window.innerHeight * 0.5);
    el.classList.remove('hidden');
  },
  // a small card beside a tower you tap: what it is and its skill
  tdInfo(t) {
    const el = this.tdH?.info;
    if (!el) return;
    if (!t) { el.classList.add('hidden'); return; }
    const sp = SPECIES[t.species], g = this.g, L = g.tdLayout(), V = g.view;
    el.innerHTML = `<b>${esc(sp.name)}</b> <small>${kindName(t.species)}</small><div><b>${esc(sp.unique?.name || '')}:</b> ${esc(tdSkillLine(t.species))}</div>`;
    const k = g.uiK, x = (L.ox + t.hx * L.s) * V.scale / k, y = (L.oy + (t.hy - 22) * L.s) * V.scale / k;
    const B = g.tdBox ? { l: g.tdBox.l / k, r: g.tdBox.r / k } : { l: 0, r: window.innerWidth / k };
    el.style.left = `${Math.max(B.l + 4, Math.min(B.r - 244, x - 120))}px`;
    el.style.top = `${Math.max(30, y - 70)}px`;
    el.classList.remove('hidden');
    clearTimeout(this.tdInfoT);
    this.tdInfoT = setTimeout(() => el.classList.add('hidden'), 4000);
  },

  // ------------------------------------------------------------ pause
  openTDPause() {
    const g = this.g;
    if (g.modal) return;
    g.modal = 'pause';
    this.openModal(`<div class="modal-box panel td-pause-box">${xBtn('data-mact="td-resume"', { label: 'Resume' })}
      <h2>Paused</h2>
      <p>Level ${g.td.level} · wave ${g.td.wave} of ${g.td.waves} · ${g.td.lives} lives left</p>
      <p class="small">Leaving ends the game. You keep the rewards for the waves you cleared.</p>
      <div class="loot-actions"><button class="btn" data-mact="td-resume">Resume</button><button class="btn secondary" data-mact="td-leave">Leave</button></div>
    </div>`);
    this.modalKind = 'tdpause';
  },
  closeTDPause() { this.closeModal(); this.g.modal = null; },

  // ------------------------------------------------------------ the end
  // (1.48) Pays the game's rewards and says what they were: a win pays about one 8:00 run at your furthest gate (+10%
  // a level above 1), a loss its share of the waves; the first win of a level an egg and Shards; Heirloom Charms.
  tdRewards(S) {
    const n = S.cleared, L = S.level || 1, D = Meta.data, got = [], N = S.waves || levelWaves(L);
    const T = tdLevels(), lv = (T[L] ||= { st: 0, best: 0, wins: 0 }), first = S.won && !lv.wins;
    const p = runPay(tdPay(S.won, first, n, N) * (1 + TD_REWARD.perLevel * (L - 1)));
    D.coins += p.coins; D.spirit = (D.spirit || 0) + p.spirit;
    for (const [k, v] of Object.entries(p.mats)) D.mats[k] = (D.mats[k] || 0) + v;
    const matN = Object.values(p.mats).reduce((a, b) => a + b, 0);
    if (p.coins) got.push({ icon: icon('coin'), text: `${short(p.coins)} coins` });
    if (p.spirit) got.push({ icon: icon('spirit'), text: `${short(p.spirit)} Spirit Drops` });
    if (matN) got.push({ icon: icon('mat_wood'), text: `${short(matN)} materials` });
    const st = starsFor(S.won, S.lives);
    S.stars = st; S.newStars = st > (lv.st || 0); S.first = first;
    lv.best = Math.max(lv.best || 0, n); lv.st = Math.max(lv.st || 0, st);
    if (S.won) {
      lv.wins = (lv.wins || 0) + 1;
      const types = S.picks.map((id) => SPECIES[id].type), stone = STONE_OF[types[Math.floor(Math.random() * types.length)]];
      if (stone && (first || Math.random() < N / TD_WAVES)) { Box.addItem(stone); got.push({ icon: icon(STONES[stone].icon), text: STONES[stone].name }); }
      if (first) {
        const l1 = S.merged.filter((id) => tdLevel(id) === 1 && !SPECIES[id].legend); // (never a Legendary: those are only caught or bred)
        const pool = l1.length ? l1 : Object.values(SPECIES).filter((s) => s.stage === 2 && !s.legend && s.pair?.every((q) => S.picks.includes(q))).map((s) => s.id);
        const sp = pool[Math.floor(Math.random() * pool.length)];
        if (sp) { Box.hatchNow({ species: sp, skills: breedEggSkills(sp, Shrine.odds()) }); got.push({ img: artURL('creature', sp), text: `${SPECIES[sp].name} hatched` }); }
        const sh = TD_REWARD.firstWinShards + L;
        D.shards = (D.shards || 0) + sh; got.push({ icon: icon('shard'), text: `${sh} Skyfall Shards` });
      }
    }
    // Heirloom Charms: a win gives one for its 30 waves (1.87: a short level's first win too); otherwise the waves go toward the next one
    const ch = (D.tdCharms ||= [0, 0, 0, 0]), gave = [];
    S.charmWin = S.won && (first || N >= TD_WAVES);
    if (S.charmWin) { const t = charmTier(L, true); ch[t]++; gave.push(t); }
    else {
      D.tdWaveBank = (D.tdWaveBank || 0) + n;
      while (D.tdWaveBank >= CHARM_WAVES) { D.tdWaveBank -= CHARM_WAVES; const t = charmTier(L, false); ch[t]++; gave.push(t); }
    }
    for (const t of gave) got.push({ icon: charmPic(t), text: `Heirloom Charm ${ROMAN[t]}`, charm: t });
    S.charms = gave;
    D.tdBest = { ...(D.tdBest || {}), [S.map]: Math.max(D.tdBest?.[S.map] || 0, n) };
    D.tdRuns = (D.tdRuns || 0) + 1;
    Meta.save(); Box.save();
    if (gave.length) this.tip('td_charm');
    return got;
  },
  showTDEnd(S, got) {
    const g = this.g, L = S.level || 1, top = tdTopLevel(), bank = Meta.data.tdWaveBank || 0;
    g.modal = 'tdend';
    const title = S.won ? `Level ${L} won!` : S.left ? 'You left the road' : 'The creatures got through...';
    const sub = S.won ? `${esc(levelName(L))} · ${S.lives} lives left${S.stars < 3 ? ` · ${S.stars < 2 ? '10' : '18'} lives left for ${S.stars + 1} stars` : ''}${S.first ? ` · Level ${L + 1} is open` : ''}`
      : `${esc(levelName(L))} · ${S.cleared} of ${S.waves} waves cleared`;
    const chips = (got || []).map((r) => `<span class="${r.charm ? 'ch' : ''}">${img(r.img || r.icon)}${esc(r.text)}</span>`).join('');
    const charm = S.charmWin ? '' : `<div class="tw-cm"><span class="tw-cmi">${img(charmPic(charmTier(L, false)))}</span><span class="tw-cmt"><b>Next Heirloom Charm</b> ${bank} / ${CHARM_WAVES} waves</span><span class="tw-cmb"><i style="width:${(100 * bank) / CHARM_WAVES}%"></i></span><span class="tw-cmh"></span></div>`;
    const next = S.won && L + 1 <= top ? `<button class="btn" data-mact="td-next">Level ${L + 1}</button>` : '';
    this.openModal(`<div class="modal-box panel tw-end">
      <h2 style="color:${S.won ? '#9af08a' : '#ff8a7a'}">${title}</h2>
      ${S.won ? starRow(S.stars, 34) : ''}
      <div class="tw-sub">${sub}</div>
      <div class="tw-rw">${chips}</div>
      ${charm}
      <div class="loot-actions">${next}<button class="btn ${next ? 'secondary' : ''}" data-mact="td-again">Play again</button><button class="btn secondary" data-mact="td-town">Back to town</button></div>
    </div>`);
    this.modalKind = 'tdend';
  },
};

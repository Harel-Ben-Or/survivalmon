// (1.27) The run report: what a run has brought, drawn the same way on the end screen (ui.showEnd) and on the
// pause menu's "This run" tab (ui.openPause). The owner's ask, Dec 9: tidier, smaller pictures, more numbers,
// the gear you got as pictures, and every currency as what you have now with what this run added to it,
// like 1.09M (+1.07M).
import { iconURL } from '../gfx/assets.js';
import { artURL } from '../gfx/art.js';
import { Meta } from '../systems/meta.js';
import { Box, monName } from '../systems/collection.js';
import { MATERIALS } from '../content/buildings.js';
import { SPECIES, STONES, petXpFor, MAX_PET_LEVEL, ATK_TYPES } from '../content/species.js';
import { pieceName, setTier, gearIcon } from '../content/gear.js';
import { TIERS, PASSIVES } from '../content/skills.js';
import { formatTime } from '../core/util.js';
import { MW, mwIconURL } from '../systems/monweapons.js';
import { chestHTML, artHTML } from '../gfx/chestart.js';
import { chestName, landName } from '../systems/chests.js';
import { ART } from '../content/chests.js';
import { TIERS as GEAR_TIERS } from '../content/gear.js';
import { PACKS, packPicHTML } from '../systems/cardpacks.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const icon = (id, s = 2) => iconURL('icon', id, s);
// short numbers: 9,999 · 12.3k · 456k · 1.09M · 12.3M · 1.23B (the full number is in the tooltip)
export const short = (n) => {
  n = Math.floor(n || 0);
  const f = (v, u) => `${+v.toFixed(v >= 100 ? 0 : v >= 10 ? 1 : 2)}${u}`;
  return n >= 1e12 ? f(n / 1e12, 'T') : n >= 1e9 ? f(n / 1e9, 'B') : n >= 1e6 ? f(n / 1e6, 'M') : n >= 1e4 ? f(n / 1e3, 'k') : n.toLocaleString();
};

// A dot per skill in the colour of its grade (its own attack first); the tooltip names them
export function skillDots(mon) {
  const sk = [...(mon?.skills || [])].sort((a, b) => (a.k === 'u' ? 0 : 1) - (b.k === 'u' ? 0 : 1));
  if (!sk.length) return '';
  const name = (k) => (k.k === 'u' ? SPECIES[k.sp]?.unique?.name || 'Attack' : PASSIVES[k.id]?.name || 'Skill');
  return `<span class="end-dots" title="${esc(sk.map((k) => `${name(k)} ${TIERS[k.t] || ''}`).join(' · '))}">${sk.map((k) => `<i class="end-dot t${k.t || 0}"></i>`).join('')}</span>`;
}

// What you have now, and (in green) what this run added. Ended: the run's share is already in the bank.
// Paused: the bank plus what the run holds so far (banked when it ends). Starseeds are banked as they drop.
export function walletHTML(g, ended) {
  const P = g.player, I = g.infini, mats = Meta.data.mats || {};
  const rows = [
    ['coin', 'Coins', Meta.coins, P.coins],
    ['spirit', 'Spirit Drops', Meta.spirit, ended ? g.spiritEarned || 0 : P.spirit],
    ['shard', 'Skyfall Shards', Meta.shards, P.shards || 0],
    ...Object.keys(MATERIALS).map((k) => [MATERIALS[k].icon, MATERIALS[k].name, mats[k] || 0, P.mats?.[k] || 0]),
    ['starseed', 'Starseeds', Meta.starseeds, I?.seeds || 0, true],
  ];
  return `<div class="rr-wallet">${rows.map(([ic, name, bank, got, banked]) => {
    got = Math.floor(got || 0);
    const now = Math.floor(bank) + (ended || banked ? 0 : got);
    if (!now && !got) return '';
    return `<span class="rr-cur" title="${esc(name)}: ${now.toLocaleString()}${got ? ` (+${got.toLocaleString()} this run)` : ''}"><img class="px" src="${icon(ic)}" alt="${esc(name)}"><b>${short(now)}</b>${got ? `<i>(+${short(got)})</i>` : ''}</span>`;
  }).join('')}</div>`;
}

// The run's numbers, two columns of small label: value lines
export function statsHTML(g, { time, level, kills, zone, ended } = {}) {
  const P = g.player, R = g.runStats || {}, I = g.infini, C = R.chars || {};
  const dmg = (R.heroDmg || 0) + (R.monDmg || 0), min = Math.max(1 / 60, (time ?? g.time) / 60);
  const list = [
    ['Survived', formatTime(time ?? g.time)],
    I ? ['Depth', `${I.depth}${I.beaten ? ' won' : ''}`] : null,
    ['Hero level', level ?? P.level],
    ['Defeated', (kills ?? P.kills).toLocaleString()],
    ['Bosses', R.bosses || 0],
    ['Elites', R.elites || 0],
    ['Damage', short(dmg), dmg.toLocaleString()],
    ['Hero took', short(C.hero?.taken || 0)],
    ['Coins a min', short(P.coins / min)],
    ['Chests', (ended ? g.chestsGot || 0 : (g.chests || []).length) || 0], // (1.72) the treasure chests you carry, or brought home
    I ? null : ['Houses', R.houses || 0],
    ['Caught', P.caught.length],
    ['Team ups', P.teamLevel || 0],
    // (1.34) the mon weapons' share, and the Ranger Rank EXP the run gave (Game.endRun: g.rankUp)
    R.mw ? ['Mon weapons', short(Object.values(R.mw).reduce((a, b) => a + b, 0))] : null,
    ended && g.rankUp ? ['Ranger Rank', g.rankUp.gained ? `<span style="color:var(--gold)">${g.rankUp.from} → ${g.rankUp.from + g.rankUp.gained}</span>` : `${g.rankUp.from} <small>+${g.rankUp.got} EXP (${g.rankUp.xp}/${g.rankUp.need})</small>`] : null,
    // (1.56) a style feat's new tier: points for that style's page of the Spirit tree (Game.endRun: g.spiritUp)
    ended && g.spiritUp?.length ? ['Spirit tree', `<span style="color:var(--gold)">+${g.spiritUp.reduce((a, u) => a + (u.to - u.from) * 2, 0)} points</span>`, g.spiritUp.map((u) => `${ATK_TYPES[u.t].name} feat ${u.from} → ${u.to}`).join(', ')] : null,
    zone ? ['Zone', `<span style="color:${zone.color}">${esc(zone.name)}</span>`] : null,
  ].filter(Boolean);
  return `<div class="rr-stats">${list.map(([k, v, full]) => `<span>${k}</span><b${full ? ` title="${full}"` : ''}>${v}</b>`).join('')}</div>`;
}

// Who did what: damage dealt (with its share of the team's), damage taken and healing given. Ended: each
// survivalmon's level and EXP bar start where they were before the team's EXP was shared out (ui.animateTeamExp
// fills them up); the hero's row has no bar.
export function teamHTML(g, { ended, level } = {}) {
  const P = g.player, R = g.runStats || {}, C = R.chars || {};
  const startLv = g.runStart?.petLv || new Map(), before = ended ? g.poolShare?.before : null;
  const rows = [{ key: 'hero', hero: true, img: artURL('hero', P.hero.id) || iconURL('hero', P.hero.id, 5), name: Meta.heroName(P.hero.id), lv: `Lv ${level ?? P.level}` }];
  for (const p of P.pets) {
    const b = before?.get(p.mon.id), lv = b ? b.level : p.mon.level, xp = b ? b.xp : p.mon.xp;
    const pct = lv >= MAX_PET_LEVEL ? 100 : Math.min(100, (100 * xp) / petXpFor(lv));
    const tag = p.fainted ? '<i class="end-tag faint">fainted</i>' : startLv.get(p.mon.id) ? '' : '<i class="end-tag new">new</i>';
    rows.push({ key: `m${p.mon.id}`, mon: p.mon.id, img: artURL('creature', p.species), name: p.name, tag: skillDots(p.mon) + tag, out: p.fainted,
      lv: `<span class="rr-lv">Lv <b>${lv >= MAX_PET_LEVEL ? 'MAX' : lv}</b></span><i class="rr-xp"><i style="width:${pct.toFixed(1)}%"></i></i>` });
  }
  for (const [k, c] of Object.entries(C)) if (!rows.some((r) => r.key === k)) rows.push({ key: k, img: artURL('creature', c.species), name: c.name || '?', lv: '<span class="rr-gone">left the team</span>' });
  const total = rows.reduce((s, r) => s + (C[r.key]?.dealt || 0), 0);
  const num = (n, k) => { n = Math.round(n || 0); return `<b class="rr-n ${k}${n ? '' : ' none'}" title="${n.toLocaleString()}">${n ? short(n) : '–'}</b>`; };
  return `<div class="rr-team"><div class="rr-row rr-heads"><span></span><span></span><span class="dealt">Damage</span><span class="taken">Taken</span><span class="healed">Healed</span></div>${
    rows.map((r) => {
      const c = C[r.key] || {}, pct = total ? (100 * (c.dealt || 0)) / total : 0;
      return `<div class="rr-row${r.hero ? ' hero' : ''}"${r.mon != null ? ` data-mon="${r.mon}"` : ''}>
        <span class="end-pic${r.out ? ' out' : ''}"><img class="px" src="${r.img}" alt="">${r.tag || ''}</span>
        <div class="rr-who"><b title="${esc(r.name)}">${esc(r.name)}</b><span class="rr-prog">${r.lv}</span></div>
        <div class="rr-dmg">${num(c.dealt, 'dealt')}<i class="rr-share" title="${Math.round(pct)}% of the damage"><i style="width:${pct.toFixed(1)}%"></i></i><small>${Math.round(pct)}%</small></div>
        ${num(c.taken, 'taken')}${num(c.healed, 'healed')}
      </div>`;
    }).join('')}${P.pets.length ? '' : '<em class="rr-none">No survivalmons came along</em>'}</div>`;
}

// (Dec 12, the owner's ask) the mon weapons, laid out like the team: what each one dealt (its share of your hero's
// damage, which counts it too), the damage its blocks kept off you, and the HP it healed (you and the team)
export function mwHTML(g) {
  const R = g.runStats || {}, D = R.mw || {}, X = R.mwx || {}, own = g.mw?.owned || [];
  const ids = [...new Set([...own.map((o) => o.id), ...Object.keys(D), ...Object.keys(X)])].filter((id) => MW[id]);
  if (!ids.length) return '';
  const heroDealt = R.chars?.hero?.dealt || 0;
  const num = (n, k) => { n = Math.round(n || 0); return `<b class="rr-n ${k}${n ? '' : ' none'}" title="${n.toLocaleString()}">${n ? short(n) : '–'}</b>`; };
  ids.sort((a, b) => (D[b] || 0) - (D[a] || 0));
  return `<div class="rr-sec"><div class="rr-team rr-mw"><div class="rr-row rr-heads"><span></span><span class="rr-label">Mon weapons</span><span class="dealt">Damage</span><span class="blocked">Blocked</span><span class="healed">Healed</span></div>${
    ids.map((id) => {
      const W = MW[id], o = own.find((x) => x.id === id), d = D[id] || 0, pct = heroDealt ? Math.min(100, (100 * d) / heroDealt) : 0;
      return `<div class="rr-row" style="--c:${W.c}">
        <span class="end-pic" title="${esc(SPECIES[id]?.name || '')}'s weapon"><img class="px" src="${mwIconURL(id)}" alt=""></span>
        <div class="rr-who"><b title="${esc(W.n)}">${esc(W.n)}</b><span class="rr-prog"><span class="rr-mwlv">${o ? (o.lv >= 10 ? 'Max' : `Lv ${o.lv}`) : ''}</span><span class="rr-kind">${esc(W.kind)}</span></span></div>
        <div class="rr-dmg">${num(d, 'dealt')}<i class="rr-share" title="${Math.round(pct)}% of your hero's damage"><i style="width:${pct.toFixed(1)}%"></i></i><small>${Math.round(pct)}%</small></div>
        ${num(X[id]?.blocked, 'blocked')}${num(X[id]?.healed, 'healed')}
      </div>`;
    }).join('')}</div></div>`;
}

// What the run found: gear (with what became of each piece), stones, eggs and the survivalmons caught
export function lootHTML(g, { ended } = {}) {
  const P = g.player, L = g.runStats?.loot || { gear: [], stones: [], eggs: [] };
  const badge = { new: ['New', 'new'], bp: ['BP', 'bp'], star: ['★', 'star'], mats: ['mats', 'mats'] };
  const gear = L.gear.map((x) => {
    const T = setTier(x.set), [b, cls] = badge[x.res] || badge.new;
    const what = x.res === 'new' ? 'new piece' : x.res === 'star' ? `now ${x.stars} star${x.stars > 1 ? 's' : ''}` : x.res === 'bp' ? `blueprint ${x.bp}/${x.need}` : 'had 5 stars: turned into materials';
    return `<span class="rr-gear" style="--tc:${T.color}" title="${esc(`${T.name}: ${Meta.heroName(x.hero)}'s ${pieceName(x.hero, x.set, x.slot)} (${what})`)}"><img class="px" src="${icon(gearIcon(x.set, x.slot), 2)}" alt=""><i class="rr-badge ${cls}">${x.res === 'star' ? `★${x.stars}` : b}</i></span>`;
  }).join('');
  const count = (ids) => ids.reduce((m, id) => m.set(id, (m.get(id) || 0) + 1), new Map());
  const stones = [...count(L.stones)].map(([id, n]) => `<span class="rr-item" title="${esc(STONES[id]?.name || 'Stone')}"><img class="px" src="${icon(STONES[id]?.icon || 'stone_fire')}" alt="">${n > 1 ? `<b>×${n}</b>` : ''}</span>`).join('');
  // (1.31) eggs hatch at once: the survivalmons that came out of them
  const eggs = L.eggs.map((sp) => `<span class="end-pic rr-mon" title="${esc(SPECIES[sp]?.name || 'A survivalmon')} hatched from an egg"><img class="px" src="${artURL('creature', sp)}" alt=""></span>`).join('');
  const caughtMons = (P.caughtMons || []).map((id) => Box.get(id)).filter(Boolean);
  const caught = caughtMons.length
    ? caughtMons.map((m) => `<span class="end-pic rr-mon" title="${esc(monName(m))}"><img class="px" src="${artURL('creature', m.species)}" alt="">${skillDots(m)}</span>`).join('')
    : P.caught.map((id) => `<span class="end-pic rr-mon" title="${esc(SPECIES[id].name)}"><img class="px" src="${artURL('creature', id)}" alt=""></span>`).join('');
  // (1.72) treasure chests: on the pause menu the ones you carry; at the end what was in the ones you opened
  const mine = ended ? [] : [...(g.chests || [])].sort((a, b) => b.t - a.t);
  const chests = mine.map((c) => `<span class="rr-item" title="${chestName(c)}${c.land ? ` from the ${landName(c)}` : ''}">${chestHTML(c, 26)}</span>`).join('');
  const arts = (L.arts || []).map((a) => `<span class="rr-gear" style="--tc:${GEAR_TIERS[ART[a.id].t].color}" title="${esc(ART[a.id].name)} Lv ${a.lv}">${artHTML(a.id, 28)}<i class="rr-badge ${a.res === 'new' ? 'new' : 'star'}">${a.res === 'new' ? 'New' : a.res === 'level' ? `Lv ${a.lv}` : 'shards'}</i></span>`).join('');
  const packs = (L.packs || []).map((id) => `<span class="rr-item" title="${esc(PACKS[id]?.name || 'Card pack')}">${packPicHTML(id, 'rr-pk')}</span>`).join('');
  const lines = [
    chests && ['Chests', mine.length, chests],
    arts && ['Artifacts', L.arts.length, arts],
    gear && ['Gear', L.gear.length, gear],
    stones && ['Found', L.stones.length, stones],
    packs && ['Card packs', L.packs.length, packs],
    eggs && ['Hatched', L.eggs.length, eggs],
    caught && ['Caught', P.caught.length, caught], // (they're at your Ranch: the tooltip on each says who)
  ].filter(Boolean);
  if (!lines.length) return `<div class="rr-loot"><em class="rr-none">${ended ? 'No gear, stones, eggs or catches' : 'No chests, stones, eggs or catches'} ${ended ? 'this run' : 'yet'}</em></div>`;
  return `<div class="rr-loot">${lines.map(([k, n, html]) => `<div class="rr-lrow"><span class="rr-label">${k} <b>${n}</b></span><div class="rr-pics">${html}</div></div>`).join('')}</div>`;
}

// The whole report body: the numbers down the left; on the right what you found (short, so it's seen
// without scrolling), then the team
export function reportBody(g, o = {}) {
  return `<div class="rr-body">${statsHTML(g, o)}<div class="rr-main">
    <div class="rr-sec">${lootHTML(g, o)}</div>
    <div class="rr-sec"><div class="rr-label rr-pool">Your team${o.ended && g.poolShare ? ` · +${g.poolShare.share.toLocaleString()} EXP each` : ''}</div>${teamHTML(g, o)}</div>${mwHTML(g)}</div></div>`;
}

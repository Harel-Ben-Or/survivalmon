// (1.72, the owner, Dec 21) Treasure chests and artifacts on the screen, mixed into UI:
//   in a run: the chest counter in the top strip (chestBump), and after a boss the three cards (showBossPick, bossResult)
//   after it: the chest room (chestRoom), where each chest opens with one of two shows (ui/chest_open.js), before the run report
//   in town: the slots next to Go (artSlots, artPicker) and the Treasure Vault (showVault): every artifact, and chests left for later
// The logic is in systems/chests.js and systems/artifacts.js, every number in content/chests.js. Taps: data-cha="..." (chestAct).
import { iconURL } from '../gfx/assets.js';
import { eggURL } from '../gfx/eggs.js';
import { artCanvas, artHTML, chestHTML, loadRoom } from '../gfx/chestart.js';
import { OPENER } from './chest_open.js';
import { Chests, chestName, landName } from '../systems/chests.js';
import { Artifacts } from '../systems/artifacts.js';
import { CHESTS, STAR, ARTS, ART, ART_MAX, ART_SLOTS, UP_FAIL, LANDS, artText, artPart, artGrows } from '../content/chests.js';
import { TIERS, pieceName, gearIcon } from '../content/gear.js';
import { MATERIALS } from '../content/buildings.js';
import { PASSIVES } from '../content/skills.js';
import { SPECIES, STONES } from '../content/species.js';
import { PACKS, PACK_SHEET, packPicHTML } from '../systems/cardpacks.js';
import { Meta } from '../systems/meta.js';
import { Audio } from '../core/audio.js';
import { xBtn } from './xbtn.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const icon = (id, s = 2) => iconURL('icon', id, s);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const LOCK = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="2" y="5.2" width="8" height="5.6" rx="1.2" fill="currentColor"/><path d="M3.8 5V3.6a2.2 2.2 0 0 1 4.4 0V5"/></svg>';
const round = (p) => (p > 0 && p < 1 ? '<1' : String(Math.round(p)));
const PLAIN = '#c9d6ea';

// ------------------------------------------------------------ a prize as a picture and words
const pics = new Map();
const imgOf = (url) => { let im = pics.get(url); if (!im) { im = new Image(); im.src = url; pics.set(url, im); } return im; };
let packSheet = null;
const packPic = (id) => { // (a pack is taller than wide: the show wants a square)
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  packSheet ||= Object.assign(new Image(), { src: PACK_SHEET });
  const cut = () => { const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(packSheet, (PACKS[id]?.sheet || 0) * 80, 0, 80, 128, 24, 0, 80, 128); };
  if (packSheet.complete && packSheet.naturalWidth) cut(); else packSheet.addEventListener('load', cut, { once: true });
  return cv;
};
const count = (n, one, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
export function dressPrize(p, c = {}) {
  const from = (url, o) => ({ im: imgOf(url), html: `<img class="px" src="${url}" alt="">`, c: PLAIN, s: '', g: null, ...o });
  if (p.k === 'gear') {
    const T = TIERS[p.t], other = p.hero !== c.h ? `, for ${Meta.heroName(p.hero)}` : '';
    const note = p.res === 'star' ? `Now ${count(p.stars, 'star')}` : p.res === 'bp' ? `Blueprint ${p.bp}/${p.need}` : p.res === 'mats' ? 'Turned into materials' : '';
    return from(icon(gearIcon(p.set, p.slot), 4), { c: T.color, g: p.t, n: pieceName(p.hero, p.set, p.slot), s: `${T.name}${other}`, note, isNew: p.res === 'new' });
  }
  if (p.k === 'coins') return from(icon('coin', 4), { n: count(p.n, 'coin'), coins: true });
  if (p.k === 'mats') return from(icon(MATERIALS[p.mat].icon, 4), { n: `${p.n.toLocaleString()} ${MATERIALS[p.mat].name.toLowerCase()}` });
  if (p.k === 'shard') return from(icon('shard', 4), { n: count(p.n, 'Skyfall Shard') });
  if (p.k === 'stone') return from(icon(STONES[p.id]?.icon || 'stone_fire', 4), { n: STONES[p.id]?.name || 'Stone', s: 'Evolution stone' });
  if (p.k === 'egg') return from(eggURL(p.sp, 3), { n: `${SPECIES[p.sp].name} egg`, s: 'It hatched! See it at the Ranch', note: 'Hatched', isNew: p.fresh });
  if (p.k === 'pack') return { im: packPic(p.id), html: packPicHTML(p.id), c: PLAIN, g: null, n: PACKS[p.id]?.name || 'Card pack', s: 'Open it in your Bag', note: 'In your Bag' };
  // an artifact: new, a level, or (already at its last level) Skyfall Shards
  const A = ART[p.id], T = TIERS[A.t], where = A.land && c.land === A.land ? ` from the ${LANDS[A.land].name}` : '';
  const fx = p.res === 'shards' ? `You already have it at Lv ${ART_MAX}, so it turned into ${p.n} Skyfall Shards.` : p.res === 'level' ? `Your ${esc(A.name)} is Lv ${p.lv} now. ${artText(p.id, p.lv)}` : artText(p.id, 1);
  return { im: artCanvas(p.id), html: artHTML(p.id), c: T.color, g: A.t, art: p.id, n: A.name, s: `${T.name} artifact${where}`, note: p.res === 'level' ? `Lv ${p.lv - 1} → ${p.lv}` : p.res === 'shards' ? `${p.n} shards` : `${T.name} artifact`, fx, isNew: p.res === 'new' };
}
// What whirls around a chest in the show: things this very chest could hold (the same rolls, given to nobody)
function decoys(c) {
  const L = [];
  for (let i = 0; i < 8 && L.length < 13; i++) for (const p of Chests.roll2(c)) if (L.length < 13) L.push(dressPrize(p.k === 'art' ? { ...p, res: 'new' } : p, c));
  if (CHESTS[c.t].art && !L.some((d) => d.art)) L[7] = dressPrize({ k: 'art', id: c.land ? LANDS[c.land].art : ARTS[1 + ((Math.random() * 6) | 0)].id, res: 'new' }, c);
  return L.sort(() => Math.random() - 0.5);
}

export const ChestUI = {
  // ------------------------------------------------------------ in a run: the counter
  // the best chest's picture and how many you have; nothing on the story road or in Tower Defense
  updateChestChip() {
    const el = this.h?.chest, L = this.g.chests || [];
    if (!el) return;
    const best = L.reduce((a, c) => (!a || c.t > a.t ? c : a), null), key = best ? `${L.length}|${best.t}|${best.land}` : '';
    if (this.last.chest === key) return;
    this.last.chest = key;
    el.classList.toggle('hidden', !best);
    if (best) el.innerHTML = `${chestHTML(best, 18)}<b>${L.length}</b>`;
  },
  chestBump() {
    this.updateChestChip();
    const el = this.h?.chest;
    if (!el) return;
    el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
  },

  // ------------------------------------------------------------ after a boss: one of three cards
  showBossPick() {
    const g = this.g, B = g.bossPick, tg = Chests.targets(g), used = (k) => B.used.includes(k);
    const card = (k, n, { rc, band, title, art, body, off = '' }) => `<div class="card up-card k-${k === 'skill' ? 'team' : 'wpn'} ch-card ${off ? 'off' : 'clickable'}" ${off ? 'aria-disabled="true"' : `data-cha="pick" data-k="${k}" role="button" tabindex="0"`} style="--rc:${rc};--glow:${rc}66">
      <div class="xc-pat"></div><div class="xc-band" style="background:${rc}">${band}</div><div class="title">${title}</div>${artHTML(art, 64, 'xc-ic')}${off ? `<div class="xc-txt ch-off">${off}</div>` : body}<span class="key kb">${n}</span></div>`;
    const O = Chests.rollOdds(B.i);
    const roll = `<div class="ch-od">${O.map((p, t) => `<span>${chestHTML({ t }, 32)}${CHESTS[t].name}<b>${p}%</b></span>`).join('')}</div>`;
    let up = '', upT = 'Your chest';
    if (tg.length) {
      const c = tg[0], X = Chests.upChances(g, c), row = (a, p, cls = '') => `<span class="${cls}">${a} <b>${round(p)}%</b></span>`;
      upT = `Your ${CHESTS[c.t].name} chest`;
      up = `<div class="ch-up">${X.to.map((o) => row(`To ${CHESTS[o.t].name}`, o.p)).join('')}${X.same > 0 ? row(`Stays ${CHESTS[c.t].name}`, X.same, 'f') : ''}${X.down > 0 ? row(`Drops to ${CHESTS[c.t - 1].name}`, X.down, 'f') : ''}${
        tg[1] ? `<em>Then your ${CHESTS[tg[1].t].name} chest too</em>` : g.upBonus ? `<em>+${g.upBonus}% from failed upgrades</em>` : ''}</div>`;
    }
    const n = B.left + B.used.length, more = B.used.length ? `Pick ${B.left === 1 ? 'one more' : `${B.left} more`}` : n === 1 ? 'Pick one' : `Pick ${n === 3 ? 'all three' : 'two'}`;
    this.openModal(`<div class="modal-box panel lvl-skill ch-pick">
      <h2 class="lvl-head">Boss defeated! <small>${more}</small></h2>
      <div class="lvl-sub">Chests are opened after the run. You keep them however it ends.</div>
      <div class="cards">${card('roll', 1, { rc: '#f0b030', band: 'Roll', title: 'A new chest', art: 'q', body: roll, off: used('roll') ? 'Taken' : '' })}
      ${card('up', 2, { rc: '#4fa3e0', band: 'Upgrade', title: upT, art: 'up', body: up, off: used('up') ? 'Taken' : tg.length ? '' : g.chests.length ? 'All your chests are at the top already' : 'You have no chest to upgrade' })}
      ${card('skill', 3, { rc: '#4fd0c4', band: 'Skill up', title: 'One skill, one grade', art: 'skill', body: `<div class="xc-txt ch-sk">${g.skillLeft() ? 'Pick a skill. It goes up a grade for the rest of this run' : 'Every skill is at its best. Pick a bonus card for this run'}</div>`, off: used('skill') ? 'Taken' : '' })}</div>
      ${this.chestRow(tg)}</div>`);
    this.modalKind = 'bosspick';
  },
  // "Your chests": all of this run's, the ones an upgrade works on lit up
  chestRow(hot = []) {
    const L = [...(this.g.chests || [])].sort((a, b) => b.t - a.t);
    return L.length ? `<div class="ch-mine"><span>Your chests</span>${L.slice(0, 12).map((c) => chestHTML(c, 28, { cls: hot.includes(c) ? 'hot' : '' })).join('')}${L.length > 12 ? `<b>+${L.length - 12}</b>` : ''}</div>` : '';
  },
  // What came of a Roll or an Upgrade: a moment of suspense, then the chest
  bossResult(res) {
    this.modalKind = 'bossres';
    const U = res.up, c = U ? { t: U[0].was, land: U[0].c.land } : res.roll, box = (h, s, inner, btn = '') => this.openModal(`<div class="modal-box panel ch-resbox"><h2 class="lvl-head">${h}</h2><div class="lvl-sub">${s}</div><div class="ch-res">${inner}</div><div class="ch-resb">${btn}</div></div>`);
    const show = () => {
      if (this.modalKind !== 'bossres') return;
      this.bossResShow = null;
      clearInterval(this.bossT);
      const btn = `<button class="btn" data-cha="next">${this.g.bossPick ? 'Next card' : 'Back to the run'} <span class="key">Enter</span></button>`;
      if (res.roll) {
        const T = CHESTS[res.roll.t];
        box(`You got a ${T.name} chest!`, "It's yours when the run is over", chestHTML(res.roll, 128, { cls: 'big' }), btn);
        Audio.play(res.roll.t >= STAR ? 'victory' : 'chest');
      } else {
        const ok = U.some((x) => x.now > x.was), down = U.some((x) => x.now < x.was), say = (x) => (x.now > x.was ? `${CHESTS[x.was].name} went up to ${CHESTS[x.now].name}${x.retry ? ' on the second try' : ''}` : x.now < x.was ? `${CHESTS[x.was].name} dropped to ${CHESTS[x.now].name}` : `The ${CHESTS[x.was].name} chest stays ${CHESTS[x.was].name}`);
        const sub = `${U.map(say).join('. ')}.${ok ? '' : ` Your next upgrade is ${UP_FAIL}% more likely to work.`}`;
        box(ok ? 'It worked!' : down ? 'The coin landed badly' : 'Not this time', sub, U.map((x) => `<div class="ch-ru">${x.now !== x.was ? `${chestHTML({ t: x.was, land: x.c.land }, 72, { cls: 'was' })}<i>➜</i>` : ''}<span class="ch-g" style="--c:${CHESTS[x.now].c}">${chestHTML(x.c, U.length > 1 ? 96 : 128, { cls: x.now > x.was ? 'big' : '' })}</span></div>`).join(''), btn);
        Audio.play(ok ? 'levelup' : 'impact');
      }
      this.updateChestChip();
    };
    if (calm()) { show(); return; }
    // rolling: the four chests flash by, slower and slower. upgrading: your chest shakes harder and harder
    this.bossResShow = show; // (a tap shows it at once)
    if (res.roll) {
      box('Rolling…', '&nbsp;', '<span class="ch-spin"></span>');
      const el = this.el.modal.querySelector('.ch-spin');
      let i = 0, wait = 0, n = 0;
      clearInterval(this.bossT);
      this.bossT = setInterval(() => {
        if (this.modalKind !== 'bossres' || !el.isConnected) { clearInterval(this.bossT); return; }
        if (--wait > 0) return;
        el.innerHTML = chestHTML({ t: i++ % (STAR + 1) }, 128); Audio.play('click');
        wait = Math.floor(++n / 5);
        if (n >= 15) show();
      }, 55);
    } else {
      box('Upgrading…', '&nbsp;', `<span class="ch-shake">${chestHTML(c, 128)}</span>`);
      Audio.play('starfall');
      setTimeout(() => { if (this.bossResShow === show) show(); }, 950);
    }
  },
  // The Skill up card was used. The Dog-Eared Book may have raised a second one: say which
  bossSkillDone(card, book) {
    if (!book) { this.g.bossPickNext(); return; }
    this.g.modal = 'bosspick';
    this.modalKind = 'bossres'; this.bossResShow = null;
    const s = book.skill, name = s.k === 'u' ? SPECIES[s.sp].unique.name : PASSIVES[s.id].name;
    this.openModal(`<div class="modal-box panel ch-resbox"><h2 class="lvl-head">Two skills at once!</h2><div class="lvl-sub">The Dog-Eared Book raised ${esc(book.pet.name)}'s ${esc(name)} a grade too.</div><div class="ch-res">${artHTML('book', 128, 'big')}</div><div class="ch-resb"><button class="btn" data-cha="next">${this.g.bossPick ? 'Next card' : 'Back to the run'} <span class="key">Enter</span></button></div></div>`);
    this.modalKind = 'bossres';
    Audio.play('levelup');
  },

  // ------------------------------------------------------------ the chest room
  // last: the chests of the run that just ended (the plainest first, the best one last); shop: the ones bought at the Merchant; from: the ones that came that way ('cards': a land page of the binder, 'present': the Christmas presents);
  // otherwise every chest waiting in the Vault
  chestRoom({ last = false, shop = false, from = null, done }) {
    loadRoom();
    this.chr = { last, shop, from, done, list: () => (last ? Chests.lastRun() : shop ? Chests.bought() : from ? Chests.list.filter((c) => c.from === from) : [...Chests.list].sort((a, b) => a.t - b.t)) };
    this.renderChestRoom();
    this.tip('chestroom');
  },
  get chestHost() { return document.getElementById('ui'); },
  roomEl(cls = '') {
    this.chestHost.querySelector('.ch-room')?.remove();
    const el = document.createElement('div');
    el.className = `ch-room ${cls}`;
    this.chestHost.append(el);
    this.modalKind = 'chestroom';
    return el;
  },
  renderChestRoom() {
    const R = this.chr, L = R.list();
    if (!L.length) { this.closeChestRoom(); return; }
    const c = L[0], el = this.roomEl(), mt = R.last ? Chests.meltTier() : -1, groups = new Map();
    for (const x of L) { const k = `${x.t}|${x.land}`; if (!groups.has(k)) groups.set(k, { c: x, n: 0 }); groups.get(k).n++; }
    const Q = [...groups.values()], land = landName(c);
    el.innerHTML = `<div class="ch-rh">${count(L.length, 'chest')}${R.last ? ' from this run' : R.shop ? ' from the Merchant' : R.from === 'cards' ? ' from your binder' : R.from === 'present' ? ' from under the tree' : ' to open'}<small>${chestName(c)}${land ? ` from the ${land}` : ''}</small></div>
      ${L.length > 1 ? `<div class="ch-q">${Q.slice(0, 10).map((q, i) => `<span class="${i ? '' : 'on'}">${chestHTML(q.c, 36)}${q.n > 1 ? `<b>×${q.n}</b>` : ''}</span>`).join('')}${Q.length > 10 ? `<span><b>+${Q.length - 10}</b></span>` : ''}</div>` : ''}
      <button class="ch-hero" data-cha="open" aria-label="Open the ${chestName(c)}" style="--c:${CHESTS[c.t].c}">${chestHTML(c, 192)}</button>
      <div class="ch-rb">${mt >= 0 ? `<button class="btn secondary ch-melt" data-cha="melt">${artHTML('hammer', 26)}Melt 2 ${CHESTS[mt].name} into 1 ${CHESTS[mt + 1].name}</button>` : ''}<button class="btn" data-cha="open">Open <span class="key">Enter</span></button>${L.length > 1 ? '<button class="btn secondary" data-cha="all">Open all</button>' : ''}<button class="btn secondary" data-cha="later">Later</button></div>`;
  },
  closeChestRoom() {
    const R = this.chr;
    this.chestHost.querySelector('.ch-room')?.remove();
    if (this.modalKind === 'chestroom') this.modalKind = null;
    this.chr = null;
    R?.done?.();
    // the first gear, the first blueprint and the first Mythic piece are explained once (a new player's way has its own order)
    if (!Meta.flowOn) for (const t of ['mythic', 'gear', 'blueprint']) if (R?.tips?.has(t)) this.tip(t);
  },
  // What was found goes into the run report too (it opens after this)
  noteChest(out, c) {
    const g = this.g, P = g.player;
    for (const p of out) if (p.k === 'gear' && this.chr) (this.chr.tips ||= new Set()).add(p.res === 'new' ? (p.t === 'm' ? 'mythic' : 'gear') : p.res === 'mats' ? '' : 'blueprint');
    if (!this.chr?.last || !g.runStats?.loot || !P) return;
    const L = g.runStats.loot;
    for (const p of out) {
      if (p.k === 'gear') g.noteGear({ hero: p.hero, slot: p.slot }, p.set, p.res, p);
      else if (p.k === 'coins') P.coins += p.n;
      else if (p.k === 'mats') P.mats[p.mat] = (P.mats[p.mat] || 0) + p.n;
      else if (p.k === 'shard') P.shards = (P.shards || 0) + p.n;
      else if (p.k === 'stone') L.stones.push(p.id);
      else if (p.k === 'egg') L.eggs.push(p.sp);
      else if (p.k === 'art') { (L.arts ||= []).push({ id: p.id, res: p.res, lv: p.lv }); if (p.res === 'shards') P.shards = (P.shards || 0) + p.n; }
      else if (p.k === 'pack') (L.packs ||= []).push(p.id);
      if (p.mats) for (const [k, n] of Object.entries(p.mats)) P.mats[k] = (P.mats[k] || 0) + n;
    }
  },
  async openChest() {
    const R = this.chr, c = R?.list()[0];
    if (!c || this.chestBusy) return;
    this.chestBusy = true;
    let pick = 0;
    try {
      const out = Chests.open(c), P = out.map((p) => dressPrize(p, c)), D = decoys(c), land = landName(c), left = R.list().length;
      this.noteChest(out, c);
      await Promise.all([...P, ...D].map((d) => d.im?.decode?.().catch(() => {})));
      const a = out.at(-1).k === 'art' ? out.at(-1) : null, free = a?.res === 'new' && Artifacts.freeSlot() >= 0;
      this.chestHost.querySelector('.ch-room')?.classList.add('busy');
      pick = await OPENER.play({
        host: this.chestHost, tier: c.t, land: c.land, prizes: P, decoys: D, title: `${chestName(c)}${land ? `<br>${land}` : ''}`,
        buttons: left ? ['Next chest', 'Open the rest'] : ['Done'],
        art: a ? { buttons: free ? ['Equip', 'Keep in the Vault'] : ['Keep in the Vault'], pick: (i) => { if (free && i === 0) Artifacts.equip(a.id); } } : null,
      });
    } catch (err) { console.error('chest show', err); this.chestHost.querySelector('.op')?.remove(); } // what was inside is in the save already
    this.chestBusy = false;
    if (this.chr !== R) return;
    if (!R.list().length) this.closeChestRoom(); else if (pick) this.openAllChests(); else this.openChest();
  },
  // The rest at once: everything on one screen, artifacts first
  openAllChests() {
    const R = this.chr, all = [], sum = {}, add = (k, p) => { const s = (sum[k] ||= { ...p, n: 0 }); s.n += p.n || 1; };
    if (!R || this.chestBusy) return;
    const L = R.list();
    for (const c of L) { const out = Chests.open(c); this.noteChest(out, c); for (const p of out) all.push([p, c]); }
    const arts = all.filter(([p]) => p.k === 'art'), gear = all.filter(([p]) => p.k === 'gear').sort((a, b) => b[0].v - a[0].v || (a[0].res === 'new' ? 0 : 1) - (b[0].res === 'new' ? 0 : 1));
    for (const [p] of all) if (p.k === 'coins' || p.k === 'shard') add(p.k, p); else if (p.k === 'mats') add(`m${p.mat}`, p); else if (p.k === 'stone' || p.k === 'pack') add(p.k + p.id, { ...p, n: 1 }); else if (p.k === 'egg') add(`e${p.sp}`, { ...p, n: 1 });
    const cell = (d, x = '') => `<div style="--c:${d.c}"><span class="op-c">${d.isNew ? '<em>New</em>' : ''}${d.html}</span><b>${d.n}${x}</b><small>${d.note || d.s || ''}</small></div>`;
    const rest = Object.values(sum).map((p) => cell(dressPrize(p), !['coins', 'shard', 'mats'].includes(p.k) && p.n > 1 ? ` ×${p.n}` : ''));
    const el = this.roomEl('sum');
    el.innerHTML = `<div class="ch-rh">${count(L.length, 'chest')} opened<small>Everything is already yours</small></div>
      <div class="ch-sum">${arts.length ? `<div class="ch-arts">${arts.map(([p, c]) => { const d = dressPrize(p, c); return `<div class="ch-art1" style="--c:${d.c}">${artHTML(p.id, 72)}<div><small>${d.s}</small><b>${d.n}</b><p>${d.fx}</p></div>${p.res === 'new' && Artifacts.slotOf(p.id) < 0 && Artifacts.freeSlot() >= 0 ? `<button class="btn small" data-cha="sum-equip" data-id="${p.id}">Equip</button>` : ''}</div>`; }).join('')}</div>` : ''}
      <div class="op-g">${gear.map(([p, c]) => cell(dressPrize(p, c))).join('')}${rest.join('')}</div></div>
      <div class="ch-rb"><button class="btn" data-cha="close">Done <span class="key">Enter</span></button></div>`;
    Audio.play(arts.length || gear.some(([p]) => 'lm'.includes(p.t)) ? 'victory' : 'chest');
  },

  // ------------------------------------------------------------ the slots next to Go (nothing until the first artifact)
  artSlot(i, act = 'slot') {
    if (!Artifacts.slotOpen(i)) return `<button class="ch-s lock" data-cha="${act}" data-i="${i}" aria-label="Artifact slot ${i + 1}: ${Artifacts.slotNeeds(i)}">${LOCK}</button>`;
    const id = Artifacts.at(i);
    return id ? `<button class="ch-s" data-cha="${act}" data-i="${i}" style="--c:${TIERS[ART[id].t].color}" aria-label="Artifact slot ${i + 1}: ${esc(ART[id].name)} Lv ${Artifacts.lv(id)}">${artHTML(id, 30)}<b>${Artifacts.lv(id)}</b></button>`
      : `<button class="ch-s none" data-cha="${act}" data-i="${i}" aria-label="Artifact slot ${i + 1}: empty">${artHTML('socket', 26)}</button>`;
  },
  artSlots(act) { return Artifacts.any ? Array.from({ length: ART_SLOTS }, (_, i) => this.artSlot(i, act)).join('') : ''; },
  // tapping a slot: your artifacts, best first, one tap to equip
  artPicker(i) {
    const own = ARTS.filter((a) => Artifacts.lv(a.id)).reverse(), cur = Artifacts.at(i);
    this.artPick = i;
    this.openModal(`<div class="modal-box panel ch-pk">${xBtn('data-cha="pk-close"')}<h2>Artifact slot ${i + 1}</h2>
      <div class="ch-pkl">${own.map((a) => { const at = Artifacts.slotOf(a.id), here = a.id === cur; return `<div class="ch-pr ${here ? 'on' : ''}" style="--c:${TIERS[a.t].color}">${artHTML(a.id, 44)}<div><b>${esc(a.name)} <i>Lv ${Artifacts.lv(a.id)}</i></b><p>${artText(a.id, Artifacts.lv(a.id))}</p></div>${here ? '<button class="btn small secondary" data-cha="pk-off">Take off</button>' : `<button class="btn small" data-cha="pk-on" data-id="${a.id}">${at >= 0 ? `Move here` : 'Equip'}</button>`}</div>`; }).join('')}</div></div>`);
    this.modalKind = 'artpick';
  },
  closeArtPicker() {
    this.closeModal();
    if (this.screen === 'team') this.renderWild5(); else if (this.screen === 'vault') this.showVault();
  },

  // ------------------------------------------------------------ the Treasure Vault
  showVault(tab) {
    const st = (this.vt ||= { tab: 'arts', pick: null });
    if (tab) st.tab = tab;
    const own = Artifacts.count, n = Chests.waiting;
    if (!this.screenIs('vault') && !tab) st.tab = !own && n ? 'chests' : 'arts';
    const tabs = `<div class="ch-tabs" role="tablist"><button role="tab" aria-selected="${st.tab === 'arts'}" class="${st.tab === 'arts' ? 'on' : ''}" data-cha="vtab" data-t="arts">Artifacts ${own} of ${ARTS.length}</button><button role="tab" aria-selected="${st.tab === 'chests'}" class="${st.tab === 'chests' ? 'on' : ''}" data-cha="vtab" data-t="chests">Chests ${n}</button></div>`;
    let grid, panel;
    if (st.tab === 'chests') {
      const L = [...Chests.list].sort((a, b) => b.t - a.t);
      grid = L.length ? `<div class="u5-g ch-wg">${L.map((c) => `<div class="ch-wt" style="--c:${CHESTS[c.t].c}">${chestHTML(c, 56)}<b>${CHESTS[c.t].name}</b><small>${landName(c) || 'Plain'}</small></div>`).join('')}</div>` : '<p class="u5-none">No chests are waiting. Bring some home from a run!</p>';
      panel = `<div class="ch-dt"><h4>${n ? `${count(n, 'chest')} to open` : 'Nothing to open'}</h4><p>Chests you left for later wait here. They keep what they were worth in the run you found them in.</p><span class="u5-sp"></span><button class="u5-b y ch-bb" data-cha="vopen" ${n ? '' : 'disabled'}>Open them</button></div>`;
    } else {
      if (!st.pick || !ART[st.pick]) st.pick = Artifacts.equipped[0] || ARTS.find((a) => Artifacts.lv(a.id))?.id || ARTS[0].id;
      const it = (a) => { const lv = Artifacts.lv(a.id), at = Artifacts.slotOf(a.id); return `<button class="ch-it ${lv ? '' : 'no'} ${a.id === st.pick ? 'sel' : ''}" style="--c:${TIERS[a.t].color}" data-cha="vpick" data-id="${a.id}" aria-label="${lv ? `${esc(a.name)}, Lv ${lv}${at >= 0 ? `, in slot ${at + 1}` : ''}` : 'Not found yet'}">${artHTML(a.id, 44)}${lv ? `<i>Lv ${lv}</i>` : ''}${at >= 0 ? `<em>${at + 1}</em>` : Artifacts.data.isNew?.[a.id] ? '<em class="nw">!</em>' : ''}</button>`; };
      grid = `<div class="ch-sh">${[0, 9, 18].map((i) => `<div class="ch-row">${ARTS.slice(i, i + 9).map(it).join('')}</div>`).join('')}</div>`;
      panel = this.vaultPanel(st.pick);
    }
    this.page5('vault', { title: 'Treasure Vault', mid: tabs, grid, panel });
    if (st.tab === 'arts') Artifacts.seen(st.pick);
  },
  screenIs(s) { return this.screen === s && !this.el.select.classList.contains('hidden'); },
  vaultPanel(id) {
    const a = ART[id], T = TIERS[a.t], lv = Artifacts.lv(id), where = a.gift ? 'A gift for coming back on your second day' : a.land ? `Only in chests from the ${LANDS[a.land].name}` : `From any chest that is Silver or better`;
    const slots = `<div class="ch-eq"><div class="u5-l">Equipped <b>${Artifacts.equipped.length} of ${Artifacts.slots}</b></div><div class="ch-go">${this.artSlots('vslot')}</div></div>`;
    if (!lv) return `<div class="ch-dt" style="--c:${T.color}"><div class="h">${artHTML(id, 72, 'no')}<div><h4>Not found yet</h4><div class="t">${T.name}</div></div></div><p>${where}.</p><span class="u5-sp"></span>${Artifacts.any ? slots : '<div class="mu">Your first artifact opens a slot next to Go. An equipped artifact works in every run.</div>'}</div>`;
    const at = Artifacts.slotOf(id), full = Artifacts.freeSlot() < 0;
    return `<div class="ch-dt" style="--c:${T.color}"><div class="h">${artHTML(id, 72)}<div><h4>${esc(a.name)}</h4><div class="t">${T.name}${a.land ? `, from the ${LANDS[a.land].name}` : ''}</div></div></div>
      <p>${artText(id, lv)}${id === 'candle' ? ' It does nothing in Infiniwild, where it is always night.' : ''}</p><div class="ch-pips">Lv ${lv} ${Array.from({ length: ART_MAX }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div>
      ${lv < ART_MAX ? `<div class="mu">${artGrows(id) ? `At Lv ${ART_MAX}: ${artPart(id, ART_MAX)}. ` : ''}Find another one to raise its level.</div>` : `<div class="mu">At its highest level. Another one turns into Skyfall Shards.</div>`}
      <span class="u5-sp"></span>${slots}<div class="ch-b2">
<button class="u5-b ${at >= 0 ? '' : 'y '}ch-bb" data-cha="${at >= 0 ? 'voff' : 'von'}">${at >= 0 ? 'Take off' : full ? 'Equip in slot 1' : 'Equip'}</button></div></div>`;
  },

  // ------------------------------------------------------------ taps and keys
  chestAct(a, t) {
    const g = this.g, d = t.dataset;
    if (a === 'pick') { Audio.play('click'); g.bossCard(d.k); return; }
    if (a === 'next') { Audio.play('click'); g.bossPickNext(); return; }
    Audio.play('click');
    if (a === 'open') this.openChest();
    else if (a === 'all') this.openAllChests();
    else if (a === 'later' || a === 'close') { if (!this.chestBusy) { if (a === 'later') Meta.unlock('vault'); this.closeChestRoom(); } }
    else if (a === 'melt') { const c = Chests.melt(); if (c) { Audio.play('explode'); this.renderChestRoom(); this.chestHost.querySelector('.ch-room')?.classList.add('melted'); } }
    else if (a === 'sum-equip') { if (Artifacts.equip(d.id)) { t.replaceWith(Object.assign(document.createElement('b'), { className: 'ch-ok', textContent: 'Equipped' })); if (Artifacts.freeSlot() < 0) for (const b of this.chestHost.querySelectorAll('[data-cha="sum-equip"]')) b.remove(); } }
    else if (a === 'slot') { const i = +d.i; if (Artifacts.slotOpen(i)) this.artPicker(i); else this.toast(Artifacts.slotNeeds(i)); }
    else if (a === 'pk-close') this.closeArtPicker();
    else if (a === 'pk-on') { Artifacts.equip(d.id, this.artPick); Audio.play('chest'); this.closeArtPicker(); }
    else if (a === 'pk-off') { Artifacts.takeOff(this.artPick); this.closeArtPicker(); }
    else if (a === 'vtab') this.showVault(d.t);
    else if (a === 'vpick') { this.vt.pick = d.id; this.showVault('arts'); }
    else if (a === 'vopen') this.chestRoom({ done: () => this.showVault('chests') });
    else if (a === 'von') { const i = Artifacts.freeSlot(); if (Artifacts.equip(this.vt.pick, i < 0 ? 0 : i)) Audio.play('chest'); this.showVault('arts'); }
    else if (a === 'voff') { Artifacts.takeOff(Artifacts.slotOf(this.vt.pick)); this.showVault('arts'); }
    else if (a === 'vslot') { // a slot in the Vault: shows what's in it, or takes the artifact you're looking at
      const i = +d.i, id = Artifacts.at(i);
      if (!Artifacts.slotOpen(i)) this.toast(Artifacts.slotNeeds(i));
      else if (id && id !== this.vt.pick) { this.vt.pick = id; this.showVault('arts'); }
      else if (!id && Artifacts.lv(this.vt.pick)) { Artifacts.equip(this.vt.pick, i); Audio.play('chest'); this.showVault('arts'); }
    }
  },
  // true: the key was for one of these
  chestKey(e) {
    const k = e.code, ok = k === 'Enter' || k === 'NumpadEnter' || k === 'Space' || k === 'KeyE';
    if (OPENER.open) { e.preventDefault(); if (ok) OPENER.key('tap'); else if (k === 'Escape') OPENER.key('skip'); return true; }
    if (this.modalKind === 'bosspick') { const id = { Digit1: 'roll', Digit2: 'up', Digit3: 'skill' }[k]; if (id) this.g.bossCard(id); return true; }
    if (this.modalKind === 'bossres') { if (ok) { e.preventDefault(); if (this.bossResShow) this.bossResShow(); else this.g.bossPickNext(); } return true; }
    if (this.modalKind === 'chestroom') { e.preventDefault(); if (ok) this.chestHost.querySelector('.ch-rb .btn:not(.secondary)')?.click(); else if (k === 'Escape') this.chestHost.querySelector('.ch-rb [data-cha="later"], .ch-rb [data-cha="close"]')?.click(); return true; }
    if (this.modalKind === 'artpick') { if (k === 'Escape') this.closeArtPicker(); return true; }
    return false;
  },
};

// Shop-like screens, mixed into UI: the Workshop (hero gear sets, piece levels and gathering tools; 1.52 in the new look), buying eggs and
// gear at the Merchant's Skyfall counter, the "upgrade this building" panel shown in every building (upgrades take time;
// shards finish them at once), and (1.42, MerchantUI at the end) the Merchant's page and the Bag in the new look.
import { buildWindow, bldLine, upArrow } from './build_ui.js';
import { iconURL } from '../gfx/assets.js';
import { artURL } from '../gfx/art.js';
import { eggURL } from '../gfx/eggs.js';
import { HEROES } from '../content/heroes.js';
import { SPECIES, BASE_IDS, ATK_TYPES } from '../content/species.js';
import { BUILDINGS, buildMins, fmtMins, MATERIALS } from '../content/buildings.js';
import { SLOTS, SLOT_NAME, SLOT_STAT, MILESTONES, HERO_BOOST, HERO_SETS, GEAR_SETS, SET_PIECES, STARS, pieceName, pieceStat, setTier, gearIcon, TOOLS } from '../content/gear.js';
import { ITEMS, GRADES, SHOP_CAP, STACK_MAX, itemPrice, itemName, itemText, itemKey, EXCHANGE, swapCost, EGG_OFFERS, eggOfferSpecies, dayKey, BREED_IDS, GEAR_OFFERS, gearOfferSlot, SET_OFFERS } from '../content/shop.js';
import { Meta, MAT_KEYS } from '../systems/meta.js';
import { costume } from '../content/costumes.js';
import { Box, rollSkills, breedEggSkills } from '../systems/collection.js';
import { Shrine } from '../systems/shrine.js';
import { PACKS, PACK_KINDS, FREE_KINDS, SERIES, TIERS, TIER_IDS, freePackReady, anyFreePack, packOpen, packOwnedCount, packsHeld, packsHeldTotal, buyPacks, takeFreePack, packPicHTML, shownSeries } from '../systems/cardpacks.js';
import { coinURL } from '../systems/monweapons.js';
import { Chests } from '../systems/chests.js';
import { CHESTS, LANDS, SHOP_CHESTS, shopLand } from '../content/chests.js';
import { chestHTML } from '../gfx/chestart.js';
import { Audio } from '../core/audio.js';
import { xBtn } from './xbtn.js';
import { plan, affordCost, BUY_NS } from './bulk.js';
import { gearDiffHTML } from './stats_ui.js';
import { evalTown, powers } from '../systems/stats.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const icon = (id, s = 2) => iconURL('icon', id, s);
const shardIc = (s = 2) => `<img class="px inline-ic" src="${icon('shard', s)}" alt="Skyfall Shards">`;
// "1:05:12" / "4:30" (the page's ticker keeps counting it down: see UI.tick)
// "120 coins, 4 wood…" as small icon chips; red where you're short
// (1.25) 12,345,678 as 12.3M and 118,267,834,412 as 118B, so a cost chip stays short; smaller numbers in full
export const bigNum = (n) => (n >= 1e12 ? `${+(n / 1e12).toFixed(n >= 1e13 ? 0 : 1)}T` : n >= 1e9 ? `${+(n / 1e9).toFixed(n >= 1e10 ? 0 : 1)}B` : n >= 1e7 ? `${+(n / 1e6).toFixed(n >= 1e8 ? 0 : 1)}M` : n.toLocaleString());
export const costChips = (c, num = bigNum) => { // (num: how a number is written; the pack buttons say 20K)
  if (!c) return '';
  const have = { coins: Meta.coins, shards: Meta.shards, ...Meta.data.mats };
  return ['coins', 'shards', ...MAT_KEYS].filter((k) => c[k]).map((k) =>
    `<span class="cost ${have[k] < c[k] ? 'short' : ''}" title="${c[k].toLocaleString()}"><img class="px" src="${icon(k === 'coins' ? 'coin' : k === 'shards' ? 'shard' : MATERIALS[k].icon)}" alt="">${num(c[k])}</span>`).join('');
};
// screen -> the building it belongs to, and how to redraw it
const PAGE_BUILDING = { ranch: 'ranch', hatchery: 'hatchery', clinic: 'clinic', shrine: 'shrine', workshop: 'workshop', merchant: 'merchant', team: 'gate' };
// A piece's stars as a small badge on its picture (nothing at 0 stars)
const REDRAW = { ranch: 'showRanch', hatchery: 'showHatchery', clinic: 'showClinic', shrine: 'showShrine', survilection: 'showSurvilection', workshop: 'showWorkshop', merchant: 'showMerchant', team: 'renderTeam' };
// (1.52) the Workshop: an arrow for "upgrade the building", and "+42.5% → +44.4% Max HP" (the number anywhere in the text)
const STEP_NUM = /[+−-]?\d[\d,.]*%?/;
function stepText(a, b) { const mb = b.match(STEP_NUM); if (!mb) return `${esc(a)} → <b>${esc(b)}</b>`; const ma = a && a.match(STEP_NUM); return `${ma ? esc(ma[0]) : '0'} → <b>${esc(mb[0])}</b> ${esc(b.slice(mb.index + mb[0].length).trim())}`; }
// the Workshop's slots in the doll's order: three on the hero's left, three on the right (a set's pieces go in this order too)
const DOLL_ORDER = ['helmet', 'armor', 'gloves', 'main', 'off', 'boots'];

export const ShopUI = {
  // ------------------------------------------------------------ building levels
  // The building's level and what it does; then the next level (what it adds, its cost and how long it
  // takes to build), or the build going on (time left, and "Finish now" for Skyfall Shards).
  buildingPanel(id) { return buildWindow(id, { chips: costChips, shard: shardIc(), hammer: icon('hammer') }); },
  pageBuilding(screen) { const id = PAGE_BUILDING[screen]; return id ? this.buildingPanel(id) : ''; },
  rerender() {
    if (this.screen === 'training') { this.renderTraining(); return; }
    const f = REDRAW[this.screen];
    if (f) this[f]();
  },

  // ------------------------------------------------------------ Workshop
  // (1.52, the owner's pick: option A) the Workshop in the new look (page5). The rail holds every hero, then Tools.
  // A hero's page: the hero with the six slots stays at the left of the grid, and every set of theirs is a row beside
  // them (Equip set puts on every piece of it you have). A tap on a piece or a set only marks it and shows it in the
  // panel (Equip, a price button that levels it up, its stars, its set's effects); with nothing tapped the panel shows
  // the Active bonuses. A piece dragged onto the hero is equipped too. Tools: rows with a one-tap price, like the
  // Training Hall. A level belongs to the piece, so it keeps it when another piece takes its slot.
  showWorkshop(hero, tab) {
    const open = this.screen === 'workshop' && !this.el.select.classList.contains('hidden'), knew = Meta.tipSeen('b_workshop'); // (this.screen stays set after a page closes)
    if (!open) { this.wsHero = Meta.hero; this.wsTab = 'gear'; this.wsPick = null; } // from Tamsin: the hero you play, nothing marked
    if (hero && hero !== this.wsHero) { this.wsHero = hero; this.wsPick = null; }
    if (tab) this.wsTab = tab;
    this.renderWorkshop();
    if (!open && this.g.mode === 'town' && Meta.guideOn) { if (knew) this.tip('work152'); else if (!Meta.tipSeen('work152')) Meta.markTip('work152'); } // the new look, for players who knew the old Workshop
  },
  renderWorkshop() {
    const hero = this.wsHero || Meta.hero, tools = this.wsTab === 'tools', N = this.buyN || 1, lv = Meta.buildingLevel('workshop');
    // the panel keeps its scroll while it shows the same thing (a level bought, a piece equipped)
    const key = `${hero}|${this.wsTab}|${this.wsPick ? `${this.wsPick.slot || ''}:${this.wsPick.set}` : ''}`;
    const keep = this.screen === 'workshop' && this.wsKey === key ? this.el.select.querySelector('.u5-pn')?.scrollTop || 0 : 0;
    this.wsKey = key;
    const qty = `<span class="qty-bar th5-qty" role="group" aria-label="How many to buy at once">${BUY_NS.map((k) => `<button class="u5-b gh sm${k === N ? ' on' : ''}" data-mact="buy-n" data-n="${k}" aria-pressed="${k === N}">×${k}</button>`).join('')}</span>`;
    if (tools) {
      this.page5('workshop', { title: 'Tools', mid: '<span class="u5-mu">for every hero</span>', tools: qty, rail: this.wsRail(), grid: `<div class="u5-g th5-rows ws5-rows">${this.wsToolRows()}</div>`, panel: this.wsToolPanel() });
    } else {
      const name = hero === 'rowan' ? 'Your gear' : `${esc(Meta.heroName(hero))}'s gear`;
      const sets = HERO_SETS[hero].map((id) => this.wsSetRow(hero, id)).join('');
      this.page5('workshop', { title: name, mid: `<span class="u5-mu">${Meta.piecesOwned(hero)}/${SLOTS.length * HERO_SETS[hero].length} found</span>`, tools: qty, rail: this.wsRail(),
        grid: `<div class="u5-g ws5-a">${this.wsDoll(hero)}<div class="ws5-sets">${sets}</div></div>`, panel: this.wsPanel(hero) });
    }
    const pn = this.el.select.querySelector('.pg-workshop .u5-pn'); // (its width comes from .pg-workshop, so the grid never reflows after drawing)
    if (pn) { pn.classList.add('ws5-pn'); pn.scrollTop = keep; }
    this.wsFlash = null;
    if (!tools) this.bindGearDrag();
  },
  // the rail: every hero you have (their gear), then Tools at the foot
  wsRail() {
    const cur = this.wsTab === 'tools' ? 'tools' : this.wsHero;
    const heroes = HEROES.filter((h) => h.id === 'rowan' || Meta.isHeroUnlocked(h.id) || Meta.piecesOwned(h.id));
    return `<nav class="u5-rail th5-rail ws5-rail" aria-label="Heroes and tools">${heroes.map((h) => `<button class="${h.id === cur ? 'on' : ''}" data-mact="ws-hero" data-h="${h.id}" aria-label="${esc(Meta.heroName(h.id))}'s gear"><img class="px hp" src="${artURL('hero', h.id) || iconURL('hero', h.id, 2)}" alt=""><span>${esc(Meta.heroName(h.id))}</span></button>`).join('')}
      <span class="ws5-rl"></span><button class="${cur === 'tools' ? 'on' : ''}" data-mact="ws-tab" data-t="tools" aria-label="Tools"><img class="px" src="${icon('tool_pick', 3)}" alt=""><span>Tools</span></button></nav>`;
  },
  // A piece's picture: a found one is a button (its level at the corner, its stars at the top, a gold dot when it's on), the rest are shadows
  wsPiece(hero, set, s, doll = false) {
    const T = setTier(set), p = this.wsPick, pick = p && p.slot === s && p.set === set;
    if (!Meta.ownsPiece(hero, s, set)) return `<span class="ws5-p none" style="--tc:${T.color}" title="${SLOT_NAME[s]}: not found yet"><img class="px" src="${icon(gearIcon(set, s), 3)}" alt="" draggable="false"></span>`;
    const on = Meta.worn(hero, s) === set, L = Meta.pieceLevel(hero, s, set), st = Meta.pieceStars(hero, s, set);
    return `<button class="ws5-p${on && !doll ? ' on' : ''}${pick ? ' pick' : ''}${doll ? ' ds' : ''}${doll && this.wsFlash?.has(s) ? ' flash' : ''}" style="--tc:${T.color}" data-mact="ws-piece" data-s="${s}" data-set="${set}" aria-label="${esc(pieceName(hero, set, s))}, Lv ${L}${on ? ', equipped' : ''}">
      <img class="px" src="${icon(gearIcon(set, s), 3)}" alt="" draggable="false">${st ? `<em class="ws5-st">${st}★</em>` : ''}<i>${L}</i></button>`;
  },
  // the hero with the six slots (three on each side); under them, what they have on
  wsDoll(hero) {
    const full = Meta.fullSet(hero), worn = HERO_SETS[hero].map((id) => [id, Meta.setWorn(hero, id)]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
    const slot = (s) => { const on = Meta.worn(hero, s); return on ? this.wsPiece(hero, on, s, true) : `<span class="ws5-p empty ds" data-s="${s}"><small>${SLOT_NAME[s]}</small></span>`; };
    const what = full ? `<i style="color:${setTier(full).color}">${esc(GEAR_SETS[full].name)}</i>` : worn.length ? worn.map(([id, n]) => `<i style="color:${setTier(id).color}">${n} ${esc(GEAR_SETS[id].name.replace(/ set$/i, ''))}</i>`).join(' + ') : 'No gear yet';
    const over = costume(Meta.costumeOn(hero)); // (1.75) a costume hides the set's look: say so
    return `<div class="ws5-doll"><div class="ws5-dc">${DOLL_ORDER.slice(0, 3).map(slot).join('')}</div>
      <div class="ws5-dm"><img class="px ws5-hero" src="${artURL('hero', hero) || iconURL('hero', hero, 4)}" alt="" draggable="false"><b>${esc(Meta.heroName(hero))}</b></div>
      <div class="ws5-dc">${DOLL_ORDER.slice(3).map(slot).join('')}</div><div class="ws5-pr">${this.wsPlay(hero)}</div><div class="ws5-dw u5-mu">${what}${over ? ` <span>under the ${esc(over.name)} costume</span>` : ''}</div></div>`; // (the line under them keeps its height, so the slots never move)
  },
  // (1.89, players asked how to play a friend they found) under the hero: the one you play, or a button to play this one
  wsPlay(hero) {
    if (!Meta.isHeroUnlocked(hero) && hero !== 'rowan') return '<small class="ws5-pl">not found yet</small>';
    if (Meta.hero === hero) return '<small class="ws5-pl on">✓ Your hero</small>';
    return this.g.mode === 'town' ? `<button class="u5-b y sm ws5-pl" data-mact="ws-play" data-h="${hero}">Play this hero</button>` : '<small class="ws5-pl"></small>';
  },
  // a set as a row: its name (tap for its effects), how many found, Equip set, and its six pieces in the doll's order
  wsSetRow(hero, id) {
    const T = setTier(id), S = GEAR_SETS[id], f = DOLL_ORDER.filter((s) => Meta.ownsPiece(hero, s, id)).length, n = Meta.setWorn(hero, id), p = this.wsPick;
    const btn = !f ? `<button class="u5-b gh sm ws5-esb" data-mact="ws-set" data-set="${id}" aria-label="Where to find the ${esc(S.name)}">Where to find</button>` : n === f ? '<span class="ws5-ok" title="Equipped">✓</span>'
      : `<button class="u5-b y sm ws5-esb" data-mact="wear-set" data-set="${id}" aria-label="Equip every ${esc(S.name)} piece you have">Equip set</button>`;
    return `<div class="ws5-sr${p && !p.slot && p.set === id ? ' on' : ''}" style="--tc:${T.color}"><div class="ws5-sh"><button class="ws5-sn" data-mact="ws-set" data-set="${id}" aria-label="${esc(S.name)}: its effects"><b>${esc(S.name.replace(/ set$/i, ''))}</b><i><span class="ws5-tn">${T.name} · </span>${f}/6</i></button><span class="u5-sp"></span>${btn}</div>
      <div class="ws5-sp">${DOLL_ORDER.map((s) => this.wsPiece(hero, id, s)).join('')}</div></div>`;
  },
  // the gold price button: the coins big, the materials small under them (red where you're short); k = how many it buys (0: you can't pay)
  wsPrice(c, k, attrs, label) {
    const have = { coins: Meta.coins, ...Meta.data.mats };
    const mats = MAT_KEYS.filter((m) => c[m]).map((m) => `<i class="${have[m] < c[m] ? 'sh' : ''}"><img class="px" src="${icon(MATERIALS[m].icon)}" alt="${MATERIALS[m].name}">${bigNum(c[m])}</i>`).join('');
    const said = ['coins', ...MAT_KEYS].filter((m) => c[m]).map((m) => `${c[m].toLocaleString()} ${m === 'coins' ? 'coins' : MATERIALS[m].name.toLowerCase()}`).join(', ');
    return `<button class="u5-b y ws5-buy${k ? '' : ' no'}" ${attrs} ${k ? '' : 'aria-disabled="true"'} aria-label="${esc(label || 'Upgrade')}: ${said}">${label ? `<em>${esc(label)}</em>` : ''}<span class="ws5-co${have.coins < (c.coins || 0) ? ' sh' : ''}"><img class="px" src="${icon('coin')}" alt="">${bigNum(c.coins || 0)}</span>${mats ? `<span class="ws5-ms">${mats}</span>` : ''}</button>`;
  },
  // the panel: a marked piece, a marked set, or (nothing marked) the Active bonuses
  wsPanel(hero) {
    const p = this.wsPick;
    if (p?.slot && Meta.ownsPiece(hero, p.slot, p.set)) return this.wsPiecePanel(hero, p.slot, p.set);
    if (p?.set && !p.slot && HERO_SETS[hero].includes(p.set)) return this.wsSetPanel(hero, p.set);
    return `<p class="ws5-hint">Tap a piece to equip it or level it up, or a set's name for its effects.</p><div class="ws5-bon">${this.activeHTML(hero)}</div>`;
  },
  wsBack(T) { return `<div class="ws5-pt"><button class="u5-b gh sm" data-mact="ws-back">‹ Bonuses</button><span class="u5-sp"></span><span class="ws5-tier" style="--tc:${T.color}">${T.name}</span></div>`; },
  // a set's effects at 2, 4 and 6 pieces (gold when on), and its look at 6
  wsEffects(hero, set, can = 0) {
    const S = GEAR_SETS[set], n = Meta.setWorn(hero, set), full = Meta.fullSet(hero) === set;
    return S.bonus.map((x, i) => `<div class="ws5-fx${n >= SET_PIECES[i] ? ' on' : can >= SET_PIECES[i] ? ' can' : ''}"><i>${SET_PIECES[i]}</i><span>${esc(x.text)}</span></div>`).join('')
      + (set === HERO_SETS[hero][0] ? '' : `<div class="ws5-fx${full ? ' on' : ''}"><i>6</i><span>${esc(Meta.heroName(hero))} takes the set's look</span></div>`);
  },
  wsPiecePanel(hero, s, set) {
    const T = setTier(set), L = Meta.pieceLevel(hero, s, set), st = Meta.pieceStars(hero, s, set), bp = Meta.pieceBlueprints(hero, s, set), need = STARS.need[st];
    const worn = Meta.worn(hero, s), on = worn === set, N = this.buyN || 1;
    const p = plan(N, L, (l) => Meta.pieceUpCost(hero, s, set, l), affordCost), up = Math.max(1, p.k);
    const price = p.top ? `<span class="ws5-mx">${Meta.buildingLevel('workshop') >= 5 ? 'Top level' : `Workshop Lv ${Meta.buildingLevel('workshop') + 1}<br>for more`}</span>`
      : this.wsPrice(p.cost, p.k, `data-mact="piece-up" data-s="${s}" data-set="${set}"`, `Lv +${up}`);
    const n = Meta.setWorn(hero, set);
    return `${this.wsBack(T)}
      <div class="u5-mh"><span class="u5-big" style="--tc:${T.color}"><img class="px" src="${icon(gearIcon(set, s), 3)}" alt=""></span><div><div class="u5-mn ws5-nm">${esc(pieceName(hero, set, s))}</div>
        <span class="u5-mu">${SLOT_NAME[s]} · Lv ${L} · <b class="ws5-stars" aria-label="${st} of ${STARS.max} stars">${'★'.repeat(st)}<s>${'★'.repeat(STARS.max - st)}</s></b></span></div></div>
      <div class="u5-kv"><span>Now</span><b>${esc(pieceStat(set, s, L, st).text)}</b></div>
      ${p.top ? '' : `<div class="u5-kv"><span>${up > 1 ? `After ${up}` : 'Next'}</span><b class="th5-up">${esc(pieceStat(set, s, L + up, st).text)}</b></div>`}
      <div class="ws5-acts">${on ? '<span class="ws5-eqd">✓ Equipped</span>' : `<button class="u5-b ws5-eq" data-mact="wear" data-s="${s}" data-set="${set}">Equip</button>`}${price}</div>
      ${on ? '' : `<div class="ws5-diff">${gearDiffHTML(hero, [[s, set]], worn ? `Instead of ${pieceName(hero, worn, s)}` : 'If you equip it', { power: false })}</div>`}
      <div class="ws5-bp"><span class="ws5-bar"><u style="width:${st >= STARS.max ? 100 : Math.round((100 * bp) / need)}%"></u></span><span class="u5-mu">${st >= STARS.max ? `All 5 stars: +${STARS.max * Math.round(STARS.stat * 100)}% to this piece` : `Blueprints ${bp}/${need}: find it again for the next star (+${Math.round(STARS.stat * 100)}%)`}</span></div>
      <div class="ws5-sx"><b style="color:${T.color}">${esc(GEAR_SETS[set].name)}</b> <span class="u5-mu">${n}/6 equipped${on ? '' : ` · ${n + 1} with this`}</span></div>
      ${this.wsEffects(hero, set, on ? 0 : n + 1)}`;
  },
  wsSetPanel(hero, set) {
    const T = setTier(set), S = GEAR_SETS[set], have = DOLL_ORDER.filter((s) => Meta.ownsPiece(hero, s, set)), n = Meta.setWorn(hero, set);
    const can = have.length && n < have.length;
    return `${this.wsBack(T)}
      <div class="u5-mn">${esc(S.name)}</div><span class="u5-mu">${have.length}/6 found · ${n}/6 equipped</span>
      <div class="ws5-six">${DOLL_ORDER.map((s) => this.wsPiece(hero, set, s)).join('')}</div>
      ${can ? `<button class="u5-b y ws5-es" data-mact="wear-set" data-set="${set}">Equip set · ${have.length} piece${have.length === 1 ? '' : 's'}</button>
        <div class="ws5-diff">${gearDiffHTML(hero, have.map((s) => [s, set]), 'If you equip the set', { power: false })}</div>`
        : `<span class="ws5-eqd">${have.length ? '✓ Equipped' : 'No pieces found yet'}</span>`}
      <div class="ws5-from"><b>Where to find it</b>${GEAR_FROM[S.tier]}</div>
      ${this.wsEffects(hero, set, have.length)}`;
  },
  // Tools: a row each with now → next and a one-tap price (×1 ×5 ×10)
  wsToolRows() {
    const N = this.buyN || 1, lv = Meta.buildingLevel('workshop');
    return TOOLS.map((t) => {
      const L = Meta.toolLevel(t.id), cap = Meta.toolCap(t), p = plan(N, L, (l) => Meta.toolUpCost(t.id, l), affordCost), up = Math.max(1, p.k);
      const line = p.top ? esc(L >= t.max ? t.text(L) : `${t.text(L)} · Workshop Lv ${lv + 1} goes past Lv ${cap}`) : stepText(L ? t.text(L) : '', t.text(L + up));
      return `<div class="th5-row ws5-row"><img class="px" src="${icon(t.icon, 3)}" alt="">
        <div class="th5-ri"><div><b>${esc(t.name)}</b> <span class="th5-lv">${L >= t.max ? 'MAX' : `${L}/${t.max}`}</span></div><small>${line}</small></div>
        ${p.top ? `<span class="ws5-mx">${L >= t.max ? 'MAX' : `Lv ${cap} top`}</span>` : this.wsPrice(p.cost, p.k, `data-mact="tool-up" data-t="${t.id}"`, up > 1 ? `×${up}` : '')}</div>`;
    }).join('');
  },
  wsToolPanel() {
    const lv = Meta.buildingLevel('workshop');
    return `<div class="th5-st">Your tools</div><p class="ws5-hint">Better tools bring home more from the gathering spots in your runs: trees, rocks, clay and ore. They work for every hero.</p>
      <div class="th5-sum">${TOOLS.map((t) => `<div class="th5-sl${Meta.toolLevel(t.id) ? '' : ' no'}"><img class="px" src="${icon(t.icon, 2)}" alt=""><span>${esc(t.text(Meta.toolLevel(t.id)))}</span></div>`).join('')}</div>
      ${this.g.mode === 'town' ? bldLine('workshop', lv >= 5 ? 'Gear goes to Lv 100 and tools to Lv 20' : `Lv ${lv + 1} raises the top levels of gear and tools`) : ''}`;
  },
  // Puts pieces on: [slot, set] pairs (one piece, or every piece of a set you have). The doll's slots that changed
  // flash; a full set changes the hero's look, so their picture is swapped once it's in (no redraw: the Power float stays).
  wearPieces(list) {
    const hero = this.wsHero, put = list.filter(([s, set]) => Meta.worn(hero, s) !== set && Meta.wear(hero, s, set));
    if (!put.length) return;
    Audio.play('click');
    this.wsFlash = new Set(put.map(([s]) => s));
    this.renderWorkshop();
    this.g.dressHeroes().then(() => { const im = this.screen === 'workshop' && this.el.select.querySelector('.ws5-hero'); if (im && this.wsHero === hero) im.src = artURL('hero', hero) || iconURL('hero', hero, 4); });
  },
  // Drag a piece from the sets onto the hero to equip it. On a touch screen a drag starts with a sideways
  // move (up and down scrolls the list); a mouse can go any way. While dragging, its slot glows.
  bindGearDrag() {
    const root = this.el.select.querySelector('.ws5-a');
    if (!root) return;
    let drag = null;
    const dollAt = (x, y) => document.elementFromPoint(x, y)?.closest('.ws5-doll');
    const noScroll = (e) => { if (drag?.ghost && e.cancelable) e.preventDefault(); };
    const stop = () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', end);
      document.removeEventListener('pointercancel', end);
      document.removeEventListener('touchmove', noScroll);
      if (drag?.ghost) { drag.ghost.remove(); this.wsDragAt = performance.now(); }
      drag?.el.classList.remove('dragging');
      root.querySelectorAll('.ws5-doll .want').forEach((el) => el.classList.remove('want'));
      root.querySelector('.ws5-doll')?.classList.remove('drop');
      drag = this.wsDrag = null;
    };
    const move = (e) => {
      if (!drag || e.pointerId !== drag.pid) return;
      const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
      if (!drag.ghost) {
        if (Math.hypot(dx, dy) < 8) return;
        if (e.pointerType !== 'mouse' && Math.abs(dy) > Math.abs(dx)) { stop(); return; } // the list scrolls instead
        drag.ghost = drag.el.querySelector('img').cloneNode();
        drag.ghost.className = 'px drag-ghost';
        document.body.appendChild(drag.ghost);
        drag.el.classList.add('dragging');
        root.querySelector(`.ws5-doll [data-s="${drag.s}"]`)?.classList.add('want');
      }
      drag.ghost.style.left = `${e.clientX}px`; drag.ghost.style.top = `${e.clientY}px`;
      root.querySelector('.ws5-doll')?.classList.toggle('drop', !!dollAt(e.clientX, e.clientY));
    };
    const end = (e) => {
      if (!drag || e.pointerId !== drag.pid) return;
      const d = drag, onDoll = e.type === 'pointerup' && d.ghost && dollAt(e.clientX, e.clientY);
      stop();
      if (onDoll) this.wearPieces([[d.s, d.set]]);
    };
    root.querySelectorAll('.ws5-sets .ws5-p[data-set]').forEach((el) => el.addEventListener('pointerdown', (e) => {
      if (drag || e.button > 0) return;
      drag = this.wsDrag = { pid: e.pointerId, el, s: el.dataset.s, set: el.dataset.set, x0: e.clientX, y0: e.clientY, ghost: null };
      document.addEventListener('pointermove', move);
      document.addEventListener('pointerup', end);
      document.addEventListener('pointercancel', end);
      document.addEventListener('touchmove', noScroll, { passive: false });
    }));
  },
  // Active bonuses: everything that is on right now, from all six slots together (whatever mix of sets
  // is worn). First the totals: what the worn pieces and the sets' plain stat bonuses add up to for the
  // hero, for the survivalmons (the hero's own boost and the milestones included) and for runs. Then
  // each set with a piece on and its effects that are on, the hero's boost, and the level milestones.
  activeHTML(hero) {
    const name = esc(Meta.heroName(hero)), HB = Meta.heroTeamBonus(hero), pc = (v) => +(v * 100).toFixed(1);
    const mods = { ...Meta.gearMods(hero) };
    for (const [k, v] of Object.entries(HB.hero)) mods[k] = (mods[k] || 0) + v;
    const FMT = { ...Object.fromEntries(Object.values(SLOT_STAT).map((s) => [s.key, s.fmt])), regen: (v) => `+${+v.toFixed(2)} HP a second`, luck: (v) => `+${pc(v)}% luck` };
    FMT.maxHp = (v) => `+${Math.round(v)} Max HP`; FMT.armorPct = (v) => `+${pc(v)}% Armor`; FMT.critMult = (v) => `+${pc(v)}% Crit damage`;
    const mine = ['might', 'crit', 'critMult', 'haste', 'hpPct', 'maxHp', 'armor', 'armorPct', 'speed', 'regen', 'luck'].filter((k) => mods[k] && FMT[k]).map((k) => FMT[k](mods[k]));
    const T = HB.team;
    const team = [T.dmg && `+${pc(T.dmg)}% damage`, T.hp && `+${pc(T.hp)}% HP`, T.haste && `attack ${pc(T.haste)}% faster`, T.def && `take ${pc(T.def)}% less damage`, T.crit && `+${pc(T.crit)}% crit chance`,
      ...Object.entries(HB.types).filter(([, v]) => v).map(([k, v]) => `${ATK_TYPES[k].name} ones +${pc(v)}% damage`)].filter(Boolean);
    const runs = [HB.petXp && `+${pc(HB.petXp)}% survivalmon EXP`, HB.wild && `+${pc(HB.wild)}% wild survivalmons`, HB.coins && `+${pc(HB.coins)}% coins`, HB.mats && `+${pc(HB.mats)}% materials`, HB.shards && `+${pc(HB.shards)}% Skyfall Shards`].filter(Boolean);
    const tot = (label, list) => (list.length ? `<div class="wa-tot"><b>${label}</b>${list.map(esc).join(' · ')}</div>` : '');
    // the sets worn, the one with the most pieces first; a set with a single piece on says what one more would turn on
    const full = Meta.fullSet(hero);
    const sets = HERO_SETS[hero].map((id) => [id, Meta.setWorn(hero, id)]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).map(([id, n]) => {
      const S = GEAR_SETS[id], on = S.bonus.filter((x, i) => n >= SET_PIECES[i]);
      return `<div class="wa-set" style="--tc:${setTier(id).color}"><b>${esc(S.name)}</b> ${n}/6</div>`
        + (on.length ? on.map((x) => `<div class="wsc-b on">★ ${esc(x.text)}</div>`).join('') : `<div class="wsc-b off">☆ 1 more piece turns on: ${esc(S.bonus[0].text)}</div>`)
        + (full === id && id !== HERO_SETS[hero][0] ? `<div class="wsc-b on">★ ${name} takes the set's look</div>` : '');
    }).join('');
    const minL = Meta.gearCount(hero) === SLOTS.length ? Meta.minSlotLevel(hero) : 0, next = MILESTONES.find((m) => minL < m.level);
    const miles = MILESTONES.filter((m) => minL >= m.level).map((m) => `<div class="wsc-b on">★ All 6 equipped pieces at Lv ${m.level}: ${esc(m.text)}</div>`).join('')
      + (next ? `<div class="wsc-b off">☆ All 6 equipped pieces at Lv ${next.level}: ${esc(next.text)}</div>` : '');
    return `<div class="ws-active"><div class="wa-head">Active bonuses${Meta.isHeroUnlocked(hero) ? '' : ' <i>(hero not unlocked yet)</i>'}</div>
      ${tot('Your hero', mine) || '<div class="wa-tot off">No gear equipped yet</div>'}${tot('Survivalmons', team)}${tot('Runs', runs)}
      ${sets}
      <div class="wa-set"><b>${name}</b> hero boost</div><div class="wsc-b on">★ ${esc(HERO_BOOST[hero].text)}</div>
      <div class="wa-set"><b>Gear levels</b></div>${miles}</div>`;
  },

  // ------------------------------------------------------------ Merchant
  // (1.42) The Merchant's page and the Bag are MerchantUI, at the end of this file; buying an egg or gear at the Skyfall counter is here.
  boughtToday() {
    const b = Meta.data.bought || (Meta.data.bought = { day: '', n: {} });
    if (b.day !== dayKey()) { b.day = dayKey(); b.n = {}; }
    return b.n;
  },
  // Buys gear at the Skyfall counter: a random piece of the offer's tier, or the day's Legendary piece. (1.59) For any hero you
  // have, not only the one you play. It lands like a drop (a new piece, a blueprint of one you have, or materials).
  // Returns the line that says which (or null).
  buyGear(id, hero = Meta.hero) {
    const o = GEAR_OFFERS.find((x) => x.id === id);
    if (!o || Meta.shards < o.shards) return null;
    const set = HERO_SETS[hero].find((s) => GEAR_SETS[s].tier === o.tier), slot = o.pick ? SLOTS[gearOfferSlot()] : undefined;
    if (o.pick && Meta.pieceStars(hero, slot, set) >= STARS.max) return null;
    Meta.spendShards(o.shards);
    const line = o.pick ? Meta.grantGear(hero, o.tier, slot, set) : Meta.grantGear(hero, o.tier);
    this.g.dressHeroes?.();
    return line;
  },
  // (1.59) a whole set: its 6 pieces at once, each landing like a drop. Returns a line that says what came (or null).
  buySet(set, hero) {
    const S = GEAR_SETS[set], cost = SET_OFFERS[S?.tier];
    if (!cost || S.hero !== hero || Meta.shards < cost || SLOTS.every((s) => Meta.pieceStars(hero, s, set) >= STARS.max)) return null;
    Meta.spendShards(cost);
    const n = { fresh: 0, bp: 0, mats: 0 };
    for (const s of SLOTS) { n[!Meta.ownsPiece(hero, s, set) ? 'fresh' : Meta.pieceStars(hero, s, set) >= STARS.max ? 'mats' : 'bp']++; Meta.grantGear(hero, S.tier, s, set); }
    this.g.dressHeroes?.();
    const say = (k, one, many) => (n[k] ? `${n[k]} ${n[k] > 1 ? many : one}` : '');
    return `${S.name}: ${[say('fresh', 'new piece', 'new pieces'), say('bp', 'blueprint', 'blueprints'), n.mats ? 'materials for the rest' : ''].filter(Boolean).join(', ')}`;
  },
  // Buys a Skyfall egg: (1.31) it hatches at once, no nest needed. Returns the new survivalmon.
  buyEgg(id) {
    const o = EGG_OFFERS.find((x) => x.id === id), bought = this.boughtToday();
    if (!o || (o.daily && (bought[id] || 0) >= o.daily) || Meta.shards < o.shards) return false;
    const any = (list) => list[Math.floor(Math.random() * list.length)], odds = Shrine.odds();
    const sp = eggOfferSpecies()[id] || any(o.breed ? BREED_IDS : BASE_IDS);
    let skills;
    if (o.breed) {
      // a breed hatches with its own skill and one from each of its two parents, like one bred at the
      // Hatchery (the parents here are fresh ones of the two species it comes from); (1.50) one rule, always 3 skills
      skills = breedEggSkills(sp, odds);
    } else skills = rollSkills(sp, { odds });
    if (o.minTier) for (const k of skills) k.t = Math.max(k.t, o.minTier);
    if (o.oneTier && !skills.some((k) => k.t >= o.oneTier)) any(skills).t = o.oneTier;
    if (o.star) any(skills).t = 4;
    Meta.spendShards(o.shards);
    const mon = Box.hatchNow({ species: sp, skills });
    bought[id] = (bought[id] || 0) + 1;
    Meta.save();
    return mon;
  },

  shopAct(act, el) {
    switch (act) {
      case 'bld-up': {
        const id = el.dataset.b;
        if (Meta.upgradeBuilding(id)) { Audio.play('levelup'); this.toast(`${BUILDINGS[id].name}: building Lv ${Meta.building(id).to}. Ready in ${fmtMins(buildMins(Meta.buildingLevel(id)))}.`); }
        this.rerender(); if (this.bldTalk) this.showBld5(id); return true;
      }
      case 'bld-rush': {
        const id = el.dataset.b;
        if (Meta.rushBuilding(id)) { Audio.play('levelup'); this.toast(`${BUILDINGS[id].name} is now Lv ${Meta.buildingLevel(id)}!`); }
        this.rerender(); if (this.bldTalk) this.showBld5(id); return true;
      }
      // (1.52) the Workshop: a hero or Tools in the rail; a piece or a set marked (it shows in the panel); back to the Active bonuses
      case 'ws-hero': case 'ws-tab': {
        const h = act === 'ws-hero' ? el.dataset.h : null, t = act === 'ws-hero' ? 'gear' : el.dataset.t;
        if ((h && h !== this.wsHero) || t !== this.wsTab) { Audio.play('click'); this.showWorkshop(h, t); const g = this.el.select.querySelector('.u5-g'); if (g) g.scrollTop = 0; }
        return true;
      }
      case 'ws-piece': if (performance.now() - (this.wsDragAt || 0) > 350) { Audio.play('click'); this.wsPick = { slot: el.dataset.s, set: el.dataset.set }; this.renderWorkshop(); } return true;
      case 'ws-set': Audio.play('click'); this.wsPick = { set: el.dataset.set }; this.renderWorkshop(); return true;
      case 'ws-play': Audio.play('click'); Meta.setHero(el.dataset.h); this.renderWorkshop(); return true; // (1.89)
      case 'ws-back': Audio.play('click'); this.wsPick = null; this.renderWorkshop(); return true;
      case 'piece-up': { let n = 0; while (n < (this.buyN || 1) && Meta.pieceUp(this.wsHero, el.dataset.s, el.dataset.set)) n++; Audio.play(n ? 'levelup' : 'click'); this.renderWorkshop(); return true; }
      case 'wear': this.wearPieces([[el.dataset.s, el.dataset.set]]); return true;
      case 'wear-set': { const set = el.dataset.set; this.wearPieces(SLOTS.filter((s) => Meta.ownsPiece(this.wsHero, s, set)).map((s) => [s, set])); return true; }
      case 'tool-up': { let n = 0; while (n < (this.buyN || 1) && Meta.toolUp(el.dataset.t)) n++; Audio.play(n ? 'levelup' : 'click'); this.renderWorkshop(); return true; }
      // (1.28) the ×1 ×5 ×10 picker: every buy button on the shop screens then buys that many (ui/bulk.js)
      case 'buy-n': {
        this.buyN = +el.dataset.n || 1; Audio.play('click');
        if (this.screen === 'training') this.renderTraining(); else this[REDRAW[this.screen]]?.();
        return true;
      }
      case 'research-rush': {
        const L = Shrine.rush();
        if (L) { Audio.play('levelup'); this.toast(`Research done: tier odds improved (level ${L})!`); }
        this.showShrine(); return true;
      }
    }
    return false;
  },
};

// ---------------------------------------------------------------- (1.42) The Merchant and the Bag in the new look (the owner's mix, Dec 13), mixed into UI. Both are pages with the top bar,
// a rail of sections at the left, a grid in the middle and a simple panel at the right.
// - The Merchant: Card packs, Skyfall (eggs, gear for your hero, materials for shards) and Goods (for your bag in runs). Tap an
//   offer, choose how many with − and + (hold to count fast), then Buy. Buttons and prices take the colour of what they cost:
//   gold for coins, purple for Skyfall Shards, green when free. Packs are only bought here: they wait in the Bag.
// - The Bag (from the town's 📋 Menu): your wallet (every currency and the 14 mon coins, with where each comes from and what it's
//   for), your card packs (open as many as you like at once) and the goods you take into runs.
const img = (src, cls = '') => `<img class="px ${cls}" src="${src}" alt="" draggable="false">`;
const short = (n) => (n >= 1e9 ? `${+(n / 1e9).toFixed(n >= 1e10 ? 0 : 1)}B` : n >= 1e6 ? `${+(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}K` : n.toLocaleString('en-US'));
const KEYS = ['coins', 'shards', ...MAT_KEYS];
const have = (k) => (k === 'coins' ? Meta.coins : k === 'shards' ? Meta.shards : Meta.data.mats[k] || 0);
const curIc = (k) => icon(k === 'coins' ? 'coin' : k === 'shards' ? 'shard' : MATERIALS[k].icon);
// a price, n times: a chip for each thing it costs (red where you're short)
const price = (c, n = 1) => KEYS.filter((k) => c[k]).map((k) => `<span class="u5-pc ${have(k) < c[k] * n ? 'short' : ''}" title="${(c[k] * n).toLocaleString('en-US')}">${img(curIc(k))}${short(c[k] * n)}</span>`).join('');
// how many of it you can pay for
const afford = (c) => Math.min(9999, ...KEYS.filter((k) => c[k]).map((k) => Math.floor(have(k) / c[k])));
const tone = (c) => (c.shards ? 'sh' : 'y');
const pill = (c) => `<span class="u5-pl ${c.shards ? 'sh' : ''}">${price(c)}</span>`;
// (1.44) a pack's picture comes from the one sheet of all 8 (packPicHTML); other offers have a picture file
const picOf = (x) => x.ph || img(x.pic);
const SV = {
  clock: 'M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zm-.8 3h1.6v3.7l2.6 1.6-.8 1.3-3.4-2.1z',
  chev: 'M5.5 2.5 11 8l-5.5 5.5L4 12l4-4-4-4z',
  up: 'M8 2 14 9H10v5H6V9H2z',
};
const sv = (k) => `<svg viewBox="0 0 16 16" width="11" height="11" fill="currentColor" aria-hidden="true"><path d="${SV[k]}"/></svg>`;
const untilMidnight = () => { const d = new Date(), m = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d; return `${Math.floor(m / 3.6e6)}h ${String(Math.floor((m % 3.6e6) / 6e4)).padStart(2, '0')}m`; };
const odds = (P) => `<div class="u5-od">${TIER_IDS.map((t) => `<span style="--t:${TIERS[t].color}" title="${TIERS[t].name}"><i></i>${P.odds[t]}%</span>`).join('')}</div>`;
// (1.44) how many cards you have of each series
const collection = () => shownSeries().map((ser) => `${SERIES[ser].name} <b class="u5-cc">${packOwnedCount(ser)}</b>/100`).join(' · ');
const lockText = (ser) => `Opens when you win ${SERIES[ser].lock}`;
const M6_SECS = ['packs', 'chests', 'gear', 'goods', 'eggs', 'mats'];
const railBtn = (act, k, on, pic, name, dot = '') => `<button class="${k === on ? 'on' : ''}" data-mact="${act}" data-s="${k}" aria-pressed="${k === on}">${pic}<span>${name}</span>${dot}</button>`;

// ---------------------------------------------------------------- the offers: one shape for every section
// key, kind, pic, name, text, cost (for one), limit (most you may buy now, before money), held (and its label), tag, note
function packOffers() {
  // (1.44) four packs a series (Pack, Great, Royal, Premium), a row each; the Wild ones show from the start, locked
  // until North Gate Lv 1 is won, (1.74) and the Treasure ones from then on, until East Gate Lv 1 is; a series' first Pack is free: that tile wears a FREE ribbon until it's taken
  const shown = shownSeries();
  return PACK_KINDS.filter((k) => shown.includes(PACKS[k].series)).map((k) => {
    const P = PACKS[k], open = packOpen(k), free = freePackReady(k);
    return { key: `p:${k}`, kind: free ? 'free' : 'pack', id: k, ph: packPicHTML(k), name: P.name, short: P.short, ser: P.series, P, cost: free ? {} : P.cost,
      text: free ? `Your first ${P.name} is free. Open it in 📋 Menu → 👤 Player.` : P.text, locked: !open, limit: free ? 1 : open ? 999 : 0,
      held: packsHeld(k), heldLabel: 'You have', note: open ? 'Open it in 📋 Menu → 👤 Player' : lockText(P.series) };
  });
}
function eggOffers(bought) {
  const today = eggOfferSpecies();
  return EGG_OFFERS.map((o) => {
    const sp = today[o.id];
    return { key: `e:${o.id}`, kind: 'egg', id: o.id, pic: sp ? eggURL(sp, 3) : icon(o.icon || 'egg', 3), star: !!o.star,
      name: sp ? (o.name === 'Egg' ? `${SPECIES[sp].name} Egg` : `${o.name}: ${SPECIES[sp].name}`) : o.name, short: sp && o.name === 'Egg' ? SPECIES[sp].name : o.name,
      text: o.text, cost: { shards: o.shards }, limit: o.daily ? Math.max(0, o.daily - (bought[o.id] || 0)) : 99, daily: o.daily, note: 'It hatches at once' };
  });
}
// (1.59) the Merchant's Gear is for any hero you have (the picker above the offers; the hero you play first)
function gearOffers(hero) {
  const sets = HERO_SETS[hero].filter((id) => SET_OFFERS[GEAR_SETS[id].tier]).sort((a, b) => 'rel'.indexOf(GEAR_SETS[a].tier) - 'rel'.indexOf(GEAR_SETS[b].tier));
  const bundles = sets.map((set) => {
    const S = GEAR_SETS[set], T = setTier(set), found = SLOTS.filter((s) => Meta.ownsPiece(hero, s, set)).length, maxed = SLOTS.every((s) => Meta.pieceStars(hero, s, set) >= STARS.max);
    return { key: `b:${set}`, kind: 'set', id: set, hero, pic: icon(gearIcon(set, 'armor'), 3), tc: T.color, name: `${S.name} (${T.name})`, short: S.name.replace(/ set$/, ''), tag: found ? `${found}/6` : '', bundle: true,
      text: maxed ? 'You have every piece with all 5 stars.' : `All 6 pieces of the ${S.name} for ${Meta.heroName(hero)} at once: ${SLOTS.map((s) => S.pieces[s]).join(', ')}.${found ? ` You have ${found} of them: each of those comes as a blueprint.` : ''}`,
      cost: { shards: SET_OFFERS[S.tier] }, limit: maxed ? 0 : 99, note: 'Equip it in the Workshop' };
  });
  return [...GEAR_OFFERS.map((o) => {
    const set = HERO_SETS[hero].find((id) => GEAR_SETS[id].tier === o.tier), T = setTier(set), slot = o.pick ? SLOTS[gearOfferSlot()] : 'main';
    const has = o.pick && Meta.ownsPiece(hero, slot, set), st = has ? Meta.pieceStars(hero, slot, set) : 0, maxed = st >= STARS.max;
    return { key: `r:${o.id}`, kind: 'gear', id: o.id, pic: icon(gearIcon(set, slot), 3), tc: T.color, mystery: !o.pick, name: o.pick ? pieceName(hero, set, slot) : `${T.name} gear`, short: o.pick ? null : T.name,
      text: !o.pick ? `A random ${T.name} piece for ${Meta.heroName(hero)}. A piece you have comes as a blueprint.` : maxed ? 'You have it with all 5 stars.'
        : has ? `Today's Legendary piece. You have it, so this one is a blueprint (${Meta.pieceBlueprints(hero, slot, set)}/${STARS.need[st]}).` : 'Today\'s Legendary piece. Another one tomorrow.',
      cost: { shards: o.shards }, limit: maxed ? 0 : 99, hero };
  }), ...bundles];
}
// (1.72) treasure chests from one land a day: they open right after you buy them
function chestOffers() {
  const land = shopLand();
  return Object.entries(SHOP_CHESTS).map(([t, shards]) => {
    const c = { t: +t, land }, T = CHESTS[t];
    return { key: `c:${t}`, kind: 'chest', id: +t, land, ph: chestHTML(c, 84), big: chestHTML(c, 50), tc: T.c, name: `${T.name} chest`, short: T.name, cost: { shards }, limit: 99,
      text: 'It opens right after you buy it.', kv: [['Gear', T.gear === 1 ? '1 piece' : `${T.gear} pieces`], ['Other prizes', T.prizes - T.gear], ['An artifact', `${T.art}%`]] };
  });
}
// (1.89) paid with shards or with another material (pay: what the panel's Pay with buttons say; nothing is paid with itself)
const swapOffers = (pay = 'shards') => EXCHANGE.map((x) => {
  const p = pay === x.mat ? 'shards' : pay;
  return { key: `s:${x.mat}`, kind: 'swap', id: x.mat, pay: p, pic: icon(MATERIALS[x.mat].icon, 3), name: `${x.n} ${MATERIALS[x.mat].name}`,
    text: 'Pay with shards, or with a material you have too much of.', cost: swapCost(x.mat, p), limit: 999, held: have(x.mat), heldLabel: 'You have' };
});
function goodsOffers() {
  const g = Meta.buildingLevel('merchant'), tier = Meta.topTier();
  const inBag = (id) => Meta.bagList().filter((x) => x.id === id).reduce((s, x) => s + x.n, 0);
  return ITEMS.slice(0, Meta.buildingBonus('merchant', 'stock')).map((it) => ({ key: `g:${it.id}`, kind: 'goods', id: it.id, pic: icon(it.icon, 3), name: it.name, grade: GRADES[g - 1],
    text: itemText(it.id, g), cost: itemPrice(it.id, g, tier), limit: Math.max(0, STACK_MAX - Meta.itemCount(itemKey(it.id, g))), held: inBag(it.id), heldLabel: 'In your bag', tag: inBag(it.id) || '' }));
}

// (1.89) where the pieces of a tier come from, in short (the Guide has the odds)
const GEAR_FROM = {
  r: 'Treasure chests after any run. The Merchant sells it too.',
  e: 'Treasure chests: the harder the gate, the more of it. The Merchant sells it too.',
  l: "The Night Lord's chest: from the North Gate Lv 2 on, one piece for sure. The Merchant sells it too.",
  m: 'Mythic chests, which Night Lords in Infiniwild can leave from Depth 4 on. The login calendar and big gifts give some too, and 10 Legendary card stamps buy a random piece.',
};
// (1.69) how long the Buy button says what you bought (the +7 by "You have" lasts as long)
const BOUGHT_MS = 1600;

export const MerchantUI = {
  // ------------------------------------------------------------ the Merchant
  showMerchant() {
    const st = (this.m6 ||= { sec: 'packs', pick: {}, n: 1 });
    if (!M6_SECS.includes(st.sec)) st.sec = 'packs';
    // (1.59) the Gear section's hero: the one you play, until you pick another here
    if (st.ghFor !== Meta.hero || !Meta.isHeroUnlocked(st.gh)) { st.gh = Meta.hero; st.ghFor = Meta.hero; }
    const gh = st.gh;
    const lists = { packs: packOffers(), chests: chestOffers(), gear: gearOffers(gh), goods: goodsOffers(), eggs: eggOffers(this.boughtToday()), mats: swapOffers(st.pay) };
    const list = lists[st.sec], o = list.find((x) => x.key === st.pick[st.sec]) || list.find((x) => x.kind === 'free') || list[0];
    st.pick[st.sec] = o?.key;
    this.m6list = list;
    const lv = Meta.buildingLevel('merchant'), knew = Meta.tipSeen('b_merchant'); // (before this visit's first tip)
    // (1.42, the owner: no Skyfall section) each section sells one kind of thing; what costs shards is purple there
    const rail = `<nav class="u5-rail m6-rail" aria-label="Merchant sections">${railBtn('m6-sec', 'packs', st.sec, packPicHTML('basic', 'pk'), 'Packs', anyFreePack() ? `<i class="u5-dot">${FREE_KINDS.filter((k) => freePackReady(k)).length}</i>` : '')}
      ${railBtn('m6-sec', 'chests', st.sec, chestHTML({ t: 2, land: null }, 26), 'Chests')}${railBtn('m6-sec', 'gear', st.sec, img(icon('gear_helmet')), 'Gear')}${railBtn('m6-sec', 'goods', st.sec, img(icon('it_power')), 'Goods')}
      ${railBtn('m6-sec', 'eggs', st.sec, img(icon('egg_mystery')), 'Eggs')}${railBtn('m6-sec', 'mats', st.sec, img(icon('mat_iron')), 'Materials')}</nav>`;
    const tools = '';
    const clock = `<span class="u5-mu u5-clk">${sv('clock')} new in ${untilMidnight()}</span>`;
    const tile = (x) => `<button class="u5-of ${x.key === o?.key ? 'on' : ''} ${x.mystery ? 'mys' : ''} ${x.limit < 1 ? 'off' : ''}" data-mact="m6-pick" data-k="${x.key}" ${x.tc ? `style="--tc:${x.tc}"` : ''} aria-label="${esc(x.name)}">
      <span class="tp">${picOf(x)}${x.star ? img(icon('egg_star'), 'st') : ''}${x.mystery ? '<i class="q">?</i>' : ''}${x.tag ? `<i class="tg">${x.tag}</i>` : ''}</span><b>${esc(x.short || x.name)}</b>${pill(x.cost)}</button>`;
    let title, mid, grid;
    if (st.sec === 'packs') {
      title = 'Card packs'; mid = `<span class="u5-mu">${collection()}</span>`;
      const ptile = (x) => `<button class="u5-of pk ${x.key === o?.key ? 'on' : ''} ${x.locked ? 'off' : ''}" data-mact="m6-pick" data-k="${x.key}" aria-label="${esc(x.name)}">
        <span class="tp">${x.ph}${x.kind === 'free' ? '<i class="fr">FREE</i>' : x.locked ? '<i class="tg lk" aria-hidden="true">🔒</i>' : `<i class="tg">${x.held}</i>`}</span><b>${esc(x.short)}</b>${x.kind === 'free' ? '<span class="u5-pl gift">Free</span>' : pill(x.cost)}</button>`;
      // (1.44) a row for each series
      const row = (ser) => `<div class="u5-sh">${SERIES[ser].name} cards${SERIES[ser].open() ? '' : ` <span class="u5-mu">🔒 ${lockText(ser)}</span>`}</div>${list.filter((x) => x.ser === ser).map(ptile).join('')}`;
      grid = `<div class="u5-g u5-og pk">${shownSeries().map(row).join('')}</div>`;
    } else if (st.sec === 'chests') {
      title = 'Treasure chests'; mid = `<span class="u5-mu m6-ld"><i>today from the </i><b class="u5-cc">${LANDS[shopLand()].name}</b></span>${clock}`;
      grid = `<div class="u5-g u5-og pk m6-cg">${list.map((x) => `<button class="u5-of pk ch ${x.key === o?.key ? 'on' : ''}" data-mact="m6-pick" data-k="${x.key}" style="--tc:${x.tc}" aria-label="${esc(x.name)}"><span class="tp">${x.ph}</span><b>${x.short}</b>${pill(x.cost)}</button>`).join('')}</div>`;
    } else {
      title = { gear: 'Gear', goods: 'Goods', eggs: 'Eggs', mats: 'Materials' }[st.sec];
      mid = { gear: `<span class="u5-mu">for ${esc(Meta.heroName(gh))}</span>`, goods: `<span class="u5-mu">Grade ${GRADES[lv - 1]} · for your bag, up to ${SHOP_CAP} of each a run</span>`,
        eggs: `<span class="u5-mu">they hatch at once</span>${clock}`, mats: '<span class="u5-mu">for shards or other materials</span>' }[st.sec];
      if (st.sec === 'gear') {
        // (1.59) a hero picker, then single pieces and whole sets
        const heroes = HEROES.filter((h) => Meta.isHeroUnlocked(h.id));
        const pick = heroes.length > 1 ? `<div class="u5-sh m6-hs">${heroes.map((h) => `<button class="${h.id === gh ? 'on' : ''}" data-mact="m6-hero" data-h="${h.id}" aria-label="Gear for ${esc(Meta.heroName(h.id))}" aria-pressed="${h.id === gh}"><img class="px" src="${artURL('hero', h.id) || iconURL('hero', h.id, 2)}" alt=""><span>${esc(Meta.heroName(h.id))}</span></button>`).join('')}</div>` : '';
        grid = `<div class="u5-g u5-og">${pick}<div class="u5-sh">Pieces ${clock}</div>${list.filter((x) => !x.bundle).map(tile).join('')}
          <div class="u5-sh">Whole sets <span class="u5-mu">all 6 pieces at once</span></div>${list.filter((x) => x.bundle).map(tile).join('')}</div>`;
      } else grid = `<div class="u5-g u5-og">${list.map(tile).join('')}</div>`;
    }
    this.page5('merchant', { title, mid, tools, grid, panel: o ? this.m6Panel(o) : '', rail });
    this.el.select.querySelector('.u5-pn')?.classList.add('u5-mp');
    this.bindHold6();
    if (this.bld5) this.showBld5(this.bld5); // the stall's upgrade panel stays open while it builds
    if (st.sec === 'packs') { const old = Meta.tipSeen('cardpacks'); this.tip('cardpacks'); if (old) this.tip('packtiers'); else Meta.markTip('packtiers'); if (packOpen('wild')) this.tip('wildpacks'); if (packOpen('treas')) this.tip('treasurepacks'); } // (1.44, 1.74)
    if (st.sec === 'chests') this.tip('shopchests');
    if (st.sec === 'mats') this.tip('swapmats'); // (1.89)
    if (knew) this.tip('shop142'); else Meta.markTip('shop142'); // the new look's tip only for those who knew the old one
  },
  // how many of an offer you can buy now (what's left to buy, and what you can pay for)
  m6Max(o) { return o.kind === 'free' ? (freePackReady(o.id) ? 1 : 0) : Math.min(o.limit, afford(o.cost)); },
  m6Panel(o) {
    // (1.69) after buying, the counter is at 0 until you count up again (or tap the offer again)
    const st = this.m6, max = this.m6Max(o), n = st.n === 0 ? 0 : Math.max(1, Math.min(st.n, max || 1));
    st.n = n;
    const pic = o.kind === 'pack' || o.kind === 'free' ? `<span class="u5-mpk">${picOf(o)}</span>` : `<span class="u5-big" ${o.tc ? `style="--tc:${o.tc}"` : ''}>${o.big || picOf(o)}</span>`;
    const head = `<div class="u5-mh">${pic}<div><div class="u5-mn">${esc(o.name)}</div>${o.grade ? `<span class="u5-gr">Grade ${o.grade}</span>` : ''}</div></div>`;
    if (o.kind === 'free') return `${head}<p class="u5-mt">${esc(o.text)}</p><span class="u5-sp"></span><button class="u5-b gift u5-go" data-mact="m6-buy">Take it</button>`;
    const fresh = st.gain && st.gain.key === o.key && performance.now() - st.gain.at < BOUGHT_MS;
    const gain = fresh ? `<em class="u5-gain" style="animation-delay:-${Math.round(performance.now() - st.gain.at)}ms">+${st.gain.n}</em>` : '';
    const held = o.heldLabel ? `<div class="u5-kv"><span>${o.heldLabel}</span><b>${gain}${short(o.held)}</b></div>` : '';
    const daily = o.daily ? `<div class="u5-kv"><span>Today</span><b>${o.limit ? `${o.limit} left` : 'sold out'} · ${o.daily} a day</b></div>` : '';
    const cant = o.limit < 1 ? (o.locked ? 'Win North Gate Lv 1 first' : o.kind === 'goods' ? 'Your bag is full of these' : o.daily ? 'Sold out today' : 'You have it with all 5 stars') : '';
    return `${head}<p class="u5-mt ${o.kv ? 'm6-cx' : ''}">${esc(o.text)}</p>${o.P ? odds(o.P) : ''}${(o.kv || []).map(([a, b], i) => `<div class="u5-kv ${i === 1 ? 'm6-cx' : ''}"><span>${a}</span><b>${b}</b></div>`).join('')}${held}${daily}${o.kind === 'swap' ? this.m6Pay(o) : ''}<span class="u5-sp"></span>
      <div class="u5-step"><button data-mact="m6-n" data-d="-1" ${n <= 1 ? 'disabled' : ''} aria-label="One less">−</button><b>${n}</b><button data-mact="m6-n" data-d="1" ${n >= max ? 'disabled' : ''} aria-label="One more">+</button></div>
      ${fresh && !n ? `<button class="u5-b gift u5-go m6-ok" disabled>✓ ${st.gain.free ? 'It\'s yours' : `Bought ${st.gain.k}`}</button>`
    : `<button class="u5-b ${tone(o.cost)} u5-go" data-mact="m6-buy" ${max >= 1 && n ? '' : 'disabled'}>${cant || (max >= 1 && !n ? 'Choose how many' : `Buy ${n || 1} ${price(o.cost, n || 1)}`)}</button>`}${o.note ? `<span class="u5-mu u5-note">${o.note}</span>` : ''}`;
  },
  // (1.89) what a bundle of materials is paid with: shards, or one of the other three materials
  m6Pay(o) {
    return `<div class="m6-pay"><span>Pay with</span><span class="m6-ps">${['shards', ...MAT_KEYS].filter((k) => k !== o.id).map((k) => `<button class="${k === o.pay ? 'on' : ''}" data-mact="m6-pay" data-k="${k}" aria-pressed="${k === o.pay}" aria-label="${k === 'shards' ? 'Skyfall Shards' : MATERIALS[k].name}">${img(curIc(k))}<small>${short(have(k))}</small></button>`).join('')}</span></div>`;
  },
  // − and + (and holding them): only the panel is drawn again
  step6(d, k = 1) {
    const bag = this.screen === 'bag', st = bag ? this.b6 : this.m6, list = bag ? this.b6list : this.m6list;
    const o = list?.find((x) => x.key === st.pick[st.sec]);
    if (!o) return false;
    const max = bag ? o.max : this.m6Max(o), n = Math.max(1, Math.min(max || 1, st.n + d * k));
    if (n === st.n) return false;
    st.n = n;
    const pn = this.el.select.querySelector('.u5-pn');
    if (pn) pn.innerHTML = bag ? this.b6Panel(o) : this.m6Panel(o);
    return true;
  },
  // (1.69) bought: the offer's picture drops into "You have" (up to 5 of them), that number and the counter run to their
  // new values, and the button says what you bought for a moment. Only the pictures move: nothing else changes place.
  buyFx6(o, k, n0) {
    const pn = this.el.select.querySelector('.u5-pn'), box = pn?.querySelector('.u5-mpk, .u5-big'), pic = box?.firstElementChild, have = pn?.querySelector('.u5-kv b'), step = pn?.querySelector('.u5-step b');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    clearTimeout(this.buyT);
    this.buyT = setTimeout(() => { // the button is the Buy button again
      const x = this.screen === 'merchant' && this.m6.n === 0 && this.m6list?.find((y) => y.key === this.m6.pick[this.m6.sec]), p = this.el.select.querySelector('.u5-pn');
      if (x && p) p.innerHTML = this.m6Panel(x);
    }, BOUGHT_MS + 30);
    if (!pn || calm || !box?.animate) return;
    const run = (el, from, to, ms, text) => { // a number counts to its new value (from a moment later than the tap)
      if (!el || from === to) return;
      const t0 = performance.now(), draw = () => { if (!el.isConnected) return; const t = Math.min(1, (performance.now() - t0) / ms); text(Math.round(from + (to - from) * t)); if (t < 1) requestAnimationFrame(draw); };
      draw();
    };
    run(step, n0, 0, 320, (v) => { step.textContent = v; });
    pic?.animate([{ transform: 'none' }, { transform: 'scale(1.1)' }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
    if (!pic || !have || !o.heldLabel) return;
    const a = box.getBoundingClientRect(), b = have.getBoundingClientRect(), z = a.width / (box.offsetWidth || 1) || 1;
    const dx = (b.left + b.width / 2 - a.left - a.width / 2) / z, dy = (b.top + b.height / 2 - a.top - a.height / 2) / z, m = Math.min(5, k);
    for (let i = 0; i < m; i++) {
      const c = document.createElement('span');
      c.className = 'm6-fly';
      c.append(pic.cloneNode(true));
      box.append(c);
      c.animate([{ transform: 'none', opacity: 0.95 }, { transform: `translate(${dx * 0.35}px, ${dy * 0.2 - 10}px) scale(.8)`, opacity: 1, offset: 0.4 }, { transform: `translate(${dx}px, ${dy}px) scale(.22)`, opacity: 0.35 }],
        { duration: 460, delay: i * 80, easing: 'ease-in-out', fill: 'both' }).onfinish = () => {
        if (!c.isConnected) return;
        c.remove(); Audio.play('gem');
        have.animate([{ transform: 'none' }, { transform: 'scale(1.3)', color: '#8ef0a6' }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
      };
    }
  },
  // holding − or + counts on, faster and faster (then 10 at a time); the tap that ends a hold doesn't count again
  bindHold6() {
    if (this.hold6) return;
    this.hold6 = true;
    let t = null, held = false;
    const stop = () => { clearTimeout(t); t = null; };
    this.el.select.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('[data-mact="m6-n"]');
      stop(); held = false;
      if (!b || b.disabled) return;
      const d = +b.dataset.d;
      let wait = 380, reps = 0;
      const go = () => { held = true; reps++; if (!this.step6(d, reps > 25 ? 10 : 1)) { stop(); return; } Audio.play('click'); wait = Math.max(45, wait * 0.82); t = setTimeout(go, wait); };
      t = setTimeout(go, wait);
    });
    for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, stop, true);
    this.el.select.addEventListener('click', (e) => { if (held && e.target.closest('.u5-step')) { e.stopPropagation(); e.preventDefault(); } held = false; }, true);
  },
  // buys n of the offer in the panel: what was bought, or 0
  buy6(o, n) {
    switch (o.kind) {
      case 'free': return takeFreePack(o.id) ? 1 : 0;
      case 'pack': return buyPacks(o.id, n) ? n : 0;
      case 'goods': {
        const g = Meta.buildingLevel('merchant');
        let k = 0;
        while (k < n && Meta.itemCount(itemKey(o.id, g)) < STACK_MAX && Meta.pay(itemPrice(o.id, g, Meta.topTier()))) { Meta.addItem(o.id, g); k++; }
        return k;
      }
      case 'chest': return Chests.buy(o.id, n, o.land);
      case 'egg': {
        const mons = [];
        while (mons.length < n) { const m = this.buyEgg(o.id); if (!m) break; mons.push(m); }
        this.m6hatch = mons;
        return mons.length;
      }
      case 'gear': case 'set': {
        const lines = [];
        while (lines.length < n) { const l = o.kind === 'set' ? this.buySet(o.id, o.hero) : this.buyGear(o.id, o.hero); if (!l) break; lines.push(l); }
        if (lines.length) this.toast(`${Meta.heroName(o.hero)}: ${lines.slice(0, 3).join(' · ')}${lines.length > 3 ? ` · and ${lines.length - 3} more` : ''}`);
        return lines.length;
      }
      case 'swap': {
        const x = EXCHANGE.find((e) => e.mat === o.id);
        let k = 0;
        while (k < n && Meta.pay(o.cost)) { Meta.bankMats({ [x.mat]: x.n }); k++; }
        return k * x.n;
      }
    }
    return 0;
  },

  // ------------------------------------------------------------ the Bag (1.53: players see it as 👤 Player, the Bag and 📊 Stats together; the owner's ask)
  showBag() {
    const st = (this.b6 ||= { sec: 'wallet', pick: {}, n: 1 });
    if (!['wallet', 'packs', 'goods', 'stats', 'wardrobe'].includes(st.sec)) st.sec = 'wallet';
    if (st.sec === 'wardrobe') { this.wardrobePage(); return; } // (1.75) costumes (wardrobe_ui.js)
    if (st.sec === 'stats') { this.bagStats(); return; } // (1.53) Stats lives in the Bag
    const money = [
      { id: 'coins', ic: 'coin', name: 'Coins', n: Meta.coins, from: 'Monsters, treasure chests, coin piles, freeing, goals, Tower Defense', for: 'Buildings, training, gear, goods, Hearthvale Packs' },
      { id: 'shards', ic: 'shard', name: 'Skyfall Shards', short: 'Shards', n: Meta.shards, from: 'Achievements, bosses at gates Lv 2 and up, treasure chests, gifts', for: 'Gear, eggs, materials, treasure chests, Premium Packs, finishing builds at once' },
      { id: 'spirit', ic: 'spirit', name: 'Spirit Drops', n: Meta.spirit, from: 'Monsters your survivalmons defeat, hatching, freeing, evolving, cards, goals', for: 'The Spirit Shrine: upgrades and research' },
      { id: 'starseeds', ic: 'starseed', name: 'Starseeds', n: Meta.starseeds, from: 'Bosses in Infiniwild', for: 'Survivalmon levels 71 to 100' },
      ...MAT_KEYS.map((k) => ({ id: k, ic: MATERIALS[k].icon, name: MATERIALS[k].name, n: Meta.data.mats[k] || 0, from: 'Gathering in runs, bosses, chests, the Merchant', for: 'Buildings, tools, gear levels, some goods' })),
    ];
    const lists = {
      wallet: [...money.map((m) => ({ key: `w:${m.id}`, kind: 'money', pic: icon(m.ic, 3), name: m.name, short: m.short, n: m.n, from: m.from, for: m.for, shop: { coins: 'goods', shards: 'eggs' }[m.id] || (MAT_KEYS.includes(m.id) ? 'mats' : null) })),
        ...BASE_IDS.map((l) => ({ key: `c:${l}`, kind: 'mcoin', mon: true, pic: coinURL(l), name: `${SPECIES[l].name} coins`, short: SPECIES[l].name, n: Box.speciesCoins(l),
          from: `Freeing ${SPECIES[l].name}s and their breeds`, for: `${SPECIES[l].name} upgrades and stars at the Ranch` }))],
      packs: PACK_KINDS.filter((k) => packOpen(k) || packsHeld(k)).map((k) => ({ key: `p:${k}`, kind: 'pack', id: k, ph: packPicHTML(k), name: PACKS[k].name, short: PACKS[k].short, ser: PACKS[k].series, text: PACKS[k].text, P: PACKS[k], n: packsHeld(k), max: Math.min(100, packsHeld(k)) })),
      goods: Meta.bagList().map((x) => ({ key: `g:${x.id}:${x.g}`, kind: 'goods', pic: icon(x.item.icon, 3), name: x.item.name, short: itemName(x.id, x.g), grade: GRADES[x.g - 1], text: itemText(x.id, x.g), n: x.n })),
    };
    const list = lists[st.sec], o = list.find((x) => x.key === st.pick[st.sec]) || list.find((x) => x.n > 0) || list[0];
    st.pick[st.sec] = o?.key;
    this.b6list = list;
    const rail = this.bagRail(st.sec);
    const tile = (x) => `<button class="u5-of bg ${x.key === o?.key ? 'on' : ''} ${x.n ? '' : 'none'}" data-mact="m6-bpick" data-k="${x.key}" aria-label="${esc(x.name)}: ${x.n}"><span class="tp">${picOf(x)}</span><b>${esc(x.short || x.name)}</b><span class="cnt">${short(x.n)}</span></button>`;
    let mid, grid;
    if (st.sec === 'wallet') {
      mid = '<span class="u5-mu">coins, shards, Spirit Drops, materials and mon coins</span>';
      grid = `<div class="u5-g u5-og">${list.filter((x) => !x.mon).map(tile).join('')}<div class="u5-sh">Mon coins <span class="u5-mu">from freeing survivalmons</span></div>${list.filter((x) => x.mon).map(tile).join('')}</div>`;
    } else if (st.sec === 'packs') {
      mid = `<span class="u5-mu">${collection()}</span>`;
      const btile = (x) => `<button class="u5-of pk ${x.key === o?.key ? 'on' : ''} ${x.n ? '' : 'none'}" data-mact="m6-bpick" data-k="${x.key}" aria-label="${esc(x.name)}: ${x.n}"><span class="tp">${picOf(x)}</span><b>${esc(x.short)}</b><span class="cnt">×${x.n}</span></button>`;
      // (1.44) a row for each series, as at the Merchant
      const row = (ser) => { const r = list.filter((x) => x.ser === ser); return r.length ? `<div class="u5-sh">${SERIES[ser].name} cards</div>${r.map(btile).join('')}` : ''; };
      grid = `<div class="u5-g u5-og pk">${Object.keys(SERIES).map((k) => row(+k)).join('')}</div>`;
    } else {
      mid = `<span class="u5-mu">goods for runs · up to ${SHOP_CAP} of each a run</span>`;
      grid = list.length ? `<div class="u5-g u5-og">${list.map(tile).join('')}</div>` : '<p class="u5-none">No goods yet. The Merchant sells them.</p>';
    }
    this.page5('bag', { title: 'Player', mid, grid, panel: o ? this.b6Panel(o) : '<p class="u5-none">Nothing here yet.</p>', rail });
    this.el.select.querySelector('.u5-pn')?.classList.add('u5-mp');
    this.bindHold6();
  },
  // (1.42) the Bag's rail; (1.53) Stats at its foot
  bagRail(sec) {
    const goodsN = Meta.bagList().reduce((s, x) => s + x.n, 0), packN = packsHeldTotal();
    return `<nav class="u5-rail bs5-rail" aria-label="Player sections">${railBtn('m6-bsec', 'wallet', sec, img(icon('coin')), 'Wallet')}
      ${railBtn('m6-bsec', 'packs', sec, packPicHTML('basic', 'pk'), 'Packs', packN ? `<i class="u5-dot">${short(packN)}</i>` : '')}${railBtn('m6-bsec', 'goods', sec, img(icon('it_power')), 'Goods', goodsN ? `<i class="u5-dot n">${short(goodsN)}</i>` : '')}
      <span class="ws5-rl"></span>${railBtn('m6-bsec', 'stats', sec, img(icon('up_damage')), 'Stats')}${this.wardrobeRail(sec)}</nav>`;
  },
  // (1.53) 📊 Stats in the Bag: the hero's numbers in the middle (Hero, Team, Other at the top, every hero you have),
  // Power on the right; as your next run starts, with ▲ ▼ for what changed since you last looked (stats_ui.js)
  bagStats() {
    if (!this.stxHero || !Meta.isHeroUnlocked(this.stxHero)) this.stxHero = Meta.hero;
    const hero = this.stxHero, tab = this.stxTab || 'hero', ev = evalTown(hero), since = this.stxSince, P = powers(ev);
    const heroes = HEROES.filter((h) => Meta.isHeroUnlocked(h.id));
    const pick = heroes.length > 1 ? `<span class="bs5-hs">${heroes.map((h) => `<button class="${h.id === hero ? 'on' : ''}" data-act="stx-hero" data-h="${h.id}" aria-label="${esc(Meta.heroName(h.id))}" aria-pressed="${h.id === hero}"><img class="px" src="${artURL('hero', h.id) || iconURL('hero', h.id, 2)}" alt=""></button>`).join('')}</span>` : '';
    const seg = `<span class="st5-seg" role="tablist">${[['hero', 'Hero'], ['team', 'Team'], ['other', 'Other']].map(([id, n]) => `<button class="${tab === id ? 'on' : ''}" role="tab" aria-selected="${tab === id}" data-act="stx-tab" data-t="${id}">${n}</button>`).join('')}</span>`;
    const d = since && since.power !== P.total ? P.total - since.power : 0;
    const panel = `<div class="bs5-pw"><span class="u5-mu">Power</span><b>${P.total.toLocaleString()}</b>${d ? `<em class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d).toLocaleString()} since you last looked</em>` : ''}
        <div><span>Hero <b>${P.hero.toLocaleString()}</b></span><span>Team <b>${P.team.toLocaleString()}</b></span></div></div>
      <p class="bs5-note">The stats your next run starts with${since ? '. ▲ ▼ show what changed since you last looked' : ''}.</p>
      <p class="bs5-note">Tap <b>⚡ Power</b> at the top of any page to come straight here.</p>`;
    this.page5('bag', { title: 'Stats', mid: `<span class="u5-mu">${esc(Meta.heroName(hero))}</span>`, tools: pick + seg, rail: this.bagRail('stats'),
      grid: `<div class="u5-g bs5-g">${this.stxBodyHTML(ev, { hero, since, tab, town: true })}</div>`, panel });
  },
  // (1.53) a page drawn again as it was (✕ on Stats opened from ⚡ Power goes back there). (1.62 fix: it was called
  // reopen5 too, and as it is mixed in after MonsUI it replaced MonsUI.reopen5, so a card closed after Lock, Train, Add...)
  reopenPage5(screen) {
    const f = { vault: () => this.showVault(), training: () => this.renderTraining(), workshop: () => this.renderWorkshop(), merchant: () => this.showMerchant(), hatchery: () => this.showHatchery(), ranch: () => this.showRanch(), team: () => this.renderWild5(), watchtower: () => this.showWatchtower(), settings: () => this.showSettings(), rewards: () => this.showRewards() }[screen];
    this.statsBack = null;
    if (!f) return false;
    f();
    return true;
  },
  b6Panel(o) {
    const st = this.b6, shop = Meta.isUnlocked('merchant');
    const pic = o.kind === 'pack' ? `<span class="u5-mpk">${picOf(o)}</span>` : `<span class="u5-big">${picOf(o)}</span>`;
    if (o.kind === 'money' || o.kind === 'mcoin') {
      return `<div class="u5-mh">${pic}<div><div class="u5-mn">${esc(o.name)}</div><b class="u5-full">${o.n.toLocaleString('en-US')}</b></div></div>
        <div class="u5-ff"><span>From</span>${esc(o.from)}</div><div class="u5-ff"><span>For</span>${esc(o.for)}</div><span class="u5-sp"></span>
        ${o.shop && shop ? `<button class="u5-b gh u5-go sm" data-mact="m6-shop" data-s="${o.shop}">${o.shop === 'mats' ? 'Get or swap at the Merchant' : 'Spend at the Merchant'} ${sv('chev')}</button>` : ''}`;
    }
    if (o.kind === 'pack') {
      const n = (st.n = Math.max(1, Math.min(st.n, o.max || 1)));
      return `<div class="u5-mh">${pic}<div><div class="u5-mn">${esc(o.name)}</div></div></div><p class="u5-mt">${esc(o.text)}</p>${odds(o.P)}
        <div class="u5-kv"><span>You have</span><b>${o.n}</b></div><span class="u5-sp"></span>
        ${o.n ? `<div class="u5-step"><button data-mact="m6-n" data-d="-1" ${n <= 1 ? 'disabled' : ''} aria-label="One less">−</button><b>${n}</b><button data-mact="m6-n" data-d="1" ${n >= o.max ? 'disabled' : ''} aria-label="One more">+</button></div>
          <button class="u5-b open u5-go" data-mact="m6-open" data-p="${o.id}">Open ${n}</button>` : `<span class="u5-mu u5-note">None yet${shop ? ': the Merchant sells them' : ''}</span>`}
        ${shop ? `<button class="u5-b gh u5-go sm" data-mact="m6-shop" data-s="packs">${o.n ? 'Buy more' : 'Buy packs'} at the Merchant ${sv('chev')}</button>` : ''}`;
    }
    return `<div class="u5-mh">${pic}<div><div class="u5-mn">${esc(o.name)}</div><span class="u5-gr">Grade ${o.grade}</span></div></div><p class="u5-mt">${esc(o.text)}</p>
      <div class="u5-kv"><span>You have</span><b>${o.n}</b></div><div class="u5-kv"><span>Use in one run</span><b>up to ${SHOP_CAP}</b></div><span class="u5-sp"></span>
      <span class="u5-mu u5-note">Use it in a run: open the bag with B or the bag button under the map</span>
      ${shop ? `<button class="u5-b gh u5-go sm" data-mact="m6-shop" data-s="goods">Buy more at the Merchant ${sv('chev')}</button>` : ''}`;
  },

  merchAct(act, el) {
    switch (act) {
      case 'm6-sec': this.m6.sec = el.dataset.s; this.m6.n = 1; Audio.play('click'); this.showMerchant(); return true;
      case 'm6-pick': if (this.m6.pick[this.m6.sec] !== el.dataset.k || !this.m6.n) { this.m6.pick[this.m6.sec] = el.dataset.k; this.m6.n = 1; } this.showMerchant(); return true;
      case 'm6-n': this.step6(+el.dataset.d); return true;
      case 'm6-pay': if (this.m6.pay !== el.dataset.k || !this.m6.n) { this.m6.pay = el.dataset.k; this.m6.n = 1; Audio.play('click'); } this.showMerchant(); return true; // (1.89)
      case 'm6-hero': if (this.m6.gh !== el.dataset.h) { this.m6.gh = el.dataset.h; this.m6.n = 1; Audio.play('click'); } this.showMerchant(); return true;
      case 'm6-buy': {
        const st = this.m6, o = this.m6list?.find((x) => x.key === st.pick[st.sec]);
        if (!o || (!st.n && o.kind !== 'free')) return true;
        const n0 = st.n, got = this.buy6(o, o.kind === 'free' ? 1 : Math.min(st.n, this.m6Max(o)));
        if (!got) { this.toast('Not enough to pay for that.'); return true; }
        Audio.play(o.kind === 'egg' || o.kind === 'gear' || o.kind === 'set' || o.kind === 'free' ? 'chest' : 'coin');
        // n: how many more you have (a swap gives many materials each), k: how many you bought
        const k = o.kind === 'swap' ? got / EXCHANGE.find((e) => e.mat === o.id).n : got;
        st.gain = { key: o.kind === 'free' ? `p:${o.id}` : o.key, n: got, k, free: o.kind === 'free', at: performance.now() };
        st.n = 0;
        if (o.kind === 'free') st.pick.packs = `p:${o.id}`;
        this.showMerchant();
        if (o.kind === 'chest') { this.chestRoom({ shop: true, done: () => this.showMerchant() }); return true; }
        const mons = this.m6hatch;
        this.m6hatch = null;
        if (!mons?.length) this.buyFx6(this.m6list.find((x) => x.key === st.gain.key) || o, k, n0);
        if (mons?.length) this.showHatched(mons, () => this.showMerchant());
        return true;
      }
      case 'm6-bsec': if (el.dataset.s === 'stats' && this.b6.sec !== 'stats') this.stxBegin(); this.b6.sec = el.dataset.s; this.b6.n = 1; Audio.play('click'); this.showBag(); this.el.select.querySelector('.u5-g')?.scrollTo?.(0, 0); return true;
      case 'm6-bpick': if (this.b6.pick[this.b6.sec] !== el.dataset.k) { this.b6.pick[this.b6.sec] = el.dataset.k; this.b6.n = 1; } this.showBag(); return true;
      case 'm6-open': this.openFromBag(el.dataset.p, this.b6.n); return true;
      case 'm6-shop': this.m6 = { ...(this.m6 || { pick: {}, n: 1 }), sec: el.dataset.s, n: 1 }; this.showMerchant(); return true;
    }
    return false;
  },
};

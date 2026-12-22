// (1.75) Upgrading a building, one way for all of them (the owner's wish): the keeper's Upgrade button in the talk box
// (town_ui.js) opens this window. It shows the building now and after, what the next level brings, what it costs and how
// long it takes. The pages' own upgrade buttons are gone: bldLine() only says the level there. A locked slot (a nest, a
// training spot, a team spot) still opens the same window.
import { BUILDINGS, buildingCost, buildMins, fmtMins } from '../content/buildings.js';
import { NPCS } from '../content/npcs.js';
import { Meta } from '../systems/meta.js';
import { townLook } from '../content/town_looks.js';
import { SPR } from '../gfx/assets.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const upArrow = (s = 10) => `<svg viewBox="0 0 16 16" width="${s}" height="${s}" aria-hidden="true"><path d="M8 2 14 9H10v5H6V9H2z"/></svg>`;
export const countdown = (sec) => { const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), x = Math.floor(sec % 60), p = (n) => String(n).padStart(2, '0'); return h ? `${h}:${p(m)}:${p(x)}` : `${m}:${p(x)}`; };

// the building someone keeps, if it has levels (Mags keeps the Merchant's stall, the four guards the Gatehouse)
export function homeBuilding(npc) {
  const h = NPCS[npc]?.home, id = h === 'stall' ? 'merchant' : h;
  return BUILDINGS[id] ? id : null;
}
// who upgrades it, for the line on its page
const KEEPER = { training: 'Coach Hale', workshop: 'Tamsin', shrine: 'Keeper Sol', clinic: 'Doc Poppy', merchant: 'Mags', hatchery: 'Granny Wren', ranch: 'Dell', gate: 'Ollie' };
export const bldLine = (id, next) => `<div class="bld-line"><b>${esc(BUILDINGS[id].name)} Lv ${Meta.buildingLevel(id)}</b><span>${next}</span><span>Talk to ${KEEPER[id]} to upgrade</span></div>`;

// a building's picture at a level, as an image address
const pics = new Map();
export function buildingPic(id, L) {
  const s = SPR[townLook(id, L)];
  if (!s) return '';
  const f = s.frames[0];
  if (!pics.has(f)) {
    let c = f;
    if (!c.toDataURL) { c = document.createElement('canvas'); c.width = f.width; c.height = f.height; c.getContext('2d').drawImage(f, 0, 0); }
    pics.set(f, c.toDataURL());
  }
  return pics.get(f);
}

// chips: the cost as chips; shard: the shard icon; hammer: the hammer's picture (from shop_ui.js)
export function buildWindow(id, { chips, shard, hammer }) {
  const b = BUILDINGS[id], L = Meta.buildingLevel(id), c = buildingCost(id, L), job = Meta.building(id), to = job?.to || (c ? L + 1 : null);
  const now = buildingPic(id, L), next = to ? buildingPic(id, to) : '';
  const fig = (src, lv, cls) => `<figure class="${cls}">${src ? `<img class="px" src="${src}" alt="">` : ''}<figcaption>Lv ${lv}</figcaption></figure>`;
  const pic = `<div class="bw-pics">${fig(now, L, 'on')}${to ? `<i class="bw-ar" aria-hidden="true">${upArrow(18)}</i>${fig(next, to, 'nx')}` : ''}</div>`;
  const gets = `<dl class="bw-gets"><div><dt>Now</dt><dd>${esc(b.levelText(L))}</dd></div>${to ? `<div class="nx"><dt>Lv ${to}</dt><dd>${esc(b.levelText(to))}</dd></div>` : ''}</dl>`;
  let foot;
  if (job) {
    const rush = Meta.rushCost(id);
    foot = `<div class="bw-foot"><span class="bw-time"><img class="px inline-ic" src="${hammer}" alt=""> <b data-until="${job.done}">${countdown(Math.max(0, (job.done - Date.now()) / 1000))}</b> left. It builds while you play or rest.</span>
      <button class="btn small rush-btn" data-mact="bld-rush" data-b="${id}" ${Meta.shards >= rush ? '' : 'disabled'}>Finish now ${shard}${rush}</button></div>`;
  } else if (c) {
    const can = Meta.canAfford(c);
    foot = `<div class="bw-foot"><span class="bw-cost"><span class="costs">${chips(c)}</span><span class="bw-time">Builds in ${fmtMins(buildMins(L))}</span></span>
      <button class="btn small bw-go" data-mact="bld-up" data-b="${id}" ${can ? '' : 'disabled'}>${can ? 'Upgrade' : 'Not enough yet'}</button></div>`;
  } else foot = '<div class="bw-foot"><span class="bw-top">This is the top level.</span></div>';
  return `<div class="bw">${pic}<div class="bw-main">${gets}${foot}</div></div>`;
}

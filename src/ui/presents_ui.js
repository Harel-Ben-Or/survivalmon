// (1.76) Opening the day's present under the big tree (systems/presents.js), mixed into UI: the present shakes, then shows what is
// in it. A chest opens in the chest room and an egg hatches, both the way they always do. Taps: data-mact="xp-..." (mons_ui.js).
import { iconURL, SPR } from '../gfx/assets.js';
import { eggURL } from '../gfx/eggs.js';
import { chestHTML } from '../gfx/chestart.js';
import { Presents } from '../systems/presents.js';
import { SPECIES } from '../content/species.js';
import { Meta } from '../systems/meta.js';
import { Audio } from '../core/audio.js';
import { xBtn } from './xbtn.js';
import { heroLookURL } from '../gfx/art.js';
import { HEROES } from '../content/heroes.js';
import { CHESTS } from '../content/chests.js';
import { CHRISTMAS_GIFT } from '../content/costumes.js';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const big = (s) => s[0].toUpperCase() + s.slice(1);
let wrapped = '';
const giftPic = () => (wrapped ||= SPR.xpresent?.frames[0].toDataURL() || ''); // (the picture from the Christmas sheet)

export const PresentsUI = {
  openPresent() {
    const T = Presents.open();
    if (!T) return;
    const g = this.g, date = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric' }), r = T.r, next = Presents.tomorrow(T);
    this.prompt(null);
    this.present = T;
    g.modal = 'present';
    const H = Math.round(Math.max(74, Math.min(126, innerHeight / ((g.uiK || 1) * (g.textK || 1)) - 184))); // (the picture gives way on a small phone with big text)
    const pics = [T.chest && chestHTML(T.chest, Math.round(H * 0.88)), T.mon && `<img class="px" src="${eggURL(T.mon.species, 4)}" alt="">`, r.shards && `<img class="px" src="${iconURL('icon', 'shard', 6)}" alt="">`, r.spirit && `<img class="px" src="${iconURL('icon', 'spirit', 6)}" alt="">`].filter(Boolean);
    const go = T.chest ? 'Open the chest' : T.mon ? 'Hatch the egg' : 'Great!';
    // every line keeps its height from the start: only the picture, the words and the button come in
    const draw = (open) => {
      this.openModal(`<div class="modal-box panel xp-box">${xBtn('data-mact="xp-close"')}
        <h2>Your present for ${date}</h2>
        <div class="xp-pic" style="--h:${H}px">${open ? pics.map((p) => `<span class="xp-in">${p}</span>`).join('') : `<span class="ch-shake"><img class="px xp-gift" src="${giftPic()}" alt=""></span>`}</div>
        <p class="xp-what">${open ? big(Presents.say(r)) : '&nbsp;'}</p>
        <div class="xp-b">${open ? `<button class="btn" data-mact="xp-go">${go} <span class="key">E</span></button>` : ''}</div>
        <p class="xp-next">${open ? (next ? `Tomorrow: ${Presents.say(next)}` : 'That was the last one this Christmas') : '&nbsp;'}</p></div>`);
      this.modalKind = 'present';
      this.presentShow = open ? null : show;
    };
    const show = () => { if (this.present !== T || this.modalKind !== 'present' || !this.presentShow) return; draw(true); Audio.play(r.chest ? 'chest' : 'coin'); Audio.play('levelup'); };
    draw(false);
    Audio.play('open');
    if (calm()) show(); else setTimeout(show, 850);
  },
  // (1.79) The big Christmas present: the whole screen, like the welcome gift (luck_ui.js). It shakes until you open it, and only
  // then is it yours; closed again without a look it is there the next time.
  openBigPresent() {
    const g = this.g;
    this.toggleTDrop?.(false); this.prompt(null);
    g.modal = 'bigpresent'; this.big1 = null;
    heroLookURL(Meta.hero, Meta.gender, CHRISTMAS_GIFT); // (its picture is on its way while the present shakes)
    this.openModal(`<div class="luck-pop bp" role="dialog" aria-label="A big Christmas present">
      <div class="luck-gift"><i class="luck-rays"></i><i class="luck-sp a"></i><i class="luck-sp b"></i><i class="luck-sp c"></i><i class="luck-sp d"></i><img class="px" src="${giftPic() || 'assets/sprites/story/luckgift.png'}" alt=""></div>
      <div class="luck-t">Merry Christmas!</div>
      <p class="luck-p">There is a <em>big present</em> here with your name on it.</p>
      <button class="luck-go" data-mact="xp-bopen">Open it!</button></div>`);
    this.el.modal.classList.add('luck-modal');
    this.modalKind = 'bigpresent';
    Audio.play('chest');
  },
  showBigPresent() {
    const T = (this.big1 ||= Presents.openBig());
    if (!T) { this.closeBigPresent(false); return; }
    const all = HEROES.filter((h) => h.id === 'rowan' || Meta.isHeroUnlocked(h.id)).map((h) => h.id), on = all.every((h) => Meta.costumeOn(h) === CHRISTMAS_GIFT);
    const card = (pic, name, line, foot = '') => `<div class="bp-c"><span class="bp-p">${pic}</span><b>${name}</b><small>${line}</small>${foot}</div>`;
    this.openModal(`<div class="luck-pop bp bp-open" role="dialog" aria-label="Your big Christmas present">
      <div class="luck-t">Your big present</div>
      <div class="bp-r">${card('<img class="px bp-hero" alt="">', 'Santa costumes', all.length > 1 ? 'For you and all your friends' : 'For you, and for every friend who joins you', `<button class="bp-on${on ? ' is' : ''}" data-mact="xp-bwear" aria-pressed="${on}">${on ? '✓ On' : 'Put on'}</button>`)}
        ${card('<img class="px" src="assets/sprites/story/luckgift.png" alt="">', 'Christmas Luck', `Wild survivalmons appear <em>twice as often</em> for ${T.luck} hours`)}
        ${card(chestHTML(T.chest, 62), `${CHESTS[T.chest.t].name} chest`, 'From the snowy Windy Highlands')}
        ${card(`<img class="px" src="${iconURL('icon', 'shard', 5)}" alt="">`, T.shards.toLocaleString('en-US'), 'Skyfall Shards')}</div>
      <p class="bp-n">And every day until January 6 there's a new present under the big tree.</p>
      <div class="bp-b"><button class="luck-go" data-mact="xp-bgo">Open the chest</button><button class="bp-later" data-mact="xp-bclose">Later</button></div></div>`);
    this.el.modal.classList.add('luck-modal');
    this.modalKind = 'bigpresent';
    heroLookURL(Meta.hero, Meta.gender, CHRISTMAS_GIFT).then((u) => { const im = this.el.modal.querySelector('.bp-hero'); if (im && u) im.src = u; });
  },
  // a chest left closed waits in the Treasure Vault
  closeBigPresent(go) {
    const g = this.g, T = this.big1;
    this.big1 = null;
    this.closeModal(); g.modal = null;
    if (!T) return;
    Meta.unlock('vault');
    if (!go) return;
    g.modal = 'chestroom';
    this.chestRoom({ from: 'present', done: () => { g.modal = null; } });
    if (!this.guide) this.openChest();
  },
  // ✕ or the button. Everything is yours already: a chest left closed waits in the Treasure Vault, an egg has hatched
  closePresent(go) {
    const T = this.present, g = this.g, town = () => { g.syncTownPets?.(); g.fillTownRanch?.(); };
    this.present = this.presentShow = null;
    this.closeModal();
    g.modal = null;
    if (go && T?.chest) {
      g.modal = 'chestroom';
      this.chestRoom({ from: 'present', done: () => { g.modal = null; } });
      if (!this.guide) this.openChest(); // (a new player reads Moss's words about chests first)
    } else if (go && T?.mon) this.showHatched([T.mon], town);
    else { if (T?.chest) Meta.unlock('vault'); if (T?.mon) { this.toast(`${SPECIES[T.mon.species].name} hatched`); town(); } }
  },
  presentAct(act) {
    if (act === 'xp-go') { Audio.play('click'); this.closePresent(true); return true; }
    if (act === 'xp-close') { Audio.play('click'); this.closePresent(false); return true; }
    if (act === 'xp-bopen') { this.showBigPresent(); Audio.play('open'); Audio.play('levelup'); return true; }
    if (act === 'xp-bgo' || act === 'xp-bclose') { Audio.play('click'); this.closeBigPresent(act === 'xp-bgo'); return true; }
    if (act === 'xp-bwear') { // all your heroes at once, on or off again (one by one in the Wardrobe)
      const all = HEROES.filter((h) => h.id === 'rowan' || Meta.isHeroUnlocked(h.id)).map((h) => h.id), on = all.every((h) => Meta.costumeOn(h) === CHRISTMAS_GIFT);
      for (const h of all) Meta.wearCostume(h, on ? null : CHRISTMAS_GIFT);
      const b = this.el.modal.querySelector('.bp-on');
      if (b) { b.classList.toggle('is', !on); b.textContent = on ? 'Put on' : '✓ On'; b.setAttribute('aria-pressed', String(!on)); }
      Audio.play(on ? 'click' : 'levelup');
      this.g.dressHeroes();
      return true;
    }
    return false;
  },
  // true: the key was for the present's window
  presentKey(e) {
    if (this.modalKind === 'bigpresent') {
      const k = e.code, yes = k === 'KeyE' || k === 'Enter' || k === 'NumpadEnter' || k === 'Space';
      if (yes) { e.preventDefault(); this.presentAct(this.big1 ? 'xp-bgo' : 'xp-bopen'); } else if (k === 'Escape' && this.big1) this.presentAct('xp-bclose');
      return true;
    }
    if (this.modalKind !== 'present') return false;
    const k = e.code;
    if (k === 'KeyE' || k === 'Enter' || k === 'NumpadEnter' || k === 'Space') { e.preventDefault(); if (this.presentShow) this.presentShow(); else this.closePresent(true); } else if (k === 'Escape') this.closePresent(false);
    return true;
  },
};

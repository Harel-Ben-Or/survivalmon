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
    return false;
  },
  // true: the key was for the present's window
  presentKey(e) {
    if (this.modalKind !== 'present') return false;
    const k = e.code;
    if (k === 'KeyE' || k === 'Enter' || k === 'NumpadEnter' || k === 'Space') { e.preventDefault(); if (this.presentShow) this.presentShow(); else this.closePresent(true); } else if (k === 'Escape') this.closePresent(false);
    return true;
  },
};

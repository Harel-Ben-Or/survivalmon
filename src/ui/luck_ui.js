// (1.65) Beginner's Luck, the welcome gift, mixed into UI. Right after a new player's first talks in town (the townsfolk
// at the gate, then Moss's town tip) a gift box pops up over the town: for 24 real hours wild survivalmons appear twice
// as often (Meta.luckMult, used by the Director). Players from before 1.65 get it once too, the next time they are in
// town, as a Lucky Day. Its button only closes it. A small chip counts the hours down, under
// the black bar in town and at the top of the screen in a run, and one line says when the gift is over.
import { Meta, LUCK_TIME } from '../systems/meta.js';
import { Audio } from '../core/audio.js';
import { Analytics } from '../systems/analytics.js';

const GIFT = 'assets/sprites/story/luckgift.png';
const two = (n) => String(n).padStart(2, '0');
// "23:56:12"
export const luckClock = (ms) => { const s = Math.ceil(ms / 1000); return `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`; };

export const LuckUI = {
  // The gift is on its way (town_ui storyBeats, or Meta.migrate) and nothing else is talking: Moss's town tip comes first
  luckReady() {
    return Meta.data.luck === 'wait' && !this.guide && !this.guideQ?.length && !this.arriving;
  },
  showLuck() {
    const g = this.g, name = Meta.luckName(), old = Meta.data.luckOld;
    Meta.data.luck = Date.now(); Meta.save(); // the 24 hours begin now
    this.toggleTDrop?.(false);
    g.modal = 'luck';
    this.openModal(`<div class="luck-pop" role="dialog" aria-label="${name}">
      <div class="luck-gift"><i class="luck-rays"></i><i class="luck-sp a"></i><i class="luck-sp b"></i><i class="luck-sp c"></i><i class="luck-sp d"></i><img class="px" src="${GIFT}" alt=""></div>
      <div class="luck-t">${name}!</div>
      <p class="luck-p">${old ? 'A gift for you: for the next' : 'A welcome gift: for your first'} <em>24 hours</em>, wild survivalmons appear <em>twice as often</em>.</p>
      <button class="luck-go" data-act="luck-go">${old ? 'Go on a run!' : 'Go to the wild'}</button>
      <small class="luck-left">⏳ <span class="luck-n">${luckClock(LUCK_TIME)}</span> left</small>
    </div>`);
    this.el.modal.classList.add('luck-modal');
    this.modalKind = 'luck';
    Audio.play('chest');
    Analytics.track('luck_gift');
  },
  closeLuck() {
    if (this.modalKind !== 'luck') return;
    this.closeModal(); this.g.modal = null;
  },
  luckInfo() {
    const m = Math.ceil(Meta.luckLeft() / 60000);
    if (m > 0) this.toast(`${Meta.luckName()}: wild survivalmons appear twice as often for ${m >= 60 ? `${Math.floor(m / 60)} h ` : ''}${m % 60} m more.`);
  },
  luckChip: (cls) => `<button class="${cls}" data-act="luck-info" aria-label="${Meta.luckName()}" hidden><img src="${GIFT}" alt=""><b>Lucky</b><span class="luck-n"></span></button>`,
  // Every frame (UI.tick), drawn again when the second changes
  tickLuck() {
    if (typeof Meta.data.luck !== 'number' && !Meta.data.xmasLuck) return;
    const left = Meta.luckLeft(), g = this.g, txt = left > 0 ? luckClock(left) : '';
    const chip = this.el.hud.querySelector('.luck-chip');
    if (txt !== this.luckTxt || (chip && chip.hidden === left > 0)) {
      this.luckTxt = txt;
      if (chip) chip.hidden = !txt;
      for (const el of [chip, this.modalKind === 'luck' ? this.el.modal : null]) { const n = el?.querySelector('.luck-n'); if (n && txt) n.textContent = txt; }
    }
    if (left > 0 || (g.mode !== 'town' && g.mode !== 'world') || g.modal || g.scene) return;
    const line = `Your ${Meta.data.xmasLuck ? 'Christmas Luck' : Meta.luckName()} is over: wild survivalmons appear as often as usual now.`;
    if (Meta.data.luck !== 'wait') Meta.data.luck = 'over';
    delete Meta.data.xmasLuck; Meta.save();
    if (g.mode === 'world') g.feed(line, '#ffe9a0'); else this.toast(line);
  },
};

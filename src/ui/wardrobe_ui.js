// (1.75) The Wardrobe, a part of the Player page (Menu, Player): costumes your heroes put on over their gear, only for looks
// (content/costumes.js). At the left the hero in the look you tapped, walking round; every hero you have in a row; the looks as
// cards. A tap on a card only shows it, the buttons at the right put it on. Mixed into UI.
import { heroLookArt, heroLookURL, artURL } from '../gfx/art.js';
import { iconURL } from '../gfx/assets.js';
import { HEROES } from '../content/heroes.js';
import { HERO_SETS } from '../content/gear.js';
import { COSTUMES, costume } from '../content/costumes.js';
import { Meta } from '../systems/meta.js';
import { Audio } from '../core/audio.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mine = () => HEROES.filter((h) => h.id === 'rowan' || Meta.isHeroUnlocked(h.id)).map((h) => h.id);
const gearLook = (hero) => { const s = Meta.fullSet(hero); return s && s !== HERO_SETS[hero][0] ? s : null; }; // (a hero's first set is their usual look)
const ROUND = ['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west'];

export const WardrobeUI = {
  wardrobeRail(sec) {
    const C = Meta.data.costumes;
    if (!C?.own?.length) return '';
    return `<button class="${sec === 'wardrobe' ? 'on' : ''}" data-mact="m6-bsec" data-s="wardrobe" aria-pressed="${sec === 'wardrobe'}"><img class="px" src="${iconURL('icon', 'gear_ranger_armor', 2)}" alt=""><span>Wardrobe</span>${C.fresh ? '<i class="u5-dot">1</i>' : ''}</button>`;
  },
  wardrobePage() {
    const heroes = mine();
    if (!heroes.includes(this.wdHero)) { this.wdHero = heroes.includes(Meta.hero) ? Meta.hero : heroes[0]; this.wdPick = null; }
    const hero = this.wdHero, on = Meta.costumeOn(hero), pick = this.wdPick || on || 'none', c = costume(pick), name = esc(Meta.heroName(hero));
    if (Meta.data.costumes?.fresh) { Meta.data.costumes.fresh = 0; Meta.save(); }
    const rail = this.bagRail('wardrobe'), worn = (id) => (id === 'none' ? !on : on === id);
    const hs = heroes.map((h) => `<button class="${h === hero ? 'on' : ''}" data-mact="wd-hero" data-h="${h}" aria-label="${esc(Meta.heroName(h))}" aria-pressed="${h === hero}"><img class="px" src="${artURL('hero', h) || iconURL('hero', h, 2)}" alt="">${h === hero ? `<span>${name}</span>` : ''}</button>`).join('');
    const card = (id, title, sub) => `<button class="wd-c${pick === id ? ' on' : ''}" data-mact="wd-pick" data-c="${id}" aria-pressed="${pick === id}">${worn(id) ? '<span class="ok" title="On now">✓</span>' : ''}<img class="px" data-look="${id}" alt=""><span>${title}</span><small>${sub}</small></button>`;
    const cards = card('none', 'No costume', "your gear's look") + COSTUMES.filter((x) => Meta.ownsCostume(x.id)).map((x) => card(x.id, esc(x.name), esc(x.kind.replace(' costume', '')))).join('');
    const grid = `<div class="wd-a"><div class="wd-st"${c?.stage ? ` style="background-image:url(${c.stage})"` : ''}><canvas class="wd-cv" width="96" height="96" aria-label="${name}"></canvas></div>
      <div class="wd-r"><div class="wd-hs" role="group" aria-label="Heroes">${hs}</div><div class="wd-cs">${cards}</div></div></div>`;
    const all = c && heroes.length > 1 && heroes.some((h) => Meta.costumeOn(h) !== pick), off = !c && heroes.some((h) => Meta.costumeOn(h));
    // two buttons at the foot, always in the same places
    const one = c ? (worn(pick) ? '<button class="u5-b wd-b" data-mact="wd-wear" data-c="none">Take off</button>' : `<button class="u5-b y wd-b" data-mact="wd-wear" data-c="${pick}">Put on</button>`)
      : on ? '<button class="u5-b y wd-b" data-mact="wd-wear" data-c="none">Take the costume off</button>' : '<span class="wd-now">✓ On now</span>';
    const two = all ? `<button class="u5-b${worn(pick) ? ' y' : ''} wd-b" data-mact="wd-all" data-c="${pick}">Put on every hero</button>` : off && heroes.length > 1 ? '<button class="u5-b wd-b" data-mact="wd-all" data-c="none">Take off every costume</button>' : `<span class="wd-now">${c && worn(pick) && heroes.length > 1 ? '✓ On every hero' : ''}</span>`;
    const panel = `<div class="u5-mh"><span class="u5-big" style="--tc:${c ? '#e8483f' : '#58a06a'}"><img class="px" data-look="${pick}" alt=""></span><div><div class="u5-mn">${c ? esc(c.name) : 'No costume'}</div><span class="u5-mu">${c ? esc(c.kind) : name}</span></div></div>
      <p class="wd-p">${c ? esc(c.text) : `${name} looks like the gear they have on.`}</p>
      ${c ? '<div class="wd-l"><i>✓</i><span>Goes over your gear</span></div><div class="wd-l"><i>✓</i><span>Only for looks: stats and set effects stay the same</span></div>' : ''}<span class="u5-sp"></span><div class="wd-go">${one}${two}</div>`;
    this.page5('bag', { title: 'Wardrobe', mid: '<span class="u5-mu">costumes for your heroes, only for looks</span>', grid, panel, rail });
    this.el.select.querySelector('.u5-pn')?.classList.add('u5-mp');
    for (const im of this.el.select.querySelectorAll('[data-look]')) heroLookURL(hero, Meta.gender, im.dataset.look === 'none' ? gearLook(hero) : im.dataset.look).then((u) => { if (u) im.src = u; });
    this.wardrobeWalk(hero, c ? pick : gearLook(hero));
  },
  // the hero on the stage walks and turns round, as they look in the game
  wardrobeWalk(hero, look) {
    const cv = this.el.select.querySelector('.wd-cv'), id = (this.wdRun = (this.wdRun || 0) + 1), t0 = this.wdSame === `${hero}` ? this.wdT0 : performance.now();
    this.wdSame = `${hero}`; this.wdT0 = t0; // (another costume on the same hero: the walk goes on)
    heroLookArt(hero, Meta.gender, look).then((art) => {
      const g = cv?.getContext('2d');
      const step = () => {
        if (id !== this.wdRun || !cv.isConnected) return;
        const t = (performance.now() - t0) / 1000, d = ROUND[Math.floor(t / 1.5) % 8], fr = art.walk?.[d], f = fr?.length ? fr[Math.floor(t * 8) % fr.length] : art.dirs[d];
        g.clearRect(0, 0, 96, 96);
        if (f) g.drawImage(f, Math.round((96 - f.width) / 2), Math.round((96 - f.height) / 2));
        requestAnimationFrame(step);
      };
      if (g && art) step();
    });
  },
  wardrobeAct(act, el) {
    switch (act) {
      case 'wd-hero': this.wdHero = el.dataset.h; this.wdPick = null; Audio.play('click'); this.wardrobePage(); return true;
      case 'wd-pick': this.wdPick = el.dataset.c; Audio.play('click'); this.wardrobePage(); return true;
      case 'wd-wear': case 'wd-all': {
        const id = el.dataset.c === 'none' ? null : el.dataset.c;
        for (const h of act === 'wd-all' ? mine() : [this.wdHero]) Meta.wearCostume(h, id);
        this.wdPick = null;
        Audio.play(id ? 'levelup' : 'click');
        this.wardrobePage();
        this.g.dressHeroes().then(() => { if (this.screen === 'bag' && this.b6?.sec === 'wardrobe') this.wardrobePage(); }); // (the small pictures of the heroes, once the new look is in)
        return true;
      }
    }
    return false;
  },
};

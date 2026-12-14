// (1.30) The 🎁 Rewards window, mixed into UI: the login calendar, daily and weekly missions and the big
// gifts (systems/daily.js). It opens only from its town button, which glows with how many prizes wait:
// no pop-up of its own. Claiming shows what you got inside the window; card packs then open like bought ones.
import { iconURL } from '../gfx/assets.js';
import { packPicHTML } from '../systems/cardpacks.js';
import { artURL } from '../gfx/art.js';
import { Daily, LOGIN, BIG_DAYS, DAILY_REW, DAILY_BONUS, WEEKLY_REW, WEEKLY_BONUS, untilTomorrow, untilMonday } from '../systems/daily.js';
import { TIERS as GEAR_TIERS } from '../content/gear.js';
import { Audio } from '../core/audio.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const icon = (id, s = 2) => iconURL('icon', id, s);
// (1.44) the pack pictures are one sheet (packPicHTML)
const TABS = [
  { id: 'login', name: 'Login' },
  { id: 'daily', name: 'Daily' },
  { id: 'weekly', name: 'Weekly' },
  { id: 'big', name: 'Big gifts' },
];
// "5 h 12 m" / "3 days"
const left = (s) => (s >= 2 * 86400 ? `${Math.floor(s / 86400)} days` : s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} m` : `${Math.max(1, Math.ceil(s / 60))} m`);
const num = (have, m) => (m.unit === 'play' ? `${Math.floor(have / 60)}/${Math.floor(m.need / 60)} min` : `${have.toLocaleString()}/${m.need.toLocaleString()}`);

// a prize's picture: a currency icon, a gear piece (in its tier's colour) or a card pack
function partPic(p) {
  if (p.pack) return packPicHTML(p.pack, 'rw-pack');
  if (p.gear) { const ic = p.ic || Daily.gearIconFor(p.gear); return `<i class="rw-gear" style="--tc:${GEAR_TIERS[p.gear].color}">${ic ? `<img class="px" src="${icon(ic, 3)}" alt="">` : ''}</i>`; }
  if (p.mon) return `<img class="px rw-mon" src="${artURL('creature', p.mon)}" alt="">`; // (1.31) a survivalmon that hatched from a prize egg
  return p.ic ? `<img class="px" src="${icon(p.ic, 2)}" alt="">` : '';
}
// reward chips, like the Goals window's
const chips = (r) => Daily.prizeParts(r).map((p) => `<span class="g-rew rw-chip ${p.gear ? `g-${p.gear}` : ''}">${partPic(p)}${esc(p.n)}${['shard', 'coin', 'spirit'].includes(p.ic) ? '' : ` <small>${esc(p.name)}</small>`}</span>`).join('');

export const RewardsUI = {
  openRewards(tab) {
    this.g.modal = 'rewards';
    this.prompt?.(null);
    if (tab) this.rwTab = tab;
    if (!this.rwTab) this.rwTab = Daily.loginReady() ? 'login' : this.rwFirstReady() || 'login';
    this.openModal(`<div class="modal-box panel goals-box rw-box">
        <div class="ms-bar"><h2>🎁 Rewards</h2><button class="btn small secondary ms-x" data-act="close" aria-label="Close">✕</button></div>
        <div class="rank-tabs rw-tabs"></div>
        <div class="rw-body"></div>
      </div>`);
    this.modalKind = 'rewards';
    this.renderRewards();
  },
  // the first tab with something to claim
  rwFirstReady() {
    const n = this.rwCounts();
    return TABS.find((t) => n[t.id] > 0)?.id || null;
  },
  rwCounts() {
    const m = (k) => Daily.missions(k).filter((r) => r.done && !r.claimed).length + (Daily.bonusReady(k) ? 1 : 0);
    return { login: Daily.loginReady() ? 1 : 0, daily: m('d'), weekly: m('w'), big: Daily.giftList().filter((g) => !Daily.giftClaimed(g) && Daily.giftDone(g)).length };
  },
  renderRewards() {
    const box = this.el.modal.querySelector('.rw-box');
    if (!box) return;
    const n = this.rwCounts();
    box.querySelector('.rw-tabs').innerHTML = TABS.map((t) => `<button class="btn small ${this.rwTab === t.id ? '' : 'secondary'}" data-act="rw-tab" data-t="${t.id}">${t.name}${n[t.id] ? `<b class="rw-n">${n[t.id]}</b>` : ''}</button>`).join('');
    const body = box.querySelector('.rw-body');
    if (this.rwGot) { body.innerHTML = this.rwRevealHTML(); return; }
    body.innerHTML = this.rwTab === 'daily' ? this.rwMissionsHTML('d') : this.rwTab === 'weekly' ? this.rwMissionsHTML('w') : this.rwTab === 'big' ? this.rwBigHTML() : this.rwLoginHTML();
  },

  // ---------------------------------------------------------------- login calendar
  rwLoginHTML() {
    const ready = Daily.loginReady(), day = Daily.loginDay(), round = Daily.loginRound();
    const tile = (r, i) => {
      const d = i + 1, big = BIG_DAYS.includes(d), parts = Daily.prizeParts(r), main = parts.find((p) => p.gear) || parts.find((p) => p.pack) || parts[0];
      const got = d < day || (d === day && !ready), now = d === day && ready;
      return `<div class="rw-day ${big ? 'big' : ''} ${got ? 'got' : ''} ${now ? 'now' : ''}" ${now ? 'data-act="rw-login" role="button"' : ''} title="${esc(parts.map((p) => `${p.n} ${p.name}`).join(', '))}">
        <span class="rw-d">${big ? '★ ' : ''}Day ${d}</span><span class="rw-pic">${partPic(main)}</span><span class="rw-amt">${main.gear ? `${main.n > 1 ? `${main.n}× ` : ''}${GEAR_TIERS[main.gear].name}` : esc(main.n)}</span>
        ${parts.length > 1 ? `<span class="rw-plus">+${parts.filter((p) => p !== main).map((p) => esc(p.n)).join(' +')}</span>` : ''}
        ${got ? '<b class="rw-tick">✓</b>' : ''}</div>`;
    };
    const today = LOGIN[day - 1];
    return `<div class="rw-head"><b>${ready ? `Day ${day} is ready to claim!` : `Day ${day} claimed. Come back tomorrow for day ${(day % LOGIN.length) + 1}.`}</b><small>${round > 1 ? `Round ${round} · ` : ''}${ready ? '' : `Next prize in ${left(untilTomorrow())}`}</small></div>
      ${ready ? `<div class="rw-claim"><span class="rw-today">${chips(today)}</span><button class="btn small" data-act="rw-login">Claim day ${day}</button></div>` : ''}
      <div class="rw-cal">${LOGIN.map(tile).join('')}</div>
      <p class="small goals-note">Open the game on a new day to claim the next prize. Missing a day loses nothing: the calendar waits for you. Days 7, 14, 21 and 28 give Legendary gear, and day 28 a Mythic piece${Daily.infiniOpen() ? '' : ' (two Legendary pieces until Infiniwild opens)'}.</p>`;
  },

  // ---------------------------------------------------------------- missions
  rwMissionsHTML(kind) {
    const rows = Daily.missions(kind), d = kind === 'd', rew = d ? DAILY_REW : WEEKLY_REW, bonus = d ? DAILY_BONUS : WEEKLY_BONUS;
    const row = ({ m, have, done, claimed }) => `<div class="goal ${done ? 'done' : ''} ${claimed ? 'claimed' : ''}">
        <span class="goal-n">${claimed ? '✓' : d ? '☀' : '★'}</span>
        <div class="goal-mid"><b>${esc(m.text)}</b><div class="goal-bar"><i style="width:${Math.round((have / m.need) * 100)}%"></i></div></div>
        <span class="goal-rews">${chips(rew)}</span>
        <span class="goal-end">${claimed ? '<span class="goal-p">Claimed</span>' : done ? `<button class="btn small" data-act="rw-mission" data-k="${kind}" data-id="${m.id}">Claim</button>` : `<span class="goal-p">${num(have, m)}</span>`}</span>
      </div>`;
    const bReady = Daily.bonusReady(kind), bGot = Daily.bonusClaimed(kind), nDone = rows.filter((r) => r.claimed).length;
    return `<div class="rw-head"><b>${d ? "Today's missions" : "This week's missions"}</b><small>New ones in ${left(d ? untilTomorrow() : untilMonday())}</small></div>
      <div class="goals-list">${rows.map(row).join('')}
        <div class="goal rw-bonus ${bReady ? 'done' : ''} ${bGot ? 'claimed' : ''}">
          <span class="goal-n">🎁</span>
          <div class="goal-mid"><b>Claim all ${rows.length}: bonus prize</b><div class="goal-bar"><i style="width:${Math.round((nDone / Math.max(1, rows.length)) * 100)}%"></i></div></div>
          <span class="goal-rews">${chips(bonus)}</span>
          <span class="goal-end">${bGot ? '<span class="goal-p">Claimed</span>' : bReady ? `<button class="btn small" data-act="rw-bonus" data-k="${kind}">Claim</button>` : `<span class="goal-p">${nDone}/${rows.length}</span>`}</span>
        </div></div>
      <p class="small goals-note">${d ? 'Three missions every day, new at midnight. Everything you do after they come counts.' : 'Five bigger missions every week, new on Monday. Claim them all for a Legendary gear piece.'}</p>`;
  },

  // ---------------------------------------------------------------- big gifts
  rwBigHTML() {
    const list = Daily.giftList(), open = list.filter((g) => !Daily.giftClaimed(g)), gotN = list.length - open.length;
    const prog = (g) => { const h = Daily.giftHave(g); return g.unit === 'gate' ? `${h}/${g.need} gates` : g.unit === 'lv' ? `Lv ${h}/${g.need}` : g.unit === 'depth' ? `Depth ${h}/${g.need}` : `${h}/${g.need}`; };
    const row = (g) => { const done = Daily.giftDone(g), claimed = Daily.giftClaimed(g); return `<div class="goal ${done ? 'done' : ''} ${claimed ? 'claimed' : ''}">
        <span class="goal-n">${claimed ? '✓' : '🏆'}</span>
        <div class="goal-mid"><b>${esc(g.text)}</b><div class="goal-bar"><i style="width:${Math.round((Daily.giftHave(g) / g.need) * 100)}%"></i></div></div>
        <span class="goal-rews">${chips(g.rew)}</span>
        <span class="goal-end">${claimed ? '<span class="goal-p">Claimed</span>' : done ? `<button class="btn small" data-act="rw-gift" data-id="${g.id}">Claim</button>` : `<span class="goal-p">${prog(g)}</span>`}</span>
      </div>`; };
    return `<div class="rw-head"><b>Big gifts for big moments</b><small>${gotN} of ${list.length} claimed</small></div>
      <div class="goals-list">${list.map(row).join('')}</div>
      <p class="small goals-note">Each big gift is given once. Win the gates, raise your survivalmons, fill the Survilection and dive deep into Infiniwild.</p>`;
  },

  // ---------------------------------------------------------------- what you got
  rwRevealHTML() {
    const { title, got, packs } = this.rwGot;
    const tile = (p, i) => `<div class="rw-item ${p.gear ? `g-${p.gear}` : ''} ${p.pack ? 'pk' : ''}" style="--d:${i * 70}ms">${partPic(p)}<b>${p.n ? esc(p.n) : ''}</b><small>${esc(p.text)}</small></div>`;
    return `<div class="rw-reveal"><h3>${esc(title)}</h3>
      <div class="rw-items">${got.map(tile).join('')}</div>
      <div class="rw-foot">${packs ? `<button class="btn" data-act="rw-packs">Open the ${packs[1].length > 1 ? `${packs[1].length} packs` : 'pack'}</button>` : `<button class="btn" data-act="rw-ok">Great!</button>`}</div></div>`;
  },
  rwShow(title, res) {
    if (!res) return;
    Audio.play('coin'); Audio.play('levelup');
    this.rwGot = { title, got: res.got, packs: res.packs };
    this.last.tgoals = null; this.last.trw = null;
    this.updateTownHUD?.();
    this.renderRewards();
  },

  rwAct(act, el) {
    switch (act) {
      case 'rw-tab': this.rwTab = el.dataset.t; this.rwGot = null; Audio.play('click'); this.renderRewards(); break;
      case 'rw-login': { const d = Daily.loginDay(); this.rwShow(`Day ${d} prize!`, Daily.claimLogin()); break; }
      case 'rw-mission': this.rwShow('Mission done!', Daily.claimMission(el.dataset.k, el.dataset.id)); break;
      case 'rw-bonus': this.rwShow(el.dataset.k === 'd' ? 'All daily missions done!' : 'All weekly missions done!', Daily.claimBonus(el.dataset.k)); break;
      case 'rw-gift': this.rwShow('Big gift!', Daily.claimGift(el.dataset.id)); break;
      case 'rw-ok': this.rwGot = null; Audio.play('click'); this.renderRewards(); break;
      case 'rw-packs': { // the packs open like bought ones; Done comes back here
        const [kind, list] = this.rwGot.packs;
        this.rwGot = null;
        this.packGift = true;
        this.showPacks(kind, list);
        break;
      }
      default: return false;
    }
    return true;
  },
};

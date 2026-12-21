// (1.30) 🎁 Rewards, mixed into UI: the login calendar, daily and weekly missions and the big gifts (systems/daily.js).
// (1.53, the owner's ask) one new-look page for every prize: Login, Daily, Weekly, Big gifts, Goals (systems/goals.js)
// and the Offline reward (systems/offline.js) in the rail, each with how many wait; the panel lists what's ready and
// Claim all takes it all at once. It opens from 📋 Menu → Rewards, which shows how many prizes wait: no pop-up of
// its own (the Offline reward still greets you on return, offline_ui.js). Claiming shows what you got in the middle;
// card packs then open like bought ones.
import { iconURL } from '../gfx/assets.js';
import { packPicHTML } from '../systems/cardpacks.js';
import { artHTML } from '../gfx/chestart.js';
import { artURL } from '../gfx/art.js';
import { Daily, LOGIN, BIG_DAYS, DAILY_REW, DAILY_BONUS, WEEKLY_REW, WEEKLY_BONUS, untilTomorrow, untilMonday } from '../systems/daily.js';
import { TIERS as GEAR_TIERS } from '../content/gear.js';
import { Audio } from '../core/audio.js';
import { Goals } from '../systems/goals.js';
import { Offline, OFF_MAX } from '../systems/offline.js';
import { MATERIALS } from '../content/buildings.js';
import { ITEMS } from '../content/shop.js';
import { Analytics } from '../systems/analytics.js';
import { awayText } from './offline_ui.js';
import { short } from './run_report.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const icon = (id, s = 2) => iconURL('icon', id, s);
// (1.44) the pack pictures are one sheet (packPicHTML)
const TABS = [
  { id: 'login', name: 'Login', ic: 'coin', title: 'Login' },
  { id: 'daily', name: 'Daily', ic: 'stopwatch', title: 'Daily missions' },
  { id: 'weekly', name: 'Weekly', ic: 'hourglass', title: 'Weekly missions' },
  { id: 'big', name: 'Big gifts', ic: 'chest_pick', title: 'Big gifts' },
  { id: 'goals', name: 'Goals', ic: 'clover', title: 'Goals' },
  { id: 'offline', name: 'Offline', ic: 'leaves', title: 'Offline reward' },
];
// "5 h 12 m" / "3 days"
const left = (s) => (s >= 2 * 86400 ? `${Math.floor(s / 86400)} days` : s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} m` : `${Math.max(1, Math.ceil(s / 60))} m`);
const num = (have, m) => (m.unit === 'play' ? `${Math.floor(have / 60)}/${Math.floor(m.need / 60)} min` : `${have.toLocaleString()}/${m.need.toLocaleString()}`);

// a prize's picture: a currency icon, a gear piece (in its tier's colour) or a card pack
function partPic(p) {
  if (p.pack) return packPicHTML(p.pack, 'rw-pack');
  if (p.art) return artHTML(p.art, 32, 'rw-art'); // (1.72) an artifact
  if (p.gear) { const ic = p.ic || Daily.gearIconFor(p.gear); return `<i class="rw-gear" style="--tc:${GEAR_TIERS[p.gear].color}">${ic ? `<img class="px" src="${icon(ic, 3)}" alt="">` : ''}</i>`; }
  if (p.mon) return `<img class="px rw-mon" src="${artURL('creature', p.mon)}" alt="">`; // (1.31) a survivalmon that hatched from a prize egg
  return p.ic ? `<img class="px" src="${icon(p.ic, 2)}" alt="">` : '';
}
// a prize as a chip: its picture and how many (the name only for things that aren't money)
const chip = (p) => `<span class="rw5-c ${p.gear ? `g-${p.gear}` : ''}">${partPic(p)}${esc(p.n ?? '')}${p.name && !['shard', 'coin', 'spirit'].includes(p.ic) ? ` <small>${esc(p.name)}</small>` : ''}</span>`;
const chips = (r) => Daily.prizeParts(r).map(chip).join('');
// a goal's reward as the same parts (systems/goals.js)
function goalParts(r) {
  const out = [];
  if (r.coins) out.push({ ic: 'coin', n: r.coins.toLocaleString() });
  if (r.spirit) out.push({ ic: 'spirit', n: String(r.spirit) });
  for (const [k, n] of Object.entries(r.mats || {})) out.push({ ic: MATERIALS[k]?.icon, n: String(n), name: MATERIALS[k]?.name || k });
  if (r.item) { const it = ITEMS.find((x) => x.id === r.item[0]); if (it) out.push({ ic: it.icon, n: '1', name: it.name }); }
  if (r.evo) out.push({ ic: 'stone_fire', n: String(r.evo), name: r.evo > 1 ? 'evolution stones' : 'evolution stone' });
  if (r.egg) out.push({ ic: 'egg', n: String(r.egg), name: r.egg > 1 ? 'eggs' : 'egg' });
  return out;
}
// what a claimed goal gave (Goals.claim's lines, like "40 coins") as tiles for the "what you got" view
function goalGot(lines) {
  return lines.map((t) => {
    const m = /^([\d,]+) (.*)$/.exec(t), n = m ? m[1] : '', rest = m ? m[2] : t;
    const mat = Object.entries(MATERIALS).find(([k, v]) => rest === k || rest === v.name);
    const item = ITEMS.find((x) => x.name === t);
    const ic = /coins/.test(rest) ? 'coin' : /Spirit/.test(rest) ? 'spirit' : mat ? mat[1].icon : item ? item.icon : /hatched/.test(t) ? 'egg' : /stone/i.test(t) ? 'stone_fire' : 'chest_pick';
    return { ic, n, text: mat ? mat[1].name : rest };
  });
}
// (1.69) Claim all: equal prizes added up into one tile each (five lots of Skyfall Shards are one total), money first,
// then gear, card packs, survivalmons and the rest; gear and survivalmons keep a tile each
const amount = (p) => p.v ?? (/^[\d,]+$/.test(p.n || '') ? +p.n.replace(/,/g, '') : p.n ? NaN : 1);
const MONEY = ['shard', 'coin', 'spirit', 'starseed'];
function addUp(list) {
  const out = [], at = new Map();
  for (const p of list) {
    const v = amount(p), key = p.gear || p.mon || p.art || !(v >= 0) ? null : p.pack ? `p:${p.pack}` : MONEY.includes(p.ic) ? p.ic : `${p.ic}|${p.text || p.name}`;
    if (key && at.has(key)) { const q = at.get(key); q.v += v; q.n = q.v < 1e6 ? q.v.toLocaleString('en-US') : short(q.v); if (q.pack && q.v > 1 && !/s$/.test(q.text)) q.text += 's'; continue; }
    const q = { ...p, v };
    if (key) at.set(key, q);
    out.push(q);
  }
  const rank = (p) => (MONEY.includes(p.ic) ? 0 : p.gear ? 1 : p.art ? 1 : p.pack ? 2 : p.mon ? 3 : 4);
  return out.sort((a, b) => rank(a) - rank(b));
}
// [kind, packs] lists with the same kind put together: opened in one go
function samePacks(list) {
  const by = new Map();
  for (const [kind, packs] of list) by.set(kind, [...(by.get(kind) || []), ...packs]);
  return [...by];
}
export const RewardsUI = {
  openRewards(tab) { this.showRewards(tab); },
  // how many prizes wait in each tab
  rwCounts() {
    const m = (k) => Daily.missions(k).filter((r) => r.done && !r.claimed).length + (Daily.bonusReady(k) ? 1 : 0);
    return { login: Daily.loginReady() ? 1 : 0, daily: m('d'), weekly: m('w'), big: Daily.giftList().filter((g) => !Daily.giftClaimed(g) && Daily.giftDone(g)).length, goals: Goals.ready() || 0, offline: Offline.ready ? 1 : 0 };
  },
  // tab: open on that tab; with none, a fresh open picks the first tab with a prize waiting
  showRewards(tab) {
    const n = this.rwCounts();
    if (tab) this.rwTab = tab;
    else if (this.screen !== 'rewards') { this.rwTab = TABS.find((t) => n[t.id] > 0)?.id || this.rwTab || 'login'; this.rwGot = null; }
    if (!TABS.some((t) => t.id === this.rwTab)) this.rwTab = 'login';
    const cur = this.rwTab, T = TABS.find((t) => t.id === cur);
    const rail = `<nav class="u5-rail rw5-rail" aria-label="Rewards">${TABS.map((t) => `<button class="${t.id === cur ? 'on' : ''}" data-mact="rw5-tab" data-t="${t.id}" aria-pressed="${t.id === cur}"><img class="px" src="${icon(t.ic, 2)}" alt=""><span>${t.name}</span>${n[t.id] ? `<i class="u5-dot">${n[t.id]}</i>` : ''}</button>`).join('')}</nav>`;
    const grid = this.rwGot ? this.rw5GotHTML() : this[`rw5_${cur}`]();
    this.page5('rewards', { title: this.rwGot ? 'You got' : T.title, mid: `<span class="u5-mu">${this.rwGot ? esc(this.rwGot.title) : this.rw5Mid(cur)}</span>`, rail, grid, panel: this.rw5Panel(n) });
  },
  rw5Mid(cur) {
    if (cur === 'login') { const ready = Daily.loginReady(), day = Daily.loginDay(), round = Daily.loginRound(); return `${round > 1 ? `Round ${round} · ` : ''}${ready ? `Day ${day} is ready to claim` : `next prize in ${left(untilTomorrow())}`}`; }
    if (cur === 'daily') return `new ones in ${left(untilTomorrow())}`;
    if (cur === 'weekly') return `new ones in ${left(untilMonday())}`;
    if (cur === 'big') { const list = Daily.giftList(); return `${list.filter((g) => Daily.giftClaimed(g)).length} of ${list.length} claimed`; }
    if (cur === 'goals') { const act = Goals.active(); return `${act.length ? Goals.number(act[0]) : Goals.total} of ${Goals.total}`; }
    return 'up to 12 hours';
  },
  // the right side: what's ready on every tab (tap one to go there), and Claim all
  rw5Panel(n) {
    const ready = TABS.filter((t) => n[t.id] > 0), total = ready.reduce((a, t) => a + n[t.id], 0);
    const rows = ready.map((t) => `<button class="u5-kv rw5-kv ${t.id === this.rwTab ? 'on' : ''}" data-mact="rw5-tab" data-t="${t.id}"><span>${t.title}</span><b>${n[t.id]}</b></button>`).join('');
    return `<div class="th5-st">Ready now</div>${rows || `<p class="rw5-note">Nothing waiting. The next Login day comes in ${left(untilTomorrow())}.</p>`}
      ${total ? `<span class="u5-sp"></span><button class="u5-b open u5-go rw5-all" data-mact="rw5-all">Claim all ${total}</button><p class="rw5-note">Claims every prize that's ready, on every tab, and shows them all together.</p>` : ''}`;
  },
  // a row: its mark, what to do over its bar, the prize, then Claim (or how far along)
  rw5Row({ mark, text, pct, prize, done, claimed, prog, act }) {
    return `<div class="rw5-r ${done && !claimed ? 'done' : ''} ${claimed ? 'claimed' : ''}"><span class="rw5-n">${claimed ? '✓' : mark}</span>
      <div class="rw5-m"><b>${esc(text)}</b><span class="rw5-bar"><u style="width:${Math.max(0, Math.min(100, pct))}%"></u></span></div><span class="rw5-p">${prize}</span>
      <span class="rw5-e">${claimed ? '<span class="rw5-pg">Claimed</span>' : done ? `<button class="u5-b y sm" ${act}>Claim</button>` : `<span class="rw5-pg">${esc(prog)}</span>`}</span></div>`;
  },

  // ---------------------------------------------------------------- the tabs
  rw5_login() {
    const ready = Daily.loginReady(), day = Daily.loginDay();
    const tile = (r, i) => {
      const d = i + 1, big = BIG_DAYS.includes(d), parts = Daily.prizeParts(Daily.loginPrize(d)), main = parts.find((p) => p.gear) || (day === d && parts.find((p) => p.art)) || parts.find((p) => p.pack) || parts[0];
      const got = d < day || (d === day && !ready), now = d === day && ready, tag = now ? 'button' : 'div';
      return `<${tag} class="rw5-d ${big ? 'big' : ''} ${got ? 'got' : ''} ${now ? 'now' : ''}" ${now ? 'data-mact="rw5-login"' : ''} ${main.gear ? `style="--tc:${GEAR_TIERS[main.gear].color}"` : ''} title="${esc(parts.map((p) => `${p.n} ${p.name}`).join(', '))}">
        <span class="rw5-dd">${big ? '★' : ''}${d}</span>${partPic(main)}<b>${main.gear ? `${main.n > 1 ? `${main.n}× ` : ''}${GEAR_TIERS[main.gear].name}` : main.art ? 'Artifact' : esc(main.n)}</b>${parts.length > 1 ? `<small>+${parts.filter((p) => p !== main).map((p) => esc(p.n)).join(' +')}</small>` : ''}${got ? '<i class="rw5-tk">✓</i>' : ''}</${tag}>`;
    };
    const today = ready ? `<div class="rw5-today"><span>Day ${day}:</span>${chips(Daily.loginPrize(day))}<span class="u5-sp"></span><button class="u5-b y sm" data-mact="rw5-login">Claim day ${day}</button></div>` : '';
    return `<div class="u5-g rw5-cal">${today}${LOGIN.map(tile).join('')}<p class="rw5-note rw5-wide">Open the game on a new day to claim the next prize. Missing a day loses nothing: the calendar waits for you. Days 7, 14, 21 and 28 give Legendary gear, and day 28 a Mythic piece${Daily.infiniOpen() ? '' : ' (two Legendary pieces until the Starfall Tower opens)'}.</p></div>`;
  },
  rw5Missions(kind) {
    const d = kind === 'd', rew = d ? DAILY_REW : WEEKLY_REW, bonus = d ? DAILY_BONUS : WEEKLY_BONUS, rows = Daily.missions(kind);
    const list = rows.map(({ m, have, done, claimed }, i) => this.rw5Row({ mark: String(i + 1), text: m.text, pct: (have / m.need) * 100, prize: chips(rew), done, claimed, prog: num(have, m), act: `data-mact="rw5-mission" data-k="${kind}" data-id="${m.id}"` })).join('');
    const nDone = rows.filter((r) => r.claimed).length;
    const all = this.rw5Row({ mark: '🎁', text: `Claim all ${rows.length}: bonus prize`, pct: (nDone / Math.max(1, rows.length)) * 100, prize: chips(bonus), done: Daily.bonusReady(kind), claimed: Daily.bonusClaimed(kind), prog: `${nDone}/${rows.length}`, act: `data-mact="rw5-bonus" data-k="${kind}"` });
    return `<div class="u5-g rw5-rows">${list}${all}<p class="rw5-note">${d ? 'Three missions every day, new at midnight. Everything you do after they come counts.' : 'Five bigger missions every week, new on Monday. Claim them all for a Legendary gear piece.'}</p></div>`;
  },
  rw5_daily() { return this.rw5Missions('d'); },
  rw5_weekly() { return this.rw5Missions('w'); },
  rw5_big() {
    const prog = (g) => { const h = Daily.giftHave(g); return g.unit === 'gate' ? `${h}/${g.need} gates` : g.unit === 'lv' ? `Lv ${h}/${g.need}` : g.unit === 'depth' ? `Depth ${h}/${g.need}` : `${h}/${g.need}`; };
    const rows = Daily.giftList().map((g) => this.rw5Row({ mark: '🏆', text: g.text, pct: (Daily.giftHave(g) / g.need) * 100, prize: chips(g.rew), done: Daily.giftDone(g), claimed: Daily.giftClaimed(g), prog: prog(g), act: `data-mact="rw5-gift" data-id="${g.id}"` })).join('');
    return `<div class="u5-g rw5-rows">${rows}<p class="rw5-note">Each big gift is given once. Win the gates, raise your survivalmons, fill the Survilection and dive deep into Infiniwild.</p></div>`;
  },
  rw5_goals() {
    const act = Goals.active();
    const rows = act.map((g) => this.rw5Row({ mark: Goals.number(g), text: g.text, pct: (Goals.have(g) / g.need) * 100, prize: goalParts(g.rew).map(chip).join(''), done: Goals.done(g), claimed: false, prog: Goals.progressText(g), act: `data-mact="rw5-goal" data-id="${g.id}"` })).join('');
    return `<div class="u5-g rw5-rows">${rows || '<p class="u5-none">Every goal is done. You are a true ranger!</p>'}<p class="rw5-note">Claim a goal to get the next one: ${Goals.total} in all. Achievements in the Survilection pay Skyfall Shards.</p></div>`;
  },
  rw5_offline() {
    const w = Offline.where(), secs = Offline.secs;
    const from = `<b>${esc(w.name)}</b>, ${w.depth ? 'your best Depth' : 'your furthest gate'}`;
    const pay = (p) => [{ ic: 'coin', n: short(p.coins) }, { ic: 'spirit', n: short(p.spirit) }, ...Object.entries(p.mats).filter(([, k]) => k > 0).map(([k, v]) => ({ ic: MATERIALS[k].icon, n: short(v), name: MATERIALS[k].name }))].map(chip).join('');
    const card = Offline.ready
      ? `<div class="rw5-off"><div class="rw5-ot"><span class="rw5-bar"><u style="width:${Math.min(100, (secs / OFF_MAX) * 100).toFixed(1)}%"></u></span><b>${awayText(secs)}</b><small class="u5-mu">of 12 h</small></div>
          <p>While you were away, from ${from}.</p><div class="rw5-oc">${pay(Offline.pay(secs))}</div>
          <div class="rw5-of"><small class="u5-mu">Each hour away gives ⅛ of a run there, up to 12 h.</small><span class="u5-sp"></span><button class="u5-b y sm" data-mact="rw5-off">Collect</button></div></div>`
      : `<div class="rw5-off"><b class="rw5-oh">Nothing yet</b><p>Close the game for 5 minutes or more and a reward waits here, up to 12 hours. It comes from ${from}.</p><div class="rw5-oc"><span class="u5-mu">An hour away gives</span>${pay(Offline.pay(3600))}</div></div>`;
    return `<div class="u5-g rw5-rows">${card}</div>`;
  },

  // ---------------------------------------------------------------- what you got
  rw5GotHTML() {
    const { got, packs } = this.rwGot;
    const tile = (p, i) => `<div class="rw5-it ${p.gear ? `g-${p.gear}` : ''} ${p.pack ? 'pk' : ''}" style="--d:${Math.min(i * 45, 600)}ms;${p.gear ? `--tc:${GEAR_TIERS[p.gear].color}` : ''}">${partPic(p)}<b>${p.n ? esc(p.n) : ''}</b><small>${esc(p.text || p.name || '')}</small></div>`;
    const pk = packs.length ? packs[0] : null;
    return `<div class="u5-g rw5-got"><div class="rw5-its">${got.map(tile).join('')}</div>
      <div class="rw5-gf">${pk ? `<button class="u5-b open" data-mact="rw5-packs">Open the ${pk[1].length > 1 ? `${pk[1].length} packs` : 'pack'}</button>` : '<button class="u5-b y" data-mact="rw5-ok">Great!</button>'}</div></div>`;
  },
  // res: what a claim gave ({ got, packs } from systems/daily.js, or just got)
  rw5Show(title, res) {
    if (!res || !res.got?.length) { this.showRewards(); return; }
    Audio.play('coin'); Audio.play('levelup');
    // packs: [kind, packs] from one claim, a list of those from Claim all. (1.69 fix) an empty list is no packs: it was
    // taken for a pack, so Claim all gave everything but never showed it
    const packs = !res.packs?.length ? [] : Array.isArray(res.packs[0]) ? res.packs : [res.packs];
    this.rwGot = { title, got: res.got, packs: samePacks(packs) };
    this.last.trw = null; this.last.tmenu = null;
    this.updateTownHUD?.();
    this.showRewards();
    this.el.select.querySelector('.u5-g')?.scrollTo?.(0, 0);
  },
  // one claim of each kind, by itself (no sound, no page): what it gave, or null
  rw5Claim(kind, el = { dataset: {} }) {
    const d = el.dataset;
    if (kind === 'login') return Daily.claimLogin();
    if (kind === 'mission') return Daily.claimMission(d.k, d.id);
    if (kind === 'bonus') return Daily.claimBonus(d.k);
    if (kind === 'gift') return Daily.claimGift(d.id);
    if (kind === 'goal') { const lines = Goals.claim(d.id); return lines ? { got: goalGot(lines) } : null; }
    if (kind === 'off') {
      const got = Offline.claim();
      if (!got) return null;
      Analytics.track('offline_claim', { hours: Math.round((got.secs / 3600) * 10) / 10, coins: got.coins, where: Offline.where().name });
      return { got: [{ ic: 'coin', n: short(got.coins), v: got.coins, text: 'coins' }, { ic: 'spirit', n: short(got.spirit), v: got.spirit, text: 'Spirit Drops' }, ...Object.entries(got.mats).filter(([, n]) => n > 0).map(([k, n]) => ({ ic: MATERIALS[k].icon, n: short(n), v: n, text: MATERIALS[k].name }))] };
    }
    return null;
  },
  // Claim all: every prize that's ready, on every tab (a goal claimed can make the next one ready: those too)
  rw5ClaimAll() {
    const got = [], packs = [];
    const take = (res) => { if (!res) return; got.push(...(res.got || [])); if (res.packs) packs.push(res.packs); };
    if (Daily.loginReady()) take(this.rw5Claim('login'));
    for (const k of ['d', 'w']) {
      for (const r of Daily.missions(k)) if (r.done && !r.claimed) take(Daily.claimMission(k, r.m.id));
      if (Daily.bonusReady(k)) take(Daily.claimBonus(k));
    }
    for (const g of Daily.giftList()) if (Daily.giftDone(g) && !Daily.giftClaimed(g)) take(Daily.claimGift(g.id));
    for (let i = 0; i < 40; i++) { const g = Goals.active().find((x) => Goals.done(x)); if (!g) break; take(this.rw5Claim('goal', { dataset: { id: g.id } })); }
    if (Offline.ready) take(this.rw5Claim('off'));
    Analytics.track('rewards_claim_all', { n: got.length });
    return { got: addUp(got), packs };
  },
  rw5Act(act, el) {
    switch (act) {
      case 'rw5-tab': this.rwTab = el.dataset.t; this.rwGot = null; Audio.play('click'); this.showRewards(); this.el.select.querySelector('.u5-g')?.scrollTo?.(0, 0); return true;
      case 'rw5-login': { const d = Daily.loginDay(); this.rw5Show(`Day ${d} prize`, this.rw5Claim('login')); return true; }
      case 'rw5-mission': this.rw5Show('Mission done', this.rw5Claim('mission', el)); return true;
      case 'rw5-bonus': this.rw5Show(el.dataset.k === 'd' ? 'All daily missions done' : 'All weekly missions done', this.rw5Claim('bonus', el)); return true;
      case 'rw5-gift': this.rw5Show('Big gift', this.rw5Claim('gift', el)); return true;
      case 'rw5-goal': this.rw5Show('Goal done', this.rw5Claim('goal', el)); return true;
      case 'rw5-off': Audio.play('chest'); this.rw5Show('Offline reward', this.rw5Claim('off')); return true;
      case 'rw5-all': Audio.play('chest'); this.rw5Show('Everything that was ready', this.rw5ClaimAll()); return true;
      case 'rw5-ok': this.rwGot = null; Audio.play('click'); this.showRewards(); return true;
      case 'rw5-packs': { // the packs open like bought ones; Done comes back here (cards_ui.js packGift)
        const [kind, list] = this.rwGot.packs.shift();
        if (!this.rwGot.packs.length) this.rwGot = null; // (more kinds of pack: the next Open button waits here)
        this.packGift = true;
        this.showPacks(kind, list);
        return true;
      }
      default: return false;
    }
  },
};

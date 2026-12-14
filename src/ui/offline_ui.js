// (1.46) The 🎁 Offline reward window, mixed into UI (systems/offline.js). It opens by itself once, in town, when you
// come back after 5 minutes or more away (the user's pick, Dec 14), and from the 📋 Menu any time. ✕ keeps the
// reward for later (it still holds 12 hours at most); Collect gives it.
import { iconURL } from '../gfx/assets.js';
import { Offline, OFF_MIN, OFF_MAX } from '../systems/offline.js';
import { MATERIALS } from '../content/buildings.js';
import { short } from './run_report.js';
import { xBtn } from './xbtn.js';
import { Audio } from '../core/audio.js';
import { Analytics } from '../systems/analytics.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const icon = (id) => iconURL('icon', id, 2);
// "9 h 20 m" / "42 m"
export const awayText = (s) => { const m = Math.floor(s / 60); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} m` : `${m} m`; };
const chip = (ic, n, name) => `<span class="g-rew off-chip"><img class="px" src="${icon(ic)}" alt="">${short(n)}${name ? ` <small>${esc(name)}</small>` : ''}</span>`;
const chips = (p) => chip('coin', p.coins) + chip('spirit', p.spirit)
  + Object.entries(p.mats).filter(([, n]) => n > 0).map(([k, n]) => chip(MATERIALS[k].icon, n, MATERIALS[k].name)).join('');

export const OfflineUI = {
  // auto: it opened by itself on coming back
  showOffline(auto = false) {
    const g = this.g, secs = Offline.secs, w = Offline.where();
    if (auto) Offline.seen();
    this.toggleTDrop?.(false);
    g.modal = 'offline';
    const from = `<b class="off-where">${esc(w.name)}</b>, ${w.depth ? 'your best Depth' : 'your furthest gate'}`;
    const body = Offline.ready
      ? `<div class="off-time"><span class="off-bar"><i style="width:${Math.min(100, (secs / OFF_MAX) * 100).toFixed(1)}%"></i></span><b>${awayText(secs)}</b><small>of 12 h</small></div>
        <p class="off-p">While you were away, from ${from}.</p>
        <div class="off-chips">${chips(Offline.pay(secs))}</div>
        <div class="off-foot"><small>Each hour away gives ⅛ of a run there, up to 12 h.</small><button class="u5-b y off-go" data-act="off-claim">Collect</button></div>`
      : `<p class="off-p">Nothing yet. Close the game for ${OFF_MIN / 60} minutes or more and a reward waits here, up to 12 hours. It comes from ${from}.</p>
        <p class="off-p">An hour away gives:</p>
        <div class="off-chips">${chips(Offline.pay(3600))}</div>`;
    this.openModal(`<div class="modal-box panel u5-bldbox off-box">${xBtn('data-act="close"')}<div class="u5-bldt">🎁 Offline reward</div>${body}</div>`);
    this.modalKind = 'offline';
  },
  claimOffline() {
    const got = Offline.claim();
    this.closeModal(); this.g.modal = null;
    if (!got) return;
    Audio.play('chest');
    const mats = Object.values(got.mats).reduce((a, b) => a + b, 0);
    this.toast(`Offline reward: ${short(got.coins)} coins, ${short(got.spirit)} Spirit Drops${mats ? `, ${short(mats)} materials` : ''}`);
    this.tip('offline'); // (Moss, once)
    Analytics.track('offline_claim', { hours: Math.round((got.secs / 3600) * 10) / 10, coins: got.coins, where: Offline.where().name });
  },
};

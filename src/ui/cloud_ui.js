// ☁️ Cloud save (1.37): sign in with Google, see when the game was last saved online, save or load by
// hand, and choose which game to keep when this device and the cloud both have a newer one. The work
// is in systems/cloud.js; this is its page (the title screen's ☁️ button and the town's 📋 Menu).
import { Cloud } from '../systems/cloud.js';
import { Profiles } from '../systems/profiles.js';
import { Audio } from '../core/audio.js';
import { svS } from './settings_ui.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clock = (sec) => `${Math.floor((sec || 0) / 60)}:${String(Math.floor((sec || 0) % 60)).padStart(2, '0')}`; // a run's clock
const playTime = (sec) => { const m = Math.floor((sec || 0) / 60), h = Math.floor(m / 60); return h ? `${h} h ${m % 60} min` : `${m} min`; };
function ago(t) {
  if (!t) return '';
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}
// Google's "G", for the sign-in button (Google's own sign-in button style)
const G_LOGO = `<svg class="cl-g" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>`;

// one game, for choosing which to keep
function gameCard(title, s, when, act, label) {
  const bits = [s.name, `${playTime(s.played)} played`, `${s.runs || 0} run${s.runs === 1 ? '' : 's'}`, `${s.mons || 0} survivalmon${s.mons === 1 ? '' : 's'}`,
    s.gates ? `${s.gates} gate level${s.gates === 1 ? '' : 's'} won` : '', s.depth ? `Depth ${s.depth}` : '', `${(s.coins || 0).toLocaleString()} coins`,
    s.run ? `▶ a run waiting (${s.run.where} · ${clock(s.run.time)})` : ''].filter(Boolean);
  return `<div class="prof-card panel cl-game">
    <div class="prof-head"><b class="prof-name">${title}</b>${when ? `<span class="prof-tag">${esc(when)}</span>` : ''}</div>
    <div class="prof-line">${bits.map(esc).join(' · ')}</div>
    <div class="prof-actions"><button class="btn small" data-cact="${act}">${label}</button></div>
  </div>`;
}

export const CloudUI = {
  // open the page (also from systems/cloud.js after a sign-in, or when two games need a choice), but
  // never in the middle of a run: the ☁️ buttons glow until then
  openCloud() {
    const m = this.g.mode;
    if (m !== 'title' && m !== 'town') return;
    if (this.guide || this.modalKind || (m === 'town' && this.g.modal && this.g.modal !== 'screen')) return;
    this.showCloud();
  },
  // something changed (a save, a sign-in): redraw what shows it
  cloudChanged() {
    if (this.screen === 'cloud') this.showCloud();
    else if (this.screen === 'title' && this.g.mode === 'title' && !this.modalKind) this.showTitle();
    this.updateCloudItem?.();
  },
  cloudLabel() { return Cloud.conflict ? '☁️ Choose a save' : Cloud.on ? '☁️ Saved online' : '☁️ Cloud save'; },
  // the town Menu's item: shown once the cloud save is there, with a ! when a choice waits
  updateCloudItem() {
    const it = this.el.hud?.querySelector('.t-cloud');
    if (!it) return;
    it.hidden = !Cloud.visible;
    it.classList.toggle('ready', !!Cloud.conflict);
    const b = it.querySelector('b'); if (b) b.textContent = Cloud.conflict ? '!' : '';
  },

  // (1.54) a page in the new look; from ⚙️ Settings it's one of Settings' pages (← Settings, Settings' panel at the right)
  showCloud() {
    if (this.screen !== 'cloud') this.cloudInSet = !!this.toSettings && this.g.mode === 'town';
    this.toSettings = false;
    const me = Cloud.me;
    let body;
    if (!Cloud.ready) {
      body = `<div class="cl-box panel"><p class="sub-note">Sign in with Google and your game is saved online by itself, even in the middle of a run. On another phone or computer, sign in with the same Google account and keep playing where you left off.</p>
        <button class="btn cl-google" disabled>${G_LOGO}Sign in with Google</button>
        <p class="sub-note cl-small">Cloud save works on the game's website and in the Google Play app (not on this test copy).</p></div>`;
    } else if (Cloud.google === false) {
      body = '<div class="cl-box panel"><p class="sub-note">Cloud save is almost ready. Check back soon!</p></div>';
    } else if (!Cloud.on) {
      body = `<div class="cl-box panel"><p class="sub-note">Sign in with Google and your game is saved online by itself, even in the middle of a run. On another phone or computer, sign in with the same Google account and keep playing where you left off.</p>
        ${Cloud.error ? `<p class="cl-err">${esc(Cloud.error)}</p>` : ''}
        <button class="btn cl-google" data-cact="signin" ${Cloud.busy || Cloud.google == null ? 'disabled' : ''}>${G_LOGO}${Cloud.busy ? 'Opening Google…' : 'Sign in with Google'}</button>
        <p class="sub-note cl-small">Only your Google email is kept, to find your save. ${me?.email ? `Last time you used ${esc(me.email)}.` : ''} You can delete it any time.</p>
        <p class="sub-note cl-small">Each player on this device (👤 ${esc(Profiles.active.name)} now) has their own cloud save.</p></div>`;
    } else if (Cloud.conflict) {
      const c = Cloud.conflict;
      body = `<div class="cl-box panel"><p class="sub-note"><b>Two different games!</b> The cloud has a game saved ${esc(ago(c.at))} on another device, and this device's game has changed too. Which one do you want to keep?</p>
        <p class="sub-note cl-small">The game you don't keep is replaced. If you load the cloud's game, this device's game is kept as a backup you can bring back from this page.</p></div>
        <div class="prof-grid cl-two">
          ${gameCard('On this device', Cloud.here(), '', 'keep', 'Keep this one')}
          ${gameCard('In the cloud', c.summary || {}, `saved ${ago(c.at)}`, 'take', 'Load this one')}
        </div>`;
    } else {
      const st = Cloud.busy ? 'Saving…'
        : Cloud.status === 'offline' ? '⚠ No connection: your game will be saved online when you\'re back online.'
          : Cloud.status === 'error' ? '⚠ The last save didn\'t go through. It will try again after your next run.'
            : Cloud.status === 'big' ? '⚠ Your save is too big for the cloud. Please tell us on the Discord!'
              : Cloud.savedAt ? `✔ Saved online ${ago(Cloud.savedAt)}` : 'Not saved online yet';
      const b = Cloud.backup;
      body = `<div class="cl-box panel"><p class="sub-note">Signed in as <b>${esc(Cloud.email || 'your Google account')}</b>. Your game is saved online by itself: every 30 seconds during a run, after every run and when you leave the game.</p>
        <div class="cl-status">${esc(st)}</div>
        <div class="cl-acts">
          <button class="btn" data-cact="save" ${Cloud.busy ? 'disabled' : ''}>☁️ Save now</button>
          <button class="btn secondary" data-cact="load" ${Cloud.busy ? 'disabled' : ''}>⬇ Load from the cloud</button>
          ${b ? `<button class="btn secondary" data-cact="restore">↩ Bring back this device's old game</button>` : ''}
          <button class="btn secondary" data-cact="signout">Sign out</button>
          <button class="btn secondary" data-cact="delete">Delete my cloud save</button>
        </div>
        <p class="sub-note cl-small">On a new phone or computer: open Survivalmon, tap ☁️ Cloud save on the title screen and sign in with this Google account. Your game comes with you.</p></div>`;
    }
    const inSet = this.cloudInSet;
    this.page5('cloud', {
      title: inSet ? `<button class="u5-b gh sm st5-back" data-mact="set-view" data-v="all">${svS('back', 10)} Settings</button><span>Cloud save</span>` : '☁️ Cloud save',
      mid: '<span class="u5-mu">your game, saved online</span>',
      grid: `<div class="u5-g cl5-page">${body.replace(/class="btn secondary"/g, 'class="u5-b gh"').replace(/class="btn"/g, 'class="u5-b y"').replace(/class="btn small"/g, 'class="u5-b y sm"')}</div>`,
      panel: inSet ? this.setPanelHTML() : '',
    });
    this.el.select.querySelector('.pg-cloud')?.classList.toggle('dx5-np', !inSet);
    if (Cloud.ready && Cloud.google == null) Cloud.googleOn().then(() => { if (this.screen === 'cloud') this.showCloud(); });
  },

  async cloudAct(act, el) {
    switch (act) {
      case 'signin': Cloud.signIn(); return;
      case 'save': {
        const r = await Cloud.push();
        if (r === 'same') { Cloud.patch({ at: Date.now() }); Cloud.status = 'saved'; }
        if (r === 'saved' || r === 'same') this.toast('Saved online.');
        if (this.screen === 'cloud') this.showCloud();
        return;
      }
      case 'load':
        // ask once more on the button itself so a stray tap can't replace anything
        el.dataset.cact = 'load-yes'; el.textContent = 'Tap again: replace this device\'s game'; el.classList.add('danger');
        return;
      case 'load-yes':
        if (!(await Cloud.load())) this.toast(Cloud.status === 'offline' ? 'No connection. Try again when you\'re online.' : 'Loading didn\'t work. Please try again.');
        return;
      case 'take': // the conflict: the cloud's game
        if (!(await Cloud.load())) this.toast('Loading didn\'t work. Please try again.');
        return;
      case 'keep': { // the conflict: this device's game goes up over the cloud's
        el.disabled = true;
        const r = await Cloud.push(true);
        this.toast(r === 'saved' ? 'This device\'s game is saved online now.' : 'Saving didn\'t work. Please try again.');
        this.showCloud();
        return;
      }
      case 'restore':
        el.dataset.cact = 'restore-yes'; el.textContent = 'Tap again: bring back the old game'; el.classList.add('danger');
        return;
      case 'restore-yes': Cloud.restoreBackup(); return;
      case 'signout':
        Cloud.signOut();
        this.toast('Signed out. Your game stays on this device.');
        this.showCloud();
        return;
      case 'delete':
        el.dataset.cact = 'delete-yes'; el.textContent = 'Tap again: delete the cloud save and sign-in'; el.classList.add('danger');
        return;
      case 'delete-yes':
        if (await Cloud.deleteAll()) { Audio.play('door'); this.toast('Your cloud save and sign-in are deleted. Your game stays on this device.'); }
        else this.toast('Deleting didn\'t work. Please try again when you\'re online.');
        this.showCloud();
        return;
    }
  },
};

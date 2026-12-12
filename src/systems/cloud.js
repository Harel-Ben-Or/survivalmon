// Cloud save (1.37): sign in with Google and this player's progress is kept online, in the same Supabase
// project as the Hall of Fame, so the same game goes on on another phone, tablet or computer.
//
// Sign-in is Supabase's Google sign-in with a PKCE code (no library): the page goes to Google and comes
// back with ?code=..., which is swapped for a session (an access token for an hour, and a refresh token
// to get the next one). Saves go through four database functions (tools/cloud.sql) that only ever touch
// the signed-in player's own row.
//
// Each cloud row has a number (rev) that goes up with every save. This device remembers the rev its game
// is built on, and a save only goes up if the cloud still has that rev, so a game played on another
// device is never overwritten by accident: when both changed, the player chooses which game to keep.
// When only the cloud changed (this device was just left alone), the newer game is loaded by itself.
//
// Each player (Profiles) has its own sign-in. A save here is the player's parts (Ranch, town, Shrine,
// best run, Hall of Fame entry and (1.38) a run left open), not the shared settings. During a run the
// game sends it every 30 s and as the app is left (Game), so a run can go on on another device too.
//
// Off unless the page settings hold the project's address and public key (window.SURVIVALMON_RANK). On
// the live site the buttons show only once the project has Google sign-in turned on; anywhere else
// (a computer, the Claude test link) they show, but signing in only works on the live site, as the top
// page (Google's sign-in can't open inside another page).
import { Profiles } from './profiles.js';
import { Meta } from './meta.js';
import { Box } from './collection.js';
import { Shrine } from './shrine.js';
import { Analytics } from './analytics.js';

const CFG = globalThis.SURVIVALMON_RANK || {};
const BASE = String(CFG.url || '').replace(/\/+$/, '');
const APIKEY = String(CFG.key || '');
const LIVE = /\.github\.io$/i.test(location.hostname) && window.top === window;
const PARTS = ['box', 'meta', 'shrine', 'best', 'rank', 'run']; // (1.38) 'run': a run left open (systems/runsave.js)
const PKCE = 'survivelmon.cloud.pkce'; // a sign-in under way: { v (the code verifier), profile, at }
const BACKUP = 'survivelmon.cloud.backup'; // this device's game from before the last load: { profile, at, parts }
const LOADED = 'survivelmon.cloud.loaded'; // (this visit) a cloud game was just loaded: say so after the reload
const KEEPALIVE_MAX = 60000; // a save sent as the page closes must be smaller than this to be sure to arrive
const AUTO_GAP = 20000; // automatic saves at most every 20 s

const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); return true; } catch { return false; } };
const drop = (k) => { try { localStorage.removeItem(k); } catch { /* ignore */ } };
const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
// a short fingerprint of a save, to skip sending the same game twice (FNV-1a and the length)
function hash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return `${(h >>> 0).toString(36)}.${s.length.toString(36)}`; }

// This device's save of a player, as stored
function localParts(id = Profiles.data.active) {
  const parts = {};
  for (const p of PARTS) { const v = read(Profiles.key(p, id)); if (v != null) parts[p] = v; }
  return parts;
}
// A short look at a save, for choosing between two games (and the cloud row's summary)
export function summarize(parts) {
  const box = parts?.box, meta = parts?.meta, best = parts?.best;
  return {
    name: meta?.named ? String(meta.name || '').slice(0, 16) : '',
    played: Math.floor(meta?.played || 0), runs: meta?.runs || 0, mons: box?.mons?.length || 0, coins: Math.floor(meta?.coins || 0),
    gates: meta?.gates || 0, depth: meta?.inf?.best || 0, best: Math.floor(Math.max(best?.time || 0, meta?.bestTime || 0)),
    run: parts?.run?.sum ? { where: String(parts.run.sum.where || ''), time: Math.floor(parts.run.sum.time || 0) } : null, // (1.38) a run waiting
  };
}
const fresh = (s) => !s.runs && !s.mons;

export const Cloud = {
  game: null,
  busy: false, // a save, a load or a sign-in is under way
  status: '', // the last save: 'saved' | 'offline' | 'error' | 'big'
  error: '', // the last sign-in problem, for the Cloud save page
  google: null, // the project has Google sign-in turned on (null: not asked yet)
  forceLive: false, // tests on a computer

  get config() { return !!(BASE && APIKEY); },
  // signing in works here
  get ready() { return this.config && (LIVE || this.forceLive); },
  // the buttons show: on the live site once Google sign-in is on, elsewhere always (to see the page)
  get visible() { return this.config && (this.ready ? this.google === true : true); },
  // this player's link: { email, uid, access, refresh, exp, rev, hash, at, sum, conflict }
  get me() { return read(Profiles.key('cloud')); },
  set me(v) { if (v) write(Profiles.key('cloud'), v); else drop(Profiles.key('cloud')); },
  patch(o) { const m = this.me; if (m) this.me = { ...m, ...o }; },
  get on() { return !!this.me?.refresh; },
  get email() { return this.me?.email || ''; },
  get conflict() { return this.on ? this.me?.conflict || null : null; },
  get savedAt() { return this.me?.at || 0; },
  // this device's game, summed up like the cloud's (for choosing between them)
  here() { return summarize(localParts()); },
  get backup() { const b = read(BACKUP); return b && b.profile === Profiles.data.active && b.parts ? b : null; },
  changed() { this.game?.ui?.cloudChanged?.(); },

  // As the game opens: finish a sign-in that just came back from Google, or bring the save up to date
  async start(game) {
    this.game = game;
    let loaded = false;
    try { loaded = !!sessionStorage.getItem(LOADED); sessionStorage.removeItem(LOADED); } catch { /* ignore */ }
    if (loaded) game.ui?.toast?.('Your game was loaded from the cloud. Welcome back!');
    if (!this.ready) return;
    const q = new URLSearchParams(location.search);
    if (q.has('code') || q.has('error') || /(^|&)error=/.test(location.hash.slice(1))) { await this.finishSignIn(q); return; }
    await this.googleOn();
    this.changed();
    if (this.on) await this.sync();
  },

  // Is Google sign-in turned on in the project? (asked once a visit)
  async googleOn() {
    if (this.google != null || !this.config) return this.google;
    try {
      const r = await fetch(`${BASE}/auth/v1/settings`, { headers: { apikey: APIKEY } });
      const j = await r.json();
      this.google = !!j?.external?.google;
    } catch { /* offline: ask again next time */ }
    return this.google;
  },

  // ------------------------------------------------------------ signing in and out
  async signIn() {
    if (!this.ready || this.busy) return;
    this.busy = true; this.error = ''; this.changed();
    const v = b64url(crypto.getRandomValues(new Uint8Array(32)));
    const challenge = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))));
    write(PKCE, { v, profile: Profiles.data.active, at: Date.now() });
    Analytics.track('cloud', { act: 'signin_start' });
    const back = location.origin + location.pathname; // Google comes back here with ?code=...
    location.href = `${BASE}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(back)}&code_challenge=${challenge}&code_challenge_method=s256`;
  },
  async finishSignIn(q) {
    const hq = new URLSearchParams(location.hash.slice(1));
    const err = q.get('error_description') || q.get('error') || hq.get('error_description') || hq.get('error');
    const code = q.get('code');
    // the address goes back to the game's own (a code works only once)
    const url = new URL(location.href);
    for (const k of ['code', 'error', 'error_code', 'error_description', 'state']) url.searchParams.delete(k);
    try { history.replaceState(history.state, '', url.pathname + url.search); } catch { /* ignore */ }
    const pk = read(PKCE); drop(PKCE);
    if (!code || !pk?.v) {
      if (err) { this.error = /cancel|denied/i.test(err) ? 'Sign-in was cancelled.' : 'Google sign-in didn\'t work. Please try again.'; this.game?.ui?.openCloud?.(); }
      return;
    }
    this.busy = true; this.changed();
    try {
      const r = await fetch(`${BASE}/auth/v1/token?grant_type=pkce`, {
        method: 'POST', headers: { apikey: APIKEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ auth_code: code, code_verifier: pk.v }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.access_token) throw new Error(j.error_description || j.msg || `sign-in ${r.status}`);
      const old = this.me, same = old?.uid && old.uid === j.user?.id;
      this.me = {
        email: j.user?.email || '', uid: j.user?.id || '', access: j.access_token, refresh: j.refresh_token,
        exp: Date.now() + (j.expires_in || 3600) * 1000,
        // signed in again with the same account: this device's place in its saves still counts
        rev: same ? old.rev || 0 : 0, hash: same ? old.hash || '' : '', sum: same ? old.sum || null : null, at: same ? old.at || 0 : 0,
      };
      Analytics.track('cloud', { act: 'signin' });
      this.busy = false;
      await this.googleOn();
      await this.sync(true);
    } catch (e) {
      this.error = 'Google sign-in didn\'t work. Please try again.';
      console.warn('cloud sign-in', e);
    }
    this.busy = false;
    this.game?.ui?.openCloud?.();
  },
  // Sign out: the game stays on this device; the cloud keeps its copy
  signOut() {
    const m = this.me;
    if (m?.access) fetch(`${BASE}/auth/v1/logout`, { method: 'POST', headers: { apikey: APIKEY, Authorization: `Bearer ${m.access}` } }).catch(() => {});
    this.endSession();
    Analytics.track('cloud', { act: 'signout' });
  },
  // the sign-in is over (signed out, or it ran out): remember which save this device had, without the keys
  endSession() { this.patch({ access: null, refresh: null, exp: 0, conflict: null }); this.changed(); },

  // A good access token, refreshed when it's about to run out (null: signed out or offline)
  async token() {
    const m = this.me;
    if (!m?.refresh) return null;
    if (m.access && m.exp - 60000 > Date.now()) return m.access;
    if (!this.refreshing) {
      this.refreshing = (async () => {
        try {
          const r = await fetch(`${BASE}/auth/v1/token?grant_type=refresh_token`, {
            method: 'POST', headers: { apikey: APIKEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: m.refresh }),
          });
          const j = await r.json().catch(() => ({}));
          if (r.ok && j.access_token) {
            this.patch({ access: j.access_token, refresh: j.refresh_token || m.refresh, exp: Date.now() + (j.expires_in || 3600) * 1000, email: j.user?.email || m.email });
            return j.access_token;
          }
          if (r.status >= 400 && r.status < 500) this.endSession(); // signed out somewhere else, or the account is gone
          return null;
        } catch { return null; } finally { this.refreshing = null; }
      })();
    }
    return this.refreshing;
  },
  async rpc(fn, body = {}, opts = {}) {
    const t = await this.token();
    if (!t) throw new Error('signed out');
    const r = await fetch(`${BASE}/rest/v1/rpc/${fn}`, {
      method: 'POST', headers: { apikey: APIKEY, Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' },
      body: typeof body === 'string' ? body : JSON.stringify(body), ...opts,
    });
    if (!r.ok) { const e = new Error(`${fn} ${r.status}`); e.status = r.status; e.text = await r.text().catch(() => ''); throw e; }
    const txt = await r.text();
    return txt ? JSON.parse(txt) : null;
  },

  // ------------------------------------------------------------ saving and loading
  // After signing in and as the game opens: which game is newer?
  async sync(signin = false) {
    if (!this.on) return;
    let head;
    try { head = await this.rpc('cloud_head'); } catch { this.status = 'offline'; this.changed(); return; }
    const me = this.me;
    if (!head || head.rev === me.rev) { await this.push(); return; } // nothing in the cloud yet, or the same game: send what's new
    // The cloud has another game. This device's game is new, or hasn't moved on since it last synced: bring the cloud's here.
    const here = Profiles.summary(Profiles.data.active);
    const idle = me.rev && me.sum && here.runs === me.sum.runs && here.played <= (me.sum.played || 0) + 120;
    if (fresh(here) || idle) { await this.load(); return; }
    // Both changed: the player chooses
    this.patch({ conflict: { rev: head.rev, at: Date.parse(head.at) || 0, summary: head.summary || {} } });
    Analytics.track('cloud', { act: 'conflict', signin });
    this.changed();
    this.game?.ui?.openCloud?.();
  },

  // Send this device's game. force: over whatever the cloud has (the player chose this device's game).
  // closing: the page is closing (a small save is sent so that it still arrives)
  async push(force = false, closing = false) {
    if (!this.on || Profiles.leaving) return 'off';
    if (this.conflict && !force) return 'conflict';
    if (this.busy) return 'busy';
    if (!closing) { Box.save(); Meta.save(); Shrine.save(); } // (closing: Game.saveOnHide just did)
    const parts = localParts(), raw = JSON.stringify(parts), h = hash(raw), me = this.me;
    if (!force && me.rev && h === me.hash) return 'same';
    const sum = summarize(parts);
    const body = `{"p_data":{"v":1,"parts":${raw}},"p_summary":${JSON.stringify({ ...sum, ver: globalThis.SURVIVALMON_VERSION || '' })},"p_base":${force ? -1 : me.rev || 0}}`;
    this.busy = true; this.changed();
    try {
      const rev = await this.rpc('cloud_put', body, closing && body.length < KEEPALIVE_MAX ? { keepalive: true } : {});
      if (rev > 0) { this.patch({ rev, hash: h, at: Date.now(), sum, conflict: null }); this.status = 'saved'; return 'saved'; }
      // another device saved since: the player chooses (sync asks)
      this.busy = false;
      await this.sync();
      return 'conflict';
    } catch (e) {
      this.status = e.status === 413 || /too big/.test(e.text || '') ? 'big' : navigator.onLine === false || !e.status ? 'offline' : 'error';
      return 'error';
    } finally { this.busy = false; this.changed(); }
  },
  // After a run and as the app goes to the background (Game): a save now and then, never two at once
  autoSave(closing = false) {
    if (!this.on || this.conflict) return;
    const now = Date.now();
    clearTimeout(this.timer);
    if (!closing && now - (this.lastAuto || 0) < AUTO_GAP) { this.timer = setTimeout(() => this.autoSave(), AUTO_GAP); return; }
    this.lastAuto = now;
    this.push(false, closing);
  },

  // Bring the cloud's game to this device (this device's game is kept as a backup), then start again
  async load() {
    if (!this.on || this.busy) return false;
    this.busy = true; this.changed();
    try {
      const row = await this.rpc('cloud_get');
      const parts = row?.data?.parts;
      if (!parts || typeof parts !== 'object' || !parts.meta) throw new Error('no save in the cloud');
      return this.apply(parts, row.rev);
    } catch (e) {
      console.warn('cloud load', e);
      this.status = navigator.onLine === false || !e.status ? 'offline' : 'error';
      return false;
    } finally { this.busy = false; this.changed(); }
  },
  // Write a game into this player's save and restart the game on it
  apply(parts, rev, backup = true) {
    const id = Profiles.data.active, old = localParts(id);
    if (backup) { drop(BACKUP); write(BACKUP, { profile: id, at: Date.now(), parts: old }); } // (if there's no room, the load still goes on)
    const put = (ps) => PARTS.every((p) => (ps[p] != null ? write(Profiles.key(p, id), ps[p]) : (drop(Profiles.key(p, id)), true)));
    if (!put(parts)) { put(old); this.status = 'error'; return false; } // no room on the device: everything as it was
    drop(Profiles.key('pending', id)); // (the run left open, if any, came with the parts: 1.38)
    Profiles.leaving = true; // the game still in memory must not be saved over the new one
    this.patch({ rev, hash: hash(JSON.stringify(localParts(id))), at: Date.now(), sum: summarize(parts), conflict: null });
    Analytics.track('cloud', { act: 'load' });
    try { sessionStorage.setItem(LOADED, '1'); sessionStorage.setItem('survivalmon.picked', '1'); } catch { /* ignore */ }
    this.reload();
    return true;
  },
  reload() { location.reload(); }, // (tests stop it)
  // Undo a load: this device's old game comes back (and the player chooses again which one to keep)
  restoreBackup() {
    const b = this.backup;
    if (!b) return false;
    drop(BACKUP);
    if (this.on) this.patch({ rev: 0, sum: null }); // the next save asks which game to keep
    return this.apply(b.parts, 0, false);
  },
  // Delete the cloud save and the sign-in (the game on this device stays)
  async deleteAll() {
    if (!this.on || this.busy) return false;
    this.busy = true; this.changed();
    try {
      await this.rpc('cloud_delete_me');
      this.me = null;
      Analytics.track('cloud', { act: 'delete' });
      return true;
    } catch (e) {
      console.warn('cloud delete', e);
      return false;
    } finally { this.busy = false; this.changed(); }
  },
};

// Downloads that can't get stuck (1.78). A phone freezes a page you switch away from, and iPhones often never finish what it
// was downloading: no answer and no error, so the loading screen waited forever (on December 23, 2026, 129 of 129 iPhones that
// kept the page open got in, and 14 of 54 that left it for a moment). So the game sees every piece that arrives: when nothing
// comes any more, what is still missing is asked for again, and the first whole answer counts. A slow connection that keeps
// delivering, however slowly, is left alone.
const waiting = new Set();                 // asked for and not here yet
const RETRY = [0, 300, 1500, 4000];        // after an error: how long until the next try (ms)
const MAX_FAILS = RETRY.length, MAX_ASKS = 5;
let lastByte = Date.now(), backAt = 0, timer = 0;
// again: how often something had to be asked for twice; away: how often the page was left meanwhile (for the play stats)
export const Net = { again: 0, away: 0, get waiting() { return waiting.size; } };

const offline = () => navigator.onLine === false;
// A second try goes to an address of its own: with the same one the browser may wait for the first try's answer
const fresh = (url, n) => (n > 1 ? `${url}${url.includes('?') ? '&' : '?'}r=${Date.now()}${n}` : url);

// The whole file as bytes with their type, or null when there is no such file
async function read(url, signal, tick) {
  const r = await fetch(url, { signal });
  tick();
  if (!r.ok) { if (r.status >= 500 || r.status === 429) throw new Error(`${r.status}`); return null; }
  const type = r.headers.get('content-type') || '';
  if (!r.body?.getReader) return new Blob([await r.arrayBuffer()], { type });
  const parts = [], from = r.body.getReader();
  for (;;) {
    const { done, value } = await from.read();
    if (done) return new Blob(parts, { type });
    tick(); parts.push(value);
  }
}
// src's file, made into something by `make` (a promise); null if it can't be had. must: the game can't start without it
function ask(src, make, must = false) {
  return new Promise((resolve) => {
    const a = { must, asks: 0, fails: 0, at: 0, tries: [] }; // at: when it was last asked for or gave a sign of life
    const tick = () => { a.at = lastByte = Date.now(); };
    a.done = (v, n = 0, began = 0) => {
      if (!waiting.delete(a)) return;
      for (const [i, t] of a.tries.entries()) if (i !== n - 1) t.abort(); // the tries that lost
      resolve(v);
      // a second try came through while others, asked for before it, are silent: those are dead, so all of them again
      if (n > 1) for (const o of waiting) if (o.at < began && o.asks < MAX_ASKS) o.go();
    };
    a.go = () => {
      const stop = new AbortController(), n = a.tries.push(stop), began = Date.now();
      a.asks++; a.at = began;
      if (n > 1) Net.again++;
      read(fresh(src, n), stop.signal, tick).then((blob) => (blob ? make(blob) : null)).then((v) => a.done(v, n, began), () => {
        if (!waiting.has(a) || ++a.fails < a.asks) return; // it is here, or another try is still out
        // (with no connection at all the game starts with what the phone has kept)
        if (a.fails >= (offline() ? 2 : MAX_FAILS)) { a.done(null); return; }
        setTimeout(() => { if (waiting.has(a) && a.fails >= a.asks) a.go(); }, RETRY[a.fails]);
      });
    };
    waiting.add(a);
    a.go();
    timer ||= setInterval(watch, 700);
  });
}

// Every now and then: is something stuck?
let quietSince = 0;
function watch() {
  if (!waiting.size) { clearInterval(timer); timer = 0; return; }
  if (document.hidden || offline()) return;
  const now = Date.now(), quiet = now - Math.max(lastByte, quietSince), stuck = [];
  for (const a of waiting) {
    const silent = now - a.at;
    // asked for before you left the page, and you are back: not much patience. Else when nothing at all arrives any more, or
    // this one stays silent while others keep coming
    if (a.at < backAt ? now - backAt > 1500 && quiet > 1200 : (quiet > 6000 && silent > 6000) || silent > 25000) stuck.push(a);
  }
  if (!stuck.length) return;
  // a few at a time: once one of them comes through, the rest are asked for again too (a.done)
  const few = waiting.size <= 5 && ![...waiting].some((a) => a.must);
  for (const a of stuck.slice(0, 4)) {
    if (a.asks < (few ? 3 : MAX_ASKS)) a.go();
    else if (few) a.done(null); // everything else is here and this one never comes: on without it
  }
  quietSince = now; // (and give those a moment)
  if (!few && now - lastByte > 20000) window.dispatchEvent(new Event('survivalmon-stuck')); // nothing for 20 s: the loading screen starts over (index.html)
}
const back = () => { if (!document.hidden) backAt = Date.now(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) back(); else if (waiting.size) Net.away++; });
addEventListener('pageshow', (e) => { if (e.persisted) back(); });
addEventListener('online', back);

// ---------------------------------------------------------------- what the game downloads
// A picture. onImg: called with the Image before it is filled (gfx/art.js notes its name there)
export const getImage = (src, onImg, must) => ask(src, (blob) => new Promise((ok, fail) => {
  const img = new Image(), url = URL.createObjectURL(blob);
  onImg?.(img);
  img.onload = () => { URL.revokeObjectURL(url); ok(img); };
  img.onerror = () => { URL.revokeObjectURL(url); fail(new Error('not a picture')); };
  img.src = url;
}), must);
export const getJSON = (src) => ask(src, async (blob) => JSON.parse(await blob.text()));
export const getBytes = (src) => ask(src, (blob) => blob.arrayBuffer());

// ---------------------------------------------------------------- later
// What isn't needed to start is fetched once the game is up, in the order it was added, a few at a time.
const later = [], LANES = 4;
let open = false, busy = 0;
function next() {
  while (open && busy < LANES && later.length) {
    const job = later.shift();
    busy++;
    Promise.resolve().then(job).catch(() => { /* it is fetched when it is needed */ }).finally(() => { busy--; next(); });
  }
}
export function fetchLater(...jobs) { later.push(...jobs); next(); }
export function fetchSoon(...jobs) { later.unshift(...jobs); next(); } // before what is already in the line
export function startLater() { open = true; next(); }

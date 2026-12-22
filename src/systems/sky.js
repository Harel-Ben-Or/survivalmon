// (1.75) The town's sky: what time of day it is in Hearthvale, and what weather. Both are the player's own (the owner's wish):
// - The time is the player's real clock, with the real sunrise and sunset of their city. The city comes from the phone's
//   time zone ("Asia/Jerusalem"), never from a location: nothing is asked and nothing about the player is sent anywhere.
//   Worked out here, so it's right with no internet too.
// - The weather is that city's real weather. One job on our server asks for the weather of every city in the list a few
//   times a day (README, "The town's sky") and keeps one small public list; the game reads the whole list, so not even our
//   own server learns which city is yours. With no internet, or no fresh list, the town makes up its own weather, which
//   changes every few hours.
// Only for looks: it changes nothing about the game, and runs keep their own day and night.
// Settings: skyTime 'real' | 'day'; skyWeather 'real' | 'mix' | 'off'; skyZone: another city, picked by the player.
import { CITIES, OLD_ZONES, cityName } from '../content/cities.js';
import { CHRISTMAS, christmasAt } from '../content/season.js';

const CFG = globalThis.SURVIVALMON_RANK || {};
const KEY = 'survivelmon.sky.v1'; // the last list read, on this device
const HOST = globalThis.location?.hostname || '';
const ONLINE = /\.github\.io$/i.test(HOST) || /^(localhost|127\.0\.0\.1)$/.test(HOST); // (the private test link can't go online)
const TEST = !/\.github\.io$/i.test(HOST);
const FRESH = 8 * 3600e3, AGAIN = 45 * 60e3; // a list is used for 8 hours; a newer one is looked for after 45 minutes
export const KINDS = { clear: 'Clear', clouds: 'Clouds', rain: 'Rain', storm: 'Storm', snow: 'Snow', fog: 'Fog' };
const CODE = { c: 'clear', l: 'clouds', r: 'rain', t: 'storm', s: 'snow', f: 'fog' };
export const TIMES = { dawn: 'Morning', day: 'Day', dusk: 'Sunset', night: 'Night' };

const clamp = (v) => Math.max(0, Math.min(1, v)), smooth = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); };
const RAD = Math.PI / 180;
let formats = {};
function clockIn(zone, at) {
  const f = (formats[zone] ||= new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }));
  const [h, m] = f.format(at).split(':');
  return +h + +m / 60;
}
const deviceZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; } };
// a number in 0..1 that is the same for everyone for the same words
function dice(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; }

// Half the length of the day (hours) and the clock time when the sun is highest, for a place on a day.
export function sunAt(lat, lon, at, hour) {
  const d = new Date(at), N = Math.floor((at - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5) + 1;
  const dec = -23.44 * Math.cos((360 / 365) * (N + 10) * RAD) * RAD, B = (360 / 364) * (N - 81) * RAD;
  const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B); // the sun is a few minutes early or late
  const utc = d.getUTCHours() + d.getUTCMinutes() / 60, off = ((hour - utc + 36) % 24) - 12; // hours ahead of UTC (-12..12)
  const c = (Math.sin(-0.833 * RAD) - Math.sin(lat * RAD) * Math.sin(dec)) / (Math.cos(lat * RAD) * Math.cos(dec));
  // far north and south the sun can stay up or down for weeks: there's always some day and some night in town
  const half = Math.max(2, Math.min(10.5, Math.acos(Math.max(-1, Math.min(1, c))) / RAD / 15));
  return { noon: 12 - lon / 15 + off - eot / 60, half };
}

export const Sky = {
  settings: {}, // the game's settings (game.js hands them over)
  data: null, asked: 0,

  get zone() {
    const own = this.settings.skyZone;
    if (own && CITIES[own]) return own;
    const z = deviceZone();
    return CITIES[z] ? z : OLD_ZONES[z] || null;
  },
  get city() { const z = this.zone; return z ? cityName(z) : null; },
  hour(at = Date.now()) { const z = this.settings.skyZone && this.zone; const d = new Date(at); return z ? clockIn(z, d) : d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; },

  // night 0..1, and how golden the light is around sunrise (dawn) and sunset (dusk)
  light(at = Date.now()) {
    const T = TEST && this.settings.skyTest?.time; // (the test link's buttons)
    if (T) return { night: +(T === 'night'), dawn: +(T === 'dawn'), dusk: +(T === 'dusk') };
    if (this.settings.skyTime === 'day') return { night: 0, dawn: 0, dusk: 0 };
    const h = this.hour(at), z = this.zone, S = z ? sunAt(...CITIES[z], at, h) : { noon: 12.5, half: 6 };
    const from = ((h - S.noon + 36) % 24 + 24) % 24 - 12; // hours from the middle of the day
    const x = Math.abs(from) - S.half; // hours since sunset (or until sunrise)
    const gold = smooth(1 - Math.abs(x + 0.1) / 1.1);
    return { night: smooth((x + 0.2) / 0.95), dawn: from < 0 ? gold : 0, dusk: from < 0 ? 0 : gold };
  },
  sunTimes(at = Date.now()) {
    const z = this.zone;
    if (!z) return null;
    const S = sunAt(...CITIES[z], at, this.hour(at));
    return { rise: (S.noon - S.half + 24) % 24, set: (S.noon + S.half + 24) % 24 };
  },

  // ------------------------------------------------------------ the weather
  weather(at = Date.now()) {
    const T = TEST && this.settings.skyTest?.kind, mode = this.settings.skyWeather || 'real';
    if (T) return T;
    if (mode === 'off') return 'clear';
    const kind = (mode === 'real' && this.realWeather(at)) || this.madeUp(at);
    return (kind === 'rain' || kind === 'storm') && this.christmas(at) ? 'snow' : kind; // (at Christmas rain falls as snow)
  },
  christmas(at = Date.now()) {
    const T = TEST && this.settings.skyTest?.xmas;
    return T ? T === 'on' : CHRISTMAS.on && christmasAt(at);
  },
  // snow lies on the ground and the roofs: while it snows, and all through Christmas
  white() { return this.weather() === 'snow' || this.christmas(); },
  realWeather(at = Date.now()) {
    const D = (this.data ||= this.stored()), z = this.zone;
    if (!D || !z || at - D.at > FRESH) return null;
    return CODE[D.w[z]] || null;
  },
  // Weather of the town's own: a new one every 3 hours, snow only where and when it could be cold
  madeUp(at = Date.now()) {
    const z = this.zone || 'x', block = Math.floor(at / 108e5), r = dice(`${z}:${block}`), [lat] = CITIES[z] || [40];
    const month = new Date(at).getUTCMonth(), winter = lat > 0 ? month >= 10 || month <= 2 : month >= 4 && month <= 8;
    if (r < 0.46) return 'clear';
    if (r < 0.66) return 'clouds';
    if (r < 0.82) return 'rain';
    if (r < 0.88) return 'storm';
    if (r < 0.94) return 'fog';
    return winter && Math.abs(lat) > 33 ? 'snow' : 'rain';
  },

  stored() { try { const d = JSON.parse(localStorage.getItem(KEY)); return d && d.w && +d.at ? d : null; } catch { return null; } },
  // Look for a newer list (on coming to town, and now and then while there). Never in the way: a failure changes nothing.
  async refresh(now = Date.now()) {
    if (!ONLINE || !CFG.url || (this.settings.skyWeather || 'real') !== 'real') return;
    this.data ||= this.stored();
    if (now - this.asked < 5 * 60e3 || (this.data && now - this.data.at < AGAIN)) return;
    this.asked = now;
    try {
      const r = await fetch(`${CFG.url}/rest/v1/town_sky?select=at,w,src&id=eq.1`, { headers: { apikey: CFG.key } });
      const [row] = r.ok ? await r.json() : [];
      const at = Date.parse(row?.at);
      if (!row?.w || typeof row.w !== 'object' || !at) return;
      this.data = { at, w: row.w, src: String(row.src || '').slice(0, 60) };
      try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* full or blocked: it's read again next time */ }
    } catch { /* offline: the town's own weather */ }
  },
  // one line for Settings: the city, and whether the weather is the real one
  say() {
    const real = (this.settings.skyWeather || 'real') === 'real' && this.realWeather();
    return `${this.city || 'Your city'} now: ${KINDS[this.weather()].toLowerCase()}${real ? '' : (this.settings.skyWeather || 'real') === 'real' ? ' (made up until the real one comes in)' : ''}${this.christmas() ? '. Christmas: the town stays white until January 6' : ''}`;
  },
};

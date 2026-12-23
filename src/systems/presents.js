// (1.76) The day's present under the big tree at Christmas (content/presents.js says what is in it). One a day by the player's own
// calendar, for everyone who has been on a real run (Moss tells them then). A day that was missed is gone.
// Meta.data.presents = { y: the year this Christmas began, i: the last day taken, n: how many in all }. Only a later day than the
// last one gives a present, so turning the clock back (or flying west over midnight) gives nothing twice.
import { Meta } from './meta.js';
import { Daily } from './daily.js';
import { Chests } from './chests.js';
import { Sky } from './sky.js';
import { Box, rollSkills } from './collection.js';
import { Shrine } from './shrine.js';
import { Analytics } from './analytics.js';
import { PRESENTS, PRESENT_LAND, BIG_PRESENT, presentDay } from '../content/presents.js';
import { CHRISTMAS_GIFT } from '../content/costumes.js';
import { CHESTS } from '../content/chests.js';
import { SPECIES } from '../content/species.js';

const year = (d) => d.getFullYear() - (d.getMonth() ? 0 : 1); // the year this Christmas began
const a = (s) => `${/^[AEIOU]/.test(s) ? 'an' : 'a'} ${s}`;
export const Presents = {
  // today's: { y, i, r (what is in it) }, or null outside Christmas
  day(at = Date.now()) {
    if (!Sky.christmas(at)) return null;
    const d = new Date(at), i = presentDay(d);
    return i < 0 ? null : { y: year(d), i, r: PRESENTS[i] };
  },
  // today's if it's still there to open
  get ready() {
    if (!((Meta.data.runs || 0) > (Meta.data.arriveRuns || 0))) return null; // (the road to Hearthvale isn't a run)
    const T = this.day(), S = Meta.data.presents;
    return T && (!S || T.y > S.y || (T.y === S.y && T.i > S.i)) ? T : null;
  },
  // (1.79) the big one: once a Christmas (Meta.data.bigPresent = its year), given the moment it is opened
  get bigReady() { return Sky.christmas() && (Meta.data.runs || 0) > (Meta.data.arriveRuns || 0) && (Meta.data.bigPresent || 0) < year(new Date()); },
  openBig() {
    if (!this.bigReady) return null;
    const left = Meta.luckLeft();
    Meta.data.bigPresent = year(new Date());
    Meta.data.xmasLuck = Date.now() + left + BIG_PRESENT.luck * 3600000;
    Meta.giveCostume(CHRISTMAS_GIFT);
    const chest = Chests.present(BIG_PRESENT.chest, PRESENT_LAND);
    Daily.pay({ shards: BIG_PRESENT.shards });
    Meta.save();
    Analytics.track('big_present', { runs: Meta.data.runs || 0 });
    return { ...BIG_PRESENT, chest };
  },
  tomorrow(T) { return PRESENTS[T.i + 1] || null; },
  // Opens it: everything is in the save before anything is shown. Returns { ...today, chest, mon } or null
  open() {
    const T = this.ready;
    if (!T) return null;
    const { chest, hatch, ...pay } = T.r;
    Meta.data.presents = { y: T.y, i: T.i, n: (Meta.data.presents?.n || 0) + 1 };
    if (chest != null) T.chest = Chests.present(chest, PRESENT_LAND);
    if (hatch) T.mon = Box.hatchNow({ species: hatch[0], skills: rollSkills(hatch[0], { odds: Shrine.odds() }) });
    if (Object.keys(pay).length) Daily.pay(pay); else Meta.save();
    Analytics.track('present_open', { day: T.i + 1, n: Meta.data.presents.n });
    return T;
  },
  // in words: "a Silver chest", "a Snowpip egg", "a Star chest and 500 Skyfall Shards"
  say(r) {
    const L = [];
    if (r.chest != null) L.push(`${a(CHESTS[r.chest].name)} chest`);
    if (r.hatch) L.push(`${a(SPECIES[r.hatch[0]].name)} egg`);
    if (r.shards) L.push(`${r.shards.toLocaleString('en-US')} Skyfall Shards`);
    if (r.spirit) L.push(`${r.spirit.toLocaleString('en-US')} Spirit Drops`);
    return L.join(' and ');
  },
};

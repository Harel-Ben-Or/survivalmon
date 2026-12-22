// (1.77) How a new game begins once the opening has been told: 'walk', the road to Hearthvale (world/story_road.js), or 'fight',
// half a minute in the ruins that ends by itself (world/first_fight.js). On December 22, 2026, 59 of 165 new players stopped on
// the walk, so the owner has both tried side by side: a new player gets one of the two by chance, and the play stats say which
// one (never who). TEST false: everyone gets EVERYONE.
import { Meta } from './meta.js';

export const TEST = true, SHARE = 0.5, EVERYONE = 'walk'; // SHARE: how many of the new players get the fight
const KEY = 'survivelmon.firstStart', KINDS = ['walk', 'fight'];
const HOST = globalThis.location?.hostname || '', MINE = !/\.github\.io$/i.test(HOST); // (localhost and the private test link can pick one: settings.firstStart)

export const FirstStart = {
  // picked as the opening begins, once for this device: another player on it, or the same one after a restart, gets the same
  pick(settings) {
    let k = null;
    if (MINE && KINDS.includes(settings?.firstStart)) k = settings.firstStart;
    else if (!TEST) k = EVERYONE;
    else {
      try { k = localStorage.getItem(KEY); } catch { /* no storage: by chance each time */ }
      if (!KINDS.includes(k)) { k = Math.random() < SHARE ? 'fight' : 'walk'; try { localStorage.setItem(KEY, k); } catch { /* the save remembers it too */ } }
    }
    Meta.data.start = k; Meta.save();
    return k;
  },
  // (a game begun before 1.77 was on the road)
  get kind() { return KINDS.includes(Meta.data.start) ? Meta.data.start : 'walk'; },
  // what the play stats note with everything this player does: nothing for games begun before the test
  get note() { return TEST && KINDS.includes(Meta.data.start) ? { start: Meta.data.start } : null; },
};

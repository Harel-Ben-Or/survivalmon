// (1.76, the owner, Dec 22) A present every day of Christmas: it lies in front of the big tree in the square, from December 1 to
// January 6. The list goes by the date, the same for everyone and with nothing left to chance: a treasure chest, an egg, Skyfall
// Shards and Spirit Drops in turn, and more on December 25 and January 1. systems/presents.js gives them, ui/presents_ui.js shows
// them. The amounts keep to the login calendar's (systems/daily.js LOGIN: 100 to 500 shards a day).
// chest: its tier (content/chests.js: 1 Silver, 2 Gold, 3 Star), always the Windy Highlands' own, a sleigh in the snow;
// hatch: whose egg; shards, spirit: how many.
const SILVER = { chest: 1 }, SHARDS = { shards: 200 }, SPIRIT = { spirit: 500 }, egg = (sp) => ({ hatch: [sp] });
export const PRESENT_LAND = 'storm';
// (1.79, the owner, Dec 23) The big Christmas present: once for everyone who comes to town at Christmas (a new player's waits until
// the first run is done). The Santa costumes (content/costumes.js), a chest, shards, and wild survivalmons twice as often for that
// many hours, like the welcome gift (Meta.luckMult); what is left of that one comes on top.
export const BIG_PRESENT = { chest: 3, shards: 1000, luck: 48 };
export const PRESENTS = [
  SILVER, egg('glimmoth'), SHARDS, SPIRIT, SILVER, egg('ferrit'), SHARDS, SPIRIT,       // December 1 to 8
  SILVER, egg('pebblet'), SHARDS, SPIRIT, SILVER, egg('puddlit'), SHARDS, SPIRIT,       // 9 to 16
  SILVER, egg('leafkit'), SHARDS, SPIRIT, SILVER, egg('emberpup'), SHARDS, SPIRIT,      // 17 to 24
  { chest: 3, shards: 500 },                                                            // Christmas Day
  egg('snowpip'), SHARDS, SPIRIT, SILVER, egg('cometail'), SHARDS,                      // 26 to 31
  { chest: 2, shards: 300 },                                                            // New Year's Day
  egg('lumilamb'), SHARDS, SPIRIT, egg('drakling'), SILVER,                             // January 2 to 6
];
// a day's place in the list, or -1: 0 is December 1, 36 is January 6
export const presentDay = (d) => { const m = d.getMonth() + 1, n = d.getDate(), i = m === 12 ? n - 1 : m === 1 ? n + 30 : -1; return i < PRESENTS.length ? i : -1; };

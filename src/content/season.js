// (1.75) The town dresses up for the season. Christmas lasts from December 1 to January 6, by the player's own calendar:
// Hearthvale lies under snow whatever the weather, every building has its lights and wreaths on (content/town_xmas.js), a
// big tree stands in the middle of the square, and rain falls as snow. Only for looks. Outside those days nothing of it
// is loaded. on: false keeps it all shut, whatever the date (it comes as an update of its own: the owner's wish).
export const CHRISTMAS = { on: false, from: 1201, to: 106 }; // month * 100 + day
export function christmasAt(at = Date.now()) {
  const d = new Date(at), n = (d.getMonth() + 1) * 100 + d.getDate();
  return n >= CHRISTMAS.from || n <= CHRISTMAS.to;
}
// What stands around town at Christmas: [picture, x, y in tiles, the width and depth of ground it blocks (0: you walk past it)]
export const CHRISTMAS_THINGS = [
  ['xsleigh', 36.2, 24.5, 48, 12], ['xcocoa', 22.4, 25.3, 46, 14],
  ['xsnowman', 20.4, 22.6, 0], ['xsnowman', 43.6, 25.6, 0], ['xsnowman', 31.7, 34.2, 0], ['xsnowman', 12.6, 26.6, 0],
  ['xmini', 26.4, 8.6, 0], ['xmini', 31.6, 8.6, 0], ['xmini', 26.4, 43.8, 0], ['xmini', 31.6, 43.8, 0], ['xmini', 11.4, 32.7, 0], ['xmini', 17.4, 32.7, 0], 
  ['xmini', 9.8, 26.2, 0],
  ['xgifts', 38.4, 17.6, 0], ['xgifts', 24.6, 13.2, 0], ['xgifts', 36.8, 35.4, 0], ['xgifts', 15.4, 23, 0],
  ['xcane', 25.4, 20.2, 0], ['xcane', 32.6, 20.2, 0], ['xcane', 26.9, 25.3, 0], ['xcane', 31.1, 25.3, 0], ['xcane', 26.9, 30.4, 0], ['xcane', 31.1, 30.4, 0], ['xcane', 26.9, 35, 0], ['xcane', 31.1, 35, 0],
  ['xcane', 11.6, 22.4, 0], ['xcane', 46.4, 22.4, 0],
];
// (1.76) where the day's present lies (content/presents.js): in front of the big tree, in tiles
export const PRESENT_AT = [29, 23.4];
// Santa hats for the four golden statues by the Hall of Fame: [x, y] of the hat's brim in px, and the row its statue stands on (tiles)
export const CHRISTMAS_HATS = [[667, 205, 14.7], [695, 238, 16.3], [768, 237, 16.4], [792, 218, 15.1]];
// Strings of colored lights over the roads, from lantern to lantern: [x, y] in tiles
export const CHRISTMAS_STRINGS = [[29, 9], [29, 28], [29, 32.6], [29, 37.4], [29, 41.8]];

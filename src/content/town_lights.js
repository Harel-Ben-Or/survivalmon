// (1.75) Where the lights are on the things in town, by sprite: [x, y] in art px from the picture's top left, how far each
// lights (world px), its color. The Lantern Town buildings' come with their sheet (town_sheet.js), as tw_<name>.
import { TOWN_SHEET, TOWN_GLOW } from './town_sheet.js';
export const TOWN_LIGHTS = {

  xtree: [[90, 24, 40, 'fire'], [90, 120, 78, 'fire', 0.1], [50, 210, 62, 'warm', 0.1], [130, 210, 62, 'warm', 0.1]], xcocoa: [[60, 50, 44, 'fire']], xmini: [[24, 40, 22, 'warm', 0.1]], // (at Christmas)
  town_portal: [[80, 48, 46, 'purple'], [81, 100, 50, 'purple']],
};
for (const [n, list] of Object.entries(TOWN_GLOW)) {
  const ax = TOWN_SHEET[n][4], w = TOWN_SHEET[n][2];
  TOWN_LIGHTS[`tw_${n}`] = list.map(([dx, y, r, col = 'warm']) => [ax + dx, y, r, col]);
  if (n === 'lantern') TOWN_LIGHTS.tw_lantern_l = list.map(([dx, y, r, col = 'warm']) => [w - ax - dx, y, r, col]); // (hung on the left)
}

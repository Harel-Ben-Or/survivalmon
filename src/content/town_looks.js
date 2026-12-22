// (1.75) How each building in town looks at each level: the sprite to draw (gfx/art.js cuts them from the Lantern Town
// sheet, content/town_sheet.js). One that grows has a list, by level (looks[level - 1]).
const five = (n) => [1, 2, 3, 4, 5].map((k) => `tw_${n}_${k}`);
export const TOWN_LOOKS = {
  gate: five('gate'), training: five('training'), workshop: five('workshop'), shrine: five('shrine'), clinic: five('clinic'),
  merchant: five('merchant'), hatchery: five('hatchery'), ranch: five('ranch'),
  survilection: 'tw_library', hall: 'tw_hall', vault: 'tw_vault', watchtower: 'tw_watchtower', portal: 'town_portal',
};
export function townLook(id, level = 1) {
  const l = TOWN_LOOKS[id];
  return Array.isArray(l) ? l[Math.min(l.length, Math.max(1, level || 1)) - 1] : l;
}

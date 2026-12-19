// (Dec 19) The Legendaries: three very rare survivalmons of the Aurora Vale, their evolutions and the three breeds two
// different Legendaries make. The owner's rules: a Legendary breeds only with another Legendary, from Lv 70, 2 times in
// all, and its parents stay; it evolves at Lv 55 and Lv 80; a breed hatches at Lv 25 and evolves at Lv 65 and Lv 85.
// Attack next to today's level 3 breed at the same level (= 100%): a Legendary 70 / 105 / 120%, a breed 90 / 115 / 135%.
// Off (live: false) they don't exist anywhere in the game.
export const LEGENDS = { live: true };

// form 0, 1, 2: at: the level it evolves INTO the next form; rel: its Attack next to a level 3 breed's
const SOLO = { at: [55, 80], rel: [0.7, 1.05, 1.2], pts: [2, 3.5, 5] };
const PAIR = { at: [65, 85], rel: [0.9, 1.15, 1.35], pts: [1.5, 2, 2.5] }; // (points for each parent's weapon)

// [id, name, description] of the three forms; q: the attack's numbers, dmg = a level 3 breed's of that kind (x rel);
// grow: what each evolution adds; run: what brings its damage in a run to its rel (measured: mockups/legends/fx/test_run.mjs)
const FORMS = {
  stormgryph: { types: ['storm'], arch: 'roller', hp: 318, power: ['bolt'], fly: true,
    unique: { name: 'Thunder Dive', desc: 'Swoops through a line of foes.' }, q: { dmg: 91, cd: 2.8, range: 160, speed: 280, time: 0.7, knock: 120 }, grow: {},
    forms: [['stormgryph', 'Stormgryph', 'Half eagle, half lion, and wherever it lands a storm is not far behind.'], ['thundergryph', 'Thundergryph', 'Its feathers crackle, and its cry is the thunder.'], ['thronegryph', 'Thronegryph', 'The king of the storm. Clouds part for it.']] },
  astrawhale: { types: ['cosmic', 'water'], arch: 'lobber', hp: 250, power: ['wave'], fly: true,
    unique: { name: 'Stardust Spout', desc: 'Blows stardust that rains down on foes.' }, q: { dmg: 27, cd: 2.2, range: 160, radius: 30, dur: 3, tick: 0.5, count: 3, chill: 1 }, grow: { radius: 3 }, run: [1.14, 0.8, 0.85],
    forms: [['astrawhale', 'Astrawhale', 'It swims through the night sky as if it were the sea.'], ['novawhale', 'Novawhale', 'A small sun burns under its skin.'], ['cosmowhale', 'Cosmowhale', 'Whole galaxies sleep on its back.']] },
  iriswyrm: { types: ['light'], arch: 'aura', hp: 230, power: ['prism'], fly: true,
    unique: { name: 'Rainbow Coil', desc: 'A ring of rainbow light that hurts every foe around it.' }, q: { dmg: 34, tick: 0.5, radius: 52, color: '#ffe27a' }, grow: { radius: 2 }, run: [1.35, 1.2, 1.1],
    forms: [['iriswyrm', 'Iriswyrm', 'Where the rainbow touches the ground, it sleeps.'], ['spectrawyrm', 'Spectrawyrm', 'Every scale holds a colour of its own.'], ['seraphwyrm', 'Seraphwyrm', 'It carries the first light of morning.']] },
  tidegryph: { pair: ['stormgryph', 'astrawhale'], types: ['storm', 'water'], arch: 'zapper', hp: 260, power: ['bolt', 'wave'], fly: true,
    unique: { name: 'Sea Storm', desc: 'Lightning that jumps from foe to foe.' }, q: { dmg: 35, cd: 2, range: 165, chains: 7 }, grow: { chains: 1 }, run: [1.52, 1.38, 1.3],
    forms: [['tidegryph', 'Tidegryph', 'Half storm, half sea.'], ['skyleviath', 'Skyleviath', 'It pulls the tide up into the clouds.'], ['leviathunder', 'Leviathunder', 'Sailors see it once and never forget.']] },
  plumewyrm: { pair: ['stormgryph', 'iriswyrm'], types: ['storm', 'light'], arch: 'shooter', hp: 260, power: ['bolt', 'prism'], fly: true,
    unique: { name: 'Feather Rain', desc: 'Rainbow feathers that fly through foes.' }, q: { dmg: 32, cd: 1.3, range: 165, speed: 210, pierce: 1, count: 4, proj: 'p_leaf' }, grow: { pierce: 1 }, run: [1.73, 1.66, 1.63],
    forms: [['plumewyrm', 'Plumewyrm', 'Every feather is a different colour.'], ['prismtalon', 'Prismtalon', 'Its talons cut light into colours.'], ['quetzalord', 'Quetzalord', 'The old stories say it painted the first sunrise.']] },
  moonfin: { pair: ['astrawhale', 'iriswyrm'], types: ['cosmic', 'light'], arch: 'slam', hp: 330, power: ['wave', 'prism'], fly: true,
    unique: { name: 'Moonfall', desc: 'Drops like the moon and hurts every foe around it.' }, q: { dmg: 99, cd: 2.4, radius: 52, knock: 160 }, grow: { radius: 5 }, run: [1.43, 1.08, 1],
    forms: [['moonfin', 'Moonfin', 'It glows softly when it dreams.'], ['nebulawyrm', 'Nebulawyrm', 'New stars are born in its trail.'], ['galaxadrake', 'Galaxadrake', 'It wears a galaxy like a crown.']] },
};
// The owner's rules for the real game: in the rare land a wild survivalmon is a Legendary 10% of the time; it breeds
// from Lv 70, 2 times in all; its breed hatches at Lv 25. wildHp: a wild one takes that many times longer to beat;
// coins: freeing one pays that many times the coins; pass: how much of a parent's attack a breed keeps (a Legendary's
// first form hits as hard as 70% of a level 3 breed, a basic mon's about 25%: at 0.4 both give a breed about the same)
export const LEGEND = { wild: 0.1, breedLv: 70, breeds: 2, hatchLv: 25, wildHp: 3, coins: 5, pass: 0.4 };
export const LEGEND_BASE = ['stormgryph', 'astrawhale', 'iriswyrm'];
export const LEGEND_BREEDS = ['tidegryph', 'plumewyrm', 'moonfin'];
export const LEGEND_IDS = Object.values(FORMS).flatMap((f) => f.forms.map(([id]) => id));
// what each one's power is (Tower Defense and runs): bolt = lightning on the strongest foe, wave = pushes and slows,
// prism = attacks also burn, chill or poison
export const legendPower = (sp) => (sp?.legend ? FORMS[sp.root].power : []);

// The powers in a run (entities/pet.js legendTick), by form. Damage in the same units as an attack's dmg (x rel):
// bolt = a strike on the strongest foe on screen; wave = a ring of starry sea from the hero that pushes every foe back
// and slows it; prism = for t seconds every survivalmon's hit also burns, chills or poisons.
// (their names on the cards)
export const POWER_NAME = { bolt: 'Storm Strike', wave: 'Starry Tide', prism: 'Rainbow Veil' };
export const RUN_POWER = {
  bolt: { every: [7, 6, 5], dmg: 130, stun: 0.6 },
  wave: { every: [12, 10.5, 9], R: [105, 118, 130], dmg: 25, knock: 260, slow: 2.5 },
  prism: { every: [15, 14, 13], t: [5, 6, 7], burn: 5, slow: 1.5, poison: 5 },
};

// their entries, in the shape species.js makes them
export function legendSpecies() {
  const out = {};
  for (const [root, F] of Object.entries(FORMS)) {
    const K = F.pair ? PAIR : SOLO, hp0 = F.hp;
    F.forms.forEach(([id, name, desc], n) => {
      const q = { ...F.q, dmg: Math.round(F.q.dmg * K.rel[n]) };
      for (const [k, v] of Object.entries(F.grow)) q[k] += v * (n - 2); // (the numbers above are the last form's)
      out[id] = { id, name, desc, legend: true, solo: !F.pair, root, form: n, stage: n + 2, kind: 'legend', types: F.types, type: F.types[0], arch: F.arch, q, hp: Math.round(hp0 * K.rel[n]),
        unique: { name: n ? `${n === 1 ? 'Great' : 'Supreme'} ${F.unique.name}` : F.unique.name, desc: F.unique.desc }, lines: F.pair ? [...F.pair] : [root], line: F.pair ? F.pair[0] : root,
        pair: F.pair || undefined, evo: F.forms[n + 1]?.[0], evoAt: K.at[n], from: F.forms[n - 1]?.[0], fly: !!F.fly, pts: K.pts[n], rel: K.rel[n], run: F.run?.[n] || 1 };
    });
  }
  return out;
}
// how hard a Legendary's attack hits in a run (skill: the attack's own entry, mon: who uses it): what brings it to its
// rel, and a parent's attack in a breed is weaker
export const legendK = (skill, mon) => (!skill?.legend ? 1 : skill.run * (skill.root === mon?.root ? 1 : LEGEND.pass));
// the breed of two different Legendaries in their first form (null for anything else)
export function legendBreed(a, b) {
  return LEGEND_BREEDS.find((id) => { const p = FORMS[id].pair; return (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a); }) || null;
}

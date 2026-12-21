// Heroes' boosts for survivalmons, how each hero unlocks, and hero gear: 6 slots per hero, each
// piece fitting only its hero. Every hero has 6 sets: 3 Regular, 2 Epic and 1 Legendary. Each piece is
// one set's helmet, armor and so on, with its own name and picture, and a slot wears one piece at a
// time. Wearing 2, 4 or 6 pieces of a set gives its bonuses. A piece is leveled up at the Workshop, and
// the level belongs to the piece itself (not to the slot).

export const SLOTS = ['helmet', 'armor', 'gloves', 'boots', 'main', 'off'];
export const SLOT_NAME = { helmet: 'Helmet', armor: 'Body armor', gloves: 'Gloves', boots: 'Boots', main: 'Weapon', off: 'Off hand' };

// Tiers: stat = how much stronger a piece's own stat is. Epic drops past the North Gate Lv 1, Legendary only
// from Night Lords: sometimes at the East and West Gates' Lv 1, always from the North Gate Lv 2 on (see
// epicChance / legendChance). The Skyfall counter sells all three.
export const TIERS = {
  r: { name: 'Regular', color: '#cfe6ff', stat: 1 },
  e: { name: 'Epic', color: '#b46cff', stat: 1.25 },
  l: { name: 'Legendary', color: '#ffc83c', stat: 1.5 },
  m: { name: 'Mythic', color: '#ff4f6d', stat: 1.8 }, // (1.23) only from Infiniwild's Night Lords
};
// How often a gear drop is Epic, by gate (tier 0 = North Gate Lv 1 ... 15 = West Gate Lv 4): nothing at
// the first gate, 8% at the second (tier 1), rising evenly to 45% at the last gate (the player's numbers: a
// run has several gear drops, so it stays under half).
export const epicChance = (tier) => (tier < 1 ? 0 : Math.min(0.45, 0.08 + (0.37 * (tier - 1)) / 14));
// How often a Night Lord leaves a Legendary piece: nothing at the North and East Gates' Lv 1, 10% at the
// South Gate Lv 1 and 15% at the West Gate Lv 1, and every time from the North Gate Lv 2 on (tier 4; the
// player's call, 1.22: a sure Legendary for beating a level, still a random piece). It was 10% rising to 70%.
export const LEGEND_SURE = 4;
export const legendChance = (tier) => (tier < 2 ? 0 : tier >= LEGEND_SURE ? 1 : 0.1 + (0.6 * (tier - 2)) / 13);
// The bosses before the Night Lord (2, 4 and 6 minutes) have a very small chance of a Legendary piece
// from the same gates on (the player's call, 1.22; 3% is my number)
export const BOSS_LEGEND = 0.03;
export const bossLegendChance = (tier) => (tier >= LEGEND_SURE ? BOSS_LEGEND : 0);
// (1.23) Mythic gear: two sets per hero, made from the fallen star. Only an Infiniwild Night Lord leaves a
// piece. (1.30, the owner: "I got a lot of Mythic gear very very fast") from Depth 15 on: 2% there, 1% more
// every Depth, up to 12% from Depth 25, and at most one piece a run (MYTHIC_PER_RUN). Before: Depth 10,
// 10% + 2% a Depth, up to 50%, any number a run. The login calendar and big gifts give some too (daily.js).
// (1.36) A Depth is a full 8:00 run now, worth 4 of the old ones, with a Night Lord at the end of every one: from
// Depth 4 on, 2% there and 3% more every Depth, up to 12% from Depth 8.
export const MYTHIC_FROM = 4, MYTHIC_PER_RUN = 1;
export const mythicChance = (depth) => (depth < MYTHIC_FROM ? 0 : Math.min(0.12, 0.02 + 0.03 * (depth - MYTHIC_FROM)));

// The hero's weapon (mainW: its icon and tree). Every set's main-hand piece is a variation of it.
export const SETS = {
  rowan: { mainW: 'bow' }, rowanf: { mainW: 'boomerang' }, bram: { mainW: 'pitchfork' }, lyra: { mainW: 'emberwand' }, pip: { mainW: 'sling' },
};

// A set's bonuses at 2, 4 and 6 pieces (they add up: 6 pieces give all three). Every set has its own
// effects, built around its hero's weapon: what they do in a run is in systems/setfx.js (by the set's
// id and by how many of its bonuses are on), so a text here and its effect there must say the same.
// A bonus can also hold plain stats, which Meta.heroTeamBonus adds up:
//   team {dmg, hp, haste, def, crit}: for every survivalmon
//   hero {might, speed, armor, maxHp, haste, crit, regen, luck}: the hero's own stats (Player mods)
//   types {shot, chain, area, charge, support}: extra damage for survivalmons of that attack type
//   petXp, wild, coins, mats, shards: run bonuses (shards: how much more often Skyfall Shards drop)
//   power: the Legendary set's charged attack (see POWER)
const B = (text, mods = {}) => ({ text, ...mods });
// The Legendary power: with all 6 pieces on, every Nth attack of the hero's weapon is charged: mult
// times the damage and a bigger shot. It runs through the weapon's own attack, so it keeps every evolve
// (a Volley fires 3 charged arrows, the element still applies). Each Legendary set adds its own twist
// to the charged attack (setfx.js).
export const POWER = { every: 5, mult: 3 };
// The Mythic power: every 4th attack, 4 times the damage, and +25% for the team (1.23)
export const MYTHIC_POWER = { every: 4, mult: 4 };
const mythic = (name, what, twist) => B(`+25% damage and HP for every survivalmon. ${name}: every 4th ${what} is charged, with 4 times the damage, and ${twist}. It keeps everything your weapon evolved into`,
  { team: { dmg: 0.25, hp: 0.25 }, power: name, ...MYTHIC_POWER });
const power = (name, what, twist) => B(`+15% damage and HP for every survivalmon. ${name}: every 5th ${what} is charged, with 3 times the damage, and ${twist}. It keeps everything your weapon evolved into`, { team: { dmg: 0.15, hp: 0.15 }, power: name });

// shot: how the set's weapon looks in a run (worn in the main hand): tint = the colour its shots take,
// lum = lighter (> 0) or darker (< 0), trail / glow = colours, icon = the weapon's own picture flies
// (boomerangs) or thrusts (spears), slash = the colour of a spear's swing.
export const GEAR_SETS = {
  // ---- You (the bow): marks, far shots and the dash
  ranger: { hero: 'rowan', name: 'Ranger set', tier: 'r', color: '#7fd07a', bonus: [
    B('Arrows fly 25% faster and farther'),
    B("Hunter's Mark: a foe your arrow hits is marked for 4 s. Survivalmons deal 20% more damage to marked foes"),
    B('Pack Hunt: when a marked foe falls, survivalmons attack 20% faster for 4 s')],
    pieces: { helmet: 'Ranger Cap', armor: 'Ranger Vest', gloves: 'Archer Gloves', boots: 'Swift Boots', main: 'Hunter Bow', off: 'Hunter Quiver' } },
  gale: { hero: 'rowan', name: 'Gale set', tier: 'r', color: '#8fe0ff', shot: { tint: '#bfe8ff', lum: 0.35, trail: '#d8f2ff' }, bonus: [
    B('Tailwind: your bow shoots 15% faster while you are moving'),
    B("Gust: your dash blows foes away and hits them with your bow's damage. The dash recharges 25% faster"),
    B('Slipstream: for 2 s after a dash, your arrows fly through every foe in their way')],
    pieces: { helmet: 'Gale Cap', armor: 'Gale Tunic', gloves: 'Gale Bracers', boots: 'Gale Boots', main: 'Gale Recurve', off: 'Gale Quiver' } },
  prospector: { hero: 'rowan', name: 'Prospector set', tier: 'r', color: '#d8a868', shot: { tint: '#9aa4b0', lum: -0.1 }, bonus: [
    B('Pay Dirt: foes your bow defeats sometimes drop wood, stone or clay'),
    B('Blasting Bolt: every 6th shot explodes where it lands, for 120% damage to everything close by'),
    B('Motherlode: blasts are 50% bigger, and foes they defeat drop materials 4 times as often')],
    pieces: { helmet: 'Lantern Helmet', armor: 'Prospector Apron', gloves: 'Digger Gloves', boots: 'Miner Boots', main: 'Prospector Crossbow', off: 'Bolt Case' } },
  hawkeye: { hero: 'rowan', name: 'Hawkeye set', tier: 'e', color: '#ffd84a', shot: { tint: '#ffcf4a', lum: 0.15, trail: '#ffe07a' }, bonus: [
    B('+8% crit chance for your bow', { hero: { crit: 0.08 } }),
    B('Far Sight: arrows hit harder the farther away the foe is, up to 40% more'),
    B('Weak Spot: a critical hit from your bow exposes the foe for 4 s. Survivalmons get +40% crit chance against it')],
    pieces: { helmet: 'Hawkeye Hood', armor: 'Hawkeye Vest', gloves: 'Talon Gauntlets', boots: 'Talon Boots', main: 'Hawkeye Longbow', off: 'Hawkeye Quiver' } },
  nightstalker: { hero: 'rowan', name: 'Nightstalker set', tier: 'e', color: '#b070ff', shot: { tint: '#7a48c8', lum: -0.35, trail: '#b070ff' }, bonus: [
    B('Ambush: your arrows deal 40% more damage to foes at full health'),
    B('Night Hunter: after sunset you deal 25% more damage and move 10% faster'),
    B('Shadow Step: after a dash, your next shot is a sure critical hit with 50% more damage')],
    pieces: { helmet: 'Nightstalker Hood', armor: 'Nightstalker Armor', gloves: 'Shadow Claws', boots: 'Shadow Boots', main: 'Nightstalker Bow', off: 'Shadow Quiver' } },
  skyfall: { hero: 'rowan', name: 'Skyfall set', tier: 'l', color: '#ffc83c', shot: { tint: '#a8c8ff', lum: 0.3, trail: '#ffe07a', glow: '#ffe9a0' }, bonus: [
    B("Wishing Star: every 10 s a star falls on the strongest foe near you, for 3 times your bow's damage"),
    B('Stars fall every 6 s. Skyfall Shards drop 50% more often', { shards: 0.5 }),
    power('Star Arrow', 'shot', 'a star falls where it first hits')],
    pieces: { helmet: 'Skyfall Crown', armor: 'Skyfall Plate', gloves: 'Skyfall Gauntlets', boots: 'Skyfall Greaves', main: 'Skyfall Greatbow', off: 'Skyfall Quiver' } },
  // ---- Rowan (the boomerang): the catch, the spin and what it brings back
  scout: { hero: 'rowanf', name: 'Scout set', tier: 'r', color: '#e0705a', shot: { icon: true }, bonus: [
    B('Your boomerang flies 20% faster'),
    B('Clean Catch: each boomerang you catch makes your next throw come 10% sooner'),
    B('Signal: each catch also makes survivalmons attack 15% faster for 3 s')],
    pieces: { helmet: 'Scout Headband', armor: 'Scout Vest', gloves: 'Scout Gloves', boots: 'Scout Boots', main: 'Scout Boomerang', off: 'Catcher Bracer' } },
  whirlwind: { hero: 'rowanf', name: 'Whirlwind set', tier: 'r', color: '#6fd8d0', shot: { icon: true, trail: '#c8f4f0' }, bonus: [
    B('Your boomerang is 25% bigger'),
    B('Spin Up: every foe a throw hits makes that throw hit 5% harder, up to 50% more'),
    B('Eye of the Storm: while a boomerang is in the air, you take 20% less damage and move 10% faster')],
    pieces: { helmet: 'Whirlwind Bandana', armor: 'Whirlwind Tunic', gloves: 'Whirlwind Wraps', boots: 'Whirlwind Boots', main: 'Whirlwind Tri-rang', off: 'Wind Bracer' } },
  treasure: { hero: 'rowanf', name: 'Treasure Hunter set', tier: 'r', color: '#d8a868', shot: { icon: true }, bonus: [
    B('Fetch: your boomerang picks up everything it flies over and brings it to you'),
    B('Chests hold 50% more coins. Monsters pay 15% more coins', { coins: 0.15 }),
    B('Treasure Fever: every chest you find gives you and your survivalmons 10% more damage until the run ends (up to 40%)')],
    pieces: { helmet: 'Explorer Hat', armor: 'Explorer Jacket', gloves: 'Explorer Gloves', boots: 'Explorer Boots', main: 'Compass Boomerang', off: 'Brass Compass' } },
  falcon: { hero: 'rowanf', name: 'Falcon set', tier: 'e', color: '#8fb0e0', shot: { icon: true, trail: '#c8dcff' }, bonus: [
    B('Talon Strike: the first foe each throw hits takes a sure critical hit'),
    B("Keen Wings: your boomerang's critical hits deal 40% more damage"),
    B("Falcon Dive: every 8 s a falcon dives at the strongest foe near you, for 4 times your boomerang's damage, and stuns it for 1 s")],
    pieces: { helmet: 'Falcon Helm', armor: 'Falcon Mantle', gloves: 'Falcon Bracers', boots: 'Falcon Boots', main: 'Falcon Wing', off: 'Falcon Feather' } },
  sabertooth: { hero: 'rowanf', name: 'Sabertooth set', tier: 'e', color: '#ffa850', shot: { icon: true, trail: '#ffd8a0' }, bonus: [
    B('Fangs: your boomerang makes foes bleed for 3 s, for 15% of the hit each second'),
    B('Blood Scent: survivalmons deal 25% more damage to bleeding foes'),
    B('Frenzy: every bleeding foe that falls makes you throw 5% faster for 5 s (up to 40%)')],
    pieces: { helmet: 'Sabertooth Hood', armor: 'Sabertooth Pelt', gloves: 'Fang Bracers', boots: 'Fur Boots', main: 'Fang Boomerang', off: 'Fang Necklace' } },
  sunwheel: { hero: 'rowanf', name: 'Sunwheel set', tier: 'l', color: '#ffc83c', shot: { icon: true, trail: '#ffd24a', glow: '#ffe07a' }, bonus: [
    B("Sun's Warmth: each boomerang you catch heals you 1 HP and your survivalmons 1% of their HP"),
    B('Solar Flare: every 8th foe your boomerang hits is struck by a flare, for 150% damage to everything around it'),
    power('Sun Throw', 'throw', 'it scorches the ground it flies over')],
    pieces: { helmet: 'Sunwheel Crown', armor: 'Sunwheel Plate', gloves: 'Sunwheel Gauntlets', boots: 'Sunwheel Greaves', main: 'Sunwheel Chakram', off: 'Sun Medallion' } },
  // ---- Bram (the spear): standing firm, the shield and the charge
  farmhand: { hero: 'bram', name: 'Farmhand set', tier: 'r', color: '#c8a46a', shot: { icon: true }, bonus: [
    B('Your spear reaches 15% farther'),
    B('Shepherd: survivalmons close to you take 20% less damage'),
    B('Haymaker: every 4th attack hits 50% harder and stuns foes for 0.8 s')],
    pieces: { helmet: 'Straw Hat', armor: 'Patched Overalls', gloves: 'Work Gloves', boots: 'Muddy Boots', main: 'Pitchfork', off: 'Oak Buckler' } },
  stampede: { hero: 'bram', name: 'Stampede set', tier: 'r', color: '#ff7a5a', shot: { icon: true, slash: '#ff9a7a' }, bonus: [
    B("Horn Rush: your dash rams foes for 150% of your spear's damage and knocks them aside"),
    B('Charge survivalmons deal 25% more damage. Your dash recharges 25% faster', { types: { charge: 0.25 } }),
    B('Stampede: ramming 3 or more foes in one dash makes your whole team attack 25% faster for 4 s')],
    pieces: { helmet: 'Horned Helmet', armor: 'Stampede Vest', gloves: 'Hide Gauntlets', boots: 'Hide Boots', main: 'Stampede Lance', off: 'Horn Buckler' } },
  harvest: { hero: 'bram', name: 'Harvest set', tier: 'r', color: '#ffe07a', shot: { icon: true, slash: '#ffe07a' }, bonus: [
    B('Monsters drop berries 40% more often'),
    B("Reaping Sweep: every 3rd attack also sweeps all around you, for 60% of your spear's damage"),
    B('Bounty: foes the sweep defeats drop 3 times the coins. +30% materials', { mats: 0.3 })],
    pieces: { helmet: 'Harvest Hat', armor: 'Harvest Tunic', gloves: 'Harvest Gloves', boots: 'Harvest Boots', main: 'Harvest Glaive', off: 'Wheat Shield' } },
  bulwark: { hero: 'bram', name: 'Bulwark set', tier: 'e', color: '#9ab8d8', shot: { icon: true, slash: '#b8d0f0' }, bonus: [
    B('Block: every 10 s your shield blocks one hit completely'),
    B("Shield Bash: a blocked hit bashes back. Foes around you take 250% of your spear's damage and are stunned for 1 s"),
    B('Fortress: the block is ready again after 6 s. While it is ready, survivalmons take 20% less damage')],
    pieces: { helmet: 'Bulwark Helm', armor: 'Bulwark Plate', gloves: 'Bulwark Gauntlets', boots: 'Bulwark Greaves', main: 'Bulwark Halberd', off: 'Tower Shield' } },
  warlord: { hero: 'bram', name: 'Warlord set', tier: 'e', color: '#e04848', shot: { icon: true, slash: '#ff6a5a' }, bonus: [
    B('Bloodlust: every foe your spear defeats gives you 3% more damage for 6 s (up to 30%)'),
    B('War Cry: every 20 s you roar, and survivalmons deal 25% more damage for 6 s'),
    B('Execute: your spear deals double damage to foes below 30% health')],
    pieces: { helmet: 'Warlord Helm', armor: 'Warlord Armor', gloves: 'Warlord Gauntlets', boots: 'Warlord Boots', main: 'Warlord Pike', off: 'Spiked Shield' } },
  titan: { hero: 'bram', name: 'Titan set', tier: 'l', color: '#ffc83c', shot: { icon: true, slash: '#ffb040', glow: '#ffc060' }, bonus: [
    B('Colossus: your spear hits 1% harder for every 10 max HP you have above 100 (up to 40%)'),
    B("Titan's Blood: you heal 1 HP every second. Survivalmons take 10% less damage", { hero: { regen: 1 }, team: { def: 0.1 } }),
    power('Titan Strike', 'attack', 'the ground shakes: foes around you are stunned for 1 s')],
    pieces: { helmet: 'Titan Helm', armor: 'Titan Plate', gloves: 'Titan Gauntlets', boots: 'Titan Greaves', main: 'Titan Trident', off: 'Titan Rune Shield' } },
  // ---- Lyra (the wand): spells on top of her sparks
  apprentice: { hero: 'lyra', name: 'Apprentice set', tier: 'r', color: '#b89aff', bonus: [
    B('Your sparks fly 25% faster, and their blast is 15% bigger'),
    B('Spell Tome: every 10th hit of your wand casts a spell on that foe: fire, frost or lightning'),
    B('Quick Study: the tome casts on every 6th hit, and its spells are twice as strong')],
    pieces: { helmet: 'Pointed Hat', armor: 'Star Robe', gloves: 'Silk Gloves', boots: 'Velvet Slippers', main: 'Magic Wand', off: 'Spell Tome' } },
  moon: { hero: 'lyra', name: 'Moonweave set', tier: 'r', color: '#c8d8ff', shot: { tint: '#b8ccff', lum: 0.25, glow: '#c8d8ff' }, bonus: [
    B('Moonlight: after sunset, survivalmons take 15% less damage'),
    B('Moon Sparks: every hit of your wand heals your most hurt survivalmon for 1% of its HP'),
    B('Full Moon: after sunset, your wand hits 25% harder and Moon Sparks heal twice as much')],
    pieces: { helmet: 'Moon Circlet', armor: 'Moonweave Robe', gloves: 'Moonweave Gloves', boots: 'Moon Slippers', main: 'Moon Rod', off: 'Moon Tome' } },
  starlit: { hero: 'lyra', name: 'Starlit set', tier: 'r', color: '#ffb8e0', shot: { tint: '#ff8fc8', lum: 0.15, glow: '#ffc8e8' }, bonus: [
    B('Star Diary: survivalmons gain 20% more EXP', { petXp: 0.2 }),
    B('Wish: every time you level up, 8 sparks fly out at the foes around you'),
    B('Stardust: foes your wand defeats drop 25% more EXP. Skyfall Shards drop 50% more often', { shards: 0.5 })],
    pieces: { helmet: 'Starlit Hat', armor: 'Starlit Dress', gloves: 'Starlit Gloves', boots: 'Starlit Shoes', main: 'Star Wand', off: 'Star Diary' } },
  storm: { hero: 'lyra', name: 'Stormcaller set', tier: 'e', color: '#8fb0ff', shot: { tint: '#5a80e0', lum: -0.05, glow: '#a8c8ff', trail: '#dfe8ff' }, bonus: [
    B('Static: every 8th hit of your wand calls a lightning strike on that foe, for 120% damage'),
    B('Chain survivalmons deal 30% more damage. Your strikes jump on to 2 more foes', { types: { chain: 0.3 } }),
    B('Thunderstorm: every 20 s a storm rages around you for 5 s, striking a foe twice a second')],
    pieces: { helmet: 'Stormcaller Hood', armor: 'Stormcaller Robe', gloves: 'Storm Gloves', boots: 'Storm Boots', main: 'Stormcaller Staff', off: 'Storm Orb' } },
  prism: { hero: 'lyra', name: 'Prism set', tier: 'e', color: '#ff9af0', shot: { rainbow: true, lum: 0.2, glow: '#ffffff' }, bonus: [
    B('Refraction: a hit of your wand has a 20% chance to split off 2 small sparks that seek other foes'),
    B('Area survivalmons deal 30% more damage. Foes hit by a split spark take 15% more damage from everything for 3 s', { types: { area: 0.3 } }),
    B("Rainbow Burst: a foe your wand defeats bursts into light, for 40% of your wand's damage to the foes around it")],
    pieces: { helmet: 'Prism Tiara', armor: 'Prism Robe', gloves: 'Prism Gloves', boots: 'Prism Boots', main: 'Prism Scepter', off: 'Prism Crystal' } },
  aurora: { hero: 'lyra', name: 'Aurora set', tier: 'l', color: '#ffc83c', shot: { tint: '#5af0c0', lum: 0.2, glow: '#8affd8', trail: '#ff9ae0' }, bonus: [
    B("Aurora Veil: every 8 s a curtain of light sweeps out from you. Foes it touches take your wand's damage and are slowed for 2 s"),
    B('The curtain comes every 6 s. Survivalmons it touches heal 6% of their HP and attack 20% faster for 4 s'),
    power('Great Spark', 'spark', 'it bursts into 6 small sparks')],
    pieces: { helmet: 'Aurora Crown', armor: 'Aurora Robe', gloves: 'Aurora Gloves', boots: 'Aurora Slippers', main: 'Aurora Staff', off: 'Aurora Orb' } },
  // ---- Pip (the sling): the team, the wild and a little luck
  tamer: { hero: 'pip', name: 'Tamer set', tier: 'r', color: '#7fd07a', bonus: [
    B('Praise: when your sling defeats a foe, your nearest survivalmon attacks again at once'),
    B('Whistle: every 12 s you whistle, and all your survivalmons attack at once'),
    B('Best Friends: survivalmons deal 6% more damage for each one fighting beside you')],
    pieces: { helmet: 'Feather Cap', armor: 'Tamer Vest', gloves: 'Tamer Gloves', boots: 'Trail Boots', main: 'Pebble Sling', off: 'Pebble Pouch' } },
  nurture: { hero: 'pip', name: 'Nurturer set', tier: 'r', color: '#ffb8d8', shot: { tint: '#ff5a8a', lum: 0.05 }, bonus: [
    B('Every berry you pick up also heals your survivalmons for 2% of their HP'),
    B('Berry Shot: every 6th shot is a berry. When it hits, your most hurt survivalmon heals 8% of its HP'),
    B('Tender Care: a survivalmon that faints gets back up after 10 s with 40% of its HP (once each in a run)')],
    pieces: { helmet: 'Nurturer Cap', armor: 'Nurturer Apron', gloves: 'Nurturer Mittens', boots: 'Nurturer Boots', main: 'Berry Sling', off: 'Berry Basket' } },
  lucky: { hero: 'pip', name: 'Lucky set', tier: 'r', color: '#8fe07a', shot: { tint: '#ffd040', lum: 0.2 }, bonus: [
    B('Lucky Pebble: 1 in 20 hits of your sling knocks 2 coins out of the foe'),
    B('Four-Leaf Clover: hearts, magnets, bombs, evolution stones and chest finds come 50% more often', { hero: { luck: 0.5 } }),
    B('Jackpot: 1 in 30 foes your sling defeats bursts into 10 coins. Skyfall Shards drop 50% more often', { shards: 0.5 })],
    pieces: { helmet: 'Clover Cap', armor: 'Lucky Vest', gloves: 'Lucky Gloves', boots: 'Lucky Boots', main: 'Clover Sling', off: 'Coin Pouch' } },
  wildheart: { hero: 'pip', name: 'Wildheart set', tier: 'e', color: '#a8e070', shot: { tint: '#8a6a3a', lum: -0.05, trail: '#a8e070' }, bonus: [
    B('Wild survivalmons appear 30% more often', { wild: 0.3 }),
    B('Call of the Wild: every wild survivalmon you catch gives your team 8% more damage until the run ends (up to 40%)'),
    B("Brambles: every 6th hit of your sling grows a thorn patch for 4 s. Foes in it are slowed and take 40% of your sling's damage twice a second")],
    pieces: { helmet: 'Antler Hood', armor: 'Wildheart Tunic', gloves: 'Leaf Bracers', boots: 'Bark Boots', main: 'Antler Sling', off: 'Acorn Pouch' } },
  tinkerer: { hero: 'pip', name: 'Tinkerer set', tier: 'e', color: '#e0b060', shot: { tint: '#8aa0c0', lum: 0.2, trail: '#e0e8f0' }, bonus: [
    B('Rapid Loader: every 4th shot fires twice'),
    B("Turret: every 18 s you set down a turret that shoots pebbles for 8 s, with 60% of your sling's damage"),
    B('Overclock: the turret shoots twice as fast, and your sling shoots 20% faster while it stands')],
    pieces: { helmet: 'Tinkerer Goggles', armor: 'Tinkerer Coat', gloves: 'Tinkerer Gloves', boots: 'Tinkerer Boots', main: 'Gear Sling', off: 'Gadget Pouch' } },
  wildking: { hero: 'pip', name: 'Wildking set', tier: 'l', color: '#ffc83c', shot: { tint: '#ffcf40', lum: 0.25, trail: '#8affa0', glow: '#ffe07a' }, bonus: [
    B('Pride: your sling hits 8% harder for each survivalmon fighting beside you'),
    B("King's Call: wild survivalmons appear 25% more often. When an elite or a boss falls, every survivalmon heals 20% of its HP", { wild: 0.25 }),
    power("King's Stone", 'shot', 'when it hits, your survivalmons roar and attack 20% faster for 4 s')],
    pieces: { helmet: 'Wildking Mane', armor: 'Wildking Mantle', gloves: 'Wildking Bracers', boots: 'Wildking Boots', main: 'Wildking Sling', off: "King's Stones" } },

  // ==== (1.23) Mythic: two sets per hero, one bright (starlight) and one dark (the star's corruption).
  // Design: mockups/mythic/sets.md. What they do: setfx.js.
  comet: { hero: 'rowan', name: 'Comet set', tier: 'm', color: '#ff4f6d', shot: { tint: '#c8f4ff', lum: 0.35, trail: '#ffe9a0', glow: '#e8fbff' }, bonus: [
    B("Comet Trail: where your arrows hit, they leave starlight for 1 s. Foes in it take 30% of the arrow's damage each second"),
    B("Every 6 s a comet crashes on the biggest group of foes near you, for 4 times your bow's damage"),
    mythic('Comet Arrow', 'shot', 'it splits into 3 comets where it lands')],
    pieces: { helmet: 'Comet Hood', armor: 'Comet Coat', gloves: 'Comet Bracers', boots: 'Comet Striders', main: 'Comet Longbow', off: 'Comet Quiver' } },
  eclipse: { hero: 'rowan', name: 'Eclipse set', tier: 'm', color: '#ff4f6d', shot: { tint: '#3a1030', lum: -0.4, trail: '#ff3050', glow: '#ff4f6d' }, bonus: [
    B('Umbra Mark: your arrows mark foes for 4 s. Marked foes take 20% more damage from everyone'),
    B('After a dash you vanish for 1.5 s: nothing can hurt you, and your next 3 arrows are critical hits'),
    mythic('Eclipse Arrow', 'shot', 'a foe it defeats bursts into darkness that marks every foe near it')],
    pieces: { helmet: 'Eclipse Mask', armor: 'Eclipse Cloak', gloves: 'Eclipse Gloves', boots: 'Eclipse Boots', main: 'Eclipse Bow', off: 'Eclipse Quiver' } },
  orbit: { hero: 'rowanf', name: 'Orbit set', tier: 'm', color: '#ff4f6d', shot: { icon: true, trail: '#bfe0ff', glow: '#dff0ff' }, bonus: [
    B("Little Moon: a small moon circles you, hitting foes it touches for 50% of your boomerang's damage"),
    B('Each boomerang you catch adds another moon for 5 s (up to 3 more)'),
    mythic('Gravity Throw', 'throw', 'it pulls foes toward it as it flies')],
    pieces: { helmet: 'Orbit Circlet', armor: 'Orbit Jacket', gloves: 'Orbit Gloves', boots: 'Orbit Boots', main: 'Orbit Ringblade', off: 'Moonstone Charm' } },
  nova: { hero: 'rowanf', name: 'Nova set', tier: 'm', color: '#ff4f6d', shot: { icon: true, trail: '#ff8a30', glow: '#ffb050' }, bonus: [
    B('Heat Up: your boomerang hits 20% harder on its way back'),
    B('Supernova: every 10th boomerang you catch sets off a blast around you, for 3 times its damage'),
    mythic('Nova Throw', 'throw', 'it leaves a trail of small stars that burst')],
    pieces: { helmet: 'Nova Helm', armor: 'Nova Vest', gloves: 'Nova Grips', boots: 'Nova Boots', main: 'Nova Chakram', off: 'Nova Core' } },
  starwall: { hero: 'bram', name: 'Starwall set', tier: 'm', color: '#ff4f6d', shot: { icon: true, slash: '#fff0b0', glow: '#ffe9a0' }, bonus: [
    B('+30 max HP. Survivalmons take 15% less damage', { hero: { maxHp: 30 }, team: { def: 0.15 } }),
    B('Star Dome: every 10 s a dome of starlight shields you and your survivalmons for 2 s: nothing hurts them inside'),
    mythic('Starfall Strike', 'attack', 'it heals your survivalmons 5% of their HP for each foe it hits (up to 5)')],
    pieces: { helmet: 'Starwall Helm', armor: 'Starwall Plate', gloves: 'Starwall Gauntlets', boots: 'Starwall Greaves', main: 'Starwall Halberd', off: 'Starwall Aegis' } },
  meteor: { hero: 'bram', name: 'Meteor set', tier: 'm', color: '#ff4f6d', shot: { icon: true, slash: '#ff6a2a', glow: '#ff8a40' }, bonus: [
    B('Impact: your dash leaves a burning crater for 2 s'),
    B("Every 8 s your shield is ready to block a hit. When it blocks one, a meteor falls on the nearest foe for 3 times your spear's damage"),
    mythic('Meteor Strike', 'attack', 'a meteor falls on the foe it hits and stuns the foes around it for 1.5 s')],
    pieces: { helmet: 'Meteor Helm', armor: 'Meteor Plate', gloves: 'Meteor Gauntlets', boots: 'Meteor Greaves', main: 'Meteor Lance', off: 'Meteor Shield' } },
  constellation: { hero: 'lyra', name: 'Constellation set', tier: 'm', color: '#ff4f6d', shot: { tint: '#ffd84a', lum: 0.3, glow: '#ffe9a0', trail: '#fff4c0' }, bonus: [
    B('Starlines: the last 5 foes your sparks hit are linked for 4 s. When a spark hits one, the others take 30% of that damage'),
    B("Every 5th spark draws a constellation: lightning strikes 5 foes at once, for your wand's damage"),
    mythic('Star Ring', 'spark', 'it bursts into a ring of 8 stars')],
    pieces: { helmet: 'Constellation Crown', armor: 'Constellation Robe', gloves: 'Constellation Gloves', boots: 'Constellation Slippers', main: 'Constellation Staff', off: 'Star Chart' } },
  nebula: { hero: 'lyra', name: 'Nebula set', tier: 'm', color: '#ff4f6d', shot: { tint: '#e070ff', lum: 0.15, glow: '#ff9ae0', trail: '#b070ff' }, bonus: [
    B('Your sparks leave a small nebula cloud for 3 s that slows foes in it'),
    B('A foe defeated inside a cloud leaves a new cloud, and your survivalmons heal 2% of their HP'),
    mythic('Black Hole', 'spark', 'it becomes a black hole that pulls foes in for 2 s')],
    pieces: { helmet: 'Nebula Hood', armor: 'Nebula Robe', gloves: 'Nebula Gloves', boots: 'Nebula Slippers', main: 'Nebula Rod', off: 'Nebula Orb' } },
  starherd: { hero: 'pip', name: 'Starherd set', tier: 'm', color: '#ff4f6d', shot: { tint: '#fff0b0', lum: 0.35, trail: '#ffe07a', glow: '#fff4c0' }, bonus: [
    B('Your survivalmons attack 15% faster', { team: { haste: 0.15 } }),
    B('Lantern Flash: every 12 s all your survivalmons heal 8% of their HP and deal 20% more damage for 5 s'),
    mythic('Guiding Star', 'stone', 'it marks the foe it hits for 6 s: your survivalmons deal double damage to it')],
    pieces: { helmet: 'Starherd Hat', armor: 'Starherd Cloak', gloves: 'Starherd Mitts', boots: 'Starherd Boots', main: 'Starherd Sling', off: 'Star Lantern' } },
  skybeast: { hero: 'pip', name: 'Skybeast set', tier: 'm', color: '#ff4f6d', shot: { tint: '#40f0c8', lum: 0.1, trail: '#2ad8b0', glow: '#6affd8' }, bonus: [
    B('Beast Mark: foes your stones hit take 25% more damage from survivalmons for 3 s'),
    B('When a survivalmon defeats a marked foe, it heals 3% of its HP and you attack 5% faster for 5 s (up to 5 times)'),
    mythic('Spirit Beast', 'stone', 'it calls a spirit beast that runs through foes for 4 times the damage')],
    pieces: { helmet: 'Skybeast Hood', armor: 'Skybeast Pelt', gloves: 'Skybeast Claws', boots: 'Skybeast Paws', main: 'Skybeast Sling', off: 'Fang Stones' } },
};
// Every set in the order of the icon sheet (assets/sprites/icons/gear.png: a row per set, a column per slot)
export const GEAR_ORDER = Object.keys(GEAR_SETS);
// The 6 sets of each hero: the first is the hero's own set, then by tier.
export const HERO_SETS = {};
for (const [id, S] of Object.entries(GEAR_SETS)) (HERO_SETS[S.hero] ||= []).push(id);
// Older saves: Rowan shared your sets; their pieces became the matching Rowan sets (same bonuses).
export const ROWAN_SETS = { ranger: 'scout', gale: 'whirlwind', prospector: 'treasure', hawkeye: 'falcon' };
export const SET_PIECES = [2, 4, 6]; // pieces worn for a set's bonuses (they add up: 6 pieces give all three)
export const pieceName = (hero, set, slot) => GEAR_SETS[set]?.pieces[slot] || '?';
export const setTier = (set) => TIERS[GEAR_SETS[set]?.tier || 'r'];
// A piece's picture (an icon id: see loadGearIcons in gfx/art.js)
export const gearIcon = (set, slot) => `gear_${set}_${slot}`;

// What a gear piece adds at its level L (0 = just owning it), before its tier's bonus
const pct = (v) => +(v * 100).toFixed(1);
export const SLOT_STAT = {
  // (1.34) the new stats (systems/power.js): gear is its own part that multiplies the Training Hall's and the run's:
  // Max HP +10% (+1.5% a level), Armor 2 (+0.3), Attack speed 3 points (+0.4), move speed, Attack +10% (+2%),
  // Crit chance 2 points (+0.2)
  helmet: { key: 'hpPct', val: (L) => 0.10 + 0.015 * L, fmt: (v) => `+${pct(v)}% Max HP` },
  armor: { key: 'armor', val: (L) => 2 + 0.3 * L, fmt: (v) => `+${+v.toFixed(1)} Armor` },
  gloves: { key: 'haste', val: (L) => 0.03 + 0.004 * L, fmt: (v) => `+${+(v * 100).toFixed(1)} Attack speed` },
  boots: { key: 'speed', val: (L) => 0.05 + 0.005 * L, fmt: (v) => `+${pct(v)}% move speed` },
  main: { key: 'might', val: (L) => 0.1 + 0.02 * L, fmt: (v) => `+${pct(v)}% Attack` },
  off: { key: 'crit', val: (L) => 0.02 + 0.002 * L, fmt: (v) => `+${pct(v)}% Crit chance` },
};
// Stars, a piece's second way to grow (beside its level): a drop of a piece you already have is a
// blueprint of that very piece. Enough blueprints add a star: need[stars] of them (5 for the first, one
// more for each star after it), up to max stars. Every star makes the piece's own stat `stat` stronger.
export const STARS = { max: 5, need: [5, 6, 7, 8, 9], stat: 0.1 };
export const starNeed = (stars) => (stars < STARS.max ? STARS.need[stars] : null); // blueprints for the next star
// A piece that already has all its stars still drops like any other (drops are fully random): it turns
// into materials then, more of them the higher its tier.
export const SALVAGE = { r: { wood: 3, iron: 2 }, e: { wood: 6, stone: 4, iron: 4 }, l: { wood: 12, stone: 8, iron: 8 }, m: { wood: 20, stone: 14, iron: 14 } };
// A piece's own stat at level L with its stars: { text, mods }. Epic and Legendary pieces are stronger (TIERS.stat).
export function pieceStat(set, slot, L, stars = 0) {
  const S = SLOT_STAT[slot];
  let v = S.val(L) * setTier(set).stat * (1 + STARS.stat * stars);
  if (S.round) v = Math.round(v);
  return { text: S.fmt(v), mods: { [S.key]: v } };
}

// The hero's boost for the whole survivalmon team (added to the team bonus at the start of a run).
export const HERO_BOOST = {
  rowan: { text: 'Survivalmons attack 15% faster', team: { haste: 0.15 } },
  rowanf: { text: 'Survivalmons attack 15% faster', team: { haste: 0.15 } },
  bram: { text: 'Survivalmons get 20% more HP and take 10% less damage', team: { hp: 0.2, def: 0.1 } },
  lyra: { text: 'Survivalmon skills hit 15% harder', team: { dmg: 0.15 } },
  pip: { text: 'Survivalmons gain 25% more EXP; wild survivalmons appear 20% more often', team: {}, petXp: 0.25, wild: 0.2 },
};
export const HERO_UNLOCK = {
  rowan: { text: 'You' },
  rowanf: { text: 'Find Rowan past the North Gate (win at North Gate Lv 1)' },
  bram: { text: 'Find Bram past the South Gate (win at South Gate Lv 1)' },
  lyra: { text: 'Find Lyra past the East Gate (win at East Gate Lv 1)' },
  pip: { text: 'Find Pip past the West Gate (win at West Gate Lv 1)' },
};

// Every piece the hero wears (all 6 slots filled) at least this level
export const MILESTONES = [
  { level: 5, text: '+5% damage for every survivalmon', team: { dmg: 0.05 } },
  { level: 10, text: '+5% HP for every survivalmon', team: { hp: 0.05 } },
  { level: 15, text: '+10% coins from every run', coins: 0.1 },
  { level: 20, text: 'Survivalmons attack 10% faster', team: { haste: 0.1 } },
  { level: 30, text: '+10% damage and HP for every survivalmon', team: { dmg: 0.1, hp: 0.1 } },
];

// Workshop tools: better gathering in runs. A tool's top level is set by the Workshop's level.
// (1.25) The axe, pickaxe and spade go to Lv 20 (+300%) at Workshop Lv 5, for gear past Lv 50 (was 10).
export const TOOLS = [
  { id: 'axe', name: 'Woodcutter axe', icon: 'tool_axe', per: 0.15, max: 20, mats: ['wood'], text: (L) => (L ? `+${L * 15}% wood from gathering spots` : 'Gathering spots give the usual wood') },
  { id: 'pick', name: 'Mining pickaxe', icon: 'tool_pick', per: 0.15, max: 20, mats: ['stone', 'iron'], text: (L) => (L ? `+${L * 15}% stone and iron from gathering spots` : 'Gathering spots give the usual stone and iron') },
  { id: 'spade', name: 'Clay spade', icon: 'tool_spade', per: 0.15, max: 20, mats: ['clay'], text: (L) => (L ? `+${L * 15}% clay from gathering spots` : 'Gathering spots give the usual clay') },
  { id: 'hands', name: 'Quick hands', icon: 'gear_gloves', per: 0.08, max: 5, mats: [], text: (L) => (L ? `Gathering takes ${L * 8}% less time` : 'Gathering takes the usual time') },
];
export function toolCost(id, L) {
  return { coins: Math.round((150 * Math.pow(1.55, L)) / 10) * 10, wood: 8 + 6 * L, stone: id === 'axe' ? 0 : 6 + 4 * L, iron: L >= 3 ? 2 * (L - 2) : 0 };
}

// (1.25) Gear goes to Lv 100 (Workshop Lv 5). Each slot takes its own two materials, and the six slots use
// all six pairs of the four, so a full set needs every material about equally (each one is in 3 slots).
export const SLOT_MATS = { helmet: ['stone', 'iron'], armor: ['iron', 'clay'], gloves: ['wood', 'clay'], boots: ['stone', 'clay'], main: ['wood', 'iron'], off: ['wood', 'stone'] };
// How much of each of its two materials a level takes: about what gear took before up to Lv 50 (1 at Lv 0,
// 25 at Lv 49), then a lot more: 39 at Lv 50, about 6,200 at Lv 70 and 35,000 at Lv 99. Lv 50 to 100
// takes about 600,000 of each (the owner, Dec 9: what the balance players had piled up by the time
// their gear was at Lv 50); a full set, 1.8 million of every material.
export const MAT_PER_K = 14;
export function slotMat(L) {
  if (L < 50) return 1 + Math.floor(L / 2);
  const k = L - 49;
  return 25 + Math.round(MAT_PER_K * k * k);
}
// Cost to raise a piece from level L: coins 1.25x the level before (as always), and its slot's two materials
export function slotCost(L, slot) {
  const c = { coins: Math.round(30 * Math.pow(1.25, L)) }, m = slotMat(L);
  for (const k of SLOT_MATS[slot] || ['wood', 'stone']) c[k] = m;
  return c;
}

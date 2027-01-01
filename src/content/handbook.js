// The Guide's words (ui/handbook_ui.js): every rule a player needs, chapter by chapter. Written from the
// code (1.24): when a rule or number changes in the game, change it here too.
// A chapter: { id, name, icon (a game icon), where (where it is and when it opens), sections: [{ h, body }] }.
// A body is a list of blocks: a paragraph (string), { ul: [lines] }, { tbl: [[header], [row], ...] } or
// { note: line }. In a line: **bold**, {i:coin} a game icon, {m:emberpup} a survivalmon, [[gates]] or
// [[gates|the gates]] a link to another chapter.

import { LEGENDS, LEGEND_IDS } from './legendary.js';
import { CHESTS as TCHESTS, SHOP_CHESTS, ROLL, DROP, LANDS, ARTS, artText } from './chests.js';
import { Artifacts } from '../systems/artifacts.js';
import { Box } from '../systems/collection.js';
import { isComputer } from '../core/bigscreen.js';
import { CHRISTMAS } from './season.js';
import { STORE } from './store.js';

const XMAS = CHRISTMAS.on; // (the lines about Christmas and costumes come with that update)

const START = { id: 'start', name: 'Start here', icon: 'heart', where: 'New here, or back after a break? Read this first. Every other part of the game has its own chapter on the left.', sections: [
  { h: 'What is Survivalmon?', body: [
    "You are a ranger trainee, and you live in **Hearthvale**. A star fell, and its Blight turns the land's creatures dark. Head out through the town's gates on **runs**, survive the monsters, free wild **survivalmons** to fight beside you and bring treasure home.",
    'Back in town you spend what you found to grow stronger: upgrade buildings, train your hero, hatch eggs, raise and evolve survivalmons and level up gear. Then you head out again, a little further each time.',
  ] },
  { h: 'One round of the game', body: [
    { ul: [
      '**Head out:** talk to a gate guard in town, pick your hero and team, and go. See [[runs]].',
      '**Survive:** your weapon fires on its own, so keep moving. Grab the blue gems to level up and pick a card each time. See [[hero|Your hero]].',
      '**Come home:** the run ends when you beat the Night Lord or when you fall. You keep everything you picked up, even if you fell.',
      '**Grow:** spend coins, Spirit Drops and materials in town. See [[town|Town and buildings]].',
      '**Win:** the Night Lord comes at 7:30. Beat him to win and open the next gate. See [[gates]].',
    ] },
  ] },
  { h: 'Controls', body: [
    { tbl: [['To', 'Touch', 'Keyboard'],
      ['Move', 'Drag anywhere on the left side (upright: anywhere)', 'WASD or the arrow keys'],
      ['Dash (a quick dodge)', 'DASH, or tap twice fast', 'Space'],
      ['Enter, search, talk', '! (or tap the speech bubble)', 'E'],
      ['Use an item (in a run)', 'The bag button under the map', 'B'],
      ['Pause a run, or ⚙️ Settings in town', 'II', 'Esc'],
      ['Sound on or off', '', 'M']] },
    'You can hold your phone **upright or sideways**, and turn it at any time, even in the middle of a run. On Android, **Hold the phone** in **⚙️ Settings** keeps the game one way.',
    'Walk out of a door to leave a building. **Controls** in **⚙️ Settings** switches between Auto, Touch and Keyboard.',
  ] },
  { h: 'The screen in a run', body: [
    { ul: [
      '**The top strip:** your level on the left, the clock in the middle (how long you have been out), and the coins, Spirit Drops and monsters defeated this run on the right.',
      '**The thin blue line:** EXP to your next level. **The teal line under it:** your team\'s berry bar (see [[mons|Survivalmons]]).',
      '**The small map:** where you are, and the zone you\'re in. Tap it to make it bigger.',
      '**Health bars** under your hero and under each survivalmon.',
      'An arrow at the edge of the screen points to a wild survivalmon or a boss.',
      '**Rare drops** are easy to spot: eggs, evolution stones and gear stand in a beam of light. When one is out of view, a pointer with its picture at the edge of the screen shows the way. It works for treasure chests, eggs, evolution stones and gear from Epic up, the nearest 3 at a time.',
    ] },
  ] },
  { h: 'Help is always here', body: [
    "Moss's tips explain each thing the first time you meet it. Turn them on or off with **Moss's tips** in **⚙️ Settings** (in town, or from the pause menu in a run).",
    'This Guide is always close: **📋 Menu → 📖 Guide** in town, on the title screen and in the pause menu of a run. Use the search box at the top to find any word.',
  ] },
] };

const RUNS = { id: 'runs', name: 'Runs', icon: 'hourglass', where: 'Talk to a gate guard in town (Ollie stands at the North Gate), pick your team and head out.', sections: [
  { h: 'How long a run lasts', body: [
    'The clock at the top counts up from 0:00. The **Night Lord** comes at **7:30**, and the run goes on until you beat him or you fall, so a run takes about **8 minutes**, or longer if he is tough for you. If you are not strong enough yet you fall before that: you still keep what you found, so spend it in town and go again.',
    '**The clock stops** inside houses, and while the pause menu, the bag, a card pick or a tip is open.',
  ] },
  { h: 'Bosses and the Night Lord', body: [
    { tbl: [['Time', 'Boss'], ['2:00', 'The Ink King'], ['4:00', 'The Blighted Elder'], ['6:00', 'The Star Colossus'], ['7:30', 'The **Night Lord**']] },
    'Every boss drops coins, berries and materials, often an egg (35%), and an evolution stone 40% of the time at North Gate Lv 1, more past each gate (always from South Gate Lv 2 on). After each of the three bosses before the Night Lord you pick **one of three cards**: a new treasure chest, an upgrade for one you have, or a skill up (see [[chests]]). The Night Lord always leaves a Gold or a Star chest.',
    '**Elite** monsters (bigger and tougher) come every 20 seconds. They drop coins, berries and materials, and sometimes a treasure chest.',
    'Big groups come at set times, sometimes in a ring around you. A ring always leaves a gap to run through.',
  ] },
  { h: 'Winning a run', body: [
    'There is no time limit: **the night goes on until the Night Lord falls**. Beat him to win. The clock keeps counting, so you can see how long it took you.',
    'A win opens the next gate or gate level (see [[gates]]). The first win at each gate Lv 1 also brings back one of your friends, a new hero (see [[hero|Your hero]]).',
  ] },
  { h: 'How a run ends, and what you keep', body: [
    'A run ends when you beat the Night Lord, when your health runs out, or when you tap **End run** in the pause menu (tap it twice).',
    '**You keep everything you found, however the run ends, even if you fell:** coins, Spirit Drops, Skyfall Shards, materials, gear, eggs, evolution stones and every survivalmon you freed. Everything still on the ground is picked up for you, treasure chests too. You open your chests right after the run (see [[chests]]).',
    '**What every run starts over:** your hero\'s level and cards, your weapon\'s level and evolves, and skill ups. Only a **won** run opens a new gate level.',
    'At the end your survivalmons share the EXP they earned (see [[levels|Levels and EXP]]). If you close the game in the middle of a run, it waits for you: continue it or end it the next time you play (see Leaving in the middle of a run).',
    '**The run summary** shows each currency and material as what you have now, with what this run added in green: **1.09M (+1.07M)**. Down the left are the run\'s numbers (bosses, elites, damage, coins a minute, chests...). On the right is what was in your chests: every gear piece (**New**, a blueprint **BP**, a star **★** or turned into materials), the stones, eggs and survivalmons you found, and what each of your team did: damage with its share, damage taken and healing. The pause menu\'s **This run** tab shows the same while the run goes on.',
  ] },
  { h: 'Houses and buildings', body: [
    'Walk to a door in the wild and use ! (or E) to step inside. **Inside, the clock stops and nothing can hurt you.** Search shelves, crates, barrels, pots, cupboards and chests for coins, berries, materials, hearts and EXP.',
    { ul: [
      '**The chests inside buildings** open on the spot. They come in wood, silver and gold. Better ones hold more, and can hold evolution stones and eggs. Each has a 1% chance of a **Wood treasure chest**, to open after the run.',
      'Only chests and altars inside buildings give the **Move speed, Pickup range and EXP gain** cards.',
      'Shrines are rarer, and every one has an **altar** that always gives a **treasure chest** (see [[chests]]), sometimes with an evolution stone or an egg. Every land has its own shrines, and the Blossom Glades the most.',
      'Now and then a building has a trapdoor to a basement full of gold and a gold chest.',
    ] },
  ] },
  { h: 'Gathering materials', body: [
    'Walk up to a **mine** (a woodpile, a quarry rock, a clay pit or an iron rock) and stay close for a moment to gather {i:mat_wood} wood, {i:mat_stone} stone, {i:mat_clay} clay or {i:mat_iron} iron. You don\'t have to stand still. Materials upgrade buildings, tools and gear.',
    'Each mine glows on the ground in its material\'s colour and has a badge with its material above it, so you can spot it in a fight and at night. **Tap the small map** to make it bigger: every mine shows there with its material, so you can run to the one you need. Tap it again to make it small.',
    'The Workshop\'s tools make you gather more, and faster (see [[gear]]).',
  ] },
  { h: 'Zones', body: [
    'Every run makes a new map with all eight zones. You always start in the Leafy Meadow.',
    { tbl: [['Zone', 'Basic mons that live there', 'Materials'],
      ['Leafy Meadow', '{m:leafkit} Leafkit, {m:lumilamb} Lumilamb', 'wood, stone'],
      ['Lakelands', '{m:venewt} Venewt, {m:lilybug} Lilybug', 'clay, wood'],
      ['Stony Quarry', '{m:pebblet} Pebblet, {m:ferrit} Ferrit', 'stone, iron'],
      ['Ember Fields', '{m:emberpup} Emberpup, {m:drakling} Drakling', 'iron, stone, wood'],
      ['Windy Highlands', '{m:voltowl} Voltowl, {m:snowpip} Snowpip', 'iron, stone, wood'],
      ['Blossom Glades', '{m:glimmoth} Glimmoth, {m:psylotl} Psylotl', 'wood, clay'],
      ['Twilight Hollow', '{m:duskit} Duskit, {m:cometail} Cometail', 'stone, iron, wood'],
      ['Seashell Shore', '{m:puddlit} Puddlit, {m:conchling} Conchling', 'wood, stone, clay']] },
  ] },
  { h: 'Wild survivalmons', body: [
    'Wild survivalmons start turning up once your first egg has hatched. The star has turned them strange: **beat one to free it**. It joins your team if there is room, or waits for you at the Ranch. They never run away, so take your time.',
    { ul: [
      'Until you free your first one, one is sure to come 10 seconds into a run. After that they come by chance: **0.7% every second**, about one every 2 to 3 minutes. An arrow at the edge of the screen shows the way.',
      'Only one comes at a time: while one is out, no other comes. At 3:12 and 7:12 of a run, one always comes for you.',
      'Most come from the zone you\'re in. Its level is 1, plus 1 for every minute of the run, plus 4 for every gate step.',
      'Freeing one pays coins and Spirit Drops (10 of each at North Gate Lv 1, more past every gate, and Coin gain adds to the coins) and 5 berries, and sometimes gear or an evolution stone.',
      'More of them: the Training Hall\'s **Wild survivalmons**, the Shrine\'s **Call of the wild**, the **Lucky Star** skill, Pip and two of his sets all raise that chance. The Merchant\'s **Lure Horn** calls some right away.',
      '**Beginner\'s Luck:** a welcome gift for new players. For 24 hours from the moment you get it in town, wild survivalmons appear twice as often. The chip with the gift box counts down. Players from before it was added get the same gift once, as a **Lucky Day**.',
      'Dark creatures never join you. Only survivalmons can be freed.',
    ] },
  ] },
  { h: 'Sunset and night', body: [
    'The sun starts to set at about 3:40, and night is full at about 6:35. **Monsters grow stronger in the dark:** up to 1.3× health, 1.4× damage and a little faster (bosses half of that).',
    { ul: [
      'Packs of **Moonfangs** come out after sunset, and **Nightshade Witches** once it is dark.',
      'Night creatures hate light. In daylight they take double damage. At night, close to you (in your lantern\'s glow) they move 25% slower and take more damage. Lightning and Fairy-type survivalmons hurt them more.',
      'In [[infini|Infiniwild]] it is always night.',
    ] },
  ] },
  { h: 'Monsters grow', body: [
    'The longer a run goes, the tougher the monsters: by 8:00 they have about 7× the health and hit twice as hard as at the start. Each gate makes them tougher again (see [[gates]]). Fewer monsters come while a boss is out.',
  ] },
  { h: 'Health', body: [
    'Your hero starts with 100 HP and **does not heal on their own** until you take Regen cards or gear. Red {i:heart} hearts heal 20 HP, and every berry heals a little. Right after a hit you are safe for a moment, and you can\'t be hurt while you **dash**.',
    'The bag holds healing items too (see [[bag|Merchant and bag]]).',
  ] },
] };

const HERO = { id: 'hero', name: 'Your hero', icon: 'up_hp', where: 'Pick your hero on the team screen before a run.', sections: [
  { h: 'The heroes', body: [
    'You start as yourself, a boy or a girl with your own name. Your four friends are lost past the gates: the first win at each gate Lv 1 brings one back, and then you can play as them: tap your hero\'s picture on the team screen, or **Play this hero** at the Workshop.',
    { tbl: [['Hero', 'Weapon', 'Their own perks', 'Boost for your survivalmons', 'Joins'],
      ['You', 'Bow', 'None', 'Attack 15% faster', 'From the start'],
      ['Rowan', 'Boomerang', '110 Move speed, 9% Crit chance', 'Attack 15% faster', 'Win North Gate Lv 1'],
      ['Lyra', 'Wand', '111 Attack speed, +10% Area', 'Skills hit 15% harder', 'Win East Gate Lv 1'],
      ['Bram', 'Spear', '195 Max HP, 12 Armor, 95 Move speed', '+20% HP, take 10% less damage', 'Win South Gate Lv 1'],
      ['Pip', 'Sling', '+35% Team damage, +50% survivalmon EXP, +10% Luck', '+25% EXP, wild survivalmons 20% more often', 'Win West Gate Lv 1']] },
    'Each hero has their own gear sets (see [[gear]]).',
  ] },
  { h: 'Levels in a run', body: [
    'Monsters drop blue {i:gem_s} **EXP gems**. Walk near them to pick them up. A full EXP bar is a **level up**: pick 1 of 3 cards.',
    'Your level only lasts for the run: every run starts again at level 1. Each level also makes your survivalmons hit 2% harder, and gives Ranger EXP for your [[tree|Ranger Rank]].',
    'The top level is **Lv 80**. Up to Lv 70 levels come quickly; from Lv 70 each level needs 1.6 times the EXP of the one before, so Lv 80 is a long way off. At Lv 80 the bar says MAX, and every full bar of EXP after that heals you a quarter of your Max HP.',
    'For strength that lasts, raise your Ranger Rank, train at the [[training|Training Hall]] and level up your [[gear]].',
  ] },
  { h: 'Ranger Rank', body: [
    'Your hero grows for good with their **Ranger Rank** (up to 100): every Rank adds 3% Attack and Max HP and a little Attack speed, Crit chance, Crit damage and Armor. Every hero level you reach in a run gives Ranger EXP. See [[tree|Skill tree and mon weapons]].',
    'The [[training|Training Hall]], [[gear]] and the run\'s cards each multiply Attack, Max HP, Armor and Regen on top. The Stats screen shows where every number comes from.',
  ] },
  { h: 'Level-up cards', body: [
    'Most level-up cards make your hero stronger:',
    { tbl: [['Card', 'Gives (a Common card)'], ['Max HP', '+12 Max HP'], ['Regen', '+0.2 HP every second'], ['Attack', '+6% Attack'], ['Armor', '+1.4 Armor'], ['Attack speed', '+4%'], ['Crit chance', '+3.5%'], ['Crit damage', '+12%']] },
    { ul: [
      'The color shows how rare a card is: cream is **Common**, blue is **Rare** (1.4× as strong) and purple is **Epic** (1.8×). Luck makes Rare and Epic come more often.',
      'About 1 level-up in 3 has a gold **weapon card** (see [[weapons]]).',
      'The strip on top of a card says who it is for: your hero, your team, one survivalmon or your weapon. The change shows as an arrow, like Attack 175% → 181%.',
      '**Reroll** swaps the cards for new ones, free: 3 times a run for hero cards (level-ups and chests) and 3 times for team cards (the berry bar and a boss\'s Skill up). Then no more. Lucky Draw in a skill tree adds hero card rerolls.',
      '**Auto**, under the cards, picks for you from then on, so your run never stops: **Random** takes any card, and **Attack**, **Defense** and **Mon weapons** take the card that fits best (when none does, a free reroll is used first). Change it or turn it off in the pause screen or in **⚙️ Settings**. A boss\'s three cards are always yours to pick.',
    ] },
    '**Move speed, Pickup range and EXP gain** cards only come from chests and altars inside buildings.',
    'Some cards stop coming once your hero has enough of that stat, counting the Training Hall, gear and cards together: **Attack speed** at +45% (Training Hall Attack speed Lv 15 is already there), **Crit chance** at 40%, **Armor** at 16 (Training Hall Armor Lv 8), **Move speed** at +70% and **Extra projectiles** at 2.',
  ] },
  { h: 'What the stats do', body: [
    { tbl: [['Stat', 'What it does'],
      ['Max HP', 'How much damage you can take.'],
      ['Regen', 'HP you get back every second. It starts at 0.'],
      ['Armor', 'Less damage taken: 20 Armor is 50% less.'],
      ['Move speed', 'How fast you walk.'],
      ['Attack', 'How hard your weapons hit.'],
      ['Attack speed', 'How often your weapons fire. It also makes your dash ready sooner.'],
      ['Area', 'How big your weapons\' hits and blasts are.'],
      ['Extra projectiles', 'More shots each time.'],
      ['Crit chance / Crit damage', 'The chance of a critical hit, and how much harder it hits.'],
      ['Pickup range', 'How far away gems, coins, stones, eggs and treasure chests fly to you. Magnets, bombs and buried chests wait until you step on them.'],
      ['Luck', 'More Rare and Epic cards, and better drops from chests and bosses.'],
      ['EXP gain', 'More EXP from every gem.'],
      ['Team damage', 'How hard your survivalmons hit.']] },
    'The pause menu\'s **Hero & team** tab shows all your stats during a run.',
  ] },
  { h: 'Dash', body: ['A quick dodge in the way you are moving. **You can\'t be hurt while dashing.** It is ready again after about 2 seconds, sooner with more Attack speed.'] },
] };

const WEAPONS = { id: 'weapons', name: 'Weapons', icon: 'bow', where: "Each hero has one weapon. It fires on its own, so you just move.", sections: [
  { h: '12 weapon levels', body: [
    'Gold **weapon cards** come in your level-ups. Each one raises your weapon a level, and the card says what the level adds (like Arrows in each rain 8 → 12). Your weapon starts at level 1 every run.',
    { tbl: [['Level', 'What happens'], ['2, 3', 'Stronger'], ['4', '**First evolve:** the card at level 3 says Evolve the weapon. Pick 1 of the 2 choices offered.'], ['5 to 7', 'Stronger'], ['8', '**Second evolve:** its choices come from the branch of your first evolve.'], ['9 to 11', 'Stronger'], ['12', '**Element:** pick 1 of 3 elements (out of 5, chosen at random). It works on every hit and names your weapon\'s final form.']] },
  ] },
  { h: 'First evolves', body: [
    { tbl: [['Hero', 'Weapon', 'First evolves'], ['You', 'Hunter Bow', 'Volley, Longshot, Quickdraw'], ['Rowan', 'Boomerang', 'Twin Throw, Big Rang, Seeker Rang'], ['Bram', "Ranger's Spear", 'Sweep, Long Thrust, Flurry'], ['Lyra', 'Magic Wand', 'Spark Trail, Big Burst, Spark Swarm'], ['Pip', 'Pebble Sling', 'Super Bounce, Scatter Shot, Boulder']] },
    'Each choice changes what the next evolve offers, so every run can play differently.',
  ] },
  { h: 'Elements', body: [
    { tbl: [['Element', 'On every hit'],
      ['🔥 Fire', 'Burns for 3 seconds: a quarter of the hit\'s damage every second.'],
      ['❄️ Ice', 'Chills (slows) for 2 seconds. 3 hits within 2 seconds freeze a foe for 1 second. Bosses are only chilled.'],
      ['☠️ Poison', 'Stacks up to 5 times. Each stack does 15% of the hit every second for 4 seconds.'],
      ['⚡ Lightning', 'A bolt jumps to 2 foes nearby for a quarter of the hit. It also hurts night creatures more.'],
      ['✨ Light', 'The foe glows for 3 seconds, and your survivalmons do 25% more damage to it.']] },
  ] },
  { h: 'Set weapons', body: ['Every gear set has its own weapon piece, and each one shoots its own way. With all 6 pieces of a Legendary or Mythic set equipped, your weapon also charges a big attack (see [[gear]]).'] },
] };

// (1.34) the archer's skill tree, Ranger Ranks, the ultimate and the mon weapons
const TREE = { id: 'tree', name: 'Skill tree and mon weapons', icon: 'bow', where: "Coach Hale's **Training Hall**: tap a hero on the left, under Upgrades. Every hero has a tree of their own, and the number on each hero shows the points it has left. Tap a skill to read it on the right, then **+ Spend 1** (or tap the skill again). When new points wait, the arrow in town points to the Training Hall.", sections: [
  { h: 'Ranger Ranks', body: [
    'Every hero level you reach in a run gives **Ranger EXP**. Fill the bar and your **Ranger Rank** goes up, up to Rank 100. The run summary shows the EXP you got.',
    'Each Rank makes your hero a little stronger for good (+3% Attack and Max HP, and a bit of Attack speed, Crit chance, Crit damage and Armor), and gives **1 skill point**.',
    'Up to **25 bonus points** come from the rest of the game: gates cleared, Infiniwild depth, goals and more. The tree page lists them. That makes 125 points at most.',
  ] },
  { h: 'The tree', body: [
    { tbl: [['Points', 'What opens'], ['0', '**Basics**: the hero\'s own part (You: Archer, Rowan: Catcher, Bram: Guardian, Lyra: Spellcraft, Pip: Keeper)'], ['25', '**Path**: pick one of three, and the weapon becomes it in every run (the bow: Volley, Longshot or Quickdraw)'], ['70', '**Second evolve**: 1 of 3 for your path, and at 10 points in it, its **element** (fire, ice, poison, lightning or glow)'], ['100', '**Ultimate**: a big move with its own skills']] },
    'It grows like a tree. Inside each part the rows open with the points you spend in that part: the **🔒** and number on the left of a row say how many. A skill joined to one above it by a line needs a point in that one first. The round skills are the big ones.',
    'Tap a skill to read it, tap it again (or **+**) to spend a point. **−** takes a point back. Taking points back is free, in town, any time: try things out.',
    'With a tree, your weapon gets **no weapon cards** in runs: the tree decides it. Some skills add their own cards to your level-ups instead.',
  ] },
  { h: 'The ultimate', body: [
    'Every hit fills the **★** meter (the round button above DASH, or **Q** on a keyboard). When it is full, tap it. After each ultimate the meter takes at least 30 seconds to fill again (a little less with **Charge**).',
    { tbl: [['Hero', 'Ultimates (one for each path)'], ['You', '**Pack Volley** (your survivalmons fire volleys too), **Trophy Hunt** (every hit on the strongest foe is a crit), **Stampede** (you shoot 3 times as fast, safe for 2 s)'], ['Rowan', '**Rang Storm** (boomerangs circle you), **Titan Rang** (giant stunning throws), **Homing Flock** (your survivalmons throw seeking rangs)'], ['Bram', '**Harvest Moon** (a whirl that pulls foes in), **Skyfall Spears** (giant spears fall from the sky), **Iron Wall** (you and the team take much less damage and hit back)'], ['Lyra', '**Arcane Circle** (a magic ring that hurts and slows foes and speeds up your team), **Meteor Shower** (meteors on the biggest groups), **Familiar Choir** (your survivalmons cast your sparks)'], ['Pip', '**Treat Party** (the team heals and hits harder and faster), **Pebble Storm** (a downpour of pebbles), **Rolling Thunder** (giant boulders that stun)']] },
    'In the pause menu, **Auto** fires it as soon as it is full.',
  ] },
  { h: 'Mon weapons', body: [
    'Every basic mon teaches your hero **one extra weapon**. Only the weapons of your team show up on your level-up cards. A breed teaches both its parents\' weapons.',
    'Up to **4 mon weapons** a run, each from Lv 1 to Lv 10 (Max). Every level adds 40%, and Lv 10 adds something special.',
    'On a level-up, each of the 3 cards has a **30% chance** to be a mon weapon card, any of your team\'s weapons alike (once you have 4, one of those 4). The rest are hero cards.',
    '**Weapon points** decide how strong each one is. Every survivalmon on your team gives points to its parents\' weapons: a basic mon 1, a level 1 breed 1 for each parent, a level 2 breed 1.5, a level 3 breed 2. Each star adds 20% of that. The mon\'s level doesn\'t count.',
    'Each point is worth **18% of your hero\'s Attack a second** on one foe at Lv 1 (with your crits). Weapons that reach many foes do more in a crowd.',
    { tbl: [['Basic mon', 'Weapon', 'What it does'],
      ['Leafkit', 'Leaf Whirl', 'Leaves circle you'], ['Pebblet', 'Stone Shield', 'Blocks hits; stones fly when it breaks'], ['Emberpup', 'Fire Trail', 'Fire where you walk'],
      ['Voltowl', 'Thunder Strike', 'Lightning on foes near you'], ['Puddlit', 'Bubbles', 'Bubbles that pop and slow'], ['Glimmoth', 'Glitter Cloud', 'A cloud that hurts foes around you'],
      ['Duskit', 'Shadow Claw', 'Slashes in front of you'], ['Snowpip', 'Frost Nova', 'Ice bursts around you and slows'], ['Venewt', 'Poison Puddle', 'Poison puddles on groups'],
      ['Ferrit', 'Saw Blades', 'Blades bounce round the screen'], ['Lumilamb', 'Healing Halo', 'Heals you and the team'], ['Drakling', 'Dragon Breath', 'Fire in a cone'],
      ['Psylotl', 'Mind Orbs', 'Orbs that seek foes and daze'], ['Cometail', 'Starfall', 'Stars fall on foes']] },
    'Every mon weapon has its own icon, with the mon that teaches it on the corner. The run summary (and **This run** in the pause menu) lists your mon weapons: the damage each one did, what Stone Shield blocked and what Healing Halo healed.',
  ] },
] };

const MONS = { id: 'mons', name: 'Survivalmons', icon: 'collar', where: "Dell's **Ranch** keeps every survivalmon you own. Tap one there to see its page.", sections: [
  { h: 'Your team', body: [
    'Survivalmons fight beside you on runs. Your team holds **3** at first, and up to **5** as the **Gatehouse** levels up (3, 4, 4, 5, 5).',
    'Pick your team on the screen that opens when you head out of a gate or into Infiniwild. Tap a survivalmon for its card and tap **Add to the team**. If the team is full, your team glows on the card: tap the one that leaves and the new one takes its slot. The card stays open, so you see it join. In the team, its card can move it to another slot or **Take out**. A new survivalmon joins the team by itself if there is room. A fainted one can\'t go until it is healed.',
    'Your team stays where it is in the list, with a **gold ring** and its slot number, so nothing jumps when you change it. The panel on the right shows what the team brings: how many attacks of each attack type (every attack counts, not only each one\'s own), the **mon weapons** it teaches your hero (with their points) and every passive. The ⚡ number at the top is your Power (hero and team): when it changes, the change shows beside it for a moment.',
    'Sort and filter the list with the buttons above it (sort by Power, level or stars; show only one **Basic mon** and its breeds, one **Passive**, one attack type or one group). Each basic mon\'s name has its type\'s color. A survivalmon\'s card shows the ones before and after it: ‹ › or a swipe steps through the list in that same order, so with a filter on you only see those.',
  ] },
  { h: 'The berry bar', body: [
    'Berries drop from monsters, bushes, chests and bosses. Each berry fills the **teal line** under your EXP bar, heals you and your team a little, and gives your survivalmons EXP.',
    'When the bar is full your team gets an upgrade: pick 1 of 3 **team cards**. The bar needs 5 berries, then 7, 9, 11 and so on.',
    { tbl: [['Team card', 'Gives (a Common card)'], ['Team damage', '+10%'], ['Team attack speed', '+7%'], ['Team defense', '+6%'], ['Team max HP', '+12%'], ['Team crit chance', '+4%'], ['Team heal', 'Heals and wakes up the whole team (only when one is hurt or fainted)'], ['Passive skills', 'Every survivalmon\'s passive skills +10% stronger (up to 10)']] },
    'Attack type cards make the **attacks** of one type stronger, not the survivalmons: a breed with an Area attack and a Projectile attack only gets an Area card on its Area attack. Up to **10 of each** a run, only for types on your team:',
    { tbl: [['Card', 'Each card'], ['Projectile attacks', '+10% damage'], ['Area attacks', '+4% damage, the area 10% bigger'], ['Charge attacks', '+7% damage, rolls 7% faster (back sooner to roll again)'], ['Chain attacks', 'By turns: +10% damage, then +1 jump'], ['Support attacks', 'Blessings (heal, damage, Attack speed, less damage taken) and slows +10% stronger']] },
    'Attack type cards and Passive skills cards have no rarity: every one gives the same. Only the cards for the whole team (Team damage, Team max HP...) can be Rare or Epic.',
    'Team attack speed, Team defense and Team crit chance cards stop coming at 40%, 50% and 40%, counting the Spirit Shrine and your hero\'s boost too: Team attack speed cards stop at Shrine Lv 20.',
  ] },
  { h: 'Stats', body: [
    'A survivalmon\'s page shows **HP**, **Attack**, **Speed** (100 is a normal attack rate), **Defense** (less damage taken) and **Crit**. Every level adds HP and Attack.',
    'Its attack type shapes its stats: Charge and Area survivalmons are tougher, Projectile and Chain ones hit harder, and Support ones help more than they hit.',
  ] },
  { h: 'Attack types', body: [
    { tbl: [['Type', 'How it fights'], ['Projectile', 'Shoots at foes.'], ['Chain', 'Its attack jumps from foe to foe.'], ['Area', 'Hurts every foe around it or on a patch of ground.'], ['Charge', 'Rushes into foes. Monsters that come close to it go for it instead of you.'], ['Support', 'Heals and helps the team: Lumilamb heals you and the team every 8 seconds, and everyone hits 10% harder for 4 seconds.']] },
    'Leafkit\'s Razor Leaf also heals you and the team every 9 seconds.',
  ] },
  { h: 'Skills and grades', body: [
    'Every survivalmon has **its own attack** and **one more skill**. Each skill has its own picture (a Great or Supreme attack shows the one it grew from) and a grade: **D, C, B, A or S**, the coloured dot on its corner. A better grade is stronger:',
    { tbl: [['Grade', 'D', 'C', 'B', 'A', 'S'], ['How strong', '70%', '85%', '100%', '120%', '150%'], ['Chance on a new one', '65%', '20%', '10%', '4%', '1%']] },
    'An **S** attack also gets a twist: one more shot, two more jumps, a faster charge or a bigger area. The [[shrine|Spirit Shrine]]\'s research makes better grades more likely.',
    'A survivalmon\'s card spells out its attack in **numbers**: the damage of a hit, how often it attacks, how far it reaches, and what its burns, slows, stuns, knockback and heals do. The card counts your hero\'s bonuses for the team, as a run starts. In a run, ⏸ Pause → **Hero & team** shows the numbers as they are right now, with that run\'s cards and levels. Crits and monsters\' Armor change from hit to hit, so they aren\'t in the numbers.',
    'The numbers a better grade raises are drawn in the **grade\'s colour**. Tap **D–S** next to an attack to see them at every grade. A survivalmon\'s **burn** grows with its own Attack and grade, like its hits.',
    { tbl: [['Skill', 'What it does (D → S)'],
      ['Swift Strike', 'Attacks 8% → 28% faster'],
      ['Thick Hide', 'Takes 10% → 35% less damage'],
      ['Vampire Bite', 'Heals 3% → 11% of the damage it deals'],
      ['Battle Cry', 'The whole team deals 4% → 14% more damage'],
      ['Second Wind', 'Gets back up once a run with 20% → 70% HP'],
      ['Big Heart', '10% → 35% more Max HP'],
      ['Sharp Claws', '6% → 22% chance of a critical hit'],
      ['Gem Nose', '5% → 18% more coins and materials'],
      ['Lucky Star', 'Wild survivalmons appear 6% → 22% more often']] },
    '**Raising a grade:** the Skill up card after a boss (for that run only), 3 stars (its own attack, for good), evolving (its own attack, for good), and a small chance while training at the Ranch (for good). Breeding passes grades on (see [[breeding]]).',
  ] },
  { h: 'Types', body: [
    'There are 16 types: Fire, Water, Grass, Storm, Rock, Fairy, Shadow, Ice, Toxic, Metal, Light, Dragon, Mind, Cosmic, Sand and Bug. A survivalmon\'s type says which evolution stone it needs (see [[evolving]]). Fairy-type attacks hurt night creatures more.',
  ] },
  { h: 'The 16 basic mons', body: [
    { tbl: [['', 'Basic mon', 'Type', 'Attack'],
      ['{m:emberpup}', 'Emberpup', 'Fire', 'Projectile'], ['{m:leafkit}', 'Leafkit', 'Grass', 'Projectile, heals'], ['{m:voltowl}', 'Voltowl', 'Storm', 'Chain'], ['{m:puddlit}', 'Puddlit', 'Water', 'Projectile'], ['{m:pebblet}', 'Pebblet', 'Rock', 'Charge'],
      ['{m:glimmoth}', 'Glimmoth', 'Fairy', 'Area'], ['{m:duskit}', 'Duskit', 'Shadow', 'Projectile'], ['{m:snowpip}', 'Snowpip', 'Ice', 'Projectile'], ['{m:venewt}', 'Venewt', 'Toxic', 'Area'], ['{m:ferrit}', 'Ferrit', 'Metal', 'Projectile'],
      ['{m:lumilamb}', 'Lumilamb', 'Light', 'Support'], ['{m:drakling}', 'Drakling', 'Dragon', 'Area'], ['{m:psylotl}', 'Psylotl', 'Mind', 'Chain'], ['{m:cometail}', 'Cometail', 'Cosmic', 'Area'],
      ['{m:conchling}', 'Conchling', 'Sand', 'Area, slows'], ['{m:lilybug}', 'Lilybug', 'Bug', 'Area, knocks foes back']] },
    'Where each one lives is in [[runs|Runs › Zones]]. Two basic mons make a **level 1 breed**, which evolves into a **level 2** and a **level 3 breed**: see [[breeding]] and [[evolving]].',
  ] },
  { h: 'Fainting and healing', body: [
    'A survivalmon whose HP runs out **faints**: it follows you but can\'t fight. A Revive Feather, the Team heal card or its Second Wind skill can wake it up. Otherwise it sits out until it is healed. Fainted ones still share the run\'s EXP.',
    'A survivalmon that hasn\'t been hit for 3 seconds gets back 3% of its HP every second.',
    'After a run, Doc Poppy at the **Clinic** heals hurt survivalmons right away for coins. The more hurt and the higher its level, the more it costs, and Clinic levels make it up to 60% cheaper. Survivalmons that stay home heal for free each run: 50% of their HP, more with Clinic levels and the Shrine\'s Restful Ranch.',
    'At the Clinic, tap a survivalmon\'s price to heal just that one, or **Heal everyone** on the right. Tap its picture to see it on the right first.',
  ] },
  { h: 'Training at the Ranch', body: [
    'Survivalmons you leave home can train at the Ranch\'s dummies and earn **6 EXP every minute**, even while the game is closed. Ranch levels add spots (2 up to 6) and make training up to twice as fast.',
    'Every 2 hours of training it gets one try: **1%** for a basic mon, **0.7%** for a breed, that one of its skills that isn\'t S yet goes up a grade for good (picked at random). That\'s about 11% a day (a breed: about 8%), or one grade every 8 days on average (a breed: about 12). The Ranch\'s level makes EXP faster, not grades. A Lv 70 survivalmon gets no more EXP, but it can still train for grades.',
    'A survivalmon\'s card shows the numbers: its EXP next to the bar, and above Train how much EXP a minute it gets, when it reaches its next level and when its next grade try comes. On the Ranch, the time under each one training is the time to its next level. The **i** opens How training works, with what each level takes and everyone training now.',
    'To train one, tap it at the Ranch and tap **Train** on its card. A survivalmon can\'t train and fight at once: one on your team leaves the team to train, and one that joins the team stops training (what it trained so far is kept). One still out on a run you left open trains after that run.',
  ] },
] };

const LEVELS = { id: 'levels', name: 'Levels and EXP', icon: 'up_exp', where: 'Your hero\'s level is for one run. Your survivalmons\' levels are for good.', sections: [
  { h: 'Two kinds of level', body: [
    { ul: [
      '**Your hero\'s level** starts at 1 every run and grows with the blue EXP gems (see [[hero|Your hero]]).',
      '**A survivalmon\'s level** stays. It grows from run to run, up to Lv 70 with EXP and Lv 100 with Starseeds.',
      'Lasting strength for your hero comes from the [[training|Training Hall]] and [[gear]].',
    ] },
  ] },
  { h: 'How survivalmons earn EXP', body: [
    'During a run, your team fills an **EXP pool**:',
    { ul: [
      'Every monster a survivalmon defeats: 1 EXP for each team member.',
      'Every wild survivalmon a survivalmon finishes off: 4 EXP for each team member.',
      'Every berry: 1 EXP for each team member.',
    ] },
    'Monsters **your hero** defeats give survivalmons no EXP. When the run ends, however it ends, the pool is **shared evenly** by every survivalmon that came, fainted ones too. The run summary shows their bars filling up.',
    'Harder gates pay more survivalmon EXP:',
    { tbl: [['Gate', 'North Lv 1', 'East Lv 1', 'South Lv 1', 'West Lv 1', 'North Lv 2', 'East Lv 2', 'South Lv 2 and after'], ['Survivalmon EXP', '×1', '×1.4', '×2', '×2.7', '×3.8', '×5.4', '×7']] },
    'More EXP: Pip (+50%, and +25% for the team), the Star Diary gear, and training at the Ranch (see [[mons|Survivalmons]]).',
  ] },
  { h: 'EXP for each level', body: [
    'Each level needs a little more EXP than the last: Lv 1 → 2 takes 23 EXP, Lv 10 → 11 takes 194, and Lv 69 → 70 takes 5,327. Every level adds HP and Attack.',
  ] },
  { h: 'Past Lv 70: Starseeds', body: [
    'EXP stops at **Lv 70**. From there, {i:starseed} **Starseeds** take a survivalmon up to **Lv 100**. Open a Lv 70 survivalmon at the Ranch and tap **Break the limit**: choose how many levels, see what it gains, then Level up.',
    { tbl: [['Levels', '71–75', '76–80', '81–85', '86–90', '91–95', '96–100'], ['Starseeds per level', '2', '3', '5', '7', '9', '12']] },
    'That is 190 Starseeds from Lv 70 to Lv 100. Starseeds only drop from bosses in [[infini|Infiniwild]]. At Lv 100 its tile at the Ranch turns gold, and so does the Master achievement card of its kind.',
  ] },
] };

const EGGS = { id: 'eggs', name: 'Eggs and hatching', icon: 'egg', where: "Granny Wren's **Hatchery**. Open after your first run.", sections: [
  { h: 'Eggs hatch at once', body: [
    'Every egg you get **hatches the moment you get it**: from a boss, a treasure chest, an altar, a house, a goal, a mission, a daily gift, Tower Defense or the Merchant. The new survivalmon joins your team if there is room, or waits at the Ranch.',
    'In a run it shows up like a catch, and the run summary lists it under **Hatched**.',
  ] },
  { h: 'Nests are for bred eggs', body: [
    'Only eggs you **breed** (see [[breeding]]) wait in a nest. A bred egg hatches in **10 minutes**: the time counts while the game is open, **twice as fast while you are on a run** (pauses, houses and menus too) and **4 times slower while the game is closed**. So you can breed, close the game and come back later.',
    'A ready egg hatches by itself while you walk around town, or the moment you come home from a run. On the Hatchery page its nest says **Hatch!**: tap it.',
    { tbl: [['Hatchery level', '1', '2', '3', '4', '5'], ['Nests', '3', '4', '4', '5', '6'], ['Hatch speed', '', '+15%', '+30%', '+45%', '+60%']] },
    'The Shrine\'s **Warm nests** makes bred eggs hatch faster too, and a **Warm Stone** from the Merchant gives them extra warmth. With the Hatchery at Lv 5 an egg needs about 6 minutes with the game open, or 3 on a run.',
  ] },
  { h: 'Where eggs come from', body: [
    { ul: [
      'Bosses (35%), treasure chests, altars, and searching houses.',
      'Goals, Tower Defense, and Moss\'s starter bundle.',
      'The Merchant\'s Eggs, for Skyfall Shards (below).',
      'Breeding two basic mons (see [[breeding]]): the only eggs that take a nest.',
    ] },
    'An egg you find holds a random basic mon (Emberpup, Leafkit, Puddlit, Voltowl and Pebblet are twice as likely).',
    'A new survivalmon\'s skill grades are rolled when it hatches. The Shrine\'s research makes good grades more likely (see [[shrine|Spirit Shrine]]).',
  ] },
  { h: 'Eggs for Skyfall Shards', body: [
    { tbl: [['Egg', 'Price', 'What hatches'],
      ['Mystery Egg', '20 {i:shard}', 'A random basic mon'],
      ['The day\'s basic mon eggs (2 a day)', '40', 'That basic mon'],
      ['Bright Egg', '60', 'A basic mon with every skill B or better'],
      ['Star Egg', '120', 'A basic mon with one S skill (one a day)'],
      ['Breed Egg', '500', 'A random level 1 breed'],
      ['Fine Breed Egg', '800', 'A level 1 breed with a skill of A or better'],
      ['Grand Egg', '1,000', 'The day\'s level 1 breed, every skill A or better']] },
    'The day\'s offers change at midnight. A bought egg hatches right there at the counter.',
  ] },
] };

const BREEDING = { id: 'breeding', name: 'Breeding', icon: 'egg_mystery', where: "The **Hatchery**.", sections: [
  { h: 'Two basic mons make a breed', body: [
    { ul: [
      'Only **basic mons** can breed, and both must be **Lv 3 or higher**.',
      '**Both parents are used up**, so pick well.',
      'Two of the same basic mon make its own breed. Two different ones make their mixed breed. There are **105 level 1 breeds**.',
      'The egg waits in one of the Hatchery\'s nests and hatches in 10 minutes with the game open, twice as fast on a run (see [[eggs]]). Upgrading the Hatchery gives more nests, up to 6, and faster hatching.',
    ] },
  ] },
  { h: 'Picking the parents', body: [
    { ul: [
      'Pick **parent A** in the list on the left and **parent B** in the list on the right. Tap a picked one again to drop it.',
      'Once one parent is picked, every basic mon on the other side shows a small mark: the **attack type** the egg would have with it.',
      'Each parent shows its type and its two skills, with the chance it passes each one on.',
      'The egg in the middle shows everything before you breed: its own attack with its grade odds, and every pair of skills it can get, with the chances. Tap the i on a parent to see its full page.',
    ] },
  ] },
  { h: 'What the child gets', body: [
    { ul: [
      '**Its own attack,** always: the better the parents\' own attack grades, the better its grade is likely to be.',
      '**One skill from each parent,** with the same grade. Each parent gives one of its two skills, **50/50**.',
      '**Always 3 skills.** If both parents give the same skill, the child gets it **one grade higher** (up to S), plus the other skill of one of the two parents (50/50). In the egg\'s list a ▲ marks it.',
      '**Its level:** it hatches at its parents\' **average level**, up to **Lv 25**. Two Lv 10 parents make a Lv 10 breed; two Lv 65 parents make a Lv 25 one.',
      '**Its size** leans toward its parents\' height (weight goes with height), so big parents give big children and small parents small ones.',
    ] },
  ] },
  { h: 'Heirloom Charms', body: [
    'Heirloom Charms come from [[td|Tower Defense]]. Put one on a parent to change its 50/50: tap the charm by the parent\'s name in the Hatchery, pick the skill it should pass more often, and pick the charm.',
    { tbl: [['Charm', 'That skill', 'The other'], ['I', '60%', '40%'], ['II', '70%', '30%'], ['III', '80%', '20%']] },
    'The charm works for the egg that parent makes (breeding uses up both parents). Until then you can **take it off** again (it goes back to your charms), **move** it to the other skill, or put a higher one on top (the old one comes back to you).',
  ] },
  { h: 'Then what?', body: ['Level 1 breeds evolve into level 2 and level 3 breeds (see [[evolving]]). Every breed you have also opens a merge in [[td|Tower Defense]].'] },
] };

const EVOLVING = { id: 'evolving', name: 'Evolving', icon: 'stone_fire', where: 'In town after a run, or from a survivalmon\'s page at the Ranch.', sections: [
  { h: 'When a survivalmon can evolve', body: [
    { tbl: [['From', 'To', 'At'], ['Level 1 breed', 'Level 2 breed', 'Lv 30'], ['Level 2 breed', 'Level 3 breed', 'Lv 55']] },
    'Each evolve uses **1 evolution stone of its type**. A mixed breed can use a stone of either parent\'s type. **Basic mons don\'t evolve:** breed them first (see [[breeding]]).',
  ] },
  { h: 'Evolution stones', body: [
    { tbl: [['Stone', 'Type', 'Stone', 'Type'], ['Ember Stone', 'Fire', 'Dusk Stone', 'Shadow'], ['Tide Stone', 'Water', 'Frost Stone', 'Ice'], ['Leaf Stone', 'Grass', 'Venom Stone', 'Toxic'], ['Thunder Stone', 'Storm', 'Steel Stone', 'Metal'], ['Earth Stone', 'Rock', 'Sun Stone', 'Light'], ['Moon Stone', 'Fairy', 'Dragon Stone', 'Dragon'], ['Dream Stone', 'Mind', 'Comet Stone', 'Cosmic'], ['Dune Stone', 'Sand', 'Beetle Stone', 'Bug']] },
    'Stones drop from **bosses** (40% at North Gate Lv 1, more past each gate, always from South Gate Lv 2 on), treasure chests, altars, elites and freed wild survivalmons, and come from goals and Tower Defense wins. Harder gates drop them more often. Most stones that drop are ones your team needs. They wait at your Ranch.',
  ] },
  { h: 'Evolve now or later', body: [
    'When a run ends, you are asked **once** in town about each survivalmon that can evolve. Tap **Not now** and it stays as it is for good, so you can raise it to Lv 70 in this form. You can evolve it any time later from its page at the Ranch, or from the pause menu in a run.',
  ] },
  { h: 'What evolving does', body: [
    { ul: ['A new form with **1.4× HP** and an attack that hits **1.2× harder**, with one more shot or jump or a bigger area.', 'Its own attack goes **up a grade**.', 'It keeps its level, stars, size and other skills.', 'You get 25 Spirit Drops.'] },
  ] },
] };

const STARS = { id: 'stars', name: 'Stars and upgrades', icon: 'up_luck', where: 'At the **Ranch**: free spare survivalmons, then spend their coins on stars and upgrades.', sections: [
  { h: 'Coins of a kind', body: [
    'Free a spare survivalmon at the Ranch and you get **coins of its kind**: an Emberpup gives Emberpup coins. A basic mon pays 2, a level 1 breed 3, a level 2 breed 5 and a level 3 breed 7, plus 1 for every 3 levels it had.',
    'A mixed breed pays its coins to both of its basic mons\' kinds, and a breed of two of the same basic mon pays twice.',
  ] },
  { h: 'Stars', body: [
    'Stars are bought for one survivalmon with the coins of its kind.',
    { tbl: [['Star', '1', '2', '3', '4', '5'], ['Coins', '10', '30', '80', '180', '400']] },
    { ul: ['Every star: **+10% damage and HP**.', 'At **3 stars** its own attack goes up a grade.', 'At **5 stars** it shines gold.'] },
  ] },
  { h: 'Upgrades for a whole kind', body: [
    '**Basic mon upgrades** on the Ranch\'s panel (tap a coin: each basic mon has its own coin, with its face on it) make every survivalmon of that kind stronger, now and later. They go up to Lv 100 and are paid with coins of that kind (each level costs a little more).',
    'Each level gives +8% damage and HP up to Lv 20, then +3% a level: +400% at Lv 100. A mixed breed gets the average of its two basic mons\' upgrades.',
  ] },
  { h: 'Tower upgrades', body: ['Mon coins also upgrade that basic mon\'s towers in [[td|Tower Defense]]: the Watchtower\'s Upgrades section.'] },
] };

const TOWN = { id: 'town', name: 'Town and buildings', icon: 'hammer', where: 'Hearthvale. Walk up to a door and use ! (or E) to go in, then talk to the keeper.', sections: [
  { h: 'Every building', body: [
    { tbl: [['Building', 'Keeper', 'For', 'Opens'],
      ['The four gates', 'Their guards', 'Pick your team and gate, head out', 'From the start'],
      ['Training Hall', 'Coach Hale', 'Hero upgrades that last ([[training]]) and the Skill tree ([[tree]])', 'After your first run'],
      ['Ranch', 'Dell', 'Your survivalmons, training, stars, Starseeds', 'After your first run'],
      ['Hatchery', 'Granny Wren', 'Eggs and breeding ([[eggs]])', 'After your first run'],
      ['Clinic', 'Doc Poppy', 'Healing survivalmons (a new player\'s first heal is free)', 'After your first run'],
      ['Merchant', 'Mags', 'Card packs, treasure chests, gear, goods, eggs and materials ([[bag]])', 'After your first run'],
      ['Workshop', 'Tamsin', 'Gear and tools ([[gear]])', 'After your first run'],
      ['Spirit Shrine', 'Keeper Sol', 'Upgrades for every survivalmon ([[shrine]])', 'After your first run'],
      ['Survilection', 'Quill', 'Every survivalmon and monster, achievements, cards ([[survilection]])', 'After your first wild catch'],
      ['Hall of Fame', 'Champion Brann', 'Rankings of every player ([[hall]])', 'After your first run'],
      ['Watchtower', 'Old Marlo', 'Tower Defense ([[td]])', 'When you have had 5 different basic mons'],
      ['Treasure Vault', 'Nobody', 'Your artifacts, and chests you left for later ([[chests]])', 'With your first artifact, or when you leave a chest for later'],
      ['Starfall Tower', 'Keeper Vesper', 'A piece of the star fell on it. Its portal goes to [[infini|Infiniwild]], from the Depth you pick', 'Sealed until you win every gate at Lv 4']] },
    'An arrow over a door points to the next place worth a visit. When you are new, Moss shows you **one more place each time you come home**, as soon as you can use it.',
  ] },
  { h: 'Building levels', body: [
    'Eight buildings have levels 1 to 5. **Talk to the keeper and tap Upgrade**: it is in the same place for every building (the Merchant\'s is with Mags, the Gatehouse\'s with any gate guard). Each level gives more, and the building looks different too: the Gatehouse even changes the whole town wall and all four gates. While it is being built it stands in scaffolding, with the time left over it.',
    { tbl: [['Building', 'Lv 1', 'Lv 2', 'Lv 3', 'Lv 4', 'Lv 5'],
      ['Gatehouse (team size)', '3', '4', '4', '5', '5'],
      ['Training Hall (upgrades up to)', 'Lv 10', 'Lv 15', 'Lv 20', 'Lv 25', 'Lv 30'],
      ['Ranch (training spots)', '2', '3', '4', '5', '6'],
      ['Ranch (training speed)', '', '+25%', '+50%', '+75%', '+100%'],
      ['Hatchery (nests for bred eggs)', '3', '4', '4', '5', '6'],
      ['Hatchery (hatch speed)', '', '+15%', '+30%', '+45%', '+60%'],
      ['Clinic (healing cheaper)', '', '20%', '35%', '50%', '60%'],
      ['Clinic (rest heal per run)', '50%', '60%', '70%', '80%', '90%'],
      ['Merchant (goods grade, kinds)', 'I, 5', 'II, 6', 'III, 8', 'IV, 9', 'V, 10'],
      ['Workshop (gear up to)', 'Lv 10', 'Lv 20', 'Lv 30', 'Lv 40', 'Lv 100'],
      ['Workshop (tools up to)', 'Lv 2', 'Lv 4', 'Lv 6', 'Lv 8', 'Lv 20'],
      ['Spirit Shrine (upgrades up to)', 'Lv 5', 'Lv 10', 'Lv 15', 'Lv 20', 'Lv 25'],
      ['Spirit Shrine (research levels)', '1', '2', '3', '4', '5']] },
  ] },
  { h: 'Upgrade costs', body: [
    'Every building costs the same:',
    { tbl: [['Upgrade', 'Coins', 'Wood', 'Stone', 'Clay', 'Iron', 'Build time', 'Finish now'],
      ['Lv 1 → 2', '150', '15', '12', '', '', '15 min', '3 {i:shard}'],
      ['Lv 2 → 3', '600', '30', '24', '8', '', '45 min', '9'],
      ['Lv 3 → 4', '1,350', '45', '36', '16', '5', '2 h', '24'],
      ['Lv 4 → 5', '2,400', '60', '48', '24', '10', '4 h', '48']] },
    'You pay when you start. Building takes real time, even while the game is closed, and the building keeps working at its old level until it is done. **Skyfall Shards finish it at once**: 1 shard for every 5 minutes left.',
  ] },
  { h: 'Day, night and weather', body: [
    'The sky over Hearthvale is **your own**: the sun comes up and goes down when it does in your city, and it rains, snows or storms in town when it does there. A friend in another country can stand in the sun while you stand in the rain, at the same moment.',
    'Your city comes from your device\'s clock. The game never asks for your location. In **⚙️ Settings → The town\'s sky** you can pick another city, let the town make its own weather, or keep it always day.',
    'With no internet the town makes up its own weather, a new one every 3 hours. The sky is only to look at: it changes nothing about your runs, which keep their own day and night.',
    ...(XMAS ? ['From December 1 to January 6 it\'s **Christmas** in Hearthvale: the town is white whatever the weather, a big tree stands in the square, every building has its lights up, and rain falls as snow.',
      'Everyone gets one **big present** then, in town after your first run: Santa costumes for you and all your friends, a Star chest, 1,000 Skyfall Shards, and **Christmas Luck**: wild survivalmons appear twice as often for 48 hours.',
      'A **present** lies in front of the big tree every one of those days, once you have been on your first run. Walk up to it and open it. It holds a treasure chest, an egg, Skyfall Shards or Spirit Drops, the same for everyone that day, and there is more in it on December 25 and January 1. A chest you leave closed waits in the Treasure Vault. The present is only there that day, so one you miss is gone.'] : []),
    'Your survivalmons at the Ranch live with it: most of them sleep at night, fire ones huddle by the barn in the rain, and water ones love the puddles.',
  ] },
  { h: 'Friends around town', body: ['Moss (your guide) and the other villagers walk around Hearthvale. Talk to them: they have a lot to say about the town and the star.'] },
] };

const TRAINING = { id: 'training', name: 'Training Hall', icon: 'up_runtime', where: "Coach Hale's **Training Hall**. Open after your first run.", sections: [
  { h: 'Upgrades that last', body: [
    'On the left of the Training Hall: **Upgrades** (this page), then a button for each hero\'s **🌳 Skill tree**, where Ranger Rank points go (see [[tree|Skill tree]]).',
    'Each upgrade is a row: tap its price to buy (with **×5** or **×10** at the top it buys that many at once). The right side adds up everything the hall gives your hero now. Coach Hale upgrades the Hall itself: talk to him and tap **Upgrade**.',
    'The Training Hall makes your hero stronger for good, with coins. Up to Lv 20 each level costs about 1.4× to 1.5× the last.',
    { tbl: [['Upgrade', 'Each level', 'Top level'],
      ['Max HP', '+3% Max HP', 'None at Training Hall Lv 5'],
      ['Attack', '+5% Attack for your hero', 'None at Training Hall Lv 5'],
      ['Move speed', '+3%', '15'],
      ['Attack speed', '+1 Attack speed', '40'],
      ['Crit damage', '+2% Crit damage', '40'],
      ['Regen', '+3% Regen', 'None at Training Hall Lv 5'],
      ['Pickup range', '+10%', '15'],
      ['Armor', '+1% Armor', 'None at Training Hall Lv 5'],
      ['Coin gain', '+10% coins from monsters you defeat', '30'],
      ['Wild survivalmons', 'They appear 10% more often', '10']] },
    'Max HP, Attack, Armor and Regen multiply what your hero has from their Ranger Rank, and gear and the run\'s cards each multiply again. Your survivalmons grow at the [[shrine|Spirit Shrine]] instead.',
    'The Training Hall\'s own level sets how high the upgrades can go: Lv 10, 15, 20 or 25. At **Training Hall Lv 5**, Max HP, Attack, Armor and Regen have **no top level**.',
  ] },
  { h: 'Levels with no top', body: [
    'Past **Lv 20**, every level of Max HP, Attack, Regen and Armor still adds the same (+3%, +5%, +3% and +1%) and costs 2% more than the one before, so your coins always have a use, however many a run pays.',
    'Armor blocks a share of each hit: the more you have, the bigger the share, but never the whole hit.',
    'The other upgrades stop where they do because more would break the game (a hero who runs too fast, or fires all the time).',
  ] },
] };

const SHRINE = { id: 'shrine', name: 'Spirit Shrine', icon: 'team_power', where: "Keeper Sol's **Spirit Shrine**. Open after your first run.", sections: [
  { h: 'Upgrades for every survivalmon', body: [
    'The Shrine\'s page has **Attack**, **Guard**, **Wild**, the **Spirit tree** and **Research** on the left. Tap an upgrade\'s price to buy it (×5 or ×10 at the top buys more at once); the right side adds up everything the Shrine gives you.',
    'The Shrine spends **Spirit Drops** on upgrades that help all your survivalmons at once. Up to Lv 15 each level costs 1.35× the last. The Shrine\'s level sets how high they go (Lv 5 up to 25), and at **Shrine Lv 5** Team Attack, Team HP and Team Armor have **no top level**: past Lv 15 every level still adds the same and costs 2% more than the one before.',
    { tbl: [['Upgrade', 'Each level', 'Top level'], ['Team Attack', '+6% Attack', 'None at Shrine Lv 5'], ['Team Attack speed', '+1 Attack speed', '25'], ['Team crits', '+0.5% Crit chance', '20'], ['Team HP', '+2% Max HP and Regen', 'None at Shrine Lv 5'], ['Team Armor', '+1% Armor', 'None at Shrine Lv 5']] },
  ] },
  { h: 'The Spirit tree', body: [
    'The **Spirit tree** tab has a page for each attack style: **Projectile**, **Chain**, **Area**, **Charge** and **Support**. An upgrade there works for every survivalmon with an attack of that style (Max HP for the survivalmons of that style).',
    'Each style earns its own points from its **feat**: 2 points a tier, 10 tiers, so 20 a style. Only survivalmons of that style count, in every run, and the points only go into that style\'s page. The page holds 27, so you pick.',
    { tbl: [['Style', 'Its feat counts'], ['Projectile', 'Shots fired'], ['Chain', 'Foes its lightning hits'], ['Area', 'Damage done'], ['Charge', 'Damage taken'], ['Support', 'HP healed']] },
    'Row 1 is open. Row 2 opens with **6** points in row 1, row 3 with **12** in rows 1 and 2, and the **keystone** with **16** in rows 1 to 3. A keystone costs 1 point, you take 1 of 2, and swapping is free. Taking points back is free any time in town. The run summary says when a feat gives new points.',
  ] },
  { h: 'Research', body: [
    'Research makes better skill grades more likely for every new survivalmon you free, hatch or breed. It takes real time. The Shrine\'s level sets how far it goes. The Research page shows each grade\'s chance as a bar, with a dashed line for what the next level gives.',
    { tbl: [['Research', 'Spirit Drops', 'Time', 'D', 'C', 'B', 'A', 'S'], ['None', '', '', '65%', '20%', '10%', '4%', '1%'], ['Lv 1', '50', '10 min', '60%', '22%', '11%', '5%', '2%'], ['Lv 2', '150', '30 min', '55%', '23%', '13%', '6%', '3%'], ['Lv 3', '400', '1 h', '50%', '24%', '15%', '7%', '4%'], ['Lv 4', '1,000', '2 h', '45%', '25%', '17%', '8%', '5%'], ['Lv 5', '2,500', '4 h', '40%', '25%', '19%', '10%', '6%']] },
  ] },
] };

const MONEY = { id: 'money', name: 'Coins and currencies', icon: 'coin', where: 'Everything you have shows in the black bar at the top of the town and of every town page. **👤 Player** in the **📋 Menu** shows everything you have, with where it comes from and what it\'s for.', sections: [
  { h: 'Every currency', body: [
    { tbl: [['', 'Comes from', 'Spent on'],
      ['{i:coin} **Coins**', 'Monsters (more from elites and bosses), chests, coin piles, freeing wild survivalmons, goals, Tower Defense', 'Training Hall, building upgrades, the Merchant, the Clinic, gear levels and tools, Hearthvale card packs'],
      ['{i:spirit} **Spirit Drops**', 'Monsters your survivalmons defeat (not your hero\'s), freeing (10), hatching (10), evolving (25), each medal (25), goals, Tower Defense', 'Spirit Shrine upgrades and research'],
      ['{i:shard} **Skyfall Shards**', 'Achievements, bosses at gates Lv 2 and up, treasure chests, your first Tower Defense win, update gifts', 'The Merchant\'s gear, eggs, materials and treasure chests, finishing builds and research, Premium card packs'],
      ['**Coins of a kind**', 'Freeing spare survivalmons', 'Stars and Basic mon upgrades ([[stars]])'],
      ['{i:starseed} **Starseeds**', 'Bosses in Infiniwild', 'Levels 71 to 100 ([[levels]])'],
      ['{i:mat_wood} {i:mat_stone} {i:mat_clay} {i:mat_iron} **Materials**', 'Gathering in runs, bosses, elites, chests, goals, Tower Defense, the Merchant (for shards)', 'Buildings, tools, gear levels, some goods'],
      ['{i:berry} **Berries**', 'Monsters, bushes, chests, bosses (runs only, never kept)', 'The berry bar, healing, survivalmon EXP'],
      ['{i:stone_fire} **Evolution stones**', 'Bosses, chests, altars, elites, freed survivalmons, goals', 'Evolving breeds ([[evolving]])'],
      ['**Blueprints**', 'A gear piece you already have', 'Stars on that piece ([[gear]])'],
      ['**Card stamps**', 'A copy of a Rainbow card', 'Card copies and Mythic gear ([[cards]])']] },
  ] },
  { h: 'Buying many at once', body: [
    'The Training Hall, the Spirit Shrine and the Workshop have **×1 ×5 ×10** at the top. Pick ×5 or ×10 and every buy button there buys that many: as many as you can pay for, up to that many (and up to the top level). The button says how many and what they cost all together.',
    'At the **Merchant**, tap an offer and choose how many with **− and +** (hold one to count fast): the Buy button says what they cost all together. Card packs open from **📋 Menu → 👤 Player**, up to 100 at once (see [[bag]]).',
  ] },
  { h: 'Coins', body: ['Harder gates pay far more: every gate step pays 1.6× the coins of the one before it. Coin gain at the Training Hall adds to coins from monsters you defeat, and Gem Nose adds to coins and materials.'] },
  { h: 'Skyfall Shards', body: [
    'Shards are rare. In runs they come from gates **Lv 2 and up**: every boss drops some (1 at Lv 2, 2 at Lv 3, 3 at Lv 4) and the Night Lord three times as many. Elites and other monsters drop one only now and then.',
    'Achievements pay the most shards: see [[survilection]]. At the Merchant\'s Materials, 5 shards also swap for 40 wood, 40 stone, 25 clay or 12 iron.',
    'Too much of one material? There, under **Pay with**, pick a material instead of shards: 80 wood, 80 stone, 50 clay or 24 iron buy the same bundle.',
  ] },
  { h: 'Spirit Drops', body: ['You start with 100 Spirit Drops. Only your survivalmons earn them in a fight, so a strong team brings home more. Harder gates pay 1.5× the Spirit Drops per gate step.'] },
] };

const GATES = { id: 'gates', name: 'Gates and difficulty', icon: 'up_damage', where: 'The four gates out of Hearthvale. Pick one on the team screen, or talk to its guard.', sections: [
  { h: 'A circle round the town', body: [
    'Every gate has **levels 1 to 4**, and they open one after another in a circle: **North, East, South, West**, then North again a level up. At first only the **North Gate Lv 1** is open. Win a run through the newest gate (beat the Night Lord at the end) and the next one in the circle opens.',
    { ul: ['North Lv 1 → East Lv 1 → South Lv 1 → West Lv 1', 'North Lv 2 → East Lv 2 → South Lv 2 → West Lv 2', '... and so on up to West Lv 4'] },
    'The first win at each Lv 1 gate also brings back a friend: Rowan (North), Lyra (East), Bram (South) and Pip (West).',
  ] },
  { h: 'Picking a gate', body: [
    'Every gate level you have won stays open, so you can play it again any time. Talking to a gate\'s guard picks that gate\'s highest open level. On the team screen, tap the **gate map** to see all 16 gate levels on one road spiralling out from Hearthvale, and tap any gate you have opened to pick it. **Back to your team** (or ✕) takes you back.',
    'Win every gate at **Lv 4** and the **Starfall Tower** past the Ranch opens: its portal goes to [[infini|Infiniwild]].',
  ] },
  { h: 'Harder and richer', body: [
    'Past each gate step the Blight is thicker: monsters have more health and hit harder, but they pay more. Wild survivalmons are 4 levels higher each step.',
    { tbl: [['Gate', 'Monster health', 'Monster damage', 'Coins', 'Spirit Drops', 'Materials', 'Mon EXP', 'Epic gear', 'Legendary (Night Lord)'],
      ['North Lv 1', '×1', '×1', '×1', '×1', '×1', '×1', '0%', ''],
      ['East Lv 1', '×3.4', '×1.8', '×1.6', '×1.5', '×1.3', '×1.4', '8%', ''],
      ['South Lv 1', '×8', '×2.6', '×2.6', '×2.2', '×1.7', '×2', '11%', '10%'],
      ['West Lv 1', '×16', '×3.4', '×4.1', '×3.4', '×2.2', '×2.7', '13%', '15%'],
      ['North Lv 2', '×27', '×4.3', '×6.6', '×5.1', '×2.9', '×3.8', '16%', 'always'],
      ['East Lv 2', '×43', '×5.3', '×10', '×7.6', '×3.7', '×5.4', '19%', 'always'],
      ['South Lv 2', '×64', '×6.2', '×17', '×11', '×4.8', '×7', '21%', 'always'],
      ['West Lv 2', '×91', '×7.2', '×27', '×17', '×6.3', '×7', '24%', 'always'],
      ['North Lv 3', '×144', '×8.9', '×43', '×26', '×8.2', '×7', '26%', 'always'],
      ['East Lv 3', '×220', '×11', '×69', '×38', '×11', '×7', '29%', 'always'],
      ['South Lv 3', '×329', '×13', '×110', '×58', '×14', '×7', '32%', 'always'],
      ['West Lv 3', '×480', '×15', '×176', '×86', '×18', '×7', '34%', 'always'],
      ['North Lv 4', '×690', '×18', '×281', '×130', '×23', '×7', '37%', 'always'],
      ['East Lv 4', '×976', '×21', '×450', '×195', '×30', '×7', '40%', 'always'],
      ['South Lv 4', '×1,362', '×24', '×721', '×292', '×39', '×7', '42%', 'always'],
      ['West Lv 4', '×1,879', '×28', '×1,153', '×438', '×51', '×7', '45%', 'always']] },
    'From the **North Gate Lv 3** on, every gate level adds an extra 15% health and 7.5% damage on top. The Lv 3 and Lv 4 gates are made for a team of **evolved** survivalmons (see [[evolving]]): basic mons alone, even at Lv 70, have a very hard time there.',
    'Hero EXP and the chance of an evolution stone grow too, and from North Gate Lv 2 bosses drop Skyfall Shards. The gate picker shows each gate\'s numbers.',
  ] },
] };

const BAG = { id: 'bag', name: 'Merchant and bag', icon: 'bag', where: "Mags' stall, the **Merchant**. Open after your first run. Card packs and goods you own are in **📋 Menu → 👤 Player** at the top right in town.", sections: [
  { h: 'The Merchant', body: [
    'Pick **Packs**, **Chests**, **Gear**, **Goods**, **Eggs** or **Materials** at the left. Tap an offer to see it on the right, choose how many with **− and +** (hold one to count fast), then **Buy**. What you bought drops into **You have**, and the counter goes back to 0.',
    'The colour says what it costs: a **gold** button costs coins, a **purple** one Skyfall Shards, and a **green** one is free.',
    'To upgrade the stall, talk to Mags and tap **Upgrade**.',
  ] },
  { h: 'The Player page in town', body: [
    `**👤 Player** in the **📋 Menu** holds everything you own, in three parts, with **📊 Stats** ${XMAS ? 'and the **Wardrobe** ' : ''}at the bottom:`,
    { ul: ['**Wallet:** coins, Skyfall Shards, Spirit Drops, Starseeds, materials and each basic mon\'s coins. Tap one to see where it comes from and what it\'s for.', '**Packs:** the card packs you bought (and your free one). Choose how many with − and +, then **Open**: one at a time, or up to 100 at once.', '**Goods:** what you take into runs.', ...(XMAS ? ['**Wardrobe:** costumes for your heroes. It shows once you have one.'] : [])] },
    'The Menu\'s Player row shows how many card packs are waiting.',
  ] },
  { h: 'Your bag in a run', body: [
    'Goods you buy go in your **bag**. In a run, open it with the bag button under the map (or B) and tap one to use it. **The run waits while the bag is open**, and it works inside buildings too.',
    'Boosts last **1 minute**. Using another of the same kind adds a minute and keeps the stronger one.',
    'You can use up to **3 of each kind in one run**. The bag shows how many are left this run.',
  ] },
  { h: 'Goods', body: [
    'The Merchant sells the grade that matches its level (I to V). A higher grade is stronger and costs about 2.6× more. **Prices also go up with the furthest gate you\'ve opened:** 1.3× for every gate level past North Gate Lv 1 (a run\'s coins grow 1.6× a gate level, so goods still get a little cheaper next to them). The table shows North Gate Lv 1 prices.',
    { tbl: [['Good', 'Grade I price', 'Does (grade I → V)', 'From Merchant'],
      ['Swift Tonic', '120', 'Attack 15% → 40% faster', 'Lv 1'],
      ['Power Brew', '150', '+20% → 65% damage', 'Lv 1'],
      ['Iron Tonic', '120 + 2 iron', '15% → 40% less damage taken', 'Lv 1'],
      ['Healing Draught', '100', 'Heals 30% → 80%', 'Lv 1'],
      ['Revive Feather', '180', 'Wakes fainted survivalmons with 30% → 80% HP', 'Lv 1'],
      ['Frost Bell', '200 + 3 stone', 'Freezes monsters for 2 → 4 seconds (bosses half)', 'Lv 2'],
      ['Blast Powder', '220 + 3 clay', 'Takes 30% → 75% of every monster\'s health (bosses a tenth)', 'Lv 3'],
      ['Lucky Pick', '120 + 3 wood', '2× → 4× materials for a minute', 'Lv 3'],
      ['Lure Horn', '250', 'Calls 1 → 3 wild survivalmons (better skills from grade II)', 'Lv 4'],
      ['Warm Stone', '90', 'Gives your eggs 30 → 120 seconds of warmth', 'Lv 5']] },
    'You can carry up to 99 of each.',
  ] },
  { h: 'Gear, eggs and materials', body: [
    'These cost {i:shard} Skyfall Shards (purple buttons). The day\'s eggs and the day\'s Legendary piece change every day at midnight.',
    { ul: ['**Gear** for any of your heroes (pick one at the top, the hero you play first): a random Regular piece 40, Epic 100, Legendary 400, and the day\'s Legendary piece 800.', '**Whole sets:** all 6 pieces of one set at once: a Regular set 300, an Epic set 1,000, the Legendary set 5,000. A piece you already have comes as a blueprint.', '**Eggs** from 20 to 1,000 shards (see [[eggs]]). They hatch at once.', '**Materials:** 5 shards for 40 wood, 40 stone, 25 clay or 12 iron.'] },
  ] },
  { h: 'Card packs', body: ['The Merchant\'s Packs sell four packs for each series, as many as you like: the **Pack** (50,000 coins), the **Great Pack** (150,000 coins), the **Royal Pack** (300,000 coins) and the **Premium Pack** (100 shards). The Hearthvale ones are there from the start, the Wild ones once you win North Gate Lv 1, and the Treasure ones once you win East Gate Lv 1. The dearer the pack, the better its odds (see [[cards]]). They wait in **📋 Menu → 👤 Player** until you open them there. Your first pack of every series is free: take it at the Merchant. See [[cards]].'] },
] };

const SURVILECTION = { id: 'survilection', name: 'Survilection and goals', icon: 'monocle', where: "Quill's **Survilection** opens after your first wild catch. **Goals** are in **📋 Menu → 🎁 Rewards** at the top right in town.", sections: [
  { h: 'The Survilection', body: [
    'Every survivalmon there is: **424** in all. That is 16 basic mons, 136 level 1 breeds, 136 level 2 breeds and 136 level 3 breeds. A survivalmon fills in once you have had one (freed, hatched, bred or evolved), and ones you have only seen show as a shadow.',
    'It also has every **monster**: beat one to learn how to fight it.',
    'Tap any entry for its card: how many you have now and had in all, how many you caught, your best level, its medals with their cards, size records, its attack, where it comes from and its line. Swipe the card or tap ‹ › to look through them.',
  ] },
  { h: 'Medals', body: [
    'A survivalmon can win **medals**: Giant, Mini, Heavyweight, Featherweight, Star and Master. Each pays 25 Spirit Drops, and for a basic mon it also wins an achievement card (see [[cards]]).',
  ] },
  { h: 'Achievements', body: [
    'There are 17 achievements, each with tiers, like freeing survivalmons, breeding, evolving and reaching Depths in the Scar. **They pay Skyfall Shards** by themselves, as soon as you reach a tier: about 8,000 shards in all. See them in the Survilection.',
  ] },
  { h: 'Goals', body: [
    'There are 155 goals, 3 at a time. When one is done, the **📋 Menu** at the top right in town lights up: open it, tap **🎁 Rewards**, then **Goals** to claim the reward (or **Claim all**). Goals pay coins, Spirit Drops, materials, goods, and sometimes an evolution stone or an egg. If there is no room for an item, you get coins instead.',
  ] },
] };

const SETTINGS = { id: 'settings', name: 'Players and settings', icon: 'ring', where: '**⚙️** at the top right in town, next to the 📋 Menu (or Esc); **⚙️ Settings** in a run\'s pause menu; and the title screen.', sections: [
  { h: 'Your save', body: [
    'Your game saves by itself, on this device, in this browser or app. Clearing the browser\'s data erases it. On iPhone, the Home Screen game keeps its own save, apart from Safari\'s.',
  ] },
  { h: 'Language', body: [
    'The game speaks English, Thai and Vietnamese. Tap **🌐** on the title screen, or **Language** in **⚙️ Settings**. The game opens again in the language you picked, and a run you are in waits for you.',
  ] },
  { h: 'Leaving in the middle of a run', body: [
    'Need to go? Just close the game. Your run is kept as it is: the map, the clock, your hero\'s level, cards and weapons, your team, the bosses still up and everything you\'ve earned so far.',
    'The next time you open the game, it asks: **▶ Continue the run**, or **Start over**. While a run is waiting, **▶ Continue run** shows in town too. Starting a new run at a gate asks first.',
    '**Start over** ends the waiting run as **End run** does: everything it earned so far comes home (coins, Spirit Drops, Skyfall Shards, materials, EXP, and the survivalmons, gear, stones and Starseeds you found) and its run summary shows. Nothing from a run is ever lost.',
    'A waiting run stays on this device: the cloud save doesn\'t carry it.',
  ] },
  { h: 'Cloud save', body: [
    '**☁️ Cloud save** (on the title screen, and in **⚙️ Settings** in town) keeps your game online too. Sign in with Google once: your game is saved online by itself, every 30 seconds during a run, after every run and when you leave the game. A run you leave in the middle goes along too, so you can continue it on another phone or computer.',
    'On a new phone or computer, open Survivalmon, tap **☁️ Cloud save** on the title screen and sign in with the same Google account. Your game comes with you. It works on the website, on iPhone and in the Google Play app.',
    'Played on two devices without signing in between? The game shows both and asks which one to keep. When you load the cloud\'s game, this device\'s game is kept as a backup you can bring back.',
    'Each player (👤 Players) has their own cloud save. **Sign out** keeps the game on the device. **Delete my cloud save** deletes the online copy and your sign-in.',
  ] },
  { h: 'Players', body: [
    '**Players** (in **⚙️ Settings**) keeps several saves on one device, one for each player: New player, Rename, Reset and Delete (tap twice to be sure). Each player has their own progress. Music, controls, play stats and Hide me are shared.',
    'The **✎** pen beside your name in **⚙️ Settings** changes your name and whether you play as a boy or a girl.',
  ] },
  { h: '⚙️ Settings', body: [
    'Every setting on one page, in four parts. Each one shows whether it is on or off, and a tap changes it.',
    { ul: ['**Sound and screen:** Music, Sounds (every sound effect), Screen shake, and ⛶ Fullscreen (on iPhone, **Full screen** shows how to add the game to your Home Screen).', '**Play:** Controls (Auto, Touch or Keys), **Text size** (three sizes of A: menus, dialogs, Moss\'s tips and their buttons grow; the fights stay as they are), **Camera** (Far shows about a third more of the land; an older phone may run slower with it, and a screen that already shows that much doesn\'t have it), Moss\'s tips, and your hero\'s ultimate firing on its own.', '**You:** 👤 Players, ☁️ Cloud save, the Hall of Fame (show or hide your name), and Share play stats: anonymous numbers (no names, nothing from your save) that help make the game better.', '**Help:** Watch the opening, 💬 Community (the Discord server), 🐞 Copy bug info for a bug report, and the title screen.'] },
    'On the right: your player and hero, and the game\'s version.',
  ] },
  { h: 'The pause menu', body: ['In a run, II (or Esc) pauses. **This run** shows what the run has brought so far (as on the run summary), and **Hero & team** your weapons, team and stats. **⚙️ Settings** opens the same page as in town (Players, Cloud save and the title screen wait until you are home), and ✕ brings you back to the pause. It also has this Guide and **End run**.'] },
  { h: "What's new and gifts", body: ['When the game is updated, **⚙️** at the top right in town gets a red dot. Open it: the newest update is under the version number, and **All updates** shows every note, newest first. Some updates come with a gift: claim it there before its last day.'] },
  ...(STORE.open ? [{ h: 'Google Play', body: ['On an Android phone, **⚙️ Settings** has a button to Survivalmon\'s page on Google Play. In Chrome your game comes along to the app by itself; from any other browser, use **☁️ Cloud save**. In the app, the button is for leaving stars. An iPhone plays the same game on the website.'] }] : []),
  { h: 'Install the app', body: ['On Android, **📲 Install app** on the title screen puts Survivalmon on your home screen. On iPhone, tap **📲 Full screen** to see how to add it to your Home Screen.'] },
] };

const GEAR = { id: 'gear', name: 'Gear', icon: 'gear_ranger_helmet', where: 'Tamsin at the **Workshop**. Open after your first run.', sections: [
  { h: 'Six slots', body: [
    'Your hero has six gear slots. Each piece makes one stat stronger:',
    { tbl: [['Slot', 'Makes stronger'], ['Helmet', 'Max HP'], ['Body armor', 'Armor'], ['Gloves', 'Attack speed'], ['Boots', 'Move speed'], ['Weapon', 'Attack'], ['Off hand', 'Crit chance']] },
    'A piece gives more when its level is higher, when it has stars, and when its tier is higher.',
  ] },
  { h: 'Tiers and sets', body: [
    { tbl: [['Tier', 'Strength', 'Color'], ['Regular', '×1', 'pale blue'], ['Epic', '×1.25', 'purple'], ['Legendary', '×1.5', 'gold'], ['Mythic', '×1.8', 'red']] },
    'Every hero has **8 sets** of 6 pieces: 3 Regular, 2 Epic, 1 Legendary and 2 Mythic.',
    { tbl: [['Hero', 'Regular', 'Epic', 'Legendary', 'Mythic'],
      ['You (bow)', 'Ranger, Gale, Prospector', 'Hawkeye, Nightstalker', 'Skyfall', 'Comet, Eclipse'],
      ['Rowan (boomerang)', 'Scout, Whirlwind, Treasure Hunter', 'Falcon, Sabertooth', 'Sunwheel', 'Orbit, Nova'],
      ['Bram (spear)', 'Farmhand, Stampede, Harvest', 'Bulwark, Warlord', 'Titan', 'Starwall, Meteor'],
      ['Lyra (wand)', 'Apprentice, Moonweave, Starlit', 'Stormcaller, Prism', 'Aurora', 'Constellation, Nebula'],
      ['Pip (sling)', 'Tamer, Nurturer, Lucky', 'Wildheart, Tinkerer', 'Wildking', 'Starherd, Skybeast']] },
  ] },
  { h: 'Where gear comes from', body: [
    { ul: [
      '**Treasure chests**, opened after a run: this is where all the gear in a run comes from. A better chest holds more pieces (see [[chests]]).',
      'The chests and altars inside buildings, now and then. Luck helps.',
      '**7 in 10** pieces are for the hero you play, and 3 in 10 for one of your other heroes. Until a friend joins you, every piece is for the hero you play.',
      'The **Merchant\'s Gear** sells gear for any of your heroes: a Regular piece for 40 {i:shard}, Epic for 100, Legendary for 400, the day\'s Legendary piece for 800, and whole sets (all 6 pieces) for 300, 1,000 or 5,000.',
    ] },
    '**Epic:** none at North Gate Lv 1, 8% of pieces at East Gate Lv 1, rising with every gate up to 45% at West Gate Lv 4.',
    '**Legendary:** the Night Lord\'s chest can hold one from the South Gate Lv 1 (10%), and from the **North Gate Lv 2** on it always does. Other chests from the South Gate Lv 1 on have a small chance too: 1% for each piece in a Silver chest, 3% in a Gold one and 8% in a Star one. It is always a piece for the hero you play.',
    '**Mythic:** in the Mythic chests that Night Lords leave in [[infini|Infiniwild]], from Depth 4 on. It is a piece in 2% of runs won at Depth 4, 3% more every Depth, up to 12% from Depth 8. The login calendar and big gifts give some too (see [[rewards]]), and 10 Legendary [[cards|card stamps]] buy a random one.',
  ] },
  { h: 'Levels', body: [
    'Tap a piece at the Workshop, then tap its price on the right to level it up (with **×5** or **×10** at the top it levels that many at once). A level belongs to the piece, so it keeps it when you swap pieces.',
    { ul: ['A piece can go up to level 10 at Workshop Lv 1, then 20, 30 and 40, and **100** at Workshop Lv 5.', 'A level costs {i:coin} coins, 1.25 times the level before, and two materials. Each kind of piece takes its own two:'] },
    { tbl: [['Piece', 'Materials'], ['Helmet', '{i:mat_stone} Stone and {i:mat_iron} iron'], ['Body armor', '{i:mat_iron} Iron and {i:mat_clay} clay'], ['Gloves', '{i:mat_wood} Wood and {i:mat_clay} clay'], ['Boots', '{i:mat_stone} Stone and {i:mat_clay} clay'], ['Weapon', '{i:mat_wood} Wood and {i:mat_iron} iron'], ['Off hand', '{i:mat_wood} Wood and {i:mat_stone} stone']] },
    'So a full set needs all four materials, about the same of each. Up to level 50 a level takes a few of each (25 at most). Past level 50 it takes a lot more: about 1,700 of each at level 60, 13,500 at level 80 and 35,000 at level 99. One piece from level 50 to 100 takes about 600,000 of each of its two materials, and coins in the billions, so level 100 is a long goal.',
    '**Gear levels bonus:** when all 6 slots are filled, your lowest piece\'s level gives:',
    { tbl: [['All pieces at least', 'Bonus'], ['Lv 5', '+5% damage for every survivalmon'], ['Lv 10', '+5% HP for every survivalmon'], ['Lv 15', '+10% coins from every run'], ['Lv 20', 'Survivalmons attack 10% faster'], ['Lv 30', '+10% damage and HP for every survivalmon']] },
  ] },
  { h: 'Blueprints and stars', body: [
    'A piece you already have comes as a **blueprint** of it. Blueprints give the piece stars, and each star makes its stat 10% stronger, up to 5 stars.',
    { tbl: [['Star', '1st', '2nd', '3rd', '4th', '5th'], ['Blueprints', '5', '6', '7', '8', '9']] },
    'Extra blueprints carry over to the next star. A piece with 5 stars turns into materials when it drops again: the higher its tier, the more.',
  ] },
  { h: 'Set effects', body: [
    'Every set has its own effects. Equip **2, 4 or 6 pieces** of one set to turn them on, and they add up. Tap a set\'s name at the Workshop to read them. No two sets do the same thing: some change your dash, some make foes bleed, some call lightning.',
    { ul: [
      '**Legendary, all 6:** +15% damage and HP for every survivalmon, and every 5th weapon attack is charged with **3× damage**, each set in its own way.',
      '**Mythic, all 6:** +25% damage and HP for every survivalmon, and every **4th** attack is charged with **4× damage**. It replaces a Legendary charge.',
    ] },
  ] },
  { h: 'Outfits', body: ['Equip all 6 pieces of one set and your hero takes that set\'s look: in town, in runs, in menus and on the Hall of Fame podium.', ...(XMAS ? ['A **costume** goes over all of that. Put it on in **📋 Menu → 👤 Player → Wardrobe**, on one hero or on all of them. It is only for looks: stats, set effects and the kind of weapon stay the same.'] : [])] },
  { h: 'Equipping', body: [
    'At the Workshop, pick a hero on the left. Your hero stands with the six slots, and every set is a row beside them. Tap a piece and it shows on the right: **Equip** it, level it up or see its stars. **Equip set** equips every piece of that set you have, and you can still drag a piece onto your hero.',
    '**Active bonuses** (on the right when nothing is tapped) adds up everything you have equipped: what it does for your hero, your survivalmons and your runs, and which sets are on (or how many more pieces turn the next effect on).',
  ] },
  { h: 'Tools', body: [
    'The Workshop\'s **Tools** (at the bottom on the left) make gathering in runs better: tap a tool\'s price to upgrade it. The Workshop level sets how high tools go: Lv 2, 4, 6 and 8, then Lv 20 at Workshop Lv 5.',
    { tbl: [['Tool', 'Each level', 'Up to'], ['Woodcutter axe', '+15% wood', 'Lv 20'], ['Mining pickaxe', '+15% stone and iron', 'Lv 20'], ['Clay spade', '+15% clay', 'Lv 20'], ['Quick hands', 'Gathering takes 8% less time', 'Lv 5']] },
  ] },
] };

const INFINI = { id: 'infini', name: 'Infiniwild', icon: 'starseed', where: 'The **Starfall Tower**, past the Ranch (Keeper Vesper). It opens once you have won every gate at Lv 4.', sections: [
  { h: 'Depth by Depth', body: [
    'Infiniwild is the crater where the star fell, and it goes down **Depth** by Depth, with no bottom.',
    'The night the star fell, a piece of it hit the Starfall Tower. It beats with the heart of the Scar, so once you have seen the Scar, its portal takes you there.',
    'To go in, talk to **Keeper Vesper** in the Starfall Tower and tap **Step through**. The team screen then has the **Depth** to start at instead of a gate. The gate guards only take you through the gates.',
    { ul: [
      'Every Depth is a **full run**, like a gate: bosses at 2, 4 and 6 minutes, and the **Night Lord** at 7:30.',
      'Beat the Night Lord and you **win the Depth**: the next one opens.',
      'Depth 1 is one step harder than the West Gate Lv 4. Up to Depth 10, each Depth after it, monsters have 36% more health, hit 22% harder, come 20% more often and move 8% faster (up to 40% faster). Past Depth 10 each Depth adds only 12% more health and 6% more damage, with no more monsters. Rewards grow 40% of the West Gate Lv 4\'s every Depth.',
      'It is always night in the Scar.',
    ] },
  ] },
  { h: 'Where to start', body: [
    'Every Infiniwild run starts fresh: **hero Lv 1, weapon Lv 1, no cards**. When you fall, the run\'s build is gone, but everything it found stays: coins, gear, Starseeds, catches and the rest.',
    'You can **start at any Depth** you have opened: from Depth 1 to one past your record. Win Depth 4 and you can start anywhere from Depth 1 to Depth 5. The « and » buttons jump to Depth 1 and your deepest.',
    'Until **1.36** a Depth was 2 minutes of one long run. A record from then counts one Depth for every 4 of the old ones (Depth 13 became Depth 3).',
  ] },
  { h: 'Starseeds', body: [
    'Every boss in Infiniwild drops {i:starseed} **Starseeds**, and they go straight to your bank. Starseeds take a survivalmon past Lv 70 (see [[levels]]).',
    { tbl: [['Boss', 'Starseeds'], ['Each of the 3 bosses', '1, plus 1 for every 2 Depths (Depth 4: 3)'], ['The Night Lord', '4, plus 2 a Depth (Depth 1: 6, Depth 5: 14, Depth 10: 24)']] },
    'A won Depth 1 pays 9 Starseeds, Depth 5 pays 23, Depth 10 pays 42.',
  ] },
  { h: 'Other rewards', body: [
    { ul: ['45% of the gear in chests is Epic. Every Night Lord\'s chest holds a Legendary piece.', 'From **Depth 4**, the Night Lord can leave a **Mythic chest**, and it can hold **Mythic** gear (see [[chests]]).', 'Skyfall Shards, and the achievement Into the Scar for Depth 1, 3, 5 and 8.'] },
    'Your record is the deepest Depth you have won. It is on the Hall of Fame\'s Best Depth board.',
  ] },
] };

const CARDS = { id: 'cards', name: 'Cards', icon: 'chest_pick', where: 'The **Survilection** (Quill), tab Cards. Packs are sold at the Merchant.', sections: [
  { h: 'Your binder', body: [
    'The binder has a tab for the **Achievement cards** and one for each series of **Collection cards**: **Hearthvale cards** (Series 1), **Wild cards** (Series 2) and **Treasure cards** (Series 3). A page holds 25 cards. In the Treasure tab every land has its own page of ten. Tap a card to see it big.',
    'Show all cards, the ones you own, the ones you\'re missing or the new ones, and sort or filter them.',
  ] },
  { h: 'What cards give you', body: [
    'Every card makes your hero **and your whole team** a little stronger, for good: more **Attack** and **Max HP**.',
    { tbl: [['Card', 'Bonus', 'All of them'], ['Each Achievement card', '+0.15%', '+14.4% (96 cards)'], ['Each Collection card frame', '+0.03% (Bronze 1 frame, Rainbow 5)', '+45% (all 300 at Rainbow)']] },
    'The binder shows what your cards give now, and the **📊 Stats** screen lists it as **Cards**.',
  ] },
  { h: 'Achievement cards', body: [
    'There are **96**: 6 for each of the 16 basic mons. A card is won the first time you have one of that basic mon that is:',
    { tbl: [['Card', 'Won by', 'Rarity'], ['Giant', 'among the tallest 5%', 'Rare'], ['Mini', 'among the shortest 5%', 'Rare'], ['Heavyweight', 'among the heaviest 5%', 'Rare'], ['Featherweight', 'among the lightest 5%', 'Rare'], ['Star', 'an S grade on its own attack', 'Epic'], ['Master', 'Lv 70', 'Legendary']] },
    'Each one also pays 25 Spirit Drops. A Master card turns gold when that survivalmon reaches Lv 100.',
  ] },
  { h: 'Collection cards and packs', body: [
    'There are **300** Collection cards in three series of 100. Each frame gives a tiny bonus (above), and they count in the Hall of Fame.',
    { ul: ['**Hearthvale** (Series 1, #001 to #100): survivalmons together, type families, Hearthvale\'s people and buildings, places, monsters and the story.', '**Wild** (Series 2, #101 to #200): only survivalmons, the ones you meet past the gates: breed lines, level 1 and level 2 breeds, final forms, showdowns and Legends. The Wild set opens when you win **North Gate Lv 1**.', '**Treasure** (Series 3, #201 to #300): ten cards for each land, and twenty about treasure chests and artifacts. The Treasure set opens when you win **East Gate Lv 1**.'] },
    'Each series has four packs, with the same prices and odds in all of them. The odds are for each card:',
    { tbl: [['Pack', 'Price', 'Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Always'], ['Pack', '50,000 {i:coin}', '66%', '24%', '7.5%', '2.1%', '0.4%', ''], ['Great Pack', '150,000 {i:coin}', '35%', '30%', '22%', '10%', '3%', 'a Rare or better'], ['Royal Pack', '300,000 {i:coin}', '20%', '30%', '28%', '15%', '7%', 'an Epic or better'], ['Premium Pack', '100 {i:shard}', '10%', '25%', '35%', '20%', '10%', 'an Epic or better']] },
    'A pack holds 5 cards of its own series. Cheap packs give more cards for your coins (good for frames); dear ones give more rare cards. The **first pack of every series is free**. Packs are bought at the Merchant and wait in your **📋 Menu → 👤 Player** (see [[bag]]).',
    'Open **one, or up to 100** packs at once from **📋 Menu → 👤 Player**. One pack deals its 5 cards face down for you to turn. More than one shows everything they held in one grid: each card once, rarest first, with **×** how many copies, **NEW** on new cards and **▲** where a frame went up. Tap a card to see what it is. Under the grid are the stamps the packs made.',
  ] },
  // (1.74) systems/cardpacks.js LAND_GIFTS
  { h: 'Land pages', body: [
    'In the **Treasure cards** tab every land has its own page of ten cards. A page gives you two treasure chests from its land, once each:',
    { tbl: [['Cards of the page', 'You get'], ['5 of 10', 'a Silver chest'], ['all 10', 'a Gold chest']] },
    'When a chest is ready, its button on the page lights up: tap **Take**, then open it, or leave it for the **Treasure Vault**. The chests hold what your hardest gate would give (see [[chests]]).',
    'The land pages show while no filter or sorting is on.',
  ] },
  { h: 'Frames', body: [
    'Copies of a card raise its frame:',
    { tbl: [['Frame', 'Bronze', 'Silver', 'Gold', 'Holo', 'Rainbow'], ['Copies in all', '1', '3', '8', '20', '50']] },
    'Frames need more copies since 1.30 (they were 1, 2, 4, 8, 16). Every card kept the frame it had.',
  ] },
  { h: 'Stamps', body: [
    { ul: [
      'A copy of a card that is already **Rainbow** becomes a **stamp** of its rarity.',
      '**5 stamps** make a copy of any card of that rarity you have that isn\'t Rainbow yet: tap the card, then **Use stamps**.',
      '**10 stamps** trade for 1 stamp of the next rarity. Hold the Trade button to trade many.',
      'Once all 7 Legendary cards of a series are Rainbow, **10 Legendary stamps** buy a random Mythic gear piece, for any of your heroes.',
    ] },
  ] },
] };

// (1.30) the Rewards window (systems/daily.js)
// (1.72) treasure chests and artifacts: the numbers come from content/chests.js
const T4 = TCHESTS.slice(0, 4);
const CHESTS_CH = { id: 'chests', name: 'Treasure chests and artifacts', icon: 'chest_pick', where: 'You find chests in runs and open them right after. The **Treasure Vault** in town, between the Hatchery and the Ranch, keeps your artifacts and the chests you left for later.', sections: [
  { h: 'Finding chests', body: [
    'You carry your chests with you: the counter at the top right shows how many. **You keep them all, even if you fall**, and open them when the run is over.',
    { ul: [
      'Every run starts with one Wood chest.',
      `An elite leaves a chest ${DROP.elite}% of the time, and a wild survivalmon you free ${DROP.wild}% of the time. Most are Wood, some Silver, a few Gold.`,
      'A **shrine\'s altar** always gives one: most are Wood, some Silver, a few Gold. A small chest inside a building has a 1% chance of a Wood one.',
      'After each of the first three bosses, the **Roll** card gives one.',
      `The **Night Lord** always leaves a Gold chest, or a Star chest ${DROP.lord[3]}% of the time.`,
      `The **Merchant** sells them for {i:shard} Skyfall Shards: ${Object.entries(SHOP_CHESTS).map(([t, n]) => `${TCHESTS[t].name} for ${n.toLocaleString('en-US')}`).join(', ')}. They all come from one land, another one every day, and they hold what your hardest gate would give.`,
    ] },
    'A chest that falls in the wild looks like the land it fell in. Its eggs and materials come from there, and it can hold an artifact that no other chest has.',
  ] },
  { h: 'After a boss: pick one of three', body: [
    '**Roll:** a new chest. Later bosses roll better ones:',
    { tbl: [['Boss', ...T4.map((c) => c.name)], ...ROLL.map((r, i) => [['2:00', '4:00', '6:00'][i], ...r.map((p) => `${p}%`)])] },
    '**Upgrade:** works on your best chest that isn\'t a Star chest yet. It goes up one tier 40% of the time, two tiers 10% and three tiers 2%. If it fails, the chest stays as it is, and your next upgrade is 15% more likely to work.',
    '**Skill up:** one skill of a survivalmon goes up a grade for the rest of the run.',
  ] },
  { h: 'What chests hold', body: [
    { tbl: [['Chest', 'Prizes', 'Gear', 'Legendary gear', 'An artifact'], ...TCHESTS.map((c) => [c.name, String(c.prizes), c.gear < 1 ? `1, ${c.gear * 100}% of the time` : String(c.gear), c.id === 'mythic' ? '1 for sure, or Mythic' : c.leg ? `${c.leg}% a piece` : 'Never', c.art ? `${c.art}%` : 'Never'])] },
    'The other prizes are coins, materials, evolution stones, eggs, Skyfall Shards and card packs. Coins, materials and gear get better with every gate. A Star chest always holds an Epic piece or better.',
    'Legendary gear starts at the South Gate Lv 1. From the North Gate Lv 2 on, the Night Lord\'s chest always holds a Legendary piece.',
    '**Mythic chests** only come from Night Lords in [[infini|Infiniwild]], from Depth 4 on: 5% of the time there, and more every Depth, up to 30%.',
  ] },
  { h: 'Artifacts', body: [
    'An artifact changes how your runs work, with any hero and any team. Equip it in a slot next to **Go**. You can change them before every run, for free.',
    { tbl: [['Slot', 'Opens'], ['First', 'With your first artifact. You get the Sprout Charm on your second day in Rewards'], ['Second', 'When you win the West Gate Lv 1'], ['Third', 'When you win the West Gate Lv 2']] },
    'An artifact goes up a level only when you find the same one again, up to Lv 5. After that, another one turns into Skyfall Shards.',
    `There are ${ARTS.length} artifacts. Each of the ${Object.keys(LANDS).length} lands has one that only its own chests hold.`,
  ] },
  { h: 'The artifacts you found', body: [() => { const own = ARTS.filter((a) => Artifacts.lv(a.id)); return own.length ? { tbl: [['Artifact', 'What it does'], ...own.map((a) => [`${a.name} (Lv ${Artifacts.lv(a.id)})`, artText(a.id, Artifacts.lv(a.id)).replace(/<\/?b>/g, '**')])] } : 'None yet. Chests that are Silver or better can hold one.'; }] },
] };

const REWARDS = { id: 'rewards', name: 'Rewards and missions', icon: 'shard', where: '**📋 Menu** at the top right in town, then **🎁 Rewards**. The Menu shows how many prizes wait.', sections: [
  { h: 'One page for every prize', body: [
    'Rewards has six tabs on the left: **Login, Daily, Weekly, Big gifts, Goals** and **Offline**. A number on a tab shows how many prizes wait there.',
    'The right side lists everything that is ready. **Claim all** takes it all at once and shows what you got together, with equal prizes added up; card packs then open one kind at a time.',
  ] },
  { h: 'Login calendar', body: [
    'Every day you open the game you can claim the next day of a **28-day calendar**. Missing a day loses nothing: the calendar waits for you, and after day 28 it starts again.',
    'Your second claim also gives the **Sprout Charm**, your first artifact (see [[chests]]). Most days give Skyfall Shards, card packs, evolution stones, eggs or Starseeds. The big days give gear for the hero you play:',
    { tbl: [['Day', 'Prize'], ['7', 'A Legendary piece + 300 {i:shard}'], ['14', '2 Legendary pieces + 500 {i:shard}'], ['21', 'A Legendary piece + 800 {i:shard}'], ['28', 'A **Mythic** piece + 1,500 {i:shard} (2 Legendary pieces until Infiniwild opens)']] },
    'A piece you already have becomes a blueprint of it, like a drop. Card packs from Rewards open right away.',
  ] },
  { h: 'Daily and weekly missions', body: [
    { ul: [
      '**3 daily missions**, new at midnight: 30 {i:shard} each, and **100 {i:shard} + 2 Hearthvale Packs** for claiming all 3.',
      '**5 weekly missions**, new on Monday: 120 {i:shard} each, and **400 {i:shard} + a Legendary piece** for claiming all 5.',
      'Missions are things like going on runs, defeating bosses and elites, catching, hatching, opening treasure chests, levelling gear or playing for a while. Everything you do after they come counts.',
      'Missions only ask for what you can already do: no Tower Defense mission before the Watchtower opens.',
    ] },
  ] },
  { h: 'Big gifts', body: [
    'One-time prizes for big moments, with lots of Skyfall Shards and Epic, Legendary or Mythic gear:',
    { ul: ['Your first won run, and every gate won at Lv 1, 2, 3 and 4.', 'A survivalmon at Lv 50, 70 and 100.', 'Finding 50, 150 and every survivalmon.', '50 Collection cards, every Hearthvale card, every Wild card and every Treasure card; 42 and all 96 achievement cards.', 'Winning Depth 3, 6, 12 and 25 in [[infini|Infiniwild]].'] },
    'Something you did before these came still counts: its gift is ready to claim.',
  ] },
  // (1.46) systems/offline.js
  { h: 'Offline reward', body: [
    'While the game is closed, or the phone is put away, for **5 minutes or more**, an **Offline reward** builds up, for **up to 12 hours**. When you come back, its window opens in town. Close it and it waits in **📋 Menu → 🎁 Rewards → Offline**, still filling up to 12 hours.',
    'Each hour away gives **⅛ of a full run** at your furthest gate: coins, Spirit Drops and materials, with your coin and material bonuses. So 12 hours give as much as 1.5 runs. Past West Gate Lv 4 it comes from your best Infiniwild Depth, 40% more for each Depth.',
    'It gives no Skyfall Shards and no EXP: the Ranch trains survivalmons while you are away, and eggs keep warming.',
  ] },
] };
// (1.30) the Stats screen (ui/stats_ui.js)
const STATS = { id: 'stats', name: 'Stats', icon: 'up_damage', where: '**📋 Menu → 👤 Player**, then **📊 Stats** at the bottom; or tap **⚡ Power** at the top of any page in town. In a run, the pause menu\'s Stats tab.', sections: [
  { h: 'All your stats', body: [
    'The Stats screen shows every stat of your hero and team, and **where each one comes from**: Base, Hero, Training Hall, Spirit Shrine, Gear, Set bonuses and Gear levels. In a run it also shows your team\'s skills and what this run\'s cards added.',
    { ul: [
      '**Hero:** Max HP, Armor, Attack, Attack speed, Move speed, Area, Crit, Pickup range, EXP gain and more.',
      '**Team:** the bonuses for every survivalmon (Team damage, attack speed, defense, max HP, crit), and each survivalmon in your team with its HP, Attack, Speed, Defense, Crit and Power, with those bonuses on.',
      '**Other:** extra coins, wild survivalmons, survivalmon EXP, materials, Skyfall Shard luck and attack type damage.',
    ] },
    '**Power** sums it up: your hero\'s Power (as the Hall of Fame counts it) plus your team\'s. In town the screen shows the stats your next run starts with, for any hero you have.',
  ] },
  { h: 'Choosing smartly', body: [
    { ul: [
      'The screen remembers what you saw last time: **▲** and **▼** show what went up or down since you last looked.',
      'In the Workshop, a piece or a set you don\'t have on shows **If you equip it**: how each stat would change, before you equip it. Your Power shows its change at the top once you equip.',
      'Set effects that do something during a run (marks, shields, falling stars...) aren\'t counted in the numbers: read them in the Workshop\'s Active bonuses.',
    ] },
  ] },
] };
const HALL = { id: 'hall', name: 'Hall of Fame', icon: 'up_crit', where: 'Champion Brann\'s golden castle past the Workshop. Opens after your first run.', sections: [
  { h: 'Five boards', body: [
    'Everyone who plays is ranked on five boards, each on the left of the Hall\'s page. The top 3 of each stand on a podium with their hero and survivalmons, and the right side shows your place.',
    { tbl: [['Board', 'What counts'],
      ['Strongest player', 'Team Power: your hero (with gear and Training) plus your 5 strongest team members, as a run starts. Your best ever is kept.'],
      ['Best Depth', 'The deepest Depth you have won in Infiniwild. Players who haven\'t reached it are ranked by their furthest gate.'],
      ['Strongest mon', 'The Power of your single strongest survivalmon. Tap a row to see it.'],
      ['Survilection', 'How many survivalmons you have found.'],
      ['Cards', 'Points for your cards (below).']] },
  ] },
  { h: 'Card points', body: [
    'A Collection card is worth its rarity\'s points times its frame:',
    { tbl: [['Rarity', 'Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'], ['Points', '1', '2', '3', '5', '8']] },
    { tbl: [['Frame', 'Bronze', 'Silver', 'Gold', 'Holo', 'Rainbow'], ['Times', '×1', '×2', '×3', '×4', '×5']] },
    'Every achievement card is worth 2, and a Master card 10.',
  ] },
  { h: 'Your place', body: [
    'Your game name shows on the boards. Your results are sent when the game opens, after each run and when you open the Hall. A save that hasn\'t finished a run isn\'t sent.',
    'Tap **Hide me** to take yourself off the boards, and **Show me** to come back.',
  ] },
] };

const TD = { id: 'td', name: 'Tower Defense', icon: 'bombs', where: 'Old Marlo\'s **Watchtower** by the West Gate. Opens when you have had 5 different basic mons.', sections: [
  { h: 'How it works', body: [
    'The star\'s creatures walk the road toward town. Pick **5 basic mons** and summon them as towers beside the road to stop them.',
    { ul: [
      'You have **20 lives**. A creature that gets through costs 1, a boss costs 5.',
      'Your towers come in a **line**. Each one who joins it is picked by chance from your 5, all with the same odds. You see the next 5, and only the one at the **front** can go on the board: drag it onto a green spot, or onto a tower it can merge with.',
      'Summons cost **berries**: you start with 60, a summon costs 15, and each one after costs 3 more.',
      'Defeated creatures give berries: **8** for most, 16 for a big one (Shell Beetle, Pebble Golem, Shard Ooze), 3 for an Ink Drop and 80 for a boss. Clearing a wave gives a berry bonus too, bigger every wave.',
      'A tower **stays where you put it**: you can only drag it onto another tower, to merge them. Towers can\'t be sold. Play at 1x, 2x or 3x speed.',
      'Pinch with two fingers (or roll the mouse wheel) to **zoom in** on the board, up to 3 times, and drag the grass to look around. Double-tap the grass to zoom in there, or back out to the whole board.',
      'On a wide phone the line sits in a column on the left, and the speed and Go buttons on the right, so the board takes up most of the screen. Hold the phone upright and the board stands up too.',
    ] },
  ] },
  { h: 'The Watchtower', body: [
    { ul: [
      'Pick your 5 basic mons in the small list on the left. A full team? Tap another one to read it, and swap it in for one of yours: it shows how many hatched breeds your team would have after the swap.',
      'Your team and **every breed it can merge into** show big. Tap the **i** on any of them to read its skill and its numbers. A breed\'s card shows its parents and its level 1, 2 and 3 forms side by side.',
      'A **?** is a breed you haven\'t had yet: its picture, name and skill stay a surprise until you hatch one in the Hatchery (or evolve one, for a level 2 or 3 breed). Then you can merge it here too. Basic mons you haven\'t caught are a ? as well.',
    ] },
  ] },
  { h: 'Helper towers', body: [
    'Some towers help the towers on the **8 spots around them**: they attack faster, root or daze foes now and then, hit big foes harder or win more berries, as each one\'s skill says. A soft glow marks their spots. Put them in the middle of your damage towers.',
    { ul: ['Faster attacks from several helpers add up, to at most twice as fast.', 'Level 2 and 3 forms help more: 1.3 and 1.6 times.', 'Freezes, roots, stuns and dazes hold a creature, then it shakes free for a moment. Bosses can\'t be held, and a creature can be knocked back only once a second.'] },
  ] },
  { h: 'Levels', body: [
    'Win a level to open the next. The levels go round six maps, the same way as the gates: Level 1 is Leafy Meadow Lv 1, Level 6 Blossom Glades Lv 1, Level 7 Leafy Meadow Lv 2, and so on. Each map has its own road and its own creature that joins the waves.',
    { ul: ['Level 1: creatures have **2.7×** their health in a run. Each level after: **25% more**.', 'Tap the level card to pick one from the chart. Each level shows its stars.', 'Stars: a win gives 1, a win with 10 lives left 2, with 18 lives left 3.'] },
  ] },
  { h: 'Merging', body: [
    'Drop one tower on another to merge them. Only breeds you have had in the main game can be made, so every breed you raise helps here too.',
    { tbl: [['Merge', 'Makes', 'Strength'], ['2 basic mons', 'their level 1 breed', '×2.5'], ['2 of the same level 1 breed', 'its level 2 form', '×6.25'], ['2 of the same level 2 breed', 'its level 3 form', '×15.6']] },
    '**Legendaries** (you can bring up to 2 in your 5): each one who joins the line has an 8% chance to be one, and one is **twice as strong** as another tower of as many summons. Two of the same merge into its second form, and two of those into its last form. Two **different** second forms make their breed, which has a second and a last form too.',
    'Hold a tower over another one it can merge with and time almost stops: a card shows what the merge makes and how its numbers change.',
  ] },
  { h: 'Tower upgrades', body: [
    'The Watchtower\'s **Upgrades** section makes towers stronger for good, paid with **mon coins** (the same coins as stars, see [[stars]]). It is open from your very first game.',
    { ul: ['Each level of a basic mon: **+10% Attack** for its towers and every breed with it in it, up to Lv 100.', 'A breed\'s **tower level** is its two parents\' levels added up: Emberpup Lv 7 and Voltowl Lv 4 make a Lv 11 breed tower (+110%). A breed of one basic mon with itself counts it twice.', 'Every card in the Watchtower shows its tower level.', 'The first level costs 5 coins, and each one after 5 more: 5, 10, 15...'] },
  ] },
  { h: 'Waves', body: [
    'The first levels are short: **Level 1 has 10 waves**, Level 2 has 15, Level 3 has 20 and Level 4 has 25. From Level 5 on it\'s 30. A boss comes at wave 10, at wave 20 and on the last wave, and from Level 4 on that last one is the **Night Lord**. The first wave waits for **Go**. Between waves there is a short break: tap Go early for **+10 berries**. The next wave\'s creatures show at the top right.',
    'Your game is saved after every wave, so you can come back to it. Leaving ends it, but you are paid for the waves you cleared.',
  ] },
  { h: 'Rewards', body: [
    { ul: [
      'Your first win of a level pays like an **8:00 run at your furthest gate**: coins, Spirit Drops and materials, plus 10% for each level above 1. So does every win from Level 5 on. Winning a short level again pays for its waves: Level 1 pays a third.',
      'A loss pays for the waves cleared, the later ones worth the most: half of the waves pay a quarter of a win.',
      'A win: an evolution stone (winning a short level again: a chance for one, 1 in 3 on Level 1).',
      'Your first win of each level: a level 1 breed (it hatches at once) and Skyfall Shards (10 plus the level).',
      '**Heirloom Charms** (see [[breeding]]): every 30 waves you clear, all games added up, give one. Your first win of a level, and every win from Level 5 on, gives one instead, a tier higher. Levels 1 to 6 give tier I (a win: II); from Level 7 tier II (a win: III).',
    ] },
  ] },
] };

// (1.65) only in the book once you've met one: until then nothing says where they come from (or that they're there)
const LEGENDARIES = { id: 'legends', name: 'Legendaries', icon: 'starseed', where: 'You have met one. Not many rangers can say that.', when: () => LEGENDS.live && LEGEND_IDS.some((id) => Box.data.seen[id] || Box.known(id)), sections: [
  { h: 'What makes them Legendary', body: [
    'There are three: **Stormgryph** (Storm), **Astrawhale** (Cosmic and Water) and **Iriswyrm** (Light). A wild one is hard to beat: it has 3 times the health of other wild survivalmons. Free it like any other.',
    'A Legendary is **locked** from the moment it is yours, so it can\'t be freed by mistake. Its card can unlock it.',
    'Their own coins come only from freeing one (5 times as many as usual) and buy its stars and upgrades.',
  ] },
  { h: 'Special powers', body: [
    'Besides its attack and its other skill, a Legendary has a **special power** that goes off by itself:',
    { tbl: [['Legendary', 'Power', 'What it does'],
      ['Stormgryph', 'Storm Strike', 'Every 7 seconds lightning strikes the strongest foe on the screen and stuns it (not bosses).'],
      ['Astrawhale', 'Starry Tide', 'Every 12 seconds, with foes close to you, a wave of starry water pushes them back, slows them and hurts them.'],
      ['Iriswyrm', 'Rainbow Veil', 'Every 15 seconds a rainbow covers your team for 5 seconds: every survivalmon\'s hit also burns, slows or poisons.']] },
    'Each form makes the power come a little faster. The numbers are on its card.',
  ] },
  { h: 'Evolving', body: [
    'A Legendary evolves **twice**: at **Lv 55** and at **Lv 80** (past Lv 70 it needs Starseeds, see [[levels]]). Each time takes an evolution stone of one of its types.',
  ] },
  { h: 'Breeding', body: [
    { ul: [
      'From **Lv 70**, and only with a **different Legendary**. They don\'t breed with other survivalmons.',
      '**The parents stay yours.** Each one can breed **2 times** in its life; its card shows how many are left.',
      'There are three breeds, one for each pair. The egg always hatches at **Lv 25**, and the breed has **both parents\' powers**.',
      'A breed evolves at **Lv 65** and **Lv 85**. Breeds don\'t breed.',
    ] },
  ] },
] };

// (1.67) only on a computer: a phone's Guide stays as it was
const COMPUTER = { id: 'computer', name: 'On a computer', icon: 'mirror', where: 'You are playing on one now.', when: isComputer, sections: [
  { h: 'Mouse and keyboard', body: [
    { tbl: [['To', 'Mouse', 'Keyboard'],
      ['Move', 'Hold the left button: your hero walks toward the cursor', 'WASD or the arrow keys'],
      ['Dash (a quick dodge)', 'Right-click: toward the cursor, or the way you are walking', 'Space'],
      ['Enter, search, talk', 'Click the door, chest or person when the speech bubble shows', 'E'],
      ['The ultimate ★', 'Click ★', 'Q'],
      ['Use an item (in a run)', 'Click the bag under the map', 'B'],
      ['Pick a level-up card', 'Click it', '1, 2 or 3'],
      ['Pause, or go back', 'The ✕ of a menu', 'Esc'],
      ['Sound on or off', '', 'M']] },
  ] },
  { h: 'Play in the background', body: [
    'The game pauses when you switch to another window or tab. Turn on **Play in the background** in **⚙️ Settings** and your run goes on instead. It works in Tower Defense too.',
    'Your hero stands still while you are away, and can lose. Cards wait for you, unless **Auto-pick cards** is on. A boss\'s cards always wait.',
    'In a hidden tab the game makes no sound. Some browsers stop hidden tabs to save battery: then the run waits until you are back.',
  ] },
  { h: 'Game controller', body: [
    'Plug one in and press any button. The names are the ones of an Xbox controller.',
    { tbl: [['Button', 'While you walk', 'In a menu'],
      ['Left stick', 'Move', 'Moves the pointer'],
      ['D-pad', 'Move', 'Jumps from button to button'],
      ['A', 'Enter, search, talk', 'Press (hold it to drag)'],
      ['B', 'Dash', 'Back'],
      ['Y', 'The ultimate ★', ''],
      ['X', 'The bag in a run, 📋 Menu in town', ''],
      ['Right stick', '', 'Scroll'],
      ['LB and RB', '', 'The one before and the next one (cards, survivalmons)'],
      ['Start', 'Pause, or ⚙️ Settings in town', 'Back'],
      ['Select', 'Shows the pointer, to reach the buttons at the top', '']] },
  ] },
  { h: 'A big screen', body: [
    'The menus, the numbers in a run and the tips grow with your window, so make it bigger or press **Fullscreen** (F11 in most browsers). **Text size** in **⚙️ Settings** makes them bigger still.',
    'With **☁️ Cloud save** (in ⚙️ Settings) you can play the same save on your phone and on your computer.',
  ] },
] };

const ALL = [START, COMPUTER, RUNS, HERO, WEAPONS, TREE, MONS, LEVELS, EGGS, BREEDING, EVOLVING, LEGENDARIES, STARS, TOWN, TRAINING, SHRINE, MONEY, REWARDS, STATS, GATES, CHESTS_CH, GEAR, BAG, SURVILECTION, CARDS, INFINI, TD, HALL, SETTINGS];
// The chapters in the book now (a chapter's `when`: only then)
export const chapters = () => ALL.filter((c) => !c.when || c.when());

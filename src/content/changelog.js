// What changed in each version, newest first, for the What's new page (town_ui: openNews).
// The game went to 1.0 on 20 Nov 2026 and the list started over then. Every push to GitHub Pages
// raises window.SURVIVALMON_VERSION in index.html one step (1.0, 1.01, 1.02, ... 1.09, 1.10, 1.11) and adds
// an entry here, written for players. A note is either a short line (a small fix or tweak: "Fixed a bug
// when Voltowl attacked") or { h: heading, t: a short paragraph } for a bigger change. A bigger change
// can show art above its text: img (a picture file, assets/news/...) and/or icons (a row of the game's
// own icons, by id).
export const CHANGELOG = [
  // newest first, e.g. { v: '1.02', date: '...', notes: ['Fixed a bug when Voltowl attacked', { h: 'A new thing', t: 'A short paragraph.' }] },
  {
    v: '1.91', date: '1 Jan 2027',
    notes: [
      'When you open the game from a link in another Android app, Fullscreen is there again in Settings.',
    ],
  },
  {
    v: '1.90', date: '1 Jan 2027',
    notes: [
      'Small improvements to how the map is made during a run.',
    ],
  },
  {
    v: '1.89', date: '1 Jan 2027',
    notes: [
      { h: '📱 Nothing missing when you come back', t: 'Sometimes the hero, the survivalmons and the buildings were gone when you came back to the game. Now the game sees it, loads again by itself and puts you back where you were, with your run paused.' },
      { h: '🧲 Drops come to you', t: 'Evolution stones, eggs, gear and treasure chests now fly to you inside your Pickup range, like gems and coins. Magnets and bombs still wait until you step on them.' },
      { h: '👀 See more of the land', t: 'Set Camera to Far in ⚙️ Settings and a run shows about a third more. Made for tablets, folding phones and big screens.' },
      { h: '🔁 Swap materials', t: 'Too much wood and no iron? At the Merchant\'s Materials you can now pay with another material instead of Skyfall Shards.' },
      { h: '🎴 Less tapping with cards', t: 'Hold a Trade button to trade many stamps. And with New picked in your binder, Mark all as seen clears every red mark at once.' },
      { h: '🎲 Any Mythic piece', t: '10 Legendary stamps now buy a random Mythic gear piece for any of your heroes, not only for the one you play.' },
      'The Workshop says where to find every gear set, and has a button to play the hero you are looking at.',
      'A survivalmon\'s numbers no longer promise more than you get: a team\'s boosts stop at 50% attack speed and 60% less damage taken.',
      'Rude names show as "Ranger" in the Hall of Fame.',
    ],
  },
  {
    v: '1.88', date: '1 Jan 2027',
    notes: [
      { h: '📱 The clock stays in view', t: 'Hold your phone upright and the top of a run now stays below the camera hole: the clock, your level and the boss\'s health. The Guide starts below it too.' },
    ],
  },
  {
    v: '1.87', date: '25 Dec 2026',
    notes: [
      { h: '🗼 Shorter first levels in Tower Defense', t: 'Level 1 now has 10 waves, Level 2 has 15, Level 3 has 20 and Level 4 has 25. From Level 5 on it\'s 30, as before. The first win of a level pays in full. Winning a short level again pays for its waves. If you had already cleared that many waves, the next level is open for you.' },
      { h: '📱 The Watchtower on an upright phone', t: 'The level, its stars and its name were squeezed together at the bottom. Now they have their own row, with the number of waves.' },
      { h: '🖥️ Play in the background', t: 'On a computer, a run can now go on when you switch to another window or tab. Turn it on in ⚙️ Settings, under Playing. Turn on Auto-pick cards too, or the run waits at the next card.' },
      'Fixed a missing picture and some untranslated words on the 📊 Stats page.',
    ],
  },
  {
    v: '1.86', date: '24 Dec 2026',
    notes: [
      { h: '🔧 The clock keeps running', t: 'Opening ⚙️ Settings in the middle of a run froze the clock, level, coins and map until the run ended. That\'s fixed.' },
    ],
  },
  {
    v: '1.85', date: '24 Dec 2026',
    notes: [
      { h: '📱 Play upright or sideways', t: 'Hold your phone any way you like, and turn it at any time, even in the middle of a run. Upright you can play with one thumb: drag anywhere to walk, tap twice fast to dash. On Android, Hold the phone in ⚙️ Settings keeps the game one way.' },
      { h: '🎴 Cards that pick themselves', t: 'Tap Auto under the cards and your run never stops: pick Random, or a focus like Attack, Defense or Mon weapons. A boss\'s cards are always yours to pick.' },
    ],
  },
  {
    v: '1.84', date: '24 Dec 2026',
    notes: [
      { h: '⚡ Big fights run much smoother', t: 'Fights with a big crowd are a lot faster on phones. At most 200 monsters are around you at once now, and 140 when the Night Lord is here.' },
      { h: '👀 Never lose the boss or your hero', t: 'Bosses have a soft red glow and an arrow over them. In a crowd, your hero gets a white outline and a green arrow. Damage numbers don\'t pile up any more, and monsters don\'t flash bright white when they are hit.' },
    ],
  },
  {
    v: '1.83', date: '24 Dec 2026',
    notes: [
      { h: '🌐 The game in Thai and Vietnamese', t: 'You can play the whole game in Thai or Vietnamese now. Tap 🌐 on the title screen, or Language in ⚙️ Settings, to change it any time. Found a strange word? Tell us on Discord and we will fix it.' },
    ],
  },
  {
    v: '1.82', date: '23 Dec 2026',
    notes: [
      { h: '✨ Rare drops are easy to spot', t: 'Eggs and evolution stones now stand in a beam of light, like gear. When a treasure chest, an egg, an evolution stone or Epic or better gear is out of view, a pointer at the edge of the screen shows the way.' },
      'Shrine altars now say "Search Altar", and the Spirit tree\'s "Quick prayer" is now "Quick blessing".',
    ],
  },
  {
    v: '1.81', date: '23 Dec 2026',
    notes: [
      'Small improvements to how the map is made during a run.',
    ],
  },
  {
    v: '1.80', date: '23 Dec 2026',
    notes: [
      'Fixed the big map in runs: its wood, stone, clay and iron icons could come up far too big.',
    ],
  },
  {
    v: '1.79', date: '23 Dec 2026',
    notes: [
      { h: '🎁 A big Christmas present', t: 'Come to town by January 6 and a big present is waiting for you: Santa costumes for you and all your friends, a Star chest, 1,000 Skyfall Shards, and Christmas Luck. For 48 hours, wild survivalmons appear twice as often. New here? Your present comes after your first run.', img: 'assets/news/santa_179.webp' },
      { h: 'Christmas in Hearthvale', t: 'Until January 6 the whole town is white, whatever the weather is where you live. A big Christmas tree stands in the middle of the square, every building has its lights and wreaths up, and there are snowmen, candy canes and a sleigh full of presents to find. Come back at night, when all the lights are on.', img: 'assets/news/xmas_179.webp' },
      { h: 'A present every day', t: 'Until January 6 there is a new present under the big tree every day. Walk up to it and open it: treasure chests, eggs, Skyfall Shards and Spirit Drops, with something bigger on December 25 and January 1. Each one is only there for its day.' },
      { h: 'The Wardrobe', t: 'A new place in the Player menu for costumes. A costume goes over your gear and is only for looks: your stats and set effects stay the same. The first one is Santa, from your big Christmas present. It is yours to keep.' },
      "A shrine's altar always gives a treasure chest now, and shrines are a bit rarer.",
      'The small chests inside buildings no longer hold gear. Once in a while there is a Wood treasure chest in one instead.',
    ],
  },
  {
    v: '1.78', date: '23 Dec 2026',
    notes: [
      'The game opens much faster now, most of all on a slow connection.',
      'You can switch to another app while the game loads. When you come back it carries on, and no longer gets stuck.',
    ],
  },
  {
    v: '1.77', date: '23 Dec 2026',
    notes: [
      'If you close the game during the escape from Brightnest, you start there again when you come back.',
      'No more notes over the welcome at the gate of Hearthvale.',
    ],
  },
  {
    v: '1.76', date: '22 Dec 2026',
    notes: [
      'The game opens faster now, most of all when you come back.',
    ],
  },
  {
    v: '1.75', date: '22 Dec 2026',
    notes: [
      { h: 'A new Hearthvale', t: 'The whole town has been rebuilt: a wall all around it, a square with a fountain in the middle and a ring road past every door. Every building is new, and they all belong together now.', img: 'assets/news/town_175.webp' },
      { h: 'Buildings that grow', t: 'Each upgrade changes how a building looks, from a little hut at Lv 1 to something grand at Lv 5. The Gatehouse changes the most: the whole town wall, its towers and all four gates. While it is being built it stands in scaffolding, with the time left over it.' },
      { h: 'Your own sky', t: 'Day, night and weather in town follow your own city now. When it rains where you are, it rains in Hearthvale, while a friend far away has sunshine at the same moment. At night the lanterns come on one by one. The game never asks for your location: it knows your city from your device\'s clock. You can change it in Settings.' },
      { h: 'One way to upgrade', t: 'Talk to a building\'s keeper and tap Upgrade. The button is in the same place for every building, and the old ones are gone from the menus.' },
      'You walk faster in town.',
      'At night most survivalmons at the Ranch go to sleep, and when it rains the fire ones hide by the barn while the water ones jump in the puddles.',
    ],
  },
  {
    v: '1.74', date: '22 Dec 2026',
    notes: [
      { h: '🗺️ 100 Treasure cards', t: "A third set of Collection cards: ten for each land, and twenty about treasure chests and artifacts. Win East Gate Lv 1 and Treasure Packs are at the Merchant. The first one is free." },
      { h: '🎁 Chests from your binder', t: "Every land has its own page in the binder now. Find five of its ten cards and you get a Silver chest from that land. Find all ten and you get a Gold one." },
      '16 older cards have a new name and picture. Their rarity, copies and frames stay the same',
      'Treasure chests can hold Treasure Packs too',
      'A new big gift for collecting every Treasure card',
    ],
  },
  {
    v: '1.73', date: '21 Dec 2026',
    notes: [
      'Survivalmon has an About page now: what the game is, and answers to common questions. Know someone who might like it? Send them there. You can find it in ⚙️ Settings, under Help and more',
    ],
  },
  {
    v: '1.72', date: '21 Dec 2026',
    notes: [
      { h: '🎁 Treasure chests', t: "Runs now fill up with treasure chests, and you open them when the run is over. Elites and wild survivalmons sometimes leave one, and the Night Lord always does. There are five tiers, from Wood to Mythic, and every land has its own chests. You keep them all, even if you fall." },
      { h: '👑 Beat a boss, pick one of three', t: "Roll a new chest, upgrade your best one, or raise a skill for the rest of the run. An upgrade that fails never breaks the chest, and it makes the next one more likely to work." },
      { h: '🔮 27 artifacts', t: "Chests that are Silver or better can hold an artifact. An artifact changes how your runs work: bosses that come in pairs, a chest that turns into a Mimic, a second moon after the Night Lord. Equip it next to Go. Your first one is a gift: it comes with your next daily reward." },
      { h: '🏛️ The Treasure Vault', t: "A new building between the Hatchery and the Ranch. Your artifacts stand on its shelves, and chests you want to open later wait there." },
      'The Merchant sells treasure chests too, for Skyfall Shards. They come from another land every day',
      'Elites and bosses no longer drop gear on the ground: it is in the treasure chests now. Houses still hide some',
      'The skill that went up after every boss is now one of the three cards',
      'The Treasure Hunter set: every chest you find gives 10% more damage, up to 40%',
      'Chest missions ask for fewer chests: 4 a day and 25 a week',
    ],
  },
  {
    v: '1.71', date: '20 Dec 2026',
    notes: [
      { h: '🎬 Better animations', t: "We looked at every animation in the game and fixed more than 350 of them. Attacks look like attacks, and a survivalmon that faints really falls down." },
      { h: '✨ Elites and wild survivalmons come alive', t: "The ones with a gold or a blue outline used to slide along like a picture. Now they walk and attack like all the others." },
      'Heroes: weapons and scarves no longer change shape or disappear while you walk and dash, in any outfit',
      'Fixed a few survivalmons, and the Night Lord, who walked backwards',
      'Frozen monsters now really stand still',
      'Some attack effects were cut off at the edge or vanished suddenly: fixed',
      "New words on the game's page, so more new players can find it",
    ],
  },
  {
    v: '1.70', date: '20 Dec 2026',
    notes: ['A new link to our Discord server: the old one was about to stop working'],
  },
  {
    v: '1.69', date: '19 Dec 2026',
    notes: [
      { h: '🛒 Buying feels right', t: "When you buy at the Merchant, it drops into what you have, with a sound. The button says what you bought, and the counter goes back to 0." },
      'Fixed Claim all in Rewards: it gave you everything, but sometimes the screen did not change',
      'Claim all now adds up equal prizes, so you see one total',
    ],
  },
  {
    v: '1.68', date: '19 Dec 2026',
    notes: [
      { h: '✨ Filter by passive', t: "Show only the survivalmons with the passive you want, like Swift Strike or Lucky Star. It works in the Ranch, the Hatchery, the Clinic and when you pick your team." },
      { h: '🔎 A simpler filter', t: "Type is gone, because every type has one basic mon anyway. The basic mons' names now have their type's color, and the Legendaries you've freed have a row of their own." },
      'Fixed the Skip button in the opening story: on the last picture it started the picture over, now it starts the game',
    ],
  },
  {
    v: '1.67', date: '19 Dec 2026',
    notes: [
      { h: '💻 Survivalmon on a computer', t: "Open the game's link in a browser on your computer. The menus, the numbers and the tips now grow with the window, so they are easy to read on a big screen." },
      { h: '🖱️ Play with the mouse', t: "Hold the left button and your hero walks toward the cursor. Right-click to dash. Click a door, a chest or a person near you to use it. The keyboard works as before." },
      { h: '🎮 Play with a game controller', t: "Plug one in and press any button. The left stick moves, A opens and talks, B dashes, and every menu works with it too." },
      'New in the Guide on a computer: a chapter with every key, mouse button and controller button',
      'On phones and tablets nothing has changed',
    ],
  },
  {
    v: '1.66', date: '19 Dec 2026',
    notes: [
      "When you share the game's link, it now shows a picture of the Legendaries and a few words about the game",
      "The game's page now tells search engines what Survivalmon is, so new players can find it. Nothing in the game itself has changed",
    ],
  },
  {
    v: '1.65', date: '19 Dec 2026',
    notes: [
      { h: '🌈 Legendaries', t: "Three Legendary survivalmons are out there. Nobody knows where they live. If you find one, beat it to free it, but be ready: it has 3 times the health of other wild survivalmons. Every Legendary has a special power that goes off by itself, on top of its attacks, and teaches your hero a weapon of its own. It evolves twice, at Lv 55 and Lv 80." },
      { h: '🥚 Legendary breeds', t: "Two different Legendaries can breed from Lv 70. The parents stay yours, and each one can breed 2 times. There are three breeds, one for each pair: they hatch at Lv 25, have both parents' powers, and evolve at Lv 65 and Lv 85." },
      { h: '🗼 Tower Defense: towers in a line', t: "Your 5 mons now come in a line, picked by chance. You see the next 5, and only the one at the front can go on the board. A tower stays where you put it and moves only to merge. Creatures have 10% less health to make up for it. You can bring up to 2 Legendaries: each has a small chance to join the line, and is twice as strong as other towers." },
      { h: '🎁 A gift box for everyone', t: "It waits for you in town: for 24 hours, wild survivalmons appear twice as often." },
      { h: '🍀 Wild survivalmons can come at any moment', t: "They used to come on a timer. Now there is a small chance every second, about one every 2 minutes and 20 seconds. Everything that makes wild survivalmons appear more often raises that chance." },
      { h: '🧭 A new start for new players', t: "Moss now shows one place at a time: first the wild, then a new part of town each time you come home. The first heal at the Clinic is free." },
      "The clock in a run counts up from 0:00 and doesn't stop at 8:00",
      'The end of a run is less dark, so you can see what you are fighting',
      'New in the Guide: a chapter about Legendaries once you meet one, and the new Tower Defense rules',
    ],
  },
  {
    v: '1.64', date: '18 Dec 2026',
    notes: [
      { h: '🗺️ Every land redrawn', img: 'assets/news/lands.png', t: "Each land in the wild now looks like its own place: its own ground and forest floor, its own trees, bushes, rocks, houses, shrines and mines, and berry bushes that turn bare once you pick them. The Ember Fields have lava pools you can't cross, the Windy Highlands have frozen ponds you can walk over, and the Lakelands' ponds have sandy beaches." },
      { h: '🏝️ Two new lands', t: "The Twilight Hollow is a night land of giant glowing mushrooms, where the star fell hardest. Duskit (from the Ember Fields) and Cometail (from the Windy Highlands) live there now. The Seashell Shore has sand, palm groves and turquoise lagoons, and Puddlit has moved there from the Lakelands." },
      { h: '👾 18 new monsters', t: "Every land now has three monsters of its own that come at you while you're there: Magma Slugs and Ash Boars in the Ember Fields, Frostwings and Icequills in the Windy Highlands, Mire Toads and Gloomflies in the Lakelands, Cragbacks and Blast Mites in the Stony Quarry, Burr Hares and Seed Spitters in the Leafy Meadow, Thorn Vipers and Pollen Puffs in the Blossom Glades, Dusk Wisps, Glowcaps and Star Lurkers in the Twilight Hollow, and Sand Sharks, Ink Squids and Clampjaws on the Seashell Shore. The Snow Golem and the Saw Beetle were redrawn. Beat one to learn how to fight it in the Survilection." },
      { h: '📏 Bigger lands', t: "Every land is bigger now: walking straight through one takes about 75% longer, so you spend longer in each land before the next one begins." },
      { h: '🐚 Two new survivalmons: Conchling and Lilybug', img: 'assets/news/new_two.png', t: "Meet Conchling (Sand), a hermit crab that lives on the Seashell Shore, and Lilybug (Bug), a beetle with a lily-pad shell that lives in the Lakelands. Conchling hurts every foe close to it and slows them. Lilybug leaps at foes and slams down, hurting the foes around it and throwing them back." },
      { h: '🥚 93 new breeds and evolutions', t: "Conchling and Lilybug breed with every basic mon and with each other, and every new breed evolves twice: 31 new level 1 breeds, each with its own egg, and 31 level 2 and 31 level 3 breeds. Every one has its own animations, and there are 62 new attack effects between them. The Survilection now holds 424 survivalmons." },
      { h: 'Two new evolution stones', icons: ['stone_sand', 'stone_bug'], t: "The Dune Stone and the Beetle Stone evolve the new breeds. They drop the same way as the other stones." },
      { h: 'Two new weapons to learn', t: "Conchling teaches your hero the Sand Twister: sand twisters that wander among the foes, hurting and slowing them. Lilybug teaches Lily Pads: pads that lie on the ground like mines and burst when a foe steps on one, throwing the foes around it back." },
      '12 new achievement cards: 6 for Conchling and 6 for Lilybug',
      'Conchling and Lilybug can join you in Tower Defense too',
    ],
  },
  {
    v: '1.63', date: '18 Dec 2026',
    notes: [
      { h: '🔍 A bigger Tower Defense board', t: "On a wide phone your 5 mons now sit in a column on the left, and the speed and Go buttons on the right, so the board takes up most of the screen. Pinch with two fingers to zoom in on the board, up to 3 times, and see the spots up close. Drag the grass to look around, and double-tap it to zoom in there or back out to the whole board. On a computer, the mouse wheel zooms." },
      { h: '🍓 Fewer berries in Tower Defense', t: "Creatures now pay a little less: 8 berries instead of 9, a big one 16 instead of 18, and a boss 80 instead of 90. Ink Drops still pay 3. Each tower you summon now costs 3 berries more than the last, instead of 2." },
      "Touching the screen with a second finger while you carry a tower no longer drops the tower under that finger",
    ],
  },
  {
    v: '1.62', date: '17 Dec 2026',
    notes: [
      { h: '🏋️ Training in numbers', t: "The Ranch now shows exactly what training gives. A survivalmon's card shows its EXP next to the bar, and above Train how much EXP a minute it gets, when it reaches its next level and its chance of a grade with the time of its next try. Under each one training, the Ranch shows the time to its next level. Tap i for How training works: what each level takes, the grade odds a day, and everyone training now." },
      "Training's grade chance, every 2 hours: 1% for a basic mon as before, and 0.7% for a breed (it was 1.3%)",
      "Fixed a survivalmon's card jumping to another survivalmon when you tapped D–S, ✕ or another button right after scrolling the card",
      "A survivalmon's card stays open again after Lock, Train, Star up, Add or Take out, and a card you closed no longer pops up again later on another page",
      "The ✕ on the hero picker works again, and the attack numbers on a card now count your hero's fire and lightning boosts",
    ],
  },
  {
    v: '1.61', date: '17 Dec 2026',
    notes: [
      { h: '🔢 Attacks in numbers', t: "A survivalmon's card now spells out its attack in numbers: how much damage a hit does, how often it attacks, how far it reaches, and how long and how hard its burns, slows, stuns, knockback and heals are. The card counts your hero's bonuses for the team, as a run starts. In a run, ⏸ Pause → Hero & team shows every attack and skill as it is right now, with that run's cards." },
      { h: '🎨 Numbers by grade', t: "The numbers that a better grade raises are drawn in the grade's colour. Tap D–S next to an attack to see its numbers at every grade, from D to S." },
      "A survivalmon's burn now grows with its own Attack and its grade, like its hits. It used to follow your hero's Attack",
    ],
  },
  {
    v: '1.60', date: '17 Dec 2026',
    notes: [
      { h: '🔠 Text size', t: "New in ⚙️ Settings: Text size, with three sizes of A. Large and Larger draw the menus, the dialogs and Moss's tips bigger, with bigger buttons, and they still fit the screen. Your fights stay as they are. Thanks to a tester for the idea!" },
    ],
  },
  {
    v: '1.59', date: '17 Dec 2026',
    notes: [
      { h: '🛡️ Gear for every hero, and whole sets', t: "The Merchant's Gear now sells gear for any of your heroes, not only the one you play: pick the hero at the top. And new: whole sets, all 6 pieces of one set at once, for Skyfall Shards: a Regular set for 300, an Epic set for 1,000 and the Legendary set for 5,000. A piece you already have comes as a blueprint." },
      "Your hero is always drawn over attacks, effects and mines now, so you never lose sight of them in a fight. Trees still go see-through when you walk behind them, and when you stand at a mine its badge floats above your head",
      "Fixed the team panel when you pick your team: the attack types now count every attack of every team member, not only each one's own attack, and Passives shows every passive (a survivalmon with two shows both). In a run they always all worked; only the panel left them out",
    ],
  },
  {
    v: '1.58', date: '16 Dec 2026',
    notes: [
      { h: '🎨 A picture for every skill', t: "Every attack and every passive skill now has a picture of its own: on the \"Your egg hatched!\" card, on a survivalmon's card, in the Hatchery and in the Hall of Fame. A Great or Supreme attack shows the picture of the attack it grew from." },
      "Fixed the skills on the \"Your egg hatched!\" card and on a survivalmon's card in the Hall of Fame: they show their grade, name and attack style again instead of a broken picture",
    ],
  },
  {
    v: '1.57', date: '16 Dec 2026',
    notes: [
      { h: '🌌 Deeper Infiniwild', t: "Past Depth 10, every Depth is a smaller step: monsters have 12% more health and hit 6% harder than the Depth before (it was 36% and 22%), and no more of them come. Depths 1 to 10 stay as they were, and rewards still grow every Depth." },
      { h: '♾️ Endless levels that keep growing', t: "Training Hall: past Lv 20, every level of Attack, Max HP, Regen and Armor now adds the full +5%, +3%, +3% and +1%, forever. Before, each level added a little less than the one before. Spirit Shrine: the same for Team Attack and Team HP past Lv 15, and Team Armor has no top level at Shrine Lv 5 either. The levels you already have count the new way at once." },
      { h: '🌳 Spirit tree points take longer', t: "Each style's feat needs much more for every tier now, so a page fills over many hours of Infiniwild instead of in its first hour. If you had spent more points on a page than it earns now, they go back to you to spend again." },
    ],
  },
  {
    v: '1.56', date: '16 Dec 2026',
    notes: [
      { h: '🌳 The Spirit tree', t: "The Spirit Shrine has a new tab: one tree for your whole team, with a page for each attack style. Each style earns its own points from its feat: shots fired, foes hit by lightning, area damage, damage a charger takes and HP a support heals. Spend them on that style's upgrades and pick one of two keystones that change how it plays. Taking points back is free in town." },
    ],
  },
  {
    v: '1.55', date: '15 Dec 2026',
    notes: [
      { h: '🏋️ Train a team member', t: "At the Ranch you can now tap Train on a survivalmon that's on your team. It leaves the team while it trains, since it can't train and fight at once. Put it back on the team any time: it keeps what it trained." },
    ],
  },
  {
    v: '1.54', date: '15 Dec 2026',
    notes: [
      { h: '🏘️ The black bar in town', t: "The town has the same bar as every page: your hero and Rank, everything you have (coins, shards, Spirit Drops and materials) and ⚡ Power, with ⚙️ and the 📋 Menu at its right end. Your team stays just under it." },
      { h: '✨ A new Spirit Shrine', t: "Keeper Sol's Shrine has the new look: Attack, Guard, Wild and Research on the left. Tap a price to buy (×5 or ×10 at the top buys more at once), and the right side adds up all the Shrine gives you. Research shows each grade's chance as a bar, with a dashed line for what the next level brings." },
      { h: '🩹 A new Clinic', t: "Hurt survivalmons show as tiles with their HP and a price: tap the price to heal that one, or Heal everyone on the right." },
      { h: '📖 A new Survilection', t: "Survivalmons, Monsters, Cards and Achievements are on the left. Tap any entry for its card, like the Ranch's: how many you have and had, how many you caught, your best level, its medals with their cards, size records, its attack and its line. Swipe or tap ‹ › to look through them. The card binder has its sections on the right." },
      { h: '🏆 Hall of Fame, gate map, Players and Cloud save', t: "The Hall of Fame is a page now, with its boards on the left and your place on the right. The gate map is a page too. Players and Cloud save open inside ⚙️ Settings, with ← Settings to go back." },
    ],
  },
  {
    v: '1.53', date: '15 Dec 2026',
    notes: [
      { h: '⚙️ Settings on one page', t: "The town's II button is now ⚙️, right next to the 📋 Menu. Every setting is on one page: Music, Sounds (new: turn the sound effects off and keep the music), Screen shake, Fullscreen, Controls, Moss's tips, your player, Cloud save, the Hall of Fame and help. In a run, the pause menu's ⚙️ Settings opens the same page." },
      { h: "✨ What's new lives in Settings", t: "Under the version number in ⚙️ Settings you see what the newest update brought. All updates shows every note, and update gifts are claimed there. ⚙️ gets a red dot when there's something new." },
      { h: '📋 A shorter Menu', t: "The 📋 Menu now has just three things. 👤 Player: what used to be the Bag (your coins, materials, card packs and goods) together with 📊 Stats (tapping ⚡ Power at the top of any page opens Stats too). 🎁 Rewards: one page for the login calendar, daily and weekly missions, big gifts, Goals and the Offline reward, with Claim all to take every prize at once. And 📖 Guide." },
    ],
  },
  {
    v: '1.52', date: '15 Dec 2026',
    notes: [
      { h: '⚒️ A new Workshop', t: "Tamsin's Workshop has the new look. Your heroes are on the left, with Tools at the bottom. Your hero stands with the six gear slots, and every set is a row beside them with Equip set. Tap a piece to see it on the right: Equip it, or tap its price to level it up (×5 or ×10 levels it more at once). With nothing tapped, the right side adds up your Active bonuses." },
    ],
  },
  {
    v: '1.51', date: '15 Dec 2026',
    notes: [
      { h: '🏋️ A new Training Hall, with the Skill tree inside', t: "Coach Hale's Training Hall has the new look. Each upgrade is a row with its price: one tap buys it, or pick ×5 or ×10 at the top to buy more at once. The right side adds up everything the hall gives your hero." },
      { h: '🌳 The Skill tree moved to the Training Hall', t: "Every hero's Skill tree is now in the Training Hall, on the left under Upgrades, with the points each hero has left. Tap a skill to read it on the right, then + Spend 1. It's no longer in the 📋 Menu. When a run earns you new points, the arrow in town points to the Training Hall." },
    ],
  },
  {
    v: '1.50', date: '15 Dec 2026',
    notes: [
      { h: '📿 Take a charm off', t: 'An Heirloom Charm can now come off again before that survivalmon breeds: tap its charm in the Hatchery, then Take it off, and it goes back to your charms. You can also move it to its other skill in one tap. And when you put a higher charm on top, the old one now comes back to you instead of being lost.' },
      'Fixed: in the Hatchery, two lines of the egg that give the same skills are now one line, their chances added together',
      'Fixed: a breed egg from the Merchant or Tower Defense now always gets 3 skills, like a bred one',
    ],
  },
  {
    v: '1.49', date: '15 Dec 2026',
    notes: [
      { h: '❓ No spoilers in the Watchtower', t: 'Breeds you haven\'t hatched yet now show as a ? in the Watchtower, with no picture, name or skill, the same way the Survilection keeps them a secret. A breed you have hatched shows, but its level 2 and 3 forms stay a ? until you evolve one. Basic mons you haven\'t caught are a ? too. Its i card still tells you which two basic mons to breed.' },
    ],
  },
  {
    v: '1.48', date: '15 Dec 2026',
    notes: [
      { h: '🏰 Tower Defense: endless levels', t: 'Tower Defense now has levels that go on and on, round six maps like the gates: Leafy Meadow, Lakelands, Stony Quarry, Ember Fields, Windy Highlands and Blossom Glades, each with its own road and its own creature in the waves. Win a level to open the next. Level 1 is much tougher than before, and every level after is 25% tougher. A win gives 1 to 3 stars, by the lives you have left.' },
      { h: '🫐 More berries, more towers', t: 'Summons are cheaper (15 berries, then 2 more each), creatures give 3 times the berries, and every wave you clear gives a berry bonus. There are more creatures in each wave, coming closer together, so fill the road with towers. You can play at 1x, 2x or 3x speed, and the next wave\'s creatures show at the top.' },
      { h: '🗼 A new Watchtower', t: 'Pick your 5 basic mons in a small list at the side. Your team and every breed it can merge into show big, with an i on each to read its skill and numbers. A breed\'s card shows its parents and its level 1, 2 and 3 forms side by side. Tap another basic mon with a full team to see how many hatched breeds you would have if you swapped it in.' },
      { h: '🪙 Tower upgrades', t: 'Spend mon coins in the Watchtower\'s new Upgrades section, from your very first game: each level gives that basic mon\'s towers and every breed with it +10% Attack, up to Lv 100. A breed\'s tower level is its two parents\' levels added up, so Emberpup Lv 7 and Voltowl Lv 4 make a Lv 11 breed tower. Every card in the Watchtower shows its tower level. Mon coins still buy stars too.' },
      { h: '⚖️ Fairer towers', t: 'Every kind of attack is now about as strong as the others on the board: pools and dust clouds were far ahead, rolling and lightning towers far behind. Towers that help their neighbours now really do what their skill says (faster attacks, roots, dazes, more berries), freezes work on every kind of hit, a creature can be knocked back only once a second, and a few towers that stood out were evened out.' },
      { h: '💰 Better rewards', t: 'A win now pays like an 8:00 run at your furthest gate (coins, Spirit Drops and materials), plus 10% for each level above 1. A loss pays for the waves you cleared, the later ones worth the most. The first win of every level gives an egg and Skyfall Shards.' },
      { h: '📿 Heirloom Charms', t: 'Tower Defense now gives Heirloom Charms: one for every 30 waves you clear, and one a tier higher for every won level. Put one on a parent in the Hatchery and pick one of its two skills: it passes that skill 60%, 70% or 80% of the time, by the charm\'s tier, instead of 50/50.' },
    ],
  },
  {
    v: '1.47', date: '14 Dec 2026',
    notes: [
      { h: '🔘 One button shape', t: 'Every button with words is now round at the ends, and every ✕ is a circle, in every menu. The pause and bag buttons in a run are round too, like Action and Dash. Before, some menus had square buttons and square ✕s and others round ones.' },
    ],
  },
  {
    v: '1.46', date: '14 Dec 2026',
    notes: [
      { h: '🎁 Offline reward', t: 'Time away now pays. Come back after 5 minutes or more and an Offline reward window opens in town, with coins, Spirit Drops and materials. Each hour away gives an eighth of a full run at your furthest gate (or your best Infiniwild Depth), for up to 12 hours. Close the window to keep it for later: it waits in 📋 Menu under 🎁 Offline reward.' },
    ],
  },
  {
    v: '1.45', date: '14 Dec 2026',
    notes: [
      { h: '🥚 A new Hatchery', t: 'Everything on one page: pick parent A on the left and parent B on the right. Each shows its type, its two skills and the chance it passes each one. Once you pick one, every basic mon on the other side shows the attack type the egg would have. The egg sits in the middle with its own attack, its grade odds and every pair of skills it can get, with the chances. Your nests are the small boxes by the title.' },
      { h: '🧬 Every breed gets 3 skills', t: 'A breed always gets its own attack and one skill from each parent. Before, when both parents gave the same skill, the breed got only that one, a grade higher. It still goes a grade higher, and now the breed also gets the other skill of one of the two parents.' },
      { h: '🏋️ Ranch training fixed', t: 'The Ranch shows who is training again (its spots looked empty), and Train on a survivalmon\'s card looks like a button you can tap. Only survivalmons that stay home train: one on your team can\'t start, and one that joins the team stops, keeping what it trained. A Lv 70 survivalmon can still train for the small chance of a better skill grade.' },
      { h: '⏱️ Eggs hatch on a clock', t: 'A bred egg now hatches in 10 minutes. The clock runs while the game is open, twice as fast while you are on a run (pauses, houses and menus count too) and 4 times slower while the game is closed, so you can breed, close the game and come back later. Before, bred eggs warmed only during runs, for 3 minutes. A ready egg hatches by itself in town, or when you come home from a run.' },
    ],
  },
  {
    v: '1.44', date: '14 Dec 2026',
    notes: [
      { h: '🃏 Series 2: the Wild cards', t: '100 new Collection cards, #101 to #200, and every one of them is a survivalmon from past the gates: breed lines, level 1 and level 2 breeds, final forms, showdowns and seven Legends, each painted in its own art style. They open when you win North Gate Lv 1.' },
      { h: '🛒 Four packs for each set', t: 'The Merchant now sells four packs for Hearthvale cards and four for Wild cards: the Pack (50,000 coins), the new Great Pack (150,000 coins, at least one Rare), the new Royal Pack (300,000 coins, at least one Epic) and the Premium Pack (100 Skyfall Shards), which now has the best odds of all. The 50,000-coin Pack is now harder to get a Legendary from (0.4%). Your first Wild Pack is free.' },
      { h: '📖 A tab for each series', t: 'The binder has a tab for Hearthvale cards (Series 1) and one for Wild cards (Series 2). Frames, stamps, the cards\' bonus and the Hall of Fame card score count both series.' },
      'A new big gift: collect every Wild card',
    ],
  },
  {
    v: '1.43', date: '13 Dec 2026',
    notes: [
      'Fixed: on Android, the back and home buttons vanished right after a swipe brought them up, so they couldn\'t be pressed',
    ],
  },
  {
    v: '1.42', date: '13 Dec 2026',
    notes: [
      { h: '🛒 A new Merchant', t: 'Five sections at the left: Card packs, Gear, Goods, Eggs and Materials (Skyfall Shards for wood, stone, clay and iron). Tap an offer, choose how many with − and + (hold one to count fast), then Buy. The button\'s colour says what it costs: gold for coins, purple for Skyfall Shards, green when it\'s free.' },
      { h: '🎒 Your Bag', t: 'A new Bag in the 📋 Menu: your wallet (coins, Skyfall Shards, Spirit Drops, Starseeds, materials and every basic mon\'s coins, with where each comes from and what it\'s for), your card packs and your goods. Card packs you buy wait in the Bag: open one at a time or up to 100 at once.' },
      { h: '⛏️ Mines you can find', t: 'The gathering spots in runs are now mines with their own pictures: a woodpile, a quarry rock, a clay pit and an iron rock. Each glows on the ground in its material\'s colour and has a badge with its material above it, which shows even in a big fight and at night. Tap the small map to make it bigger: every mine shows there with its material, so you can run to the one you need.' },
      { h: '💧 Spirit Drops', t: 'Spirit is now called Spirit Drops, with a new, sharper picture.' },
      'Fixed: the Bag and Pause buttons covered part of the big map in runs',
      'Fixed: the "New look" tips for the team screen and the Ranch also showed to brand-new players',
    ],
  },
  {
    v: '1.41', date: '13 Dec 2026',
    notes: [
      'A survivalmon\'s card always shows all your team slots, with a + on the empty ones',
      'No Heal button on cards any more: healing is the Clinic\'s job',
    ],
  },
  {
    v: '1.40', date: '13 Dec 2026',
    notes: [
      { h: '🧭 A new team screen', t: 'Your team is picked when you head out of a gate or into Infiniwild. Tap a survivalmon for its card, then Add to the team; with a full team your team glows and you tap the one that leaves. The card stays open. Your team stays where it is in the list with a gold ring and its number, so nothing jumps. The panel shows what the team brings: its attack types, the mon weapons it teaches your hero (with their points) and its passives.' },
      { h: '🏡 The Ranch, in the same look', t: 'The same list and the same card, with the Ranch\'s own buttons: evolve (straight to the evolving scene), stars, train, lock, free and rename. Training spots, who is ready to evolve and Free several are on the right.' },
      { h: '🪙 Coins with their own pictures', t: 'Each basic mon\'s coins (from freeing survivalmons) now have their own coin, with the mon\'s face on it. Tap a coin at the Ranch to upgrade that basic mon.' },
      'Cards step through the list in the order you sorted and filtered it: ‹ ›, a swipe or the arrow keys. A new filter: Basic mon (only the ones that come from Emberpup, say). Sort by Power too',
      'The top bar shows all your coins, Skyfall Shards, Spirit, Starseeds and materials, and your Power, with a short (+N) when it changes',
    ],
  },
  {
    v: '1.39', date: '13 Dec 2026',
    notes: [
      'Fixed: ▶ Continue run showed in town even when no run was waiting',
    ],
  },
  {
    v: '1.38', date: '12 Dec 2026',
    notes: [
      { h: '☁️ Cloud save in the middle of a run', t: "When you're signed in, a run is saved online every 30 seconds and the moment you leave the game, not only at the end. Leave a run on your phone, open the game on another phone or computer, sign in, and continue the same run there." },
    ],
  },
  {
    v: '1.37', date: '12 Dec 2026',
    notes: [
      { h: '☁️ Cloud save', t: "Sign in with Google and your game is saved online after every run. On a new phone or computer, tap ☁️ Cloud save on the title screen, sign in with the same Google account, and keep playing where you left off. It works on the website, on iPhone and in the Google Play app. Find it on the title screen and in 📋 Menu in town." },
      "Played on two devices? The game shows both games and asks which one to keep, and keeps a backup of the one you replace",
      { h: '▶ Leave a run, continue it later', t: "Need to go in the middle of a run? Just close the game. The next time you open it, continue the run where you left off: same map, clock, levels, cards, team and loot. Or start over: that run ends as with End run, and everything it earned is yours. While a run waits, ▶ Continue run shows in town." },
    ],
  },
  {
    v: '1.36', date: '12 Dec 2026',
    notes: [
      { h: '🌌 Infiniwild: every Depth is a full run', t: "Each Infiniwild Depth is now an 8:00 run, like a gate: bosses at 2, 4 and 6 minutes and the Night Lord at the end. Beat him to win the Depth, and the next one opens. Every Depth is much stronger than the one before. Every boss drops Starseeds, the Night Lord the most." },
      { h: 'Your Infiniwild record', t: "A Depth used to be 2 minutes of one long run. Now one Depth counts for 4 of the old ones, so a record of Depth 13 is Depth 3 now. Achievements, goals, big gifts and the skill tree's bonus points count the new Depths. Anything you already claimed stays yours." },
      'Mythic gear: from Depth 4 on, the Night Lord can leave a piece',
      "The skill tree's hero level bonus point is for hero Lv 75 in a run (was Lv 80)",
    ],
  },
  {
    v: '1.35', date: '12 Dec 2026',
    notes: [
      "Every mon weapon has its own icon, with the mon that teaches it on the corner",
      'Mon weapons in the run summary: see how much damage each one did, how much Stone Shield blocked and how much Healing Halo healed',
      'The Stats screen is a tidy table now: every source has its own column',
      'The skill tree is smaller and cleaner',
    ],
  },
  {
    v: '1.34', date: '12 Dec 2026',
    gift: { until: '2026-12-26', shards: 1000 }, // (the player's choice, Dec 12: "this update is big")
    notes: [
      { h: '🌳 Ranger Ranks and a Skill tree for every hero', t: "Every hero level you reach in a run now gives that hero Ranger EXP. Each Ranger Rank (up to 100) makes the hero stronger for good and gives a skill point, plus up to 25 bonus points from the rest of the game. Spend them in 📋 Menu → 🌳 Skill tree, a tab for each hero: their own basics, then a path for their weapon at 25 points, a second evolve at 70 with an element row, and an ultimate at 100, set off with the new ★ button. 15 ultimates in all, and every skill has its own picture. Rows open as you spend points in their part, and linked skills need the one above. Taking points back is free." },
      { h: '🐾 Mon weapons', t: "Your survivalmons teach you their weapons: Leafkit's leaves, Voltowl's lightning, Drakling's breath and 11 more, one for every basic mon. They come on your level-up cards, up to 4 a run, each up to Lv 10. Weapon points from your team (more for evolved and starred mons) decide how hard they hit." },
      { h: '🫐 New team cards', t: "Attack type cards now make the attacks of that type stronger, up to 10 of each a run: Projectile more damage, Area a little damage and a much bigger area, Charge damage and faster rolls, Chain damage and jumps by turns, Support stronger blessings and slows. A new Passive skills card makes every survivalmon's passive skills stronger." },
      { h: '📊 New stats for everyone', t: "Heroes and survivalmons now have their own Attack speed, Crit chance with a top, Crit damage and Armor, and monsters have Armor too. The Training Hall, gear and the Spirit Shrine were rebuilt around them, and the Stats screen shows it all." },
      { h: '🎖️ Played before 1.34?', t: "Your heroes start at the Ranger Rank your progress earned: every gate won and every Infiniwild Depth counts, up to Rank 100. Open 📋 Menu → 🌳 Skill tree and spend your points. A hero you unlock later starts at that Rank too." },
      { h: '🎲 Rerolls', t: "Rerolls are free now, but each run has 3 for hero cards (level-ups and chests) and 3 for team cards (the berry bar and a boss's skill up). Then no more. Lucky Draw in a skill tree adds hero card rerolls." },
      { h: '🃏 Cards make you stronger', t: "Every Achievement card now gives your hero and your whole team +0.15% Attack and Max HP, and every Collection card frame +0.03% (a Rainbow card +0.15%). The binder shows what yours give, and the Stats screen lists it as Cards." },
      'Chain lightning from your survivalmons hits 38% harder, and each jump loses 10% instead of 15%',
      'Charge survivalmons now protect you: monsters that come close to one go for it instead of you (not bosses)',
    ],
  },
  {
    v: '1.33', date: '9 Dec 2026',
    notes: [
      { h: "🥚 Breeds hatch at their parents' level", t: "A bred egg no longer hatches at Lv 1. It hatches at its parents' average level, up to Lv 25: two Lv 10 parents make a Lv 10 breed, and two Lv 65 parents make a Lv 25 one. The Hatchery shows the level before you breed." },
    ],
  },
  {
    v: '1.32', date: '9 Dec 2026',
    notes: [
      { h: "⚔️ A stronger hero: the danger bonus", t: "Past the first gates your survivalmons used to do almost all the damage. Now your hero's weapons grow with the danger: from the East Gate Lv 2 on, the tougher the monsters, the harder your hero hits (×3 at the West Gate Lv 2, ×56 at Lv 4, and more every Depth in Infiniwild). Attack from the Training Hall, gear levels and Mythic sets multiply on top, so your hero is worth building up all game long. Weapon cards show the real damage, like Damage 1,240 → 1,650, and the Stats screen shows the danger bonus." },
      { h: "🌌 Infiniwild: a fresh start every run", t: "When you fall in Infiniwild, the run's build is gone: every run starts at hero Lv 1 and weapon Lv 1. Everything you found stays. You can start at any Depth from 1 to one past your record, with « and » to jump to either end. Start deep to save time, or start at Depth 1 to grow first." },
      { h: "Hero levels top out at Lv 80", t: "Up to Lv 70 nothing changes. From Lv 70 each level needs 1.6 times the EXP of the one before, so Lv 80 takes a long Infiniwild run. At Lv 80 the bar says MAX, and every full bar after that heals you a quarter of your Max HP." },
      "The Hall of Fame's Best Depth board counts only the deepest Depth whose boss you beat, not how long it took.",
      "Fixed: since 1.30 a Hearthvale Pack couldn't be opened (bought, free or as a prize), and day 2 of the login calendar couldn't be claimed.",
    ],
  },
  {
    v: '1.31', date: '9 Dec 2026',
    notes: [
      { h: "🥚 Every egg hatches at once", t: "An egg now hatches the moment you get it: from bosses, chests, altars and houses, goals, missions, daily gifts, Tower Defense and the Skyfall counter. In a run the new survivalmon joins your team right there if there's room (or waits at the Ranch), and the run summary lists it under Hatched. No more full nests, and no egg turns into coins." },
      { h: "More nests for breeding", t: "The Hatchery's nests are only for the eggs you breed now, and upgrading it gives more of them: 3 nests at Lv 1, 4 at Lv 2, 5 at Lv 4 and 6 at Lv 5." },
      "Eggs that were still waiting in a nest (found or bought ones) hatch the next time you come home.",
    ],
  },
  {
    v: '1.30', date: '9 Dec 2026',
    notes: [
      { h: "🎁 Rewards: come back every day", t: "The new 📋 Menu at the top of town holds Rewards, Goals, Stats, the Guide and What's new in one list, and glows when a prize is waiting. Each day you open the game you claim the next day of a 28-day login calendar: Skyfall Shards, card packs, stones, eggs and Starseeds, with Legendary gear on days 7, 14 and 21 and a Mythic piece on day 28. Missing a day loses nothing: the calendar waits for you.", icons: ['shard'] },
      { h: "Daily and weekly missions", t: "3 missions every day and 5 bigger ones every week, like defeating bosses, opening chests or catching survivalmons. Each pays Skyfall Shards. Claim all the daily ones for 2 Hearthvale Packs, and all the weekly ones for a Legendary gear piece." },
      { h: "Big gifts", t: "One-time prizes for big moments: winning every gate at each level, a survivalmon at Lv 50, 70 and 100, filling the Survilection and the binder, and the Depth 10, 25, 50 and 100 bosses in Infiniwild. Thousands of Skyfall Shards and Legendary and Mythic gear. What you already did counts: check the Big gifts tab!" },
      { h: "📊 Stats: see how strong you are", t: "Stats in the 📋 Menu (also in the town menu, and a Stats tab in the pause menu) shows every stat of your hero and team, and where each one comes from: Training Hall, Spirit Shrine, gear, set bonuses and more. Each survivalmon in your team shows its HP, Attack, Speed, Defense, Crit and Power. ▲ and ▼ show what changed since you last looked." },
      { h: "If you equip it", t: "In the Workshop, a piece or a set you don't have on shows how your Power and stats would change before you equip it, so you can pick the best gear." },
      "Fixed: set bonuses for more coins, materials or wild survivalmons (like Treasure Hunter, Harvest and Pip's boost) were shown but did nothing. They work now.",
      { h: "Rarer cards and Mythic gear", t: "A Hearthvale Pack costs 50,000 coins and a Premium Pack 100 Skyfall Shards. Frames need more copies: Silver 3, Gold 8, Holo 20 and Rainbow 50. Every card keeps the frame it had. Night Lords leave Mythic gear from Depth 15 on, more rarely, and one piece a run at most." },
    ],
  },
  {
    v: '1.29', date: '9 Dec 2026',
    notes: [
      'Fixed the Starfall Tower: its door could not be reached. The path now runs round the tower to its door, so you can walk in to Keeper Vesper and the portal.',
    ],
  },
  {
    v: '1.28', date: '9 Dec 2026',
    notes: [
      { h: 'Open 10, 50 or 100 card packs at once', t: 'The Merchant\'s Card packs tab has ×1, ×10, ×50 and ×100 buttons for each pack. Open many and you see everything in one grid: each card once as a small picture, the rarest first, with ×2, ×3... for copies, NEW on new cards and ▲ where a frame went up. Tap a card to see what it is. The stamps the packs made are counted under the grid.' },
      { h: 'Buy ×5 or ×10', t: 'The Training Hall, the Spirit Shrine, the Workshop (gear levels and tools) and the Merchant\'s goods have ×1 ×5 ×10 at the top. Pick one and every buy button there buys that many at once, as many as you can pay for, and says what they cost all together.' },
    ],
  },
  {
    v: '1.27', date: '9 Dec 2026',
    notes: [
      { h: 'A tidier run summary', t: 'The end of a run is easier to read: smaller pictures, more numbers (bosses, elites, coins a minute, chests...) and a neat table of what everyone did. Every gear piece you got is shown, with New, BP (a blueprint) or a star, next to the stones, eggs and survivalmons you found.' },
      { h: 'What you have, and what the run added', t: 'Coins, Spirit, Skyfall Shards and materials show what you have now, with what this run added in green, like 1.09M (+1.07M).' },
      { h: 'This run, in the pause menu', t: 'The pause menu has two tabs: This run shows the same summary while the run goes on, and Hero & team your weapons, team and stats.' },
    ],
  },
  {
    v: '1.26', date: '9 Dec 2026',
    notes: [
      { h: 'The gates go round in a circle', t: 'The gates now open one after another in a circle round Hearthvale: North, East, South, West, then North again a level up (North Lv 2, East Lv 2, ...), all the way to West Lv 4. Win the newest gate to open the next one. Every gate level you have already won stays open to play again.' },
      { h: 'A map of the gates', t: 'On the team screen, tap the little map to see all 16 gate levels on one road that spirals out from Hearthvale: the ones you won, the next one, and the ones still locked. Tap a gate you have opened to pick it.' },
      'The East Gate is the second gate now and the South Gate the third, so Lyra is found before Bram.',
    ],
  },
  {
    v: '1.25', date: '9 Dec 2026',
    notes: [
      { h: 'A quicker road to Hearthvale', t: 'The first run is half as long. An arrow shows the way to town, and fewer ink blobs come up the road ahead, so you can always get through.' },
      { h: 'Every run is a full run', t: 'Run time is gone from the Training Hall. Every run lasts 8:00 from the very first one, with all its bosses and the Night Lord at the end. The coins you spent on Run time come back to you.' },
      { h: 'Upgrades with no top', t: 'At Training Hall Lv 5, Max HP, Attack and Armor have no top level any more, and the same goes for Team damage and Team HP at Spirit Shrine Lv 5. Past the old top, each level adds a little less and costs only a little more, so your coins and Spirit always have a use.' },
      { h: 'Tougher Lv 3 and Lv 4 gates', t: 'From the North Gate Lv 3 on, monsters have much more health and hit harder: at West Gate Lv 4 they have about three times the health they had. Bring a team of evolved survivalmons. Infiniwild starts tougher too, and each Depth now adds 17% health and 9% damage.' },
      { h: 'Gear up to Lv 100', t: 'At Workshop Lv 5 gear pieces go up to level 100 instead of 50. Each kind of piece now takes its own two materials (a helmet takes stone and iron, gloves wood and clay...), so a full set needs all four. Past level 50 a level takes a lot more of them: the wood, stone, clay and iron you have piled up finally have a use. To gather more, the Woodcutter axe, Mining pickaxe and Clay spade now go up to level 20 at Workshop Lv 5 (+300%).' },
      { h: 'Gear for the heroes you have', t: '7 in 10 gear pieces are for the hero you play. The rest are for your other heroes, and never for one you don\'t have yet.' },
      'Treasure chests left on the ground are opened for you when a run ends.',
      'Merchant goods cost more past every gate (runs there pay much more too), and you can use up to 3 of each kind in one run.',
      'If a gate beats you again and again, Moss has a tip for you.',
      'Training Hall goals about Run time ask for other upgrades now. Ones you already claimed stay claimed.',
      'The gloves\' Attack speed now shows what it really adds.',
    ],
  },
  {
    v: '1.24', date: '7 Dec 2026',
    notes: [
      { h: 'The Guide', t: 'Everything about the game in one book: runs, your hero, weapons and evolves, survivalmon levels and EXP, eggs and hatching, breeding, evolving, stars, buildings, every currency, gates and difficulty, gear, Infiniwild, cards, Tower Defense and the Hall of Fame. Tap 📖 Guide in town (next to Goals), on the title screen or in the pause menu, and search it for any word.' },
      { h: 'The Starfall Tower', t: 'The night the star fell, a piece of it hit a tower past the Ranch. Keeper Vesper sealed the door, and the shard in its roof still glows. Win every gate at Lv 4 and you find out why: it beats with the heart of the Scar. The tower opens, and its portal takes you into Infiniwild. Pick the Depth to start at and step through. The gate guards now only take you through the gates.' },
      'Fixed the movement stick: on some phones, after lots of dashes, it could get stuck walking one way and stop answering for the rest of the run.',
      'Some tips and townsfolk lines gave old or wrong information. They are fixed.',
    ],
  },
  {
    v: '1.23', date: '7 Dec 2026',
    notes: [
      { h: 'Infiniwild', t: 'Win every gate at Lv 4 and the road to the Scar opens: a run that never ends, where the monsters grow a Depth stronger every 2 minutes. Each Depth ends with its boss, and every 5th Depth with a Night Lord. Beat a Depth\'s boss and your build is saved, so next time you can start at the next Depth with it, plus today\'s gear. Pick it on the team screen.' },
      { h: 'Past Lv 70', t: 'Bosses in the Scar drop Starseeds. At the Ranch, Starseeds take a Lv 70 survivalmon up to Lv 100. At Lv 100 its tile turns gold, and so does the Master achievement card of its kind.' },
      { h: 'Mythic gear', t: 'Two new sets for every hero, made from the fallen star. Only Night Lords in the Scar leave Mythic pieces, from Depth 10 on. All 6 pieces charge every 4th attack with 4 times the damage. Once every Legendary card is Rainbow, 10 Legendary stamps buy a Mythic piece too.' },
      { h: 'A new Hall of Fame', t: 'Five boards: Strongest player (your hero and team as a run starts), Best Depth, Strongest mon, Survilection and Cards. The top 3 of each board stand on a podium with their hero and survivalmons.' },
      { h: 'Card stamps', t: 'A copy of a Collection card that is already Rainbow now becomes a stamp of its rarity, instead of coins. 5 stamps make a copy of any card of that rarity you have: tap the card in the binder, then Use stamps. Save them up to take a new card straight to Rainbow, or trade 10 stamps for 1 of the next rarity.' },
      'The binder calls its first part Achievement cards now.',
    ],
  },
  {
    v: '1.22', date: '7 Dec 2026',
    notes: [
      { h: 'Evolve when you want', t: 'A survivalmon that can evolve no longer stops your run to ask. When a run ends, you are asked once, back in town. Tap Not now and it stays as it is for good, so you can raise it all the way to Lv 70 in this form. You can evolve it any time from its page at the Ranch.' },
      { h: 'A Legendary for every win', t: 'From the North Gate Lv 2 on, the Night Lord always leaves a Legendary piece, and the bosses before him have a small chance of one too. It is still a random piece of your hero\'s Legendary set, and one you already have becomes a blueprint.' },
      { h: 'Nothing left behind', t: 'When a run ends, the gear, coins, evolution stones, Skyfall Shards, eggs and berries still on the ground are picked up for you, even if you fell or left the run. The run summary says what was picked up.' },
    ],
  },
  {
    v: '1.21', date: '6 Dec 2026',
    notes: [
      { h: 'Easier gear', t: 'In the Workshop, all your gear now sits beside your hero, sorted by set. Drag a piece onto your hero to equip it, or tap Equip set to equip every piece of a set you have at once. Tap a piece to level it up, or a set\'s name to read its bonuses.' },
      { h: 'Tidier menus', t: 'Every menu and pop-up now closes with an ✕ in its top-right corner, and the ✕ stays there while you scroll.' },
      { h: 'New upgrade cards', t: 'Upgrade cards have a new look. A strip on top shows who the upgrade is for: your hero, your team, a survivalmon or your weapon. The color of the card shows how rare it is, and the change is drawn as an arrow, like Attack 175% → 181% (+6%). Weapon cards say what each level adds, like Arrows in each rain 8 → 12. The pause menu, the Training Hall and your gear use the same stat names.' },
      { h: 'More room on screen', t: 'Text across the whole game is a little smaller, and windows are only as big as what is in them. Goals take one line each, and the pause menu shows your whole team with your stats beside it.' },
      { h: 'Less scrolling', t: 'On the Watchtower, all the basic mons fit on one screen as small tiles. Tap one to pick it and see what it does. The Clinic, Hatchery and Shrine are smaller too.' },
      'The first egg pick shows all five eggs in one row.',
      'Level-up cards and the pause menu now fit on small phone screens.',
    ],
  },
  {
    v: '1.20', date: '5 Dec 2026',
    notes: [
      { h: 'Pick your gate and level', t: "Once you've beaten all four gates at Lv 1, each gate has its own levels. On the team screen, choose which gate and which level to take on. Win a gate's newest level and its next one opens." },
      { h: 'A new card binder', t: 'The binder has two parts now: Medal cards and Collection cards. Each page holds 25 cards, shown as the real cards. Tap one to see it big.' },
      'The Survidex has a new name: it is the Survilection now. Everything in it is right where it was.',
      'When you open a card pack, the shop no longer shows through behind your cards.',
    ],
  },
  {
    v: '1.19', date: '5 Dec 2026',
    notes: [
      { h: 'Opening card packs', t: "The packs have new art. When you open one, each card turns over into the real card, with a glow in its rarity's colour, from grey for Common to gold for Legendary." },
      'Fixed the medal cards: their pictures were zoomed in and off-centre. Now you see the whole picture.',
    ],
  },
  {
    v: '1.18', date: '5 Dec 2026',
    notes: [
      { h: 'Medal cards', t: "Every medal a basic mon wins now comes with a trading card: 84 cards, each with its own scene and art style. Each one shows your own record, like the tallest one you've had." },
      { h: 'Card packs', t: "Mags now sells card packs: a Hearthvale Pack for coins and a Premium Pack for Skyfall Shards, with better odds. They hold 100 Collection cards: groups of survivalmons, whole type families, Hearthvale's people and buildings, places, monsters and the story, from Common to Legendary. They give no stats, they're just for collecting. Copies of a card raise its frame from Bronze to Silver, Gold, Holo and Rainbow. Your first pack is free!" },
      { h: 'The Card Binder', t: "All your cards live in a binder in the Survilection. Turn its pages, and show only the cards you own, the ones you're missing or the new ones. Sort them by number, rarity, newest or level, and filter by set, tier or mon." },
      'A new app icon: Emberpup, Leafkit and Puddlit.',
      'If you play the game as an installed app on Android, the back button now pauses the game or closes a menu instead of closing the game.',
    ],
  },
  {
    v: '1.17', date: '29 Nov 2026',
    notes: [
      { h: 'Pick a team that can merge', t: "On the Watchtower page you now see which breeds your chosen 5 can make, the ones you have unlocked and their level 2 and 3 forms, with the locked ones in grey below. Every card also shows how many unlocked breeds that mon is part of, or how many it would add if you swapped it in." },
    ],
  },
  {
    v: '1.16', date: '29 Nov 2026',
    notes: [
      { h: 'See a merge before you make it', t: "In Tower Defense, hold a tower over another one it can merge with and time slows almost to a stop. A card shows what the merge makes: its skill now and after, and its numbers (damage, reach, skill strength), with the ones that go up in gold." },
    ],
  },
  {
    v: '1.15', date: '28 Nov 2026',
    notes: [
      "Tower Defense: level 2 and level 3 breeds you got by evolving in the main game can now be made by merging. Before, only ones you had caught or hatched counted.",
    ],
  },
  {
    v: '1.14', date: '28 Nov 2026',
    notes: [
      { h: 'Tower Defense (beta)', img: 'assets/news/td.png', t: "A new way to play! Once you have 5 different basic mons, Old Marlo opens the Watchtower by the West Gate. Bring 5 basic mons and drag them onto the board beside the road to stop the star's creatures. Don't let 20 of them get through! Every summon costs a few more berries than the last." },
      { h: 'Merge into breeds', t: "Drop one tower on another to merge them into their breed. Then merge two of the same breed into its level 2 form, and two of those into its level 3. Only breeds you have unlocked in the main game can be made, so every breed you raise in the Hatchery helps out here too. Each of the 14 basic mons and all 105 level 1 breeds has its own TD skill." },
      '30 waves on Leafy Meadow, with bosses at waves 10 and 20 and the Night Lord at wave 30. Your run is saved between waves.',
      'Rewards: coins and Spirit for every wave, materials, an evolution stone when you win, and an egg and Skyfall Shards for your first win.',
    ],
  },
  {
    v: '1.13', date: '24 Nov 2026',
    notes: [
      { h: 'A better start', t: "New players now go out for their first hunt right after meeting Granny Wren. The first run lasts 30 seconds, and a wild survivalmon shows up after just 10 seconds, so everyone frees their first one early. Back home, Moss gives you a starter bundle: 500 coins and an egg. The rest of Hearthvale is shown over your next few runs." },
      { h: 'Your first survivalmon is a celebration', t: "When you free your very first wild survivalmon, it flashes, turns back to its own colours, hops with a heart and runs to your side." },
      'Run time now starts at 30 seconds, and its first levels are a little longer.',
    ],
  },
  {
    v: '1.12', date: '23 Nov 2026',
    notes: [
      { h: 'Survivalmons level up faster', t: "Every berry now also gives EXP to each survivalmon on your team, on top of filling the berry bar. And the harder gates pay much more survivalmon EXP: 1.4 times more for each gate, up to 7 times at the far gates. A new level 1 survivalmon now reaches about level 17 in a full run at the East Gate, where it used to reach level 13." },
      'The gate picker now shows how much survivalmon EXP each gate gives.',
    ],
  },
  {
    v: '1.11', date: '22 Nov 2026',
    notes: [
      { h: 'Attacks of their own', img: 'assets/news/new_attacks.png', t: "The four new families no longer borrow the older survivalmons' attacks. They have 102 new effects: every breed has its own shot, spark, pool or ground ring, and every evolution has its own big move." },
      { h: 'An egg for every new breed', icons: ['egg_light', 'egg_dragon', 'egg_mind', 'egg_cosmic', 'egg_raingleam', 'egg_frostwhelp', 'egg_riddlekit', 'egg_rockit'], t: "Each of the 50 new breeds now hatches from its own egg, and the Light, Dragon, Mind and Cosmic eggs were redrawn." },
      { h: 'Redrawn survivalmons', t: "Darkmatter, Xenowyrm and Cosmodragon were redrawn as proper final forms. Cinderdrake, Blazewyrm, Emberlord and Sproutdrake grew horns, Starbud has a tail that matches its coat, and Planetoid has its two moons." },
      "Clearer attack animations for Starpaw, Sagedrake, Singulynx, Zodiarch, Faedragon and Twilynx. Glorihorn keeps its halo, and Lumolith's beams stay on while it walks.",
    ],
  },
  {
    v: '1.10', date: '22 Nov 2026',
    notes: [
      { h: 'Four new survivalmons, four new types', img: 'assets/news/new_four.png', t: "Meet Lumilamb (Light), Drakling (Dragon), Psylotl (Mind) and Cometail (Cosmic). They live in the wild and hatch from eggs like the other species: Lumilamb in the Leafy Meadow, Drakling in the Ember Fields, Psylotl in the Blossom Glades and Cometail in the Windy Highlands." },
      { h: '154 new survivalmons to find', t: "Each of the four breeds with every other species, and every new breed evolves twice. That is 50 new breeds and 100 new evolutions. The Survilection now holds 329 survivalmons." },
      { h: 'New ways to fight', t: "Lumilamb is the first Support species: every few seconds it heals you and the team, and everyone hits a little harder for a while. Drakling's roar hurts every foe around it and throws them back. Psylotl's thought jumps between foes and dazes them. Cometail drops a star that leaves stardust on the ground, and foes in it are hurt and slowed." },
      { h: 'Four new evolution stones', icons: ['stone_light', 'stone_dragon', 'stone_mind', 'stone_cosmic'], t: "The Sun Stone, Dragon Stone, Dream Stone and Comet Stone evolve the new breeds. They drop the same way as the other stones." },
      'More to earn: the Collector, Every species, Breeder, Evolver and Final forms achievements each have one more tier for the bigger Survilection.',
      { h: 'Animation fixes', t: "Scaldfrog, Zapgill, Lotusage and Blossomwisp no longer walk backwards. 13 survivalmons whose attack or faint was cut off at the edges were redrawn, and Eclipsar's sun ring no longer flickers." },
    ],
  },
  {
    v: '1.09', date: '21 Nov 2026',
    notes: [
      { h: 'Join the Survivalmon community', t: "The game now has a Discord server for updates, your ideas and bug reports. Tap Community on the title screen or in the town menu to join." },
      "Found a bug? The town menu has a Copy bug info button. It copies the game's version and your device, ready to paste into your report. It holds nothing about who you are.",
    ],
  },
  {
    v: '1.08', date: '21 Nov 2026',
    gift: { until: '2026-12-05', coins: 2000, shards: 100, gear: 'e' }, // (the player's choice, Nov 21)
    notes: [
      { h: 'The big gear update', img: 'assets/news/gear_heroes.png', t: "Gear has been rebuilt from the ground up. Every hero now has 6 sets: 3 Regular, 2 Epic and 1 Legendary. That is 30 sets and 180 pieces, and every piece has its own name and its own picture. Every piece you already found is still yours." },
      { h: 'Epic and Legendary gear', icons: ['gear_ranger_main', 'gear_gale_main', 'gear_prospector_main', 'gear_hawkeye_main', 'gear_nightstalker_main', 'gear_skyfall_main'], t: "Epic pieces are stronger than Regular ones. They start dropping past the South Gate, a little more often with every gate. Legendary pieces are the strongest. In runs only a Night Lord leaves one, from the East Gate on, and more often at harder gates. A full Legendary set also charges every 5th attack with 3 times the damage, each in its own way: a falling star, scorched ground, a quake, a burst of sparks or a roar." },
      { h: 'Every set plays its own way', t: "Equip 2, 4 or 6 pieces of a set to turn on its effects, and no two sets do the same thing. A few of them: the Gale set's dash blows foes away, the Sabertooth boomerang makes foes bleed, the Bulwark shield blocks a hit every 10 seconds, the Stormcaller wand calls lightning, and the Tinkerer sets down a turret that shoots for you." },
      { h: 'Set weapons and outfits', t: "Every set has its own weapon. Your six sets hold six kinds of bow, and each one shoots its own kind of arrow. Equip all 6 pieces of one set and your hero changes into that set's outfit, in town and in runs." },
      { h: 'A new Workshop', img: 'assets/news/workshop.jpg', t: "Your hero stands in the middle with the six gear slots around them. Tap a slot to see every piece that exists for it, and tap a piece to equip it or level it up. Under your hero, Active bonuses adds up everything you have equipped, whatever mix of sets it is. A level now belongs to the piece itself: every piece you had keeps the level its slot was at." },
      { h: 'Blueprints and stars', t: "A gear piece you already have can drop again, and it comes as a blueprint of that piece. 5 blueprints give the piece its first star, and each star after that takes one more: 6, 7, 8, then 9. Every star makes the piece's own stat 10% stronger, up to 5 stars. A piece that already has 5 stars turns into materials when it drops again: the higher its tier, the more." },
      { h: 'The Skyfall counter: lower prices, breed eggs and gear', t: "Eggs cost far fewer Skyfall Shards now: a Mystery Egg is 20, an egg of the day's species 40, a Bright Egg 60 and a Star Egg 120. Three breed eggs are new: a random breed for 500, a random breed with a skill of A or better for 800, and the day's breed with every skill at least A for 1,000. The counter also sells gear for the hero you play: a random Regular piece for 40, Epic for 100, Legendary for 400, and the day's Legendary piece for 800." },
      { h: 'Gear drops you can spot', img: 'assets/news/drops.png', t: "Gear on the ground shines with a beam of light: pale blue for Regular, purple for Epic, gold for Legendary." },
      'Rewards grow with every gate: each gate pays 1.6 times the coins, 1.5 times the Spirit and 1.3 times the materials of the gate before it. The flat coin boost from 1.07 is gone, so the North Gate pays what it did before.',
    ],
  },
  {
    v: '1.07', date: '21 Nov 2026',
    notes: [
      { h: 'More gold', t: 'Defeated monsters pay 75% more coins, and Coin gain in the Training Hall now goes up to level 30 (as far as your Training Hall allows).' },
      'Your survivalmons hit 4% harder.',
      'The Hatchery now says what every skill does: on each parent, and in the Combine preview. The i on a parent opens its full page.',
      'Fixed level-up cards covering the scene where you find a friend after beating a Night Lord, which could lock the screen.',
      'Fixed the DASH button in town showing a leftover cooldown from your last run.',
    ],
  },
  {
    v: '1.06', date: '20 Nov 2026',
    notes: [
      { h: 'Hall of Fame', t: "A trophy castle has risen past the Workshop! Inside, among golden statues, Champion Brann ranks everyone who plays: the furthest gate, the best run, the biggest Survilection, Night Lord wins and the strongest survivalmon (tap one to see its stats). The board shows your game name and best results; you can hide yourself there." },
    ],
  },
  {
    v: '1.05', date: '20 Nov 2026',
    notes: [
      'Fixed a bug that could erase your progress if you switched away from the game while it was still loading. Sorry to anyone who lost their save!',
    ],
  },
  {
    v: '1.04', date: '20 Nov 2026',
    notes: [
      'Fixed the screen zooming in on iPhone when you double-tap, pinch or open a dropdown, and getting stuck that way.',
    ],
  },
  {
    v: '1.03', date: '20 Nov 2026',
    notes: [
      "On iPhone, a Full screen button (title screen and town menu) shows how to add the game to your Home Screen, where it plays without Safari's bars.",
    ],
  },
  {
    v: '1.02', date: '20 Nov 2026',
    notes: [
      'Fixed the game getting stuck while loading on iPhones.',
      'The game uses much less memory while it loads.',
    ],
  },
  {
    v: '1.01', date: '20 Nov 2026',
    notes: [
      { h: 'Play stats', t: 'The game now shares anonymous play stats: how far players get and how runs go, with no names and nothing from your saves. They help make Survivalmon better. You can turn them off any time in the town menu (📊 Share play stats).' },
    ],
  },
];

// The version that's running (index.html sets it)
export const gameVersion = () => globalThis.SURVIVALMON_VERSION || CHANGELOG[0]?.v || '1.0';

// '0.9' < '0.72' < '0.100': compared number by number, not as decimals
export function verCmp(a, b) {
  const A = String(a || 0).split('.').map(Number), B = String(b || 0).split('.').map(Number);
  for (let i = 0; i < Math.max(A.length, B.length); i++) {
    const d = (A[i] || 0) - (B[i] || 0);
    if (d) return d;
  }
  return 0;
}

// A gift that comes with an update: an entry's `gift`, which every save can claim once on the What's
// new page (Meta.claimGift): { until: 'YYYY-MM-DD' (the last day to claim it; none: no end), coins,
// shards, spirit, mats: { wood, stone, clay, iron }, gear: 'r' | 'e' | 'l' (one random piece of that
// tier for the hero the player plays) }.
export const giftOpen = (e, now = Date.now()) => !!e?.gift && verCmp(e.v, gameVersion()) <= 0 && (!e.gift.until || now <= Date.parse(`${e.gift.until}T23:59:59`));
const TIER_NAME = { r: 'Regular', e: 'Epic', l: 'Legendary' };
export function giftText(G) {
  const mats = Object.entries(G.mats || {}).map(([k, n]) => `${n} ${k}`);
  return [G.coins && `${G.coins} coins`, G.shards && `${G.shards} Skyfall Shards`, G.spirit && `${G.spirit} Spirit`, ...mats, G.gear && `1 ${TIER_NAME[G.gear]} gear piece for your hero`].filter(Boolean).join(' · ');
}

// The updates this player hasn't read yet (newer than the last version they saw, up to the running one)
export const unseenUpdates = (seen) => (seen ? CHANGELOG.filter((e) => verCmp(e.v, seen) > 0 && verCmp(e.v, gameVersion()) <= 0) : []);

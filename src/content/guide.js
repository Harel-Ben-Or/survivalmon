// The beginner's guide: Moss (the village's creature fan) explains each thing the first time a new
// player meets it, in a small talk box (systems: Meta.data.guide, ui: guide_ui.js). Every tip shows
// once; the box has Skip and "Turn off tips", and the town menu / pause screen turn the guide back on.
// Saves from before the guide (anyone who has finished a run) start with it off.
//
// A tip is a list of pages; a page is a line, or { t, focus } where focus is a CSS selector to light up
// while that page shows (the box moves to the top when the thing is low on the screen).
// Words in braces change with the controls: {Move}/{move}, {Act}/{act}, {Dash}/{dash}, {bag}; {name}
// is the player's name.

import { T } from '../core/lang.js';
export const GUIDE = { npc: 'moss', name: 'Moss', role: 'Your guide' };

const WORDS = {
  touch: { move: 'drag on the left side of the screen', act: 'tap !', dash: 'tap DASH', bag: 'the bag button under the map' },
  keys: { move: 'use WASD, the arrow keys or hold the left mouse button', act: 'press E', dash: 'press Space', bag: 'B or the bag button under the map' },
};
const cap = (s) => s[0].toUpperCase() + s.slice(1);
export function guideText(s, touch, name) {
  const w = WORDS[touch ? 'touch' : 'keys'], up = touch && document.body.classList.contains('upright');
  return s.replace(/\{(\w+)\}/g, (m, k) => {
    if (k === 'name') return name;
    const v = T(up && k.toLowerCase() === 'move' ? 'drag your thumb on the screen' : w[k.toLowerCase()]); // (1.83)
    return v ? (k[0] === k[0].toUpperCase() ? cap(v) : v) : m;
  });
}

export const TIPS = {
  // ---------------------------------------------------------------- the wild
  run_start: [
    'Run! Those ink blobs crawled out of the star, and they are after you. {Move} to run: your bow fires all by itself.',
    { t: 'Follow the arrow down the road to Hearthvale: the top of the screen shows how far it still is. Your egg is warm, and it will hatch on the way.', focus: '.hud-strip .timer' },
  ],
  // (1.77) the same moment for a player whose game begins with the first fight (world/first_fight.js)
  fight_start: [
    'Ink blobs crawled out of the star, and they are after you! {Move} to keep away: your bow fires all by itself.',
    { t: 'Hold out until the clock runs down. Your egg is warm: it is about to hatch!', focus: '.hud-strip .timer' },
  ],
  levelup: [
    'Level up! The blue gems are EXP, and a full bar lets you pick one card. Each card shows the stat now and after.',
    'Sometimes one card trains your weapon. At weapon level 3 it says "Evolve the weapon": take it to choose how your weapon changes!',
  ],
  teambar: [
    { t: "Berries! They fill the thin teal line under your EXP bar: that is your team's berry bar.", focus: '.teambar' },
    'When it fills up, your survivalmons get an upgrade card. Every berry also gives each of them EXP. Berries drop from monsters and berry bushes.',
  ],
  evolve: [
    'Your weapon evolves! Pick one of the two. Each choice changes what the next evolve offers.',
    'At weapon level 12 you choose an element. Three of the five (fire, ice, poison, lightning, light) are offered. It works on every hit.',
  ],
  house_card: ['A chest in a building! Move speed, pickup range and EXP gain only come from chests like this one.'],
  house: ["A house! {Act} at the door to step inside. The clock stops in there, so take your time."],
  house_in: ['Walk up to shelves, crates and chests and {act} to search them: coins, berries, materials, eggs and more. Leave through the door.'],
  gather: ['Stay near a mine for a moment to gather it: the badge above it shows what it gives (wood, stone, clay or iron). No need to stand still. Tap the small map to make it bigger and see where every mine is. Buildings in town are upgraded with materials.'],
  mines142: ['New look! Mines glow in their material\'s colour and have a badge above them, so you can find them in a fight. Tap the small map to make it bigger: every mine shows there with its material.'],
  egg: ['An egg! It hatched on the spot. The new survivalmon joins your team if there is room, or waits for you at the Ranch.'],
  wild: [
    'A survivalmon, turned strange by the star! Follow the arrow at the edge of the screen.',
    'Beat it and it is freed: it runs to your Ranch in town. Dark creatures never join, only survivalmons.',
  ],
  caught: [
    'You freed it! It joins your team if there is room, or waits at the Ranch.',
    'See the letters on its card? Every skill has a grade from D up to S. Better grades hit harder.',
  ],
  faint: ['Oh no, it fainted! It sits out the rest of this run, unless a Revive Feather or the Team heal card wakes it up. Doc Poppy at the Clinic in town can heal it.'],
  lowhp: ["You're hurt! Your health doesn't come back by itself: red hearts, berries and Regen cards heal you. Keep moving!"],
  boss: [
    { t: 'A boss! Its health is the bar at the top. Keep moving and let your weapon and team wear it down.', focus: '.bossbar' },
    'Beat it and you can pick one of three cards: a new treasure chest, a better one, or a stronger skill.',
  ],
  // (1.72) treasure chests and artifacts
  bosspick: [
    'You beat a boss, so pick one of three cards. Roll gives you a new treasure chest. Upgrade tries to make your best chest better, and it never breaks.',
    'Skill up raises one skill of a survivalmon a grade for the rest of this run: D, C, B, A, then S. Stronger now, or better prizes later? You choose!',
  ],
  chest: [{ t: 'A treasure chest! You carry it with you, and it opens after the run. This counter shows how many you have. You keep them all, even if you fall.', focus: '.ch-chip' }],
  buried: ['You dug up the buried chest! Your Torn Map marks a new spot in every run.'],
  chestroom: ['Time to open your chests! A better chest holds more, and Silver chests or better can hold an artifact. Tap Later to leave them in the Treasure Vault.'],
  artslot: [{ t: 'This is your artifact slot. An artifact changes how your runs work, with any hero and any team. Tap it to equip another one.', focus: '.ch-go .ch-s' }],
  shopchests: [{ t: 'Mags sells treasure chests too, for a lot of Skyfall Shards! They come from another land every day, and each land has an artifact that only its own chests hold.', focus: '.u5-og' }],
  fl_vault: ["The Treasure Vault is open, {name}! Your artifacts stand on its shelves, and chests you didn't open yet wait there. Follow the arrow!"],
  b_vault: [
    { t: "Every artifact you find stands here. The dark ones are still out there, in a chest somewhere.", focus: '.ch-sh' },
    { t: 'Equip the ones you like. Finding the same one again raises its level, up to Lv 5.', focus: '.u5-pn' },
  ],
  sunset: ["The sun is setting. The Blight grows stronger in the dark, and night creatures come out. They hate light: stay close to your lantern's glow."],
  swarm: ['A swarm of dark creatures! They come in a pack from one side. Keep moving and let them bunch up.'],
  gear: ['Gear for your hero! Tamsin at the Workshop in town levels it up. Every set has its own effects: equip 2, 4 or 6 pieces of one set to turn them on. Purple is Epic gear, gold is Legendary. From the North Gate Lv 2 on, the Night Lord\'s chest always holds a Legendary piece.'],
  blueprint: ['A blueprint! A gear piece you already have comes as a blueprint of it. Blueprints add stars to that piece (5 for the first star, then 6, 7, 8 and 9), and each star makes it 10% stronger, up to 5 stars. After that it turns into materials. Tamsin keeps count at the Workshop.'],
  // (1.25) in town, after 3 losses in a row at the same Lv 2+ gate with no evolved survivalmon on the team
  // (the balance bots that never evolved lost the Lv 2-4 gates 10 to 25 times; Game.endRun, town_ui)
  evonudge: ["Three tries at this gate and no luck, {name}? Nobody on your team has evolved yet. Breeds evolve at Lv 30 and Lv 55 with a stone of their type, and every evolve makes them much stronger. Breed two survivalmons at the Hatchery, raise the breed in your team, and evolve it after a run."],
  stone: ['An evolution stone! Breeds evolve at Lv 30 and Lv 55 with a stone of their type. It waits at your Ranch. When a run ends, you are asked once about each survivalmon that can evolve, or evolve it yourself from its page at the Ranch.'],
  bag: [{ t: 'You have items in your bag! Open it with {bag} and tap one to use it. The run waits while the bag is open.', focus: '.bag-btn' }],
  shard: ["A Skyfall Shard! They're rare. Spend them at Mags' Merchant (on gear, eggs, Premium Packs and materials), or to finish building upgrades right away."],
  end: [
    { t: 'Back home! Everything you picked up comes with you, even if you fell: coins, Spirit Drops and the materials you gathered. Each shows what you have now, and in green what this run added. Spend them in town and go again.', focus: '.rr-wallet' },
  ],
  news: [{ t: "The game was updated! Tap ⚙️ up here: What's new is under the version number, and All updates shows every note.", focus: '.t-set' }],
  meter: [{ t: 'Here is what everyone did this run: the damage they dealt, the damage they took and the healing they gave. The bar shows who dealt the most damage.', focus: '.rr-team' }],
  monpool: [{ t: 'Every monster your survivalmons defeat earns them EXP. At the end of a run it is shared evenly by the whole team, so a helper grows too.', focus: '.rr-pool' }],

  // ---------------------------------------------------------------- town
  // (1.65) a new player's way through the town (ui/flow_ui.js): one line on arriving, then one place at a time
  town: ["Hearthvale is home now, {name}! But see the wild first: Ollie at the North Gate lets you out. Just follow the arrow."],
  bundle: [
    "You made it back, {name}! Here's a starter bundle from me: 500 coins and an egg.",
    "The egg hatches right away, so let's see what's inside! Then spend the coins at Coach Hale's Training Hall: follow the arrow.",
  ],
  fl_clinic: ['Someone got hurt out there. Doc Poppy at the Clinic heals them, and your first heal is free! Go there after the Training Hall.'],
  fl_tree: [{ t: "Stronger already! And this is your Skill tree, {name}. Hero levels you reach in a run earn Ranger EXP, and every Ranger Rank gives a point to spend here. Tap your hero to open it.", focus: '.th5-rail button:nth-child(2)' }],
  fl_breed: ["You have enough survivalmons to breed, {name}! Granny Wren's Hatchery turns two of them into an egg of a new kind. Follow the arrow!"],
  fl_ranch: ["Your first breed! Every survivalmon you own lives at Dell's Ranch. Look at your new one there, and train the ones you leave home. Follow the arrow!"],
  fl_workshop: ["You found gear! Tamsin at the Workshop puts it on your hero and levels it up. Follow the arrow!"],
  fl_shrine: ["You have enough Spirit Drops for your first Spirit Shrine upgrade. Every upgrade there works for all your survivalmons. Follow the arrow!"],
  fl_merchant: ["Have you met Mags? Her stall by the square sells card packs, gear, goods and eggs, and your first card pack is free. Follow the arrow!"],
  fl_dex: ["Quill's Survilection keeps a page for every survivalmon and monster you've met. Your achievements live there too, and they pay Skyfall Shards. Follow the arrow!"],
  fl_book: [
    { t: 'Forgot how something works, {name}? Open 📋 Menu up here and tap 📖 Guide. It explains the whole game, and you can search it.', focus: '.t-menu' },
    { t: 'And 👤 Player, in the same menu, has your things and 📊 Stats: how strong you are, and where every number comes from.', focus: '.t-menu' },
  ],
  fl_win: ["You beat the Night Lord, {name}! The East Gate is open now: tougher monsters, better prizes. And Champion Brann's Hall of Fame shows how you rank. Follow the arrow!"],
  fl_evolve: ["One of your breeds can evolve, {name}! It needs an evolution stone of its type: bosses and wild survivalmons sometimes leave them. Open its card at the Ranch. Follow the arrow!"],
  b_training: [
    { t: "Coach Hale's upgrades make your hero stronger for good. Tap a price to buy one: Max HP keeps you going longer, and Attack makes your survivalmons hit harder too.", focus: '.th5-rows' },
    'Bosses come at 2:00, 4:00 and 6:00 of a run, and the Night Lord at 7:30. Beat the Night Lord to win!',
  ],
  b_hatchery: [
    { t: 'Breed two basic mons (Lv 3 or higher) into an egg of a new kind: pick parent A on the left and parent B on the right. Both parents are used up, so pick well!', focus: '.hb-3' },
    'The egg in the middle always gets its own attack, plus one skill from each parent. The numbers say how likely each one is. It hatches at its parents\' average level, up to Lv 25.',
    { t: 'A bred egg waits in one of these nests and hatches in 10 minutes with the game open: twice as fast while you are on a run, and 4 times slower while the game is closed. Upgrade the Hatchery for more nests (4 at Lv 2, 5 at Lv 4, 6 at Lv 5) and faster hatching.', focus: '.hb-hn' },
  ],
  // (1.45) for players who knew the old Hatchery
  hatch145: [
    { t: 'New look, {name}! Pick parent A on the left and parent B on the right. The egg in the middle shows its own attack and every pair of skills it can get, with the chances. And a breed now always gets 3 skills: if both parents give the same one, it goes up a grade and the egg gets one more.', focus: '.hb-3' },
    { t: 'Bred eggs hatch on a clock now: 10 minutes with the game open, twice as fast while you are on a run, and 4 times slower while the game is closed. So you can breed, play or close the game, and come back to a new survivalmon.', focus: '.hb-hn' },
  ],
  b_ranch: [
    "Dell's Ranch keeps every survivalmon you own. Tap one for its card: evolve it, star it up, train, lock, free or rename it. ‹ › on the card steps through the Ranch in the order you sorted and filtered it.",
    'Ones you leave home can train at a dummy and gain EXP while you are away. Spare copies can be freed for coins of their kind: they buy stars for a survivalmon of that kind, or Basic mon upgrades.',
  ],
  b_clinic: ['Doc Poppy heals survivalmons that got hurt or fainted. Resting through a run heals them slowly for free; healing here is quick.'],
  b_shrine: ["Keeper Sol's Spirit Shrine spends Spirit Drops on upgrades for every survivalmon at once. Research takes time and makes better skill grades more likely."],
  b_hall: [
    "Champion Brann's Hall of Fame ranks everyone who plays on five boards: the strongest player (hero and team), the best Depth, the strongest mon, the biggest Survilection and the best cards. The top 3 stand on the podium.",
    "Your game name shows on the board. Tap Hide me if you'd rather stay off it.",
  ],
  b_survilection: [
    "Quill's Survilection fills in as you meet survivalmons and monsters. Beat a monster to learn how to fight it.",
    'Achievements live here too, and they pay Skyfall Shards. Check in now and then!',
  ],
  b_workshop: [
    { t: 'Tamsin levels up the gear you find in runs. Each hero has their own gear: pick one on the left. Tools are at the bottom.', focus: '.ws5-rail' },
    { t: 'Tap a piece to see it on the right: Equip it, or tap its price to level it up (×5 or ×10 at the top levels it more at once). Equip set equips every piece of that set you have.', focus: '.ws5-sets' },
    'Every set has its own effects: equip 2, 4 or 6 pieces of one set to turn them on, and all 6 to take the set\'s look. Tap a set\'s name to read them. With nothing tapped, the right side adds up your Active bonuses.',
  ],
  b_merchant: [
    { t: 'Mags sells card packs, treasure chests, gear for any of your heroes (whole sets too), goods for your bag in runs, eggs that hatch at once, and materials. Pick one here.', focus: '.u5-rail' },
    { t: 'Tap an offer, choose how many with − and + (hold to count fast), then Buy. A gold button costs coins, a purple one Skyfall Shards, and a green one is free.', focus: '.u5-mp .u5-step, .u5-mp .u5-go' },
    'Goods wait in your bag: use them in a run with {bag}. A bigger stall sells stronger goods.',
  ],
  // (1.42) for players who knew the old Merchant, and the new Bag
  // (1.51) the Training Hall's new look, for players who knew the old page
  // (1.52) the Workshop in the new look, for players who knew the old one
  // (1.54) the last old pages in the new look, for players who knew them
  shrine154: [{ t: "New look, {name}! Attack, Guard, Wild and Research are on the left. Tap a price to buy (×5 or ×10 up top buys more at once), and the right side adds up all the Shrine gives you.", focus: '.th5-rail' }],
  dex154: [{ t: "New look, {name}! Survivalmons, Monsters, Cards and Achievements are on the left. Tap any entry for its card: how many you have and had, your best level, its medals and their cards. Swipe or tap ‹ › to look through them.", focus: '.th5-rail' }],
  fame154: [{ t: "The Hall of Fame has its own page now. Each board is on the left, and the right side shows your place on it.", focus: '.th5-rail' }],
  town154: [{ t: "The town has the black bar now, like every page: everything you have, and ⚡ Power (tap it for your Stats). ⚙️ and 📋 Menu sit at its right end.", focus: '.t5-bar .u5-gb' }],
  clinic154: [{ t: "New look! Tap a survivalmon's price to heal just that one, or Heal everyone on the right. Tap its picture to see it on the right first.", focus: '.cl5-g' }],
  work152: [{ t: "New look, {name}! Your heroes and Tools are on the left now. Tap a piece to see it on the right, then Equip it or tap its price to level it up. With nothing tapped, the right side shows your Active bonuses.", focus: '.ws5-rail' }],
  train151: [{ t: "New look, {name}! Upgrades buy with one tap on their price (×5 or ×10 up top buys more at once), and the right side adds up everything the hall gives you. Each hero's Skill tree is on the left too, under Upgrades.", focus: '.th5-rail' }],
  shop142: [{ t: 'New look! Pick Packs, Chests, Gear, Goods, Eggs or Materials here, tap an offer, choose how many with − and +, then Buy. Card packs you buy wait in 📋 Menu → 👤 Player: open them there, as many as you like at once.', focus: '.u5-rail' }],
  b_bag: [
    { t: 'Your Player page holds everything you own, and your stats. Wallet: coins, Skyfall Shards, Spirit Drops, Starseeds, materials and each basic mon\'s coins. Packs: card packs to open. Goods: things for your runs.', focus: '.u5-rail' },
    'Tap anything to see where it comes from and what it\'s for. To open card packs, pick Packs, choose how many with − and +, then Open.',
    { t: '📊 Stats is at the bottom: every stat of your hero and team, and where it comes from. Tapping ⚡ Power at the top of any page opens it too.', focus: '.bs5-rail' },
  ],
  // (1.53) the new pages
  b_settings: [{ t: 'Every setting is here, {name}: sound, language, controls, tips, your player, Cloud save and help. What\'s new is under the version number on the right.', focus: '.st5-cards' }],
  b_rewards5: [{ t: 'Every prize in one place: the login calendar, daily and weekly missions, big gifts, Goals and the Offline reward. A number on the left shows where prizes wait, and Claim all takes them all at once.', focus: '.rw5-rail' }],
  menu153: [{ t: 'The 📋 Menu is shorter now, {name}! 🎁 Rewards holds the login prizes, missions, Goals and the Offline reward. 👤 Player has your things and 📊 Stats together. Settings and What\'s new are behind ⚙️, right next to the Menu.', focus: '.t-top' }],
b_team: [ // (1.65) five short pointers, the owner's order
    { t: 'This is your hero, {name}. Tap the picture to change hero, once you have found your friends.', focus: '.u5-hro' },
    { t: 'This is your team: they fight beside you. Tap a survivalmon on the left to see its card and add it.', focus: '.u5-tm' },
    { t: 'This is how your team attacks. There are five attack types, and every survivalmon has one.', focus: '.u5-at' },
    { t: 'Every basic mon teaches your hero its own weapon. Its card can come up when you level up in a run.', focus: '.u5-wp' },
    { t: 'All set? Tap Go!', focus: '.u5-go', arrow: true },
  ],
  // (1.40) for players who knew the old team screen and Ranch
  pick140: [{ t: 'New look! The team is picked only here now: tap a survivalmon for its card, then Add to the team. With a full team your team glows: tap the one that leaves. The gold ring and number show your team, and nothing moves around.', focus: '.u5-pn' }],
  ranch140: ['The Ranch has the same look now. Tap one for its card to evolve, star up, train or free it. The coins at the right are each basic mon\'s coins, with their new pictures: tap one to upgrade that basic mon. Your team is picked at the gates.'],
  bulkbuy: [{ t: 'Buying a lot, {name}? Tap ×5 or ×10 up here and every buy button on this page buys that many at once, as many as you can pay for.', focus: '.qty-bar' }],
  upgrade: [{ t: 'This is where a building grows. An upgrade costs coins plus wood, stone, clay and iron from runs, and takes a while to build. With every level the building looks different too. Skyfall Shards finish it at once.', focus: '.bw-foot' }],
  // (1.75) for players who knew the old town
  town175: [
    'Hearthvale has been rebuilt! The square is in the middle, a ring road goes past every door, and there is a gate on each side of the wall.',
    'The sky is yours now. Day, night and weather in town are the ones of your own city. You can change that in ⚙️ Settings.',
    "Want a better building? Talk to its keeper and tap Upgrade. It's in the same place for every building now, and each level changes how the building looks.",
  ],
  // (1.75) once, from December 1 to January 6 (content/season.js)
  xmas: ["Merry Christmas! Hearthvale is all white until January 6, whatever the weather is where you live. Come and see the big tree in the middle of the square, and come back at night, when all the lights are on.",
    'Your Santa costumes are in 📋 Menu → 👤 Player → Wardrobe, for you and all your friends. They go over your gear and are only for looks.',
    "And there's a present under the big tree every day until January 6. Walk up to it and open it! It is only there that day, so come by again tomorrow."], // (1.76: content/presents.js)
  hatched: [
    'Your first survivalmon! It fights beside you in runs, and earns EXP for every monster it defeats.',
    'Wild survivalmons will start turning up in runs now too. Catch as many as you can!',
  ],
  gates: ['A new gate is open! Past each new gate the monsters are much tougher, but they pay more. Pick your gate on the team screen.'],
  // (1.26) a new id, so players who saw the old "every gate has its own levels" tip learn the circle too
  gatecircle: [{ t: "Every gate has levels from Lv 1 to Lv 4, and they open in a circle: North, East, South, West, then North again a level up. Win the newest one to open the next. Tap the map to see them all and pick any gate you've opened.", focus: '.t2-gate' }],
  achv: ['An achievement! They pay Skyfall Shards. See them all in the Survilection.'],
  cardpacks: ["Card packs! Each one holds 5 Collection cards: survivalmons together, type families, Hearthvale's people and buildings, places, monsters and the story. Each one makes your hero and team a tiny bit stronger, and they look great in your binder. Your first pack is free: take it here!", 'Packs you buy wait in 📋 Menu → 👤 Player. Open them there, one or up to 100 at once.', 'A copy of a card you already have raises its frame, from Bronze all the way to Rainbow. See them all in the Survilection binder.'],
  // (Dec 12) the cards' small bonus (systems/cardpacks.js CARD_BONUS), for everyone the first time the binder opens after it
  cardbonus: [{ t: 'Cards make you stronger now! Every Achievement card gives your hero and your whole team +0.15% Attack and Max HP. Every Collection card frame gives +0.03%, so a Rainbow card gives +0.15%. Small, but it all adds up.', focus: '.bk-bonus' }],
  packtiers: [{ t: 'New card packs, {name}! The Great Pack and the Royal Pack cost more coins but hold rarer cards, and the Premium Pack now has the best odds of all. Tap a pack to see its odds.', focus: '.u5-og.pk' }], // (1.44) only for players who knew the old packs
  binder: [{ t: 'Your binder has Achievement cards, won by your basic mons, and Collection cards from packs. Every series has its own tab: switch between them here. Tap any card to see it big.', focus: '.bk-tabs' }],
  // (1.44) the Wild set (Series 2): at the Merchant once North Gate Lv 1 is won, and in the binder for those who knew it before
  wildpacks: [{ t: 'The Wild set is open, {name}! 100 new Collection cards, all of them survivalmons from past the gates. Wild Packs come in the same four kinds as Hearthvale Packs, and your first one is free: take it here!', focus: '.u5-og.pk' }],
  // (1.74) the Treasure set (Series 3): at the Merchant once East Gate Lv 1 is won; its land pages, the first time one shows; and
  // the older cards that got a new picture, for those who have one
  treasurepacks: [{ t: 'The Treasure set is open, {name}! 100 new Collection cards about the eight lands, their treasure chests and the artifacts inside. Treasure Packs come in the same four kinds, and your first one is free: take it here!', focus: '.u5-og.pk' }],
  landpages: [{ t: 'Every land has its own page here, with ten Treasure cards. Find five and you get a Silver chest from that land. Find all ten and you get a Gold one. Take them right here.', focus: '.bk-land' }],
  // (1.89) other materials as the price, at the Merchant's Materials
  swapmats: [{ t: 'Too much of one material, {name}? Pick it here instead of shards, and trade it for one you need.', focus: '.m6-pay' }],
  newpics: ['Some older cards have a new name and picture now. Yours wear a blue mark until you look at them. Their rarity, copies and frames are the same as before.'],
  wildbinder: [{ t: 'Wild cards have their own tab now: Series 2, the survivalmons from past the gates. Their frames, stamps and bonus work just like the Hearthvale ones.', focus: '.bk-tabs' }],
  // (1.32) a new id, so players who learned about saved builds hear how starts work now; (1.36) and again, so
  // everyone hears that a Depth is a full 8:00 run now
  infini3: [{ t: "This portal leads straight to the Scar, {name}: Infiniwild. Every Depth is a full run, like a gate, and every Depth is stronger than the one before.", focus: '.gc-irow' },
    { t: "Beat a Depth's Night Lord and the next Depth opens. Every run starts fresh: hero Lv 1, weapon Lv 1. You can start at any Depth you have opened. Pick it here.", focus: '.gc-irow' }],
  infini_run2: ['Infiniwild! This Depth is a full run, like a gate: bosses at 2, 4 and 6 minutes, and the Night Lord at the end. Beat him to win the Depth. It is always night here, and every boss leaves Starseeds.'],
  danger: ["The monsters out here are tough, {name}, so your weapon hits harder too: that's the danger bonus. The higher the gate's level, or the deeper the Depth, the bigger it gets. Attack from the Training Hall and your gear multiplies on top. It's on the Stats screen."],
  maxlevel: ['Lv 80, the top level! The bar says MAX now. Keep picking up EXP gems: every full bar heals you a quarter of your Max HP.'],
  starseeds: ['A Starseed! Only the bosses deep in the Scar drop them. At the Ranch they take a survivalmon past Lv 70: open one at Lv 70 and tap Break the limit.'],
  mythic: ["Mythic gear, {name}! It's made from the fallen star, and only the Night Lords deep in the Scar leave it, from Depth 4 on, and rarely. Each hero has two Mythic sets. All 6 pieces charge every 4th attack with 4 times the damage. Equip it at the Workshop."],
  limit: [{ t: 'This one is Lv 70, as far as EXP goes. Starseeds take it further, up to Lv 100: choose how many levels, see what it gains, then Level up.', focus: '.lim-btn' }],
  stamps: [{ t: "Stamps! A copy of a card that's already Rainbow becomes a stamp of its rarity. 5 stamps make a copy of any card of that rarity you have: tap the card, then Use stamps. Save them up for a new card, or trade 10 for 1 of the next rarity.", focus: '.bk-stamps' }],
  cards: ['A new card! Every medal a basic mon wins comes with its own trading card. Open the Survilection and tap Cards to see it. Can you collect them all?'],
  handbook: [{ t: 'Forgot how something works, {name}? Open 📋 Menu up here and tap 📖 Guide. It explains the whole game: levels, eggs, evolving, gates, gear, coins and more. You can search it too.', focus: '.t-menu' }],
  // (1.46) after collecting the first Offline reward
  offline: [
    { t: 'That was your Offline reward, {name}! While the game is closed, it fills for up to 12 hours. The further your gate or Depth, the more it gives. If you close its window, it waits in 📋 Menu → 🎁 Rewards.', focus: '.t-menu' },
  ],
  rewards: [
    { t: 'A prize is waiting, {name}! Open 📋 Menu up here and tap 🎁 Rewards. Every day you open the game, you claim the next day of the login calendar. Days 7, 14, 21 and 28 give Legendary and Mythic gear.', focus: '.t-menu' },
    { t: 'There are daily and weekly missions too, big gifts for big moments like winning every gate, your Goals and the Offline reward, all on the same page. Missing a day loses nothing: the calendar waits for you.', focus: '.t-menu' },
  ],
  // (1.34) the Skill tree and Ranger Ranks
  tree: [
    { t: "Big news, {name}: you're a Ranger now! Every hero level you reach in a run earns Ranger EXP, and every Ranger Rank gives you a point for your Skill tree. It's in Coach Hale's Training Hall: follow the arrow, then tap your hero on the left to spend them. Every hero has a tree of their own." },
    { t: "Points in your hero's basics make them stronger at once. At 25 points you pick a path, and the weapon becomes it in every run. No more weapon cards: the tree decides the weapon." },
    { t: "Later come a second evolve at 70 points and an ultimate at 100: a big move you set off with the ★ button when its meter fills. Taking points back is free in town, so try things out!" },
  ],
  // (Dec 12) every hero's tree: the tabs, the rows and the links
  treetabs: [
    { t: "Every hero has a tree, {name}: tap a hero on the left. Each hero's Ranger Rank and points are their own, earned by playing with that hero. Tap a skill to read it on the right, then + Spend 1.", focus: '.th5-rail' },
    { t: 'It grows like a tree: a row opens with the points spent in its part (the 🔒 and number on its left), and a skill joined by a line needs the one above it first. The round skills are the big ones.', focus: '.tr-board' },
  ],
  // (1.56) the Spirit tree: the Shrine's new tab
  spirittree: [
    { t: "The Spirit tree, {name}! One page for each attack style: Projectile, Chain, Area, Charge and Support. What it gives works for every survivalmon of that style.", focus: '.sp-tabs' },
    { t: "Each style earns its own points from its feat, 2 a tier: shots fired, foes hit by lightning, area damage, damage a charger takes and HP a support heals. Only that style's survivalmons count, and the points only go into that style's page.", focus: '.sp-who' },
    { t: 'A row opens with the points in the rows above it (the 🔒 and number on its left). Tap an upgrade to read it, tap it again to spend a point. Taking points back is free here in town.', focus: '.tr-board' },
  ],
  treerows: [{ t: 'It grows like a tree, {name}: a row opens with the points spent in its part (the 🔒 and number on its left), and a skill joined by a line needs the one above it first. The round skills are the big ones.', focus: '.tr-board' }],
  // (1.85) cards that pick themselves (systems/autopick.js)
  autocards: ["Want to keep moving, {name}? Tap Auto under the cards and I'll pick them for you from then on: any of the three, or with a focus like Attack or Defense. You can change it in the pause screen or in ⚙️ Settings."],
  // (Dec 12) rerolls: free, 3 + 3 a run
  rerolls: ["Rerolls are free now, {name}, but each run has only 3 for hero cards and 3 for team cards. Then they're gone, so keep them for when the cards really don't fit."],
  mweapon: [{ t: "A new kind of card, {name}! Your survivalmons teach you their weapons: every basic mon has one (Leafkit's leaves, Voltowl's lightning...). Pick its card to add it, up to 4 a run, up to Lv 10. The more of that mon your team has, and the more evolved and starred, the stronger it hits." }],
  cloud: [{ t: "Keep your game safe, {name}! Tap ⚙️ up here, then ☁️ Cloud save. Sign in with Google and your game is saved online by itself, even in the middle of a run, so you can go on playing it on another phone or computer.", focus: '.t-set' }], // (1.37)
  run_back: [{ t: "Welcome back, {name}! Your run waited for you: same map, same clock, same levels, cards and loot. The monsters around you are new, so get ready. A run you leave in the middle is always kept like this until you continue it or end it, and what it earned is never lost." }], // (1.37)
  mystats: [{ t: 'Want to know how strong you are, {name}? Open 📋 Menu up here, tap 👤 Player, then 📊 Stats at the bottom (or tap ⚡ Power at the top of any page): every stat of your hero and team, and where each one comes from. ▲ and ▼ show what changed since you last looked, so you can tell if new gear or survivalmons made you stronger.', focus: '.t-menu' }],
  goals: [{ t: 'A goal is done! Open 📋 Menu up here, tap 🎁 Rewards, then Goals to claim its reward. Goals pay coins, Spirit Drops and materials, and sometimes something rare, like an evolution stone or an egg.', focus: '.t-menu' }],
  // ---------------------------------------------------------------- Tower Defense (td/td.js)
  td_start: [
    "The star's creatures walk this road toward town, {name}. Don't let 20 of them get through!",
    { t: 'Your towers come in a line, picked by chance from your 5. Drag the one at the front onto a green spot: only that one can go, and then the next one moves up. Every summon costs a few more berries than the last.', focus: '.td-line' }, // (1.65)
    { t: 'Ready? Tap Go to send in the first wave.', focus: '.td-go' },
  ],
  // (1.67) on a computer only (town_ui.js)
  computer: ["Playing on a computer, {name}? Hold the left mouse button and your hero walks toward the cursor. Right-click to dash, and click a door or a person near you to go in or talk. A game controller works too: 📖 Guide has every button."],
  // (1.87) on a computer, in town after a run that paused because the window was left (Game.autoPause)
  keepon: [{ t: "Your run paused when you left the window, {name}. It can go on without you: turn on Play in the background in ⚙️ Settings. Turn on Auto-pick cards too, or the run waits at the next card.", focus: '.t-set' }],
  td_zoom: ["You can zoom in on the board, {name}! Pinch with two fingers (or roll the mouse wheel) to see the spots up close, and drag the grass to look around. Double-tap the grass to zoom in there, or back out to the whole board."], // (1.63)
  // (1.65) for players who knew the board before the line
  td_line165: [
    { t: "New: your towers come in a line now, {name}. Each one is picked by chance from your 5, and only the one at the front can go on the board. You see the next ones, so plan ahead!", focus: '.td-line' },
    'A tower stays where you put it. The only way to move one is onto another tower, to merge them. The creatures have 10% less health, to make up for it.',
  ],
  td_legend: [{ t: 'You brought a Legendary! Each one who joins the line has an 8% chance to be a Legendary, and it is twice as strong as other towers. Two of the same merge into its next form. Two different second forms make their breed.', focus: '.td-line' }],
  td_merge: ['Drop one tower on another to merge them into their breed, if you have unlocked it in the main game. Two of the same breed merge into its next form! A tower can only move to merge, so pick its spot well. Hold one over another and time slows down while you see what the merge makes.'],
  td_helper: ["This tower helps the towers on the 8 spots around it, {name}: faster attacks, or more, as its skill says. The glow shows its spots, so put it in the middle of your damage towers!"],
  td_break: ["A short break before the next wave. Tap Go now for 10 bonus berries."],
  td_evolve: ['A level 2 breed! Merge two of the same level 2 breed for its level 3 form, the strongest tower there is.'],
  watchtower: ['The Watchtower is open! You have 5 basic mons now, enough to defend the road. Follow the arrow.'],
  // (1.48) the new Watchtower (shown once, also to players who saw the old one)
  b_watchtower2: [
    { t: 'Pick 5 basic mons on the left to bring, {name}: in a game they come one at a time, by chance. Your team and every breed they can merge into show big here. Tap the i on any of them to read its skill and its numbers.', focus: '.tc-tm' },
    { t: 'Tap the level to pick one. There are six maps, each with its own creature, and every level is 25% tougher than the last. Win one to open the next!', focus: '.tw-lv' },
    { t: "The Lv on each card is its tower level. Tap Upgrades to raise it with that basic mon's coins, from your very first game. A breed's level is its two parents' levels added up.", focus: '.u5-rail button[data-s="up"]' },
  ],
  td_upgrades: ["Every basic mon's towers can be upgraded here with that mon's coins: +10% Attack a level. A breed counts both its parents, so a breed of two upgraded mons gets both. Mon coins come from freeing survivalmons at the Ranch."],
  td_charm: ['An Heirloom Charm! Take it to the Hatchery and put it on a parent: pick one of its two skills, and it passes that skill more often in the egg it makes. 60% with a charm I, 70% with II, 80% with III. Every 30 waves you clear here earns one, and so does your first win of each level.'],
  hb_charm: [{ t: 'You have an Heirloom Charm, {name}! Pick a parent, then tap the charm by one of its two skills: that parent passes it more often in the egg it makes.', focus: '.hb-chb' }],
  stars: ['Stars! Each one gives that survivalmon +10% damage and HP. At 3 stars its attack goes up a grade, and at 5 it shines gold. Stars are paid with the coins of its kind, which you get by freeing survivalmons.'],
};

// town pages that have their own tip
export const PAGE_TIPS = { training: 'b_training', hatchery: 'b_hatchery', ranch: 'b_ranch', clinic: 'b_clinic', shrine: 'b_shrine', survilection: 'b_survilection', workshop: 'b_workshop', merchant: 'b_merchant', bag: 'b_bag', settings: 'b_settings', rewards: 'b_rewards5', team: 'b_team', vault: 'b_vault', watchtower: 'b_watchtower2' };

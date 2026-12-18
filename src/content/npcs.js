// The people of the village: a keeper in every building (talk to them to use it), those who stand
// outside (the Merchant at the stall, a guard at each gate) and villagers who wander the town.
// A gate's guard (gate, tier: see content/gates.js) turns you back until you've beaten the Night Lord
// past the gate before it: they say a `blocked` line instead of their own.
// Talk lines change as you get further: `min` is the story stage a line needs (see npcStage).
// {name} in a line is the hero's name (the main character goes by the name the player gave).
// Art: assets/sprites/npcs.png, 4 rows of 64px cells per person in NPC_IDS order: their 8 turns
// (DIR8 order), then an idle cycle facing south (keepers) or walk cycles south, north, east
// (villagers; west is east mirrored).

export const NPC_IDS = ['wren', 'hale', 'tamsin', 'sol', 'poppy', 'quill', 'dell', 'mags', 'ollie', 'tib', 'juniper', 'fen', 'barrow', 'moss', 'tove', 'kestrel', 'rook', 'brann', 'marlo', 'vesper'];

// home: the building they keep (their room), 'stall' / 'gate' (stands outside) or 'roam'.
// act: the button that opens the building, and the screen it opens.
export const NPCS = {
  wren: {
    name: 'Granny Wren', role: 'Hatchery keeper', home: 'hatchery', act: ['Eggs', 'showHatchery'],
    hello: 'Come in, {name}, come in. Mind the eggs, dear.',
    lines: [
      { max: 0, text: 'That egg you carried in is warm. Take it with you into the wild: eggs hatch with time spent out there.' },
      { text: 'An egg hatches with time, dear. It warms twice as fast while you are out in the wild, and slowly while you are away.' },
      { text: 'Every egg carries a bit of both parents. Luck decides which skills come through.' },
      { text: 'Since the star fell, the wild ones have turned strange. Every one you free is a little mon saved.' },
      { min: 1, text: 'Hollis was the best student I ever had. Stubborn as a mule. You have his look about you, {name}.' },
      { min: 3, text: 'I had a mon once, a long time ago. When I lost it I swore off all of them. You are making an old woman change her mind.' },
      { min: 2, text: 'The Blight is thick past the meadow now. Keep your little ones close.' },
      { min: 3, text: 'I have kept eggs for sixty summers. I have never seen the wild this frightened.' },
    ],
  },
  hale: {
    name: 'Coach Hale', role: 'Training Hall', home: 'training', act: ['Train', 'showTraining'],
    hello: 'Feet apart! Shoulders back! Oh, it is you, {name}.',
    lines: [
      { text: 'Feet first! A quick tamer is a living tamer.' },
      { text: 'Coins in, muscle out. Every level you train here stays with you for good.' },
      { text: 'Ranger Rank up? Then your Skill tree is waiting, right here. Spend those points!' },
      { text: 'Those dummies by the Ranch? Your mons practise on them all day long.' },
      { min: 2, text: 'You beat the Ink King? Ha! Then we train harder.' },
      { min: 4, text: 'That Star Colossus hits like a landslide. So do I. Again!' },
    ],
  },
  tamsin: {
    name: 'Tamsin', role: 'Blacksmith', home: 'workshop', act: ['Gear', 'showWorkshop'],
    hello: 'Hot iron, {name}, mind your fingers. What do you need?',
    lines: [
      { text: 'Bring me what you find out there and I will make it sing.' },
      { text: 'Each gear slot grows on its own. Level them all and the whole set wakes up.' },
      { text: 'Eight sets for every hero. Equip two pieces of one and it starts to hum. Four, it sings. Six, it roars.' },
      { text: 'A sharp axe brings home far more wood. Let me fix your tools.' },
      { text: 'Iron from the crater glows at night. I do not touch it with bare hands.' },
      { min: 1, text: 'Star rock is the hardest thing I have ever hammered. Bring me more of it.' },
    ],
  },
  sol: {
    name: 'Keeper Sol', role: 'Spirit Shrine', home: 'shrine', act: ['Upgrades', 'showShrine'],
    hello: 'Breathe, {name}. The spirits are listening.',
    lines: [
      { text: 'What the spirits teach one survivalmon, every survivalmon learns.' },
      { text: 'Research takes time. Go out; the spirits work while you are away.' },
      { text: 'Before the Starfall, the carvings here were just old stories.' },
      { min: 3, text: 'The Blighted Elder guarded the forest once. Grieve it, then go on.' },
    ],
  },
  poppy: {
    name: 'Doc Poppy', role: 'Healer', home: 'clinic', act: ['Heal', 'showClinic'],
    hello: 'Hello, {name}! Anyone hurt? Let me have a look.',
    lines: [
      { text: 'Hurt mons rest here between runs. Resting is free; a quick fix costs coins.' },
      { text: 'Fainted is not gone. Bring them in and they will be back on their feet.' },
      { text: 'Blight scratches sting, but they wash off. Mostly.' },
      { text: 'Eat something before your next run. You look pale.' },
    ],
  },
  quill: {
    name: 'Quill', role: 'Survilection archivist', home: 'survilection', act: ['Survilection', 'showSurvilection'],
    hello: 'Ah, {name}! Have you seen anything new out there?',
    lines: [
      { text: 'Three hundred and twenty-nine survivalmons, and I mean to draw every one.' },
      { text: 'Each zone has its own natives. Write down where you meet them!' },
      { text: 'A breed of two kinds is a whole new page. Bring me more pages!' },
      { text: 'The Blight never shows up in my book. It is not alive the way they are.' },
    ],
  },
  brann: {
    name: 'Champion Brann', role: 'Hall of Fame', home: 'hall', act: ['Ranking', 'openRanking'],
    hello: 'Well met, {name}! Come to see where you stand?',
    lines: [
      { text: 'Forty summers I ranged past the gates. Now I keep the names of those who go further.' },
      { text: 'Every gate you open, every survivalmon you raise: it all goes up on the board.' },
      { text: 'See the statues? The village cast its first four survivalmons in gold. Maybe yours will be next.' },
      { text: 'Beat the Night Lord and the whole village will know your name.' },
    ],
  },
  // (1.24) the Starfall Tower's keeper: a stargazer who watched the Night Star from the tower for years, until a
  // piece of it came through the roof. Outside the sealed door until the ending (blocked), inside after.
  vesper: {
    name: 'Keeper Vesper', role: 'Starfall Tower', home: 'portal', act: ['Step through', 'showInfini'],
    hello: 'You came back from the Scar, {name}. Few do. The shard beats with its heart, and now it opens. Step through whenever you are ready.',
    blocked: [
      'Stay back, {name}. The night the star fell, a piece of it came through my roof. It still beats. Nobody goes in.',
      'I watched the Night Star from this tower for years. Then it fell, and a piece of it stayed with me.',
      'Put your ear to the door. Hear it? Slow, like a heart far away. Whatever it beats for is past the last gate.',
      'Win every gate, all the way to the West Gate Lv 4. Then come back, and we will see what the shard says.',
    ],
    lines: [
      { text: 'I watched the Night Star from this tower for years. When it fell, a piece of it came through my roof. Now I keep its door, so nothing walks out of it.' },
      { text: 'Through here is Infiniwild: the Scar itself. It goes down Depth by Depth, and every Depth is darker than the one above it.' },
      { text: "Each Depth is a whole night's fight, eight minutes long. Beat its Night Lord and the portal opens the next one. You go in fresh, every time." },
      { text: 'The Night Lords down there can drop Mythic gear from Depth 4 on, made from the star itself. It is rare.' },
      { text: 'There is no bottom to the Scar. There is only how far you dare to go.' },
    ],
  },
  marlo: {
    name: 'Old Marlo', role: 'Watchtower', home: 'watchtower', act: ['Defend', 'showWatchtower'],
    hello: 'Ho there, {name}! Mind the stairs, they creak worse than my knees.',
    lines: [
      { text: 'Fifty years I have watched that road. Since the star fell, something walks down it every night.' },
      { text: 'Bring five of your basic mons and set them by the road. Merge them, and they grow into breeds!' },
      { text: 'Only the breeds you have raised in the Hatchery will answer the call out there.' },
      { text: 'Twenty of them get past us and I blow the horn. I would rather not blow the horn.' },
    ],
  },
  dell: {
    name: 'Dell', role: 'Rancher', home: 'ranch', act: ['Ranch', 'showRanch'],
    hello: 'Howdy, {name}! The herd is doing fine.',
    lines: [
      { text: 'The ones you leave behind stay here and train on the dummies.' },
      { text: 'Happy mons, strong mons. Mostly happy, honestly.' },
      { text: 'Want more training spots? Build up the Ranch and I will set out more dummies.' },
      { text: 'Something spooked the herd the night the star fell. They still watch the sky.' },
    ],
  },
  mags: {
    name: 'Mags', role: 'Merchant', home: 'stall', act: ['Shop', 'showMerchant'],
    hello: 'Step right up, {name}! Fill your bag before you head out!',
    lines: [
      { text: 'Tonics, brews, bells and horns. Keep them in your bag and use them when the wild gets rough.' },
      { text: 'Skyfall Shards? Bring me some and I have eggs you will not find anywhere else.' },
      { text: 'I came for the falling star. I am staying for the customers.' },
      { text: 'A Lure Horn makes the wild ones come to you. Do not ask how.' },
      { text: 'Better stall, better goods. Better prices? Not a chance.' },
    ],
  },
  ollie: {
    name: 'Ollie', role: 'North Gate guard', home: 'gate', gate: 'north', tier: 0, act: ['Head out', 'showTeam'],
    hello: 'Halt! Oh, it is you, {name}. Heading out?',
    lines: [
      { text: 'The wild is past this gate. Pick your team, then go.' },
      { text: 'When the clock runs out, come home. Nothing good walks at the end.' },
      { min: 1, text: 'Packs of shade hounds out there now. Stay sharp past the gate.' },
      { min: 2, text: 'I heard you made it past two minutes out there. Not bad!' },
    ],
  },
  tove: {
    // (1.26) the gates open in a circle, North, East, South, West: the South Gate is the third
    name: 'Tove', role: 'South Gate guard', home: 'gate', gate: 'south', tier: 2, act: ['Head out', 'showTeam'],
    hello: 'You beat the Night Lord past the East Gate, {name}? Then the South Gate is yours.',
    blocked: [
      'Halt! You haven\'t even beaten the Night Lord past the East Gate. You\'re not strong enough to enter here.',
      'Kestrel sends me the ones who make it through the east. You\'re not one of them yet.',
      'The Blight is thicker past this gate. I\'m not sending you out there to get eaten.',
    ],
    lines: [
      { text: 'The Blight runs thick past here. Monsters are tougher, but they carry far more coins.' },
      { text: 'Wild survivalmons out south are older and stronger. Worth catching.' },
      { text: 'I have stood at this gate since the Starfall. Nobody weak goes through on my watch.' },
    ],
  },
  kestrel: {
    // (1.26) the second gate in the circle, right after the North Gate
    name: 'Kestrel', role: 'East Gate guard', home: 'gate', gate: 'east', tier: 1, act: ['Head out', 'showTeam'],
    hello: 'You beat the Night Lord up north? Then go on, {name}. Mind the haze.',
    blocked: [
      'Sorry, {name}. You haven\'t even beaten the Night Lord past the North Gate. You\'re not strong enough to enter here.',
      'Survive a whole night out north and beat the Night Lord. Then come back and we\'ll talk.',
      'Out east the haze is so thick you can taste it. Get stronger first.',
    ],
    lines: [
      { text: 'Out east the purple haze hangs low. Stay in your own light.' },
      { text: 'The coins out there are worth the bruises. Mostly.' },
      { text: 'If you see a witch after dark, keep moving. Her venom pools burn.' },
    ],
  },
  rook: {
    name: 'Rook', role: 'West Gate guard', home: 'gate', gate: 'west', tier: 3, act: ['Head out', 'showTeam'],
    hello: 'The South Gate\'s Night Lord fell to you. Fine. Go west, {name}.',
    blocked: [
      'No. You haven\'t beaten the Night Lord past the South Gate. You are not strong enough to enter here.',
      'Turn around. Come back when the south is behind you.',
      'Past this gate, the Blight eats heroes for breakfast.',
    ],
    lines: [
      { text: 'Few come back from the west. You will.' },
      { text: 'Beat the Night Lord out here and the North Gate opens again, one level darker.' },
      { text: 'I don\'t talk much. Go.' },
    ],
  },
  tib: {
    name: 'Tib', role: 'Village kid', home: 'roam',
    lines: [
      { text: 'When I grow up I am getting a Voltowl. A big one!' },
      { text: 'Mum says I cannot go past the gate. The Blight is out there.' },
      { text: 'Did you see the star fall? It was purple! Is it true your mon came from Brightnest?' },
      { text: '{name}! {name}! Can I see your survivalmons? Please?' },
    ],
  },
  juniper: {
    name: 'Juniper', role: 'Flower seller', home: 'roam',
    lines: [
      { text: 'Flowers for the Hatchery! Granny Wren says the eggs like the smell.' },
      { text: 'The Blossom Glades used to be so pretty. Now there is ink in the petals.' },
      { text: 'The pond has been so quiet since the Starfall.' },
    ],
  },
  fen: {
    name: 'Old Fen', role: 'Fisherman', home: 'roam',
    lines: [
      { text: 'Fish will not bite since the Starfall. The water tastes of ink.' },
      { text: 'The Seashell Shore is full of Puddlits. And sand sharks. Mind your toes.' },
      { text: 'Back in my day, stars stayed in the sky.' },
    ],
  },
  barrow: {
    name: 'Barrow', role: 'Woodcutter', home: 'roam',
    lines: [
      { text: 'Building upgrades need wood, stone, clay and iron. Never enough wood.' },
      { text: 'Bring back what you gather out there. The town grows with it.' },
      { text: 'The trees near the crater have gone black. I will not cut those.' },
    ],
  },
  moss: {
    name: 'Moss', role: 'Creature fan', home: 'roam',
    lines: [
      { text: 'Every breed evolves twice, at Lv 30 and Lv 55, with a stone of its type. I have read every page!' },
      { text: 'Your team looks strong, {name}! Mine would be all Glimmoths.' },
      { text: 'Quill lets me sort the drawings in the Survilection sometimes.' },
      { text: 'I shout a tip the first time you see something new. Talking too much? Turn my tips off in the menu.' },
    ],
  },
};

// How far along you are, for the talk lines: 0 no survivalmon yet, 1 has some, then 2, 3 and 4
// for runs that reached the 2:00, 4:00 and 6:00 bosses.
export function npcStage(bestTime, mons) {
  if (!mons) return 0;
  return bestTime >= 360 ? 4 : bestTime >= 240 ? 3 : bestTime >= 120 ? 2 : 1;
}

// The lines someone can say right now
export function npcLines(id, stage) {
  return NPCS[id].lines.filter((l) => (l.min ?? 0) <= stage && (l.max ?? 9) >= stage).map((l) => l.text);
}

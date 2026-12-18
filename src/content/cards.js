// Medal cards: every basic mon has a trading card for each of its 6 medals (systems/achievements.js).
// Win the medal, get the card. Each card has its own scene and art style (pictures made with Gemini
// from our sprites, one sheet per mon: assets/cards/<mon>.jpg, the 6 cards side by side in MEDAL_IDS order).
// The game draws the frame, the name and your real numbers on top.
import { MEDAL_IDS } from '../systems/achievements.js';
import { SPECIES } from './species.js';

export const CARD_MONS = ['emberpup', 'leafkit', 'voltowl', 'puddlit', 'pebblet', 'glimmoth', 'duskit', 'snowpip', 'venewt', 'ferrit', 'lumilamb', 'drakling', 'psylotl', 'cometail',
  ...['conchling', 'lilybug'].filter((id) => SPECIES[id])]; // (1.65) the second wave's, once released (species.js RELEASED)
export const hasCards = (sp) => CARD_MONS.includes(sp);
export const cardSheet = (sp) => `assets/cards/${sp}.jpg`;
export const cardIndex = (k) => MEDAL_IDS.indexOf(k);

// the look of each medal's card: frame colours, its badge and how rare it is
export const CARD_LOOK = {
  giant: { badge: '⛰️', rar: 'Rare', c1: '#8fd0ff', c2: '#2b5f9e' },
  mini: { badge: '🔹', rar: 'Rare', c1: '#e6d2ff', c2: '#7d5bb8' },
  heavy: { badge: '🪨', rar: 'Rare', c1: '#f6c27c', c2: '#9a5420' },
  feather: { badge: '🪶', rar: 'Rare', c1: '#c8f5d2', c2: '#3e8d64' },
  star: { badge: '⭐', rar: 'Holo', c1: '#fff1a0', c2: '#b8860b' },
  master: { badge: '👑', rar: 'Legend', c1: '#ffa597', c2: '#8e1f2e' },
};

// each card's art style (shown on the picture), in MEDAL_IDS order
export const CARD_STYLE = {
  emberpup: ['Ukiyo-e print', 'Claymation', 'Anime painting', 'Papercraft', 'Holo foil', 'Oil painting'],
  leafkit: ['Storybook gouache', 'Macro photo', 'Crayon drawing', 'Watercolour', 'Holo foil', 'Ink wash'],
  voltowl: ['Dark fantasy', '1950s poster', 'Comic strip', '80s airbrush', 'Holo foil', 'Art Nouveau'],
  puddlit: ['Rubber-hose cartoon', '3D movie', 'Pop art', 'Coloured pencil', 'Holo foil', 'Stained glass'],
  pebblet: ['Park poster', 'Tilt-shift miniature', 'Woodcut', 'Flat vector', 'Holo foil', 'Low-poly 3D'],
  glimmoth: ['Gothic fairy tale', 'Bioluminescent', 'Kawaii sticker', 'Impressionist', 'Holo foil', 'Gold-leaf manuscript'],
  duskit: ['Noir poster', 'Halloween storybook', 'Webcomic', 'Anime night', 'Holo foil', 'Manga ink'],
  snowpip: ['Nordic folk art', 'Christmas card', 'Saturday cartoon', 'Aurora painting', 'Holo foil', 'Royal portrait'],
  venewt: ['Swamp concept art', 'Botanical print', 'Spooky cartoon', 'Synthwave', 'Holo foil', 'Steampunk'],
  ferrit: ['Tapestry', 'Blueprint', 'Comic inks', 'Sumi-e and gold', 'Holo foil', 'Anime key art'],
  lumilamb: ['Sunrise oil', 'Needle felt', 'Pastel kawaii', 'Van Gogh', 'Holo foil', 'Stained glass'],
  drakling: ['Fantasy book cover', 'Chibi', 'Renaissance oil', 'Paper-cut', 'Holo foil', 'Rune stone'],
  psylotl: ['Deep-sea glow', 'Tarot card', '70s psychedelic', 'Magic library', 'Holo foil', 'Surreal dream'],
  cometail: ['Star-chart engraving', 'Lullaby book', '60s space cartoon', 'Long exposure', 'Holo foil', 'Nebula painting'],
  // (1.65) the second wave
  conchling: ['Seaside travel poster', 'Ship in a bottle', '50s seaside postcard', 'Pastel chalk', 'Holo foil', 'Golden Age oil'],
  lilybug: ['Water lilies', 'Field-guide plate', 'Mosaic', 'Ink landscape', 'Holo foil', 'Art Deco poster'],
};

// the line at the bottom of each card (n = the mon's name, atk = its attack)
export const cardFlavour = (k, n, atk) => ({
  giant: `The biggest ${n} anyone has seen. So far.`,
  mini: 'Small enough for a pocket. Brave enough not to stay there.',
  heavy: `Nobody tells this ${n} to share its snacks.`,
  feather: 'One good gust and it is someone else’s mon.',
  star: `Its ${atk} never misses.`,
  master: 'Raised to Lv 70. It remembers every gate.',
}[k]);

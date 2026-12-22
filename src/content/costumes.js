// (1.75) Costumes: a look a hero puts on over their gear, in the Wardrobe (Menu, Player). Only for looks: stats, set effects
// and the kind of weapon stay as the gear says. Each has a sheet per hero in assets/sprites/outfits/<look>_<id>.png, the same
// as a set's outfit has (gfx/art.js loadOutfit).
export const COSTUMES = [
  { id: 'santa', name: 'Santa', kind: 'Christmas costume', text: 'A red coat with white fur, a warm hat, and your weapon striped like a candy cane.', stage: 'assets/sprites/outfits/stage_christmas.webp' },
];
export const costume = (id) => COSTUMES.find((c) => c.id === id) || null;
// the one everybody gets who comes to town at Christmas (world/town.js townArrival)
export const CHRISTMAS_GIFT = 'santa';

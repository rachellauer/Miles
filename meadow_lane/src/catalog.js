// What lives in Meadow Lane, and what it's worth. Pure data — critters.js
// decides what's actually out right now, and shop.js turns it into bells.
//
// months: calendar months (1-12) the species appears in; null = all year.
// hours:  [startHour, endHour) in local time, wrapping past midnight; null = all day.
// where:  which part of the village it spawns in.
// shadow: 1-4, how big the ripple looks in the water (fish only).

// `color` tints the shadow in the water and colours the fish you hold up when
// you land it, so no two species read quite the same. `build` shapes the
// silhouette: 'slim' (long and narrow), 'round' (deep-bodied), 'eel' (very long
// and thin), 'flat' (broad and heavy).
export const FISH = [
  // --- river: out all year ---
  { id: 'minnow', name: 'Minnow', where: 'river', months: null, hours: null, shadow: 1, price: 90, color: 0x9fb4c4, build: 'slim' },
  { id: 'bluegill', name: 'Bluegill', where: 'river', months: null, hours: [9, 16], shadow: 1, price: 180, color: 0x5f7a8c, build: 'round' },
  { id: 'dace', name: 'Dace', where: 'river', months: null, hours: [16, 9], shadow: 2, price: 240, color: 0x8fa8b8, build: 'slim' },
  { id: 'carp', name: 'Carp', where: 'river', months: null, hours: null, shadow: 4, price: 300, color: 0x8a7a5a, build: 'round' },

  // --- river: spring ---
  { id: 'loach', name: 'Loach', where: 'river', months: [3, 4, 5], hours: null, shadow: 1, price: 400, color: 0x6b5a42, build: 'eel' },
  { id: 'trout', name: 'Rainbow Trout', where: 'river', months: [3, 4, 5, 9, 10, 11], hours: null, shadow: 3, price: 950, color: 0xc98f9f, build: 'slim' },
  { id: 'char', name: 'Char', where: 'river', months: [3, 4, 5, 6, 9, 10, 11], hours: [16, 9], shadow: 2, price: 3800, color: 0xa8c4d4, build: 'slim' },

  // --- river: summer ---
  { id: 'guppy', name: 'Guppy', where: 'river', months: [4, 5, 6, 7, 8, 9, 10, 11], hours: [9, 16], shadow: 1, price: 1300, color: 0xe07a9f, build: 'slim' },
  { id: 'eel', name: 'Eel', where: 'river', months: [6, 7, 8, 9], hours: [16, 9], shadow: 2, price: 2200, color: 0x4a5340, build: 'eel' },
  { id: 'arowana', name: 'Arowana', where: 'river', months: [6, 7, 8, 9], hours: [16, 9], shadow: 4, price: 10000, color: 0xc9a84a, build: 'flat' },

  // --- river: autumn & winter ---
  { id: 'salmon', name: 'Salmon', where: 'river', months: [9], hours: null, shadow: 3, price: 1100, color: 0xd4785f, build: 'slim' },
  { id: 'pike', name: 'Pike', where: 'river', months: [9, 10, 11, 12], hours: null, shadow: 4, price: 1800, color: 0x5a6b4a, build: 'slim' },
  { id: 'bitterling', name: 'Bitterling', where: 'river', months: [11, 12, 1, 2, 3], hours: null, shadow: 1, price: 130, color: 0xc4d0dd, build: 'slim' },
  { id: 'sturgeon', name: 'Sturgeon', where: 'river', months: [12, 1, 2, 3], hours: null, shadow: 4, price: 10000, color: 0x5a6470, build: 'flat' },
  { id: 'stringfish', name: 'Stringfish', where: 'river', months: [12, 1, 2, 3], hours: [16, 9], shadow: 4, price: 15000, color: 0x8a95a8, build: 'slim' },

  // --- pond: out all year ---
  { id: 'crucian', name: 'Crucian Carp', where: 'pond', months: null, hours: null, shadow: 2, price: 180, color: 0xa8a06a, build: 'round' },
  { id: 'goldfish', name: 'Goldfish', where: 'pond', months: null, hours: null, shadow: 1, price: 300, color: 0xe8802f, build: 'round' },
  { id: 'koi', name: 'Koi', where: 'pond', months: null, hours: [16, 9], shadow: 3, price: 4000, color: 0xe8dcd0, build: 'round' },

  // --- pond: spring & summer ---
  { id: 'tadpole', name: 'Tadpole', where: 'pond', months: [3, 4, 5, 6, 7], hours: null, shadow: 1, price: 100, color: 0x4a4a3f, build: 'round' },
  { id: 'crawfish', name: 'Crawfish', where: 'pond', months: [4, 5, 6, 7, 8, 9], hours: null, shadow: 2, price: 200, color: 0xb04a35, build: 'flat' },
  { id: 'killifish', name: 'Killifish', where: 'pond', months: [4, 5, 6, 7, 8], hours: null, shadow: 1, price: 300, color: 0xd4c47a, build: 'slim' },
  { id: 'catfish', name: 'Catfish', where: 'pond', months: [5, 6, 7, 8, 9, 10], hours: [16, 9], shadow: 3, price: 800, color: 0x6b6350, build: 'flat' },
  { id: 'snakehead', name: 'Giant Snakehead', where: 'pond', months: [6, 7, 8], hours: [9, 16], shadow: 4, price: 5500, color: 0x6b6b4a, build: 'flat' },
  { id: 'soft_turtle', name: 'Soft-Shelled Turtle', where: 'pond', months: [8, 9], hours: [16, 9], shadow: 4, price: 3750, color: 0x7a6b52, build: 'flat' },

  // --- pond: winter ---
  { id: 'pond_smelt', name: 'Pond Smelt', where: 'pond', months: [12, 1, 2], hours: null, shadow: 1, price: 160, color: 0xc4d4dd, build: 'slim' },
];

// `color` and `wings` live here rather than in the renderer so that adding a
// species can't silently produce an unstyled brown blob — tests assert every
// entry carries them. wings: 'broad' = big flapping wings (butterflies, moths),
// 'buzz' = small fast translucent ones (bees, dragonflies). `legs` adds a
// spidery silhouette.
export const BUGS = [
  // --- out all year ---
  { id: 'ant', name: 'Ant', where: 'grass', months: null, hours: null, price: 60, color: 0x3a2b22 },
  { id: 'pill_bug', name: 'Pill Bug', where: 'grass', months: null, hours: null, price: 250, color: 0x6b6b75 },
  { id: 'snail', name: 'Snail', where: 'flower', months: null, hours: null, price: 250, color: 0xc0a479 },
  { id: 'spider', name: 'Spider', where: 'tree', months: null, hours: [19, 8], price: 600, color: 0x2b2622, legs: true },
  { id: 'wasp', name: 'Wasp', where: 'tree', months: null, hours: null, price: 2500, color: 0xe0b437, wings: 'buzz' },

  // --- spring ---
  { id: 'cabbage_white', name: 'Cabbage White', where: 'flower', months: [3, 4, 5, 6, 9, 10], hours: [4, 19], price: 160, color: 0xf4f2ea, wings: 'broad' },
  { id: 'honeybee', name: 'Honeybee', where: 'flower', months: [3, 4, 5, 6, 7], hours: [8, 17], price: 200, color: 0xe8a83c, wings: 'buzz' },
  { id: 'ladybug', name: 'Ladybug', where: 'flower', months: [3, 4, 5, 6, 10], hours: [8, 17], price: 200, color: 0xd8412f },
  { id: 'butterfly', name: 'Common Butterfly', where: 'flower', months: [3, 4, 5, 6, 9, 10], hours: [4, 19], price: 480, color: 0xf0e6f5, wings: 'broad' },
  { id: 'mantis', name: 'Praying Mantis', where: 'flower', months: [3, 4, 5, 6, 7, 8, 9, 10, 11], hours: [8, 17], price: 430, color: 0x8fc46a },

  // --- summer ---
  { id: 'grasshopper', name: 'Grasshopper', where: 'grass', months: [7, 8, 9], hours: [8, 17], price: 160, color: 0x7fae4a },
  { id: 'dragonfly', name: 'Dragonfly', where: 'grass', months: [5, 6, 7, 8, 9, 10], hours: [8, 19], price: 230, color: 0x4a9ec4, wings: 'buzz' },
  { id: 'cicada', name: 'Cicada', where: 'tree', months: [7, 8], hours: [8, 17], price: 400, color: 0x6a6f7a },
  { id: 'rhino_beetle', name: 'Rhinoceros Beetle', where: 'tree', months: [7, 8], hours: [17, 8], price: 1350, color: 0x4a3524 },
  { id: 'stag_beetle', name: 'Stag Beetle', where: 'tree', months: [7, 8], hours: [19, 8], price: 2000, color: 0x2f231c },
  { id: 'firefly', name: 'Firefly', where: 'grass', months: [6, 7], hours: [19, 4], price: 3000, color: 0xd8e07a },
  { id: 'emperor_moth', name: 'Emperor Moth', where: 'tree', months: [5, 6, 7, 8], hours: [19, 4], price: 3500, color: 0xc9a86a, wings: 'broad' },

  // --- autumn ---
  { id: 'monarch', name: 'Monarch Butterfly', where: 'flower', months: [9, 10, 11], hours: [4, 17], price: 140, color: 0xe2802f, wings: 'broad' },
  { id: 'cricket', name: 'Cricket', where: 'grass', months: [9, 10, 11], hours: [17, 8], price: 130, color: 0x5c6b3a },
  { id: 'centipede', name: 'Centipede', where: 'grass', months: [9, 10, 11, 12, 1, 2], hours: [16, 23], price: 300, color: 0x8a3f2a, legs: true },

  // --- winter (thin on the ground, as it should be) ---
  { id: 'bagworm', name: 'Bagworm', where: 'tree', months: [10, 11, 12, 1, 2, 3], hours: null, price: 600, color: 0x7a6650 },
  { id: 'dung_beetle', name: 'Dung Beetle', where: 'grass', months: [12, 1, 2], hours: null, price: 3000, color: 0x353b40 },
  { id: 'tarantula', name: 'Tarantula', where: 'grass', months: [11, 12, 1, 2, 3, 4], hours: [19, 4], price: 8000, color: 0x2a201a, legs: true },
];

// Crafting materials. They litter the village and are gathered by hand — no
// axe or shovel needed. `source` decides where they turn up: at the foot of a
// tree, around a rock, or loose on the grass.
export const MATERIALS = [
  { id: 'branch', name: 'Tree Branch', source: 'tree', price: 5, color: 0x7d5a3c, weight: 3 },
  { id: 'weed', name: 'Weeds', source: 'ground', price: 10, color: 0x6f9e4a, weight: 3 },
  { id: 'wood', name: 'Wood', source: 'tree', price: 60, color: 0xa87d4e, weight: 3 },
  { id: 'hardwood', name: 'Hardwood', source: 'tree', price: 60, color: 0x6b4a2c, weight: 2 },
  { id: 'stone', name: 'Stone', source: 'rock', price: 75, color: 0x9a9a94, weight: 3 },
  { id: 'clay', name: 'Clay', source: 'rock', price: 100, color: 0xb0714a, weight: 2 },
  { id: 'iron_nugget', name: 'Iron Nugget', source: 'rock', price: 375, color: 0xb8bcc4, weight: 1 },
];

export const TOOLS = [
  { id: 'rod', name: 'Fishing Rod', price: 500, blurb: 'For the river and the pond.' },
  { id: 'net', name: 'Bug Net', price: 500, blurb: 'Swing it at anything with too many legs.' },
];

// Furniture the shop stocks. `slot` decides where it can sit in your house.
export const FURNITURE = [
  { id: 'wooden_chair', name: 'Wooden Chair', price: 900, slot: 'floor', color: 0x9c6b42 },
  { id: 'round_table', name: 'Round Table', price: 1400, slot: 'floor', color: 0xb07f4e },
  { id: 'cosy_bed', name: 'Cosy Bed', price: 2600, slot: 'floor', color: 0xd88ea0 },
  { id: 'bookshelf', name: 'Bookshelf', price: 2200, slot: 'floor', color: 0x8a5c38 },
  { id: 'potted_fern', name: 'Potted Fern', price: 700, slot: 'floor', color: 0x5f9e4a },
  { id: 'floor_lamp', name: 'Floor Lamp', price: 1200, slot: 'floor', color: 0xe8d08a },
  { id: 'record_player', name: 'Record Player', price: 3200, slot: 'floor', color: 0x4a4a54 },
  { id: 'globe', name: 'Antique Globe', price: 2800, slot: 'floor', color: 0x6f8fbf },
  // Craft-only pieces — the shop never stocks these.
  { id: 'stone_stool', name: 'Stone Stool', price: 800, slot: 'floor', color: 0x9a9a94, craftOnly: true },
  { id: 'log_bench', name: 'Log Bench', price: 1100, slot: 'floor', color: 0x8a6440, craftOnly: true },
];

export const ALL_CRITTERS = [...FISH, ...BUGS];

export function critterById(id) {
  return ALL_CRITTERS.find((c) => c.id === id) ?? null;
}

export function furnitureById(id) {
  return FURNITURE.find((f) => f.id === id) ?? null;
}

export function toolById(id) {
  return TOOLS.find((t) => t.id === id) ?? null;
}

export function materialById(id) {
  return MATERIALS.find((m) => m.id === id) ?? null;
}

// Furniture the shop is allowed to stock — craft-only pieces are excluded so
// they stay a reward for gathering rather than something you can just buy.
export function shopFurniture() {
  return FURNITURE.filter((f) => !f.craftOnly);
}

// Anything sellable, looked up by id.
export function itemPrice(id) {
  return (
    critterById(id)?.price ??
    furnitureById(id)?.price ??
    toolById(id)?.price ??
    materialById(id)?.price ??
    0
  );
}

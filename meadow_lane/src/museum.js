// The Museum. Donate the fish and bugs you catch and it keeps one of each on
// display — a running record of everything you've discovered in the village.
//
// Pure state: donations live in a Set of species ids on the GameState, and every
// function here works on that Set plus the inventory, so the "already have it"
// and collection-progress rules are all unit-testable. game.js only draws what
// museumStatus returns.
import { FISH, BUGS, critterById } from './catalog.js';
import { itemAt, removeAt } from './inventory.js';

const isCritter = (item) => !!item && (item.kind === 'fish' || item.kind === 'bug');

// Can the item in hand go on display? Only fish/bugs, and only ones the museum
// doesn't already have.
export function isDonatable(item, donations) {
  return isCritter(item) && !donations.has(item.id);
}

// Donate the critter in one slot. Returns { donated: <catalog entry> } and
// removes it from your pockets, or an error reason (leaving the slot untouched).
export function donateSlot(donations, inventory, index) {
  const item = itemAt(inventory, index);
  if (!item) return { error: 'empty' };
  if (!isCritter(item)) return { error: 'not_critter' };
  if (donations.has(item.id)) return { error: 'duplicate' };
  donations.add(item.id);
  removeAt(inventory, index);
  return { donated: critterById(item.id) };
}

// Donate every new species you're carrying in one go. Duplicates are left in
// your pockets (so you can still sell them). Returns the entries donated and how
// many were skipped as already-owned.
export function donateAll(donations, inventory) {
  const donated = [];
  let skipped = 0;
  inventory.slots.forEach((item, i) => {
    if (!isCritter(item)) return;
    if (donations.has(item.id)) { skipped++; return; }
    donations.add(item.id);
    removeAt(inventory, i);
    donated.push(critterById(item.id));
  });
  return { donated, skipped };
}

function wingStatus(list, donations) {
  const species = list.map((c) => ({ id: c.id, name: c.name, donated: donations.has(c.id) }));
  return { total: list.length, donated: species.filter((s) => s.donated).length, species };
}

// Collection progress, split into the two wings the museum displays.
export function museumStatus(donations) {
  const fish = wingStatus(FISH, donations);
  const bugs = wingStatus(BUGS, donations);
  return { fish, bugs, donated: fish.donated + bugs.donated, total: fish.total + bugs.total };
}

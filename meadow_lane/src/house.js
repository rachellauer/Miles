// Your house: one square room you can furnish, and a loan to pay off for a
// bigger one. Coordinates are room-local, centred on (0,0).
import { CONFIG } from './config.js';
import { furnitureById } from './catalog.js';

export function createHouse() {
  return {
    tier: 0,
    furniture: [], // { id, itemId, x, z, rot }
    debt: 0,
    nextId: 1,
    // Bumped on every change so the renderer can tell at a glance whether the
    // room it drew is still current, instead of relying on event hooks.
    rev: 0,
  };
}

export function roomSize(tier) {
  const sizes = CONFIG.house.roomSizes;
  return sizes[Math.max(0, Math.min(tier, sizes.length - 1))];
}

export function maxTier() {
  return CONFIG.house.roomSizes.length - 1;
}

// What upgrading from `tier` to the next one costs. 0 means no upgrade left.
export function upgradeCost(tier) {
  const loans = CONFIG.house.loans;
  const next = tier + 1;
  return next < loans.length ? loans[next] : 0;
}

// Snap to the placement grid so furniture lines up tidily.
export function snap(value) {
  const g = CONFIG.house.placeGrid;
  return Math.round(value / g) * g;
}

// Half-extent a piece occupies: one grid square, which keeps overlap checks to
// a simple distance test and keeps pieces off the walls.
export function footprint() {
  return CONFIG.house.placeGrid * 0.5;
}

export function inRoom(house, x, z) {
  const half = roomSize(house.tier) / 2 - footprint();
  return Math.abs(x) <= half + 1e-9 && Math.abs(z) <= half + 1e-9;
}

// Is this square free? `ignoreId` lets a piece be "moved" onto its own square.
// The threshold sits just inside one grid step, so the neighbouring square is
// always available but the same square never is.
export function isFree(house, x, z, ignoreId = null) {
  const limit = CONFIG.house.placeGrid * 0.9;
  return !house.furniture.some(
    (f) => f.id !== ignoreId && Math.abs(f.x - x) < limit && Math.abs(f.z - z) < limit
  );
}

export function canPlace(house, x, z, ignoreId = null) {
  if (house.furniture.length >= CONFIG.house.maxFurniture && ignoreId === null) return false;
  return inRoom(house, x, z) && isFree(house, x, z, ignoreId);
}

// Put a piece down. Returns the placed record, or null if the spot won't take it.
export function placeItem(house, itemId, x, z, rot = 0) {
  if (!furnitureById(itemId)) return null;
  const sx = snap(x);
  const sz = snap(z);
  if (!canPlace(house, sx, sz)) return null;
  const record = { id: house.nextId++, itemId, x: sx, z: sz, rot };
  house.furniture.push(record);
  house.rev++;
  return record;
}

// Take a piece back. Returns its catalog id so the caller can pocket it.
export function removeItem(house, id) {
  const i = house.furniture.findIndex((f) => f.id === id);
  if (i === -1) return null;
  const [removed] = house.furniture.splice(i, 1);
  house.rev++;
  return removed.itemId;
}

// Reach has to cover a full grid diagonal: snapping can put a piece up to half
// a square away on each axis from where you were standing when you placed it,
// and you must always be able to pick straight back up what you just put down.
export function furnitureNear(house, x, z, range = CONFIG.house.placeGrid * 0.75) {
  let best = null;
  let bestD = Infinity;
  for (const f of house.furniture) {
    const d = Math.hypot(f.x - x, f.z - z);
    if (d <= range && d < bestD) { best = f; bestD = d; }
  }
  return best;
}

// --- the loan -------------------------------------------------------------
// Take out the next upgrade as debt. The room grows immediately; you owe for it.
export function takeLoan(house) {
  const cost = upgradeCost(house.tier);
  if (!cost) return { error: 'maxed' };
  if (house.debt > 0) return { error: 'owing' }; // clear the current one first
  house.tier += 1;
  house.debt = cost;
  return { tier: house.tier, debt: house.debt };
}

// Pay off some of what you owe. Never overpays: the payment is capped at the
// outstanding debt, and at what you're actually carrying.
export function payDebt(house, bells, amount) {
  if (house.debt <= 0) return { error: 'nothing_owed' };
  const payment = Math.max(0, Math.min(Math.floor(amount), house.debt, bells));
  if (payment <= 0) return { error: 'poor' };
  house.debt -= payment;
  return { paid: payment, bells: bells - payment, debt: house.debt };
}

// --- serialisation --------------------------------------------------------
export function serializeHouse(house) {
  return {
    tier: house.tier,
    debt: house.debt,
    furniture: house.furniture.map((f) => ({ itemId: f.itemId, x: f.x, z: f.z, rot: f.rot })),
  };
}

export function deserializeHouse(raw) {
  const house = createHouse();
  if (!raw || typeof raw !== 'object') return house;
  const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  house.tier = Math.max(0, Math.min(maxTier(), Math.floor(num(raw.tier, 0))));
  house.debt = Math.max(0, Math.floor(num(raw.debt, 0)));
  if (Array.isArray(raw.furniture)) {
    for (const f of raw.furniture.slice(0, CONFIG.house.maxFurniture)) {
      if (!f || !furnitureById(f.itemId)) continue; // drop anything unknown
      const x = snap(num(f.x, 0));
      const z = snap(num(f.z, 0));
      if (!inRoom(house, x, z) || !isFree(house, x, z)) continue;
      house.furniture.push({ id: house.nextId++, itemId: f.itemId, x, z, rot: num(f.rot, 0) });
    }
  }
  return house;
}

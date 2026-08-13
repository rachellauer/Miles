// Bells. Mirrors chicken_born/src/economy.js — a tiny module, but it's the one
// place a balance can change, so overdrafts are impossible by construction.

export function earnBells(current, amount = 0) {
  if (amount < 0) throw new Error('earnBells needs a positive amount');
  return current + Math.floor(amount);
}

export function canAfford(bells, price) {
  return bells >= price;
}

export function spendBells(bells, price) {
  if (price < 0) throw new Error('spendBells needs a positive price');
  if (!canAfford(bells, price)) throw new Error('insufficient bells');
  return bells - Math.floor(price);
}

// Format for the HUD: 4800 -> "4,800".
export function formatBells(bells) {
  return Math.floor(bells).toLocaleString('en-US');
}

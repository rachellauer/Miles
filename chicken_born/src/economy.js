// Coin economy. Kills drop coins; the shop (M2) spends them.
export function earnCoins(current, amount = 1) {
  return current + amount;
}

export function canAfford(coins, price) {
  return coins >= price;
}

export function spendCoins(coins, price) {
  if (!canAfford(coins, price)) {
    throw new Error('insufficient coins');
  }
  return coins - price;
}

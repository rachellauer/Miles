// The two cabinets in the arcade. Both are pure state machines — no DOM, no
// timers — so the rules, the payouts and every edge of the betting maths are
// unit-testable. game.js only draws what these return.
import { CONFIG } from './config.js';

// ═══════════════════════════════════════════════════════════════════════
// Critter Match — a memory game. Pay a fee, turn over pairs, and the fewer
// moves you take the bigger the prize.
// ═══════════════════════════════════════════════════════════════════════

// Faces are just labels; the renderer maps them to critter emoji.
export const MATCH_FACES = ['fish', 'bug', 'leaf', 'shell', 'flower', 'star', 'moon', 'bell'];

export function createMatchGame(rng, pairs = CONFIG.arcade.matchPairs) {
  const count = Math.min(pairs, MATCH_FACES.length);
  const deck = [];
  for (let i = 0; i < count; i++) {
    deck.push({ face: MATCH_FACES[i] }, { face: MATCH_FACES[i] });
  }
  // Fisher-Yates off the seeded rng so a run is reproducible in tests.
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return {
    cards: deck.map((c, i) => ({ id: i, face: c.face, revealed: false, matched: false })),
    flipped: [], // indices currently face up and unresolved
    moves: 0,
    matched: 0,
    pairs: count,
    done: false,
  };
}

// Turn a card over. Returns what happened so the renderer can react:
// 'flipped' (one up), 'match', 'mismatch' (caller should resolveFlips after a
// beat so the player can see them), 'wait' (two are already up), 'invalid'.
export function flipCard(game, index) {
  if (!game || game.done) return { result: 'invalid' };
  if (!Number.isInteger(index) || index < 0 || index >= game.cards.length) return { result: 'invalid' };
  if (game.flipped.length >= 2) return { result: 'wait' };

  const card = game.cards[index];
  if (card.matched || card.revealed) return { result: 'invalid' };

  card.revealed = true;
  game.flipped.push(index);
  if (game.flipped.length < 2) return { result: 'flipped' };

  game.moves++;
  const [a, b] = game.flipped.map((i) => game.cards[i]);
  if (a.face === b.face) {
    a.matched = true;
    b.matched = true;
    game.matched++;
    game.flipped = [];
    if (game.matched === game.pairs) game.done = true;
    return { result: 'match', face: a.face };
  }
  return { result: 'mismatch' };
}

// Turn the two mismatched cards back over.
export function resolveFlips(game) {
  if (!game) return;
  for (const i of game.flipped) {
    const card = game.cards[i];
    if (!card.matched) card.revealed = false;
  }
  game.flipped = [];
}

// A perfect game takes exactly `pairs` moves. Payout scales down from there and
// never falls below the floor, so a scrappy game still pays something.
export function matchPayout(moves, pairs) {
  const cfg = CONFIG.arcade;
  if (moves <= 0) return cfg.matchMinPayout;
  const perfect = pairs;
  const ratio = Math.min(1, perfect / moves);
  return Math.max(cfg.matchMinPayout, Math.round(cfg.matchMaxPayout * ratio));
}

// ═══════════════════════════════════════════════════════════════════════
// Lucky Streak — high or low. Stake bells, guess whether the next card beats
// the current one, and the pot doubles each time you're right.
// ═══════════════════════════════════════════════════════════════════════
export const LOW_CARD = 1;
export const HIGH_CARD = 13;

function drawCard(rng) {
  return LOW_CARD + Math.floor(rng() * (HIGH_CARD - LOW_CARD + 1));
}

export function createHighLow(rng, bet) {
  return {
    current: drawCard(rng),
    previous: null,
    bet,
    pot: bet,
    streak: 0,
    done: false,
    outcome: null, // 'lost' | 'cashed' | 'capped'
  };
}

// Guess 'high' or 'low'. A tie is redrawn rather than counted, so the player is
// never beaten by something they had no way to call.
export function guessHighLow(game, choice, rng) {
  if (!game || game.done) return { result: 'invalid' };
  if (choice !== 'high' && choice !== 'low') return { result: 'invalid' };

  let next = drawCard(rng);
  let guard = 0;
  while (next === game.current && guard < 50) {
    next = drawCard(rng);
    guard++;
  }
  // A deck that somehow refuses to move on is treated as a free redraw.
  if (next === game.current) return { result: 'push', card: next };

  game.previous = game.current;
  game.current = next;
  const wentHigh = next > game.previous;
  const correct = (choice === 'high' && wentHigh) || (choice === 'low' && !wentHigh);

  if (!correct) {
    game.done = true;
    game.pot = 0;
    game.outcome = 'lost';
    return { result: 'lost', card: next };
  }

  game.streak++;
  game.pot *= 2;
  if (game.streak >= CONFIG.arcade.highLowMaxStreak) {
    game.done = true;
    game.outcome = 'capped'; // pot is still yours; the machine just stops here
    return { result: 'capped', card: next, pot: game.pot };
  }
  return { result: 'won', card: next, pot: game.pot };
}

// Walk away with whatever is in the pot. Returns the winnings (0 if busted).
export function cashOut(game) {
  if (!game) return 0;
  const winnings = game.done && game.outcome === 'lost' ? 0 : game.pot;
  game.done = true;
  if (game.outcome !== 'lost' && game.outcome !== 'capped') game.outcome = 'cashed';
  return winnings;
}

// What a bet has to be: at least the minimum, no more than you're carrying.
export function clampBet(bells, wanted) {
  const cfg = CONFIG.arcade;
  const max = Math.min(bells, cfg.highLowMaxBet);
  if (max < cfg.highLowMinBet) return 0; // can't afford to play at all
  return Math.max(cfg.highLowMinBet, Math.min(Math.floor(wanted), max));
}

// ═══════════════════════════════════════════════════════════════════════
// Lucky Reels — a fruit machine. Three reels, weighted symbols, and a paytable
// deliberately tuned to pay back less than it takes. See the expected-value
// test: if this ever exceeded 1.0 the arcade would be an infinite bell farm.
// ═══════════════════════════════════════════════════════════════════════
// `three` and `two` are multipliers applied to the stake; `two: 0` means that
// symbol pays nothing for a pair.
//
// These numbers are load-bearing. Pairs are far more common than triples, so
// paying out on a common pair swamps everything else — an earlier table that
// paid 1x on cherry pairs returned 119% and would have let you farm the machine
// forever. Only the three scarcer symbols pay on pairs now, which lands the
// overall return around 0.84. The expected-value test pins this down.
export const REEL_SYMBOLS = [
  { id: 'cherry', weight: 9, three: 6, two: 0 },
  { id: 'bell', weight: 7, three: 8, two: 0 },
  { id: 'leaf', weight: 5, three: 15, two: 1 },
  { id: 'star', weight: 3, three: 40, two: 2 },
  { id: 'seven', weight: 1, three: 150, two: 4 },
];

export function symbolById(id) {
  return REEL_SYMBOLS.find((s) => s.id === id) ?? null;
}

function spinOne(rng) {
  const total = REEL_SYMBOLS.reduce((sum, s) => sum + s.weight, 0);
  let roll = rng() * total;
  for (const s of REEL_SYMBOLS) {
    roll -= s.weight;
    if (roll <= 0) return s.id;
  }
  return REEL_SYMBOLS[REEL_SYMBOLS.length - 1].id;
}

export function spinReels(rng) {
  return [spinOne(rng), spinOne(rng), spinOne(rng)];
}

// Three alike pays the symbol's `three`; exactly two alike pays its `two`.
export function reelPayout(reels, bet) {
  if (!Array.isArray(reels) || reels.length !== 3) return { kind: 'none', multiplier: 0, winnings: 0 };
  const [a, b, c] = reels;

  if (a === b && b === c) {
    const sym = symbolById(a);
    const multiplier = sym?.three ?? 0;
    return {
      kind: a === 'seven' ? 'jackpot' : 'three',
      symbol: a,
      multiplier,
      winnings: Math.floor(bet * multiplier),
    };
  }

  // Find whichever symbol shows up twice. A pair that pays nothing is reported
  // as a plain loss, so the UI never announces a win worth zero bells.
  const pair = a === b ? a : a === c ? a : b === c ? b : null;
  if (pair) {
    const multiplier = symbolById(pair)?.two ?? 0;
    if (multiplier > 0) {
      return { kind: 'two', symbol: pair, multiplier, winnings: Math.floor(bet * multiplier) };
    }
  }

  return { kind: 'none', multiplier: 0, winnings: 0 };
}

// ═══════════════════════════════════════════════════════════════════════
// Quick Draw — a reaction test, and the one cabinet that rewards skill rather
// than luck. Wait for the signal, then hit the button as fast as you can.
// Time is handed in as milliseconds so none of this needs a real clock.
// ═══════════════════════════════════════════════════════════════════════
export function createQuickDraw(rng, rounds = CONFIG.arcade.quickDrawRounds) {
  const game = {
    rounds,
    round: 0,
    state: 'waiting', // 'waiting' (hold) | 'go' (hit it) | 'done'
    waitLeft: 0,
    times: [], // reaction time per round, in ms
    falseStarts: 0,
    done: false,
  };
  armQuickDraw(game, rng);
  return game;
}

// Set up the next round with a randomised hold, so it can't be anticipated.
export function armQuickDraw(game, rng) {
  const cfg = CONFIG.arcade;
  game.state = 'waiting';
  game.waitLeft = cfg.quickDrawHoldMinMs + rng() * (cfg.quickDrawHoldMaxMs - cfg.quickDrawHoldMinMs);
  game.elapsed = 0;
  return game;
}

// Advance by `dtMs`. Flips 'waiting' to 'go' once the hold runs out, and times
// out a round the player never answers.
export function tickQuickDraw(game, dtMs) {
  if (!game || game.done) return game;
  if (game.state === 'waiting') {
    game.waitLeft -= dtMs;
    if (game.waitLeft <= 0) {
      game.state = 'go';
      game.elapsed = 0;
    }
    return game;
  }
  if (game.state === 'go') {
    game.elapsed += dtMs;
    if (game.elapsed >= CONFIG.arcade.quickDrawTimeoutMs) {
      recordQuickDraw(game, CONFIG.arcade.quickDrawTimeoutMs);
    }
  }
  return game;
}

function recordQuickDraw(game, ms) {
  game.times.push(Math.min(ms, CONFIG.arcade.quickDrawTimeoutMs));
  game.round++;
  if (game.round >= game.rounds) {
    game.state = 'done';
    game.done = true;
  }
}

// Hit the button. Too early and the round is scored at the worst possible time.
export function reactQuickDraw(game, rng) {
  if (!game || game.done) return { result: 'invalid' };
  if (game.state === 'waiting') {
    game.falseStarts++;
    recordQuickDraw(game, CONFIG.arcade.quickDrawTimeoutMs);
    if (!game.done) armQuickDraw(game, rng);
    return { result: 'early' };
  }
  const ms = game.elapsed;
  recordQuickDraw(game, ms);
  if (!game.done) armQuickDraw(game, rng);
  return { result: 'hit', ms };
}

export function averageReaction(times) {
  if (!times.length) return CONFIG.arcade.quickDrawTimeoutMs;
  return times.reduce((a, b) => a + b, 0) / times.length;
}

// Payout scales off the target time. Hitting the target or better pays the
// maximum; dawdling drops toward the floor but never below it.
export function quickDrawPayout(times) {
  const cfg = CONFIG.arcade;
  const avg = averageReaction(times);
  if (avg <= 0) return cfg.quickDrawMaxPayout;
  const ratio = Math.min(1, cfg.quickDrawTargetMs / avg);
  return Math.max(cfg.quickDrawMinPayout, Math.round(cfg.quickDrawMaxPayout * ratio));
}

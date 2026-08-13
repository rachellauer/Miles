import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createMatchGame, flipCard, resolveFlips, matchPayout, MATCH_FACES,
  createHighLow, guessHighLow, cashOut, clampBet, LOW_CARD, HIGH_CARD,
  REEL_SYMBOLS, symbolById, spinReels, reelPayout,
  createQuickDraw, tickQuickDraw, reactQuickDraw, quickDrawPayout, averageReaction,
} from '../src/arcade.js';
import { makeRng } from '../src/rng.js';
import { CONFIG } from '../src/config.js';

// Play a match game perfectly by peeking at the deck — used to exercise the
// win path without depending on luck.
function solve(game) {
  while (!game.done) {
    const first = game.cards.findIndex((c) => !c.matched && !c.revealed);
    const second = game.cards.findIndex(
      (c, i) => i !== first && !c.matched && !c.revealed && c.face === game.cards[first].face
    );
    flipCard(game, first);
    flipCard(game, second);
    resolveFlips(game);
  }
  return game;
}

// ── Critter Match ──────────────────────────────────────────────────────────

test('a new match game deals two of every face, face down', () => {
  const game = createMatchGame(makeRng(1), 6);
  assert.equal(game.cards.length, 12);
  assert.equal(game.pairs, 6);
  assert.ok(game.cards.every((c) => !c.revealed && !c.matched));
  const tally = {};
  for (const c of game.cards) tally[c.face] = (tally[c.face] ?? 0) + 1;
  assert.ok(Object.values(tally).every((n) => n === 2), 'every face appears exactly twice');
});

test('the deck is shuffled, but the same seed deals the same game', () => {
  const a = createMatchGame(makeRng(7), 6).cards.map((c) => c.face);
  const b = createMatchGame(makeRng(7), 6).cards.map((c) => c.face);
  const c = createMatchGame(makeRng(8), 6).cards.map((c) => c.face);
  assert.deepEqual(a, b, 'same seed, same deal');
  assert.notDeepEqual(a, c, 'different seed, different deal');
});

test('the deck never asks for more pairs than there are faces', () => {
  const game = createMatchGame(makeRng(1), 999);
  assert.equal(game.pairs, MATCH_FACES.length);
  assert.equal(game.cards.length, MATCH_FACES.length * 2);
});

test('turning over a matching pair keeps them face up', () => {
  const game = createMatchGame(makeRng(2), 6);
  const first = 0;
  const second = game.cards.findIndex((c, i) => i !== first && c.face === game.cards[first].face);
  assert.equal(flipCard(game, first).result, 'flipped');
  assert.equal(flipCard(game, second).result, 'match');
  assert.ok(game.cards[first].matched && game.cards[second].matched);
  assert.equal(game.matched, 1);
  assert.equal(game.moves, 1);
});

test('a mismatch counts as a move and flips back on resolve', () => {
  const game = createMatchGame(makeRng(3), 6);
  const first = 0;
  const other = game.cards.findIndex((c, i) => i !== first && c.face !== game.cards[first].face);
  flipCard(game, first);
  assert.equal(flipCard(game, other).result, 'mismatch');
  assert.equal(game.moves, 1);
  assert.equal(game.matched, 0);

  resolveFlips(game);
  assert.ok(!game.cards[first].revealed && !game.cards[other].revealed);
  assert.equal(game.flipped.length, 0);
});

test('you cannot flip a third card before resolving', () => {
  const game = createMatchGame(makeRng(4), 6);
  const first = 0;
  const other = game.cards.findIndex((c, i) => i !== first && c.face !== game.cards[first].face);
  flipCard(game, first);
  flipCard(game, other);
  const third = game.cards.findIndex((c, i) => i !== first && i !== other);
  assert.equal(flipCard(game, third).result, 'wait');
  assert.equal(game.cards[third].revealed, false);
});

test('flipping the same card twice, or a matched one, is rejected', () => {
  const game = createMatchGame(makeRng(5), 6);
  flipCard(game, 0);
  assert.equal(flipCard(game, 0).result, 'invalid', 'same card again');
  const partner = game.cards.findIndex((c, i) => i !== 0 && c.face === game.cards[0].face);
  flipCard(game, partner);
  assert.equal(flipCard(game, 0).result, 'invalid', 'already matched');
});

test('out-of-range indices are rejected', () => {
  const game = createMatchGame(makeRng(6), 6);
  for (const i of [-1, 99, 1.5, null, undefined, 'a']) {
    assert.equal(flipCard(game, i).result, 'invalid', `index ${i}`);
  }
});

test('finding every pair finishes the game', () => {
  const game = solve(createMatchGame(makeRng(9), 6));
  assert.equal(game.done, true);
  assert.equal(game.matched, 6);
  assert.equal(game.moves, 6, 'a perfect solve takes one move per pair');
  assert.ok(game.cards.every((c) => c.matched));
});

test('a finished game refuses further flips', () => {
  const game = solve(createMatchGame(makeRng(10), 6));
  assert.equal(flipCard(game, 0).result, 'invalid');
});

test('resolveFlips is safe on a fresh or missing game', () => {
  const game = createMatchGame(makeRng(11), 6);
  resolveFlips(game);
  assert.equal(game.flipped.length, 0);
  assert.doesNotThrow(() => resolveFlips(null));
});

test('a perfect game pays the maximum, a sloppy one pays the floor', () => {
  const cfg = CONFIG.arcade;
  assert.equal(matchPayout(6, 6), cfg.matchMaxPayout);
  assert.equal(matchPayout(500, 6), cfg.matchMinPayout, 'never below the floor');
  const middling = matchPayout(12, 6);
  assert.ok(middling > cfg.matchMinPayout && middling < cfg.matchMaxPayout, `got ${middling}`);
});

test('payout never rewards impossible move counts', () => {
  const cfg = CONFIG.arcade;
  assert.equal(matchPayout(0, 6), cfg.matchMinPayout);
  assert.equal(matchPayout(-5, 6), cfg.matchMinPayout);
  assert.equal(matchPayout(1, 6), cfg.matchMaxPayout, 'capped, never more than the max');
});

test('payout falls as moves rise', () => {
  let last = Infinity;
  for (let moves = 6; moves <= 40; moves++) {
    const pay = matchPayout(moves, 6);
    assert.ok(pay <= last, `payout rose at ${moves} moves`);
    last = pay;
  }
});

// ── Lucky Streak ───────────────────────────────────────────────────────────

test('a new game deals a card and stakes the bet', () => {
  const game = createHighLow(makeRng(1), 500);
  assert.ok(game.current >= LOW_CARD && game.current <= HIGH_CARD);
  assert.equal(game.pot, 500);
  assert.equal(game.streak, 0);
  assert.equal(game.done, false);
});

test('a correct guess doubles the pot and extends the streak', () => {
  // Try seeds until one gives a first-round win, then check the maths.
  let game = null;
  for (let seed = 1; seed <= 60 && !game; seed++) {
    const rng = makeRng(seed);
    const g = createHighLow(rng, 100);
    const r = guessHighLow(g, 'high', rng);
    if (r.result === 'won') game = g;
  }
  assert.ok(game, 'no winning seed found');
  assert.equal(game.pot, 200);
  assert.equal(game.streak, 1);
  assert.equal(game.done, false);
});

test('a wrong guess busts the pot immediately', () => {
  let game = null;
  for (let seed = 1; seed <= 60 && !game; seed++) {
    const rng = makeRng(seed);
    const g = createHighLow(rng, 100);
    const r = guessHighLow(g, 'high', rng);
    if (r.result === 'lost') game = g;
  }
  assert.ok(game, 'no losing seed found');
  assert.equal(game.pot, 0);
  assert.equal(game.done, true);
  assert.equal(game.outcome, 'lost');
  assert.equal(cashOut(game), 0, 'busting pays nothing');
});

test('the guess is always resolved against a different card', () => {
  // A tie would be unguessable, so it must never decide a round.
  for (let seed = 1; seed <= 200; seed++) {
    const rng = makeRng(seed);
    const game = createHighLow(rng, 100);
    const before = game.current;
    const r = guessHighLow(game, 'high', rng);
    if (r.result === 'push') continue;
    assert.notEqual(game.current, before, `seed ${seed} resolved on a tie`);
  }
});

test('a run of wins is capped, and the pot is still paid out', () => {
  const cfg = CONFIG.arcade;
  let game = null;
  for (let seed = 1; seed <= 4000 && !game; seed++) {
    const rng = makeRng(seed);
    const g = createHighLow(rng, 100);
    // Always guess whichever way the odds favour, to reach the cap sometimes.
    while (!g.done) {
      const choice = g.current <= (LOW_CARD + HIGH_CARD) / 2 ? 'high' : 'low';
      guessHighLow(g, choice, rng);
    }
    if (g.outcome === 'capped') game = g;
  }
  assert.ok(game, 'never reached the streak cap');
  assert.equal(game.streak, cfg.highLowMaxStreak);
  assert.equal(game.pot, 100 * 2 ** cfg.highLowMaxStreak);
  assert.equal(cashOut(game), game.pot, 'a capped run still pays');
});

test('cashing out early keeps the pot and closes the game', () => {
  const game = createHighLow(makeRng(1), 300);
  assert.equal(cashOut(game), 300, 'walking away immediately returns the stake');
  assert.equal(game.done, true);
  assert.equal(game.outcome, 'cashed');
});

test('a finished game refuses further guesses', () => {
  const game = createHighLow(makeRng(1), 100);
  cashOut(game);
  assert.equal(guessHighLow(game, 'high', makeRng(1)).result, 'invalid');
});

test('nonsense guesses are rejected', () => {
  const game = createHighLow(makeRng(1), 100);
  for (const choice of ['sideways', '', null, 5]) {
    assert.equal(guessHighLow(game, choice, makeRng(1)).result, 'invalid');
  }
  assert.equal(game.streak, 0, 'and change nothing');
});

test('cashOut copes with no game at all', () => {
  assert.equal(cashOut(null), 0);
});

test('clampBet keeps stakes inside what you can afford', () => {
  const cfg = CONFIG.arcade;
  assert.equal(clampBet(10_000, 500), 500);
  assert.equal(clampBet(10_000, 5), cfg.highLowMinBet, 'raised to the minimum');
  assert.equal(clampBet(300, 10_000), 300, 'never more than you carry');
  assert.equal(clampBet(10_000_000, 10_000_000), cfg.highLowMaxBet, 'house limit');
  assert.equal(clampBet(50, 100), 0, 'too poor to play at all');
  assert.equal(clampBet(0, 500), 0);
});

test('clampBet always returns a whole number of bells', () => {
  for (const wanted of [150.7, 999.999, 100.5]) {
    const bet = clampBet(10_000, wanted);
    assert.equal(bet, Math.floor(bet));
  }
});

// ── Lucky Reels ────────────────────────────────────────────────────────────

test('a spin returns three real symbols', () => {
  const rng = makeRng(1);
  const ids = REEL_SYMBOLS.map((s) => s.id);
  for (let i = 0; i < 300; i++) {
    const reels = spinReels(rng);
    assert.equal(reels.length, 3);
    for (const r of reels) assert.ok(ids.includes(r), `unknown symbol ${r}`);
  }
});

test('the same seed spins the same reels', () => {
  assert.deepEqual(spinReels(makeRng(5)), spinReels(makeRng(5)));
});

test('rare symbols really are rarer', () => {
  const rng = makeRng(3);
  const counts = {};
  for (let i = 0; i < 20_000; i++) {
    for (const s of spinReels(rng)) counts[s] = (counts[s] ?? 0) + 1;
  }
  // cherry is weighted 9, seven only 1.
  assert.ok(counts.cherry > counts.seven * 4, `cherry ${counts.cherry} vs seven ${counts.seven}`);
  // Every symbol should still turn up sometimes, or its paytable row is dead.
  for (const sym of REEL_SYMBOLS) {
    assert.ok(counts[sym.id] > 0, `${sym.id} never appeared`);
  }
});

test('three alike pays the three-of-a-kind rate', () => {
  const bet = 100;
  for (const sym of REEL_SYMBOLS) {
    const result = reelPayout([sym.id, sym.id, sym.id], bet);
    assert.equal(result.multiplier, sym.three, `${sym.id} three-of-a-kind`);
    assert.equal(result.winnings, bet * sym.three);
    assert.equal(result.kind, sym.id === 'seven' ? 'jackpot' : 'three');
  }
});

test('exactly two alike pays the pair rate, in any position', () => {
  const bet = 100;
  const pairRate = symbolById('leaf').two;
  for (const reels of [['leaf', 'leaf', 'star'], ['leaf', 'star', 'leaf'], ['star', 'leaf', 'leaf']]) {
    const result = reelPayout(reels, bet);
    assert.equal(result.kind, 'two', reels.join('/'));
    assert.equal(result.symbol, 'leaf');
    assert.equal(result.winnings, bet * pairRate);
  }
});

test('three different symbols pay nothing', () => {
  const result = reelPayout(['cherry', 'leaf', 'star'], 100);
  assert.equal(result.kind, 'none');
  assert.equal(result.winnings, 0);
});

test('a pair of a symbol that does not pay on pairs reads as a loss', () => {
  // Otherwise the UI would announce a "win" worth nothing.
  const nonPaying = REEL_SYMBOLS.filter((s) => s.two === 0);
  assert.ok(nonPaying.length > 0, 'the table should have non-paying pairs');
  for (const sym of nonPaying) {
    const result = reelPayout([sym.id, sym.id, 'star'], 100);
    assert.equal(result.kind, 'none', `${sym.id} pair`);
    assert.equal(result.winnings, 0);
  }
});

test('a malformed spin pays nothing rather than throwing', () => {
  for (const bad of [null, [], ['cherry'], ['a', 'b', 'c', 'd']]) {
    assert.equal(reelPayout(bad, 100).winnings, 0);
  }
});

test('winnings are always whole bells', () => {
  const rng = makeRng(4);
  for (let i = 0; i < 500; i++) {
    const w = reelPayout(spinReels(rng), 133).winnings;
    assert.equal(w, Math.floor(w), 'fractional bells would corrupt the balance');
  }
});

// The one that actually matters: a machine paying back more than it takes would
// be an infinite bell farm, making every other way of earning pointless.
test('the reels pay back less than they take, over a long run', () => {
  const rng = makeRng(99);
  const bet = 100;
  const spins = 200_000;
  let staked = 0;
  let returned = 0;
  for (let i = 0; i < spins; i++) {
    staked += bet;
    returned += reelPayout(spinReels(rng), bet).winnings;
  }
  const rtp = returned / staked;
  assert.ok(rtp < 1, `return to player is ${rtp.toFixed(3)} — the machine is a money printer`);
  assert.ok(rtp > 0.4, `return to player is only ${rtp.toFixed(3)} — punishingly stingy`);
});

// ── Quick Draw ─────────────────────────────────────────────────────────────

test('a new game starts holding, with a randomised wait', () => {
  const cfg = CONFIG.arcade;
  const game = createQuickDraw(makeRng(1));
  assert.equal(game.state, 'waiting');
  assert.equal(game.round, 0);
  assert.ok(game.waitLeft >= cfg.quickDrawHoldMinMs && game.waitLeft <= cfg.quickDrawHoldMaxMs);
});

test('the hold varies between rounds so it cannot be anticipated', () => {
  const waits = new Set();
  for (let seed = 1; seed <= 20; seed++) waits.add(Math.round(createQuickDraw(makeRng(seed)).waitLeft));
  assert.ok(waits.size > 10, `only ${waits.size} distinct holds across 20 seeds`);
});

test('the signal comes only after the hold elapses', () => {
  const game = createQuickDraw(makeRng(2));
  const hold = game.waitLeft;
  tickQuickDraw(game, hold - 10);
  assert.equal(game.state, 'waiting');
  tickQuickDraw(game, 20);
  assert.equal(game.state, 'go');
  assert.equal(game.elapsed, 0, 'the clock starts at the signal');
});

test('reacting after the signal records the elapsed time', () => {
  const rng = makeRng(3);
  const game = createQuickDraw(rng);
  tickQuickDraw(game, game.waitLeft + 1);
  tickQuickDraw(game, 240);
  const result = reactQuickDraw(game, rng);
  assert.equal(result.result, 'hit');
  assert.ok(Math.abs(result.ms - 240) < 2, `recorded ${result.ms}`);
  assert.equal(game.round, 1);
});

test('jumping the gun scores the round at the worst time', () => {
  const rng = makeRng(4);
  const game = createQuickDraw(rng);
  const result = reactQuickDraw(game, rng); // still holding
  assert.equal(result.result, 'early');
  assert.equal(game.falseStarts, 1);
  assert.equal(game.times[0], CONFIG.arcade.quickDrawTimeoutMs);
  assert.equal(game.state, 'waiting', 'and it re-arms for the next round');
});

test('a round you never answer times out on its own', () => {
  const rng = makeRng(5);
  const game = createQuickDraw(rng);
  tickQuickDraw(game, game.waitLeft + 1);
  tickQuickDraw(game, CONFIG.arcade.quickDrawTimeoutMs + 50);
  assert.equal(game.times.length, 1);
  assert.equal(game.times[0], CONFIG.arcade.quickDrawTimeoutMs);
});

test('the game ends after the configured number of rounds', () => {
  const rng = makeRng(6);
  const game = createQuickDraw(rng);
  for (let i = 0; i < game.rounds; i++) {
    tickQuickDraw(game, game.waitLeft + 1);
    tickQuickDraw(game, 200);
    reactQuickDraw(game, rng);
  }
  assert.equal(game.done, true);
  assert.equal(game.state, 'done');
  assert.equal(game.times.length, CONFIG.arcade.quickDrawRounds);
  assert.equal(reactQuickDraw(game, rng).result, 'invalid', 'no play after the end');
});

test('recorded times never exceed the timeout', () => {
  const rng = makeRng(7);
  const game = createQuickDraw(rng);
  tickQuickDraw(game, game.waitLeft + 1);
  tickQuickDraw(game, 99_999);
  assert.ok(game.times[0] <= CONFIG.arcade.quickDrawTimeoutMs);
});

test('a sharp average pays the maximum, a slow one the floor', () => {
  const cfg = CONFIG.arcade;
  assert.equal(quickDrawPayout([200, 200, 200]), cfg.quickDrawMaxPayout, 'beating the target caps out');
  assert.equal(quickDrawPayout([cfg.quickDrawTargetMs]), cfg.quickDrawMaxPayout);
  assert.equal(quickDrawPayout([cfg.quickDrawTimeoutMs, cfg.quickDrawTimeoutMs]),
    Math.max(cfg.quickDrawMinPayout, Math.round(cfg.quickDrawMaxPayout * (cfg.quickDrawTargetMs / cfg.quickDrawTimeoutMs))));
  assert.ok(quickDrawPayout([]) >= cfg.quickDrawMinPayout);
});

test('payout falls as reaction time rises', () => {
  let last = Infinity;
  for (let ms = 200; ms <= 2000; ms += 50) {
    const pay = quickDrawPayout([ms]);
    assert.ok(pay <= last, `payout rose at ${ms}ms`);
    last = pay;
  }
});

test('averageReaction handles an empty run', () => {
  assert.equal(averageReaction([]), CONFIG.arcade.quickDrawTimeoutMs);
  assert.equal(averageReaction([100, 300]), 200);
});

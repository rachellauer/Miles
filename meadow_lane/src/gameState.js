// Authoritative game state + the transitions between them. No DOM/Three.js —
// game.js owns rendering and input and drives this machine, so the whole thing
// is integration-testable.
import { CONFIG } from './config.js';
import { generateWorld, buildingNearDoor } from './world.js';
import { createPlayer, movePlayer, movePlayerInRoom } from './player.js';
import { readClock } from './clock.js';
import { serialize, deserialize } from './save.js';
import { makeRng } from './rng.js';
import { createVillagers, updateVillagers, nearestVillager, greet } from './villagers.js';
import { pickLine, friendshipNote } from './dialogue.js';
import {
  spawnCritters,
  updateCritters,
  nearestCritter,
  waterInFront,
  castLine,
  updateFishing,
  hookFish,
  swingNet,
} from './critters.js';
import { createInventory, addItem, makeItem, isFull, deserializeInventory, removeAt, itemAt } from './inventory.js';
import { spawnMaterials, nearestMaterial } from './materials.js';
import { RECIPES, STARTER_RECIPES, recipeById, craft, canCraft, learnRandom, validRecipeIds } from './recipes.js';
import {
  createMatchGame, flipCard, resolveFlips, matchPayout,
  createHighLow, guessHighLow, cashOut, clampBet,
  spinReels, reelPayout,
  createQuickDraw, tickQuickDraw, reactQuickDraw, quickDrawPayout,
} from './arcade.js';
import { createFrogger, hopFrog, stepFrogger, froggerPayout } from './frogger.js';
import { createSnake, setDirection, stepSnake, snakePayout } from './snake.js';
import { createBreakout, movePaddle, stepBreakout, breakoutPayout } from './breakout.js';
import { earnBells, canAfford, spendBells } from './economy.js';
import { shopCatalog, sellSlot, sellAllCritters, buy } from './shop.js';
import { donateSlot, donateAll, museumStatus } from './museum.js';
import {
  createHouse, deserializeHouse, placeItem, removeItem, furnitureNear,
  takeLoan, payDebt, roomSize,
} from './house.js';

// Modes: 'village' | 'interior' | 'shop' | 'dialogue'
export class GameState {
  constructor({ seed = 1, nowMs = 0 } = {}) {
    this.world = generateWorld(seed);
    this.player = createPlayer(this.world.spawn);
    this.villagers = createVillagers(this.world);
    // A separate rng stream from world generation, so villager wandering can
    // never shift the village layout.
    this.rng = makeRng((seed * 2654435761) >>> 0 || 1);
    this.mode = 'village';
    this.bells = 0;
    this.clock = readClock(nowMs);
    this.lastDayKey = this.clock.dayKey;
    this.newDay = false; // set for one tick when the calendar day rolls over
    this.prompt = null; // { kind, label, target } — what E would do right now
    this.dialogue = null; // { villager, line, note } while a chat is on screen
    this.toolHint = null; // what the tool key would do from here

    this._id = 0;
    this.inventory = createInventory();
    // You arrive with both tools — the shop is for selling your catch and
    // furnishing the house, not for gating the core loop behind a grind.
    this.tools = ['rod', 'net'];
    this.equipped = 'rod';
    this.fishing = null; // active cast, see src/critters.js
    this.lastCatch = null; // one-shot result for the renderer to announce
    this.critters = spawnCritters(this.world, this.clock, this.rng, () => this.nextId());
    this.materials = spawnMaterials(this.world, this.rng, () => this.nextId());
    this.knownRecipes = [...STARTER_RECIPES];
    this.arcade = null; // { kind: 'match'|'highlow', game } while a cabinet is running
    this.donations = new Set(); // species ids donated to the museum
    this.house = createHouse();
    // Where you're standing indoors, kept apart from your village position so
    // stepping outside puts you back on the doorstep, not in the middle of a field.
    this.indoors = { x: 0, z: 2, yaw: 0, speed: 0, moving: false, running: false };
  }

  // --- shop --------------------------------------------------------------
  shopStock() {
    return shopCatalog(this.clock.dayKey);
  }

  sellOne(index) {
    const result = sellSlot(this.bells, this.inventory, index);
    if (!result) return { error: 'empty' };
    this.bells = result.bells;
    return { sold: result.sold };
  }

  sellCatch() {
    const result = sellAllCritters(this.bells, this.inventory);
    this.bells = result.bells;
    return result;
  }

  // --- museum ------------------------------------------------------------
  // Donate the critter in one pocket slot to the museum.
  donate(index) {
    return donateSlot(this.donations, this.inventory, index);
  }

  // Donate every new species you're carrying at once.
  donateAllNew() {
    return donateAll(this.donations, this.inventory);
  }

  // Collection progress for the museum screen.
  collectionStatus() {
    return museumStatus(this.donations);
  }

  buyFromShop(entry) {
    const result = buy(this.bells, this.inventory, entry, this.tools);
    if (result.error) return result;
    this.bells = result.bells;
    if (result.tool && !this.tools.includes(result.tool)) this.tools.push(result.tool);
    return result;
  }

  // --- house -------------------------------------------------------------
  roomSize() {
    return roomSize(this.house.tier);
  }

  // Place the furniture in inventory slot `index` at a spot in the room.
  placeFurniture(index, x, z) {
    const item = itemAt(this.inventory, index);
    if (!item || item.kind !== 'furniture') return { error: 'not_furniture' };
    const placed = placeItem(this.house, item.id, x, z);
    if (!placed) return { error: 'blocked' };
    removeAt(this.inventory, index);
    return { placed, item };
  }

  // Pick a piece back up, if you have a pocket free for it.
  pickUpFurniture(x, z) {
    const near = furnitureNear(this.house, x, z);
    if (!near) return { error: 'nothing_there' };
    if (isFull(this.inventory)) return { error: 'full' };
    const itemId = removeItem(this.house, near.id);
    const item = makeItem('furniture', itemId);
    addItem(this.inventory, item);
    return { item };
  }

  borrowForUpgrade() {
    return takeLoan(this.house);
  }

  repayLoan(amount) {
    const result = payDebt(this.house, this.bells, amount);
    if (result.error) return result;
    this.bells = result.bells;
    return result;
  }

  nextId() {
    return ++this._id;
  }

  // Rebuild from a validated save. Returns a fresh GameState so a bad save can
  // never half-apply onto a live one.
  static fromSave(raw, nowMs = 0) {
    const data = deserialize(raw);
    if (!data) return null;
    const game = new GameState({ seed: data.seed, nowMs });
    game.player.x = data.player.x;
    game.player.z = data.player.z;
    game.player.yaw = data.player.yaw;
    game.bells = data.bells;
    game.lastDayKey = data.lastDayKey ?? game.clock.dayKey;
    // Re-apply remembered friendships onto the freshly built roster, ignoring
    // any villager id the save mentions that no longer exists.
    for (const saved of data.villagers) {
      const v = game.villagers.find((x) => x.id === saved.id);
      if (!v) continue;
      v.friendship = saved.friendship;
      v.lastGreetDay = saved.lastGreetDay;
    }
    game.inventory = deserializeInventory(data.inventory);
    game.donations = new Set(data.donations);
    game.house = deserializeHouse(data.house);
    // A save that somehow knows nothing still gets the starters back, so the
    // workbench is never empty.
    game.knownRecipes = data.knownRecipes.length ? data.knownRecipes : [...STARTER_RECIPES];
    // An empty tool list would leave you unable to do anything, so fall back.
    game.tools = data.tools.length ? data.tools : ['rod', 'net'];
    game.equipped = game.tools.includes(data.equipped) ? data.equipped : game.tools[0];
    return game;
  }

  toSave() {
    return serialize(this);
  }

  // --- per-frame ---------------------------------------------------------
  // `nowMs` is the wall clock, read once per frame by the renderer.
  tick(nowMs, keys, dt) {
    this.clock = readClock(nowMs);
    this.newDay = this.clock.dayKey !== this.lastDayKey;
    if (this.newDay) this.onNewDay(this.clock.dayKey);

    if (this.mode === 'village') {
      movePlayer(this.world, this.player, keys, dt);
      updateVillagers(this.villagers, this.world, this.clock, this.rng, dt);
      updateCritters(this.critters, this.world, this.player, dt, this.rng);
      if (this.fishing) {
        updateFishing(this.fishing, dt);
        // A cast that timed out clears itself once the renderer has shown why.
        if (this.fishing.state === 'done' && this.fishing.result === 'missed') {
          this.lastCatch = { result: 'missed' };
          this.fishing = null;
        }
      }
      this.prompt = this.findPrompt();
      this.toolHint = this.findToolHint();
    } else if (this.mode === 'interior') {
      movePlayerInRoom(this.indoors, keys, dt, this.roomSize() / 2);
      this.prompt = this.findInteriorPrompt();
      this.toolHint = null;
    } else {
      // Village life pauses while you're mid-conversation or in the shop.
      this.prompt = null;
      this.toolHint = null;
    }
    return this;
  }

  // Indoors, E either picks up whatever you're standing on or puts down the
  // first piece of furniture in your pockets.
  findInteriorPrompt() {
    const near = furnitureNear(this.house, this.indoors.x, this.indoors.z);
    if (near) {
      const item = makeItem('furniture', near.itemId);
      return { kind: 'pickup', label: `Pick up ${item?.name ?? 'it'}`, target: near };
    }
    const slot = this.inventory.slots.findIndex((s) => s && s.kind === 'furniture');
    if (slot !== -1) {
      return {
        kind: 'place',
        label: `Place ${this.inventory.slots[slot].name}`,
        target: slot,
      };
    }
    return null;
  }

  // What the tool key (F) would do from here — shown next to the E prompt.
  findToolHint() {
    if (this.equipped === 'rod') {
      if (this.fishing) {
        return this.fishing.state === 'bite' ? 'Reel it in!' : 'Waiting for a bite…';
      }
      return waterInFront(this.world, this.player.x, this.player.z, this.player.yaw)
        ? 'Cast a line'
        : null;
    }
    if (this.equipped === 'net') {
      const bug = nearestCritter(
        this.critters, 'bug', this.player.x, this.player.z, CONFIG.critter.netRange
      );
      return bug ? 'Swing the net' : null;
    }
    return null;
  }

  onNewDay(key) {
    this.lastDayKey = key;
    // A fresh set of fish, bugs and materials comes out each day.
    this.critters = spawnCritters(this.world, this.clock, this.rng, () => this.nextId());
    this.materials = spawnMaterials(this.world, this.rng, () => this.nextId());
    this.fishing = null;
  }

  // --- arcade ------------------------------------------------------------
  // Critter Match: pay the fee up front, so the payout at the end is pure profit
  // or loss depending on how well you played.
  startMatch() {
    const fee = CONFIG.arcade.matchFee;
    if (!canAfford(this.bells, fee)) return { error: 'poor', fee };
    this.bells = spendBells(this.bells, fee);
    this.arcade = { kind: 'match', game: createMatchGame(this.rng), paid: fee };
    return { started: true, game: this.arcade.game };
  }

  flipMatchCard(index) {
    if (this.arcade?.kind !== 'match') return { result: 'invalid' };
    return flipCard(this.arcade.game, index);
  }

  resolveMatchFlips() {
    if (this.arcade?.kind === 'match') resolveFlips(this.arcade.game);
  }

  // Collect the prize once every pair is found. Returns null if still playing.
  finishMatch() {
    if (this.arcade?.kind !== 'match') return null;
    const { game } = this.arcade;
    if (!game.done) return null;
    const prize = matchPayout(game.moves, game.pairs);
    this.bells = earnBells(this.bells, prize);
    this.arcade = null;
    return { prize, moves: game.moves, pairs: game.pairs };
  }

  // Lucky Streak: the stake leaves your pocket immediately and only comes back
  // if you cash out, so a loss can never be undone by walking away.
  startHighLow(wantedBet) {
    const bet = clampBet(this.bells, wantedBet);
    if (!bet) return { error: 'poor', min: CONFIG.arcade.highLowMinBet };
    this.bells = spendBells(this.bells, bet);
    this.arcade = { kind: 'highlow', game: createHighLow(this.rng, bet) };
    return { started: true, game: this.arcade.game };
  }

  guessHighLow(choice) {
    if (this.arcade?.kind !== 'highlow') return { result: 'invalid' };
    return guessHighLow(this.arcade.game, choice, this.rng);
  }

  // Walk away with the pot. Busting pays nothing, which cashOut already knows.
  collectHighLow() {
    if (this.arcade?.kind !== 'highlow') return null;
    const winnings = cashOut(this.arcade.game);
    const { bet, streak } = this.arcade.game;
    if (winnings > 0) this.bells = earnBells(this.bells, winnings);
    this.arcade = null;
    return { winnings, bet, streak };
  }

  // Lucky Reels: one stake, one spin, paid out immediately.
  spinReels(wantedBet) {
    const cfg = CONFIG.arcade;
    const max = Math.min(this.bells, cfg.reelsMaxBet);
    if (max < cfg.reelsMinBet) return { error: 'poor', min: cfg.reelsMinBet };
    const bet = Math.max(cfg.reelsMinBet, Math.min(Math.floor(wantedBet), max));

    this.bells = spendBells(this.bells, bet);
    const reels = spinReels(this.rng);
    const result = reelPayout(reels, bet);
    if (result.winnings > 0) this.bells = earnBells(this.bells, result.winnings);
    return { reels, bet, ...result };
  }

  // Quick Draw: pay the fee, then three rounds of reaction time.
  startQuickDraw() {
    const fee = CONFIG.arcade.quickDrawFee;
    if (!canAfford(this.bells, fee)) return { error: 'poor', fee };
    this.bells = spendBells(this.bells, fee);
    this.arcade = { kind: 'quickdraw', game: createQuickDraw(this.rng), paid: fee };
    return { started: true, game: this.arcade.game };
  }

  // Driven by the renderer's frame loop, in milliseconds.
  tickQuickDraw(dtMs) {
    if (this.arcade?.kind !== 'quickdraw') return null;
    return tickQuickDraw(this.arcade.game, dtMs);
  }

  hitQuickDraw() {
    if (this.arcade?.kind !== 'quickdraw') return { result: 'invalid' };
    return reactQuickDraw(this.arcade.game, this.rng);
  }

  finishQuickDraw() {
    if (this.arcade?.kind !== 'quickdraw') return null;
    const { game } = this.arcade;
    if (!game.done) return null;
    const prize = quickDrawPayout(game.times);
    this.bells = earnBells(this.bells, prize);
    const summary = { prize, times: [...game.times], falseStarts: game.falseStarts };
    this.arcade = null;
    return summary;
  }

  // Hop Home: pay once, then play until you run out of lives or fill the bays.
  startFrogger(level = 1) {
    const fee = CONFIG.arcade.froggerFee;
    if (!canAfford(this.bells, fee)) return { error: 'poor', fee };
    this.bells = spendBells(this.bells, fee);
    this.arcade = { kind: 'frogger', game: createFrogger(this.rng, level), paid: fee };
    return { started: true, game: this.arcade.game };
  }

  hopFrogger(dx, dy) {
    if (this.arcade?.kind !== 'frogger') return { result: 'invalid' };
    return hopFrog(this.arcade.game, dx, dy);
  }

  tickFrogger(dt) {
    if (this.arcade?.kind !== 'frogger') return null;
    return stepFrogger(this.arcade.game, dt);
  }

  // Cash in once the round is over — either way, the score is yours.
  finishFrogger() {
    if (this.arcade?.kind !== 'frogger') return null;
    const { game } = this.arcade;
    if (game.state === 'playing') return null;
    const prize = froggerPayout(game.score);
    this.bells = earnBells(this.bells, prize);
    const summary = { prize, score: game.score, won: game.state === 'won', level: game.level };
    this.arcade = null;
    return summary;
  }

  // Garden Snake.
  startSnake() {
    const fee = CONFIG.arcade.snakeFee;
    if (!canAfford(this.bells, fee)) return { error: 'poor', fee };
    this.bells = spendBells(this.bells, fee);
    this.arcade = { kind: 'snake', game: createSnake(this.rng), paid: fee };
    return { started: true, game: this.arcade.game };
  }

  turnSnake(dx, dy) {
    if (this.arcade?.kind !== 'snake') return { result: 'invalid' };
    return setDirection(this.arcade.game, dx, dy);
  }

  tickSnake(dt) {
    if (this.arcade?.kind !== 'snake') return null;
    return stepSnake(this.arcade.game, dt, this.rng);
  }

  finishSnake() {
    if (this.arcade?.kind !== 'snake') return null;
    const { game } = this.arcade;
    if (game.state === 'playing') return null;
    const prize = snakePayout(game.score);
    this.bells = earnBells(this.bells, prize);
    const summary = { prize, score: game.score, won: game.state === 'won', length: game.snake.length };
    this.arcade = null;
    return summary;
  }

  // Brick Bash.
  startBreakout() {
    const fee = CONFIG.arcade.breakoutFee;
    if (!canAfford(this.bells, fee)) return { error: 'poor', fee };
    this.bells = spendBells(this.bells, fee);
    this.arcade = { kind: 'breakout', game: createBreakout(this.rng), paid: fee };
    return { started: true, game: this.arcade.game };
  }

  aimPaddle(x) {
    if (this.arcade?.kind !== 'breakout') return null;
    return movePaddle(this.arcade.game, x);
  }

  tickBreakout(dt) {
    if (this.arcade?.kind !== 'breakout') return null;
    return stepBreakout(this.arcade.game, dt, this.rng);
  }

  finishBreakout() {
    if (this.arcade?.kind !== 'breakout') return null;
    const { game } = this.arcade;
    if (game.state === 'playing') return null;
    const prize = breakoutPayout(game.score);
    this.bells = earnBells(this.bells, prize);
    const summary = { prize, score: game.score, won: game.state === 'won' };
    this.arcade = null;
    return summary;
  }

  // Abandon whatever cabinet is running. A match or quick-draw in progress
  // forfeits its fee; a live bet is cashed out rather than pocketed by the
  // machine. Reels settle within a single spin, so they never need this.
  leaveArcadeGame() {
    if (this.arcade?.kind === 'highlow') return this.collectHighLow();
    this.arcade = null;
    return null;
  }

  // --- crafting ----------------------------------------------------------
  knownRecipeList() {
    return this.knownRecipes.map(recipeById).filter(Boolean);
  }

  learnRecipe(id) {
    if (!recipeById(id) || this.knownRecipes.includes(id)) return false;
    this.knownRecipes.push(id);
    return true;
  }

  craftRecipe(id) {
    if (!this.knownRecipes.includes(id)) return { error: 'unknown' };
    return craft(recipeById(id), this.inventory);
  }

  canCraftRecipe(id) {
    const recipe = recipeById(id);
    return !!recipe && this.knownRecipes.includes(id) && canCraft(recipe, this.inventory);
  }

  // --- tools -------------------------------------------------------------
  swapTool() {
    if (this.tools.length < 2) return this.equipped;
    const i = this.tools.indexOf(this.equipped);
    this.equipped = this.tools[(i + 1) % this.tools.length];
    this.fishing = null; // putting the rod away cancels any cast
    return this.equipped;
  }

  // Put a caught critter in your pockets. Returns what happened so the renderer
  // can say "You caught a Koi!" or "Your pockets are full".
  collect(caught) {
    const item = makeItem(caught.kind, caught.speciesId);
    if (!item) return { result: 'unknown' };
    if (isFull(this.inventory)) return { result: 'full', item };
    addItem(this.inventory, item);
    return { result: 'caught', item };
  }

  // The tool key (F). Casts, strikes, or swings depending on what's in hand.
  useTool() {
    if (this.mode !== 'village') return null;

    if (this.equipped === 'rod') {
      if (this.fishing) {
        // A cast is out — this press is the strike.
        const caught = hookFish(this.fishing);
        if (caught) {
          // Remove the shadow we hooked, so the water reflects the catch.
          const target = this.critters.find((c) => c.id === this.fishing.targetId);
          if (target) target.caught = true;
          this.lastCatch = this.collect(caught);
        } else {
          this.lastCatch = { result: this.fishing.result }; // 'scared'
        }
        this.fishing = null;
        return this.lastCatch.result;
      }

      const spot = waterInFront(this.world, this.player.x, this.player.z, this.player.yaw);
      if (!spot) { this.lastCatch = { result: 'no_water' }; return 'no_water'; }
      const target = nearestCritter(this.critters, 'fish', spot.x, spot.z, 4.5);
      this.fishing = castLine(this.world, this.clock, this.rng, spot, target);
      if (!this.fishing) { this.lastCatch = { result: 'nothing_biting' }; return 'nothing_biting'; }
      return 'cast';
    }

    if (this.equipped === 'net') {
      const caught = swingNet(this.critters, this.player.x, this.player.z);
      this.lastCatch = caught ? this.collect(caught) : { result: 'missed_bug' };
      return this.lastCatch.result;
    }

    return null;
  }

  // Read and clear the one-shot catch result.
  takeCatchResult() {
    const r = this.lastCatch;
    this.lastCatch = null;
    return r;
  }

  // What the interact key would act on from where the player is standing. A
  // neighbour within talking distance always wins over a doorway behind them.
  findPrompt() {
    const v = nearestVillager(this.villagers, this.player.x, this.player.z);
    if (v) return { kind: 'talk', label: `Talk to ${v.name}`, target: v };

    const m = nearestMaterial(this.materials, this.player.x, this.player.z);
    if (m) {
      const item = makeItem('material', m.materialId);
      return { kind: 'gather', label: `Pick up ${item?.name ?? 'it'}`, target: m };
    }

    const b = buildingNearDoor(this.world, this.player.x, this.player.z);
    if (b) {
      const LABELS = { player: 'Go inside', shop: 'Enter the shop', arcade: 'Enter the arcade', museum: 'Enter the museum' };
      const label = LABELS[b.kind] ?? `Knock on ${b.name}`;
      return { kind: 'door', label, target: b };
    }
    return null;
  }

  // --- transitions -------------------------------------------------------
  interact() {
    if (this.mode === 'interior') return this.interactIndoors();
    if (this.mode !== 'village' || !this.prompt) return null;
    const { kind, target } = this.prompt;

    if (kind === 'gather') {
      if (isFull(this.inventory)) { this.lastCatch = { result: 'full' }; return 'full'; }
      const item = makeItem('material', target.materialId);
      if (!item) return null;
      target.taken = true;
      addItem(this.inventory, item);
      this.lastCatch = { result: 'gathered', item };
      return 'gathered';
    }

    if (kind === 'talk') {
      const grew = greet(target, this.clock.dayKey);
      // The first chat of the day is also when a neighbour might pass on a DIY
      // recipe — which is the only way to learn one beyond the two you start with.
      let taught = null;
      if (grew && this.rng() < CONFIG.material.recipeChance) {
        const recipe = learnRandom(this.knownRecipes, this.rng);
        if (recipe) {
          this.knownRecipes.push(recipe.id);
          taught = recipe;
        }
      }
      this.dialogue = {
        villager: target,
        line: pickLine(target, this.clock, this.rng),
        note: grew ? friendshipNote(target) : null,
        taught,
      };
      this.mode = 'dialogue';
      return 'dialogue';
    }

    if (kind === 'door') {
      if (target.kind === 'player') { this.mode = 'interior'; return 'interior'; }
      if (target.kind === 'shop') { this.mode = 'shop'; return 'shop'; }
      if (target.kind === 'arcade') { this.mode = 'arcade'; return 'arcade'; }
      if (target.kind === 'museum') { this.mode = 'museum'; return 'museum'; }
      // Villager doors are locked until M2 gives them occupants to answer.
      return 'locked';
    }
    return null;
  }

  interactIndoors() {
    if (!this.prompt) return null;
    const { kind, target } = this.prompt;
    if (kind === 'pickup') {
      const result = this.pickUpFurniture(this.indoors.x, this.indoors.z);
      this.lastCatch = result.error ? { result: result.error } : { result: 'picked_up', item: result.item };
      return result.error ?? 'picked_up';
    }
    if (kind === 'place') {
      const result = this.placeFurniture(target, this.indoors.x, this.indoors.z);
      this.lastCatch = result.error ? { result: result.error } : { result: 'placed', item: result.item };
      return result.error ?? 'placed';
    }
    return null;
  }

  // Leave any sub-mode and step back onto the doorstep.
  exitToVillage() {
    this.mode = 'village';
    this.dialogue = null;
    // Leaving the building settles any cabinet still running, so bells can
    // never be left stranded inside a machine.
    if (this.arcade) this.leaveArcadeGame();
    return this.mode;
  }

  // Warp the player to a building's doorstep (used when leaving an interior).
  standAtDoor(buildingId) {
    const b = this.world.buildings.find((x) => x.id === buildingId);
    if (!b) return false;
    this.player.x = b.door.x;
    this.player.z = b.door.z;
    this.player.yaw = 0; // facing away from the door, south down the lane
    return true;
  }
}

export { CONFIG };

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameState } from '../src/gameState.js';
import { CONTROLS } from '../src/player.js';
import { count, addItem, makeItem } from '../src/inventory.js';
import { CONFIG } from '../src/config.js';
import { RECIPES, STARTER_RECIPES, recipeById } from '../src/recipes.js';

const at = (y, m, d, h = 0, min = 0) => new Date(y, m - 1, d, h, min).getTime();
const keys = (...codes) => Object.fromEntries(codes.map((c) => [c, true]));

test('a new game starts in the village on its own doorstep', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 8, 12, 10, 0) });
  assert.equal(g.mode, 'village');
  assert.equal(g.bells, 0);
  assert.equal(g.clock.dayKey, '2026-08-12');
  assert.equal(g.lastDayKey, '2026-08-12');
  assert.equal(g.player.x, g.world.spawn.x);
});

test('tick refreshes the clock from the timestamp it is given', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 8, 12, 10, 0) });
  g.tick(at(2026, 12, 25, 21, 15), {}, 1 / 60);
  assert.equal(g.clock.season, 'winter');
  assert.equal(g.clock.phase, 'night');
  assert.equal(g.clock.time, '9:15 pm');
});

test('tick walks the player when a movement key is held', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 8, 12, 10, 0) });
  const before = g.player.z;
  g.tick(at(2026, 8, 12, 10, 0), keys(CONTROLS.fwd), 0.1);
  assert.notEqual(g.player.z, before);
});

test('crossing midnight fires newDay exactly once', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 8, 12, 23, 59) });
  g.tick(at(2026, 8, 12, 23, 59), {}, 1 / 60);
  assert.equal(g.newDay, false, 'same day, no rollover');

  g.tick(at(2026, 8, 13, 0, 0), {}, 1 / 60);
  assert.equal(g.newDay, true, 'rolled over');
  assert.equal(g.lastDayKey, '2026-08-13');

  g.tick(at(2026, 8, 13, 0, 1), {}, 1 / 60);
  assert.equal(g.newDay, false, 'does not fire twice for the same day');
});

test('standing on your doorstep offers to let you in', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 8, 12, 10, 0) });
  g.tick(at(2026, 8, 12, 10, 0), {}, 1 / 60);
  assert.equal(g.prompt?.kind, 'door');
  assert.equal(g.prompt.target.kind, 'player');
});

test('interact at your own door goes inside, and you can come back out', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 8, 12, 10, 0) });
  g.tick(at(2026, 8, 12, 10, 0), {}, 1 / 60);
  assert.equal(g.interact(), 'interior');
  assert.equal(g.mode, 'interior');

  g.exitToVillage();
  assert.equal(g.mode, 'village');
});

test('villager doors are locked when nobody is standing outside', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 8, 12, 10, 0) });
  const house = g.world.buildings.find((b) => b.kind === 'villager');
  // Villagers start on their own doorstep, so walk them out of earshot first —
  // otherwise you'd be talking to them, not knocking. (Setting state to
  // 'inside' wouldn't hold: a daytime tick sends them straight back out.)
  for (const v of g.villagers) { v.x = 200; v.z = 200; }
  g.player.x = house.door.x;
  g.player.z = house.door.z;
  g.tick(at(2026, 8, 12, 10, 0), {}, 1 / 60);
  assert.equal(g.prompt.kind, 'door');
  assert.equal(g.interact(), 'locked');
  assert.equal(g.mode, 'village');
});

test('a neighbour on the doorstep takes priority over the door itself', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 8, 12, 10, 0) });
  const house = g.world.buildings.find((b) => b.kind === 'villager');
  g.player.x = house.door.x;
  g.player.z = house.door.z;
  g.tick(at(2026, 8, 12, 10, 0), {}, 1 / 60);
  assert.equal(g.prompt.kind, 'talk');
});

test('talking opens a conversation and raises friendship once a day', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 8, 12, 10, 0) });
  const v = g.villagers[0];
  g.player.x = v.x;
  g.player.z = v.z;
  g.tick(at(2026, 8, 12, 10, 0), {}, 1 / 60);

  assert.equal(g.interact(), 'dialogue');
  assert.equal(g.mode, 'dialogue');
  assert.equal(g.dialogue.villager.id, v.id);
  assert.ok(g.dialogue.line.length > 0);
  assert.ok(g.dialogue.note, 'first chat of the day notes the new friendship');
  assert.equal(v.friendship, 1);

  g.exitToVillage();
  assert.equal(g.dialogue, null);

  // Talking again the same day still chats, but hearts hold steady.
  g.tick(at(2026, 8, 12, 10, 1), {}, 1 / 60);
  g.interact();
  assert.equal(g.dialogue.note, null);
  assert.equal(v.friendship, 1);
});

test('villagers hold still while a conversation is on screen', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 8, 12, 10, 0) });
  const v = g.villagers[0];
  g.player.x = v.x;
  g.player.z = v.z;
  g.tick(at(2026, 8, 12, 10, 0), {}, 1 / 60);
  g.interact();
  const before = { x: v.x, z: v.z };
  for (let i = 0; i < 120; i++) g.tick(at(2026, 8, 12, 10, 0), {}, 1 / 30);
  assert.deepEqual({ x: v.x, z: v.z }, before);
});

test('friendships survive a save and reload', () => {
  const g = new GameState({ seed: 4, nowMs: at(2026, 8, 12, 10, 0) });
  g.villagers[0].friendship = 9;
  g.villagers[0].lastGreetDay = '2026-08-12';
  g.villagers[2].friendship = 3;

  const restored = GameState.fromSave(g.toSave(), at(2026, 8, 13, 10, 0));
  assert.equal(restored.villagers[0].friendship, 9);
  assert.equal(restored.villagers[0].lastGreetDay, '2026-08-12');
  assert.equal(restored.villagers[2].friendship, 3);
  assert.equal(restored.villagers[1].friendship, 0);
});

test('a save naming an unknown villager is ignored rather than fatal', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 8, 12, 10, 0) });
  const raw = g.toSave();
  raw.villagers.push({ id: 'someone_who_moved_away', friendship: 5, lastGreetDay: null });
  const restored = GameState.fromSave(raw, at(2026, 8, 12, 10, 0));
  assert.ok(restored, 'still loads');
  assert.equal(restored.villagers.length, g.villagers.length);
});

test('interact does nothing out in the open', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 8, 12, 10, 0) });
  g.player.x = 0;
  g.player.z = 0;
  g.tick(at(2026, 8, 12, 10, 0), {}, 1 / 60);
  assert.equal(g.prompt, null);
  assert.equal(g.interact(), null);
});

test('the player does not move while inside a building', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 8, 12, 10, 0) });
  g.tick(at(2026, 8, 12, 10, 0), {}, 1 / 60);
  g.interact();
  const before = { x: g.player.x, z: g.player.z };
  g.tick(at(2026, 8, 12, 10, 0), keys(CONTROLS.fwd), 0.5);
  assert.deepEqual({ x: g.player.x, z: g.player.z }, before);
  assert.equal(g.prompt, null, 'no village prompts indoors');
});

test('standAtDoor puts you back on the right doorstep', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 8, 12, 10, 0) });
  const shop = g.world.buildings.find((b) => b.kind === 'shop');
  assert.equal(g.standAtDoor(shop.id), true);
  assert.equal(g.player.x, shop.door.x);
  assert.equal(g.player.z, shop.door.z);
  assert.equal(g.standAtDoor('no_such_building'), false);
});

// --- tools, fishing, and pockets ------------------------------------------

test('you start with both tools and empty pockets', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  assert.deepEqual(g.tools, ['rod', 'net']);
  assert.equal(g.equipped, 'rod');
  assert.equal(count(g.inventory), 0);
  assert.ok(g.critters.length > 0, 'the village is stocked with critters');
});

test('swapTool cycles and cancels any cast in progress', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  g.fishing = { state: 'waiting' };
  assert.equal(g.swapTool(), 'net');
  assert.equal(g.fishing, null, 'putting the rod away drops the line');
  assert.equal(g.swapTool(), 'rod');
});

// Stand the player on a bank facing the water, so a cast has somewhere to land.
function atTheRiver(g) {
  const reach = g.world.water.river[0];
  g.player.x = reach.x - reach.w / 2 - 1.5;
  g.player.z = reach.z - reach.d / 4;
  g.player.yaw = Math.PI / 2; // facing +x, into the river
  return g;
}

test('casting into water starts a wait, and reeling in at the bite catches a fish', () => {
  const g = atTheRiver(new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) }));
  assert.equal(g.useTool(), 'cast');
  assert.equal(g.fishing.state, 'waiting');

  // Wind the clock forward until it bites.
  for (let i = 0; i < 900 && g.fishing?.state === 'waiting'; i++) {
    g.tick(at(2026, 7, 15, 12, 0), {}, 1 / 60);
  }
  assert.equal(g.fishing.state, 'bite');
  assert.equal(g.toolHint, 'Reel it in!');

  assert.equal(g.useTool(), 'caught');
  assert.equal(count(g.inventory), 1);
  assert.equal(g.fishing, null);
});

test('casting at dry ground does nothing', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  g.player.x = 0;
  g.player.z = 40;
  g.player.yaw = 0;
  assert.equal(g.useTool(), 'no_water');
  assert.equal(g.fishing, null);
});

test('striking before the bite scares the fish off', () => {
  const g = atTheRiver(new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) }));
  g.useTool(); // cast
  assert.equal(g.useTool(), 'scared');
  assert.equal(g.fishing, null);
  assert.equal(count(g.inventory), 0);
});

test('letting the bite window lapse loses the fish and clears the cast', () => {
  const g = atTheRiver(new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) }));
  g.useTool();
  for (let i = 0; i < 2000 && g.fishing; i++) g.tick(at(2026, 7, 15, 12, 0), {}, 1 / 60);
  assert.equal(g.fishing, null);
  assert.equal(g.takeCatchResult().result, 'missed');
  assert.equal(count(g.inventory), 0);
});

test('a hooked fish is removed from the water', () => {
  const g = atTheRiver(new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) }));
  g.useTool();
  const targetId = g.fishing.targetId;
  for (let i = 0; i < 900 && g.fishing?.state === 'waiting'; i++) {
    g.tick(at(2026, 7, 15, 12, 0), {}, 1 / 60);
  }
  g.useTool();
  if (targetId !== null) {
    assert.equal(g.critters.find((c) => c.id === targetId).caught, true);
  }
});

test('the net catches a bug you are standing on', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  g.swapTool(); // to net
  const bug = g.critters.find((c) => c.kind === 'bug');
  assert.ok(bug, 'summer noon has bugs out');
  g.player.x = bug.x;
  g.player.z = bug.z;
  g.tick(at(2026, 7, 15, 12, 0), {}, 1 / 60);
  assert.equal(g.toolHint, 'Swing the net');
  assert.equal(g.useTool(), 'caught');
  assert.equal(count(g.inventory), 1);
});

test('swinging the net at nothing just misses', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  g.swapTool();
  g.player.x = 0;
  g.player.z = 44; // open ground away from the spawn cluster
  for (const c of g.critters) c.caught = true; // clear the field
  assert.equal(g.useTool(), 'missed_bug');
  assert.equal(count(g.inventory), 0);
});

test('full pockets refuse a catch instead of silently binning it', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  for (let i = 0; i < CONFIG.inventory.slots; i++) addItem(g.inventory, makeItem('fish', 'koi'));
  g.swapTool();
  const bug = g.critters.find((c) => c.kind === 'bug');
  g.player.x = bug.x;
  g.player.z = bug.z;
  assert.equal(g.useTool(), 'full');
  assert.equal(count(g.inventory), CONFIG.inventory.slots);
});

test('tools do nothing while you are indoors', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  g.mode = 'interior';
  assert.equal(g.useTool(), null);
});

test('a new day restocks the village with fresh critters', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  const firstIds = g.critters.map((c) => c.id);
  g.tick(at(2026, 7, 16, 12, 0), {}, 1 / 60);
  assert.equal(g.newDay, true);
  assert.notDeepEqual(g.critters.map((c) => c.id), firstIds, 'a fresh set came out');
});

test('inventory and tools survive a save and reload', () => {
  const g = new GameState({ seed: 3, nowMs: at(2026, 7, 15, 12, 0) });
  addItem(g.inventory, makeItem('fish', 'koi'));
  addItem(g.inventory, makeItem('bug', 'firefly'));
  g.swapTool();

  const restored = GameState.fromSave(g.toSave(), at(2026, 7, 15, 12, 0));
  assert.equal(count(restored.inventory), 2);
  assert.equal(restored.inventory.slots[0].id, 'koi');
  assert.equal(restored.equipped, 'net');
});

test('a save with no tools still leaves you able to play', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  const raw = g.toSave();
  raw.tools = [];
  raw.equipped = 'nonsense';
  const restored = GameState.fromSave(raw, at(2026, 7, 15, 12, 0));
  assert.ok(restored.tools.length > 0);
  assert.ok(restored.tools.includes(restored.equipped));
});

// --- shop and house --------------------------------------------------------

test('the shop stocks tools plus a rotating furniture range', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 8, 12, 12, 0) });
  const stock = g.shopStock();
  assert.ok(stock.some((s) => s.kind === 'tool'));
  assert.ok(stock.some((s) => s.kind === 'furniture'));
});

test('selling your catch turns it into bells and empties your pockets', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 8, 12, 12, 0) });
  const koi = makeItem('fish', 'koi');
  addItem(g.inventory, koi);
  addItem(g.inventory, makeItem('bug', 'ant'));

  const result = g.sellCatch();
  assert.equal(result.sold, 2);
  assert.equal(g.bells, result.total);
  assert.equal(count(g.inventory), 0);
});

test('buying furniture spends bells and fills a pocket', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 8, 12, 12, 0) });
  g.bells = 50000;
  const entry = g.shopStock().find((s) => s.kind === 'furniture');
  const result = g.buyFromShop(entry);
  assert.equal(g.bells, 50000 - entry.price);
  assert.equal(result.item.id, entry.id);
  assert.equal(count(g.inventory), 1);
});

test('buying without the bells changes nothing', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 8, 12, 12, 0) });
  g.bells = 5;
  const entry = g.shopStock().find((s) => s.kind === 'furniture');
  assert.equal(g.buyFromShop(entry).error, 'poor');
  assert.equal(g.bells, 5);
  assert.equal(count(g.inventory), 0);
});

test('going indoors lets you walk around the room but not through the walls', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 8, 12, 12, 0) });
  g.tick(at(2026, 8, 12, 12, 0), {}, 1 / 60);
  g.interact(); // through your own front door
  assert.equal(g.mode, 'interior');

  g.indoors.x = 0;
  g.indoors.z = 0;
  g.indoors.yaw = 0; // facing +z
  for (let i = 0; i < 600; i++) g.tick(at(2026, 8, 12, 12, 0), keys(CONTROLS.fwd), 1 / 60);
  assert.ok(g.indoors.z <= g.roomSize() / 2, 'stopped at the wall');
  assert.ok(g.indoors.z > 0, 'but did walk');
});

test('placing and picking furniture back up round-trips through your pockets', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 8, 12, 12, 0) });
  g.mode = 'interior';
  addItem(g.inventory, makeItem('furniture', 'cosy_bed'));
  g.indoors.x = 1;
  g.indoors.z = 1;

  g.tick(at(2026, 8, 12, 12, 0), {}, 1 / 60);
  assert.equal(g.prompt.kind, 'place');
  assert.equal(g.interact(), 'placed');
  assert.equal(count(g.inventory), 0);
  assert.equal(g.house.furniture.length, 1);

  g.tick(at(2026, 8, 12, 12, 0), {}, 1 / 60);
  assert.equal(g.prompt.kind, 'pickup');
  assert.equal(g.interact(), 'picked_up');
  assert.equal(count(g.inventory), 1);
  assert.equal(g.house.furniture.length, 0);
});

test('you cannot place two pieces on the same square', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 8, 12, 12, 0) });
  g.mode = 'interior';
  addItem(g.inventory, makeItem('furniture', 'cosy_bed'));
  addItem(g.inventory, makeItem('furniture', 'globe'));
  g.indoors.x = 0;
  g.indoors.z = 0;

  assert.ok(g.placeFurniture(0, 0, 0).placed);
  // Slot 0 emptied when the bed went down, so the globe is the one in slot 1.
  assert.equal(g.placeFurniture(1, 0, 0).error, 'blocked');
  assert.equal(count(g.inventory), 1, 'the globe stays in your pocket');
});

test('a non-furniture item cannot be placed', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 8, 12, 12, 0) });
  addItem(g.inventory, makeItem('fish', 'koi'));
  assert.equal(g.placeFurniture(0, 0, 0).error, 'not_furniture');
});

test('the loan grows the room and repayment draws down the debt', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 8, 12, 12, 0) });
  const before = g.roomSize();
  const loan = g.borrowForUpgrade();
  assert.ok(loan.debt > 0);
  assert.ok(g.roomSize() > before);

  g.bells = 100000;
  const paid = g.repayLoan(500);
  assert.equal(paid.paid, 500);
  assert.equal(g.bells, 99500);
  assert.equal(g.house.debt, loan.debt - 500);
});

test('repaying more than you owe only pays the balance', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 8, 12, 12, 0) });
  const loan = g.borrowForUpgrade();
  g.bells = 999999;
  const paid = g.repayLoan(999999);
  assert.equal(paid.paid, loan.debt);
  assert.equal(g.house.debt, 0);
});

test('the house survives a save and reload', () => {
  const g = new GameState({ seed: 5, nowMs: at(2026, 8, 12, 12, 0) });
  g.borrowForUpgrade();
  g.house.debt = 1234;
  addItem(g.inventory, makeItem('furniture', 'globe'));
  g.placeFurniture(0, 2, -1);

  const restored = GameState.fromSave(g.toSave(), at(2026, 8, 12, 12, 0));
  assert.equal(restored.house.tier, 1);
  assert.equal(restored.house.debt, 1234);
  assert.equal(restored.house.furniture.length, 1);
  assert.equal(restored.house.furniture[0].itemId, 'globe');
});

// --- arcade ----------------------------------------------------------------

test('the arcade door leads into the arcade', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  const arcade = g.world.buildings.find((b) => b.kind === 'arcade');
  assert.ok(arcade, 'the village has an arcade');
  for (const v of g.villagers) { v.x = 300; v.z = 300; }
  g.player.x = arcade.door.x;
  g.player.z = arcade.door.z;
  g.tick(at(2026, 7, 15, 12, 0), {}, 1 / 60);
  assert.equal(g.prompt.label, 'Enter the arcade');
  assert.equal(g.interact(), 'arcade');
  assert.equal(g.mode, 'arcade');
});

test('Critter Match takes the fee up front and pays out at the end', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  g.bells = 10_000;
  const started = g.startMatch();
  assert.ok(started.started);
  assert.equal(g.bells, 10_000 - CONFIG.arcade.matchFee, 'fee taken immediately');

  // Solve it perfectly.
  const game = g.arcade.game;
  while (!game.done) {
    const a = game.cards.findIndex((c) => !c.matched && !c.revealed);
    const b = game.cards.findIndex((c, i) => i !== a && !c.matched && !c.revealed && c.face === game.cards[a].face);
    g.flipMatchCard(a);
    g.flipMatchCard(b);
    g.resolveMatchFlips();
  }
  const result = g.finishMatch();
  assert.equal(result.prize, CONFIG.arcade.matchMaxPayout);
  assert.equal(g.bells, 10_000 - CONFIG.arcade.matchFee + CONFIG.arcade.matchMaxPayout);
  assert.equal(g.arcade, null, 'cabinet freed up');
});

test('you cannot start a match you cannot afford', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  g.bells = 10;
  assert.equal(g.startMatch().error, 'poor');
  assert.equal(g.bells, 10, 'nothing taken');
  assert.equal(g.arcade, null);
});

test('a match cannot be cashed in before it is finished', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  g.bells = 10_000;
  g.startMatch();
  assert.equal(g.finishMatch(), null, 'no prize while still playing');
  assert.ok(g.arcade, 'still at the cabinet');
});

test('Lucky Streak stakes the bet immediately', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  g.bells = 5_000;
  const started = g.startHighLow(1_000);
  assert.ok(started.started);
  assert.equal(g.bells, 4_000, 'stake is out of your pocket');
  assert.equal(g.arcade.game.pot, 1_000);
});

test('cashing out an untouched game returns exactly the stake', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  g.bells = 5_000;
  g.startHighLow(1_000);
  const result = g.collectHighLow();
  assert.equal(result.winnings, 1_000);
  assert.equal(g.bells, 5_000, 'back where you started');
});

test('busting costs the stake and nothing more', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  g.bells = 5_000;
  g.startHighLow(1_000);
  // Force a loss regardless of the draw.
  g.arcade.game.done = true;
  g.arcade.game.pot = 0;
  g.arcade.game.outcome = 'lost';
  const result = g.collectHighLow();
  assert.equal(result.winnings, 0);
  assert.equal(g.bells, 4_000, 'down exactly the stake');
});

test('you cannot bet more than you are carrying', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  g.bells = 400;
  g.startHighLow(999_999);
  assert.equal(g.arcade.game.bet, 400);
  assert.equal(g.bells, 0, 'never overdrawn');
});

test('you cannot play Lucky Streak while broke', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  g.bells = 10;
  assert.equal(g.startHighLow(100).error, 'poor');
  assert.equal(g.bells, 10);
  assert.equal(g.arcade, null);
});

test('bells can never go negative however the arcade is played', () => {
  const g = new GameState({ seed: 4, nowMs: at(2026, 7, 15, 12, 0) });
  g.bells = 3_000;
  for (let round = 0; round < 200; round++) {
    if (g.startMatch().started) {
      // Abandon half of them mid-game to exercise the forfeit path.
      if (round % 2 === 0) g.leaveArcadeGame();
      else {
        const game = g.arcade.game;
        while (!game.done) {
          const a = game.cards.findIndex((c) => !c.matched && !c.revealed);
          const b = game.cards.findIndex((c, i) => i !== a && !c.matched && !c.revealed && c.face === game.cards[a].face);
          g.flipMatchCard(a);
          g.flipMatchCard(b);
          g.resolveMatchFlips();
        }
        g.finishMatch();
      }
    }
    if (g.startHighLow(500).started) {
      while (g.arcade && !g.arcade.game.done) g.guessHighLow('high');
      if (g.arcade) g.collectHighLow();
    }
    assert.ok(g.bells >= 0, `bells went negative on round ${round}: ${g.bells}`);
    assert.ok(Number.isInteger(g.bells), `bells became fractional: ${g.bells}`);
  }
});

test('walking out of the arcade settles a live bet rather than eating it', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  g.bells = 5_000;
  g.mode = 'arcade';
  g.startHighLow(1_000);
  g.exitToVillage();
  assert.equal(g.arcade, null, 'no cabinet left running');
  assert.equal(g.bells, 5_000, 'the stake came back');
});

test('abandoning a match forfeits the fee, which is the honest outcome', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  g.bells = 10_000;
  g.startMatch();
  g.leaveArcadeGame();
  assert.equal(g.arcade, null);
  assert.equal(g.bells, 10_000 - CONFIG.arcade.matchFee);
});

// --- DIY -------------------------------------------------------------------

test('you start knowing the starter recipes and with materials to find', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  assert.deepEqual(g.knownRecipes, [...STARTER_RECIPES]);
  assert.ok(g.materials.length > 0, 'the village is stocked with materials');
});

test('walking over a material offers to pick it up, and E gathers it', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  for (const v of g.villagers) { v.x = 300; v.z = 300; } // a neighbour would win the prompt
  const m = g.materials[0];
  g.player.x = m.x;
  g.player.z = m.z;

  g.tick(at(2026, 7, 15, 12, 0), {}, 1 / 60);
  assert.equal(g.prompt.kind, 'gather');
  assert.equal(g.interact(), 'gathered');
  assert.equal(m.taken, true);
  assert.equal(count(g.inventory), 1);
  assert.equal(g.inventory.slots[0].kind, 'material');
});

test('a gathered material cannot be picked up twice', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  for (const v of g.villagers) { v.x = 300; v.z = 300; }
  const m = g.materials[0];
  g.player.x = m.x;
  g.player.z = m.z;
  g.tick(at(2026, 7, 15, 12, 0), {}, 1 / 60);
  g.interact();
  g.tick(at(2026, 7, 15, 12, 0), {}, 1 / 60);
  assert.notEqual(g.prompt?.kind, 'gather', 'it is gone');
});

test('gathering with full pockets refuses and leaves the material where it is', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  for (const v of g.villagers) { v.x = 300; v.z = 300; }
  for (let i = 0; i < CONFIG.inventory.slots; i++) addItem(g.inventory, makeItem('fish', 'koi'));
  const m = g.materials[0];
  g.player.x = m.x;
  g.player.z = m.z;
  g.tick(at(2026, 7, 15, 12, 0), {}, 1 / 60);
  assert.equal(g.interact(), 'full');
  assert.equal(m.taken, false, 'still there to come back for');
});

test('a neighbour can teach a recipe on the first chat of the day', () => {
  // recipeChance is under 1, so try a few seeds to find one that teaches.
  let taught = null;
  for (let seed = 1; seed <= 40 && !taught; seed++) {
    const g = new GameState({ seed, nowMs: at(2026, 7, 15, 12, 0) });
    const v = g.villagers[0];
    g.player.x = v.x;
    g.player.z = v.z;
    g.tick(at(2026, 7, 15, 12, 0), {}, 1 / 60);
    g.interact();
    if (g.dialogue.taught) taught = { g, recipe: g.dialogue.taught };
  }
  assert.ok(taught, 'no villager taught a recipe across 40 seeds');
  assert.ok(taught.g.knownRecipes.includes(taught.recipe.id), 'and it was remembered');
});

test('a villager never teaches a recipe you already know', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  g.knownRecipes = RECIPES.map((r) => r.id); // knows everything
  const v = g.villagers[0];
  g.player.x = v.x;
  g.player.z = v.z;
  g.tick(at(2026, 7, 15, 12, 0), {}, 1 / 60);
  g.interact();
  assert.equal(g.dialogue.taught, null);
  assert.equal(g.knownRecipes.length, RECIPES.length, 'no duplicates added');
});

test('teaching only happens on the first chat of the day', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  const v = g.villagers[0];
  g.player.x = v.x;
  g.player.z = v.z;
  g.tick(at(2026, 7, 15, 12, 0), {}, 1 / 60);
  g.interact();
  g.exitToVillage();
  for (let i = 0; i < 5; i++) {
    g.tick(at(2026, 7, 15, 12, 1), {}, 1 / 60);
    g.interact();
    assert.equal(g.dialogue.taught, null, 'no repeat teaching the same day');
    g.exitToVillage();
  }
});

test('crafting a known recipe consumes materials and yields furniture', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  const recipe = recipeById('r_wooden_chair');
  for (const [id, n] of Object.entries(recipe.needs)) {
    for (let i = 0; i < n; i++) addItem(g.inventory, makeItem('material', id));
  }
  assert.equal(g.canCraftRecipe(recipe.id), true);
  const result = g.craftRecipe(recipe.id);
  assert.equal(result.item.id, 'wooden_chair');
  assert.equal(count(g.inventory), 1, 'materials spent, one chair left');
});

test('you cannot craft a recipe you have not learned', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  const unknown = RECIPES.find((r) => !g.knownRecipes.includes(r.id));
  for (const [id, n] of Object.entries(unknown.needs)) {
    for (let i = 0; i < n; i++) addItem(g.inventory, makeItem('material', id));
  }
  assert.equal(g.canCraftRecipe(unknown.id), false);
  assert.equal(g.craftRecipe(unknown.id).error, 'unknown');
});

test('a new day puts out fresh materials', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  g.materials.forEach((m) => { m.taken = true; });
  g.tick(at(2026, 7, 16, 12, 0), {}, 1 / 60);
  assert.ok(g.materials.some((m) => !m.taken), 'a fresh crop appeared');
});

test('known recipes survive a save and reload', () => {
  const g = new GameState({ seed: 2, nowMs: at(2026, 7, 15, 12, 0) });
  g.learnRecipe('r_cosy_bed');
  const restored = GameState.fromSave(g.toSave(), at(2026, 7, 15, 12, 0));
  assert.ok(restored.knownRecipes.includes('r_cosy_bed'));
  assert.deepEqual(restored.knownRecipes.sort(), g.knownRecipes.sort());
});

test('a save naming a recipe that no longer exists still loads', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 7, 15, 12, 0) });
  const raw = g.toSave();
  raw.knownRecipes = ['r_wooden_chair', 'r_removed_recipe'];
  const restored = GameState.fromSave(raw, at(2026, 7, 15, 12, 0));
  assert.deepEqual(restored.knownRecipes, ['r_wooden_chair']);
});

test('fromSave restores position, bells, and the seeded village', () => {
  const g = new GameState({ seed: 9, nowMs: at(2026, 8, 12, 10, 0) });
  g.player.x = 12;
  g.player.z = -4;
  g.bells = 999;

  const restored = GameState.fromSave(g.toSave(), at(2026, 8, 13, 9, 0));
  assert.equal(restored.world.seed, 9);
  assert.equal(restored.player.x, 12);
  assert.equal(restored.player.z, -4);
  assert.equal(restored.bells, 999);
  assert.deepEqual(restored.world.trees, g.world.trees, 'same seed, same village');
});

test('fromSave rejects an unusable save instead of half-applying it', () => {
  assert.equal(GameState.fromSave(null, 0), null);
  assert.equal(GameState.fromSave({ version: 999 }, 0), null);
});

test('a restored save still detects the next day rollover', () => {
  const g = new GameState({ seed: 1, nowMs: at(2026, 8, 12, 22, 0) });
  const restored = GameState.fromSave(g.toSave(), at(2026, 8, 12, 22, 0));
  assert.equal(restored.lastDayKey, '2026-08-12');
  restored.tick(at(2026, 8, 13, 8, 0), {}, 1 / 60);
  assert.equal(restored.newDay, true);
});

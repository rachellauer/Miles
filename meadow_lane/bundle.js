// GENERATED FILE — do not edit. Run ./build.sh after changing src/ or game.js.
// Bundled from the ES modules in src/ so the game runs from file:// with no
// server: browsers refuse to fetch ES imports over file://, which would leave
// the page dead on arrival. THREE comes from lib/three.min.js (classic build).
(function () {
'use strict';
// ====================================================================
// src/config.js
// ====================================================================
// All gameplay tunables live here. Only what the current milestone uses.
const CONFIG = {
  player: {
    moveSpeed: 7, // world units / sec walking
    runMultiplier: 1.7, // held Shift
    turnSpeed: 2.6, // radians / sec (A/D turn in place — tank controls)
    radius: 0.45,
    height: 1.6,
  },
  camera: {
    // Pulled in close with a longer lens, so the character and everything
    // around them fill the screen rather than sitting in a wide landscape.
    fov: 46,
    distance: 5.6, // how far behind the player the camera sits
    height: 2.9,
    lookHeight: 1.15, // aim point above the player's feet
    lag: 6.5, // higher = snappier follow
  },
  world: {
    size: 96, // village is size x size world units
    edgeMargin: 2.0, // how close to the boundary the player may walk
    treeCount: 46,
    rockCount: 12,
    flowerCount: 70,
    treeRadius: 0.75, // trunk collision radius
    rockRadius: 0.7,
    pond: { x: -24, z: 22, r: 9 }, // still water — its own fishing spot
    // The river runs south from the north edge, then bends east to the sea.
    river: [
      { x: 16, z: -26, w: 7, d: 40 }, // north-south reach
      { x: 30, z: -3, w: 35, d: 7 }, // east-west reach out to the map edge
    ],
    // Footbridges over the river. Each is a walkable rectangle the movement code
    // lets you cross. This one spans the east-west reach so you can finally reach
    // Tuck the frog, whose house is stranded on the far (north) bank.
    bridges: [
      { x: 34, z: -3, w: 4.5, d: 10 },
    ],
    // Building plots. Laid out by hand so the village always reads well; the
    // seeded rng only jitters decoration, never the buildings.
    plots: [
      { id: 'home', kind: 'player', name: 'Your House', x: -10, z: 8, w: 7, d: 7, color: 0xe8d5a8, roof: 0xc4553f },
      { id: 'shop', kind: 'shop', name: 'The Trading Post', x: 6, z: 22, w: 9, d: 8, color: 0xf2e3c0, roof: 0x4a7a52 },
      { id: 'arcade', kind: 'arcade', name: 'The Arcade', x: 20, z: 32, w: 10, d: 8, color: 0x4a4260, roof: 0xd94f7a },
      { id: 'museum', kind: 'museum', name: 'The Museum', x: -2, z: 34, w: 10, d: 8, color: 0xe8e0d0, roof: 0x6a7b8c },
      { id: 'h_maple', kind: 'villager', name: "Maple's House", x: -30, z: -12, w: 6, d: 6, color: 0xf0cfd6, roof: 0x8f5b8a },
      { id: 'h_bramble', kind: 'villager', name: "Bramble's House", x: -6, z: -22, w: 6, d: 6, color: 0xd9e6c3, roof: 0x5a7d3a },
      { id: 'h_pip', kind: 'villager', name: "Pip's House", x: 28, z: 16, w: 6, d: 6, color: 0xcfe0f0, roof: 0x3f6a9c },
      { id: 'h_clover', kind: 'villager', name: "Clover's House", x: -38, z: 36, w: 6, d: 6, color: 0xf5e0b8, roof: 0xc98a3a },
      { id: 'h_tuck', kind: 'villager', name: "Tuck's House", x: 34, z: -22, w: 6, d: 6, color: 0xe3d3ef, roof: 0x6a4f8f },
    ],
    spawn: { x: -10, z: 14, yaw: Math.PI }, // just outside your own front door
    // Keep decoration out of a generous circle around the spawn. This has to
    // clear the chase camera's rest position (CONFIG.camera.distance behind
    // you), not just the player, or you open the game inside a tree canopy.
    spawnClearRadius: 11,
  },
  // Real-world clock drives the sky. Hours are [start, end) in 24h local time.
  clock: {
    phases: {
      dawn: [5, 8],
      day: [8, 17],
      dusk: [17, 20],
      night: [20, 5], // wraps past midnight
    },
    // Month (1-12) -> season. Northern-hemisphere calendar.
    seasonMonths: {
      spring: [3, 4, 5],
      summer: [6, 7, 8],
      autumn: [9, 10, 11],
      winter: [12, 1, 2],
    },
  },
  // Your animal neighbours. Each lives in the matching plot above and potters
  // about their own patch of the village during the day.
  villager: {
    moveSpeed: 2.2,
    radius: 0.42,
    wanderRadius: 13, // how far from home they'll roam
    idleMin: 2.5, // seconds spent standing around between strolls
    idleMax: 7,
    talkRange: 2.6,
    bedHour: 21, // heads home at/after this hour
    wakeHour: 7, // comes back out at/after this hour
    maxFriendship: 20, // hearts cap out here
    roster: [
      { id: 'maple', name: 'Maple', species: 'cat', personality: 'cheerful', homeId: 'h_maple', color: 0xf0a05a, accent: 0xfff0e0 },
      { id: 'bramble', name: 'Bramble', species: 'bear', personality: 'grumpy', homeId: 'h_bramble', color: 0x8a6a4c, accent: 0xd8c0a0 },
      { id: 'pip', name: 'Pip', species: 'duck', personality: 'peppy', homeId: 'h_pip', color: 0xf5e07a, accent: 0xe8963c },
      { id: 'clover', name: 'Clover', species: 'rabbit', personality: 'thoughtful', homeId: 'h_clover', color: 0xf2f0ea, accent: 0xf5c0cc },
      { id: 'tuck', name: 'Tuck', species: 'frog', personality: 'sleepy', homeId: 'h_tuck', color: 0x8fc46a, accent: 0xe8f0c8 },
    ],
  },
  // Fish and bugs. Spawn counts are per day; the whole set is redrawn when the
  // calendar day rolls over.
  critter: {
    fishMin: 7, // per body of water
    fishMax: 12,
    bugMin: 14,
    bugMax: 22,
    fishSpeed: 0.7, // how fast a shadow drifts
    bugFleeRange: 3.2, // running this close spooks a bug
    bugFleeSpeed: 3.4,
    netRange: 1.9, // how close you must be to swing successfully
    castRange: 7, // how far ahead the rod looks for water
    biteWaitMin: 1.6, // seconds between casting and a bite
    biteWaitMax: 6.5,
    biteWindow: 1.1, // how long you have to strike once it bites
  },
  // Crafting materials scattered around the village, refreshed daily.
  material: {
    treeMin: 8, // dropped around the trees
    treeMax: 14,
    rockMin: 5, // around the rocks
    rockMax: 9,
    groundMin: 6, // loose on the grass
    groundMax: 11,
    pickupRange: 1.9,
    // Chance a neighbour teaches you a new recipe the first time you chat each day.
    recipeChance: 0.55,
  },
  inventory: {
    slots: 20,
  },
  shop: {
    stockCount: 4, // furniture pieces on the shelf each day
    resaleRate: 0.4, // what the shop pays for furniture/tools you bought
  },
  // The arcade's two cabinets.
  arcade: {
    matchFee: 200, // to start a game of Critter Match
    matchPairs: 6,
    matchMaxPayout: 1200, // for a flawless game
    matchMinPayout: 100, // however badly it goes
    highLowMinBet: 100,
    highLowMaxBet: 5000,
    highLowMaxStreak: 6, // pot doubles per win, so this caps a bet at 64x
    // Lucky Reels. The paytable lives in arcade.js; a test pins its expected
    // return below 1.0 so the machine can never be farmed for free bells.
    reelsMinBet: 100,
    reelsMaxBet: 2000,
    // Quick Draw — the skill cabinet.
    quickDrawFee: 300,
    quickDrawRounds: 3,
    quickDrawHoldMinMs: 900, // randomised hold before the signal
    quickDrawHoldMaxMs: 2600,
    quickDrawTimeoutMs: 2000, // a round you never answer scores this
    quickDrawTargetMs: 260, // hit this average for the full prize
    quickDrawMaxPayout: 1500,
    quickDrawMinPayout: 100,
    // Hop Home — the Frogger cabinet.
    froggerFee: 400,
    froggerLives: 3,
    froggerRowPoints: 10, // per new row reached on a life
    froggerHomePoints: 150, // per bay filled
    froggerBellsPerPoint: 2.5,
    froggerMaxPayout: 3000,
    froggerMinPayout: 100,
    // Garden Snake.
    snakeFee: 300,
    snakeStartInterval: 0.16, // seconds per cell
    snakeMinInterval: 0.06, // however much fruit you eat
    snakeSpeedUp: 0.97, // interval multiplier per fruit
    snakeFoodPoints: 25,
    snakeBellsPerPoint: 6,
    snakeMaxPayout: 3000,
    snakeMinPayout: 100,
    // Brick Bash.
    breakoutFee: 400,
    breakoutLives: 3,
    breakoutPaddleW: 3.4,
    breakoutBallSpeed: 13,
    breakoutMaxBounceAngle: 1.05, // radians off vertical at the paddle's edge
    breakoutRowPoints: 10, // multiplied up for higher rows
    breakoutBellsPerPoint: 2,
    breakoutMaxPayout: 3500,
    breakoutMinPayout: 100,
  },
  // Your house: one room you can furnish, and a loan to pay off for a bigger one.
  house: {
    roomSizes: [7, 10, 13], // interior width/depth per tier
    // Each tier costs this much to unlock; the first is the starting room.
    loans: [0, 19800, 98000],
    // Furniture is drawn at furnitureScale, so the grid has to be at least that
    // wide or neighbouring pieces would intersect. Spacing, wall clearance and
    // pick-up reach all derive from placeGrid to keep the three in step.
    placeGrid: 1.6,
    furnitureScale: 1.6,
    maxFurniture: 24,
  },
  save: {
    key: 'meadow_lane.save.v1',
  },
};


// ====================================================================
// src/rng.js
// ====================================================================
// Seedable PRNG (mulberry32) so gameplay is reproducible and tests are deterministic.
function makeRng(seed = 1) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Integer in [min, max] inclusive.
function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Float in [min, max).
function randRange(rng, min, max) {
  return min + rng() * (max - min);
}


// ====================================================================
// src/anim.js
// ====================================================================
// Animation maths. Pure functions and plain-data timers — no Three.js — so the
// curves, blink timing, and particle motion are all unit-testable. game.js turns
// the numbers these return into rotations, scales, and positions.

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a, b, t) {
  return a + (b - a) * clamp01(t);
}

// Frame-rate independent easing toward a target. `rate` is roughly "how much of
// the gap to close per second"; higher is snappier.
function approach(current, target, rate, dt) {
  return current + (target - current) * clamp01(rate * dt);
}

function easeOutCubic(t) {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutSine(t) {
  return -(Math.cos(Math.PI * clamp01(t)) - 1) / 2;
}

function easeOutBack(t) {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

// --- ambient oscillation ---------------------------------------------------
// Signed wobble, for things that lean side to side (tree canopies, flowers).
function sway(t, phase = 0, amount = 1, speed = 1) {
  return Math.sin(t * speed + phase) * amount;
}

// Unsigned hop, for things that rise and fall without going below their rest
// position (walk bob, floating critters).
function bob(t, phase = 0, amount = 1, speed = 1) {
  return Math.abs(Math.sin(t * speed + phase)) * amount;
}

// Breathing: a slow, shallow scale on the torso so idle characters aren't
// statues. Returns a multiplier hovering just above 1.
function breathe(t, phase = 0, depth = 0.03, speed = 1.7) {
  return 1 + (Math.sin(t * speed + phase) * 0.5 + 0.5) * depth;
}

// --- one-shot animations ---------------------------------------------------
function createAnim(duration) {
  return { t: 0, duration, done: false };
}

// Advance a one-shot animation. Returns its progress in 0..1 and flags `done`
// on the frame it finishes, so callers can fire a follow-up.
function stepAnim(anim, dt) {
  if (!anim || anim.done) return 1;
  anim.t += dt;
  if (anim.t >= anim.duration) {
    anim.t = anim.duration;
    anim.done = true;
  }
  return anim.duration > 0 ? anim.t / anim.duration : 1;
}

// Casting: wind the arm back, whip it forward, then settle holding the rod out.
// Returns the arm's pitch in radians (negative is back over the shoulder).
function castArmAngle(progress) {
  const p = clamp01(progress);
  if (p < 0.35) return lerp(0, -1.25, easeOutCubic(p / 0.35)); // wind up
  if (p < 0.55) return lerp(-1.25, 0.85, easeOutCubic((p - 0.35) / 0.2)); // whip
  return lerp(0.85, 0.25, easeInOutSine((p - 0.55) / 0.45)); // settle
}

// Swinging the net: up, sweep across, drop back to rest.
function netSwingAngle(progress) {
  const p = clamp01(progress);
  if (p < 0.25) return lerp(0, -1.5, easeOutCubic(p / 0.25));
  if (p < 0.5) return lerp(-1.5, 1.15, easeOutCubic((p - 0.25) / 0.25));
  return lerp(1.15, 0, easeInOutSine((p - 0.5) / 0.5));
}

// A quick tug when a fish is hooked — sharp pull, springy settle.
function reelAngle(progress) {
  const p = clamp01(progress);
  return Math.sin(p * Math.PI * 3) * (1 - p) * 0.7;
}

// Holding your catch overhead. Arms go up, the item rises and spins, and the
// whole character does a little hop.
function celebration(progress) {
  const p = clamp01(progress);
  const rise = easeOutBack(clamp01(p / 0.35));
  const fade = p > 0.85 ? 1 - (p - 0.85) / 0.15 : 1;
  return {
    armAngle: lerp(0, -2.6, rise), // arms straight up
    // Clears the head (top of it sits near 1.7) but stays inside the frame even
    // when the chase camera has pulled in close against a tree.
    itemHeight: lerp(0.9, 1.88, rise),
    itemSpin: p * Math.PI * 2.2,
    hop: Math.sin(clamp01(p / 0.5) * Math.PI) * 0.28,
    scale: fade, // item shrinks away at the end
  };
}

// A greeting hop, used when a villager notices you.
function greetHop(progress) {
  const p = clamp01(progress);
  return Math.sin(p * Math.PI) * 0.32;
}

// --- blinking --------------------------------------------------------------
function createBlink(rand = Math.random) {
  return { timer: 1 + rand() * 4, closed: false };
}

// Returns the vertical scale to apply to the eyes: 1 open, near 0 shut.
function updateBlink(blink, dt, rand = Math.random) {
  blink.timer -= dt;
  if (blink.timer <= 0) {
    if (blink.closed) {
      blink.closed = false;
      blink.timer = 1.6 + rand() * 4.2; // wait a while before the next one
    } else {
      blink.closed = true;
      blink.timer = 0.1; // how long the eyes stay shut
    }
  }
  return blink.closed ? 0.08 : 1;
}

// --- particles -------------------------------------------------------------
function createParticle(x, y, z, opts = {}) {
  return {
    x, y, z,
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
    vz: opts.vz ?? 0,
    gravity: opts.gravity ?? 9,
    drag: opts.drag ?? 0,
    life: opts.life ?? 0.7,
    maxLife: opts.life ?? 0.7,
    size: opts.size ?? 0.12,
    spin: opts.spin ?? 0,
    rot: 0,
  };
}

// Advance one particle. Returns false once it has expired.
function stepParticle(p, dt) {
  p.life -= dt;
  if (p.life <= 0) return false;
  p.vy -= p.gravity * dt;
  if (p.drag) {
    const k = clamp01(p.drag * dt);
    p.vx -= p.vx * k;
    p.vz -= p.vz * k;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.z += p.vz * dt;
  p.rot += p.spin * dt;
  return true;
}

// Advance a list in place, dropping the dead ones. Returns the same array.
function stepParticles(list, dt) {
  for (let i = list.length - 1; i >= 0; i--) {
    if (!stepParticle(list[i], dt)) list.splice(i, 1);
  }
  return list;
}

// How faded a particle is, 0 (gone) to 1 (fresh) — drives opacity and scale.
function particleFade(p) {
  return p.maxLife > 0 ? clamp01(p.life / p.maxLife) : 0;
}

// A ring of particles thrown outward and up — splashes, dust, sparkles.
function burst(x, y, z, count, opts = {}, rand = Math.random) {
  const out = [];
  const speed = opts.speed ?? 2.2;
  const lift = opts.lift ?? 2.6;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + rand() * 0.5;
    const power = speed * (0.55 + rand() * 0.65);
    out.push(
      createParticle(x, y, z, {
        ...opts,
        vx: Math.cos(angle) * power,
        vz: Math.sin(angle) * power,
        vy: lift * (0.55 + rand() * 0.7),
        life: (opts.life ?? 0.7) * (0.7 + rand() * 0.6),
        spin: (rand() - 0.5) * 8,
      })
    );
  }
  return out;
}


// ====================================================================
// src/catalog.js
// ====================================================================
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
const FISH = [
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
const BUGS = [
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
const MATERIALS = [
  { id: 'branch', name: 'Tree Branch', source: 'tree', price: 5, color: 0x7d5a3c, weight: 3 },
  { id: 'weed', name: 'Weeds', source: 'ground', price: 10, color: 0x6f9e4a, weight: 3 },
  { id: 'wood', name: 'Wood', source: 'tree', price: 60, color: 0xa87d4e, weight: 3 },
  { id: 'hardwood', name: 'Hardwood', source: 'tree', price: 60, color: 0x6b4a2c, weight: 2 },
  { id: 'stone', name: 'Stone', source: 'rock', price: 75, color: 0x9a9a94, weight: 3 },
  { id: 'clay', name: 'Clay', source: 'rock', price: 100, color: 0xb0714a, weight: 2 },
  { id: 'iron_nugget', name: 'Iron Nugget', source: 'rock', price: 375, color: 0xb8bcc4, weight: 1 },
];

const TOOLS = [
  { id: 'rod', name: 'Fishing Rod', price: 500, blurb: 'For the river and the pond.' },
  { id: 'net', name: 'Bug Net', price: 500, blurb: 'Swing it at anything with too many legs.' },
];

// Furniture the shop stocks. `slot` decides where it can sit in your house.
const FURNITURE = [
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

const ALL_CRITTERS = [...FISH, ...BUGS];

function critterById(id) {
  return ALL_CRITTERS.find((c) => c.id === id) ?? null;
}

function furnitureById(id) {
  return FURNITURE.find((f) => f.id === id) ?? null;
}

function toolById(id) {
  return TOOLS.find((t) => t.id === id) ?? null;
}

function materialById(id) {
  return MATERIALS.find((m) => m.id === id) ?? null;
}

// Furniture the shop is allowed to stock — craft-only pieces are excluded so
// they stay a reward for gathering rather than something you can just buy.
function shopFurniture() {
  return FURNITURE.filter((f) => !f.craftOnly);
}

// Anything sellable, looked up by id.
function itemPrice(id) {
  return (
    critterById(id)?.price ??
    furnitureById(id)?.price ??
    toolById(id)?.price ??
    materialById(id)?.price ??
    0
  );
}


// ====================================================================
// src/physics.js
// ====================================================================
// Pure geometry helpers. No DOM/Three here so the collision math stays
// unit-testable. circleHit / stepToward / resolveCircleAABB are lifted from
// chicken_born/src/physics.js — same semantics, same call signatures.

// 2D (XZ-plane) circle overlap.
function circleHit(ax, az, ar, bx, bz, br) {
  const dx = ax - bx;
  const dz = az - bz;
  const r = ar + br;
  return dx * dx + dz * dz <= r * r;
}

// Move an entity toward a target in the XZ plane by `speed*dt`.
function stepToward(m, tx, tz, speed, dt) {
  const dx = tx - m.x;
  const dz = tz - m.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return m;
  const step = Math.min(d, speed * dt);
  m.x += (dx / d) * step;
  m.z += (dz / d) * step;
  return m;
}

// Push a circle (px,pz,pr) out of an axis-aligned box {x,z,w,d} along the
// shallowest axis. Returns the corrected {x,z}, or null if there's no overlap.
function resolveCircleAABB(px, pz, pr, box) {
  const hw = box.w / 2 + pr;
  const hd = box.d / 2 + pr;
  const dx = px - box.x;
  const dz = pz - box.z;
  if (Math.abs(dx) >= hw || Math.abs(dz) >= hd) return null; // clear
  const pushX = hw - Math.abs(dx);
  const pushZ = hd - Math.abs(dz);
  if (pushX < pushZ) return { x: box.x + (dx < 0 ? -hw : hw), z: pz };
  return { x: px, z: box.z + (dz < 0 ? -hd : hd) };
}

// Push a circle out of another circle (trees, rocks). Returns {x,z} or null.
function resolveCircleCircle(px, pz, pr, cx, cz, cr) {
  const dx = px - cx;
  const dz = pz - cz;
  const r = pr + cr;
  const d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return null; // clear
  const d = Math.sqrt(d2);
  // Dead centre: no meaningful direction, so pick +X arbitrarily.
  if (d < 1e-6) return { x: cx + r, z: cz };
  return { x: cx + (dx / d) * r, z: cz + (dz / d) * r };
}

// Is (px,pz) inside an axis-aligned box {x,z,w,d}?
function pointInBox(px, pz, box) {
  return Math.abs(px - box.x) <= box.w / 2 && Math.abs(pz - box.z) <= box.d / 2;
}

// Is (px,pz) inside a circle {x,z,r}?
function pointInCircle(px, pz, c) {
  const dx = px - c.x;
  const dz = pz - c.z;
  return dx * dx + dz * dz <= c.r * c.r;
}

// Clamp a position to [-limit, limit] on both axes.
function clampToSquare(px, pz, limit) {
  return {
    x: Math.min(limit, Math.max(-limit, px)),
    z: Math.min(limit, Math.max(-limit, pz)),
  };
}


// ====================================================================
// src/clock.js
// ====================================================================
// Real-world time drives the village: the sky, the season, and what's out and
// about. Every function here takes an explicit `nowMs` — nothing in src/ ever
// calls Date.now() itself, which is what keeps all of this deterministic under
// test. game.js reads the wall clock once per frame and passes it down.


// Which phase of day an hour (0-23) falls in. Ranges are [start, end) and the
// night range wraps past midnight.
function phaseAt(hour) {
  const phases = CONFIG.clock.phases;
  for (const [name, [start, end]] of Object.entries(phases)) {
    if (start < end) {
      if (hour >= start && hour < end) return name;
    } else if (hour >= start || hour < end) {
      return name; // wrapping range (night)
    }
  }
  return 'day'; // unreachable with a well-formed config
}

// Season for a calendar month (1-12).
function seasonOfMonth(month) {
  const seasons = CONFIG.clock.seasonMonths;
  for (const [name, months] of Object.entries(seasons)) {
    if (months.includes(month)) return name;
  }
  return 'spring';
}

const pad2 = (n) => String(n).padStart(2, '0');

// Stable per-day identifier in LOCAL time, e.g. '2026-08-12'. Daily resets
// (shop stock, critter spawns, one friendship point per villager) key off this.
function dayKey(nowMs) {
  const d = new Date(nowMs);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

// 12-hour display time, e.g. '8:05 pm'.
function formatTime(hour, minute) {
  const suffix = hour < 12 ? 'am' : 'pm';
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}:${pad2(minute)} ${suffix}`;
}

// Everything the game needs to know about "now", in one object.
function readClock(nowMs) {
  const d = new Date(nowMs);
  const hour = d.getHours();
  const minute = d.getMinutes();
  const month = d.getMonth() + 1;
  return {
    year: d.getFullYear(),
    month,
    day: d.getDate(),
    weekday: d.getDay(), // 0 = Sunday
    hour,
    minute,
    phase: phaseAt(hour),
    season: seasonOfMonth(month),
    dayKey: dayKey(nowMs),
    dayFraction: (hour * 60 + minute) / 1440, // 0 at midnight, 0.5 at noon
    time: formatTime(hour, minute),
  };
}

// Direction the sunlight comes FROM, as a unit-ish vector. The sun rises in the
// east at 6am, sits overhead at noon, and sets in the west at 6pm; y goes
// negative overnight, which the renderer reads as "switch to moonlight".
function sunVector(dayFraction) {
  const angle = (dayFraction - 0.25) * Math.PI * 2;
  return {
    x: Math.cos(angle),
    y: Math.sin(angle),
    z: 0.35, // slight southward tilt so shadows never fall perfectly flat
  };
}

// True when the sun is below the horizon (drives lit windows and moonlight).
function isDark(hour) {
  const phase = phaseAt(hour);
  return phase === 'night';
}


// ====================================================================
// src/economy.js
// ====================================================================
// Bells. Mirrors chicken_born/src/economy.js — a tiny module, but it's the one
// place a balance can change, so overdrafts are impossible by construction.

function earnBells(current, amount = 0) {
  if (amount < 0) throw new Error('earnBells needs a positive amount');
  return current + Math.floor(amount);
}

function canAfford(bells, price) {
  return bells >= price;
}

function spendBells(bells, price) {
  if (price < 0) throw new Error('spendBells needs a positive price');
  if (!canAfford(bells, price)) throw new Error('insufficient bells');
  return bells - Math.floor(price);
}

// Format for the HUD: 4800 -> "4,800".
function formatBells(bells) {
  return Math.floor(bells).toLocaleString('en-US');
}


// ====================================================================
// src/inventory.js
// ====================================================================
// Your pockets. A fixed number of slots, one item each — no stacking, so a
// good day's fishing genuinely fills you up and sends you to the shop.



function createInventory(size = CONFIG.inventory.slots) {
  return { slots: new Array(size).fill(null) };
}

function isFull(inv) {
  return inv.slots.every((s) => s !== null);
}

function count(inv) {
  return inv.slots.reduce((n, s) => n + (s ? 1 : 0), 0);
}

function capacity(inv) {
  return inv.slots.length;
}

// Build an item record from a catalog id. Returns null for an unknown id, so a
// stale save can't inject a phantom item.
function makeItem(kind, id) {
  const entry =
    kind === 'furniture' ? furnitureById(id)
      : kind === 'tool' ? toolById(id)
        : kind === 'material' ? materialById(id)
          : critterById(id);
  if (!entry) return null;
  return { kind, id, name: entry.name, price: entry.price };
}

// Put an item in the first free slot. Returns the slot index, or -1 if full.
function addItem(inv, item) {
  if (!item) return -1;
  const i = inv.slots.indexOf(null);
  if (i === -1) return -1;
  inv.slots[i] = item;
  return i;
}

function removeAt(inv, index) {
  if (index < 0 || index >= inv.slots.length) return null;
  const item = inv.slots[index];
  inv.slots[index] = null;
  return item;
}

function itemAt(inv, index) {
  if (index < 0 || index >= inv.slots.length) return null;
  return inv.slots[index];
}

// Every filled slot, with its index — what the UI iterates over.
function entries(inv) {
  return inv.slots
    .map((item, index) => ({ item, index }))
    .filter((e) => e.item !== null);
}

// --- serialisation --------------------------------------------------------
function serializeInventory(inv) {
  return inv.slots.map((s) => (s ? { kind: s.kind, id: s.id } : null));
}

// Rebuild from a save, dropping anything the catalog no longer knows about.
function deserializeInventory(raw, size = CONFIG.inventory.slots) {
  const inv = createInventory(size);
  if (!Array.isArray(raw)) return inv;
  raw.slice(0, size).forEach((entry, i) => {
    if (!entry || typeof entry !== 'object') return;
    const item = makeItem(entry.kind, entry.id);
    if (item) inv.slots[i] = item;
  });
  return inv;
}


// ====================================================================
// src/recipes.js
// ====================================================================
// DIY recipes. You learn them from your neighbours, gather the materials, and
// craft at the workbench in your house. Pure logic — the panel in game.js only
// renders what these functions return.



// `needs` maps material id -> how many. Everything here makes furniture, so
// crafting reuses the models the shop pieces already have.
const RECIPES = [
  { id: 'r_log_bench', name: 'Log Bench', makes: 'log_bench', needs: { wood: 5, hardwood: 3 } },
  { id: 'r_wooden_chair', name: 'Wooden Chair', makes: 'wooden_chair', needs: { wood: 4, branch: 2 } },
  { id: 'r_potted_fern', name: 'Potted Fern', makes: 'potted_fern', needs: { clay: 3, weed: 5 } },
  { id: 'r_stone_stool', name: 'Stone Stool', makes: 'stone_stool', needs: { stone: 6, branch: 2 } },
  { id: 'r_round_table', name: 'Round Table', makes: 'round_table', needs: { wood: 6, branch: 3 } },
  { id: 'r_floor_lamp', name: 'Floor Lamp', makes: 'floor_lamp', needs: { wood: 3, iron_nugget: 1 } },
  { id: 'r_bookshelf', name: 'Bookshelf', makes: 'bookshelf', needs: { wood: 8, hardwood: 4 } },
  { id: 'r_globe', name: 'Antique Globe', makes: 'globe', needs: { clay: 4, hardwood: 2, iron_nugget: 1 } },
  { id: 'r_record_player', name: 'Record Player', makes: 'record_player', needs: { hardwood: 5, iron_nugget: 2 } },
  { id: 'r_cosy_bed', name: 'Cosy Bed', makes: 'cosy_bed', needs: { wood: 10, hardwood: 6, clay: 2 } },
];

// The ones you already know when you move in — enough to craft something on
// day one without waiting on a neighbour to teach you.
const STARTER_RECIPES = ['r_log_bench', 'r_wooden_chair'];

function recipeById(id) {
  return RECIPES.find((r) => r.id === id) ?? null;
}

// How many of each material you're carrying, as { materialId: count }.
function materialCounts(inventory) {
  const counts = {};
  for (const { item } of entries(inventory)) {
    if (item.kind !== 'material') continue;
    counts[item.id] = (counts[item.id] ?? 0) + 1;
  }
  return counts;
}

// What you're still short of, as { materialId: howManyMore }. Empty when ready.
function missingFor(recipe, inventory) {
  const have = materialCounts(inventory);
  const short = {};
  for (const [id, need] of Object.entries(recipe.needs)) {
    const gap = need - (have[id] ?? 0);
    if (gap > 0) short[id] = gap;
  }
  return short;
}

function canCraft(recipe, inventory) {
  return Object.keys(missingFor(recipe, inventory)).length === 0;
}

// Consume the materials and hand back the finished piece. Crafting frees at
// least two slots and fills one, so it can never overflow your pockets — but
// the check stays in for safety if a recipe ever needs a single material.
function craft(recipe, inventory) {
  if (!recipe) return { error: 'unknown' };
  if (!canCraft(recipe, inventory)) return { error: 'missing', missing: missingFor(recipe, inventory) };

  // Take exactly what's needed, leaving any surplus alone.
  const remaining = { ...recipe.needs };
  for (const { item, index } of entries(inventory)) {
    if (item.kind !== 'material') continue;
    if (!remaining[item.id]) continue;
    removeAt(inventory, index);
    remaining[item.id] -= 1;
    if (remaining[item.id] === 0) delete remaining[item.id];
  }

  const made = makeItem('furniture', recipe.makes);
  if (!made) return { error: 'unknown' };
  if (isFull(inventory)) return { error: 'full' };
  addItem(inventory, made);
  return { item: made };
}

// A readable "3 Wood, 2 Branch" line for the crafting panel.
function describeNeeds(recipe) {
  return Object.entries(recipe.needs)
    .map(([id, n]) => `${n} ${materialById(id)?.name ?? id}`)
    .join(', ');
}

// Recipes you know but haven't built yet still show up; this is just for the
// panel's ordering — craftable first, then closest to craftable.
function sortByReadiness(recipeList, inventory) {
  return recipeList.slice().sort((a, b) => {
    const am = Object.keys(missingFor(a, inventory)).length;
    const bm = Object.keys(missingFor(b, inventory)).length;
    if (am !== bm) return am - bm;
    return a.name.localeCompare(b.name);
  });
}

// Pick a recipe the player hasn't learned yet. Returns null once they know all
// of them, which is what stops villagers repeating themselves forever.
function unknownRecipes(known) {
  return RECIPES.filter((r) => !known.includes(r.id));
}

function learnRandom(known, rng) {
  const pool = unknownRecipes(known);
  if (!pool.length) return null;
  return pool[Math.floor(rng() * pool.length) % pool.length];
}

// Guard against a save naming recipes or furniture the catalog has since dropped.
function validRecipeIds(ids) {
  if (!Array.isArray(ids)) return [];
  return ids.filter((id) => recipeById(id) && furnitureById(recipeById(id).makes));
}


// ====================================================================
// src/arcade.js
// ====================================================================
// The two cabinets in the arcade. Both are pure state machines — no DOM, no
// timers — so the rules, the payouts and every edge of the betting maths are
// unit-testable. game.js only draws what these return.


// ═══════════════════════════════════════════════════════════════════════
// Critter Match — a memory game. Pay a fee, turn over pairs, and the fewer
// moves you take the bigger the prize.
// ═══════════════════════════════════════════════════════════════════════

// Faces are just labels; the renderer maps them to critter emoji.
const MATCH_FACES = ['fish', 'bug', 'leaf', 'shell', 'flower', 'star', 'moon', 'bell'];

function createMatchGame(rng, pairs = CONFIG.arcade.matchPairs) {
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
function flipCard(game, index) {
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
function resolveFlips(game) {
  if (!game) return;
  for (const i of game.flipped) {
    const card = game.cards[i];
    if (!card.matched) card.revealed = false;
  }
  game.flipped = [];
}

// A perfect game takes exactly `pairs` moves. Payout scales down from there and
// never falls below the floor, so a scrappy game still pays something.
function matchPayout(moves, pairs) {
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
const LOW_CARD = 1;
const HIGH_CARD = 13;

function drawCard(rng) {
  return LOW_CARD + Math.floor(rng() * (HIGH_CARD - LOW_CARD + 1));
}

function createHighLow(rng, bet) {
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
function guessHighLow(game, choice, rng) {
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
function cashOut(game) {
  if (!game) return 0;
  const winnings = game.done && game.outcome === 'lost' ? 0 : game.pot;
  game.done = true;
  if (game.outcome !== 'lost' && game.outcome !== 'capped') game.outcome = 'cashed';
  return winnings;
}

// What a bet has to be: at least the minimum, no more than you're carrying.
function clampBet(bells, wanted) {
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
const REEL_SYMBOLS = [
  { id: 'cherry', weight: 9, three: 6, two: 0 },
  { id: 'bell', weight: 7, three: 8, two: 0 },
  { id: 'leaf', weight: 5, three: 15, two: 1 },
  { id: 'star', weight: 3, three: 40, two: 2 },
  { id: 'seven', weight: 1, three: 150, two: 4 },
];

function symbolById(id) {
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

function spinReels(rng) {
  return [spinOne(rng), spinOne(rng), spinOne(rng)];
}

// Three alike pays the symbol's `three`; exactly two alike pays its `two`.
function reelPayout(reels, bet) {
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
function createQuickDraw(rng, rounds = CONFIG.arcade.quickDrawRounds) {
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
function armQuickDraw(game, rng) {
  const cfg = CONFIG.arcade;
  game.state = 'waiting';
  game.waitLeft = cfg.quickDrawHoldMinMs + rng() * (cfg.quickDrawHoldMaxMs - cfg.quickDrawHoldMinMs);
  game.elapsed = 0;
  return game;
}

// Advance by `dtMs`. Flips 'waiting' to 'go' once the hold runs out, and times
// out a round the player never answers.
function tickQuickDraw(game, dtMs) {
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
function reactQuickDraw(game, rng) {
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

function averageReaction(times) {
  if (!times.length) return CONFIG.arcade.quickDrawTimeoutMs;
  return times.reduce((a, b) => a + b, 0) / times.length;
}

// Payout scales off the target time. Hitting the target or better pays the
// maximum; dawdling drops toward the floor but never below it.
function quickDrawPayout(times) {
  const cfg = CONFIG.arcade;
  const avg = averageReaction(times);
  if (avg <= 0) return cfg.quickDrawMaxPayout;
  const ratio = Math.min(1, cfg.quickDrawTargetMs / avg);
  return Math.max(cfg.quickDrawMinPayout, Math.round(cfg.quickDrawMaxPayout * ratio));
}


// ====================================================================
// src/frogger.js
// ====================================================================
// "Hop Home" — the arcade's Frogger cabinet. Cross the road, then ride the logs
// across the river, and fill every bay on the far bank.
//
// The whole thing is a pure state machine driven by dt in seconds: no canvas, no
// key handling, no clock. game.js draws `lanes` and `frog` and calls hopFrog on
// a key press, which means the collision and drowning rules are all testable.


const COLS = 13;
// Row layout, top to bottom: the home bank, four river rows, a safe median,
// four road rows, and the starting bank.
const ROWS = 11;
const HOME_ROW = 0;
const RIVER_ROWS = [1, 2, 3, 4];
const MEDIAN_ROW = 5;
const ROAD_ROWS = [6, 7, 8, 9];
const START_ROW = 10;

// Columns on the top bank that count as a bay; anything else up there is bank
// wall and kills you, exactly like the original.
const HOME_COLS = [1, 6, 11];

const FROG_WIDTH = 0.8; // a little forgiving on the edges

function makeLane(row, type, dir, speed, count, len, rng) {
  const items = [];
  const spacing = COLS / count;
  for (let i = 0; i < count; i++) {
    items.push({ x: i * spacing + rng() * (spacing * 0.4), len });
  }
  return { row, type, dir, speed, items };
}

// Later levels move faster. Traffic layout stays the same so the board is
// always readable — it's the speed that makes it hard.
function createFrogger(rng, level = 1) {
  const cfg = CONFIG.arcade;
  const boost = 1 + (level - 1) * 0.22;
  const lanes = [
    // river: logs to ride
    makeLane(1, 'river', 1, 1.5 * boost, 3, 3, rng),
    makeLane(2, 'river', -1, 2.1 * boost, 3, 2, rng),
    makeLane(3, 'river', 1, 1.1 * boost, 2, 4, rng),
    makeLane(4, 'river', -1, 1.7 * boost, 3, 3, rng),
    // road: traffic to dodge
    makeLane(6, 'road', -1, 2.4 * boost, 3, 1, rng),
    makeLane(7, 'road', 1, 1.6 * boost, 2, 2, rng),
    makeLane(8, 'road', -1, 3.0 * boost, 3, 1, rng),
    makeLane(9, 'road', 1, 2.0 * boost, 2, 1, rng),
  ];
  return {
    cols: COLS,
    rows: ROWS,
    lanes,
    frog: { x: Math.floor(COLS / 2), y: START_ROW },
    homes: HOME_COLS.map(() => false),
    lives: cfg.froggerLives,
    score: 0,
    level,
    bestRow: START_ROW, // furthest row reached this life, for progress points
    state: 'playing', // 'playing' | 'over' | 'won'
    lastEvent: null, // 'squashed' | 'drowned' | 'home' | 'lost' — one-shot for the renderer
  };
}

function laneAt(game, row) {
  return game.lanes.find((l) => l.row === row) ?? null;
}

// Does the frog at `x` overlap this lane item?
function overlaps(frogX, item) {
  const left = frogX + (1 - FROG_WIDTH) / 2;
  const right = left + FROG_WIDTH;
  return left < item.x + item.len && right > item.x;
}

// The log under the frog, or null if it's in open water.
function logUnder(lane, frogX) {
  if (!lane || lane.type !== 'river') return null;
  return lane.items.find((item) => overlaps(frogX, item)) ?? null;
}

function resetFrog(game) {
  game.frog.x = Math.floor(COLS / 2);
  game.frog.y = START_ROW;
  game.bestRow = START_ROW;
}

function die(game, reason) {
  game.lives -= 1;
  game.lastEvent = reason;
  if (game.lives <= 0) {
    game.state = 'over';
    return;
  }
  resetFrog(game);
}

// Which bay index a column lands in, or -1 for bank wall.
function bayAt(col) {
  return HOME_COLS.indexOf(col);
}

// One hop. dx/dy are -1, 0 or 1. Horizontal hops snap the frog back onto the
// grid, so riding a log part-way between columns doesn't misalign you forever.
function hopFrog(game, dx, dy) {
  if (!game || game.state !== 'playing') return { result: 'invalid' };
  if (![-1, 0, 1].includes(dx) || ![-1, 0, 1].includes(dy)) return { result: 'invalid' };
  if (dx !== 0 && dy !== 0) return { result: 'invalid' }; // no diagonals

  const nextY = game.frog.y + dy;
  if (nextY < HOME_ROW || nextY > START_ROW) return { result: 'blocked' };

  const nextX = Math.round(game.frog.x) + dx;
  if (nextX < 0 || nextX >= COLS) return { result: 'blocked' };

  game.frog.x = nextX;
  game.frog.y = nextY;

  // Progress points for each new row reached on this life.
  if (nextY < game.bestRow) {
    game.score += CONFIG.arcade.froggerRowPoints;
    game.bestRow = nextY;
  }

  if (nextY === HOME_ROW) return settleHome(game);
  return { result: 'hopped' };
}

// Landing on the top bank: a free bay scores, a filled one or bare bank kills.
function settleHome(game) {
  const bay = bayAt(Math.round(game.frog.x));
  if (bay === -1 || game.homes[bay]) {
    die(game, 'squashed');
    return { result: 'died', reason: 'squashed' };
  }

  game.homes[bay] = true;
  game.score += CONFIG.arcade.froggerHomePoints;
  game.lastEvent = 'home';

  if (game.homes.every(Boolean)) {
    game.state = 'won';
    return { result: 'won' };
  }
  resetFrog(game);
  return { result: 'home' };
}

// Advance traffic and the river, then work out what that did to the frog.
function stepFrogger(game, dt) {
  if (!game || game.state !== 'playing') return game;

  for (const lane of game.lanes) {
    for (const item of lane.items) {
      item.x += lane.dir * lane.speed * dt;
      // Wrap around once fully off the board.
      if (lane.dir > 0 && item.x > COLS) item.x = -item.len;
      else if (lane.dir < 0 && item.x + item.len < 0) item.x = COLS;
    }
  }

  const lane = laneAt(game, game.frog.y);
  if (!lane) return game; // banks and the median are always safe

  if (lane.type === 'road') {
    if (lane.items.some((item) => overlaps(game.frog.x, item))) {
      die(game, 'squashed');
    }
    return game;
  }

  // River: ride whatever is underfoot, or drown.
  const log = logUnder(lane, game.frog.x);
  if (!log) {
    die(game, 'drowned');
    return game;
  }
  game.frog.x += lane.dir * lane.speed * dt;
  // Carried off the edge of the board counts as drowning.
  if (game.frog.x < -0.5 || game.frog.x > COLS - 0.5) die(game, 'drowned');
  return game;
}

// Read and clear the one-shot event, so the renderer can play a sound once.
function takeEvent(game) {
  if (!game) return null;
  const event = game.lastEvent;
  game.lastEvent = null;
  return event;
}

// Score converts to bells, capped so a long session can't out-earn the village.
function froggerPayout(score) {
  const cfg = CONFIG.arcade;
  return Math.max(
    cfg.froggerMinPayout,
    Math.min(cfg.froggerMaxPayout, Math.round(score * cfg.froggerBellsPerPoint))
  );
}


// ====================================================================
// src/snake.js
// ====================================================================
// "Garden Snake" — the arcade's snake cabinet. Eat the fruit, grow, and don't
// bite yourself. Pure state machine driven by dt in seconds; the renderer just
// draws `snake` and `food`.


const SNAKE_COLS = 17;
const SNAKE_ROWS = 15;

function cellsEqual(a, b) {
  return a.x === b.x && a.y === b.y;
}

// A free cell, chosen from everything the snake isn't occupying. Returns null
// when the board is completely full, which is a win rather than a crash.
function placeFood(game, rng) {
  const free = [];
  for (let y = 0; y < game.rows; y++) {
    for (let x = 0; x < game.cols; x++) {
      if (!game.snake.some((s) => s.x === x && s.y === y)) free.push({ x, y });
    }
  }
  if (!free.length) return null;
  return free[Math.floor(rng() * free.length) % free.length];
}

function createSnake(rng) {
  const cfg = CONFIG.arcade;
  const midY = Math.floor(SNAKE_ROWS / 2);
  const midX = Math.floor(SNAKE_COLS / 2);
  const game = {
    cols: SNAKE_COLS,
    rows: SNAKE_ROWS,
    // Head first. Starts three long, heading right.
    snake: [{ x: midX, y: midY }, { x: midX - 1, y: midY }, { x: midX - 2, y: midY }],
    dir: { x: 1, y: 0 },
    nextDir: { x: 1, y: 0 },
    food: null,
    score: 0,
    interval: cfg.snakeStartInterval, // seconds per cell
    accum: 0,
    state: 'playing', // 'playing' | 'over' | 'won'
    lastEvent: null,
  };
  game.food = placeFood(game, rng);
  return game;
}

// Queue a turn. Reversing straight back into your own neck is rejected, and the
// turn only takes effect on the next tick — otherwise two quick presses in one
// tick could fold the snake back on itself.
function setDirection(game, dx, dy) {
  if (!game || game.state !== 'playing') return { result: 'invalid' };
  const legal = (dx === 0 && Math.abs(dy) === 1) || (dy === 0 && Math.abs(dx) === 1);
  if (!legal) return { result: 'invalid' };
  if (game.snake.length > 1 && dx === -game.dir.x && dy === -game.dir.y) {
    return { result: 'blocked' }; // no instant 180
  }
  game.nextDir = { x: dx, y: dy };
  return { result: 'turned' };
}

// Move exactly one cell. Exported so tests can step deterministically without
// worrying about the tick accumulator.
function advanceSnake(game, rng) {
  if (!game || game.state !== 'playing') return { result: 'invalid' };
  game.dir = { ...game.nextDir };

  const head = { x: game.snake[0].x + game.dir.x, y: game.snake[0].y + game.dir.y };

  if (head.x < 0 || head.x >= game.cols || head.y < 0 || head.y >= game.rows) {
    game.state = 'over';
    game.lastEvent = 'wall';
    return { result: 'died', reason: 'wall' };
  }

  const eating = !!game.food && cellsEqual(head, game.food);
  // The tail cell is about to move out of the way, so it isn't a collision —
  // unless we're growing this tick, in which case it stays put.
  const body = eating ? game.snake : game.snake.slice(0, -1);
  if (body.some((s) => cellsEqual(s, head))) {
    game.state = 'over';
    game.lastEvent = 'self';
    return { result: 'died', reason: 'self' };
  }

  game.snake.unshift(head);
  if (!eating) {
    game.snake.pop();
    return { result: 'moved' };
  }

  game.score += CONFIG.arcade.snakeFoodPoints;
  game.lastEvent = 'eat';
  game.interval = Math.max(CONFIG.arcade.snakeMinInterval, game.interval * CONFIG.arcade.snakeSpeedUp);
  game.food = placeFood(game, rng);
  if (!game.food) {
    game.state = 'won'; // filled the entire board
    return { result: 'won' };
  }
  return { result: 'ate' };
}

// Frame-loop entry point: banks up dt and advances a cell per interval.
function stepSnake(game, dt, rng) {
  if (!game || game.state !== 'playing') return game;
  game.accum += dt;
  // Guard against a huge dt (a backgrounded tab) turning into dozens of moves.
  let budget = 4;
  while (game.accum >= game.interval && game.state === 'playing' && budget-- > 0) {
    game.accum -= game.interval;
    advanceSnake(game, rng);
  }
  if (budget <= 0) game.accum = 0;
  return game;
}

function takeSnakeEvent(game) {
  if (!game) return null;
  const event = game.lastEvent;
  game.lastEvent = null;
  return event;
}

function snakePayout(score) {
  const cfg = CONFIG.arcade;
  return Math.max(
    cfg.snakeMinPayout,
    Math.min(cfg.snakeMaxPayout, Math.round(score * cfg.snakeBellsPerPoint))
  );
}


// ====================================================================
// src/breakout.js
// ====================================================================
// "Brick Bash" — the arcade's Breakout cabinet, and the only continuous-physics
// game in the building. Units are abstract: the board is BOARD_W by BOARD_H and
// the renderer scales that to the canvas.


const BOARD_W = 20;
const BOARD_H = 24;
const PADDLE_Y = 22.4;
const PADDLE_H = 0.5;
const BALL_R = 0.32;

const BRICK_ROWS = 5;
const BRICK_COLS = 9;
const BRICK_TOP = 3;
const BRICK_H = 0.9;

// Higher rows are worth more, same as the original.
function brickPoints(row) {
  return (BRICK_ROWS - row) * CONFIG.arcade.breakoutRowPoints;
}

function buildBricks() {
  const bricks = [];
  const margin = 0.6;
  const w = (BOARD_W - margin * 2) / BRICK_COLS;
  for (let row = 0; row < BRICK_ROWS; row++) {
    for (let col = 0; col < BRICK_COLS; col++) {
      bricks.push({
        x: margin + col * w,
        y: BRICK_TOP + row * BRICK_H,
        w,
        h: BRICK_H,
        row,
        alive: true,
      });
    }
  }
  return bricks;
}

// Put the ball back on the paddle, aimed up and slightly to one side.
function serveBall(game, rng) {
  const speed = CONFIG.arcade.breakoutBallSpeed;
  const angle = (-Math.PI / 2) + (rng() - 0.5) * 0.7; // mostly upward
  game.ball = {
    x: game.paddle.x,
    y: PADDLE_Y - BALL_R - 0.1,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
  };
  return game;
}

function createBreakout(rng) {
  const cfg = CONFIG.arcade;
  const game = {
    width: BOARD_W,
    height: BOARD_H,
    paddle: { x: BOARD_W / 2, w: cfg.breakoutPaddleW },
    ball: null,
    bricks: buildBricks(),
    lives: cfg.breakoutLives,
    score: 0,
    state: 'playing', // 'playing' | 'over' | 'won'
    lastEvent: null,
  };
  serveBall(game, rng);
  return game;
}

// Move the paddle to an absolute x, clamped so it stays on the board.
function movePaddle(game, x) {
  if (!game || game.state !== 'playing') return game;
  const half = game.paddle.w / 2;
  game.paddle.x = Math.min(BOARD_W - half, Math.max(half, x));
  return game;
}

function circleHitsBrick(ball, brick) {
  const nearestX = Math.max(brick.x, Math.min(ball.x, brick.x + brick.w));
  const nearestY = Math.max(brick.y, Math.min(ball.y, brick.y + brick.h));
  const dx = ball.x - nearestX;
  const dy = ball.y - nearestY;
  return dx * dx + dy * dy <= BALL_R * BALL_R;
}

function bricksLeft(game) {
  return game.bricks.filter((b) => b.alive).length;
}

function stepBreakout(game, dt, rng) {
  if (!game || game.state !== 'playing') return game;
  const ball = game.ball;

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Side and ceiling walls.
  if (ball.x < BALL_R) { ball.x = BALL_R; ball.vx = Math.abs(ball.vx); }
  else if (ball.x > BOARD_W - BALL_R) { ball.x = BOARD_W - BALL_R; ball.vx = -Math.abs(ball.vx); }
  if (ball.y < BALL_R) { ball.y = BALL_R; ball.vy = Math.abs(ball.vy); }

  // Paddle. Where it hits decides the angle, so the player can aim.
  const half = game.paddle.w / 2;
  if (
    ball.vy > 0 &&
    ball.y + BALL_R >= PADDLE_Y &&
    ball.y - BALL_R <= PADDLE_Y + PADDLE_H &&
    ball.x >= game.paddle.x - half - BALL_R &&
    ball.x <= game.paddle.x + half + BALL_R
  ) {
    const offset = (ball.x - game.paddle.x) / half; // -1 (left edge) .. 1 (right)
    const angle = (-Math.PI / 2) + offset * CONFIG.arcade.breakoutMaxBounceAngle;
    const speed = Math.hypot(ball.vx, ball.vy);
    ball.vx = Math.cos(angle) * speed;
    ball.vy = Math.sin(angle) * speed;
    ball.y = PADDLE_Y - BALL_R - 0.01;
    game.lastEvent = 'paddle';
  }

  // Bricks. Reflect off whichever axis the ball was least far into, so a hit on
  // a brick's side doesn't bounce it straight back down.
  for (const brick of game.bricks) {
    if (!brick.alive || !circleHitsBrick(ball, brick)) continue;
    brick.alive = false;
    game.score += brickPoints(brick.row);
    game.lastEvent = 'brick';

    const overlapX = Math.min(
      Math.abs(ball.x - brick.x), Math.abs(ball.x - (brick.x + brick.w))
    );
    const overlapY = Math.min(
      Math.abs(ball.y - brick.y), Math.abs(ball.y - (brick.y + brick.h))
    );
    if (overlapX < overlapY) ball.vx = -ball.vx;
    else ball.vy = -ball.vy;

    if (bricksLeft(game) === 0) {
      game.state = 'won';
      return game;
    }
    break; // one brick per frame keeps the bounce predictable
  }

  // Dropped it.
  if (ball.y - BALL_R > BOARD_H) {
    game.lives -= 1;
    game.lastEvent = 'lost';
    if (game.lives <= 0) game.state = 'over';
    else serveBall(game, rng);
  }
  return game;
}

function takeBreakoutEvent(game) {
  if (!game) return null;
  const event = game.lastEvent;
  game.lastEvent = null;
  return event;
}

function breakoutPayout(score) {
  const cfg = CONFIG.arcade;
  return Math.max(
    cfg.breakoutMinPayout,
    Math.min(cfg.breakoutMaxPayout, Math.round(score * cfg.breakoutBellsPerPoint))
  );
}


// ====================================================================
// src/museum.js
// ====================================================================
// The Museum. Donate the fish and bugs you catch and it keeps one of each on
// display — a running record of everything you've discovered in the village.
//
// Pure state: donations live in a Set of species ids on the GameState, and every
// function here works on that Set plus the inventory, so the "already have it"
// and collection-progress rules are all unit-testable. game.js only draws what
// museumStatus returns.



const isCritter = (item) => !!item && (item.kind === 'fish' || item.kind === 'bug');

// Can the item in hand go on display? Only fish/bugs, and only ones the museum
// doesn't already have.
function isDonatable(item, donations) {
  return isCritter(item) && !donations.has(item.id);
}

// Donate the critter in one slot. Returns { donated: <catalog entry> } and
// removes it from your pockets, or an error reason (leaving the slot untouched).
function donateSlot(donations, inventory, index) {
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
function donateAll(donations, inventory) {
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
function museumStatus(donations) {
  const fish = wingStatus(FISH, donations);
  const bugs = wingStatus(BUGS, donations);
  return { fish, bugs, donated: fish.donated + bugs.donated, total: fish.total + bugs.total };
}


// ====================================================================
// src/house.js
// ====================================================================
// Your house: one square room you can furnish, and a loan to pay off for a
// bigger one. Coordinates are room-local, centred on (0,0).



function createHouse() {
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

function roomSize(tier) {
  const sizes = CONFIG.house.roomSizes;
  return sizes[Math.max(0, Math.min(tier, sizes.length - 1))];
}

function maxTier() {
  return CONFIG.house.roomSizes.length - 1;
}

// What upgrading from `tier` to the next one costs. 0 means no upgrade left.
function upgradeCost(tier) {
  const loans = CONFIG.house.loans;
  const next = tier + 1;
  return next < loans.length ? loans[next] : 0;
}

// Snap to the placement grid so furniture lines up tidily.
function snap(value) {
  const g = CONFIG.house.placeGrid;
  return Math.round(value / g) * g;
}

// Half-extent a piece occupies: one grid square, which keeps overlap checks to
// a simple distance test and keeps pieces off the walls.
function footprint() {
  return CONFIG.house.placeGrid * 0.5;
}

function inRoom(house, x, z) {
  const half = roomSize(house.tier) / 2 - footprint();
  return Math.abs(x) <= half + 1e-9 && Math.abs(z) <= half + 1e-9;
}

// Is this square free? `ignoreId` lets a piece be "moved" onto its own square.
// The threshold sits just inside one grid step, so the neighbouring square is
// always available but the same square never is.
function isFree(house, x, z, ignoreId = null) {
  const limit = CONFIG.house.placeGrid * 0.9;
  return !house.furniture.some(
    (f) => f.id !== ignoreId && Math.abs(f.x - x) < limit && Math.abs(f.z - z) < limit
  );
}

function canPlace(house, x, z, ignoreId = null) {
  if (house.furniture.length >= CONFIG.house.maxFurniture && ignoreId === null) return false;
  return inRoom(house, x, z) && isFree(house, x, z, ignoreId);
}

// Put a piece down. Returns the placed record, or null if the spot won't take it.
function placeItem(house, itemId, x, z, rot = 0) {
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
function removeItem(house, id) {
  const i = house.furniture.findIndex((f) => f.id === id);
  if (i === -1) return null;
  const [removed] = house.furniture.splice(i, 1);
  house.rev++;
  return removed.itemId;
}

// Reach has to cover a full grid diagonal: snapping can put a piece up to half
// a square away on each axis from where you were standing when you placed it,
// and you must always be able to pick straight back up what you just put down.
function furnitureNear(house, x, z, range = CONFIG.house.placeGrid * 0.75) {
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
function takeLoan(house) {
  const cost = upgradeCost(house.tier);
  if (!cost) return { error: 'maxed' };
  if (house.debt > 0) return { error: 'owing' }; // clear the current one first
  house.tier += 1;
  house.debt = cost;
  return { tier: house.tier, debt: house.debt };
}

// Pay off some of what you owe. Never overpays: the payment is capped at the
// outstanding debt, and at what you're actually carrying.
function payDebt(house, bells, amount) {
  if (house.debt <= 0) return { error: 'nothing_owed' };
  const payment = Math.max(0, Math.min(Math.floor(amount), house.debt, bells));
  if (payment <= 0) return { error: 'poor' };
  house.debt -= payment;
  return { paid: payment, bells: bells - payment, debt: house.debt };
}

// --- serialisation --------------------------------------------------------
function serializeHouse(house) {
  return {
    tier: house.tier,
    debt: house.debt,
    furniture: house.furniture.map((f) => ({ itemId: f.itemId, x: f.x, z: f.z, rot: f.rot })),
  };
}

function deserializeHouse(raw) {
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


// ====================================================================
// src/shop.js
// ====================================================================
// The Trading Post. Buys anything you're carrying and sells a small furniture
// range that rotates daily — the stock is derived from the date, so it's the
// same all day for everyone and different tomorrow.






// Stable 32-bit hash of a day key like '2026-08-12', so the same date always
// seeds the same shelf.
function hashDayKey(key) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

// Today's furniture. Tools are always in stock and aren't part of the rotation.
function dailyStock(dayKey, count = CONFIG.shop.stockCount) {
  const rng = makeRng(hashDayKey(dayKey));
  const pool = shopFurniture(); // craft-only pieces never reach the shelf
  // Fisher-Yates off the seeded rng, then take the first `count`.
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length));
}

// Everything purchasable today: the rotating furniture plus the standing tools.
function shopCatalog(dayKey) {
  return [
    ...TOOLS.map((t) => ({ ...t, kind: 'tool' })),
    ...dailyStock(dayKey).map((f) => ({ ...f, kind: 'furniture' })),
  ];
}

// What the shop pays for something. Critters fetch full value; furniture and
// tools are resold at a loss, so buying things isn't a free round trip.
function sellValue(item) {
  if (!item) return 0;
  if (item.kind === 'fish' || item.kind === 'bug') return item.price;
  return Math.floor(item.price * CONFIG.shop.resaleRate);
}

// Sell one slot. Returns { bells, sold } or null if the slot was empty.
function sellSlot(bells, inventory, index) {
  const item = removeAt(inventory, index);
  if (!item) return null;
  return { bells: earnBells(bells, sellValue(item)), sold: item };
}

// Sell everything you caught, leaving tools and furniture alone.
function sellAllCritters(bells, inventory) {
  let total = 0;
  let sold = 0;
  inventory.slots.forEach((item, i) => {
    if (!item || (item.kind !== 'fish' && item.kind !== 'bug')) return;
    total += sellValue(item);
    removeAt(inventory, i);
    sold++;
  });
  return { bells: earnBells(bells, total), total, sold };
}

// Buy one catalog entry. Returns { bells, item } or a reason it failed.
function buy(bells, inventory, entry, ownedTools = []) {
  if (!entry) return { error: 'unknown' };
  if (entry.kind === 'tool' && ownedTools.includes(entry.id)) return { error: 'owned' };
  if (!canAfford(bells, entry.price)) return { error: 'poor' };
  if (isFull(inventory) && entry.kind !== 'tool') return { error: 'full' };

  const remaining = spendBells(bells, entry.price);
  // Tools go straight to your toolbelt rather than taking up a pocket.
  if (entry.kind === 'tool') return { bells: remaining, tool: entry.id };

  const item = makeItem(entry.kind, entry.id);
  addItem(inventory, item);
  return { bells: remaining, item };
}


// ====================================================================
// src/world.js
// ====================================================================
// The village: a fixed set of building plots plus seeded decoration. The same
// seed always regenerates the same village, so a saved seed is enough to bring
// the whole place back. Pure data — the renderer turns this into meshes.




const DOOR_GAP = 1.2; // how far in front of the wall the doorstep sits

// Buildings come straight from config (hand-placed so the village always
// reads well); each grows a collider and a doorstep on its south face.
function buildBuildings() {
  return CONFIG.world.plots.map((p) => ({
    ...p,
    box: { x: p.x, z: p.z, w: p.w, d: p.d },
    door: { x: p.x, z: p.z + p.d / 2 + DOOR_GAP },
  }));
}

// Water bodies: the river's straight reaches plus the pond.
function buildWater() {
  return {
    river: CONFIG.world.river.map((r) => ({ ...r })),
    pond: { ...CONFIG.world.pond },
  };
}

// Footbridges over the river — walkable rectangles the movement code crosses.
function buildBridges() {
  return (CONFIG.world.bridges ?? []).map((b) => ({ ...b }));
}

function isWater(world, x, z) {
  if (pointInCircle(x, z, world.water.pond)) return true;
  return world.water.river.some((r) => pointInBox(x, z, r));
}

// Would a decoration at (x,z) land somewhere silly — in the water, inside a
// building, blocking a doorway, or off the edge of the map?
function isClearSpot(world, x, z, margin) {
  const limit = world.half - CONFIG.world.edgeMargin;
  if (Math.abs(x) > limit || Math.abs(z) > limit) return false;
  if (isWater(world, x, z)) return false;
  // keep water margins walkable so you can always reach the bank to fish
  if (world.water.river.some((r) => pointInBox(x, z, { ...r, w: r.w + margin * 2, d: r.d + margin * 2 }))) return false;
  if (pointInCircle(x, z, { ...world.water.pond, r: world.water.pond.r + margin })) return false;
  for (const b of world.buildings) {
    if (pointInBox(x, z, { ...b.box, w: b.box.w + margin * 2, d: b.box.d + margin * 2 })) return false;
    const dd = Math.hypot(x - b.door.x, z - b.door.z);
    if (dd < 3.5) return false; // leave the doorstep clear
  }
  const ds = Math.hypot(x - CONFIG.world.spawn.x, z - CONFIG.world.spawn.z);
  if (ds < CONFIG.world.spawnClearRadius) return false; // keep the opening view clear
  return true;
}

// Scatter `count` items, rejecting spots that fail isClearSpot. Bounded retries
// so a crowded map can't spin forever — it just yields fewer items.
function scatter(world, rng, count, margin, make) {
  const out = [];
  const limit = world.half - CONFIG.world.edgeMargin;
  let attempts = 0;
  while (out.length < count && attempts < count * 40) {
    attempts++;
    const x = randRange(rng, -limit, limit);
    const z = randRange(rng, -limit, limit);
    if (!isClearSpot(world, x, z, margin)) continue;
    // don't stack decorations on top of each other
    if (out.some((o) => Math.hypot(o.x - x, o.z - z) < margin * 1.6)) continue;
    out.push(make(x, z, rng));
  }
  return out;
}

function generateWorld(seed = 1) {
  const rng = makeRng(seed);
  const size = CONFIG.world.size;
  const world = {
    seed,
    size,
    half: size / 2,
    buildings: buildBuildings(),
    water: buildWater(),
    bridges: buildBridges(),
    spawn: { ...CONFIG.world.spawn },
  };

  world.trees = scatter(world, rng, CONFIG.world.treeCount, 2.2, (x, z, r) => ({
    x,
    z,
    r: CONFIG.world.treeRadius,
    scale: randRange(r, 0.85, 1.25),
    sway: randRange(r, 0, Math.PI * 2), // per-tree phase so the canopy isn't in lockstep
  }));
  world.rocks = scatter(world, rng, CONFIG.world.rockCount, 1.6, (x, z, r) => ({
    x,
    z,
    r: CONFIG.world.rockRadius,
    scale: randRange(r, 0.7, 1.3),
    spin: randRange(r, 0, Math.PI * 2),
  }));
  // Flowers are decoration only — no collision, so they can sit anywhere open.
  world.flowers = scatter(world, rng, CONFIG.world.flowerCount, 0.8, (x, z, r) => ({
    x,
    z,
    kind: Math.floor(r() * 4), // colour index, resolved by the renderer
    scale: randRange(r, 0.8, 1.2),
  }));

  return world;
}

// Slide a circle of `radius` to a legal position: inside the map, out of every
// building, tree, rock, and body of water. Called every frame for the player and
// for each villager, so it stays allocation-light and does a single pass.
function resolveMovement(world, x, z, radius) {
  let px = x;
  let pz = z;

  const limit = world.half - CONFIG.world.edgeMargin;
  ({ x: px, z: pz } = clampToSquare(px, pz, limit));

  for (const b of world.buildings) {
    const hit = resolveCircleAABB(px, pz, radius, b.box);
    if (hit) { px = hit.x; pz = hit.z; }
  }
  // Standing on a bridge lets you cross the water beneath it, so skip the river
  // push entirely while your feet are on the planks.
  const onBridge = (world.bridges ?? []).some((b) => pointInBox(px, pz, b));
  if (!onBridge) {
    for (const r of world.water.river) {
      const hit = resolveCircleAABB(px, pz, radius, r);
      if (hit) { px = hit.x; pz = hit.z; }
    }
  }
  const pondHit = resolveCircleCircle(px, pz, radius, world.water.pond.x, world.water.pond.z, world.water.pond.r);
  if (pondHit) { px = pondHit.x; pz = pondHit.z; }

  for (const t of world.trees) {
    const hit = resolveCircleCircle(px, pz, radius, t.x, t.z, t.r);
    if (hit) { px = hit.x; pz = hit.z; }
  }
  for (const rock of world.rocks) {
    const hit = resolveCircleCircle(px, pz, radius, rock.x, rock.z, rock.r);
    if (hit) { px = hit.x; pz = hit.z; }
  }

  // A building push can shove you back into the map edge; re-clamp to be sure.
  return clampToSquare(px, pz, limit);
}

// Would the chase camera be looking from inside something solid at (x,z)?
// Only tall things count: the camera flies well above the rocks and the hedge,
// but tree canopies and rooflines reach its height.
function blocksCamera(world, x, z, probeR) {
  for (const b of world.buildings) {
    if (pointInBox(x, z, { ...b.box, w: b.box.w + probeR * 2, d: b.box.d + probeR * 2 })) return true;
  }
  for (const t of world.trees) {
    // Test against the canopy, which is much wider than the trunk collider.
    const canopyR = t.r + 1.15 * t.scale + probeR;
    const dx = x - t.x;
    const dz = z - t.z;
    if (dx * dx + dz * dz <= canopyR * canopyR) return true;
  }
  return false;
}

// How far behind the player the camera can sit without ending up inside a tree
// or a roof. Walks outward from the player and stops at the first obstruction,
// which is what keeps the view clear when you back into the scenery.
function clearCameraDistance(world, px, pz, yaw, maxDist, minDist = 2.6, probeR = 0.6) {
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const step = 0.4;
  for (let d = minDist; d <= maxDist; d += step) {
    if (blocksCamera(world, px - fx * d, pz - fz * d, probeR)) {
      return Math.max(minDist, d - step);
    }
  }
  return maxDist;
}

// Nearest building whose doorstep is within `range` of (x,z) — the "press E to
// go inside" check.
function buildingNearDoor(world, x, z, range = 2.2) {
  let best = null;
  let bestD = Infinity;
  for (const b of world.buildings) {
    const d = Math.hypot(x - b.door.x, z - b.door.z);
    if (d <= range && d < bestD) { best = b; bestD = d; }
  }
  return best;
}


// ====================================================================
// src/materials.js
// ====================================================================
// Crafting materials lying around the village. They cluster where you'd expect
// — branches and wood under the trees, stone and clay around the rocks, weeds
// out on the grass — and a fresh crop appears each day.






// Weighted draw, so iron nuggets stay scarce and branches are everywhere.
function pickMaterial(pool, rng) {
  if (!pool.length) return null;
  const total = pool.reduce((sum, m) => sum + m.weight, 0);
  let roll = rng() * total;
  for (const m of pool) {
    roll -= m.weight;
    if (roll <= 0) return m;
  }
  return pool[pool.length - 1];
}

function materialsFrom(source) {
  return MATERIALS.filter((m) => m.source === source);
}

// A spot near one of `list`, or null if there's nothing to sit beside.
function nearAny(list, spread, rng) {
  if (!list.length) return null;
  const item = list[randInt(rng, 0, list.length - 1)];
  return {
    x: item.x + randRange(rng, -spread, spread),
    z: item.z + randRange(rng, -spread, spread),
  };
}

// Scatter a day's worth of materials. Called on load and on each new day.
function spawnMaterials(world, rng, nextId) {
  const cfg = CONFIG.material;
  const out = [];
  const limit = world.half - CONFIG.world.edgeMargin - 1;

  // A piece inside a wall can never be picked up, so buildings are rejected
  // outright — with a little margin, since you stand a short way off to gather.
  const insideBuilding = (x, z) =>
    world.buildings.some((b) => pointInBox(x, z, { ...b.box, w: b.box.w + 1, d: b.box.d + 1 }));

  const place = (source, spot) => {
    if (!spot) return;
    if (Math.abs(spot.x) > limit || Math.abs(spot.z) > limit) return;
    if (isWater(world, spot.x, spot.z)) return; // never in the drink
    if (insideBuilding(spot.x, spot.z)) return;
    const pool = materialsFrom(source);
    const species = pickMaterial(pool, rng);
    if (!species) return;
    out.push({
      id: nextId(),
      materialId: species.id,
      x: spot.x,
      z: spot.z,
      spin: rng() * Math.PI * 2,
      taken: false,
    });
  };

  for (let i = 0; i < randInt(rng, cfg.treeMin, cfg.treeMax); i++) {
    place('tree', nearAny(world.trees, 2.4, rng));
  }
  for (let i = 0; i < randInt(rng, cfg.rockMin, cfg.rockMax); i++) {
    place('rock', nearAny(world.rocks, 2.0, rng));
  }
  for (let i = 0; i < randInt(rng, cfg.groundMin, cfg.groundMax); i++) {
    place('ground', { x: randRange(rng, -limit, limit), z: randRange(rng, -limit, limit) });
  }

  return out;
}

// The closest material you could bend down and pick up.
function nearestMaterial(materials, x, z, range = CONFIG.material.pickupRange) {
  let best = null;
  let bestD = Infinity;
  for (const m of materials) {
    if (m.taken) continue;
    const d = Math.hypot(m.x - x, m.z - z);
    if (d <= range && d < bestD) { best = m; bestD = d; }
  }
  return best;
}


// ====================================================================
// src/player.js
// ====================================================================
// The player character and its tank-style movement (A/D turn in place, W/S walk
// along your facing), matching chicken_born's control scheme. Pure logic: the
// renderer hands in a keys map and a dt, and reads the resulting position back.



const CONTROLS = {
  fwd: 'KeyW',
  back: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  run: 'ShiftLeft',
  interact: 'KeyE',
};

function createPlayer(spawn = CONFIG.world.spawn) {
  return {
    x: spawn.x,
    z: spawn.z,
    yaw: spawn.yaw ?? 0, // facing angle (radians)
    speed: 0, // current ground speed, for the walk-cycle animation
    moving: false,
  };
}

// Tank movement inside a square room. Same controls as outdoors, but bounded by
// the walls instead of the village collision set.
function movePlayerInRoom(player, keys, dt, halfExtent) {
  const p = CONFIG.player;
  if (keys[CONTROLS.left]) player.yaw += p.turnSpeed * dt;
  if (keys[CONTROLS.right]) player.yaw -= p.turnSpeed * dt;

  let mv = 0;
  if (keys[CONTROLS.fwd]) mv += 1;
  if (keys[CONTROLS.back]) mv -= 1;

  const limit = Math.max(0, halfExtent - p.radius);
  if (mv !== 0) {
    const speed = p.moveSpeed * 0.75; // indoor shuffle, not a sprint
    const nx = player.x + Math.sin(player.yaw) * mv * speed * dt;
    const nz = player.z + Math.cos(player.yaw) * mv * speed * dt;
    const cx = Math.min(limit, Math.max(-limit, nx));
    const cz = Math.min(limit, Math.max(-limit, nz));
    const moved = Math.hypot(cx - player.x, cz - player.z);
    player.x = cx;
    player.z = cz;
    player.speed = dt > 0 ? moved / dt : 0;
  } else {
    player.speed = 0;
  }
  player.moving = player.speed > 0.05;
  player.running = false;
  return player;
}

// One frame of movement. Returns the player for convenience.
function movePlayer(world, player, keys, dt) {
  const p = CONFIG.player;
  if (keys[CONTROLS.left]) player.yaw += p.turnSpeed * dt;
  if (keys[CONTROLS.right]) player.yaw -= p.turnSpeed * dt;

  let mv = 0;
  if (keys[CONTROLS.fwd]) mv += 1;
  if (keys[CONTROLS.back]) mv -= 1;

  const running = !!keys[CONTROLS.run] && mv > 0;
  const speed = p.moveSpeed * (running ? p.runMultiplier : 1);

  if (mv !== 0) {
    const fx = Math.sin(player.yaw);
    const fz = Math.cos(player.yaw);
    const nx = player.x + fx * mv * speed * dt;
    const nz = player.z + fz * mv * speed * dt;
    const resolved = resolveMovement(world, nx, nz, p.radius);
    // Actual distance covered after collisions — a player pressed into a wall
    // reports ~0 and stops the walk animation.
    const moved = Math.hypot(resolved.x - player.x, resolved.z - player.z);
    player.x = resolved.x;
    player.z = resolved.z;
    player.speed = dt > 0 ? moved / dt : 0;
  } else {
    player.speed = 0;
  }

  player.moving = player.speed > 0.05;
  player.running = running && player.moving;
  return player;
}


// ====================================================================
// src/critters.js
// ====================================================================
// Fish and bugs: what's out right now, where it sits, and whether you caught it.
// All of it is a pure function of (catalog, clock, rng), so a test can ask
// "what's biting in the river at 2am in January?" without a browser.





// Is `hour` inside an [start, end) window that may wrap past midnight?
function inHourWindow(hour, window) {
  if (!window) return true; // out all day
  const [start, end] = window;
  if (start === end) return true;
  if (start < end) return hour >= start && hour < end;
  return hour >= start || hour < end; // wraps midnight
}

function inSeasonMonth(month, months) {
  return !months || months.includes(month);
}

// Everything of one kind that could appear at this time, in this place.
function activeSpecies(list, month, hour, where = null) {
  return list.filter(
    (s) =>
      (where === null || s.where === where) &&
      inSeasonMonth(month, s.months) &&
      inHourWindow(hour, s.hours)
  );
}

// Rarer things are worth more, so weight the draw by 1/price. Without this a
// 10,000-bell sturgeon would be as common as a 90-bell minnow.
function pickWeighted(species, rng) {
  if (!species.length) return null;
  const weights = species.map((s) => 1 / Math.sqrt(Math.max(1, s.price)));
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = rng() * total;
  for (let i = 0; i < species.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return species[i];
  }
  return species[species.length - 1];
}

// --- spawning -------------------------------------------------------------
// A random point inside one of the river reaches or the pond.
function randomWaterPoint(world, where, rng) {
  if (where === 'pond') {
    const p = world.water.pond;
    // sqrt keeps the distribution even across the disc rather than clumping
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * (p.r - 1.2);
    return { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r };
  }
  const reaches = world.water.river;
  const reach = reaches[randInt(rng, 0, reaches.length - 1)];
  return {
    x: reach.x + randRange(rng, -reach.w / 2 + 0.8, reach.w / 2 - 0.8),
    z: reach.z + randRange(rng, -reach.d / 2 + 0.8, reach.d / 2 - 0.8),
  };
}

// Bugs sit on the ground, at the foot of a tree, or on a flower, depending on
// the species' `where`.
function randomLandPoint(world, where, rng) {
  const pickNear = (list, spread) => {
    if (!list.length) return null;
    const item = list[randInt(rng, 0, list.length - 1)];
    return {
      x: item.x + randRange(rng, -spread, spread),
      z: item.z + randRange(rng, -spread, spread),
    };
  };

  let spot = null;
  if (where === 'tree') spot = pickNear(world.trees, 1.6);
  else if (where === 'flower') spot = pickNear(world.flowers, 0.9);

  if (!spot) {
    const limit = world.half - CONFIG.world.edgeMargin - 1;
    spot = { x: randRange(rng, -limit, limit), z: randRange(rng, -limit, limit) };
  }
  // Never leave a bug floating on the water.
  return isWater(world, spot.x, spot.z) ? null : spot;
}

// Populate the village. Called on load and again whenever the calendar day
// rolls over, so each day brings a fresh set out.
function spawnCritters(world, clock, rng, nextId) {
  const out = [];
  const cfg = CONFIG.critter;

  // fish, split across the two kinds of water
  for (const where of ['river', 'pond']) {
    const pool = activeSpecies(FISH, clock.month, clock.hour, where);
    if (!pool.length) continue;
    const count = randInt(rng, cfg.fishMin, cfg.fishMax);
    for (let i = 0; i < count; i++) {
      const species = pickWeighted(pool, rng);
      const spot = randomWaterPoint(world, where, rng);
      out.push({
        id: nextId(),
        kind: 'fish',
        speciesId: species.id,
        shadow: species.shadow,
        where,
        x: spot.x,
        z: spot.z,
        drift: rng() * Math.PI * 2, // heading, so shadows wander the water
        caught: false,
      });
    }
  }

  // bugs
  const bugPool = activeSpecies(BUGS, clock.month, clock.hour, null);
  if (bugPool.length) {
    const count = randInt(rng, cfg.bugMin, cfg.bugMax);
    for (let i = 0; i < count; i++) {
      const species = pickWeighted(bugPool, rng);
      const spot = randomLandPoint(world, species.where, rng);
      if (!spot) continue; // landed on water — skip rather than float
      out.push({
        id: nextId(),
        kind: 'bug',
        speciesId: species.id,
        where: species.where,
        x: spot.x,
        z: spot.z,
        fleeing: false,
        caught: false,
      });
    }
  }

  return out;
}

// --- per-frame ------------------------------------------------------------
// Fish shadows drift around their patch of water; bugs sit still until you get
// close, then scarper.
function updateCritters(critters, world, player, dt, rng) {
  const cfg = CONFIG.critter;
  for (const c of critters) {
    if (c.caught) continue;

    if (c.kind === 'fish') {
      c.drift += randRange(rng, -1, 1) * dt; // lazy wander
      const nx = c.x + Math.sin(c.drift) * cfg.fishSpeed * dt;
      const nz = c.z + Math.cos(c.drift) * cfg.fishSpeed * dt;
      // Stay in the water — bounce off the bank by reversing the heading.
      if (isWater(world, nx, nz)) { c.x = nx; c.z = nz; }
      else c.drift += Math.PI * 0.6;
      continue;
    }

    // bug
    const d = Math.hypot(player.x - c.x, player.z - c.z);
    if (d < cfg.bugFleeRange && player.running) {
      c.fleeing = true;
    }
    if (c.fleeing) {
      const away = Math.atan2(c.x - player.x, c.z - player.z);
      c.x += Math.sin(away) * cfg.bugFleeSpeed * dt;
      c.z += Math.cos(away) * cfg.bugFleeSpeed * dt;
      if (d > cfg.bugFleeRange * 2.5) c.fleeing = false;
    }
  }
  return critters;
}

// --- catching -------------------------------------------------------------
function nearestCritter(critters, kind, x, z, range) {
  let best = null;
  let bestD = Infinity;
  for (const c of critters) {
    if (c.caught || c.kind !== kind) continue;
    const d = Math.hypot(c.x - x, c.z - z);
    if (d <= range && d < bestD) { best = c; bestD = d; }
  }
  return best;
}

// Is there fishable water within casting distance, and which body is it?
function waterInFront(world, x, z, yaw) {
  const cfg = CONFIG.critter;
  for (let d = 1; d <= cfg.castRange; d += 0.5) {
    const px = x + Math.sin(yaw) * d;
    const pz = z + Math.cos(yaw) * d;
    if (isWater(world, px, pz)) {
      const inPond = Math.hypot(px - world.water.pond.x, pz - world.water.pond.z) <= world.water.pond.r;
      return { x: px, z: pz, where: inPond ? 'pond' : 'river' };
    }
  }
  return null;
}

// Start a cast. If a fish shadow is drifting near where the bobber landed you
// hook that specific fish, so what you reel in matches what you could see. With
// no shadow nearby it falls back to whatever's in season here. Returns null when
// nothing at all is biting (wrong month, wrong hour).
function castLine(world, clock, rng, spot, target = null) {
  let species = null;
  if (target) {
    species = FISH.find((f) => f.id === target.speciesId) ?? null;
  }
  if (!species) {
    const pool = activeSpecies(FISH, clock.month, clock.hour, spot.where);
    if (!pool.length) return null;
    species = pickWeighted(pool, rng);
  }
  const cfg = CONFIG.critter;
  return {
    state: 'waiting',
    spot,
    speciesId: species.id,
    shadow: species.shadow,
    targetId: target ? target.id : null, // which shadow to remove on a catch
    timer: randRange(rng, cfg.biteWaitMin, cfg.biteWaitMax),
    result: null,
  };
}

// Advance a cast. Moves waiting -> bite -> missed on its own; hooking is the
// player's job (see hookFish).
function updateFishing(fishing, dt) {
  if (!fishing || fishing.state === 'done') return fishing;
  fishing.timer -= dt;
  if (fishing.timer > 0) return fishing;

  if (fishing.state === 'waiting') {
    fishing.state = 'bite';
    fishing.timer = CONFIG.critter.biteWindow;
  } else if (fishing.state === 'bite') {
    fishing.state = 'done';
    fishing.result = 'missed'; // too slow — it got away
  }
  return fishing;
}

// Strike. Only lands during the bite window; striking early scares it off.
function hookFish(fishing) {
  if (!fishing || fishing.state === 'done') return null;
  if (fishing.state === 'bite') {
    fishing.state = 'done';
    fishing.result = 'caught';
    return { kind: 'fish', speciesId: fishing.speciesId };
  }
  fishing.state = 'done';
  fishing.result = 'scared'; // struck too early
  return null;
}

// Swing the net. Returns the caught critter or null.
function swingNet(critters, x, z) {
  const bug = nearestCritter(critters, 'bug', x, z, CONFIG.critter.netRange);
  if (!bug) return null;
  bug.caught = true;
  return { kind: 'bug', speciesId: bug.speciesId };
}


// ====================================================================
// src/villagers.js
// ====================================================================
// The neighbours. Each villager potters around their own corner of the village
// by day, heads indoors at night, and remembers how well they know you.
// Pure logic — the renderer just reads x/z/yaw and draws an animal there.





// States: 'idle' (standing about) | 'walking' | 'heading_home' | 'inside'
function createVillagers(world) {
  return CONFIG.villager.roster.map((entry) => {
    const home = world.buildings.find((b) => b.id === entry.homeId);
    const spot = home ? home.door : { x: 0, z: 0 };
    return {
      ...entry,
      home: { x: spot.x, z: spot.z },
      x: spot.x,
      z: spot.z,
      yaw: 0,
      state: 'idle',
      idleLeft: 0,
      target: { x: spot.x, z: spot.z },
      moving: false,
      friendship: 0,
      lastGreetDay: null, // dayKey of the last chat, so hearts grow once a day
    };
  });
}

// Villagers keep village hours: indoors overnight, out and about by day.
function isBedtime(hour) {
  const { bedHour, wakeHour } = CONFIG.villager;
  return hour >= bedHour || hour < wakeHour;
}

// Pick somewhere to wander to, within wanderRadius of home and on dry land.
function pickTarget(v, world, rng) {
  const r = CONFIG.villager.wanderRadius;
  for (let attempt = 0; attempt < 12; attempt++) {
    const angle = rng() * Math.PI * 2;
    const dist = randRange(rng, 2, r);
    const x = v.home.x + Math.cos(angle) * dist;
    const z = v.home.z + Math.sin(angle) * dist;
    // resolveMovement slides out of anything solid; if the spot barely moves,
    // it was already walkable.
    const fixed = resolveMovement(world, x, z, CONFIG.villager.radius);
    if (Math.hypot(fixed.x - x, fixed.z - z) < 0.25) return { x: fixed.x, z: fixed.z };
  }
  return { x: v.home.x, z: v.home.z }; // hemmed in — just go home
}

function faceAlong(v, fromX, fromZ) {
  const dx = v.x - fromX;
  const dz = v.z - fromZ;
  if (Math.hypot(dx, dz) > 1e-4) v.yaw = Math.atan2(dx, dz);
}

// One frame for one villager.
function updateVillager(v, world, clock, rng, dt) {
  const cfg = CONFIG.villager;
  const bedtime = isBedtime(clock.hour);

  if (bedtime && v.state !== 'inside') {
    v.state = 'heading_home';
    v.target = { x: v.home.x, z: v.home.z };
  } else if (!bedtime && v.state === 'inside') {
    // Back out onto the doorstep to start the day.
    v.x = v.home.x;
    v.z = v.home.z;
    v.state = 'idle';
    v.idleLeft = randRange(rng, cfg.idleMin, cfg.idleMax);
  }

  const prevX = v.x;
  const prevZ = v.z;

  switch (v.state) {
    case 'inside':
      v.moving = false;
      return v;

    case 'heading_home': {
      stepToward(v, v.target.x, v.target.z, cfg.moveSpeed, dt);
      const fixed = resolveMovement(world, v.x, v.z, cfg.radius);
      v.x = fixed.x;
      v.z = fixed.z;
      if (Math.hypot(v.x - v.target.x, v.z - v.target.z) < 0.6) v.state = 'inside';
      break;
    }

    case 'walking': {
      stepToward(v, v.target.x, v.target.z, cfg.moveSpeed, dt);
      const fixed = resolveMovement(world, v.x, v.z, cfg.radius);
      v.x = fixed.x;
      v.z = fixed.z;
      if (Math.hypot(v.x - v.target.x, v.z - v.target.z) < 0.5) {
        v.state = 'idle';
        v.idleLeft = randRange(rng, cfg.idleMin, cfg.idleMax);
      }
      break;
    }

    case 'idle':
    default:
      v.idleLeft -= dt;
      if (v.idleLeft <= 0) {
        v.target = pickTarget(v, world, rng);
        v.state = 'walking';
      }
      break;
  }

  const moved = Math.hypot(v.x - prevX, v.z - prevZ);
  v.moving = moved > 1e-4;
  if (v.moving) faceAlong(v, prevX, prevZ);
  return v;
}

function updateVillagers(villagers, world, clock, rng, dt) {
  for (const v of villagers) updateVillager(v, world, clock, rng, dt);
  return villagers;
}

// Closest villager you could strike up a conversation with. Villagers who've
// gone indoors for the night aren't available.
function nearestVillager(villagers, x, z, range = CONFIG.villager.talkRange) {
  let best = null;
  let bestD = Infinity;
  for (const v of villagers) {
    if (v.state === 'inside') continue;
    const d = Math.hypot(v.x - x, v.z - z);
    if (d <= range && d < bestD) { best = v; bestD = d; }
  }
  return best;
}

// Chatting builds friendship, but only the first time each day — so you can't
// farm hearts by mashing E.
function greet(v, dayKey) {
  if (v.lastGreetDay === dayKey) return false;
  v.lastGreetDay = dayKey;
  v.friendship = Math.min(CONFIG.villager.maxFriendship, v.friendship + 1);
  return true;
}

// Friendship tier, which picks how warmly they talk to you.
function friendshipTier(friendship) {
  if (friendship >= 12) return 'close';
  if (friendship >= 5) return 'friendly';
  return 'new';
}

// How many hearts to show in the UI (0-5).
function hearts(friendship) {
  return Math.min(5, Math.floor((friendship / CONFIG.villager.maxFriendship) * 5 + 0.0001));
}


// ====================================================================
// src/dialogue.js
// ====================================================================
// What the neighbours actually say. Lines are chosen from personality ×
// friendship tier, with time-of-day and seasonal flavour mixed in, so the same
// villager sounds different in December at dusk than in June at breakfast.


const GREETINGS = {
  cheerful: {
    new: [
      "Oh! A new face on the lane. I'm so glad you're here.",
      "Hello hello! Isn't it a lovely day to be outside?",
      "You must be the new neighbour. Make yourself at home!",
    ],
    friendly: [
      "There you are! I was hoping I'd bump into you today.",
      "You always turn up right when the light's at its prettiest.",
      "I saved you a smile. Here — have it.",
    ],
    close: [
      "You know, this village was quieter before you moved in. Better now.",
      "I tell everyone about you. I hope that's alright!",
      "Whatever you're up to today, count me in.",
    ],
  },
  grumpy: {
    new: [
      "Hmph. Another neighbour. Don't go tramping through my flowerbeds.",
      "You're the new one. Fine. Just keep the noise down.",
      "I was having a perfectly quiet morning, you know.",
    ],
    friendly: [
      "You again. ...I suppose that's not the worst thing.",
      "Don't tell the others, but you're tolerable company.",
      "If you're going to stand there, at least stand there quietly.",
    ],
    close: [
      "I put the kettle on. Two cups. Don't read into it.",
      "You're the only one round here with any sense. Don't waste it.",
      "Fine, yes, I'm pleased to see you. Don't make a thing of it.",
    ],
  },
  peppy: {
    new: [
      "HI HI HI! Are you new?! You're new! This is the BEST!",
      "Oh wow oh wow, a neighbour! Do you like fishing? I love fishing!",
      "You have to see the whole village. Come on! Well — later. But soon!",
    ],
    friendly: [
      "There's my favourite person! Okay, top three. Top two!",
      "I have SO much to tell you and I've forgotten all of it!",
      "Race you to the river! ...Okay, walk you to the river.",
    ],
    close: [
      "Best friends stuff! We're doing best friends stuff right now!",
      "I decided you're officially part of my family. It's done. No takebacks.",
      "If you ever move away I will simply lie down in the road.",
    ],
  },
  thoughtful: {
    new: [
      "Welcome. A place like this takes a while to know. Be patient with it.",
      "Hello. I find new neighbours change a village in ways nobody predicts.",
      "You've picked a good spot. The light here is worth staying for.",
    ],
    friendly: [
      "I was just thinking about something. Now I've forgotten it — but hello.",
      "Do you ever notice how the village sounds different each month?",
      "It's good to see you. That's the whole thought, really.",
    ],
    close: [
      "I keep a little list of good things. You're on it, near the top.",
      "Some people arrive somewhere and it becomes home. You did that.",
      "Sit with me a moment. We don't have to say anything.",
    ],
  },
  sleepy: {
    new: [
      "Mm? Oh... hello. Sorry, I was somewhere else entirely.",
      "New neighbour, hm? That's nice... that's very nice...",
      "Don't mind me. I do most of my thinking with my eyes shut.",
    ],
    friendly: [
      "Oh good, it's you. I can keep dozing, then.",
      "I dreamt about the river last night. Or I was at the river. One of those.",
      "You're very restful to be around. That's a compliment.",
    ],
    close: [
      "I've decided you count as a comfortable chair. Highest praise, that.",
      "If I nod off mid-sentence, just wait. I always come back to it.",
      "Best nap I ever had was on a day you were about. Related, probably.",
    ],
  },
};

// Flavour that overrides the greeting some of the time.
const TIME_LINES = {
  dawn: [
    "You're up early. The whole village smells like wet grass right now.",
    "Nobody's about at this hour. Just us and the birds.",
    "Morning light makes everything look freshly painted, doesn't it?",
  ],
  day: [
    "Perfect afternoon for doing absolutely nothing useful.",
    "I've been out here so long I've lost track of the hour.",
    "Everyone's out today. It's practically a crowd, for us.",
  ],
  dusk: [
    "Look at that sky. It does this every evening and I never get bored.",
    "Nearly time to head in. I always leave it a bit too late.",
    "Evening's my favourite. The whole place goes gold.",
  ],
  night: [
    "You're out late! Mind how you go in the dark.",
    "It's so quiet now you can hear the river from here.",
    "I should be asleep. So should you, probably.",
  ],
};

const SEASON_LINES = {
  spring: [
    "Everything's coming up all at once. I can barely keep track.",
    "The blossom's out. It only lasts a week or two, so look properly.",
    "Spring makes me want to start about nine things and finish none.",
  ],
  summer: [
    "Too hot to do much. Perfect excuse, really.",
    "The bugs are out in force. Some of them are worth a fortune, you know.",
    "Long evenings. That's the best part of summer, I reckon.",
  ],
  autumn: [
    "The trees have gone all orange. Show-offs.",
    "There's a chill coming in off the water now. Won't be long.",
    "Autumn's when the village looks its absolute best. I'll hear no argument.",
  ],
  winter: [
    "Snow on the rooftops. Makes the whole lane look like a postcard.",
    "Cold enough to see your breath! I love it. I hate it. Both.",
    "Not much growing now. Good season for staying in and thinking.",
  ],
};

function pick(list, rng) {
  return list[Math.floor(rng() * list.length) % list.length];
}

// One line of conversation. Roughly a third of the time a villager will comment
// on the hour or the season instead of greeting you.
function pickLine(villager, clock, rng) {
  const roll = rng();
  if (roll < 0.18) return pick(TIME_LINES[clock.phase] ?? TIME_LINES.day, rng);
  if (roll < 0.34) return pick(SEASON_LINES[clock.season] ?? SEASON_LINES.spring, rng);

  const byPersonality = GREETINGS[villager.personality] ?? GREETINGS.cheerful;
  const tier = friendshipTier(villager.friendship);
  return pick(byPersonality[tier] ?? byPersonality.new, rng);
}

// Shown the first time you talk to someone on a given day, when hearts go up.
function friendshipNote(villager) {
  const tier = friendshipTier(villager.friendship);
  if (tier === 'close') return `${villager.name} is delighted to see you.`;
  if (tier === 'friendly') return `${villager.name} is warming to you.`;
  return `${villager.name} is getting to know you.`;
}


// ====================================================================
// src/save.js
// ====================================================================
// Persistence. The pure serialize/deserialize pair is separate from the storage
// wrapper so tests can round-trip a save without a browser — and so a corrupt or
// stale save degrades into "start a fresh village" instead of throwing.






const SAVE_VERSION = 1;

// Snapshot the parts of the game that should survive a reload. Anything
// derivable (the world itself, the clock) is rebuilt from the seed on load.
function serialize(game) {
  return {
    version: SAVE_VERSION,
    seed: game.world.seed,
    player: {
      x: game.player.x,
      z: game.player.z,
      yaw: game.player.yaw,
    },
    bells: game.bells,
    lastDayKey: game.lastDayKey,
    inventory: serializeInventory(game.inventory),
    donations: [...game.donations],
    tools: [...game.tools],
    equipped: game.equipped,
    house: serializeHouse(game.house),
    knownRecipes: [...game.knownRecipes],
    // Only the parts of a villager that aren't rebuilt from config each load.
    villagers: game.villagers.map((v) => ({
      id: v.id,
      friendship: v.friendship,
      lastGreetDay: v.lastGreetDay,
    })),
  };
}

// Validate and normalise a parsed save. Returns null if it's unusable, which
// the caller treats as "no save".
function deserialize(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.version !== SAVE_VERSION) return null; // future migrations hook in here
  const num = (v, fallback) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
  const p = raw.player && typeof raw.player === 'object' ? raw.player : {};
  return {
    version: raw.version,
    seed: num(raw.seed, 1),
    player: {
      x: num(p.x, CONFIG.world.spawn.x),
      z: num(p.z, CONFIG.world.spawn.z),
      yaw: num(p.yaw, CONFIG.world.spawn.yaw),
    },
    bells: Math.max(0, Math.floor(num(raw.bells, 0))),
    lastDayKey: typeof raw.lastDayKey === 'string' ? raw.lastDayKey : null,
    villagers: Array.isArray(raw.villagers)
      ? raw.villagers
          .filter((v) => v && typeof v.id === 'string')
          .map((v) => ({
            id: v.id,
            friendship: Math.max(0, Math.min(CONFIG.villager.maxFriendship, Math.floor(num(v.friendship, 0)))),
            lastGreetDay: typeof v.lastGreetDay === 'string' ? v.lastGreetDay : null,
          }))
      : [],
    // Inventory contents are validated against the catalog on rebuild, so this
    // just has to be an array; unknown tool ids are dropped here.
    inventory: Array.isArray(raw.inventory) ? raw.inventory : [],
    // Drop any donated id the catalog no longer knows about.
    donations: Array.isArray(raw.donations) ? raw.donations.filter((id) => critterById(id)) : [],
    tools: Array.isArray(raw.tools) ? raw.tools.filter((t) => toolById(t)) : [],
    equipped: typeof raw.equipped === 'string' && toolById(raw.equipped) ? raw.equipped : null,
    // Validated properly by deserializeHouse, which drops unplaceable pieces.
    house: raw.house ?? null,
    knownRecipes: validRecipeIds(raw.knownRecipes),
  };
}

// --- storage wrapper ------------------------------------------------------
// `storage` is any localStorage-shaped object; tests pass a plain fake. A
// missing storage (or one that throws, e.g. private browsing) is not an error.
function safeStorage(storage) {
  if (storage) return storage;
  return typeof globalThis !== 'undefined' ? globalThis.localStorage ?? null : null;
}

function loadSave(storage) {
  const s = safeStorage(storage);
  if (!s) return null;
  try {
    const text = s.getItem(CONFIG.save.key);
    if (!text) return null;
    return deserialize(JSON.parse(text));
  } catch {
    return null; // unreadable or corrupt — fall back to a fresh village
  }
}

function writeSave(storage, game) {
  const s = safeStorage(storage);
  if (!s) return false;
  try {
    s.setItem(CONFIG.save.key, JSON.stringify(serialize(game)));
    return true;
  } catch {
    return false; // quota or disabled storage — the game keeps running
  }
}

function clearSave(storage) {
  const s = safeStorage(storage);
  if (!s) return false;
  try {
    s.removeItem(CONFIG.save.key);
    return true;
  } catch {
    return false;
  }
}


// ====================================================================
// src/gameState.js
// ====================================================================
// Authoritative game state + the transitions between them. No DOM/Three.js —
// game.js owns rendering and input and drives this machine, so the whole thing
// is integration-testable.





















// Modes: 'village' | 'interior' | 'shop' | 'dialogue'
class GameState {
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




// ====================================================================
// game.js
// ====================================================================
const pocketCount = count;
const pocketEntries = entries;
const FROG_HOME_ROW = HOME_ROW;
const FROG_RIVER_ROWS = RIVER_ROWS;
const FROG_MEDIAN_ROW = MEDIAN_ROW;
const FROG_ROAD_ROWS = ROAD_ROWS;
const FROG_HOME_COLS = HOME_COLS;
const takeFrogEvent = takeEvent;
// Meadow Lane — renderer & glue (M1 vertical slice).
// Pure gameplay logic lives in src/*; this file owns Three.js, input, audio, the
// HUD, and the frame loop, driving the tested GameState. It is also the ONLY
// place allowed to read the wall clock — src/ receives timestamps as arguments.














const RECIPE_TOTAL = RECIPES.length;






// ═══════════════════════════════════════════════════════════════════════
// DOM
// ═══════════════════════════════════════════════════════════════════════
const $ = (id) => document.getElementById(id);
const titleEl = $('title');
const gameEl = $('game');
const sceneCanvas = $('scene');
const promptEl = $('prompt');
const toolHintEl = $('tool-hint');
const toastEl = $('toast');

// ═══════════════════════════════════════════════════════════════════════
// Audio (procedural SFX, same approach as the sibling games)
// ═══════════════════════════════════════════════════════════════════════
let audioCtx = null;
function ensureAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}
function beep(freq, dur, type = 'sine', vol = 0.14, slideTo = null) {
  const ctx = ensureAudio();
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur);
}
// Short burst of shaped noise — used for splashes, where a tone sounds wrong.
function noiseBurst(dur, vol) {
  const ctx = ensureAudio();
  const t = ctx.currentTime;
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.3));
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(g).connect(ctx.destination);
  src.start(t);
}

const sfx = {
  step: () => beep(200 + Math.random() * 40, 0.06, 'triangle', 0.05),
  door: () => beep(330, 0.16, 'sine', 0.12, 480),
  back: () => beep(420, 0.14, 'sine', 0.1, 260),
  bump: () => beep(140, 0.09, 'sine', 0.07),
  chat: () => beep(520, 0.11, 'triangle', 0.1, 700),
  cast: () => beep(300, 0.18, 'sine', 0.1, 620),
  splash: () => noiseBurst(0.22, 0.09),
  catchOne: () => { beep(660, 0.1, 'triangle', 0.12); setTimeout(() => beep(990, 0.16, 'triangle', 0.12), 95); },
  coin: () => beep(1050, 0.11, 'triangle', 0.11, 1500),
  gather: () => beep(420, 0.09, 'triangle', 0.1, 620),
  craft: () => { beep(300, 0.09, 'square', 0.09); setTimeout(() => beep(520, 0.1, 'square', 0.09), 90); setTimeout(() => beep(780, 0.16, 'triangle', 0.11), 190); },
  heart: () => { beep(660, 0.11, 'triangle', 0.11); setTimeout(() => beep(880, 0.14, 'triangle', 0.11), 90); },
};

// ═══════════════════════════════════════════════════════════════════════
// Seasonal palette — one place that decides what the village looks like
// ═══════════════════════════════════════════════════════════════════════
const SEASONS = {
  spring: { ground: 0x8cc46c, canopy: 0x8fc861, blossom: 0xf3b6cd, icon: '🌸', label: 'Spring' },
  summer: { ground: 0x6faf55, canopy: 0x549843, blossom: null, icon: '🌻', label: 'Summer' },
  autumn: { ground: 0xa9a95c, canopy: 0xd08a3a, blossom: 0xc85f34, icon: '🍁', label: 'Autumn' },
  winter: { ground: 0xdde7ea, canopy: 0xe8f0f4, blossom: null, icon: '❄️', label: 'Winter' },
};

// Sky, fog, and light for each phase of day. The renderer eases between these
// rather than snapping, so dawn genuinely creeps in.
const PHASES = {
  dawn: { sky: 0xf3bb92, fog: 0xf7cdab, sun: 0xffcf9e, sunI: 1.15, hemiSky: 0xffd9b8, hemiGround: 0x6b5b46, hemiI: 0.55, ambient: 0.30 },
  day: { sky: 0x8fc7e8, fog: 0xbfe0f2, sun: 0xfff3dc, sunI: 1.75, hemiSky: 0xcfe6ff, hemiGround: 0x6f7a55, hemiI: 0.62, ambient: 0.34 },
  dusk: { sky: 0xe8845c, fog: 0xeda07a, sun: 0xff9a5c, sunI: 1.10, hemiSky: 0xffbe9a, hemiGround: 0x5a4a3c, hemiI: 0.50, ambient: 0.28 },
  night: { sky: 0x1b2545, fog: 0x243055, sun: 0x9fb4e8, sunI: 0.32, hemiSky: 0x4a5c8f, hemiGround: 0x14181f, hemiI: 0.34, ambient: 0.22 },
};

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// ═══════════════════════════════════════════════════════════════════════
// Procedural textures (canvas — no asset files, like chicken_born)
// ═══════════════════════════════════════════════════════════════════════
function makeTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function drawGrass(ctx, w, h) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  // soft mottling so the big ground plane isn't a flat slab of colour
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const g = 226 + Math.random() * 29;
    ctx.fillStyle = `rgba(${g - 14},${g},${g - 22},0.5)`;
    ctx.fillRect(x, y, 2 + Math.random() * 3, 2 + Math.random() * 3);
  }
  // a few blade strokes for texture up close
  ctx.strokeStyle = 'rgba(205,222,196,0.55)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 160; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 3, y - 3 - Math.random() * 4);
    ctx.stroke();
  }
}

function drawWater(ctx, w, h) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#5fb4d8');
  grad.addColorStop(1, '#3f8fc0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // gentle wave crests that scroll via texture.offset each frame
  ctx.strokeStyle = 'rgba(255,255,255,0.34)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const y = (i + 0.5) * (h / 9);
    ctx.beginPath();
    for (let x = 0; x <= w; x += 4) {
      const yy = y + Math.sin((x / w) * Math.PI * 4 + i) * 3;
      x === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
}

function drawRoof(ctx, w, h) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  // shingle rows
  ctx.fillStyle = 'rgba(0,0,0,0.13)';
  const rows = 8;
  for (let r = 0; r < rows; r++) {
    const y = (r / rows) * h;
    for (let c = 0; c < 10; c++) {
      const x = (c / 10) * w + (r % 2 ? w / 20 : 0);
      ctx.fillRect(x + 1, y + 1, w / 10 - 2, h / rows - 2);
    }
  }
}

function drawWood(ctx, w, h) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const y = Math.random() * h;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(w * 0.3, y + 5, w * 0.6, y - 5, w, y + 2);
    ctx.stroke();
  }
}

const TEX = {};
function buildTextures() {
  TEX.grass = makeTexture(256, 256, drawGrass);
  TEX.grass.repeat.set(26, 26); // buildVillage rescales this to the ground size
  TEX.water = makeTexture(128, 128, drawWater);
  TEX.water.repeat.set(6, 6);
  TEX.roof = makeTexture(128, 128, drawRoof);
  TEX.wood = makeTexture(128, 128, drawWood);
}

// ═══════════════════════════════════════════════════════════════════════
// Model builders (primitives only)
// ═══════════════════════════════════════════════════════════════════════
const mat = (color, o = {}) =>
  new THREE.MeshStandardMaterial({
    color,
    map: o.map ?? null,
    roughness: o.rough ?? 0.85,
    metalness: o.metal ?? 0.02,
    emissive: o.emissive ?? 0x000000,
    emissiveIntensity: o.ei ?? 1,
    transparent: o.transparent ?? false,
    opacity: o.opacity ?? 1,
  });

function castShadows(group) {
  group.traverse((n) => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
  return group;
}

// The two tools, built pointing along +Y so the group holding them can be
// swung from the hand end of the arm.
function rodModel() {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.032, 1.15, 6), mat(0x8a5a34, { map: TEX.wood }));
  pole.position.y = 0.52;
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), mat(0xd8d8e0, { metal: 0.4, rough: 0.4 }));
  tip.position.y = 1.1;
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 8), mat(0x3f3128));
  grip.position.y = 0.06;
  g.add(pole, tip, grip);
  return g;
}

function netModel() {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.8, 6), mat(0x8a5a34, { map: TEX.wood }));
  handle.position.y = 0.38;
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.026, 6, 20), mat(0xd8d8e0, { metal: 0.5, rough: 0.35 }));
  hoop.position.y = 0.94;
  hoop.rotation.x = Math.PI / 2;
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xf4f4f8, transparent: true, opacity: 0.42, side: THREE.DoubleSide, roughness: 0.9 })
  );
  mesh.position.y = 0.93;
  mesh.rotation.x = Math.PI; // bag hangs below the hoop
  g.add(handle, hoop, mesh);
  return g;
}

// A little round-headed villager — you. Limbs are kept as named references so
// the walk cycle can swing them.
function playerModel() {
  const g = new THREE.Group();
  const skin = 0xf7d9b8;
  const shirt = 0x6ba9d8;
  const pants = 0x4a5b7a;

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.36, 0.60, 14), mat(shirt));
  body.position.y = 0.74;
  g.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.40, 20, 16), mat(skin));
  head.position.y = 1.32;
  g.add(head);

  // hair cap — a half sphere sitting over the back of the head
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.415, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
    mat(0x5a3d2b)
  );
  hair.position.y = 1.33;
  g.add(hair);

  // Eye/nose offsets must clear the 0.40 head radius or they'd sit buried
  // inside the sphere and never show.
  const eyeGeo = new THREE.SphereGeometry(0.055, 8, 8);
  const eyeMat = mat(0x2b2119);
  const eyes = [];
  for (const sx of [-0.15, 0.15]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(sx, 1.34, 0.38); // +z is the character's front
    g.add(eye);
    eyes.push(eye);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), mat(0xe8b894));
  nose.position.set(0, 1.24, 0.41);
  g.add(nose);

  const arms = [];
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.30, 4, 8), mat(skin));
    arm.position.set(sx * 0.37, 0.86, 0);
    g.add(arm);
    arms.push(arm);
  }
  const legs = [];
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.10, 0.26, 4, 8), mat(pants));
    leg.position.set(sx * 0.15, 0.30, 0);
    g.add(leg);
    legs.push(leg);
  }

  // Tools hang off the hand end of the right arm, so swinging the arm swings
  // the tool with it for free.
  const hand = new THREE.Group();
  hand.position.set(0.06, -0.24, 0.04);
  arms[1].add(hand);
  const rod = rodModel();
  const net = netModel();
  // Tools are built pointing along +Y, which from a hand below the shoulder
  // would run straight back up through the arm and torso. Leaning them well
  // forward and out to the side keeps them clear of the body and visible from
  // the chase camera, which looks at your back.
  rod.rotation.set(-1.05, 0, 0.85);
  net.rotation.set(-0.85, 0, 0.8);
  hand.add(rod, net);

  // Anchor for the "held aloft" pose. It sits at the feet because the
  // celebration curve returns absolute heights above the ground.
  const heldAnchor = new THREE.Group();
  g.add(heldAnchor);

  castShadows(g);
  Object.assign(g.userData, {
    arms, legs, body, head, hair, eyes,
    rod, net, heldAnchor,
    blink: createBlink(),
    phase: Math.random() * Math.PI * 2, // so you and the neighbours never breathe in sync
  });
  return g;
}

// An animal neighbour. Every species shares the same round body/head/limb base
// and differs in the bits stuck onto the head — ears, a bill, a snout — plus a
// tail where it suits. Limbs are exposed for the walk cycle, same as the player.
function villagerModel(v) {
  const g = new THREE.Group();
  const bodyC = v.color;
  const accent = v.accent;

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.26, 5, 12), mat(bodyC));
  body.position.y = 0.62;
  g.add(body);

  // pale belly patch
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.235, 12, 10), mat(accent));
  belly.position.set(0, 0.58, 0.20);
  belly.scale.set(1, 1.18, 0.55);
  g.add(belly);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.40, 18, 14), mat(bodyC));
  head.position.y = 1.16;
  g.add(head);

  // Most species get eyes in the face; the frog's ride on top of its head, so
  // it opts out here and adds its own below.
  const eyes = [];
  if (v.species !== 'frog') {
    const eyeGeo = new THREE.SphereGeometry(0.052, 8, 8);
    const eyeMat = mat(0x241d16);
    for (const sx of [-0.145, 0.145]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(sx, 1.20, 0.375); // must clear the 0.40 head radius
      g.add(eye);
      eyes.push(eye);
    }
  }

  const ear = (sx, geo, matr, y, tilt) => {
    const m = new THREE.Mesh(geo, matr);
    m.position.set(sx * 0.24, y, -0.02);
    m.rotation.z = -sx * tilt;
    g.add(m);
    return m;
  };

  switch (v.species) {
    case 'cat': {
      const earGeo = new THREE.ConeGeometry(0.14, 0.28, 4);
      for (const sx of [-1, 1]) ear(sx, earGeo, mat(bodyC), 1.48, 0.26);
      const snout = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), mat(accent));
      snout.position.set(0, 1.09, 0.34);
      snout.scale.set(1.2, 0.8, 0.8);
      g.add(snout);
      const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.42, 4, 8), mat(bodyC));
      tail.position.set(0, 0.66, -0.40);
      tail.rotation.x = -0.9;
      g.add(tail);
      break;
    }
    case 'bear': {
      const earGeo = new THREE.SphereGeometry(0.135, 10, 8);
      for (const sx of [-1, 1]) ear(sx, earGeo, mat(bodyC), 1.45, 0);
      const snout = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), mat(accent));
      snout.position.set(0, 1.08, 0.33);
      snout.scale.set(1.1, 0.85, 0.9);
      g.add(snout);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), mat(0x3a2c22));
      nose.position.set(0, 1.11, 0.47);
      g.add(nose);
      break;
    }
    case 'duck': {
      const bill = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.09, 0.26), mat(accent));
      bill.position.set(0, 1.07, 0.38);
      g.add(bill);
      // a little tuft where ears would go
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.22, 6), mat(accent));
      tuft.position.set(0, 1.52, -0.05);
      tuft.rotation.x = -0.4;
      g.add(tuft);
      break;
    }
    case 'rabbit': {
      const earGeo = new THREE.CapsuleGeometry(0.075, 0.34, 4, 8);
      for (const sx of [-1, 1]) ear(sx, earGeo, mat(bodyC), 1.62, 0.16);
      const snout = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), mat(accent));
      snout.position.set(0, 1.10, 0.34);
      snout.scale.set(1.2, 0.85, 0.8);
      g.add(snout);
      const tail = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), mat(accent));
      tail.position.set(0, 0.60, -0.36);
      g.add(tail);
      break;
    }
    case 'frog':
    default: {
      // Eyes ride on top of the head rather than sitting in the face.
      for (const sx of [-1, 1]) {
        const bulge = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mat(bodyC));
        bulge.position.set(sx * 0.19, 1.44, 0.02);
        g.add(bulge);
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), mat(0x241d16));
        pupil.position.set(sx * 0.19, 1.47, 0.13);
        g.add(pupil);
        eyes.push(pupil);
      }
      // ...and a wide mouth line where the face eyes would otherwise have been
      const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.035, 0.05), mat(0x3f6b34));
      mouth.position.set(0, 1.03, 0.375);
      g.add(mouth);
      break;
    }
  }

  const arms = [];
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.20, 4, 8), mat(bodyC));
    arm.position.set(sx * 0.34, 0.68, 0);
    g.add(arm);
    arms.push(arm);
  }
  const legs = [];
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.16, 4, 8), mat(bodyC));
    leg.position.set(sx * 0.15, 0.24, 0);
    g.add(leg);
    legs.push(leg);
  }

  castShadows(g);
  g.userData = {
    arms, legs, body, head, eyes,
    walk: 0,
    blink: createBlink(),
    phase: Math.random() * Math.PI * 2,
    greet: null, // one-shot hop when you start talking to them
  };
  return g;
}

function treeModel(tree, season) {
  const g = new THREE.Group();
  const pal = SEASONS[season];

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.38, 1.9, 9), mat(0x7d5a3c, { map: TEX.wood }));
  trunk.position.y = 0.95;
  g.add(trunk);

  // Winter strips the leaves back to a frosted skeleton; other seasons get a
  // chunky three-blob canopy.
  const blobs = [
    { r: 1.28, y: 2.45, x: 0, z: 0 },
    { r: 0.92, y: 2.95, x: 0.42, z: 0.28 },
    { r: 0.84, y: 2.75, x: -0.5, z: -0.24 },
  ];
  // The canopy lives in its own group pivoted near the top of the trunk, so the
  // wind can lean the leaves without dragging the trunk sideways with them.
  const canopy = new THREE.Group();
  canopy.position.y = 1.7;
  g.add(canopy);

  // Canopy rotation is derived from the tree's own seeded `sway` rather than
  // Math.random(), so the same seed really does rebuild the same village.
  blobs.forEach((b, i) => {
    const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(b.r, 0), mat(pal.canopy, { rough: 0.95 }));
    leaf.position.set(b.x, b.y - 1.7, b.z);
    leaf.rotation.set(tree.sway + i, tree.sway * 1.7 + i * 2, tree.sway * 0.6);
    canopy.add(leaf);
  });
  // blossom / berry accents in the seasons that have them
  if (pal.blossom) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.20, 8, 8), mat(pal.blossom, { rough: 0.8 }));
      dot.position.set(Math.cos(a) * 1.05, 2.5 - 1.7 + Math.sin(a * 2) * 0.4, Math.sin(a) * 1.05);
      canopy.add(dot);
    }
  }

  g.position.set(tree.x, 0, tree.z);
  g.scale.setScalar(tree.scale);
  g.rotation.y = tree.sway;
  castShadows(g);
  g.userData = { canopy, phase: tree.sway * 3.1 };
  return g;
}

function rockModel(rock) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(rock.r * 1.15, 0), mat(0x9a9a94, { rough: 1 }));
  return m;
}

// Winter buries the flowers — buildVillage just skips them.
function flowerModel(flower) {
  const colors = [0xf2748f, 0xf5d75e, 0xf0f0f5, 0xb98ee0];
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.4, 5), mat(0x4f8a3c));
  stem.position.y = 0.20;
  g.add(stem);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 9, 7), mat(colors[flower.kind % colors.length]));
  head.position.y = 0.44;
  head.scale.y = 0.7;
  g.add(head);
  g.position.set(flower.x, 0, flower.z);
  g.scale.setScalar(flower.scale);
  return g;
}

// A cottage: box walls, a pyramid roof, a door, and windows that light up after
// dark. The window meshes are collected so the day/night pass can toggle them.
function houseModel(b, litWindows) {
  const g = new THREE.Group();
  const wallH = b.kind === 'shop' || b.kind === 'arcade' || b.kind === 'museum' ? 4.0 : 3.2;

  const walls = new THREE.Mesh(new THREE.BoxGeometry(b.w, wallH, b.d), mat(b.color, { rough: 0.9 }));
  walls.position.y = wallH / 2;
  g.add(walls);

  const roofR = Math.max(b.w, b.d) * 0.80;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(roofR, 2.1, 4), mat(b.roof, { map: TEX.roof, rough: 0.9 }));
  roof.position.y = wallH + 1.05;
  roof.rotation.y = Math.PI / 4; // square the pyramid up with the walls
  g.add(roof);

  // door on the south face (+z), matching world.js's doorstep
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.9, 0.14), mat(0x7b5233, { map: TEX.wood }));
  door.position.set(0, 0.95, b.d / 2 + 0.06);
  g.add(door);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), mat(0xd8b64a, { metal: 0.5, rough: 0.4 }));
  knob.position.set(0.38, 0.98, b.d / 2 + 0.14);
  g.add(knob);

  for (const sx of [-1, 1]) {
    const win = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.92, 0.12),
      mat(0xbfe2f2, { emissive: 0xffd98a, ei: 0, rough: 0.35 })
    );
    win.position.set(sx * (b.w / 2 - 1.15), 1.95, b.d / 2 + 0.05);
    g.add(win);
    litWindows.push(win);
  }

  // shops get a little awning so they read differently from the houses
  if (b.kind === 'shop') {
    const awning = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.86, 0.16, 1.3), mat(0xd9694f));
    awning.position.set(0, 2.9, b.d / 2 + 0.55);
    awning.rotation.x = -0.22;
    g.add(awning);
  }

  // The arcade gets a neon sign and glowing window strips, which come on with
  // the rest of the village lights after dark.
  if (b.kind === 'arcade') {
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(b.w * 0.66, 0.9, 0.22),
      mat(0x2a2438, { emissive: 0xff5fa2, ei: 0, rough: 0.4 })
    );
    sign.position.set(0, wallH + 0.15, b.d / 2 + 0.12);
    g.add(sign);
    litWindows.push(sign);

    for (const sy of [0.7, 1.3]) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(b.w * 0.9, 0.12, 0.1),
        mat(0x38a0d8, { emissive: 0x5fd8ff, ei: 0, rough: 0.4 })
      );
      strip.position.set(0, sy, b.d / 2 + 0.06);
      g.add(strip);
      litWindows.push(strip);
    }
  }

  // The museum wears a little stone portico so it reads as grand and civic.
  if (b.kind === 'museum') {
    for (const sx of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, wallH, 12), mat(0xf2ede0, { rough: 0.85 }));
      col.position.set(sx * (b.w / 2 - 0.9), wallH / 2, b.d / 2 + 0.5);
      g.add(col);
    }
    const pediment = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.55, 0.7, 0.9), mat(0xd8cba0, { rough: 0.85 }));
    pediment.position.set(0, wallH + 0.1, b.d / 2 + 0.5);
    g.add(pediment);
  }

  g.position.set(b.x, 0, b.z);
  castShadows(g);
  return g;
}

// A wooden footbridge spanning a river reach. The deck runs along its long axis
// (z), with plank ridges laid across it and a railed edge down each side.
function bridgeModel(b) {
  const g = new THREE.Group();
  const deckMat = mat(0x9c6b42, { map: TEX.wood, rough: 0.88 });
  const woodMat = mat(0x7b5233, { rough: 0.85 });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.18, b.d), deckMat);
  deck.position.set(b.x, 0.17, b.z);
  g.add(deck);

  // plank ridges across the walking direction
  const planks = Math.max(4, Math.round(b.d / 0.85));
  const gap = b.d / planks;
  for (let i = 0; i < planks; i++) {
    const pz = b.z - b.d / 2 + (i + 0.5) * gap;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.94, 0.05, gap * 0.72), woodMat);
    plank.position.set(b.x, 0.27, pz);
    g.add(plank);
  }

  // a railed edge down each long side, with posts
  for (const sx of [-1, 1]) {
    const railX = b.x + sx * (b.w / 2 - 0.12);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, b.d), woodMat);
    rail.position.set(railX, 0.78, b.z);
    g.add(rail);
    for (let i = 0; i < 4; i++) {
      const pz = b.z - b.d / 2 + (i / 3) * b.d;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.8, 0.16), woodMat);
      post.position.set(railX, 0.5, pz);
      g.add(post);
    }
  }

  castShadows(g);
  return g;
}

// ═══════════════════════════════════════════════════════════════════════
// Three.js setup
// ═══════════════════════════════════════════════════════════════════════
let renderer, scene, camera, staticGroup, entityGroup;
let hemiLight, ambientLight, sunLight;
let playerMesh;
let litWindows = [];
let waterMeshes = [];
let swayingTrees = [];
let swayingFlowers = [];
let worldTime = 0; // seconds since load, drives all the ambient oscillation
// Eased sky/light state, so phase changes fade in rather than snapping.
const skyState = {
  sky: new THREE.Color(PHASES.day.sky),
  fog: new THREE.Color(PHASES.day.fog),
  sun: new THREE.Color(PHASES.day.sun),
  hemiSky: new THREE.Color(PHASES.day.hemiSky),
  hemiGround: new THREE.Color(PHASES.day.hemiGround),
  sunI: PHASES.day.sunI,
  hemiI: PHASES.day.hemiI,
  ambient: PHASES.day.ambient,
  night: 0, // 0..1, how lit the windows are
};

function initThree() {
  renderer = new THREE.WebGLRenderer({ canvas: sceneCanvas, antialias: true });
  // Cap the render resolution: on a hi-DPI screen a ratio of 2 shades ~4x the
  // pixels every frame, which is the main source of lag. 1.5 keeps it crisp for
  // far less GPU work.
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  // Deliberately leaving the output encoding at this build's default. Forcing
  // sRGB on top of ACES tone mapping washes the whole village out — the palette
  // above was tuned against the default pipeline.
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  scene = new THREE.Scene();
  scene.background = skyState.sky.clone();
  scene.fog = new THREE.Fog(skyState.fog.clone(), 46, 118);

  hemiLight = new THREE.HemisphereLight(skyState.hemiSky.clone(), skyState.hemiGround.clone(), skyState.hemiI);
  scene.add(hemiLight);
  ambientLight = new THREE.AmbientLight(0xffffff, skyState.ambient);
  scene.add(ambientLight);

  sunLight = new THREE.DirectionalLight(skyState.sun.clone(), skyState.sunI);
  sunLight.castShadow = true;
  // The sun rides with the player, so this shadow map is re-rendered every
  // frame and can't be cached — halving its size (2048 -> 1024) is a quarter of
  // the per-frame shadow fill, for only a slightly softer edge.
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.bias = -0.0005;
  const sc = sunLight.shadow.camera;
  // The light rides along with the player, so a tight shadow box stays crisp.
  sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 130;
  scene.add(sunLight);
  scene.add(sunLight.target);

  staticGroup = new THREE.Group();
  entityGroup = new THREE.Group();
  scene.add(staticGroup, entityGroup);

  camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, 1, 0.1, 400);
  resize();
  window.addEventListener('resize', resize);
}

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

function disposeObj(obj) {
  obj.traverse((n) => {
    n.geometry?.dispose?.();
    if (n.material) (Array.isArray(n.material) ? n.material : [n.material]).forEach((m) => m.dispose?.());
  });
}

function clearGroup(g) {
  for (let i = g.children.length - 1; i >= 0; i--) {
    const child = g.children[i];
    g.remove(child);
    disposeObj(child);
  }
}

// ═══════════════════════════════════════════════════════════════════════
// World builder — runs once per season change (the palette bakes into meshes)
// ═══════════════════════════════════════════════════════════════════════
let builtSeason = null;

function buildVillage(world, season) {
  clearGroup(staticGroup);
  litWindows = [];
  waterMeshes = [];
  swayingTrees = [];
  swayingFlowers = [];
  const pal = SEASONS[season];

  // The ground runs well past the hedge. The camera sits 8.5 units behind the
  // player, so a plane that stopped at the play area would let you see over the
  // edge into empty sky whenever you walked to the boundary. The surplus reads
  // as open countryside and the fog swallows the real edge.
  const groundSize = world.size + 90;
  TEX.grass.repeat.setScalar(Math.round(groundSize / 3.7));
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(groundSize, groundSize),
    mat(pal.ground, { map: TEX.grass, rough: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  staticGroup.add(ground);

  // Water sits a hair above the ground so it never z-fights.
  // Rough and non-metallic on purpose: a shinier surface throws a blown-out
  // white specular blob across the pond whenever the sun sits low.
  const waterMat = mat(0x6fc0e0, { map: TEX.water, rough: 0.62, metal: 0, transparent: true, opacity: 0.88 });
  for (const r of world.water.river) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.d), waterMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(r.x, 0.05, r.z);
    staticGroup.add(m);
    waterMeshes.push(m);
  }
  const pond = new THREE.Mesh(new THREE.CircleGeometry(world.water.pond.r, 44), waterMat);
  pond.rotation.x = -Math.PI / 2;
  pond.position.set(world.water.pond.x, 0.05, world.water.pond.z);
  staticGroup.add(pond);
  waterMeshes.push(pond);

  for (const b of world.bridges ?? []) staticGroup.add(bridgeModel(b));

  for (const b of world.buildings) staticGroup.add(houseModel(b, litWindows));
  for (const t of world.trees) {
    const mesh = treeModel(t, season);
    staticGroup.add(mesh);
    swayingTrees.push(mesh);
  }
  for (const r of world.rocks) {
    const m = rockModel(r);
    m.position.set(r.x, r.r * 0.55, r.z);
    m.rotation.set(r.spin, r.spin * 1.7, r.spin * 0.4);
    m.scale.setScalar(r.scale);
    m.castShadow = true;
    m.receiveShadow = true;
    staticGroup.add(m);
  }
  // Flowers hide under the snow in winter.
  if (season !== 'winter') {
    for (const f of world.flowers) {
      const mesh = flowerModel(f);
      mesh.userData = { phase: (f.x + f.z) * 0.7 }; // position-derived, so it stays deterministic
      staticGroup.add(mesh);
      swayingFlowers.push(mesh);
    }
  }

  // A hedge around the boundary, so the invisible wall has a visible reason.
  const limit = world.half - CONFIG.world.edgeMargin + 0.9;
  const hedgeMat = mat(0x3f6b34, { rough: 1 });
  for (const [w, d, x, z] of [
    [limit * 2, 1.0, 0, -limit],
    [limit * 2, 1.0, 0, limit],
    [1.0, limit * 2, -limit, 0],
    [1.0, limit * 2, limit, 0],
  ]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(w, 1.5, d), hedgeMat);
    h.position.set(x, 0.75, z);
    h.castShadow = true;
    h.receiveShadow = true;
    staticGroup.add(h);
  }

  builtSeason = season;
}

// ═══════════════════════════════════════════════════════════════════════
// Interior — its own scene, swapped in when you step through your front door
// ═══════════════════════════════════════════════════════════════════════
let interiorScene = null;
let interiorRoom = null; // the group holding floor/walls, rebuilt on upgrades
let interiorFurniture = null;
let interiorPlayerMesh = null;
let builtRoomTier = null;

function furnitureModel(itemId) {
  const entry = furnitureById(itemId);
  const g = new THREE.Group();
  const color = entry?.color ?? 0x9c6b42;
  const wood = mat(color, { map: TEX.wood, rough: 0.85 });

  switch (itemId) {
    case 'wooden_chair': {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.5), wood);
      seat.position.y = 0.42;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.08), wood);
      back.position.set(0, 0.68, -0.21);
      g.add(seat, back);
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.42, 0.07), wood);
        leg.position.set(sx * 0.2, 0.21, sz * 0.2);
        g.add(leg);
      }
      break;
    }
    case 'round_table': {
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.07, 18), wood);
      top.position.y = 0.62;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.6, 10), wood);
      post.position.y = 0.31;
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.05, 14), wood);
      foot.position.y = 0.03;
      g.add(top, post, foot);
      break;
    }
    case 'cosy_bed': {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.28, 1.5), mat(0x8a6a4c, { map: TEX.wood }));
      base.position.y = 0.20;
      const quilt = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.16, 1.05), mat(color, { rough: 0.95 }));
      quilt.position.set(0, 0.40, 0.18);
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.15, 0.3), mat(0xfdf6e4, { rough: 0.95 }));
      pillow.position.set(0, 0.42, -0.5);
      g.add(base, quilt, pillow);
      break;
    }
    case 'bookshelf': {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.5, 0.32), wood);
      frame.position.y = 0.75;
      g.add(frame);
      // a few colourful spines per shelf
      const spineColors = [0xc4553f, 0x4a7a52, 0x3f6a9c, 0xc98a3a, 0x8f5b8a];
      for (let shelf = 0; shelf < 3; shelf++) {
        for (let b = 0; b < 5; b++) {
          const book = new THREE.Mesh(
            new THREE.BoxGeometry(0.1, 0.28, 0.2),
            mat(spineColors[(shelf * 5 + b) % spineColors.length], { rough: 0.9 })
          );
          book.position.set(-0.28 + b * 0.14, 0.42 + shelf * 0.44, 0.09);
          g.add(book);
        }
      }
      break;
    }
    case 'potted_fern': {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.15, 0.3, 12), mat(0xb0714a, { rough: 0.95 }));
      pot.position.y = 0.15;
      g.add(pot);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.55, 5), mat(color, { rough: 0.95 }));
        frond.position.set(Math.cos(a) * 0.12, 0.55, Math.sin(a) * 0.12);
        frond.rotation.set(Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5);
        g.add(frond);
      }
      break;
    }
    case 'floor_lamp': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.05, 14), mat(0x5a4a3a));
      base.position.y = 0.03;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.25, 8), mat(0x6a5a48, { metal: 0.3 }));
      pole.position.y = 0.65;
      const shade = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 0.34, 14, 1, true),
        mat(color, { emissive: 0xffe6a8, ei: 0.7, rough: 0.6 })
      );
      shade.position.y = 1.34;
      g.add(base, pole, shade);
      break;
    }
    case 'record_player': {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.5), mat(color, { rough: 0.7 }));
      box.position.y = 0.42;
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.02, 20), mat(0x18181c, { rough: 0.4 }));
      disc.position.y = 0.54;
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.32, 0.4), mat(0x7b5233, { map: TEX.wood }));
      stand.position.y = 0.16;
      g.add(stand, box, disc);
      break;
    }
    case 'stone_stool': {
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.18, 8), mat(color, { rough: 1 }));
      seat.position.y = 0.46;
      const column = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.26, 0.4, 7), mat(color, { rough: 1 }));
      column.position.y = 0.2;
      g.add(column, seat);
      break;
    }
    case 'log_bench': {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.4, 10), wood);
      log.rotation.z = Math.PI / 2;
      log.position.y = 0.34;
      g.add(log);
      for (const sx of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.34, 7), wood);
        leg.position.set(sx * 0.42, 0.17, 0);
        g.add(leg);
      }
      break;
    }
    case 'globe':
    default: {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), mat(color, { rough: 0.7 }));
      ball.position.y = 0.72;
      ball.rotation.z = 0.4;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.022, 8, 22), mat(0xd8b64a, { metal: 0.5, rough: 0.4 }));
      ring.position.y = 0.72;
      ring.rotation.y = Math.PI / 2;
      ring.rotation.z = 0.4;
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.15, 0.46, 10), mat(0x7b5233, { map: TEX.wood }));
      stand.position.y = 0.23;
      g.add(stand, ball, ring);
      break;
    }
  }
  // Every piece is modelled at roughly half scale, then scaled up as a group so
  // one number controls how big the furniture reads against the character.
  g.scale.setScalar(CONFIG.house.furnitureScale);
  castShadows(g);
  return g;
}

function initInterior() {
  interiorScene = new THREE.Scene();
  interiorScene.background = new THREE.Color(0x2a2018);

  interiorScene.add(new THREE.HemisphereLight(0xffe9c8, 0x40342a, 0.75));
  interiorScene.add(new THREE.AmbientLight(0xffffff, 0.42));
  const lamp = new THREE.DirectionalLight(0xfff0d0, 1.15);
  lamp.position.set(4, 9, 5);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  const sc = lamp.shadow.camera;
  sc.left = -12; sc.right = 12; sc.top = 12; sc.bottom = -12; sc.near = 1; sc.far = 40;
  interiorScene.add(lamp);

  interiorRoom = new THREE.Group();
  interiorFurniture = new THREE.Group();
  interiorScene.add(interiorRoom, interiorFurniture);

  interiorPlayerMesh = playerModel();
  interiorScene.add(interiorPlayerMesh);
}

function buildRoom(tier) {
  clearGroup(interiorRoom);
  const size = game.roomSize();
  const half = size / 2;
  const wallH = 2.8;

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    mat(0xb98a5c, { map: TEX.wood, rough: 0.9 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  interiorRoom.add(floor);

  // Only the far and side walls are drawn: a wall behind the camera would
  // block the view every time you turned around.
  const wallMat = mat(0xe8dcc0, { rough: 0.95 });
  const walls = [
    { w: size, d: 0.3, x: 0, z: -half },
    { w: 0.3, d: size, x: -half, z: 0 },
    { w: 0.3, d: size, x: half, z: 0 },
  ];
  for (const wl of walls) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(wl.w, wallH, wl.d), wallMat);
    m.position.set(wl.x, wallH / 2, wl.z);
    m.receiveShadow = true;
    interiorRoom.add(m);
  }

  // A door on the near wall so it's obvious which way is out.
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.2), mat(0x7b5233, { map: TEX.wood }));
  door.position.set(0, 1.0, half);
  interiorRoom.add(door);

  builtRoomTier = tier;
}

let builtFurnitureRev = -1;

// Rebuilds only when house.rev changes, so it's safe to call every frame.
function syncInteriorFurniture() {
  if (game.house.rev === builtFurnitureRev) return;
  clearGroup(interiorFurniture);
  for (const f of game.house.furniture) {
    const mesh = furnitureModel(f.itemId);
    mesh.position.set(f.x, 0, f.z);
    mesh.rotation.y = f.rot ?? 0;
    interiorFurniture.add(mesh);
  }
  builtFurnitureRev = game.house.rev;
}

// Sparkles live in whichever scene is on screen, so the interior gets its own
// short-lived set rather than borrowing the village's entityGroup.
const interiorParticles = [];

function spawnInteriorSparkle(x, y, z) {
  for (const p of burst(x, y, z, 10, { speed: 1.3, lift: 2.0, life: 0.6, size: 0.06, gravity: 5 })) {
    const mesh = new THREE.Mesh(
      PARTICLE_GEO,
      new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 1 })
    );
    mesh.position.set(p.x, p.y, p.z);
    mesh.scale.setScalar(p.size);
    interiorScene.add(mesh);
    p.mesh = mesh;
    interiorParticles.push(p);
  }
}

function updateInteriorParticles(dt) {
  for (let i = interiorParticles.length - 1; i >= 0; i--) {
    const p = interiorParticles[i];
    if (!stepParticle(p, dt)) {
      interiorScene.remove(p.mesh);
      p.mesh.material.dispose();
      interiorParticles.splice(i, 1);
      continue;
    }
    const fade = particleFade(p);
    p.mesh.position.set(p.x, p.y, p.z);
    p.mesh.scale.setScalar(p.size * fade);
    p.mesh.material.opacity = fade;
  }
}

// A cut-down version of the outdoor walk cycle for the indoor body.
function updateInteriorPlayer(dt) {
  const p = game.indoors;
  const mesh = interiorPlayerMesh;
  const ud = mesh.userData;
  mesh.position.set(p.x, 0, p.z);
  mesh.rotation.y = p.yaw;
  const { arms, legs, rod, net } = ud;
  rod.visible = false; // tools stay by the door
  net.visible = false;
  if (p.moving) {
    walkPhase += dt * 8;
    const swing = Math.sin(walkPhase) * 0.45;
    legs[0].rotation.x = swing;
    legs[1].rotation.x = -swing;
    arms[0].rotation.x = -swing * 0.7;
    arms[1].rotation.x = swing * 0.7;
  } else {
    for (const part of [...arms, ...legs]) part.rotation.x = approach(part.rotation.x, 0, 10, dt);
  }
  animateIdleLife(ud, dt, p.moving);
}

// Indoors the camera frames the whole room from over the doorway rather than
// chasing you. A chase camera in a 7-metre box either clips through the walls
// or ends up staring down at the top of your head, and you need to see the
// whole floor anyway to arrange furniture.
function updateInteriorCamera(dt, snap = false) {
  const size = game.roomSize();
  const p = game.indoors;
  // Drift a little with the player so the room doesn't feel completely static.
  camTarget.set(p.x * 0.18, size * 1.16, size * 0.92 + p.z * 0.10);
  if (snap) camera.position.copy(camTarget);
  else camera.position.lerp(camTarget, Math.min(1, dt * 3.2));
  camLook.set(p.x * 0.12, 0.55, p.z * 0.10);
  camera.lookAt(camLook);
}

// ═══════════════════════════════════════════════════════════════════════
// Sky / lighting from the real clock
// ═══════════════════════════════════════════════════════════════════════
function updateSky(clock, dt) {
  const target = PHASES[clock.phase] ?? PHASES.day;
  const k = Math.min(1, dt * 1.4); // ease toward the phase's look

  skyState.sky.lerp(new THREE.Color(target.sky), k);
  skyState.fog.lerp(new THREE.Color(target.fog), k);
  skyState.sun.lerp(new THREE.Color(target.sun), k);
  skyState.hemiSky.lerp(new THREE.Color(target.hemiSky), k);
  skyState.hemiGround.lerp(new THREE.Color(target.hemiGround), k);
  skyState.sunI += (target.sunI - skyState.sunI) * k;
  skyState.hemiI += (target.hemiI - skyState.hemiI) * k;
  skyState.ambient += (target.ambient - skyState.ambient) * k;
  const wantLit = clock.phase === 'night' || clock.phase === 'dusk' ? 1 : 0;
  skyState.night += (wantLit - skyState.night) * k;

  scene.background.copy(skyState.sky);
  scene.fog.color.copy(skyState.fog);
  hemiLight.color.copy(skyState.hemiSky);
  hemiLight.groundColor.copy(skyState.hemiGround);
  hemiLight.intensity = skyState.hemiI;
  ambientLight.intensity = skyState.ambient;
  sunLight.color.copy(skyState.sun);
  sunLight.intensity = skyState.sunI;

  // Track the sun across the sky; after it sets, hold a fixed moon position.
  const v = sunVector(clock.dayFraction);
  const px = game.player.x;
  const pz = game.player.z;
  if (v.y > 0.08) {
    sunLight.position.set(px + v.x * 45, v.y * 55 + 8, pz + v.z * 45);
  } else {
    sunLight.position.set(px - 28, 46, pz - 34); // moonlight
  }
  sunLight.target.position.set(px, 0, pz);
  sunLight.target.updateMatrixWorld();

  for (const win of litWindows) {
    win.material.emissiveIntensity = skyState.night * 1.5;
  }
}

// ═══════════════════════════════════════════════════════════════════════
// Particles — splashes, dust, sparkles
// ═══════════════════════════════════════════════════════════════════════
const particles = []; // { ...anim particle, mesh }
const PARTICLE_GEO = new THREE.SphereGeometry(1, 6, 5);

function spawnBurst(x, y, z, color, count = 10, opts = {}) {
  for (const p of burst(x, y, z, count, opts)) {
    const mesh = new THREE.Mesh(
      PARTICLE_GEO,
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 })
    );
    mesh.position.set(p.x, p.y, p.z);
    mesh.scale.setScalar(p.size);
    entityGroup.add(mesh);
    p.mesh = mesh;
    particles.push(p);
  }
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    if (!stepParticle(p, dt)) {
      entityGroup.remove(p.mesh);
      p.mesh.material.dispose();
      particles.splice(i, 1);
      continue;
    }
    const fade = particleFade(p);
    p.mesh.position.set(p.x, p.y, p.z);
    p.mesh.scale.setScalar(p.size * fade);
    p.mesh.material.opacity = fade;
  }
}

// ═══════════════════════════════════════════════════════════════════════
// Ambient motion — wind through the trees and flowers
// ═══════════════════════════════════════════════════════════════════════
function updateAmbient(dt) {
  // One shared gust term makes the whole village lean together, while each
  // plant's own phase keeps it from looking mechanical.
  const gust = 0.55 + 0.45 * Math.sin(worldTime * 0.23);

  for (const tree of swayingTrees) {
    const { canopy, phase } = tree.userData;
    canopy.rotation.z = sway(worldTime, phase, 0.05 * gust, 1.1);
    canopy.rotation.x = sway(worldTime, phase + 1.7, 0.035 * gust, 0.85);
  }
  for (const flower of swayingFlowers) {
    flower.rotation.z = sway(worldTime, flower.userData.phase, 0.22 * gust, 2.1);
  }
}

// ═══════════════════════════════════════════════════════════════════════
// Player animation + camera
// ═══════════════════════════════════════════════════════════════════════
let walkPhase = 0;
let stepTimer = 0;
let toolAnim = null; // { kind: 'cast'|'net'|'reel', anim }
let celebrateAnim = null; // { anim, mesh }

// Blink and breathe — the difference between a character and a mannequin.
function animateIdleLife(ud, dt, moving) {
  const eyeScale = updateBlink(ud.blink, dt);
  for (const eye of ud.eyes) eye.scale.y = eyeScale;
  // Breathing only reads when you're standing still; the walk bob covers it
  // otherwise, and stacking the two makes the torso pulse oddly.
  ud.body.scale.y = moving ? 1 : breathe(worldTime, ud.phase, 0.035);
}

function updatePlayerMesh(dt) {
  const p = game.player;
  const ud = playerMesh.userData;
  const { arms, legs, body, head, hair, rod, net } = ud;

  // Show whichever tool is in hand (and neither during a celebration).
  const celebrating = !!celebrateAnim;
  rod.visible = !celebrating && game.equipped === 'rod';
  net.visible = !celebrating && game.equipped === 'net';

  let liftY = 0;
  if (p.moving) {
    walkPhase += dt * (p.running ? 13 : 9);
    const swing = Math.sin(walkPhase) * (p.running ? 0.8 : 0.55);
    legs[0].rotation.x = swing;
    legs[1].rotation.x = -swing;
    arms[0].rotation.x = -swing * 0.8;
    arms[1].rotation.x = swing * 0.8;
    const bobY = Math.abs(Math.sin(walkPhase)) * 0.06;
    body.position.y = 0.74 + bobY;
    head.position.y = 1.32 + bobY;
    hair.position.y = 1.33 + bobY;

    stepTimer -= dt;
    if (stepTimer <= 0) {
      sfx.step();
      // Running kicks up a puff of dust behind you.
      if (p.running) {
        spawnBurst(p.x, 0.06, p.z, 0xd8cba8, 3, { speed: 0.7, lift: 0.9, life: 0.42, size: 0.07, gravity: 3.5 });
      }
      stepTimer = p.running ? 0.24 : 0.34;
    }
  } else {
    // ease back to a neutral stand
    for (const part of [...arms, ...legs]) part.rotation.x = approach(part.rotation.x, 0, 10, dt);
    body.position.y = approach(body.position.y, 0.74, 10, dt);
    head.position.y = approach(head.position.y, 1.32, 10, dt);
    hair.position.y = approach(hair.position.y, 1.33, 10, dt);
    stepTimer = 0;
  }

  // Tool swings override the right arm entirely while they play.
  if (toolAnim) {
    const progress = stepAnim(toolAnim.anim, dt);
    const angle =
      toolAnim.kind === 'cast' ? castArmAngle(progress)
        : toolAnim.kind === 'net' ? netSwingAngle(progress)
          : reelAngle(progress);
    arms[1].rotation.x = angle;
    if (toolAnim.anim.done) toolAnim = null;
  } else if (game.fishing) {
    // Hold the rod out while the line is in the water.
    arms[1].rotation.x = approach(arms[1].rotation.x, 0.25, 8, dt);
  }

  // Catch celebration: arms up, item spinning overhead, little hop.
  if (celebrateAnim) {
    const progress = stepAnim(celebrateAnim.anim, dt);
    const pose = celebration(progress);
    // Raise the arms mostly sideways. Swinging them purely about X would throw
    // them straight back behind the torso, where the chase camera can't see
    // them at all; splaying about Z reads as a clear V from behind.
    arms[0].rotation.x = pose.armAngle * 0.35;
    arms[1].rotation.x = pose.armAngle * 0.35;
    // 0.8 of the full angle puts the arms up and out; much less and they read
    // as a flat T-pose rather than someone holding a prize aloft.
    arms[0].rotation.z = -pose.armAngle * 0.8;
    arms[1].rotation.z = pose.armAngle * 0.8;
    liftY = pose.hop;
    const item = celebrateAnim.mesh;
    item.position.y = pose.itemHeight;
    item.rotation.y = pose.itemSpin;
    item.scale.setScalar(pose.scale * 0.5);
    if (celebrateAnim.anim.done) {
      ud.heldAnchor.remove(item);
      disposeObj(item);
      celebrateAnim = null;
    }
  } else {
    // Unwind the sideways splay once the celebration is over.
    for (const arm of arms) arm.rotation.z = approach(arm.rotation.z, 0, 10, dt);
  }

  playerMesh.position.set(p.x, liftY, p.z);
  playerMesh.rotation.y = p.yaw; // +z is the model's front, matching sin/cos yaw
  animateIdleLife(ud, dt, p.moving);
}

// Pop the thing you just caught above your head.
function startCelebration(item) {
  if (celebrateAnim) {
    celebrateAnim.mesh.parent?.remove(celebrateAnim.mesh);
    disposeObj(celebrateAnim.mesh);
  }
  const species = critterById(item.id) ?? {};
  const isFish = item.kind === 'fish';
  const color = species.color ?? (isFish ? 0x7fc2dd : 0xc9a05a);

  // Hold up the actual species, not a generic blob: a fish gets a body and a
  // tail fin shaped by its build, a bug just gets its own colour.
  const mesh = new THREE.Group();
  const bodyMat = mat(color, { rough: 0.55 });
  if (isFish) {
    const [wide, long] = FISH_BUILDS[species.build] ?? FISH_BUILDS.slim;
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), bodyMat);
    body.scale.set(wide * 1.3, 0.72, long * 1.35);
    mesh.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.42, 4), bodyMat);
    tail.position.z = -0.5 * long * 1.35;
    tail.rotation.x = -Math.PI / 2;
    tail.scale.set(0.5, 1, 1.4);
    mesh.add(tail);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), mat(0x241d16));
    eye.position.set(wide * 0.42, 0.12, long * 0.5);
    mesh.add(eye);
  } else {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 9), bodyMat);
    body.scale.set(0.85, 0.72, 1.2);
    mesh.add(body);
  }
  castShadows(mesh);
  playerMesh.userData.heldAnchor.add(mesh);
  celebrateAnim = { anim: createAnim(1.5), mesh };
}

// One mesh per villager, built on first sight and kept in a map by id.
const villagerMeshes = new Map();

function syncVillagers(dt) {
  for (const v of game.villagers) {
    let mesh = villagerMeshes.get(v.id);
    if (!mesh) {
      mesh = villagerModel(v);
      villagerMeshes.set(v.id, mesh);
      entityGroup.add(mesh);
    }
    // Indoors for the night — hide them rather than leaving a body on the lawn.
    mesh.visible = v.state !== 'inside';
    if (!mesh.visible) continue;

    mesh.position.set(v.x, 0, v.z);
    mesh.rotation.y = v.yaw;

    const ud = mesh.userData;
    if (v.moving) {
      ud.walk += dt * 8;
      const swing = Math.sin(ud.walk) * 0.5;
      ud.legs[0].rotation.x = swing;
      ud.legs[1].rotation.x = -swing;
      ud.arms[0].rotation.x = -swing * 0.7;
      ud.arms[1].rotation.x = swing * 0.7;
      const bobY = Math.abs(Math.sin(ud.walk)) * 0.05;
      ud.body.position.y = 0.62 + bobY;
      ud.head.position.y = 1.16 + bobY;
    } else {
      for (const part of [...ud.arms, ...ud.legs]) part.rotation.x = approach(part.rotation.x, 0, 8, dt);
      ud.body.position.y = approach(ud.body.position.y, 0.62, 8, dt);
      ud.head.position.y = approach(ud.head.position.y, 1.16, 8, dt);
      // Idle villagers turn to face you when you're close enough to talk.
      const d = Math.hypot(game.player.x - v.x, game.player.z - v.z);
      if (d < CONFIG.villager.talkRange * 1.4 && d > 0.01) {
        const want = Math.atan2(game.player.x - v.x, game.player.z - v.z);
        let delta = want - mesh.rotation.y;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;
        mesh.rotation.y += delta * Math.min(1, dt * 6);
        v.yaw = mesh.rotation.y;
      }
    }

    // A hop when you strike up a conversation.
    let hop = 0;
    if (ud.greet) {
      hop = greetHop(stepAnim(ud.greet, dt));
      if (ud.greet.done) ud.greet = null;
    }
    mesh.position.y = hop;

    animateIdleLife(ud, dt, v.moving);
  }
}

// ═══════════════════════════════════════════════════════════════════════
// Critters — fish shadows in the water, bugs on the land, and the bobber
// ═══════════════════════════════════════════════════════════════════════
// How high off the ground a bug of each habitat sits.
const BUG_HEIGHT = { grass: 0.16, flower: 0.30, tree: 1.45 };

const critterMeshes = new Map(); // critter id -> mesh
const materialMeshes = new Map(); // material id -> mesh
let bobber = null;

// Little piles of gatherable stuff. Each material gets a shape that reads at a
// glance: sticks for branches, a tuft for weeds, stacked planks for wood,
// chunky lumps for stone and clay, a faceted ingot for iron.
function materialMesh(m) {
  const species = materialById(m.materialId) ?? {};
  const color = species.color ?? 0x8a7a5a;
  const g = new THREE.Group();
  const solid = mat(color, { rough: 0.85 });

  switch (m.materialId) {
    case 'branch':
      for (let i = 0; i < 3; i++) {
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.72, 5), solid);
        stick.rotation.set(Math.PI / 2, 0, i * 0.7 - 0.7);
        stick.position.set(0, 0.05, 0);
        g.add(stick);
      }
      break;
    case 'weed':
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.42, 4), solid);
        blade.position.set(Math.cos(a) * 0.1, 0.2, Math.sin(a) * 0.1);
        blade.rotation.set(Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35);
        g.add(blade);
      }
      break;
    case 'wood':
    case 'hardwood':
      for (let i = 0; i < 3; i++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.6, 7), solid);
        log.rotation.z = Math.PI / 2;
        log.position.set(0, 0.11 + (i === 2 ? 0.19 : 0), (i - 0.5) * 0.24 - (i === 2 ? 0.12 : 0));
        g.add(log);
      }
      break;
    case 'iron_nugget': {
      const ingot = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 0), mat(color, { metal: 0.65, rough: 0.35 }));
      ingot.position.y = 0.18;
      g.add(ingot);
      break;
    }
    default: { // stone, clay
      for (let i = 0; i < 3; i++) {
        const lump = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15 + i * 0.04, 0), solid);
        lump.position.set((i - 1) * 0.16, 0.13, (i % 2) * 0.14);
        lump.rotation.set(i, i * 1.6, 0);
        g.add(lump);
      }
      break;
    }
  }

  g.position.set(m.x, 0, m.z);
  g.rotation.y = m.spin;
  castShadows(g);
  g.userData = { phase: (m.x + m.z) * 0.9 };
  return g;
}

function syncMaterials(dt) {
  const seen = new Set();
  for (const m of game.materials) {
    if (m.taken) continue;
    seen.add(m.id);
    let mesh = materialMeshes.get(m.id);
    if (!mesh) {
      mesh = materialMesh(m);
      materialMeshes.set(m.id, mesh);
      entityGroup.add(mesh);
    }
    // A slow bob so gatherable things catch the eye against the grass.
    mesh.position.y = 0.02 + bob(worldTime, mesh.userData.phase, 0.05, 1.6);
  }
  for (const [id, mesh] of materialMeshes) {
    if (seen.has(id)) continue;
    entityGroup.remove(mesh);
    disposeObj(mesh);
    materialMeshes.delete(id);
  }
}

// How each build stretches the silhouette: [width, length, tail size].
const FISH_BUILDS = {
  slim: [0.46, 1.15, 0.75],
  round: [0.72, 0.92, 0.62],
  eel: [0.26, 1.75, 0.5],
  flat: [0.88, 1.05, 0.8],
};

// A flat triangle in the XZ plane with its apex at the origin, flaring backward
// (toward -Z). Used for the tail fin.
function finGeometry(width, length) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(-width, length);
  shape.lineTo(width, length);
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape);
  // Lay it flat: local +Y maps to world -Z, so the flare points behind the fish.
  geo.rotateX(-Math.PI / 2);
  return geo;
}

// What you actually see of a fish: its shadow on the water, shaped like the
// species and tinted by it, with a tail that swishes as it swims.
function fishMesh(c) {
  const species = critterById(c.speciesId) ?? {};
  const [wide, long, tailSize] = FISH_BUILDS[species.build] ?? FISH_BUILDS.slim;
  const size = 0.5 + c.shadow * 0.32;

  // Darken the species colour heavily — it's a shadow seen through water, so it
  // should only hint at what's down there rather than show it outright.
  const tint = new THREE.Color(species.color ?? 0x8fa8b8)
    .lerp(new THREE.Color(0x0d2430), 0.62);
  const material = new THREE.MeshBasicMaterial({
    color: tint,
    transparent: true,
    opacity: 0.44,
    side: THREE.DoubleSide,
  });

  const g = new THREE.Group();

  const body = new THREE.Mesh(new THREE.CircleGeometry(size, 20), material);
  body.rotation.x = -Math.PI / 2;
  body.scale.set(wide, long, 1); // local x -> world X, local y -> world Z
  g.add(body);

  // The tail hangs off a pivot at the rear so it can swish about its root.
  const tailPivot = new THREE.Group();
  tailPivot.position.z = -size * long * 0.88;
  const tail = new THREE.Mesh(
    finGeometry(size * tailSize * 0.62, size * tailSize),
    material
  );
  tailPivot.add(tail);
  g.add(tailPivot);

  g.userData = { tailPivot, body };
  return g;
}

function bugMesh(c) {
  const g = new THREE.Group();
  // Style comes from the catalog entry, so a new species is never an unstyled
  // brown blob. The fallback only fires for an id the catalog has dropped.
  const species = critterById(c.speciesId) ?? {};
  const color = species.color ?? 0x5a4a3a;

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.21, 9, 7), mat(color, { rough: 0.6 }));
  body.scale.set(0.8, 0.7, 1.25);
  g.add(body);

  const wings = [];
  if (species.wings) {
    // Broad wings are big and coloured like the body; buzzing ones are small,
    // translucent and beat much faster.
    const broad = species.wings === 'broad';
    for (const sx of [-1, 1]) {
      // Each wing hangs off a hinge at the body so it can flap about its root
      // rather than spinning around its own middle.
      const hinge = new THREE.Group();
      hinge.position.y = broad ? 0.08 : 0.1;
      const wing = new THREE.Mesh(
        new THREE.CircleGeometry(broad ? 0.28 : 0.17, 12),
        new THREE.MeshStandardMaterial({
          color: broad ? color : 0xdfeef5,
          side: THREE.DoubleSide,
          roughness: 0.8,
          transparent: !broad,
          opacity: broad ? 1 : 0.55,
        })
      );
      wing.position.x = sx * (broad ? 0.24 : 0.15);
      wing.rotation.x = -Math.PI / 2;
      hinge.add(wing);
      hinge.userData.side = sx;
      g.add(hinge);
      wings.push(hinge);
    }
  }

  // Spiders and centipedes get a leggy silhouette so they read as creepy-crawly
  // rather than as another beetle.
  if (species.legs) {
    const legMat = mat(color, { rough: 0.7 });
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.016, 0.3, 4), legMat);
        leg.position.set(sx * 0.16, 0.02, (i - 1) * 0.14);
        leg.rotation.z = sx * 1.05;
        g.add(leg);
      }
    }
  }

  // Fireflies glow after dark.
  const glowing = c.speciesId === 'firefly';
  if (glowing) {
    body.material.emissive = new THREE.Color(color);
    body.material.emissiveIntensity = 1.4;
  }

  g.userData = {
    body,
    wings,
    wingSpeed: species.wings === 'buzz' ? 46 : 17,
    phase: (c.x + c.z) * 1.7,
    glow: glowing ? body : null,
  };
  return g;
}

function syncCritters(dt) {
  const seen = new Set();
  for (const c of game.critters) {
    if (c.caught) continue;
    seen.add(c.id);
    let mesh = critterMeshes.get(c.id);
    if (!mesh) {
      mesh = c.kind === 'fish' ? fishMesh(c) : bugMesh(c);
      critterMeshes.set(c.id, mesh);
      entityGroup.add(mesh);
    }
    if (c.kind === 'fish') {
      // Sit just above the water plane so the shadow reads through it.
      mesh.position.set(c.x, 0.07, c.z);
      // c.drift is the heading the sim swims along (sin/cos), so it doubles as
      // the yaw — the fish now points where it's actually going.
      mesh.rotation.y = c.drift;
      // Tail swish, so the shadows look like they're swimming rather than sliding.
      mesh.userData.tailPivot.rotation.y = sway(worldTime, c.id, 0.5, 5.5);
    } else {
      const ud = mesh.userData;
      const base = BUG_HEIGHT[c.where] ?? 0.16;
      // Flyers hover; everything else sits on the ground.
      const flying = ud.wings.length > 0;
      mesh.position.set(c.x, base + (flying ? 0.28 + sway(worldTime, ud.phase, 0.1, 2.4) : 0), c.z);
      mesh.rotation.y += dt * (c.fleeing ? 8 : 0.6);

      // Wings beat faster when the bug is bolting.
      for (const hinge of ud.wings) {
        const beat = sway(worldTime, ud.phase, 0.85, ud.wingSpeed * (c.fleeing ? 2 : 1));
        hinge.rotation.z = hinge.userData.side * (0.5 + beat);
      }
      // Fireflies pulse, and only really glow once it's dark.
      if (ud.glow) {
        const night = skyState.night;
        ud.glow.material.emissiveIntensity = night * (1.1 + sway(worldTime, ud.phase, 0.9, 3.4));
      }
    }
  }
  // Retire anything caught or replaced by the daily respawn.
  for (const [id, mesh] of critterMeshes) {
    if (seen.has(id)) continue;
    entityGroup.remove(mesh);
    disposeObj(mesh);
    critterMeshes.delete(id);
  }
}

function syncBobber(dt) {
  const f = game.fishing;
  if (!f) {
    if (bobber) { bobber.visible = false; }
    return;
  }
  if (!bobber) {
    bobber = new THREE.Group();
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mat(0xd8412f, { rough: 0.5 }));
    const bottom = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), mat(0xfdf6e4, { rough: 0.5 }));
    top.position.y = 0.10;
    bottom.position.y = -0.02;
    bobber.add(top, bottom);
    entityGroup.add(bobber);
  }
  bobber.visible = true;
  // Idles with a gentle bob; ducks under and jitters once something bites.
  bobTime += dt;
  const biting = f.state === 'bite';
  const y = biting ? -0.16 + Math.sin(bobTime * 26) * 0.09 : 0.14 + Math.sin(bobTime * 2.2) * 0.05;
  bobber.position.set(f.spot.x, y, f.spot.z);
}
let bobTime = 0;

const camTarget = new THREE.Vector3();
const camLook = new THREE.Vector3();

function updateCamera(dt, snap = false) {
  const c = CONFIG.camera;
  const p = game.player;
  const fx = Math.sin(p.yaw);
  const fz = Math.cos(p.yaw);
  // Pull in when a tree or roofline would otherwise swallow the camera.
  const dist = clearCameraDistance(game.world, p.x, p.z, p.yaw, c.distance);
  const height = c.height * (0.55 + 0.45 * (dist / c.distance)); // drop as it closes in
  camTarget.set(p.x - fx * dist, height, p.z - fz * dist);
  if (snap) camera.position.copy(camTarget);
  else camera.position.lerp(camTarget, Math.min(1, dt * c.lag));
  camLook.set(p.x, c.lookHeight, p.z);
  camera.lookAt(camLook);
}

// ═══════════════════════════════════════════════════════════════════════
// HUD
// ═══════════════════════════════════════════════════════════════════════
let lastHudKey = '';

function updateHud() {
  const c = game.clock;
  const key = `${c.time}|${c.dayKey}|${game.bells}`;
  if (key !== lastHudKey) {
    lastHudKey = key;
    $('clock-time').textContent = c.time;
    $('clock-date').textContent = `${WEEKDAYS[c.weekday]}, ${MONTHS[c.month - 1]} ${c.day}`;
    $('season-icon').textContent = SEASONS[c.season].icon;
    $('season-name').textContent = SEASONS[c.season].label;
    $('bells').textContent = game.bells.toLocaleString();
  }

  if (game.prompt) {
    $('prompt-label').textContent = game.prompt.label;
    promptEl.classList.remove('hidden');
  } else {
    promptEl.classList.add('hidden');
  }

  const tool = TOOL_LABELS[game.equipped];
  $('tool-icon').textContent = tool?.icon ?? '✋';
  $('tool-name').textContent = tool?.name ?? '—';
  $('pocket-count').textContent = `${pocketCount(game.inventory)}/${game.inventory.slots.length}`;

  if (game.toolHint) {
    $('tool-hint-label').textContent = game.toolHint;
    toolHintEl.classList.remove('hidden');
  } else {
    toolHintEl.classList.add('hidden');
  }
}

let toastTimer = null;
function toast(message, ms = 2200) {
  toastEl.textContent = message;
  toastEl.classList.remove('hidden');
  toastEl.style.opacity = '1';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.style.opacity = '0';
    setTimeout(() => toastEl.classList.add('hidden'), 320);
  }, ms);
}

// ═══════════════════════════════════════════════════════════════════════
// Time source
// ═══════════════════════════════════════════════════════════════════════
// Normally just the wall clock. Two dev affordances make the time-of-day and
// seasonal behaviour reachable without waiting for real hours to pass:
//   ?time=2026-12-25T21:00   pin the clock to a moment
//   T / Shift+T              step forward / back an hour
// Both feed the same timestamp into GameState — src/ never reads a clock itself.
const params = new URLSearchParams(location.search);
const pinned = params.get('time') ? new Date(params.get('time')).getTime() : NaN;
const timeOverride = Number.isFinite(pinned) ? pinned : null;
let timeOffsetMs = 0;
const HOUR_MS = 3600 * 1000;

function currentTimeMs() {
  return (timeOverride ?? Date.now()) + timeOffsetMs;
}

// ═══════════════════════════════════════════════════════════════════════
// Input
// ═══════════════════════════════════════════════════════════════════════
const keys = Object.create(null);
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') e.preventDefault(); // don't scroll the page
  // The action cabinets own the arrow/WASD keys while they're running, and the
  // arrows would otherwise scroll the page.
  const cabinet = running ? game?.arcade?.kind : null;
  if (cabinet === 'frogger' && froggerKey(e.code)) { e.preventDefault(); return; }
  if (cabinet === 'snake' && snakeKey(e.code)) { e.preventDefault(); return; }
  if (cabinet === 'breakout') {
    // Keyboard aiming, for anyone not using the mouse.
    const step = e.code === 'KeyA' || e.code === 'ArrowLeft' ? -1.4
      : e.code === 'KeyD' || e.code === 'ArrowRight' ? 1.4 : 0;
    if (step) { game.aimPaddle(game.arcade.game.paddle.x + step); e.preventDefault(); return; }
  }
  keys[e.code] = true;
  if (e.code === 'KeyE' && running) onInteract();
  if (e.code === 'KeyF' && running) onUseTool();
  if (e.code === 'KeyQ' && running && game.mode === 'village') {
    const tool = game.swapTool();
    sfx.back();
    toast(`Equipped: ${TOOL_LABELS[tool]?.name ?? tool}`, 1400);
  }
  if (e.code === 'KeyT' && running) {
    timeOffsetMs += e.shiftKey ? -HOUR_MS : HOUR_MS;
    const hours = Math.round(timeOffsetMs / HOUR_MS);
    toast(hours === 0 ? 'Clock back to real time' : `Clock shifted ${hours > 0 ? '+' : ''}${hours}h`);
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

function onInteract() {
  // E also dismisses a conversation, so you can chat without touching the mouse.
  if (game.mode === 'dialogue') { closeDialogue(); return; }

  if (game.mode === 'interior') {
    game.interact();
    const outcome = game.takeCatchResult();
    if (!outcome) return;
    if (outcome.result === 'placed' || outcome.result === 'picked_up') {
      sfx.door();
      syncInteriorFurniture();
      // A puff of sparkle where the piece landed, in the interior scene.
      spawnInteriorSparkle(game.indoors.x, 0.3, game.indoors.z);
      toast(outcome.result === 'placed' ? `Placed the ${outcome.item.name}.` : `Picked up the ${outcome.item.name}.`, 1800);
    } else {
      sfx.bump();
      toast(INTERIOR_ERRORS[outcome.result] ?? 'That won’t go there.');
    }
    return;
  }

  if (game.mode !== 'village') return;
  const target = game.prompt?.target;
  const result = game.interact();

  if (result === 'gathered' || result === 'full') {
    const outcome = game.takeCatchResult();
    if (outcome?.result === 'gathered') {
      sfx.gather();
      spawnBurst(target.x, 0.25, target.z, 0xe8dcb8, 6, { speed: 1.0, lift: 1.6, life: 0.45, size: 0.07, gravity: 7 });
      toast(`Picked up ${outcome.item.name}.`, 1600);
    } else {
      sfx.bump();
      toast('Your pockets are full!', 2000);
    }
    return;
  }

  if (result === 'dialogue') {
    sfx.chat();
    const mesh = villagerMeshes.get(game.dialogue.villager.id);
    if (mesh) mesh.userData.greet = createAnim(0.45); // they hop when greeted
    showDialogue(game.dialogue);
    return;
  }
  if (result === 'interior') {
    sfx.door();
    lastDoorId = target.id;
    game.indoors.x = 0;
    game.indoors.z = game.roomSize() / 2 - 1.2; // just inside your own front door
    game.indoors.yaw = Math.PI; // facing into the room
    if (game.house.tier !== builtRoomTier) buildRoom(game.house.tier);
    syncInteriorFurniture();
    renderInteriorBar();
    interiorBar.classList.remove('hidden');
    updateInteriorCamera(0, true);
  } else if (result === 'shop') {
    sfx.door();
    lastDoorId = target.id;
    renderShop();
    shopEl.classList.remove('hidden');
  } else if (result === 'arcade') {
    sfx.door();
    lastDoorId = target.id;
    renderArcadeLobby();
    arcadeEl.classList.remove('hidden');
  } else if (result === 'museum') {
    sfx.door();
    lastDoorId = target.id;
    renderMuseum();
    museumEl.classList.remove('hidden');
  } else if (result === 'locked') {
    sfx.bump();
    toast(`${game.prompt.target.name.replace("'s House", '')} isn't home yet.`);
  }
}

const INTERIOR_ERRORS = {
  blocked: 'Something’s already there.',
  full: 'Your pockets are full.',
  nothing_there: 'There’s nothing here to pick up.',
  not_furniture: 'That isn’t furniture.',
};

const TOOL_LABELS = {
  rod: { name: 'Fishing Rod', icon: '🎣' },
  net: { name: 'Bug Net', icon: '🥅' },
};

// What to say for each outcome of pressing F.
const CATCH_MESSAGES = {
  no_water: 'There’s no water in front of you.',
  nothing_biting: 'Nothing’s biting here right now.',
  scared: 'You reeled in too early — it got away.',
  missed: 'The fish slipped off the line.',
  missed_bug: 'You swung at thin air.',
  full: 'Your pockets are full!',
  unknown: 'It wriggled free.',
};

function onUseTool() {
  if (game.mode !== 'village') return;
  const before = game.fishing;

  // Swing first so the animation starts on the same frame as the action, even
  // if the action turns out to miss.
  if (game.equipped === 'net') toolAnim = { kind: 'net', anim: createAnim(0.5) };
  else if (!before) toolAnim = { kind: 'cast', anim: createAnim(0.65) };
  else toolAnim = { kind: 'reel', anim: createAnim(0.45) };

  const result = game.useTool();
  if (result === 'cast') {
    sfx.cast();
    const spot = game.fishing.spot;
    spawnBurst(spot.x, 0.12, spot.z, 0x9fdcf2, 8, { speed: 1.1, lift: 1.5, life: 0.5, size: 0.09, gravity: 6 });
    return;
  }

  const outcome = game.takeCatchResult();
  if (!outcome) return;
  if (outcome.result === 'caught') {
    sfx.catchOne();
    startCelebration(outcome.item);
    if (outcome.item.kind === 'fish' && before) {
      spawnBurst(before.spot.x, 0.12, before.spot.z, 0xbfe9f7, 14, { speed: 1.9, lift: 2.6, life: 0.65, size: 0.1, gravity: 7 });
    }
    toast(`You caught a ${outcome.item.name}! (${outcome.item.price.toLocaleString()} bells)`, 2600);
  } else {
    if (outcome.result === 'full') sfx.bump();
    else if (before) {
      sfx.splash();
      spawnBurst(before.spot.x, 0.12, before.spot.z, 0x9fdcf2, 9, { speed: 1.4, lift: 1.8, life: 0.5, size: 0.08, gravity: 7 });
    }
    toast(CATCH_MESSAGES[outcome.result] ?? 'Nothing doing.', 2000);
  }
}

let lastDoorId = null;

function showDialogue(d) {
  $('dlg-name').textContent = d.villager.name;
  const filled = hearts(d.villager.friendship);
  $('dlg-hearts').textContent = '♥'.repeat(filled) + '♡'.repeat(5 - filled);
  $('dlg-line').textContent = d.line;
  const noteEl = $('dlg-note');
  // A taught recipe is the more interesting news, so it wins the note line.
  if (d.taught) {
    noteEl.textContent = `${d.villager.name} taught you the ${d.taught.name} recipe!`;
    noteEl.hidden = false;
    sfx.craft();
  } else if (d.note) {
    noteEl.textContent = d.note;
    noteEl.hidden = false;
    sfx.heart();
  } else {
    noteEl.hidden = true;
  }
  $('dialogue').classList.remove('hidden');
}

function closeDialogue() {
  $('dialogue').classList.add('hidden');
  game.exitToVillage();
  sfx.back();
}

$('dlg-close').addEventListener('click', closeDialogue);

// ═══════════════════════════════════════════════════════════════════════
// Shop UI
// ═══════════════════════════════════════════════════════════════════════
const shopEl = $('shop');

function row(label, priceText, buttonText, onClick, disabled = false) {
  const div = document.createElement('div');
  div.className = 'shop-row';
  const name = document.createElement('span');
  name.textContent = label;
  const price = document.createElement('span');
  price.className = 'price';
  price.textContent = priceText;
  const btn = document.createElement('button');
  btn.textContent = buttonText;
  btn.disabled = disabled;
  btn.addEventListener('click', onClick);
  div.append(name, price, btn);
  return div;
}

function emptyNote(text) {
  const p = document.createElement('div');
  p.className = 'shop-empty';
  p.textContent = text;
  return p;
}

function renderShop() {
  $('shop-bells').textContent = formatBells(game.bells);

  const sellList = $('sell-list');
  sellList.replaceChildren();
  const carried = pocketEntries(game.inventory);
  if (!carried.length) {
    sellList.append(emptyNote('Your pockets are empty. Go and catch something!'));
  } else {
    for (const { item, index } of carried) {
      sellList.append(
        row(item.name, `${formatBells(sellValue(item))} b`, 'Sell', () => {
          game.sellOne(index);
          sfx.coin();
          renderShop();
          updateHud();
        })
      );
    }
  }

  const buyList = $('buy-list');
  buyList.replaceChildren();
  for (const entry of game.shopStock()) {
    const owned = entry.kind === 'tool' && game.tools.includes(entry.id);
    const tooPoor = game.bells < entry.price;
    buyList.append(
      row(
        entry.name,
        `${formatBells(entry.price)} b`,
        owned ? 'Owned' : 'Buy',
        () => {
          const result = game.buyFromShop(entry);
          if (result.error) {
            sfx.bump();
            toast(BUY_ERRORS[result.error] ?? 'Not today.');
          } else {
            sfx.coin();
            toast(`Bought ${entry.name}.`);
          }
          renderShop();
          updateHud();
        },
        owned || tooPoor
      )
    );
  }
}

const BUY_ERRORS = {
  poor: 'You can’t afford that yet.',
  full: 'Your pockets are full.',
  owned: 'You already own one.',
  unknown: 'That’s not for sale.',
};

$('sell-all').addEventListener('click', () => {
  const result = game.sellCatch();
  if (result.sold === 0) { sfx.bump(); toast('Nothing to sell.'); }
  else { sfx.coin(); toast(`Sold ${result.sold} for ${formatBells(result.total)} bells.`, 2600); }
  renderShop();
  updateHud();
});

// ═══════════════════════════════════════════════════════════════════════
// The Museum
// ═══════════════════════════════════════════════════════════════════════
const museumEl = $('museum');

function wingHeader(text) {
  const el = document.createElement('div');
  el.className = 'museum-wing';
  el.textContent = text;
  return el;
}

function collectionRow(species) {
  const el = document.createElement('div');
  el.className = 'museum-entry' + (species.donated ? ' got' : '');
  el.innerHTML = `<span class="tick">${species.donated ? '✓' : '·'}</span><span>${species.name}</span>`;
  return el;
}

function renderMuseum() {
  const status = game.collectionStatus();
  $('museum-progress').textContent = `${status.donated} / ${status.total}`;

  // Left column: the fish and bugs in your pockets, each with a Donate button.
  const donateList = $('museum-donate-list');
  donateList.replaceChildren();
  const owned = new Set(
    [...status.fish.species, ...status.bugs.species].filter((s) => s.donated).map((s) => s.id)
  );
  const carried = pocketEntries(game.inventory)
    .filter(({ item }) => item.kind === 'fish' || item.kind === 'bug');
  if (!carried.length) {
    donateList.append(emptyNote('No fish or bugs in your pockets. Go and catch some!'));
  } else {
    for (const { item, index } of carried) {
      const already = owned.has(item.id);
      donateList.append(
        row(item.name, already ? 'on display' : 'new!', already ? 'Have it' : 'Donate', () => {
          const result = game.donate(index);
          if (result.donated) { sfx.craft(); toast(`Donated the ${result.donated.name} to the museum!`); }
          else { sfx.bump(); toast('The museum already has that one.'); }
          renderMuseum();
          updateHud();
        }, already)
      );
    }
  }

  // Right column: the whole collection, wing by wing.
  const coll = $('museum-collection');
  coll.replaceChildren();
  coll.append(wingHeader(`🐟 Fish — ${status.fish.donated}/${status.fish.total}`));
  for (const s of status.fish.species) coll.append(collectionRow(s));
  coll.append(wingHeader(`🦋 Bugs — ${status.bugs.donated}/${status.bugs.total}`));
  for (const s of status.bugs.species) coll.append(collectionRow(s));
}

$('museum-donate-all').addEventListener('click', () => {
  const result = game.donateAllNew();
  if (result.donated.length) {
    sfx.craft();
    toast(`Donated ${result.donated.length} new ${result.donated.length === 1 ? 'species' : 'species'}!`, 2600);
  } else {
    sfx.bump();
    toast(result.skipped ? 'The museum already has those.' : 'Nothing new to donate.');
  }
  renderMuseum();
  updateHud();
});

$('museum-leave').addEventListener('click', leaveBuilding);

$('shop-leave').addEventListener('click', leaveBuilding);

// ═══════════════════════════════════════════════════════════════════════
// Interior UI
// ═══════════════════════════════════════════════════════════════════════
const interiorBar = $('interior-bar');
const REPAY_STEP = 5000;

function renderInteriorBar() {
  $('ib-tier').textContent = String(game.house.tier + 1);
  const owing = game.house.debt > 0;
  $('ib-debt-wrap').hidden = !owing;
  $('ib-debt').textContent = formatBells(game.house.debt);
  $('ib-repay').hidden = !owing;
  $('ib-repay').textContent = `Repay ${formatBells(Math.min(REPAY_STEP, game.house.debt))}`;

  const cost = upgradeCost(game.house.tier);
  const loanBtn = $('ib-loan');
  loanBtn.hidden = owing || cost === 0;
  loanBtn.textContent = cost ? `Extend the house — ${formatBells(cost)}` : '';
}

$('ib-loan').addEventListener('click', () => {
  const result = game.borrowForUpgrade();
  if (result.error) { sfx.bump(); toast('No bigger house is available.'); return; }
  sfx.door();
  toast(`Your house has been extended! You owe ${formatBells(result.debt)} bells.`, 3200);
  buildRoom(game.house.tier);
  renderInteriorBar();
});

$('ib-repay').addEventListener('click', () => {
  const result = game.repayLoan(REPAY_STEP);
  if (result.error) {
    sfx.bump();
    toast(result.error === 'poor' ? 'You haven’t the bells for that.' : 'Nothing to repay.');
  } else {
    sfx.coin();
    toast(result.debt === 0 ? 'Your loan is paid off!' : `Paid ${formatBells(result.paid)} bells.`, 2600);
  }
  renderInteriorBar();
  updateHud();
});

$('ib-leave').addEventListener('click', leaveBuilding);

// ═══════════════════════════════════════════════════════════════════════
// Arcade
// ═══════════════════════════════════════════════════════════════════════
const arcadeEl = $('arcade');
const FACE_ICONS = {
  fish: '🐟', bug: '🦋', leaf: '🍃', shell: '🐚',
  flower: '🌸', star: '⭐', moon: '🌙', bell: '🔔',
};
let matchLocked = false; // true while a mismatched pair is on show

const REEL_ICONS = { cherry: '🍒', bell: '🔔', leaf: '🍀', star: '⭐', seven: '7️⃣' };

function showArcadeScreen(which) {
  for (const id of ['lobby', 'match', 'highlow', 'reels', 'quickdraw', 'frogger', 'snake', 'breakout']) {
    $(`ar-${id}`).hidden = which !== id;
  }
}

function renderArcadeLobby() {
  const cfg = CONFIG.arcade;
  $('arcade-bells').textContent = formatBells(game.bells);
  $('ar-match-cost').textContent = `${formatBells(cfg.matchFee)} bells to play`;
  $('ar-hl-cost').textContent = `From ${formatBells(cfg.highLowMinBet)} bells`;
  $('ar-frog-cost').textContent = `${formatBells(cfg.froggerFee)} bells to play`;
  $('ar-play-frogger').disabled = game.bells < cfg.froggerFee;
  $('ar-snake-cost').textContent = `${formatBells(cfg.snakeFee)} bells to play`;
  $('ar-play-snake').disabled = game.bells < cfg.snakeFee;
  $('ar-brick-cost').textContent = `${formatBells(cfg.breakoutFee)} bells to play`;
  $('ar-play-breakout').disabled = game.bells < cfg.breakoutFee;
  $('ar-reels-cost').textContent = `From ${formatBells(cfg.reelsMinBet)} bells a pull`;
  $('ar-qd-cost').textContent = `${formatBells(cfg.quickDrawFee)} bells to play`;
  $('ar-play-match').disabled = game.bells < cfg.matchFee;
  $('ar-play-highlow').disabled = game.bells < cfg.highLowMinBet;
  $('ar-play-reels').disabled = game.bells < cfg.reelsMinBet;
  $('ar-play-quickdraw').disabled = game.bells < cfg.quickDrawFee;
  showArcadeScreen('lobby');
}

function renderMatch() {
  const g = game.arcade?.game;
  if (!g) return renderArcadeLobby();
  $('arcade-bells').textContent = formatBells(game.bells);
  $('ar-match-status').innerHTML = g.done
    ? 'All pairs found!'
    : `Pairs <b>${g.matched}/${g.pairs}</b> · Turns <b>${g.moves}</b>`;

  const grid = $('ar-grid');
  grid.replaceChildren();
  g.cards.forEach((card, i) => {
    const tile = document.createElement('button');
    const faceUp = card.revealed || card.matched;
    tile.className = `ar-tile${card.matched ? ' matched' : faceUp ? ' up' : ''}`;
    tile.textContent = faceUp ? FACE_ICONS[card.face] ?? '?' : '★';
    tile.disabled = card.matched || matchLocked || g.done;
    tile.addEventListener('click', () => onMatchTile(i));
    grid.append(tile);
  });
  showArcadeScreen('match');
}

function onMatchTile(index) {
  if (matchLocked) return;
  const outcome = game.flipMatchCard(index);
  if (outcome.result === 'invalid' || outcome.result === 'wait') return;

  if (outcome.result === 'match') sfx.coin();
  else sfx.chat();
  renderMatch();

  if (outcome.result === 'mismatch') {
    // Leave the pair showing briefly so the player can memorise them.
    matchLocked = true;
    renderMatch();
    setTimeout(() => {
      game.resolveMatchFlips();
      matchLocked = false;
      renderMatch();
    }, 850);
    return;
  }

  const g = game.arcade?.game;
  if (g?.done) {
    const result = game.finishMatch();
    sfx.craft();
    toast(`Cleared in ${result.moves} turns — ${formatBells(result.prize)} bells!`, 3200);
    updateHud();
    renderArcadeLobby();
  }
}

function renderHighLow() {
  const g = game.arcade?.game;
  if (!g) return renderArcadeLobby();
  $('arcade-bells').textContent = formatBells(game.bells);
  $('ar-hl-card').textContent = String(g.current);
  $('ar-hl-status').innerHTML =
    `Pot <b>${formatBells(g.pot)}</b> · Streak <b>${g.streak}</b>` +
    (g.previous !== null ? ` · last card ${g.previous}` : '');
  const over = g.done;
  $('ar-hl-high').disabled = over;
  $('ar-hl-low').disabled = over;
  showArcadeScreen('highlow');
}

function onHighLowGuess(choice) {
  const outcome = game.guessHighLow(choice);
  if (outcome.result === 'invalid') return;
  renderHighLow();

  if (outcome.result === 'lost') {
    sfx.bump();
    toast('Bust! The pot is gone.', 2600);
    game.collectHighLow();
    updateHud();
    renderArcadeLobby();
  } else if (outcome.result === 'capped') {
    sfx.craft();
    const result = game.collectHighLow();
    toast(`Maximum streak — you win ${formatBells(result.winnings)} bells!`, 3400);
    updateHud();
    renderArcadeLobby();
  } else if (outcome.result === 'won') {
    sfx.coin();
  }
}

$('ar-play-match').addEventListener('click', () => {
  const result = game.startMatch();
  if (result.error) { sfx.bump(); toast('You can’t afford that.'); return; }
  sfx.door();
  matchLocked = false;
  renderMatch();
  updateHud();
});

$('ar-play-highlow').addEventListener('click', () => {
  // Stake a tenth of what you're carrying, inside the house limits.
  const result = game.startHighLow(Math.floor(game.bells / 10));
  if (result.error) { sfx.bump(); toast('You can’t afford that.'); return; }
  sfx.door();
  renderHighLow();
  updateHud();
});

$('ar-hl-high').addEventListener('click', () => onHighLowGuess('high'));
$('ar-hl-low').addEventListener('click', () => onHighLowGuess('low'));
$('ar-hl-cash').addEventListener('click', () => {
  const result = game.collectHighLow();
  if (result) {
    if (result.winnings > 0) { sfx.coin(); toast(`Cashed out ${formatBells(result.winnings)} bells.`, 2600); }
    else toast('Nothing left to cash out.');
  }
  updateHud();
  renderArcadeLobby();
});

// ── Lucky Reels ────────────────────────────────────────────────────────────
let reelsBet = CONFIG.arcade.reelsMinBet;

function renderReels(result) {
  $('arcade-bells').textContent = formatBells(game.bells);
  const cfg = CONFIG.arcade;
  reelsBet = Math.max(cfg.reelsMinBet, Math.min(Math.floor(game.bells / 10), cfg.reelsMaxBet));
  const affordable = game.bells >= cfg.reelsMinBet;
  $('ar-reels-spin').disabled = !affordable;

  $('ar-reels-status').innerHTML = result
    ? (result.winnings > 0
      ? `${result.kind === 'jackpot' ? 'JACKPOT! ' : ''}<b>${formatBells(result.winnings)}</b> bells!`
      : 'No luck that time.')
    : `Stake <b>${formatBells(reelsBet)}</b> a pull`;

  for (let i = 0; i < 3; i++) {
    const el = $(`ar-reel-${i}`);
    el.textContent = result ? REEL_ICONS[result.reels[i]] ?? '?' : '?';
    el.classList.toggle('win', !!result && result.winnings > 0);
  }

  // Show the paytable so the odds aren't a mystery.
  $('ar-paytable').replaceChildren(
    ...REEL_SYMBOLS.map((s) => {
      const span = document.createElement('span');
      const pair = s.two > 0 ? ` · pair ×${s.two}` : '';
      span.textContent = `${REEL_ICONS[s.id]} ×${s.three}${pair}`;
      return span;
    })
  );
  showArcadeScreen('reels');
}

$('ar-play-reels').addEventListener('click', () => {
  renderReels(null);
});

$('ar-reels-spin').addEventListener('click', () => {
  const result = game.spinReels(reelsBet);
  if (result.error) { sfx.bump(); toast('You can’t afford a pull.'); return; }
  if (result.winnings > 0) sfx.coin(); else sfx.bump();
  renderReels(result);
  updateHud();
});

$('ar-reels-back').addEventListener('click', renderArcadeLobby);

// ── Hop Home (Frogger) ─────────────────────────────────────────────────────
const frogCanvas = $('ar-frog-canvas');
const frogCtx = frogCanvas.getContext('2d');

function drawFrogger() {
  const g = game.arcade?.game;
  if (!g) return;
  const cw = frogCanvas.width / g.cols;
  const ch = frogCanvas.height / g.rows;
  const ctx = frogCtx;

  // Bands: bank, river, median, road, bank.
  const rowColor = (row) => {
    if (row === FROG_HOME_ROW) return '#3f6b34';
    if (FROG_RIVER_ROWS.includes(row)) return '#2b5a7a';
    if (row === FROG_MEDIAN_ROW) return '#5f8a4a';
    if (FROG_ROAD_ROWS.includes(row)) return '#3a3a42';
    return '#5f8a4a';
  };
  for (let row = 0; row < g.rows; row++) {
    ctx.fillStyle = rowColor(row);
    ctx.fillRect(0, row * ch, frogCanvas.width, ch);
  }

  // Lane markings down the middle of the road.
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 10]);
  for (const row of FROG_ROAD_ROWS.slice(0, -1)) {
    ctx.beginPath();
    ctx.moveTo(0, (row + 1) * ch);
    ctx.lineTo(frogCanvas.width, (row + 1) * ch);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Home bays: dark and open when empty, with a seated frog once filled.
  FROG_HOME_COLS.forEach((col, i) => {
    ctx.fillStyle = g.homes[i] ? '#2f5c28' : '#16351a';
    ctx.fillRect(col * cw + 2, 2, cw - 4, ch - 4);
    if (g.homes[i]) drawFrogSprite(ctx, col * cw + cw / 2, ch / 2, cw, ch);
  });

  // Traffic and logs.
  for (const lane of g.lanes) {
    const y = lane.row * ch;
    for (const item of lane.items) {
      const x = item.x * cw;
      const w = item.len * cw;
      if (lane.type === 'river') {
        ctx.fillStyle = '#7d5a3c';
        ctx.fillRect(x, y + ch * 0.15, w, ch * 0.7);
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        for (let k = 1; k < item.len; k++) {
          ctx.fillRect(x + k * cw - 1, y + ch * 0.15, 2, ch * 0.7);
        }
      } else {
        // Cars face the way they're travelling.
        ctx.fillStyle = lane.dir > 0 ? '#d8412f' : '#e8b437';
        ctx.fillRect(x, y + ch * 0.18, w, ch * 0.64);
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        const lampX = lane.dir > 0 ? x + w - cw * 0.16 : x + cw * 0.06;
        ctx.fillRect(lampX, y + ch * 0.3, cw * 0.1, ch * 0.4);
      }
    }
  }

  drawFrogSprite(ctx, g.frog.x * cw + cw / 2, g.frog.y * ch + ch / 2, cw, ch);
}

// A little drawn frog. Deliberately not an emoji — canvas emoji vanish when the
// font isn't installed, which is exactly what happened in the headless checks.
function drawFrogSprite(ctx, cx, cy, cw, ch) {
  const r = Math.min(cw, ch) * 0.34;
  ctx.fillStyle = '#7fc45a';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.15, r, r * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();
  // legs
  ctx.fillRect(cx - r * 1.15, cy + r * 0.2, r * 0.5, r * 0.35);
  ctx.fillRect(cx + r * 0.65, cy + r * 0.2, r * 0.5, r * 0.35);
  // eyes on top of the head
  for (const sx of [-1, 1]) {
    ctx.fillStyle = '#a8dd7f';
    ctx.beginPath();
    ctx.arc(cx + sx * r * 0.45, cy - r * 0.55, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d2b1a';
    ctx.beginPath();
    ctx.arc(cx + sx * r * 0.45, cy - r * 0.55, r * 0.14, 0, Math.PI * 2);
    ctx.fill();
  }
}

function renderFrogger() {
  const g = game.arcade?.game;
  if (!g) return renderArcadeLobby();
  $('arcade-bells').textContent = formatBells(game.bells);
  $('ar-frog-status').innerHTML =
    `Lives <b>${'🐸'.repeat(Math.max(0, g.lives))}</b> · Score <b>${g.score}</b> · Bays <b>${g.homes.filter(Boolean).length}/${g.homes.length}</b>`;
  drawFrogger();
  showArcadeScreen('frogger');
}

$('ar-play-frogger').addEventListener('click', () => {
  const result = game.startFrogger();
  if (result.error) { sfx.bump(); toast('You can’t afford that.'); return; }
  sfx.door();
  renderFrogger();
  updateHud();
});

// Arrow keys / WASD, but only while the cabinet is running.
function froggerKey(code) {
  const dir = {
    ArrowUp: [0, -1], KeyW: [0, -1],
    ArrowDown: [0, 1], KeyS: [0, 1],
    ArrowLeft: [-1, 0], KeyA: [-1, 0],
    ArrowRight: [1, 0], KeyD: [1, 0],
  }[code];
  if (!dir) return false;
  const outcome = game.hopFrogger(dir[0], dir[1]);
  if (outcome.result === 'hopped') sfx.step();
  else if (outcome.result === 'home') sfx.coin();
  else if (outcome.result === 'won') sfx.craft();
  renderFrogger();
  return true;
}

// ── Garden Snake ───────────────────────────────────────────────────────────
const snakeCanvas = $('ar-snake-canvas');
const snakeCtx = snakeCanvas.getContext('2d');

function renderSnake() {
  const g = game.arcade?.game;
  if (!g) return renderArcadeLobby();
  $('arcade-bells').textContent = formatBells(game.bells);
  $('ar-snake-status').innerHTML = `Score <b>${g.score}</b> · Length <b>${g.snake.length}</b>`;

  const ctx = snakeCtx;
  const cw = snakeCanvas.width / g.cols;
  const ch = snakeCanvas.height / g.rows;

  ctx.fillStyle = '#2c4423';
  ctx.fillRect(0, 0, snakeCanvas.width, snakeCanvas.height);
  // A faint chequer so the grid is readable.
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let y = 0; y < g.rows; y++) {
    for (let x = (y % 2); x < g.cols; x += 2) ctx.fillRect(x * cw, y * ch, cw, ch);
  }

  // Drawn rather than an emoji: canvas emoji depend on a font being installed,
  // and silently render as nothing when it isn't.
  if (g.food) {
    const fx = g.food.x * cw + cw / 2;
    const fy = g.food.y * ch + ch / 2;
    ctx.beginPath();
    ctx.arc(fx, fy + ch * 0.06, cw * 0.32, 0, Math.PI * 2);
    ctx.fillStyle = '#d8412f';
    ctx.fill();
    ctx.fillStyle = '#4f8a3c';
    ctx.fillRect(fx - 1, fy - ch * 0.34, 2, ch * 0.2);
  }

  g.snake.forEach((cell, i) => {
    // Head brightest, fading down the body.
    const shade = i === 0 ? '#b6e86a' : `rgba(126,196,90,${Math.max(0.35, 1 - i / (g.snake.length + 4))})`;
    ctx.fillStyle = shade;
    const inset = i === 0 ? 1 : 2;
    ctx.fillRect(cell.x * cw + inset, cell.y * ch + inset, cw - inset * 2, ch - inset * 2);
  });

  showArcadeScreen('snake');
}

$('ar-play-snake').addEventListener('click', () => {
  const result = game.startSnake();
  if (result.error) { sfx.bump(); toast('You can’t afford that.'); return; }
  sfx.door();
  renderSnake();
  updateHud();
});

function snakeKey(code) {
  const dir = {
    ArrowUp: [0, -1], KeyW: [0, -1],
    ArrowDown: [0, 1], KeyS: [0, 1],
    ArrowLeft: [-1, 0], KeyA: [-1, 0],
    ArrowRight: [1, 0], KeyD: [1, 0],
  }[code];
  if (!dir) return false;
  game.turnSnake(dir[0], dir[1]);
  return true;
}

// ── Brick Bash ─────────────────────────────────────────────────────────────
const brickCanvas = $('ar-brick-canvas');
const brickCtx = brickCanvas.getContext('2d');
const BRICK_COLORS = ['#d8412f', '#e8813c', '#e8c53c', '#7fc45a', '#5aa8d8'];

function renderBreakout() {
  const g = game.arcade?.game;
  if (!g) return renderArcadeLobby();
  $('arcade-bells').textContent = formatBells(game.bells);
  $('ar-brick-status').innerHTML =
    `Lives <b>${'●'.repeat(Math.max(0, g.lives))}</b> · Score <b>${g.score}</b> · Bricks <b>${bricksLeft(g)}</b>`;

  const ctx = brickCtx;
  const sx = brickCanvas.width / g.width;
  const sy = brickCanvas.height / g.height;

  ctx.fillStyle = '#171b26';
  ctx.fillRect(0, 0, brickCanvas.width, brickCanvas.height);

  for (const b of g.bricks) {
    if (!b.alive) continue;
    ctx.fillStyle = BRICK_COLORS[b.row % BRICK_COLORS.length];
    ctx.fillRect(b.x * sx + 1, b.y * sy + 1, b.w * sx - 2, b.h * sy - 2);
  }

  ctx.fillStyle = '#e8dcc0';
  const half = g.paddle.w / 2;
  ctx.fillRect((g.paddle.x - half) * sx, PADDLE_Y * sy, g.paddle.w * sx, PADDLE_H * sy);

  ctx.beginPath();
  ctx.arc(g.ball.x * sx, g.ball.y * sy, BALL_R * sx, 0, Math.PI * 2);
  ctx.fillStyle = '#fdf6e4';
  ctx.fill();

  showArcadeScreen('breakout');
}

$('ar-play-breakout').addEventListener('click', () => {
  const result = game.startBreakout();
  if (result.error) { sfx.bump(); toast('You can’t afford that.'); return; }
  sfx.door();
  renderBreakout();
  updateHud();
});

// Mouse aiming, mapped from canvas pixels back into board units.
brickCanvas.addEventListener('mousemove', (e) => {
  if (game?.arcade?.kind !== 'breakout') return;
  const rect = brickCanvas.getBoundingClientRect();
  game.aimPaddle(((e.clientX - rect.left) / rect.width) * BOARD_W);
});

// ── Quick Draw ─────────────────────────────────────────────────────────────
function renderQuickDraw(flash) {
  const g = game.arcade?.game;
  if (!g) return renderArcadeLobby();
  $('arcade-bells').textContent = formatBells(game.bells);
  $('ar-qd-status').innerHTML = `Round <b>${Math.min(g.round + 1, g.rounds)}/${g.rounds}</b>`;

  const pad = $('ar-qd-pad');
  pad.classList.toggle('go', g.state === 'go');
  pad.classList.toggle('early', flash === 'early');
  pad.textContent =
    flash === 'early' ? 'Too soon!' : g.state === 'go' ? 'HIT IT!' : 'Wait for it…';

  $('ar-qd-times').textContent = g.times.length
    ? g.times.map((t) => `${Math.round(t)}ms`).join(' · ')
    : '';
  showArcadeScreen('quickdraw');
}

$('ar-play-quickdraw').addEventListener('click', () => {
  const result = game.startQuickDraw();
  if (result.error) { sfx.bump(); toast('You can’t afford that.'); return; }
  sfx.door();
  renderQuickDraw();
  updateHud();
});

$('ar-qd-pad').addEventListener('click', () => {
  const outcome = game.hitQuickDraw();
  if (outcome.result === 'invalid') return;
  if (outcome.result === 'early') {
    sfx.bump();
    renderQuickDraw('early');
  } else {
    sfx.coin();
    renderQuickDraw();
  }

  const g = game.arcade?.game;
  if (g?.done) {
    const summary = game.finishQuickDraw();
    sfx.craft();
    const avg = Math.round(summary.times.reduce((a, b) => a + b, 0) / summary.times.length);
    toast(`Average ${avg}ms — ${formatBells(summary.prize)} bells!`, 3200);
    updateHud();
    renderArcadeLobby();
  }
});

$('arcade-leave').addEventListener('click', leaveBuilding);

// ═══════════════════════════════════════════════════════════════════════
// DIY workbench
// ═══════════════════════════════════════════════════════════════════════
const diyEl = $('diy');

function renderDiy() {
  const known = game.knownRecipeList();
  $('diy-known').textContent = `${known.length}/${RECIPE_TOTAL} recipes`;

  const list = $('diy-list');
  list.replaceChildren();
  if (!known.length) {
    list.append(emptyNote('You don’t know any recipes yet — go and chat to a neighbour.'));
  }
  for (const recipe of sortByReadiness(known, game.inventory)) {
    const short = missingFor(recipe, game.inventory);
    const ready = Object.keys(short).length === 0;

    const div = document.createElement('div');
    div.className = 'shop-row';
    const name = document.createElement('span');
    name.textContent = recipe.name;
    const needs = document.createElement('span');
    needs.className = ready ? 'needs' : 'needs short';
    needs.textContent = describeNeeds(recipe);
    const btn = document.createElement('button');
    btn.textContent = ready ? 'Craft' : 'Need more';
    btn.disabled = !ready;
    btn.addEventListener('click', () => {
      const result = game.craftRecipe(recipe.id);
      if (result.error) {
        sfx.bump();
        toast(result.error === 'full' ? 'Your pockets are full!' : 'You’re short on materials.');
      } else {
        sfx.craft();
        spawnInteriorSparkle(game.indoors.x, 0.6, game.indoors.z);
        toast(`Made a ${result.item.name}!`, 2400);
      }
      renderDiy();
      updateHud();
    });
    div.append(name, needs, btn);
    list.append(div);
  }

  // What's in your pockets, so you can see what you're short of.
  const matsEl = $('diy-materials');
  matsEl.replaceChildren();
  const counts = materialCounts(game.inventory);
  const carried = Object.entries(counts);
  if (!carried.length) {
    matsEl.append(emptyNote('No materials on you. Branches, wood, stone and clay are lying around outside.'));
  }
  for (const [id, n] of carried) {
    const chip = document.createElement('span');
    chip.className = 'diy-mat';
    chip.innerHTML = `${materialById(id)?.name ?? id} <b>×${n}</b>`;
    matsEl.append(chip);
  }
}

$('ib-diy').addEventListener('click', () => {
  renderDiy();
  diyEl.classList.remove('hidden');
});

$('diy-close').addEventListener('click', () => {
  diyEl.classList.add('hidden');
});

// Step back outdoors from wherever you are, landing on the right doorstep.
function leaveBuilding() {
  shopEl.classList.add('hidden');
  diyEl.classList.add('hidden');
  arcadeEl.classList.add('hidden');
  museumEl.classList.add('hidden');
  interiorBar.classList.add('hidden');
  game.exitToVillage();
  if (lastDoorId) game.standAtDoor(lastDoorId);
  updateCamera(0, true);
  sfx.back();
}

// ═══════════════════════════════════════════════════════════════════════
// Save
// ═══════════════════════════════════════════════════════════════════════
let saveTimer = 0;
function save() {
  writeSave(null, game);
}
window.addEventListener('beforeunload', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

// ═══════════════════════════════════════════════════════════════════════
// Frame loop
// ═══════════════════════════════════════════════════════════════════════
let game = null;
let running = false;
let lastFrame = 0;

function frame(tMs) {
  requestAnimationFrame(frame);
  if (!running) return;

  const dt = Math.min(0.05, (tMs - lastFrame) / 1000 || 0);
  lastFrame = tMs;
  worldTime += dt;

  // The ONE place the clock is read; everything downstream receives it.
  game.tick(currentTimeMs(), keys, dt);

  if (game.newDay) toast(`A new day dawns — ${MONTHS[game.clock.month - 1]} ${game.clock.day}`, 3200);

  updateHud();

  // Hop Home runs its traffic off the frame loop.
  if (game.arcade?.kind === 'frogger') {
    game.tickFrogger(dt);
    const g = game.arcade.game;
    const event = takeFrogEvent(g);
    if (event === 'squashed' || event === 'drowned') sfx.bump();
    renderFrogger();
    if (g.state !== 'playing') {
      const summary = game.finishFrogger();
      if (summary) {
        sfx.craft();
        toast(
          summary.won
            ? `All bays filled! ${summary.score} points — ${formatBells(summary.prize)} bells!`
            : `Game over — ${summary.score} points, ${formatBells(summary.prize)} bells.`,
          3400
        );
        updateHud();
        renderArcadeLobby();
      }
    }
  }

  if (game.arcade?.kind === 'snake') {
    game.tickSnake(dt);
    const g = game.arcade.game;
    const event = takeSnakeEvent(g);
    if (event === 'eat') sfx.coin();
    else if (event === 'wall' || event === 'self') sfx.bump();
    renderSnake();
    if (g.state !== 'playing') {
      const summary = game.finishSnake();
      if (summary) {
        sfx.craft();
        toast(`${summary.won ? 'Board cleared! ' : 'Game over — '}${summary.score} points, ${formatBells(summary.prize)} bells.`, 3400);
        updateHud();
        renderArcadeLobby();
      }
    }
  }

  if (game.arcade?.kind === 'breakout') {
    game.tickBreakout(dt);
    const g = game.arcade.game;
    const event = takeBreakoutEvent(g);
    if (event === 'brick') sfx.coin();
    else if (event === 'paddle') sfx.step();
    else if (event === 'lost') sfx.bump();
    renderBreakout();
    if (g.state !== 'playing') {
      const summary = game.finishBreakout();
      if (summary) {
        sfx.craft();
        toast(`${summary.won ? 'Wall cleared! ' : 'Game over — '}${summary.score} points, ${formatBells(summary.prize)} bells.`, 3400);
        updateHud();
        renderArcadeLobby();
      }
    }
  }

  // Quick Draw is the one cabinet that runs on real time, so it ticks with the
  // frame loop even though the rest of the arcade is event-driven.
  if (game.arcade?.kind === 'quickdraw') {
    const before = game.arcade.game.state;
    game.tickQuickDraw(dt * 1000);
    const after = game.arcade.game;
    // Redraw on the signal, and when a round times out unanswered.
    if (before !== after.state || after.done) {
      if (after.done) {
        const summary = game.finishQuickDraw();
        if (summary) {
          const avg = Math.round(summary.times.reduce((a, b) => a + b, 0) / summary.times.length);
          toast(`Average ${avg}ms — ${formatBells(summary.prize)} bells!`, 3200);
          renderArcadeLobby();
        }
      } else {
        if (after.state === 'go') sfx.chat();
        renderQuickDraw();
      }
    }
  }

  saveTimer -= dt;
  if (saveTimer <= 0) { save(); saveTimer = 10; }

  // Indoors is a separate scene with its own camera framing.
  if (game.mode === 'interior') {
    if (game.house.tier !== builtRoomTier) buildRoom(game.house.tier);
    syncInteriorFurniture();
    updateInteriorPlayer(dt);
    updateInteriorParticles(dt);
    updateInteriorCamera(dt);
    renderer.render(interiorScene, camera);
    return;
  }

  // A change of season repaints the village.
  if (game.clock.season !== builtSeason) {
    buildVillage(game.world, game.clock.season);
    toast(`${SEASONS[game.clock.season].icon} ${SEASONS[game.clock.season].label} has arrived`, 3200);
  }

  updateSky(game.clock, dt);
  updateAmbient(dt);
  updatePlayerMesh(dt);
  syncVillagers(dt);
  syncCritters(dt);
  syncMaterials(dt);
  syncBobber(dt);
  updateParticles(dt);
  updateCamera(dt);

  // drifting water
  TEX.water.offset.y = (TEX.water.offset.y + dt * 0.035) % 1;
  TEX.water.offset.x = (TEX.water.offset.x + dt * 0.012) % 1;

  renderer.render(scene, camera);
}

// ═══════════════════════════════════════════════════════════════════════
// Title screen cover art (canvas 2D)
// ═══════════════════════════════════════════════════════════════════════
function drawCover() {
  const c = $('cover-art');
  const ctx = c.getContext('2d');
  const w = c.width;
  const h = c.height;

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#bfe4f7');
  sky.addColorStop(1, '#eaf6dc');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(w - 62, 56, 30, 0, Math.PI * 2);
  ctx.fill();

  // rolling hills
  const hills = [
    { y: h * 0.66, c: '#a8d68a' },
    { y: h * 0.76, c: '#8cc46c' },
    { y: h * 0.88, c: '#6faf55' },
  ];
  for (const hill of hills) {
    ctx.fillStyle = hill.c;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, hill.y);
    for (let x = 0; x <= w; x += 8) {
      ctx.lineTo(x, hill.y + Math.sin(x / 52 + hill.y) * 12);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }

  // a cottage
  const hx = w * 0.34;
  const hy = h * 0.63;
  ctx.fillStyle = '#f6e6c4';
  ctx.fillRect(hx - 38, hy, 76, 52);
  ctx.fillStyle = '#c4553f';
  ctx.beginPath();
  ctx.moveTo(hx - 48, hy);
  ctx.lineTo(hx, hy - 34);
  ctx.lineTo(hx + 48, hy);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7b5233';
  ctx.fillRect(hx - 11, hy + 20, 22, 32);
  ctx.fillStyle = '#bfe2f2';
  ctx.fillRect(hx + 16, hy + 12, 16, 16);

  // trees
  for (const [tx, ty, s] of [[w * 0.68, h * 0.72, 1], [w * 0.82, h * 0.79, 0.8], [w * 0.14, h * 0.8, 0.9]]) {
    ctx.fillStyle = '#7d5a3c';
    ctx.fillRect(tx - 4 * s, ty, 8 * s, 30 * s);
    ctx.fillStyle = '#549843';
    ctx.beginPath();
    ctx.arc(tx, ty - 8 * s, 22 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ═══════════════════════════════════════════════════════════════════════
// Boot
// ═══════════════════════════════════════════════════════════════════════
function start() {
  ensureAudio();
  titleEl.classList.add('hidden');
  gameEl.classList.remove('hidden');

  const nowMs = currentTimeMs();
  const saved = loadSave(null);
  game = saved ? GameState.fromSave(saved, nowMs) : null;
  if (!game) {
    // New village: a random seed, so everyone's Meadow Lane is their own.
    game = new GameState({ seed: Math.floor(Math.random() * 1e9) + 1, nowMs });
  }

  buildVillage(game.world, game.clock.season);
  playerMesh = playerModel();
  entityGroup.add(playerMesh);
  initInterior();
  buildRoom(game.house.tier);

  updatePlayerMesh(0);
  updateCamera(0, true);
  updateSky(game.clock, 1); // snap the sky to the right time of day immediately
  updateHud();
  resize();

  // ?debug exposes the live state for the headless driver in scratch, which
  // walks the village and screenshots it. Off unless explicitly asked for.
  if (params.has('debug')) {
    window.__meadow = {
      get game() { return game; },
      moveTo(x, z, yaw = game.player.yaw) {
        game.player.x = x;
        game.player.z = z;
        game.player.yaw = yaw;
        updateCamera(0, true);
      },
    };
  }

  running = true;
  lastFrame = performance.now();
  toast(saved ? 'Welcome back to Meadow Lane.' : 'Welcome to Meadow Lane!', 3000);
}

function boot() {
  drawCover();
  buildTextures();
  initThree();
  if (loadSave(null)) $('save-note').hidden = false;
  $('btn-play').addEventListener('click', start);
  requestAnimationFrame(frame);
  // ?autostart=1 skips the title card — used by the headless render checks.
  if (params.get('autostart')) start();
}

boot();

})();

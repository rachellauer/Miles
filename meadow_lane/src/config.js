// All gameplay tunables live here. Only what the current milestone uses.
export const CONFIG = {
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

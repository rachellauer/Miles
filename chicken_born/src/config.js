// All gameplay tunables live here. Nothing speculative — only what M1+ uses.
export const CONFIG = {
  player: {
    maxHp: 100,
    baseDamage: 1, // "players do 1 damage + weapon's damage"
    moveSpeed: 8, // world units / sec
    jumpSpeed: 9, // initial upward velocity
    gravity: 24, // units / sec^2
    radius: 0.5,
    turnSpeed: 2.6, // radians / sec (A/D and Left/Right turn)
    height: 1.7,
  },
  wave: {
    durationSec: 60, // "come in over 60 seconds"
    minMonsters: 10, // "every wave has from 10 to 50 monsters"
    maxMonsters: 50,
    arenaRadius: 22, // spawn ring / play boundary
  },
  monster: {
    baseHp: 1, // "monsters start at 1 hp"
    hpPerLevel: 5, // +5 hp per level
    moveSpeed: 3,
    coinValue: 1, // "monsters killed by players drop a coin"
    contactDamage: 10, // damage dealt to a player on contact
    contactCooldownSec: 0.8,
    radius: 0.6,
  },
  // Per-type behaviour multipliers (applied on top of the base monster stats).
  monsterTypes: {
    slime: { hpMult: 1.0, speedMult: 1.0, contactMult: 1.0, split: 2 }, // splits into 2 when killed
    // slow, fragile, keeps its distance and lobs slow, weak bone projectiles
    skeleton: { hpMult: 0.7, speedMult: 0.7, contactMult: 1.0, split: 0, ranged: { cooldown: 3.2, damage: 4, speed: 13, range: 22 } },
    zombie: { hpMult: 2.0, speedMult: 0.55, contactMult: 1.5, split: 0 }, // slow, tanky, hits hard
  },
  boss: {
    hp: 2000000000000, // 2 trillion
    contactDamage: 50, // bosses hit much harder than regular monsters (10)
    minCount: 1, // "from 1 to 3 bosses"
    maxCount: 3,
    clearLingerSec: 5, // linger in the arena this long after the last boss dies
  },
  projectile: {
    speed: 34,
    lifeSec: 2.2,
    radius: 0.3,
  },
  levels: {
    finalLevel: 25, // "the final is level 25 if you beat level 25 you win"
    shopEvery: 5, // "the shop is every 5 levels"
  },
  // Treasure chests scattered around the wave arena. Walk over one to open it
  // for either a pile of coins or a health restore.
  chest: {
    minCount: 4,
    maxCount: 7,
    radius: 0.7,
    coinMin: 5, // coin reward range (well within the 1..50 shop prices)
    coinMax: 15,
    heal: 40, // hp restored by a health chest
    weaponChance: 0.3, // chance to hold a level-appropriate weapon (if any unlocked)
    healChance: 0.4, // of the non-weapon rolls, this fraction heal; the rest coins
  },
  // The wave arena is a maze the player navigates (monsters ignore walls).
  maze: {
    cols: 7, // odd so the center cell sits at the origin (player spawn)
    rows: 7,
    cellSize: 5,
    wallThickness: 0.6,
    wallHeight: 2.6,
    braid: 0.32, // fraction of extra interior walls removed for openness
  },
  // Companions: one hatches per player each wave, trails its owner and
  // auto-fires at the nearest monster in range. Its shots feed the normal
  // projectile pipeline, so kills still drop a coin to the owner. The player
  // picks which pet to bring on the pet-select screen; `types` lists the roster
  // and each entry overrides the shared combat defaults below.
  pet: {
    count: 1, // pets per player
    followDist: 2.4, // trails the owner at this standoff (never crowds them)
    moveSpeed: 9.5, // a touch faster than the player so it keeps up
    radius: 0.35,
    // shared combat defaults (a pet type may override any of these)
    attackRange: 12, // acquires the nearest monster within this radius
    fireCooldown: 0.8, // seconds between shots
    damage: 8, // per shot (weak on its own; a steady chip-in)
    projectileSpeed: 26,
    defaultType: 'chick',
    types: [
      { id: 'chick', name: 'Chick', emoji: '🐤', body: 0xffe27a, blurb: 'Balanced little buddy', damage: 8, fireCooldown: 0.8, attackRange: 12, projectileSpeed: 26 },
      { id: 'sparrow', name: 'Sparrow', emoji: '🐦', body: 0xd98a4a, blurb: 'Rapid peck, light hits', damage: 4, fireCooldown: 0.35, attackRange: 11, projectileSpeed: 30 },
      { id: 'owl', name: 'Owl', emoji: '🦉', body: 0xcfd6e2, blurb: 'Slow, heavy, long reach', damage: 20, fireCooldown: 1.6, attackRange: 16, projectileSpeed: 22 },
      { id: 'penguin', name: 'Penguin', emoji: '🐧', body: 0x2b3550, blurb: 'Icy shots that chill foes', damage: 10, fireCooldown: 1.0, attackRange: 12, projectileSpeed: 24, element: 'ice' },
    ],
  },
  // Magical weapon powers.
  element: {
    fire: { burnFraction: 0.5, burnSec: 2.0 }, // burn DoT = fraction of hit dmg / sec
    ice: { slowFactor: 0.45, slowSec: 2.5 }, // movement multiplier while chilled
  },
  // Difficulty scales gently so EVERY level stays clearable within the jump
  // envelope (moveSpeed * airtime ≈ 6u). See tests/parkour.test.js which locks
  // the worst-case jump for levels 1..25 to that reach.
  parkour: {
    basePlatforms: 6,
    platformsPerLevel: 1, // more platforms per level (longer course)
    baseGap: 3.0, // empty space between platforms
    gapPerLevel: 0.042, // level-25 gap ≈ 4.0
    baseSize: 2.4, // platform edge length
    sizeShrinkPerLevel: 0.05, // level-25 size ≈ 1.2 (harder landings)
    minSize: 0.9,
    baseJitter: 0.4, // lateral randomness
    jitterPerLevel: 0.04, // level-25 lateral delta ≈ 2.7
    fallY: -12, // below this Y = you fell = death
    platformY: 0,
    lives: 5, // chances per parkour course before it's back to the menu
    // Interior platforms may get a feature: a moving platform (ride it) or a
    // swinging axe (lethal). Level 1 is feature-free to ease players in.
    hazardStartLevel: 2,
    hazardChance: 0.3, // per interior platform
    hazardChancePerLevel: 0.012, // creeps up with level
    hazardChanceMax: 0.6,
    // moving platform: an interior platform that slides side-to-side; ride it,
    // timing your jumps for when it lines up with its neighbours.
    platformRange: 2.0, // ± travel from home position
    platformSpeed: 1.15, // rad/sec of the sine
    platformSpeedPerLevel: 0.035,
    // swinging axe: pendulum sweeping across the path (chops you in half)
    axeLength: 3.2,
    axePivotHeight: 4.2, // pivot sits this far above the platform
    axeMaxAngle: 1.15, // radians to each side
    axeHeadRadius: 0.85,
    axeSpeed: 1.9,
    axeSpeedPerLevel: 0.05,
  },
};

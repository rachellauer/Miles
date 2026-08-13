// Animation maths. Pure functions and plain-data timers — no Three.js — so the
// curves, blink timing, and particle motion are all unit-testable. game.js turns
// the numbers these return into rotations, scales, and positions.

export function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * clamp01(t);
}

// Frame-rate independent easing toward a target. `rate` is roughly "how much of
// the gap to close per second"; higher is snappier.
export function approach(current, target, rate, dt) {
  return current + (target - current) * clamp01(rate * dt);
}

export function easeOutCubic(t) {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function easeInOutSine(t) {
  return -(Math.cos(Math.PI * clamp01(t)) - 1) / 2;
}

export function easeOutBack(t) {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

// --- ambient oscillation ---------------------------------------------------
// Signed wobble, for things that lean side to side (tree canopies, flowers).
export function sway(t, phase = 0, amount = 1, speed = 1) {
  return Math.sin(t * speed + phase) * amount;
}

// Unsigned hop, for things that rise and fall without going below their rest
// position (walk bob, floating critters).
export function bob(t, phase = 0, amount = 1, speed = 1) {
  return Math.abs(Math.sin(t * speed + phase)) * amount;
}

// Breathing: a slow, shallow scale on the torso so idle characters aren't
// statues. Returns a multiplier hovering just above 1.
export function breathe(t, phase = 0, depth = 0.03, speed = 1.7) {
  return 1 + (Math.sin(t * speed + phase) * 0.5 + 0.5) * depth;
}

// --- one-shot animations ---------------------------------------------------
export function createAnim(duration) {
  return { t: 0, duration, done: false };
}

// Advance a one-shot animation. Returns its progress in 0..1 and flags `done`
// on the frame it finishes, so callers can fire a follow-up.
export function stepAnim(anim, dt) {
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
export function castArmAngle(progress) {
  const p = clamp01(progress);
  if (p < 0.35) return lerp(0, -1.25, easeOutCubic(p / 0.35)); // wind up
  if (p < 0.55) return lerp(-1.25, 0.85, easeOutCubic((p - 0.35) / 0.2)); // whip
  return lerp(0.85, 0.25, easeInOutSine((p - 0.55) / 0.45)); // settle
}

// Swinging the net: up, sweep across, drop back to rest.
export function netSwingAngle(progress) {
  const p = clamp01(progress);
  if (p < 0.25) return lerp(0, -1.5, easeOutCubic(p / 0.25));
  if (p < 0.5) return lerp(-1.5, 1.15, easeOutCubic((p - 0.25) / 0.25));
  return lerp(1.15, 0, easeInOutSine((p - 0.5) / 0.5));
}

// A quick tug when a fish is hooked — sharp pull, springy settle.
export function reelAngle(progress) {
  const p = clamp01(progress);
  return Math.sin(p * Math.PI * 3) * (1 - p) * 0.7;
}

// Holding your catch overhead. Arms go up, the item rises and spins, and the
// whole character does a little hop.
export function celebration(progress) {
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
export function greetHop(progress) {
  const p = clamp01(progress);
  return Math.sin(p * Math.PI) * 0.32;
}

// --- blinking --------------------------------------------------------------
export function createBlink(rand = Math.random) {
  return { timer: 1 + rand() * 4, closed: false };
}

// Returns the vertical scale to apply to the eyes: 1 open, near 0 shut.
export function updateBlink(blink, dt, rand = Math.random) {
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
export function createParticle(x, y, z, opts = {}) {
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
export function stepParticle(p, dt) {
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
export function stepParticles(list, dt) {
  for (let i = list.length - 1; i >= 0; i--) {
    if (!stepParticle(list[i], dt)) list.splice(i, 1);
  }
  return list;
}

// How faded a particle is, 0 (gone) to 1 (fresh) — drives opacity and scale.
export function particleFade(p) {
  return p.maxLife > 0 ? clamp01(p.life / p.maxLife) : 0;
}

// A ring of particles thrown outward and up — splashes, dust, sparkles.
export function burst(x, y, z, count, opts = {}, rand = Math.random) {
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

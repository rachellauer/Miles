// Pure geometry/physics helpers used by the render loop. No DOM/Three here so
// the tricky collision math stays unit-testable.

// Is point (px,pz) over the top of an axis-aligned square platform?
export function pointOnPlatform(px, pz, platform) {
  const h = platform.size / 2;
  return Math.abs(px - platform.x) <= h && Math.abs(pz - platform.z) <= h;
}

// Fell below the kill plane?
export function hasFallen(y, fallY) {
  return y <= fallY;
}

// 2D (XZ-plane) circle overlap.
export function circleHit(ax, az, ar, bx, bz, br) {
  const dx = ax - bx;
  const dz = az - bz;
  const r = ar + br;
  return dx * dx + dz * dz <= r * r;
}

// Advance a projectile; marks it dead when its lifetime runs out.
export function stepProjectile(p, dt) {
  p.x += p.dx * dt;
  p.z += p.dz * dt;
  p.life -= dt;
  if (p.life <= 0) p.alive = false;
  return p;
}

// Integrate vertical motion under gravity (used for jumping/falling).
export function applyGravity(e, dt, gravity) {
  e.vy -= gravity * dt;
  e.y += e.vy * dt;
  return e;
}

// Move a monster toward a target in the XZ plane by `speed*dt`.
export function stepToward(m, tx, tz, speed, dt) {
  const dx = tx - m.x;
  const dz = tz - m.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return m;
  const step = Math.min(d, speed * dt);
  m.x += (dx / d) * step;
  m.z += (dz / d) * step;
  return m;
}

// --- parkour hazards ---------------------------------------------------
// Moving block: sinusoidal side-to-side offset from its home position.
export function blockOffset(range, speed, phase, t) {
  return Math.sin(t * speed + phase) * range;
}

// Swinging axe: world position of the axe head at time t. The pendulum pivot
// sits `pivotHeight` above (axe.x, axe.y, axe.z); the head hangs `length` below,
// sweeping across X by up to ±maxAngle.
export function axeHead(axe, t) {
  const a = axe.maxAngle * Math.sin(t * axe.speed + axe.phase);
  const pivotY = axe.y + axe.pivotHeight;
  return {
    x: axe.x + Math.sin(a) * axe.length,
    y: pivotY - Math.cos(a) * axe.length,
    z: axe.z,
    angle: a,
  };
}

// Player (XZ circle) overlapping an axis-aligned block.
export function hitsBlock(px, pz, pr, block) {
  const half = block.size / 2;
  return Math.abs(px - block.x) <= half + pr && Math.abs(pz - block.z) <= half + pr;
}

// Player (as a small sphere at torso height) overlapping the axe head.
export function hitsAxe(px, py, pz, pr, head, headRadius) {
  const dx = px - head.x;
  const dy = py - head.y;
  const dz = pz - head.z;
  const r = pr + headRadius;
  return dx * dx + dy * dy + dz * dz <= r * r;
}

// Push a circle (px,pz,pr) out of an axis-aligned box {x,z,w,d} along the
// shallowest axis. Returns the corrected {x,z}, or null if there's no overlap.
export function resolveCircleAABB(px, pz, pr, box) {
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

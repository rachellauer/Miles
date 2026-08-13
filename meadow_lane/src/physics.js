// Pure geometry helpers. No DOM/Three here so the collision math stays
// unit-testable. circleHit / stepToward / resolveCircleAABB are lifted from
// chicken_born/src/physics.js — same semantics, same call signatures.

// 2D (XZ-plane) circle overlap.
export function circleHit(ax, az, ar, bx, bz, br) {
  const dx = ax - bx;
  const dz = az - bz;
  const r = ar + br;
  return dx * dx + dz * dz <= r * r;
}

// Move an entity toward a target in the XZ plane by `speed*dt`.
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

// Push a circle out of another circle (trees, rocks). Returns {x,z} or null.
export function resolveCircleCircle(px, pz, pr, cx, cz, cr) {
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
export function pointInBox(px, pz, box) {
  return Math.abs(px - box.x) <= box.w / 2 && Math.abs(pz - box.z) <= box.d / 2;
}

// Is (px,pz) inside a circle {x,z,r}?
export function pointInCircle(px, pz, c) {
  const dx = px - c.x;
  const dz = pz - c.z;
  return dx * dx + dz * dz <= c.r * c.r;
}

// Clamp a position to [-limit, limit] on both axes.
export function clampToSquare(px, pz, limit) {
  return {
    x: Math.min(limit, Math.max(-limit, px)),
    z: Math.min(limit, Math.max(-limit, pz)),
  };
}

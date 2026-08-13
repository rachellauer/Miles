// Real-world time drives the village: the sky, the season, and what's out and
// about. Every function here takes an explicit `nowMs` — nothing in src/ ever
// calls Date.now() itself, which is what keeps all of this deterministic under
// test. game.js reads the wall clock once per frame and passes it down.
import { CONFIG } from './config.js';

// Which phase of day an hour (0-23) falls in. Ranges are [start, end) and the
// night range wraps past midnight.
export function phaseAt(hour) {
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
export function seasonOfMonth(month) {
  const seasons = CONFIG.clock.seasonMonths;
  for (const [name, months] of Object.entries(seasons)) {
    if (months.includes(month)) return name;
  }
  return 'spring';
}

const pad2 = (n) => String(n).padStart(2, '0');

// Stable per-day identifier in LOCAL time, e.g. '2026-08-12'. Daily resets
// (shop stock, critter spawns, one friendship point per villager) key off this.
export function dayKey(nowMs) {
  const d = new Date(nowMs);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

// 12-hour display time, e.g. '8:05 pm'.
export function formatTime(hour, minute) {
  const suffix = hour < 12 ? 'am' : 'pm';
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}:${pad2(minute)} ${suffix}`;
}

// Everything the game needs to know about "now", in one object.
export function readClock(nowMs) {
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
export function sunVector(dayFraction) {
  const angle = (dayFraction - 0.25) * Math.PI * 2;
  return {
    x: Math.cos(angle),
    y: Math.sin(angle),
    z: 0.35, // slight southward tilt so shadows never fall perfectly flat
  };
}

// True when the sun is below the horizon (drives lit windows and moonlight).
export function isDark(hour) {
  const phase = phaseAt(hour);
  return phase === 'night';
}

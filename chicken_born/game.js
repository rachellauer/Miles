// Chicken Born — renderer & glue (M1 vertical slice).
// Pure gameplay logic lives in src/*; this file owns Three.js, input, audio,
// and the frame loop, driving the tested GameState state machine.
import * as THREE from './vendor/three.module.js';
import { CONFIG } from './src/config.js';
import { GameState } from './src/gameState.js';
import { CONTROLS, updateWave, updateParkour } from './src/sim.js';
import { availableItems, buyItem, isEquipped, catalog } from './src/shop.js';
import { randRange, randInt, makeRng } from './src/rng.js';

// ═══════════════════════════════════════════════════════════════════════
// DOM
// ═══════════════════════════════════════════════════════════════════════
const $ = (id) => document.getElementById(id);
const menuEl = $('menu');
const gameEl = $('game');
const sceneCanvas = $('scene');
const overlayEl = $('overlay');

// ═══════════════════════════════════════════════════════════════════════
// Audio (procedural SFX, same approach as sibling games)
// ═══════════════════════════════════════════════════════════════════════
let audioCtx = null;
function ensureAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}
function beep(freq, dur, type = 'square', vol = 0.18, slideTo = null) {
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
function noiseBurst(dur, vol) {
  const ctx = ensureAudio();
  const t = ctx.currentTime;
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.3));
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(g).connect(ctx.destination);
  src.start(t);
}
const sfx = {
  shoot: () => beep(520, 0.14, 'square', 0.14, 120),
  hit: () => beep(180, 0.1, 'sawtooth', 0.16, 80),
  coin: () => beep(880, 0.12, 'triangle', 0.14, 1320),
  jump: () => beep(300, 0.14, 'sine', 0.12, 620),
  hurt: () => beep(140, 0.22, 'sawtooth', 0.2, 60),
  levelup: () => { beep(523, 0.12, 'triangle', 0.16); setTimeout(() => beep(784, 0.18, 'triangle', 0.16), 120); },
  dead: () => beep(200, 0.5, 'sawtooth', 0.22, 50),
  win: () => { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.2, 'triangle', 0.18), i * 130)); },
  cleared: () => { beep(660, 0.1, 'triangle', 0.16); setTimeout(() => beep(990, 0.16, 'triangle', 0.16), 90); },
  boss: () => { beep(90, 0.5, 'sawtooth', 0.28, 55); setTimeout(() => beep(70, 0.6, 'square', 0.22, 45), 120); },
  boom: () => { beep(70, 0.55, 'sawtooth', 0.3, 32); noiseBurst(0.55, 0.35); },
  chest: () => { beep(660, 0.1, 'square', 0.16); setTimeout(() => beep(990, 0.14, 'triangle', 0.16, 1320), 80); },
  heal: () => { beep(523, 0.12, 'sine', 0.16); setTimeout(() => beep(880, 0.18, 'sine', 0.16, 1100), 90); },
  chop: () => { beep(420, 0.08, 'sawtooth', 0.22, 110); noiseBurst(0.2, 0.28); },
  bone: () => { beep(300, 0.07, 'square', 0.08, 200); },
  pet: () => beep(880, 0.06, 'triangle', 0.06, 1300), // soft chick chirp on each pet shot
};

// ═══════════════════════════════════════════════════════════════════════
// Procedural art: draw the sci-fi chicken (used for cover + in-game sprite)
// ═══════════════════════════════════════════════════════════════════════
// Draws a standing chicken with helmet, chestplate and bazooka, centered at
// (cx) with feet on (footY), scaled by s. Accent tints the armor trim.
function drawChicken(ctx, cx, footY, s, accent = '#4aa3ff') {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2 * s;

  const bodyTop = footY - 150 * s;

  // Legs
  ctx.strokeStyle = '#e8a13c';
  ctx.lineWidth = 6 * s;
  for (const dx of [-16, 16]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * s, footY - 40 * s);
    ctx.lineTo(cx + dx * s, footY - 4 * s);
    ctx.stroke();
    // foot
    ctx.beginPath();
    ctx.moveTo(cx + (dx - 10) * s, footY);
    ctx.lineTo(cx + dx * s, footY - 4 * s);
    ctx.lineTo(cx + (dx + 10) * s, footY);
    ctx.stroke();
  }

  // Body (egg shape)
  const bodyGrad = ctx.createLinearGradient(cx - 40 * s, bodyTop, cx + 40 * s, footY);
  bodyGrad.addColorStop(0, '#ffffff');
  bodyGrad.addColorStop(1, '#dfe6f0');
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#c3ccdb';
  ctx.beginPath();
  ctx.ellipse(cx, footY - 78 * s, 44 * s, 66 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Chestplate (ugly sci-fi armor)
  ctx.fillStyle = '#5a6472';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.moveTo(cx - 34 * s, footY - 96 * s);
  ctx.lineTo(cx + 34 * s, footY - 96 * s);
  ctx.lineTo(cx + 30 * s, footY - 44 * s);
  ctx.lineTo(cx, footY - 34 * s);
  ctx.lineTo(cx - 30 * s, footY - 44 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // bolts
  ctx.fillStyle = accent;
  for (const [bx, by] of [[-24, -86], [24, -86], [-18, -52], [18, -52]]) {
    ctx.beginPath();
    ctx.arc(cx + bx * s, footY + by * s, 3 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  const wingFill = '#eef2f8', wingStroke = '#c3ccdb';

  // Left/rear wing tucked against the body (drawn behind the launcher)
  ctx.fillStyle = wingFill; ctx.strokeStyle = wingStroke; ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.ellipse(cx - 42 * s, footY - 72 * s, 12 * s, 26 * s, 0.55, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();

  // Bazooka SHOULDERED and aimed. Local +x is the FIRING direction (points up
  // & out, screen-right). The front has an open muzzle with a loaded rocket
  // poking out; the rear (at the shoulder) is a flared exhaust venturi.
  ctx.save();
  ctx.translate(cx + 12 * s, footY - 88 * s);
  ctx.rotate(-0.32);

  // rear exhaust venturi — flares WIDER toward the back so it reads as the tail
  ctx.beginPath();
  ctx.moveTo(-60 * s, -12 * s);
  ctx.lineTo(-84 * s, -22 * s);
  ctx.lineTo(-84 * s, 22 * s);
  ctx.lineTo(-60 * s, 12 * s);
  ctx.closePath();
  ctx.fillStyle = '#2f3f28';
  ctx.strokeStyle = '#26331f';
  ctx.lineWidth = 2 * s;
  ctx.fill(); ctx.stroke();

  // main tube
  const tube = ctx.createLinearGradient(-60 * s, 0, 66 * s, 0);
  tube.addColorStop(0, '#3f5a3a');
  tube.addColorStop(1, '#7aa668');
  ctx.fillStyle = tube;
  roundRect(ctx, -60 * s, -12 * s, 118 * s, 24 * s, 6 * s);
  ctx.fill(); ctx.stroke();

  // muzzle ring at the front (slightly wider band = the barrel mouth)
  ctx.fillStyle = '#4a6440';
  roundRect(ctx, 50 * s, -15 * s, 12 * s, 30 * s, 4 * s);
  ctx.fill(); ctx.stroke();
  // dark bore (the opening the rocket exits)
  ctx.fillStyle = '#141c10';
  ctx.beginPath();
  ctx.ellipse(58 * s, 0, 5 * s, 11 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // loaded rocket poking out of the muzzle -> unmistakably the firing end
  ctx.beginPath();
  ctx.moveTo(62 * s, -9 * s);
  ctx.lineTo(96 * s, 0);
  ctx.lineTo(62 * s, 9 * s);
  ctx.closePath();
  ctx.fillStyle = '#ff6a2a';
  ctx.fill();
  ctx.fillStyle = '#ffcf3f';
  roundRect(ctx, 62 * s, -9 * s, 8 * s, 18 * s, 2 * s); // warhead collar
  ctx.fill();

  // pistol grip hanging under the tube (where the trigger wing holds it)
  ctx.fillStyle = '#2f3f28';
  roundRect(ctx, -26 * s, 8 * s, 12 * s, 22 * s, 3 * s);
  ctx.fill(); ctx.stroke();
  // top sight
  ctx.fillStyle = accent;
  roundRect(ctx, 0 * s, -20 * s, 12 * s, 9 * s, 2 * s);
  ctx.fill();
  ctx.restore();

  // Right wing on the trigger/pistol grip, front wing bracing the barrel —
  // both drawn ON TOP so the launcher reads as held, not slung.
  ctx.fillStyle = wingFill; ctx.strokeStyle = wingStroke; ctx.lineWidth = 2 * s;
  // trigger-hand wing (near the grip, under the tube)
  ctx.beginPath();
  ctx.ellipse(cx + 2 * s, footY - 62 * s, 11 * s, 22 * s, -0.15, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  // support-hand wing (bracing the barrel out front)
  ctx.beginPath();
  ctx.ellipse(cx + 44 * s, footY - 78 * s, 10 * s, 20 * s, -0.5, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();

  // Head
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#c3ccdb';
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.arc(cx, bodyTop + 6 * s, 30 * s, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();

  // Beak
  ctx.fillStyle = '#f2a93b';
  ctx.beginPath();
  ctx.moveTo(cx + 24 * s, bodyTop + 4 * s);
  ctx.lineTo(cx + 46 * s, bodyTop + 12 * s);
  ctx.lineTo(cx + 24 * s, bodyTop + 18 * s);
  ctx.closePath();
  ctx.fill();

  // Ugly sci-fi helmet (dome + visor + antenna)
  const dome = ctx.createLinearGradient(cx - 30 * s, bodyTop - 26 * s, cx + 30 * s, bodyTop + 10 * s);
  dome.addColorStop(0, '#7b8695');
  dome.addColorStop(1, '#454e5b');
  ctx.fillStyle = dome;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.arc(cx, bodyTop + 4 * s, 34 * s, Math.PI * 1.02, Math.PI * 2.05, false);
  ctx.lineTo(cx + 30 * s, bodyTop + 2 * s);
  ctx.lineTo(cx - 32 * s, bodyTop + 2 * s);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // visor
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.85;
  roundRect(ctx, cx - 22 * s, bodyTop - 6 * s, 40 * s, 12 * s, 6 * s);
  ctx.fill();
  ctx.globalAlpha = 1;
  // antenna
  ctx.strokeStyle = '#9aa4b2';
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.moveTo(cx - 6 * s, bodyTop - 28 * s);
  ctx.lineTo(cx - 6 * s, bodyTop - 44 * s);
  ctx.stroke();
  ctx.fillStyle = '#ff5a5a';
  ctx.beginPath();
  ctx.arc(cx - 6 * s, bodyTop - 46 * s, 4 * s, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// --- sprite textures --------------------------------------------------
function makeTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

function drawSlime(ctx, w, h) {
  const cx = w / 2, cy = h / 2;
  // wobbly green blob
  const g = ctx.createRadialGradient(cx, cy + 4, 6, cx, cy + 8, 46);
  g.addColorStop(0, '#b6ff7a');
  g.addColorStop(1, '#2f8a1f');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - 42, cy + 40);
  ctx.quadraticCurveTo(cx - 46, cy - 34, cx, cy - 40);
  ctx.quadraticCurveTo(cx + 46, cy - 34, cx + 42, cy + 40);
  ctx.quadraticCurveTo(cx, cy + 30, cx - 42, cy + 40);
  ctx.fill();
  // shine
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.ellipse(cx - 14, cy - 18, 7, 11, -0.4, 0, Math.PI * 2); ctx.fill();
  // eyes
  ctx.fillStyle = '#0d2a08';
  ctx.beginPath(); ctx.arc(cx - 13, cy - 2, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 13, cy - 2, 6, 0, Math.PI * 2); ctx.fill();
  // mouth
  ctx.strokeStyle = '#0d2a08'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy + 16, 10, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
}

function drawSkeleton(ctx, w, h) {
  const cx = w / 2, cy = h / 2;
  // skull
  ctx.fillStyle = '#eef0ea';
  ctx.strokeStyle = '#b9bcae';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy - 8, 30, Math.PI, 0);
  ctx.lineTo(cx + 22, cy + 20);
  ctx.lineTo(cx - 22, cy + 20);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // jaw
  ctx.fillStyle = '#dfe1d8';
  roundRect(ctx, cx - 16, cy + 18, 32, 12, 4);
  ctx.fill(); ctx.stroke();
  // eye sockets
  ctx.fillStyle = '#15130f';
  ctx.beginPath(); ctx.arc(cx - 12, cy - 6, 9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 12, cy - 6, 9, 0, Math.PI * 2); ctx.fill();
  // red glints
  ctx.fillStyle = '#ff4a4a';
  ctx.beginPath(); ctx.arc(cx - 12, cy - 5, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 12, cy - 5, 3, 0, Math.PI * 2); ctx.fill();
  // nose + teeth
  ctx.fillStyle = '#15130f';
  ctx.beginPath(); ctx.moveTo(cx, cy + 2); ctx.lineTo(cx - 4, cy + 10); ctx.lineTo(cx + 4, cy + 10); ctx.fill();
  ctx.strokeStyle = '#9a9c90'; ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(cx + i * 7, cy + 18); ctx.lineTo(cx + i * 7, cy + 30); ctx.stroke(); }
}

function drawZombie(ctx, w, h) {
  const cx = w / 2, cy = h / 2;
  // rotten green head
  const g = ctx.createRadialGradient(cx - 8, cy - 12, 6, cx, cy, 44);
  g.addColorStop(0, '#8fb46a');
  g.addColorStop(1, '#4a6b3a');
  ctx.fillStyle = g;
  ctx.strokeStyle = '#2f4423';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 34, 40, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  // stitches
  ctx.strokeStyle = '#2f4423'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx + 6, cy - 34); ctx.lineTo(cx + 2, cy + 30); ctx.stroke();
  for (let i = 0; i < 5; i++) { const yy = cy - 26 + i * 12; ctx.beginPath(); ctx.moveTo(cx - 1, yy); ctx.lineTo(cx + 9, yy); ctx.stroke(); }
  // eyes: one dead white, one dark socket
  ctx.fillStyle = '#f2f2e0';
  ctx.beginPath(); ctx.arc(cx - 13, cy - 6, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath(); ctx.arc(cx - 11, cy - 5, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 13, cy - 6, 6, 0, Math.PI * 2); ctx.fill();
  // gaping mouth with teeth + drool
  ctx.fillStyle = '#20130f';
  roundRect(ctx, cx - 14, cy + 12, 28, 12, 4);
  ctx.fill();
  ctx.fillStyle = '#d8d2a0';
  for (let i = -1; i <= 1; i++) ctx.fillRect(cx + i * 9 - 2, cy + 12, 4, 5);
  ctx.fillStyle = '#7fae5a';
  ctx.beginPath(); ctx.arc(cx + 4, cy + 26, 3, 0, Math.PI * 2); ctx.fill();
}

function drawBoss(ctx, w, h) {
  const cx = w / 2, cy = h / 2;
  const g = ctx.createRadialGradient(cx, cy - 10, 8, cx, cy, 60);
  g.addColorStop(0, '#ff8f6b');
  g.addColorStop(1, '#7a1010');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(cx, cy + 6, 54, 58, 0, 0, Math.PI * 2); ctx.fill();
  // crown of spikes
  ctx.fillStyle = '#3a0808';
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * 16, cy - 40);
    ctx.lineTo(cx + i * 16 + 6, cy - 70);
    ctx.lineTo(cx + i * 16 + 12, cy - 40);
    ctx.closePath();
    ctx.fill();
  }
  // eyes
  ctx.fillStyle = '#ffe14a';
  ctx.beginPath(); ctx.arc(cx - 18, cy - 6, 12, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 18, cy - 6, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.arc(cx - 18, cy - 6, 5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 18, cy - 6, 5, 0, Math.PI * 2); ctx.fill();
  // fangs
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(cx - 12, cy + 22); ctx.lineTo(cx - 6, cy + 40); ctx.lineTo(cx, cy + 22); ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx + 12, cy + 22); ctx.lineTo(cx + 6, cy + 40); ctx.lineTo(cx, cy + 22); ctx.fill();
}

function drawCoin(ctx, w, h) {
  const cx = w / 2, cy = h / 2;
  const g = ctx.createRadialGradient(cx - 6, cy - 6, 3, cx, cy, 26);
  g.addColorStop(0, '#fff3b0');
  g.addColorStop(1, '#d99a1a');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, 26, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b5790f'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#b5790f';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('★', cx, cy + 1);
}

// Chest palettes keyed by reward type: coins=yellow, heal=red, weapon=blue.
const CHEST_PALETTES = {
  coins: { light: '#ffd24a', dark: '#c98a1a', edge: '#8a5c0a', band: '#fff0b0', bandDark: '#b8860b', lock: '#fff6c0' },
  heal: { light: '#ff6b6b', dark: '#a01f1f', edge: '#5e1414', band: '#ffd0d0', bandDark: '#c23a3a', lock: '#ffe6e6' },
  weapon: { light: '#5aa8ff', dark: '#1f4f9a', edge: '#123a6e', band: '#cfe6ff', bandDark: '#2f74c0', lock: '#e6f2ff' },
};

function drawChest(ctx, w, h, pal) {
  const cx = w / 2;
  const bodyTop = h * 0.42, bodyBot = h * 0.86;
  const left = w * 0.16, right = w * 0.84;
  // body
  const body = ctx.createLinearGradient(0, bodyTop, 0, bodyBot);
  body.addColorStop(0, pal.light);
  body.addColorStop(1, pal.dark);
  ctx.fillStyle = body;
  ctx.strokeStyle = pal.edge;
  ctx.lineWidth = 3;
  roundRect(ctx, left, bodyTop, right - left, bodyBot - bodyTop, 4);
  ctx.fill(); ctx.stroke();
  // domed lid
  const lid = ctx.createLinearGradient(0, h * 0.16, 0, bodyTop);
  lid.addColorStop(0, pal.light);
  lid.addColorStop(1, pal.dark);
  ctx.fillStyle = lid;
  ctx.beginPath();
  ctx.moveTo(left, bodyTop);
  ctx.lineTo(left, h * 0.32);
  ctx.quadraticCurveTo(cx, h * 0.1, right, h * 0.32);
  ctx.lineTo(right, bodyTop);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // metal bands
  ctx.fillStyle = pal.band;
  ctx.strokeStyle = pal.bandDark;
  ctx.lineWidth = 2;
  for (const bx of [left + (right - left) * 0.16, right - (right - left) * 0.16 - 6]) {
    ctx.fillRect(bx, h * 0.2, 6, bodyBot - h * 0.2);
    ctx.strokeRect(bx, h * 0.2, 6, bodyBot - h * 0.2);
  }
  ctx.fillRect(left, bodyTop - 4, right - left, 8);
  ctx.strokeRect(left, bodyTop - 4, right - left, 8);
  // lock
  ctx.fillStyle = pal.lock;
  roundRect(ctx, cx - 8, bodyTop - 2, 16, 18, 3);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = pal.bandDark;
  ctx.beginPath(); ctx.arc(cx, bodyTop + 8, 3, 0, Math.PI * 2); ctx.fill();
}

function drawRocket(ctx, w, h) {
  const cx = w / 2, cy = h / 2;
  ctx.fillStyle = '#ffcf3f';
  ctx.beginPath(); ctx.ellipse(cx, cy, 10, 20, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff6a2a';
  ctx.beginPath(); ctx.ellipse(cx, cy + 14, 7, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(cx, cy - 8, 5, 0, Math.PI * 2); ctx.fill();
}

function drawBone(ctx, w, h) {
  const cx = w / 2, cy = h / 2;
  ctx.strokeStyle = '#cfd2c4';
  ctx.fillStyle = '#eef0e6';
  ctx.lineWidth = 2;
  // shaft
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#eef0e6';
  ctx.beginPath(); ctx.moveTo(cx, cy - 10); ctx.lineTo(cx, cy + 10); ctx.stroke();
  // knobs
  for (const yy of [cy - 12, cy + 12]) {
    ctx.beginPath(); ctx.arc(cx - 5, yy, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 5, yy, 6, 0, Math.PI * 2); ctx.fill();
  }
}

function drawSpark(ctx, w, h) {
  const cx = w / 2, cy = h / 2;
  const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, w / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.8)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, w / 2, 0, Math.PI * 2); ctx.fill();
}

function drawFeather(ctx, w, h) {
  ctx.translate(w / 2, h / 2);
  const plume = () => {
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.44);
    ctx.quadraticCurveTo(w * 0.24, -h * 0.05, 0, h * 0.44);
    ctx.quadraticCurveTo(-w * 0.24, -h * 0.05, 0, -h * 0.44);
    ctx.closePath();
  };
  // light body (tinted per-particle at spawn); kept pale so tint reads true
  ctx.fillStyle = '#fff6e6';
  plume();
  ctx.fill();

  // singed, charred bottom tip (baked-in brown so it survives tinting)
  ctx.save();
  plume();
  ctx.clip();
  const burn = ctx.createLinearGradient(0, h * 0.02, 0, h * 0.44);
  burn.addColorStop(0, 'rgba(60,36,18,0)');
  burn.addColorStop(0.6, 'rgba(74,44,22,0.55)');
  burn.addColorStop(1, 'rgba(26,15,8,0.95)');
  ctx.fillStyle = burn;
  ctx.fillRect(-w / 2, h * 0.02, w, h * 0.5);
  ctx.restore();

  // scorched brown edge
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#4a2c16';
  ctx.lineWidth = 2.5;
  plume();
  ctx.stroke();

  // spine + barbs
  ctx.strokeStyle = '#7a5630';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -h * 0.44);
  ctx.lineTo(0, h * 0.44);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#9a7b4c';
  for (let i = -3; i <= 3; i++) {
    const y = i * h * 0.1;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w * 0.15, y + h * 0.05); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(-w * 0.15, y + h * 0.05); ctx.stroke();
  }
}

// A soft blood droplet (for the spray particles).
function drawBlood(ctx, w, h) {
  const cx = w / 2, cy = h / 2;
  const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, w / 2);
  g.addColorStop(0, '#e81c1c');
  g.addColorStop(0.55, '#a50d0d');
  g.addColorStop(1, 'rgba(110,8,8,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, w / 2, 0, Math.PI * 2); ctx.fill();
}

// A flat blood splat: an irregular central pool ringed by flung droplets. Used
// for the lingering ground decals. Deterministic so the one texture is stable;
// variety comes from per-pool scale/mirror at spawn.
function drawBloodSplat(ctx, w, h) {
  const cx = w / 2, cy = h / 2;
  ctx.fillStyle = '#8f0c0c';
  ctx.beginPath();
  const R = w * 0.26;
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const r = R * (0.72 + 0.5 * Math.abs(Math.sin(i * 1.7)));
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath(); ctx.fill();
  // flung satellite droplets
  ctx.fillStyle = '#a51010';
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.4;
    const d = w * 0.30 + (i % 3) * w * 0.06;
    const rr = w * 0.028 + (i % 4) * w * 0.012;
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rr, 0, Math.PI * 2); ctx.fill();
  }
}

// Built after THREE loads.
const TEX = {};
function buildTextures() {
  TEX.chickenP1 = makeTexture(200, 260, (c) => drawChicken(c, 100, 250, 0.86, '#4aa3ff'));
  TEX.chickenP2 = makeTexture(200, 260, (c) => drawChicken(c, 100, 250, 0.86, '#ff8a3d'));
  TEX.bone = makeTexture(48, 64, drawBone); // skeleton projectile
  TEX.slime = makeTexture(128, 128, drawSlime);
  TEX.skeleton = makeTexture(128, 128, drawSkeleton);
  TEX.zombie = makeTexture(128, 128, drawZombie);
  TEX.boss = makeTexture(160, 160, drawBoss);
  TEX.coin = makeTexture(64, 64, drawCoin);
  TEX.chestCoin = makeTexture(96, 96, (c, w, h) => drawChest(c, w, h, CHEST_PALETTES.coins));
  TEX.chestHeal = makeTexture(96, 96, (c, w, h) => drawChest(c, w, h, CHEST_PALETTES.heal));
  TEX.chestWeapon = makeTexture(96, 96, (c, w, h) => drawChest(c, w, h, CHEST_PALETTES.weapon));
  TEX.rocket = makeTexture(48, 64, drawRocket);
  TEX.spark = makeTexture(32, 32, drawSpark); // soft dot for particles
  TEX.feather = makeTexture(48, 64, drawFeather); // for the nuke explosion
  TEX.blood = makeTexture(32, 32, drawBlood); // spray droplet
  TEX.bloodSplat = makeTexture(96, 96, drawBloodSplat); // ground pool decal
  // chopped-in-half chicken halves (for the swinging-axe death)
  TEX.chopTopP1 = makeChickenHalf('#4aa3ff', true);
  TEX.chopBotP1 = makeChickenHalf('#4aa3ff', false);
  TEX.chopTopP2 = makeChickenHalf('#ff8a3d', true);
  TEX.chopBotP2 = makeChickenHalf('#ff8a3d', false);
}

// Draws the chicken, then erases one half and paints a bloody cut edge.
function makeChickenHalf(accent, keepTop) {
  return makeTexture(200, 260, (ctx, w, h) => {
    drawChicken(ctx, 100, 250, 0.86, accent);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    if (keepTop) ctx.fillRect(0, h / 2, w, h / 2);
    else ctx.fillRect(0, 0, w, h / 2);
    ctx.globalCompositeOperation = 'source-over';
    // bloody cut edge along the slice
    const cutY = keepTop ? h / 2 - 7 : h / 2;
    ctx.fillStyle = '#8f0c0c';
    ctx.fillRect(w * 0.30, cutY, w * 0.40, 7);
    ctx.fillStyle = '#c41818'; // brighter inner smear
    ctx.fillRect(w * 0.33, cutY + 1, w * 0.34, 3);
    // a few drips hanging off the cut
    ctx.fillStyle = '#a51010';
    for (const dx of [0.36, 0.5, 0.63]) {
      const dripY = keepTop ? cutY - 8 : cutY + 7;
      ctx.beginPath(); ctx.arc(w * dx, dripY, 3, 0, Math.PI * 2); ctx.fill();
    }
  });
}

function spriteFrom(tex, wWorld, hWorld) {
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const s = new THREE.Sprite(mat);
  s.scale.set(wWorld, hWorld, 1);
  return s;
}

// ═══════════════════════════════════════════════════════════════════════
// 3D character models — built from primitives (code-generated, no assets).
// Each faces +Z; the render loop rotates the group to face movement/target.
// ═══════════════════════════════════════════════════════════════════════
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.7, metalness: o.metal ?? 0.05, emissive: o.emissive ?? 0x000000, emissiveIntensity: o.ei ?? 1 });
function castShadows(group) { group.traverse((n) => { if (n.isMesh) n.castShadow = true; }); return group; }

function chickenModel(accent) {
  const g = new THREE.Group();
  const cream = mat(0xfaf4e8), silver = mat(0x9aa6bd, { metal: 0.65, rough: 0.3 });
  const acc = mat(accent, { metal: 0.4, rough: 0.4, emissive: accent, ei: 0.25 });
  const beakMat = mat(0xffb02e), red = mat(0xe23b3b, { emissive: 0x330000, ei: 0.25 });
  const green = mat(0x4a6b3a);

  // plump rounded body
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.52, 18, 18), cream);
  body.scale.set(1.05, 0.92, 0.95); body.position.y = 0.8; g.add(body);

  // tail feathers fanning up at the back
  for (let i = -1; i <= 1; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.5, 6), cream);
    f.position.set(i * 0.14, 0.98, -0.42);
    f.rotation.set(-1.05, 0, i * 0.28);
    g.add(f);
  }

  // distinct head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 16), cream);
  head.position.set(0, 1.4, 0.06); g.add(head);
  // comb (three red combs on top)
  for (let i = -1; i <= 1; i++) {
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), red);
    c.position.set(i * 0.09, 1.64, 0.14); g.add(c);
  }
  // wattle under the beak
  const wattle = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), red);
  wattle.scale.set(1, 1.4, 0.6); wattle.position.set(0, 1.29, 0.32); g.add(wattle);
  // short beak
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 4), beakMat);
  beak.rotation.x = Math.PI / 2; beak.position.set(0, 1.4, 0.36); g.add(beak);
  // eyes
  const eyeMat = mat(0x111111);
  for (const dx of [-0.12, 0.12]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
    e.position.set(dx, 1.47, 0.27); g.add(e);
  }
  // smaller sci-fi helmet (comb still shows), visor + antenna
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.31, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2.4), silver);
  helm.position.set(0, 1.48, 0.04); g.add(helm);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.11, 0.14), acc);
  visor.position.set(0, 1.47, 0.26); g.add(visor);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.26, 6), silver);
  ant.position.set(-0.08, 1.88, 0); g.add(ant);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), mat(0xff5a5a, { emissive: 0xff2a2a, ei: 0.6 }));
  bulb.position.set(-0.08, 2.03, 0); g.add(bulb);

  // wings (flap)
  const wings = [];
  for (const dx of [-0.5, 0.5]) {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), cream);
    wing.scale.set(0.4, 1.0, 0.7); wing.position.set(dx, 0.82, 0.02);
    g.add(wing); wings.push(wing);
  }

  // legs — hip-pivoted with a 3-toed foot (walk)
  const legs = [];
  for (const dx of [-0.15, 0.15]) {
    const hip = new THREE.Group(); hip.position.set(dx, 0.42, 0);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 6), beakMat);
    shin.position.y = -0.17; hip.add(shin);
    const foot = new THREE.Group(); foot.position.y = -0.34;
    for (const a of [-0.5, 0, 0.5]) {
      const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.02, 0.2, 5), beakMat);
      toe.rotation.x = Math.PI / 2; toe.rotation.y = a; toe.position.set(Math.sin(a) * 0.05, 0, 0.08); foot.add(toe);
    }
    hip.add(foot); g.add(hip); legs.push(hip);
  }

  // bazooka
  const baz = new THREE.Group();
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.0, 10), green);
  tube.rotation.x = Math.PI / 2; baz.add(tube);
  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.16, 10), mat(0x26331f));
  muzzle.rotation.x = Math.PI / 2; muzzle.position.z = 0.56; baz.add(muzzle);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 10), mat(0xff6a2a));
  tip.rotation.x = Math.PI / 2; tip.position.z = 0.78; baz.add(tip);
  baz.position.set(0.42, 0.9, 0.15); baz.rotation.set(-0.18, 0.12, 0); g.add(baz);

  g.userData = { legs, wings, body };
  return castShadows(g);
}

// A round, fluffy baby-bird companion. `bodyColor` distinguishes the pet type
// (chick/sparrow/owl/…); an accent tuft on top matches its owner. Faces +Z; the
// render loop spins it toward its target.
function petModel(accent, bodyColor = 0xffe27a) {
  const g = new THREE.Group();
  const yellow = mat(bodyColor, { rough: 0.6 });
  const beakMat = mat(0xffb02e);
  const acc = mat(accent, { emissive: accent, ei: 0.4 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 14), yellow);
  body.position.y = 0.5; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 14), yellow);
  head.position.set(0, 0.86, 0.05); g.add(head);

  const eyeMat = mat(0x111111);
  for (const dx of [-0.08, 0.08]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), eyeMat);
    e.position.set(dx, 0.9, 0.2); g.add(e);
  }
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 4), beakMat);
  beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.84, 0.26); g.add(beak);

  // stubby flapping wings
  const wings = [];
  for (const dx of [-0.3, 0.3]) {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), yellow);
    wing.scale.set(0.4, 0.9, 0.6); wing.position.set(dx, 0.5, 0);
    g.add(wing); wings.push(wing);
  }
  // accent tuft (matches the owner's colour)
  const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), acc);
  tuft.position.set(0, 1.06, 0.04); g.add(tuft);
  // dangling feet
  for (const dx of [-0.1, 0.1]) {
    const foot = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 5), beakMat);
    foot.rotation.x = Math.PI / 2; foot.position.set(dx, 0.2, 0.06); g.add(foot);
  }
  g.userData = { wings, body };
  return castShadows(g);
}

function slimeModel() {
  const g = new THREE.Group();
  const green = mat(0x3fae2a, { rough: 0.35, metal: 0.1 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.6, 16, 14), green);
  body.scale.set(1, 0.8, 1); body.position.y = 0.5; g.add(body);
  const eye = mat(0x0d2a08);
  for (const dx of [-0.22, 0.22]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), eye);
    e.position.set(dx, 0.55, 0.48); g.add(e);
  }
  g.userData = { body };
  return castShadows(g);
}

function skeletonModel() {
  const g = new THREE.Group();
  const bone = mat(0xeef0ea, { rough: 0.85 });
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 14), bone);
  skull.position.y = 1.28; g.add(skull);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.15, 0.3), bone);
  jaw.position.set(0, 1.06, 0.04); g.add(jaw);
  const dark = mat(0x15130f);
  for (const dx of [-0.12, 0.12]) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), dark);
    s.position.set(dx, 1.31, 0.25); g.add(s);
  }
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.6, 6), bone);
  spine.position.y = 0.78; g.add(spine);
  for (const yy of [0.62, 0.82, 1.0]) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.03, 6, 14), bone);
    rib.rotation.x = Math.PI / 2; rib.position.y = yy; rib.scale.set(1, 0.6, 1); g.add(rib);
  }
  // arms
  for (const dx of [-0.24, 0.24]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 6), bone);
    arm.position.set(dx, 0.85, 0); arm.rotation.z = dx > 0 ? 0.25 : -0.25; g.add(arm);
  }
  // legs — hip-pivoted (walk)
  const legs = [];
  for (const dx of [-0.13, 0.13]) {
    const hip = new THREE.Group(); hip.position.set(dx, 0.48, 0);
    const legBone = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.44, 6), bone);
    legBone.position.y = -0.22; hip.add(legBone);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.06, 0.24), bone);
    foot.position.set(0, -0.45, 0.05); hip.add(foot);
    g.add(hip); legs.push(hip);
  }
  g.userData = { legs };
  return castShadows(g);
}

function zombieModel() {
  const g = new THREE.Group();
  const skin = mat(0x6f9a4a, { rough: 0.75 });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.72, 0.34), skin);
  torso.position.y = 0.82; g.add(torso);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), skin);
  head.position.y = 1.38; g.add(head);
  // shoulder-pivoted arms reaching forward (bob)
  const arms = [];
  for (const dx of [-0.36, 0.36]) {
    const sh = new THREE.Group(); sh.position.set(dx, 1.05, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.6), skin);
    arm.position.set(0, 0, 0.3); sh.add(arm);
    sh.rotation.x = -1.3; // reach out front
    g.add(sh); arms.push(sh);
  }
  // hip-pivoted legs (shuffle)
  const legs = [];
  for (const dx of [-0.16, 0.16]) {
    const hip = new THREE.Group(); hip.position.set(dx, 0.52, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.5, 0.22), skin);
    leg.position.y = -0.25; hip.add(leg);
    g.add(hip); legs.push(hip);
  }
  const eye = mat(0xf2f2e0, { emissive: 0x222222, ei: 0.5 });
  for (const dx of [-0.1, 0.1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), eye);
    e.position.set(dx, 1.42, 0.21); g.add(e);
  }
  g.userData = { arms, legs };
  return castShadows(g);
}

function bossModel() {
  const g = new THREE.Group();
  const red = mat(0x9a1a1a, { rough: 0.5, emissive: 0x330000, ei: 0.4 });
  const core = new THREE.Group(); core.position.y = 1.6; g.add(core);
  const body = new THREE.Mesh(new THREE.SphereGeometry(1.5, 20, 18), red);
  core.add(body);
  const spike = mat(0x3a0808);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const s = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 6), spike);
    s.position.set(Math.cos(a) * 1.1, 1.3, Math.sin(a) * 1.1); core.add(s);
  }
  const eye = mat(0xffe14a, { emissive: 0xaa8800, ei: 0.7 });
  for (const dx of [-0.5, 0.5]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 12), eye);
    e.position.set(dx, 0.3, 1.32); core.add(e);
  }
  const fang = mat(0xffffff);
  for (const dx of [-0.25, 0.25]) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.4, 6), fang);
    f.rotation.x = Math.PI; f.position.set(dx, -0.7, 1.35); core.add(f);
  }
  g.userData = { core };
  return castShadows(g);
}

function monsterModel(m) {
  if (m.isBoss) return bossModel();
  if (m.type === 'skeleton') return skeletonModel();
  if (m.type === 'zombie') return zombieModel();
  return slimeModel();
}

function rocketModel(element) {
  const g = new THREE.Group();
  const col = element === 'fire' ? 0xff7a2a : element === 'ice' ? 0x8fd8ff : 0xffcf3f;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.4, 8), mat(col, { emissive: col, ei: 0.4 }));
  body.rotation.x = Math.PI / 2; g.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.26, 8), mat(0xff5a2a, { emissive: 0x882200, ei: 0.4 }));
  nose.rotation.x = Math.PI / 2; nose.position.z = 0.32; g.add(nose);
  for (let i = 0; i < 3; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.14), mat(0xcccccc));
    const a = (i / 3) * Math.PI * 2;
    fin.position.set(Math.cos(a) * 0.12, Math.sin(a) * 0.12, -0.18);
    fin.rotation.z = a; g.add(fin);
  }
  return g;
}

function boneModel() {
  const g = new THREE.Group();
  const b = mat(0xeef0e6, { rough: 0.85 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 6), b); g.add(shaft);
  for (const yy of [-0.22, 0.22]) for (const dx of [-0.07, 0.07]) {
    const k = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), b);
    k.position.set(dx, yy, 0); g.add(k);
  }
  return g;
}

function chestModel(rewardType) {
  const pal = rewardType === 'heal' ? CHEST_PALETTES.heal : rewardType === 'weapon' ? CHEST_PALETTES.weapon : CHEST_PALETTES.coins;
  const g = new THREE.Group();
  const bodyMat = mat(parseInt(pal.dark.slice(1), 16), { rough: 0.5, metal: 0.2 });
  const lidMat = mat(parseInt(pal.light.slice(1), 16), { rough: 0.45, metal: 0.25 });
  const band = mat(parseInt(pal.band.slice(1), 16), { metal: 0.6, rough: 0.3 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.65), bodyMat);
  base.position.y = 0.3; g.add(base);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.325, 0.325, 0.9, 16, 1, false, 0, Math.PI), lidMat);
  lid.rotation.z = Math.PI / 2; lid.rotation.y = Math.PI / 2; lid.position.y = 0.58; g.add(lid);
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.06), band);
  lock.position.set(0, 0.42, 0.34); g.add(lock);
  return castShadows(g);
}

function coinModel() {
  const g = new THREE.Group();
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 16), mat(0xffcf3f, { metal: 0.7, rough: 0.25, emissive: 0x553300, ei: 0.3 }));
  c.rotation.x = Math.PI / 2; g.add(c);
  return g;
}

// ═══════════════════════════════════════════════════════════════════════
// Three.js scene
// ═══════════════════════════════════════════════════════════════════════
let renderer, scene, cameras, staticGroup, entityGroup;

function initThree() {
  renderer = new THREE.WebGLRenderer({ canvas: sceneCanvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setScissorTest(true);
  // horror grade: crushed exposure, filmic tone mapping, soft shadows
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a1030);
  scene.fog = new THREE.Fog(0x0a1030, 34, 95);

  // bright, friendly key + fill + sky
  const hemi = new THREE.HemisphereLight(0xbfd4ff, 0x181c26, 0.6);
  scene.add(hemi);
  const ambient = new THREE.AmbientLight(0x404a66, 0.35);
  scene.add(ambient);
  const dir = new THREE.DirectionalLight(0xfff2e0, 1.7);
  dir.position.set(16, 30, 12);
  dir.castShadow = true;
  dir.shadow.mapSize.set(2048, 2048);
  dir.shadow.bias = -0.0004;
  const sc = dir.shadow.camera;
  sc.left = -60; sc.right = 60; sc.top = 60; sc.bottom = -60; sc.near = 1; sc.far = 140;
  scene.add(dir);

  staticGroup = new THREE.Group();
  entityGroup = new THREE.Group();
  scene.add(staticGroup, entityGroup);

  cameras = [makeCamera(), makeCamera()];
  resize();
  window.addEventListener('resize', resize);
}

function makeCamera() {
  return new THREE.PerspectiveCamera(60, 1, 0.1, 500);
}

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
}

// Recursively free geometry/materials. Sprites share a module-level geometry
// and shared textures, so only their material is disposed.
function disposeObj(obj) {
  obj.traverse((n) => {
    if (n.isSprite) { n.material?.dispose?.(); return; }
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
// World builders
// ═══════════════════════════════════════════════════════════════════════
function buildArena() {
  clearGroup(staticGroup);
  const r = CONFIG.wave.arenaRadius;
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(r + 3, 48),
    new THREE.MeshStandardMaterial({ color: 0x1b2547, metalness: 0.2, roughness: 0.85 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  staticGroup.add(floor);

  // glowing rim
  const rim = new THREE.Mesh(
    new THREE.RingGeometry(r + 2.4, r + 3, 64),
    new THREE.MeshBasicMaterial({ color: 0x4aa3ff, side: THREE.DoubleSide })
  );
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.02;
  staticGroup.add(rim);

  // grid lines for depth cue
  const grid = new THREE.GridHelper(r * 2, 22, 0x2f4a86, 0x22345e);
  grid.position.y = 0.01;
  staticGroup.add(grid);

  // maze walls
  if (game.maze) {
    const h = CONFIG.maze.wallHeight;
    game.maze.walls.forEach((w) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w.w, h, w.d),
        new THREE.MeshStandardMaterial({ color: 0x6b7594, emissive: 0x161b28, metalness: 0.1, roughness: 0.95 })
      );
      mesh.position.set(w.x, h / 2, w.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      staticGroup.add(mesh);
    });
  }
}

// Live meshes rebuilt per course and animated each frame.
let hazardMeshes = { platforms: [], axes: [] };

function buildParkour(course) {
  clearGroup(staticGroup);
  hazardMeshes = { platforms: [], axes: [] };
  const thickness = 0.6;
  course.platforms.forEach((p) => {
    const color = p.goal ? 0x2fbf5f : p.moving ? 0xe0a52a : 0x3a4e86;
    const emissive = p.goal ? 0x0f5f2a : p.moving ? 0x4a3208 : 0x0a1636;
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(p.size, thickness, p.size),
      new THREE.MeshStandardMaterial({ color, emissive, metalness: 0.3, roughness: 0.7 })
    );
    box.position.set(p.x, p.y - thickness / 2, p.z);
    box.castShadow = true;
    box.receiveShadow = true;
    staticGroup.add(box);
    if (p.moving) hazardMeshes.platforms.push({ mesh: box, platform: p, thickness });
  });

  // swinging axes — a wooden handle with a real steel double-bit blade
  (course.axes || []).forEach((a) => {
    const pivotY = a.y + a.pivotHeight;
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.85 });
    const steel = new THREE.MeshStandardMaterial({ color: 0xc2c8d2, metalness: 0.85, roughness: 0.25 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x2a2f3e, metalness: 0.5, roughness: 0.5 });
    // handle (pivot -> head)
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, a.length, 8), wood);
    // pivot mount
    const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.4, 12), dark);
    mount.rotation.z = Math.PI / 2; mount.position.set(a.x, pivotY, a.z); staticGroup.add(mount);
    // axe head: metal eye/collar + two crescent bit-blades
    const headGroup = new THREE.Group();
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.34, 12), dark);
    collar.rotation.z = Math.PI / 2; headGroup.add(collar);
    const shape = new THREE.Shape();
    shape.moveTo(0.05, 0.16);
    shape.quadraticCurveTo(0.5, 0.42, 0.72, 0);
    shape.quadraticCurveTo(0.5, -0.42, 0.05, -0.16);
    shape.closePath();
    const bladeGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 });
    bladeGeo.translate(0, 0, -0.06);
    for (const sign of [1, -1]) {
      const blade = new THREE.Mesh(bladeGeo, steel);
      blade.scale.x = sign; blade.castShadow = true;
      headGroup.add(blade);
    }
    staticGroup.add(handle, headGroup);
    hazardMeshes.axes.push({ handle, headGroup, hazard: a, pivotY });
  });
}

// Copy the sim-authoritative positions onto their meshes each frame.
function updateParkourHazards() {
  hazardMeshes.platforms.forEach(({ mesh, platform }) => {
    mesh.position.x = platform.x; // slide with the sim
  });
  hazardMeshes.axes.forEach(({ handle, headGroup, hazard, pivotY }) => {
    // handle spans pivot -> head; place at midpoint, rotate to match the swing
    handle.position.set((hazard.x + hazard.hx) / 2, (pivotY + hazard.hy) / 2, hazard.z);
    handle.rotation.z = hazard.angle || 0;
    // head sits at the handle's end, blades aligned with the swing
    headGroup.position.set(hazard.hx, hazard.hy, hazard.hz);
    headGroup.rotation.z = hazard.angle || 0;
  });
}

// ═══════════════════════════════════════════════════════════════════════
// Entity sprite management
// ═══════════════════════════════════════════════════════════════════════
const playerSprites = new Map(); // id -> {sprite, ring}
const petSprites = new Map(); // id -> pet model
const monsterSprites = new Map(); // id -> sprite
const projectileSprites = new Map(); // id -> sprite
const enemyProjSprites = new Map(); // id -> sprite (skeleton bones)
const chestSprites = new Map(); // id -> sprite
let coinFx = []; // {sprite, life}

function resetSprites() {
  clearGroup(entityGroup);
  playerSprites.clear();
  petSprites.clear();
  monsterSprites.clear();
  projectileSprites.clear();
  enemyProjSprites.clear();
  chestSprites.clear();
  coinFx = [];
  particles = [];
  chopFx = [];
  bloodPools = []; // meshes are freed by clearGroup(entityGroup) above
}

function buildPlayerSprites() {
  game.players.forEach((p) => {
    const accent = p.controls === 'wasd' ? 0x4aa3ff : 0xff8a3d;
    const model = chickenModel(accent);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.75, 24),
      new THREE.MeshBasicMaterial({ color: accent, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    entityGroup.add(model, ring);
    playerSprites.set(p.id, { model, ring });
  });
}

function nearestPlayerTo(x, z) {
  let best = Infinity, found = null;
  for (const pl of game.players) {
    if (!pl.alive) continue;
    const d = (pl.x - x) ** 2 + (pl.z - z) ** 2;
    if (d < best) { best = d; found = pl; }
  }
  return found;
}

function syncEntitySprites(dt = 0) {
  // players — the 3D chicken faces its heading, walks when moving
  game.players.forEach((p) => {
    const rec = playerSprites.get(p.id);
    if (!rec) return;
    // "become 2D" on a chop: hide the 3D model briefly so only the flat
    // 2D chicken halves are visible.
    if (p._flatten > 0) p._flatten = Math.max(0, p._flatten - dt);
    const flat = (p._flatten ?? 0) > 0;
    rec.model.visible = p.alive && !flat;
    rec.ring.visible = p.alive && !flat;
    const moved = Math.hypot(p.x - (rec.px ?? p.x), p.z - (rec.pz ?? p.z)) > 0.004;
    rec.px = p.x; rec.pz = p.z;
    rec.phase = (rec.phase ?? 0) + dt * (moved ? 12 : 3);
    const ud = rec.model.userData;
    const swing = moved ? Math.sin(rec.phase) * 0.6 : 0;
    if (ud.legs) { ud.legs[0].rotation.x = swing; ud.legs[1].rotation.x = -swing; }
    if (ud.wings) {
      const flap = (moved ? 0.5 : 0.18) * Math.sin(rec.phase * (moved ? 1 : 0.8));
      ud.wings[0].rotation.z = 0.25 - flap; ud.wings[1].rotation.z = -0.25 + flap;
    }
    const hop = moved ? Math.abs(Math.sin(rec.phase)) * 0.07 : Math.sin(rec.phase) * 0.02;
    rec.model.position.set(p.x, p.y + hop, p.z);
    rec.model.rotation.y = p.yaw;
    rec.ring.position.set(p.x, p.y + 0.03, p.z);
  });
  // pets — hovering baby chicks trailing their owner, aiming at their target
  const seenPet = new Set();
  (game.pets || []).forEach((pet) => {
    seenPet.add(pet.id);
    let s = petSprites.get(pet.id);
    if (!s) {
      const owner = game.players.find((p) => p.id === pet.ownerId);
      const accent = owner && owner.controls === 'arrows' ? 0xff8a3d : 0x4aa3ff;
      const spec = (CONFIG.pet.types || []).find((t) => t.id === pet.type);
      s = petModel(accent, spec ? spec.body : 0xffe27a);
      entityGroup.add(s);
      petSprites.set(pet.id, s);
    }
    const ph = animT * 4 + pet.id;
    const hover = 0.35 + Math.sin(ph) * 0.08; // gentle bob
    const ud = s.userData || {};
    if (ud.wings) {
      const flap = 0.4 + Math.abs(Math.sin(ph * 2)) * 0.5;
      ud.wings[0].rotation.z = flap; ud.wings[1].rotation.z = -flap;
    }
    s.position.set(pet.x, pet.y + hover, pet.z);
    s.rotation.y = pet.yaw;
  });
  for (const [id, s] of petSprites) {
    if (!seenPet.has(id)) { entityGroup.remove(s); disposeObj(s); petSprites.delete(id); }
  }
  // monsters
  const seenM = new Set();
  game.monsters.forEach((m) => {
    if (!m.alive) return;
    seenM.add(m.id);
    let s = monsterSprites.get(m.id);
    if (!s) {
      s = monsterModel(m);
      entityGroup.add(s);
      monsterSprites.set(m.id, s);
    }
    const scl = m.scale ?? 1;
    const ph = animT * 5 + m.id; // per-monster phase
    const ud = s.userData || {};
    let yLift = 0;
    if (m.isBoss) {
      if (ud.core) ud.core.scale.setScalar(1 + Math.sin(animT * 2) * 0.05); // menacing pulse
      yLift = Math.sin(animT * 1.5) * 0.15;
      s.scale.setScalar(scl);
    } else if (m.type === 'slime') {
      if (ud.body) ud.body.scale.set(1, 0.8 + Math.sin(ph) * 0.2, 1); // squash & stretch
      yLift = Math.abs(Math.sin(ph)) * 0.12; // hop
      s.scale.setScalar(scl);
    } else if (m.type === 'skeleton') {
      const sw = Math.sin(ph) * 0.5;
      if (ud.legs) { ud.legs[0].rotation.x = sw; ud.legs[1].rotation.x = -sw; }
      yLift = Math.abs(Math.sin(ph)) * 0.04;
      s.scale.setScalar(scl);
    } else if (m.type === 'zombie') {
      const sw = Math.sin(ph) * 0.35;
      if (ud.legs) { ud.legs[0].rotation.x = sw; ud.legs[1].rotation.x = -sw; }
      if (ud.arms) { ud.arms[0].rotation.x = -1.3 + Math.sin(ph) * 0.2; ud.arms[1].rotation.x = -1.3 - Math.sin(ph) * 0.2; }
      s.scale.setScalar(scl);
    } else {
      s.scale.setScalar(scl);
    }
    s.position.set(m.x, m.y + yLift, m.z);
    const tgt = nearestPlayerTo(m.x, m.z);
    const face = tgt ? Math.atan2(tgt.x - m.x, tgt.z - m.z) : 0;
    s.rotation.set(0, face, m.type === 'zombie' ? Math.sin(ph * 0.6) * 0.12 : 0); // zombie lurch
    // status flecks (models don't tint, so convey burn/chill with particles)
    if (m.burnT > 0 && Math.random() < 0.4) {
      spawnBurst(m.x, m.y + 1, m.z, { count: 1, color: 0xff6a2a, speed: 1.5, life: 0.4, size: 0.3, up: 2.5, grav: -2 });
    } else if (m.slowT > 0 && Math.random() < 0.3) {
      spawnBurst(m.x, m.y + 0.9, m.z, { count: 1, color: 0x9fd8ff, speed: 1, life: 0.5, size: 0.25, up: 1.5, grav: -1 });
    }
  });
  for (const [id, s] of monsterSprites) {
    if (!seenM.has(id)) { entityGroup.remove(s); disposeObj(s); monsterSprites.delete(id); }
  }
  // player rockets — oriented along their flight
  const seenP = new Set();
  game.projectiles.forEach((p) => {
    if (!p.alive) return;
    seenP.add(p.id);
    let s = projectileSprites.get(p.id);
    if (!s) {
      s = rocketModel(p.element);
      if (p.fromPet) s.scale.setScalar(0.55); // a little peck, not a rocket
      entityGroup.add(s);
      projectileSprites.set(p.id, s);
      const flash = p.element === 'ice' ? 0x8fd8ff : 0xffd24a;
      spawnBurst(p.x, p.y, p.z, { count: 5, color: flash, speed: 3, life: 0.18, size: 0.35, up: 1, grav: 3 });
    }
    s.position.set(p.x, p.y, p.z);
    s.rotation.y = Math.atan2(p.dx, p.dz);
  });
  for (const [id, s] of projectileSprites) {
    if (!seenP.has(id)) { entityGroup.remove(s); disposeObj(s); projectileSprites.delete(id); }
  }
  // skeleton bones — tumbling
  const seenE = new Set();
  (game.enemyProjectiles || []).forEach((p) => {
    if (!p.alive) return;
    seenE.add(p.id);
    let s = enemyProjSprites.get(p.id);
    if (!s) { s = boneModel(); entityGroup.add(s); enemyProjSprites.set(p.id, s); }
    s.position.set(p.x, p.y, p.z);
    s.rotation.x += 0.5; s.rotation.y += 0.3;
  });
  for (const [id, s] of enemyProjSprites) {
    if (!seenE.has(id)) { entityGroup.remove(s); disposeObj(s); enemyProjSprites.delete(id); }
  }
  // chests — bob + slow spin while unopened; drop once looted
  game.chests.forEach((chest) => {
    let s = chestSprites.get(chest.id);
    if (chest.opened) {
      if (s) { entityGroup.remove(s); disposeObj(s); chestSprites.delete(chest.id); }
      return;
    }
    if (!s) {
      s = chestModel(chest.reward.type);
      entityGroup.add(s);
      chestSprites.set(chest.id, s);
    }
    s.position.set(chest.x, 0.15 + Math.sin(chestBob + chest.id) * 0.08, chest.z);
    s.rotation.y += 0.012;
  });

  // coin fx
  coinFx.forEach((c) => c.sprite.position.y += 0.03);
}

function spawnCoinFx(x, y, z) {
  const s = spriteFrom(TEX.coin, 0.7, 0.7);
  s.position.set(x, y + 1, z);
  entityGroup.add(s);
  coinFx.push({ sprite: s, life: 0.8 });
}

// ═══════════════════════════════════════════════════════════════════════
// Particles (pooled short-lived sprites) — pure eye-candy
// ═══════════════════════════════════════════════════════════════════════
let particles = []; // {sprite, vx, vy, vz, life, maxLife, grav, spin, size0, shrink, flutter, phase}
let chopFx = []; // {model, t, x, y, z, controls} — squash-flat-then-split victims

function spawnBurst(x, y, z, opts = {}) {
  const {
    count = 10, color = 0xffffff, colors = null, speed = 6, spread = 1,
    life = 0.5, size = 0.35, grav = 8, up = 2,
    tex = TEX.spark, spin = false, shrink = true, flutter = 0,
  } = opts;
  for (let i = 0; i < count; i++) {
    const s = spriteFrom(tex, size, size);
    s.material.color.setHex(colors ? colors[Math.floor(Math.random() * colors.length)] : color);
    s.material.rotation = Math.random() * Math.PI * 2;
    s.position.set(x, y, z);
    entityGroup.add(s);
    const dir = Math.random() * Math.PI * 2;
    const sp = speed * (0.4 + Math.random() * 0.6);
    particles.push({
      sprite: s,
      vx: Math.cos(dir) * sp * spread,
      vz: Math.sin(dir) * sp * spread,
      vy: up * (0.5 + Math.random()),
      life,
      maxLife: life,
      grav,
      spin: spin ? (Math.random() * 2 - 1) * 5 : 0,
      size0: size,
      shrink,
      flutter,
      phase: Math.random() * Math.PI * 2,
    });
  }
}

function stepParticles(dt) {
  particles = particles.filter((p) => {
    p.life -= dt;
    if (p.life <= 0) {
      entityGroup.remove(p.sprite);
      p.sprite.material.dispose();
      return false;
    }
    p.vy -= p.grav * dt;
    const age = p.maxLife - p.life;
    const sway = p.flutter ? Math.cos(age * 6 + p.phase) * p.flutter : 0;
    p.sprite.position.x += (p.vx + sway) * dt;
    p.sprite.position.y += p.vy * dt;
    p.sprite.position.z += p.vz * dt;
    if (p.spin) p.sprite.material.rotation += p.spin * dt;
    const t = p.life / p.maxLife;
    p.sprite.material.opacity = Math.min(1, t * 1.6); // hold, then fade out
    if (!p.noScale) p.sprite.scale.setScalar(p.shrink ? 0.15 + t * (p.size0 - 0.15) : p.size0);
    return true;
  });
}

// ═══════════════════════════════════════════════════════════════════════
// Blood — spray droplets (particles) + lingering ground pools (flat decals)
// ═══════════════════════════════════════════════════════════════════════
const BLOOD_COLORS = [0xc41212, 0x9a0d0d, 0x7a0808, 0xe02222];

// A gout of blood: droplets fling out and arc down under gravity.
function spawnBlood(x, y, z, opts = {}) {
  const { count = 10, speed = 5, up = 4, size = 0.32, life = 0.7, spread = 1 } = opts;
  spawnBurst(x, y, z, {
    count, colors: BLOOD_COLORS, speed, up, size, life,
    grav: 16, spread, tex: TEX.blood, shrink: false,
  });
}

let bloodPools = []; // {mesh, life} — flat decals on the floor that fade out
const MAX_BLOOD_POOLS = 40; // cap so a long wave can't pile up unbounded

// Lay a blood pool flat on the ground at (x,z), sitting on surface height y.
function spawnBloodPool(x, y, z, scale = 1) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: TEX.bloodSplat, transparent: true, opacity: 0.85, depthWrite: false })
  );
  mesh.rotation.x = -Math.PI / 2; // lie flat, face up
  const sx = (1.3 + Math.random() * 1.3) * scale;
  const sz = (1.3 + Math.random() * 1.3) * scale;
  mesh.scale.set(sx * (Math.random() < 0.5 ? -1 : 1), sz, 1); // mirror for variety
  mesh.position.set(x, y + 0.03, z); // just above the floor (avoid z-fighting)
  entityGroup.add(mesh);
  bloodPools.push({ mesh, life: 9, maxLife: 9 });
  if (bloodPools.length > MAX_BLOOD_POOLS) {
    const old = bloodPools.shift();
    entityGroup.remove(old.mesh); old.mesh.geometry.dispose(); old.mesh.material.dispose();
  }
}

function stepBloodPools(dt) {
  bloodPools = bloodPools.filter((b) => {
    b.life -= dt;
    if (b.life <= 0) {
      entityGroup.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh.material.dispose();
      return false;
    }
    b.mesh.material.opacity = Math.min(0.85, (b.life / 3) * 0.85); // hold, fade last 3s
    return true;
  });
}

// A flying debris piece that keeps its (possibly non-square) sprite scale.
function pushGib(tex, x, y, z, vx, vy, vz, w, hgt, life = 1.7) {
  const s = spriteFrom(tex, w, hgt);
  s.position.set(x, y, z);
  entityGroup.add(s);
  particles.push({
    sprite: s, vx, vy, vz, life, maxLife: life, grav: 15,
    spin: (Math.random() * 2 - 1) * 5, size0: w, shrink: false, flutter: 0, phase: 0, noScale: true,
  });
}

// The two flat 2D chicken halves + a puff of feathers (the "split" moment).
function spawnChopHalves(x, y, z, controls) {
  const top = controls === 'wasd' ? TEX.chopTopP1 : TEX.chopTopP2;
  const bot = controls === 'wasd' ? TEX.chopBotP1 : TEX.chopBotP2;
  pushGib(top, x - 0.15, y + 1.4, z, -3.2, 6.2, 0, 1.5, 1.9, 2.2);
  pushGib(bot, x + 0.15, y + 0.7, z, 3.0, 3.4, 0, 1.5, 1.9, 2.2);
  spawnBurst(x, y + 1.0, z, { count: 18, color: 0xfff2dc, speed: 5, life: 0.9, size: 0.5, up: 5, tex: TEX.feather, spin: true, shrink: false, flutter: 1.2 });
  // gory spray from the slice + a pool where the halves fall
  spawnBlood(x, y + 1.0, z, { count: 26, speed: 8, up: 7, size: 0.4, life: 0.9, spread: 1.2 });
  spawnBloodPool(x, y, z, 1.3);
}

// Chop sequence: a 3D chicken squashes flat like a pancake, THEN bursts into
// the two flat 2D halves. (The live player is hidden meanwhile via p._flatten.)
function spawnChopSequence(x, y, z, yaw, controls) {
  const model = chickenModel(controls === 'wasd' ? 0x4aa3ff : 0xff8a3d);
  model.position.set(x, y, z);
  model.rotation.y = yaw || 0;
  entityGroup.add(model);
  chopFx.push({ model, t: 0, x, y, z, controls });
}

function stepChopFx(dt) {
  const SQUASH = 0.3;
  chopFx = chopFx.filter((c) => {
    c.t += dt;
    if (c.t < SQUASH) {
      const k = c.t / SQUASH; // 0 -> 1: widen and flatten to a pancake
      c.model.scale.set(1 + k * 0.8, Math.max(0.05, 1 - k * 0.95), 1 + k * 0.8);
      return true;
    }
    entityGroup.remove(c.model);
    disposeObj(c.model);
    spawnChopHalves(c.x, c.y, c.z, c.controls); // now split into 2D halves
    return false;
  });
}

// Big Chicken-Nuke blast: fireball core + a storm of tumbling feathers.
function spawnNukeExplosion(x, y, z) {
  const cy = y + 1.2;
  // blinding core flash
  spawnBurst(x, cy, z, { count: 8, color: 0xffffff, speed: 9, life: 0.3, size: 1.6, grav: 0, up: 3, shrink: true });
  // fireball
  spawnBurst(x, cy, z, { count: 34, color: 0xff6a2a, speed: 16, life: 0.6, size: 1.1, grav: 3, up: 7, shrink: true });
  spawnBurst(x, cy, z, { count: 22, color: 0xffd24a, speed: 12, life: 0.5, size: 0.9, grav: 3, up: 6, shrink: true });
  // FEATHERS everywhere — coloured plumes with singed edges, tumbling & drifting
  const featherColors = [0xfff2dc, 0xf3ddad, 0xe7c281, 0xd99a3c, 0xc07a3e, 0xb04a2a, 0x8f5bd0];
  spawnBurst(x, cy + 0.4, z, {
    count: 46, colors: featherColors, speed: 10, life: 1.9, size: 0.9,
    grav: 3.5, up: 10, tex: TEX.feather, spin: true, shrink: false, flutter: 1.4,
  });
}

// ═══════════════════════════════════════════════════════════════════════
// Input
// ═══════════════════════════════════════════════════════════════════════
const keys = Object.create(null);
const GAME_CODES = new Set(
  Object.values(CONTROLS).flatMap((c) => Object.values(c))
);
window.addEventListener('keydown', (e) => {
  if (GAME_CODES.has(e.code)) { keys[e.code] = true; e.preventDefault(); }
});
window.addEventListener('keyup', (e) => {
  if (GAME_CODES.has(e.code)) { keys[e.code] = false; e.preventDefault(); }
});

// ═══════════════════════════════════════════════════════════════════════
// Game wiring
// ═══════════════════════════════════════════════════════════════════════
let game = new GameState({ seed: 1 });
let renderedMode = null;
let placeRng = makeRng(1); // for spawn placement (kept out of the deterministic sim rng)

function startRun(numPlayers, petByPlayer = {}) {
  ensureAudio();
  game = new GameState({ seed: (Date.now?.() ?? 12345) & 0xffff || 7 });
  placeRng = makeRng(999);
  game.startGame(numPlayers);
  game.players.forEach((p) => {
    p._fireCd = 0;
    if (petByPlayer[p.id]) p.petType = petByPlayer[p.id]; // sticks for every wave
  });
  game.pets = game.spawnPets(); // re-hatch this wave's pets with the chosen types
  prevHp = [];
  renderedMode = null;
  menuEl.classList.add('hidden');
  gameEl.classList.remove('hidden');
  gameEl.classList.toggle('two-player', numPlayers === 2);
  $('divider').classList.toggle('hidden', numPlayers !== 2);
  $('hud-p2').classList.toggle('hidden', numPlayers !== 2);
  hideOverlay();
  if (!loopRunning) startLoop();
}

// Equip helper: turn a catalog id into an equipped-weapon object.
function equipById(id) {
  const item = catalog().find((i) => i.id === id);
  if (!item) return null;
  return { id: item.id, name: item.name, type: item.type, kind: item.kind, element: item.element ?? null, damage: item.damage };
}

// Jump straight into the level-25 boss fight with the chosen loadout.
// weaponByPlayer maps player id -> catalog weapon id.
function startBossFight(numPlayers, weaponByPlayer) {
  startRun(numPlayers);
  game.level = CONFIG.levels.finalLevel;
  game.players.forEach((p) => {
    p.weapon = equipById(weaponByPlayer[p.id] || 'chicken_nuke');
  });
  game.beginWave(); // spawns the 1–3 bosses
  renderedMode = null;
}

// ── Weapon-select screen (shown before a boss fight) ──────────────────
const wsEl = () => $('weapon-select');
let wsPlayerCount = 1;
const wsWeapon = { 1: 'chicken_nuke', 2: 'chicken_nuke' };

function openWeaponSelect() {
  ensureAudio();
  menuEl.classList.add('hidden');
  wsEl().classList.remove('hidden');
  renderWeaponSelect();
}

function renderWeaponSelect() {
  $('ws-1p').classList.toggle('active', wsPlayerCount === 1);
  $('ws-2p').classList.toggle('active', wsPlayerCount === 2);

  const wrap = $('ws-loadouts');
  wrap.innerHTML = '';
  const items = catalog();
  for (let pid = 1; pid <= wsPlayerCount; pid++) {
    const col = document.createElement('div');
    col.className = `ws-player p${pid}`;
    col.innerHTML = `<div class="ws-plabel">PLAYER ${pid}</div>`;
    const grid = document.createElement('div');
    grid.className = 'ws-grid';
    items.forEach((item) => {
      const card = document.createElement('button');
      const selected = wsWeapon[pid] === item.id;
      card.className = 'wcard' + (selected ? ` sel-p${pid}` : '');
      const elTag = item.element ? `<span class="tag ${item.element}">${item.element}</span>` : '';
      card.innerHTML =
        `<span class="wname">${item.name}</span>` +
        `<span class="wmeta"><span class="tag ${item.type}">${item.kind}</span>${elTag}` +
        `<span class="wdmg">DMG ${item.damage.toLocaleString()}</span></span>`;
      card.addEventListener('click', () => {
        wsWeapon[pid] = item.id;
        renderWeaponSelect();
      });
      grid.appendChild(card);
    });
    col.appendChild(grid);
    wrap.appendChild(col);
  }
}

$('btn-boss').addEventListener('click', openWeaponSelect);
$('ws-1p').addEventListener('click', () => { wsPlayerCount = 1; renderWeaponSelect(); });
$('ws-2p').addEventListener('click', () => { wsPlayerCount = 2; renderWeaponSelect(); });
$('ws-back').addEventListener('click', () => {
  wsEl().classList.add('hidden');
  menuEl.classList.remove('hidden');
});
$('ws-start').addEventListener('click', () => {
  wsEl().classList.add('hidden');
  startBossFight(wsPlayerCount, wsWeapon);
});

// ── Pet-select screen (shown before a normal 1P/2P run) ───────────────
const psEl = () => $('pet-select');
let psPlayerCount = 1;
const psPet = { 1: CONFIG.pet.defaultType, 2: CONFIG.pet.defaultType };

function openPetSelect(numPlayers) {
  ensureAudio();
  psPlayerCount = numPlayers;
  menuEl.classList.add('hidden');
  psEl().classList.remove('hidden');
  renderPetSelect();
}

function renderPetSelect() {
  $('ps-1p').classList.toggle('active', psPlayerCount === 1);
  $('ps-2p').classList.toggle('active', psPlayerCount === 2);

  const wrap = $('ps-loadouts');
  wrap.innerHTML = '';
  const types = CONFIG.pet.types || [];
  for (let pid = 1; pid <= psPlayerCount; pid++) {
    const col = document.createElement('div');
    col.className = `ws-player p${pid}`;
    col.innerHTML = `<div class="ws-plabel">PLAYER ${pid}</div>`;
    const grid = document.createElement('div');
    grid.className = 'ws-grid';
    types.forEach((t) => {
      const card = document.createElement('button');
      const selected = psPet[pid] === t.id;
      card.className = 'wcard' + (selected ? ` sel-p${pid}` : '');
      const hex = '#' + t.body.toString(16).padStart(6, '0');
      const rate = (1 / t.fireCooldown).toFixed(1); // shots per second
      const elTag = t.element ? `<span class="tag ${t.element}">${t.element}</span>` : '';
      card.innerHTML =
        `<span class="pet-head"><span class="pet-dot" style="background:${hex}"></span>` +
        `<span class="pet-emoji">${t.emoji}</span><span class="wname">${t.name}</span>${elTag}</span>` +
        `<span class="pet-blurb">${t.blurb}</span>` +
        `<span class="pet-stats">DMG ${t.damage} · ${rate}/s · range ${t.attackRange}</span>`;
      card.addEventListener('click', () => { psPet[pid] = t.id; renderPetSelect(); });
      grid.appendChild(card);
    });
    col.appendChild(grid);
    wrap.appendChild(col);
  }
}

$('ps-1p').addEventListener('click', () => { psPlayerCount = 1; renderPetSelect(); });
$('ps-2p').addEventListener('click', () => { psPlayerCount = 2; renderPetSelect(); });
$('ps-back').addEventListener('click', () => {
  psEl().classList.add('hidden');
  menuEl.classList.remove('hidden');
});
$('ps-start').addEventListener('click', () => {
  psEl().classList.add('hidden');
  startRun(psPlayerCount, psPet);
});

// React to a mode change: (re)build the world for the new mode.
function enterMode(mode) {
  hideBanner();
  if (mode === 'wave') {
    buildArena();
    resetSprites();
    // reset players to arena center, refill hp for the new level
    game.players.forEach((p, i) => {
      p.alive = true;
      p.hp = p.maxHp;
      p.hitCooldown = 0;
      p._fireCd = 0;
      p.x = (i === 0 ? -1.6 : 1.6);
      p.z = 0; p.y = 0; p.vy = 0; p.yaw = 0; p.onGround = true;
    });
    buildPlayerSprites();
    // park each pet right beside its owner so it visibly spawns WITH you at the
    // start of the wave (level 1 included) instead of lingering at world origin.
    (game.pets || []).forEach((pet) => {
      const owner = game.players.find((p) => p.id === pet.ownerId);
      if (!owner) return;
      pet.x = owner.x + 1.0; // just ahead-right, clearly in the forward-facing camera
      pet.z = owner.z + 1.2;
      pet.y = 0; pet.yaw = 0; pet.fireCd = 0;
    });
    // place monsters on a ring around the arena
    placeMonsters();
    const isBossLevel = game.level === CONFIG.levels.finalLevel;
    bossDefeatedBannerShown = false;
    showBanner(`LEVEL ${game.level}` + (isBossLevel ? ' — BOSS!' : ''));
    if (isBossLevel) sfx.boss();
  } else if (mode === 'parkour') {
    sfx.cleared();
    buildParkour(game.parkour);
    resetSprites();
    const start = game.parkour.start;
    game.players.forEach((p, i) => {
      p.x = start.x + (i === 0 ? -0.5 : 0.5);
      p.z = start.z; p.y = start.y; p.vy = 0; p.yaw = 0; p.onGround = true;
    });
    buildPlayerSprites();
    showBanner('PARKOUR — reach the green pad!');
  } else if (mode === 'shop') {
    renderShop();
    updateHud(); // keep the level counter correct while shopping
    $('shop').classList.remove('hidden');
  } else if (mode === 'gameover') {
    sfx.dead();
    showOverlay('GAME OVER', `You fell on level ${game.level}.`, 'Main Menu', backToMenu);
  } else if (mode === 'win') {
    sfx.win();
    showOverlay('YOU WIN! 🐔', 'You conquered all 25 levels of Chicken Born!', 'Main Menu', backToMenu);
  }
  renderedMode = mode;
}

function placeMonsters() {
  const r = CONFIG.wave.arenaRadius;
  const n = game.monsters.length;
  // in the maze, spawn the swarm on the perimeter cells so they path inward
  const perimeter = game.maze
    ? game.maze.cellCenters.filter((c) => c.i === 0 || c.j === 0 || c.i === game.maze.cols - 1 || c.j === game.maze.rows - 1)
    : null;
  game.monsters.forEach((m, i) => {
    if (m.isBoss) {
      // Players start facing +Z, so spawn bosses ahead of them, spread across
      // the front so all 1–3 are on screen.
      const spread = n > 1 ? (i / (n - 1) - 0.5) * 1.1 : 0; // radians around straight-ahead
      const ang = Math.PI / 2 + spread; // +Z is straight ahead
      m.x = Math.cos(ang) * r * 0.55;
      m.z = Math.sin(ang) * r * 0.55;
    } else if (perimeter && perimeter.length) {
      const cell = perimeter[Math.floor(randRange(placeRng, 0, perimeter.length))];
      m.x = cell.x;
      m.z = cell.z;
    } else {
      const ang = (i / n) * Math.PI * 2 + randRange(placeRng, -0.3, 0.3);
      const dist = r * randRange(placeRng, 0.6, 0.95);
      m.x = Math.cos(ang) * dist;
      m.z = Math.sin(ang) * dist;
    }
    m.y = 0;
  });
}

function backToMenu() {
  hideOverlay();
  game.toMenu();
  renderedMode = 'menu';
  gameEl.classList.add('hidden');
  menuEl.classList.remove('hidden');
}

// ═══════════════════════════════════════════════════════════════════════
// Simulation — the per-frame logic lives in src/sim.js (unit-tested). Here we
// only supply the render-side hooks (audio + coin visuals).
// ═══════════════════════════════════════════════════════════════════════
const WAVE_HOOKS = {
  sfx,
  onHit: (m, proj) => {
    if (proj.weaponId === 'chicken_nuke') {
      spawnNukeExplosion(m.x, m.y, m.z);
      sfx.boom();
      return;
    }
    const col = proj.element === 'fire' ? 0xff6a2a : proj.element === 'ice' ? 0x8fd8ff : 0xffe08a;
    spawnBurst(m.x, m.y + 0.7, m.z, { count: 6, color: col, speed: 4, life: 0.3, size: 0.35 });
    spawnBlood(m.x, m.y + 0.7, m.z, { count: 5, speed: 4, up: 3, size: 0.26, life: 0.5 });
  },
  onChestOpen: (chest, player, reward) => {
    if (reward.type === 'weapon') {
      sfx.levelup();
      const col = reward.item.element === 'fire' ? 0xff7a2a : reward.item.element === 'ice' ? 0x8fd8ff : 0xffe08a;
      spawnBurst(chest.x, 0.9, chest.z, { count: 22, color: col, speed: 6, life: 0.7, size: 0.45, up: 5 });
      showBanner(`CHEST — GOT ${reward.item.name}! ⚔️`);
    } else if (reward.type === 'heal') {
      sfx.heal();
      spawnBurst(chest.x, 0.9, chest.z, { count: 16, color: 0x6bff8f, speed: 5, life: 0.6, size: 0.4, up: 4 });
      showBanner(`CHEST — +${reward.amount} HP ❤️`);
    } else {
      sfx.chest();
      spawnCoinFx(chest.x, 0.6, chest.z);
      spawnBurst(chest.x, 0.9, chest.z, { count: 16, color: 0xffd24a, speed: 5, life: 0.6, size: 0.4, up: 4 });
      showBanner(`CHEST — +${reward.amount} 🪙`);
    }
  },
  onEnemyShoot: () => sfx.bone(),
  onPetShoot: (pet) => {
    sfx.pet();
    spawnBurst(pet.x, pet.y + 0.8, pet.z, { count: 3, color: 0xffe08a, speed: 2, life: 0.14, size: 0.2, up: 1, grav: 2 });
  },
  onWallHit: (proj) => spawnBurst(proj.x, proj.y, proj.z, { count: 5, color: 0xc8ccd6, speed: 3, life: 0.2, size: 0.3, grav: 6 }),
  onKill: (m) => {
    spawnCoinFx(m.x, m.y, m.z);
    sfx.coin();
    // death burst — bigger and redder for bosses
    if (m.isBoss) {
      spawnBurst(m.x, m.y + 1.5, m.z, { count: 26, color: 0xff5a2a, speed: 9, life: 0.7, size: 0.6 });
      spawnBlood(m.x, m.y + 1.5, m.z, { count: 40, speed: 11, up: 9, size: 0.6, life: 1.1, spread: 1.3 });
      spawnBloodPool(m.x, 0, m.z, 2.4);
    } else {
      spawnBurst(m.x, m.y + 0.7, m.z, { count: 12, color: 0x8fff6a, speed: 5, life: 0.45, size: 0.4 });
      spawnBlood(m.x, m.y + 0.7, m.z, { count: 16, speed: 6, up: 5, size: 0.36, life: 0.7 });
      spawnBloodPool(m.x, 0, m.z, 1);
    }
  },
};
const PARKOUR_HOOKS = {
  sfx,
  onChop: (p) => { sfx.chop(); spawnChopSequence(p.x, p.y, p.z, p.yaw, p.controls); p._flatten = 1.0; showBanner('🪓 CHOPPED IN HALF!'); },
  onRespawn: (p) => { showBanner(`FELL! ${p.parkourLives} ${p.parkourLives === 1 ? 'life' : 'lives'} left`); },
};

// ═══════════════════════════════════════════════════════════════════════
// Render (split-screen)
// ═══════════════════════════════════════════════════════════════════════
function updateCamera(cam, p, aspect) {
  const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
  const back = 6.5, height = 3.6;
  cam.position.set(p.x - fx * back, p.y + height, p.z - fz * back);
  cam.lookAt(p.x + fx * 2, p.y + 1.2, p.z + fz * 2);
  cam.aspect = aspect;
  cam.updateProjectionMatrix();
}

function renderViews() {
  const W = window.innerWidth, H = window.innerHeight;
  const two = game.numPlayers === 2;
  if (!two) {
    renderer.setViewport(0, 0, W, H);
    renderer.setScissor(0, 0, W, H);
    updateCamera(cameras[0], game.players[0], W / H);
    renderer.render(scene, cameras[0]);
  } else {
    const halfW = W / 2;
    // left = P1
    renderer.setViewport(0, 0, halfW, H);
    renderer.setScissor(0, 0, halfW, H);
    updateCamera(cameras[0], game.players[0], halfW / H);
    renderer.render(scene, cameras[0]);
    // right = P2
    renderer.setViewport(halfW, 0, halfW, H);
    renderer.setScissor(halfW, 0, halfW, H);
    updateCamera(cameras[1], game.players[1], halfW / H);
    renderer.render(scene, cameras[1]);
  }
}

// ═══════════════════════════════════════════════════════════════════════
// HUD
// ═══════════════════════════════════════════════════════════════════════
function updateHud() {
  $('level-info').textContent = `LEVEL ${game.level}`;
  let wave = '';
  if (game.mode === 'wave') {
    const alive = game.aliveMonsters().length;
    if (game.level === CONFIG.levels.finalLevel) {
      // bosses can't be waited out — prompt the player to finish them
      if (game.clearLinger > 0) wave = '💥 BOSS DEFEATED!';
      else wave = game.waveTimeLeft > 0
        ? `BOSS — ${alive} left · ${Math.ceil(game.waveTimeLeft)}s`
        : `BOSS — defeat them! (${alive} left)`;
    } else {
      wave = `WAVE — ${alive} left · ${Math.ceil(game.waveTimeLeft)}s`;
    }
  } else if (game.mode === 'parkour') {
    const lives = game.players[0]?.parkourLives ?? CONFIG.parkour.lives;
    wave = `PARKOUR — reach the pad · ${'❤️'.repeat(Math.max(0, lives))}`;
  }
  $('wave-info').textContent = wave;

  // boss health bars on the final level
  const bossWrap = $('boss-bars');
  const bosses = game.monsters.filter((m) => m.isBoss);
  if (game.mode === 'wave' && bosses.length) {
    bossWrap.classList.remove('hidden');
    bossWrap.innerHTML = '';
    bosses.forEach((b, i) => {
      const ratio = b.alive ? Math.max(0, b.hp / b.maxHp) : 0;
      const el = document.createElement('div');
      el.className = 'boss-bar' + (b.alive ? '' : ' dead');
      el.innerHTML = `<span>BOSS ${i + 1}</span><div class="bbar"><div class="bfill" style="width:${ratio * 100}%"></div></div>`;
      bossWrap.appendChild(el);
    });
  } else {
    bossWrap.classList.add('hidden');
  }

  const p1 = game.players[0];
  if (p1) {
    $('hp-p1').style.width = `${Math.max(0, (p1.hp / p1.maxHp) * 100)}%`;
    $('coins-p1').textContent = p1.coins;
    $('wpn-p1').textContent = weaponName(p1);
  }
  const p2 = game.players[1];
  if (p2) {
    $('hp-p2').style.width = `${Math.max(0, (p2.hp / p2.maxHp) * 100)}%`;
    $('coins-p2').textContent = p2.coins;
    $('wpn-p2').textContent = weaponName(p2);
  }
}

// banners / overlays
let bannerTimer = null;
function showBanner(text) {
  const b = $('banner');
  b.textContent = text;
  b.classList.remove('hidden');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => b.classList.add('hidden'), 1600);
}
function hideBanner() { $('banner').classList.add('hidden'); }

let overlayHandler = null;
function showOverlay(title, text, btn, onClick) {
  $('overlay-title').textContent = title;
  $('overlay-text').textContent = text;
  $('overlay-btn').textContent = btn;
  overlayEl.classList.remove('hidden');
  overlayHandler = onClick;
}
function hideOverlay() { overlayEl.classList.add('hidden'); }
$('overlay-btn').addEventListener('click', () => overlayHandler && overlayHandler());

// ═══════════════════════════════════════════════════════════════════════
// Shop (every 5 levels)
// ═══════════════════════════════════════════════════════════════════════
function weaponName(p) {
  return p.weapon ? p.weapon.name : 'Bare Wings (dmg 1)';
}

function renderShop() {
  $('shop-level').textContent = `— Level ${game.level}`;

  // per-player wallet + currently equipped
  const pc = $('shop-players');
  pc.innerHTML = '';
  game.players.forEach((p) => {
    const d = document.createElement('div');
    d.className = `shop-player p${p.id}`;
    d.innerHTML = `<span class="p-label">P${p.id}</span>` +
      `<span class="coins">🪙 ${p.coins}</span>` +
      `<span class="equipped">${weaponName(p)}</span>`;
    pc.appendChild(d);
  });

  // item catalog for this shop level
  const ic = $('shop-items');
  ic.innerHTML = '';
  const items = availableItems(game.level);
  if (items.length === 0) {
    ic.innerHTML = '<p class="shop-empty">Nothing in stock yet — come back at level 5.</p>';
  }
  items.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'shop-item';
    const elTag = item.element ? `<span class="tag ${item.element}">${item.element}</span>` : '';
    const typeTag = `<span class="tag ${item.type}">${item.kind}</span>`;
    row.innerHTML =
      `<div class="item-info">` +
      `<span class="item-name">${item.name}</span>${typeTag}${elTag}` +
      `<span class="item-dmg">DMG ${item.damage.toLocaleString()}</span>` +
      `<span class="item-price">🪙 ${item.price}</span></div>`;

    const buys = document.createElement('div');
    buys.className = 'item-buys';
    game.players.forEach((p) => {
      const b = document.createElement('button');
      b.className = `buy-btn p${p.id}`;
      const owned = isEquipped(p, item);
      const afford = p.coins >= item.price;
      b.textContent = owned ? `P${p.id} equipped ✓` : `Buy P${p.id}`;
      b.disabled = owned || !afford;
      b.addEventListener('click', () => {
        if (buyItem(p, item)) { sfx.coin(); renderShop(); }
      });
      buys.appendChild(b);
    });
    row.appendChild(buys);
    ic.appendChild(row);
  });
}

$('shop-continue').addEventListener('click', () => {
  $('shop').classList.add('hidden');
  game.leaveShop();
  renderedMode = null; // force rebuild into the next wave
});

// ═══════════════════════════════════════════════════════════════════════
// Main loop
// ═══════════════════════════════════════════════════════════════════════
let loopRunning = false;
let lastT = 0;
let chestBob = 0; // drives the idle bob of unopened chests
let animT = 0; // global animation clock
function startLoop() {
  loopRunning = true;
  lastT = performance.now();
  requestAnimationFrame(frame);
}
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000); // clamp big gaps
  lastT = now;
  chestBob += dt * 2.4;
  animT += dt;

  // pick up any state-machine mode change and rebuild the world for it
  if (game.mode !== renderedMode) enterMode(game.mode);

  if (game.mode === 'wave') updateWave(game, keys, dt, WAVE_HOOKS);
  else if (game.mode === 'parkour') updateParkour(game, keys, dt, PARKOUR_HOOKS);

  // announce the boss kill as the victory linger begins
  if (game.mode === 'wave' && game.clearLinger > 0 && !bossDefeatedBannerShown) {
    showBanner('💥 BOSS DEFEATED! 💥');
    bossDefeatedBannerShown = true;
  }

  if (renderedMode === 'wave' || renderedMode === 'parkour') {
    checkHurtFlash();
    // reap coin fx
    coinFx = coinFx.filter((c) => {
      c.life -= dt;
      if (c.life <= 0) { entityGroup.remove(c.sprite); c.sprite.material.dispose(); return false; }
      c.sprite.material.opacity = Math.max(0, c.life / 0.8);
      return true;
    });
    stepParticles(dt);
    stepChopFx(dt);
    stepBloodPools(dt);
    if (renderedMode === 'parkour') updateParkourHazards();
    syncEntitySprites(dt);
    renderViews();
    updateHud();
  }

  requestAnimationFrame(frame);
}

let bossDefeatedBannerShown = false;

// Flash the screen red when any player just lost health.
let prevHp = [];
function checkHurtFlash() {
  let hurt = false;
  game.players.forEach((p, i) => {
    if (prevHp[i] != null && p.hp < prevHp[i]) {
      hurt = true;
      // a spurt of blood off the wounded chicken
      if (p.alive) spawnBlood(p.x, p.y + 1.0, p.z, { count: 8, speed: 4, up: 4, size: 0.28, life: 0.5 });
    }
    prevHp[i] = p.hp;
  });
  if (hurt) {
    const f = $('hurt-flash');
    f.classList.remove('flash');
    void f.offsetWidth; // restart the CSS animation
    f.classList.add('flash');
  }
}

// ═══════════════════════════════════════════════════════════════════════
// Boot
// ═══════════════════════════════════════════════════════════════════════
function drawCover() {
  const c = $('cover-art');
  const ctx = c.getContext('2d');
  // starry backdrop
  const g = ctx.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, '#1a2550');
  g.addColorStop(1, '#0a0f22');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c.width, c.height);
  const starRng = makeRng(2024);
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 60; i++) {
    const x = randInt(starRng, 0, c.width);
    const y = randInt(starRng, 0, c.height - 120);
    ctx.globalAlpha = randRange(starRng, 0.2, 0.9);
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  // ground glow
  const rg = ctx.createRadialGradient(c.width / 2, c.height - 20, 10, c.width / 2, c.height - 20, 180);
  rg.addColorStop(0, 'rgba(74,163,255,0.35)');
  rg.addColorStop(1, 'rgba(74,163,255,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, c.height - 180, c.width, 180);
  // hero chicken
  drawChicken(ctx, c.width / 2, c.height - 24, 1.25, '#4aa3ff');
}

function boot() {
  drawCover();
  initThree();
  buildTextures();
  $('btn-1p').addEventListener('click', () => openPetSelect(1));
  $('btn-2p').addEventListener('click', () => openPetSelect(2));
  // btn-boss is wired to the weapon-select screen where it's defined.

  // Dev affordance: #auto1 / #auto2 boots straight into a run (used for
  // headless smoke tests). Harmless in normal play.
  if (location.hash === '#auto1') startRun(1);
  else if (location.hash === '#auto2') startRun(2);
  else if (location.hash === '#autopark') { startRun(1); game.level = 12; game.startParkour(); renderedMode = null; }
  else if (location.hash === '#chests') {
    startRun(1);
    game.maze = { walls: [], cellCenters: [], center: { x: 0, z: 0 } };
    game.monsters.forEach((m) => { m.x = 200; m.z = 200; }); // keep out of the way
    game.chests = [
      { id: 9001, reward: { type: 'coins', amount: 10 }, x: -3, y: 0, z: 5, opened: false, radius: 0.7 },
      { id: 9002, reward: { type: 'heal', amount: 40 }, x: 0, y: 0, z: 5, opened: false, radius: 0.7 },
      { id: 9003, reward: { type: 'weapon', item: { id: 'blaster', name: 'Blaster Rifle', damage: 250, type: 'weapon', kind: 'gun' } }, x: 3, y: 0, z: 5, opened: false, radius: 0.7 },
    ];
  }
  else if (location.hash === '#chop') {
    startRun(1); game.level = 6; game.startParkour(); renderedMode = null;
    setTimeout(() => { const p = game.players[0]; spawnChopSequence(p.x, p.y, p.z, p.yaw, 'wasd'); p._flatten = 3; }, 300);
  }
  else if (location.hash === '#shop' || location.hash === '#shop2') {
    startRun(location.hash === '#shop2' ? 2 : 1);
    game.level = 15; // show a few tiers of stock
    game.players.forEach((p) => { p.coins = 120; });
    game.mode = 'shop';
    renderedMode = null;
  } else if (location.hash === '#boss') {
    startBossFight(1, { 1: 'chicken_cannon' });
  } else if (location.hash === '#nuke') {
    startBossFight(1, { 1: 'chicken_nuke' });
    keys['KeyF'] = true; // auto-fire the nuke at the boss ahead
  } else if (location.hash === '#boom') {
    // fire the explosion FX directly (for verifying the feather blast)
    startRun(1);
    setTimeout(() => spawnNukeExplosion(0, 0, 9), 300);
  } else if (location.hash === '#boss2') {
    startBossFight(2, { 1: 'chicken_cannon', 2: 'doomstaff' });
  } else if (location.hash === '#wselect') {
    openWeaponSelect();
  } else if (location.hash === '#wselect2') {
    wsPlayerCount = 2;
    openWeaponSelect();
  } else if (location.hash === '#win') {
    startRun(1);
    game.level = CONFIG.levels.finalLevel;
    game.completeParkour(); // -> win
    renderedMode = null;
  } else if (location.hash === '#fire') {
    // auto-run forward + shoot, to exercise muzzle/impact/death particles
    startRun(1);
    keys['KeyW'] = true;
    keys['KeyF'] = true;
  }
}

boot();

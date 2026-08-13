// Meadow Lane — renderer & glue (M1 vertical slice).
// Pure gameplay logic lives in src/*; this file owns Three.js, input, audio, the
// HUD, and the frame loop, driving the tested GameState. It is also the ONLY
// place allowed to read the wall clock — src/ receives timestamps as arguments.
import * as THREE from './vendor/three.module.js';
import { CONFIG } from './src/config.js';
import { GameState } from './src/gameState.js';
import { clearCameraDistance } from './src/world.js';
import { hearts } from './src/villagers.js';
import { count as pocketCount, entries as pocketEntries } from './src/inventory.js';
import {
  sway, bob, breathe, createAnim, stepAnim, castArmAngle, netSwingAngle, reelAngle,
  celebration, greetHop, createBlink, updateBlink, stepParticle, particleFade,
  burst, approach,
} from './src/anim.js';
import { furnitureById, critterById, materialById } from './src/catalog.js';
import { describeNeeds, missingFor, sortByReadiness, materialCounts, RECIPES } from './src/recipes.js';
import { REEL_SYMBOLS } from './src/arcade.js';
import { bricksLeft, takeBreakoutEvent, PADDLE_Y, PADDLE_H, BALL_R, BOARD_W } from './src/breakout.js';
import { takeSnakeEvent } from './src/snake.js';
import {
  HOME_ROW as FROG_HOME_ROW,
  RIVER_ROWS as FROG_RIVER_ROWS,
  MEDIAN_ROW as FROG_MEDIAN_ROW,
  ROAD_ROWS as FROG_ROAD_ROWS,
  HOME_COLS as FROG_HOME_COLS,
  takeEvent as takeFrogEvent,
} from './src/frogger.js';

const RECIPE_TOTAL = RECIPES.length;
import { sellValue } from './src/shop.js';
import { formatBells } from './src/economy.js';
import { upgradeCost } from './src/house.js';
import { sunVector } from './src/clock.js';
import { loadSave, writeSave } from './src/save.js';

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

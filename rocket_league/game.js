(function () {
  'use strict';

  const canvas = document.getElementById('field');

  if (!window.THREE) {
    const msg = document.createElement('div');
    msg.style.cssText = 'padding:40px;color:#f87171;font-family:sans-serif;text-align:center';
    msg.textContent = 'Could not load lib/three.min.js — the 3D arena needs it.';
    document.body.prepend(msg);
    return;
  }

  // ═══════════════════════════════════════
  // World constants — all in arena units.
  // Field spans x ∈ [-L/2, L/2], z ∈ [-Wd/2, Wd/2], y ∈ [0, CEILING].
  // Blue defends -X, orange defends +X.
  // ═══════════════════════════════════════
  const FIELD_L = 160;
  const FIELD_W = 104;
  const CEILING = 46;
  const HALF_L = FIELD_L / 2;
  const HALF_W = FIELD_W / 2;

  const GOAL_W = 32;
  const GOAL_H = 17;
  const GOAL_DEPTH = 13;
  const HALF_GOAL_W = GOAL_W / 2;

  const CAR_LEN = 6.6, CAR_WID = 3.6, CAR_HGT = 2.0, CAR_REST_Y = 1.5;
  const MON_LEN = 7.8, MON_WID = 5.4, MON_HGT = 3.0, MON_REST_Y = 2.7;
  const BALL_R = 3.2;

  const CAR_ACCEL = 0.062;
  const CAR_BOOST_ACCEL = 0.135;
  const CAR_TURN_SPEED = 0.048;
  const CAR_MAX_SPEED = 1.45;
  const CAR_BOOST_MAX_SPEED = 2.3;
  const CAR_GROUND_FRICTION = 0.986;
  const CAR_AIR_DRAG = 0.996;

  const MONSTER_MAX_SPEED = 0.95;
  const MONSTER_BOOST_MAX_SPEED = 1.55;
  const MONSTER_HIT_MULT = 2.2;
  const MONSTER_DEMO_SPEED = 0.75;
  const DEMO_RESPAWN_TIME = 180;

  const GRAVITY = 0.042;
  const JUMP_V = 0.86;
  const DODGE_V = 1.15;
  const DODGE_DURATION = 26;      // frames of the flip animation
  const AIR_PITCH_RATE = 0.052;
  const AIR_YAW_RATE = 0.042;
  const AIR_ROLL_RATE = 0.058;

  const BALL_MAX_SPEED = 3.3;
  const BALL_AIR_DRAG = 0.9988;
  const BALL_ROLL_FRICTION = 0.991;
  const BALL_FLOOR_BOUNCE = 0.62;
  const BALL_WALL_BOUNCE = 0.75;

  const BOOST_MAX = 100;
  const BOOST_USE_RATE = 1.2;
  const BOOST_REGEN_RATE = 0.12;
  const BOOST_PAD_AMOUNT = 35;
  const BOOST_PAD_RESPAWN = 5000;
  const BOOST_PAD_R = 4.5;

  const MATCH_DURATION = 300;

  const HS_BASE_SPEED = 1.35;
  const HS_SPEED_INCREMENT = 0.28;
  const HS_MAX_SPEED = 4.2;
  const HS_TURN_RATE = 0.045;

  const BOOST_PADS = [
    { x: 0, z: -HALF_W + 10 }, { x: 0, z: HALF_W - 10 },
    { x: -55, z: 0 }, { x: 55, z: 0 },
    { x: -34, z: -30 }, { x: 34, z: -30 },
    { x: -34, z: 30 }, { x: 34, z: 30 },
  ];

  const TEAM_COLOR = { blue: 0x3b82f6, orange: 0xf97316 };
  const TEAM_COLOR_LIGHT = { blue: 0x93c5fd, orange: 0xfdba74 };
  const TEAM_CSS = { blue: '#3b82f6', orange: '#f97316' };
  const TEAM_CSS_LIGHT = { blue: '#93c5fd', orange: '#fdba74' };

  // ═══════════════════════════════════════
  // Garage — every team keeps one car loadout and one monster-truck loadout.
  // Purely cosmetic: nothing here touches the collision box or the handling
  // constants, so a custom body can't be a competitive advantage.
  // ═══════════════════════════════════════
  const CAR_BODIES = [
    { id: 'octane', name: 'Octane' },
    { id: 'dominus', name: 'Dominus' },
    { id: 'breakout', name: 'Breakout' },
    { id: 'plank', name: 'Plank' },
    { id: 'roadster', name: 'Roadster' },
  ];

  const MONSTER_BODIES = [
    { id: 'stomper', name: 'Stomper' },
    { id: 'crusher', name: 'Crusher' },
    { id: 'hauler', name: 'Hauler' },
  ];

  const DECALS = [
    { id: 'none', name: 'Plain' },
    { id: 'stripes', name: 'Stripes' },
    { id: 'flames', name: 'Flames' },
    { id: 'chevron', name: 'Chevron' },
    { id: 'spots', name: 'Spots' },
    { id: 'checker', name: 'Checker' },
    { id: 'bolt', name: 'Bolt' },
  ];

  const FINISHES = [
    { id: 'gloss', name: 'Gloss', roughness: 0.30, metalness: 0.55, emissive: 0.10 },
    { id: 'matte', name: 'Matte', roughness: 0.88, metalness: 0.04, emissive: 0.03 },
    { id: 'metallic', name: 'Metallic', roughness: 0.18, metalness: 0.92, emissive: 0.08 },
    { id: 'chrome', name: 'Chrome', roughness: 0.06, metalness: 1.00, emissive: 0.05 },
    { id: 'neon', name: 'Neon', roughness: 0.42, metalness: 0.18, emissive: 0.70 },
  ];

  const WHEELS = [
    { id: 'spoke6', name: '6-Spoke' },
    { id: 'spoke5', name: '5-Spoke' },
    { id: 'mesh', name: 'Mesh' },
    { id: 'dish', name: 'Dish' },
    { id: 'blade', name: 'Blade' },
  ];

  const TOPPERS = [
    { id: 'none', name: 'None' },
    { id: 'antenna', name: 'Flag' },
    { id: 'cone', name: 'Cone' },
    { id: 'crown', name: 'Crown' },
    { id: 'fin', name: 'Shark Fin' },
    { id: 'mohawk', name: 'Mohawk' },
  ];

  // 'team' resolves to the team colour at build time, so the default loadout
  // still reads as blue-vs-orange on the pitch.
  const PALETTE = [
    'team', '#f8fafc', '#94a3b8', '#334155', '#0b1120',
    '#dc2626', '#f97316', '#f59e0b', '#facc15', '#a3e635',
    '#22c55e', '#10b981', '#14b8a6', '#06b6d4', '#38bdf8',
    '#3b82f6', '#6366f1', '#8b5cf6', '#d946ef', '#ec4899',
  ];
  const RIM_PALETTE = [
    '#c8ccd6', '#8b93a3', '#3f4654', '#15171c', '#f8fafc',
    '#facc15', '#f97316', '#dc2626', '#22c55e', '#38bdf8', '#a855f7', '#ec4899',
  ];
  const BOOST_PALETTE = [
    'team', '#ffb020', '#f8fafc', '#facc15', '#f97316', '#ef4444',
    '#22c55e', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899',
  ];

  const ids = list => list.map(o => o.id);

  const LOADOUT_FIELDS = [
    { key: 'body', label: 'Body', kind: 'chips' },
    { key: 'paint', label: 'Paint', kind: 'swatch', palette: PALETTE },
    { key: 'accent', label: 'Accent', kind: 'swatch', palette: PALETTE },
    { key: 'decal', label: 'Decal', kind: 'chips', options: DECALS },
    { key: 'finish', label: 'Finish', kind: 'chips', options: FINISHES },
    { key: 'wheel', label: 'Wheels', kind: 'chips', options: WHEELS },
    { key: 'rim', label: 'Rims', kind: 'swatch', palette: RIM_PALETTE },
    { key: 'boost', label: 'Boost', kind: 'swatch', palette: BOOST_PALETTE },
    { key: 'topper', label: 'Topper', kind: 'chips', options: TOPPERS },
  ];

  function bodiesFor(vtype) { return vtype === 'monster' ? MONSTER_BODIES : CAR_BODIES; }

  function defaultLoadout(vtype) {
    return {
      body: vtype === 'monster' ? 'stomper' : 'octane',
      paint: 'team',
      accent: 'team',
      decal: 'none',
      finish: 'gloss',
      wheel: 'spoke6',
      rim: '#c8ccd6',
      boost: 'team',
      topper: 'none',
    };
  }

  // Drop anything we don't recognise so an old or hand-edited save can't wedge
  // the garage on a body/wheel id that no longer exists.
  function sanitizeLoadout(raw, vtype) {
    const out = defaultLoadout(vtype);
    if (!raw || typeof raw !== 'object') return out;
    const allowed = {
      body: ids(bodiesFor(vtype)),
      paint: PALETTE,
      accent: PALETTE,
      decal: ids(DECALS),
      finish: ids(FINISHES),
      wheel: ids(WHEELS),
      rim: RIM_PALETTE,
      boost: BOOST_PALETTE,
      topper: ids(TOPPERS),
    };
    Object.keys(allowed).forEach(k => {
      if (allowed[k].indexOf(raw[k]) !== -1) out[k] = raw[k];
    });
    return out;
  }

  const LOADOUT_KEY = 'rl3d.garage.v1';

  function blankLoadouts() {
    return {
      blue: { car: defaultLoadout('car'), monster: defaultLoadout('monster') },
      orange: { car: defaultLoadout('car'), monster: defaultLoadout('monster') },
    };
  }

  function loadLoadouts() {
    const out = blankLoadouts();
    let raw = null;
    try {
      raw = JSON.parse(localStorage.getItem(LOADOUT_KEY) || 'null');
    } catch (e) {
      raw = null;   // private mode, or a corrupt entry — fall back to defaults
    }
    if (!raw) return out;
    ['blue', 'orange'].forEach(team => {
      ['car', 'monster'].forEach(vtype => {
        out[team][vtype] = sanitizeLoadout(raw[team] && raw[team][vtype], vtype);
      });
    });
    return out;
  }

  function saveLoadouts() {
    try {
      localStorage.setItem(LOADOUT_KEY, JSON.stringify(loadouts));
    } catch (e) { /* storage unavailable — the loadout just won't persist */ }
  }

  let loadouts = loadLoadouts();

  function loadoutFor(team, vtype) {
    return loadouts[team][vtype === 'monster' ? 'monster' : 'car'];
  }

  // 'team' is the only indirection — everything else is already a CSS hex.
  function resolveColor(value, team, light) {
    if (value !== 'team') return value;
    return light ? TEAM_CSS_LIGHT[team] : TEAM_CSS[team];
  }

  function finishOf(id) {
    return FINISHES.find(f => f.id === id) || FINISHES[0];
  }

  // ═══════════════════════════════════════
  // Sound effects via Web Audio API
  // ═══════════════════════════════════════
  let audioCtx = null;
  function ensureAudio() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  const sfx = {
    kick(intensity) {
      const ctx = ensureAudio();
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(250 + intensity * 200, t);
      osc.frequency.exponentialRampToValueAtTime(80, t + 0.15);
      gain.gain.setValueAtTime(Math.min(0.35, 0.15 + intensity * 0.05), t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.15);
      const buf = ctx.createBuffer(1, ctx.sampleRate * 0.08, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.2));
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.2, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      noise.connect(ng).connect(ctx.destination);
      noise.start(t);
    },

    bump() {
      const ctx = ensureAudio();
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(120, t);
      osc.frequency.exponentialRampToValueAtTime(40, t + 0.1);
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.12);
      const buf = ctx.createBuffer(1, ctx.sampleRate * 0.06, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.15));
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.15, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 800;
      filter.Q.value = 2;
      noise.connect(filter).connect(ng).connect(ctx.destination);
      noise.start(t);
    },

    goal() {
      const ctx = ensureAudio();
      const t = ctx.currentTime;
      [440, 554, 659].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq * 0.5, t + i * 0.08);
        osc.frequency.exponentialRampToValueAtTime(freq, t + i * 0.08 + 0.15);
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.12, t + i * 0.08 + 0.05);
        gain.gain.setValueAtTime(0.12, t + i * 0.08 + 0.3);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t + i * 0.08);
        osc.stop(t + 0.8);
      });
      const buf = ctx.createBuffer(1, ctx.sampleRate * 1.2, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1);
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0, t);
      ng.gain.linearRampToValueAtTime(0.15, t + 0.2);
      ng.gain.setValueAtTime(0.15, t + 0.5);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 600;
      noise.connect(filter).connect(ng).connect(ctx.destination);
      noise.start(t);
    },

    beep(high) {
      const ctx = ensureAudio();
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = high ? 880 : 440;
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    },

    // Jump / flip whoosh
    jump() {
      const ctx = ensureAudio();
      const t = ctx.currentTime;
      const buf = ctx.createBuffer(1, ctx.sampleRate * 0.18, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.35));
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.18, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(500, t);
      filter.frequency.exponentialRampToValueAtTime(2200, t + 0.16);
      filter.Q.value = 1.2;
      noise.connect(filter).connect(ng).connect(ctx.destination);
      noise.start(t);
    },

    // Landing thud
    land(intensity) {
      const ctx = ensureAudio();
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150, t);
      osc.frequency.exponentialRampToValueAtTime(50, t + 0.12);
      gain.gain.setValueAtTime(Math.min(0.25, 0.08 + intensity * 0.2), t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.14);
    },

    _boostOsc: null,
    _boostGain: null,
    boostStart() {
      const ctx = ensureAudio();
      if (this._boostOsc) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 90;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.08, t + 0.05);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 300;
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(t);
      this._boostOsc = osc;
      this._boostGain = gain;
    },
    boostStop() {
      if (!this._boostOsc) return;
      const ctx = ensureAudio();
      const t = ctx.currentTime;
      this._boostGain.gain.setValueAtTime(this._boostGain.gain.value, t);
      this._boostGain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      this._boostOsc.stop(t + 0.1);
      this._boostOsc = null;
      this._boostGain = null;
    },

    explosion() {
      const ctx = ensureAudio();
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(80, t);
      osc.frequency.exponentialRampToValueAtTime(20, t + 0.5);
      gain.gain.setValueAtTime(0.4, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.6);
      const buf = ctx.createBuffer(1, ctx.sampleRate * 0.8, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.3));
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.35, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2000, t);
      filter.frequency.exponentialRampToValueAtTime(100, t + 0.5);
      noise.connect(filter).connect(ng).connect(ctx.destination);
      noise.start(t);
      const buf2 = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate);
      const data2 = buf2.getChannelData(0);
      for (let i = 0; i < data2.length; i++) data2[i] = (Math.random() > 0.95 ? (Math.random() * 2 - 1) : 0) * Math.exp(-i / (data2.length * 0.4));
      const crackle = ctx.createBufferSource();
      crackle.buffer = buf2;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.2, t + 0.1);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      crackle.connect(cg).connect(ctx.destination);
      crackle.start(t + 0.1);
    },

    victory() {
      const ctx = ensureAudio();
      const t = ctx.currentTime;
      const melody = [523, 659, 784, 1047];
      melody.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0, t + i * 0.15);
        gain.gain.linearRampToValueAtTime(0.1, t + i * 0.15 + 0.03);
        gain.gain.setValueAtTime(0.1, t + i * 0.15 + 0.12);
        gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.15 + 0.3);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t + i * 0.15);
        osc.stop(t + i * 0.15 + 0.3);
      });
      [523, 659, 784].forEach(freq => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0, t + 0.6);
        gain.gain.linearRampToValueAtTime(0.06, t + 0.8);
        gain.gain.setValueAtTime(0.06, t + 1.5);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 2.5);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t + 0.6);
        osc.stop(t + 2.5);
      });
    },

    wallBounce() {
      const ctx = ensureAudio();
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(200, t);
      osc.frequency.exponentialRampToValueAtTime(100, t + 0.06);
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.06);
    },

    _engineOsc: null,
    _engineGain: null,
    _engineFilter: null,
    engineStart() {
      const ctx = ensureAudio();
      if (this._engineOsc) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 55;
      gain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 200;
      filter.Q.value = 1;
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(t);
      this._engineOsc = osc;
      this._engineGain = gain;
      this._engineFilter = filter;
    },
    engineUpdate(speed) {
      if (!this._engineOsc) this.engineStart();
      const norm = Math.min(speed / CAR_MAX_SPEED, 1.5);
      this._engineOsc.frequency.value = 55 + norm * 60;
      this._engineGain.gain.value = 0.02 + norm * 0.03;
      this._engineFilter.frequency.value = 200 + norm * 400;
    },
    engineStop() {
      if (!this._engineOsc) return;
      const ctx = ensureAudio();
      this._engineGain.gain.setValueAtTime(this._engineGain.gain.value, ctx.currentTime);
      this._engineGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
      this._engineOsc.stop(ctx.currentTime + 0.2);
      this._engineOsc = null;
      this._engineGain = null;
      this._engineFilter = null;
    },
  };

  // ═══════════════════════════════════════
  // Renderer & scene
  // ═══════════════════════════════════════
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;   // Soft PCF costs ~2x for little gain here
  renderer.setClearColor(0x05070f);

  // Render resolution is decoupled from CSS size so we can trade pixels for
  // frame rate on weaker GPUs. Tuned at runtime by the quality governor below.
  let renderScale = Math.min(window.devicePixelRatio || 1, 1.25);
  renderer.setPixelRatio(renderScale);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0a1020, 180, 420);

  const cameras = [];
  function makeCamera() {
    const c = new THREE.PerspectiveCamera(62, 16 / 9, 0.5, 900);
    c.userData.smoothPos = new THREE.Vector3();
    c.userData.smoothLook = new THREE.Vector3();
    c.userData.initialized = false;
    return c;
  }
  cameras.push(makeCamera(), makeCamera());

  // ── Lighting ──
  const hemi = new THREE.HemisphereLight(0xbcd4ff, 0x1b2438, 0.65);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffffff, 1.05);
  sun.position.set(-60, 130, 70);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -110;
  sun.shadow.camera.right = 110;
  sun.shadow.camera.top = 90;
  sun.shadow.camera.bottom = -90;
  sun.shadow.camera.near = 20;
  sun.shadow.camera.far = 320;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.35;
  // The shadow frustum already covers the whole pitch, so the light can stay
  // put — and we drive the refresh manually so split screen doesn't pay twice.
  sun.shadow.autoUpdate = false;
  scene.add(sun);
  scene.add(sun.target);

  const fill = new THREE.DirectionalLight(0x8ab4ff, 0.28);
  fill.position.set(70, 60, -90);
  scene.add(fill);

  const blueGoalLight = new THREE.PointLight(TEAM_COLOR.blue, 1.6, 130, 2);
  blueGoalLight.position.set(-HALF_L - 4, 14, 0);
  scene.add(blueGoalLight);

  const orangeGoalLight = new THREE.PointLight(TEAM_COLOR.orange, 1.6, 130, 2);
  orangeGoalLight.position.set(HALF_L + 4, 14, 0);
  scene.add(orangeGoalLight);

  // ═══════════════════════════════════════
  // Procedural textures
  // ═══════════════════════════════════════
  function makeFieldTexture() {
    const c = document.createElement('canvas');
    c.width = 2048; c.height = 1330;
    const g = c.getContext('2d');
    const w = c.width, h = c.height;

    // Base turf with mowed stripes running across the pitch
    g.fillStyle = '#1d6b32';
    g.fillRect(0, 0, w, h);
    const stripes = 16;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 === 0 ? '#22773a' : '#1b6230';
      g.fillRect((i / stripes) * w, 0, w / stripes + 1, h);
    }

    // Turf speckle
    g.globalAlpha = 0.05;
    for (let i = 0; i < 8000; i++) {
      g.fillStyle = Math.random() > 0.5 ? '#ffffff' : '#000000';
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    g.globalAlpha = 1;

    // Markings
    g.strokeStyle = 'rgba(255,255,255,0.82)';
    g.lineWidth = 7;

    g.strokeRect(26, 26, w - 52, h - 52);          // touchline
    g.beginPath();                                   // halfway line
    g.moveTo(w / 2, 26); g.lineTo(w / 2, h - 26);
    g.stroke();
    g.beginPath();                                   // centre circle
    g.arc(w / 2, h / 2, 190, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();                                   // centre spot
    g.arc(w / 2, h / 2, 14, 0, Math.PI * 2);
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.fill();

    // Penalty areas
    const boxH = 560, boxW = 250;
    g.strokeRect(26, (h - boxH) / 2, boxW, boxH);
    g.strokeRect(w - 26 - boxW, (h - boxH) / 2, boxW, boxH);
    const smallH = 300, smallW = 110;
    g.strokeRect(26, (h - smallH) / 2, smallW, smallH);
    g.strokeRect(w - 26 - smallW, (h - smallH) / 2, smallW, smallH);

    // Team-tinted goal thirds
    const bg = g.createLinearGradient(0, 0, 420, 0);
    bg.addColorStop(0, 'rgba(59,130,246,0.30)');
    bg.addColorStop(1, 'rgba(59,130,246,0)');
    g.fillStyle = bg;
    g.fillRect(26, 26, 420, h - 52);

    const og = g.createLinearGradient(w, 0, w - 420, 0);
    og.addColorStop(0, 'rgba(249,115,22,0.30)');
    og.addColorStop(1, 'rgba(249,115,22,0)');
    g.fillStyle = og;
    g.fillRect(w - 446, 26, 420, h - 52);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return tex;
  }

  function makeBallTexture() {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#e8ecf4';
    g.fillRect(0, 0, c.width, c.height);

    // Hex-ish panel grid
    g.strokeStyle = 'rgba(30,40,60,0.75)';
    g.lineWidth = 5;
    const r = 46;
    for (let row = -1; row < c.height / (r * 1.5) + 1; row++) {
      for (let col = -1; col < c.width / (r * Math.sqrt(3)) + 1; col++) {
        const cx = col * r * Math.sqrt(3) + (row % 2 ? r * Math.sqrt(3) / 2 : 0);
        const cy = row * r * 1.5;
        g.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = Math.PI / 180 * (60 * k - 30);
          const px = cx + r * Math.cos(a);
          const py = cy + r * Math.sin(a);
          if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
        g.closePath();
        g.stroke();
      }
    }

    // Soft shading bands so the sphere reads as a ball, not a flat disc
    g.fillStyle = 'rgba(120,140,180,0.20)';
    g.fillRect(0, 0, c.width, 60);
    g.fillRect(0, c.height - 60, c.width, 60);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function makeNetTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 2;
    for (let i = 0; i <= 256; i += 16) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function makeSparkTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.75)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  function makeCrowdTexture() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#0b1020';
    g.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 2200; i++) {
      const hue = Math.random() > 0.5 ? 210 : 28;
      g.fillStyle = `hsla(${hue + Math.random() * 30}, ${40 + Math.random() * 50}%, ${30 + Math.random() * 45}%, ${0.35 + Math.random() * 0.5})`;
      g.fillRect(Math.random() * 512, Math.random() * 128, 3, 3);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  const fieldTex = makeFieldTexture();
  const ballTex = makeBallTexture();
  const netTex = makeNetTexture();
  const sparkTex = makeSparkTexture();
  const crowdTex = makeCrowdTexture();

  // ═══════════════════════════════════════
  // Arena geometry
  // ═══════════════════════════════════════
  const arena = new THREE.Group();
  scene.add(arena);

  // Pitch
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(FIELD_L, FIELD_W),
    new THREE.MeshStandardMaterial({ map: fieldTex, roughness: 0.92, metalness: 0.02 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  arena.add(floor);

  // Glass walls — unlit on purpose: MeshPhysicalMaterial is by far the most
  // expensive shader in three and at 10% opacity the lighting is invisible.
  const glassMat = new THREE.MeshBasicMaterial({
    color: 0x9fd8ff, transparent: true, opacity: 0.10,
    side: THREE.DoubleSide, depthWrite: false,
  });

  function addWall(w, h, pos, rotY) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMat);
    m.position.copy(pos);
    m.rotation.y = rotY;
    arena.add(m);
    return m;
  }

  // Side walls (along X)
  addWall(FIELD_L, CEILING, new THREE.Vector3(0, CEILING / 2, -HALF_W), 0);
  addWall(FIELD_L, CEILING, new THREE.Vector3(0, CEILING / 2, HALF_W), Math.PI);

  // Kick plates + neon trim along the side walls
  const plateMat = new THREE.MeshStandardMaterial({ color: 0x1a2236, roughness: 0.6, metalness: 0.35 });
  [-HALF_W, HALF_W].forEach(z => {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(FIELD_L, 4, 0.8), plateMat);
    plate.position.set(0, 2, z);
    plate.receiveShadow = true;
    arena.add(plate);
  });

  function addTrim(len, pos, rotY, color) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(len, 0.5, 0.5),
      new THREE.MeshBasicMaterial({ color })
    );
    m.position.copy(pos);
    m.rotation.y = rotY;
    arena.add(m);
  }
  [-HALF_W, HALF_W].forEach(z => {
    addTrim(FIELD_L, new THREE.Vector3(0, 4.3, z), 0, 0x2b6fd6);
    addTrim(FIELD_L, new THREE.Vector3(0, CEILING - 0.5, z), 0, 0x1b3f80);
  });

  // End walls with a goal-shaped opening, plus the goal box behind
  function buildEnd(sign, team) {
    const g = new THREE.Group();
    const x = sign * HALF_L;
    const sideW = (FIELD_W - GOAL_W) / 2;

    // Panels either side of the mouth
    [-1, 1].forEach(s => {
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(sideW, CEILING), glassMat);
      panel.position.set(x, CEILING / 2, s * (HALF_GOAL_W + sideW / 2));
      panel.rotation.y = sign > 0 ? Math.PI : 0;
      g.add(panel);

      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.8, 4, sideW), plateMat);
      plate.position.set(x, 2, s * (HALF_GOAL_W + sideW / 2));
      g.add(plate);
    });

    // Panel above the mouth
    const top = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_W, CEILING - GOAL_H), glassMat);
    top.position.set(x, GOAL_H + (CEILING - GOAL_H) / 2, 0);
    top.rotation.y = sign > 0 ? Math.PI : 0;
    g.add(top);

    // Goal frame
    const frameMat = new THREE.MeshStandardMaterial({
      color: TEAM_COLOR[team], emissive: TEAM_COLOR[team], emissiveIntensity: 0.75,
      roughness: 0.35, metalness: 0.6,
    });
    const postR = 0.7;
    [-HALF_GOAL_W, HALF_GOAL_W].forEach(z => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(postR, postR, GOAL_H, 8), frameMat);
      post.position.set(x, GOAL_H / 2, z);
      g.add(post);
    });
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(postR, postR, GOAL_W + postR * 2, 8), frameMat);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(x, GOAL_H, 0);
    g.add(bar);

    // Goal box: back wall, sides, roof — all netting
    const net = netTex.clone();
    net.needsUpdate = true;
    net.repeat.set(6, 3);
    const netMat = new THREE.MeshBasicMaterial({
      map: net, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false,
    });

    const back = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_W, GOAL_H), netMat);
    back.position.set(x + sign * GOAL_DEPTH, GOAL_H / 2, 0);
    back.rotation.y = sign > 0 ? Math.PI : 0;
    g.add(back);

    [-1, 1].forEach(s => {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_DEPTH, GOAL_H), netMat);
      side.position.set(x + sign * GOAL_DEPTH / 2, GOAL_H / 2, s * HALF_GOAL_W);
      side.rotation.y = Math.PI / 2;
      g.add(side);
    });

    const roof = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_DEPTH, GOAL_W), netMat);
    roof.rotation.x = Math.PI / 2;
    roof.position.set(x + sign * GOAL_DEPTH / 2, GOAL_H, 0);
    g.add(roof);

    // Glowing back-of-net wash
    const wash = new THREE.Mesh(
      new THREE.PlaneGeometry(GOAL_W, GOAL_H),
      new THREE.MeshBasicMaterial({
        color: TEAM_COLOR[team], transparent: true, opacity: 0.16,
        side: THREE.DoubleSide, depthWrite: false,
      })
    );
    wash.position.set(x + sign * (GOAL_DEPTH - 0.4), GOAL_H / 2, 0);
    wash.rotation.y = sign > 0 ? Math.PI : 0;
    g.add(wash);

    arena.add(g);
    return g;
  }
  buildEnd(-1, 'blue');
  buildEnd(1, 'orange');

  // Ceiling — faint grid so aerials have a visible reference
  const ceilTex = netTex.clone();
  ceilTex.needsUpdate = true;
  ceilTex.repeat.set(20, 13);
  const ceil = new THREE.Mesh(
    new THREE.PlaneGeometry(FIELD_L, FIELD_W),
    new THREE.MeshBasicMaterial({ map: ceilTex, transparent: true, opacity: 0.10, side: THREE.DoubleSide, depthWrite: false })
  );
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = CEILING;
  arena.add(ceil);

  // Stands
  const crowd = crowdTex.clone();
  crowd.needsUpdate = true;
  crowd.repeat.set(8, 2);
  // The surroundings fill a lot of screen, so keep them unlit and low-poly —
  // they are pure backdrop and never receive meaningful light.
  const standMat = new THREE.MeshBasicMaterial({ map: crowd, side: THREE.BackSide, fog: true });
  const stands = new THREE.Mesh(new THREE.CylinderGeometry(175, 205, 78, 24, 1, true), standMat);
  stands.position.y = 34;
  scene.add(stands);

  const bowlMat = new THREE.MeshBasicMaterial({ color: 0x0c1222, side: THREE.BackSide, fog: true });
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(210, 210, 200, 20, 1, true), bowlMat);
  bowl.position.y = 60;
  scene.add(bowl);

  const bowlFloor = new THREE.Mesh(
    new THREE.CircleGeometry(210, 24),
    new THREE.MeshBasicMaterial({ color: 0x0a0f1c, fog: true })
  );
  bowlFloor.rotation.x = -Math.PI / 2;
  bowlFloor.position.y = -0.6;
  scene.add(bowlFloor);

  // ── Boost pads ──
  const padMeshes = [];
  BOOST_PADS.forEach(pad => {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(BOOST_PAD_R, 0.32, 6, 16),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.18;
    g.add(ring);

    const glow = new THREE.Mesh(
      new THREE.CircleGeometry(BOOST_PAD_R * 0.92, 16),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.22, depthWrite: false })
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.1;
    g.add(glow);

    const pip = new THREE.Mesh(
      new THREE.ConeGeometry(1.05, 2.6, 4),
      new THREE.MeshBasicMaterial({ color: 0xfde68a })
    );
    pip.position.y = 2.2;
    g.add(pip);
    g.userData.pip = pip;

    g.position.set(pad.x, 0, pad.z);
    arena.add(g);
    padMeshes.push(g);
  });

  // ═══════════════════════════════════════
  // Vehicles & ball meshes
  // ═══════════════════════════════════════
  const glassCarMat = new THREE.MeshStandardMaterial({
    color: 0x0e1626, roughness: 0.12, metalness: 0.5, transparent: true, opacity: 0.85,
  });

  // Vehicle meshes are rebuilt whenever a loadout changes, so every material and
  // canvas texture they own has to be released explicitly.
  function disposeVehicleMesh(root) {
    root.traverse(o => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach(m => {
        if (m.map && m.map.isCanvasTexture) m.map.dispose();
        m.dispose();
      });
    });
  }

  // ── Decals ──
  // Painted onto the body texture rather than added as geometry: box UVs give
  // every face the full 0..1 square, so one canvas covers the whole shell.
  const DECAL_PAINTERS = {
    none() {},

    stripes(g, s, accent) {
      g.fillStyle = accent;
      g.fillRect(0, s * 0.38, s, s * 0.075);
      g.fillRect(0, s * 0.545, s, s * 0.075);
    },

    flames(g, s, accent) {
      g.fillStyle = accent;
      for (let i = 0; i < 5; i++) {
        const y = s * (0.12 + i * 0.19);
        g.beginPath();
        g.moveTo(0, y);
        g.quadraticCurveTo(s * 0.3, y - s * 0.09, s * 0.55, y - s * 0.02);
        g.quadraticCurveTo(s * 0.34, y + s * 0.03, s * 0.62, y + s * 0.05);
        g.quadraticCurveTo(s * 0.24, y + s * 0.1, 0, y + s * 0.09);
        g.closePath();
        g.fill();
      }
    },

    chevron(g, s, accent) {
      g.strokeStyle = accent;
      g.lineWidth = s * 0.045;
      for (let i = -1; i < 6; i++) {
        const x = s * (i * 0.2);
        g.beginPath();
        g.moveTo(x, s * 0.18);
        g.lineTo(x + s * 0.13, s * 0.5);
        g.lineTo(x, s * 0.82);
        g.stroke();
      }
    },

    spots(g, s, accent) {
      g.fillStyle = accent;
      // Deterministic lattice with a per-row offset — looks scattered, no RNG.
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 6; c++) {
          const x = s * ((c + (r % 2 ? 0.5 : 0)) / 6 + 0.08);
          const y = s * (r / 6 + 0.08);
          g.beginPath();
          g.arc(x, y, s * (0.035 + ((r + c) % 3) * 0.012), 0, Math.PI * 2);
          g.fill();
        }
      }
    },

    checker(g, s, accent) {
      g.fillStyle = accent;
      const n = 8, q = s / n;
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if ((r + c) % 2) g.fillRect(c * q, r * q, q, q);
        }
      }
    },

    bolt(g, s, accent) {
      g.fillStyle = accent;
      g.beginPath();
      g.moveTo(s * 0.14, s * 0.5);
      g.lineTo(s * 0.52, s * 0.2);
      g.lineTo(s * 0.44, s * 0.45);
      g.lineTo(s * 0.86, s * 0.36);
      g.lineTo(s * 0.44, s * 0.8);
      g.lineTo(s * 0.54, s * 0.55);
      g.closePath();
      g.fill();
    },
  };

  function makeBodyTexture(paint, accent, decal) {
    const S = 256;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const g = c.getContext('2d');
    g.fillStyle = paint;
    g.fillRect(0, 0, S, S);
    (DECAL_PAINTERS[decal] || DECAL_PAINTERS.none)(g, S, accent);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return tex;
  }

  // ── Wheels ──
  function makeWheel(radius, width, style, rimColor) {
    const g = new THREE.Group();

    const tyre = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, width, 12),
      new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.9, metalness: 0.06 })
    );
    tyre.rotation.x = Math.PI / 2;
    g.add(tyre);

    const rimMat = new THREE.MeshStandardMaterial({
      color: rimColor, roughness: 0.24, metalness: 0.9,
      emissive: rimColor, emissiveIntensity: 0.10,
    });

    const hubR = radius * 0.3;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(hubR, hubR, width + 0.08, 10), rimMat);
    hub.rotation.x = Math.PI / 2;
    g.add(hub);

    const rimR = radius * 0.7;
    if (style === 'dish') {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(rimR, rimR, width * 0.62, 18), rimMat);
      disc.rotation.x = Math.PI / 2;
      g.add(disc);
    } else {
      const spokeCount = { spoke5: 5, spoke6: 6, mesh: 12, blade: 3 }[style] || 6;
      const spokeH = style === 'blade' ? radius * 0.4 : (style === 'mesh' ? radius * 0.09 : radius * 0.2);
      for (let i = 0; i < spokeCount; i++) {
        const a = (i / spokeCount) * Math.PI * 2;
        const sp = new THREE.Mesh(
          new THREE.BoxGeometry(rimR, spokeH, width * 0.55),
          rimMat
        );
        sp.position.set(Math.cos(a) * rimR * 0.5, Math.sin(a) * rimR * 0.5, 0);
        sp.rotation.z = a + (style === 'blade' ? 0.45 : 0);
        g.add(sp);
      }
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(rimR, radius * 0.07, 6, 18),
        rimMat
      );
      g.add(ring);
    }
    return g;
  }

  // ── Toppers ──
  // Sit on the roof; `scale` keeps a monster-truck hat proportional to the cab.
  function makeTopper(kind, accentHex, scale) {
    if (!kind || kind === 'none') return null;
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: accentHex, roughness: 0.4, metalness: 0.5,
      emissive: accentHex, emissiveIntensity: 0.2,
    });

    if (kind === 'antenna') {
      const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 2.2, 5),
        new THREE.MeshStandardMaterial({ color: 0x9aa3b2, roughness: 0.35, metalness: 0.85 })
      );
      rod.position.y = 1.1;
      g.add(rod);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.5), new THREE.MeshStandardMaterial({
        color: accentHex, roughness: 0.6, metalness: 0.1, side: THREE.DoubleSide,
        emissive: accentHex, emissiveIntensity: 0.25,
      }));
      flag.position.set(0.42, 1.85, 0);
      g.add(flag);
    } else if (kind === 'cone') {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.3, 10), mat);
      cone.position.y = 0.65;
      g.add(cone);
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.12, 1.15), mat);
      base.position.y = 0.06;
      g.add(base);
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.36, 0.22, 10),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5, metalness: 0.1 })
      );
      band.position.y = 0.62;
      g.add(band);
    } else if (kind === 'crown') {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.32, 10, 1, true), mat);
      band.position.y = 0.16;
      g.add(band);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.55, 5), mat);
        spike.position.set(Math.cos(a) * 0.55, 0.55, Math.sin(a) * 0.55);
        g.add(spike);
      }
    } else if (kind === 'fin') {
      // 4-sided cone squashed on Z: base points land on ±X, giving a blade
      // that runs along the car rather than across it.
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.35, 4), mat);
      fin.scale.set(1, 1, 0.26);
      fin.position.y = 0.66;
      g.add(fin);
    } else if (kind === 'mohawk') {
      for (let i = 0; i < 6; i++) {
        const h = 0.85 - Math.abs(i - 2.5) * 0.16;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.17, h, 4), mat);
        spike.position.set((i - 2.5) * 0.34, h / 2, 0);
        g.add(spike);
      }
    }

    g.scale.setScalar(scale);
    return g;
  }

  // ── Bodies ──
  // Every variant stays inside the same collision box; only the silhouette
  // changes. Each returns {x, y} — the roof point a topper mounts at, which
  // moves with the cab (the hauler's sits forward, over the nose).
  function buildCarBody(grp, body, dims, mats) {
    const { len, wid, hgt } = dims;
    const { bodyMat, trimMat, glassMat } = mats;
    const add = (mesh, cast) => { mesh.castShadow = cast !== false; grp.add(mesh); return mesh; };

    if (body === 'dominus') {
      add(new THREE.Mesh(new THREE.BoxGeometry(len, hgt * 0.5, wid), bodyMat));
      const hood = add(new THREE.Mesh(new THREE.BoxGeometry(len * 0.4, hgt * 0.26, wid * 0.94), bodyMat));
      hood.position.set(len * 0.3, hgt * 0.34, 0);
      const cabin = add(new THREE.Mesh(new THREE.BoxGeometry(len * 0.3, hgt * 0.36, wid * 0.74), glassMat));
      cabin.position.set(-len * 0.16, hgt * 0.42, 0);
      const wing = add(new THREE.Mesh(new THREE.BoxGeometry(len * 0.2, 0.16, wid * 1.02), trimMat));
      wing.position.set(-len * 0.42, hgt * 0.4, 0);
      [-1, 1].forEach(s => {
        const skirt = add(new THREE.Mesh(new THREE.BoxGeometry(len * 0.72, 0.22, 0.14), trimMat), false);
        skirt.position.set(0, -hgt * 0.2, s * (wid / 2 + 0.02));
      });
      return { x: -len * 0.16, y: hgt * 0.62 };
    }

    if (body === 'breakout') {
      add(new THREE.Mesh(new THREE.BoxGeometry(len * 0.86, hgt * 0.54, wid), bodyMat));
      const nose = add(new THREE.Mesh(new THREE.ConeGeometry(wid * 0.5, len * 0.34, 4), bodyMat));
      nose.rotation.z = -Math.PI / 2;
      nose.rotation.x = Math.PI / 4;
      nose.position.set(len * 0.42, -hgt * 0.06, 0);
      nose.scale.set(1, 1, 0.62);
      const cabin = add(new THREE.Mesh(new THREE.BoxGeometry(len * 0.34, hgt * 0.4, wid * 0.6), glassMat));
      cabin.position.set(-len * 0.04, hgt * 0.44, 0);
      const wing = add(new THREE.Mesh(new THREE.BoxGeometry(len * 0.1, 0.16, wid * 1.06), trimMat));
      wing.position.set(-len * 0.44, hgt * 0.85, 0);
      [-1, 1].forEach(s => {
        const stalk = add(new THREE.Mesh(new THREE.BoxGeometry(0.26, hgt * 0.6, 0.2), trimMat));
        stalk.position.set(-len * 0.44, hgt * 0.55, s * wid * 0.32);
      });
      return { x: -len * 0.04, y: hgt * 0.66 };
    }

    if (body === 'plank') {
      add(new THREE.Mesh(new THREE.BoxGeometry(len, hgt * 0.4, wid * 1.05), bodyMat));
      const deck = add(new THREE.Mesh(new THREE.BoxGeometry(len * 0.66, hgt * 0.16, wid * 0.8), bodyMat));
      deck.position.y = hgt * 0.27;
      const canopy = add(new THREE.Mesh(new THREE.BoxGeometry(len * 0.26, hgt * 0.2, wid * 0.6), glassMat));
      canopy.position.set(-len * 0.02, hgt * 0.44, 0);
      const lip = add(new THREE.Mesh(new THREE.BoxGeometry(len * 0.08, 0.14, wid * 1.05), trimMat));
      lip.position.set(-len * 0.48, hgt * 0.3, 0);
      [-1, 1].forEach(s => {
        const rail = add(new THREE.Mesh(new THREE.BoxGeometry(len * 0.9, 0.16, 0.12), trimMat), false);
        rail.position.set(0, hgt * 0.1, s * (wid * 0.525 + 0.02));
      });
      return { x: -len * 0.02, y: hgt * 0.55 };
    }

    if (body === 'roadster') {
      add(new THREE.Mesh(new THREE.BoxGeometry(len * 0.82, hgt * 0.56, wid * 0.92), bodyMat));
      // Rounded nose and tail caps give the boxy shell a curved profile
      [[len * 0.41, 1], [-len * 0.41, -1]].forEach(([x]) => {
        const cap = add(new THREE.Mesh(new THREE.CylinderGeometry(hgt * 0.28, hgt * 0.28, wid * 0.92, 12), bodyMat));
        cap.rotation.x = Math.PI / 2;
        cap.position.set(x, 0, 0);
      });
      const dome = add(new THREE.Mesh(new THREE.SphereGeometry(wid * 0.38, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), glassMat));
      dome.scale.set(1.15, 0.9, 1);
      dome.position.set(-len * 0.06, hgt * 0.26, 0);
      [-1, 1].forEach(s => {
        [len * 0.32, -len * 0.32].forEach(fx => {
          const fender = add(new THREE.Mesh(new THREE.TorusGeometry(wid * 0.3, 0.16, 5, 10, Math.PI), trimMat), false);
          fender.rotation.y = Math.PI / 2;
          fender.position.set(fx, -hgt * 0.1, s * wid * 0.47);
        });
      });
      return { x: -len * 0.06, y: hgt * 0.88 };
    }

    // octane — the original silhouette
    add(new THREE.Mesh(new THREE.BoxGeometry(len, hgt * 0.62, wid), bodyMat));
    const nose = add(new THREE.Mesh(new THREE.BoxGeometry(len * 0.26, hgt * 0.34, wid * 0.9), bodyMat));
    nose.position.set(len * 0.44, -hgt * 0.12, 0);
    const cabin = add(new THREE.Mesh(new THREE.BoxGeometry(len * 0.42, hgt * 0.42, wid * 0.78), glassMat));
    cabin.position.set(-len * 0.05, hgt * 0.5, 0);
    const wing = add(new THREE.Mesh(new THREE.BoxGeometry(len * 0.12, 0.18, wid * 1.0), trimMat));
    wing.position.set(-len * 0.46, hgt * 0.6, 0);
    [-1, 1].forEach(s => {
      const stalk = add(new THREE.Mesh(new THREE.BoxGeometry(0.3, hgt * 0.42, 0.22), trimMat), false);
      stalk.position.set(-len * 0.46, hgt * 0.36, s * wid * 0.36);
      const flash = add(new THREE.Mesh(new THREE.BoxGeometry(len * 0.7, 0.2, 0.12), trimMat), false);
      flash.position.set(0, -hgt * 0.05, s * (wid / 2 + 0.02));
    });
    return { x: -len * 0.05, y: hgt * 0.72 };
  }

  function buildMonsterBody(grp, body, dims, mats) {
    const { len, wid, hgt } = dims;
    const { bodyMat, trimMat, glassMat } = mats;
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.7, metalness: 0.4 });
    const add = (mesh, cast) => { mesh.castShadow = cast !== false; grp.add(mesh); return mesh; };

    // Every monster body rides on the same visible frame rails
    [-1, 1].forEach(s => {
      const rail = add(new THREE.Mesh(new THREE.BoxGeometry(len * 0.9, 0.3, 0.3), frameMat), false);
      rail.position.set(0, -0.7, s * wid * 0.34);
    });

    if (body === 'crusher') {
      const chassis = add(new THREE.Mesh(new THREE.BoxGeometry(len, hgt * 0.5, wid * 0.94), bodyMat));
      chassis.position.y = 0.45;
      const cab = add(new THREE.Mesh(new THREE.BoxGeometry(len * 0.38, hgt * 0.42, wid * 0.8), bodyMat));
      cab.position.set(-len * 0.1, hgt * 0.46 + 0.45, 0);
      const wind = add(new THREE.Mesh(new THREE.BoxGeometry(0.25, hgt * 0.3, wid * 0.66), glassMat), false);
      wind.position.set(-len * 0.1 + len * 0.19, hgt * 0.48 + 0.45, 0);
      // Bull bar
      const barY = 0.2;
      const front = add(new THREE.Mesh(new THREE.BoxGeometry(0.3, hgt * 0.7, wid * 0.9), trimMat));
      front.position.set(len * 0.52, barY, 0);
      [-1, 0, 1].forEach(s => {
        const v = add(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, hgt * 0.7, 6), trimMat), false);
        v.position.set(len * 0.52, barY, s * wid * 0.3);
      });
      // Roof light bar
      const lightBar = add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, wid * 0.7), trimMat), false);
      lightBar.position.set(-len * 0.1, hgt * 0.68 + 0.45, 0);
      for (let i = -2; i <= 2; i++) {
        const lamp = new THREE.Mesh(
          new THREE.SphereGeometry(0.2, 6, 5),
          new THREE.MeshBasicMaterial({ color: 0xfff4d0 })
        );
        lamp.position.set(-len * 0.1 + 0.2, hgt * 0.68 + 0.45, i * wid * 0.16);
        grp.add(lamp);
      }
      return { x: -len * 0.1, y: hgt * 0.73 + 0.45 };
    }

    if (body === 'hauler') {
      const chassis = add(new THREE.Mesh(new THREE.BoxGeometry(len, hgt * 0.42, wid * 0.86), bodyMat));
      chassis.position.y = 0.45;
      const cab = add(new THREE.Mesh(new THREE.BoxGeometry(len * 0.34, hgt * 0.56, wid * 0.8), bodyMat));
      cab.position.set(len * 0.16, hgt * 0.48 + 0.45, 0);
      const wind = add(new THREE.Mesh(new THREE.BoxGeometry(0.25, hgt * 0.34, wid * 0.66), glassMat), false);
      wind.position.set(len * 0.33, hgt * 0.5 + 0.45, 0);
      // Flat bed with low side walls
      [-1, 1].forEach(s => {
        const wall = add(new THREE.Mesh(new THREE.BoxGeometry(len * 0.44, hgt * 0.26, 0.2), bodyMat), false);
        wall.position.set(-len * 0.24, hgt * 0.34 + 0.45, s * wid * 0.42);
      });
      const tail = add(new THREE.Mesh(new THREE.BoxGeometry(0.2, hgt * 0.26, wid * 0.86), bodyMat), false);
      tail.position.set(-len * 0.46, hgt * 0.34 + 0.45, 0);
      // Exhaust stacks behind the cab
      [-1, 1].forEach(s => {
        const stack = add(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, hgt * 0.9, 6), trimMat), false);
        stack.position.set(len * 0.02, hgt * 0.62 + 0.45, s * wid * 0.34);
      });
      return { x: len * 0.16, y: hgt * 0.78 + 0.45 };
    }

    // stomper — the original monster silhouette
    const chassis = add(new THREE.Mesh(new THREE.BoxGeometry(len, hgt * 0.62, wid * 0.82), bodyMat));
    chassis.position.y = 0.5;
    const cab = add(new THREE.Mesh(new THREE.BoxGeometry(len * 0.44, hgt * 0.5, wid * 0.72), bodyMat));
    cab.position.set(-len * 0.06, hgt * 0.55 + 0.5, 0);
    const wind = add(new THREE.Mesh(new THREE.BoxGeometry(0.25, hgt * 0.34, wid * 0.6), glassMat), false);
    wind.position.set(-len * 0.06 + len * 0.22, hgt * 0.58 + 0.5, 0);
    [-1, 1].forEach(s => {
      const bar = add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, hgt * 0.8, 6), trimMat), false);
      bar.position.set(-len * 0.3, hgt * 0.5 + 0.5, s * wid * 0.3);
    });
    return { x: -len * 0.06, y: hgt * 0.8 + 0.5 };
  }

  function makeCarMesh(team, type, cfg) {
    const grp = new THREE.Group();
    const isMon = type === 'monster';
    cfg = cfg || defaultLoadout(isMon ? 'monster' : 'car');

    const paintHex = resolveColor(cfg.paint, team, false);
    const accentHex = resolveColor(cfg.accent, team, true);
    const boostHex = resolveColor(cfg.boost, team, false);
    const finish = finishOf(cfg.finish);

    const bodyMat = new THREE.MeshStandardMaterial({
      map: makeBodyTexture(paintHex, accentHex, cfg.decal),
      roughness: finish.roughness,
      metalness: finish.metalness,
      emissive: new THREE.Color(paintHex),
      emissiveIntensity: finish.emissive,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: accentHex, roughness: 0.3, metalness: 0.7,
      emissive: accentHex, emissiveIntensity: 0.35,
    });
    const glassMat = glassCarMat.clone();

    const len = isMon ? MON_LEN : CAR_LEN;
    const wid = isMon ? MON_WID : CAR_WID;
    const hgt = isMon ? MON_HGT : CAR_HGT;
    const dims = { len, wid, hgt };
    const mats = { bodyMat, trimMat, glassMat };

    const roof = isMon
      ? buildMonsterBody(grp, cfg.body, dims, mats)
      : buildCarBody(grp, cfg.body, dims, mats);

    // Headlights
    [-1, 1].forEach(s => {
      const hl = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.36, 0.7),
        new THREE.MeshBasicMaterial({ color: 0xfff4d0 })
      );
      hl.position.set(len * (isMon ? 0.5 : 0.55), isMon ? 0.35 : -hgt * 0.08, s * wid * 0.3);
      grp.add(hl);
    });

    // Topper
    const topper = makeTopper(cfg.topper, accentHex, isMon ? 1.25 : 1);
    if (topper) {
      topper.position.set(roof.x, roof.y, 0);
      grp.add(topper);
    }

    // Wheels
    const wheelR = isMon ? 2.15 : 1.0;
    const wheelWid = isMon ? 1.35 : 0.75;
    const wheelX = len * (isMon ? 0.32 : 0.33);
    const wheelZ = wid / 2 + (isMon ? 0.35 : -0.05);
    const wheelY = isMon ? -MON_REST_Y + wheelR : -CAR_REST_Y + wheelR;
    const wheels = [];
    [[wheelX, wheelZ], [wheelX, -wheelZ], [-wheelX, wheelZ], [-wheelX, -wheelZ]].forEach(([wx, wz]) => {
      const w = makeWheel(wheelR, wheelWid, cfg.wheel, cfg.rim);
      w.position.set(wx, wheelY, wz);
      grp.add(w);
      wheels.push(w);
    });

    // Boost flame (hidden unless boosting) — tinted by the loadout, with a
    // near-white core so any boost colour still reads as hot.
    const coreHex = '#' + new THREE.Color(boostHex).lerp(new THREE.Color(0xffffff), 0.7).getHexString();

    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(isMon ? 1.0 : 0.75, isMon ? 4.5 : 3.6, 6),
      new THREE.MeshBasicMaterial({
        color: boostHex, transparent: true, opacity: 0.9,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    flame.rotation.z = Math.PI / 2;      // point backwards along -X
    flame.position.set(-len / 2 - (isMon ? 2.0 : 1.6), isMon ? 0.4 : -0.1, 0);
    flame.visible = false;
    grp.add(flame);

    const flameCore = new THREE.Mesh(
      new THREE.ConeGeometry(isMon ? 0.5 : 0.36, isMon ? 2.8 : 2.2, 6),
      new THREE.MeshBasicMaterial({
        color: coreHex, transparent: true, opacity: 0.95,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    flameCore.rotation.z = Math.PI / 2;
    flameCore.position.set(-len / 2 - (isMon ? 1.3 : 1.0), isMon ? 0.4 : -0.1, 0);
    flameCore.visible = false;
    grp.add(flameCore);

    grp.userData.wheels = wheels;
    grp.userData.flame = flame;
    grp.userData.flameCore = flameCore;
    grp.userData.wheelR = wheelR;
    grp.userData.boostHex = boostHex;
    grp.userData.coreHex = coreHex;
    return grp;
  }

  // Ball
  const ballMesh = new THREE.Mesh(
    new THREE.SphereGeometry(BALL_R, 24, 16),
    new THREE.MeshStandardMaterial({
      map: ballTex, roughness: 0.42, metalness: 0.18,
      emissive: 0x223044, emissiveIntensity: 0.3,
    })
  );
  ballMesh.castShadow = true;
  scene.add(ballMesh);

  // Heatseeker glow shell around the ball
  const ballGlow = new THREE.Mesh(
    new THREE.SphereGeometry(BALL_R * 1.28, 12, 10),
    new THREE.MeshBasicMaterial({
      color: 0xff5522, transparent: true, opacity: 0.35,
      blending: THREE.AdditiveBlending, depthWrite: false,
    })
  );
  ballGlow.visible = false;
  scene.add(ballGlow);

  // Ground marker under the ball — makes height readable at a glance
  const ballMarker = new THREE.Mesh(
    new THREE.RingGeometry(BALL_R * 0.75, BALL_R * 1.05, 20),
    new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.35,
      side: THREE.DoubleSide, depthWrite: false,
    })
  );
  ballMarker.rotation.x = -Math.PI / 2;
  ballMarker.position.y = 0.08;
  scene.add(ballMarker);

  // ═══════════════════════════════════════
  // Particles — two point clouds (additive sparks, soft smoke)
  // ═══════════════════════════════════════
  const MAX_PARTICLES = 1000;
  let particles = [];

  function makePoints(blending, depthWrite) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_PARTICLES * 3), 3));
    geo.setAttribute('pcolor', new THREE.BufferAttribute(new Float32Array(MAX_PARTICLES * 3), 3));
    geo.setAttribute('psize', new THREE.BufferAttribute(new Float32Array(MAX_PARTICLES), 1));
    geo.setAttribute('palpha', new THREE.BufferAttribute(new Float32Array(MAX_PARTICLES), 1));
    geo.setDrawRange(0, 0);

    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: sparkTex } },
      vertexShader: `
        attribute vec3 pcolor;
        attribute float psize;
        attribute float palpha;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = pcolor;
          vAlpha = palpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = psize * (260.0 / max(-mv.z, 1.0));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform sampler2D map;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec4 t = texture2D(map, gl_PointCoord);
          float a = t.a * vAlpha;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vColor, a);
        }
      `,
      transparent: true,
      depthWrite: depthWrite,
      blending: blending,
    });

    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    scene.add(pts);
    return pts;
  }

  const sparkPoints = makePoints(THREE.AdditiveBlending, false);
  const smokePoints = makePoints(THREE.NormalBlending, false);

  const _c = new THREE.Color();
  function addParticle(x, y, z, vx, vy, vz, life, color, size, opts) {
    if (particles.length >= MAX_PARTICLES) particles.shift();
    _c.set(color);
    particles.push({
      x, y, z, vx, vy, vz,
      life, maxLife: life,
      r: _c.r, g: _c.g, b: _c.b,
      size,
      gravity: opts && opts.gravity !== undefined ? opts.gravity : 0.012,
      drag: opts && opts.drag !== undefined ? opts.drag : 0.97,
      smoke: !!(opts && opts.smoke),
      bounce: !!(opts && opts.bounce),
    });
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vy -= p.gravity * dt;
      p.vx *= Math.pow(p.drag, dt);
      p.vy *= Math.pow(p.drag, dt);
      p.vz *= Math.pow(p.drag, dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.2) {
        if (p.bounce && p.vy < 0) { p.y = 0.2; p.vy *= -0.35; p.vx *= 0.7; p.vz *= 0.7; }
        else { p.y = 0.2; p.vy = 0; }
      }
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function syncParticleBuffers() {
    let si = 0, mi = 0;
    const sp = sparkPoints.geometry.attributes;
    const mp = smokePoints.geometry.attributes;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const t = Math.max(p.life / p.maxLife, 0);
      const target = p.smoke ? mp : sp;
      const idx = p.smoke ? mi : si;
      if (idx >= MAX_PARTICLES) continue;

      target.position.array[idx * 3] = p.x;
      target.position.array[idx * 3 + 1] = p.y;
      target.position.array[idx * 3 + 2] = p.z;
      target.pcolor.array[idx * 3] = p.r;
      target.pcolor.array[idx * 3 + 1] = p.g;
      target.pcolor.array[idx * 3 + 2] = p.b;
      // Smoke swells as it fades; sparks shrink
      target.psize.array[idx] = p.smoke ? p.size * (1.6 - t * 0.6) : p.size * (0.35 + t * 0.65);
      target.palpha.array[idx] = p.smoke ? t * 0.55 : t;

      if (p.smoke) mi++; else si++;
    }

    sparkPoints.geometry.setDrawRange(0, si);
    smokePoints.geometry.setDrawRange(0, mi);

    // Upload only the slice actually in use — re-sending the whole 1000-particle
    // buffer every frame was pure waste when a handful of sparks are alive.
    const upload = (attrs, count) => {
      ['position', 'pcolor', 'psize', 'palpha'].forEach(k => {
        const a = attrs[k];
        a.updateRange.offset = 0;
        a.updateRange.count = count * a.itemSize;
        a.needsUpdate = true;
      });
    };
    upload(sp, si);
    upload(mp, mi);
  }

  // ═══════════════════════════════════════
  // Game state
  // ═══════════════════════════════════════
  let mode = 'pvai';
  let difficulty = 'medium';
  let monsterRole = 'monster';
  let teamNames = { blue: 'BLUE', orange: 'ORANGE' };
  let gameRunning = false;
  let countdown = 0;
  let matchTime = MATCH_DURATION;
  let lastTime = 0;
  let animFrame = null;
  let ballCam = true;

  const keys = {};
  const scores = { blue: 0, orange: 0 };

  let ball, blue, orange, blue2, orange2;
  let allCars = [], blueCars = [], orangeCars = [];
  let boostPadTimers = [];
  let goalScoredPause = 0;

  let hsTargetTeam = null;
  let hsHitCount = 0;

  function isHeatseeker() { return mode === 'heatseeker' || mode === 'heatseeker2v2'; }
  function isMonster() { return mode === 'monster' || mode === 'monster2v2'; }
  function is2v2() { return mode === '2v2' || mode === 'heatseeker2v2' || mode === 'monster2v2'; }
  function isSplitScreen() { return mode === 'pvp'; }

  const carPool = [];
  function createCar(x, z, yaw, team, vehicleType) {
    const isMon = vehicleType === 'monster';
    const cfg = loadoutFor(team, vehicleType);
    const mesh = makeCarMesh(team, vehicleType || 'car', cfg);
    scene.add(mesh);
    carPool.push(mesh);

    const restY = isMon ? MON_REST_Y : CAR_REST_Y;
    const car = {
      pos: new THREE.Vector3(x, restY, z),
      vel: new THREE.Vector3(0, 0, 0),
      yaw, pitch: 0, roll: 0,
      quat: new THREE.Quaternion(),
      team,
      vehicleType: vehicleType || 'car',
      len: isMon ? MON_LEN : CAR_LEN,
      wid: isMon ? MON_WID : CAR_WID,
      hgt: isMon ? MON_HGT : CAR_HGT,
      restY,
      boost: BOOST_MAX,
      onGround: true,
      jumpsLeft: 2,
      jumpHeld: false,
      dodgeTimer: 0,
      dodgeAxis: new THREE.Vector2(0, 0),
      airTime: 0,
      alive: true,
      respawnTimer: 0,
      boosting: false,
      wheelSpin: 0,
      spawn: { x, z, yaw },
      mesh,
      boostHex: mesh.userData.boostHex,
      boostCoreHex: mesh.userData.coreHex,
    };
    updateCarQuat(car);
    return car;
  }

  const _euler = new THREE.Euler(0, 0, 0, 'YZX');
  function updateCarQuat(car) {
    _euler.set(car.roll, -car.yaw, car.pitch, 'YZX');
    car.quat.setFromEuler(_euler);
  }

  // Forward vector from yaw+pitch (matches the YZX euler above)
  const _fwd = new THREE.Vector3();
  function forwardOf(car) {
    const cp = Math.cos(car.pitch);
    return _fwd.set(cp * Math.cos(car.yaw), Math.sin(car.pitch), cp * Math.sin(car.yaw));
  }

  function resetCar(car) {
    car.pos.set(car.spawn.x, car.restY, car.spawn.z);
    car.vel.set(0, 0, 0);
    car.yaw = car.spawn.yaw;
    car.pitch = 0; car.roll = 0;
    car.boost = BOOST_MAX;
    car.onGround = true;
    car.jumpsLeft = 2;
    car.dodgeTimer = 0;
    car.airTime = 0;
    car.alive = true;
    car.respawnTimer = 0;
    car.mesh.visible = true;
    updateCarQuat(car);
  }

  function createBall() {
    return { pos: new THREE.Vector3(0, BALL_R + 6, 0), vel: new THREE.Vector3(0, 0, 0), r: BALL_R, spin: new THREE.Vector3() };
  }

  function resetPositions() {
    allCars.forEach(resetCar);
    ball.pos.set(0, BALL_R + 8, 0);
    ball.vel.set(0, 0, 0);
    ball.spin.set(0, 0, 0);
    hsTargetTeam = null;
    hsHitCount = 0;
    boostPadTimers = BOOST_PADS.map(() => 0);
    padMeshes.forEach(m => { m.visible = true; });
  }

  function clearCars() {
    // Restarts rebuild every vehicle, so release the old GPU resources too
    carPool.forEach(m => {
      disposeVehicleMesh(m);
      scene.remove(m);
    });
    carPool.length = 0;
  }

  function buildCarLists() {
    if (is2v2()) {
      blueCars = [blue, blue2];
      orangeCars = [orange, orange2];
    } else {
      blueCars = [blue];
      orangeCars = [orange];
    }
    allCars = blueCars.concat(orangeCars);
  }

  function init() {
    clearCars();
    ball = createBall();

    let blueType = 'car', orangeType = 'car';
    if (isMonster()) {
      if (monsterRole === 'monster') { blueType = 'monster'; orangeType = 'car'; }
      else { blueType = 'car'; orangeType = 'monster'; }
    }

    blue = createCar(-46, 0, 0, 'blue', blueType);
    orange = createCar(46, 0, Math.PI, 'orange', orangeType);
    if (is2v2()) {
      blue2 = createCar(-62, -22, 0, 'blue', blueType);
      orange2 = createCar(62, 22, Math.PI, 'orange', orangeType);
    } else {
      blue2 = null;
      orange2 = null;
    }

    buildCarLists();
    scores.blue = 0;
    scores.orange = 0;
    matchTime = MATCH_DURATION;
    particles = [];
    explosionTimer = 0;
    explodingCars = [];
    carExploded = false;
    victoryLap = false;
    victoryLapCars = [];
    victoryLapT = 0;
    victoryLapTimer = 0;

    cameras.forEach(c => { c.userData.initialized = false; });

    resetPositions();
    updateHUD();
    sizeCanvas();
  }

  // ═══════════════════════════════════════
  // Canvas sizing
  // ═══════════════════════════════════════
  const isTouchDevice = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  let VW = 800, VH = 500;

  function isLandscape() { return window.innerWidth > window.innerHeight; }

  function getHudHeight() {
    if (isTouchDevice && isLandscape() && window.innerHeight <= 500) return 28;
    return 70;
  }

  function getTouchReserve() {
    if (!isTouchDevice) return 0;
    if (isLandscape()) return 0;
    return 160;
  }

  function sizeCanvas() {
    VW = Math.max(320, window.innerWidth - 8);
    VH = Math.max(220, window.innerHeight - getHudHeight() - getTouchReserve() - 8);
    renderer.setSize(VW, VH, false);
    canvas.style.width = VW + 'px';
    canvas.style.height = VH + 'px';

    if (isSplitScreen()) {
      cameras[0].aspect = VW / (VH / 2);
      cameras[1].aspect = VW / (VH / 2);
    } else {
      cameras[0].aspect = VW / VH;
    }
    cameras.forEach(c => c.updateProjectionMatrix());

    const bars = document.querySelector('.boost-bars');
    if (bars) bars.style.width = VW + 'px';
  }
  sizeCanvas();
  window.addEventListener('resize', sizeCanvas);
  if (screen.orientation) {
    screen.orientation.addEventListener('change', () => setTimeout(sizeCanvas, 100));
  }
  window.addEventListener('orientationchange', () => setTimeout(sizeCanvas, 200));

  // ═══════════════════════════════════════
  // HUD
  // ═══════════════════════════════════════
  const el = {
    scoreBlue: document.getElementById('score-blue'),
    scoreOrange: document.getElementById('score-orange'),
    timer: document.getElementById('timer'),
    status: document.getElementById('status-msg'),
    boostBlue: document.getElementById('boost-blue'),
    boostOrange: document.getElementById('boost-orange'),
    countdown: document.getElementById('countdown-display'),
    flash: document.getElementById('goal-flash'),
  };

  function updateHUD() {
    el.scoreBlue.textContent = scores.blue;
    el.scoreOrange.textContent = scores.orange;
    const mins = Math.floor(matchTime / 60);
    const secs = Math.floor(matchTime % 60);
    el.timer.textContent = `${mins}:${secs.toString().padStart(2, '0')}`;
    if (blue) el.boostBlue.style.width = `${blue.boost}%`;
    if (orange) el.boostOrange.style.width = `${orange.boost}%`;

    if (isHeatseeker() && gameRunning && goalScoredPause <= 0 && hsHitCount > 0) {
      const spd = (Math.min(HS_BASE_SPEED + hsHitCount * HS_SPEED_INCREMENT, HS_MAX_SPEED) * 60).toFixed(0);
      el.status.textContent = 'HITS: ' + hsHitCount + '  SPEED: ' + spd;
    }
  }

  function showCountdown(text, big) {
    if (!el.countdown) return;
    el.countdown.textContent = text;
    el.countdown.style.display = text ? 'flex' : 'none';
    el.countdown.classList.toggle('go', !!big);
  }

  function flashGoal(team) {
    if (!el.flash) return;
    el.flash.style.background = team === 'blue'
      ? 'radial-gradient(circle, rgba(59,130,246,0.45), rgba(59,130,246,0) 70%)'
      : 'radial-gradient(circle, rgba(249,115,22,0.45), rgba(249,115,22,0) 70%)';
    el.flash.style.opacity = '1';
    setTimeout(() => { el.flash.style.opacity = '0'; }, 450);
  }

  // ═══════════════════════════════════════
  // Input
  // ═══════════════════════════════════════
  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', '/', '.'].includes(k)) e.preventDefault();
    if (k === 'c' && gameRunning) ballCam = !ballCam;
  });
  window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

  if (isTouchDevice) document.body.classList.add('touch-active');

  const touch = {
    stickX: 0, stickY: 0, boosting: false, jumpQueued: false, jumpHeld: false,
    stickActive: false, stickId: null, boostId: null, jumpId: null,
  };

  const joystickZone = document.getElementById('joystick-zone');
  const joystickBase = document.getElementById('joystick-base');
  const joystickKnob = document.getElementById('joystick-knob');
  const boostBtn = document.getElementById('boost-btn');
  const jumpBtn = document.getElementById('jump-btn');

  function getStickMax() {
    const base = joystickBase.getBoundingClientRect();
    const knob = joystickKnob.getBoundingClientRect();
    return (base.width / 2) - (knob.width / 2);
  }

  function updateKnobPosition() {
    const sm = getStickMax();
    joystickKnob.style.transform = `translate(${touch.stickX * sm}px, ${touch.stickY * sm}px)`;
  }

  function handleStickMove(t) {
    const rect = joystickBase.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = t.clientX - cx;
    let dy = t.clientY - cy;
    const dist = Math.hypot(dx, dy);
    const sm = getStickMax();
    if (dist > sm) { dx = (dx / dist) * sm; dy = (dy / dist) * sm; }
    touch.stickX = dx / sm;
    touch.stickY = dy / sm;
    updateKnobPosition();
  }

  function releaseStick() {
    touch.stickActive = false;
    touch.stickId = null;
    touch.stickX = 0;
    touch.stickY = 0;
    updateKnobPosition();
  }

  if (joystickZone) {
    joystickZone.addEventListener('touchstart', e => {
      e.preventDefault();
      const t = e.changedTouches[0];
      touch.stickId = t.identifier;
      touch.stickActive = true;
      handleStickMove(t);
    }, { passive: false });

    joystickZone.addEventListener('touchmove', e => {
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === touch.stickId) handleStickMove(e.changedTouches[i]);
      }
    }, { passive: false });

    joystickZone.addEventListener('touchend', e => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === touch.stickId) releaseStick();
      }
    });
    joystickZone.addEventListener('touchcancel', releaseStick);
  }

  function bindHoldButton(btn, onDown, onUp, idKey) {
    if (!btn) return;
    btn.addEventListener('touchstart', e => {
      e.preventDefault();
      touch[idKey] = e.changedTouches[0].identifier;
      btn.classList.add('active');
      onDown();
    }, { passive: false });
    const end = e => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === touch[idKey]) {
          touch[idKey] = null;
          btn.classList.remove('active');
          onUp();
        }
      }
    };
    btn.addEventListener('touchend', end);
    btn.addEventListener('touchcancel', () => { touch[idKey] = null; btn.classList.remove('active'); onUp(); });
  }

  bindHoldButton(boostBtn, () => { touch.boosting = true; }, () => { touch.boosting = false; }, 'boostId');
  bindHoldButton(jumpBtn,
    () => { if (!touch.jumpHeld) touch.jumpQueued = true; touch.jumpHeld = true; },
    () => { touch.jumpHeld = false; },
    'jumpId');

  // ── Driving control shared by keyboard, touch and AI ──
  // throttle: -1..1, steer: -1..1, boost: bool, jump: edge-triggered, jumpHeld: bool
  function applyControl(car, throttle, steer, boosting, jumpPressed, jumpHeld, dt) {
    const isMon = car.vehicleType === 'monster';
    const canBoost = boosting && car.boost > 0;
    car.boosting = canBoost;

    const maxSpd = canBoost
      ? (isMon ? MONSTER_BOOST_MAX_SPEED : CAR_BOOST_MAX_SPEED)
      : (isMon ? MONSTER_MAX_SPEED : CAR_MAX_SPEED);

    if (car.onGround) {
      // Steering scales with speed so a parked car doesn't pirouette
      const horizSpeed = Math.hypot(car.vel.x, car.vel.z);
      const grip = Math.min(1, 0.35 + horizSpeed / (isMon ? MONSTER_MAX_SPEED : CAR_MAX_SPEED));
      car.yaw += steer * CAR_TURN_SPEED * grip * dt;

      if (throttle !== 0) {
        const accel = (canBoost && throttle > 0 ? CAR_BOOST_ACCEL : CAR_ACCEL)
          * (throttle > 0 ? 1 : 0.5) * Math.abs(throttle);
        const f = forwardOf(car);
        car.vel.x += f.x * accel * Math.sign(throttle) * dt;
        car.vel.z += f.z * accel * Math.sign(throttle) * dt;
      }

      if (canBoost) {
        // Boost drives forward even with no throttle input
        const f = forwardOf(car);
        car.vel.x += f.x * CAR_BOOST_ACCEL * 0.55 * dt;
        car.vel.z += f.z * CAR_BOOST_ACCEL * 0.55 * dt;
      }

      if (jumpPressed && car.jumpsLeft > 0) {
        car.vel.y = JUMP_V;
        car.onGround = false;
        car.jumpsLeft--;
        car.airTime = 0;
        sfx.jump();
        for (let i = 0; i < 8; i++) {
          addParticle(
            car.pos.x + (Math.random() - 0.5) * car.len, 0.4, car.pos.z + (Math.random() - 0.5) * car.wid,
            (Math.random() - 0.5) * 0.25, Math.random() * 0.12, (Math.random() - 0.5) * 0.25,
            16, '#cfd8e8', 3.2, { gravity: 0.004, smoke: true }
          );
        }
      }
    } else {
      // ── Air control ──
      car.airTime += dt;
      car.yaw += steer * AIR_YAW_RATE * dt;
      car.pitch += -throttle * AIR_PITCH_RATE * dt;
      car.pitch = THREE.MathUtils.clamp(car.pitch, -1.35, 1.35);
      car.roll += steer * AIR_ROLL_RATE * 0.45 * dt;
      car.roll = THREE.MathUtils.clamp(car.roll, -0.9, 0.9);

      if (canBoost) {
        // Boost pushes along the car's nose — this is what makes aerials work
        const f = forwardOf(car);
        car.vel.x += f.x * CAR_BOOST_ACCEL * dt;
        car.vel.y += f.y * CAR_BOOST_ACCEL * dt;
        car.vel.z += f.z * CAR_BOOST_ACCEL * dt;
      }

      // Second jump: flip if a direction is held, otherwise a straight hop
      if (jumpPressed && car.jumpsLeft > 0 && car.dodgeTimer <= 0) {
        car.jumpsLeft--;
        const mag = Math.hypot(throttle, steer);
        if (mag > 0.3) {
          // Directional flip
          const fx = throttle / mag;   // +1 forward flip, -1 back flip
          const sx = steer / mag;      // side flip
          car.dodgeTimer = DODGE_DURATION;
          car.dodgeAxis.set(fx, sx);

          const f = forwardOf(car);
          const fh = new THREE.Vector3(f.x, 0, f.z).normalize();
          const right = new THREE.Vector3(-fh.z, 0, fh.x);
          car.vel.x += (fh.x * fx + right.x * sx) * DODGE_V;
          car.vel.z += (fh.z * fx + right.z * sx) * DODGE_V;
          car.vel.y += 0.18;
        } else {
          car.vel.y = JUMP_V * 0.85;
        }
        sfx.jump();
      }

    }

    // Flip animation + a brief post-flip stall like the real thing
    if (car.dodgeTimer > 0) {
      car.dodgeTimer -= dt;
      const spin = (Math.PI * 2 / DODGE_DURATION) * dt;
      car.pitch += car.dodgeAxis.x * spin;
      car.roll += car.dodgeAxis.y * spin;
      if (car.dodgeTimer <= 0) { car.dodgeTimer = 0; }
    }

    if (canBoost) {
      car.boost = Math.max(0, car.boost - BOOST_USE_RATE * dt);
      spawnBoostParticles(car, dt);
    } else {
      car.boost = Math.min(BOOST_MAX, car.boost + BOOST_REGEN_RATE * dt);
    }

    // Clamp horizontal speed (vertical is governed by gravity/boost)
    const hs = Math.hypot(car.vel.x, car.vel.z);
    if (hs > maxSpd) {
      car.vel.x = (car.vel.x / hs) * maxSpd;
      car.vel.z = (car.vel.z / hs) * maxSpd;
    }
    car.vel.y = THREE.MathUtils.clamp(car.vel.y, -3.0, 2.2);
  }

  function readKeyControl(car, up, down, left, right, boostKey, jumpKey, edgeKey, dt) {
    const throttle = (keys[up] ? 1 : 0) + (keys[down] ? -1 : 0);
    const steer = (keys[right] ? 1 : 0) + (keys[left] ? -1 : 0);
    const jumpDown = !!keys[jumpKey];
    const pressed = jumpDown && !car.jumpHeld;
    car.jumpHeld = jumpDown;
    applyControl(car, throttle, steer, !!keys[boostKey], pressed, jumpDown, dt);
  }

  function readTouchControl(car, dt) {
    const deadzone = 0.18;
    let throttle = 0, steer = 0;
    if (touch.stickActive) {
      if (Math.abs(touch.stickY) > deadzone) throttle = -touch.stickY;   // up = forward
      if (Math.abs(touch.stickX) > deadzone) steer = touch.stickX;
      throttle = THREE.MathUtils.clamp(throttle, -1, 1);
      steer = THREE.MathUtils.clamp(steer, -1, 1);
    }
    const pressed = touch.jumpQueued;
    touch.jumpQueued = false;
    applyControl(car, throttle, steer, touch.boosting, pressed, touch.jumpHeld, dt);
  }

  function spawnBoostParticles(car, dt) {
    const f = forwardOf(car);
    const bx = car.pos.x - f.x * (car.len / 2 + 0.6);
    const by = car.pos.y - f.y * (car.len / 2) + (car.vehicleType === 'monster' ? 0.3 : -0.1);
    const bz = car.pos.z - f.z * (car.len / 2 + 0.6);
    const n = Math.random() < dt * 1.6 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const col = Math.random() < 0.45 ? car.boostCoreHex : car.boostHex;
      addParticle(
        bx + (Math.random() - 0.5) * 0.8, by + (Math.random() - 0.5) * 0.8, bz + (Math.random() - 0.5) * 0.8,
        -f.x * 0.35 + (Math.random() - 0.5) * 0.18,
        -f.y * 0.35 + (Math.random() - 0.5) * 0.18 + 0.03,
        -f.z * 0.35 + (Math.random() - 0.5) * 0.18,
        14 + Math.random() * 8, col, 4.5 + Math.random() * 2.5,
        { gravity: -0.002, drag: 0.93 }
      );
    }
  }

  // ═══════════════════════════════════════
  // AI
  // ═══════════════════════════════════════
  const DIFF_SETTINGS = {
    easy: { turnMult: 0.55, accelMult: 0.6, maxSpdMult: 0.6, boostChance: 0.15, reactionDist: 34, aimJitter: 16, jumpChance: 0.006, aerial: false },
    medium: { turnMult: 1.0, accelMult: 1.0, maxSpdMult: 1.0, boostChance: 0.5, reactionDist: 55, aimJitter: 5, jumpChance: 0.02, aerial: false },
    hard: { turnMult: 1.2, accelMult: 1.15, maxSpdMult: 1.1, boostChance: 0.85, reactionDist: 80, aimJitter: 0, jumpChance: 0.05, aerial: true },
  };

  function aiControl(car, dt) {
    const diff = DIFF_SETTINGS[difficulty] || DIFF_SETTINGS.medium;
    const isOrangeTeam = car.team === 'orange';
    const isDefender = is2v2() && (car === blue2 || car === orange2);
    const ownGoalX = isOrangeTeam ? HALF_L : -HALF_L;
    const oppGoalX = isOrangeTeam ? -HALF_L : HALF_L;

    // Lead the ball a little so the AI drives to where it's going
    const lead = Math.min(Math.hypot(ball.pos.x - car.pos.x, ball.pos.z - car.pos.z) / 30, 1.4);
    const predX = ball.pos.x + ball.vel.x * 14 * lead;
    const predZ = ball.pos.z + ball.vel.z * 14 * lead;

    let aimX, aimZ;

    if (isDefender) {
      const defX = isOrangeTeam ? HALF_L - 40 : -HALF_L + 40;
      const ballInOwnHalf = isOrangeTeam ? ball.pos.x > 0 : ball.pos.x < 0;
      if (ballInOwnHalf) { aimX = predX; aimZ = predZ; }
      else { aimX = defX; aimZ = ball.pos.z * 0.55; }
    } else {
      // Line up behind the ball relative to the goal we're attacking
      const goalDir = Math.sign(oppGoalX - predX) || (isOrangeTeam ? -1 : 1);
      const behindOffset = 13;
      aimX = predX - goalDir * behindOffset;
      aimZ = predZ - (ball.pos.z - 0) * 0.12;

      // If we're on the wrong side of the ball, swing around it
      const wrongSide = isOrangeTeam ? car.pos.x < predX : car.pos.x > predX;
      if (wrongSide) {
        aimX = predX - goalDir * 26;
        aimZ = predZ + (car.pos.z > 0 ? 24 : -24);
      }
    }

    if (diff.aimJitter > 0) {
      aimX += (Math.random() - 0.5) * diff.aimJitter;
      aimZ += (Math.random() - 0.5) * diff.aimJitter;
    }

    // Keep the AI inside the arena
    aimX = THREE.MathUtils.clamp(aimX, -HALF_L + 6, HALF_L - 6);
    aimZ = THREE.MathUtils.clamp(aimZ, -HALF_W + 6, HALF_W - 6);

    const dx = aimX - car.pos.x;
    const dz = aimZ - car.pos.z;
    const targetYaw = Math.atan2(dz, dx);
    let yawDiff = targetYaw - car.yaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

    let steer = THREE.MathUtils.clamp(yawDiff * 2.4, -1, 1) * diff.turnMult;
    // Reverse out of a corner rather than grinding into the wall
    const stuck = Math.hypot(car.vel.x, car.vel.z) < 0.12 && Math.abs(yawDiff) > 2.2;
    let throttle = stuck ? -1 : (Math.abs(yawDiff) > 2.6 ? 0.35 : 1) * diff.accelMult;

    const distToBall = Math.hypot(ball.pos.x - car.pos.x, ball.pos.z - car.pos.z);
    const ballTowardOppGoal = isOrangeTeam ? ball.pos.x < car.pos.x : ball.pos.x > car.pos.x;
    const wantBoost = distToBall < diff.reactionDist
      && car.boost > 20
      && ballTowardOppGoal
      && !isDefender
      && Math.abs(yawDiff) < 0.7
      && Math.random() < diff.boostChance;

    // Jump for a high ball
    let jump = false;
    if (car.onGround && ball.pos.y > 7 && distToBall < 16 && Math.abs(yawDiff) < 0.6) {
      jump = Math.random() < 0.35;
    } else if (car.onGround && Math.random() < diff.jumpChance && distToBall < 26) {
      jump = true;
    } else if (diff.aerial && !car.onGround && car.jumpsLeft > 0 && ball.pos.y > 12 && distToBall < 22) {
      jump = Math.random() < 0.1;
    }

    // Hard AI aims its nose at a high ball while airborne so boost carries it up
    if (!car.onGround && diff.aerial && ball.pos.y > car.pos.y + 3 && distToBall < 40 && car.boost > 15) {
      throttle = -0.8;   // pitch nose up
    }

    // Keeper instinct: if the ball is heading at our net and we're the last one back, get home
    const ballHeadingHome = isOrangeTeam ? ball.vel.x > 0.4 : ball.vel.x < -0.4;
    if (isDefender && ballHeadingHome && Math.abs(ball.pos.z) < HALF_GOAL_W + 10) {
      const gx = ownGoalX - Math.sign(ownGoalX) * 12;
      const gdx = gx - car.pos.x, gdz = ball.pos.z * 0.7 - car.pos.z;
      const gYaw = Math.atan2(gdz, gdx);
      let gd = gYaw - car.yaw;
      while (gd > Math.PI) gd -= Math.PI * 2;
      while (gd < -Math.PI) gd += Math.PI * 2;
      steer = THREE.MathUtils.clamp(gd * 2.4, -1, 1);
      throttle = 1;
    }

    const wasHeld = car.jumpHeld;
    car.jumpHeld = jump;
    applyControl(car, throttle, steer, wantBoost, jump && !wasHeld, jump, dt);
  }

  // ═══════════════════════════════════════
  // Physics
  // ═══════════════════════════════════════
  const _tmp = new THREE.Vector3();
  const _local = new THREE.Vector3();
  const _closest = new THREE.Vector3();
  const _half = new THREE.Vector3();
  const _halfNeg = new THREE.Vector3();
  const _normal = new THREE.Vector3();
  const _invQ = new THREE.Quaternion();

  function physicsUpdate(dt) {
    // Respawns
    allCars.forEach(car => {
      if (car.alive) return;
      car.respawnTimer -= dt;
      if (car.respawnTimer <= 0) {
        resetCar(car);
        for (let i = 0; i < 18; i++) {
          const a = Math.random() * Math.PI * 2;
          addParticle(
            car.pos.x, car.pos.y, car.pos.z,
            Math.cos(a) * 0.3, Math.random() * 0.25, Math.sin(a) * 0.3,
            20, car.team === 'blue' ? '#60a5fa' : '#fb923c', 4,
            { gravity: 0.004 }
          );
        }
      }
    });

    // Integrate cars
    allCars.forEach(car => {
      if (!car.alive) return;

      if (car.onGround) {
        car.vel.x *= Math.pow(CAR_GROUND_FRICTION, dt);
        car.vel.z *= Math.pow(CAR_GROUND_FRICTION, dt);
        // Lateral grip — bleed off sideways drift so cars track their nose
        const f = forwardOf(car);
        const fh = _tmp.set(f.x, 0, f.z).normalize();
        const along = car.vel.x * fh.x + car.vel.z * fh.z;
        const latX = car.vel.x - fh.x * along;
        const latZ = car.vel.z - fh.z * along;
        const gripLoss = Math.pow(0.86, dt);
        car.vel.x = fh.x * along + latX * gripLoss;
        car.vel.z = fh.z * along + latZ * gripLoss;
      } else {
        car.vel.x *= Math.pow(CAR_AIR_DRAG, dt);
        car.vel.z *= Math.pow(CAR_AIR_DRAG, dt);
        car.vel.y -= GRAVITY * dt;
      }

      car.pos.x += car.vel.x * dt;
      car.pos.y += car.vel.y * dt;
      car.pos.z += car.vel.z * dt;

      // Ground contact
      if (car.pos.y <= car.restY) {
        const impact = -car.vel.y;
        car.pos.y = car.restY;
        if (car.vel.y < -0.35) {
          car.vel.y *= -0.22;                 // small bounce on a hard landing
          sfx.land(Math.min(impact, 1.5));
          for (let i = 0; i < 6; i++) {
            addParticle(
              car.pos.x + (Math.random() - 0.5) * car.len, 0.4, car.pos.z + (Math.random() - 0.5) * car.wid,
              (Math.random() - 0.5) * 0.3, Math.random() * 0.1, (Math.random() - 0.5) * 0.3,
              18, '#b9c4d6', 3.5, { gravity: 0.003, smoke: true }
            );
          }
        } else {
          car.vel.y = 0;
        }
        if (!car.onGround) {
          car.onGround = true;
          car.jumpsLeft = 2;
          car.dodgeTimer = 0;
          car.airTime = 0;
        }
        // Settle the chassis back level
        car.pitch = THREE.MathUtils.lerp(car.pitch, 0, Math.min(1, 0.25 * dt));
        car.roll = THREE.MathUtils.lerp(car.roll, 0, Math.min(1, 0.25 * dt));
        if (Math.abs(car.pitch) < 0.01) car.pitch = 0;
        if (Math.abs(car.roll) < 0.01) car.roll = 0;
      } else if (car.pos.y > car.restY + 0.05) {
        car.onGround = false;
      }

      // Ceiling
      if (car.pos.y > CEILING - car.hgt / 2) {
        car.pos.y = CEILING - car.hgt / 2;
        if (car.vel.y > 0) car.vel.y *= -0.3;
      }

      constrainCar(car);
      updateCarQuat(car);
    });

    // ── Ball ──
    const ballAirborne = ball.pos.y > ball.r + 0.05;
    if (!isHeatseeker() || !hsTargetTeam) {
      ball.vel.y -= GRAVITY * 0.92 * dt;
      const drag = ballAirborne ? BALL_AIR_DRAG : BALL_ROLL_FRICTION;
      ball.vel.x *= Math.pow(drag, dt);
      ball.vel.z *= Math.pow(drag, dt);
    }

    ball.pos.x += ball.vel.x * dt;
    ball.pos.y += ball.vel.y * dt;
    ball.pos.z += ball.vel.z * dt;

    // Heatseeker homing — curve toward the target goal in 3D
    if (isHeatseeker() && hsTargetTeam) {
      const targetX = hsTargetTeam === 'blue' ? -HALF_L : HALF_L;
      const to = _tmp.set(targetX - ball.pos.x, GOAL_H * 0.45 - ball.pos.y, 0 - ball.pos.z);
      const spd = ball.vel.length();
      if (to.lengthSq() > 1 && spd > 0.0001) {
        to.normalize();
        ball.vel.normalize().lerp(to, Math.min(1, HS_TURN_RATE * dt));
        if (ball.vel.lengthSq() < 0.0001) ball.vel.copy(to);
        ball.vel.normalize().multiplyScalar(spd);
      }
      // Trail
      const trailColor = hsTargetTeam === 'blue' ? '#60a5fa' : '#fb923c';
      addParticle(
        ball.pos.x, ball.pos.y, ball.pos.z,
        (Math.random() - 0.5) * 0.1, (Math.random() - 0.5) * 0.1, (Math.random() - 0.5) * 0.1,
        14, trailColor, 9, { gravity: 0, drag: 0.9 }
      );
      if (hsHitCount > 2 && Math.random() < 0.6) {
        addParticle(
          ball.pos.x + (Math.random() - 0.5) * ball.r, ball.pos.y + (Math.random() - 0.5) * ball.r, ball.pos.z + (Math.random() - 0.5) * ball.r,
          -ball.vel.x * 0.08, -ball.vel.y * 0.08, -ball.vel.z * 0.08,
          10, '#ffffff', 5, { gravity: 0, drag: 0.9 }
        );
      }
    }

    const maxBallSpd = isHeatseeker() ? HS_MAX_SPEED : BALL_MAX_SPEED;
    if (ball.vel.length() > maxBallSpd) ball.vel.setLength(maxBallSpd);

    wallCollideBall();

    allCars.forEach(car => { if (car.alive) carBallCollision(car); });

    for (let i = 0; i < allCars.length; i++) {
      for (let j = i + 1; j < allCars.length; j++) {
        if (allCars[i].alive && allCars[j].alive) carCarCollisionPair(allCars[i], allCars[j]);
      }
    }

    // Boost pads
    const now = performance.now();
    BOOST_PADS.forEach((pad, i) => {
      const ready = boostPadTimers[i] <= now;
      padMeshes[i].visible = ready;
      if (!ready) return;
      allCars.forEach(car => {
        if (!car.alive || car.boost >= BOOST_MAX) return;
        if (car.pos.y > car.restY + 3) return;   // must be on the deck
        const d = Math.hypot(car.pos.x - pad.x, car.pos.z - pad.z);
        if (d < BOOST_PAD_R + car.wid / 2) {
          car.boost = Math.min(BOOST_MAX, car.boost + BOOST_PAD_AMOUNT);
          boostPadTimers[i] = now + BOOST_PAD_RESPAWN;
          for (let k = 0; k < 12; k++) {
            const a = Math.random() * Math.PI * 2;
            addParticle(pad.x, 0.5, pad.z,
              Math.cos(a) * 0.25, Math.random() * 0.3 + 0.1, Math.sin(a) * 0.25,
              22, '#fbbf24', 5, { gravity: 0.006 });
          }
        }
      });
    });

    checkGoals();
  }

  function constrainCar(car) {
    const rad = Math.max(car.len, car.wid) / 2;

    // Side walls
    if (car.pos.z - rad < -HALF_W) { car.pos.z = -HALF_W + rad; car.vel.z *= -0.4; }
    if (car.pos.z + rad > HALF_W) { car.pos.z = HALF_W - rad; car.vel.z *= -0.4; }

    // End walls — open at the goal mouth so cars can defend from inside the net
    const inMouth = Math.abs(car.pos.z) < HALF_GOAL_W - car.wid / 2 && car.pos.y < GOAL_H - car.hgt / 2;
    if (car.pos.x - rad < -HALF_L) {
      if (!inMouth) { car.pos.x = -HALF_L + rad; car.vel.x *= -0.4; }
      else if (car.pos.x - rad < -HALF_L - GOAL_DEPTH) { car.pos.x = -HALF_L - GOAL_DEPTH + rad; car.vel.x *= -0.4; }
    }
    if (car.pos.x + rad > HALF_L) {
      if (!inMouth) { car.pos.x = HALF_L - rad; car.vel.x *= -0.4; }
      else if (car.pos.x + rad > HALF_L + GOAL_DEPTH) { car.pos.x = HALF_L + GOAL_DEPTH - rad; car.vel.x *= -0.4; }
    }
  }

  function wallCollideBall() {
    const r = ball.r;
    let bounced = false;

    // Floor
    if (ball.pos.y - r < 0) {
      ball.pos.y = r;
      if (ball.vel.y < 0) {
        ball.vel.y *= -BALL_FLOOR_BOUNCE;
        if (Math.abs(ball.vel.y) < 0.12) ball.vel.y = 0;
        else if (Math.abs(ball.vel.y) > 0.3) { sfx.wallBounce(); bounced = true; }
      }
    }

    // Ceiling
    if (ball.pos.y + r > CEILING) {
      ball.pos.y = CEILING - r;
      ball.vel.y *= -BALL_WALL_BOUNCE;
      bounced = true;
    }

    // Side walls
    if (ball.pos.z - r < -HALF_W) { ball.pos.z = -HALF_W + r; ball.vel.z *= -BALL_WALL_BOUNCE; bounced = true; }
    if (ball.pos.z + r > HALF_W) { ball.pos.z = HALF_W - r; ball.vel.z *= -BALL_WALL_BOUNCE; bounced = true; }

    // End walls, with the goal mouth left open
    const inMouth = Math.abs(ball.pos.z) < HALF_GOAL_W - r * 0.2 && ball.pos.y < GOAL_H - r * 0.2;

    if (ball.pos.x - r < -HALF_L && !inMouth) {
      ball.pos.x = -HALF_L + r;
      if (isHeatseeker() && hsTargetTeam === 'blue') {
        hsTargetTeam = 'orange';
        hsHitCount++;
        const spd = Math.min(ball.vel.length() + HS_SPEED_INCREMENT, HS_MAX_SPEED);
        ball.vel.set(spd, Math.abs(ball.vel.y) * 0.3, ball.vel.z * 0.3);
      } else {
        ball.vel.x *= -BALL_WALL_BOUNCE;
      }
      bounced = true;
    }
    if (ball.pos.x + r > HALF_L && !inMouth) {
      ball.pos.x = HALF_L - r;
      if (isHeatseeker() && hsTargetTeam === 'orange') {
        hsTargetTeam = 'blue';
        hsHitCount++;
        const spd = Math.min(ball.vel.length() + HS_SPEED_INCREMENT, HS_MAX_SPEED);
        ball.vel.set(-spd, Math.abs(ball.vel.y) * 0.3, ball.vel.z * 0.3);
      } else {
        ball.vel.x *= -BALL_WALL_BOUNCE;
      }
      bounced = true;
    }

    // Goalposts and crossbar
    const postSign = ball.pos.x < 0 ? -1 : 1;
    if (Math.abs(Math.abs(ball.pos.x) - HALF_L) < r + 1.5) {
      [-HALF_GOAL_W, HALF_GOAL_W].forEach(pz => {
        const dz = ball.pos.z - pz;
        if (Math.abs(dz) < r + 0.7 && ball.pos.y < GOAL_H) {
          const dx = ball.pos.x - postSign * HALF_L;
          const d = Math.hypot(dx, dz);
          if (d > 0.001 && d < r + 0.7) {
            const nx = dx / d, nz = dz / d;
            ball.pos.x = postSign * HALF_L + nx * (r + 0.7);
            ball.pos.z = pz + nz * (r + 0.7);
            const dot = ball.vel.x * nx + ball.vel.z * nz;
            ball.vel.x -= 2 * dot * nx;
            ball.vel.z -= 2 * dot * nz;
            ball.vel.multiplyScalar(0.82);
            bounced = true;
          }
        }
      });
      // Crossbar
      if (Math.abs(ball.pos.z) < HALF_GOAL_W && Math.abs(ball.pos.y - GOAL_H) < r + 0.7) {
        const dx = ball.pos.x - postSign * HALF_L;
        const dy = ball.pos.y - GOAL_H;
        const d = Math.hypot(dx, dy);
        if (d > 0.001 && d < r + 0.7) {
          const nx = dx / d, ny = dy / d;
          ball.pos.x = postSign * HALF_L + nx * (r + 0.7);
          ball.pos.y = GOAL_H + ny * (r + 0.7);
          const dot = ball.vel.x * nx + ball.vel.y * ny;
          ball.vel.x -= 2 * dot * nx;
          ball.vel.y -= 2 * dot * ny;
          ball.vel.multiplyScalar(0.82);
          bounced = true;
        }
      }
    }

    // Inside the net: keep the ball contained until the goal resets play
    if (Math.abs(ball.pos.x) > HALF_L) {
      const s = Math.sign(ball.pos.x);
      if (Math.abs(ball.pos.x) > HALF_L + GOAL_DEPTH - r) {
        ball.pos.x = s * (HALF_L + GOAL_DEPTH - r);
        ball.vel.x *= -0.3;
      }
      if (Math.abs(ball.pos.z) > HALF_GOAL_W - r) {
        ball.pos.z = Math.sign(ball.pos.z) * (HALF_GOAL_W - r);
        ball.vel.z *= -0.3;
      }
      if (ball.pos.y + r > GOAL_H) { ball.pos.y = GOAL_H - r; ball.vel.y *= -0.3; }
    }

    if (bounced && Math.random() < 0.5) sfx.wallBounce();
  }

  function carBallCollision(car) {
    // Oriented-box vs sphere — gives the ball a proper nose/side/roof hit
    _invQ.copy(car.quat).invert();
    _local.copy(ball.pos).sub(car.pos).applyQuaternion(_invQ);

    _half.set(car.len / 2, car.hgt / 2, car.wid / 2);
    _halfNeg.copy(_half).negate();
    _closest.copy(_local).clamp(_halfNeg, _half);

    _normal.copy(_local).sub(_closest);
    let d = _normal.length();

    if (d >= ball.r) return;

    if (d < 0.0001) {
      // Ball centre inside the box — push out along the shallowest axis
      const ox = _half.x - Math.abs(_local.x);
      const oy = _half.y - Math.abs(_local.y);
      const oz = _half.z - Math.abs(_local.z);
      if (ox <= oy && ox <= oz) _normal.set(Math.sign(_local.x) || 1, 0, 0);
      else if (oy <= oz) _normal.set(0, Math.sign(_local.y) || 1, 0);
      else _normal.set(0, 0, Math.sign(_local.z) || 1);
      d = 0.0001;
    } else {
      _normal.divideScalar(d);
    }

    // Back to world space
    _normal.applyQuaternion(car.quat);

    const carSpeed = car.vel.length();
    const hitMult = car.vehicleType === 'monster' ? MONSTER_HIT_MULT : 1.0;

    // Separate (must not clobber ball.pos before reading it)
    ball.pos.addScaledVector(_normal, ball.r - d + 0.05);

    if (isHeatseeker()) {
      hsTargetTeam = car.team === 'blue' ? 'orange' : 'blue';
      hsHitCount++;
      const hsSpeed = Math.min(HS_BASE_SPEED + hsHitCount * HS_SPEED_INCREMENT, HS_MAX_SPEED);
      ball.vel.copy(_normal).multiplyScalar(hsSpeed);
      if (ball.vel.y < 0.1) ball.vel.y = 0.1;
    } else {
      const hitPower = Math.max(carSpeed * 1.35, 0.55) * hitMult;
      ball.vel.copy(_normal).multiplyScalar(hitPower);
      ball.vel.addScaledVector(car.vel, 0.55);
      // A little lift so ground hits pop the ball up rather than skidding it
      if (car.onGround && _normal.y > -0.2) ball.vel.y += 0.16 * hitMult;
    }

    if (ball.vel.length() > (isHeatseeker() ? HS_MAX_SPEED : BALL_MAX_SPEED)) {
      ball.vel.setLength(isHeatseeker() ? HS_MAX_SPEED : BALL_MAX_SPEED);
    }

    // Pushback on the car
    car.vel.addScaledVector(_normal, -0.32);

    // Cooldown so a car leaning on the ball doesn't machine-gun the hit sound
    const tNow = performance.now();
    if (tNow - (car.lastKickAt || 0) > 90) {
      car.lastKickAt = tNow;
      sfx.kick(Math.min(carSpeed / CAR_MAX_SPEED, 2));
    }

    const hx = ball.pos.x - _normal.x * ball.r;
    const hy = ball.pos.y - _normal.y * ball.r;
    const hz = ball.pos.z - _normal.z * ball.r;
    for (let i = 0; i < 10; i++) {
      addParticle(hx, hy, hz,
        (Math.random() - 0.5) * 0.5 + _normal.x * 0.2,
        (Math.random() - 0.5) * 0.5 + _normal.y * 0.2 + 0.1,
        (Math.random() - 0.5) * 0.5 + _normal.z * 0.2,
        15, '#ffffff', 4.5, { gravity: 0.01 });
    }
  }

  function demolishCar(car) {
    car.alive = false;
    car.respawnTimer = DEMO_RESPAWN_TIME;
    car.mesh.visible = false;
    sfx.explosion();
    spawnCarExplosion(car, 1.2);
  }

  function carCarCollisionPair(a, b) {
    const dx = b.pos.x - a.pos.x;
    const dy = b.pos.y - a.pos.y;
    const dz = b.pos.z - a.pos.z;
    const dist = Math.hypot(dx, dy, dz);
    const minDist = (Math.max(a.len, a.wid) + Math.max(b.len, b.wid)) / 2 * 0.82;

    if (dist >= minDist || dist <= 0.0001) return;

    const nx = dx / dist, ny = dy / dist, nz = dz / dist;
    const overlap = minDist - dist;

    a.pos.x -= nx * overlap / 2; a.pos.y -= ny * overlap / 2; a.pos.z -= nz * overlap / 2;
    b.pos.x += nx * overlap / 2; b.pos.y += ny * overlap / 2; b.pos.z += nz * overlap / 2;
    if (a.pos.y < a.restY) a.pos.y = a.restY;
    if (b.pos.y < b.restY) b.pos.y = b.restY;

    const relVx = a.vel.x - b.vel.x;
    const relVy = a.vel.y - b.vel.y;
    const relVz = a.vel.z - b.vel.z;
    const relDot = relVx * nx + relVy * ny + relVz * nz;

    a.vel.x -= relDot * nx * 0.5; a.vel.y -= relDot * ny * 0.5; a.vel.z -= relDot * nz * 0.5;
    b.vel.x += relDot * nx * 0.5; b.vel.y += relDot * ny * 0.5; b.vel.z += relDot * nz * 0.5;

    if (isMonster()) {
      const spdA = a.vel.length();
      const spdB = b.vel.length();
      if (a.vehicleType === 'monster' && b.vehicleType === 'car' && spdA > MONSTER_DEMO_SPEED) { demolishCar(b); return; }
      if (b.vehicleType === 'monster' && a.vehicleType === 'car' && spdB > MONSTER_DEMO_SPEED) { demolishCar(a); return; }
    }

    sfx.bump();

    const mx = (a.pos.x + b.pos.x) / 2, my = (a.pos.y + b.pos.y) / 2, mz = (a.pos.z + b.pos.z) / 2;
    for (let i = 0; i < 10; i++) {
      addParticle(mx, my, mz,
        (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6 + 0.15, (Math.random() - 0.5) * 0.6,
        20, '#ff9b6b', 4, { gravity: 0.012 });
    }
  }

  function checkGoals() {
    if (goalScoredPause > 0) return;
    const inMouth = Math.abs(ball.pos.z) < HALF_GOAL_W && ball.pos.y < GOAL_H;
    if (!inMouth) return;

    if (ball.pos.x < -HALF_L - 1) {
      scoreGoal('orange');
    } else if (ball.pos.x > HALF_L + 1) {
      scoreGoal('blue');
    }
  }

  function scoreGoal(team) {
    scores[team]++;
    goalScoredPause = 140;
    spawnGoalExplosion(ball.pos.clone(), team);
    sfx.goal();
    el.status.textContent = teamNames[team] + ' GOAL!';
    el.status.style.color = TEAM_CSS[team];
    flashGoal(team);
    resetPositions();
  }

  function spawnGoalExplosion(pos, team) {
    const colors = ['#f97316', '#fbbf24', '#ffffff', TEAM_CSS[team]];
    for (let i = 0; i < 90; i++) {
      const a = Math.random() * Math.PI * 2;
      const el2 = Math.random() * Math.PI - Math.PI / 2;
      const sp = Math.random() * 0.9 + 0.2;
      addParticle(pos.x, pos.y, pos.z,
        Math.cos(a) * Math.cos(el2) * sp,
        Math.sin(el2) * sp + 0.35,
        Math.sin(a) * Math.cos(el2) * sp,
        45 + Math.random() * 30,
        colors[Math.floor(Math.random() * colors.length)],
        5 + Math.random() * 6,
        { gravity: 0.014, bounce: true });
    }
  }

  // ═══════════════════════════════════════
  // Camera
  // ═══════════════════════════════════════
  const _camPos = new THREE.Vector3();
  const _camLook = new THREE.Vector3();
  const _dir = new THREE.Vector3();

  function updateCamera(cam, car, dt, cinematic) {
    if (cinematic) {
      const t = performance.now() * 0.00016;
      _camPos.set(Math.cos(t) * 135, 58, Math.sin(t) * 135);
      _camLook.set(0, 8, 0);
    } else {
      const height = car.vehicleType === 'monster' ? 15 : 13;
      const dist = 30;

      if (ballCam) {
        // Sit opposite the ball so it stays framed, like Rocket League's ball cam
        _dir.set(ball.pos.x - car.pos.x, 0, ball.pos.z - car.pos.z);
        if (_dir.lengthSq() < 1) _dir.set(Math.cos(car.yaw), 0, Math.sin(car.yaw));
        _dir.normalize();
      } else {
        _dir.set(Math.cos(car.yaw), 0, Math.sin(car.yaw));
      }

      // Pull the camera back further at speed for a sense of pace
      const speedFactor = 1 + Math.min(Math.hypot(car.vel.x, car.vel.z) / CAR_BOOST_MAX_SPEED, 1) * 0.25;

      _camPos.set(
        car.pos.x - _dir.x * dist * speedFactor,
        car.pos.y + height + Math.max(0, car.pos.y - car.restY) * 0.35,
        car.pos.z - _dir.z * dist * speedFactor
      );

      if (ballCam) {
        _camLook.set(
          car.pos.x * 0.35 + ball.pos.x * 0.65,
          car.pos.y * 0.35 + ball.pos.y * 0.65 + 2,
          car.pos.z * 0.35 + ball.pos.z * 0.65
        );
      } else {
        _camLook.set(car.pos.x + _dir.x * 22, car.pos.y + 4, car.pos.z + _dir.z * 22);
      }

      // Never let the camera drop through the pitch or the roof
      _camPos.y = THREE.MathUtils.clamp(_camPos.y, 4, CEILING + 25);
    }

    const ud = cam.userData;
    if (!ud.initialized) {
      ud.smoothPos.copy(_camPos);
      ud.smoothLook.copy(_camLook);
      ud.initialized = true;
    } else {
      const k = Math.min(1, (cinematic ? 0.05 : 0.16) * dt);
      ud.smoothPos.lerp(_camPos, k);
      ud.smoothLook.lerp(_camLook, Math.min(1, (cinematic ? 0.06 : 0.22) * dt));
    }

    cam.position.copy(ud.smoothPos);
    cam.lookAt(ud.smoothLook);
  }

  // ═══════════════════════════════════════
  // Visual sync + render
  // ═══════════════════════════════════════
  let flameFlicker = 0;
  const _spinQ = new THREE.Quaternion();

  // ── Adaptive quality ──
  // Frame budget is 16.7ms. If we can't hold it, shed pixels first (cheap and
  // barely noticeable at speed), then shadows, rather than let the whole game
  // drop into slow motion via the dt clamp.
  let shadowsOn = true;
  let qualityLevel = 0;              // 0 = full, 3 = minimum
  let frameAccum = 0, frameCount = 0, qualityCooldown = 0;
  const QUALITY_STEPS = [
    { scale: Math.min(window.devicePixelRatio || 1, 1.25), shadows: true },
    { scale: 1.0, shadows: true },
    { scale: 0.8, shadows: true },
    { scale: 0.7, shadows: false },
  ];

  function applyQuality() {
    const q = QUALITY_STEPS[qualityLevel];
    renderScale = q.scale;
    renderer.setPixelRatio(renderScale);
    if (shadowsOn !== q.shadows) {
      shadowsOn = q.shadows;
      renderer.shadowMap.enabled = shadowsOn;
      sun.castShadow = shadowsOn;
      // Materials compiled against the old shadow config must be rebuilt
      scene.traverse(o => {
        if (o.isMesh && o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach(m => { m.needsUpdate = true; });
        }
      });
    }
    sizeCanvas();
  }

  function governQuality(frameMs) {
    if (qualityCooldown > 0) { qualityCooldown--; return; }
    frameAccum += frameMs;
    frameCount++;
    if (frameCount < 45) return;

    const avg = frameAccum / frameCount;
    frameAccum = 0;
    frameCount = 0;

    if (avg > 22 && qualityLevel < QUALITY_STEPS.length - 1) {
      qualityLevel++;
      applyQuality();
      qualityCooldown = 60;
    } else if (avg < 12 && qualityLevel > 0) {
      qualityLevel--;
      applyQuality();
      qualityCooldown = 180;   // climb back slowly to avoid oscillating
    }
  }

  function syncMeshes(dt) {
    flameFlicker += dt;

    allCars.forEach(car => {
      const m = car.mesh;
      m.visible = car.alive;
      if (!car.alive) return;
      m.position.copy(car.pos);
      m.quaternion.copy(car.quat);

      // Wheel spin from forward speed
      const f = forwardOf(car);
      const along = car.vel.x * f.x + car.vel.z * f.z;
      car.wheelSpin += (along / (m.userData.wheelR || 1)) * dt;
      m.userData.wheels.forEach(w => { w.rotation.z = -car.wheelSpin; });

      const showFlame = car.boosting && car.boost > 0;
      m.userData.flame.visible = showFlame;
      m.userData.flameCore.visible = showFlame;
      if (showFlame) {
        const s = 0.8 + Math.sin(flameFlicker * 1.4) * 0.12 + Math.random() * 0.14;
        m.userData.flame.scale.set(s, 1, s);
        m.userData.flameCore.scale.set(s * 1.1, 1, s * 1.1);
      }
    });

    ballMesh.position.copy(ball.pos);
    // Roll the ball about the axis perpendicular to its travel
    const axis = _tmp.set(-ball.vel.z, 0, ball.vel.x);
    if (axis.lengthSq() > 0.0001) {
      axis.normalize();
      _spinQ.setFromAxisAngle(axis, Math.hypot(ball.vel.x, ball.vel.z) / ball.r * dt);
      ballMesh.quaternion.premultiply(_spinQ);
    }

    ballGlow.position.copy(ball.pos);
    ballGlow.visible = isHeatseeker() && !!hsTargetTeam;
    if (ballGlow.visible) {
      ballGlow.material.color.set(hsTargetTeam === 'blue' ? 0x60a5fa : 0xfb923c);
      const pulse = 1 + Math.sin(flameFlicker * 0.4) * 0.08;
      ballGlow.scale.setScalar(pulse);
    }

    ballMarker.position.set(ball.pos.x, 0.08, ball.pos.z);
    const hgtFrac = THREE.MathUtils.clamp(ball.pos.y / 30, 0, 1);
    ballMarker.material.opacity = 0.12 + hgtFrac * 0.45;
    ballMarker.scale.setScalar(1 + hgtFrac * 0.5);

    // Bob the boost pad pips
    padMeshes.forEach((p, i) => {
      if (!p.visible) return;
      p.userData.pip.rotation.y += 0.04 * dt;
      p.userData.pip.position.y = 2.2 + Math.sin(flameFlicker * 0.08 + i) * 0.35;
    });

  }

  function render() {
    syncParticleBuffers();

    // One shadow-map refresh per frame. three clears this flag after the first
    // render() call, so split screen reuses the same map instead of rebuilding.
    if (shadowsOn) sun.shadow.needsUpdate = true;

    if (isSplitScreen()) {
      const h = Math.floor(VH / 2);
      renderer.setScissorTest(true);

      renderer.setViewport(0, h, VW, VH - h);
      renderer.setScissor(0, h, VW, VH - h);
      renderer.render(scene, cameras[0]);

      renderer.setViewport(0, 0, VW, h);
      renderer.setScissor(0, 0, VW, h);
      renderer.render(scene, cameras[1]);

      renderer.setScissorTest(false);
    } else {
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, VW, VH);
      renderer.render(scene, cameras[0]);
    }
  }

  function updateCameras(dt, cinematic) {
    if (isSplitScreen()) {
      updateCamera(cameras[0], blue, dt, cinematic);
      updateCamera(cameras[1], orange, dt, cinematic);
    } else {
      updateCamera(cameras[0], blue, dt, cinematic);
    }
  }

  // ═══════════════════════════════════════
  // End-of-match sequence
  // ═══════════════════════════════════════
  let explosionTimer = 0;
  let explodingCars = [];
  let explosionWave = 0;
  let carExploded = false;
  let victoryLap = false;
  let victoryLapCars = [];
  let victoryLapT = 0;
  const VICTORY_LAP_DURATION = 260;
  let victoryLapTimer = 0;

  function spawnCarExplosion(car, intensity) {
    const colors = car.team === 'blue'
      ? ['#3b82f6', '#60a5fa', '#1d4ed8', '#ffffff', '#fbbf24', '#f97316']
      : ['#f97316', '#fb923c', '#c2410c', '#ffffff', '#fbbf24', '#3b82f6'];

    const count = Math.floor(30 * intensity);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const e = Math.random() * Math.PI - Math.PI / 2;
      const sp = (Math.random() * 0.8 + 0.2) * intensity;
      addParticle(
        car.pos.x + (Math.random() - 0.5) * car.len,
        car.pos.y + (Math.random() - 0.5) * car.hgt,
        car.pos.z + (Math.random() - 0.5) * car.wid,
        Math.cos(a) * Math.cos(e) * sp, Math.sin(e) * sp + 0.25, Math.sin(a) * Math.cos(e) * sp,
        50 + Math.random() * 40,
        colors[Math.floor(Math.random() * colors.length)],
        4 + Math.random() * 7 * intensity,
        { gravity: 0.016, bounce: true }
      );
    }

    // Debris
    for (let i = 0; i < Math.floor(10 * intensity); i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = Math.random() * 0.45 + 0.1;
      addParticle(
        car.pos.x, car.pos.y, car.pos.z,
        Math.cos(a) * sp, Math.random() * 0.5 + 0.2, Math.sin(a) * sp,
        80 + Math.random() * 50,
        ['#555555', '#777777', '#333333', '#888888'][Math.floor(Math.random() * 4)],
        5 + Math.random() * 4,
        { gravity: 0.02, bounce: true }
      );
    }

    // Smoke
    for (let i = 0; i < Math.floor(16 * intensity); i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = Math.random() * 0.2 + 0.05;
      addParticle(
        car.pos.x + (Math.random() - 0.5) * car.len,
        car.pos.y + Math.random() * 2,
        car.pos.z + (Math.random() - 0.5) * car.wid,
        Math.cos(a) * sp, Math.random() * 0.12 + 0.05, Math.sin(a) * sp,
        90 + Math.random() * 60,
        ['#4a4a4a', '#3a3a3a', '#606060'][Math.floor(Math.random() * 3)],
        11 + Math.random() * 9,
        { gravity: -0.001, drag: 0.985, smoke: true }
      );
    }
  }

  function endMatch() {
    gameRunning = false;
    showCountdown('');

    if (scores.blue === scores.orange) {
      showEndOverlay();
      return;
    }

    explodingCars = scores.blue > scores.orange ? orangeCars.slice() : blueCars.slice();
    explosionTimer = 150;
    explosionWave = 0;
    carExploded = false;
    lastTime = performance.now();
    explosionLoop();
  }

  function explosionLoop() {
    const now = performance.now();
    const dt = Math.min((now - lastTime) / 16.667, 2);
    lastTime = now;

    explosionTimer -= dt;
    explosionWave += dt;

    if (explosionWave >= 5 && !carExploded) {
      explodingCars.forEach(car => spawnCarExplosion(car, 1.5));
      explodingCars.forEach(car => { car.mesh.visible = false; });
      sfx.explosion();
      sfx.engineStop();
      sfx.boostStop();
      carExploded = true;
    }

    if (carExploded && Math.random() < 0.15) {
      explodingCars.forEach(car => spawnCarExplosion(car, 0.3));
    }

    updateParticles(dt);
    syncMeshes(dt);
    explodingCars.forEach(car => { if (carExploded) car.mesh.visible = false; });
    updateCameras(dt, true);
    render();
    updateHUD();

    if (explosionTimer > 0) animFrame = requestAnimationFrame(explosionLoop);
    else startVictoryLap();
  }

  function startVictoryLap() {
    victoryLap = true;
    victoryLapCars = scores.blue > scores.orange ? blueCars.slice() : orangeCars.slice();
    victoryLapT = 0;
    victoryLapTimer = VICTORY_LAP_DURATION;
    lastTime = performance.now();
    sfx.victory();
    victoryLapLoop();
  }

  function victoryLapLoop() {
    const now = performance.now();
    const dt = Math.min((now - lastTime) / 16.667, 2);
    lastTime = now;

    victoryLapTimer -= dt;
    victoryLapT = Math.min(1, victoryLapT + dt / VICTORY_LAP_DURATION);

    const rx = HALF_L - 26;
    const rz = HALF_W - 22;

    victoryLapCars.forEach((car, idx) => {
      const offset = (idx / victoryLapCars.length) * Math.PI * 2;
      const a = victoryLapT * Math.PI * 2 + offset;
      car.pos.set(Math.cos(a) * rx, car.restY, Math.sin(a) * rz);
      car.yaw = Math.atan2(Math.cos(a) * rz, -Math.sin(a) * rx);
      car.pitch = 0; car.roll = 0;
      car.boost = BOOST_MAX;
      car.boosting = true;
      updateCarQuat(car);
      spawnBoostParticles(car, dt);

      if (Math.random() < 0.35) {
        const sparks = car.team === 'blue'
          ? ['#3b82f6', '#60a5fa', '#ffffff', '#fbbf24']
          : ['#f97316', '#fb923c', '#ffffff', '#fbbf24'];
        addParticle(
          car.pos.x + (Math.random() - 0.5) * 8, car.pos.y + Math.random() * 6, car.pos.z + (Math.random() - 0.5) * 8,
          (Math.random() - 0.5) * 0.3, Math.random() * 0.4 + 0.1, (Math.random() - 0.5) * 0.3,
          30 + Math.random() * 20,
          sparks[Math.floor(Math.random() * sparks.length)],
          4 + Math.random() * 4, { gravity: 0.008 });
      }
    });

    updateParticles(dt);
    syncMeshes(dt);
    explodingCars.forEach(car => { car.mesh.visible = false; });
    updateCameras(dt, true);
    render();
    updateHUD();

    if (victoryLapTimer > 0) animFrame = requestAnimationFrame(victoryLapLoop);
    else {
      victoryLap = false;
      explodingCars = [];
      showEndOverlay();
    }
  }

  function showEndOverlay() {
    const overlay = document.getElementById('overlay');
    const text = document.getElementById('overlay-text');
    overlay.style.display = 'flex';

    if (scores.blue > scores.orange) {
      text.textContent = teamNames.blue + ' WINS!';
      text.style.color = TEAM_CSS.blue;
    } else if (scores.orange > scores.blue) {
      text.textContent = teamNames.orange + ' WINS!';
      text.style.color = TEAM_CSS.orange;
    } else {
      text.textContent = 'DRAW!';
      text.style.color = '#eee';
    }
  }

  // ═══════════════════════════════════════
  // Main loop
  // ═══════════════════════════════════════
  function loop() {
    const now = performance.now();
    const frameMs = now - lastTime;
    const dt = Math.min(frameMs / 16.667, 2);
    lastTime = now;
    governQuality(frameMs);

    if (countdown > 0) {
      const prevCount = Math.ceil(countdown);
      countdown -= dt / 60;
      const newCount = Math.ceil(countdown);
      if (newCount !== prevCount && newCount >= 0) sfx.beep(newCount === 0);
      showCountdown(newCount > 0 ? String(newCount) : 'GO!', newCount <= 0);
      if (countdown <= 0) setTimeout(() => showCountdown(''), 500);

      updateParticles(dt);
      syncMeshes(dt);
      updateCameras(dt, false);
      render();
      animFrame = requestAnimationFrame(loop);
      return;
    }

    if (goalScoredPause > 0) {
      goalScoredPause -= dt;
      if (goalScoredPause <= 0) {
        el.status.textContent = '';
        el.status.style.color = '';
      }
      updateParticles(dt);
      syncMeshes(dt);
      updateCameras(dt, false);
      render();
      updateHUD();
      animFrame = requestAnimationFrame(loop);
      return;
    }

    matchTime -= dt / 60;
    if (matchTime <= 0) {
      matchTime = 0;
      sfx.boostStop();
      sfx.engineStop();
      updateHUD();
      syncMeshes(dt);
      render();
      endMatch();
      return;
    }

    // ── Input ──
    if (blue.alive) {
      if (isTouchDevice) readTouchControl(blue, dt);
      else readKeyControl(blue, 'w', 's', 'a', 'd', 'shift', ' ', null, dt);
    }
    if (mode === 'pvp') {
      if (orange.alive) readKeyControl(orange, 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', '/', '.', null, dt);
    } else if (is2v2()) {
      if (blue2 && blue2.alive) aiControl(blue2, dt);
      if (orange.alive) aiControl(orange, dt);
      if (orange2 && orange2.alive) aiControl(orange2, dt);
    } else {
      if (orange.alive) aiControl(orange, dt);
    }

    sfx.engineUpdate(Math.hypot(blue.vel.x, blue.vel.z));

    const playerBoosting = isTouchDevice
      ? (touch.boosting && blue.boost > 0)
      : (keys['shift'] && blue.boost > 0);
    if (playerBoosting) sfx.boostStart();
    else sfx.boostStop();

    physicsUpdate(dt);
    updateParticles(dt);
    syncMeshes(dt);
    updateCameras(dt, false);
    render();
    updateHUD();

    animFrame = requestAnimationFrame(loop);
  }

  // ═══════════════════════════════════════
  // Menu
  // ═══════════════════════════════════════
  function startGame(m) {
    mode = (isTouchDevice && m === 'pvp') ? 'pvai' : m;
    closeGarage();
    document.getElementById('menu').style.display = 'none';
    document.getElementById('game-ui').style.display = 'block';
    document.getElementById('overlay').style.display = 'none';
    document.body.classList.toggle('split-screen', isSplitScreen());
    ensureAudio();
    init();
    countdown = 3;
    goalScoredPause = 0;
    gameRunning = true;
    ballCam = true;
    lastTime = performance.now();
    el.status.textContent = '';
    el.status.style.color = '';
    if (animFrame) cancelAnimationFrame(animFrame);
    loop();
  }

  document.querySelectorAll('.diff-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      difficulty = btn.dataset.diff;
    });
  });

  document.querySelectorAll('.role-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.role-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      monsterRole = btn.dataset.role;
    });
  });

  // ═══════════════════════════════════════
  // Garage UI — loadout editor with a live 3D preview
  // ═══════════════════════════════════════
  const garageEl = document.getElementById('garage');
  const garageOptionsEl = document.getElementById('garage-options');
  const garageCanvas = document.getElementById('garage-preview');

  let garageTeam = 'blue';
  let garageVType = 'car';

  function currentCfg() { return loadouts[garageTeam][garageVType]; }

  // ── Preview scene (its own tiny renderer; the match renderer owns the main canvas) ──
  let pv = null;
  function ensurePreview() {
    if (pv) return pv;

    const r = new THREE.WebGLRenderer({ canvas: garageCanvas, antialias: true, alpha: true });
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    r.outputEncoding = THREE.sRGBEncoding;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;

    const scn = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(38, 1, 0.5, 200);

    scn.add(new THREE.HemisphereLight(0xbcd4ff, 0x1b2438, 0.85));
    const key = new THREE.DirectionalLight(0xffffff, 1.15);
    key.position.set(14, 22, 12);
    key.castShadow = true;
    key.shadow.mapSize.set(512, 512);
    key.shadow.camera.left = -14;
    key.shadow.camera.right = 14;
    key.shadow.camera.top = 14;
    key.shadow.camera.bottom = -14;
    key.shadow.bias = -0.0012;
    scn.add(key);
    const rim = new THREE.DirectionalLight(0x8ab4ff, 0.55);
    rim.position.set(-16, 8, -14);
    scn.add(rim);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(11, 40),
      new THREE.MeshStandardMaterial({ color: 0x141a2c, roughness: 0.85, metalness: 0.1 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scn.add(floor);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(8.5, 9, 48),
      new THREE.MeshBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    scn.add(ring);

    pv = { r, scn, cam, ring, mesh: null, angle: 0.7, autoSpin: true, frame: null };
    return pv;
  }

  function rebuildPreviewMesh() {
    const p = ensurePreview();
    if (p.mesh) {
      disposeVehicleMesh(p.mesh);
      p.scn.remove(p.mesh);
    }
    p.mesh = makeCarMesh(garageTeam, garageVType, currentCfg());
    p.mesh.position.y = garageVType === 'monster' ? MON_REST_Y : CAR_REST_Y;
    p.scn.add(p.mesh);
    p.ring.material.color.set(TEAM_CSS[garageTeam]);
  }

  function sizePreview() {
    const p = ensurePreview();
    const w = garageCanvas.clientWidth || 320;
    const h = garageCanvas.clientHeight || 200;
    p.r.setSize(w, h, false);
    p.cam.aspect = w / h;
    p.cam.updateProjectionMatrix();
  }

  function previewLoop() {
    const p = ensurePreview();
    if (p.autoSpin) p.angle += 0.006;
    const dist = garageVType === 'monster' ? 18.5 : 14.5;
    const height = garageVType === 'monster' ? 6.6 : 4.8;
    p.cam.position.set(Math.cos(p.angle) * dist, height, Math.sin(p.angle) * dist);
    p.cam.lookAt(0, garageVType === 'monster' ? 2.4 : 1.5, 0);
    p.r.render(p.scn, p.cam);
    p.frame = requestAnimationFrame(previewLoop);
  }

  function stopPreview() {
    if (pv && pv.frame) {
      cancelAnimationFrame(pv.frame);
      pv.frame = null;
    }
  }

  // Drag the preview to spin the car by hand
  (function bindPreviewDrag() {
    let dragging = false, lastX = 0;
    const start = x => { dragging = true; lastX = x; if (pv) pv.autoSpin = false; };
    const move = x => {
      if (!dragging || !pv) return;
      pv.angle -= (x - lastX) * 0.012;
      lastX = x;
    };
    const end = () => { dragging = false; };

    garageCanvas.addEventListener('pointerdown', e => { start(e.clientX); garageCanvas.setPointerCapture(e.pointerId); });
    garageCanvas.addEventListener('pointermove', e => move(e.clientX));
    garageCanvas.addEventListener('pointerup', end);
    garageCanvas.addEventListener('pointercancel', end);
    garageCanvas.addEventListener('dblclick', () => { if (pv) pv.autoSpin = true; });
  })();

  // ── Option controls ──
  function swatchBackground(value, team) {
    if (value !== 'team') return value;
    // The team entry previews as the actual team colour it will resolve to
    return `linear-gradient(135deg, ${TEAM_CSS[team]}, ${TEAM_CSS_LIGHT[team]})`;
  }

  function renderGarageOptions() {
    const cfg = currentCfg();
    garageOptionsEl.innerHTML = '';

    LOADOUT_FIELDS.forEach(field => {
      const row = document.createElement('div');
      row.className = 'garage-row';

      const label = document.createElement('span');
      label.className = 'garage-row-label';
      label.textContent = field.label;
      row.appendChild(label);

      const choices = document.createElement('div');
      choices.className = 'garage-choices ' + (field.kind === 'swatch' ? 'swatches' : 'chips');

      if (field.kind === 'swatch') {
        field.palette.forEach(value => {
          const b = document.createElement('button');
          b.className = 'swatch' + (cfg[field.key] === value ? ' active' : '');
          b.style.background = swatchBackground(value, garageTeam);
          b.title = value === 'team' ? 'Team colour' : value;
          b.setAttribute('aria-label', `${field.label}: ${value === 'team' ? 'team colour' : value}`);
          b.addEventListener('click', () => setField(field.key, value));
          choices.appendChild(b);
        });
      } else {
        const opts = field.key === 'body' ? bodiesFor(garageVType) : field.options;
        opts.forEach(opt => {
          const b = document.createElement('button');
          b.className = 'garage-chip' + (cfg[field.key] === opt.id ? ' active' : '');
          b.textContent = opt.name;
          b.addEventListener('click', () => setField(field.key, opt.id));
          choices.appendChild(b);
        });
      }

      row.appendChild(choices);
      garageOptionsEl.appendChild(row);
    });
  }

  function setField(key, value) {
    currentCfg()[key] = value;
    saveLoadouts();
    renderGarageOptions();
    rebuildPreviewMesh();
  }

  function refreshGarage() {
    document.querySelectorAll('#garage .gtab').forEach(b => {
      b.classList.toggle('active', b.dataset.team === garageTeam);
    });
    document.querySelectorAll('#garage .vtab').forEach(b => {
      b.classList.toggle('active', b.dataset.vtype === garageVType);
    });
    garageEl.dataset.team = garageTeam;
    renderGarageOptions();
    rebuildPreviewMesh();
  }

  function openGarage() {
    garageEl.style.display = 'flex';
    refreshGarage();
    sizePreview();
    stopPreview();
    previewLoop();
  }

  function closeGarage() {
    stopPreview();
    garageEl.style.display = 'none';
  }

  document.getElementById('btn-garage').addEventListener('click', openGarage);
  document.getElementById('btn-garage-done').addEventListener('click', closeGarage);
  garageEl.addEventListener('click', e => { if (e.target === garageEl) closeGarage(); });
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && garageEl.style.display === 'flex') closeGarage();
  });

  document.querySelectorAll('#garage .gtab').forEach(b => {
    b.addEventListener('click', () => { garageTeam = b.dataset.team; refreshGarage(); });
  });
  document.querySelectorAll('#garage .vtab').forEach(b => {
    b.addEventListener('click', () => { garageVType = b.dataset.vtype; refreshGarage(); });
  });

  document.getElementById('btn-loadout-random').addEventListener('click', () => {
    const pick = list => list[Math.floor(Math.random() * list.length)];
    const cfg = currentCfg();
    cfg.body = pick(ids(bodiesFor(garageVType)));
    cfg.paint = pick(PALETTE);
    cfg.accent = pick(PALETTE);
    cfg.decal = pick(ids(DECALS));
    cfg.finish = pick(ids(FINISHES));
    cfg.wheel = pick(ids(WHEELS));
    cfg.rim = pick(RIM_PALETTE);
    cfg.boost = pick(BOOST_PALETTE);
    cfg.topper = pick(ids(TOPPERS));
    saveLoadouts();
    refreshGarage();
  });

  document.getElementById('btn-loadout-reset').addEventListener('click', () => {
    loadouts[garageTeam][garageVType] = defaultLoadout(garageVType);
    saveLoadouts();
    refreshGarage();
  });

  window.addEventListener('resize', () => {
    if (pv && garageEl.style.display === 'flex') sizePreview();
  });

  function readTeamNames() {
    const blueVal = document.getElementById('blue-name').value.trim().toUpperCase();
    const orangeVal = document.getElementById('orange-name').value.trim().toUpperCase();
    teamNames.blue = blueVal || 'BLUE';
    teamNames.orange = orangeVal || 'ORANGE';
    document.getElementById('hud-blue-name').textContent = teamNames.blue;
    document.getElementById('hud-orange-name').textContent = teamNames.orange;
  }

  const modeButtons = {
    'btn-pvai': 'pvai',
    'btn-2v2': '2v2',
    'btn-heatseeker': 'heatseeker',
    'btn-heatseeker2v2': 'heatseeker2v2',
    'btn-pvp': 'pvp',
    'btn-monster1v1': 'monster',
    'btn-monster2v2': 'monster2v2',
  };
  Object.entries(modeButtons).forEach(([id, m]) => {
    const b = document.getElementById(id);
    if (b) b.addEventListener('click', () => { readTeamNames(); startGame(m); });
  });

  document.getElementById('btn-restart').addEventListener('click', () => {
    document.getElementById('overlay').style.display = 'none';
    init();
    countdown = 3;
    goalScoredPause = 0;
    gameRunning = true;
    ballCam = true;
    lastTime = performance.now();
    el.status.textContent = '';
    el.status.style.color = '';
    if (animFrame) cancelAnimationFrame(animFrame);
    loop();
  });

  document.getElementById('btn-menu').addEventListener('click', () => {
    if (animFrame) cancelAnimationFrame(animFrame);
    animFrame = null;
    gameRunning = false;
    sfx.engineStop();
    sfx.boostStop();
    showCountdown('');
    document.body.classList.remove('split-screen');
    document.getElementById('game-ui').style.display = 'none';
    document.getElementById('menu').style.display = 'block';
  });

  // Idle attract shot behind the menu so the canvas isn't blank if peeked at
  renderer.setViewport(0, 0, VW, VH);
  cameras[0].position.set(-120, 55, 95);
  cameras[0].lookAt(0, 6, 0);
  sun.shadow.needsUpdate = true;
  renderer.render(scene, cameras[0]);
})();

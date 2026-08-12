(function () {
  const canvas = document.getElementById('field');
  const ctx = canvas.getContext('2d');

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
    // Ball hit by car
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
      // Noise thud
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

    // Car-car bump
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
      // Metal clank noise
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

    // Goal scored
    goal() {
      const ctx = ensureAudio();
      const t = ctx.currentTime;
      // Rising fanfare chord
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
      // Crowd roar (filtered noise)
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

    // Countdown beep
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

    // Boost sound (continuous-ish, call repeatedly)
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

    // Explosion
    explosion() {
      const ctx = ensureAudio();
      const t = ctx.currentTime;
      // Low boom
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
      // Noise burst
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
      // Crackle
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

    // Victory fanfare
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
      // Sustain chord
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

    // Wall bounce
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

    // Engine hum (continuous)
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
      // speed: 0 to ~9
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

  // Dynamic sizing — fill viewport
  const isTouchEarly = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  let W, H, SCALE;

  function isLandscape() {
    return window.innerWidth > window.innerHeight;
  }

  function getHudHeight() {
    // Compact HUD in landscape touch mode
    if (isTouchEarly && isLandscape() && window.innerHeight <= 500) {
      return 28; // compact HUD only, boost bars hidden
    }
    return 70; // HUD + boost bars
  }

  function getTouchReserve() {
    // In landscape, controls overlay the canvas — no reserved space
    if (!isTouchEarly) return 0;
    if (isLandscape()) return 0;
    return 160; // portrait: controls below canvas
  }

  function sizeCanvas() {
    const aspect = 3 / 2; // width:height ratio
    const hudH = getHudHeight();
    const touchH = getTouchReserve();
    const maxW = window.innerWidth - 10;
    const maxH = window.innerHeight - hudH - touchH - 10;
    if (maxW / maxH > aspect) {
      H = Math.floor(maxH);
      W = Math.floor(H * aspect);
    } else {
      W = Math.floor(maxW);
      H = Math.floor(W / aspect);
    }
    // Ensure minimum size
    W = Math.max(W, 300);
    H = Math.max(H, 200);
    SCALE = W / 900; // scale factor relative to original 900×600
    canvas.width = W;
    canvas.height = H;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';

    // Update boost bar container width to match canvas
    document.querySelector('.boost-bars').style.width = W + 'px';
  }
  sizeCanvas();
  window.addEventListener('resize', () => {
    sizeCanvas();
    recalcFieldConstants();
  });
  // Also handle orientation change on mobile
  if (screen.orientation) {
    screen.orientation.addEventListener('change', () => {
      setTimeout(() => { sizeCanvas(); recalcFieldConstants(); }, 100);
    });
  }
  window.addEventListener('orientationchange', () => {
    setTimeout(() => { sizeCanvas(); recalcFieldConstants(); }, 200);
  });

  // Field constants (recalculated on resize)
  let GOAL_WIDTH, GOAL_HEIGHT, GOAL_Y, WALL;
  let CAR_WIDTH, CAR_HEIGHT, BALL_RADIUS;
  let BOOST_PAD_RADIUS;
  let BOOST_PADS;

  function recalcFieldConstants() {
    GOAL_WIDTH = Math.round(10 * SCALE);
    GOAL_HEIGHT = Math.round(160 * SCALE);
    GOAL_Y = (H - GOAL_HEIGHT) / 2;
    WALL = Math.round(10 * SCALE);
    CAR_WIDTH = Math.round(42 * SCALE);
    CAR_HEIGHT = Math.round(24 * SCALE);
    BALL_RADIUS = Math.round(12 * SCALE);
    BOOST_PAD_RADIUS = Math.round(15 * SCALE);
    BOOST_PADS = [
      { x: W / 2, y: 50 * SCALE },
      { x: W / 2, y: H - 50 * SCALE },
      { x: 150 * SCALE, y: H / 2 },
      { x: W - 150 * SCALE, y: H / 2 },
      { x: 200 * SCALE, y: 120 * SCALE },
      { x: W - 200 * SCALE, y: 120 * SCALE },
      { x: 200 * SCALE, y: H - 120 * SCALE },
      { x: W - 200 * SCALE, y: H - 120 * SCALE },
    ];
  }
  recalcFieldConstants();

  // Physics (scaled)
  const FRICTION = 0.985;
  const BALL_FRICTION = 0.998;
  const CAR_ACCEL = 0.35;
  const CAR_BOOST_ACCEL = 0.7;
  const CAR_TURN_SPEED = 0.055;
  const CAR_MAX_SPEED = 6;
  const CAR_BOOST_MAX_SPEED = 9;
  const BALL_MAX_SPEED = 12;
  const BOOST_MAX = 100;
  const BOOST_USE_RATE = 1.2;
  const BOOST_REGEN_RATE = 0.15;
  const MATCH_DURATION = 300; // 5 minutes in seconds

  const BOOST_PAD_AMOUNT = 35;
  const BOOST_PAD_RESPAWN = 5000; // ms

  let mode = 'pvai'; // 'pvp', 'pvai', '2v2', 'heatseeker', 'heatseeker2v2', 'monster', 'monster2v2'
  let difficulty = 'medium'; // 'easy', 'medium', 'hard'
  let monsterRole = 'monster'; // 'monster' = player is monster truck, 'car' = player is car
  let teamNames = { blue: 'BLUE', orange: 'ORANGE' };
  let gameRunning = false;
  let countdown = 0;
  let matchTime = MATCH_DURATION;
  let lastTime = 0;
  let animFrame;

  const keys = {};
  const scores = { blue: 0, orange: 0 };

  let ball, blue, orange, blue2, orange2;
  let allCars = [];      // all cars currently in play
  let blueCars = [];     // blue team
  let orangeCars = [];   // orange team
  let boostPadTimers = [];
  let goalScoredPause = 0;
  let goalScoredBy = '';

  // Particles
  let particles = [];

  // Heatseeker state
  let hsTargetTeam = null;  // which goal the ball is homing toward: 'blue' or 'orange'
  let hsHitCount = 0;       // number of consecutive hits — increases speed
  const HS_BASE_SPEED = 5;
  const HS_SPEED_INCREMENT = 1.2;
  const HS_MAX_SPEED = 18;
  const HS_TURN_RATE = 0.04; // how fast ball curves toward goal

  function isHeatseeker() { return mode === 'heatseeker' || mode === 'heatseeker2v2'; }
  function isMonster() { return mode === 'monster' || mode === 'monster2v2'; }

  // Monster truck constants
  const MONSTER_WIDTH = 54;
  const MONSTER_HEIGHT = 34;
  const MONSTER_MAX_SPEED = 3.5;
  const MONSTER_BOOST_MAX_SPEED = 5.5;
  const MONSTER_HIT_MULT = 2.2;       // ball hit power multiplier
  const MONSTER_DEMO_SPEED = 3;        // min speed to demolish a car
  const DEMO_RESPAWN_TIME = 180;       // frames (~3 seconds)

  function createCar(x, y, angle, team, vehicleType) {
    const isMon = vehicleType === 'monster';
    return {
      x, y, angle,
      vx: 0, vy: 0,
      boost: BOOST_MAX,
      team,
      vehicleType: vehicleType || 'car',
      width: isMon ? Math.round(MONSTER_WIDTH * SCALE) : CAR_WIDTH,
      height: isMon ? Math.round(MONSTER_HEIGHT * SCALE) : CAR_HEIGHT,
      alive: true,
      respawnTimer: 0,
      spawnX: x,
      spawnY: y,
      spawnAngle: angle,
    };
  }

  function createBall() {
    return {
      x: W / 2, y: H / 2,
      vx: 0, vy: 0,
      r: BALL_RADIUS,
    };
  }

  function is2v2() { return mode === '2v2' || mode === 'heatseeker2v2' || mode === 'monster2v2'; }

  function resetCar(car) {
    car.x = car.spawnX; car.y = car.spawnY; car.angle = car.spawnAngle;
    car.vx = 0; car.vy = 0; car.boost = BOOST_MAX;
    car.alive = true; car.respawnTimer = 0;
    const isMon = car.vehicleType === 'monster';
    car.width = isMon ? Math.round(MONSTER_WIDTH * SCALE) : CAR_WIDTH;
    car.height = isMon ? Math.round(MONSTER_HEIGHT * SCALE) : CAR_HEIGHT;
  }

  function resetPositions() {
    resetCar(blue);
    resetCar(orange);
    if (is2v2()) {
      resetCar(blue2);
      resetCar(orange2);
    }
    ball.x = W / 2; ball.y = H / 2;
    ball.vx = 0; ball.vy = 0;
    ball.r = BALL_RADIUS;
    hsTargetTeam = null;
    hsHitCount = 0;
    boostPadTimers = BOOST_PADS.map(() => 0);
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
    ball = createBall();
    // Determine vehicle types
    let blueType = 'car', orangeType = 'car';
    if (isMonster()) {
      if (monsterRole === 'monster') {
        blueType = 'monster'; orangeType = 'car';
      } else {
        blueType = 'car'; orangeType = 'monster';
      }
    }
    blue = createCar(200 * SCALE, H / 2, 0, 'blue', blueType);
    orange = createCar(W - 200 * SCALE, H / 2, Math.PI, 'orange', orangeType);
    if (is2v2()) {
      blue2 = createCar(120 * SCALE, H / 2 - 80 * SCALE, 0, 'blue', blueType);
      orange2 = createCar(W - 120 * SCALE, H / 2 + 80 * SCALE, Math.PI, 'orange', orangeType);
    } else {
      blue2 = null;
      orange2 = null;
    }
    buildCarLists();
    scores.blue = 0;
    scores.orange = 0;
    matchTime = MATCH_DURATION;
    particles = [];
    boostPadTimers = BOOST_PADS.map(() => 0);
    explosionTimer = 0;
    explodingCars = [];
    carExploded = false;
    victoryLap = false;
    victoryLapCars = [];
    victoryLapT = 0;
    victoryLapTimer = 0;
    resetPositions();
    updateHUD();
  }

  function startGame(m) {
    mode = (isTouchDevice && m === 'pvp') ? 'pvai' : m;
    // Heatseeker uses 1v1 car setup (not 2v2)
    document.getElementById('menu').style.display = 'none';
    document.getElementById('game-ui').style.display = 'block';
    document.getElementById('overlay').style.display = 'none';
    ensureAudio(); // init audio on user gesture
    init();
    countdown = 3;
    goalScoredPause = 0;
    gameRunning = true;
    lastTime = performance.now();
    document.getElementById('status-msg').textContent = '';
    loop();
  }

  function updateHUD() {
    document.getElementById('score-blue').textContent = scores.blue;
    document.getElementById('score-orange').textContent = scores.orange;
    const mins = Math.floor(matchTime / 60);
    const secs = Math.floor(matchTime % 60);
    document.getElementById('timer').textContent =
      `${mins}:${secs.toString().padStart(2, '0')}`;
    document.getElementById('boost-blue').style.width = `${blue.boost}%`;
    document.getElementById('boost-orange').style.width = `${orange.boost}%`;
    // Show hit count in heatseeker during play
    const statusEl = document.getElementById('status-msg');
    if (isHeatseeker() && gameRunning && goalScoredPause <= 0 && hsHitCount > 0) {
      const spd = Math.round(Math.min(HS_BASE_SPEED + hsHitCount * HS_SPEED_INCREMENT, HS_MAX_SPEED));
      statusEl.textContent = 'HITS: ' + hsHitCount + '  SPEED: ' + spd;
    }
  }

  // Input
  window.addEventListener('keydown', e => {
    keys[e.key.toLowerCase()] = true;
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', '/'].includes(e.key.toLowerCase())) {
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', e => {
    keys[e.key.toLowerCase()] = false;
  });

  // Touch detection & setup
  const isTouchDevice = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  if (isTouchDevice) {
    document.body.classList.add('touch-active');
  }

  // Virtual joystick state
  const touch = { stickX: 0, stickY: 0, boosting: false, stickActive: false, stickId: null, boostId: null };

  const joystickZone = document.getElementById('joystick-zone');
  const joystickBase = document.getElementById('joystick-base');
  const joystickKnob = document.getElementById('joystick-knob');
  const boostBtn = document.getElementById('boost-btn');

  function getStickMax() {
    const base = joystickBase.getBoundingClientRect();
    const knob = joystickKnob.getBoundingClientRect();
    return (base.width / 2) - (knob.width / 2);
  }

  function updateKnobPosition() {
    const sm = getStickMax();
    const px = touch.stickX * sm;
    const py = touch.stickY * sm;
    joystickKnob.style.transform = `translate(${px}px, ${py}px)`;
  }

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
      if (e.changedTouches[i].identifier === touch.stickId) {
        handleStickMove(e.changedTouches[i]);
      }
    }
  }, { passive: false });

  joystickZone.addEventListener('touchend', e => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === touch.stickId) {
        touch.stickActive = false;
        touch.stickId = null;
        touch.stickX = 0;
        touch.stickY = 0;
        updateKnobPosition();
      }
    }
  });

  joystickZone.addEventListener('touchcancel', () => {
    touch.stickActive = false;
    touch.stickId = null;
    touch.stickX = 0;
    touch.stickY = 0;
    updateKnobPosition();
  });

  function handleStickMove(t) {
    const rect = joystickBase.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = t.clientX - cx;
    let dy = t.clientY - cy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const sm = getStickMax();
    if (dist > sm) {
      dx = (dx / dist) * sm;
      dy = (dy / dist) * sm;
    }
    touch.stickX = dx / sm; // -1 to 1
    touch.stickY = dy / sm; // -1 to 1
    updateKnobPosition();
  }

  boostBtn.addEventListener('touchstart', e => {
    e.preventDefault();
    touch.boostId = e.changedTouches[0].identifier;
    touch.boosting = true;
    boostBtn.classList.add('active');
  }, { passive: false });

  boostBtn.addEventListener('touchend', e => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === touch.boostId) {
        touch.boosting = false;
        touch.boostId = null;
        boostBtn.classList.remove('active');
      }
    }
  });

  boostBtn.addEventListener('touchcancel', () => {
    touch.boosting = false;
    touch.boostId = null;
    boostBtn.classList.remove('active');
  });

  function handleTouchInput(car) {
    if (!touch.stickActive && !touch.boosting) {
      // No touch - just regen boost
      car.boost = Math.min(BOOST_MAX, car.boost + BOOST_REGEN_RATE);
      return;
    }

    const sx = touch.stickX;
    const sy = touch.stickY;
    const stickDist = Math.sqrt(sx * sx + sy * sy);
    const deadzone = 0.15;

    const isMon = car.vehicleType === 'monster';
    const boosting = touch.boosting && car.boost > 0;
    const accel = boosting ? CAR_BOOST_ACCEL : CAR_ACCEL;
    const maxSpd = boosting
      ? (isMon ? MONSTER_BOOST_MAX_SPEED : CAR_BOOST_MAX_SPEED)
      : (isMon ? MONSTER_MAX_SPEED : CAR_MAX_SPEED);

    if (stickDist > deadzone) {
      // Steer toward joystick direction
      const targetAngle = Math.atan2(sy, sx);
      let angleDiff = targetAngle - car.angle;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

      const turnRate = CAR_TURN_SPEED * Math.min(stickDist * 1.5, 1);
      if (angleDiff > 0.05) car.angle += Math.min(turnRate, angleDiff);
      else if (angleDiff < -0.05) car.angle -= Math.min(turnRate, -angleDiff);

      // Throttle proportional to stick distance
      const throttle = Math.min(stickDist, 1);
      car.vx += Math.cos(car.angle) * accel * throttle;
      car.vy += Math.sin(car.angle) * accel * throttle;
    }

    if (boosting) {
      car.boost -= BOOST_USE_RATE;
      if (car.boost < 0) car.boost = 0;
      spawnBoostParticle(car);
    } else {
      car.boost = Math.min(BOOST_MAX, car.boost + BOOST_REGEN_RATE);
    }

    const spd = Math.sqrt(car.vx * car.vx + car.vy * car.vy);
    if (spd > maxSpd) {
      car.vx = (car.vx / spd) * maxSpd;
      car.vy = (car.vy / spd) * maxSpd;
    }
  }

  function handleCarInput(car, up, down, left, right, boostKey) {
    const isMon = car.vehicleType === 'monster';
    const boosting = keys[boostKey] && car.boost > 0;
    const accel = boosting ? CAR_BOOST_ACCEL : CAR_ACCEL;
    const maxSpd = boosting
      ? (isMon ? MONSTER_BOOST_MAX_SPEED : CAR_BOOST_MAX_SPEED)
      : (isMon ? MONSTER_MAX_SPEED : CAR_MAX_SPEED);

    if (keys[left]) car.angle -= CAR_TURN_SPEED;
    if (keys[right]) car.angle += CAR_TURN_SPEED;

    if (keys[up]) {
      car.vx += Math.cos(car.angle) * accel;
      car.vy += Math.sin(car.angle) * accel;
    }
    if (keys[down]) {
      car.vx -= Math.cos(car.angle) * accel * 0.5;
      car.vy -= Math.sin(car.angle) * accel * 0.5;
    }

    if (boosting) {
      car.boost -= BOOST_USE_RATE;
      if (car.boost < 0) car.boost = 0;
      // Boost particles
      spawnBoostParticle(car);
    } else {
      car.boost = Math.min(BOOST_MAX, car.boost + BOOST_REGEN_RATE);
    }

    const spd = Math.sqrt(car.vx * car.vx + car.vy * car.vy);
    if (spd > maxSpd) {
      car.vx = (car.vx / spd) * maxSpd;
      car.vy = (car.vy / spd) * maxSpd;
    }
  }

  // AI
  // Difficulty parameters
  const DIFF_SETTINGS = {
    easy:   { turnMult: 0.55, accelMult: 0.6, maxSpdMult: 0.6, boostChance: 0.15, reactionDist: 120, aimJitter: 60 },
    medium: { turnMult: 1.0,  accelMult: 1.0, maxSpdMult: 1.0, boostChance: 0.5,  reactionDist: 200, aimJitter: 15 },
    hard:   { turnMult: 1.2,  accelMult: 1.15, maxSpdMult: 1.1, boostChance: 0.85, reactionDist: 300, aimJitter: 0 },
  };

  function aiControl(car) {
    const diff = DIFF_SETTINGS[difficulty] || DIFF_SETTINGS.medium;

    // Determine role: in 2v2, the second car plays defender
    const isOrangeTeam = car.team === 'orange';
    const isDefender = is2v2() && (car === blue2 || car === orange2);

    let aimX, aimY;

    if (isDefender) {
      const defX = isOrangeTeam ? W - 120 * SCALE : 120 * SCALE;
      const ballInOwnHalf = isOrangeTeam ? ball.x > W / 2 : ball.x < W / 2;

      if (ballInOwnHalf) {
        aimX = ball.x;
        aimY = ball.y;
      } else {
        aimX = defX;
        aimY = ball.y * 0.6 + H / 2 * 0.4;
      }
    } else {
      const behindBall = isOrangeTeam
        ? ball.x > car.x - 30 * SCALE
        : ball.x < car.x - 30 * SCALE;

      if (behindBall && !isOrangeTeam) {
        aimX = ball.x + 80 * SCALE;
        aimY = ball.y + (car.y > H / 2 ? -100 * SCALE : 100 * SCALE);
      } else if (behindBall && isOrangeTeam) {
        aimX = ball.x - 80 * SCALE;
        aimY = ball.y + (car.y > H / 2 ? -100 * SCALE : 100 * SCALE);
      } else {
        if (isOrangeTeam) {
          aimX = ball.x - 30 * SCALE;
          aimY = ball.y;
        } else {
          aimX = ball.x + 30 * SCALE;
          aimY = ball.y;
        }
      }
    }

    // Apply aim jitter (inaccuracy) based on difficulty
    if (diff.aimJitter > 0) {
      aimX += (Math.random() - 0.5) * diff.aimJitter * SCALE;
      aimY += (Math.random() - 0.5) * diff.aimJitter * SCALE;
    }

    let dx = aimX - car.x;
    let dy = aimY - car.y;
    const distToBall = Math.sqrt((ball.x - car.x) ** 2 + (ball.y - car.y) ** 2);
    const targetAngle = Math.atan2(dy, dx);

    let angleDiff = targetAngle - car.angle;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

    const aiTurnSpeed = CAR_TURN_SPEED * diff.turnMult;
    if (angleDiff > 0.05) car.angle += aiTurnSpeed;
    else if (angleDiff < -0.05) car.angle -= aiTurnSpeed;

    // Drive forward — boost based on difficulty
    const ballTowardOppGoal = isOrangeTeam ? ball.x > car.x : ball.x < car.x;
    const shouldBoost = distToBall < diff.reactionDist * SCALE
      && car.boost > 20
      && ballTowardOppGoal
      && !isDefender
      && Math.random() < diff.boostChance;
    const isMon = car.vehicleType === 'monster';
    const baseMax = shouldBoost
      ? (isMon ? MONSTER_BOOST_MAX_SPEED : CAR_BOOST_MAX_SPEED)
      : (isMon ? MONSTER_MAX_SPEED : CAR_MAX_SPEED);
    const aiAccel = (shouldBoost ? CAR_BOOST_ACCEL : CAR_ACCEL) * diff.accelMult;
    const aiMaxSpd = baseMax * diff.maxSpdMult;

    car.vx += Math.cos(car.angle) * aiAccel;
    car.vy += Math.sin(car.angle) * aiAccel;

    if (shouldBoost) {
      car.boost -= BOOST_USE_RATE;
      if (car.boost < 0) car.boost = 0;
      spawnBoostParticle(car);
    } else {
      car.boost = Math.min(BOOST_MAX, car.boost + BOOST_REGEN_RATE);
    }

    const spd = Math.sqrt(car.vx * car.vx + car.vy * car.vy);
    if (spd > aiMaxSpd) {
      car.vx = (car.vx / spd) * aiMaxSpd;
      car.vy = (car.vy / spd) * aiMaxSpd;
    }
  }

  function spawnBoostParticle(car) {
    const bx = car.x - Math.cos(car.angle) * (car.width / 2);
    const by = car.y - Math.sin(car.angle) * (car.height / 2);
    const color = car.team === 'blue' ? '#60a5fa' : '#fbbf24';
    particles.push({
      x: bx, y: by,
      vx: -Math.cos(car.angle) * 2 + (Math.random() - 0.5),
      vy: -Math.sin(car.angle) * 2 + (Math.random() - 0.5),
      life: 20,
      maxLife: 20,
      color,
      r: 4,
    });
  }

  function spawnGoalExplosion(x, y) {
    for (let i = 0; i < 40; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 5 + 1;
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 40 + Math.random() * 20,
        maxLife: 60,
        color: ['#f97316', '#fbbf24', '#fff', '#3b82f6'][Math.floor(Math.random() * 4)],
        r: 3 + Math.random() * 4,
      });
    }
  }

  function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life--;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function physicsUpdate(dt) {
    // Handle respawn timers for demolished cars
    allCars.forEach(car => {
      if (!car.alive) {
        car.respawnTimer -= dt;
        if (car.respawnTimer <= 0) {
          car.alive = true;
          car.x = car.spawnX; car.y = car.spawnY; car.angle = car.spawnAngle;
          car.vx = 0; car.vy = 0; car.boost = BOOST_MAX;
          // Respawn particles
          for (let i = 0; i < 15; i++) {
            const a = Math.random() * Math.PI * 2;
            particles.push({
              x: car.x, y: car.y,
              vx: Math.cos(a) * 2, vy: Math.sin(a) * 2,
              life: 20, maxLife: 20,
              color: car.team === 'blue' ? '#60a5fa' : '#fb923c',
              r: 3,
            });
          }
        }
        return;
      }
    });

    // Car friction & movement (alive only)
    allCars.forEach(car => {
      if (!car.alive) return;
      car.vx *= FRICTION;
      car.vy *= FRICTION;
      car.x += car.vx;
      car.y += car.vy;
    });

    // Ball friction (disabled in heatseeker when ball is homing)
    if (!isHeatseeker() || !hsTargetTeam) {
      ball.vx *= BALL_FRICTION;
      ball.vy *= BALL_FRICTION;
    }
    ball.x += ball.vx;
    ball.y += ball.vy;

    // Heatseeker: curve ball toward target goal
    if (isHeatseeker() && hsTargetTeam) {
      const targetX = hsTargetTeam === 'blue' ? WALL : W - WALL;
      const targetY = H / 2; // aim for center of goal
      const dx = targetX - ball.x;
      const dy = targetY - ball.y;
      const distToGoal = Math.sqrt(dx * dx + dy * dy);

      if (distToGoal > 1) {
        // Current ball angle
        const curAngle = Math.atan2(ball.vy, ball.vx);
        // Desired angle toward goal center
        const desAngle = Math.atan2(dy, dx);
        // Smoothly rotate ball direction toward target
        let diff = desAngle - curAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;

        const turnAmount = HS_TURN_RATE * Math.min(Math.abs(diff), 1);
        const newAngle = curAngle + Math.sign(diff) * turnAmount;

        const spd = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
        ball.vx = Math.cos(newAngle) * spd;
        ball.vy = Math.sin(newAngle) * spd;
      }
    }

    // Heatseeker ball trail
    if (isHeatseeker() && hsTargetTeam) {
      const trailColor = hsTargetTeam === 'blue' ? '#60a5fa' : '#fb923c';
      particles.push({
        x: ball.x, y: ball.y,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
        life: 12 + Math.random() * 8,
        maxLife: 20,
        color: trailColor,
        r: ball.r * 0.6,
      });
      // Speed-based extra particles
      if (hsHitCount > 2 && Math.random() < 0.5) {
        particles.push({
          x: ball.x + (Math.random() - 0.5) * ball.r,
          y: ball.y + (Math.random() - 0.5) * ball.r,
          vx: -ball.vx * 0.1 + (Math.random() - 0.5),
          vy: -ball.vy * 0.1 + (Math.random() - 0.5),
          life: 8 + Math.random() * 6,
          maxLife: 14,
          color: '#fff',
          r: 2 + Math.random() * 2,
        });
      }
    }

    // Clamp ball speed
    const maxBallSpd = isHeatseeker() ? HS_MAX_SPEED : BALL_MAX_SPEED;
    const ballSpd = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    if (ballSpd > maxBallSpd) {
      ball.vx = (ball.vx / ballSpd) * maxBallSpd;
      ball.vy = (ball.vy / ballSpd) * maxBallSpd;
    }

    // Wall collisions for cars
    allCars.forEach(car => { if (car.alive) constrainCar(car); });

    // Wall collisions for ball
    wallCollideBall();

    // Car-ball collision
    allCars.forEach(car => { if (car.alive) carBallCollision(car); });

    // Car-car collisions (all pairs)
    for (let i = 0; i < allCars.length; i++) {
      for (let j = i + 1; j < allCars.length; j++) {
        if (allCars[i].alive && allCars[j].alive) {
          carCarCollisionPair(allCars[i], allCars[j]);
        }
      }
    }

    // Boost pads
    const now = performance.now();
    BOOST_PADS.forEach((pad, i) => {
      if (boostPadTimers[i] > now) return;
      allCars.forEach(car => {
        if (!car.alive) return;
        const dx = car.x - pad.x;
        const dy = car.y - pad.y;
        if (Math.sqrt(dx * dx + dy * dy) < BOOST_PAD_RADIUS + 15 * SCALE) {
          car.boost = Math.min(BOOST_MAX, car.boost + BOOST_PAD_AMOUNT);
          boostPadTimers[i] = now + BOOST_PAD_RESPAWN;
        }
      });
    });

    // Goal detection
    checkGoals();
  }

  function constrainCar(car) {
    const hw = car.width / 2;
    const hh = car.height / 2;
    const margin = WALL;

    // Left/right walls (except goal openings)
    if (car.x - hw < margin) {
      if (car.y < GOAL_Y || car.y > GOAL_Y + GOAL_HEIGHT) {
        car.x = margin + hw;
        car.vx *= -0.5;
      }
    }
    if (car.x + hw > W - margin) {
      if (car.y < GOAL_Y || car.y > GOAL_Y + GOAL_HEIGHT) {
        car.x = W - margin - hw;
        car.vx *= -0.5;
      }
    }

    // Keep cars fully in bounds
    if (car.x - hw < 0) { car.x = hw; car.vx *= -0.5; }
    if (car.x + hw > W) { car.x = W - hw; car.vx *= -0.5; }
    if (car.y - hh < margin) { car.y = margin + hh; car.vy *= -0.5; }
    if (car.y + hh > H - margin) { car.y = H - margin - hh; car.vy *= -0.5; }
  }

  function wallCollideBall() {
    const r = ball.r;

    // Top/bottom walls
    if (ball.y - r < WALL) { ball.y = WALL + r; ball.vy *= -0.8; sfx.wallBounce(); }
    if (ball.y + r > H - WALL) { ball.y = H - WALL - r; ball.vy *= -0.8; sfx.wallBounce(); }

    // Left wall (except goal)
    if (ball.x - r < WALL) {
      if (ball.y < GOAL_Y || ball.y > GOAL_Y + GOAL_HEIGHT) {
        ball.x = WALL + r;
        if (isHeatseeker() && hsTargetTeam === 'blue') {
          // Saved! Redirect toward orange goal
          hsTargetTeam = 'orange';
          hsHitCount++;
          const spd = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
          const newSpd = Math.min(spd + HS_SPEED_INCREMENT, HS_MAX_SPEED);
          ball.vx = newSpd;
          ball.vy = (ball.vy > 0 ? 1 : -1) * Math.abs(ball.vy) * 0.3;
        } else {
          ball.vx *= -0.8;
        }
        sfx.wallBounce();
      }
    }
    // Right wall (except goal)
    if (ball.x + r > W - WALL) {
      if (ball.y < GOAL_Y || ball.y > GOAL_Y + GOAL_HEIGHT) {
        ball.x = W - WALL - r;
        if (isHeatseeker() && hsTargetTeam === 'orange') {
          // Saved! Redirect toward blue goal
          hsTargetTeam = 'blue';
          hsHitCount++;
          const spd = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
          const newSpd = Math.min(spd + HS_SPEED_INCREMENT, HS_MAX_SPEED);
          ball.vx = -newSpd;
          ball.vy = (ball.vy > 0 ? 1 : -1) * Math.abs(ball.vy) * 0.3;
        } else {
          ball.vx *= -0.8;
        }
        sfx.wallBounce();
      }
    }

    // Goal post collisions
    const posts = [
      { x: WALL, y: GOAL_Y },
      { x: WALL, y: GOAL_Y + GOAL_HEIGHT },
      { x: W - WALL, y: GOAL_Y },
      { x: W - WALL, y: GOAL_Y + GOAL_HEIGHT },
    ];
    posts.forEach(post => {
      const dx = ball.x - post.x;
      const dy = ball.y - post.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < r + 5 * SCALE) {
        const nx = dx / dist;
        const ny = dy / dist;
        ball.x = post.x + nx * (r + 5 * SCALE);
        ball.y = post.y + ny * (r + 5 * SCALE);
        const dot = ball.vx * nx + ball.vy * ny;
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
        ball.vx *= 0.8;
        ball.vy *= 0.8;
      }
    });
  }

  function carBallCollision(car) {
    const dx = ball.x - car.x;
    const dy = ball.y - car.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const minDist = ball.r + Math.max(car.width, car.height) / 2;

    if (dist < minDist && dist > 0) {
      const nx = dx / dist;
      const ny = dy / dist;

      // Push ball out
      ball.x = car.x + nx * minDist;
      ball.y = car.y + ny * minDist;

      // Transfer velocity
      const carSpeed = Math.sqrt(car.vx * car.vx + car.vy * car.vy);
      const hitMult = car.vehicleType === 'monster' ? MONSTER_HIT_MULT : 1.0;

      if (isHeatseeker()) {
        // Heatseeker: set ball targeting toward opponent's goal
        const prevTarget = hsTargetTeam;
        hsTargetTeam = car.team === 'blue' ? 'orange' : 'blue';
        hsHitCount++;

        // Set initial speed in the general hit direction, homing will correct it
        const hsSpeed = Math.min(HS_BASE_SPEED + hsHitCount * HS_SPEED_INCREMENT, HS_MAX_SPEED);
        const hitAngle = Math.atan2(ny, nx);
        ball.vx = Math.cos(hitAngle) * hsSpeed;
        ball.vy = Math.sin(hitAngle) * hsSpeed;
      } else {
        const hitPower = Math.max(carSpeed * 1.3, 3) * hitMult;
        ball.vx = nx * hitPower + car.vx * 0.5;
        ball.vy = ny * hitPower + car.vy * 0.5;
      }

      // Small pushback on car
      car.vx -= nx * 1.5;
      car.vy -= ny * 1.5;

      sfx.kick(carSpeed / CAR_MAX_SPEED);

      // Hit particles
      for (let i = 0; i < 6; i++) {
        particles.push({
          x: ball.x, y: ball.y,
          vx: (Math.random() - 0.5) * 4,
          vy: (Math.random() - 0.5) * 4,
          life: 15,
          maxLife: 15,
          color: '#fff',
          r: 2,
        });
      }
    }
  }

  function demolishCar(car) {
    car.alive = false;
    car.respawnTimer = DEMO_RESPAWN_TIME;
    sfx.explosion();
    spawnCarExplosion(car, 1.2);
  }

  function carCarCollisionPair(carA, carB) {
    const dx = carB.x - carA.x;
    const dy = carB.y - carA.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const minDist = Math.max(carA.width, carB.width);

    if (dist < minDist && dist > 0) {
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = minDist - dist;

      carA.x -= nx * overlap / 2;
      carA.y -= ny * overlap / 2;
      carB.x += nx * overlap / 2;
      carB.y += ny * overlap / 2;

      // Elastic-ish collision
      const relVx = carA.vx - carB.vx;
      const relVy = carA.vy - carB.vy;
      const relDot = relVx * nx + relVy * ny;

      carA.vx -= relDot * nx * 0.5;
      carA.vy -= relDot * ny * 0.5;
      carB.vx += relDot * nx * 0.5;
      carB.vy += relDot * ny * 0.5;

      // Monster demolition check
      if (isMonster()) {
        const spdA = Math.sqrt(carA.vx * carA.vx + carA.vy * carA.vy);
        const spdB = Math.sqrt(carB.vx * carB.vx + carB.vy * carB.vy);
        if (carA.vehicleType === 'monster' && carB.vehicleType === 'car' && spdA > MONSTER_DEMO_SPEED) {
          demolishCar(carB);
          return;
        }
        if (carB.vehicleType === 'monster' && carA.vehicleType === 'car' && spdB > MONSTER_DEMO_SPEED) {
          demolishCar(carA);
          return;
        }
      }

      sfx.bump();

      // Bump particles
      for (let i = 0; i < 8; i++) {
        particles.push({
          x: (carA.x + carB.x) / 2,
          y: (carA.y + carB.y) / 2,
          vx: (Math.random() - 0.5) * 5,
          vy: (Math.random() - 0.5) * 5,
          life: 20,
          maxLife: 20,
          color: '#ff6b6b',
          r: 3,
        });
      }
    }
  }

  function checkGoals() {
    // Ball in left goal (orange scores)
    if (ball.x - ball.r < 0 && ball.y > GOAL_Y && ball.y < GOAL_Y + GOAL_HEIGHT) {
      scores.orange++;
      goalScoredBy = 'ORANGE';
      goalScoredPause = 120;
      spawnGoalExplosion(ball.x, ball.y);
      sfx.goal();
      document.getElementById('status-msg').textContent = teamNames.orange + ' GOAL!';
      resetPositions();
    }
    // Ball in right goal (blue scores)
    if (ball.x + ball.r > W && ball.y > GOAL_Y && ball.y < GOAL_Y + GOAL_HEIGHT) {
      scores.blue++;
      goalScoredBy = 'BLUE';
      goalScoredPause = 120;
      spawnGoalExplosion(ball.x, ball.y);
      sfx.goal();
      document.getElementById('status-msg').textContent = teamNames.blue + ' GOAL!';
      resetPositions();
    }
  }

  // Drawing
  function drawField() {
    // ── Base grass color ──
    const grassBase = ctx.createLinearGradient(0, 0, 0, H);
    grassBase.addColorStop(0, '#1b6b30');
    grassBase.addColorStop(0.5, '#17612a');
    grassBase.addColorStop(1, '#1b6b30');
    ctx.fillStyle = grassBase;
    ctx.fillRect(0, 0, W, H);

    // ── Mowed grass stripes ──
    const stripeW = 45 * SCALE;
    for (let i = 0; i < W / stripeW; i++) {
      if (i % 2 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.03)';
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.03)';
      }
      ctx.fillRect(i * stripeW, WALL, stripeW, H - WALL * 2);
    }

    // ── Grass texture (subtle grain) ──
    ctx.strokeStyle = 'rgba(0,50,0,0.06)';
    ctx.lineWidth = 0.5;
    for (let i = 0; i < 200; i++) {
      const gx = Math.random() * W;
      const gy = WALL + Math.random() * (H - WALL * 2);
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + (Math.random() - 0.5) * 3, gy - Math.random() * 4);
      ctx.stroke();
    }

    // ── Field border (inner playing area outline) ──
    const fieldPad = WALL + 4;
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2.5;
    // Top
    ctx.beginPath();
    ctx.moveTo(fieldPad, fieldPad);
    ctx.lineTo(W - fieldPad, fieldPad);
    ctx.stroke();
    // Bottom
    ctx.beginPath();
    ctx.moveTo(fieldPad, H - fieldPad);
    ctx.lineTo(W - fieldPad, H - fieldPad);
    ctx.stroke();
    // Left top
    ctx.beginPath();
    ctx.moveTo(fieldPad, fieldPad);
    ctx.lineTo(fieldPad, GOAL_Y - 5);
    ctx.stroke();
    // Left bottom
    ctx.beginPath();
    ctx.moveTo(fieldPad, GOAL_Y + GOAL_HEIGHT + 5);
    ctx.lineTo(fieldPad, H - fieldPad);
    ctx.stroke();
    // Right top
    ctx.beginPath();
    ctx.moveTo(W - fieldPad, fieldPad);
    ctx.lineTo(W - fieldPad, GOAL_Y - 5);
    ctx.stroke();
    // Right bottom
    ctx.beginPath();
    ctx.moveTo(W - fieldPad, GOAL_Y + GOAL_HEIGHT + 5);
    ctx.lineTo(W - fieldPad, H - fieldPad);
    ctx.stroke();

    // ── Center line ──
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2, fieldPad);
    ctx.lineTo(W / 2, H - fieldPad);
    ctx.stroke();

    // ── Center circle ──
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 70 * SCALE, 0, Math.PI * 2);
    ctx.stroke();

    // Center dot
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 4, 0, Math.PI * 2);
    ctx.fill();

    // ── Penalty / goal boxes ──
    const boxW = 70 * SCALE, boxH = GOAL_HEIGHT + 40 * SCALE;
    const boxY = (H - boxH) / 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 1.5;
    // Left box
    ctx.strokeRect(fieldPad, boxY, boxW, boxH);
    // Right box
    ctx.strokeRect(W - fieldPad - boxW, boxY, boxW, boxH);

    // ── Small goal boxes ──
    const sBoxW = 30 * SCALE, sBoxH = GOAL_HEIGHT + 10 * SCALE;
    const sBoxY = (H - sBoxH) / 2;
    ctx.strokeRect(fieldPad, sBoxY, sBoxW, sBoxH);
    ctx.strokeRect(W - fieldPad - sBoxW, sBoxY, sBoxW, sBoxH);

    // ── Penalty arcs ──
    ctx.beginPath();
    ctx.arc(fieldPad + boxW, H / 2, 30 * SCALE, -Math.PI / 3, Math.PI / 3);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(W - fieldPad - boxW, H / 2, 30 * SCALE, Math.PI - Math.PI / 3, Math.PI + Math.PI / 3);
    ctx.stroke();

    // ── Corner arcs ──
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 1.5;
    const corners = [
      [fieldPad, fieldPad],
      [W - fieldPad, fieldPad],
      [fieldPad, H - fieldPad],
      [W - fieldPad, H - fieldPad],
    ];
    const cornerAngles = [
      [0, Math.PI / 2],
      [Math.PI / 2, Math.PI],
      [-Math.PI / 2, 0],
      [Math.PI, Math.PI * 1.5],
    ];
    corners.forEach(([cx, cy], i) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 15 * SCALE, cornerAngles[i][0], cornerAngles[i][1]);
      ctx.stroke();
    });

    // ── Arena walls ──
    // Wall gradient (metallic look)
    const wallGradTop = ctx.createLinearGradient(0, 0, 0, WALL);
    wallGradTop.addColorStop(0, '#555');
    wallGradTop.addColorStop(0.5, '#3a3a3a');
    wallGradTop.addColorStop(1, '#2a2a2a');
    const wallGradBottom = ctx.createLinearGradient(0, H - WALL, 0, H);
    wallGradBottom.addColorStop(0, '#2a2a2a');
    wallGradBottom.addColorStop(0.5, '#3a3a3a');
    wallGradBottom.addColorStop(1, '#555');
    const wallGradLeft = ctx.createLinearGradient(0, 0, WALL, 0);
    wallGradLeft.addColorStop(0, '#555');
    wallGradLeft.addColorStop(0.5, '#3a3a3a');
    wallGradLeft.addColorStop(1, '#2a2a2a');
    const wallGradRight = ctx.createLinearGradient(W - WALL, 0, W, 0);
    wallGradRight.addColorStop(0, '#2a2a2a');
    wallGradRight.addColorStop(0.5, '#3a3a3a');
    wallGradRight.addColorStop(1, '#555');

    // Top wall
    ctx.fillStyle = wallGradTop;
    ctx.fillRect(0, 0, W, WALL);
    // Bottom wall
    ctx.fillStyle = wallGradBottom;
    ctx.fillRect(0, H - WALL, W, WALL);
    // Left wall segments
    ctx.fillStyle = wallGradLeft;
    ctx.fillRect(0, WALL, WALL, GOAL_Y - WALL);
    ctx.fillRect(0, GOAL_Y + GOAL_HEIGHT, WALL, H - GOAL_Y - GOAL_HEIGHT - WALL);
    // Right wall segments
    ctx.fillStyle = wallGradRight;
    ctx.fillRect(W - WALL, WALL, WALL, GOAL_Y - WALL);
    ctx.fillRect(W - WALL, GOAL_Y + GOAL_HEIGHT, WALL, H - GOAL_Y - GOAL_HEIGHT - WALL);

    // Wall inner edge highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.strokeRect(WALL, WALL, W - WALL * 2, H - WALL * 2);

    // Wall bolts/rivets
    ctx.fillStyle = 'rgba(100,100,100,0.5)';
    const boltSp = 40 * SCALE;
    const boltR = 1.5 * SCALE;
    for (let x = 20 * SCALE; x < W; x += boltSp) {
      ctx.beginPath(); ctx.arc(x, 3 * SCALE, boltR, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x, H - 3 * SCALE, boltR, 0, Math.PI * 2); ctx.fill();
    }
    for (let y = WALL + 20 * SCALE; y < GOAL_Y; y += boltSp) {
      ctx.beginPath(); ctx.arc(3 * SCALE, y, boltR, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(W - 3 * SCALE, y, boltR, 0, Math.PI * 2); ctx.fill();
    }
    for (let y = GOAL_Y + GOAL_HEIGHT + 20 * SCALE; y < H - WALL; y += boltSp) {
      ctx.beginPath(); ctx.arc(3 * SCALE, y, boltR, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(W - 3 * SCALE, y, boltR, 0, Math.PI * 2); ctx.fill();
    }

    // ── Goals ──
    const goalDepth = WALL;

    // Left goal (blue team defends)
    // Goal back wall
    ctx.fillStyle = 'rgba(30,58,138,0.4)';
    ctx.fillRect(0, GOAL_Y, goalDepth, GOAL_HEIGHT);
    // Goal floor
    ctx.fillStyle = 'rgba(30,58,138,0.15)';
    ctx.fillRect(0, GOAL_Y, goalDepth + 10, GOAL_HEIGHT);

    // Right goal (orange team defends)
    ctx.fillStyle = 'rgba(124,45,18,0.4)';
    ctx.fillRect(W - goalDepth, GOAL_Y, goalDepth, GOAL_HEIGHT);
    ctx.fillStyle = 'rgba(124,45,18,0.15)';
    ctx.fillRect(W - goalDepth - 10, GOAL_Y, goalDepth + 10, GOAL_HEIGHT);

    // ── Goal nets (mesh pattern) ──
    const drawNet = (startX, endX, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 0.5;
      const spacing = 8 * SCALE;
      // Horizontal lines
      for (let y = GOAL_Y; y <= GOAL_Y + GOAL_HEIGHT; y += spacing) {
        ctx.beginPath();
        ctx.moveTo(startX, y);
        ctx.lineTo(endX, y);
        ctx.stroke();
      }
      // Vertical lines
      const minX = Math.min(startX, endX);
      const maxX = Math.max(startX, endX);
      for (let x = minX; x <= maxX; x += spacing) {
        ctx.beginPath();
        ctx.moveTo(x, GOAL_Y);
        ctx.lineTo(x, GOAL_Y + GOAL_HEIGHT);
        ctx.stroke();
      }
    };
    drawNet(0, goalDepth, 'rgba(96,165,250,0.3)');
    drawNet(W - goalDepth, W, 'rgba(251,146,36,0.3)');

    // ── Goal posts (3D cylindrical look) ──
    const postR = 5 * SCALE;
    const drawPost = (px, py) => {
      // Post shadow
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.arc(px + 1, py + 1, postR, 0, Math.PI * 2);
      ctx.fill();
      // Post body
      const postGrad = ctx.createRadialGradient(px - 1, py - 1, 0, px, py, postR);
      postGrad.addColorStop(0, '#ffffff');
      postGrad.addColorStop(0.5, '#dddddd');
      postGrad.addColorStop(1, '#999999');
      ctx.fillStyle = postGrad;
      ctx.beginPath();
      ctx.arc(px, py, postR, 0, Math.PI * 2);
      ctx.fill();
      // Post outline
      ctx.strokeStyle = 'rgba(0,0,0,0.2)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      // Specular highlight
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.arc(px - 1.5 * SCALE, py - 1.5 * SCALE, 1.5 * SCALE, 0, Math.PI * 2);
      ctx.fill();
    };

    // Left goal posts
    drawPost(WALL, GOAL_Y);
    drawPost(WALL, GOAL_Y + GOAL_HEIGHT);
    // Right goal posts
    drawPost(W - WALL, GOAL_Y);
    drawPost(W - WALL, GOAL_Y + GOAL_HEIGHT);

    // ── Crossbar (top bar connecting posts) ──
    const drawCrossbar = (x, y1, y2, teamColor) => {
      const barGrad = ctx.createLinearGradient(x - 3, 0, x + 3, 0);
      barGrad.addColorStop(0, '#ccc');
      barGrad.addColorStop(0.3, '#fff');
      barGrad.addColorStop(1, '#aaa');
      ctx.fillStyle = barGrad;
      ctx.fillRect(x - 2, y1, 4, y2 - y1);
      ctx.strokeStyle = 'rgba(0,0,0,0.15)';
      ctx.lineWidth = 0.5;
      ctx.strokeRect(x - 2, y1, 4, y2 - y1);
    };
    drawCrossbar(WALL, GOAL_Y, GOAL_Y + GOAL_HEIGHT, 'blue');
    drawCrossbar(W - WALL, GOAL_Y, GOAL_Y + GOAL_HEIGHT, 'orange');

    // ── Goal line glow ──
    ctx.shadowColor = 'rgba(59,130,246,0.4)';
    ctx.shadowBlur = 10;
    ctx.strokeStyle = 'rgba(59,130,246,0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(WALL, GOAL_Y);
    ctx.lineTo(WALL, GOAL_Y + GOAL_HEIGHT);
    ctx.stroke();
    ctx.shadowColor = 'rgba(249,115,22,0.4)';
    ctx.strokeStyle = 'rgba(249,115,22,0.3)';
    ctx.beginPath();
    ctx.moveTo(W - WALL, GOAL_Y);
    ctx.lineTo(W - WALL, GOAL_Y + GOAL_HEIGHT);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // ── Team logos / zone coloring ──
    // Blue half subtle tint
    ctx.fillStyle = 'rgba(30,64,175,0.04)';
    ctx.fillRect(WALL, WALL, W / 2 - WALL, H - WALL * 2);
    // Orange half subtle tint
    ctx.fillStyle = 'rgba(194,65,12,0.04)';
    ctx.fillRect(W / 2, WALL, W / 2 - WALL, H - WALL * 2);

    // ── Stadium lights effect (corner glows) ──
    const drawStadiumLight = (lx, ly) => {
      const lightGrad = ctx.createRadialGradient(lx, ly, 0, lx, ly, 120 * SCALE);
      lightGrad.addColorStop(0, 'rgba(255,255,220,0.06)');
      lightGrad.addColorStop(1, 'rgba(255,255,220,0)');
      ctx.fillStyle = lightGrad;
      ctx.fillRect(0, 0, W, H);
    };
    drawStadiumLight(0, 0);
    drawStadiumLight(W, 0);
    drawStadiumLight(0, H);
    drawStadiumLight(W, H);
  }

  function drawBoostPads() {
    const now = performance.now();
    BOOST_PADS.forEach((pad, i) => {
      const active = boostPadTimers[i] <= now;

      if (active) {
        // Outer glow
        const outerGlow = ctx.createRadialGradient(pad.x, pad.y, BOOST_PAD_RADIUS * 0.5, pad.x, pad.y, BOOST_PAD_RADIUS * 2);
        outerGlow.addColorStop(0, 'rgba(251,191,36,0.15)');
        outerGlow.addColorStop(1, 'rgba(251,191,36,0)');
        ctx.fillStyle = outerGlow;
        ctx.beginPath();
        ctx.arc(pad.x, pad.y, BOOST_PAD_RADIUS * 2, 0, Math.PI * 2);
        ctx.fill();

        // Base plate
        ctx.fillStyle = 'rgba(60,60,60,0.6)';
        ctx.beginPath();
        ctx.arc(pad.x, pad.y, BOOST_PAD_RADIUS, 0, Math.PI * 2);
        ctx.fill();

        // Inner glowing orb
        const orbGrad = ctx.createRadialGradient(pad.x, pad.y - 2, 0, pad.x, pad.y, BOOST_PAD_RADIUS * 0.75);
        orbGrad.addColorStop(0, '#fff8e1');
        orbGrad.addColorStop(0.3, '#fbbf24');
        orbGrad.addColorStop(0.7, '#f59e0b');
        orbGrad.addColorStop(1, 'rgba(217,119,6,0.4)');
        ctx.fillStyle = orbGrad;
        ctx.beginPath();
        ctx.arc(pad.x, pad.y, BOOST_PAD_RADIUS * 0.7, 0, Math.PI * 2);
        ctx.fill();

        // Pulsing ring animation
        const pulse = Math.sin(now / 300 + i) * 0.15 + 0.85;
        ctx.strokeStyle = `rgba(251,191,36,${0.5 * pulse})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(pad.x, pad.y, BOOST_PAD_RADIUS * pulse, 0, Math.PI * 2);
        ctx.stroke();

        // Chevron arrows pointing up (energy symbol)
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.font = `bold ${Math.round(10 * SCALE)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('\u26A1', pad.x, pad.y);

        // Specular dot
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath();
        ctx.arc(pad.x - 3, pad.y - 3, 2, 0, Math.PI * 2);
        ctx.fill();

        // Outer ring
        ctx.strokeStyle = 'rgba(251,191,36,0.4)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(pad.x, pad.y, BOOST_PAD_RADIUS, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // Inactive pad - dim and flat
        ctx.fillStyle = 'rgba(40,40,40,0.4)';
        ctx.beginPath();
        ctx.arc(pad.x, pad.y, BOOST_PAD_RADIUS, 0, Math.PI * 2);
        ctx.fill();

        // Dim ring
        ctx.strokeStyle = 'rgba(100,100,100,0.2)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(pad.x, pad.y, BOOST_PAD_RADIUS, 0, Math.PI * 2);
        ctx.stroke();

        // Faint icon
        ctx.fillStyle = 'rgba(150,150,150,0.2)';
        ctx.font = `bold ${Math.round(10 * SCALE)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('\u26A1', pad.x, pad.y);
      }
    });
  }

  function drawCar(car) {
    if (car.vehicleType === 'monster') {
      drawMonsterTruck(car);
      return;
    }

    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);

    const w = car.width;
    const h = car.height;
    const isBlue = car.team === 'blue';

    // Color palette — deep metallic
    const primary = isBlue ? '#2563eb' : '#ea580c';
    const primaryLight = isBlue ? '#60a5fa' : '#fb923c';
    const primaryMid = isBlue ? '#3b82f6' : '#f97316';
    const primaryDark = isBlue ? '#1e3a8a' : '#7c2d12';
    const primaryDeep = isBlue ? '#172554' : '#431407';
    const chromeDark = '#2a2a3e';
    const chromeMid = '#555';
    const chromeLight = '#aaa';

    // ═══ GROUND SHADOW ═══
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(3, 3, w / 2 + 3, h / 2 + 1.5, 0.05, 0, Math.PI * 2);
    ctx.fill();

    // ═══ WHEELS ═══
    const wheelW = 12, wheelH = 6;
    const wheelFX = w / 2 - 8;
    const wheelRX = -w / 2 + 5;
    const wheelY = h / 2 + 1;

    const drawWheel = (wx, wy) => {
      ctx.save();
      ctx.translate(wx, wy);

      // Tire rubber
      ctx.fillStyle = '#0d0d0d';
      ctx.beginPath();
      ctx.roundRect(-wheelW / 2, -wheelH / 2, wheelW, wheelH, 2.5);
      ctx.fill();

      // Sidewall bead
      ctx.strokeStyle = '#1a1a1a';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.roundRect(-wheelW / 2 + 0.5, -wheelH / 2 + 0.5, wheelW - 1, wheelH - 1, 2);
      ctx.stroke();

      // Tread pattern — angled slashes
      ctx.strokeStyle = '#1e1e1e';
      ctx.lineWidth = 0.7;
      for (let t = -wheelW / 2 + 2; t < wheelW / 2 - 1; t += 2.2) {
        ctx.beginPath();
        ctx.moveTo(t, -wheelH / 2 + 0.5);
        ctx.lineTo(t + 1, wheelH / 2 - 0.5);
        ctx.stroke();
      }

      // Rim — chrome gradient
      const rimW = wheelW - 4, rimH = wheelH - 2;
      const rimGrad = ctx.createRadialGradient(-0.5, -0.5, 0, 0, 0, rimH / 2 + 1);
      rimGrad.addColorStop(0, '#ddd');
      rimGrad.addColorStop(0.35, '#bbb');
      rimGrad.addColorStop(0.7, '#888');
      rimGrad.addColorStop(1, '#555');
      ctx.fillStyle = rimGrad;
      ctx.beginPath();
      ctx.roundRect(-rimW / 2, -rimH / 2, rimW, rimH, 1.5);
      ctx.fill();

      // Rim edge
      ctx.strokeStyle = '#444';
      ctx.lineWidth = 0.5;
      ctx.stroke();

      // Rim shine
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(-rimW / 2 + 1, -rimH / 2, rimW - 2, 1.2);

      // 5-spoke pattern
      ctx.strokeStyle = '#777';
      ctx.lineWidth = 0.6;
      for (let s = 0; s < 5; s++) {
        const sa = (Math.PI * 2 / 5) * s;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(sa) * (rimW / 2 - 1), Math.sin(sa) * (rimH / 2 - 0.5));
        ctx.stroke();
      }

      // Center hub
      const hubGrad = ctx.createRadialGradient(-0.3, -0.3, 0, 0, 0, 1.8);
      hubGrad.addColorStop(0, '#eee');
      hubGrad.addColorStop(0.5, '#bbb');
      hubGrad.addColorStop(1, '#666');
      ctx.fillStyle = hubGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#555';
      ctx.lineWidth = 0.3;
      ctx.stroke();

      ctx.restore();
    };

    drawWheel(wheelFX, -wheelY);
    drawWheel(wheelFX, wheelY);
    drawWheel(wheelRX, -wheelY);
    drawWheel(wheelRX, wheelY);

    // ═══ WHEEL ARCHES ═══
    ctx.fillStyle = chromeDark;
    [wheelFX, wheelRX].forEach(wx => {
      [-1, 1].forEach(side => {
        ctx.beginPath();
        ctx.arc(wx, side * (h / 2 - 0.5), 7.5, 0, Math.PI * 2);
        ctx.fill();
      });
    });

    // ═══ MAIN BODY — sculpted sports car shape ═══
    const bodyGrad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    bodyGrad.addColorStop(0, primaryLight);
    bodyGrad.addColorStop(0.15, primaryMid);
    bodyGrad.addColorStop(0.4, primary);
    bodyGrad.addColorStop(0.6, primary);
    bodyGrad.addColorStop(0.85, primaryMid);
    bodyGrad.addColorStop(1, primaryDark);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 4, -h / 2 + 2);
    ctx.lineTo(w / 2 - 3, -h / 2 + 1);
    ctx.quadraticCurveTo(w / 2 + 1, -h / 2 + 1, w / 2 + 1, -h / 2 + 4);
    ctx.lineTo(w / 2 + 2, h / 2 - 4);
    ctx.quadraticCurveTo(w / 2 + 1, h / 2 - 1, w / 2 - 3, h / 2 - 1);
    ctx.lineTo(-w / 2 + 4, h / 2 - 2);
    ctx.quadraticCurveTo(-w / 2 + 1, h / 2 - 2, -w / 2 + 1, h / 2 - 5);
    ctx.lineTo(-w / 2, -h / 2 + 5);
    ctx.quadraticCurveTo(-w / 2 + 1, -h / 2 + 2, -w / 2 + 4, -h / 2 + 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = primaryDark;
    ctx.lineWidth = 1;
    ctx.stroke();

    // ── Metallic reflection band (top) ──
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 6, -h / 2 + 2.5);
    ctx.lineTo(w / 2 - 4, -h / 2 + 1.5);
    ctx.lineTo(w / 2 - 4, -h / 2 + 4.5);
    ctx.lineTo(-w / 2 + 6, -h / 2 + 5.5);
    ctx.closePath();
    ctx.fill();

    // ── Lower body shadow ──
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 6, h / 2 - 5);
    ctx.lineTo(w / 2 - 4, h / 2 - 4);
    ctx.lineTo(w / 2 - 4, h / 2 - 1.5);
    ctx.lineTo(-w / 2 + 6, h / 2 - 2.5);
    ctx.closePath();
    ctx.fill();

    // ── Side character line (sharp crease) ──
    ctx.strokeStyle = primaryDark;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 8, -h / 2 + 5);
    ctx.lineTo(w / 2 - 5, -h / 2 + 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 8, h / 2 - 5);
    ctx.lineTo(w / 2 - 5, h / 2 - 4);
    ctx.stroke();

    // ── Door panel line ──
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(1, -h / 2 + 3);
    ctx.lineTo(1, h / 2 - 3);
    ctx.stroke();

    // ── Hood panel lines ──
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(12, -h / 2 + 2);
    ctx.lineTo(12, h / 2 - 2);
    ctx.stroke();

    // ── Racing stripe (dual thin) ──
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(-w / 2 + 8, -2.5, w - 14, 1.5);
    ctx.fillRect(-w / 2 + 8, 1, w - 14, 1.5);

    // ═══ FRONT BUMPER & SPLITTER ═══
    const bumperGrad = ctx.createLinearGradient(w / 2 - 6, 0, w / 2 + 2, 0);
    bumperGrad.addColorStop(0, primaryDeep);
    bumperGrad.addColorStop(0.5, chromeDark);
    bumperGrad.addColorStop(1, '#111');
    ctx.fillStyle = bumperGrad;
    ctx.beginPath();
    ctx.roundRect(w / 2 - 6, -h / 2 + 2, 8, h - 4, [0, 3, 3, 0]);
    ctx.fill();

    // Carbon fiber splitter
    ctx.fillStyle = '#0e0e0e';
    ctx.fillRect(w / 2 - 1, -h / 2 + 3, 3, h - 6);
    // Splitter texture
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 0.3;
    for (let s = -h / 2 + 4; s < h / 2 - 4; s += 2) {
      ctx.beginPath();
      ctx.moveTo(w / 2 - 1, s);
      ctx.lineTo(w / 2 + 2, s + 1);
      ctx.stroke();
    }

    // ═══ FRONT GRILLE ═══
    ctx.fillStyle = '#080808';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 6, -3.5, 5, 7, 1);
    ctx.fill();
    // Mesh pattern
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 0.4;
    for (let g = -3; g <= 3; g += 1.5) {
      ctx.beginPath();
      ctx.moveTo(w / 2 - 6, g);
      ctx.lineTo(w / 2 - 1, g);
      ctx.stroke();
    }
    for (let g = w / 2 - 5; g < w / 2 - 1; g += 1.5) {
      ctx.beginPath();
      ctx.moveTo(g, -3);
      ctx.lineTo(g, 3);
      ctx.stroke();
    }

    // ═══ HEADLIGHTS (DRL-style LED strips) ═══
    [-1, 1].forEach(side => {
      const ly = side * (h / 2 - 5);
      // Housing
      ctx.fillStyle = '#222';
      ctx.beginPath();
      ctx.roundRect(w / 2 - 5, ly - 2.5, 6, 5, 1.5);
      ctx.fill();
      // LED DRL strip
      ctx.fillStyle = '#fffde6';
      ctx.shadowColor = 'rgba(255,255,220,0.8)';
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.roundRect(w / 2 - 4, ly - 1.5, 4, 3, 1);
      ctx.fill();
      ctx.shadowBlur = 0;
      // Inner reflector
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.arc(w / 2 - 2, ly, 1, 0, Math.PI * 2);
      ctx.fill();
      // Ambient glow
      const hlG = ctx.createRadialGradient(w / 2 - 1, ly, 0, w / 2, ly, 10);
      hlG.addColorStop(0, 'rgba(255,255,220,0.4)');
      hlG.addColorStop(1, 'rgba(255,255,220,0)');
      ctx.fillStyle = hlG;
      ctx.beginPath();
      ctx.arc(w / 2, ly, 10, 0, Math.PI * 2);
      ctx.fill();
    });

    // ═══ REAR BUMPER / DIFFUSER ═══
    const rBumpGrad = ctx.createLinearGradient(-w / 2 - 1, 0, -w / 2 + 5, 0);
    rBumpGrad.addColorStop(0, '#111');
    rBumpGrad.addColorStop(0.5, chromeDark);
    rBumpGrad.addColorStop(1, primaryDeep);
    ctx.fillStyle = rBumpGrad;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2 + 2, 6, h - 4, [3, 0, 0, 3]);
    ctx.fill();
    // Diffuser fins
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 0.5;
    for (let d = -h / 2 + 4; d < h / 2 - 3; d += 2.5) {
      ctx.beginPath();
      ctx.moveTo(-w / 2, d);
      ctx.lineTo(-w / 2 + 4, d);
      ctx.stroke();
    }

    // ═══ TAILLIGHTS (LED bar style) ═══
    [-1, 1].forEach(side => {
      const ly = side * (h / 2 - 5);
      // Housing
      ctx.fillStyle = '#2a0000';
      ctx.beginPath();
      ctx.roundRect(-w / 2, ly - 2, 5, 4, 1);
      ctx.fill();
      // LED glow
      ctx.fillStyle = '#dc2626';
      ctx.shadowColor = '#dc2626';
      ctx.shadowBlur = 5;
      ctx.beginPath();
      ctx.roundRect(-w / 2 + 0.5, ly - 1.5, 3.5, 3, 0.8);
      ctx.fill();
      ctx.shadowBlur = 0;
      // Inner bright line
      ctx.fillStyle = '#ff4444';
      ctx.fillRect(-w / 2 + 1, ly - 0.5, 2.5, 1);
    });

    // ═══ SPOILER (GT wing) ═══
    // End plates
    ctx.fillStyle = primaryDeep;
    ctx.fillRect(-w / 2 - 3, -h / 2 + 3, 2, 3);
    ctx.fillRect(-w / 2 - 3, h / 2 - 6, 2, 3);
    // Wing blade
    const wingGrad = ctx.createLinearGradient(-w / 2 - 4, 0, -w / 2 - 1, 0);
    wingGrad.addColorStop(0, '#111');
    wingGrad.addColorStop(0.5, primaryDark);
    wingGrad.addColorStop(1, primaryDeep);
    ctx.fillStyle = wingGrad;
    ctx.fillRect(-w / 2 - 4, -h / 2 + 2, 4, h - 4);
    // Wing highlight
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(-w / 2 - 4, -h / 2 + 2, 4, 1.5);
    // Wing edge
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 0.4;
    ctx.strokeRect(-w / 2 - 4, -h / 2 + 2, 4, h - 4);

    // ═══ WINDSHIELD (curved, tinted) ═══
    const windGrad = ctx.createLinearGradient(4, -h / 2, 4, h / 2);
    windGrad.addColorStop(0, 'rgba(120,190,255,0.55)');
    windGrad.addColorStop(0.25, 'rgba(160,210,255,0.3)');
    windGrad.addColorStop(0.5, 'rgba(180,220,255,0.25)');
    windGrad.addColorStop(0.75, 'rgba(160,210,255,0.3)');
    windGrad.addColorStop(1, 'rgba(120,190,255,0.55)');
    ctx.fillStyle = windGrad;
    ctx.beginPath();
    ctx.moveTo(2, -h / 2 + 3);
    ctx.quadraticCurveTo(7, -h / 2 + 2.5, 11, -h / 2 + 4);
    ctx.lineTo(11, h / 2 - 4);
    ctx.quadraticCurveTo(7, h / 2 - 2.5, 2, h / 2 - 3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 0.5;
    ctx.stroke();

    // Windshield glint
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath();
    ctx.moveTo(4, -h / 2 + 3.5);
    ctx.lineTo(9, -h / 2 + 3.5);
    ctx.lineTo(8, -h / 2 + 6);
    ctx.lineTo(3, -h / 2 + 5.5);
    ctx.closePath();
    ctx.fill();

    // A-pillar
    ctx.strokeStyle = primaryDark;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(2, -h / 2 + 3);
    ctx.lineTo(11, -h / 2 + 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(2, h / 2 - 3);
    ctx.lineTo(11, h / 2 - 4);
    ctx.stroke();

    // ── Rear window ──
    ctx.fillStyle = 'rgba(90,150,210,0.28)';
    ctx.beginPath();
    ctx.moveTo(-6, -h / 2 + 3);
    ctx.quadraticCurveTo(-3, -h / 2 + 3, -1, -h / 2 + 4);
    ctx.lineTo(-1, h / 2 - 4);
    ctx.quadraticCurveTo(-3, h / 2 - 3, -6, h / 2 - 3);
    ctx.closePath();
    ctx.fill();

    // ── Roof panel ──
    const roofGrad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    roofGrad.addColorStop(0, 'rgba(255,255,255,0.1)');
    roofGrad.addColorStop(0.5, 'rgba(255,255,255,0.02)');
    roofGrad.addColorStop(1, 'rgba(255,255,255,0.1)');
    ctx.fillStyle = roofGrad;
    ctx.fillRect(-5, -h / 2 + 4, 7, h - 8);

    // ═══ SIDE MIRRORS ═══
    [-1, 1].forEach(side => {
      const my = side * (h / 2 - 0.5);
      // Arm
      ctx.strokeStyle = primaryDark;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(4, my - side * 1);
      ctx.lineTo(7, my);
      ctx.stroke();
      // Housing
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(7, my, 3, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = primaryDark;
      ctx.lineWidth = 0.4;
      ctx.stroke();
      // Glass
      ctx.fillStyle = 'rgba(140,200,255,0.5)';
      ctx.beginPath();
      ctx.ellipse(7, my, 2, 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // ═══ EXHAUST (quad tips) ═══
    [-3.5, -1.5, 1.5, 3.5].forEach(ey => {
      // Chrome pipe
      const pGrad = ctx.createRadialGradient(-w / 2 + 1, ey, 0, -w / 2 + 1, ey, 1.8);
      pGrad.addColorStop(0, '#aaa');
      pGrad.addColorStop(0.5, '#777');
      pGrad.addColorStop(1, '#444');
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(-w / 2 + 1, ey, 1.5, 0, Math.PI * 2);
      ctx.fill();
      // Inner dark
      ctx.fillStyle = '#1a1a1a';
      ctx.beginPath();
      ctx.arc(-w / 2 + 1, ey, 0.9, 0, Math.PI * 2);
      ctx.fill();
    });

    // ═══ CLEARCOAT REFLECTION ═══
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.ellipse(2, -3, w / 2 - 5, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // ── Number decal ──
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.font = `bold ${Math.round(8 * SCALE)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let carNum = '1';
    if (car === blue) carNum = '1';
    else if (car === orange) carNum = '2';
    else if (car === blue2) carNum = '3';
    else if (car === orange2) carNum = '4';
    ctx.fillText(carNum, -9, 0);

    ctx.restore();
  }

  function drawMonsterTruck(car) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);

    const w = car.width;
    const h = car.height;
    const isBlue = car.team === 'blue';

    // Color palette — menacing greens / dark oranges
    const primary = isBlue ? '#1a7a33' : '#8b4513';
    const primaryLight = isBlue ? '#34d058' : '#d4922a';
    const primaryMid = isBlue ? '#22863a' : '#a0522d';
    const primaryDark = isBlue ? '#0d4f1c' : '#4a2208';
    const chromeDark = '#3a3a3a';
    const chromeMid = '#777';
    const chromeLight = '#bbb';

    // ── Ground shadow (big, heavy) ──
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(4, 4, w / 2 + 5, h / 2 + 3, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // ═══ MASSIVE WHEELS (oversized, protruding) ═══
    const wheelW = 16, wheelH = 12;
    const wheelFX = w / 2 - 9;
    const wheelRX = -w / 2 + 6;
    const wheelY = h / 2 + 3;

    const drawBigWheel = (wx, wy) => {
      ctx.save();
      ctx.translate(wx, wy);

      // Outer tire — thick rubber
      ctx.fillStyle = '#0a0a0a';
      ctx.beginPath();
      ctx.roundRect(-wheelW / 2, -wheelH / 2, wheelW, wheelH, 4);
      ctx.fill();

      // Tire sidewall bead
      ctx.strokeStyle = '#1a1a1a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-wheelW / 2 + 1, -wheelH / 2 + 1, wheelW - 2, wheelH - 2, 3);
      ctx.stroke();

      // Deep tread pattern — aggressive V-shapes
      ctx.strokeStyle = '#222';
      ctx.lineWidth = 1.2;
      for (let t = -wheelW / 2 + 2; t < wheelW / 2 - 1; t += 2.8) {
        // V-tread top
        ctx.beginPath();
        ctx.moveTo(t, -wheelH / 2 + 1);
        ctx.lineTo(t + 1.2, 0);
        ctx.stroke();
        // V-tread bottom
        ctx.beginPath();
        ctx.moveTo(t + 1.2, 0);
        ctx.lineTo(t, wheelH / 2 - 1);
        ctx.stroke();
      }
      // Cross tread lines
      ctx.strokeStyle = '#181818';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(-wheelW / 2 + 2, -wheelH / 2 + 3);
      ctx.lineTo(wheelW / 2 - 2, -wheelH / 2 + 3);
      ctx.moveTo(-wheelW / 2 + 2, wheelH / 2 - 3);
      ctx.lineTo(wheelW / 2 - 2, wheelH / 2 - 3);
      ctx.stroke();

      // Rim — chrome with spokes
      const rimW = wheelW - 6, rimH = wheelH - 4;
      const rimGrad = ctx.createRadialGradient(0, -1, 0, 0, 0, rimH / 2);
      rimGrad.addColorStop(0, '#ddd');
      rimGrad.addColorStop(0.4, '#aaa');
      rimGrad.addColorStop(1, '#666');
      ctx.fillStyle = rimGrad;
      ctx.beginPath();
      ctx.roundRect(-rimW / 2, -rimH / 2, rimW, rimH, 2);
      ctx.fill();

      // Rim outline
      ctx.strokeStyle = '#555';
      ctx.lineWidth = 0.7;
      ctx.stroke();

      // Rim shine line
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillRect(-rimW / 2 + 1, -rimH / 2, rimW - 2, 1.5);

      // Spokes
      ctx.strokeStyle = '#888';
      ctx.lineWidth = 0.8;
      for (let s = -2; s <= 2; s += 2) {
        ctx.beginPath();
        ctx.moveTo(s, -rimH / 2 + 1);
        ctx.lineTo(s, rimH / 2 - 1);
        ctx.stroke();
      }

      // Center hub — raised 3D look
      const hubGrad = ctx.createRadialGradient(-0.5, -0.5, 0, 0, 0, 3);
      hubGrad.addColorStop(0, '#eee');
      hubGrad.addColorStop(0.5, '#bbb');
      hubGrad.addColorStop(1, '#777');
      ctx.fillStyle = hubGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#555';
      ctx.lineWidth = 0.5;
      ctx.stroke();

      // Lug nuts
      ctx.fillStyle = '#999';
      for (let l = 0; l < 4; l++) {
        const la = (Math.PI * 2 / 4) * l;
        ctx.beginPath();
        ctx.arc(Math.cos(la) * 1.5, Math.sin(la) * 1.5, 0.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    };

    // Draw all 4 wheels (under body)
    drawBigWheel(wheelFX, -wheelY);
    drawBigWheel(wheelFX, wheelY);
    drawBigWheel(wheelRX, -wheelY);
    drawBigWheel(wheelRX, wheelY);

    // ═══ FENDER FLARES (wheel arches) ═══
    ctx.fillStyle = '#111';
    [wheelFX, wheelRX].forEach(wx => {
      [-1, 1].forEach(side => {
        ctx.beginPath();
        ctx.arc(wx, side * (h / 2 - 1), 9, 0, Math.PI * 2);
        ctx.fill();
      });
    });

    // ═══ SUSPENSION ARMS / CHASSIS FRAME ═══
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 2.5;
    // Front axle
    ctx.beginPath();
    ctx.moveTo(wheelFX, -h / 2 + 2);
    ctx.lineTo(wheelFX, h / 2 - 2);
    ctx.stroke();
    // Rear axle
    ctx.beginPath();
    ctx.moveTo(wheelRX, -h / 2 + 2);
    ctx.lineTo(wheelRX, h / 2 - 2);
    ctx.stroke();
    // Chassis rails
    ctx.strokeStyle = '#2a2a2a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wheelRX + 3, -h / 2 + 5);
    ctx.lineTo(wheelFX - 3, -h / 2 + 5);
    ctx.moveTo(wheelRX + 3, h / 2 - 5);
    ctx.lineTo(wheelFX - 3, h / 2 - 5);
    ctx.stroke();

    // Shock absorbers (coils)
    ctx.strokeStyle = '#666';
    ctx.lineWidth = 1;
    [wheelFX, wheelRX].forEach(wx => {
      [-1, 1].forEach(side => {
        const sy = side * (h / 2 - 6);
        ctx.beginPath();
        for (let c = 0; c < 4; c++) {
          const cx = wx + (c % 2 === 0 ? -1.5 : 1.5);
          const cy = sy + c * 1.5 * -side;
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      });
    });

    // ═══ MAIN BODY (raised, muscular) ═══
    const bh = h * 0.65;
    const bw = w - 4;

    // Body metallic gradient
    const bodyGrad = ctx.createLinearGradient(0, -bh / 2, 0, bh / 2);
    bodyGrad.addColorStop(0, primaryLight);
    bodyGrad.addColorStop(0.2, primaryMid);
    bodyGrad.addColorStop(0.5, primary);
    bodyGrad.addColorStop(0.8, primaryMid);
    bodyGrad.addColorStop(1, primaryDark);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    // Muscular body shape with bulges
    ctx.moveTo(-bw / 2 + 5, -bh / 2 + 1);
    ctx.lineTo(bw / 2 - 4, -bh / 2);
    ctx.quadraticCurveTo(bw / 2, -bh / 2, bw / 2, -bh / 2 + 4);
    ctx.lineTo(bw / 2 + 1, bh / 2 - 4);
    ctx.quadraticCurveTo(bw / 2, bh / 2, bw / 2 - 4, bh / 2);
    ctx.lineTo(-bw / 2 + 5, bh / 2 - 1);
    ctx.quadraticCurveTo(-bw / 2 + 2, bh / 2 - 1, -bw / 2 + 2, bh / 2 - 4);
    ctx.lineTo(-bw / 2 + 1, -bh / 2 + 4);
    ctx.quadraticCurveTo(-bw / 2 + 2, -bh / 2 + 1, -bw / 2 + 5, -bh / 2 + 1);
    ctx.closePath();
    ctx.fill();

    // Body outline
    ctx.strokeStyle = primaryDark;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // ── Metallic reflection band ──
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.beginPath();
    ctx.moveTo(-bw / 2 + 8, -bh / 2 + 2);
    ctx.lineTo(bw / 2 - 5, -bh / 2 + 1);
    ctx.lineTo(bw / 2 - 5, -bh / 2 + 4);
    ctx.lineTo(-bw / 2 + 8, -bh / 2 + 5);
    ctx.closePath();
    ctx.fill();

    // ── Body panel lines ──
    ctx.strokeStyle = primaryDark;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(-bw / 2 + 10, -bh / 2 + 4);
    ctx.lineTo(bw / 2 - 6, -bh / 2 + 3);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-bw / 2 + 10, bh / 2 - 4);
    ctx.lineTo(bw / 2 - 6, bh / 2 - 3);
    ctx.stroke();

    // ── Hood scoop (front) — aggressive raised intake ──
    const scoopGrad = ctx.createLinearGradient(12, -4, 12, 4);
    scoopGrad.addColorStop(0, primaryLight);
    scoopGrad.addColorStop(1, primaryDark);
    ctx.fillStyle = scoopGrad;
    ctx.beginPath();
    ctx.moveTo(8, -4);
    ctx.lineTo(16, -3);
    ctx.lineTo(16, 3);
    ctx.lineTo(8, 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = primaryDark;
    ctx.lineWidth = 0.5;
    ctx.stroke();
    // Scoop intake slot
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(14, -2, 2, 4);

    // ═══ ROLL CAGE ═══
    ctx.strokeStyle = chromeMid;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-7, -bh / 2 + 1.5, 16, bh - 3, 3);
    ctx.stroke();
    // Cross brace
    ctx.strokeStyle = '#666';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-6, -bh / 2 + 2);
    ctx.lineTo(8, bh / 2 - 2);
    ctx.moveTo(8, -bh / 2 + 2);
    ctx.lineTo(-6, bh / 2 - 2);
    ctx.stroke();

    // ═══ FRONT BULL BAR / BRUSH GUARD ═══
    // Mounting plate
    ctx.fillStyle = chromeDark;
    ctx.beginPath();
    ctx.roundRect(bw / 2 - 6, -bh / 2 + 1, 7, bh - 2, [0, 3, 3, 0]);
    ctx.fill();
    // Chrome horizontal bars
    ctx.strokeStyle = chromeLight;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(bw / 2 - 1, -bh / 2 + 3);
    ctx.lineTo(bw / 2 - 1, bh / 2 - 3);
    ctx.stroke();
    ctx.strokeStyle = chromeMid;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(bw / 2 - 4, -bh / 2 + 3);
    ctx.lineTo(bw / 2 - 4, bh / 2 - 3);
    ctx.stroke();
    // Vertical guard bars
    ctx.strokeStyle = chromeLight;
    ctx.lineWidth = 1;
    for (let b = -bh / 2 + 5; b < bh / 2 - 3; b += 4) {
      ctx.beginPath();
      ctx.moveTo(bw / 2 - 5, b);
      ctx.lineTo(bw / 2, b);
      ctx.stroke();
    }

    // ═══ HEADLIGHTS (powerful, twin round) ═══
    [-bh / 2 + 4, bh / 2 - 4].forEach(ly => {
      // Housing
      ctx.fillStyle = '#333';
      ctx.beginPath();
      ctx.arc(bw / 2 - 4, ly, 3.5, 0, Math.PI * 2);
      ctx.fill();
      // Lens glow
      const hlGrad = ctx.createRadialGradient(bw / 2 - 4, ly, 0, bw / 2 - 4, ly, 8);
      hlGrad.addColorStop(0, 'rgba(255,255,220,0.7)');
      hlGrad.addColorStop(1, 'rgba(255,255,220,0)');
      ctx.fillStyle = hlGrad;
      ctx.beginPath();
      ctx.arc(bw / 2 - 4, ly, 8, 0, Math.PI * 2);
      ctx.fill();
      // Bright center
      ctx.fillStyle = '#fffde6';
      ctx.beginPath();
      ctx.arc(bw / 2 - 4, ly, 2.5, 0, Math.PI * 2);
      ctx.fill();
      // Specular dot
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(bw / 2 - 5, ly - 1, 0.8, 0, Math.PI * 2);
      ctx.fill();
    });

    // ═══ ROOF LIGHTS (5-light bar) ═══
    for (let i = 0; i < 5; i++) {
      const lx = -8 + i * 4;
      // Housing
      ctx.fillStyle = '#333';
      ctx.beginPath();
      ctx.roundRect(lx - 1.5, -bh / 2 - 2.5, 3, 3, 1);
      ctx.fill();
      // Light glow
      ctx.fillStyle = '#fffbe6';
      ctx.shadowColor = '#fffbe6';
      ctx.shadowBlur = 4;
      ctx.beginPath();
      ctx.arc(lx, -bh / 2 - 1, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    // ═══ WINDSHIELD (tinted, angled) ═══
    const windGrad = ctx.createLinearGradient(5, -bh / 2, 5, bh / 2);
    windGrad.addColorStop(0, 'rgba(100,180,255,0.5)');
    windGrad.addColorStop(0.3, 'rgba(140,200,255,0.3)');
    windGrad.addColorStop(0.7, 'rgba(140,200,255,0.3)');
    windGrad.addColorStop(1, 'rgba(100,180,255,0.5)');
    ctx.fillStyle = windGrad;
    ctx.beginPath();
    ctx.moveTo(3, -bh / 2 + 2);
    ctx.lineTo(10, -bh / 2 + 3);
    ctx.lineTo(10, bh / 2 - 3);
    ctx.lineTo(3, bh / 2 - 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 0.5;
    ctx.stroke();
    // Windshield glint
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath();
    ctx.moveTo(5, -bh / 2 + 3);
    ctx.lineTo(8, -bh / 2 + 3.5);
    ctx.lineTo(7, -bh / 2 + 6);
    ctx.lineTo(4, -bh / 2 + 5);
    ctx.closePath();
    ctx.fill();

    // ── Rear window ──
    ctx.fillStyle = 'rgba(80,140,200,0.25)';
    ctx.beginPath();
    ctx.moveTo(-5, -bh / 2 + 2);
    ctx.lineTo(-1, -bh / 2 + 3);
    ctx.lineTo(-1, bh / 2 - 3);
    ctx.lineTo(-5, bh / 2 - 2);
    ctx.closePath();
    ctx.fill();

    // ═══ REAR BUMPER ═══
    ctx.fillStyle = chromeDark;
    ctx.beginPath();
    ctx.roundRect(-bw / 2 + 1, -bh / 2 + 1, 5, bh - 2, [3, 0, 0, 3]);
    ctx.fill();

    // ═══ TAILLIGHTS (wide, LED-style) ═══
    [-bh / 2 + 3, bh / 2 - 6].forEach(ly => {
      ctx.fillStyle = '#dc2626';
      ctx.shadowColor = '#dc2626';
      ctx.shadowBlur = 5;
      ctx.beginPath();
      ctx.roundRect(-bw / 2 + 1, ly, 4, 3, 1);
      ctx.fill();
      // Inner bright strip
      ctx.fillStyle = '#ff4444';
      ctx.fillRect(-bw / 2 + 2, ly + 0.5, 2, 2);
    });
    ctx.shadowBlur = 0;

    // ═══ EXHAUST STACKS (chrome, dual vertical) ═══
    [-bh / 2 - 3, bh / 2 + 0.5].forEach(ey => {
      // Pipe body
      const pipeGrad = ctx.createLinearGradient(-bw / 2 + 6, ey, -bw / 2 + 6, ey + 3);
      pipeGrad.addColorStop(0, '#aaa');
      pipeGrad.addColorStop(0.5, '#777');
      pipeGrad.addColorStop(1, '#555');
      ctx.fillStyle = pipeGrad;
      ctx.fillRect(-bw / 2 + 5, ey, 5, 3);
      // Pipe opening
      ctx.fillStyle = '#222';
      ctx.beginPath();
      ctx.ellipse(-bw / 2 + 7.5, ey, 2.5, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Chrome ring at top
      ctx.strokeStyle = '#bbb';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.ellipse(-bw / 2 + 7.5, ey, 2.8, 1.8, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Heat shimmer (slight soot)
      ctx.fillStyle = 'rgba(80,60,40,0.2)';
      ctx.beginPath();
      ctx.ellipse(-bw / 2 + 7.5, ey - 1, 2, 1, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // ═══ SIDE DECALS ═══
    // Racing stripes
    ctx.globalAlpha = 0.15;
    ctx.fillStyle = '#fff';
    ctx.fillRect(-bw / 2 + 10, -2, bw - 20, 4);
    ctx.globalAlpha = 0.1;
    ctx.fillStyle = primaryLight;
    ctx.fillRect(-bw / 2 + 10, -bh / 2 + 2, bw - 20, 3);
    ctx.fillRect(-bw / 2 + 10, bh / 2 - 5, bw - 20, 3);
    ctx.globalAlpha = 1;

    // ── Side mirrors ──
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.ellipse(7, -bh / 2 + 0.5, 3, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(7, bh / 2 - 0.5, 3, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(150,200,255,0.4)';
    ctx.beginPath();
    ctx.ellipse(7, -bh / 2 + 0.5, 2, 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(7, bh / 2 - 0.5, 2, 1.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // ═══ TOP CLEARCOAT REFLECTION ═══
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.ellipse(2, -3, bw / 2 - 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // ── Number decal ──
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.font = `bold ${Math.round(8 * SCALE)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let carNum = '1';
    if (car === blue) carNum = '1';
    else if (car === orange) carNum = '2';
    else if (car === blue2) carNum = '3';
    else if (car === orange2) carNum = '4';
    ctx.fillText(carNum, -10, 0);

    ctx.restore();
  }

  function drawBall() {
    const r = ball.r;
    const bx = ball.x;
    const by = ball.y;

    // ── Ground shadow ──
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(bx + 3, by + 3, r + 1, r * 0.6, 0.3, 0, Math.PI * 2);
    ctx.fill();

    // ── Base white ball ──
    const baseGrad = ctx.createRadialGradient(bx - r * 0.3, by - r * 0.3, r * 0.1, bx, by, r);
    baseGrad.addColorStop(0, '#ffffff');
    baseGrad.addColorStop(0.6, '#f0f0f0');
    baseGrad.addColorStop(1, '#c8c8c8');
    ctx.fillStyle = baseGrad;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();

    // ── Outer stitching ring ──
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.arc(bx, by, r * 0.88, 0, Math.PI * 2);
    ctx.stroke();

    // ── Soccer pentagon panels ──
    // Draw 5 pentagons arranged around center + 1 center pentagon
    const drawPentagon = (cx, cy, size, rotation) => {
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const angle = rotation + (Math.PI * 2 / 5) * i - Math.PI / 2;
        const px = cx + Math.cos(angle) * size;
        const py = cy + Math.sin(angle) * size;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };

    // Center pentagon (black)
    const pentSize = r * 0.3;
    const pentGrad = ctx.createRadialGradient(bx, by, 0, bx, by, pentSize);
    pentGrad.addColorStop(0, '#333');
    pentGrad.addColorStop(1, '#1a1a1a');
    ctx.fillStyle = pentGrad;
    drawPentagon(bx, by, pentSize, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 0.5;
    ctx.stroke();

    // Surrounding pentagons
    const outerDist = r * 0.6;
    for (let i = 0; i < 5; i++) {
      const angle = (Math.PI * 2 / 5) * i - Math.PI / 2;
      const px = bx + Math.cos(angle) * outerDist;
      const py = by + Math.sin(angle) * outerDist;
      const pGrad = ctx.createRadialGradient(px, py, 0, px, py, pentSize * 0.85);
      pGrad.addColorStop(0, '#2a2a2a');
      pGrad.addColorStop(1, '#111');
      ctx.fillStyle = pGrad;
      drawPentagon(px, py, pentSize * 0.75, angle + Math.PI / 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 0.5;
      ctx.stroke();
    }

    // ── Seam lines connecting pentagons ──
    ctx.strokeStyle = 'rgba(0,0,0,0.1)';
    ctx.lineWidth = 0.7;
    for (let i = 0; i < 5; i++) {
      const angle = (Math.PI * 2 / 5) * i - Math.PI / 2;
      const px = bx + Math.cos(angle) * pentSize;
      const py = by + Math.sin(angle) * pentSize;
      const ox = bx + Math.cos(angle) * outerDist * 0.7;
      const oy = by + Math.sin(angle) * outerDist * 0.7;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(ox, oy);
      ctx.stroke();
    }

    // ── Hexagon panel edges (between outer pentagons) ──
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 0.5;
    for (let i = 0; i < 5; i++) {
      const a1 = (Math.PI * 2 / 5) * i - Math.PI / 2;
      const a2 = (Math.PI * 2 / 5) * ((i + 1) % 5) - Math.PI / 2;
      const midAngle = (a1 + a2) / 2;
      const mx = bx + Math.cos(midAngle) * r * 0.82;
      const my = by + Math.sin(midAngle) * r * 0.82;
      const p1x = bx + Math.cos(a1) * outerDist;
      const p1y = by + Math.sin(a1) * outerDist;
      const p2x = bx + Math.cos(a2) * outerDist;
      const p2y = by + Math.sin(a2) * outerDist;
      ctx.beginPath();
      ctx.moveTo(p1x, p1y);
      ctx.quadraticCurveTo(mx, my, p2x, p2y);
      ctx.stroke();
    }

    // ── Surface texture (subtle noise dots) ──
    ctx.fillStyle = 'rgba(0,0,0,0.03)';
    for (let i = 0; i < 20; i++) {
      const ang = (Math.PI * 2 / 20) * i;
      const dist = r * (0.3 + (i % 3) * 0.2);
      ctx.beginPath();
      ctx.arc(bx + Math.cos(ang) * dist, by + Math.sin(ang) * dist, 0.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // ── 3D highlight (specular reflection) ──
    const specGrad = ctx.createRadialGradient(
      bx - r * 0.35, by - r * 0.35, r * 0.05,
      bx - r * 0.2, by - r * 0.2, r * 0.6
    );
    specGrad.addColorStop(0, 'rgba(255,255,255,0.55)');
    specGrad.addColorStop(0.4, 'rgba(255,255,255,0.15)');
    specGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = specGrad;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();

    // ── Bright specular dot ──
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.arc(bx - r * 0.35, by - r * 0.35, r * 0.1, 0, Math.PI * 2);
    ctx.fill();

    // ── Edge darkening (ambient occlusion) ──
    const edgeGrad = ctx.createRadialGradient(bx, by, r * 0.7, bx, by, r);
    edgeGrad.addColorStop(0, 'rgba(0,0,0,0)');
    edgeGrad.addColorStop(1, 'rgba(0,0,0,0.15)');
    ctx.fillStyle = edgeGrad;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();

    // ── Heatseeker glow ──
    if (isHeatseeker() && hsTargetTeam) {
      const glowColor = hsTargetTeam === 'blue' ? '59,130,246' : '249,115,22';
      const intensity = Math.min(0.3 + hsHitCount * 0.08, 0.8);
      const glowSize = r + 6 * SCALE + hsHitCount * 1.5 * SCALE;
      const glowGrad = ctx.createRadialGradient(bx, by, r * 0.5, bx, by, glowSize);
      glowGrad.addColorStop(0, `rgba(${glowColor},${intensity})`);
      glowGrad.addColorStop(0.6, `rgba(${glowColor},${intensity * 0.4})`);
      glowGrad.addColorStop(1, `rgba(${glowColor},0)`);
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(bx, by, glowSize, 0, Math.PI * 2);
      ctx.fill();
    }

    // ── Outer rim ──
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawParticles() {
    particles.forEach(p => {
      const alpha = p.life / p.maxLife;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * alpha, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function drawCountdown() {
    if (countdown > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${Math.round(80 * SCALE)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const text = Math.ceil(countdown) > 0 ? Math.ceil(countdown).toString() : 'GO!';
      ctx.fillText(text, W / 2, H / 2);
    }
  }

  function drawGoalFlash() {
    if (goalScoredPause > 80) {
      const alpha = (goalScoredPause - 80) / 40;
      ctx.fillStyle = goalScoredBy === 'BLUE'
        ? `rgba(59,130,246,${alpha * 0.3})`
        : `rgba(249,115,22,${alpha * 0.3})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function render() {
    drawField();
    drawBoostPads();
    drawParticles();
    allCars.forEach(car => {
      if (!car.alive) return;
      if (carExploded && explodingCars.includes(car)) return;
      drawCar(car);
    });
    drawBall();
    drawGoalFlash();
    drawCountdown();
  }

  // Explosion & victory lap state
  let explosionTimer = 0;
  let explodingCars = []; // references to losing team cars
  let explosionWave = 0;
  let carExploded = false; // hide the cars after first burst
  let victoryLap = false;
  let victoryLapCars = []; // winning team cars
  let victoryLapT = 0; // progress around the lap (0 to 1)
  const VICTORY_LAP_DURATION = 240; // frames for one full lap
  let victoryLapTimer = 0;

  function spawnCarExplosion(car, intensity) {
    const colors = car.team === 'blue'
      ? ['#3b82f6', '#60a5fa', '#1d4ed8', '#fff', '#fbbf24', '#f97316']
      : ['#f97316', '#fb923c', '#c2410c', '#fff', '#fbbf24', '#3b82f6'];

    const count = Math.floor(25 * intensity);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (Math.random() * 6 + 2) * intensity;
      particles.push({
        x: car.x + (Math.random() - 0.5) * car.width,
        y: car.y + (Math.random() - 0.5) * car.height,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 50 + Math.random() * 40,
        maxLife: 90,
        color: colors[Math.floor(Math.random() * colors.length)],
        r: 2 + Math.random() * 6 * intensity,
      });
    }

    // Debris chunks (larger, slower particles)
    for (let i = 0; i < Math.floor(8 * intensity); i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 3 + 0.5;
      particles.push({
        x: car.x + (Math.random() - 0.5) * CAR_WIDTH * 0.5,
        y: car.y + (Math.random() - 0.5) * CAR_HEIGHT * 0.5,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 70 + Math.random() * 50,
        maxLife: 120,
        color: ['#555', '#777', '#333', '#888'][Math.floor(Math.random() * 4)],
        r: 4 + Math.random() * 5,
      });
    }

    // Smoke
    for (let i = 0; i < Math.floor(12 * intensity); i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 1.5 + 0.3;
      particles.push({
        x: car.x + (Math.random() - 0.5) * car.width,
        y: car.y + (Math.random() - 0.5) * car.height,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.5,
        life: 80 + Math.random() * 60,
        maxLife: 140,
        color: ['rgba(80,80,80,1)', 'rgba(60,60,60,1)', 'rgba(100,100,100,1)'][Math.floor(Math.random() * 3)],
        r: 6 + Math.random() * 8,
      });
    }
  }

  function endMatch() {
    gameRunning = false;

    if (scores.blue === scores.orange) {
      // Draw — show overlay immediately
      showEndOverlay();
      return;
    }

    // Determine losers and start explosion sequence
    explodingCars = scores.blue > scores.orange ? orangeCars.slice() : blueCars.slice();
    explosionTimer = 150; // frames of explosion animation
    explosionWave = 0;
    carExploded = false;
    explosionLoop();
  }

  function explosionLoop() {
    const now = performance.now();
    const dt = Math.min((now - lastTime) / 16.667, 2);
    lastTime = now;

    explosionTimer -= dt;
    explosionWave += dt;

    // Fire off explosion waves
    if (explosionWave < 5) {
      // nothing yet — dramatic pause
    } else if (!carExploded) {
      // First big burst
      explodingCars.forEach(car => spawnCarExplosion(car, 1.5));
      sfx.explosion();
      sfx.engineStop();
      sfx.boostStop();
      carExploded = true;
    }

    // Secondary bursts
    if (carExploded && Math.random() < 0.15) {
      explodingCars.forEach(car => spawnCarExplosion(car, 0.3));
    }

    updateParticles();
    render();

    // Draw the exploding car only before it explodes
    // (render() already drew both cars, so we redraw field spot to "erase" it)
    // Actually we handle this in drawCar by checking carExploded

    updateHUD();

    if (explosionTimer > 0) {
      animFrame = requestAnimationFrame(explosionLoop);
    } else {
      // Transition to victory lap
      startVictoryLap();
    }
  }

  function startVictoryLap() {
    victoryLap = true;
    // Winners are the team that didn't explode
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
    victoryLapT += dt / VICTORY_LAP_DURATION;
    if (victoryLapT > 1) victoryLapT = 1;

    // Move winning cars in an oval around the field
    const margin = 60 * SCALE;
    const cx = W / 2;
    const cy = H / 2;
    const rx = (W / 2) - margin;
    const ry = (H / 2) - margin;

    victoryLapCars.forEach((car, idx) => {
      // Offset each car so they're spaced apart on the oval
      const offset = (idx / victoryLapCars.length) * Math.PI * 2;
      const angle = victoryLapT * Math.PI * 2 + offset;

      car.x = cx + Math.cos(angle) * rx;
      car.y = cy + Math.sin(angle) * ry;
      // Face the direction of travel (tangent to the oval)
      car.angle = Math.atan2(
        Math.cos(angle) * ry,
        -Math.sin(angle) * rx
      );

      // Boost trail
      car.boost = BOOST_MAX;
      spawnBoostParticle(car);
      if (Math.random() < 0.4) spawnBoostParticle(car);

      // Celebration sparks
      if (Math.random() < 0.3) {
        const sparkColors = car.team === 'blue'
          ? ['#3b82f6', '#60a5fa', '#fff', '#fbbf24']
          : ['#f97316', '#fb923c', '#fff', '#fbbf24'];
        particles.push({
          x: car.x + (Math.random() - 0.5) * 30 * SCALE,
          y: car.y + (Math.random() - 0.5) * 30 * SCALE,
          vx: (Math.random() - 0.5) * 3,
          vy: -Math.random() * 3 - 1,
          life: 25 + Math.random() * 20,
          maxLife: 45,
          color: sparkColors[Math.floor(Math.random() * sparkColors.length)],
          r: 2 + Math.random() * 3,
        });
      }
    });

    updateParticles();
    render();
    updateHUD();

    if (victoryLapTimer > 0) {
      animFrame = requestAnimationFrame(victoryLapLoop);
    } else {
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
      text.style.color = '#3b82f6';
    } else if (scores.orange > scores.blue) {
      text.textContent = teamNames.orange + ' WINS!';
      text.style.color = '#f97316';
    } else {
      text.textContent = 'DRAW!';
      text.style.color = '#eee';
    }
  }

  function loop() {
    const now = performance.now();
    const dt = Math.min((now - lastTime) / 16.667, 2); // cap at 2 frames
    lastTime = now;

    if (countdown > 0) {
      const prevCount = Math.ceil(countdown);
      countdown -= dt / 60;
      const newCount = Math.ceil(countdown);
      if (newCount !== prevCount && newCount >= 0) {
        sfx.beep(newCount === 0); // high beep on GO
      }
      updateParticles();
      render();
      animFrame = requestAnimationFrame(loop);
      return;
    }

    if (goalScoredPause > 0) {
      goalScoredPause -= dt;
      if (goalScoredPause <= 0) {
        document.getElementById('status-msg').textContent = '';
      }
      updateParticles();
      render();
      updateHUD();
      animFrame = requestAnimationFrame(loop);
      return;
    }

    // Match timer
    matchTime -= dt / 60;
    if (matchTime <= 0) {
      matchTime = 0;
      sfx.boostStop();
      sfx.engineStop();
      updateHUD();
      render();
      endMatch();
      return;
    }

    // Input (skip dead cars)
    if (blue.alive) {
      if (isTouchDevice) {
        handleTouchInput(blue);
      } else {
        handleCarInput(blue, 'w', 's', 'a', 'd', 'shift');
      }
    }
    if (mode === 'pvp') {
      if (orange.alive) handleCarInput(orange, 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', '/');
    } else if (is2v2()) {
      if (blue2 && blue2.alive) aiControl(blue2);
      if (orange.alive) aiControl(orange);
      if (orange2 && orange2.alive) aiControl(orange2);
    } else {
      if (orange.alive) aiControl(orange);
    }

    // Engine sound — pitch based on player speed
    const blueSpeed = Math.sqrt(blue.vx * blue.vx + blue.vy * blue.vy);
    sfx.engineUpdate(blueSpeed);

    // Boost sound
    const playerBoosting = isTouchDevice
      ? (touch.boosting && blue.boost > 0)
      : (keys['shift'] && blue.boost > 0);
    if (playerBoosting) {
      sfx.boostStart();
    } else {
      sfx.boostStop();
    }

    physicsUpdate(dt);
    updateParticles();
    render();
    updateHUD();

    animFrame = requestAnimationFrame(loop);
  }

  // Menu buttons
  // Difficulty buttons
  document.querySelectorAll('.diff-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      difficulty = btn.dataset.diff;
    });
  });

  function readTeamNames() {
    const blueVal = document.getElementById('blue-name').value.trim().toUpperCase();
    const orangeVal = document.getElementById('orange-name').value.trim().toUpperCase();
    teamNames.blue = blueVal || 'BLUE';
    teamNames.orange = orangeVal || 'ORANGE';
    document.getElementById('hud-blue-name').textContent = teamNames.blue;
    document.getElementById('hud-orange-name').textContent = teamNames.orange;
  }

  // Monster role selector
  document.querySelectorAll('.role-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.role-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      monsterRole = btn.dataset.role;
    });
  });

  document.getElementById('btn-monster1v1').addEventListener('click', () => { readTeamNames(); startGame('monster'); });
  document.getElementById('btn-monster2v2').addEventListener('click', () => { readTeamNames(); startGame('monster2v2'); });
  document.getElementById('btn-pvai').addEventListener('click', () => { readTeamNames(); startGame('pvai'); });
  document.getElementById('btn-2v2').addEventListener('click', () => { readTeamNames(); startGame('2v2'); });
  document.getElementById('btn-heatseeker').addEventListener('click', () => { readTeamNames(); startGame('heatseeker'); });
  document.getElementById('btn-heatseeker2v2').addEventListener('click', () => { readTeamNames(); startGame('heatseeker2v2'); });
  document.getElementById('btn-pvp').addEventListener('click', () => { readTeamNames(); startGame('pvp'); });
  document.getElementById('btn-restart').addEventListener('click', () => {
    document.getElementById('overlay').style.display = 'none';
    init();
    countdown = 3;
    goalScoredPause = 0;
    gameRunning = true;
    lastTime = performance.now();
    document.getElementById('status-msg').textContent = '';
    loop();
  });
  document.getElementById('btn-menu').addEventListener('click', () => {
    cancelAnimationFrame(animFrame);
    gameRunning = false;
    sfx.engineStop();
    sfx.boostStop();
    document.getElementById('game-ui').style.display = 'none';
    document.getElementById('menu').style.display = 'block';
  });
})();

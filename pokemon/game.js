(function () {
  // Same map as the top-down version.
  //   . = grass   = = path   # = tree (blocked)   ~ = water (blocked)
  const MAP = [
    '################',
    '#..............#',
    '#..===========.#',
    '#..=........=..#',
    '#..=..~~~~..=..#',
    '#..=..~~~~..=..#',
    '#..=........=..#',
    '#..====.=====..#',
    '#.....#.#......#',
    '#..##.#.#..##..#',
    '#..............#',
    '################'
  ];

  const TILE = 4;                       // world units per map square
  const ROWS = MAP.length;
  const COLS = MAP[0].length;
  const CAM_DIST = 5.4;                 // how far the camera orbits behind you
  const CAM_TARGET_Y = 1.35;            // what it looks at — the trainer's chest
  const RADIUS = 0.85;                  // player collision radius
  const WALK = 5.5;
  const RUN = 10;

  // Map grid -> world space. The map is centred on the origin.
  function worldX(col) { return (col - COLS / 2 + 0.5) * TILE; }
  function worldZ(row) { return (row - ROWS / 2 + 0.5) * TILE; }

  function tileAt(col, row) {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return '#';
    return MAP[row][col];
  }

  // Solid for pokemon and for the camera: trees and open water both.
  function blocked(col, row) {
    const t = tileAt(col, row);
    return t === '#' || t === '~';
  }

  function isTree(col, row) { return tileAt(col, row) === '#'; }
  function isWater(col, row) { return tileAt(col, row) === '~'; }

  // The trainer swims, so only trees stop them on foot.
  function blocksTrainer(col, row) { return isTree(col, row); }

  function waterAt(x, z) {
    return isWater(
      Math.floor(x / TILE + COLS / 2),
      Math.floor(z / TILE + ROWS / 2)
    );
  }

  // ---------------------------------------------------------------- textures
  // Everything is drawn procedurally so the page needs no image files.

  function noiseTexture(base, spread, opts) {
    opts = opts || {};
    const size = opts.size || 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');

    const [r, g, b] = base;
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, 0, size, size);

    // Fine per-pixel grain.
    const img = ctx.getImageData(0, 0, size, size);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (Math.random() - 0.5) * spread;
      img.data[i] = Math.min(255, Math.max(0, img.data[i] + n));
      img.data[i + 1] = Math.min(255, Math.max(0, img.data[i + 1] + n));
      img.data[i + 2] = Math.min(255, Math.max(0, img.data[i + 2] + n));
    }
    ctx.putImageData(img, 0, 0);

    // Coarse blotches so the surface reads as varied at a distance too.
    for (let i = 0; i < (opts.blotches || 90); i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const rad = 4 + Math.random() * 18;
      const shade = (Math.random() - 0.5) * spread * 0.8;
      ctx.fillStyle = `rgba(${r + shade},${g + shade},${b + shade},0.35)`;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 8;
    return tex;
  }

  function barkTexture() {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#5b4231';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 70; i++) {
      const x = Math.random() * size;
      const shade = 30 + Math.random() * 50;
      ctx.strokeStyle = `rgba(${shade},${shade * 0.7},${shade * 0.5},0.6)`;
      ctx.lineWidth = 1 + Math.random() * 3;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + (Math.random() - 0.5) * 12, size);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // ------------------------------------------------------------------ scene
  const scene = new THREE.Scene();
  const HORIZON = 0xc6dcf0;
  scene.fog = new THREE.Fog(HORIZON, TILE * 7, TILE * 24);

  const camera = new THREE.PerspectiveCamera(
    72, window.innerWidth / window.innerHeight, 0.1, 500
  );

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  document.body.appendChild(renderer.domElement);

  // ------------------------------------------------------------------ light
  // Keep these low — three's non-physical lights blow out to white quickly,
  // and washed-out albedo is what kills the sense of realism.
  scene.add(new THREE.HemisphereLight(0x9dc4ee, 0x3d5a2e, 0.42));

  const sun = new THREE.DirectionalLight(0xffe9c4, 1.45);
  sun.position.set(28, 44, 18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 160;
  const extent = Math.max(COLS, ROWS) * TILE * 0.6;
  sun.shadow.camera.left = -extent;
  sun.shadow.camera.right = extent;
  sun.shadow.camera.top = extent;
  sun.shadow.camera.bottom = -extent;
  sun.shadow.bias = -0.0006;
  scene.add(sun);

  // -------------------------------------------------------------------- sky
  // Inside-out sphere with a vertical gradient: deeper blue overhead fading to
  // a pale horizon that matches the fog, so distant geometry dissolves cleanly.
  (function buildSky() {
    const canvas = document.createElement('canvas');
    canvas.width = 8;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#3f7fc4');
    grad.addColorStop(0.45, '#7fb3e0');
    grad.addColorStop(0.72, '#c6dcf0');
    grad.addColorStop(1.0, '#d8e6f2');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 8, 256);

    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;

    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(220, 32, 20),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false })
    );
    scene.add(sky);
  })();

  // ----------------------------------------------------------------- ground
  // Water levels. The pond is a real hole in the ground: water tiles are left
  // out of the ground surface and a basin is built beneath them, so you can
  // actually be *in* the water rather than standing on top of it.
  const WATER_Y = -0.10;
  const BASIN_Y = -2.20;

  const grassTex = noiseTexture([74, 122, 62], 46);
  grassTex.repeat.set(2, 2);   // per tile now, not across the whole map

  // One instanced quad per non-water tile — a single draw call, and it leaves
  // the pond open.
  (function buildGround() {
    const spots = [];
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        if (tileAt(col, row) !== '~') spots.push([worldX(col), worldZ(row)]);
      }
    }
    const mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(TILE, TILE),
      new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95, metalness: 0 }),
      spots.length
    );
    mesh.receiveShadow = true;
    const d = new THREE.Object3D();
    spots.forEach(([x, z], i) => {
      d.position.set(x, 0, z);
      d.rotation.set(-Math.PI / 2, 0, 0);
      d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);
  })();

  // Basin: a silt floor under the pond plus walls wherever it meets dry land,
  // so you can't see out through the gap.
  (function buildBasin() {
    const silt = new THREE.MeshStandardMaterial({
      map: noiseTexture([104, 92, 66], 30), roughness: 1, side: THREE.DoubleSide
    });
    const floorGeo = new THREE.PlaneGeometry(TILE, TILE);
    const wallGeo = new THREE.PlaneGeometry(TILE, -BASIN_Y);

    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        if (tileAt(col, row) !== '~') continue;
        const x = worldX(col);
        const z = worldZ(row);

        const floor = new THREE.Mesh(floorGeo, silt);
        floor.rotation.x = -Math.PI / 2;
        floor.position.set(x, BASIN_Y, z);
        floor.receiveShadow = true;
        scene.add(floor);

        // A wall on each side that isn't also water.
        const sides = [
          [0, -1, 0, 0, -TILE / 2],            // north, faces +Z
          [0, 1, Math.PI, 0, TILE / 2],        // south, faces -Z
          [-1, 0, Math.PI / 2, -TILE / 2, 0],  // west,  faces +X
          [1, 0, -Math.PI / 2, TILE / 2, 0]    // east,  faces -X
        ];
        for (const [dc, dr, rotY, ox, oz] of sides) {
          if (tileAt(col + dc, row + dr) === '~') continue;
          const wall = new THREE.Mesh(wallGeo, silt);
          wall.rotation.y = rotY;
          wall.position.set(x + ox, BASIN_Y / 2, z + oz);
          wall.receiveShadow = true;
          scene.add(wall);
        }
      }
    }
  })();

  // Dirt path laid just above the grass, one quad per path tile.
  const pathTex = noiseTexture([150, 116, 74], 40);
  pathTex.repeat.set(1, 1);
  const pathMat = new THREE.MeshStandardMaterial({
    map: pathTex, roughness: 1, metalness: 0
  });
  const pathGeo = new THREE.PlaneGeometry(TILE, TILE);

  // ------------------------------------------------------------- geometries
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 3.2, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ map: barkTexture(), roughness: 0.9 });
  const leafGeo = new THREE.ConeGeometry(1.7, 2.6, 9);

  // A few pre-mixed greens so the treeline isn't one flat colour.
  const leafMats = [0x1f4a24, 0x27592c, 0x2f6334, 0x1a4020].map(c =>
    new THREE.MeshStandardMaterial({ color: c, roughness: 0.92, flatShading: true })
  );

  function addTree(x, z, scale) {
    const tree = new THREE.Group();
    const leafMat = leafMats[Math.floor(Math.random() * leafMats.length)];

    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 1.6;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tree.add(trunk);

    // Five overlapping cones taper into a denser, less geometric conifer.
    for (let i = 0; i < 5; i++) {
      const cone = new THREE.Mesh(leafGeo, leafMat);
      cone.position.y = 2.9 + i * 0.82;
      cone.scale.setScalar(1 - i * 0.16);
      cone.rotation.y = Math.random() * Math.PI;
      cone.castShadow = true;
      cone.receiveShadow = true;
      tree.add(cone);
    }

    tree.position.set(x, 0, z);
    tree.scale.setScalar(scale);
    tree.rotation.y = Math.random() * Math.PI * 2;
    scene.add(tree);
  }

  // Water surface — a segmented plane so it can ripple in the animation loop.
  const waterGeo = new THREE.PlaneGeometry(TILE, TILE, 12, 12);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x2f7fb8,
    transparent: true,
    opacity: 0.86,          // murky enough that submerged things read as sunk
    roughness: 0.12,
    metalness: 0.55,
    side: THREE.DoubleSide  // still visible if the camera dips under
  });
  const waters = [];

  // Rocks scattered on grass for a bit of clutter.
  const rockGeo = new THREE.DodecahedronGeometry(0.4, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x7b7b82, roughness: 0.85, flatShading: true });

  // -------------------------------------------------------------- build map
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const x = worldX(col);
      const z = worldZ(row);
      const t = tileAt(col, row);

      if (t === '#') {
        addTree(x, z, 0.9 + Math.random() * 0.35);
      } else if (t === '~') {
        const w = new THREE.Mesh(waterGeo.clone(), waterMat);
        w.rotation.x = -Math.PI / 2;
        w.position.set(x, WATER_Y, z);
        w.receiveShadow = true;
        scene.add(w);
        waters.push(w);
      } else if (t === '=') {
        const p = new THREE.Mesh(pathGeo, pathMat);
        p.rotation.x = -Math.PI / 2;
        p.position.set(x, 0.02, z);
        p.receiveShadow = true;
        scene.add(p);
      } else if (t === '.' && Math.random() < 0.12) {
        const rock = new THREE.Mesh(rockGeo, rockMat);
        rock.position.set(
          x + (Math.random() - 0.5) * TILE * 0.6,
          0.18,
          z + (Math.random() - 0.5) * TILE * 0.6
        );
        rock.rotation.set(Math.random(), Math.random(), Math.random());
        rock.scale.setScalar(0.6 + Math.random() * 0.7);
        rock.castShadow = true;
        rock.receiveShadow = true;
        scene.add(rock);
      }
    }
  }

  // ----------------------------------------------------------- grass detail
  // Thin instanced blades over every walkable grass tile. One draw call, so
  // several thousand are cheap; without them the ground reads as flat paint.
  (function scatterGrass() {
    const spots = [];
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        if (tileAt(col, row) !== '.') continue;
        for (let i = 0; i < 90; i++) {
          spots.push([
            worldX(col) + (Math.random() - 0.5) * TILE,
            worldZ(row) + (Math.random() - 0.5) * TILE
          ]);
        }
      }
    }
    if (!spots.length) return;

    // Ankle height. Anything taller stops reading as grass and starts
    // reading as scenery.
    const BLADE_H = 0.22;
    const bladeGeo = new THREE.ConeGeometry(0.022, BLADE_H, 3);
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0x44803a, roughness: 1, flatShading: true
    });
    const blades = new THREE.InstancedMesh(bladeGeo, bladeMat, spots.length);
    // Blades don't cast — thousands of tiny shadows is just noise.
    blades.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    spots.forEach(([x, z], i) => {
      const h = 0.7 + Math.random() * 0.9;
      dummy.position.set(x, BLADE_H * 0.5 * h, z);
      dummy.scale.set(1, h, 1);
      dummy.rotation.set((Math.random() - 0.5) * 0.3, Math.random() * Math.PI, 0);
      dummy.updateMatrix();
      blades.setMatrixAt(i, dummy.matrix);

      // Per-blade tint so the lawn isn't one uniform green.
      tint.setHSL(0.26 + Math.random() * 0.05, 0.42, 0.28 + Math.random() * 0.16);
      blades.setColorAt(i, tint);
    });
    if (blades.instanceColor) blades.instanceColor.needsUpdate = true;
    blades.instanceMatrix.needsUpdate = true;
    scene.add(blades);
  })();

  // ------------------------------------------------------------------ pokemon
  const SPECIES = [
    {
      key: 'emberling', name: 'Emberling', type: 'fire', glyph: '🔥',
      body: 0xe0603a, belly: 0xf6c96b, accent: 0xff7a1a,
      shape: 'lizard', maxHp: 100,
      // Tera Normal: nothing is super-effective against Normal, so this sheds
      // its water weakness — and its Normal moves hit harder.
      tera: 'normal',
      moves: [
        { name: 'Ember', type: 'fire', power: 18 },
        { name: 'Flame Wheel', type: 'fire', power: 28, accuracy: 0.8 },
        { name: 'Tackle', type: 'normal', power: 15 },
        { name: 'Scratch', type: 'normal', power: 20, accuracy: 0.9 }
      ]
    },
    {
      key: 'puddlepup', name: 'Puddlepup', type: 'water', glyph: '💧',
      body: 0x3a86c8, belly: 0xbfe4ff, accent: 0x9fd8ff,
      shape: 'blob', maxHp: 110,
      // Tera matching its own type: double boost on Water moves, but it keeps
      // every weakness. All offence, no safety.
      tera: 'water',
      moves: [
        { name: 'Water Gun', type: 'water', power: 18 },
        { name: 'Aqua Jet', type: 'water', power: 27, accuracy: 0.8 },
        { name: 'Bite', type: 'normal', power: 16 },
        { name: 'Body Slam', type: 'normal', power: 22, accuracy: 0.85 }
      ]
    },
    {
      key: 'sprucil', name: 'Sprucil', type: 'grass', glyph: '🌿',
      body: 0x4f9b46, belly: 0xd9ea7a, accent: 0x8fd24a,
      shape: 'plant', maxHp: 105,
      // Tera Electric: pure defence. Drops the fire weakness entirely, but
      // Sprucil has no Electric moves, so there's no damage gain.
      tera: 'electric',
      moves: [
        { name: 'Vine Whip', type: 'grass', power: 18 },
        { name: 'Leaf Blade', type: 'grass', power: 28, accuracy: 0.8 },
        { name: 'Headbutt', type: 'normal', power: 16 },
        { name: 'Slam', type: 'normal', power: 21, accuracy: 0.85 }
      ]
    },
    {
      key: 'zaptail', name: 'Zaptail', type: 'electric', glyph: '⚡',
      body: 0xe8c336, belly: 0xfff2a8, accent: 0xfff04d,
      shape: 'mouse', maxHp: 95,
      // Tera matching its own type: double boost on Electric moves, and
      // Electric already can't be hit super-effectively. The strongest Tera.
      tera: 'electric',
      moves: [
        { name: 'Spark', type: 'electric', power: 19 },
        { name: 'Thunderbolt', type: 'electric', power: 30, accuracy: 0.75 },
        { name: 'Quick Attack', type: 'normal', power: 14 },
        { name: 'Swift', type: 'normal', power: 19 }
      ]
    }
  ];

  // The final boss. Deliberately kept out of SPECIES so it never spawns as a
  // wild and never shows up in the starter picker.
  const BOSS = {
    key: 'infernus', name: 'Infernus', type: 'fire', glyph: '👑',
    body: 0x4a1f2e, belly: 0xff8a3c, accent: 0xff4d2a,
    shape: 'titan', maxHp: 220,
    // Terastallizes at half health, shedding its water weakness mid-fight.
    tera: 'normal',
    moves: [
      { name: 'Magma Fang', type: 'fire', power: 28 },
      { name: 'Cinder Storm', type: 'fire', power: 40, accuracy: 0.72 },
      { name: 'Titan Slam', type: 'normal', power: 31, accuracy: 0.85 },
      { name: 'Crush', type: 'normal', power: 23 }
    ]
  };

  // attacker type -> the types it hits hard. The reverse lookup gives resists.
  const STRONG_AGAINST = {
    fire: ['grass'],
    water: ['fire'],
    grass: ['water'],
    electric: ['water'],
    normal: []
  };

  function effectiveness(moveType, defenderType) {
    if (STRONG_AGAINST[moveType].indexOf(defenderType) !== -1) return 2;
    if (STRONG_AGAINST[defenderType].indexOf(moveType) !== -1) return 0.5;
    return 1;
  }

  const STARTERS = SPECIES.slice(0, 3);

  // Creatures are assembled from primitives — there are no model files to load.
  // Each species has its own silhouette so they read apart at a glance.
  const SPHERE = new THREE.SphereGeometry(1, 12, 10);
  const SPHERE_LO = new THREE.SphereGeometry(1, 8, 6);

  function buildCreature(species) {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: species.body, roughness: 0.72, flatShading: true });
    const bellyMat = new THREE.MeshStandardMaterial({ color: species.belly, roughness: 0.75, flatShading: true });
    const accentMat = new THREE.MeshStandardMaterial({ color: species.accent, roughness: 0.55, flatShading: true });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x14161c, roughness: 0.5 });

    // Two dark eyes at a given height/depth, mirrored across the centre line.
    function addEyes(y, z, spread, size) {
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(SPHERE_LO, darkMat);
        eye.scale.setScalar(size);
        eye.position.set(side * spread, y, z);
        g.add(eye);
      }
    }

    function ball(mat, x, y, z, sx, sy, sz) {
      const m = new THREE.Mesh(SPHERE, mat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz === undefined ? sy : sz);
      g.add(m);
      return m;
    }

    if (species.shape === 'lizard') {
      // Upright, bipedal, with a flame-tipped tail and a spiny back.
      ball(bodyMat, 0, 0.55, 0, 0.4, 0.52, 0.4);          // torso
      ball(bellyMat, 0, 0.5, 0.24, 0.28, 0.34, 0.2);       // belly
      ball(bodyMat, 0, 1.12, 0.12, 0.32, 0.3, 0.32);       // head
      ball(bellyMat, 0, 1.05, 0.4, 0.14, 0.12, 0.16);      // snout
      addEyes(1.2, 0.32, 0.15, 0.06);
      // back spikes
      for (let i = 0; i < 3; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.24, 4), accentMat);
        spike.position.set(0, 0.75 + i * 0.16, -0.28 + i * 0.05);
        spike.rotation.x = -0.4;
        g.add(spike);
      }
      // legs + little arms
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.34, 6), bodyMat);
        leg.position.set(side * 0.18, 0.17, 0.04);
        g.add(leg);
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.26, 5), bodyMat);
        arm.position.set(side * 0.34, 0.6, 0.16);
        arm.rotation.z = side * 0.7;
        g.add(arm);
      }
      // tail curving back, flame at the tip
      const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.14, 0.6, 6), bodyMat);
      tail.position.set(0, 0.42, -0.42);
      tail.rotation.x = 1.0;
      g.add(tail);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 6), accentMat);
      flame.position.set(0, 0.62, -0.72);
      g.add(flame);

    } else if (species.shape === 'blob') {
      // Low, round seal-pup: a big body, flippers, no standing legs.
      ball(bodyMat, 0, 0.42, 0, 0.62, 0.5, 0.72);          // body
      ball(bellyMat, 0, 0.34, 0.34, 0.42, 0.34, 0.4);      // belly
      ball(bodyMat, 0, 0.66, 0.5, 0.34, 0.32, 0.34);       // head fused forward
      ball(bellyMat, 0, 0.58, 0.8, 0.14, 0.12, 0.13);      // snout
      addEyes(0.74, 0.74, 0.16, 0.06);
      // round ears
      for (const side of [-1, 1]) ball(bodyMat, side * 0.22, 0.92, 0.44, 0.11, 0.11, 0.11);
      // side flippers + tail flipper
      for (const side of [-1, 1]) {
        const flip = new THREE.Mesh(SPHERE, bodyMat);
        flip.scale.set(0.28, 0.1, 0.34);
        flip.position.set(side * 0.6, 0.24, 0.1);
        flip.rotation.z = side * 0.5;
        g.add(flip);
      }
      const tail = new THREE.Mesh(SPHERE, accentMat);
      tail.scale.set(0.34, 0.1, 0.2);
      tail.position.set(0, 0.3, -0.66);
      g.add(tail);

    } else if (species.shape === 'plant') {
      // Tall stalk with a bud head and broad leaves for arms.
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.9, 8), bodyMat);
      stem.position.y = 0.5;
      g.add(stem);
      ball(bodyMat, 0, 1.08, 0.04, 0.34, 0.32, 0.34);      // bud head
      ball(bellyMat, 0, 1.02, 0.32, 0.13, 0.12, 0.14);     // snout
      addEyes(1.15, 0.28, 0.14, 0.055);
      // sprout on top
      const sprout = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.4, 5), accentMat);
      sprout.position.y = 1.55;
      g.add(sprout);
      // big flat leaves as arms
      for (const side of [-1, 1]) {
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.6, 5), accentMat);
        leaf.scale.set(1, 1, 0.35);
        leaf.position.set(side * 0.42, 0.7, 0.05);
        leaf.rotation.z = side * 1.5;
        g.add(leaf);
      }
      // stubby feet
      for (const side of [-1, 1]) ball(bodyMat, side * 0.16, 0.09, 0.06, 0.13, 0.09, 0.16);

    } else if (species.shape === 'titan') {
      // The boss: a heavy quadruped with horns, spines and burning eyes.
      const glowMat = new THREE.MeshStandardMaterial({
        color: species.accent, emissive: species.accent,
        emissiveIntensity: 1.1, roughness: 0.3, flatShading: true
      });

      ball(bodyMat, 0, 1.02, 0, 0.72, 0.6, 0.92);        // bulk of the body
      ball(bellyMat, 0, 0.78, 0.30, 0.5, 0.36, 0.55);    // underbelly
      ball(bodyMat, 0, 1.28, 0.62, 0.42, 0.4, 0.4);      // shoulders
      ball(bodyMat, 0, 1.50, 0.98, 0.4, 0.36, 0.44);     // head
      ball(bellyMat, 0, 1.36, 1.32, 0.2, 0.17, 0.22);    // muzzle

      // Burning eyes.
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(SPHERE_LO, glowMat);
        eye.scale.set(0.09, 0.06, 0.06);
        eye.position.set(side * 0.17, 1.58, 1.27);
        g.add(eye);
      }

      // Horns sweeping back from the skull.
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.72, 6), bellyMat);
        horn.position.set(side * 0.3, 1.86, 0.82);
        horn.rotation.set(-0.5, 0, side * 0.55);
        g.add(horn);

        // Tusks.
        const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.26, 5), bellyMat);
        tusk.position.set(side * 0.16, 1.28, 1.36);
        tusk.rotation.x = 2.5;
        g.add(tusk);
      }

      // Spine ridge running down the back.
      for (let i = 0; i < 5; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.15 - i * 0.02, 0.5 - i * 0.06, 5), glowMat);
        spike.position.set(0, 1.62 - i * 0.09, 0.28 - i * 0.34);
        spike.rotation.x = -0.35;
        g.add(spike);
      }

      // Four heavy legs.
      for (const side of [-1, 1]) {
        for (const front of [1, -1]) {
          const leg = new THREE.Mesh(
            new THREE.CylinderGeometry(0.19, 0.23, 0.62, 8), bodyMat);
          leg.position.set(side * 0.46, 0.31, front * 0.5);
          g.add(leg);

          const paw = new THREE.Mesh(SPHERE, bodyMat);
          paw.scale.set(0.24, 0.14, 0.3);
          paw.position.set(side * 0.46, 0.12, front * 0.5 + 0.06);
          g.add(paw);
        }
      }

      // Tail.
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.0, 7), bodyMat);
      tail.position.set(0, 1.02, -1.0);
      tail.rotation.x = -1.25;
      g.add(tail);

    } else {
      // 'mouse' — small, round, huge ears, a zig-zag lightning tail.
      ball(bodyMat, 0, 0.42, 0, 0.4, 0.42, 0.42);          // body
      ball(bellyMat, 0, 0.36, 0.28, 0.26, 0.28, 0.2);      // belly
      ball(bodyMat, 0, 0.82, 0.16, 0.34, 0.32, 0.32);      // head
      ball(bellyMat, 0, 0.76, 0.44, 0.12, 0.1, 0.13);      // snout
      addEyes(0.9, 0.4, 0.15, 0.06);
      // cheek dots in accent
      for (const side of [-1, 1]) ball(accentMat, side * 0.28, 0.76, 0.34, 0.08, 0.08, 0.05);
      // huge upright ears
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.5, 5), bodyMat);
        ear.position.set(side * 0.2, 1.2, 0.08);
        ear.rotation.z = side * 0.2;
        g.add(ear);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.16, 5), darkMat);
        tip.position.set(side * 0.24, 1.4, 0.08);
        tip.rotation.z = side * 0.2;
        g.add(tip);
      }
      // feet
      for (const side of [-1, 1]) ball(bodyMat, side * 0.2, 0.08, 0.04, 0.12, 0.08, 0.16);
      // lightning-bolt tail from a couple of angled slabs
      const boltGeo = new THREE.BoxGeometry(0.1, 0.34, 0.05);
      const b1 = new THREE.Mesh(boltGeo, accentMat);
      b1.position.set(0, 0.5, -0.42); b1.rotation.z = 0.6; g.add(b1);
      const b2 = new THREE.Mesh(boltGeo, accentMat);
      b2.position.set(0.12, 0.74, -0.5); b2.rotation.z = -0.7; g.add(b2);
    }

    g.traverse(o => {
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
    });
    return g;
  }

  // ------------------------------------------------------------ the trainer
  // A simple low-poly character, since third person means you actually see
  // yourself. Limbs hang off pivot groups so they swing from the joint.
  const TRAINER_COL = {
    skin: 0xe8b08a, shirt: 0xf0a03a, pants: 0x2c3c58,
    hair: 0x33313d, pack: 0xc4453f, shoe: 0x23232c
  };

  // Roughly 1.75 units tall with human proportions — head about a seventh of
  // the height, legs about half. Smooth-shaded, and jointed at knee and elbow.
  // ~1.75 units tall. Limbs are lathed profiles rather than plain cylinders,
  // so they carry a deltoid, a bicep taper, a calf and an ankle — the shapes
  // that read as a body rather than a mannequin.
  function buildTrainer() {
    const g = new THREE.Group();
    const mat = (c, flat, rough) => new THREE.MeshStandardMaterial({
      color: c, roughness: rough === undefined ? 0.68 : rough, flatShading: !!flat
    });
    const skinMat = mat(TRAINER_COL.skin, false, 0.62);
    const shirtMat = mat(TRAINER_COL.shirt, false, 0.78);
    const pantsMat = mat(TRAINER_COL.pants, false, 0.8);
    const hairMat = mat(TRAINER_COL.hair, false, 0.85);
    const shoeMat = mat(TRAINER_COL.shoe, false, 0.6);
    const soleMat = mat(0xf0efe9, false, 0.7);
    const darkMat = mat(0x15151c, false, 0.35);
    const whiteMat = mat(0xf6f4ef, false, 0.3);
    const mouthMat = mat(0xa8564f, false, 0.55);

    // Lathe a profile of [radius, y] pairs into a solid of revolution.
    function lathed(pts, m, squashZ) {
      const mesh = new THREE.Mesh(
        new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 22), m);
      if (squashZ !== undefined) mesh.scale.z = squashZ;
      return mesh;
    }

    // ---- torso: chest, waist, shoulder shelf
    g.add(lathed([
      [0.010, 1.01], [0.148, 1.025], [0.160, 1.09], [0.154, 1.17],
      [0.168, 1.25], [0.188, 1.33], [0.196, 1.39], [0.180, 1.435],
      [0.126, 1.475], [0.066, 1.500], [0.010, 1.505]
    ], shirtMat, 0.76));

    // collar
    const collar = lathed([
      [0.062, 1.478], [0.086, 1.470], [0.088, 1.452], [0.064, 1.452]
    ], shirtMat, 0.95);
    g.add(collar);

    // ---- hips and belt
    // Tapers in at the top so the shirt overlaps it, rather than leaving an
    // exposed shelf that reads as a skirt.
    g.add(lathed([
      [0.010, 0.845], [0.168, 0.855], [0.188, 0.925], [0.176, 1.000],
      [0.138, 1.032], [0.010, 1.038]
    ], pantsMat, 0.82));

    const belt = lathed([
      [0.176, 1.012], [0.192, 1.020], [0.192, 1.046], [0.176, 1.052]
    ], mat(0x2a2a33), 0.82);
    g.add(belt);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.032, 0.02), mat(0xc9b56a));
    buckle.position.set(0, 1.032, 0.152);
    g.add(buckle);

    // ---- neck and head
    const neck = lathed([
      [0.010, 1.470], [0.058, 1.478], [0.062, 1.520], [0.056, 1.556], [0.010, 1.560]
    ], skinMat, 1);
    g.add(neck);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.128, 22, 18), skinMat);
    skull.position.set(0, 1.652, 0);
    skull.scale.set(1, 1.08, 1.02);
    g.add(skull);

    // Jaw block, slightly narrower, giving a chin instead of a ball head.
    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.104, 20, 16), skinMat);
    jaw.position.set(0, 1.578, 0.020);
    jaw.scale.set(0.94, 0.80, 1.0);
    g.add(jaw);

    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.031, 12, 10), skinMat);
      ear.position.set(side * 0.126, 1.638, -0.004);
      ear.scale.set(0.45, 1.15, 0.85);
      g.add(ear);
    }

    // Eyes: white with a dark iris set slightly proud of it.
    for (const side of [-1, 1]) {
      // Almond-shaped rather than round, and set into the skull, so the face
      // doesn't read as googly-eyed.
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 12), whiteMat);
      sclera.position.set(side * 0.051, 1.653, 0.104);
      sclera.scale.set(1.15, 0.58, 0.55);
      g.add(sclera);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 12, 10), darkMat);
      iris.position.set(side * 0.053, 1.652, 0.117);
      iris.scale.set(1, 1, 0.5);
      g.add(iris);

      // Upper lid: a sliver of skin clipping the top of the eye.
      const lid = new THREE.Mesh(new THREE.SphereGeometry(0.027, 12, 10), skinMat);
      lid.position.set(side * 0.051, 1.664, 0.100);
      lid.scale.set(1.1, 0.5, 0.5);
      g.add(lid);

      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.0115, 0.017), hairMat);
      brow.position.set(side * 0.054, 1.680, 0.111);
      brow.rotation.z = side * 0.14;
      g.add(brow);
    }

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.020, 0.050, 10), skinMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 1.622, 0.130);
    g.add(nose);

    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.009, 0.012), mouthMat);
    mouth.position.set(0, 1.578, 0.113);
    g.add(mouth);

    // Hair below the cap — kept strictly behind the ears so it can never
    // wrap around and crop the face.
    const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.126, 18, 14), hairMat);
    backHair.position.set(0, 1.638, -0.055);
    backHair.scale.set(1.03, 0.95, 0.72);
    g.add(backHair);

    for (const side of [-1, 1]) {
      const sideburn = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), hairMat);
      sideburn.position.set(side * 0.108, 1.646, -0.012);
      sideburn.scale.set(0.5, 1.25, 1.0);
      g.add(sideburn);
    }

    // Cap sits above the brow line so it never crops the face.
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.137, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), hairMat);
    cap.position.set(0, 1.690, -0.004);
    cap.scale.set(1.02, 0.80, 1.05);
    g.add(cap);

    const brim = lathed([
      [0.010, 1.686], [0.090, 1.684], [0.126, 1.681], [0.128, 1.692], [0.010, 1.694]
    ], hairMat, 0.92);
    brim.position.z = 0.052;
    g.add(brim);

    // ---- backpack (unit sphere; updateBag() sets its size)
    const pack = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), mat(TRAINER_COL.pack, false, 0.8));
    pack.position.set(0, 1.24, -0.19);
    // Sane default: a unit sphere would be metres across if updateBag() hasn't
    // run yet. It overwrites this on the first frame.
    pack.scale.set(0.155, 0.175, 0.085);
    g.add(pack);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.022, 0.13), mat(0x8e3330));
    lid.position.set(0, 1.345, -0.225);
    g.add(lid);

    for (const side of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.30, 0.028), mat(0x8e3330));
      strap.position.set(side * 0.105, 1.305, 0.122);
      strap.rotation.x = -0.12;
      g.add(strap);
    }

    // ---- limbs: pivot at the joint, child pivot at the elbow/knee
    function arm(side) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.178, 1.395, 0);

      // Deltoid swelling into a tapering upper arm, sleeve over the top.
      shoulder.add(lathed([
        [0.010, 0.010], [0.062, -0.005], [0.068, -0.045], [0.062, -0.105],
        [0.053, -0.175], [0.046, -0.245], [0.044, -0.290], [0.010, -0.300]
      ], skinMat));

      const sleeve = lathed([
        [0.010, 0.020], [0.070, 0.005], [0.076, -0.040], [0.070, -0.098], [0.010, -0.104]
      ], shirtMat);
      shoulder.add(sleeve);

      const elbow = new THREE.Group();
      elbow.position.y = -0.30;
      shoulder.add(elbow);

      // Forearm: thicker below the elbow, narrowing to the wrist.
      elbow.add(lathed([
        [0.010, 0.006], [0.046, -0.004], [0.049, -0.045], [0.044, -0.110],
        [0.036, -0.180], [0.030, -0.240], [0.010, -0.255]
      ], skinMat));

      const hand = new THREE.Group();
      hand.position.y = -0.255;
      elbow.add(hand);

      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), skinMat);
      palm.scale.set(0.85, 1.25, 0.55);
      palm.position.y = -0.038;
      hand.add(palm);

      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry
        ? new THREE.CapsuleGeometry(0.013, 0.030, 4, 8)
        : new THREE.CylinderGeometry(0.013, 0.013, 0.042, 8), skinMat);
      thumb.position.set(side * -0.028, -0.030, 0.012);
      thumb.rotation.z = side * 0.55;
      hand.add(thumb);

      g.add(shoulder);
      return { upper: shoulder, fore: elbow };
    }

    function leg(side) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.093, 0.915, 0);

      // Quad bulge tapering to the knee.
      hip.add(lathed([
        [0.010, 0.015], [0.092, 0.000], [0.096, -0.060], [0.090, -0.150],
        [0.080, -0.250], [0.070, -0.350], [0.066, -0.420], [0.010, -0.440]
      ], pantsMat));

      // Shorts hem over the top of the thigh.
      hip.add(lathed([
        [0.010, 0.020], [0.102, 0.005], [0.106, -0.070], [0.098, -0.150], [0.010, -0.158]
      ], pantsMat));

      const knee = new THREE.Group();
      knee.position.y = -0.44;
      hip.add(knee);

      // Calf swelling then narrowing hard into the ankle.
      knee.add(lathed([
        [0.010, 0.010], [0.062, 0.000], [0.070, -0.055], [0.068, -0.120],
        [0.055, -0.215], [0.042, -0.310], [0.035, -0.380], [0.010, -0.400]
      ], skinMat));

      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.062, 0.205), shoeMat);
      shoe.position.set(0, -0.428, 0.038);
      knee.add(shoe);

      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.018, 0.209), soleMat);
      sole.position.set(0, -0.452, 0.038);
      knee.add(sole);

      // Ankle, so the leg meets the shoe instead of stopping short of it.
      const ankle = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), skinMat);
      ankle.position.set(0, -0.398, 0.006);
      knee.add(ankle);

      const toe = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), shoeMat);
      toe.scale.set(0.98, 0.6, 0.7);
      toe.position.set(0, -0.432, 0.128);
      knee.add(toe);

      g.add(hip);
      return { thigh: hip, shin: knee };
    }

    const limbs = { armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1) };

    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return { group: g, pack, limbs };
  }

  const trainer = buildTrainer();
  scene.add(trainer.group);
  let walkPhase = 0;

  // The pack visibly swells as you collect pokéballs — empty it's a flat
  // satchel, full it's a bulging rucksack. Called whenever the count changes.
  const PACK_BASE_Z = -0.19;
  const PACK_BASE_Y = 1.24;
  // Radii of an empty-ish pack; the fullness factor multiplies these.
  const PACK_R = { x: 0.155, y: 0.175, z: 0.085 };

  function updateBag() {
    const t = Math.max(0, Math.min(1, pokeballs / MAX_BALLS));
    const fx = 0.78 + t * 0.62;
    const fy = 0.78 + t * 0.55;
    const fz = 0.65 + t * 1.35;   // depth grows most, so it bulges off the back

    trainer.pack.scale.set(PACK_R.x * fx, PACK_R.y * fy, PACK_R.z * fz);
    // Keep the front of the pack against the back as it deepens.
    trainer.pack.position.z = PACK_BASE_Z - PACK_R.z * (fz - 1);
    trainer.pack.position.y = PACK_BASE_Y + PACK_R.y * (fy - 1) * 0.5;
  }

  // -------------------------------------------------------- terastallization
  const TYPE_TINT = {
    fire: 0xff7a3c, water: 0x49a7e8, grass: 0x6fcf5a,
    electric: 0xffe14d, normal: 0xe0d8c8
  };

  // How high the crown floats, per body shape.
  const CROWN_Y = { lizard: 1.75, blob: 1.25, plant: 2.05, mouse: 1.8, titan: 2.45 };

  // The floating gem crown that marks a Terastallized pokemon.
  function buildTeraCrown(type) {
    const g = new THREE.Group();
    const tint = TYPE_TINT[type] || 0xffffff;
    const mat = new THREE.MeshStandardMaterial({
      color: tint,
      emissive: tint,
      emissiveIntensity: 0.5,
      roughness: 0.12,
      metalness: 0.35,
      transparent: true,
      opacity: 0.88,
      flatShading: true
    });

    const shardGeo = new THREE.OctahedronGeometry(0.1, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const shard = new THREE.Mesh(shardGeo, mat);
      shard.position.set(Math.cos(a) * 0.27, 0, Math.sin(a) * 0.27);
      shard.scale.set(1, 1.7 + (i % 2) * 0.7, 1);
      g.add(shard);
    }

    // Taller centre spike, so it reads as a crown rather than a ring.
    const spike = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), mat);
    spike.scale.set(1, 2.5, 1);
    spike.position.y = 0.14;
    g.add(spike);

    return g;
  }

  // Attach (or replace) a crown on a creature group built for `species`.
  function attachCrown(mesh, species, teraType) {
    removeCrown(mesh);
    const crown = buildTeraCrown(teraType);
    crown.position.y = CROWN_Y[species.shape] || 1.6;
    crown.userData.isCrown = true;
    mesh.add(crown);
    return crown;
  }

  function removeCrown(mesh) {
    for (let i = mesh.children.length - 1; i >= 0; i--) {
      if (mesh.children[i].userData && mesh.children[i].userData.isCrown) {
        mesh.remove(mesh.children[i]);
      }
    }
  }

  // Wild pokemon wander between walkable tiles; the starter follows the player.
  const wilds = [];

  function walkableTiles() {
    const out = [];
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        if (!blocked(col, row)) out.push([col, row]);
      }
    }
    return out;
  }

  function spawnWilds(count) {
    const tiles = walkableTiles();
    for (let i = 0; i < count; i++) {
      const species = SPECIES[Math.floor(Math.random() * SPECIES.length)];
      const [col, row] = tiles[Math.floor(Math.random() * tiles.length)];
      const mesh = buildCreature(species);
      const scale = 0.85 + Math.random() * 0.4;
      mesh.scale.setScalar(scale);
      mesh.position.set(worldX(col), 0, worldZ(row));
      scene.add(mesh);

      // A quarter of wilds are Tera pokemon: crowned, bigger, and already
      // crystallized when you fight them.
      const isTera = Math.random() < 0.25;
      let crown = null;
      if (isTera) {
        crown = attachCrown(mesh, species, species.tera);
        mesh.scale.setScalar(scale * 1.15);
      }

      wilds.push({
        species, mesh, scale,
        tera: isTera,
        crown,
        x: mesh.position.x,
        z: mesh.position.z,
        dir: Math.random() * Math.PI * 2,
        armed: true,   // can trigger an encounter
        // Stagger so they don't all turn on the same frame.
        timer: Math.random() * 3,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  let bossSpawned = false;

  // Called once the map has been cleared of every wild pokemon.
  function spawnBoss() {
    if (bossSpawned) return;
    bossSpawned = true;

    // Stand it on the walkable tile nearest the middle of the map, so it reads
    // as a landmark you can walk to rather than something to hunt for.
    const tiles = walkableTiles();
    let best = tiles[0];
    let bestD = Infinity;
    for (const [col, row] of tiles) {
      const d = Math.hypot(worldX(col), worldZ(row));
      if (d < bestD) { bestD = d; best = [col, row]; }
    }

    const mesh = buildCreature(BOSS);
    mesh.scale.setScalar(2.0);
    mesh.position.set(worldX(best[0]), 0, worldZ(best[1]));
    const crown = attachCrown(mesh, BOSS, BOSS.tera);
    scene.add(mesh);

    wilds.push({
      species: BOSS, mesh, scale: 2.0,
      tera: false, crown, isBoss: true,
      x: mesh.position.x, z: mesh.position.z,
      dir: 0, armed: true, timer: Infinity, phase: 0
    });

    toast('A Champion has risen at the heart of the valley…');
  }

  function updateWilds(dt, time) {
    for (const w of wilds) {
      // The boss holds its ground — it turns slowly in place instead.
      if (w.isBoss) {
        w.dir += dt * 0.25;
        w.mesh.rotation.y = w.dir;
        w.mesh.position.y = Math.sin(time * 1.1) * 0.07;
        if (w.crown) {
          w.crown.rotation.y += dt * 1.6;
          w.crown.position.y = CROWN_Y.titan + Math.sin(time * 2) * 0.09;
        }
        continue;
      }

      w.timer -= dt;
      if (w.timer <= 0) {
        w.dir += (Math.random() - 0.5) * 2.2;
        w.timer = 1.5 + Math.random() * 3;
      }

      const speed = 1.1 * dt;
      const nx = w.x + Math.sin(w.dir) * speed;
      const nz = w.z + Math.cos(w.dir) * speed;

      // Reuse the player's collision test, with a smaller footprint.
      if (canStand(nx, nz, 0.45)) {
        w.x = nx;
        w.z = nz;
      } else {
        w.dir += Math.PI * (0.5 + Math.random() * 0.5); // bounce off
      }

      // Hop, and face the direction of travel.
      const hop = Math.abs(Math.sin(time * 4 + w.phase)) * 0.1 * w.scale;
      w.mesh.position.set(w.x, hop, w.z);
      w.mesh.rotation.y = w.dir;

      // Crowns turn on their own axis and bob, so Tera wilds catch the eye.
      if (w.crown) {
        w.crown.rotation.y += dt * 1.2;
        w.crown.position.y = (CROWN_Y[w.species.shape] || 1.6) +
          Math.sin(time * 2.2 + w.phase) * 0.07;
      }
    }
  }

  // -------------------------------------------------------- pokéball pickups
  const MAX_BALLS = 9;          // bag capacity
  const MAX_PICKUPS = 8;        // how many can sit on the map at once
  const PICKUP_DIST = 1.5;      // how close you must get
  const RESPAWN_EVERY = 18;     // seconds between new spawns
  const pickups = [];
  let pickupTimer = RESPAWN_EVERY;

  // Shared geometry/materials — every ball is identical, so build them once.
  const BALL_R = 0.3;
  const ballParts = {
    top: new THREE.SphereGeometry(BALL_R, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    bottom: new THREE.SphereGeometry(BALL_R, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    band: new THREE.CylinderGeometry(BALL_R * 1.03, BALL_R * 1.03, BALL_R * 0.14, 18),
    ring: new THREE.CylinderGeometry(BALL_R * 0.34, BALL_R * 0.34, BALL_R * 0.1, 14),
    button: new THREE.CylinderGeometry(BALL_R * 0.22, BALL_R * 0.22, BALL_R * 0.16, 12)
  };
  const ballMats = {
    red: new THREE.MeshStandardMaterial({ color: 0xe0323c, roughness: 0.3, metalness: 0.2 }),
    white: new THREE.MeshStandardMaterial({ color: 0xf4f4f6, roughness: 0.3, metalness: 0.2 }),
    black: new THREE.MeshStandardMaterial({ color: 0x1a1a1e, roughness: 0.5 })
  };

  function buildPokeball() {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(ballParts.top, ballMats.red));
    g.add(new THREE.Mesh(ballParts.bottom, ballMats.white));
    g.add(new THREE.Mesh(ballParts.band, ballMats.black));

    // Front button: a white stud inside a black ring, laid on its side.
    const ring = new THREE.Mesh(ballParts.ring, ballMats.black);
    ring.rotation.x = Math.PI / 2;
    ring.position.z = BALL_R * 0.93;
    g.add(ring);

    const button = new THREE.Mesh(ballParts.button, ballMats.white);
    button.rotation.x = Math.PI / 2;
    button.position.z = BALL_R * 1.0;
    g.add(button);

    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return g;
  }

  // Place one on a random walkable tile, away from the player and other balls.
  function spawnPickup() {
    if (pickups.length >= MAX_PICKUPS) return false;
    const tiles = walkableTiles();
    if (!tiles.length) return false;

    for (let attempt = 0; attempt < 20; attempt++) {
      const [col, row] = tiles[Math.floor(Math.random() * tiles.length)];
      const x = worldX(col) + (Math.random() - 0.5) * TILE * 0.5;
      const z = worldZ(row) + (Math.random() - 0.5) * TILE * 0.5;

      // Don't pop into existence in your lap, or stack on another ball.
      if (Math.hypot(x - player.x, z - player.z) < 7) continue;
      if (pickups.some(p => Math.hypot(p.x - x, p.z - z) < 2.5)) continue;

      const mesh = buildPokeball();
      mesh.position.set(x, 0.55, z);
      scene.add(mesh);
      pickups.push({ mesh, x, z, phase: Math.random() * Math.PI * 2 });
      return true;
    }
    return false;
  }

  let toastTimer = null;
  function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2200);
  }

  function updatePickups(dt, time) {
    // Trickle new balls in so a long run doesn't strand you with an empty bag.
    pickupTimer -= dt;
    if (pickupTimer <= 0) {
      spawnPickup();
      pickupTimer = RESPAWN_EVERY;
    }

    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.mesh.rotation.y += dt * 1.5;
      p.mesh.position.y = 0.55 + Math.sin(time * 2 + p.phase) * 0.12;

      // A full bag leaves the ball sitting there for later.
      if (pokeballs >= MAX_BALLS) continue;

      if (Math.hypot(p.x - player.x, p.z - player.z) < PICKUP_DIST) {
        scene.remove(p.mesh);
        pickups.splice(i, 1);
        pokeballs++;
        updateHud();
        updateBag();
        toast(pokeballs >= MAX_BALLS
          ? `Picked up a Pokéball — bag full (${pokeballs})`
          : `Picked up a Pokéball (${pokeballs})`);
      }
    }
  }

  // ----------------------------------------------------------- party / lead
  // Your team: the starter plus everything you catch. One member is "active" —
  // it leads in the field (the follower) and is sent out first in battle.
  const party = [];        // [{ species, hp }]
  // activeIdx is -1 while nobody is out — i.e. between a death and the
  // replacement being chosen.
  let activeIdx = 0;
  function active() { return activeIdx < 0 ? null : party[activeIdx]; }

  // Death is permanent: the member leaves the party for good. Returns it so
  // the caller can name it in the log.
  function killActive() {
    const dead = party[activeIdx];
    party.splice(activeIdx, 1);
    activeIdx = -1;          // nobody is out until you send someone
    return dead;
  }

  let buddy = null;        // { mesh, x, z }

  function spawnBuddy(species) {
    const mesh = buildCreature(species);
    mesh.scale.setScalar(0.95);
    scene.add(mesh);
    // Start it in front so it's visible the moment you enter the world.
    buddy = {
      mesh,
      x: player.x - Math.sin(player.yaw) * 0.5 + Math.cos(player.yaw) * -1.7,
      z: player.z - Math.cos(player.yaw) * 0.5 - Math.sin(player.yaw) * -1.7,
      phase: 0
    };
    mesh.position.set(buddy.x, 0, buddy.z);
  }

  function updateBuddy(dt, time) {
    if (!buddy) return;

    // Walk alongside the trainer, a step ahead and off to the left — close
    // enough to read as company, clear of the camera's view of your back.
    const sin = Math.sin(player.yaw);
    const cos = Math.cos(player.yaw);
    const AHEAD = 0.5;
    const SIDE = -1.7;
    const tx = player.x + (-sin * AHEAD) + (cos * SIDE);
    const tz = player.z + (-cos * AHEAD) + (-sin * SIDE);

    const dx = tx - buddy.x;
    const dz = tz - buddy.z;
    const dist = Math.hypot(dx, dz);

    let moving = false;
    if (dist > 0.6) {
      // Speed scales with distance so it catches up after you sprint away.
      const step = Math.min(dist, (2.6 + dist * 1.8) * dt);
      const nx = buddy.x + (dx / dist) * step;
      const nz = buddy.z + (dz / dist) * step;
      // Follows you into the water, but not through trees.
      if (canStand(nx, nz, 0.4, blocksTrainer)) {
        buddy.x = nx;
        buddy.z = nz;
        moving = true;
      }
      buddy.mesh.rotation.y = Math.atan2(dx, dz);
    }

    // Paddles at the surface when it's over water, hops when on land.
    const afloat = waterAt(buddy.x, buddy.z);
    const restY = afloat ? WATER_Y - 0.42 : 0;
    const bounce = afloat
      ? Math.sin(time * 3) * 0.05
      : (moving ? Math.abs(Math.sin(time * 7)) * 0.11 : 0);
    buddy.y = buddy.y === undefined ? restY : buddy.y + (restY - buddy.y) * Math.min(1, dt * 6);
    buddy.mesh.position.set(buddy.x, buddy.y + bounce, buddy.z);
  }

  // Swap the follower's model when you change your lead pokemon. A member
  // caught as a Tera wild keeps its crown.
  function setBuddySpecies(species, member) {
    if (!buddy) { spawnBuddy(species); return; }
    scene.remove(buddy.mesh);
    const mesh = buildCreature(species);
    mesh.scale.setScalar(0.95);
    mesh.position.set(buddy.x, 0, buddy.z);
    scene.add(mesh);
    buddy.mesh = mesh;
    if (member && member.trophy) attachCrown(mesh, species, species.tera);
  }

  // ---------------------------------------------------------------- battles
  // mode: 'choose' -> 'explore' <-> 'battle'
  let mode = 'choose';
  let battle = null;
  let wins = 0;
  let caught = 0;
  let pokeballs = 5;
  let switchForced = false;   // true while you must replace a dead lead
  let gameOver = false;       // set when the whole party has died

  const ENCOUNTER_DIST = 1.7;
  const RE_ARM_DIST = 3.2;   // must step this far away before it can retrigger
  const CATCH_THRESHOLD = 20; // a wild can only be caught at or below this HP

  function battleEls() {
    return {
      panel: document.getElementById('battle'),
      log: document.getElementById('bt-log'),
      moves: document.getElementById('bt-moves'),
      catch: document.getElementById('bt-catch'),
      tera: document.getElementById('bt-tera'),
      switch: document.getElementById('bt-switch'),
      party: document.getElementById('bt-party'),
      cont: document.getElementById('bt-continue'),
      foe: document.getElementById('bt-foe'),
      ally: document.getElementById('bt-ally')
    };
  }

  // Chance rises as the wild's HP drops below the threshold.
  function catchChance(hp) {
    const t = Math.max(0, Math.min(1, (CATCH_THRESHOLD - hp) / CATCH_THRESHOLD));
    return 0.55 + t * 0.4;   // 55% at the threshold, up to ~95% near fainting
  }

  // Show/enable the pokéball button based on the foe's HP and balls in bag.
  function renderCatchButton() {
    const el = battleEls();
    const btn = el.catch;
    if (!battle || battle.over) { btn.hidden = true; return; }
    btn.hidden = false;

    const hp = Math.round(battle.foe.hp);
    const lowEnough = hp <= CATCH_THRESHOLD;
    const haveBalls = pokeballs > 0;

    // A Champion can't be stuffed into a pokéball.
    if (battle.wild.isBoss) {
      btn.disabled = true;
      btn.innerHTML = `Throw Pokéball<span class="meta">a Champion can't be caught</span>`;
      return;
    }

    btn.disabled = !(lowEnough && haveBalls);

    if (!haveBalls) {
      btn.innerHTML = `Throw Pokéball<span class="meta">out of Pokéballs</span>`;
    } else if (!lowEnough) {
      btn.innerHTML =
        `Throw Pokéball (${pokeballs})<span class="meta">weaken it to ${CATCH_THRESHOLD} HP or less first</span>`;
    } else {
      const pct = Math.round(catchChance(battle.foe.hp) * 100);
      btn.innerHTML =
        `Throw Pokéball (${pokeballs})<span class="meta">~${pct}% catch chance</span>`;
    }
  }

  function renderSide(el, fighter, label) {
    const max = fighter.maxHp || fighter.species.maxHp;
    const pct = Math.max(0, (fighter.hp / max) * 100);
    const fill = el.querySelector('.hp-fill');
    fill.style.width = pct + '%';
    fill.className = 'hp-fill' + (pct <= 25 ? ' low' : pct <= 50 ? ' mid' : '');
    el.querySelector('.bt-label').textContent = label;

    // A Terastallized fighter shows its Tera type, not its original one.
    el.classList.toggle('tera', !!fighter.tera);
    const name = el.querySelector('.bt-name');
    name.textContent =
      `${fighter.species.glyph} ${fighter.species.name} (${currentType(fighter)})`;
    if (fighter.tera) {
      const tag = document.createElement('span');
      tag.className = 'bt-tera-tag';
      tag.textContent = '◆ TERA';
      name.appendChild(tag);
    }

    el.querySelector('.bt-hp').textContent =
      `${Math.max(0, Math.round(fighter.hp))} / ${max} HP`;
  }

  function renderBattle() {
    const el = battleEls();
    const foeLabel = battle.wild.isBoss
      ? (battle.foe.tera ? 'Champion · Tera' : 'Champion')
      : (battle.foe.tera ? 'Wild · Tera' : 'Wild');
    renderSide(el.foe, battle.foe, foeLabel);
    renderSide(el.ally, battle.ally, 'Yours');
    renderCatchButton();
    renderTeraButton();
  }

  // One Terastallization per battle, for whichever pokemon is out.
  function renderTeraButton() {
    const btn = battleEls().tera;
    if (!battle || battle.over) { btn.hidden = true; return; }
    btn.hidden = false;

    const t = battle.ally.species.tera;
    if (battle.teraUsed) {
      btn.disabled = true;
      btn.innerHTML = battle.ally.tera
        ? `Terastallized<span class="meta">${battle.ally.species.name} is Tera ${t}</span>`
        : `Terastallize<span class="meta">already used this battle</span>`;
      return;
    }

    btn.disabled = false;
    const own = t === battle.ally.species.type;
    btn.innerHTML =
      `Terastallize — Tera ${t}` +
      `<span class="meta">defend as ${t} · ${own ? '2x' : '1.5x'} on ${t} moves</span>`;
  }

  function terastallize() {
    if (!battle || battle.over || battle.teraUsed) return;

    battle.teraUsed = true;
    battle.ally.tera = true;

    // Crown the follower so it's visibly crystallized out in the world too.
    if (buddy && active() === battle.ally) {
      attachCrown(buddy.mesh, battle.ally.species, battle.ally.species.tera);
    }

    setMovesEnabled(false);
    const el = battleEls();
    renderBattle();
    el.log.textContent =
      `${battle.ally.species.name} Terastallized into the ${battle.ally.species.tera} type!`;

    // Crystallizing costs your turn.
    setTimeout(foeMove, 950);
  }

  function setMovesEnabled(on) {
    const el = battleEls();
    el.moves.querySelectorAll('.bt-move').forEach(b => { b.disabled = !on; });
    // Pokéball, switching and Tera are only available on your turn.
    el.switch.disabled = !on || party.length <= 1;
    if (on) {
      renderCatchButton();
      renderTeraButton();
    } else {
      el.catch.disabled = true;
      el.tera.disabled = true;
    }
  }

  // Move buttons belong to whoever is currently active, so this is rebuilt
  // on every switch.
  function renderMoves() {
    const el = battleEls();
    el.moves.innerHTML = '';
    active().species.moves.forEach(move => {
      const btn = document.createElement('button');
      btn.className = 'bt-move';
      const acc = Math.round((move.accuracy === undefined ? 1 : move.accuracy) * 100);
      btn.innerHTML =
        `${move.name}<span class="meta">${move.type} · pow ${move.power} · acc ${acc}%</span>`;
      btn.addEventListener('click', () => playerMove(move));
      el.moves.appendChild(btn);
    });
  }

  // ---------------------------------------------------------------- switching
  // deadName is set when this switch follows a death, in which case nobody is
  // currently out and every survivor is selectable.
  function openSwitch(forced, deadName) {
    switchForced = forced;
    const el = battleEls();
    el.moves.hidden = true;
    el.catch.hidden = true;
    el.tera.hidden = true;
    el.switch.hidden = true;
    el.party.hidden = false;
    el.party.innerHTML = '';

    party.forEach((mem, i) => {
      const isActive = i === activeIdx;   // false for everyone when activeIdx < 0
      const btn = document.createElement('button');
      btn.className = 'bt-party-member' + (isActive ? ' active' : '');
      btn.disabled = isActive;
      const note = isActive ? ' · in play' : '';
      btn.innerHTML =
        `${mem.species.glyph} ${mem.species.name}` +
        `<span class="meta">${mem.species.type} · ` +
        `${Math.max(0, Math.round(mem.hp))}/${mem.species.maxHp} HP${note}</span>`;
      btn.addEventListener('click', e => { e.stopPropagation(); doSwitch(i); });
      el.party.appendChild(btn);
    });

    // A forced switch (your last one died) has no way out.
    if (!forced) {
      const back = document.createElement('button');
      back.className = 'bt-party-back';
      back.textContent = 'Back';
      back.addEventListener('click', e => { e.stopPropagation(); closeSwitch(); });
      el.party.appendChild(back);
    }

    el.log.textContent = deadName
      ? `${deadName} died. Choose who goes out next.`
      : 'Choose a Pokémon to switch in.';
  }

  function closeSwitch() {
    const el = battleEls();
    el.party.hidden = true;
    el.moves.hidden = false;
    el.switch.hidden = false;
    el.catch.hidden = false;
    el.tera.hidden = false;
    setMovesEnabled(true);
  }

  function doSwitch(i) {
    if (!battle || battle.over) return;
    if (!party[i] || i === activeIdx) return;

    const wasForced = switchForced;
    switchForced = false;
    activeIdx = i;
    battle.ally = active();

    const el = battleEls();
    el.party.hidden = true;
    el.moves.hidden = false;
    el.switch.hidden = false;
    el.catch.hidden = false;
    el.tera.hidden = false;

    renderMoves();
    renderBattle();
    updateHud();
    renderPartyStrip();
    el.log.textContent = `Go, ${battle.ally.species.name}!`;

    if (wasForced) {
      // The death already cost you the exchange — you act next.
      setMovesEnabled(true);
    } else {
      // A voluntary switch costs your turn.
      setMovesEnabled(false);
      setTimeout(foeMove, 950);
    }
  }

  function throwBall() {
    if (!battle || battle.over || pokeballs <= 0) return;
    if (battle.foe.hp > CATCH_THRESHOLD) return;

    setMovesEnabled(false);
    pokeballs--;
    updateHud();
    updateBag();

    const el = battleEls();
    const name = battle.foe.species.name;

    if (Math.random() < catchChance(battle.foe.hp)) {
      el.log.textContent = `Gotcha! ${name} was caught!`;
      setTimeout(() => finishBattle('caught'), 800);
    } else {
      el.log.textContent = `Oh no! The ${name} broke free!`;
      renderCatchButton();
      setTimeout(foeMove, 950);   // a failed throw costs you the turn
    }
  }

  // A Terastallized pokemon defends as its Tera type instead of its own.
  function currentType(fighter) {
    return fighter.tera ? fighter.species.tera : fighter.species.type;
  }

  // Tera damage bonus, mirroring Scarlet/Violet: matching the Tera type is
  // 1.5x, and matching BOTH the Tera type and the original type is 2x.
  function teraBoost(attacker, move) {
    if (!attacker.tera) return 1;
    if (move.type !== attacker.species.tera) return 1;
    return move.type === attacker.species.type ? 2 : 1.5;
  }

  // Returns the log line describing what happened.
  function applyMove(attacker, defender, move) {
    const acc = move.accuracy === undefined ? 1 : move.accuracy;
    if (Math.random() > acc) {
      return `${attacker.species.name} used ${move.name}… but it missed!`;
    }

    const mult = effectiveness(move.type, currentType(defender));
    const boost = teraBoost(attacker, move);
    const roll = 0.85 + Math.random() * 0.3;   // ±15% so it isn't deterministic
    const dmg = Math.max(1, Math.round(move.power * mult * boost * roll));
    defender.hp = Math.max(0, defender.hp - dmg);

    let text = `${attacker.species.name} used ${move.name}! (${dmg} damage)`;
    if (boost > 1) text += ' Tera-boosted!';
    if (mult > 1) text += ' It\'s super effective!';
    else if (mult < 1) text += ' It\'s not very effective…';
    return text;
  }

  function startBattle(wild) {
    mode = 'battle';
    switchForced = false;

    // Survivors are patched up between fights — damage heals, death doesn't.
    // Anything that hit 0 HP was already removed from the party for good.
    // Tera wears off between battles, as it does in Scarlet/Violet.
    party.forEach(p => { p.hp = p.species.maxHp; p.tera = false; });
    if (buddy) removeCrown(buddy.mesh);

    // Tera wilds are already crystallized and carry extra HP.
    const foeMax = Math.round(wild.species.maxHp * (wild.tera ? 1.25 : 1));
    battle = {
      wild,
      foe: { species: wild.species, hp: foeMax, maxHp: foeMax, tera: !!wild.tera },
      ally: active(),      // the live party member, so damage persists
      teraUsed: false,
      over: false
    };

    const el = battleEls();
    el.cont.hidden = true;
    el.catch.hidden = false;
    el.tera.hidden = false;
    el.party.hidden = true;
    el.switch.hidden = party.length <= 1;   // pointless with a team of one

    renderMoves();
    el.moves.hidden = false;

    renderBattle();
    el.log.textContent = wild.isBoss
      ? `The Champion ${wild.species.name} bars your way. This is the last fight.`
      : `A wild ${wild.species.name} blocks your path!`;
    setMovesEnabled(true);

    // Releasing the pointer surfaces the overlay, which shows the battle panel.
    document.exitPointerLock();
    showOverlay();
  }

  function playerMove(move) {
    if (!battle || battle.over) return;
    setMovesEnabled(false);

    const el = battleEls();
    el.log.textContent = applyMove(battle.ally, battle.foe, move);
    renderBattle();

    if (battle.foe.hp <= 0) {
      setTimeout(() => finishBattle('win'), 800);
      return;
    }

    // Boss phase change: at half health it Terastallizes, dropping the
    // weakness you have been exploiting.
    if (battle.wild.isBoss && !battle.foe.tera &&
        battle.foe.hp <= battle.foe.maxHp * 0.5) {
      battle.foe.tera = true;
      renderBattle();
      el.log.textContent +=
        `  ${battle.foe.species.name} Terastallized into the ${battle.foe.species.tera} type!`;
    }

    setTimeout(foeMove, 950);
  }

  function foeMove() {
    if (!battle || battle.over) return;

    // Pick the highest expected-damage move against your *current* type —
    // so Terastallizing genuinely changes what it throws at you.
    let best = battle.foe.species.moves[0];
    let bestVal = -1;
    for (const m of battle.foe.species.moves) {
      const val = m.power *
        effectiveness(m.type, currentType(battle.ally)) *
        teraBoost(battle.foe, m) *
        (m.accuracy === undefined ? 1 : m.accuracy);
      if (val > bestVal) { bestVal = val; best = m; }
    }

    const el = battleEls();
    el.log.textContent = applyMove(battle.foe, battle.ally, best);
    renderBattle();

    if (battle.ally.hp <= 0) {
      // Permadeath: it leaves the party for good, right now.
      const dead = killActive();
      el.log.textContent += ` ${dead.species.name} died.`;
      renderPartyStrip();
      updateHud();

      if (party.length === 0) {
        // Nothing left to send out — that's the run.
        setTimeout(() => finishBattle('wipe'), 900);
      } else if (party.length === 1) {
        // Only one survivor: no point asking, just send it.
        setTimeout(() => {
          activeIdx = 0;
          battle.ally = active();
          renderMoves();
          renderBattle();
          updateHud();
          el.log.textContent =
            `${dead.species.name} is gone. Go, ${battle.ally.species.name}!`;
          setMovesEnabled(true);
        }, 900);
      } else {
        setTimeout(() => openSwitch(true, dead.species.name), 900);
      }
    } else {
      setMovesEnabled(true);
    }
  }

  // result: 'win' | 'caught' | 'wipe'
  function finishBattle(result) {
    // 'true'/'false' from the old call sites still work.
    if (result === true) result = 'win';
    else if (result === false) result = 'wipe';

    battle.over = true;
    switchForced = false;
    const el = battleEls();
    setMovesEnabled(false);
    el.moves.hidden = true;
    el.catch.hidden = true;
    el.tera.hidden = true;
    el.switch.hidden = true;
    el.party.hidden = true;
    el.cont.hidden = false;

    const foeName = battle.foe.species.name;

    if (result === 'wipe') {
      // Every pokemon is dead — there is no team left to continue with.
      gameOver = true;
      el.log.textContent =
        `All of your Pokémon are gone. The wild ${foeName} drives you off for good.`;
      el.cont.textContent = 'Start over';
    } else {
      // Won or caught: the wild leaves the world either way.
      scene.remove(battle.wild.mesh);
      const i = wilds.indexOf(battle.wild);
      if (i !== -1) wilds.splice(i, 1);

      if (result === 'caught') {
        caught++;
        // A caught pokemon joins the team and can be switched to. Catching a
        // Tera wild is a trophy — its follower keeps the crown for good.
        const sp = battle.foe.species;
        party.push({ species: sp, hp: sp.maxHp, trophy: !!battle.wild.tera });
        el.log.textContent = battle.wild.tera
          ? `The Tera ${foeName} joined your team! (${party.length} in party)`
          : `${foeName} joined your team! (${party.length} in party)`;
      } else if (battle.wild.isBoss) {
        // Beating the Champion is the end of the run.
        wins++;
        gameOver = true;
        el.log.textContent =
          `${battle.ally.species.name} brought down the Champion ${foeName}. You win!`;
        el.cont.textContent = 'Play again';
      } else {
        wins++;
        el.log.textContent = `The wild ${foeName} fainted. ${battle.ally.species.name} wins!`;
      }
    }
    updateHud();
  }

  function closeBattle() {
    // A wipe is terminal — the only way on is a fresh run.
    if (gameOver) { location.reload(); return; }

    mode = 'explore';
    battle = null;
    battleEls().panel.hidden = true;
    // The follower reflects whoever is leading now — it may have changed
    // mid-battle, or a newly caught pokemon may have joined.
    if (active()) setBuddySpecies(active().species, active());
    renderPartyStrip();
    updateHud();

    // Clearing every wild summons the Champion.
    if (!bossSpawned && wilds.length === 0) spawnBoss();

    // Overlay now shows the "click to explore" panel again.
    showOverlay();
  }

  function updateHud() {
    const a = active();
    // Nobody out (mid-death) or nothing left — leave the last text in place.
    if (!a) return;
    document.getElementById('hud-glyph').textContent = a.species.glyph;
    const bits = [a.species.name];
    if (party.length > 1) bits.push(`party ${party.length}`);
    if (wins > 0) bits.push(`${wins} win${wins === 1 ? '' : 's'}`);
    document.getElementById('hud-name').textContent = bits.join(' · ');
    document.getElementById('hud-balls').textContent = `· ⬤ ${pokeballs}`;
  }

  // ------------------------------------------------- team strip (out of battle)
  function renderPartyStrip() {
    const strip = document.getElementById('party-strip');
    const label = document.getElementById('party-label');
    strip.innerHTML = '';
    // With a team of one there's nothing to switch between.
    const show = party.length > 1;
    label.hidden = !show;
    strip.hidden = !show;
    if (!show) return;

    party.forEach((mem, i) => {
      const chip = document.createElement('div');
      chip.className = 'party-chip' + (i === activeIdx ? ' active' : '');
      chip.innerHTML =
        `<span class="pc-glyph">${mem.species.glyph}</span> ${mem.species.name}`;
      chip.title = `${mem.species.type} · ${mem.species.maxHp} HP`;
      chip.addEventListener('click', e => {
        e.stopPropagation();   // don't let the overlay grab pointer lock
        setLead(i);
      });
      strip.appendChild(chip);
    });
  }

  function setLead(i) {
    if (i === activeIdx || !party[i]) return;
    activeIdx = i;
    setBuddySpecies(active().species, active());
    renderPartyStrip();
    updateHud();
  }

  // Trigger an encounter when you walk into a wild pokemon.
  function checkEncounters() {
    if (mode !== 'explore' || !party.length) return;

    for (const w of wilds) {
      const d = Math.hypot(w.x - player.x, w.z - player.z);

      // Re-arm only once you've put some distance between you.
      if (!w.armed) {
        if (d > RE_ARM_DIST) w.armed = true;
        continue;
      }

      // The boss is far bigger, so it grabs you from further out.
      if (d < (w.isBoss ? 3.2 : ENCOUNTER_DIST)) {
        w.armed = false;
        startBattle(w);
        return;
      }
    }
  }

  // ------------------------------------------------------------ player state
  const player = {
    x: worldX(4),
    z: worldZ(3),
    y: 0,             // height: 0 on land, sunk when swimming, raised climbing
    vy: 0,            // vertical velocity while airborne
    yaw: Math.PI,     // camera orbit angle; also the direction "forward" means
    pitch: -0.45,     // negative tilts the camera up and behind, looking down
    facing: 0         // which way the trainer's body is turned (set below)
  };

  // Traversal state.
  const SWIM_Y = WATER_Y - 1.25;   // sunk so the surface sits at chest height
  const SWIM_SPEED = 3.0;
  const CLIMB_SPEED = 2.6;
  const CLIMB_MAX = 3.1;           // roughly where the foliage starts
  const GRAVITY = 20;
  const JUMP_SPEED = 6.5;          // ~1.05 units of height at the apex
  let swimming = false;
  let airborne = false;
  let climb = null;                // { col, row } of the trunk being climbed
  let swimPhase = 0;

  // The camera sits at yaw; "forward" is the opposite bearing, so the trainer
  // starts with their back to the camera rather than staring into it.
  player.facing = player.yaw + Math.PI;

  const keys = Object.create(null);
  // `keys` is held-state. `pressed` is edge-state: one entry per physical
  // press, consumed by whoever reads it. Actions like grabbing or letting go
  // of a trunk must use the edge, or the OS key-repeat toggles them every
  // frame while the key is down.
  const pressed = Object.create(null);

  document.addEventListener('keydown', e => {
    if (!e.repeat) pressed[e.code] = true;   // ignore auto-repeat
    keys[e.code] = true;
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  });
  document.addEventListener('keyup', e => { keys[e.code] = false; });

  function tapped(code) {
    if (!pressed[code]) return false;
    pressed[code] = false;
    return true;
  }

  // ------------------------------------------------------------ pointer lock
  const overlay = document.getElementById('overlay');
  const chooseEl = document.getElementById('choose');
  const startEl = document.getElementById('start');
  const hudEl = document.getElementById('hud');
  const canvas = renderer.domElement;

  // Step 1 — build the starter cards.
  const startersEl = document.getElementById('starters');
  STARTERS.forEach(species => {
    const card = document.createElement('div');
    card.className = 'starter';
    card.innerHTML =
      `<div class="glyph">${species.glyph}</div>` +
      `<div class="name">${species.name}</div>` +
      `<div class="type">${species.type}</div>`;
    card.addEventListener('click', e => {
      e.stopPropagation();          // don't trip the overlay's lock handler
      chooseStarter(species);
    });
    startersEl.appendChild(card);
  });

  function chooseStarter(species) {
    if (party.length) return;       // ignore double clicks
    party.push({ species, hp: species.maxHp });
    activeIdx = 0;
    mode = 'explore';
    spawnBuddy(species);

    hudEl.hidden = false;
    renderPartyStrip();
    updateHud();
    showOverlay();
  }

  // Exactly one panel is visible at a time, chosen by the current mode.
  function showOverlay() {
    const battlePanel = document.getElementById('battle');
    chooseEl.hidden = mode !== 'choose';
    battlePanel.hidden = mode !== 'battle';
    startEl.hidden = mode !== 'explore';
  }

  document.getElementById('bt-continue').addEventListener('click', e => {
    e.stopPropagation();
    closeBattle();
  });

  document.getElementById('bt-catch').addEventListener('click', e => {
    e.stopPropagation();
    throwBall();
  });

  document.getElementById('bt-switch').addEventListener('click', e => {
    e.stopPropagation();
    openSwitch(false);
  });

  document.getElementById('bt-tera').addEventListener('click', e => {
    e.stopPropagation();
    terastallize();
  });

  // Clicking the overlay enters the world — but not mid-battle, and not before
  // a starter has been picked.
  overlay.addEventListener('click', () => {
    if (mode !== 'explore') return;
    canvas.requestPointerLock();
  });

  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    overlay.classList.toggle('hidden', locked);
    document.body.classList.toggle('playing', locked);
    if (!locked) showOverlay();
  });

  document.addEventListener('mousemove', e => {
    if (document.pointerLockElement !== canvas) return;
    player.yaw -= e.movementX * 0.0022;
    player.pitch -= e.movementY * 0.0022;
    // Keep the orbit between roughly eye-level and a steep overhead view —
    // going further would put the camera underground or directly overhead.
    player.pitch = Math.max(-1.15, Math.min(0.12, player.pitch));
  });

  // --------------------------------------------------------------- movement
  // Axis-separated collision: try X and Z independently so sliding along a
  // wall works instead of sticking.
  // `test` decides what counts as solid; defaults to the strict land-only rule
  // used by pokemon.
  function canStand(x, z, radius, test) {
    const r = radius === undefined ? RADIUS : radius;
    const solid = test || blocked;
    const minCol = Math.floor((x - r) / TILE + COLS / 2);
    const maxCol = Math.floor((x + r) / TILE + COLS / 2);
    const minRow = Math.floor((z - r) / TILE + ROWS / 2);
    const maxRow = Math.floor((z + r) / TILE + ROWS / 2);

    for (let row = minRow; row <= maxRow; row++) {
      for (let col = minCol; col <= maxCol; col++) {
        if (solid(col, row)) return false;
      }
    }
    return true;
  }

  // How far along the ray from the trainer to the ideal camera spot we can get
  // before hitting scenery. Returns a 0..1 fraction so the camera slides in
  // rather than sitting inside a tree.
  function cameraReach(targetX, targetZ) {
    const dx = targetX - player.x;
    const dz = targetZ - player.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.001) return 1;

    const steps = Math.max(2, Math.ceil(dist / 0.35));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = player.x + dx * t;
      const z = player.z + dz * t;
      const col = Math.floor(x / TILE + COLS / 2);
      const row = Math.floor(z / TILE + ROWS / 2);
      // Only trees block the view — water is something you swim through.
      if (isTree(col, row)) {
        // Back off one step, and never crowd closer than a quarter of the way.
        return Math.max(0.25, (i - 1) / steps - 0.04);
      }
    }
    return 1;
  }

  function updateCamera() {
    const elev = -player.pitch;                  // positive = looking down at you
    const horiz = Math.cos(elev) * CAM_DIST;
    const lift = Math.sin(elev) * CAM_DIST;

    // Track the trainer up trees and down into the water.
    const targetY = CAM_TARGET_Y + player.y;

    const wantX = player.x + Math.sin(player.yaw) * horiz;
    const wantZ = player.z + Math.cos(player.yaw) * horiz;
    const k = cameraReach(wantX, wantZ);

    camera.position.set(
      player.x + Math.sin(player.yaw) * horiz * k,
      // Stay above the water surface so the view doesn't go under the pond.
      Math.max(WATER_Y + 0.6, targetY + lift * k),
      player.z + Math.cos(player.yaw) * horiz * k
    );
    camera.lookAt(player.x, targetY, player.z);
  }

  // Which trunk, if any, is within reach in front of the trainer.
  function treeInFront() {
    const reach = 1.15;
    // Probe the tile just ahead of where the body is pointing.
    const ax = player.x + Math.sin(player.facing) * reach;
    const az = player.z + Math.cos(player.facing) * reach;
    const col = Math.floor(ax / TILE + COLS / 2);
    const row = Math.floor(az / TILE + ROWS / 2);
    return isTree(col, row) ? { col, row } : null;
  }

  function startClimb(t) {
    climb = t;
    swimming = false;
    airborne = false;
    player.vy = 0;
    // Hug the face of the trunk rather than standing inside it.
    const cx = worldX(t.col);
    const cz = worldZ(t.row);
    const dx = player.x - cx;
    const dz = player.z - cz;
    const len = Math.hypot(dx, dz) || 1;
    const hold = TILE / 2 + 0.15;
    player.x = cx + (dx / len) * hold;
    player.z = cz + (dz / len) * hold;
    player.facing = Math.atan2(cx - player.x, cz - player.z);   // face the trunk
    toast('Climbing — W up, S down, Space to leap off');
  }

  function stopClimb() {
    climb = null;
    player.y = 0;
  }

  function update(dt) {
    let forward = 0;
    let strafe = 0;
    let moving = false;

    // Input is ignored outside exploration, but the camera still gets placed
    // so the world keeps rendering behind the overlay.
    if (mode !== 'explore') {
      updateCamera();
      return;
    }

    if (keys.KeyW || keys.ArrowUp) forward += 1;
    if (keys.KeyS || keys.ArrowDown) forward -= 1;
    if (keys.KeyD || keys.ArrowRight) strafe += 1;
    if (keys.KeyA || keys.ArrowLeft) strafe -= 1;

    const running = !!(keys.ShiftLeft || keys.ShiftRight);
    const L = trainer.limbs;

    // ------------------------------------------------------------- climbing
    if (climb) {
      // Space leaps off the trunk — you keep your height and fall from it.
      if (tapped('Space')) {
        const away = player.facing + Math.PI;
        player.x += Math.sin(away) * 0.4;
        player.z += Math.cos(away) * 0.4;
        player.facing = away;
        climb = null;              // note: not stopClimb(), which would zero y
        airborne = true;
        player.vy = 2.2;
      } else {
        if (forward > 0) { player.y += CLIMB_SPEED * dt; moving = true; }
        if (forward < 0) { player.y -= CLIMB_SPEED * dt; moving = true; }
        player.y = Math.min(CLIMB_MAX, player.y);

        // Climbing back down to the ground lets go automatically.
        if (player.y <= 0) { stopClimb(); }
        else {
          if (moving) walkPhase += dt * 6;
          const c = Math.sin(walkPhase);
          // Opposite limbs reach up together, like a real climb.
          L.armL.upper.rotation.x = -2.35 + c * 0.5;
          L.armR.upper.rotation.x = -2.35 - c * 0.5;
          L.armL.fore.rotation.x = -0.5;
          L.armR.fore.rotation.x = -0.5;
          L.legL.thigh.rotation.x = -0.55 - c * 0.35;
          L.legR.thigh.rotation.x = -0.55 + c * 0.35;
          L.legL.shin.rotation.x = 0.7 + c * 0.3;
          L.legR.shin.rotation.x = 0.7 - c * 0.3;

          trainer.group.position.set(player.x, player.y, player.z);
          trainer.group.rotation.y = player.facing;
          updateCamera();
          return;
        }
      }
    }

    // ------------------------------------------------- walking and swimming
    swimming = waterAt(player.x, player.z);

    if (forward || strafe) {
      const len = Math.hypot(forward, strafe);
      forward /= len;
      strafe /= len;

      const speed = (swimming ? SWIM_SPEED : (running ? RUN : WALK)) * dt;
      const sin = Math.sin(player.yaw);
      const cos = Math.cos(player.yaw);

      // -Z is forward in three.js, hence the negated forward terms. Movement
      // stays relative to the camera, which is what third person expects.
      const dx = (-forward * sin + strafe * cos) * speed;
      const dz = (-forward * cos - strafe * sin) * speed;

      const beforeX = player.x;
      const beforeZ = player.z;
      // Trees stop the trainer; water does not.
      if (canStand(player.x + dx, player.z, RADIUS, blocksTrainer)) player.x += dx;
      if (canStand(player.x, player.z + dz, RADIUS, blocksTrainer)) player.z += dz;

      const movedX = player.x - beforeX;
      const movedZ = player.z - beforeZ;
      moving = Math.hypot(movedX, movedZ) > 1e-5;

      if (moving) {
        // Turn to face where we're actually going, taking the short way round.
        const want = Math.atan2(movedX, movedZ);
        let diff = want - player.facing;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        player.facing += diff * Math.min(1, dt * 14);
      }

      // Pushing forwards into a trunk and getting nowhere starts a climb.
      // Requires forward specifically, so sliding sideways past a tree
      // doesn't grab it.
      if (!swimming && !moving && forward > 0) {
        const t = treeInFront();
        if (t) startClimb(t);
      }
    }

    swimming = waterAt(player.x, player.z);

    // Whatever surface is under us right now — the water line over the pond,
    // the ground everywhere else.
    const floorY = swimming ? SWIM_Y : 0;

    if (airborne) {
      player.vy -= GRAVITY * dt;
      player.y += player.vy * dt;
      if (player.y <= floorY) {       // landed
        player.y = floorY;
        player.vy = 0;
        airborne = false;
      }
    } else {
      // Jump. Not from the water — you've nothing to push off.
      if (tapped('Space') && !swimming) {
        airborne = true;
        player.vy = JUMP_SPEED;
      } else {
        // Ease between standing height and floating in the water.
        player.y += (floorY - player.y) * Math.min(1, dt * 6);
      }
    }

    if (swimming && !airborne) {
      // Breaststroke: arms sweep out and back, legs kick in opposition.
      swimPhase += dt * (moving ? 6.5 : 3.0);
      const s = Math.sin(swimPhase);
      L.armL.upper.rotation.x = -1.5 + s * 0.9;
      L.armR.upper.rotation.x = -1.5 + s * 0.9;
      L.armL.upper.rotation.z = 0.75;
      L.armR.upper.rotation.z = -0.75;
      L.armL.fore.rotation.x = -0.7 - Math.max(0, s) * 0.5;
      L.armR.fore.rotation.x = -0.7 - Math.max(0, s) * 0.5;
      L.legL.thigh.rotation.x = -0.25 + s * 0.45;
      L.legR.thigh.rotation.x = -0.25 - s * 0.45;
      L.legL.shin.rotation.x = 0.35 + Math.max(0, s) * 0.5;
      L.legR.shin.rotation.x = 0.35 + Math.max(0, -s) * 0.5;

      trainer.group.position.set(player.x, player.y + Math.sin(swimPhase * 0.5) * 0.04, player.z);
      trainer.group.rotation.y = player.facing;
      updateCamera();
      return;
    }

    // Reset the roll the swim stroke applied.
    L.armL.upper.rotation.z = 0;
    L.armR.upper.rotation.z = 0;

    if (airborne) {
      // Tuck on the way up, reach for the ground on the way down.
      const rising = player.vy > 0;
      L.armL.upper.rotation.x = rising ? -1.9 : -0.9;
      L.armR.upper.rotation.x = rising ? -1.9 : -0.9;
      L.armL.fore.rotation.x = -0.5;
      L.armR.fore.rotation.x = -0.5;
      L.legL.thigh.rotation.x = rising ? -0.7 : -0.15;
      L.legR.thigh.rotation.x = rising ? -0.35 : 0.25;
      L.legL.shin.rotation.x = rising ? 1.0 : 0.35;
      L.legR.shin.rotation.x = rising ? 0.6 : 0.15;

      trainer.group.position.set(player.x, player.y, player.z);
      trainer.group.rotation.y = player.facing;
      updateCamera();
      return;
    }

    // Walk cycle. Positive rotation.x swings a limb backwards, so knees and
    // elbows bend by rotating their child pivot the same way.
    if (moving) walkPhase += dt * (running ? 13 : 9);
    const amt = moving ? 1 : 0;
    const s = Math.sin(walkPhase);

    // Legs: thighs swing out of phase; each knee folds as its leg travels back.
    L.legL.thigh.rotation.x = s * 0.55 * amt;
    L.legR.thigh.rotation.x = -s * 0.55 * amt;
    L.legL.shin.rotation.x = Math.max(0, Math.sin(walkPhase + 0.9)) * 0.85 * amt;
    L.legR.shin.rotation.x = Math.max(0, Math.sin(walkPhase + 0.9 + Math.PI)) * 0.85 * amt;

    // Arms counter-swing, and keep a slight elbow bend even when standing.
    L.armL.upper.rotation.x = -s * 0.42 * amt;
    L.armR.upper.rotation.x = s * 0.42 * amt;
    L.armL.fore.rotation.x = -(0.18 + Math.max(0, s) * 0.42 * amt);
    L.armR.fore.rotation.x = -(0.18 + Math.max(0, -s) * 0.42 * amt);

    trainer.group.position.set(
      player.x,
      player.y + (moving ? Math.abs(Math.sin(walkPhase)) * 0.045 : 0),
      player.z
    );
    trainer.group.rotation.y = player.facing;

    updateCamera();
  }

  function rippleWater(time) {
    for (const w of waters) {
      const pos = w.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        pos.setZ(i, Math.sin(x * 1.6 + time * 1.8) * 0.06 + Math.cos(y * 1.9 + time * 1.3) * 0.06);
      }
      pos.needsUpdate = true;
      w.geometry.computeVertexNormals();
    }
  }

  // -------------------------------------------------------------- main loop
  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05); // clamp after tab-out
    const time = clock.elapsedTime;
    update(dt);
    // Everything holds still during a battle.
    if (mode === 'explore') {
      updateWilds(dt, time);
      updateBuddy(dt, time);
      updatePickups(dt, time);
      checkEncounters();
    }
    rippleWater(time);
    renderer.render(scene, camera);
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  spawnWilds(14);
  updateBag();   // size the pack for your starting balls
  for (let i = 0; i < 6; i++) spawnPickup();   // seed the map with balls

  document.getElementById('loading').style.display = 'none';
  animate();
})();

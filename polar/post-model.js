// Browser adaptation of 凌霄's particle geometry in《粉色圣诞树代码》.
// Source: https://www.douyin.com/article/7712465091505306746
(() => {
  "use strict";

  const HEIGHT = 420;
  const RADIUS = 172;
  const TURNS = 5.4;
  const TIERS = 7;
  const STRANDS = 3;
  const SAMPLES = 640;
  const VORTEX = 0.45;
  const VORTEX_DURATION = 1.75;
  const TAU = 2 * Math.PI;
  const CANOPY_SEED_COUNT = 400000;
  const SIDE_SHOOT_SEED_COUNT = 120000;
  const CURRENT_SEED_COUNT = CANOPY_SEED_COUNT + SIDE_SHOOT_SEED_COUNT;
  // Ten nearby filaments of each sampled current. The first is its original
  // centerline. Different radial, vertical and onset offsets keep them apart.
  const CURRENT_VARIANTS = Object.freeze(Array.from({length: 10}, (_, i) => {
    const phi = i * 2.399963229728653;
    const spread = Math.sqrt(i / 9);
    return Object.freeze({
      angle: .043 * spread * Math.cos(phi),
      radial: 1 + .013 * spread * Math.sin(phi),
      lift: 1.9 * spread * Math.sin(phi * 1.4),
      delay: .055 * spread * (.5 + .5 * Math.cos(phi * 1.8))
    });
  }));
  const BOUGH_VARIANTS = Object.freeze(CURRENT_VARIANTS.map(v => Object.freeze({
    angle: v.angle * .24, radial: 1 + (v.radial - 1) * .24, lift: v.lift * .24, delay: v.delay
  })));
  const INNER_COUNT = CURRENT_SEED_COUNT * CURRENT_VARIANTS.length;
  // GPU and software renderer share this packed vertex layout:
  // radius, angle, height, size, red, green, blue, first appearance, travel time.
  const CURRENT_STRIDE = 9;
  const pale = [[247, 252, 255], [204, 239, 255], [170, 219, 255], [137, 195, 251]];
  const current = [[83, 148, 211], [119, 190, 241], [169, 222, 252], [225, 245, 255]];
  const needles = [[62, 112, 151], [88, 152, 191], [126, 188, 219], [175, 218, 236], [221, 242, 251]];
  const ground = [[180, 222, 251], [135, 195, 240], [98, 163, 220], [71, 130, 190], [51, 101, 164]];

  function leakScale(time, height) {
    const fade = Math.max(0, Math.min(1, (time - 3.5) / 1.1));
    const wave = .5 + .5 * Math.sin((time - 3.5) * 1.45 - height * .065);
    return 1 + .12 * fade * fade * (3 - 2 * fade) * wave * wave;
  }

  function makeBoughSampler(seed) {
    // Foliage has its own random sequence so adjusting a twig cannot move the snow or sky.
    let state = (seed ^ 0x9e3779b9) >>> 0;
    const random = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
    const branches = [];
    const shellRadius = h => RADIUS * (1 - h) ** 1.05 * (1 + .14 * Math.sin(h * TURNS * TIERS * .9));
    // Work in each limb's radial/tangential frame. The local axes are measured
    // in the same units, so needles retain their actual length on every side.
    function spine(branch, u) {
      return {
        x: branch.start + branch.length * u,
        z: branch.sweep * u * u,
        y: branch.root - branch.drop * (.28 * u + .72 * u * u)
      };
    }
    for (let tier = 0; tier < 8; tier++) {
      const level = .145 + tier * .115;
      const count = 22 - 2 * tier;
      const turn = tier * 2.399963 + random() * .22;
      for (let j = 0; j < count; j++) {
        const bearing = turn + (j + .46 * (random() - .5)) * TAU / count;
        const drop = (.082 - .0068 * tier) * (.78 + .34 * random());
        const crossingHeight = level - drop * .69;
        const gap = TAU / STRANDS;
        const delta = (bearing - crossingHeight * TURNS * TAU) / gap - .5;
        const root = level + (delta - Math.round(delta)) * gap / (TURNS * TAU) + (random() - .5) * .008;
        const start = shellRadius(root) * (.66 + .05 * random());
        const tip = shellRadius(root - drop) * (1.045 + .078 * random());
        const length = Math.max(3, tip - start);
        const branch = {root: root * HEIGHT, drop: drop * HEIGHT, bearing, start, length,
          sweep: length * (random() - .5) * .26, shoots: []};
        const shootCount = 32 + Math.floor(7 * random());
        for (let k = 0; k < shootCount; k++) {
          const u = .04 + .93 * (k + .15 + .65 * random()) / shootCount;
          const side = k % 2 ? 1 : -1;
          const taper = Math.sqrt(1 - u);
          const shootLength = length * (.035 + .19 * taper) * (.70 + .54 * random());
          const swivel = .64 + random() * .58;
          const dx = shootLength * Math.cos(swivel);
          const dz = side * shootLength * Math.sin(swivel);
          const dy = shootLength * (random() - .46) * .63;
          const base = spine(branch, u);
          // Stagger needles around the twig rather than expanding a flat fan.
          const pins = [];
          const pinCount = 12 + Math.floor(random() * 7);
          const roll = random() * TAU;
          for (let n = 0; n < pinCount; n++) {
            const at = (.45 + n + random() * .36) / pinCount;
            const a = roll + n * 2.399963 + (random() - .5) * .42;
            const pinLength = (.9 + 3.3 * Math.sqrt(1 - root)) * (.52 + random() * .66) *
              (1 - .40 * at) * (.63 + .37 * taper);
            const forward = .48 + .22 * random();
            const lateral = Math.sqrt(1 - forward * forward) * Math.cos(a);
            pins.push({at,
              x: pinLength * (forward * Math.cos(swivel) - lateral * side * Math.sin(swivel)),
              z: pinLength * (forward * side * Math.sin(swivel) + lateral * Math.cos(swivel)),
              y: pinLength * Math.sqrt(1 - forward * forward) * Math.sin(a),
              frost: random()});
          }
          branch.shoots.push({base, dx, dz, dy, u, pins});
        }
        for (let copy = 0; copy < Math.ceil(3 * (1 - level)) + 1; copy++) branches.push(branch);
      }
    }

    return function sampleBough() {
      const branch = branches[Math.floor(random() * branches.length)];
      let x, z, y, frost = 0;
      if (random() < .05) {
        ({x, z, y} = spine(branch, random()));
      } else {
        const shoot = branch.shoots[Math.floor(random() * branch.shoots.length)];
        const pin = shoot.pins[Math.floor(random() * shoot.pins.length)];
        const onPin = random() < .89;
        const at = onPin ? pin.at : random();
        const along = onPin ? random() : 0;
        x = shoot.base.x + shoot.dx * at + pin.x * along;
        z = shoot.base.z + shoot.dz * at + pin.z * along;
        y = shoot.base.y + shoot.dy * at + pin.y * along;
        frost = .17 * shoot.u + .14 * at + .27 * pin.frost + .46 * along;
      }
      const h = Math.max(.007, Math.min(.993, y / HEIGHT));
      const angle = branch.bearing + Math.atan2(z, x);
      const shell = 1 + .14 * Math.sin(h * TURNS * TIERS * .9);
      const relativeRadius = Math.hypot(x, z) / (RADIUS * (1 - h) ** 1.05 * shell);
      // Ease the longest ends back toward the ribbon without clipping needles
      // to a common boundary where they would appear fused in the silhouette.
      const outside = Math.max(0, relativeRadius - 1.015);
      const radius = shell * (relativeRadius - outside + .19 * outside / (.19 + outside));
      const color = needles[frost > .87 ? 4 : frost > .68 ? 3 : frost > .47 ? 2 : frost > .30 ? 1 : 0];
      return {h, angle, radius, color, size: .42 + .28 * random() ** 1.8};
    };
  }

  function build(seed = 0x4e6f656c) {
    let state = seed >>> 0;
    function random() {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    }
    const between = (low, high) => low + (high - low) * random();
    const pick = values => values[Math.floor(random() * values.length)];
    function shade(palette, weights, offset = 0) {
      let sample = random();
      for (let i = 0; i < weights.length - 1; ++i) {
        sample -= weights[i];
        if (sample < 0) return palette[offset + i];
      }
      return palette[offset + weights.length - 1];
    }
    const outerWeights = [0.42, 0.34, 0.24];
    const innerWeights = [0.4, 0.36, 0.24];
    const dustWeights = [0.31, 0.42, 0.22, 0.05];
    const floorWeights = [0.3, 0.3, 0.2, 0.12, 0.08];
    const ringWeights = [0.32, 0.3, 0.24, 0.14];
    const points = [];
    function add(radius, angle, y, size, color, appear, duration) {
      points.push({radius, angle, y, size, color, appear, duration, inner: false});
    }
    const profile = h => RADIUS * (1 - h) ** 1.05;

    for (let strand = 0; strand < STRANDS; ++strand) {
      const phase = strand * TAU / STRANDS;
      for (let i = 0; i < SAMPLES; ++i) {
        const h = i / (SAMPLES - 1);
        const radius = profile(h) * (1 + 0.14 * Math.sin(h * TURNS * TIERS * 0.9));
        const angle = phase + h * TURNS * TAU;
        const appear = VORTEX + between(0, 0.55);
        const duration = VORTEX_DURATION * between(0.85, 1.15);
        add(radius, angle, h * HEIGHT, pick([1.3, 1.7, 2.1]),
          shade(pale, outerWeights), appear, duration);
        add(radius * 0.9, angle, h * HEIGHT, pick([1.2, 1.5, 1.9]),
          shade(pale, innerWeights, 1), appear, duration);
      }
    }

    // Curved, narrow streams leave dark gaps between the folds of the inner canopy.
    // A quarter of the interior stars drift between those streams as fine powder.
    const currents = new Float32Array(CURRENT_SEED_COUNT * CURRENT_STRIDE);
    const sizes = [.65, .85, 1.12];
    const streams = Array.from({length: 23}, (_, i) => {
      const phase = i * TAU / 23;
      return {phase, winding: 8.5 + 2.2 * Math.cos(phase * 3)};
    });
    const sampleBough = makeBoughSampler(seed);
    function writeCurrent(row, h, angle, radius, size, color) {
      const offset = row * CURRENT_STRIDE;
      currents[offset] = profile(h) * radius;
      currents[offset + 1] = angle;
      currents[offset + 2] = h * HEIGHT;
      currents[offset + 3] = size;
      currents[offset + 4] = color[0] / 255;
      currents[offset + 5] = color[1] / 255;
      currents[offset + 6] = color[2] / 255;
      currents[offset + 7] = VORTEX + between(0, .7);
      currents[offset + 8] = VORTEX_DURATION * between(.85, 1.2);
    }
    let sceneryState;
    let coreCount = 0;
    let leakSeedStart = CANOPY_SEED_COUNT;
    for (let i = 0; i < CANOPY_SEED_COUNT; ++i) {
      let h = 1 - (1 - random()) ** 0.64;
      const {phase, winding} = streams[i % streams.length];
      let angle = phase + h * winding + .45 * Math.sin(8 * h + phase) + between(-.095, .095);
      let radius = .65 + .115 * Math.sin(4 * h + phase * 5) + between(-.048, .048);
      if (i % 4 === 0) {
        angle = random() * TAU;
        radius = between(.2, .84);
      }
      const bough = i % 5 === 0 ? sampleBough() : null;
      if (bough) ({h, angle, radius} = bough);
      const row = bough ? --leakSeedStart : coreCount++;
      const size = pick(sizes);
      const dustColor = shade(current, dustWeights);
      writeCurrent(row, h, angle, radius, bough ? bough.size : size, bough ? bough.color : dustColor);
      // Continue generating the scenery from its original 40k-edition seed.
      if (i === 39999) sceneryState = state;
    }
    for (let row = CANOPY_SEED_COUNT; row < CURRENT_SEED_COUNT; ++row) {
      const {h, angle, radius, size, color} = sampleBough();
      writeCurrent(row, h, angle, radius, size, color);
    }
    state = sceneryState;
    const floorRadius = RADIUS * 3.6;
    for (let i = 0; i < 2200; ++i) {
      const radius = random() ** 0.45 * floorRadius;
      add(radius, random() * TAU, -2, pick([1.2, 1.6]), shade(ground, floorWeights),
        0.15 + radius / floorRadius * 0.65, 1);
    }
    for (let ring = 0; ring < 16; ++ring) {
      const radius = RADIUS * (0.55 + ring * 0.21);
      const count = 110 + 34 * ring;
      const appear = 0.18 + radius / floorRadius * 0.7;
      for (let i = 0; i < count; ++i) {
        add(radius + between(-1.5, 1.5), i / count * TAU + ring * 0.42, -2,
          pick([1.2, 1.6]), shade(ground, ringWeights), appear + between(-0.06, 0.06), 1.15);
      }
    }

    // A ten-vertex outline and uniform samples across its ten equal-area center triangles.
    const corners = Array.from({length: 10}, (_, i) => {
      const angle = Math.PI / 2 + i * Math.PI / 5;
      const radius = i % 2 ? 0.42 : 1;
      return {x: Math.cos(angle) * radius, y: Math.sin(angle) * radius};
    });
    const star = [];
    for (let i = 0; i < corners.length; ++i) {
      const a = corners[i];
      const b = corners[(i + 1) % corners.length];
      for (let j = 0; j < 9; ++j) {
        star.push({x: a.x + (b.x - a.x) * j / 9, y: a.y + (b.y - a.y) * j / 9});
      }
    }
    for (let i = 0; i < 260; ++i) {
      const sector = Math.floor(random() * corners.length);
      const a = corners[sector];
      const b = corners[(sector + 1) % corners.length];
      const distance = Math.sqrt(random());
      const along = random();
      star.push({x: distance * (a.x + (b.x - a.x) * along),
        y: distance * (a.y + (b.y - a.y) * along)});
    }
    const sky = Array.from({length: 210}, () => {
      const bright = random() < 0.14;
      return {x: random(), y: random() * 0.92, size: bright ? pick([2, 3]) : pick([1, 1, 2]),
        alpha: (bright ? between(180, 255) : between(60, 190)) / 255};
    });
    return {points, currents, leakSeedStart, star, sky};
  }

  window.WishPostModel = Object.freeze({
    build, leakScale, HEIGHT, RADIUS, INNER_COUNT, CURRENT_SEED_COUNT, CURRENT_VARIANTS, BOUGH_VARIANTS,
    CURRENT_STRIDE, VORTEX, VORTEX_DURATION, METEOR: 2.3, IMPACT: 3.5,
    TIP_HEIGHT: HEIGHT + 24, PULSE_SPEED: 620, PULSE_WIDTH: 68, WAVE_DURATION: 1.25, FLASH_DURATION: 0.32
  });
})();

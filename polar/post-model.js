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
  const SIDE_SHOOT_SEED_COUNT = 80000;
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
  const INNER_COUNT = CURRENT_SEED_COUNT * CURRENT_VARIANTS.length;
  // GPU and software renderer share this packed vertex layout:
  // radius, angle, height, size, red, green, blue, first appearance, travel time.
  const CURRENT_STRIDE = 9;
  const pale = [[247, 252, 255], [204, 239, 255], [170, 219, 255], [137, 195, 251]];
  const current = [[83, 148, 211], [119, 190, 241], [169, 222, 252], [225, 245, 255]];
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
    for (let tier = 0; tier < 8; tier++) {
      const level = .16 + tier * .115;
      const count = Math.round(14 - 1.25 * tier);
      const turn = tier * 2.399963 + random() * .22;
      for (let j = 0; j < count; j++) {
        const bearing = turn + (j + .18 * (random() - .5)) * TAU / count;
        const drop = (.105 - tier * .0083) * (.92 + .18 * random());
        const reach = .48 + .08 * random();
        const sweep = (random() - .5) * .28;
        const crossing = (1 - .61) / reach;
        const crossingHeight = level - drop * (.30 * crossing + .70 * crossing ** 2);
        // Nudge the branch vertically so its spine emerges between two turns of the ribbon.
        const gap = TAU / STRANDS;
        const delta = (bearing + sweep * crossing ** 2 - crossingHeight * TURNS * TAU) / gap - .5;
        const root = level + (delta - Math.round(delta)) * gap / (TURNS * TAU);
        const branch = {root, drop, reach, sweep, bearing, width: .78 * TAU / count};
        // Longer lower branches contain more needles.
        for (let copy = 0; copy < Math.ceil(3 * (1 - level)) + 1; copy++) branches.push(branch);
      }
    }

    return function sampleBough(interleaved = false) {
      const branch = branches[Math.floor(random() * branches.length)];
      let distance = random();
      let fan = 0;
      let lift = 0;
      let needleTip = 0;
      // The central stem carries ten paired side shoots. Each side shoot carries
      // smaller, paired needles; all three scales meet at exactly the same attachment point.
      if (interleaved || random() > .12) {
        // A second rank attaches halfway between the first rank's joints.
        // Its shorter, wider sprays fill the sides while keeping the bough tip clear.
        const joint = (interleaved ? .025 : .075) + Math.floor(random() * 10) * .10;
        const side = random() < .5 ? -1 : 1;
        const reach = interleaved ? .24 : .29;
        const length = Math.min(1 - joint, reach * (1 - joint) + .055);
        const taper = Math.sqrt(1 - joint);
        let along = random();
        if (random() > .23) {
          along = (.4 + Math.floor(random() * 7)) / 7.7;
          needleTip = random();
          const sideOfShoot = random() < .5 ? -1 : 1;
          const needle = needleTip * (1 - .57 * along) * taper;
          along += needle * .15;
          fan = sideOfShoot * branch.width * needle * .17;
          lift = (.01 + .032 * (1 - branch.root)) * needle *
            (sideOfShoot > 0 ? 1 : -.68);
        }
        distance = joint + length * along;
        fan += side * branch.width * (interleaved ? .66 : .53) * taper * along;
        lift += branch.drop * taper * (.24 * Math.sin(Math.PI * along) + .19 * side * along);
        if (interleaved) lift -= .14 * branch.drop * taper * along;
      }
      const h = Math.max(.01, Math.min(.995, branch.root -
        branch.drop * (.30 * distance + .70 * distance ** 2) + lift + (random() - .5) * .0022));
      const angle = branch.bearing + branch.sweep * distance ** 2 + fan + (random() - .5) * .008;
      const shell = 1 + .14 * Math.sin(h * TURNS * TIERS * .9);
      const radius = shell * (.61 + branch.reach * distance + (random() - .5) * .008);
      const frost = .62 * distance + .28 * needleTip + .22 * random();
      return {h, angle, radius, color: current[frost > .84 ? 3 : frost > .57 ? 2 : frost > .33 ? 1 : 0]};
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
      writeCurrent(row, h, angle, radius, size, bough ? bough.color : dustColor);
      // Continue generating the scenery from its original 40k-edition seed.
      if (i === 39999) sceneryState = state;
    }
    for (let row = CANOPY_SEED_COUNT; row < CURRENT_SEED_COUNT; ++row) {
      const {h, angle, radius, color} = sampleBough(true);
      writeCurrent(row, h, angle, radius, pick(sizes), color);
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
    build, leakScale, HEIGHT, RADIUS, INNER_COUNT, CURRENT_SEED_COUNT, CURRENT_VARIANTS,
    CURRENT_STRIDE, VORTEX, VORTEX_DURATION, METEOR: 2.3, IMPACT: 3.5,
    TIP_HEIGHT: HEIGHT + 24, PULSE_SPEED: 620, PULSE_WIDTH: 68, WAVE_DURATION: 1.25, FLASH_DURATION: 0.32
  });
})();

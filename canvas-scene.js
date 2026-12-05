/* Canvas fallback for the cosmic Christmas tree. */
(() => {
  'use strict';

  const TAU = Math.PI * 2;
  const CAMERA = 7.5;
  const PITCH = .12;
  const PITCH_C = Math.cos(PITCH);
  const PITCH_S = Math.sin(PITCH);
  const PALETTE = ['#cdeef6', '#60d6e5', '#368fbc', '#ffce7e', '#df9d4c', '#ffe5a8', '#a7d9eb', '#fffdfa'];
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => {
    const u = clamp((x - a) / (b - a));
    return u * u * (3 - 2 * u);
  };

  function randomSource(seed) {
    let state = seed >>> 0;
    return () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  function makeSprite(color) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 48;
    const ctx = canvas.getContext('2d');
    const glow = ctx.createRadialGradient(24, 24, 0, 24, 24, 24);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(.11, color);
    glow.addColorStop(.34, color + 'a8');
    glow.addColorStop(1, color + '00');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 48, 48);
    return canvas;
  }

  function insidePolygon(x, y, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i];
      const b = poly[j];
      if ((a.y > y) !== (b.y > y) &&
          x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside;
    }
    return inside;
  }

  function makeParticles(compact) {
    const random = randomSource(0xc051c2026);
    const range = (a, b) => a + (b - a) * random();
    const tree = [];
    const ribbon = [];
    const streams = [];
    const baubles = [];
    const chains = [];
    const star = [];
    const sky = [];
    const motes = [];

    const addTree = (x, y, z, height, edge = false) => {
      const r = random();
      const tint = edge && r < .16 ? 0 : r < .31 ? 1 : r < .58 ? 2 :
        r < .78 ? 3 : r < .92 ? 4 : 5;
      tree.push({ x, y, z, height, tint, seed: random(), phase: range(0, TAU),
        size: edge && random() < .10 ? range(1.8, 3.0) : range(.7, 1.8),
        flare: random() < (edge ? .055 : .012) });
    };

    // Fine particles fill seven scalloped, overlapping branch skirts.
    const subLayers = compact ? 3 : 4;
    const branches = compact ? 11 : 16;
    const leaves = compact ? 15 : 23;
    for (let tier = 0; tier < 7; tier++) {
      for (let sub = 0; sub < subLayers; sub++) {
        const f = (tier + (sub + .24) / subLayers) / 7;
        const y0 = -1.84 + f * 3.63;
        const cone = 1.77 * Math.pow(1 - f, .85) + .03;
        const skirt = 1.04 - .22 * sub / subLayers;
        for (let branch = 0; branch < branches; branch++) {
          const branchAngle = branch / branches * TAU + tier * 2.399 + sub * .13;
          for (let leaf = 0; leaf < leaves; leaf++) {
            const along = Math.pow(random(), .54);
            const angle = branchAngle + range(-.13, .13) + along * .12;
            const radius = cone * skirt * along * range(.92, 1.09);
            addTree(Math.cos(angle) * radius,
              y0 - along * .16 + range(-.05, .05),
              Math.sin(angle) * radius, f, along > .78);
          }
        }
      }
      for (let i = 0, n = compact ? 95 : 185; i < n; i++) {
        const f = (tier + .07 + random() * .16) / 7;
        const a = range(0, TAU);
        const r = (1.77 * Math.pow(1 - f, .85) + .03) * range(.85, 1.08);
        addTree(Math.cos(a) * r, -1.84 + f * 3.63 - .07,
          Math.sin(a) * r, f, true);
      }
    }
    for (let i = 0, n = compact ? 650 : 1450; i < n; i++) {
      const f = random();
      const a = range(0, TAU);
      const r = (1.67 * Math.pow(1 - f, .88) + .025) * Math.sqrt(random());
      addTree(Math.cos(a) * r, -1.84 + f * 3.64,
        Math.sin(a) * r, f, false);
    }

    // Five luminous spirals lace the branch tiers.
    for (let strand = 0; strand < 5; strand++) {
      for (let i = 0, n = compact ? 190 : 390; i < n; i++) {
        const f = (i + random() * .8) / n;
        const angle = f * TAU * 5.5 + strand * TAU / 5;
        const scallop = 1 + .12 * Math.sin(f * 5.5 * 7 * .95);
        const r = (1.73 * Math.pow(1 - f, .85) + .035) * scallop;
        ribbon.push({ x: Math.cos(angle) * (r + range(-.045, .045)),
          y: -1.86 + f * 3.73 + range(-.05, .05),
          z: Math.sin(angle) * (r + range(-.045, .045)),
          height: f, seed: random(), phase: range(0, TAU),
          size: range(.9, 2.3), tint: strand % 3 === 0 ? 3 : strand % 2 ? 6 : 1,
          flare: random() < .035 });
      }
    }

    // Twenty-eight separate lanes make the gathering look like light rivers.
    const laneCount = compact ? 20 : 28;
    const laneDots = compact ? 45 : 73;
    for (let lane = 0; lane < laneCount; lane++) {
      for (let i = 0; i < laneDots; i++) {
        const u = (i + random() * .8) / laneDots;
        streams.push({ lane, u, seed: random(), phase: range(0, TAU),
          ox: range(-5.0, 5.0), oy: range(-2.8, 3.0), oz: range(-2.5, 2.5),
          size: range(.7, 2.1), tint: lane % 4 === 0 ? 3 : lane % 7 === 0 ? 5 :
            lane % 2 ? 1 : 2, flare: random() < .015 });
      }
    }

    // Warm gold beads sit on the outer edge of each tier, joined by broken chains.
    for (let tier = 0; tier < 7; tier++) {
      const f = (tier + .11) / 7;
      const y = -1.84 + f * 3.63 - .08;
      const r = (1.77 * Math.pow(1 - f, .85) + .03) * .98;
      const beads = compact ? 7 : 11;
      for (let i = 0; i < beads; i++) {
        const a = i / beads * TAU + tier * .47 + range(-.08, .08);
        baubles.push({ x: Math.cos(a) * r, y: y + range(-.04, .04),
          z: Math.sin(a) * r, size: range(2.5, 4.6),
          seed: random(), phase: range(0, TAU) });
      }
      for (let i = 0, n = compact ? 95 : 185; i < n; i++) {
        const u = i / n;
        if ((u * beads) % 1 > .68) continue;
        const a = u * TAU + tier * .47;
        chains.push({ x: Math.cos(a) * r, y: y + .035 * Math.sin(a * 3 + tier),
          z: Math.sin(a) * r, seed: random(), phase: range(0, TAU),
          size: range(.7, 1.4) });
      }
    }

    const outline = [];
    for (let i = 0; i < 10; i++) {
      const angle = -Math.PI / 2 + i * Math.PI / 5;
      const r = i % 2 ? .44 : 1;
      outline.push({ x: Math.cos(angle) * r, y: Math.sin(angle) * r });
    }
    for (let i = 0; i < 10; i++) {
      const a = outline[i];
      const b = outline[(i + 1) % 10];
      for (let j = 0; j < 18; j++) {
        const u = j / 18;
        star.push({ x: mix(a.x, b.x, u), y: mix(a.y, b.y, u),
          seed: random(), size: range(1.0, 2.4), tint: random() < .76 ? 7 : 5 });
      }
    }
    while (star.length < (compact ? 270 : 390)) {
      const x = range(-1, 1);
      const y = range(-1, 1);
      if (insidePolygon(x, y, outline)) star.push({ x, y, seed: random(),
        size: range(.7, 1.9), tint: random() < .8 ? 7 : 5 });
    }

    for (let i = 0, n = compact ? 240 : 430; i < n; i++) {
      const bright = random() < .055;
      sky.push({ x: random(), y: random(), size: bright ? range(1.2, 2.2) : range(.45, 1.05),
        alpha: bright ? range(.45, .82) : range(.12, .46),
        phase: range(0, TAU) });
    }
    for (let i = 0, n = compact ? 100 : 210; i < n; i++) {
      motes.push({ x: random(), y: random(), size: range(.5, 1.4),
        alpha: range(.08, .27), phase: range(0, TAU), speed: range(.001, .006) });
    }
    return { tree, ribbon, streams, baubles, chains, star, sky, motes, laneCount };
  }

  class CanvasParticleScene {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas?.getContext('2d', { alpha: false });
      this.available = Boolean(this.ctx);
      this.started = false;
      this.reducedMotion = false;
      this.time = 0;
      this.rotation = 0;
      this.rotationCos = 1;
      this.rotationSin = 0;
      this.startAt = 0;
      this.lastPaint = 0;
      this.width = 1;
      this.height = 1;
      this.dpr = 1;
      this.baseScale = 1;
      this.scale = 1;
      this.scratch = { x: 0, y: 0, scale: 1, front: false, visible: false };
      this.streamScratch = { x: 0, y: 0, z: 0 };
      if (!this.available) return;
      this.parts = makeParticles(window.innerWidth < 650 || window.innerHeight < 540);
      this.sprites = PALETTE.map(makeSprite);
      this.resize(canvas.clientWidth || window.innerWidth,
        canvas.clientHeight || window.innerHeight, window.devicePixelRatio || 1);
    }

    setReducedMotion(value) {
      this.reducedMotion = Boolean(value);
      this.lastPaint = 0;
    }

    resize(width, height, dpr = 1) {
      this.width = Math.max(1, width);
      this.height = Math.max(1, height);
      this.dpr = clamp(dpr, 1, 1.5);
      this.baseScale = Math.min(this.height * .13, this.width * .17);
      this.scale = this.baseScale;
      this.lastPaint = 0;
      if (!this.available) return;
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const back = document.createElement('canvas');
      const subject = document.createElement('canvas');
      const reflection = document.createElement('canvas');
      back.width = subject.width = reflection.width = this.canvas.width;
      back.height = subject.height = reflection.height = this.canvas.height;
      const bg = back.getContext('2d');
      bg.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      bg.fillStyle = '#000207';
      bg.fillRect(0, 0, this.width, this.height);
      const g = bg.createRadialGradient(this.width * .5, this.height * .36, 0,
        this.width * .5, this.height * .36, this.height * .9);
      g.addColorStop(0, '#050c17');
      g.addColorStop(.6, '#01050d');
      g.addColorStop(1, '#000207');
      bg.fillStyle = g;
      bg.fillRect(0, 0, this.width, this.height);
      this.background = back;
      this.subject = subject;
      this.subjectCtx = subject.getContext('2d');
      this.subjectCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.reflection = reflection;
      this.reflectionCtx = reflection.getContext('2d');
      this.reflectionCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    start(nowMs) {
      this.started = true;
      this.startAt = Number.isFinite(nowMs) ? nowMs : performance.now();
      this.time = this.reducedMotion ? 12 : 0;
      this.rotation = 0;
      this.lastPaint = 0;
    }

    getMetrics() {
      return { time: this.time, progress: this.started ? smooth(4, 9.7, this.time) : 0,
        rotation: this.rotation, centerX: this.width * .5, centerY: this.height * .535,
        scale: this.scale, started: this.started };
    }

    projectInto(x, y, z, out) {
      const cs = this.rotationCos;
      const sn = this.rotationSin;
      const tx = x * cs - z * sn;
      const tz = x * sn + z * cs;
      const viewY = y * PITCH_C - tz * PITCH_S;
      const viewZ = y * PITCH_S + tz * PITCH_C;
      const perspective = CAMERA / Math.max(1.5, CAMERA - viewZ);
      out.x = this.width * .5 + tx * this.scale * perspective;
      out.y = this.height * .535 - viewY * this.scale * perspective;
      out.scale = this.scale * perspective;
      out.front = tz >= 0;
      out.visible = out.x >= -80 && out.x <= this.width + 80 &&
        out.y >= -80 && out.y <= this.height + 80 && viewZ < CAMERA - 1.5;
      return out;
    }

    project(x, y, z) { return this.projectInto(x, y, z, {}); }

    dot(x, y, size, tint, alpha, flare = false) {
      if (alpha <= .004 || x < -25 || y < -25 || x > this.width + 25 || y > this.height + 25) return;
      const ctx = this.ctx;
      ctx.globalAlpha = clamp(alpha);
      if (flare) {
        const r = Math.max(2, size * 3.0);
        ctx.drawImage(this.sprites[tint], x - r, y - r, r * 2, r * 2);
      } else {
        ctx.fillStyle = PALETTE[tint];
        ctx.fillRect(x, y, Math.max(.55, size), Math.max(.55, size));
      }
    }

    drawStars(t) {
      const ctx = this.ctx;
      ctx.fillStyle = '#eaf8ff';
      for (const p of this.parts.sky) {
        const twinkle = .75 + .25 * Math.sin(t * 1.55 + p.phase);
        ctx.globalAlpha = p.alpha * twinkle;
        ctx.fillRect(p.x * this.width, p.y * this.height, p.size, p.size);
      }
      for (const p of this.parts.motes) {
        ctx.globalAlpha = p.alpha * (.8 + .2 * Math.sin(t + p.phase));
        const x = ((p.x + t * p.speed) % 1) * this.width;
        const y = (p.y + .002 * Math.sin(t * .4 + p.phase)) * this.height;
        ctx.fillRect(x, y, p.size, p.size);
      }
      ctx.globalAlpha = 1;
    }

    streamPoint(p, t, lag, out) {
      const now = Math.max(0, t - lag);
      const travel = smooth(1.28 + p.seed * .42, 3.75 + p.u * .56, now);
      const angle = p.lane * TAU / this.parts.laneCount + p.u * TAU * 3.4 + now * 2.15;
      const radius = mix(2.65 * (1 - p.u) + .20, .08 + (1 - p.u) * .56, travel);
      out.x = mix(p.ox + .03 * Math.sin(now * .6 + p.phase), Math.cos(angle) * radius, travel);
      out.y = mix(p.oy + .025 * Math.cos(now * .4 + p.phase), -1.92 + p.u * 3.62, travel);
      out.z = mix(p.oz, Math.sin(angle) * radius, travel);
      return out;
    }

    drawRiverLines(t) {
      const strength = smooth(1.3, 2.05, t) * (1 - smooth(4.35, 6.0, t));
      if (strength <= .005) return;
      const ctx = this.ctx;
      const head = smooth(1.3, 3.9, t);
      const points = Math.max(2, Math.floor(62 * head));
      for (let lane = 0; lane < this.parts.laneCount; lane++) {
        ctx.beginPath();
        let open = false;
        for (let i = 0; i <= points; i++) {
          const u = i / 62;
          const angle = lane * TAU / this.parts.laneCount + u * TAU * 3.4 + t * 2.15;
          const radius = 2.65 * (1 - u) + .20;
          const q = this.projectInto(Math.cos(angle) * radius,
            -1.92 + u * 3.62, Math.sin(angle) * radius, this.scratch);
          if (!q.visible) { open = false; continue; }
          if (open) ctx.lineTo(q.x, q.y);
          else ctx.moveTo(q.x, q.y);
          open = true;
        }
        ctx.strokeStyle = lane % 4 === 0 ? '#ffe0a0' : lane % 2 ? '#7ceaf0' : '#63b7df';
        ctx.lineWidth = lane % 5 === 0 ? 1.1 : .7;
        ctx.globalAlpha = strength * (lane % 4 === 0 ? .22 : .15);
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = 6;
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }

    drawStreams(t) {
      if (t > 6.1) return;
      const ctx = this.ctx;
      this.drawRiverLines(t);
      const energy = smooth(1.25, 1.95, t) * (1 - smooth(4.3, 6.05, t));
      for (const p of this.parts.streams) {
        this.streamPoint(p, t, 0, this.streamScratch);
        const q = this.projectInto(this.streamScratch.x, this.streamScratch.y,
          this.streamScratch.z, this.scratch);
        if (!q.visible) continue;
        const drift = .08 + .05 * Math.sin(t + p.phase);
        const alpha = drift * (1 - smooth(1.3, 2.2, t)) +
          energy * (.48 + .2 * Math.sin(t * 3 + p.phase));
        this.dot(q.x, q.y, p.size * q.scale / this.scale, p.tint,
          alpha, p.flare && energy > .7);
        if (energy > .1 && p.u > .16) {
          this.streamPoint(p, t, .075, this.streamScratch);
          const tail = this.projectInto(this.streamScratch.x, this.streamScratch.y,
            this.streamScratch.z, this.scratch);
          if (tail.visible) this.dot(tail.x, tail.y, p.size * .75,
            p.tint, alpha * .26);
        }
      }
      ctx.globalAlpha = 1;
    }

    drawBeams(t) {
      const alpha = smooth(6.5, 9.5, t) * .10;
      if (alpha <= 0) return;
      const ctx = this.ctx;
      const tip = this.projectInto(0, 2.04, 0, this.scratch);
      const base = this.projectInto(0, -1.9, 0, {});
      ctx.save();
      ctx.globalAlpha = alpha;
      const g = ctx.createLinearGradient(tip.x, tip.y, base.x, base.y);
      g.addColorStop(0, 'rgba(255,244,199,.42)');
      g.addColorStop(.5, 'rgba(105,218,242,.24)');
      g.addColorStop(1, 'rgba(75,166,201,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.lineTo(base.x - this.scale * .82, base.y);
      ctx.lineTo(base.x + this.scale * .82, base.y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    drawTree(t) {
      for (const p of this.parts.tree) {
        const growAt = 4.0 + p.height * 3.55 + p.seed * .32;
        const reveal = smooth(growAt, growAt + .97, t);
        if (reveal <= 0) continue;
        const outward = .79 + .21 * reveal + .045 * Math.sin(Math.PI * reveal);
        const q = this.projectInto(p.x * outward,
          mix(-1.94 + p.height * 2.2, p.y, reveal), p.z * outward, this.scratch);
        if (!q.visible) continue;
        const sparkle = Math.pow(Math.max(0,
          Math.sin(t * (1.5 + p.seed * 2.4) + p.phase)), 17);
        this.dot(q.x, q.y, p.size * q.scale / this.scale, p.tint,
          reveal * (.44 + .17 * Math.sin(t * 1.1 + p.phase) + sparkle * .34),
          p.flare && sparkle > .18);
      }
      this.ctx.globalAlpha = 1;
    }

    drawRibbons(t) {
      for (const p of this.parts.ribbon) {
        const reveal = smooth(4.25 + p.height * 3.6 + p.seed * .16,
          5.05 + p.height * 3.6 + p.seed * .16, t);
        if (reveal <= 0) continue;
        const q = this.projectInto(p.x, p.y, p.z, this.scratch);
        if (!q.visible) continue;
        const sparkle = Math.pow(Math.max(0, Math.sin(t * 2.6 + p.phase)), 14);
        this.dot(q.x, q.y, p.size * q.scale / this.scale, p.tint,
          reveal * (.43 + sparkle * .29), p.flare && sparkle > .22);
      }
      this.ctx.globalAlpha = 1;
    }

    drawOrnaments(t) {
      const ready = smooth(7.95, 9.35, t);
      if (ready <= 0) return;
      for (const p of this.parts.chains) {
        const appear = smooth(8.0 + p.seed * .5, 8.9 + p.seed * .45, t);
        if (appear <= 0) continue;
        const q = this.projectInto(p.x, p.y, p.z, this.scratch);
        if (!q.visible) continue;
        this.dot(q.x, q.y, p.size, 3,
          appear * (.34 + .12 * Math.sin(t * 1.9 + p.phase)));
      }
      for (const p of this.parts.baubles) {
        const appear = smooth(8.2 + p.seed * .42, 9.25 + p.seed * .25, t);
        if (appear <= 0) continue;
        const q = this.projectInto(p.x, p.y, p.z, this.scratch);
        if (!q.visible) continue;
        const pulse = .78 + .22 * Math.sin(t * 1.3 + p.phase);
        this.dot(q.x, q.y, p.size * q.scale / this.scale, 3,
          appear * pulse, true);
        this.dot(q.x, q.y, Math.max(1.1, p.size * .3), 5,
          appear * .7);
      }
      this.ctx.globalAlpha = 1;
    }

    drawTopStar(t) {
      const ignition = smooth(9.22, 9.72, t);
      const beam = smooth(8.75, 9.15, t) * (1 - smooth(9.55, 10.2, t));
      if (ignition <= 0 && beam <= 0) return;
      const ctx = this.ctx;
      const p = this.projectInto(0, 2.04, 0, this.scratch);
      const size = Math.max(13, this.scale * .17);
      if (beam > 0) {
        const g = ctx.createLinearGradient(p.x, -30, p.x, p.y);
        g.addColorStop(0, 'rgba(170,238,255,0)');
        g.addColorStop(.65, 'rgba(190,246,255,.18)');
        g.addColorStop(1, 'rgba(255,241,184,.7)');
        ctx.save();
        ctx.globalAlpha = beam;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(p.x - 13, -20);
        ctx.lineTo(p.x + 13, -20);
        ctx.lineTo(p.x + 2, p.y);
        ctx.lineTo(p.x - 2, p.y);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      if (ignition > 0) {
        for (const dot of this.parts.star) {
          const shimmer = .7 + .3 * Math.sin(t * 2.2 + dot.seed * 8);
          this.dot(p.x + dot.x * size, p.y - dot.y * size,
            dot.size, dot.tint, ignition * shimmer, dot.seed < .035);
        }
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, size * 4.5);
        g.addColorStop(0, 'rgba(255,245,202,.36)');
        g.addColorStop(.42, 'rgba(150,229,255,.1)');
        g.addColorStop(1, 'rgba(150,229,255,0)');
        ctx.globalAlpha = ignition;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, size * 4.5, 0, TAU);
        ctx.fill();
        const burst = smooth(9.35, 9.6, t) * (1 - smooth(10.0, 10.55, t));
        if (burst > 0) {
          const radius = size * (.5 + (t - 9.35) * 3.4);
          ctx.globalAlpha = burst * .5;
          ctx.strokeStyle = '#fff3c7';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, radius, 0, TAU);
          ctx.stroke();
          for (let i = 0; i < 36; i++) {
            const a = i * TAU / 36 + i * 2.399;
            const r = radius * (1 + .3 * Math.sin(i * 21.7));
            this.dot(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r,
              i % 5 ? 1.3 : 2.6, i % 3 ? 5 : 0, burst * .65, i % 7 === 0);
          }
        }
      }
      ctx.globalAlpha = 1;
    }

    drawReflection(main, t) {
      const visible = smooth(4.2, 7.5, t);
      if (visible <= 0) return;
      // A low-pass copy lags behind the tree and leaves a soft water-like memory.
      const memory = this.reflectionCtx;
      memory.globalCompositeOperation = 'destination-out';
      memory.fillStyle = 'rgba(0,0,0,.12)';
      memory.fillRect(0, 0, this.width, this.height);
      memory.globalCompositeOperation = 'source-over';
      memory.globalAlpha = .13;
      memory.drawImage(this.subject, 0, 0, this.width, this.height);
      memory.globalAlpha = 1;
      const water = this.height * .79;
      main.save();
      main.beginPath();
      main.rect(0, water, this.width, this.height - water);
      main.clip();
      main.globalCompositeOperation = 'screen';
      main.globalAlpha = visible * .23;
      main.filter = 'blur(5px)';
      main.translate(0, water * 1.7);
      main.scale(1, -.7);
      main.drawImage(this.reflection, 0, 0, this.width, this.height);
      main.restore();
      main.save();
      main.globalAlpha = visible * .15;
      const g = main.createLinearGradient(0, water, 0, this.height);
      g.addColorStop(0, 'rgba(108,206,238,.23)');
      g.addColorStop(1, 'rgba(32,62,88,0)');
      main.fillStyle = g;
      main.fillRect(0, water, this.width, this.height - water);
      main.restore();
    }

    render(nowMs = performance.now()) {
      if (!this.available) return;
      if (this.lastPaint && (this.reducedMotion || nowMs - this.lastPaint < 30)) return;
      this.lastPaint = nowMs;
      if (this.started) {
        this.time = this.reducedMotion ? 12 : Math.max(0, (nowMs - this.startAt) / 1000);
        this.rotation = this.reducedMotion ? .45 : this.time * .052;
      }
      this.rotationCos = Math.cos(this.rotation);
      this.rotationSin = Math.sin(this.rotation);
      this.scale = this.baseScale * (.89 + .11 * smooth(0, 10.5, this.time));
      const main = this.ctx;
      main.globalCompositeOperation = 'source-over';
      main.globalAlpha = 1;
      main.drawImage(this.background, 0, 0, this.width, this.height);
      this.drawStars(this.time);
      if (!this.started) return;
      const layer = this.subjectCtx;
      layer.clearRect(0, 0, this.width, this.height);
      layer.globalCompositeOperation = 'lighter';
      this.ctx = layer;
      this.drawBeams(this.time);
      this.drawStreams(this.time);
      this.drawTree(this.time);
      this.drawRibbons(this.time);
      this.drawOrnaments(this.time);
      this.drawTopStar(this.time);
      this.ctx = main;
      this.drawReflection(main, this.time);
      main.save();
      main.globalCompositeOperation = 'screen';
      main.drawImage(this.subject, 0, 0, this.width, this.height);
      main.restore();
      main.globalAlpha = 1;
    }

    destroy() { this.available = false; }
  }

  window.CanvasParticleScene = CanvasParticleScene;
})();

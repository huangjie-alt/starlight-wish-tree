/* Canvas fallback for the fixed-camera pink particle Christmas tree. */
(() => {
  'use strict';

  const TAU = Math.PI * 2;
  const CAMERA = 7.5;
  const PITCH = .13;
  const PC = Math.cos(PITCH);
  const PS = Math.sin(PITCH);
  const COLORS = ['#ff6fb5', '#ff8fc8', '#ffacda', '#ffc9e6', '#ffe5f2', '#fff8fc'];
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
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
    glow.addColorStop(.1, color);
    glow.addColorStop(.35, color + 'a0');
    glow.addColorStop(1, color + '00');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 48, 48);
    return canvas;
  }

  function linePath(u, out) {
    const a = u * TAU * 2.35 + .25;
    const r = .42 * (1 - u) + .04;
    out.x = -3.5 * (1 - u) + Math.cos(a) * r;
    out.y = -1.60 + 3.48 * u;
    out.z = Math.sin(a) * r;
    return out;
  }

  function heartPoint(a, scale) {
    const s = Math.sin(a);
    return {
      x: 16 * s * s * s * scale,
      y: (13 * Math.cos(a) - 5 * Math.cos(2 * a) -
        2 * Math.cos(3 * a) - Math.cos(4 * a)) * scale
    };
  }

  function makeParticles(compact) {
    const rand = randomSource(0x51a7c2026);
    const range = (a, b) => a + (b - a) * rand();
    const tree = [], disc = [], ribbon = [], gift = [], heart = [], snow = [], sparks = [];
    const addTree = (x, y, z, core, edge) => {
      const hue = rand();
      const tint = core ? (hue < .7 ? 4 : 5) :
        edge ? (hue < .22 ? 0 : hue < .50 ? 1 : hue < .78 ? 2 :
          hue < .94 ? 3 : 4) :
          (hue < .23 ? 1 : hue < .58 ? 2 : hue < .85 ? 3 : 4);
      const a = range(0, TAU);
      const r = Math.sqrt(rand()) * 1.84;
      tree.push({ x, y, z, h: clamp((y + 1.67) / 3.76),
        sx: Math.cos(a) * r, sz: Math.sin(a) * r,
        tint, core, edge, seed: rand(), phase: range(0, TAU),
        size: core ? range(.65, 1.55) : edge ? range(.85, 2.1) : range(.65, 1.65),
        flare: rand() < (edge ? .045 : .012) });
    };

    // Seven porous, scalloped skirts; the inner flecks are denser and nearly white.
    const branches = compact ? 12 : 18;
    const leaves = compact ? 24 : 40;
    for (let tier = 0; tier < 7; tier++) {
      const y0 = -1.59 + tier * .51;
      const outer = 1.56 * Math.pow(1 - tier / 7.35, .88);
      for (let sub = 0; sub < 2; sub++) {
        for (let branch = 0; branch < branches; branch++) {
          const bearing = branch / branches * TAU + tier * 2.399 + sub * .14;
          for (let leaf = 0; leaf < leaves; leaf++) {
            const along = Math.pow(rand(), .69);
            const a = bearing + range(-.11, .11) + along * .13;
            const r = outer * (.22 + along * .78) * (1 - sub * .12) *
              (1 + .045 * Math.sin(a * branches + tier));
            const y = y0 + (.53 - sub * .11) * Math.pow(1 - along, .78) +
              range(-.045, .045);
            addTree(Math.cos(a) * r, y, Math.sin(a) * r,
              r < outer * .48, along > .8);
          }
        }
      }
      for (let i = 0, n = compact ? 120 : 230; i < n; i++) {
        const a = range(0, TAU), r = outer * range(.84, 1.04);
        addTree(Math.cos(a) * r, y0 + range(-.07, .09),
          Math.sin(a) * r, false, true);
      }
    }
    for (let i = 0, n = compact ? 2000 : 5200; i < n; i++) {
      const tier = Math.floor(rand() * 7);
      const outer = 1.56 * Math.pow(1 - tier / 7.35, .88);
      const a = range(0, TAU), r = outer * Math.sqrt(rand()) * .64;
      addTree(Math.cos(a) * r, -1.59 + tier * .51 + range(.08, .45),
        Math.sin(a) * r, true, false);
    }

    // A line of light breaks into a low, slow-turning dust disc.
    for (let i = 0, n = compact ? 850 : 2200; i < n; i++) {
      const a = range(0, TAU), r = Math.sqrt(rand()) * 2.1;
      disc.push({ r, a, y: -1.77 + range(-.035, .035),
        source: rand(), seed: rand(), size: range(.55, 1.75),
        tint: rand() < .28 ? 3 : rand() < .53 ? 1 : 2,
        flare: rand() < .018 });
    }

    // Three neighboring filaments read as one spiraling ribbon.
    for (let filament = 0; filament < 3; filament++) {
      for (let i = 0, n = compact ? 380 : 930; i < n; i++) {
        const f = (i + rand() * .65) / n;
        const a = f * TAU * 5.75 + (filament - 1) * .058;
        const r = (1.56 * Math.pow(1 - f, .88) + .025) *
          (1 + .055 * Math.sin(f * TAU * 7));
        ribbon.push({ x: Math.cos(a) * r, y: -1.59 + f * 3.59,
          z: Math.sin(a) * r, f, seed: rand(), phase: a,
          tint: filament === 1 ? 4 : filament === 0 ? 2 : 3,
          size: filament === 1 ? range(1, 2.45) : range(.75, 1.8),
          flare: rand() < .055 });
      }
    }

    // Small particle heart above the tip.
    for (let i = 0, n = compact ? 180 : 340; i < n; i++) {
      const p = heartPoint(i / n * TAU, .014);
      heart.push({ x: p.x, y: 2.18 + p.y, seed: rand(),
        size: range(.9, 2.2), tint: rand() < .65 ? 4 : 5,
        flare: rand() < .06 });
    }
    for (let i = 0, n = compact ? 65 : 130; i < n; i++) {
      const p = heartPoint(range(0, TAU), Math.sqrt(rand()) * .012);
      heart.push({ x: p.x, y: 2.18 + p.y, seed: rand(),
        size: range(.65, 1.6), tint: rand() < .5 ? 2 : 4, flare: false });
    }

    // Point-made present, with crossed ribbons and two bow loops.
    const edge = (a, b, n, tint = 2) => {
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        gift.push({ x: mix(a[0], b[0], u), y: mix(a[1], b[1], u),
          z: mix(a[2], b[2], u), tint, seed: rand(),
          size: range(.8, 1.8), flare: rand() < .035 });
      }
    };
    const l = -.19, r = .19, bottom = -1.98, top = -1.68, near = .17, far = -.14;
    for (const z of [near, far]) {
      edge([l, bottom, z], [r, bottom, z], 42);
      edge([l, top, z], [r, top, z], 42, 4);
      edge([l, bottom, z], [l, top, z], 30);
      edge([r, bottom, z], [r, top, z], 30);
    }
    for (const x of [l, r]) {
      edge([x, bottom, far], [x, bottom, near], 25);
      edge([x, top, far], [x, top, near], 25, 4);
    }
    edge([0, bottom, near + .014], [0, top, near + .014], 42, 5);
    edge([l, top, near + .015], [r, top, near + .015], 40, 5);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 70; i++) {
        const a = i / 70 * TAU;
        gift.push({ x: side * (.075 + .075 * Math.cos(a)),
          y: top + .06 + .06 * Math.sin(a), z: near + .02,
          tint: 4, seed: rand(), size: range(.75, 1.7), flare: false });
      }
    }
    for (let i = 0, n = compact ? 100 : 220; i < n; i++) {
      const a = range(0, TAU), radius = Math.sqrt(rand()) * .23;
      gift.push({ x: Math.cos(a) * radius, y: range(bottom, top),
        z: near + .015, tint: rand() < .45 ? 0 : 1,
        seed: rand(), size: range(.55, 1.25), flare: false });
    }

    for (let i = 0, n = compact ? 110 : 210; i < n; i++) {
      snow.push({ x: rand(), y: rand(), speed: range(.012, .039),
        drift: range(-.004, .004), phase: range(0, TAU),
        size: range(.45, 1.25), alpha: range(.10, .34) });
    }
    for (let i = 0; i < 38; i++) {
      sparks.push({ u: range(.07, .97), size: range(2.1, 5.0) });
    }
    return { tree, disc, ribbon, heart, gift, snow, sparks };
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
      this.startAt = 0;
      this.lastPaint = 0;
      this.width = 1;
      this.height = 1;
      this.dpr = 1;
      this.scale = 1;
      this.scratch = { x: 0, y: 0, scale: 1, visible: false, front: true };
      this.pathScratch = { x: 0, y: 0, z: 0 };
      if (!this.available) return;
      this.parts = makeParticles(window.innerWidth < 650 || window.innerHeight < 540);
      this.sprites = COLORS.map(makeSprite);
      this.resize(canvas.clientWidth || window.innerWidth,
        canvas.clientHeight || window.innerHeight, window.devicePixelRatio || 1);
    }

    setReducedMotion(value) { this.reducedMotion = Boolean(value); this.lastPaint = 0; }

    resize(width, height, dpr = 1) {
      this.width = Math.max(1, width);
      this.height = Math.max(1, height);
      this.dpr = clamp(dpr, 1, 1.5);
      this.scale = Math.min(this.height * .178, this.width * .12);
      this.lastPaint = 0;
      if (!this.available) return;
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    start(nowMs) {
      this.started = true;
      this.startAt = Number.isFinite(nowMs) ? nowMs : performance.now();
      this.time = this.reducedMotion ? 16 : 0;
      this.rotation = 0;
      this.lastPaint = 0;
    }

    getMetrics() {
      return { time: this.time, progress: this.started ? ease(4.5, 11.5, this.time) : 0,
        rotation: 0, centerX: this.width * .5, centerY: this.height * .51,
        scale: this.scale, started: this.started };
    }

    projectInto(x, y, z, out) {
      const viewY = y * PC - z * PS;
      const viewZ = y * PS + z * PC;
      const perspective = CAMERA / Math.max(1.5, CAMERA - viewZ);
      out.x = this.width * .5 + x * this.scale * perspective;
      out.y = this.height * .51 - viewY * this.scale * perspective;
      out.scale = perspective;
      out.front = z >= 0;
      out.visible = out.x >= -40 && out.x <= this.width + 40 &&
        out.y >= -40 && out.y <= this.height + 40;
      return out;
    }

    project(x, y, z) { return this.projectInto(x, y, z, {}); }

    dot(x, y, size, tint, alpha, flare = false) {
      if (alpha <= .003 || x < -20 || y < -20 || x > this.width + 20 || y > this.height + 20) return;
      const ctx = this.ctx;
      ctx.globalAlpha = clamp(alpha);
      if (flare) {
        const radius = Math.max(2.5, size * 3.7);
        ctx.drawImage(this.sprites[tint], x - radius, y - radius, radius * 2, radius * 2);
      } else {
        ctx.fillStyle = COLORS[tint];
        ctx.fillRect(x, y, Math.max(.5, size), Math.max(.5, size));
      }
    }

    drawSnow(t) {
      const ctx = this.ctx;
      ctx.fillStyle = COLORS[4];
      for (const p of this.parts.snow) {
        const y = ((p.y + t * p.speed) % 1) * this.height;
        const x = ((p.x + Math.sin(t * .21 + p.phase) * .004 + t * p.drift + 1) % 1) * this.width;
        ctx.globalAlpha = p.alpha * (.78 + .22 * Math.sin(t * 1.2 + p.phase));
        ctx.fillRect(x, y, p.size, p.size);
      }
      ctx.globalAlpha = 1;
    }

    cross(x, y, radius, alpha) {
      const ctx = this.ctx;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = COLORS[4];
      ctx.lineWidth = .9;
      ctx.shadowColor = COLORS[1];
      ctx.shadowBlur = 5;
      ctx.beginPath();
      ctx.moveTo(x - radius, y); ctx.lineTo(x + radius, y);
      ctx.moveTo(x, y - radius); ctx.lineTo(x, y + radius);
      ctx.stroke();
      ctx.restore();
    }

    drawOpeningLine(t) {
      const progress = clamp((t - .18) / 2.58);
      const fade = 1 - ease(2.72, 3.38, t);
      if (progress <= 0 || fade <= .002) return;
      const ctx = this.ctx;
      ctx.save();
      ctx.globalAlpha = fade * .64;
      ctx.strokeStyle = COLORS[0];
      ctx.lineWidth = 1.1;
      ctx.shadowColor = COLORS[0];
      ctx.shadowBlur = 11;
      ctx.beginPath();
      const steps = Math.max(2, Math.ceil(progress * 125));
      for (let i = 0; i <= steps; i++) {
        linePath(progress * i / steps, this.pathScratch);
        const q = this.projectInto(this.pathScratch.x, this.pathScratch.y,
          this.pathScratch.z, this.scratch);
        if (i === 0) ctx.moveTo(q.x, q.y);
        else ctx.lineTo(q.x, q.y);
      }
      ctx.stroke();
      ctx.restore();
      linePath(progress, this.pathScratch);
      const head = this.projectInto(this.pathScratch.x, this.pathScratch.y,
        this.pathScratch.z, this.scratch);
      this.dot(head.x, head.y, 11, 4, fade * .98, true);
      this.dot(head.x, head.y, 3.2, 5, fade);
      this.cross(head.x, head.y, 8.5, fade * .75);
      for (const spark of this.parts.sparks) {
        const age = progress - spark.u;
        if (age < 0 || age > .12) continue;
        linePath(spark.u, this.pathScratch);
        const q = this.projectInto(this.pathScratch.x, this.pathScratch.y,
          this.pathScratch.z, this.scratch);
        this.cross(q.x, q.y, spark.size * (1 + age * 4),
          fade * (1 - age / .12) * .75);
      }
    }

    drawDisc(t) {
      const birth = ease(2.65, 4.18, t);
      if (birth <= 0) return;
      const ctx = this.ctx;
      const base = this.projectInto(0, -1.78, 0, {});
      ctx.save();
      ctx.globalAlpha = birth * .19;
      ctx.translate(base.x, base.y);
      ctx.scale(1, .24);
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, this.scale * 2.1);
      glow.addColorStop(0, 'rgba(255,157,206,.55)');
      glow.addColorStop(.48, 'rgba(255,111,181,.15)');
      glow.addColorStop(1, 'rgba(255,111,181,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, this.scale * 2.1, 0, TAU); ctx.fill();
      ctx.restore();
      const linger = 1 - .50 * ease(7.6, 9.5, t);
      for (const p of this.parts.disc) {
        const expand = ease(2.72 + p.seed * .35, 4.15 + p.seed * .30, t);
        linePath(p.source, this.pathScratch);
        const a = p.a + Math.max(0, t - 3.1) * .075;
        const x = mix(this.pathScratch.x, Math.cos(a) * p.r, expand);
        const y = mix(this.pathScratch.y, p.y, expand);
        const z = mix(this.pathScratch.z, Math.sin(a) * p.r, expand);
        const q = this.projectInto(x, y, z, this.scratch);
        this.dot(q.x, q.y, p.size * q.scale, p.tint,
          birth * linger * expand * (.30 + .24 * (.74 + .26 * Math.sin(t * 1.5 + p.a))),
          p.flare);
      }
      ctx.globalAlpha = 1;
    }

    drawTreeHaze(t) {
      if (t < 4.45) return;
      const ctx = this.ctx;
      for (let tier = 0; tier < 7; tier++) {
        const y = -1.59 + tier * .51 + .13;
        const outer = 1.56 * Math.pow(1 - tier / 7.35, .88);
        const grown = ease(4.45 + tier * .43, 5.5 + tier * .43, t);
        if (grown <= 0) continue;
        const q = this.projectInto(0, y, 0, {});
        const radius = outer * this.scale * 1.1;
        ctx.save();
        ctx.globalAlpha = grown * .17;
        ctx.translate(q.x, q.y);
        ctx.scale(1, .34);
        const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
        glow.addColorStop(0, 'rgba(255,228,243,.16)');
        glow.addColorStop(.62, 'rgba(255,132,196,.09)');
        glow.addColorStop(1, 'rgba(255,111,181,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(0, 0, radius, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }

    drawTree(t) {
      for (const p of this.parts.tree) {
        const at = 4.44 + p.h * 2.75 + p.seed * .56;
        const grow = ease(at, at + .74, t);
        if (grow <= 0) continue;
        const a = (1 - grow) * TAU * 1.4;
        const sx = p.sx * Math.cos(a) - p.sz * Math.sin(a);
        const sz = p.sx * Math.sin(a) + p.sz * Math.cos(a);
        const x = mix(sx, p.x, grow), z = mix(sz, p.z, grow);
        const y = mix(-1.77, p.y, grow);
        const q = this.projectInto(x, y, z, this.scratch);
        const sparkle = Math.pow(Math.max(0,
          Math.sin(t * (1.15 + p.seed) + p.phase)), 16);
        const breathe = .86 + .08 * Math.sin(t * .85 + p.phase);
        const alpha = grow * (p.core ? .62 : p.edge ? .48 : .43) *
          (breathe + sparkle * .62);
        this.dot(q.x, q.y, p.size * q.scale, p.tint, alpha,
          p.flare && sparkle > .20);
      }
      this.ctx.globalAlpha = 1;
    }

    drawRibbon(t) {
      if (t < 8.55) return;
      for (const p of this.parts.ribbon) {
        const reveal = ease(8.58 + p.f * 1.6, 8.75 + p.f * 1.6, t);
        if (reveal <= 0) continue;
        const q = this.projectInto(p.x, p.y, p.z, this.scratch);
        const sparkle = Math.pow(Math.max(0, Math.sin(t * 2.4 + p.phase)), 13);
        this.dot(q.x, q.y, p.size * q.scale, p.tint,
          reveal * (.47 + sparkle * .42), p.flare && sparkle > .15);
      }
      this.ctx.globalAlpha = 1;
    }

    drawGift(t) {
      const appear = ease(7.6, 9.3, t);
      if (appear <= 0) return;
      const ctx = this.ctx;
      const base = this.projectInto(0, -1.94, 0, {});
      ctx.save();
      ctx.globalAlpha = appear * .23;
      ctx.translate(base.x, base.y + 7);
      ctx.scale(1, .24);
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, this.scale * .66);
      glow.addColorStop(0, 'rgba(255,177,222,.57)');
      glow.addColorStop(1, 'rgba(255,111,181,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, this.scale * .66, 0, TAU); ctx.fill();
      ctx.restore();
      for (const p of this.parts.gift) {
        const q = this.projectInto(p.x, p.y, p.z, this.scratch);
        this.dot(q.x, q.y, p.size * q.scale, p.tint,
          appear * (.54 + .20 * Math.sin(t * 1.1 + p.seed * 9)), p.flare);
      }
      ctx.globalAlpha = 1;
    }

    drawHeart(t) {
      const birth = ease(10.35, 11.45, t);
      if (birth <= 0) return;
      const ctx = this.ctx;
      const center = this.projectInto(0, 2.18, 0, {});
      for (const p of this.parts.heart) {
        const reveal = ease(10.35 + p.seed * .28, 11.24 + p.seed * .25, t);
        if (reveal <= 0) continue;
        const q = this.projectInto(p.x * reveal, mix(1.91, p.y, reveal), 0, this.scratch);
        this.dot(q.x, q.y, p.size * q.scale, p.tint,
          reveal * (.55 + .16 * Math.sin(t * 1.2 + p.seed * 10)), p.flare);
      }
      ctx.save();
      ctx.globalAlpha = birth * .11;
      const glow = ctx.createRadialGradient(center.x, center.y, 0,
        center.x, center.y, this.scale * .65);
      glow.addColorStop(0, 'rgba(255,210,235,.65)');
      glow.addColorStop(1, 'rgba(255,111,181,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(center.x, center.y, this.scale * .65, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    render(nowMs = performance.now()) {
      if (!this.available) return;
      if (this.lastPaint && (this.reducedMotion || nowMs - this.lastPaint < 30)) return;
      this.lastPaint = nowMs;
      if (this.started) this.time = this.reducedMotion ? 16 :
        Math.max(0, (nowMs - this.startAt) / 1000);
      const ctx = this.ctx;
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, this.width, this.height);
      this.drawSnow(this.started ? this.time : nowMs * .001);
      if (!this.started) return;
      ctx.globalCompositeOperation = 'lighter';
      this.drawOpeningLine(this.time);
      this.drawDisc(this.time);
      this.drawTreeHaze(this.time);
      this.drawTree(this.time);
      this.drawRibbon(this.time);
      this.drawGift(this.time);
      this.drawHeart(this.time);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    destroy() { this.available = false; }
  }

  window.CanvasParticleScene = CanvasParticleScene;
})();

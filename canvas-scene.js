/* Canvas renderer used when the browser cannot create a WebGL context. */
(() => {
  'use strict';

  const TAU = Math.PI * 2;
  const CAMERA = 7.5;
  const PITCH = 0.145;
  const PALETTE = ['#fff8fc', '#ffe1ee', '#ffc1dc', '#f894c4', '#e8c7ff'];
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
    glow.addColorStop(.12, color);
    glow.addColorStop(.36, color + 'a8');
    glow.addColorStop(1, color + '00');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 48, 48);
    return canvas;
  }

  function makeParticles(compact) {
    const random = randomSource(0xdec2506);
    const range = (a, b) => a + (b - a) * random();
    const tree = [];
    const ribbon = [];
    const stream = [];
    const ground = [];
    const stars = [];

    const tiers = compact ? 18 : 22;
    const branches = compact ? 10 : 12;
    const leaves = compact ? 11 : 16;
    for (let tier = 0; tier < tiers; tier++) {
      const t = tier / (tiers - 1);
      const y0 = -1.83 + t * 3.59;
      const radius = 1.48 * Math.pow(1 - t, .86) + .045;
      for (let branch = 0; branch < branches; branch++) {
        const baseAngle = branch / branches * TAU + tier * 2.399;
        for (let leaf = 0; leaf < leaves; leaf++) {
          const along = Math.pow(random(), .62);
          const angle = baseAngle + along * .11 + range(-.2, .2);
          const r = radius * along * range(.94, 1.06);
          const launchAngle = range(0, TAU);
          tree.push({
            x: Math.cos(angle) * r,
            y: y0 + .16 - .24 * along + range(-.06, .06),
            z: Math.sin(angle) * r,
            ox: Math.cos(launchAngle) * range(2.8, 5.0),
            oy: range(-3.2, -2.05),
            oz: Math.sin(launchAngle) * range(2.8, 5.0),
            size: along > .8 && random() < .16 ? range(2.1, 3.7) : range(.8, 2.1),
            tint: along > .8 && random() < .48 ? 0 : Math.floor(random() * PALETTE.length),
            seed: random(),
            phase: range(0, TAU),
            flare: random() < .115
          });
        }
      }
    }

    // A little mist fills the branch gaps without flattening the silhouette.
    for (let i = 0, n = compact ? 370 : 640; i < n; i++) {
      const t = random();
      const a = range(0, TAU);
      const r = (1.35 * Math.pow(1 - t, .85) + .04) * Math.sqrt(random());
      tree.push({
        x: Math.cos(a) * r, y: -1.8 + t * 3.55, z: Math.sin(a) * r,
        ox: range(-4, 4), oy: range(-3, -2), oz: range(-4, 4),
        size: range(.7, 1.6), tint: random() < .5 ? 2 : 3,
        seed: random(), phase: range(0, TAU), flare: false
      });
    }

    for (let i = 0, n = compact ? 500 : 1000; i < n; i++) {
      const t = (i + random() * .8) / n;
      const a = t * TAU * 5.25;
      const r = 1.57 * Math.pow(1 - t, .86) + .065;
      ribbon.push({
        x: Math.cos(a) * (r + range(-.05, .05)),
        y: -1.89 + t * 3.78 + range(-.05, .05),
        z: Math.sin(a) * (r + range(-.05, .05)),
        ox: Math.cos(a) * r * range(1.5, 2.5),
        oy: -2.5 + t * 2.4,
        oz: Math.sin(a) * r * range(1.5, 2.5),
        size: range(1.4, 3.4),
        tint: random() < .75 ? 0 : 2,
        seed: t, phase: range(0, TAU), flare: random() < .2
      });
    }

    for (let i = 0, n = compact ? 150 : 260; i < n; i++) {
      const t = random();
      const a = t * TAU * 4.8 + range(-.4, .4);
      const r = 1.58 * Math.pow(1 - t, .87) + .07;
      stream.push({
        x: Math.cos(a) * r, y: -1.92 + t * 3.8, z: Math.sin(a) * r,
        ox: Math.cos(a) * range(2.8, 5.2),
        oy: range(-3.2, -1.3),
        oz: Math.sin(a) * range(2.8, 5.2),
        size: range(1.5, 3.2), tint: random() < .5 ? 2 : 3,
        seed: random(), phase: range(0, TAU), flare: random() < .15
      });
    }

    for (let i = 0, n = compact ? 150 : 240; i < n; i++) {
      const angle = range(0, TAU);
      const radius = Math.sqrt(random()) * 2.25;
      ground.push({
        x: Math.cos(angle) * radius,
        y: -2.02 + range(-.03, .03),
        z: Math.sin(angle) * radius * .78,
        size: range(.55, 1.65), tint: random() < .65 ? 2 : 0,
        phase: range(0, TAU)
      });
    }

    for (let i = 0, n = compact ? 300 : 550; i < n; i++) {
      stars.push({
        x: random(), y: random(), size: random() < .045 ? range(1.5, 2.3) : range(.4, 1.2),
        alpha: range(.12, .55), phase: range(0, TAU), tint: random() < .22 ? '#9fbcff' : '#f7dce9'
      });
    }
    return { tree, ribbon, stream, ground, stars };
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
      if (!this.available) return;
      this.parts = makeParticles(window.innerWidth < 650);
      this.sprites = PALETTE.map(makeSprite);
      this.scratch = { x: 0, y: 0, scale: 1, front: false, visible: false };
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
      this.scale = Math.min(this.height * .183, this.width * .225);
      this.lastPaint = 0;
      if (!this.available) return;
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const back = document.createElement('canvas');
      back.width = this.canvas.width;
      back.height = this.canvas.height;
      const ctx = back.getContext('2d');
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.fillStyle = '#02020a';
      ctx.fillRect(0, 0, this.width, this.height);
      const g = ctx.createRadialGradient(this.width * .5, this.height * .53, 0,
        this.width * .5, this.height * .53, this.height * .77);
      g.addColorStop(0, '#130818');
      g.addColorStop(.45, '#090510');
      g.addColorStop(1, '#02020a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.width, this.height);
      this.background = back;
    }

    start(nowMs) {
      this.started = true;
      this.startAt = Number.isFinite(nowMs) ? nowMs : performance.now();
      this.time = this.reducedMotion ? 12 : 0;
      this.rotation = 0;
      this.lastPaint = 0;
    }

    getMetrics() {
      return {
        time: this.time,
        progress: this.started ? smooth(1.2, 9.2, this.time) : 0,
        rotation: this.rotation,
        centerX: this.width * .5,
        centerY: this.height * .525,
        scale: this.scale,
        started: this.started
      };
    }

    projectInto(x, y, z, out) {
      const cs = Math.cos(this.rotation);
      const sn = Math.sin(this.rotation);
      const tx = x * cs - z * sn;
      const tz = x * sn + z * cs;
      const viewY = y * Math.cos(PITCH) - tz * Math.sin(PITCH);
      const viewZ = y * Math.sin(PITCH) + tz * Math.cos(PITCH);
      const perspective = CAMERA / Math.max(1.5, CAMERA - viewZ);
      out.x = this.width * .5 + tx * this.scale * perspective;
      out.y = this.height * .525 - viewY * this.scale * perspective;
      out.scale = this.scale * perspective;
      out.depth = viewZ;
      out.front = tz >= 0;
      out.visible = out.x >= -80 && out.x <= this.width + 80 &&
        out.y >= -80 && out.y <= this.height + 80 && viewZ < CAMERA - 1.5;
      return out;
    }

    project(x, y, z) {
      return this.projectInto(x, y, z, {});
    }

    dot(x, y, size, tint, alpha, bright = false) {
      if (alpha <= .005 || x < -20 || y < -20 || x > this.width + 20 || y > this.height + 20) return;
      const ctx = this.ctx;
      ctx.globalAlpha = clamp(alpha);
      if (bright) {
        const r = Math.max(2, size * 3.2);
        ctx.drawImage(this.sprites[tint], x - r, y - r, r * 2, r * 2);
      } else {
        ctx.fillStyle = PALETTE[tint];
        ctx.fillRect(x, y, Math.max(.6, size), Math.max(.6, size));
      }
    }

    drawStars(t) {
      const ctx = this.ctx;
      for (const star of this.parts.stars) {
        const sparkle = .75 + .25 * Math.sin(t * 1.9 + star.phase);
        ctx.globalAlpha = star.alpha * sparkle;
        ctx.fillStyle = star.tint;
        ctx.fillRect(star.x * this.width, star.y * this.height, star.size, star.size);
      }
      ctx.globalAlpha = 1;
    }

    drawGround(t) {
      const ctx = this.ctx;
      const alpha = smooth(1.0, 4.7, t);
      if (alpha <= 0) return;
      const p = this.projectInto(0, -2.03, 0, this.scratch);
      const r = this.scale * 2.3;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      g.addColorStop(0, 'rgba(255,225,240,.16)');
      g.addColorStop(.23, 'rgba(255,142,196,.12)');
      g.addColorStop(1, 'rgba(245,77,164,0)');
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.scale(1, .19);
      ctx.translate(-p.x, -p.y);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, TAU);
      ctx.fill();
      ctx.restore();
      for (const d of this.parts.ground) {
        const q = this.projectInto(d.x, d.y, d.z, this.scratch);
        this.dot(q.x, q.y, d.size * this.dpr, d.tint,
          alpha * (.25 + .25 * Math.sin(t * 2 + d.phase)), false);
      }
      ctx.globalAlpha = 1;
    }

    flight(p, t, speed) {
      const angle = t * speed + p.seed * TAU;
      const cs = Math.cos(angle);
      const sn = Math.sin(angle);
      return {
        x: p.ox * cs - p.oz * sn,
        y: p.oy + t * .39,
        z: p.ox * sn + p.oz * cs
      };
    }

    drawStream(t) {
      const energy = smooth(0, .7, t) * (1 - smooth(7.2, 10.5, t));
      if (energy <= 0) return;
      for (const p of this.parts.stream) {
        const f = this.flight(p, t, 1.75);
        const arrival = smooth(.1 + p.seed * 1.4, 5 + p.seed * 1.2, t);
        const q = this.projectInto(mix(f.x, p.x, arrival),
          mix(f.y, p.y, arrival), mix(f.z, p.z, arrival), this.scratch);
        if (!q.visible) continue;
        const shimmer = .65 + .35 * Math.sin(t * 5 + p.phase);
        this.dot(q.x, q.y, p.size * q.scale / this.scale,
          p.tint, energy * shimmer * .65, p.flare);
      }
      this.ctx.globalAlpha = 1;
    }

    drawRibbonLine(t, front) {
      const formation = smooth(4, 8.5, t);
      if (formation <= 0) return;
      const ctx = this.ctx;
      const count = Math.floor(330 * formation);
      for (const [width, alpha, color] of [
        [28, .075, '#f56cab'],
        [12, .16, '#fa8fc4'],
        [3, .37, '#fff1fa']
      ]) {
        ctx.beginPath();
        let drawing = false;
        for (let i = 0; i <= count; i++) {
          const u = i / 330;
          const angle = u * TAU * 5.25;
          const radius = 1.57 * Math.pow(1 - u, .86) + .065;
          const p = this.projectInto(radius * Math.cos(angle),
            -1.89 + u * 3.78, radius * Math.sin(angle), this.scratch);
          if (p.front !== front || !p.visible) {
            drawing = false;
            continue;
          }
          if (drawing) ctx.lineTo(p.x, p.y);
          else ctx.moveTo(p.x, p.y);
          drawing = true;
        }
        ctx.strokeStyle = color;
        ctx.lineWidth = width * Math.max(.55, this.scale / 160);
        ctx.lineJoin = ctx.lineCap = 'round';
        ctx.globalAlpha = alpha * formation * (front ? 1 : .5);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    drawTree(t) {
      const ctx = this.ctx;
      for (const p of this.parts.tree) {
        const reveal = smooth(1.2 + (p.y + 2) * .75 + p.seed * 1.25,
          3.7 + (p.y + 2) * .95 + p.seed * 1.25, t);
        const f = this.flight(p, t, 1.22);
        const q = this.projectInto(mix(f.x, p.x, reveal),
          mix(f.y, p.y, reveal), mix(f.z, p.z, reveal), this.scratch);
        if (!q.visible) continue;
        const appear = smooth(.05, .85, t) * (.14 + reveal * .86);
        const sparkle = Math.pow(Math.max(0, Math.sin(t * (1.9 + p.seed * 3) + p.phase * 2.7)), 15);
        const alpha = appear * (.42 + .26 * Math.sin(t * 1.4 + p.phase) + sparkle * .28);
        this.dot(q.x, q.y, p.size * q.scale / this.scale,
          p.tint, alpha, p.flare && sparkle > .22);
      }
      ctx.globalAlpha = 1;
    }

    drawRibbonDust(t) {
      const ctx = this.ctx;
      for (const p of this.parts.ribbon) {
        const reveal = smooth(4 + p.seed * .48 + (p.y + 2) * .54,
          5.4 + p.seed * .48 + (p.y + 2) * .54, t);
        if (reveal <= 0) continue;
        const f = this.flight(p, t, 1.42);
        const q = this.projectInto(mix(f.x, p.x, reveal),
          mix(f.y, p.y, reveal), mix(f.z, p.z, reveal), this.scratch);
        if (!q.visible) continue;
        const sparkle = Math.pow(Math.max(0, Math.sin(t * 3 + p.phase)), 13);
        this.dot(q.x, q.y, p.size * q.scale / this.scale,
          p.tint, reveal * (.57 + sparkle * .33), p.flare || sparkle > .72);
      }
      ctx.globalAlpha = 1;
    }

    drawHeart(t) {
      const alpha = smooth(7.1, 9.3, t);
      if (alpha <= 0) return;
      const ctx = this.ctx;
      const center = this.projectInto(0, 2.2, 0, this.scratch);
      const size = center.scale * .025;
      const g = ctx.createRadialGradient(center.x, center.y, 0,
        center.x, center.y, size * 24);
      g.addColorStop(0, 'rgba(255,169,214,.26)');
      g.addColorStop(1, 'rgba(255,90,178,0)');
      ctx.fillStyle = g;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(center.x, center.y, size * 24, 0, TAU);
      ctx.fill();
      for (let i = 0; i < 95; i++) {
        const a = i / 95 * TAU;
        const x = center.x + 16 * Math.pow(Math.sin(a), 3) * size;
        const y = center.y - (13 * Math.cos(a) - 5 * Math.cos(2 * a) -
          2 * Math.cos(3 * a) - Math.cos(4 * a)) * size;
        this.dot(x, y, 2.6, i % 3 ? 3 : 0, alpha * .8, true);
      }
      ctx.globalAlpha = 1;
    }

    render(nowMs = performance.now()) {
      if (!this.available) return;
      if (this.lastPaint && (this.reducedMotion || nowMs - this.lastPaint < 30)) return;
      this.lastPaint = nowMs;
      if (this.started) {
        this.time = this.reducedMotion ? 12 : Math.max(0, (nowMs - this.startAt) / 1000);
        this.rotation = this.reducedMotion ? 0 : this.time * .108;
      }
      const ctx = this.ctx;
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.drawImage(this.background, 0, 0, this.width, this.height);
      this.drawStars(this.time);
      if (!this.started) return;
      ctx.globalCompositeOperation = 'lighter';
      this.drawGround(this.time);
      this.drawStream(this.time);
      this.drawRibbonLine(this.time, false);
      this.drawTree(this.time);
      this.drawRibbonLine(this.time, true);
      this.drawRibbonDust(this.time);
      this.drawHeart(this.time);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    destroy() { this.available = false; }
  }

  window.CanvasParticleScene = CanvasParticleScene;
})();

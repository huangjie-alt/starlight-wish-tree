/* Canvas renderer used when the browser cannot create a WebGL context. */
(() => {
  'use strict';

  const TAU = Math.PI * 2;
  const CAMERA = 7.5;
  const PITCH = 0.145;
  const PITCH_C = Math.cos(PITCH);
  const PITCH_S = Math.sin(PITCH);
  const PALETTE = ['#fffaff', '#ffe0f1', '#ff9bce', '#ff5cae', '#e97be5', '#b7ecff', '#ffc8e4'];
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
    glow.addColorStop(0, '#fff6fc');
    glow.addColorStop(.12, color);
    glow.addColorStop(.36, color + 'c4');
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
    const addTree = (x, y, z, size, tint, flare) => {
      const launchAngle = range(0, TAU);
      const launchRadius = range(.15, 2.2);
      tree.push({ x, y, z,
        ox: Math.cos(launchAngle) * launchRadius, oy: -2.04,
        oz: Math.sin(launchAngle) * launchRadius * .83,
        size, tint, seed: random(), phase: range(0, TAU), flare });
    };

    // Seven overlapping skirts make the finished silhouette broad and feathery.
    const subLayers = compact ? 3 : 4;
    const branches = compact ? 10 : 14;
    const leaves = compact ? 15 : 21;
    for (let tier = 0; tier < 7; tier++) {
      for (let sub = 0; sub < subLayers; sub++) {
        const f = (tier + (sub + .35) / subLayers) / 7;
        const y0 = -1.82 + f * 3.61;
        const cone = 1.64 * Math.pow(1 - f, .83) + .035;
        const skirt = 1.04 - .27 * sub / subLayers;
        for (let branch = 0; branch < branches; branch++) {
          const branchAngle = branch / branches * TAU + tier * 2.399 + sub * .11;
          for (let leaf = 0; leaf < leaves; leaf++) {
            const along = Math.pow(random(), .56);
            const angle = branchAngle + range(-.16, .16) + along * .16;
            const radius = cone * skirt * along * range(.91, 1.08);
            const edge = along > .78;
            const color = random();
            const tint = edge && color < .42 ? 0 : color < .22 ? 1 :
              color < .48 ? 2 : color < .66 ? 6 : color < .83 ? 3 : 4;
            addTree(Math.cos(angle) * radius,
              y0 - along * .15 + range(-.06, .06), Math.sin(angle) * radius,
              edge && random() < .17 ? range(2.4, 4.1) : range(1.05, 2.35),
              tint, edge && random() < .16);
          }
        }
      }
      // Brighter hems remain visibly layered when the tree rotates.
      for (let i = 0, n = compact ? 80 : 170; i < n; i++) {
        const f = (tier + .08 + random() * .13) / 7;
        const angle = range(0, TAU);
        const radius = (1.64 * Math.pow(1 - f, .83) + .035) * range(.88, 1.06);
        addTree(Math.cos(angle) * radius, -1.82 + f * 3.61 - .06,
          Math.sin(angle) * radius, range(1.8, 3.2), random() < .55 ? 0 : 1,
          random() < .22);
      }
    }

    for (let i = 0, n = compact ? 430 : 1050; i < n; i++) {
      const f = random();
      const a = range(0, TAU);
      const layer = (f * 7) % 1;
      const r = (1.55 * Math.pow(1 - f, .86) + .035) *
        (.77 + .23 * (1 - layer)) * Math.sqrt(random());
      addTree(Math.cos(a) * r, -1.82 + f * 3.59, Math.sin(a) * r,
        range(.85, 1.8), random() < .55 ? 1 : 2, false);
    }

    for (let strand = 0; strand < 3; strand++) {
      for (let i = 0, n = compact ? 320 : 610; i < n; i++) {
        const f = (i + random() * .8) / n;
        const angle = f * TAU * 5.4 + strand * TAU / 3;
        const scallop = 1 + .12 * Math.sin(f * 5.4 * 7 * .9);
        const r = (1.59 * Math.pow(1 - f, .85) + .045) * scallop;
        ribbon.push({
          x: Math.cos(angle) * (r + range(-.055, .055)),
          y: -1.86 + f * 3.72 + range(-.055, .055),
          z: Math.sin(angle) * (r + range(-.055, .055)),
          ox: 0, oy: -2.04, oz: 0,
          size: range(1.5, 3.5), tint: random() < .58 ? 0 : random() < .7 ? 1 : 6,
          seed: f, phase: range(0, TAU), flare: random() < .18
        });
      }
    }

    for (let i = 0, n = compact ? 480 : 980; i < n; i++) {
      stream.push({
        seed: random(), phase: range(0, TAU), size: range(1.3, 3.3),
        tint: random() < .48 ? 2 : random() < .68 ? 3 : 1,
        flare: random() < .11
      });
    }

    // Three rotating spiral arms and a dust halo form the galaxy under the tree.
    for (let i = 0, n = compact ? 480 : 1150; i < n; i++) {
      const arm = i % 3;
      const radius = Math.pow(random(), .63) * 2.75;
      const angle = arm * TAU / 3 + radius * 2.18 + range(-.24, .24);
      const halo = random() < .17;
      ground.push({
        x: Math.cos(angle) * radius * (halo ? range(.82, 1.15) : 1),
        y: -2.035 + range(-.028, .028),
        z: Math.sin(angle) * radius * .83,
        size: random() < .08 ? range(2.0, 3.3) : range(.75, 1.9),
        tint: random() < .23 ? 0 : random() < .68 ? 2 : 3,
        phase: range(0, TAU), flare: random() < .075
      });
    }

    for (let i = 0, n = compact ? 460 : 750; i < n; i++) {
      const bright = random() < .07;
      stars.push({
        x: random(), y: random(), size: bright ? range(1.5, 2.7) : range(.55, 1.3),
        alpha: bright ? range(.58, .94) : range(.21, .7),
        phase: range(0, TAU), tint: random() < .13 ? '#d9f0ff' : '#fffaff'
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
      this.rotationCos = 1;
      this.rotationSin = 0;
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
      this.flightScratch = { x: 0, y: 0, z: 0 };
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
      ctx.fillStyle = '#01040b';
      ctx.fillRect(0, 0, this.width, this.height);
      const g = ctx.createRadialGradient(this.width * .52, this.height * .45, 0,
        this.width * .52, this.height * .45, this.height * .85);
      g.addColorStop(0, '#08101c');
      g.addColorStop(.62, '#030914');
      g.addColorStop(1, '#01040b');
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
        progress: this.started ? smooth(3.8, 9.2, this.time) : 0,
        rotation: this.rotation,
        centerX: this.width * .5,
        centerY: this.height * .525,
        scale: this.scale,
        started: this.started
      };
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
        const x = star.x * this.width;
        const y = star.y * this.height;
        ctx.fillRect(x, y, star.size, star.size);
        if (star.size > 2 && sparkle > .91) {
          ctx.globalAlpha *= .28;
          ctx.fillRect(x - 3, y + star.size * .35, 7, .7);
          ctx.fillRect(x + star.size * .35, y - 3, .7, 7);
        }
      }
      ctx.globalAlpha = 1;
    }

    drawGround(t) {
      const ctx = this.ctx;
      const bloom = smooth(2.75, 4.65, t);
      const alpha = smooth(2.65, 3.9, t);
      if (alpha <= 0) return;
      const p = this.projectInto(0, -2.03, 0, this.scratch);
      const r = this.scale * (1.35 + bloom * 1.65);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      g.addColorStop(0, 'rgba(255,226,247,.43)');
      g.addColorStop(.18, 'rgba(255,125,202,.28)');
      g.addColorStop(.55, 'rgba(238,85,180,.12)');
      g.addColorStop(1, 'rgba(245,77,164,0)');
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.scale(1, .17);
      ctx.translate(-p.x, -p.y);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, TAU);
      ctx.fill();
      ctx.restore();
      // A brief opening wave follows the concentrated spiral into the base.
      const wave = smooth(2.8, 3.95, t) * (1 - smooth(4.1, 5.15, t));
      if (wave > .01) {
        ctx.save();
        ctx.globalAlpha = wave * .54;
        ctx.strokeStyle = '#ffb7df';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, this.scale * (0.15 + bloom * 2.8),
          this.scale * (.03 + bloom * .43), 0, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
      const spin = this.rotation * .46 + bloom * .6;
      const cs = Math.cos(spin);
      const sn = Math.sin(spin);
      for (const d of this.parts.ground) {
        const x = bloom * (d.x * cs - d.z * sn);
        const z = bloom * (d.x * sn + d.z * cs);
        const q = this.projectInto(x, d.y, z, this.scratch);
        if (!q.visible) continue;
        const sparkle = .68 + .32 * Math.sin(t * 2.2 + d.phase);
        this.dot(q.x, q.y, d.size * q.scale / this.scale,
          d.tint, alpha * sparkle * .72, d.flare && sparkle > .86);
      }
      ctx.globalAlpha = 1;
    }

    flight(p, t, speed) {
      const angle = t * speed + p.phase;
      const cs = Math.cos(angle);
      const sn = Math.sin(angle);
      const out = this.flightScratch;
      out.x = p.ox * cs - p.oz * sn;
      out.y = p.oy + .045 * Math.sin(t * 2 + p.phase);
      out.z = p.ox * sn + p.oz * cs;
      return out;
    }

    drawStream(t) {
      const energy = smooth(.55, .9, t) * (1 - smooth(2.9, 3.8, t));
      if (energy <= 0) return;
      for (const p of this.parts.stream) {
        const launch = .65 + p.seed * .48;
        const u = clamp((t - launch) / (1.75 + p.seed * .35));
        if (u <= 0) continue;
        const angle = p.phase + u * TAU * (2.5 + p.seed * .4) + t * 1.1;
        const radius = .035 + .65 * Math.pow(Math.sin(Math.PI * u), .8);
        const y = -1.94 + u * 3.45;
        const q = this.projectInto(Math.cos(angle) * radius, y,
          Math.sin(angle) * radius, this.scratch);
        if (!q.visible) continue;
        const shimmer = (.55 + .45 * Math.sin(t * 7 + p.phase)) *
          smooth(0, .08, u) * (1 - smooth(.9, 1, u));
        this.dot(q.x, q.y, p.size * q.scale / this.scale,
          p.tint, energy * shimmer, p.flare);
      }
      const gather = smooth(2.35, 2.8, t) * (1 - smooth(3.2, 3.7, t));
      if (gather > .01) {
        const p = this.projectInto(0, 1.37, 0, this.scratch);
        this.dot(p.x, p.y, 13 + gather * 8, 0, gather * .9, true);
      }
      this.ctx.globalAlpha = 1;
    }

    drawRibbonLine(t, front) {
      const formation = smooth(4.05, 8.7, t);
      if (formation <= 0) return;
      const ctx = this.ctx;
      const count = Math.floor(220 * formation);
      if (count < 2) return;
      for (let strand = 0; strand < 3; strand++) {
        for (const [width, alpha, color] of [
          [18, .075, '#ff67b5'],
          [3, .2, '#ffe1f3']
        ]) {
          ctx.beginPath();
          let drawing = false;
          for (let i = 0; i <= count; i++) {
            const u = i / 220;
            const angle = u * TAU * 5.4 + strand * TAU / 3;
            const scallop = 1 + .12 * Math.sin(u * 5.4 * 7 * .9);
            const radius = (1.59 * Math.pow(1 - u, .85) + .045) * scallop;
            const p = this.projectInto(radius * Math.cos(angle),
              -1.86 + u * 3.72, radius * Math.sin(angle), this.scratch);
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
          ctx.globalAlpha = alpha * formation * (front ? 1 : .52);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }

    drawTree(t) {
      const ctx = this.ctx;
      for (const p of this.parts.tree) {
        const growAt = 4.04 + ((p.y + 1.9) / 3.8) * 4.18 + p.seed * .38;
        const reveal = smooth(growAt - .2, growAt + .78, t);
        if (reveal <= 0) continue;
        const f = reveal < .999 ? this.flight(p, t, 1.35) : null;
        const rise = Math.pow(reveal, .72);
        const q = this.projectInto(f ? mix(f.x, p.x, rise) : p.x,
          f ? mix(f.y, p.y, rise) : p.y,
          f ? mix(f.z, p.z, rise) : p.z, this.scratch);
        if (!q.visible) continue;
        const sparkle = Math.pow(Math.max(0, Math.sin(t * (1.9 + p.seed * 3) + p.phase * 2.7)), 15);
        const alpha = reveal * (.52 + .2 * Math.sin(t * 1.4 + p.phase) + sparkle * .26);
        this.dot(q.x, q.y, p.size * q.scale / this.scale,
          p.tint, alpha, p.flare && sparkle > .25);
      }
      ctx.globalAlpha = 1;
    }

    drawRibbonDust(t) {
      const ctx = this.ctx;
      for (const p of this.parts.ribbon) {
        const growAt = 4.26 + ((p.y + 1.9) / 3.8) * 4.1;
        const reveal = smooth(growAt, growAt + .8, t);
        if (reveal <= 0) continue;
        const q = this.projectInto(p.x, p.y, p.z, this.scratch);
        if (!q.visible) continue;
        const sparkle = Math.pow(Math.max(0, Math.sin(t * 3 + p.phase)), 13);
        this.dot(q.x, q.y, p.size * q.scale / this.scale,
          p.tint, reveal * (.63 + sparkle * .33), p.flare && sparkle > .2);
      }
      ctx.globalAlpha = 1;
    }

    drawTopStar(t) {
      const alpha = smooth(8.45, 9.28, t);
      if (alpha <= 0) return;
      const ctx = this.ctx;
      const center = this.projectInto(0, 1.93, 0, this.scratch);
      const size = Math.max(7, center.scale * .12);
      const g = ctx.createRadialGradient(center.x, center.y, 0,
        center.x, center.y, size * 3.5);
      g.addColorStop(0, 'rgba(255,255,255,.9)');
      g.addColorStop(.3, 'rgba(255,178,221,.43)');
      g.addColorStop(1, 'rgba(255,104,180,0)');
      ctx.fillStyle = g;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(center.x, center.y, size * 3.5, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#fff9ff';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(center.x - size * 1.3, center.y);
      ctx.lineTo(center.x + size * 1.3, center.y);
      ctx.moveTo(center.x, center.y - size * 1.6);
      ctx.lineTo(center.x, center.y + size * 1.6);
      ctx.stroke();
      this.dot(center.x, center.y, 5.5, 0, alpha, true);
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
      this.rotationCos = Math.cos(this.rotation);
      this.rotationSin = Math.sin(this.rotation);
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
      this.drawTopStar(this.time);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    destroy() { this.available = false; }
  }

  window.CanvasParticleScene = CanvasParticleScene;
})();

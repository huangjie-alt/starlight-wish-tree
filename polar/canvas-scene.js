/* Canvas rendering of 凌霄's 粉色圣诞树代码, using the same point set as WebGL.
   https://www.douyin.com/article/7712465091505306746 */
(() => {
  'use strict';

  const { HEIGHT, RADIUS, METEOR, IMPACT, CURRENT_STRIDE, CURRENT_VARIANTS, BOUGH_VARIANTS, leakScale, build } = window.WishPostModel;
  const cameraDistance = HEIGHT * 2.6;
  const pitchCos = Math.cos(-0.12);
  const pitchSin = Math.sin(-0.12);
  const clamp = value => Math.max(0, Math.min(1, value));
  const spin = t => t < 2 ? t * t / 4 : t - 1;
  const tau = Math.PI * 2;
  const easeSteps = 1024;
  const remainingHeight = new Float32Array(easeSteps + 1);
  const turnCos = new Float32Array(easeSteps + 1);
  const turnSin = new Float32Array(easeSteps + 1);
  for (let step = 0; step <= easeSteps; step++) {
    const remaining = (1 - step / easeSteps) ** 2.4;
    remainingHeight[step] = remaining;
    turnCos[step] = Math.cos(-2 * remaining);
    turnSin[step] = Math.sin(-2 * remaining);
  }

  // Projecting millions of overlapping dots in JS stalls mobile browsers.
  // Bin their 3D resting positions once. Boughs and interior currents can
  // occupy the same cell, but need separate samples for their different motion.
  function prepareCurrents(seeds, leakSeedStart) {
    let cell = 2.5;
    let maxRadius = 0;
    for (let i = 0; i < seeds.length; i += CURRENT_STRIDE) maxRadius = Math.max(maxRadius, seeds[i]);
    const widestVariant = Math.max(...CURRENT_VARIANTS.map(v => v.radial));
    let half = Math.ceil(maxRadius * widestVariant / cell);
    let width = half * 2 + 1;
    let coreCells = new Uint32Array(width * width * (Math.ceil(HEIGHT / cell) + 1));
    let needleCells;
    let data = new Float32Array(120000 * CURRENT_STRIDE);
    let used = 0, wispOffset = 0;
    const rotations = items => items.map(v => ({
      ...v, c: Math.cos(v.angle) * v.radial, s: Math.sin(v.angle) * v.radial
    }));
    let variants = rotations(CURRENT_VARIANTS);
    for (let i = 0; i < seeds.length; i += CURRENT_STRIDE) {
      if (i === leakSeedStart * CURRENT_STRIDE) {
        wispOffset = used;
        variants = rotations(BOUGH_VARIANTS);
        // Short needles can fit inside one core voxel. Sample them at a
        // finer pitch and store only occupied cells to bound mobile memory.
        coreCells = null;
        needleCells = new Map();
        cell = 1.5;
        half = Math.ceil(maxRadius * widestVariant / cell);
        width = half * 2 + 1;
      }
      const azimuth = seeds[i + 1], y = seeds[i + 2], h = y / HEIGHT;
      const x = seeds[i] * Math.cos(azimuth), z = seeds[i] * Math.sin(azimuth);
      const rgb = Math.round(seeds[i + 4] * 255) << 16 |
        Math.round(seeds[i + 5] * 255) << 8 | Math.round(seeds[i + 6] * 255);
      for (const v of variants) {
        const px = x * v.c - z * v.s, pz = x * v.s + z * v.c;
        const py = y + v.lift * 4 * h * (1 - h);
        const key = (Math.floor(py / cell) * width + half + Math.floor(pz / cell)) * width +
          half + Math.floor(px / cell);
        const stored = coreCells ? coreCells[key] : needleCells.get(key);
        if (stored) {
          const slot = stored - 1;
          const count = ++data[slot + 6];
          data[slot] += (px - data[slot]) / count;
          data[slot + 1] += (pz - data[slot + 1]) / count;
          data[slot + 2] += (py - data[slot + 2]) / count;
          data[slot + 3] += seeds[i + 3];
          continue;
        }
        if (used === data.length) {
          const larger = new Float32Array(data.length * 2);
          larger.set(data);
          data = larger;
        }
        if (coreCells) coreCells[key] = used + 1;
        else needleCells.set(key, used + 1);
        data[used] = px;
        data[used + 1] = pz;
        data[used + 2] = py;
        data[used + 3] = seeds[i + 3];
        data[used + 4] = rgb;
        const phase = (py * .057 + (azimuth + v.angle) * .65) / tau;
        data[used + 5] = Math.floor((phase - Math.floor(phase)) * 256) & 255;
        data[used + 6] = 1;
        data[used + 7] = seeds[i + 7] + v.delay;
        data[used + 8] = 1 / seeds[i + 8];
        used += CURRENT_STRIDE;
      }
    }
    for (let i = 0; i < used; i += CURRENT_STRIDE) {
      const count = data[i + 6];
      const meanSize = data[i + 3] / count;
      data[i + 3] = 20 / Math.max(1e-8, Math.hypot(data[i], data[i + 1])) - 1;
      if (i < wispOffset) {
        data[i + 6] = 1 + Math.min(.65, Math.log2(count) * .12);
      } else {
        // A subpixel needle covers a fraction of its sampled pixel. Limit
        // the gain where multiple needles overlap in the same spatial cell.
        data[i + 6] = (.72 + .28 * Math.min(1, meanSize)) * (1 + Math.min(.32, Math.log2(count) * .075));
      }
    }
    return { data: data.subarray(0, used), wispOffset };
  }

  class CanvasParticleScene {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: true });
      this.available = Boolean(this.ctx);
      this.started = false;
      this.reducedMotion = false;
      this.time = 0;
      this.lastPaint = -Infinity;
      if (!this.available) return;

      const { points, currents, leakSeedStart, star, sky } = build();
      this.points = points;
      for (const p of points) {
        p.x = p.radius * Math.cos(p.angle);
        p.z = p.radius * Math.sin(p.angle);
      }
      const prepared = prepareCurrents(currents, leakSeedStart);
      this.currents = prepared.data;
      this.wispOffset = prepared.wispOffset;
      this.shimmer = new Float32Array(256);
      this.pulse = new Float32Array(HEIGHT + 1);
      this.boughSpread = new Float32Array(HEIGHT + 1);
      this.assemblyEnds = 0;
      for (let i = 0; i < this.currents.length; i += CURRENT_STRIDE) {
        this.assemblyEnds = Math.max(this.assemblyEnds, this.currents[i + 7] + 1 / this.currents[i + 8] + .35);
      }
      this.star = star;
      this.sky = sky;
      this.glow = document.createElement('canvas');
      this.glowCtx = this.glow.getContext('2d', {alpha: true});
      this.resize(canvas.clientWidth || 1, canvas.clientHeight || 1,
        window.devicePixelRatio || 1);
    }

    resize(width, height, dpr = 1) {
      this.width = Math.max(1, width);
      this.height = Math.max(1, height);
      const density = Math.min(dpr, 1.65, 1600 / this.width, 1000 / this.height);
      this.canvas.width = Math.max(1, Math.round(this.width * density));
      this.canvas.height = Math.max(1, Math.round(this.height * density));
      this.w = this.canvas.width;
      this.h = this.canvas.height;
      this.scale = this.h * 0.60 / HEIGHT;
      this.pixelScale = this.h / 760;
      this.image = this.ctx.createImageData(this.w, this.h);
      this.pixels = new Uint32Array(this.image.data.buffer);
      this.depthBuffer = new Float32Array(this.pixels.length);
      this.glow.width = Math.max(1, Math.round(this.w / 6));
      this.glow.height = Math.max(1, Math.round(this.h / 6));
      this.lastPaint = -Infinity;
    }

    start(now = performance.now()) {
      this.started = true;
      this.startedAt = now;
      this.time = 0;
      this.lastPaint = -Infinity;
    }

    setReducedMotion(value) {
      this.reducedMotion = Boolean(value);
      this.lastPaint = -Infinity;
    }

    getMetrics() {
      return {
        time: this.time, progress: clamp(this.time / IMPACT),
        rotation: this.started ? spin(this.time) : 0,
        centerX: this.width / 2, centerY: this.height / 2,
        scale: this.height * .6 / HEIGHT, started: this.started
      };
    }

    // Reuse the projection result in the hot loop.
    project(x, y, z) {
      const viewZ = y * pitchSin + z * pitchCos;
      const distance = cameraDistance + viewZ;
      if (distance < 40) return false;
      this.perspective = cameraDistance / distance;
      this.depth = -viewZ;
      this.px = this.w / 2 + x * this.scale * this.perspective;
      this.py = this.h / 2 -
        (y * pitchCos - z * pitchSin - HEIGHT * .42) * this.scale * this.perspective;
      return true;
    }

    putSquare(x, y, side, depth, color) {
      const left = Math.floor(x - side / 2);
      const top = Math.floor(y - side / 2);
      const right = Math.min(this.w, left + side);
      const bottom = Math.min(this.h, top + side);
      for (let yy = Math.max(0, top); yy < bottom; yy++) {
        const row = yy * this.w;
        for (let xx = Math.max(0, left); xx < right; xx++) {
          const index = row + xx;
          if (depth < this.depthBuffer[index]) continue;
          this.depthBuffer[index] = depth;
          this.pixels[index] = color;
        }
      }
    }

    drawSky(t) {
      const fade = this.started ? clamp(t / .9) : .7;
      for (const point of this.sky) {
        const light = fade * point.alpha;
        this.putSquare(point.x * this.w, point.y * this.h,
          Math.max(1, Math.round(point.size * this.pixelScale)), -1e5,
          rgba(219, 236, 255, light));
      }
    }

    drawVortex(t) {
      const angle = spin(t);
      const cosine = Math.cos(angle);
      const sine = Math.sin(angle);
      const wave = t >= IMPACT && t < IMPACT + 1.5;
      const waveFront = (t - IMPACT) * 620;
      for (const p of this.points) {
        const elapsed = t - p.appear;
        if (elapsed < 0) continue;
        let x = p.x;
        let y = p.y;
        let z = p.z;
        const left = 1 - elapsed / p.duration;
        if (left > 0) {
          const remaining = left ** 2.4;
          const radius = p.radius + (20 - p.radius) * remaining;
          const bearing = p.angle - 2 * remaining;
          x = radius * Math.cos(bearing);
          y -= (p.y + 4) * remaining;
          z = radius * Math.sin(bearing);
        }
        if (!this.project(x * cosine + z * sine, y, -x * sine + z * cosine)) continue;
        const near = clamp(.5 + this.depth / (2.7 * RADIUS));
        let light = .42 + .85 * near;
        if (wave) {
          const delta = (waveFront - (HEIGHT - p.y)) / 68;
          light *= 1 + 1.3 * Math.exp(-.5 * delta * delta);
        }
        const fresh = 153 * clamp(1 - (elapsed - p.duration) / .35);
        const alpha = p.y < 0 ? .75 : 1;
        const color = rgba((p.color[0] + fresh) * light, (p.color[1] + fresh) * light,
          (p.color[2] + fresh) * light, alpha);
        const side = p.size * (.6 + .8 * near) * this.perspective * this.pixelScale;
        this.putSquare(this.px, this.py, Math.max(1, Math.round(side)), this.depth, color);
      }
    }

    drawCurrents(t) {
      if (t < window.WishPostModel.VORTEX) return;
      const yaw = spin(t) - Math.max(0, t - IMPACT) * .10;
      let c = Math.cos(yaw), s = Math.sin(yaw);
      const {currents, pixels, depthBuffer, shimmer, pulse, boughSpread, w, h} = this;
      for (let i = 0; i < shimmer.length; i++) {
        const crest = .5 + .5 * Math.cos(i * tau / 256 - t * 1.8);
        shimmer[i] = .35 + .5 * crest * crest;
      }
      const wave = t >= IMPACT && t < IMPACT + 1.5;
      if (wave) {
        const front = (t - IMPACT) * 620;
        for (let y = 0; y < pulse.length; y++) {
          const offset = (front - (HEIGHT - y)) / 68;
          pulse[y] = 1 + 1.3 * Math.exp(-.5 * offset * offset);
        }
      }
      // The radial wave varies smoothly with height. Reuse its result across
      // all the needle clusters at each height rather than evaluating sin per dot.
      for (let y = 0; y < boughSpread.length; y++) boughSpread[y] = leakScale(t, y);
      const forming = t < this.assemblyEnds;
      const pixelProjection = this.scale * cameraDistance;
      for (let i = 0; i < currents.length; i += CURRENT_STRIDE) {
        let x = currents[i], z = currents[i + 1], y = currents[i + 2];
        if (i >= this.wispOffset) {
          if (i === this.wispOffset) {
            c = Math.cos(spin(t)); s = Math.sin(spin(t));
          }
          const spread = boughSpread[Math.round(y)];
          x *= spread; z *= spread;
        }
        let fresh = 0;
        if (forming) {
          const elapsed = t - currents[i + 7];
          if (elapsed < 0) continue;
          const progress = elapsed * currents[i + 8];
          if (progress < 1) {
            const step = (progress * easeSteps) | 0;
            const remaining = remainingHeight[step];
            const radiusScale = 1 + currents[i + 3] * remaining;
            const turnedX = (x * turnCos[step] - z * turnSin[step]) * radiusScale;
            z = (z * turnCos[step] + x * turnSin[step]) * radiusScale;
            x = turnedX;
            y -= (y + 4) * remaining;
            fresh = 153;
          } else {
            fresh = 153 * clamp(1 - (elapsed - 1 / currents[i + 8]) / .35);
          }
        }
        const rotatedX = x * c + z * s, rotatedZ = z * c - x * s;
        const depth = -(y * pitchSin + rotatedZ * pitchCos);
        const projection = pixelProjection / (cameraDistance - depth);
        const px = (w * .5 + rotatedX * projection) | 0;
        const py = (h * .5 - (y * pitchCos - rotatedZ * pitchSin - HEIGHT * .42) * projection) | 0;
        if (px < 0 || px >= w || py < 0 || py >= h) continue;
        const index = py * w + px;
        if (depth < depthBuffer[index]) continue;
        depthBuffer[index] = depth;
        let light = .42 + .85 * clamp(.5 + depth / (2.7 * RADIUS));
        let alpha = shimmer[currents[i + 5]] * currents[i + 6];
        if (i >= this.wispOffset) {
          const extent = Math.max(5, RADIUS * (1 - currents[i + 2] / HEIGHT));
          const facing = Math.max(-1, Math.min(1, (-rotatedX - .45 * rotatedZ) / extent));
          light *= .98 + .16 * facing;
          alpha *= .88;
        }
        if (wave) light *= pulse[currents[i + 2] | 0];
        const rgb = currents[i + 4] | 0;
        pixels[index] = rgba(((rgb >> 16) + fresh) * light, (((rgb >> 8) & 255) + fresh) * light,
          ((rgb & 255) + fresh) * light, Math.min(1, alpha));
      }
    }

    drawImpact(t) {
      const age = (t - IMPACT) / 1.25;
      if (age < 0 || age >= 1) return;
      const radius = 60 + age * RADIUS * 6.2;
      const light = (1 - age) ** 1.8;
      const color = rgba(165, 217, 255, light);
      for (let i = 0; i < 200; i++) {
        const a = i * Math.PI / 100;
        if (this.project(radius * Math.cos(a), -2, radius * Math.sin(a))) {
          this.putSquare(this.px, this.py, Math.max(1, Math.round(
            (2.6 - 1.4 * age) * this.perspective * this.pixelScale)), Infinity, color);
        }
      }
    }

    drawTip(t) {
      this.haloRadius = 0;
      if (t < METEOR) return;
      this.project(0, HEIGHT + 24, 0);
      const tipX = this.px;
      const tipY = this.py;
      if (t < IMPACT) {
        const progress = (t - METEOR) / (IMPACT - METEOR);
        const travel = progress ** 1.35;
        for (let i = 47; i >= 0; i--) {
          const away = 1 - Math.max(0, travel - i * .011);
          const brightness = 1 - i / 48;
          const x = tipX - away * this.w * .58;
          const y = tipY - away * this.h * .1;
          this.putSquare(x, y, Math.max(1, Math.round((i === 0 ? 6 :
            4.2 * brightness * (.6 + .4 * progress)) * this.pixelScale)), Infinity,
            rgba(180, 221, 255, brightness));
        }
        this.haloX = tipX - (1 - travel) * this.w * .58;
        this.haloY = tipY - (1 - travel) * this.h * .1;
        this.haloRadius = (30 + 45 * progress) * this.pixelScale;
      } else {
        const grow = 1 - (1 - clamp((t - IMPACT) / .45)) ** 3;
        const radius = 40 * this.pixelScale * (.65 + .35 * grow) * (1 + .05 * Math.sin(t * 1.8));
        const side = Math.max(1, Math.round(2 * this.pixelScale));
        for (const p of this.star) this.putSquare(tipX + p.x * radius, tipY - p.y * radius,
          side, Infinity, 0xffffffff);
        this.haloX = tipX;
        this.haloY = tipY;
        this.haloRadius = radius * 2.2;
      }
    }

    composite(t) {
      const ctx = this.ctx;
      ctx.putImageData(this.image, 0, 0);
      this.glowCtx.globalCompositeOperation = 'copy';
      this.glowCtx.drawImage(this.canvas, 0, 0, this.glow.width, this.glow.height);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = .50;
      ctx.drawImage(this.glow, 0, 0, this.w, this.h);
      ctx.globalAlpha = 1;
      if (this.haloRadius > 0) {
        const x = this.haloX, y = this.haloY, r = this.haloRadius;
        const halo = ctx.createRadialGradient(x, y, 0, x, y, r);
        halo.addColorStop(0, 'rgba(171,225,255,.55)');
        halo.addColorStop(.32, 'rgba(116,186,255,.15)');
        halo.addColorStop(1, 'rgba(116,186,255,0)');
        ctx.fillStyle = halo;
        ctx.fillRect(x-r, y-r, 2*r, 2*r);
      }
      ctx.globalCompositeOperation = 'source-over';
      if (t >= IMPACT && t < IMPACT + .32) {
        ctx.globalAlpha = 42 / 255 * (1 - (t - IMPACT) / .32) ** 2.6;
        ctx.fillStyle = '#d8efff';
        ctx.fillRect(0, 0, this.w, this.h);
        ctx.globalAlpha = 1;
      }
    }

    render(now = performance.now()) {
      if (!this.available || now - this.lastPaint < 30) return;
      if ((!this.started || this.reducedMotion) && Number.isFinite(this.lastPaint)) return;
      this.time = this.started ? (this.reducedMotion ? 16 : Math.max(0, (now - this.startedAt) / 1000)) : 0;
      this.lastPaint = now;
      this.pixels.fill(0);
      this.depthBuffer.fill(-Infinity);
      this.drawSky(this.time);
      if (this.started) {
        this.drawVortex(this.time);
        this.drawCurrents(this.time);
        this.drawImpact(this.time);
        this.drawTip(this.time);
      }
      this.composite(this.time);
    }

    destroy() { this.available = false; }
  }

  // Desktop and mobile browsers store ImageData RGBA bytes in little-endian words.
  function rgba(r, g, b, alpha = 1) {
    return ((255 * alpha) << 24) | (Math.min(255, b) << 16) | (Math.min(255, g) << 8) | Math.min(255, r);
  }

  window.CanvasParticleScene = CanvasParticleScene;
})();

(() => {
  'use strict';
  const night = document.querySelector('.night');
  const artwork = document.getElementById('whale-picture');
  const sky = document.getElementById('stars');
  const swimmer = document.getElementById('swimmer');
  const skyInk = sky.getContext('2d');
  const ink = swimmer.getContext('2d');
  if (!ink || !skyInk) return;

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const TAU = 2 * Math.PI;
  const tones = ['#6b91ce', '#a4c6f3', '#dbedff', '#f9dfa6'];
  let seed = 67581;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function ease(start, end, value) {
    const u = Math.max(0, Math.min(1, (value - start) / (end - start)));
    return u * u * (3 - 2 * u);
  }

  const stars = Array.from({length: 340}, (_, i) => ({
    x: random(), y: random(), size: .38 + 1.28 * random() ** 3,
    phase: random() * TAU, speed: .16 + random() * .38,
    color: tones[i % 31 === 0 ? 3 : i % 3], flare: i % 37 === 0
  }));
  let sceneW, sceneH, w, h, bodyW, bodyH;
  function fit(canvas, context) {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    return [width, height];
  }
  function paintSky(t) {
    skyInk.clearRect(0, 0, sceneW, sceneH);
    const count = Math.min(stars.length, Math.max(120, Math.round(sceneW * sceneH / 2800)));
    for (let i = 0; i < count; i++) {
      const star = stars[i];
      const x = sceneW * star.x + 2 * Math.sin(t * .08 + star.phase);
      const y = sceneH * star.y + 1.6 * Math.cos(t * .09 + star.phase);
      const glow = .48 + .35 * Math.sin(star.phase + t * star.speed);
      skyInk.globalAlpha = glow;
      skyInk.fillStyle = star.color;
      skyInk.fillRect(x, y, star.size, star.size);
      if (star.flare) {
        skyInk.globalAlpha = glow * .6;
        skyInk.fillRect(x - 2.2, y, 5.5, .62);
        skyInk.fillRect(x, y - 2.2, .62, 5.5);
      }
    }
    skyInk.globalAlpha = 1;
  }

  // Choose points from the whale's own luminous markings, including its fins and eye.
  function sampleWhale() {
    const mask = document.createElement('canvas');
    mask.width = 520;
    mask.height = Math.round(520 * artwork.naturalHeight / artwork.naturalWidth);
    const pen = mask.getContext('2d', {willReadFrequently:true});
    pen.drawImage(artwork, 0, 0, mask.width, mask.height);
    const data = pen.getImageData(0, 0, mask.width, mask.height).data;
    const points = [];
    for (let trial = 0; points.length < 2600 && trial < 130000; trial++) {
      const u = random(), v = random();
      const index = (Math.floor(v * mask.height) * mask.width + Math.floor(u * mask.width)) * 4;
      const weight = data[index + 3] / 255 * (.28 * data[index] + .72 * data[index + 1]) / 255;
      if (weight < .085 || random() > weight * 1.8) continue;
      points.push({u, v, drift: random() * TAU, spread: .3 + random() * .7,
        size: .45 + weight * .86, color: tones[weight > .55 ? 2 : weight > .28 ? 1 : 0]});
    }
    return points;
  }

  let particles = [], ready = false, frame = 0, lastPaint = -Infinity;
  let startedAt;
  function currentTime(now) {
    return motion.matches ? 24 : (now - startedAt) / 1000;
  }
  function depthOffset(u, t) {
    const tail = ease(.47, .99, u);
    return bodyW * (.007 * Math.sin(t * .79 - u * 3.7) +
      .045 * tail * Math.sin(t * .96 - u * 3.6));
  }
  function paintWhale(t) {
    ink.clearRect(0, 0, w, h);
    const x = (w - bodyW) * .5 + bodyW * .012 * Math.sin(t * .44);
    const y = (h - bodyH) * .50 + bodyW * .012 * Math.sin(t * .57);
    const formed = ease(2.1, 5.8, t);
    if (formed > 0) {
      // Short adjacent slices propagate a slow travelling wave along the body to the fluke.
      ink.globalAlpha = .94 * formed;
      const slices = Math.min(140, Math.max(56, Math.ceil(bodyW / 5)));
      const scale = swimmer.width / w;
      for (let n = 0; n < slices; n++) {
        const u = n / slices;
        const srcX = Math.round(artwork.naturalWidth * u);
        const srcEnd = Math.round(artwork.naturalWidth * (n + 1) / slices);
        const left = Math.round((x + bodyW * u) * scale) / scale;
        const right = Math.round((x + bodyW * (n + 1) / slices) * scale) / scale;
        ink.drawImage(artwork, srcX, 0, srcEnd - srcX, artwork.naturalHeight,
          left, y + depthOffset(u, t), right - left, bodyH);
      }
    }
    const stride = t > 6.5 ? 13 : 1;
    const unit = Math.min(1.45, Math.max(.66, bodyW / 720));
    for (let i = 0; i < particles.length; i += stride) {
      const p = particles[i];
      const loose = 1 - ease(.28 + p.u * .7, 4.15 + p.u * 1.65, t);
      const a = p.drift + loose * 1.55 + t * .09;
      const px = x + p.u * bodyW + loose * bodyW * p.spread * Math.cos(a) * .58;
      const py = y + p.v * bodyH + depthOffset(p.u, t) + loose * h * p.spread * Math.sin(a) * .75;
      const pulse = (.5 + .5 * Math.sin(p.drift + t * 1.5)) ** 5;
      ink.globalAlpha = (.34 + pulse * .5) * (1 - formed * .55);
      ink.fillStyle = p.color;
      const size = p.size * unit;
      ink.fillRect(px, py, size, size);
      if (stride > 1 && i % 91 === 0 && pulse > .69) {
        ink.fillRect(px - 2 * unit, py, 5 * unit, .65 * unit);
        ink.fillRect(px, py - 2 * unit, .65 * unit, 5 * unit);
      }
    }
    ink.globalAlpha = 1;
  }
  function paint(now) {
    const t = currentTime(now);
    paintSky(t);
    paintWhale(t);
  }
  function draw(now) {
    if (now - lastPaint >= 30 || motion.matches) { paint(now); lastPaint = now; }
    if (!motion.matches && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    lastPaint = -Infinity;
    if (ready && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function resize() {
    [sceneW, sceneH] = fit(sky, skyInk);
    [w, h] = fit(swimmer, ink);
    bodyW = Math.min(w * .91, h * 1.99);
    bodyH = bodyW * artwork.naturalHeight / artwork.naturalWidth;
    refresh();
  }
  async function start() {
    night.classList.add('waiting');
    try {
      await artwork.decode();
      particles = sampleWhale();
      startedAt = performance.now();
      ready = true;
      resize();
      paint(startedAt);
      night.classList.add('swimming');
      window.addEventListener('resize', resize);
      if (window.ResizeObserver) {
        const observer = new ResizeObserver(resize);
        observer.observe(night);
        observer.observe(swimmer.parentElement);
      }
      motion.addEventListener?.('change', refresh);
      document.addEventListener('visibilitychange', refresh);
    } catch {
      // Keep the illustrated letter readable if Canvas or image decoding is unavailable.
      night.classList.remove('swimming');
    } finally {
      night.classList.remove('waiting');
    }
  }
  start();
})();

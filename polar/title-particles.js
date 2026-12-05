(() => {
  'use strict';

  const panel = document.querySelector('.message-panel');
  const heading = panel?.querySelector('.message-panel__title');
  const canvas = heading?.querySelector('.title-particles');
  const text = heading?.querySelector('span')?.textContent.trim();
  if (!canvas || !text) return;
  const ctx = canvas.getContext('2d');
  const stillInk = document.createElement('canvas');
  const inkCtx = stillInk.getContext('2d');
  if (!ctx || !inkCtx) return;

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const colors = ['#eef9ff', '#b9e6ff', '#ffffff', '#96caff'];
  let dots = [];
  let glints = [];
  let width = 0, height = 0, scale = 1;
  let frame = 0, began = 0, lastDraw = -Infinity;
  let ready = false, wasVisible = false;

  // Use each cell's alpha-weighted center. A single fixed grid sample can miss
  // entire hairline strokes in this script face.
  function sampleLetters(fontSize) {
    const mask = document.createElement('canvas');
    const resolution = 2;
    mask.width = Math.ceil(width * resolution);
    mask.height = Math.ceil(height * resolution);
    const pen = mask.getContext('2d', {willReadFrequently: true});
    if (!pen) return [];
    pen.scale(resolution, resolution);
    pen.font = fontSize + 'px "Pinyon Script", cursive';
    let bounds = pen.measureText(text);
    const glyphWidth = bounds.actualBoundingBoxLeft + bounds.actualBoundingBoxRight;
    const glyphHeight = bounds.actualBoundingBoxAscent + bounds.actualBoundingBoxDescent;
    const fit = Math.min(1, (width - 16) / glyphWidth, (height - 12) / glyphHeight);
    fontSize *= fit;
    pen.font = fontSize + 'px "Pinyon Script", cursive';
    bounds = pen.measureText(text);
    const baseline = (height + bounds.actualBoundingBoxAscent - bounds.actualBoundingBoxDescent) / 2;
    pen.fillText(text, 8 + bounds.actualBoundingBoxLeft, baseline);
    const pixels = pen.getImageData(0, 0, mask.width, mask.height).data;
    const step = Math.max(2, Math.min(5, Math.round(fontSize * .066)));
    const particles = [];
    for (let top = 0; top < mask.height; top += step) {
      for (let left = 0; left < mask.width; left += step) {
        let weight = 0, sumX = 0, sumY = 0;
        for (let y = top; y < Math.min(top + step, mask.height); y++) {
          for (let x = left; x < Math.min(left + step, mask.width); x++) {
            const alpha = pixels[(y * mask.width + x) * 4 + 3] / 255;
            weight += alpha;
            sumX += (x + .5) * alpha;
            sumY += (y + .5) * alpha;
          }
        }
        if (weight < step * .16) continue;
        const seed = ((left * 4099 + top * 7919) % 977) / 977;
        particles.push({
          x: sumX / weight / resolution,
          y: sumY / weight / resolution,
          r: Math.max(.32, Math.sqrt(weight) * (.20 + seed * .024)),
          color: colors[Math.floor(seed * colors.length)],
          seed
        });
      }
    }
    return particles;
  }

  function paintDots(target, fraction) {
    for (const dot of dots) {
      const local = Math.min(1, Math.max(0, fraction * 1.4 - .27 * dot.x / width - .13 * dot.seed));
      const away = (1 - local) ** 2;
      target.globalAlpha = local;
      target.fillStyle = dot.color;
      target.beginPath();
      target.arc(dot.x - away * (5 + 13 * dot.seed),
        dot.y + away * Math.sin(dot.seed * 20) * 7, dot.r, 0, Math.PI * 2);
      target.fill();
    }
    target.globalAlpha = 1;
  }

  function rebuild() {
    if (!ready || !heading.clientWidth || !heading.clientHeight) return;
    width = heading.clientWidth + 16;
    height = heading.clientHeight + 16;
    scale = Math.min(2.5, window.devicePixelRatio || 1);
    dots = sampleLetters(parseFloat(getComputedStyle(heading).fontSize));
    heading.classList.remove('has-particle-ink');
    if (!dots.length) return;
    canvas.width = stillInk.width = Math.ceil(width * scale);
    canvas.height = stillInk.height = Math.ceil(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    inkCtx.setTransform(scale, 0, 0, scale, 0, 0);
    paintDots(inkCtx, 1);
    glints = dots.filter((dot, i) => i % 91 === 0 && dot.r > .46);
    lastDraw = -Infinity;
    sync();
  }

  function draw(now) {
    frame = 0;
    if (!wasVisible || document.hidden) return;
    const elapsed = Math.max(0, now - began);
    const fraction = motion.matches ? 1 : Math.min(1, elapsed / 1150);
    if (now - lastDraw > (fraction < 1 ? 22 : 80)) {
      lastDraw = now;
      ctx.clearRect(0, 0, width, height);
      if (fraction < 1) {
        paintDots(ctx, fraction);
      } else {
        ctx.drawImage(stillInk, 0, 0, width, height);
        ctx.fillStyle = '#fff';
        for (const dot of glints) {
          const light = Math.max(0, Math.cos(elapsed * .0015 + dot.seed * 37)) ** 16;
          if (light < .08) continue;
          ctx.globalAlpha = light * .82;
          ctx.fillRect(dot.x - 1.8, dot.y - .32, 3.6, .64);
          ctx.fillRect(dot.x - .32, dot.y - 1.8, .64, 3.6);
        }
        ctx.globalAlpha = 1;
      }
    }
    if (!motion.matches) frame = requestAnimationFrame(draw);
  }

  function sync() {
    cancelAnimationFrame(frame);
    const visible = !panel.hidden && panel.classList.contains('is-visible');
    if (visible && !wasVisible) began = performance.now();
    wasVisible = visible;
    if (visible && !width && heading.clientWidth) { rebuild(); return; }
    if (!visible || !dots.length || document.hidden) return;
    heading.classList.add('has-particle-ink');
    lastDraw = -Infinity;
    draw(performance.now());
  }

  function init() {
    ready = true;
    rebuild();
    new MutationObserver(sync).observe(panel, {attributes: true, attributeFilter: ['class', 'hidden']});
    if (window.ResizeObserver) new ResizeObserver(rebuild).observe(heading);
    window.addEventListener('resize', rebuild);
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener?.('change', sync);
  }

  // Keep the selectable, accessible HTML title visible if the font fails.
  if (document.fonts) document.fonts.load('48px "Pinyon Script"', text).then(faces => {
    if (faces.length) init();
  }).catch(() => {});
})();

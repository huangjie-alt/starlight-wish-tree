(() => {
  'use strict';

  const canvas = document.getElementById('scene');
  const ctx = canvas.getContext('2d', { alpha: false });
  const stage = document.getElementById('stage');
  const welcome = document.getElementById('welcome');
  const wishForm = document.getElementById('wishForm');
  const wishInput = document.getElementById('wishInput');
  const wishCount = document.getElementById('wishCount');
  const finishButton = document.getElementById('finishButton');
  const sharePanel = document.getElementById('sharePanel');
  const shareLink = document.getElementById('shareLink');
  const shareStatus = document.getElementById('shareStatus');
  const copyLink = document.getElementById('copyLink');
  const closeShare = document.getElementById('closeShare');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const normalizeWish = value => [...String(value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, 60).join('');
  const sharedWish = normalizeWish(new URLSearchParams(window.location.search).get('wish'));
  const isShared = Boolean(sharedWish);
  const TAU = Math.PI * 2;
  const palette = ['#e7efff', '#aebdff', '#c7a6ff', '#88d5ff', '#ffe8c2', '#fffdf6'];
  const wishPalette = [
    ['#fff4b3', '#ffc247', '#ff7957'],
    ['#ffe2ef', '#ff86b8', '#e954a8'],
    ['#f1ffd0', '#b9ed66', '#5bceaa'],
    ['#f1dcff', '#b18cff', '#836cff']
  ];
  let width = 1280;
  let height = 720;
  let effectSize = 720;
  let dpr = 1;
  let time = 0;
  let started = false;
  let playing = false;
  let wish = '';
  let letters = [];
  let lastFrame = 0;
  let pointerX = 0, pointerY = 0;
  let targetX = 0, targetY = 0;

  function rng(seed) {
    let s = seed >>> 0;
    return () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
  }
  const random = rng(20261204);
  const stars = Array.from({ length: 1450 }, () => ({
    x: (random() - .5) * 25,
    y: (random() - .5) * 15,
    z: random() * 22 - 5,
    r: .35 + random() * 1.3,
    phase: random() * TAU,
    tint: Math.floor(random() * palette.length)
  }));
  const galaxyDust = Array.from({ length: 950 }, () => ({
    x: (random() - .5) * 17,
    y: (random() + random() + random() - 1.5) * 1.35,
    z: (random() - .5) * 3.6,
    size: .5 + random() * 2.3,
    phase: random() * TAU,
    tint: Math.floor(random() * palette.length)
  }));
  const dust = Array.from({ length: 1450 }, () => ({
    u: random(), theta: random() * TAU, drift: (random() - .5) * .72,
    offset: (random() - .5) * .5, size: .6 + random() * 2.2,
    phase: random() * TAU, tint: Math.floor(random() * palette.length)
  }));
  const bursts = Array.from({ length: 250 }, () => ({
    angle: random() * TAU, radius: .25 + random() * 1.1,
    length: .15 + random() * .85, tint: Math.floor(random() * palette.length)
  }));

  function sprite(color) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, '#fff');
    grad.addColorStop(.08, color);
    grad.addColorStop(.27, color + '9a');
    grad.addColorStop(1, color + '00');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    return c;
  }
  const sprites = palette.map(sprite);

  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => { const v = clamp((x - a) / (b - a)); return v * v * (3 - 2 * v); };
  const mix = (a, b, v) => a + (b - a) * v;

  function resize() {
    const rect = stage.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    // Leave breathing room around the completed tree on narrow and wide screens.
    effectSize = Math.min(height * .76, width * .74);
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    render();
  }

  function point(x, y, z, cam = 10, yaw = 0, roll = 0) {
    yaw += pointerX * .09;
    const ca = Math.cos(yaw), sa = Math.sin(yaw);
    const xx = x * ca - z * sa;
    const zz = x * sa + z * ca;
    const depth = Math.max(1.4, cam - zz);
    const f = effectSize * 1.55 / depth;
    let sx = xx * f, sy = -y * f;
    const cr = Math.cos(roll), sr = Math.sin(roll);
    return { x: width * .5 + sx * cr - sy * sr + pointerX * effectSize * .012,
      y: height * .5 + sx * sr + sy * cr + pointerY * effectSize * .012, scale: f / effectSize, depth };
  }

  function glow(x, y, radius, color, alpha = 1) {
    if (alpha <= 0 || radius <= 0) return;
    ctx.globalAlpha = alpha;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    grad.addColorStop(0, color);
    grad.addColorStop(.18, color + '99');
    grad.addColorStop(1, color + '00');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(x, y, radius, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
  }

  function dot(x, y, size, tint, alpha = 1) {
    if (x < -size || x > width + size || y < -size || y > height + size || alpha <= 0) return;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(sprites[tint % sprites.length], x - size, y - size, size * 2, size * 2);
    ctx.globalAlpha = 1;
  }

  function glyph(char, x, y, size, alpha, index, t) {
    if (!char.trim() || x < -size || x > width + size || y < -size || y > height + size || alpha <= 0) return;
    const colors = wishPalette[index % wishPalette.length];
    const shimmer = .5 + .5 * Math.sin(t * 2.8 + index * 1.7);
    const fill = ctx.createLinearGradient(x - size * .45, y - size * .55,
      x + size * .45, y + size * .55);
    fill.addColorStop(0, colors[0]);
    fill.addColorStop(.48, colors[1]);
    fill.addColorStop(1, colors[2]);
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.font = `800 ${size}px "Microsoft YaHei", "PingFang SC", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(3.5, size * .22);
    ctx.strokeStyle = 'rgba(3, 7, 24, .96)';
    ctx.shadowColor = 'rgba(0, 0, 0, .9)';
    ctx.shadowBlur = size * .42;
    ctx.strokeText(char, x, y);
    ctx.shadowColor = colors[1];
    ctx.shadowBlur = size * (.24 + shimmer * .16);
    ctx.fillStyle = fill;
    ctx.fillText(char, x, y);
    ctx.restore();
  }

  function streak(x1, y1, x2, y2, color, alpha, thick) {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = thick;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function ribbon(points, alpha, tint, widthBase = 1) {
    if (alpha <= 0 || points.length < 2) return;
    for (const [w, a, color] of [
      [86, .105, tint], [38, .2, tint], [12, .33, tint], [1.8, .68, '#fff']
    ]) {
      ctx.strokeStyle = color;
      ctx.globalAlpha = alpha * a;
      ctx.lineWidth = w * widthBase * Math.max(.6, effectSize / 720);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let j = 1; j < points.length; j++) ctx.lineTo(points[j].x, points[j].y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function background(t) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#010207';
    ctx.fillRect(0, 0, width, height);
    const g = ctx.createRadialGradient(width * .51, height * .49, 0, width * .51, height * .49, width * .58);
    g.addColorStop(0, t < 7 ? '#111325' : '#0e1021');
    g.addColorStop(.44, '#050814');
    g.addColorStop(1, '#010207');
    ctx.fillStyle = g; ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'lighter';
  }

  function starfield(t) {
    const speed = t < 7 ? t * .45 : 3.15 + (t - 7) * .12;
    const move = smooth(0, 3, t) * (1 - smooth(7, 8, t));
    for (const s of stars) {
      const z = ((s.z + speed + 20) % 22) - 5;
      const p = point(s.x, s.y, z, 14, t * .025, t < 7 ? -.12 : 0);
      if (p.x < -20 || p.x > width + 20 || p.y < -20 || p.y > height + 20) continue;
      const twinkle = .72 + .28 * Math.sin(t * 3.6 + s.phase);
      const size = s.r * Math.max(.5, effectSize / 680) * (1 + (20 - p.depth) * .018);
      if (move > .1 && s.r > .9) {
        const cx = width / 2, cy = height / 2;
        streak(p.x, p.y, p.x + (p.x - cx) * .018 * move, p.y + (p.y - cy) * .018 * move,
          palette[s.tint], .13 * move, Math.max(.5, size * .48));
      }
      dot(p.x, p.y, size * 2.9, s.tint, twinkle * (.44 + .42 * clamp((20 - p.depth) / 20)));
      if (s.r > 1.42 && Math.sin(s.phase * 8 + t * 2) > .87) {
        streak(p.x - size * 3, p.y, p.x + size * 3, p.y, '#d2e0ff', .16, .7);
      }
    }
  }

  function explosion(t) {
    const power = smooth(.3, 2.5, t) * (1 - smooth(3.3, 4.7, t));
    if (power < .001) return;
    const phase = t;
    const spread = clamp(phase / 3.2);
    const cx = width * .5, cy = height * .5;
    glow(cx, cy, effectSize * (.3 + phase * .32), '#a9a9ff', power * .13);
    glow(cx, cy, effectSize * (.15 + phase * .17), '#f9e7ff', power * .75);
    glow(cx, cy, effectSize * (.045 + phase * .055), '#ffffff', power * .95);
    for (const b of bursts) {
      const r = effectSize * (.018 + spread * .035) * b.radius;
      const rr = effectSize * (.28 + spread * .34) * b.radius + b.length * effectSize * .1;
      const ca = Math.cos(b.angle), sa = Math.sin(b.angle);
      streak(cx + r * ca, cy + r * sa, cx + rr * ca, cy + rr * sa,
        palette[b.tint], power * (.13 + .2 * b.radius), Math.max(.55, effectSize / 950));
    }
    streak(cx - width * .32, cy, cx + width * .32, cy, '#a9baff', power * .13, effectSize * .018);
    streak(cx - width * .24, cy, cx + width * .24, cy, '#ffffff', power * .3, Math.max(1, effectSize * .002));
  }

  function galaxy(t) {
    const alpha = smooth(3, 4.3, t) * (1 - smooth(6.8, 8.7, t));
    if (alpha < .001) return;
    const roll = -.31 + .07 * Math.sin(t * .8);
    for (const d of galaxyDust) {
      const bandY = d.y + Math.sin(d.x * .26 + t * .22) * .38;
      const p = point(d.x, bandY, d.z, 12.4, t * .07, roll);
      const flicker = .68 + .32 * Math.sin(t * 5 + d.phase);
      dot(p.x, p.y, d.size * effectSize / 200, d.tint, alpha * flicker * .52);
    }
    for (let i = 0; i < 6; i++) {
      const pts = [];
      const count = 156;
      for (let j = 0; j <= count; j++) {
        const u = j / count;
        const x = mix(-8.5, 8.5, u);
        const y = (i - 2.5) * .53 + Math.sin(u * Math.PI * (1.3 + i * .06) + i * .9 + t * .24) * (1.1 + i * .1);
        const z = Math.cos(u * Math.PI * 2 + i * .8 + t * .27) * 1.6 + i * .22;
        pts.push(point(x, y, z, 12.5 - .26 * (t - 3), t * .08, roll));
      }
      ribbon(pts, alpha * (.58 + .12 * (i % 3)), palette[(i + 1) % palette.length], .6 + .26 * (i % 3));
      for (let k = 0; k < 180; k++) {
        const u = (k + .5) / 180;
        const p = pts[Math.floor(u * count)];
        const jitter = Math.sin(k * 13.7 + i * 2) * 10;
        dot(p.x + jitter, p.y - jitter * .4, (2 + (k % 9) * .5) * effectSize / 720,
          (i + k) % palette.length, alpha * (.48 + .25 * Math.sin(t * 5 + k)));
      }
    }
    const core = point(0, .1, 0, 12.5, 0, roll);
    glow(core.x, core.y, effectSize * .13, '#b9a7ff', alpha * .4);
    glow(core.x, core.y, effectSize * .05, '#fff7dc', alpha * .78);
    streak(core.x - width * .17, core.y, core.x + width * .17, core.y, '#cad2ff', alpha * .2, effectSize * .005);
  }

  function tree(t) {
    const alpha = smooth(7.2, 9.2, t);
    if (alpha < .001) return;
    const form = smooth(7.15, 10.6, t);
    const yaw = -.12 + (t - 8) * .2;
    const cam = mix(13.6, 10.1, smooth(7.3, 11.5, t));
    const spin = t * .41;
    const baseY = -3.18;
    const topY = 1.6;
    const treePoint = (u, offset = 0) => {
      const radius = (3.5 * Math.pow(1 - u, .83) + .04) *
        (1 + .045 * Math.sin(u * 78 + offset * 2 + t * 1.7));
      const a = u * TAU * 3.8 + spin + offset;
      return point(radius * Math.cos(a), mix(baseY, topY, u) + .045 * Math.sin(u * 64 + offset + t), radius * Math.sin(a), cam, yaw);
    };

    glow(width * .5, height * .71, effectSize * .48, '#393b99', alpha * .085);
    for (const d of galaxyDust) {
      const p = point(d.x * 1.2, d.y * 2.5, d.z - 2, 15, yaw * .6);
      dot(p.x, p.y, d.size * effectSize / 240, d.tint, alpha * .16);
    }
    for (let strand = 0; strand < 3; strand++) {
      const pts = [];
      const n = Math.max(2, Math.floor(430 * form));
      const offset = strand * TAU / 3;
      for (let i = 0; i <= n; i++) pts.push(treePoint(i / 430, offset));
      ribbon(pts, alpha * (.67 + .08 * strand), palette[[1, 3, 4][strand]], [1.25, 1, .85][strand]);
    }
    for (let streamer = 0; streamer < 9; streamer++) {
      const pts = [];
      const count = Math.max(2, Math.floor(160 * form));
      for (let i = 0; i <= count; i++) {
        const u = i / 160;
        const radius = 3.45 * Math.pow(1 - u, .84) + .09;
        const a = streamer * TAU / 9 + u * TAU * 1.45 + spin * .62;
        pts.push(point(radius * Math.cos(a), mix(baseY, topY, u) + .13 * Math.sin(u * 31 + streamer),
          radius * Math.sin(a), cam, yaw));
      }
      ribbon(pts, alpha * .33, palette[(streamer + 1) % palette.length], .56);
    }
    for (const p of dust) {
      if (p.u > form) continue;
      const u = p.u;
      const r = 3.5 * Math.pow(1 - u, .83) + .04 + p.drift;
      const a = u * TAU * 3.8 + spin + p.theta;
      const q = point(r * Math.cos(a), mix(baseY, topY, u) + p.offset, r * Math.sin(a), cam, yaw);
      const shimmer = .68 + .32 * Math.sin(t * 7 + p.phase);
      const size = p.size * effectSize / 720 * (11 / q.depth);
      dot(q.x, q.y, size * (p.size > 2.4 ? 4.6 : 2.8), p.tint, alpha * shimmer * (.48 + .26 * (1 - u)));
      if (p.size > 2.65 && shimmer > .87) {
        streak(q.x - size * 3, q.y, q.x + size * 3, q.y, '#f9f5ff', alpha * .25, .6);
      }
    }

    const top = point(0, topY + .52, 0, cam, yaw);
    const orbR = effectSize * .15 * (11 / cam);
    glow(top.x, top.y, orbR * 2.8, '#a3b8ff', alpha * .26);
    glow(top.x, top.y, orbR * 1.42, '#ffffff', alpha * .5);
    const orb = ctx.createRadialGradient(top.x - orbR * .3, top.y - orbR * .32, 0, top.x, top.y, orbR);
    orb.addColorStop(0, 'rgba(255,255,255,.86)');
    orb.addColorStop(.42, 'rgba(208,225,255,.53)');
    orb.addColorStop(.75, 'rgba(131,168,255,.32)');
    orb.addColorStop(1, 'rgba(207,180,255,.74)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = orb;
    ctx.beginPath(); ctx.arc(top.x, top.y, orbR, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(236,236,255,.78)'; ctx.lineWidth = Math.max(1, effectSize * .002);
    ctx.stroke(); ctx.globalAlpha = 1;
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8;
      const extent = i % 2 === 0 ? orbR * 2.6 : orbR * 1.6;
      streak(top.x - Math.cos(a) * extent, top.y - Math.sin(a) * extent,
        top.x + Math.cos(a) * extent, top.y + Math.sin(a) * extent,
        '#dbe4ff', alpha * (i % 2 === 0 ? .35 : .14), Math.max(.7, effectSize * .0014));
    }
    glow(top.x, top.y + orbR * .1, orbR * .52, '#fff9ef', alpha * .88);
    const lens = ctx.createLinearGradient(top.x - width * .38, 0, top.x + width * .38, 0);
    lens.addColorStop(0, 'rgba(125,155,255,0)');
    lens.addColorStop(.5, 'rgba(242,237,255,.35)');
    lens.addColorStop(1, 'rgba(125,155,255,0)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = lens;
    ctx.fillRect(top.x - width * .38, top.y - effectSize * .002, width * .76, effectSize * .004);
    ctx.globalAlpha = 1;
  }

  function drawWish(t, frontLayer) {
    if (!letters.length || t < 3.2) return;
    const rowSize = 15;
    const rows = Math.ceil(letters.length / rowSize);
    const intoTree = smooth(7.2, 10.5, t);
    const reveal = smooth(3.2, 4.1, t);
    const yaw = -.12 + (t - 8) * .2;
    const cam = mix(13.6, 10.1, smooth(7.3, 11.5, t));
    for (let i = 0; i < letters.length; i++) {
      const row = Math.floor(i / rowSize);
      const slot = i % rowSize;
      const rowLength = Math.min(rowSize, letters.length - row * rowSize);
      const travel = (slot + .5) / rowLength + Math.max(0, t - 3.2) * .055 + row * .11;
      const u = travel - Math.floor(travel);
      const edgeFade = smooth(0, .08, u) * (1 - smooth(.92, 1, u));
      const flow = point(mix(-5.4, 5.4, u), (row - (rows - 1) / 2) * .88 +
        Math.sin(u * TAU * 1.25 + t * .5 + row * .7) * .55,
        Math.cos(u * TAU + row * .8 + t * .3) * .75, 12.4, t * .07, -.31);

      const level = rows === 1 ? .52 : mix(.19, .78, row / (rows - 1));
      const y = mix(-3.18, 1.6, level);
      const radius = 3.5 * Math.pow(1 - level, .83) + .72;
      const angle = .79 + (t - 12.5) * .34 + row * .25 +
        (slot - (rowLength - 1) / 2) * .23;
      const orbit = point(radius * Math.cos(angle), y, radius * Math.sin(angle), cam, yaw);
      const isFront = Math.sin(angle + yaw) >= 0;
      if (frontLayer !== (intoTree < .45 || isFront)) continue;

      const x = mix(flow.x, orbit.x, intoTree);
      const yy = mix(flow.y, orbit.y, intoTree);
      const size = clamp(effectSize * .032, 16, 31) * mix(1, clamp(10.5 / orbit.depth, .78, 1.24), intoTree);
      const alpha = reveal * mix(edgeFade, 1, intoTree) * (isFront || intoTree < .45 ? 1 : .72);
      glyph(letters[i], x, yy, size, alpha, i, t);
    }
  }

  function render() {
    background(time);
    starfield(time);
    galaxy(time);
    drawWish(time, false);
    tree(time);
    drawWish(time, true);
    explosion(time);
  }

  function frame(now) {
    if (!lastFrame) lastFrame = now;
    if (started && playing) time += Math.min((now - lastFrame) / 1000, .07);
    lastFrame = now;
    if (started) {
      pointerX += (targetX - pointerX) * .055;
      pointerY += (targetY - pointerY) * .055;
      render();
      if (!isShared && finishButton.hidden && time >= 11.2) finishButton.hidden = false;
    }
    requestAnimationFrame(frame);
  }

  function startWish(value) {
    wish = normalizeWish(value);
    if (!wish) return;
    letters = [...wish];
    started = true;
    playing = !reducedMotion;
    time = playing ? 2.5 : 12.5;
    lastFrame = 0;
    welcome.hidden = true;
    finishButton.hidden = isShared || playing;
    wishInput.blur();
    render();
  }

  function buildShareLink() {
    const url = new URL('https://huangjie-alt.github.io/starlight-wish-tree/');
    url.searchParams.set('wish', wish);
    return url.href;
  }

  wishInput.addEventListener('input', () => {
    wishCount.textContent = `${wishInput.value.length} / 60`;
  });
  wishForm.addEventListener('submit', event => {
    event.preventDefault();
    startWish(wishInput.value);
  });
  finishButton.addEventListener('click', () => {
    shareLink.value = buildShareLink();
    shareStatus.textContent = '';
    sharePanel.hidden = false;
    shareLink.focus();
    shareLink.select();
  });
  copyLink.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(shareLink.value);
      shareStatus.textContent = '链接已复制，可以发给 TA 了。';
    } catch {
      shareLink.focus();
      shareLink.select();
      shareStatus.textContent = '已选中链接，按 Ctrl+C 复制。';
    }
  });
  closeShare.addEventListener('click', () => {
    sharePanel.hidden = true;
    finishButton.focus();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !sharePanel.hidden) {
      sharePanel.hidden = true;
      finishButton.focus();
    }
  });
  stage.addEventListener('pointermove', e => {
    if (!started) return;
    const r = stage.getBoundingClientRect();
    targetX = ((e.clientX - r.left) / r.width - .5) * 2;
    targetY = ((e.clientY - r.top) / r.height - .5) * 2;
  });
  stage.addEventListener('pointerleave', () => { targetX = 0; targetY = 0; });
  document.addEventListener('visibilitychange', () => { lastFrame = 0; });
  window.addEventListener('resize', resize);
  resize();
  if (isShared) startWish(sharedWish);
  requestAnimationFrame(frame);
})();

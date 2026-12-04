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
  const wishCaption = document.getElementById('wishCaption');
  const copyLink = document.getElementById('copyLink');
  const closeShare = document.getElementById('closeShare');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const normalizeWish = value => [...String(value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, 60).join('');
  const sharedWish = normalizeWish(new URLSearchParams(window.location.search).get('wish'));
  const isShared = Boolean(sharedWish);
  const TAU = Math.PI * 2;
  const palette = ['#fff7fb', '#ffd8eb', '#ffa9d0', '#efd0ff', '#ffe9f1', '#fffdf9'];
  const treePalette = ['#fffafd', '#fff1f7', '#ffdfed', '#ffc4df', '#f8a7cf', '#eed4ff'];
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
  const dust = Array.from({ length: 22000 }, () => ({
    u: 1 - Math.sqrt(random()), theta: random() * TAU,
    radial: random() < .23 ? .86 + random() * .27 : Math.sqrt(random()) * .96,
    offset: (random() - .5) * .15, size: .75 + random() * 2.1,
    phase: random() * TAU, tint: Math.floor(Math.pow(random(), 1.75) * treePalette.length)
  }));
  const ribbonDust = Array.from({ length: 1500 }, () => ({
    u: random(), spread: (random() - .5) * .19,
    rise: (random() - .5) * .16, size: .8 + random() * 1.7,
    phase: random() * TAU, tint: random() < .65 ? 1 : 2
  }));
  const groundDust = Array.from({ length: 470 }, () => ({
    a: random() * TAU, r: Math.sqrt(random()) * 4.1,
    size: .4 + random() * 1.6, phase: random() * TAU,
    tint: Math.floor(random() * treePalette.length)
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
  const helixArc = [0];
  let helixLength = 0;
  let previousHelixPoint = null;
  for (let i = 0; i <= 520; i++) {
    const u = i / 520;
    const a = u * TAU * 4.35;
    const r = (2.5 * Math.pow(1 - u, .88) + .025) *
      (1 + .045 * Math.sin(u * TAU * 5.2));
    const p = [r * Math.cos(a), mix(-3.28, 2.32, u), r * Math.sin(a)];
    if (previousHelixPoint) helixLength += Math.hypot(
      p[0] - previousHelixPoint[0], p[1] - previousHelixPoint[1],
      p[2] - previousHelixPoint[2]);
    if (i) helixArc.push(helixLength);
    previousHelixPoint = p;
  }

  function helixU(distance) {
    const position = ((distance % helixLength) + helixLength) % helixLength;
    let low = 0, high = helixArc.length - 1;
    while (high - low > 1) {
      const mid = (low + high) >> 1;
      if (helixArc[mid] < position) low = mid;
      else high = mid;
    }
    return (low + (position - helixArc[low]) /
      (helixArc[high] - helixArc[low])) / 520;
  }

  function wishPoint(x, y, z, yaw, cam) {
    const angle = yaw + pointerX * .09;
    const scale = effectSize * 1.55 / cam;
    return {
      x: width * .5 + (x * Math.cos(angle) - z * Math.sin(angle)) * scale +
        pointerX * effectSize * .012,
      y: height * .5 - y * scale + pointerY * effectSize * .012
    };
  }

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
    const shimmer = .5 + .5 * Math.sin(t * 2.8 + index * 1.7);
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.translate(x, y);
    ctx.scale(.96, 1.12);
    const fill = ctx.createLinearGradient(0, -size * .62, 0, size * .62);
    fill.addColorStop(0, '#ffffff');
    fill.addColorStop(.38, '#e5fffa');
    fill.addColorStop(.72, '#a7dce0');
    fill.addColorStop(1, '#f3ffff');
    ctx.font = `${size}px "WishFantasy", "KaiTi", "STKaiti", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(2.1, size * .11);
    ctx.strokeStyle = 'rgba(4, 21, 34, .94)';
    ctx.shadowColor = 'rgba(3, 22, 33, .95)';
    ctx.shadowBlur = size * .44;
    ctx.strokeText(char, 0, 0);
    ctx.shadowColor = '#a6fbf4';
    ctx.shadowBlur = size * (.3 + shimmer * .17);
    ctx.fillStyle = fill;
    ctx.fillText(char, 0, 0);
    if (index % 4 === 0) {
      const starX = size * .32, starY = -size * .47;
      const ray = size * (.055 + shimmer * .025);
      ctx.shadowBlur = size * .2;
      ctx.strokeStyle = 'rgba(241,255,252,.88)';
      ctx.lineWidth = Math.max(.7, size * .025);
      ctx.beginPath();
      ctx.moveTo(starX - ray, starY); ctx.lineTo(starX + ray, starY);
      ctx.moveTo(starX, starY - ray); ctx.lineTo(starX, starY + ray);
      ctx.stroke();
    }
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
    g.addColorStop(0, t < 7 ? '#120914' : '#100714');
    g.addColorStop(.44, '#07040c');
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
      dot(p.x, p.y, size * 2.4, s.tint, twinkle * (.22 + .28 * clamp((20 - p.depth) / 20)));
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
    glow(cx, cy, effectSize * (.3 + phase * .32), '#b8528d', power * .1);
    glow(cx, cy, effectSize * (.15 + phase * .17), '#ef9ac7', power * .47);
    glow(cx, cy, effectSize * (.045 + phase * .055), '#fff0f8', power * .65);
    for (const b of bursts) {
      const r = effectSize * (.018 + spread * .035) * b.radius;
      const rr = effectSize * (.28 + spread * .34) * b.radius + b.length * effectSize * .1;
      const ca = Math.cos(b.angle), sa = Math.sin(b.angle);
      streak(cx + r * ca, cy + r * sa, cx + rr * ca, cy + rr * sa,
        palette[b.tint], power * (.13 + .2 * b.radius), Math.max(.55, effectSize / 950));
    }
    streak(cx - width * .32, cy, cx + width * .32, cy, '#f3a8cd', power * .1, effectSize * .014);
    streak(cx - width * .24, cy, cx + width * .24, cy, '#fff3fa', power * .22, Math.max(1, effectSize * .002));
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
    glow(core.x, core.y, effectSize * .13, '#f3a2c8', alpha * .32);
    glow(core.x, core.y, effectSize * .05, '#fff4fa', alpha * .58);
    streak(core.x - width * .17, core.y, core.x + width * .17, core.y, '#ffc8df', alpha * .15, effectSize * .005);
  }

  function treeRibbon(t, cam, yaw, form, frontLayer, alpha) {
    const spin = t * .32;
    const count = Math.max(2, Math.floor(520 * form));
    const paths = [];
    for (let i = 0; i <= count; i++) {
      const u = i / 520;
      const a = u * TAU * 4.35 + spin;
      const radius = (2.5 * Math.pow(1 - u, .88) + .025) *
        (1 + .045 * Math.sin(u * TAU * 5.2));
      const p = point(radius * Math.cos(a), mix(-3.28, 2.32, u), radius * Math.sin(a), cam, yaw);
      paths.push({ p, front: Math.sin(a + yaw) >= 0 });
    }
    for (const [weight, color, opacity] of [
      [46, '#f45fa9', .12], [21, '#ff86bd', .25],
      [8, '#ffc1dc', .52], [1.5, '#fff5fa', .64]
    ]) {
      ctx.beginPath();
      let drawing = false;
      for (const { p, front } of paths) {
        if (front !== frontLayer) { drawing = false; continue; }
        if (drawing) ctx.lineTo(p.x, p.y);
        else { ctx.moveTo(p.x, p.y); drawing = true; }
      }
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.lineWidth = weight * Math.max(.58, effectSize / 720);
      ctx.strokeStyle = color;
      ctx.globalAlpha = alpha * opacity * (frontLayer ? 1 : .5);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < count; i += 3) {
      const { p, front } = paths[i];
      if (front !== frontLayer) continue;
      const sparkle = .65 + .35 * Math.sin(t * 5 + i * 1.7);
      dot(p.x, p.y, (2.2 + (i % 7) * .52) * effectSize / 720,
        i % 3 === 0 ? 0 : 2, alpha * sparkle * (frontLayer ? .86 : .3));
    }
    for (const d of ribbonDust) {
      if (d.u > form) continue;
      const a = d.u * TAU * 4.35 + spin;
      if ((Math.sin(a + yaw) >= 0) !== frontLayer) continue;
      const radius = (2.5 * Math.pow(1 - d.u, .88) + .025) *
        (1 + .045 * Math.sin(d.u * TAU * 5.2)) + d.spread;
      const p = point(radius * Math.cos(a), mix(-3.28, 2.32, d.u) + d.rise,
        radius * Math.sin(a), cam, yaw);
      const twinkle = .62 + .38 * Math.sin(t * 4.2 + d.phase);
      ctx.fillStyle = treePalette[d.tint];
      ctx.globalAlpha = alpha * twinkle * (frontLayer ? .8 : .3);
      const size = d.size * effectSize / 720;
      ctx.fillRect(p.x, p.y, size, size);
    }
    ctx.globalAlpha = 1;
  }

  function treeHaze(cam, yaw, alpha) {
    const top = point(0, 2.3, 0, cam, yaw);
    const base = point(0, -3.28, 0, cam, yaw);
    const radius = 2.5 * effectSize * 1.55 / cam;
    const fill = ctx.createLinearGradient(0, top.y, 0, base.y);
    fill.addColorStop(0, 'rgba(255,226,241,.1)');
    fill.addColorStop(.5, 'rgba(252,188,220,.3)');
    fill.addColorStop(1, 'rgba(248,158,199,.4)');
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.filter = `blur(${Math.max(9, effectSize * .018)}px)`;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(base.x - radius, base.y);
    ctx.lineTo(base.x + radius, base.y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function heartTop(t, cam, yaw, alpha) {
    const top = point(0, 2.72, 0, cam, yaw);
    const size = effectSize * .057 * (11 / cam);
    glow(top.x, top.y, size * 2.3, '#f47aad', alpha * .18);
    ctx.beginPath();
    for (let i = 0; i <= 100; i++) {
      const a = i / 100 * TAU;
      const x = top.x + size * 16 * Math.pow(Math.sin(a), 3) / 18;
      const y = top.y - size * (13 * Math.cos(a) - 5 * Math.cos(2 * a) -
        2 * Math.cos(3 * a) - Math.cos(4 * a)) / 18;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      if (i % 3 === 0) dot(x, y, (2.4 + (i % 5) * .4) * effectSize / 720,
        i % 2 ? 1 : 2, alpha * (.68 + .32 * Math.sin(t * 4 + i)));
    }
    ctx.closePath();
    ctx.strokeStyle = '#ffb5d5'; ctx.lineWidth = Math.max(1, effectSize * .0024);
    ctx.globalAlpha = alpha * .75; ctx.stroke(); ctx.globalAlpha = 1;
  }

  function giftAtBase(alpha) {
    const boxes = [
      { x: -2.3, z: .18, y: -3.82, scale: .76, front: '#287364', side: '#164c43', lid: '#6ac5aa', ribbon: '#f5d87a' },
      { x: 2.28, z: .3, y: -3.8, scale: .85, front: '#65418a', side: '#3e285e', lid: '#a778c0', ribbon: '#f6d68b' },
      { x: -.82, z: .9, y: -4.08, scale: 1.07, front: '#ac3d6c', side: '#6e2448', lid: '#db83a6', ribbon: '#f9e1b1' },
      { x: .9, z: 1.05, y: -4.1, scale: 1.17, front: '#a95e40', side: '#713c2c', lid: '#e9aa79', ribbon: '#f7e2a2' }
    ];
    for (const box of boxes) {
      const depth = 10.8 - box.z;
      const fixedScale = effectSize * 1.55 / depth;
      const p = {
        x: width * .5 + box.x * fixedScale,
        y: height * .5 - box.y * fixedScale,
        depth
      };
      const s = effectSize * .047 * box.scale * (11 / p.depth);
      const w = s * 1.3, h = s * 1.02, side = s * .25;
      glow(p.x, p.y - h * .3, s * 2.1, box.front, alpha * .06);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.shadowColor = box.front;
      ctx.shadowBlur = s * .18;
      ctx.fillStyle = box.side;
      ctx.beginPath();
      ctx.moveTo(p.x + w / 2, p.y - h);
      ctx.lineTo(p.x + w / 2 + side, p.y - h - side * .35);
      ctx.lineTo(p.x + w / 2 + side, p.y - side * .35);
      ctx.lineTo(p.x + w / 2, p.y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = box.front;
      ctx.fillRect(p.x - w / 2, p.y - h, w, h);
      ctx.strokeStyle = 'rgba(5, 8, 20, .82)';
      ctx.lineWidth = Math.max(1, s * .06);
      ctx.strokeRect(p.x - w / 2, p.y - h, w, h);
      ctx.fillStyle = box.lid;
      ctx.fillRect(p.x - w * .56, p.y - h - s * .14, w * 1.12, s * .23);
      ctx.strokeRect(p.x - w * .56, p.y - h - s * .14, w * 1.12, s * .23);
      ctx.shadowBlur = 0;
      ctx.fillStyle = box.ribbon;
      ctx.fillRect(p.x - w * .105, p.y - h - s * .14, w * .21, h + s * .14);
      ctx.fillRect(p.x - w * .56, p.y - h * .48, w * 1.12, s * .12);
      ctx.strokeStyle = box.ribbon;
      ctx.lineWidth = Math.max(1, s * .115);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - h - s * .13);
      ctx.bezierCurveTo(p.x - s * .74, p.y - h - s * .56,
        p.x - s * .86, p.y - h + s * .2, p.x, p.y - h - s * .13);
      ctx.bezierCurveTo(p.x + s * .74, p.y - h - s * .56,
        p.x + s * .86, p.y - h + s * .2, p.x, p.y - h - s * .13);
      ctx.stroke();
      ctx.restore();
    }
  }

  function tree(t) {
    const alpha = smooth(6.7, 9.4, t);
    if (alpha < .001) return;
    const form = smooth(6.75, 10.2, t);
    const yaw = -.12 + (t - 8) * .18;
    const cam = mix(13.5, 10.8, smooth(7.2, 11.5, t));
    const spin = t * .32;
    const base = point(0, -3.35, 0, cam, yaw);
    glow(base.x, base.y - effectSize * .16, effectSize * .5, '#b64a84', alpha * .075);
    glow(base.x, base.y, effectSize * .28, '#f79ac6', alpha * .12);

    for (const p of groundDust) {
      const q = point(p.r * Math.cos(p.a), -3.52, p.r * Math.sin(p.a) * .36, cam, yaw);
      dot(q.x, q.y, p.size * effectSize / 470, p.tint,
        alpha * (.22 + .25 * Math.sin(t * 3 + p.phase)));
    }
    treeHaze(cam, yaw, alpha * form);
    treeRibbon(t, cam, yaw, form, false, alpha);

    const dustStep = effectSize < 460 ? 2 : 1;
    for (let i = 0; i < dust.length; i += dustStep) {
      const p = dust[i];
      if (p.u > form) continue;
      const edge = (2.5 * Math.pow(1 - p.u, .88) + .025) *
        (1 + .045 * Math.sin(p.u * TAU * 5.2));
      const radius = edge * p.radial;
      const a = p.theta + spin * .72;
      const q = point(radius * Math.cos(a), mix(-3.28, 2.32, p.u) + p.offset,
        radius * Math.sin(a), cam, yaw);
      const size = p.size * effectSize / 720 * (11 / q.depth);
      const shimmer = .62 + .38 * Math.sin(t * 4.8 + p.phase);
      const depthShade = .5 + .5 * clamp((13.5 - q.depth) / 5);
      ctx.globalAlpha = alpha * (.42 + shimmer * .4) * depthShade;
      ctx.fillStyle = treePalette[p.tint];
      ctx.fillRect(q.x, q.y, size, size);
      if (p.size > 2.55 && p.radial > .72 && shimmer > .8) {
        dot(q.x, q.y, size * 2.8, p.tint, alpha * shimmer * .45);
      }
    }
    ctx.globalAlpha = 1;
    treeRibbon(t, cam, yaw, form, true, alpha);
    if (form > .66) heartTop(t, cam, yaw, alpha * smooth(.66, 1, form));
    if (form > .8) giftAtBase(alpha * smooth(.8, 1, form));
  }

  function drawWish(t) {
    if (!letters.length || t < 3.2) return;
    const intoTree = smooth(7.2, 10.5, t);
    const reveal = smooth(3.2, 4.1, t);
    const yaw = -.12 + (t - 8) * .18;
    const cam = mix(13.5, 10.8, smooth(7.2, 11.5, t));
    const spacing = Math.min(.72, (helixLength - 1) / letters.length);
    const anchor = helixArc[Math.round(520 * .29)] + (t - 12.5) * .32;
    for (let i = 0; i < letters.length; i++) {
      const travel = (i + .5) / letters.length + Math.max(0, t - 3.2) * .055;
      const flowU = travel - Math.floor(travel);
      const edgeFade = smooth(0, .08, flowU) * (1 - smooth(.92, 1, flowU));
      const flow = point(mix(-5.4, 5.4, flowU),
        Math.sin(flowU * TAU * 1.25 + t * .5) * .55,
        Math.cos(flowU * TAU + t * .3) * .75, 12.4, t * .07, -.31);

      const u = helixU(anchor + i * spacing);
      const angle = u * TAU * 4.35 + t * .14;
      const radius = (2.5 * Math.pow(1 - u, .88) + .025) *
        (1 + .045 * Math.sin(u * TAU * 5.2)) + .32;
      const onTree = wishPoint(radius * Math.cos(angle),
        mix(-3.28, 2.32, u) + .07, radius * Math.sin(angle), yaw, cam);
      const facing = Math.sin(angle + yaw + pointerX * .09);
      if (intoTree >= .99 && facing <= 0) continue;
      const visibility = facing <= 0 ? 1 - smooth(.78, .99, intoTree) :
        mix(1, smooth(0, .16, facing), intoTree);
      const x = mix(flow.x, onTree.x, intoTree);
      const y = mix(flow.y, onTree.y, intoTree);
      const size = clamp(effectSize * .051, 23, 43);
      glyph(letters[i], x, y, size,
        reveal * mix(edgeFade, 1, intoTree) * visibility, i, t);
    }
  }

  function render() {
    background(time);
    starfield(time);
    galaxy(time);
    tree(time);
    drawWish(time);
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
    wishCaption.textContent = wish;
    wishCaption.hidden = !reducedMotion;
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
  if (document.fonts?.load) {
    document.fonts.load('32px "WishFantasy"').then(() => {
      if (started) render();
    }).catch(() => {});
  }
  if (isShared) startWish(sharedWish);
  requestAnimationFrame(frame);
})();

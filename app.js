(() => {
  'use strict';

  let sceneCanvas = document.getElementById('scene');
  const flowCanvas = document.getElementById('messageFlow');
  const flow = flowCanvas.getContext('2d');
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
  const messagePanel = document.getElementById('messagePanel');
  const codePanel = document.getElementById('codePanel');
  const codeLines = document.getElementById('codeLines');
  const copyLink = document.getElementById('copyLink');
  const closeShare = document.getElementById('closeShare');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sharedWish = normalizeWish(new URLSearchParams(window.location.search).get('wish'));
  const isShared = Boolean(sharedWish);
  const TAU = Math.PI * 2;
  const SHARE_URL = 'https://huangjie-alt.github.io/starlight-wish-tree/';
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const smooth = (low, high, value) => {
    const x = clamp((value - low) / (high - low), 0, 1);
    return x * x * (3 - 2 * x);
  };
  let renderer;
  let wish = '';
  let letters = [];
  let started = false;
  let stageWidth = 1;
  let stageHeight = 1;
  let flowDpr = 1;
  let lastCodeIndex = -1;

  function normalizeWish(value) {
    return [...String(value || '')
      .replace(/[\u0000-\u001f\u007f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()].slice(0, 60).join('');
  }

  const code = [
    { at: 0, html: '<span class="code-comment">// Christmas Eve</span>' },
    { at: .45, html: '<span class="code-keyword">const</span> wish = readMessage();' },
    { at: 1.1, html: '' },
    { at: 1.4, html: '<span class="code-keyword">const</span> light = gift.open();' },
    { at: 2.3, html: '<span class="code-keyword">await</span> light.spiral();' },
    { at: 3.2, html: '<span class="code-keyword">const</span> dust = light.scatter();' },
    { at: 4.0, html: '<span class="code-keyword">await</span> dust.gather();' },
    { at: 4.8, html: '' },
    { at: 5.2, html: 'tree.formFrom(dust);' },
    { at: 6.3, html: '' },
    { at: 7.1, html: '<span class="code-keyword">await</span> dust.trace(ribbon);' },
    { at: 8.6, html: 'tree.tip = heart(dust);' },
    { at: 10.1, html: 'write(<span class="code-string">"Merry Christmas"</span>);' }
  ];
  codeLines.innerHTML = code.map(line => `<li>${line.html || '&nbsp;'}</li>`).join('');
  const lineNodes = Array.from(codeLines.children);

  function updateCode(time) {
    let active = 0;
    for (let i = 0; i < code.length; i++) {
      if (time >= code[i].at) active = i;
      lineNodes[i]?.classList.toggle('is-visible', time >= code[i].at);
    }
    if (active === lastCodeIndex) return;
    lineNodes[lastCodeIndex]?.classList.remove('is-active');
    lineNodes[active]?.classList.add('is-active');
    lastCodeIndex = active;
  }

  function resize() {
    const rect = stage.getBoundingClientRect();
    stageWidth = Math.max(1, rect.width);
    stageHeight = Math.max(1, rect.height);
    flowDpr = Math.min(window.devicePixelRatio || 1, 2);
    flowCanvas.width = Math.round(stageWidth * flowDpr);
    flowCanvas.height = Math.round(stageHeight * flowDpr);
    flow.setTransform(flowDpr, 0, 0, flowDpr, 0, 0);
    renderer?.resize(stageWidth, stageHeight, flowDpr);
  }

  function drawGlyph(character, x, y, size, opacity, index, time) {
    if (!character.trim() || opacity <= 0) return;
    flow.save();
    flow.globalAlpha = opacity;
    flow.translate(x, y);
    flow.font = `${size}px "WishFantasy", "KaiTi", serif`;
    flow.textAlign = 'center';
    flow.textBaseline = 'middle';
    flow.lineJoin = 'round';
    flow.lineWidth = Math.max(2, size * .14);
    flow.shadowColor = '#f77fbd';
    flow.shadowBlur = size * (.55 + .12 * Math.sin(time * 3 + index));
    flow.strokeStyle = 'rgba(27, 8, 29, .95)';
    flow.strokeText(character, 0, 0);
    const gradient = flow.createLinearGradient(0, -size * .6, 0, size * .6);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(.45, '#ffe0f1');
    gradient.addColorStop(1, '#f4a1ca');
    flow.fillStyle = gradient;
    flow.fillText(character, 0, 0);
    flow.restore();
  }

  function drawWishFlow(time, rotation, unit) {
    const appear = smooth(2.0, 3.2, time) * (1 - smooth(9.4, 10.7, time));
    if (appear <= 0 || !letters.length) return;
    const size = clamp(unit * .21, 15, 28);
    for (let i = 0; i < letters.length; i++) {
      const u = ((i / Math.max(letters.length, 12) + Math.max(0, time - 2) * .09) % 1 + 1) % 1;
      const angle = u * TAU * 4.7 + time * .12;
      const radius = 1.7 * Math.pow(1 - u, .9) + .15;
      if (Math.sin(angle + rotation) < .05) continue;
      const point = renderer.project(radius * Math.cos(angle), -2 + u * 4, radius * Math.sin(angle));
      if (!point || point.visible === false) continue;
      const fade = smooth(0, .08, u) * (1 - smooth(.9, 1, u));
      drawGlyph(letters[i], point.x, point.y, size, appear * fade * .92, i, time);
    }
  }

  function drawGift(x, y, size, colors, opacity) {
    const [front, side, lid, ribbon] = colors;
    const w = size * 1.34;
    const h = size;
    const depth = size * .24;
    flow.save();
    flow.globalAlpha = opacity;
    flow.shadowColor = front;
    flow.shadowBlur = size * .4;
    flow.fillStyle = side;
    flow.beginPath();
    flow.moveTo(x + w / 2, y - h);
    flow.lineTo(x + w / 2 + depth, y - h - depth * .35);
    flow.lineTo(x + w / 2 + depth, y - depth * .35);
    flow.lineTo(x + w / 2, y);
    flow.closePath();
    flow.fill();
    const body = flow.createLinearGradient(x - w / 2, y - h, x + w / 2, y);
    body.addColorStop(0, lid);
    body.addColorStop(.42, front);
    body.addColorStop(1, side);
    flow.fillStyle = body;
    flow.fillRect(x - w / 2, y - h, w, h);
    flow.shadowBlur = 0;
    flow.strokeStyle = 'rgba(18, 6, 22, .85)';
    flow.lineWidth = Math.max(1, size * .035);
    flow.strokeRect(x - w / 2, y - h, w, h);
    flow.fillStyle = lid;
    flow.fillRect(x - w * .56, y - h - size * .16, w * 1.12, size * .24);
    flow.fillStyle = ribbon;
    flow.fillRect(x - w * .115, y - h - size * .16, w * .23, h + size * .16);
    flow.fillRect(x - w * .56, y - h * .5, w * 1.12, size * .13);
    flow.strokeStyle = ribbon;
    flow.lineWidth = Math.max(1.2, size * .1);
    flow.lineCap = 'round';
    flow.beginPath();
    flow.moveTo(x, y - h - size * .13);
    flow.bezierCurveTo(x - size * .75, y - h - size * .55, x - size * .8, y - h + size * .12, x, y - h - size * .13);
    flow.bezierCurveTo(x + size * .75, y - h - size * .55, x + size * .8, y - h + size * .12, x, y - h - size * .13);
    flow.stroke();
    flow.restore();
  }

  function drawGifts(time) {
    const opacity = smooth(8.7, 10.6, time);
    if (opacity <= 0) return;
    const base = renderer.project(0, -2, 0);
    if (!base) return;
    const unit = base.scale;
    const s = clamp(unit * .27, 18, 45);
    const boxes = [
      [-1.48, .24, .78, ['#2d796d', '#194e49', '#80c9b5', '#ffde91']],
      [-.59, .48, 1.06, ['#b24e79', '#6a2b50', '#e49ab8', '#fff0b9']],
      [.57, .42, 1.12, ['#b67852', '#78472f', '#edbd8e', '#fbe8aa']],
      [1.49, .22, .83, ['#735998', '#493666', '#b79ad0', '#f9df9a']]
    ];
    for (const [dx, dy, scale, color] of boxes) {
      drawGift(base.x + dx * unit, base.y + dy * unit, s * scale, color, opacity);
    }
  }

  function drawOverlay(time, rotation) {
    flow.clearRect(0, 0, stageWidth, stageHeight);
    if (!started) return;
    const center = renderer.project(0, 0, 0);
    const unit = center ? Math.max(60, center.scale) : stageHeight * .15;
    if (!reducedMotion) drawWishFlow(time, rotation, unit);
    drawGifts(time);
  }

  function startWish(value) {
    wish = normalizeWish(value);
    if (!wish) return;
    letters = [...wish];
    wishCaption.textContent = wish;
    wishCaption.hidden = false;
    welcome.hidden = true;
    codePanel.hidden = false;
    messagePanel.hidden = false;
    messagePanel.classList.remove('is-visible');
    finishButton.hidden = true;
    started = true;
    renderer.start();
    if (reducedMotion) renderer.setReducedMotion(true);
    wishInput.blur();
    if (reducedMotion) {
      updateCode(12);
      messagePanel.classList.add('is-visible');
      if (!isShared) finishButton.hidden = false;
    }
  }

  function buildShareLink() {
    const url = new URL(SHARE_URL);
    url.searchParams.set('wish', wish);
    return url.href;
  }

  function frame(now) {
    renderer.render(now);
    const metrics = renderer.getMetrics();
    const time = metrics.time || 0;
    if (started) {
      drawOverlay(time, metrics.rotation || 0);
      if (!reducedMotion) {
        updateCode(time);
        if (time >= 10.2) messagePanel.classList.add('is-visible');
        if (!isShared && time >= 11.4) finishButton.hidden = false;
      }
    }
    requestAnimationFrame(frame);
  }

  wishInput.addEventListener('input', () => {
    wishCount.textContent = `${[...wishInput.value].length} / 60`;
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
  window.addEventListener('resize', resize);

  try {
    try {
      renderer = new window.TreeParticleScene(sceneCanvas);
    } catch (webglError) {
      console.warn('WebGL renderer unavailable:', webglError);
      const replacement = sceneCanvas.cloneNode(false);
      sceneCanvas.replaceWith(replacement);
      sceneCanvas = replacement;
    }
    if (!renderer?.available) renderer = new window.CanvasParticleScene(sceneCanvas);
    if (!renderer.available) throw new Error('Canvas renderer is unavailable');
    resize();
    if (isShared) startWish(sharedWish);
    requestAnimationFrame(frame);
  } catch (error) {
    console.error(error);
    welcome.querySelector('.intro').textContent = '当前浏览器无法启动粒子效果，请用最新版 Edge 或 Chrome 打开。';
    wishForm.querySelector('button').disabled = true;
  }
})();

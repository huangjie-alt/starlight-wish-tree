(() => {
  'use strict';

  let sceneCanvas = document.getElementById('scene');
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
  const SHARE_URL = 'https://huangjie-alt.github.io/starlight-wish-tree/';
  let renderer;
  let wish = '';
  let wishCharacters = [];
  let started = false;
  let lastCodeIndex = -1;
  const MESSAGE_ENTER_AT = 9.3;
  const WISH_REVEAL_AT = 10.15;
  const SECONDS_PER_CHARACTER = .085;

  function normalizeWish(value) {
    return [...String(value || '')
      .replace(/[\u0000-\u001f\u007f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()].slice(0, 60).join('');
  }

  const code = [
    { at: 0, html: '<span class="code-comment">// Christmas Eve</span>' },
    { at: .45, html: '<span class="code-keyword">const</span> wish = readMessage();' },
    { at: .9, html: '' },
    { at: 1.1, html: '<span class="code-keyword">const</span> light = pinkBox.open();' },
    { at: 1.8, html: '<span class="code-keyword">await</span> light.spiralUp();' },
    { at: 3.0, html: '<span class="code-keyword">const</span> galaxy = light.bloom();' },
    { at: 4.0, html: 'galaxy.formBase();' },
    { at: 4.9, html: '' },
    { at: 5.1, html: 'tree.growFrom(galaxy);' },
    { at: 6.5, html: '<span class="code-keyword">await</span> light.traceBranches();' },
    { at: 8.7, html: 'tree.tip = starlight();' },
    { at: 9.7, html: 'write(<span class="code-string">"Merry Christmas"</span>);' }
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
    renderer?.resize(Math.max(1, rect.width), Math.max(1, rect.height),
      Math.min(window.devicePixelRatio || 1, 2));
  }

  function startWish(value) {
    wish = normalizeWish(value);
    if (!wish) return;
    wishCharacters = [...wish];
    wishCaption.textContent = reducedMotion ? wish : '';
    wishCaption.hidden = false;
    welcome.hidden = true;
    stage.classList.add('is-playing');
    codePanel.hidden = false;
    messagePanel.hidden = false;
    messagePanel.classList.remove('is-visible');
    finishButton.hidden = true;
    started = true;
    renderer.start();
    if (reducedMotion) renderer.setReducedMotion(true);
    wishInput.blur();
    if (reducedMotion) {
      updateCode(16);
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
    if (started && !reducedMotion) {
      const time = renderer.getMetrics().time || 0;
      updateCode(time);
      if (time >= MESSAGE_ENTER_AT) messagePanel.classList.add('is-visible');
      if (time >= WISH_REVEAL_AT) {
        const visibleCount = Math.min(wishCharacters.length,
          Math.floor((time - WISH_REVEAL_AT) / SECONDS_PER_CHARACTER) + 1);
        if ([...wishCaption.textContent].length !== visibleCount) {
          wishCaption.textContent = wishCharacters.slice(0, visibleCount).join('');
        }
      }
      const finishedAt = Math.max(12.2,
        WISH_REVEAL_AT + wishCharacters.length * SECONDS_PER_CHARACTER + .75);
      if (!isShared && time >= finishedAt) finishButton.hidden = false;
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

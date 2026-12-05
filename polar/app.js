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
  const messageSign = document.getElementById('messageSign');
  const codePanel = document.getElementById('codePanel');
  const codeLines = document.getElementById('codeLines');
  const copyLink = document.getElementById('copyLink');
  const saveGift = document.getElementById('saveGift');
  const closeShare = document.getElementById('closeShare');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const params = new URLSearchParams(window.location.search);
  const giftToken = document.querySelector('meta[name="gift-token"]')?.content || params.get('s');
  const sharedWish = normalizeWish((giftToken && window.WishLinks.decode(giftToken)) || params.get('wish'));
  const SHARE_URL = 'https://huangjie-alt.github.io/starlight-wish-tree/polar/';
  let renderer;
  let wish = '';
  let wishLineNodes = [];
  let started = false;
  let lastCodeIndex = -1;
  const { VORTEX, METEOR, IMPACT } = window.WishPostModel;
  const MESSAGE_ENTER_AT = IMPACT + .65;
  const WISH_REVEAL_AT = MESSAGE_ENTER_AT + 1.65;
  const SECONDS_PER_LINE = .85;

  function normalizeWish(value) {
    return [...String(value || '')
      .replace(/\r\n?/g, '\n')
      .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ')
      .replace(/[^\S\n]+/g, ' ')
      .replace(/ *\n */g, '\n')
      .replace(/\n{2,}/g, '\n')
      .trim()].slice(0, 60).join('');
  }

  function splitWishLines(value) {
    const lines = [];
    for (const paragraph of value.split('\n')) {
      const remaining = [...paragraph];
      while (remaining.length > 22) lines.push(remaining.splice(0, 22).join(''));
      if (remaining.length) lines.push(remaining.join(''));
    }
    return lines.length > 6 ? [...lines.slice(0, 5), lines.slice(5).join(' ')] : lines;
  }

  const code = [
    { at: 0, html: '<span class="code-comment">// Christmas Eve</span>' },
    { at: 0, html: '<span class="code-keyword">const</span> wish = readMessage();' },
    { at: 0, html: '' },
    { at: 0, html: '<span class="code-keyword">const</span> turns = 5.4;' },
    { at: 0, html: '<span class="code-keyword">const</span> strands = 3;' },
    { at: 0, html: `<span class="code-keyword">const</span> dust = scatter(${window.WishPostModel.INNER_COUNT});` },
    { at: 0, html: '<span class="code-keyword">const</span> tree = pine(strands, turns);' },
    { at: 0, html: '' },
    { at: .15, html: 'ground.rings(16);' },
    { at: VORTEX, html: 'tree.riseFrom(dust);' },
    { at: METEOR, html: 'meteor.flyTo(tree.tip);' },
    { at: IMPACT, html: 'tree.tip.igniteStar();' },
    { at: MESSAGE_ENTER_AT, html: 'write(<span class="code-string">"Merry Christmas"</span>);' }
  ];
  codeLines.innerHTML = code.map(line => `<li>${line.html || '&nbsp;'}</li>`).join('');
  const lineNodes = Array.from(codeLines.children);

  function updateCode(time) {
    let active = -1;
    for (let i = 0; i < code.length; i++) {
      if (i >= 8 && time >= code[i].at) active = i;
      lineNodes[i]?.classList.toggle('is-visible', time >= code[i].at);
    }
    if (active === lastCodeIndex) return;
    lineNodes[lastCodeIndex]?.classList.remove('is-active');
    lineNodes[active]?.classList.add('is-active');
    lastCodeIndex = active;
  }

  let drawWidth, drawHeight, drawDpr;
  function resize() {
    // A portrait phone may rotate this element in CSS. The canvas draws in
    // the stage's local axes, before that transform is applied.
    const width = Math.max(1, stage.clientWidth), height = Math.max(1, stage.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!renderer || (width === drawWidth && height === drawHeight && dpr === drawDpr)) return;
    renderer.resize(width, height, dpr);
    drawWidth = width;
    drawHeight = height;
    drawDpr = dpr;
  }

  function startWish(value) {
    if (started) return;
    wish = normalizeWish(value);
    if (!wish) return;
    wishInput.blur();
    wishCaption.innerHTML = '';
    wishLineNodes = splitWishLines(wish).map(line => {
      const element = document.createElement('span');
      element.className = 'wish-line';
      element.textContent = line;
      wishCaption.appendChild(element);
      return element;
    });
    wishCaption.hidden = false;
    welcome.hidden = true;
    stage.classList.add('is-playing');
    codePanel.hidden = false;
    messagePanel.hidden = false;
    messagePanel.classList.remove('is-visible');
    messageSign.classList.remove('is-visible');
    finishButton.hidden = true;
    started = true;
    resize();
    renderer.start();
    if (reducedMotion) renderer.setReducedMotion(true);
    if (reducedMotion) {
      updateCode(20);
      messagePanel.classList.add('is-visible');
      wishLineNodes.forEach(line => line.classList.add('is-visible'));
      messageSign.classList.add('is-visible');
      if (!sharedWish) finishButton.hidden = false;
    }
  }

  function buildShareLink() {
    const url = new URL(SHARE_URL);
    url.searchParams.set('s', window.WishLinks.encode(wish));
    return url.href;
  }

  function frame(now) {
    renderer.render(now);
    if (started && !reducedMotion) {
      const time = renderer.getMetrics().time || 0;
      updateCode(time);
      if (time >= MESSAGE_ENTER_AT) messagePanel.classList.add('is-visible');
      wishLineNodes.forEach((line, index) => {
        if (time >= WISH_REVEAL_AT + index * SECONDS_PER_LINE) {
          line.classList.add('is-visible');
        }
      });
      const signAt = WISH_REVEAL_AT + Math.max(0, wishLineNodes.length - 1) * SECONDS_PER_LINE + 1;
      if (time >= signAt) messageSign.classList.add('is-visible');
      const finishedAt = signAt + 1.1;
      if (!sharedWish && time >= finishedAt) finishButton.hidden = false;
    }
    requestAnimationFrame(frame);
  }

  wishInput.addEventListener('input', () => {
    wishCount.textContent = `${[...wishInput.value].length} / 60`;
  });
  wishCount.textContent = `${[...wishInput.value].length} / 60`;
  wishForm.addEventListener('submit', event => {
    event.preventDefault();
    startWish(wishInput.value);
  });
  finishButton.addEventListener('click', () => {
    shareLink.value = buildShareLink();
    const qrWrap = document.getElementById('shareQrWrap');
    if (qrWrap) {
      qrWrap.hidden = true;
      try {
        const canvas = document.createElement('canvas');
        if (window.WishQR.draw(canvas, shareLink.value)) {
          const imageUrl = canvas.toDataURL('image/png');
          document.getElementById('shareQrImage').src = imageUrl;
          document.getElementById('saveQr').href = imageUrl;
          qrWrap.hidden = false;
        }
      } catch {
        // The playback link can still be copied when canvas export is unavailable.
        qrWrap.hidden = true;
      }
    }
    shareStatus.textContent = '';
    sharePanel.hidden = false;
    window.WishGiftFile.prepare().catch(() => {});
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
      shareStatus.textContent = '链接已选中，可使用设备的复制功能。';
    }
  });
  saveGift.addEventListener('click', async () => {
    if (saveGift.disabled) return;
    saveGift.disabled = true;
    shareStatus.textContent = '正在生成 HTML 贺卡…';
    try {
      const file = await window.WishGiftFile.save(window.WishLinks.encode(wish));
      const download = document.createElement('a');
      download.href = file.url;
      download.download = file.filename;
      download.textContent = '下载 HTML 贺卡';
      shareStatus.textContent = '贺卡已生成。';
      shareStatus.appendChild(download);
    } catch {
      shareStatus.textContent = '暂时无法生成贺卡，请重试或复制分享链接。';
    } finally {
      saveGift.disabled = false;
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
  if (window.ResizeObserver) new window.ResizeObserver(resize).observe(stage);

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
    if (sharedWish) startWish(sharedWish);
    requestAnimationFrame(frame);
  } catch (error) {
    console.error(error);
    welcome.hidden = false;
    welcome.querySelector('.intro').textContent = '当前浏览器无法启动粒子效果，请用最新版 Edge 或 Chrome 打开。';
    wishForm.querySelector('button').disabled = true;
  } finally {
    document.documentElement.classList.remove('opening-gift');
  }
})();

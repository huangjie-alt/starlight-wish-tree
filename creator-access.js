(() => {
  'use strict';

  function bytes(encoded) {
    return Uint8Array.from(atob(encoded), ch => ch.charCodeAt(0));
  }

  async function unlockForm(code) {
    const {iterations, salt, iv, data} = window.WishCreatorPayload;
    const crypto = window.crypto.subtle;
    const source = await crypto.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.deriveKey({name: 'PBKDF2', hash: 'SHA-256', iterations, salt: bytes(salt)},
      source, {name: 'AES-GCM', length: 256}, false, ['decrypt']);
    const html = await crypto.decrypt({name: 'AES-GCM', iv: bytes(iv)}, key, bytes(data));
    const template = document.createElement('template');
    template.innerHTML = new TextDecoder().decode(html);
    return template.content;
  }

  function open(startPage) {
    const params = new URLSearchParams(window.location.search);
    const token = document.querySelector('meta[name="gift-token"]')?.content || params.get('s');
    const wish = window.WishLinks.normalize((token && window.WishLinks.decode(token)) || params.get('wish'));
    const form = document.getElementById('creatorGate');
    if (wish) {
      form.hidden = true;
      startPage(wish);
      return;
    }
    document.documentElement.classList.remove('opening-gift');
    const input = document.getElementById('creatorPin');
    const status = document.getElementById('creatorStatus');
    const button = form.querySelector('button');
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (button.disabled) return;
      if (!/^\d{4}$/.test(input.value)) {
        status.textContent = '请输入四位数字制作口令。';
        input.focus();
        return;
      }
      if (!window.crypto?.subtle || !window.WishCreatorPayload) {
        status.textContent = '制作页未能加载。请用系统浏览器打开原制作链接，再试一次。';
        return;
      }
      button.disabled = true;
      status.textContent = '正在解锁…';
      let editor;
      try {
        editor = await unlockForm(input.value);
      } catch (error) {
        button.disabled = false;
        status.textContent = error.name === 'OperationError' ? '口令不正确，请重新输入。' : '解锁失败，请刷新后重试。';
        input.focus();
        input.select();
        return;
      }
      input.value = '';
      form.replaceWith(editor);
      startPage('');
      document.getElementById('wishInput').focus();
    });
  }

  window.WishCreatorAccess = Object.freeze({open});
})();

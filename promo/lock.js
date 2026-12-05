(() => {
  'use strict';
  const status = document.querySelector('#unlock-status');
  const form = document.querySelector('#unlock-form');
  const bundle = document.body.dataset.bundle;
  const bundleRoot = bundle ? new URL(bundle, location.href) : null;
  const pageTitle = document.title;
  const iterations = 600000;

  function keyBytes(text) {
    return Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  }

  async function readFile(url) {
    const response = await fetch(url, {cache:'no-cache'});
    if (!response.ok) throw new Error('File unavailable');
    return new Uint8Array(await response.arrayBuffer());
  }

  async function decrypt(bytes, secret, password) {
    if (bytes[0] !== 1 || bytes.length < 46) throw new Error('Unsupported file');
    const subtle = window.crypto.subtle;
    const salt = bytes.slice(1, 17);
    const iv = bytes.slice(17, 29);
    let key;
    if (password) {
      const material = await subtle.importKey('raw', new TextEncoder().encode(secret), 'PBKDF2', false, ['deriveKey']);
      key = await subtle.deriveKey({name:'PBKDF2', hash:'SHA-256', salt, iterations}, material,
        {name:'AES-GCM', length:256}, false, ['decrypt']);
    } else {
      key = await subtle.importKey('raw', keyBytes(secret), 'AES-GCM', false, ['decrypt']);
    }
    const html = await subtle.decrypt({name:'AES-GCM', iv}, key, bytes.subarray(29));
    return new TextDecoder().decode(html);
  }

  async function readView(url, key) {
    if (!/^[A-Za-z0-9_-]{43}$/.test(key)) throw new Error('Invalid share key');
    const payload = bundleRoot ? new URL('view.enc', bundleRoot) : url;
    return decrypt(await readFile(payload), key, false);
  }

  function openPage(html) {
    document.open();
    document.write(html);
    document.close();
    if (bundleRoot) document.title = pageTitle;
  }

  window.PromoTest = Object.freeze({readView});
  if (!window.crypto?.subtle) {
    status.textContent = '请用手机系统浏览器打开 HTTPS 贺卡链接。';
    if (form) form.querySelector('button').disabled = true;
    return;
  }

  if (!form) {
    const shareKey = new URLSearchParams(location.hash.slice(1)).get('k') || '';
    readView(new URL('../view.enc', location.href), shareKey).then(openPage).catch(() => {
      status.textContent = '贺卡链接未能打开，请复制完整链接或重新扫码。';
    });
    return;
  }

  const input = document.querySelector('#pin');
  const button = form.querySelector('button');
  let payload;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    status.textContent = '正在解锁…';
    try {
      payload ??= await readFile(new URL('page.enc', bundleRoot || location.href));
      const html = await decrypt(payload, input.value, true);
      input.value = '';
      openPage(html);
    } catch (error) {
      status.textContent = error.name === 'OperationError' ? '密码不正确，请重试。' : '贺卡未能加载，请重试。';
      input.focus();
      input.select();
    } finally {
      button.disabled = false;
    }
  });
})();

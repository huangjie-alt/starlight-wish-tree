(() => {
  'use strict';

  const emptyToken = /<meta\s+name="gift-token"\s+content=""\s*\/?>/i;
  const standalone = document.documentElement.hasAttribute('data-wish-standalone');
  // Capture the original authoring markup before app.js edits the stage.
  // The large inline styles and scripts are reused verbatim in the saved gift.
  const initialMain = standalone ? document.querySelector('main.screen').outerHTML : null;
  const initialHead = standalone ? document.head.outerHTML : null;
  let template = '';
  let pending;
  let lastGift;

  function prepare() {
    if (template) return Promise.resolve();
    if (standalone) {
      const scripts = Array.from(document.querySelectorAll('body > script[data-card-script]'),
        script => script.outerHTML).join('\n');
      template = '<!doctype html>\n<html lang="zh-CN" data-wish-standalone>' +
        initialHead + '\n<body>\n' + initialMain + '\n' + scripts + '\n</body>\n</html>';
      return Promise.resolve();
    }
    if (!pending) {
      const url = new URL('gift-template.html', document.baseURI);
      pending = fetch(url, {credentials: 'same-origin'})
        .then(response => {
          if (!response.ok) throw Error('获取贺卡文件失败');
          return response.text();
        })
        .then(html => {
          if (!emptyToken.test(html) || !/<html\b[^>]*\bdata-wish-standalone\b/i.test(html)) {
            throw Error('贺卡文件不完整');
          }
          template = html;
        })
        .finally(() => { pending = undefined; });
    }
    return pending;
  }

  async function save(token) {
    if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{1,321}$/.test(token) ||
        !window.WishLinks.decode(token)) throw Error('祝福内容无效');
    if (!lastGift || lastGift.token !== token) {
      if (!template) await prepare();
      const html = template.replace(emptyToken, '<meta name="gift-token" content="' + token + '">');
      if (html === template) throw Error('贺卡缺少祝福内容');
      const file = new Blob([html], {type: 'text/html;charset=utf-8'});
      const url = URL.createObjectURL(file);
      if (lastGift) URL.revokeObjectURL(lastGift.url);
      const filename = document.querySelector('.polar-ornaments') ? '极夜圣诞贺卡.html' : '星光圣诞贺卡.html';
      lastGift = {token, url, filename};
    }
    const link = document.createElement('a');
    link.href = lastGift.url;
    link.download = lastGift.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    return {url: lastGift.url, filename: lastGift.filename};
  }

  window.WishGiftFile = Object.freeze({prepare, save});
})();

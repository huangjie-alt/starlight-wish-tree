(() => {
  'use strict';

  // IDs and phrase positions are part of existing links; only append new entries.
  const presets = [
    '圣诞快乐！\n但愿这个冬天，爱与好运同在，\n在无法预料的未来里，我们平安就好。\n祝眉目舒展，顺问冬安。',
    '圣诞快乐'
  ];
  const phrases = [
    '圣诞快乐', '但愿这个冬天', '爱与好运同在', '在无法预料的未来里', '我们平安就好',
    '祝眉目舒展', '顺问冬安', '平安夜', '圣诞节', '新年快乐', '心想事成', '万事如意',
    '平安喜乐', '身体健康', '岁岁平安', '天天开心', '心愿成真', '愿你', '祝你', '我们',
    '一起', '永远', '快乐', '平安', '喜欢', '幸福', '好运', '冬天', '明年', '圣诞树',
    '亲爱的', '爱你', '，', '。', '！', '🎄', '🎁', '❤️', 'Merry Christmas'
  ];
  const byLength = phrases.map((phrase, id) => ({phrase, id}))
    .sort((a, b) => b.phrase.length - a.phrase.length);

  function normalize(value) {
    return [...String(value || '')
      .replace(/\r\n?/g, '\n')
      .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ')
      .replace(/[^\S\n]+/g, ' ')
      .replace(/ *\n */g, '\n')
      .replace(/\n{2,}/g, '\n')
      .trim()].slice(0, 60).join('');
  }

  function validWish(text) {
    if (typeof text !== 'string' || !text || text.length > 120) return false;
    const chars = Array.from(text);
    return chars.length <= 60 && chars.every(char => {
      const scalar = char.codePointAt(0);
      return scalar < 0xd800 || scalar > 0xdfff;
    });
  }

  function base64url(bytes) {
    return btoa(String.fromCharCode(...bytes))
      .replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  }

  // 0xff cannot occur in UTF-8, so a marker and one dictionary index can
  // coexist with any literal Unicode text without an escaping convention.
  function packPhrases(text) {
    const bytes = [];
    const utf8 = new TextEncoder();
    let start = 0, pos = 0;
    while (pos < text.length) {
      const hit = byLength.find(entry => text.startsWith(entry.phrase, pos));
      if (!hit) {
        pos++;
        continue;
      }
      bytes.push(...utf8.encode(text.slice(start, pos)), 255, hit.id);
      pos += hit.phrase.length;
      start = pos;
    }
    bytes.push(...utf8.encode(text.slice(start)));
    return bytes;
  }

  function unpackPhrases(bytes) {
    const utf8 = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true});
    let text = '', start = 0;
    for (let pos = 0; pos < bytes.length; pos++) {
      if (bytes[pos] !== 255) continue;
      text += utf8.decode(bytes.subarray(start, pos));
      const phrase = phrases[bytes[++pos]];
      if (phrase === undefined) return '';
      text += phrase;
      start = pos + 1;
    }
    return text + utf8.decode(bytes.subarray(start));
  }

  function encode(text) {
    if (!validWish(text)) return '';
    const preset = presets.indexOf(text);
    if (preset >= 0) return String(preset + 1);
    const wide = [];
    for (let i = 0; i < text.length; i++) {
      const unit = text.charCodeAt(i);
      wide.push(unit >> 8, unit & 255);
    }
    const candidates = ['p' + base64url(packPhrases(text)), 'w' + base64url(wide)];
    if (/^[A-Za-z0-9 -]+$/.test(text)) candidates.push('a' + text.replace(/ /g, '_'));
    return candidates.reduce((best, token) => token.length < best.length ? token : best);
  }

  function decode(token) {
    if (typeof token !== 'string' || token.length > 321 || !/^[A-Za-z0-9_-]+$/.test(token)) return '';
    if (/^[1-9]\d*$/.test(token)) return presets[Number(token) - 1] || '';
    const payload = token.slice(1);
    if (!payload) return '';
    if (token[0] === 'a') return payload.length <= 60 ? payload.replace(/_/g, ' ') : '';
    if (token[0] !== 'p' && token[0] !== 'w') return '';
    try {
      const binary = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
      const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
      if (base64url(bytes) !== payload) return '';
      let text = '';
      if (token[0] === 'p') {
        text = unpackPhrases(bytes);
      } else {
        if (bytes.length % 2 !== 0) return '';
        for (let i = 0; i < bytes.length; i += 2) text += String.fromCharCode(bytes[i] * 256 + bytes[i + 1]);
      }
      return validWish(text) ? text : '';
    } catch {
      return '';
    }
  }

  window.WishLinks = Object.freeze({encode, decode, normalize});
})();

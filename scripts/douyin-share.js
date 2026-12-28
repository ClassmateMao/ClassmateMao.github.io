'use strict';

const DOUYIN_ICON = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24"><path fill="currentColor" d="M16.6 5.82s.51.5 0 0A4.278 4.278 0 0 1 15.54 3h-3.09v12.4a2.592 2.592 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6c0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64c0 3.33 2.76 5.7 5.69 5.7c3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48"/></svg>';

const DOUYIN_BUTTON = `<a class="social share-item douyin ui-interactive is-icon-only" role="button" tabindex="0" onclick="document.getElementById('share-qrcode')?.classList.remove('display');util.toggle('share-douyin')" aria-label="分享: 抖音" title="抖音二维码"><span class="share-item__icon ui-icon">${DOUYIN_ICON}</span></a>`;

const DOUYIN_CARD = '<div class="share-qrcode share-douyin-qr" id="share-douyin" style="opacity:0;height:0"><img src="/images/douyin-qr.png" data-fancybox="douyin-qr" alt="小蜡笔新不新 · 抖音号 28332017102" loading="lazy"/></div>';

hexo.extend.filter.register('after_render:html', function (html) {
  if (typeof html !== 'string' || !html.includes('id="share"')) {
    return html;
  }

  // Ensure clicking QR code hides Douyin card first
  html = html.replace(
    /onclick="util\.toggle\(&quot;share-qrcode&quot;\)"/g,
    'onclick="document.getElementById(\'share-douyin\')?.classList.remove(\'display\');util.toggle(\'share-qrcode\')"'
  );

  // Append Douyin icon button inside the share social-wrap
  html = html.replace(
    /(<div class="article-share[\s\S]*?<div class="social-wrap dis-select">)([\s\S]*?)(<\/div>)/,
    function (match, open, inner, close) {
      if (inner.includes('share-item douyin')) return match;
      return `${open}${inner}${DOUYIN_BUTTON}${close}`;
    }
  );

  // Append Douyin QR card right after #share-qrcode
  html = html.replace(
    /(<div class="share-qrcode" id="share-qrcode"[^>]*>[\s\S]*?<\/div>)/,
    function (match) {
      return `${match}${DOUYIN_CARD}`;
    }
  );

  return html;
}, 10);

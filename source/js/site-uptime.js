(function () {
  // 建站上线时间（与首页欢迎文发布时间一致）
  const LAUNCH_MS = new Date('2026-12-28T18:00:00+08:00').getTime();

  function pad(n) {
    return String(n).padStart(2, '0');
  }

  function formatUptime() {
    const diff = Math.max(0, Math.floor((Date.now() - LAUNCH_MS) / 1000));
    const days = Math.floor(diff / 86400);
    const hours = Math.floor((diff % 86400) / 3600);
    const minutes = Math.floor((diff % 3600) / 60);
    const seconds = diff % 60;
    return `本站已稳定运行 ${days} 天 ${pad(hours)} 小时 ${pad(minutes)} 分 ${pad(seconds)} 秒`;
  }

  function render() {
    const el = document.getElementById('site-uptime');
    if (!el) return;
    const text = formatUptime();
    if (el.textContent !== text) {
      el.textContent = text;
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', render, { once: true });
  } else {
    render();
  }

  window.setInterval(render, 1000);
  window.addEventListener('popstate', function () {
    window.setTimeout(render, 120);
  });
})();

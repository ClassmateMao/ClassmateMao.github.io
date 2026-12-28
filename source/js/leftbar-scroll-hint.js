(function () {
  const THRESHOLD = 4;
  let currentEl = null;
  let resizeObserver = null;

  function updateMask(el) {
    if (!el) return;
    const canUp = el.scrollTop > THRESHOLD;
    const canDown = el.scrollTop + el.clientHeight < el.scrollHeight - THRESHOLD;
    el.setAttribute('data-scroll-up', canUp ? 'true' : 'false');
    el.setAttribute('data-scroll-down', canDown ? 'true' : 'false');
  }

  function onScroll() {
    updateMask(currentEl);
  }

  function bind() {
    const el = document.querySelector('.site-region--leftbar .site-region__zone--body');
    if (!el) return;
    if (el !== currentEl) {
      if (currentEl) currentEl.removeEventListener('scroll', onScroll);
      if (resizeObserver) resizeObserver.disconnect();
      currentEl = el;
      currentEl.addEventListener('scroll', onScroll, { passive: true });
      if (typeof ResizeObserver === 'function') {
        resizeObserver = new ResizeObserver(() => updateMask(currentEl));
        resizeObserver.observe(currentEl);
      }
    }
    updateMask(currentEl);
  }

  function scheduleBind() {
    window.requestAnimationFrame(bind);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scheduleBind, { once: true });
  } else {
    scheduleBind();
  }

  window.addEventListener('resize', scheduleBind, { passive: true });
  window.addEventListener('load', scheduleBind);

  const bodyObserver = new MutationObserver(scheduleBind);
  bodyObserver.observe(document.documentElement, { childList: true, subtree: true });
})();

'use strict';

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Run before Hexo's backtick_code_block (priority 10) so ```mermaid blocks become <pre class="mermaid">
hexo.extend.filter.register('before_post_render', function (data) {
  if (!data || typeof data.content !== 'string' || !data.content.includes('```mermaid')) {
    return data;
  }
  data.content = data.content.replace(
    /(^|\r?\n)```mermaid[ \t]*\r?\n([\s\S]*?)\r?\n```(?=\r?\n|$)/g,
    function (_, prefix, code) {
      return `${prefix}{% raw %}<pre class="mermaid">${escapeHtml(code.trim())}</pre>{% endraw %}`;
    }
  );
  return data;
}, 5);

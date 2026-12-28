'use strict';

hexo.extend.helper.register('popular_posts_json', function (options, currentPost) {
  const opts = options || {};
  const maxCount = Number(opts.maxCount) > 0 ? Number(opts.maxCount) : 5;
  const posts = hexo.locals.get('posts');
  if (!posts || typeof posts.toArray !== 'function') {
    return { json: [] };
  }

  const toNames = (list) => {
    if (!list) return new Set();
    const arr = typeof list.toArray === 'function' ? list.toArray() : (Array.isArray(list) ? list : []);
    return new Set(arr.map((item) => (typeof item === 'string' ? item : item && item.name)).filter(Boolean));
  };

  const currentId = currentPost && currentPost._id;
  const currentSource = currentPost && currentPost.source;
  const currentTags = toNames(currentPost && currentPost.tags);
  const currentCats = toNames(currentPost && currentPost.categories);
  const root = String(hexo.config.root || '/').replace(/\/?$/, '/');

  const scored = posts
    .toArray()
    .filter((post) => {
      if (!post || post.published === false || !post.path) return false;
      if (currentId && post._id === currentId) return false;
      if (currentSource && post.source === currentSource) return false;
      return true;
    })
    .map((post) => {
      let score = 0;
      for (const tag of toNames(post.tags)) {
        if (currentTags.has(tag)) score += 2;
      }
      for (const cat of toNames(post.categories)) {
        if (currentCats.has(cat)) score += 1;
      }
      const ts = post.date && typeof post.date.valueOf === 'function' ? post.date.valueOf() : 0;
      return { post, score, ts };
    })
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : b.ts - a.ts))
    .slice(0, maxCount)
    .map(({ post }) => ({
      title: String(post.title || ''),
      path: root + String(post.path).replace(/^\/+/, ''),
      img: String(post.cover || ''),
      excerpt: String(post.description || post.excerpt || ''),
      date: post.date && typeof post.date.format === 'function'
        ? post.date.format(hexo.config.date_format || 'YYYY-MM-DD')
        : ''
    }));

  return { json: scored };
});

document.querySelectorAll('[data-link]').forEach(a => {
  const key = a.dataset.link, url = (window.LINKS || {})[key];
  if (!url) return;
  a.href = key === 'email' ? 'mailto:' + url : url;
  a.hidden = false;
});

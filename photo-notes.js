/* Prefer local editorial assets. A preview branch can use the credited Pexels
   originals while those binary files are being added. Keep a readable fallback. */
(() => {
  const root = document.body;
  if (root.classList.contains('field-home')) {
    const local = 'assets/images/editorial/pexels-ron-lach-10607995.webp';
    const remote = 'https://images.pexels.com/photos/10607995/pexels-photo-10607995.jpeg?auto=compress&cs=tinysrgb&w=1600';
    const image = new Image();
    image.onload = () => root.style.setProperty('--forest-photograph', 'url("' + image.src + '")');
    image.onerror = () => {
      if (image.src !== remote) image.src = remote;
      else image.onerror = null;
    };
    image.src = local;
  }
  document.querySelectorAll('img[data-pexels-fallback]').forEach(img => {
    const fallback = () => {
      const url = img.dataset.pexelsFallback;
      if (url) {
        delete img.dataset.pexelsFallback;
        img.src = url;
      } else {
        img.removeEventListener('error', fallback);
        img.closest('figure')?.setAttribute('hidden','');
      }
    };
    img.addEventListener('error', fallback);
    if (img.complete && !img.naturalWidth) fallback();
  });
})();

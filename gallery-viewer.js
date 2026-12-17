// Progressive enhancement: the existing photo links still work without JavaScript.
(() => {
  if (!window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) return;
  const links = [...document.querySelectorAll('main figure > a[href]')].filter(a =>
    a.querySelector('img') && /\.(?:webp|jpg|jpeg|png)(?:[?#]|$)/i.test(a.getAttribute('href')) &&
    new URL(a.href, location.href).origin === location.origin);
  if (!links.length) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'gallery-viewer';
  dialog.setAttribute('aria-label', 'Photograph viewer');
  dialog.innerHTML = '<div class="gallery-viewer-toolbar"><p class="gallery-viewer-status" aria-live="polite"></p><button type="button" data-close>Close</button></div><figure><img alt=""><figcaption></figcaption></figure><div class="gallery-viewer-toolbar"><div class="gallery-viewer-controls"><button type="button" data-prev>Previous</button><button type="button" data-next>Next</button></div><a data-original target="_blank" rel="noopener">Open original</a></div>';
  document.body.append(dialog);
  const image = dialog.querySelector('img'), caption = dialog.querySelector('figcaption');
  const status = dialog.querySelector('.gallery-viewer-status');
  const prev = dialog.querySelector('[data-prev]'), next = dialog.querySelector('[data-next]');
  const original = dialog.querySelector('[data-original]'), close = dialog.querySelector('[data-close]');
  let group = [], index = 0, opener = null;
  const show = () => {
    const link = group[index], thumb = link.querySelector('img');
    image.alt = thumb.alt; image.src = link.href; original.href = link.href;
    caption.textContent = link.closest('figure').querySelector('figcaption')?.textContent.trim() || thumb.alt;
    status.textContent = (index + 1) + ' / ' + group.length;
    prev.disabled = index === 0; next.disabled = index === group.length - 1;
  };
  const step = offset => {
    const target = index + offset;
    if (target < 0 || target >= group.length) return;
    index = target; show();
  };
  for (const a of links) a.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const section = a.closest('.gallery-featured, .edition-plates, .notebook-grid, .photo-grid') || a.closest('details') || a.closest('main');
    group = links.filter(link => section.contains(link) && !link.closest('details:not([open])'));
    index = group.indexOf(a);
    if (index < 0) return;
    event.preventDefault(); opener = a; show(); dialog.showModal(); close.focus();
  });
  prev.addEventListener('click', () => step(-1)); next.addEventListener('click', () => step(1));
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); step(event.key === 'ArrowLeft' ? -1 : 1); }
  });
  dialog.addEventListener('close', () => { image.removeAttribute('src'); opener?.focus(); opener = null; });
})();

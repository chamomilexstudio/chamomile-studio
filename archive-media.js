/* Only one requested archival film plays at a time. No autoplay or stored state. */
document.addEventListener('play', event => {
  if (!event.target.matches?.('video.archive-video')) return;
  document.querySelectorAll('video.archive-video').forEach(video => {
    if (video !== event.target) video.pause();
  });
}, true);

/* The gallery remains silent until a visitor requests the artist's player. */
(() => {
  const toggle = document.getElementById('gallery-music-toggle');
  const container = document.getElementById('gallery-music-player');
  if (!toggle || !container) return;
  const close = () => {
    container.replaceChildren();
    container.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    toggle.textContent = 'Load player';
  };
  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    if (!container.hidden) { close(); return; }
    document.querySelectorAll('video.archive-video').forEach(video => video.pause());
    const frame = document.createElement('iframe');
    frame.title = 'Hey Moon · John Maus — official Bandcamp player';
    frame.src = 'https://bandcamp.com/EmbeddedPlayer/v=2/track=2095283683/size=small/bgcol=f0ede4/linkcol=304e3e/transparent=true/';
    frame.referrerPolicy = 'no-referrer';
    container.replaceChildren(frame);
    container.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    toggle.textContent = 'Close player';
  });
  document.addEventListener('play', event => {
    if (event.target.matches?.('video.archive-video') && !container.hidden) close();
  }, true);
})();

/* Reveal targets inside closed native disclosures, including deep links from other pages. */
if (document.body.classList.contains('section-gallery-curated')) {
  const revealFragment = hash => {
    if (!hash || hash === '#') return;
    let id;
    try { id = decodeURIComponent(hash.slice(1)); } catch { return; }
    const target = document.getElementById(id);
    if (!target) return;
    let ancestor = target;
    while (ancestor) {
      if (ancestor instanceof HTMLDetailsElement) ancestor.open = true;
      ancestor = ancestor.parentElement;
    }
    requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }));
  };
  window.addEventListener('hashchange', () => revealFragment(location.hash));
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (link && link.hash === location.hash) revealFragment(link.hash);
  });
  revealFragment(location.hash);
  document.addEventListener('toggle', event => {
    if (!(event.target instanceof HTMLDetailsElement) || event.target.open) return;
    event.target.querySelectorAll('video.archive-video').forEach(video => video.pause());
    const player = event.target.querySelector('#gallery-music-player');
    if (player && !player.hidden) document.getElementById('gallery-music-toggle').click();
  }, true);
}

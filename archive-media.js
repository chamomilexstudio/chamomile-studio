/* Only one requested archival film plays at a time. No autoplay or stored state. */
document.addEventListener('play', event => {
  if (!event.target.matches?.('video.archive-video')) return;
  document.querySelectorAll('video.archive-video').forEach(video => {
    if (video !== event.target) video.pause();
  });
}, true);

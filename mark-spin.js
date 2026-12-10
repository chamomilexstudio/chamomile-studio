(() => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  // Interior marks go home; keep the homepage's own scene switch intact.
  document.querySelectorAll('button.mark-spin').forEach(button => {
    const mark = button.querySelector('.gammadion');
    const home = button.closest('.wordmark')?.querySelector('span a[href]');
    if (!mark || !home) return;
    const link = document.createElement('a');
    link.className = button.className;
    link.href = home.href;
    link.setAttribute('aria-label', 'Home');
    link.title = 'Home';
    link.append(mark);
    button.replaceWith(link);
  });

  // Animate the arriving page, not the click. No animation on an external visit.
  window.addEventListener('pageshow', event => {
    if (reducedMotion.matches) return;
    const from = document.referrer;
    const internal = from && new URL(from).origin === location.origin &&
      new URL(from).pathname !== location.pathname;
    if (!internal && !event.persisted) return;
    document.querySelectorAll('.wordmark .gammadion').forEach(mark => {
      if (typeof mark.animate !== 'function') return;
      mark.getAnimations().forEach(animation => animation.cancel());
      mark.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
        { duration: 650, easing: 'ease-in-out' });
    });
  });
})();

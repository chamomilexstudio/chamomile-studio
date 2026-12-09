(() => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  document.querySelectorAll('.mark-spin').forEach(button => {
    const mark = button.querySelector('.gammadion');
    if (!mark) return;
    button.addEventListener('click', () => {
      mark.getAnimations().forEach(animation => animation.cancel());
      if (reducedMotion.matches) return;
      mark.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
        { duration: 420, easing: 'ease-out' });
    });
  });
})();

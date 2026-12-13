(() => {
  const button = document.querySelector('.daisy-switch');
  const status = document.querySelector('.theme-status');
  if (!button) return;
  // Load the light scene's curtain photograph only when the switch is approached or used.
  const curtain = document.querySelector('.secret-background');
  const readyCurtain = () => { if (curtain) curtain.classList.add('curtain-ready'); };
  for (const type of ['pointerenter', 'focus', 'touchstart']) {
    button.addEventListener(type, readyCurtain, { once: true, passive: true });
  }
  button.addEventListener('click', () => {
    readyCurtain();
    const sunny = document.body.classList.toggle('sunny-side');
    const mark = button.querySelector('.gammadion');
    if (mark && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      mark.getAnimations().forEach(animation => animation.cancel());
      mark.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
        { duration: 420, easing: 'ease-out' });
    }
    button.setAttribute('aria-pressed', String(sunny));
    button.title = sunny ? 'Switch to dark scene' : 'Switch to light scene';
    if (status) status.textContent = sunny ? 'Light scene.' : 'Dark scene.';
  });

  // Koliada season: from Holy Supper (Jan 6) to Theophany (Jan 19), in the visitor's own time zone,
  // the welcome line becomes a carol greeting and the asterisk becomes the eight-pointed Koliada star.
  const today = new Date();
  if (today.getMonth() === 0 && today.getDate() >= 6 && today.getDate() <= 19) {
    const greeting = document.querySelector('.home-koliada-greeting');
    const line = document.querySelector('.home-welcome');
    const star = document.querySelector('.gammadion path');
    if (greeting && line) line.replaceChildren(greeting.content.cloneNode(true));
    if (star) star.setAttribute('d', 'M16 5.5V26.5M5.5 16H26.5M8.6 8.6 23.4 23.4M23.4 8.6 8.6 23.4');
  }
})();

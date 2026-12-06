(() => {
  const button = document.querySelector('.daisy-switch');
  const status = document.querySelector('.theme-status');
  if (!button) return;
  button.addEventListener('click', () => {
    const sunny = document.body.classList.toggle('sunny-side');
    button.setAttribute('aria-pressed', String(sunny));
    button.title = sunny ? 'Switch to dark scene' : 'Switch to light scene';
    if (status) status.textContent = sunny ? 'Light scene.' : 'Dark scene.';
  });
})();

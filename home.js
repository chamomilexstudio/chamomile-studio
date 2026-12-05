(() => {
  const button = document.querySelector('.daisy-switch');
  const status = document.querySelector('.theme-status');
  if (!button) return;
  button.addEventListener('click', () => {
    const sunny = document.body.classList.toggle('sunny-side');
    button.setAttribute('aria-pressed', String(sunny));
    button.title = sunny ? 'Switch to night mode' : 'Switch to day mode';
    if (status) status.textContent = sunny ? 'Day mode.' : 'Night mode.';
  });
})();

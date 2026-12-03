(() => {
  const button = document.querySelector('.daisy-switch');
  const status = document.querySelector('.theme-status');
  if (!button) return;
  button.addEventListener('click', () => {
    const sunny = document.body.classList.toggle('sunny-side');
    button.setAttribute('aria-pressed', String(sunny));
    button.setAttribute('aria-label', sunny ? 'Return to the field notebook' : 'Reveal the sunny side');
    button.title = sunny ? 'Back to the field notebook' : 'A little secret…';
    if (status) status.textContent = sunny ? 'Sunny side revealed.' : 'Field notebook restored.';
  });
})();

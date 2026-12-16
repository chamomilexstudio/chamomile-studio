(() => {
  const buttons = [...document.querySelectorAll('.load-player')];
  const panel = document.getElementById('music-player');
  const container = document.getElementById('player-frame');
  const title = document.getElementById('player-track');
  const ids = new Set(['3922547206', '3666474117', '2095283683', '1779946536', '3428373555']);
  let active = null;
  function close() {
    container.replaceChildren(); panel.hidden = true; title.textContent = '';
    if (active) { active.setAttribute('aria-expanded','false'); active.focus(); active = null; }
  }
  for (const button of buttons) {
    button.hidden = false;
    button.addEventListener('click', () => {
      const id = button.dataset.track;
      if (!ids.has(id)) return;
      // Only after this deliberate click is any third-party media player created.
      // No autoplay permission, loading of hidden players, or copied audio.
      const frame = document.createElement('iframe');
      frame.title = `${button.dataset.title} — official Bandcamp player`;
      frame.src = `https://bandcamp.com/EmbeddedPlayer/v=2/track=${id}/size=small/bgcol=f0ede4/linkcol=304e3e/transparent=true/`;
      frame.referrerPolicy = 'no-referrer';
      if (active) active.setAttribute('aria-expanded', 'false');
      button.closest('.track-list li').append(panel);
      container.replaceChildren(frame);
      title.textContent = button.dataset.title;
      panel.hidden = false; active = button; button.setAttribute('aria-expanded', 'true');
      document.getElementById('close-player').focus({preventScroll:true});
      panel.scrollIntoView({block:'nearest', behavior:'instant'});
    });
  }
  document.getElementById('close-player').addEventListener('click', close);
})();

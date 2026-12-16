(() => {
  const buttons = [...document.querySelectorAll('.load-player')];
  const panel = document.getElementById('music-player');
  const container = document.getElementById('player-frame');
  const title = document.getElementById('player-track');
  const ids = new Set(['3922547206', '3666474117', '2095283683', '1779946536', '3428373555']);
  const albumIds = new Set(['1349219244','4070884389','4274823433','3469566062','1527935166','4281379520','2782518794','1204311381','3072658021','1926736011','3077286953','2005246082','2377798194','498321792','156017615','2738830390','2638343106','4291079441','91127103','3791132477','3317028941']);
  let active = null;
  function close() {
    container.replaceChildren(); panel.hidden = true; title.textContent = '';
    if (active) { active.setAttribute('aria-expanded','false'); active.focus(); active = null; }
  }
  for (const button of buttons) {
    button.hidden = false;
    button.addEventListener('click', () => {
      const album = button.dataset.album;
      const id = album || button.dataset.track;
      if (!(album ? albumIds.has(id) : ids.has(id))) return;
      // Only after this deliberate click is any third-party media player created.
      // No autoplay permission, loading of hidden players, or copied audio.
      const frame = document.createElement('iframe');
      frame.title = `${button.dataset.title} — official Bandcamp player`;
      frame.src = `https://bandcamp.com/EmbeddedPlayer/v=2/${album ? 'album' : 'track'}=${id}/size=small/bgcol=f0ede4/linkcol=304e3e/transparent=true/`;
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

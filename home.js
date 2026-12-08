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

  const discovery = document.querySelector('.home-discovery');
  const navigation = document.querySelector('#home-navigation');
  const skip = document.querySelector('.skip');
  const milk = document.querySelector('.home-milk');
  const dancer = document.querySelector('.home-dancer');
  const audio = document.querySelector('.home-dance-audio');
  const wallpaperPhoto = document.querySelector('.party-wallpaper-photo');
  const welcome = document.querySelector('.home-welcome');
  const partyMessage = document.querySelector('.home-party-message');
  if (!discovery || !navigation || !milk || !dancer || !audio || !wallpaperPhoto || !welcome || !partyMessage) return;

  // The 172 frames are split across two sheets (16 columns x 6 rows each) so that
  // neither image exceeds the size limit phones place on a single picture.
  const sheets = dancer.dataset.frames.trim().split(/\s+/);
  const columns = 16;
  const rows = 6;
  const framesPerSheet = columns * rows;
  const frameCount = 172;
  let shownSheet = -1;
  const framesPerSecond = 20;
  // The music is about 140 beats per minute; the first beat lands 0.2 s in.
  // On every beat the body gets .is-beat for a moment: the wallpaper and the glow brighten.
  const beatSeconds = 60 / 140;
  const firstBeat = 0.2;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let lastBeat = -1;
  let beatTimer;
  let spriteReady;
  let loadedSprites; // keeps the decoded sheets in memory
  let wallpaperReady;
  let attempt = 0;
  let active = false;
  let nextFrame;
  let lastFrame = -1;

  const showFrame = () => {
    if (!active || dancer.hidden) return;
    const frame = calm.matches ? 0 : Math.floor(audio.currentTime * framesPerSecond) % frameCount;
    if (frame !== lastFrame) {
      const sheet = Math.floor(frame / framesPerSheet);
      if (sheet !== shownSheet) {
        dancer.style.backgroundImage = `url("${sheets[sheet]}")`;
        shownSheet = sheet;
      }
      const cell = frame % framesPerSheet;
      const column = cell % columns;
      const row = Math.floor(cell / columns);
      dancer.style.backgroundPosition = `${100 * column / (columns - 1)}% ${100 * row / (rows - 1)}%`;
      lastFrame = frame;
    }
    const beat = Math.floor((audio.currentTime - firstBeat) / beatSeconds);
    if (beat >= 0 && beat !== lastBeat && !calm.matches) {
      lastBeat = beat;
      document.body.classList.add('is-beat');
      clearTimeout(beatTimer);
      beatTimer = setTimeout(() => document.body.classList.remove('is-beat'), 110);
    }
    nextFrame = requestAnimationFrame(showFrame);
  };

  const stop = message => {
    if (!active) return;
    active = false;
    attempt++;
    cancelAnimationFrame(nextFrame);
    audio.pause();
    audio.muted = false;
    clearTimeout(beatTimer);
    dancer.hidden = true;
    milk.hidden = false;
    document.body.classList.remove('is-party', 'is-beat');
    lastBeat = -1;
    button.disabled = false;
    navigation.inert = false;
    welcome.hidden = false;
    partyMessage.hidden = true;
    discovery.setAttribute('aria-label', 'A little surprise');
    if (status) status.textContent = message;
  };

  const loadFrames = () => {
    if (!spriteReady) {
      // Decode both sheets before the dance starts, so switching between them never flickers.
      spriteReady = Promise.all(sheets.map(src => {
        const sprite = new Image();
        sprite.src = src;
        return sprite.decode().then(() => sprite);
      })).then(sprites => {
        loadedSprites = sprites;
        shownSheet = -1;
      }).catch(error => {
        spriteReady = undefined;
        throw error;
      });
    }
    return spriteReady;
  };

  const loadWallpaper = () => {
    if (!wallpaperReady) {
      wallpaperPhoto.src = wallpaperPhoto.dataset.src;
      wallpaperReady = wallpaperPhoto.decode().catch(error => {
        wallpaperReady = undefined;
        throw error;
      });
    }
    return wallpaperReady;
  };

  // Capture the exit click before it can follow a link or switch the theme.
  document.addEventListener('click', event => {
    if (!active) return;
    event.preventDefault();
    event.stopPropagation();
    stop('Original photograph restored.');
  }, true);

  document.addEventListener('keydown', event => {
    if (active && event.key === 'Escape') stop('Original photograph restored.');
  });

  discovery.addEventListener('click', async () => {
    const thisAttempt = ++attempt;
    active = true;
    if (status) status.textContent = 'Loading the surprise.';
    // Reserve playback within the click gesture, but keep it silent until the
    // decoded artwork is ready. Restart from the beginning for a synchronized reveal.
    audio.muted = true;
    discovery.focus({ preventScroll: true });
    discovery.setAttribute('aria-label', 'Cancel surprise');
    try {
      if (audio.currentTime !== 0) audio.currentTime = 0;
      const playback = audio.play();
      await Promise.all([playback, loadFrames(), loadWallpaper()]);
      if (!active || thisAttempt !== attempt) return;
      audio.currentTime = 0;
      lastFrame = -1;
      milk.hidden = true;
      dancer.hidden = false;
      if (navigation.contains(document.activeElement) || document.activeElement === skip) {
        discovery.focus({ preventScroll: true });
      }
      navigation.inert = true;
      document.body.classList.add('is-party');
      button.disabled = true;
      discovery.setAttribute('aria-label', 'Stop dance and show navigation');
      welcome.hidden = true;
      partyMessage.hidden = false;
      showFrame();
      audio.muted = false;
      if (status) status.textContent = calm.matches
        ? 'Still image and music. Click anywhere or press Escape to return.'
        : 'Surprise revealed. Click anywhere or press Escape to return.';
    } catch (error) {
      if (thisAttempt === attempt) {
        console.warn('Dance could not start:', error.name, error.message);
        stop('The surprise could not play.');
      }
    }
  });

  audio.addEventListener('ended', () => stop('Original photograph restored.'));
  audio.addEventListener('error', () => {
    if (active) console.warn('Dance audio error:', audio.error?.code, audio.error?.message);
    stop('The surprise could not play.');
  });
  window.addEventListener('pagehide', () => stop(''));

  // Start decoding on intentional exploration; no autoplay or eager page-load download.
  const prepare = () => { Promise.all([loadFrames(), loadWallpaper()]).catch(() => {}); };
  discovery.addEventListener('pointerenter', prepare);
  discovery.addEventListener('focus', prepare);

  discovery.hidden = false;
  discovery.closest('.home-greeting').classList.add('has-discovery');
})();

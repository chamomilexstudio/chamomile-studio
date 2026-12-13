/* Typing “nathalie” opens the Notebook dance once per visit. Sound is optional.
   Selecting the dancer swaps between the cutout and the original video. */
(() => {
  const template = document.getElementById('nathalie');
  if (!template) return;

  const fields = '#nb-search, #nb-title, #nb-body';
  const word = /(^|[^\p{L}])nathalie$/iu;   // the word, right before the caret
  const framesPerSecond = 20;
  const frameCount = 172;                    // 16 columns x 6 rows on each of two sheets
  const columns = 16;
  const rows = 6;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  let played = false;   // once per visit
  let framesReady;      // decoded frame sheets, shared between preparing and playing
  let keepSheets;       // keeps the decoded images in memory
  let bloom;

  const sheetsOf = scene => scene.querySelector('.nathalie-dancer').dataset.frames.trim().split(/\s+/);

  // Decode both frame sheets before the dance starts, so switching between them never flickers.
  const loadFrames = sources => {
    if (!framesReady) {
      framesReady = Promise.all(sources.map(src => {
        const sheet = new Image();
        sheet.src = src;
        return sheet.decode().then(() => sheet);
      })).then(sheets => { keepSheets = sheets; }).catch(error => {
        framesReady = undefined;
        throw error;
      });
    }
    return framesReady;
  };

  const removeBloom = () => { if (bloom) { bloom.remove(); bloom = undefined; } };

  // A small chamomile bloom in the margin beside the field, until the writer types again.
  const leaveBloom = field => {
    removeBloom();
    const box = field.getBoundingClientRect();
    bloom = document.createElement('span');
    bloom.className = 'nathalie-bloom';
    bloom.textContent = '✿';
    bloom.setAttribute('aria-hidden', 'true');
    bloom.style.top = `${box.top + scrollY + 4}px`;
    bloom.style.left = `${Math.max(4, box.left + scrollX - 22)}px`;
    document.body.append(bloom);
  };

  const play = field => {
    played = true;
    const caret = [field.selectionStart, field.selectionEnd];
    const scrollPosition = [scrollX, scrollY];
    const scene = template.content.firstElementChild.cloneNode(true);
    const dancer = scene.querySelector('.nathalie-dancer');
    const backgroundVideos = scene.querySelectorAll('.nathalie-hypno video');
    const audio = scene.querySelector('audio');
    const status = scene.querySelector('.nathalie-status');
    const original = scene.querySelector('.nathalie-original');
    const swap = scene.querySelector('.nathalie-swap');
    const sound = scene.querySelector('.nathalie-sound');
    swap.disabled = true;
    sound.disabled = true;
    const sheets = sheetsOf(scene);
    let active = true;
    let frame = -1;
    let sheet = -1;
    let nextFrame;
    let soundEnabled = false;

    const draw = () => {
      if (!active) return;
      const time = audio.currentTime;
      const now = calm.matches ? 0 : Math.floor(time * framesPerSecond) % frameCount;
      if (now !== frame) {
        const onSheet = Math.floor(now / (columns * rows));
        if (onSheet !== sheet) { dancer.style.backgroundImage = `url("${sheets[onSheet]}")`; sheet = onSheet; }
        const cell = now % (columns * rows);
        dancer.style.backgroundPosition =
          `${100 * (cell % columns) / (columns - 1)}% ${100 * Math.floor(cell / columns) / (rows - 1)}%`;
        frame = now;
      }
      if (!calm.matches && !audio.paused) nextFrame = requestAnimationFrame(draw);
    };

    let behind = [];   // the page behind the scene, made inert while it is open

    const end = () => {
      if (!active) return;
      active = false;
      cancelAnimationFrame(nextFrame);
      audio.pause();
      original.pause();
      backgroundVideos.forEach(video => video.pause());
      document.removeEventListener('keydown', onKey, true);
      scene.classList.add('is-leaving');
      setTimeout(() => {
        scene.remove();
        behind.forEach(element => { element.inert = false; });
        field.focus({ preventScroll: true });
        try { field.setSelectionRange(...caret); } catch { /* some fields have no caret */ }
        scrollTo(...scrollPosition);
        leaveBloom(field);
      }, calm.matches ? 0 : 900);
    };

    // Esc ends the scene without also leaving the Notebook's quiet-writing mode.
    // Tab and Shift+Tab move only between the scene's own buttons.
    const onKey = event => {
      if (event.key === 'Tab') {
        event.preventDefault();
        const buttons = [...scene.querySelectorAll('button:not([hidden]):not(:disabled)')];
        const here = buttons.indexOf(document.activeElement);
        const next = (here + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
        buttons[next].focus();
        return;
      }
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      end();
    };

    const setSound = () => {
      const showingOriginal = scene.classList.contains('is-original');
      audio.muted = !soundEnabled || showingOriginal;
      sound.textContent = soundEnabled ? 'Mute sound' : 'Play sound';
    };

    sound.addEventListener('click', event => {
      event.stopPropagation();
      soundEnabled = !soundEnabled;
      setSound();
      if (!soundEnabled || !audio.paused) return;
      audio.play().then(() => {
        cancelAnimationFrame(nextFrame);
        draw();
      }).catch(() => {
        soundEnabled = false;
        setSound();
        status.textContent = 'Sound could not play. You can still view the dance.';
      });
    });

    const restoreCutout = () => {
      scene.classList.remove('is-original');
      swap.setAttribute('aria-pressed', 'false');
      swap.setAttribute('aria-label', 'Show the original video');
      original.pause();
      sound.disabled = false;
      setSound();
      if (!calm.matches || soundEnabled) {
        audio.play().then(() => {
          if (active && !scene.classList.contains('is-original')) draw();
        }).catch(() => {});
      }
    };

    // Give the original video its own playback time, starting at the beginning.
    swap.addEventListener('click', event => {
      event.stopPropagation();
      if (scene.classList.contains('is-original')) {
        restoreCutout();
        return;
      }
      scene.classList.add('is-original');
      swap.setAttribute('aria-pressed', 'true');
      swap.setAttribute('aria-label', 'Show the cutout again');
      sound.disabled = true;
      audio.pause();
      cancelAnimationFrame(nextFrame);
      if (!original.getAttribute('src')) original.src = original.dataset.src;
      else original.currentTime = 0;
      original.play().catch(error => {
        if (!active || error.name === 'AbortError' || !scene.classList.contains('is-original')) return;
        restoreCutout();
        status.textContent = 'The original video could not play.';
      });
    });

    document.addEventListener('keydown', onKey, true);
    scene.addEventListener('click', end);
    audio.addEventListener('ended', end);
    audio.addEventListener('error', end);
    document.body.append(scene);
    if (!calm.matches) {
      backgroundVideos.forEach(video => {
        video.src = video.dataset.src;
        video.play().catch(() => {});
      });
    }
    // Everything behind the scene is inert while it is open, so Tab stays inside it.
    behind = [...document.body.children].filter(element => element !== scene && !element.inert);
    behind.forEach(element => { element.inert = true; });
    // The close button holds focus, so Enter or Space also returns to the writing.
    scene.querySelector('.nathalie-close').focus({ preventScroll: true });

    // Start silently. Reduced-motion users see the still scene until they select a control.
    setSound();
    const startSoundtrack = calm.matches ? Promise.resolve() : audio.play().catch(() => {});
    Promise.all([startSoundtrack, loadFrames(sheets)]).then(() => {
      if (!active) return;
      audio.currentTime = 0;
      swap.disabled = false;
      sound.disabled = false;
      scene.classList.add('is-playing');
      status.textContent = 'A little dance. Play sound, select the dancer for the original video, or press Escape to return.';
      draw();
    }).catch(end);
  };

  const typedIn = field => field.value.slice(0, field.selectionStart ?? field.value.length);

  // Open as the final “e” is typed, without waiting for punctuation or Enter.
  document.addEventListener('input', event => {
    removeBloom();
    const field = event.target;
    if (played || event.isComposing || !field.matches || !field.matches(fields)) return;
    if (event.inputType && !event.inputType.startsWith('insert')) return;   // not on deleting back to the word
    const typed = typedIn(field);
    if (/nath$/i.test(typed)) loadFrames(sheetsOf(template.content)).catch(() => {});
    if (word.test(typed)) play(field);
  });
})();

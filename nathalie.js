/* A hidden dance in the Notebook, after Eilene's idea (Dec 2026).
   Typing the word "nathalie" in the Search box, an entry's title or its body reveals a small invitation
   as the final "e" lands. Only if the writer chooses Play does the 16-second scene begin, once per visit:
   a dusk street that turns dreamlike, with my friend dancing to the music. Nothing is saved or sent;
   the word stays only where it was typed. "Not now", "Back to writing", a click anywhere or Esc returns
   the writer to the same field and cursor. During the scene, clicking the dancer swaps in her original
   video with its own sound (assets/media/nathalie-original.mp4, loaded only then); clicking again swaps back.

   Markup: the <template id="nathalie"> at the end of notebook.html. Styles: nathalie.css.
   Street drawing: assets/images/web/party-street.svg (made by scripts/make-party-street.py). */
(() => {
  const template = document.getElementById('nathalie');
  const inviteTemplate = document.getElementById('nathalie-invite');
  if (!template || !inviteTemplate) return;

  const fields = '#nb-search, #nb-title, #nb-body';
  const word = /(^|[^\p{L}])nathalie$/iu;   // the word, right before the caret
  const phraseLength = 4 * 2 * 60 / 121.6;  // two bars of the song (about 121.6 BPM), in seconds
  const framesPerSecond = 20;
  const frameCount = 172;                    // 16 columns x 6 rows on each of two sheets
  const columns = 16;
  const rows = 6;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  let played = false;   // once per visit
  let framesReady;      // decoded frame sheets, shared between preparing and playing
  let keepSheets;       // keeps the decoded images in memory
  let bloom;
  let invitation;     // the open invitation, if any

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
    const audio = scene.querySelector('audio');
    const status = scene.querySelector('.nathalie-status');
    const original = scene.querySelector('.nathalie-original');
    const swap = scene.querySelector('.nathalie-swap');
    const sheets = sheetsOf(scene);
    let active = true;
    let frame = -1;
    let sheet = -1;
    let phrase = -1;
    let nextFrame;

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
      const nextPhrase = calm.matches ? 3 : Math.min(3, Math.floor(time / phraseLength));
      if (nextPhrase !== phrase) { scene.dataset.phrase = nextPhrase; phrase = nextPhrase; }
      nextFrame = requestAnimationFrame(draw);
    };

    let behind = [];   // the page behind the scene, made inert while it is open

    const end = () => {
      if (!active) return;
      active = false;
      cancelAnimationFrame(nextFrame);
      audio.pause();
      original.pause();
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
        const buttons = [...scene.querySelectorAll('button:not([hidden])')];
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

    // Clicking the dancer swaps in her original video with its own sound; the music goes quiet but keeps
    // running, so the scene stays in time. Clicking again swaps back and the music returns.
    swap.addEventListener('click', event => {
      event.stopPropagation();
      const showing = scene.classList.toggle('is-original');
      swap.setAttribute('aria-pressed', String(showing));
      swap.setAttribute('aria-label', showing ? 'Show the cutout again' : 'Show the original video');
      audio.muted = showing;
      if (!showing) { original.pause(); return; }
      if (!original.getAttribute('src')) original.src = original.dataset.src;
      // Start playing inside the click itself, so phones allow the sound; line it up with the music
      // as soon as its length is known.
      const lineUp = () => { if (!calm.matches) original.currentTime = audio.currentTime % original.duration; };
      if (original.readyState >= 1) lineUp(); else original.addEventListener('loadedmetadata', lineUp, { once: true });
      original.play().catch(() => {});
    });

    document.addEventListener('keydown', onKey, true);
    scene.addEventListener('click', end);
    audio.addEventListener('ended', end);
    audio.addEventListener('error', end);
    document.body.append(scene);
    // Everything behind the scene is inert while it is open, so Tab stays inside it.
    behind = [...document.body.children].filter(element => element !== scene && !element.inert);
    behind.forEach(element => { element.inert = true; });
    // The close button holds focus, so Enter or Space also returns to the writing.
    scene.querySelector('.nathalie-close').focus({ preventScroll: true });

    // With reduced motion the picture stays still: the dancer's first frame and the last phrase.
    if (calm.matches) {
      Promise.all([audio.play(), loadFrames(sheets)]).then(() => {
        if (!active) return;
        scene.classList.add('is-playing');
        status.textContent = 'A still scene with music. Press Back to writing or Escape to return.';
        draw();
      }).catch(end);
      return;
    }

    // The typing is the gesture that lets the music play. Start it silently while the frames
    // decode, then rewind and begin together.
    audio.muted = true;
    Promise.all([audio.play(), loadFrames(sheets)]).then(() => {
      if (!active) return;
      audio.currentTime = 0;
      audio.muted = false;
      scene.classList.add('is-playing');
      status.textContent = 'A little dance. Press Back to writing, click anywhere or press Escape to return.';
      draw();
    }).catch(error => {
      console.warn('The dance could not start:', error.name, error.message);
      end();
    });
  };

  // The word reveals an invitation; the writer decides whether to leave their writing for a moment.
  const invite = field => {
    if (invitation) return;
    const caret = [field.selectionStart, field.selectionEnd];
    invitation = inviteTemplate.content.firstElementChild.cloneNode(true);
    const [playButton, laterButton] = invitation.querySelectorAll('button');
    const close = choice => {
      document.removeEventListener('keydown', onKey, true);
      invitation.remove();
      invitation = undefined;
      if (choice === 'play') { play(field); return; }
      field.focus({ preventScroll: true });
      try { field.setSelectionRange(...caret); } catch { /* some fields have no caret */ }
    };
    const shownAt = performance.now();
    const onKey = event => {
      // An Enter straight after the word is a new line, not a choice.
      if (event.key === 'Enter' && performance.now() - shownAt < 700) { close('later'); return; }
      // Carrying on typing means "not now": the invitation closes and the keystroke lands in the
      // writing as usual. Only Enter or a click on Play starts the scene.
      if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey || event.key === 'Backspace') {
        close('later');
        return;
      }
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close('later'); }
      if (event.key === 'Tab') {
        event.preventDefault();
        (document.activeElement === playButton ? laterButton : playButton).focus();
      }
    };
    playButton.addEventListener('click', () => close('play'));
    laterButton.addEventListener('click', () => close('later'));
    document.addEventListener('keydown', onKey, true);
    document.body.append(invitation);
    playButton.focus({ preventScroll: true });
    loadFrames(sheetsOf(template.content)).catch(() => {});
  };

  const typedIn = field => field.value.slice(0, field.selectionStart ?? field.value.length);

  // The invitation appears as the final "e" is typed. Carrying on typing simply closes it again.
  document.addEventListener('input', event => {
    removeBloom();
    const field = event.target;
    if (played || !field.matches || !field.matches(fields)) return;
    if (event.inputType && !event.inputType.startsWith('insert')) return;   // not on deleting back to the word
    const typed = typedIn(field);
    if (/nath$/i.test(typed)) loadFrames(sheetsOf(template.content)).catch(() => {});
    if (word.test(typed)) invite(field);
  });
})();

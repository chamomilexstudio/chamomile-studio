/* Study desk page. All data logic lives in srs.js; this file only reads the page and writes storage.
   Every change is a read-modify-write of the latest stored copy, so two open tabs cannot overwrite each other. */
(function () {
  'use strict';
  const S = window.SRS;
  const KEY = 'chamomile-study-v1', DRAFT = 'chamomile-study-drafts-v1', NOTEBOOK = 'chamomile-notebook-v1';
  const $ = id => document.getElementById(id);
  const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k.startsWith('data-')) e.setAttribute(k, v); else e[k] = v; } for (const c of kids) if (c != null) e.append(c); return e; };
  const now = () => Date.now();
  const debounce = (fn, ms) => { let t; const d = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; d.flush = () => { clearTimeout(t); fn(); }; return d; };
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const fmtDate = ts => new Date(ts).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const isoDay = (d = new Date()) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');

  /* ---------------- storage ---------------- */
  let state = S.emptyState(), readOnly = false;
  function alertBar(msg) { const a = $('sd-alert'); a.textContent = msg; a.hidden = !msg; }
  function read() {
    let raw;
    try { raw = localStorage.getItem(KEY); } catch { readOnly = true; alertBar('This browser is not allowing storage here (private browsing or blocked site data). Nothing can be saved.'); return S.emptyState(); }
    if (!raw) return S.emptyState();
    try { return S.sanitizeState(JSON.parse(raw)); }
    catch {
      // Never overwrite data we cannot read. Keep it aside and stop writing until the person decides.
      readOnly = true;
      try { localStorage.setItem(KEY + '-unreadable-' + now(), raw); } catch {}
      alertBar('The saved study desk could not be read, so nothing will be written over it. Download the raw copy from Data, or restore a backup.');
      window.__rawStudy = raw;
      return S.emptyState();
    }
  }
  /* Apply a change to the latest stored state and save it. Returns false (and says why) if it could not be saved. */
  function mutate(fn) {
    if (readOnly) { alertBar('Not saved: the study desk is read-only until the stored copy is recovered (see Data).'); return false; }
    const s = read(); if (readOnly) return false;
    let result;
    try { result = fn(s); } catch (e) { return { error: e.message }; }
    s.rev = (s.rev || 0) + 1;
    try { localStorage.setItem(KEY, JSON.stringify(s)); }
    catch { alertBar('Not saved: browser storage is full or unavailable. Download a backup and free some space.'); return false; }
    state = s; alertBar('');
    return { ok: true, result };
  }
  function drafts() { try { return JSON.parse(localStorage.getItem(DRAFT) || '{}') || {}; } catch { return {}; } }
  function saveDraft(name, value) { try { const d = drafts(); if (value) d[name] = value; else delete d[name]; localStorage.setItem(DRAFT, JSON.stringify(d)); } catch {} }

  /* ---------------- tabs ---------------- */
  const tabs = [...document.querySelectorAll('[data-tab]')];
  function showTab(name) {
    if (!document.querySelector(`[data-panel="${name}"]`)) name = 'review';
    for (const p of document.querySelectorAll('[data-panel]')) p.hidden = p.dataset.panel !== name;
    for (const t of tabs) t.toggleAttribute('aria-current', t.dataset.tab === name);
    if (name === 'review') nextCard();
  }
  for (const t of tabs) t.addEventListener('click', e => { e.preventDefault(); history.replaceState(null, '', '#' + t.dataset.tab); showTab(t.dataset.tab); });
  window.addEventListener('hashchange', () => showTab(location.hash.slice(1)));

  /* ---------------- shared rendering ---------------- */
  const deckName = id => (state.decks.find(d => d.id === id) || {}).name || '—';
  function fillDeckSelect(sel, { blank } = {}) {
    const keep = sel.value; sel.replaceChildren();
    if (blank) sel.append(new Option(blank, ''));
    for (const d of [...state.decks].sort((a, b) => a.name.localeCompare(b.name))) sel.append(new Option(d.name, d.id));
    if ([...sel.options].some(o => o.value === keep)) sel.value = keep;
  }
  function runs(container, list) { container.replaceChildren(...list.map(r => r.gap ? el('mark', { text: r.t }) : document.createTextNode(r.t))); }
  function renderAll() {
    fillDeckSelect($('cf-deck')); fillDeckSelect($('cl-deck'), { blank: 'All decks' }); fillDeckSelect($('ex-deck'), { blank: 'All decks' });
    fillDeckSelect($('mk-deck'), { blank: 'No deck' }); fillDeckSelect($('im-deck'), { blank: 'A new deck called “Imported”' });
    renderDeckChoices(); renderDecks(); renderCatalogue(); renderMistakes(); renderHistory();
    $('st-new').value = state.settings.newPerDay; $('st-rev').value = state.settings.reviewsPerDay;
    if (state.decks.length && $('cf-status').textContent.startsWith('Make a deck')) $('cf-status').textContent = '';
  }

  /* ---------------- review ---------------- */
  let shown = null, revealed = false, seed = Math.floor(Math.random() * 1e6);
  function chosenDecks() { const boxes = [...$('rv-decks').querySelectorAll('input:checked')].map(b => b.value); return boxes.length ? boxes : null; }
  function renderDeckChoices() {
    const box = $('rv-decks'), keep = new Set([...box.querySelectorAll('input:checked')].map(b => b.value));
    box.querySelectorAll('label').forEach(l => l.remove());
    for (const d of state.decks) box.append(el('label', {}, el('input', { type: 'checkbox', value: d.id, checked: keep.has(d.id) }), ' ' + d.name));
    box.hidden = !state.decks.length;
  }
  $('rv-decks').addEventListener('change', () => { shown = null; nextCard(); });
  $('rv-mixed').addEventListener('change', () => { shown = null; nextCard(); });
  $('rv-cram').addEventListener('change', () => { shown = null; nextCard(); });

  function nextCard() {
    const decks = chosenDecks(), t = now();
    const cram = $('rv-cram').checked;
    let pick = null, q = null;
    if (cram) {
      const notes = new Set(state.notes.filter(n => !decks || decks.includes(n.deckId)).map(n => n.id));
      const pool = Object.values(state.items).filter(i => notes.has(i.noteId));
      pick = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
      $('rv-counts').textContent = pool.length ? `Extra practice from ${plural(pool.length, 'card')}. Answers here do not change the schedule.` : '';
    } else {
      q = S.queue(state, t, { deckIds: decks, mixed: $('rv-mixed').checked, seed });
      pick = q.item;
      $('rv-counts').textContent = `${q.counts.new} new · ${q.counts.learning} learning · ${q.counts.review} due` + (q.laterToday ? ` · ${q.laterToday} later today` : '');
    }
    const cautious = state.decks.some(d => (!decks || decks.includes(d.id)) && S.CAUTION.includes(d.category));
    $('rv-caution').hidden = !cautious;
    $('rv-undo').disabled = !state.log.length || readOnly;
    if (!pick) {
      shown = null; $('rv-card').hidden = true; $('rv-show').hidden = true; $('rv-ratings').hidden = true; $('rv-edit').disabled = true;
      const e = $('rv-empty'); e.hidden = false;
      e.textContent = !state.decks.length ? 'Start by making a deck and a few cards under Cards, or import from Anki under Data.'
        : !state.notes.length ? 'No cards yet. Add some under Cards.'
        : q && q.laterToday ? 'Nothing more for now. A few cards in learning come back later today.'
        : 'Nothing due. That is the end of today’s cards.';
      return;
    }
    if (shown && shown.id === pick.id && shown.last === pick.last && shown.cram === cram) return; // keep the current card (and whether it was revealed)
    shown = { id: pick.id, last: pick.last, cram };
    revealed = false; render(pick);
  }
  function render(item) {
    const note = state.notes.find(n => n.id === item.noteId); if (!note) return;
    const f = S.faces(note, item.ord);
    $('rv-empty').hidden = true; $('rv-card').hidden = false; $('rv-card').dataset.type = note.type;
    const hideDeck = $('rv-mixed').checked && !revealed;
    $('rv-deck').textContent = hideDeck ? 'Which subject is this?' : deckName(note.deckId) + (note.type === 'reverse' ? (item.ord ? ' · reverse' : ' · forward') : '');
    runs($('rv-front'), f.front); runs($('rv-answer'), f.back);
    $('rv-extra').textContent = note.extra; $('rv-extra').hidden = !note.extra || !revealed;
    $('rv-source').textContent = note.source ? 'Source: ' + note.source : ''; $('rv-source').hidden = !note.source || !revealed;
    $('rv-back').hidden = !revealed;
    if (note.type === 'cloze') $('rv-front').hidden = revealed; else $('rv-front').hidden = false;
    $('rv-show').hidden = revealed; $('rv-ratings').hidden = !revealed; $('rv-edit').disabled = false;
    if (revealed && !shown.cram) { const p = S.preview(item, now(), state.settings); for (const r of [1, 2, 3, 4]) $('rv-i' + r).textContent = S.formatWait(p[r]); }
    else for (const r of [1, 2, 3, 4]) $('rv-i' + r).textContent = '';
    if (revealed) $('rv-ratings').querySelector('[data-rate="3"]').focus({ preventScroll: true }); else $('rv-show').focus({ preventScroll: true });
  }
  function reveal() { if (!shown || revealed) return; revealed = true; const it = state.items[shown.id]; if (it) render(it); }
  function rate(r) {
    if (!shown || !revealed) return;
    if (shown.cram) { shown = null; nextCard(); return; }
    const id = shown.id, last = shown.last;
    const res = mutate(s => {
      if (!s.items[id] || s.items[id].last !== last) throw new Error('This card was just reviewed in another tab.');
      return S.review(s, id, r, now());
    });
    if (res && res.error) alertBar(res.error);
    shown = null; nextCard();
  }
  $('rv-show').addEventListener('click', reveal);
  $('rv-ratings').addEventListener('click', e => { const b = e.target.closest('[data-rate]'); if (b) rate(Number(b.dataset.rate)); });
  $('rv-undo').addEventListener('click', () => {
    const res = mutate(s => { const e = S.undo(s); if (!e) throw new Error('Nothing to undo.'); return e; });
    if (res && res.error) { alertBar(res.error); return; }
    if (res && res.ok) { const it = state.items[res.result.item]; shown = { id: it.id, last: it.last, cram: false }; revealed = false; render(it); $('rv-undo').disabled = !state.log.length; renderHistory(); }
  });
  $('rv-edit').addEventListener('click', () => { if (!shown) return; const it = state.items[shown.id]; if (it) { editNote(it.noteId); history.replaceState(null, '', '#cards'); showTab('cards'); } });
  document.addEventListener('keydown', e => {
    if ($('review').hidden || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest('input, textarea, select, [contenteditable]')) return;
    if ((e.key === ' ' || e.key === 'Enter') && !revealed && shown) { e.preventDefault(); reveal(); }
    else if (/^[1-4]$/.test(e.key) && revealed) { e.preventDefault(); rate(Number(e.key)); }
    else if (e.key === 'u' || e.key === 'U') { if (!$('rv-undo').disabled) $('rv-undo').click(); }
    else if (e.key === 'e' || e.key === 'E') { if (!$('rv-edit').disabled) $('rv-edit').click(); }
  });

  /* ---------------- decks ---------------- */
  for (const c of S.CATEGORIES) $('dk-cat').append(new Option(c, c));
  $('dk-form').addEventListener('submit', e => {
    e.preventDefault(); const name = $('dk-name').value.trim(); if (!name) { $('dk-name').focus(); return; }
    const res = mutate(s => { if (s.decks.some(d => d.name.toLowerCase() === name.toLowerCase())) throw new Error('There is already a deck with that name.'); const d = { id: S.newId(), name: name.slice(0, 120), category: $('dk-cat').value, created: now() }; s.decks.push(d); return d; });
    if (res && res.error) { alertBar(res.error); return; }
    if (res) { $('dk-name').value = ''; renderAll(); $('cf-deck').value = res.result.id; }
  });
  function renderDecks() {
    const list = $('dk-list'); list.replaceChildren();
    const st = S.stats(state, now());
    if (!state.decks.length) list.append(el('li', { class: 'sd-small', text: 'No decks yet.' }));
    for (const d of [...state.decks].sort((a, b) => a.name.localeCompare(b.name))) {
      const count = state.notes.filter(n => n.deckId === d.id).length;
      const rename = el('button', { type: 'button', class: 'sd-link', text: 'Rename' });
      const del = el('button', { type: 'button', class: 'sd-link sd-danger', text: 'Delete' });
      rename.addEventListener('click', () => { const v = prompt('Rename deck', d.name); if (v && v.trim()) { mutate(s => { const x = s.decks.find(y => y.id === d.id); if (x) x.name = v.trim().slice(0, 120); }); renderAll(); } });
      del.addEventListener('click', () => { if (!confirm(`Delete the deck “${d.name}” and its ${plural(count, 'card')}, with their review history? This cannot be undone. Download a backup first if unsure.`)) return; mutate(s => S.deleteDeck(s, d.id)); renderAll(); nextCard(); });
      list.append(el('li', {}, el('span', { class: 'sd-tab-label', text: d.name }), el('small', { text: `${d.category} · ${plural(count, 'card')}` }), el('span', { class: 'sd-inline' }, rename, del)));
    }
    void st;
  }

  /* ---------------- card form ---------------- */
  let editingId = null;
  const cf = { deck: $('cf-deck'), type: $('cf-type'), front: $('cf-front'), back: $('cf-back'), extra: $('cf-extra'), source: $('cf-source'), tags: $('cf-tags') };
  function syncType() {
    const cloze = cf.type.value === 'cloze';
    $('cf-front-l').textContent = cloze ? 'Text' : 'Front'; $('cf-back-f').hidden = cloze; $('cf-cloze-help').hidden = !cloze;
  }
  function formValues() { return { deckId: cf.deck.value, type: cf.type.value, front: cf.front.value, back: cf.type.value === 'cloze' ? '' : cf.back.value, extra: cf.extra.value, source: cf.source.value, tags: S.cleanTags(cf.tags.value) }; }
  const keepDraft = debounce(() => {
    const v = { ...formValues(), tags: cf.tags.value, editingId };
    saveDraft('card', (v.front || v.back || v.extra || v.source || v.tags) ? v : null);
  }, 400);
  $('cf').addEventListener('input', () => { syncType(); keepDraft(); });
  $('cf').addEventListener('change', () => { syncType(); keepDraft(); });
  function clearForm(keepDeck = true) {
    const deck = cf.deck.value, type = cf.type.value;
    for (const k of ['front', 'back', 'extra', 'source', 'tags']) cf[k].value = '';
    if (keepDeck) { cf.deck.value = deck; cf.type.value = type; }
    editingId = null; $('cf-title').textContent = 'New card'; $('cf-save').textContent = 'Add card'; $('cf-cancel').textContent = 'Clear';
    saveDraft('card', null); syncType();
  }
  function editNote(id) {
    const n = state.notes.find(x => x.id === id); if (!n) return;
    editingId = id; cf.deck.value = n.deckId; cf.type.value = n.type; cf.front.value = n.front; cf.back.value = n.back; cf.extra.value = n.extra; cf.source.value = n.source; cf.tags.value = n.tags.join(' ');
    $('cf-title').textContent = 'Edit card'; $('cf-save').textContent = 'Save changes'; $('cf-cancel').textContent = 'Cancel edit'; $('cf-status').textContent = 'Editing keeps the card’s schedule.';
    syncType(); cf.front.focus();
  }
  $('cf').addEventListener('submit', e => {
    e.preventDefault();
    if (!state.decks.length) { $('cf-status').textContent = 'Make a deck first (right).'; $('dk-name').focus(); return; }
    const v = formValues();
    const res = mutate(s => editingId ? S.updateNote(s, editingId, v, now()) : S.addNote(s, v, now()));
    if (res && res.error) { $('cf-status').textContent = res.error; return; }
    if (!res) { $('cf-status').textContent = 'Not saved. Your text is still here.'; return; }
    $('cf-status').textContent = editingId ? 'Saved.' : 'Added' + (v.type === 'reverse' ? ': two cards, one each way.' : v.type === 'cloze' ? `: ${plural(S.clozeOrds(v.front).length, 'card')}.` : '.');
    clearForm(); renderCatalogue(); renderDecks(); cf.front.focus();
  });
  $('cf-cancel').addEventListener('click', () => { clearForm(); $('cf-status').textContent = ''; });
  $('cf-cloze').addEventListener('click', () => {
    const t = cf.front, a = t.selectionStart, b = t.selectionEnd; if (a === b) { $('cf-status').textContent = 'Select the words to hide first.'; return; }
    const used = S.clozeOrds(t.value), n = used.length ? Math.max(...used) + 1 : 1;
    t.setRangeText(`{{c${n}::${t.value.slice(a, b)}}}`, a, b, 'end'); t.focus(); keepDraft();
  });

  /* ---------------- catalogue ---------------- */
  for (const id of ['cl-q', 'cl-deck', 'cl-type', 'cl-tag']) $(id).addEventListener('input', renderCatalogue);
  function renderCatalogue() {
    const tags = [...new Set(state.notes.flatMap(n => n.tags))].sort(), sel = $('cl-tag'), keep = sel.value;
    sel.replaceChildren(new Option('All tags', '')); for (const t of tags) sel.append(new Option('#' + t, t)); sel.value = tags.includes(keep) ? keep : '';
    const found = S.searchNotes(state, { query: $('cl-q').value, deckId: $('cl-deck').value, tag: $('cl-tag').value, type: $('cl-type').value });
    $('cl-count').textContent = `${found.length} of ${plural(state.notes.length, 'card')}`;
    const list = $('cl-list'); list.replaceChildren();
    const today = S.dayNumber(now(), state.settings.dayStartHour);
    for (const n of found.slice(0, 300)) {
      const items = S.noteOrds(n).map(o => state.items[n.id + ':' + o]).filter(Boolean);
      const sched = items.map(i => i.state === 'new' ? 'new' : i.state === 'review' ? (i.due <= today ? 'due' : 'in ' + (i.due - today) + 'd') : 'learning').join(', ');
      const edit = el('button', { type: 'button', class: 'sd-link', text: 'Edit' }), del = el('button', { type: 'button', class: 'sd-link sd-danger', text: 'Delete' });
      edit.addEventListener('click', () => { editNote(n.id); $('cf').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); });
      del.addEventListener('click', () => { if (!confirm('Delete this card and its review history?')) return; mutate(s => S.deleteNote(s, n.id)); if (editingId === n.id) clearForm(); renderCatalogue(); renderDecks(); });
      const front = n.type === 'cloze' ? S.clozeRender(n.front, S.clozeOrds(n.front)[0] || 1).front.map(r => r.t).join('') : n.front;
      list.append(el('li', {},
        el('p', { class: 'sd-cat-meta', text: `${deckName(n.deckId)} · ${({ basic: 'basic', reverse: 'reversible', cloze: 'cloze' })[n.type]} · ${sched}${n.tags.length ? ' · ' + n.tags.map(t => '#' + t).join(' ') : ''}` }),
        el('p', { class: 'sd-cat-front', text: front }),
        n.type !== 'cloze' ? el('p', { class: 'sd-cat-back', text: n.back }) : null,
        el('span', { class: 'sd-inline' }, edit, del)));
    }
    if (found.length > 300) list.append(el('li', { class: 'sd-small', text: `Showing the first 300. Narrow the search to see the rest.` }));
  }

  /* ---------------- mistakes ---------------- */
  let mistakeId = null;
  const mk = { deckId: $('mk-deck'), question: $('mk-question'), attempt: $('mk-attempt'), correction: $('mk-correction'), error: $('mk-error'), source: $('mk-source'), followUp: $('mk-followup'), followUpDate: $('mk-date'), resolved: $('mk-resolved') };
  function readMistake() { const o = {}; for (const [k, i] of Object.entries(mk)) o[k] = i.type === 'checkbox' ? i.checked : i.value; return o; }
  const saveMistake = debounce(() => {
    if (!mistakeId) return; const v = readMistake(), id = mistakeId;
    const res = mutate(s => { const i = s.mistakes.findIndex(m => m.id === id); const m = S.cleanMistake({ ...(i >= 0 ? s.mistakes[i] : { id, created: now() }), ...v, id, updated: now() }); if (i >= 0) s.mistakes[i] = m; else s.mistakes.push(m); });
    $('mk-status').textContent = res && res.ok ? 'Saved ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '.' : 'Not saved.';
    renderMistakes();
  }, 600);
  $('mk').addEventListener('input', () => { $('mk-status').textContent = 'Writing…'; saveMistake(); });
  $('mk').addEventListener('change', saveMistake);
  function openMistake(id) {
    saveMistake.flush(); mistakeId = id; const m = state.mistakes.find(x => x.id === id);
    $('mk').hidden = !m; if (!m) return;
    for (const [k, i] of Object.entries(mk)) { if (i.type === 'checkbox') i.checked = !!m[k]; else i.value = m[k] || ''; }
    $('mk-status').textContent = 'Saved as you write.'; renderMistakes();
  }
  $('mk-new').addEventListener('click', () => {
    saveMistake.flush();
    const deck = chosenDecks(); const res = mutate(s => { const m = S.cleanMistake({ id: S.newId(), created: now(), updated: now(), deckId: deck && deck.length === 1 ? deck[0] : '' }); s.mistakes.push(m); return m; });
    if (res && res.ok) { $('mk-filter').value = 'open'; openMistake(res.result.id); mk.question.focus(); }
  });
  $('mk-filter').addEventListener('input', renderMistakes);
  $('mk-delete').addEventListener('click', () => { if (!mistakeId || !confirm('Delete this mistake?')) return; const id = mistakeId; mistakeId = null; mutate(s => { s.mistakes = s.mistakes.filter(m => m.id !== id); }); $('mk').hidden = true; renderMistakes(); });
  $('mk-card').addEventListener('click', () => {
    saveMistake.flush(); const m = state.mistakes.find(x => x.id === mistakeId); if (!m) return;
    if (!m.question.trim() || !m.correction.trim()) { $('mk-status').textContent = 'Fill in the question and the correct answer first.'; return; }
    editingId = null; clearForm(false);
    if (m.deckId) cf.deck.value = m.deckId; cf.type.value = 'basic'; cf.front.value = m.question; cf.back.value = m.correction;
    cf.extra.value = m.error ? 'Mistake to avoid: ' + m.error : ''; cf.source.value = m.source; cf.tags.value = 'mistake'; syncType(); keepDraft();
    history.replaceState(null, '', '#cards'); showTab('cards'); $('cf-status').textContent = 'Check the card, then add it.'; cf.front.focus();
  });
  function renderMistakes() {
    const f = $('mk-filter').value, list = $('mk-list'); list.replaceChildren();
    const today = isoDay();
    const items = state.mistakes.filter(m => !f || (f === 'open' ? !m.resolved : m.resolved)).sort((a, b) => (a.followUpDate || '9') .localeCompare(b.followUpDate || '9') || b.updated - a.updated);
    if (!items.length) list.append(el('li', { class: 'sd-small', text: f === 'open' ? 'Nothing to revisit.' : 'None.' }));
    for (const m of items) {
      const b = el('button', { type: 'button', 'data-id': m.id });
      if (m.id === mistakeId) b.setAttribute('aria-current', 'true');
      const due = m.followUpDate && m.followUpDate <= today && !m.resolved;
      b.append(el('small', { text: (m.deckId ? deckName(m.deckId) + ' · ' : '') + (m.followUpDate ? (due ? 'revisit now' : 'revisit ' + m.followUpDate) : new Date(m.created).toLocaleDateString()) + (m.resolved ? ' · resolved' : '') }), el('span', { text: m.question.slice(0, 120) || 'Untitled mistake' }));
      b.addEventListener('click', () => openMistake(m.id));
      list.append(el('li', {}, b));
    }
  }

  /* ---------------- recall & explain → Notebook ---------------- */
  function saveToNotebook(title, body, tags) {
    let list;
    try { const raw = localStorage.getItem(NOTEBOOK); list = raw ? JSON.parse(raw) : []; if (!Array.isArray(list)) throw 0; }
    catch { return 'The Notebook’s saved entries could not be read, so nothing was written to it.'; }
    const t = now();
    list.push({ id: t.toString(36) + Math.random().toString(36).slice(2, 8), date: isoDay(), title: title.slice(0, 200), body: body.slice(0, 100000), category: 'study', tags, created: t, updated: t });
    try { localStorage.setItem(NOTEBOOK, JSON.stringify(list)); } catch { return 'Not saved: browser storage is full or unavailable.'; }
    return '';
  }
  const wr = { topic: $('wr-topic'), text: $('wr-text'), missed: $('wr-missed') }, se = { q: $('se-q'), mine: $('se-mine'), ref: $('se-ref'), unsure: $('se-unsure') };
  const keepWr = debounce(() => { const v = Object.fromEntries(Object.entries(wr).map(([k, i]) => [k, i.value])); saveDraft('recall', Object.values(v).some(Boolean) ? v : null); }, 400);
  const keepSe = debounce(() => { const v = Object.fromEntries(Object.entries(se).map(([k, i]) => [k, i.value])); saveDraft('explain', Object.values(v).some(Boolean) ? v : null); }, 400);
  $('wr').addEventListener('input', keepWr); $('se').addEventListener('input', keepSe);
  $('wr-save').addEventListener('click', () => {
    if (!wr.text.value.trim()) { $('wr-status').textContent = 'Write what you remember first.'; return; }
    const body = wr.text.value.trim() + (wr.missed.value.trim() ? '\n\nMissed or wrong, after checking:\n' + wr.missed.value.trim() : '');
    const err = saveToNotebook('Recall: ' + (wr.topic.value.trim() || 'untitled'), body, ['recall']);
    $('wr-status').textContent = err || 'Saved to the Notebook.'; if (!err) { for (const i of Object.values(wr)) i.value = ''; saveDraft('recall', null); }
  });
  $('se-save').addEventListener('click', () => {
    if (!se.mine.value.trim()) { $('se-status').textContent = 'Write your explanation first.'; return; }
    const body = ['My explanation:\n' + se.mine.value.trim(), se.ref.value.trim() && 'Reference explanation:\n' + se.ref.value.trim(), se.unsure.value.trim() && 'Still uncertain:\n' + se.unsure.value.trim()].filter(Boolean).join('\n\n');
    const err = saveToNotebook('Explained: ' + (se.q.value.trim() || 'untitled'), body, ['self-explanation']);
    $('se-status').textContent = err || 'Saved to the Notebook.'; if (!err) { for (const i of Object.values(se)) i.value = ''; saveDraft('explain', null); }
  });
  $('wr-clear').addEventListener('click', () => { if (wr.text.value && !confirm('Clear this page without saving?')) return; for (const i of Object.values(wr)) i.value = ''; saveDraft('recall', null); $('wr-status').textContent = ''; });
  $('se-clear').addEventListener('click', () => { if (se.mine.value && !confirm('Clear this page without saving?')) return; for (const i of Object.values(se)) i.value = ''; saveDraft('explain', null); $('se-status').textContent = ''; });

  /* ---------------- timer ---------------- */
  let tEnd = 0, tLeft = 25 * 60000, tTick = null;
  const fmtClock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  function tShow() { $('tm-clock').textContent = fmtClock(tEnd ? tEnd - now() : tLeft); }
  function tStop(done) {
    clearInterval(tTick); tTick = null; $('tm-start').textContent = 'Start'; document.title = 'chamomile.studio | Study desk';
    if (done) { tEnd = 0; tLeft = 0; tShow(); $('tm-status').textContent = 'Time. Stand up, look into the distance, drink some water.'; }
  }
  $('tm-start').addEventListener('click', () => {
    if (tTick) { tLeft = tEnd - now(); tEnd = 0; tStop(false); $('tm-status').textContent = 'Paused.'; return; }
    if (tLeft <= 0) tLeft = Math.min(180, Math.max(1, Number($('tm-min').value) || 25)) * 60000;
    tEnd = now() + tLeft; $('tm-start').textContent = 'Pause'; $('tm-status').textContent = '';
    tTick = setInterval(() => { const left = tEnd - now(); tShow(); document.title = fmtClock(left) + ' · Study desk'; if (left <= 0) tStop(true); }, 250); tShow();
  });
  $('tm-reset').addEventListener('click', () => { tStop(false); tEnd = 0; tLeft = Math.min(180, Math.max(1, Number($('tm-min').value) || 25)) * 60000; tShow(); $('tm-status').textContent = ''; });
  $('tm-min').addEventListener('change', () => { if (!tTick) $('tm-reset').click(); });

  /* ---------------- settings, history ---------------- */
  for (const [id, key] of [['st-new', 'newPerDay'], ['st-rev', 'reviewsPerDay']]) $(id).addEventListener('change', () => {
    const v = Math.floor(Number($(id).value)); if (!Number.isFinite(v) || v < 0) { $(id).value = state.settings[key]; return; }
    mutate(s => { s.settings[key] = Math.min(key === 'newPerDay' ? 9999 : 99999, v); }); $(id).value = state.settings[key];
  });
  function renderHistory() {
    const list = $('hs-list'); list.replaceChildren();
    const labels = { 1: 'Again', 2: 'Hard', 3: 'Good', 4: 'Easy' };
    for (const e of state.log.slice(-30).reverse()) {
      const [noteId, ord] = e.item.split(':'); const n = state.notes.find(x => x.id === noteId);
      const text = n ? (n.type === 'cloze' ? S.clozeRender(n.front, Number(ord)).front.map(r => r.t).join('') : (Number(ord) ? n.back : n.front)) : '(deleted card)';
      list.append(el('li', {}, el('small', { text: fmtDate(e.ts) + ' · ' + labels[e.rating] + (e.ivl ? ' → ' + S.formatWait({ days: e.ivl }) : '') }), el('span', { text: text.slice(0, 100) })));
    }
    const st = S.stats(state, now());
    $('hs-summary').textContent = state.log.length ? `${plural(st.reviewedToday, 'review')} today · ${plural(state.log.length, 'review')} kept in history · ${st.review} cards in review, ${st.new} new.` : 'No reviews yet.';
  }

  /* ---------------- files ---------------- */
  function download(name, text, type) { const url = URL.createObjectURL(new Blob([text], { type })); const a = el('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500); }
  $('bk-save').addEventListener('click', () => {
    if (readOnly && window.__rawStudy) { download(`study-desk-unreadable-${isoDay()}.json`, window.__rawStudy, 'application/json'); $('bk-status').textContent = 'Downloaded the stored copy exactly as it was.'; return; }
    download(`study-desk-backup-${isoDay()}.json`, S.toBackup(read()), 'application/json'); $('bk-status').textContent = 'Backup downloaded. Keep it somewhere safe.';
  });
  let pendingBackup = null;
  $('bk-file').addEventListener('change', async ev => {
    const file = ev.target.files[0]; ev.target.value = ''; if (!file) return; $('bk-status').textContent = 'Reading…'; $('bk-preview').hidden = true;
    try {
      if (file.size > 50e6) throw new Error('This file is too large to be a study desk backup.');
      const { state: inc, dropped } = S.parseBackup(await file.text()); pendingBackup = inc;
      const reviews = Object.values(inc.items).filter(i => i.state !== 'new').length;
      $('bk-summary').textContent = `“${file.name}”: ${plural(inc.decks.length, 'deck')}, ${plural(inc.notes.length, 'card')} (${reviews} with a schedule), ${plural(inc.log.length, 'past review')}, ${plural(inc.mistakes.length, 'mistake')}` + (dropped ? `; ${dropped} unreadable records left out` : '') + '.';
      $('bk-preview').hidden = false; $('bk-status').textContent = '';
    } catch (e) { pendingBackup = null; $('bk-preview').hidden = true; $('bk-status').textContent = e.message; }
  });
  $('bk-cancel').addEventListener('click', () => { pendingBackup = null; $('bk-preview').hidden = true; });
  $('bk-merge').addEventListener('click', () => {
    if (!pendingBackup) return; const inc = pendingBackup;
    if (readOnly) { $('bk-status').textContent = 'Download the unreadable copy first, then choose Replace.'; return; }
    const res = mutate(s => { const r = S.mergeStates(s, inc); Object.assign(s, r.state); return r.report; });
    if (res && res.ok) { const r = res.result; $('bk-status').textContent = `Merged: ${plural(r.notes, 'card')} added, ${r.updated} updated, ${plural(r.decks, 'deck')} and ${plural(r.mistakes, 'mistake')} added.`; pendingBackup = null; $('bk-preview').hidden = true; renderAll(); shown = null; }
  });
  $('bk-replace').addEventListener('click', () => {
    if (!pendingBackup) return;
    const cur = read(); const hasData = cur.notes.length || cur.mistakes.length || (readOnly && window.__rawStudy);
    if (hasData) {
      if (readOnly && window.__rawStudy) download(`study-desk-before-restore-${isoDay()}.json`, window.__rawStudy, 'application/json');
      else download(`study-desk-before-restore-${isoDay()}.json`, S.toBackup(cur), 'application/json');
      if (!confirm(`A copy of this desk (${plural(cur.notes.length, 'card')}, ${plural(cur.mistakes.length, 'mistake')}) has been downloaded. Replace everything here with the backup?`)) return;
    }
    readOnly = false; const inc = pendingBackup;
    try { localStorage.setItem(KEY, JSON.stringify({ ...inc, rev: (cur.rev || 0) + 1 })); state = read(); }
    catch { alertBar('Not restored: browser storage is full or unavailable.'); return; }
    alertBar(''); pendingBackup = null; $('bk-preview').hidden = true; $('bk-status').textContent = 'Restored from the backup.'; renderAll(); shown = null;
  });
  $('ex-save').addEventListener('click', () => {
    const deck = $('ex-deck').value, txt = S.exportText(state, deck ? [deck] : null), n = txt.split('\n').filter(l => l && !l.startsWith('#')).length;
    if (!n) { $('im-status').textContent = 'No cards to export.'; return; }
    download(`study-desk-${deck ? deckName(deck).replace(/[^\w-]+/g, '-').toLowerCase() : 'all'}-${isoDay()}.txt`, txt, 'text/plain'); $('im-status').textContent = `Exported ${plural(n, 'card')}.`;
  });
  let pendingImport = null;
  $('im-file').addEventListener('change', async ev => {
    const file = ev.target.files[0]; ev.target.value = ''; if (!file) return; $('im-status').textContent = 'Reading…'; $('im-preview').hidden = true;
    try {
      const deckId = $('im-deck').value; const name = deckId ? deckName(deckId) : 'Imported';
      const parsed = S.parseImport(await file.text(), { defaultDeck: name }); pendingImport = parsed;
      const kinds = ['basic', 'reverse', 'cloze'].map(t => [t, parsed.notes.filter(n => n.type === t).length]).filter(x => x[1]).map(([t, c]) => `${c} ${({ basic: 'basic', reverse: 'reversible', cloze: 'cloze' })[t]}`).join(', ');
      const decks = [...new Set(parsed.notes.map(n => n.deck))];
      $('im-summary').textContent = `“${file.name}”: ${plural(parsed.notes.length, 'card')} (${kinds || 'none'}) into ${decks.slice(0, 5).map(d => '“' + d + '”').join(', ')}${decks.length > 5 ? '…' : ''}` + (parsed.skipped ? `. ${plural(parsed.skipped, 'row')} without a front or back will be skipped.` : '.') + ' Cards already in the deck are skipped.';
      $('im-preview').hidden = false; $('im-status').textContent = '';
    } catch (e) { pendingImport = null; $('im-preview').hidden = true; $('im-status').textContent = e.message; }
  });
  $('im-cancel').addEventListener('click', () => { pendingImport = null; $('im-preview').hidden = true; });
  $('im-go').addEventListener('click', () => {
    if (!pendingImport) return; const p = pendingImport;
    const res = mutate(s => S.applyImport(s, p, { category: 'Other' }, now()));
    if (res && res.ok) { const r = res.result; $('im-status').textContent = `Imported ${plural(r.added, 'card')}` + (r.dupes ? `, ${r.dupes} already here` : '') + (r.decks.length ? `; new ${r.decks.length === 1 ? 'deck' : 'decks'}: ${r.decks.join(', ')}` : '') + '.'; pendingImport = null; $('im-preview').hidden = true; renderAll(); }
  });

  /* ---------------- other tabs, startup ---------------- */
  window.addEventListener('storage', e => {
    if (e.key !== KEY) return;
    state = read(); renderAll();
    if (!$('review').hidden) { const it = shown && state.items[shown.id]; if (!it || it.last !== shown.last) { shown = null; nextCard(); } else nextCard(); }
  });
  window.addEventListener('pagehide', () => { keepDraft.flush(); keepWr.flush(); keepSe.flush(); saveMistake.flush(); });

  state = read(); renderAll(); syncType();
  const d = drafts();
  if (d.card) { const v = d.card; if (v.deckId && state.decks.some(x => x.id === v.deckId)) cf.deck.value = v.deckId; cf.type.value = S.TYPES.includes(v.type) ? v.type : 'basic'; for (const k of ['front', 'back', 'extra', 'source', 'tags']) cf[k].value = typeof v[k] === 'string' ? v[k] : Array.isArray(v[k]) ? v[k].join(' ') : ''; if (v.editingId && state.notes.some(n => n.id === v.editingId)) { editingId = v.editingId; $('cf-title').textContent = 'Edit card'; $('cf-save').textContent = 'Save changes'; $('cf-cancel').textContent = 'Cancel edit'; } $('cf-status').textContent = 'Unsaved draft restored.'; syncType(); }
  if (d.recall) for (const [k, i] of Object.entries(wr)) i.value = d.recall[k] || '';
  if (d.explain) for (const [k, i] of Object.entries(se)) i.value = d.explain[k] || '';
  if (d.recall || d.explain) { if (d.recall) $('wr-status').textContent = 'Draft restored.'; if (d.explain) $('se-status').textContent = 'Draft restored.'; }
  tShow();
  showTab(location.hash.slice(1) || 'review');
})();

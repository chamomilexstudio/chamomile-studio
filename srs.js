/* srs.js: the study desk's data and scheduling, with no DOM.
   Scheduler: SM-2 (Wozniak, 1987) as adapted by Anki's v2 scheduler: learning steps, ease factors,
   four answer buttons, overdue credit and lapse relearning. It is modelled on Anki's documented
   behaviour but is NOT identical to Anki: there is no interval fuzz, no FSRS, a fixed day start,
   and simpler sibling burying. Tested by scripts/test-study.js. */
(function (root) {
  'use strict';
  const MIN = 60000, DAY = 86400000;
  const RATINGS = { 1: 'again', 2: 'hard', 3: 'good', 4: 'easy' };
  const TYPES = ['basic', 'reverse', 'cloze'];
  const CATEGORIES = ['Fire Science', 'Emergency Medicine', 'Anatomy and Physiology', 'Mathematics', 'Languages', 'History and Anthropology', 'Theology', 'Botany', 'Other'];
  const CAUTION = ['Fire Science', 'Emergency Medicine', 'Anatomy and Physiology'];
  const DEFAULTS = { newPerDay: 20, reviewsPerDay: 200, dayStartHour: 4, learnSteps: [1, 10], relearnSteps: [10], graduatingIvl: 1, easyIvl: 4, startEase: 2.5, maxIvl: 36500, learnAheadMin: 20 };
  const LIMITS = { text: 10000, short: 300, tags: 20, tag: 40, notes: 50000, log: 20000, mistakes: 5000 };

  const str = (v, max = LIMITS.text) => typeof v === 'string' ? v.slice(0, max) : '';
  const num = (v, d) => Number.isFinite(v) ? v : d;
  const idOk = v => typeof v === 'string' && /^[\w-]{1,48}$/.test(v);
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  /* Day number for a timestamp: the local calendar date, with the day starting at dayStartHour
     (04:00 by default, as in Anki), so a review at 01:00 belongs to the previous day. DST-safe. */
  function dayNumber(ts, startHour = DEFAULTS.dayStartHour) {
    const d = new Date(ts - startHour * 3600000);
    return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
  }

  function cleanTags(input) {
    const list = Array.isArray(input) ? input : String(input || '').split(/[,\s]+/);
    const out = [];
    for (const t of list) { const tag = String(t).trim().replace(/^#/, '').slice(0, LIMITS.tag); if (tag && !out.includes(tag)) out.push(tag); if (out.length >= LIMITS.tags) break; }
    return out;
  }

  /* ---------- cloze ---------- */
  const CLOZE = /\{\{c(\d{1,2})::([\s\S]*?)(?:::([\s\S]*?))?\}\}/g;
  function clozeOrds(text) { const s = new Set(); for (const m of String(text).matchAll(CLOZE)) s.add(Number(m[1])); return [...s].filter(n => n >= 1).sort((a, b) => a - b); }
  /* Returns {front, back} as plain text; the hidden part is marked so the page can style it. */
  function clozeRender(text, ord) {
    const front = [], back = [];
    let last = 0;
    for (const m of String(text).matchAll(CLOZE)) {
      const before = text.slice(last, m.index); front.push({ t: before }); back.push({ t: before });
      if (Number(m[1]) === ord) { front.push({ t: '[' + (m[3] || '…') + ']', gap: true }); back.push({ t: m[2], gap: true }); }
      else { front.push({ t: m[2] }); back.push({ t: m[2] }); }
      last = m.index + m[0].length;
    }
    const rest = text.slice(last); front.push({ t: rest }); back.push({ t: rest });
    return { front, back };
  }

  /* Which reviewable cards ("items") a note produces. */
  function noteOrds(note) {
    if (note.type === 'reverse') return [0, 1];
    if (note.type === 'cloze') return clozeOrds(note.front);
    return [0];
  }

  /* The two faces of an item, as arrays of text runs. */
  function faces(note, ord) {
    if (note.type === 'cloze') return clozeRender(note.front, ord);
    const a = [{ t: note.front }], b = [{ t: note.back }];
    return ord === 1 ? { front: b, back: a } : { front: a, back: b };
  }

  /* ---------- state ---------- */
  function emptyState() { return { format: 'chamomile-study', version: 1, rev: 0, settings: { ...DEFAULTS }, decks: [], notes: [], items: {}, log: [], mistakes: [] }; }

  function cleanSettings(s) {
    const o = { ...DEFAULTS };
    if (s && typeof s === 'object') {
      if (Number.isInteger(s.newPerDay) && s.newPerDay >= 0 && s.newPerDay <= 9999) o.newPerDay = s.newPerDay;
      if (Number.isInteger(s.reviewsPerDay) && s.reviewsPerDay >= 0 && s.reviewsPerDay <= 99999) o.reviewsPerDay = s.reviewsPerDay;
    }
    return o;
  }
  function cleanItem(x, id) {
    if (!x || typeof x !== 'object') return null;
    const state = ['new', 'learning', 'review', 'relearning'].includes(x.state) ? x.state : 'new';
    return { id, noteId: str(x.noteId, 48), ord: Number.isInteger(x.ord) ? x.ord : 0, state,
      due: num(x.due, 0), ivl: Math.max(0, num(x.ivl, 0)), ease: Math.min(5, Math.max(1.3, num(x.ease, DEFAULTS.startEase))),
      step: Math.max(0, Math.floor(num(x.step, 0))), reps: Math.max(0, Math.floor(num(x.reps, 0))), lapses: Math.max(0, Math.floor(num(x.lapses, 0))), last: num(x.last, 0) };
  }
  function cleanNote(x) {
    if (!x || !idOk(x.id) || !idOk(x.deckId)) return null;
    return { id: x.id, deckId: x.deckId, type: TYPES.includes(x.type) ? x.type : 'basic', front: str(x.front), back: str(x.back), extra: str(x.extra), source: str(x.source, LIMITS.short),
      tags: cleanTags(x.tags), created: num(x.created, Date.now()), updated: num(x.updated, Date.now()) };
  }
  function cleanMistake(x) {
    if (!x || !idOk(x.id)) return null;
    const m = { id: x.id, created: num(x.created, Date.now()), updated: num(x.updated, Date.now()), deckId: idOk(x.deckId) ? x.deckId : '', resolved: x.resolved === true };
    for (const k of ['question', 'attempt', 'correction', 'error', 'source', 'followUp']) m[k] = str(x[k], k === 'source' ? LIMITS.short : LIMITS.text);
    m.followUpDate = typeof x.followUpDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.followUpDate) ? x.followUpDate : '';
    return m;
  }

  /* Validate anything read from storage or a file. Unknown fields are dropped; nothing is executed. */
  function sanitizeState(raw) {
    const s = emptyState();
    if (!raw || typeof raw !== 'object') return s;
    s.rev = Number.isInteger(raw.rev) ? raw.rev : 0;
    s.settings = cleanSettings(raw.settings);
    const decks = Array.isArray(raw.decks) ? raw.decks : [];
    for (const d of decks) if (d && idOk(d.id) && !s.decks.some(x => x.id === d.id)) s.decks.push({ id: d.id, name: str(d.name, 120).trim() || 'Untitled deck', category: CATEGORIES.includes(d.category) ? d.category : 'Other', created: num(d.created, Date.now()) });
    const deckIds = new Set(s.decks.map(d => d.id));
    const seen = new Set();
    for (const n of (Array.isArray(raw.notes) ? raw.notes : []).slice(0, LIMITS.notes)) { const c = cleanNote(n); if (c && deckIds.has(c.deckId) && !seen.has(c.id)) { seen.add(c.id); s.notes.push(c); } }
    if (raw.items && typeof raw.items === 'object') for (const [id, it] of Object.entries(raw.items)) { const c = cleanItem(it, id); if (c && seen.has(c.noteId)) s.items[id] = c; }
    for (const e of (Array.isArray(raw.log) ? raw.log : []).slice(-LIMITS.log)) if (e && idOk(e.id) && typeof e.item === 'string' && RATINGS[e.rating] && Number.isFinite(e.ts)) s.log.push({ id: e.id, item: e.item, ts: e.ts, rating: e.rating, before: cleanItem(e.before, e.item), ivl: num(e.ivl, 0) });
    for (const m of (Array.isArray(raw.mistakes) ? raw.mistakes : []).slice(0, LIMITS.mistakes)) { const c = cleanMistake(m); if (c && !s.mistakes.some(x => x.id === c.id)) s.mistakes.push(c); }
    syncItems(s);
    return s;
  }

  /* Create scheduling items for new cards (or new cloze numbers) and drop orphans. Scheduling of existing items is kept. */
  function syncItems(s) {
    const want = new Set();
    for (const n of s.notes) for (const ord of noteOrds(n)) {
      const id = n.id + ':' + ord; want.add(id);
      if (!s.items[id]) s.items[id] = { id, noteId: n.id, ord, state: 'new', due: 0, ivl: 0, ease: s.settings.startEase, step: 0, reps: 0, lapses: 0, last: 0 };
    }
    for (const id of Object.keys(s.items)) if (!want.has(id)) delete s.items[id];
    return s;
  }

  /* ---------- scheduling ---------- */
  function hardDelay(steps, step) { return step === 0 && steps.length > 1 ? (steps[0] + steps[1]) / 2 : steps[Math.min(step, steps.length - 1)]; }

  /* The core: an item and an answer in, the next state out. Pure. */
  function answer(item, rating, now, settings = DEFAULTS) {
    const S = { ...DEFAULTS, ...settings };
    const today = dayNumber(now, S.dayStartHour);
    const it = { ...item, reps: item.reps + 1, last: now };
    const graduate = ivl => { it.state = 'review'; it.ivl = Math.min(S.maxIvl, ivl); it.due = today + it.ivl; it.step = 0; };

    if (item.state === 'new' || item.state === 'learning') {
      const steps = S.learnSteps; const step = item.state === 'new' ? 0 : item.step;
      if (item.state === 'new') it.ease = S.startEase;
      it.state = 'learning';
      if (rating === 1) { it.step = 0; it.due = now + steps[0] * MIN; }
      else if (rating === 2) { it.step = step; it.due = now + hardDelay(steps, step) * MIN; }
      else if (rating === 3) { if (step + 1 >= steps.length) graduate(S.graduatingIvl); else { it.step = step + 1; it.due = now + steps[step + 1] * MIN; } }
      else graduate(S.easyIvl);
      return it;
    }

    if (item.state === 'relearning') {
      const steps = S.relearnSteps; const step = item.step;
      if (rating === 1) { it.step = 0; it.due = now + steps[0] * MIN; }
      else if (rating === 2) { it.step = step; it.due = now + hardDelay(steps, step) * MIN; }
      else if (rating === 3) { if (step + 1 >= steps.length) graduate(Math.max(1, item.ivl)); else { it.step = step + 1; it.due = now + steps[step + 1] * MIN; } }
      else graduate(Math.max(1, item.ivl) + 1);
      return it;
    }

    // review
    const delay = Math.max(0, today - item.due);
    const ivl = Math.max(1, item.ivl), ease = item.ease;
    if (rating === 1) {
      it.lapses = item.lapses + 1; it.ease = Math.max(1.3, ease - 0.2); it.ivl = 1;
      if (S.relearnSteps.length) { it.state = 'relearning'; it.step = 0; it.due = now + S.relearnSteps[0] * MIN; }
      else graduate(1);
      return it;
    }
    const hard = Math.max(ivl + 1, Math.round((ivl + delay / 4) * 1.2));
    const good = Math.max(hard + 1, Math.round((ivl + delay / 2) * ease));
    const easy = Math.max(good + 1, Math.round((ivl + delay) * ease * 1.3));
    if (rating === 2) { it.ease = Math.max(1.3, ease - 0.15); graduate(hard); }
    else if (rating === 3) graduate(good);
    else { it.ease = ease + 0.15; graduate(easy); }
    return it;
  }

  /* What each button would do, for labelling the buttons ("10m", "4d"). */
  function preview(item, now, settings) {
    const out = {};
    for (const r of [1, 2, 3, 4]) { const n = answer(item, r, now, settings); out[r] = n.state === 'review' ? { days: n.ivl } : { minutes: Math.round((n.due - now) / MIN) }; }
    return out;
  }
  function formatWait(p) {
    if (p.days != null) return p.days < 30 ? p.days + 'd' : p.days < 365 ? (p.days / 30).toFixed(1).replace(/\.0$/, '') + 'mo' : (p.days / 365).toFixed(1).replace(/\.0$/, '') + 'y';
    return p.minutes < 60 ? Math.max(1, p.minutes) + 'm' : (p.minutes / 60).toFixed(1).replace(/\.0$/, '') + 'h';
  }

  /* ---------- queues ---------- */
  function countsToday(s, now) {
    const today = dayNumber(now, s.settings.dayStartHour); let n = 0, r = 0; const touched = new Set();
    for (const e of s.log) if (dayNumber(e.ts, s.settings.dayStartHour) === today) {
      touched.add(e.item.split(':')[0]);
      if (e.before && e.before.state === 'new') n++; else if (e.before && e.before.state === 'review') r++;
    }
    return { newDone: n, reviewsDone: r, touchedNotes: touched };
  }

  /* Next item to show, or null. Order: learning cards that are due, then reviews due today, then new cards,
     within the daily limits. Siblings (the other side of a reversible card, other clozes) seen today wait until tomorrow. */
  function queue(s, now, { deckIds = null, mixed = false, seed = 0 } = {}) {
    const S = s.settings, today = dayNumber(now, S.dayStartHour);
    const inDeck = new Set(s.notes.filter(n => !deckIds || deckIds.includes(n.deckId)).map(n => n.id));
    const { newDone, reviewsDone, touchedNotes } = countsToday(s, now);
    const items = Object.values(s.items).filter(i => inDeck.has(i.noteId));
    const learning = items.filter(i => (i.state === 'learning' || i.state === 'relearning')).sort((a, b) => a.due - b.due);
    const learnNow = learning.filter(i => i.due <= now);
    const reviews = items.filter(i => i.state === 'review' && i.due <= today && !touchedNotes.has(i.noteId)).sort((a, b) => a.due - b.due || (a.id < b.id ? -1 : 1));
    const reviewLeft = Math.max(0, S.reviewsPerDay - reviewsDone);
    const created = new Map(s.notes.map(n => [n.id, n.created]));
    const fresh = items.filter(i => i.state === 'new' && !touchedNotes.has(i.noteId)).sort((a, b) => created.get(a.noteId) - created.get(b.noteId) || a.ord - b.ord);
    // one sibling per note per day among new cards
    const seenNote = new Set(), newList = [];
    for (const i of fresh) if (!seenNote.has(i.noteId)) { seenNote.add(i.noteId); newList.push(i); }
    const newLeft = Math.max(0, S.newPerDay - newDone);
    const due = { learning: learnNow.length, review: Math.min(reviews.length, reviewLeft), new: Math.min(newList.length, newLeft) };
    let pick = null;
    if (learnNow.length) pick = learnNow[0];
    else {
      let pool = [...reviews.slice(0, reviewLeft), ...newList.slice(0, newLeft)];
      if (mixed && pool.length) { pool = shuffle(pool, seed + s.log.length); }
      pick = pool[0] || null;
      if (!pick) { const ahead = learning.find(i => i.due <= now + S.learnAheadMin * MIN); if (ahead) pick = ahead; }
    }
    const later = learning.filter(i => i.due > now).length;
    return { item: pick, counts: due, laterToday: later };
  }
  function shuffle(arr, seed) { const a = arr.slice(); let x = (seed * 2654435761) >>> 0 || 1; for (let i = a.length - 1; i > 0; i--) { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; const j = x % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  /* Record an answer: update the item and append to the log (with the previous state, for undo). */
  function review(s, itemId, rating, now) {
    const before = s.items[itemId]; if (!before || !RATINGS[rating]) return null;
    const after = answer(before, rating, now, s.settings);
    s.items[itemId] = after;
    s.log.push({ id: newId(), item: itemId, ts: now, rating, before: { ...before }, ivl: after.state === 'review' ? after.ivl : 0 });
    if (s.log.length > LIMITS.log) s.log.splice(0, s.log.length - LIMITS.log);
    return after;
  }
  function undo(s) {
    const e = s.log[s.log.length - 1]; if (!e || !e.before || !s.items[e.item]) return null;
    s.items[e.item] = { ...e.before }; s.log.pop(); return e;
  }

  /* ---------- notes ---------- */
  function addNote(s, fields, now = Date.now()) {
    const note = cleanNote({ id: newId(), created: now, updated: now, ...fields });
    if (!note || !s.decks.some(d => d.id === note.deckId)) throw new Error('Choose a deck.');
    const problem = checkNote(note); if (problem) throw new Error(problem);
    s.notes.push(note); syncItems(s); return note;
  }
  function checkNote(n) {
    if (!n.front.trim()) return n.type === 'cloze' ? 'Write the text with at least one {{c1::…}}.' : 'The front is empty.';
    if (n.type === 'cloze' && !clozeOrds(n.front).length) return 'A cloze card needs at least one deletion, like {{c1::answer}}.';
    if (n.type !== 'cloze' && !n.back.trim()) return 'The back is empty.';
    return '';
  }
  function updateNote(s, id, fields, now = Date.now()) {
    const i = s.notes.findIndex(n => n.id === id); if (i < 0) throw new Error('That card no longer exists.');
    const note = cleanNote({ ...s.notes[i], ...fields, id, updated: now }); const problem = checkNote(note); if (problem) throw new Error(problem);
    s.notes[i] = note; syncItems(s); return note;
  }
  function deleteNote(s, id) { s.notes = s.notes.filter(n => n.id !== id); syncItems(s); s.log = s.log.filter(e => !e.item.startsWith(id + ':')); }
  function deleteDeck(s, id) { const ids = s.notes.filter(n => n.deckId === id).map(n => n.id); for (const n of ids) deleteNote(s, n); s.decks = s.decks.filter(d => d.id !== id); s.mistakes.forEach(m => { if (m.deckId === id) m.deckId = ''; }); }

  function searchNotes(s, { query = '', deckId = '', tag = '', type = '' } = {}) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return s.notes.filter(n => (!deckId || n.deckId === deckId) && (!tag || n.tags.includes(tag)) && (!type || n.type === type) &&
      words.every(w => [n.front, n.back, n.extra, n.source, n.tags.join(' ')].join('\n').toLowerCase().includes(w)))
      .sort((a, b) => b.updated - a.updated);
  }

  /* ---------- Anki-compatible text interchange ----------
     Export uses Anki's plain-text headers (Anki 2.1.55 and later): tab separated, no HTML,
     note type, deck and tags columns. Basic and reversed cards keep Front and Back; cloze keeps
     Text and Back Extra. Explanations and sources of basic cards are not part of that format:
     the JSON backup keeps everything. */
  const ANKI_TYPE = { basic: 'Basic', reverse: 'Basic (and reversed card)', cloze: 'Cloze' };
  function quoteField(v, sep) { const t = String(v); return /["\n\r]/.test(t) || t.includes(sep) ? '"' + t.replace(/"/g, '""') + '"' : t; }
  function exportText(s, deckIds = null) {
    const sep = '\t', decks = new Map(s.decks.map(d => [d.id, d.name]));
    const lines = ['#separator:tab', '#html:false', '#notetype column:1', '#deck column:2', '#tags column:5'];
    for (const n of s.notes) {
      if (deckIds && !deckIds.includes(n.deckId)) continue;
      const second = n.type === 'cloze' ? [n.back, n.extra].filter(Boolean).join('\n') : n.back;
      lines.push([ANKI_TYPE[n.type], decks.get(n.deckId) || 'Default', n.front, second, n.tags.join(' ')].map(f => quoteField(f, sep)).join(sep));
    }
    return lines.join('\n') + '\n';
  }

  function parseDelimited(text, sep) {
    const rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; continue; }
      if (c === '"' && f === '') q = true;
      else if (c === sep) { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
      else f += c;
    }
    if (q) throw new Error('A quoted field is not closed.');
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows;
  }
  function stripHtml(t) {
    return t.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(div|p|li)>/gi, '\n').replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim();
  }

  /* Read Anki plain-text exports, our own export, or a simple two- or three-column CSV/TSV
     (front, back, tags). Returns notes ready to add; does not change the state. */
  function parseImport(text, { defaultDeck = 'Imported' } = {}) {
    if (typeof text !== 'string') throw new Error('This file could not be read as text.');
    text = text.replace(/^﻿/, '');
    if (text.length > 20e6) throw new Error('This file is too large to import.');
    const head = {}; const body = [];
    for (const line of text.split(/\r?\n/)) { const m = /^#([a-z ]+):(.*)$/i.exec(line); if (m && !body.length) head[m[1].trim().toLowerCase()] = m[2].trim(); else body.push(line); }
    const seps = { tab: '\t', comma: ',', semicolon: ';', pipe: '|', space: ' ', colon: ':' };
    let sep = seps[(head.separator || '').toLowerCase()] || head.separator;
    if (!sep || sep.length !== 1) { const all = body.join('\n'), first = body.find(l => l.trim()) || ''; sep = all.includes('\t') ? '\t' : first.includes(';') && !first.includes(',') ? ';' : ','; }
    const rows = parseDelimited(body.join('\n'), sep).filter(r => r.some(c => c.trim()));
    if (!rows.length) throw new Error('No cards were found in this file.');
    if (rows.length > 20000) throw new Error('This file has more than 20,000 rows.');
    const col = k => head[k + ' column'] ? Number(head[k + ' column']) - 1 : -1;
    const typeCol = col('notetype'), deckCol = col('deck'), tagCol = col('tags'), guidCol = col('guid');
    const html = (head.html || '').toLowerCase() === 'true';
    const notes = []; let skipped = 0;
    for (const r of rows) {
      const fields = r.filter((_, i) => i !== typeCol && i !== deckCol && i !== tagCol && i !== guidCol);
      const clean = v => (html ? stripHtml(v || '') : (v || '')).slice(0, LIMITS.text);
      const front = clean(fields[0]), back = clean(fields[1]);
      let tags = tagCol >= 0 ? r[tagCol] : '';
      if (tagCol < 0 && typeCol < 0 && fields.length >= 3 && !head.columns) tags = fields[2];
      const ntype = typeCol >= 0 ? String(r[typeCol] || '').toLowerCase() : '';
      let type = ntype.includes('cloze') ? 'cloze' : ntype.includes('revers') ? 'reverse' : 'basic';
      if (!ntype && clozeOrds(front).length) type = 'cloze';
      const note = { type, front, back: type === 'cloze' ? '' : back, extra: type === 'cloze' ? back : '', tags: cleanTags(tags), deck: (deckCol >= 0 ? String(r[deckCol] || '').trim() : '') || defaultDeck };
      if (checkNote({ ...note, back: note.back })) { skipped++; continue; }
      notes.push(note);
    }
    return { notes, skipped };
  }

  /* Add parsed notes, creating decks by name, skipping exact duplicates in the same deck. */
  function applyImport(s, parsed, { category = 'Other' } = {}, now = Date.now()) {
    let added = 0, dupes = 0; const made = [];
    const byName = new Map(s.decks.map(d => [d.name, d]));
    for (const n of parsed.notes) {
      let deck = byName.get(n.deck);
      if (!deck) { deck = { id: newId(), name: n.deck.slice(0, 120), category, created: now }; s.decks.push(deck); byName.set(deck.name, deck); made.push(deck.name); }
      if (s.notes.some(x => x.deckId === deck.id && x.type === n.type && x.front === n.front && x.back === n.back)) { dupes++; continue; }
      s.notes.push(cleanNote({ id: newId(), deckId: deck.id, type: n.type, front: n.front, back: n.back, extra: n.extra, tags: n.tags, created: now + added, updated: now }));
      added++;
    }
    syncItems(s);
    return { added, dupes, decks: made };
  }

  /* ---------- JSON backup ---------- */
  function toBackup(s) { return JSON.stringify({ ...s, exported: new Date().toISOString() }, null, 1); }
  function parseBackup(text) {
    let raw; try { raw = JSON.parse(text); } catch { throw new Error('This file is not valid JSON.'); }
    if (!raw || raw.format !== 'chamomile-study') throw new Error('This file is not a study desk backup.');
    const s = sanitizeState(raw);
    const dropped = (Array.isArray(raw.notes) ? raw.notes.length : 0) - s.notes.length;
    return { state: s, dropped: Math.max(0, dropped) };
  }
  /* Merge a backup into the current state. Nothing is deleted: notes and mistakes keep the more recently
     edited copy; scheduling keeps whichever copy was reviewed more recently; the history is combined. */
  function mergeStates(cur, inc) {
    const s = sanitizeState(JSON.parse(JSON.stringify(cur)));
    const r = { decks: 0, notes: 0, updated: 0, mistakes: 0 };
    for (const d of inc.decks) if (!s.decks.some(x => x.id === d.id)) { s.decks.push(d); r.decks++; }
    for (const n of inc.notes) { const i = s.notes.findIndex(x => x.id === n.id); if (i < 0) { s.notes.push(n); r.notes++; } else if (n.updated > s.notes[i].updated) { s.notes[i] = n; r.updated++; } }
    syncItems(s);
    for (const [id, it] of Object.entries(inc.items)) if (s.items[id] && it.last > s.items[id].last) s.items[id] = it;
    const logIds = new Set(s.log.map(e => e.id));
    for (const e of inc.log) if (!logIds.has(e.id)) s.log.push(e);
    s.log.sort((a, b) => a.ts - b.ts); if (s.log.length > LIMITS.log) s.log.splice(0, s.log.length - LIMITS.log);
    for (const m of inc.mistakes) { const i = s.mistakes.findIndex(x => x.id === m.id); if (i < 0) { s.mistakes.push(m); r.mistakes++; } else if (m.updated > s.mistakes[i].updated) s.mistakes[i] = m; }
    return { state: s, report: r };
  }

  function stats(s, now) {
    const today = dayNumber(now, s.settings.dayStartHour), items = Object.values(s.items);
    return { notes: s.notes.length, items: items.length, new: items.filter(i => i.state === 'new').length, learning: items.filter(i => i.state === 'learning' || i.state === 'relearning').length,
      review: items.filter(i => i.state === 'review').length, dueToday: items.filter(i => i.state === 'review' && i.due <= today).length, reviewedToday: s.log.filter(e => dayNumber(e.ts, s.settings.dayStartHour) === today).length };
  }

  const api = { MIN, DAY, DEFAULTS, CATEGORIES, CAUTION, TYPES, RATINGS, dayNumber, cleanTags, clozeOrds, clozeRender, faces, noteOrds, emptyState, sanitizeState, syncItems,
    answer, preview, formatWait, queue, review, undo, addNote, updateNote, deleteNote, deleteDeck, checkNote, searchNotes, exportText, parseDelimited, parseImport, applyImport, stripHtml,
    toBackup, parseBackup, mergeStates, stats, cleanMistake, newId };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SRS = api;
})(typeof window !== 'undefined' ? window : globalThis);

/* Notebook: a private notebook kept only in this browser.
   Nothing is sent, published or committed. localStorage is not encrypted: keep backups.
   The pure functions below (no DOM) are tested by scripts/test-notebook.js with Node. */
(function () {
  'use strict';
  const KEY = 'chamomile-notebook-v1';
  const CATEGORIES = ['reflections', 'observations', 'study', 'work', 'prayer', 'questions', 'ideas', 'nourishment'];
  const NOURISH = [
    ['meal', 'Meal or dish'], ['ingredients', 'Ingredients'], ['preparation', 'Preparation or recipe'],
    ['produce', 'Seasonal produce'], ['preservation', 'Fermentation or preserving'], ['feeling', 'Energy, appetite and satisfaction']
  ];
  const SUBJECTS = ['orthodoxy', 'pentecostalism', 'church-history', 'polissia', 'mathematics', 'learning', 'medicine',
    'emergency-response', 'craft', 'agriculture', 'stewardship', 'physical-culture', 'recovery', 'vocation', 'philosophy',
    'meal-prep', 'fire-academy', 'ukrainian-cooking', 'fermentation'];
  const LIMITS = { title: 200, body: 100000, tag: 40, tags: 20, field: 4000 };

  const today = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const str = (v, max) => typeof v === 'string' ? v.slice(0, max) : '';

  function cleanTags(input) {
    const list = Array.isArray(input) ? input : String(input || '').split(',');
    const out = [];
    for (const t of list) {
      const tag = String(t).trim().toLowerCase().replace(/\s+/g, '-').slice(0, LIMITS.tag);
      if (tag && !out.includes(tag)) out.push(tag);
      if (out.length >= LIMITS.tags) break;
    }
    return out;
  }

  /* Accept only well-formed entries; everything else is dropped, never executed or rendered as HTML. */
  function sanitize(x) {
    if (!x || typeof x !== 'object' || typeof x.id !== 'string' || !/^[\w-]{1,40}$/.test(x.id)) return null;
    const date = typeof x.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.date) ? x.date : null;
    if (!date) return null;
    const entry = {
      id: x.id, date, title: str(x.title, LIMITS.title), body: str(x.body, LIMITS.body),
      category: CATEGORIES.includes(x.category) ? x.category : 'reflections',
      tags: cleanTags(x.tags),
      created: Number.isFinite(x.created) ? x.created : Date.now(),
      updated: Number.isFinite(x.updated) ? x.updated : Date.now(),
    };
    if (x.nourish && typeof x.nourish === 'object') {
      const n = {};
      for (const [k] of NOURISH) { const v = str(x.nourish[k], LIMITS.field); if (v) n[k] = v; }
      if (Object.keys(n).length) entry.nourish = n;
    }
    return entry;
  }

  const isEmpty = e => !e.title.trim() && !e.body.trim() && !e.tags.length && !(e.nourish && Object.keys(e.nourish).length);

  function textOf(e) { return [e.title, e.body, e.category, e.tags.join(' '), ...(e.nourish ? Object.values(e.nourish) : [])].join('\n').toLowerCase(); }

  /* Every word of the query must appear somewhere in the entry. */
  function search(entries, { query = '', category = '', tag = '' } = {}) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return entries.filter(e => (!category || e.category === category) && (!tag || e.tags.includes(tag)) && words.every(w => textOf(e).includes(w)))
      .sort((a, b) => b.date.localeCompare(a.date) || b.updated - a.updated);
  }

  function toMarkdown(entries, exported = today()) {
    const parts = [`# Notebook\n\nExported ${exported}. ${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}.\n`];
    for (const e of entries.slice().sort((a, b) => a.date.localeCompare(b.date) || a.created - b.created)) {
      parts.push(`## ${e.date}${e.title ? ' — ' + e.title : ''}\n`);
      parts.push(`*${e.category}${e.tags.length ? ' · ' + e.tags.map(t => '#' + t).join(' ') : ''}*\n`);
      if (e.nourish) for (const [k, label] of NOURISH) if (e.nourish[k]) parts.push(`- **${label}:** ${e.nourish[k].replace(/\n/g, ' ')}`);
      if (e.nourish) parts.push('');
      if (e.body.trim()) parts.push(e.body.trim() + '\n');
    }
    return parts.join('\n');
  }

  function toBackup(entries) { return JSON.stringify({ format: 'chamomile-notebook', version: 1, exported: new Date().toISOString(), entries }, null, 2); }

  function parseBackup(text) {
    let data;
    try { data = JSON.parse(text); } catch { throw new Error('This file is not valid JSON.'); }
    const list = Array.isArray(data) ? data : data && data.format === 'chamomile-notebook' && Array.isArray(data.entries) ? data.entries : null;
    if (!list) throw new Error('This file is not a notebook backup.');
    const entries = list.map(sanitize).filter(Boolean);
    return { entries, skipped: list.length - entries.length };
  }

  /* Restore by merging: entries are matched by id and the most recently edited copy wins. Nothing is lost. */
  function merge(current, incoming) {
    const byId = new Map(current.map(e => [e.id, e]));
    let added = 0, updated = 0;
    for (const e of incoming) {
      const have = byId.get(e.id);
      if (!have) { byId.set(e.id, e); added++; }
      else if (e.updated > have.updated) { byId.set(e.id, e); updated++; }
    }
    return { entries: [...byId.values()], added, updated };
  }

  const api = { CATEGORIES, NOURISH, SUBJECTS, sanitize, cleanTags, search, toMarkdown, toBackup, parseBackup, merge, isEmpty };
  if (typeof module !== 'undefined') { module.exports = api; return; }

  /* ---------------- page ---------------- */
  const $ = id => document.getElementById(id);
  let entries = [], current = null, timer = null;
  const status = msg => { $('nb-status').textContent = msg; };

  /* Entries deleted in this tab, so a save does not bring them back from the stored copy. */
  const removed = new Set();
  let unreadable = false;
  function stored() {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (!Array.isArray(raw)) throw new Error('not a list');
    return raw.map(sanitize).filter(Boolean);
  }
  function load() {
    try { entries = stored(); unreadable = false; }
    catch { entries = []; unreadable = true; status('Saved entries could not be read, so nothing will be written over them.'); }
  }
  /* Save by merging with what is stored now (another tab, or the study desk, may have written since):
     the more recently edited copy of each entry wins, and entries deleted here stay deleted. */
  function persist() {
    if (unreadable) { status('Not saved: the stored notebook could not be read and is left untouched.'); return false; }
    try {
      const keep = e => !removed.has(e.id);
      entries = merge(stored().filter(keep), entries.filter(keep)).entries;
      if (current) current = entries.find(e => e.id === current.id) || null;
      localStorage.setItem(KEY, JSON.stringify(entries)); return true;
    } catch { status('Could not save: browser storage is unavailable or full. Export a backup.'); return false; }
  }

  // Fill selects and suggestions.
  for (const c of CATEGORIES) { $('nb-category').append(new Option(c[0].toUpperCase() + c.slice(1), c)); $('nb-filter-category').append(new Option(c[0].toUpperCase() + c.slice(1), c)); }
  for (const s of SUBJECTS) $('nb-tag-suggestions').append(new Option(s));
  const nourishWrap = $('nb-nourish');
  for (const [k, label] of NOURISH) {
    const id = 'nb-n-' + k, div = document.createElement('div'), l = document.createElement('label'), t = document.createElement('textarea');
    div.className = 'nb-field'; l.htmlFor = id; l.textContent = label; t.id = id; t.rows = k === 'preparation' ? 3 : 2; t.maxLength = LIMITS.field; t.dataset.nourish = k;
    if (k === 'feeling') t.placeholder = 'In your own words: how it sat, how you felt after.';
    div.append(l, t); nourishWrap.append(div);
  }

  const view = () => document.body.dataset.view || 'all';
  function renderList() {
    const q = $('nb-search').value, category = view() === 'nourishment' ? 'nourishment' : $('nb-filter-category').value, tag = $('nb-filter-tag').value;
    const found = search(entries, { query: q, category, tag });
    const list = $('nb-list'); list.replaceChildren();
    for (const e of found) {
      const li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.dataset.id = e.id; if (current && current.id === e.id) b.setAttribute('aria-current', 'true');
      const d = document.createElement('span'); d.className = 'nb-date'; d.textContent = e.date + ' · ' + e.category;
      const t = document.createElement('span'); t.className = 'nb-title'; t.textContent = e.title || (e.nourish && e.nourish.meal) || 'Untitled';
      const x = document.createElement('span'); x.className = 'nb-excerpt'; x.textContent = e.body.slice(0, 120);
      b.append(d, t, x); b.addEventListener('click', () => open(e.id)); li.append(b); list.append(li);
    }
    $('nb-count').textContent = `${found.length} of ${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}`;
    // tag filter options
    const tags = [...new Set(entries.flatMap(e => e.tags))].sort(), sel = $('nb-filter-tag'), keep = sel.value;
    sel.replaceChildren(new Option('All tags', '')); for (const t of tags) sel.append(new Option('#' + t, t)); sel.value = tags.includes(keep) ? keep : '';
    $('nb-export-md').disabled = $('nb-backup').disabled = !entries.length;
  }

  function syncPhoto() { document.body.dataset.photo = current ? $('nb-category').value : view() === 'nourishment' ? 'nourishment' : ''; }
  function fillEditor() {
    const e = current; if (!e) { syncPhoto(); } $('nb-editor').hidden = !e; $('nb-empty').hidden = !!e; if (!e) return;
    $('nb-date').value = e.date; $('nb-title').value = e.title; $('nb-category').value = e.category; $('nb-tags').value = e.tags.join(', '); $('nb-body').value = e.body;
    for (const t of nourishWrap.querySelectorAll('textarea')) t.value = (e.nourish && e.nourish[t.dataset.nourish]) || '';
    nourishWrap.hidden = e.category !== 'nourishment'; syncPhoto();
  }

  function dropIfEmpty() { if (current && isEmpty(current)) { removed.add(current.id); entries = entries.filter(e => e.id !== current.id); persist(); } }
  function open(id) { flush(); dropIfEmpty(); current = entries.find(e => e.id === id) || null; fillEditor(); renderList(); if (current) $('nb-body').focus({ preventScroll: true }); }
  function create() {
    flush(); dropIfEmpty();
    const now = Date.now();
    current = { id: newId(), date: today(), title: '', body: '', category: view() === 'nourishment' ? 'nourishment' : 'reflections', tags: [], created: now, updated: now };
    entries.push(current); fillEditor(); renderList(); $('nb-title').focus(); status('New entry. It saves as you write.');
  }

  function readEditor() {
    if (!current) return;
    current.date = /^\d{4}-\d{2}-\d{2}$/.test($('nb-date').value) ? $('nb-date').value : current.date;
    current.title = $('nb-title').value.slice(0, LIMITS.title); current.body = $('nb-body').value.slice(0, LIMITS.body);
    current.category = $('nb-category').value; current.tags = cleanTags($('nb-tags').value);
    const n = {}; for (const t of nourishWrap.querySelectorAll('textarea')) if (t.value.trim()) n[t.dataset.nourish] = t.value;
    if (Object.keys(n).length) current.nourish = n; else delete current.nourish;
    current.updated = Date.now();
  }
  function flush() { if (timer) { clearTimeout(timer); timer = null; readEditor(); if (persist()) status('Saved in this browser at ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '.'); renderList(); } }
  function schedule() { status('Writing…'); clearTimeout(timer); timer = setTimeout(flush, 700); }

  $('nb-editor').addEventListener('input', () => { schedule(); nourishWrap.hidden = $('nb-category').value !== 'nourishment'; syncPhoto(); });
  $('nb-editor').addEventListener('change', schedule);
  $('nb-new').addEventListener('click', create);
  $('nb-delete').addEventListener('click', () => {
    if (!current) return;
    if (!isEmpty(current) && !confirm('Delete this entry from this browser? This cannot be undone.')) return;
    clearTimeout(timer); timer = null; removed.add(current.id); entries = entries.filter(e => e.id !== current.id); current = null; persist(); fillEditor(); renderList(); status('Entry deleted.');
  });
  for (const id of ['nb-search', 'nb-filter-category', 'nb-filter-tag']) $(id).addEventListener('input', renderList);

  // Views: all entries, or nourishment only.
  for (const b of document.querySelectorAll('[data-view]')) b.addEventListener('click', () => {
    flush(); document.body.dataset.view = b.dataset.view;
    for (const o of document.querySelectorAll('[data-view]')) o.setAttribute('aria-pressed', String(o === b));
    $('nb-filter-category').closest('.nb-field').hidden = b.dataset.view === 'nourishment'; syncPhoto(); renderList();
  });

  // Quiet writing: hide everything but the page. Escape or the button returns.
  function focusMode(on) { document.body.classList.toggle('nb-focus', on); $('nb-focus').setAttribute('aria-pressed', String(on)); $('nb-focus').textContent = on ? 'Leave quiet writing' : 'Quiet writing'; if (on) $('nb-body').focus(); }
  $('nb-focus').addEventListener('click', () => focusMode(!document.body.classList.contains('nb-focus')));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('nb-focus')) focusMode(false); });

  // Files
  function download(name, text, type) { const url = URL.createObjectURL(new Blob([text], { type })); const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
  $('nb-export-md').addEventListener('click', () => { flush(); const list = search(entries, { query: $('nb-search').value, category: view() === 'nourishment' ? 'nourishment' : $('nb-filter-category').value, tag: $('nb-filter-tag').value }); download(`notebook-${today()}.md`, toMarkdown(list), 'text/markdown'); status(`Exported ${list.length} entries as Markdown.`); });
  $('nb-backup').addEventListener('click', () => { flush(); download(`notebook-backup-${today()}.json`, toBackup(entries), 'application/json'); status('Backup downloaded. Keep it somewhere safe.'); });
  $('nb-restore').addEventListener('change', async ev => {
    const file = ev.target.files[0]; ev.target.value = ''; if (!file) return;
    try {
      const { entries: incoming, skipped } = parseBackup(await file.text());
      if (!confirm(`Restore ${incoming.length} entries from “${file.name}”? They are merged with this notebook; where both have the same entry, the more recently edited one is kept.`)) return;
      flush(); for (const e of incoming) removed.delete(e.id); const r = merge(entries, incoming); entries = r.entries;
      if (persist()) status(`Restored: ${r.added} added, ${r.updated} updated${skipped ? `, ${skipped} unreadable skipped` : ''}.`);
      current = current && entries.find(e => e.id === current.id) || null; fillEditor(); renderList();
    } catch (err) { status(err.message); }
  });
  $('nb-clear').addEventListener('click', () => {
    if (!entries.length) return;
    if (!confirm('Erase every notebook entry from this browser? Download a backup first if you want to keep them.')) return;
    if (!confirm('This cannot be undone. Erase all entries?')) return;
    clearTimeout(timer); timer = null; try { for (const e of stored()) removed.add(e.id); } catch {} for (const e of entries) removed.add(e.id); entries = []; current = null; persist(); fillEditor(); renderList(); status('All entries erased from this browser.');
  });
  window.addEventListener('pagehide', flush);
  // Another tab (or the study desk) changed the notebook: show it, unless this tab is mid-sentence.
  window.addEventListener('storage', e => {
    if (e.key !== KEY || timer) return;
    const before = current && current.updated;
    load(); if (current) current = entries.find(x => x.id === current.id) || null;
    renderList(); if (!current || current.updated !== before) fillEditor();
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

  document.body.dataset.view = 'all';
  load(); renderList(); fillEditor();
  $('nb-app').hidden = false;
})();

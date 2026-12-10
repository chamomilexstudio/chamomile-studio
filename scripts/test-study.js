// Tests for srs.js. Run: TZ=America/Los_Angeles node scripts/test-study.js
// Dates are fixed so scheduling, day boundaries and daylight saving are checked exactly.
process.env.TZ = process.env.TZ || 'America/Los_Angeles';
const assert = require('assert');
const S = require('../srs.js');
let n = 0; const t = (name, fn) => { try { fn(); n++; } catch (e) { console.error('FAIL:', name); throw e; } };
const at = (s) => new Date(s).getTime();           // local time
const MIN = 60000;
const NOW = at('2027-01-20T09:00:00');
const today = S.dayNumber(NOW);
const item = (o = {}) => ({ id: 'n1:0', noteId: 'n1', ord: 0, state: 'new', due: 0, ivl: 0, ease: 2.5, step: 0, reps: 0, lapses: 0, last: 0, ...o });

// ---- learning ----
t('new: Again → first step (1 min)', () => { const r = S.answer(item(), 1, NOW); assert.strictEqual(r.state, 'learning'); assert.strictEqual(r.due - NOW, 1 * MIN); });
t('new: Hard → average of first two steps (5.5 min)', () => { const r = S.answer(item(), 2, NOW); assert.strictEqual(r.due - NOW, 5.5 * MIN); });
t('new: Good → second step (10 min)', () => { const r = S.answer(item(), 3, NOW); assert.strictEqual(r.step, 1); assert.strictEqual(r.due - NOW, 10 * MIN); });
t('learning: Good on last step graduates at 1 day', () => { const r = S.answer(item({ state: 'learning', step: 1 }), 3, NOW); assert.strictEqual(r.state, 'review'); assert.strictEqual(r.ivl, 1); assert.strictEqual(r.due, today + 1); });
t('new: Easy graduates at 4 days', () => { const r = S.answer(item(), 4, NOW); assert.strictEqual(r.state, 'review'); assert.strictEqual(r.ivl, 4); assert.strictEqual(r.due, today + 4); });
t('learning: Again returns to the first step', () => { const r = S.answer(item({ state: 'learning', step: 1 }), 1, NOW); assert.strictEqual(r.step, 0); assert.strictEqual(r.due - NOW, MIN); });
t('learning: Hard on a later step repeats it', () => { const r = S.answer(item({ state: 'learning', step: 1 }), 2, NOW); assert.strictEqual(r.step, 1); assert.strictEqual(r.due - NOW, 10 * MIN); });

// ---- review ----
const rev = (o = {}) => item({ state: 'review', ivl: 10, ease: 2.5, due: today, reps: 5, ...o });
t('review on time: Hard 12, Good 25, Easy 33 days', () => {
  assert.strictEqual(S.answer(rev(), 2, NOW).ivl, 12); assert.strictEqual(S.answer(rev(), 3, NOW).ivl, 25); assert.strictEqual(S.answer(rev(), 4, NOW).ivl, 33);
});
t('review ease changes: Hard −0.15, Good unchanged, Easy +0.15', () => {
  assert.ok(Math.abs(S.answer(rev(), 2, NOW).ease - 2.35) < 1e-9); assert.strictEqual(S.answer(rev(), 3, NOW).ease, 2.5); assert.ok(Math.abs(S.answer(rev(), 4, NOW).ease - 2.65) < 1e-9);
});
t('missed reviews earn overdue credit (4 days late)', () => {
  const late = rev({ due: today - 4 });
  assert.strictEqual(S.answer(late, 2, NOW).ivl, 13); assert.strictEqual(S.answer(late, 3, NOW).ivl, 30); assert.strictEqual(S.answer(late, 4, NOW).ivl, 46);
});
t('intervals always increase from Hard to Good to Easy, even at ease floor', () => {
  const r = rev({ ivl: 1, ease: 1.3 }); const h = S.answer(r, 2, NOW).ivl, g = S.answer(r, 3, NOW).ivl, e = S.answer(r, 4, NOW).ivl; assert.ok(h >= 2 && g > h && e > g, [h, g, e]);
});
t('lapse: Again → relearning, ease −0.2, interval 1, 10 min step', () => {
  const r = S.answer(rev(), 1, NOW); assert.strictEqual(r.state, 'relearning'); assert.strictEqual(r.lapses, 1); assert.ok(Math.abs(r.ease - 2.3) < 1e-9); assert.strictEqual(r.ivl, 1); assert.strictEqual(r.due - NOW, 10 * MIN);
  const g = S.answer(r, 3, NOW + 10 * MIN); assert.strictEqual(g.state, 'review'); assert.strictEqual(g.due, today + 1);
});
t('repeated failures stop at the 1.3 ease floor', () => {
  let r = rev(); for (let i = 0; i < 12; i++) { r = S.answer(r, 1, NOW); r = S.answer(r, 3, NOW); r = { ...r, due: today }; }
  assert.strictEqual(r.ease, 1.3); assert.strictEqual(r.lapses, 12);
});
t('intervals are capped at 100 years', () => { assert.ok(S.answer(rev({ ivl: 30000, ease: 3 }), 4, NOW).ivl <= 36500); });

// ---- day boundary and daylight saving ----
t('the day starts at 04:00: 03:30 belongs to the previous day', () => {
  assert.strictEqual(S.dayNumber(at('2027-01-21T03:30:00')), S.dayNumber(at('2027-01-20T12:00:00')));
  assert.strictEqual(S.dayNumber(at('2027-01-21T04:00:00')), S.dayNumber(at('2027-01-20T12:00:00')) + 1);
});
t('daylight saving does not skip or repeat a day', () => {
  assert.strictEqual(S.dayNumber(at('2027-03-15T12:00:00')) - S.dayNumber(at('2027-03-13T12:00:00')), 2);
  assert.strictEqual(S.dayNumber(at('2027-11-08T12:00:00')) - S.dayNumber(at('2027-11-06T12:00:00')), 2);
});

// ---- whole-state behaviour ----
function deckState(nNotes = 5, type = 'basic') {
  const s = S.emptyState(); s.decks.push({ id: 'd1', name: 'Fire science', category: 'Fire Science', created: 1 });
  for (let i = 0; i < nNotes; i++) S.addNote(s, { deckId: 'd1', type, front: 'Q' + i, back: 'A' + i }, NOW - 1000 + i);
  return s;
}
t('daily new limit holds, and resets the next day', () => {
  const s = deckState(5); s.settings.newPerDay = 2;
  for (let i = 0; i < 2; i++) { const q = S.queue(s, NOW); S.review(s, q.item.id, 4, NOW); }
  assert.strictEqual(S.queue(s, NOW).item, null);
  assert.strictEqual(S.queue(s, at('2027-01-21T05:00:00')).counts.new, 2);
});
t('a review that is due appears at the day start, not at 03:30', () => {
  const s = deckState(1); const id = Object.keys(s.items)[0]; s.items[id] = { ...s.items[id], state: 'review', ivl: 3, due: S.dayNumber(at('2027-01-21T12:00:00')) };
  assert.strictEqual(S.queue(s, at('2027-01-21T03:30:00')).item, null);
  assert.strictEqual(S.queue(s, at('2027-01-21T04:01:00')).item.id, id);
});
t('daily review limit holds', () => {
  const s = deckState(4); s.settings.reviewsPerDay = 1; s.settings.newPerDay = 0;
  for (const id of Object.keys(s.items)) s.items[id] = { ...s.items[id], state: 'review', ivl: 2, due: today };
  S.review(s, S.queue(s, NOW).item.id, 3, NOW);
  assert.strictEqual(S.queue(s, NOW).item, null);
});
t('learning cards come before reviews and new cards; future learning waits', () => {
  const s = deckState(2); const [a, b] = Object.keys(s.items);
  S.review(s, a, 3, NOW);                                    // a now learning, due in 10 min
  assert.strictEqual(S.queue(s, NOW).item.id, b);           // b (new) shown meanwhile
  assert.strictEqual(S.queue(s, NOW + 11 * MIN).item.id, a);
});
t('learn-ahead: with nothing else, a learning card due within 20 minutes is shown', () => {
  const s = deckState(1); const [a] = Object.keys(s.items); S.review(s, a, 3, NOW);
  assert.strictEqual(S.queue(s, NOW).item.id, a);
});
t('reversible cards make two items, and the sibling waits until tomorrow', () => {
  const s = deckState(1, 'reverse'); assert.strictEqual(Object.keys(s.items).length, 2);
  const first = S.queue(s, NOW).item; S.review(s, first.id, 4, NOW);
  assert.strictEqual(S.queue(s, NOW).item, null);
  const next = S.queue(s, at('2027-01-21T09:00:00')).item; assert.ok(next && next.id !== first.id);
});
t('undo restores the card and the counts', () => {
  const s = deckState(1); const id = Object.keys(s.items)[0]; const before = JSON.stringify(s.items[id]);
  S.review(s, id, 4, NOW); assert.strictEqual(s.items[id].state, 'review');
  S.undo(s); assert.strictEqual(JSON.stringify(s.items[id]), before); assert.strictEqual(s.log.length, 0);
  assert.strictEqual(S.undo(s), null);
});
t('editing a card keeps its schedule; removing a cloze number removes only that item', () => {
  const s = S.emptyState(); s.decks.push({ id: 'd1', name: 'A&P', category: 'Anatomy and Physiology', created: 1 });
  const note = S.addNote(s, { deckId: 'd1', type: 'cloze', front: 'The {{c1::heart}} has {{c2::four}} chambers' }, NOW);
  assert.deepStrictEqual(Object.keys(s.items).sort(), [note.id + ':1', note.id + ':2']);
  S.review(s, note.id + ':1', 4, NOW);
  S.updateNote(s, note.id, { front: 'The {{c1::heart}} has four chambers' }, NOW + 1);
  assert.deepStrictEqual(Object.keys(s.items), [note.id + ':1']); assert.strictEqual(s.items[note.id + ':1'].state, 'review');
});
t('validation of new cards', () => {
  const s = deckState(0);
  assert.throws(() => S.addNote(s, { deckId: 'd1', type: 'basic', front: 'Q', back: '' }), /back is empty/);
  assert.throws(() => S.addNote(s, { deckId: 'd1', type: 'cloze', front: 'no deletions' }), /at least one deletion/);
  assert.throws(() => S.addNote(s, { deckId: 'zz', type: 'basic', front: 'Q', back: 'A' }), /Choose a deck/);
});
t('cloze rendering, with and without hints', () => {
  const r = S.clozeRender('{{c1::Oxygen::gas}} binds {{c2::haemoglobin}}', 1);
  assert.strictEqual(r.front.map(x => x.t).join(''), '[gas] binds haemoglobin');
  assert.strictEqual(r.back.map(x => x.t).join(''), 'Oxygen binds haemoglobin');
  assert.strictEqual(S.clozeRender('{{c1::a}} {{c2::b}}', 2).front.map(x => x.t).join(''), 'a […]'.replace('[…]', '[…]'));
});
t('search and filters', () => {
  const s = deckState(3); s.notes[1].tags = ['hose']; assert.strictEqual(S.searchNotes(s, { query: 'q1' }).length, 1); assert.strictEqual(S.searchNotes(s, { tag: 'hose' }).length, 1); assert.strictEqual(S.searchNotes(s, { deckId: 'none' }).length, 0);
});
t('deleting a deck removes its cards and history', () => {
  const s = deckState(2); S.review(s, Object.keys(s.items)[0], 3, NOW); S.deleteDeck(s, 'd1');
  assert.strictEqual(s.notes.length, 0); assert.strictEqual(Object.keys(s.items).length, 0); assert.strictEqual(s.log.length, 0);
});

// ---- interchange ----
t('text export → import round trip, all three types, with tabs, quotes and newlines', () => {
  const s = S.emptyState(); s.decks.push({ id: 'd1', name: 'Medicine', category: 'Emergency Medicine', created: 1 });
  S.addNote(s, { deckId: 'd1', type: 'basic', front: 'Line one\nline "two"', back: 'tab\there', tags: ['a', 'b'] }, NOW);
  S.addNote(s, { deckId: 'd1', type: 'reverse', front: 'cor', back: 'heart' }, NOW + 1);
  S.addNote(s, { deckId: 'd1', type: 'cloze', front: '{{c1::Adenosine}} slows AV conduction', extra: 'Study note only' }, NOW + 2);
  const txt = S.exportText(s);
  assert.ok(txt.startsWith('#separator:tab\n#html:false\n#notetype column:1\n#deck column:2\n#tags column:5\n'));
  const p = S.parseImport(txt);
  assert.strictEqual(p.notes.length, 3); assert.strictEqual(p.skipped, 0);
  assert.deepStrictEqual(p.notes.map(x => x.type), ['basic', 'reverse', 'cloze']);
  assert.strictEqual(p.notes[0].front, 'Line one\nline "two"'); assert.strictEqual(p.notes[0].back, 'tab\there'); assert.deepStrictEqual(p.notes[0].tags, ['a', 'b']);
  assert.strictEqual(p.notes[2].extra, 'Study note only'); assert.strictEqual(p.notes[0].deck, 'Medicine');
});
t('plain Anki-style two-column TSV and three-column CSV', () => {
  let p = S.parseImport('Front one\tBack one\nFront two\tBack two\n', { defaultDeck: 'Spanish' });
  assert.strictEqual(p.notes.length, 2); assert.strictEqual(p.notes[0].deck, 'Spanish');
  p = S.parseImport('"Hello, world","Hola, mundo",greeting\n"Thank you",Gracias,polite\n');
  assert.strictEqual(p.notes[0].front, 'Hello, world'); assert.strictEqual(p.notes[0].back, 'Hola, mundo'); assert.deepStrictEqual(p.notes[1].tags, ['polite']);
});
t('Anki HTML exports are converted to text', () => {
  const p = S.parseImport('#separator:tab\n#html:true\n<b>Bold</b>&nbsp;front<br>two\tA &amp; B\n');
  assert.strictEqual(p.notes[0].front, 'Bold front\ntwo'); assert.strictEqual(p.notes[0].back, 'A & B');
});
t('malformed or empty files are refused; incomplete rows skipped', () => {
  assert.throws(() => S.parseImport('"unclosed\tfield\n'), /not closed/);
  assert.throws(() => S.parseImport('\n\n'), /No cards/);
  assert.strictEqual(S.parseImport('only front\nQ\tA\n').skipped, 1);
});
t('import skips duplicates already in the deck', () => {
  const s = deckState(1); s.decks[0].name = 'Fire science';
  const r = S.applyImport(s, S.parseImport('Q0\tA0\nNew\tCard\n', { defaultDeck: 'Fire science' }));
  assert.strictEqual(r.added, 1); assert.strictEqual(r.dupes, 1); assert.strictEqual(s.decks.length, 1);
});

// ---- backup ----
t('JSON backup round trip keeps cards, scheduling, history and mistakes', () => {
  const s = deckState(2); const id = Object.keys(s.items)[0]; S.review(s, id, 4, NOW);
  s.mistakes.push(S.cleanMistake({ id: 'm1', question: 'Q', attempt: 'wrong', correction: 'right', error: 'misread', source: 'IFSTA ch. 3' }));
  const back = S.parseBackup(S.toBackup(s)).state;
  assert.deepStrictEqual(back.items, s.items); assert.deepStrictEqual(back.notes, s.notes); assert.strictEqual(back.log.length, 1); assert.strictEqual(back.mistakes[0].error, 'misread');
});
t('backup validation refuses other files and drops broken records', () => {
  assert.throws(() => S.parseBackup('{bad'), /not valid JSON/);
  assert.throws(() => S.parseBackup('{"format":"other"}'), /not a study desk backup/);
  const r = S.parseBackup(JSON.stringify({ format: 'chamomile-study', decks: [{ id: 'd1', name: 'D' }], notes: [{ id: 'ok', deckId: 'd1', front: 'a', back: 'b' }, { id: 'x', deckId: 'missing' }, { id: '<script>' }], items: { 'ghost:0': { state: 'review' } } }));
  assert.strictEqual(r.state.notes.length, 1); assert.strictEqual(r.dropped, 2); assert.ok(!r.state.items['ghost:0']);
});
t('merge keeps newer edits and newer scheduling, loses nothing', () => {
  const a = deckState(2); const b = JSON.parse(JSON.stringify(a));
  const id = Object.keys(a.items)[0];
  S.review(b, id, 4, NOW + 5000);                           // b reviewed later
  b.notes[1].front = 'edited in b'; b.notes[1].updated = NOW + 9e6;
  a.notes.push({ ...a.notes[0], id: 'onlyA', front: 'only in a' }); S.syncItems(a);
  const { state, report } = S.mergeStates(a, S.sanitizeState(b));
  assert.strictEqual(state.items[id].state, 'review'); assert.strictEqual(state.notes.find(x => x.id === b.notes[1].id).front, 'edited in b');
  assert.ok(state.notes.some(x => x.id === 'onlyA')); assert.strictEqual(report.updated, 1); assert.strictEqual(state.log.length, 1);
});
t('button previews read sensibly', () => {
  const p = S.preview(item(), NOW); assert.deepStrictEqual([1, 2, 3, 4].map(r => S.formatWait(p[r])), ['1m', '6m', '10m', '4d']);
  assert.strictEqual(S.formatWait({ days: 45 }), '1.5mo'); assert.strictEqual(S.formatWait({ days: 400 }), '1.1y');
});
console.log(`study: ${n} tests passed (TZ=${process.env.TZ})`);

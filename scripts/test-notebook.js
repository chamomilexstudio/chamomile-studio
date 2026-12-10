// Tests for the notebook's pure functions: node scripts/test-notebook.js
const assert = require('assert');
const nb = require('../notebook.js');
let n = 0; const t = (name, fn) => { fn(); n++; };
const e = (o = {}) => ({ id: 'a1', date: '2026-12-09', title: 'Morning', body: 'Walked to the river.', category: 'observations', tags: ['polissia'], created: 1, updated: 1, ...o });

t('sanitize keeps a good entry', () => assert.deepStrictEqual(nb.sanitize(e()), e()));
t('sanitize rejects bad id or date', () => { assert.strictEqual(nb.sanitize(e({ id: '<x>' })), null); assert.strictEqual(nb.sanitize(e({ date: '9/12/26' })), null); assert.strictEqual(nb.sanitize(null), null); });
t('sanitize defaults unknown category', () => assert.strictEqual(nb.sanitize(e({ category: 'secret' })).category, 'reflections'));
t('sanitize keeps only known nourishment fields', () => { const s = nb.sanitize(e({ category: 'nourishment', nourish: { meal: 'Borshch', score: 9, calories: '400' } })); assert.deepStrictEqual(s.nourish, { meal: 'Borshch' }); });
t('sanitize coerces non-string text', () => assert.strictEqual(nb.sanitize(e({ body: { evil: 1 } })).body, ''));
t('cleanTags normalises and dedupes', () => assert.deepStrictEqual(nb.cleanTags(' Church History, church history ,, Fire Academy'), ['church-history', 'fire-academy']));
t('isEmpty', () => { assert.ok(nb.isEmpty(e({ title: '', body: '  ', tags: [] }))); assert.ok(!nb.isEmpty(e())); });

const list = [e(), e({ id: 'b2', date: '2026-12-10', title: 'Kvas', body: 'Second day of fermenting.', category: 'nourishment', tags: ['fermentation'], nourish: { meal: 'Bread kvas', preservation: 'rye crusts, raisins' } }), e({ id: 'c3', date: '2026-12-01', title: '', body: 'Prayer before the shift.', category: 'prayer', tags: [] })];
t('search by words across fields', () => { assert.deepStrictEqual(nb.search(list, { query: 'rye' }).map(x => x.id), ['b2']); assert.deepStrictEqual(nb.search(list, { query: 'RIVER walked' }).map(x => x.id), ['a1']); assert.strictEqual(nb.search(list, { query: 'river kvas' }).length, 0); });
t('search filters and sorts newest first', () => { assert.deepStrictEqual(nb.search(list).map(x => x.id), ['b2', 'a1', 'c3']); assert.deepStrictEqual(nb.search(list, { category: 'prayer' }).map(x => x.id), ['c3']); assert.deepStrictEqual(nb.search(list, { tag: 'polissia' }).map(x => x.id), ['a1']); });
t('markdown export is chronological and readable', () => { const md = nb.toMarkdown(list, '2026-12-11'); assert.ok(md.startsWith('# Notebook\n\nExported 2026-12-11. 3 entries.')); assert.ok(md.indexOf('2026-12-01') < md.indexOf('2026-12-09')); assert.ok(md.includes('## 2026-12-10 — Kvas')); assert.ok(md.includes('- **Fermentation or preserving:** rye crusts, raisins')); assert.ok(md.includes('#polissia')); });
t('backup round trip', () => { const r = nb.parseBackup(nb.toBackup(list)); assert.deepStrictEqual(r.entries, list); assert.strictEqual(r.skipped, 0); });
t('backup rejects other files and skips bad entries', () => { assert.throws(() => nb.parseBackup('not json'), /not valid JSON/); assert.throws(() => nb.parseBackup('{"a":1}'), /not a notebook backup/); const r = nb.parseBackup(JSON.stringify({ format: 'chamomile-notebook', version: 1, entries: [e(), { id: 'x' }] })); assert.strictEqual(r.entries.length, 1); assert.strictEqual(r.skipped, 1); });
t('merge keeps newest copy and loses nothing', () => { const cur = [e({ updated: 5, body: 'local' }), e({ id: 'z9' })]; const inc = [e({ updated: 3, body: 'older' }), e({ id: 'b2', updated: 2 })]; let r = nb.merge(cur, inc); assert.strictEqual(r.entries.length, 3); assert.strictEqual(r.entries.find(x => x.id === 'a1').body, 'local'); assert.strictEqual(r.added, 1); assert.strictEqual(r.updated, 0); r = nb.merge(cur, [e({ updated: 9, body: 'newer' })]); assert.strictEqual(r.entries.find(x => x.id === 'a1').body, 'newer'); assert.strictEqual(r.updated, 1); });
t('no scoring vocabulary in the nourishment fields', () => { const words = nb.NOURISH.map(x => x[1]).join(' ').toLowerCase(); for (const w of ['calorie', 'weight', 'score', 'good', 'bad', 'cheat', 'diet']) assert.ok(!words.includes(w), w); });
console.log(`notebook: ${n} tests passed`);

import test from 'node:test';
import assert from 'node:assert/strict';
import { snapshot, withRevision, draftKey } from '../src/lib/note-safety.js';
import { convertSolarToLunar } from '../src/lib/lunar.js';

test('revision history keeps the previous content and the last 20 versions', () => {
  const old = { title: 'Old', content: 'Previous', items: [{ id: 'a', text: 'One', done: false }], revisions: Array.from({ length: 25 }, (_, i) => ({ title: String(i) })) };
  const result = withRevision(old, { title: 'New', content: 'Next' });
  assert.equal(result.title, 'New');
  assert.equal(result.revisions.length, 20);
  assert.equal(result.revisions[0].title, '6');
  assert.equal(result.revisions[19].content, 'Previous');
  old.items[0].text = 'Changed';
  assert.equal(result.revisions[19].items[0].text, 'One');
});
test('drafts are isolated by account and note', () => {
  assert.notEqual(draftKey('alice', 'n1'), draftKey('bob', 'n1'));
  assert.notEqual(draftKey('alice', 'n1'), draftKey('alice', 'n2'));
  assert.notEqual(draftKey('alice', null), draftKey('alice', 'n1'));
  assert.deepEqual(snapshot({ title: 'A' }).items, []);
});
test('lunar date fixtures include the leap second month of 2023', () => {
  assert.deepEqual(convertSolarToLunar(10, 2, 2024), { day: 1, month: 1, year: 2024, leap: 0 });
  assert.deepEqual(convertSolarToLunar(22, 3, 2023), { day: 1, month: 2, year: 2023, leap: 1 });
  assert.deepEqual(convertSolarToLunar(9, 11, 2026), { day: 1, month: 10, year: 2026, leap: 0 });
});
test('preview pagination, trash and restore preserve original content', async () => {
  const values = new Map();
  globalThis.localStorage = { getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, v) };
  const { localPreview } = await import('../src/api/localPreview.js');
  const notes = localPreview.entities.Note;
  const first = await notes.list('title', 1, 0);
  const second = await notes.list('title', 1, 1);
  assert.notEqual(first[0].id, second[0].id);
  const created = await notes.create({ title: 'Recovery', content: '<p>Keep this</p>' });
  await notes.update(created.id, { deleted_at: new Date().toISOString() });
  assert.equal((await notes.get(created.id)).content, '<p>Keep this</p>');
  await notes.update(created.id, { deleted_at: '' });
  assert.equal((await notes.get(created.id)).deleted_at, '');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
 blankInteraction, buildTimeline, contactFieldsAfterChange, countsAsContact, lastContactDate, nextContactAfterLog, validateInteraction, viewedProperties, vnDate,
} from '../src/lib/customer-interactions.js';

test('Vietnam date is UTC+7', () => {
 assert.equal(vnDate('2026-12-12T16:59:59Z'), '2026-12-12');
 assert.equal(vnDate('2026-12-12T17:00:00Z'), '2026-12-13');
 assert.equal(vnDate('2026-12-12T17:00:01Z'), '2026-12-13');
});

test('only real conversations count as contact', () => {
 assert.ok(countsAsContact({ kind: 'goi_dien', outcome: '' }));
 assert.ok(countsAsContact({ kind: 'dan_xem', outcome: 'tich_cuc' }));
 assert.ok(!countsAsContact({ kind: 'ghi_chu', outcome: '' }));
 assert.ok(!countsAsContact({ kind: 'goi_dien', outcome: 'khong_lien_lac_duoc' }));
 assert.equal(lastContactDate([]), null);
 assert.equal(lastContactDate([
  { kind: 'goi_dien', outcome: '', occurred_at: '2026-12-10T03:00:00Z' },
  { kind: 'zalo', outcome: '', occurred_at: '2026-12-12T18:00:00Z' },
  { kind: 'ghi_chu', outcome: '', occurred_at: '2026-12-20T03:00:00Z' },
  { kind: 'goi_dien', outcome: 'khong_lien_lac_duoc', occurred_at: '2026-12-21T03:00:00Z' },
 ]), '2026-12-13');
});

test('logging contact clears a due follow-up unless a new one is set', () => {
 const call = { kind: 'goi_dien', outcome: '', occurred_at: '2026-12-12T03:00:00Z', next_contact_date: null };
 assert.equal(nextContactAfterLog('2026-12-12', call), null);
 assert.equal(nextContactAfterLog('2026-12-11', call), null);
 assert.equal(nextContactAfterLog('2026-12-13', call), '2026-12-13');
 assert.equal(nextContactAfterLog(null, call), null);
 assert.equal(nextContactAfterLog('2026-12-12', { ...call, next_contact_date: '2026-12-20' }), '2026-12-20');
 assert.equal(nextContactAfterLog('2026-12-12', { ...call, kind: 'ghi_chu' }), '2026-12-12');
 assert.equal(nextContactAfterLog('2026-12-12', { ...call, outcome: 'khong_lien_lac_duoc' }), '2026-12-12');
});

test('contactFieldsAfterChange mirrors the database trigger', () => {
 const customer = { next_contact_date: '2026-12-12', last_contact_date: null };
 const a = { id: 'a', kind: 'goi_dien', outcome: '', occurred_at: '2026-12-12T03:00:00Z', next_contact_date: null };
 assert.deepEqual(contactFieldsAfterChange(customer, [a], 'insert', a), { last_contact_date: '2026-12-12', next_contact_date: null });
 const note = { id: 'n', kind: 'ghi_chu', outcome: '', occurred_at: '2026-12-14T00:00:00Z', next_contact_date: '2026-12-25' };
 assert.deepEqual(contactFieldsAfterChange({ next_contact_date: null }, [a, note], 'insert', note), { last_contact_date: '2026-12-12', next_contact_date: '2026-12-25' });
 const moved = { ...a, occurred_at: '2026-12-10T00:00:00Z' };
 assert.deepEqual(contactFieldsAfterChange({ next_contact_date: '2026-12-25' }, [moved], 'update', moved, a), { last_contact_date: '2026-12-10', next_contact_date: '2026-12-25' });
 const withNext = { ...a, next_contact_date: '2026-12-18' };
 assert.deepEqual(contactFieldsAfterChange({ next_contact_date: '2026-12-25' }, [withNext], 'update', withNext, a), { last_contact_date: '2026-12-12', next_contact_date: '2026-12-18' });
 assert.deepEqual(contactFieldsAfterChange({ next_contact_date: '2026-12-18' }, [], 'delete', a), { last_contact_date: null, next_contact_date: '2026-12-18' });
});

test('interaction validation', () => {
 const now = Date.parse('2026-12-13T05:00:00Z');
 const ok = { ...blankInteraction('goi_dien'), summary: 'Khách quan tâm căn 2PN', occurred_at: '2026-12-13T04:00:00Z' };
 assert.equal(validateInteraction(ok, now), '');
 assert.ok(validateInteraction({ ...ok, kind: 'sms' }, now));
 assert.ok(validateInteraction({ ...ok, outcome: 'x' }, now));
 assert.ok(validateInteraction({ ...ok, summary: '   ' }, now));
 assert.ok(validateInteraction({ ...ok, summary: 'x'.repeat(2001) }, now));
 assert.ok(validateInteraction({ ...ok, occurred_at: 'không phải ngày' }, now));
 assert.ok(validateInteraction({ ...ok, occurred_at: '2026-12-13T05:10:00Z' }, now));
 assert.equal(validateInteraction({ ...ok, occurred_at: '2026-12-13T05:04:00Z' }, now), '');
 assert.ok(validateInteraction({ ...ok, property_ref: 'x'.repeat(301) }, now));
 assert.ok(validateInteraction({ ...ok, next_step: 'x'.repeat(301) }, now));
 assert.ok(validateInteraction({ ...ok, next_contact_date: '2026-12-12' }, now));
 assert.equal(validateInteraction({ ...ok, next_contact_date: '2026-12-13' }, now), '');
});

test('timeline separates upcoming items and groups history by day', () => {
 const now = Date.parse('2026-12-13T05:00:00Z');
 const today = '2026-12-13';
 const { upcoming, history } = buildTimeline({
  interactions: [
   { id: 'i1', occurred_at: '2026-12-12T03:00:00Z', kind: 'goi_dien' },
   { id: 'i2', occurred_at: '2026-12-12T09:00:00Z', kind: 'zalo' },
   { id: 'i3', occurred_at: '2026-12-10T03:00:00Z', kind: 'dan_xem' },
  ],
  appointments: [
   { id: 'a1', start_time: '2026-12-14T03:00:00Z', is_completed: false },
   { id: 'a2', start_time: '2026-12-14T08:00:00Z', is_completed: true },
   { id: 'a3', start_time: '2026-12-11T03:00:00Z', is_completed: false },
  ],
  tasks: [
   { id: 't1', due_date: '2026-12-12', status: 'todo', created_date: '2026-12-01T00:00:00Z' },
   { id: 't2', due_date: '2026-12-20', status: 'doing', created_date: '2026-12-01T00:00:00Z' },
   { id: 't3', due_date: '2026-12-12', status: 'done', created_date: '2026-12-01T00:00:00Z' },
   { id: 't4', due_date: null, status: 'todo', created_date: '2026-12-05T03:00:00Z' },
  ],
 }, now, today);
 assert.deepEqual(upcoming.map(i => i.key), ['task-t1', 'appointment-a1', 'task-t2']);
 assert.equal(upcoming[0].overdue, true);
 assert.equal(upcoming[2].overdue, false);
 assert.deepEqual(history.map(g => g.day), ['2026-12-14', '2026-12-12', '2026-12-11', '2026-12-10', '2026-12-05']);
 assert.deepEqual(history[0].items.map(i => i.key), ['appointment-a2']);
 assert.deepEqual(history[1].items.map(i => i.key), ['interaction-i2', 'task-t3', 'interaction-i1']);
});

test('viewed properties keep the latest visit per property', () => {
 const list = viewedProperties([
  { kind: 'dan_xem', property_ref: 'Căn A', outcome: 'tich_cuc', occurred_at: '2026-12-05T03:00:00Z' },
  { kind: 'dan_xem', property_ref: 'Căn B', outcome: 'tieu_cuc', occurred_at: '2026-12-07T03:00:00Z' },
  { kind: 'dan_xem', property_ref: 'Căn A', outcome: 'tieu_cuc', occurred_at: '2026-12-09T03:00:00Z' },
  { kind: 'dan_xem', property_ref: '  ', outcome: '', occurred_at: '2026-12-10T03:00:00Z' },
  { kind: 'goi_dien', property_ref: 'Căn C', outcome: '', occurred_at: '2026-12-11T03:00:00Z' },
 ]);
 assert.deepEqual(list, [{ property_ref: 'Căn A', outcome: 'tieu_cuc', date: '2026-12-09' }, { property_ref: 'Căn B', outcome: 'tieu_cuc', date: '2026-12-07' }]);
});

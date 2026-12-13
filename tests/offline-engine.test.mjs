import test from 'node:test';
import assert from 'node:assert/strict';
import { createOfflineEngine, memoryPersist, OFFLINE_ENTITIES, isNetworkError, sortRows } from '../src/api/offline/engine.js';
import { lastContactDate } from '../src/lib/customer-interactions.js';

const ME = { id: '11111111-1111-4111-8111-111111111111', email: 'me@example.test' };

// A small stand-in for Supabase: tables, server timestamps, a few trigger effects, and an on/off network.
function fakeServer() {
  let clock = Date.parse('2026-12-13T00:00:00Z'), n = 0;
  const tick = () => new Date(clock += 1000).toISOString();
  const tables = Object.fromEntries(OFFLINE_ENTITIES.map(name => [name, new Map()]));
  const server = { tables, online: true, calls: [], reject: null };
  const net = () => { if (!server.online) throw new TypeError('Failed to fetch'); };
  const err = (code, msg) => Object.assign(new Error(msg), { code });
  const put = (name, row) => { row.updated_date = tick(); tables[name].set(row.id, row); return { ...row }; };
  server.insert = (name, data) => put(name, { id: data.id || `srv-${++n}`, created_by_id: ME.id, created_by: ME.email, created_date: new Date(clock).toISOString(), ...data });
  const effects = (name, row) => {
    if (name === 'CustomerInteraction') {
      const c = tables.Customer.get(row.customer_id);
      if (c) put('Customer', { ...c, last_contact_date: lastContactDate([...tables.CustomerInteraction.values()].filter(i => i.customer_id === c.id)) });
    }
  };
  server.remote = Object.fromEntries(OFFLINE_ENTITIES.map(name => [name, {
    async list(sort, limit = 1000, skip = 0) { net(); server.calls.push(`list ${name}`); return sortRows([...tables[name].values()].map(r => ({ ...r })), sort).slice(skip, skip + limit); },
    async changedSince(since, limit = 1000, skip = 0) { net(); server.calls.push(`changed ${name}`); return sortRows([...tables[name].values()].filter(r => r.updated_date > since).map(r => ({ ...r })), 'updated_date').slice(skip, skip + limit); },
    async ids() { net(); return [...tables[name].keys()]; },
    async get(id) { net(); const r = tables[name].get(id); if (!r) throw err('PGRST116', 'no row'); return { ...r }; },
    async create(data) {
      net(); server.calls.push(`create ${name}`);
      if (server.reject?.(name, data)) throw err('23514', 'violates check constraint');
      if (tables[name].has(data.id)) throw err('23505', 'duplicate key');
      if (name === 'CustomerInteraction' && !tables.Customer.has(data.customer_id)) throw err('23503', 'foreign key');
      const row = server.insert(name, data); effects(name, row); return row;
    },
    async update(id, data) {
      net(); server.calls.push(`update ${name}`);
      const r = tables[name].get(id); if (!r) throw err('PGRST116', 'no row');
      const row = put(name, { ...r, ...data }); effects(name, row); return row;
    },
    async delete(id) {
      net(); server.calls.push(`delete ${name}`);
      if (!tables[name].delete(id)) throw err('PGRST116', 'no row');
      if (name === 'Customer') {
        for (const child of ['CustomerInteraction', 'CustomerProperty', 'CustomerDocument']) for (const [cid, r] of tables[child]) if (r.customer_id === id) tables[child].delete(cid);
        for (const t of ['Task', 'Appointment']) for (const r of tables[t].values()) if (r.customer_id === id) put(t, { ...r, customer_id: null });
      }
    },
  }]));
  return server;
}

let ids = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++ids).padStart(12, '0')}`;
function engineFor(server, persist = memoryPersist()) {
  const engine = createOfflineEngine({ remote: server.remote, persist, user: ME, uuid, isOnline: () => server.online, now: () => new Date().toISOString() });
  return { engine, persist, e: engine.entities };
}

test('first sync downloads everything; reads are served locally and sorted like the server', async () => {
  const server = fakeServer();
  server.insert('Note', { title: 'B', content: '' }); server.insert('Note', { title: 'A', content: '' });
  const { engine, e } = engineFor(server);
  await engine.ready; await engine.sync();
  server.online = false;
  assert.deepEqual((await e.Note.list('title')).map(n => n.title), ['A', 'B']);
  assert.deepEqual((await e.Note.list('-title', 1)).map(n => n.title), ['B']);
  assert.equal(engine.status().synced, true);
  assert.ok(isNetworkError(new TypeError('Failed to fetch')));
});

test('offline edits show at once, coalesce, and reach the server in order when back online', async () => {
  const server = fakeServer();
  const { engine, e, persist } = engineFor(server);
  await engine.sync();
  server.online = false;
  const book = await e.Notebook.create({ name: 'Việc' });
  const note = await e.Note.create({ title: 'Nháp', notebook_id: book.id, id: 'not-a-uuid' });
  await e.Note.update(note.id, { title: 'Đã sửa' });
  const scrap = await e.Note.create({ title: 'Bỏ' });
  await e.Note.delete(scrap.id);
  assert.equal(note.note_type, 'text'); // server defaults applied locally
  assert.deepEqual((await e.Note.list('title')).map(n => n.title), ['Đã sửa']);
  assert.equal(engine.status().pending, 2); // notebook create + note create (with the edit folded in)
  assert.equal(persist.store.outbox.length, 2);
  await engine.sync();
  assert.equal(engine.status().online, false);

  server.online = true;
  await engine.sync();
  assert.equal(engine.status().pending, 0);
  assert.deepEqual(server.calls.filter(c => c.startsWith('create')), ['create Notebook', 'create Note']);
  assert.equal(server.tables.Note.get(note.id).title, 'Đã sửa');
  assert.equal(server.tables.Note.get(note.id).notebook_id, book.id);
  assert.equal((await e.Note.get(note.id))._pending, undefined);
});

test('changes made elsewhere arrive, and rows deleted elsewhere disappear', async () => {
  const server = fakeServer();
  const kept = server.insert('Task', { title: 'Giữ', status: 'todo' }), gone = server.insert('Task', { title: 'Xóa', status: 'todo' });
  const { engine, e } = engineFor(server);
  await engine.sync();
  server.tables.Task.set(kept.id, { ...server.tables.Task.get(kept.id), status: 'done', updated_date: new Date(Date.parse(kept.updated_date) + 60000).toISOString() });
  server.tables.Task.delete(gone.id);
  server.insert('Task', { title: 'Mới', status: 'todo' });
  let notified = 0; e.Task.subscribe(() => notified++);
  await engine.sync();
  assert.deepEqual((await e.Task.list('title')).map(t => `${t.title}:${t.status}`), ['Giữ:done', 'Mới:todo']);
  assert.ok(notified > 0);
  assert.ok(server.calls.includes('changed Task'));
});

test('a change the server refuses is set aside, hidden, and can be discarded or retried', async () => {
  const server = fakeServer();
  server.reject = (name, data) => data.title === 'Hỏng';
  const { engine, e } = engineFor(server);
  await engine.sync();
  const bad = await e.Task.create({ title: 'Hỏng' });
  await e.Task.update(bad.id, { status: 'doing' });
  const good = await e.Task.create({ title: 'Tốt' });
  await engine.sync();
  const st = engine.status();
  assert.equal(st.pending, 0);
  assert.equal(st.failed.length, 1);
  assert.match(st.failed[0].error, /check constraint/);
  assert.deepEqual((await e.Task.list('title')).map(t => t.title), ['Tốt']);
  assert.ok(server.tables.Task.has(good.id));

  server.reject = null;
  await engine.retry(st.failed[0].seq); await engine.sync();
  assert.equal(engine.status().failed.length, 0);
  assert.equal(server.tables.Task.get(bad.id).status, 'doing');

  server.reject = () => true;
  const again = await e.Task.create({ title: 'Lần nữa' }); await engine.sync();
  await engine.discard(engine.status().failed[0].seq);
  assert.equal(engine.status().failed.length, 0);
  await assert.rejects(() => e.Task.get(again.id), /Không tìm thấy/);
});

test('logging a contact offline updates the customer at once; the server copy wins after sync', async () => {
  const server = fakeServer();
  const lan = server.insert('Customer', { full_name: 'Lan', next_contact_date: '2026-12-10', last_contact_date: null });
  const { engine, e } = engineFor(server);
  await engine.sync();
  server.online = false;
  await e.CustomerInteraction.create({ customer_id: lan.id, kind: 'goi_dien', summary: 'Gọi', occurred_at: '2026-12-13T03:00:00Z' });
  let c = await e.Customer.get(lan.id);
  assert.equal(c.last_contact_date, '2026-12-13');
  assert.equal(c.next_contact_date, null); // a contact on/after the follow-up date clears it, as the trigger does
  await assert.rejects(() => e.CustomerInteraction.create({ customer_id: 'someone-else', summary: 'x' }), /không thuộc/);
  server.online = true; await engine.sync();
  c = await e.Customer.get(lan.id);
  assert.equal(server.tables.Customer.get(lan.id).last_contact_date, '2026-12-13');
  assert.equal(c.last_contact_date, '2026-12-13');
});

test('deleting a customer offline removes its records, unlinks tasks and drops unsent children', async () => {
  const server = fakeServer();
  const lan = server.insert('Customer', { full_name: 'Lan' });
  server.insert('CustomerProperty', { customer_id: lan.id, title: 'Căn hộ' });
  const task = server.insert('Task', { title: 'Gọi Lan', customer_id: lan.id });
  const { engine, e } = engineFor(server);
  await engine.sync();
  server.online = false;
  await e.CustomerInteraction.create({ customer_id: lan.id, summary: 'Chưa gửi' });
  await e.Customer.delete(lan.id);
  assert.deepEqual(await e.CustomerProperty.list(), []);
  assert.deepEqual(await e.CustomerInteraction.list(), []);
  assert.equal((await e.Task.get(task.id)).customer_id, null);
  assert.equal(engine.status().pending, 1); // only the customer delete is left to send
  server.online = true; await engine.sync();
  assert.ok(!server.tables.Customer.has(lan.id));
  assert.equal(server.tables.Task.get(task.id).customer_id, null);
  assert.deepEqual(server.calls.filter(c => c.startsWith('create')), []);
});

test('pending work survives a restart, and a create whose reply was lost is not duplicated', async () => {
  const server = fakeServer();
  const first = engineFor(server);
  await first.engine.sync();
  server.online = false;
  const note = await first.e.Note.create({ title: 'Sau khi mở lại' });
  first.engine.close();

  // The insert reached the server, but the reply never came back.
  server.insert('Note', { id: note.id, title: 'Sau khi mở lại', content: '' });
  server.online = true;
  const second = engineFor(server, first.persist);
  await second.engine.ready;
  assert.equal((await second.e.Note.get(note.id)).title, 'Sau khi mở lại');
  assert.equal(second.engine.status().pending, 1);
  await second.engine.sync();
  assert.equal(second.engine.status().pending, 0);
  assert.equal(second.engine.status().failed.length, 0);
  assert.equal(server.tables.Note.size, 1);
});

test('team members and documents need the network', async () => {
  const server = fakeServer();
  const { engine, e } = engineFor(server);
  await engine.sync();
  server.online = false;
  await assert.rejects(() => e.TeamMember.create({ name: 'An' }), /Cần kết nối mạng/);
  await assert.rejects(() => e.CustomerDocument.delete('x'), /Cần kết nối mạng/);
  server.online = true;
  const member = await e.TeamMember.create({ name: 'An' });
  assert.equal((await e.TeamMember.get(member.id)).name, 'An');
});

// Offline-first cache for one signed-in account.
//
// `base` holds the last known server copy of every row; `outbox` holds local changes not yet
// accepted by the server. What the app reads (the view) is base + pending outbox entries + the
// effects the database would apply (cascades, contact dates). Sync pushes the outbox in order,
// then pulls rows changed since the last pull and drops rows whose ids the server no longer lists.
//
// Imported by Node tests: relative .js imports only, no browser globals except those injected.
import { cleanPayload, isUuid } from '../entity-adapter.js';
import { contactFieldsAfterChange } from '../../lib/customer-interactions.js';

export const OFFLINE_ENTITIES = ['Notebook', 'Note', 'TeamMember', 'Customer', 'Task', 'Appointment', 'CustomerInteraction', 'CustomerProperty', 'CustomerDocument'];
// Changes to these are kept locally and sent later. The rest need the network:
// team invitations depend on server-made codes and documents on uploaded files.
export const LOCAL_WRITES = new Set(['Notebook', 'Note', 'Task', 'Appointment', 'Customer', 'CustomerInteraction', 'CustomerProperty']);
const CHILDREN = ['CustomerInteraction', 'CustomerProperty', 'CustomerDocument'];
// Column defaults from the migrations, so rows made offline look like the ones the server returns.
const DEFAULTS = {
  Notebook: { color: 'clay' },
  Note: { content: '', note_type: 'text', items: [], tags: [], is_pinned: false, notebook_id: null, deleted_at: null, revisions: [] },
  Task: { description: '', due_date: null, priority: 'normal', status: 'todo', assignee_member_id: null, assignee_user_id: null, assignee_name: '', customer_id: null },
  Appointment: { notes: '', location: '', end_time: null, remind_minutes: 10, is_completed: false, assignee_member_id: null, assignee_user_id: null, assignee_name: '', customer_id: null },
  Customer: { phone: '', email: '', need: 'mua', property_type: '', areas: '', budget_min: null, budget_max: null, source: '', stage: 'moi', notes: '',
    last_contact_date: null, next_contact_date: null, temperature: '', purpose: '', age_range: '', occupation: '', family: '', decision_makers: '',
    payment_method: '', timeline: '', must_haves: '', deal_breakers: '', contact_channel: '', contact_time: '', approach_notes: '', gender: '', birth_date: null, address: '' },
  CustomerInteraction: { kind: 'goi_dien', outcome: '', property_ref: '', next_step: '', next_contact_date: null },
  CustomerProperty: { relation: 'quan_tam', property_type: '', project: '', address: '', area_m2: null, bedrooms: null, price: null, legal_status: '', notes: '' },
};
const PAGE = 1000;
// Pulls overlap the previous one so rows committed out of order are not missed.
const OVERLAP_MS = 5 * 60 * 1000;

export class OfflineError extends Error {}

export function isNetworkError(e) {
  if (!e) return false;
  if (e instanceof TypeError) return true;
  const text = `${e.message || ''} ${e.details || ''}`;
  return /Failed to fetch|NetworkError|Load failed|network|fetch failed|ERR_INTERNET|timed? ?out/i.test(text) || e.status === 0;
}
export function isAuthError(e) {
  return !!e && (e.status === 401 || ['PGRST301', 'PGRST302', 'PGRST303'].includes(e.code) || /JWT|jwt expired|not authenticated/i.test(e.message || ''));
}
const isDuplicate = e => e?.code === '23505';
const isNoRow = e => e?.code === 'PGRST116';
const message = e => isNoRow(e) ? 'Mục này đã bị xóa ở nơi khác hoặc bạn không còn quyền sửa.' : String(e?.message || 'Máy chủ từ chối thay đổi').slice(0, 300);

function compare(a, b, field, desc) {
  const x = a[field], y = b[field];
  const xn = x === null || x === undefined, yn = y === null || y === undefined;
  // PostgreSQL order: NULLS LAST ascending, NULLS FIRST descending.
  if (xn || yn) {
    if (xn && yn) return 0;
    return (xn ? 1 : -1) * (desc ? -1 : 1);
  }
  const r = typeof x === 'number' && typeof y === 'number' ? x - y : typeof x === 'boolean' ? Number(x) - Number(y) : String(x) < String(y) ? -1 : String(x) > String(y) ? 1 : 0;
  return desc ? -r : r;
}
export function sortRows(rows, sort = '-created_date') {
  const desc = String(sort).startsWith('-'), field = String(sort).replace(/^-/, '');
  return rows.sort((a, b) => compare(a, b, field, desc) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/**
 * @param {{ remote: Record<string, any>, persist: any, user: {id: string, email?: string},
 *   now?: () => string, uuid?: () => string, isOnline?: () => boolean, onChange?: (status: any) => void }} options
 */
export function createOfflineEngine({ remote, persist, user, now = () => new Date().toISOString(), uuid = () => crypto.randomUUID(), isOnline = () => true, onChange = () => {} }) {
  /** @type {Record<string, Map<string, any>>} */
  const base = Object.fromEntries(OFFLINE_ENTITIES.map(n => [n, new Map()]));
  /** @type {Record<string, Map<string, any>>} */
  let view = Object.fromEntries(OFFLINE_ENTITIES.map(n => [n, new Map()]));
  /** @type {Array<{seq: number, name: string, op: string, id: string, data?: any, status: string, error?: string, at: string}>} */
  let outbox = [];
  /** @type {{ since: Record<string, string>, seq: number, lastSyncAt: string }} */
  let meta = { since: {}, seq: 0, lastSyncAt: '' };
  const listeners = Object.fromEntries(OFFLINE_ENTITIES.map(n => [n, new Set()]));
  const dirtyRows = new Map(); // key name:id -> row | null (deleted)
  let state = { syncing: false, online: true, needsAuth: false, error: '' };
  let inflight = -1, running = null, again = false, closed = false;

  const key = (name, id) => `${name}:${id}`;
  const status = () => ({ ...state, ready: true, lastSyncAt: meta.lastSyncAt, synced: Object.keys(meta.since).length > 0,
    pending: outbox.filter(e => e.status === 'pending').length,
    failed: outbox.filter(e => e.status === 'failed').map(e => ({ seq: e.seq, name: e.name, op: e.op, id: e.id, error: e.error, title: titleOf(e) })) });
  const titleOf = e => { const row = view[e.name].get(e.id) || base[e.name].get(e.id) || e.data || {}; return row.title || row.full_name || row.name || row.summary?.slice(0, 60) || ''; };
  function setState(patch) { state = { ...state, ...patch }; onChange(status()); }

  function rebuild() {
    const next = Object.fromEntries(OFFLINE_ENTITIES.map(n => [n, new Map([...base[n]].map(([id, row]) => [id, { ...row }]))]));
    for (const e of outbox) {
      if (e.status !== 'pending') continue;
      const rows = next[e.name], before = rows.get(e.id) || null;
      if (e.op === 'create') rows.set(e.id, { ...DEFAULTS[e.name], id: e.id, created_by_id: user.id, created_by: user.email || '', created_date: e.at, updated_date: e.at, ...e.data, _pending: true });
      else if (e.op === 'update' && before) rows.set(e.id, { ...before, ...e.data, updated_date: e.at, _pending: true });
      else if (e.op === 'delete') rows.delete(e.id);
      // What the database triggers and foreign keys would do.
      if (e.name === 'CustomerInteraction') {
        const row = rows.get(e.id) || before, customer = row && next.Customer.get(row.customer_id);
        if (customer) {
          const remaining = [...rows.values()].filter(i => i.customer_id === row.customer_id);
          Object.assign(customer, contactFieldsAfterChange(customer, remaining, e.op === 'create' ? 'insert' : e.op, rows.get(e.id) || row, before));
        }
      }
      if (e.op === 'delete' && e.name === 'Customer') {
        for (const child of CHILDREN) for (const [id, r] of next[child]) if (r.customer_id === e.id) next[child].delete(id);
        for (const linked of ['Task', 'Appointment']) for (const r of next[linked].values()) if (r.customer_id === e.id) r.customer_id = null;
      }
      if (e.op === 'delete' && e.name === 'Notebook') for (const r of next.Note.values()) if (r.notebook_id === e.id) r.notebook_id = null;
    }
    view = next;
  }

  async function save() {
    const rows = [...dirtyRows]; dirtyRows.clear();
    await persist.write({ rows, outbox, meta });
  }
  function notify(names) {
    for (const n of names) for (const fn of listeners[n]) { try { fn(); } catch { /* A listener must not break sync. */ } }
    onChange(status());
  }
  function setBase(name, row) { base[name].set(row.id, row); dirtyRows.set(key(name, row.id), row); }
  function dropBase(name, id) { if (base[name].delete(id)) dirtyRows.set(key(name, id), null); }

  // ---------- local writes ----------
  function addEntry(name, op, id, data) {
    outbox.push({ seq: ++meta.seq, name, op, id, data, status: 'pending', at: now() });
  }
  function lastPendingFor(name, id) {
    for (let i = outbox.length - 1; i >= 0; i--) {
      const e = outbox[i];
      if (e.name === name && e.id === id) return e.status === 'pending' && e.seq !== inflight ? e : null;
    }
    return null;
  }
  async function afterLocalWrite(names) {
    rebuild(); notify(names); await save(); scheduleSync();
  }
  const related = name => name === 'CustomerInteraction' ? [name, 'Customer'] : name === 'Customer' ? [name, ...CHILDREN, 'Task', 'Appointment'] : name === 'Notebook' ? [name, 'Note'] : [name];

  function requireOnline(action) {
    if (!isOnline()) throw new OfflineError(`Cần kết nối mạng để ${action}.`);
  }
  async function passthrough(name, method, args) {
    requireOnline(name === 'CustomerDocument' ? 'thay đổi tài liệu' : 'thay đổi thành viên nhóm');
    const result = await remote[name][method](...args);
    if (method === 'delete') dropBase(name, args[0]); else if (result?.id) setBase(name, result);
    rebuild(); notify([name]); await save();
    return result;
  }

  function entity(name) {
    const rows = () => [...view[name].values()];
    return {
      async list(sort = '-created_date', limit = 1000, skip = 0) { await ready; return sortRows(rows().map(r => ({ ...r })), sort).slice(skip, skip + limit); },
      async filter(where, sort = '-created_date', limit = 200) {
        await ready;
        const entries = Object.entries(where || {});
        return sortRows(rows().filter(r => entries.every(([k, v]) => r[k] === v)).map(r => ({ ...r })), sort).slice(0, limit);
      },
      async get(id) { await ready; const row = view[name].get(id); if (!row) throw new Error('Không tìm thấy dữ liệu.'); return { ...row }; },
      async create(data) {
        await ready;
        if (!LOCAL_WRITES.has(name)) return passthrough(name, 'create', [data]);
        const clean = cleanPayload(name, data);
        // Sent explicitly so the server keeps the time the contact was logged, not the time it synced.
        if (name === 'CustomerInteraction' && !clean.occurred_at) clean.occurred_at = now();
        if (CHILDREN.includes(name)) {
          const customer = view.Customer.get(clean.customer_id);
          if (!customer || customer.created_by_id !== user.id) throw new Error('Khách hàng không thuộc tài khoản');
        }
        const id = isUuid(data?.id) && !view[name].has(data.id) ? data.id : uuid();
        addEntry(name, 'create', id, clean);
        await afterLocalWrite(related(name));
        return { ...view[name].get(id) };
      },
      async update(id, data) {
        await ready;
        if (!LOCAL_WRITES.has(name)) return passthrough(name, 'update', [id, data]);
        if (!view[name].has(id)) throw new Error('Không tìm thấy dữ liệu.');
        const clean = cleanPayload(name, data);
        if (CHILDREN.includes(name)) delete clean.customer_id;
        const last = lastPendingFor(name, id);
        if (last && last.op !== 'delete') last.data = { ...last.data, ...clean };
        else addEntry(name, 'update', id, clean);
        await afterLocalWrite(related(name));
        return { ...view[name].get(id) };
      },
      async delete(id) {
        await ready;
        if (!LOCAL_WRITES.has(name)) return passthrough(name, 'delete', [id]);
        if (!view[name].has(id)) throw new Error('Không tìm thấy dữ liệu.');
        const neverSent = outbox.some(e => e.name === name && e.id === id && e.op === 'create' && e.status === 'pending' && e.seq !== inflight);
        // Unsent changes to this row, and unsent rows under a deleted customer, are dropped rather than sent.
        const orphan = e => name === 'Customer' && CHILDREN.includes(e.name) && e.op === 'create' && view[e.name].get(e.id)?.customer_id === id;
        outbox = outbox.filter(e => !(e.status === 'pending' && e.seq !== inflight && ((e.name === name && e.id === id) || orphan(e))));
        if (!neverSent) addEntry(name, 'delete', id);
        await afterLocalWrite(related(name));
      },
      subscribe(fn) { listeners[name].add(fn); return () => listeners[name].delete(fn); },
    };
  }

  // ---------- sync ----------
  async function push() {
    const blocked = new Set();
    for (const e of [...outbox]) {
      if (closed) return;
      if (e.status !== 'pending' || !outbox.includes(e)) continue;
      const k = key(e.name, e.id);
      if (blocked.has(k)) { e.status = 'failed'; e.error = 'Thay đổi trước đó của mục này bị từ chối.'; continue; }
      inflight = e.seq;
      try {
        let row = null;
        if (e.op === 'create') {
          try { row = await remote[e.name].create({ ...e.data, id: e.id }); }
          catch (err) { if (!isDuplicate(err)) throw err; row = await remote[e.name].get(e.id); } // Sent before, reply lost.
        } else if (e.op === 'update') row = await remote[e.name].update(e.id, e.data);
        else {
          try { await remote[e.name].delete(e.id); } catch (err) { if (!isNoRow(err)) throw err; }
        }
        outbox = outbox.filter(x => x !== e);
        if (row) setBase(e.name, row); else if (e.op === 'delete') dropBase(e.name, e.id);
      } catch (err) {
        if (isNetworkError(err)) { setState({ online: false }); throw err; }
        if (isAuthError(err)) { setState({ needsAuth: true }); throw err; }
        e.status = 'failed'; e.error = message(err); blocked.add(k);
      } finally { inflight = -1; }
      await save();
    }
  }
  async function pageAll(fetchPage) {
    const out = [];
    for (let skip = 0; ; skip += PAGE) { const page = await fetchPage(skip); out.push(...page); if (page.length < PAGE) return out; }
  }
  async function pull() {
    const touched = new Set();
    for (const name of OFFLINE_ENTITIES) {
      if (closed) return touched;
      const since = meta.since[name];
      const from = since ? new Date(Date.parse(since) - OVERLAP_MS).toISOString() : '';
      const rows = since ? await pageAll(skip => remote[name].changedSince(from, PAGE, skip)) : await pageAll(skip => remote[name].list('updated_date', PAGE, skip));
      let newest = since || '';
      for (const row of rows) {
        const old = base[name].get(row.id);
        if (!old || old.updated_date !== row.updated_date) { setBase(name, row); touched.add(name); }
        if (!newest || Date.parse(row.updated_date) > Date.parse(newest)) newest = row.updated_date;
      }
      const ids = new Set(await pageAll(skip => remote[name].ids(PAGE, skip)));
      for (const id of [...base[name].keys()]) if (!ids.has(id)) { dropBase(name, id); touched.add(name); }
      meta.since[name] = newest || now();
    }
    return touched;
  }
  async function runSync() {
    if (!isOnline()) { setState({ online: false }); return; }
    setState({ syncing: true, error: '' });
    try {
      const before = outbox.length;
      await push();
      const touched = await pull();
      // Server copies replace what was shown for sent rows (ids, timestamps, trigger-made fields).
      if (before !== outbox.length) for (const n of OFFLINE_ENTITIES) touched.add(n);
      meta.lastSyncAt = now();
      state = { ...state, online: true, needsAuth: false };
      rebuild(); await save(); notify(touched);
    } catch (err) {
      if (isNetworkError(err)) state = { ...state, online: false };
      else if (isAuthError(err)) state = { ...state, needsAuth: true };
      else state = { ...state, error: message(err) };
      rebuild(); await save(); notify(OFFLINE_ENTITIES);
    } finally { setState({ syncing: false }); }
  }
  async function sync() {
    if (closed) return;
    if (running) { again = true; return running; }
    running = (async () => { do { again = false; await runSync(); } while (again && !closed); })();
    try { await running; } finally { running = null; }
  }
  let timer = null;
  function scheduleSync(delay = 800) {
    if (closed) return;
    clearTimeout(timer); timer = setTimeout(() => { void sync(); }, delay);
  }

  // ---------- start ----------
  const ready = (async () => {
    const saved = await persist.read();
    for (const [name, list] of Object.entries(saved.rows || {})) if (base[name]) for (const row of list) base[name].set(row.id, row);
    outbox = saved.outbox || [];
    for (const e of outbox) if (e.status === 'inflight') e.status = 'pending';
    meta = { since: {}, seq: 0, lastSyncAt: '', ...saved.meta };
    rebuild();
  })();

  return {
    ready,
    entities: Object.fromEntries(OFFLINE_ENTITIES.map(n => [n, entity(n)])),
    sync, scheduleSync, status,
    async retry(seq) {
      await ready;
      const target = outbox.find(e => e.seq === seq); if (!target) return;
      for (const e of outbox) if (e.status === 'failed' && e.name === target.name && e.id === target.id) { e.status = 'pending'; delete e.error; }
      rebuild(); await save(); notify(OFFLINE_ENTITIES); scheduleSync(0);
    },
    async discard(seq) {
      await ready;
      const target = outbox.find(e => e.seq === seq); if (!target) return;
      outbox = outbox.filter(e => !(e.status === 'failed' && e.name === target.name && e.id === target.id));
      rebuild(); await save(); notify(OFFLINE_ENTITIES);
    },
    setOnline(value) { setState({ online: value }); if (value) scheduleSync(0); },
    close() { closed = true; clearTimeout(timer); },
  };
}

// In-memory persistence, for tests and as the shape the IndexedDB store follows.
export function memoryPersist() {
  const store = { rows: new Map(), outbox: [], meta: {} };
  return {
    store,
    async read() {
      const rows = {};
      for (const [k, row] of store.rows) { const name = k.slice(0, k.indexOf(':')); (rows[name] ||= []).push(structuredClone(row)); }
      return { rows, outbox: structuredClone(store.outbox), meta: structuredClone(store.meta) };
    },
    async write({ rows, outbox, meta }) {
      for (const [k, row] of rows) { if (row) store.rows.set(k, structuredClone(row)); else store.rows.delete(k); }
      store.outbox = structuredClone(outbox); store.meta = structuredClone(meta);
    },
  };
}

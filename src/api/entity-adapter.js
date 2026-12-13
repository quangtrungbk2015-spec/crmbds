const TABLES = { Note: 'notes', Notebook: 'notebooks', Appointment: 'appointments', Task: 'tasks', TeamMember: 'team_members', Customer: 'customers', CustomerInteraction: 'customer_interactions',
  CustomerProperty: 'customer_properties', CustomerDocument: 'customer_documents' };
const FIELDS = {
  Note: ['title','content','note_type','items','tags','is_pinned','notebook_id','deleted_at','revisions'],
  Notebook: ['name','color'], Appointment: ['title','notes','location','start_time','end_time','remind_minutes','is_completed','assignee_member_id','assignee_user_id','assignee_name','customer_id'],
  Task: ['title','description','due_date','priority','status','assignee_member_id','assignee_user_id','assignee_name','customer_id'], TeamMember: ['name','email'],
  Customer: ['full_name','phone','email','need','property_type','areas','budget_min','budget_max','source','stage','notes','next_contact_date',
    'temperature','purpose','age_range','occupation','family','decision_makers','payment_method','timeline','must_haves','deal_breakers','contact_channel','contact_time','approach_notes',
    'gender','birth_date','address'],
  // customers.last_contact_date is maintained by a database trigger and is never written from the browser.
  CustomerInteraction: ['customer_id','kind','occurred_at','summary','outcome','property_ref','next_step','next_contact_date'],
  CustomerProperty: ['customer_id','relation','title','property_type','project','address','area_m2','bedrooms','price','legal_status','notes'],
  // file_path is fixed at upload; the database refuses to repoint it.
  CustomerDocument: ['customer_id','category','title','file_path','file_name','mime_type','size_bytes','notes'],
};
const NULLABLE = new Set(['notebook_id','deleted_at','due_date','end_time','assignee_member_id','assignee_user_id','customer_id','budget_min','budget_max','next_contact_date','birth_date','area_m2','bedrooms','price','size_bytes']);
export function cleanPayload(name, input) {
  if (!FIELDS[name]) throw new Error('Loại dữ liệu không hợp lệ');
  return Object.fromEntries(Object.entries(input).filter(([k]) => FIELDS[name].includes(k)).map(([k,v]) => [k, NULLABLE.has(k) && v === '' ? null : v]));
}
const SORT_FIELDS = ['id','created_date','updated_date','name','title','start_time','due_date','full_name','next_contact_date','occurred_at'];
function sortField(sort) {
  const field = String(sort).replace(/^-/, '');
  if (!SORT_FIELDS.includes(field)) throw new Error('Không hỗ trợ thứ tự này');
  return field;
}
// Only equality filters on these columns are allowed from the browser.
const FILTERS = new Set(['customer_id']);
function checkWhere(where) {
  const entries = Object.entries(where || {});
  if (entries.length !== 1 || !FILTERS.has(entries[0][0]) || !/^[\w-]{1,64}$/.test(String(entries[0][1]))) throw new Error('Không hỗ trợ bộ lọc này');
  return entries;
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = value => typeof value === 'string' && UUID.test(value);
export const ENTITY_NAMES = Object.keys(TABLES);
export function createEntityAdapter(client, name) {
  const table = TABLES[name]; if (!table) throw new Error('Loại dữ liệu không hợp lệ');
  const check = result => { if (result.error) throw result.error; return result.data; };
  return {
    async list(sort = '-created_date', limit = 100, skip = 0) {
      const field = sortField(sort);
      const query = client.from(table).select('*').order(field, { ascending: !sort.startsWith('-') }).order('id').range(skip, skip + Math.min(Math.max(limit,1),1000) - 1);
      return check(await query) || [];
    },
    async filter(where, sort = '-created_date', limit = 200) {
      const entries = checkWhere(where), field = sortField(sort);
      let query = client.from(table).select('*');
      for (const [key, value] of entries) query = query.eq(key, value);
      query = query.order(field, { ascending: !sort.startsWith('-') }).order('id').limit(Math.min(Math.max(limit,1),1000));
      return check(await query) || [];
    },
    async get(id) { return check(await client.from(table).select('*').eq('id',id).single()); },
    // A client-made id (offline mode) makes a retried insert recognisable as a duplicate instead of a second row.
    async create(data) { return check(await client.from(table).insert({ ...cleanPayload(name,data), ...(isUuid(data?.id) ? { id: data.id } : {}) }).select().single()); },
    // Rows changed after `since` (ISO time), oldest first, for the offline cache.
    async changedSince(since, limit = 1000, skip = 0) {
      if (Number.isNaN(Date.parse(since))) throw new Error('Thời điểm không hợp lệ');
      return check(await client.from(table).select('*').gt('updated_date', since).order('updated_date').order('id').range(skip, skip + Math.min(Math.max(limit,1),1000) - 1)) || [];
    },
    // Ids only, to notice rows deleted elsewhere or no longer shared with this account.
    async ids(limit = 1000, skip = 0) {
      return (check(await client.from(table).select('id').order('id').range(skip, skip + Math.min(Math.max(limit,1),1000) - 1)) || []).map(r => r.id);
    },
    async update(id,data) { return check(await client.from(table).update(cleanPayload(name,data)).eq('id',id).select().single()); },
    async delete(id) { check(await client.from(table).delete().eq('id',id).select('id').single()); },
    subscribe(fn, where = undefined) {
      const options = { event:'*',schema:'public',table };
      if (where) { const [[key, value]] = checkWhere(where); options.filter = `${key}=eq.${value}`; }
      const channel = client.channel(`${table}-${crypto.randomUUID()}`).on('postgres_changes', options,fn).subscribe();
      const timer = setInterval(fn,30000); // DELETE and revoked access may not produce an RLS-filtered event.
      const focus = () => { if (document.visibilityState === 'visible') fn(); };
      document.addEventListener('visibilitychange',focus);
      return () => { clearInterval(timer); document.removeEventListener('visibilitychange',focus); void client.removeChannel(channel); };
    },
  };
}
export function createEntities(client) { return Object.fromEntries(Object.keys(TABLES).map(name => [name,createEntityAdapter(client,name)])); }

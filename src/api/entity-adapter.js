const TABLES = { Note: 'notes', Notebook: 'notebooks', Appointment: 'appointments', Task: 'tasks', TeamMember: 'team_members' };
const FIELDS = {
  Note: ['title','content','note_type','items','tags','is_pinned','notebook_id','deleted_at','revisions'],
  Notebook: ['name','color'], Appointment: ['title','notes','location','start_time','end_time','remind_minutes','is_completed','assignee_member_id','assignee_user_id','assignee_name'],
  Task: ['title','description','due_date','priority','status','assignee_member_id','assignee_user_id','assignee_name'], TeamMember: ['name','email'],
};
const NULLABLE = new Set(['notebook_id','deleted_at','due_date','end_time','assignee_member_id','assignee_user_id']);
export function cleanPayload(name, input) {
  if (!FIELDS[name]) throw new Error('Loại dữ liệu không hợp lệ');
  return Object.fromEntries(Object.entries(input).filter(([k]) => FIELDS[name].includes(k)).map(([k,v]) => [k, NULLABLE.has(k) && v === '' ? null : v]));
}
export function createEntityAdapter(client, name) {
  const table = TABLES[name]; if (!table) throw new Error('Loại dữ liệu không hợp lệ');
  const check = result => { if (result.error) throw result.error; return result.data; };
  return {
    async list(sort = '-created_date', limit = 100, skip = 0) {
      const field = sort.replace(/^-/, '');
      if (!['id','created_date','updated_date','name','title','start_time','due_date'].includes(field)) throw new Error('Không hỗ trợ thứ tự này');
      const query = client.from(table).select('*').order(field, { ascending: !sort.startsWith('-') }).order('id').range(skip, skip + Math.min(Math.max(limit,1),1000) - 1);
      return check(await query) || [];
    },
    async get(id) { return check(await client.from(table).select('*').eq('id',id).single()); },
    async create(data) { return check(await client.from(table).insert(cleanPayload(name,data)).select().single()); },
    async update(id,data) { return check(await client.from(table).update(cleanPayload(name,data)).eq('id',id).select().single()); },
    async delete(id) { check(await client.from(table).delete().eq('id',id).select('id').single()); },
    subscribe(fn) {
      const channel = client.channel(`${table}-${crypto.randomUUID()}`).on('postgres_changes', { event:'*',schema:'public',table },fn).subscribe();
      const timer = setInterval(fn,30000); // DELETE and revoked access may not produce an RLS-filtered event.
      const focus = () => { if (document.visibilityState === 'visible') fn(); };
      document.addEventListener('visibilitychange',focus);
      return () => { clearInterval(timer); document.removeEventListener('visibilitychange',focus); void client.removeChannel(channel); };
    },
  };
}
export function createEntities(client) { return Object.fromEntries(Object.keys(TABLES).map(name => [name,createEntityAdapter(client,name)])); }

const KEY = 'so-tay-local-preview-v1';
const user = { id: 'preview-owner', full_name: 'Bạn · Xem thử', email: 'ban@example.test', role: 'admin' };
const listeners = new Map();
const now = new Date();
const stamp = now.toISOString();
const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
const record = (id, data) => ({ id, created_by_id: user.id, created_by: user.email, created_date: stamp, updated_date: stamp, ...data });
const seed = {
  User: [user, { id: 'preview-linh', full_name: 'Minh Linh (mẫu)', email: 'linh@example.test', role: 'user' }],
  TeamMember: [record('member-linh', { name: 'Minh Linh (mẫu)', user_id: 'preview-linh', email: 'linh@example.test' }), record('member-an', { name: 'Hoàng An (mẫu)', email: '', user_id: '' })],
  Notebook: [record('book-work', { name: 'Công việc', color: 'sage' }), record('book-personal', { name: 'Cá nhân', color: 'clay' })],
  Note: [record('note-welcome', { title: 'Không gian ghi chú của bạn', content: '<h2>Một nơi cho mọi ý tưởng</h2><p>Ghi chú, lịch âm dương và công việc nhóm.</p><ul><li>Chọn một sổ để sắp xếp ghi chú</li><li>Soạn thảo và chèn ảnh</li><li>Giao việc và theo dõi tiến độ</li></ul><p><strong>Đây là dữ liệu mẫu trên máy.</strong></p>', note_type: 'text', notebook_id: 'book-work', is_pinned: true, tags: ['Bắt đầu'], items: [] }),
    record('note-checklist', { title: 'Chuẩn bị cuộc họp tuần', content: '', note_type: 'checklist', notebook_id: 'book-work', is_pinned: false, tags: ['Team'], items: [{ id: 'a', text: 'Tổng hợp công việc tuần trước', done: true }, { id: 'b', text: 'Chuẩn bị tài liệu', done: false }, { id: 'c', text: 'Chốt kế hoạch tuần mới', done: false }] })],
  Appointment: [record('appointment-demo', { title: 'Họp kế hoạch tuần (mẫu)', notes: 'Trao đổi công việc và phân công người phụ trách.', location: 'Phòng họp', start_time: new Date(`${day}T15:00:00`).toISOString(), end_time: new Date(`${day}T16:00:00`).toISOString(), remind_minutes: 10, is_completed: false, assignee_name: 'Minh Linh (mẫu)', assignee_user_id: 'preview-linh', assignee_member_id: 'member-linh' })],
  Task: [record('task-demo', { title: 'Chuẩn bị nội dung cuộc họp', description: 'Tổng hợp tiến độ và những việc cần trao đổi với nhóm.', status: 'doing', priority: 'high', due_date: day, assignee_member_id: 'member-linh', assignee_user_id: 'preview-linh', assignee_name: 'Minh Linh (mẫu)' }),
    record('task-personal', { title: 'Thử tạo một ghi chú mới', description: 'Bạn có thể sửa hoặc xóa dữ liệu mẫu này.', status: 'todo', priority: 'normal', due_date: day, assignee_member_id: '', assignee_user_id: user.id, assignee_name: 'Bạn · Xem thử' })],
};
function read() {
  const raw = localStorage.getItem(KEY);
  if (raw) return JSON.parse(raw);
  localStorage.setItem(KEY, JSON.stringify(seed));
  return structuredClone(seed);
}
function write(data, name) {
  localStorage.setItem(KEY, JSON.stringify(data));
  listeners.get(name)?.forEach(fn => fn());
}
function entity(name) {
  return {
    async list(sort = '', limit = 1000, skip = 0) {
      const rows = [...(read()[name] || [])];
      if (sort) { const field = sort.replace(/^-/, ''); rows.sort((a, b) => String(a[field] ?? '').localeCompare(String(b[field] ?? '')) * (sort.startsWith('-') ? -1 : 1)); }
      return rows.slice(skip, skip + limit);
    },
    async get(id) { return (read()[name] || []).find(row => row.id === id); },
    async create(payload) { const data = read(); const row = record(crypto.randomUUID(), payload); (data[name] ||= []).push(row); write(data, name); return row; },
    async update(id, payload) { const data = read(); const row = data[name]?.find(r => r.id === id); if (!row) throw new Error('Không tìm thấy dữ liệu.'); Object.assign(row, payload, { updated_date: new Date().toISOString() }); write(data, name); return row; },
    async delete(id) { const data = read(); data[name] = (data[name] || []).filter(r => r.id !== id); write(data, name); },
    subscribe(fn) { if (!listeners.has(name)) listeners.set(name, new Set()); listeners.get(name).add(fn); return () => listeners.get(name)?.delete(fn); },
  };
}
export const localPreview = {
  entities: Object.fromEntries(Object.keys(seed).map(name => [name, entity(name)])),
  auth: { me: async () => user },
  app: { getPublicSettings: async () => ({ id: 'local-preview', public_settings: {} }) },
  integrations: { Core: { UploadFile: async ({ file }) => {
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type) || file.size > 1024 * 1024) throw new Error('Bản xem thử chỉ nhận ảnh PNG/JPEG/WebP/GIF dưới 1 MB.');
    const file_url = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(file); });
    return { file_url };
  } } },
};

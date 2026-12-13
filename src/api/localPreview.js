import { contactFieldsAfterChange, lastContactDate } from '../lib/customer-interactions.js';

const KEY = 'so-tay-local-preview-v1';
// Set localStorage 'so-tay-preview-admin' to '1' to preview the read-only admin view of other accounts' customers.
const ADMIN_KEY = 'so-tay-preview-admin';
const isAdmin = () => localStorage.getItem(ADMIN_KEY) === '1';
const PRIVATE = new Set(['Customer', 'CustomerInteraction', 'CustomerProperty', 'CustomerDocument']);
const CHILDREN = ['CustomerInteraction', 'CustomerProperty', 'CustomerDocument'];
const FILES_KEY = 'so-tay-preview-files';
const readFiles = () => { try { return JSON.parse(localStorage.getItem(FILES_KEY) || '{}'); } catch { return {}; } };
const writeFiles = files => localStorage.setItem(FILES_KEY, JSON.stringify(files));
const user = { id: 'preview-owner', full_name: 'Bạn · Xem thử', email: 'ban@example.test', role: 'admin' };
const listeners = new Map();
const SAMPLE_IMAGE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z/C/HgAGgwJ/lK3Q6wAAAABJRU5ErkJggg==';
const now = new Date();
const stamp = now.toISOString();
const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
const record = (id, data) => ({ id, created_by_id: user.id, created_by: user.email, created_date: stamp, updated_date: stamp, ...data });
const pad = n => String(n).padStart(2, '0');
const dayOffset = n => { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const at = (n, time) => new Date(`${dayOffset(n)}T${time}:00`).toISOString();
const blankPortrait = { temperature: '', purpose: '', age_range: '', occupation: '', family: '', decision_makers: '', payment_method: '', timeline: '', must_haves: '', deal_breakers: '', contact_channel: '', contact_time: '', approach_notes: '' };
const interaction = (id, customer_id, data) => record(id, { customer_id, kind: 'goi_dien', outcome: '', property_ref: '', next_step: '', next_contact_date: null, ...data });
const lanInteractions = [
  interaction('int-lan-1', 'customer-lan', { kind: 'goi_dien', occurred_at: at(-10, '09:30'), summary: 'Chị Lan tìm căn 2PN quanh Quận 7, ngân sách 3–4,5 tỷ, dự kiến vay ngân hàng. Chồng sẽ quyết định cuối.', outcome: 'tich_cuc' }),
  interaction('int-lan-2', 'customer-lan', { kind: 'gui_tai_lieu', occurred_at: at(-8, '20:10'), summary: 'Gửi bảng giá và mặt bằng 3 dự án qua Zalo.' }),
  interaction('int-lan-3', 'customer-lan', { kind: 'dan_xem', occurred_at: at(-5, '10:00'), summary: 'Chị thích view sông và tiện ích nội khu, hơi lo về giá.', outcome: 'tich_cuc', property_ref: 'Căn 2PN Sunrise City, tầng 12' }),
  interaction('int-lan-4', 'customer-lan', { kind: 'dan_xem', occurred_at: at(-3, '15:30'), summary: 'Căn hướng Tây nên chị không ưng, muốn xem căn tầng cao hơn.', outcome: 'tieu_cuc', property_ref: 'Căn 2PN The Sun Avenue', next_step: 'Gửi thêm 2 căn tầng cao' }),
];
const minhInteractions = [
  interaction('int-minh-1', 'customer-minh', { kind: 'gap_mat', occurred_at: at(-6, '14:00'), summary: 'Gặp tại văn phòng, anh Minh cần thêm thời gian cân nhắc mức giá.', outcome: 'can_suy_nghi' }),
];
const linhInteractions = [
  interaction('int-linh-1', 'customer-linh-demo', { created_by_id: 'preview-linh', created_by: 'linh@example.test', kind: 'zalo', occurred_at: at(-2, '11:00'), summary: 'Nhắn hỏi nhu cầu thuê căn hộ 1PN.' }),
];
const seed = {
  User: [user, { id: 'preview-linh', full_name: 'Minh Linh (mẫu)', email: 'linh@example.test', role: 'user' }],
  TeamMember: [record('member-linh', { name: 'Minh Linh (mẫu)', user_id: 'preview-linh', email: 'linh@example.test' }), record('member-an', { name: 'Hoàng An (mẫu)', email: '', user_id: '' })],
  Notebook: [record('book-work', { name: 'Công việc', color: 'sage' }), record('book-personal', { name: 'Cá nhân', color: 'clay' })],
  Note: [record('note-welcome', { title: 'Không gian ghi chú của bạn', content: '<h2>Một nơi cho mọi ý tưởng</h2><p>Ghi chú, lịch âm dương và công việc nhóm.</p><ul><li>Chọn một sổ để sắp xếp ghi chú</li><li>Soạn thảo và chèn ảnh</li><li>Giao việc và theo dõi tiến độ</li></ul><p><strong>Đây là dữ liệu mẫu trên máy.</strong></p>', note_type: 'text', notebook_id: 'book-work', is_pinned: true, tags: ['Bắt đầu'], items: [] }),
    record('note-checklist', { title: 'Chuẩn bị cuộc họp tuần', content: '', note_type: 'checklist', notebook_id: 'book-work', is_pinned: false, tags: ['Team'], items: [{ id: 'a', text: 'Tổng hợp công việc tuần trước', done: true }, { id: 'b', text: 'Chuẩn bị tài liệu', done: false }, { id: 'c', text: 'Chốt kế hoạch tuần mới', done: false }] })],
  Customer: [record('customer-lan', { full_name: 'Chị Lan (mẫu)', phone: '0900 000 001', email: '', need: 'mua', property_type: 'Căn hộ', areas: 'Quận 7, Nhà Bè', budget_min: 3000000000, budget_max: 4500000000, source: 'Facebook', stage: 'da_xem', notes: 'Cần 2 phòng ngủ, gần trường quốc tế. Đã xem 2 căn, thích view sông.',
      last_contact_date: lastContactDate(lanInteractions), next_contact_date: day,
      temperature: 'nong', purpose: 'o', age_range: '30_40', occupation: 'Nhân viên văn phòng', family: 'Vợ chồng, 2 con nhỏ', decision_makers: 'Chồng quyết, chị Lan chọn căn',
      payment_method: 'vay', timeline: '1_3_thang', must_haves: '2PN, gần trường quốc tế, view sông', deal_breakers: 'Hướng Tây, tầng thấp',
      contact_channel: 'zalo', contact_time: 'Sau 19h', approach_notes: 'Kỹ tính, cần số liệu rõ ràng; gửi tài liệu trước khi gọi',
      gender: 'nu', birth_date: `1989-${dayOffset(5).slice(5)}`, address: '45 Nguyễn Thị Thập, Tân Phong, Quận 7' }),
    record('customer-hung', { full_name: 'Anh Hùng (mẫu)', phone: '0900 000 002', email: 'hung@example.test', need: 'thue', property_type: 'Nhà phố', areas: 'Thủ Đức', budget_min: null, budget_max: 25000000, source: 'Giới thiệu', stage: 'moi', notes: 'Thuê làm văn phòng nhỏ, cần chỗ đậu ô tô.', last_contact_date: null, next_contact_date: null, ...blankPortrait, temperature: 'lanh' }),
    record('customer-minh', { full_name: 'Anh Minh (mẫu)', phone: '0900 000 003', email: '', need: 'mua', property_type: 'Nhà phố', areas: 'Quận 2', budget_min: 6000000000, budget_max: 8000000000, source: 'Zalo', stage: 'dam_phan', notes: 'Đang đàm phán giá căn nhà phố.',
      last_contact_date: lastContactDate(minhInteractions), next_contact_date: dayOffset(-2), ...blankPortrait, temperature: 'nong' }),
    record('customer-linh-demo', { created_by_id: 'preview-linh', created_by: 'linh@example.test', full_name: 'Chị Hà (khách của Minh Linh, chỉ admin thấy)', phone: '0900 000 004', email: '', need: 'thue', property_type: 'Căn hộ', areas: 'Bình Thạnh', budget_min: null, budget_max: 18000000, source: 'Facebook', stage: 'dang_tu_van', notes: '',
      last_contact_date: lastContactDate(linhInteractions), next_contact_date: null, ...blankPortrait })],
  CustomerInteraction: [...lanInteractions, ...minhInteractions, ...linhInteractions],
  CustomerProperty: [
    record('prop-lan-1', { customer_id: 'customer-lan', relation: 'dang_so_huu', title: 'Căn hộ 1PN đang ở', property_type: 'Căn hộ', project: 'Saigon Royal', address: 'Quận 4', area_m2: 52, bedrooms: 1, price: 3200000000, legal_status: 'Sổ hồng', notes: 'Dự định bán để đổi căn 2PN.' }),
    record('prop-lan-2', { customer_id: 'customer-lan', relation: 'quan_tam', title: 'Căn 2PN tầng cao view sông', property_type: 'Căn hộ', project: 'Sunrise City', address: 'Quận 7', area_m2: 76, bedrooms: 2, price: 4300000000, legal_status: 'Sổ hồng', notes: '' })],
  // The sample document's file is a tiny placeholder image stored with the preview files.
  CustomerDocument: [record('doc-lan-1', { customer_id: 'customer-lan', category: 'giay_to_ca_nhan', title: 'CCCD (mẫu)', file_path: 'preview/customer-lan/cccd.png', file_name: 'cccd.png', mime_type: 'image/png', size_bytes: 68, notes: 'Bản chụp mặt trước' })],
  Appointment: [record('appointment-demo', { title: 'Họp kế hoạch tuần (mẫu)', notes: 'Trao đổi công việc và phân công người phụ trách.', location: 'Phòng họp', start_time: new Date(`${day}T15:00:00`).toISOString(), end_time: new Date(`${day}T16:00:00`).toISOString(), remind_minutes: 10, is_completed: false, assignee_name: 'Minh Linh (mẫu)', assignee_user_id: 'preview-linh', assignee_member_id: 'member-linh', customer_id: '' }),
    record('appointment-lan', { title: 'Dẫn chị Lan xem căn 2PN', notes: '', location: 'Sunrise City', start_time: at(1, '10:00'), end_time: null, remind_minutes: 30, is_completed: false, assignee_name: '', assignee_user_id: '', assignee_member_id: '', customer_id: 'customer-lan' })],
  Task: [record('task-demo', { title: 'Chuẩn bị nội dung cuộc họp', description: 'Tổng hợp tiến độ và những việc cần trao đổi với nhóm.', status: 'doing', priority: 'high', due_date: day, assignee_member_id: 'member-linh', assignee_user_id: 'preview-linh', assignee_name: 'Minh Linh (mẫu)', customer_id: 'customer-lan' }),
    record('task-personal', { title: 'Thử tạo một ghi chú mới', description: 'Bạn có thể sửa hoặc xóa dữ liệu mẫu này.', status: 'todo', priority: 'normal', due_date: day, assignee_member_id: '', assignee_user_id: user.id, assignee_name: 'Bạn · Xem thử' })],
};
function read() {
  const raw = localStorage.getItem(KEY);
  if (raw) { const data = JSON.parse(raw); for (const name of Object.keys(seed)) data[name] ||= structuredClone(seed[name]); return data; }
  localStorage.setItem(KEY, JSON.stringify(seed));
  return structuredClone(seed);
}
function write(data, ...names) {
  localStorage.setItem(KEY, JSON.stringify(data));
  for (const name of names) listeners.get(name)?.forEach(fn => fn());
}
const visible = (name, row) => !PRIVATE.has(name) || row.created_by_id === user.id || isAdmin();
const orNull = value => (value === '' || value === undefined ? null : value);
// Emulates the sync_customer_contact trigger.
function syncContact(data, customerId, op, row, previous = null) {
  const customer = data.Customer?.find(c => c.id === customerId);
  if (!customer) return;
  const remaining = (data.CustomerInteraction || []).filter(i => i.customer_id === customerId);
  Object.assign(customer, contactFieldsAfterChange(customer, remaining, op, row, previous));
}
function entity(name) {
  const rows = () => (read()[name] || []).filter(row => visible(name, row));
  const ownRow = (data, id) => {
    const row = data[name]?.find(r => r.id === id);
    if (!row || !visible(name, row)) throw new Error('Không tìm thấy dữ liệu.');
    if (PRIVATE.has(name) && row.created_by_id !== user.id) throw new Error('Không có quyền sửa.');
    return row;
  };
  const sorted = (list, sort) => {
    if (sort) { const field = sort.replace(/^-/, ''); list.sort((a, b) => String(a[field] ?? '').localeCompare(String(b[field] ?? '')) * (sort.startsWith('-') ? -1 : 1)); }
    return list;
  };
  const touched = name === 'CustomerInteraction' ? ['CustomerInteraction', 'Customer'] : [name];
  return {
    async list(sort = '', limit = 1000, skip = 0) { return sorted([...rows()], sort).slice(skip, skip + limit); },
    async filter(where, sort = '-created_date', limit = 200) {
      return sorted(rows().filter(row => Object.entries(where).every(([k, v]) => row[k] === v)), sort).slice(0, limit);
    },
    async get(id) { return rows().find(row => row.id === id); },
    async create(payload) {
      const data = read();
      let defaults = {};
      if (name === 'Customer') defaults = { ...blankPortrait, gender: '', birth_date: null, address: '', last_contact_date: null, next_contact_date: null };
      if (CHILDREN.includes(name) && !data.Customer?.some(c => c.id === payload.customer_id && c.created_by_id === user.id)) throw new Error('Khách hàng không thuộc tài khoản');
      if (name === 'CustomerInteraction') {
        defaults = { kind: 'goi_dien', occurred_at: new Date().toISOString(), outcome: '', property_ref: '', next_step: '', next_contact_date: null };
      }
      const clean = { ...payload }; if ('next_contact_date' in clean) clean.next_contact_date = orNull(clean.next_contact_date);
      const row = record(crypto.randomUUID(), { ...defaults, ...clean }); (data[name] ||= []).push(row);
      if (name === 'CustomerInteraction') syncContact(data, row.customer_id, 'insert', row);
      write(data, ...touched); return row;
    },
    async update(id, payload) {
      const data = read(); const row = ownRow(data, id);
      const previous = { ...row };
      const clean = { ...payload }; if ('next_contact_date' in clean) clean.next_contact_date = orNull(clean.next_contact_date);
      if (CHILDREN.includes(name)) delete clean.customer_id;
      if (name === 'CustomerDocument') delete clean.file_path;
      Object.assign(row, clean, { updated_date: new Date().toISOString() });
      if (name === 'CustomerInteraction') syncContact(data, row.customer_id, 'update', row, previous);
      write(data, ...touched); return row;
    },
    async delete(id) {
      const data = read(); const row = PRIVATE.has(name) ? ownRow(data, id) : null;
      data[name] = (data[name] || []).filter(r => r.id !== id);
      if (name === 'CustomerInteraction') syncContact(data, row.customer_id, 'delete', row);
      if (name === 'Customer') {
        const files = readFiles();
        for (const d of (data.CustomerDocument || []).filter(d => d.customer_id === id)) delete files[d.file_path];
        writeFiles(files);
        for (const child of CHILDREN) data[child] = (data[child] || []).filter(i => i.customer_id !== id);
        for (const other of ['Task', 'Appointment']) for (const r of data[other] || []) if (r.customer_id === id) r.customer_id = '';
        write(data, 'Customer', ...CHILDREN, 'Task', 'Appointment'); return;
      }
      write(data, ...touched);
    },
    subscribe(fn, _where = undefined) { if (!listeners.has(name)) listeners.set(name, new Set()); listeners.get(name).add(fn); return () => listeners.get(name)?.delete(fn); },
  };
}
export const localPreview = {
  entities: Object.fromEntries(Object.keys(seed).map(name => [name, entity(name)])),
  auth: { me: async () => user, isAdmin: async () => isAdmin() },
  // Customer files live in localStorage as data URLs (1 MB each) in preview mode.
  files: {
    async upload(path, file) {
      if (file.size > 1024 * 1024) throw new Error('Bản xem thử chỉ nhận tệp dưới 1 MB.');
      const url = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(file); });
      const files = readFiles(); files[path] = url;
      try { writeFiles(files); } catch { throw new Error('Bộ nhớ trình duyệt đã đầy. Xóa bớt tệp xem thử.'); }
    },
    async url(path) {
      const dataUrl = path === 'preview/customer-lan/cccd.png' ? SAMPLE_IMAGE : readFiles()[path];
      if (!dataUrl) throw new Error('Không tìm thấy tệp.');
      // Browsers refuse to open data: URLs in a new tab, so hand out a blob URL instead.
      return URL.createObjectURL(await (await fetch(dataUrl)).blob());
    },
    async remove(path) { const files = readFiles(); delete files[path]; writeFiles(files); },
  },
  app: { getPublicSettings: async () => ({ id: 'local-preview', public_settings: {} }) },
  integrations: { Core: { UploadFile: async ({ file }) => {
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type) || file.size > 1024 * 1024) throw new Error('Bản xem thử chỉ nhận ảnh PNG/JPEG/WebP/GIF dưới 1 MB.');
    const file_url = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(file); });
    return { file_url };
  } } },
};

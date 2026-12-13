// Stage and need values must match the check constraints in supabase/migrations/202612130001_customers.sql.
export const CUSTOMER_STAGES = {
  moi: 'Mới',
  dang_tu_van: 'Đang tư vấn',
  da_xem: 'Đã xem nhà',
  dam_phan: 'Đàm phán',
  chot: 'Đã chốt',
  that_bai: 'Không thành',
};
export const CUSTOMER_NEEDS = { mua: 'Mua', thue: 'Thuê' };
export const PROPERTY_TYPES = ['Căn hộ', 'Nhà phố', 'Biệt thự', 'Đất nền', 'Shophouse', 'Văn phòng'];
export const CUSTOMER_SOURCES = ['Facebook', 'Zalo', 'Website', 'Giới thiệu', 'Khách cũ', 'Đi thị trường'];
export const CLOSED_STAGES = new Set(['chot', 'that_bai']);

export const TEMPERATURES = { nong: 'Nóng', am: 'Ấm', lanh: 'Lạnh' };
export const PURPOSES = { o: 'Để ở', dau_tu: 'Đầu tư', cho_thue: 'Mua cho thuê', kinh_doanh: 'Kinh doanh / văn phòng' };
export const AGE_RANGES = { duoi_30: 'Dưới 30', '30_40': '30–40', '40_50': '40–50', tren_50: 'Trên 50' };
export const PAYMENT_METHODS = { tien_mat: 'Tiền mặt', vay: 'Vay ngân hàng', ket_hop: 'Tiền mặt + vay' };
export const TIMELINES = { gap: 'Cần ngay (< 1 tháng)', '1_3_thang': '1–3 tháng', '3_6_thang': '3–6 tháng', tren_6_thang: 'Trên 6 tháng' };
export const CONTACT_CHANNELS = { goi: 'Gọi điện', zalo: 'Zalo', sms: 'Tin nhắn', email: 'Email' };
// contact_time is shown but not counted towards completeness.
export const PORTRAIT_FIELDS = [
  ['temperature', 'Mức độ quan tâm'], ['purpose', 'Mục đích'], ['age_range', 'Độ tuổi'], ['occupation', 'Nghề nghiệp'],
  ['family', 'Gia đình'], ['decision_makers', 'Người quyết định'], ['payment_method', 'Cách thanh toán'], ['timeline', 'Thời gian cần'],
  ['must_haves', 'Điều kiện cần có'], ['deal_breakers', 'Điều kiện loại trừ'], ['contact_channel', 'Kênh liên hệ'], ['approach_notes', 'Cách tiếp cận'],
];

const pad2 = n => String(n).padStart(2, '0');
// Local calendar date as yyyy-MM-dd.
export const localToday = (now = new Date()) => `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
// yyyy-MM-dd → dd/MM/yyyy
export const formatDate = iso => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '');

const MILLION = 1_000_000;

// "4500000000" → "4,5 tỷ"; "25000000" → "25 triệu".
export function formatMoney(vnd) {
  if (vnd === null || vnd === undefined || vnd === '') return '';
  const n = Number(vnd);
  if (n >= 1000 * MILLION) return `${(n / (1000 * MILLION)).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} tỷ`;
  return `${(n / MILLION).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} triệu`;
}

export function formatBudget(customer) {
  const min = formatMoney(customer?.budget_min), max = formatMoney(customer?.budget_max);
  if (min && max) return min === max ? min : `${min} – ${max}`;
  if (max) return `Đến ${max}`;
  if (min) return `Từ ${min}`;
  return '';
}

// Form inputs are in millions of VND; the database stores whole VND.
export const millionsToVnd = value => (value === '' || value === null || value === undefined ? null : Math.round(Number(value) * MILLION));
export const vndToMillions = value => (value === null || value === undefined || value === '' ? '' : String(Number(value) / MILLION));

export function blankCustomer() {
  return { full_name: '', phone: '', email: '', need: 'mua', property_type: '', areas: '', budget_min: '', budget_max: '',
    source: '', stage: 'moi', notes: '', next_contact_date: '',
    temperature: '', purpose: '', age_range: '', occupation: '', family: '', decision_makers: '', payment_method: '', timeline: '',
    must_haves: '', deal_breakers: '', contact_channel: '', contact_time: '', approach_notes: '',
    gender: '', birth_date: '', address: '' };
}

export function portraitCompleteness(customer) {
  const missing = PORTRAIT_FIELDS.filter(([key]) => !String(customer?.[key] ?? '').trim()).map(([, label]) => label);
  return { filled: PORTRAIT_FIELDS.length - missing.length, total: PORTRAIT_FIELDS.length, missing };
}

// Turns the form state into a database payload. Returns { error } or { data }.
export function validateCustomerForm(form) {
  const name = String(form.full_name ?? '').trim();
  if (!name) return { error: 'Hãy nhập họ tên khách hàng.', data: null };
  const min = millionsToVnd(form.budget_min), max = millionsToVnd(form.budget_max);
  if ((min !== null && (!Number.isFinite(min) || min < 0)) || (max !== null && (!Number.isFinite(max) || max < 0))) {
    return { error: 'Ngân sách phải là số không âm (đơn vị triệu đồng).', data: null };
  }
  if (min !== null && max !== null && max < min) return { error: 'Ngân sách tối đa phải lớn hơn hoặc bằng tối thiểu.', data: null };
  // Only editable fields go out; trigger-maintained columns such as last_contact_date never round-trip through the form.
  /** @type {Record<string, any>} */
  const data = { ...Object.fromEntries(Object.keys(blankCustomer()).map(k => [k, form[k] ?? ''])), full_name: name, budget_min: min, budget_max: max };
  for (const [key, value] of Object.entries(data)) if (typeof value === 'string' && key !== 'next_contact_date') data[key] = value.trim();
  if (data.birth_date === '') data.birth_date = null;
  return { error: '', data };
}

const digitsOf = phone => String(phone || '').replace(/\D/g, '');
export const telHref = phone => `tel:${String(phone || '').replace(/[^\d+]/g, '')}`;
export function zaloHref(phone) {
  let digits = digitsOf(phone);
  if (digits.length < 9) return '';
  if (digits.startsWith('84')) digits = `0${digits.slice(2)}`;
  return `https://zalo.me/${digits}`;
}

const DAY = 86400000;
const dayNumber = iso => Date.parse(`${iso}T00:00:00Z`) / DAY;
export const daysBetween = (a, b) => Math.round(dayNumber(b) - dayNumber(a));
export const addDaysIso = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
export const followUpPresets = today => [['Ngày mai', 1], ['3 ngày', 3], ['1 tuần', 7], ['2 tuần', 14]]
  .map(([label, n]) => ({ label, date: addDaysIso(today, n) }));

export function lastContactLabel(customer, today) {
  const last = customer?.last_contact_date;
  if (!last) return 'Chưa liên hệ';
  const n = daysBetween(last, today);
  if (n <= 0) return 'Hôm nay';
  return n === 1 ? 'Hôm qua' : `${n} ngày trước`;
}

// An active customer with no contact yet, or none for more than `days` days.
export function isStale(customer, today, days = 14) {
  if (!customer || CLOSED_STAGES.has(customer.stage)) return false;
  return !customer.last_contact_date || daysBetween(customer.last_contact_date, today) > days;
}

export const TEMPERATURE_RANK = { nong: 0, am: 1, '': 2, lanh: 3 };
export const CUSTOMER_SORTS = {
  uu_tien: 'Ưu tiên liên hệ', moi_nhat: 'Mới thêm', lau_chua_lien_he: 'Lâu chưa liên hệ',
  nong_truoc: 'Khách nóng trước', ten: 'Tên A–Z', ngan_sach: 'Ngân sách cao nhất',
};

export function sortCustomers(list, key, today) {
  const temp = c => TEMPERATURE_RANK[c.temperature ?? ''] ?? 2;
  const name = (a, b) => String(a.full_name).localeCompare(String(b.full_name), 'vi');
  const str = v => String(v || '');
  const follow = c => ({ overdue: 0, today: 1, upcoming: 2 }[followUpState(c, today)] ?? 3);
  const budget = c => c.budget_max ?? c.budget_min ?? -1;
  const compare = {
    uu_tien: (a, b) => follow(a) - follow(b) || str(a.next_contact_date).localeCompare(str(b.next_contact_date)) || temp(a) - temp(b) || name(a, b),
    moi_nhat: (a, b) => str(b.created_date).localeCompare(str(a.created_date)),
    lau_chua_lien_he: (a, b) => Number(CLOSED_STAGES.has(a.stage)) - Number(CLOSED_STAGES.has(b.stage)) ||
      (a.last_contact_date ? 1 : 0) - (b.last_contact_date ? 1 : 0) || str(a.last_contact_date).localeCompare(str(b.last_contact_date)) || name(a, b),
    nong_truoc: (a, b) => temp(a) - temp(b) || name(a, b),
    ten: name,
    ngan_sach: (a, b) => budget(b) - budget(a) || name(a, b),
  }[key] || name;
  return [...list].sort(compare);
}

// 'overdue' | 'today' | 'upcoming' | '' — closed customers never need a follow-up.
export function followUpState(customer, today) {
  const date = customer?.next_contact_date;
  if (!date || CLOSED_STAGES.has(customer.stage)) return '';
  if (date < today) return 'overdue';
  if (date === today) return 'today';
  return 'upcoming';
}

export function matchesCustomer(customer, search) {
  const q = search.trim().toLocaleLowerCase('vi');
  if (!q) return true;
  return [customer.full_name, customer.phone, customer.email, customer.areas, customer.property_type, customer.source, customer.notes,
    customer.occupation, customer.must_haves, customer.approach_notes]
    .some(v => String(v || '').toLocaleLowerCase('vi').includes(q));
}

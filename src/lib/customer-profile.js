// Pure helpers for the customer info, property portfolio, documents and the generated portrait text.
// Imported by Node tests: relative .js imports only.
import {
  AGE_RANGES, CONTACT_CHANNELS, CUSTOMER_NEEDS, CUSTOMER_STAGES, PAYMENT_METHODS, PURPOSES, TEMPERATURES, TIMELINES,
  formatBudget, formatMoney, lastContactLabel,
} from './customers.js';
import { INTERACTION_OUTCOMES, viewedProperties } from './customer-interactions.js';

export const GENDERS = { nam: 'Nam', nu: 'Nữ' };

export const PROPERTY_RELATIONS = {
  quan_tam: 'Đang quan tâm', da_xem: 'Đã xem', dang_so_huu: 'Đang sở hữu', ky_gui: 'Ký gửi bán/cho thuê', da_giao_dich: 'Đã giao dịch',
};
export const DOC_CATEGORIES = {
  giay_to_ca_nhan: 'Giấy tờ cá nhân', hop_dong: 'Hợp đồng', phap_ly_bds: 'Pháp lý BĐS', tai_chinh: 'Tài chính', khac: 'Khác',
};
// Must match the customer-files bucket in supabase/migrations/202612130001_customers.sql.
export const DOC_MIME_TYPES = {
  'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp',
  'application/msword': 'doc', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-excel': 'xls', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
};
export const DOC_MAX_BYTES = 10 * 1024 * 1024;

export function validateDocumentFile(file, maxBytes = DOC_MAX_BYTES) {
  if (!file) return 'Hãy chọn tệp.';
  if (!DOC_MIME_TYPES[file.type]) return 'Chỉ nhận PDF, ảnh (PNG, JPEG, WebP), Word hoặc Excel.';
  if (file.size > maxBytes) return `Tệp vượt quá ${Math.round(maxBytes / 1024 / 1024)} MB.`;
  return '';
}
// Storage path rule enforced by the database: <owner>/<customer>/<random>.<ext>
export const documentPath = (userId, customerId, mimeType, random) => `${userId}/${customerId}/${random}.${DOC_MIME_TYPES[mimeType] || 'bin'}`;
export function formatBytes(n) {
  if (n === null || n === undefined || n === '') return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} MB`;
}

// Whole years between a yyyy-MM-dd birth date and today (yyyy-MM-dd), or null.
export function ageOn(birthDate, today) {
  if (!birthDate) return null;
  const [by, bm, bd] = birthDate.split('-').map(Number), [ty, tm, td] = today.split('-').map(Number);
  const age = ty - by - ((tm < bm || (tm === bm && td < bd)) ? 1 : 0);
  return age >= 0 && age < 150 ? age : null;
}
const ymd = t => new Date(t).toISOString().slice(0, 10);
const addDaysYmd = (day, n) => ymd(Date.parse(`${day}T00:00:00Z`) + n * 86400000);
// The birthday's date in a given year; 29 Feb falls on 28 Feb in non-leap years.
export function birthdayInYear(birthDate, year) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate || '')) return null;
  const [, m, d] = birthDate.split('-').map(Number);
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  return `${year}-${String(m).padStart(2, '0')}-${String(m === 2 && d === 29 && !leap ? 28 : d).padStart(2, '0')}`;
}
// Days until the next birthday (0 = today).
export function daysToBirthday(birthDate, today) {
  if (!birthDate) return null;
  const year = Number(today.slice(0, 4));
  for (const y of [year, year + 1]) {
    const next = birthdayInYear(birthDate, y);
    if (next && next >= today) return Math.round((Date.parse(`${next}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
  }
  return null;
}
// Birthdays falling between two yyyy-MM-dd dates (inclusive), sorted by date then name.
export function birthdaysBetween(customers, from, to) {
  const out = [];
  for (const customer of customers) {
    const born = Number((customer.birth_date || '').slice(0, 4));
    if (!born) continue;
    for (let y = Number(from.slice(0, 4)); y <= Number(to.slice(0, 4)); y++) {
      const date = birthdayInYear(customer.birth_date, y);
      if (date && date >= from && date <= to && y >= born) out.push({ customer, date, age: y - born });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || String(a.customer.full_name).localeCompare(String(b.customer.full_name), 'vi'));
}
// Reminders due now: the day before and on the day, from `remindHour` local time.
export function birthdayReminders(customers, today, hour, remindHour = 8) {
  if (hour < remindHour) return [];
  return birthdaysBetween(customers, today, addDaysYmd(today, 1)).map(({ customer, date, age }) => {
    const when = date === today ? 'today' : 'tomorrow';
    return { key: `${customer.id}:${date}:${when}`, customer, date, age, when,
      title: `${when === 'today' ? 'Hôm nay' : 'Ngày mai'} sinh nhật ${customer.full_name}`,
      body: `${age} tuổi${customer.phone ? ` · ${customer.phone}` : ''}. Gửi lời chúc mừng để giữ liên lạc.` };
  });
}
export { addDaysYmd };

export const PROPERTY_FIELDS = ['relation', 'title', 'property_type', 'project', 'address', 'area_m2', 'bedrooms', 'price', 'legal_status', 'notes'];
export function blankProperty(relation = 'quan_tam') {
  return { relation, title: '', property_type: '', project: '', address: '', area_m2: '', bedrooms: '', price: '', legal_status: '', notes: '' };
}
// Form → payload. Price is entered in millions of VND.
export function validatePropertyForm(form) {
  const title = String(form.title ?? '').trim();
  if (!title) return { error: 'Hãy nhập tên bất động sản.', data: null };
  if (!PROPERTY_RELATIONS[form.relation]) return { error: 'Chọn quan hệ của khách với bất động sản.', data: null };
  const num = v => (v === '' || v === null || v === undefined ? null : Number(v));
  const area = num(form.area_m2), beds = num(form.bedrooms), priceM = num(form.price);
  if (area !== null && (!Number.isFinite(area) || area <= 0)) return { error: 'Diện tích phải lớn hơn 0.', data: null };
  if (beds !== null && (!Number.isInteger(beds) || beds < 0 || beds > 50)) return { error: 'Số phòng ngủ không hợp lệ.', data: null };
  if (priceM !== null && (!Number.isFinite(priceM) || priceM < 0)) return { error: 'Giá phải là số không âm (triệu đồng).', data: null };
  const text = k => String(form[k] ?? '').trim();
  return { error: '', data: { relation: form.relation, title, property_type: text('property_type'), project: text('project'), address: text('address'),
    area_m2: area, bedrooms: beds, price: priceM === null ? null : Math.round(priceM * 1_000_000), legal_status: text('legal_status'), notes: text('notes') } };
}
export function propertySummary(p) {
  return [p.property_type, p.area_m2 ? `${Number(p.area_m2).toLocaleString('vi-VN')} m²` : '', p.bedrooms !== null && p.bedrooms !== undefined && p.bedrooms !== '' ? `${p.bedrooms}PN` : '',
    p.price ? formatMoney(p.price) : '', p.legal_status].filter(Boolean).join(' · ');
}

const lower = s => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const sentence = parts => parts.filter(Boolean).join(', ');

// A readable Vietnamese portrait built from what is known. `short` gives one line for sharing.
export function describePortrait(customer, { interactions = [], properties = [], today = '', short = false } = {}) {
  const c = customer || {};
  const age = ageOn(c.birth_date, today);
  const ageText = age !== null ? `${age} tuổi` : c.age_range ? `${AGE_RANGES[c.age_range]} tuổi` : '';
  const need = CUSTOMER_NEEDS[c.need] ? lower(CUSTOMER_NEEDS[c.need]) : '';
  const what = sentence([[need, c.property_type ? lower(c.property_type) : 'bất động sản'].filter(Boolean).join(' '), c.purpose ? lower(PURPOSES[c.purpose]) : '']);
  const budget = formatBudget(c);
  const temp = c.temperature ? TEMPERATURES[c.temperature] : '';
  if (short) {
    return [`${c.full_name || 'Khách'}${ageText ? ` (${ageText})` : ''}`, `cần ${what}`, c.areas ? `khu ${c.areas}` : '', budget ? `ngân sách ${budget}` : '',
      c.timeline ? `trong ${lower(TIMELINES[c.timeline])}` : '', temp ? `khách ${lower(temp)}` : ''].filter(Boolean).join(', ') + '.';
  }
  const viewed = viewedProperties(interactions).map(v => `${v.property_ref}${v.outcome ? ` (${lower(INTERACTION_OUTCOMES[v.outcome])})` : ''}`);
  const owned = properties.filter(p => p.relation === 'dang_so_huu' || p.relation === 'ky_gui')
    .map(p => `${p.title}${p.relation === 'ky_gui' ? ' (ký gửi)' : ''}`);
  const lines = [
    sentence([`${c.full_name || 'Khách'}`, c.gender ? lower(GENDERS[c.gender]) : '', ageText, c.occupation ? lower(c.occupation) : '']) + '.',
    c.family ? `Gia đình: ${lower(c.family)}.` : '',
    c.address ? `Đang ở: ${c.address}.` : '',
    `Nhu cầu: ${sentence([what, c.areas ? `khu vực ${c.areas}` : '', budget ? `ngân sách ${budget}` : '',
      c.payment_method ? lower(PAYMENT_METHODS[c.payment_method]) : '', c.timeline ? `cần trong ${lower(TIMELINES[c.timeline])}` : ''])}.`,
    c.decision_makers ? `Người quyết định: ${c.decision_makers}.` : '',
    c.must_haves ? `Cần có: ${c.must_haves}.` : '',
    c.deal_breakers ? `Không chấp nhận: ${c.deal_breakers}.` : '',
    viewed.length ? `Đã xem: ${viewed.join('; ')}.` : '',
    owned.length ? `Đang sở hữu: ${owned.join('; ')}.` : '',
    c.contact_channel || c.contact_time ? `Liên hệ: ${sentence([c.contact_channel ? CONTACT_CHANNELS[c.contact_channel] : '', c.contact_time ? lower(c.contact_time) : ''])}.` : '',
    c.approach_notes ? `Cách tiếp cận: ${c.approach_notes}.` : '',
    sentence([temp ? `Mức độ: ${lower(temp)}` : '', c.stage ? `giai đoạn: ${lower(CUSTOMER_STAGES[c.stage])}` : '',
      today ? `liên hệ gần nhất: ${lower(lastContactLabel(c, today))}` : '']) + '.',
  ];
  const upper = l => l.charAt(0).toUpperCase() + l.slice(1);
  return lines.filter(l => l && l !== '.').map(l => upper(l.replace(/\.\.$/, '.'))).join('\n');
}

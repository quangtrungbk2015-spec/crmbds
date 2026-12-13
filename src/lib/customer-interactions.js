// Kind and outcome values must match the check constraints in supabase/migrations/202612130001_customers.sql.
// The rules here mirror the sync_customer_contact trigger in the same file.

export const INTERACTION_KINDS = {
  goi_dien: 'Gọi điện', zalo: 'Zalo / nhắn tin', gap_mat: 'Gặp mặt', dan_xem: 'Dẫn xem nhà', gui_tai_lieu: 'Gửi tài liệu', ghi_chu: 'Ghi chú',
};
export const INTERACTION_OUTCOMES = {
  tich_cuc: 'Tích cực', can_suy_nghi: 'Cần suy nghĩ thêm', tieu_cuc: 'Không ưng / từ chối', khong_lien_lac_duoc: 'Không liên lạc được',
};
export const SUMMARY_PLACEHOLDER = {
  goi_dien: 'Khách nói gì? Quan tâm điều gì, băn khoăn điều gì?',
  zalo: 'Đã nhắn gì, khách trả lời ra sao?',
  gap_mat: 'Gặp ở đâu, trao đổi những gì?',
  dan_xem: 'Khách phản ứng thế nào khi xem nhà? Thích hoặc chê điểm nào?',
  gui_tai_lieu: 'Đã gửi tài liệu gì (bảng giá, pháp lý, mặt bằng…)?',
  ghi_chu: 'Ghi chú nội bộ về khách (không tính là đã liên hệ).',
};

const HOUR_MS = 3600000;
export const vnDate = iso => new Date(Date.parse(iso) + 7 * HOUR_MS).toISOString().slice(0, 10);

// A note, or an attempt that never reached the customer, does not count as contact.
export const countsAsContact = i => i.kind !== 'ghi_chu' && (i.outcome || '') !== 'khong_lien_lac_duoc';

export function lastContactDate(interactions) {
  let last = null;
  for (const i of interactions || []) {
    if (!countsAsContact(i)) continue;
    const d = vnDate(i.occurred_at);
    if (!last || d > last) last = d;
  }
  return last;
}

// Follow-up date of the customer after logging `row` (the INSERT rule).
export function nextContactAfterLog(currentNext, row) {
  const cur = currentNext || null;
  if (row.next_contact_date) return row.next_contact_date;
  if (countsAsContact(row) && cur && cur <= vnDate(row.occurred_at)) return null;
  return cur;
}

// remaining: the customer's interactions after the change (without `row` for 'delete').
// previous: the row before an update. Returns the customer columns the database trigger would write.
export function contactFieldsAfterChange(customer, remaining, op, row, previous = null) {
  const cur = customer?.next_contact_date || null;
  let next = cur;
  if (op === 'insert') next = nextContactAfterLog(cur, row);
  else if (op === 'update' && row.next_contact_date && row.next_contact_date !== (previous?.next_contact_date || null)) next = row.next_contact_date;
  return { last_contact_date: lastContactDate(remaining), next_contact_date: next };
}

export const blankInteraction = (kind = 'goi_dien') => ({
  kind, summary: '', outcome: '', occurred_at: '', property_ref: '', next_step: '', next_contact_date: '',
});

// Returns an error message, or '' when the form can be saved. occurred_at is an ISO string.
export function validateInteraction(form, nowMs = Date.now()) {
  if (!Object.hasOwn(INTERACTION_KINDS, form.kind)) return 'Hãy chọn loại tương tác.';
  if (form.outcome && !Object.hasOwn(INTERACTION_OUTCOMES, form.outcome)) return 'Kết quả không hợp lệ.';
  const summary = String(form.summary ?? '').trim();
  if (!summary) return 'Hãy ghi lại nội dung tương tác.';
  if (summary.length > 2000) return 'Nội dung tối đa 2000 ký tự.';
  const at = Date.parse(form.occurred_at);
  if (!Number.isFinite(at)) return 'Thời điểm tương tác không hợp lệ.';
  if (at > nowMs + 5 * 60000) return 'Thời điểm tương tác không được ở tương lai.';
  if (String(form.property_ref ?? '').length > 300) return 'Căn đã xem tối đa 300 ký tự.';
  if (String(form.next_step ?? '').length > 300) return 'Bước tiếp theo tối đa 300 ký tự.';
  if (form.next_contact_date && form.next_contact_date < vnDate(form.occurred_at)) return 'Ngày hẹn lại phải từ ngày tương tác trở đi.';
  return '';
}

const dueAt = due => `${due}T05:00:00.000Z`; // 12:00 in Vietnam

// Merges interactions with the customer's linked appointments and tasks.
// upcoming: future appointments and open tasks with a due date (ascending). history: everything else, newest day first.
export function buildTimeline({ interactions = [], appointments = [], tasks = [] }, nowMs = Date.now(), today = vnDate(new Date(nowMs).toISOString())) {
  const upcoming = [], past = [];
  for (const data of interactions) past.push({ key: `interaction-${data.id}`, type: 'interaction', at: data.occurred_at, data });
  for (const data of appointments) {
    if (!data.start_time) continue;
    const item = { key: `appointment-${data.id}`, type: 'appointment', at: data.start_time, data };
    (!data.is_completed && Date.parse(data.start_time) >= nowMs ? upcoming : past).push(item);
  }
  for (const data of tasks) {
    const open = data.status !== 'done' && !!data.due_date;
    if (open) upcoming.push({ key: `task-${data.id}`, type: 'task', at: dueAt(data.due_date), overdue: data.due_date < today, data });
    else past.push({ key: `task-${data.id}`, type: 'task', at: data.due_date ? dueAt(data.due_date) : data.created_date, data });
  }
  const time = item => Date.parse(item.at) || 0;
  upcoming.sort((a, b) => time(a) - time(b));
  past.sort((a, b) => time(b) - time(a));
  const history = [];
  for (const item of past) {
    const day = item.at ? vnDate(item.at) : '';
    const group = history.at(-1);
    if (group && group.day === day) group.items.push(item); else history.push({ day, items: [item] });
  }
  return { upcoming, history };
}

// Properties shown to the customer (dan_xem), one entry per property with its latest outcome, newest first.
export function viewedProperties(interactions) {
  const latest = new Map();
  for (const i of interactions || []) {
    const ref = String(i.property_ref || '').trim();
    if (i.kind !== 'dan_xem' || !ref) continue;
    const seen = latest.get(ref);
    if (!seen || Date.parse(i.occurred_at) > Date.parse(seen.occurred_at)) latest.set(ref, i);
  }
  return [...latest.entries()].map(([property_ref, i]) => ({ property_ref, outcome: i.outcome || '', date: vnDate(i.occurred_at), at: i.occurred_at }))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).map(({ at: _at, ...rest }) => rest);
}

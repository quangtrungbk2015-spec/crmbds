import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanPayload } from '../src/api/entity-adapter.js';
import {
 addDaysIso, blankCustomer, daysBetween, followUpPresets, followUpState, formatBudget, isStale, lastContactLabel, matchesCustomer, millionsToVnd,
 portraitCompleteness, sortCustomers, telHref, validateCustomerForm, vndToMillions, zaloHref,
} from '../src/lib/customers.js';

test('customer payloads drop ownership fields and turn empty optional values into null', () => {
 assert.deepEqual(cleanPayload('Customer', { full_name: 'Lan', created_by_id: 'other', id: 'x', budget_min: '', next_contact_date: '', stage: 'moi' }),
  { full_name: 'Lan', budget_min: null, next_contact_date: null, stage: 'moi' });
 assert.deepEqual(cleanPayload('Task', { title: 'Gọi', customer_id: '' }), { title: 'Gọi', customer_id: null });
});

test('budgets convert between millions and VND and read naturally', () => {
 assert.equal(millionsToVnd('3500'), 3_500_000_000);
 assert.equal(millionsToVnd(''), null);
 assert.equal(vndToMillions(25_000_000), '25');
 assert.equal(formatBudget({ budget_min: 3_000_000_000, budget_max: 4_500_000_000 }), '3 tỷ – 4,5 tỷ');
 assert.equal(formatBudget({ budget_min: null, budget_max: 25_000_000 }), 'Đến 25 triệu');
 assert.equal(formatBudget({}), '');
});

test('follow-up state ignores closed customers', () => {
 const today = '2026-12-13';
 assert.equal(followUpState({ stage: 'moi', next_contact_date: '2026-12-01' }, today), 'overdue');
 assert.equal(followUpState({ stage: 'da_xem', next_contact_date: today }, today), 'today');
 assert.equal(followUpState({ stage: 'moi', next_contact_date: '2026-12-20' }, today), 'upcoming');
 assert.equal(followUpState({ stage: 'chot', next_contact_date: '2026-12-01' }, today), '');
 assert.equal(followUpState({ stage: 'moi', next_contact_date: null }, today), '');
});

test('search matches name, phone and area regardless of letter case', () => {
 const c = { full_name: 'Chị Lan', phone: '0900 000 001', areas: 'Quận 7' };
 assert.ok(matchesCustomer(c, 'lan'));
 assert.ok(matchesCustomer(c, '0900'));
 assert.ok(matchesCustomer(c, 'QUẬN 7'));
 assert.ok(!matchesCustomer(c, 'Thủ Đức'));
});

test('sensitive columns and unknown fields are dropped from payloads', () => {
 assert.deepEqual(cleanPayload('Customer', { last_contact_date: '2026-12-01', temperature: 'nong', approach_notes: 'x' }), { temperature: 'nong', approach_notes: 'x' });
 assert.deepEqual(cleanPayload('CustomerInteraction', { created_by_id: 'x', id: 'y', customer_id: 'c', kind: 'goi_dien', summary: 's', next_contact_date: '' }),
  { customer_id: 'c', kind: 'goi_dien', summary: 's', next_contact_date: null });
});

test('portrait completeness counts the twelve portrait fields', () => {
 const empty = portraitCompleteness({});
 assert.equal(empty.total, 12); assert.equal(empty.filled, 0); assert.equal(empty.missing.length, 12);
 const some = portraitCompleteness({ temperature: 'nong', occupation: ' ', contact_time: 'Sau 19h', must_haves: '2PN' });
 assert.equal(some.filled, 2); assert.ok(!some.missing.includes('Mức độ quan tâm')); assert.ok(some.missing.includes('Nghề nghiệp'));
});

test('phone links normalise Vietnamese numbers', () => {
 assert.equal(zaloHref('+84 900 000 001'), 'https://zalo.me/0900000001');
 assert.equal(zaloHref('0900 000 001'), 'https://zalo.me/0900000001');
 assert.equal(zaloHref('123'), '');
 assert.equal(telHref('0900 000.001'), 'tel:0900000001');
 assert.equal(telHref('+84 900 000 001'), 'tel:+84900000001');
});

test('follow-up presets and day maths work across month ends', () => {
 assert.equal(addDaysIso('2026-12-30', 3), '2027-01-02');
 assert.equal(addDaysIso('2026-02-27', 2), '2026-03-01');
 assert.deepEqual(followUpPresets('2026-12-30').map(p => p.date), ['2026-12-31', '2027-01-02', '2027-01-06', '2027-01-13']);
 assert.equal(daysBetween('2026-12-01', '2026-12-13'), 12);
});

test('last contact labels and stale detection', () => {
 const today = '2026-12-13';
 assert.equal(lastContactLabel({}, today), 'Chưa liên hệ');
 assert.equal(lastContactLabel({ last_contact_date: today }, today), 'Hôm nay');
 assert.equal(lastContactLabel({ last_contact_date: '2026-12-12' }, today), 'Hôm qua');
 assert.equal(lastContactLabel({ last_contact_date: '2026-12-03' }, today), '10 ngày trước');
 assert.ok(isStale({ stage: 'moi', last_contact_date: null }, today));
 assert.ok(isStale({ stage: 'moi', last_contact_date: '2026-11-28' }, today));
 assert.ok(!isStale({ stage: 'moi', last_contact_date: '2026-11-29' }, today));
 assert.ok(!isStale({ stage: 'chot', last_contact_date: null }, today));
});

test('customer sorting', () => {
 const today = '2026-12-13';
 const list = [
  { id: 'a', full_name: 'An', stage: 'moi', next_contact_date: '2026-12-20', temperature: 'lanh', created_date: '2026-12-01', last_contact_date: '2026-12-10', budget_max: 100 },
  { id: 'b', full_name: 'Bình', stage: 'moi', next_contact_date: '2026-12-01', temperature: '', created_date: '2026-12-03', last_contact_date: null, budget_min: 500 },
  { id: 'c', full_name: 'Cường', stage: 'chot', next_contact_date: null, temperature: 'nong', created_date: '2026-12-02', last_contact_date: '2026-11-01', budget_max: 300 },
  { id: 'd', full_name: 'Dũng', stage: 'dam_phan', next_contact_date: today, temperature: 'am', created_date: '2026-12-04', last_contact_date: '2026-12-12' },
 ];
 const ids = key => sortCustomers(list, key, today).map(c => c.id).join('');
 assert.equal(ids('uu_tien'), 'bdac');
 assert.equal(ids('moi_nhat'), 'dbca');
 assert.equal(ids('lau_chua_lien_he'), 'badc');
 assert.equal(ids('nong_truoc'), 'cdba');
 assert.equal(ids('ten'), 'abcd');
 assert.equal(ids('ngan_sach'), 'bcad');
 assert.equal(list[0].id, 'a');
});

test('customer form validation converts budgets and rejects bad input', () => {
 assert.equal(validateCustomerForm({ ...blankCustomer(), full_name: '  ' }).error, 'Hãy nhập họ tên khách hàng.');
 assert.match(validateCustomerForm({ ...blankCustomer(), full_name: 'A', budget_min: '-1' }).error, /không âm/);
 assert.match(validateCustomerForm({ ...blankCustomer(), full_name: 'A', budget_min: '5000', budget_max: '1000' }).error, /lớn hơn/);
 const ok = validateCustomerForm({ ...blankCustomer(), full_name: ' Lan ', budget_min: '3000', budget_max: '4500', notes: ' ghi chú ' });
 assert.equal(ok.error, ''); assert.equal(ok.data.full_name, 'Lan'); assert.equal(ok.data.budget_min, 3_000_000_000); assert.equal(ok.data.notes, 'ghi chú');
});

test('search also covers portrait text', () => {
 assert.ok(matchesCustomer({ full_name: 'A', occupation: 'Bác sĩ' }, 'bác sĩ'));
 assert.ok(matchesCustomer({ full_name: 'A', must_haves: 'View sông' }, 'view sông'));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanPayload } from '../src/api/entity-adapter.js';
import {
 ageOn, birthdayInYear, birthdayReminders, birthdaysBetween, daysToBirthday, describePortrait, documentPath, formatBytes, propertySummary, validateDocumentFile, validatePropertyForm, blankProperty,
} from '../src/lib/customer-profile.js';

const lan = {
 full_name: 'Chị Lan', gender: 'nu', birth_date: '1989-12-18', occupation: 'Nhân viên văn phòng', family: 'Vợ chồng, 2 con nhỏ', address: 'Quận 7',
 need: 'mua', property_type: 'Căn hộ', purpose: 'o', areas: 'Quận 7, Nhà Bè', budget_min: 3_000_000_000, budget_max: 4_500_000_000,
 payment_method: 'vay', timeline: '1_3_thang', decision_makers: 'Chồng quyết', must_haves: '2PN, view sông', deal_breakers: 'Hướng Tây',
 contact_channel: 'zalo', contact_time: 'Sau 19h', approach_notes: 'Gửi tài liệu trước khi gọi', temperature: 'nong', stage: 'da_xem', last_contact_date: '2026-12-10',
};

test('age and next birthday from the birth date', () => {
 assert.equal(ageOn('1989-12-18', '2026-12-13'), 36);
 assert.equal(ageOn('1989-12-13', '2026-12-13'), 37);
 assert.equal(ageOn('', '2026-12-13'), null);
 assert.equal(daysToBirthday('1989-12-18', '2026-12-13'), 5);
 assert.equal(daysToBirthday('1989-12-13', '2026-12-13'), 0);
 assert.equal(daysToBirthday('1989-01-02', '2026-12-30'), 3);
 assert.equal(daysToBirthday('2000-02-29', '2027-02-27'), 1); // 28 Feb in a non-leap year
});

test('full portrait reads as Vietnamese sentences and skips unknown parts', () => {
 const text = describePortrait(lan, { today: '2026-12-13',
  interactions: [{ kind: 'dan_xem', property_ref: 'Sunrise City 2PN', outcome: 'tich_cuc', occurred_at: '2026-12-08T03:00:00Z' }],
  properties: [{ relation: 'dang_so_huu', title: 'Căn 1PN Quận 4' }, { relation: 'quan_tam', title: 'Bỏ qua' }] });
 assert.match(text, /^Chị Lan, nữ, 36 tuổi, nhân viên văn phòng\./);
 assert.match(text, /Nhu cầu: mua căn hộ, để ở, khu vực Quận 7, Nhà Bè, ngân sách 3 tỷ – 4,5 tỷ, vay ngân hàng, cần trong 1–3 tháng\./);
 assert.match(text, /Đã xem: Sunrise City 2PN \(tích cực\)\./);
 assert.match(text, /Đang sở hữu: Căn 1PN Quận 4\./);
 assert.ok(!text.includes('Bỏ qua'));
 assert.match(text, /Liên hệ: Zalo, sau 19h\./);
 assert.match(text, /Mức độ: nóng, giai đoạn: đã xem nhà, liên hệ gần nhất: 3 ngày trước\.$/);
 assert.ok(!text.includes('..'));
 const sparse = describePortrait({ full_name: 'Anh Hùng', need: 'thue', stage: 'moi' }, { today: '2026-12-13' });
 assert.equal(sparse.split('\n').length, 3);
 assert.ok(!sparse.includes('Gia đình'));
 assert.match(sparse, /\nGiai đoạn: mới, liên hệ gần nhất: chưa liên hệ\.$/);
});

test('short portrait is one line for sharing', () => {
 const text = describePortrait(lan, { today: '2026-12-13', short: true });
 assert.equal(text, 'Chị Lan (36 tuổi), cần mua căn hộ, để ở, khu Quận 7, Nhà Bè, ngân sách 3 tỷ – 4,5 tỷ, trong 1–3 tháng, khách nóng.');
 assert.ok(!text.includes('\n'));
});

test('property form converts price and rejects bad numbers', () => {
 assert.match(validatePropertyForm(blankProperty()).error, /tên/);
 assert.match(validatePropertyForm({ ...blankProperty(), title: 'A', area_m2: '0' }).error, /Diện tích/);
 assert.match(validatePropertyForm({ ...blankProperty(), title: 'A', bedrooms: '1.5' }).error, /phòng ngủ/);
 const ok = validatePropertyForm({ ...blankProperty('dang_so_huu'), title: ' Căn hộ ', area_m2: '75.5', bedrooms: '2', price: '4200' });
 assert.deepEqual([ok.error, ok.data.title, ok.data.area_m2, ok.data.bedrooms, ok.data.price], ['', 'Căn hộ', 75.5, 2, 4_200_000_000]);
 assert.equal(propertySummary({ property_type: 'Căn hộ', area_m2: 75.5, bedrooms: 2, price: 4_200_000_000, legal_status: 'Sổ hồng' }), 'Căn hộ · 75,5 m² · 2PN · 4,2 tỷ · Sổ hồng');
});

test('documents: allowed files, storage path and payload whitelist', () => {
 assert.equal(validateDocumentFile({ type: 'application/pdf', size: 1000 }), '');
 assert.match(validateDocumentFile({ type: 'image/svg+xml', size: 10 }), /Chỉ nhận/);
 assert.match(validateDocumentFile({ type: 'application/pdf', size: 11 * 1024 * 1024 }), /10 MB/);
 assert.equal(documentPath('u1', 'c1', 'application/pdf', 'r'), 'u1/c1/r.pdf');
 assert.equal(formatBytes(2048), '2 KB');
 assert.deepEqual(cleanPayload('CustomerDocument', { id: 'x', created_by_id: 'y', customer_id: 'c', title: 'CCCD', size_bytes: '' }), { customer_id: 'c', title: 'CCCD', size_bytes: null });
 assert.deepEqual(cleanPayload('Customer', { birth_date: '', address: 'Q7', gender: 'nu' }), { birth_date: null, address: 'Q7', gender: 'nu' });
});

test('birthdays in a date range and the reminders due', () => {
 const a = { id: 'a', full_name: 'An', birth_date: '1990-12-14', phone: '0901' };
 const b = { id: 'b', full_name: 'Bình', birth_date: '2000-02-29' };
 const c = { id: 'c', full_name: 'Chi', birth_date: '1985-01-01' };
 const none = { id: 'd', full_name: 'Dũng', birth_date: null };
 assert.equal(birthdayInYear('2000-02-29', 2027), '2027-02-28');
 assert.equal(birthdayInYear('2000-02-29', 2028), '2028-02-29');
 assert.deepEqual(birthdaysBetween([a, b, c, none], '2026-12-13', '2027-01-05').map(x => [x.customer.id, x.date, x.age]),
  [['a', '2026-12-14', 36], ['c', '2027-01-01', 42]]);
 assert.deepEqual(birthdaysBetween([{ id: 'e', full_name: 'E', birth_date: '2026-12-20' }], '2025-12-01', '2025-12-31'), []);
 assert.deepEqual(birthdayReminders([a, c], '2026-12-13', 7), []);
 const due = birthdayReminders([a, c], '2026-12-13', 8);
 assert.deepEqual(due.map(r => [r.key, r.title]), [['a:2026-12-14:tomorrow', 'Ngày mai sinh nhật An']]);
 assert.match(due[0].body, /^36 tuổi · 0901\./);
 assert.deepEqual(birthdayReminders([a], '2026-12-14', 9).map(r => r.key), ['a:2026-12-14:today']);
 assert.deepEqual(birthdayReminders([c], '2026-12-31', 20).map(r => r.when), ['tomorrow']);
});

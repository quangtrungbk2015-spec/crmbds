import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import ChipGroup from '@/components/customers/ChipGroup';
import {
  CUSTOMER_STAGES, CUSTOMER_NEEDS, PROPERTY_TYPES, CUSTOMER_SOURCES, TEMPERATURES, PURPOSES, AGE_RANGES, PAYMENT_METHODS, TIMELINES, CONTACT_CHANNELS,
  blankCustomer, localToday, validateCustomerForm, vndToMillions,
} from '@/lib/customers';
import { GENDERS } from '@/lib/customer-profile';

const field = 'mt-1 w-full rounded-lg border bg-background p-2 text-base sm:text-sm';
const Group = ({ label, children }) => <div className="space-y-1.5"><p className="text-sm">{label}</p>{children}</div>;

// section 'basic' edits identity and needs; 'portrait' edits the buyer portrait. New customers always use 'basic'.
export default function CustomerForm({ open, onOpenChange, customer = null, section = 'basic', saving = false, onSave, onDelete = null }) {
  const [form, setForm] = useState(blankCustomer());
  const [error, setError] = useState('');
  const [loadedFor, setLoadedFor] = useState(undefined);
  // Reset the form whenever the dialog opens for a different customer, section, or a new one.
  const key = open ? `${customer?.id || 'new'}:${section}` : null;
  if (key !== loadedFor) {
    setLoadedFor(key);
    if (open) {
      setError('');
      setForm(customer ? { ...blankCustomer(), ...Object.fromEntries(Object.entries(customer).map(([k, v]) => [k, v ?? ''])),
        budget_min: vndToMillions(customer.budget_min), budget_max: vndToMillions(customer.budget_max) } : blankCustomer());
    }
  }
  const set = (name, value) => setForm(f => ({ ...f, [name]: value }));
  const portrait = section === 'portrait' && !!customer;

  async function submit(e) {
    e.preventDefault(); setError('');
    const { error: invalid, data } = validateCustomerForm(form);
    if (invalid) return setError(invalid);
    // The follow-up date is only set here for new customers; afterwards it belongs to the interaction log.
    if (customer) delete data.next_contact_date;
    try { await onSave(data); } catch { setError('Không lưu được khách hàng. Kiểm tra kết nối rồi thử lại.'); }
  }

  return <Dialog open={open} onOpenChange={v => { if (!saving) onOpenChange(v); }}><DialogContent className="max-h-[90vh] overflow-y-auto">
    <DialogHeader><DialogTitle>{portrait ? 'Chân dung khách' : customer ? 'Sửa khách hàng' : 'Khách hàng mới'}</DialogTitle></DialogHeader>
    <form className="space-y-4" onSubmit={submit}>
      {portrait ? <>
        <Group label="Mục đích"><ChipGroup label="Mục đích" options={PURPOSES} value={form.purpose} onChange={v => set('purpose', v)} /></Group>
        <Group label="Độ tuổi"><ChipGroup label="Độ tuổi" options={AGE_RANGES} value={form.age_range} onChange={v => set('age_range', v)} /></Group>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">Nghề nghiệp<Input maxLength={100} placeholder="Ví dụ: Bác sĩ, chủ cửa hàng" value={form.occupation} onChange={e => set('occupation', e.target.value)} /></label>
          <label className="block text-sm">Gia đình<Input maxLength={200} placeholder="Ví dụ: Vợ chồng, 2 con nhỏ" value={form.family} onChange={e => set('family', e.target.value)} /></label>
        </div>
        <label className="block text-sm">Người quyết định<Input maxLength={200} placeholder="Ví dụ: Chồng quyết, vợ chọn căn" value={form.decision_makers} onChange={e => set('decision_makers', e.target.value)} /></label>
        <Group label="Cách thanh toán"><ChipGroup label="Cách thanh toán" options={PAYMENT_METHODS} value={form.payment_method} onChange={v => set('payment_method', v)} /></Group>
        <Group label="Thời gian cần nhà"><ChipGroup label="Thời gian cần nhà" options={TIMELINES} value={form.timeline} onChange={v => set('timeline', v)} /></Group>
        <label className="block text-sm">Điều kiện cần có<textarea className={field} rows={2} maxLength={1000} placeholder="Ví dụ: 2PN, gần trường quốc tế, view sông" value={form.must_haves} onChange={e => set('must_haves', e.target.value)} /></label>
        <label className="block text-sm">Điều kiện loại trừ<textarea className={field} rows={2} maxLength={1000} placeholder="Ví dụ: Hướng Tây, tầng thấp" value={form.deal_breakers} onChange={e => set('deal_breakers', e.target.value)} /></label>
        <Group label="Kênh liên hệ ưa thích"><ChipGroup label="Kênh liên hệ ưa thích" options={CONTACT_CHANNELS} value={form.contact_channel} onChange={v => set('contact_channel', v)} /></Group>
        <label className="block text-sm">Giờ tiện liên hệ<Input maxLength={100} placeholder="Ví dụ: Sau 19h, cuối tuần" value={form.contact_time} onChange={e => set('contact_time', e.target.value)} /></label>
        <label className="block text-sm">Cách tiếp cận<textarea className={field} rows={3} maxLength={2000} placeholder="Ví dụ: Kỹ tính, cần số liệu rõ ràng; gửi tài liệu trước khi gọi" value={form.approach_notes} onChange={e => set('approach_notes', e.target.value)} /></label>
      </> : <>
        <label className="block text-sm">Họ tên<Input required maxLength={200} value={form.full_name} onChange={e => set('full_name', e.target.value)} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">Số điện thoại<Input type="tel" maxLength={30} value={form.phone} onChange={e => set('phone', e.target.value)} /></label>
          <label className="block text-sm">Email<Input type="email" maxLength={200} value={form.email} onChange={e => set('email', e.target.value)} /></label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Group label="Giới tính"><ChipGroup label="Giới tính" options={GENDERS} value={form.gender} onChange={v => set('gender', v)} /></Group>
          <label className="block text-sm">Ngày sinh<Input type="date" min="1900-01-01" max={localToday()} value={form.birth_date} onChange={e => set('birth_date', e.target.value)} /></label>
        </div>
        <label className="block text-sm">Nơi ở<Input maxLength={300} placeholder="Ví dụ: 45 Nguyễn Thị Thập, Quận 7" value={form.address} onChange={e => set('address', e.target.value)} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">Nhu cầu<select className={field} value={form.need} onChange={e => set('need', e.target.value)}>
            {Object.entries(CUSTOMER_NEEDS).map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select></label>
          <label className="block text-sm">Giai đoạn<select className={field} value={form.stage} onChange={e => set('stage', e.target.value)}>
            {Object.entries(CUSTOMER_STAGES).map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select></label>
        </div>
        <Group label="Mức độ quan tâm"><ChipGroup label="Mức độ quan tâm" options={TEMPERATURES} value={form.temperature} onChange={v => set('temperature', v)} /></Group>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">Loại bất động sản<Input list="property-types" maxLength={100} value={form.property_type} onChange={e => set('property_type', e.target.value)} /></label>
          <label className="block text-sm">Nguồn khách<Input list="customer-sources" maxLength={100} value={form.source} onChange={e => set('source', e.target.value)} /></label>
        </div>
        <datalist id="property-types">{PROPERTY_TYPES.map(v => <option key={v} value={v} />)}</datalist>
        <datalist id="customer-sources">{CUSTOMER_SOURCES.map(v => <option key={v} value={v} />)}</datalist>
        <label className="block text-sm">Khu vực quan tâm<Input maxLength={300} placeholder="Ví dụ: Quận 7, Nhà Bè" value={form.areas} onChange={e => set('areas', e.target.value)} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">Ngân sách từ (triệu đồng)<Input type="number" min="0" step="any" inputMode="decimal" value={form.budget_min} onChange={e => set('budget_min', e.target.value)} /></label>
          <label className="block text-sm">Ngân sách đến (triệu đồng)<Input type="number" min="0" step="any" inputMode="decimal" value={form.budget_max} onChange={e => set('budget_max', e.target.value)} /></label>
        </div>
        {!customer && <label className="block text-sm">Hẹn liên hệ lại<Input type="date" value={form.next_contact_date} onChange={e => set('next_contact_date', e.target.value)} /></label>}
        <label className="block text-sm">Ghi chú<textarea className={field} rows={4} maxLength={5000} value={form.notes} onChange={e => set('notes', e.target.value)} /></label>
      </>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap justify-between gap-2">
        <Button disabled={saving || !form.full_name.trim()}>{saving ? 'Đang lưu…' : portrait ? 'Lưu chân dung' : 'Lưu khách hàng'}</Button>
        {onDelete && !portrait && <Button type="button" variant="ghost" disabled={saving} onClick={async () => {
          if (!window.confirm('Xóa khách hàng này? Toàn bộ lịch sử tương tác, danh mục BĐS và tài liệu sẽ bị xóa; lịch hẹn và công việc giữ lại nhưng bỏ liên kết khách.')) return;
          try { await onDelete(); } catch (e) { setError(e?.message?.includes('cần kết nối') ? e.message : 'Không xóa được khách hàng.'); }
        }}>Xóa khách</Button>}
      </div>
    </form>
  </DialogContent></Dialog>;
}

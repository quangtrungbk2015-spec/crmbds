import { Button } from '@/components/ui/button';
import {
  AGE_RANGES, CONTACT_CHANNELS, PAYMENT_METHODS, PURPOSES, TEMPERATURES, TIMELINES, portraitCompleteness,
} from '@/lib/customers';

// Enumerated fields show their label; free-text fields show the stored text.
const LABELED = [
  { key: 'purpose', label: 'Mục đích', map: PURPOSES }, { key: 'age_range', label: 'Độ tuổi', map: AGE_RANGES },
  { key: 'occupation', label: 'Nghề nghiệp' }, { key: 'family', label: 'Gia đình' }, { key: 'decision_makers', label: 'Người quyết định' },
  { key: 'payment_method', label: 'Thanh toán', map: PAYMENT_METHODS }, { key: 'timeline', label: 'Thời gian cần', map: TIMELINES },
  { key: 'must_haves', label: 'Cần có' }, { key: 'deal_breakers', label: 'Loại trừ' },
  { key: 'contact_channel', label: 'Kênh ưa thích', map: CONTACT_CHANNELS }, { key: 'contact_time', label: 'Giờ tiện liên hệ' },
];

export default function PortraitCard({ customer, owned = false, onEdit }) {
  const { filled, total, missing } = portraitCompleteness(customer);
  const rows = LABELED.map(({ key, label, map }) => [label, map ? map[customer[key]] : customer[key]]).filter(([, v]) => v);
  const temperature = TEMPERATURES[customer.temperature];
  return <section className="surface-card space-y-3 p-5" aria-label="Chân dung khách">
    <div className="flex items-baseline justify-between gap-3"><h2 className="text-[1.05rem] font-medium">Chân dung khách</h2>
      <span className="text-xs text-muted-foreground">{filled}/{total}</span></div>
    <div className="h-1 rounded bg-secondary" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={filled} aria-label="Mức hoàn thiện chân dung">
      <div className="h-1 rounded bg-primary" style={{ width: `${(filled / total) * 100}%` }} /></div>
    {customer.approach_notes && <p className="whitespace-pre-wrap rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm"><span className="mb-1 block text-xs font-medium text-primary">Cách tiếp cận</span>{customer.approach_notes}</p>}
    {(rows.length || temperature) ? <dl className="grid grid-cols-[7.5rem_1fr] gap-x-3 gap-y-2 text-sm">
      {temperature && <><dt className="text-muted-foreground">Mức quan tâm</dt><dd>{temperature}</dd></>}
      {rows.map(([label, value]) => <div key={label} className="contents"><dt className="text-muted-foreground">{label}</dt><dd className="whitespace-pre-wrap">{value}</dd></div>)}
    </dl> : !customer.approach_notes && <p className="text-sm text-muted-foreground">Chưa có thông tin chân dung.</p>}
    {!!missing.length && <p className="text-xs text-muted-foreground">Còn thiếu: {missing.join(', ')}</p>}
    {owned && <Button variant="outline" size="sm" onClick={onEdit}>{filled ? 'Bổ sung chân dung' : 'Nhập chân dung'}</Button>}
  </section>;
}

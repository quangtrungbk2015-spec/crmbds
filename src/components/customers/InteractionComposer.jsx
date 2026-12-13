import { useRef, useState } from 'react';
import { Phone, MessageCircle, Handshake, Home, FileText, StickyNote } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import ChipGroup from '@/components/customers/ChipGroup';
import { useInteractionMutations } from '@/hooks/useCustomers';
import { INTERACTION_KINDS, INTERACTION_OUTCOMES, SUMMARY_PLACEHOLDER, validateInteraction } from '@/lib/customer-interactions';
import { followUpPresets, localToday } from '@/lib/customers';

const ICONS = { goi_dien: Phone, zalo: MessageCircle, gap_mat: Handshake, dan_xem: Home, gui_tai_lieu: FileText, ghi_chu: StickyNote };
const field = 'mt-1 w-full rounded-lg border bg-background p-2 text-base sm:text-sm';
const pad = n => String(n).padStart(2, '0');
const toLocalInput = iso => { const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };

// One textarea and one tap to log a contact; edits an existing interaction when `interaction` is passed.
export default function InteractionComposer({ customer, kind, onKindChange, inputRef = undefined, defaultSummary = '', interaction = null, onSaved = undefined, onCancel = undefined }) {
  const { save } = useInteractionMutations(customer.id);
  const ownRef = useRef(null);
  const ref = inputRef || ownRef;
  const editing = !!interaction;
  const [summary, setSummary] = useState(interaction?.summary || defaultSummary);
  const [outcome, setOutcome] = useState(interaction?.outcome || '');
  const [follow, setFollow] = useState(interaction?.next_contact_date || '');
  const [pickDate, setPickDate] = useState(false);
  const [details, setDetails] = useState(editing);
  const [occurredAt, setOccurredAt] = useState(interaction ? toLocalInput(interaction.occurred_at) : '');
  const [propertyRef, setPropertyRef] = useState(interaction?.property_ref || '');
  const [nextStep, setNextStep] = useState(interaction?.next_step || '');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');

  const presets = followUpPresets(localToday());
  const options = { ...Object.fromEntries(presets.map(p => [p.date, p.label])), custom: 'Chọn ngày' };
  const followValue = pickDate || (follow && !presets.some(p => p.date === follow)) ? 'custom' : follow;
  function chooseFollow(v) {
    if (v === 'custom') { setPickDate(true); return; }
    setPickDate(false); setFollow(v);
  }

  async function submit(e) {
    e.preventDefault(); setError(''); setSaved('');
    const data = {
      kind, summary: summary.trim(), outcome, property_ref: propertyRef.trim(), next_step: nextStep.trim(), next_contact_date: follow,
      occurred_at: occurredAt ? new Date(occurredAt).toISOString() : new Date().toISOString(),
    };
    const invalid = validateInteraction(data, Date.now());
    if (invalid) return setError(invalid);
    try {
      const row = await save.mutateAsync({ id: interaction?.id, data });
      if (!editing) {
        setSummary(''); setOutcome(''); setFollow(''); setPickDate(false); setDetails(false); setOccurredAt(''); setPropertyRef(''); setNextStep('');
        setSaved('Đã lưu tương tác'); ref.current?.focus();
      }
      onSaved?.(row);
    } catch { setError('Không lưu được tương tác. Kiểm tra kết nối rồi thử lại.'); }
  }

  return <form className="space-y-3" onSubmit={submit}>
    {!editing && <h2 className="text-[1.05rem] font-medium">Ghi tương tác</h2>}
    <ChipGroup label="Loại tương tác" options={INTERACTION_KINDS} icons={ICONS} value={kind} allowEmpty={false} onChange={onKindChange} />
    <textarea ref={ref} aria-label="Nội dung tương tác" rows={3} maxLength={2000} className={field} placeholder={SUMMARY_PLACEHOLDER[kind]}
      value={summary} onChange={e => setSummary(e.target.value)} />
    <div className="space-y-1.5"><p className="text-xs text-muted-foreground">Kết quả</p>
      <ChipGroup label="Kết quả" options={INTERACTION_OUTCOMES} value={outcome} onChange={setOutcome} /></div>
    <div className="space-y-1.5"><p className="text-xs text-muted-foreground">Hẹn liên hệ lại</p>
      <ChipGroup label="Hẹn liên hệ lại" options={options} value={followValue} onChange={chooseFollow} />
      {(pickDate || (follow && followValue === 'custom')) && <Input type="date" aria-label="Ngày hẹn liên hệ lại" className="max-w-[12rem]" value={follow} onChange={e => setFollow(e.target.value)} />}
      {follow && <p className="flex items-center gap-2 text-xs text-muted-foreground">Hẹn ngày {follow.split('-').reverse().join('/')}
        <button type="button" className="text-primary hover:underline" onClick={() => { setFollow(''); setPickDate(false); }}>Không hẹn</button></p>}
    </div>
    <button type="button" className="text-xs text-primary hover:underline" aria-expanded={details} onClick={() => setDetails(v => !v)}>{details ? 'Ẩn chi tiết' : 'Thêm chi tiết'}</button>
    {(details || kind === 'dan_xem') && <div className="grid gap-3 sm:grid-cols-2">
      {details && <label className="block text-sm">Thời điểm<Input type="datetime-local" value={occurredAt} onChange={e => setOccurredAt(e.target.value)} /></label>}
      <label className="block text-sm">Căn đã xem / quan tâm<Input maxLength={300} placeholder="Ví dụ: Căn 2PN Sunrise City, tầng 12" value={propertyRef} onChange={e => setPropertyRef(e.target.value)} /></label>
      {details && <label className="block text-sm sm:col-span-2">Bước tiếp theo<Input maxLength={300} placeholder="Ví dụ: Gửi thêm 2 căn tầng cao" value={nextStep} onChange={e => setNextStep(e.target.value)} /></label>}
    </div>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <p role="status" aria-live="polite" className="text-sm text-primary">{saved}</p>
    <div className="flex flex-wrap gap-2">
      <Button className="w-full sm:w-auto" disabled={save.isPending || !summary.trim()}>{save.isPending ? 'Đang lưu…' : 'Lưu tương tác'}</Button>
      {onCancel && <Button type="button" variant="outline" className="w-full sm:w-auto" disabled={save.isPending} onClick={onCancel}>Hủy</Button>}
    </div>
  </form>;
}

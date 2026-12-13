import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { daysBetween, followUpPresets, followUpState, formatDate, lastContactLabel } from '@/lib/customers';

// onChange(date | null) saves the follow-up date; only the owner gets the controls.
export default function FollowUpControl({ customer, owned = false, today, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const state = followUpState(customer, today);
  const date = customer.next_contact_date;
  const text = !date ? 'Chưa hẹn liên hệ lại' : state === 'overdue' ? `Quá hạn ${daysBetween(date, today)} ngày (hẹn ${formatDate(date)})`
    : state === 'today' ? 'Hẹn liên hệ hôm nay' : `Hẹn liên hệ ${formatDate(date)}`;
  async function change(value) {
    setBusy(true); setError('');
    try { await onChange(value); } catch { setError('Không cập nhật được ngày hẹn. Thử lại sau.'); }
    finally { setBusy(false); }
  }
  return <div className="space-y-2 text-sm">
    <p className="text-muted-foreground">Liên hệ gần nhất: <span className="text-foreground">{lastContactLabel(customer, today)}</span></p>
    <p className={cn(state === 'overdue' ? 'text-destructive' : state === 'today' ? 'text-primary' : 'text-muted-foreground')}>{text}</p>
    {owned && <div className="flex flex-wrap items-center gap-1.5">
      {followUpPresets(today).map(p => <button key={p.date} type="button" disabled={busy} onClick={() => change(p.date)}
        className={cn('rounded-full border px-3 py-1.5 text-xs transition-colors', date === p.date ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:text-foreground')}>{p.label}</button>)}
      <Input type="date" aria-label="Chọn ngày hẹn liên hệ lại" className="h-8 w-auto text-xs" disabled={busy} value={date || ''} onChange={e => e.target.value && change(e.target.value)} />
      {date && <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => change(null)}>Bỏ hẹn</Button>}
    </div>}
    {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
  </div>;
}

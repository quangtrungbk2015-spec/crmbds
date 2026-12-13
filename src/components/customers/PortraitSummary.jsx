import { useState } from 'react';
import { Copy, Share2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { describePortrait } from '@/lib/customer-profile';

// Builds a ready-to-paste portrait from everything recorded about the customer.
export default function PortraitSummary({ customer, interactions = [], properties = [], today }) {
  const [mode, setMode] = useState('full');
  const short = mode === 'short';
  const [status, setStatus] = useState('');
  const text = describePortrait(customer, { interactions, properties, today, short });
  const flash = message => { setStatus(message); setTimeout(() => setStatus(''), 2500); };
  async function copy() {
    try { await navigator.clipboard.writeText(text); flash('Đã chép bản mô tả'); } catch { flash('Không chép được; hãy bôi đen và chép thủ công.'); }
  }
  async function share() {
    try { await navigator.share({ title: customer.full_name, text }); } catch (e) { if (e?.name !== 'AbortError') copy(); }
  }
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  return <section className="surface-card space-y-3 p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 text-[1.05rem] font-medium"><Sparkles className="h-4 w-4 text-primary" />Bản mô tả chân dung</h2>
      <div role="radiogroup" aria-label="Độ dài" className="flex gap-1 text-xs">
        {[['full', 'Đầy đủ'], ['short', 'Ngắn gọn']].map(([value, label]) => <button key={value} type="button" role="radio" aria-checked={mode === value}
          onClick={() => setMode(value)} className={cn('rounded-full border px-3 py-1', mode === value ? 'border-primary bg-primary/10 text-primary' : 'text-muted-foreground')}>{label}</button>)}
      </div>
    </div>
    <p className="whitespace-pre-line rounded-xl bg-secondary/50 p-4 text-sm leading-relaxed">{text}</p>
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm" variant="outline" className="gap-1.5" onClick={copy}><Copy className="h-3.5 w-3.5" />Chép</Button>
      {canShare && <Button size="sm" variant="outline" className="gap-1.5" onClick={share}><Share2 className="h-3.5 w-3.5" />Chia sẻ</Button>}
      <span aria-live="polite" className="text-xs text-muted-foreground">{status}</span>
    </div>
    <p className="text-xs text-muted-foreground">Tự ghép từ chân dung, nhu cầu, căn đã xem và BĐS đang sở hữu. Bổ sung thông tin để bản mô tả đầy đủ hơn.</p>
  </section>;
}

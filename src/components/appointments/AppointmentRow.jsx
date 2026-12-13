import { useState } from 'react';
import { Bell, Check, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatTimeRange } from '@/lib/format';

export default function AppointmentRow({ item, onToggle, onEdit, customerName = '' }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <div className="group flex items-start gap-3 border-b border-border/60 px-1 py-3.5 last:border-0">
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true); setError('');
          try { await onToggle(item); } catch { setError('Không cập nhật được trạng thái. Hãy thử lại.'); }
          finally { setBusy(false); }
        }}
        aria-label={item.is_completed ? 'Bỏ đánh dấu hoàn thành' : 'Đánh dấu hoàn thành'}
        className={cn(
          'mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border transition-colors',
          item.is_completed
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-border hover:border-primary/60'
        )}
      >
        {item.is_completed && <Check className="h-3 w-3" strokeWidth={3} />}
      </button>

      <button type="button" onClick={() => onEdit(item)} className="min-w-0 flex-1 text-left">
        {item.assignee_name && <p className="mb-1 text-xs text-muted-foreground">Phụ trách: {item.assignee_name}</p>}
        {customerName && <p className="mb-1 text-xs text-muted-foreground">Khách: {customerName}</p>}
        {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-display text-[0.88rem] tabular-nums text-primary/90">
            {item.kind === 'task' ? 'Hạn công việc' : formatTimeRange(item.start_time, item.end_time)}
          </span>
          <p className={cn('text-[0.92rem] font-medium', item.is_completed && 'text-muted-foreground line-through')}>
            {item.title}
          </p>
        </div>
        {(item.location || item.notes) && (
          <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[0.78rem] text-muted-foreground">
            {item.location && (
              <span className="flex items-center gap-1">
                <MapPin className="h-3 w-3" strokeWidth={1.9} />
                {item.location}
              </span>
            )}
            {item.location && item.notes && <span className="opacity-50">·</span>}
            {item.notes && <span className="line-clamp-2-soft">{item.notes}</span>}
          </p>
        )}
      </button>

      {item.kind !== 'task' && <span className="mt-0.5 flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[0.62rem] text-muted-foreground">
        <Bell className="h-2.5 w-2.5" strokeWidth={2} />
        {item.remind_minutes ? `${item.remind_minutes}p` : 'đúng giờ'}
      </span>}
    </div>
  );
}

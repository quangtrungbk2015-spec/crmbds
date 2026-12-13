import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatTimeRange } from '@/lib/format';

function statusOf(item, now) {
  if (item.is_completed) return { label: 'Đã xong', tone: 'done' };
  const start = item.start_time ? new Date(item.start_time) : null;
  const end = item.end_time ? new Date(item.end_time) : start;
  if (start && end && now >= start && now <= end) return { label: 'Đang diễn ra', tone: 'live' };
  if (start && now > end) return { label: 'Đã qua', tone: 'past' };
  return { label: 'Sắp tới', tone: 'soon' };
}

const TONES = {
  done: 'bg-secondary text-muted-foreground',
  live: 'bg-primary/12 text-primary',
  past: 'bg-secondary text-muted-foreground',
  soon: 'bg-[hsl(152_20%_40%/0.12)] text-[hsl(152_25%_30%)]',
};

export default function AgendaList({ appointments = [], now = new Date(), customerNames = undefined }) {
  if (!appointments.length) {
    return (
      <div className="rounded-xl border border-dashed border-border px-5 py-10 text-center">
        <p className="font-display text-[0.98rem]">Hôm nay chưa có hẹn nào</p>
        <p className="mt-1 text-[0.8rem] text-muted-foreground">
          Một ngày trống — hoặc bạn quên ghi lại điều gì đó.
        </p>
      </div>
    );
  }

  return (
    <ul className="space-y-1">
      {appointments.map((item, index) => {
        const status = statusOf(item, now);
        return (
          <li key={item.id || index} className="group flex gap-4">
            <div className="w-12 shrink-0 pt-0.5 text-right">
              <p className="font-display text-[0.92rem] tabular-nums">
                {formatTimeRange(item.start_time, item.end_time)}
              </p>
            </div>
            <div className="relative flex w-4 shrink-0 justify-center">
              <span
                className={cn(
                  'mt-1.5 h-2 w-2 rounded-full ring-4 ring-card',
                  status.tone === 'live' ? 'bg-primary' : 'bg-border'
                )}
              />
              {index < appointments.length - 1 && (
                <span className="absolute top-4 h-[calc(100%-0.5rem)] w-px bg-border/80" />
              )}
            </div>
            <div
              className={cn(
                'flex flex-1 flex-wrap items-start justify-between gap-2 pb-5',
                item.is_completed && 'opacity-60'
              )}
            >
              <div className="min-w-0">
                <p className={cn('text-[0.92rem] font-medium', item.is_completed && 'line-through')}>
                  {item.title}
                </p>
                {customerNames?.get(item.customer_id) && (
                  <p className="mt-0.5 text-[0.78rem] text-muted-foreground">
                    Khách:{' '}
                    <Link to={`/khach-hang/${item.customer_id}`} className="text-primary hover:underline">{customerNames.get(item.customer_id)}</Link>
                  </p>
                )}
                {(item.location || item.notes) && (
                  <p className="mt-0.5 text-[0.78rem] leading-relaxed text-muted-foreground">
                    {[item.location, item.notes].filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>
              <span
                className={cn(
                  'flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.65rem]',
                  TONES[status.tone]
                )}
              >
                {status.tone === 'done' && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                {status.label}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

import { Link } from 'react-router-dom';
import { CalendarClock, Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CUSTOMER_NEEDS, CUSTOMER_STAGES, TEMPERATURES, daysBetween, followUpState, formatBudget, formatDate, isStale, lastContactLabel } from '@/lib/customers';
import CustomerQuickActions from '@/components/customers/CustomerQuickActions';

const DOT = { nong: 'bg-destructive', am: 'bg-[hsl(var(--chart-3))]', lanh: 'bg-[hsl(var(--chart-5))]' };

function FollowBadge({ customer, today }) {
  const state = followUpState(customer, today);
  if (!state) return null;
  const text = state === 'overdue' ? `Quá hạn ${daysBetween(customer.next_contact_date, today)} ngày` : state === 'today' ? 'Liên hệ hôm nay' : `Hẹn ${formatDate(customer.next_contact_date)}`;
  return <span className={cn('inline-flex items-center gap-1 text-xs', state === 'overdue' ? 'text-destructive' : state === 'today' ? 'text-primary' : 'text-muted-foreground')}>
    <CalendarClock className="h-3.5 w-3.5" />{text}</span>;
}

export default function CustomerCard({ customer: c, today, owned = false, compact = false }) {
  const summary = [CUSTOMER_NEEDS[c.need], c.property_type, c.areas].filter(Boolean).join(' · ');
  return <article className={cn('surface-card relative space-y-2.5 transition-shadow hover:shadow-md', compact ? 'p-3' : 'p-4 sm:p-5')}>
    <div className="flex items-start justify-between gap-2">
      <h2 className="flex min-w-0 items-center gap-2 text-base font-medium">
        {c.temperature && <><span aria-hidden="true" className={cn('h-2 w-2 shrink-0 rounded-full', DOT[c.temperature])} /><span className="sr-only">Khách {TEMPERATURES[c.temperature].toLowerCase()}</span></>}
        <Link to={`/khach-hang/${c.id}`} className="truncate after:absolute after:inset-0 hover:underline">{c.full_name}</Link>
      </h2>
      {!compact && <span className="shrink-0 rounded-full bg-secondary px-2.5 py-1 text-xs">{CUSTOMER_STAGES[c.stage]}</span>}
    </div>
    {summary && <p className="truncate text-xs text-muted-foreground">{summary}</p>}
    {formatBudget(c) && <p className="flex items-center gap-1.5 text-sm"><Wallet className="h-3.5 w-3.5 text-muted-foreground" />{formatBudget(c)}</p>}
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className={cn('text-xs', isStale(c, today) ? 'text-destructive' : 'text-muted-foreground')}>{lastContactLabel(c, today)}</span>
      <FollowBadge customer={c} today={today} />
    </div>
    {!owned && <p className="truncate text-xs text-muted-foreground">Của: {c.created_by || 'không rõ'}</p>}
    {!compact && owned && <div className="relative z-10 flex flex-wrap items-center gap-2 pt-1">
      <CustomerQuickActions customer={c} />
      <Link to={`/khach-hang/${c.id}?ghi=1`} className="inline-flex h-8 items-center rounded-md px-2.5 text-xs text-primary hover:bg-accent">Ghi tương tác</Link>
    </div>}
  </article>;
}

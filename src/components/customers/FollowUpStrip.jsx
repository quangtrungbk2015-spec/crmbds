import { Link } from 'react-router-dom';
import { daysBetween, followUpState, lastContactLabel } from '@/lib/customers';
import CustomerQuickActions from '@/components/customers/CustomerQuickActions';

// The creator's own customers whose follow-up is due, overdue first.
export default function FollowUpStrip({ customers, today }) {
  const due = customers.filter(c => ['overdue', 'today'].includes(followUpState(c, today)))
    .sort((a, b) => String(a.next_contact_date).localeCompare(String(b.next_contact_date)) || a.full_name.localeCompare(b.full_name, 'vi'));
  if (!due.length) return <p className="surface-quiet px-4 py-3 text-sm text-muted-foreground">Hôm nay không có khách cần liên hệ.</p>;
  return <div className="no-scrollbar -mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-1 sm:mx-0 sm:px-0">
    {due.map(c => {
      const overdue = followUpState(c, today) === 'overdue';
      return <article key={c.id} className="surface-card w-64 shrink-0 snap-start space-y-2 p-4">
        <Link to={`/khach-hang/${c.id}`} className="block truncate font-medium hover:underline">{c.full_name}</Link>
        <p className={overdue ? 'text-xs text-destructive' : 'text-xs text-primary'}>{overdue ? `Quá hạn ${daysBetween(c.next_contact_date, today)} ngày` : 'Hôm nay'}</p>
        <p className="text-xs text-muted-foreground">Liên hệ gần nhất: {lastContactLabel(c, today)}</p>
        <CustomerQuickActions customer={c} />
        <Link to={`/khach-hang/${c.id}?ghi=goi_dien`} className="inline-flex h-8 items-center rounded-md px-1 text-xs text-primary hover:underline">Ghi lại</Link>
      </article>;
    })}
  </div>;
}

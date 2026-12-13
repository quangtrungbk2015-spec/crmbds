import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Cake, Check } from 'lucide-react';
import CustomerQuickActions from '@/components/customers/CustomerQuickActions';
import { useCustomersQuery } from '@/hooks/useCustomers';
import { localToday } from '@/lib/customers';
import { addDaysYmd, birthdaysBetween } from '@/lib/customer-profile';

const label = (date, today) => {
  if (date === today) return 'Hôm nay';
  if (date === addDaysYmd(today, 1)) return 'Ngày mai';
  return new Date(`${date}T12:00:00`).toLocaleDateString('vi-VN', { weekday: 'short', day: 'numeric', month: 'numeric' });
};

// Own customers' birthdays in the next `days` days, with shortcuts to send wishes and log them.
export default function BirthdayCard({ days = 7, className = '' }) {
  const { ownCustomers } = useCustomersQuery();
  const navigate = useNavigate();
  const today = localToday();
  const list = useMemo(() => birthdaysBetween(ownCustomers, today, addDaysYmd(today, days)), [ownCustomers, today, days]);
  if (!list.length) return null;
  return <section className={`surface-card p-5 ${className}`} aria-label="Sinh nhật khách sắp tới">
    <h2 className="flex items-center gap-2 text-[1.05rem] font-medium"><Cake className="h-4 w-4 text-primary" strokeWidth={1.9} />Sinh nhật khách</h2>
    <ul className="mt-3 divide-y divide-border/70">{list.map(({ customer: c, date, age }) => {
      const wished = date <= today && (c.last_contact_date || '') >= date;
      return <li key={`${c.id}-${date}`} className="space-y-2 py-3 first:pt-0 last:pb-0">
        <div className="flex items-baseline justify-between gap-3">
          <Link to={`/khach-hang/${c.id}`} className="min-w-0 truncate text-sm font-medium hover:underline">{c.full_name}</Link>
          <span className={`shrink-0 text-xs ${date === today ? 'font-medium text-primary' : 'text-muted-foreground'}`}>{label(date, today)} · {age} tuổi</span>
        </div>
        {wished ? <p className="flex items-center gap-1 text-xs text-muted-foreground"><Check className="h-3.5 w-3.5 text-primary" />Đã liên hệ hôm nay</p>
          : <div className="flex flex-wrap items-center gap-1.5">
            <CustomerQuickActions customer={c} onAction={kind => navigate(`/khach-hang/${c.id}?ghi=${kind}&dip=sinh-nhat`)} />
            <Link to={`/khach-hang/${c.id}?ghi=zalo&dip=sinh-nhat`} className="px-1 text-xs text-primary hover:underline">Ghi lời chúc</Link>
          </div>}
      </li>;
    })}</ul>
    <p className="mt-3 text-xs text-muted-foreground">Bấm Gọi hoặc Zalo để mở sẵn ô ghi lại lời chúc vào lịch sử tương tác.</p>
  </section>;
}

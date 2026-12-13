import { cn } from '@/lib/utils';
import { INTERACTION_OUTCOMES, viewedProperties } from '@/lib/customer-interactions';
import { formatDate } from '@/lib/customers';

const TONE = { tich_cuc: 'bg-primary/10 text-primary', tieu_cuc: 'bg-destructive/10 text-destructive' };

export default function ViewedPropertiesCard({ interactions = [] }) {
  const list = viewedProperties(interactions);
  if (!list.length) return null;
  return <section className="surface-card space-y-3 p-5" aria-label="Căn đã xem">
    <h2 className="text-[1.05rem] font-medium">Căn đã xem</h2>
    <ul className="space-y-2 text-sm">{list.map(p => <li key={p.property_ref} className="flex flex-wrap items-center justify-between gap-2">
      <span>{p.property_ref}<span className="ml-2 text-xs text-muted-foreground">{formatDate(p.date)}</span></span>
      {p.outcome && <span className={cn('rounded-full px-2 py-0.5 text-xs', TONE[p.outcome] || 'bg-secondary text-muted-foreground')}>{INTERACTION_OUTCOMES[p.outcome]}</span>}
    </li>)}</ul>
  </section>;
}

import { CUSTOMER_STAGES } from '@/lib/customers';
import CustomerCard from '@/components/customers/CustomerCard';

// One column per stage; scrolls horizontally on narrow screens.
export default function CustomerPipeline({ customers, today, userId }) {
  return <div className="no-scrollbar -mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-2 sm:mx-0 sm:px-0">
    {Object.entries(CUSTOMER_STAGES).map(([stage, label]) => {
      const list = customers.filter(c => c.stage === stage);
      return <section key={stage} aria-label={label} className="surface-quiet w-72 shrink-0 snap-start space-y-3 p-3">
        <h2 className="flex items-center justify-between text-sm font-medium">{label}<span className="rounded-full bg-card px-2 py-0.5 text-xs text-muted-foreground">{list.length}</span></h2>
        {list.length ? list.map(c => <CustomerCard key={c.id} customer={c} today={today} owned={c.created_by_id === userId} compact />) :
          <p className="py-4 text-center text-xs text-muted-foreground">Chưa có khách</p>}
      </section>;
    })}
  </div>;
}

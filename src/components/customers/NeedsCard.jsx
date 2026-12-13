import { Button } from '@/components/ui/button';
import { CUSTOMER_NEEDS, formatBudget, formatDate } from '@/lib/customers';

export default function NeedsCard({ customer, owned = false, onEdit = undefined }) {
  const rows = [
    ['Nhu cầu', CUSTOMER_NEEDS[customer.need]], ['Loại bất động sản', customer.property_type], ['Khu vực', customer.areas], ['Ngân sách', formatBudget(customer)],
    ['Nguồn', customer.source], ['Ngày thêm', formatDate((customer.created_date || '').slice(0, 10))],
  ].filter(([, v]) => v);
  return <section className="surface-card space-y-3 p-5" aria-label="Nhu cầu">
    <div className="flex items-center justify-between gap-3"><h2 className="text-[1.05rem] font-medium">Nhu cầu</h2>
      {owned && onEdit && <Button variant="ghost" size="sm" onClick={onEdit}>Sửa</Button>}</div>
    <dl className="grid grid-cols-[7.5rem_1fr] gap-x-3 gap-y-2 text-sm">
      {rows.map(([label, value]) => <div key={label} className="contents"><dt className="text-muted-foreground">{label}</dt><dd>{value}</dd></div>)}
    </dl>
    {customer.notes && <p className="whitespace-pre-wrap rounded-lg bg-secondary/50 p-3 text-sm">{customer.notes}</p>}
  </section>;
}

import { useId } from 'react';
import { useCustomersQuery } from '@/hooks/useCustomers';

export default function CustomerSelect({ value, onChange }) {
  const id = useId();
  const { ownCustomers, isPending, error } = useCustomersQuery();
  return <div className="space-y-2">
    <label htmlFor={id} className="text-sm">Khách hàng</label>
    <select id={id} className="w-full rounded-lg border bg-background p-2 text-sm" value={value || ''}
      disabled={isPending || !!error} onChange={e => onChange(e.target.value)}>
      <option value="">Không gắn khách</option>
      {value && !ownCustomers.some(c => c.id === value) && <option value={value}>Khách đã gắn (không còn trong danh sách)</option>}
      {ownCustomers.map(c => <option key={c.id} value={c.id}>{c.full_name}{c.phone ? ` · ${c.phone}` : ''}</option>)}
    </select>
    {error && <p role="alert" className="text-sm text-destructive">Không tải được danh sách khách hàng.</p>}
  </div>;
}

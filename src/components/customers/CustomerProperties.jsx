import { useState } from 'react';
import { Building2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import ChipGroup from '@/components/customers/ChipGroup';
import { useCustomerProperties } from '@/hooks/useCustomers';
import { PROPERTY_TYPES } from '@/lib/customers';
import { PROPERTY_RELATIONS, blankProperty, propertySummary, validatePropertyForm } from '@/lib/customer-profile';

const field = 'mt-1 w-full rounded-lg border bg-background p-2 text-base sm:text-sm';
const toForm = p => ({ ...blankProperty(), ...Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v ?? ''])),
  price: p.price === null || p.price === undefined || p.price === '' ? '' : String(Number(p.price) / 1_000_000) });

export default function CustomerProperties({ customerId, owned = false }) {
  const { properties, isPending, error: loadError, save, remove } = useCustomerProperties(customerId);
  const [editing, setEditing] = useState(null); // null = closed, {} = new, row = edit
  const [form, setForm] = useState(blankProperty());
  const [error, setError] = useState('');
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const open = row => { setEditing(row || {}); setForm(row ? toForm(row) : blankProperty()); setError(''); };

  async function submit(e) {
    e.preventDefault(); setError('');
    const { error: invalid, data } = validatePropertyForm(form);
    if (invalid) return setError(invalid);
    try { await save.mutateAsync({ id: editing?.id, data }); setEditing(null); } catch { setError('Không lưu được bất động sản. Kiểm tra kết nối rồi thử lại.'); }
  }
  async function del() {
    if (!window.confirm('Xóa bất động sản này khỏi danh mục của khách?')) return;
    try { await remove.mutateAsync(editing.id); setEditing(null); } catch { setError('Không xóa được.'); }
  }

  const groups = Object.entries(PROPERTY_RELATIONS).map(([key, label]) => [key, label, properties.filter(p => p.relation === key)]).filter(([, , list]) => list.length);
  return <section className="surface-card space-y-4 p-5">
    <div className="flex items-center justify-between gap-3"><h2 className="text-[1.05rem] font-medium">Danh mục bất động sản</h2>
      {owned && <Button size="sm" className="gap-1.5" onClick={() => open(null)}><Plus className="h-4 w-4" />Thêm BĐS</Button>}</div>
    {isPending ? <p className="text-sm">Đang tải…</p> : loadError ? <p role="alert" className="text-sm text-destructive">Không tải được danh mục bất động sản.</p> :
      !groups.length ? <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
        Chưa có bất động sản nào. Lưu căn khách đang quan tâm, đang sở hữu hoặc ký gửi để tư vấn và khớp nguồn hàng nhanh hơn.</p> :
      groups.map(([key, label, list]) => <div key={key} className="space-y-2">
        <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label} · {list.length}</h3>
        <ul className="space-y-2">{list.map(p => <li key={p.id}>
          <button type="button" disabled={!owned} onClick={() => open(p)} className="flex w-full gap-3 rounded-xl border border-border/70 p-3 text-left enabled:hover:border-primary/40">
            <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={1.8} />
            <span className="min-w-0"><span className="block text-sm font-medium">{p.title}</span>
              {(p.project || p.address) && <span className="block text-xs text-muted-foreground">{[p.project, p.address].filter(Boolean).join(' · ')}</span>}
              {propertySummary(p) && <span className="block text-xs">{propertySummary(p)}</span>}
              {p.notes && <span className="mt-1 block whitespace-pre-wrap text-xs text-muted-foreground">{p.notes}</span>}</span>
          </button></li>)}</ul>
      </div>)}

    <Dialog open={!!editing} onOpenChange={v => { if (!v && !save.isPending) setEditing(null); }}><DialogContent className="max-h-[90vh] overflow-y-auto">
      <DialogHeader><DialogTitle>{editing?.id ? 'Sửa bất động sản' : 'Thêm bất động sản'}</DialogTitle></DialogHeader>
      <form className="space-y-4" onSubmit={submit}>
        <div className="space-y-1.5"><p className="text-sm">Quan hệ với khách</p>
          <ChipGroup label="Quan hệ với khách" options={PROPERTY_RELATIONS} value={form.relation} allowEmpty={false} onChange={v => set('relation', v)} /></div>
        <label className="block text-sm">Tên / mô tả ngắn<Input required maxLength={200} placeholder="Ví dụ: Căn 2PN tầng 15 view sông" value={form.title} onChange={e => set('title', e.target.value)} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">Loại<Input list="customer-property-types" maxLength={100} value={form.property_type} onChange={e => set('property_type', e.target.value)} /></label>
          <label className="block text-sm">Dự án<Input maxLength={200} value={form.project} onChange={e => set('project', e.target.value)} /></label>
        </div>
        <datalist id="customer-property-types">{PROPERTY_TYPES.map(v => <option key={v} value={v} />)}</datalist>
        <label className="block text-sm">Địa chỉ<Input maxLength={300} value={form.address} onChange={e => set('address', e.target.value)} /></label>
        <div className="grid grid-cols-3 gap-3">
          <label className="block text-sm">Diện tích (m²)<Input type="number" min="0" step="any" inputMode="decimal" value={form.area_m2} onChange={e => set('area_m2', e.target.value)} /></label>
          <label className="block text-sm">Phòng ngủ<Input type="number" min="0" max="50" step="1" inputMode="numeric" value={form.bedrooms} onChange={e => set('bedrooms', e.target.value)} /></label>
          <label className="block text-sm">Giá (triệu)<Input type="number" min="0" step="any" inputMode="decimal" value={form.price} onChange={e => set('price', e.target.value)} /></label>
        </div>
        <label className="block text-sm">Pháp lý<Input maxLength={100} placeholder="Ví dụ: Sổ hồng, HĐMB" value={form.legal_status} onChange={e => set('legal_status', e.target.value)} /></label>
        <label className="block text-sm">Ghi chú<textarea className={field} rows={3} maxLength={1000} value={form.notes} onChange={e => set('notes', e.target.value)} /></label>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex flex-wrap justify-between gap-2">
          <Button disabled={save.isPending || !form.title.trim()}>{save.isPending ? 'Đang lưu…' : 'Lưu'}</Button>
          {editing?.id && <Button type="button" variant="ghost" disabled={remove.isPending} onClick={del}>Xóa</Button>}
        </div>
      </form>
    </DialogContent></Dialog>
  </section>;
}

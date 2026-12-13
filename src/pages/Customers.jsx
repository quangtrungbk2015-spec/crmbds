import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ShieldCheck, List, Columns3, Users } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { useCustomers, useIsAdmin } from '@/hooks/useCustomers';
import {
  CUSTOMER_STAGES, CUSTOMER_NEEDS, CUSTOMER_SORTS, TEMPERATURES, CLOSED_STAGES, followUpState, isStale, localToday, matchesCustomer, sortCustomers,
} from '@/lib/customers';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import CustomerCard from '@/components/customers/CustomerCard';
import CustomerForm from '@/components/customers/CustomerForm';
import CustomerPipeline from '@/components/customers/CustomerPipeline';
import FollowUpStrip from '@/components/customers/FollowUpStrip';

const VIEW_KEY = 'so-tay-customers-view';
const DEFAULTS = { q: '', stage: 'active', temp: '', need: '', sort: 'uu_tien', scope: 'mine', creator: '' };
const select = 'rounded-lg border bg-background px-3 py-2 text-base sm:text-sm';
const savedView = () => { try { return localStorage.getItem(VIEW_KEY) === 'pipeline' ? 'pipeline' : 'list'; } catch { return 'list'; } };

export default function Customers() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = useIsAdmin();
  const { customers, isPending, error: loadError, refetch, save } = useCustomers();
  const [params, setParams] = useSearchParams();
  const [formOpen, setFormOpen] = useState(false);
  const today = localToday();
  const get = key => params.get(key) ?? DEFAULTS[key];
  const view = params.get('view') || savedView();
  const q = get('q'), stage = get('stage'), temp = get('temp'), need = get('need'), sort = get('sort'), scope = isAdmin ? get('scope') : 'mine', creator = get('creator');

  // Filters live in the URL so they survive Back; defaults are left out to keep it short.
  function update(changes) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) { if (!value || value === DEFAULTS[key]) next.delete(key); else next.set(key, value); }
    setParams(next, { replace: true });
  }
  const setView = value => { try { localStorage.setItem(VIEW_KEY, value); } catch { /* storage unavailable */ } const next = new URLSearchParams(params); next.set('view', value); setParams(next, { replace: true }); };

  const mine = useMemo(() => customers.filter(c => c.created_by_id === user?.id), [customers, user?.id]);
  const creators = useMemo(() => [...new Set(customers.filter(c => c.created_by_id !== user?.id).map(c => c.created_by).filter(Boolean))].sort(), [customers, user?.id]);
  const visible = useMemo(() => sortCustomers(customers.filter(c =>
    (scope === 'all' || c.created_by_id === user?.id) && (scope !== 'all' || !creator || c.created_by === creator) &&
    (view === 'pipeline' || stage === 'all' || (stage === 'active' ? !CLOSED_STAGES.has(c.stage) : stage === 'follow' ? ['overdue', 'today'].includes(followUpState(c, today)) : c.stage === stage)) &&
    (!temp || c.temperature === temp) && (!need || c.need === need) && matchesCustomer(c, q)
  ), sort, today), [customers, scope, creator, view, stage, temp, need, q, sort, today, user?.id]);

  const active = mine.filter(c => !CLOSED_STAGES.has(c.stage));
  const tiles = [
    { label: 'Đang chăm sóc', n: active.length, changes: { stage: 'active', temp: '' } },
    { label: 'Cần liên hệ', n: mine.filter(c => ['overdue', 'today'].includes(followUpState(c, today))).length, changes: { stage: 'follow', temp: '' } },
    { label: 'Khách nóng', n: active.filter(c => c.temperature === 'nong').length, changes: { stage: 'active', temp: 'nong' } },
    { label: 'Lâu chưa liên hệ (>14 ngày)', n: mine.filter(c => isStale(c, today)).length, changes: { stage: 'active', temp: '', sort: 'lau_chua_lien_he' } },
  ];
  const filtered = q || temp || need || creator || (view === 'list' && stage !== 'active') || scope === 'all';

  return <div className="mx-auto max-w-6xl space-y-6 px-5 pb-28 pt-9 sm:px-8">
    <header className="flex flex-wrap items-center justify-between gap-4"><div>
      <p className="text-sm text-primary">Bất động sản</p>
      <h1 className="text-3xl">Khách hàng</h1>
      <p className="mt-2 text-sm text-muted-foreground">Theo dõi nhu cầu, chân dung và lịch sử tương tác của khách mua, khách thuê.</p>
    </div><Button onClick={() => setFormOpen(true)}>Thêm khách hàng</Button></header>

    {isAdmin && <p className="flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
      <ShieldCheck className="h-4 w-4 text-primary" /> Bạn là admin: có thể xem khách của mọi tài khoản (chỉ xem, không sửa).</p>}

    <section className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Tổng quan khách hàng">
      {tiles.map(({ label, n, changes }) => <button key={label} type="button" onClick={() => update(changes)} className="surface-card p-4 text-left transition-shadow hover:shadow-md">
        <p className="text-2xl font-medium">{n}</p><p className="text-xs text-muted-foreground">{label}</p></button>)}
    </section>

    <section className="space-y-3" aria-label="Cần liên hệ hôm nay">
      <h2 className="text-[1.05rem] font-medium">Cần liên hệ hôm nay</h2>
      <FollowUpStrip customers={mine} today={today} />
    </section>

    <div className="flex flex-wrap items-center gap-3">
      <Input className="max-w-sm" aria-label="Tìm khách hàng" placeholder="Tìm tên, số điện thoại, khu vực…" value={q} onChange={e => update({ q: e.target.value })} />
      <div className="flex rounded-lg border p-0.5" role="group" aria-label="Kiểu hiển thị">
        {[{ key: 'list', label: 'Danh sách', Icon: List }, { key: 'pipeline', label: 'Pipeline', Icon: Columns3 }].map(({ key, label, Icon }) => <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)}
          className={cn('flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs', view === key ? 'bg-primary/10 text-primary' : 'text-muted-foreground')}><Icon className="h-3.5 w-3.5" />{label}</button>)}
      </div>
      {view === 'list' && <select aria-label="Lọc theo giai đoạn" className={select} value={stage} onChange={e => update({ stage: e.target.value })}>
        <option value="active">Đang chăm sóc</option><option value="follow">Cần liên hệ hôm nay</option><option value="all">Tất cả giai đoạn</option>
        {Object.entries(CUSTOMER_STAGES).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
      </select>}
      <select aria-label="Lọc theo mức độ quan tâm" className={select} value={temp} onChange={e => update({ temp: e.target.value })}>
        <option value="">Mọi mức quan tâm</option>{Object.entries(TEMPERATURES).map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select>
      <select aria-label="Lọc theo nhu cầu" className={select} value={need} onChange={e => update({ need: e.target.value })}>
        <option value="">Mua và thuê</option>{Object.entries(CUSTOMER_NEEDS).map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select>
      <select aria-label="Sắp xếp" className={select} value={sort} onChange={e => update({ sort: e.target.value })}>
        {Object.entries(CUSTOMER_SORTS).map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select>
      {isAdmin && <select aria-label="Phạm vi" className={select} value={scope} onChange={e => update({ scope: e.target.value, creator: '' })}>
        <option value="mine">Khách của tôi</option><option value="all">Khách của mọi tài khoản</option></select>}
      {isAdmin && scope === 'all' && <select aria-label="Người tạo" className={select} value={creator} onChange={e => update({ creator: e.target.value })}>
        <option value="">Mọi người tạo</option>{creators.map(email => <option key={email} value={email}>{email}</option>)}</select>}
    </div>

    {loadError ? <div role="alert" className="surface-card p-5">Không tải được khách hàng.<Button variant="outline" className="ml-3" onClick={() => refetch()}>Thử lại</Button></div> :
      isPending ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true">{[0, 1, 2].map(i => <div key={i} className="h-36 animate-pulse rounded-2xl bg-secondary/60" />)}</div> :
      !customers.length ? <div className="surface-card flex flex-col items-center gap-3 p-8 text-center">
        <Users className="h-8 w-8 text-muted-foreground/60" strokeWidth={1.6} />
        <p className="font-display text-lg">Chưa có khách hàng</p>
        <ul className="space-y-1 text-sm text-muted-foreground"><li>Lưu nhu cầu, ngân sách và chân dung từng khách.</li><li>Ghi lại mỗi cuộc gọi, tin nhắn, buổi xem nhà chỉ với một lần chạm.</li><li>Nhắc bạn liên hệ lại đúng hẹn.</li></ul>
        <Button onClick={() => setFormOpen(true)}>Thêm khách đầu tiên</Button></div> :
      !visible.length ? <div className="space-y-3 rounded-xl border border-dashed p-10 text-center text-muted-foreground"><p>Không có khách phù hợp bộ lọc.</p>
        {filtered && <Button variant="outline" size="sm" onClick={() => setParams(new URLSearchParams(view === 'pipeline' ? { view } : {}), { replace: true })}>Xóa bộ lọc</Button>}</div> :
      view === 'pipeline' ? <CustomerPipeline customers={visible} today={today} userId={user?.id} /> :
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{visible.map(c => <CustomerCard key={c.id} customer={c} today={today} owned={c.created_by_id === user?.id} />)}</div>}

    <CustomerForm open={formOpen} onOpenChange={setFormOpen} saving={save.isPending}
      onSave={async data => { const row = await save.mutateAsync({ data }); setFormOpen(false); navigate(`/khach-hang/${row.id}?moi=1`); }} />
  </div>;
}

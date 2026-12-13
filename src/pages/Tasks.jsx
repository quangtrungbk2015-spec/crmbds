import { useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backend } from '@/api/backend';
import { useAuth } from '@/lib/AuthContext';
import { canManage, TASK_STATUSES } from '@/lib/assignment';
import { useCustomerNames } from '@/hooks/useCustomers';
import TaskDialog from '@/components/tasks/TaskDialog';
import TeamMembers from '@/components/TeamMembers';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function Tasks() {
  const { user } = useAuth();
  const customerNames = useCustomerNames();
  const cache = useQueryClient();
  const key = ['tasks', user?.id];
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const query = useQuery({ queryKey: key, enabled: !!user, refetchInterval: 30000,
    queryFn: () => backend.entities.Task.list('-created_date', 1000) });
  const mutation = useMutation({ mutationFn: /** @param {{action: string, id?: string, data?: Record<string, unknown>}} input */ async ({ action, id, data }) => {
    if (action === 'delete') return backend.entities.Task.delete(id);
    if (id) return backend.entities.Task.update(id, data);
    return backend.entities.Task.create(data);
  }, onSuccess: () => cache.invalidateQueries({ queryKey: key }) });
  async function change(action, id, data = undefined) {
    setError('');
    try { await mutation.mutateAsync({ action, id, data }); return true; }
    catch { setError('Không lưu được thay đổi. Kiểm tra kết nối và quyền truy cập rồi thử lại.'); return false; }
  }
  function edit(task) { setEditing(task); setError(''); setOpen(true); }
  const tasks = (query.data || []).filter(t => (filter === 'all' || (filter === 'mine' ? t.assignee_user_id === user?.id : t.status === filter)) &&
    `${t.title} ${t.description || ''} ${t.assignee_name || ''}`.toLocaleLowerCase('vi').includes(search.toLocaleLowerCase('vi')));
  return <div className="mx-auto max-w-6xl space-y-6 px-5 pb-28 pt-9 sm:px-8">
    <header className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-sm text-primary">Làm việc nhóm</p>
      <h1 className="text-3xl">Công việc</h1><p className="mt-2 text-sm text-muted-foreground">Giao việc, đặt hạn và theo dõi tiến độ.</p></div>
      <Button onClick={() => edit(null)}>Thêm công việc</Button></header>
    <TeamMembers />
    <div className="flex flex-wrap gap-3"><Input className="max-w-sm" aria-label="Tìm công việc" placeholder="Tìm theo tên, nội dung, người nhận…" value={search} onChange={e => setSearch(e.target.value)} />
      <select aria-label="Lọc công việc" className="rounded-lg border bg-background px-3 py-2 text-sm" value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="all">Tất cả việc được quyền xem</option><option value="mine">Giao cho tôi</option>
        {Object.entries(TASK_STATUSES).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
      </select></div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {query.error ? <div role="alert" className="surface-card p-5">Không tải được công việc.<Button variant="outline" className="ml-3" onClick={() => query.refetch()}>Thử lại</Button></div> :
      query.isPending ? <p>Đang tải…</p> : !tasks.length ? <p className="rounded-xl border border-dashed p-10 text-center text-muted-foreground">Chưa có công việc phù hợp.</p> :
      <div className="grid gap-4 md:grid-cols-2">{tasks.map(t => <article key={t.id} className="surface-card space-y-3 p-5">
        <div className="flex items-start justify-between gap-3"><h2 className="text-lg font-medium">{t.title}</h2><span className="text-xs text-primary">{t.priority === 'high' ? 'Ưu tiên cao' : 'Bình thường'}</span></div>
        <p className="whitespace-pre-wrap text-sm text-muted-foreground">{t.description}</p>
        <p className="text-sm">Người phụ trách: {t.assignee_name || 'Chưa giao'}</p>
        {customerNames.get(t.customer_id) && <p className="text-sm">Khách hàng: <Link className="text-primary hover:underline" to={`/khach-hang/${t.customer_id}`}>{customerNames.get(t.customer_id)}</Link></p>}
        {t.due_date && <p className={`text-sm ${t.status !== 'done' && t.due_date < format(new Date(), 'yyyy-MM-dd') ? 'text-destructive' : 'text-muted-foreground'}`}>
          Hạn: {new Date(`${t.due_date}T12:00:00`).toLocaleDateString('vi-VN')}</p>}
        <div className="flex flex-wrap items-center gap-2"><select aria-label={`Trạng thái ${t.title}`} className="rounded-lg border bg-background p-2 text-sm" value={t.status} disabled={mutation.isPending}
          onChange={e => change('update', t.id, { status: e.target.value })}>{Object.entries(TASK_STATUSES).map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select>
          {canManage(t, user) && <><Button size="sm" variant="outline" onClick={() => edit(t)}>Sửa</Button>
            <Button size="sm" variant="ghost" disabled={mutation.isPending} onClick={() => { if (window.confirm('Xóa công việc này?')) change('delete', t.id); }}>Xóa</Button></>}
        </div></article>)}</div>}
    <TaskDialog open={open} onOpenChange={setOpen} task={editing}
      onSave={(data, id) => mutation.mutateAsync({ action: 'save', id, data })} />
  </div>;
}

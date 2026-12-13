import { useEffect, useState } from 'react';
import { assignmentFor } from '@/lib/assignment';
import AssigneeSelect from '@/components/AssigneeSelect';
import CustomerSelect from '@/components/CustomerSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const blank = customerId => ({ title: '', description: '', due_date: '', priority: 'normal', status: 'todo', customer_id: customerId, ...assignmentFor(null) });

// onSave(data, id) must throw when saving fails; the dialog shows the error and stays open.
export default function TaskDialog({ open, onOpenChange, task = null, defaultCustomerId = '', onSave }) {
  const [form, setForm] = useState(blank(defaultCustomerId));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!open) return;
    setError('');
    setForm(task ? {
      title: task.title || '', description: task.description || '', due_date: task.due_date || '',
      priority: task.priority || 'normal', status: task.status || 'todo',
      assignee_member_id: task.assignee_member_id || '', assignee_user_id: task.assignee_user_id || '', assignee_name: task.assignee_name || '',
      customer_id: task.customer_id || '',
    } : blank(defaultCustomerId));
  }, [open, task, defaultCustomerId]);
  const set = (name, value) => setForm(f => ({ ...f, [name]: value }));
  async function submit(e) {
    e.preventDefault(); if (saving || !form.title.trim()) return;
    setSaving(true); setError('');
    try { await onSave({ ...form, title: form.title.trim() }, task?.id); onOpenChange(false); }
    catch { setError('Không lưu được thay đổi. Kiểm tra kết nối và quyền truy cập rồi thử lại.'); }
    finally { setSaving(false); }
  }
  return <Dialog open={open} onOpenChange={v => { if (!saving) onOpenChange(v); }}><DialogContent className="max-h-[90vh] overflow-y-auto">
    <DialogHeader className=""><DialogTitle>{task ? 'Sửa công việc' : 'Công việc mới'}</DialogTitle></DialogHeader>
    <form className="space-y-4" onSubmit={submit}>
      <label className="block text-sm">Tiêu đề<Input required maxLength={200} value={form.title} onChange={e => set('title', e.target.value)} /></label>
      <label className="block text-sm">Nội dung<textarea className="mt-1 w-full rounded-lg border bg-background p-2" rows={4} value={form.description} onChange={e => set('description', e.target.value)} /></label>
      <AssigneeSelect value={form.assignee_member_id} onChange={a => setForm(f => ({ ...f, ...a }))} />
      <CustomerSelect value={form.customer_id} onChange={v => set('customer_id', v)} />
      <label className="block text-sm">Hạn hoàn thành<Input type="date" value={form.due_date} onChange={e => set('due_date', e.target.value)} /></label>
      <label className="block text-sm">Ưu tiên<select className="ml-3 rounded border bg-background p-2" value={form.priority} onChange={e => set('priority', e.target.value)}><option value="normal">Bình thường</option><option value="high">Cao</option></select></label>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button disabled={saving || !form.title.trim()}>{saving ? 'Đang lưu…' : 'Lưu công việc'}</Button>
    </form></DialogContent></Dialog>;
}

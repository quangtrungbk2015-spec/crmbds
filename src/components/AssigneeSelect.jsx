import { useId } from 'react';
import { useTeam } from '@/hooks/useTeam';
import { assignmentFor } from '@/lib/assignment';

export default function AssigneeSelect({ value, onChange }) {
  const id = useId();
  const { members, isPending, error } = useTeam();
  return <div className="space-y-2">
    <label htmlFor={id} className="text-sm">Người phụ trách</label>
    <select id={id} className="w-full rounded-lg border bg-background p-2 text-sm" value={value || ''}
      disabled={isPending || !!error} onChange={e => onChange(assignmentFor(members.find(m => m.id === e.target.value)))}>
      <option value="">Chưa giao</option>
      {value && !members.some(m => m.id === value) && <option value={value}>Người đã giao (không còn trong danh sách)</option>}
      {members.map(m => <option key={m.id} value={m.id}>{m.name}{m.user_id ? ' · Tài khoản app' : ' · Tự nhập'}</option>)}
    </select>
    {error ? <p role="alert" className="text-sm text-destructive">Không tải được thành viên. Hãy thử lại tại mục Công việc.</p> :
      <p className="text-xs text-muted-foreground">Người tự nhập chỉ có quyền truy cập sau khi đăng nhập và chấp nhận liên kết mời.</p>}
  </div>;
}

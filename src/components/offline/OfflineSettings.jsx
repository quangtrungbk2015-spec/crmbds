import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/AuthContext';
import { isLocalPreview } from '@/lib/preview-mode';
import { discardChange, disableOffline, enableOffline, pendingChanges, retryChange, syncNow, useOfflineStatus } from '@/api/offline';
import { syncLabel } from '@/components/offline/SyncStatus';

const KIND = { Notebook: 'Sổ', Note: 'Ghi chú', Task: 'Công việc', Appointment: 'Lịch hẹn', Customer: 'Khách hàng', CustomerInteraction: 'Tương tác', CustomerProperty: 'BĐS của khách' };
const OP = { create: 'thêm', update: 'sửa', delete: 'xóa' };

export default function OfflineSettings() {
  const { user } = useAuth();
  const s = useOfflineStatus();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async fn => { setBusy(true); setError(''); try { await fn(); } catch (e) { setError(e?.message || 'Không thực hiện được.'); } finally { setBusy(false); } };

  async function turnOff() {
    const unsent = pendingChanges();
    const msg = unsent ? `Còn ${unsent} thay đổi chưa gửi lên máy chủ và sẽ bị xóa. Tắt offline và xóa dữ liệu trên máy này?` : 'Tắt offline và xóa dữ liệu đã lưu trên máy này?';
    if (window.confirm(msg)) await run(disableOffline);
  }

  if (isLocalPreview) return null;
  return <section id="offline" className="surface-card space-y-3 p-5">
    <h2 className="font-medium">Dùng offline trên máy này</h2>
    <p className="text-sm text-muted-foreground">Lưu ghi chú, lịch, công việc và khách hàng trên máy để xem và sửa khi mất mạng. Thay đổi được gửi lên khi có mạng lại.
      Chỉ bật trên máy riêng của bạn: dữ liệu nằm trên máy cho đến khi tắt hoặc đăng xuất.</p>
    {!s.enabled ? <Button disabled={busy || !user} onClick={() => run(() => enableOffline(user))}>{busy ? 'Đang tải dữ liệu về máy…' : 'Bật offline trên máy này'}</Button> : <>
      <p role="status" className="text-sm">{syncLabel(s).text}{s.lastSyncAt && <span className="text-muted-foreground"> · lần cuối {new Date(s.lastSyncAt).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'numeric' })}</span>}</p>
      {s.error && <p className="text-xs text-muted-foreground">Chi tiết: {s.error}</p>}
      {s.failed.length > 0 && <div className="space-y-2 rounded-xl border border-destructive/30 p-3">
        <p className="text-sm font-medium">Thay đổi máy chủ không nhận</p>
        <ul className="space-y-2">{s.failed.map(f => <li key={f.seq} className="flex flex-wrap items-center gap-2 text-sm">
          <span className="min-w-0 flex-1">{KIND[f.name] || f.name} · {OP[f.op] || f.op}{f.title ? ` “${f.title}”` : ''}<span className="block text-xs text-muted-foreground">{f.error}</span></span>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => retryChange(f.seq))}>Thử lại</Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => { if (window.confirm('Bỏ thay đổi này? Dữ liệu sẽ trở về như trên máy chủ.')) void run(() => discardChange(f.seq)); }}>Bỏ</Button>
        </li>)}</ul>
      </div>}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={busy || s.syncing || !s.online} onClick={() => run(syncNow)}>{s.syncing ? 'Đang đồng bộ…' : 'Đồng bộ ngay'}</Button>
        <Button variant="ghost" disabled={busy} onClick={turnOff}>Tắt offline</Button>
      </div>
    </>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <p className="text-xs text-muted-foreground">Khi offline vẫn cần mạng cho: đăng nhập lần đầu, xác thực hai bước, tài liệu và ảnh của khách, mời thành viên nhóm. Cửa sổ app phải được mở ít nhất một lần khi có mạng sau khi cài.</p>
  </section>;
}

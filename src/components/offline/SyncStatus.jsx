import { Link } from 'react-router-dom';
import { AlertTriangle, Cloud, CloudOff, RefreshCw } from 'lucide-react';
import { useOfflineStatus } from '@/api/offline';
import { cn } from '@/lib/utils';

export function syncLabel(s) {
  if (!s.active) return { tone: 'ok', text: 'Đồng bộ giữa mọi thiết bị' };
  if (!s.synced && s.syncing) return { tone: 'busy', text: 'Đang tải dữ liệu về máy…' };
  if (s.failed.length) return { tone: 'warn', text: `${s.failed.length} thay đổi bị từ chối` };
  if (s.needsAuth) return { tone: 'warn', text: 'Cần đăng nhập lại để đồng bộ' };
  if (!s.online) return { tone: 'off', text: s.pending ? `Offline · ${s.pending} thay đổi chờ gửi` : 'Offline · đang dùng dữ liệu trên máy' };
  if (s.pending) return { tone: 'busy', text: `Đang gửi ${s.pending} thay đổi…` };
  if (s.error) return { tone: 'warn', text: 'Chưa đồng bộ được, sẽ thử lại' };
  return { tone: 'ok', text: s.syncing ? 'Đang đồng bộ…' : 'Đã đồng bộ · dùng được offline' };
}

// Sync state for the sidebar (full) and the mobile header (compact); both link to the offline settings.
export default function SyncStatus({ compact = false }) {
  const s = useOfflineStatus();
  const { tone, text } = syncLabel(s);
  const Icon = tone === 'warn' ? AlertTriangle : tone === 'off' ? CloudOff : tone === 'busy' ? RefreshCw : Cloud;
  const color = tone === 'warn' ? 'text-destructive' : tone === 'off' ? 'text-amber-700' : 'text-primary/80';
  if (compact) {
    if (!s.active || (tone === 'ok' && !s.syncing)) return null;
    return <Link to="/cai-dat#offline" role="status" aria-label={text} title={text}
      className={cn('flex items-center gap-1 rounded-full border border-border/70 bg-card px-2 py-1 text-[0.65rem]', color)}>
      <Icon className={cn('h-3.5 w-3.5', tone === 'busy' && 'animate-spin')} strokeWidth={1.9} />
      {tone === 'off' ? 'Offline' : tone === 'warn' ? 'Lỗi' : ''}{s.pending ? ` · ${s.pending}` : ''}
    </Link>;
  }
  return <Link to="/cai-dat#offline" role="status"
    className="flex items-center gap-2 rounded-xl border border-border/70 bg-card/60 px-3 py-2.5 text-[0.7rem] text-muted-foreground hover:text-foreground">
    <Icon className={cn('h-3.5 w-3.5 shrink-0', color, tone === 'busy' && 'animate-spin')} strokeWidth={1.8} />
    {text}
  </Link>;
}

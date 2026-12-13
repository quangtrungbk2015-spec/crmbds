import { NavLink, Outlet } from 'react-router-dom';
import { LayoutDashboard, NotebookPen, CalendarDays, BellRing, Cloud, ListTodo, Settings, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/AuthContext';
import ReminderWatcher from '@/components/ReminderWatcher';
import BirthdayWatcher from '@/components/BirthdayWatcher';
import SyncStatus from '@/components/offline/SyncStatus';
import { isLocalPreview } from '@/lib/preview-mode';

const NAV = [
  { to: '/', label: 'Hôm nay', icon: LayoutDashboard },
  { to: '/ghi-chu', label: 'Ghi chú', icon: NotebookPen },
  { to: '/lich', label: 'Lịch', icon: CalendarDays },
  { to: '/nhac-hen', label: 'Nhắc hẹn', icon: BellRing },
  { to: '/cong-viec', label: 'Công việc', icon: ListTodo },
  { to: '/khach-hang', label: 'Khách hàng', icon: Users },
  { to: '/cai-dat', label: 'Cài đặt', icon: Settings },
];

function Wordmark() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-[0.7rem] bg-primary text-primary-foreground font-display text-lg leading-none">
        S
      </span>
      <div className="leading-tight">
        <p className="font-display text-[1.05rem] font-medium tracking-tight">Sổ Tay</p>
        <p className="text-[0.65rem] uppercase tracking-[0.16em] text-muted-foreground">
          ghi chú &amp; nhắc hẹn
        </p>
      </div>
    </div>
  );
}

export default function AppLayout() {
  const { user } = useAuth();
  const initial = (user?.full_name || user?.email || 'S').trim().charAt(0).toUpperCase();

  return (
    <div className="min-h-screen bg-background">
      {!isLocalPreview && <ReminderWatcher />}
      <BirthdayWatcher />
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border/70 bg-sidebar px-4 py-6 lg:flex">
        <div className="px-2">
          <Wordmark />
        </div>

        <nav className="mt-9 flex flex-col gap-1">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                cn(
                  'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all duration-200',
                  isActive
                    ? 'bg-card font-medium text-foreground shadow-[0_1px_2px_hsl(24_16%_12%/0.06)]'
                    : 'text-muted-foreground hover:bg-sidebar-accent hover:text-foreground'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={cn('h-[1.05rem] w-[1.05rem] transition-colors', isActive && 'text-primary')}
                    strokeWidth={1.8}
                  />
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto space-y-3 px-1">
          {isLocalPreview ? <div className="flex items-center gap-2 rounded-xl border border-border/70 bg-card/60 px-3 py-2.5 text-[0.7rem] text-muted-foreground">
            <Cloud className="h-3.5 w-3.5 text-primary/80" strokeWidth={1.8} />
            Xem thử · Dữ liệu trên trình duyệt
          </div> : <SyncStatus />}
          <div className="flex items-center gap-2.5 px-1 py-1">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-secondary font-display text-sm text-secondary-foreground">
              {initial}
            </span>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-[0.8rem] font-medium">{user?.full_name || 'Tài khoản của bạn'}</p>
              <p className="truncate text-[0.7rem] text-muted-foreground">{user?.email}</p>
            </div>
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border/60 bg-background/85 px-4 py-3 backdrop-blur-md lg:hidden">
        <Wordmark />
        <div className="flex items-center gap-2">
          {!isLocalPreview && <SyncStatus compact />}
          <span className="grid h-8 w-8 place-items-center rounded-full bg-secondary font-display text-sm">
            {initial}
          </span>
        </div>
      </header>

      <main className="lg:pl-64">
        {isLocalPreview && <div role="status" className="border-b border-amber-200 bg-amber-50 px-5 py-2 text-center text-xs text-amber-900">XEM THỬ TRÊN MÁY · Dữ liệu mẫu lưu ở trình duyệt này · Chưa đồng bộ hoặc kiểm tra quyền tài khoản thật</div>}
        <Outlet />
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border/70 bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
        <div className="grid grid-cols-7">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center gap-1 py-2.5 text-[0.6rem] transition-colors',
                  isActive ? 'text-primary' : 'text-muted-foreground'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className="h-[1.15rem] w-[1.15rem]" strokeWidth={isActive ? 2.1 : 1.7} />
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}

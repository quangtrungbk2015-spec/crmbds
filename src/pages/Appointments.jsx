import { useMemo, useState } from 'react';
import { Plus, BellRing, CalendarCheck2 } from 'lucide-react';
import { startOfDay, endOfDay, isWithinInterval } from 'date-fns';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatDayLong } from '@/lib/format';
import AppointmentRow from '@/components/appointments/AppointmentRow';
import AppointmentDialog from '@/components/appointments/AppointmentDialog';
import { useAppointments } from '@/hooks/useAppointments';
import { useCustomerNames } from '@/hooks/useCustomers';
import NotificationSettings from '@/components/NotificationSettings';

const TABS = [
  { key: 'upcoming', label: 'Sắp tới' },
  { key: 'today', label: 'Hôm nay' },
  { key: 'past', label: 'Đã qua' },
  { key: 'done', label: 'Đã xong' },
];

export default function Appointments() {
  const { appointments, loading, error, reload, createAppointment, updateAppointment, deleteAppointment } =
    useAppointments();
  const customerNames = useCustomerNames();
  const [tab, setTab] = useState('upcoming');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const now = new Date();

  const groups = useMemo(() => {
    const todayRange = { start: startOfDay(now), end: endOfDay(now) };
    const items = appointments.filter((item) => {
      const start = item.start_time ? new Date(item.start_time) : null;
      if (!start) return false;
      if (tab === 'done') return item.is_completed;
      if (item.is_completed) return false;
      if (tab === 'today') return isWithinInterval(start, todayRange);
      if (tab === 'upcoming') return start >= todayRange.start;
      return start < todayRange.start;
    });

    const sorted = [...items].sort((a, b) => {
      const diff = new Date(a.start_time).getTime() - new Date(b.start_time).getTime();
      return tab === 'past' ? -diff : diff;
    });

    return sorted.reduce((acc, item) => {
      const key = formatDayLong(new Date(item.start_time));
      const found = acc.find((group) => group.key === key);
      if (found) found.items.push(item);
      else acc.push({ key, items: [item] });
      return acc;
    }, []);
  }, [appointments, tab]);

  const handleSave = async (payload, id) => {
    if (id) await updateAppointment(id, payload);
    else await createAppointment(payload);
  };

  const toggleDone = (item) =>
    updateAppointment(item.id, { is_completed: !item.is_completed });

  const openNew = () => {
    setEditing(null);
    setOpen(true);
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-5 pb-28 pt-9 sm:px-8 lg:pb-16 lg:pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[0.7rem] uppercase tracking-[0.2em] text-primary/80">Nhắc hẹn</p>
          <h1 className="mt-2 text-[1.8rem] font-medium leading-tight sm:text-[2.1rem]">
            Việc cần nhớ
          </h1>
          <p className="mt-1 text-[0.82rem] text-muted-foreground">
            Nhắc trước giờ hẹn, hiện trên mọi thiết bị đang mở app.
          </p>
        </div>
        <Button className="gap-1.5" onClick={openNew}>
          <Plus className="h-4 w-4" strokeWidth={2.2} />
          Thêm nhắc hẹn
        </Button>
      </div>

      <NotificationSettings />
      {error && <div role="alert" className="text-sm text-destructive">{error}<Button variant="outline" onClick={() => reload().catch(() => {})}>Thử lại</Button></div>}
      <div className="mt-6 flex gap-1.5 overflow-x-auto no-scrollbar">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={cn(
              'shrink-0 rounded-full border px-3.5 py-1.5 text-[0.75rem] transition-colors',
              tab === item.key
                ? 'border-primary/30 bg-primary/10 text-primary'
                : 'border-border text-muted-foreground hover:text-foreground'
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="mt-6 space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-secondary/60" />
          ))}
        </div>
      ) : groups.length ? (
        <div className="mt-5 space-y-5">
          {groups.map((group) => (
            <section key={group.key} className="surface-card px-4 py-1 sm:px-5">
              <div className="flex items-center justify-between border-b border-border/60 py-3">
                <h2 className="font-display text-[0.9rem] capitalize">{group.key}</h2>
                <span className="text-[0.68rem] text-muted-foreground">{group.items.length} mục</span>
              </div>
              {group.items.map((item) => (
                <AppointmentRow
                  key={item.id}
                  item={item}
                  customerName={customerNames.get(item.customer_id) || ''}
                  onToggle={toggleDone}
                  onEdit={(value) => {
                    setEditing(value);
                    setOpen(true);
                  }}
                />
              ))}
            </section>
          ))}
        </div>
      ) : (
        <div className="mt-8 rounded-2xl border border-dashed border-border px-6 py-16 text-center">
          <CalendarCheck2 className="mx-auto h-6 w-6 text-muted-foreground/60" strokeWidth={1.6} />
          <p className="mt-3 font-display text-[1.02rem]">Không có mục nào ở đây</p>
          <p className="mt-1 text-[0.82rem] text-muted-foreground">
            Thêm một lời nhắc để không bỏ lỡ việc gì.
          </p>
          <Button variant="outline" size="sm" className="mt-4 gap-1.5 bg-card" onClick={openNew}>
            <BellRing className="h-3.5 w-3.5" />
            Thêm nhắc hẹn
          </Button>
        </div>
      )}

      <AppointmentDialog
        open={open}
        onOpenChange={setOpen}
        appointment={editing}
        onSave={handleSave}
        onDelete={deleteAppointment}
      />
    </div>
  );
}

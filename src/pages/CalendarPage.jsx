import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addMonths, format, isSameMonth } from 'date-fns';
import { Button } from '@/components/ui/button';
import MonthGrid from '@/components/calendar/MonthGrid';
import DayPanel from '@/components/calendar/DayPanel';
import AppointmentDialog from '@/components/appointments/AppointmentDialog';
import { useAppointments } from '@/hooks/useAppointments';
import { formatMonthTitle } from '@/lib/format';
import { useTasks } from '@/hooks/useTasks';
import { Link } from 'react-router-dom';
import { useCustomersQuery } from '@/hooks/useCustomers';
import { birthdaysBetween } from '@/lib/customer-profile';

export default function CalendarPage() {
  const { appointments, error, createAppointment, updateAppointment, deleteAppointment } = useAppointments();
  const { tasks, error: taskError, updateTask } = useTasks();
  const { ownCustomers } = useCustomersQuery();
  const [actionError, setActionError] = useState('');
  const [month, setMonth] = useState(new Date());
  const [selected, setSelected] = useState(new Date());
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const byDay = useMemo(() => {
    // Own customers' birthdays, computed for the visible weeks (no appointment rows are stored for them).
    const y = month.getFullYear(), m = month.getMonth();
    const from = format(new Date(y, m, -6), 'yyyy-MM-dd'), to = format(new Date(y, m + 1, 7), 'yyyy-MM-dd');
    const birthdays = birthdaysBetween(ownCustomers, from, to).map(({ customer, date, age }) => ({
      id: `birthday-${customer.id}-${date}`, kind: 'birthday', customer_id: customer.id, age, phone: customer.phone,
      title: `Sinh nhật ${customer.full_name}`, start_time: `${date}T00:00:00`, is_completed: false }));
    const entries = [...birthdays, ...appointments, ...tasks.filter(t => /^\d{4}-\d{2}-\d{2}$/.test(t.due_date || '')).map(t => ({ ...t, id: `task-${t.id}`, task_id: t.id, kind: 'task', start_time: `${t.due_date}T12:00:00`, is_completed: t.status === 'done' }))];
    return entries.reduce((acc, item) => {
      if (!item.start_time) return acc;
      const key = format(new Date(item.start_time), 'yyyy-MM-dd');
      (acc[key] = acc[key] || []).push(item);
      return acc;
    }, {});
  }, [appointments, tasks, ownCustomers, month]);

  const selectedKey = selected ? format(selected, 'yyyy-MM-dd') : '';
  const selectedItems = (byDay[selectedKey] || []).sort(
    (a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime()
  );

  const handleSave = async (payload, id) => {
    if (id) await updateAppointment(id, payload);
    else await createAppointment(payload);
  };

  const handleSelectDay = (day) => {
    setSelected(day);
    if (!isSameMonth(day, month)) setMonth(day);
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-5 pb-28 pt-9 sm:px-8 lg:pb-16 lg:pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[0.7rem] uppercase tracking-[0.2em] text-primary/80">Lịch</p>
          <h1 className="mt-2 text-[1.8rem] font-medium capitalize leading-tight sm:text-[2.1rem]">
            {formatMonthTitle(month)}
          </h1>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="icon"
            className="h-9 w-9 bg-card"
            aria-label="Tháng trước"
            onClick={() => setMonth((prev) => addMonths(prev, -1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-9 bg-card"
            onClick={() => {
              setMonth(new Date());
              setSelected(new Date());
            }}
          >
            Hôm nay
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="h-9 w-9 bg-card"
            aria-label="Tháng sau"
            onClick={() => setMonth((prev) => addMonths(prev, 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">Ngày dương ở trên · Âm lịch Việt Nam (UTC+7) ở dưới · Hạn công việc và sinh nhật khách hiện cùng lịch hẹn.</p>
      {(error || taskError || actionError) && <p role="alert" className="mt-3 text-sm text-destructive">{error || taskError || actionError}</p>}
      <div className="mt-3 flex flex-wrap gap-3">
        <label className="text-sm">Đến ngày <input type="date" className="ml-2 rounded border bg-background p-2" value={format(selected, 'yyyy-MM-dd')} onChange={e => { if (e.target.value) { const d = new Date(`${e.target.value}T12:00:00`); if (Number.isFinite(d.getTime())) { setMonth(d); setSelected(d); } } }} /></label>
        <Link className="self-center text-sm text-primary underline" to="/cong-viec">Quản lý công việc</Link>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.7fr_1fr]">
        <MonthGrid
          month={month}
          selected={selected}
          byDay={byDay}
          onSelectDay={handleSelectDay}
        />
        <DayPanel
          day={selected}
          items={selectedItems}
          onAdd={() => {
            setEditing(null);
            setOpen(true);
          }}
          onToggle={async item => {
            if (item.kind === 'task') await updateTask(item.task_id, { status: item.is_completed ? 'todo' : 'done' });
            else await updateAppointment(item.id, { is_completed: !item.is_completed });
          }}
          onEdit={(item) => {
            if (item.kind === 'task') { setActionError('Sửa chi tiết công việc tại mục Công việc.'); return; }
            setEditing(item);
            setOpen(true);
          }}
        />
      </div>

      <AppointmentDialog
        open={open}
        onOpenChange={setOpen}
        appointment={editing}
        defaultDate={selected}
        onSave={handleSave}
        onDelete={deleteAppointment}
      />
    </div>
  );
}

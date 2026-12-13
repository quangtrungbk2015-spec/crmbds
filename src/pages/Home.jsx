import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, CalendarPlus, NotebookPen } from 'lucide-react';
import { isSameDay, startOfDay, addDays, isWithinInterval } from 'date-fns';
import { Button } from '@/components/ui/button';
import AgendaList from '@/components/home/AgendaList';
import QuickCapture from '@/components/home/QuickCapture';
import StatsRow from '@/components/home/StatsRow';
import BirthdayCard from '@/components/customers/BirthdayCard';
import NoteCard from '@/components/notes/NoteCard';
import { useAuth } from '@/lib/AuthContext';
import { formatDayLong, greeting, plainToHtml } from '@/lib/format';
import { useNotes } from '@/hooks/useNotes';
import { useAppointments } from '@/hooks/useAppointments';
import { useCustomerNames } from '@/hooks/useCustomers';

const fade = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] },
};

export default function Home() {
  const { user } = useAuth();
  const { notes, loading: notesLoading, createNote } = useNotes();
  const { appointments } = useAppointments();
  const customerNames = useCustomerNames();
  const now = new Date();

  const { todayAppointments, weekCount, recentNotes } = useMemo(() => {
    const today = appointments
      .filter((item) => item.start_time && isSameDay(new Date(item.start_time), now))
      .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime());

    const range = { start: startOfDay(now), end: addDays(startOfDay(now), 7) };
    const week = appointments.filter(
      (item) =>
        item.start_time && isWithinInterval(new Date(item.start_time), range) && !item.is_completed
    ).length;

    const sorted = [...notes].sort((a, b) => {
      if (!!b.is_pinned !== !!a.is_pinned) return b.is_pinned ? 1 : -1;
      return new Date(b.updated_date || 0).getTime() - new Date(a.updated_date || 0).getTime();
    });

    return { todayAppointments: today, weekCount: week, recentNotes: sorted.slice(0, 3) };
  }, [appointments, notes, now]);

  const firstName = (user?.full_name || '').trim().split(' ').pop();

  const handleQuickSave = async (text) => {
    const firstLine = text.split('\n')[0].trim();
    await createNote({
      title: firstLine.slice(0, 90) || 'Ghi chú nhanh',
      note_type: 'text',
      content: plainToHtml(text),
      tags: [],
      is_pinned: false,
    });
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-5 pb-28 pt-9 sm:px-8 lg:pb-16 lg:pt-12">
      <motion.header {...fade} className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[0.7rem] uppercase tracking-[0.2em] text-primary/80">
            {formatDayLong(now)}
          </p>
          <h1 className="mt-2 text-[1.9rem] font-medium leading-tight sm:text-[2.3rem]">
            {greeting(now)}
            {firstName ? `, ${firstName}` : ''}
          </h1>
          <p className="mt-1.5 max-w-md text-[0.86rem] leading-relaxed text-muted-foreground">
            Ghi chú, lịch hẹn và lời nhắc của bạn — đồng bộ tức thì giữa máy tính và điện thoại.
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" className="gap-1.5 bg-card">
            <Link to="/nhac-hen">
              <CalendarPlus className="h-4 w-4" strokeWidth={1.9} />
              Nhắc hẹn
            </Link>
          </Button>
          <Button asChild className="gap-1.5">
            <Link to="/ghi-chu">
              <NotebookPen className="h-4 w-4" strokeWidth={1.9} />
              Ghi chú
            </Link>
          </Button>
        </div>
      </motion.header>

      <div className="mt-8 grid gap-5 lg:grid-cols-[1.65fr_1fr]">
        <motion.section
          {...fade}
          transition={{ ...fade.transition, delay: 0.06 }}
          className="surface-card order-2 p-5 sm:p-6 lg:order-1"
        >
          <div className="flex items-baseline justify-between">
            <h2 className="text-[1.05rem] font-medium">Hôm nay</h2>
            <span className="text-[0.72rem] text-muted-foreground">
              {todayAppointments.length} mục
            </span>
          </div>
          <div className="mt-5">
            <AgendaList appointments={todayAppointments} now={now} customerNames={customerNames} />
          </div>
        </motion.section>

        <motion.aside
          {...fade}
          transition={{ ...fade.transition, delay: 0.12 }}
          className="order-1 space-y-4 lg:order-2"
        >
          <StatsRow
            values={{ notes: notes.length, today: todayAppointments.length, week: weekCount }}
          />
          <BirthdayCard />
          <QuickCapture onSave={handleQuickSave} />
          <div className="surface-quiet px-4 py-3.5">
            <p className="font-display text-[0.88rem]">Một tài khoản, mọi thiết bị</p>
            <p className="mt-1 text-[0.76rem] leading-relaxed text-muted-foreground">
              Mở app trên máy tính lúc làm việc, trên điện thoại khi ra ngoài — mọi thay đổi hiện ra
              ngay.
            </p>
          </div>
        </motion.aside>
      </div>

      <motion.section {...fade} transition={{ ...fade.transition, delay: 0.18 }} className="mt-10">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[1.05rem] font-medium">Ghi chú gần đây</h2>
          <Link
            to="/ghi-chu"
            className="group flex items-center gap-1 text-[0.76rem] text-muted-foreground transition-colors hover:text-primary"
          >
            Xem tất cả
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        {recentNotes.length ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {recentNotes.map((note) => (
              <NoteCard key={note.id} note={note} />
            ))}
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border border-dashed border-border px-6 py-10 text-center">
            <p className="font-display text-[0.98rem]">
              {notesLoading ? 'Đang tải ghi chú…' : 'Chưa có ghi chú nào'}
            </p>
            <p className="mt-1 text-[0.8rem] text-muted-foreground">
              Ghi nhanh ở ô bên trên, hoặc mở mục Ghi chú để bắt đầu.
            </p>
          </div>
        )}
      </motion.section>
    </div>
  );
}

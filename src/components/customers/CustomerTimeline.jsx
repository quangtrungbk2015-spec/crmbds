import { CalendarClock, ListTodo, Phone, MessageCircle, Handshake, Home, FileText, StickyNote } from 'lucide-react';
import { cn } from '@/lib/utils';
import { TASK_STATUSES } from '@/lib/assignment';
import { formatDayLong, formatTime } from '@/lib/format';
import { buildTimeline, INTERACTION_KINDS, INTERACTION_OUTCOMES } from '@/lib/customer-interactions';
import { formatDate, localToday } from '@/lib/customers';

const ICONS = { goi_dien: Phone, zalo: MessageCircle, gap_mat: Handshake, dan_xem: Home, gui_tai_lieu: FileText, ghi_chu: StickyNote };
const OUTCOME_TONE = { tich_cuc: 'bg-primary/10 text-primary', tieu_cuc: 'bg-destructive/10 text-destructive', can_suy_nghi: 'bg-secondary text-muted-foreground', khong_lien_lac_duoc: 'bg-secondary text-muted-foreground' };
const dayHeading = day => formatDayLong(new Date(`${day}T12:00:00`));
const noop = () => {};

function Row({ icon: Icon, last, children }) {
  return <li className="flex gap-3">
    <div className="relative flex w-8 shrink-0 justify-center">
      <span className="z-10 grid h-8 w-8 place-items-center rounded-full bg-secondary text-muted-foreground"><Icon className="h-4 w-4" strokeWidth={1.8} /></span>
      {!last && <span className="absolute top-8 h-[calc(100%-1.5rem)] w-px bg-border/80" />}
    </div>
    <div className="min-w-0 flex-1 pb-5">{children}</div>
  </li>;
}

function Item({ item, last, showDate = false, owned, onEditInteraction, onDeleteInteraction, onOpenAppointment, onOpenTask }) {
  const d = item.data;
  if (item.type === 'interaction') return <Row icon={ICONS[d.kind] || StickyNote} last={last}>
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
      <span className="tabular-nums">{formatTime(d.occurred_at)}</span><span className="font-medium text-foreground">{INTERACTION_KINDS[d.kind]}</span>
      {d.outcome && <span className={cn('rounded-full px-2 py-0.5', OUTCOME_TONE[d.outcome])}>{INTERACTION_OUTCOMES[d.outcome]}</span>}
    </div>
    <p className="mt-1 whitespace-pre-wrap text-sm">{d.summary}</p>
    {d.property_ref && <p className="mt-1 text-xs text-muted-foreground">Căn: {d.property_ref}</p>}
    {d.next_step && <p className="text-xs text-muted-foreground">Bước tiếp: {d.next_step}</p>}
    {owned && <div className="mt-1 flex gap-3 text-xs">
      <button type="button" className="text-primary hover:underline" onClick={() => onEditInteraction(d)}>Sửa</button>
      <button type="button" className="text-muted-foreground hover:text-destructive hover:underline" onClick={() => { if (window.confirm('Xóa tương tác này?')) onDeleteInteraction(d); }}>Xóa</button>
    </div>}
  </Row>;
  if (item.type === 'appointment') return <Row icon={CalendarClock} last={last}>
    <button type="button" disabled={!owned} className="block w-full text-left" onClick={() => onOpenAppointment(d)}>
      <p className="text-xs text-muted-foreground"><span className="tabular-nums">{showDate && `${new Date(d.start_time).toLocaleDateString('vi-VN', { weekday: 'short', day: 'numeric', month: 'numeric' })} `}{formatTime(d.start_time)}</span> · Lịch hẹn{d.is_completed ? ' · đã xong' : ''}</p>
      <p className={cn('text-sm font-medium', d.is_completed && 'text-muted-foreground line-through')}>{d.title}</p>
      {d.location && <p className="text-xs text-muted-foreground">{d.location}</p>}
    </button>
  </Row>;
  return <Row icon={ListTodo} last={last}>
    <button type="button" disabled={!owned} className="block w-full text-left" onClick={() => onOpenTask(d)}>
      <p className="text-xs text-muted-foreground">Công việc · {TASK_STATUSES[d.status] || d.status}</p>
      <p className={cn('text-sm font-medium', d.status === 'done' && 'text-muted-foreground line-through')}>{d.title}</p>
      {d.due_date && <p className={cn('text-xs', item.overdue ? 'text-destructive' : 'text-muted-foreground')}>{item.overdue ? 'Quá hạn: ' : 'Hạn: '}{formatDate(d.due_date)}</p>}
    </button>
  </Row>;
}

export default function CustomerTimeline({ interactions = [], appointments = [], tasks = [], owned = false, onEditInteraction = noop, onDeleteInteraction = noop,
  onOpenAppointment = noop, onOpenTask = noop, loading = false, error = false }) {
  if (loading) return <div className="space-y-3" aria-busy="true">{[0, 1, 2].map(i => <div key={i} className="h-14 animate-pulse rounded-xl bg-secondary/60" />)}</div>;
  if (error) return <p role="alert" className="text-sm text-destructive">Không tải được lịch sử tương tác. Kiểm tra kết nối rồi thử lại.</p>;
  const { upcoming, history } = buildTimeline({ interactions, appointments, tasks }, Date.now(), localToday());
  if (!upcoming.length && !history.length) return <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
    Chưa có tương tác nào.{owned ? ' Ghi lại cuộc gọi hoặc tin nhắn đầu tiên ở ô phía trên.' : ''}</p>;
  const props = { owned, onEditInteraction, onDeleteInteraction, onOpenAppointment, onOpenTask };
  return <div className="space-y-5">
    {!!upcoming.length && <section aria-label="Sắp tới" className="surface-quiet p-4">
      <h3 className="mb-3 text-sm font-medium">Sắp tới</h3>
      <ul>{upcoming.map((item, i) => <Item key={item.key} item={item} last={i === upcoming.length - 1} showDate {...props} />)}</ul>
    </section>}
    {history.map(group => <section key={group.day} aria-label={dayHeading(group.day)}>
      <h3 className="mb-3 text-sm font-medium capitalize">{dayHeading(group.day)}</h3>
      <ul>{group.items.map((item, i) => <Item key={item.key} item={item} last={i === group.items.length - 1} {...props} />)}</ul>
    </section>)}
  </div>;
}

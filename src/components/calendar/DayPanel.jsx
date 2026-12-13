import { Cake, Plus, Sun } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { formatDayLong } from '@/lib/format';
import { formatLunarLong } from '@/lib/lunar';
import AppointmentRow from '@/components/appointments/AppointmentRow';

export default function DayPanel({ day, items, onAdd, onToggle, onEdit }) {
  return (
    <div className="surface-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[0.66rem] uppercase tracking-[0.16em] text-muted-foreground">Ngày đã chọn</p>
          <h2 className="mt-1 font-display text-[1.02rem] font-medium capitalize">
            {day ? formatDayLong(day) : 'Chọn một ngày'}
          </h2>
          {day && (
            <p className="mt-1 text-[0.75rem] text-muted-foreground">
              Âm lịch: {formatLunarLong(day)}
            </p>
          )}
        </div>
        <Button size="sm" variant="outline" className="gap-1 bg-card" onClick={onAdd}>
          <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
          Thêm
        </Button>
      </div>

      <div className="mt-3">
        {items.length ? (
          items.map((item) => item.kind === 'birthday' ? (
            <Link key={item.id} to={`/khach-hang/${item.customer_id}`} className="flex items-center gap-3 border-b border-border/60 px-1 py-3.5 last:border-0 hover:text-primary">
              <Cake className="h-5 w-5 shrink-0 text-primary" strokeWidth={1.8} />
              <span className="min-w-0"><span className="block text-[0.92rem] font-medium">{item.title}</span>
                <span className="block text-[0.78rem] text-muted-foreground">{item.age} tuổi · Mở hồ sơ để gọi hoặc nhắn lời chúc</span></span>
            </Link>
          ) : (
            <AppointmentRow key={item.id} item={item} onToggle={onToggle} onEdit={onEdit} />
          ))
        ) : (
          <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center">
            <Sun className="mx-auto h-5 w-5 text-muted-foreground/60" strokeWidth={1.6} />
            <p className="mt-2 text-[0.82rem] text-muted-foreground">
              Ngày này đang trống. Thêm một lời nhắc nếu cần.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

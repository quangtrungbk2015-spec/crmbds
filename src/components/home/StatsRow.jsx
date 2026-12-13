import { NotebookPen, BellRing, CalendarClock } from 'lucide-react';

const ITEMS = [
  { key: 'notes', label: 'Ghi chú', icon: NotebookPen },
  { key: 'today', label: 'Hẹn hôm nay', icon: BellRing },
  { key: 'week', label: 'Trong 7 ngày', icon: CalendarClock },
];

export default function StatsRow({ values = {} }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {ITEMS.map(({ key, label, icon: Icon }) => (
        <div key={key} className="surface-quiet px-3 py-3">
          <Icon className="h-3.5 w-3.5 text-primary/75" strokeWidth={1.8} />
          <p className="mt-2 font-display text-[1.35rem] leading-none tabular-nums">
            {values[key] ?? 0}
          </p>
          <p className="mt-1 text-[0.65rem] leading-tight text-muted-foreground">{label}</p>
        </div>
      ))}
    </div>
  );
}

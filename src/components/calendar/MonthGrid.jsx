import { useMemo } from 'react';
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  isToday,
  format,
} from 'date-fns';
import { cn } from '@/lib/utils';
import { formatLunarLong, getLunarDate } from '@/lib/lunar';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

export default function MonthGrid({ month, selected, byDay, onSelectDay }) {
  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [month]);

  return (
    <div className="surface-card overflow-hidden">
      <div className="grid grid-cols-7 border-b border-border/60 bg-secondary/40">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="py-2 text-center text-[0.65rem] uppercase tracking-[0.12em] text-muted-foreground"
          >
            {day}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((day, index) => {
          const key = format(day, 'yyyy-MM-dd');
          const items = byDay[key] || [];
          const inMonth = isSameMonth(day, month);
          const isSelected = selected && isSameDay(day, selected);
          const lunar = getLunarDate(day);
          const isLunarSpecial = lunar.day === 1 || lunar.day === 15;

          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectDay(day)}
              className={cn(
                'relative flex min-h-[4.6rem] flex-col items-start gap-1 border-b border-r border-border/50 p-1.5 text-left transition-colors last:border-r-0 sm:min-h-[6rem] sm:p-2',
                index % 7 === 6 && 'border-r-0',
                inMonth ? 'bg-card hover:bg-secondary/50' : 'bg-secondary/20 text-muted-foreground/60',
                isSelected && 'bg-primary/[0.06] ring-1 ring-inset ring-primary/30'
              )}
            >
              <span className="flex w-full flex-col items-start gap-0.5">
                <span
                  className={cn(
                    'grid h-5 w-5 place-items-center rounded-full text-[0.72rem] tabular-nums',
                    isToday(day) && 'bg-primary font-medium text-primary-foreground',
                    !isToday(day) && isSelected && 'font-medium text-primary'
                  )}
                >
                  {format(day, 'd')}
                </span>
                <span
                  title={`Âm lịch: ${formatLunarLong(day)}`}
                  className={cn(
                    'tabular-nums leading-none',
                    'text-[0.6rem]',
                    isLunarSpecial ? 'font-medium text-primary/80' : 'text-muted-foreground/75'
                  )}
                >
                  {lunar.day}/{lunar.month}
                  {lunar.leap ? 'n' : ''}
                </span>
              </span>
              <span className="hidden w-full flex-col gap-0.5 sm:flex">
                {items.slice(0, 2).map((item) => (
                  <span
                    key={item.id}
                    className={cn(
                      'truncate rounded px-1 py-0.5 text-[0.62rem] leading-tight',
                      item.is_completed
                        ? 'bg-secondary text-muted-foreground line-through'
                        : 'bg-primary/10 text-primary'
                    )}
                  >
                    {item.kind === 'task' ? 'Hạn việc · ' : item.kind === 'birthday' ? '' : `${format(new Date(item.start_time), 'HH:mm')} `}{item.title}
                  </span>
                ))}
                {items.length > 2 && (
                  <span className="px-1 text-[0.6rem] text-muted-foreground">+{items.length - 2}</span>
                )}
              </span>
              {items.length > 0 && (
                <span className="absolute right-1.5 top-2 h-1.5 w-1.5 rounded-full bg-primary/70 sm:hidden" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

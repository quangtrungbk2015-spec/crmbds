import { Check, Plus, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const newItem = () => ({
  id: globalThis.crypto?.randomUUID?.() || `item-${Date.now()}-${Math.random()}`,
  text: '',
  done: false,
});

export default function ChecklistEditor({ items, onChange }) {
  const done = items.filter((item) => item.done).length;
  const percent = items.length ? Math.round((done / items.length) * 100) : 0;

  const update = (id, patch) =>
    onChange(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  const remove = (id) => onChange(items.filter((item) => item.id !== id));
  const add = () => onChange([...items, newItem()]);

  return (
    <div className="rounded-lg border border-border/70 bg-background/60 p-3">
      <div className="mb-2 flex items-center justify-between px-1 text-[0.7rem] text-muted-foreground">
        <span>
          {done}/{items.length} mục đã xong
        </span>
        <span className="tabular-nums">{percent}%</span>
      </div>
      <div className="mb-3 h-1 overflow-hidden rounded-full bg-border/70">
        <div
          className="h-full rounded-full bg-primary transition-all duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>

      <ul className="space-y-1">
        {items.map((item) => (
          <li key={item.id} className="group flex items-center gap-2 rounded-md px-1 py-1">
            <button
              type="button"
              onClick={() => update(item.id, { done: !item.done })}
              className={cn(
                'grid h-4 w-4 shrink-0 place-items-center rounded border transition-colors',
                item.done
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border hover:border-primary/60'
              )}
              aria-label={item.done ? 'Bỏ đánh dấu' : 'Đánh dấu xong'}
            >
              {item.done && <Check className="h-2.5 w-2.5" strokeWidth={3.5} />}
            </button>
            <input
              value={item.text}
              onChange={(event) => update(item.id, { text: event.target.value })}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  add();
                }
              }}
              placeholder="Một việc cần làm…"
              className={cn(
                'min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none placeholder:text-muted-foreground/60',
                item.done && 'text-muted-foreground line-through'
              )}
            />
            <button
              type="button"
              onClick={() => remove(item.id)}
              className="text-muted-foreground/50 opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"
              aria-label="Xoá mục"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={add}
        className="mt-2 flex items-center gap-1.5 rounded-md px-1 py-1 text-[0.78rem] text-primary transition-colors hover:text-primary/80"
      >
        <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
        Thêm mục
      </button>
    </div>
  );
}

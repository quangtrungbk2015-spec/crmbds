import { Check, Pin } from 'lucide-react';
import { cn } from '@/lib/utils';
import { excerpt, stripHtml } from '@/lib/format';

export default function NoteCard({ note, onClick = undefined, className = '' }) {
  const Element = onClick ? 'button' : 'article';
  const isChecklist = note.note_type === 'checklist';
  const items = note.items || [];
  const done = items.filter((item) => item.done).length;
  const percent = items.length ? Math.round((done / items.length) * 100) : 0;

  return (
    <Element
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'group flex h-full w-full flex-col rounded-[calc(var(--radius)+2px)] border border-border/80 bg-card p-4 text-left transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-[0_16px_32px_-24px_hsl(24_16%_12%/0.4)]',
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-display text-[0.95rem] font-medium leading-snug">
          {note.title || 'Ghi chú không tên'}
        </h3>
        {note.is_pinned && <Pin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={2} />}
      </div>

      {isChecklist ? (
        <div className="mt-2">
          <div className="flex items-center justify-between text-[0.68rem] text-muted-foreground">
            <span>Việc cần làm</span>
            <span className="tabular-nums">
              {done}/{items.length}
            </span>
          </div>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-border/70">
            <div className="h-full rounded-full bg-primary/80" style={{ width: `${percent}%` }} />
          </div>
          <ul className="mt-2 space-y-1">
            {items.slice(0, 3).map((item) => (
              <li key={item.id} className="flex items-start gap-1.5 text-[0.78rem]">
                <span
                  className={cn(
                    'mt-0.5 grid h-3 w-3 shrink-0 place-items-center rounded border',
                    item.done ? 'border-primary bg-primary text-primary-foreground' : 'border-border'
                  )}
                >
                  {item.done && <Check className="h-2 w-2" strokeWidth={3.5} />}
                </span>
                <span className={cn('truncate', item.done && 'text-muted-foreground line-through')}>
                  {item.text}
                </span>
              </li>
            ))}
            {items.length > 3 && (
              <li className="pl-4 text-[0.72rem] text-muted-foreground">+{items.length - 3} mục khác</li>
            )}
          </ul>
        </div>
      ) : (
        <p className="mt-2 whitespace-pre-line text-[0.8rem] leading-relaxed text-muted-foreground line-clamp-2-soft">
          {excerpt(stripHtml(note.content), 150) || 'Chưa có nội dung'}
        </p>
      )}

      {!!note.tags?.length && (
        <div className="mt-auto flex flex-wrap gap-1.5 pt-3">
          {note.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-secondary px-2 py-0.5 text-[0.65rem] text-secondary-foreground/80"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </Element>
  );
}

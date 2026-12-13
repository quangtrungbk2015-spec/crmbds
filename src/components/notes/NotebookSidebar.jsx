import { Layers, Pencil, Plus } from 'lucide-react';
import { NOTEBOOK_COLORS } from '@/components/notes/notebookColors';
import { cn } from '@/lib/utils';

function Row({ row, active, onSelect, onEdit }) {
  const isActive = active === row.id;
  return (
    <div
      className={cn(
        'group flex items-center gap-2 rounded-lg px-2.5 py-2 transition-colors',
        isActive ? 'bg-card text-foreground shadow-[0_1px_2px_hsl(24_16%_12%/0.06)]' : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'
      )}
    >
      <button
        type="button"
        onClick={() => onSelect(row.id)}
        className="flex min-w-0 flex-1 items-center gap-2 text-left"
      >
        {row.color ? (
          <span className={cn('h-2 w-2 shrink-0 rounded-full', NOTEBOOK_COLORS[row.color])} />
        ) : (
          <Layers className={cn('h-3.5 w-3.5 shrink-0', isActive && 'text-primary')} strokeWidth={1.8} />
        )}
        <span className="truncate text-[0.82rem]">{row.name}</span>
        <span className="ml-auto text-[0.68rem] tabular-nums opacity-70">{row.count}</span>
      </button>
      {row.notebook && (
        <button
          type="button"
          onClick={() => onEdit(row.notebook)}
          aria-label="Sửa sổ"
          className="shrink-0 text-muted-foreground/50 opacity-0 transition-opacity hover:text-primary group-hover:opacity-100"
        >
          <Pencil className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}

export default function NotebookSidebar({ notebooks, counts, total, active, onSelect, onCreate, onEdit }) {
  const rows = [
    { id: 'all', name: 'Tất cả ghi chú', count: total },
    ...notebooks.map((notebook) => ({
      id: notebook.id,
      name: notebook.name,
      count: counts[notebook.id] || 0,
      color: notebook.color,
      notebook,
    })),
    { id: 'none', name: 'Chưa phân loại', count: counts.none || 0 },
  ];

  return (
    <>
      <aside className="hidden lg:block">
        <div className="surface-card p-2">
          <div className="flex items-center justify-between px-2.5 pb-1.5 pt-1">
            <p className="text-[0.65rem] uppercase tracking-[0.16em] text-muted-foreground">Sổ ghi chú</p>
            <button
              type="button"
              onClick={onCreate}
              aria-label="Sổ mới"
              className="text-muted-foreground transition-colors hover:text-primary"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
            </button>
          </div>
          <div className="space-y-0.5">
            {rows.map((row) => (
              <Row key={row.id} row={row} active={active} onSelect={onSelect} onEdit={onEdit} />
            ))}
          </div>
        </div>
      </aside>

      <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 lg:hidden">
        {rows.map((row) => (
          <button
            key={row.id}
            type="button"
            onClick={() => onSelect(row.id)}
            className={cn(
              'flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[0.75rem] transition-colors',
              active === row.id
                ? 'border-primary/30 bg-primary/10 text-primary'
                : 'border-border text-muted-foreground'
            )}
          >
            {row.color && <span className={cn('h-1.5 w-1.5 rounded-full', NOTEBOOK_COLORS[row.color])} />}
            {row.name}
            <span className="opacity-60">{row.count}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={onCreate}
          className="flex shrink-0 items-center gap-1 rounded-full border border-dashed border-border px-3 py-1.5 text-[0.75rem] text-muted-foreground"
        >
          <Plus className="h-3 w-3" />
          Sổ mới
        </button>
      </div>
    </>
  );
}

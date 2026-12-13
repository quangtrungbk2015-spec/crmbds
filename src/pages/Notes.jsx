import { useEffect, useMemo, useState } from 'react';
import { Search, Plus, NotebookPen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import NoteCard from '@/components/notes/NoteCard';
import NoteEditorDialog from '@/components/notes/NoteEditorDialog';
import NotebookSidebar from '@/components/notes/NotebookSidebar';
import NotebookDialog from '@/components/notes/NotebookDialog';
import { useNotes } from '@/hooks/useNotes';
import { useNotebooks } from '@/hooks/useNotebooks';
import { stripHtml } from '@/lib/format';
import NoteBackup from '@/components/notes/NoteBackup';

export default function Notes() {
  const { notes, allNotes, loading, error, reload, createNote, updateNote, deleteNote, restoreNote } = useNotes();
  const [trash, setTrash] = useState(false);
  const [actionError, setActionError] = useState('');
  const [wide, setWide] = useState(() => window.matchMedia('(min-width: 1280px)').matches);
  useEffect(() => { const media = window.matchMedia('(min-width: 1280px)'); const change = () => setWide(media.matches); media.addEventListener('change', change); return () => media.removeEventListener('change', change); }, []);
  const {
    notebooks,
    createNotebook,
    updateNotebook,
    deleteNotebook,
  } = useNotebooks();

  const [activeNotebook, setActiveNotebook] = useState('all');
  const [query, setQuery] = useState('');
  const [activeTag, setActiveTag] = useState(null);
  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState(false);
  const [notebookOpen, setNotebookOpen] = useState(false);
  const [editingNotebook, setEditingNotebook] = useState(null);

  const counts = useMemo(() => {
    const map = { none: 0 };
    notes.forEach((note) => {
      if (note.notebook_id) map[note.notebook_id] = (map[note.notebook_id] || 0) + 1;
      else map.none += 1;
    });
    return map;
  }, [notes]);

  const tags = useMemo(() => {
    const set = new Set();
    notes.forEach((note) => (note.tags || []).forEach((tag) => set.add(tag)));
    return [...set].sort();
  }, [notes]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes
      .filter((note) => {
        if (activeNotebook === 'none' && note.notebook_id) return false;
        if (activeNotebook !== 'all' && activeNotebook !== 'none' && note.notebook_id !== activeNotebook)
          return false;
        if (activeTag && !(note.tags || []).includes(activeTag)) return false;
        if (!q) return true;
        const haystack = [
          note.title || '',
          stripHtml(note.content),
          ...(note.tags || []),
          ...(note.items || []).map((item) => item.text),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => {
        if (!!b.is_pinned !== !!a.is_pinned) return b.is_pinned ? 1 : -1;
        return new Date(b.updated_date || 0).getTime() - new Date(a.updated_date || 0).getTime();
      });
  }, [notes, query, activeTag, activeNotebook]);

  const handleSaveNote = async (payload, id) => {
    if (id) await updateNote(id, payload);
    else await createNote(payload);
  };

  const handleSaveNotebook = async (payload, id) => {
    if (id) await updateNotebook(id, payload);
    else await createNotebook(payload);
  };

  const handleDeleteNotebook = async (id) => {
    const affected = notes.filter((note) => note.notebook_id === id);
    for (const note of affected) {
      await updateNote(note.id, { notebook_id: null });
    }
    await deleteNotebook(id);
    if (activeNotebook === id) setActiveNotebook('all');
  };

  const defaultNotebookId =
    activeNotebook !== 'all' && activeNotebook !== 'none' ? activeNotebook : undefined;

  return (
    <div className="mx-auto w-full max-w-[1600px] px-5 pb-28 pt-9 sm:px-8 lg:pb-16 lg:pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[0.7rem] uppercase tracking-[0.2em] text-primary/80">Ghi chú</p>
          <h1 className="mt-2 text-[1.8rem] font-medium leading-tight sm:text-[2.1rem]">
            {trash ? 'Thùng rác' : 'Thư viện ghi chú'}
          </h1>
          <p className="mt-1 text-[0.82rem] text-muted-foreground">
            {loading ? 'Đang tải…' : `${notes.length} ghi chú trong ${notebooks.length} sổ`}
          </p>
        </div>
        <Button
          className="gap-1.5"
          onClick={() => {
            if (open && !window.confirm('Mở ghi chú mới? Nội dung chưa lưu được giữ trong bản nháp trên máy.')) return;
            setTrash(false);
            setEditing(null);
            setOpen(true);
          }}
        >
          <Plus className="h-4 w-4" strokeWidth={2.2} />
          Ghi chú mới
        </Button>
      </div>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-3">
        <NoteBackup notes={allNotes} notebooks={notebooks} createNote={createNote} />
        <Button variant="outline" size="sm" onClick={() => setTrash(v => !v)}>{trash ? 'Về ghi chú' : `Thùng rác (${allNotes.filter(n => n.deleted_at).length})`}</Button>
      </div>
      {(error || actionError) && <div role="alert" className="mt-4 rounded-lg border border-destructive/30 p-3 text-sm text-destructive">{error || actionError} <Button variant="outline" size="sm" onClick={() => reload().catch(() => {})}>Thử lại</Button></div>}
      {trash && <div className="mt-5 space-y-3">{allNotes.filter(n => n.deleted_at).map(n => <div key={n.id} className="surface-card flex items-center justify-between gap-3 p-4"><span>{n.title}</span><Button size="sm" variant="outline" onClick={async () => { try { await restoreNote(n.id); setActionError(''); } catch { setActionError('Không khôi phục được ghi chú.'); } }}>Khôi phục</Button></div>)}{!allNotes.some(n => n.deleted_at) && <p className="p-8 text-center text-muted-foreground">Thùng rác trống.</p>}</div>}

      {!trash && <div className={cn('mt-6 grid gap-5 lg:grid-cols-[200px_1fr]', wide && open && 'xl:grid-cols-[180px_250px_minmax(0,1fr)]')}>
        <NotebookSidebar
          notebooks={notebooks}
          counts={counts}
          total={notes.length}
          active={activeNotebook}
          onSelect={setActiveNotebook}
          onCreate={() => {
            setEditingNotebook(null);
            setNotebookOpen(true);
          }}
          onEdit={(notebook) => {
            setEditingNotebook(notebook);
            setNotebookOpen(true);
          }}
        />

        <div className="min-w-0">
          <div className={cn('flex flex-col gap-3', !(wide && open) && 'sm:flex-row sm:items-center')}>
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/70" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Tìm trong ghi chú…"
                className="pl-9"
              />
            </div>
            {!!tags.length && (
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setActiveTag(null)}
                  className={cn(
                    'shrink-0 rounded-full border px-3 py-1.5 text-[0.72rem] transition-colors',
                    !activeTag
                      ? 'border-primary/30 bg-primary/10 text-primary'
                      : 'border-border text-muted-foreground hover:text-foreground'
                  )}
                >
                  Tất cả
                </button>
                {tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setActiveTag(activeTag === tag ? null : tag)}
                    className={cn(
                      'shrink-0 rounded-full border px-3 py-1.5 text-[0.72rem] transition-colors',
                      activeTag === tag
                        ? 'border-primary/30 bg-primary/10 text-primary'
                        : 'border-border text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            )}
          </div>

          {loading ? (
            <div className={cn('mt-5 grid gap-3', !open && 'sm:grid-cols-2 xl:grid-cols-3')}>
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-32 animate-pulse rounded-[calc(var(--radius)+2px)] bg-secondary/60" />
              ))}
            </div>
          ) : filtered.length ? (
            <div className={cn('mt-5 grid gap-3', !(wide && open) && 'sm:grid-cols-2 xl:grid-cols-3')}>
              {filtered.map((note) => (
                <NoteCard
                  key={note.id}
                  note={note}
                  onClick={() => {
                    if (wide && open && editing?.id !== note.id && !window.confirm('Chuyển ghi chú? Bản nháp chưa lưu được giữ trên máy.')) return;
                    setEditing(note);
                    setOpen(true);
                  }}
                />
              ))}
            </div>
          ) : (
            <div className="mt-5 rounded-2xl border border-dashed border-border px-6 py-16 text-center">
              <NotebookPen className="mx-auto h-6 w-6 text-muted-foreground/60" strokeWidth={1.6} />
              <p className="mt-3 font-display text-[1.02rem]">
                {notes.length ? 'Không có ghi chú nào khớp' : 'Chưa có ghi chú nào'}
              </p>
              <p className="mt-1 text-[0.82rem] text-muted-foreground">
                {notes.length
                  ? 'Thử sổ, thẻ hoặc từ khoá khác xem sao.'
                  : 'Ghi lại điều đầu tiên bạn không muốn quên.'}
              </p>
            </div>
          )}
        </div>
        {wide && <NoteEditorDialog open={open} onOpenChange={setOpen} note={editing} notebooks={notebooks} defaultNotebookId={defaultNotebookId} onSave={handleSaveNote} onDelete={deleteNote} embedded />}
      </div>}

      {!wide && <NoteEditorDialog
        open={open}
        onOpenChange={setOpen}
        note={editing}
        notebooks={notebooks}
        defaultNotebookId={defaultNotebookId}
        onSave={handleSaveNote}
        onDelete={deleteNote}
      />}

      <NotebookDialog
        open={notebookOpen}
        onOpenChange={setNotebookOpen}
        notebook={editingNotebook}
        onSave={handleSaveNotebook}
        onDelete={handleDeleteNotebook}
      />
    </div>
  );
}

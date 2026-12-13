import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { draftKey, withRevision, snapshot } from '@/lib/note-safety';
import { ListChecks, Pin, Trash2, Type } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import RichTextEditor from '@/components/notes/RichTextEditor';
import ChecklistEditor from '@/components/notes/ChecklistEditor';
import { cn } from '@/lib/utils';
import DOMPurify from 'dompurify';

const NO_NOTEBOOK = 'none';

export default function NoteEditorDialog({
  open,
  onOpenChange,
  note,
  notebooks = [],
  defaultNotebookId,
  onSave,
  onDelete,
  embedded = false,
}) {
  const [form, setForm] = useState({
    title: '',
    note_type: 'text',
    content: '',
    items: [],
    is_pinned: false,
    notebook_id: NO_NOTEBOOK,
  });
  const [tagsText, setTagsText] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const [error, setError] = useState('');
  const [draftStatus, setDraftStatus] = useState('');
  const [fullscreen, setFullscreen] = useState(false);
  const [baseline, setBaseline] = useState('');
  const [draftSession, setDraftSession] = useState('');
  const { user } = useAuth();
  const key = draftKey(user?.id || 'local', note?.id);
  const skipDraft = useRef(false);
  const current = JSON.stringify({ form, tagsText });
  const dirty = !!baseline && current !== baseline;

  useEffect(() => {
    if (!open) return;
    skipDraft.current = false;
    setError(''); setDraftStatus('');
    const initial = {
      title: note?.title ?? '',
      note_type: note?.note_type || 'text',
      content: note?.content ?? '',
      items: note?.items ?? [],
      is_pinned: note?.is_pinned ?? false,
      notebook_id: note?.notebook_id || defaultNotebookId || NO_NOTEBOOK,
    };
    const initialTags = (note?.tags ?? []).join(', ');
    setBaseline(JSON.stringify({ form: initial, tagsText: initialTags }));
    let draft;
    try { draft = JSON.parse(localStorage.getItem(key) || 'null'); } catch { setError('Không đọc được bản nháp trên máy.'); }
    const recover = draft?.form && typeof draft.tagsText === 'string';
    setForm(recover ? draft.form : initial);
    setTagsText(recover ? draft.tagsText : initialTags);
    if (recover) setDraftStatus('Đã khôi phục bản nháp trên máy; bấm Lưu để cập nhật ghi chú.');
    setDraftSession(key);
    setConfirming(false);
    setEditorKey((key) => key + 1);
  }, [open, note?.id, defaultNotebookId, key]);

  useEffect(() => {
    if (!open || !dirty || draftSession !== key) return;
    const saveDraft = () => {
      if (skipDraft.current) return;
      try { localStorage.setItem(key, JSON.stringify({ form, tagsText, saved_at: new Date().toISOString() })); setDraftStatus('Đã lưu bản nháp trên máy'); }
      catch { setError('Không lưu được bản nháp trên máy. Hãy xuất bản sao hoặc bấm Lưu ngay.'); }
    };
    const timer = setTimeout(saveDraft, 400);
    const beforeUnload = e => { saveDraft(); e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', beforeUnload);
    return () => { clearTimeout(timer); window.removeEventListener('beforeunload', beforeUnload); saveDraft(); };
  }, [open, dirty, current, key, draftSession]);

  const requestClose = value => {
    if (saving) return;
    if (!value && dirty && !window.confirm('Nội dung chưa được lưu vào ghi chú. Đóng và giữ bản nháp trên máy?')) return;
    onOpenChange(value);
  };

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleSave = async () => {
    if (saving) return;
    const items = form.items
      .filter((item) => item.text.trim())
      .map((item) => ({ ...item, text: item.text.trim() }));
    if (!form.title.trim() && !items.length && !form.content.replace(/<[^>]*>/g, '').trim() && !/<img\s/i.test(form.content)) return;

    setSaving(true);
    const tags = tagsText
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);

    setError('');
    try { await onSave(
      withRevision(note, {
        title: form.title.trim() || 'Ghi chú không tên',
        note_type: form.note_type,
        content: DOMPurify.sanitize(form.content || ''),
        items,
        tags,
        is_pinned: form.is_pinned,
        notebook_id: form.notebook_id === NO_NOTEBOOK ? null : form.notebook_id,
      }),
      note?.id
    );
      skipDraft.current = true;
      try { localStorage.removeItem(key); } catch { /* Saved note remains available. */ }
      onOpenChange(false);
    } catch { setError('Không lưu được ghi chú. Nội dung vẫn ở đây và trong bản nháp nếu bộ nhớ máy còn trống. Hãy thử lại.'); }
    finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (saving) return;
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setSaving(true); setError('');
    try { await onDelete(note.id); skipDraft.current = true; localStorage.removeItem(key); onOpenChange(false); }
    catch { setError('Không chuyển được ghi chú vào thùng rác. Hãy thử lại.'); }
    finally { setSaving(false); }
  };

  const typeOptions = [
    { key: 'text', label: 'Văn bản', icon: Type },
    { key: 'checklist', label: 'Checklist', icon: ListChecks },
  ];

  const Content = embedded ? 'section' : DialogContent;
  const Title = embedded ? 'h2' : DialogTitle;
  const panel = (
      <Content className={embedded ? 'surface-card flex min-w-0 flex-col self-start overflow-hidden' : cn('gap-0 border-border/80 bg-card p-0', fullscreen ? 'max-w-[96vw] h-[94vh] flex flex-col' : 'max-w-4xl')}>
        <DialogHeader className="hairline px-6 py-4">
          <Title className="font-display text-[1.05rem] font-medium">
            {note ? 'Sửa ghi chú' : 'Ghi chú mới'}
          </Title>
        </DialogHeader>
        <div className="flex flex-wrap items-center justify-between gap-2 px-6 pt-3 text-xs text-muted-foreground">
          <span role="status">{draftStatus || 'Bấm Lưu để cập nhật ghi chú'}</span>
          {!embedded && <button type="button" onClick={() => setFullscreen(v => !v)}>{fullscreen ? 'Thu nhỏ' : 'Mở rộng màn hình viết'}</button>}
        </div>

        <div className={cn('space-y-4 overflow-y-auto px-6 py-5', fullscreen ? 'flex-1 min-h-0' : 'max-h-[68vh]')}>
          <Input
            value={form.title}
            onChange={(event) => setField('title', event.target.value)}
            placeholder="Tiêu đề"
            className="h-auto rounded-none border-0 border-b border-border/70 bg-transparent px-0 py-1.5 font-display text-[1.15rem] shadow-none focus-visible:ring-0"
          />

          <div className="flex gap-1.5">
            {typeOptions.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => setField('note_type', key)}
                className={cn(
                  'flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[0.75rem] transition-colors',
                  form.note_type === key
                    ? 'border-primary/30 bg-primary/10 text-primary'
                    : 'border-border text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={1.9} />
                {label}
              </button>
            ))}
          </div>

          {form.note_type === 'text' ? (
            <RichTextEditor
              key={editorKey}
              initialValue={form.content}
              onChange={(html) => setForm((prev) => ({ ...prev, content: html }))}
            />
          ) : (
            <ChecklistEditor
              items={form.items}
              onChange={(items) => setForm((prev) => ({ ...prev, items }))}
            />
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            {!!notebooks.length && (
              <div className="space-y-1.5">
                <Label className="text-[0.72rem] uppercase tracking-[0.12em] text-muted-foreground">
                  Sổ ghi chú
                </Label>
                <Select
                  value={form.notebook_id}
                  onValueChange={(value) => setField('notebook_id', value)}
                >
                  <SelectTrigger className="bg-background/60">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_NOTEBOOK}>Chưa phân loại</SelectItem>
                    {notebooks.map((notebook) => (
                      <SelectItem key={notebook.id} value={notebook.id}>
                        {notebook.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1.5">
              <Label className="text-[0.72rem] uppercase tracking-[0.12em] text-muted-foreground">
                Thẻ
              </Label>
              <Input
                value={tagsText}
                onChange={(event) => setTagsText(event.target.value)}
                placeholder="công việc, cá nhân"
                className="bg-background/60"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setField('is_pinned', !form.is_pinned)}
            className={cn(
              'flex items-center gap-2 rounded-full border px-3 py-1.5 text-[0.75rem] transition-colors',
              form.is_pinned
                ? 'border-primary/30 bg-primary/10 text-primary'
                : 'border-border text-muted-foreground hover:text-foreground'
            )}
          >
            <Pin className="h-3.5 w-3.5" strokeWidth={2} />
            {form.is_pinned ? 'Đang ghim' : 'Ghim lên đầu'}
          </button>
          {!!note?.revisions?.length && <details className="rounded-lg border p-3 text-sm"><summary className="cursor-pointer">Lịch sử ({note.revisions.length} phiên bản)</summary>
            <div className="mt-2 space-y-2">{[...note.revisions].reverse().map((revision, index) => <button key={index} type="button" className="block text-left text-primary" onClick={() => {
              if (!window.confirm('Đưa phiên bản này vào trình soạn thảo? Bấm Lưu để xác nhận khôi phục.')) return;
              setForm({ ...snapshot(revision), notebook_id: revision.notebook_id || NO_NOTEBOOK });
              setTagsText((revision.tags || []).join(', ')); setEditorKey(v => v + 1);
            }}>{new Date(revision.saved_at).toLocaleString('vi-VN')} · {revision.title}</button>)}</div>
          </details>}
        </div>
        {error && <p role="alert" className="px-6 py-2 text-sm text-destructive">{error}</p>}

        <DialogFooter className="hairline border-b-0 border-t px-6 py-3.5 sm:justify-between">
          {note ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDelete}
              className={cn(
                'gap-1.5 text-destructive hover:text-destructive',
                confirming && 'bg-destructive/10'
              )}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {confirming ? 'Chuyển vào thùng rác?' : 'Thùng rác'}
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => requestClose(false)} disabled={saving}>
              Đóng
            </Button>
            <Button size="sm" onClick={handleSave} disabled={saving}>
              {saving ? 'Đang lưu…' : 'Lưu'}
            </Button>
          </div>
        </DialogFooter>
      </Content>
  );
  return embedded ? (open ? panel : null) : <Dialog open={open} onOpenChange={requestClose}>{panel}</Dialog>;
}

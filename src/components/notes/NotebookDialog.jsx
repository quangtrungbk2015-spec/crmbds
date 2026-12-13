import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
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
import { NOTEBOOK_COLORS, NOTEBOOK_COLOR_KEYS } from '@/components/notes/notebookColors';
import { cn } from '@/lib/utils';

export default function NotebookDialog({ open, onOpenChange, notebook, onSave, onDelete }) {
  const [name, setName] = useState('');
  const [color, setColor] = useState('clay');
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setName(notebook?.name ?? '');
    setColor(notebook?.color || 'clay');
    setConfirming(false);
    setError('');
  }, [open, notebook]);

  const handleSave = async () => {
    if (!name.trim() || saving) return;
    setSaving(true);
    setError('');
    try { await onSave({ name: name.trim(), color }, notebook?.id); onOpenChange(false); }
    catch { setError('Không lưu được sổ ghi chú. Hãy thử lại.'); }
    finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (saving) return;
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setSaving(true); setError('');
    try { await onDelete(notebook.id); onOpenChange(false); }
    catch { setError('Không xóa được sổ. Những ghi chú đã chuyển vẫn nằm ở Chưa phân loại.'); }
    finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={value => { if (!saving) onOpenChange(value); }}>
      <DialogContent className="max-w-sm gap-0 border-border/80 bg-card p-0">
        <DialogHeader className="hairline px-5 py-4">
          <DialogTitle className="font-display text-[1rem] font-medium">
            {notebook ? 'Sổ ghi chú' : 'Sổ ghi chú mới'}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 px-5 py-4">
          <div className="space-y-1.5">
            <Label htmlFor="notebook-name" className="text-[0.75rem] text-muted-foreground">
              Tên sổ
            </Label>
            <Input
              id="notebook-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ví dụ: Công việc"
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-[0.75rem] text-muted-foreground">Màu</Label>
            <div className="flex gap-2">
              {NOTEBOOK_COLOR_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setColor(key)}
                  aria-label={`Màu ${key}`}
                  className={cn(
                    'h-6 w-6 rounded-full ring-offset-2 ring-offset-card transition-all',
                    NOTEBOOK_COLORS[key],
                    color === key ? 'ring-2 ring-foreground/40' : 'hover:scale-110'
                  )}
                />
              ))}
            </div>
          </div>
        </div>

        {error && <p role="alert" className="px-5 py-2 text-sm text-destructive">{error}</p>}
        <DialogFooter className="hairline border-b-0 border-t px-5 py-3 sm:justify-between">
          {notebook ? (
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
              {confirming ? 'Xoá sổ này?' : 'Xoá'}
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              Huỷ
            </Button>
            <Button size="sm" onClick={handleSave} disabled={saving || !name.trim()}>
              {saving ? 'Đang lưu…' : 'Lưu'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

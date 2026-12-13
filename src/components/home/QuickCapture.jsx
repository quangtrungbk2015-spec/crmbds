import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function QuickCapture({ onSave }) {
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async () => {
    const text = value.trim();
    if (!text || saving) return;
    setSaving(true);
    setError('');
    try { await onSave?.(text); setValue(''); }
    catch { setError('Không lưu được. Nội dung vẫn được giữ để bạn thử lại.'); }
    finally { setSaving(false); }
  };

  return (
    <div className="surface-card p-4">
      <p className="text-[0.68rem] uppercase tracking-[0.16em] text-muted-foreground">Ghi nhanh</p>
      <textarea
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Một ý vừa lóe lên trong đầu…"
        rows={3}
        className="mt-2 w-full resize-none bg-transparent text-[0.88rem] leading-relaxed outline-none placeholder:text-muted-foreground/60"
      />
      <div className="mt-1 flex items-center justify-between">
        {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
        <span className="text-[0.68rem] text-muted-foreground">Lưu vào Ghi chú</span>
        <Button size="sm" onClick={handleSave} disabled={!value.trim() || saving} className="gap-1.5">
          <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
          Thêm
        </Button>
      </div>
    </div>
  );
}

import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { snapshot } from '@/lib/note-safety';
import DOMPurify from 'dompurify';

export default function NoteBackup({ notes, notebooks, createNote }) {
  const input = useRef(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const exportBackup = () => {
    const blob = new Blob([JSON.stringify({ format: 'so-tay-backup', version: 1, exported_at: new Date().toISOString(), notes, notebooks }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url;
    a.download = `so-tay-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage('Đã xuất bản sao gồm ghi chú, lịch sử và danh sách sổ.');
  };
  const importBackup = async e => {
    const file = e.target.files?.[0]; e.target.value = ''; if (!file) return;
    let saved = 0; setBusy(true); setMessage('');
    try {
      if (file.size > 20 * 1024 * 1024) throw new Error('Tệp vượt quá 20 MB.');
      const data = JSON.parse(await file.text());
      if (data.format !== 'so-tay-backup' || data.version !== 1 || !Array.isArray(data.notes) || data.notes.length > 1000 || data.notes.some(n => !n || typeof n.title !== 'string' || typeof n.content !== 'string' || (n.items && (!Array.isArray(n.items) || n.items.some(i => !i || typeof i.text !== 'string'))))) throw new Error('Tệp sao lưu không hợp lệ.');
      if (!window.confirm(`Nhập ${data.notes.length} ghi chú thành các bản sao mới? Ghi chú sẽ nằm ở Chưa phân loại; tên sổ cũ được thêm vào thẻ.`)) return;
      const names = new Map((data.notebooks || []).map(n => [n.id, n.name]));
      for (const note of data.notes) {
        const payload = snapshot(note);
        payload.content = DOMPurify.sanitize(payload.content);
        payload.tags = [...new Set([...(Array.isArray(note.tags) ? note.tags.filter(t => typeof t === 'string') : []), ...(names.get(note.notebook_id) ? [String(names.get(note.notebook_id))] : [])])];
        payload.notebook_id = ''; payload.note_type = note.note_type === 'checklist' ? 'checklist' : 'text';
        await createNote(payload); saved++;
      }
      setMessage(`Đã nhập ${saved} ghi chú mới.`);
    } catch (err) { setMessage(`Đã nhập ${saved} ghi chú. ${err.message || 'Nhập thất bại; kiểm tra kết nối trước khi thử tiếp.'}`); }
    finally { setBusy(false); }
  };
  return <div className="space-y-2"><div className="flex flex-wrap gap-2">
    <Button variant="outline" size="sm" onClick={exportBackup}>Xuất sao lưu</Button>
    <Button variant="outline" size="sm" disabled={busy} onClick={() => input.current.click()}>{busy ? 'Đang nhập…' : 'Nhập sao lưu'}</Button>
    <input ref={input} hidden type="file" accept="application/json,.json" onChange={importBackup} />
  </div>{message && <p role="status" className="text-xs text-muted-foreground">{message}</p>}</div>;
}

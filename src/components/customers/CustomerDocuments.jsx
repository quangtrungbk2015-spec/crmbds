import { useRef, useState } from 'react';
import { FileText, FileImage, Upload, ExternalLink, Trash2, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCustomerDocuments } from '@/hooks/useCustomers';
import { isLocalPreview } from '@/lib/preview-mode';
import { formatDate } from '@/lib/customers';
import { DOC_CATEGORIES, DOC_MAX_BYTES, DOC_MIME_TYPES, formatBytes, validateDocumentFile } from '@/lib/customer-profile';

const ACCEPT = Object.keys(DOC_MIME_TYPES).join(',');
const maxBytes = isLocalPreview ? 1024 * 1024 : DOC_MAX_BYTES;

export default function CustomerDocuments({ customerId, owned = false }) {
  const { documents, isPending, error: loadError, upload, remove, openUrl } = useCustomerDocuments(customerId);
  const fileInput = useRef(null);
  const [file, setFile] = useState(/** @type {File | null} */ (null));
  const [category, setCategory] = useState('giay_to_ca_nhan');
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  function pick(e) {
    const chosen = e.target.files?.[0] || null; setError(''); setStatus('');
    const invalid = chosen ? validateDocumentFile(chosen, maxBytes) : '';
    if (invalid) { setError(invalid); setFile(null); e.target.value = ''; return; }
    setFile(chosen);
    if (chosen && !title.trim()) setTitle(chosen.name.replace(/\.[^.]+$/, '').slice(0, 200));
  }
  async function submit(e) {
    e.preventDefault(); setError(''); setStatus('');
    if (!file) return setError('Hãy chọn tệp.');
    if (!title.trim()) return setError('Hãy đặt tên tài liệu.');
    try {
      await upload.mutateAsync({ file, category, title: title.trim() });
      setFile(null); setTitle(''); if (fileInput.current) fileInput.current.value = '';
      setStatus('Đã tải lên tài liệu.');
    } catch (err) { setError(err?.message?.includes('MB') ? err.message : 'Không tải lên được. Kiểm tra kết nối và định dạng tệp rồi thử lại.'); }
  }
  async function view(doc) {
    // Open the tab synchronously so popup blockers allow it, then point it at the short-lived link.
    const tab = window.open('', '_blank');
    try {
      const url = await openUrl(doc.file_path);
      if (tab) { tab.opener = null; tab.location.href = url; } else window.location.assign(url);
    } catch { tab?.close(); setError('Không mở được tệp. Có thể tệp đã bị xóa hoặc mất kết nối.'); }
  }
  async function del(doc) {
    if (!window.confirm(`Xóa tài liệu "${doc.title}"? Tệp sẽ bị xóa vĩnh viễn.`)) return;
    setError('');
    try { await remove.mutateAsync(doc); } catch { setError('Không xóa được tài liệu.'); }
  }

  const groups = Object.entries(DOC_CATEGORIES).map(([key, label]) => [key, label, documents.filter(d => d.category === key)]).filter(([, , list]) => list.length);
  return <section className="surface-card space-y-4 p-5">
    <div><h2 className="text-[1.05rem] font-medium">Tài liệu của khách</h2>
      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground"><Lock className="h-3 w-3" />Lưu riêng tư: chỉ bạn{owned ? '' : ' (người tạo)'} và admin mở được; liên kết xem tự hết hạn sau 5 phút.</p></div>

    {owned && <form onSubmit={submit} className="space-y-3 rounded-xl border border-dashed p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">Loại tài liệu<select className="mt-1 w-full rounded-lg border bg-background p-2 text-base sm:text-sm" value={category} onChange={e => setCategory(e.target.value)}>
          {Object.entries(DOC_CATEGORIES).map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select></label>
        <label className="block text-sm">Tên tài liệu<Input maxLength={200} placeholder="Ví dụ: CCCD mặt trước, HĐ đặt cọc" value={title} onChange={e => setTitle(e.target.value)} /></label>
      </div>
      <label className="block text-sm">Tệp (PDF, ảnh, Word, Excel · tối đa {Math.round(maxBytes / 1024 / 1024)} MB)
        <input ref={fileInput} type="file" accept={ACCEPT} onChange={pick} className="mt-1 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-secondary file:px-3 file:py-2 file:text-sm" /></label>
      <Button disabled={upload.isPending || !file} className="gap-1.5"><Upload className="h-4 w-4" />{upload.isPending ? 'Đang tải lên…' : 'Tải lên'}</Button>
    </form>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <p aria-live="polite" className="text-sm text-primary">{status}</p>

    {isPending ? <p className="text-sm">Đang tải…</p> : loadError ? <p role="alert" className="text-sm text-destructive">Không tải được danh sách tài liệu.</p> :
      !groups.length ? <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
        Chưa có tài liệu. Lưu CCCD, hợp đồng đặt cọc, sổ hồng… để tra lại nhanh khi làm hồ sơ.</p> :
      groups.map(([key, label, list]) => <div key={key} className="space-y-2">
        <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label} · {list.length}</h3>
        <ul className="divide-y divide-border/70 rounded-xl border border-border/70">{list.map(d => {
          const Icon = d.mime_type?.startsWith('image/') ? FileImage : FileText;
          return <li key={d.id} className="flex items-center gap-3 p-3">
            <Icon className="h-5 w-5 shrink-0 text-primary" strokeWidth={1.8} />
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{d.title}</p>
              <p className="truncate text-xs text-muted-foreground">{[d.file_name, formatBytes(d.size_bytes), formatDate((d.created_date || '').slice(0, 10))].filter(Boolean).join(' · ')}</p>
              {d.notes && <p className="text-xs text-muted-foreground">{d.notes}</p>}</div>
            <Button size="sm" variant="outline" className="gap-1" onClick={() => view(d)} aria-label={`Mở ${d.title}`}><ExternalLink className="h-3.5 w-3.5" />Mở</Button>
            {owned && <Button size="sm" variant="ghost" disabled={remove.isPending} onClick={() => del(d)} aria-label={`Xóa ${d.title}`}><Trash2 className="h-3.5 w-3.5" /></Button>}
          </li>;
        })}</ul>
      </div>)}
  </section>;
}

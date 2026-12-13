import { useEffect, useMemo, useRef, useState } from 'react';
import DOMPurify from 'dompurify';
import { uploadNoteImage, refreshPrivateImages } from '@/lib/private-images';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';

export default function RichTextEditor({ initialValue = '', onChange }) {
  const quillRef = useRef(null);
  const [error, setError] = useState('');
  const [initialHtml, setInitialHtml] = useState(null);
  useEffect(() => {
    let active = true;
    refreshPrivateImages(DOMPurify.sanitize(initialValue)).then(html => { if (active) setInitialHtml(html); }).catch(() => {
      if (active) { setError('Không tải được ảnh riêng tư. Hãy mở lại ghi chú khi có kết nối.'); setInitialHtml(DOMPurify.sanitize(initialValue)); }
    });
    return () => { active = false; };
  }, []);

  const imageHandler = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      setError('');
      try {
      const image = await uploadNoteImage(file);
      const quill = quillRef.current?.getEditor();
      if (!quill) return;
      const range = quill.getSelection(true) || { index: quill.getLength() };
      quill.insertEmbed(range.index, 'image', image, 'user');
      quill.setSelection(range.index + 1);
      } catch (err) { setError(err.message || 'Không chèn được ảnh. Hãy kiểm tra kết nối và thử lại.'); }
    };
    input.click();
  };

  const modules = useMemo(
    () => ({
      toolbar: {
        container: [
          [{ header: [1, 2, 3, false] }],
          ['bold', 'italic', 'underline', 'strike'],
          [{ list: 'ordered' }, { list: 'bullet' }, { list: 'check' }],
          ['blockquote', 'code-block'],
          ['link', 'image'],
          ['clean'],
        ],
        handlers: { image: imageHandler },
      },
    }),
    []
  );

  return (
    <div className="note-editor rounded-lg overflow-hidden">
      {error && <p role="alert" className="p-2 text-sm text-destructive">{error}</p>}
      {initialHtml === null ? <p className="p-4 text-sm">Đang mở nội dung…</p> : <ReactQuill
        ref={quillRef}
        theme="snow"
        defaultValue={initialHtml}
        onChange={(html, _delta, source) => { if (source === 'user') onChange(html); }}
        modules={modules}
        placeholder="Bắt đầu viết… dùng thanh công cụ để in đậm, tạo tiêu đề, danh sách hoặc chèn ảnh."
      />}
    </div>
  );
}

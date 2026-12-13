import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
export default function InstallApp() {
  const [prompt, setPrompt] = useState(null);
  const [installed, setInstalled] = useState(() => window.matchMedia('(display-mode: standalone)').matches);
  useEffect(() => {
    const before = e => { e.preventDefault(); setPrompt(e); };
    const done = () => { setInstalled(true); setPrompt(null); };
    window.addEventListener('beforeinstallprompt', before); window.addEventListener('appinstalled', done);
    return () => { window.removeEventListener('beforeinstallprompt', before); window.removeEventListener('appinstalled', done); };
  }, []);
  return <div className="surface-card space-y-3 p-5"><h2 className="font-medium">Cài Sổ Tay</h2>
    <p className="text-sm text-muted-foreground">{installed ? 'Ứng dụng đang mở ở chế độ cài đặt.' : 'Trên bản đã phát hành qua HTTPS, dùng nút Cài ứng dụng trong Edge/Chrome. Trên iPhone, chọn Chia sẻ → Thêm vào màn hình chính.'}</p>
    {prompt && <Button onClick={async () => { await prompt.prompt(); await prompt.userChoice; setPrompt(null); }}>Cài ứng dụng</Button>}
    <p className="text-xs text-muted-foreground">Cài đặt giúp mở app như một cửa sổ riêng. Nhắc hẹn khi đóng app vẫn chưa được hỗ trợ.</p>
  </div>;
}

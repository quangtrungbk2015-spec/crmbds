import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { isLocalPreview } from '@/lib/preview-mode';
export default function NotificationSettings() {
  const [permission, setPermission] = useState(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);
  return <div className="my-4 rounded-xl border bg-card p-4 text-sm">
    <p className="font-medium">Thông báo nhắc hẹn</p>
    <p className="mt-1 text-muted-foreground">{isLocalPreview ? 'Bản xem thử không phát thông báo hẹn; nhắc sinh nhật khách chỉ hiện trong app.' : 'Giữ app mở để nhận nhắc hẹn. Khi đóng app hoặc máy ngủ, thông báo chưa được bảo đảm.'}</p>
    <p className="mt-1 text-muted-foreground">Sinh nhật khách được nhắc từ 8 giờ sáng hôm trước và trong ngày.</p>
    {!isLocalPreview && permission === 'default' && <Button size="sm" variant="outline" className="mt-2" onClick={async () => { try { setPermission(await Notification.requestPermission()); } catch { setPermission('unsupported'); } }}>Bật thông báo trên máy này</Button>}
    {permission === 'denied' && <p className="mt-2">Thông báo đã bị chặn. Bạn có thể bật lại trong quyền của trang trên trình duyệt.</p>}
    {permission === 'granted' && <p className="mt-2 text-primary">Đã cho phép thông báo trên trình duyệt này.</p>}
    {permission === 'unsupported' && <p className="mt-2">Trình duyệt này không hỗ trợ thông báo hệ thống.</p>}
  </div>;
}

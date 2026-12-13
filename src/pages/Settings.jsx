import { Link } from 'react-router-dom';
import InstallApp from '@/components/InstallApp';
import NotificationSettings from '@/components/NotificationSettings';
import OfflineSettings from '@/components/offline/OfflineSettings';
import { useAuth } from '@/lib/AuthContext';
import { isLocalPreview } from '@/lib/preview-mode';
import { Button } from '@/components/ui/button';
export default function Settings() {
  const { user, logout } = useAuth();
  return <main className="mx-auto max-w-3xl space-y-5 px-5 py-10 pb-28"><h1 className="text-3xl">Cài đặt</h1>
    <section className="surface-card space-y-2 p-5"><h2 className="font-medium">Tài khoản</h2><p>{user?.full_name}</p><p className="text-sm text-muted-foreground">{user?.email}</p>
      {!isLocalPreview && <><Link to="/mfa" className="block text-sm text-primary underline">Bảo mật và xác thực hai bước</Link><Button variant="outline" onClick={() => logout()}>Đăng xuất</Button></>}
    </section>
    <InstallApp /><OfflineSettings /><NotificationSettings />
    <section className="surface-card space-y-3 p-5"><h2 className="font-medium">Dữ liệu và quyền riêng tư</h2><p className="text-sm text-muted-foreground">Dữ liệu lưu trên máy chủ Supabase và đồng bộ giữa các thiết bị. Khi bật offline, một bản sao nằm trên máy này cho đến khi tắt offline hoặc đăng xuất. Hãy xuất sao lưu ghi chú định kỳ; bản xem thử chỉ lưu trên trình duyệt.</p>
      <Link to="/ghi-chu" className="text-sm text-primary underline">Sao lưu và quản lý ghi chú</Link>
      <p className="text-sm text-muted-foreground">Ảnh chèn mới được lưu trong bucket riêng tư của Supabase. Ảnh từ dịch vụ cũ cần được chuyển riêng. Ghi chú chỉ hiển thị cho người tạo; công việc được chia sẻ sau khi người nhận chấp nhận lời mời.</p>
    </section>
    <p className="text-xs text-muted-foreground">Sổ Tay 0.1.0 · {isLocalPreview ? 'Môi trường xem thử' : 'Môi trường kết nối máy chủ'}</p>
  </main>;
}

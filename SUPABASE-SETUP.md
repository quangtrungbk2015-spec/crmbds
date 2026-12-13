# Kết nối Supabase Free
## 1. Tạo project
Mở https://supabase.com/dashboard và tạo project mới trên gói Free.
Đặt mật khẩu database mạnh và giữ riêng. Chọn vùng gần người dùng, ví dụ Singapore nếu có.
Không cần gửi mật khẩu database hoặc service_role/secret key cho app.

## 2. Tạo dữ liệu và phân quyền
Trong SQL Editor, mở truy vấn mới, dán toàn bộ:
supabase/migrations/202611090001_initial.sql
Chạy một lần trên project mới. Tệp tạo bảng, trigger, RLS, private bucket và Realtime.
Nếu đã dùng project có dữ liệu/tên bảng trùng, cần kiểm tra migration trước, không chạy đè.

## 3. Cấu hình đăng nhập
Authentication → URL Configuration:
- Site URL: http://localhost:5173 khi thử trên máy.
- Redirect URLs: http://localhost:5173/auth/callback và http://localhost:5173/reset-password.
- Khi triển khai, thêm hai đường dẫn tương ứng trên tên miền HTTPS và đổi Site URL.
Bật Email provider và xác minh email. Kiểm tra email mẫu có chứa liên kết xác nhận.
Google là tùy chọn: chỉ bật VITE_GOOGLE_LOGIN=true sau khi cấu hình Google provider thành công.
SMTP mặc định của Supabase có giới hạn người nhận/tốc độ; để mời cả team dùng email thật,
cần cấu hình SMTP phù hợp theo hướng dẫn trong dashboard. Không tắt xác minh chỉ để bỏ qua lỗi gửi email.

## 4. Điền cấu hình công khai
Project Settings → API / API Keys, lấy Project URL và Publishable key.
Sao chép .env.example thành .env.local:
VITE_SUPABASE_URL=https://PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
VITE_LOCAL_PREVIEW=false
VITE_GOOGLE_LOGIN=false

Có thể dùng anon key kiểu JWT cũ qua VITE_SUPABASE_ANON_KEY.
Không dùng service_role hoặc sb_secret_. Những khóa này phải ở máy chủ, không nằm trong frontend.
Đổi env cần khởi động lại Vite.
Dừng server preview rồi chạy npm run dev để dùng dữ liệu thật.

## 5. Thử bằng hai tài khoản
Đăng ký A và B, xác minh email. A tạo ghi chú và công việc.
A thêm B vào Thành viên với đúng email, sao chép lời mời để gửi riêng cho B.
B mở liên kết và đăng nhập để chấp nhận. Các việc đã giao cho liên hệ đó sẽ hiện cho B.
B chỉ cập nhật tiến độ; A chỉnh nội dung/người nhận.
A xóa B khỏi danh sách: quyền đọc việc cũ của B phải được thu hồi.
Mỗi người được tạo danh sách tối đa 4 thành viên khác.
TOTP bật từ Cài đặt → xác thực hai bước; database yêu cầu aal2 khi đã bật TOTP.

## 6. Dữ liệu cũ
- Bản xem thử dùng localStorage riêng, không tự chuyển dữ liệu vào cloud.
- Trong bản xem thử, xuất JSON; ở bản thật, đăng nhập rồi nhập JSON thành bản sao.
- Sổ cũ được chuyển thành thẻ; ghi chú mới nhập ở Chưa phân loại.
- Ảnh Base44 cũ cần tải và chèn lại; URL ký cũ có thể hết hạn.
- Tài khoản Supabase đăng ký mới; không sao chép mật khẩu Base44.
- Liên kết mời có mã bí mật: chỉ gửi đúng người nhận, và dùng tên miền app thật khi team dùng từ xa.

## 7. Phát hành
Chạy npm run build:release, triển khai dist/ lên hosting hỗ trợ SPA fallback về index.html.
Cấu hình env trước build và cập nhật Auth redirect URLs.
Kiểm thử thực tế auth, storage, Realtime, phân quyền trên Supabase trước khi cho team dùng.
Free có thể tạm dừng khi ít hoạt động; Resume tại dashboard để khôi phục.
Xuất bản sao dữ liệu và ảnh riêng định kỳ. Bản sao lưu ghi chú JSON không tải kèm byte của ảnh cloud.

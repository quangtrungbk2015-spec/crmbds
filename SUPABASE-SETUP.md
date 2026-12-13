# Kết nối Supabase Free
## 1. Tạo project
Mở https://supabase.com/dashboard và tạo project mới trên gói Free.
Đặt mật khẩu database mạnh và giữ riêng. Chọn vùng gần người dùng, ví dụ Singapore nếu có.
Không cần gửi mật khẩu database hoặc service_role/secret key cho app.

## 2. Tạo dữ liệu và phân quyền
Trong SQL Editor, mở truy vấn mới, dán toàn bộ:
supabase/migrations/202611090001_initial.sql
Chạy một lần trên project mới. Tệp tạo bảng, trigger, RLS, private bucket và Realtime.
Sau đó chạy tiếp, cũng một lần: supabase/migrations/202612130001_customers.sql
(bảng khách hàng kèm chân dung: mức quan tâm, mục đích, độ tuổi, nghề nghiệp, gia đình, người quyết định,
cách thanh toán, thời gian cần, điều kiện cần có/loại trừ, kênh và giờ liên hệ, cách tiếp cận;
bảng customer_interactions lưu lịch sử tương tác và tự cập nhật ngày liên hệ gần nhất/hẹn liên hệ lại;
thông tin liên hệ (giới tính, ngày sinh, nơi ở); bảng customer_properties (danh mục BĐS: quan tâm, đã xem, đang sở hữu, ký gửi, đã giao dịch);
bảng customer_documents và bucket riêng tư customer-files (≤10 MB; PDF, PNG/JPEG/WebP, Word, Excel) cho giấy tờ, hợp đồng của khách.
Tệp nằm ở <user_id>/<customer_id>/…; chỉ người tạo được tải lên/xóa, admin chỉ mở xem; liên kết xem là signed URL 5 phút.
liên kết khách với lịch hẹn/công việc và bảng admin).
Tệp này đã được sửa trước lần triển khai đầu tiên. Nếu bản nháp cũ từng chạy trên project thử, hãy xóa bảng customers và app_admins rồi chạy lại.
Admin chỉ đọc khách và lịch sử tương tác của người khác; lịch hẹn và công việc của người tạo không hiển thị với admin.

### Chỉ định admin (tùy chọn)
Admin là một tài khoản duy nhất được xem khách hàng của mọi người (chỉ xem, không sửa).
Đăng ký tài khoản đó trong app trước, rồi chạy trong SQL Editor:
  insert into public.app_admins(user_id) select id from auth.users where email='email-cua-admin@example.com';
Bảng chỉ nhận một dòng. Đổi admin: delete from public.app_admins; rồi chạy lại lệnh trên với email mới.
Trình duyệt không thể tự cấp quyền admin. Nếu admin đã bật TOTP, cần xác minh hai bước mới xem được.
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

### Đưa lên Cloudflare Pages (miễn phí) và cài trên điện thoại, máy tính
1. Đăng nhập dash.cloudflare.com → Workers & Pages → Create → tab Pages → Connect to Git.
   Cho phép Cloudflare đọc repo GitHub (có thể chỉ chọn repo crmbds), rồi chọn repo.
2. Set up builds and deployments:
   - Production branch: main
   - Framework preset: None
   - Build command: npm run build:release
   - Build output directory: dist
3. Environment variables (cho Production): VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY (lấy ở mục 4),
   VITE_LOCAL_PREVIEW=false, VITE_GOOGLE_LOGIN=false. Không thêm service_role/secret key.
   Phiên bản Node lấy từ tệp .node-version (22) trong repo.
4. Save and Deploy. Tên miền có dạng https://TEN-DU-AN.pages.dev (có thể gắn tên miền riêng ở Custom domains).
   Cloudflare tự mở index.html cho mọi đường dẫn (vd. /khach-hang/…) vì dist/ không có 404.html.
5. Supabase → Authentication → URL Configuration: Site URL = https://TEN-DU-AN.pages.dev, thêm Redirect URLs
   https://TEN-DU-AN.pages.dev/auth/callback và https://TEN-DU-AN.pages.dev/reset-password.
6. Máy tính: mở trang bằng Edge/Chrome → biểu tượng Cài đặt ứng dụng trên thanh địa chỉ (hoặc Cài đặt → Cài Sổ Tay).
   App có icon ở Start menu/taskbar và mở trong cửa sổ riêng.
7. Điện thoại: Android Chrome → menu → Thêm vào màn hình chính; iPhone Safari → Chia sẻ → Thêm vào MH chính.
Mỗi lần git push lên main, Cloudflare tự build lại; nhánh khác tạo bản xem trước ở địa chỉ riêng.
Build chạy npm run build:release nên sẽ dừng nếu thiếu biến Supabase hoặc test không đạt; xem log ở mục Deployments.
Mỗi lần deploy bản mới, app đã cài hiện lời nhắc cập nhật.

### Dùng offline trên máy tính
Cài đặt → Dùng offline trên máy này → Bật. App tải ghi chú, sổ, lịch hẹn, công việc, thành viên, khách hàng,
tương tác, BĐS và danh sách tài liệu vào IndexedDB của máy (mỗi tài khoản một kho, xóa khi tắt offline hoặc đăng xuất).
- Khi mất mạng vẫn mở app (đã cài hoặc đã mở ít nhất một lần), xem và thêm/sửa/xóa; thay đổi chờ trong hàng đợi.
- Có mạng lại, hàng đợi gửi theo thứ tự, rồi tải các thay đổi từ máy khác (đồng bộ mỗi 30 giây khi app đang mở).
- Chỉ gửi trường đã sửa: hai máy sửa hai trường khác nhau thì giữ cả hai; cùng một trường thì bản gửi sau thắng.
- Thay đổi máy chủ từ chối (vd. mục đã bị xóa ở máy khác, hết quyền) hiện ở Cài đặt để Thử lại hoặc Bỏ.
- Vẫn cần mạng: đăng nhập lần đầu, TOTP, tải/mở tài liệu và ảnh, mời thành viên. Xóa khách có tài liệu cần mạng.
- Chỉ bật trên máy riêng: IndexedDB không mã hóa riêng, được bảo vệ bởi tài khoản Windows.
Cấu hình env trước build và cập nhật Auth redirect URLs.
Kiểm thử thực tế auth, storage, Realtime, phân quyền trên Supabase trước khi cho team dùng.
Free có thể tạm dừng khi ít hoạt động; Resume tại dashboard để khôi phục.
Xuất bản sao dữ liệu và ảnh riêng định kỳ. Bản sao lưu ghi chú JSON không tải kèm byte của ảnh cloud.

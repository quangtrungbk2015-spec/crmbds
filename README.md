# Sổ Tay
Ứng dụng ghi chú, lịch âm dương và công việc cho cá nhân/team tối đa 5 người.
Backend hiện dùng Supabase; không còn cần SDK, plugin hoặc CLI Base44.

## Chạy
1. npm install
2. Làm theo SUPABASE-SETUP.md để tạo project và chạy migration.
3. Sao chép .env.example thành .env.local, điền Project URL và publishable key.
4. npm run dev — dữ liệu thật theo tài khoản Supabase.
5. npm run dev:preview — dữ liệu mẫu trên trình duyệt, không đồng bộ cloud.

Đưa lên mạng, cài thành app trên điện thoại/máy tính và bật offline: xem SUPABASE-SETUP.md mục 7.
Mã offline: src/api/offline/ (engine.js: kho trên máy + hàng đợi; idb.js: IndexedDB; index.js: bật/tắt theo máy).

## Kiểm tra
- npm run check: lint, typecheck, kiểm thử đơn vị và PostgreSQL/RLS.
- npm run build: tạo dist/ cùng PWA.
- npm run build:release: kiểm tra cấu hình, chạy check và build.
- npm run preview: xem bản build; khác với chế độ dữ liệu mẫu dev:preview.

Ảnh mới dùng private bucket; ghi chú chỉ người tạo đọc được.
Giao việc dùng liên kết mời; không liệt kê tất cả tài khoản của ứng dụng.
Tài khoản cũ Base44 và mật khẩu không tự chuyển sang Supabase.

Mã lịch âm và giao diện có lịch sử trong thư mục base44/; đó không phải backend đang sử dụng.
Xem RELEASE.md để biết các giới hạn và điều kiện phát hành.

Khách hàng: thông tin liên hệ, chân dung kèm bản mô tả tự động (chép/chia sẻ), lịch sử tương tác, danh mục bất động sản, tài liệu riêng tư (giấy tờ, hợp đồng), pipeline theo giai đoạn; chỉ người tạo và một admin (chỉ xem) thấy.
Bản xem thử: đặt localStorage 'so-tay-preview-admin' = '1' rồi tải lại để thử giao diện admin (xem khách của tài khoản khác, chỉ đọc).

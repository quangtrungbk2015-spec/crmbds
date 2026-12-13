# Sổ Tay — Supabase migration
## Đã chuyển trên mã nguồn
- SDK Supabase, đăng nhập email/Google tùy chọn, xác nhận email, quên/đổi mật khẩu, TOTP.
- notes, notebooks, tasks, appointments, team_members, profiles; RLS và trigger kiểm soát thay đổi.
- Lời mời theo tài khoản, khóa email nếu có, tối đa 5 người gồm chủ danh sách.
- Gỡ thành viên sẽ thu hồi quyền các việc đã giao.
- Ảnh mới lưu private bucket theo thư mục user ID; URL ký 1 giờ.
- Realtime và polling dự phòng; PWA giữ nguyên.
- Plugin và SDK Base44 đã gỡ khỏi phụ thuộc chạy app.
- Bản code/auth cũ giữ tại legacy-base44/ và schema cũ tại base44/ để đối chiếu, không còn dùng lúc chạy.

## Điều kiện đưa lên cloud
Cần Project URL, publishable/anon key và chạy migration trên project Supabase.
Bộ kiểm thử PostgreSQL trên máy mô phỏng auth.uid/JWT/roles; không thay thế kiểm thử Supabase thật.
Chưa tự chuyển dữ liệu hoặc tài khoản từ Base44.
Theo SUPABASE-SETUP.md, thử hai tài khoản trước khi phát hành.

## Còn giới hạn
- Chưa có hàng đợi đồng bộ ngoại tuyến hoàn chỉnh; bản nháp vẫn lưu trên thiết bị.
- Chưa có giải quyết xung đột nguyên tử khi nhiều máy cùng sửa ghi chú.
- Thông báo hẹn vẫn cần app mở; PWA không bảo đảm nhắc khi app đóng hoặc máy ngủ.
- Ảnh ký được làm mới khi mở ghi chú; nếu mở lâu quá một giờ, cần mở lại.
- Chưa có giám sát lỗi/tải, khôi phục tài khoản bị mất TOTP hoặc chính sách vận hành.
- Còn cảnh báo thư viện npm mức thấp/trung bình; cần tiếp tục đánh giá trước mở đăng ký đại trà.

# Roadmap – MinMin Video Studio

## Khảo sát tham chiếu (đã thực hiện)
- Đã khảo sát tĩnh HELIAI 1.3.4; đã thu dữ liệu UI Automation ở 12 trạng thái màn hình trong V4.
- Dữ liệu UIA chưa xác minh được tác vụ AI, xử lý job, API provider hoặc màn hình thực thi workflow.
- Không commit file gốc, cookies, keys, ảnh tài khoản, hoặc bộ khảo sát chưa làm sạch.

## Sprint 1 (scaffold – cần test Windows)
- [x] Electron desktop shell, dark UI, điều hướng 5 module AI.
- [x] Tạo/sửa/xóa/tìm workflow.
- [x] Lưu JSON cục bộ qua IPC có validation và lưu file tạm.
- [x] Chọn thư mục xuất bằng native dialog.
- [ ] Kiểm thử thủ công trên Windows (chưa thực hiện trong môi trường người dùng).
- [ ] Unit/e2e tests; CI và gói cài đặt.
- [ ] UI phù hợp bổ sung theo workflow tham chiếu sau khi kiểm chứng.

## Sprint 2
- Ghép/cắt video thật qua FFmpeg (kiểm tra đường dẫn, codec, tiến độ và lỗi).
- Quản lý tác vụ media, lịch sử công việc.
- Tách storage schema, migration và test.

## Sprint 3
- Adapter cho nhà cung cấp AI qua API chính thức và được cấp quyền.
- Kho bí mật an toàn; OAuth nếu phù hợp; kiểm soát ngân sách.
- Job queue, retry/cancel, polling/webhooks, tải kết quả, log.

## Acceptance
- Không giả lập job AI là job thật.
- Không gọi endpoint nội bộ hoặc vượt captcha của nhà cung cấp.
- Không phát hành binary trước khi kiểm thử bảo mật, bản quyền và chức năng.

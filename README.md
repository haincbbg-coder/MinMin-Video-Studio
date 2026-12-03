# MinMin Video Studio

Ứng dụng Windows độc lập phục vụ quản lý workflow sáng tạo AI và xử lý media.

## Trạng thái

**Sprint 1 – nền tảng chạy được.** Hiện có giao diện desktop, tạo/sửa/xóa workflow và lưu dữ liệu cục bộ. **Chưa kết nối AI, chưa chạy job tạo video, chưa tích hợp FFmpeg.** Không mô phỏng kết quả AI thành kết quả thật.

## Chạy trên Windows

Yêu cầu Node.js LTS và npm.

```powershell
git clone https://github.com/haincbbg-coder/MinMin-Video-Studio.git
cd MinMin-Video-Studio
npm install
npm start
```

Dữ liệu workflow được lưu vào thư mục userData của Electron dưới tên `workflows.json`.

## Nguyên tắc

- Code và thương hiệu độc lập; HELIAI chỉ là ứng dụng tham chiếu để khảo sát UI/workflow.
- Không dùng API nội bộ, cookie, token hoặc private key của ứng dụng tham chiếu.
- Tích hợp provider sau này chỉ thông qua API được cấp phép.
- Không commit tài khoản, token, dữ liệu khảo sát có bí mật hay mã nguồn proprietary.
- Chỉ đánh dấu tính năng hoàn thành sau khi kiểm thử chạy được.

Xem [docs/ROADMAP.md](docs/ROADMAP.md) để theo dõi phạm vi từng sprint.

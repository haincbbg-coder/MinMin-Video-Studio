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
- [x] Người dùng đã xác nhận ứng dụng mở trên Windows và workflow còn sau khi khởi động lại.
- [ ] Chưa kiểm thử đầy đủ Sửa/Xóa và khôi phục dữ liệu.
- [ ] Unit/e2e tests; CI và gói cài đặt.
- [ ] UI phù hợp bổ sung theo workflow tham chiếu sau khi kiểm chứng.

## Sprint 2 (triển khai ban đầu; chưa kiểm thử trên máy người dùng)
- [x] UI Ghép Video và Cắt Video, chọn video và file đầu ra qua hộp thoại Windows.
- [x] Ghép thông minh: dùng ffprobe kiểm tra đầu vào, chuyển video khác codec/FPS/kích thước/âm thanh về chuẩn H.264/AAC 30 FPS, giữ tỷ lệ bằng pad, sau đó concat. Cắt và mã hóa lại H.264/AAC.
- [x] Kiểm tra đường dẫn, giới hạn số video và phản hồi lỗi ở giao diện.
- [ ] Kiểm thử với video thật, codec khác nhau, tiếng Việt trong path và Windows.
- [x] Tự nhận diện thông số video và chuẩn hóa trước khi ghép (đã smoke test Linux với 2 đầu vào khác thông số).
- [x] Bản 2.1: chọn chất lượng 720p/1080p/4K, khung ngang/dọc/vuông, đổi thứ tự nguồn bằng nút lên/xuống, bỏ video, trạng thái theo giai đoạn, nút hủy FFmpeg.
- [ ] Kiểm thử bản 2.1 trên Windows (chưa xác nhận).
- [ ] Thanh tiến độ % dựa trên out_time và tổng thời lượng; xem trước thumbnail, kéo-thả, xử lý nhiều job.
- [ ] Kiểm thử hủy tác vụ và dọn file tạm trên Windows.
- [ ] Xử lý đường dẫn cực dài, nguồn VFR, lỗi audio phức tạp, hiệu suất 4K.
- [ ] Hủy tác vụ, lịch sử công việc, kiểm thử tự động và CI.
- [ ] Khắc phục các cảnh báo npm audit theo phạm vi ảnh hưởng.

## Sprint 2.2 — thumbnails và lịch sử (mã nguồn đã triển khai)
- [x] Thumbnail JPEG 200×120 trích bằng FFmpeg cho các video đầu vào đã chọn.
- [x] Thư viện video đã xuất: thumbnail, tên, ngày/giờ, loại thao tác; mở video hoặc hiện trong Explorer.
- [x] Lịch sử JSON lưu trong Electron userData (tối đa 80 mục); không đưa video vào Git.
- [ ] Chưa kiểm thử bản 2.2 trên Windows của người dùng.
- [ ] Chưa tự nhập lại những video xuất từ các bản cũ; lịch sử bắt đầu từ bản 2.2.
- [ ] Preview video tích hợp, cảnh báo file đã bị chuyển/xóa, quản lý xóa lịch sử.

## Sprint 3
- Adapter cho nhà cung cấp AI qua API chính thức và được cấp quyền.
- Kho bí mật an toàn; OAuth nếu phù hợp; kiểm soát ngân sách.
- Job queue, retry/cancel, polling/webhooks, tải kết quả, log.

## Acceptance
- Không giả lập job AI là job thật.
- Không gọi endpoint nội bộ hoặc vượt captcha của nhà cung cấp.
- Không phát hành binary trước khi kiểm thử bảo mật, bản quyền và chức năng.

## Sprint 2.3 — Video Workspace (đã triển khai mã nguồn, chờ xác nhận trên Windows)
- [x] Xem trước video trong ứng dụng qua custom protocol chỉ cấp URL tạm theo token cho file được chọn/lịch sử.
- [x] Kéo thả video từ Explorer vào vùng nhận file (Electron webUtils).
- [x] Kéo thả thay đổi thứ tự video trong danh sách.
- [x] FFprobe đọc duration, width, height và FPS; hiển thị ở danh sách đầu vào.
- [x] Tiến độ % dựa trên FFmpeg out_time so với độ dài video (ước lượng, 90–100% hoàn thiện).
- [x] Lọc lịch sử theo tên và loại thao tác; bố cục card lưới.
- [ ] Windows E2E: preview local protocol, drag-drop native file, mixed codecs, progress và hủy tác vụ.
- [ ] HTML5 Chromium không phát được mọi codec; có nút mở file bằng trình phát hệ thống.
- [ ] Không nhận dạng video đầu ra bị xóa/đổi đường dẫn trước khi người dùng bấm mở.
- [ ] Chưa có clip timeline, chỉnh âm lượng hay ghép theo crossfade.

## Sprint 3A – Text to Video (đã có mã, chưa kiểm thử API thực tế)
- [x] Adapter cho Vertex AI Veo 3.1 GA us-central1 dùng predictLongRunning/fetchPredictOperation.
- [x] Access token từ gcloud CLI tại Windows (không commit/lưu key), không phụ thuộc HELIAI.
- [x] Form Project/Cloud Storage/model/prompt/ratio/duration/count; xác nhận chi phí hai bước.
- [x] Lưu operation ID và danh sách job cục bộ; kiểm tra trạng thái thủ công.
- [x] Tải MP4 từ Google Cloud Storage qua HTTPS token và không ghi đè file có sẵn.
- [x] Kiểm thử đầu vào offline: model allowlist, xác nhận phí, giá trị cấu hình.
- [ ] Kiểm thử thực tế với Google Cloud project đã có billing và quyền Veo.
- [ ] Giá thành ước tính, quota, chi tiết lỗi theo provider và retry an toàn.
- [ ] Polling tự động, tải nhiều file an toàn khi mất mạng, quản lý batch.
- [x] Frames to Video (ảnh PNG/JPEG đầu tiên gửi Vertex AI, cần kiểm thử Google Cloud thật).
- [x] Ingredients to Video: 1–3 ảnh JPEG/PNG tham chiếu theo Vertex AI REST (chưa thử model/quota thật).
- [x] AI Image Studio (Imagen 4 GA predict → JPEG/PNG cục bộ + lịch sử).
- [x] Text to Audio (Google Cloud TTS voices.list, text:synthesize → MP3/WAV + lịch sử).
- [ ] Kiểm thử cả hai module với tài khoản Google Cloud có billing/quyền sử dụng API; không có chi phí được tạo tự động.
- [ ] Kiểm thử UI Electron end-to-end, xử lý lỗi lưu một phần, giới hạn chi phí, báo giá trước khi gửi.

## Sprint 4B — Workflow presets v0.2.1
- [x] Hiển thị Workflow đã lưu trong các tab AI Image Studio và Text to Audio, không chỉ trong Text/Frames/Ingredients.
- [x] Nút Áp dụng nạp các tùy chọn hợp lệ vào Veo/Imagen và giọng đọc khi đã tải danh sách.
- [x] Không thực thi API và luôn bỏ chọn xác nhận chi phí khi áp dụng preset.
- [x] Cảnh báo model, thời lượng hoặc số lượng cũ không phù hợp model hiện tại.
- [ ] Kiểm thử tương tác trên Windows; bổ sung lưu prompt/ảnh nguồn theo cơ chế bảo vệ riêng.
- [ ] Workflow riêng cho xử lý hàng loạt, điều phối tác vụ và giới hạn ngân sách trước API.

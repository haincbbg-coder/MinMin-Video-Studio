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

## Sprint 2 – Ghép và Cắt Video (bản thử nghiệm)

Yêu cầu FFmpeg được cài và có trong PATH. Trên PowerShell Windows kiểm tra:

```powershell
ffmpeg -version
```

Nếu Windows báo không tìm thấy lệnh, có thể cài bằng Windows Package Manager:

```powershell
winget install --id Gyan.FFmpeg -e
```

Sau khi cài, **đóng và mở lại PowerShell** rồi chạy lại `ffmpeg -version`.

Cập nhật mã nguồn và khởi động lại ứng dụng (đóng cửa sổ MinMin cũ trước):

```powershell
cd "$env:USERPROFILE\\Downloads\\MinMin-Video-Studio"
git pull
npm start
```

Trong sidebar, chọn **Ghép Video** hoặc **Cắt Video**. Chọn video đầu vào, chọn vị trí MP4 đầu ra, sau đó bấm **Bắt đầu xử lý**.

**Giới hạn hiện tại:**
- Ghép Video tự chuyển tất cả nguồn về H.264/AAC 30 fps và một kích thước chung (1080p ngang/dọc/vuông dựa trên video đầu tiên), sau đó ghép. Video khác tỷ lệ được đặt trong khung có viền đệm để không méo. Xử lý lại codec sẽ tốn thời gian và có thể giảm chất lượng chút ít.
- Hỗ trợ MP4, MOV, MKV, WebM, AVI, M4V và TS ở đầu vào, miễn là FFmpeg đọc được và có luồng video hợp lệ. Đầu ra MP4.
- Cắt Video mã hóa H.264/AAC bằng libx264 (FFmpeg phải có bộ mã hóa này).
- Chưa có thanh tiến trình, hủy tác vụ, lịch sử hoặc tải video từ website. Video có mã hóa DRM/hỏng file hoặc codec không được FFmpeg hỗ trợ vẫn có thể không xử lý được.
- Người dùng đã xác nhận ghép nhanh đời trước chạy trên Windows. Cơ chế tự chuẩn hóa mới đã kiểm thử ở môi trường Linux với video khác codec/FPS/kích thước và nguồn không âm thanh; chưa xác nhận trên máy Windows của người dùng. Các tính năng AI vẫn chưa kết nối.
- Không chạy `npm audit fix --force` trước khi đánh giá tác động thay đổi phiên bản Electron.

## Sprint 2.1 – điều khiển ghép video

Đã bổ sung lựa chọn **720p / 1080p / 4K**, khung hình **Tự động / 16:9 / 9:16 / 1:1**, nút **↑ / ↓ / ×** để thay thứ tự hoặc xóa video khỏi danh sách, thông báo **tiến độ theo giai đoạn** (không phải % chính xác), và **Hủy xử lý**. Hủy sẽ kết thúc tiến trình FFmpeg hiện hành, cố gắng dọn file tạm; tác vụ không thể tiếp tục từ giữa.

Đóng ứng dụng rồi cập nhật:

```powershell
cd "$env:USERPROFILE\\Downloads\\MinMin-Video-Studio"
git pull
npm start
```

**Chưa kiểm thử giao diện bản 2.1 trên Windows.** Thử với bản sao video ngắn trước, nhất là 4K và nút Hủy. Bản này chưa có kéo-thả file hoặc hiển thị tiến độ phần trăm chính xác.

## Sprint 2.2 — ảnh thu nhỏ và thư viện video

Khi chọn đầu vào trong Ghép/Cắt Video, ứng dụng dùng FFmpeg lấy một khung hình làm ảnh thu nhỏ. Sau khi xuất thành công, mục **Video đã xuất** hiển thị thumbnail, tên, thời gian và nút mở video/mở thư mục. Lịch sử được lưu tại Electron userData và còn sau khi mở lại ứng dụng, tối đa 80 mục. Video vẫn nằm ở đường dẫn bố chọn; ứng dụng không sao chép video vào thư viện.

Các file đã xuất từ **trước bản 2.2** sẽ chưa tự xuất hiện trong lịch sử. Ảnh thu nhỏ có thể trống nếu FFmpeg không trích được hình; không ảnh hưởng trực tiếp đến tác vụ xử lý. Không chuyển file chứa lịch sử/ảnh thumbnail lên GitHub hoặc chia sẻ khi chưa kiểm tra dữ liệu cá nhân.

**Cần thử trên Windows:** đóng MinMin, `git pull`, `npm start`, chọn video và kiểm tra thumbnail. Xuất video thử, kiểm tra thẻ lịch sử và thử khởi động lại ứng dụng.

## Sprint 2.3 – Video Workspace

- Kéo video từ Windows Explorer vào vùng nét đứt, hoặc chọn bằng hộp thoại.
- Kéo thả dòng video để đổi thứ tự; nút lên/xuống vẫn hoạt động.
- Thumbnail có thể bấm để **Xem trước** trong ứng dụng, với controls phát/tạm dừng/tua (Chromium chỉ hỗ trợ một số codec).
- Hiển thị thời lượng, độ phân giải, FPS cạnh mỗi video nguồn.
- Thanh tiến độ phần trăm ước tính từ FFmpeg, có thể dao động do thời gian hoàn thiện tệp.
- Lịch sử có ô tìm theo tên file, lọc Ghép/Cắt, và nút **Xem trước**.
- Không xóa hoặc di chuyển video gốc; thumbnail/lịch sử chỉ lưu thông tin hiển thị.

Cập nhật và thử trên Windows:

```powershell
cd "$env:USERPROFILE\\Downloads\\MinMin-Video-Studio"
git pull
npm run check
npm start
```

**Lưu ý**: Sprint 2.3 đã kiểm tra cú pháp và đối chiếu mã nguồn giao diện/IPC, nhưng chưa có kiểm thử giao diện thực tế trên Windows. Preview phụ thuộc khả năng phát codec của Electron; nếu không mở được, dùng nút **Mở video** qua trình phát mặc định của Windows. Kéo thả file sử dụng `webUtils.getPathForFile` và cần thử trên Electron Windows đang cài.

## Sprint 3 — Text to Video thực tế qua Vertex AI (thử nghiệm, chưa kết nối tài khoản)

**Lưu ý về model:** Từ 22/10/2026, Veo 3.1 Preview của Gemini API đã ngừng. MinMin **không dùng các model preview cũ**. Sprint này dùng Vertex AI Veo 3.1 GA tại `us-central1` với model `veo-3.1-fast-generate-001` hoặc `veo-3.1-generate-001`.

**Điều kiện trước khi chạy tác vụ có phí:**

1. Có Google Cloud project, billing và API Vertex AI được bật, đủ quyền sử dụng Veo (tùy region/quota/tài khoản), cùng Cloud Storage bucket được phép ghi/đọc.
2. Cài Google Cloud CLI từ trang chính thức: https://cloud.google.com/sdk/docs/install
3. Đăng nhập tại máy Windows bằng `gcloud auth login` và `gcloud config set project YOUR_PROJECT_ID`; xác nhận `gcloud auth print-access-token` hoạt động (đừng gửi token lên chat).
4. MinMin > **Text to Video**: nhập Project ID và `gs://TEN_BUCKET/THU_MUC`, chọn model, prompt, 16:9 hoặc 9:16, 4/6/8 giây, số clip 1–4.
5. Tick ô chấp nhận chi phí và xác nhận lần thứ hai để gửi. Khi trả về operation, bấm **Kiểm tra trạng thái** và sau khi Google hoàn thành bấm **Tải về máy**.

Không có API Key nào phải dán vào MinMin: ứng dụng đọc **access token tạm thời** từ tài khoản gcloud đã đăng nhập tại máy, không ghi token vào file. Danh sách tác vụ (gồm nội dung prompt) được lưu cục bộ dưới Electron userData `ai-veo-jobs.json`; cần bảo vệ nếu prompt có bí mật.

**Giới hạn:** Tác vụ tạo video có thể phát sinh phí ngay cả khi không tải về. Chưa có ước tính giá, tự động polling, hủy tác vụ phía Google, queue concurrency, preview Veo trước khi tải, image-to-video hay AI image. Việc đóng MinMin **không hủy** tác vụ đang chạy trên Google. Không dùng ứng dụng tham chiếu HELIAI hay API nội bộ của họ.

**Trạng thái kiểm thử:** Kiểm tra cú pháp và kiểm thử validation offline; **chưa gửi lệnh Veo thật tới Google Cloud của bố**, nên chưa thể xác nhận quyền/quota/giá hay kết quả mp4. Bố không cần cấp token hay mật khẩu cho con.

## Sprint 3B – Frames to Video (khung hình đầu tiên)

Trong tab **Frames to Video**, dùng cùng cấu hình Google Cloud của Text to Video, chọn **ảnh PNG/JPEG** từ máy và nhập prompt mô tả chuyển động. Bấm xác nhận chi phí rồi gửi tác vụ Veo 3.1 GA. Ứng dụng kiểm tra phần mở rộng, chữ ký ảnh và kích thước tối đa 10 MB trước khi gửi ảnh lên Google Cloud. File ảnh gốc không bị di chuyển hoặc xóa, và không được lưu trong lịch sử tác vụ (chỉ lưu tên file).

Ảnh được gửi tới API Vertex AI theo trường `instances[].image.bytesBase64Encoded`. Chỉ bật khi người dùng chọn ảnh và xác nhận tính phí. Tính năng chưa được kiểm chứng bằng tài khoản Google Cloud thực tế; các quyền, model và giới hạn quota phụ thuộc dự án.

**Không gửi ảnh chứa dữ liệu nhạy cảm, thông tin nội bộ hoặc người chưa đồng ý sử dụng cho dịch vụ AI.**

## Sprint 3C – Ingredients to Video (ảnh tham chiếu)

Trong tab **Ingredients to Video**, MinMin cho phép chọn 1–3 ảnh PNG/JPEG làm `referenceImages` loại `asset` cho Veo 3.1 GA qua API Vertex AI. Mỗi ảnh giới hạn 10 MB, kiểm tra chữ ký file. Bản đầu giữ thời lượng **8 giây** và **1 kết quả** cho chế độ nhiều ảnh để tránh gửi cấu hình chưa kiểm chứng. Prompt mô tả phong cách/motion mong muốn. Tác vụ cần xác nhận có tính phí trước khi gửi.

Để tránh nhầm: Text to Video, Frames to Video và Ingredients to Video **đã có luồng gửi API thật trong mã**, nhưng **chưa xác nhận tài khoản/Google Cloud project có quyền truy cập hay trả video thành công**. Những tính năng còn lại (AI Image Studio, Text to Audio) chưa kết nối provider.

## Sprint 3D — AI Image Studio và Text to Audio

Hai module mới dùng API Google Cloud chính thức:

- **AI Image Studio:** Vertex AI Imagen 4 GA (`imagen-4.0-fast-generate-001`, `imagen-4.0-generate-001`, `imagen-4.0-ultra-generate-001`). Có prompt, tỷ lệ 1:1 / 3:4 / 4:3 / 9:16 / 16:9 và số ảnh 1–4. API `predict` trả dữ liệu JPEG/PNG để ghi trực tiếp vào thư mục người dùng chọn.
- **Text to Audio:** Cloud Text-to-Speech v1, chọn ngôn ngữ, **Tải giọng đọc** trực tiếp từ Google trước khi tạo, nhập văn bản, chọn tốc độ, xuất MP3 hoặc WAV.

Cần cài Google Cloud CLI, đăng nhập `gcloud auth login`, cấp quyền và **bật riêng Text-to-Speech API** khi sử dụng giọng đọc. Việc sử dụng Vertex AI Imagen 4 yêu cầu project đủ quyền Vertex AI và billing. Hai module **không tự gọi API tạo media lúc mở ứng dụng**. Muốn tạo kết quả phải chọn dịch vụ, nhập nội dung, xác nhận chi phí hai lần rồi chọn thư mục xuất. Tệp kết quả không ghi đè tệp đã có.

Kết quả ảnh/âm thanh lưu ở thư mục người dùng chọn và có thẻ trong **Thư viện kết quả AI** (lịch sử được lưu tại `ai-media-history.json` ở Electron userData), có nút mở, mở thư mục và xem trước trong ứng dụng.

**Trạng thái:** Đã viết API adapter và bài kiểm thử offline, nhưng chưa kiểm thử bằng quyền truy cập Google Cloud thực tế hoặc xác minh chính xác chi phí. Nếu Google không cho phép model/API theo project, ứng dụng sẽ hiển thị lỗi thực tế. Không gửi mã truy cập hoặc mật khẩu qua chat. Có thể phát sinh phí khi yêu cầu đã được Google chấp nhận dù file tải xuống không thành công.

## Sprint 4A — bản Windows và kiểm tra môi trường (v0.2.0)

Ứng dụng nay hiển thị **phiên bản tự lấy từ package.json** và **By Trung Kiên Hà** ở góc trái dưới. Menu **Kiểm tra hệ thống** kiểm tra FFmpeg, FFprobe, Google Cloud CLI, trạng thái đăng nhập bằng gcloud (không hiện access token lên UI, không lưu token vào dự án). Trạng thái xanh không đồng nghĩa đã có billing, quyền Veo/Imagen hay API đã bật.

Đóng phần mềm và cập nhật:

```powershell
cd "$env:USERPROFILE\\Downloads\\MinMin-Video-Studio"
git pull
npm install
npm run check
npm start
```

**Đóng gói Windows EXE tại máy:**

```powershell
npm run dist:win
```

Thư mục `release/` dự kiến có bản cài đặt NSIS và bản Portable x64. Đây là **bản thử nghiệm chưa ký số**; Windows SmartScreen có thể cảnh báo. Chỉ chạy EXE tự build từ mã nguồn của bố hoặc tải từ artifact CI do chính repository tạo, không tắt antivirus hay vô hiệu hóa kiểm tra bảo mật.

**Build trên GitHub:** Actions → **Build Windows EXE - MinMin Video Studio** → **Run workflow**. Sau khi job thành công, tải artifact `MinMin-Video-Studio-Windows-unsigned`. Workflow chỉ chạy khi kích hoạt thủ công để tránh chi phí Actions không cần thiết. **Chưa xác nhận job đóng gói Windows đã chạy thành công**.

FFmpeg/FFprobe và gcloud CLI **không đóng kèm EXE**; cần cài riêng và có trong PATH. Sau khi cài, mở lại ứng dụng để nhận biến môi trường. Không có tài khoản hay API token nào được gói vào phần mềm.

Bản 0.2.0 tiếp tục dùng cùng appId/package và cơ chế lưu Electron userData; vẫn cần sao lưu dữ liệu quan trọng trước khi chuyển từ chạy nguồn sang bản cài đặt.

## v0.2.1 — kết nối Workflow đã lưu với AI

Các tab **Text to Video, Frames to Video, Ingredients to Video, AI Image Studio, Text to Audio** nay đều có bảng Workflow. Với Workflow tương ứng, bấm **Áp dụng** để nạp thông số có hỗ trợ sang form tạo AI. Đây chỉ là cấu hình mẫu; không gửi API, không kích hoạt tác vụ, không tự đồng ý chi phí. Cần nhập prompt/ảnh nguồn, kiểm tra model và xác nhận chi phí riêng nếu thực sự muốn tạo.

Các Workflow cũ không mất, nhưng giá trị model do người dùng nhập từ trước có thể không trùng tên model chính thức. Lúc đó MinMin thông báo và để nguyên lựa chọn model hiện tại; không cố gửi model không hỗ trợ. Dữ liệu được lưu tại Electron userData như trước.

Cập nhật Windows:

```powershell
cd "$env:USERPROFILE\\Downloads\\MinMin-Video-Studio"
git pull
npm run check
npm start
```

**Chưa xác nhận tương tác bản v0.2.1 trên máy Windows của người dùng.**

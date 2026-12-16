# TSA — Eternal Mission · PreMiD Closed Alpha

Chỉ chia sẻ **TSA-Closed-Alpha.zip** với tester. ZIP chứa `metadata.json` và `presence.js`. Không cần gửi thư mục dự án, cài Node hay đăng nhập tài khoản TSA. Người chưa nạp Activity sẽ không có tính năng này.

## Cài đặt

1. Mở Discord Desktop trên máy tính và đăng nhập. Trong **User Settings → Activity Privacy**, bật **Share my activity** nếu muốn chia sẻ. Kiểm tra cả cài đặt riêng của máy chủ nếu cần. [Hướng dẫn của Discord](https://support.discord.com/hc/en-us/articles/7931156448919-Activity-Sharing-on-Discord-FAQ)
2. Cài [PreMiD Extension](https://premid.app/downloads) trong trình duyệt dùng để mở TSA. Làm theo phần thiết lập kết nối Discord của tiện ích.
3. Mở biểu tượng PreMiD → **Settings → Developer → Activity Developer Mode**. Đây là công tắc trong PreMiD.
4. Vào **Developer → Load Compiled Activity**. Chọn trực tiếp `TSA-Closed-Alpha.zip`, giữ nguyên ZIP. Trong **Activities**, kiểm tra **TSA — Eternal Mission** có nhãn **Dev** và đang bật. [Hướng dẫn nạp ZIP của PreMiD](https://docs.premid.app/v1/guide/loading-activities.html)
5. Mở hoặc tải lại [TSA Closed Alpha](https://tsa-website.tsa-website.workers.dev/). Mở hồ sơ của mình trên Discord Desktop, chờ một nhịp cập nhật rồi xem thẻ hoạt động. Thử lại với một tab TSA duy nhất nếu có nhiều hoạt động cùng chạy.

## Kiểm thử

| Thao tác trên TSA | Dòng chi tiết trên Discord |
| --- | --- |
| Mở trang chủ | Accessing HQ-Intermedia |
| Mở Cơ cấu tổ chức | Browsing Agent Registry |
| Xem Divisions hoặc tổng quan Division I, II | Exploring TSA Divisions |
| Chọn Team trong Cơ cấu, xem danh bạ đội hoặc cuộn tới Đội hình của Division | Viewing Tactical Units |
| Truy cập `#/apply` | Applying to the Agency |
| Mở Devlog | Accessing TSA Archives |
| Admin, trạng thái, hồ sơ, hộp thoại, nội dung niêm phong hoặc route lạ | Classified Activity |

- Đồng hồ tính từ lúc mở tài liệu. Chuyển trang bằng menu hoặc nút quay lại của SPA giữ nguyên mốc giờ. Tải lại toàn bộ trang mở phiên mới.
- Đóng tab TSA cuối cùng hoặc điều hướng sang website khác. Sau khi PreMiD và Discord đồng bộ, thẻ đang hoạt động sẽ biến mất. Chỉ chuyển cửa sổ sang Discord để xem hồ sơ vẫn giữ tab TSA mở.
- Nếu chưa thấy thẻ, kiểm tra Discord Desktop, kết nối PreMiD, quyền truy cập trang của tiện ích, đúng tên miền và nhãn **Dev**. Tải lại tab sau khi nạp ZIP. Để ngừng sử dụng, tắt hoặc gỡ Activity trong **Activities**.

## Cấu hình và quyền riêng tư

- Chỉ khớp trang gốc và `index.html` của tên miền Cloudflare ở trên. GitHub Pages, localhost, iframe và đường dẫn API nằm ngoài phạm vi. Hiện TSA không có route Wiki riêng.
- Dùng Application ID công khai của TSA-login. [PreMiD](https://docs.premid.app/v1/api/presence-data.html) nhận tên hiển thị, kiểu Playing, nội dung cố định, thời điểm bắt đầu và logo. Không cần thay đổi OAuth, Client Secret, bot hay token. Nếu một client vẫn hiện tên đăng ký, có thể tạo app Discord riêng rồi thay duy nhất `clientId` trong `presence.ts` và build lại. [Tên ứng dụng và ảnh trên Discord](https://docs.discord.com/developers/discord-social-sdk/development-guides/setting-rich-presence)
- Logo thẻ Discord được dựng từ huy hiệu trên thanh điều hướng, đóng gói dạng PNG trong Activity. `tsa-logo.png` là bản xem trước. Biểu tượng quản lý trong PreMiD dùng favicon TSA công khai qua wsrv.nl, ảnh bìa dùng GitHub Pages. ID tác giả `0` là giá trị dành cho bản riêng để tránh phát tán ID cá nhân.
- Activity chỉ kiểm tra route và các dấu hiệu giao diện, không gửi URL, dữ liệu form, tên, ảnh cá nhân, thông tin duyệt hay tên đội. Việc đang truy cập TSA, hoạt động chung và thời gian vẫn hiển thị theo quyền chia sẻ Discord. Gói riêng không giới hạn người xem trên Discord hay ngăn người nhận chuyển tiếp ZIP.

## Build lại cho người phát triển

Chạy từ thư mục gốc TSA bằng Node 24. Các công cụ nằm trong `premid/.tools`. Nếu đã có bộ công cụ trên máy, bỏ qua khối cài đặt này. Bản đã kiểm thử dùng CLI 2.3.1 của [PreMiD/Activities](https://github.com/PreMiD/Activities/tree/6bf3a4149b6cb68b47f504707aeca6fd8d32cc5f).

```powershell
git clone --filter=blob:none --sparse https://github.com/PreMiD/Activities.git premid/.tools/Activities
git -C premid/.tools/Activities switch --detach 6bf3a4149b6cb68b47f504707aeca6fd8d32cc5f
git -C premid/.tools/Activities sparse-checkout set cli '@types' premid schemas websites/T
npm.cmd --prefix premid/.tools/Activities/cli ci --ignore-scripts
npm.cmd --prefix premid/.tools/Activities/cli run build
npm.cmd --prefix premid/.tools/Activities ci --ignore-scripts
```

Build và kiểm tra với Chromium của Playwright đã cài trong dự án

```powershell
node premid/build.mjs --validate
node premid/test.mjs
node premid/test.mjs --cloudflare
```

Script build dùng CLI chính thức với `build --zip`. Cờ `--validate` kiểm tra thêm các dịch vụ công khai. Kiểm thử mặc định dùng Vite trong bộ nhớ, không ghi vào `dist`. Chế độ Cloudflare tải HTML, JS và CSS công khai. Cả hai giả lập đầu nhận PreMiD, chặn API TSA và không gửi trạng thái đến Discord. Kiểm tra cuối cùng trên hồ sơ Discord cần thực hiện bằng tiện ích thật.

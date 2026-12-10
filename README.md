# TSA — Temporal Security Agency · Frontend v9

Cổng thông tin TSA, ETERNAL MISSION. **Vẫn là prototype frontend**: đăng nhập Discord, nộp đơn và xét duyệt là mô phỏng, dữ liệu chỉ lưu trên trình duyệt.

## Chạy

- **Đưa lên mạng ngay:** tải toàn bộ nội dung thư mục `ban-chay-san/` lên host tĩnh bất kỳ (đã gộp và nén sẵn). Không mở bằng cách nhấp đúp `index.html`; cần một web server.
- **Chỉnh sửa:** mở thư mục này bằng VS Code Live Server, hoặc `npm install && npm run dev`.
- Sửa trong `src/` không tự cập nhật `ban-chay-san/`; cần build lại (`npm run build`).

## Tám trang

| # | Đường dẫn | File | Nội dung |
| --- | --- | --- | --- |
| 01 | `#/` | `pages/home.js` | Trụ sở giữa mặt số các vùng không gian, tóm tắt thế giới, cơ cấu, timeline, tuyển chọn |
| 02 | `#/world` | `pages/world.js` | Đa thời đại, vết nứt, trụ sở, mối đe doạ; 4 bước xử lý vết nứt |
| 03 | `#/organization` | `pages/organization.js` | Tổng chỉ huy → Division → Team (bấm để xem), vai trò, vị trí của bạn, danh bạ Team |
| 04 | `#/divisions` | `pages/divisions.js` | Thẻ từng Division |
| — | `#/divisions/:id` | `pages/division.js` | Hồ sơ Division, các Team, trạng thái niêm phong |
| 05 | `#/timeline` | `pages/timeline.js` | Các phần của series |
| 06 | `#/apply` | `pages/recruitment/apply.js` | Tạo nhân vật (3 mục, đã bỏ .glb) |
| 07 | `#/status` | `pages/recruitment/status.js` | Trạng thái hồ sơ, thư duyệt |
| 08 | `#/profile` | `pages/agent-profile.js` | Thẻ đặc vụ, mở khi hồ sơ được duyệt |

## Giao diện trang trong (v9)

Mọi trang trừ trang chủ dùng chung khung "console" (`components/page.js`: `shell`, `sec`, `mountShell`): thanh dọc bên trái có số trang và mục lục theo dõi vị trí cuộn, khung góc kiểu HUD (`.frame`). Mỗi trang có một hình tương tác riêng:

- Thế giới: bảng đọc 4 khái niệm, mỗi khái niệm một hình động; quy trình xử lý vết nứt chạy từng bước.
- Cơ cấu: sơ đồ vòng Trụ sở → Division → Team, xoay tới Division được chọn; thang vai trò; danh bạ có bộ lọc.
- Divisions: 4 dải dọc, dải được trỏ vào sẽ mở rộng.
- Division: bảng đội hình từng Team.
- Timeline: dải ngang kéo được.
- Hồ sơ đặc vụ: thẻ nghiêng theo con trỏ.

## Sáng và tối

`html.day` = sáng (mặc định), không có class = tối. Màu trong `styles/tokens.css`, cách đổi trong `utils/theme.js`. Chi tiết Minecraft chỉ có ở khối vỡ quanh vết nứt, nút mặt trời / mặt trăng vuông và skin trong hồ sơ.

## Menu

Mặt số thời gian bên trái, mục lục 8 trang bên phải (`components/navigation.js`, `styles/menu.css`). Kim chỉ vào mục đang trỏ. Mũi tên lên / xuống để di chuyển, Enter để mở, Esc để đóng. Trên điện thoại chỉ hiện mục lục.

## Quy tắc hiệu ứng

Chỉ animate `transform` và `opacity`. Vòng mặt số tạm dừng khi ra khỏi màn hình; máy yếu tự bật `perf-lite`; công tắc "Hiệu ứng" tắt toàn bộ.

## CSS

`tokens` → `base` → `ui` → `shell` → `menu` → `home` → `pages`. Mỗi trang một khối trong `pages.css`.

## Nội dung

- Division, Team thật: điền `src/data/org/official.js` (khi có dữ liệu, bản mẫu tự tắt). Màu và huy hiệu của Division: `accent`, `glyph`.
- Timeline: `src/data/timeline.js`.
- Chữ: `src/locales/vi.js`, `src/locales/en.js` (khối `p8`).
- Trạng thái demo: **Shift + D**.

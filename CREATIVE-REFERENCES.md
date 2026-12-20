# Creative references — TSA

Kho tham khảo lâu dài cho việc phát triển website TSA. Đây **không** phải danh sách việc phải làm: chỉ mở nguồn nào liên quan đến nhiệm vụ đang làm, khi cần, để tiết kiệm context.

## 1. Creative coding, WebGL, visual effects
Kỹ thuật dựng element, shader, procedural graphics, 3D, animation, particle, tương tác, chuyển cảnh.
- https://tympanus.net/codrops/ · https://tympanus.net/codrops/hub/ · https://tympanus.net/codrops/webzibition/
- https://www.shadertoy.com/
- https://codepen.io/
- https://threejs.org/examples/ · https://threejs.org/docs/
- https://thebookofshaders.com/
- https://reactbits.dev/
- https://gsap.com/

## 2. Creative design, interactive websites
Tư duy thiết kế, bố cục, typography, art direction, visual storytelling, tương tác, bản sắc riêng.
- https://lusion.co/
- https://activetheory.net/
- https://kprverse.com/
- https://staratlas.com/
- https://obys.agency/

## 3. FUI, HUD, technical graphics
FUI, tactical HUD, screen graphics, 3D topographic maps, holographic visualization, technical graphics, spatial interface, radar/scanning, data visualization, procedural geometry, temporal distortion, reality fracture, kinetic typography. **Ưu tiên kỹ thuật dựng lại được bằng code** thay vì ảnh tĩnh.
- https://territorystudio.com/
- https://gmunk.com/
- https://ashthorp.com/
- https://www.behance.net/

## 4. Cảm hứng thiết kế web
- https://www.awwwards.com/
- https://godly.website/
- https://mesh3d.gallery/
- https://www.designspells.com/
- https://thefwa.com/

## 5. Skills và kiến thức bổ sung
- https://github.com/Leonxlnx/taste-skill (và `skills/image-to-code-skill`)
- https://github.com/vercel-labs/agent-skills
- https://github.com/VoltAgent/awesome-design-md
- https://github.com/microsoft/playwright-cli
- https://github.com/tsogjavklann/awwwards-3d
- https://github.com/nutlope/hallmark: đã cài thành skill `hallmark` (MIT)
- https://github.com/heydamir/unslop: đã cài thành skill `unslop` (CC BY 4.0, ghi công Damir Sokolovsky)
- https://github.com/finktheartist/sakuga-vfx: đã cài thành skill `sakuga-vfx` (MIT); demo các control phản ứng kiểu anime
- https://pro.magicui.design/: template và component React + Tailwind (bản Pro trả phí). TSA là vanilla JS: chỉ xem để học hiệu ứng và bố cục, rồi dựng lại bằng CSS/JS của TSA; không chép code Pro khi chưa có license
- Astryx (design system React + StyleX của Meta, có skill cộng đồng `akillness/jeo-skills` và `Firzus/agent-skills`): chỉ tham khảo cách tổ chức component và token; không cài vì TSA không dùng React

Dùng kèm các skill đã cài (taste-skill, Emil Kowalski animation, impeccable, Playwright).

**Cách dùng ba skill mới với TSA:**
- `hallmark` và `unslop` viết cho site công ty/app thông thường. Luật của chúng (cấm nhãn chữ in hoa giãn chữ, cấm glow, cấm eyebrow...) đụng với ngôn ngữ HUD của TSA. Với TSA chỉ dùng để **soi lỗi và đánh giá** (`/hallmark audit`, phần audit trong `unslop`), không cho chúng tự redesign hay thay tokens, layout trừ khi người dùng yêu cầu.
- Không chạy `install-hook.mjs` hay `install.mjs` của hallmark (chúng sửa `.claude/settings.json`). `imagegen.mjs` cần `TOGETHER_API_KEY`: ảnh của TSA vẫn tạo bằng `npm run gen-image`.
- `sakuga-vfx` hợp cho phản hồi nút, công tắc, toast khi cần thêm "cú hit". Đổi màu qua biến `--sk-*` cho khớp tokens TSA, và hiệu ứng vẫn phải tắt được bằng toggle "Hiệu ứng" và `perf-lite` (core của nó mới chỉ tự tắt theo `prefers-reduced-motion`). **Không tự cài thêm skill hay dependency** khi chưa cần (và hỏi trước nếu ≥ 1 GB).

## 6. Nguyên tắc áp dụng
Khi làm nhiệm vụ về thiết kế, visual, animation hoặc tương tác:
- Chọn nguồn phù hợp với nhiệm vụ; không nghiên cứu tất cả cùng lúc.
- Học **kỹ thuật triển khai**, không chỉ hình thức bên ngoài.
- Dùng Playwright để quan sát giao diện, animation, tương tác thực tế khi cần.
- Tham khảo mã nguồn công khai và tài liệu kỹ thuật, tuân thủ giấy phép (ghi vào CREDITS.md nếu dùng).
- Chuyển hoá thành element mang bản sắc riêng của TSA; **không sao chép** thiết kế, logo, nhân vật hay màu đặc trưng của site khác.
- Không tự giới hạn ở component UI thông thường: Three.js, GLSL, WebGL, GSAP, SVG, Canvas khi nhiệm vụ cần (import mới phải có entry CDN trong import map của index.html).
- Cân bằng chất lượng visual, hiệu năng và trải nghiệm; mọi hiệu ứng tắt được bằng toggle "Hiệu ứng", `prefers-reduced-motion` và `perf-lite`.
- Giữ design language và cấu trúc hiện tại của TSA (STYLE-RULE/, tokens.css), trừ khi người dùng yêu cầu đổi.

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

Dùng kèm các skill đã cài (taste-skill, Emil Kowalski animation, impeccable, Playwright). **Không tự cài thêm skill hay dependency** khi chưa cần (và hỏi trước nếu ≥ 1 GB).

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

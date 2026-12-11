# STYLE BRIEF — "Shattered HUD / Data-Poster" visual language

You are a senior web/UI designer and front-end developer. Before designing or coding anything, open and study every image in the `references/` folder (13 files, `01_` to `13_`). They define ONE visual language. Your job is to reproduce that **design language** (composition, structure, materials, typography and motion), not to copy any single image.

## 0. Hard rules

1. **Do NOT copy the colours of the references.** Ignore the palettes (yellow, blue, violet, etc.). Use only the palette given in the "Project inputs" section. If no palette is given, work in neutral grayscale plus ONE accent and ask me for the accent.
2. **Colour *rule* to keep:** near-monochrome base + at most ONE accent colour. Some references use zero accent colour. The style must work on both light and dark backgrounds.
3. Do NOT reproduce logos, game names, characters, brand icons, watermarks or artwork from the references (e.g. Arknights/Endfield marks, the NODUS/CONDERE/INFINITAS icons, the "rednote" watermark, the anime portrait). Learn the structure, then invent your own content.
4. Decorative text (code, logs, coordinates, barcodes, IDs) must be `aria-hidden="true"`. Real content must sit on a flat, readable surface with proper contrast.

## 1. How to read the references

| File | What to study in it |
|---|---|
| 01_crystal-diamond-sky | Central crystal object, floating glass cubes, perspective grid floor, mirror reflection, vertical light shafts |
| 02_floating-platform-cube | One glowing hero object, architectural depth, thin vertical lines, haze, floating data text |
| 03_crystal-landscape-typography | Exhibition-style typography: vertical CJK, wide-tracked Latin, dots, ✦ stars, thin connector lines, lots of empty space |
| 04_ink-brush-game-ui | Hand-made ink/brush strokes mixed with a clean UI frame, reflective floor |
| 05_collage-grunge-code | Collage layering, photocopy/threshold photos, halftone circle, sine wave, code snippets as texture, rounded black card frame |
| 06_contour-vertical-text | Flowing contour/topographic lines, dot grid, diamond frame, repeated staggered vertical text, white shards |
| 07_shattered-space-glitch | Shattered triangle fragments, chromatic aberration, pixel-stepped edges, diagonal scanlines, a steel truss |
| 08_data-poster-babel | **Key reference for the info layer.** Poster laid out like an ID file: code name, coordinates, barcode, giant number in brackets, ghost giant text, halftone dissolve, offset outline around the cut-out image, hazard stripes, terminal log, wide-tracked tagline, footer bar of icon + big label + small Latin label |
| 09_game-menu-blade | **Key reference for UI.** Vertical game menu with a selected-item highlight bar, corner brackets, node squares, concentric ellipses, a diagonal iridescent blade, a rotated label along the diagonal, ghost text "PIPELINE", scribble signatures, pixel-square clusters |
| 10_chrome-burst-hud | A 3D chrome burst overlaid with flat HUD: circles, arrows ↘↘, bars, tall cut-out vertical panels |
| 11_fog-grid-space | Atmosphere only: 3D wireframe grid in fog, tiny glowing markers, × crosshairs |
| 12_vector-explosion-shiver | **Key reference for flat vector.** Radial shard explosion with halftone inside the shards, dot-grid background, thin boxes with corner nodes and numeric labels, leader lines, arcs, ▶▶ chevrons, hatch fills, title block (small tag + big italic title) |
| 13_sliced-render-rocket | A 3D clay render sliced into displaced vertical strips, giant numbers, small paragraph blocks, solid colour slabs cutting through |

## 2. The design DNA (apply all of these)

1. **Three separate depth layers.** (a) Background atmosphere, soft: fog, sky, grid, contour lines. (b) One hero object, sharp: crystal, tower, blade, burst, machine. (c) A flat 2D HUD/info overlay: lines, labels, numbers. The three layers never share the same sharpness.
2. **One focal point, energy radiating out.** Each screen or section has a single hero mass. Other elements radiate from it, follow 30–45° diagonals, or orbit it. Avoid static symmetric layouts.
3. **Detail density goes to the edges.** Labels, codes, barcodes, nodes and pixel clusters gather in the corners and along the frame. The area around the hero stays open. The result is busy but readable.
4. **Extreme scale contrast.** Giant display text or numbers (ghost words, IDs, section numbers) next to tiny 9–11px labels. Almost nothing in between.
5. **Thin-line HUD vocabulary.** 1px lines, often broken. Corner brackets ⌐ ¬. **Small square nodes at line ends and corners.** Concentric circles, ellipses and orbits. Leader lines from objects to numeric labels (e.g. `134.2`, `31128.21`). × crosshairs.
6. **The grid is visible material.** Perspective grids, dot grids, square grids, contour lines and halftone, shown on purpose rather than only used for alignment.
7. **Nothing is fully intact.** Use crystal shards, triangle explosions, images sliced into displaced strips, RGB channel offset, halftone dissolve on one side of an image, pixel-stepped edges.
8. **Text as texture.** Code, terminal logs, coordinates, poetic lines, foreign scripts, vertical text, labels rotated along diagonals, giant ghost words, and bilingual pairs (big label + small Latin subtitle, e.g. `KẾT NỐI / NODUS`).
9. **Data-object stamps.** Barcodes, QR-like blocks, IDs, `//`, `>>`, `▶▶`, `[ ]`, `■□`, 2×2 or 3×3 pixel-square clusters, diagonal hatch stripes, ↘ arrows. Scatter them like stamps on a technical dossier.
10. **A human trace.** Add a few hand-drawn scribbles, signatures or ink strokes to break the machine feel.

**Materials.** There are two families: *glossy 3D* (glass, crystal, iridescent, chrome, white clay, fog, light rays) and *flat print* (vector shapes, photocopy/threshold, halftone, hatch). The best result mixes them: ONE 3D/render hero, with everything else flat SVG/CSS on top. Halftone, shards and slicing are the bridge between the two families.

## 3. Typography

- Display: a condensed or squared technical sans, bold, sometimes italic (for giant numbers and titles).
- Labels: a monospace or technical sans at 9–12px, often uppercase.
- Taglines: uppercase with very wide tracking (`letter-spacing: .5em` or more).
- Body: a light, clean sans.
- **All fonts must support the project language** (check Vietnamese diacritics if the site is Vietnamese). Suggested options: Chakra Petch, Saira / Saira Condensed, Be Vietnam Pro, JetBrains Mono, IBM Plex Mono.

## 4. Web implementation

- **Layout:** a normal 12-column grid for content, plus a `position: fixed` **HUD frame layer** around the viewport (corner brackets, nodes, section counter like `03 / 07`, small codes). This is how "detail at the edges" is achieved without cluttering content.
- **Components to build first:** HUD frame · label tag (big + small bilingual) · ghost text · leader line + numeric label · data strip (barcode / coordinates / ID / pixel cluster) · SVG orbit rings · game-style vertical menu with a sliding highlight bar · shard/slice section transition · halftone-dissolve image.
- **Techniques:** SVG lines + `stroke-dashoffset` draw-in; CSS `clip-path` for shards and slices; `mask` with `radial-gradient` for halftone; `mix-blend-mode` and SVG filters (`feTurbulence`, `feComponentTransfer`) for grain and threshold; `drop-shadow` stacks for offset outlines and RGB split; `writing-mode: vertical-rl` for vertical CJK only (rotate Latin/Vietnamese instead of stacking letters); canvas for animated contour lines; Three.js only for the single hero object if needed.
- **Motion:**
  - Background drifts slowly (fog, grid, contour).
  - The HUD "boots up": lines draw in, numbers scramble then settle, text types out.
  - Section transitions shatter, slice or glitch (~150ms).
  - On hover, the hero gets a light parallax and labels track it.
  - Respect `prefers-reduced-motion`.
- **Performance:** limit `backdrop-filter` and large blurs; pause canvas/WebGL off-screen; provide a static fallback on mobile.
- **Mobile:** keep the HUD frame and title block, shrink or hide giant ghost text, stack the dossier clusters into one column.

## 5. Density setting

The references span a range:
- **CLEAN**: 08, 09, 12. A systematic, game-UI look.
- **RAW**: 05, 10, 13. Collage, thick layering, cut-and-paste.

Use the level given in Project inputs. Default: CLEAN for content areas, RAW only for the hero and section transitions.

## 6. Self-check before delivering

- [ ] Palette comes from Project inputs, not from the references; one accent at most.
- [ ] Each section has exactly one focal object.
- [ ] Small details sit at the edges; the centre breathes.
- [ ] Both giant and tiny type are present; there is almost no medium-size decoration.
- [ ] HUD lines have nodes and corner brackets; at least one leader line + numeric label.
- [ ] At least one "broken" treatment (shards, slices, halftone dissolve or RGB offset).
- [ ] No logos, characters or brand assets from the references.
- [ ] Real text is readable; decorative text is `aria-hidden`.
- [ ] Works on mobile and with reduced motion.

## Project inputs

- Project / site type: portal for TSA (Temporal Security Agency), a fictional organisation in the ETMI universe. Audience: newcomers who may want to join. Goal: a strong picture of the ETMI world and TSA; recruitment second.
- Language of the site: Vietnamese (default) and English. Every font must carry Vietnamese diacritics.
- Palette (base + ONE accent): near-monochrome blue-white base (cold white field, deep navy panels, blue-white HUD lines and fog). Accent: gold, used sparingly as detail, "modern-era to fantasy". Gold never sits as text on the light field (contrast); a darker gold (--accent-ink) is used for that.
- Light or dark base: both. Light is the default; dark is a deep navy field. Keep the theme toggle.
- Density: mixed. RAW in the home hero and in page/section transitions; CLEAN in content pages.
- Pages or sections needed: Home, World, Organization, Divisions + Division detail, Timeline, Recruitment (apply, status, profile), plus menu, login modal and 404. Keep the TSA insignia and the Division glyphs unchanged.

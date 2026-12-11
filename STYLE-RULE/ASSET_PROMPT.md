# ASSET PROMPT — how to source and integrate GFX elements

Read `STYLE_PROMPT.md` first. This file tells you WHERE to get each visual element and HOW to integrate it. Follow the tiers in order: only go to the next tier when the current one cannot produce the element well.

---

## Tier 1 — Generate it in code (default, always try first)

Most of this style is lines, text and simple shapes. Build these yourself as **inline SVG or CSS components**. Do not download images for them. Every component must use `currentColor` or CSS variables so the palette from Project inputs applies automatically.

| Element | Build it with |
|---|---|
| HUD frame, corner brackets ⌐ ¬, node squares at line ends | SVG `<path>` + `<rect>`; `vector-effect: non-scaling-stroke` |
| Long broken 1px lines, draw-in animation | SVG `stroke-dasharray` / `stroke-dashoffset` |
| Leader line + numeric label | SVG line + absolutely positioned label; numbers scramble on enter |
| Orbit rings / concentric ellipses | SVG `<ellipse>` set, slow CSS rotation |
| Barcode | CSS `repeating-linear-gradient`, or generate random bar widths in JS |
| QR-like block, pixel clusters 2×2 / 3×3 | CSS grid of squares, seeded random fill |
| Hatch / hazard stripes | `repeating-linear-gradient(-45deg, …)` |
| Dot grid, square grid, perspective grid | `radial-gradient` / `linear-gradient` backgrounds; perspective grid = grid + `transform: perspective() rotateX()` |
| Halftone circle / halftone dissolve | `radial-gradient` dot pattern used as `mask`; or canvas with dot size driven by a gradient |
| Ghost giant text | Absolutely positioned display text, cropped by `overflow:hidden`, optional dotted fill via `background-clip:text` |
| Grain / noise | SVG `feTurbulence` once → export to small PNG tile and repeat (cheaper than a live filter) |
| Photocopy / threshold image | SVG `feColorMatrix` + `feComponentTransfer type="discrete"` |
| RGB split / chromatic aberration | stacked `drop-shadow()` or 3 offset copies with `mix-blend-mode: screen` |
| Shards / shatter transition | `clip-path: polygon()` pieces animated with GSAP or Web Animations API |
| Sliced displaced strips | N copies of the image, each `clip-path: inset()` to a strip, offset with `translateY` |
| Contour / topographic lines | `d3-contour` + `simplex-noise` → SVG paths (static) or canvas (animated) |
| Scribbles / signatures | hand-coded SVG paths with slight jitter, `stroke-linecap: round` |
| Terminal log, typing text | monospace text + CSS `steps()` or a small JS typer |

Put all of these in `src/gfx/` as reusable components (e.g. `HudFrame`, `NodeLine`, `LeaderLabel`, `Orbit`, `Barcode`, `PixelCluster`, `Hatch`, `GhostText`, `Halftone`, `Grain`, `ShardTransition`, `SliceImage`, `Contour`, `Scribble`, `TermLog`). Each must accept size and density props.

## Tier 2 — npm packages (install them yourself)

Use only what the project needs. Check each package's current docs/version before writing code.

```bash
# animation
npm i gsap                          # ScrollTrigger for shatter/slice transitions
# generative lines
npm i d3-contour d3-geo simplex-noise
# optional sci-fi frames / text effects (MIT); headless, restyle to our DNA, do NOT keep its neon default look
npm i @arwes/react                  # or the vanilla packages; read arwes.dev/docs first
# optional 3D hero object only
npm i three                         # or @react-three/fiber @react-three/drei in React
# SVG optimisation for any asset you add
npm i -D svgo
```

## Tier 3 — Local asset folder (provided by the user)

Before creating textures or hero imagery, **check `/assets/` first** and use what is there:

```
assets/
  textures/   halftone, grain, paper, broken glass, CRT, scan textures
  ui/         downloaded HUD/UI packs (SVG/PNG)
  hero/       3D renders, photos for the central object
  fonts/      local font files if any
  LICENSES.md the user's notes on where each pack came from
```

Rules for local assets:
- Read `assets/LICENSES.md`. Do not commit packs marked "no redistribution" to a public repo; load them from a gitignored folder.
- Recolour SVGs to `currentColor`; run them through `svgo`.
- Convert large PNG/JPG textures to WebP or AVIF, keep tiles small (≤512px) and repeat them.
- Textures are overlays: use `mix-blend-mode` (`multiply` on light bases, `screen` on dark bases) with low opacity (0.05–0.2).

## Tier 4 — Fetch free assets from the web (only if you have network access)

Only fetch from sources with a clear free licence, and only via a direct file link or package manager. Never scrape, never bypass a pay/"name your price" page, and never use paid stock sites (Envato, Adobe Stock, Creative Fabrica, Creative Market).

Allowed:
- **Kenney.nl / OpenGameArt.org**: CC0 UI packs (e.g. "UI Pack – Sci-Fi"). Download the zip from the asset page.
- **Google Fonts**: Chakra Petch, Saira, Saira Condensed, Be Vietnam Pro, JetBrains Mono, IBM Plex Mono, Noto Serif JP (all support Latin; check Vietnamese diacritics if needed).
- Any other source only if the licence is CC0, MIT, OFL or explicitly "free for commercial use".

If an element needs an asset you cannot fetch, **do not invent a download**. Create a code-based placeholder from Tier 1 and add a line to `ASSETS_NEEDED.md` saying what is missing and where the user can get it.

## Credits log (mandatory)

Maintain `CREDITS.md`: for every external file, list the file path, the source URL, the licence and the date. Generated code needs no entry.

## Integration checklist

- [ ] Every HUD/line element is a code component from Tier 1, coloured by CSS variables.
- [ ] Textures load from `/assets/textures`, tiled, blended, low opacity.
- [ ] At most one heavy hero asset per section (3D or render).
- [ ] No asset from the reference images (`references/`) is used in the build.
- [ ] `CREDITS.md` and (if needed) `ASSETS_NEEDED.md` are present.
- [ ] Animations respect `prefers-reduced-motion`; canvas/WebGL pauses off-screen.

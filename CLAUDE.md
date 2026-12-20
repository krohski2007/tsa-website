# TSA website — notes for Claude

Frontend prototype of the TSA (Temporal Security Agency) portal. Vanilla JS + Vite + Three.js, hash router, no framework. See README.md (Vietnamese) for the page map and content locations.

## Commands
- `npm run dev` — dev server on port 5173
- `npm run build` — build to `dist/`
- `npx playwright test` — browser tests (Chromium installed)
- `npm run gen-image -- "prompt" [--name x] [--steps 1-8] [--seed n]` — FLUX.1 schnell via Cloudflare Workers AI (free daily allowance), saves JPEG to `art-source/generated/`. Keys in `.env` (gitignored); never print or commit them. Use AI images for backgrounds and illustrations; draw icons, badges and text as SVG.

`ban-chay-san/` is a pre-built, ready-to-host copy. Editing `src/` does not update it; it must be rebuilt by hand.

## Structure
- `src/main.js`, `src/router.js` — entry and hash routing (`#/world`, `#/divisions/:id`, ...)
- `src/pages/` — one file per page; recruitment flow in `src/pages/recruitment/`
- `src/components/` — shared UI; `page.js` holds the inner-page console shell (`shell`, `sec`, `mountShell`)
- `src/effects/` — motion and visual effects
- `src/data/` — content; real org data goes in `src/data/org/official.js`
- `src/locales/vi.js`, `en.js` — all UI text (i18n). Never hard-code strings in pages.
- CSS order: tokens → base → ui → gfx → shell → menu → home → pages → topo → loading. Colors only in `styles/tokens.css`.

## Rules
- Animate only `transform` and `opacity`. Respect `perf-lite` and the "Hiệu ứng" (effects) toggle: every new effect must turn off with it and with `prefers-reduced-motion`.
- Theme: `html.day` = light (default), no class = dark. Test both.
- `index.html` has an import map so the unbundled sources run under Live Server (CDN). Any new bare import (`gsap`, `lenis`, `postprocessing`) needs a matching CDN entry there, or that mode breaks.

## Commits (feed the Devlog page and the Discord bot)
Every commit that changes what players see adds one or more `Devlog:` lines to its message body, in Vietnamese, written for players (what changed for them, not how):
```
Devlog(new): Thêm trang Devlog ghi lại các đợt cập nhật.
Devlog(improve): Trình phát nhạc mượt hơn.
Devlog(fix): Sửa panel nhạc bị lệch khỏi nút.
```
Types: `new`, `improve`, `fix`. `Devlog: -` keeps a tooling-only commit off the log. `scripts/devlog.mjs` turns these into `public/devlog.json` (generated, gitignored) on `npm run dev` and every build; the Discord workflow posts the same lines. Commits older than this rule get their notes from `src/data/devlog-notes.js`.

## Available libraries
- `three` — 3D
- `gsap` (+ `gsap/ScrollTrigger`) — animation timelines, scroll-driven effects
- `lenis` — smooth scrolling; drive it from the same rAF loop as Three.js / GSAP ticker
- `postprocessing` — bloom, noise and other Three.js effects
- `@playwright/test` — tests and screenshots

## Creative references
Before design, visual, animation or interaction work, read `CREATIVE-REFERENCES.md` (reference library + rules for using it). Open only the sources relevant to the task.

## Project skills (`.claude/skills/`)
- Emil Kowalski's skills (`emil-design-eng`, `animate`, `review-animations`, ...) — motion and UI polish. Use freely.
- `impeccable` — design commands (`/impeccable audit`, `critique`, `polish`, `typeset`, `layout`...). Treat work on TSA as refinement, not redesign, unless the user asks. On Windows call `scripts/impeccable.cmd`; its engine (~27 MB) downloads to `~/.impeccable` on first run. Do not turn on its edit hooks without asking.
- `hallmark`, `unslop` — anti-"AI look" design skills built for generic company sites. On TSA use them for audit and critique only; their rules (no tracked caps, no glow) conflict with the HUD language. Never run hallmark's `install-hook.mjs`/`install.mjs`.
- `sakuga-vfx` — anime-style reactive controls (springs, bursts, SFX lettering). Theme via `--sk-*`; must also respect fx-off and perf-lite.
- `taste-skill` (design-taste-frontend) — built for company sites, with its own strict system (starter.html, one section per screen, stock photos). TSA already has its own design system: use taste-skill only as a reference for critique and polish. Do not rebuild pages from its starter, copy its `assets/` into the project, or replace TSA's tokens, layout or Minecraft details unless the user asks.

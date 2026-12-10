# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: newcomers who know nothing about TSA yet and are considering joining ETERNAL MISSION as an agent. They arrive from Discord or a shared link, mostly on phones and desktops, and decide within the first screens whether this world is worth their time.

Secondary (confirmed by existing features, not the design target): accepted members checking their application status and agent profile.

## Product Purpose

The official portal of TSA (Temporal Security Agency), the organisation at the centre of the ETERNAL MISSION series. Success: a visitor leaves with a strong, clear picture of the ETMI world and of TSA as an organisation: many eras, rifts, the floating headquarters in the in-between space, Divisions and Teams. Recruitment (create a character, apply) follows from that picture; it is not the first job of the site.

## Positioning

The only place that presents ETERNAL MISSION's world and TSA's structure as an organisation you could belong to, with the in-world terminology, Divisions and recruitment flow the series itself uses.

## Operating Context

- Eight routes: home, world (#/world), organization, divisions (+ #/divisions/:id), timeline, apply, status, profile.
- Sign-in is Discord (currently simulated). Applications, review and approval are simulated and stored only in the browser (frontend prototype). Shift + D opens the demo state panel.
- Static hosting: the built copy in `ban-chay-san/` is uploaded to any static host.

## Capabilities and Constraints

- Stack: vanilla JS + Vite, hash router, Three.js (skin viewer), GSAP and Lenis available. No framework.
- Content lives in `src/data/` and `src/locales/`; real org data goes in `src/data/org/official.js`, sample data switches off automatically when it is filled.
- Lore terms are never translated: TSA, Temporal Security Agency, ETERNAL MISSION, Division(s), Team(s), Rift, Essence (`src/locales/glossary.js`).
- Divisions I-IV; III and IV are sealed. Each Division has an accent colour and an insignia glyph.
- Agents are assigned by TSA, they do not choose their Division.
- Undecided: real Division names, missions and personnel; real timeline milestones (current ones are labelled sample).

## Brand Commitments

- Bilingual Vietnamese (default) / English, with a VI/EN switch.
- Light and dark themes, with a switch.
- Keep the TSA insignia (shield with hourglass) and every Division insignia glyph exactly as they are (`src/components/icons.js`, `public/assets/icons/insignia.svg`).
- Slogan: "Vì sự ổn định xuyên suốt thời gian." / stability across time.

## Evidence on Hand

- Castle (floating HQ) art: `public/assets/v8/castle-day*.webp`, `castle-night*.webp`, `art-source/castle-original.webp`; sky, fog, halo, ring, burst textures in `public/assets/v8/`.
- Default agent skin: `public/assets/skins/default-agent.png`.
- No real members, Division names, testimonials or release dates yet: never invent them; sample data stays labelled as sample.

## Product Principles

1. World first, recruitment second: every page should deepen the picture of ETMI and TSA before it asks for anything.
2. Show the organisation as real: structure, roles and procedures read like an agency's own records, not like a fan wiki.
3. Never fabricate: sample content is labelled, sealed content stays sealed.
4. Two languages and two themes are equal citizens; nothing ships in only one.

## Accessibility & Inclusion

WCAG AA contrast in both themes; respect prefers-reduced-motion and the site's own effects switch; low-end devices fall back to perf-lite.

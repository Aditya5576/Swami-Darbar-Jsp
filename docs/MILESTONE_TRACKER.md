# Milestone Tracker

| Milestone | Scope | Status | Verification & Notes |
| :--- | :--- | :--- | :--- |
| **M00.01** | Baseline Architecture KT, Component Registry & Safety Audit | **COMPLETE (`PARTIAL`)** | Code audit complete (`20,091` lines); `tsc` **PASS** (`0` errors); `49/49` unit/SSR tests **PASS**. GitHub parity, prod build, real-device runtime **UNVERIFIED**. |
| **M00.02** | Persist Master KT, Component Registry, Audit & `AGENTS.md` | **COMPLETE** | Saved `AGENTS.md` + 7 `docs/*.md` files with zero source/config/version changes. |
| **M01.01** | Source Baseline Verification & Production Build | **COMPLETE** | Verified `tsc` (**0**), `49/49` tests (**0**), `vite build` (**0**, `45` precache entries / `5677.95 KiB`). GitHub `main` (`5fa761e3`, `v2.4.2`) compared: workspace (`v2.6.0`) is ahead (`28` shared diffs, `14` new app/asset files, `0` GitHub-only). `StotraSangrahView.tsx` valid (`801` lines, SHA-256 recorded, origin `UNVERIFIED`). Browser, real-device, and deployed prod parity `UNVERIFIED`. |
| **M01.02** | Source Protection, Security & Hygiene Audit | **COMPLETE (Audit Only)** | Read-only audit verified: `@google/genai` & `motion` (`0` imports); `vite.config.ts:184` `__dirname` fix scoped; `theme_color` mismatch (`index.html:17` `#7c2d12` vs `vite.config.ts:32` `#ea580c`); `public/assets/aistudio/` (`29` files, `7.49 MiB`: `2` **KEEP**, `27` **PROPOSED EXCLUSION / UNVERIFIED** = `6.91 MiB` build weight incl. `776.9 KiB` `IMG_9899_19bfe7fb.png` in Workbox precache). Zero secrets found (`0` pattern hits). |
| **M01.03** | Safe Source Protection & Hygiene Implementation | **COMPLETE** | Backup gate verified by owner ZIP download + `.aistudio/` tarball (`119` files, `10.30 MiB`, SHA-256 `c99cb2489bc3a441a7b0ece57c4c23b97681cb9df6d522bab8e979434a19b290`). Relocated `27` unreferenced files (`6.91 MiB`) to `.aistudio/private-archive/assets/aistudio/`; kept `2` active images; fixed `vite.config.ts:184` (`import.meta.dirname`, `0` warnings) & `theme_color` (`#7c2d12`); removed unused `motion` (`bun remove motion`, `bun.lock` consistent); retained `@google/genai` + Gemini config; `tsc` **0**, `49/49` tests **PASS**, `vite build` **0** (`44` precache entries / `4901.09 KiB`, `dist/` `5.27 MiB`). |
| **M02** | Storage & Modal Hardening (Zero User Data Loss) | **PENDING** | Guard `localStorage` in `NityaSevaView` & `SaramrutView`; wire `useDialogA11y` on Darshan modal & Gallery lightbox; add JSON backup/export for notes, Japa & Parayan progress. |
| **M03** | **2027 Panchang Accuracy Upgrade (High Priority)** | **PENDING** | Replace approximated non-2026 synodic tithis in `calendarMultiYear.ts` with verified 2027 temple Panchang data and IST (`Asia/Kolkata`) date anchoring. *(Requires owner-approved Panchang source.)* |
| **M04** | PWA Shortcuts & Dynamic UI Polish | **PENDING** | Add manifest `shortcuts` (`/?tab=saramrut`, `/?tab=japa`) in `vite.config.ts` & handle URL params in `App.tsx`; compute dynamic Ekadashi filter count in `FestivalsView`/`translations.ts`. |
| **M05** | Real-Device Mobile PWA Verification | **PENDING** | Test iOS Safari standalone & Android Chrome offline flight-mode flows, audio vault `blob:` playback, sticky Stotra/Saramrut scrolling, and background reminder capabilities. |
| **M06** | Controlled Release & Post-Publish Smoke Test | **PENDING** | Owner-approved version bump in `src/data/releaseNotes.ts`, production deploy, What's New popup verification, and `/api/*` health check. |

---

## Proposed Revised Roadmap *(Unapproved Draft — Subject to Dec 16–21, 2026 Darbar Feedback)*

> **Governance:** Only `M01.03` (above) is completed under owner approval. Broader roadmap revisions below and Darbar feature requests (`docs/REQUIREMENTS_REGISTER.md`) remain pending separate owner approval.

| Proposed ID | Scope | Target Outcome | Dependency / Prerequisite |
| :--- | :--- | :--- | :--- |
| **M01.03** | Source Sync & Hygiene Execution *(COMPLETE)* | Hygiene execution complete (`dist/` `-6.91 MiB`, precache `-776.86 KiB`); owner-assisted GitHub `backup/` + `sync/v2.6.0` procedure ready for separate push/PR execution. | Separate owner GitHub push/merge approval. |
| **M02** | User Data & Accessibility Hardening | Guard unguarded `localStorage` in `NityaSevaView` & `SaramrutView`, add JSON export/import backup, wire `useDialogA11y` on Darshan & Lightbox modals. | Preserve all `swami_*` storage schemas. |
| **M03** | 2027 Authoritative Panchang & IST Anchoring | Verified 2027 Jaysingpur temple Panchang integration + `Asia/Kolkata` date pinning + dynamic Ekadashi count (`M04` split if needed). | Authoritative temple Panchang input from owner. |
| **M04** | Darbar & Devotee UX Improvements (`Dec 16–21` Intake) | Implement only owner-approved Darbar/Seva/Kendra requests + PWA manifest shortcuts (`/?tab=saramrut`, `/?tab=japa`). | Triaged entries in `docs/REQUIREMENTS_REGISTER.md`. |
| **M05** | Browser & Physical iOS/Android QA | Verify live `/api/*`, headless SW update, flight-mode offline audio, iOS standalone safe-area/scroll, and real OS reminder triggers. | Access to physical iOS & Android devices. |
| **M06** | Controlled Release & Live Smoke Parity | Approved version bump, live publish, and direct comparison between live production deployment and `dist/`. | Passing M05 sign-off & owner release approval. |


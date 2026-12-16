# Requirements Register (Darbar & Devotee Intake)

> **Collection Window:** December 16–21, 2026 (Owner collecting Darbar feedback).  
> **Scope Freeze Rule:** Existing Seva (`SD-SEVA-*`) and Kendra (`SD-KEN-*`) workflows remain frozen until feedback items below are reviewed, prioritized, and explicitly approved by the owner.

## 1. Known Carryover Technical Items (From M00–M01 Audits)

| ID | Category | Area (`SD-*`) | Summary | Priority | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **REQ-TECH-001** | Religious Data | Calendar (`SD-CAL-001`, `SD-FES-001`) | Replace approximated non-2026 synodic tithis with verified 2027 temple Panchang & pin IST (`Asia/Kolkata`) calculations | High | **PROPOSED** (Awaiting 2027 temple Panchang source) |
| **REQ-TECH-002** | Safety / Storage | `NityaSevaView`, `SaramrutView`, `OfflineVaultModal` | Guarded Japa/Saramrut `localStorage` (`M02.01`), offline vault IDB quota/abort/playback hardening (`M02.02`), and device-local JSON backup/restore + safety & recovery confirmation gate (`M02.02`–`M02.02-R2`) | High | **COMPLETE (`M02.01` + `M02.02-R2`)** |
| **REQ-TECH-003** | Security / Hygiene | `vite.config.ts`, `public/assets/aistudio/` | Relocated `27` unreferenced upload/screenshot/PDF files (`6.91 MiB`) into `.aistudio/private-archive/assets/aistudio/` (excluding `IMG_9899_19bfe7fb.png` `776.9 KiB` from SW precache & all `27` from `dist/`) | High | **COMPLETE (`M01.03`)** |
| **REQ-TECH-004** | Config / PWA | `vite.config.ts`, `index.html`, `package.json` | Fixed `__dirname` warning (`import.meta.dirname`), aligned `theme_color` (`#7c2d12`), removed `motion` (`bun.lock` consistent); retained `@google/genai` + Gemini metadata pending platform check | Medium | **COMPLETE (`M01.03`, `@google/genai` retained)** |
| **REQ-TECH-005** | Accessibility | `SD-KEN-DARBAR`, `SD-GAL-001` | Wired `useDialogA11y` on Darshan modal & Temple Gallery lightbox preserving swipe & arrow navigation | Medium | **COMPLETE (`M02.01`)** |
| **REQ-TECH-006** | PWA / UI | `SD-APP-001`, `SD-FES-001` | Dynamic year Ekadashi filter count (**COMPLETE in `M02.02`**); PWA manifest `shortcuts` (`/?tab=saramrut`, `/?tab=japa`) deferred to `M04` | Low | **PARTIAL (Ekadashi DONE `M02.02`; Shortcuts `M04`)** |
| **REQ-TECH-007** | Asset Hygiene | `public/test_crop.jpg`, `.aistudio/private-archive/` | Relocated unreferenced `312,528 B` cropping test image to `.aistudio/private-archive/test_crop.jpg` (absent from `dist/`) | Low | **COMPLETE (`M02.02`)** |

## 2. Darbar Field Feedback Log (Dec 16–21, 2026)

| ID | Date Logged | Source / Role | Requested Change (`mr`/`en`) | Affected `SD-*` | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| *(Pending owner intake)* | — | — | Add rows here as Darbar feedback is gathered (`UNTRIAGED -> APPROVED / DEFERRED / REJECTED`) | — | — |

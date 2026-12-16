# Requirements Register (Darbar & Devotee Intake)

> **Collection Window:** December 16–21, 2026 (Owner collecting Darbar feedback).  
> **Scope Freeze Rule:** Existing Seva (`SD-SEVA-*`) and Kendra (`SD-KEN-*`) workflows remain frozen until feedback items below are reviewed, prioritized, and explicitly approved by the owner.

## 1. Known Carryover Technical Items (From M00–M01 Audits)

| ID | Category | Area (`SD-*`) | Summary | Priority | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **REQ-TECH-001** | Religious Data | Calendar (`SD-CAL-001`, `SD-FES-001`) | Replace approximated non-2026 synodic tithis with verified 2027 temple Panchang & pin IST (`Asia/Kolkata`) calculations | High | **PROPOSED** (Awaiting 2027 temple Panchang source) |
| **REQ-TECH-002** | Safety / Storage | `NityaSevaView`, `SaramrutView` | Add `try/catch` guards on unguarded `localStorage` reads/writes + JSON user progress backup/export | High | **PROPOSED** (`M02`) |
| **REQ-TECH-003** | Security / Hygiene | `vite.config.ts`, `public/assets/aistudio/` | Relocated `27` unreferenced upload/screenshot/PDF files (`6.91 MiB`) into `.aistudio/private-archive/assets/aistudio/` (excluding `IMG_9899_19bfe7fb.png` `776.9 KiB` from SW precache & all `27` from `dist/`) | High | **COMPLETE (`M01.03`)** |
| **REQ-TECH-004** | Config / PWA | `vite.config.ts`, `index.html`, `package.json` | Fixed `__dirname` warning (`import.meta.dirname`), aligned `theme_color` (`#7c2d12`), removed `motion` (`bun.lock` consistent); retained `@google/genai` + Gemini metadata pending platform check | Medium | **COMPLETE (`M01.03`, `@google/genai` retained)** |
| **REQ-TECH-005** | Accessibility | `SD-KEN-DARBAR`, `SD-GAL-001` | Wire `useDialogA11y` on Darshan modal & Temple Gallery lightbox | Medium | **PROPOSED** (`M02`) |
| **REQ-TECH-006** | PWA / UI | `SD-APP-001`, `SD-FES-001` | Add PWA manifest shortcuts (`/?tab=saramrut`, `/?tab=japa`) + dynamic year Ekadashi filter count | Low | **PROPOSED** (`M04`) |

## 2. Darbar Field Feedback Log (Dec 16–21, 2026)

| ID | Date Logged | Source / Role | Requested Change (`mr`/`en`) | Affected `SD-*` | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| *(Pending owner intake)* | — | — | Add rows here as Darbar feedback is gathered (`UNTRIAGED -> APPROVED / DEFERRED / REJECTED`) | — | — |

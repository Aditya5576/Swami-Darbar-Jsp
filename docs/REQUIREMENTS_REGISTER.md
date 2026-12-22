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
| **REQ-M04-001** | Kendra Redesign | `SD-KEN-001`, `SD-DON-001`, `SD-ABH-001` | 5-block vertical Kendra Home (no horizontal tab strip), combined Shubh Muhurat & Seva Marg block with 2 internal tabs, Back to Kendra + BottomNav reset, consistent orange/amber/white app theme, MR/EN parity across all 5 tabs, Direct Murti Darshan removed from Kendra only | High | **COMPLETE (`M04.01-R3`, Sync Pending)** |
| **REQ-M04-002** | Donation V1 | `SD-DON-001`, `donationOcr*`, `donationPdfGenerator.ts`, `server.ts` | Fixed OCR CJS/ESM dev export & `/ocr/lang/:file` headers; added `DonationErrorBoundary`, `45s` timeout, `snapOuterViewportSafe()`, retry UI, full 10-step flow & receipt preview modal (`swami-original-*.jpg`). Temporary QR retained as safe session-only manual local picker (no unauthenticated private server route). Production blocked pending official QR | High | **COMPLETE (`M04.01-R3`, Official QR Pending)** |
| **REQ-M04-003** | Krupasindhu Abhyasika | `SD-ABH-001` | Confirmed details, 5 facilities, 3 `tel:` contacts, Instagram link, `posterAvailable = false` (no broken `<img>` or fake poster), full-screen accessible poster viewer *(standalone poster image file NOT attached yet)* | High | **PARTIAL (`M04.01-R2`, Poster File Pending)** |

## 2. Preserved Future Initiatives *(NOT Part of M04.01 Implementation)*

| ID | Future Initiative | Scope Notes | Status |
| :--- | :--- | :--- | :--- |
| **REQ-FUT-001** | **Annachatra & Bhaktinivas** | Future Darbar charitable lodging and meal service details (awaiting approved requirements) | **FUTURE / DEFERRED** |
| **REQ-FUT-002** | **Gaushala** | Future cow shelter initiative details & donation categorization | **FUTURE / DEFERRED** |
| **REQ-FUT-003** | **Hospital Patient Annadan** | Future meal seva for hospital patients | **FUTURE / DEFERRED** |
| **REQ-FUT-004** | **Affordable Healthcare Services** | Future subsidized medical/healthcare services information | **FUTURE / DEFERRED** |
| **REQ-FUT-005** | **Donation Verification & Official Receipts** | Official Darbar QR/beneficiary confirmation, backend/ledger verification, and authorized official receipts | **FUTURE / DEFERRED** |

## 3. Darbar Field Feedback Log (Dec 16–21, 2026)

| ID | Date Logged | Source / Role | Requested Change (`mr`/`en`) | Affected `SD-*` | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| *(Pending owner intake)* | — | — | Add rows here as Darbar feedback is gathered (`UNTRIAGED -> APPROVED / DEFERRED / REJECTED`) | — | — |

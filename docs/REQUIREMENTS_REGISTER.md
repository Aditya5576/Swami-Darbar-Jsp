# Requirements Register (Darbar & Devotee Intake)

> **Collection Window:** December 16–21, 2026 (Owner collecting Darbar feedback).  
> **Scope Freeze Rule:** Existing Seva (`SD-SEVA-*`) and Kendra (`SD-KEN-*`) workflows remain frozen until feedback items below are reviewed, prioritized, and explicitly approved by the owner.

## 1. Known Carryover Technical Items (From M00–M01 Audits)

| ID | Category | Area (`SD-*`) | Summary | Priority | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **REQ-TECH-001** | Religious Data | Calendar (`SD-CAL-001`, `SD-FES-001`) | Curated official 2027 Darbar calendar (`MP068`–`MP069.01`), `SUPPORTED_YEARS = [2026, 2027, 2028]` (`2028` estimated), and `Asia/Kolkata` anchor (`M02.03`). Detailed daily Panchang (`MP080`–`MP084`) separated & deferred (`MP085`). | High | **PARTIAL (`2027` DONE; Detailed Panchang DEFERRED)** |
| **REQ-TECH-002** | Safety / Storage | `NityaSevaView`, `SaramrutView`, `OfflineVaultModal` | Guarded Japa/Saramrut `localStorage` (`M02.01`), atomic Japa recovery journal (`MP067`), offline vault IDB quota/abort/playback hardening (`M02.02`), and device-local JSON backup/restore + recovery gate (`M02.02`–`R2`, `MP074`) | High | **COMPLETE** |
| **REQ-TECH-003** | Security / Hygiene | `vite.config.ts`, `public/assets/aistudio/` | Relocated unreferenced upload/screenshot/PDF files outside `public/` & `dist/` (`M01.03`, `M05-R1`); note `.aistudio/` absent after container rehydration | High | **COMPLETE (`M01.03`, `M05-R1`)** |
| **REQ-TECH-004** | Config / PWA | `vite.config.ts`, `index.html`, `package.json` | Fixed `__dirname` warning (`import.meta.dirname`), aligned `theme_color` (`#7c2d12`), removed `motion` & `astronomy-engine` (`bun.lock` consistent); retained `@google/genai` + Gemini metadata pending platform check | Medium | **COMPLETE (`@google/genai` retained)** |
| **REQ-TECH-005** | Accessibility | `SD-KEN-DARBAR`, `SD-GAL-001` | Wired `useDialogA11y` on Darshan modal & Temple Gallery lightbox preserving swipe & arrow navigation | Medium | **COMPLETE (`M02.01`)** |
| **REQ-TECH-006** | PWA / UI | `SD-APP-001`, `SD-FES-001` | Dynamic year Ekadashi filter count (**COMPLETE in `M02.02`**); PWA manifest `shortcuts` (`/?tab=saramrut`, `/?tab=japa`) deferred | Low | **PARTIAL (Ekadashi DONE; Shortcuts DEFERRED)** |
| **REQ-TECH-007** | Asset Hygiene | `public/test_crop.jpg` | Relocated unreferenced `312,528 B` cropping test image outside `public/` & `dist/` | Low | **COMPLETE (`M02.02`)** |
| **REQ-M04-001** | Kendra Redesign | `SD-KEN-001`, `SD-DON-001`, `SD-ABH-001` | Balanced 8-service Kendra grid (`M04.04-R1`, `MP088`), Back to Kendra + BottomNav reset, consistent theme, MR/EN parity, Direct Murti Darshan removed from Kendra only | High | **COMPLETE (`M04.04-R1`, `MP088`)** |
| **REQ-M04-002** | Donation Workflow | `SD-DON-001`, `donationOcr*`, `donationPdfGenerator.ts`, `donationAckNumber.ts` | Official Darbar QR enabled (`M05-R8`), on-device Tesseract.js v7 OCR, atomic IndexedDB provisional PDF acknowledgement (`SwamiDarbar-DDMMYY-NNNN`, `MP074`), beneficiary unverified warnings (`exactUpiPayeeName: null`). | High | **ACTIVE — PROVISIONAL (`exactUpiPayeeName` pending)** |
| **REQ-M04-003** | Krupasindhu Abhyasika | `SD-ABH-001` | Confirmed details, 5 facilities, 3 `tel:` contacts, Instagram link, `posterAvailable = false` (no broken `<img>` or fake poster), full-screen accessible poster viewer *(standalone poster image file pending)* | High | **PARTIAL (Poster File Pending)** |
| **REQ-OS-001** | Open-Source Readiness | Root & `.github/` | Root MIT `LICENSE`, `ASSET-LICENSES.md`, `public/ocr/` Apache-2.0 notices, `README.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md` (`adityapatil2348@gmail.com`), `.github/` templates (`OS-01`–`OS-04`) | High | **COMPLETE (`OS-01`–`OS-04`, awaiting owner review)** |

## 2. Historical Future Initiatives (Updated Status)

| ID | Initiative | Scope Notes | Status |
| :--- | :--- | :--- | :--- |
| **REQ-FUT-001** | **Annachatra & Bhaktinivas** | Integrated into Kendra (`kendraSocialServicesData.ts`) with owner-confirmed scope only | **IMPLEMENTED (`M04.04-R1`; details extensible)** |
| **REQ-FUT-002** | **Gaushala (Goseva)** | Integrated into Kendra (`kendraSocialServicesData.ts`) with confirmed scope | **IMPLEMENTED (`M04.04-R1`)** |
| **REQ-FUT-003** | **Hospital Patient Annadan** | Integrated into Kendra (`rugn_annadan`) without outdated historical stats | **IMPLEMENTED (`M04.04-R1`)** |
| **REQ-FUT-004** | **Affordable Healthcare Services (Arogya Mandir)** | Integrated into Kendra (`arogya_mandir`) with confirmed scope only | **IMPLEMENTED (`M04.04-R1`)** |
| **REQ-FUT-005** | **Direct UPI Payment Gateway (`MP090`) & Official Verified Receipts** | Direct UPI payment gateway integration explicitly cancelled by owner; app uses static official QR + provisional (payment unverified) PDF acknowledgements | **CANCELLED (`MP090`) / Provisional Active** |

## 3. Darbar Field Feedback Log (Dec 16–21, 2026)

| ID | Date Logged | Source / Role | Requested Change (`mr`/`en`) | Affected `SD-*` | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| *(Pending owner intake)* | — | — | Add rows here as Darbar feedback is gathered (`UNTRIAGED -> APPROVED / DEFERRED / REJECTED`) | — | — |

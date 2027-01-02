# Changelog

Concise release and open-source milestone history for **Shri Swami Samarth Seva Darbar, Jaysingpur** (offline-first bilingual MR/EN PWA).

For detailed engineering audits, file hashes, verification logs, and historical lessons learned, see [`docs/CHANGE_LOG.md`](./docs/CHANGE_LOG.md), [`docs/MILESTONE_TRACKER.md`](./docs/MILESTONE_TRACKER.md), and [`docs/AI_HANDOVER.md`](./docs/AI_HANDOVER.md).

---

## `v2.7.1` — January 2027 (`releaseId: 2027-01-02-v2-7-1-release`)

*Maintenance & security release candidate incorporating `SEC-03` (consolidated security remediation) and `MP092` (universal UPI OCR beneficiary validation). Live deployed production parity and physical-device QA remain unverified in the build container.*

### Fixed & Improved
- **Improved Donation Screenshot Recognition Across UPI Apps (`MP092`):** Section-scoped beneficiary extraction now reads multiline recipient names (up to 4 lines), English/Marathi/Hindi labels, and UPI Lite screenshots cleanly without confusing sender/payer blocks or remarks for recipient details.
- **Paytm Beneficiary Mismatch & Wrapped UPI ID Fix (`MP092`):** Strictly reconstructs line-wrapped official UPI IDs without speculative auto-correction, recognizes the owner-confirmed Darbar Trust beneficiary alias for provisional matching (`exactUpiPayeeName` remains `null`), detects cross-pass conflicts, and clearly distinguishes `official_match`, `unverified_missing`, `conflict`, and `wrong_beneficiary` warnings in Marathi & English.
- **Gallery Privacy & Cache Management (`SEC-03`):** Added expiring gallery metadata envelope (`7d` TTL, `120`-item cap, legacy migration), shortened Workbox gallery caches (`1d / 3` feed, `7d / 60` media), scoped withdrawn-media pruning to gallery caches only, and preserved confirmed empty live albums without reverting to seed photos.
- **Server Security & Dependency Protection (`SEC-03`):** Hardened `/api/gallery/download` rate limiting (explicit `TRUST_PROXY_HOPS` default `false`, `500` active cap with bounded `30/min` overflow bucket), added `Content-Security-Policy-Report-Only` (Report-Only mode; HSTS remains owned by the hosting edge), moved inline `onload`/`onerror` handlers out of `index.html` into `src/main.tsx`, and resolved `11/16` advisories (`0` critical/high; `5` build-time `glob`/`minimatch` advisories remain). Removed unused `dotenv`, `autoprefixer`, and stale `esbuild@^0.25.0`.
- **Preserved Provisional Donation Safeguards & Release Hygiene (`MP092`, `MP093`):** Official Darbar QR, payment-unverified provisional PDF disclaimers, duplicate/failed/pending checks, on-device OCR processing, official `2026`/`2027` calendars (`2028` estimated), devotional texts, personal backups, and monthly Annapurna Yojana reminders remain unchanged. Real payment screenshots, donor info, private attachments, and rollback archives are excluded from version control and production output (`.gitignore` strengthened for `WhatsApp_Image_*`).

---

## Open-Source Readiness (`OS-01` – `OS-04`) — 2026-12-30 / 2026-12-31

*Governance and documentation only; application source version was `v2.7.0` (`releaseId: 2026-12-30-v2-7-0-release`) at that milestone.*

- **`OS-04` (Final Documentation Alignment):** Aligned `README.md` (provisional donation acknowledgement terminology, `npm install --legacy-peer-deps` peer-dependency workaround, offline/internet-dependent notes, governance links, source vs deployed status), configured approved private reporting contact (`adityapatil2348@gmail.com`) in `SECURITY.md` and `CODE_OF_CONDUCT.md`, aligned `CONTRIBUTING.md`, added this root `CHANGELOG.md`, and updated `AGENTS.md` and `docs/*` to match `v2.7.0`.
- **`OS-03` (Community Governance):** Added `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md` (Contributor Covenant v2.1), `SECURITY.md`, `.github/ISSUE_TEMPLATE/{bug_report,feature_request,config}.yml`, and `.github/PULL_REQUEST_TEMPLATE.md`.
- **`OS-02` (README Presentation):** Rewrote root `README.md` with accurate `v2.7.0` features, architecture, scripts, privacy/storage notes, licensing links, and fork reuse guidance.
- **`OS-01` – `OS-01.02` (Licensing & OCR Compliance):** Added root unmodified MIT [`LICENSE`](./LICENSE) (`Copyright (c) 2026 Aditya Annaso Patil`), [`ASSET-LICENSES.md`](./ASSET-LICENSES.md) distinguishing MIT application code from protected Darbar/religious/media assets (verbal publication/redistribution permission noted; written evidence unverified), and bundled upstream OCR notices under [`public/ocr/LICENSE-APACHE-2.0.txt`](./public/ocr/LICENSE-APACHE-2.0.txt) and [`public/ocr/THIRD_PARTY_NOTICES.md`](./public/ocr/THIRD_PARTY_NOTICES.md).

---

## `v2.7.0` — December 2026 (`releaseId: 2026-12-30-v2-7-0-release`)

*Source release candidate prepared under `MP085`–`MP089.01`; live deployed production parity and physical-device QA remain unverified in the build container.*

### Implemented
- **Official 2027 Darbar Calendar & Multi-Year Scope (`MP068`–`MP069.01`, `MP072`):** Added curated 2027 Darbar calendar (365 dates, 6 Muhurat categories, paired Bhagwat Ekadashis, eclipse notes); restricted active calendar years to `2026–2028` (`2026` and `2027` curated official, `2028` estimated).
- **Calendar, Day Details & Festivals Polish (`MP088`):** Redesigned Day Details modal, unwrapped festival names, added Parayan markers, localized Rahu Kaal/Nakshatra/Sunrise/Sunset display, accessible category filters (`aria-pressed`), and export-safe Unicode escapes (`MP086.01`).
- **Granth Sangrah & Devotional Reader Navigation (`MP067`, `MP077`, `MP088`):** Added offline *Shri Durga Saptashati* and *Shri Malhari Saptashati* readers, faster bilingual search cache (`LRU 3072`), outside-tap/Escape popover dismissal (`useOutsideDismiss`), sticky Back buttons in Mantra/devotional readers, and removed internal editorial badges from public UI.
- **Shri Mata Annapurna Yojana Reminder (`MP089`, `MP089.01`):** Redesigned monthly reminder presenting the six ₹15 Sevas (₹90 combined), voluntary individual participation, 10th-of-month deadline, official Darbar QR preview, IST schedule (29th / Feb 28 non-leap, 1st, 2nd), and removed temporary development preview overrides.
- **Kendra Services & Temple Gallery (`M04.04-R1`, `MP088`):** Expanded Kendra to 8 services (Donation Seva, Krupasindhu Abhyasika, Goseva, Arogya Mandir, Annachhatra & Bhakt Niwas, Hospital Patient Food Seva, Darbar Info, Photo Gallery) and sorted Google Photos gallery newest-first.
- **Offline Reliability, Japa Recovery, Backup & Provisional Donation Ack (`MP067`, `MP072`, `MP074`):** Atomic Japa write-ahead recovery journal (`swami_japa_state_journal_v1`), IndexedDB provisional donation acknowledgement sequence (`swami_donation_ack_db_v1`, `SwamiDarbar-DDMMYY-NNNN`), official Darbar QR activation with beneficiary verification warning (`exactUpiPayeeName: null`), hardened OCR worker lifecycle, removal of obsolete duplicate manual offline caches, and updated `v2.7.0` What's New notes.

### Deferred
- **Detailed Daily Panchang (`MP080`–`MP084`):** Separated cleanly before `v2.7.0` (`MP085`) pending owner review of religious discrepancies (2026 Adhik-Jyeshtha festival labels, Brahma Muhurat convention, `2027-11-17` moonrise) and visual QA. External owner backup archives of the MP084 Panchang snapshot were previously verified (`200` full entries / `18` overlay files; private archive files are excluded from this repository and absent from the rehydrated container).

### Cancelled
- **Direct UPI Payment Gateway Integration (`MP090`):** Explicitly cancelled by the owner; not implemented. The app continues using static official Darbar QR + on-device OCR + **provisional (payment unverified)** PDF acknowledgements.

---

## `v2.6.0` — December 2026 (Prior Release Line)

- **Core Highlights (`M01`–`M05`, `MP060`–`MP064`):** Repository hygiene & private-asset separation (`M01.03`, `M05-R1`), guarded Japa/Saramrut storage (`M02.01`), device-local Personal JSON Backup (`<= 5 MiB`) with mandatory pre-restore recovery gate (`M02.02`–`R2`), `Asia/Kolkata` timezone anchoring (`M02.03`), Donation OCR v1 + `jsPDF` provisional PDF acknowledgement (`M04.01`–`R7`), Saramrut redesign (`M04.02`), verbatim Darbar Stotra/Aarti/Charan Seva/49-Mantra Vibhag integration (`M04.03`–`M04.04-R1`), natural oval 108-bead Rudraksha Japa Mala (`M05-R4`), iOS keyboard stability & GPU scroll/animation polish (`MP060`–`MP063`), and search/precache optimizations (`MP064`).
- Detailed records: [`docs/CHANGE_LOG.md`](./docs/CHANGE_LOG.md).

---

## `v2.4.2` — Prior GitHub Baseline (Historical Reference)

- Referenced in [`docs/CHANGE_LOG.md`](./docs/CHANGE_LOG.md) and [`docs/MILESTONE_TRACKER.md`](./docs/MILESTONE_TRACKER.md) as the earlier GitHub `main` baseline (`5fa761e3`) prior to `M01.04` sync.

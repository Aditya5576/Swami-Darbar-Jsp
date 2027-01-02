# Shri Swami Samarth Seva Darbar, Jaysingpur — Offline Devotional PWA

**Source Version:** `v2.7.1` (`releaseId: 2027-01-02-v2-7-1-release`)  
**Release Status:** Maintenance & security source release candidate (`SEC-03` + `MP092`) — live deployed production parity and physical-device QA remain pending independent verification.  
**Live Application:** [https://swami-darbar-jsp.ai.studio](https://swami-darbar-jsp.ai.studio)

An offline-first, bilingual (Marathi & English) Progressive Web App built for **Shri Swami Samarth Seva Darbar, Jaysingpur (Kolhapur, Maharashtra)**. It provides reliable daily access to the Darbar calendar, devotional texts, Japa Mala, Darbar services, and on-device donation tools — designed to remain usable with no internet connection or on slow mobile networks.

---

## Features in `v2.7.1`

- **Bilingual Marathi & English PWA** — Installable mobile-first web app defaulting to Marathi (`lang="mr"`) with instant Marathi/English switching and accessible typography.
- **Official 2026 & 2027 Calendar & Festivals** — Curated official Darbar 2026 and 2027 calendars (festivals, Ekadashi, paired Bhagwat Ekadashi, eclipse notes, Datta Jayanti 2026 9-day Saptah schedule, and six Muhurat categories for 2027), plus clearly labeled astronomical estimates for 2028 (`SUPPORTED_YEARS = [2026, 2027, 2028]`). Features unwrapped festival titles, Parayan indicators, category filters (`aria-pressed`), and localized Rahu Kaal, Sunrise/Sunset, and Nakshatra display.
- **Granth Sangrah & Devotional Readers** — Full offline access to *Shri Durga Saptashati*, *Shri Malhari Saptashati*, *Shri Swami Charitra Saramrut* (21 Adhyays), Stotra Sangrah (25 texts), Darbar Mantra Vibhag (49 Mantras), Aarti, and Charan Seva. Includes theme/font controls with outside-tap/Escape dismissal, persistent sticky Back navigation, and fast bilingual Marathi/English search.
- **108-Bead Japa Mala & Nitya Seva** — Interactive oval Rudraksha Japa Mala counter with resilient local progress saving and write-ahead recovery journal, haptic feedback toggle, Tarak Mantra, and live *Swaamirajmaaulii* (`@kumudinidabade`) YouTube channel feed with offline tap-to-load handling.
- **Offline Access & Personal Backup** — Workbox service worker precaching (OCR models excluded from initial precache to keep installation light), IndexedDB **Offline Audio Vault**, 2G/3G Data-Saver mode, and JSON personal backup/restore (`<= 5 MiB`, mandatory pre-restore recovery download + confirmation gate) for notes, Japa, Saramrut, and Granth progress.
- **Kendra Services & Darbar Gallery** — Dedicated pages for Donation Seva, Krupasindhu Abhyasika, Goseva, Arogya Mandir, Annachhatra & Bhakt Niwas, Hospital Patient Food Seva, Jaysingpur Darbar info (address, Aarti timings, contacts, Maps, online Seva link), and a Google Photos temple gallery sorted newest-first with expiring cache retention, automatic cleanup of removed photos, and clean empty-album handling.
- **Shri Mata Annapurna Yojana Reminder** — Compact monthly contribution reminder detailing the six ₹15 Sevas (₹90 combined), voluntary individual participation, official 10th-of-month requested deadline, official Darbar QR preview, and IST reminder schedule (29th / 28th in non-leap February, 1st, and 2nd).
- **On-Device Donation OCR & Provisional PDF Acknowledgement** — Client-side screenshot reading via bundled Tesseract.js (English/Marathi) supporting multiline recipient names, wrapped UPI IDs, UPI Lite, and EN/MR/HI labels (including Paytm Trust name & wrapped official UPI ID matching), plus on-device **provisional (payment unverified)** PDF acknowledgement generation (`SwamiDarbar-DDMMYY-NNNN`) via `jsPDF` using the official Darbar donation QR.

> **Screenshots:** Genuine application UI screenshots are not currently included in this repository.

---

## Offline Preparation & Internet-Dependent Feeds

- **Initial Offline Preparation:** The first visit requires an internet connection so the browser can download the application shell and install the Service Worker. Once installed and prepared, bundled scriptures, official 2026/2027 calendars, Japa Mala, personal notes, and saved Offline Audio Vault files remain usable offline (subject to browser storage quotas and OS eviction rules, particularly on iOS private browsing).
- **On-Demand OCR Models:** Bundled Tesseract.js worker, WASM cores, and English/Marathi traineddata files under `public/ocr/` are excluded from initial offline precache and fetched only when a user opens/runs donation screenshot OCR.
- **Internet-Dependent Feeds & Links:** Live YouTube channel playlists (`@kumudinidabade`), Google Photos temple gallery updates, Google Fonts, and outbound links (Google Maps, Google Meet, Instagram) require an active internet connection. When offline, the app falls back to cached/seed metadata safely without blocking devotional features.

---

## Technology Stack

- **Frontend:** React 19, TypeScript 7, Tailwind CSS v4, Vite 8, `lucide-react`
- **PWA & Offline:** `vite-plugin-pwa` (Workbox `generateSW` + `public/sw-custom.js`), Cache Storage, IndexedDB, `localStorage`
- **OCR & PDF:** `tesseract.js` (`public/ocr/` static worker/WASM/traineddata), `jsPDF`
- **Server:** Express + TypeScript (`server.ts`)

---

## Architecture Overview

```text
index.html                  App shell and metadata
server.ts                   Express server, static hosting, and allowlisted proxy routes:
                              - GET /api/youtube/kumudinidabade
                              - GET /api/gallery/temple-photos
                              - GET /api/gallery/download
                              - GET /ocr/lang/:file
vite.config.ts              Vite + Workbox PWA build configuration (excludes **/ocr/** from precache)
src/
  App.tsx                   Root shell, tabs, lazy views, modals, and reminder trigger
  components/               Calendar, Festivals, DayDetails, Granth, Saramrut, Stotra, Mantra,
                            Japa, Nitya Seva, Kendra services, Donation, Gallery, and modals
  data/                     Official calendar data, devotional corpora, Darbar metadata,
                            release notes, gallery & YouTube configuration
  hooks/                    Accessible dialog and outside-dismiss hooks
  utils/                    Calendar logic, bilingual search, storage, backup, OCR, PDF,
                            offline media store, reminder scheduling, and unit/regression tests
public/
  ocr/                      Unmodified Tesseract.js worker, WASM cores, traineddata models,
                            and third-party license notices
  assets/, audio/           Branding icons, devotional imagery, official QR, and chant audio
  sw-custom.js              Custom service worker notification/offline handlers
```

Additional technical documentation is maintained under [`docs/`](./docs/) (including [`PROJECT_MASTER_KT.md`](./docs/PROJECT_MASTER_KT.md), [`COMPONENT_REGISTRY.md`](./docs/COMPONENT_REGISTRY.md), [`DEPENDENCY_MAP.md`](./docs/DEPENDENCY_MAP.md), [`STORAGE_AND_API_AUDIT.md`](./docs/STORAGE_AND_API_AUDIT.md), and [`CHANGE_LOG.md`](./docs/CHANGE_LOG.md)).

---

## Getting Started

### Prerequisites
- **Node.js `>= 22.18.0`** (required by `package.json` `engines` and `node server.ts` native TypeScript execution).
- **Bun** (recommended for reproducible installs using the committed `bun.lock`).

### Install Dependencies

Only `bun.lock` is committed (there is no `package-lock.json`).

```bash
# Recommended reproducible install (matches committed bun.lock)
bun install --frozen-lockfile

# Fallback when using npm (avoids observed peer-dependency conflict)
npm install --legacy-peer-deps
```

> **Dependency Install Note:** In `v2.7.1`, the stale `esbuild@^0.25.0` devDependency that previously triggered a `vite@8` optional peer-dependency warning was removed. `bun install --frozen-lockfile` remains the recommended reproducible install matching `bun.lock`.

### Environment Variables (Optional)
Copy `.env.example` if configuring environment overrides:
- `APP_URL` — Hosting URL for self-referential links/endpoints.
- `GEMINI_API_KEY` — Present in `.env.example` from the project template; **not required** for core offline app features.

### Available Scripts (from `package.json`)

```bash
npm run dev       # Start Express + Vite dev server on port 3000 (tsx server.ts --dev)
npm run lint      # Type-check with TypeScript (tsc --noEmit)
npm run test      # Run node:test suite via tsx (7 test files)
npm run build     # Build production bundle & service worker into dist/ (vite build)
npm start         # Run production server (node server.ts)
npm run clean     # Remove dist/ and server.js
```

### Known Installation & Environment Limitations
- `npm start` executes `node server.ts` directly and requires Node.js `>= 22.18.0`.
- `exactUpiPayeeName` remains `null` pending confirmation of the bank-returned UPI display string; screenshots matching the owner-provided Darbar Trust alias or exact normalized official UPI ID pass provisional matching, while missing/conflicting/mismatched details show distinct warnings on screen and in the provisional PDF acknowledgement.
- `ABHYASIKA_INFO.posterAvailable` is `false` until the standalone Krupasindhu Abhyasika poster image is supplied.
- Live deployed production parity with this source version (`v2.7.1`) and physical iOS/Android runtime QA have not been independently verified from the build container.

---

## Privacy, Storage & Payment Limitations

- **Device-Local Storage Only:** All personal notes, Japa Mala counts, Saramrut/Granth reading progress, downloaded offline media, notification preferences, and provisional donation acknowledgement sequence counters are stored **strictly on the user's device** (`localStorage`, IndexedDB, and Cache Storage). There are no user accounts, login systems, or cloud databases.
- **Personal Backup:** Because data stays on-device, clearing browser storage removes progress unless exported via the built-in Personal Backup tool.
- **On-Device OCR:** Donation screenshot reading runs locally in the browser using bundled Tesseract.js files; screenshots are not uploaded to an external server for OCR.
- **Provisional Payment Acknowledgements:** This application does **not** include direct UPI payment gateway integration or automated bank verification (planned direct UPI integration was cancelled). Generated PDF acknowledgements are **provisional (payment unverified)** and remain subject to confirmation against official Darbar records.

---

## Governance, Security & Changelog

- **[`CONTRIBUTING.md`](./CONTRIBUTING.md)** — Setup, verification commands, UTF-8 rules, protected assets, and owner approval boundaries.
- **[`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md)** — Contributor Covenant v2.1 community standards and enforcement contact.
- **[`SECURITY.md`](./SECURITY.md)** — Private vulnerability reporting, sensitive-data protection, and scope.
- **[`CHANGELOG.md`](./CHANGELOG.md)** — Concise release history (`v2.7.1` and earlier milestones), linking detailed records in [`docs/CHANGE_LOG.md`](./docs/CHANGE_LOG.md).
- **[`.github/ISSUE_TEMPLATE/`](./.github/ISSUE_TEMPLATE/)** & **[`.github/PULL_REQUEST_TEMPLATE.md`](./.github/PULL_REQUEST_TEMPLATE.md)** — Structured bug/feature forms and PR checklist.

---

## Licensing

- **Original Application Code:** Licensed under the standard, unmodified **MIT License** — see [`LICENSE`](./LICENSE) (`Copyright (c) 2026 Aditya Annaso Patil`).
- **Protected Assets, Religious Content & Third-Party Notices:** Darbar branding, donation QR/UPI details, official calendar data, devotional texts, Granth transcriptions, scanned verification crops, photographs, posters, audio, external platform media, and third-party libraries/OCR assets are **not** covered by the root MIT License. See [`ASSET-LICENSES.md`](./ASSET-LICENSES.md) for the complete asset inventory, permission status, unresolved items, and third-party license details.
- **Bundled OCR Notices:** See [`public/ocr/THIRD_PARTY_NOTICES.md`](./public/ocr/THIRD_PARTY_NOTICES.md) and [`public/ocr/LICENSE-APACHE-2.0.txt`](./public/ocr/LICENSE-APACHE-2.0.txt).

---

## Reusing This Project for Another Spiritual Community

The original application architecture is reusable under the MIT License for temples, trusts, or community groups seeking an offline-first bilingual devotional PWA. Before publishing a fork or derivative project, replace all Darbar-specific branding, icons, official donation QR/UPI identifiers, contacts, addresses, external Google Photos/YouTube links, calendars, religious texts, images, and audio — see the full replacement checklist in [`ASSET-LICENSES.md`](./ASSET-LICENSES.md#5-safe-reuse-guidance-for-forks--downstream-projects).

---

## Maintainer

**Aditya Annaso Patil** — Application code author & maintainer.  
Built for **Shri Swami Samarth Seva Darbar, Jaysingpur** (Kolhapur, Maharashtra).

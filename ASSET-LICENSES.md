# Asset & Content Licensing Notice (`ASSET-LICENSES.md`)

**Application:** Shri Swami Samarth Seva Darbar, Jaysingpur (`v2.7.1`)
**Last Updated:** 2027-01-02 (Milestone MP093; OCR compliance verified under OS-01.02)

> **Important Legal Notice:** This file documents repository licensing boundaries for transparency and safe reuse. It is not formal legal advice. Statements marked **"Owner-confirmed"** reflect confirmation provided by the project owner (including verbal/informal permissions where noted) and have **not** been independently verified through written legal instruments or copyright filings.

---

## 1. Clear Licensing Boundary

### A. Original Application Code — MIT License
Original software source code, UI components, hooks, build/server code, tests, scripts, and original utility logic authored by the project owner are licensed under the standard, unmodified **MIT License** in [`LICENSE`](./LICENSE) (`Copyright (c) 2026 Aditya Annaso Patil`).

The MIT License places **no additional restrictions** on using, modifying, redistributing, or commercially reusing the original application code itself.

### B. Separately Protected Materials — NOT Covered by MIT
The MIT License in `LICENSE` does **not** extend to, transfer ownership of, or grant sublicensing rights over third-party, publisher-owned, Darbar-owned, religious edition, photographic, audio, branding, payment, or external-platform materials listed in Section 2.

> **No Automatic Sublicensing:** Owner-confirmed permission to publish or display a third-party, publisher, or Darbar material inside this application does **not** automatically authorize downstream forks, mirrors, or third parties to redistribute or sublicense that material under the MIT License. Anyone reusing this repository must obtain independent rights or replace those materials (see Section 5).

---

## 2. Separately Protected Materials & Asset Inventory

| Category | Repository Paths | Source / Attribution Observed in Repo | Permission Status | Unresolved Concerns / Notes |
| --- | --- | --- | --- | --- |
| **Granth Transcriptions (Runtime & Staging)** | `src/data/granth/durgaSaptashati.json`<br>`src/data/granth/malhariSaptashati.json`<br>`src/data/granth/catalogMeta.json`<br>`docs/granth-transcription/durga/d1.json`–`d6.json`<br>`docs/granth-transcription/malhari/m1.json`–`m5.json` | As recorded in `docs/GRANTH_SOURCE_AUDIT.md`:<br>• *Shri Durga Saptashati (Marathi)* back cover prints `श्री स्वामी समर्थ प्रकाशन, श्री गुरुपीठ त्र्यंबकेश्वर, जि. नाशिक (महाराष्ट्र)` and `© सर्वाधिकार प्रकाशकाधीन` (text attributed in colophon to `श्री अच्युत`).<br>• *Shri Malhari Saptashati* title page references `अखिल भारतीय श्री स्वामी समर्थ गुरुपीठ, श्रीक्षेत्र त्र्यंबकेश्वर, जि. नाशिक`. | **Owner-confirmed** permission for public GitHub publication of transcriptions, based on **verbal authorization** (no written license instrument in repo). | **Unresolved / Boundary:** Written authorization remains **independently unverified**. This permission covers publication in this repository/app only and does **not** automatically authorize downstream MIT sublicensing or transfer of publisher/commentary copyrights. |
| **Scanned Verification Images (Granth Audit Crops)** | `docs/granth-transcription/verification/u01_malhari_p17_full.png`<br>`docs/granth-transcription/verification/u02_durga_p05_native.jpg`<br>`docs/granth-transcription/verification/u03_durga_p113_native.jpg` | Verification crops derived from the scanned Granth source PDFs referenced in `docs/GRANTH_SOURCE_AUDIT.md`. | **Owner-confirmed** permission for public GitHub publication of scanned pages/crops, based on **verbal authorization** (no written license instrument in repo). | **Unresolved / Boundary:** Written authorization remains **independently unverified**. Derived from printed editions carrying publisher notices; publication permission does **not** automatically authorize downstream MIT sublicensing. |
| **Devotional Texts & Corpora** | `src/data/saramrutData.json`<br>`src/data/saramrut.ts`<br>`src/data/stotraCorpus.ts`<br>`src/data/stotraIndex.ts`<br>`src/data/stotras/additionalStotras.ts`<br>`src/data/stotras/darbarStotras.ts`<br>`src/data/stotras/ramRakshaAndVenkateshMarathi.ts`<br>`src/data/stotras/shortStotras.ts`<br>`src/data/stotras/vishnuSahasranam.ts`<br>`src/data/darbarAartiData.ts`<br>`src/data/darbarCharanSevaData.ts`<br>`src/data/darbarMantraVibhagData.ts` | Traditional Sanskrit/Marathi devotional works and Darbar-reviewed transcriptions (`darbarCharanSevaData.ts` notes owner-reviewed Darbar PDF verbatim transcription). | **Owner-confirmed** for inclusion in this app. | **Unresolved:** Upstream edition-specific copyrights, modern Marathi translations, and specific Darbar booklet compilations have not been independently verified for downstream MIT sublicensing. Underlying TypeScript interfaces/helper code remain MIT; the devotional text editions themselves are excluded. |
| **Official Darbar Calendar & Festival Content** | `src/data/calendar2026Data.ts`<br>`src/data/calendar2027Data.ts`<br>`src/data/dattaJayanti2026.ts` | `calendar2027Data.ts` records derivation from `Calendar 2027(1).pdf` (printed Darbar Tithi, Nakshatra, events, Sankashti moonrise & 6 Muhurat categories). `dattaJayanti2026.ts` contains Darbar event schedules. | **Owner-confirmed** Darbar calendar & event schedules. | **Unresolved:** Printed calendar publication rights / downstream MIT sublicensing authorization are not documented via written license. Locally calculated astronomical helper logic in `src/utils/` is separate from the authoritative Darbar calendar data. |
| **Darbar Branding, Identity, Contacts & Service Info** | `src/data/kendraData.ts`<br>`src/data/kendraSocialServicesData.ts`<br>`metadata.json`<br>`public/favicon.ico`<br>`public/favicon.png`<br>`public/icon.svg`<br>`public/apple-touch-icon.png`<br>`public/pwa-192x192.png`<br>`public/pwa-512x512.png`<br>`public/pwa-maskable-512x512.png` | Shri Swami Samarth Seva Darbar, Jaysingpur names, contact numbers, email, service descriptions, and branded app icons derived from Darbar imagery. | **Owner-confirmed** for the official Darbar app. | **Unresolved:** No formal trademark/brand license is attached. Forks must not imply official Darbar endorsement or reuse Darbar contact numbers and icons. |
| **Portraits, Photographs & Event Posters** | `public/assets/donation/swami-original-portrait.jpg`<br>`public/assets/donation/swami-original-watermark.jpg`<br>`public/assets/aistudio/img_2912_1024_edcd846d.jpg`<br>`public/splash-murti-mobile.webp`<br>`public/splash-murti-opt.jpg`<br>`public/splash-murti-opt.webp`<br>`public/datta-jayanti-poster-2026.jpg`<br>`public/assets/aistudio/0ae4c015-d190-48c0-b908-9b58a632301e_ea41d40b.jpg` | Darbar murti/Swami photographs and Datta Jayanti 2026 event poster (`datta-jayanti-poster-2026.jpg` and `0ae4c015-d190-48c0-b908-9b58a632301e_ea41d40b.jpg` are byte-identical copies). | **Owner-confirmed** for app display (no written photographer/designer release in repo). | **Unresolved:** Original photographer/designer copyright ownership and written redistribution releases are not independently verified in this repository. Excluded from MIT sublicensing. |
| **Audio Assets** | `public/audio/swami_samarth_chant.mp3`<br>`public/audio/swami_samarth_male2.mp3`<br>`src/utils/chantAudioBase64.ts` | Bundled devotional chant audio recordings and embedded base64 chant/chime audio data. | **Owner-confirmed** redistribution permission for all bundled devotional recordings (no written license instrument in repo). | **Unresolved / Boundary:** Written performer/recording rights evidence remains **independently unverified**. Redistribution permission confirmed by the owner does **not** automatically authorize downstream MIT sublicensing. |
| **Donation QR & Official Payment Destination** | `public/assets/aistudio/Darbar_QR_136cc54d.png`<br>`DARBAR_OFFICIAL_UPI_ID` / `DARBAR_OFFICIAL_UPI_PAYLOAD` in `src/data/kendraData.ts` | Official Darbar donation QR image and bank UPI destination (`Getepay.gvi.SB0354302@vvsbbank`) confirmed by the owner (per `src/data/kendraData.ts` comments). | **Owner-confirmed** for the official Darbar donation flow only. | **Critical Safety Boundary:** Payment destinations and QR images are strictly non-MIT and must **never** be retained by third-party forks or reused to collect funds under another identity. |
| **External Media & Linked Third-Party Platforms** | `src/data/templeGallery.ts` (Google Photos album link & seed photo URLs)<br>`src/data/youtubeChannel.ts` (YouTube channel `@kumudinidabade` / `Swaamirajmaaulii`, thumbnails & watch links)<br>`src/data/kendraSocialServicesData.ts` (Instagram handle)<br>`src/data/kendraData.ts` (Abhyasika Instagram handle)<br>`src/data/calendar2026Data.ts` (`GURUPITH_INFO` Maps & Meet URLs) | Content hosted on Google Photos, YouTube, Instagram, Google Maps, and Google Meet. Each item remains subject to the rights of its respective creator and the hosting platform's terms of service. | Linked/embedded reference only; **not** owned by the app author or licensed under MIT. | **Unresolved:** Cached/seed external URLs (`lh3.googleusercontent.com`, `i.ytimg.com`) point to third-party-hosted media whose availability, licensing, and terms may change at any time. |

> **Private Local Archives (Excluded from Repository / Public Builds):** Source PDFs, rollback checkpoints, and archived development snapshots stored outside `public/` and `dist/` (such as `.aistudio/private-archive/`) are **not** distributed under MIT and must remain private.

---

## 3. Bundled Third-Party Runtime Assets & npm Dependencies

All third-party libraries and runtime assets remain under their own original licenses and copyright notices. This repository does **not** relicense them under MIT.

### A. Bundled OCR Runtime & Language Models (`public/ocr/`)
Verified locally by SHA-256 comparison against installed `node_modules/` packages (**6/6 byte-for-byte unmodified matches**) and against authoritative upstream GitHub repositories. Full third-party notice and license files are bundled in both the repository and distributed builds (`dist/ocr/`):
- [`public/ocr/THIRD_PARTY_NOTICES.md`](./public/ocr/THIRD_PARTY_NOTICES.md)
- [`public/ocr/LICENSE-APACHE-2.0.txt`](./public/ocr/LICENSE-APACHE-2.0.txt) (exact unmodified copy of `node_modules/tesseract.js-core/LICENSE`, *Apache License, Version 2.0, January 2004*)

Both notice files reside under `public/ocr/`, which is already ignored by Workbox (`**/ocr/**` in `vite.config.ts`), so they add **0 bytes** to the offline precache.

| Static File in `public/ocr/` | Matching Installed Source Package | Verified License (Model vs. Wrapper) | Local & Upstream Evidence |
| --- | --- | --- | --- |
| `public/ocr/worker.min.js` | `tesseract.js@7.0.0` (`dist/worker.min.js`)<br>Repo: `https://github.com/naptha/tesseract.js` | **`Apache-2.0`** | Local `node_modules/tesseract.js/LICENSE.md` (*Apache License, Version 2.0*); no `NOTICE` file in package. Bundled via `public/ocr/LICENSE-APACHE-2.0.txt`. |
| `public/ocr/core/tesseract-core-lstm.wasm.js`<br>`public/ocr/core/tesseract-core-relaxedsimd-lstm.wasm.js`<br>`public/ocr/core/tesseract-core-simd-lstm.wasm.js` | `tesseract.js-core@7.0.0` (author: `antimatter15`)<br>Repo: `https://github.com/naptha/tesseract.js-core` | **`Apache-2.0`** | Local `node_modules/tesseract.js-core/LICENSE` (*Apache License, Version 2.0*); no `NOTICE` file in package. Copied verbatim to `public/ocr/LICENSE-APACHE-2.0.txt`. |
| `public/ocr/lang/eng.traineddata.gz` | `@tesseract.js-data/eng@1.0.0` (`4.0.0_best_int/eng.traineddata.gz`, author: `Balearica <admin@scribeocr.com>`) | **Underlying model: `Apache-2.0`**<br>**npm wrapper `package.json`: `MIT`** | Underlying `4.0.0_best_int` model originates from `naptha/tessdata` (integerized from `tesseract-ocr/tessdata_best`), both **Apache-2.0** (`github.com/tesseract-ocr/tessdata_best/blob/main/LICENSE`). The npm wrapper declares `MIT` in `package.json` but omits a standalone `LICENSE`/`NOTICE` file. |
| `public/ocr/lang/mar.traineddata.gz` | `@tesseract.js-data/mar@1.0.0` (`4.0.0_best_int/mar.traineddata.gz`, author: `Balearica <admin@scribeocr.com>`) | **Underlying model: `Apache-2.0`**<br>**npm wrapper `package.json`: `MIT`** | Underlying `4.0.0_best_int` model originates from `naptha/tessdata` (integerized from `tesseract-ocr/tessdata_best`), both **Apache-2.0** (`github.com/tesseract-ocr/tessdata_best/blob/main/LICENSE`). The npm wrapper declares `MIT` in `package.json` but omits a standalone `LICENSE`/`NOTICE` file. |

**OCR Compliance Notes:**
- Apache-2.0 Section 4 license delivery for `worker.min.js`, `tesseract-core-*.wasm.js`, and the underlying `eng.traineddata.gz` / `mar.traineddata.gz` models is addressed by bundling `public/ocr/LICENSE-APACHE-2.0.txt` and `public/ocr/THIRD_PARTY_NOTICES.md` (with zero modifications to the six copied files).
- **Remaining minor discrepancy flagged:** Installed npm wrappers `@tesseract.js-data/eng@1.0.0` and `@tesseract.js-data/mar@1.0.0` declare `"license": "MIT"` in `package.json` without bundling their own standalone `LICENSE` or `NOTICE` text file; no fabricated wrapper license text was created. No separate `NOTICE` file was present in any of the four installed OCR npm packages.

### B. Direct npm Dependencies (from installed `node_modules/*/package.json`)
License identifiers observed directly in installed package metadata at `v2.7.0` (historical pre-`SEC-03` snapshot; `dotenv`, `autoprefixer`, and `esbuild` were subsequently removed from `package.json`):

| License | Packages |
| --- | --- |
| **Apache-2.0** | `@google/genai`, `sharp`, `tesseract.js`, `typescript` |
| **BSD-2-Clause** | `dotenv` |
| **ISC** | `lucide-react` |
| **MIT** | `@tailwindcss/vite`, `@tesseract.js-data/eng`, `@tesseract.js-data/mar`, `@types/express`, `@types/node`, `@types/react`, `@types/react-dom`, `@vitejs/plugin-react`, `autoprefixer`, `esbuild`, `express`, `jspdf`, `react`, `react-dom`, `tailwindcss`, `tsx`, `vite`, `vite-plugin-pwa` |

Transitive dependencies inside `node_modules` and `bun.lock` carry their own respective licenses and notices; consult each package's upstream `LICENSE` file before distributing binaries or bundles.

---

## 4. Summary of Unresolved Licensing Items

The following items are explicitly **flagged as unresolved** (written evidence remains independently unverified, or upstream notice text is absent locally). Owner-confirmed permission for publication/redistribution in this repository does **not** automatically confer downstream MIT sublicensing rights:

1. **Granth & Scanned Pages:** Owner confirms permission for public GitHub publication of both transcriptions (*Shri Durga Saptashati* and *Shri Malhari Saptashati*) and scanned verification crops based on **verbal authorization**; written publisher authorization remains independently unverified and does not grant downstream MIT sublicensing rights.
2. **Devotional Text Compilations:** Independent verification of edition-specific copyright status for traditional/Darbar devotional texts, Aartis, Charan Seva, Mantra Vibhag, and Saramrut JSON data.
3. **Photographs, Icons & Posters:** Written copyright/usage releases from original photographers, artists, or designers for murti/Swami photographs, app icons, and the Datta Jayanti 2026 poster.
4. **Bundled Devotional Audio:** Owner confirms redistribution permission for all bundled devotional recordings; written performer/recording rights evidence remains independently unverified and does not grant downstream MIT sublicensing rights.
5. **Darbar Branding & Calendars:** Formal trademark/name-usage policy from Shri Swami Samarth Seva Darbar, Jaysingpur regarding Darbar branding, official calendar datasets, and service descriptions.
6. **OCR Wrapper Notice Discrepancy (Low Risk):** Apache-2.0 license text and provenance are now bundled in `public/ocr/LICENSE-APACHE-2.0.txt` and `public/ocr/THIRD_PARTY_NOTICES.md`. However, installed npm wrappers `@tesseract.js-data/{eng,mar}@1.0.0` declare `MIT` in `package.json` without shipping a standalone `LICENSE`/`NOTICE` file (whereas the underlying `4.0.0_best_int` models in `naptha/tessdata` and `tesseract-ocr/tessdata_best` are `Apache-2.0`). No separate `NOTICE` file exists in any of the four installed OCR packages, and upstream commit-level notices in `tesseract-ocr/tessdata_best` were not exhaustively audited.

---

## 5. Safe Reuse Guidance for Forks & Downstream Projects

If you fork or adapt this MIT-licensed application code for another temple, community, or organization, replace all Darbar-specific and separately protected items before publishing:

1. **Branding & Icons:** Replace app name/description in `metadata.json`, `index.html`, `package.json`, `vite.config.ts`, `src/data/releaseNotes.ts`, and icon assets in `public/` (`favicon.*`, `icon.svg`, `apple-touch-icon.png`, `pwa-*.png`).
2. **Payment Destinations & Donation QR:** Immediately replace `public/assets/aistudio/Darbar_QR_136cc54d.png` and all Darbar UPI identifiers, beneficiary strings, and receipt headers in `src/data/kendraData.ts` (and related donation settings). Never collect payments using Shri Swami Samarth Seva Darbar's QR or UPI ID.
3. **Contacts, Addresses & Social Links:** Replace phone numbers, emails, addresses, Google Maps links, Google Meet links, and Instagram handles in `src/data/kendraData.ts`, `src/data/kendraSocialServicesData.ts`, and `src/data/calendar2026Data.ts`.
4. **External Media Configuration:** Replace the Google Photos shared album URL/seed URLs in `src/data/templeGallery.ts` (and `server.ts`) and the YouTube channel ID/handle/seed videos in `src/data/youtubeChannel.ts` (and `server.ts`).
5. **Calendars, Devotional Texts, Images & Audio:** Replace `src/data/calendar2026Data.ts`, `src/data/calendar2027Data.ts`, `src/data/dattaJayanti2026.ts`, Granth/Stotra/Saramrut/Aarti/Mantra data files, `docs/granth-transcription/`, Darbar photographs/posters, and `public/audio/*` (plus `src/utils/chantAudioBase64.ts`) with content you own or have explicit permission to redistribute.
6. **Attribution:** Retain the MIT copyright and license notice from `LICENSE` for original application code, and preserve all applicable third-party open-source license notices.

# Project Master Knowledge Transfer (KT)

- **Project:** Shri Swami Samarth Seva Darbar, Jaysingpur (Offline-First Bilingual PWA)
- **Live Application URL:** `https://swami-darbar-jsp.ai.studio`
- **Repository Reference:** `https://github.com/Aditya5576/Swami-Darbar-Jsp` (historical sync records in `docs/CHANGE_LOG.md`; current container has no local `.git` metadata: `NO_GIT_REPO`)
- **Primary Development Platform:** Google AI Studio (Codex/Antigravity strictly read-only when explicitly approved — `MP067`)
- **Source Version (`package.json` & `src/data/releaseNotes.ts`):** `2.7.0` (`releaseId: '2026-12-30-v2-7-0-release'`; deployed production parity unverified in this container)
- **Open-Source Licensing & Governance (`OS-01`–`OS-04`):** Root MIT `LICENSE` (`Copyright (c) 2026 Aditya Annaso Patil`), `ASSET-LICENSES.md`, `public/ocr/{LICENSE-APACHE-2.0.txt,THIRD_PARTY_NOTICES.md}`, `README.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md` (Contributor Covenant v2.1), `SECURITY.md`, `.github/ISSUE_TEMPLATE/*`, `.github/PULL_REQUEST_TEMPLATE.md`. Approved public contact for private security & CoC reports: `adityapatil2348@gmail.com`.
- **Latest Verification Context:**
  - Last application code/test verification (`MP089.01`, prior to docs-only `OS-01`–`OS-04`): `160/160` tests PASS (`5` test files in `package.json`), `tsc --noEmit` PASS, `compile_applet` PASS, strict UTF-8 PASS (`0` split surrogates).
  - Container status (`OS-04`): `NO_GIT_REPO` (Git history NOT scanned; GitHub PVR unverified), `NO_BROWSER_BINARIES` (live browser/physical-device QA unverified), `.aistudio/` absent post-rehydration (external owner backup verified for MP084 Panchang snapshot).

## 1. Tech Stack (`package.json`, `vite.config.ts`)
- **Frontend:** React `^19.0.1` (installed `19.3.1`), TypeScript `^7.0.2`, Vite `^8.3.8` (installed `8.4.5`), `@tailwindcss/vite` `^4.3.3`, `vite-plugin-pwa` `^2.0.0` (Workbox `generateSW`), `lucide-react` `^0.546.0`
- **OCR & PDF:** `tesseract.js` `^7.0.0` (`public/ocr/` static worker/WASM/`eng+mar` traineddata, excluded from initial precache), `jspdf` `^4.2.1` (Canvas-only; optional `html2canvas`/`index.es`/`purify.es` excluded from precache)
- **Backend:** Express `^4.21.2` (`server.ts`, Node `>=22.18.0`, dev via `tsx server.ts --dev`, prod via `node server.ts` on `PORT=3000`)
- **Lockfile & Peer-Dependency Note:** Only `bun.lock` (`177,765 B`) is committed (no `package-lock.json`). Recommended install: `bun install --frozen-lockfile`. Fallback if using npm: `npm install --legacy-peer-deps` (`vite@8.4.5` optional peer `esbuild: "^0.27.0 || ^0.28.0"` vs `package.json` `esbuild: "^0.25.0"`).
- **Declared-Only Package:** `@google/genai` (`^2.4.0`), `.env.example` (`GEMINI_API_KEY`), and `metadata.json` (`MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`) exist with `0` imports in `src/` or `server.ts`.

## 2. Technical Architecture (`v2.7.0`)

| Subsystem | Implemented Behavior | Key Constraints / Status |
| :--- | :--- | :--- |
| **Bootstrapping & Shell** | `src/main.tsx` wraps `<App />` in `<AppErrorBoundary>` and registers Workbox SW (`public/sw-custom.js`). `#app-shell` locks fixed viewport flex layout (`#app-top-header`, `#app-scroll-container`, `#app-bottom-nav`), `useBackLayer` LIFO navigation (`navigationStack.ts`), and `ResizeObserver` CSS vars. | iOS keyboard jump listener guarded (`scrollNav.ts`, `text-base` inputs, no `backdrop-blur` on pinned bars). Physical iOS/Android QA `UNVERIFIED`. |
| **Code Splitting & Offline** | Lazy tabs/modals with `BottomNav` intent prefetch; Workbox `generateSW` (`lang: 'mr'`), `**/ocr/**` excluded from initial precache; `cleanupObsoleteOfflineCacheEntries()` removes deprecated duplicate manual caches on startup. | Initial load requires network; live feeds require internet; `swami_offline_vault_v1` IDB stores user MP3/MP4 (`<= 150 MB` each, never auto-evicted). |
| **Calendar & Festivals** | **`SUPPORTED_YEARS = [2026, 2027, 2028]` (`1,096` days).** `2026` (`calendar2026Data.ts`, `dattaJayanti2026.ts`) & `2027` (`calendar2027Data.ts`, 6 Muhurat categories, 3 paired Bhagwat Ekadashis, eclipse notes) are curated official datasets (`isEstimated: false`); `2028` remains estimated (`isEstimated: true`). `getTodayDateInfo()` anchors to `Asia/Kolkata`. | Detailed daily Panchang (`MP080`–`MP084`) **deferred** (`MP085`) pending owner religious review & external backup restoration. |
| **Scriptures, Readers & Japa** | *Shri Durga Saptashati* & *Shri Malhari Saptashati* (`GranthSangrahView`, `GranthReaderView`), *Shri Swami Charitra Saramrut* (21 Adhyays), Stotra Sangrah (`25` entries, lazy `stotraCorpus.ts`), Mantra Vibhag (`49` flat sequential mantras, `MantraVibhagReader`), Aarti & Charan Seva (`DevotionalDocumentReader`), oval 108-bead `RudrakshaJapaMala` with `swami_japa_state_journal_v1` recovery journal, `useOutsideDismiss`, sticky Back buttons, `bilingualSearch.ts` (`LRU 3072`). | Verbal publication/redistribution permission noted in `ASSET-LICENSES.md` (written evidence unverified). |
| **Kendra Services & Gallery** | Balanced 8-service grid (`01` Donation Seva, `02` Krupasindhu Abhyasika, `03` Goseva, `04` Arogya Mandir, `05` Annachhatra & Bhakt Niwas, `06` Hospital Patient Food Seva, `07` Darbar Info, `08` Photo Gallery sorted newest-first via `server.ts` `no-store` refresh). | `ABHYASIKA_INFO.posterAvailable = false` (poster file pending). |
| **Donation & Annapurna Reminder** | Official Darbar QR (`officialQrEnabled: true`), on-device Tesseract.js v7 OCR (`eng+mar`, fail-closed Marathi safety scan), `jsPDF` **provisional (payment unverified)** acknowledgement (`SwamiDarbar-DDMMYY-NNNN`) backed by IndexedDB `swami_donation_ack_db_v1`. Monthly Shri Mata Annapurna Yojana modal (`6 × ₹15 = ₹90`, voluntary, 10th deadline, IST `29th / Feb 28 non-leap, 1st, 2nd`). | `exactUpiPayeeName: null` (beneficiary unverified warning shown). **`MP090` direct UPI cancelled.** |
| **Personal Backup** | `personalBackup.ts` (`swami-darbar-personal-backup` v1, `<= 5 MiB` plain JSON, allowlist-only: notes, Japa, Saramrut, Durga/Malhari Granth, Stotra prefs) with mandatory pre-restore recovery download + confirmation gate (`recovery_required`/`recovery_stale`/`snapshot_failed`), `conflict_changed`, `preserve` default vs confirmed `replace` (queues `swami_japa_state_journal_v1` removal on `replace`). | Excludes app settings, caches, ack counters, and IDB media blobs. |
| **Server (`server.ts`)** | Allowlisted proxies: `GET /api/youtube/kumudinidabade`, `GET /api/gallery/temple-photos`, `GET /api/gallery/download`, `GET /ocr/lang/:file`; static `dist/` hosting with `no-cache` for shell/SW files & security headers (`nosniff`, `Referrer-Policy`, `Permissions-Policy`, CSP without `X-Frame-Options` for iframe preview). | No external database; no user accounts. |

## 3. Cross-References
- Root overview & setup: `README.md`, `CHANGELOG.md`
- Licensing & governance: `LICENSE`, `ASSET-LICENSES.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`
- Component map: `docs/COMPONENT_REGISTRY.md` | Dependency graph: `docs/DEPENDENCY_MAP.md`
- Storage & API audit: `docs/STORAGE_AND_API_AUDIT.md` | Handover & history: `docs/MILESTONE_TRACKER.md`, `docs/AI_HANDOVER.md`, `docs/CHANGE_LOG.md`
- Plain-language guide: `docs/EXPLAINME.md`

# Storage, API & Production Safety Audit

## 1. External Database Determination
- **Finding:** **NO external database exists.** Confirmed across `src/`, `server.ts`, `package.json`, and `metadata.json` (zero Firebase, Supabase, Cloud SQL, Postgres, MongoDB, or SQLite).
- Server persistence consists strictly of volatile in-memory caches inside `server.ts` (`cachedVideos`, `cachedGalleryPhotos`).
- **Impact:** All user data lives **client-side only** in browser storage. Clearing browser/PWA data, private browsing termination, browser storage eviction, or switching/reinstalling on a device permanently deletes user notes, Japa count, and Parayan progress unless a user-approved backup/export workflow is added later.

## 2. Persistent Store Contracts (DO NOT BREAK)

### A. `localStorage` Keys
| Key | Format | Read Sites | Write / Remove Sites | Failure Guard |
| :--- | :--- | :--- | :--- | :--- |
| `swami_app_lang` | `'mr' \| 'en'` | `LanguageContext.tsx:30` | `LanguageContext.tsx:42` | `try/catch` |
| `swami_seen_release_key_v1` | `"<version>:<buildId>"` | `releaseNotes.ts:83` | `releaseNotes.ts:103` | `try/catch` |
| `swami_note_<YYYY-MM-DD>` | `string` (**CRITICAL**) | `dayNotesStorage.ts:56,75` | `dayNotesStorage.ts:98,100` | `try/catch` + unsaved text retention |
| `swami_saramrut_parayan_mode` | `'3day' \| '7day' \| '21day'` | `saramrutStorage.ts` (`SaramrutView`) | `saramrutStorage.ts` (`SaramrutView`) | Validated read + `try/catch` post-mount write (`prev*Ref` + `role="alert"`) |
| `swami_saramrut_completed_adhyays` | `number[]` (**CRITICAL**) | `saramrutStorage.ts` (`SaramrutView`) | `saramrutStorage.ts` (`SaramrutView`) | Strict `1..21` unique array validation + `try/catch` post-mount write |
| `swami_saramrut_bookmark` | `number \| null` (**CRITICAL**) | `saramrutStorage.ts` (`SaramrutView`) | `saramrutStorage.ts` (`SaramrutView`) | Validated `1..21` / `null` + `try/catch` post-mount write |
| `swami_saramrut_last_read` | `{ adhyayId, scrollPercent, updatedAt }` (**CRITICAL**) | `saramrutStorage.ts` (`SaramrutView`) | `saramrutStorage.ts` (`SaramrutView`) | Struct/bounds validation + `try/catch` post-mount write |
| `swami_saramrut_reader_prefs` | `{ fontSize, theme }` | `saramrutStorage.ts` (`SaramrutView`) | `saramrutStorage.ts` (`SaramrutView`) | Enum validation + `try/catch` post-mount write |
| `swami_stotra_reader_prefs_v1` | `{ fontSize, theme }` | `stotraPrefsStorage.ts:32` | `stotraPrefsStorage.ts:59` | `try/catch` + enum sanitization |
| `swami_total_malas` | numeric `string` (**CRITICAL**) | `japaStorage.ts` (`NityaSevaView`) | `japaStorage.ts` (`NityaSevaView`) | `try/catch` + strict non-negative integer check + reset write check + alert |
| `swami_current_japa_count` | numeric `string` (**CRITICAL**) | `japaStorage.ts` (`NityaSevaView`) | `japaStorage.ts` (`NityaSevaView`) | `try/catch` + strict non-negative integer check + reset write check + alert |
| `swami_daily_notif_settings` | `NotificationSettings` JSON | `notificationService.ts:107` | `notificationService.ts:118` | `try/catch` |
| `swami_custom_timer_state` | `CustomTimerState` JSON | `notificationService.ts:724` | `notificationService.ts:730,741,743` | `try/catch` |
| `swami_data_saver_preference_v1` | `'auto' \| 'always' \| 'off'` | `useNetworkStatus.ts:50` | `useNetworkStatus.ts:62` | `try/catch` + `storage`/custom events |
| `swami_offline_seva_prepared_at` | ISO timestamp | `offlineMediaStore.ts:315` | `offlineMediaStore.ts:532,534` | `try/catch` |
| `swami_offline_seva_prepared_status` | `'ready' \| 'partial' \| 'failed'` | `offlineMediaStore.ts:353` | `offlineMediaStore.ts:530` | `try/catch` |
| `swami_core_calendar_precached_at` | ISO timestamp | `offlineMediaStore.ts:579` | `offlineMediaStore.ts:717` | `try/catch` |
| `swami_kumudini_videos_cache_v1` | `ChannelVideo[]` | `SwamiVideosView.tsx:91`, `OfflineVaultModal.tsx:66` | `SwamiVideosView.tsx:187`, `offlineMediaStore.ts:472` | `try/catch` + `sanitizeVideos` |
| `swami_temple_gallery_cache_v1` | `TemplePhoto[]` | `TempleGalleryView.tsx:57` | `TempleGalleryView.tsx:130` | `try/catch` + `GOOGLE_PHOTO_BASE_REGEX` |

### B. `sessionStorage`, IndexedDB & Cache Storage
- **`sessionStorage`:** `swami_offline_banner_dismissed_v1` (`OfflineIndicator.tsx:10-42`).
- **IDB `swami_offline_vault_v1` (store `media_files`, keyPath `mediaId`):** `offlineMediaStore.ts:6-279` (`<= 150 MB` blobs; `TARAK_MANTRA_MEDIA_ID = 'tarak_mantra_9f5E0fBuJdU'`).
- **IDB `swami_notif_prefs_v1` (store `prefs`, key `'daily'`):** Synced between `notificationService.ts:68-86` and `public/sw-custom.js:18-99`.
- **Cache Storage:** Workbox precache + 6 Workbox runtime caches + manual caches `swami-offline-seva-assets-v1` (`coreUrls`: 6 items) and `swami-core-calendar-data-v1` (`/__offline-core-calendar-2026.json` + `6` `CORE_CALENDAR_PRECACHE_URLS`). Note: actual offline persistence remains subject to device browser storage quotas and OS eviction (especially Safari ITP/private browsing).

## 3. Express API Endpoints (`server.ts`)
- `GET /api/youtube/kumudinidabade`: Allowlisted YouTube Atom XML parser, 10m TTL cache, static seed fallback (`L478-L533`).
- `GET /api/gallery/temple-photos`: Allowlisted Google Photos album HTML regex extractor, 15m TTL cache, seed fallback (`L535-L595`).
- `GET /api/gallery/download?index=N`: Streams `=w1800` image with `15 MB` cap, `12s` timeout, disconnect abort (`L597-L628`).
- **Security Check (M01.03 / M02.01):** `server.ts` fetches fixed upstream YouTube/Google Photos album endpoints and index-bounded gallery items rather than arbitrary user-supplied URLs (mitigating open-URL SSRF). No secret tokens matching scanned patterns (`AIza...`, `ghp_...`, private keys) were observed in audited source files or client bundles (`__APP_BUILD_ID__` injected at `vite.config.ts:11`). Live third-party embeds (`youtube-nocookie.com`, `fonts.googleapis.com`) require network unless previously cached. Private uploads (`27` files, `6.91 MiB`) remain outside `public/` and `dist/` under `.aistudio/private-archive/assets/aistudio/`, and `.gitignore` excludes local/generated artifacts while preserving `!.env.example` (note: AI Studio native GitHub sync may evaluate workspace files beyond custom `.gitignore` rules, so remote PR/sync diffs must still be checked).

## 4. Safety Audit Findings

### RESOLVED in M02.01
1. **Japa & Saramrut `localStorage` Guards:** Added `src/utils/japaStorage.ts` and `src/utils/saramrutStorage.ts` and integrated them into `NityaSevaView.tsx` and `SaramrutView.tsx` with strict validation, quota/unavailable handling, `prev*Ref` post-mount write guards, honest reset failure feedback, and `role="alert"` warnings (**PASS** in unit/SSR tests).
2. **Modal Accessibility (`useDialogA11y`):** Integrated `useDialogA11y` on `MuhuratAndSevaMargView.tsx` Darshan modal and `TempleGalleryView.tsx` Lightbox (preserving `ArrowLeft`/`ArrowRight` and swipe navigation; **PASS** in structural/SSR tests).

### CONFIRMED Open Findings
1. **Unreferenced `public/test_crop.jpg` (`312,528 B`):** Zero references in `src/`, `index.html`, or `server.ts`; ignored from Workbox precache via `vite.config.ts:62`, still copied to `dist/test_crop.jpg`. Retained untouched per owner scope (`REQ-TECH-007`).
2. **Retained Platform AI Dependencies:** `@google/genai` (`package.json:20`), `GEMINI_API_KEY` (`.env.example:4`), and `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` (`metadata.json:6`) remain configured with `0` code imports pending platform compatibility verification.
3. **2027+ Panchang Estimation & System Timezone Dependency:** `calendarMultiYear.ts:168-189` uses `new Date(year, monthNumber - 1, d)` (device local timezone rather than pinned `Asia/Kolkata`) and mean synodic estimation (`29.530588d`), causing ±1 day drift risk for non-2026 Ekadashi/Sankashti/Tithi dates.
4. **Google Photos Scraper Fragility:** `server.ts:199-243` relies on HTML regex scraping, falling back to the 6-photo seed list if upstream markup changes.
5. **Manifest Shortcuts Pending (`M04`):** `vite.config.ts:32` (`#7c2d12`) matches `index.html:17`, while manifest `shortcuts` and URL `?tab=` parsing remain deferred to `M04`.
6. **Foreground-Only Custom Timer:** `NotificationModal.tsx:91-118` uses in-memory `setInterval`; closing the app cancels/delays timer completion alerts.

### POSSIBLE / POTENTIAL Risks
1. **Quota Exhaustion in Offline Media Vault:** Importing multiple `<= 150 MB` files into IDB without automatic LRU eviction may hit browser origin limits on low-storage devices.
2. **Stale Precache on Rapid Repetitive Deploys:** `swami-core-calendar-data-v1` manual snapshot (`2026-core-v1`) relies on user clicking Pre-cache or browser SW update lifecycle.
3. **YouTube Embed `postMessage` Drift:** Custom Play/Pause buttons in `NityaSevaView` & `SwamiVideosView` may desync if the user taps inside the YouTube iframe directly.
4. **Hardcoded Ekadashi Count Copy:** `translations.ts:70` displays `एकादशी (२४)` statically regardless of year.

### UNVERIFIED Items
1. **StotraSangrahView.tsx Pre-M00.02 Session Edit Origin:** File passes `tsc`/tests with unchanged SHA-256 (`67f9bc779df51edad95340f81b7649b5f701234c3b3c36c4d3a15d1c69a44398`), but pre-M00.02 origin remains unverified due to `NO_GIT_REPO`.
2. **Interactive Headless / Desktop Browser Runtime:** Live `/api/youtube/*`, `/api/gallery/*`, interactive Workbox SW lifecycle, real DOM Escape/focus restoration, and WebAudio decode remain unverified in a live browser (no Chromium/Playwright binary in container).
3. **Real-Device Runtime Behavior & Deployed Production Parity:** Physical iOS Safari standalone scroll/keyboard lock, iOS audio playback, Android `PeriodicSync`/`TimestampTrigger` wake-up, and live deployed production parity against `dist/` remain unverified.

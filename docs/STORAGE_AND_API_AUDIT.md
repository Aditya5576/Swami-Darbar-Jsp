# Storage, API & Production Safety Audit

## 1. External Database Determination
- **Finding:** **NO external database exists.** Confirmed across `src/`, `server.ts`, `package.json`, and `metadata.json` (zero Firebase, Supabase, Cloud SQL, Postgres, MongoDB, or SQLite).
- Server persistence consists strictly of volatile in-memory caches inside `server.ts` (`cachedVideos`, `cachedGalleryPhotos`).
- **Impact:** All user data lives **100% client-side**. Clearing browser/PWA storage or reinstalling on a new device permanently deletes user notes, Japa count, and Parayan progress unless an export/sync mechanism is added later.

## 2. Persistent Store Contracts (DO NOT BREAK)

### A. `localStorage` Keys
| Key | Format | Read Sites | Write / Remove Sites | Failure Guard |
| :--- | :--- | :--- | :--- | :--- |
| `swami_app_lang` | `'mr' \| 'en'` | `LanguageContext.tsx:30` | `LanguageContext.tsx:42` | `try/catch` |
| `swami_seen_release_key_v1` | `"<version>:<buildId>"` | `releaseNotes.ts:83` | `releaseNotes.ts:103` | `try/catch` |
| `swami_note_<YYYY-MM-DD>` | `string` (**CRITICAL**) | `dayNotesStorage.ts:56,75` | `dayNotesStorage.ts:98,100` | `try/catch` + unsaved text retention |
| `swami_saramrut_parayan_mode` | `'3day' \| '7day' \| '21day'` | `SaramrutView.tsx:140` | `SaramrutView.tsx:170` | Read guarded; **Write unguarded** |
| `swami_saramrut_completed_adhyays` | `number[]` (**CRITICAL**) | `SaramrutView.tsx:143` | `SaramrutView.tsx:174` | Read guarded; **Write unguarded** |
| `swami_saramrut_bookmark` | `number \| null` (**CRITICAL**) | `SaramrutView.tsx:146` | `SaramrutView.tsx:178` | Read guarded; **Write unguarded** |
| `swami_saramrut_last_read` | `{ adhyayId, scrollPercent, updatedAt }` (**CRITICAL**) | `SaramrutView.tsx:149` | `SaramrutView.tsx:183` | Read guarded; **Write unguarded** |
| `swami_saramrut_reader_prefs` | `{ fontSize, theme }` | `SaramrutView.tsx:152` | `SaramrutView.tsx:188` | Read guarded; **Write unguarded** |
| `swami_stotra_reader_prefs_v1` | `{ fontSize, theme }` | `stotraPrefsStorage.ts:32` | `stotraPrefsStorage.ts:59` | `try/catch` + enum sanitization |
| `swami_total_malas` | numeric `string` (**CRITICAL**) | `NityaSevaView.tsx:44` | `NityaSevaView.tsx:138,155` | **Unguarded read & write** |
| `swami_current_japa_count` | numeric `string` (**CRITICAL**) | `NityaSevaView.tsx:43` | `NityaSevaView.tsx:137,151` | **Unguarded read & write** |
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
- **Security Check (M01.03):** `server.ts` fetches only fixed upstream YouTube/Google Photos album endpoints (plus index-bounded gallery items rather than arbitrary user URLs, mitigating open-URL SSRF), and no API secret values or regex-matched secret patterns (`AIza...`, `ghp_...`, private keys) exist in tracked source files or client bundles (`__APP_BUILD_ID__` only injected at `vite.config.ts:11`). Live third-party embeds (`youtube-nocookie.com`, `fonts.googleapis.com`) still require network unless previously cached. As of M01.03, all `27` unreferenced screenshots/PDFs (`6.91 MiB`) were relocated out of `public/` into `.aistudio/private-archive/assets/aistudio/` and are excluded from `dist/`.

## 4. Safety Audit Findings

### CONFIRMED Findings
1. **Unguarded `localStorage` Writes/Reads:** `NityaSevaView.tsx` (L43–L44, L137–L138, L151–L157) and `SaramrutView.tsx` (L169–L189) lack `try/catch`, risking runtime crash under private-browsing/quota errors.
2. **Retained Platform AI Dependencies:** `motion` was removed in `M01.03` (`bun.lock` updated); `@google/genai` (`package.json:20`), `GEMINI_API_KEY` (`.env.example:4`), and `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` (`metadata.json:6`) are intentionally retained pending AI Studio platform compatibility verification (`0` code imports).
3. **2027+ Panchang Estimation & System Timezone Dependency:** `calendarMultiYear.ts:168-189` uses `new Date(year, monthNumber - 1, d)` (device local timezone rather than pinned `Asia/Kolkata`) and mean synodic estimation (`29.530588d`), causing ±1 day drift risk for non-2026 Ekadashi/Sankashti/Tithi dates.
4. **Google Photos Scraper Fragility:** `server.ts:199-243` relies on HTML regex scraping, which falls back to the 6-photo seed list if upstream markup changes.
5. **Missing Dialog A11y on Two Modals:** `MuhuratAndSevaMargView.tsx:481-543` lacks `useDialogA11y` (`Escape`, scroll lock, focus restore); `TempleGalleryView.tsx:577-691` lacks scroll lock/focus restore.
6. **Manifest Alignment (`M01.03` Updated):** `vite.config.ts:32` (`theme_color: '#7c2d12'`) now matches `index.html:17` (`#7c2d12`), and unreferenced uploads have been removed from `dist/`. Manifest still declares no `shortcuts` yet (`App.tsx` parses no tab query param — queued for `M04`).
7. **Foreground-Only Custom Timer:** `NotificationModal.tsx:91-118` uses in-memory `setInterval`; closing the app cancels/delays timer completion alerts.

### POSSIBLE / POTENTIAL Risks
1. **Quota Exhaustion in Offline Media Vault:** Importing multiple `<= 150 MB` files into IDB without automatic LRU eviction may hit browser origin limits on low-storage devices.
2. **Stale Precache on Rapid Repetitive Deploys:** `swami-core-calendar-data-v1` manual snapshot (`2026-core-v1`) relies on user clicking Pre-cache or browser SW update lifecycle.
3. **YouTube Embed `postMessage` Drift:** Custom Play/Pause buttons in `NityaSevaView` & `SwamiVideosView` may desync if the user taps inside the YouTube iframe directly.
4. **Hardcoded Ekadashi Count Copy:** `translations.ts:70` displays `एकादशी (२४)` statically regardless of year.

### UNVERIFIED Items
1. **StotraSangrahView.tsx Pre-M00.02 Session Edit Origin:** File passes `tsc`/tests, but change origin remains unverified due to `NO_GIT_REPO` and absent prior snapshot.
2. **Headless / Desktop Browser Runtime:** Live `/api/youtube/*`, `/api/gallery/*`, interactive Workbox updates, and WebAudio decode remain unverified in a live browser.
3. **Real-Device Runtime Behavior & Deployed Production Parity:** Physical iOS Safari standalone scroll/keyboard lock, iOS audio playback, Android `PeriodicSync`/`TimestampTrigger` wake-up, and live deployed Cloud Run parity against `dist/` remain unverified.

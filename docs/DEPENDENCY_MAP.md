# Dependency Map

## 1. Component & Lazy-Load Graph
```text
src/main.tsx [SD-ERR-001 AppErrorBoundary]
 └── src/App.tsx (LanguageProvider) [SD-APP-001]
      ├── Header [SD-HDR-001] ──> PWAInstallButton [SD-MOD-PWA-001]
      ├── <main id="app-scroll-container">
      │    ├── (eager) Today Banner + CalendarView [SD-CAL-001]
      │    └── <Suspense>
      │         ├── (lazy) FestivalsView [SD-FES-001]
      │         ├── (lazy) SaramrutView [SD-SAR-001]
      │         ├── (lazy) NityaSevaView [SD-SEVA-001]
      │         │    ├── OfflineMediaPlayer [SD-PLY-001]
      │         │    ├── StotraSangrahView [SD-STO-001] ──(lazy import)──> stotraCorpus.ts
      │         │    └── SwamiVideosView [SD-VID-001] ──> OfflineMediaPlayer [SD-PLY-001]
      │         └── (lazy) MuhuratAndSevaMargView [SD-KEN-001]
      │              ├── DonationView [SD-DON-001] ──(lazy)──> donationOcrEngine (tesseract.js eng+mar) + donationPdfGenerator (jsPDF)
      │              ├── KrupasindhuAbhyasikaView [SD-ABH-001]
      │              └── TempleGalleryView [SD-GAL-001]
      ├── BottomNav [SD-NAV-001] (triggers TAB_PREFETCHERS on touch/hover/focus)
      ├── DayDetailsModal [SD-MOD-DAY-001] ──(createPortal)──> DattaJayantiPosterModal [SD-MOD-PST-001]
      ├── <Suspense> SearchModal [SD-MOD-SRC-001]
      ├── <Suspense> NotificationModal [SD-MOD-NTF-001]
      ├── <Suspense> OfflineVaultModal [SD-MOD-VLT-001]
      │    ├── OfflineMediaPlayer [SD-PLY-001]
      │    └── PersonalBackupCard [SD-BKP-001] ──> personalBackup.ts
      ├── OfflineIndicator [SD-IND-001]
      ├── WhatsNewModal [SD-WNM-001]
      └── SplashScreen [SD-SPL-001]
```

## 2. Internal Module & State Ownership
- **Contexts & Hooks:**
  - `src/context/LanguageContext.tsx`: owns `language` (`'mr' | 'en'`), consumed across almost all views/modals.
  - `src/hooks/useDialogA11y.ts`: used by all 9 dialogs/modals (`DayDetailsModal`, `DattaJayantiPosterModal`, `SearchModal`, `NotificationModal`, `OfflineVaultModal`, `PWAInstallButton`, `WhatsNewModal`, `MuhuratAndSevaMargView` Darshan modal, `TempleGalleryView` Lightbox).
  - `src/hooks/useNetworkStatus.ts`: consumed by `OfflineIndicator`, `NityaSevaView`, `SwamiVideosView`, `TempleGalleryView`, `OfflineVaultModal`.
- **Utilities (`src/utils/`):**
  - `calendarLogic.ts` -> `calendarMultiYear.ts` -> `data/calendar2026Data.ts` -> `data/dattaJayanti2026.ts`
  - `dayNotesStorage.ts` <- `CalendarView`, `DayDetailsModal`, `personalBackup.ts`
  - `japaStorage.ts` <- `NityaSevaView`, `personalBackup.ts`
  - `saramrutStorage.ts` <- `SaramrutView`, `personalBackup.ts`
  - `stotraPrefsStorage.ts` <- `StotraSangrahView`, `personalBackup.ts`
  - `personalBackup.ts` <- `PersonalBackupCard`, `App` (`PERSONAL_DATA_RESTORED_EVENT`), `DayDetailsModal` (`PERSONAL_DATA_RESTORED_EVENT`)
  - `audioChime.ts` (+ `chantAudioBase64.ts`) <- `NityaSevaView`, `SaramrutView`, `StotraSangrahView`, `SwamiVideosView`, `OfflineMediaPlayer`, `notificationService`
  - `notificationService.ts` <-> `public/sw-custom.js` (via `swami_notif_prefs_v1` IDB + `postMessage` / `MessageChannel`)
  - `offlineMediaStore.ts` <-> `public/sw-custom.js` (via `PRECACHE_CORE_CALENDAR` + `swami-core-calendar-data-v1`) + IndexedDB `swami_offline_vault_v1`
  - `translations.ts` <- `LanguageContext.tsx`, `notificationService.ts`
- **Data Corpora (`src/data/`):**
  - `saramrut.ts` + `saramrutData.json` (bundled 21 Adhyays + shared `toMarathiDigits`)
  - `stotraIndex.ts` (19 metadata records) & `stotraCorpus.ts` -> `stotras/{shortStotras, ramRakshaAndVenkateshMarathi, vishnuSahasranam, additionalStotras}`
  - `youtubeChannel.ts` (`KUMUDINI_SEED_VIDEOS`), `templeGallery.ts` (`TEMPLE_SEED_PHOTOS`), `releaseNotes.ts` (`LATEST_RELEASE`)

## 3. External Runtime & Package Dependencies
- **Server-Side Proxied (`server.ts`):**
  - YouTube Atom RSS: `https://www.youtube.com/feeds/videos.xml?channel_id=UCO0GP_5MwcHC5E8WJj-t_hg`
  - Google Photos Shared Album HTML & CDN: `https://photos.app.goo.gl/Wi3gkoXLGPUSQeeX7`, `https://lh3.googleusercontent.com/pw/...`
- **Client-Side Third-Party:**
  - `https://www.youtube-nocookie.com/embed/...` & `https://i.ytimg.com/vi/...` (Swami Videos & Tarak Mantra)
  - `https://fonts.googleapis.com` / `fonts.gstatic.com` (`Baloo 2`, `Poppins`)
  - External outbound links: Instagram (`@swamisamarthjaysingpur`), Google Meet, Google Maps (`share.google` / `google.com/maps/dir`).
- **Unused Package Status (Verified M01.03):** `motion` was removed cleanly via `bun remove motion` (updating `package.json` and `bun.lock`). `@google/genai` (`^2.4.0`, `package.json:20`), `.env.example:4` (`GEMINI_API_KEY`), and `metadata.json:6` (`MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`) are intentionally retained pending AI Studio platform compatibility verification (`0` imports in `src/`/`server.ts`).
- **Public AI Studio Asset & Repo Hygiene (`M01.03`–`M02.02`):** `public/assets/aistudio/` contains ONLY the `2` active referenced images (`img_2912_1024_edcd846d.jpg` and `0ae4c015-d190-48c0-b908-9b58a632301e_ea41d40b.jpg`). The `27` unreferenced AI Studio uploads (`6.91 MiB`) and unreferenced `public/test_crop.jpg` (`312,528 B`, relocated in `M02.02`) are privately archived under `.aistudio/private-archive/` (`28` archived files total) and absent from `dist/`. `.gitignore` excludes `dev-dist/`, `.vite/`, `.aistudio/`, `private-archive/`, `*.tsbuildinfo`, `*.tar.gz`, and `*.sha256` while preserving `!.env.example`.

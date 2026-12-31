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
      │         │    ├── RudrakshaJapaMala
      │         │    ├── GranthSangrahView / GranthReaderView (Durga & Malhari Saptashati)
      │         │    ├── MantraVibhagReader (49 Mantras)
      │         │    ├── DevotionalDocumentReader (Aarti & Charan Seva)
      │         │    ├── StotraSangrahView [SD-STO-001] ──(lazy import)──> stotraCorpus.ts (25 texts)
      │         │    └── SwamiVideosView [SD-VID-001] ──> OfflineMediaPlayer [SD-PLY-001]
      │         └── (lazy) MuhuratAndSevaMargView [SD-KEN-001] (8 services)
      │              ├── DonationView [SD-DON-001] ──(lazy)──> donationOcrEngine (tesseract.js eng+mar) + donationPdfGenerator (jsPDF) + donationAckNumber (IDB)
      │              ├── KrupasindhuAbhyasikaView [SD-ABH-001]
      │              ├── KendraSocialServiceView (Goseva, Arogya Mandir, Annachhatra/Bhakt Niwas, Hospital Food Seva)
      │              └── TempleGalleryView [SD-GAL-001]
      ├── BottomNav [SD-NAV-001] (triggers TAB_PREFETCHERS on touch/hover/focus)
      ├── DayDetailsModal [SD-MOD-DAY-001] ──(createPortal)──> DattaJayantiPosterModal [SD-MOD-PST-001]
      ├── MonthlySevaReminderModal (Shri Mata Annapurna Yojana, lazy)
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
  - `src/hooks/useDialogA11y.ts`: used across dialogs/modals (integrated with `navigationStack.ts` LIFO Back controller).
  - `src/hooks/useNetworkStatus.ts`: consumed by `OfflineIndicator`, `NityaSevaView`, `SwamiVideosView`, `TempleGalleryView`, `OfflineVaultModal`. *(Dead `useOnlineStatus.ts` was removed in `M05-R2`.)*
  - `src/hooks/useOutsideDismiss.ts`: outside-tap & Escape dismissal for transient reader popovers (`MP088`).
- **Utilities (`src/utils/`):**
  - `calendarLogic.ts` -> `calendarMultiYear.ts` (`SUPPORTED_YEARS = [2026, 2027, 2028]`) -> `data/calendar2026Data.ts`, `data/calendar2027Data.ts`, `data/dattaJayanti2026.ts`
  - `bilingualSearch.ts` (LRU `3072` index cache), `navigationStack.ts` (`useBackLayer`), `scrollNav.ts` (iOS keyboard guards), `monthlySevaReminder.ts` (IST reminder dates)
  - `dayNotesStorage.ts`, `japaStorage.ts` (w/ `swami_japa_state_journal_v1`), `saramrutStorage.ts`, `stotraPrefsStorage.ts`, `granthStorage.ts` -> `personalBackup.ts`
  - `donationOcrEngine.ts`, `donationOcrParser.ts`, `donationPdfGenerator.ts`, `donationAckNumber.ts` (IDB `swami_donation_ack_db_v1`)
  - `audioChime.ts` (+ `chantAudioBase64.ts`), `notificationService.ts` <-> `public/sw-custom.js`, `offlineMediaStore.ts` (`cleanupObsoleteOfflineCacheEntries`)
  - `translations.ts` <- `LanguageContext.tsx`, `notificationService.ts`
- **Data Corpora (`src/data/`):**
  - `saramrut.ts` + `saramrutData.json` (bundled 21 Adhyays), `granth/*` (Durga & Malhari Saptashati)
  - `stotraIndex.ts` (`25` metadata records) & `stotraCorpus.ts` -> `stotras/{shortStotras, ramRakshaAndVenkateshMarathi, vishnuSahasranam, additionalStotras, darbarStotras}`
  - `darbarMantraVibhagData.ts` (`49` flat sequential mantras), `darbarAartiData.ts`, `darbarCharanSevaData.ts`, `kendraData.ts`, `kendraSocialServicesData.ts` (`4` social services)
  - `youtubeChannel.ts`, `templeGallery.ts` (newest-first sync), `releaseNotes.ts` (`v2.7.0`, `releaseId: '2026-12-30-v2-7-0-release'`)

## 3. External Runtime & Package Dependencies
- **Server-Side Proxied (`server.ts`):**
  - `GET /api/youtube/kumudinidabade` (YouTube Atom RSS)
  - `GET /api/gallery/temple-photos` & `GET /api/gallery/download` (Google Photos album, newest-first `no-store` refresh)
  - `GET /ocr/lang/:file` (path-confined local `.traineddata.gz` serving without `Content-Encoding: gzip`)
- **Client-Side Third-Party:**
  - `https://www.youtube-nocookie.com/embed/...` & `https://i.ytimg.com/vi/...` (Swami Videos & Tarak Mantra)
  - `https://fonts.googleapis.com` / `fonts.gstatic.com` (`Baloo 2`, `Poppins`)
  - External outbound links: Instagram (`@shree_swami_samarth_darbar_jsp` & Abhyasika), Google Meet, Google Maps.
- **Package & Lockfile Status (`OS-04`):** `motion` was removed (`M01.03`); `astronomy-engine` was removed with deferred Panchang separation (`MP085`). `@google/genai` (`^2.4.0`), `.env.example`, and `metadata.json` remain declared-only (`0` imports). Only `bun.lock` is committed (`bun install --frozen-lockfile` recommended; `npm install --legacy-peer-deps` workaround for `vite@8.4.5` optional peer `esbuild@^0.27.0||^0.28.0` vs `package.json` `esbuild@^0.25.0`).
- **Public Asset & Governance Hygiene:** `public/assets/aistudio/` contains only active referenced assets (`img_2912_1024_edcd846d.jpg`, `0ae4c015-d190-48c0-b908-9b58a632301e_ea41d40b.jpg`, and official `Darbar_QR_136cc54d.png`); `public/assets/donation/` contains `swami-original-{portrait,watermark}.jpg`; `public/ocr/` contains `6` unmodified OCR binaries + `LICENSE-APACHE-2.0.txt` + `THIRD_PARTY_NOTICES.md`. Note: `.aistudio/` is absent in the current rehydrated container.

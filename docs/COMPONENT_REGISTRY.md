# Component Registry (`SD-*`)

> Baseline line numbers recorded from the M00.01 audit. *(Note: `src/components/StotraSangrahView.tsx` was flagged modified in snapshot awareness at M00.02 start; re-verify line offsets before editing it.)*

## 1. App Shell, Chrome & Infrastructure

| ID | UI Name (MR / EN) | Identifier | Parent | Source File | Comp Lines (Total) | Feature Ranges |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **SD-ERR-001** | त्रुटी निवारण पृष्ठ / App Recovery Fallback | `AppErrorBoundary` | `src/main.tsx` | `src/components/AppErrorBoundary.tsx` | L15–L64 (`64`) | Catch/State L16–L30; Fallback UI L32–L61 |
| **SD-APP-001** | मुख्य अ‍ॅप नियंत्रक / Application Controller | `App` / `AppContent` | `AppErrorBoundary` | `src/App.tsx` | L529–L535, L105–L527 (`536`) | Lazy chunks L36–L82; Tab nav & blur L136–L159; iOS scroll guard L162–L182; Idle warm-up L186–L213; Chrome `ResizeObserver` L236–L271; Today Banner L282–L380; Footer L415–L470 |
| **SD-SPL-001** | स्वागत दर्शन पटल / Devotional Splash Screen | `showSplash` | `AppContent` | `src/components/SplashScreen.tsx` | L10–L192 (`192`) | 360ms autoHide timer L19–L57; `<picture>` WebP Murti L89–L158; Skip/Enter CTA L160–L190 |
| **SD-HDR-001** | शीर्षक पट्टी / Top App Header | `#app-top-header` | `AppContent` | `src/components/Header.tsx` | L17–L211 (`211`) | Logo/Splash trigger L45–L79; Lang `MR/EN` L84–L98; Vault L100–L117; Notif Bell L119–L142; Search L144–L159; Today L161–L179; Install L181–L206 |
| **SD-NAV-001** | तळ नेव्हिगेशन पट्टी / Bottom Navigation | `#app-bottom-nav` | `AppContent` | `src/components/BottomNav.tsx` | L13–L117 (`117`) | 5-tab list (`calendar`, `festivals`, `saramrut`, `nitya_seva`, `muhurat_info`) L14–L56; Sliding indicator L65–L70; Intent prefetch L72–L114 |
| **SD-IND-001** | ऑफलाईन सूचना पट्टी / Offline & 2G Banner | `OfflineIndicator` | `AppContent` | `src/components/OfflineIndicator.tsx` | L20–L89 (`89`) | Session dismiss `sessionStorage` L11–L45; Offline/2G Vault CTA L48–L88 |
| **SD-SRV-001** | एक्सप्रेस सर्व्हर / Express Backend & Proxy | Express `app` | Runtime Entry | `server.ts` | L1–L734 (`734`) | YouTube RSS `/api/youtube/kumudinidabade` L478–L533; Gallery `/api/gallery/temple-photos` L535–L595; Photo stream `/api/gallery/download` L597–L628; Dev Vite shim L632–L695; Prod static/SPA L696–L717 |
| **SD-SW-001** | बॅकग्राउंड सर्व्हिस वर्कर / Custom SW Handler | `sw-custom.js` | Workbox `importScripts` | `public/sw-custom.js` | L1–L358 (`358`) | IDB `swami_notif_prefs_v1` L18–L99; Daily check L101–L176; `periodicsync`/`sync`/`notificationclick` L178–L250; `message` handlers (`TEST_BACKGROUND_NOTIFICATION`, `SCHEDULE_DAY_ALARM`, `PRECACHE_CORE_CALENDAR`) L252–L358 |

**Shell Details:** Uses `LanguageContext`, `useNetworkStatus`, `calendarLogic`, `notificationService`, `releaseNotes`, `GURUPITH_INFO`. **Blast Radius:** Removing `#app-shell`, `#app-scroll-container`, `#app-top-header`, or `#app-bottom-nav` breaks sticky toolbars, `useDialogA11y` scroll locking, and header/nav CSS vars. **Known Issues:** Manifest `shortcuts` are not yet declared in `vite.config.ts` and `App.tsx` parses no URL `?tab=` query parameter; physical iOS keyboard/swipe behavior **NOT VERIFIED**.

---

## 2. Main Tabs & Sub-Tabs

### **SD-CAL-001** — दिनदर्शिका / Calendar (`src/components/CalendarView.tsx`)
- **Hierarchy:** `AppContent` -> `activeTab === 'calendar'` | **Sub-views:** `कॅलेंडर ग्रिड` (`grid`) & `सविस्तर यादी` (`list` with `all`/`festivals`/`vrats` filters)
- **Lines:** Component L30–L762 (`763`). Header/Selectors L116–L241; 7-Col Grid L244–L438; Selected Day Preview L441–L559; Legend L562–L614; List View L619–L758.
- **Hooks/Props:** `useLanguage`, `useState` (`viewMode`, `listFilter`, `monthDirection`); props `currentYear`, `currentMonth`, `onChangeYear`, `onChangeMonth`, `onSelectDay`, `selectedDateStr`.
- **Imports:** `calendarLogic`, `dayNotesStorage` (`hasSavedDayNote`), `dattaJayanti2026`, `types/calendar`.
- **Persistence/API:** Reads `swami_note_*` indicator; local `/pwa-512x512.png`, `/pwa-192x192.png`. No API.
- **Blast Radius:** Coupled to `DayDetailsModal`, `calendarMultiYear`, `App.tsx`. **Issues:** Non-2026 years show estimated Panchang; live iOS `<select>` behavior **NOT VERIFIED**.

### **SD-FES-001** — सण / Festivals (`src/components/FestivalsView.tsx`)
- **Hierarchy:** `AppContent` -> `activeTab === 'festivals'` (lazy)
- **Lines:** Component L26–L356 (`357`). Year Grid (2025–2030) L81–L140; Filter Chips (`all`, `swami`, `ekadashi`, `sankashti`, `pournima_amavasya`, `gurupushya`) L142–L165; 9-Day Datta Jayanti Saptah Card L168–L263; Event List L265–L353.
- **Hooks/Props/Imports:** `useLanguage`, `useState`; props `currentYear`, `onChangeYear`, `onSelectDay`; imports `calendarLogic`, `dattaJayanti2026`, `types/calendar`.
- **Persistence/API:** None. **Issues:** `ekadashiFilter` label (`translations.ts:70`) hardcodes `(२४)` regardless of year (**CONFIRMED**).

### **SD-SAR-001** — सारामृत / Shree Swami Charitra Saramrut (`src/components/SaramrutView.tsx`)
- **Hierarchy:** `AppContent` -> `activeTab === 'saramrut'` (lazy); modes: **Library & Parayan Home** & **Adhyay Reader**
- **Lines:** Component L135–L1116 (`1117`). Storage sync L139–L190; Scroll restore & depth% L212–L299; Search L331–L357; **Reader View** (sticky bar, `Aa` popover, Ovis, Prev/Next) L362–L681; **Library View** (Resume/Bookmark L696–L765; 3/7/21-Day Parayan Tracker L768–L934; Search & 1–21 Quick Jump L937–L998; Adhyay List L1001–L1113).
- **Hooks/Imports:** `useLanguage`, `useState`, `useEffect`, `useMemo`, `useRef`, `useCallback`; imports `data/saramrut` (`saramrutData.json`), `audioChime`, `utils/saramrutStorage`.
- **Persistence/API:** `localStorage` `swami_saramrut_{parayan_mode, completed_adhyays, bookmark, last_read, reader_prefs}` guarded via `saramrutStorage.ts` (strict validation, post-mount `prev*Ref` change-only sync preventing mount resets, bilingual `role="alert"` warning on write failure). No API.
- **Blast Radius:** Reads/writes `#app-scroll-container`. **Issues:** Storage reads/writes resolved in `M02.01` (`PASS` in unit/SSR checks); iOS 40ms scroll restore **NOT VERIFIED**.

### **SD-SEVA-001** — नित्यसेवा / Daily Seva (`src/components/NityaSevaView.tsx`)
- **Hierarchy:** `AppContent` -> `activeTab === 'nitya_seva'` (lazy). Sub-tabs (`activeTab`):
  - **SD-SEVA-JAPA:** `📿 १०८ जपमाळ` / `108 Japa Mala` (L210–L421)
  - **SD-SEVA-STO:** `📜 स्तोत्र संग्रह` / `Stotra Sangrah` -> mounts **SD-STO-001** (L205–L206)
  - **SD-SEVA-TARAK:** `✨ तारक मंत्र` / `Tarak Mantra` (L425–L630)
  - **SD-SEVA-VID:** `🎵 स्वामी भजने` / `Swami Bhajans` -> mounts **SD-VID-001** (L207–L208)
  - **SD-SEVA-AAR:** `🪔 आरती संग्रह` / `Aarti Sangrah` (L169, L633–L641)
  - **SD-SEVA-AGN:** `🔥 अग्निहोत्र विधी` / `Agnihotra Vidhi` (L170, L633–L641)
  - **SD-SEVA-ATH:** `🙏 अथर्वशीर्ष` / `Atharvashirsha` (L171, L633–L641)
- **Lines:** Component L37–L644 (`645`). Japa state & Tarak handlers L40–L172; Tab bar L177–L201.
- **Hooks/Props/Imports:** `useLanguage`, `useNetworkStatus`, `useState`, `useEffect`, `useCallback`, `useRef`; props `onOpenOfflineVault?`; imports `NITYA_SEVA_DATA`, `audioChime`, `japaStorage`, `offlineMediaStore`, `OfflineMediaPlayer`, `StotraSangrahView`, `SwamiVideosView`.
- **Persistence/API:** `localStorage` `'swami_total_malas'`, `'swami_current_japa_count'` guarded via `japaStorage.ts` (strict non-negative integer parsing, quota/unavailable classification, honest reset-write feedback, `role="alert"` warning); IDB `TARAK_MANTRA_MEDIA_ID`; YouTube embed `9f5E0fBuJdU`.
- **Issues:** Japa storage safety resolved in `M02.01` (`PASS` in unit/SSR checks); iOS background chant audio **NOT VERIFIED**.

### **SD-STO-001** — श्री स्तोत्र संग्रह / Shree Stotra Sangrah (`src/components/StotraSangrahView.tsx`)
- **Hierarchy:** `SD-SEVA-001` -> `activeTab === 'stotra_sangrah'`
- **Lines (Pre-Snapshot):** Component L131–L800 (`801`). Dynamic `stotraCorpus` loader L162–L185; **Reader View** (sticky toolbar, Bell, `Aa` font/theme, verses, Prev/Next) L252–L568; **Browse Library** (search, 6 deity chips, Featured + category sections) L571–L798.
- **Hooks/Imports:** `useLanguage`, `useState`, `useEffect`, `useMemo`, `useRef`; imports `stotraIndex`, lazy `stotraCorpus`, `stotraPrefsStorage`, `audioChime`, `toMarathiDigits`.
- **Persistence/API:** `localStorage` `'swami_stotra_reader_prefs_v1'` (guarded). No API.
- **Blast Radius:** Sticky toolbar requires `#app-scroll-container` & `overflow-x-clip` (`L259`). **Issues:** Runtime iOS scroll/sticky **NOT VERIFIED**.

### **SD-VID-001** — स्वामी भजने / Swami Bhajans (`src/components/SwamiVideosView.tsx`)
- **Hierarchy:** `SD-SEVA-001` -> `activeTab === 'bhajan_videos'`
- **Lines:** Component L100–L734 (`735`). RSS fetch L149–L231; 3-state player (Offline IDB / Offline CTA / Data-Saver facade / YouTube iframe `postMessage`) L327–L560; Playlist & Refresh L563–L731.
- **Hooks/Props/Imports:** `useLanguage`, `useNetworkStatus`, `useState`, `useEffect`, `useCallback`, `useRef`; props `onOpenOfflineVault?`; imports `youtubeChannel`, `offlineMediaStore`, `OfflineMediaPlayer`, `audioChime`.
- **Persistence/API:** `localStorage` `'swami_kumudini_videos_cache_v1'`; IDB vault; `GET /api/youtube/kumudinidabade` + `i.ytimg.com` + `youtube-nocookie.com`.
- **Issues:** Third-party iframe `postMessage` Play/Pause depends on YouTube embed state (**POSSIBLE**).

### **SD-KEN-001** — केंद्र व शुभ मुहूर्त / Jaysingpur Darbar & Muhurat (`src/components/MuhuratAndSevaMargView.tsx`)
- **Hierarchy:** `AppContent` -> `activeTab === 'muhurat_info'` (lazy). Sub-tabs (`activeSubTab`):
  - **SD-KEN-DARBAR:** `🏛️ जयसिंगपूर सेवा दरबार` (L117–L352 + Fullscreen Darshan Modal L481–L543)
  - **SD-KEN-GAL:** `📸 दर्शन गॅलरी` -> mounts **SD-GAL-001** (L115)
  - **SD-KEN-MUH:** `✨ शुभ मुहूर्त` (L355–L407)
  - **SD-KEN-DEP:** `🌱 सेवा मार्ग १८ विभाग` (L410–L478)
- **Lines:** Component L30–L545 (`546`). Imports `SHUBH_MUHURATS_2026`, `SEVA_DEPARTMENTS`, `GURUPITH_INFO`, `TempleGalleryView`.
- **Persistence/API:** None (clipboard copy + external links to Maps, Instagram, Google Meet, `tel:`, `mailto:`).
- **Issues:** Fullscreen Darshan Modal now wired with `useDialogA11y` (`Escape`, scroll lock, focus capture/restore, localized close label — resolved in `M02.01`). Live Google Meet card includes `LIVE` status badge (**CONFIRMED**).

### **SD-GAL-001** — मंदिर दर्शन गॅलरी / Temple Gallery (`src/components/TempleGalleryView.tsx`)
- **Hierarchy:** `SD-KEN-001` -> `activeSubTab === 'gallery'`
- **Lines:** Component L66–L694 (`695`). Album fetch L94–L171; Touch-swipe stage L226–L446; 3/4-Col grid L449–L547; Direct Album card L550–L574; Fullscreen Lightbox Modal L577–L691.
- **Persistence/API:** `localStorage` `'swami_temple_gallery_cache_v1'`; `GET /api/gallery/temple-photos`, `GET /api/gallery/download?index=N`; `lh3.googleusercontent.com/pw/...`.
- **Issues:** Lightbox now uses `useDialogA11y` for `Escape`, scroll lock, and focus capture/restoration while retaining `ArrowLeft`/`ArrowRight` navigation and touch swipe (`M02.01`); live interactive Lightbox runtime **NOT VERIFIED**.

---

## 3. Modals, Popups & Reusable Players

| ID | UI Name (MR / EN) | Parent / Trigger | Source File | Comp Lines (Total) | Key Features & Persistence | Known Issues |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **SD-MOD-DAY-001** | दिनविशेष तपशील / Day Details Modal | `AppContent` (`selectedDay`) | `src/components/DayDetailsModal.tsx` | L31–L371 (`372`) | Datta Saptah summary L161–L218; Rahu Kaal/Sun grid L252–L294; `swami_note_*` save L321–L363; `useDialogA11y` | Web Share behavior on iOS Safari **NOT VERIFIED** |
| **SD-MOD-PST-001** | दत्त जयंती सप्ताह पत्रक / Official Poster Modal | `DayDetailsModal` (Portal) | `src/components/DattaJayantiPosterModal.tsx` | L15–L185 (`186`) | Primary poster -> `/datta-jayanti-poster-2026.jpg` -> rendered HTML table L32–L159; `useDialogA11y` | Fallback transitions **PASS** in logic; live broken-img UI **NOT VERIFIED** |
| **SD-MOD-SRC-001** | सण व मुहूर्त शोधा / Search Modal | `Header` (`isSearchOpen`, lazy) | `src/components/SearchModal.tsx` | L15–L172 (`173`) | `searchYear`, popular chips, estimated-year notice; `useDialogA11y` | None observed; runtime keyboard **NOT VERIFIED** |
| **SD-MOD-NTF-001** | स्मरणपत्र व टायमर / Notification & Timer Modal | `Header` (`isNotificationOpen`, lazy) | `src/components/NotificationModal.tsx` | L52–L971 (`972`) | `daily` tab (toggle, capabilities, 7-day alarm, time, bell, 5s SW test, battery tips) L506–L782; `timer` tab (countdown, presets, 10s test) L784–L936; `useDialogA11y` | Custom timer stops if PWA closed (**CONFIRMED**); OS push triggers **NOT VERIFIED** |
| **SD-MOD-VLT-001** | ऑफलाईन सेवा व ऑडिओ वॉल्ट / Offline Vault Modal | `Header` / `OfflineIndicator` / Seva (lazy) | `src/components/OfflineVaultModal.tsx` | L78–L790 (`791`) | One-Tap Prepare Offline Seva + **Pre-cache Core Calendar Data** L391–L573; 2G/3G Data-Saver L575–L619; IDB MP3/MP4 upload/play/delete + `OfflineMediaPlayer` L621–L785; `useDialogA11y` | Real low-storage quota eviction **NOT VERIFIED** |
| **SD-MOD-PWA-001** | अ‍ॅप इन्स्टॉल मार्गदर्शक / PWA Install Button & Modals | `Header` (`PWAInstallButton`) | `src/components/PWAInstallButton.tsx` | L7–L233 (`234`) | Installed state, iOS A2HS modal, Desktop help modal, Android `beforeinstallprompt`; `useDialogA11y` | Real A2HS prompt **NOT VERIFIED** |
| **SD-WNM-001** | अद्यतन व सुधारणा / What's New Modal | `AppContent` post-splash & Footer | `src/components/WhatsNewModal.tsx` | L13–L125 (`126`) | `LATEST_RELEASE` list, OK button (`swami_seen_release_key_v1`); `useDialogA11y` | None observed |
| **SD-PLY-001** | ऑफलाईन मीडिया प्लेयर / Offline Media Player | `NityaSevaView`, `SwamiVideosView`, `OfflineVaultModal` | `src/components/OfflineMediaPlayer.tsx` | L33–L258 (`259`) | `URL.createObjectURL(blob)`, `<audio>`/`<video>`, seek, loop, temple bell | Large video playback memory **NOT VERIFIED** |

# Project Master Knowledge Transfer (KT)

- **Project:** Shri Swami Samarth Seva Darbar, Jaysingpur (Offline-First Bilingual PWA)
- **Repository Reference:** `https://github.com/Aditya5576/Swami-Darbar-Jsp` (`main` synced via Google AI Studio native integration in `M01.04`: `66` changed files, `1` new commit directly to `main`, `11` old screenshots removed; pre-sync `main` SHA was `5fa761e35ed2947ba4f1971df869b6938391c8ef`, `2026-11-24`; owner also created `backup/v2.4.2` & `sync/v2.6.0` branches and holds pre-/post-cleanup ZIP backups)
- **Primary Development Platform:** Google AI Studio (Codex/Antigravity used only when explicitly justified and owner-approved)
- **Application Release (`src/data/releaseNotes.ts:28`):** `2.6.0` (Vite injects `__APP_BUILD_ID__` in production; fallback `'local'`)
- **Workspace VCS Status:** **No local `.git` metadata (`NO_GIT_REPO`)** in the AI Studio container; origin of pre-M00.02 session edits (`StotraSangrahView.tsx`) remains `UNVERIFIED`.
- **Latest Verification Snapshot (Verified M02.01):**
  - `npm run lint` (`tsc --noEmit`): **PASS** (`0` errors)
  - `npm run test` (`tsx --test src/utils/calendarLogic.test.ts src/utils/appFeatures.test.ts`): **PASS** (`52/52` tests across `15` suites)
  - `npm run build` (`vite build` + Workbox `generateSW`): **PASS** (`1712` modules, `0` warnings, `44` precache entries / `4906.44 KiB`, `dist/` total `5.27 MiB`, `dist/sw.js` + `dist/manifest.webmanifest`)
  - Interactive browser runtime, physical iOS/Android device behavior, and live deployed production parity: **UNVERIFIED** (no Chromium/Playwright binary in container)

## 1. Tech Stack (`package.json`, `vite.config.ts`)
- **Frontend:** React `19.0.1`, TypeScript `~5.8.2`, Vite `8.3.0`, `@tailwindcss/vite` `4.1.14`, `vite-plugin-pwa` `2.0.0` (Workbox `generateSW`), `lucide-react` `0.546.0`
- **Backend:** Express `4.21.2` (`server.ts`, Node `>=22.18.0`, dev/prod via `tsx server.ts` on `PORT=3000`)
- **Declared-Only Package:** `@google/genai` (`^2.4.0`), `.env.example` (`GEMINI_API_KEY`), and `metadata.json` (`MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`) exist with **0 imports/calls** in `src/` or `server.ts`.

## 2. Technical Architecture (Implemented vs Configured vs Runtime)

| Subsystem | Implemented Behavior | Configured Behavior | Runtime Status |
| :--- | :--- | :--- | :--- |
| **Bootstrapping** | `src/main.tsx:1-24` wraps `<App />` in `<AppErrorBoundary>`, registers Workbox SW (`immediate: true`), emits `swami-sw-update-available` & `swami-sw-offline-ready`. | `index.html:1-71` renders pre-React `<picture>` WebP splash, preloads icons/splash, loads Google Fonts non-blocking. | SSR/HTML tests **PASS**; browser cold-boot **UNVERIFIED**. |
| **Flex App-Shell** | `src/App.tsx:316-479` locks `#app-shell` (`fixed inset-0 h-dvh overflow-hidden flex-col`), bounding `<Header>`, `<main id="app-scroll-container">`, and `<BottomNav>`. `ResizeObserver` updates `--app-header-height` & `--app-bottom-nav-height`; iOS outer scroll guard resets `window.scrollTo(0, 0)`. | `index.html:6-8` (`viewport-fit=cover`, `black-translucent`); `src/index.css:4-44` locks `html, body, #root` overflow. | Structural checks **PASS**; physical iOS Safari keyboard/scroll **UNVERIFIED**. |
| **Code Splitting & Prefetch** | `CalendarView`, `Header`, `BottomNav`, `DayDetailsModal`, `SplashScreen`, `WhatsNewModal`, `OfflineIndicator` are eager. `FestivalsView`, `SaramrutView`, `NityaSevaView`, `MuhuratAndSevaMargView`, `SearchModal`, `NotificationModal`, `OfflineVaultModal` use `React.lazy`. `BottomNav` triggers intent prefetch; `App.tsx:186-213` idles warm-up (skipped on `saveData`/`2g`). | `vite.config.ts:154-184` splits `react-vendor`, `ui-icons`, `saramrut`, `stotra-corpus`, `calendar-2026`. | `tsc` **PASS**; `vite build` **PASS** (`dist/sw.js`, `44` precache entries / `4906.44 KiB`). |
| **Navigation & State** | Client-only tab state in `AppContent` (`calendar`, `festivals`, `saramrut`, `nitya_seva`, `muhurat_info`), with GPU-composited CSS directional transitions (`src/index.css:79-191`, reduced-motion safe). Sub-tabs live in `NityaSevaView` & `MuhuratAndSevaMargView`. | `vite.config.ts` & generated `dist/manifest.webmanifest` currently declare no `shortcuts`; `App.tsx` parses no URL tab query parameter. | Directional logic **PASS**; URL deep-linking unimplemented. |
| **Context & Hooks** | `LanguageContext.tsx` (`mr`/`en`, `t()`, date/day helpers); `useDialogA11y.ts` (Escape, focus restore, dual scroll lock across 9 modals incl. Darshan modal & Gallery Lightbox); `useNetworkStatus.ts` (Network Information API + Data-Saver); `useOnlineStatus.ts`; `usePWAInstall.ts`. | Safe `localStorage` helpers (`japaStorage.ts`, `saramrutStorage.ts`, `dayNotesStorage.ts`, `stotraPrefsStorage.ts`) guard unavailable/quota/malformed storage; language defaults to `'mr'`. | Context & storage fallback tests **PASS**. |
| **Calendar & Panchang** | **2026:** Curated Jaysingpur data (`calendar2026Data.ts`, `dattaJayanti2026.ts` Dec 16–24 Saptah). **2025, 2027–2030:** Estimated lunisolar calculation (`calendarMultiYear.ts:163-395`, `LUNAR_CYCLE=29.530588` from Jan 29, 2025). **Rahu Kaal:** 8-octant sunrise–sunset calculation (`calendarLogic.ts:259-300`). | `SUPPORTED_YEARS = [2025..2030]`; `getTodayDateInfo()` clamps outside years to `[2025, 2030]`; non-2026 UI shows `isEstimated` notice. | `calendarLogic.test.ts` (25 tests) **PASS**; **2027 Panchang precision upgrade required**. |
| **Scriptures & Audio** | `SaramrutView` bundles 21 Adhyays (`saramrutData.json`) with 3/7/21-day Parayan tracking, search, resume%, bookmark, guarded persistence (`saramrutStorage.ts`), and `role="alert"` storage warning. `NityaSevaView` Japa uses `japaStorage.ts` guarded reads/writes + reset failure guard. `StotraSangrahView` lazy-loads 19 Devanagari texts (`stotraCorpus.ts`). `audioChime.ts` decodes vocal chant + synthesized bell. | Zero external API calls required for Japa, Saramrut, or Stotra Sangrah. | Unit/SSR & storage safety tests **PASS**; mobile audio lockscreen **UNVERIFIED**. |
| **Notifications** | `notificationService.ts` + `public/sw-custom.js`: 60s foreground check, IndexedDB `swami_notif_prefs_v1` sync, `periodicsync` (`daily-darshan-sync`), best-effort `TimestampTrigger` (`SCHEDULE_DAY_ALARM`), 5s SW `waitUntil` test, foreground-only custom timer. | `NotificationModal.tsx` displays honest browser capabilities (`Triggers`/`Best-effort`/`In-app`) and Android battery steps. | Mocked SW/timer tests **PASS**; real OS background delivery **UNVERIFIED**. |
| **Server & PWA Caching** | `server.ts` proxies allowlisted YouTube Atom RSS (`/api/youtube/kumudinidabade`), Google Photos album scrape (`/api/gallery/temple-photos`), and bounded photo stream (`/api/gallery/download`, `15MB` cap, `12s` timeout); serves no-WS `/@vite/client` in dev and static `dist/` in prod. | Workbox `autoUpdate`, 6 `runtimeCaching` rules, `importScripts: ['/sw-custom.js']`, plus manual `precacheCoreCalendarData()` Cache Storage snapshot. | Stream/stall/precache tests **PASS**; live YouTube/Google Photos scrape **UNVERIFIED**. |

## 3. Cross-References
- Component map & line ranges: `docs/COMPONENT_REGISTRY.md`
- Import & external service graph: `docs/DEPENDENCY_MAP.md`
- Persistence contracts & safety audit: `docs/STORAGE_AND_API_AUDIT.md`
- Roadmap & handover protocol: `docs/MILESTONE_TRACKER.md`, `docs/AI_HANDOVER.md`
- Plain-language overview: `docs/EXPLAINME.md`

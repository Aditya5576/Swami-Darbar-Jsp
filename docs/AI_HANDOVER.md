# AI Handover & Change Control

## 1. Current Baseline Status (Verified M02.01)
- **Release:** `2.6.0` (`src/data/releaseNotes.ts:28`) | **Primary Platform:** Google AI Studio (development, native GitHub sync, publishing; Codex/Antigravity only when explicitly justified & approved)
- **Workspace Checks (Verified 2026-12-16 post-M02.01, exit codes `0`):**
  - `npm run lint` (`tsc --noEmit`): **PASS** (`0` errors)
  - `npm run test` (`tsx --test src/utils/calendarLogic.test.ts src/utils/appFeatures.test.ts`): **PASS** (`52/52` tests, `15` suites)
  - `npm run build` (`vite build` v8.3.5 + `PWA v2.0.0 generateSW`): **PASS** (`1712` modules in `887ms`, `0` warnings, `dist/sw.js` + `dist/manifest.webmanifest` `theme_color: #7c2d12`, `44` precache entries / `4906.44 KiB`, `dist/` `5.27 MiB`)
- **GitHub Synchronization (`M01.04`, Owner-Confirmed):** Synchronized directly to `main` via AI Studio native GitHub integration (`66` changed files, `1` new commit, `11` old screenshots removed); owner also created `backup/v2.4.2` & `sync/v2.6.0` branches and holds pre-/post-cleanup ZIPs. *(New remote commit SHA not queried locally; `.git` remains absent `NO_GIT_REPO`.)*
- **Flagged File (`src/components/StotraSangrahView.tsx`):** Verified unchanged (`801` lines, SHA-256 `67f9bc779df51edad95340f81b7649b5f701234c3b3c36c4d3a15d1c69a44398`); prior pre-M00.02 session edit origin remains **UNVERIFIED**.
- **M02.01 Status (2026-12-16):** **COMPLETE.** Hardened Japa (`japaStorage.ts`, `NityaSevaView.tsx`) & Saramrut (`saramrutStorage.ts`, `SaramrutView.tsx`) storage; integrated `useDialogA11y` on Darshan modal (`MuhuratAndSevaMargView.tsx`) & Gallery lightbox (`TempleGalleryView.tsx`); updated `.gitignore`; documented unreferenced `public/test_crop.jpg` (`312,528 B`, untouched); added M02.01 regression tests (`52/52` PASS).
- **Unverified Outside This Container (`UNVERIFIED`):**
  - Headless/desktop browser runtime (live `/api/*` scrapes, interactive SW updates, Cache Storage).
  - Real-device iOS Safari standalone PWA & Android Chrome runtime behavior.
  - Live deployed production app vs this workspace `dist/`.

## 2. High-Risk Blast Radius Areas
1. **User Persistence Keys (`docs/STORAGE_AND_API_AUDIT.md`):** Never alter `swami_note_*`, `swami_saramrut_*`, `swami_total_malas`, `swami_current_japa_count`, `swami_daily_notif_settings`, `swami_offline_vault_v1`, or `swami_notif_prefs_v1`.
2. **Flex App-Shell (`src/App.tsx`, `src/index.css`):** `#app-shell`, `#app-top-header`, `#app-scroll-container`, `#app-bottom-nav`, and `useDialogA11y` scroll locking are tightly coupled. Any change to container IDs or `overflow` rules risks iOS mid-scroll nav detachment or sticky toolbar glitches.
3. **2026 vs 2027+ Calendar Boundary (`src/data/calendar2026Data.ts`, `src/utils/calendarMultiYear.ts`):** Do not modify or fabricate religious calendar data (`tithi`, `nakshatra`, `festivals`, `dattaJayanti2026.ts`) without verified temple data.
4. **Offline Precache Contract (`src/utils/offlineMediaStore.ts`, `public/sw-custom.js`, `vite.config.ts`):** Keep `img_2912_1024_edcd846d.jpg` and `0ae4c015-d190-48c0-b908-9b58a632301e_ea41d40b.jpg` (until poster path migrates cleanly) synced across `CORE_CALENDAR_PRECACHE_URLS` and `globPatterns`.
5. **Seva & Kendra Scope Freeze:** Do not redesign Seva (`SD-SEVA-*`) or Kendra (`SD-KEN-*`) during owner requirement gathering (`docs/REQUIREMENTS_REGISTER.md`, Dec 16–21, 2026).

## 3. Outgoing / Incoming Handover Gate
1. **Incoming Verification (`ALIGNED` or `STOP`):** Read `docs/MILESTONE_TRACKER.md`, `docs/AI_HANDOVER.md`, `docs/CHANGE_LOG.md`, and `docs/REQUIREMENTS_REGISTER.md`. Check snapshot awareness notices and verify `sha256sum src/components/StotraSangrahView.tsx` (`67f9bc779df51edad95340f81b7649b5f701234c3b3c36c4d3a15d1c69a44398`). **Explicitly output `ALIGNED` or `STOP` on any baseline mismatch before editing files.**
2. **Targeted Edits:** Map `SD-*` IDs in `docs/COMPONENT_REGISTRY.md` and `docs/DEPENDENCY_MAP.md`. Apply surgical edits preserving bilingual `mr`/`en` parity and existing storage keys.
3. **Outgoing Verification:** Run `npm run lint && npm run test` (plus `npm run build` when authorized), verify doc updates (`CHANGELOG` / `MILESTONE_TRACKER`), state exact exit codes, and mark browser/device/live parity `UNVERIFIED` if unexecuted. Never publish, push, or bump release version without explicit owner approval.

# AI Handover & Change Control

## 1. Current Baseline Status (Verified M01.03)
- **Release:** `2.6.0` (`src/data/releaseNotes.ts:28`)
- **Workspace Checks (Verified 2026-12-16 post-M01.03, exit codes `0`):**
  - `npm run lint` (`tsc --noEmit`): **PASS** (`0` errors)
  - `npm run test` (`tsx --test src/utils/calendarLogic.test.ts src/utils/appFeatures.test.ts`): **PASS** (`49/49` tests, `14` suites)
  - `npm run build` (`vite build` v8.3.5 + `PWA v2.0.0 generateSW`): **PASS** (`1710` modules in `966ms`, `0` warnings, `dist/sw.js` + `dist/manifest.webmanifest` `theme_color: #7c2d12`, `44` precache entries / `4901.09 KiB`, `dist/` `5.27 MiB`)
- **GitHub Baseline Comparison (`Aditya5576/Swami-Darbar-Jsp`, branch `main`):**
  - Verified remote HEAD: `5fa761e35ed2947ba4f1971df869b6938391c8ef` (`2026-11-24T04:19:43Z`, release `v2.4.2`, `80` blobs). Local `.git` remains absent (`NO_GIT_REPO`); GitHub synchronization (`backup/` + `sync/v2.6.0`) remains pending owner execution.
- **Flagged File (`src/components/StotraSangrahView.tsx`):** Verified unchanged (`801` lines, SHA-256 `67f9bc779df51edad95340f81b7649b5f701234c3b3c36c4d3a15d1c69a44398`); prior pre-M00.02 session edit origin remains **UNVERIFIED**.
- **M01.03 Status (2026-12-16):** **COMPLETE.** Owner downloaded verified `v2.6.0` ZIP + internal tarball (`119` files, `10.30 MiB`, SHA-256 `c99cb2489bc3a441a7b0ece57c4c23b97681cb9df6d522bab8e979434a19b290`). Relocated `27` unreferenced files (`13` screenshots + `14` PDFs, `6.91 MiB`) to `.aistudio/private-archive/assets/aistudio/`, fixed `vite.config.ts:184` (`import.meta.dirname`) & `theme_color` (`#7c2d12`), removed `motion` (`bun remove motion`, keeping `bun.lock` consistent), and retained `@google/genai` + Gemini platform config.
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

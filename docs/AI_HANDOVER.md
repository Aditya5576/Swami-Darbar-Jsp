# AI Handover & Change Control

## 1. Current Baseline Status (Verified M04.01-R4)
- **Release:** `2.6.0` (`src/data/releaseNotes.ts:28`) | **Primary Platform:** Google AI Studio (development, native GitHub sync, publishing; Codex/Antigravity only when explicitly justified & approved)
- **Workspace Checks (Verified 2026-12-20 post-M04.01-R4, exit codes `0`):**
  - `npm run lint` (`tsc --noEmit`): **PASS** (`0` errors)
  - `npm run test` (`tsx --test src/utils/calendarLogic.test.ts src/utils/appFeatures.test.ts`): **PASS** (`83/83` tests, `21` suites)
  - `NODE_ENV=production npm run build` (`vite build` + `PWA v2.0.0 generateSW`): **PASS** (`1.49s`, `0` warnings, `51` precache entries / `6001.05 KiB`, `0` `ocr/` or raw upload entries in `dist/sw.js`, `CLEAN: 0 leaks` for `TEST QR` / `dev-test-qr` / `Select Local TEST QR` / `swami-template-` / `Template_26adbcfc` / `upi://` / `jsxDEV` / `dev-private-qr` in `dist/assets/` & `dist/index.html`)
- **Dev Preview & OCR Updates (`R1`–`R4`):** Two-pass contrast-normalized + fallback OCR preprocessing (`donationOcrEngine.ts`) and strengthened BHIM/PhonePe/GPay/Paytm parser (`donationOcrParser.ts`) keeping strict safety rejections (never retries `failed_or_pending`/`ambiguous_amount`). Kendra and Nitya Seva both use balanced `grid-cols-2` home grids with full-width final banners and BottomNav reset events. Enhanced 108 Japa Mala preserves existing keys (`swami_current_japa_count`, `swami_total_malas`) with ref-backed instant counting, independent vibration/bell toggles, and safe Undo incl. accidental 108th chant rollback. *(Note: gitignored `.aistudio/private-archive/` reference copies are not present after container restore; runtime `public/assets/donation/swami-original-*.jpg` files are intact.)*
- **GitHub Synchronization History & Pending Gate:**
  - `M01.04`: `9e04cb49` | `M02.01`: `2f921041` | `M02.02–R2`: `6f3b0d73` | `M02.03`: `cee2ee98764ef167ab91ebb4af9ad578bc85d961` (baseline confirmed). **`M04.01` / `R1`–`R4` GitHub synchronization remains pending owner review.** *(`.git` absent locally: `NO_GIT_REPO`.)*
- **Protected & Extracted Asset Hashes (Verified 2026-12-20):**
  - `src/components/StotraSangrahView.tsx`: `67f9bc779df51edad95340f81b7649b5f701234c3b3c36c4d3a15d1c69a44398` (unchanged)
  - `src/data/calendar2026Data.ts`: `a983d536b97ebcdc450fce6cc9301d8a4c89591a37c0f2e521d040e31f2dd045` (unchanged)
  - `src/data/dattaJayanti2026.ts`: `601f1fcd1742fbbbf85340f0f73830529529a0e7270f505a769d1600b4ad7917` (unchanged)
  - `src/data/releaseNotes.ts`: `1c283c6e057cffad65b7deef6ac15223b55d5300779c6404ce28d86c99c412f8` (unchanged)
  - `public/assets/donation/swami-original-portrait.jpg`: `5cab906e9a6e610511bde7f004b8bd68252cdaac44f08742141522b36a4ff249` (`361,769 B`, `820×1460` unedited crop from separately attached original photo)
  - `public/assets/donation/swami-original-watermark.jpg`: `2cd4ecfedf20a751e678554c4b58706fc9e52288bbc6860375ce593940ddaaee` (`99,178 B`, `520×604` unedited central watermark crop from original photo)
  - Archived privately outside `public/`: `.aistudio/private-archive/swami-original-photo.jpeg`, `.aistudio/private-archive/donation-template-ref.png`. Obsolete template crops deleted.
- **Pending External Owner Inputs & Separate Security Advisories:**
  - Standalone **Krupasindhu Abhyasika poster image file** was **not attached** in workspace/prompt (drop at `public/assets/abhyasika/krupasindhu-poster.jpg`; view shows a single clean non-duplicated card until uploaded).
  - Official **Darbar Donation QR & beneficiary details** (production donation workflow remains completely blocked until supplied & confirmed).
  - Pre-existing `bun audit` advisories noted in M04.01 (`12` reported, incl. `vite@8.3.5` & `@google/genai -> ws@8.22.0`); left untouched pending owner approval.
- **Unverified Outside This Container (`UNVERIFIED`):**
  - Headless/desktop browser runtime, live screenshots at `375px`/`768px`/`1440px`, sample generated PDF visual print inspection, live `tesseract.js` OCR run on real screenshots, and physical iOS/Android runtime checks (`NO_BROWSER_BINARIES` in container).
  - Live deployed production app vs this workspace `dist/`.

## 2. High-Risk Blast Radius Areas
1. **User Persistence Keys (`docs/STORAGE_AND_API_AUDIT.md`):** Never alter any `localStorage`, `sessionStorage`, or `IndexedDB` key (`swami_note_*`, `swami_saramrut_*`, `swami_total_malas`, `swami_current_japa_count`, `swami_stotra_reader_prefs_v1`, `swami_daily_notif_settings`, `swami_offline_*`, `swami_offline_vault_v1`, `swami_notif_prefs_v1`, etc.). Keep the **Personal Backup Allowlist** (notes, Japa, Saramrut, Stotra reader prefs ONLY) strictly separated from excluded app settings, caches, and IDB media blobs, preserving self-validated export (`<= 5 MiB`), mandatory pre-restore recovery download + confirmation gate (`recovery_required`, `recovery_stale`, `snapshot_failed`), `conflict_changed` check, `preserve` default, and rollback in `personalBackup.ts`.
2. **Flex App-Shell (`src/App.tsx`, `src/index.css`):** `#app-shell`, `#app-top-header`, `#app-scroll-container`, `#app-bottom-nav`, and `useDialogA11y` scroll locking are tightly coupled. Any change to container IDs or `overflow` rules risks iOS mid-scroll nav detachment or sticky toolbar glitches.
3. **2026 vs 2027+ Calendar Boundary (`src/data/calendar2026Data.ts`, `src/utils/calendarMultiYear.ts`):** Do not modify or fabricate religious calendar data (`tithi`, `nakshatra`, `festivals`, `dattaJayanti2026.ts`) without verified temple data.
4. **Offline Precache Contract (`src/utils/offlineMediaStore.ts`, `public/sw-custom.js`, `vite.config.ts`):** `CORE_CALENDAR_PRECACHE_URLS` contains **`7` entries** (`'/'` + `6` core calendar/splash/poster/icon assets), `prepareOfflineSevaApp` `coreUrls` caches `6` URLs (incl. `/assets/aistudio/img_2912_1024_edcd846d.jpg`), and Workbox `globPatterns` precaches all `44` build assets including both active `public/assets/aistudio/` images (`img_2912_1024_edcd846d.jpg` and `0ae4c015-d190-48c0-b908-9b58a632301e_ea41d40b.jpg`). Keep all three surfaces synced.
5. **Seva & Kendra Scope Freeze:** Do not redesign Seva (`SD-SEVA-*`) or Kendra (`SD-KEN-*`) during owner requirement gathering (`docs/REQUIREMENTS_REGISTER.md`, Dec 16–21, 2026).

## 3. Outgoing / Incoming Handover Gate
1. **Incoming Verification (`ALIGNED` or `STOP`):** Read `docs/MILESTONE_TRACKER.md`, `docs/AI_HANDOVER.md`, `docs/CHANGE_LOG.md`, and `docs/REQUIREMENTS_REGISTER.md`. Check snapshot awareness notices and verify `sha256sum src/components/StotraSangrahView.tsx` (`67f9bc779df51edad95340f81b7649b5f701234c3b3c36c4d3a15d1c69a44398`). **Explicitly output `ALIGNED` or `STOP` on any baseline mismatch before editing files.**
2. **Targeted Edits:** Map `SD-*` IDs in `docs/COMPONENT_REGISTRY.md` and `docs/DEPENDENCY_MAP.md`. Apply surgical edits preserving bilingual `mr`/`en` parity and existing storage keys.
3. **Outgoing Verification:** Run `npm run lint && npm run test` (plus `npm run build` when authorized), verify doc updates (`CHANGELOG` / `MILESTONE_TRACKER`), state exact exit codes, and mark browser/device/live parity `UNVERIFIED` if unexecuted. Never publish, push, or bump release version without explicit owner approval.

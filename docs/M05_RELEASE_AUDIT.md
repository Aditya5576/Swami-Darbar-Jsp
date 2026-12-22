# M05 / M05-R1 — Production Readiness & Release Blocker Resolution

**Date:** 2026-12-22
**Target App:** Shri Swami Samarth Seva Darbar, Jaysingpur (`v2.6.0` — `package.json` & `releaseNotes.ts` aligned)
**Status:** **`M05-R1` Complete** — Updated Verdict: **`CONDITIONAL GO`** *(awaiting owner acceptance, manual device/browser QA & GitHub sync diff review; no push or publish performed)*

---

## 1. Issues Resolved in `M05-R1`

| ID | Severity | Issue | Resolution & Verification Evidence |
| :--- | :--- | :--- | :--- |
| **M05-01** | **P0** | Private payment screenshots & unreferenced uploads exposed in `public/assets/aistudio/` & `dist/` (`HTTP 200`) | Moved all **8** unreferenced files (`WhatsApp_Image_2026-12-21_at_10.54.22_PM_521f77a9.jpeg`, `WhatsApp_Image_2026-12-20_at_12.28.59_PM_bb67d767.jpeg`, `WhatsApp_Image_2026-12-20_at_10.26.23_AM_33745c80.jpeg`, and 5 `image_*.png`) out of `public/assets/aistudio/` to `.aistudio/private-archive/assets/aistudio/m05-r1-removed/`. Retained only the 2 active app images (`0ae4c015-d190-48c0-b908-9b58a632301e_ea41d40b.jpg`, `img_2912_1024_edcd846d.jpg`). Added explicit `app.use('/assets', 404)` fallback in `server.ts` and strict allowlist assertion in Suite 25 (`appFeatures.test.ts`). Rebuilt from `npm run clean`: loopback probes returned **`HTTP 404`** for all removed files and **`HTTP 200`** for active image. |
| **M05-02** *(direct)* | **P1** | Direct dependency critical advisory `vite@8.3.5` (network-exposed dev-server RCE) | Upgraded `vite` (`^8.3.8`, resolved **`v8.4.5`**). `bun audit` advisories dropped **`11 → 10`**; **0 direct dependency advisories remain.** |
| **M05-03** | **P1** | Missing global HTTP security headers in `server.ts` | Added Express middleware setting `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`, and `Content-Security-Policy: base-uri 'self'; object-src 'none'` (verified on `/`). Intentionally omitted `X-Frame-Options` to preserve iframe preview compatibility. |
| **M05-04** | **P2** | Oversized `public/icon.svg` (`876,895 B`) precached on first visit | Re-encoded embedded portrait to `128×128` mozjpeg q82 inside the same SVG frame (`9,198 B` in `dist/icon.svg`, **`-99.0%`**). Workbox startup precache dropped from **`6187.21 KiB` → `5327.24 KiB`** (`-859.97 KiB`!). |
| **M05-05** | **P2** | Version mismatch (`package.json` `1.0.0` vs `releaseNotes.ts` `2.6.0`) | Updated `package.json` to **`"version": "2.6.0"`**. |
| **M05-06** | **P2** | Upstream proxy resource protection gaps in `server.ts` | Added `readBoundedResponseText()` caps (`1 MB` YouTube RSS, `5 MB` Google Photos HTML), strict image MIME allowlist (`image/jpeg`, `image/png`, `image/webp` — blocking SVG reflection), and download guards (`10` concurrent max, `30/min` per-IP sliding window returning HTTP `429`). |

---

## 2. Remaining Issues & Risk Assessment

| Severity | Item | Practical Impact & Why Left Unchanged |
| :--- | :--- | :--- |
| **High (Transitive / Unused)** | `ws@8.22.0` via `@google/genai` | `@google/genai` has **0 runtime imports** in `src/` and `server.ts`. Fixing requires a major `@google/genai` bump (`2.x → 3.x`) or removing the retained Gemini dependency, which violates minimal compatible changes tonight. |
| **Critical / High (Build-time, Windows-only)** | `cross-spawn@7.0.6` via `vite-plugin-pwa > workbox-build > glob` | Windows batch-file/argument injection; **zero runtime exposure** in this Linux production server and build toolchain. Fixing safely awaits upstream `workbox-build` release. |
| **Moderate (Build-time)** | `glob`, `minimatch`, `semver`, `terser` (transitive) | Build-time tooling only (`vite-plugin-pwa` / `sharp` / `terser`); never exposed to untrusted user input in production requests. |
| **Pending Owner Data** | `M05-07` / `M05-08` | Authoritative 2027 Panchang (currently honestly marked estimated), Abhyasika poster (`posterAvailable: false`), official Darbar Donation QR (`officialQrEnabled: false`), unverified Annachhatra/Bhakt Niwas & social details, and optional PWA manifest shortcuts remain intentionally pending. |

---

## 3. Historical Exposure & GitHub Sync Safety Disclosure
- **No `.git` repository inside container (`NO_GIT_REPO`):** This container cannot inspect past GitHub commits (`9e04cb49`, `2f921041`, `6f3b0d73`, `cee2ee98`) or confirm whether the 8 removed files were ever pushed to GitHub or served from a prior Cloud Run deployment. **No destructive history edits were performed.**
- **Action required before sync/publish:** Inspect the AI Studio native GitHub sync preview diff and remote `main` history to verify no `public/assets/aistudio/WhatsApp_Image_*` or `image_*.png` files are tracked (note `.gitignore` alone does **not** guarantee exclusion from AI Studio's native GitHub sync).
- **Important archive note:** Between `M05` and `M05-R1`, container rehydration cleared the gitignored `.aistudio/private-archive/assets/aistudio/darbar-pdfs/` directory (`ARCHIVE_DARBAR_PDFS_PRESENT: false`), confirming `.aistudio/private-archive/` is ephemeral and **not** a permanent backup. Keep all original Darbar PDFs and personal screenshots in your external backup. Suite 25 was updated to assert `0` PDFs/private uploads in `public/` while checking the local archive only when present.

---

## 4. Verification Evidence (`M05-R1`)
- **Automated Tests & Type Check (Tested & Passed):** `compile_applet` PASS, `lint_applet` (`tsc --noEmit`: `0` errors), `npm test`: **`98/98`** across `25` suites (`0` fail, `0` skipped).
- **Clean Production Build (Tested & Passed):** `npm run clean && NODE_ENV=production npm run build` (`vite v8.4.5`, **`1.00s`**, `0` warnings, `51` precache entries / **`5327.24 KiB`**).
- **Privacy & Asset Checks (Tested & Passed):** `PUBLIC_AISTUDIO` & `DIST_AISTUDIO` contain only the 2 approved app images; `PUBLIC_DONATION` & `DIST_DONATION` contain only the 2 approved Swami portrait/watermark crops; `PUBLIC_PDFS: 0`, `DIST_PDFS: 0`, `SW_CLEAN: true`, `DEV_DIAGNOSTIC_STRIPPED_FROM_PROD: true`.
- **Loopback HTTP Probes (Tested & Passed):** `REAL_BHIM_HTTP: 404`, `REAL_NAVI_HTTP: 404`, `WA_PHOTO_HTTP: 404`, `UNREF_PNG_HTTP: 404`, `APPROVED_IMG_HTTP: 200`, `TRAVERSAL_HTTP: 404`, `OCR_MAR_HTTP: 200`, `INDEX_HTTP: 200`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`, `Content-Security-Policy: base-uri 'self'; object-src 'none'`, `X-Powered-By: null`.
- **Runtime & Protected Content Integrity (Tested & Passed):** Node `v22.24.0` native `server.ts` import OK; all **7** protected SHA-256 checksums unchanged; `M05` loopback concurrency baseline (`1–100` simulated users, `0` errors, `109.2ms` p50 at `100u`) remains applicable (server only added O(1) header/rate checks).
- **Unverified (Manual Owner Testing Required):** No headless browser binary exists in this container — live Android Chrome, iOS Safari, standalone PWA install, flight-mode reload, responsive layouts, visual icon rendering, and Dev Preview OCR/PDF flows require manual owner verification.

---

## 5. Manual Owner QA Checklist (Pre-Publish)
- [ ] Check remote GitHub repo + AI Studio sync preview diff: confirm no `WhatsApp_Image_*`, `image_*.png`, or source `.pdf` files are present.
- [ ] Verify favicon/icon renders sharply across browser tab & installed PWA icon after `icon.svg` optimization.
- [ ] Test all 5 tabs (Calendar, Festivals, Saramrut, Nitya Seva incl. 49 flat Mantra Vibhag items, Kendra 8 services) in Marathi & English on mobile + desktop.
- [ ] Confirm offline flight-mode reload, Japa counter + Undo + Reset, and Saramrut reading progress persistence.
- [ ] Confirm Donation tab in production build stays **disabled** with zero `TEST QR` strings.
- [ ] Download fresh off-session backup ZIP before controlled GitHub sync & publish.

---

## 6. Release Verdict: **CONDITIONAL GO**
All code-level release blockers (`M05-01` P0 privacy leak, direct `vite` critical advisory, missing security headers, oversized precached icon, version mismatch, and proxy guards) are resolved and verified against the clean production build. Release may proceed once the owner completes the manual checklist above (device/browser QA, GitHub sync diff check, and off-session backup). Production donations remain safely disabled until the official Darbar QR is confirmed.

---

## 7. M05-R2 — Final Lightweight Optimization, Device Compatibility & Navigation Investigation

### 7.1 Measured Before vs After (`dist/` & Workbox Precache)
| Metric | Before (`M05-R1`) | After (`M05-R2`) | Change |
| --- | ---: | ---: | ---: |
| Workbox precache entries | `51` (`10` duplicates) | `41` (`0` duplicates) | `-10` dup entries |
| Workbox reported precache size | `5,327.24 KiB` | `3,823.29 KiB` | **`-1,503.95 KiB` (`-28.2%`)** |
| Raw manifest sum (incl. dup URLs) | `7,246,404 B` (`6.91 MiB`) | `3,915,951 B` (`3.73 MiB`) | **`-3,330,453 B` (`-46.0%`)** |
| Non-OCR `dist/` total | `5,484,494 B` | `3,943,732 B` | **`-1,540,762 B` (`-28.1%`)** |
| Total `dist/` (incl. on-demand OCR) | `22,216,551 B` | `20,675,789 B` | `-1,540,762 B` (`-6.9%`) |
| `public/pwa-512x512.png` (512×512) | `656,240 B` | `125,797 B` | `-80.8%` |
| `public/pwa-maskable-512x512.png` (512×512) | `521,811 B` | `84,511 B` | `-83.8%` |
| `public/pwa-192x192.png` (192×192) | `161,107 B` | `24,741 B` | `-84.6%` |
| `public/apple-touch-icon.png` (180×180) | `142,010 B` | `21,943 B` | `-84.5%` |
| `public/favicon.png` (64×64) | `20,491 B` | `4,109 B` | `-79.9%` |
| `public/assets/aistudio/img_2912_1024_edcd846d.jpg` (768×1024) | `404,976 B` | `152,432 B` | `-62.4%` |
| `public/assets/donation/swami-original-portrait.jpg` (820×1460) | `361,769 B` | `316,075 B` | `-12.6%` |
| `public/assets/donation/swami-original-watermark.jpg` (520×604) | `99,178 B` | `97,611 B` | `-1.6%` |

- **Deduplication (`vite.config.ts`):** Removed redundant `includeAssets` and set `includeManifestIcons: false` because `globPatterns` already caches all 10 files once (`51 → 41` entries, `0` duplicates). No SW caching rules, custom install UI, iOS guide, update prompts, or manifest shortcuts were added (explicitly deferred by owner).
- **Dead code removed:** Deleted unreferenced `src/hooks/useOnlineStatus.ts` (`0` imports/refs across codebase).
- **Unused template dependencies (noted, NOT removed to avoid breaking AI Studio container):** `@google/genai` (carries transitive `ws@8.22.0` advisory) and `dotenv` have `0` imports in `src/`, `server.ts`, or `vite.config.ts`.
- **Fallback poster (`public/datta-jayanti-poster-2026.jpg`, `202,358 B`):** Byte-identical to approved `0ae4c015-...jpg`, **kept** because `DayDetailsModal.tsx`, `DattaJayantiPosterModal.tsx`, `FestivalsView.tsx`, `offlineMediaStore.ts`, `sw-custom.js`, and `appFeatures.test.ts` actively reference it.

### 7.2 Unexpected Browser Navigation Investigation (Evidence-Based, Root Cause NOT Claimed)
No headless browser exists in this container, so the intermittent symptom (*"clicking an unidentified element unexpectedly opened a browser page that failed to load"*) **could not be reproduced live**. Two concrete code-level candidates were identified:
1. **`https://share.google/f18TuAysrg8IiGt7x` (Header subtitle, Footer, Seva Darbar Info):** `src/components/Header.tsx:81` opens this `share.google` short redirect link in a new tab (`target="_blank"`), directly beneath the temple title beside the emblem button with no external-link icon previously. Short redirect links can also fail to load on spotty mobile networks, restricted networks, or in-app WebViews. **Minimal UI clarity improvement applied:** added subtle `ExternalLink` icon and explicit `(opens in new tab)` `aria-label` in `Header.tsx` while preserving the exact owner-chosen URL. (Alternative `GURUPITH_INFO.directionsUrl` exists in protected `calendar2026Data.ts:773` if owner wants to switch later.)
2. **`GURUPITH_INFO.onlineSevaMeetUrl` (`src/data/calendar2026Data.ts:766`, protected — NOT modified):** Currently set to `https://meet.google.com/meet/oqb-hkoi-jgy?pli=1` (unusual double `/meet/meet/` path and `?pli=1` query param). Owner should test this link on mobile and confirm whether `https://meet.google.com/oqb-hkoi-jgy` should be used.
3. **Other checks:** `public/sw-custom.js` only calls `clients.openWindow('/')` on `notificationclick`; `AppErrorBoundary.tsx` only reloads on explicit recovery button click; `DayDetailsModal.tsx` only reads `window.location.href` for Web Share. Zero `window.open` calls exist in `src/`.

### 7.3 Evidence Split (Verified vs Unverified)
- **Verified in container:** `compile_applet` PASS, `lint_applet` (`tsc --noEmit`) `0` errors, `npm test` `98/98` (`25` suites, `0` fail, `0` skipped), clean `NODE_ENV=production npm run build` (`1.00s`), `dist/sw.js` `41` unique / `0` dup / `SW_CLEAN: true`, `pubAistudio` & `distAistudio` exact 2-file allowlist, `0` PDFs in `public/` & `dist/`, `devDiagStripped: true`, `7/7` protected SHA-256 unchanged, visual inspection of compressed `pwa-512x512.png` & `img_2912_1024_edcd846d.jpg`.
- **Source-inspected only (not executed in real browser):** `prefers-reduced-motion` rules in `src/index.css`, GPU-only nav transitions (`<=185ms`, `backwards` fill), responsive Tailwind breakpoints (`320px+`), `Header.tsx` external link indicator, `PWAInstallButton.tsx` (unchanged).
- **Unverified (no browser/device binary in container):** Real Android/iOS low-end & high-end devices, real 2G/3G throttling, actual Safari/Chrome PWA install & SW auto-update cycle, live `/api/*` YouTube/Gallery feeds, flight-mode audio playback, and live reproduction of the intermittent unexpected external navigation.

### 7.4 Short Owner Manual QA Checklist (Before Public Publish)
1. **Mobile (budget Android Chrome + iPhone Safari) & Desktop:** Open all 5 tabs (Calendar, Festivals, Saramrut, Nitya Seva, Kendra) in MR & EN; verify no clipping/overflow and crisp compressed icons/Murti portrait.
2. **External links check:** Tap `जयसिंगपूर · 2026` in Header (should visibly show external-link icon and open Google Maps pin), test Footer Maps/Instagram, and test the **Online Seva Meet link** (watch for `/meet/meet/` failure).
3. **Offline & PWA update:** Open once online → enable Airplane Mode → reload → confirm Calendar, Saramrut, Mantra Vibhag, Aarti, Charan Seva, and Japa audio work; confirm installed PWA updates cleanly.
4. **Protected & Donation check:** Confirm Donation still shows official QR disabled notice (no live QR) and PDF receipt generation preview still displays Swami portrait cleanly.

### 7.5 Final Release Verdict: **CONDITIONAL GO**
Zero code, build, test, or P0 privacy blockers remain; precache payload dropped by **`1.50 MiB` (`-28.2%` reported / `-46.0%` raw manifest incl. removed duplicates)** with all `7/7` protected files unchanged. Production publish remains **gated on owner manual QA sign-off** above (especially confirming the `/meet/meet/` Meet URL, `share.google` Header link behavior, and real mobile/offline checks). Pending items remain untouched: 2027 authoritative Panchang, unverified Annachhatra/Bhakt Niwas/Arogya Mandir details, Abhyasika poster, official donation QR (`officialQrEnabled: false`), and deferred PWA install/update/shortcut enhancements.

---

## 8. M05-R3 — Final Offline, Notification, Calendar & Backup Reliability

### 8.1 Backup Protection Status
- **Current Release Candidate (`v2.6.0` pre-M05-R3 snapshot):** Saved in container `/tmp/m05-r3-backups/swami-darbar-v2.6.0-rc-m05-r2-snapshot.tar.gz` (`11,271,240 B` / `10.75 MiB`, `138` files, `sha256: b0a21dacb4ff64e2c6f9dcd9d61b427c626f71b7edfdffec84e4ab43fd02d0f1`, **`0`** sensitive/PDF/env/`.aistudio`/`node_modules` entries). **Warning:** `/tmp/` is ephemeral container storage — NOT a permanent backup!
- **Older LIVE Production Version:** **NOT recoverable from this workspace.** No `.git` repository, commit history, remote URL, or deployed live production bundle exists inside this AI Studio container. Do NOT assume GitHub `main` matches live production.
- **Required Owner External Backup & Recovery Procedure (BEFORE any GitHub sync or publish):**
  1. Export the currently **deployed LIVE** app source / tag the exact commit in GitHub & save a separate ZIP of the live host/branch (`live-prod-backup-YYYY-MM-DD.zip`) + note the live version/deploy URL outside AI Studio.
  2. Export the current **AI Studio RC (`v2.6.0`)** via AI Studio Download/ZIP (or sync to a separate branch like `release/v2.6.0-rc`, NOT directly over `main`), verify it excludes private screenshots/secrets, and store a second copy externally (Google Drive / encrypted local disk) with its SHA-256.
  3. Recovery: keep the live deployment/tag untouched until final smoke verification passes; rollback by re-deploying the saved live tag/ZIP.

### 8.2 Offline Reliability Improvements
- **`TempleGalleryView.tsx`:** Added clear inline offline notice banner when `!network.isOnline` so devotees see that live Google Photos sync is paused while cached & local Darshan photos remain available (zero blank screen or silent hang).
- **`src/utils/offlineMediaStore.ts`:** Fixed potential fetch timeout leak (`clearTimeout` moved to `finally`) and guarded `localStorage.setItem(CHANNEL_CACHE_KEY)` with `try/catch` so a full `localStorage` quota cannot abort optional thumbnail caching during `prepareOfflineSevaApp()`.
- Existing Workbox offline precache (`41` unique entries, `0` duplicates), `SwamiVideosView` offline vault/placeholder, Calendar snapshot precache, and quota error handling preserved intact.

### 8.3 Calendar UI Enhancement (`src/components/CalendarView.tsx`)
- Streamlined month/year header with cleaner spacing, single-line controls from `320px+`, integrated desktop quote line, subtle `1px` borders, lighter watermark (`opacity-[0.03]`), taller spacious grid cells (`min-h-[60px]` mobile up to `88px` desktop), calmer special-day surfaces, and a minimal inline legend strip (replacing 6 boxy pill cards). All Panchang calculations, Datta Jayanti Saptah badges, Agenda List mode, Today highlight, and protected data files remain untouched.

### 8.4 Scheduled Notification Root Causes, Fixes & Platform Limits
**Why the 5-second test worked while scheduled alerts failed:**
1. **Custom Timer died when modal closed:** `NotificationModal.tsx` ran the timer `setInterval` only while open (`if (!isOpen) return null`), and `getCustomTimerState()` deleted expired timers silently instead of firing them. **Fixed:** Added global custom timer monitoring inside `initDailyNotificationScheduler()` + atomic `claimExpiredCustomTimer()` + `swami-custom-timer-completed` event so timers fire once whether modal is open or closed (and catch up immediately on reopen).
2. **No resume/reopen catch-up & premature `lastNotifiedDate`:** Daily alerts only used a 60s `setInterval` (frozen when mobile tabs sleep) and recorded `lastNotifiedDate` *before* awaiting delivery. **Fixed:** Added `visibilitychange`, `focus`, `pageshow`, and `online` listeners, tighter 30s check, in-flight dedup guards, `allowPrompt: false` for automatic background checks, and `lastNotifiedDate` saved **only** after `sendDailyNotification()` returns `true`.
3. **Strict `HH:MM` parsing & leaked countdown interval:** Added `parseTimeHHMM()` validation in both `notificationService.ts` and `public/sw-custom.js`, plus unmount cleanup for the 5s test countdown interval in `NotificationModal.tsx`.
- **Honest Capability Split (Zero paid services / zero backend push server):**
  - **Foreground (app open, online or offline):** Reliable for Daily Alert & Custom Timer.
  - **Minimized / briefly locked (seconds):** Best-effort (why the 5s SW `waitUntil` test succeeds).
  - **Fully closed / overnight / force-stopped:** **NOT guaranteed** by browsers/OS without a backend Web Push server (`TimestampTrigger` is unsupported on standard Android Chrome, iOS Safari, and Firefox; Periodic Background Sync is OS-throttled and Chromium-only). Any missed daily alert or finished timer now fires immediately when the user reopens the app.

### 8.5 Official Darbar Instagram Link Verification
- Updated all Darbar Instagram links & copied info (`App.tsx`, `MuhuratAndSevaMargView.tsx`, `KendraSocialServiceView.tsx`) to `https://www.instagram.com/shree_swami_samarth_darbar_jsp/` (`@shree_swami_samarth_darbar_jsp`, tracking param `?fqnt=...` stripped) via `OFFICIAL_DARBAR_INSTAGRAM_URL` in `src/data/kendraSocialServicesData.ts` — **preserving protected `calendar2026Data.ts` SHA-256 unchanged** and **preserving Krupasindhu Abhyasika's separate `@krupasindhu_library_jaysingpur` account**.
- **Destination verification result:** `curl -sI` returned `HTTP/2 302 → https://www.instagram.com/accounts/login/?next=https%3A%2F%2Fwww.instagram.com%2Fshree_swami_samarth_darbar_jsp%2F`. Because Instagram requires login for unauthenticated requests, **profile existence/ownership could NOT be confirmed automatically** — owner must tap the link once on a phone/browser to verify visually.

### 8.6 Performance Impact (`M05-R2 → M05-R3`) & Verification Split
- Precache: **`41 → 41` entries (`0` dup)**, **`3,823.29 KiB → 3,827.50 KiB` (`+4.21 KiB` / `+0.1%`)**; non-OCR `dist/`: `3,943,732 B → 3,948,047 B` (`+4.2 KB`). Build time: **`935ms`**.
- **Verified in container:** `compile_applet` PASS, `lint_applet` (`tsc --noEmit`) `0` errors, `npm test` **`100/100` (`26` suites, `0` fail, `0` skipped)**, clean prod build, `pubAistudio`/`distAistudio` 2-file allowlist, `0` PDFs, `SW_CLEAN: true`, `devDiagStripped: true`, `7/7` protected SHA-256 unchanged, clean backup tarball verified (`backupShaOk: true`).
- **Unverified (no headless browser/physical devices):** Visual Calendar rendering on real 320px–desktop screens, real Android/iOS airplane-mode reloads, real background/reopen notifications, live `/api/*` feeds, live Instagram profile check, and older live production backup recovery.

### 8.7 Updated Release Verdict: **CONDITIONAL GO**
All requested code improvements, root-cause notification fixes, offline safeguards, Calendar polish, and Instagram routing are complete and passing `100/100` tests. **Do NOT push or publish until owner completes:** (1) external backup of current **LIVE** production source & separate export of this `v2.6.0` RC, (2) visual phone/desktop check of the updated Calendar, official Darbar Instagram link, and `onlineSevaMeetUrl` (`/meet/meet/`), and (3) real-device offline & reopen notification test. Pending items remain untouched (2027 Panchang, unverified social details, Abhyasika poster, official donation QR `officialQrEnabled: false`, deferred PWA install/update/shortcut items).

- **M05-R3 Addendum — Japa Terminology & MR/EN Label Polish (`2026-12-22`):** Refined Japa labels in `src/utils/translations.ts` and `src/components/NityaSevaView.tsx` to use devotional terminology (`नामस्मरण` / `Sacred Chanting`, `पूर्ण माळा`, `घंटानाद बंद`, clearer Undo/Reset wording and ARIA labels) and fixed `src/components/NotificationModal.tsx` copy (`रील वरील` → `वरील "७ दिवसांचे स्मरणपत्र सेव्ह करा"`, `अॅप` → `अ‍ॅप`). Zero stray old labels (`ZERO_STRAY_MATCHES`), zero changes to Japa storage/logic or sacred texts; re-verified `100/100` tests (`26` suites), `tsc --noEmit` (`0`), `compile_applet` PASS, clean prod build (`921ms`, `41` precache entries / `3,827.65 KiB`, `0` duplicates, `SW_CLEAN: true`), and `7/7` protected SHA-256 unchanged.

- **M05-R4 — Authentic Digital Rudraksha Japa Mala Enhancement (`2026-12-22`):** Replaced the circular Japa progress counter with a pure inline SVG 108-bead Rudraksha Japa Mala (`src/components/RudrakshaJapaMala.tsx`) featuring individually contoured beads along a braided saffron-crimson thread, antique-gold flanking spacers, top Meru bead with knot & silk tassel, quarter-count markers (`27`, `54`, `81`), serene sandalwood-ivory central readout with `नामस्मरण` / `Sacred Chanting` and `॥ श्री स्वामी समर्थ ॥`, distinct Completed / Current / Remaining states with unboxed legend, and responsive sanctuary layout (`lg` 2-column, stacked mobile/tablet). Added compositor-only GPU animations (`malaRingRipple`, `malaBeadSettle`, `malaMeruHalo`) with `prefers-reduced-motion: reduce` support. Zero changes to `japaStorage.ts`, storage keys, counting/Undo/Vibration/Reset logic, sacred texts, or the 7 protected files. Verified `102/102` tests (`27` suites), `tsc --noEmit` (`0`), `compile_applet` PASS, clean prod build (`889ms`, `41` unique precache entries / `3,840.26 KiB`, `+12.61 KiB` raw / `+3.00 kB` gzip across `NityaSevaView` + `index.css`, `0` new deps/images/network requests, `SW_CLEAN: true`), and `7/7` protected SHA-256 unchanged. Browser/real-device visual, rapid-tap, haptic vibration, and offline manual QA remain pending owner review (`CONDITIONAL GO`).

- **M05-R4 Oval Refinement (`2026-12-22`):** Preserved verified byte-for-byte circular rollback snapshot at `/tmp/m05-r4-rollback/RudrakshaJapaMala.circular.tsx` (`18,996 B`, `sha256: 33eb875e6d3cf93b7c6c5afa24643dafd9ec8da62f2c045d7b39727a03d67795`; ephemeral `/tmp/`). Refined `src/components/RudrakshaJapaMala.tsx` to a slightly elongated natural oval (`RX=132`, `RY=154`, ratio `1.167`, `3.5%` subtle gravity drape, `viewBox 340x398`) using arc-length spacing (`870.56` arc, `8.13–8.14` center spacing, `7.84` bead diameter, `pathLength="108"` inner gold arc), adding only `+4px` mobile height (`325px` vs `321px`). Zero changes to logic, storage, animations, `NityaSevaView.tsx`, `index.css`, sacred texts, or the 7 protected files. Verified `102/102` tests (`27` suites), `tsc --noEmit` (`0`), `compile_applet` PASS, clean prod build (`1.09s`, `41` unique precache entries / `3,841.50 KiB`, `+1.24 KiB` raw / `+0.68 kB` gzip vs circular, `SW_CLEAN: true`), `7/7` protected SHA-256 unchanged. Rollback: `cp -p /tmp/m05-r4-rollback/RudrakshaJapaMala.circular.tsx src/components/RudrakshaJapaMala.tsx`. Awaiting visual acceptance.


---

## M05-R6 & Navigation Audit Update (2026-12-22)

### M05-R6 — Permanent Official Darbar Donation QR
- **Plain original QR:** `public/assets/aistudio/Darbar_QR_136cc54d.png` (`900x900`, `1,430 B`, ECC-`M`, Version 5)
- **Branded official QR (default):** `public/assets/donation/darbar-official-qr-branded.png` (`912x912`, `30,923 B` / `30.2 KiB` lossless PNG, ECC-`H`, Version 8, untouched Swami Samarth Murti center covering `4.61%` of QR body vs `30%` ECC-H recovery)
- **Verified identical payload (16/16 `jsQR` stress decodes PASS):** `upi://pay?pa=Getepay.gvi.SB0354302@vvsbbank&pn=Getepay.gvi.SB0354302@vvsbbank`
- **Safeguards:** Temporary personal `TEST QR` picker and copy completely removed from `DonationView.tsx` (`SHA-256: 78487a6d7c61691aed947e045a1a801cb09703b3f13f71ca96fc0fcaaaeb680f`). Production submission and PDF acknowledgement remain strictly locked (`officialQrEnabled: false`, `officialBeneficiaryName: null`) pending owner live UPI beneficiary confirmation and real-device scanning. Screenshots & donor details stay strictly on-device.

### App-Wide Back / Close Navigation Audit
- **Root cause resolved:** Zero `history.pushState`/`popstate` handlers existed previously, causing Android/browser Back to exit the PWA immediately from dialogs, sub-views, or readers.
- **Solution:** Added dependency-free LIFO controller `src/utils/navigationStack.ts` (`createBackNavigationController` + `useBackLayer`) wired into `useDialogA11y.ts` (covers all 12 modals/lightboxes), `DayDetailsModal.tsx` (nested `DattaJayantiPosterModal` pops before `DayDetailsModal`), `App.tsx` (secondary tabs → Calendar with scroll restoration; empty stack on Calendar allows normal exit), `NityaSevaView.tsx`, `MuhuratAndSevaMargView.tsx`, and `SaramrutView.tsx` (all restore parent scroll position and preserve selected dates, reading progress & saved data; unmounting `DonationView` cancels active OCR).
- **Protected file note:** `src/components/StotraSangrahView.tsx` kept byte-identical (`SHA-256` verified `6/6`).

### Verification
- `tsc --noEmit`: PASS
- `compile_applet`: PASS
- `npm test`: `105/105` tests (`29` suites, `0` failures — includes Suite 28 QR & Suite 29 Navigation)
- Production build: `892ms`, Workbox precache `43` entries (`3,885.30 KiB`)
- Manual QA remaining: live camera QR scanning (including older phones), live UPI beneficiary display name confirmation, Android hardware Back & browser Back/Forward check. No GitHub push or production publish performed.


---

## M05-R7 — Final Donation UI & Functional Acceptance (2026-12-22)

- **QR simplification:** Kept only the owner-approved plain original Darbar QR (`public/assets/aistudio/Darbar_QR_136cc54d.png`, `1,430 B`, exact payload `upi://pay?pa=Getepay.gvi.SB0354302@vvsbbank&pn=Getepay.gvi.SB0354302@vvsbbank`). Deleted rejected branded QR (`public/assets/donation/darbar-official-qr-branded.png`), removed toggle UI and extra switch instructions, retained Enlarge QR modal & Copy UPI ID.
- **Why upload was previously hidden & fix:** In M05-R6, `DonationView.tsx` conditionally replaced the entire `<form>` with the locked status card whenever `officialQrEnabled: false` / `officialBeneficiaryName: null`. Now the complete Step 1 screenshot upload, preview, and on-device OCR extraction/review workflow is always visible by default while a clear amber notice banner communicates the temporary restriction. Production submission and PDF acknowledgement generation remain strictly disabled and server/validator-blocked (`workflow_blocked_production`) until explicit owner beneficiary confirmation.
- **Kendra prominence:** Highlighted Donation Seva (`01 · देणगी सेवा`) as the first full-width horizontal featured card (`col-span-2`) in `MuhuratAndSevaMargView.tsx`, with symmetrical 2-column rows for services `02–07` and a balanced closing full-width Darshan Gallery strip (`08`).
- **Navigation regression:** Reused `useDialogA11y` / `useBackLayer` across QR zoom, screenshot lightbox, receipt preview modal (added backdrop click-to-close), and Kendra sub-view return with safe `cancelInFlightOcr()` cleanup on unmount.
- **Verification:** `105/105` tests (`29` suites, `0` failures), `tsc --noEmit` PASS, `compile_applet` PASS, clean prod build `718ms`, Workbox precache `42` entries (`3,855.69 KiB`, `-29.61 KiB` vs M05-R6, `dups: 0`, `hasPlain: true`, `hasBranded: false`, `swClean: true`), `6/6` protected SHA-256 unchanged (`DonationView.tsx` SHA-256: `9db6074f6e42f5982a609cc1e6336583026cfd9d1b9ad45ad34353cce70a8a76`).
- **Remaining blocker & manual QA:** Owner confirmation of live UPI beneficiary display name & real-device scanning (incl. older phones) before unlocking `officialQrEnabled: true` + `officialBeneficiaryName`. Android hardware Back and browser Back/Forward check on physical device recommended. No GitHub push or production publish performed.


---

## M05-R8 — Final Donation PDF Activation (2026-12-22)

- **Activation:** Owner confirmed official Darbar QR ownership (`Getepay.gvi.SB0354302@vvsbbank`) and explicitly approved production PDF acknowledgement activation. Set `officialQrEnabled: true` and `officialBeneficiaryName: 'Shri Swami Samarth Seva Darbar, Jaysingpur'` in `src/data/kendraData.ts`.
- **Exact UPI payee note:** Because item #2 still contained the placeholder `[Enter the name displayed in the UPI app]`, `exactUpiPayeeName` is intentionally left `null` (no guessed bank string). Added `isWrongBeneficiaryDetected()` inside `src/utils/donationOcrParser.ts`, which rejects identifiable unrelated payees (e.g., `Rahul Sharma`) while allowing null/unreadable or valid Darbar/Getepay/VVSB variants without false rejections. Supplying the exact UPI app payee name later will tighten matching automatically via `exactUpiPayeeName`.
- **UI & download hardening:** Removed obsolete pending-approval lock banner and locked submit label in `src/components/kendra/DonationView.tsx` (`SHA-256: 9d45cde558dbbcd362d69f24a58411d3cbcef6d872597ce6111f6124456b3bad`). Added `wrong_beneficiary` MR/EN error text. Hardened Blob PDF downloads (`rel="noopener"`, hidden anchor, 15s revocation window for mobile/installed PWA download managers). Retained `Payment Unverified` disclaimer, read-only amount & UTR, OCR rejection rules, and strictly on-device processing.
- **Verification:** `105/105` tests (`29` suites, `0` failures — Suite 20 tests disabled gate fixture, Suite 28 tests activated official workflow + wrong-beneficiary rejection + MR/EN SSR + zero pending-lock text), `tsc --noEmit` PASS, `compile_applet` PASS, prod build `946ms`, `42` precache entries (`3,854.57 KiB`, `-1.12 KiB`, `dups: 0`, `hasPlain: true`, `hasBranded: false`, `swClean: true`), `6/6` protected SHA-256 unchanged (incl. `donationPdfGenerator.ts`).
- **Remaining optional follow-up & manual QA:** Provide exact UPI app payee string for `exactUpiPayeeName` if desired; test live screenshot-to-PDF download inside installed Android/iOS PWAs and desktop browsers. No GitHub push or production publish performed.


---

## Master Prompt 038 — Google Pay Dark-Mode OCR Compatibility (2026-12-22)

- **Scope & privacy:** Generalized Google Pay dark-mode OCR compatibility with zero hardcoded screenshot values and zero personal payment info/screenshots committed, precached, or stored in KT/tests.
- **Attachment availability disclosure:** The user-referenced personal Google Pay dark-mode screenshot was **not attached/accessible** inside this workspace/session (`logs/media/` empty for this turn; `public/assets/aistudio/` holds only the 3 approved app/QR images). Live OCR execution against the exact original image must therefore be re-tested by the owner on device.
- **Root causes identified from diagnostic (`gate: missing:amount`, `theme: dark`, `passes: 3`, `rupeeCrop: no`, `mrSafe: yes`):**
  1. **Dark-mode Pass 2 lacked boosted contrast:** `donationOcrEngine.ts` ran `boostContrast: false` on Pass 2 when `themeKind === 'dark'`, repeating low-contrast inverted grayscale instead of a crisp high-contrast black-on-white pass.
  2. **Top banner recovery band missed centered hero amounts:** `buildInvertedBannerCanvas(canvas, 0.36, 0.06)` only scanned the upper `6%–36%` with fixed `lum > 175`, which can clip/miss centered Google Pay dark-mode hero amounts on tall phones.
  3. **Wide-tracked prefix word clipping in `tryCropVerifyRupeeAmount`:** Picking only `targetWord.bbox` dropped a space-separated `₹` / misread prefix glyph stored in the immediately preceding word box.
  4. **Hero amount separated from `Completed` by action pill / date:** `extractAmountCandidates()` in `donationOcrParser.ts` only inspected `prev2`/`prev1`/`next1`, missing Google Pay layouts where `Pay again` / short badge text / date sits between a bare/misread hero amount and `Completed`.
  5. **Payee prefix boundary bug:** `extractBeneficiaryName()` matched `to` without a separator boundary, risking false beneficiary extraction on words like `Today` or `Total`.
- **Minimal generalized fixes:**
  - `src/utils/donationOcrEngine.ts`: optional `lumThreshold = 175` on `buildInvertedBannerCanvas`; include adjacent 1–2 char left word box in `tryCropVerifyRupeeAmount`; enable `boostContrast: true` on Pass 2 for dark mode (keeping Pass 1 `softPreserve: themeKind === 'dark'` and mandatory Marathi safety scan intact); add targeted dark-mode centered-hero recovery strip (`0.14–0.56`, `lum > 155`) only when `missing:amount` persists.
  - `src/utils/donationOcrParser.ts`: added `isGooglePayHeroSlot` guard (requires `Completed`/`Payment successful`/`यशस्वी` within `next1..next3`, no intervening excluded balance/reward line, and valid hero lead like `Pay again` or payee header or date/time), added `T` misread glyph variant (always `needsGlyphVerification: true`), extended `rowHeroMatch` lookahead to `i + 4`, and required `(?:[:\-]\s*|\s+)` after payee prefixes in `extractBeneficiaryName()`.
- **Verification (sanitized synthetic fixtures only — Suite 30):**
  - Synthetic Google Pay dark-mode fixtures (explicit `₹`, dropped `₹`, `F`/`Z`/`T` prefixes, fused digit resolved via crop verify) extract all 4 mandatory fields cleanly; unrelated synthetic beneficiary is rejected with `wrong_beneficiary` by `validateDonorSubmission()`; `Today`/`Total` no longer trigger false beneficiary matches; `Pay again` without confirmation, excluded intervening `Balance`, conflicting amounts (`amount_conflict`), and `Payment pending` all still fail closed.
  - `npm test`: **`109/109` (`30` suites, `0` failures)**; `tsc --noEmit` (`lint_applet`): PASS; `compile_applet`: PASS; clean prod build: **`766ms`**, **`42` entries (`3,856.37 KiB`)**, `dups: 0`, `hasPlain: true`, `hasBranded: false`, `hasPersonalScreenshot: false`, `swClean: true`; **`PROTECTED_OK: 6/6`**; `DonationView.tsx` unchanged (`SHA-256: 9d45cde558dbbcd362d69f24a58411d3cbcef6d872597ce6111f6124456b3bad`).
- **Remaining limitation:** Live on-device OCR test against the owner's actual Google Pay dark-mode screenshot (and verifying that unrelated beneficiary blocks PDF download in real use) remains pending owner QA. No GitHub push or production publish performed.


---

## Master Prompt 044 & Prefix Update — Monthly ₹90 Seva Reminder & `SwamiDarbar-DDMMYY-NNNN` (2026-12-22)

- **Monthly ₹90 Seva Reminder (`src/utils/monthlySevaReminder.ts`, `src/components/MonthlySevaReminderModal.tsx`):**
  - Schedule anchored to `Asia/Kolkata` via existing `getIndiaCivilDateParts()`: **29th** (or **Feb 28** in non-leap years) advance reminder for upcoming month (incl. Dec→Jan rollover), **1st** due reminder for current month, **2nd** final reminder for current month, `null` on all other dates.
  - Wired into `src/App.tsx` with session-only `sevaReminderCheckedRef` (reappears on each fresh app opening on eligible dates even if previously dismissed, never repeats within the same session, zero `localStorage` dismissal persistence) and waits until `!showSplash && !isWhatsNewOpen && !isSearchOpen && !isNotificationOpen && !isOfflineVaultOpen && selectedDay === null`.
  - Devotional MR/EN modal uses existing Workbox-precached approved portrait (`DONATION_SWAMI_PORTRAIT_URL`), prominent `₹90`, target month/year, polite already-contributed disclaimer, `useDialogA11y` (LIFO Back/Escape/focus trap), and strictly **2 actions** (`X` dismiss & `Contribute Now` → Kendra official Donation QR via `initialTab="donation"` + `onInitialTabConsumed` + `swami-kendra-open-donation` event).
- **Acknowledgement Prefix Update (`SwamiDarbar-DDMMYY-NNNN`):**
  - Replaced `ShreeSwami` with `SwamiDarbar` in `src/utils/donationAckNumber.ts` (`DONATION_ACK_PREFIX` & `parseDonationAckSequence`), `src/utils/donationPdfGenerator.ts` comments (filename dynamically uses `ackNumber`), and Suite 31 tests. Preserved `swami_donation_ack_daily_seq_v1` storage key/counters, independent `Ref ID`, payment date logic, privacy safeguards, and auto-fit top-right box (`ackBoxW=492`, `while (ackNumFont > 17 && width > ackBoxW - 34)`).
- **Verification & Performance:**
  - `npm test`: **`116/116` (`32` suites, `0` failures)** (incl. updated Suite 31 & new Suite 32); `tsc --noEmit` (`lint_applet`): PASS; `compile_applet`: PASS; clean prod build: **`805ms`**, **`44` precache entries (`3,875.73 KiB`, `+12.74 KiB` / `+0.3%` vs `3,862.99 KiB` baseline, `MonthlySevaReminderModal` lazy chunk `7.86 kB` / `2.45 kB` gzip)**, `dups: 0`, `hasPlain: true`, `hasBranded: false`, `hasPortrait: true`, `hasTraceLeak: false`, `hasOldPrefix: false`, `swClean: true` (only Workbox denylist `/^\/ocr\//`), **`UNTOUCHED_PROTECTED_OK: 5/5`**.
- **Remaining limitation:** No headless browser/device binary exists in the container — visual alignment of `SwamiDarbar-DDMMYY-NNNN` inside the generated PDF, live MR/EN modal rendering across mobile/tablet/desktop viewports, and fresh-reload behavior should be spot-checked on device before release. No GitHub push or production publish performed.

---

## Final Targeted Release Cleanup (2026-12-22)

- **Removed temporary code (zero unrelated refactoring or asset deletions):**
  - `src/App.tsx`: removed temporary 23 Dec 2026 Seva reminder override (`IS_DEV_BUILD`, `TEMP_SEVA_REMINDER_TEST_DATE`, `TEMP_SEVA_REMINDER_PREVIEW_INSTANT`, unused `getIndiaCivilDateParts` import, override branch). Real recurring schedule (29th / Feb 28 non-leap advance, 1st due, 2nd final) preserved untouched.
  - `src/utils/donationOcrEngine.ts`: removed `OcrDebugInfo`, `redactLineForDebug`, `summarizePassForDebug`, `onDebugInfo`, `debugTraceParts`, `wantTrace`, `emitDebug`, `passCount`, and `marathiSafetyChecked`. All OCR passes, `runMandatoryMarathiSafetyCheck`, dark-mode recovery, crop verification, and consensus checks preserved intact.
  - `src/components/kendra/DonationView.tsx`: removed `ocrDebugInfo` state, `onDebugInfo` callback, `describeOcrRejectionReason`/`OcrDebugInfo` imports, and the dev OCR diagnostic / redacted trace UI block.
  - `src/utils/appFeatures.test.ts`: updated Suites 23, 24, and 32 to assert removal of temporary diagnostic/override code while keeping all functional and safety assertions.
- **Asset & artifact audit:** Zero unnecessary screenshots, sample receipts, or PDFs exist in `public/` or `dist/` (`public/assets/aistudio/` & `dist/assets/aistudio/` contain only the 3 approved files; `public/assets/donation/` & `dist/assets/donation/` contain only the 2 approved portrait/watermark crops; `pdfCountPub: 0`, `pdfCountDist: 0`).
- **Verification:** `116/116` tests (`32` suites, `0` failures), `tsc --noEmit` PASS, `compile_applet` PASS, clean prod build **`754ms`**, **`44` precache entries (`3,874.45 KiB`, `-1.28 KiB`)**, `dups: 0`, `swClean: true`, `foundBanned: []`, `hasPlain: true`, `hasBranded: false`, `hasPortrait: true`, **`5/5` untouched protected SHA-256**.
- **Remaining release blockers:** No code/build blockers. Pending owner final approval + manual real-device spot checks (`SwamiDarbar-DDMMYY-NNNN` PDF alignment, mobile/PWA download, live Google Pay dark-mode screenshot check, and `exactUpiPayeeName` if desired; plus verifying GitHub history/remote excludes any older uploads). No GitHub push or production publish performed.

---

## Master Prompt 047 — Final Brutal Release Audit & Resolution (2026-12-22)

- **Verdict:** **`CONDITIONAL GO`** *(zero P0 defects, 1 P1 resolved cleanly, awaiting owner manual real-device QA, exact UPI payee confirmation, external backups & GitHub history diff review; NO push/publish).*
- **Confirmed Defects & Findings:**
  - **P0:** None.
  - **P1 (Resolved — `DonationView.tsx`, `appFeatures.test.ts` Suite 31):** `handleGeneratePreview` relied only on async React state (`pdfGenerating`) without a synchronous ref lock, allowing rapid double-click / double-Enter to launch concurrent `2400×1600` Canvas + `jsPDF` builds. Added minimal `pdfGeneratingRef` guard (`finally` reset) + regression test.
  - **P2 (Non-blocking / Pending Owner Input):**
    - `exactUpiPayeeName` remains **`null`** — owner confirmed Darbar QR ownership (`Getepay.gvi.SB0354302@vvsbbank`), **not** the exact bank-returned UPI display string. `isWrongBeneficiaryDetected()` blocks identifiable unrelated payees while relying on Darbar/Getepay/VVSB tokens until supplied.
    - `bun audit` (live): `10` transitive advisories (`0` direct; `1` critical Windows-only `cross-spawn@7.0.6`, `3` high incl. `ws@8.22.0` via unused `@google/genai`, `6` moderate build-time tools). No blind dependency upgrades performed.
    - `ABHYASIKA_INFO.posterAvailable = false` (honest absent-poster flag; no broken `<img>`).
    - `onlineSevaMeetUrl` double `/meet/meet/` path inside protected `calendar2026Data.ts` awaits owner verification.
- **Verification Split:**
  - **Automated & Static (Verified):** `116/116` tests (`32` suites, `0` failures), `tsc --noEmit` PASS, `compile_applet` PASS, clean prod build **`803ms`**, **`44` unique precache entries (`3,874.50 KiB`, `0` dup, `ocrInPrecache: []`, `swClean: true`, `leaks: []`)**, `STATIC_SECURITY_HITS: []`, `MISSING_NOOPENER: []`, `pdfCountPub: 0`, `pdfCountDist: 0`, `qrShaMatch: true` (`SHA-256: 136cc54dcd7600d7e111f029b78f157d74a07db8ca2d1b91a9883808a8ac9340`, `900×900`, `1,430 B`), **`5/5` untouched protected SHA-256**, `HAS_DOT_GIT: false`, `HAS_DOT_ENV: false`.
  - **Unverified in container:** `NO_HEADLESS_BROWSER`, `NO_JSQR_INSTALLED` (re-verified QR via byte-identical SHA-256 against prior 16/16 `jsQR` decode). Real Android/iOS/desktop rendering, camera QR scanning, live Google Pay dark-mode screenshot OCR, real-device PDF downloads (`SwamiDarbar-DDMMYY-NNNN` alignment), standalone PWA install/update cycle, and closed-app OS notification behavior require manual owner QA.

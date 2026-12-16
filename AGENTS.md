# AGENTS.md — Shri Swami Samarth Seva Darbar, Jaysingpur (PWA)

> Live temple application (`v2.6.0`). **Primary Platform:** Google AI Studio (development, native GitHub synchronization, and publishing). Use Codex or Antigravity only when explicitly justified and approved by the owner. Read `docs/PROJECT_MASTER_KT.md`, `docs/COMPONENT_REGISTRY.md`, `docs/MILESTONE_TRACKER.md`, `docs/AI_HANDOVER.md`, `docs/REQUIREMENTS_REGISTER.md`, and `docs/CHANGE_LOG.md` before planning or editing any file.

## 1. Operating Rules (OPT-01 / Brutal Token Saving V2)
- **One Active Prompt & One Active Agent:** Only one active prompt and one coding agent operate on the workspace at a time. Never spawn parallel edits or conflicting background tasks.
- **Mandatory Review Gate:** Review the execution response and updated artifacts/docs completely before issuing the next prompt. Stop and await owner review at every milestone boundary.
- **Group Related Tasks:** Batch related checks and edits cleanly per prompt using `SD-*` IDs and targeted line ranges (`OPT-01`) rather than repeated full scans or dumping large corpora (`src/data/calendar2026Data.ts`, `src/data/saramrutData.json`, `src/data/stotras/*`, `src/utils/chantAudioBase64.ts`).
- **Security & User Data Override Token Savings:** Whenever minimal-read shortcuts could compromise security, storage compatibility, religious accuracy, or user data safety, perform the extra verification first.
- **Freeze Unapproved Redesigns:** Preserve all existing Seva (`SD-SEVA-*`) and Kendra (`SD-KEN-*`) workflows untouched while owner Darbar feedback (`docs/REQUIREMENTS_REGISTER.md`, Dec 16–21, 2026) is collected.
- **Record Mistakes & Preventive Checks:** Log every documentation mismatch, tooling pitfall, or bug root cause alongside its preventive check in `docs/CHANGE_LOG.md`.
- **Exact Agent Handover Verification:** Outgoing and incoming sessions must verify file paths, hashes/line counts when flagged, exact `npm run lint` / `npm run test` / `npm run build` exit codes, and `NO_GIT_REPO` snapshot limits against `docs/MILESTONE_TRACKER.md` and `docs/AI_HANDOVER.md`. **Every incoming agent MUST begin execution by reporting `ALIGNED` or `STOP` on any baseline mismatch** before modifying files.
- **Short, Evidence-Based Reports:** Never claim runtime, offline, security, or cross-device guarantees without verified evidence; explicitly tag unrun checks (`browser`, `iOS/Android physical phone`, `deployed production parity`) as `UNVERIFIED`.
- **Explicit Release Approval & Sync Caution:** Never commit, push to GitHub, deploy, delete/restore files, modify `package.json` or `bun.lock` inconsistently, trigger billing, or alter `LATEST_RELEASE.version` (`src/data/releaseNotes.ts`) without explicit owner approval. Keep `.aistudio/private-archive/` outside `public/` and `dist/`, and do not assume AI Studio native GitHub sync honors every `.gitignore` rule automatically.

## 2. Production Safety & Preservation Contracts
- **Zero Data Loss:** Never rename, remove, or incompatibly alter existing `localStorage` or `IndexedDB` keys/schemas:
  - `swami_note_<YYYY-MM-DD>`, `swami_app_lang`, `swami_seen_release_key_v1`
  - `swami_saramrut_*` (`parayan_mode`, `completed_adhyays`, `bookmark`, `last_read`, `reader_prefs`)
  - `swami_stotra_reader_prefs_v1`, `swami_total_malas`, `swami_current_japa_count`
  - `swami_daily_notif_settings`, `swami_custom_timer_state`, `swami_data_saver_preference_v1`
  - `swami_offline_*`, `swami_core_calendar_precached_at`, `swami_kumudini_videos_cache_v1`, `swami_temple_gallery_cache_v1`
  - IndexedDB `swami_offline_vault_v1` (`media_files`, `TARAK_MANTRA_MEDIA_ID = 'tarak_mantra_9f5E0fBuJdU'`) & `swami_notif_prefs_v1`
- **Flex App-Shell Lock:** Preserve `#app-shell` (`fixed inset-0 h-dvh flex-col`), `#app-top-header`, `#app-scroll-container`, `#app-bottom-nav`, and `overflow-x-clip` on sticky reader containers (`SaramrutView`, `StotraSangrahView`). Never revert to document-body scroll with `position: fixed` bottom navigation.
- **Offline & Low-Bandwidth Guarantees:** Keep bundled offline Saramrut, lazy 19-item `stotraCorpus`, WebAudio/Base64 chant audio, Data-Saver YouTube facades, and `swami-core-calendar-data-v1` precaching intact.
- **Bilingual Integrity (`mr` / `en`):** Every user-facing string must support both Marathi and English via `src/utils/translations.ts` (key parity enforced by `npm run test`).
- **2027+ Panchang Rule:** Never fabricate or silently alter religious calendar/tithi data; verified 2027 Panchang integration requires authoritative temple-approved data.
- **Server & Secrets:** Never expose secrets in `src/`. Keep `server.ts` external proxies strictly allowlisted (YouTube RSS, Google Photos album/download).

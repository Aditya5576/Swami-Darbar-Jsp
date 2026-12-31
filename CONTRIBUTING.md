# Contributing Guide

Thank you for your interest in improving the **Shri Swami Samarth Seva Darbar, Jaysingpur** offline devotional PWA (`v2.7.0`). Contributions that improve accessibility, offline reliability, bilingual Marathi/English usability, documentation, or bug fixes are welcome.

By participating in this repository, you agree to abide by [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md). For security issues, please follow [`SECURITY.md`](./SECURITY.md) instead of opening a public issue. See [`CHANGELOG.md`](./CHANGELOG.md) for release history.

---

## 1. Local Setup

### Prerequisites
- **Node.js `>= 22.18.0`** (matches `package.json` `engines` and supports `node server.ts`).
- **Bun** (recommended for reproducible installs using the committed `bun.lock`).

### Install & Run
Only `bun.lock` is committed (no `package-lock.json`).

```bash
# Recommended reproducible install (uses committed bun.lock)
bun install --frozen-lockfile

# Fallback using npm (avoids observed peer-dependency conflict:
# vite@8.4.5 optional peer esbuild@^0.27.0||^0.28.0 vs package.json esbuild@^0.25.0)
npm install --legacy-peer-deps

# Start development server on port 3000
npm run dev
```

Optional environment variables are listed in `.env.example`. `GEMINI_API_KEY` is not required for core offline features.

---

## 2. Verification Commands

Run the checks relevant to your change before opening a pull request:

```bash
npm run lint    # TypeScript type-check (tsc --noEmit)
npm run test    # Run node:test suite via tsx
npm run build   # Build production bundle and service worker into dist/
```

For documentation-only changes, verify Markdown links, YAML syntax, and strict UTF-8 encoding without running unnecessary builds.

---

## 3. Contribution Workflow

1. **Discuss larger changes first** by opening a feature request using the repository issue template.
2. **Fork and create a focused branch** from the default branch.
3. **Keep changes minimal and well-scoped.** Do not mix unrelated formatting, dependency upgrades, or speculative refactors into a single pull request.
4. **Test on mobile viewports when changing UI.** The app is designed primarily for elderly-friendly mobile use on small phones and slow/offline networks.
5. **Complete the pull request template** with clear summary notes, testing evidence, regression risk review, and licensing/privacy confirmations.

---

## 4. Encoding & Safety Standards

- **Strict UTF-8 Only:** All source, JSON, Markdown, and YAML files must be valid UTF-8 with no malformed bytes or split UTF-16 surrogates (prefer ASCII escapes such as `\u{1F315}` if an emoji could trigger bundler/export encoding issues).
- **Privacy First:** Never commit API keys, secrets, personal backups, donation screenshots, donor details, bank statements, or private archives into `public/`, `dist/`, or version control.
- **No Unnecessary Heavy Assets:** Keep initial Workbox offline precaching light. Do not move OCR models (`public/ocr/`) into precache or add large unoptimized media.
- **Zero Invented Facts:** Do not fabricate calendar timings, religious content, temple service hours, fees, contacts, or payment verification claims.

---

## 5. Protected Assets & Owner Approval Boundaries

Original application code is licensed under [`LICENSE`](./LICENSE) (MIT License), while separately protected materials are documented in [`ASSET-LICENSES.md`](./ASSET-LICENSES.md).

The following require **explicit prior approval from the repository maintainer / Darbar owner** before modification:

- **Official Calendar & Event Data:** `src/data/calendar2026Data.ts`, `src/data/calendar2027Data.ts`, `src/data/dattaJayanti2026.ts`.
- **Sacred Texts, Granth & Devotional Corpora:** `src/data/granth/*`, `src/data/saramrutData.json`, `src/data/stotraCorpus.ts`, `src/data/stotras/*`, `src/data/darbarAartiData.ts`, `src/data/darbarCharanSevaData.ts`, `src/data/darbarMantraVibhagData.ts`, and `docs/granth-transcription/*`.
- **Official Donation Assets & Payment Flow:** `public/assets/aistudio/Darbar_QR_136cc54d.png`, `src/data/kendraData.ts` UPI/beneficiary settings, OCR verification/parsing rules, and receipt numbering/PDF acknowledgement logic.
- **Darbar Branding, Portraits, Audio & Bundled OCR Files:** `public/assets/donation/*`, `public/audio/*`, app icons, posters, and the six unmodified files under `public/ocr/`.
- **Releases, Versioning & Deployment:** Version numbers (`package.json`), `src/data/releaseNotes.ts`, publishing, and repository governance policies.

Only contribute code, text, or media that you authored or have clear rights to share.

---

## 6. Submitting Changes

Pull requests are reviewed by the maintainer (`Aditya Annaso Patil`). Contributors retain responsibility for confirming that their submissions do not introduce unauthorized third-party content or break offline usability.

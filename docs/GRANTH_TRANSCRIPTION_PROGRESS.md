# Granth Transcription Progress — Persistent Record

**Authoritative Source Audit:** `docs/GRANTH_SOURCE_AUDIT.md` (Master Prompt 048 — complete 213-page audit; do **not** repeat).
**Operating Policy:** `AGENTS.md` §1 (`OPT-01 / Brutal Token Saving V2`).
**Live App Baseline:** `v2.6.0` (frozen during preparation & transcription milestones).
**Status:** **ALL 11 BATCHES (`D1–D6` & `M1–M5`) COMPLETE (`ai_proofread`, owner verification `PENDING`) — `204 / 204` content pages transcribed (`111` Durga + `93` Malhari). Master Prompt 055–058 completed in dev preview only (live `v2.6.0` unchanged). All `56` sections, `2,201` blocks, and `3,693` verse lines render verbatim (`0` missing). `U-01` (47-varna Malhari mantra, p. `17`) resolved from source scan using the verified legacy Shree-Dev `ह्र` ligature convention (`E-M1-08`); `U-02`, `U-03`, and `सहकायनि` preserved verbatim. Real-browser visual inspection still pending (no Playwright/Chromium in container).**

---

## 1. Approved Owner Decisions (Master Prompt 049 — Locked)

| Area | Approved Decision |
| --- | --- |
| Navigation Branding | Marathi: **`ग्रंथसंग्रह`** / English: **`Granth Sangrah`** |
| Included Granthas | **श्री दुर्गा सप्तशती (मराठी)** & **श्री मल्हारी सप्तशती** |
| Existing Saramrut | Preserve **श्री स्वामी चरित्र सारामृत** functionality, content, and saved user progress unchanged |
| Malhari `प्रस्तावना` | **Include** (PDF pp. `4–5`, printed `४–५`) |
| Durga `उत्सव` table | **Include** (PDF p. `114`, printed `११६`) |
| Durga `प्रस्तावना` | **Omit** (unavailable in supplied scan, printed pp. `३–४`; never reconstruct or source elsewhere) |
| Sacred Text Fidelity | **Preserve original printed wording, spelling, verse numbering, and sequence verbatim**, including documented print inconsistencies |
| Editorial Notes | Subtle, clearly separated editorial note field (`editorialNote`) where helpful; **never silently normalize, correct, or reconstruct sacred text** |
| Offline Reading | **Precache both verified digital Granthas** after cache preparation, split into separate lazy chunks so initial JS execution does not increase |
| Deferred Granth | **Bhagwat** remains deferred |
| Paid Services | **None** (zero paid APIs or external OCR services) |

---

## 2. Protected Original Source PDFs

| Granth | Private Workspace Path | Exact Bytes | SHA-256 | Header | Pages |
| --- | --- | --- | --- | --- | --- |
| **श्री दुर्गा सप्तशती** | `.aistudio/private-archive/granth-pdfs/durga-saptashati-116p.pdf` | `30879022` | `e50f25ca23ae303d659fd33cd886dcfcccc570cab6d0a9ae43b6bd7f464baf8a` | `%PDF-1.7` | `116` |
| **श्री मल्हारी सप्तशती** | `.aistudio/private-archive/granth-pdfs/malhari-saptashati-97p.pdf` | `5915413` | `183bbb249794736023ad6d19c5228599df697bf641e11204ccb4288e5c5550c8` | `%PDF-1.7` | `97` |

- **Exposure status:** Relocated out of `public/assets/aistudio/`. `0` PDFs in `public/`, `dist/`, or `dev-dist/`; `0` app/config references; Workbox `globIgnores` retains `'**/assets/aistudio/*.pdf'`.
- **Persistence caveat:** `.aistudio/private-archive/` is gitignored and **ephemeral across container rehydration** (confirmed in `docs/M05_RELEASE_AUDIT.md:36`). Owner must retain external copies and re-attach a PDF only if a restart clears the archive. Verify file presence + SHA-256 before starting each transcription batch.

---

## 3. Target Digital Structure (For Future Implementation Milestones)

- **Format:** Structured, lightweight Unicode Devanagari JSON/TS chunks — **1 lazy chunk per Granth** (never loaded into initial startup JS bundle).
- **Index-wise & chapter-wise:** Matching original `अनुक्रमणिका` order (with approved `Malhari प्रस्तावना` and `Durga उत्सव` additions; Durga `प्रस्तावना` omitted; duplicate printed `११)` distinguished cleanly in index metadata while preserving note).
- **Per-section metadata:** `id`, `order`, `titleMr`, `titleEn` (short label only; sacred text remains untouched Devanagari), `printedPages`, `pdfPages`, `printedVerseCount` (when applicable), `blocks[]` (headings, speaker lines, verses/shlokas/ovis with verbatim printed numeral, colophon), optional separated `editorialNote` (never inline inside sacred text).
- **Reuse:** Existing `SaramrutView` / `DevotionalDocumentReader` / `stotraPrefsStorage` patterns (no new dependencies).

---

## 4. Batch Progress Table (`D1–D6` & `M1–M5`)

| Batch | Granth | PDF Pages | Printed Pages | Sections / Chapters | Transcription | Proofreading | Unresolved Chars / Known Quirks (Preserve Verbatim + Note) | Owner Approval |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **D1** | दुर्गा | `4–22` (19 pp) | `६–२४` | `कुलदेवतेची सेवा`, `प्रार्थना`, `अवतरणिका`, `पाठविधी`, `मंगलाचरण`, `दुर्गाष्टोत्तर नामस्तोत्र`, `देव्याकवचम्` (`docs/granth-transcription/durga/d1.json`; `अर्गलास्तोत्रम्` handoff recorded for D2) | `COMPLETE` | `AI_PROOFREAD` | `U-02` (`२ह२ह१`, PDF p. 5) preserved verbatim per owner policy (`E-D1-01`); `ब्रह्माऋषि:` (p. 17) resolved via zoom comparison with p. 22; 12 editorial notes (`E-D1-01`–`E-D1-12`) | `PENDING` |
| **D2** | दुर्गा | `22–44` (23 pp; 22 new) | `२४–४६` | `अर्गलास्तोत्रम्`, `कीलकस्तोत्रम्`, `रात्रीसुक्त`, Ch `1–2` (`docs/granth-transcription/durga/d2.json`; clean handoff from D1 on p. 22) | `COMPLETE` | `AI_PROOFREAD` | **0 unresolved chars**; confirmed Ch 2 dup `॥२९॥` / skipped `॥२८॥` (pp. 40–41); heading `अर्घलास्तोत्रम्` (p. 22); 11 editorial notes (`E-D2-01`–`E-D2-11`) | `PENDING` |
| **D3** | दुर्गा | `45–63` (19 pp) | `४७–६५` | Ch `3–5` (`docs/granth-transcription/durga/d3.json`; `indexOrder` `13–15`) | `COMPLETE` | `AI_PROOFREAD` | **0 unresolved chars**; Ch 3 `44` (cum `217`), Ch 4 `42` (cum `259`), Ch 5 `129` (cum `388`); 22 `त्रिपालान्मन्त्रा` triplets (`१४–८०`) verified; `क्रद्ध`, `हस्ताब्धी`, `।।ॐ ।।`, `मन्वतरे` preserved verbatim; 13 editorial notes (`E-D3-01`–`E-D3-13`) | `PENDING` |
| **D4** | दुर्गा | `64–79` (16 pp) | `६६–८१` | Ch `6–9` (`docs/granth-transcription/durga/d4.json`; `indexOrder` `16–19`) | `COMPLETE` | `AI_PROOFREAD` | **0 unresolved chars**; Ch 6 `24` (cum `412`), Ch 7 `27` (cum `439`), Ch 8 `63` (cum `502`), Ch 9 `41` (cum `543`); confirmed Ch 7 dup `॥२१॥` / skipped `॥२२॥` (p. `69` / `७१`) & Ch 8 subtitle `रक्तबीज बध`; 12 editorial notes (`E-D4-01`–`E-D4-12`) | `PENDING` |
| **D5** | दुर्गा | `80–96` (17 pp) | `८२–९८` | Ch `10–13` + `१ माळ - नवार्णव मंत्र जप` (`docs/granth-transcription/durga/d5.json`; `indexOrder` `20–23`) | `COMPLETE` | `AI_PROOFREAD` | **0 unresolved chars**; Ch 10 `32` (cum `575`; unnumbered `ऋषिरुवाच` after v. `५`), Ch 11 `55` (cum `630`; colophon `विरचितायो`), Ch 12 `41` (cum `671`), Ch 13 `29` (cum **`700`**; closing repetition ending `।।क्ली ॐ ।।`); 14 editorial notes (`E-D5-01`–`E-D5-14`) | `PENDING` |
| **D6** | दुर्गा | `97–114` (18 pp) | `९९–११६` | `ऋग्वेदोक्त देवीसुक्त`, `तंत्रोक्त देवीसुक्त`, `प्राधानिक`, `वैकृतिक`, `मूर्तिरहस्य`, `देव्यापराध क्षमापनस्तोत्र`, `पाठात्मक नवचंडी विधी`, unindexed `उत्सव` table (p. `114`) (`docs/granth-transcription/durga/d6.json`; `indexOrder` `24–31`) | `COMPLETE` | `AI_PROOFREAD` | `U-03` confirmed printed `१८` (×2) and `सहकायनि` restored verbatim on p. `113` with retained note `E-D6-08`; minor ink specks p. `107`; minor `तंत्रोक्त` variants vs Ch 5 & `शार्कंभरी`/`दुरत्ज्ञा` preserved verbatim; 9 editorial notes (`E-D6-01`–`E-D6-09`) | `PENDING` |
| **M1** | मल्हारी | `4–26` (23 pp) | `४–२६` | `प्रस्तावना` (approved, `indexOrder 0`), `श्री स्वामी स्तवन`, `मल्हारी कवच`, `मल्हारी हृदयस्तोत्र`, `मल्हारी अष्टक`, `मल्हारी मार्तंडाचा मंत्रजप` (p. `17`, `U-01` resolved `E-M1-08`), `मल्हारी स्तोत्र शतक` (`docs/granth-transcription/malhari/m1.json`; `indexOrder` `0–6`) | `COMPLETE` | `AI_PROOFREAD` | **`U-01` (47-varna mantra, p. `17`) resolved from scan using Shree-Dev `ह्र` convention (`E-M1-08`)**; कवच skips `॥२३॥` (p. `11`, `45` verses); अष्टक `1–8`; शतक `1–100`; हृदयस्तोत्र `क्राधभैरवं`, `समकं सपाकं`, `सप्रदशं`, `त्रियोर्गीच` preserved verbatim; 12 editorial notes (`E-M1-01`–`E-M1-12`) | `PENDING` |
| **M2** | मल्हारी | `27–44` (18 pp) | `२७–४४` | `अथ ध्यानम्` + Ch `1–5` (`docs/granth-transcription/malhari/m2.json`; `indexOrder` `7–11`) | `COMPLETE` | `AI_PROOFREAD` | **0 unresolved chars**; Ch 1 `45` (cum `45`), Ch 2 `42` (cum `87`; `शुक्र उवाच:` v. `१५`), Ch 3 `18` (cum `105`), Ch 4 `40` (printed `ओवी १४४`, arith `145`), Ch 5 `36` (cum `180`); `E-M2-11` notes faint `स` in `सर्व` (p. `41` v. `४`); 12 editorial notes (`E-M2-01`–`E-M2-12`) | `PENDING` |
| **M3** | मल्हारी | `44–62` (19 pp) | `४४–६२` | Ch `6–10` (`docs/granth-transcription/malhari/m3.json`; `indexOrder` `12–16`) | `COMPLETE` | `AI_PROOFREAD` | **0 unresolved chars**; Ch 6 `33` (cum `213`), Ch 7 `36` (cum `249`; colophon `।।।।` missing `७`), Ch 8 `57` (cum `306`), Ch 9 `37` (cum `343`), Ch 10 `33` (cum `376`; colophon `प्राकृती भावार्थ टीका`); 13 editorial notes (`E-M3-01`–`E-M3-13`) | `PENDING` |
| **M4** | मल्हारी | `62–79` (18 pp) | `६२–७९` | Ch `11–13` (`docs/granth-transcription/malhari/m4.json`; `indexOrder` `17–19`) | `COMPLETE` | `AI_PROOFREAD` | **0 unresolved chars**; Ch 11 `53` (printed `ओवी ४३०`, arith `429`), Ch 12 `121` (cum `551`; extra `नमो देवा` triad vv. `५०–५२` & split `शिव उवाच:` v. `१०३`), Ch 13 `70` (cum `621`; `नमो` names pp. `76–77` & `वंसुधरेचा` v. `६०` verbatim); 10 editorial notes (`E-M4-01`–`E-M4-10`) | `PENDING` |
| **M5** | मल्हारी | `79–96` (18 pp) | `७९–९६` | Ch `14`, `क्षमाप्रार्थना`, `आरती`, `खंडेरायाची माहिती`, `तळी भरणे` (`docs/granth-transcription/malhari/m5.json`; `indexOrder` `20–24`) | `COMPLETE` | `AI_PROOFREAD` | **0 unresolved chars**; Ch 14 `80` (printed `ओवी७००`, arith `701`; colophon `।।२।।` instead of `।।१४।।`), क्षमाप्रार्थना `1–9`, आरती `1–3` (`दंडितदान व`), `चैत्रपौर्णिमा` omitted in detailed list (pp. `92–93`), tight left margin p. `95` legible; 9 editorial notes (`E-M5-01`–`E-M5-09`) | `PENDING` |

*(Boundary note: where two sections share a single PDF page—e.g. D1/D2 on p. 22, M2/M3 on p. 44, M3/M4 on p. 62, M4/M5 on p. 79—each batch owns the complete section starting on that page, never splitting a verse across batches.)*

---

## 5. Unresolved Characters / Pending Owner Verification Register

| ID | Granth & Page | Item | Status | Blocks Other Batches? |
| --- | --- | --- | --- | --- |
| **U-01** | Malhari `m1.json` — PDF p. `17` (`१७`) | **47-varna `मल्हारी मार्तंडाचा मंत्रजप`** — 3-line mantra (`1+6+5+7+4+10+5+2+7 = 47`), pure `सूं`, `महालसाभ्यां`; curved-left-hook `ह` mapped as Shree-Dev `ह्र` (`ह्रीं`/`ह्रूं`/`भ्ह्र्यूं`) matching Durga `E-D2-03/04`, `E-D3-06`, `E-D5-13` | **`RESOLVED_FROM_SOURCE`** (displayed as digital verse with note `E-M1-08`; red warning removed; `ownerVerification: pending`) | **NO** |
| **U-02** | Durga `d1.json` — PDF p. `5` (`७`) | `२ह२ह१` glyph cluster in `कुलदेवतेची सेवा` item `८)` | **`PRESERVED_VERBATIM`** (kept as printed per owner verbatim preservation policy; `ownerVerification: pending`) | **NO** |
| **U-03** | Durga `d6.json` — PDF p. `113` (`११५`) | **Confirmed printed `१८` (typo for `१४`)** in 2 places (`पाठात्मक नवचंडी विधी`: para 1 `"१८ पाठ"`, para 2 `"आजपासून १८ दिवसपर्यंत"`) vs `१४` elsewhere & `चौदा पाठ`; also para 1 prints `सहकायनि` | **`PRESERVED_VERBATIM`** (restored printed `१८` ×2 and `सहकायनि` in `d6.json` & lazy chunk with editorial note `E-D6-08`; `ownerVerification: pending`) | **NO** |

---

## 6. Safest & Most Token-Efficient Execution Sequence

1. **Recommended next batch: `D1` (Durga PDF pp. `4–22`, 19 pp).**
   - **Why first:** Flat, crisp CamScanner scans (lowest ambiguity), zero unresolved mantra blocker, establishes the shared Unicode JSON/TS schema & `editorialNote` structure used across all 11 batches, and immediately validates size-per-page budget.
2. **Complete Durga sequentially:** `D2 → D3 → D4 → D5 → D6` (1 batch per approved prompt; reuse verified batch validator script rather than re-reading finished chunks).
3. **Proceed with Malhari independent of `U-01`:** `M2 → M3 → M4 → M5 → M1` (running `M1` last maximizes time for owner confirmation of the PDF p. 17 47-varna mantra; if still pending when `M1` runs, transcribe all other readable `M1` sections and hold a single explicit `U-01` slot).
4. **Final integration milestone (`MP055–058` dev preview implemented):** `ग्रंथसंग्रह` / `Granth Sangrah` navigation, lazy per-Granth chunks, `Saramrut` preservation, Workbox precaching, shared bilingual search (`bilingualSearch.ts`), backup/restore compatibility, UI refinement, and `U-01` digital mantra completion wired in dev preview only (**no GitHub push / no publish; live `v2.6.0` unchanged**). Remaining before public release: full human devotional approval (incl. confirming Shree-Dev `ह्र` vs literal `ऱ्ह` preference on `U-01` if applicable).

### Mandatory Per-Batch QA Gates
- Verify source PDF exists in `.aistudio/private-archive/granth-pdfs/` with matching SHA-256 before reading.
- Direct multimodal read → verbatim Unicode Devanagari → page-by-page proofreading against original scan.
- Automated structural check (verse counts, speaker lines, colophons, zero empty strings, zero Latin leakage inside sacred text).
- Update this progress file after every batch and **stop for owner review** before starting the next batch.

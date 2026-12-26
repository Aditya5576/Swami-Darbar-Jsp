# Owner Proofreading & Verification Checklist — Both Granthas

**Baseline:** `v2.6.0` preserved live (MP055 integrated into development preview only; no publish/push).
**Current Status:** All 11 batches (`D1–D6`, `M1–M5`) = **`ai_proofread`** | **`ownerVerification: pending`**.
**Total Coverage:** `204` unique content pages (`111` Durga pp. `4–114` + `93` Malhari pp. `4–96`), `56` sections (`31` Durga + `25` Malhari), `2,201` blocks (`1,218` Durga + `983` Malhari), `127` separated editorial notes (`71` Durga + `56` Malhari), **`0` structural/encoding errors**.

---

## 1. Three Unresolved Items Requiring Owner Decision

High-resolution source page excerpts are saved under `docs/granth-transcription/verification/` (outside `public/` and `dist/`). **No sacred text has been guessed or auto-replaced.**

### `U-01` — Malhari PDF p. `17` (`१७`) · `m1.json` · `मल्हारी मार्तंडाचा मंत्रजप`
- **Source Image:** `docs/granth-transcription/verification/u01_malhari_p17_full.png` (`250 DPI`, `563 KB`)
- **Current Text in `m1.json` & runtime chunk:** **`status: "resolved_from_source"`** — complete 3-line digital mantra displayed in `GranthReaderView` (red warning removed), editorial note `E-M1-08`:
  - Line 1: `ॐ ह्रीं भ्रूं त्रूं सूं ह्रूं ध्रूं प्रियाणानंद गंगामहालसाभ्यां`
  - Line 2: `सहिताय श्रीमार्तंडभैरवरूपाय श्रीमल्लारये नमः ।`
  - Line 3: `भ्ह्र्यूं ध्रूं ह्रूं सूं त्रूं भ्रूं ह्रीं ।।`
- **Verification Basis:** Exact 47-varna count (`1+6+5+7+4+10+5+2+7 = 47`), palindromic 6-seed symmetry, pure `सूं` (no `त`/rakar), `ध्रूं`, `महालसाभ्यां` (printed verbatim, not `म्हाळसाभ्यां`), and `नमः ।` / `।।`. The 5 curved-left-hook `ह` glyphs follow the verified legacy Shree-Dev `ह्र` convention already documented in Durga Saptashati (`E-D2-03`, `E-D2-04`, `E-D3-06`, `E-D5-13`). Owner may spot-check whether their tradition prefers literal visual `ऱ्हीं`/`ऱ्हूं`/`भ्ऱ्ह्यूं` instead.

### `U-02` — Durga PDF p. `5` (`७`) · `d1.json` · `कुलदेवतेची सेवा` item `८)`
- **Source Image:** `docs/granth-transcription/verification/u02_durga_p05_native.jpg` (native JPEG, `290 KB`)
- **Context:** `एक मोठ्या लोखंडी पाटीत अथवा जमिनीत [२ह२ह१] अशा खड्यात लाकडे, गोवऱ्या अथवा कोळशाचे अग्निवर हवन करावे.`
- **Current Text in `d1.json` & runtime chunk:** **Preserved verbatim as `२ह२ह१`** (`status: "preserved_verbatim"`, editorial note `E-D1-01`).

### `U-03` — Durga PDF p. `113` (`११५`) · `d6.json` · `पाठात्मक नवचंडी विधी`
- **Source Image:** `docs/granth-transcription/verification/u03_durga_p113_native.jpg` (native JPEG, `366 KB`)
- **Confirmed Finding & Applied MP055 Restoration:** **NOT an ink blot.** The printed page unmistakably prints **`१८`** (eighteen) in **2 places** and **`सहकायनि`** (missing reph):
  - Para 1, line 3: **`सहकायनि`** restored verbatim.
  - Para 1, line 5: **`आपण १४ दिवसांत १८ पाठ करू शकतात.`** restored verbatim.
  - Para 2, line 4: **`आजपासून १८ दिवसपर्यंत मला अमुक कामाकरीता`** restored verbatim.
- **Current Text in `d6.json` & runtime chunk:** Restored verbatim (`status: "preserved_verbatim"`), with editorial note **`E-D6-08`** documenting the printed typo for `१४` and missing reph on `सहकायनि`.

---

## 2. Owner Spot-Check & Sign-Off Checklist

### A. श्री दुर्गा सप्तशती (`d1.json`–`d6.json`)
- [ ] **Index & Omission:** Confirm `31` sections in original order (`कुलदेवतेची सेवा` → `पाठात्मक नवचंडी विधी` + approved unindexed `उत्सव` table); confirm missing `प्रस्तावना` remains omitted.
- [ ] **Resolve `U-02` (p. `5` / `७`):** Choose `(A) २×२×१`, `(B) unit`, or `(C) verbatim + note`.
- [ ] **Resolve `U-03` (p. `113` / `११५`):** Choose `(A) verbatim १८ + note` or `(B) approved १४ + note` (and confirm `सहकायनि` preference).
- [ ] **Sample Key Mantras / Bija Lines:**
  - [ ] `नवार्णव मंत्र` (`ॐ ऐं ह्रीं क्लीं चामुंडायै विच्चै`, `d1.json` & `d5.json`)
  - [ ] Ch 13 closing `।।क्ली ॐ ।।` (`d5.json`, p. `96` — printed without anusvara on `क्ली`)
  - [ ] `दुर्गाष्टोत्तर नामस्तोत्र`, `देव्याकवचम्`, `अर्गला`/`अर्घला`, `कीलक`, `रात्रीसुक्त`, `ऋग्वेदोक्त` & `तंत्रोक्त देवीसुक्त`, `प्राधानिक`/`वैकृतिक`/`मूर्तिरहस्य`, `देव्यापराध क्षमापनस्तोत्र`
- [ ] **Confirm Print Quirks Preserved Verbatim (spot-check editorial notes):**
  - [ ] Ch 2 dup `॥२९॥` / skipped `॥२८॥` (`d2.json`, pp. `40–41`)
  - [ ] Ch 7 dup `॥२१॥` / skipped `॥२२॥` (`d4.json`, p. `69`)
  - [ ] Ch 8 subtitle `रक्तबीज बध` (`d4.json`)
  - [ ] Ch 10 unnumbered `ऋषिरुवाच` after v. `५` (`d5.json`)
  - [ ] Ch 11 colophon `विरचितायो` (`d5.json`)
  - [ ] `उत्सव` table (`d6.json`, p. `114` — all 12 festivals)
- [ ] **Printed Chapter Sum:** Confirmed exact `700` across Ch `1–13`.
- [ ] **Sign-off:** `Durga D1–D6 Owner Approved: [ ] YES  [ ] NO`

### B. श्री मल्हारी सप्तशती (`m1.json`–`m5.json`)
- [ ] **Index & Additions:** Confirm `25` sections (`indexOrder 0–24`, incl. approved `प्रस्तावना` on pp. `4–5`).
- [ ] **Spot-check `U-01` (p. `17` / `१७`):** Confirm completed 3-line 47-varna `मल्हारी मार्तंडाचा मंत्रजप` (especially Shree-Dev `ह्र` `ह्रीं`/`ह्रूं`/`भ्ह्र्यूं` vs literal `ऱ्हीं`/`ऱ्हूं`/`भ्ऱ्ह्यूं`, if preferred).
- [ ] **Verify Soft-Focus / Shadowed Pages Spot-Check:**
  - [ ] `प्रस्तावना` (`m1.json`, pp. `4–5`)
  - [ ] `मल्हारी कवच` skipped `॥२३॥` (`m1.json`, p. `11`)
  - [ ] `मल्हारी हृदयस्तोत्र` Sanskrit forms (`m1.json`, pp. `14–15`: `क्राधभैरवं`, `समकं सपाकं`, `सप्रदशं`, `त्रियोर्गीच`)
  - [ ] `मल्हारी स्तोत्र शतक` (`m1.json`, pp. `18–26`, vv. `1–100`)
  - [ ] Ch 5 v. `४` faint first glyph `सर्व`/`गर्व` (`m2.json`, p. `41`, `E-M2-11`)
  - [ ] Ch 7 soft focus pp. `48–49` & missing `७` in colophon `।।।।` (`m3.json`)
  - [ ] Ch 13 `नमो` names (`m4.json`, pp. `76–77`)
  - [ ] `तळी भरणे` tight left margin (`m5.json`, p. `95`)
- [ ] **Confirm Printed Ovi Discrepancies Preserved Verbatim:**
  - [ ] Ch 4 printed `ओवी १४४` (arith `105+40=145`)
  - [ ] Ch 11 printed `ओवी ४३०` (arith `376+53=429`)
  - [ ] Ch 12 extra `नमो देवा` triad (`५०–५२`) & split `शिव उवाच:` (`१०३`)
  - [ ] Ch 14 printed `ओवी७००` (arith `621+80=701`) & colophon `।।२।।` (instead of `।।१४।।`)
  - [ ] `आरती` `दंडितदान व अवलीळा` (`m5.json`, p. `88`) & omitted `चैत्रपौर्णिमा` detail paragraph (pp. `92–93`)
- [ ] **Sign-off:** `Malhari M1–M5 Owner Approved: [ ] YES  [ ] NO`

---

## 3. Reconciled Size Budget (Authoritative Single Method)

Measured with Python `gzip.compress(..., compresslevel=9)` on minified UTF-8 runtime-assembled JSON (2 separate lazy chunks: sections + editorial notes + unresolved register, zero duplicate batch metadata):

| Granth | Assembled Raw (min) | Gzip `-9` | Sum of Batch Files (pretty / min) |
| --- | --- | --- | --- |
| **श्री दुर्गा सप्तशती** | `329,851` B | **`64,894` B** | `413,375` B / `336,491` B |
| **श्री मल्हारी सप्तशती** | `301,881` B | **`58,336` B** | `337,012` B / `307,430` B |
| **Combined (2 lazy chunks)** | **`631,732` B** | **`123,230` B** | `750,387` B / `643,921` B |

*Why earlier gzip numbers differed:* Summing 6 individually gzipped Durga batch files (`77,309` B pretty / `74,419` B min) vs gzipping one concatenated batch stream (`73,033` B / `69,576` B) vs gzipping the single deduplicated runtime chunk (`64,894` B). `123,230` B (`~120.3 KiB`) is the realistic offline PWA precache cost for both Granthas combined.

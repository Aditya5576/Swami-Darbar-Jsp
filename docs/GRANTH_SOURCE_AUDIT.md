# Granth Source Audit — Master Prompt 048

**Status:** Audit & preparation only (read-only milestone). Zero changes to `src/`, `public/`, `package.json`, `vite.config.ts`, or user storage.
**Scope:** Two owner-supplied scanned PDFs (`213` total PDF pages). Publication permission confirmed by owner. **Bhagwat** is deferred.
**Approved Omission:** Missing `प्रस्तावना` in **श्री दुर्गा सप्तशती** (printed pp. `३–४`) is owner-approved and must **not** be reconstructed or sourced from another edition.

---

## 1. Source PDF Relocation & Integrity Status (RESOLVED)

Both original scanned PDFs were relocated out of `public/assets/aistudio/` into `.aistudio/private-archive/granth-pdfs/` (gitignored via `.aistudio/` and `private-archive/`, excluded from `public/`, `dist/`, `dev-dist/`, and Workbox precache). Zero modifications were made to either file.

| Granth | New Private Archive Path | Exact Bytes | SHA-256 (Pre = Post) | Header | Pages | Status |
| --- | --- | --- | --- | --- | --- | --- |
| **श्री दुर्गा सप्तशती (मराठी)** | `.aistudio/private-archive/granth-pdfs/durga-saptashati-116p.pdf` | `30879022` | `e50f25ca23ae303d659fd33cd886dcfcccc570cab6d0a9ae43b6bd7f464baf8a` | `%PDF-1.7` | `116` | **MATCH=YES** |
| **श्री मल्हारी सप्तशती** | `.aistudio/private-archive/granth-pdfs/malhari-saptashati-97p.pdf` | `5915413` | `183bbb249794736023ad6d19c5228599df697bf641e11204ccb4288e5c5550c8` | `%PDF-1.7` | `97` | **MATCH=YES** |

- **Public/bundle exposure check:** `0` `.pdf` files remain in `public/`, `dist/`, or `dev-dist/`; `0` references exist in `src/`, `server.ts`, `index.html`, or `vite.config.ts`. Workbox `globIgnores` also retains `'**/assets/aistudio/*.pdf'`.
- **Workspace persistence limitation:** Confirmed in `docs/M05_RELEASE_AUDIT.md:36` that container rehydration previously cleared gitignored `.aistudio/private-archive/`. Therefore `.aistudio/private-archive/` is **ephemeral, not a permanent backup**. Keep owner-controlled external backups of both PDFs in case a future session restart clears them.

---

## 2. Granth 1 — श्री दुर्गा सप्तशती (मराठी)

### Source Verification & Edition Metadata
- **Accessibility:** Fully accessible; **116 / 116** pages visually verified.
- **Scan quality:** Crisp flat scans (`Scanned by CamScanner` bottom-right watermark). **0 duplicate pages, 0 blank pages, 100% readable.**
- **Title / Cover (PDF p. 1):** `॥ श्री स्वामी समर्थ ॥`, `श्री स्वामी समर्थ सेवा व आध्यात्मिक विकास मार्ग (दिंडोरी प्रणित)`, `॥ श्री सप्तशृंगी माता ॥`, `॥ श्री दुर्गा सप्तशती ॥ (मराठी)`.
- **Publisher (Back Cover, PDF p. 116):** `श्री स्वामी समर्थ प्रकाशन, श्री गुरुपीठ त्र्यंबकेश्वर, जि. नाशिक (महाराष्ट्र)`, `© सर्वाधिकार प्रकाशकाधीन`, `देणगी मूल्य रु. २०/-`, `swami_seva@rediffmail.com`, `www.dindoripranit.org`.
- **Attribution / Colophon:** `श्री अच्युत विरचितायां प्राकृत भावार्थ टीकायां` (Marathi/Prakrit verse rendering of Markandeya Purana, Savarnika Manvantara, Devi Mahatmya).
- **Language:** Marathi (`प्राकृत भावार्थ टीका`) with Sanskrit `विनियोग`, `ध्यान`, `मंत्र`, and colophons.

### Exact Printed अनुक्रमणिका (PDF p. 3, printed `(५)`)

> Printed index contains a **duplicate `११)`** — **19 rows** total ending at `१८)`.

| Printed No. | Printed Title | Printed Page | Audit Note |
| --- | --- | --- | --- |
| `१)` | प्रस्तावना | `३` | **MISSING — owner-approved omission** (omit from app index) |
| `२)` | कुलदेवतेची सेवा | `६` | Present |
| `३)` | श्री दुर्गासप्तशती (प्रार्थना) | `९` | Present |
| `४)` | अवतरणिका | `१२` | Present |
| `५)` | पाठविधी | `१३` | Present |
| `६)` | मंगलाचरण | `१४` | Present |
| `७)` | श्री दुर्गाष्टोत्तर नामस्तोत्र | `१६` | Present |
| `८)` | अथ देव्याकवचम् | `१९` | Present |
| `९)` | अथ अर्गला स्तोत्रम् | `२४` | Present (heading typo `अर्घलास्तोत्रम्`) |
| `१०)` | अथ कीलक स्तोत्रम् | `२७` | Present |
| `११)` | रात्रीसुक्त | `२८` | Present |
| `११)` | अथ् श्री दुर्गासप्तशती (अध्याय १ ते १३) | `३१` | **Duplicate `११)` in print** |
| `१२)` | ऋग्वेदोक्त देवीसुक्त | `९९` | Present |
| `१३)` | तंत्रोक्त देवीसुक्त | `१०१` | Present |
| `१४)` | प्राधानिक रहस्य | `१०४` | Present |
| `१५)` | वैकृतिक रहस्य | `१०७` | Present |
| `१६)` | मूर्ती रहस्य | `१११` | Present (heading: `मूर्तिरहस्य`) |
| `१७)` | देव्यापराध क्षमापन स्तोत्र | `११४` | Present |
| `१८)` | पाठात्मक नवचंडी विधी | `११५` | Present |

### Complete PDF ↔ Printed Page Mapping (`PDF = Printed − 2`, PDF pp. 3–114)

| PDF Page(s) | Printed Page(s) | Section / Chapter | Verse / Count & Notes |
| --- | --- | --- | --- |
| `1` | unnumbered | Front cover | — |
| `2` | unnumbered | महाराष्ट्रातील प्रमुख शक्तीपीठे | Photo collage; **caption typo**: top-right duplicates `॥ श्री तुळजाभवानी माता ॥` |
| `3` | `५` | अनुक्रमणिका | 19 rows, duplicate `११)` |
| `4–6` | `६–८` | कुलदेवतेची सेवा | Items 1–11, mantras अ–इ, हविर्द्रव्य, विडा साहित्य; print quirk `२ह२ह१` on PDF p. 5 |
| `7–9` | `९–११` | श्री दुर्गा सप्तशती (प्रार्थना) | Intro rules + `१) प्रार्थना` + `२) १ माळ श्री स्वामी समर्थ जप` |
| `10–11` | `१२–१३` | अवतरणिका | ओवी 1–11 |
| `11–12` | `१३–१४` | पाठविधी | वृत्त स्रग्धरा 1–5, शार्दूल विक्रीडित 6 |
| `12–13` | `१४–१५` | मंगलाचरण | शालिनी 1–4, इंद्रवज्रा unnumbered |
| `14–16` | `१६–१८` | श्री दुर्गाष्टोत्तर नामस्तोत्र | Verses 1–21 |
| `17–22` | `१९–२४` | देव्याकवचम् | Verses 1–56; typo `ब्रह्माक्रषि:` on PDF p. 17 |
| `22–24` | `२४–२६` | अर्गलास्तोत्रम् | Heading typo `अर्घलास्तोत्रम्`; verses 1–25 |
| `25–26` | `२७–२८` | अथ कीलकस्तोत्रम् | Verses 1–14 |
| `26–28` | `२८–३०` | रात्रीसुक्त | Verses 1–15 |
| `29–37` | `३१–३९` | अध्याय १ (`पहिला`) | `उवाच १४, अर्धश्लोक २४, श्लोक ६६, एकूण १०४` |
| `38–44` | `४०–४६` | अध्याय २ (`दुसरा`) | `उवाच १, श्लोक ६८, एकूण ६९, संपूर्ण १७३` (**typo:** `॥२९॥` printed twice across pp. 42–43; `॥२८॥` skipped) |
| `45–49` | `४७–५१` | अध्याय ३ (`तिसरा`) | `उवाच ३, श्लोक ४१, एकूण ४४, संपूर्ण २१७` |
| `50–55` | `५२–५७` | अध्याय ४ (`चौथा`) | `उवाच ५, अर्धश्लोक २, श्लोक ३५, एकूण ४२, संपूर्ण २५९` |
| `56–63` | `५८–६५` | अध्याय ५ (`पाचवा`) | `उवाच ९, त्रिपालान्मन्त्रा ६६, श्लोक ५४, एकूण १२९, संपूर्ण ३८८` |
| `64–66` | `६६–६८` | अध्याय ६ (`सहावा` — `धूम्रलोचन - वध`) | `उवाच ४, श्लोक २०, एकूण २४, संपूर्ण ४१२` |
| `67–69` | `६९–७१` | अध्याय ७ (`सातवा` — `चंड - मुंड वध`) | `उवाच २, श्लोक २५, एकूण २७, संपूर्ण ४३९` (**typo:** `॥२१॥` printed twice on p. 71; `॥२२॥` skipped) |
| `70–75` | `७२–७७` | अध्याय ८ (`आठवा` — `रक्तबीज वध`) | `उवाच १, अर्धश्लोक १, श्लोक ६१, एकूण ६३, संपूर्ण ५०२` |
| `76–79` | `७८–८१` | अध्याय ९ (`नववा` — `निशुंभ - वध`) | `उवाच २, श्लोक ३९, एकूण ४१, संपूर्ण ५४३` |
| `80–82` | `८२–८४` | अध्याय १० (`दहावा`) | `उवाच ४, अर्धश्लोक १, श्लोक २७, एकूण ३२, संपूर्ण ५७५` |
| `83–89` | `८५–९१` | अध्याय ११ (`अकरावा`) | `उवाच ४, अर्धश्लोक १, श्लोक ५०, एकूण ५५, संपूर्ण ६३०` |
| `90–93` | `९२–९५` | अध्याय १२ (`बारावा` — `देवीचरित्र - पाठमहात्म्य`) | `उवाच २, अर्धश्लोक २, श्लोक ३७, एकूण ४१, संपूर्ण ६७१` |
| `94–96` | `९६–९८` | अध्याय १३ (`तेरावा`) | `उवाच ६, अर्धश्लोक ११, श्लोक १२, एकूण २९, संपूर्ण ७००` + `१ माळ - नवार्णव मंत्र जप` (repeated final line before `॥क्लीं ॐ॥` in v. 29) |
| `97–98` | `९९–१००` | ऋग्वेदोक्त देवीसुक्त | Verses 1–8 |
| `99–101` | `१०१–१०३` | तंत्रोक्त देवीसुक्त | Verses 1–74 |
| `102–104` | `१०४–१०६` | प्राधानिक रहस्य | Verses 1–32 |
| `105–108` | `१०७–११०` | वैकृतिक रहस्य | Verses 1–39; minor ink specks on PDF p. 107 |
| `109–111` | `१११–११३` | मूर्तिरहस्य (`मूर्ती रहस्य`) | Verses 1–26 |
| `112` | `११४` | देव्यापराध क्षमापनस्तोत्र | Verses 1–8 |
| `113` | `११५` | पाठात्मक नवचंडी विधी | Prose; `१४` has slight ink blot faintly resembling `१८` in 2 places |
| `114` | `११६` | श्री स्वामी समर्थ सेवा केंद्रात साजरे होणारे उत्सव | **Unindexed** 12-festival table |
| `115` | unnumbered | Inside back cover | Portrait + Ramchandra & Krishna horoscopes |
| `116` | unnumbered | Back cover | Publisher & pricing details |

### Missing Pages & Print Quirks
- Printed pp. `१–२` (inner front) & `३–४` (`प्रस्तावना`, **owner-approved omission**).
- Print quirks flagged for owner policy: `२ह२ह१` (PDF p. 5, pit dimension `2×2×1`?), `ब्रह्माक्रषि:` (PDF p. 17), `अर्घलास्तोत्रम्` (PDF p. 22), Ch 2 duplicate `॥२९॥` / skipped `॥२८॥`, Ch 7 duplicate `॥२१॥` / skipped `॥२२॥`, Ch 13 v. 29 repeated final line, `१४`/`१८` ink blot on PDF p. 113, duplicate `११)` in index, duplicate Tuljabhavani caption (PDF p. 2).

---

## 3. Granth 2 — श्री मल्हारी सप्तशती

### Source Verification & Edition Metadata
- **Accessibility:** Fully accessible; **97 / 97** pages visually verified.
- **Scan quality:** Smartphone camera photos (curved inner margins, occasional light shadows and fingertip on outer margin edges). **0 duplicate pages, 0 blank pages.** Text remains readable throughout; slight left-gutter tightness on PDF p. 95 (still legible).
- **Title / Cover (PDF p. 1):** `।। श्री स्वामी समर्थ ।।`, `श्री स्वामी समर्थ सेवा व आध्यात्मिक विकास मार्ग (दिंडोरी प्रणित)`, `श्री मल्हारी सप्तशती (सेवा कुलदेवताची)`, `प. पू. गुरुमाऊली विरचीत प्राकृत भावार्थ टिका`.
- **Title Page (PDF p. 2):** `गुरुमाऊली प. पू. आण्णासाहेब मोरे`, `अखिल भारतीय श्री स्वामी समर्थ गुरुपीठ, श्रीक्षेत्र त्र्यंबकेश्वर, जि. नाशिक`.
- **Back cover:** Not scanned (PDF p. 97 is inside back cover portraits: `श्री स्वामी समर्थ`, `सद्गुरु प.पू. मोरेदादा`, `गुरुमाऊली प.पू. आण्णासाहेब मोरे`).
- **Language:** Marathi (`प्राकृत भावार्थ टीका` — Gurumauli P. P. Annasaheb More) with Sanskrit `ध्यान`, `विनियोग`, `मल्हारी हृदय स्तोत्र`, and `मल्हारी मार्तंडाचा मंत्रजप`.

### Exact Printed अनुक्रमणिका (PDF p. 3, printed `(३)`)

| Printed No. | Printed Title | Printed Page | Audit Note |
| --- | --- | --- | --- |
| `१)` | श्री स्वामी स्तवन | `६` | Present |
| `२)` | मल्हारी कवच | `९` | Present |
| `३)` | मल्हारी हृदयस्तोत्र | `१४` | Present |
| `४)` | मल्हारी अष्टक | `१६` | Present |
| `५)` | मल्हारी मार्तंडाचा मंत्रजप | `१७` | **HIGH-RISK 47-varna mantra** |
| `६)` | मल्हारी स्तोत्र शतक | `१८` | Present |
| `७)` | मल्हारी सप्तशती अध्याय १ ते १४ | `२७ ते ८६` | Present |
| `८)` | क्षमा प्रार्थना स्तोत्र | `८७` | Present |
| `९)` | खंडेरायाची आरती | `८८` | Present |
| `१०)` | खंडेरायाची माहिती | `८९` | Present |
| `११)` | विशेष प्रसंगी करावयाची प्रार्थना (तळी भरणे) | `९५` | Present |

*(Unindexed section **present** in scan: `प्रस्तावना` on PDF pp. `4–5`, printed `(४)–(५)`, signed by `गुरुमाऊली प.पू. आण्णासाहेब मोरे`.)*

### Complete PDF ↔ Printed Page Mapping (`PDF = Printed`, exact 1:1 for pp. 3–96)

| PDF Page(s) | Printed Page(s) | Section / Chapter | Verse / ओवी Count & Notes |
| --- | --- | --- | --- |
| `1` | unnumbered | Front cover | — |
| `2` | unnumbered | Title page | — |
| `3` | `३` | अनुक्रमणिका | 11 items |
| `4–5` | `४–५` | प्रस्तावना | **Unindexed**; soft focus on edges |
| `6–8` | `६–८` | श्री स्वामी स्तवन | Opening prose, Sanskrit shlokas + Marathi prayer |
| `9–13` | `९–१३` | श्रीमल्हारीकवच | Verses 1–46; **printed `॥२३॥` skipped** on p. 11 |
| `14–15` | `१४–१५` | श्री मल्हारी हृदय स्तोत्र | Dense Sanskrit conjuncts; print quirks `क्राधभैरवं` (p. 14), `समकं सपाकं` / `सप्रदशं` / `त्रियोर्गीच` (p. 15) |
| `16–17` | `१६–१७` | मल्हारी अष्टक | Verses 1–8 |
| `17` | `१७` | मल्हारी मार्तंडाचा मंत्रजप | **HIGH-RISK 47-varna Mantra** — conjuncts (`न्ह्रीं`/`ज्ह्रीं` & `भ्ह्यूं` vs `भ्ह्र्यूं` etc.) **MUST be owner-verified at high zoom** |
| `18–26` | `१८–२६` | श्री मल्हारी स्तोत्र शतक | Verses 1–100 (author `भक्त ज्ञानेश्वर`); gutter shadows pp. 21–24 |
| `27–31` | `२७–३१` | अध्याय १ (`पहिला`) | `अथ ध्यानम्` + v. 1–45; printed `ओवी ४५` |
| `31–35` | `३१–३५` | अध्याय २ (`दुसरा`) | v. 1–42; printed `ओवी ८७` |
| `35–37` | `३५–३७` | अध्याय ३ (`तिसरा`) | v. 1–18; printed `ओवी १०५` |
| `37–40` | `३७–४०` | अध्याय ४ (`चौथा`) | v. 1–40; printed `ओवी १४४` (**arith `105+40=145`**) |
| `41–44` | `४१–४४` | अध्याय ५ (`पाचवा`) | v. 1–36; printed `ओवी १८०` |
| `44–47` | `४४–४७` | अध्याय ६ (`सहावा`) | v. 1–33; printed `ओवी २१३` |
| `47–50` | `४७–५०` | अध्याय ७ (`सातवा`) | v. 1–36; printed `ओवी २४९`; **colophon prints `।।।।` (missing `७`)**; soft focus pp. 48–49 |
| `50–55` | `५०–५५` | अध्याय ८ (`आठवा`) | v. 1–57; printed `ओवी ३०६` |
| `56–59` | `५६–५९` | अध्याय ९ (`नववा`) | v. 1–37; printed `ओवी ३४३` |
| `59–62` | `५९–६२` | अध्याय १० (`दहावा`) | v. 1–33; printed `ओवी ३७६` |
| `62–67` | `६२–६७` | अध्याय ११ (`अकरावा`) | v. 1–53; printed `ओवी ४३०` (**arith `376+53=429`**) |
| `67–73` | `६७–७३` | अध्याय १२ (`बारावा`) | v. 1–121; printed `ओवी ५५१` (extra `नमो देवा` triad pp. 69, split speaker line v. 103–104 p. 71) |
| `73–79` | `७३–७९` | अध्याय १३ (`तेरावा`) | v. 1–70; printed `ओवी ६२१`; slight softness pp. 75–76 |
| `79–86` | `७९–८६` | अध्याय १४ (`चौदावा`) | v. 1–80; printed `ओवी ७००` (**arith `621+80=701`**); **colophon prints `।।२।।` instead of `।।१४।।`** |
| `87` | `८७` | `॥ क्षमाप्रार्थना ॥` | Jaighosh header + v. 1–9 |
| `88` | `८८` | आरती खंडेरायाची | `पंचानन हयवाहन...`; spacing quirk `दंडितदान व` (`दंडितदानव`) |
| `89–94` | `८९–९४` | संपूर्ण भारताचे कुलदैवत-खंडोबा महाराज | Indexed as `खंडेरायाची माहिती`; 9 temples; states 8 yatras, lists 7 headings (`१` counts 2 Somvati), details 6 (`चैत्रपौर्णिमा` omitted in detail list) |
| `95–96` | `९५–९६` | विशेष प्रसंगी करावयाची प्रार्थना (तळी भरणे) | Slight left-gutter tightness on p. 95 (legible) |
| `97` | unnumbered | Inside back cover | Portraits (`स्वामी समर्थ`, `मोरेदादा`, `आण्णासाहेब मोरे`) |

### Soft-Focus / Extra Proofreading Pages
PDF pp. `4, 5, 21–24` (gutter shadows), `48–49`, `75–76`, `95` (tight left margin).

---

## 4. Proposed Zero-Cost Transcription Batches & QA Strategy

**Method:** Direct multimodal reading of original scan pages → structured Unicode Devanagari JSON/TS chunks → line-by-line proofreading against page images → automated structural check (verse counts, speaker lines, colophons, zero empty strings, zero Latin leakage) → **mandatory owner sign-off** on flagged mantras & print quirks. Zero paid APIs or external OCR services.

### श्री दुर्गा सप्तशती — 6 Batches (PDF pp. 4–114)
1. **D1 (PDF pp. 4–22, 19 pp):** `कुलदेवतेची सेवा`, `प्रार्थना`, `अवतरणिका`, `पाठविधी`, `मंगलाचरण`, `दुर्गाष्टोत्तर नामस्तोत्र`, `देव्याकवचम्`
2. **D2 (PDF pp. 22–44, 23 pp):** `अर्गलास्तोत्रम्`, `कीलकस्तोत्रम्`, `रात्रीसुक्त`, Ch 1–2
3. **D3 (PDF pp. 45–63, 19 pp):** Ch 3–5
4. **D4 (PDF pp. 64–79, 16 pp):** Ch 6–9
5. **D5 (PDF pp. 80–96, 17 pp):** Ch 10–13 + नवार्णव मंत्र जप
6. **D6 (PDF pp. 97–114, 18 pp):** `ऋग्वेदोक्त देवीसुक्त`, `तंत्रोक्त देवीसुक्त`, `प्राधानिक`, `वैकृतिक`, `मूर्तिरहस्य`, `देव्यापराध क्षमापनस्तोत्र`, `पाठात्मक नवचंडी विधी` (+ optional `उत्सव` table)

### श्री मल्हारी सप्तशती — 5 Batches (PDF pp. 4–96)
1. **M1 (PDF pp. 4–26, 23 pp):** optional `प्रस्तावना`, `स्वामी स्तवन`, `मल्हारी कवच`, `मल्हारी हृदयस्तोत्र`, `मल्हारी अष्टक`, **`मल्हारी मार्तंड मंत्रजप` (owner-verified)**, `मल्हारी स्तोत्र शतक`
2. **M2 (PDF pp. 27–44, 18 pp):** `अथ ध्यानम्` + Ch 1–5
3. **M3 (PDF pp. 44–62, 19 pp):** Ch 6–10
4. **M4 (PDF pp. 62–79, 18 pp):** Ch 11–13
5. **M5 (PDF pp. 79–96, 18 pp):** Ch 14, `क्षमाप्रार्थना`, `आरती`, `खंडेरायाची माहिती`, `तळी भरणे`

**Accuracy gates per batch:**
- Every printed Devanagari numeral, danda (`।` / `॥`), anusvara, visarga, halant, and nukta/avagraha checked verbatim against the scan.
- High-risk Sanskrit conjuncts (`क्र`, `ह्र`, `ज्ह`, `भ्ह`, `क्ष`, `ज्ञ`, `त्र`, `द्म`, `द्ध`, `र्`, `्य`) double-checked page-by-page.
- Explicit mismatch report for any printed typo before committing text (never silently alter sacred wording).

---

## 5. Estimated App Size Impact & Offline Considerations

### Existing Repo Baseline (Measured)
- `src/data/saramrutData.json`: **`279K`** raw (prior prod chunk ~`276.55 kB` raw / **`54.42 kB` gzip**)
- `src/components/SaramrutView.tsx`: **`59K`**
- `src/components/DevotionalDocumentReader.tsx`: **`30K`**
- `src/data/saramrut.ts`: **`2.0K`**

### Projected Size Impact (Text Only — Zero Scanned PDFs Shipped)
| Asset | Est. Raw Size | Est. Gzip Size | Initial Startup Load |
| --- | --- | --- | --- |
| **श्री दुर्गा सप्तशती** (lazy chunk) | `~350–450 kB` | `~65–85 kB` | **`0 kB`** (lazy-loaded on open) |
| **श्री मल्हारी सप्तशती** (lazy chunk) | `~300–400 kB` | `~55–75 kB` | **`0 kB`** (lazy-loaded on open) |
| **Total added (both Granthas)** | `~650–850 kB` | **`~120–160 kB`** | **`0 kB`** |

- Reuse existing **`SaramrutView` / `DevotionalDocumentReader` / `stotraPrefsStorage`** patterns (font size, theme, bookmarks, reading progress, index jump) with **zero new dependencies**.
- Separate dynamic `import()` chunk per Granth so opening **सारामृत** does not parse Durga/Malhari text, and vice versa.
- Offline option A (recommended for a devotional PWA): Workbox precache the two lazy text chunks (`~+120–160 KiB` gzip total, keeping precache well under the current baseline budget).
- Offline option B: Runtime `CacheFirst` on first open (lighter install, requires one online open per Granth).

---

## 6. Approved Owner Decisions & Remaining Blockers (Master Prompt 049)

### Approved Decisions (Locked)
- **Navigation branding:** Marathi **`ग्रंथसंग्रह`** / English **`Granth Sangrah`**.
- **Included Granthas:** **श्री दुर्गा सप्तशती** and **श्री मल्हारी सप्तशती**.
- **Existing Saramrut preservation:** Preserve all **श्री स्वामी चरित्र सारामृत** functionality, content, and saved user progress unchanged.
- **Unindexed sections:** **Include** Malhari `प्रस्तावना` (PDF pp. 4–5); **include** Durga `उत्सव` table (PDF p. 114).
- **Approved omission:** **Omit** unavailable Durga `प्रस्तावना` (printed pp. `३–४`) — never reconstruct or substitute.
- **Text fidelity & print quirks:** Preserve **original printed wording, spelling, verse numbering, and sequence** (including documented printing inconsistencies). Use **subtle, clearly separated editorial notes** where helpful. **Never silently normalize, correct, or reconstruct sacred text.**
- **Offline caching:** **Precache both verified digital Granthas** for offline reading after successful cache preparation, loaded via separate lazy chunks without increasing initial JavaScript execution.
- **Deferred:** **Bhagwat** remains deferred.
- **Source PDFs:** Relocated out of `public/assets/aistudio/` to `.aistudio/private-archive/granth-pdfs/` (see §1).

### Remaining Blocker
- **Malhari 47-varna mantra (`मल्हारी मार्तंडाचा मंत्रजप`, PDF p. 17):** Explicitly **pending high-zoom owner text verification** (tracked in `docs/GRANTH_TRANSCRIPTION_PROGRESS.md`). Does **not** block unrelated readable transcription batches.
- **External backup reminder:** Re-upload/supply originals if container rehydration clears `.aistudio/private-archive/granth-pdfs/`.

> **Persistent Transcription Progress Record:** `docs/GRANTH_TRANSCRIPTION_PROGRESS.md`

# Granth Transcription JSON Schema (Reusable — Durga & Malhari)

Lightweight, zero-dependency, source-faithful Unicode Devanagari batch schema designed for:
- Exact PDF ↔ printed page traceability
- Preserving original printed wording, spelling, verse numbering, and inconsistencies verbatim
- Separating editorial notes & unresolved tokens from sacred devotional text
- Seamless assembly into separate lazy-loaded `src/data/granth/*.json` chunks in a future approved UI milestone

## Top-Level Batch Object
- `schemaVersion`: `"1.0"`
- `granthId`: `"durga_saptashati"` | `"malhari_saptashati"`
- `batchId`: `"D1"`..`"D6"` | `"M1"`..`"M5"`
- `sourcePdf`: `{ path, sha256, bytes, totalPdfPages }`
- `pageRange`: `{ pdfStart, pdfEnd, printedStart, printedEnd, pageCount }`
- `status`: `{ transcription: "complete" | "partial", proofreading: "ai_proofread" | "pending", ownerVerification: "pending" | "verified" }`
- `boundaryNotes`: string[] — exact handoff notes where a PDF page starts a section owned by the next batch (prevents duplication or loss)
- `editorialNotes`: `{ id, pdfPage, printedPage, sectionId, ref, note }[]` — subtle, clearly separated notes on printed quirks/typos (never inline inside sacred text)
- `unresolvedItems`: `{ id, pdfPage, printedPage, sectionId, printedGlyphs, reason, status: "pending_owner_verification" | "resolved" }[]`
- `sections`: Section[]

## Section Object
- `id`: stable slug (e.g. `"ds_kuldevatechi_seva"`)
- `indexOrder`: integer matching Granth reading order (`0` for unindexed frontmatter if included)
- `printedIndexNo`: printed `अनुक्रमणिका` numeral string (or `null` if unindexed)
- `titleMr`: exact Devanagari title from source
- `titleEn`: short English label for UI navigation only (never translates sacred text)
- `pdfPages`: `[start, end]`
- `printedPages`: `[start, end]` (Devanagari numerals noted in `printedRangeLabel`)
- `printedRangeLabel`: e.g. `"६–८"`
- `status`: `{ transcription, proofreading, ownerVerification }`
- `blocks`: Block[]

## Block Types (`t`)
- `h`: heading / subheading / salutation (`{ t: "h", p: pdfPage, x: string }`)
- `sp`: speaker / meter line (`{ t: "sp", p: pdfPage, x: string }`)
- `p`: prose paragraph (`{ t: "p", p: pdfPage, x: string, u?: "U-xx", n?: "E-xx" }`)
- `li`: numbered or bulleted instruction item (`{ t: "li", p: pdfPage, k: string, x: string, u?: "U-xx", n?: "E-xx" }`)
- `v`: verse / shloka / ovi / mantra (`{ t: "v", p: pdfPage, no: string | null, l: string[], n?: "E-xx" }`)
- `c`: colophon / closing dedication (`{ t: "c", p: pdfPage, x: string, n?: "E-xx" }`)

Single-letter keys (`t`, `p`, `x`, `k`, `no`, `l`, `u`, `n`) keep raw and gzipped bundle sizes minimal for offline PWA precaching while preserving 100% page-level traceability.

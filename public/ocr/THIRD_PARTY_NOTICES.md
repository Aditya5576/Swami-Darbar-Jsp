# OCR Third-Party Notices (`public/ocr/`)

The six OCR runtime and language-data files bundled in this directory are **unmodified third-party files** and are **not** licensed under the repository root MIT License. They remain governed by their respective upstream licenses.

The full, unmodified text of the **Apache License, Version 2.0 (January 2004)** — copied verbatim from `node_modules/tesseract.js-core/LICENSE` — is provided in [`LICENSE-APACHE-2.0.txt`](./LICENSE-APACHE-2.0.txt).

---

## 1. Bundled Files & Verified Provenance

All six files match their installed `node_modules/` source files byte-for-byte. No modifications have been made to any of these files.

| File | SHA-256 | Installed Package | Upstream Source | License |
| --- | --- | --- | --- | --- |
| `worker.min.js` | `576b7df7e3393e137e51849357c9adb53fe7ac1bb69bfa06cf3d61520f182c6d` | `tesseract.js@7.0.0` (`dist/worker.min.js`) | `https://github.com/naptha/tesseract.js` | **Apache-2.0** (full text in `LICENSE-APACHE-2.0.txt`; source `node_modules/tesseract.js/LICENSE.md`) |
| `core/tesseract-core-lstm.wasm.js` | `eef5f8b2f8e20e150680b20adaec4a60babafee3adbe8a94583c81fee46e8680` | `tesseract.js-core@7.0.0` (author: `antimatter15`) | `https://github.com/naptha/tesseract.js-core` | **Apache-2.0** (full text in `LICENSE-APACHE-2.0.txt`; source `node_modules/tesseract.js-core/LICENSE`) |
| `core/tesseract-core-relaxedsimd-lstm.wasm.js` | `861a536cf9ef8e63cb644d57bab39c388f37f7d6b6f60024b741c5f6b39a59b3` | `tesseract.js-core@7.0.0` (author: `antimatter15`) | `https://github.com/naptha/tesseract.js-core` | **Apache-2.0** (full text in `LICENSE-APACHE-2.0.txt`; source `node_modules/tesseract.js-core/LICENSE`) |
| `core/tesseract-core-simd-lstm.wasm.js` | `c58b46a4c796c0b8afccf77591d5b875b6896b45d402bbce8caa6f5362447b38` | `tesseract.js-core@7.0.0` (author: `antimatter15`) | `https://github.com/naptha/tesseract.js-core` | **Apache-2.0** (full text in `LICENSE-APACHE-2.0.txt`; source `node_modules/tesseract.js-core/LICENSE`) |
| `lang/eng.traineddata.gz` | `45b4cb346724ac1774f1c36f42f182b887bcdb28ebe63e6fff90ac41f3fcff91` | `@tesseract.js-data/eng@1.0.0` (`4.0.0_best_int/eng.traineddata.gz`, author: `Balearica <admin@scribeocr.com>`) | Underlying model: `https://github.com/naptha/tessdata` (integerized from `https://github.com/tesseract-ocr/tessdata_best`) | **Underlying model: Apache-2.0** (`LICENSE-APACHE-2.0.txt`)<br>**npm wrapper `package.json`: declares `MIT`** (see Section 2) |
| `lang/mar.traineddata.gz` | `e4c20d649ab646e1d46da35f45d357eea25b7f28af4b0a7af3e205abaf6be788` | `@tesseract.js-data/mar@1.0.0` (`4.0.0_best_int/mar.traineddata.gz`, author: `Balearica <admin@scribeocr.com>`) | Underlying model: `https://github.com/naptha/tessdata` (integerized from `https://github.com/tesseract-ocr/tessdata_best`) | **Underlying model: Apache-2.0** (`LICENSE-APACHE-2.0.txt`)<br>**npm wrapper `package.json`: declares `MIT`** (see Section 2) |

---

## 2. Wrapper vs. Underlying Traineddata Model Licensing

- The **npm packaging wrappers** (`@tesseract.js-data/eng@1.0.0` and `@tesseract.js-data/mar@1.0.0`, author `Balearica <admin@scribeocr.com>`) declare `"license": "MIT"` in their `package.json` metadata and point to `https://github.com/naptha/tessdata.git`. However, **neither installed npm package ships a standalone `LICENSE` or `NOTICE` text file** (only `README.md`).
- The **underlying `4.0.0_best_int` traineddata models** (`eng.traineddata.gz`, `mar.traineddata.gz`) are integerized Tesseract 4.0.0 LSTM models mirrored at **`naptha/tessdata`** from **`tesseract-ocr/tessdata_best`**, both licensed under **Apache-2.0** (upstream reference: `https://github.com/tesseract-ocr/tessdata_best/blob/main/LICENSE`).
- Because the npm wrapper packages omit their own standalone MIT license text file, **no fabricated MIT license text is reproduced here**; the authoritative Apache-2.0 license text governing the worker, core WASM files, and underlying traineddata models is supplied verbatim in `LICENSE-APACHE-2.0.txt`.

## 3. NOTICE File & Remaining Verification Notes

- No separate `NOTICE` file was present in the installed `tesseract.js@7.0.0`, `tesseract.js-core@7.0.0`, `@tesseract.js-data/eng@1.0.0`, or `@tesseract.js-data/mar@1.0.0` packages.
- If the npm wrapper publisher (`@tesseract.js-data`) later adds an explicit `LICENSE` or `NOTICE` file to clarify any wrapper-specific copyright notice, include it here during dependency updates.
- These notice files live under `public/ocr/` so they are copied into `dist/ocr/` with distributable builds while remaining excluded from Workbox offline precaching (`**/ocr/**` in `vite.config.ts`).

## Summary

<!-- Describe what changed and why. Link any related issue if applicable. -->

## Type of Change

- [ ] Bug fix
- [ ] Enhancement / UI / accessibility improvement
- [ ] Offline / performance / storage reliability
- [ ] Documentation / repository governance
- [ ] Protected asset or content update *(requires explicit owner approval)*

## Testing & Verification Evidence

<!-- List the exact commands and manual checks actually run. Do not claim untested environments. -->

- [ ] `npm run lint` (`tsc --noEmit`)
- [ ] `npm run test` *(if application logic changed)*
- [ ] `npm run build` *(if build, assets, or service worker changed)*
- [ ] Mobile / small-screen layout checked *(state viewport/device or mark N/A)*
- [ ] Offline / PWA behavior checked *(state how or mark N/A)*

## Regression & Safety Review

- **Potential regression risks:** <!-- Note any affected flows, storage keys, or caching paths, or write "None identified". -->
- **Rollback / revert impact:** <!-- Briefly note if changes affect persisted localStorage/IndexedDB formats or precached assets. -->

## Privacy, Licensing & Protected-Asset Compliance

- [ ] No API keys, `.env` values, secrets, private archives, donation screenshots, donor data, or personal backup files are included.
- [ ] All modified/added files use valid UTF-8 encoding (no invalid bytes or split surrogates).
- [ ] Any new code or original asset is authored by me or properly licensed, and third-party license/attribution notices are preserved (see `ASSET-LICENSES.md`).
- [ ] I did **not** modify protected calendar data, sacred texts/Granth, Darbar branding, portraits, audio, donation QR/UPI settings, or unmodified `public/ocr/` binaries without explicit owner approval.
- [ ] I did **not** alter `package.json` version or `src/data/releaseNotes.ts` `releaseId` unless explicitly authorized for a release.

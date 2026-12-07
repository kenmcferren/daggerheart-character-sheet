# Series 24 (archived)

## Series 24: Short wording for SRD consumables
Status: done and archived 2026-12-07; owner approved the wording as drafted.
Page 2 prints condensed `short` text for the 120 SRD consumables; the gear dialog and wiki keep the SRD wording.
1. [x] Wording: `scripts/srd-convert/short-heritage/consumables.json`, applied by `applyConsumableShort` in `build-core-pack.mjs` (2773 words down to 1965). Saved characters pick it up without re-saving gear.
2. [x] Tests: 3 `[s24]` in `tests/short-text.test.ts` (length, same numbers and dice, same game terms).
3. [x] Owner wording review, approved 2026-12-07: `TestArtifacts/short-review/consumables.md` (rebuild with `node scripts/short-report.mjs`).
Out of scope: Western Dynamite (frame pool item, not one of the 120) still prints in full.

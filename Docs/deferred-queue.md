# Deferred / Placeholder Queue

Add a row whenever something ships as a placeholder. Move to Done with the final path when the real thing lands.

## Open
| What | Where used | Current placeholder | Format notes |
|------|------------|---------------------|--------------|
| Real primary-book packs | Loader, UI | Core pack done: `packs/core/srd-core.json` (SRD). Second book (campaign frames) pending, step 3 | Series 2 step 3; keep sample packs as loader fixtures |
| Rest rules as pack data | PDF page 2 (`src/pdf/restRules.ts`) | Hard-coded verbatim SRD p.52 text in a TS constant, each downtime bullet tagged with a move id | Move into `srd-core` as a `rules` entry and load from the pack |
| Trait descriptions, example Experiences | Traits step, Experiences step | Not shown (trait names only; two free-text Experience boxes) | Text lives in `Daggerheart SRD Files/Traits.md` and `Experiences.md`; add behind a details expander |

| Hubborne rest tokens | Sheet, Tracker | Text only | Tokens depend on player count and are spent right away; left as text (Series 26) |
| Starheart class effects printed as text only | Sheet, level-up | Cataloger log, Solarian mode and conjurations are in the Tracker only, not on the printed sheet; Witchwarper "Spell cards only" is not applied to a multiclass domain; card word swaps follow the main class only | Experience grants would need a feature field like `experienceGrant` read by `sheetView` |
| Consumables as loot/roll tables or print lists | Nothing yet | Inventory picker is done (Equipment step, `consumables` op); each item carries its roll number (`number`) within its type for future classes/roll tables | Roll-table use waits on the classes that need it |
| App icon artwork | Favicon, manifest icons, home-screen icon (`public/favicon.svg`, `public/icon-*.png`, `public/apple-touch-icon.png`) | Claude-drawn dagger-through-heart on the accent purple (`scripts/app-icons/icon.svg`), replacing the Vite template logo (Series 17 step 5) | Owner may swap the art: edit `icon.svg` (512 viewBox, keep the two placeholders) and rerun `node scripts/app-icons/make-app-icons.mjs` |

## Done
| What | Final path | Date |
|------|------------|------|
| Starfinder community rules questions | Owner rulings 2026-12-07 (Series 26) in the `_note` of `scripts/srd-convert/starfinder/communities.json`; "refuel"/"refit" are defined by the ship rules | 2026-12-07 |
| Solarian mode and conjurations, Asanan Learner, Cataloger log | Feature field `playTrackers`, shown in the Tracker tab (Series 26) | 2026-12-07 |
| Electronic Phenomenal Effect (6-card loadout) | Feature field `loadoutMax`, `SheetView.loadoutMax`, read by the Tracker (Series 26) | 2026-12-07 |
| Tracker tab | `src/ui/Tracker.tsx` (play tracker, engine `src/engine/play.ts` + `playState.ts`), Series 21 step 3; the `ComingSoon.tsx` placeholder is removed | 2026-12-04 |
| Wiki tab | `src/ui/Wiki.tsx` (rules wiki, data `src/wiki/wiki.json` from `scripts/wiki/build-wiki.mjs`), Series 19 step 3 | 2026-12-03 |
| Starheart class items and questions | Written 2026-11-08: two class items per class (one evocative, one open to description, no mechanical effect) and three background questions and three connections each, in `scripts/srd-convert/starfinder/classes.json` |
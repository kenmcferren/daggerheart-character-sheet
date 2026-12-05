# Start Here

Read this first every session. Keep it under 30 lines: finished items go to `Docs/archive/`, open ones to `long-term-to-do.md`, standing facts to `CLAUDE.md`.

## Project
Daggerheart guided character creation/level-up website, now an installable web app (Characters / Create / Tracker / Wiki tabs). Output: printable PDF. Local saves. Source-pack architecture. Details: `Docs/plan.md`. Live: https://kenmcferren.github.io/daggerheart-character-sheet/ (push to `main` redeploys).

## Where things stand (2026-12-04)
- Series 1-5, 7-10, 12-18 done and archived (`Docs/archive/`; old step-by-step notes in `Docs/archive/start-here-history.md`). Series 6 is open but on the back burner. Working tree committed and live (`d4dac7a`).
- Series 17 (app frame) archived 2026-12-03 (`Docs/archive/series-17.md`); its `[s17]` tests are set to skip. Hash routes in `src/ui/routes.ts` + `src/ui/nav.ts`, frame in `src/ui/Frame.tsx`, offline worker in `vite.config.ts`, app icons from `node scripts/app-icons/make-app-icons.mjs`. Test the built app offline with launch config `built` (`vite preview`).
- Series 18 (save library) archived 2026-12-03 (`Docs/archive/series-18.md`); its `[s18]` tests are set to skip. Save format in `Docs/save-format.md`: one `lineage:<id>` record per character (gear, archived), library export/import in `src/engine/libraryFile.ts`.
- Series 19 (rules wiki) archived 2026-12-04 (`Docs/archive/series-19.md`); its `[s19]` tests are set to skip. Its live check was not reported (in long-term "Live checks never done").
- Ship data: `scripts/srd-convert/starfinder/ships.json` (hand-edit; never rerun `make-ships-json.mjs --force`), then `node scripts/srd-convert/starfinder/mark-ship-cards.mjs` and `node scripts/srd-convert/build-starfinder-pack.mjs`.
- Wiki data: `node scripts/wiki/build-wiki.mjs` writes `src/wiki/wiki.json` (SRD Markdown + live Starheart pack + ship prose from `v-final.md`) and `src/wiki/links.json` (app names and game terms to wiki places; terms in `scripts/wiki/terms.json`). Rerun after SRD or pack edits; the `[s19]` wiki-data test fails while it is stale. The standalone `rules-reference.html` is retired.

## Very next action
- Series 21 (play tracker) in `Docs/plan.md`: steps 1-5 done (layout C plus References; engine `src/engine/play.ts` + `playState.ts`, format in `Docs/save-format.md`; character and ship trackers in `src/ui/Tracker.tsx`; "Track at the table" buttons and wiki links; finished level 1 characters open on the character page); next is step 6 (tests, owner live check, needs commit and push).
- Series 20 (consumables in the gear dialog) steps 1-4 done, committed and pushed: `Docs/plan.md`. Next: the owner live check.
- Interjection 2026-12-04 (committed and pushed): gear picker sections start collapsed with what is picked shown in the header; section titles left-aligned app-wide; floating gear filter box (`GearSearch` in `src/ui/steps.tsx`). Checked in the dev preview at desktop and phone size; owner live check pending.
- Still open from Series 17's live check: install and airplane-mode use on a real device (long-term "Live checks never done").

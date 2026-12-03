# Start Here

Read this first every session. Keep it under 30 lines: finished items go to `Docs/archive/`, open ones to `long-term-to-do.md`, standing facts to `CLAUDE.md`.

## Project
Daggerheart guided character creation/level-up website, now an installable web app (Characters / Create / Tracker / Wiki tabs). Output: printable PDF. Local saves. Source-pack architecture. Details: `Docs/plan.md`. Live: https://kenmcferren.github.io/daggerheart-character-sheet/ (push to `main` redeploys).

## Where things stand (2026-12-03)
- Series 1-5, 7-10, 12-18 done and archived (`Docs/archive/`; old step-by-step notes in `Docs/archive/start-here-history.md`). Series 6 is open but on the back burner. Working tree committed and live (`d4dac7a`).
- Series 17 (app frame) archived 2026-12-03 (`Docs/archive/series-17.md`); its `[s17]` tests are set to skip. Hash routes in `src/ui/routes.ts` + `src/ui/nav.ts`, frame in `src/ui/Frame.tsx`, offline worker in `vite.config.ts`, app icons from `node scripts/app-icons/make-app-icons.mjs`. Test the built app offline with launch config `built` (`vite preview`).
- Series 18 (save library) archived 2026-12-03 (`Docs/archive/series-18.md`); its `[s18]` tests are set to skip. Save format in `Docs/save-format.md`: one `lineage:<id>` record per character (gear, archived), library export/import in `src/engine/libraryFile.ts`.
- Ship data: `scripts/srd-convert/starfinder/ships.json` (hand-edit; never rerun `make-ships-json.mjs --force`), then `node scripts/srd-convert/starfinder/mark-ship-cards.mjs` and `node scripts/srd-convert/build-starfinder-pack.mjs`.
- Rules reference: `node scripts/rules-reference/build-rules-reference.mjs` writes `Docs/exports/rules-reference.html` (SRD Markdown + live Starheart pack + ship prose from `v-final.md`). Rerun after data edits.

## Very next action
- Plan the next app series from the long-term "App version" outline: (3) wiki or (4-5) play tracker. Owner picks.
- Still open from Series 17's live check: install and airplane-mode use on a real device (long-term "Live checks never done").

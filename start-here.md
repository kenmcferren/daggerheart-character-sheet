# Start Here

Read this first every session. Keep it under 30 lines: finished items go to `Docs/archive/`, open ones to `long-term-to-do.md`, standing facts to `CLAUDE.md`.

## Project
Daggerheart guided character creation/level-up website, now an installable web app (Characters / Create / Tracker / Wiki tabs). Output: printable PDF. Local saves. Source-pack architecture. Details: `Docs/plan.md`. Live: https://kenmcferren.github.io/daggerheart-character-sheet/ (push to `main` redeploys).

## Where things stand (2026-12-05)
- Series 1-5, 7-10, 12-18 done and archived (`Docs/archive/`; old step-by-step notes in `Docs/archive/start-here-history.md`). Series 6 is open but on the back burner. Live at `6f60d4d`.
- Series 17-22 archived (`Docs/archive/series-17.md` … `series-22.md`); their tests are set to skip. Frame: routes `src/ui/routes.ts` + `src/ui/nav.ts`, offline worker in `vite.config.ts` (test offline with launch config `built`). Save format: `Docs/save-format.md` (`lineage:<id>` holds gear and tracker marks). Tracker (with rests and Loadout/Vault): `src/ui/Tracker.tsx`, `src/engine/play.ts` + `playState.ts`. Live checks for 19-21 were not reported (long-term "Live checks never done").
- Ship data: `scripts/srd-convert/starfinder/ships.json` (hand-edit; never rerun `make-ships-json.mjs --force`), then `node scripts/srd-convert/starfinder/mark-ship-cards.mjs` and `node scripts/srd-convert/build-starfinder-pack.mjs`.
- Wiki data: `node scripts/wiki/build-wiki.mjs` writes `src/wiki/wiki.json` (SRD Markdown + live Starheart pack + ship prose from `v-final.md`) and `src/wiki/links.json` (app names and game terms to wiki places; terms in `scripts/wiki/terms.json`). Rerun after SRD or pack edits; the `[s19]` wiki-data test fails while it is stale. The standalone `rules-reference.html` is retired.

## Very next action
- Series 22 archived 2026-12-05 (committed `6f60d4d`).
- Series 23 (creator in the app frame, app-version series 6) in `Docs/plan.md`: owner decisions recorded 2026-12-05 (all three wizards; phone step header with progress bar and step list; Create tab buttons; running summary); step 1 done (owner picked layout C in `TestArtifacts/s23-creator/options.html`: the step list doubles as the summary); steps 2-3 done (Create tab; shared `src/ui/StepPanel.tsx` step list/phone header in all three wizards); steps 4-5 done (step content restyle; picks and running numbers in the step panel, `src/ui/stepPicks.ts`); next is step 6 (tests, owner live check, needs commit and push).
- Interjection 2026-12-04 (committed and pushed): gear picker sections start collapsed with what is picked shown in the header; section titles left-aligned app-wide; floating gear filter box (`GearSearch` in `src/ui/steps.tsx`). Checked in the dev preview at desktop and phone size; owner live check pending.
- Still open from Series 17's live check: install and airplane-mode use on a real device (long-term "Live checks never done").

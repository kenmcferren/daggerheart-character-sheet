# Start Here

Read this first every session. Keep it under 30 lines: finished items go to `Docs/archive/`, open ones to `long-term-to-do.md`, standing facts to `CLAUDE.md`.

## Project
Daggerheart guided character creation/level-up website. Output: printable PDF. Local saves. Source-pack architecture. Details: `Docs/plan.md`. Live: https://kenmcferren.github.io/daggerheart-character-sheet/ (push to `main` redeploys).

## Where things stand (2026-11-10)
- Series 1-5, 7-10, 12-16 done and archived (`Docs/archive/`; old step-by-step notes in `Docs/archive/start-here-history.md`). Series 6 is open but on the back burner.
- Series 14 (Starheart ships) is archived. After it: chase summary added to the ship sheet back page (new `Chase Summary` section in `ships.json`, printed before Resting; Chases starts column 2), and back-page text now renders `**bold**`/`*italic*` markup (`cardSegs` in `shipPage.ts`; Keywords are marked by `mark-ship-cards.mjs`). Owner approved the look. Uncommitted.
- Ship data: `scripts/srd-convert/starfinder/ships.json` (hand-edit; never rerun `make-ships-json.mjs --force`), then `node scripts/srd-convert/starfinder/mark-ship-cards.mjs` and `node scripts/srd-convert/build-starfinder-pack.mjs`.

- Rules reference (2026-11-16, uncommitted): `node scripts/rules-reference/build-rules-reference.mjs` writes `Docs/exports/rules-reference.html` (SRD Markdown + live Starheart pack + ship prose from `v-final.md`). Rerun after data edits.

## Very next action
- Series 16 (ship advancement, with refit) done, archived (`Docs/archive/series-16.md`), committed and live; owner live check passed 2026-11-10. Its `[s16]` tests are set to skip.
- Series 17 (app frame) in `Docs/plan.md`. Steps 1-5 done (uncommitted): frame A picked from `TestArtifacts/s17-frame/options.html`; hash routes (`src/ui/routes.ts`, `src/ui/nav.ts`, tests `tests/routes.test.ts`); the frame (`src/ui/Frame.tsx`: header with title, tabs, save status, theme; tabs drop to a bottom bar under 760px). Checked in the browser at phone and desktop widths. Also fixed an unused-parameter build error in `src/pdf/shipPage.ts` that was already committed. Tracker/Wiki placeholders in `src/ui/ComingSoon.tsx` (rows in `Docs/deferred-queue.md`). Install/offline done: app icon (`scripts/app-icons/`), manifest, offline fix in `vite.config.ts`, Install button. Step 6: `[s17]` tests and `Run-All-Tests.bat` pass (132/0). Next: commit and push when the owner asks, then the owner live check list in `Docs/plan.md` step 6; then archive Series 17 and flip its tests to skip.
- Starheart Experience grants done (2026-11-10, committed and live): `experience` block on the feature in `classes.json`, `syncGrantedExperiences` in `levelup.ts`, Experience lines in `sheet.ts` grow past 6 and print Desperation as "Desperation (marked HP)"; granted Experiences stay at the bottom of the list. Samples in `TestArtifacts/sheet-samples/` (`starheart-aspis-sleeper-experiences.pdf`, `starheart-infiltrator-l8-experiences.pdf`); owner approved the look 2026-11-10. Aspis Sleeper characters saved before this have shifted Experience indexes.

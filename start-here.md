# Start Here

Read this first every session. Keep it under 30 lines: finished items go to `Docs/archive/`, open ones to `long-term-to-do.md`, standing facts to `CLAUDE.md`.

## Project
Daggerheart guided character creation/level-up website, now an installable web app (Characters / Create / Tracker / Wiki tabs). Output: printable PDF. Local saves. Source-pack architecture. Details: `Docs/plan.md`. Live: https://kenmcferren.github.io/daggerheart-character-sheet/ (push to `main` redeploys).

## Where things stand (2026-12-07)
- Series 1-5, 7-10, 12-18 done and archived (`Docs/archive/`; old step-by-step notes in `Docs/archive/start-here-history.md`). Series 6 is open but on the back burner.
- Series 17-26 archived (`Docs/archive/series-17.md` … `series-26.md`; the app version is complete); their tests are set to skip. Frame: routes `src/ui/routes.ts` + `src/ui/nav.ts`, offline worker in `vite.config.ts` (test offline with launch config `built`). Save format: `Docs/save-format.md` (`lineage:<id>` holds gear and tracker marks). Tracker (with rests and Loadout/Vault): `src/ui/Tracker.tsx`, `src/engine/play.ts` + `playState.ts`. Wizard step panel: `src/ui/StepPanel.tsx` + `stepPicks.ts`.
- Ship data: `scripts/srd-convert/starfinder/ships.json` (hand-edit; never rerun `make-ships-json.mjs --force`), then `node scripts/srd-convert/starfinder/mark-ship-cards.mjs` and `node scripts/srd-convert/build-starfinder-pack.mjs`.
- Wiki data: `node scripts/wiki/build-wiki.mjs` writes `src/wiki/wiki.json` (SRD Markdown + live Starheart pack + ship prose from `v-final.md`) and `src/wiki/links.json` (app names and game terms to wiki places; terms in `scripts/wiki/terms.json`). Rerun after SRD or pack edits; the `[s19]` wiki-data test fails while it is stale. The standalone `rules-reference.html` is retired.

## Very next action
- Series 24 (short wording for the 120 SRD consumables) archived 2026-12-07 after the owner approved the wording. Committed `591c82c` and live.
- Series 25 (Starheart consumables numbered by value) archived 2026-12-07 and live.
- Series 26 (Starheart cleanup: community wording, 6-card loadout, tracker extras) archived 2026-12-07 and live. No series is in progress: pick the next from `long-term-to-do.md`, `Docs/deferred-queue.md` or Series 6.
- Everything committed before Series 24 is validated (owner tested on phone and PC, 2026-12-07); do not list old live checks as open. Owner reports bugs in new conversations.

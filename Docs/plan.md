# Plan

Finished series move to `Docs/archive/`.

## Product
Guided Daggerheart character creation + level-up website. Output is a printable PDF sheet, not a live sheet. Priorities: easy navigation, local saves, clean PDF.

## Stack (recommended, pending owner OK)
- Vite + React + TypeScript (types catch source-pack data errors), plain CSS modules.
- Static site, no backend; deploy anywhere static (GitHub Pages / Netlify).
- Saves: IndexedDB (via `idb-keyval`) plus JSON export/import of a character file.
- PDF: `pdf-lib`, drawing onto a designed sheet template in code (deterministic, works offline in browser).
- Tests: Vitest; master-list harness per CLAUDE.md section 3 (runtime = `src/engine`, UI separate).

## Core architecture: source packs
- Every rule/content source (the two primary books AND future third-party material) is a **source pack**: a JSON file validated against one schema (`schema/source-pack.schema.json`).
- Primary books load through exactly the same loader as custom packs. No hardcoded book content in the engine.
- A pack declares: id, name, version, publisher, and content lists (classes, subclasses, ancestries, communities, domains, domain cards, equipment, campaign frames, level-up options, etc.), plus optional `extends`/`overrides` by id.
- Engine is data-driven: creation and level-up steps are derived from the active packs.
- The user picks campaign frame + enabled sources first; the choice is stored on the character.
- Custom pack import (Series 4) = file upload into IndexedDB, validated, listed alongside primary packs.

## Series 1: Foundation and data model
Archived: `Docs/archive/series-1.md`.

## Series 2: Primary book data
Archived: `Docs/archive/series-2.md`.

## Series 3: Guided creation wizard
Archived: `Docs/archive/series-3.md`.

## Series 4: PDF output
Archived: `Docs/archive/series-4.md`.

## Series 5: Level-up
Archived: `Docs/archive/series-5.md`.

## Series 6: Custom sources
Status: in progress
Owner (with Claude) writes the third-party ports; no external authors. Packs live in `packs/` and load at build time.
1. [ ] Port third-party packs (campaign frames etc.) using the existing schema
2. [ ] Enable/disable packs per character, conflict handling
3. [ ] Short internal pack-format note in `Docs/`
4. [ ] Optional: runtime pack upload UI (only if wanted)

## Series 7: Rules math pass
Done 2026-09-23 (see `Docs/archive/start-here-history.md`).

## Series 8: Druid forms page
Done 2026-09-23 (see `Docs/archive/start-here-history.md`).

## Series 9: Starfinder ancestries option
Done and archived 2026-10-24: `Docs/archive/series-9.md`.

## Series 10-11: Starfinder communities, Starheart consumables
Done (see `Docs/archive/start-here-history.md`).

## Series 12: Starheart classes
Done and archived 2026-10-27: `Docs/archive/series-12.md`.

## Series 13: Starheart classes in the creator
Done and archived 2026-10-27: `Docs/archive/series-13.md`.

## Series 14: Starheart ships
Done and archived 2026-11-08: `Docs/archive/series-14.md`.

## Series 15: Ship archetypes
Done and archived 2026-11-08: `Docs/archive/series-15.md`.

## Series 16: Ship advancement
Done and archived 2026-11-10: `Docs/archive/series-16.md`.

## Series 17: App frame
Done and archived 2026-12-03: `Docs/archive/series-17.md`.

## Series 18: Save library
Done and archived 2026-12-03: `Docs/archive/series-18.md`.

## Series 19: Rules wiki
Done and archived 2026-12-04: `Docs/archive/series-19.md`.

## Series 20: Consumables in the gear dialog
Done and archived 2026-12-05: `Docs/archive/series-20.md`.

## Series 21: Play tracker
Done and archived 2026-12-05: `Docs/archive/series-21.md`.

## Series 22: Rests and loadout
Done and archived 2026-12-05: `Docs/archive/series-22.md`.

## Series 23: Creator in the app frame
Status: steps 1-5 done 2026-12-06 (layout C picked; Create tab; step panel; step content; picks and running numbers); next is step 6 (tests, owner live check).
App-version series (6), the last one, from `long-term-to-do.md`: the creator already renders inside the frame (Series 17), but it still looks like the old single page next to the newer Tracker and Wiki. This series restyles it to match; no rules, engine or PDF changes. Files: `src/ui/Start.tsx` (Create tab), `src/ui/Wizard.tsx` + `src/ui/steps.tsx` (character creator), `src/ui/Review.tsx`, `src/ui/LevelUp.tsx`, `src/ui/ShipWizard.tsx`, `src/ui/ui.css`.
How it looks now (dev preview 2026-12-05):
- Create tab: a long list of campaign-option checkboxes (Starheart with its own sub-list) with "Start creating" under it, then New ship below.
- Desktop: a numbered step list down the left (1 Class … 11 Review), choice cards in a grid, the issue line ("Choose a class.") and Back/Next under the content, the licence text at the foot.
- Phone: a row of numbered circles 1-11 with no names, the step title, full-width choice cards, Back/Next pinned above the tab bar.
Owner decisions 2026-12-05:
- D1 C: the character creator, level-up and the ship wizard all get the new look.
- D2 A: phone step header "Step 3 of 11 · Ancestry" with a thin progress bar; tapping it opens the named step list to jump (done steps ticked, steps with problems flagged).
- D3 A: Create tab leads with large "New character" and "New ship" buttons; campaign options fold into a "Campaign options: none" section that opens to the checklist.
- D4 A: running summary while creating (name, class and subclass, ancestry and community, traits, Evasion, HP, Stress, thresholds): sticky side panel on desktop, collapsible bar on a phone.
- D5 A: step 1 is a layout sketch with 2-3 options; owner picks.
Out of scope: changes to choices or rules, the printed PDF, the tracker and wiki, portraits (long-term), new campaign options.
1. [x] Layout sketch: Create tab, step header (phone and desktop), choice cards and the summary panel, in 2-3 options; owner picks by letter. `TestArtifacts/s23-creator/options.html`, no `src/` changes. Sketch built 2026-12-05 (open it from the dev server at `/TestArtifacts/s23-creator/options.html` or as a file): one Create tab layout for all options; A step list left + summary panel right (phone: step header, then a summary bar); B steps across the top + summary right (phone: summary bar above Back/Next, opens upward); C one panel that is both the step list and the summary (phone: the step header opens it). Recommended A. Owner picked C 2026-12-05: one panel is both the step list and the summary (each step line shows its pick, traits and Evasion/HP/Stress/Hope under it, tap a line to jump); desktop keeps it down the left; on a phone the "Step 3 of 11 · Ancestry" header (with the picks so far, e.g. "Wizard · Elf ▾") opens it as one sheet. This replaces D4's separate phone summary bar.
2. [x] Create tab: the picked layout for new character / new ship and campaign options. Done 2026-12-05 in `src/ui/Start.tsx` + `ui.css` (`.create-*`): New character and New ship tiles (side by side on desktop, stacked on a phone; New ship opens to Solo Flier / Hub Ship / Cancel); campaign options fold into one line naming what is on (single options, then whole groups by name, part of a group as "name (n of m)"), and it opens by itself when options conflict; the conflicts panel sits above it and New character is disabled until fixed. Checked in the dev preview at desktop and phone width; a conflict was not produced (no pair of current options conflicts).
3. [x] Step header and navigation: the picked header on phone and desktop for the wizards in D1, keeping Back/Next pinned on a phone. Done 2026-12-06: new `src/ui/StepPanel.tsx` used by `Wizard.tsx`, `LevelUp.tsx` and `ShipWizard.tsx` (the old top progress bar and per-wizard step lists are gone). Desktop: the panel stays in view down the left with a progress bar over the named steps. Phone: "Step n of m · Title" header pinned under the app header with a thin progress bar; tapping it ("Steps ▾") opens the step list as a sheet; picking a step, tapping outside or Escape closes it. The panel already takes a pick per step and summary content (`pick`, `line`, `children`) for step 5. Checked in the dev preview: creator (desktop and phone), ship wizard and level-up (phone).
4. [x] Step content: choice cards, details, issue lines and Review styled like the Tracker (panels, chips, spacing), for the wizards in D1. Done 2026-12-06, mostly `ui.css` (shared classes, so all three wizards): choice cards rounder with more padding, a hover edge and a tick after the picked title; "▸ Details" toggles without the browser marker; trait cells rounder; problem lines in a bordered warning box; Review summary rows in a panel; the step title sits level with the step panel; on desktop Back/Next sit under a rule line. `Review.tsx`: Starting numbers as tiles (Level, Evasion, Hit Points, Stress, Hope, Proficiency, Armor Score, Thresholds) with Kit and Downtime moves under them. Checked in the dev preview: creator Class and Ancestry steps (desktop and phone) and Review.
5. [x] Summary panel: per layout C, the step list panel gains the picks and the numbers (traits, Evasion, HP, Stress, Hope, thresholds once armor is picked). Done 2026-12-06: `src/ui/stepPicks.ts` (`creationPicks`, `creationNumbers`) and `StepSummary` in `StepPanel.tsx`. Creator: each step line shows its pick (traits show the highest once all six are set, else "n of 6"; Connections and frame steps show nothing), the phone header shows class · ancestry, and trait tiles plus Evasion/Hit Points/Stress/Hope (after a class) and Thresholds (after armor) sit under the list. Ship wizard: picks per step (configuration, traits, frame, archetype, card count, Hull Point total, name), header configuration · archetype, Evasion/Stress/Hull Points/Thresholds under the list. Level-up: picks for the new Experience, advancement count and new card; header "Level n → n+1"; no numbers. Desktop step column widened to 250px; the panel scrolls on short screens. Tests: `tests/creator-frame.test.ts` 3 `[s23]`. Checked in the dev preview: creator (desktop and phone), ship wizard (desktop), level-up (picks).
6. [ ] Tests (`[s23]` for any new pure helpers such as step status), `Run-All-Tests.bat`, owner live check on a phone and a desktop (needs commit and push).

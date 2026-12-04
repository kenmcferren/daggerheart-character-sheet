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
Status: steps 1-4 done 2026-12-04; committed and pushed; step 5 waits on the owner live check.
The character page gear dialog lets a player add pack consumables, and the PDF prints each held consumable with its rules text. Owner decisions 2026-12-04: D1, the rules print on the inventory page, next to the consumable (each item with rules text gets its own line under the Kit line); D2 A, SRD wording verbatim for now (no `short` exists for the 120 SRD consumables; the sheet reads `short` from the pack once it does); D3 A, all 120 SRD consumables (core set and Hope & Fear expansion) plus frame pool additions such as Western Dynamite; D4 B, with the Starheart Consumables option on, the dialog offers the Starheart list instead (by type, numbered).
Out of scope: condensed `short` wording for the SRD consumables (long-term to-do), consumable counts in the play tracker.
1. [x] Engine: `consumableChoices(setup)` and `ruledItem()` in `src/engine/rules.ts` (rules read from the pack by `entryId`, else the stored text); `addConsumable()` in `src/engine/gear.ts` (a second pick raises the count; the creator's hand-typed Minor Health Potion becomes the pack item). `DerivedStats.inventory` splits plain kit lines from items with rules. Save format unchanged (`GearItem` already had `entryId` and `rules`).
2. [x] Gear dialog (`src/ui/GearPanel.tsx`): "Add a consumable" drop-down grouped by set (or Starheart type); pack items show their name as a wiki link (not editable), the count box and Remove as before, rules text under the row. The summary lists names and counts only.
3. [x] PDF page 2 (`src/pdf/sheet.ts`): Kit line keeps the plain items; each item with rules text prints on its own line, "Stride Potion (x2): rules" (Starheart: "Displacement Token (Cypher 2): rules"). The Starheart reference pages are unchanged. Owner 2026-12-04: the gear prints in two equal columns split at the exact middle of the section, no rule between them; entries stay whole and the split keeps the taller column as short as it can be; frame choices and notes stay full width below.
4. [x] Tests: `tests/consumables-gear.test.ts`, 5 `[s20]`. Checked live in the dev preview: picked, removed and saved consumables on a level 2 character; the sheet preview's page 2 shows each one with its rules.
5. [ ] Owner live check after commit and push.

## Series 21: Play tracker
Status: steps 1-5 done 2026-12-04 (owner picked C plus References; play-state engine; character and ship trackers; links); next is step 6 (tests, owner live check).
App-version series (4) from `long-term-to-do.md`: the Tracker tab (now the `ComingSoon` placeholder, row in `Docs/deferred-queue.md`) tracks a saved character or ship at the table, on top of its sheet. Works offline like the rest of the app.
Owner decisions 2026-12-04:
- D1 A: marks live on the library record (`lineage:<id>` for a character, next to its gear), so they follow the character through level ups.
- D2: everything countable is trackable, kept loose: no undo buttons and no history. A "Save state" button snapshots the current marks; the player snapshots when they choose and can go back to a snapshot.
- D3 B: the tracker keeps its own counts; the gear stays the starting kit, and the printed sheet never shows tracker marks (its boxes and counters stay blank).
- D4 B: ships too: Hull Points per system, Stress, and the ship tokens (Analysis and Power Tokens, plus card tokens such as Reload, Inversion, Scrambler and Mine Tokens).
- D5 A: no dice roller.
What counts, character: Hit Points, Stress, Hope, Armor Slots, conditions (Hidden, Restrained, Vulnerable, plus free text), gold, each consumable's count, feature trackers from the sheet (`resourceTrackers` such as Favor, `countBoxes` such as Junk Count, Combo Die, companion Stress).
What counts, ship: Hull Points per system, Stress, `tokenTrackers` (Analysis, Power), tokens named on its loadout cards.
Out of scope: the creator reskin (app-version series 6), rests and loadout/vault swaps (Series 22), editing the sheet itself, multiplayer or GM views.
1. [x] Layout sketch: the tracker on phone and desktop (pick a character or ship, then boxes to tap like the paper sheet, counts with plus and minus, where "Save state" and the snapshots sit); owner picks a layout. Sketch 2026-12-04: `TestArtifacts/s21-tracker/options.html` (A paper sheet, B big tiles, C sections with a save bar). Owner picked C on 2026-12-04, with one addition: a References section for class and domain card rules (a fourth phone section beside Marks, Items and Features; on desktop a sidebar that can be hidden).
2. [x] Play-state engine: the marks record for characters and ships, limits read from the sheet (`sheetView`, `shipStats`), snapshots (save, go back, delete); save-format note in `Docs/save-format.md`; export and import carry it.
   Done 2026-12-04: `src/engine/playState.ts` (the `PlayState` shape, checks, box taps, conditions, snapshots save/go back/delete) and `src/engine/play.ts` (`characterTracks`, `shipTracks`: what can be counted and its limits, read from `sheetView` and `shipStats`). Optional `play` on the lineage record and on the ship record (no schema bump), `LineageStore.setPlay`, `ShipStore.setPlay` (reads the stored ship first), Duplicate copies it (owner A, 2026-12-04: a duplicate keeps a copy of the marks and snapshots), export and import carry it. Note in `Docs/save-format.md` ("Play state"). Tests: `tests/play-state.test.ts`, 8 `[s21]`. No UI yet.
3. [x] Character tracker (layout C): replaces the placeholder; phone sections Marks, Items, Features and References with a switch, desktop sections side by side plus a References sidebar that can be hidden (remembered); bottom bar with last saved, States and Save state; tap to mark and clear; conditions, gold, consumables and feature trackers. References reuse the character page groups (`src/ui/ruleGroups.ts`: heritage, class, subclass and domain card rules, linked to the wiki panel).
   Done 2026-12-04: `src/ui/Tracker.tsx`. Routes `#/tracker` (opens the character tracked last, else the list) and `#/tracker/characters/<lineageId>` (newest level). The name button opens the character list (any with a class, not archived). Marks save as you go (`LineageStore.setPlay`, 0.4 s after a change and on leaving). Save state snapshots with the time as its name; States lists them with Go back (asks first) and Delete. Gold shows its unit ("handfuls") under the label. Desktop columns: Marks wider, then Items and Features, References sidebar (Hide/Show, remembered); 761-1100 px two columns; phone one section at a time. Card and item names open the rule panel. `ComingSoon.tsx` removed (deferred-queue row moved to Done). Test: route test in `tests/play-state.test.ts` (9 `[s21]` there now). Checked live in the dev preview at 1300, 800 and 375 px: marking, counts, conditions, Save state, reload keeps marks, Go back, references toggle, tab returns to the last character, rule panel; no console errors.
4. [x] Ship tracker (layout C): Hull and Tokens sections, plus References for its loadout cards and archetype; Hull Points per system, Stress and tokens.
   Done 2026-12-04: `#/tracker/ships/<shipId>`; the picker lists ships after characters (archived left out); "last tracked" remembers either. `src/ui/Tracker.tsx` now shares one board between characters and ships. Ship sections Hull (Hull Points per system, Stress), Tokens (Analysis/Power Tokens, card tokens as "<name> Tokens" under the card, Once per Refuel/scene uses) and References (archetype features, compartments, cards by system, card names open the rule panel); desktop two columns plus the sidebar. Marks save on the ship record (`ShipStore.setPlay`). Rows of boxes with none to show (no armor, a ship without a frame) are left out. Tests: 10 `[s21]` in `tests/play-state.test.ts`. Checked live at 1300 and 375 px on a finished test ship (Kestrel, Drake): marking, reload keeps marks, the ship page still opens, no console errors.
5. [x] Links: the character and ship pages open their tracker; tracker names open the wiki panel.
   Done 2026-12-04: "Track at the table" button on the character page (level 2 and up), on the creator's Review (level 1, once nothing is missing) and on the ship Review (once the ship is finished). In the tracker, Hit Points, Stress, Hope and Gold open their core rules (`rule` on the track, a wiki address), Conditions opens the conditions page, and other labels and notes link their game terms (Armor Slots, Hull Points, Analysis/Power Tokens, Reload Tokens); card and item names already did. Test: rule addresses exist in the wiki (11 `[s21]`). Checked live: both buttons open the right tracker, Hit Points opens the rule panel over the tracker, no console errors.
   Added 2026-12-04 (owner request): a finished level 1 character opens on the character page like any level (gear section, Cards and features, versions, Track at the table); one still being made opens in the creator (`routeForLevel` takes `finished`, from `validateCreation`). The character page has Edit choices at level 1 (back into the creator); the creator's Save Locally opens the character page once nothing is missing; the creator's Review previews and prints the edited gear. Test: route rule (12 `[s21]`). Checked live: Save Locally, Edit gear, Edit choices and reload on a finished level 1 Wizard.
6. [ ] Tests tagged `[s21]`, `Run-All-Tests.bat`, owner live check on a phone and a desktop (needs commit and push).

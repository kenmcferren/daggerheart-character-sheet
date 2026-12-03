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
Status: steps 1-5 done 2026-12-03; next is step 6 (tests and the owner's live check).
App-version series (2) from `long-term-to-do.md`. Settles the save format before the tracker, so the tracker's play state has a home. Owner decisions 2026-12-03: gear is one inventory per character, shared by its levels; no portraits this series (moved to `long-term-to-do.md`); Archive hides and can be undone, Delete stays separate; import clashes ask the user (Replace / Keep both / Skip).
1. [x] Save-format note `Docs/save-format.md` (owner OK 2026-12-03)
2. [x] Store layer: `lineage:<lineageId>` records (made on first need, no migration of existing saves), archive flags, delete also removes the lineage record, ask the browser to keep storage. Done 2026-12-03: `src/engine/library.ts` (`LineageStore`, `Gear`, `validateLineage`), `lineageStore` in `src/ui/data.ts`, `ShipStore.setArchived` + optional `archived` on ships, `keepStorage()` in `src/engine/idbStore.ts` (asked after the first save each page load), tests `tests/save-library.test.ts` (9, `[s18]`). Nothing in the UI uses it yet. The browser pane answers `persist()` with false (Chrome decides by site engagement; installed apps usually get true)
3. [x] Gear: per-character inventory editor on the character page; sheet, page and PDF read it once it exists; Equipment step offers a reset. Done 2026-12-03: `src/engine/gear.ts` (`seedGear`, `withGear`, `gearFromPicks`), `startingItems`/`startingCurrency` split out of `deriveStats` in `rules.ts` (kit text unchanged without gear), `src/ui/GearPanel.tsx` replaces the old per-version weapons editor (reuses the creator's `GearPicker`; carried weapons, items with counts, gold), `GearResetNote` in the Equipment step, PDF loads gear in `src/pdf/browser.ts` and fills gold shapes (`goldHeld`), ship pilots read gear too (`pilotOf`). Weapons are `{entryId, equipped}` (save-format note updated). Tests: `tests/save-library.test.ts` now 14 `[s18]`. Checked live on a level 3 test character: edit, save, PDF page 1 weapon and page 2 kit and gold, Equipment-step note and reset
4. [x] Duplicate and archive for characters and ships; an Archived section with Restore and Delete. Done 2026-12-03: `src/engine/duplicate.ts` (`duplicateCharacter`, `duplicateShip`), Characters tab rows now Duplicate + Archive, Delete lives only in the collapsible Archived section (archive first, then delete), success notes vs red errors. Tests: `tests/save-library.test.ts` now 17 `[s18]`. Checked live at phone width: duplicate, archive, restore, delete for a character and a ship
5. [x] File export/import: one character (all levels, gear, linked ships) or the whole library; old files still import; clash prompt; when the browser would not keep storage, suggest exporting a backup. Done 2026-12-03: `src/engine/libraryFile.ts` (`exportCharacterFile`, `exportLibraryFile`, `readImport`, `findClashes`, `applyImport`), `libraryStores` in `data.ts`; Characters tab has Export all (backup), the import box takes any file and asks Replace / Keep both / Skip per clash with "Do this for the other N" and Cancel; the character page button is now Export character (all levels). The creator's Review export and the ship page export still write the older one-item files (they import fine). Tests: `tests/save-library.test.ts` now 24 `[s18]`. Checked live: backup round-trip with keep/skip/replace-the-rest, cancel, old one-item file opens as before, backup hint shows when storage is not kept
6. [ ] Tests and the owner's live check

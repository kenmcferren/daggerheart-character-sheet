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
Done and archived 2026-12-06: `Docs/archive/series-23.md`.

## Series 24: Short wording for SRD consumables
Done and archived 2026-12-07: `Docs/archive/series-24.md`.

## Series 25: Starheart consumables in value order
Status: built and committed 2026-12-07, not archived. Owner, 2026-12-07: within each category a higher number is a more valuable item; settle one category at a time.
Rules: change only `number` in `scripts/srd-convert/starfinder/consumables.json` (ids stay, saved characters and `startingStims` use them), then rebuild the pack and the wiki.
Who rolls: Technomancer Tinker d20 (Cypher, Gadget); Mechanic Technologist d20, or 1d12 + 1-10 (max 22) with Tinker (Gadget, Ordnance); ship card 1d30 (Stims); Scrapborn junk roll adds bonuses. So 21-30 are out of reach for a plain d20.
1. [x] Cypher: approved 2026-12-07; order as old numbers, new 1 to 30: 20, 5, 3, 14, 15, 27, 10, 26, 11, 12, 13, 22, 18, 7, 17, 2, 16, 8, 6, 21, 29, 23, 9, 24, 4, 19, 25, 28, 30, 1
2. [x] Gadget: approved 2026-12-07; order as old numbers, new 1 to 30: 9, 22, 20, 17, 4, 19, 5, 24, 15, 6, 8, 16, 3, 28, 12, 7, 11, 10, 18, 14, 13, 25, 2, 1, 21, 26, 23, 27, 30, 29
3. [x] Ordnance: approved 2026-12-07; order as old numbers, new 1 to 30: 2, 1, 4, 3, 6, 18, 13, 22, 15, 16, 8, 5, 7, 14, 11, 9, 10, 17, 19, 20, 12, 27, 24, 23, 25, 21, 29, 28, 26, 30
4. [x] Stim: approved 2026-12-07; order as old numbers, new 1 to 30: 1, 2, 3, 4, 5, 6, 7, 13, 11, 26, 14, 23, 9, 8, 10, 25, 17, 18, 19, 20, 21, 22, 16, 15, 12, 28, 27, 24, 29, 30
5. [x] Applied 2026-12-07: numbers, Block House typos, tests, pack and wiki rebuilt; the gear dialog reads the current number instead of the one stored in the save (`rulesOf` in `GearPanel.tsx`)

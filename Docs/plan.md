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
Status: steps 1-3 done 2026-12-05 (engine, character tracker, ship Refuel); next is step 4 (tests, owner live check).
App-version series (5) from `long-term-to-do.md`: the tracker takes rests (short and long for characters, Refuel and Refit for ships) and keeps the domain card loadout and vault. Builds on the Series 21 play state (`src/engine/playState.ts`, `src/engine/play.ts`, `src/ui/Tracker.tsx`). Rules: `Daggerheart SRD Files/Core Mechanics/Downtime.md`, `Domains/Domain Cards.md`, Starheart "Ship Rules" (Resting).
What the rules say:
- Short rest: free loadout/vault swaps, then two downtime moves (the same one twice is allowed): Tend to Wounds, Clear Stress, Repair Armor (each clears 1d4 + tier), Prepare (gain 1 Hope, 2 each when preparing with the party). Then "Once per rest" uses refresh.
- Long rest: free swaps, then two moves: Tend to All Wounds, Clear All Stress, Repair All Armor (each clears all), Prepare, Work on a Project. Then "Once per rest" and "Once per long rest" uses refresh. After three short rests in a row the next rest must be a long rest.
- Loadout: up to 5 domain cards (subclass, ancestry and community cards don't count); the rest are in the vault. Outside a rest, moving a vault card into the loadout marks Stress equal to its Recall Cost (in the pack as `recallCost`); a full loadout sends one card back to the vault.
- Ship Refuel (1 day): end the ship's conditions and tokens, mark unmarked Stress to pay for card features (such as refilling Reload Tokens), then clear 1d6 Stress and 1d6 Hull Points spread across systems. "Once per Refuel" uses refresh. Refit (1 week): as a Refuel, mark as much Stress as wanted, then clear all Stress and Hull Points.
Owner decisions 2026-12-05 (kept loose, like Series 21):
- D1 B: Short rest and Long rest buttons only refresh the per-rest uses (Short rest: cards' "Once per rest"; Long rest: "Once per rest" and "Once per long rest"). The player clears Hit Points, Stress, Armor and Hope by hand.
- D2 B: no automatic snapshot before a rest (Save state is there for that).
- D3: the tracker shows which domain cards are in the loadout and which are in the vault, and lets the player move them (Recall Cost shown on vault cards; the player marks the Stress themselves, as with D1). The PDF stays as it is, with its open boxes for players tracking on paper.
- D4 C: nothing for three short rests in a row.
- D5: ships like D1 B: a Refuel button refreshes "Once per Refuel" uses only; the player does the rest.
No layout sketch: two buttons and a loadout/vault split on the existing layout C (owner judges it live).
Out of scope: GM Fear, project countdowns (Work on a Project is just a choice), effects that last "until your next rest" (they stay text), dice rolling (Series 21 D5 A), the creator reskin (app-version series 6).
1. [x] Engine: rests and loadout on the play state: `rest(p, tracks, 'short' | 'long')` and `refuel(p, tracks)` clear the matching use boxes (read from the card tracker label or the ship card's `usesPer`); `loadout` (domain card ids) on the play state, defaulting to the first five cards held; move a card between loadout and vault (5-card limit). Save-format note. Tests `[s22]`.
   Done 2026-12-05: `src/engine/playState.ts`: `Track.resets` (`resetOf` reads "Once per rest", "Once per long rest", "Once per Refuel" from the use label), `rest(p, tracks, 'short' | 'long' | 'refuel')`, `LOADOUT_MAX`, optional `vault` on the marks (snapshots carry it), `loadoutOf` (first five held not moved to the vault, in the order gained), `moveCard` (into a full loadout only with a card to send back; no Stress marked, owner D3). `src/engine/play.ts`: resets set on card, frame and feature use tracks and on ship `use:` tracks; `heldCards` (id, name, level, Recall Cost). Note in `Docs/save-format.md`. Tests: `tests/rests-loadout.test.ts`, 7 `[s22]`. No UI yet.
2. [x] Character tracker: Short rest and Long rest buttons; References "Domain cards" split into Loadout (n of 5) and Vault with a move button, Recall Cost on vault cards; feature rows for vault cards marked as in the vault. Done 2026-12-05: `Rests` and `LoadoutCards` in `src/ui/Tracker.tsx` (rest buttons sit in the top row and ask first, naming how many uses clear; a status line says what cleared); `CharacterRules` takes a `domainCards` render for the split and exports `DomainCard`; rule items carry the card id and Recall Cost. Vault cards' feature rows are dimmed with "In the vault". A full loadout asks which card to send back. Checked in the dev preview (desktop and phone width): rests clear only the matching boxes, moves save and survive a reload.
3. [x] Ship tracker: Refuel button. Done 2026-12-05: the same `Rests` component with one Refuel button in the ship tracker's top row; its question names the uses it clears and says tokens, Stress and Hull Points are cleared by hand. Checked in the dev preview: only "Once per Refuel" boxes clear. Owner request 2026-12-05 after the live look: Traits above Marks, Experiences above Feature trackers, and the character sections ordered Marks, Features, Items.
4. [ ] Tests, `Run-All-Tests.bat`, owner live check on a phone and a desktop (needs commit and push).

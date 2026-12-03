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
Status: step 1 done, owner-reviewed 2026-09-23. Step 2 (condense text for the 4-page level 10 target): 2a-2d done, owner "checks out at first glance" 2026-09-23 (Cruel Precision prints the higher of Finesse/Agility, approved). Every non-Druid level 10 path is 3-4 pages; Druid paths are 6 (Beastform page). Bare Bones armor math left as text (Series 7 math, not scheduled).
Apply number-changing features to the sheet (e.g. Mage Robes: bonus to damage thresholds equal to Spellcast trait; "+1 Evasion" style features). Start by listing every armor, weapon, card and class feature that changes a number; owner approves the list before code.

Step 2: condense text for the 4-page level 10 target (owner, 2026-09-23). Same procedure as the class shorts (hand-edited `short` wording, draft, owner approves each step). Look for chances to present material as tables. Each step gets its own owner review before the next.
- [x] 2a. All ancestries (`scripts/srd-convert/short-heritage/ancestries.json`)
- [x] 2b. All communities (`short-heritage/communities.json`)
- [x] 2c. All campaign rules (owner decision: Witherwild class/ancestry/community notes are creator-only, not printed)
- [x] 2d. Domain cards, one domain per step, alphabetical, all 10 drafted (owner reviews at the end; review files `TestArtifacts/short-review/domain-<id>.md`) (Arcana, Blade, Bone, Codex, Dread, Grace, Midnight, Sage, Splendor, Valor) via `short-heritage/domains/<domain>.json`, each its own owner review

## Series 8: Druid forms page
Status: step 1 done, pending owner review.
1. [x] Print all 24 Beastforms (Tier <= character's tier) as their own page after the domain cards, Druid main class only. Derived stats per form (trait total, Evasion, thresholds, Proficiency dice for damage) computed against the character's own sheet, not raw SRD text. Legendary Beast / Mythic Beast (upgrade templates, no fixed stats) print as text only.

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
Status: steps 1-5 done 2026-12-02 (owner picked frame A); step 6 tests done, owner live check pending.
First series of the app version (outline in `long-term-to-do.md`): an installable web app with Characters / Create / Tracker / Wiki tabs. This series builds only the frame; existing screens move inside it unchanged. Out of scope: save library changes, wiki content, tracker (later series). PDF printing stays as is.
1. [x] Layout sketch (owner picked A, 2026-12-02: bottom tabs on phone, tabs in the header on desktop): two or three frame options as one static page (`TestArtifacts/s17-frame/options.html`) at phone and desktop widths, light and dark. Owner picks by letter. No `src/` changes.
2. [x] Routes (done 2026-12-02; also `#/create/<id>` for the level 1 wizard and `#/characters/<id>/level-up`; level 1 ids redirect to the creator, level 2+ to the view; new characters and ships save at once; Tracker/Wiki show a one-line placeholder until step 4): hash routes (`#/characters`, `#/characters/<id>`, `#/create`, `#/ships/<id>`, `#/tracker`, `#/wiki`) replace the `Screen` state in `src/App.tsx`. Browser Back works; a refresh reopens the same character or ship. Parse/format lives in `src/ui/routes.ts` with unit tests. Autosave-on-leave behaviour (`home`, `shipHome`) is kept.
3. [x] Frame (done 2026-12-02: `src/ui/Frame.tsx`, nav helpers in `src/ui/nav.ts`; Start splits into the Characters tab (saved lists, import, "+ New") and the Create tab (new character, new ship); the theme toggle moved into the header; LevelUp keeps its Cancel button; on phones the Back/Next row of the character wizard, ship wizard and level-up is pinned just above the tab bar (`.step-nav`, owner OK 2026-12-02)): tab bar (bottom on phones, top on desktop) and a header with save status and the theme toggle. Start, Wizard, CharacterView, LevelUp and ShipWizard render inside it; their own Home buttons give way to the tabs.
4. [x] Tracker and Wiki tabs (done 2026-12-02: `src/ui/ComingSoon.tsx`) as placeholders ("coming in a later series"), each with a row in `Docs/deferred-queue.md`.
5. [x] Install and offline (done 2026-12-02: navigations get the cached app shell; cache lookups ignore `Vary`, which had broken offline script/CSS loads since the worker was added; app icon drawn in `scripts/app-icons/icon.svg`, PNGs by `node scripts/app-icons/make-app-icons.mjs`; manifest has PNG and maskable icons, `start_url` `./#/characters`; `src/ui/InstallButton.tsx` in the header; checked offline on `vite preview` (launch config `built`), not yet on a device): `sw.js` serves every route offline; manifest `start_url`, `display` and icons checked; an Install button where the browser offers one.
6. [~] Tests tagged `[s17]`, `Run-All-Tests.bat`, owner live check on a phone and a desktop (also closes the long-term "service worker offline install" live check if done on a device).
   - Done 2026-12-02: 18 `[s17]` tests (`tests/routes.test.ts`, `tests/app-shell.test.ts`: routes, history depth/Back, manifest and icons, service worker shell/Vary/install list); `Run-All-Tests.bat` 132 passed, 0 failed (`TestArtifacts/2026-12-03T04-51-37/report.html`).
   - Owner live check (needs the series committed and pushed; a phone cannot install from a LAN `http://` address):
     1. Phone: tabs along the bottom; Back/Next pinned above them while creating; header shows name, Saved and theme.
     2. Phone: browser Back between screens; pull-to-refresh on a character reopens it.
     3. Phone: install (Android: Install button or browser menu; iPhone: Share > Add to Home Screen); home-screen icon is the dagger-heart; it opens on Characters with no browser bar.
     4. Phone: airplane mode, open the installed app, open a saved character, make a PDF.
     5. Desktop: tabs in the header; Install button in Chrome/Edge; installed window opens on Characters.
     6. Desktop: Tracker and Wiki tabs show the "coming in a later series" panels.

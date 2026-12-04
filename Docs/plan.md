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
Status: steps 1-5 done 2026-12-03 (owner picked A); step 6: tests pass (137), pushed as 522880d and live 2026-12-04; waiting on the owner live check (phone and desktop).
App-version series (3) from `long-term-to-do.md`: the Wiki tab becomes a rules wiki inside the app, built from `Daggerheart SRD Files/` and the Starheart pack, with search and keyword links. Works offline (the service worker already caches every built file). Replaces the `ComingSoon` wiki panel (row in `Docs/deferred-queue.md`). Owner decisions 2026-12-03: D1 A, everything the rules reference has (SRD incl. adversaries, environments, GM guidance, plus Starheart); D2 B, no added keyword links inside wiki text, only the links the sources already have; D3 A, links from the character page and creator into the wiki, including the keywords on domain cards; links look innocuous (no bright link colour, they read as normal text with a light underline); D4 B, the wiki replaces the standalone `Docs/exports/rules-reference.html`, which is retired.
Out of scope: editing rules text, homebrew/custom-pack pages (Series 6), the tracker.
Wiki builder: `scripts/wiki/build-wiki.mjs` (was the rules-reference script) writes `src/wiki/wiki.json`.
1. [x] Layout sketch (owner picked A "all the way", 2026-12-03: contents tree with search on top; pages read like the SRD files, a domain page lists its cards as headed sections; phone has an "On this page" jump button; desktop has contents left, page centre, "On this page" right. Link look as sketched: text colour, faint underline): two or three wiki options as one static page (`TestArtifacts/s19-wiki/options.html`) at phone and desktop widths, light and dark: contents, search, a rules page, a card page. Owner picks by letter. No `src/` changes.
2. [x] Wiki builder (done 2026-12-03: `scripts/wiki/build-wiki.mjs` writes `src/wiki/wiki.json`, about 1.6 MB, 469 SRD + 27 Starheart pages, one page per line `{id, title, group, html, toc}`; links are app routes `#/wiki/<page>[/<section>]`, heading element ids `<page>--<section>`; unresolvable links render as plain text; search text is built in the app from the HTML, not stored twice; `Docs/exports/rules-reference.html` deleted; 4 `[s19]` tests in `tests/wiki-data.test.ts`: fresh against sources, unique ids, all 1,033 links resolve, contents match heading ids. Nothing in the app reads the file yet (step 3). The old reference's Starheart ship archetype filter buttons are runtime code, to port in step 3): the rules-reference script writes the app's wiki data file (page id, title, group, HTML, search text) instead of the standalone HTML; `Docs/exports/rules-reference.html` is deleted and docs that point at it are updated (D4 B). The data file loads only when the Wiki tab opens, so the rest of the app stays as fast as now. Test that the data file matches the sources (stale data fails the harness).
3. [x] Wiki tab (done 2026-12-03: `src/ui/Wiki.tsx` replaces the ComingSoon wiki panel; `src/wiki/load.ts` fetches `wiki.json` as a hashed asset on first open (in the offline file list, 1.6 MB, 359 KB gzipped); `src/wiki/tree.ts` contents tree, open-path and On this page rules; `src/wiki/archetypeFilter.ts` ported; routes `{kind:'wiki', page?, section?}`; in-page links go through the app router so Back counts them; desktop: sticky contents left, page, On this page right (below 1180px it becomes a drop-down); phone: #/wiki is the contents, a page shows "‹ Contents", crumbs and the On this page drop-down. Tests: `tests/wiki-tab.test.ts` 5 `[s19]`. Checked live at 1400px and phone width: contents, page links, Back, section jumps, archetype filter, unknown page message. Also: load `wiki.json` only when the tab opens, as a hashed asset so the offline cache picks it up; port the ship archetype filter on Ships and Ship Creation): routes `#/wiki` (contents) and `#/wiki/<page>` (one page, with `#/wiki/<page>/<section>` for headings); links between pages stay in the app; browser Back works; works offline.
4. [x] Search: titles first, then text; results show the matching line; `/` focuses the box on desktop.
   Done: `src/wiki/search.ts` (titles, then headings, then one text result per page; a line starting with the query, such as "Breached: ...", ranks first; curly and straight apostrophes match). Box at the top of the contents; results replace the tree while it has text and stay after opening one (phone: "‹ Contents" returns to them). Enter opens the first result, Escape clears. 7 tests in `tests/wiki-search.test.ts`.
5. [x] Links into the wiki (D3 A): on the character page and in the creator, card, feature, class, ancestry, community, weapon and armor names, open their wiki page. Game terms in card and feature text on the character page (conditions such as Vulnerable, Restrained, Hidden, plus Starheart terms such as Reload and Breached; owner 2026-12-03) link to where the wiki defines them; a term with no defining place gets one (a short glossary section) rather than no link. Links look innocuous.
   Done: the builder also writes `src/wiki/links.json` (`scripts/wiki/links.mjs`, about 100 KB, 20 KB gzipped, in the main bundle): every class, subclass, ancestry, community, domain, card (domain and ship), weapon/armor/item and feature in the packs mapped to its wiki place, by name; only "Warlock: Note" and western Dynamite have none. Definitions ("Name: ...") and table rows now carry ids so links can land on a feature, keyword or weapon row. Terms are listed in `scripts/wiki/terms.json` (conditions, temporarily, special rolls, range words, Armor Slots) plus every keyword on Ship Keywords (Breached, Reload Tokens, Locked, ...); every term has a home in the wiki, so no glossary page was needed. Each term links once per card. Where: creator details drop-downs ("<name> in the rules wiki", linked feature names, linked terms), a small "Rules" link on each weapon and armor row, Review names, level-up picks, ship cards, and the class name on the character page. Change from the plan: outside the Wiki tab a link opens the rule in a panel over the page ("Open in the wiki" goes to the full page), because leaving the creator or level up loses their place; the wiki tints the spot a link lands on. The character page (level 2 and up) gained a "Cards and features" section (owner 2026-12-04, A): the full rules text of the heritage, class, subclass, multiclass and domain card features the sheet prints, in sheet order, each group collapsed, with names and terms linked (`src/ui/CharacterRules.tsx`, data in `src/ui/ruleGroups.ts`). Tests: `tests/wiki-links.test.ts` 5 and `tests/character-rules.test.ts` 2, all `[s19]`.
6. [ ] Tests tagged `[s19]`, `Run-All-Tests.bat`, owner live check on a phone and a desktop (needs the series committed and pushed).

## Series 20: Consumables in the gear dialog
Status: steps 1-4 done 2026-12-04; committed and pushed; step 5 waits on the owner live check.
The character page gear dialog lets a player add pack consumables, and the PDF prints each held consumable with its rules text. Owner decisions 2026-12-04: D1, the rules print on the inventory page, next to the consumable (each item with rules text gets its own line under the Kit line); D2 A, SRD wording verbatim for now (no `short` exists for the 120 SRD consumables; the sheet reads `short` from the pack once it does); D3 A, all 120 SRD consumables (core set and Hope & Fear expansion) plus frame pool additions such as Western Dynamite; D4 B, with the Starheart Consumables option on, the dialog offers the Starheart list instead (by type, numbered).
Out of scope: condensed `short` wording for the SRD consumables (long-term to-do), consumable counts in the play tracker.
1. [x] Engine: `consumableChoices(setup)` and `ruledItem()` in `src/engine/rules.ts` (rules read from the pack by `entryId`, else the stored text); `addConsumable()` in `src/engine/gear.ts` (a second pick raises the count; the creator's hand-typed Minor Health Potion becomes the pack item). `DerivedStats.inventory` splits plain kit lines from items with rules. Save format unchanged (`GearItem` already had `entryId` and `rules`).
2. [x] Gear dialog (`src/ui/GearPanel.tsx`): "Add a consumable" drop-down grouped by set (or Starheart type); pack items show their name as a wiki link (not editable), the count box and Remove as before, rules text under the row. The summary lists names and counts only.
3. [x] PDF page 2 (`src/pdf/sheet.ts`): Kit line keeps the plain items; each item with rules text prints on its own line, "Stride Potion (x2): rules" (Starheart: "Displacement Token (Cypher 2): rules"). The Starheart reference pages are unchanged. Owner 2026-12-04: the gear prints in two equal columns split at the exact middle of the section, no rule between them; entries stay whole and the split keeps the taller column as short as it can be; frame choices and notes stay full width below.
4. [x] Tests: `tests/consumables-gear.test.ts`, 5 `[s20]`. Checked live in the dev preview: picked, removed and saved consumables on a level 2 character; the sheet preview's page 2 shows each one with its rules.
5. [ ] Owner live check after commit and push.

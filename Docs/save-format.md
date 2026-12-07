# Save format (Series 18)

Draft for owner OK before any code (Series 18 step 1). Owner decisions 2026-12-03: gear is one inventory per character (D1 A); no portraits this series (D2); Archive hides and can be undone, Delete stays separate (D3); an import that clashes asks the user what to do (D4).

## Records today (unchanged by this series)
All saves live in one IndexedDB key-value store (`idb-keyval`), one record per key.
- `character:<versionId>`: one saved level of a character (schema 2). Every level of one character shares a `lineageId`; `parentId` points at the level it came from. Holds build choices, including the gear picked in the creator (`choices.equipmentIds`, `creation.potion/potion2/consumables/classItem`).
- `ship:<shipId>`: one ship (its own schema). `characterLineageId` links it to a character; deleting a character unlinks its ships, never deletes them.

## New: one record per character, `lineage:<lineageId>`
Shared by every level of the character, so a level-up never copies it and the tracker (later series) has one place to write.
```
{ kind: 'lineage', schemaVersion: 1, lineageId, updatedAt,
  archived: boolean,
  gear: Gear | null }
```
- The record is made only when it is first needed (first archive or first gear edit). Characters without one behave exactly as today, so existing saves need no migration and stay schema 2.
- Deleting a character deletes its lineage record too.

## Gear (D1 A)
```
Gear = {
  armorId: string | null,                       // pack entry id
  weapons: { entryId: string, equipped: boolean }[],   // equipped ones fill the weapon boxes; the entry's own slot says primary, secondary or wheelchair
  items: { name: string, qty: number, entryId?: string, rules?: string }[],
  currency: { name: string, amount: number }    // "Gold (handfuls)" or the frame's currency
}
```
- While `gear` is null, the sheet, the character page and the PDF read the creator's picks as today.
- The first gear edit copies those picks into `gear`: armor, weapons (equipped as picked), and every kit line the sheet prints now (torch, rope, basic supplies, potions or stims, consumables, class item, frame grants) as items. From then on, `gear` is what prints.
- Every level reads the same `gear`, so printing an older level prints today's gear.
- If a level 1 character goes back to the creator's Equipment step after gear was edited, that step offers "Reset gear to these picks" instead of changing gear silently.
- Stats that come from gear (armor score, thresholds, weapon attack and damage, number-changing gear features) follow the armor and equipped weapons. Carried weapons print in the kit as "Name (carried)".
- Kit lines: "Name (rules)", plus "(x3)" when more than one is held; items at 0 drop off the sheet. Gold fills that many handful/bag/chest shapes (10 handfuls = 1 bag, 10 bags = 1 chest).
- Changed during step 3 (2026-12-03): weapons carry `equipped: true/false` instead of a primary/secondary/carried slot, because each weapon entry already says which slot it fills (including wheelchair weapons and four-armed secondaries).

## Archive (D3)
- Characters: `archived` on the lineage record. Ships: an optional `archived` flag on the ship record (no ship schema change; missing means false).
- Archived items leave the Characters list and show in an Archived section, with Restore and Delete. Delete still asks first and is permanent. Delete is only offered there (step 4), so removing something takes Archive, then Delete.
- An archived character's linked ships stay as they are, linked.

## Duplicate
- Character: copies every level (new version ids, new `lineageId`, `parentId` links rewired to the copies) and the lineage record (gear and all, `archived` off). Name gets " (copy)". Linked ships are not copied; duplicate a ship on its own if wanted.
- Ship: copies the ship with new ids, " (copy)" on the name, unlinked.

## Export file
One shape for a single character and for the whole library:
```
{ kind: 'dh-library', formatVersion: 1, exportedAt,
  characters: Character[],   // every level of each character included
  lineages: LineageRecord[],
  ships: Ship[] }
```
- Export one character: all its levels, its lineage record, its linked ships.
- Export all: everything, archived items included.
- File names: `<name>.dh.json` and `daggerheart-library-<date>.dh.json`.
- Import still accepts the old files (one level, or one ship).

## Import (D4)
- The whole file is checked first; if anything in it is invalid, nothing is saved and the error says which item.
- A clash is a character whose `lineageId` is already saved, or a ship whose id is already saved. For each clash the app asks, showing both names and last-saved dates: **Replace** (the file's copy wins: every saved level of that character is swapped for the file's), **Keep both** (the file's copy is saved with new ids and " (imported)" on the name; links inside the file follow the new ids), or **Skip**. A "do this for the rest" box answers the remaining clashes.
- Items without a clash are saved as they are.
- A clash also counts when a saved character shares any level id with the file (so a level can never be overwritten silently).
- Saving stamps the import time as last-saved, as any save does.
- An older one-item file with no clash opens the item straight away, as before; a library file reports what it did ("Imported: 2 added, 1 replaced...").

## Keeping saves safe
- After the first save, the app asks the browser to keep its storage (`navigator.storage.persist()`), so the browser doesn't clear an installed app's saves when space runs low. If the browser says no, the Characters page suggests exporting a backup now and then.

## Play state (Series 21 tracker)
Owner decisions 2026-12-04: one set of marks per character, kept through level ups (D1 A); loose, no undo or history, only snapshots the player saves (D2); the tracker keeps its own counts and the printed sheet never shows them (D3 B); ships too (D4 B).
```
PlayState = {
  values: { [trackKey]: number },   // whole numbers; a key with no value reads as the track's start
  conditions: string[],             // Hidden, Restrained, Vulnerable, or any free text
  vault?: string[],                 // Series 22: domain card ids the player moved to the vault (characters only)
  names?: { [trackKey]: string[] },  // Series 26: written names by slot (Cataloger); the track's value is the current slot, 0 = none
  snapshots: { id, name, savedAt, values, conditions, vault?, names? }[]   // newest first
}
```
- Characters: optional `play` on the lineage record. Ships: optional `play` on the ship record. Missing means nothing marked, so no schema change and no migration; an older app copy ignores the field.
- Track keys (`src/engine/play.ts`): `hp`, `stress`, `hope`, `armor`, `gold`, `item:<entryId or name>`, `res:<tracker label>`, `count:<label>`, `play:<playTracker id>`, `companion-stress`, `frame:<tracker id>`, `card:<cardId>:<tracker id>`; ships `hp:<system>`, `stress`, `token:analysis|power`, `reload:<cardId>`, `tokens:<cardId>`, `use:<cardId>`. Limits are read from the sheet each time (`sheetView`, `shipStats`), so a level up or refit raises or lowers them; a stored value above a new limit reads as the limit.
- Boxes count marked slots from the left. Counts (gold, items, Junk Count) start at the gear's amount; changing one in the tracker never changes the gear (D3 B).
- Going back to a snapshot replaces the current values and conditions; the snapshot list stays.
- Export, import and Duplicate carry `play` with the record (a duplicate character gets a copy of the marks and snapshots). The ship store's `setPlay` reads the stored ship before writing, so an older copy of the ship held by another screen cannot undo other edits.
- Loadout and vault (Series 22): only `vault` is stored, and only once the player moves a card. The loadout is every held domain card not in it, in the order gained, up to five; cards past five show in the vault (a card gained with a full loadout). Moving a card stores the vault whole, so a slot left open stays open. Snapshots carry it; a snapshot without it leaves the default split on going back. The printed sheet ignores it (owner D3).
- Rests (Series 22) store nothing of their own: Short rest, Long rest and Refuel set the matching use boxes to 0 in `values` ("Once per rest", "Once per long rest", "Once per Refuel").

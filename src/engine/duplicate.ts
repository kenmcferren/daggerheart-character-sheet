import type { Character } from './character'
import type { Ship } from './ship'
import type { CharacterStore, ShipStore } from './saves'
import type { LineageStore } from './library'

const newId = () => globalThis.crypto.randomUUID()

/**
 * Copies a character (Series 18, `Docs/save-format.md`): every saved level with new ids and a new lineage,
 * parent links rewired to the copies, its gear and tracker marks, " (copy)" on the name, not archived. Linked ships are not copied.
 * Returns the copy's newest level.
 */
export async function duplicateCharacter(chars: CharacterStore, lineages: LineageStore, lineageId: string, makeId: () => string = newId): Promise<Character> {
  const versions = await chars.versionsOf(lineageId)
  if (!versions.length) throw new Error(`No character "${lineageId}"`)
  const lineage = makeId()
  const ids = new Map(versions.map((v) => [v.id, makeId()]))
  const copies = versions.map((v) => ({ ...structuredClone(v), id: ids.get(v.id)!, lineageId: lineage, parentId: v.parentId ? ids.get(v.parentId) ?? null : null, name: `${v.name || 'Unnamed character'} (copy)` }))
  const saved: Character[] = []
  for (const c of copies) saved.push(await chars.save(c))
  const rec = await lineages.load(lineageId)
  if (rec?.gear || rec?.play) await lineages.update(lineage, (r) => ({ ...r, gear: rec.gear ? structuredClone(rec.gear) : null, ...(rec.play ? { play: structuredClone(rec.play) } : {}) }))
  return saved.sort((a, b) => b.level - a.level)[0]
}

/** Copies a ship: new ids, " (copy)" on the name, unlinked from any pilot, not archived. */
export async function duplicateShip(ships: ShipStore, shipId: string, makeId: () => string = newId): Promise<Ship> {
  const s = await ships.load(shipId)
  if (!s) throw new Error(`No ship "${shipId}"`)
  const id = makeId()
  return ships.save({ ...structuredClone(s), id, lineageId: id, parentId: null, characterLineageId: null, archived: false, name: `${s.name || 'Unnamed ship'} (copy)` })
}

import { describe, it, expect, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { newCharacter, creationOf, type Character } from '../src/engine/character'
import { buildCreation, type CreationSetup } from '../src/engine/creation'
import { deriveStats } from '../src/engine/rules'
import { gearFromPicks, seedGear, withGear } from '../src/engine/gear'
import { duplicateCharacter, duplicateShip } from '../src/engine/duplicate'
import { applyImport, exportCharacterFile, exportLibraryFile, fileName, fileText, findClashes, readImport } from '../src/engine/libraryFile'
import { goldHeld } from '../src/pdf/sheet'
import { ARMS } from './lib/packs'
import { CharacterStore, ShipStore, type KeyValueStore } from '../src/engine/saves'
import { LineageStore, newLineage, validateLineage, LineageError, type Gear } from '../src/engine/library'
import { newShip, validateShip, type ShipRules } from '../src/engine/ship'
import { keepStorage, resetKeepStorage } from '../src/engine/idbStore'

function memoryStore(): KeyValueStore & { map: Map<string, unknown> } {
  const map = new Map<string, unknown>()
  return {
    map,
    get: async (k) => map.get(k),
    set: async (k, v) => void map.set(k, structuredClone(v)),
    del: async (k) => void map.delete(k),
    keys: async () => [...map.keys()],
  }
}

const gear: Gear = {
  armorId: 'gambeson-armor',
  weapons: [{ entryId: 'broadsword', equipped: true }, { entryId: 'shortsword', equipped: false }],
  items: [{ name: 'A torch', qty: 1 }, { name: 'Minor Health Potion', qty: 2, rules: 'clear 1d4 Hit Points' }],
  currency: { name: 'Gold (handfuls)', amount: 1 },
}

describe('[s18] Character library records', () => {
  let kv: ReturnType<typeof memoryStore>
  let lib: LineageStore
  beforeEach(() => { kv = memoryStore(); lib = new LineageStore(kv, () => '2026-12-03T00:00:00.000Z') })

  it('a character without a record reads as not archived with no gear, and reading writes nothing', async () => {
    expect(await lib.get('L1')).toMatchObject({ lineageId: 'L1', archived: false, gear: null })
    expect(await lib.load('L1')).toBeNull()
    expect(kv.map.size).toBe(0)
  })

  it('archive and gear edits make the record on first need and keep each other', async () => {
    await lib.setArchived('L1', true)
    await lib.setGear('L1', gear)
    expect(kv.map.get('lineage:L1')).toMatchObject({ kind: 'lineage', archived: true, gear, updatedAt: '2026-12-03T00:00:00.000Z' })
    await lib.setArchived('L1', false)
    expect((await lib.load('L1'))?.gear).toEqual(gear)
  })

  it('rejects malformed records and gear, and refuses to save them', async () => {
    expect(() => validateLineage({ kind: 'character' })).toThrow(LineageError)
    expect(() => validateLineage({ ...newLineage('L1'), schemaVersion: 9 })).toThrow(/schemaVersion/)
    expect(() => validateLineage({ ...newLineage('L1'), archived: 'yes' })).toThrow(/archived/)
    expect(() => validateLineage({ ...newLineage('L1'), gear: { ...gear, weapons: [{ entryId: 'x', equipped: 'yes' }] } })).toThrow(/weapons/)
    expect(() => validateLineage({ ...newLineage('L1'), gear: { ...gear, items: [{ name: 'Rope', qty: -1 }] } })).toThrow(/items/)
    expect(() => validateLineage({ ...newLineage('L1'), gear: { ...gear, currency: { name: 'Gold', amount: NaN } } })).toThrow(/currency/)
    await expect(lib.setGear('L1', { ...gear, armorId: 3 } as unknown as Gear)).rejects.toThrow(/armorId/)
    expect(kv.map.size).toBe(0)
  })

  it('lists every record and reports corrupt ones without failing', async () => {
    await lib.setArchived('L1', true)
    kv.map.set('lineage:L2', { kind: 'lineage', junk: true })
    const { records, corruptIds } = await lib.all()
    expect([...records.keys()]).toEqual(['L1'])
    expect(corruptIds).toEqual(['L2'])
  })

  it('character and ship lists never see the library records', async () => {
    const chars = new CharacterStore(kv)
    await chars.save(newCharacter('c1'))
    await lib.setArchived('c1', true)
    expect((await chars.list())).toMatchObject({ corruptIds: [] })
    expect((await new ShipStore(kv).list())).toMatchObject({ ships: [], corruptIds: [] })
  })

  it('deleting a character deletes its record; other characters keep theirs', async () => {
    const chars = new CharacterStore(kv)
    const a = newCharacter('a1'), b = newCharacter('b1')
    await chars.save(a); await chars.save({ ...a, id: 'a2', parentId: 'a1' }); await chars.save(b)
    await lib.setGear(a.lineageId, gear); await lib.setGear(b.lineageId, gear)
    await chars.removeLineage(a.lineageId)
    expect(await lib.load(a.lineageId)).toBeNull()
    expect(await lib.load(b.lineageId)).not.toBeNull()
    expect((await chars.list()).characters.map((c) => c.id)).toEqual(['b1'])
  })
})

describe('[s18] Ship archive flag', () => {
  it('older ship saves without the flag still load; archive and restore keep everything else', async () => {
    const ships = new ShipStore(memoryStore())
    const s = newShip('s1', 'flier', { startingSizes: { flier: 2, hub: 4 } } as ShipRules)
    expect(validateShip(s).archived).toBeUndefined()
    await ships.save(s)
    expect(await ships.setArchived('s1', true)).toMatchObject({ archived: true, role: 'flier', size: 2 })
    expect((await ships.load('s1'))?.archived).toBe(true)
    expect((await ships.setArchived('s1', false)).archived).toBe(false)
    await expect(ships.setArchived('nope', true)).rejects.toThrow(/No ship/)
    expect(() => validateShip({ ...s, archived: 'no' })).toThrow(/archived/)
  })
})

describe('[s18] Keep storage', () => {
  beforeEach(() => resetKeepStorage())

  it('asks the browser once, and not at all when storage is already kept', async () => {
    let asks = 0
    const storage = { persisted: async () => false, persist: async () => { asks++; return true } }
    expect(await keepStorage(storage)).toBe(true)
    expect(await keepStorage(storage)).toBe(true)
    expect(asks).toBe(1)
    resetKeepStorage()
    expect(await keepStorage({ persisted: async () => true, persist: async () => { asks++; return true } })).toBe(true)
    expect(asks).toBe(1)
  })

  it('reports a refusal, a missing API and an error without throwing', async () => {
    expect(await keepStorage({ persisted: async () => false, persist: async () => false })).toBe(false)
    resetKeepStorage()
    expect(await keepStorage(undefined)).toBeNull()
    resetKeepStorage()
    expect(await keepStorage({ persisted: async () => { throw new Error('x') }, persist: async () => true })).toBeNull()
  })
})

const core = JSON.parse(readFileSync('packs/core/srd-core.json', 'utf8'))
const frames = JSON.parse(readFileSync('packs/core/srd-frames.json', 'utf8'))

/** A level 1 Wizard with a primary, a secondary and armor picked in the creator. */
function picked(setup: CreationSetup): Character {
  const ch = newCharacter('g1', '2026-01-01T00:00:00.000Z')
  const eq = [...setup.registry.equipment.values()] as { id: string; weaponSlot?: string; tier?: number; burden?: string; category?: string }[]
  ch.choices.classId = 'wizard'
  ch.choices.subclassId = 'wizard.school-of-knowledge'
  ch.choices.ancestryId = 'human'
  ch.choices.communityId = 'wanderborne'
  ch.traits = { agility: 0, strength: 0, finesse: 1, instinct: -1, presence: 1, knowledge: 2 }
  const prim = eq.find((e) => e.weaponSlot === 'primary' && e.tier === 1 && e.burden === 'one-handed')!
  const sec = eq.find((e) => e.weaponSlot === 'secondary' && e.tier === 1)!
  const armor = eq.find((e) => e.category === 'armor' && e.tier === 1)!
  ch.choices.equipmentIds = [prim.id, sec.id, armor.id]
  ch.creation = { ...creationOf(ch), potion: 'health', classItem: 'A book' }
  return ch
}

describe('[s18] Gear', () => {
  const setup = buildCreation([core, frames, ...ARMS])
  const ch = picked(setup)
  const [prim, sec, armor] = ch.choices.equipmentIds

  it('the first edit starts from the creator picks: same kit lines, same currency', () => {
    const g = seedGear(ch, setup)
    expect(g.armorId).toBe(armor)
    expect(g.weapons).toEqual([{ entryId: prim, equipped: true }, { entryId: sec, equipped: true }])
    expect(g.currency).toEqual({ name: 'Gold (handfuls)', amount: 1 })
    const before = deriveStats(ch, setup).kit.filter((k) => k !== 'A handful of gold')
    expect(deriveStats(withGear(ch, g), setup).kit).toEqual(before)
    expect(validateLineage({ ...newLineage('L'), gear: g }).gear).toEqual(g)
  })

  it('the sheet prints the gear: equipped gear sets the stats, carried weapons and counts go in the kit, used-up items drop out', () => {
    const plainArmor = ([...setup.registry.equipment.values()] as { id: string; category?: string; tier?: number }[]).filter((e) => e.category === 'armor' && e.tier === 1)[1].id
    const g: Gear = { ...seedGear(ch, setup), armorId: plainArmor, weapons: [{ entryId: prim, equipped: true }, { entryId: sec, equipped: false }] }
    g.items = [{ name: 'Minor Health Potion', qty: 3, rules: 'clear 1d4 Hit Points' }, { name: 'A torch', qty: 0 }]
    g.currency = { name: 'Gold (handfuls)', amount: 23 }
    const shown = withGear(ch, g)
    expect(shown.choices.equipmentIds).toEqual([prim, plainArmor])
    const st = deriveStats(shown, setup)
    expect(st.kit).toEqual(['Minor Health Potion (clear 1d4 Hit Points) (x3)', `${(setup.registry.equipment.get(sec) as { name: string }).name} (carried)`])
    expect(st.currency.amount).toBe(23)
    expect(st.armorScore).toBe(deriveStats({ ...ch, choices: { ...ch.choices, equipmentIds: [prim, plainArmor] } }, setup).armorScore)
    expect(withGear(ch, null)).toBe(ch)
  })

  it('picks from the creator picker come back as armor and equipped weapons; carried weapons stay unless now equipped', () => {
    const g: Gear = { ...seedGear(ch, setup), weapons: [{ entryId: prim, equipped: true }, { entryId: sec, equipped: false }, { entryId: 'x.club', equipped: false }] }
    expect(gearFromPicks(g, [sec], setup)).toMatchObject({ armorId: null, weapons: [{ entryId: sec, equipped: true }, { entryId: 'x.club', equipped: false }] })
    expect(gearFromPicks(g, [prim, armor], setup).armorId).toBe(armor)
  })

  it('gear never gets saved into a version', async () => {
    const kv = memoryStore()
    await new CharacterStore(kv).save(withGear(ch, seedGear(ch, setup)))
    expect(kv.map.get('character:g1')).not.toHaveProperty('gear')
  })

  it('gold on the sheet: 10 handfuls make a bag, 10 bags a chest, capped at the shapes printed', () => {
    expect(goldHeld(1)).toEqual({ Chest: 0, Bags: 0, Handfuls: 1 })
    expect(goldHeld(23)).toEqual({ Chest: 0, Bags: 2, Handfuls: 3 })
    expect(goldHeld(150)).toEqual({ Chest: 1, Bags: 5, Handfuls: 0 })
    expect(goldHeld(999)).toEqual({ Chest: 1, Bags: 10, Handfuls: 10 })
    expect(goldHeld(-2)).toEqual({ Chest: 0, Bags: 0, Handfuls: 0 })
  })
})

describe('[s18] Duplicate', () => {
  const ids = () => { let n = 0; return () => `new-${++n}` }

  it('copies every level with new ids and lineage, rewires parent links, copies gear, leaves the original alone', async () => {
    const kv = memoryStore()
    const chars = new CharacterStore(kv), lib = new LineageStore(kv)
    const a = { ...newCharacter('a1', '2026-01-01T00:00:00.000Z'), name: 'Ash' }
    await chars.save(a)
    await chars.save({ ...a, id: 'a2', parentId: 'a1', level: 1, createdAt: '2026-01-02T00:00:00.000Z' })
    await lib.setGear(a.lineageId, gear)
    await lib.setArchived(a.lineageId, true)
    const top = await duplicateCharacter(chars, lib, a.lineageId, ids())
    const copies = await chars.versionsOf('new-1')
    expect(copies.map((c) => [c.id, c.parentId, c.name])).toEqual([['new-2', null, 'Ash (copy)'], ['new-3', 'new-2', 'Ash (copy)']])
    expect(copies.map((c) => c.id)).toContain(top.id)
    expect(await lib.load('new-1')).toMatchObject({ archived: false, gear })
    expect((await chars.versionsOf(a.lineageId)).map((c) => c.name)).toEqual(['Ash', 'Ash'])
    await expect(duplicateCharacter(chars, lib, 'nope', ids())).rejects.toThrow(/No character/)
  })

  it('a character without gear copies without a library record', async () => {
    const kv = memoryStore()
    const chars = new CharacterStore(kv), lib = new LineageStore(kv)
    await chars.save(newCharacter('b1'))
    await duplicateCharacter(chars, lib, 'b1', ids())
    expect(await lib.load('new-1')).toBeNull()
  })

  it('copies a ship unlinked and not archived, keeping its build', async () => {
    const ships = new ShipStore(memoryStore())
    const s = { ...newShip('s1', 'hub', { startingSizes: { flier: 2, hub: 4 } } as ShipRules), name: 'Dawn', characterLineageId: 'L1', archived: true }
    await ships.save(s)
    const c = await duplicateShip(ships, 's1', ids())
    expect(c).toMatchObject({ id: 'new-1', lineageId: 'new-1', name: 'Dawn (copy)', characterLineageId: null, archived: false, role: 'hub', size: 4 })
    expect((await ships.load('s1'))?.name).toBe('Dawn')
    await expect(duplicateShip(ships, 'nope', ids())).rejects.toThrow(/No ship/)
  })
})

describe('[s18] Library files', () => {
  const ids = () => { let n = 0; return () => `new-${++n}` }
  const rules = { startingSizes: { flier: 2, hub: 4 } } as ShipRules
  async function library() {
    const kv = memoryStore()
    const s = { chars: new CharacterStore(kv), lineages: new LineageStore(kv), ships: new ShipStore(kv) }
    const a = { ...newCharacter('a1', '2026-01-01T00:00:00.000Z'), name: 'Ash' }
    await s.chars.save(a)
    await s.chars.save({ ...a, id: 'a2', parentId: 'a1', createdAt: '2026-01-02T00:00:00.000Z' })
    await s.lineages.setGear('a1', gear)
    await s.chars.save({ ...newCharacter('b1'), name: 'Bo' })
    await s.ships.save({ ...newShip('s1', 'flier', rules), name: 'Kite', characterLineageId: 'a1' })
    await s.ships.save({ ...newShip('s2', 'hub', rules), name: 'Home' })
    return { kv, s }
  }

  it('one character: every level, its gear and its linked ships; everything: all of it, in a file that reads back', async () => {
    const { s } = await library()
    const one = await exportCharacterFile(s, 'a1', '2026-12-03T10:00:00.000Z')
    expect(one.characters.map((c) => c.id).sort()).toEqual(['a1', 'a2'])
    expect(one.lineages.map((l) => l.gear)).toEqual([gear])
    expect(one.ships.map((x) => x.name)).toEqual(['Kite'])
    expect(fileName(one, false)).toBe('Ash.dh.json')
    const all = await exportLibraryFile(s, '2026-12-03T10:00:00.000Z')
    expect([all.characters.length, all.lineages.length, all.ships.length]).toEqual([3, 1, 2])
    expect(fileName(all, true)).toBe('daggerheart-library-2026-12-03.dh.json')
    expect(readImport(fileText(all))).toEqual(all)
    await expect(exportCharacterFile(s, 'nope')).rejects.toThrow(/No character/)
  })

  it('older one-item files still import, as a one-item library', () => {
    const c = newCharacter('old')
    expect(readImport(JSON.stringify(c))).toMatchObject({ characters: [{ id: 'old' }], ships: [], exportedAt: '' })
    const sh = newShip('olds', 'flier', rules)
    expect(readImport(JSON.stringify(sh))).toMatchObject({ characters: [], ships: [{ id: 'olds' }] })
  })

  it('a bad file is refused whole, naming the item with the problem', async () => {
    const { s } = await library()
    const all = await exportLibraryFile(s)
    expect(() => readImport('{nope')).toThrow(/not valid JSON/)
    expect(() => readImport(JSON.stringify({ ...all, formatVersion: 9 }))).toThrow(/newer version/)
    expect(() => readImport(JSON.stringify({ ...all, ships: [all.ships[0], { ...all.ships[1], size: -1 }] }))).toThrow(/Ship 2 \(Home\)/)
    expect(() => readImport(JSON.stringify({ ...all, characters: [{ ...all.characters[0], level: 99 }] }))).toThrow(/Character 1/)
  })

  it('into an empty library everything is added as it is, links kept', async () => {
    const { s } = await library()
    const file = await exportLibraryFile(s)
    const fresh = memoryStore()
    const t = { chars: new CharacterStore(fresh), lineages: new LineageStore(fresh), ships: new ShipStore(fresh) }
    expect(await findClashes(file, t)).toEqual([])
    expect(await applyImport(file, new Map(), t)).toMatchObject({ added: 4, replaced: 0, copied: 0, skipped: 0 })
    expect((await t.lineages.load('a1'))?.gear).toEqual(gear)
    expect((await t.ships.load('s1'))?.characterLineageId).toBe('a1')
  })

  it('clashes are found by character, by a shared level id, and by ship id', async () => {
    const { s } = await library()
    const file = await exportCharacterFile(s, 'a1')
    file.characters.push({ ...newCharacter('b1'), lineageId: 'other', name: 'Stranger' })
    const cl = await findClashes(file, s)
    expect(cl.map((c) => [c.key, c.name, c.savedName])).toEqual([['character:a1', 'Ash', 'Ash'], ['character:other', 'Stranger', 'Bo'], ['ship:s1', 'Kite', 'Kite']])
  })

  it('Keep both saves copies with new ids, and ships in the file follow their pilot', async () => {
    const { s } = await library()
    const file = await exportCharacterFile(s, 'a1')
    const r = await applyImport(file, new Map([['character:a1', 'keep'], ['ship:s1', 'keep']]), s, ids())
    expect(r).toMatchObject({ copied: 2, added: 0 })
    const copies = await s.chars.versionsOf('new-1')
    expect(copies.map((c) => [c.id, c.parentId, c.name])).toEqual([['new-2', null, 'Ash (imported)'], ['new-3', 'new-2', 'Ash (imported)']])
    expect((await s.lineages.load('new-1'))?.gear).toEqual(gear)
    expect(await s.ships.load('new-4')).toMatchObject({ name: 'Kite (imported)', characterLineageId: 'new-1' })
    expect((await s.chars.versionsOf('a1')).map((c) => c.name)).toEqual(['Ash', 'Ash'])
  })

  it('Replace swaps every saved level for the file\'s; Skip and no answer leave the saved one alone', async () => {
    const { s } = await library()
    const file = await exportCharacterFile(s, 'a1')
    file.characters = [{ ...file.characters[0], name: 'Ash v2' }]
    file.lineages = []
    file.ships = [{ ...file.ships[0], name: 'Kite v2' }]
    const r = await applyImport(file, new Map([['character:a1', 'replace']]), s, ids())
    expect(r).toMatchObject({ replaced: 1, skipped: 1 })
    expect((await s.chars.versionsOf('a1')).map((c) => [c.id, c.name])).toEqual([['a1', 'Ash v2']])
    expect(await s.lineages.load('a1')).toBeNull()
    expect((await s.ships.load('s1'))?.name).toBe('Kite')
    expect(await applyImport(file, new Map([['character:a1', 'skip'], ['ship:s1', 'replace']]), s)).toMatchObject({ skipped: 1, replaced: 1 })
    expect((await s.ships.load('s1'))?.name).toBe('Kite v2')
  })
})

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { buildCreation } from '../src/engine/creation'
import { seedGear } from '../src/engine/gear'
import { characterTracks, shipTracks } from '../src/engine/play'
import {
  deleteSnapshot, emptyPlay, playProblems, restoreSnapshot, saveSnapshot, setValue, tapBox, toggleCondition, valueOf, type PlayState, type Track,
} from '../src/engine/playState'
import { sheetView } from '../src/engine/sheetView'
import { loadPacks } from '../src/engine/packs'
import { CharacterStore, ShipStore, type KeyValueStore } from '../src/engine/saves'
import { LineageStore, newLineage, validateLineage, LineageError } from '../src/engine/library'
import { newShip, shipRulesFrom, shipStats, validateShip, ShipError, type Ship } from '../src/engine/ship'
import { duplicateCharacter } from '../src/engine/duplicate'
import { applyImport, exportCharacterFile, fileText, readImport } from '../src/engine/libraryFile'
import { formatRoute, parseRoute, routeForLevel, tabOf } from '../src/ui/routes'
import { equipped, level1 } from './lib/levelup-paths'
import { ARMS, SF_ARMS } from './lib/packs'

const pack = (f: string) => JSON.parse(readFileSync(`packs/core/${f}.json`, 'utf8'))
const setup = buildCreation([pack('srd-core'), pack('srd-frames'), ...ARMS])
const RULES = shipRulesFrom(loadPacks([pack('srd-core'), pack('srd-frames'), pack('starfinder'), ...ARMS, SF_ARMS]))!

function memoryStore(): KeyValueStore {
  const map = new Map<string, unknown>()
  return { get: async (k) => map.get(k), set: async (k, v) => void map.set(k, structuredClone(v)), del: async (k) => void map.delete(k), keys: async () => [...map.keys()] }
}
const stores = () => { const kv = memoryStore(); return { chars: new CharacterStore(kv), lineages: new LineageStore(kv), ships: new ShipStore(kv) } }
const track = (tracks: Track[], key: string) => { const t = tracks.find((x) => x.key === key); if (!t) throw new Error(`no track ${key}`); return t }

function ship(): Ship {
  const s = newShip('ship-1', 'flier', RULES, '2026-11-09T00:00:00.000Z')
  s.name = 'Kestrel'
  s.choices = {
    configurationId: 'interceptor', primaryTrait: 'agility', secondaryTrait: 'finesse', frameId: 'standard', domainIds: ['flesh', 'energy'],
    cardIds: ['prey-drive', 'writhe', 'self-repair', 'volley-fire', 'erratic-pulse', 'innervation', 'siphon-array'],
    freeHp: { transport: 1, weapons: 1, science: 0, engineering: 0 },
  }
  return s
}

describe('[s21] Play state: what a character or ship can count', () => {
  it('a character counts the sheet\'s slots, gold and each item from its gear, starting where the gear starts', () => {
    const ch = equipped()
    const tracks = characterTracks(ch, setup, null)
    const st = sheetView(ch, setup).stats
    expect(tracks.slice(0, 4).map((t) => [t.key, t.max])).toEqual([['hp', st.hitPoints], ['stress', st.stress], ['hope', 6], ['armor', st.armorScore]])
    const gear = seedGear(ch, setup)
    expect(track(tracks, 'gold').start).toBe(gear.currency.amount)
    for (const i of gear.items) expect(track(tracks, `item:${i.entryId ?? i.name}`)).toMatchObject({ kind: 'count', start: i.qty, max: null })
  })

  it('feature trackers and card trackers come from what the character holds', () => {
    const w = level1('warlock')
    expect(track(characterTracks(w, setup, null), 'res:Favor (max 6)')).toMatchObject({ section: 'features', kind: 'boxes', max: 6 })
    const ch = equipped()
    ch.choices.domainCardIds = [...ch.choices.domainCardIds, 'premonition']
    expect(track(characterTracks(ch, setup, null), 'card:premonition:premonition-use')).toMatchObject({ label: 'Premonition', note: 'Once per long rest', max: 1, wiki: { kind: 'card', name: 'Premonition' } })
  })

  it('a ship counts Hull Points per system, Stress and the tokens and limited uses on its cards', () => {
    const s = ship()
    const tracks = shipTracks(RULES, s)
    const st = shipStats(RULES, s)
    expect(tracks.filter((t) => t.key.startsWith('hp:')).map((t) => t.max)).toEqual(Object.values(st.hp).filter((n) => n > 0))
    expect(track(tracks, 'stress').max).toBe(st.stress)
    expect(track(tracks, 'use:self-repair')).toMatchObject({ section: 'tokens', max: 1, note: 'Once per Refuel' })
    for (const t of st.tokenTrackers) expect(track(tracks, `token:${t.token}`).max).toBe(t.max)
    const scr = { ...s, choices: { ...s.choices, cardIds: [...s.choices.cardIds.slice(0, 6), 'position-scrambler'] } }
    expect(track(shipTracks(RULES, scr), 'tokens:position-scrambler')).toMatchObject({ label: 'Position Scrambler', note: 'Scrambler Tokens', max: 3 })
  })

  it('core marks point at real rules pages in the wiki (Hit Points, Stress, Hope, Gold)', () => {
    const wiki = JSON.parse(readFileSync('src/wiki/wiki.json', 'utf8'))
    const pages: { id: string; html: string }[] = Array.isArray(wiki.pages ?? wiki) ? (wiki.pages ?? wiki) : Object.values(wiki.pages ?? wiki)
    const rules = characterTracks(equipped(), setup, null).filter((t) => t.rule).map((t) => [t.key, t.rule!])
    expect(rules.map(([k]) => k)).toEqual(['hp', 'stress', 'hope', 'gold'])
    for (const [, r] of rules) {
      const [page, section] = r.split('/')
      const p = pages.find((x) => x.id === page)
      expect(p, r).toBeTruthy()
      if (section) expect(p!.html, r).toContain(`id="${page}--${section}"`)
    }
  })

  it('rows of boxes with no boxes are left out (no armor, a ship with no frame yet)', () => {
    const ch = equipped()
    ch.choices.equipmentIds = ch.choices.equipmentIds.filter((id) => !(setup.registry.equipment.get(id) as { category?: string })?.category?.includes('armor'))
    expect(characterTracks(ch, setup, null).some((t) => t.key === 'armor')).toBe(false)
    const bare = { ...ship(), choices: { ...ship().choices, frameId: null } }
    expect(shipTracks(RULES, bare).every((t) => t.kind === 'count' || (t.max ?? 0) > 0)).toBe(true)
  })
})

describe('[s21] Play state: marks and snapshots', () => {
  const hp: Track = { key: 'hp', label: 'Hit Points', section: 'marks', kind: 'boxes', max: 6, start: 0 }
  const potion: Track = { key: 'item:p', label: 'Potion', section: 'items', kind: 'count', max: null, start: 2 }

  it('boxes mark from the left and clear the last one; values stay inside their limits', () => {
    let p = emptyPlay()
    p = tapBox(p, hp, 2)
    expect(valueOf(p, hp)).toBe(3)
    expect(valueOf(tapBox(p, hp, 2), hp)).toBe(2)
    expect(valueOf(setValue(p, hp, 99), hp)).toBe(6)
    expect(valueOf(setValue(p, hp, -3), hp)).toBe(0)
    expect(valueOf(setValue(p, hp, 5), { ...hp, max: 4 })).toBe(4)
    expect(valueOf(p, potion)).toBe(2)
    expect(valueOf(setValue(p, potion, 40), potion)).toBe(40)
  })

  it('conditions toggle, free text included; snapshots save, go back and delete', () => {
    let p = toggleCondition(toggleCondition(emptyPlay(), 'Vulnerable'), ' On fire ')
    expect(p.conditions).toEqual(['Vulnerable', 'On fire'])
    p = setValue(p, hp, 2)
    p = saveSnapshot(p, 'Before the vault', '2026-12-04T20:42:00Z', 's1')
    p = toggleCondition(setValue(p, hp, 5), 'Vulnerable')
    p = saveSnapshot(p, '', '2026-12-04T21:00:00Z', 's2')
    expect(p.snapshots.map((s) => s.name)).toEqual(['Saved state', 'Before the vault'])
    const back = restoreSnapshot(p, 's1')
    expect([valueOf(back, hp), back.conditions, back.snapshots.length]).toEqual([2, ['Vulnerable', 'On fire'], 2])
    expect(deleteSnapshot(back, 's2').snapshots.map((s) => s.id)).toEqual(['s1'])
    // A snapshot is a copy: marking after saving does not change it.
    expect(p.snapshots[1].values).toEqual({ hp: 2 })
  })

  it('checks the shape of stored play state', () => {
    expect(playProblems(emptyPlay())).toEqual([])
    expect(playProblems({ values: { hp: -1 }, conditions: [1], snapshots: [{ id: 's' }] })).toHaveLength(3)
    const rec = { ...newLineage('L1'), play: emptyPlay() }
    expect(validateLineage(rec)).toBe(rec)
    expect(() => validateLineage({ ...rec, play: { values: {} } })).toThrow(LineageError)
    expect(validateLineage(newLineage('L2')).play).toBeUndefined()
    expect(() => validateShip({ ...ship(), play: 'x' })).toThrow(ShipError)
  })
})

describe('[s21] Play state: saving, export, import and duplicate', () => {
  const marked = (): PlayState => saveSnapshot(toggleCondition(setValue(emptyPlay(), { key: 'hp', label: '', section: 'marks', kind: 'boxes', max: 6, start: 0 }, 3), 'Hidden'), 'Fight', '2026-12-04T20:00:00Z', 's1')

  it('a character keeps its marks beside its gear, and they travel with export, import and duplicate', async () => {
    const s = stores()
    const ch = await s.chars.save(equipped())
    await s.lineages.setGear(ch.lineageId, seedGear(ch, setup))
    await s.lineages.setPlay(ch.lineageId, marked())
    const rec = await s.lineages.get(ch.lineageId)
    expect([rec.gear !== null, rec.play?.values.hp, rec.play?.snapshots.length]).toEqual([true, 3, 1])

    const file = readImport(fileText(await exportCharacterFile(s, ch.lineageId)))
    const t = stores()
    await applyImport(file, new Map(), t)
    expect((await t.lineages.get(ch.lineageId)).play).toEqual(rec.play)

    const copy = await duplicateCharacter(s.chars, s.lineages, ch.lineageId)
    expect((await s.lineages.get(copy.lineageId)).play).toEqual(rec.play)
  })

  it('a ship keeps its marks on its own record; setPlay works from the stored ship', async () => {
    const s = stores()
    await s.ships.save(ship())
    await s.ships.save({ ...ship(), name: 'Renamed' })
    const out = await s.ships.setPlay('ship-1', marked())
    expect([out.name, out.play?.values.hp]).toEqual(['Renamed', 3])
    await expect(s.ships.setPlay('nope', marked())).rejects.toThrow(ShipError)
  })
})

describe('[s21] Tracker routes', () => {
  it('#/tracker opens the picker or the last one tracked; #/tracker/characters/<id> and #/tracker/ships/<id> open one', () => {
    expect(parseRoute('#/tracker')).toEqual({ kind: 'tracker' })
    expect(parseRoute('#/tracker/characters/L%201')).toEqual({ kind: 'tracker', character: 'L 1' })
    expect(formatRoute({ kind: 'tracker', character: 'L 1' })).toBe('#/tracker/characters/L%201')
    expect(parseRoute('#/tracker/characters')).toEqual({ kind: 'tracker' })
    expect(tabOf({ kind: 'tracker', character: 'x' })).toBe('tracker')
    expect(parseRoute('#/tracker/ships/s1')).toEqual({ kind: 'tracker', ship: 's1' })
    expect(formatRoute({ kind: 'tracker', ship: 's 1' })).toBe('#/tracker/ships/s%201')
  })

  it('a finished level 1 character opens on the character page like any level; one still being made opens in the creator', () => {
    expect(routeForLevel({ kind: 'character', id: 'c' }, 1, true)).toBeNull()
    expect(routeForLevel({ kind: 'character', id: 'c' }, 1, false)).toEqual({ kind: 'creating', id: 'c' })
    expect(routeForLevel({ kind: 'creating', id: 'c' }, 1, true)).toBeNull()
  })
})

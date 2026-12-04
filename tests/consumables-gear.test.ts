import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { buildCreation } from '../src/engine/creation'
import { creationOf } from '../src/engine/character'
import { consumableChoices, deriveStats } from '../src/engine/rules'
import { addConsumable, seedGear, withGear } from '../src/engine/gear'
import { gearProblems } from '../src/engine/library'
import { renderSheet, type SheetFonts } from '../src/pdf/sheet'
import { equipped } from './lib/levelup-paths'
import { withRecording, outside } from './lib/record'
import { ARMS, SF_ARMS } from './lib/packs'

const pack = (f: string) => JSON.parse(readFileSync(`packs/core/${f}.json`, 'utf8'))
const PACKS = [pack('srd-core'), pack('srd-frames'), pack('starfinder'), ...ARMS, SF_ARMS]
const plain = buildCreation(PACKS)
const western = buildCreation(PACKS, { supplements: ['western'] })
const starheart = buildCreation(PACKS, { supplements: ['starfinder-consumables'] })
const font = (f: string) => new Uint8Array(readFileSync(`assets/fonts/${f}`))
const fonts: SheetFonts = {
  body: font('source-sans-3-latin-400-normal.woff'), bold: font('source-sans-3-latin-700-normal.woff'),
  italic: font('source-sans-3-latin-400-italic.woff'), boldItalic: font('source-sans-3-latin-700-italic.woff'),
  heading: font('cinzel-latin-700-normal.woff'),
}
const hero = () => { const ch = equipped('wizard'); ch.creation = { ...creationOf(ch), potion: 'health', classItem: 'A book', experiences: ['Sailor', 'Liar'] }; return ch }
const pick = (s: typeof plain, name: string) => consumableChoices(s).find((c) => c.name === name)!

describe('[s20] Consumables in the gear dialog', () => {
  it('standard game: the 120 SRD consumables in two sets, A to Z, plus frame additions such as Western Dynamite', () => {
    const list = consumableChoices(plain)
    expect(list).toHaveLength(120)
    expect([...new Set(list.map((c) => c.group))]).toEqual(['Core set', 'Hope & Fear expansion'])
    expect(list.filter((c) => c.group === 'Core set')).toHaveLength(60)
    const core = list.filter((c) => c.group === 'Core set').map((c) => c.name)
    expect(core).toEqual([...core].sort((a, b) => a.localeCompare(b)))
    expect(list.every((c) => c.rules.trim())).toBe(true)
    const w = consumableChoices(western)
    expect(w).toHaveLength(121)
    expect(w.at(-1)).toMatchObject({ name: 'Dynamite', group: 'Western Campaigns' })
  })

  it('Starheart Consumables on: the Starheart list by type, in roll order, numbered', () => {
    const list = consumableChoices(starheart)
    expect(list).toHaveLength(120)
    expect([...new Set(list.map((c) => c.group))]).toEqual(['Cypher', 'Gadget', 'Ordnance', 'Stim'])
    expect(list[1]).toMatchObject({ label: '2. Displacement Token', group: 'Cypher' })
    expect(list[1].rules).toMatch(/^Cypher 2: /)
  })

  it('picking adds one, picking again raises the count, and the creator potion becomes the pack item; the gear still validates', () => {
    const g = seedGear(hero(), plain)
    addConsumable(g, pick(plain, 'Stride Potion'))
    addConsumable(g, pick(plain, 'Stride Potion'))
    addConsumable(g, pick(plain, 'Minor Health Potion'))
    expect(g.items.filter((i) => i.name === 'Stride Potion')).toEqual([{ name: 'Stride Potion', qty: 2, entryId: 'consumable.stride-potion', rules: 'You gain a +1 bonus to your next Agility Roll.' }])
    expect(g.items.filter((i) => /Minor Health Potion/.test(i.name))).toEqual([expect.objectContaining({ qty: 2, entryId: 'consumable.minor-health-potion' })])
    expect(gearProblems(g)).toEqual([])
  })

  it('the inventory prints held consumables on their own lines, rules read from the pack; plain items stay in the kit', () => {
    const ch = hero()
    const g = seedGear(ch, western)
    addConsumable(g, pick(western, 'Stride Potion'))
    addConsumable(g, pick(western, 'Dynamite'))
    g.items.find((i) => i.name === 'Stride Potion')!.rules = 'stale text from an older save'
    const inv = deriveStats(withGear(ch, g), western).inventory
    expect(inv.plain).toContain('A torch')
    expect(inv.plain.some((l) => /Potion|Dynamite/.test(l))).toBe(false)
    expect(inv.ruled.map((r) => r.name)).toEqual(['Minor Health Potion', 'Stride Potion', 'Dynamite'])
    expect(inv.ruled.find((r) => r.name === 'Stride Potion')?.rules).toBe('You gain a +1 bonus to your next Agility Roll.')
    expect(inv.ruled.find((r) => r.name === 'Dynamite')?.rules).toMatch(/^You can light this dynamite/)
    // Starheart items carry their type and number as a tag.
    const sg = seedGear(ch, starheart)
    addConsumable(sg, pick(starheart, 'Displacement Token'))
    expect(deriveStats(withGear(ch, sg), starheart).inventory.ruled.at(-1)).toMatchObject({ name: 'Displacement Token', tag: 'Cypher 2' })
  })

  it('the PDF prints each held consumable with its rules text, inside the margins', { timeout: 60000 }, async () => {
    const ch = hero()
    const g = seedGear(ch, plain)
    addConsumable(g, pick(plain, 'Stride Potion'))
    addConsumable(g, pick(plain, 'Stride Potion'))
    addConsumable(g, pick(plain, 'Blood of the Yorgi'))
    const marks = await withRecording(() => renderSheet(withGear(ch, g), plain, fonts))
    const text = marks.filter((m) => m.kind === 'text').map((m) => m.text).join(' ').replace(/\s+/g, ' ')
    expect(text).toContain('Stride Potion (x2): You gain a +1 bonus to your next Agility Roll.')
    expect(text).toContain('Blood of the Yorgi:')
    expect(marks.filter(outside)).toEqual([])
  })
})

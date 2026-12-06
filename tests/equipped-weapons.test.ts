import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { buildCreation } from '../src/engine/creation'
import type { Character } from '../src/engine/character'
import { withGear } from '../src/engine/gear'
import { sheetView } from '../src/engine/sheetView'
import { equippedWeapons } from '../src/engine/weapons'
import { equipped } from './lib/levelup-paths'
import { ARMS, SF_ARMS } from './lib/packs'

const pack = (f: string) => JSON.parse(readFileSync(`packs/core/${f}.json`, 'utf8'))
const PACKS = [pack('srd-core'), pack('srd-frames'), pack('starfinder'), ...ARMS, SF_ARMS]
const setup = buildCreation(PACKS)
const of = (ch: Character, s = setup) => equippedWeapons(ch, s, sheetView(ch, s))

/** The weapon lines shared by the printed sheet and the top of the tracker. */
describe('[evergreen] Equipped weapons', () => {
  it('gives name, trait with attack modifier, range and damage; Reliable counts in the attack', () => {
    const ch = equipped()
    ch.traits = { ...ch.traits, agility: 1 }
    ch.choices.equipmentIds = ['weapon.broadsword']
    expect(of(ch).primary).toMatchObject({ name: 'Broadsword', trait: 'Agility', attack: '+2', range: 'Melee', damage: 'd8', damageType: 'Physical', burden: 'One Handed' })
    expect(of(ch).secondaries).toEqual([])
    expect(of(ch).upgrades).toBeNull()
  })

  it('edited gear wins: only the equipped weapons show, carried ones do not', () => {
    const gear = { armorId: null, weapons: [{ entryId: 'weapon.broadsword', equipped: false }, { entryId: 'weapon.dagger', equipped: true }], items: [], currency: { name: 'Gold', amount: 1 } }
    expect(of(withGear(equipped(), gear as any)).primary?.name).toBe('Dagger')
    expect(of(withGear(equipped(), { ...gear, weapons: [] } as any)).primary).toBeUndefined()
  })

  it('Tech: the Iconic Weapon adds the level to damage and installed Augments to range and attack', () => {
    const tech = buildCreation(PACKS, { supplements: ['tech'] })
    const ch = equipped()
    ch.choices.equipmentIds = []
    ch.creation!.frameChoices = { 'iconic-weapon': { trait: 'knowledge', 'range-damage': 'far|d8+1', 'damage-type': 'tech', name: 'Arc rifle', augments: JSON.stringify({ scope: { crafted: true, installed: true } }) } } as any
    const w = of(ch, tech)
    expect(w.primary).toMatchObject({ name: 'Arc rifle', attack: '+2', range: 'Very Far', damage: 'd8+2' })
    expect(w.upgrades).toHaveLength(1)
  })
})

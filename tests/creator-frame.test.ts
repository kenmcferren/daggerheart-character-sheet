import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { buildCreation } from '../src/engine/creation'
import { newCharacter } from '../src/engine/character'
import { campaignLine, creationNumbers, creationPicks, shipPicks } from '../src/ui/stepPicks'
import { loadPacks } from '../src/engine/packs'
import { newShip, shipRulesFrom } from '../src/engine/ship'
import { equipped } from './lib/levelup-paths'
import { ARMS, SF_ARMS } from './lib/packs'

const pack = (f: string) => JSON.parse(readFileSync(`packs/core/${f}.json`, 'utf8'))
const RULES = shipRulesFrom(loadPacks([pack('srd-core'), pack('srd-frames'), pack('starfinder'), ...ARMS, SF_ARMS]))!
const setup = buildCreation([JSON.parse(readFileSync('packs/core/srd-core.json', 'utf8')), JSON.parse(readFileSync('packs/core/srd-frames.json', 'utf8')), ...ARMS])

describe('[s23] Creator step panel: picks and running numbers', () => {
  it('an empty character shows no picks and dashes for traits, with no numbers before a class', () => {
    const ch = newCharacter('n1', '2026-12-06T00:00:00.000Z')
    expect(creationPicks(ch, setup)).toEqual({})
    const n = creationNumbers(ch, setup)
    expect(n.traits.map(([, v]) => v)).toEqual(['–', '–', '–', '–', '–', '–'])
    expect(n.stats).toEqual([])
  })

  it('each step shows its pick; traits show the highest once all six are set, else how many', () => {
    const ch = equipped()
    ch.name = 'Ava'
    const p = creationPicks(ch, setup)
    expect(p).toMatchObject({ class: 'Wizard', ancestry: 'Human', community: 'Wanderborne', traits: 'Knowledge +2', background: 'Ava', experiences: 'Sailor, Liar' })
    expect(p.subclass).toBeTruthy()
    expect(p.equipment.split(', ')).toHaveLength(2)
    expect(p['domain-cards'].split(', ')).toHaveLength(2)
    expect(p.connections).toBeUndefined()
    ch.traits = { agility: 1, strength: 0 }
    expect(creationPicks(ch, setup).traits).toBe('2 of 6')
  })

  it('numbers follow the class; thresholds wait for armor', () => {
    const ch = equipped()
    const stats = Object.fromEntries(creationNumbers(ch, setup).stats)
    expect(Object.keys(stats)).toEqual(['Evasion', 'Hit Points', 'Stress', 'Hope', 'Thresholds'])
    expect(stats.Thresholds).toMatch(/^\d+ \/ \d+$/)
    ch.choices.equipmentIds = ch.choices.equipmentIds.slice(0, 1) // weapon only
    expect(Object.fromEntries(creationNumbers(ch, setup).stats).Thresholds).toBe('—')
  })
})

describe('[s23] Ship step picks and the Create tab options line', () => {
  it('a new ship shows no picks; a built one shows each step', () => {
    const s = newShip('ship-1', 'flier', RULES, '2026-12-06T00:00:00.000Z')
    expect(shipPicks(RULES, s)).toEqual({})
    s.name = 'Kestrel'
    s.choices = {
      configurationId: 'interceptor', primaryTrait: 'agility', secondaryTrait: 'finesse', frameId: 'standard', domainIds: ['flesh', 'energy'],
      cardIds: ['prey-drive', 'writhe', 'self-repair'], freeHp: { transport: 1, weapons: 1, science: 0, engineering: 0 },
    }
    const p = shipPicks(RULES, s)
    expect(p).toMatchObject({ configuration: 'Interceptor', traits: 'Agility / Finesse', frame: 'Standard', cards: '3 cards', name: 'Kestrel' })
    expect(p.domains).toBeTruthy()
    expect(p.hull).toMatch(/^\d+ total$/)
  })

  it('names single options, then whole groups, and counts part of a group', () => {
    const list = [{ id: 'w', name: 'Western' }, { id: 'a', name: 'Ancestries', group: 'Starheart' }, { id: 'b', name: 'Ships', group: 'Starheart' }, { id: 'f', name: 'Feasts' }]
    expect(campaignLine(list, [])).toBe('None')
    expect(campaignLine(list, ['a', 'b', 'f'])).toBe('Feasts, Starheart')
    expect(campaignLine(list, ['b', 'w'])).toBe('Western, Starheart (1 of 2)')
  })
})

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { buildCreation } from '../src/engine/creation'
import { newCharacter } from '../src/engine/character'
import { creationNumbers, creationPicks } from '../src/ui/stepPicks'
import { equipped } from './lib/levelup-paths'
import { ARMS } from './lib/packs'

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
